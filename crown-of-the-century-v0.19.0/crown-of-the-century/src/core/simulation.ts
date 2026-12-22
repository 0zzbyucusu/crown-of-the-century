import { applyEventExtras, postponeCard, tickHistoricalEvents, tickReforms } from './events';
import { ensureObjectives, tickObjectives } from './objectives';
import { defaultTraits, getTraitMods } from './traits';
import { applyForces1790, startingFrigates } from './forces1790';
import { getProvinceTier, defaultNationTier, defaultRegionTier } from './development';
import { TIER_INDUSTRY, TIER_MARKET, TIER_RESEARCH_COST, TIER_TAX, TIER_TEXTILE_MARKET, TIER_UPKEEP, TAX_CALIB_1790 } from './data/history1790';
import { getAvailableEquipmentTier, isTechCombatActive, tickEquipment } from './equipment';
import { getAIReserve } from './ai/fiscal';
import { seedInitialGuarantees } from './ai/guarantees';
import { MOBILIZE_TAX_MULT, tickMobilization } from './mobilization';
import { buildTurnReport, takeReportSnapshot } from './turnReport';
import { tickRecruitment } from './recruitment';
import { getActiveSlot, getLatestSlot, getSettings, migrateLegacySave, readSlotRaw, writeSlotRaw } from './saveSlots';
import { tickFrontsAndMarches } from './fronts';
import { GARRISON_UPKEEP_DIV, getGarrisonTarget, getManpowerMax } from './manpower';
import { autoFillCabinet, ensureFactionStatesmen } from './government';
import {
  BASE_PRICES,
  BUILDING_BUILD_TURNS,
  BUILDING_COSTS,
  BUILDING_INFO,
  CHAIN_EVALUATION_ORDER,
  DECISION_CARDS,
  LAW_CATEGORIES,
  PRODUCTION_CHAINS,
  TECH_ITEMS,
} from './data/referenceData';
import {
  GOVERNMENT_PROFILES,
  GOVERNMENT_RELATION_MATRIX,
  getRulingOptionsForNation,
  getRulingTransitionMeta,
  ILLNESS_LIST,
  LAW_FACTION_REACTIONS,
  pickRandomName,
} from './data/politicsData';
import {
  CULTURAL_IDEAS,
  getLocalizedIdea,
  REQUIRED_IDEAS_FOR_GOV,
} from './data/cultureData';
import {
  AGENT_CODENAMES,
  CHAINED_DECISION_CARDS,
  COLONY_EXPEDITION_COST,
  COLONY_INVEST_COST,
  COLONY_PACIFY_COST,
  INITIAL_COLONIES_1790,
  SPY_OPERATIONS,
} from './data/empireEventsData';
import {
  CASUS_BELLI_DEFS,
  PEACE_TERM_META,
  THREAT_COALITION_JOIN_THRESHOLD,
  THREAT_COALITION_WAR_THRESHOLD,
} from './data/diplomacyData';
import { getRealWorldAtlas } from './data/realGeoAtlas';
import { WORLD_NATIONS_1790, WORLD_PROVINCES_1790 } from './data/world1790Seeds';
import {
  ActiveWar,
  BUILDING_LABELS,
  BuildingId,
  CabinetSlot,
  CasusBelliId,
  Character,
  ColonyPolicy,
  ColonyState,
  DecisionCard,
  DiplomaticProposal,
  GoodId,
  GovernmentType,
  IdeologyId,
  LawCategory,
  MarketAccessBreakdown,
  Nation,
  OrdersBreakdown,
  PopClass,
  PeaceTermSelection,
  ProductionChainReport,
  Province,
  Regiment,
  RulingOption,
  SEASON_LABELS,
  SEASON_ORDER,
  Season,
  ShipClass,
  SpyMission,
  SpyOperationType,
  StrategicArmy,
  TaxPolicy,
  WarJustification,
  WEATHER_LABELS,
  WeatherState,
  WorldState,
} from './types';
import {
  buildCenturyFinaleState,
  checkAndUnlockAchievements,
  computeNationCenturyScore,
  evaluateNationAchievements,
  getNationGlobalRank,
} from './achievements';

import { updateGlobalMarket } from './turn/market';
import { updateNationsSeason } from './turn/nations';
import { tickColonies } from './turn/colonies';
import { tickArmiesAndWars } from './turn/armies';
import { advanceCalendar, installCollateralRuler } from './turn/calendar';
import { computeForeignTrade, updateTradeFill } from './trade';
import { tickWorldAI } from './ai';
import { getIntegrationOutputMult, getOverextensionOrdersMod, tickAnnexation } from './annexation';
import { computeBlockade, getMerchantIncome, getNationFleetUpkeep, migrateNavy, tickNaval } from './naval';



export * from './actions/economy';
export * from './actions/politics';
export * from './actions/empire';
export * from './actions/military';
export * from './actions/diplomacy';

export {
  computeNationCenturyScore,
  evaluateNationAchievements,
  getNationGlobalRank,
};

// Savaş gemisi kuşakları (frigate = 1. kuşak yelkenli hattı harp gemisi) ve nakliye
export const SHIP_COSTS: Record<ShipClass, { gold: number; label: string; power: number; upkeep: number; reqTech?: string }> = {
  frigate: { gold: 95, label: 'Yelkenli Hattı Harp Gemisi', power: 10, upkeep: 4 },
  steam_frigate: { gold: 130, label: 'Buharlı Savaş Gemisi', power: 18, upkeep: 5, reqTech: 'screw_propeller' },
  ironclad: { gold: 185, label: 'Zırhlı', power: 30, upkeep: 9, reqTech: 'steam_ironclad' },
  dreadnought: { gold: 260, label: 'Çelik Taretli Zırhlı', power: 48, upkeep: 12, reqTech: 'dreadnought_steel' },
  transport: { gold: 30, label: 'Nakliye Gemisi', power: 0, upkeep: 1 },
};

// Birlikler dönemin tugay ölçeğinde: piyade 5.000, süvari 2.500, topçu 1.500 (30-40 top), muhafız 4.000
export const REGIMENT_COSTS: Record<Regiment['type'], { gold: number; label: string; maxMp: number }> = {
  infantry: { gold: 90, label: 'Piyade Tugayı', maxMp: 5000 },
  cavalry: { gold: 120, label: 'Süvari Tugayı', maxMp: 2500 },
  artillery: { gold: 150, label: 'Topçu Alayı', maxMp: 1500 },
  guard: { gold: 190, label: 'Muhafız Tugayı', maxMp: 4000 },
};
// Bir sahra ordusunun en yüksek kadrosu (kişi)
export const ARMY_MAX_MEN = 50000;
// Ordu bakımı: her 700 sahra askeri mevsimde 1 altın (askeri bütçe %50de)
export const ARMY_UPKEEP_DIV = 700;
export const NEW_ARMY_COST = 150;
// Bina bakımı: seviye başına mevsimde inşa bedelinin %0,5'i. Okul, üniversite ve hastane eğitim/sağlık bütçesinden ödenir.
export const MILITARY_BUILDINGS: BuildingId[] = ['fortress', 'barracks', 'shipyard'];
const BUDGET_PAID_BUILDINGS: BuildingId[] = ['school', 'university', 'hospital'];
export function getBuildingUpkeep(id: BuildingId): number {
  if (BUDGET_PAID_BUILDINGS.includes(id)) return 0;
  return Math.round((BUILDING_COSTS[id] ?? 100) * 0.005 * 10) / 10;
}
// Bir birliğin mevsimlik bakımı (askerî bütçe ve kışla indirimi dahil)
export function getRegimentUpkeep(nation: Nation, men: number): number {
  const barracksDiscount = 1 - bt(nation, 'barracks', 5) * 0.02;
  const tier = TIER_UPKEEP[nation.devTier ?? 1] ?? 1;
  return (men / ARMY_UPKEEP_DIV) * (nation.taxPolicy.militaryBudget / 50) * barracksDiscount * tier * getTraitMods(nation).armyUpkeepMult;
}
export const getArmyCapacity = (army: { regiments: { maxManpower: number }[] }) =>
  army.regiments.reduce((s, r) => s + r.maxManpower, 0);

// Teknoloji maliyeti: temel maliyet x4; çağının yılından önce araştırılırsa her erken yıl için +%4
// Sınıfların olağan yaşam standardı (1-20). Mal bolluğu/kıtlığı bu dengeden sapma yaratır;
// yüzyıl ilerledikçe olağan düzey en fazla +2 yükselir.
export const SOL_BASELINE: Record<PopClass, number> = {
  peasant: 8,
  worker: 7,
  artisan: 10,
  bourgeois: 15,
  clerk: 12,
  noble: 18,
  clergy: 14,
  soldier: 9,
};
export function getSolBaseline(popClass: PopClass, year: number): number {
  return SOL_BASELINE[popClass] + clamp((year - 1790) / 110, 0, 1) * 2;
}
// Refah vergilenebilir geliri etkiler: olağan düzeyde 1.0; 0.5-1.4 aralığı
export function getSolIncomeFactor(popClass: PopClass, sol: number): number {
  return clamp(sol / SOL_BASELINE[popClass], 0.5, 1.4);
}

export const TECH_ERA_YEAR: Record<number, number> = { 1: 1790, 2: 1815, 3: 1840, 4: 1865 };
export const TECH_COST_MULT = 4;
export function getTechCost(tech: { cost: number; era: number; year?: number }, year: number, nation?: Nation): number {
  // Tarihsel yılından önce araştırılan teknoloji her erken yıl için %4 pahalıdır
  const ahead = Math.max(0, (tech.year ?? TECH_ERA_YEAR[tech.era] ?? 1790) - year);
  // Gelişmişlik düzeyi düştükçe araştırma pahalanır
  const tier = nation ? TIER_RESEARCH_COST[nation.devTier ?? 1] ?? 1 : 1;
  return Math.round(tech.cost * TECH_COST_MULT * (1 + 0.04 * ahead) * tier);
}

export function getNationTechModifiers(nation: Nation) {
  let industryMult = 0;
  let grainMult = 0;
  let marketAccess = 0;
  let bureaucracy = 0;
  let research = 0;
  let combat = 0;
  let naval = 0;
  let interestDelta = 0;
  let autonomyCap = 100;
  let health = 0;
  let garrisonCap = 0;
  for (const tid of nation.unlockedTechs) {
    const t = TECH_ITEMS.find((x) => x.id === tid);
    if (!t?.effects) continue;
    const e = t.effects;
    if (e.industryMult) industryMult += e.industryMult;
    if (e.grainMult) grainMult += e.grainMult;
    if (e.marketAccess) marketAccess += e.marketAccess;
    if (e.bureaucracy) bureaucracy += e.bureaucracy;
    if (e.research) research += e.research;
    if (e.combat && isTechCombatActive(nation, tid)) combat += e.combat;
    if (e.naval) naval += e.naval;
    if (e.interestDelta) interestDelta += e.interestDelta;
    if (e.autonomyCap) autonomyCap = Math.min(autonomyCap, e.autonomyCap);
    if (e.health) health += e.health;
    if (e.garrisonCap) garrisonCap += e.garrisonCap;
  }
  return { industryMult, grainMult, marketAccess, bureaucracy, research, combat, naval, interestDelta, autonomyCap, health, garrisonCap };
}

// Okuryazarlık, nüfus artışı, emir puanı ve asker kaynağı: teknoloji + kültürel fikir toplamı
export function getNationSocialMods(nation: Nation) {
  let literacy = 0;
  let popGrowth = 0;
  let orders = 0;
  let manpower = 0;
  for (const tid of nation.unlockedTechs) {
    const e = TECH_ITEMS.find((x) => x.id === tid)?.effects;
    if (!e) continue;
    literacy += e.literacy ?? 0;
    popGrowth += e.popGrowth ?? 0;
    orders += e.orders ?? 0;
    manpower += e.manpower ?? 0;
  }
  for (const iid of nation.unlockedIdeas ?? []) {
    const e = CULTURAL_IDEAS.find((x) => x.id === iid)?.effects;
    if (!e) continue;
    literacy += e.literacy ?? 0;
    popGrowth += e.popGrowth ?? 0;
    orders += e.orders ?? 0;
  }
  return { literacy, popGrowth, orders: Math.min(3, orders), manpower };
}

export function getNationIdeaModifiers(nation: Nation) {
  let culture = 0;
  let research = 0;
  let bureaucracy = 0;
  let stabilityDrift = 0;
  let unrestMod = 0;
  let militaryLoyalty = 0;
  let combat = 0;
  let taxEffMod = 0;
  let acceptCultureDiscount = 0;
  for (const iid of nation.unlockedIdeas ?? []) {
    const def = CULTURAL_IDEAS.find((x) => x.id === iid);
    if (!def) continue;
    const e = def.effects;
    if (e.culture) culture += e.culture;
    if (e.research) research += e.research;
    if (e.bureaucracy) bureaucracy += e.bureaucracy;
    if (e.stabilityDrift) stabilityDrift += e.stabilityDrift;
    if (e.unrestMod) unrestMod += e.unrestMod;
    if (e.militaryLoyalty) militaryLoyalty += e.militaryLoyalty;
    if (e.combat) combat += e.combat;
    if (e.taxEffMod) taxEffMod += e.taxEffMod;
    if (e.acceptCultureDiscount) acceptCultureDiscount += e.acceptCultureDiscount;
  }
  // Toplum teknolojileri aynı kanallardan etki eder
  for (const tid of nation.unlockedTechs) {
    const t = TECH_ITEMS.find((x) => x.id === tid);
    const e = t?.effects;
    if (!e) continue;
    if (e.culture) culture += e.culture;
    if (e.stabilityDrift) stabilityDrift += e.stabilityDrift;
    if (e.unrestMod) unrestMod += e.unrestMod;
    if (e.militaryLoyalty) militaryLoyalty += e.militaryLoyalty;
    if (e.taxEffMod) taxEffMod += e.taxEffMod;
    if (e.acceptCultureDiscount) acceptCultureDiscount += e.acceptCultureDiscount;
  }
  return {
    culture,
    research,
    bureaucracy,
    stabilityDrift,
    unrestMod,
    militaryLoyalty,
    combat,
    taxEffMod,
    acceptCultureDiscount: Math.min(60, acceptCultureDiscount),
  };
}

// Ülke genelindeki bina seviyeleri (recalcNationBudget her mevsim günceller)
export function computeBuildingTotals(state: WorldState, nationId: string): Partial<Record<BuildingId, number>> {
  const totals: Partial<Record<BuildingId, number>> = {};
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== nationId) continue;
    for (const b of p.buildings) totals[b.id] = (totals[b.id] ?? 0) + b.level;
  }
  return totals;
}

const bt = (nation: Nation, id: BuildingId, cap: number) => Math.min(cap, nation.buildingTotals?.[id] ?? 0);

// Tersane: gemi maliyeti indirimi ve donanma gücü
export function getShipCostMult(nation: Nation): number {
  return 1 - bt(nation, 'shipyard', 3) * 0.08;
}
export function getShipyardPowerMult(nation: Nation): number {
  return 1 + bt(nation, 'shipyard', 5) * 0.04;
}
// Kışla: alay kurma maliyeti ve ordu bakımı
export function getRegimentCostMult(nation: Nation): number {
  return 1 - bt(nation, 'barracks', 4) * 0.05;
}

const steamHulls = (f: NonNullable<Nation['fleet']>) => (f.ships.steam_frigate ?? 0) + (f.ships.ironclad ?? 0) + (f.ships.dreadnought ?? 0);

export function getNationNavalPower(nation: Nation): number {
  const f = nation.fleet;
  if (!f) return 0;
  const raw =
    (f.ships.frigate ?? 0) * SHIP_COSTS.frigate.power +
    (f.ships.steam_frigate ?? 0) * SHIP_COSTS.steam_frigate.power +
    (f.ships.ironclad ?? 0) * SHIP_COSTS.ironclad.power +
    (f.ships.dreadnought ?? 0) * SHIP_COSTS.dreadnought.power +
    (f.ships.transport ?? 0) * 1;
  const navalBonus = getNationTechModifiers(nation).naval;
  let readinessMult = 1;
  if (steamHulls(f) > 0) {
    const coalNet = nation.goodsNet?.coal ?? 0;
    const steelNet = nation.goodsNet?.steel ?? 0;
    if (coalNet < -2 && (nation.goodsStock?.coal ?? 0) <= 0) readinessMult -= 0.12;
    else if (coalNet >= 0 && steelNet >= 0) readinessMult += 0.08;
  }
  return Math.round(raw * (1 + navalBonus / 100) * readinessMult * getShipyardPowerMult(nation));
}

export function getNationCombatNavalPower(nation: Nation): number {
  const f = nation.fleet;
  if (!f) return 0;
  const raw =
    (f.ships.frigate ?? 0) * SHIP_COSTS.frigate.power +
    (f.ships.steam_frigate ?? 0) * SHIP_COSTS.steam_frigate.power +
    (f.ships.ironclad ?? 0) * SHIP_COSTS.ironclad.power +
    (f.ships.dreadnought ?? 0) * SHIP_COSTS.dreadnought.power;
  if (raw <= 0) return 0;
  const navalBonus = getNationTechModifiers(nation).naval;
  let readinessMult = 1;
  if (steamHulls(f) > 0) {
    const coalNet = nation.goodsNet?.coal ?? 0;
    const steelNet = nation.goodsNet?.steel ?? 0;
    if (coalNet < -2 && (nation.goodsStock?.coal ?? 0) <= 0) readinessMult -= 0.12;
    else if (coalNet >= 0 && steelNet >= 0) readinessMult += 0.08;
  }
  return Math.round(raw * (1 + navalBonus / 100) * readinessMult * getShipyardPowerMult(nation));
}

export function canNationReachTarget(
  state: WorldState,
  attackerId: string,
  targetId: string
): { reachable: boolean; viaLand: boolean; viaSea: boolean; reason?: string } {
  const attacker = state.nations[attackerId];
  const target = state.nations[targetId];
  if (!attacker || !target) return { reachable: false, viaLand: false, viaSea: false, reason: 'Geçersiz devlet.' };

  const accessibleToAttacker = Object.values(state.provinces).filter((p) => {
    const holder = p.controllerId || p.ownerId;
    if (holder === attackerId) return true;
    const rel = attacker.relations[holder];
    return !!rel?.alliance || !!rel?.militaryAccess;
  });

  const targetProvs = getNationProvinces(state, targetId);
  const targetIdSet = new Set(targetProvs.map((p) => p.id));

  let viaLand = false;
  for (const ap of accessibleToAttacker) {
    if (ap.neighbors.some((nid) => targetIdSet.has(nid))) {
      viaLand = true;
      break;
    }
  }

  const attackerHasPort = accessibleToAttacker.some((p) => p.hasPort);
  const targetHasPort = targetProvs.some((p) => p.hasPort);
  const attShips = attacker.fleet?.ships;
  const attackerHasFleet = !!attShips && (attShips.transport > 0 || attShips.frigate > 0 || attShips.ironclad > 0);
  const viaSea = attackerHasPort && targetHasPort && attackerHasFleet;

  if (viaLand || viaSea) {
    return { reachable: true, viaLand, viaSea };
  }

  if (!attackerHasPort || !targetHasPort) {
    return {
      reachable: false,
      viaLand: false,
      viaSea: false,
      reason: 'Kara sınırınız veya askeri geçiş izniniz yok; ayrıca hedeflenen devletle deniz erişimi bulunmuyor.',
    };
  }
  return {
    reachable: false,
    viaLand: false,
    viaSea: false,
    reason: 'Kara bağlantınız veya askeri geçiş izniniz yok; deniz çıkarması için tersaneden nakliye veya savaş gemisi inşa etmelisiniz.',
  };
}

export function getBlockadeEffectiveness(state: WorldState, targetNationId: string): {
  active: boolean;
  effectiveness: number; // 0 to 1
  blockaderIds: string[];
  attackerPower: number;
  defenderPower: number;
} {
  // Abluka artık deniz bölgelerine dayanır: düşman limanlarının kıyısında karşı filo olmadan duran filolar
  return computeBlockade(state, targetNationId);
}

export function computeIndustrialScore(state: WorldState, nation: Nation): number {
  const provs = getNationProvinces(state, nation.id);
  let factories = 0;
  let rails = 0;
  let urbanSum = 0;
  for (const p of provs) {
    factories += p.buildings.find((b) => b.id === 'factory')?.level ?? 0;
    rails += p.buildings.find((b) => b.id === 'railway')?.level ?? 0;
    urbanSum += p.urbanizationPct ?? 20;
  }
  const avgUrban = provs.length > 0 ? urbanSum / provs.length : 10;
  const techBonus = nation.unlockedTechs.reduce((s, tid) => {
    const t = TECH_ITEMS.find((x) => x.id === tid);
    return s + (t && t.category === 'sanayi' ? t.era * 12 : t ? t.era * 4 : 0);
  }, 0);
  const steelOut = nation.goodsProduced?.steel ?? 0;
  return Math.round(factories * 18 + rails * 12 + avgUrban * 0.6 + steelOut * 2.5 + techBonus);
}

export function getIndustrialEraLabel(score: number): string {
  if (score >= 220) return 'Çelik ve Elektrik Çağı';
  if (score >= 135) return 'Demir ve Demiryolu Çağı';
  if (score >= 70) return 'Erken Buhar Çağı';
  return 'Tarım ve Manifaktür Çağı';
}

export const ALL_DECISION_CARDS: DecisionCard[] = [...DECISION_CARDS, ...CHAINED_DECISION_CARDS];

export const BASE_ORDERS = 10;

export function getActiveRulingOption(nation: Nation): RulingOption {
  const opts = getRulingOptionsForNation(nation);
  return opts.find((o) => o.id === nation.rulingOptionId) ?? opts[0];
}

export function getCabinetCharacter(nation: Nation, slot: CabinetSlot): Character | undefined {
  const cid = nation.cabinet?.[slot];
  if (!cid) return undefined;
  return nation.characters.find((c) => c.id === cid && c.alive && !c.exiled);
}

export function getLivingDynastyHeirs(nation: Nation): Character[] {
  const ruler = nation.characters.find((c) => c.alive && c.role === 'ruler');
  return nation.characters.filter(
    (c) => c.alive && !c.exiled && c.isDynasty && c.id !== ruler?.id
  );
}

export function getCharacterBonusSummary(c: Character): { positives: string[]; negatives: string[] } {
  const positives: string[] = [];
  const negatives: string[] = [];
  if (c.admin >= 8) positives.push('+1 Emir / Bürokrasi');
  else if (c.admin <= 3) negatives.push('-1 Emir / Zayıf yönetim');
  if (c.stewardship >= 8) positives.push('+%5 Vergi verimi');
  else if (c.stewardship <= 3) negatives.push('-%4 Vergi verimi');
  if (c.diplomacy >= 8) positives.push('+Prestij & diplomasi');
  else if (c.diplomacy <= 3) negatives.push('-Diplomasi etkisi');
  if (c.martial >= 8) positives.push('+Muharebe gücü');
  if (c.loyalty < 42) negatives.push('Komplo riski');
  if ((c.sickTurns ?? 0) > 0) negatives.push(`${c.illnessName ?? 'Hasta'} (-2 yetenek)`);
  return { positives, negatives };
}

export function effStat(c: Character | undefined, key: 'admin' | 'stewardship' | 'diplomacy' | 'martial'): number {
  if (!c) return 0;
  const penalty = (c.sickTurns ?? 0) > 0 ? 2 : 0;
  return Math.max(1, c[key] - penalty);
}

export const VOLUNTARY_REGIME_CHANGE_LIMIT = 1;

export function getMilitaryLoyalty(nation: Nation): number {
  const officers = nation.characters.filter(
    (c) => c.alive && !c.exiled && (c.role === 'general' || c.role === 'admiral')
  );
  const baseLoyalty =
    officers.length > 0
      ? officers.reduce((s, c) => s + c.loyalty, 0) / officers.length
      : 55 + (nation.stability - 50) * 0.3;
  const budgetMod = (nation.taxPolicy.militaryBudget - 45) * 0.25;
  const armsSupplyMod = (nation.goodsNet.arms ?? 0) >= 0 ? 4 : -8;
  const stabMod = (nation.stability - 50) * 0.22;
  const ideaMod = getNationIdeaModifiers(nation).militaryLoyalty;
  const transShock = nation.pendingRegimeTransition ? -10 : 0;
  return clamp(Math.round(baseLoyalty + budgetMod + armsSupplyMod + stabMod + ideaMod + transShock), 5, 100);
}

export function getNationPoliticalModifiers(nation: Nation) {
  const opt = getActiveRulingOption(nation);
  const gov = GOVERNMENT_PROFILES[nation.government] ?? GOVERNMENT_PROFILES.absolute_monarchy;
  const ideaMods = getNationIdeaModifiers(nation);
  const ruler = nation.characters.find((c) => c.alive && c.role === 'ruler');
  const chancellor = getCabinetCharacter(nation, 'chancellor');
  const treasurer = getCabinetCharacter(nation, 'treasurer');
  const interior = getCabinetCharacter(nation, 'interior');
  const foreign = getCabinetCharacter(nation, 'foreign');

  const rulerAdmin = effStat(ruler, 'admin');
  const chanAdmin = effStat(chancellor, 'admin');
  const intAdmin = effStat(interior, 'admin');
  const trStew = effStat(treasurer, 'stewardship');
  const forDip = effStat(foreign, 'diplomacy');

  const rulerOrderBonus = ruler ? (rulerAdmin >= 8 ? 1 : rulerAdmin <= 3 ? -1 : 0) : -1;
  const cabOrderBonus = (chanAdmin >= 8 ? 1 : 0) + (intAdmin >= 8 ? 1 : 0);
  const legOrderBonus = nation.legitimacy >= 80 ? 1 : nation.legitimacy < 35 ? -1 : 0;
  const transOrderPenalty = nation.pendingRegimeTransition ? -1 : 0;

  const ordersMod =
    opt.ordersMod + gov.ordersMod + rulerOrderBonus + cabOrderBonus + legOrderBonus + transOrderPenalty + getNationSocialMods(nation).orders;
  const taxEffMod =
    opt.taxEffMod + gov.taxEffMod + ideaMods.taxEffMod + bt(nation, 'bank', 4) * 2 + (treasurer ? Math.round((trStew - 5) * 1.8) : -4);
  const burTargetMod =
    (interior ? (intAdmin - 5) * 2.5 : -5) +
    ((nation.centralization ?? 50) - 50) * 0.16 +
    ideaMods.bureaucracy * 0.5;
  const stabilityDriftMod =
    getTraitMods(nation).stabilityDrift +
    opt.stabilityMod * 0.22 +
    gov.stabilityDrift +
    ideaMods.stabilityDrift +
    bt(nation, 'opera_house', 3) * 0.12 +
    (chancellor ? (chanAdmin - 5) * 0.15 : -0.3) +
    (nation.pendingRegimeTransition ? -0.6 : 0);
  const researchMod = opt.researchMod + gov.researchMod;
  const unrestMod =
    opt.unrestMod +
    gov.unrestMod +
    ideaMods.unrestMod +
    ((nation.centralization ?? 50) - 50) * 0.015 +
    (nation.pendingRegimeTransition ? 1.1 : 0);
  const prestigeDrift = foreign ? Math.round((forDip - 5) * 0.4) : 0;
  const armyMoraleMod = gov.armyMoraleMod;

  return {
    ordersMod,
    taxEffMod,
    burTargetMod,
    stabilityDriftMod,
    researchMod,
    unrestMod,
    prestigeDrift,
    armyMoraleMod,
    governmentProfile: gov,
    rulingOption: opt,
  };
}

export function computeElectionSupport(nation: Nation): number {
  let govClout = 0;
  let weighted = 0;
  for (const f of nation.factions) {
    if (f.inGovernment) {
      govClout += f.clout;
      weighted += f.clout * f.approval;
    }
  }
  const avgGovApp = govClout > 0 ? weighted / govClout : 30;
  return clamp(Math.round(govClout * 0.55 + avgGovApp * 0.38 + (nation.stability - 50) * 0.2), 5, 96);
}

export function computeCoupRiskTarget(nation: Nation): number {
  const gov = GOVERNMENT_PROFILES[nation.government] ?? GOVERNMENT_PROFILES.absolute_monarchy;
  let oppDanger = 0;
  for (const f of nation.factions) {
    if (!f.inGovernment && f.approval < 38) {
      oppDanger += f.clout * ((38 - f.approval) / 38) * 1.1;
    }
  }
  let plotters = 0;
  for (const c of nation.characters) {
    if (c.alive && !c.exiled && c.role !== 'ruler' && c.loyalty < 42) {
      plotters += 12 + (c.plotProgress ?? 0) * 0.35;
    }
  }
  const milLoyalty = getMilitaryLoyalty(nation);
  const milRisk = Math.max(0, 52 - milLoyalty) * 0.85;
  const stabRisk = Math.max(0, 52 - nation.stability) * 1.25;
  const legRisk = Math.max(0, 48 - nation.legitimacy) * 0.9;
  const transRisk = nation.pendingRegimeTransition ? 14 : 0;
  const raw = (stabRisk + legRisk + oppDanger + plotters + milRisk + transRisk - 10) * gov.coupSensitivity;
  return clamp(Math.round(raw), 0, 100);
}

export function getDiplomacyShiftForTransition(
  state: WorldState,
  nation: Nation,
  targetGov: GovernmentType
): {
  perNation: Record<string, number>;
  avgMonarchy: number;
  avgEmpire: number;
  avgRepublic: number;
  summary: string;
} {
  const row = GOVERNMENT_RELATION_MATRIX[targetGov] ?? GOVERNMENT_RELATION_MATRIX.absolute_monarchy;
  const sameGov = nation.government === targetGov;
  const perNation: Record<string, number> = {};
  const buckets = { monarchy: [] as number[], empire: [] as number[], republic: [] as number[] };

  for (const other of Object.values(state.nations)) {
    if (other.id === nation.id) continue;
    const base = sameGov ? Math.round(row[other.government] * 0.25) : row[other.government];
    perNation[other.id] = base;
    if (other.government === 'republic') buckets.republic.push(base);
    else if (other.government === 'empire') buckets.empire.push(base);
    else buckets.monarchy.push(base);
  }
  const avg = (arr: number[]) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);
  const avgMonarchy = avg(buckets.monarchy);
  const avgEmpire = avg(buckets.empire);
  const avgRepublic = avg(buckets.republic);
  const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const summary = `Monarşiler ${fmt(avgMonarchy)} · İmparatorluklar ${fmt(avgEmpire)} · Cumhuriyetler ${fmt(avgRepublic)}`;
  return { perNation, avgMonarchy, avgEmpire, avgRepublic, summary };
}

export interface TransitionRequirementCheck {
  label: string;
  current: string;
  required: string;
  met: boolean;
}

export interface RulingTransitionEvaluation {
  opt: RulingOption;
  active: boolean;
  allowed: boolean;
  voluntaryUsed: number;
  voluntaryLimit: number;
  hasPending: boolean;
  turns: number;
  treasuryCost: number;
  emirCost: number;
  requirements: TransitionRequirementCheck[];
  effectsPreview: {
    factionGain: string;
    factionLoss: string;
    unrestDelta: number;
    militaryLoyaltyDelta: number;
    stabilityDelta: number;
    diplomacySummary: string;
  };
}

export function evaluateRulingTransition(
  state: WorldState,
  nation: Nation,
  optionId: string
): RulingTransitionEvaluation | null {
  const opts = getRulingOptionsForNation(nation);
  const opt = opts.find((o) => o.id === optionId);
  if (!opt) return null;

  const active = getActiveRulingOption(nation).id === opt.id;
  const voluntaryUsed = nation.voluntaryRegimeChangesUsed ?? 0;
  const hasPending = Boolean(nation.pendingRegimeTransition);
  const meta = getRulingTransitionMeta(opt, nation.government);
  const milLoyalty = getMilitaryLoyalty(nation);
  const favoredFaction = nation.factions.find((f) => f.id === opt.favoredIdeology);
  const ordersRem = nation.ordersRemaining ?? nation.ordersMax ?? 10;

  const requirements: TransitionRequirementCheck[] = [
    {
      label: 'Gönüllü Değişim Hakkı',
      current: `${VOLUNTARY_REGIME_CHANGE_LIMIT - voluntaryUsed}/${VOLUNTARY_REGIME_CHANGE_LIMIT}`,
      required: 'En az 1 hak',
      met: voluntaryUsed < VOLUNTARY_REGIME_CHANGE_LIMIT,
    },
    {
      label: 'Aktif Geçiş Süreci',
      current: hasPending ? 'Sürüyor' : 'Yok',
      required: 'Olmamalı',
      met: !hasPending,
    },
    {
      label: 'Tarihsel Dönem',
      current: `${state.year}`,
      required: `${meta.minYear}+`,
      met: state.year >= meta.minYear,
    },
    {
      label: 'İlgili Grup Gücü',
      current: favoredFaction ? `%${favoredFaction.clout}` : 'Yok',
      required: `%${meta.minFavoredClout}+`,
      met: favoredFaction ? favoredFaction.clout >= meta.minFavoredClout : true,
    },
    {
      label: 'İlgili Grup Memnuniyeti',
      current: favoredFaction ? `%${favoredFaction.approval}` : 'Yok',
      required: `%${meta.minFavoredApproval}+`,
      met: favoredFaction ? favoredFaction.approval >= meta.minFavoredApproval : true,
    },
    {
      label: 'Devlet İstikrarı',
      current: `%${nation.stability}`,
      required: `%${meta.minStability}+`,
      met: nation.stability >= meta.minStability,
    },
    {
      label: 'Ordu Sadakati',
      current: `%${milLoyalty}`,
      required: `%${meta.minMilitaryLoyalty}+`,
      met: milLoyalty >= meta.minMilitaryLoyalty,
    },
    {
      label: 'Hazine ve Emir',
      current: `${nation.treasury}A · ${ordersRem} Emir`,
      required: `${meta.treasuryCost}A · ${meta.emirCost} Emir`,
      met: nation.treasury >= meta.treasuryCost && ordersRem >= meta.emirCost,
    },
  ];

  // Mandatory sociological/cultural idea prerequisites for Meşrutiyet & Cumhuriyet
  const reqIdeas = REQUIRED_IDEAS_FOR_GOV[opt.preferredGovernment] ?? [];
  const unlockedIdeas = nation.unlockedIdeas ?? [];
  for (const ideaId of reqIdeas) {
    const def = CULTURAL_IDEAS.find((x) => x.id === ideaId);
    if (!def) continue;
    const loc = getLocalizedIdea(def, nation.id);
    const met = unlockedIdeas.includes(ideaId);
    requirements.push({
      label: `Kültürel Fikir`,
      current: met ? loc.name : 'Açılmadı',
      required: loc.name,
      met,
    });
  }

  const allowed = !active && requirements.every((r) => r.met);
  const dip = getDiplomacyShiftForTransition(state, nation, opt.preferredGovernment);
  const radical = meta.turns === 4;
  const rivalFactions = nation.factions
    .filter((f) => f.id !== opt.favoredIdeology)
    .sort((a, b) => b.clout - a.clout)
    .slice(0, 1)
    .map((f) => f.name.split(' ')[0]);

  return {
    opt,
    active,
    allowed,
    voluntaryUsed,
    voluntaryLimit: VOLUNTARY_REGIME_CHANGE_LIMIT,
    hasPending,
    turns: meta.turns,
    treasuryCost: meta.treasuryCost,
    emirCost: meta.emirCost,
    requirements,
    effectsPreview: {
      factionGain: favoredFaction ? `${favoredFaction.name.split(' ')[0]} (+%14 mem., +%6 güç)` : 'Destekçiler güçlenir',
      factionLoss: rivalFactions.length ? `${rivalFactions[0]} (-%${radical ? 18 : 10} mem.)` : 'Muhalifler tepkili',
      unrestDelta: radical ? 10 : meta.turns === 3 ? 6 : 3,
      militaryLoyaltyDelta: radical ? -12 : meta.turns === 3 ? -7 : -3,
      stabilityDelta: radical ? -8 : meta.turns === 3 ? -5 : -3,
      diplomacySummary: dip.summary,
    },
  };
}

export function applyRulingTransitionOutcome(
  state: WorldState,
  nation: Nation,
  opt: RulingOption,
  source: 'voluntary' | 'event'
): string {
  const prevGov = nation.government;
  const sameGov = prevGov === opt.preferredGovernment;
  const radical =
    (prevGov === 'republic' && opt.preferredGovernment !== 'republic') ||
    (prevGov !== 'republic' && opt.preferredGovernment === 'republic');
  const dip = getDiplomacyShiftForTransition(state, nation, opt.preferredGovernment);

  nation.rulingOptionId = opt.id;
  nation.government = opt.preferredGovernment;
  nation.dynastyName = opt.name;

  if (opt.kind === 'dynasty' && opt.preferredGovernment !== 'republic') {
    if (getLivingDynastyHeirs(nation).length === 0) {
      const ruler = nation.characters.find((c) => c.alive && c.role === 'ruler');
      if (ruler) ruler.isDynasty = true;
    }
  } else if (opt.preferredGovernment === 'republic') {
    nation.nextElectionYear = state.year + 4;
  }

  // Faction ripple
  let cloutSum = 0;
  for (const f of nation.factions) {
    if (f.id === opt.favoredIdeology) {
      f.approval = clamp(f.approval + 14, 4, 98);
      f.clout = Math.min(75, f.clout + 6);
      f.inGovernment = true;
    } else {
      const penalty = radical ? 18 : sameGov ? 7 : 11;
      f.approval = clamp(f.approval - penalty, 4, 98);
      if (radical && (f.id === 'royalist' || f.id === 'clerical') && opt.preferredGovernment === 'republic') {
        f.inGovernment = false;
      }
    }
    cloutSum += f.clout;
  }
  if (cloutSum > 0) {
    for (const f of nation.factions) f.clout = Math.max(4, Math.round((f.clout / cloutSum) * 100));
  }

  // Popular unrest ripple
  const unrestHit = radical ? 10 : sameGov ? 3 : 6;
  for (const p of getNationProvinces(state, nation.id)) {
    p.unrest = clamp(p.unrest + unrestHit, 0, 100);
  }

  // Military loyalty & officer loyalty shock
  const offPenalty = radical ? 12 : sameGov ? 3 : 7;
  for (const c of nation.characters) {
    if (!c.alive || c.exiled || c.role === 'ruler') continue;
    if (c.ideology === opt.favoredIdeology) c.loyalty = clamp(c.loyalty + 6, 5, 100);
    else if (c.role === 'general' || c.role === 'admiral') c.loyalty = clamp(c.loyalty - offPenalty, 5, 100);
    else c.loyalty = clamp(c.loyalty - Math.round(offPenalty * 0.6), 5, 100);
  }

  // Stability & legitimacy impact
  const stabHit = radical ? 8 : sameGov ? 3 : 5;
  nation.stability = clamp(nation.stability - stabHit, 5, 100);
  nation.legitimacy = clamp(nation.legitimacy + opt.legitimacyMod, 10, 100);

  // Foreign diplomacy ripple (computed from prevGov above)
  let brokenAlliances = 0;
  for (const [otherId, delta] of Object.entries(dip.perNation)) {
    const rel = nation.relations[otherId];
    const other = state.nations[otherId];
    if (!rel || !other) continue;
    rel.score = clamp(rel.score + delta, -100, 100);
    if (other.relations[nation.id]) {
      other.relations[nation.id].score = clamp(other.relations[nation.id].score + delta, -100, 100);
    }
    if (rel.alliance && rel.score < -15) {
      rel.alliance = false;
      if (other.relations[nation.id]) other.relations[nation.id].alliance = false;
      brokenAlliances += 1;
    }
  }

  nation.pendingRegimeTransition = null;
  nation.militaryLoyalty = getMilitaryLoyalty(nation);
  nation.electionSupportPct = computeElectionSupport(nation);
  nation.ordersMax = calculateOrdersMax(nation).total;

  const govLabel = GOVERNMENT_PROFILES[opt.preferredGovernment]?.label ?? opt.preferredGovernment;
  const allianceNote = brokenAlliances > 0 ? ` (${brokenAlliances} ittifak bozuldu)` : '';
  const sourceNote = source === 'event' ? ' [Tarihi Olay]' : '';
  const summaryText = `Rejim ve iktidar değişimi tamamlandı${sourceNote}: ${opt.name} (${govLabel}). Huzursuzluk +${unrestHit}, ordu sadakati ${nation.militaryLoyalty}%, diplomasi: ${dip.summary}${allianceNote}.`;

  state.chronicle.unshift({
    id: `rul_done_${opt.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text: summaryText,
  });
  return summaryText;
}

export function calculateOrdersMax(nation: Nation): OrdersBreakdown {
  const base = BASE_ORDERS;
  const bureaucracyMod =
    nation.bureaucracyEfficiency >= 85
      ? 2
      : nation.bureaucracyEfficiency >= 72
        ? 1
        : nation.bureaucracyEfficiency < 35
          ? -2
          : nation.bureaucracyEfficiency < 45
            ? -1
            : 0;
  const stabilityMod =
    nation.stability >= 82
      ? 1
      : nation.stability < 30
        ? -2
        : nation.stability < 45
          ? -1
          : 0;
  const politicsMod = getNationPoliticalModifiers(nation).ordersMod;
  const overextensionMod = getOverextensionOrdersMod(nation);
  const total = clamp(base + bureaucracyMod + stabilityMod + politicsMod + overextensionMod, 6, 15);
  return { total, base, bureaucracyMod, stabilityMod, politicsMod, overextensionMod };
}

export function spendOrder(nation: Nation, cost = 1): { ok: boolean; msg: string } {
  const max = nation.ordersMax ?? calculateOrdersMax(nation).total;
  if (typeof nation.ordersRemaining !== 'number') nation.ordersRemaining = max;
  if (nation.ordersRemaining < cost) {
    return { ok: false, msg: `Bu mevsim için yeterli Emir puanı kalmadı (${nation.ordersRemaining}/${max}).` };
  }
  nation.ordersRemaining -= cost;
  return { ok: true, msg: '' };
}


export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function zeroGoods(): Record<GoodId, number> {
  return {
    grain: 0,
    wine: 0,
    timber: 0,
    coal: 0,
    iron: 0,
    cotton: 0,
    glass: 0,
    rubber: 0,
    oil: 0,
    textiles: 0,
    steel: 0,
    electricity: 0,
    arms: 0,
    paper: 0,
    luxury: 0,
  };
}

const GLASS_HUB_PROVINCES = ['bohemia', 'venetia', 'lyon', 'london', 'izmir', 'rhineland', 'newyork'];
const RUBBER_DISCOVERY_PROVINCES: Record<string, number> = {
  brazil_bahia: 10,
  brazil_rio: 6,
  kongo: 11,
  batavia: 9,
  hue: 8,
  bangkok: 6,
  ava: 6,
  bengal: 5,
};
const RUBBER_DISCOVERY_COLONIES: Record<string, number> = {
  congo_basin: 8,
  malaya: 10,
  indochina: 7,
  burma_coast: 5,
};
const OIL_DISCOVERY_PROVINCES: Record<string, number> = {
  caucasus: 14,
  astrakhan: 10,
  iraq: 14,
  isfahan: 12,
  wallachia: 9,
  ohio: 11,
  batavia: 9,
  mexico: 10,
  bogota: 8,
  riyadh: 10,
};
const OIL_DISCOVERY_COLONIES: Record<string, number> = {
  alaska: 8,
  burma_coast: 7,
};

export function isGoodUnlocked(state: WorldState, nation: Nation | undefined, goodId: GoodId): boolean {
  const def = PRODUCTION_CHAINS[goodId];
  if (!def.availableFromYear && !def.unlockTechId) return true;
  if (def.availableFromYear && state.year >= def.availableFromYear) return true;
  if (def.unlockTechId && nation?.unlockedTechs.includes(def.unlockTechId)) return true;
  if (goodId === 'rubber' && state.discoveredEras?.rubber) return true;
  if (goodId === 'oil' && state.discoveredEras?.oil) return true;
  if (goodId === 'electricity' && state.discoveredEras?.electricity) return true;
  return false;
}

export function isBuildingUnlocked(
  state: WorldState,
  nation: Nation,
  buildingId: BuildingId,
  province?: Province
): { ok: boolean; reason?: string } {
  const info = BUILDING_INFO[buildingId];
  if (info.requiresPort && province && !province.hasPort) {
    return { ok: false, reason: 'Liman yalnızca kıyı eyaletlerinde kurulur.' };
  }
  const timeOrTechOk =
    (!info.unlockYear && !info.unlockTechId) ||
    (info.unlockYear !== undefined && state.year >= info.unlockYear) ||
    (info.unlockTechId !== undefined && nation.unlockedTechs.includes(info.unlockTechId));
  if (!timeOrTechOk) {
    return { ok: false, reason: info.unlockHint ?? 'Henüz kilitli.' };
  }
  if (info.requiresResource && province && !(province.resources[info.requiresResource] && (province.resources[info.requiresResource] ?? 0) > 0)) {
    const resName: Partial<Record<GoodId, string>> = { oil: 'petrol yatağı', rubber: 'kauçuk yatağı', cotton: 'pamuk tarımı', wine: 'bağ ya da bahçe tarımı' };
    return { ok: false, reason: `Bu eyalette ${resName[info.requiresResource] ?? 'gerekli kaynak'} yok.` };
  }
  if (info.requiresRiver && province && !province.hasRiver) {
    return { ok: false, reason: 'Kanal yalnızca nehirli eyaletlerde kurulur.' };
  }
  if (info.maxLevel !== undefined && province) {
    const lvl = province.buildings.find((b) => b.id === buildingId)?.level ?? 0;
    const queued = (nation.constructionQueue ?? []).filter((q) => q.provinceId === province.id && q.buildingId === buildingId).length;
    if (lvl + queued >= info.maxLevel) return { ok: false, reason: `Bu eyalette en çok ${info.maxLevel} seviye kurulabilir.` };
  }
  return { ok: true };
}

export function applyEraResourceDiscoveries(state: WorldState): void {
  if (!state.discoveredEras) state.discoveredEras = {};

  // Always ensure historical glass production hubs exist (retroactive save compatible)
  if (!state.discoveredEras.glass_seed) {
    for (const pid of GLASS_HUB_PROVINCES) {
      const p = state.provinces[pid];
      if (p && !p.resources.glass) p.resources.glass = pid === 'bohemia' || pid === 'venetia' ? 8 : 5;
    }
    state.discoveredEras.glass_seed = true;
  }

  // Kauçuk ve petrol yatakları: dünya çapında yılla açılır; teknolojiyi açan ülke kendi eyalet ve
  // sömürgelerindeki yatakları daha erken keşfeder (teknoloji yalnızca kendi ülkesine erken erişim verir)
  const revealDeposits = (
    good: 'rubber' | 'oil',
    provMap: Record<string, number>,
    colMap: Record<string, number>,
    techId: string,
    worldYear: number
  ) => {
    const worldOpen = state.year >= worldYear;
    const ownerHasTech = (ownerId: string | null | undefined) =>
      !!ownerId && !!state.nations[ownerId]?.unlockedTechs.includes(techId);
    for (const [pid, amt] of Object.entries(provMap)) {
      const p = state.provinces[pid];
      if (p && !p.resources[good] && (worldOpen || ownerHasTech(p.ownerId))) p.resources[good] = amt;
    }
    if (state.colonies) {
      for (const [cid, amt] of Object.entries(colMap)) {
        const c = state.colonies[cid];
        if (c && !c.resources[good] && (worldOpen || ownerHasTech(c.ownerId))) c.resources[good] = amt;
      }
    }
  };
  revealDeposits('rubber', RUBBER_DISCOVERY_PROVINCES, RUBBER_DISCOVERY_COLONIES, 'rubber_vulcanization', 1840);
  revealDeposits('oil', OIL_DISCOVERY_PROVINCES, OIL_DISCOVERY_COLONIES, 'oil_drilling', 1859);

  if (!state.discoveredEras.rubber && state.year >= 1840) {
    state.discoveredEras.rubber = true;
    state.chronicle.unshift({
      id: `disc_rubber_${state.year}`,
      year: state.year,
      season: state.season,
      category: 'ekonomi',
      text: `${state.year}: Kauçuk çağı başladı! Tropik eyaletler ve sömürgelerde kauçuk yatakları ve Kauçuk İşletmesi açıldı.`,
    });
  }

  if (!state.discoveredEras.oil && state.year >= 1859) {
    state.discoveredEras.oil = true;
    state.chronicle.unshift({
      id: `disc_oil_${state.year}`,
      year: state.year,
      season: state.season,
      category: 'ekonomi',
      text: `${state.year}: Petrol keşifleri başladı! Kafkasya, Hazar, Irak, İran, Eflak ve Amerika'da petrol sahaları ve Petrol Rafinerisi açıldı.`,
    });
  }

  if (!state.discoveredEras.electricity && state.year >= 1880) {
    state.discoveredEras.electricity = true;
    state.chronicle.unshift({
      id: `disc_elec_${state.year}`,
      year: state.year,
      season: state.season,
      category: 'ekonomi',
      text: `${state.year}: Elektrik çağı başladı! Artık Elektrik Santrali kurarak kömür ve petrolden ulusal enerji üretebilirsiniz.`,
    });
  }
}

export function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function createInitialPriceHistory(prices: Record<GoodId, number> = BASE_PRICES): Record<GoodId, number[]> {
  const hist = {} as Record<GoodId, number[]>;
  for (const gid of Object.keys(BASE_PRICES) as GoodId[]) {
    const p = prices[gid] ?? BASE_PRICES[gid];
    hist[gid] = [p];
  }
  return hist;
}

export function getSeasonHarvestFactor(season: Season): number {
  switch (season) {
    case 'kis':
      return 0.65;
    case 'ilkbahar':
      return 0.92;
    case 'yaz':
      return 1.28;
    case 'sonbahar':
      return 1.38;
  }
}

export function getEffectiveHarvestFactor(state: Pick<WorldState, 'season' | 'weatherMultiplier'>): number {
  return getSeasonHarvestFactor(state.season) * (state.weatherMultiplier ?? 1);
}

export function calculateMarketAccess(state: WorldState, province: Province): MarketAccessBreakdown {
  if (province.isCapital) {
    return {
      total: 100,
      base: 100,
      river: province.hasRiver ? 14 : 0,
      port: province.hasPort ? 14 : 0,
      road: (province.buildings.find((b) => b.id === 'road')?.level ?? 0) * 12,
      railway: (province.buildings.find((b) => b.id === 'railway')?.level ?? 0) * 22,
      distancePenalty: 0,
      terrainPenalty: 0,
      autonomyPenalty: 0,
    };
  }

  const owner = state.nations[province.ownerId];
  const capital = owner ? state.provinces[owner.capitalProvinceId] : undefined;
  const roadLevel = province.buildings.find((b) => b.id === 'road')?.level ?? 0;
  const railLevel = province.buildings.find((b) => b.id === 'railway')?.level ?? 0;
  const portLevel = province.buildings.find((b) => b.id === 'port')?.level ?? 0;

  const base = 48;
  const river = province.hasRiver ? 14 : 0;
  const port = province.hasPort ? 14 + portLevel * 8 : 0;
  const road = roadLevel * 12 + (province.buildings.find((b) => b.id === 'canal')?.level ?? 0) * 10 +
    (province.buildings.find((b) => b.id === 'telegraph_office')?.level ?? 0) * 6;
  const railway = railLevel * 22;

  let distancePenalty = 0;
  if (capital) {
    const dist = Math.hypot(province.cx - capital.cx, province.cy - capital.cy);
    const rawDist = Math.min(28, Math.round(dist * 0.22));
    distancePenalty = province.hasPort ? Math.round(rawDist * 0.5) : rawDist;
  }

  const terrainPenalty =
    province.terrain === 'mountain'
      ? 14
      : province.terrain === 'forest'
        ? 8
        : province.terrain === 'hills'
          ? 5
          : 0;

  const autonomyPenalty = Math.round(province.autonomy * 0.14 + Math.max(0, province.unrest - 30) * 0.15);
  const techMa = owner ? getNationTechModifiers(owner).marketAccess : 0;

  const total = clamp(base + river + port + road + railway + techMa - distancePenalty - terrainPenalty - autonomyPenalty, 25, 100);
  return {
    total,
    base,
    river,
    port,
    road,
    railway,
    distancePenalty,
    terrainPenalty,
    autonomyPenalty,
  };
}

export function computeUrbanizationPct(province: Province): number {
  let total = 0;
  let urban = 0;
  for (const pop of province.pops) {
    total += pop.size;
    if (
      pop.popClass === 'worker' ||
      pop.popClass === 'artisan' ||
      pop.popClass === 'bourgeois' ||
      pop.popClass === 'clerk'
    ) {
      urban += pop.size;
    }
  }
  return total > 0 ? clamp(Math.round((urban / total) * 100), 5, 95) : 10;
}

export interface ResearchBreakdownItem {
  label: string;
  value: number;
  note: string;
}

export function getResearchGainBreakdown(state: WorldState, nation: Nation): {
  total: number;
  items: ResearchBreakdownItem[];
} {
  const provs = getNationProvinces(state, nation.id);
  const avgLit = getNationAvgLiteracy(state, nation.id);
  const uniCount = provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'university')?.level ?? 0), 0);
  const pressCount = provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'printing_press')?.level ?? 0), 0);
  const litBonus = avgLit * 0.14;
  const eduBudgetBonus = nation.taxPolicy.educationBudget / 12;
  const uniBonus = uniCount * 2.2;
  const paperBonus = (nation.goodsNet.paper ?? 0) >= 0 ? 1.5 + pressCount * 0.8 : -0.5;
  const glassBonus = (nation.goodsNet.glass ?? 0) >= 0 ? 1.0 : 0;
  const elecBonus = isGoodUnlocked(state, nation, 'electricity') && (nation.goodsProduced?.electricity ?? 0) > 0 ? 1.5 : 0;
  const techResBonus = getNationTechModifiers(nation).research;
  const ideaResBonus = getNationIdeaModifiers(nation).research;
  const pressLawBonus = nation.laws.press === 'free_press' ? 2.5 : nation.laws.press === 'licensed_press' ? 1 : -1;
  const polResearch = getNationPoliticalModifiers(nation).researchMod;
  const museumCount = Math.min(4, provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'museum_library')?.level ?? 0), 0));
  const engCount = Math.min(3, provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'engineering_school')?.level ?? 0), 0));
  const learnedBonus = museumCount * 1 + engCount * 1.5;

  const items: ResearchBreakdownItem[] = [
    { label: 'Devlet Tabanı', value: 4, note: 'Temel idari bilgi birikimi' },
    { label: 'Okuryazarlık', value: round1(litBonus), note: `Ort. %${avgLit} × 0,14` },
    { label: 'Eğitim Bütçesi', value: round1(eduBudgetBonus), note: `Bütçe %${nation.taxPolicy.educationBudget} / 12` },
    { label: 'Üniversiteler', value: round1(uniBonus), note: `${uniCount} seviye × 2,2` },
    { label: 'Kağıt & Matbaa', value: round1(paperBonus), note: (nation.goodsNet.paper ?? 0) >= 0 ? `Kağıt fazlası + ${pressCount} matbaa` : 'Kağıt açığı cezası' },
    { label: 'Cam (Optik & Lab)', value: round1(glassBonus), note: glassBonus > 0 ? 'Cam dengesi yeterli' : 'Cam açığı var' },
    { label: 'Elektrik Şebekesi', value: round1(elecBonus), note: isGoodUnlocked(state, nation, 'electricity') ? (elecBonus > 0 ? 'Santral üretimi aktif' : 'Elektrik üretimi yok') : '1880+ veya teknolojiyle açılır' },
    { label: 'Basın Yasası', value: round1(pressLawBonus), note: nation.laws.press === 'free_press' ? 'Özgür basın' : nation.laws.press === 'licensed_press' ? 'Ruhsatlı basın' : 'Saray sansürü' },
    { label: 'Müze ve Mühendishaneler', value: round1(learnedBonus), note: `${museumCount} müze × 1 · ${engCount} mühendishane × 1,5` },
    { label: 'Teknolojiler', value: round1(techResBonus), note: 'Açılan bilim teknolojileri' },
    { label: 'Kültürel Fikirler', value: round1(ideaResBonus), note: 'Sosyolojik ve eğitim reformları' },
    {
      label: 'Yönetim ve Hanedan',
      value: round1(polResearch),
      note: `${GOVERNMENT_PROFILES[nation.government]?.shortLabel ?? nation.government} · ${getActiveRulingOption(nation).name}`,
    },
  ];
  const traitMult = getTraitMods(nation).researchMult;
  const base = items.reduce((s, it) => s + it.value, 0);
  if (traitMult !== 1) items.push({ label: 'Ulusal özellikler', value: round1(base * (traitMult - 1)), note: `×${traitMult.toFixed(2).replace('.', ',')}` });
  const raw = items.reduce((s, it) => s + it.value, 0);
  return { total: Math.max(2, Math.round(raw)), items };
}

export function getResearchGainForecast(state: WorldState, nation: Nation): number {
  return getResearchGainBreakdown(state, nation).total;
}

export function getCultureGainBreakdown(state: WorldState, nation: Nation): {
  total: number;
  items: ResearchBreakdownItem[];
} {
  const provs = getNationProvinces(state, nation.id);
  const avgLit = getNationAvgLiteracy(state, nation.id);
  const schoolCount = provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'school')?.level ?? 0), 0);
  const uniCount = provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'university')?.level ?? 0), 0);
  const pressCount = provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'printing_press')?.level ?? 0), 0);
  const litBonus = avgLit * 0.1;
  const eduBonus = nation.taxPolicy.educationBudget / 16;
  const instBonus = schoolCount * 0.6 + uniCount * 1.4 + pressCount * 1.2;
  const paperGlassBonus = ((nation.goodsNet.paper ?? 0) >= 0 ? 1.5 : -0.5) + ((nation.goodsNet.glass ?? 0) >= 0 ? 0.8 : 0);
  const pressLawBonus = nation.laws.press === 'free_press' ? 3 : nation.laws.press === 'licensed_press' ? 1 : -1.5;
  const govBonus =
    nation.government === 'republic' ? 2.5 : nation.government === 'constitutional_monarchy' ? 1.5 : nation.government === 'empire' ? 0.5 : 0;
  const ideaBonus = getNationIdeaModifiers(nation).culture;
  const worshipCount = provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'place_of_worship')?.level ?? 0), 0);
  const stageCount = Math.min(3, provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'opera_house')?.level ?? 0), 0));
  const museumCnt = Math.min(4, provs.reduce((s, p) => s + (p.buildings.find((b) => b.id === 'museum_library')?.level ?? 0), 0));
  const heritageBonus = worshipCount * 0.5 + stageCount * 1 + museumCnt * 1;

  const items: ResearchBreakdownItem[] = [
    { label: 'Toplumsal Taban', value: 3, note: 'Temel kültürel birikim' },
    { label: 'Okuryazarlık', value: round1(litBonus), note: `Ort. %${avgLit} × 0,10` },
    { label: 'Eğitim Bütçesi', value: round1(eduBonus), note: `Bütçe %${nation.taxPolicy.educationBudget} / 16` },
    { label: 'Okul, Üni & Matbaa', value: round1(instBonus), note: `${schoolCount} okul · ${uniCount} üni · ${pressCount} matbaa` },
    { label: 'Kağıt ve Cam', value: round1(paperGlassBonus), note: 'Basın, kitap ve akademik üretim' },
    { label: 'Basın Yasası', value: round1(pressLawBonus), note: nation.laws.press === 'free_press' ? 'Özgür basın' : nation.laws.press === 'licensed_press' ? 'Ruhsatlı basın' : 'Saray sansürü' },
    { label: 'Yönetim Biçimi', value: round1(govBonus), note: GOVERNMENT_PROFILES[nation.government]?.label ?? nation.government },
    { label: 'İbadethane, Sahne ve Müze', value: round1(heritageBonus), note: `${worshipCount} ibadethane · ${stageCount} sahne · ${museumCnt} müze` },
    { label: 'Kültürel Fikirler ve Teknoloji', value: round1(ideaBonus), note: 'Açılan fikir ve toplum teknolojilerinden' },
  ];
  const raw = items.reduce((s, it) => s + it.value, 0);
  return { total: Math.max(2, Math.round(raw)), items };
}

export function getCultureGainForecast(state: WorldState, nation: Nation): number {
  return getCultureGainBreakdown(state, nation).total;
}

export const CURRENT_SCHEMA_VERSION = 2;

export function ensureEconomyDefaults(state: WorldState): void {
  // Sürüm 2 öncesi kayıtlar (ve yeni kurulan dünya) için tek seferlik onarımlar
  const legacySchema = (state.schemaVersion ?? 1) < 2;
  if (!state.weather) state.weather = 'normal';
  if (typeof state.weatherMultiplier !== 'number' || Number.isNaN(state.weatherMultiplier)) {
    state.weatherMultiplier = 1;
  }
  for (const gid of Object.keys(BASE_PRICES) as GoodId[]) {
    if (typeof state.marketPrices[gid] !== 'number' || Number.isNaN(state.marketPrices[gid])) {
      state.marketPrices[gid] = BASE_PRICES[gid];
    }
  }
  if (!state.priceHistory) {
    state.priceHistory = createInitialPriceHistory(state.marketPrices);
  } else {
    for (const gid of Object.keys(BASE_PRICES) as GoodId[]) {
      if (!Array.isArray(state.priceHistory[gid]) || state.priceHistory[gid].length === 0) {
        state.priceHistory[gid] = [state.marketPrices[gid] ?? BASE_PRICES[gid]];
      }
    }
  }
  for (const n of Object.values(state.nations)) {
    for (const gid of Object.keys(BASE_PRICES) as GoodId[]) {
      if (typeof n.goodsStock[gid] !== 'number' || Number.isNaN(n.goodsStock[gid])) n.goodsStock[gid] = gid === 'glass' ? 6 : 0;
      if (typeof n.goodsNet[gid] !== 'number' || Number.isNaN(n.goodsNet[gid])) n.goodsNet[gid] = 0;
    }
  }
  applyEraResourceDiscoveries(state);
  // Phase 2 & 3 society, orders & political defaults
  for (const n of Object.values(state.nations)) {
    if (!n.acceptedCultures || n.acceptedCultures.length === 0) {
      const cap = state.provinces[n.capitalProvinceId];
      const primary = cap?.cultureMix?.[0]?.name;
      n.acceptedCultures = primary ? [primary] : [];
    }
    if (!n.rulingOptionId) {
      const opts = getRulingOptionsForNation(n);
      n.rulingOptionId = opts[0]?.id;
    }
    if (typeof n.centralization !== 'number') n.centralization = 50;
    if (!n.cabinet) {
      ensureFactionStatesmen(state, n);
      autoFillCabinet(state, n, true);
    }
    // Asker kaynağı ve garnizonlar (eski kayıtlar ve yeni dünya)
    if (!n.buildingTotals) n.buildingTotals = computeBuildingTotals(state, n.id);
    if (typeof n.manpowerMax !== 'number') n.manpowerMax = getManpowerMax(state, n);
    if (typeof n.manpower !== 'number') n.manpower = Math.round(n.manpowerMax * 0.7);
    for (const c of n.characters) {
      if (typeof c.isDynasty !== 'boolean') {
        c.isDynasty = c.role === 'ruler' || c.role === 'heir';
      }
      if (n.id === 'fra' && c.id === 'c_louis' && typeof c.married !== 'boolean') {
        c.married = true;
        c.spouseName = 'Marie Antoinette';
      }
      if (typeof c.plotProgress !== 'number') c.plotProgress = 0;
      // Monarşilerde yetişkin hükümdar evli başlar (aksi halde hiç veliaht doğamaz)
      if (legacySchema && n.government !== 'republic' && c.role === 'ruler' && c.alive && c.age >= 18 && typeof c.married !== 'boolean') {
        c.married = true;
      }
    }
    // Eski kayıt onarımı: kişilik değerleri 0-1 ölçeğindeyse 0-100'e çevir
    const pers = n.personality;
    if (legacySchema && pers && pers.aggression <= 1 && pers.reform <= 1 && pers.mercantile <= 1) {
      pers.aggression = Math.round(pers.aggression * 100);
      pers.reform = Math.round(pers.reform * 100);
      pers.mercantile = Math.round(pers.mercantile * 100);
    }
    // Eski kayıt onarımı: tekrarlanan teknolojileri temizle, zaten açık teknolojiyi araştırmayı bırak
    n.unlockedTechs = Array.from(new Set(n.unlockedTechs));
    // Eski kayıtlarda artık var olmayan ya da açılmış teknoloji/fikir hedefini sıfırla
    if (n.activeTechId && (n.unlockedTechs.includes(n.activeTechId) || !TECH_ITEMS.some((t) => t.id === n.activeTechId))) {
      n.activeTechId = null;
    }
    if (n.activeIdeaId && ((n.unlockedIdeas ?? []).includes(n.activeIdeaId) || !CULTURAL_IDEAS.some((i) => i.id === n.activeIdeaId))) {
      n.activeIdeaId = null;
    }
    // Eski kayıt onarımı: hükümdarsız kalmış yapay zekâ monarşileri
    if (n.id !== state.playerNationId && n.government !== 'republic' && !n.characters.some((c) => c.alive && c.role === 'ruler')) {
      installCollateralRuler(n, state.year);
    }
    if (typeof n.nextElectionYear !== 'number') n.nextElectionYear = state.year + 4;
    if (typeof n.devTier !== 'number') n.devTier = defaultNationTier(n.id);
    if (!Array.isArray(n.traits)) n.traits = defaultTraits(n.id);
    if (n.reform === undefined) n.reform = null;
    if (typeof n.taxCalib !== 'number') n.taxCalib = TAX_CALIB_1790[n.id] ?? 1;
    n.electionSupportPct = computeElectionSupport(n);
    if (typeof n.voluntaryRegimeChangesUsed !== 'number') n.voluntaryRegimeChangesUsed = 0;
    if (typeof n.historicalRegimeChanges !== 'number') n.historicalRegimeChanges = 0;
    if (n.pendingRegimeTransition === undefined) n.pendingRegimeTransition = null;
    if (!Array.isArray(n.unlockedIdeas)) {
      if (n.government === 'republic') n.unlockedIdeas = ['civic_charter', 'popular_sovereignty'];
      else if (n.government === 'constitutional_monarchy') n.unlockedIdeas = ['civic_charter'];
      else n.unlockedIdeas = [];
    }
    if (typeof n.culturePoints !== 'number' || Number.isNaN(n.culturePoints)) n.culturePoints = 0;
    if (n.activeIdeaId === undefined) {
      const nextIdea = CULTURAL_IDEAS.find(
        (idDef) =>
          !(n.unlockedIdeas ?? []).includes(idDef.id) &&
          idDef.prereqs.every((pr) => (n.unlockedIdeas ?? []).includes(pr))
      );
      n.activeIdeaId = nextIdea?.id ?? null;
    }
    n.militaryLoyalty = getMilitaryLoyalty(n);
    if (typeof n.coupRisk !== 'number') n.coupRisk = Math.round(computeCoupRiskTarget(n) * 0.5);

    const maxOrders = calculateOrdersMax(n).total;
    n.ordersMax = maxOrders;
    if (typeof n.ordersRemaining !== 'number' || Number.isNaN(n.ordersRemaining)) {
      n.ordersRemaining = maxOrders;
    } else {
      n.ordersRemaining = clamp(n.ordersRemaining, 0, maxOrders);
    }
    if (!Array.isArray(n.constructionQueue)) {
      n.constructionQueue = [];
    }
    if (!n.intelNetwork || typeof n.intelNetwork !== 'object') {
      n.intelNetwork = {};
    }
    if (typeof n.spyBudget !== 'number' || Number.isNaN(n.spyBudget)) {
      n.spyBudget = 25;
    }
    if (!Array.isArray(n.activeSpyMissions)) {
      n.activeSpyMissions = [];
    }
    if (!n.decisionHistory || typeof n.decisionHistory !== 'object') {
      n.decisionHistory = {};
    }
    if (typeof n.threat !== 'number' || Number.isNaN(n.threat)) n.threat = 0;
    if (n.coalitionAgainstId === undefined) n.coalitionAgainstId = null;
    if (!Array.isArray(n.warJustifications)) n.warJustifications = [];
    if (!n.fleet) {
      // 1790 hat gemisi sayılarına göre (her oyun gemisi ≈ 8 hat gemisi)
      const startFrigates = startingFrigates(n.id);
      n.fleet = {
        id: `flt_${n.id}`,
        name: `${n.shortName} Donanması`,
        ownerId: n.id,
        ships: {
          frigate: startFrigates,
          steam_frigate: 0,
          ironclad: 0,
          dreadnought: 0,
          // Nakliye 500 asker taşır: büyük güçler bir tugaydan biraz fazlasını taşıyabilir
          transport: n.id === 'gbr' ? 24 : n.id === 'fra' || n.id === 'esp' ? 16 : n.id === 'ned' || n.id === 'ott' || n.id === 'rus' || n.id === 'usa' ? 10 : 4,
        },
        morale: 82,
        blockadeTargetId: null,
      };
    }
  }
  if (!state.colonies || Object.keys(state.colonies).length === 0) {
    const colMap: Record<string, ColonyState> = {};
    for (const c of INITIAL_COLONIES_1790) {
      colMap[c.id] = structuredClone(c);
    }
    state.colonies = colMap;
  }
  // Varsayılanlar yeni oyunda da kayıttan yüklemede de aynı kurulur (kayıt→yükleme farkı olmasın)
  for (const col of Object.values(state.colonies)) {
    if (col.rivalOwnerId === undefined) col.rivalOwnerId = null;
    if (typeof col.rivalProgress !== 'number') col.rivalProgress = 0;
    if (typeof col.crisisTension !== 'number') col.crisisTension = 0;
    if (col.blockadedById === undefined) col.blockadedById = null;
  }
  if (!Array.isArray(state.incomingProposals)) state.incomingProposals = [];
  for (const w of state.wars) {
    if (!Array.isArray(w.attackerAllies)) w.attackerAllies = [];
    if (!Array.isArray(w.defenderAllies)) w.defenderAllies = [];
    if (typeof w.attackerExhaustion !== 'number') w.attackerExhaustion = 0;
    if (typeof w.defenderExhaustion !== 'number') w.defenderExhaustion = 0;
  }
  const atlas = getRealWorldAtlas();
  const seedNationMap = new Map(WORLD_NATIONS_1790.map((n) => [n.id, n]));
  const seedProvMap = new Map(WORLD_PROVINCES_1790.map((p) => [p.id, p]));
  for (const n of Object.values(state.nations)) {
    if (!n.unlockedAchievements) n.unlockedAchievements = {};
    const seedN = seedNationMap.get(n.id);
    if (seedN) {
      n.name = seedN.name;
      n.shortName = seedN.shortName;
    }
    for (const rel of Object.values(n.relations)) {
      if (rel.alliance && rel.militaryAccess === undefined) {
        rel.militaryAccess = true;
      }
    }
  }
  // Birlikleri tugay ölçeğine taşı (yeni dünya ve v0.10.4 öncesi kayıtlar, tek sefer)
  if (!state.armyScaleV2) {
    for (const a of Object.values(state.armies)) {
      for (const r of a.regiments) {
        const size = REGIMENT_COSTS[r.type]?.maxMp;
        if (!size || r.maxManpower >= size) continue;
        const ratio = r.maxManpower > 0 ? Math.min(1, r.manpower / r.maxManpower) : 1;
        r.maxManpower = size;
        r.manpower = Math.round(size * ratio);
        r.name = r.type === 'artillery' ? r.name.replace(/Bataryası$/, 'Alayı') : r.name.replace(/Alayı$/, 'Tugayı');
      }
    }
    state.armyScaleV2 = true;
  }
  // Yeni oyunda başlangıç sahra orduları 1790 hedeflerine gelir
  applyForces1790(state);
  for (const p of Object.values(state.provinces)) {
    if (!p.controllerId) p.controllerId = p.ownerId;
    if (typeof p.regionTier !== 'number') p.regionTier = defaultRegionTier(p.id, p.isCoreOf?.[0] ?? p.ownerId);
    if (typeof p.garrison !== 'number') p.garrison = p.controllerId === p.ownerId ? getGarrisonTarget(p) : 0;
    if (typeof p.urbanizationPct !== 'number') p.urbanizationPct = computeUrbanizationPct(p);
    if (typeof p.migrationNet !== 'number') p.migrationNet = 0;
    if (typeof p.epidemicTurns !== 'number') p.epidemicTurns = 0;
    if (typeof p.strikeActive !== 'boolean') p.strikeActive = p.unrest >= 60;
    const seedP = seedProvMap.get(p.id);
    if (seedP) {
      p.name = seedP.name;
      p.capitalName = seedP.capitalName;
    }
    const geoPath = atlas.provincePaths[p.id];
    const geoNeighbors = atlas.provinceNeighbors[p.id];
    // Eyalet şekli kayda yazılmaz (harita her açılışta üretir; kayıt küçülür)
    if (geoPath !== undefined) p.path = '';
    const kc = atlas.kazaPaths?.[p.id]?.length;
    if (typeof kc === 'number' && kc > 0) p.kazaCount = kc;
    else if (typeof p.kazaCount !== 'number') p.kazaCount = 3;
    if (typeof p.kazasLost !== 'number') p.kazasLost = 0;
    // Bütünleşme: eski kayıtlarda asli toprak tam, sonradan alınmış toprak yarı bütünleşmiş sayılır
    if (typeof p.integration !== 'number') p.integration = p.isCoreOf.includes(p.ownerId) ? 100 : 50;
    if (p.revolt === undefined) p.revolt = null;
    if (geoNeighbors) p.neighbors = [...geoNeighbors];
  }
  // Donanma: eski tek parça donanma deniz bölgelerindeki filolara dağıtılır
  migrateNavy(state);
  // Teçhizat kuşağı: eski kayıtlarda bonus kaybolmasın diye açık olan en yeni kuşakla başlar
  for (const n of Object.values(state.nations)) if (!n.equipment) n.equipment = { tier: getAvailableEquipmentTier(n) };
  // Büyük güçlerin başlangıç garantileri (eski kayıtlarda da bir kez kurulur)
  seedInitialGuarantees(state);

  if (state.activeBattle) {
    const bat = state.activeBattle as unknown as Record<string, unknown>;
    const validBattle =
      Array.isArray(bat.attackerRegiments) &&
      Array.isArray(bat.defenderRegiments) &&
      Array.isArray(bat.attackerModifiers) &&
      Array.isArray(bat.defenderModifiers) &&
      typeof bat.phase === 'string';
    if (!validBattle) {
      state.activeBattle = null;
    }
  }
  if (state.gameOver === undefined) state.gameOver = null;
  // Cepheler: eski tek-muharebe kaydı bırakılır, kopuk cephe bağları temizlenir
  if (!Array.isArray(state.fronts)) state.fronts = [];
  state.activeBattle = null;
  const frontIds = new Set(state.fronts.map((f) => f.id));
  for (const a of Object.values(state.armies)) {
    if (a.frontId && !frontIds.has(a.frontId)) a.frontId = null;
    if (a.march && (!Array.isArray(a.march.path) || a.march.path.length === 0)) a.march = null;
  }
  state.schemaVersion = CURRENT_SCHEMA_VERSION;
  // Dünya pazarı dolum oranları yoksa (yeni dünya / eski kayıt) bir ön hesapla başlat
  if (!state.tradeFill) {
    recalcAllBudgets(state);
    updateTradeFill(state);
  }
  recalcAllBudgets(state);
  // Hedefler yoksa (yeni oyun ya da eski kayıt) ilk üç hedefi ver
  if (!state.objectives) ensureObjectives(state);
}

export function getNationProvinces(state: WorldState, nationId: string): Province[] {
  return Object.values(state.provinces).filter((p) => p.ownerId === nationId);
}

export function getNationPopulation(state: WorldState, nationId: string): number {
  let sum = 0;
  for (const p of getNationProvinces(state, nationId)) {
    for (const pop of p.pops) sum += pop.size;
  }
  return sum; // in thousands
}

export function getNationAvgLiteracy(state: WorldState, nationId: string): number {
  let num = 0;
  let den = 0;
  for (const p of getNationProvinces(state, nationId)) {
    for (const pop of p.pops) {
      num += pop.literacy * pop.size;
      den += pop.size;
    }
  }
  return den > 0 ? Math.round((num / den) * 10) / 10 : 0;
}

export function getNationAvgSOL(state: WorldState, nationId: string): number {
  let num = 0;
  let den = 0;
  for (const p of getNationProvinces(state, nationId)) {
    for (const pop of p.pops) {
      num += pop.standardOfLiving * pop.size;
      den += pop.size;
    }
  }
  return den > 0 ? Math.round((num / den) * 10) / 10 : 0;
}

export function getNationTotalArmyManpower(state: WorldState, nationId: string): number {
  let sum = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId !== nationId) continue;
    for (const r of a.regiments) sum += r.manpower;
  }
  return sum;
}

export function getNationActiveWar(
  state: WorldState,
  a: string,
  b: string
): { war: ActiveWar; sideA: 'attacker' | 'defender'; sideB: 'attacker' | 'defender' } | null {
  for (const w of state.wars) {
    const aAtt = w.attackerId === a || !!w.attackerAllies?.includes(a);
    const aDef = w.defenderId === a || !!w.defenderAllies?.includes(a);
    const bAtt = w.attackerId === b || !!w.attackerAllies?.includes(b);
    const bDef = w.defenderId === b || !!w.defenderAllies?.includes(b);
    if (aAtt && bDef) return { war: w, sideA: 'attacker', sideB: 'defender' };
    if (aDef && bAtt) return { war: w, sideA: 'defender', sideB: 'attacker' };
  }
  return null;
}

export function getAllWarsForNation(state: WorldState, nationId: string): ActiveWar[] {
  return state.wars.filter(
    (w) =>
      w.attackerId === nationId ||
      w.defenderId === nationId ||
      w.attackerAllies?.includes(nationId) ||
      w.defenderAllies?.includes(nationId)
  );
}

export function isAtWar(state: WorldState, a: string, b: string): boolean {
  return getNationActiveWar(state, a, b) !== null;
}

export function getLawOption(nation: Nation, cat: LawCategory['id']) {
  const def = LAW_CATEGORIES.find((l) => l.id === cat);
  return def?.options.find((o) => o.id === nation.laws[cat]);
}

/** Eyaletin sahibine ne kadar üretim ve vergi verdiği: işgalde çok az, kırsal kazaları düşmandaysa kısmen. */
export function getProvinceHoldMult(p: Province): number {
  if (p.controllerId && p.controllerId !== p.ownerId) return 0.3;
  const integ = getIntegrationOutputMult(p);
  const lost = Math.max(0, p.kazasLost ?? 0);
  if (lost === 0) return integ;
  const total = Math.max(2, p.kazaCount ?? 3);
  return integ * (1 - 0.7 * Math.min(1, lost / total));
}

export function recalcNationBudget(state: WorldState, nation: Nation): void {
  const provs = getNationProvinces(state, nation.id);
  nation.buildingTotals = computeBuildingTotals(state, nation.id);
  // Kimya tesisi (gübre) ve mühendislik okulları ülke çapında katkı sağlar
  const chemGrain = bt(nation, 'chemical_plant', 4) * 0.05;
  const buildingIndustry = bt(nation, 'chemical_plant', 4) * 0.02 + bt(nation, 'engineering_school', 3) * 0.01;
  const harvest = getEffectiveHarvestFactor(state);
  const taxLaw = getLawOption(nation, 'tax_code');
  const tradeLaw = getLawOption(nation, 'trade_law');
  const eduLaw = getLawOption(nation, 'education');
  const churchLaw = getLawOption(nation, 'church');

  const potential = zeroGoods();
  const produced = zeroGoods();
  const consumed = zeroGoods();
  const goodsNet = zeroGoods();
  const productionChains: Partial<Record<GoodId, ProductionChainReport>> = {};

  let landBase = 0;
  let consBase = 0;
  let incBase = 0;
  let portCount = 0;
  let schoolCount = 0;
  let hospitalCount = 0;
  let factoryCount = 0;
  let railCount = 0;

  // Step 1: Market access, raw/potential production, POP & infrastructure bases
  for (const p of provs) {
    const ma = calculateMarketAccess(state, p);
    p.marketAccess = ma;
    p.urbanizationPct = computeUrbanizationPct(p);
    const accessMult = (0.55 + (ma.total / 100) * 0.45) * getProvinceHoldMult(p); // poor access throttles goods reaching market
    const autonomyFactor = 1 - p.autonomy / 180;
    const unrestPenalty = p.strikeActive || p.unrest >= 60 ? 0.68 : p.unrest > 45 ? 0.85 : 1;
    const epidemicMult = (p.epidemicTurns ?? 0) > 0 ? 0.84 : 1;
    const techMods = getNationTechModifiers(nation);
    // Gelişmişlik düzeyi: vergi, piyasa payı ve atölye–fabrika verimliliği (vasıflı emek, örgütlenme)
    const devTier = getProvinceTier(state, p);
    const mkt = TIER_MARKET[devTier] ?? 1;
    const prodMult =
      (TIER_INDUSTRY[devTier] ?? 1) *
      (0.85 + p.infrastructure / 220) *
      (eduLaw?.industryMult ?? 1) *
      (tradeLaw?.industryMult ?? 1) *
      (1 + techMods.industryMult + buildingIndustry) *
      accessMult *
      unrestPenalty *
      epidemicMult;

    // Base resource outputs scaled by season+weather+tech for agricultural goods
    for (const [gid, amt] of Object.entries(p.resources)) {
      const id = gid as GoodId;
      const isAgri = PRODUCTION_CHAINS[id].isAgricultural;
      const agriMult = isAgri ? harvest * (1 + techMods.grainMult + chemGrain) : 1;
      potential[id] += (amt ?? 0) * agriMult * accessMult;
    }

    // Building potential outputs
    const elecBoost = (nation.goodsProduced?.electricity ?? 0) > 0 && (nation.goodsNet.electricity ?? 0) >= 0 ? 1.15 : 1;
    const indMult = prodMult * elecBoost;
    for (const b of p.buildings) {
      if (b.id === 'farm_estate') potential.grain += 4.0 * b.level * harvest * (1 + techMods.grainMult + chemGrain) * accessMult;
      if (b.id === 'cotton_plantation' && (p.resources.cotton ?? 0) > 0) potential.cotton += 3.8 * b.level * harvest * accessMult;
      if (b.id === 'vineyard' && (p.resources.wine ?? 0) > 0) potential.wine += 3.4 * b.level * harvest * accessMult;
      if (b.id === 'arsenal') potential.arms += 2.6 * b.level * indMult;
      if (b.id === 'sawmill') potential.timber += 5.0 * b.level * accessMult;
      if (b.id === 'mine') {
        potential.coal += 4.5 * b.level * accessMult;
        potential.iron += 3.5 * b.level * accessMult;
      }
      if (b.id === 'glassworks') potential.glass += 2.6 * b.level * indMult;
      if (b.id === 'workshop') {
        potential.textiles += 3.2 * b.level * prodMult;
        potential.arms += 0.8 * b.level * prodMult;
      }
      if (b.id === 'steel_mill') {
        factoryCount += b.level;
        potential.steel += 6.0 * b.level * indMult;
      }
      if (b.id === 'rubber_works' && (p.resources.rubber ?? 0) > 0) {
        potential.rubber += 4.2 * b.level * accessMult;
      }
      if (b.id === 'oil_rig' && (p.resources.oil ?? 0) > 0) {
        potential.oil += 5.2 * b.level * accessMult;
      }
      if (b.id === 'power_plant') {
        potential.electricity += 5.5 * b.level * accessMult;
      }
      if (b.id === 'factory') {
        factoryCount += b.level;
        potential.steel += 1.5 * b.level * indMult;
        potential.textiles += 4.6 * b.level * indMult;
        potential.arms += 1.2 * b.level * indMult;
      }
      if (b.id === 'printing_press') potential.paper += 2.8 * b.level * accessMult;
      if (b.id === 'port') portCount += b.level;
      if (b.id === 'railway') railCount += b.level;
      if (b.id === 'school') schoolCount += b.level;
      if (b.id === 'university') schoolCount += b.level * 1.6;
      if (b.id === 'hospital') hospitalCount += b.level;
    }

    // POP income bases (also affected by market access) & basic consumption
    const taxAccessMult = (0.6 + (ma.total / 100) * 0.4) * getProvinceHoldMult(p) * (TIER_TAX[devTier] ?? 1);
    const oilUnlocked = isGoodUnlocked(state, nation, 'oil');
    const rubberUnlocked = isGoodUnlocked(state, nation, 'rubber');
    const elecUnlocked = isGoodUnlocked(state, nation, 'electricity');
    for (const pop of p.pops) {
      const totalPopIncome = ((pop.size * pop.avgIncome) / 100) * getSolIncomeFactor(pop.popClass, pop.standardOfLiving);
      if (pop.popClass === 'peasant') landBase += totalPopIncome * 0.42 * autonomyFactor * unrestPenalty * taxAccessMult;
      if (pop.popClass === 'noble' && nation.laws.tax_code !== 'feudal_exempt') incBase += totalPopIncome * 0.65 * taxAccessMult;
      if (pop.popClass === 'bourgeois' || pop.popClass === 'artisan') incBase += totalPopIncome * 0.55 * taxAccessMult;
      consBase += (pop.size / 1000) * mkt * 1.8 * taxAccessMult;

      consumed.grain += (pop.size / 1000) * mkt * (state.season === 'kis' ? 2.4 : 1.9);
      consumed.textiles += (pop.size / 1000) * (TIER_TEXTILE_MARKET[devTier] ?? 1) * 0.62;
      if (pop.popClass === 'artisan' || pop.popClass === 'clerk' || pop.popClass === 'clergy') {
        consumed.luxury += (pop.size / 1000) * mkt * 1.6;
      }
      if (pop.popClass === 'noble' || pop.popClass === 'bourgeois') {
        consumed.luxury += (pop.size / 1000) * mkt * 7;
        consumed.glass += (pop.size / 1000) * mkt * 0.45;
      }
      if (pop.popClass === 'clerk') consumed.paper += (pop.size / 1000) * mkt * 1.25;
      if (elecUnlocked && (pop.popClass === 'worker' || pop.popClass === 'bourgeois' || pop.popClass === 'clerk')) {
        consumed.electricity += (pop.size / 1000) * mkt * 0.55;
      }
    }
    if (rubberUnlocked) {
      const facLvl = p.buildings.find((b) => b.id === 'factory')?.level ?? 0;
      const railLvl = p.buildings.find((b) => b.id === 'railway')?.level ?? 0;
      consumed.rubber += facLvl * 0.9 + railLvl * 0.45;
    }
    if (oilUnlocked) {
      const facLvl = p.buildings.find((b) => b.id === 'factory')?.level ?? 0;
      const steelLvl = p.buildings.find((b) => b.id === 'steel_mill')?.level ?? 0;
      consumed.oil += facLvl * 0.8 + steelLvl * 0.5;
    }
    // Bu eyaletin okul/üniversite seviyesi (schoolCount tüm ülkenin birikimli toplamıdır, burada kullanılmaz)
    const provSchools =
      (p.buildings.find((b) => b.id === 'school')?.level ?? 0) + (p.buildings.find((b) => b.id === 'university')?.level ?? 0) * 1.6;
    if (provSchools > 0) consumed.glass += provSchools * 0.08;
    // Kırtasiye ve eğitim kâğıt tüketir; demiryolu ray için çelik, kale garnizonu silah tüketir
    consumed.paper += 0.6 + provSchools * 0.25;
    consumed.steel += (p.buildings.find((b) => b.id === 'railway')?.level ?? 0) * 0.6;
    consumed.arms += (p.buildings.find((b) => b.id === 'fortress')?.level ?? 0) * 0.5;
    // Ambar israfı azaltır; sahne lüks, kimya tesisi kömür tüketir
    const granaryLvl = Math.min(2, p.buildings.find((b) => b.id === 'granary')?.level ?? 0);
    if (granaryLvl > 0) consumed.grain -= p.pops.reduce((a, g) => a + g.size, 0) / 1000 * 2.0 * 0.08 * granaryLvl;
    consumed.luxury += (p.buildings.find((b) => b.id === 'opera_house')?.level ?? 0) * 1.0;
    consumed.coal += (p.buildings.find((b) => b.id === 'chemical_plant')?.level ?? 0) * 0.8;
  }

  // Colonial raw resource & trade contributions (Faz 6)
  let colonyTradeBonus = 0;
  let colonyUpkeep = 0;
  if (state.colonies) {
    for (const col of Object.values(state.colonies)) {
      if (col.ownerId !== nation.id) continue;
      if (col.progress >= 100) {
        const policyMult = col.policy === 'extract' ? 1.25 : col.policy === 'develop' ? 0.95 : 0.72;
        const unrestMult = col.unrest >= 65 ? 0.55 : col.unrest >= 40 ? 0.8 : 1;
        const eff = policyMult * unrestMult * (0.85 + col.level * 0.25);
        for (const [gid, amt] of Object.entries(col.resources)) {
          potential[gid as GoodId] += (amt ?? 0) * eff;
        }
        colonyTradeBonus += Math.round(col.tradeValue * (col.policy === 'extract' ? 0.75 : col.policy === 'develop' ? 0.55 : 0.45) * unrestMult);
        colonyUpkeep += col.policy === 'develop' ? 16 : col.policy === 'autonomy' ? 6 : 10;
      } else if (col.expeditionActive) {
        colonyUpkeep += 12;
      }
    }
  }

  // Trade agreements & ports allow small import buffers before hard bottlenecks kick in
  const tradePartners = Object.values(nation.relations).filter((r) => r.tradeAgreement).length;
  const importBuffer = tradePartners * 1.5 + portCount * 0.8;

  // Step 2: Evaluate multi-stage production chains with real input bottlenecks
  const industrialInputUsed = zeroGoods();
  for (const gid of CHAIN_EVALUATION_ORDER) {
    const def = PRODUCTION_CHAINS[gid];
    const pot = potential[gid];
    const inputEntries = Object.entries(def.inputs) as Array<[GoodId, number]>;

    if (inputEntries.length === 0 || pot <= 0.01) {
      produced[gid] = pot;
      productionChains[gid] = {
        goodId: gid,
        produced: round1(pot),
        potential: round1(pot),
        consumed: 0,
        efficiency: 100,
        limitingInput: null,
      };
      continue;
    }

    let minRatio = 1;
    let limiting: GoodId | null = null;
    for (const [inp, perUnit] of inputEntries) {
      const needed = pot * perUnit;
      const available = Math.max(
        0,
        produced[inp] - industrialInputUsed[inp] + (nation.goodsStock[inp] ?? 0) * 0.35 + importBuffer
      );
      const ratio = needed > 0 ? Math.min(1, available / needed) : 1;
      if (ratio < minRatio) {
        minRatio = ratio;
        limiting = inp;
      }
    }

    const actual = pot * minRatio;
    produced[gid] = actual;
    for (const [inp, perUnit] of inputEntries) {
      const used = actual * perUnit;
      industrialInputUsed[inp] += used;
      consumed[inp] += used;
    }

    productionChains[gid] = {
      goodId: gid,
      produced: round1(actual),
      potential: round1(pot),
      consumed: 0,
      efficiency: Math.round(minRatio * 100),
      limitingInput: minRatio < 0.99 ? limiting : null,
    };
  }

  // Step 3: Military arms & grain consumption
  let armyManpower = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId !== nation.id) continue;
    for (const r of a.regiments) {
      armyManpower += r.manpower;
      consumed.arms += r.type === 'artillery' ? 1.5 : 0.7;
      consumed.grain += r.manpower / 1800;
    }
  }

  // Donanma bakımı silah ve çelik tüketir
  if (nation.fleet) {
    const fs = nation.fleet.ships;
    consumed.arms += (fs.frigate ?? 0) * 0.3 + (fs.steam_frigate ?? 0) * 0.4 + (fs.ironclad ?? 0) * 0.8 + (fs.dreadnought ?? 0) * 1.0;
    consumed.steel += (fs.ironclad ?? 0) * 0.5 + (fs.dreadnought ?? 0) * 0.9;
    consumed.coal += (fs.steam_frigate ?? 0) * 0.2 + (fs.ironclad ?? 0) * 0.3 + (fs.dreadnought ?? 0) * 0.4;
  }

  // Finalize per-good net balance & chain consumed readout
  for (const gid of CHAIN_EVALUATION_ORDER) {
    produced[gid] = round1(produced[gid]);
    consumed[gid] = round1(consumed[gid]);
    goodsNet[gid] = round1(produced[gid] - consumed[gid]);
    const report = productionChains[gid];
    if (report) report.consumed = consumed[gid];
  }

  // Step 4: Dış ticaret — açık depodan ve ithalatla, fazla ihracatla dengelenir
  const tradeBlockade = getBlockadeEffectiveness(state, nation.id);
  const avgMarketAccess = provs.length > 0 ? provs.reduce((s, p) => s + (p.marketAccess?.total ?? 50), 0) / provs.length : 50;
  const foreign = computeForeignTrade(state, nation, goodsNet, {
    portCount,
    provinceCount: provs.length,
    tradePartners,
    avgMarketAccess,
    blockadeEffectiveness: tradeBlockade.active ? tradeBlockade.effectiveness : 0,
    isUnlocked: (g) => isGoodUnlocked(state, nation, g),
  });
  for (const gid of CHAIN_EVALUATION_ORDER) goodsNet[gid] = foreign.netAfter[gid];
  nation.tradeReport = foreign.report;

  const polMods = getNationPoliticalModifiers(nation);
  const taxEff = clamp(
    (nation.bureaucracyEfficiency + (taxLaw?.taxEfficiency ?? 0) + (churchLaw?.taxEfficiency ?? 0) + polMods.taxEffMod) / 100,
    0.35,
    1.4
  );

  // Seferberlikte çalışan eller orduda: toprak ve gelir vergisi düşer
  const mobTax = nation.mobilization ? MOBILIZE_TAX_MULT : 1;
  // Tarihsel mali kapasite (1790 gelirine göre ayarlı katsayı)
  const calib = (nation.taxCalib ?? 1) * getTraitMods(nation).taxMult;
  const landTax = Math.round(landBase * (nation.taxPolicy.landTax / 50) * taxEff * mobTax * calib);
  const consumptionTax = Math.round(consBase * (nation.taxPolicy.consumptionTax / 40) * 1.4 * calib);
  const incomeTax = Math.round(incBase * (nation.taxPolicy.incomeTax / 40) * taxEff * mobTax * calib);
  const blockadeInfo = getBlockadeEffectiveness(state, nation.id);
  const blockadeMult = blockadeInfo.active ? 1 - 0.35 * blockadeInfo.effectiveness : 1;
  const customsLvl = nation.buildingTotals?.customs_house ?? 0;
  const tariff = Math.round((portCount * 10 + tradePartners * 10 + factoryCount * 6 + railCount * 4 + customsLvl * 8) * (nation.taxPolicy.tariff / 40) * blockadeMult * foreign.report.tariffIncomeMult);

  let tradeConcessionBonus = 0;
  let reparationsNet = 0;
  for (const [otherId, rel] of Object.entries(nation.relations)) {
    if ((rel.tradeConcessionUntilYear ?? 0) > state.year) tradeConcessionBonus += 14;
    if ((rel.reparationsUntilYear ?? 0) > state.year) reparationsNet += rel.reparationsAmount ?? 26;
    const rev = state.nations[otherId]?.relations[nation.id];
    if ((rev?.tradeConcessionUntilYear ?? 0) > state.year) tradeConcessionBonus -= 10;
    if ((rev?.reparationsUntilYear ?? 0) > state.year) reparationsNet -= rev?.reparationsAmount ?? 26;
  }

  // Dış ticaret dengesi: ihracattan devlet payı eksi ithalatın döviz bedeli
  let tradeExport = foreign.report.exportIncome - foreign.report.importCost;
  const tradeBlockadeMult = blockadeInfo.active ? 1 - 0.22 * blockadeInfo.effectiveness : 1;
  // Ticaret gemileri ihracat gelirini artırır; abluka bunu da keser
  const merchantIncome = getMerchantIncome(state, nation);
  tradeExport = Math.round((tradeExport + colonyTradeBonus + tradeConcessionBonus + merchantIncome) * tradeBlockadeMult);
  // Ulusal özellikler ticaret kazancını büyütür ya da (Sakoku gibi) kısar; ithalat açığı etkilenmez
  if (tradeExport > 0) tradeExport = Math.round(tradeExport * getTraitMods(nation).tradeMult);

  const grossTax = landTax + consumptionTax + incomeTax + tariff;
  const adminLoss = Math.round(grossTax * clamp((100 - nation.bureaucracyEfficiency) / 240, 0.04, 0.38));

  const educationCost = Math.round((schoolCount * 5 + provs.length * 2.2) * (nation.taxPolicy.educationBudget / 45));
  const healthCost = Math.round((hospitalCount * 5 + provs.length * 1.5) * (nation.taxPolicy.healthBudget / 40));
  const fleetUpkeep = getNationFleetUpkeep(state, nation);
  // Garnizonlar sahra ordusundan çok daha ucuzdur (yerel milis ve kale muhafızları)
  const garrisonTotal = provs.reduce((s, p) => s + (p.garrison ?? 0), 0);
  const garrisonCost = Math.round((garrisonTotal / GARRISON_UPKEEP_DIV) * (nation.taxPolicy.militaryBudget / 50) * (TIER_UPKEEP[nation.devTier ?? 1] ?? 1));
  const armyUpkeep = Math.round(getRegimentUpkeep(nation, armyManpower));
  const fleetCost = Math.round(fleetUpkeep * 0.65 * getTraitMods(nation).fleetUpkeepMult);
  // Bina bakımı (askerî binalar askerî gidere yazılır)
  let milBuildRaw = 0;
  let civBuildRaw = 0;
  for (const p of provs) {
    for (const b of p.buildings) {
      const u = getBuildingUpkeep(b.id) * b.level;
      if (MILITARY_BUILDINGS.includes(b.id)) milBuildRaw += u;
      else civBuildRaw += u;
    }
  }
  const militaryBuildingUpkeep = Math.round(milBuildRaw);
  const buildingUpkeep = Math.round(civBuildRaw);
  const militaryCost = armyUpkeep + fleetCost + garrisonCost + militaryBuildingUpkeep;
  // İstihbarat gideri ülke büyüklüğüyle ölçeklenir (küçük devletler tam bedel ödemez)
  const spyUpkeep = Math.round((nation.spyBudget ?? 25) * 0.55 * clamp(provs.length / 8, 0.25, 1));
  const bureaucracyCost = Math.round(provs.length * 2.8 * (nation.taxPolicy.bureaucracyBudget / 45)) + spyUpkeep + colonyUpkeep;
  const effRate = Math.max(2.0, nation.interestRate + getNationTechModifiers(nation).interestDelta + getTraitMods(nation).interestDelta - bt(nation, 'bank', 4) * 0.15);
  const debtInterest = Math.round((nation.debt * (effRate / 100)) / 4); // quarterly
  const totalExpenses = educationCost + healthCost + militaryCost + buildingUpkeep + bureaucracyCost + debtInterest;

  const inflationFactor = 1 - Math.min(0.25, nation.inflation / 100);
  const net = Math.round((grossTax - adminLoss + tradeExport) * inflationFactor + reparationsNet - totalExpenses);

  nation.goodsProduced = produced;
  nation.goodsConsumed = consumed;
  nation.goodsNet = goodsNet;
  nation.productionChains = productionChains;
  nation.industrialScore = computeIndustrialScore(state, nation);
  nation.lastResearchGain = getResearchGainForecast(state, nation);
  nation.lastBudget = {
    landTax,
    consumptionTax,
    incomeTax,
    tariff,
    grossTax,
    tradeExport,
    merchantIncome,
    adminLoss,
    educationCost,
    healthCost,
    militaryCost,
    armyUpkeep,
    garrisonUpkeep: garrisonCost,
    fleetUpkeep: fleetCost,
    militaryBuildingUpkeep,
    buildingUpkeep,
    bureaucracyCost,
    debtInterest,
    totalExpenses,
    net,
  };
}

export function recalcAllBudgets(state: WorldState): void {
  for (const n of Object.values(state.nations)) recalcNationBudget(state, n);
}

export function advanceSeason(state: WorldState): string[] {
  if (state.gameOver) return [];
  const reportSnap = takeReportSnapshot(state);
  if (!state.priceHistory) state.priceHistory = createInitialPriceHistory(state.marketPrices);
  applyEraResourceDiscoveries(state);

  updateGlobalMarket(state);
  recalcAllBudgets(state);

  updateNationsSeason(state);

  tickColonies(state);

  tickArmiesAndWars(state);

  advanceCalendar(state);

  // Player Game Over checks (Coup & Annexation)
  const playerNat = state.nations[state.playerNationId];
  if (!state.gameOver && playerNat) {
    const ownedProvs = getNationProvinces(state, playerNat.id).length;
    if (ownedProvs === 0) {
      state.gameOver = {
        category: 'ilhak',
        title: 'Devlet İlhak Edildi',
        reason: 'Tüm eyaletler kaybedildi ve devlet tarih sahnesinden silindi.',
        year: state.year,
        season: state.season,
      };
    } else if ((playerNat.coupRisk ?? 0) >= 100) {
      state.gameOver = {
        category: 'darbe',
        title: 'Darbe ve Rejim Devrilmesi',
        reason: 'İstikrar, meşruiyet ve ordu/kabine sadakati çöktü; yönetim darbeyle devrildi.',
        year: state.year,
        season: state.season,
      };
    }
  }

  // 5. Tarihsel olaylar ve ulusal yollar: oyuncuya kart, yapay zekâya otomatik seçim; süren reformlar
  if (!state.gameOver) {
    tickHistoricalEvents(state);
    tickReforms(state);
  }

  // Eğitimi biten alaylar ordularına katılır, yeni ordular sahaya çıkar
  tickRecruitment(state);

  // 5b. Autonomous AI tick for non-player nations (Faz 5)
  tickWorldAI(state);

  // Donanma: tersaneler, filo yürüyüşleri, deniz muharebeleri ve çıkarmalar
  tickNaval(state);

  // Açık muharebe ve kuşatmalar çözülür, ardından ordular yürür
  tickFrontsAndMarches(state);

  // Yeni toprakların bütünleşmesi, isyanlar, aşırı genişleme ve uydu devletler
  tickAnnexation(state);

  // Vergi grevi gibi geçici çöküşler: mali kapasite her mevsim hedefine doğru toparlanır
  for (const n of Object.values(state.nations)) {
    if (typeof n.taxCalibTarget === 'number' && typeof n.taxCalib === 'number' && n.taxCalib < n.taxCalibTarget) {
      n.taxCalib = Math.min(n.taxCalibTarget, n.taxCalib + n.taxCalibTarget * 0.025);
      if (n.taxCalib >= n.taxCalibTarget) n.taxCalibTarget = undefined;
    }
  }

  // Seferberlik: barışta kalkar, yapay zekâ gerekince ilan eder
  tickMobilization(state);
  // Kara teçhizatı: biten donatımlar yeni kuşağa geçer, yapay zekâ gerekince donatır
  tickEquipment(state, getAIReserve);

  recalcAllBudgets(state);

  // Ordu sadakati türetilmiş bir değerdir: mevsim sonunda güncel girdilerle yeniden hesaplanır
  // (böylece kayıttan yüklenen oyunla süren oyun aynı değeri görür)
  for (const n of Object.values(state.nations)) {
    n.militaryLoyalty = getMilitaryLoyalty(n);
    n.electionSupportPct = computeElectionSupport(n);
    n.ordersMax = calculateOrdersMax(n).total; // olaylar bürokrasi ve istikrarı değiştirebilir
    if (n.ordersRemaining > n.ordersMax) n.ordersRemaining = n.ordersMax;
  }

  // Oyuncunun hedefleri: ilerleme, ödül, yeni hedef
  tickObjectives(state);

  // Oyuncunun mevsim raporu (yalnızca okur, oyunu değiştirmez)
  state.lastTurnReport = buildTurnReport(state, reportSnap);

  // 6. Evaluate & unlock national/global achievements + 1900 Century Finale
  let unlockedTitles: string[] = [];
  if (!state.gameOver && playerNat) {
    unlockedTitles = checkAndUnlockAchievements(state, playerNat.id).map((a) => a.title);
    if (!state.endlessMode && state.year >= state.endYear) {
      state.gameOver = buildCenturyFinaleState(state);
    }
  }

  saveWorld(state);
  return unlockedTitles;
}

export function applyDecisionChoice(state: WorldState, card: DecisionCard, choiceId: string): void {
  const nation = state.nations[state.playerNationId];
  if (!nation) return;
  applyDecisionChoiceFor(state, nation, card, choiceId);
  state.pendingDecision = null;
  recalcAllBudgets(state);
  saveWorld(state);
}

// Bir karar kartının seçeneğini herhangi bir ülkeye uygular (oyuncu ve yapay zekâ)
export function applyDecisionChoiceFor(state: WorldState, nation: Nation, card: DecisionCard, choiceId: string): void {
  const ch = card.choices.find((c) => c.id === choiceId);
  if (!ch) return;
  const isPlayer = nation.id === state.playerNationId;
  const ap = ch.apply;
  applyEventExtras(state, nation, ap);
  if (ap.treasury) nation.treasury = Math.max(0, nation.treasury + ap.treasury);
  if (ap.debt) nation.debt = Math.max(0, nation.debt + ap.debt);
  if (ap.stability) nation.stability = clamp(nation.stability + ap.stability, 5, 100);
  if (ap.legitimacy) nation.legitimacy = clamp(nation.legitimacy + ap.legitimacy, 5, 100);
  if (ap.prestige) nation.prestige = Math.max(0, nation.prestige + ap.prestige);
  if (ap.inflation) nation.inflation = Math.max(0.5, Math.round((nation.inflation + ap.inflation) * 10) / 10);
  if (ap.research) nation.researchPoints += ap.research;
  if (ap.government && ap.government !== nation.government) {
    // Historical decision cards bypass the 1-time voluntary change cap
    nation.historicalRegimeChanges = (nation.historicalRegimeChanges ?? 0) + 1;
    nation.pendingRegimeTransition = null;
    const matchingOpt = getRulingOptionsForNation(nation).find((o) => o.preferredGovernment === ap.government);
    if (matchingOpt) {
      applyRulingTransitionOutcome(state, nation, matchingOpt, 'event');
    } else {
      const dip = getDiplomacyShiftForTransition(state, nation, ap.government);
      nation.government = ap.government;
      if (ap.government === 'republic') nation.nextElectionYear = state.year + 4;
      for (const [otherId, delta] of Object.entries(dip.perNation)) {
        const rel = nation.relations[otherId];
        if (rel) rel.score = clamp(rel.score + delta, -100, 100);
        if (state.nations[otherId]?.relations[nation.id]) {
          state.nations[otherId].relations[nation.id].score = clamp(
            state.nations[otherId].relations[nation.id].score + delta,
            -100,
            100
          );
        }
      }
    }
  }
  if (ap.unrestAll) {
    for (const p of getNationProvinces(state, nation.id)) p.unrest = clamp(p.unrest + ap.unrestAll, 0, 100);
  }
  if (ap.factionApproval) {
    for (const f of nation.factions) {
      const d = ap.factionApproval[f.id];
      if (d) f.approval = clamp(f.approval + d, 0, 100);
    }
  }
  if (ap.factionClout) {
    for (const f of nation.factions) {
      const d = ap.factionClout[f.id];
      if (d) f.clout = clamp(f.clout + d, 2, 80);
    }
  }

  if (!nation.decisionHistory) nation.decisionHistory = {};
  nation.decisionHistory[card.id] = choiceId;
  nation.militaryLoyalty = getMilitaryLoyalty(nation);
  if (ap.startReform && nation.reform && !nation.reform.cardId) nation.reform.cardId = card.id;
  if (ch.postpone) postponeCard(state, nation, card.id, ch.postpone);

  if (isPlayer) {
    state.chronicle.unshift({
      id: `dec_${card.id}_${state.turn}`,
      year: state.year,
      season: state.season,
      category: 'tarih',
      text: `${card.title} — "${ch.label}" kararı alındı.`,
    });
  } else if (card.path && (nation.prestige >= 40 || card.tierJump)) {
    // Büyük devletlerin ulusal yol kararları dünya haberi olur
    state.chronicle.unshift({
      id: `aidec_${nation.id}_${card.id}_${state.turn}`,
      year: state.year,
      season: state.season,
      category: 'tarih',
      text: `${nation.shortName}: ${card.title} — ${ch.label}.`,
    });
  }
}

export function continueEndlessMode(state: WorldState): void {
  state.gameOver = null;
  state.endlessMode = true;
  state.chronicle.unshift({
    id: `endless_${state.turn}`,
    year: state.year,
    season: state.season,
    category: 'tarih',
    text: '1900 Yüzyıl Finali ardından devlet serbest zaman çizgisinde yolculuğuna devam etti.',
  });
  saveWorld(state);
}

let lastSaveFailed = false;
export const didLastSaveFail = () => lastSaveFailed;

// Etkin kayıt yuvasına yazar. Ayar "yalnızca tur sonunda" ise eylem kayıtları atlanır (force ile zorlanır).
export function saveWorld(state: WorldState, force = false): void {
  if (typeof localStorage === 'undefined') return;
  if (!force && getSettings().autosave === 'turn') return;
  saveWorldToSlot(state, getActiveSlot());
}

export function saveWorldToSlot(state: WorldState, slot: number): boolean {
  const nat = state.nations[state.playerNationId];
  const ok = writeSlotRaw(slot, JSON.stringify(state), {
    nationId: state.playerNationId,
    nationName: nat?.shortName ?? state.playerNationId,
    color: nat?.color ?? '#888',
    year: state.year,
    season: state.season,
    turn: state.turn,
    gameOver: !!state.gameOver,
  });
  lastSaveFailed = !ok;
  return ok;
}

export function loadWorld(slot?: number): WorldState | null {
  try {
    migrateLegacySave();
    const raw = readSlotRaw(slot ?? getActiveSlot());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorldState;
    if (!parsed?.provinces || !parsed?.nations) return null;
    ensureEconomyDefaults(parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedWorld(): boolean {
  migrateLegacySave();
  return !!getLatestSlot();
}

export function formatDateLabel(state: Pick<WorldState, 'year' | 'season'>): string {
  return `${state.year} · ${SEASON_LABELS[state.season]}`;
}
