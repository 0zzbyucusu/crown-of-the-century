import { INDUSTRY_1790, PROVINCE_LIT_1790, PROVINCE_POP_1790, TIER_MARKET } from './history1790';

// Nüfus 1790 verisine göre değişince, piyasaya katılan nüfustaki artışın tükettiği tahıl ve dokuma yerel
// üretimle karşılanır (köylü tarımı ve el tezgâhı); böylece kişi başı gıda ve giyim dengesi bozulmaz.
function scaleResources1790(res: Partial<Record<GoodId, number>>, oldPopK: number, newPopK: number, tier: number): Partial<Record<GoodId, number>> {
  const deltaM = Math.max(0, newPopK * (TIER_MARKET[tier] ?? 1) - oldPopK) / 1000; // milyon kişi
  const out: Partial<Record<GoodId, number>> = { ...res };
  if (deltaM > 0) {
    out.grain = Math.round(((out.grain ?? 0) + deltaM * 3.2) * 10) / 10; // pazara erişim kaybı payıyla
    out.textiles = Math.round(((out.textiles ?? 0) + deltaM * 1.7) * 10) / 10;
  }
  return out;
}
import { defaultNationTier, defaultRegionTier } from '../development';
import { BASE_PRICES } from './referenceData';
import { getRealWorldAtlas } from './realGeoAtlas';
import { WORLD_NATIONS_1790, WORLD_PROVINCES_1790, WorldNationSeed, WorldProvinceSeed } from './world1790Seeds';
import { GoodId, Nation, PopGroup, Province, ProvinceBuilding, StrategicArmy, WorldState } from '../types';
import { NATION_FACTIONS, getDefaultFactions } from './historicalFigures';

const START_TECHS: Record<string, string[]> = {
  // 1790'da yaygın olan teknikler (v0.21): Britanya sanayide önde; Fransa topçu, bilim ve kanalda;
  // Prusya kameralist maliye ve patates; İsveç ve Danimarka bilim dernekleri ve bakır kaplı gemiler
  gbr: ['crop_rotation', 'seed_drill', 'spinning_mule', 'watt_engine', 'puddling', 'copper_sheathing', 'canal_engineering', 'carronade'],
  fra: ['gribeauval_artillery', 'scientific_societies', 'optical_glass', 'canal_engineering'],
  ned: ['double_entry_treasury', 'canal_engineering', 'crop_rotation', 'scientific_societies'],
  usa: ['crop_rotation', 'potato_cultivation'],
  pru: ['light_infantry', 'potato_cultivation', 'double_entry_treasury', 'crop_rotation'],
  aut: ['quarantine_medicine', 'gribeauval_artillery', 'potato_cultivation'],
  swe: ['scientific_societies', 'copper_sheathing'],
  den: ['scientific_societies', 'copper_sheathing'],
  sax: ['scientific_societies'],
  esp: ['copper_sheathing'],
  rus: ['copper_sheathing'],
  mys: ['sepoy_drill'],
  mar: ['sepoy_drill'],
  qng: ['terrace_irrigation'],
  jpn: ['terrace_irrigation'],
  dai: ['terrace_irrigation'],
  kor: ['terrace_irrigation'],
};
import {
  applyStartCabinet,
  applyStartCharacterDeaths,
  autoFillCabinet,
  ensureFactionStatesmen,
  refreshFactionLeaders,
  spawnHistoricalFigures,
} from '../government';

function emptyGoods(): Record<GoodId, number> {
  return {
    grain: 40,
    wine: 25,
    timber: 30,
    coal: 18,
    iron: 16,
    cotton: 12,
    glass: 8,
    rubber: 0,
    oil: 0,
    textiles: 14,
    steel: 4,
    electricity: 0,
    arms: 16,
    paper: 10,
    luxury: 8,
  };
}

function makePops(popTotalK: number, litBase: number, urbanFactor: number, unrestBase: number): PopGroup[] {
  const peasantPct = Math.max(0.32, 0.72 - urbanFactor * 0.4);
  const workerPct = 0.08 + urbanFactor * 0.24;
  const artisanPct = 0.09 + urbanFactor * 0.08;
  const bourgeoisPct = 0.03 + urbanFactor * 0.06;
  const clerkPct = 0.015 + urbanFactor * 0.03;
  const noblePct = 0.015;
  const clergyPct = 0.015;
  const soldierPct = Math.max(0.02, 1 - (peasantPct + workerPct + artisanPct + bourgeoisPct + clerkPct + noblePct + clergyPct));

  const mk = (
    popClass: PopGroup['popClass'],
    pct: number,
    litMod: number,
    sol: number,
    radMod: number,
    income: number
  ): PopGroup => ({
    popClass,
    size: Math.max(1, Math.round(popTotalK * pct)),
    literacy: Math.max(8, Math.min(96, Math.round(litBase + litMod))),
    standardOfLiving: sol,
    loyalty: Math.max(18, Math.min(92, Math.round(70 - unrestBase - radMod))),
    radicalism: Math.max(4, Math.min(85, Math.round(unrestBase + radMod))),
    avgIncome: income,
  });

  return [
    mk('peasant', peasantPct, -12, 8, 6, 4),
    mk('worker', workerPct, -4, 7, 12, 6),
    mk('artisan', artisanPct, 8, 10, 8, 10),
    mk('bourgeois', bourgeoisPct, 28, 15, 10, 28),
    mk('clerk', clerkPct, 36, 12, 6, 16),
    mk('noble', noblePct, 38, 18, -10, 46),
    mk('clergy', clergyPct, 34, 14, -4, 22),
    mk('soldier', soldierPct, 0, 9, 2, 7),
  ];
}

function splitMix(raw: string, fallbackMinor = 'Diğer'): Array<{ name: string; pct: number }> {
  const parts = raw.split('/').map((s) => s.trim()).filter(Boolean);
  if (parts.length <= 1) return [{ name: parts[0] ?? fallbackMinor, pct: 92 }, { name: fallbackMinor, pct: 8 }];
  if (parts.length === 2) return [{ name: parts[0], pct: 62 }, { name: parts[1], pct: 38 }];
  return [{ name: parts[0], pct: 50 }, { name: parts[1], pct: 30 }, { name: parts[2], pct: 20 }];
}

function getCultureMix(seed: WorldProvinceSeed): Array<{ name: string; pct: number }> {
  if (seed.id === 'brittany') return [{ name: 'Bretonca', pct: 64 }, { name: 'Fransızca', pct: 36 }];
  if (seed.id === 'flandre') return [{ name: 'Fransızca', pct: 72 }, { name: 'Flamanca', pct: 28 }];
  if (seed.id === 'lorraine') return [{ name: 'Fransızca', pct: 58 }, { name: 'Almanca', pct: 42 }];
  if (['languedoc', 'provence', 'aquitaine', 'auvergne'].includes(seed.id)) {
    return [{ name: 'Oksitanca', pct: 52 }, { name: 'Fransızca', pct: 48 }];
  }
  if (seed.id === 'pyrenees') return [{ name: 'Baskça', pct: 56 }, { name: 'Fransızca', pct: 44 }];
  if (seed.id === 'switzerland') return [{ name: 'Almanca', pct: 66 }, { name: 'Fransızca', pct: 24 }, { name: 'İtalyanca', pct: 10 }];
  return splitMix(seed.culture);
}

function getReligionMix(seed: WorldProvinceSeed): Array<{ name: string; pct: number }> {
  if (seed.id === 'ile_de_france') return [{ name: 'Katolik', pct: 74 }, { name: 'Laik / Aydınlanmacı', pct: 20 }, { name: 'Protestan', pct: 6 }];
  if (seed.id === 'switzerland') return [{ name: 'Protestan', pct: 58 }, { name: 'Katolik', pct: 42 }];
  return splitMix(seed.religion, 'Azınlık');
}

function getInitialBuildings(seed: WorldProvinceSeed): ProvinceBuilding[] {
  const b: ProvinceBuilding[] = [{ id: 'farm_estate', level: 1 }];
  if (['ile_de_france', 'london', 'holland', 'austria', 'brandenburg', 'philadelphia', 'istanbul', 'stpetersburg', 'beijing', 'edo'].includes(seed.id)) {
    b.push({ id: 'university', level: 1 }, { id: 'printing_press', level: 1 }, { id: 'workshop', level: 2 });
  }
  if (['midlands', 'flandre', 'rhineland', 'silesia', 'bohemia'].includes(seed.id)) {
    b.push({ id: 'mine', level: 2 }, { id: 'factory', level: 1 });
  } else if ((seed.resources.coal ?? 0) >= 10 || (seed.resources.iron ?? 0) >= 10) {
    b.push({ id: 'mine', level: 1 });
  }
  if (['lyon', 'lombardy', 'catalonia', 'normandy', 'shanghai', 'canton', 'bursa', 'bengal', 'kyoto'].includes(seed.id)) {
    b.push({ id: 'workshop', level: 1 }, { id: 'school', level: 1 });
  }
  if (['lorraine', 'brabant', 'piedmont', 'flandre', 'pyrenees', 'serbia', 'erzurum', 'crimea', 'kabul', 'east_prussia'].includes(seed.id)) {
    b.push({ id: 'fortress', level: 1 });
  }
  if (seed.hasPort && (seed.isCapital || ['provence', 'aquitaine', 'normandy', 'brittany', 'izmir', 'canton', 'shanghai', 'bengal', 'bombay', 'madras', 'newyork', 'boston', 'cuba', 'brazil_rio', 'batavia'].includes(seed.id))) {
    b.push({ id: 'port', level: 1 });
  }
  // 1790 sanayi verisi: bu eyaletlerde maden, atölye ve fabrika tarihe göre yazılır
  const ind = INDUSTRY_1790[seed.id];
  if (ind) {
    const rest = b.filter((x) => x.id !== 'mine' && x.id !== 'workshop' && x.id !== 'factory');
    return [...rest, ...ind.map((x) => ({ ...x }))];
  }
  return b;
}

function mkNation(
  seed: WorldNationSeed,
  overrides?: Partial<{
    treasury: number;
    debt: number;
    inflation: number;
    stability: number;
    legitimacy: number;
    prestige: number;
    characters: Nation['characters'];
    factions: Nation['factions'];
    taxCode: string;
    constitution: string;
    church: string;
  }>
): Nation {
  const id = seed.id;
  const defaultChars: Nation['characters'] = [
    {
      id: `r_${id}`,
      name: seed.rulerName,
      title: seed.rulerTitle,
      role: 'ruler',
      age: 42,
      health: 78,
      admin: seed.isMajor ? 7 : 5,
      martial: seed.isMajor ? 6 : 5,
      diplomacy: seed.isMajor ? 7 : 5,
      stewardship: seed.isMajor ? 6 : 5,
      loyalty: 100,
      ideology: seed.government === 'republic' ? 'liberal' : 'royalist',
      traits: [seed.isMajor ? 'Büyük Güç' : 'Geleneksel'],
      alive: true,
    },
  ];

  const isOtt = id === 'ott';
  const isRus = id === 'rus';
  const isQng = id === 'qng';
  const isUsa = id === 'usa';

  return {
    id,
    name: seed.name,
    shortName: seed.shortName,
    color: seed.color,
    accentColor: seed.accentColor,
    flagCode: seed.flagCode,
    government: seed.government,
    dynastyName: seed.dynastyName,
    capitalProvinceId: seed.capitalProvinceId,
    treasury: overrides?.treasury ?? (seed.isMajor ? 300 : 160),
    debt: overrides?.debt ?? (seed.isMajor ? 380 : 120),
    interestRate: id === 'fra' ? 7.5 : id === 'gbr' ? 4.2 : isOtt ? 6.8 : isQng ? 3.5 : 5.5,
    inflation: overrides?.inflation ?? (isOtt ? 5.2 : seed.isMajor ? 3.0 : 2.5),
    stability: overrides?.stability ?? (isQng ? 74 : isUsa ? 78 : 64),
    legitimacy: overrides?.legitimacy ?? (isQng || isRus || isOtt ? 82 : 72),
    prestige: overrides?.prestige ?? (seed.isMajor ? 72 : 34),
    bureaucracyEfficiency: id === 'gbr' ? 76 : id === 'pru' ? 78 : id === 'fra' ? 54 : isQng ? 68 : isOtt ? 50 : isRus ? 52 : isUsa ? 72 : 58,
    researchPoints: 0,
    activeTechId: id === 'fra' ? 'metric_system' : id === 'gbr' ? 'puddling' : isUsa ? 'cotton_gin' : id === 'pru' ? 'column_tactics' : 'crop_rotation',
    // 1790'da zaten kullanılan teknolojiler (tarihe göre)
    unlockedTechs: START_TECHS[id] ?? [],
    taxPolicy: {
      landTax: id === 'fra' ? 52 : isQng ? 38 : 45,
      consumptionTax: id === 'fra' ? 62 : 40,
      incomeTax: id === 'gbr' ? 35 : isUsa ? 22 : 15,
      tariff: isUsa ? 45 : 35,
      educationBudget: id === 'pru' || isUsa ? 55 : 32,
      healthBudget: 24,
      militaryBudget: id === 'pru' || isOtt || isRus ? 66 : 48,
      bureaucracyBudget: 40,
    },
    laws: {
      tax_code: overrides?.taxCode ?? (seed.government === 'republic' ? 'equal_land' : 'feudal_exempt'),
      constitution: overrides?.constitution ?? (seed.government === 'republic' ? 'democratic_republic' : seed.government === 'constitutional_monarchy' ? 'constitutional_charter' : 'absolutism'),
      church: overrides?.church ?? (isUsa || id === 'gbr' || id === 'pru' ? 'tolerance' : 'state_church'),
      education: id === 'pru' || isUsa ? 'public_primary' : 'religious_schools',
      press: id === 'gbr' || id === 'ned' || id === 'fra' || isUsa ? 'free_press' : 'royal_censor',
      trade_law: id === 'gbr' || id === 'ned' ? 'free_trade' : 'mercantilism',
      conscription: id === 'fra' ? 'levee_en_masse' : 'noble_mercenary',
    },
    goodsStock: emptyGoods(),
    goodsNet: {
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
    },
    lastBudget: {
      landTax: 0,
      consumptionTax: 0,
      incomeTax: 0,
      tariff: 0,
      tradeExport: 0,
      adminLoss: 0,
      educationCost: 0,
      healthCost: 0,
      militaryCost: 0,
      bureaucracyCost: 0,
      debtInterest: 0,
      net: 0,
    },
    characters: overrides?.characters ?? defaultChars,
    factions:
      (NATION_FACTIONS[id]?.map((f) => ({ ...f, leaderName: f.leaderName ?? '' })) as Nation['factions'] | undefined) ??
      overrides?.factions ??
      getDefaultFactions(seed.government, seed.rulerName).map((f) => ({ ...f, leaderName: f.leaderName ?? '' })),
    relations: {},
    personality: {
      // 0-100 ölçeği (yapay zekâ kodu 55/60 eşikleriyle karşılaştırır)
      aggression: id === 'fra' ? 80 : id === 'pru' || isRus ? 72 : isOtt ? 62 : 42,
      reform: id === 'fra' || isUsa ? 85 : id === 'gbr' ? 70 : isOtt ? 58 : 35,
      mercantile: id === 'gbr' || id === 'ned' || isUsa ? 92 : 50,
    },
  };
}

export function createInitialEuropeWorld(playerNationId = 'fra'): WorldState {
  const atlas = getRealWorldAtlas();

  const customOverrides: Record<string, Parameters<typeof mkNation>[1]> = {
    fra: {
      treasury: 180,
      debt: 1420,
      inflation: 8.5,
      stability: 44,
      legitimacy: 54,
      prestige: 84,
      characters: [
        { id: 'c_louis', name: 'XVI. Louis', title: 'Kral', role: 'ruler', age: 35, health: 82, admin: 4, martial: 3, diplomacy: 5, stewardship: 4, loyalty: 100, ideology: 'royalist', traits: ['Kararsız', 'Gelenekçi'], alive: true },
        { id: 'c_dauphin', name: 'Louis-Charles', title: 'Dauphin (Veliaht)', role: 'heir', age: 4, health: 90, admin: 3, martial: 2, diplomacy: 3, stewardship: 3, loyalty: 92, ideology: 'royalist', traits: ['Çocuk Veliaht'], alive: true },
        { id: 'c_lafayette', name: 'Marki de Lafayette', title: 'Ulusal Muhafız Komutanı', role: 'general', age: 32, health: 90, admin: 7, martial: 7, diplomacy: 8, stewardship: 6, loyalty: 76, ideology: 'liberal', traits: ['Anayasacı', 'Karizmatik'], alive: true },
        { id: 'c_napoleon', name: 'Napolyon Bonapart', title: 'Genç Topçu Subayı', role: 'general', age: 20, health: 96, admin: 9, martial: 10, diplomacy: 8, stewardship: 8, loyalty: 68, ideology: 'bonapartist', traits: ['Taktik Deha', 'Hırslı'], alive: true },
        { id: 'c_talleyrand', name: 'C. M. de Talleyrand', title: 'Başdiplomat', role: 'minister', age: 36, health: 80, admin: 8, martial: 3, diplomacy: 10, stewardship: 8, loyalty: 64, ideology: 'liberal', traits: ['Reelpolitik', 'Kurnaz'], alive: true },
        { id: 'c_robespierre', name: 'Maximilien Robespierre', title: 'Jakoben Önderi', role: 'leader', age: 31, health: 74, admin: 8, martial: 4, diplomacy: 5, stewardship: 6, loyalty: 40, ideology: 'jacobin', traits: ['Bozulmaz', 'Radikal'], alive: true },
      ],
      factions: [
        { id: 'royalist', name: 'Kralcılar & Soylular', leaderName: "Kont d'Artois", clout: 24, approval: 44, inGovernment: true, agenda: 'Tahtın mutlak yetkisini ve soylu ayrıcalıklarını koru.' },
        { id: 'clerical', name: 'Ruhban Meclisi', leaderName: 'Kardinal de Rohan', clout: 16, approval: 48, inGovernment: false, agenda: 'Kilise topraklarını ve dini eğitimi savun.' },
        { id: 'liberal', name: 'Jironden / Anayasacılar', leaderName: 'Lafayette & Mirabeau', clout: 32, approval: 66, inGovernment: true, agenda: 'Meşrutiyet, serbest piyasa ve eşit vergi.' },
        { id: 'jacobin', name: 'Jakoben Kulübü', leaderName: 'Robespierre', clout: 18, approval: 42, inGovernment: false, agenda: 'Cumhuriyet, tavan fiyat ve radikal reform.' },
        { id: 'labor', name: 'Sans-Culottes (Kentli Emek)', leaderName: 'Jacques Hébert', clout: 10, approval: 36, inGovernment: false, agenda: 'Ucuz ekmek, adil ücret ve halk denetimi.' },
      ],
      taxCode: 'feudal_exempt',
      constitution: 'constitutional_charter',
      church: 'state_church',
    },
    gbr: {
      treasury: 580,
      debt: 900,
      inflation: 2.4,
      stability: 78,
      legitimacy: 86,
      prestige: 94,
      characters: [
        { id: 'g_george', name: 'III. George', title: 'Kral', role: 'ruler', age: 51, health: 68, admin: 5, martial: 4, diplomacy: 6, stewardship: 6, loyalty: 100, ideology: 'royalist', traits: ['Gelenekçi'], alive: true },
        { id: 'g_prince', name: 'George (Galler Prensi)', title: 'Veliaht Prens', role: 'heir', age: 27, health: 90, admin: 4, martial: 3, diplomacy: 6, stewardship: 2, loyalty: 92, ideology: 'royalist', traits: ['Savurgan', 'Zevk Düşkünü'], alive: true },
        { id: 'g_pitt', name: 'William Pitt (Genç)', title: 'Başbakan', role: 'minister', age: 30, health: 78, admin: 9, martial: 5, diplomacy: 8, stewardship: 10, loyalty: 88, ideology: 'royalist', traits: ['Maliye Dehası'], alive: true },
        { id: 'g_well', name: 'Arthur Wellesley', title: 'Albay', role: 'general', age: 20, health: 94, admin: 7, martial: 9, diplomacy: 6, stewardship: 5, loyalty: 90, ideology: 'royalist', traits: ['Savunma Ustası'], alive: true },
      ],
      factions: [
        { id: 'royalist', name: 'Tory Partisi', leaderName: 'William Pitt', clout: 48, approval: 74, inGovernment: true, agenda: 'Deniz üstünlüğü ve güçlü maliye.' },
        { id: 'liberal', name: 'Whig Partisi', leaderName: 'Charles Fox', clout: 38, approval: 58, inGovernment: false, agenda: 'Ticari serbesti ve parlamento reformu.' },
        { id: 'labor', name: 'Sanayi İşçileri', leaderName: 'Thomas Paine', clout: 14, approval: 48, inGovernment: false, agenda: 'İşçi hakları ve temsil.' },
      ],
      taxCode: 'equal_land',
      constitution: 'constitutional_charter',
      church: 'tolerance',
    },
    ott: {
      treasury: 290,
      debt: 540,
      inflation: 5.4,
      stability: 58,
      legitimacy: 80,
      prestige: 76,
      characters: [
        { id: 'o_selim', name: 'III. Selim', title: 'Padişah', role: 'ruler', age: 28, health: 86, admin: 8, martial: 6, diplomacy: 7, stewardship: 7, loyalty: 100, ideology: 'liberal', traits: ['Nizam-ı Cedid'], alive: true },
        { id: 'o_mustafa', name: 'Şehzade Mustafa', title: 'Şehzade', role: 'heir', age: 10, health: 90, admin: 4, martial: 4, diplomacy: 3, stewardship: 3, loyalty: 92, ideology: 'royalist', traits: ['Kafes Eğitimi'], alive: true },
        { id: 'o_cezayirli', name: 'Cezayirli Gazi Hasan', title: 'Kaptan-ı Derya', role: 'admiral', age: 76, health: 52, admin: 6, martial: 9, diplomacy: 6, stewardship: 5, loyalty: 92, ideology: 'royalist', traits: ['Denizci'], alive: true },
      ],
      factions: [
        { id: 'royalist', name: 'Yeniçeri & Muhafazakarlar', leaderName: 'Ocak Ağaları', clout: 46, approval: 52, inGovernment: false, agenda: 'Kadim düzeni ve imtiyazları koru.' },
        { id: 'liberal', name: 'Nizam-ı Cedid Reformcuları', leaderName: 'III. Selim', clout: 34, approval: 74, inGovernment: true, agenda: 'Modern ordu, mühendishane ve mali ıslahat.' },
        { id: 'clerical', name: 'İlmiye Sınıfı', leaderName: 'Şeyhülislam', clout: 20, approval: 64, inGovernment: true, agenda: 'Geleneksel hukuk ve eğitim.' },
      ],
      taxCode: 'feudal_exempt',
      constitution: 'absolutism',
      church: 'tolerance',
    },
    rus: {
      treasury: 410,
      debt: 520,
      inflation: 4.2,
      stability: 68,
      legitimacy: 84,
      prestige: 86,
      characters: [
        { id: 'ru_cat', name: 'II. Katerina', title: 'Çariçe', role: 'ruler', age: 60, health: 68, admin: 9, martial: 7, diplomacy: 9, stewardship: 8, loyalty: 100, ideology: 'royalist', traits: ['Aydın Mutlakiyet'], alive: true },
        { id: 'ru_pavel', name: 'Pavel Petroviç', title: 'Veliaht Grandük', role: 'heir', age: 35, health: 90, admin: 5, martial: 6, diplomacy: 3, stewardship: 4, loyalty: 92, ideology: 'royalist', traits: ['Askeri Düzen Hayranı', 'Şüpheci'], alive: true },
        { id: 'ru_suvorov', name: 'Aleksandr Suvorov', title: 'Mareşal', role: 'general', age: 59, health: 74, admin: 6, martial: 10, diplomacy: 4, stewardship: 5, loyalty: 94, ideology: 'bonapartist', traits: ['Yenilmez'], alive: true },
      ],
      taxCode: 'feudal_exempt',
      constitution: 'absolutism',
      church: 'state_church',
    },
    qng: {
      treasury: 720,
      debt: 120,
      inflation: 1.8,
      stability: 78,
      legitimacy: 88,
      prestige: 90,
      characters: [
        { id: 'q_ql', name: 'Qianlong', title: 'İmparator', role: 'ruler', age: 78, health: 60, admin: 8, martial: 7, diplomacy: 7, stewardship: 9, loyalty: 100, ideology: 'royalist', traits: ['Altın Çağ'], alive: true },
        { id: 'q_yongyan', name: 'Prens Yongyan', title: 'Gizli Veliaht', role: 'heir', age: 29, health: 90, admin: 7, martial: 4, diplomacy: 5, stewardship: 7, loyalty: 92, ideology: 'royalist', traits: ['Tutumlu'], alive: true },
      ],
      taxCode: 'equal_land',
      constitution: 'absolutism',
      church: 'tolerance',
    },
    aut: {
      treasury: 320,
      debt: 780,
      inflation: 3.8,
      stability: 64,
      legitimacy: 82,
      prestige: 78,
      characters: [
        { id: 'a_leopold', name: 'II. Leopold', title: 'İmparator', role: 'ruler', age: 42, health: 76, admin: 8, martial: 5, diplomacy: 9, stewardship: 7, loyalty: 100, ideology: 'royalist', traits: ['Aydın Mutlakiyet'], alive: true },
        { id: 'a_franz', name: 'Arşidük Franz', title: 'Veliaht Arşidük', role: 'heir', age: 22, health: 90, admin: 6, martial: 4, diplomacy: 5, stewardship: 6, loyalty: 92, ideology: 'royalist', traits: ['Gelenekçi'], alive: true },
        { id: 'a_charles', name: 'Arşidük Karl', title: 'Mareşal', role: 'general', age: 19, health: 92, admin: 7, martial: 9, diplomacy: 6, stewardship: 5, loyalty: 92, ideology: 'royalist', traits: ['Taktisyen'], alive: true },
      ],
      taxCode: 'feudal_exempt',
      constitution: 'absolutism',
      church: 'state_church',
    },
    pru: {
      treasury: 310,
      debt: 340,
      inflation: 2.6,
      stability: 76,
      legitimacy: 84,
      prestige: 72,
      characters: [
        { id: 'p_fw2', name: 'II. Friedrich Wilhelm', title: 'Kral', role: 'ruler', age: 45, health: 75, admin: 6, martial: 6, diplomacy: 6, stewardship: 6, loyalty: 100, ideology: 'royalist', traits: ['Muhafazakar'], alive: true },
        { id: 'p_fw3', name: 'Friedrich Wilhelm', title: 'Veliaht Prens', role: 'heir', age: 19, health: 90, admin: 5, martial: 5, diplomacy: 4, stewardship: 6, loyalty: 92, ideology: 'royalist', traits: ['Temkinli'], alive: true },
        { id: 'p_blucher', name: 'Gebhard von Blücher', title: 'General', role: 'general', age: 47, health: 80, admin: 5, martial: 9, diplomacy: 5, stewardship: 4, loyalty: 88, ideology: 'bonapartist', traits: ['İleri!'], alive: true },
      ],
      taxCode: 'equal_land',
      constitution: 'absolutism',
      church: 'tolerance',
    },
    esp: {
      characters: [
        { id: 'e_carlos', name: 'IV. Carlos', title: 'Kral', role: 'ruler', age: 41, health: 80, admin: 3, martial: 3, diplomacy: 4, stewardship: 3, loyalty: 100, ideology: 'royalist', traits: ['Kararsız', 'Avcı'], alive: true },
        { id: 'e_fernando', name: 'Fernando (Asturias Prensi)', title: 'Veliaht Prens', role: 'heir', age: 5, health: 86, admin: 3, martial: 2, diplomacy: 2, stewardship: 2, loyalty: 90, ideology: 'royalist', traits: ['Çocuk Veliaht'], alive: true },
        { id: 'e_florida', name: 'Kont Floridablanca', title: 'Başbakan', role: 'minister', age: 61, health: 70, admin: 8, martial: 3, diplomacy: 7, stewardship: 7, loyalty: 84, ideology: 'royalist', traits: ['Aydınlanmış Reformcu'], alive: true },
      ],
      treasury: 240,
      debt: 620,
      inflation: 4.5,
      stability: 58,
      legitimacy: 72,
      prestige: 66,
      taxCode: 'feudal_exempt',
      constitution: 'absolutism',
      church: 'state_church',
    },
    usa: {
      treasury: 260,
      debt: 290,
      inflation: 2.8,
      stability: 80,
      legitimacy: 86,
      prestige: 62,
      characters: [
        { id: 'u_gw', name: 'George Washington', title: 'Başkan', role: 'ruler', age: 57, health: 82, admin: 8, martial: 9, diplomacy: 8, stewardship: 7, loyalty: 100, ideology: 'liberal', traits: ['Kurucu Baba'], alive: true },
        { id: 'u_ham', name: 'Alexander Hamilton', title: 'Hazine Bakanı', role: 'minister', age: 35, health: 86, admin: 9, martial: 6, diplomacy: 7, stewardship: 10, loyalty: 90, ideology: 'liberal', traits: ['Federalist Maliye'], alive: true },
      ],
      taxCode: 'equal_land',
      constitution: 'democratic_republic',
      church: 'tolerance',
    },
  };

  const nations: Record<string, Nation> = {};
  for (const seed of WORLD_NATIONS_1790) {
    nations[seed.id] = mkNation(seed, customOverrides[seed.id]);
    nations[seed.id].devTier = defaultNationTier(seed.id);
  }

  // Initialize mutual diplomatic relations across all 38 nations
  const ids = Object.keys(nations);
  for (const a of ids) {
    for (const b of ids) {
      if (a === b) continue;
      nations[a].relations[b] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
    }
  }
  const setRel = (a: string, b: string, score: number, trade = false, alliance = false) => {
    if (!nations[a] || !nations[b]) return;
    nations[a].relations[b] = { score, alliance, tradeAgreement: trade, embargo: false };
    nations[b].relations[a] = { score, alliance, tradeAgreement: trade, embargo: false };
  };
  setRel('fra', 'aut', -35);
  setRel('fra', 'gbr', -48);
  setRel('fra', 'pru', -28);
  setRel('fra', 'esp', 22, true);
  setRel('fra', 'pie', -20);
  setRel('fra', 'ned', 12, true);
  setRel('fra', 'usa', 58, true, true);
  setRel('fra', 'ott', 36, true);
  setRel('gbr', 'por', 65, true, true);
  setRel('gbr', 'ned', 45, true);
  setRel('gbr', 'usa', -18, true);
  setRel('gbr', 'mys', -55);
  setRel('gbr', 'mar', -30);
  setRel('aut', 'pru', -22);
  setRel('aut', 'bav', 30, true);
  setRel('aut', 'pie', 25);
  setRel('aut', 'ott', -40);
  setRel('rus', 'ott', -58);
  setRel('rus', 'swe', -32);
  setRel('rus', 'pol', -28);
  setRel('rus', 'qng', 10, true);
  setRel('ott', 'per', -24);
  setRel('qng', 'kor', 48, true);
  setRel('qng', 'dai', 18, true);
  setRel('jpn', 'ned', 16, true);

  // Build all ~110 real-world 1790 provinces with Natural Earth Voronoi paths & auto-neighbors
  const provinces: Record<string, Province> = {};
  for (const seed of WORLD_PROVINCES_1790) {
    // Oyun hesapları büyütmesiz koordinatı kullanır (çizim koordinatı yalnızca harita içindir)
    const center = atlas.provinceGameCenters?.[seed.id] ?? atlas.provinceCenters[seed.id] ?? [600, 310];
    const path = '';
    const kazaCount = atlas.kazaPaths?.[seed.id]?.length || 3;
    const neighbors = atlas.provinceNeighbors[seed.id] ?? [];
    const isUrban = seed.terrain === 'urban' || seed.isCapital === true;
    const urbanFactor = seed.terrain === 'urban' ? 0.62 : isUrban ? 0.36 : seed.hasPort ? 0.24 : 0.14;
    // 1790 tarihsel nüfus ve okuryazarlık (v0.20)
    const popK = PROVINCE_POP_1790[seed.id] ?? seed.popK;
    const lit = PROVINCE_LIT_1790[seed.id] ?? seed.literacy;
    const unrestBase = seed.id === 'ile_de_france' ? 38 : seed.ownerId === 'fra' ? 24 : seed.ownerId === 'pol' || seed.ownerId === 'ireland' ? 26 : 12;

    provinces[seed.id] = {
      id: seed.id,
      name: seed.name,
      capitalName: seed.capitalName,
      ownerId: seed.ownerId,
      controllerId: seed.ownerId,
      terrain: seed.terrain,
      regionGroup: seed.regionGroup,
      path,
      kazaCount,
      kazasLost: 0,
      cx: center[0],
      cy: center[1],
      neighbors,
      hasPort: seed.hasPort,
      hasRiver: seed.hasRiver,
      isCapital: !!seed.isCapital,
      isCoreOf: [seed.ownerId],
      arableLand: seed.terrain === 'farmland' ? 100 : seed.terrain === 'plains' ? 85 : seed.terrain === 'mountain' ? 28 : 55,
      resources: scaleResources1790(seed.resources, seed.popK, popK, defaultRegionTier(seed.id, seed.ownerId)),
      infrastructure: ['ile_de_france', 'london', 'holland', 'philadelphia', 'newyork', 'edo'].includes(seed.id) ? 68 : seed.terrain === 'mountain' ? 30 : 44,
      autonomy: seed.isCapital ? 10 : seed.ownerId === 'fra' ? 28 : seed.ownerId === 'ott' ? 38 : 24,
      unrest: unrestBase,
      pops: makePops(popK, lit, urbanFactor, unrestBase),
      regionTier: defaultRegionTier(seed.id, seed.ownerId),
      cultureMix: getCultureMix(seed),
      religionMix: getReligionMix(seed),
      buildings: getInitialBuildings(seed),
      educationAccess: Math.min(90, Math.round(lit * 1.1)),
      healthLevel: seed.id === 'ile_de_france' ? 46 : lit > 45 ? 58 : 44,
      importance: seed.importance,
    };
  }

  // Initial strategic armies along authentic 1790 global theaters
  const armies: Record<string, StrategicArmy> = {
    fra_nord: {
      id: 'fra_nord',
      name: 'Kuzey Ordusu (Armée du Nord)',
      ownerId: 'fra',
      provinceId: 'flandre',
      commanderId: 'c_lafayette',
      supply: 92,
      movedThisTurn: false,
      regiments: [
        { id: 'r1', type: 'infantry', name: '1. Hat Piyadesi', manpower: 2800, maxManpower: 3000, morale: 78, experience: 35 },
        { id: 'r2', type: 'infantry', name: '2. Ulusal Muhafız', manpower: 2600, maxManpower: 3000, morale: 82, experience: 28 },
        { id: 'r3', type: 'cavalry', name: 'Hüssar Süvari Alayı', manpower: 1100, maxManpower: 1200, morale: 80, experience: 40 },
        { id: 'r4', type: 'artillery', name: 'Gribeauval Bataryası', manpower: 800, maxManpower: 800, morale: 84, experience: 45 },
      ],
    },
    fra_rhine: {
      id: 'fra_rhine',
      name: 'Ren Ordusu (Armée du Rhin)',
      ownerId: 'fra',
      provinceId: 'lorraine',
      commanderId: 'c_napoleon',
      supply: 90,
      movedThisTurn: false,
      regiments: [
        { id: 'r5', type: 'infantry', name: 'Alsas Tümeni', manpower: 2900, maxManpower: 3000, morale: 82, experience: 42 },
        { id: 'r6', type: 'artillery', name: 'Auxonne Topçu Alayı', manpower: 800, maxManpower: 800, morale: 88, experience: 55 },
        { id: 'r7', type: 'guard', name: 'Elit Grenadiyer', manpower: 1900, maxManpower: 2000, morale: 86, experience: 52 },
      ],
    },
    fra_paris: {
      id: 'fra_paris',
      name: 'Paris Garnizonu',
      ownerId: 'fra',
      provinceId: 'ile_de_france',
      supply: 100,
      movedThisTurn: false,
      regiments: [
        { id: 'r8', type: 'infantry', name: 'Paris Muhafız Alayı', manpower: 2500, maxManpower: 3000, morale: 75, experience: 30 },
        { id: 'r9', type: 'cavalry', name: 'Kraliyet Ejderleri', manpower: 1000, maxManpower: 1200, morale: 78, experience: 35 },
      ],
    },
    aut_brabant: {
      id: 'aut_brabant',
      name: 'Brabant Habsburg Ordusu',
      ownerId: 'aut',
      provinceId: 'brabant',
      commanderId: 'a_charles',
      supply: 88,
      movedThisTurn: false,
      regiments: [
        { id: 'ra1', type: 'infantry', name: 'Avusturya Hat Alayı', manpower: 2700, maxManpower: 3000, morale: 76, experience: 40 },
        { id: 'ra2', type: 'cavalry', name: 'Bohemya Süvarisi', manpower: 1050, maxManpower: 1200, morale: 78, experience: 42 },
        { id: 'ra3', type: 'artillery', name: 'Viyana Sahra Topu', manpower: 750, maxManpower: 800, morale: 76, experience: 38 },
      ],
    },
    pru_rhine: {
      id: 'pru_rhine',
      name: 'Prusya Ren Kolordusu',
      ownerId: 'pru',
      provinceId: 'rhineland',
      commanderId: 'p_blucher',
      supply: 94,
      movedThisTurn: false,
      regiments: [
        { id: 'rp1', type: 'infantry', name: 'Brandenburg Piyadesi', manpower: 2900, maxManpower: 3000, morale: 86, experience: 58 },
        { id: 'rp2', type: 'cavalry', name: 'Prusya Hüssarları', manpower: 1150, maxManpower: 1200, morale: 84, experience: 55 },
        { id: 'rp3', type: 'artillery', name: 'Ren Bataryası', manpower: 780, maxManpower: 800, morale: 82, experience: 50 },
      ],
    },
    gbr_london: {
      id: 'gbr_london',
      name: 'Kraliyet Muhafız Tümeni',
      ownerId: 'gbr',
      provinceId: 'london',
      commanderId: 'g_well',
      supply: 100,
      movedThisTurn: false,
      regiments: [
        { id: 'rg1', type: 'guard', name: 'Soğukdere Muhafızları', manpower: 1950, maxManpower: 2000, morale: 86, experience: 54 },
        { id: 'rg2', type: 'infantry', name: 'Kırmızı Ceketliler', manpower: 2800, maxManpower: 3000, morale: 84, experience: 50 },
      ],
    },
    esp_cat: {
      id: 'esp_cat',
      name: 'Pireneler Ordusu',
      ownerId: 'esp',
      provinceId: 'catalonia',
      supply: 86,
      movedThisTurn: false,
      regiments: [
        { id: 're1', type: 'infantry', name: 'Kastilya Alayı', manpower: 2500, maxManpower: 3000, morale: 72, experience: 32 },
        { id: 're2', type: 'cavalry', name: 'İspanyol Süvarisi', manpower: 950, maxManpower: 1200, morale: 70, experience: 30 },
      ],
    },
    pie_turin: {
      id: 'pie_turin',
      name: 'Savoya Alpler Ordusu',
      ownerId: 'pie',
      provinceId: 'piedmont',
      supply: 90,
      movedThisTurn: false,
      regiments: [
        { id: 'rpi1', type: 'infantry', name: 'Piyemonte Alayı', manpower: 2400, maxManpower: 3000, morale: 74, experience: 36 },
      ],
    },
    ott_istanbul: {
      id: 'ott_istanbul',
      name: 'Asakir-i Hassa (İstanbul)',
      ownerId: 'ott',
      provinceId: 'istanbul',
      commanderId: 'o_cezayirli',
      supply: 92,
      movedThisTurn: false,
      regiments: [
        { id: 'ro1', type: 'guard', name: 'Yeniçeri Ortası', manpower: 2000, maxManpower: 2000, morale: 76, experience: 42 },
        { id: 'ro2', type: 'artillery', name: 'Topçu Ocağı', manpower: 780, maxManpower: 800, morale: 78, experience: 44 },
      ],
    },
    ott_danube: {
      id: 'ott_danube',
      name: 'Tuna Serhaddi Ordusu',
      ownerId: 'ott',
      provinceId: 'serbia',
      supply: 84,
      movedThisTurn: false,
      regiments: [
        { id: 'ro3', type: 'infantry', name: 'Rumeli Tümeni', manpower: 2600, maxManpower: 3000, morale: 74, experience: 38 },
        { id: 'ro4', type: 'cavalry', name: 'Sipahi Alayı', manpower: 1100, maxManpower: 1200, morale: 78, experience: 44 },
      ],
    },
    rus_south: {
      id: 'rus_south',
      name: 'Kırım & Tuna Ordusu',
      ownerId: 'rus',
      provinceId: 'crimea',
      commanderId: 'ru_suvorov',
      supply: 88,
      movedThisTurn: false,
      regiments: [
        { id: 'rr1', type: 'infantry', name: 'Rus Grenadiyerleri', manpower: 2900, maxManpower: 3000, morale: 84, experience: 54 },
        { id: 'rr2', type: 'cavalry', name: 'Kazak Süvarileri', manpower: 1150, maxManpower: 1200, morale: 82, experience: 52 },
        { id: 'rr3', type: 'artillery', name: 'Sahra Bataryası', manpower: 760, maxManpower: 800, morale: 80, experience: 48 },
      ],
    },
    qng_beijing: {
      id: 'qng_beijing',
      name: 'Sekiz Sancak Ordusu',
      ownerId: 'qng',
      provinceId: 'beijing',
      supply: 96,
      movedThisTurn: false,
      regiments: [
        { id: 'rq1', type: 'infantry', name: 'Sarı Sancak Piyadesi', manpower: 3000, maxManpower: 3000, morale: 76, experience: 40 },
        { id: 'rq2', type: 'cavalry', name: 'Mançu Süvarisi', manpower: 1200, maxManpower: 1200, morale: 78, experience: 46 },
      ],
    },
    usa_continental: {
      id: 'usa_continental',
      name: 'Birleşik Kıta Ordusu',
      ownerId: 'usa',
      provinceId: 'philadelphia',
      supply: 94,
      movedThisTurn: false,
      regiments: [
        { id: 'ru_us1', type: 'infantry', name: 'Kıta Piyade Alayı', manpower: 2400, maxManpower: 3000, morale: 80, experience: 48 },
      ],
    },
  };

  const world: WorldState = {
    year: 1790,
    season: 'kis',
    turn: 1,
    endYear: 1900,
    playerNationId: nations[playerNationId] ? playerNationId : 'fra',
    provinces,
    nations,
    armies,
    wars: [],
    marketPrices: { ...BASE_PRICES },
    priceHistory: Object.fromEntries(
      Object.entries(BASE_PRICES).map(([k, v]) => [k, [v]])
    ) as Record<GoodId, number[]>,
    weather: 'normal',
    weatherMultiplier: 1,
    triggeredDecisions: [],
    pendingDecision: null,
    activeBattle: null,
    fronts: [],
    chronicle: [
      {
        id: 'init_1',
        year: 1790,
        season: 'kis',
        category: 'tarih',
        text: '1790 Kış — Crown of the Century: 39 devlet ve 137 tarihi eyaletle yeni çağ başlıyor.',
      },
    ],
  };

  // Siyaset kurulumu: tarihî karakterler, 1790 kabineleri, her grubun devlet adamı
  spawnHistoricalFigures(world, false);
  for (const n of Object.values(world.nations)) {
    applyStartCharacterDeaths(n);
    ensureFactionStatesmen(world, n);
    applyStartCabinet(n);
    autoFillCabinet(world, n, true);
    // 1790 kabinesi ilk yıl görevde kalır
    n.cabinetLocks = { chancellor: world.turn + 4, treasurer: world.turn + 4, foreign: world.turn + 4, interior: world.turn + 4 };
    refreshFactionLeaders(n);
    if (n.government === 'constitutional_monarchy') {
      n.nextElectionYear = n.id === 'fra' ? 1791 : n.id === 'gbr' ? 1796 : 1791 + Math.floor(Math.random() * 5);
    }
  }
  return world;
}
