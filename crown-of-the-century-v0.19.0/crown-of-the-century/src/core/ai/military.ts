import { aiQueueWarship } from '../naval';
import { getPendingNewArmies, getQueuedMenForArmy, queueRecruit } from '../recruitment';
import { drawManpower, getGarrisonExtraCap, isProvinceContested, returnManpower } from '../manpower';
import { ARMY_MAX_MEN, NEW_ARMY_COST, REGIMENT_COSTS, SHIP_COSTS, clamp, getAllWarsForNation, getArmyCapacity, getRegimentCostMult, getShipCostMult, isAtWar } from '../simulation';
import { getAIReserve } from './fiscal';
import { Nation, Regiment, ShipClass, WorldState } from '../types';

export function buildMilitary(state: WorldState, n: Nation) {
  const playerId = state.playerNationId;
  const nationsList = Object.values(state.nations);
  // 3. Recruit army regiments if under-strength & wealthy
  // Hazinesi boş ve açık veren ülke bir alayı terhis eder (en az 2 alay kalır)
  if (n.treasury <= 0 && (n.lastBudget?.net ?? 0) < 0 && Math.random() < 0.25) {
    const all = Object.values(state.armies).filter((a) => a.ownerId === n.id);
    const total = all.reduce((s, x) => s + x.regiments.length, 0);
    const big = all.reduce<typeof all[number] | null>((m, x) => (!m || x.regiments.length > m.regiments.length ? x : m), null);
    if (big && total > 2 && big.regiments.length > 1) {
      const gone = big.regiments.pop();
      if (gone) returnManpower(n, gone.manpower * 0.6);
    }
  }

  // Ordu büyüklüğü ülkeyle ölçeklenir: toplam alay sınırı 4 + eyalet x 1,5; zengin ülke daha sık asker toplar
  let myArmies = Object.values(state.armies).filter((a) => a.ownerId === n.id);

  // İkmal: eriyen ordu, hazine el veriyorsa birliklerin dörtte birini havuzdan bir hamlede tamamlar
  for (const a of myArmies) {
    const cap = getArmyCapacity(a);
    const men = a.regiments.reduce((s, r) => s + r.manpower, 0);
    if (cap > 0 && men < cap * 0.7 && n.treasury > getAIReserve(n) * 0.5 + 55 && Math.random() < 0.5) {
      n.treasury -= 55;
      a.supply = Math.max(a.supply, 90);
      for (const r of a.regiments) r.manpower += drawManpower(n, Math.min(Math.round(r.maxManpower * 0.25), r.maxManpower - r.manpower));
    }
  }

  // Yeni ordu: mevcut ordular kadro sınırına dayandıysa (ya da hiç ordu yoksa) başkentte yeni ordu kurulur
  {
    const provCountNA = Object.values(state.provinces).filter((p) => p.ownerId === n.id).length;
    const regCapNA = Math.round(4 + provCountNA * 1.5);
    const queuedRegs = (n.recruitQueue ?? []).length;
    const regs = myArmies.reduce((s, x) => s + x.regiments.length, 0) + queuedRegs;
    const allFull = myArmies.every((a) => getArmyCapacity(a) + getQueuedMenForArmy(n, a.id) + REGIMENT_COSTS.infantry.maxMp > ARMY_MAX_MEN);
    const cap = state.provinces[n.capitalProvinceId];
    const startMen = REGIMENT_COSTS.infantry.maxMp;
    if (
      allFull &&
      getPendingNewArmies(n).length === 0 &&
      regs < regCapNA &&
      cap &&
      cap.ownerId === n.id &&
      !isProvinceContested(state, cap) &&
      n.treasury > getAIReserve(n) + NEW_ARMY_COST &&
      (n.manpower ?? 0) - startMen >= (getAllWarsForNation(state, n.id).length > 0 ? 0 : (n.manpowerMax ?? 0) * 0.4) &&
      Math.random() < 0.35
    ) {
      // Yeni ordunun ilk tugayı başkentte toplanır, eğitimi bitince ordu sahaya çıkar
      n.treasury -= NEW_ARMY_COST;
      drawManpower(n, startMen);
      queueRecruit(state, n, 'infantry', null, cap.id);
    }
  }
  const provCount = Object.values(state.provinces).filter((p) => p.ownerId === n.id).length;
  const regCap = Math.round(4 + provCount * 1.5);
  const totalRegs = myArmies.reduce((s, x) => s + x.regiments.length, 0) + (n.recruitQueue ?? []).length;
  const surplus = n.treasury - getAIReserve(n);
  const recruitChance = clamp(0.14 + Math.max(0, surplus) / 4000, 0.14, 0.6);
  if (myArmies.length > 0 && totalRegs < regCap && n.treasury > 260 && Math.random() < recruitChance) {
    const capOf = (x: (typeof myArmies)[number]) => getArmyCapacity(x) + getQueuedMenForArmy(n, x.id);
    const a = myArmies.reduce((m, x) => (capOf(x) < capOf(m) ? x : m), myArmies[0]);
    const type: Regiment['type'] = a.regiments.length % 4 === 3 ? 'cavalry' : a.regiments.length % 3 === 2 ? 'artillery' : 'infantry';
    if (capOf(a) + REGIMENT_COSTS[type].maxMp <= ARMY_MAX_MEN) {
      const cost = Math.round(REGIMENT_COSTS[type].gold * getRegimentCostMult(n));
      // Alay için havuzda yeterli asker olmalı; savaş dışında havuzun en az %40'ı yedekte tutulur
      const needMp = REGIMENT_COSTS[type].maxMp;
      const reserveMp = getAllWarsForNation(state, n.id).length > 0 ? 0 : (n.manpowerMax ?? 0) * 0.4;
      if (n.treasury >= cost && (n.manpower ?? 0) - needMp >= reserveMp) {
        n.treasury -= cost;
        drawManpower(n, needMp);
        // Alay kendi eyaletindeyse orada, değilse başkentte eğitilir
        const here = state.provinces[a.provinceId];
        const trainAt = here && here.ownerId === n.id && !isProvinceContested(state, here) ? here.id : n.capitalProvinceId;
        queueRecruit(state, n, type, a.id, trainAt);
      }
    }
  }

  // Ek garnizon: savaşta düşmana komşu eyaletler tahkim edilir, barışta ek askerler yavaşça terhis edilir
  const atWarWith = getAllWarsForNation(state, n.id).map((w) => (w.attackerId === n.id || w.attackerAllies?.includes(n.id) ? [w.defenderId, ...(w.defenderAllies ?? [])] : [w.attackerId, ...(w.attackerAllies ?? [])])).flat();
  const poolOk = (n.manpower ?? 0) > (n.manpowerMax ?? 0) * 0.25;
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== n.id) continue;
    const frontline =
      atWarWith.length > 0 &&
      p.neighbors.some((nid) => {
        const np = state.provinces[nid];
        return !!np && atWarWith.includes(np.controllerId || np.ownerId);
      });
    const cap = getGarrisonExtraCap(state, p);
    const want = frontline && poolOk ? Math.round((cap * (p.isCapital ? 1 : 0.7)) / 500) * 500 : p.isCapital && poolOk ? Math.round((cap * 0.3) / 500) * 500 : 0;
    if ((p.garrisonExtra ?? 0) !== want) p.garrisonExtra = want;
  }

  // 4. Expand naval fleet gradually
  // Donanma sınırı: 6 + kıyı/limanlı eyalet x 4
  const coastal = Object.values(state.provinces).filter((p) => p.ownerId === n.id && p.hasPort).length;
  const fs = n.fleet?.ships;
  const queued = (n.shipQueue ?? []).filter((o) => o.cls !== 'merchant').length;
  const shipCount = fs ? fs.frigate + fs.steam_frigate + fs.ironclad + fs.dreadnought + fs.transport : 0;
  if (coastal > 0 && shipCount + queued < 6 + coastal * 4 && n.treasury > 420 && Math.random() < clamp(0.08 + Math.max(0, surplus) / 8000, 0.08, 0.3)) {
    // En yeni kuşak savaş gemisi, kendi tersanesinde yapılır
    aiQueueWarship(state, n);
  }

  // Clear blockade if no longer at war with target
  if (n.fleet?.blockadeTargetId && !isAtWar(state, n.id, n.fleet.blockadeTargetId)) {
    n.fleet.blockadeTargetId = null;
  }
}
