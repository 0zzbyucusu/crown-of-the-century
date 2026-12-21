import { LAW_FACTION_REACTIONS, pickRandomName } from '../data/politicsData';
import { LAW_CATEGORIES } from '../data/referenceData';
import { calculateOrdersMax, clamp, computeElectionSupport, evaluateRulingTransition, getMilitaryLoyalty, getNationIdeaModifiers, getLivingDynastyHeirs, getNationProvinces, recalcAllBudgets, saveWorld, spendOrder } from '../simulation';
import { CabinetSlot, Character, IdeologyId, LawCategory, Nation, WorldState } from '../types';
import {
  COALITION_LOCK_TURNS,
  enforceChancellorRule,
  getCoalitionLockRemaining,
  getGovCoalitionClout,
  getHeadOfGovRule,
  getSlotCandidates,
  getSlotLockRemaining,
  getStrongestGovFaction,
  lockSlot,
} from '../government';

export function getAcceptCultureCost(nation: Nation): number {
  const count = (nation.acceptedCultures ?? []).length;
  const base = Math.min(340, 140 + Math.max(0, count - 1) * 60);
  const discount = getNationIdeaModifiers(nation).acceptCultureDiscount;
  return Math.max(60, Math.round(base * (1 - discount / 100)));
}

// Ana kültür dışında kabul edilebilecek kültür sayısı prestije bağlıdır: 1 + prestij/40 (en çok 4)
export function getMaxAcceptedCultures(nation: Nation): number {
  return Math.min(4, 1 + Math.floor(Math.max(0, nation.prestige) / 40));
}

export interface CultureAcceptInfo {
  name: string;
  provCount: number;
  popShare: number; // ülke nüfusundaki pay (0-1)
  avgUnrest: number;
  eligible: boolean;
  reason?: string;
}

// Bir kültür ancak ülkede ağırlığı varsa kabul edilebilir: nüfusun %10'u ya da en az 3 eyalette çoğunluk.
// Yeni alınan topraklar önce biraz bütünleşmeli (o kültürün eyaletlerinde ortalama bütünleşme %40+).
export function getCultureAcceptInfo(state: WorldState, nation: Nation, name: string): CultureAcceptInfo {
  const provs = getNationProvinces(state, nation.id);
  const total = provs.reduce((s, p) => s + p.pops.reduce((a, g) => a + g.size, 0), 0);
  const mine = provs.filter((p) => p.cultureMix[0]?.name === name);
  const pop = mine.reduce((s, p) => s + p.pops.reduce((a, g) => a + g.size, 0), 0);
  const popShare = total > 0 ? pop / total : 0;
  const avgUnrest = mine.length ? Math.round(mine.reduce((s, p) => s + p.unrest, 0) / mine.length) : 0;
  const avgInt = mine.length ? mine.reduce((s, p) => s + (p.integration ?? 100), 0) / mine.length : 0;
  const info: CultureAcceptInfo = { name, provCount: mine.length, popShare, avgUnrest, eligible: false };
  const acceptedExtra = Math.max(0, (nation.acceptedCultures ?? []).length - 1);
  if ((nation.acceptedCultures ?? []).includes(name)) info.reason = 'Zaten kabul edildi.';
  else if (mine.length === 0) info.reason = `Ülkenizde ${name} çoğunluklu eyalet yok.`;
  else if (popShare < 0.1 && mine.length < 3) info.reason = `Ağırlığı yetersiz: nüfus payı %${Math.round(popShare * 100)}, ${mine.length} eyalet (en az %10 pay ya da 3 eyalet gerekir).`;
  else if (avgInt < 40) info.reason = `Bu kültürün eyaletleri henüz yeterince bütünleşmedi (ortalama %${Math.round(avgInt)}, en az %40).`;
  else if (acceptedExtra >= getMaxAcceptedCultures(nation)) info.reason = `Kabul sınırı dolu (${acceptedExtra}/${getMaxAcceptedCultures(nation)}); prestij arttıkça yükselir.`;
  else info.eligible = true;
  return info;
}

// Kabulün kendisi: oyuncu ve yapay zekâ ortak kullanır (emir ve bedel çağıran tarafta)
export function applyCultureAcceptance(state: WorldState, nation: Nation, clean: string): number {
  if (!nation.acceptedCultures) nation.acceptedCultures = [];
  nation.acceptedCultures.push(clean);
  // 1848'den sonra milliyetçilik çağı: kabul ana kültürde tepki doğurur
  const nationalism = state.year >= 1848;
  nation.stability = clamp(nation.stability - (nationalism ? 6 : 3), 5, 100);
  nation.legitimacy = clamp(nation.legitimacy + 3, 5, 100);
  const primary = nation.acceptedCultures[0];
  let affected = 0;
  for (const p of getNationProvinces(state, nation.id)) {
    const dom = p.cultureMix[0]?.name;
    if (dom === clean) {
      affected += 1;
      let unrestSum = 0;
      let total = 0;
      for (const pop of p.pops) {
        pop.radicalism = clamp(pop.radicalism - 18, 2, 95);
        pop.loyalty = clamp(100 - pop.radicalism, 5, 98);
        unrestSum += pop.radicalism * pop.size;
        total += pop.size;
      }
      p.unrest = total > 0 ? clamp(Math.round(unrestSum / total), 0, 100) : Math.max(0, p.unrest - 16);
      if (p.unrest < 60) p.strikeActive = false;
      // Kabul edilen kültürün toprakları daha hızlı bütünleşir; hemen +10
      p.integration = Math.min(100, (p.integration ?? 100) + 10);
    } else if (nationalism && dom === primary) {
      for (const pop of p.pops) pop.radicalism = clamp(pop.radicalism + 3, 2, 95);
    }
  }
  return affected;
}

export function acceptCulture(state: WorldState, cultureName: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const clean = cultureName.trim();
  if (!clean) return { ok: false, msg: 'Geçersiz kültür adı.' };
  const info = getCultureAcceptInfo(state, nation, clean);
  if (!info.eligible) return { ok: false, msg: info.reason ?? 'Bu kültür şu an kabul edilemez.' };

  const cost = getAcceptCultureCost(nation);
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  const affected = applyCultureAcceptance(state, nation, clean);
  const nationalism = state.year >= 1848;

  state.chronicle.unshift({
    id: `cult_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'toplum',
    text: `${clean} kültürü resmi olarak kabul edildi (${affected} eyalette huzursuzluk düştü, bütünleşme +10, -${cost} altın, ${nationalism ? '-6 İstikrar, ana kültürde tepki' : '-3 İstikrar'}, +3 Meşruiyet).`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${clean} kabul edildi (${affected} eyalet rahatladı · -1 Emir).` };
}

export function enactNationLaw(state: WorldState, cat: LawCategory['id'], optId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const catDef = LAW_CATEGORIES.find((l) => l.id === cat);
  const opt = catDef?.options.find((o) => o.id === optId);
  if (!catDef || !opt) return { ok: false, msg: 'Geçersiz yasa.' };
  if (nation.laws[cat] === optId) return { ok: false, msg: 'Zaten yürürlükte.' };

  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.laws[cat] = optId;
  if (opt.stabilityDelta) nation.stability = clamp(nation.stability + opt.stabilityDelta, 5, 100);

  // Immediate faction approval reaction
  const reactions = LAW_FACTION_REACTIONS[cat]?.[optId];
  if (reactions) {
    for (const f of nation.factions) {
      const delta = reactions[f.id as IdeologyId];
      if (delta) f.approval = clamp(f.approval + delta, 2, 98);
    }
  }
  nation.electionSupportPct = computeElectionSupport(nation);
  nation.ordersMax = calculateOrdersMax(nation).total;

  state.chronicle.unshift({
    id: `law_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: `${catDef.name}: "${opt.label}" yasası hemen yürürlüğe girdi.`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${catDef.name} → ${opt.label} (-1 Emir)` };
}

export function assignCabinetMember(
  state: WorldState,
  slot: CabinetSlot,
  charId: string | null
): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  if (!nation.cabinet) nation.cabinet = {};
  const rule = getHeadOfGovRule(nation);

  if (slot === 'chancellor' && rule === 'elected') {
    return { ok: false, msg: 'Cumhuriyette hükümet başkanını seçim belirler; seçimler arasında değiştirilemez.' };
  }
  const lockLeft = getSlotLockRemaining(state, nation, slot);
  if (lockLeft > 0) {
    return {
      ok: false,
      msg: `Bu koltuk ${lockLeft} mevsim daha değiştirilemez. Bakanlar en az 1 yıl, başbakan 2 yıl görevde kalır.`,
    };
  }

  const prevId = nation.cabinet[slot];
  const prevChar = prevId ? nation.characters.find((c) => c.id === prevId) : undefined;
  const prevLiving = !!prevChar && prevChar.alive && !prevChar.exiled;

  if (!charId) {
    if (slot === 'chancellor') return { ok: false, msg: 'Hükümet başkanlığı boş bırakılamaz; yerine birini atayın.' };
    const ord = spendOrder(nation, 1);
    if (!ord.ok) return ord;
    if (prevChar) {
      prevChar.cabinetSlot = null;
      prevChar.loyalty = clamp(prevChar.loyalty - 10, 5, 100);
    }
    nation.cabinet[slot] = null;
    nation.ordersMax = calculateOrdersMax(nation).total;
    recalcAllBudgets(state);
    saveWorld(state);
    return { ok: true, msg: 'Kabine koltuğu boşaltıldı (-1 Emir).' };
  }

  const target = nation.characters.find((c) => c.id === charId && c.alive && !c.exiled);
  if (!target) return { ok: false, msg: 'Karakter bulunamadı.' };
  if (prevId === target.id) return { ok: false, msg: `${target.name} zaten bu koltukta.` };
  const allowed = getSlotCandidates(nation, slot).some((c) => c.id === target.id);
  if (!allowed) {
    if (slot === 'chancellor') {
      const top = getStrongestGovFaction(nation);
      return {
        ok: false,
        msg:
          rule === 'parliament'
            ? `Meclis yalnızca iktidardaki en güçlü grubun (${top?.name ?? '—'}) devlet adamlarını başbakan kabul eder.`
            : 'Başbakan yalnızca sadakati %40 ve üzeri olan devlet adamlarından atanabilir (general, amiral ve hanedan üyeleri olamaz).',
      };
    }
    return { ok: false, msg: 'Hükümdar ve veliahtlar kabineye atanamaz.' };
  }

  const orderCost = slot === 'chancellor' ? 2 : 1;
  const ord = spendOrder(nation, orderCost);
  if (!ord.ok) return ord;

  if (prevChar && prevLiving) {
    prevChar.cabinetSlot = null;
    prevChar.loyalty = clamp(prevChar.loyalty - (slot === 'chancellor' ? 20 : 10), 5, 100);
    if (slot === 'chancellor') {
      // Görevden alınan başbakanın grubu küser, saray dengesi sarsılır
      const fac = nation.factions.find((f) => f.id === prevChar.ideology);
      if (fac) fac.approval = clamp(fac.approval - 10, 2, 98);
      nation.legitimacy = clamp(nation.legitimacy - 3, 5, 100);
    }
  } else if (prevChar) {
    prevChar.cabinetSlot = null;
  }
  if (target.cabinetSlot && target.cabinetSlot !== slot) {
    nation.cabinet[target.cabinetSlot] = null;
  }
  nation.cabinet[slot] = target.id;
  target.cabinetSlot = slot;
  target.loyalty = clamp(target.loyalty + 8, 5, 100);
  lockSlot(state, nation, slot);
  nation.ordersMax = calculateOrdersMax(nation).total;
  recalcAllBudgets(state);
  saveWorld(state);
  const lockText = slot === 'chancellor' ? '2 yıl' : '1 yıl';
  return {
    ok: true,
    msg: `${target.name} atandı (-${orderCost} Emir). Bu koltuk ${lockText} değiştirilemez.${slot === 'chancellor' && prevLiving ? ' Eski başbakanın grubu hoşnutsuz (-10 memnuniyet, -3 meşruiyet).' : ''}`,
  };
}

export function rewardCharacter(state: WorldState, charId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const ch = nation.characters.find((c) => c.id === charId && c.alive && !c.exiled);
  if (!ch) return { ok: false, msg: 'Karakter bulunamadı.' };
  const cost = 60;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  ch.loyalty = clamp(ch.loyalty + 16, 5, 100);
  ch.plotProgress = Math.max(0, (ch.plotProgress ?? 0) - 25);
  ch.health = clamp(ch.health + 4, 5, 100);
  saveWorld(state);
  return { ok: true, msg: `${ch.name} ödüllendirildi (+16 Sadakat, -1 Emir).` };
}

export function treatCharacter(state: WorldState, charId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const ch = nation.characters.find((c) => c.id === charId && c.alive && !c.exiled);
  if (!ch) return { ok: false, msg: 'Karakter bulunamadı.' };
  const cost = 45;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  ch.health = clamp(ch.health + 22, 10, 100);
  const wasSick = (ch.sickTurns ?? 0) > 0;
  ch.sickTurns = 0;
  ch.illnessName = undefined;
  saveWorld(state);
  return { ok: true, msg: wasSick ? `${ch.name} tedavi edildi (-1 Emir).` : `${ch.name} sağlığı güçlendi (+22, -1 Emir).` };
}

export function exileCharacter(state: WorldState, charId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const ch = nation.characters.find((c) => c.id === charId && c.alive && !c.exiled);
  if (!ch) return { ok: false, msg: 'Karakter bulunamadı.' };
  if (ch.role === 'ruler') return { ok: false, msg: 'Hükümdar sürgüne gönderilemez.' };
  if (ch.age < 16) return { ok: false, msg: 'Çocuklar sürgüne gönderilemez.' };
  const cost = 30;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  ch.exiled = true;
  ch.plotProgress = 0;
  if (ch.cabinetSlot && nation.cabinet) nation.cabinet[ch.cabinetSlot] = null;
  ch.cabinetSlot = null;
  for (const f of nation.factions) {
    if (f.id === ch.ideology) f.approval = clamp(f.approval - 8, 2, 98);
  }
  nation.coupRisk = Math.max(0, (nation.coupRisk ?? 0) - 8);
  state.chronicle.unshift({
    id: `exile_${ch.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: `${ch.name} siyasi gerekçeyle sürgüne gönderildi.`,
  });
  nation.ordersMax = calculateOrdersMax(nation).total;
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${ch.name} sürgün edildi (-1 Emir).` };
}

export function purgeCharacter(state: WorldState, charId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const ch = nation.characters.find((c) => c.id === charId && c.alive && !c.exiled);
  if (!ch) return { ok: false, msg: 'Karakter bulunamadı.' };
  if (ch.role === 'ruler') return { ok: false, msg: 'Hükümdar tasfiye edilemez.' };
  if (ch.age < 16) return { ok: false, msg: 'Çocuklar tasfiye edilemez.' };
  const cost = 50;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  ch.alive = false;
  ch.plotProgress = 0;
  if (ch.cabinetSlot && nation.cabinet) nation.cabinet[ch.cabinetSlot] = null;
  ch.cabinetSlot = null;
  nation.stability = clamp(nation.stability - 4, 5, 100);
  nation.coupRisk = Math.max(0, (nation.coupRisk ?? 0) - 12);
  for (const f of nation.factions) {
    if (f.id === ch.ideology) f.approval = clamp(f.approval - 14, 2, 98);
  }
  state.chronicle.unshift({
    id: `purge_${ch.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: `${ch.name} tasfiye edildi (-4 İstikrar).`,
  });
  nation.ordersMax = calculateOrdersMax(nation).total;
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${ch.name} tasfiye edildi (-4 İstikrar, -1 Emir).` };
}

export function arrangeMarriage(
  state: WorldState,
  charId: string,
  style: 'noble' | 'state'
): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const ch = nation.characters.find((c) => c.id === charId && c.alive && !c.exiled);
  if (!ch) return { ok: false, msg: 'Karakter bulunamadı.' };
  if (ch.married) return { ok: false, msg: 'Bu karakter zaten evli.' };
  if (ch.age < 16) return { ok: false, msg: `${ch.name} henüz ${ch.age} yaşında; evlilik için en az 16 yaş gerekir.` };
  const cost = style === 'noble' ? 80 : 40;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  ch.married = true;
  ch.spouseName = pickRandomName(nation.id, 'spouse');
  ch.spouseNationId = null;
  if (style === 'noble') {
    nation.prestige += 8;
    nation.legitimacy = clamp(nation.legitimacy + 6, 5, 100);
  } else {
    nation.stability = clamp(nation.stability + 4, 5, 100);
  }
  state.chronicle.unshift({
    id: `mar_${ch.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: `${ch.name} ile ${ch.spouseName} evlendi (${style === 'noble' ? 'Hanedan İttifakı' : 'Devlet Evliliği'}).`,
  });
  saveWorld(state);
  return { ok: true, msg: `${ch.name} evlendi (${ch.spouseName}, -1 Emir).` };
}

export const COLLATERAL_HEIR_COST = 150;

// Veliaht yokken hanedanın yan kolundan (kuzen, yeğen) bir veliaht belirlenir
export function appointCollateralHeir(state: WorldState): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  if (nation.government === 'republic') return { ok: false, msg: 'Cumhuriyette hanedan veliahtı belirlenmez.' };
  if (getLivingDynastyHeirs(nation).length > 0) return { ok: false, msg: 'Yaşayan bir veliaht zaten var.' };
  if (nation.treasury < COLLATERAL_HEIR_COST) return { ok: false, msg: `Yetersiz hazine (${COLLATERAL_HEIR_COST} gerekli).` };
  const ord = spendOrder(nation, 2);
  if (!ord.ok) return ord;

  nation.treasury -= COLLATERAL_HEIR_COST;
  nation.legitimacy = clamp(nation.legitimacy - 10, 5, 100);
  nation.stability = clamp(nation.stability - 3, 5, 100);
  const name = pickRandomName(nation.id, 'child', nation.dynastyName);
  nation.characters.push({
    id: `heir_col_${nation.id}_${state.turn}_${Math.floor(Math.random() * 999)}`,
    name,
    title: 'Veliaht (Yan Kol)',
    role: 'heir',
    age: 20 + Math.floor(Math.random() * 10),
    health: 88,
    admin: 3 + Math.floor(Math.random() * 5),
    martial: 3 + Math.floor(Math.random() * 5),
    diplomacy: 3 + Math.floor(Math.random() * 5),
    stewardship: 3 + Math.floor(Math.random() * 5),
    loyalty: 80,
    ideology: 'royalist',
    traits: ['Yan Kol Varisi'],
    alive: true,
    isDynasty: true,
    plotProgress: 0,
  });
  state.chronicle.unshift({
    id: `col_heir_${nation.id}_${state.turn}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: `${nation.dynastyName} yan kolundan ${name} veliaht ilan edildi (meşruiyet -10).`,
  });
  saveWorld(state);
  return { ok: true, msg: `${name} veliaht ilan edildi (-${COLLATERAL_HEIR_COST} altın, -2 Emir, -10 meşruiyet).` };
}

export function recruitCharacter(state: WorldState): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const cost = 80;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  const name = pickRandomName(nation.id, 'male');
  const ideologies: IdeologyId[] = nation.factions.length > 0 ? nation.factions.map((f) => f.id) : ['liberal', 'royalist'];
  const ideo = ideologies[Math.floor(Math.random() * ideologies.length)];
  const newChar: Character = {
    id: `cand_${nation.id}_${Date.now()}`,
    name,
    title: 'Devlet Adamı / Aday',
    role: 'minister',
    age: 26 + Math.floor(Math.random() * 14),
    health: 86 + Math.floor(Math.random() * 10),
    admin: 5 + Math.floor(Math.random() * 5),
    martial: 4 + Math.floor(Math.random() * 5),
    diplomacy: 5 + Math.floor(Math.random() * 5),
    stewardship: 5 + Math.floor(Math.random() * 5),
    loyalty: 74 + Math.floor(Math.random() * 16),
    ideology: ideo,
    traits: ['Yeni Nesil'],
    alive: true,
    isDynasty: false,
    plotProgress: 0,
  };
  nation.characters.push(newChar);
  saveWorld(state);
  return { ok: true, msg: `${name} saray/kabine kadrosuna katıldı (-1 Emir).` };
}

export function toggleFactionGovernment(state: WorldState, factionId: IdeologyId): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const f = nation.factions.find((x) => x.id === factionId);
  if (!f) return { ok: false, msg: 'Grup bulunamadı.' };
  if (f.inGovernment && nation.factions.filter((x) => x.inGovernment).length <= 1) {
    return { ok: false, msg: 'Hükümette en az bir çıkar grubu bulunmalıdır.' };
  }
  const lockLeft = getCoalitionLockRemaining(state, nation);
  if (lockLeft > 0) {
    return { ok: false, msg: `Koalisyon ${lockLeft} mevsim daha değiştirilemez (son değişiklikten sonra 1 yıl beklenir).` };
  }
  const rule = getHeadOfGovRule(nation);
  if (f.inGovernment && rule !== 'appointed') {
    const after = getGovCoalitionClout(nation) - f.clout;
    if (after < 50) {
      return {
        ok: false,
        msg: `${f.name} çekilirse hükümet meclis çoğunluğunu kaybeder (%${after}). Önce başka bir grubu koalisyona alın.`,
      };
    }
  }
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  f.inGovernment = !f.inGovernment;
  f.approval = clamp(f.approval + (f.inGovernment ? 14 : -14), 2, 98);
  nation.coalitionLockUntil = state.turn + COALITION_LOCK_TURNS;
  nation.electionSupportPct = computeElectionSupport(nation);
  // Meclisli rejimlerde başbakan en güçlü iktidar grubundan olmalıdır
  const pmChanged = enforceChancellorRule(state, nation, 'koalisyon değişikliği');
  nation.ordersMax = calculateOrdersMax(nation).total;
  recalcAllBudgets(state);
  saveWorld(state);
  return {
    ok: true,
    msg: `${f.name}: ${f.inGovernment ? 'Hükümete alındı' : 'Muhalefete geçti'} (-1 Emir). Koalisyon 1 yıl değiştirilemez.${pmChanged ? ' Başbakan değişti.' : ''}`,
  };
}

export function runElectionCampaign(state: WorldState): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const cost = 90;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  for (const f of nation.factions) {
    if (f.inGovernment) f.approval = clamp(f.approval + 10, 2, 98);
  }
  nation.electionSupportPct = computeElectionSupport(nation);
  saveWorld(state);
  return { ok: true, msg: `Seçim kampanyası yapıldı (Destek %${nation.electionSupportPct}, -1 Emir).` };
}

export function updateCentralization(state: WorldState, value: number, skipSave = false): void {
  const nation = state.nations[state.playerNationId];
  nation.centralization = clamp(Math.round(value), 10, 90);
  recalcAllBudgets(state);
  if (!skipSave) saveWorld(state);
}

export function switchRulingOption(state: WorldState, optionId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const evalRes = evaluateRulingTransition(state, nation, optionId);
  if (!evalRes) return { ok: false, msg: 'Geçersiz tarihsel seçenek.' };
  if (evalRes.active) return { ok: false, msg: 'Bu yönetim çizgisi zaten aktif.' };
  if (evalRes.voluntaryUsed >= evalRes.voluntaryLimit) {
    return {
      ok: false,
      msg: 'Oyun boyunca tek gönüllü rejim/hanedan değişim hakkınızı zaten kullandınız (tarihi olaylar istisnadır).',
    };
  }
  if (evalRes.hasPending) {
    return { ok: false, msg: 'Halihazırda devam eden bir rejim geçiş süreci bulunuyor.' };
  }
  const missing = evalRes.requirements.filter((r) => !r.met);
  if (missing.length > 0) {
    return {
      ok: false,
      msg: `Şartlar eksik: ${missing.map((m) => `${m.label} (${m.current} / ${m.required})`).join(', ')}.`,
    };
  }

  const ord = spendOrder(nation, evalRes.emirCost);
  if (!ord.ok) return ord;

  nation.treasury = Math.max(0, nation.treasury - evalRes.treasuryCost);
  nation.voluntaryRegimeChangesUsed = (nation.voluntaryRegimeChangesUsed ?? 0) + 1;
  nation.pendingRegimeTransition = {
    targetOptionId: evalRes.opt.id,
    targetName: evalRes.opt.name,
    targetGovernment: evalRes.opt.preferredGovernment,
    targetKind: evalRes.opt.kind,
    turnsRemaining: evalRes.turns,
    totalTurns: evalRes.turns,
    source: 'voluntary',
    startedYear: state.year,
  };
  // Initial transition shock
  nation.stability = clamp(nation.stability - 4, 5, 100);
  nation.militaryLoyalty = getMilitaryLoyalty(nation);
  nation.coupRisk = clamp((nation.coupRisk ?? 0) + 8, 0, 100);
  nation.ordersMax = calculateOrdersMax(nation).total;

  state.chronicle.unshift({
    id: `rul_start_${evalRes.opt.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: `Büyük dönüşüm başladı: "${evalRes.opt.name}" geçişi ${evalRes.turns} mevsim sürecek (-${evalRes.treasuryCost}A, -${evalRes.emirCost} Emir). Gönüllü değişim hakkı kullanıldı.`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return {
    ok: true,
    msg: `${evalRes.opt.name} geçiş süreci başladı (${evalRes.turns} mevsim). Geçiş boyunca darbe riski ve huzursuzluk artar.`,
  };
}

export function cancelRegimeTransition(state: WorldState): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  if (!nation.pendingRegimeTransition) return { ok: false, msg: 'Aktif rejim geçişi yok.' };
  const targetName = nation.pendingRegimeTransition.targetName;
  nation.pendingRegimeTransition = null;
  nation.stability = clamp(nation.stability - 5, 5, 100);
  nation.prestige = Math.max(0, nation.prestige - 6);
  nation.militaryLoyalty = getMilitaryLoyalty(nation);
  nation.ordersMax = calculateOrdersMax(nation).total;
  state.chronicle.unshift({
    id: `rul_cancel_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: `Rejim geçişi iptal edildi (${targetName}). İstikrar -5, prestij -6; gönüllü değişim hakkı iade edilmedi.`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `Geçiş iptal edildi (-5 istikrar, -6 prestij). Gönüllü hak iade edilmedi.` };
}
