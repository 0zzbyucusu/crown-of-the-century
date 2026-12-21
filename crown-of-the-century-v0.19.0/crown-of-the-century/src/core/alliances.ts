// Crown of the Century — İttifaklar: savaş katkısı, çağrıya uyma ya da reddetme, ayrı barış,
// prestije bağlı ittifak sınırı ve ganimetin katkıya göre paylaşılması.
import { transferProvince } from './annexation';
import { canNationReachTarget, clamp, getAllWarsForNation, getNationActiveWar, getNationProvinces, getNationTotalArmyManpower, isAtWar, spendOrder } from './simulation';
import { ActiveWar, Nation, PeaceTermSelection, Province, WorldState } from './types';

// ───────────────────────── İttifak sınırı ─────────────────────────

/** Prestije göre en çok müttefik: küçük devlet 1–2, büyük güç 3–4 */
export function getMaxAllies(n: Nation): number {
  const p = n.prestige ?? 0;
  return p >= 90 ? 4 : p >= 55 ? 3 : p >= 25 ? 2 : 1;
}

export function getAllianceCount(n: Nation): number {
  return Object.values(n.relations).filter((r) => r.alliance).length;
}

export function canFormAlliance(a: Nation, b: Nation): { ok: boolean; reason?: string } {
  if (a.relations[b.id]?.alliance) return { ok: true };
  if (getAllianceCount(a) >= getMaxAllies(a)) return { ok: false, reason: `${a.shortName} ittifak sınırında (${getMaxAllies(a)} müttefik; sınır prestijle artar).` };
  if (getAllianceCount(b) >= getMaxAllies(b)) return { ok: false, reason: `${b.shortName} ittifak sınırında (${getMaxAllies(b)} müttefik).` };
  if (a.overlordId || b.overlordId) return { ok: false, reason: 'Uydu devlet kendi başına ittifak kuramaz.' };
  return { ok: true };
}

// ───────────────────────── Savaş katkısı ─────────────────────────

export function sideOf(w: ActiveWar, id: string): 'attacker' | 'defender' | null {
  if (w.attackerId === id || w.attackerAllies?.includes(id)) return 'attacker';
  if (w.defenderId === id || w.defenderAllies?.includes(id)) return 'defender';
  return null;
}

export function sideMembers(w: ActiveWar, side: 'attacker' | 'defender'): string[] {
  return side === 'attacker' ? [w.attackerId, ...(w.attackerAllies ?? [])] : [w.defenderId, ...(w.defenderAllies ?? [])];
}

/** nationId'nin enemyId'ye karşı yürüttüğü savaşa katkı puanı ekler */
export function addContribution(state: WorldState, nationId: string, enemyId: string, points: number): void {
  if (!(points > 0)) return;
  const info = getNationActiveWar(state, nationId, enemyId);
  if (!info) return;
  const w = info.war;
  if (!w.contribution) w.contribution = {};
  w.contribution[nationId] = Math.round(((w.contribution[nationId] ?? 0) + points) * 10) / 10;
}

/** Bir puanı birden çok ülkeye güç oranında böler */
export function addContributionSplit(state: WorldState, shares: Array<{ nationId: string; weight: number }>, enemyId: string, points: number): void {
  const total = shares.reduce((s, x) => s + Math.max(0, x.weight), 0);
  if (total <= 0) return;
  const byNation = new Map<string, number>();
  for (const x of shares) byNation.set(x.nationId, (byNation.get(x.nationId) ?? 0) + Math.max(0, x.weight));
  for (const [nid, wgt] of byNation) addContribution(state, nid, enemyId, (points * wgt) / total);
}

/** Tarafın katkı payları (toplam 1). Kimse puan almadıysa lider %100 sayılır. */
export function getContributionShares(w: ActiveWar, side: 'attacker' | 'defender'): Array<{ nationId: string; points: number; share: number }> {
  const members = sideMembers(w, side);
  const pts = members.map((id) => ({ nationId: id, points: Math.max(0, w.contribution?.[id] ?? 0) }));
  const total = pts.reduce((s, x) => s + x.points, 0);
  if (total <= 0) return pts.map((x, i) => ({ ...x, share: i === 0 ? 1 : 0 }));
  return pts.map((x) => ({ ...x, share: x.points / total }));
}

export function getShareOf(w: ActiveWar, nationId: string): number {
  const side = sideOf(w, nationId);
  if (!side) return 0;
  return getContributionShares(w, side).find((x) => x.nationId === nationId)?.share ?? 0;
}

// ───────────────────────── Çağrıya uymak ya da reddetmek ─────────────────────────

/** Yapay zekâ müttefik savaş çağrısına uyar mı? Savunma çağrısına daha istekli. */
export function aiAnswersCall(state: WorldState, allyId: string, leaderId: string, enemyId: string, defensive: boolean): boolean {
  const ally = state.nations[allyId];
  const leader = state.nations[leaderId];
  const enemy = state.nations[enemyId];
  if (!ally || !leader || !enemy) return false;
  let score = 45 + (ally.relations[leaderId]?.score ?? 0) * 0.5 - Math.max(0, ally.relations[enemyId]?.score ?? 0) * 0.4;
  if (defensive) score += 25;
  else score += ((ally.personality?.aggression ?? 50) - 50) * 0.3;
  if (getAllWarsForNation(state, allyId).length > 0) score -= 25;
  const ours = getNationTotalArmyManpower(state, allyId) + getNationTotalArmyManpower(state, leaderId);
  const theirs = Math.max(1, getNationTotalArmyManpower(state, enemyId));
  if (ours / theirs < 0.6) score -= 20;
  if (!canNationReachTarget(state, allyId, enemyId).reachable) score -= 10;
  if ((ally.stability ?? 50) < 30) score -= 10;
  score += (Math.random() - 0.5) * 16;
  return score >= 50;
}

/** Çağrıyı reddeden müttefik: ittifak (ve garanti) bozulur, prestij düşer */
export function refuseCall(state: WorldState, allyId: string, leaderId: string): void {
  const ally = state.nations[allyId];
  const leader = state.nations[leaderId];
  if (!ally || !leader) return;
  const a = ally.relations[leaderId];
  const b = leader.relations[allyId];
  if (a) {
    a.alliance = false;
    a.guarantee = false;
    a.score = clamp(a.score - 30, -100, 100);
  }
  if (b) {
    b.alliance = false;
    b.guarantee = false;
    b.score = clamp(b.score - 30, -100, 100);
  }
  ally.prestige = Math.max(0, ally.prestige - 12);
  if (allyId === state.playerNationId || leaderId === state.playerNationId) {
    state.chronicle.unshift({
      id: `refuse_${allyId}_${leaderId}_${state.turn}`,
      year: state.year,
      season: state.season,
      category: 'diplomasi',
      text: `${ally.shortName}, ${leader.shortName} devletinin savaş çağrısını reddetti: ittifak bozuldu (${ally.shortName} -12 prestij).`,
    });
  }
}

// ───────────────────────── Ganimet ─────────────────────────

export const OCCUPATION_DISCOUNT = 0.75;

/** Müttefik payıyla en çok kaç yeni eyalet istenebilir (asli topraklar hariç) */
export function getAllyProvinceCap(share: number): number {
  return share >= 0.4 ? 2 : 1;
}

/** Bir eyaletin, onu isteyen ülke için barış bedeli: kendi işgalindeyse indirimli */
export function adjustForOccupation(baseCost: number, prov: Province, claimantId: string): number {
  return Math.round(baseCost * (prov.controllerId === claimantId ? OCCUPATION_DISCOUNT : 1));
}

// ───────────────────────── Ayrı barış ─────────────────────────

export function isSideLeader(w: ActiveWar, id: string): boolean {
  return w.attackerId === id || w.defenderId === id;
}

export interface SeparatePeaceEval {
  ok: boolean;
  reason?: string;
  budget: number;
  cost: number;
  willAccept: boolean;
}

/** Lider olmayan taraf için ayrı barış: yalnız kendi talepleri, kendi katkı payıyla */
export function evaluateSeparatePeace(state: WorldState, warId: string, nationId: string, terms: PeaceTermSelection, provinceCost: (p: Province) => number): SeparatePeaceEval {
  const w = state.wars.find((x) => x.id === warId);
  if (!w) return { ok: false, reason: 'Savaş bulunamadı.', budget: 0, cost: 0, willAccept: false };
  const side = sideOf(w, nationId);
  if (!side) return { ok: false, reason: 'Bu savaşta değilsiniz.', budget: 0, cost: 0, willAccept: false };
  if (isSideLeader(w, nationId)) return { ok: false, reason: 'Savaşın lideri ayrı barış yapmaz; barış masasını kullanır.', budget: 0, cost: 0, willAccept: false };
  const enemyLeader = side === 'attacker' ? w.defenderId : w.attackerId;
  const fav = side === 'attacker' ? w.warScore : -w.warScore;
  const share = getShareOf(w, nationId);
  // Düşman, karşı ittifaktan bir devleti koparmak için biraz istekli olur
  const budget = Math.max(0, fav) * share + 10;
  let cost = 0;
  let nonCore = 0;
  for (const pid of terms.demandProvinceIds) {
    const p = state.provinces[pid];
    if (!p || p.ownerId !== enemyLeader) return { ok: false, reason: 'Ayrı barışta yalnız düşman liderinin eyaletleri istenebilir.', budget, cost, willAccept: false };
    cost += adjustForOccupation(provinceCost(p), p, nationId);
    if (!p.isCoreOf.includes(nationId)) nonCore += 1;
  }
  if (nonCore > 1) return { ok: false, reason: 'Ayrı barışta en çok 1 yeni eyalet istenebilir (asli topraklarınız hariç).', budget, cost, willAccept: false };
  if (terms.goldIndemnity > 0) cost += terms.goldIndemnity >= 260 ? 22 : 10;
  return { ok: true, budget: Math.round(budget), cost, willAccept: cost <= budget };
}

export function executeSeparatePeace(state: WorldState, warId: string, nationId: string, terms: PeaceTermSelection, provinceCost: (p: Province) => number): { ok: boolean; msg: string } {
  const ev = evaluateSeparatePeace(state, warId, nationId, terms, provinceCost);
  if (!ev.ok) return { ok: false, msg: ev.reason ?? 'Ayrı barış yapılamaz.' };
  if (!ev.willAccept) return { ok: false, msg: `Düşman bu şartları kabul etmiyor: talepler ${ev.cost} puan, payınıza düşen ${ev.budget} puan.` };
  const w = state.wars.find((x) => x.id === warId)!;
  const side = sideOf(w, nationId)!;
  const me = state.nations[nationId];
  if (nationId === state.playerNationId) {
    const ord = spendOrder(me, 1);
    if (!ord.ok) return ord;
  }
  const enemyLeader = side === 'attacker' ? w.defenderId : w.attackerId;
  const enemySide = sideMembers(w, side === 'attacker' ? 'defender' : 'attacker');
  const mySide = sideMembers(w, side).filter((x) => x !== nationId);
  const taken: string[] = [];
  for (const pid of terms.demandProvinceIds) {
    const p = state.provinces[pid];
    if (!p || p.ownerId !== enemyLeader) continue;
    transferProvince(state, p, nationId);
    taken.push(p.name);
  }
  if (terms.goldIndemnity > 0) {
    const e = state.nations[enemyLeader];
    const paid = Math.min(Math.max(0, e.treasury), terms.goldIndemnity);
    e.treasury -= paid;
    me.treasury += paid;
  }
  // Karşılıklı işgaller geri verilir
  for (const p of Object.values(state.provinces)) {
    const holder = p.controllerId ?? p.ownerId;
    if (holder === nationId && enemySide.includes(p.ownerId)) p.controllerId = p.ownerId;
    if (p.ownerId === nationId && enemySide.includes(holder)) p.controllerId = p.ownerId;
  }
  // Savaştan çık
  if (side === 'attacker') w.attackerAllies = (w.attackerAllies ?? []).filter((x) => x !== nationId);
  else w.defenderAllies = (w.defenderAllies ?? []).filter((x) => x !== nationId);
  // Ateşkes
  const truce = state.year + 3;
  for (const e of enemySide) {
    const r1 = me.relations[e];
    const r2 = state.nations[e]?.relations[nationId];
    if (r1) r1.truceUntilYear = truce;
    if (r2) r2.truceUntilYear = truce;
  }
  // Müttefikleri yüzüstü bırakmanın bedeli
  const broken: string[] = [];
  for (const a of mySide) {
    const r1 = me.relations[a];
    const r2 = state.nations[a]?.relations[nationId];
    if (r1) r1.score = clamp(r1.score - 25, -100, 100);
    if (r2) r2.score = clamp(r2.score - 25, -100, 100);
    if (r1?.alliance && (r1.score < 20 || a === (side === 'attacker' ? w.attackerId : w.defenderId))) {
      r1.alliance = false;
      if (r2) r2.alliance = false;
      broken.push(state.nations[a]?.shortName ?? a);
    }
  }
  me.prestige = Math.max(0, me.prestige - 6);
  for (const a of Object.values(state.armies)) if (a.ownerId === nationId && a.frontId) a.frontId = null;
  for (const f of state.fronts ?? []) {
    f.attackerArmyIds = f.attackerArmyIds.filter((id) => state.armies[id]?.ownerId !== nationId);
    f.defenderArmyIds = f.defenderArmyIds.filter((id) => state.armies[id]?.ownerId !== nationId);
  }
  const txt = `${me.shortName}, ${state.nations[enemyLeader]?.shortName} ile ayrı barış imzaladı${taken.length ? ` (${taken.join(', ')})` : ''}${broken.length ? `; ittifak bozuldu: ${broken.join(', ')}` : ''}.`;
  state.chronicle.unshift({ id: `sep_${warId}_${nationId}_${state.turn}`, year: state.year, season: state.season, category: 'diplomasi', text: txt });
  return { ok: true, msg: txt };
}

/** Yapay zekâ lider barış yaparken müttefiklerinin işgal ettiği eyaletleri, onların payı ve sınırı içinde ister */
export function buildAllyDemands(state: WorldState, w: ActiveWar, winnerId: string, loserIds: string[], provinceCost: (p: Province, claimant: string) => number): Record<string, string[]> {
  const side = sideOf(w, winnerId);
  if (!side) return {};
  const fav = Math.abs(w.warScore);
  const out: Record<string, string[]> = {};
  for (const { nationId, share } of getContributionShares(w, side)) {
    if (nationId === winnerId || share <= 0) continue;
    const budget = fav * share;
    const cap = getAllyProvinceCap(share);
    let spent = 0;
    let nonCore = 0;
    const occupied = Object.values(state.provinces)
      .filter((p) => loserIds.includes(p.ownerId) && p.controllerId === nationId && !p.isCapital)
      .sort((a, b) => Number(b.isCoreOf.includes(nationId)) - Number(a.isCoreOf.includes(nationId)));
    for (const p of occupied) {
      const c = provinceCost(p, nationId);
      if (spent + c > budget) continue;
      if (!p.isCoreOf.includes(nationId)) {
        if (nonCore >= cap) continue;
        nonCore += 1;
      }
      spent += c;
      (out[nationId] ??= []).push(p.id);
    }
  }
  return out;
}

export function nationsAlive(state: WorldState, ids: string[]): string[] {
  return ids.filter((id) => getNationProvinces(state, id).length > 0);
}


