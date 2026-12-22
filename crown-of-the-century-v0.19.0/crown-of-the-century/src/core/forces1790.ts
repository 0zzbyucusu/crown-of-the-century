import { DEBT_1790, FIELD_TARGET_1790, FLEET_1790, TAX_COLLAPSE_1790 } from './data/history1790';
import { ARMY_MAX_MEN, REGIMENT_COSTS, getArmyCapacity } from './simulation';
import { Regiment, StrategicArmy, WorldState } from './types';

// Yeni oyunda başlangıç sahra ordularını 1790 hedeflerine getirir (v0.20). Eski kayıtlara dokunmaz.
const MIX: Regiment['type'][] = ['infantry', 'infantry', 'infantry', 'cavalry', 'artillery'];

function armyMenOf(a: StrategicArmy): number {
  return a.regiments.reduce((s, r) => s + r.manpower, 0);
}

export function applyForces1790(state: WorldState): void {
  if (state.forces1790) return;
  state.forces1790 = true;
  if (state.turn > 1) return; // süren oyun: olduğu gibi kalır
  // Başlangıç borçları ve Fransa'nın vergi grevi
  for (const [nid, debt] of Object.entries(DEBT_1790)) if (state.nations[nid]) state.nations[nid].debt = debt;
  for (const [nid, share] of Object.entries(TAX_COLLAPSE_1790)) {
    const n = state.nations[nid];
    if (!n || typeof n.taxCalib !== 'number') continue;
    n.taxCalibTarget = n.taxCalib;
    n.taxCalib = n.taxCalib * share;
  }
  // Prusya'nın büyük hazine birikimi (II. Friedrich'ten kalan savaş hazinesi)
  if (state.nations.pru) state.nations.pru.treasury = Math.max(state.nations.pru.treasury, 1200);
  for (const [nid, target] of Object.entries(FIELD_TARGET_1790)) {
    const n = state.nations[nid];
    if (!n) continue;
    const mine = Object.values(state.armies).filter((a) => a.ownerId === nid);
    let total = mine.reduce((s, a) => s + armyMenOf(a), 0);
    // Fazlaysa sondan alay eksilt; boşalan ordu kaldırılır
    while (total > target + 1000 && mine.length > 0) {
      const a = mine[mine.length - 1];
      const r = a.regiments.pop();
      if (r) total -= r.manpower;
      if (a.regiments.length === 0) {
        delete state.armies[a.id];
        mine.pop();
      }
    }
    // Eksikse alay ekle; ordular dolunca başkentte yeni ordu kurulur
    let k = 0;
    while (total < target - 1000) {
      const type = MIX[k % MIX.length];
      const size = REGIMENT_COSTS[type].maxMp;
      let army = mine.find((a) => getArmyCapacity(a) + size <= ARMY_MAX_MEN);
      if (!army) {
        const id = `army_${nid}_1790_${mine.length + 1}`;
        army = { id, name: `${mine.length + 1}. Ordu`, ownerId: nid, provinceId: n.capitalProvinceId, supply: 90, movedThisTurn: false, regiments: [] };
        state.armies[id] = army;
        mine.push(army);
      }
      const idx = army.regiments.length + 1;
      army.regiments.push({ id: `reg_1790_${nid}_${k}`, type, name: `${idx}. ${REGIMENT_COSTS[type].label}`, manpower: size, maxManpower: size, morale: 78, experience: 20 });
      total += size;
      k += 1;
    }
  }
}

export function startingFrigates(nid: string): number {
  return FLEET_1790[nid] ?? 0;
}
