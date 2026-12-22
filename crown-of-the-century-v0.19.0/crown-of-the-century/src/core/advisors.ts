import { getGuarantors } from './ai/guarantees';
import { getMaxAllies, getAllianceCount, sideOf } from './alliances';
import { canAccelerateIntegration, getIntegration } from './annexation';
import { CULTURAL_IDEAS } from './data/cultureData';
import { tierUpConditions } from './data/nationalPaths';
import { TECH_ITEMS } from './data/referenceData';
import { canRefit, getAvailableEquipmentTier, getEquipmentTier } from './equipment';
import { describeConditions, grossRevenue } from './events';
import { getFronts, getPlayerSide } from './fronts';
import { isMobilized } from './mobilization';
import { getNavalFronts, getNavalPlayerSide } from './naval';
import { canAdoptIdea, canResearchTech } from './researchChoice';
import { getAllWarsForNation, getNationProvinces } from './simulation';
import { getCultureAcceptInfo, getMaxAcceptedCultures } from './actions/politics';
import { GOOD_LABELS, GoodId, LayerId, Nation, Province, StrategicArmy, WorldState } from './types';

// Danışman meclisi (v0.22.5): her mevsim oyunun durumuna bakıp oyuncuya ne yapması gerektiğini,
// neler yapabileceğini ve nelere dikkat etmesi gerektiğini söyler. Yalnızca okur; oyunu değiştirmez.

export type AdvisorId = 'maliye' | 'ordu' | 'disisleri' | 'icisleri' | 'gelisme';
export type AdvisorKind = 'critical' | 'warning' | 'suggestion' | 'opportunity';

export interface AdvisorTip {
  key: string; // erteleme anahtarı (kural + hedef)
  advisor: AdvisorId;
  kind: AdvisorKind;
  priority: number; // 0-100, büyük olan önce
  title: string;
  text: string;
  layer?: LayerId;
  provinceId?: string;
  action?: string; // düğme yazısı
}

export const ADVISORS: Record<AdvisorId, { name: string; title: string; icon: string }> = {
  maliye: { name: 'Maliye', title: 'Maliye Danışmanı', icon: '⚖' },
  ordu: { name: 'Ordu', title: 'Harbiye Danışmanı', icon: '⚔' },
  disisleri: { name: 'Dışişleri', title: 'Hariciye Danışmanı', icon: '✉' },
  icisleri: { name: 'İçişleri', title: 'Dahiliye Danışmanı', icon: '⚑' },
  gelisme: { name: 'Gelişme', title: 'Maarif ve Bilim Danışmanı', icon: '✎' },
};

export const ADVISOR_KIND_LABEL: Record<AdvisorKind, string> = {
  critical: 'Acil',
  warning: 'Dikkat',
  suggestion: 'Öneri',
  opportunity: 'Fırsat',
};

const fmtK = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',')} bin` : `${Math.round(v)}`);

export function armySoldiers(a: StrategicArmy): number {
  return a.regiments.reduce((s, r) => s + r.manpower, 0);
}

function nationSoldiers(state: WorldState, id: string): number {
  return Object.values(state.armies)
    .filter((a) => a.ownerId === id)
    .reduce((s, a) => s + armySoldiers(a), 0);
}

function enemiesOf(state: WorldState, id: string): Set<string> {
  const out = new Set<string>();
  for (const w of getAllWarsForNation(state, id)) {
    const side = sideOf(w, id);
    if (!side) continue;
    const other = side === 'attacker' ? [w.defenderId, ...(w.defenderAllies ?? [])] : [w.attackerId, ...(w.attackerAllies ?? [])];
    for (const o of other) out.add(o);
  }
  return out;
}

function neighborNations(state: WorldState, provs: Province[], selfId: string): Set<string> {
  const out = new Set<string>();
  for (const p of provs)
    for (const nb of p.neighbors) {
      const o = state.provinces[nb]?.ownerId;
      if (o && o !== selfId) out.add(o);
    }
  return out;
}

export function getAdvisorTips(state: WorldState): AdvisorTip[] {
  const pid = state.playerNationId;
  const n = state.nations[pid];
  if (!n) return [];
  const tips: AdvisorTip[] = [];
  const add = (t: AdvisorTip) => tips.push(t);
  const provs = getNationProvinces(state, pid);
  const rules: Array<() => void> = [
    () => finance(state, n, add),
    () => military(state, n, provs, add),
    () => foreign(state, n, provs, add),
    () => interior(state, n, provs, add),
    () => development(state, n, add),
  ];
  for (const r of rules) {
    try {
      r();
    } catch {
      // bir kuralın hatası paneli düşürmesin
    }
  }
  const snoozed = state.advisorSnoozed ?? {};
  return tips
    .filter((t) => !(snoozed[t.key] !== undefined && state.turn < snoozed[t.key]))
    .sort((a, b) => b.priority - a.priority);
}

export function snoozeAdvisorTip(state: WorldState, key: string, seasons = 4): void {
  if (!state.advisorSnoozed) state.advisorSnoozed = {};
  state.advisorSnoozed[key] = state.turn + seasons;
  // eski kayıtları temizle
  for (const [k, v] of Object.entries(state.advisorSnoozed)) if (v <= state.turn) delete state.advisorSnoozed[k];
}

type Add = (t: AdvisorTip) => void;

// ───────── Maliye ─────────
function finance(state: WorldState, n: Nation, add: Add) {
  const b = n.lastBudget;
  const gross = grossRevenue(n);
  const net = b?.net ?? 0;
  if (net < 0) {
    const seasons = n.treasury > 0 ? Math.floor(n.treasury / -net) : 0;
    if (seasons <= 4) {
      add({
        key: 'fin_bankrupt',
        advisor: 'maliye',
        kind: 'critical',
        priority: 95,
        title: seasons === 0 ? 'Hazine boş, açık borçla kapanıyor' : `Hazine ${seasons} mevsim içinde tükenecek`,
        text: `Mevsimlik açık ${fmtK(-net)}. Vergileri biraz artır, ordu bütçesini kıs ya da gereksiz alayları terhis et. Açık sürerse borç büyür, sonunda iflas gelir: istikrar ve meşruiyet çöker.`,
        layer: 'economy',
        action: 'Bütçeye git',
      });
    } else if (-net > gross * 0.08) {
      add({
        key: 'fin_deficit',
        advisor: 'maliye',
        kind: 'warning',
        priority: 55,
        title: 'Bütçe açık veriyor',
        text: `Her mevsim ${fmtK(-net)} açık var; hazine bunu ${seasons} mevsim karşılar. Şimdilik sorun değil ama giderlerin nereden geldiğine bak.`,
        layer: 'economy',
        action: 'Bütçeye git',
      });
    }
  }
  const building = (n.constructionQueue ?? []).length;
  if (gross > 0 && n.treasury > gross * 8 && net >= 0) {
    add({
      key: 'fin_idle',
      advisor: 'maliye',
      kind: 'opportunity',
      priority: 40,
      title: 'Hazinede atıl para birikiyor',
      text: `Hazinede ${fmtK(n.treasury)} var; bu ${Math.round(n.treasury / gross)} mevsimlik gelir demek.${building === 0 ? ' Hiç inşaat yok.' : ''} Fabrika, demiryolu, okul ya da kışla yaptır; borç varsa ödeyebilirsin.`,
      layer: 'economy',
      action: 'Ekonomiye git',
    });
  }
  if (gross > 0 && n.debt > gross * 6 && (b?.debtInterest ?? 0) > gross * 0.15) {
    add({
      key: 'fin_debt',
      advisor: 'maliye',
      kind: 'warning',
      priority: 45,
      title: 'Borç faizi gelirin büyük kısmını yiyor',
      text: `Borç ${fmtK(n.debt)}; faiz her mevsim ${fmtK(b?.debtInterest ?? 0)}. Barış dönemlerinde fazla vererek borcu azaltmak bütçeyi rahatlatır.`,
      layer: 'economy',
    });
  }
  // Mal açıkları
  const watch: GoodId[] = ['grain', 'arms', 'textiles', 'coal', 'iron'];
  const atWar = getAllWarsForNation(state, n.id).length > 0;
  for (const g of watch) {
    const net = n.goodsNet?.[g] ?? 0;
    const cons = n.goodsConsumed?.[g] ?? 0;
    if (cons <= 0 || net >= 0) continue;
    const share = -net / cons;
    if (share < 0.25 && !(g === 'arms' && atWar && share > 0.1)) continue;
    const stock = n.goodsStock?.[g] ?? 0;
    add({
      key: `fin_good_${g}`,
      advisor: 'maliye',
      kind: g === 'grain' || (g === 'arms' && atWar) ? 'warning' : 'suggestion',
      priority: g === 'grain' ? 50 : g === 'arms' && atWar ? 52 : 25,
      title: `${GOOD_LABELS[g]} açığı: tüketimin %${Math.round(share * 100)}'i karşılanamıyor`,
      text:
        g === 'grain'
          ? `Tahıl açığı kıtlığa ve huzursuzluğa yol açar. Büyük çiftlik kur ya da dış ticaretten ithal et. Stok: ${fmtK(stock)}.`
          : g === 'arms'
            ? `Savaşta silah açığı alayların ikmalini ve teçhizatı aksatır. Silah fabrikası kur ya da ithal et.`
            : `Bu malı üreten bina kurmak ya da ithal etmek fiyatları ve sanayiyi rahatlatır.`,
      layer: 'economy',
      action: 'Ekonomiye git',
    });
  }
  const tp = n.taxPolicy;
  if (tp && n.stability < 40 && (tp.consumptionTax > 55 || tp.landTax > 60)) {
    add({
      key: 'fin_tax_unrest',
      advisor: 'maliye',
      kind: 'suggestion',
      priority: 42,
      title: 'Ağır vergiler halkı bunaltıyor',
      text: `İstikrar %${Math.round(n.stability)}. Tüketim vergisi %${tp.consumptionTax}, toprak vergisi %${tp.landTax}. Yoksul halk en çok tüketim vergisinden etkilenir; biraz indirmek huzursuzluğu azaltır.`,
      layer: 'economy',
    });
  }
}

// ───────── Ordu ─────────
function military(state: WorldState, n: Nation, provs: Province[], add: Add) {
  const pid = n.id;
  const enemies = enemiesOf(state, pid);
  const myArmies = Object.values(state.armies).filter((a) => a.ownerId === pid);
  const atWar = enemies.size > 0;

  // Taktik bekleyen muharebeler
  const pendingLand = getFronts(state).filter((f) => {
    const side = getPlayerSide(state, f);
    return side !== null && !(side === 'attacker' ? f.attackerTactic : f.defenderTactic);
  }).length;
  const pendingSea = getNavalFronts(state).filter((f) => {
    const side = getNavalPlayerSide(state, f);
    return side !== null && !(side === 'attacker' ? f.attackerTactic : f.defenderTactic);
  }).length;
  if (pendingLand + pendingSea > 0) {
    add({
      key: 'mil_tactic',
      advisor: 'ordu',
      kind: 'warning',
      priority: 80,
      title: `${pendingLand + pendingSea} muharebede taktik seçilmedi`,
      text: 'Taktik seçmezsen komutanlar varsayılan düzenle çarpışır. Muharebeler ekranından her cephe için bir taktik seç.',
      layer: 'battle',
      action: 'Muharebelere git',
    });
  }

  if (atWar) {
    // Kendi topraklarımızdaki ya da sınırımızdaki düşman orduları
    const enemyArmies = Object.values(state.armies).filter((a) => enemies.has(a.ownerId));
    const ownSet = new Set(provs.map((p) => p.id));
    const threats: Array<{ army: StrategicArmy; target: Province; local: number }> = [];
    for (const ea of enemyArmies) {
      const at = state.provinces[ea.provinceId];
      if (!at) continue;
      let target: Province | undefined;
      if (ownSet.has(at.id)) target = at;
      else {
        const nb = at.neighbors.find((id) => ownSet.has(id));
        if (nb) target = state.provinces[nb];
      }
      if (!target) continue;
      const near = new Set([target.id, ...target.neighbors]);
      const local = myArmies.filter((a) => near.has(a.provinceId)).reduce((s, a) => s + armySoldiers(a), 0);
      if (armySoldiers(ea) > local * 1.2) threats.push({ army: ea, target, local });
    }
    threats.sort((a, b) => armySoldiers(b.army) - armySoldiers(a.army));
    const seenTargets = new Set<string>();
    const uniq = threats.filter((t) => (seenTargets.has(t.target.id) ? false : (seenTargets.add(t.target.id), true)));
    for (const t of uniq.slice(0, 2)) {
      const enemy = state.nations[t.army.ownerId];
      const isCap = t.target.id === n.capitalProvinceId;
      add({
        key: `mil_threat_${t.target.id}`,
        advisor: 'ordu',
        kind: isCap ? 'critical' : 'warning',
        priority: isCap ? 92 : 75,
        title: `${enemy?.shortName ?? 'Düşman'} ordusu ${t.target.name} yakınında${isCap ? ' (başkent!)' : ''}`,
        text: `${t.army.name}: ${fmtK(armySoldiers(t.army))} asker. Yakınında yalnız ${fmtK(t.local)} askerin var. Bir orduyu buraya yürüt, garnizonu artır ya da müttefikinden yardım iste.`,
        layer: 'military',
        provinceId: t.target.id,
        action: 'Orduya git',
      });
    }
    if (!isMobilized(n)) {
      add({
        key: 'mil_mobilize',
        advisor: 'ordu',
        kind: 'suggestion',
        priority: 48,
        title: 'Savaştasın ama seferberlik ilan edilmedi',
        text: 'Seferberlik asker kaynağını hızla doldurur ve alay yetiştirme süresini kısaltır; karşılığında ekonomi yavaşlar. Uzun bir savaş bekliyorsan düşün.',
        layer: 'military',
      });
    }
    const mpMax = n.manpowerMax ?? 0;
    if (mpMax > 0 && (n.manpower ?? 0) < mpMax * 0.15) {
      add({
        key: 'mil_manpower',
        advisor: 'ordu',
        kind: 'warning',
        priority: 58,
        title: 'Asker kaynağı tükeniyor',
        text: `Havuzda ${fmtK(n.manpower ?? 0)} kişi kaldı (azami ${fmtK(mpMax)}). Kayıplar karşılanamazsa alaylar erir. Barışı düşün ya da seferberlik ilan et.`,
        layer: 'military',
      });
    }
  } else if (isMobilized(n) && n.mobilization && state.turn - n.mobilization.sinceTurn >= 4) {
    add({
      key: 'mil_demobilize',
      advisor: 'ordu',
      kind: 'suggestion',
      priority: 38,
      title: 'Barış var ama seferberlik sürüyor',
      text: 'Seferberlik ekonomiye ve bütçeye yük. Tehdit yoksa terhis et.',
      layer: 'military',
    });
  }

  const lowSupply = myArmies.filter((a) => a.supply < 35 && a.regiments.length > 0);
  if (lowSupply.length > 0) {
    add({
      key: 'mil_supply',
      advisor: 'ordu',
      kind: 'warning',
      priority: 50,
      title: `${lowSupply.length === 1 ? lowSupply[0].name : `${lowSupply.length} ordu`}: ikmal çok düşük`,
      text: 'İkmali düşük ordu muharebede zayıf düşer ve asker kaybeder. Kendi topraklarına ya da limana yakın bir eyalete çek.',
      layer: 'military',
      provinceId: lowSupply[0].provinceId,
    });
  }
  const noCmd = myArmies.filter((a) => !a.commanderId && a.regiments.length >= 3);
  const freeGenerals = n.characters.filter((c) => c.role === 'general' && c.alive && !c.exiled && !myArmies.some((a) => a.commanderId === c.id));
  if (noCmd.length > 0 && freeGenerals.length > 0) {
    add({
      key: 'mil_commander',
      advisor: 'ordu',
      kind: 'suggestion',
      priority: 30,
      title: `${noCmd[0].name} komutansız`,
      text: `Boşta ${freeGenerals.length} general var (ör. ${freeGenerals[0].name}). Komutan, muharebede ordunun gücünü artırır.`,
      layer: 'military',
    });
  }
  const weak = myArmies.filter((a) => {
    const max = a.regiments.reduce((s, r) => s + r.maxManpower, 0);
    return max > 0 && armySoldiers(a) / max < 0.6;
  });
  if (weak.length > 0 && (n.manpower ?? 0) > 5000) {
    add({
      key: 'mil_reinforce',
      advisor: 'ordu',
      kind: 'suggestion',
      priority: 28,
      title: `${weak.length} ordu eksik mevcutla duruyor`,
      text: 'Alaylar kendi topraklarında ve ikmali iyiyken asker kaynağından dolar. Orduyu cepheden geri çekip dinlendirmek yenilenmeyi hızlandırır.',
      layer: 'military',
    });
  }
  try {
    if (getAvailableEquipmentTier(n) > getEquipmentTier(n) && !n.equipment?.refitUntilTurn && canRefit(state, n).ok) {
      add({
        key: 'mil_refit',
        advisor: 'ordu',
        kind: 'opportunity',
        priority: 44,
        title: 'Yeni teçhizat kuşağına geçebilirsin',
        text: `Araştırdığın silahlar ${getAvailableEquipmentTier(n)}. kuşak teçhizatı açtı; ordun hâlâ ${getEquipmentTier(n)}. kuşakta. Yenileme 2 mevsim sürer, altın ve silah ister; muharebe gücü belirgin artar.`,
        layer: 'military',
        action: 'Orduya git',
      });
    }
  } catch {
    // teçhizat verisi yoksa geç
  }
}

// ───────── Dışişleri ─────────
function foreign(state: WorldState, n: Nation, provs: Province[], add: Add) {
  const pid = n.id;
  const proposals = state.incomingProposals ?? [];
  if (proposals.length > 0) {
    const p = proposals[0];
    add({
      key: 'dip_proposal',
      advisor: 'disisleri',
      kind: 'warning',
      priority: 70,
      title: proposals.length === 1 ? `${state.nations[p.fromNationId]?.shortName ?? 'Bir ülke'} yanıt bekliyor` : `${proposals.length} diplomatik teklif yanıt bekliyor`,
      text: `${p.title}. Teklifler süre dolunca geçersiz olur; yanıtsız bırakmak ilişkileri bozabilir.`,
      layer: 'diplomacy',
      action: 'Diplomasiye git',
    });
  }
  const mySoldiers = nationSoldiers(state, pid);
  const neighbors = neighborNations(state, provs, pid);
  const enemies = enemiesOf(state, pid);
  // Tehlikeli komşu
  let worst: { id: string; ratio: number } | null = null;
  for (const id of neighbors) {
    const o = state.nations[id];
    if (!o || enemies.has(id)) continue;
    const rel = n.relations[id]?.score ?? 0;
    if (rel > -30 || n.relations[id]?.alliance) continue;
    const ratio = nationSoldiers(state, id) / Math.max(1, mySoldiers);
    if (ratio > 1.8 && (!worst || ratio > worst.ratio)) worst = { id, ratio };
  }
  const allies = getAllianceCount(n);
  if (worst) {
    const o = state.nations[worst.id];
    add({
      key: `dip_threat_${worst.id}`,
      advisor: 'disisleri',
      kind: 'warning',
      priority: 60,
      title: `${o.shortName} düşmanca ve senden ${worst.ratio.toFixed(1).replace('.', ',')} kat güçlü`,
      text:
        allies === 0
          ? `Hiç müttefikin yok. Bir büyük güçle ittifak ara, ${o.shortName} ile ilişkileri düzelt ya da sınırını güçlendir.`
          : `İlişki ${Math.round(n.relations[worst.id]?.score ?? 0)}. Müttefiklerinin seni gerçekten savunup savunmayacağına ve sınır garnizonlarına bak.`,
      layer: 'diplomacy',
      action: 'Diplomasiye git',
    });
  } else if (allies === 0 && getMaxAllies(n) > 0 && getGuarantors(state, pid).length === 0 && provs.length <= 6) {
    add({
      key: 'dip_noally',
      advisor: 'disisleri',
      kind: 'suggestion',
      priority: 26,
      title: 'Hiç müttefikin ya da koruyucun yok',
      text: 'Küçük bir devlet için güçlü bir müttefik en iyi sigortadır. İlişkisi iyi bir büyük güçle ittifak dene.',
      layer: 'diplomacy',
    });
  }
  // Savaş gidişatı
  for (const w of getAllWarsForNation(state, pid)) {
    const side = sideOf(w, pid);
    if (!side) continue;
    const score = side === 'attacker' ? w.warScore : -w.warScore;
    const exh = (side === 'attacker' ? w.attackerExhaustion : w.defenderExhaustion) ?? 0;
    const leader = w.attackerId === pid || w.defenderId === pid;
    const enemyId = side === 'attacker' ? w.defenderId : w.attackerId;
    const enemy = state.nations[enemyId];
    if (leader && score >= 40) {
      add({
        key: `dip_peace_win_${w.id}`,
        advisor: 'disisleri',
        kind: 'opportunity',
        priority: 62,
        title: `${enemy?.shortName ?? 'Düşman'} ile savaşta üstünsün (savaş skoru ${Math.round(score)})`,
        text: 'Barış masasında güçlüsün. Savaşı uzatmak yorgunluk ve borç getirir; istediğin toprakları şimdi barışla alabilirsin.',
        layer: 'diplomacy',
        action: 'Barışa git',
      });
    } else if (score <= -30 || exh >= 60) {
      add({
        key: `dip_peace_lose_${w.id}`,
        advisor: 'disisleri',
        kind: 'warning',
        priority: 66,
        title: score <= -30 ? `${enemy?.shortName ?? 'Düşman'} ile savaş kötü gidiyor (skor ${Math.round(score)})` : `Savaş yorgunluğu %${Math.round(exh)}`,
        text: 'Kayıplar büyüdükçe barış şartları ağırlaşır ve yorgunluk istikrarı eritir. Erken bir barış daha ucuza gelebilir.',
        layer: 'diplomacy',
      });
    }
  }
  // Koalisyon
  const coalition = Object.values(state.nations).filter((o) => o.coalitionAgainstId === pid);
  if (coalition.length > 0) {
    add({
      key: 'dip_coalition',
      advisor: 'disisleri',
      kind: 'warning',
      priority: 68,
      title: `${coalition.length} ülke sana karşı koalisyonda`,
      text: `${coalition.slice(0, 3).map((c) => c.shortName).join(', ')}${coalition.length > 3 ? '…' : ''}. Yeni bir savaş hepsini birden üstüne çekebilir. Bir süre barışçıl kalmak tehdidi azaltır.`,
      layer: 'diplomacy',
    });
  } else if ((n.threat ?? 0) >= 55) {
    add({
      key: 'dip_threat_level',
      advisor: 'disisleri',
      kind: 'warning',
      priority: 46,
      title: `Saldırganlık algısı yüksek (%${Math.round(n.threat ?? 0)})`,
      text: 'Komşular seni tehdit olarak görmeye başladı; böyle giderse sana karşı koalisyon kurulabilir.',
      layer: 'diplomacy',
    });
  }
  // Hazır savaş gerekçesi
  const ready = (n.warJustifications ?? []).filter((j) => j.ready);
  if (ready.length > 0 && enemies.size === 0) {
    const j = ready[0];
    add({
      key: `dip_cb_${j.targetNationId}`,
      advisor: 'disisleri',
      kind: 'opportunity',
      priority: 36,
      title: `${state.nations[j.targetNationId]?.shortName ?? 'Hedef'} için savaş gerekçen hazır`,
      text: `Gerekçe ${j.readyUntilYear} yılına kadar geçerli. Savaş ilan etmeden önce iki tarafın müttefiklerini ve ordularını karşılaştır.`,
      layer: 'diplomacy',
    });
  }
}

// ───────── İçişleri ─────────
function interior(state: WorldState, n: Nation, provs: Province[], add: Add) {
  const revolts = provs.filter((p) => p.revolt);
  if (revolts.length > 0) {
    add({
      key: 'int_revolt',
      advisor: 'icisleri',
      kind: 'critical',
      priority: 90,
      title: `${revolts.length === 1 ? revolts[0].name : `${revolts.length} eyalet`}: isyan!`,
      text: 'İsyancılar eyaleti ele geçirebilir. Bir ordu gönder ya da garnizonu artır; sonra huzursuzluğun nedenine (kültür, vergi, bütünleşme) bak.',
      layer: 'map',
      provinceId: revolts[0].id,
      action: 'Haritada göster',
    });
  }
  const hot = provs.filter((p) => !p.revolt && p.unrest >= 60).sort((a, b) => b.unrest - a.unrest);
  if (hot.length > 0) {
    add({
      key: `int_unrest_${hot[0].id}`,
      advisor: 'icisleri',
      kind: 'warning',
      priority: 64,
      title: `${hot[0].name} kaynıyor (huzursuzluk %${Math.round(hot[0].unrest)})${hot.length > 1 ? ` ve ${hot.length - 1} eyalet daha` : ''}`,
      text: 'Huzursuzluk %70 civarını geçince isyan riski başlar. Ek garnizon koy, bütünleşmeyi hızlandır ya da o kültürü kabul etmeyi düşün.',
      layer: 'map',
      provinceId: hot[0].id,
      action: 'Haritada göster',
    });
  }
  if (n.stability < 35) {
    add({
      key: 'int_stability',
      advisor: 'icisleri',
      kind: n.stability < 20 ? 'critical' : 'warning',
      priority: n.stability < 20 ? 85 : 60,
      title: `İstikrar düşük (%${Math.round(n.stability)})`,
      text: 'Düşük istikrar emir sayısını azaltır, isyan ve darbe riskini artırır. Vergileri hafiflet, savaşları bitir, hizip taleplerini karşıla.',
      layer: 'politics',
      action: 'Siyasete git',
    });
  }
  if (n.reform && n.stability < 28) {
    add({
      key: 'int_reform_risk',
      advisor: 'icisleri',
      kind: 'critical',
      priority: 88,
      title: `${n.reform.name} çökmek üzere`,
      text: `İstikrar %15'in altına inerse reform başarısız olur. Şu an %${Math.round(n.stability)}. Savaştan kaçın, vergileri indir.`,
      layer: 'politics',
    });
  }
  if (n.nextElectionYear && n.nextElectionYear - state.year <= 1 && (n.electionSupportPct ?? 50) < 45) {
    add({
      key: 'int_election',
      advisor: 'icisleri',
      kind: 'warning',
      priority: 57,
      title: `${n.nextElectionYear} seçimi yaklaşıyor, destek %${Math.round(n.electionSupportPct ?? 0)}`,
      text: 'Seçimi kaybedersen hükümet ve politikalar değişir. Hiziplerin taleplerine bak, istikrarı yükselt.',
      layer: 'politics',
    });
  }
  if ((n.coupRisk ?? 0) >= 50 || (n.militaryLoyalty ?? 100) < 35) {
    add({
      key: 'int_coup',
      advisor: 'icisleri',
      kind: 'warning',
      priority: 72,
      title: 'Ordu huzursuz: darbe riski',
      text: `Darbe riski %${Math.round(n.coupRisk ?? 0)}, ordu sadakati %${Math.round(n.militaryLoyalty ?? 0)}. Ordu bütçesini ve askerî hizbin memnuniyetini artır.`,
      layer: 'politics',
    });
  }
  if ((n.overextension ?? 0) >= 40) {
    add({
      key: 'int_overext',
      advisor: 'icisleri',
      kind: 'warning',
      priority: 52,
      title: `Aşırı genişleme %${Math.round(n.overextension ?? 0)}`,
      text: 'Bütünleşmemiş topraklar fazla. Yeni fetihten önce eldekileri bütünleştir; aksi halde emirler azalır ve isyan riski artar.',
      layer: 'map',
    });
  }
  // Bütünleşme hızlandırma fırsatı
  const integ = provs
    .filter((p) => getIntegration(p) < 60)
    .filter((p) => {
      try {
        return canAccelerateIntegration(state, p).ok;
      } catch {
        return false;
      }
    })
    .sort((a, b) => getIntegration(a) - getIntegration(b));
  if (integ.length > 0) {
    add({
      key: 'int_integrate',
      advisor: 'icisleri',
      kind: 'suggestion',
      priority: 34,
      title: `${integ[0].name} bütünleşmesi %${Math.round(getIntegration(integ[0]))}`,
      text: `Yeni vali ve eşraf uzlaşmasıyla bütünleşmeyi hızlandırabilirsin (1 emir ve altın). Bütünleşmiş eyalet daha çok vergi ve asker verir.${integ.length > 1 ? ` ${integ.length - 1} eyalet daha bekliyor.` : ''}`,
      layer: 'map',
      provinceId: integ[0].id,
      action: 'Haritada göster',
    });
  }
  // Kültür kabulü
  const accepted = n.acceptedCultures ?? [];
  if (accepted.length < getMaxAcceptedCultures(n)) {
    const cultures = new Set(provs.map((p) => p.cultureMix[0]?.name).filter((c): c is string => !!c && !accepted.includes(c)));
    for (const c of cultures) {
      const info = getCultureAcceptInfo(state, n, c);
      if (info.eligible && info.avgUnrest >= 25) {
        add({
          key: `int_culture_${c}`,
          advisor: 'icisleri',
          kind: 'opportunity',
          priority: 37,
          title: `${c} kültürünü kabul edebilirsin`,
          text: `Nüfus payı %${Math.round(info.popShare * 100)}, ${info.provCount} eyalette çoğunluk, ortalama huzursuzluk %${Math.round(info.avgUnrest)}. Kabul edilen kültür daha az radikalleşir.`,
          layer: 'politics',
        });
        break;
      }
    }
  }
}

// ───────── Gelişme ─────────
function development(state: WorldState, n: Nation, add: Add) {
  if (!n.activeTechId) {
    const avail = TECH_ITEMS.filter((t) => canResearchTech(n, t).ok).length;
    if (avail > 0)
      add({
        key: 'dev_research',
        advisor: 'gelisme',
        kind: 'warning',
        priority: 78,
        title: 'Araştırma seçili değil',
        text: `Araştırma puanları birikiyor ama hiçbir teknolojiye harcanmıyor. ${avail} teknoloji araştırılabilir.`,
        layer: 'tech',
        action: 'Teknolojiye git',
      });
  }
  if (!n.activeIdeaId) {
    const avail = CULTURAL_IDEAS.filter((i) => {
      try {
        return canAdoptIdea(state, n, i).ok;
      } catch {
        return false;
      }
    }).length;
    if (avail > 0)
      add({
        key: 'dev_idea',
        advisor: 'gelisme',
        kind: 'suggestion',
        priority: 46,
        title: 'Kültürel fikir seçili değil',
        text: `Kültür puanları boşa birikiyor. ${avail} fikir benimsenebilir.`,
        layer: 'tech',
        action: 'Fikirlere git',
      });
  }
  const om = n.ordersMax ?? 0;
  const or = n.ordersRemaining ?? 0;
  if (om > 0 && or >= Math.ceil(om * 0.6)) {
    add({
      key: 'dev_orders',
      advisor: 'gelisme',
      kind: 'suggestion',
      priority: 32,
      title: `${or} emir hakkın kullanılmadı`,
      text: 'Emirler mevsim sonunda birikmez. İnşaat başlatmak, bütünleşmeyi hızlandırmak, diplomatik eylem ya da ordu emri vermek emir harcar.',
      action: 'Ekonomiye git',
      layer: 'economy',
    });
  }
  const gross = grossRevenue(n);
  if ((n.constructionQueue ?? []).length === 0 && n.treasury > 250 && n.treasury > gross * 2 && !(gross > 0 && n.treasury > gross * 8)) {
    add({
      key: 'dev_build',
      advisor: 'gelisme',
      kind: 'suggestion',
      priority: 30,
      title: 'Hiçbir inşaat sürmüyor',
      text: 'Bir eyalete dokunup bina kurabilirsin: çiftlik tahıl, atölye ve fabrika sanayi, okul okuryazarlık, kışla asker getirir.',
      layer: 'economy',
      action: 'Ekonomiye git',
    });
  }
  const tp = n.taxPolicy;
  if (tp && tp.educationBudget < 20 && (n.lastBudget?.net ?? 0) > 0) {
    add({
      key: 'dev_education',
      advisor: 'gelisme',
      kind: 'suggestion',
      priority: 27,
      title: `Eğitim bütçesi düşük (%${tp.educationBudget})`,
      text: 'Okuryazarlık araştırmayı hızlandırır ve gelişmişlik düzeyi atlamak için gerekir. Bütçe fazla verirken eğitime pay ayırmak uzun vadede kazandırır.',
      layer: 'economy',
    });
  }
  // Düzey atlama yaklaşıyor
  const t = n.devTier ?? 1;
  if (t > 1 && !n.reform) {
    const conds = describeConditions(state, n, tierUpConditions(t - 1));
    const missing = conds.filter((c) => !c.ok);
    if (missing.length > 0 && missing.length <= 2 && missing.every((m) => (m.progress ?? 0) >= 0.75)) {
      add({
        key: 'dev_tier',
        advisor: 'gelisme',
        kind: 'opportunity',
        priority: 41,
        title: `Düzey ${t - 1}${t - 1 === 2 ? "'ye" : "'e"} çıkmaya ${missing.length} koşul kaldı`,
        text: `Eksik: ${missing.map((m) => m.text).join('; ')}. Koşullar tamamlanınca ulusal yolunda reform kartı açılır.`,
        layer: 'politics',
        action: 'Siyasete git',
      });
    }
  }
}
