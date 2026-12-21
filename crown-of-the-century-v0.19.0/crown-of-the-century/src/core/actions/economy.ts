import { getBuildingLabel } from '../data/cultureSpheres';
import { BASE_PRICES, BUILDING_BUILD_TURNS, BUILDING_COSTS } from '../data/referenceData';
import { calculateOrdersMax, clamp, isBuildingUnlocked, isGoodUnlocked, recalcAllBudgets, recalcNationBudget, round1, saveWorld, spendOrder } from '../simulation';
import { BUILDING_LABELS, BuildingId, GoodId, TaxPolicy, WorldState } from '../types';

export function constructBuilding(state: WorldState, provinceId: string, buildingId: BuildingId): { ok: boolean; msg: string } {
  const prov = state.provinces[provinceId];
  const nation = state.nations[state.playerNationId];
  if (!prov || prov.ownerId !== nation.id) return { ok: false, msg: 'Bu eyalet size ait değil.' };
  const unlockCheck = isBuildingUnlocked(state, nation, buildingId, prov);
  if (!unlockCheck.ok) return { ok: false, msg: unlockCheck.reason ?? 'Bu yapı henüz kurulamıyor.' };

  const cost = BUILDING_COSTS[buildingId] ?? 120;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };

  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  const totalTurns = BUILDING_BUILD_TURNS[buildingId] ?? 2;
  nation.treasury -= cost;
  if (!Array.isArray(nation.constructionQueue)) nation.constructionQueue = [];
  nation.constructionQueue.push({
    id: `proj_${provinceId}_${buildingId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    provinceId,
    buildingId,
    turnsRemaining: totalTurns,
    totalTurns,
  });

  state.chronicle.unshift({
    id: `qstart_${provinceId}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'ekonomi',
    text: `${prov.name}: ${getBuildingLabel(buildingId, nation.id, BUILDING_LABELS[buildingId], prov)} inşaatı başladı (${totalTurns} mevsim, -${cost}).`,
  });

  saveWorld(state);
  return { ok: true, msg: `${prov.name}: ${getBuildingLabel(buildingId, nation.id, BUILDING_LABELS[buildingId], prov)} başladı (${totalTurns} mevsim, -1 Emir).` };
}

export function cancelConstruction(state: WorldState, projectId: string): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  const queue = nation.constructionQueue ?? [];
  const idx = queue.findIndex((p) => p.id === projectId);
  if (idx === -1) return { ok: false, msg: 'İnşaat kaydı bulunamadı.' };

  const proj = queue[idx];
  const prov = state.provinces[proj.provinceId];
  const refund = BUILDING_COSTS[proj.buildingId] ?? 0;
  nation.treasury += refund;
  if (proj.turnsRemaining === proj.totalTurns) {
    const max = nation.ordersMax ?? calculateOrdersMax(nation).total;
    nation.ordersRemaining = Math.min(max, (nation.ordersRemaining ?? 0) + 1);
  }
  queue.splice(idx, 1);
  nation.constructionQueue = queue;
  saveWorld(state);
  return { ok: true, msg: `${prov?.name ?? 'Eyalet'}: ${BUILDING_LABELS[proj.buildingId]} iptal edildi (+${refund}).` };
}

export function repayDebt(state: WorldState, amount: number): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  if (nation.debt <= 0) return { ok: false, msg: 'Ödenecek devlet borcu yok.' };
  const pay = Math.min(Math.round(amount), Math.floor(nation.treasury), Math.round(nation.debt));
  if (pay <= 0) return { ok: false, msg: 'Borç ödemek için yeterli hazine yok.' };

  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= pay;
  nation.debt -= pay;
  state.chronicle.unshift({
    id: `debt_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'ekonomi',
    text: `${pay} tutarında devlet borcu kapatıldı. Kalan borç: ${Math.round(nation.debt)}.`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${pay} borç ödendi (-1 Emir). Faiz yükü azaldı.` };
}

export function getTradeOrderQuote(state: WorldState, goodId: GoodId, side: 'buy' | 'sell', amount: number): number {
  const price = state.marketPrices[goodId] ?? BASE_PRICES[goodId];
  const mult = side === 'buy' ? 1.06 : 0.94; // 6% spread / brokerage fee
  return Math.max(1, Math.round(price * amount * mult));
}

export function tradeMarketGood(
  state: WorldState,
  goodId: GoodId,
  side: 'buy' | 'sell',
  amount: number
): { ok: boolean; msg: string } {
  const nation = state.nations[state.playerNationId];
  if (!isGoodUnlocked(state, nation, goodId)) {
    return { ok: false, msg: 'Bu mal henüz küresel pazarda açılmadı.' };
  }
  const qty = Math.max(1, Math.round(amount));
  const label = {
    grain: 'Tahıl', wine: 'Şarap', timber: 'Kereste', coal: 'Kömür', iron: 'Demir',
    cotton: 'Pamuk', glass: 'Cam', rubber: 'Kauçuk', oil: 'Petrol', textiles: 'Tekstil',
    steel: 'Çelik', electricity: 'Elektrik', arms: 'Silah', paper: 'Kağıt', luxury: 'Lüks Mal',
  }[goodId];

  const quote = getTradeOrderQuote(state, goodId, side, qty);
  if (side === 'buy') {
    if (nation.treasury < quote) return { ok: false, msg: `Yetersiz hazine (${quote} gerekli).` };
    const ord = spendOrder(nation, 1);
    if (!ord.ok) return ord;
    nation.treasury -= quote;
    nation.goodsStock[goodId] = clamp((nation.goodsStock[goodId] ?? 0) + qty, 0, 999);
    // Small upward demand nudge on market price
    const base = BASE_PRICES[goodId];
    state.marketPrices[goodId] = round1(clamp((state.marketPrices[goodId] ?? base) * (1 + qty * 0.004), base * 0.4, base * 2.5));
    state.chronicle.unshift({
      id: `trd_${Date.now()}`,
      year: state.year,
      season: state.season,
      category: 'ekonomi',
      text: `Pazardan ${qty} birim ${label} satın alındı (-${quote} altın).`,
    });
    recalcAllBudgets(state);
    saveWorld(state);
    return { ok: true, msg: `${qty} ${label} depoya eklendi (-${quote} · -1 Emir).` };
  } else {
    const have = nation.goodsStock[goodId] ?? 0;
    if (have < qty) return { ok: false, msg: `Depoda yeterli ${label} yok (mevcut: ${have}).` };
    const ord = spendOrder(nation, 1);
    if (!ord.ok) return ord;
    nation.goodsStock[goodId] = Math.max(0, have - qty);
    nation.treasury += quote;
    const base = BASE_PRICES[goodId];
    state.marketPrices[goodId] = round1(clamp((state.marketPrices[goodId] ?? base) * (1 - qty * 0.003), base * 0.4, base * 2.5));
    state.chronicle.unshift({
      id: `trd_${Date.now()}`,
      year: state.year,
      season: state.season,
      category: 'ekonomi',
      text: `Stoktan ${qty} birim ${label} satıldı (+${quote} altın).`,
    });
    recalcAllBudgets(state);
    saveWorld(state);
    return { ok: true, msg: `${qty} ${label} satıldı (+${quote} · -1 Emir).` };
  }
}

export function previewTaxSliderDelta(state: WorldState, key: keyof TaxPolicy, stepDelta = 5): number {
  const nation = state.nations[state.playerNationId];
  const curVal = nation.taxPolicy[key];
  const nextVal = clamp(curVal + stepDelta, 5, 95);
  if (nextVal === curVal) return 0;

  const oldNet = nation.lastBudget.net;
  const savedPolicy = { ...nation.taxPolicy };
  const savedBudget = { ...nation.lastBudget };
  const savedProduced = nation.goodsProduced ? { ...nation.goodsProduced } : undefined;
  const savedConsumed = nation.goodsConsumed ? { ...nation.goodsConsumed } : undefined;
  const savedNetGoods = { ...nation.goodsNet };
  const savedChains = nation.productionChains ? { ...nation.productionChains } : undefined;
  const savedInd = nation.industrialScore;
  const savedRes = nation.lastResearchGain;

  nation.taxPolicy[key] = nextVal;
  recalcNationBudget(state, nation);
  const diff = nation.lastBudget.net - oldNet;

  nation.taxPolicy = savedPolicy;
  nation.lastBudget = savedBudget;
  nation.goodsProduced = savedProduced;
  nation.goodsConsumed = savedConsumed;
  nation.goodsNet = savedNetGoods;
  nation.productionChains = savedChains;
  nation.industrialScore = savedInd;
  nation.lastResearchGain = savedRes;
  return diff;
}

export function distributeRelief(state: WorldState, provinceId: string): { ok: boolean; msg: string } {
  const prov = state.provinces[provinceId];
  const nation = state.nations[state.playerNationId];
  if (!prov || prov.ownerId !== nation.id) return { ok: false, msg: 'Bu eyalet size ait değil.' };
  const cost = 50;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };

  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  let unrestSum = 0;
  let total = 0;
  for (const pop of prov.pops) {
    if (pop.popClass === 'peasant' || pop.popClass === 'worker' || pop.popClass === 'artisan' || pop.popClass === 'soldier') {
      pop.standardOfLiving = clamp(round1(pop.standardOfLiving + 1.2), 2, 20);
      pop.radicalism = clamp(pop.radicalism - 12, 2, 95);
      pop.loyalty = clamp(100 - pop.radicalism, 5, 98);
    }
    unrestSum += pop.radicalism * pop.size;
    total += pop.size;
  }
  prov.unrest = total > 0 ? clamp(Math.round(unrestSum / total), 0, 100) : prov.unrest;
  if (prov.unrest < 60) prov.strikeActive = false;

  state.chronicle.unshift({
    id: `relief_${prov.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'toplum',
    text: `${prov.name}: Halk yardımı ve tahıl dağıtımı yapıldı (-${cost}).`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${prov.name}: Yardım dağıtıldı (-1 Emir), huzursuzluk düştü.` };
}

export function runQuarantine(state: WorldState, provinceId: string): { ok: boolean; msg: string } {
  const prov = state.provinces[provinceId];
  const nation = state.nations[state.playerNationId];
  if (!prov || prov.ownerId !== nation.id) return { ok: false, msg: 'Bu eyalet size ait değil.' };
  const cost = 70;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };

  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  prov.healthLevel = clamp(prov.healthLevel + 8, 20, 96);
  const hadEpi = (prov.epidemicTurns ?? 0) > 0;
  if (hadEpi) {
    prov.epidemicTurns = Math.max(0, (prov.epidemicTurns ?? 1) - 2);
    if (prov.epidemicTurns === 0) prov.epidemicName = undefined;
  }
  state.chronicle.unshift({
    id: `quar_${prov.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'toplum',
    text: `${prov.name}: Karantina ve hijyen seferberliği uygulandı (-${cost}).`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return {
    ok: true,
    msg: hadEpi ? `${prov.name}: Karantina salgını bastırdı (+8 Sağlık, -1 Emir).` : `${prov.name}: Hijyen yükseldi (+8 Sağlık, -1 Emir).`,
  };
}

export function suppressStrike(state: WorldState, provinceId: string): { ok: boolean; msg: string } {
  const prov = state.provinces[provinceId];
  const nation = state.nations[state.playerNationId];
  if (!prov || prov.ownerId !== nation.id) return { ok: false, msg: 'Bu eyalet size ait değil.' };
  const cost = 40;
  if (nation.treasury < cost) return { ok: false, msg: `Yetersiz hazine (${cost} gerekli).` };

  const ord = spendOrder(nation, 1);
  if (!ord.ok) return ord;

  nation.treasury -= cost;
  prov.strikeActive = false;
  let unrestSum = 0;
  let total = 0;
  for (const pop of prov.pops) {
    pop.radicalism = clamp(pop.radicalism - 18, 2, 95);
    pop.loyalty = clamp(100 - pop.radicalism, 5, 98);
    unrestSum += pop.radicalism * pop.size;
    total += pop.size;
  }
  prov.unrest = total > 0 ? clamp(Math.round(unrestSum / total), 0, 100) : prov.unrest;
  nation.stability = clamp(nation.stability - 2, 5, 100);

  state.chronicle.unshift({
    id: `sup_${prov.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'toplum',
    text: `${prov.name}: Grev ve ayaklanma güvenlik güçleriyle bastırıldı (-${cost}, -2 İstikrar).`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `${prov.name}: Grev bastırıldı (-1 Emir), üretim normale döndü.` };
}

export function updateTaxPolicy(state: WorldState, patch: Partial<TaxPolicy>, skipSave = false): void {
  const nation = state.nations[state.playerNationId];
  nation.taxPolicy = { ...nation.taxPolicy, ...patch };
  recalcAllBudgets(state);
  if (!skipSave) saveWorld(state);
}

// ---------- Faz 6: Colonialism & Espionage Actions ----------
