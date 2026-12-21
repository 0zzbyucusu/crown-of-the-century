import { isProvinceContested, returnManpower } from './manpower';
import { ARMY_MAX_MEN, NEW_ARMY_COST, REGIMENT_COSTS, getArmyCapacity, getRegimentCostMult } from './simulation';
import { Nation, RecruitOrder, Regiment, StrategicArmy, WorldState } from './types';

// Asker yetiştirme süresi (mevsim). Piyade çabuk, süvari ve topçu daha uzun, muhafız en uzun eğitilir.
export const RECRUIT_SEASONS: Record<Regiment['type'], number> = {
  infantry: 1,
  cavalry: 2,
  artillery: 2,
  guard: 3,
};

// Eğitim yerinde 2. seviye ve üstü kışla ve seferberlik süreyi birer mevsim kısaltır (en az 1)
export function getRecruitSeasons(state: WorldState, type: Regiment['type'], provinceId: string): number {
  const base = RECRUIT_SEASONS[type];
  const prov = state.provinces[provinceId];
  const barracks = prov?.buildings.find((b) => b.id === 'barracks')?.level ?? 0;
  const mob = prov && state.nations[prov.ownerId]?.mobilization ? 1 : 0; // seferberlikte eğitim kısalır
  return Math.max(1, base - (barracks >= 2 ? 1 : 0) - mob);
}

export function getRecruitQueue(n: Nation): RecruitOrder[] {
  if (!Array.isArray(n.recruitQueue)) n.recruitQueue = [];
  return n.recruitQueue;
}

// Bir orduya eğitimde olan alayların kadrosu (kişi)
export function getQueuedMenForArmy(n: Nation, armyId: string): number {
  return (n.recruitQueue ?? []).filter((o) => o.armyId === armyId).reduce((s, o) => s + REGIMENT_COSTS[o.type].maxMp, 0);
}

export function getQueuedOrdersForArmy(n: Nation, armyId: string): RecruitOrder[] {
  return (n.recruitQueue ?? []).filter((o) => o.armyId === armyId);
}

export function getPendingNewArmies(n: Nation): RecruitOrder[] {
  return (n.recruitQueue ?? []).filter((o) => o.armyId === null);
}

export function queueRecruit(
  state: WorldState,
  n: Nation,
  type: Regiment['type'],
  armyId: string | null,
  provinceId: string
): RecruitOrder {
  const seasons = getRecruitSeasons(state, type, provinceId);
  const order: RecruitOrder = {
    id: `rec_${n.id}_${state.turn}_${Math.floor(Math.random() * 1e6)}`,
    type,
    armyId,
    provinceId,
    startTurn: state.turn,
    readyTurn: state.turn + seasons,
  };
  getRecruitQueue(n).push(order);
  return order;
}

function makeRegiment(n: Nation, type: Regiment['type'], index: number, idSeed: string): Regiment {
  const def = REGIMENT_COSTS[type];
  return {
    id: `reg_${type}_${idSeed}`,
    type,
    name: `${index}. ${def.label}`,
    manpower: def.maxMp,
    maxManpower: def.maxMp,
    morale: 76,
    experience: 12,
  };
}

export interface RecruitDelivery {
  nationId: string;
  order: RecruitOrder;
  result: 'joined' | 'new_army' | 'refunded';
  armyId?: string;
  armyName?: string;
}

function newArmyAt(state: WorldState, n: Nation, provinceId: string, order: RecruitOrder): StrategicArmy {
  const isPlayer = n.id === state.playerNationId;
  const count = Object.values(state.armies).filter((a) => a.ownerId === n.id).length + 1;
  const id = `army_${n.id}_${state.turn}_${Math.floor(Math.random() * 1e6)}`;
  const prov = state.provinces[provinceId];
  const reg = makeRegiment(n, order.type, 1, order.id);
  if (prov && order.type === 'infantry') reg.name = `1. ${prov.capitalName} ${REGIMENT_COSTS.infantry.label}`;
  const army: StrategicArmy = {
    id,
    name: isPlayer ? `${count}. Sahra Ordusu` : `${count}. Ordu`,
    ownerId: n.id,
    provinceId,
    supply: 90,
    movedThisTurn: false,
    regiments: [reg],
  };
  state.armies[id] = army;
  return army;
}

function canMuster(state: WorldState, n: Nation, provinceId: string): boolean {
  const prov = state.provinces[provinceId];
  return !!prov && prov.ownerId === n.id && !isProvinceContested(state, prov);
}

// Eğitimi biten alaylar ordusuna katılır. Ordu dağılmışsa ya da dolduysa eğitim yerinde yeni ordu kurulur;
// orası da düştüyse başkentte toplanır. Hiçbiri olmazsa askerler havuza, bedelin yarısı hazineye döner.
export function tickRecruitment(state: WorldState): RecruitDelivery[] {
  const out: RecruitDelivery[] = [];
  for (const n of Object.values(state.nations)) {
    const q = n.recruitQueue;
    if (!Array.isArray(q) || q.length === 0) continue;
    const keep: RecruitOrder[] = [];
    for (const o of q) {
      if (o.readyTurn > state.turn) {
        keep.push(o);
        continue;
      }
      const def = REGIMENT_COSTS[o.type];
      const army = o.armyId ? state.armies[o.armyId] : undefined;
      if (army && army.ownerId === n.id && getArmyCapacity(army) + def.maxMp <= ARMY_MAX_MEN) {
        army.regiments.push(makeRegiment(n, o.type, army.regiments.length + 1, o.id));
        out.push({ nationId: n.id, order: o, result: 'joined', armyId: army.id, armyName: army.name });
        continue;
      }
      const where = canMuster(state, n, o.provinceId) ? o.provinceId : canMuster(state, n, n.capitalProvinceId) ? n.capitalProvinceId : null;
      if (where) {
        const a = newArmyAt(state, n, where, o);
        out.push({ nationId: n.id, order: o, result: 'new_army', armyId: a.id, armyName: a.name });
        continue;
      }
      returnManpower(n, def.maxMp);
      const cost = o.armyId === null ? NEW_ARMY_COST : Math.round(def.gold * getRegimentCostMult(n));
      n.treasury += Math.round(cost * 0.5);
      out.push({ nationId: n.id, order: o, result: 'refunded' });
    }
    n.recruitQueue = keep;
  }
  return out;
}
