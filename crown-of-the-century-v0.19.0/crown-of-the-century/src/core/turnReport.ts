import { getBuildingLabel } from './data/cultureSpheres';
import { CULTURAL_IDEAS, getLocalizedIdea } from './data/cultureData';
import { TECH_ITEMS } from './data/referenceData';
import { getFronts, getPlayerSide } from './fronts';
import { getNavalFronts, getNavalPlayerSide } from './naval';
import { REGIMENT_COSTS, SHIP_COSTS, getAllWarsForNation } from './simulation';
import {
  BUILDING_LABELS,
  ChronicleEvent,
  ConstructionProject,
  LayerId,
  RecruitOrder,
  ShipOrder,
  TurnReport,
  TurnReportCategory,
  TurnReportItem,
  TurnReportSeverity,
  WorldState,
} from './types';

// Mevsim raporu: tur geçmeden önce oyuncunun durumunun bir fotoğrafı alınır, tur geçince farklar
// okunur ve "neler oldu" listesi çıkarılır. Hiçbir oyun kuralını değiştirmez; yalnızca okur.

interface WarSnap {
  id: string;
  side: 'attacker' | 'defender';
  leader: boolean;
  enemyLeaderId: string;
  ownLeaderId: string;
}

export interface ReportSnapshot {
  turn: number;
  treasury: number;
  stability: number;
  prestige: number;
  techs: string[];
  ideas: string[];
  construction: ConstructionProject[];
  ships: ShipOrder[];
  recruits: RecruitOrder[];
  owned: string[];
  myOccupied: string[]; // kendi eyaletlerimizden düşman elindekiler
  foreignHeld: string[]; // elimizdeki yabancı eyaletler
  revolts: string[];
  highUnrest: string[];
  wars: WarSnap[];
  allies: string[];
  proposals: string[];
  armies: Record<string, string>; // id -> ad
  fronts: string[];
  navalFronts: string[];
  decisionId: string | null;
  chronicleTop: ChronicleEvent | null;
}

function warSide(w: { attackerId: string; defenderId: string; attackerAllies?: string[]; defenderAllies?: string[] }, id: string): 'attacker' | 'defender' | null {
  if (w.attackerId === id || w.attackerAllies?.includes(id)) return 'attacker';
  if (w.defenderId === id || w.defenderAllies?.includes(id)) return 'defender';
  return null;
}

export function takeReportSnapshot(state: WorldState): ReportSnapshot {
  const pid = state.playerNationId;
  const n = state.nations[pid];
  const provs = Object.values(state.provinces);
  const wars: WarSnap[] = [];
  for (const w of getAllWarsForNation(state, pid)) {
    const side = warSide(w, pid);
    if (!side) continue;
    wars.push({
      id: w.id,
      side,
      leader: side === 'attacker' ? w.attackerId === pid : w.defenderId === pid,
      enemyLeaderId: side === 'attacker' ? w.defenderId : w.attackerId,
      ownLeaderId: side === 'attacker' ? w.attackerId : w.defenderId,
    });
  }
  const armies: Record<string, string> = {};
  for (const a of Object.values(state.armies)) if (a.ownerId === pid) armies[a.id] = a.name;
  for (const sq of Object.values(state.squadrons ?? {})) if (sq.cargo && sq.cargo.ownerId === pid) armies[sq.cargo.id] = sq.cargo.name;
  return {
    turn: state.turn,
    treasury: n?.treasury ?? 0,
    stability: n?.stability ?? 0,
    prestige: n?.prestige ?? 0,
    techs: [...(n?.unlockedTechs ?? [])],
    ideas: [...(n?.unlockedIdeas ?? [])],
    construction: (n?.constructionQueue ?? []).map((p) => ({ ...p })),
    ships: (n?.shipQueue ?? []).map((o) => ({ ...o })),
    recruits: (n?.recruitQueue ?? []).map((o) => ({ ...o })),
    owned: provs.filter((p) => p.ownerId === pid).map((p) => p.id),
    myOccupied: provs.filter((p) => p.ownerId === pid && p.controllerId && p.controllerId !== pid).map((p) => p.id),
    foreignHeld: provs.filter((p) => p.ownerId !== pid && p.controllerId === pid).map((p) => p.id),
    revolts: provs.filter((p) => p.ownerId === pid && p.revolt).map((p) => p.id),
    highUnrest: provs.filter((p) => p.ownerId === pid && p.unrest >= 70).map((p) => p.id),
    wars,
    allies: Object.entries(n?.relations ?? {}).filter(([, r]) => r?.alliance).map(([id]) => id),
    proposals: (state.incomingProposals ?? []).map((p) => p.id),
    armies,
    fronts: getFronts(state).filter((f) => f.attackerId === pid || f.defenderId === pid || getPlayerSide(state, f) !== null).map((f) => f.id),
    navalFronts: getNavalFronts(state).filter((f) => f.attackerId === pid || f.defenderId === pid || getNavalPlayerSide(state, f) !== null).map((f) => f.id),
    decisionId: state.pendingDecision?.id ?? null,
    chronicleTop: state.chronicle[0] ?? null,
  };
}

const URGENT_PROPOSALS = new Set(['call_to_arms', 'peace_offer', 'coalition_ultimatum']);

function listNames(names: string[], max = 3): string {
  if (names.length <= max) return names.join(', ');
  return `${names.slice(0, max).join(', ')} ve ${names.length - max} diğer`;
}

export function buildTurnReport(state: WorldState, before: ReportSnapshot): TurnReport {
  const pid = state.playerNationId;
  const n = state.nations[pid];
  const items: TurnReportItem[] = [];
  let seq = 0;
  const add = (severity: TurnReportSeverity, category: TurnReportCategory, text: string, opts: { detail?: string; layer?: LayerId; provinceId?: string } = {}) => {
    items.push({ id: `r${state.turn}_${seq++}`, severity, category, text, ...opts });
  };
  const nm = (id: string) => state.nations[id]?.shortName ?? id;
  const pn = (id: string) => state.provinces[id]?.name ?? id;
  const after = takeReportSnapshot(state);

  if (!n) return { turn: state.turn, year: state.year, season: state.season, items, treasuryDelta: 0, stabilityDelta: 0, prestigeDelta: 0, net: 0 };

  // ---- Savaşlar ----
  const beforeWars = new Map(before.wars.map((w) => [w.id, w]));
  const afterWars = new Map(after.wars.map((w) => [w.id, w]));
  for (const w of after.wars) {
    if (beforeWars.has(w.id)) continue;
    const war = state.wars.find((x) => x.id === w.id);
    if (w.leader && w.side === 'defender') {
      add('critical', 'savas', `${nm(w.enemyLeaderId)} size savaş açtı!`, { detail: war?.casusBelli ? `Gerekçe: ${war.casusBelli}` : undefined, layer: 'battle' });
    } else if (!w.leader) {
      add('critical', 'savas', `Müttefikiniz ${nm(w.ownLeaderId)} için savaştasınız: karşı taraf ${nm(w.enemyLeaderId)}.`, { layer: 'battle' });
    }
  }
  for (const w of before.wars) {
    if (afterWars.has(w.id)) continue;
    add('important', 'savas', `${nm(w.enemyLeaderId)} ile savaş sona erdi.`, { layer: 'diplomacy' });
  }

  // ---- Teklifler ----
  const oldProps = new Set(before.proposals);
  for (const p of state.incomingProposals ?? []) {
    if (oldProps.has(p.id)) continue;
    const sev: TurnReportSeverity = URGENT_PROPOSALS.has(p.type) ? 'critical' : p.type === 'non_aggression' || p.type === 'trade_agreement' ? 'info' : 'important';
    const from = nm(p.fromNationId);
    add(sev, 'diplomasi', p.title.includes(from) ? p.title : `${from}: ${p.title}`, {
      detail: p.reasonSummary || undefined,
      layer: 'diplomacy',
    });
  }

  // ---- Toprak ----
  const ownedBefore = new Set(before.owned);
  const ownedAfter = new Set(after.owned);
  const gained = after.owned.filter((id) => !ownedBefore.has(id));
  const lost = before.owned.filter((id) => !ownedAfter.has(id));
  if (gained.length > 0) add('important', 'toprak', `Topraklarınıza katıldı: ${listNames(gained.map(pn))}.`, { provinceId: gained[0], layer: 'map' });
  if (lost.length > 0) add('critical', 'toprak', `Kaybedilen eyalet: ${listNames(lost.map(pn))}.`, { provinceId: lost[0], layer: 'map' });
  const occBefore = new Set(before.myOccupied);
  const occAfter = new Set(after.myOccupied);
  const newlyOcc = after.myOccupied.filter((id) => !occBefore.has(id));
  const freed = before.myOccupied.filter((id) => !occAfter.has(id) && ownedAfter.has(id));
  for (const id of newlyOcc) {
    const holder = state.provinces[id]?.controllerId;
    add('critical', 'savas', `${pn(id)} ${holder ? nm(holder) + ' tarafından ' : ''}işgal edildi!`, { provinceId: id, layer: 'map' });
  }
  if (freed.length > 0) add('important', 'savas', `Düşman işgalinden kurtarıldı: ${listNames(freed.map(pn))}.`, { provinceId: freed[0], layer: 'map' });
  const heldBefore = new Set(before.foreignHeld);
  const newlyHeld = after.foreignHeld.filter((id) => !heldBefore.has(id) && !ownedAfter.has(id));
  if (newlyHeld.length > 0) add('important', 'savas', `Ordularınız ele geçirdi: ${listNames(newlyHeld.map(pn))}.`, { provinceId: newlyHeld[0], layer: 'map' });

  // ---- İsyan ve huzursuzluk ----
  const revBefore = new Set(before.revolts);
  const revAfter = new Set(after.revolts);
  for (const id of after.revolts) {
    if (revBefore.has(id)) continue;
    const r = state.provinces[id]?.revolt;
    add('critical', 'isyan', `${pn(id)} eyaletinde isyan çıktı${r ? ` (${r.rebels.toLocaleString('tr-TR')} isyancı)` : ''}!`, {
      detail: 'Eyalete ordu gönderin ya da bütünleşmeyi hızlandırın; bastırılmazsa eyalet kopabilir.',
      provinceId: id,
      layer: 'map',
    });
  }
  for (const id of before.revolts) {
    if (revAfter.has(id)) continue;
    if (ownedAfter.has(id)) add('important', 'isyan', `${pn(id)} isyanı sona erdi.`, { provinceId: id, layer: 'map' });
  }
  const unrestBefore = new Set(before.highUnrest);
  const newUnrest = after.highUnrest.filter((id) => !unrestBefore.has(id) && !revAfter.has(id));
  if (newUnrest.length > 0) {
    add('important', 'isyan', `Huzursuzluk tehlikeli düzeyde (%70+): ${listNames(newUnrest.map(pn))}.`, { provinceId: newUnrest[0], layer: 'map' });
  }

  // ---- Ordular ve cepheler ----
  const atSea = new Set(Object.values(state.squadrons ?? {}).map((sq) => sq.cargo?.id).filter((x): x is string => !!x));
  const lostArmies = Object.keys(before.armies).filter((id) => !state.armies[id] && !atSea.has(id));
  if (lostArmies.length > 0) add('critical', 'ordu', `Dağılan ordu: ${listNames(lostArmies.map((id) => before.armies[id]))}.`, { layer: 'military' });
  const oldFronts = new Set(before.fronts);
  for (const f of getFronts(state)) {
    if (oldFronts.has(f.id) || !after.fronts.includes(f.id)) continue;
    const kind = f.kind === 'siege' ? 'kuşatması başladı' : 'muharebesi başladı';
    add('important', 'savas', `${pn(f.provinceId)} ${kind}: ${nm(f.attackerId)} – ${nm(f.defenderId)}.`, {
      detail: 'Cephe ekranından bu mevsimin taktiğini seçin.',
      provinceId: f.provinceId,
      layer: 'battle',
    });
  }
  const oldNaval = new Set(before.navalFronts);
  for (const f of getNavalFronts(state)) {
    if (oldNaval.has(f.id) || !after.navalFronts.includes(f.id)) continue;
    add('important', 'donanma', `Deniz muharebesi başladı: ${nm(f.attackerId)} – ${nm(f.defenderId)}.`, { layer: 'battle' });
  }

  // ---- Asker yetiştirme ----
  const recAfter = new Set(after.recruits.map((o) => o.id));
  const joined: string[] = [];
  for (const o of before.recruits) {
    if (recAfter.has(o.id)) continue;
    const regId = `reg_${o.type}_${o.id}`;
    const army = Object.values(state.armies).find((a) => a.ownerId === pid && a.regiments.some((r) => r.id === regId));
    const label = REGIMENT_COSTS[o.type].label;
    if (!army) add('important', 'ordu', `${label} eğitim yeri düştüğü için dağıtıldı; askerler havuza döndü.`, { layer: 'military' });
    else if (!before.armies[army.id]) add('important', 'ordu', `${army.name} ${pn(army.provinceId)} eyaletinde sahaya çıktı.`, { provinceId: army.provinceId, layer: 'military' });
    else joined.push(`${label} → ${army.name}`);
  }
  if (joined.length > 0) add('info', 'ordu', `Eğitimi biten birlikler katıldı: ${listNames(joined, 4)}.`, { layer: 'military' });

  // ---- Tersane ----
  const shipAfter = new Set(after.ships.map((o) => o.id));
  const delivered: Record<string, number> = {};
  for (const o of before.ships) {
    if (shipAfter.has(o.id)) continue;
    const label = o.cls === 'merchant' ? 'Ticaret Gemisi' : SHIP_COSTS[o.cls].label;
    delivered[label] = (delivered[label] ?? 0) + 1;
  }
  const dl = Object.entries(delivered).map(([k, v]) => `${v} ${k}`);
  if (dl.length > 0) add('info', 'donanma', `Tersaneden denize indi: ${dl.join(', ')}.`, { layer: 'military' });

  // ---- Araştırma ve fikirler ----
  const newTechs = after.techs.filter((t) => !before.techs.includes(t));
  for (const t of newTechs) {
    const tech = TECH_ITEMS.find((x) => x.id === t);
    const next = n.activeTechId ? TECH_ITEMS.find((x) => x.id === n.activeTechId) : null;
    add('important', 'arastirma', `Araştırma tamamlandı: ${tech?.name ?? t}.`, {
      detail: next ? `Sıradaki araştırma: ${next.name} (otomatik seçildi; Teknoloji ekranından değiştirebilirsiniz).` : 'Araştırılacak yeni teknoloji kalmadı.',
      layer: 'tech',
    });
  }
  const newIdeas = after.ideas.filter((t) => !before.ideas.includes(t));
  for (const id of newIdeas) {
    const def = CULTURAL_IDEAS.find((x) => x.id === id);
    const loc = def ? getLocalizedIdea(def, pid) : null;
    add('important', 'arastirma', `Yeni fikir açıldı: ${loc?.name ?? id}.`, { detail: def?.unlocksLabel, layer: 'tech' });
  }

  // ---- İnşaat ----
  const consAfter = new Set((n.constructionQueue ?? []).map((p) => p.id));
  const built: Array<{ text: string; provinceId: string }> = [];
  for (const p of before.construction) {
    if (consAfter.has(p.id)) continue;
    const prov = state.provinces[p.provinceId];
    if (!prov || prov.ownerId !== pid) continue;
    built.push({ text: `${getBuildingLabel(p.buildingId, pid, BUILDING_LABELS[p.buildingId], prov)} (${prov.name})`, provinceId: prov.id });
  }
  if (built.length > 0) {
    add('info', 'insaat', `İnşaat tamamlandı: ${listNames(built.map((b) => b.text), 4)}.`, { provinceId: built.length === 1 ? built[0].provinceId : undefined, layer: 'economy' });
  }
  if (before.construction.length > 0 && (n.constructionQueue ?? []).length === 0) {
    add('info', 'insaat', 'İnşaat sırası boşaldı.', { detail: 'Yeni bina için bir eyalete tıklayın ya da Ekonomi ekranına bakın.', layer: 'economy' });
  }

  // ---- İttifaklar ----
  const alliesAfter = new Set(after.allies);
  const alliesBefore = new Set(before.allies);
  for (const id of before.allies) if (!alliesAfter.has(id)) add('important', 'diplomasi', `${nm(id)} ile ittifak sona erdi.`, { layer: 'diplomacy' });
  for (const id of after.allies) if (!alliesBefore.has(id)) add('info', 'diplomasi', `${nm(id)} ile ittifak kuruldu.`, { layer: 'diplomacy' });

  // ---- Karar ----
  if (state.pendingDecision && state.pendingDecision.id !== before.decisionId) {
    add('important', 'politika', `Karar bekliyor: ${state.pendingDecision.title}.`, { layer: 'politics' });
  }

  // ---- Hazine ve istikrar ----
  const net = n.lastBudget?.net ?? 0;
  if (n.treasury < 0) {
    add('critical', 'ekonomi', `Hazine eksiye düştü (${Math.round(n.treasury)}).`, { detail: 'Vergileri artırın, giderleri kısın ya da borç alın; uzun süren açık iflasa götürür.', layer: 'economy' });
  } else if (net < 0 && n.treasury + net * 4 < 0) {
    add(n.treasury + net * 2 < 0 ? 'important' : 'info', 'ekonomi', `Bütçe açık veriyor (${Math.round(net)}/mevsim); hazine yaklaşık ${Math.max(1, Math.floor(n.treasury / -net))} mevsim dayanır.`, { layer: 'economy' });
  }
  const stabDelta = Math.round(n.stability - before.stability);
  if (stabDelta <= -5) add('important', 'politika', `İstikrar ${-stabDelta} puan düştü (%${Math.round(n.stability)}).`, { layer: 'politics' });

  // ---- Vakayiname: bu mevsim yazılan diğer olaylar ----
  const topIdx = before.chronicleTop ? state.chronicle.indexOf(before.chronicleTop) : state.chronicle.length;
  const fresh = state.chronicle.slice(0, topIdx < 0 ? 40 : Math.min(topIdx, 40));
  const myName = n.shortName;
  for (const c of fresh) {
    // Araştırma, fikir ve inşaat yukarıda ayrıca yazıldı
    if (/^(tech|idea|bld)_/.test(c.id)) continue;
    if (c.id.startsWith('goal_')) {
      add(c.id.startsWith('goal_done') ? 'important' : 'info', 'politika', c.text, { layer: 'politics' });
      continue;
    }
    // İç işler kayıtları yalnız oyuncu için yazılır; savaş ve diplomasi kayıtları ise bütün dünyayı kapsar
    const mine =
      c.id.startsWith('front_') ||
      c.text.includes(myName) ||
      c.category === 'istihbarat' ||
      c.category === 'politika' ||
      c.category === 'toplum' ||
      c.category === 'somurge';
    const cat: TurnReportCategory = !mine ? 'dunya' : c.category === 'savas' ? 'savas' : c.category === 'istihbarat' ? 'istihbarat' : c.category === 'diplomasi' ? 'diplomasi' : c.category === 'ekonomi' ? 'ekonomi' : 'politika';
    add(mine && c.category === 'savas' ? 'important' : 'info', cat, c.text, { layer: mine && c.category === 'savas' ? 'battle' : undefined });
  }

  const rank: Record<TurnReportSeverity, number> = { critical: 0, important: 1, info: 2 };
  items.sort((a, b) => rank[a.severity] - rank[b.severity] || (a.category === 'dunya' ? 1 : 0) - (b.category === 'dunya' ? 1 : 0));

  return {
    turn: state.turn,
    year: state.year,
    season: state.season,
    items,
    treasuryDelta: Math.round(n.treasury - before.treasury),
    stabilityDelta: stabDelta,
    prestigeDelta: Math.round(n.prestige - before.prestige),
    net: Math.round(net),
  };
}

// Raporda gösterilmeye değer bir şey var mı (önemli ya da kritik)?
export function reportHasNews(r: TurnReport | null | undefined, minSeverity: TurnReportSeverity = 'important'): boolean {
  if (!r) return false;
  const rank: Record<TurnReportSeverity, number> = { critical: 0, important: 1, info: 2 };
  return r.items.some((i) => rank[i.severity] <= rank[minSeverity]);
}

// ---- Bekleyen işler: gezinme düğmelerindeki rozetler ----
export interface AttentionCounts {
  diplomacy: number; // yanıt bekleyen teklifler
  battle: number; // taktik seçilmemiş cepheler
  politics: number; // isyan + bekleyen karar
  economy: number; // hazine eksi
  military: number; // eğitimdeki birlik + tersanedeki gemi (bilgi amaçlı)
}

export function getAttentionCounts(state: WorldState): AttentionCounts {
  const pid = state.playerNationId;
  const n = state.nations[pid];
  const myFronts = getFronts(state).filter((f) => getPlayerSide(state, f) !== null);
  const pendingFronts = myFronts.filter((f) => !(getPlayerSide(state, f) === 'attacker' ? f.attackerTactic : f.defenderTactic)).length;
  const navalMine = getNavalFronts(state).filter((f) => getNavalPlayerSide(state, f) !== null);
  const navalPending = navalMine.filter((f) => !(getNavalPlayerSide(state, f) === 'attacker' ? f.attackerTactic : f.defenderTactic)).length;
  const revolts = Object.values(state.provinces).filter((p) => p.ownerId === pid && p.revolt).length;
  return {
    diplomacy: (state.incomingProposals ?? []).length,
    battle: pendingFronts + navalPending,
    politics: revolts + (state.pendingDecision ? 1 : 0),
    economy: n && n.treasury < 0 ? 1 : 0,
    military: (n?.recruitQueue ?? []).length + (n?.shipQueue ?? []).filter((o) => o.cls !== 'merchant').length,
  };
}
