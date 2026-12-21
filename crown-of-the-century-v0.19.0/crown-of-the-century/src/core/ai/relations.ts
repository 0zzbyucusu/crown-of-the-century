import { GOVERNMENT_RELATION_MATRIX } from '../data/politicsData';
import { THREAT_COALITION_WAR_THRESHOLD } from '../data/diplomacyData';
import { clamp, getNationProvinces, isAtWar } from '../simulation';
import { DiplomacyRelation, Nation, WorldState } from '../types';

// Her ülkenin kara sınırı paylaştığı ülkeler
export function getBorderMap(state: WorldState): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const p of Object.values(state.provinces)) {
    for (const nid of p.neighbors) {
      const other = state.provinces[nid]?.ownerId;
      if (!other || other === p.ownerId) continue;
      if (!map.has(p.ownerId)) map.set(p.ownerId, new Set());
      map.get(p.ownerId)!.add(other);
    }
  }
  return map;
}

function ensureRel(a: Nation, b: Nation): DiplomacyRelation {
  if (!a.relations[b.id]) a.relations[b.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  return a.relations[b.id];
}

// İki hanedan arasındaki yaşayan evlilik bağları (en fazla 2 sayılır)
function marriageTies(a: Nation, b: Nation): number {
  const count = (x: Nation, y: Nation) =>
    x.characters.filter((c) => c.alive && c.isDynasty && c.married && c.spouseNationId === y.id).length;
  return Math.min(2, count(a, b) + count(b, a));
}

function sharesEnemy(state: WorldState, a: Nation, b: Nation): boolean {
  for (const w of state.wars) {
    const att = [w.attackerId, ...(w.attackerAllies ?? [])];
    const def = [w.defenderId, ...(w.defenderAllies ?? [])];
    if ((att.includes(a.id) && att.includes(b.id)) || (def.includes(a.id) && def.includes(b.id))) return true;
  }
  return false;
}

// İki ülke arasındaki ilişkinin zamanla yöneldiği yapısal hedef (-60..80)
export function getRelationTarget(state: WorldState, a: Nation, b: Nation, borders: Map<string, Set<string>>): number {
  const ra = a.relations[b.id];
  const rb = b.relations[a.id];
  let t =
    ((GOVERNMENT_RELATION_MATRIX[a.government]?.[b.government] ?? 0) +
      (GOVERNMENT_RELATION_MATRIX[b.government]?.[a.government] ?? 0)) /
    2;
  if (ra?.alliance) t += 25;
  if (ra?.tradeAgreement) t += 10;
  t += marriageTies(a, b) * 8;
  if (ra?.embargo || rb?.embargo) t -= 25;
  if (sharesEnemy(state, a, b)) t += 15;
  const border = borders.get(a.id)?.has(b.id) ?? false;
  if (border && (a.personality.aggression >= 55 || b.personality.aggression >= 55)) t -= 15;
  if ((ra?.truceUntilYear ?? 0) > state.year || (rb?.truceUntilYear ?? 0) > state.year) t -= 20;
  if (a.coalitionAgainstId === b.id || b.coalitionAgainstId === a.id) t -= 25;
  return clamp(t, -60, 80);
}

function chronicle(state: WorldState, id: string, text: string) {
  state.chronicle.unshift({ id, year: state.year, season: state.season, category: 'diplomasi', text });
}

// Mevsimlik: yapay zekâ ilişkilerinin kayması, bozulan ittifak/anlaşmalar ve ambargo kararları
export function tickAIRelations(state: WorldState): void {
  const playerId = state.playerNationId;
  const alive = Object.values(state.nations).filter((n) => getNationProvinces(state, n.id).length > 0);
  const borders = getBorderMap(state);
  const provCount = new Map(alive.map((n) => [n.id, getNationProvinces(state, n.id).length]));

  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i];
      const b = alive[j];
      if (a.id === playerId || b.id === playerId) continue; // oyuncu ilişkileri oyuncunun diplomasisiyle yönetilir
      const ra = ensureRel(a, b);
      const rb = ensureRel(b, a);
      const target = getRelationTarget(state, a, b, borders);
      const cur = (ra.score + rb.score) / 2;
      const next = clamp(Math.round(cur + (target - cur) * 0.03 + (Math.random() - 0.5) * 3), -100, 100);
      ra.score = next;
      rb.score = next;

      // İlişki bozulunca ittifak ve ticaret anlaşması çözülür
      if (ra.alliance && next < -5 && !isAtWar(state, a.id, b.id)) {
        ra.alliance = rb.alliance = false;
        ra.militaryAccess = rb.militaryAccess = false;
        chronicle(state, `ally_break_${a.id}_${b.id}_${state.turn}`, `${a.shortName} ile ${b.shortName} arasındaki ittifak, kötüleşen ilişkiler yüzünden çözüldü.`);
      }
      if (ra.tradeAgreement && next < -25) {
        ra.tradeAgreement = rb.tradeAgreement = false;
      }
    }
  }

  // Ambargo kararları (yalnızca yapay zekâ uygular; hedef oyuncu da olabilir)
  for (const a of alive) {
    if (a.id === playerId || (provCount.get(a.id) ?? 0) < 2) continue;
    for (const x of alive) {
      if (x.id === a.id || Math.random() >= 0.2) continue;
      const r = ensureRel(a, x);
      const rev = ensureRel(x, a);
      if (!r.embargo) {
        const atWar = isAtWar(state, a.id, x.id);
        const hostileTrader = r.score <= -45 && (provCount.get(a.id) ?? 0) >= 3 && (a.personality.mercantile >= 60 || a.personality.aggression >= 55);
        const coalitionTarget = a.coalitionAgainstId === x.id && (x.threat ?? 0) >= THREAT_COALITION_WAR_THRESHOLD;
        if (!r.alliance && (atWar || hostileTrader || coalitionTarget)) {
          r.embargo = rev.embargo = true;
          r.embargoById = rev.embargoById = a.id;
          r.tradeAgreement = rev.tradeAgreement = false;
          r.score = clamp(r.score - 8, -100, 100);
          rev.score = clamp(rev.score - 8, -100, 100);
          const why = atWar ? 'savaş nedeniyle' : coalitionTarget ? 'koalisyon kararıyla' : 'düşmanca ilişkiler nedeniyle';
          if (x.id === playerId) {
            chronicle(state, `emb_${a.id}_${state.turn}`, `${a.shortName} size ${why} ticaret ambargosu uyguladı. Ticaret kapasiteniz düştü.`);
          }
        }
      } else if (r.embargoById === a.id) {
        // Yalnızca kendi koyduğu ambargoyu kaldırır
        const stillHostile = isAtWar(state, a.id, x.id) || r.score <= -30 || a.coalitionAgainstId === x.id;
        if (!stillHostile && Math.random() < 0.25) {
          r.embargo = rev.embargo = false;
          r.embargoById = rev.embargoById = null;
          if (x.id === playerId) {
            chronicle(state, `emb_lift_${a.id}_${state.turn}`, `${a.shortName} size uyguladığı ticaret ambargosunu kaldırdı.`);
          }
        }
      }
    }
  }
}
