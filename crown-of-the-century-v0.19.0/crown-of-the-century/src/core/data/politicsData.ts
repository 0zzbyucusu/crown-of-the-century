import { EXTRA_NAME_POOLS, NATION_NAME_POOL } from './historicalFigures';
import {
  CabinetSlot,
  GovernmentProfile,
  GovernmentType,
  IdeologyId,
  LawCategory,
  Nation,
  RulingOption,
} from '../types';

export const GOVERNMENT_PROFILES: Record<GovernmentType, GovernmentProfile> = {
  absolute_monarchy: {
    id: 'absolute_monarchy',
    label: 'Mutlak Monarşi',
    shortLabel: 'Mutlakiyet',
    family: 'monarchy',
    description: 'Egemenlik tek hanedanda toplanır; hızlı karar alınır ancak reform ve halk baskısı yüksektir.',
    pros: ['+8 Meşruiyet hedefi', '+0,6 İstikrar eğilimi', 'Monarşilerle diplomatik uyum'],
    cons: ['-%4 Vergi verimi', '-1 Bilim', '+0,4 Huzursuzluk baskısı'],
    ordersMod: 0,
    taxEffMod: -4,
    stabilityDrift: 0.6,
    legitimacyTargetMod: 8,
    researchMod: -1,
    unrestMod: 0.4,
    armyMoraleMod: 1,
    coupSensitivity: 1.0,
    survivalRule: 'Yaşayan hanedan veliahtı yoksa hükümdar vefatında oyun biter.',
  },
  constitutional_monarchy: {
    id: 'constitutional_monarchy',
    label: 'Meşruti Monarşi',
    shortLabel: 'Meşrutiyet',
    family: 'monarchy',
    description: 'Taç anayasa ve meclisle dengelenir; ticaret, bilim ve iç barış açısından dengeli bir yapı sunar.',
    pros: ['+1 Emir Puanı', '+%4 Vergi verimi', '+1 Bilim', '-0,3 Huzursuzluk'],
    cons: ['-%2 Meşruiyet (gelenekçiler)', 'Koalisyon dengesi hassastır'],
    ordersMod: 1,
    taxEffMod: 4,
    stabilityDrift: 0.2,
    legitimacyTargetMod: -2,
    researchMod: 1,
    unrestMod: -0.3,
    armyMoraleMod: 0,
    coupSensitivity: 0.92,
    survivalRule: 'Hanedan veraseti devam eder; veliaht yoksa oyun biter.',
  },
  republic: {
    id: 'republic',
    label: 'Cumhuriyet',
    shortLabel: 'Cumhuriyet',
    family: 'republic',
    description: 'Egemenlik seçilmiş meclis ve partilerdedir; bilim ve yurttaş enerjisi yüksek, seçim riski gerçektir.',
    pros: ['+1 Emir Puanı', '+3 Bilim', '+%2 Vergi verimi', 'Veraset krizi yok'],
    cons: ['-0,4 İstikrar eğilimi', 'Her 4 yılda seçim riski', 'Monarşilerden sert tepki'],
    ordersMod: 1,
    taxEffMod: 2,
    stabilityDrift: -0.4,
    legitimacyTargetMod: -4,
    researchMod: 3,
    unrestMod: 0.1,
    armyMoraleMod: 1,
    coupSensitivity: 1.05,
    survivalRule: 'Her 4 yılda genel seçim yapılır; %50 altı destek oyunu bitirir.',
  },
  empire: {
    id: 'empire',
    label: 'İmparatorluk',
    shortLabel: 'İmparatorluk',
    family: 'empire',
    description: 'Güçlü merkezi yürütme ve askeri otoriteye dayalı genişleme düzeni.',
    pros: ['+1 Emir Puanı', '+%6 Vergi verimi', '+3 Ordu morali eğilimi'],
    cons: ['-%4 Meşruiyet', '+0,5 Huzursuzluk', 'Yüksek darbe hassasiyeti'],
    ordersMod: 1,
    taxEffMod: 6,
    stabilityDrift: 0.1,
    legitimacyTargetMod: -4,
    researchMod: 0,
    unrestMod: 0.5,
    armyMoraleMod: 3,
    coupSensitivity: 1.12,
    survivalRule: 'Hanedan devamlılığı ve güçlü ordu sadakati zorunludur.',
  },
};

export const GOVERNMENT_RELATION_MATRIX: Record<GovernmentType, Record<GovernmentType, number>> = {
  absolute_monarchy: {
    absolute_monarchy: 10,
    constitutional_monarchy: 2,
    empire: 4,
    republic: -18,
  },
  constitutional_monarchy: {
    absolute_monarchy: -8,
    constitutional_monarchy: 12,
    empire: -4,
    republic: 8,
  },
  republic: {
    absolute_monarchy: -22,
    constitutional_monarchy: -6,
    empire: -16,
    republic: 16,
  },
  empire: {
    absolute_monarchy: -6,
    constitutional_monarchy: -8,
    empire: 6,
    republic: -14,
  },
};

export interface RulingTransitionMeta {
  turns: number;
  treasuryCost: number;
  emirCost: number;
  minYear: number;
  minFavoredClout: number;
  minFavoredApproval: number;
  minStability: number;
  minMilitaryLoyalty: number;
}

export function getTransitionDuration(
  fromGov: GovernmentType,
  toGov: GovernmentType,
  targetKind: 'dynasty' | 'party'
): number {
  if (fromGov === toGov) return 2;
  const radical =
    (fromGov === 'republic' && toGov !== 'republic') ||
    (fromGov !== 'republic' && toGov === 'republic');
  if (radical) return 4;
  return targetKind === 'dynasty' && fromGov === 'absolute_monarchy' && toGov === 'empire' ? 3 : 3;
}

export function parseEraMinYear(eraHint: string): number {
  const m = eraHint.match(/\b(17\d\d|18\d\d|19\d\d)\b/);
  return m ? Number(m[1]) : 1790;
}

export function getRulingTransitionMeta(
  opt: RulingOption,
  currentGov: GovernmentType
): RulingTransitionMeta {
  const turns = getTransitionDuration(currentGov, opt.preferredGovernment, opt.kind);
  const minYear = parseEraMinYear(opt.eraHint);
  const radical = turns === 4;
  return {
    turns,
    treasuryCost: radical ? 220 : turns === 3 ? 160 : 110,
    emirCost: radical ? 2 : 1,
    minYear,
    minFavoredClout: radical ? 18 : 14,
    minFavoredApproval: radical ? 48 : 42,
    minStability: radical ? 38 : 32,
    minMilitaryLoyalty: opt.preferredGovernment === 'empire' ? 58 : radical ? 50 : 42,
  };
}

export const LAW_GOV_COMPATIBILITY: Record<
  LawCategory['id'],
  Record<string, { alignsWith: GovernmentType[]; clashesWith: GovernmentType[]; linkNote: string }>
> = {
  tax_code: {
    feudal_exempt: {
      alignsWith: ['absolute_monarchy'],
      clashesWith: ['republic', 'constitutional_monarchy'],
      linkNote: 'Soyluları korur ama vergi tabanını daraltır; ekonomi ve işçi memnuniyetini baskılar.',
    },
    equal_land: {
      alignsWith: ['constitutional_monarchy', 'empire'],
      clashesWith: ['absolute_monarchy'],
      linkNote: 'Vergi adaletini artırır, bütçe verimini yükseltir.',
    },
    progressive_income: {
      alignsWith: ['republic'],
      clashesWith: ['absolute_monarchy'],
      linkNote: 'Gelir eşitsizliğini düşürür; yüksek gelirlilerin tepkisini çeker.',
    },
  },
  constitution: {
    absolutism: {
      alignsWith: ['absolute_monarchy', 'empire'],
      clashesWith: ['republic', 'constitutional_monarchy'],
      linkNote: 'Yönetim gücünü merkezde toplar; liberal ve cumhuriyetçi hizipleri radikalleştirir.',
    },
    constitutional_charter: {
      alignsWith: ['constitutional_monarchy'],
      clashesWith: ['absolute_monarchy'],
      linkNote: 'Meclis ve taht dengesini kurar; meşrutiyet geçişiyle doğrudan uyumludur.',
    },
    democratic_republic: {
      alignsWith: ['republic'],
      clashesWith: ['absolute_monarchy', 'empire'],
      linkNote: 'Halk egemenliğini güçlendirir; komşu monarşilerde temkin yaratır.',
    },
  },
  church: {
    state_church: {
      alignsWith: ['absolute_monarchy'],
      clashesWith: ['republic'],
      linkNote: 'Ruhban sadakatini artırır; bilim ve okuryazarlık artışını yavaşlatır.',
    },
    tolerance: {
      alignsWith: ['constitutional_monarchy', 'empire'],
      clashesWith: [],
      linkNote: 'Farklı inançlı eyaletlerde huzursuzluğu ve azınlık gerilimini azaltır.',
    },
    secular_state: {
      alignsWith: ['republic'],
      clashesWith: ['absolute_monarchy'],
      linkNote: 'Bilim ve eğitimi destekler; ruhban kesiminin memnuniyetini sert düşürür.',
    },
  },
  education: {
    religious_schools: {
      alignsWith: ['absolute_monarchy'],
      clashesWith: ['republic'],
      linkNote: 'Düşük bütçe yükü; araştırma hızı ve modern okuryazarlık zayıf kalır.',
    },
    public_primary: {
      alignsWith: ['constitutional_monarchy', 'republic'],
      clashesWith: [],
      linkNote: 'Toplum okuryazarlığını ve orta vadeli bilim üretimini büyütür.',
    },
    polytechnic_system: {
      alignsWith: ['empire', 'republic', 'constitutional_monarchy'],
      clashesWith: [],
      linkNote: 'Sanayi, mühendislik ve askeri teknoloji hızını doğrudan besler.',
    },
  },
  press: {
    royal_censor: {
      alignsWith: ['absolute_monarchy', 'empire'],
      clashesWith: ['republic'],
      linkNote: 'Kısa vadede kontrol sağlar ama araştırma ve liberal desteği düşürür.',
    },
    licensed_press: {
      alignsWith: ['constitutional_monarchy'],
      clashesWith: [],
      linkNote: 'Denetimli kamuoyu; istikrar ve bilim arasında dengeli orta yol.',
    },
    free_press: {
      alignsWith: ['republic', 'constitutional_monarchy'],
      clashesWith: ['absolute_monarchy'],
      linkNote: 'Araştırma hızına +2,5 katkı verir; muhalefet eleştirisini görünür kılar.',
    },
  },
  trade_law: {
    mercantilism: {
      alignsWith: ['absolute_monarchy', 'empire'],
      clashesWith: [],
      linkNote: 'İç üreticiyi korur; gümrük gelirini ve devlet kontrolünü öne çıkarır.',
    },
    continental_blockade: {
      alignsWith: ['empire'],
      clashesWith: ['constitutional_monarchy'],
      linkNote: 'Savaş ekonomisi baskısı kurar; ticari diplomasiyi ve liberalleri zedeler.',
    },
    free_trade: {
      alignsWith: ['constitutional_monarchy', 'republic'],
      clashesWith: [],
      linkNote: 'Ticaret akışını hızlandırır; burjuvazi ve liman eyaletlerini güçlendirir.',
    },
  },
  conscription: {
    noble_mercenary: {
      alignsWith: ['absolute_monarchy'],
      clashesWith: ['republic'],
      linkNote: 'Soyluları memnun eder; büyük savaşlarda insan gücü sınırlı kalır.',
    },
    levee_en_masse: {
      alignsWith: ['republic', 'empire'],
      clashesWith: ['absolute_monarchy'],
      linkNote: 'Ordu kapasitesini büyütür; köylü ve işçi huzursuzluğunu artırır.',
    },
    reserve_staff: {
      alignsWith: ['empire', 'constitutional_monarchy'],
      clashesWith: [],
      linkNote: 'Modern kurmay ve disiplin sağlar; ordu moralini ve verimini destekler.',
    },
  },
};

export const CABINET_SLOTS: Array<{
  id: CabinetSlot;
  label: string;
  statKey: 'admin' | 'stewardship' | 'diplomacy';
  effectLabel: string;
  detailNote: string;
}> = [
  {
    id: 'chancellor',
    label: 'Başbakan / Sadrazam',
    statKey: 'admin',
    effectLabel: 'Emir, istikrar ve meşruiyet',
    detailNote: 'Yönetim puanı 8+ ise +1 Emir sağlar; her mevsim istikrar eğilimini besler.',
  },
  {
    id: 'treasurer',
    label: 'Maliye Bakanı',
    statKey: 'stewardship',
    effectLabel: 'Vergi verimi ve bürokratik kaçak',
    detailNote: 'Maliye puanı doğrudan bütçe vergi verimini belirler (boş koltuk -%4 ceza).',
  },
  {
    id: 'interior',
    label: 'İçişleri Bakanı',
    statKey: 'admin',
    effectLabel: 'Bürokrasi, huzursuzluk ve Emir',
    detailNote: 'Bürokrasi verimini taşır; 8+ Yönetim puanı ekstra +1 Emir kazandırır.',
  },
  {
    id: 'foreign',
    label: 'Dışişleri Bakanı',
    statKey: 'diplomacy',
    effectLabel: 'Prestij ve ticari diplomasi',
    detailNote: 'Her mevsim prestij eğilimini ve dış ilişkilerdeki ağırlığı yükseltir.',
  },
];

export const RULING_OPTIONS_BY_NATION: Record<string, RulingOption[]> = {
  fra: [
    {
      id: 'fra_bourbon',
      name: 'Bourbon Hanedanı',
      kind: 'dynasty',
      eraHint: '1790 · Mutlak / Geleneksel Taht',
      description: 'Köklü kraliyet meşruiyeti ve soyluların desteği; reform baskısına ve kentli ayaklanmalara açıktır.',
      bonuses: ['+8 Meşruiyet', '+3 İstikrar eğilimi'],
      penalties: ['-%6 Vergi verimi', '+1.0 Huzursuzluk baskısı'],
      ordersMod: 0,
      taxEffMod: -6,
      stabilityMod: 3,
      researchMod: -1,
      unrestMod: 1.0,
      legitimacyMod: 8,
      preferredGovernment: 'absolute_monarchy',
      favoredIdeology: 'royalist',
    },
    {
      id: 'fra_orleans',
      name: 'Orléans Meşruti Kolu',
      kind: 'dynasty',
      eraHint: '1791–1848 · Burjuva Monarşisi',
      description: 'Anayasal güvence ve finans çevrelerinin desteğini birleştirir; radikaller ve koyu kralcılar hoşnutsuz kalır.',
      bonuses: ['+%8 Vergi verimi', '+1 Emir Puanı', '+2 Bilim'],
      penalties: ['-4 Meşruiyet', '+0.4 Huzursuzluk baskısı'],
      ordersMod: 1,
      taxEffMod: 8,
      stabilityMod: 1,
      researchMod: 2,
      unrestMod: 0.4,
      legitimacyMod: -4,
      preferredGovernment: 'constitutional_monarchy',
      favoredIdeology: 'liberal',
    },
    {
      id: 'fra_girondin',
      name: 'Jironden / Anayasal Parti',
      kind: 'party',
      eraHint: '1791+ · Ilımlı Cumhuriyet',
      description: 'Serbest ticaret, taşra burjuvazisi ve bilime dayalı ılımlı cumhuriyet çizgisi.',
      bonuses: ['+4 Bilim', '+%6 Vergi verimi', '+1 Emir Puanı'],
      penalties: ['-2 İstikrar eğilimi', 'Her 4 yılda seçim riski'],
      ordersMod: 1,
      taxEffMod: 6,
      stabilityMod: -2,
      researchMod: 4,
      unrestMod: 0.2,
      legitimacyMod: 0,
      preferredGovernment: 'republic',
      favoredIdeology: 'liberal',
    },
    {
      id: 'fra_jacobin',
      name: 'Jakoben Hareketi',
      kind: 'party',
      eraHint: '1792–1794 · Radikal Cumhuriyet',
      description: 'Merkezi disiplin, hızlı toplumsal dönüşüm ve sert düzen; yüksek iç gerilim doğurur.',
      bonuses: ['+2 Emir Puanı', '+%10 Vergi verimi'],
      penalties: ['-6 İstikrar eğilimi', '+1.6 Huzursuzluk baskısı'],
      ordersMod: 2,
      taxEffMod: 10,
      stabilityMod: -6,
      researchMod: 2,
      unrestMod: 1.6,
      legitimacyMod: -6,
      preferredGovernment: 'republic',
      favoredIdeology: 'jacobin',
    },
    {
      id: 'fra_bonaparte',
      name: 'Bonapartist Hanedan',
      kind: 'dynasty',
      eraHint: '1799+ · İmparatorluk Düzeni',
      description: 'Güçlü merkezi bürokrasi, hukuk reformu ve yüksek yürütme kapasitesi.',
      bonuses: ['+2 Emir Puanı', '+%12 Vergi verimi', '+4 İstikrar eğilimi'],
      penalties: ['-6 Meşruiyet (gelenekçiler)', '+0.6 Huzursuzluk baskısı'],
      ordersMod: 2,
      taxEffMod: 12,
      stabilityMod: 4,
      researchMod: 1,
      unrestMod: 0.6,
      legitimacyMod: -6,
      preferredGovernment: 'empire',
      favoredIdeology: 'bonapartist',
    },
    {
      id: 'fra_labor',
      name: 'Cumhuriyetçi Emek Cephesi',
      kind: 'party',
      eraHint: '1848+ · Sosyal Cumhuriyet',
      description: 'Kentli işçiler ve köylüler arasında geniş destek; mali verim ve sermaye güveni sınırlı kalır.',
      bonuses: ['-1.2 Huzursuzluk baskısı', '+3 Bilim'],
      penalties: ['-%8 Vergi verimi', '-3 İstikrar eğilimi'],
      ordersMod: 0,
      taxEffMod: -8,
      stabilityMod: -3,
      researchMod: 3,
      unrestMod: -1.2,
      legitimacyMod: 2,
      preferredGovernment: 'republic',
      favoredIdeology: 'labor',
    },
  ],
  gbr: [
    {
      id: 'gbr_hanover_tory',
      name: 'Hanover & Tory Hükümeti',
      kind: 'dynasty',
      eraHint: '1790 · Muhafazakar Parlamento',
      description: 'Sağlam kamu maliyesi ve köklü kraliyet dengesi.',
      bonuses: ['+%10 Vergi verimi', '+6 Meşruiyet', '+1 Emir Puanı'],
      penalties: ['+0.5 Huzursuzluk (işçi çevreleri)'],
      ordersMod: 1,
      taxEffMod: 10,
      stabilityMod: 3,
      researchMod: 1,
      unrestMod: 0.5,
      legitimacyMod: 6,
      preferredGovernment: 'constitutional_monarchy',
      favoredIdeology: 'royalist',
    },
    {
      id: 'gbr_whig',
      name: 'Whig Liberal Koalisyonu',
      kind: 'party',
      eraHint: '1800+ · Ticari Reform',
      description: 'Serbest ticaret, basın özgürlüğü ve parlamenter genişleme.',
      bonuses: ['+4 Bilim', '+1 Emir Puanı', '-0.5 Huzursuzluk'],
      penalties: ['-%4 Vergi verimi'],
      ordersMod: 1,
      taxEffMod: -4,
      stabilityMod: 1,
      researchMod: 4,
      unrestMod: -0.5,
      legitimacyMod: 2,
      preferredGovernment: 'constitutional_monarchy',
      favoredIdeology: 'liberal',
    },
    {
      id: 'gbr_chartist',
      name: 'Çartist İşçi Hareketi',
      kind: 'party',
      eraHint: '1838+ · Demokratik Reform',
      description: 'Genel oy hakkı ve sosyal refah talebi.',
      bonuses: ['-1.2 Huzursuzluk', '+3 Bilim'],
      penalties: ['-%8 Vergi verimi', '-4 İstikrar'],
      ordersMod: 0,
      taxEffMod: -8,
      stabilityMod: -4,
      researchMod: 3,
      unrestMod: -1.2,
      legitimacyMod: -4,
      preferredGovernment: 'republic',
      favoredIdeology: 'labor',
    },
  ],
  ott: [
    {
      id: 'ott_osmanoglu_nizam',
      name: 'Osmanoğlu · Nizam-ı Cedid',
      kind: 'dynasty',
      eraHint: '1790 · Reformcu Saray',
      description: 'Modern ordu, mühendishane ve mali ıslahat çizgisi.',
      bonuses: ['+1 Emir Puanı', '+3 Bilim', '+%6 Vergi verimi'],
      penalties: ['+0.9 Huzursuzluk (gelenekçi tepki)'],
      ordersMod: 1,
      taxEffMod: 6,
      stabilityMod: -1,
      researchMod: 3,
      unrestMod: 0.9,
      legitimacyMod: 4,
      preferredGovernment: 'absolute_monarchy',
      favoredIdeology: 'liberal',
    },
    {
      id: 'ott_osmanoglu_kadim',
      name: 'Osmanoğlu · Kadim Düzen',
      kind: 'dynasty',
      eraHint: '1790 · Geleneksel Denge',
      description: 'Ocak ve ilmiye dengesiyle istikrar sağlar ama modernleşmeyi yavaşlatır.',
      bonuses: ['+5 İstikrar', '+8 Meşruiyet'],
      penalties: ['-%8 Vergi verimi', '-2 Bilim'],
      ordersMod: 0,
      taxEffMod: -8,
      stabilityMod: 5,
      researchMod: -2,
      unrestMod: -0.4,
      legitimacyMod: 8,
      preferredGovernment: 'absolute_monarchy',
      favoredIdeology: 'royalist',
    },
    {
      id: 'ott_tanzimat',
      name: 'Tanzimat / Meşrutiyet Cephesi',
      kind: 'party',
      eraHint: '1839+ · Anayasal Islahat',
      description: 'Eşit vatandaşlık, hukuk reformu ve bürokratik merkezileşme.',
      bonuses: ['+2 Emir Puanı', '+%10 Vergi verimi', '+4 Bilim'],
      penalties: ['-4 Meşruiyet', '+0.7 Huzursuzluk'],
      ordersMod: 2,
      taxEffMod: 10,
      stabilityMod: -2,
      researchMod: 4,
      unrestMod: 0.7,
      legitimacyMod: -4,
      preferredGovernment: 'constitutional_monarchy',
      favoredIdeology: 'liberal',
    },
    {
      id: 'ott_young_turks',
      name: 'Genç Osmanlılar / İttihat',
      kind: 'party',
      eraHint: '1865+ · Cumhuriyetçi Hareket',
      description: 'Güçlü meclis ve ulusal modernleşme hedefi.',
      bonuses: ['+1 Emir Puanı', '+5 Bilim'],
      penalties: ['-5 İstikrar', 'Her 4 yılda seçim riski'],
      ordersMod: 1,
      taxEffMod: 4,
      stabilityMod: -5,
      researchMod: 5,
      unrestMod: 0.8,
      legitimacyMod: -6,
      preferredGovernment: 'republic',
      favoredIdeology: 'jacobin',
    },
  ],
  usa: [
    {
      id: 'usa_federalist',
      name: 'Federalist Parti',
      kind: 'party',
      eraHint: '1790 · Güçlü Merkez ve Maliye',
      description: 'Merkez bankası, gümrük koruması ve güçlü federal yönetim.',
      bonuses: ['+1 Emir Puanı', '+%10 Vergi verimi', '+2 Bilim'],
      penalties: ['+0.5 Huzursuzluk (eyaletçiler)'],
      ordersMod: 1,
      taxEffMod: 10,
      stabilityMod: 2,
      researchMod: 2,
      unrestMod: 0.5,
      legitimacyMod: 4,
      preferredGovernment: 'republic',
      favoredIdeology: 'royalist',
    },
    {
      id: 'usa_demrep',
      name: 'Demokratik-Cumhuriyetçiler',
      kind: 'party',
      eraHint: '1792+ · Tarım ve Özgürlük',
      description: 'Düşük vergi, yerel özerklik ve güçlü halk desteği.',
      bonuses: ['-0.8 Huzursuzluk', '+3 İstikrar', '+2 Bilim'],
      penalties: ['-%6 Vergi verimi'],
      ordersMod: 0,
      taxEffMod: -6,
      stabilityMod: 3,
      researchMod: 2,
      unrestMod: -0.8,
      legitimacyMod: 2,
      preferredGovernment: 'republic',
      favoredIdeology: 'liberal',
    },
    {
      id: 'usa_republican',
      name: 'Sanayi Cumhuriyetçileri',
      kind: 'party',
      eraHint: '1854+ · Demir & Demiryolu',
      description: 'Ağır sanayi, merkeziyetçi demiryolu ve yüksek bilim yatırımı.',
      bonuses: ['+2 Emir Puanı', '+%8 Vergi verimi', '+4 Bilim'],
      penalties: ['-3 İstikrar', '+0.9 Huzursuzluk'],
      ordersMod: 2,
      taxEffMod: 8,
      stabilityMod: -3,
      researchMod: 4,
      unrestMod: 0.9,
      legitimacyMod: 0,
      preferredGovernment: 'republic',
      favoredIdeology: 'jacobin',
    },
  ],
};

export function getRulingOptionsForNation(nation: Nation): RulingOption[] {
  const custom = RULING_OPTIONS_BY_NATION[nation.id];
  if (custom) return custom;
  return [
    {
      id: `${nation.id}_dynasty_main`,
      name: `${nation.dynastyName}`,
      kind: nation.government === 'republic' ? 'party' : 'dynasty',
      eraHint: 'Geleneksel İktidar',
      description: 'Mevcut yönetim çizgisi ve yerleşik devlet otoritesi.',
      bonuses: ['+6 Meşruiyet', '+2 İstikrar'],
      penalties: ['-%2 Vergi verimi'],
      ordersMod: 0,
      taxEffMod: -2,
      stabilityMod: 2,
      researchMod: 0,
      unrestMod: 0,
      legitimacyMod: 6,
      preferredGovernment: nation.government,
      favoredIdeology: nation.government === 'republic' ? 'liberal' : 'royalist',
    },
    {
      id: `${nation.id}_reform_coalition`,
      name: 'Reform & Bürokratlar Koalisyonu',
      kind: 'party',
      eraHint: 'Anayasal Dönüşüm',
      description: 'Mali reform, eğitim yatırımı ve merkezi idareyi güçlendirir.',
      bonuses: ['+1 Emir Puanı', '+%8 Vergi verimi', '+2 Bilim'],
      penalties: ['-3 Meşruiyet', '+0.5 Huzursuzluk'],
      ordersMod: 1,
      taxEffMod: 8,
      stabilityMod: -1,
      researchMod: 2,
      unrestMod: 0.5,
      legitimacyMod: -3,
      preferredGovernment: 'constitutional_monarchy',
      favoredIdeology: 'liberal',
    },
    {
      id: `${nation.id}_popular_republic`,
      name: 'Ulusal Cumhuriyet Hareketi',
      kind: 'party',
      eraHint: 'Halk Egemenliği',
      description: 'Seçimli hükümet ve yurttaş katılımıyla yüksek dinamizm.',
      bonuses: ['+1 Emir Puanı', '+3 Bilim', '-0.4 Huzursuzluk'],
      penalties: ['-4 İstikrar', 'Her 4 yılda seçim riski'],
      ordersMod: 1,
      taxEffMod: 2,
      stabilityMod: -4,
      researchMod: 3,
      unrestMod: -0.4,
      legitimacyMod: -5,
      preferredGovernment: 'republic',
      favoredIdeology: 'jacobin',
    },
  ];
}

export const LAW_FACTION_REACTIONS: Record<
  LawCategory['id'],
  Record<string, Partial<Record<IdeologyId, number>>>
> = {
  tax_code: {
    feudal_exempt: { royalist: 12, clerical: 8, liberal: -14, jacobin: -16, labor: -12 },
    equal_land: { royalist: -12, clerical: -6, liberal: 14, jacobin: 8, labor: 6 },
    progressive_income: { royalist: -14, liberal: -4, jacobin: 12, labor: 16 },
  },
  constitution: {
    absolutism: { royalist: 16, clerical: 6, liberal: -16, jacobin: -22, labor: -10 },
    constitutional_charter: { royalist: -6, liberal: 16, bonapartist: 2, jacobin: -6 },
    democratic_republic: { royalist: -24, clerical: -10, liberal: 8, jacobin: 20, labor: 14 },
  },
  church: {
    state_church: { clerical: 18, royalist: 6, liberal: -10, jacobin: -14 },
    tolerance: { clerical: -6, liberal: 12, labor: 4 },
    secular_state: { clerical: -26, royalist: -12, liberal: 10, jacobin: 16, labor: 6 },
  },
  education: {
    religious_schools: { clerical: 14, liberal: -8, jacobin: -10 },
    public_primary: { clerical: -6, liberal: 10, jacobin: 8, labor: 10 },
    polytechnic_system: { clerical: -10, liberal: 14, bonapartist: 10, jacobin: 6 },
  },
  press: {
    royal_censor: { royalist: 10, clerical: 6, liberal: -14, jacobin: -16, labor: -8 },
    licensed_press: { royalist: 2, liberal: 8, jacobin: -4 },
    free_press: { royalist: -10, clerical: -6, liberal: 14, jacobin: 14, labor: 10 },
  },
  trade_law: {
    mercantilism: { royalist: 4, labor: 4, liberal: -6 },
    continental_blockade: { bonapartist: 8, liberal: -14, labor: -8 },
    free_trade: { liberal: 16, royalist: -4, labor: -6 },
  },
  conscription: {
    noble_mercenary: { royalist: 10, labor: 4, jacobin: -10, bonapartist: -8 },
    levee_en_masse: { jacobin: 14, bonapartist: 10, royalist: -10, labor: -8 },
    reserve_staff: { bonapartist: 14, liberal: 6, royalist: 2 },
  },
};

export const ILLNESS_LIST = ['Humma', 'Zatürre', 'Verem', 'İnme', 'Gut Krizi'];

const NAME_POOLS: Record<string, { first: string[]; spouse: string[]; last: string[] }> = {
  fra: {
    first: ['Henri', 'Charles', 'Jean-Baptiste', 'Louis', 'François', 'Philippe', 'Paul', 'Georges'],
    spouse: ['Charlotte', 'Joséphine', 'Claire', 'Adélaïde', 'Marguerite', 'Sophie', 'Louise'],
    last: ['de Clermont', 'Duport', 'Lameth', 'Barnave', 'Lebrun', 'Valois', 'Mercier'],
  },
  ott: {
    first: ['Ahmet', 'Mehmet', 'Mustafa', 'Halil', 'İbrahim', 'Reşit', 'Süleyman', 'Yusuf'],
    spouse: ['Ayşe', 'Hatice', 'Mihrişah', 'Fatma', 'Esma', 'Zeynep'],
    last: ['Paşa', 'Efendi', 'Bey', 'Reis', 'Müftü', 'Çelebi'],
  },
  gbr: {
    first: ['George', 'Edward', 'William', 'Henry', 'Charles', 'Robert', 'James'],
    spouse: ['Charlotte', 'Elizabeth', 'Victoria', 'Anne', 'Catherine'],
    last: ['Addington', 'Wyndham', 'Stanhope', 'Cavendish', 'Talbot', 'Harcourt'],
  },
  default: {
    first: ['Karl', 'Alexander', 'Friedrich', 'Victor', 'Martin', 'Lukas', 'Nikolai', 'Rafael'],
    spouse: ['Maria', 'Elena', 'Anna', 'Sofia', 'Isabella', 'Klara'],
    last: ['Hoffmann', 'Richter', 'Vargas', 'Bianchi', 'Novak', 'Orlov', 'Lindqvist'],
  },
};

export function pickRandomName(nationId: string, kind: 'male' | 'spouse' | 'child', dynastyName?: string): string {
  const pool = EXTRA_NAME_POOLS[NATION_NAME_POOL[nationId] ?? ''] ?? NAME_POOLS[nationId] ?? NAME_POOLS.default;
  const first = kind === 'spouse'
    ? pool.spouse[Math.floor(Math.random() * pool.spouse.length)]
    : pool.first[Math.floor(Math.random() * pool.first.length)];
  if (kind === 'child' && dynastyName) {
    const cleanDyn = dynastyName.replace(/\s*Hanedanı/i, '').replace(/\s*Sülalesi/i, '').trim();
    return `${first} (${cleanDyn})`;
  }
  const last = pool.last[Math.floor(Math.random() * pool.last.length)];
  return last ? `${first} ${last}` : first;
}

export const TRAIT_BONUSES: Record<string, string> = {
  'Taktik Deha': '+Askeri',
  'Reelpolitik': '+Diplomasi',
  'Maliye Dehası': '+Maliye',
  'Anayasacı': '+Meşruiyet',
  'Hırslı': '-Sadakat riski',
  'Radikal': '+Huzursuzluk',
  'Kararsız': '-Emir eğilimi',
  'Bozulmaz': '+Sadakat',
  'Nizam-ı Cedid': '+Bilim',
  'Aydın Mutlakiyet': '+Bürokrasi',
};
