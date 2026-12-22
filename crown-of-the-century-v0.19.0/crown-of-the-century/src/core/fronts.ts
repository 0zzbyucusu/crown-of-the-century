import { getTraitMods } from './traits';
import { TIER_COMBAT } from './data/history1790';
// Crown of the Century — Cepheler: mevsimler boyunca süren meydan muharebeleri, kuşatmalar ve ordu yürüyüşleri.
// Oyun akışı durmaz: her tur her cephede bir taktik seçilir, tur sonunda bütün cepheler aynı anda çözülür.
import { buildGarrisonRegiments } from './manpower';
import { isProvinceBlockaded } from './naval';
import { addContribution, addContributionSplit } from './alliances';
import { BATTLE_FORMATIONS, computeNationCombatMods, getTerrainDefenseBonus } from './tacticalBattle';
import { clamp, getNationActiveWar, isAtWar, saveWorld, spendOrder } from './simulation';
import {
  BattleFormationId,
  Front,
  FrontSeasonReport,
  FrontTacticId,
  Province,
  Regiment,
  SiegeDefenseTacticId,
  SiegeTacticId,
  StrategicArmy,
  WorldState,
} from './types';

// ───────────────────────── Sabitler ve taktik tanımları ─────────────────────────

export const FIELD_TACTICS: BattleFormationId[] = ['balanced_line', 'flank_cavalry', 'artillery_barrage', 'defense_square'];
export const SIEGE_ATTACK_TACTICS: SiegeTacticId[] = ['siege_blockade', 'siege_countryside', 'siege_bombard', 'siege_assault'];
export const SIEGE_DEFENSE_TACTICS: SiegeDefenseTacticId[] = ['siege_hold', 'siege_sortie'];

export const SIEGE_TACTIC_META: Record<SiegeTacticId | SiegeDefenseTacticId, { label: string; summary: string }> = {
  siege_blockade: {
    label: 'Ablukayı Sıkılaştır',
    summary: 'Şehrin bağlantısı kesilir; ilerleme yavaş ama kayıp az. Erzak daha hızlı tükenir.',
  },
  siege_countryside: {
    label: 'Kırsalı Al',
    summary: 'Merkez dışındaki bir kazayı ele geçir: kayıp az, düşmanın o eyaletten aldığı üretim düşer, şehrin erzak yolu kesilir ve merkez kuşatması hızlanır. Her mevsim en çok bir kaza.',
  },
  siege_bombard: {
    label: 'Top Dövmesi',
    summary: 'Topçu surlarda gedik açar; ilerleme topçu payına bağlı. Topçusuz ordu için zayıf.',
  },
  siege_assault: {
    label: 'Genel Hücum',
    summary: 'Surlara saldırı: şehri bu mevsim düşürme şansı, ama ağır kayıp. Gedik ve açlık şansı artırır.',
  },
  siege_hold: { label: 'Surları Tut', summary: 'Garnizon surlarda bekler; kayıp az.' },
  siege_sortie: {
    label: 'Huruç Harekâtı',
    summary: 'Garnizon kuşatanlara baskın yapar: kuşatma ilerlemesini geri iter, ama garnizon da kan kaybeder.',
  },
};

/** Kırsal kaza sayısı (merkez hariç). */
export function getRuralKazaCount(prov: Province): number {
  return Math.max(0, Math.round(prov.kazaCount ?? 3) - 1);
}

export function getTacticLabel(t: FrontTacticId): string {
  if (t in BATTLE_FORMATIONS) return BATTLE_FORMATIONS[t as BattleFormationId].label;
  return SIEGE_TACTIC_META[t as SiegeTacticId].label;
}

// Taktik karşılıkları: satırdaki taktik, sütundakine karşı bu kadar bonus alır
const COUNTER: Partial<Record<BattleFormationId, Partial<Record<BattleFormationId, number>>>> = {
  flank_cavalry: { artillery_barrage: 12 },
  artillery_barrage: { defense_square: 12 },
  defense_square: { flank_cavalry: 14 },
  balanced_line: {},
};

const PLAYER_NO_ORDER_PENALTY = -6; // oyuncu taktik seçmezse kurmay heyeti seçer, daha zayıf
const MAX_REPORTS = 6;

// ───────────────────────── Yardımcılar ─────────────────────────

export function getFronts(state: WorldState): Front[] {
  if (!state.fronts) state.fronts = [];
  return state.fronts;
}

export const armyMen = (a: StrategicArmy) => a.regiments.reduce((s, r) => s + Math.max(0, r.manpower), 0);
const regsMen = (regs: Regiment[]) => regs.reduce((s, r) => s + Math.max(0, r.manpower), 0);
const holderOf = (p: Province) => p.controllerId || p.ownerId;
const fortLevelOf = (p: Province) => p.buildings.find((b) => b.id === 'fortress')?.level ?? 0;

function chronicle(state: WorldState, text: string) {
  state.chronicle.unshift({ id: `front_${state.turn}_${Math.floor(Math.random() * 1e6)}`, year: state.year, season: state.season, category: 'savas', text });
  if (state.chronicle.length > 400) state.chronicle.length = 400;
}

function involvesPlayer(state: WorldState, f: Front) {
  const pid = state.playerNationId;
  if (f.attackerId === pid || f.defenderId === pid) return true;
  return [...f.attackerArmyIds, ...f.defenderArmyIds].some((id) => state.armies[id]?.ownerId === pid);
}

// Ordu sahibi için eyaletin geçilebilirliği: kendi, müttefik ya da geçiş izni olan toprak
export function isFriendlyGround(state: WorldState, nationId: string, p: Province): boolean {
  const holder = holderOf(p);
  if (holder === nationId) return true;
  if (isAtWar(state, nationId, holder)) return false;
  const rel = state.nations[nationId]?.relations[holder];
  return !!(rel?.alliance || rel?.militaryAccess);
}

function hasHostileArmy(state: WorldState, nationId: string, provId: string): boolean {
  return Object.values(state.armies).some(
    (a) => a.provinceId === provId && a.ownerId !== nationId && a.regiments.length > 0 && armyMen(a) > 0 && isAtWar(state, nationId, a.ownerId)
  );
}

export function isHostileProvince(state: WorldState, nationId: string, p: Province): boolean {
  const holder = holderOf(p);
  if (holder !== nationId && isAtWar(state, nationId, holder)) return true;
  return hasHostileArmy(state, nationId, p.id);
}

// ───────────────────────── Yürüyüş ─────────────────────────

// Bir eyalete girmenin mevsim maliyeti: arazi, yol, demiryolu ve kış
export function stepCost(state: WorldState, nationId: string, p: Province): number {
  const base =
    p.terrain === 'mountain' ? 2 : p.terrain === 'hills' || p.terrain === 'forest' ? 1.5 : 1;
  const lvl = (id: string) => p.buildings.find((b) => b.id === id)?.level ?? 0;
  let mult = 1;
  if (lvl('road') > 0) mult *= 0.8;
  if (lvl('railway') > 0 && isFriendlyGround(state, nationId, p) && !isHostileProvince(state, nationId, p)) mult *= 0.45;
  if (state.season === 'kis') mult *= 1.25;
  return Math.round(base * mult * 100) / 100;
}

interface ReachNode {
  cost: number;
  prev: string | null;
  hostile: boolean;
}

// Ordunun bulunduğu yerden ulaşabileceği eyaletler (Dijkstra). Düşman eyaleti yolun son durağı olabilir.
export function computeReach(state: WorldState, army: StrategicArmy, maxCost = 14): Map<string, ReachNode> {
  const out = new Map<string, ReachNode>();
  out.set(army.provinceId, { cost: 0, prev: null, hostile: false });
  const open: string[] = [army.provinceId];
  while (open.length > 0) {
    open.sort((a, b) => out.get(a)!.cost - out.get(b)!.cost);
    const cur = open.shift()!;
    const node = out.get(cur)!;
    if (node.hostile && cur !== army.provinceId) continue; // düşman eyaletinden öteye geçilmez
    const p = state.provinces[cur];
    if (!p) continue;
    for (const nid of p.neighbors) {
      const np = state.provinces[nid];
      if (!np) continue;
      const hostile = isHostileProvince(state, army.ownerId, np);
      if (!hostile && !isFriendlyGround(state, army.ownerId, np)) continue;
      const c = node.cost + stepCost(state, army.ownerId, np);
      if (c > maxCost) continue;
      const prev = out.get(nid);
      if (!prev || c < prev.cost - 1e-6) {
        out.set(nid, { cost: c, prev: cur, hostile });
        if (!open.includes(nid)) open.push(nid);
      }
    }
  }
  return out;
}

export function pathTo(reach: Map<string, ReachNode>, targetId: string): string[] | null {
  if (!reach.has(targetId)) return null;
  const path: string[] = [];
  let cur: string | null = targetId;
  while (cur) {
    const n = reach.get(cur);
    if (!n || n.prev === null) break;
    path.unshift(cur);
    cur = n.prev;
  }
  return path;
}

// Mevsim cinsinden tahmini varış (her mevsim 1 yürüyüş puanı)
export function estimateSeasons(cost: number): number {
  return Math.max(1, Math.ceil(cost - 1e-6));
}

export function getMarchEta(state: WorldState, army: StrategicArmy): number | null {
  if (!army.march || army.march.path.length === 0) return null;
  let need = -army.march.points;
  for (const id of army.march.path) {
    const p = state.provinces[id];
    if (p) need += stepCost(state, army.ownerId, p);
  }
  return estimateSeasons(need);
}

// Yürüme emri (oyuncu için 1 emir)
export function orderArmyMarch(state: WorldState, armyId: string, targetId: string): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army) return { ok: false, msg: 'Ordu bulunamadı.' };
  if (army.frontId) return { ok: false, msg: `${army.name} bir cephede çarpışıyor; önce geri çekilmesi gerekir.` };
  if (army.provinceId === targetId) return { ok: false, msg: 'Ordu zaten orada.' };
  const target = state.provinces[targetId];
  if (!target) return { ok: false, msg: 'Hedef eyalet bulunamadı.' };
  const reach = computeReach(state, army, 40);
  const node = reach.get(targetId);
  const path = pathTo(reach, targetId);
  if (!node || !path || path.length === 0) {
    return { ok: false, msg: `${target.name} eyaletine kara yolu yok (geçiş izni ya da savaş durumu gerekir).` };
  }
  const hostile = node.hostile;
  if (hostile && (army.recoveringUntilTurn ?? 0) > state.turn) {
    return { ok: false, msg: `${army.name} bozgundan toparlanıyor; ${army.recoveringUntilTurn! - state.turn} mevsim taarruz edemez.` };
  }
  const isPlayer = army.ownerId === state.playerNationId;
  if (isPlayer) {
    const nation = state.nations[army.ownerId];
    // Aynı turda verilmiş emri değiştirmek ücretsiz
    if (!(army.march && army.march.orderedTurn === state.turn)) {
      const ord = spendOrder(nation, 1);
      if (!ord.ok) return ord;
    }
  }
  army.march = { path, points: army.march?.points ?? 0, targetId, orderedTurn: state.turn };
  if (isPlayer) saveWorld(state);
  const eta = estimateSeasons(node.cost);
  return {
    ok: true,
    msg: `${army.name}: ${target.name} eyaletine ${hostile ? 'taarruz yürüyüşü' : 'yürüyüş'} başladı · tahmini varış ${eta} mevsim${isPlayer ? ' (-1 Emir)' : ''}.`,
  };
}

export function cancelArmyMarch(state: WorldState, armyId: string): { ok: boolean; msg: string } {
  const army = state.armies[armyId];
  if (!army?.march) return { ok: false, msg: 'Bu ordunun yürüyüş emri yok.' };
  army.march = null;
  saveWorld(state);
  return { ok: true, msg: `${army.name}: yürüyüş durduruldu.` };
}

// Mevsim sonu: yürüyüşler ilerler, varışlar cephe açar
export function tickMarches(state: WorldState): void {
  const armies = Object.values(state.armies).filter((a) => a.march && !a.frontId);
  for (const army of armies) {
    if (!army.march || army.frontId || !state.armies[army.id]) continue; // bu mevsim başka bir cepheye çekildi
    const m = army.march;
    m.points = Math.min(m.points + 1, 2);
    while (m.path.length > 0) {
      const next = state.provinces[m.path[0]];
      if (!next) {
        army.march = null;
        break;
      }
      const hostile = isHostileProvince(state, army.ownerId, next);
      if (!hostile && !isFriendlyGround(state, army.ownerId, next)) {
        army.march = null; // yol kapandı (izin kalktı vb.)
        break;
      }
      const cost = stepCost(state, army.ownerId, next);
      if (m.points + 1e-6 < cost) break;
      m.points -= cost;
      army.lastProvinceId = army.provinceId;
      army.provinceId = next.id;
      army.movedThisTurn = true;
      m.path.shift();
      if (handleArrival(state, army, next)) {
        army.march = null;
        break;
      }
    }
    if (army.march && army.march.path.length === 0) army.march = null;
    if (!army.march) {
      // kalan puan bir sonraki emre taşınmaz
    }
  }
}

// ───────────────────────── Cephe açma ve varış ─────────────────────────

function sideOfArmyInFront(state: WorldState, f: Front, nationId: string): 'attacker' | 'defender' | null {
  if (nationId === f.attackerId) return 'attacker';
  if (nationId === f.defenderId) return 'defender';
  const vsDef = isAtWar(state, nationId, f.defenderId);
  const vsAtt = isAtWar(state, nationId, f.attackerId);
  if (vsDef && !vsAtt) return 'attacker';
  if (vsAtt && !vsDef) return 'defender';
  return null;
}

function newFront(state: WorldState, kind: Front['kind'], prov: Province, attackerId: string, defenderId: string, att: StrategicArmy[], def: StrategicArmy[]): Front {
  const f: Front = {
    id: `front_${prov.id}_${state.turn}_${Math.floor(Math.random() * 1e5)}`,
    kind,
    provinceId: prov.id,
    attackerId,
    defenderId,
    attackerArmyIds: att.map((a) => a.id),
    defenderArmyIds: def.map((a) => a.id),
    startTurn: state.turn,
    seasons: 0,
    attackerMorale: 0,
    defenderMorale: 0,
    attackerInitialMp: att.reduce((s, a) => s + armyMen(a), 0),
    defenderInitialMp: def.reduce((s, a) => s + armyMen(a), 0),
    attackerTactic: null,
    defenderTactic: null,
    tacticPaidTurn: {},
    firstSeasonRiver: prov.hasRiver,
    siege: null,
    reports: [],
    log: [],
  };
  for (const a of [...att, ...def]) {
    a.frontId = f.id;
    a.march = null;
  }
  refreshMorale(state, f);
  getFronts(state).push(f);
  return f;
}

function startSiege(state: WorldState, f: Front, prov: Province) {
  const fort = fortLevelOf(prov);
  if (f.siege) {
    f.siege.paused = false;
  } else {
    f.siege = { progress: 0, supplies: 100, fortLevel: fort, garrisonAtStart: Math.round(prov.garrison ?? 0) };
  }
  f.kind = 'siege';
  f.defenderArmyIds = [];
  f.attackerTactic = null;
  f.defenderTactic = null;
  f.log.unshift(`${prov.capitalName} kuşatması başladı: garnizon ${Math.round(prov.garrison ?? 0).toLocaleString('tr-TR')} kişi${fort > 0 ? `, kale ${fort}. seviye` : ', kalesiz'}.`);
}

// Ordunun bir eyalete varışı. Cephe açıldı ya da yürüyüş durmalıysa true döner.
export function handleArrival(state: WorldState, army: StrategicArmy, prov: Province): boolean {
  const fronts = getFronts(state);
  const existing = fronts.find((f) => f.provinceId === prov.id);
  if (existing) {
    const side = sideOfArmyInFront(state, existing, army.ownerId);
    if (!side) return false;
    army.frontId = existing.id;
    army.march = null;
    if (side === 'attacker') {
      existing.attackerArmyIds.push(army.id);
      existing.attackerInitialMp += armyMen(army);
      existing.log.unshift(`${army.name} saldıran tarafa takviye olarak katıldı (+${armyMen(army).toLocaleString('tr-TR')}).`);
    } else {
      existing.defenderArmyIds.push(army.id);
      existing.defenderInitialMp += armyMen(army);
      if (existing.kind === 'siege' && existing.siege) {
        // Kurtarma ordusu: kuşatma askıya alınır, kuşatanlarla meydan muharebesi başlar
        existing.siege.paused = true;
        existing.kind = 'battle';
        existing.defenderInitialMp = armyMen(army);
        existing.attackerInitialMp = existing.attackerArmyIds.reduce((s, id) => s + (state.armies[id] ? armyMen(state.armies[id]) : 0), 0);
        existing.firstSeasonRiver = false;
        existing.log.unshift(`${army.name} kuşatılan ${prov.capitalName} şehrini kurtarmaya geldi! Kuşatma askıya alındı, meydan muharebesi başlıyor.`);
        if (involvesPlayer(state, existing)) chronicle(state, `${prov.name}: ${army.name} kuşatmayı kırmak için savaşa girdi.`);
      } else {
        existing.log.unshift(`${army.name} savunan tarafa takviye olarak katıldı (+${armyMen(army).toLocaleString('tr-TR')}).`);
      }
    }
    refreshMorale(state, existing);
    return true;
  }

  // Düşman ordusu varsa meydan muharebesi
  const hostileArmies = Object.values(state.armies).filter(
    (a) => a.provinceId === prov.id && a.ownerId !== army.ownerId && a.regiments.length > 0 && armyMen(a) > 0 && isAtWar(state, army.ownerId, a.ownerId) && !a.frontId
  );
  if (hostileArmies.length > 0) {
    const lead = hostileArmies.sort((x, y) => armyMen(y) - armyMen(x))[0];
    const defenders = hostileArmies.filter((a) => !isAtWar(state, a.ownerId, lead.ownerId));
    const allies = Object.values(state.armies).filter(
      (a) => a.provinceId === prov.id && a.id !== army.id && !a.frontId && a.regiments.length > 0 && isAtWar(state, a.ownerId, lead.ownerId) && !isAtWar(state, a.ownerId, army.ownerId) && !a.march
    );
    const f = newFront(state, 'battle', prov, army.ownerId, lead.ownerId, [army, ...allies], defenders);
    f.log.unshift(`${prov.name}: ${army.name} ile ${lead.name} karşılaştı. Ordular mevzileniyor; çarpışma gelecek mevsim başlar.`);
    if (involvesPlayer(state, f)) chronicle(state, `${prov.name} önünde meydan muharebesi başlıyor: ${state.nations[army.ownerId]?.shortName} – ${state.nations[lead.ownerId]?.shortName}.`);
    return true;
  }

  const holder = holderOf(prov);
  if (holder === army.ownerId || !isAtWar(state, army.ownerId, holder)) return false;

  // Kendi (ya da müttefik) eyaletini kurtarma: işgalcinin ordusu yoksa kontrol hemen geri döner
  if (prov.ownerId === army.ownerId || !isAtWar(state, army.ownerId, prov.ownerId)) {
    prov.controllerId = prov.ownerId;
    prov.unrest = Math.min(85, prov.unrest + 2);
    applyWarResult(state, army.ownerId, holder, 6, 3);
    if (army.ownerId === state.playerNationId || holder === state.playerNationId) chronicle(state, `${prov.name} işgalden kurtarıldı (${army.name}).`);
    return true;
  }

  // Garnizon ya da kale varsa kuşatma, yoksa doğrudan işgal
  const garrison = Math.round(prov.garrison ?? 0);
  if (garrison > 0 || fortLevelOf(prov) > 0) {
    const allies = Object.values(state.armies).filter(
      (a) => a.provinceId === prov.id && a.id !== army.id && !a.frontId && a.regiments.length > 0 && isAtWar(state, a.ownerId, holder) && !a.march
    );
    const f = newFront(state, 'siege', prov, army.ownerId, holder, [army, ...allies], []);
    startSiege(state, f, prov);
    if (involvesPlayer(state, f)) chronicle(state, `${prov.capitalName} kuşatıldı (${state.nations[army.ownerId]?.shortName}).`);
    return true;
  }
  occupyProvince(state, prov, army.ownerId);
  return true;
}

function occupyProvince(state: WorldState, prov: Province, byId: string) {
  const prevHolder = holderOf(prov);
  addContribution(state, byId, prevHolder, prov.isCapital ? 10 : 6);
  prov.controllerId = byId;
  prov.garrison = 0;
  prov.unrest = Math.min(85, prov.unrest + 16);
  applyWarResult(state, byId, prevHolder, prov.isCapital ? 22 : 12, prov.isCapital ? 10 : 5);
  if (byId === state.playerNationId || prevHolder === state.playerNationId || prov.ownerId === state.playerNationId) {
    chronicle(state, `${prov.name} ${state.nations[byId]?.shortName} tarafından işgal edildi (kalıcı devir barış masasında yapılır).`);
  }
}

// Savaş skoru ve yorgunluk
function applyWarResult(state: WorldState, winnerId: string, loserId: string, points: number, exhaustion: number) {
  const info = getNationActiveWar(state, winnerId, loserId);
  if (!info) return;
  const w = info.war;
  const winnerIsAtt = info.sideA === 'attacker';
  w.warScore = clamp(w.warScore + (winnerIsAtt ? points : -points), -100, 100);
  if (winnerIsAtt) w.defenderExhaustion = clamp((w.defenderExhaustion ?? 0) + exhaustion, 0, 100);
  else w.attackerExhaustion = clamp((w.attackerExhaustion ?? 0) + exhaustion, 0, 100);
  if (state.nations[winnerId]) state.nations[winnerId].prestige += Math.round(points / 4);
}

// ───────────────────────── Muharebe hesabı ─────────────────────────

function sideArmies(state: WorldState, f: Front, side: 'attacker' | 'defender'): StrategicArmy[] {
  const ids = side === 'attacker' ? f.attackerArmyIds : f.defenderArmyIds;
  const alive = ids.map((id) => state.armies[id]).filter((a): a is StrategicArmy => !!a && a.provinceId === f.provinceId);
  if (side === 'attacker') f.attackerArmyIds = alive.map((a) => a.id);
  else f.defenderArmyIds = alive.map((a) => a.id);
  return alive;
}

function avgMorale(regs: Regiment[]): number {
  const men = regsMen(regs);
  if (men <= 0) return 0;
  return Math.round(regs.reduce((s, r) => s + r.morale * Math.max(0, r.manpower), 0) / men);
}

function refreshMorale(state: WorldState, f: Front) {
  f.attackerMorale = avgMorale(sideArmies(state, f, 'attacker').flatMap((a) => a.regiments));
  if (f.kind === 'battle') f.defenderMorale = avgMorale(sideArmies(state, f, 'defender').flatMap((a) => a.regiments));
}

function bestCommanderMartial(state: WorldState, armies: StrategicArmy[]): { name: string; martial: number } {
  let best = { name: 'Kurmay Heyeti', martial: 4 };
  for (const a of armies) {
    const c = state.nations[a.ownerId]?.characters.find((x) => x.id === a.commanderId && x.alive && !x.exiled);
    if (c && c.martial > best.martial) best = { name: c.name, martial: c.martial };
  }
  return best;
}

interface SideCalc {
  regs: Regiment[];
  tactic: BattleFormationId;
  mod: number; // toplam yüzde
  notes: string[];
}

function compositionMods(regs: Regiment[], terrain: Province['terrain']): { mod: number; notes: string[]; cavMult: number } {
  const men = Math.max(1, regsMen(regs));
  const share = (t: Regiment['type']) => regs.filter((r) => r.type === t).reduce((s, r) => s + r.manpower, 0) / men;
  const art = share('artillery');
  const cav = share('cavalry');
  const notes: string[] = [];
  let mod = 0;
  if (art === 0) {
    mod -= 6;
    notes.push('Topçu yok (-6)');
  } else if (art > 0.35) {
    mod -= 6;
    notes.push('Topçu ağırlığı fazla (-6)');
  }
  if (cav === 0) {
    mod -= 4;
    notes.push('Süvari yok (-4)');
  }
  if (art > 0 && cav > 0 && art <= 0.35) {
    mod += 5;
    notes.push('Birleşik silahlar (+5)');
  }
  const roughGround = terrain === 'mountain' || terrain === 'forest' || terrain === 'hills';
  const cavMult = roughGround ? 0.75 : terrain === 'plains' || terrain === 'farmland' ? 1.1 : 1;
  return { mod, notes, cavMult };
}

function phasePower(regs: Regiment[], phase: 'fire' | 'shock' | 'pursuit', tactic: BattleFormationId, mod: number, cavMult: number): number {
  const form = BATTLE_FORMATIONS[tactic];
  let base = 0;
  for (const r of regs) {
    if (r.manpower <= 0) continue;
    const t = r.type;
    let mult =
      phase === 'fire'
        ? t === 'artillery' ? 1.48 : t === 'guard' ? 1.24 : t === 'infantry' ? 1.05 : 0.78
        : phase === 'shock'
          ? t === 'cavalry' ? 1.46 : t === 'guard' ? 1.32 : t === 'infantry' ? 1.02 : 0.92
          : t === 'cavalry' ? 1.5 : t === 'guard' ? 1.22 : 1.0;
    if (t === 'cavalry') mult *= cavMult;
    const moraleFactor = 0.65 + (r.morale / 100) * 0.45;
    const expFactor = 1 + Math.min(30, r.experience ?? 0) / 300;
    base += (r.manpower / 100) * mult * moraleFactor * expFactor;
  }
  const formBonus = phase === 'fire' ? form.fireBonus : phase === 'shock' ? form.shockBonus : Math.round((form.shockBonus + form.defenseBonus) / 2);
  return base * clamp(1 + (mod + formBonus + form.defenseBonus * 0.35) / 100, 0.45, 2.35);
}

function distributeLoss(regs: Regiment[], loss: number, moraleDrop: number) {
  const men = regsMen(regs);
  if (men <= 0) return;
  for (const r of regs) {
    if (r.manpower <= 0) continue;
    const share = r.manpower / men;
    r.manpower = Math.max(0, r.manpower - Math.round(loss * share));
    r.morale = clamp(Math.round(r.morale - moraleDrop * (0.85 + share * 0.4)), 0, 100);
  }
}

function nationMods(state: WorldState, nationId: string, provinceOwnerId?: string): { mod: number; notes: string[] } {
  const c = computeNationCombatMods(state.nations[nationId]);
  const notes: string[] = [];
  let mod = 0;
  const add = (v: number, label: string) => {
    if (v) {
      mod += v;
      notes.push(`${label} (${v > 0 ? '+' : ''}${v})`);
    }
  };
  add(c.techCombat, 'Askerî teknoloji');
  add(c.ideaCombat, 'Doktrin');
  add(c.govMorale, 'Rejim morali');
  add(c.loyaltyMod, 'Ordu sadakati');
  add(c.supplyMod, 'Silah ve tahıl ikmali');
  add(TIER_COMBAT[state.nations[nationId]?.devTier ?? 1] ?? 0, 'Gelişmişlik düzeyi (eğitim ve örgütlenme)');
  const tm = getTraitMods(state.nations[nationId]);
  add(tm.combat, 'Ulusal özellik');
  if (provinceOwnerId === nationId) add(tm.defenseCombat, 'Kendi topraklarında savunma');
  return { mod, notes };
}

// Bir tarafın taktiği: oyuncu seçtiyse o; değilse yapay zekâ seçer (oyuncu tarafına küçük ceza)
function playerControlsSide(state: WorldState, f: Front, side: 'attacker' | 'defender'): boolean {
  const pid = state.playerNationId;
  const lead = side === 'attacker' ? f.attackerId : f.defenderId;
  if (lead === pid) return true;
  return sideArmies(state, f, side).some((a) => a.ownerId === pid);
}

function aiFieldTactic(regs: Regiment[], prov: Province, defending: boolean, enemyLast?: FrontTacticId): BattleFormationId {
  // Rakibin geçen mevsimki taktiğine karşı cevap ver (yarı yarıya)
  if (enemyLast && Math.random() < 0.5) {
    for (const [mine, beats] of Object.entries(COUNTER)) {
      if (beats && enemyLast in beats) return mine as BattleFormationId;
    }
  }
  const men = Math.max(1, regsMen(regs));
  const art = regs.filter((r) => r.type === 'artillery').reduce((s, r) => s + r.manpower, 0) / men;
  const cav = regs.filter((r) => r.type === 'cavalry').reduce((s, r) => s + r.manpower, 0) / men;
  if (defending && (prov.terrain === 'mountain' || prov.terrain === 'hills' || prov.hasRiver)) return art > 0.15 ? 'artillery_barrage' : 'defense_square';
  if (art > 0.2) return 'artillery_barrage';
  if (cav > 0.2 && prov.terrain !== 'mountain' && prov.terrain !== 'forest') return 'flank_cavalry';
  return 'balanced_line';
}

function resolveBattleSeason(state: WorldState, f: Front, prov: Province): FrontSeasonReport {
  const attArmies = sideArmies(state, f, 'attacker');
  const defArmies = sideArmies(state, f, 'defender');
  const attRegs = attArmies.flatMap((a) => a.regiments);
  const defRegs = defArmies.flatMap((a) => a.regiments);
  const notes: string[] = [];

  // Mevsim başı toparlanma
  for (const r of [...attRegs, ...defRegs]) r.morale = Math.min(90, r.morale + 8);

  const lastAtt = f.reports[0]?.attackerTactic;
  const lastDef = f.reports[0]?.defenderTactic;
  const attPlayer = playerControlsSide(state, f, 'attacker');
  const defPlayer = playerControlsSide(state, f, 'defender');
  const attChosen = f.attackerTactic && FIELD_TACTICS.includes(f.attackerTactic as BattleFormationId) ? (f.attackerTactic as BattleFormationId) : null;
  const defChosen = f.defenderTactic && FIELD_TACTICS.includes(f.defenderTactic as BattleFormationId) ? (f.defenderTactic as BattleFormationId) : null;
  const attTactic = attChosen ?? aiFieldTactic(attRegs, prov, false, lastDef);
  const defTactic = defChosen ?? aiFieldTactic(defRegs, prov, true, lastAtt);

  const attCmd = bestCommanderMartial(state, attArmies);
  const defCmd = bestCommanderMartial(state, defArmies);
  const attN = nationMods(state, f.attackerId, prov.ownerId);
  const defN = nationMods(state, f.defenderId, prov.ownerId);
  const attC = compositionMods(attRegs, prov.terrain);
  const defC = compositionMods(defRegs, prov.terrain);

  let attMod = (attCmd.martial - 4) * 4 + attN.mod + attC.mod + (COUNTER[attTactic]?.[defTactic] ?? 0);
  let defMod = (defCmd.martial - 4) * 4 + defN.mod + defC.mod + (COUNTER[defTactic]?.[attTactic] ?? 0);
  // Arazi savunanı korur; nehir yalnızca ilk mevsim (geçiş anı)
  const terrainMods = getTerrainDefenseBonus(prov.terrain, !!f.firstSeasonRiver, false);
  defMod += terrainMods.reduce((s, m) => s + m.value, 0) * 0.7;
  if (state.season === 'kis') {
    attMod -= 8;
    notes.push('Kış taarruzu: saldıran -8');
  }
  if (attPlayer && !attChosen) attMod += PLAYER_NO_ORDER_PENALTY;
  if (defPlayer && !defChosen) defMod += PLAYER_NO_ORDER_PENALTY;
  if (attArmies.some((a) => (a.recoveringUntilTurn ?? 0) > state.turn)) attMod -= 8;
  if (defArmies.some((a) => (a.recoveringUntilTurn ?? 0) > state.turn)) defMod -= 8;
  if ((COUNTER[attTactic]?.[defTactic] ?? 0) > 0) notes.push(`${BATTLE_FORMATIONS[attTactic].shortLabel}, ${BATTLE_FORMATIONS[defTactic].shortLabel} düzenini alt etti (saldıran +${COUNTER[attTactic]![defTactic]})`);
  if ((COUNTER[defTactic]?.[attTactic] ?? 0) > 0) notes.push(`${BATTLE_FORMATIONS[defTactic].shortLabel}, ${BATTLE_FORMATIONS[attTactic].shortLabel} düzenini alt etti (savunan +${COUNTER[defTactic]![attTactic]})`);
  if (terrainMods.length > 0) notes.push(`Arazi: ${terrainMods.map((m) => m.label).join(', ')} savunanı korur`);

  const attStart = regsMen(attRegs);
  const defStart = regsMen(defRegs);
  let attLoss = 0;
  let defLoss = 0;
  for (const phase of ['fire', 'shock', 'pursuit'] as const) {
    const attP = phasePower(attRegs, phase, attTactic, attMod, attC.cavMult) * (0.9 + Math.random() * 0.22);
    const defP = phasePower(defRegs, phase, defTactic, defMod, defC.cavMult) * (0.9 + Math.random() * 0.22);
    const attMen = regsMen(attRegs);
    const defMen = regsMen(defRegs);
    if (attMen <= 0 || defMen <= 0) break;
    const dl = Math.round(clamp(attP * 5.4 * BATTLE_FORMATIONS[defTactic].casualtyTakenMult, 40, defMen * 0.12));
    const al = Math.round(clamp(defP * 5.0 * BATTLE_FORMATIONS[attTactic].casualtyTakenMult, 40, attMen * 0.12));
    distributeLoss(defRegs, dl, 6 + (dl / Math.max(800, defStart)) * 40);
    distributeLoss(attRegs, al, 6 + (al / Math.max(800, attStart)) * 40);
    defLoss += dl;
    attLoss += al;
  }
  for (const r of [...attRegs, ...defRegs]) r.experience = Math.min(60, (r.experience ?? 0) + 2);
  f.firstSeasonRiver = false;
  f.attackerMorale = avgMorale(attRegs);
  f.defenderMorale = avgMorale(defRegs);
  // Savaş katkısı: düşmana verdirilen kayıp, taraf içinde asker oranına göre bölünür
  {
    const weights = (armies: StrategicArmy[]) => armies.map((a) => ({ nationId: a.ownerId, weight: armyMen(a) + 1 }));
    addContributionSplit(state, weights(attArmies), f.defenderId, defLoss / 1000);
    addContributionSplit(state, weights(defArmies), f.attackerId, attLoss / 1000);
  }
  return {
    turn: state.turn,
    year: state.year,
    season: state.season,
    attackerTactic: attTactic,
    defenderTactic: defTactic,
    attackerLoss: attLoss,
    defenderLoss: defLoss,
    attackerMoraleAfter: f.attackerMorale,
    defenderMoraleAfter: f.defenderMorale,
    notes: [
      ...notes,
      ...(attPlayer && !attChosen ? ['Saldıran tarafa emir verilmedi: kurmay heyeti seçti (-6)'] : []),
      ...(defPlayer && !defChosen ? ['Savunan tarafa emir verilmedi: kurmay heyeti seçti (-6)'] : []),
      `Komutanlar: ${attCmd.name} (${attCmd.martial}) – ${defCmd.name} (${defCmd.martial})`,
    ],
  };
}

// Kırılma kontrolü: moral çöktü, kadro eridi ya da ezici sayı farkı
function battleLoser(state: WorldState, f: Front): 'attacker' | 'defender' | null {
  const attMen = sideArmies(state, f, 'attacker').reduce((s, a) => s + armyMen(a), 0);
  const defMen = sideArmies(state, f, 'defender').reduce((s, a) => s + armyMen(a), 0);
  if (defMen <= 0) return 'defender';
  if (attMen <= 0) return 'attacker';
  const attBroken = f.attackerMorale <= 18 || attMen < f.attackerInitialMp * 0.25 || attMen < defMen * 0.12;
  const defBroken = f.defenderMorale <= 18 || defMen < f.defenderInitialMp * 0.25 || defMen < attMen * 0.12;
  if (attBroken && defBroken) {
    const attRatio = f.attackerMorale / 100 + attMen / Math.max(1, f.attackerInitialMp);
    const defRatio = f.defenderMorale / 100 + defMen / Math.max(1, f.defenderInitialMp);
    return attRatio < defRatio ? 'attacker' : 'defender';
  }
  if (attBroken) return 'attacker';
  if (defBroken) return 'defender';
  return null;
}

// Geri çekilme hedefi: geldiği eyalet ya da en yakın dost eyalet. Yoksa ordu teslim olur.
function retreatArmy(state: WorldState, army: StrategicArmy, fromProvId: string, pursuitLoss = 0): boolean {
  const from = state.provinces[fromProvId];
  const ok = (id?: string) => {
    const p = id ? state.provinces[id] : undefined;
    return !!p && isFriendlyGround(state, army.ownerId, p) && !hasHostileArmy(state, army.ownerId, p.id) && !getFronts(state).some((f) => f.provinceId === p.id);
  };
  let dest = ok(army.lastProvinceId) && from?.neighbors.includes(army.lastProvinceId!) ? army.lastProvinceId! : undefined;
  if (!dest && from) dest = from.neighbors.find((id) => ok(id));
  army.frontId = null;
  army.march = null;
  if (pursuitLoss > 0) distributeLoss(army.regiments, Math.round(armyMen(army) * pursuitLoss), 10);
  if (!dest) {
    // Kaçacak yer yok: ordu teslim olur
    const owner = state.nations[army.ownerId];
    if (army.ownerId === state.playerNationId || from?.ownerId === state.playerNationId) {
      chronicle(state, `${army.name} kuşatıldı ve teslim oldu (${from?.name ?? ''}).`);
    }
    delete state.armies[army.id];
    if (owner) owner.prestige = Math.max(0, owner.prestige - 6);
    return false;
  }
  army.lastProvinceId = fromProvId;
  army.provinceId = dest;
  army.recoveringUntilTurn = state.turn + 2;
  for (const r of army.regiments) r.morale = Math.max(r.morale, 20);
  return true;
}

function closeFront(state: WorldState, f: Front) {
  if (f.siege) {
    const prov = state.provinces[f.provinceId];
    if (prov) prov.kazasLost = 0;
  }
  for (const id of [...f.attackerArmyIds, ...f.defenderArmyIds]) {
    const a = state.armies[id];
    if (a && a.frontId === f.id) a.frontId = null;
  }
  state.fronts = getFronts(state).filter((x) => x.id !== f.id);
}

function endBattle(state: WorldState, f: Front, prov: Province, loser: 'attacker' | 'defender') {
  const winner = loser === 'attacker' ? 'defender' : 'attacker';
  const winArmies = sideArmies(state, f, winner);
  const loseArmies = sideArmies(state, f, loser);
  const winRegs = winArmies.flatMap((a) => a.regiments);
  const winMen = Math.max(1, regsMen(winRegs));
  const cavShare = winRegs.filter((r) => r.type === 'cavalry').reduce((s, r) => s + r.manpower, 0) / winMen;
  const pursuit = 0.04 + cavShare * 0.4; // süvari kaçanı biçer
  const winnerId = winner === 'attacker' ? f.attackerId : f.defenderId;
  const loserId = loser === 'attacker' ? f.attackerId : f.defenderId;
  for (const a of loseArmies) retreatArmy(state, a, prov.id, pursuit);
  applyWarResult(state, winnerId, loserId, 6, 4);
  const wName = state.nations[winnerId]?.shortName ?? winnerId;
  f.log.unshift(`Muharebe bitti: ${wName} kazandı. Yenilen ordular geri çekildi (takipte %${Math.round(pursuit * 100)} ek kayıp).`);
  if (involvesPlayer(state, f)) chronicle(state, `${prov.name} Muharebesi ${f.seasons} mevsim sürdü ve ${wName} zaferiyle bitti.`);

  const holder = holderOf(prov);
  if (f.siege && f.siege.paused) {
    // Kurtarma muharebesi: kuşatan kazanırsa kuşatma sürer, kurtaran kazanırsa kuşatma kalkar
    if (winner === 'attacker') {
      startSiege(state, f, prov);
      return;
    }
    f.log.unshift(`${prov.capitalName} kuşatması kırıldı!`);
    if (involvesPlayer(state, f)) chronicle(state, `${prov.capitalName} kuşatması kırıldı.`);
    closeFront(state, f);
    return;
  }
  if (winner === 'attacker' && holder !== f.attackerId && isAtWar(state, f.attackerId, holder)) {
    if (prov.ownerId !== f.attackerId && isAtWar(state, f.attackerId, prov.ownerId) && ((prov.garrison ?? 0) > 0 || fortLevelOf(prov) > 0)) {
      startSiege(state, f, prov);
      return;
    }
    // Kendi eyaleti ya da garnizonsuz eyalet: doğrudan kontrol
    if (prov.ownerId === f.attackerId || !isAtWar(state, f.attackerId, prov.ownerId)) prov.controllerId = prov.ownerId;
    else occupyProvince(state, prov, f.attackerId);
  }
  closeFront(state, f);
}

// ───────────────────────── Kuşatma hesabı ─────────────────────────

function resolveSiegeSeason(state: WorldState, f: Front, prov: Province): FrontSeasonReport {
  const siege = f.siege!;
  const attArmies = sideArmies(state, f, 'attacker');
  const attRegs = attArmies.flatMap((a) => a.regiments);
  const attMen = regsMen(attRegs);
  const garrison = Math.max(0, Math.round(prov.garrison ?? 0));
  const notes: string[] = [];
  const attPlayer = playerControlsSide(state, f, 'attacker');
  const defPlayer = playerControlsSide(state, f, 'defender');
  const artShare = attRegs.filter((r) => r.type === 'artillery').reduce((s, r) => s + r.manpower, 0) / Math.max(1, attMen);

  let attTactic = f.attackerTactic && SIEGE_ATTACK_TACTICS.includes(f.attackerTactic as SiegeTacticId) ? (f.attackerTactic as SiegeTacticId) : null;
  let defTactic = f.defenderTactic && SIEGE_DEFENSE_TACTICS.includes(f.defenderTactic as SiegeDefenseTacticId) ? (f.defenderTactic as SiegeDefenseTacticId) : null;
  const attOrdered = !!attTactic;
  const defOrdered = !!defTactic;
  const rural = getRuralKazaCount(prov);
  let taken = Math.min(rural, siege.kazasTaken ?? 0);
  if (!attTactic) {
    // Yapay zekâ / kurmay: gedik açıldıysa ya da şehir açsa hücum; güçlü surda önce kırsal;
    // topçu varsa dövme, yoksa abluka
    const ratio = attMen / Math.max(300, garrison);
    attTactic = (siege.progress >= 70 || siege.supplies <= 10) && ratio > 2.5
      ? 'siege_assault'
      : taken < rural && siege.progress < 40 && (siege.fortLevel >= 1 || artShare < 0.05)
        ? 'siege_countryside'
        : artShare >= 0.08 ? 'siege_bombard' : 'siege_blockade';
  }
  if (attTactic === 'siege_countryside' && taken >= rural) {
    attTactic = 'siege_blockade';
    notes.push('Kırsalda alınacak kaza kalmadı: ordu ablukaya geçti');
  }
  if (!defTactic) defTactic = garrison > attMen * 0.45 && Math.random() < 0.6 ? 'siege_sortie' : 'siege_hold';

  // Kalesiz şehir ~2, 1. seviye kale ~3-4, 2. seviye kale ~5 mevsim dayanır (ezici üstünlük ve topçuyla)
  // Ele geçirilen her kırsal kaza merkez kuşatmasını hızlandırır (çevre kesildi, erzak gelmiyor)
  const kazaBoost = 1 + 0.18 * taken;
  const base = (siege.fortLevel === 0 ? 30 : siege.fortLevel === 1 ? 18 : 12) * kazaBoost;
  const ratio = clamp(attMen / Math.max(500, garrison) / 2.5, 0.5, 1.4);
  let progress = 0;
  let attLoss = 0;
  let garLoss = 0;
  const penalty = attPlayer && !attOrdered ? 0.85 : 1;

  if (attTactic === 'siege_countryside') {
    // Kırsal kazayı tutan küçük birlik ve milis (garnizonun bir parçası)
    const militia = Math.max(300, Math.round(garrison * 0.12));
    const chance = clamp(0.35 + (attMen / (militia * 6)) * 0.25, 0.3, 0.95);
    if (Math.random() < chance) {
      taken += 1;
      siege.kazasTaken = taken;
      garLoss += Math.min(garrison, militia * 0.5);
      attLoss += attMen * 0.012;
      progress = 5;
      siege.supplies -= 10;
      applyWarResult(state, f.attackerId, f.defenderId, 2, 1);
      notes.push(`${prov.name} kırsalından bir kaza ele geçirildi (${taken}/${rural})`);
    } else {
      attLoss += attMen * 0.02;
      notes.push('Kırsal baskını püskürtüldü');
    }
  } else if (attTactic === 'siege_blockade') {
    progress = base * ratio * 0.65;
    attLoss += attMen * 0.01;
    garLoss += garrison * 0.03;
    siege.supplies -= 8; // ek erzak baskısı
  } else if (attTactic === 'siege_bombard') {
    progress = base * ratio * (0.65 + Math.min(0.25, artShare) * 2.4);
    attLoss += attMen * 0.015;
    garLoss += garrison * 0.05;
    if (artShare < 0.05) notes.push('Topçu yetersiz: dövme etkisiz kaldı');
  }
  // Liman şehri: deniz açıksa erzak gelir, ablukadaysa daha çabuk tükenir
  let seaSupply = 0;
  if (prov.hasPort) {
    if (isProvinceBlockaded(state, prov)) {
      seaSupply = -6;
      notes.push('Liman ablukada: şehre deniz yoluyla erzak gelmiyor');
    } else {
      seaSupply = 5;
      notes.push('Deniz yolu açık: şehre gemilerle erzak geliyor');
    }
  }
  siege.supplies = Math.max(0, siege.supplies - (siege.fortLevel > 0 ? 16 : 24) - taken * 4 + seaSupply);
  prov.kazasLost = taken;
  if (siege.supplies <= 0) {
    garLoss += garrison * 0.12;
    progress += 12;
    notes.push('Şehirde açlık: garnizon eriyor');
  }
  attLoss += attMen * 0.008; // kamp hastalığı
  if (state.season === 'kis') {
    attLoss += attMen * 0.015;
    notes.push('Kış kampı: kuşatan ordu hastalıktan kayıp verdi');
  }

  let captured = false;
  if (attTactic === 'siege_assault') {
    const garRegs = buildGarrisonRegiments(prov);
    const wallMult = 1.15 + siege.fortLevel * 0.3;
    const attCmd = bestCommanderMartial(state, attArmies);
    const attP = phasePower(attRegs, 'shock', 'balanced_line', (attCmd.martial - 4) * 4 + nationMods(state, f.attackerId, state.provinces[f.provinceId]?.ownerId).mod, 1);
    const defP = phasePower(garRegs, 'fire', 'defense_square', 5 + nationMods(state, f.defenderId, state.provinces[f.provinceId]?.ownerId).mod, 1) * wallMult;
    const chance = clamp(0.12 + (attP / Math.max(1, attP + defP) - 0.5) * 1.3 + siege.progress / 180 + (siege.supplies <= 0 ? 0.15 : 0), 0.04, 0.9);
    captured = Math.random() < chance;
    attLoss += attMen * (0.06 + 0.03 * siege.fortLevel) * (captured ? 0.8 : 1.2);
    garLoss += garrison * (captured ? 1 : 0.18);
    notes.push(`Genel hücum: başarı şansı %${Math.round(chance * 100)} → ${captured ? 'surlar aşıldı!' : 'püskürtüldü'}`);
    if (!captured) progress += base * 0.3;
  }
  if (defTactic === 'siege_sortie' && !captured && garrison > 300) {
    attLoss += Math.min(attMen * 0.04, garrison * 0.3);
    garLoss += garrison * 0.06;
    progress -= 12;
    notes.push('Garnizon huruç harekâtı yaptı: kuşatma geriledi');
  }
  progress *= penalty;
  if (attPlayer && !attOrdered) notes.push('Kuşatmaya emir verilmedi: kurmay heyeti yürüttü (-%15 ilerleme)');
  if (defPlayer && !defOrdered) notes.push('Garnizona emir verilmedi: komutan kendi karar verdi');

  attLoss = Math.round(attLoss);
  garLoss = Math.round(Math.min(garrison, garLoss));
  distributeLoss(attRegs, attLoss, 2);
  for (const r of attRegs) r.morale = Math.min(85, r.morale + 3);
  prov.garrison = garrison - garLoss;
  const before = siege.progress;
  siege.progress = clamp(siege.progress + progress, 0, 100);
  f.attackerMorale = avgMorale(attRegs);
  f.defenderMorale = Math.round(clamp(40 + siege.supplies * 0.4 - siege.progress * 0.2, 5, 90));

  if (captured || siege.progress >= 100 || ((prov.garrison ?? 0) <= 50 && f.seasons >= 2)) {
    siege.progress = 100;
    f.log.unshift(`${prov.capitalName} düştü!`);
  }
  addContributionSplit(state, attArmies.map((a) => ({ nationId: a.ownerId, weight: armyMen(a) + 1 })), f.defenderId, garLoss / 1000 + Math.max(0, siege.progress - before) / 10);
  return {
    turn: state.turn,
    year: state.year,
    season: state.season,
    attackerTactic: attTactic,
    defenderTactic: defTactic,
    attackerLoss: attLoss,
    defenderLoss: garLoss,
    attackerMoraleAfter: f.attackerMorale,
    defenderMoraleAfter: f.defenderMorale,
    siegeProgressDelta: Math.round(siege.progress - before),
    notes,
  };
}

function endSiege(state: WorldState, f: Front, prov: Province) {
  const attArmies = sideArmies(state, f, 'attacker');
  const byId = f.attackerId;
  addContributionSplit(state, attArmies.map((a) => ({ nationId: a.ownerId, weight: armyMen(a) + 1 })), f.defenderId, prov.isCapital ? 16 : 10);
  if (prov.ownerId === byId || !isAtWar(state, byId, prov.ownerId)) {
    prov.controllerId = prov.ownerId;
    applyWarResult(state, byId, f.defenderId, 8, 4);
  } else {
    occupyProvince(state, prov, byId);
  }
  prov.garrison = 0;
  if (involvesPlayer(state, f)) chronicle(state, `${prov.capitalName} kuşatması ${f.seasons} mevsim sürdü; şehir ${state.nations[byId]?.shortName} eline geçti.`);
  for (const a of attArmies) a.frontId = null;
  closeFront(state, f);
}

// ───────────────────────── Mevsim çözümü ─────────────────────────

export function tickFronts(state: WorldState): void {
  for (const f of [...getFronts(state)]) {
    const prov = state.provinces[f.provinceId];
    if (!prov) {
      closeFront(state, f);
      continue;
    }
    // Savaş bittiyse cephe kapanır
    if (!isAtWar(state, f.attackerId, f.defenderId)) {
      f.log.unshift('Barış: cephe kapandı.');
      closeFront(state, f);
      continue;
    }
    const att = sideArmies(state, f, 'attacker').filter((a) => armyMen(a) > 0);
    if (att.length === 0) {
      if (f.siege) f.log.unshift(`${prov.capitalName} kuşatması kalktı.`);
      closeFront(state, f);
      continue;
    }
    if (f.kind === 'battle') {
      const def = sideArmies(state, f, 'defender').filter((a) => armyMen(a) > 0);
      if (def.length === 0) {
        endBattle(state, f, prov, 'defender');
        continue;
      }
      f.seasons += 1;
      const rep = resolveBattleSeason(state, f, prov);
      f.reports.unshift(rep);
      if (f.reports.length > MAX_REPORTS) f.reports.length = MAX_REPORTS;
      const loser = battleLoser(state, f);
      if (loser) endBattle(state, f, prov, loser);
    } else if (f.siege) {
      f.seasons += 1;
      const rep = resolveSiegeSeason(state, f, prov);
      f.reports.unshift(rep);
      if (f.reports.length > MAX_REPORTS) f.reports.length = MAX_REPORTS;
      if (f.siege.progress >= 100) endSiege(state, f, prov);
    }
    f.attackerTactic = null;
    f.defenderTactic = null;
  }
}

// Mevsim sonu sırası: önce açık cepheler çarpışır, sonra ordular yürür (yeni cepheler gelecek mevsim çarpışır)
export function tickFrontsAndMarches(state: WorldState): void {
  tickFronts(state);
  tickMarches(state);
  // Dağılan / boş ordular temizlenir
  for (const a of Object.values(state.armies)) {
    if (a.regiments.length > 0 && armyMen(a) <= 0 && !a.frontId) {
      a.regiments = a.regiments.filter((r) => r.maxManpower > 0);
    }
  }
}

// ───────────────────────── Oyuncu eylemleri ─────────────────────────

export function getPlayerSide(state: WorldState, f: Front): 'attacker' | 'defender' | null {
  if (playerControlsSide(state, f, 'attacker')) return 'attacker';
  if (playerControlsSide(state, f, 'defender')) return 'defender';
  return null;
}

export function getAvailableTactics(state: WorldState, f: Front, side: 'attacker' | 'defender'): FrontTacticId[] {
  if (f.kind === 'battle') return FIELD_TACTICS;
  if (side === 'attacker') {
    const prov = state.provinces[f.provinceId];
    const left = prov ? getRuralKazaCount(prov) - (f.siege?.kazasTaken ?? 0) : 0;
    return left > 0 ? SIEGE_ATTACK_TACTICS : SIEGE_ATTACK_TACTICS.filter((t) => t !== 'siege_countryside');
  }
  return SIEGE_DEFENSE_TACTICS;
}

// Bu mevsimin taktiğini seç: cephe başına turda 1 emir (aynı turda değiştirmek ücretsiz)
export function setFrontTactic(state: WorldState, frontId: string, tactic: FrontTacticId): { ok: boolean; msg: string } {
  const f = getFronts(state).find((x) => x.id === frontId);
  if (!f) return { ok: false, msg: 'Cephe bulunamadı.' };
  const side = getPlayerSide(state, f);
  if (!side) return { ok: false, msg: 'Bu cephede komuta sizde değil.' };
  if (!getAvailableTactics(state, f, side).includes(tactic)) return { ok: false, msg: 'Bu taktik burada kullanılamaz.' };
  const nation = state.nations[state.playerNationId];
  if (!f.tacticPaidTurn) f.tacticPaidTurn = {};
  if (f.tacticPaidTurn[nation.id] !== state.turn) {
    const ord = spendOrder(nation, 1);
    if (!ord.ok) return ord;
    f.tacticPaidTurn[nation.id] = state.turn;
  }
  if (side === 'attacker') f.attackerTactic = tactic;
  else f.defenderTactic = tactic;
  saveWorld(state);
  const prov = state.provinces[f.provinceId];
  return { ok: true, msg: `${prov?.name ?? ''}: bu mevsim "${getTacticLabel(tactic)}" uygulanacak.` };
}

// Oyuncunun bu cephedeki ordularını geri çek (1 emir). Taraf boşalırsa cephe karşı tarafın zaferiyle biter.
export function retreatFromFront(state: WorldState, frontId: string): { ok: boolean; msg: string } {
  const f = getFronts(state).find((x) => x.id === frontId);
  if (!f) return { ok: false, msg: 'Cephe bulunamadı.' };
  const pid = state.playerNationId;
  const mine = [...f.attackerArmyIds, ...f.defenderArmyIds].map((id) => state.armies[id]).filter((a): a is StrategicArmy => !!a && a.ownerId === pid);
  if (mine.length === 0) return { ok: false, msg: 'Bu cephede ordunuz yok.' };
  const nation = state.nations[pid];
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;
  const res = withdrawArmies(state, f, mine);
  saveWorld(state);
  return res;
}

// Yapay zekâ: tek bir orduyu cepheden çeker (emir harcamaz)
export function aiWithdrawArmy(state: WorldState, armyId: string): void {
  const a = state.armies[armyId];
  const f = a?.frontId ? getFronts(state).find((x) => x.id === a.frontId) : undefined;
  if (!a || !f) return;
  withdrawArmies(state, f, [a]);
}

function withdrawArmies(state: WorldState, f: Front, mine: StrategicArmy[]): { ok: boolean; msg: string } {
  const prov = state.provinces[f.provinceId]!;
  const side = f.attackerArmyIds.includes(mine[0].id) ? 'attacker' : 'defender';
  // Meydan muharebesinde düzenli çekilme küçük kayıp verir; kuşatmadan çekilme kayıpsız
  const loss = f.kind === 'battle' ? 0.05 : 0;
  let survived = 0;
  for (const a of mine) {
    if (side === 'attacker') f.attackerArmyIds = f.attackerArmyIds.filter((id) => id !== a.id);
    else f.defenderArmyIds = f.defenderArmyIds.filter((id) => id !== a.id);
    if (retreatArmy(state, a, prov.id, loss)) survived++;
  }
  const remaining = sideArmies(state, f, side);
  if (remaining.length === 0) {
    if (f.kind === 'battle') {
      const winnerId = side === 'attacker' ? f.defenderId : f.attackerId;
      const loserId = side === 'attacker' ? f.attackerId : f.defenderId;
      applyWarResult(state, winnerId, loserId, 4, 3);
      if (f.siege?.paused && side === 'defender') {
        startSiege(state, f, prov); // kurtarma ordusu çekildi: kuşatma sürer
      } else if (side === 'defender') {
        // Savunan çekildi: saldıran eyalete girer (garnizon varsa kuşatır)
        const holder = holderOf(prov);
        if (holder !== f.attackerId && isAtWar(state, f.attackerId, prov.ownerId) && ((prov.garrison ?? 0) > 0 || fortLevelOf(prov) > 0)) startSiege(state, f, prov);
        else {
          if (holder !== f.attackerId && isAtWar(state, f.attackerId, holder)) occupyProvince(state, prov, f.attackerId);
          closeFront(state, f);
        }
      } else closeFront(state, f);
    } else {
      f.log.unshift(`${prov.capitalName} kuşatması kaldırıldı.`);
      closeFront(state, f);
    }
  }
  return { ok: true, msg: `${mine.length} ordu ${prov.name} cephesinden geri çekildi${survived < mine.length ? ` (${mine.length - survived} ordu kaçacak yer bulamayıp teslim oldu)` : ''} (-1 Emir).` };
}

// Deniz çıkarması: ordu hedef kıyıya konur, varış kuralları işler; ilk mevsim saldırana çıkarma cezası
export function landArmy(state: WorldState, armyId: string, targetProvinceId: string): { ok: boolean; front: Front | null } {
  const army = state.armies[armyId];
  const prov = state.provinces[targetProvinceId];
  if (!army || !prov) return { ok: false, front: null };
  army.lastProvinceId = army.provinceId;
  army.provinceId = prov.id;
  army.march = null;
  army.movedThisTurn = true;
  for (const r of army.regiments) r.morale = Math.max(10, r.morale - 10);
  handleArrival(state, army, prov);
  const f = getFronts(state).find((x) => x.provinceId === prov.id) ?? null;
  return { ok: true, front: f };
}
