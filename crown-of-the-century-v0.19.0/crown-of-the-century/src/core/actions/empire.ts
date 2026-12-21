import { AGENT_CODENAMES, COLONY_EXPEDITION_COST, COLONY_INVEST_COST, COLONY_PACIFY_COST, SPY_OPERATIONS } from '../data/empireEventsData';
import { clamp, effStat, getCabinetCharacter, getNationNavalPower, isAtWar, recalcAllBudgets, saveWorld, spendOrder } from '../simulation';
import { ColonyPolicy, ColonyState, Nation, SpyOperationType, WorldState } from '../types';
import { declareWarWithCasusBelli } from './diplomacy';

export function getSpyOperationBreakdown(
  nation: Nation,
  targetNation: Nation | undefined,
  opType: SpyOperationType
): {
  chance: number;
  exposureRisk: number;
  baseChance: number;
  infilBonus: number;
  dipMod: number;
  budgetMod: number;
  targetDefense: number;
  relationPenalty: number;
  impactNote: string;
} {
  const op = SPY_OPERATIONS.find((o) => o.id === opType);
  if (!op) {
    return {
      chance: 40,
      exposureRisk: 60,
      baseChance: 40,
      infilBonus: 0,
      dipMod: 0,
      budgetMod: 0,
      targetDefense: 0,
      relationPenalty: 0,
      impactNote: '',
    };
  }
  const infil = targetNation ? nation.intelNetwork?.[targetNation.id] ?? 0 : 0;
  const foreign = getCabinetCharacter(nation, 'foreign');
  const dipMod = foreign ? Math.round((effStat(foreign, 'diplomacy') - 5) * 2.5) : 0;
  const budgetMod = Math.round(((nation.spyBudget ?? 25) - 25) * 0.25);
  const targetDefense = targetNation && opType !== 'counter_espionage' ? Math.round((targetNation.spyBudget ?? 25) * 0.22) : 0;
  const infilBonus = Math.round(infil * 0.35);
  const chance = clamp(Math.round(op.baseChance + infilBonus + dipMod + budgetMod - targetDefense), 15, 95);
  const impactMap: Record<SpyOperationType, string> = {
    gather_intel: 'Sızma ağı 2 mevsimde en çok +%12 artar (ağ büyüdükçe daha az); ilgilenilmeyen ağ her mevsim çözülür.',
    sabotage_economy: 'Hedef hazine -110A, istikrar -4.',
    incite_unrest: 'Hedef eyalet huzursuzluğu +8, subay sadakati -5, darbe riski +10.',
    steal_tech: 'Araştırma puanı +38 ve sızma bonusu kazandırır.',
    counter_espionage: 'İçerideki yabancı sızma ağlarını -25 temizler, darbe riski -10.',
    assassinate_rival: 'Kabine üyesini devre dışı bırakır; istikrar -8, subay sadakati -8, darbe +14.',
  };
  return {
    chance,
    exposureRisk: 100 - chance,
    baseChance: op.baseChance,
    infilBonus,
    dipMod,
    budgetMod,
    targetDefense,
    relationPenalty: op.relationPenalty,
    impactNote: impactMap[opType] ?? '',
  };
}

export function getSpyOperationSuccessChance(
  nation: Nation,
  targetNation: Nation | undefined,
  opType: SpyOperationType
): number {
  return getSpyOperationBreakdown(nation, targetNation, opType).chance;
}

export function getColonyContributionPreview(col: ColonyState, ownerNavalPower = 0): {
  treasuryEst: number;
  unrestDrift: number;
  expeditionGain: number;
  policyNote: string;
} {
  const mult = col.policy === 'extract' ? 1.35 : col.policy === 'develop' ? 0.95 : 0.7;
  const levelFactor = 1 + (col.level - 1) * 0.35;
  const unrestPenalty = col.unrest > 65 ? 0.75 : 1;
  const treasuryEst = Math.round(col.tradeValue * mult * levelFactor * unrestPenalty * 0.55);
  const unrestDrift = col.policy === 'extract' ? 2 : col.policy === 'develop' ? -1 : -3;
  const navBonus = Math.min(12, Math.floor(ownerNavalPower / 35));
  const expeditionGain = Math.max(8, Math.round(14 + navBonus - col.nativeResistance * 0.08));
  const policyNote =
    col.policy === 'extract'
      ? 'Yüksek kısa vadeli gelir ve mal akışı; huzursuzluk artar (+2/m).'
      : col.policy === 'develop'
        ? 'Dengeli gelir ve kaynak; huzursuzluk azalır (-1/m).'
        : 'Düşük gelir ama kalıcı barış ve hızlı sakinleşme (-3/m).';
  return { treasuryEst, unrestDrift, expeditionGain, policyNote };
}

export function launchColonyExpedition(state: WorldState, colonyId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const col = state.colonies?.[colonyId];
  if (!col) return { ok: false, msg: 'Sömürge bölgesi bulunamadı.' };
  if (col.ownerId && col.ownerId !== nation.id) return { ok: false, msg: 'Bu bölge başka bir devletin kontrolünde.' };
  if (col.ownerId === nation.id) return { ok: false, msg: 'Bu bölgede zaten seferiniz veya kontrolünüz var.' };
  if (nation.treasury < COLONY_EXPEDITION_COST) {
    return { ok: false, msg: `Yetersiz hazine (${COLONY_EXPEDITION_COST} gerekli).` };
  }
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= COLONY_EXPEDITION_COST;
  col.ownerId = nation.id;
  col.expeditionActive = true;
  col.progress = Math.max(col.progress, 22);
  state.chronicle.unshift({
    id: `col_exp_${col.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'somurge',
    text: `${col.name} bölgesine keşif ve sömürge seferi başlatıldı (-${COLONY_EXPEDITION_COST}).`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${col.name} seferi başladı (-1 Emir).` };
}

export function investColony(state: WorldState, colonyId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const col = state.colonies?.[colonyId];
  if (!col || col.ownerId !== nation.id) return { ok: false, msg: 'Bu sömürge size ait değil.' };
  if (nation.treasury < COLONY_INVEST_COST) {
    return { ok: false, msg: `Yetersiz hazine (${COLONY_INVEST_COST} gerekli).` };
  }
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= COLONY_INVEST_COST;
  if (col.progress < 100) {
    col.progress = clamp(col.progress + 30, 0, 100);
    if (col.progress >= 100) {
      col.expeditionActive = false;
      nation.prestige += 12;
    }
  } else {
    col.level = Math.min(3, col.level + 1);
  }
  col.unrest = clamp(col.unrest - 10, 4, 100);
  state.chronicle.unshift({
    id: `col_inv_${col.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'somurge',
    text: `${col.name} altyapı ve liman yatırımı yapıldı (-${COLONY_INVEST_COST}).`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${col.name}: Yatırım tamamlandı (-1 Emir).` };
}

export function pacifyColony(state: WorldState, colonyId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const col = state.colonies?.[colonyId];
  if (!col || col.ownerId !== nation.id) return { ok: false, msg: 'Bu sömürge size ait değil.' };
  if (nation.treasury < COLONY_PACIFY_COST) {
    return { ok: false, msg: `Yetersiz hazine (${COLONY_PACIFY_COST} gerekli).` };
  }
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= COLONY_PACIFY_COST;
  col.nativeResistance = clamp(col.nativeResistance - 20, 8, 100);
  col.unrest = clamp(col.unrest - 22, 4, 100);
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${col.name}: Direniş ve huzursuzluk bastırıldı (-1 Emir).` };
}

export function setColonyPolicy(state: WorldState, colonyId: string, policy: ColonyPolicy): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const col = state.colonies?.[colonyId];
  if (!col || col.ownerId !== nation.id) return { ok: false, msg: 'Bu sömürge size ait değil.' };
  if (col.policy === policy) return { ok: false, msg: 'Bu yönetim biçimi zaten aktif.' };
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  col.policy = policy;
  recalcAllBudgets(state);
  saveWorld(state);
  const lbl = policy === 'extract' ? 'Sömürü' : policy === 'develop' ? 'Geliştirme' : 'Özerk Yönetim';
  return { ok: true, msg: `${col.name}: Politika "${lbl}" olarak güncellendi (-1 Emir).` };
}

export function contestColonyOnMap(state: WorldState, colonyId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const col = state.colonies?.[colonyId];
  if (!col) return { ok: false, msg: 'Sömürge bölgesi bulunamadı.' };

  // Unowned colony -> normal expedition
  if (!col.ownerId) {
    return launchColonyExpedition(state, colonyId);
  }

  const navalPower = getNationNavalPower(nation);

  // Owned by player & has a rival -> naval escort pushback
  if (col.ownerId === nation.id) {
    if (!col.rivalOwnerId) {
      return { ok: false, msg: `${col.name} bölgesinde aktif bir rakip güç bulunmuyor.` };
    }
    const cost = COLONY_INVEST_COST;
    if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost}A gerekli).` };
    if (navalPower < 15) return { ok: false, msg: 'Donanma eskortu için en az 15 donanma gücü gerekli.' };
    const ord = spendOrder(nation, 1);
    if (!ord.ok) return ord;

    nation.treasury -= cost;
    const rival = state.nations[col.rivalOwnerId];
    const rivalPower = rival ? getNationNavalPower(rival) : 20;
    const push = clamp(Math.round(26 + (navalPower - rivalPower) * 0.12), 16, 48);
    col.rivalProgress = Math.max(0, (col.rivalProgress ?? 0) - push);
    col.crisisTension = Math.max(0, (col.crisisTension ?? 0) - 12);

    let msg = `${col.name} açıklarında donanma eskortu rakip ilerlemesini -%${push} geriletti (-${cost}A).`;
    if (col.rivalProgress <= 0) {
      const rivalName = rival?.shortName ?? 'Rakip';
      col.rivalOwnerId = null;
      col.rivalProgress = 0;
      nation.prestige += 5;
      msg = `${rivalName} donanması ${col.name} sularından uzaklaştırıldı (+5 Prestij).`;
    }
    state.chronicle.unshift({
      id: `col_esc_${col.id}_${Date.now()}`,
      year: state.year,
      season: state.season,
      category: 'somurge',
      text: msg,
    });
    saveWorld(state);
    return { ok: true, msg };
  }

  // Owned by AI -> launch or reinforce rival claim
  if (col.rivalOwnerId && col.rivalOwnerId !== nation.id) {
    return { ok: false, msg: `${col.name} hâlihazırda iki rakip güç arasında çekişme halinde.` };
  }
  if (navalPower < 25) {
    return { ok: false, msg: 'Sömürge yarışına girmek için en az 25 donanma gücü gerekli.' };
  }
  if (nation.treasury < COLONY_EXPEDITION_COST) {
    return { ok: false, msg: `Yetersiz hazine (${COLONY_EXPEDITION_COST}A gerekli).` };
  }
  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= COLONY_EXPEDITION_COST;
  const owner = state.nations[col.ownerId];
  col.rivalOwnerId = nation.id;
  const stepGain = Math.min(36, 22 + Math.floor(navalPower / 45));
  col.rivalProgress = clamp((col.rivalProgress ?? 0) + stepGain, 0, 100);
  col.crisisTension = clamp((col.crisisTension ?? 0) + 28, 0, 100);

  if (owner && nation.relations[owner.id]) {
    nation.relations[owner.id].score = clamp(nation.relations[owner.id].score - 14, -100, 100);
    if (owner.relations[nation.id]) owner.relations[nation.id].score = nation.relations[owner.id].score;
  }

  const msg = `${col.name} bölgesinde ${owner?.shortName ?? 'rakibe'} karşı sömürge yarışı başlatıldı (%${col.rivalProgress}).`;
  state.chronicle.unshift({
    id: `col_rival_${col.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'somurge',
    text: msg,
  });
  saveWorld(state);
  return { ok: true, msg };
}

export function resolveColonialCrisisManual(
  state: WorldState,
  colonyId: string,
  mode: 'concede' | 'war'
): { ok: boolean; msg: string } {
  const player = state.nations[state.playerNationId];
  const col = state.colonies?.[colonyId];
  if (!col || !col.ownerId || !col.rivalOwnerId) {
    return { ok: false, msg: 'Çözümlenecek aktif sömürge krizi yok.' };
  }
  if (col.ownerId !== player.id && col.rivalOwnerId !== player.id) {
    return { ok: false, msg: 'Bu kriz tarafınızla ilgili değil.' };
  }
  const opponentId = col.ownerId === player.id ? col.rivalOwnerId : col.ownerId;
  const opponent = state.nations[opponentId];
  if (!opponent) return { ok: false, msg: 'Rakip devlet bulunamadı.' };

  if (mode === 'concede') {
    if (col.ownerId === player.id) {
      col.ownerId = opponent.id;
      col.progress = Math.max(col.progress, col.rivalProgress ?? 50);
    }
    col.rivalOwnerId = null;
    col.rivalProgress = 0;
    col.crisisTension = 0;
    player.treasury += 140;
    opponent.treasury = Math.max(0, opponent.treasury - 100);
    if (!player.relations[opponent.id]) {
      player.relations[opponent.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
    }
    if (!opponent.relations[player.id]) {
      opponent.relations[player.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
    }
    player.relations[opponent.id].truceUntilYear = state.year + 4;
    opponent.relations[player.id].truceUntilYear = state.year + 4;
    player.relations[opponent.id].score = clamp(player.relations[opponent.id].score + 12, -100, 100);
    opponent.relations[player.id].score = player.relations[opponent.id].score;
    recalcAllBudgets(state);
    saveWorld(state);
    return { ok: true, msg: `${col.name} için diplomatik taviz anlaşması imzalandı (+140A tazminat, 4 yıl ateşkes).` };
  }

  col.crisisTension = 0;
  if (isAtWar(state, player.id, opponent.id)) {
    saveWorld(state);
    return { ok: true, msg: `${opponent.shortName} ile savaş zaten sürüyor; sömürge cephesi kızıştı.` };
  }
  return declareWarWithCasusBelli(state, player.id, opponent.id, 'colonial_rivalry', true);
}

export function launchSpyMission(
  state: WorldState,
  targetNationId: string,
  opType: SpyOperationType
): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const op = SPY_OPERATIONS.find((o) => o.id === opType);
  if (!op) return { ok: false, msg: 'Geçersiz istihbarat operasyonu.' };
  const target = opType === 'counter_espionage' ? nation : state.nations[targetNationId];
  if (!target) return { ok: false, msg: 'Hedef devlet bulunamadı.' };
  if (nation.treasury < op.cost) return { ok: false, msg: `Yetersiz hazine (${op.cost} gerekli).` };
  if ((nation.activeSpyMissions ?? []).some((m) => m.type === opType && m.targetNationId === target.id)) {
    return { ok: false, msg: `${target.shortName} için bu görev zaten sürüyor; aynı anda bir tane yürütülebilir.` };
  }

  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= op.cost;
  if (!Array.isArray(nation.activeSpyMissions)) nation.activeSpyMissions = [];
  const chance = getSpyOperationSuccessChance(nation, target, opType);
  const agentName = AGENT_CODENAMES[Math.floor(Math.random() * AGENT_CODENAMES.length)];
  nation.activeSpyMissions.push({
    id: `m_${opType}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    targetNationId: target.id,
    type: opType,
    turnsRemaining: op.turns,
    totalTurns: op.turns,
    successChance: chance,
    agentName,
  });
  saveWorld(state);
  return { ok: true, msg: `Ajan ${agentName}: ${op.label} görevi başladı (${op.turns} mevsim, %${chance} şans).` };
}

export function updateSpyBudget(state: WorldState, value: number, skipSave = false): void {
  const nation = state.nations[state.playerNationId];
  nation.spyBudget = clamp(Math.round(value), 0, 100);
  recalcAllBudgets(state);
  if (!skipSave) saveWorld(state);
}

// ---------- Faz 5: Navy, Army Recruitment & Interactive Diplomacy ----------
