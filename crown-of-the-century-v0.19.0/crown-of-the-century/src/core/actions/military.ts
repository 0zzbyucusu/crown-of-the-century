import { EQUIPMENT_TIERS, REFIT_SEASONS, canRefit, startRefit } from '../equipment';
import { MOBILIZE_COST, applyMobilization, canMobilize } from '../mobilization';
import { getQueuedMenForArmy, queueRecruit } from '../recruitment';
import { drawManpower, getGarrisonExtraCap, getGarrisonTarget, isProvinceContested, returnManpower } from '../manpower';
import { TECH_ITEMS } from '../data/referenceData';
import { getProvinceZones } from '../data/seaZones';
import { queueShipBuild } from '../naval';
import { ARMY_MAX_MEN, NEW_ARMY_COST, REGIMENT_COSTS, getArmyCapacity, SHIP_COSTS, clamp, getRegimentCostMult, getShipCostMult, getBlockadeEffectiveness, getNationActiveWar, getNationCombatNavalPower, getNationNavalPower, getNationProvinces, isAtWar, recalcAllBudgets, saveWorld, spendOrder } from '../simulation';
import { Regiment, ShipClass, StrategicArmy, WorldState } from '../types';

export function moveArmyFriendly(state: WorldState, armyId: string, targetProvinceId: string): { ok: boolean; msg: string } {
  const army: StrategicArmy | undefined = state.armies[armyId];
  if (!army) return { ok: false, msg: 'Ordu bulunamadı.' };
  if (army.movedThisTurn) return { ok: false, msg: 'Bu ordu bu mevsim zaten hareket etti.' };
  const cur = state.provinces[army.provinceId];
  const dest = state.provinces[targetProvinceId];
  if (!cur || !dest || !cur.neighbors.includes(targetProvinceId)) return { ok: false, msg: 'Hedef komşu değil.' };

  const owner = state.nations[army.ownerId];
  const destHolderId = dest.controllerId || dest.ownerId;
  const destControlledByOwner = dest.ownerId === army.ownerId && (!dest.controllerId || dest.controllerId === army.ownerId);
  const destOccupiedByUs = dest.controllerId === army.ownerId;
  const destAccess = !!(owner?.relations[destHolderId]?.alliance || owner?.relations[destHolderId]?.militaryAccess);

  if (!destControlledByOwner && !destOccupiedByUs && !destAccess) {
    return {
      ok: false,
      msg: 'Bu eyalete girmek için savaşta iseniz Taarruz başlatın veya ilgili devletten Askeri Geçiş alın.',
    };
  }

  if (owner && owner.id === state.playerNationId) {
    const ord = spendOrder(owner, 1);
    if (!ord.ok) return ord;
  }

  army.provinceId = targetProvinceId;
  army.movedThisTurn = true;
  saveWorld(state);
  return { ok: true, msg: `${army.name}, ${dest.name} eyaletine intikal etti (-1 Emir).` };
}

/** Gemi siparişi: tersane seçilmezse en büyük tersaneli liman kullanılır */
export function buildShip(state: WorldState, shipClass: ShipClass | 'merchant', provinceId?: string, count = 1): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const ports = getNationProvinces(state, nation.id)
    .filter((p) => p.hasPort && getProvinceZones(p.id).length > 0 && (p.controllerId ?? p.ownerId) === nation.id)
    .sort((a, b) => (b.buildings.find((x) => x.id === 'shipyard')?.level ?? 0) - (a.buildings.find((x) => x.id === 'shipyard')?.level ?? 0));
  const pid = provinceId ?? ports[0]?.id;
  if (!pid) return { ok: false, msg: 'Gemi inşası için elinizde en az bir liman eyaleti olmalı.' };
  const res = queueShipBuild(state, nation.id, shipClass, pid, count, true);
  if (res.ok) {
    recalcAllBudgets(state);
    saveWorld(state);
  }
  return res;
}

export function toggleNavalBlockade(state: WorldState, targetNationId: string | null): { ok: boolean; msg: string } {
  void state;
  void targetNationId;
  return { ok: false, msg: 'Abluka artık filoyu, savaştığınız devletin limanlarının açıldığı deniz bölgesine göndererek kurulur.' };
}

export interface AmphibiousEvaluation {
  ok: boolean;
  status: 'safe' | 'contested' | 'dangerous' | 'blocked';
  neededTransports: number;
  haveTransports: number;
  attackerEscort: number;
  defenderWarships: number;
  isBlockading: boolean;
  reason?: string;
}

export function evaluateAmphibiousLanding(
  state: WorldState,
  armyId: string,
  targetProvinceId: string
): AmphibiousEvaluation {
  const army = state.armies[armyId];
  const curProv = army ? state.provinces[army.provinceId] : undefined;
  const targetProv = state.provinces[targetProvinceId];
  const attacker = army ? state.nations[army.ownerId] : undefined;
  const defenderId = targetProv ? targetProv.controllerId || targetProv.ownerId : '';
  const defender = defenderId ? state.nations[defenderId] : undefined;

  if (!army || !curProv || !targetProv || !attacker || !defender) {
    return {
      ok: false,
      status: 'blocked',
      neededTransports: 1,
      haveTransports: 0,
      attackerEscort: 0,
      defenderWarships: 0,
      isBlockading: false,
      reason: 'Geçersiz çıkarma hedefi.',
    };
  }

  const neededTransports = Math.max(1, Math.ceil(army.regiments.length / 2));
  const haveTransports = attacker.fleet?.ships.transport ?? 0;
  const baseEscort = getNationCombatNavalPower(attacker);
  const isBlockading = attacker.fleet?.blockadeTargetId === defender.id;
  const attackerEscort = Math.round(baseEscort * (isBlockading ? 1.2 : 1));
  const defenderWarships = getNationCombatNavalPower(defender);

  if (!curProv.hasPort || !targetProv.hasPort) {
    return {
      ok: false,
      status: 'blocked',
      neededTransports,
      haveTransports,
      attackerEscort,
      defenderWarships,
      isBlockading,
      reason: 'Deniz çıkarması için hem çıkış hem hedef eyalette liman bulunmalıdır.',
    };
  }
  if (defender.id === attacker.id || !isAtWar(state, attacker.id, defender.id)) {
    return {
      ok: false,
      status: 'blocked',
      neededTransports,
      haveTransports,
      attackerEscort,
      defenderWarships,
      isBlockading,
      reason: 'Deniz çıkarması yalnızca savaş halindeki düşman kıyılarına yapılabilir.',
    };
  }
  if (army.frontId) {
    return {
      ok: false,
      status: 'blocked',
      neededTransports,
      haveTransports,
      attackerEscort,
      defenderWarships,
      isBlockading,
      reason: 'Bu ordu bir cephede çarpışıyor; önce geri çekilmesi gerekir.',
    };
  }
  if (haveTransports < neededTransports) {
    return {
      ok: false,
      status: 'blocked',
      neededTransports,
      haveTransports,
      attackerEscort,
      defenderWarships,
      isBlockading,
      reason: `Yetersiz Nakliye Gemisi (${haveTransports}/${neededTransports} gerekli). Donanma sekmesinden Nakliye Gemisi inşa edin.`,
    };
  }
  if (attackerEscort === 0 && defenderWarships >= 10) {
    return {
      ok: false,
      status: 'blocked',
      neededTransports,
      haveTransports,
      attackerEscort,
      defenderWarships,
      isBlockading,
      reason: `Düşman savaş gemileri (${defenderWarships} güç) korumasız nakliye konvoyunu açık denizde keklik gibi avlar! Önce Fırkateyn/Zırhlı inşa edin.`,
    };
  }

  const status: AmphibiousEvaluation['status'] =
    defenderWarships > attackerEscort * 1.4
      ? 'dangerous'
      : defenderWarships > attackerEscort * 0.75
        ? 'contested'
        : 'safe';

  return {
    ok: true,
    status,
    neededTransports,
    haveTransports,
    attackerEscort,
    defenderWarships,
    isBlockading,
  };
}

export function resolveAmphibiousConvoyClash(
  state: WorldState,
  armyId: string,
  targetProvinceId: string
): {
  ok: boolean;
  repelled: boolean;
  msg: string;
  amphibious?: { modifier: number; label: string; note: string };
} {
  const evalRes = evaluateAmphibiousLanding(state, armyId, targetProvinceId);
  if (!evalRes.ok || evalRes.status === 'blocked') {
    return { ok: false, repelled: false, msg: evalRes.reason ?? 'Deniz çıkarması engellendi.' };
  }

  const army = state.armies[armyId];
  const attacker = state.nations[army.ownerId];
  const targetProv = state.provinces[targetProvinceId];
  const defenderId = targetProv.controllerId || targetProv.ownerId;
  const defender = state.nations[defenderId];

  if (attacker.id === state.playerNationId) {
    const ord = spendOrder(attacker, 1);
    if (!ord.ok) return { ok: false, repelled: false, msg: ord.msg };
  }

  // If enemy warships decisively outgun our escort, they intercept & scatter the transport convoy
  if (evalRes.defenderWarships >= Math.max(15, evalRes.attackerEscort * 2.2)) {
    const lossRate = 0.22 + Math.random() * 0.1;
    let lostMp = 0;
    for (const r of army.regiments) {
      const lost = Math.min(r.manpower - 150, Math.round(r.manpower * lossRate));
      if (lost > 0) {
        r.manpower -= lost;
        lostMp += lost;
      }
      r.morale = Math.max(18, r.morale - 18);
    }
    army.movedThisTurn = true;
    if (attacker.fleet && attacker.fleet.ships.transport > 0) {
      attacker.fleet.ships.transport -= 1;
    }
    const warInfo = getNationActiveWar(state, attacker.id, defender.id);
    if (warInfo) {
      warInfo.war.warScore = clamp(warInfo.war.warScore + (warInfo.sideA === 'attacker' ? -4 : 4), -100, 100);
    }
    const msg = `${defender.shortName} savaş filosu (${evalRes.defenderWarships} güç) konvoyumuzu keklik gibi avladı! Çıkarma geri püskürtüldü (-${lostMp} asker, -1 Nakliye Gemisi).`;
    state.chronicle.unshift({
      id: `amph_fail_${Date.now()}`,
      year: state.year,
      season: state.season,
      category: 'savas',
      text: `${targetProv.name} açıklarında ${attacker.shortName} çıkarma filosu ${defender.shortName} donanmasınca püskürtüldü (-${lostMp} asker).`,
    });
    recalcAllBudgets(state);
    saveWorld(state);
    return { ok: true, repelled: true, msg };
  }

  if (evalRes.defenderWarships > evalRes.attackerEscort * 1.1) {
    const lossRate = 0.14 + Math.random() * 0.08;
    let lostMp = 0;
    for (const r of army.regiments) {
      const lost = Math.min(r.manpower - 200, Math.round(r.manpower * lossRate));
      if (lost > 0) {
        r.manpower -= lost;
        lostMp += lost;
      }
      r.morale = Math.max(24, r.morale - 11);
    }
    const note = `Düşman savaş gemileri çıkarma konvoyunu vurdu (-${lostMp} asker); birlikler dağınık sahile çıktı.`;
    return {
      ok: true,
      repelled: false,
      msg: note,
      amphibious: {
        modifier: -16,
        label: 'Düşman Deniz Pusu Ateşi',
        note,
      },
    };
  }

  // Attacker holds naval superiority or parity
  if (
    evalRes.attackerEscort >= Math.max(15, evalRes.defenderWarships * 1.4) &&
    defender.fleet &&
    defender.fleet.ships.frigate > 0
  ) {
    defender.fleet.ships.frigate -= 1;
  }

  if (evalRes.attackerEscort >= Math.max(15, evalRes.defenderWarships * 1.4)) {
    const note = `${attacker.shortName} savaş gemileri kıyı bataryalarını bombaladı ve güvenli çıkarma sağladı.`;
    return {
      ok: true,
      repelled: false,
      msg: note,
      amphibious: {
        modifier: 6,
        label: 'Donanma Kıyı Bombardımanı',
        note,
      },
    };
  }

  const note = `${evalRes.neededTransports} Nakliye Gemisiyle ${targetProv.name} sahiline çıkarma yapıldı.`;
  return {
    ok: true,
    repelled: false,
    msg: note,
    amphibious: {
      modifier: -5,
      label: 'Amfibi Sahil Çıkarması',
      note,
    },
  };
}

export function executeNavalSkirmish(state: WorldState, targetNationId: string): { ok: boolean; msg: string } {
  void state;
  void targetNationId;
  return { ok: false, msg: 'Deniz muharebesi artık filoyu düşman filosunun bulunduğu deniz bölgesine göndererek yapılır.' };
}

export function recruitRegiment(
  state: WorldState,
  armyId: string,
  regType: Regiment['type']
): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const army = state.armies[armyId];
  if (!army || army.ownerId !== nation.id) return { ok: false, msg: 'Ordu bulunamadı.' };
  const def = REGIMENT_COSTS[regType];
  const queuedMen = getQueuedMenForArmy(nation, army.id);
  if (getArmyCapacity(army) + queuedMen + def.maxMp > ARMY_MAX_MEN) {
    return { ok: false, msg: `Bir ordunun kadrosu (eğitimdekiler dahil) en çok ${ARMY_MAX_MEN.toLocaleString('tr-TR')} kişi olabilir; yeni bir ordu kurun.` };
  }
  const regCost = Math.round(def.gold * getRegimentCostMult(nation));
  if (nation.treasury < regCost) return { ok: false, msg: `Yetersiz hazine (${regCost} gerekli).` };
  if ((nation.manpower ?? 0) < def.maxMp) {
    return { ok: false, msg: `Yetersiz asker kaynağı: ${def.maxMp.toLocaleString('tr-TR')} kişi gerekli, havuzda ${Math.floor(nation.manpower ?? 0).toLocaleString('tr-TR')} var.` };
  }
  // Alay ordunun bulunduğu kendi eyaletinde, ordu dışarıdaysa başkentte eğitilir
  const here = state.provinces[army.provinceId];
  const trainAt = here && here.ownerId === nation.id ? here : state.provinces[nation.capitalProvinceId];
  if (!trainAt || trainAt.ownerId !== nation.id) return { ok: false, msg: 'Alayın eğitileceği bir eyalet yok.' };
  if (isProvinceContested(state, trainAt)) {
    return { ok: false, msg: `${trainAt.name} işgal ya da kuşatma altında; burada asker toplanamaz.` };
  }
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= regCost;
  drawManpower(nation, def.maxMp);
  const order = queueRecruit(state, nation, regType, army.id, trainAt.id);
  const seasons = order.readyTurn - state.turn;
  recalcAllBudgets(state);
  saveWorld(state);
  return {
    ok: true,
    msg: `${def.label} ${trainAt.name} eyaletinde eğitime başladı; ${seasons} mevsim sonra ${army.name} ordusuna katılır (-1 Emir, -${def.maxMp.toLocaleString('tr-TR')} asker kaynağı).`,
  };
}

export function createNewArmy(state: WorldState, provinceId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const prov = state.provinces[provinceId];
  if (!prov || prov.ownerId !== nation.id) return { ok: false, msg: 'Eyalet size ait değil.' };
  if (isProvinceContested(state, prov)) {
    return { ok: false, msg: `${prov.name} işgal ya da kuşatma altında; burada ordu kurulamaz.` };
  }
  const cost = NEW_ARMY_COST;
  const startMen = REGIMENT_COSTS.infantry.maxMp;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  if ((nation.manpower ?? 0) < startMen) {
    return { ok: false, msg: `Yetersiz asker kaynağı: ${startMen.toLocaleString('tr-TR')} kişi gerekli, havuzda ${Math.floor(nation.manpower ?? 0).toLocaleString('tr-TR')} var.` };
  }
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  drawManpower(nation, startMen);
  const order = queueRecruit(state, nation, 'infantry', null, prov.id);
  const seasons = order.readyTurn - state.turn;
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${prov.name}: Yeni ordunun ilk tugayı toplanıyor; ${seasons} mevsim sonra ordu sahaya çıkar (-1 Emir).` };
}

export function assignArmyCommander(
  state: WorldState,
  armyId: string,
  charId: string | null
): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const army = state.armies[armyId];
  if (!army || army.ownerId !== nation.id) return { ok: false, msg: 'Ordu bulunamadı.' };
  army.commanderId = charId || undefined;
  saveWorld(state);
  return { ok: true, msg: charId ? 'Komutan atandı.' : 'Komutan görevden alındı.' };
}

export function reinforceArmy(state: WorldState, armyId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const army = state.armies[armyId];
  if (!army || army.ownerId !== nation.id) return { ok: false, msg: 'Ordu bulunamadı.' };
  const cost = 55;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  army.supply = 100;
  let drawn = 0;
  for (const r of army.regiments) {
    // Bir ikmal hamlesi her birliğin kadrosunun dörtte birini tamamlar
    const got = drawManpower(nation, Math.min(Math.round(r.maxManpower * 0.25), r.maxManpower - r.manpower));
    r.manpower += got;
    drawn += got;
    r.morale = Math.min(100, r.morale + 14);
  }
  saveWorld(state);
  return {
    ok: true,
    msg: `${army.name}: İkmal ve takviye yapıldı (-1 Emir, +${drawn.toLocaleString('tr-TR')} asker havuzdan).${(nation.manpower ?? 0) <= 0 ? ' Asker kaynağı tükendi!' : ''}`,
  };
}

// Eyalete ek garnizon hedefi koy (1.000'lik adımlarla). Ek asker havuzdan mevsim mevsim gelir;
// azaltılırsa fazlası havuza geri döner. Emir harcamaz, bakım masrafı garnizonla birlikte bütçeden düşer.
export function setGarrisonExtra(state: WorldState, provinceId: string, value: number): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const prov = state.provinces[provinceId];
  if (!prov || prov.ownerId !== nation.id) return { ok: false, msg: 'Eyalet size ait değil.' };
  const cap = getGarrisonExtraCap(state, prov);
  const next = Math.max(0, Math.min(cap, Math.round(value / 500) * 500));
  prov.garrisonExtra = next;
  // Fazla asker hemen havuza döner
  const total = getGarrisonTarget(prov) + next;
  let released = 0;
  if ((prov.garrison ?? 0) > total) {
    released = (prov.garrison ?? 0) - total;
    returnManpower(nation, released);
    prov.garrison = total;
  }
  recalcAllBudgets(state);
  saveWorld(state);
  return {
    ok: true,
    msg:
      released > 0
        ? `${prov.name}: ek garnizon ${next.toLocaleString('tr-TR')} kişiye indirildi; ${released.toLocaleString('tr-TR')} asker havuza döndü.`
        : `${prov.name}: ek garnizon hedefi ${next.toLocaleString('tr-TR')} kişi (sınır ${cap.toLocaleString('tr-TR')}). Askerler havuzdan mevsim mevsim gelir.`,
  };
}

// Seferberlik ilanı (oyuncu): ayrıntılar mobilization.ts'de
export function declareMobilization(state: WorldState): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const chk = canMobilize(state, nation);
  if (!chk.ok) return { ok: false, msg: chk.reason ?? 'Seferberlik ilan edilemez.' };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;
  const callUp = applyMobilization(state, nation);
  state.chronicle.unshift({
    id: `mob_${nation.id}_${state.turn}`,
    year: state.year,
    season: state.season,
    category: 'savas',
    text: `${nation.shortName} seferberlik ilan etti: ${callUp.toLocaleString('tr-TR')} yedek silah altına çağrıldı.`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `Seferberlik ilan edildi: +${callUp.toLocaleString('tr-TR')} asker kaynağı (-1 Emir, -${MOBILIZE_COST}A, -4 İstikrar).` };
}

// Kara ordusunu yeni teçhizat kuşağıyla donat (oyuncu): ayrıntılar equipment.ts'de
export function refitLandArmy(state: WorldState): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const chk = canRefit(state, nation);
  if (!chk.ok) return { ok: false, msg: chk.reason ?? 'Donatım yapılamaz.' };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;
  const r = startRefit(state, nation);
  const t = EQUIPMENT_TIERS.find((x) => x.tier === r.target);
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `Ordu ${t?.name ?? 'yeni teçhizat'} ile donatılıyor: ${REFIT_SEASONS} mevsim sürer (-1 Emir, -${r.gold}A).` };
}
