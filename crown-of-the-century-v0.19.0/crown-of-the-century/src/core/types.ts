export type Season = 'kis' | 'ilkbahar' | 'yaz' | 'sonbahar';

export type LayerId = 'map' | 'society' | 'economy' | 'politics' | 'tech' | 'empire' | 'military' | 'diplomacy' | 'battle';

export type MapOverlay = 'political' | 'economy' | 'market' | 'culture' | 'unrest' | 'military';

export type TerrainType = 'plains' | 'farmland' | 'forest' | 'hills' | 'mountain' | 'coastal' | 'urban';

export type PopClass =
  | 'peasant'
  | 'worker'
  | 'artisan'
  | 'bourgeois'
  | 'noble'
  | 'clergy'
  | 'soldier'
  | 'clerk';

export type GoodId =
  | 'grain'
  | 'wine'
  | 'timber'
  | 'coal'
  | 'iron'
  | 'cotton'
  | 'glass'
  | 'rubber'
  | 'oil'
  | 'textiles'
  | 'steel'
  | 'electricity'
  | 'arms'
  | 'paper'
  | 'luxury';

export type BuildingId =
  | 'farm_estate'
  | 'sawmill'
  | 'mine'
  | 'glassworks'
  | 'workshop'
  | 'steel_mill'
  | 'rubber_works'
  | 'oil_rig'
  | 'power_plant'
  | 'factory'
  | 'school'
  | 'university'
  | 'port'
  | 'road'
  | 'railway'
  | 'fortress'
  | 'printing_press'
  | 'hospital'
  // v0.10.3 — dönem ve teknolojiye bağlı yeni binalar
  | 'arsenal'
  | 'shipyard'
  | 'barracks'
  | 'granary'
  | 'canal'
  | 'customs_house'
  | 'bank'
  | 'telegraph_office'
  | 'chemical_plant'
  | 'place_of_worship'
  | 'opera_house'
  | 'museum_library'
  | 'police_station'
  | 'cotton_plantation'
  | 'vineyard'
  | 'workers_housing'
  | 'engineering_school';

// Kültür alanları: bina adları, kültürel fikirler ve bölgesel teknolojiler bunlara göre değişir
export type CultureSphere =
  | 'catholic'
  | 'protestant'
  | 'orthodox'
  | 'islamic'
  | 'indic'
  | 'confucian'
  | 'japanese'
  | 'seasian'
  | 'african'
  | 'native';

export type WeatherState = 'kurak' | 'normal' | 'bereketli';

export interface MarketAccessBreakdown {
  total: number; // 25-100
  base: number;
  river: number;
  port: number;
  road: number;
  railway: number;
  distancePenalty: number;
  terrainPenalty: number;
  autonomyPenalty: number;
}

export interface ProductionChainReport {
  goodId: GoodId;
  produced: number;
  potential: number;
  consumed: number;
  efficiency: number; // 0-100
  limitingInput: GoodId | null;
}

export type GovernmentType =
  | 'absolute_monarchy'
  | 'constitutional_monarchy'
  | 'republic'
  | 'empire';

export type IdeologyId = 'royalist' | 'liberal' | 'jacobin' | 'clerical' | 'bonapartist' | 'labor';

export interface PopGroup {
  popClass: PopClass;
  size: number; // in thousands
  literacy: number; // 0-100
  standardOfLiving: number; // 1-20
  loyalty: number; // 0-100
  radicalism: number; // 0-100
  avgIncome: number;
}

export interface ProvinceBuilding {
  id: BuildingId;
  level: number;
}

export interface ConstructionProject {
  id: string;
  provinceId: string;
  buildingId: BuildingId;
  turnsRemaining: number;
  totalTurns: number;
}

export interface OrdersBreakdown {
  total: number;
  base: number;
  bureaucracyMod: number;
  stabilityMod: number;
  politicsMod?: number;
  overextensionMod?: number;
}

export interface ProvinceRevolt {
  startTurn: number;
  seasons: number;
  rebels: number; // isyancı sayısı (kişi)
  supportId?: string | null; // isyanın katılmak istediği devlet (eski sahip)
}

export type CabinetSlot = 'chancellor' | 'treasurer' | 'interior' | 'foreign';

export interface RulingOption {
  id: string;
  name: string;
  kind: 'dynasty' | 'party';
  eraHint: string;
  description: string;
  bonuses: string[];
  penalties: string[];
  ordersMod: number;
  taxEffMod: number;
  stabilityMod: number;
  researchMod: number;
  unrestMod: number;
  legitimacyMod: number;
  preferredGovernment: GovernmentType;
  favoredIdeology: IdeologyId;
}

export interface GovernmentProfile {
  id: GovernmentType;
  label: string;
  shortLabel: string;
  family: 'monarchy' | 'empire' | 'republic';
  description: string;
  pros: string[];
  cons: string[];
  ordersMod: number;
  taxEffMod: number;
  stabilityDrift: number;
  legitimacyTargetMod: number;
  researchMod: number;
  unrestMod: number;
  armyMoraleMod: number;
  coupSensitivity: number;
  survivalRule: string;
}

export interface PendingRegimeTransition {
  targetOptionId: string;
  targetName: string;
  targetGovernment: GovernmentType;
  targetKind: 'dynasty' | 'party';
  turnsRemaining: number;
  totalTurns: number;
  source: 'voluntary' | 'event';
  startedYear: number;
}

export interface GameOverState {
  category: 'hanedan' | 'secim' | 'darbe' | 'ilhak' | 'yuzyil';
  title: string;
  reason: string;
  year: number;
  season: Season;
  isVictory?: boolean;
  rank?: number;
  score?: number;
  honorTitle?: string;
  completedAchievements?: Array<{ id: string; title: string; scope: 'national' | 'global'; year: number }>;
  missedAchievements?: Array<{ id: string; title: string; scope: 'national' | 'global'; progressText: string }>;
}

export type ColonyPolicy = 'extract' | 'develop' | 'autonomy';

export interface ColonyState {
  id: string;
  name: string;
  region: string;
  lon: number;
  lat: number;
  ownerId: string | null;
  progress: number; // 0-100 (100 = fully claimed)
  level: number; // 1-3 development tier
  policy: ColonyPolicy;
  resources: Partial<Record<GoodId, number>>;
  tradeValue: number;
  unrest: number; // 0-100
  nativeResistance: number; // 0-100
  importance: string;
  expeditionActive: boolean;
  rivalOwnerId?: string | null;
  rivalProgress?: number; // 0-100
  crisisTension?: number; // 0-100
  blockadedById?: string | null;
}

export type SpyOperationType =
  | 'gather_intel'
  | 'sabotage_economy'
  | 'incite_unrest'
  | 'steal_tech'
  | 'counter_espionage'
  | 'assassinate_rival';

export interface SpyMission {
  id: string;
  targetNationId: string;
  type: SpyOperationType;
  turnsRemaining: number;
  totalTurns: number;
  successChance: number; // 0-95
  agentName: string;
}

export interface Province {
  id: string;
  name: string;
  capitalName: string;
  ownerId: string;
  controllerId: string;
  garrison?: number;
  garrisonExtra?: number; // oyuncunun/yapay zekânın koyduğu ek garnizon hedefi // eyalet garnizonu (kişi)
  kazaCount?: number; // eyaletin kaza sayısı (1 merkez + kırsal kazalar)
  kazasLost?: number; // kuşatma sırasında düşmana geçen kırsal kaza sayısı
  regionTier?: number; // eyaletin kendi bölge gelişmişlik düzeyi
  integration?: number; // 0-100; 100 = sahibinin tam bütünleşmiş toprağı (çekirdek)
  formerOwnerId?: string | null; // son devirden önceki sahip (isyanla geri dönebilir)
  annexedTurn?: number; // son devir turu
  integrationActionTurn?: number; // oyuncunun son hızlandırma eylemi turu
  revolt?: ProvinceRevolt | null;
  revoltCalmUntilTurn?: number; // bastırılan isyandan sonra yeni isyan çıkmayan süre
  terrain: TerrainType;
  regionGroup: string;
  // SVG Atlas geometry (viewBox 0 0 1000 620)
  path: string;
  cx: number;
  cy: number;
  neighbors: string[];
  hasPort: boolean;
  hasRiver: boolean;
  isCapital: boolean;
  isCoreOf: string[];
  arableLand: number;
  resources: Partial<Record<GoodId, number>>;
  infrastructure: number; // 0-100
  autonomy: number; // 0-100 (high autonomy = less tax)
  unrest: number; // 0-100
  pops: PopGroup[];
  cultureMix: Array<{ name: string; pct: number }>;
  religionMix: Array<{ name: string; pct: number }>;
  buildings: ProvinceBuilding[];
  educationAccess: number; // 0-100
  healthLevel: number; // 0-100
  importance?: string;
  marketAccess?: MarketAccessBreakdown;
  urbanizationPct?: number; // 0-100
  migrationNet?: number; // thousands per season (+/-)
  epidemicTurns?: number;
  epidemicName?: string;
  strikeActive?: boolean;
}

export interface Character {
  id: string;
  name: string;
  title: string;
  role: 'ruler' | 'heir' | 'minister' | 'general' | 'admiral' | 'leader';
  age: number;
  health: number; // 0-100
  admin: number; // 1-10
  martial: number; // 1-10
  diplomacy: number; // 1-10
  stewardship: number; // 1-10
  loyalty: number; // 0-100
  ideology: IdeologyId;
  traits: string[];
  alive: boolean;
  isDynasty?: boolean;
  married?: boolean;
  spouseName?: string;
  spouseNationId?: string | null; // ülkeler arası hanedan evliliğinde eşin geldiği ülke
  ageWarnedAt?: number; // en son yaşlılık uyarısının verildiği yaş
  childrenCount?: number;
  illnessName?: string;
  sickTurns?: number;
  exiled?: boolean;
  cabinetSlot?: CabinetSlot | null;
  plotProgress?: number; // 0-100
  historicalDeath?: number; // tarihî ölüm yılı (doğal ölümlerde bu yıl civarında ölür)
  violentDeath?: boolean; // tarihte şiddetle ölen kişi: ölüm yılı zorlanmaz
  historical?: boolean; // tarihî karakter havuzundan geldi
}

export interface PoliticalFaction {
  id: IdeologyId;
  name: string;
  leaderName: string;
  clout: number; // % political power
  approval: number; // 0-100
  inGovernment: boolean;
  agenda: string;
}

export interface LawOption {
  id: string;
  label: string;
  taxEfficiency?: number;
  stabilityDelta?: number;
  literacyGrowth?: number;
  industryMult?: number;
  manpowerMult?: number;
  pressFreedom?: number;
  clergyPower?: number;
  summary: string;
}

export interface LawCategory {
  id: 'tax_code' | 'constitution' | 'church' | 'education' | 'press' | 'trade_law' | 'conscription';
  name: string;
  options: LawOption[];
}

export interface TaxPolicy {
  landTax: number; // 0-100 (direct)
  consumptionTax: number; // 0-100 (indirect, hurts poor SOL)
  incomeTax: number; // 0-100 (hurts bourgeois/nobles)
  tariff: number; // 0-100
  educationBudget: number; // 0-100
  healthBudget: number; // 0-100
  militaryBudget: number; // 0-100
  bureaucracyBudget: number; // 0-100
}

export interface Regiment {
  id: string;
  type: 'infantry' | 'cavalry' | 'artillery' | 'guard';
  name: string;
  manpower: number;
  maxManpower: number;
  morale: number; // 0-100
  experience: number; // 0-100
}

// Savaş gemisi kuşakları: frigate = 1. kuşak yelkenli hattı harp gemisi (kimlik eski kayıtlar için korunur)
export type WarshipClass = 'frigate' | 'steam_frigate' | 'ironclad' | 'dreadnought';
export type ShipClass = WarshipClass | 'transport';

export type NavalTacticId = 'naval_line' | 'naval_close' | 'naval_evade';

// Bir deniz bölgesinde duran filo
export interface Squadron {
  id: string;
  name: string;
  ownerId: string;
  zoneId: string;
  ships: Record<ShipClass, number>;
  morale: number; // 0-100
  march?: { path: string[]; points: number; targetZoneId: string } | null;
  frontId?: string | null;
  lastZoneId?: string;
  cargo?: StrategicArmy | null; // taşınan ordu (denizdeyken kara haritasında yoktur)
  landingTargetId?: string | null; // varınca çıkarma yapılacak eyalet
  refit?: { toClass: WarshipClass; count: number; readyTurn: number } | null;
}

export interface RecruitOrder {
  id: string;
  type: Regiment['type'];
  armyId: string | null; // null: yeni ordu kurulur
  provinceId: string; // eğitim yeri
  startTurn: number;
  readyTurn: number;
}

export type TurnReportSeverity = 'critical' | 'important' | 'info';
export type TurnReportCategory =
  | 'savas'
  | 'diplomasi'
  | 'ekonomi'
  | 'arastirma'
  | 'insaat'
  | 'ordu'
  | 'donanma'
  | 'toprak'
  | 'isyan'
  | 'politika'
  | 'istihbarat'
  | 'dunya';

export interface TurnReportItem {
  id: string;
  severity: TurnReportSeverity;
  category: TurnReportCategory;
  text: string;
  detail?: string;
  layer?: LayerId;
  provinceId?: string;
}

export interface TurnReport {
  turn: number;
  year: number;
  season: Season;
  items: TurnReportItem[];
  treasuryDelta: number;
  stabilityDelta: number;
  prestigeDelta: number;
  net: number;
}

export interface ShipOrder {
  id: string;
  cls: ShipClass | 'merchant';
  provinceId: string;
  readyTurn: number;
}

export interface NavalSeasonReport {
  turn: number;
  year: number;
  season: Season;
  attackerTactic: NavalTacticId;
  defenderTactic: NavalTacticId;
  attackerLost: number; // batan savaş gemisi
  defenderLost: number;
  attackerTransportsLost: number;
  defenderTransportsLost: number;
  notes: string[];
}

export interface NavalFront {
  id: string;
  zoneId: string;
  attackerId: string;
  defenderId: string;
  attackerSquadronIds: string[];
  defenderSquadronIds: string[];
  startTurn: number;
  seasons: number;
  attackerTactic?: NavalTacticId | null;
  defenderTactic?: NavalTacticId | null;
  tacticPaidTurn?: Record<string, number>;
  reports: NavalSeasonReport[];
  log: string[];
}

export interface NavalFleet {
  id: string;
  name: string;
  ownerId: string;
  ships: Record<ShipClass, number>;
  morale: number;
  blockadeTargetId: string | null;
}

export interface StrategicArmy {
  id: string;
  name: string;
  ownerId: string;
  provinceId: string;
  commanderId?: string;
  supply: number; // 0-100
  movedThisTurn: boolean;
  regiments: Regiment[];
  march?: ArmyMarch | null; // yürüyüş emri (mevsimler boyunca sürer)
  frontId?: string | null; // bağlı olduğu açık muharebe/kuşatma
  lastProvinceId?: string; // geri çekilme için geldiği eyalet
  recoveringUntilTurn?: number; // bozgun sonrası toparlanma (taarruz edemez)
}

// Yürüyüş: path, gidilecek eyaletler (bulunulan hariç). Her mevsim 1 yürüyüş puanı birikir;
// sıradaki eyaletin maliyeti dolunca ordu oraya geçer.
export interface ArmyMarch {
  path: string[];
  points: number;
  targetId: string;
  orderedTurn: number;
}

export type SiegeTacticId = 'siege_blockade' | 'siege_countryside' | 'siege_bombard' | 'siege_assault';
export type SiegeDefenseTacticId = 'siege_hold' | 'siege_sortie';
export type FrontTacticId = BattleFormationId | SiegeTacticId | SiegeDefenseTacticId;

export interface FrontSeasonReport {
  turn: number;
  year: number;
  season: Season;
  attackerTactic: FrontTacticId;
  defenderTactic: FrontTacticId;
  attackerLoss: number;
  defenderLoss: number;
  attackerMoraleAfter: number;
  defenderMoraleAfter: number;
  siegeProgressDelta?: number;
  notes: string[];
}

export interface SiegeState {
  progress: number; // 0-100; 100'de kale düşer
  supplies: number; // 0-100; kuşatılan şehrin erzakı
  fortLevel: number;
  garrisonAtStart: number;
  paused?: boolean; // kurtarma ordusuyla meydan muharebesi sürerken
  kazasTaken?: number; // kuşatanın ele geçirdiği kırsal kaza sayısı
}

export interface Front {
  id: string;
  kind: 'battle' | 'siege';
  provinceId: string;
  attackerId: string; // saldıran tarafın önderi
  defenderId: string; // savunan tarafın önderi (eyaleti elinde tutan)
  attackerArmyIds: string[];
  defenderArmyIds: string[];
  startTurn: number;
  seasons: number; // çarpışılan mevsim sayısı
  attackerMorale: number;
  defenderMorale: number;
  attackerInitialMp: number;
  defenderInitialMp: number;
  attackerTactic?: FrontTacticId | null; // bu mevsim için seçilen
  defenderTactic?: FrontTacticId | null;
  tacticPaidTurn?: Record<string, number>; // ülke -> emir ödenen tur
  firstSeasonRiver?: boolean;
  siege?: SiegeState | null;
  reports: FrontSeasonReport[]; // en yeni başta, en çok 6
  log: string[];
}

export type CasusBelliId =
  | 'border_claim'
  | 'trade_dispute'
  | 'regime_liberation'
  | 'colonial_rivalry'
  | 'unprovoked_aggression'
  | 'coalition_war';

export interface WarJustification {
  id: string;
  targetNationId: string;
  cbId: CasusBelliId;
  turnsRemaining: number;
  totalTurns: number;
  ready: boolean;
  readyUntilYear: number;
}

export interface PeaceTermSelection {
  demandProvinceIds: string[];
  annexAll?: boolean; // ülkenin tamamını ilhak et (koşullu)
  allyDemands?: Record<string, string[]>; // müttefik adına istenen eyaletler (müttefik -> eyaletler)
  vassalize?: boolean; // yenileni uydu devlet yap
  warReparations: boolean;
  goldIndemnity: number;
  tradeConcession: boolean;
  humiliate: boolean;
  enforceReform: boolean;
}

export type DiplomaticProposalType =
  | 'alliance'
  | 'trade_agreement'
  | 'non_aggression'
  | 'guarantee_offer'
  | 'peace_offer'
  | 'call_to_arms'
  | 'coalition_ultimatum'
  | 'colonial_crisis'
  | 'royal_marriage';

export interface DiplomaticProposal {
  id: string;
  fromNationId: string;
  type: DiplomaticProposalType;
  title: string;
  description: string;
  reasonSummary: string;
  year: number;
  season: Season;
  expiresTurn: number;
  warId?: string;
  peaceTerms?: PeaceTermSelection;
  targetEnemyId?: string;
  colonyId?: string;
  characterId?: string; // hanedan evliliği teklifinde evlendirilecek karakter
}

export interface DiplomacyRelation {
  score: number; // -100 to 100
  alliance: boolean;
  tradeAgreement: boolean;
  embargo: boolean;
  embargoById?: string | null; // ambargoyu uygulayan ülke (yalnızca o kaldırabilir)
  guarantee?: boolean; // directional: owner guarantees target's independence
  militaryAccess?: boolean; // allows overland army movement through territory
  truceUntilYear?: number;
  nonAggressionUntilYear?: number;
  tradeConcessionUntilYear?: number;
  reparationsUntilYear?: number;
  reparationsAmount?: number;
}

export interface ActiveWar {
  id: string;
  attackerId: string;
  defenderId: string;
  attackerAllies?: string[];
  defenderAllies?: string[];
  startYear: number;
  warScore: number; // positive favors attacker
  attackerExhaustion?: number; // 0-100
  defenderExhaustion?: number; // 0-100
  casusBelli: string;
  casusBelliId?: CasusBelliId;
  contribution?: Record<string, number>; // savaş katkısı puanları (ülke -> puan)
}

export interface Nation {
  id: string;
  name: string;
  shortName: string;
  color: string;
  accentColor: string;
  flagCode: string;
  government: GovernmentType;
  dynastyName: string;
  capitalProvinceId: string;
  treasury: number;
  debt: number;
  interestRate: number; // % per year
  inflation: number; // %
  stability: number; // 0-100
  legitimacy: number; // 0-100
  prestige: number;
  bureaucracyEfficiency: number; // 0-100
  researchPoints: number;
  activeTechId: string | null;
  unlockedTechs: string[];
  taxPolicy: TaxPolicy;
  laws: Record<LawCategory['id'], string>;
  goodsStock: Record<GoodId, number>;
  goodsNet: Record<GoodId, number>;
  goodsProduced?: Record<GoodId, number>;
  goodsConsumed?: Record<GoodId, number>;
  productionChains?: Partial<Record<GoodId, ProductionChainReport>>;
  acceptedCultures?: string[];
  lastMigrationTotal?: number;
  lastResearchGain?: number;
  ordersRemaining?: number;
  ordersMax?: number;
  constructionQueue?: ConstructionProject[];
  cabinet?: Partial<Record<CabinetSlot, string | null>>;
  rulingOptionId?: string;
  centralization?: number; // 0-100
  coupRisk?: number; // 0-100
  nextElectionYear?: number;
  cabinetLocks?: Partial<Record<CabinetSlot, number>>; // koltuğun yeniden atanabileceği tur
  coalitionLockUntil?: number; // koalisyonun yeniden değiştirilebileceği tur
  electionSupportPct?: number; // 0-100
  lastCoupWarningTurn?: number;
  voluntaryRegimeChangesUsed?: number;
  historicalRegimeChanges?: number;
  pendingRegimeTransition?: PendingRegimeTransition | null;
  militaryLoyalty?: number; // 0-100
  culturePoints?: number;
  activeIdeaId?: string | null;
  unlockedIdeas?: string[];
  buildingTotals?: Partial<Record<BuildingId, number>>;
  manpower?: number; // asker kaynağı havuzu (kişi)
  manpowerMax?: number; // havuzun üst sınırı (kişi) // ülke genelindeki bina seviyeleri toplamı (her mevsim hesaplanır)
  lastCultureGain?: number;
  intelNetwork?: Record<string, number>; // targetNationId -> 0-100 infiltration
  spyBudget?: number; // 0-100 agency & counter-intel funding
  activeSpyMissions?: SpyMission[];
  decisionHistory?: Record<string, string>; // decisionId -> choiceId
  fleet?: NavalFleet;
  industrialScore?: number;
  threat?: number; // 0-100 global aggressive threat / infamy
  bankruptcies?: number; // yaşanan devlet iflası sayısı
  tradeReport?: TradeReport; // son mevsimin dış ticaret raporu
  lastProposalTurn?: number; // oyuncuya son diplomatik teklif gönderdiği tur (yapay zekâ)
  coalitionAgainstId?: string | null; // target nation id of containment coalition
  shipQueue?: ShipOrder[]; // tersanelerde yapımı süren gemiler
  recruitQueue?: RecruitOrder[]; // eğitimdeki alaylar ve kurulmakta olan ordular
  mobilization?: { sinceTurn: number } | null; // seferberlik ilan edildiyse
  devTier?: number; // gelişmişlik düzeyi: 1 Batı, 2 Gelişen, 3 Geleneksel, 4 Kabile
  traits?: string[]; // ulusal özellikler (v0.22)
  reform?: { toTier: number; startTurn: number; untilTurn: number; name: string; cardId?: string } | null; // süren düzey atlama reformu
  eventCooldowns?: Record<string, number>; // ertelenen kartlar: kart -> yeniden gelebileceği tur
  taxCalib?: number; // tarihsel mali kapasite katsayısı (1790 gelirine göre ayarlı)
  taxCalibTarget?: number; // geçici çöküşten sonra toparlanılacak katsayı
  equipment?: { tier: number; refitUntilTurn?: number; refitTarget?: number } | null; // kara ordusunun teçhizat kuşağı
  merchantShips?: number; // ticaret gemileri (haritada görünmez)
  overextension?: number; // 0-100: bütünleşmemiş toprakların nüfus payı
  overlordId?: string | null; // uydu devletse metbu devlet
  vassalSinceTurn?: number;
  warJustifications?: WarJustification[];
  unlockedAchievements?: Record<string, number>; // achievementId -> year unlocked
  lastBudget: {
    landTax: number;
    consumptionTax: number;
    incomeTax: number;
    tariff: number;
    grossTax?: number;
    tradeExport: number;
    adminLoss: number;
    educationCost: number;
    healthCost: number;
    militaryCost: number;
    // askerî gider ayrıntısı (militaryCost bunların toplamıdır)
    armyUpkeep?: number;
    garrisonUpkeep?: number;
    fleetUpkeep?: number;
    merchantIncome?: number; // ticaret gemilerinin getirdiği gelir
    militaryBuildingUpkeep?: number;
    buildingUpkeep?: number; // askerî olmayan binaların bakımı (okul ve hastane hariç; onlar eğitim/sağlıkta)
    bureaucracyCost: number;
    debtInterest: number;
    totalExpenses?: number;
    net: number;
  };
  characters: Character[];
  factions: PoliticalFaction[];
  relations: Record<string, DiplomacyRelation>;
  personality: {
    aggression: number;
    reform: number;
    mercantile: number;
  };
}

export interface TechItem {
  id: string;
  name: string;
  category: 'sanayi' | 'tarim' | 'askeri' | 'toplum';
  era: 1 | 2 | 3 | 4;
  year?: number; // tarihsel yıl: ağaçtaki sütun ve erken araştırma cezası
  lane?: string; // ağaçtaki satır (dal)
  spheres?: CultureSphere[]; // yalnızca bu kültür alanlarındaki ülkeler araştırabilir
  cost: number;
  prereqs: string[];
  summary: string;
  unlocks?: string[];
  effects?: {
    industryMult?: number; // additive % e.g. 0.08
    grainMult?: number;
    marketAccess?: number;
    bureaucracy?: number;
    research?: number;
    combat?: number; // % bonus in tactical battle
    naval?: number; // % naval power bonus
    interestDelta?: number;
    autonomyCap?: number;
    health?: number;
    // toplumsal etkiler
    stabilityDrift?: number; // mevsimlik istikrar eğilimi
    unrestMod?: number; // mevsimlik huzursuzluk eğilimi (eksi iyidir)
    taxEffMod?: number; // vergi verimi %
    militaryLoyalty?: number;
    culture?: number; // kültür puanı/mevsim
    literacy?: number; // okuryazarlık artışına ek (mevsimlik puan)
    popGrowth?: number; // nüfus artışına ek (binde)
    orders?: number; // ek emir puanı
    acceptCultureDiscount?: number;
    manpower?: number; // asker kaynağı %
    garrisonCap?: number; // eyalet başına ek garnizon sınırı (kişi)
  };
}

export type CulturalIdeaCategory = 'anayasal' | 'egitim' | 'doktrin' | 'yurttaslik' | 'din' | 'iktisat';

export interface CulturalIdeaDef {
  id: string;
  category: CulturalIdeaCategory;
  tier: 1 | 2 | 3 | 4;
  spheres?: CultureSphere[]; // yalnızca bu kültür alanlarına açık fikir
  earliestYear?: number; // bu yıldan önce benimsenemez
  cost: number;
  prereqs: string[];
  defaultName: string;
  defaultSummary: string;
  unlocksLabel: string;
  effects: {
    culture?: number;
    research?: number;
    bureaucracy?: number;
    stabilityDrift?: number;
    unrestMod?: number;
    militaryLoyalty?: number;
    combat?: number;
    taxEffMod?: number;
    acceptCultureDiscount?: number; // % discount
    literacy?: number;
    popGrowth?: number;
    orders?: number;
  };
  nationFlavors?: Record<string, { name: string; summary: string }>;
  sphereFlavors?: Partial<Record<CultureSphere, { name: string; summary: string }>>;
}

// ---------- Faz 5B: Paradox-Style AI Tactical Battle Layer ----------

export type BattleFormationId =
  | 'balanced_line'
  | 'flank_cavalry'
  | 'artillery_barrage'
  | 'defense_square';

export type BattlePhase = 'setup' | 'fire' | 'shock' | 'pursuit' | 'finished';

export interface BattleModifierItem {
  label: string;
  value: number; // percentage modifier, e.g. +14 or -8
}

export interface BattleRegimentSnapshot {
  id: string;
  sourceRegimentId: string;
  type: Regiment['type'];
  name: string;
  manpower: number;
  maxManpower: number;
  morale: number;
  routed: boolean;
}

export interface BattleDecisionOption {
  id: string;
  label: string;
  summary: string;
  riskNote: string;
  attPowerDelta: number;
  defPowerDelta: number;
  attMoraleDelta: number;
  defMoraleDelta: number;
  attCasMult: number;
  defCasMult: number;
}

export interface BattleDecisionPrompt {
  id: string;
  phase: Exclude<BattlePhase, 'setup' | 'finished'>;
  title: string;
  description: string;
  options: BattleDecisionOption[];
}

export interface BattleState {
  id: string;
  provinceId: string;
  provinceName: string;
  terrain: TerrainType;
  season: Season;
  hasRiver: boolean;
  hasFort: boolean;
  attackerId: string;
  defenderId: string;
  attackerArmyId: string;
  defenderArmyId: string | null;
  attackerCmdName: string;
  attackerCmdMartial: number;
  defenderCmdName: string;
  defenderCmdMartial: number;
  attackerFormation: BattleFormationId | null;
  defenderFormation: BattleFormationId;
  phase: BattlePhase;
  round: number;
  maxRounds: number;
  attackerMorale: number; // 0-100
  defenderMorale: number; // 0-100
  attackerInitialMp: number;
  defenderInitialMp: number;
  attackerRegiments: BattleRegimentSnapshot[];
  defenderRegiments: BattleRegimentSnapshot[];
  attackerModifiers: BattleModifierItem[];
  defenderModifiers: BattleModifierItem[];
  attackerBonusRoll: number;
  defenderBonusRoll: number;
  pendingDecision: BattleDecisionPrompt | null;
  decisionTriggeredPhases: string[];
  log: string[];
  finished: boolean;
  winner: 'attacker' | 'defender' | null;
  retreated?: boolean;
  isAmphibious?: boolean;
  amphibiousNote?: string;
  isSimulation?: boolean;
}

export interface ChronicleEvent {
  id: string;
  year: number;
  season: Season;
  category: 'politika' | 'ekonomi' | 'toplum' | 'savas' | 'diplomasi' | 'tarih' | 'somurge' | 'istihbarat';
  text: string;
}

export interface EventConditions {
  minLiteracy?: number;
  minBureaucracy?: number;
  minStability?: number;
  maxStability?: number;
  minTechs?: number;
  techs?: string[];
  government?: GovernmentType[];
  atWar?: boolean;
  minIndustry?: number; // maden + atölye + fabrika + çelik seviyeleri toplamı
  hasTrait?: string;
  notTrait?: string;
  minPrestige?: number;
}

export interface DecisionCard {
  id: string;
  title: string;
  yearMin: number;
  yearMax: number;
  nationId?: string;
  nationIds?: string[]; // birden çok ülke
  forTiers?: number[]; // yalnız bu gelişmişlik düzeyindeki ülkeler (genel yollar)
  excludeNations?: string[]; // genel yollarda kendi yolu olan ülkeler hariç
  yearTarget?: number; // esnek zaman: bu yıla yaklaştıkça olasılık artar
  conditions?: EventConditions;
  path?: string; // ulusal yol kimliği (arayüzde adım listesi)
  step?: number; // yol içindeki sıra
  tierJump?: boolean; // gelişmişlik düzeyi atlama adımı
  requiresDecisionId?: string;
  requiresChoiceId?: string;
  chainLabel?: string;
  category: string;
  description: string;
  choices: Array<{
    id: string;
    label: string;
    summary: string;
    reform?: boolean; // reformcu seçenek (yapay zekânın reform eğilimi bunu öne çeker)
    ai?: number; // yapay zekâ için temel tercih ağırlığı
    postpone?: number; // seçilirse kart silinmez; bu kadar yıl sonra yeniden gelebilir
    apply: {
      cost?: number; // mevsimlik vergi gelirinin katı olarak bedel (eksi = kazanç); hazine yetmezse borç
      startReform?: { toTier: number; seasons: number; name: string };
      addTrait?: string;
      removeTrait?: string;
      bureaucracy?: number;
      unrestMinorities?: number;
      manpower?: number;
      relations?: Record<string, number>;
      treasury?: number;
      debt?: number;
      stability?: number;
      legitimacy?: number;
      prestige?: number;
      inflation?: number;
      unrestAll?: number;
      government?: GovernmentType;
      factionClout?: Partial<Record<IdeologyId, number>>;
      factionApproval?: Partial<Record<IdeologyId, number>>;
      literacy?: number;
      research?: number;
    };
  }>;
}

export interface TradeReport {
  capacity: number; // mal başına mevsimlik ticaret kapasitesi
  capacityParts: Array<{ label: string; value: number }>;
  imports: Partial<Record<GoodId, number>>;
  exports: Partial<Record<GoodId, number>>;
  stockDraw: Partial<Record<GoodId, number>>; // depodan karşılanan açık
  wantImports: Partial<Record<GoodId, number>>;
  wantExports: Partial<Record<GoodId, number>>;
  exportIncome: number;
  importCost: number;
  embargoesAgainst: number;
  embargoesImposed: number;
  tariffIncomeMult: number;
}

export interface WorldState {
  year: number;
  season: Season;
  turn: number;
  endYear: number;
  playerNationId: string;
  provinces: Record<string, Province>;
  nations: Record<string, Nation>;
  armies: Record<string, StrategicArmy>;
  wars: ActiveWar[];
  marketPrices: Record<GoodId, number>;
  priceHistory?: Record<GoodId, number[]>;
  weather?: WeatherState;
  weatherMultiplier?: number;
  triggeredDecisions: string[];
  pendingDecision: DecisionCard | null;
  activeBattle: BattleState | null; // eski tek muharebe (artık kullanılmıyor)
  fronts?: Front[]; // açık muharebeler ve kuşatmalar
  squadrons?: Record<string, Squadron>; // deniz bölgelerindeki filolar
  navalFronts?: NavalFront[]; // açık deniz muharebeleri
  gameOver?: GameOverState | null;
  endlessMode?: boolean;
  colonies?: Record<string, ColonyState>;
  discoveredEras?: Record<string, boolean>;
  incomingProposals?: DiplomaticProposal[];
  chronicle: ChronicleEvent[];
  lastTurnReport?: TurnReport | null; // oyuncu için son mevsimin özeti
  guaranteesSeeded?: boolean; // büyük güçlerin başlangıç garantileri kuruldu
  forces1790?: boolean; // başlangıç orduları 1790 hedeflerine getirildi
  tradeFill?: Record<GoodId, { importFill: number; exportFill: number }>; // önceki mevsimin dünya pazarı dolum oranları
  schemaVersion?: number; // kayıt biçimi sürümü (tek seferlik onarımlar için)
  armyScaleV2?: boolean; // birlikler tugay ölçeğine (5.000) taşındı
  advisorSnoozed?: Record<string, number>; // danışman önerisi anahtarı -> yeniden gösterileceği tur
  objectives?: ObjectiveState; // oyuncunun hedefleri (v0.22.6)
}

export interface ActiveObjective {
  id: string; // şablon kimliği
  startTurn: number;
  deadlineTurn: number;
  base: number; // başlangıç değeri
  target: number; // hedef değer
  param?: string; // eyalet, ülke kimliği ya da başlangıç düzeyi
  streak?: number; // art arda sağlanan mevsim (bütçe dengesi)
}

export interface ObjectiveState {
  active: ActiveObjective[];
  completed: Array<{ id: string; year: number; title: string }>;
  cooldown: Record<string, number>; // şablon -> yeniden seçilebileceği tur
}

export const SEASON_LABELS: Record<Season, string> = {
  kis: 'Kış',
  ilkbahar: 'İlkbahar',
  yaz: 'Yaz',
  sonbahar: 'Sonbahar',
};

export const SEASON_ORDER: Season[] = ['kis', 'ilkbahar', 'yaz', 'sonbahar'];

export const POP_CLASS_LABELS: Record<PopClass, string> = {
  peasant: 'Köylü',
  worker: 'İşçi',
  artisan: 'Zanaatkar',
  bourgeois: 'Burjuva',
  noble: 'Soylu',
  clergy: 'Ruhban',
  soldier: 'Asker',
  clerk: 'Memur & Aydın',
};

export const GOOD_LABELS: Record<GoodId, string> = {
  grain: 'Tahıl',
  wine: 'Şarap',
  timber: 'Kereste',
  coal: 'Kömür',
  iron: 'Demir',
  cotton: 'Pamuk',
  glass: 'Cam',
  rubber: 'Kauçuk',
  oil: 'Petrol',
  textiles: 'Tekstil',
  steel: 'Çelik',
  electricity: 'Elektrik',
  arms: 'Silah & Mühimmat',
  paper: 'Kağıt & Basın',
  luxury: 'Lüks Mal',
};

export const BUILDING_LABELS: Record<BuildingId, string> = {
  farm_estate: 'Büyük Çiftlik',
  sawmill: 'Kereste Hızarı',
  mine: 'Maden Ocağı',
  glassworks: 'Camhane',
  workshop: 'Manifaktür Atölyesi',
  steel_mill: 'Çelik Dökümhanesi',
  rubber_works: 'Kauçuk İşletmesi',
  oil_rig: 'Petrol Rafinerisi',
  power_plant: 'Elektrik Santrali',
  factory: 'Buharlı Fabrika',
  school: 'Devlet Okulu',
  university: 'Üniversite / Akademi',
  port: 'Ticaret Limanı',
  road: 'Yol / Şose',
  railway: 'Demiryolu Hattı',
  fortress: 'Yıldız Kale',
  printing_press: 'Matbaa & Gazete',
  hospital: 'Hastane & Hijyen',
  arsenal: 'Tophane / Arsenal',
  shipyard: 'Tersane',
  barracks: 'Kışla',
  granary: 'Tahıl Ambarı',
  canal: 'Kanal',
  customs_house: 'Gümrük Binası',
  bank: 'Banka ve Borsa',
  telegraph_office: 'Telgraf İstasyonu',
  chemical_plant: 'Kimya Tesisi',
  place_of_worship: 'İbadethane',
  opera_house: 'Opera ve Tiyatro',
  museum_library: 'Müze ve Kütüphane',
  police_station: 'Jandarma Karakolu',
  cotton_plantation: 'Pamuk Plantasyonu',
  vineyard: 'Bağ ve Şaraphane',
  workers_housing: 'İşçi Konutları',
  engineering_school: 'Mühendislik Okulu',
};

export const WEATHER_LABELS: Record<WeatherState, string> = {
  kurak: 'Kurak',
  normal: 'Normal',
  bereketli: 'Bereketli',
};

export const TERRAIN_LABELS: Record<TerrainType, string> = {
  plains: 'Ova',
  farmland: 'Tarım Havzası',
  forest: 'Orman',
  hills: 'Tepe',
  mountain: 'Dağlık / Geçit',
  coastal: 'Kıyı',
  urban: 'Büyük Kent',
};
