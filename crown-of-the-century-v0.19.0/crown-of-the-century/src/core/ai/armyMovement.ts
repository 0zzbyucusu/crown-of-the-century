// Yapay zekâ orduları: savaşta hedef seçip yürüme emri verir, kendi kuşatılan şehrini kurtarmaya koşar,
// kaybedilen muharebeden çekilir. Hareketin kendisi fronts.ts içinde mevsim sonunda işlenir.
import { aiWithdrawArmy, armyMen, computeReach, getFronts, orderArmyMarch } from '../fronts';
import { getAllWarsForNation, isAtWar } from '../simulation';
import { Front, StrategicArmy, WorldState } from '../types';

function sideOf(state: WorldState, f: Front, nationId: string): 'attacker' | 'defender' | null {
  if (nationId === f.attackerId) return 'attacker';
  if (nationId === f.defenderId) return 'defender';
  if (isAtWar(state, nationId, f.defenderId) && !isAtWar(state, nationId, f.attackerId)) return 'attacker';
  if (isAtWar(state, nationId, f.attackerId) && !isAtWar(state, nationId, f.defenderId)) return 'defender';
  return null;
}

function sideMen(state: WorldState, f: Front, side: 'attacker' | 'defender'): number {
  const ids = side === 'attacker' ? f.attackerArmyIds : f.defenderArmyIds;
  return ids.reduce((s, id) => s + (state.armies[id] ? armyMen(state.armies[id]) : 0), 0);
}

// Cephedeki yapay zekâ ordusu: ezilen tarafta ve morali çökmüşse çekilir
function frontDecision(state: WorldState, army: StrategicArmy) {
  const f = getFronts(state).find((x) => x.id === army.frontId);
  if (!f) {
    army.frontId = null;
    return;
  }
  const side = f.attackerArmyIds.includes(army.id) ? 'attacker' : 'defender';
  const mine = sideMen(state, f, side);
  const theirs = f.kind === 'battle' ? sideMen(state, f, side === 'attacker' ? 'defender' : 'attacker') : (state.provinces[f.provinceId]?.garrison ?? 0);
  const morale = side === 'attacker' ? f.attackerMorale : f.defenderMorale;
  if (f.kind === 'battle' && morale < 30 && mine < theirs * 0.55) aiWithdrawArmy(state, army.id);
  // Umutsuz kuşatma: garnizon kuşatandan büyükse ve ilerleme yoksa kaldır
  if (f.kind === 'siege' && f.siege && f.seasons >= 6 && f.siege.progress < 30 && mine < theirs * 1.2) aiWithdrawArmy(state, army.id);
}

function chooseTarget(state: WorldState, army: StrategicArmy): string | null {
  const men = armyMen(army);
  const reach = computeReach(state, army, 10);
  const fronts = getFronts(state);
  let best: { id: string; score: number } | null = null;
  const consider = (id: string, score: number) => {
    if (!best || score > best.score) best = { id, score };
  };
  for (const [id, node] of reach) {
    if (id === army.provinceId) continue;
    const p = state.provinces[id];
    if (!p) continue;
    const dist = 1 + node.cost;
    const front = fronts.find((f) => f.provinceId === id);
    if (front) {
      const side = sideOf(state, front, army.ownerId);
      if (!side) continue;
      const mine = sideMen(state, front, side);
      const enemy = front.kind === 'battle' ? sideMen(state, front, side === 'attacker' ? 'defender' : 'attacker') : (p.garrison ?? 0) * 0.5;
      const ownBesieged = side === 'defender' && p.ownerId === army.ownerId;
      const need = mine < enemy * 1.3 ? 2.5 : 0.8;
      consider(id, ((ownBesieged ? 3.5 : 0) + need) * (p.isCapital ? 1.6 : 1) / dist);
      continue;
    }
    if (!node.hostile) continue;
    const holder = p.controllerId || p.ownerId;
    const enemyArmies = Object.values(state.armies)
      .filter((a) => a.provinceId === id && a.ownerId !== army.ownerId && isAtWar(state, army.ownerId, a.ownerId))
      .reduce((s, a) => s + armyMen(a), 0);
    const fort = p.buildings.find((b) => b.id === 'fortress')?.level ?? 0;
    const liberation = p.ownerId === army.ownerId && holder !== army.ownerId;
    const garrison = liberation ? 0 : (p.garrison ?? 0) * (1 + fort * 0.4) * 0.55;
    const strength = enemyArmies + garrison + 300;
    const ratio = men / strength;
    if (ratio < (enemyArmies > 0 ? 1.05 : 1.4)) continue;
    const value = (p.isCapital ? 2.5 : 1) * (liberation ? 3 : 1) * (enemyArmies > 0 ? 1.3 : 1);
    consider(id, (value * Math.min(ratio, 3)) / dist);
  }
  return best ? (best as { id: string; score: number }).id : null;
}

export function moveAIArmies(state: WorldState) {
  const playerId = state.playerNationId;
  for (const army of Object.values(state.armies)) {
    if (army.ownerId === playerId) continue;
    if (army.regiments.length === 0) continue;
    const owner = state.nations[army.ownerId];
    if (!owner) continue;
    if (army.frontId) {
      frontDecision(state, army);
      continue;
    }
    const wars = getAllWarsForNation(state, army.ownerId);
    if (wars.length === 0) {
      // Barışta yabancı topraktaki ordu eve döner
      const here = state.provinces[army.provinceId];
      if (here && (here.controllerId || here.ownerId) !== army.ownerId && !army.march && owner.capitalProvinceId) {
        orderArmyMarch(state, army.id, owner.capitalProvinceId);
      }
      continue;
    }
    if (armyMen(army) < 2500) continue;
    if ((army.recoveringUntilTurn ?? 0) > state.turn) continue;
    if (army.march && state.turn - army.march.orderedTurn < 3) continue;
    const target = chooseTarget(state, army);
    if (target && target !== army.march?.targetId) orderArmyMarch(state, army.id, target);
  }
}
