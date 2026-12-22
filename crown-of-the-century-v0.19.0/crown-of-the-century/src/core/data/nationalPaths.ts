import { DecisionCard, EventConditions } from '../types';

// Ulusal yollar (v0.22): 14 büyük devletin tarihsel olay zinciri ve diğer devletler için genel modernleşme yolu.
// Zaman esnek: "yearTarget" çevresinde gelir, koşullar uymazsa kayar, pencere kapanırsa hiç gelmez.
// "cost" mevsimlik vergi gelirinin katıdır (küçük devlet de büyük devlet de aynı ağırlığı hisseder).
// Düzey atlama kartları birkaç mevsim süren bir reform başlatır; reddedilirse birkaç yıl sonra yeniden gelir.

type Choice = DecisionCard['choices'][number];

// Düzey atlama koşulları, hedef düzeye göre (1: 2→1, 2: 3→2, 3: 4→3)
export const TIER_UP_CONDITIONS: Record<number, EventConditions> = {
  1: { minLiteracy: 30, minBureaucracy: 60, minTechs: 38, minStability: 50, minIndustry: 15 },
  2: { minLiteracy: 18, minBureaucracy: 50, minTechs: 18, minStability: 45, minIndustry: 5 },
  3: { minLiteracy: 6, minBureaucracy: 40, minTechs: 8, minStability: 40 },
};

export function tierUpConditions(toTier: number): EventConditions {
  return TIER_UP_CONDITIONS[toTier] ?? TIER_UP_CONDITIONS[2];
}

export const REFORM_SEASONS: Record<number, number> = { 1: 16, 2: 12, 3: 8 };

function card(
  nation: string,
  path: string,
  step: number,
  id: string,
  title: string,
  years: [number, number, number],
  category: string,
  description: string,
  choices: Choice[],
  extra: Partial<DecisionCard> = {}
): DecisionCard {
  return {
    id,
    title,
    yearMin: years[0],
    yearTarget: years[1],
    yearMax: years[2],
    nationId: nation,
    path,
    step,
    chainLabel: PATH_NAMES[path],
    category,
    description,
    choices,
    ...extra,
  };
}

// Düzey atlama kartı: reformu başlat ya da ertele
function tierCard(
  nation: string,
  path: string,
  step: number,
  id: string,
  title: string,
  toTier: number,
  years: [number, number, number],
  description: string,
  reformName: string,
  startLabel: string,
  extraApply: Choice['apply'] = {},
  extraCond: EventConditions = {}
): DecisionCard {
  const seasons = REFORM_SEASONS[toTier] ?? 12;
  return card(
    nation,
    path,
    step,
    id,
    title,
    years,
    'Gelişmişlik Reformu',
    description,
    [
      {
        id: 'start',
        label: startLabel,
        summary: `${seasons} mevsimlik reform başlar → düzey ${toTier} · -5 İstikrar · 1,5 mevsimlik gelir · Reform sürerken istikrar %15'in altına düşerse çöker`,
        reform: true,
        ai: 1.4,
        apply: {
          startReform: { toTier, seasons, name: reformName },
          stability: -5,
          cost: 1.5,
          factionApproval: { royalist: -8, clerical: -8, liberal: 10 },
          ...extraApply,
        },
      },
      {
        id: 'postpone',
        label: 'Henüz Erken: Ertele',
        summary: '+3 İstikrar · Kart 5 yıl sonra yeniden gelebilir',
        ai: 0.6,
        postpone: 5,
        apply: { stability: 3, factionApproval: { royalist: 5, clerical: 5 } },
      },
    ],
    { tierJump: true, conditions: { ...tierUpConditions(toTier), ...extraCond } }
  );
}

export const PATH_NAMES: Record<string, string> = {
  ott: 'Osmanlı Islahat Yolu',
  jpn: 'Japonya: Sakoku\'dan Meiji\'ye',
  qng: 'Qing: Göksel Hanedanın Sınavı',
  rus: 'Rusya: Serflikten Reforma',
  pru: 'Prusya Reformları',
  aut: 'Habsburg Tacı',
  gbr: 'Britanya: Reform Çağı',
  fra: 'Fransa: Devrim ve Sonrası',
  esp: 'İspanya: Anayasa ve İç Savaş',
  por: 'Portekiz: Tahtın Yolculuğu',
  ned: 'Hollanda: Cumhuriyetten Krallığa',
  swe: 'İsveç: Bernadotte Çağı',
  pol: 'Lehistan: Anayasa ve Bağımsızlık',
  usa: 'Genç Cumhuriyet',
  generic: 'Modernleşme Yolu',
};

export const PATH_NATIONS = ['ott', 'jpn', 'qng', 'rus', 'pru', 'aut', 'gbr', 'fra', 'esp', 'por', 'ned', 'swe', 'pol', 'usa'];

export const NATIONAL_PATH_CARDS: DecisionCard[] = [
  // ───────── Osmanlı ─────────
  // (Nizam-ı Cedid 1793 ve Tanzimat 1839 mevcut zincirde; yol listesinde gösterilir)
  card('ott', 'ott', 3, 'ott_vakai_hayriye_1826', 'Vaka-i Hayriye: Yeniçeri Ocağı', [1815, 1826, 1838], 'Ordu & İdare',
    'Yeniçeri Ocağı her ıslahat girişimini isyanla bastırıyor. Ocağın kaldırılıp yerine Asakir-i Mansure-i Muhammediye kurulması tartışılıyor.',
    [
      { id: 'abolish', label: 'Ocağı Kaldır, Yeni Orduyu Kur', summary: 'Modern Ordu özelliği · -8 İstikrar · +10 Prestij · 1 mevsimlik gelir', reform: true, ai: 1.2,
        apply: { addTrait: 'modern_army', stability: -8, prestige: 10, cost: 1, factionClout: { clerical: -6, liberal: 6 } } },
      { id: 'tolerate', label: 'Ocakla Uzlaş', summary: '+6 İstikrar · -4 Prestij', apply: { stability: 6, prestige: -4 } },
    ], { conditions: { minStability: 30 } }),
  card('ott', 'ott', 5, 'ott_islahat_1856', 'Islahat Fermanı', [1850, 1856, 1866], 'Hukuk & Toplum',
    'Büyük devletler gayrimüslim tebaa için tam eşitlik istiyor. Ferman Avrupa\'nın desteğini getirir ama Müslüman ahali arasında hoşnutsuzluk yaratabilir.',
    [
      { id: 'proclaim', label: 'Fermanı İlan Et', summary: '+8 Prestij · Büyük devletlerle ilişki +10 · -5 İstikrar · Azınlık huzursuzluğu -6', reform: true,
        apply: { prestige: 8, stability: -5, unrestMinorities: -6, relations: { gbr: 10, fra: 10, aut: 6 }, bureaucracy: 3 } },
      { id: 'delay', label: 'Uygulamayı Ağırdan Al', summary: '+5 İstikrar · Büyük devletlerle ilişki -8', apply: { stability: 5, relations: { gbr: -8, fra: -8 } } },
    ]),
  card('ott', 'ott', 6, 'ott_kanun_esasi_1876', 'Kanun-ı Esasi ve Meclis-i Mebusan', [1868, 1876, 1890], 'Anayasa',
    'Genç Osmanlılar anayasa ve meclis istiyor. Padişah otoritesi ile meşrutiyet arasında karar zamanı.',
    [
      { id: 'constitution', label: 'Meşrutiyeti İlan Et', summary: 'Anayasa özelliği · Meşruti monarşi · -6 İstikrar · +8 Prestij', reform: true,
        apply: { addTrait: 'constitution', government: 'constitutional_monarchy', stability: -6, prestige: 8, factionClout: { liberal: 10, royalist: -6 } } },
      { id: 'suspend', label: 'Meclisi Kapat, İstibdat', summary: '+8 İstikrar · -10 Meşruiyet · Liberal tepkisi', apply: { stability: 8, legitimacy: -10, factionApproval: { liberal: -15 } } },
    ], { conditions: { minLiteracy: 8 } }),
  tierCard('ott', 'ott', 7, 'ott_tier_up', 'Osmanlı Modernleşmesinin Tamamlanması', 1, [1840, 1865, 1899],
    'Rüşdiyeler, Darülfünun, demiryolları ve yeni bürokrasi... Devlet Batı ile aynı düzeye çıkmanın eşiğinde.', 'Osmanlı modernleşme reformu', 'Modernleşmeyi Tamamla'),

  // ───────── Japonya ─────────
  card('jpn', 'jpn', 1, 'jpn_rangaku', 'Rangaku: Hollanda Bilimi', [1790, 1800, 1825], 'Bilim',
    'Nagasaki\'deki Dejima\'dan gelen Hollanda kitapları tıp, astronomi ve topçulukta yeni bilgiler getiriyor. Şogunluk bu çevirileri desteklemeli mi?',
    [
      { id: 'support', label: 'Çevirileri Destekle', summary: 'Rangaku özelliği · +60 Araştırma · Gelenekçi tepkisi', reform: true,
        apply: { addTrait: 'rangaku', research: 60, factionApproval: { clerical: -6 } } },
      { id: 'restrict', label: 'Yabancı Bilgiyi Sınırla', summary: '+5 İstikrar · +5 Meşruiyet', apply: { stability: 5, legitimacy: 5 } },
    ]),
  card('jpn', 'jpn', 2, 'jpn_kaikoku_1854', 'Kaikoku: Kara Gemiler', [1840, 1854, 1866], 'Diplomasi & Ticaret',
    'Yabancı buharlı savaş gemileri Edo Körfezi\'nde. Limanları açmak ya da sakoku politikasını topla savunmak arasında seçim yapılmalı.',
    [
      { id: 'open', label: 'Limanları Aç (Kanagawa Antlaşması)', summary: 'Sakoku kalkar · Eşitsiz Antlaşmalar · -8 İstikrar · +80 Araştırma', reform: true, ai: 1.3,
        apply: { removeTrait: 'sakoku', addTrait: 'unequal_treaties', stability: -8, research: 80, legitimacy: -6 } },
      { id: 'resist', label: 'Sonno Joi: Barbarları Kov', summary: '+8 Meşruiyet · -10 Prestij · Sakoku sürer', apply: { legitimacy: 8, prestige: -10 } },
    ]),
  tierCard('jpn', 'jpn', 3, 'jpn_meiji_1868', 'Meiji Restorasyonu', 2, [1855, 1868, 1890],
    'Şogunluk sarsılıyor; genç samuraylar imparator adına yeni bir devlet kurmayı öneriyor.', 'Meiji Restorasyonu', 'İmparatorluk Otoritesini Geri Getir',
    { legitimacy: 10, removeTrait: 'sakoku' }, { minTechs: 10, minLiteracy: 8 }),
  card('jpn', 'jpn', 4, 'jpn_haihan_1871', 'Haihan Chiken: Hanların Kaldırılması', [1866, 1871, 1885], 'İdare',
    'Daimyoların hanları kaldırılıp yerlerine merkeze bağlı valilikler kurulabilir. Samuray sınıfının ayrıcalıkları da tartışmada.',
    [
      { id: 'abolish', label: 'Hanları Kaldır, Zorunlu Askerlik', summary: 'Zorunlu Askerlik · Modern Ordu · +8 Bürokrasi · -8 İstikrar', reform: true,
        apply: { addTrait: 'conscription', bureaucracy: 8, stability: -8, factionApproval: { royalist: -10 } } },
      { id: 'gradual', label: 'Daimyolarla Uzlaş', summary: '+6 İstikrar · +3 Bürokrasi', apply: { stability: 6, bureaucracy: 3 } },
    ], { requiresDecisionId: 'jpn_meiji_1868', requiresChoiceId: 'start' }),
  tierCard('jpn', 'jpn', 5, 'jpn_constitution_1889', 'Meiji Anayasası', 1, [1875, 1889, 1899],
    'Okullar, demiryolları ve fabrikalarla Japonya Batı devletlerinin seviyesine yaklaştı. Bir anayasa ve meclis sonuncu adım olabilir.', 'Meiji Anayasası', 'Anayasayı İlan Et',
    { addTrait: 'constitution', government: 'constitutional_monarchy' }),

  // ───────── Qing ─────────
  card('qng', 'qng', 1, 'qng_white_lotus_1796', 'Beyaz Lotus İsyanı', [1794, 1796, 1804], 'İç Düzen',
    'Hubei ve Sichuan\'da Beyaz Lotus tarikatı ayaklandı. Sancak orduları yetersiz; yerel milisler mi kurulsun, yoksa merkez ordusu mu gönderilsin?',
    [
      { id: 'militia', label: 'Yerel Milisleri Silahlandır', summary: '-1 mevsimlik gelir · -6 İstikrar · +4 Huzursuzluk sonra azalır', ai: 1.2,
        apply: { cost: 1, stability: -6, unrestAll: -4 } },
      { id: 'banners', label: 'Sancak Ordularını Gönder', summary: '-2 mevsimlik gelir · +4 Meşruiyet', apply: { cost: 2, legitimacy: 4, unrestAll: -2 } },
    ]),
  card('qng', 'qng', 2, 'qng_opium_1839', 'Afyon Krizi', [1830, 1839, 1850], 'Ticaret & Diplomasi',
    'Yabancı tüccarlar Kanton\'a yasadışı afyon sokuyor, gümüş ülkeden akıyor. Lin Zexu afyon stoklarını yakmayı öneriyor.',
    [
      { id: 'ban', label: 'Afyonu Yak, Ticareti Kes', summary: '+8 Meşruiyet · Britanya ile ilişki -40 · -6 Prestij riski', ai: 1.2,
        apply: { legitimacy: 8, relations: { gbr: -40 }, stability: 2 } },
      { id: 'concede', label: 'Limanları Aç, Tazminat Öde', summary: 'Eşitsiz Antlaşmalar · -2 mevsimlik gelir · -12 Prestij', apply: { addTrait: 'unequal_treaties', cost: 2, prestige: -12, relations: { gbr: 10 } } },
    ]),
  card('qng', 'qng', 3, 'qng_taiping_1851', 'Taiping Göksel Krallığı', [1845, 1851, 1862], 'İç Savaş',
    'Hong Xiuquan\'ın Taiping hareketi güneyi kasıp kavuruyor. Sancak orduları çöktü; Zeng Guofan gibi valiler kendi bölge ordularını kurmak istiyor.',
    [
      { id: 'regional', label: 'Valilere Bölge Ordusu Kurdur', summary: 'Sancak Orduları → Bölge Orduları · -10 İstikrar · +10 Huzursuzluk', reform: true, ai: 1.3,
        apply: { removeTrait: 'banner_armies', addTrait: 'regional_armies', stability: -10, unrestAll: 10 } },
      { id: 'central', label: 'Merkezden Bastır', summary: '-3 mevsimlik gelir · -14 İstikrar · +15 Huzursuzluk', apply: { cost: 3, stability: -14, unrestAll: 15 } },
    ]),
  tierCard('qng', 'qng', 4, 'qng_self_strengthening_1861', 'Kendini Güçlendirme Hareketi', 2, [1855, 1861, 1890],
    'Li Hongzhang ve Zeng Guofan tersaneler, cephanelikler ve çeviri okulları kurmak istiyor: "Çin bilgisi öz, Batı bilgisi araç."', 'Kendini Güçlendirme Hareketi', 'Tersane ve Okulları Kur',
    { addTrait: 'modern_army' }),
  tierCard('qng', 'qng', 5, 'qng_hundred_days_1898', 'Yüz Gün Reformu', 1, [1885, 1898, 1899],
    'Kang Youwei genç imparatora anayasal monarşi, modern okullar ve sınav sisteminin kaldırılmasını öneriyor. Saray muhafazakârları karşı darbeye hazırlanıyor.', 'Yüz Gün Reformu', 'Reform Fermanlarını Yayımla',
    { stability: -10, removeTrait: 'celestial_dynasty' }),

  // ───────── Rusya ─────────
  card('rus', 'rus', 1, 'rus_speransky_1809', 'Speranski\'nin Devlet Planı', [1802, 1809, 1820], 'İdare',
    'Mikhail Speranski bakanlıklar, Danıştay ve seçilmiş bir Duma içeren kapsamlı bir devlet planı sundu.',
    [
      { id: 'adopt', label: 'Bakanlık Reformunu Uygula', summary: '+8 Bürokrasi · +60 Araştırma · Soylu tepkisi', reform: true,
        apply: { bureaucracy: 8, research: 60, factionApproval: { royalist: -10 } } },
      { id: 'shelve', label: 'Planı Rafa Kaldır', summary: '+6 Meşruiyet · Soylular memnun', apply: { legitimacy: 6, factionApproval: { royalist: 8 } } },
    ]),
  card('rus', 'rus', 2, 'rus_decembrist_1825', 'Dekabrist Ayaklanması', [1815, 1825, 1835], 'Politika',
    'Avrupa\'dan dönen subaylar anayasa için Senato Meydanı\'nda toplandı.',
    [
      { id: 'crush', label: 'Ayaklanmayı Bastır', summary: '+8 İstikrar · -6 Meşruiyet · Liberal tepkisi', ai: 1.5, apply: { stability: 8, legitimacy: -6, factionClout: { liberal: -8, royalist: 6 } } },
      { id: 'negotiate', label: 'Anayasa Taleplerini Dinle', summary: '-8 İstikrar · +40 Araştırma · Liberal güç +10', reform: true, apply: { stability: -8, research: 40, factionClout: { liberal: 10 } } },
    ]),
  card('rus', 'rus', 3, 'rus_emancipation_1861', 'Serflerin Özgürleştirilmesi', [1845, 1861, 1875], 'Toplum',
    'Kırım Savaşı serf ordusunun ve feodal tarımın sınırlarını gösterdi. Serflik kaldırılsın mı?',
    [
      { id: 'emancipate', label: 'Serfliği Kaldır', summary: 'Serf Ordusu kalkar · -10 İstikrar · +100 Araştırma · -1,5 mevsimlik gelir (toprak tazminatı)', reform: true, ai: 1.3,
        apply: { removeTrait: 'serf_army', stability: -10, research: 100, cost: 1.5, factionApproval: { royalist: -15, liberal: 15 } } },
      { id: 'keep', label: 'Serfliği Koru', summary: '+6 İstikrar · +10 Huzursuzluk · Soylular memnun', apply: { stability: 6, unrestAll: 10, factionApproval: { royalist: 10 } } },
    ]),
  tierCard('rus', 'rus', 4, 'rus_great_reforms_1864', 'Büyük Reformlar: Zemstvo ve Ordu', 1, [1855, 1864, 1899],
    'Yerel meclisler (zemstvo), bağımsız mahkemeler ve Milyutin\'in askerlik reformu: Rusya Avrupa\'nın düzeyine çıkabilir.', 'Büyük Reformlar', 'Zemstvo ve Askerlik Reformu',
    { addTrait: 'conscription' }, { notTrait: 'serf_army' }),
  card('rus', 'rus', 5, 'rus_witte_1892', 'Witte Sistemi', [1885, 1892, 1899], 'Ekonomi',
    'Maliye Bakanı Sergey Witte altın standart, yabancı sermaye ve Trans-Sibirya Demiryolu ile hızlı sanayileşme öneriyor.',
    [
      { id: 'adopt', label: 'Sanayileşmeyi Hızlandır', summary: '+150 Araştırma · Borç +2 mevsimlik gelir · -4 İstikrar', reform: true,
        apply: { research: 150, cost: 2, stability: -4 } },
      { id: 'caution', label: 'Mali Temkin', summary: '+1 mevsimlik gelir · +4 İstikrar', apply: { cost: -1, stability: 4 } },
    ]),

  // ───────── Prusya ─────────
  card('pru', 'pru', 1, 'pru_stein_1807', 'Stein–Hardenberg Reformları', [1800, 1807, 1818], 'İdare & Toplum',
    'Yenilgi devletin temellerini sarstı. Baron vom Stein serfliğin kaldırılmasını ve kentlere öz yönetim verilmesini öneriyor.',
    [
      { id: 'reform', label: 'Ekim Fermanını Yayımla', summary: '+10 Bürokrasi · +80 Araştırma · Junker tepkisi', reform: true, ai: 1.4,
        apply: { bureaucracy: 10, research: 80, factionApproval: { royalist: -10, liberal: 12 } } },
      { id: 'restore', label: 'Eski Düzeni Koru', summary: '+6 Meşruiyet', apply: { legitimacy: 6 } },
    ]),
  card('pru', 'pru', 2, 'pru_scharnhorst', 'Scharnhorst ve Genel Askerlik', [1806, 1813, 1825], 'Ordu',
    'Scharnhorst ve Gneisenau kanton sistemini kaldırıp genel askerlik, Landwehr ve kurmay heyeti kurmak istiyor.',
    [
      { id: 'reform', label: 'Kurmay Heyeti ve Genel Askerlik', summary: 'Kanton Sistemi → Zorunlu Askerlik + Kurmay Heyeti · 1 mevsimlik gelir', reform: true, ai: 1.5,
        apply: { removeTrait: 'canton_system', addTrait: 'conscription', cost: 1, prestige: 6 } },
      { id: 'keep', label: 'Kanton Sistemini Koru', summary: '+4 İstikrar', apply: { stability: 4 } },
    ]),
  card('pru', 'pru', 3, 'pru_humboldt_1810', 'Humboldt Eğitim Reformu', [1805, 1810, 1825], 'Eğitim',
    'Wilhelm von Humboldt Berlin Üniversitesi\'ni kurmayı ve ülke çapında devlet okulları açmayı öneriyor.',
    [
      { id: 'schools', label: 'Okulları ve Üniversiteyi Kur', summary: 'Halk Okulları · +3 Okuryazarlık · 1 mevsimlik gelir', reform: true, ai: 1.4,
        apply: { addTrait: 'public_schools', literacy: 3, cost: 1 } },
      { id: 'later', label: 'Bütçe Elvermiyor', summary: '+0,5 mevsimlik gelir', apply: { cost: -0.5 } },
    ]),
  card('pru', 'pru', 4, 'pru_zollverein_1834', 'Zollverein: Alman Gümrük Birliği', [1825, 1834, 1845], 'Ekonomi',
    'Alman devletleri arasındaki gümrük duvarlarını kaldıracak bir birlik Prusya önderliğinde kurulabilir.',
    [
      { id: 'found', label: 'Gümrük Birliğini Kur', summary: 'Gümrük Birliği · Alman devletleriyle ilişki +15 · Avusturya -10', ai: 1.5,
        apply: { addTrait: 'zollverein', relations: { sax: 15, bav: 15, aut: -10 }, prestige: 6 } },
      { id: 'no', label: 'Korumacı Kal', summary: '+3 İstikrar', apply: { stability: 3 } },
    ]),
  card('pru', 'pru', 5, 'pru_moltke_1857', 'Moltke\'nin Kurmay Heyeti', [1850, 1857, 1870], 'Ordu',
    'Helmuth von Moltke demiryolu ile seferberlik ve telgrafla harekât planlıyor.',
    [
      { id: 'adopt', label: 'Demiryolu Seferberlik Planı', summary: 'Kurmay Heyeti · 1 mevsimlik gelir', reform: true, ai: 1.4, apply: { addTrait: 'general_staff', cost: 1, prestige: 4 } },
      { id: 'no', label: 'Bütçeyi Koru', summary: '+0,5 mevsimlik gelir', apply: { cost: -0.5 } },
    ], { conditions: { notTrait: 'general_staff' } }),

  // ───────── Avusturya ─────────
  card('aut', 'aut', 1, 'aut_leopold_1790', 'II. Leopold\'un Uzlaşması', [1790, 1790, 1794], 'Politika',
    'II. Joseph\'in aceleci reformları Macaristan ve Belçika\'da isyan çıkardı. Yeni imparator II. Leopold geri adım atmalı mı?',
    [
      { id: 'compromise', label: 'Macar Soylularıyla Uzlaş', summary: '+10 İstikrar · Azınlık huzursuzluğu -8 · -40 Araştırma', ai: 1.4,
        apply: { stability: 10, unrestMinorities: -8, research: -40 } },
      { id: 'press', label: 'Joseph Reformlarını Sürdür', summary: '+5 Bürokrasi · +60 Araştırma · Azınlık huzursuzluğu +10', reform: true,
        apply: { bureaucracy: 5, research: 60, unrestMinorities: 10 } },
    ]),
  card('aut', 'aut', 2, 'aut_metternich_1815', 'Metternich Düzeni', [1812, 1815, 1830], 'Diplomasi',
    'Prens Metternich sansür, polis ve Avrupa Uyumu ile devrimci düşüncelerin önünü kesmeyi öneriyor.',
    [
      { id: 'adopt', label: 'Metternich Sistemi', summary: '+8 İstikrar · +6 Prestij · -60 Araştırma · Liberal tepkisi', ai: 1.4,
        apply: { stability: 8, prestige: 6, research: -60, factionClout: { liberal: -8, royalist: 6 } } },
      { id: 'liberal', label: 'Ilımlı Liberalleşme', summary: '+60 Araştırma · -5 İstikrar', reform: true, apply: { research: 60, stability: -5 } },
    ]),
  card('aut', 'aut', 3, 'aut_1848', '1848: Halklar Baharı', [1845, 1848, 1855], 'Devrim',
    'Viyana, Budapeşte, Prag ve Milano ayaklandı. Macaristan kendi hükümetini kurdu.',
    [
      { id: 'repress', label: 'Rus Yardımıyla Bastır', summary: '+6 İstikrar · Rusya +15 · Azınlık huzursuzluğu +12 · -8 Meşruiyet', ai: 1.3,
        apply: { stability: 6, relations: { rus: 15 }, unrestMinorities: 12, legitimacy: -8 } },
      { id: 'concede', label: 'Anayasa ve Serflik Sonu', summary: 'Anayasa · -8 İstikrar · Azınlık huzursuzluğu -6', reform: true,
        apply: { addTrait: 'constitution', stability: -8, unrestMinorities: -6, factionClout: { liberal: 10 } } },
    ]),
  card('aut', 'aut', 4, 'aut_ausgleich_1867', 'Ausgleich: İkili Monarşi', [1860, 1867, 1880], 'Anayasa',
    'Macar liberalleri Deák ve Andrássy kendi parlamentolarıyla eşit bir ortaklık istiyor: Avusturya-Macaristan.',
    [
      { id: 'agree', label: 'İkili Monarşiyi Kur', summary: 'İkili Monarşi · +6 İstikrar · Meşruti monarşi', reform: true, ai: 1.3,
        apply: { addTrait: 'dual_monarchy', stability: 6, government: 'constitutional_monarchy' } },
      { id: 'refuse', label: 'Merkeziyetçi Kal', summary: '+4 Meşruiyet · Azınlık huzursuzluğu +10', apply: { legitimacy: 4, unrestMinorities: 10 } },
    ]),

  // ───────── Britanya ─────────
  card('gbr', 'gbr', 1, 'gbr_slave_trade_1807', 'Köle Ticaretinin Kaldırılması', [1795, 1807, 1820], 'Toplum',
    'Wilberforce ve abolisyonistler Atlantik köle ticaretinin yasaklanması için meclise baskı yapıyor.',
    [
      { id: 'abolish', label: 'Köle Ticaretini Yasakla', summary: '+10 Prestij · +5 Meşruiyet · -0,5 mevsimlik gelir', reform: true, ai: 1.4,
        apply: { prestige: 10, legitimacy: 5, cost: 0.5 } },
      { id: 'keep', label: 'Batı Hint Plantasyonlarını Koru', summary: '+0,5 mevsimlik gelir · Liberal tepkisi', apply: { cost: -0.5, factionApproval: { liberal: -10 } } },
    ]),
  card('gbr', 'gbr', 2, 'gbr_reform_act_1832', 'Büyük Reform Yasası', [1825, 1832, 1840], 'Anayasa',
    '"Çürük ilçeler" kaldırılsın, sanayi kentleri meclise temsilci göndersin mi?',
    [
      { id: 'pass', label: 'Reform Yasasını Geçir', summary: '+8 İstikrar · Liberal güç +10 · -4 Meşruiyet (Lordlar)', reform: true, ai: 1.4,
        apply: { stability: 8, legitimacy: -4, factionClout: { liberal: 10, royalist: -6 } } },
      { id: 'block', label: 'Lordlar Kamarası Engellesin', summary: '-8 İstikrar · +8 Huzursuzluk', apply: { stability: -8, unrestAll: 8 } },
    ]),
  card('gbr', 'gbr', 4, 'gbr_second_reform_1867', 'İkinci Reform Yasası', [1860, 1867, 1880], 'Anayasa',
    'Kentli işçilerin önemli bir kısmına oy hakkı verilmesi gündemde.',
    [
      { id: 'pass', label: 'Oy Hakkını Genişlet', summary: '+6 İstikrar · İşçi ve liberal desteği', reform: true, ai: 1.3, apply: { stability: 6, factionApproval: { labor: 12, liberal: 8 } } },
      { id: 'block', label: 'Ertele', summary: '-5 İstikrar · +5 Huzursuzluk', apply: { stability: -5, unrestAll: 5 } },
    ]),
  card('gbr', 'gbr', 5, 'gbr_education_1870', 'Forster Eğitim Yasası', [1865, 1870, 1885], 'Eğitim',
    'İngiltere ve Galler\'de her çocuğa ilkokul sağlayacak okul kurulları kurulabilir.',
    [
      { id: 'pass', label: 'Okul Kurullarını Kur', summary: 'Halk Okulları · +3 Okuryazarlık · 1 mevsimlik gelir', reform: true, ai: 1.4,
        apply: { addTrait: 'public_schools', literacy: 3, cost: 1 } },
      { id: 'no', label: 'Kilise Okullarına Bırak', summary: 'Din adamları memnun', apply: { factionApproval: { clerical: 10 } } },
    ], { conditions: { notTrait: 'public_schools' } }),

  // ───────── Fransa ─────────
  // (Varennes, Terör, Brumaire, Kıta Ablukası, Temmuz Devrimi ve 1871 mevcut zincirde)
  card('fra', 'fra', 3, 'fra_code_napoleon_1804', 'Medeni Kanun (Code Civil)', [1800, 1804, 1815], 'Hukuk',
    'Devrimin karmaşık yasaları tek bir medeni kanunda toplanabilir: hukuk önünde eşitlik, mülkiyet güvencesi, merkezî idare.',
    [
      { id: 'adopt', label: 'Medeni Kanunu Yürürlüğe Koy', summary: 'Medeni Kanun · +8 Bürokrasi · +8 Meşruiyet', reform: true, ai: 1.5,
        apply: { addTrait: 'napoleonic_code', bureaucracy: 8, legitimacy: 8 } },
      { id: 'regional', label: 'Yerel Gelenekleri Koru', summary: '+4 İstikrar', apply: { stability: 4 } },
    ]),
  card('fra', 'fra', 7, 'fra_ferry_laws_1881', 'Ferry Yasaları', [1875, 1881, 1892], 'Eğitim',
    'Jules Ferry ücretsiz, zorunlu ve laik ilköğretim öneriyor.',
    [
      { id: 'pass', label: 'Laik Zorunlu İlköğretim', summary: 'Halk Okulları · +3 Okuryazarlık · Din adamı tepkisi', reform: true, ai: 1.4,
        apply: { addTrait: 'public_schools', literacy: 3, cost: 1, factionApproval: { clerical: -15 } } },
      { id: 'no', label: 'Kilise Okullarını Koru', summary: 'Din adamları memnun · +3 İstikrar', apply: { stability: 3, factionApproval: { clerical: 10 } } },
    ], { conditions: { notTrait: 'public_schools' } }),

  // ───────── İspanya ─────────
  card('esp', 'esp', 1, 'esp_cadiz_1812', 'Cádiz Anayasası', [1808, 1812, 1820], 'Anayasa',
    'Kuşatma altındaki Cádiz\'de toplanan Cortes İspanya\'nın ilk liberal anayasasını hazırladı: "La Pepa".',
    [
      { id: 'accept', label: 'Anayasayı Tanı', summary: 'Anayasa · Meşruti monarşi · -6 İstikrar · Din adamı tepkisi', reform: true,
        apply: { addTrait: 'constitution', government: 'constitutional_monarchy', stability: -6, factionApproval: { clerical: -12, liberal: 15 } } },
      { id: 'reject', label: 'Mutlak Monarşiyi Geri Getir', summary: '+6 Meşruiyet · Liberal tepkisi', ai: 1.3, apply: { legitimacy: 6, factionApproval: { liberal: -15 } } },
    ]),
  card('esp', 'esp', 2, 'esp_riego_1820', 'Riego Ayaklanması', [1815, 1820, 1828], 'Politika',
    'Amerika\'ya gönderilecek askerler Albay Riego önderliğinde anayasa için ayaklandı.',
    [
      { id: 'yield', label: 'Anayasaya Yemin Et', summary: '-6 İstikrar · Liberal güç +8 · +4 Huzursuzluk azalır', reform: true, apply: { stability: -6, unrestAll: -4, factionClout: { liberal: 8 } } },
      { id: 'foreign', label: 'Avrupa\'dan Yardım İste', summary: '+6 İstikrar · -8 Prestij · Fransa +10', ai: 1.3, apply: { stability: 6, prestige: -8, relations: { fra: 10 } } },
    ]),
  card('esp', 'esp', 3, 'esp_carlist_1833', 'Karlist Savaş', [1830, 1833, 1842], 'İç Savaş',
    'VII. Fernando kızı Isabel\'i varis ilan etti; kardeşi Don Carlos ve gelenekçiler buna karşı ayaklandı.',
    [
      { id: 'isabel', label: 'Isabel\'i Liberallerle Savun', summary: 'Karlist Bölünme · Liberal güç +10 · -6 İstikrar', reform: true, ai: 1.3,
        apply: { addTrait: 'carlist_strife', stability: -6, factionClout: { liberal: 10, clerical: -6 } } },
      { id: 'carlos', label: 'Don Carlos ile Uzlaş', summary: '-10 Meşruiyet · Din adamları memnun', apply: { legitimacy: -10, factionApproval: { clerical: 12 } } },
    ]),
  card('esp', 'esp', 4, 'esp_mendizabal_1836', 'Mendizábal Müsaderesi', [1834, 1836, 1848], 'Ekonomi',
    'Maliye bakanı Mendizábal savaş borçlarını kapatmak için kilise topraklarının satılmasını öneriyor.',
    [
      { id: 'sell', label: 'Kilise Topraklarını Sat', summary: '+3 mevsimlik gelir · Karlist Bölünme sona erer · Din adamı tepkisi', reform: true, ai: 1.3,
        apply: { cost: -3, removeTrait: 'carlist_strife', factionApproval: { clerical: -18 } } },
      { id: 'no', label: 'Kiliseye Dokunma', summary: '+4 İstikrar', apply: { stability: 4 } },
    ]),
  tierCard('esp', 'esp', 5, 'esp_tier_up', 'İspanya\'nın Modernleşmesi', 1, [1840, 1868, 1899],
    'Demiryolları, Bask ve Katalan sanayisi, yeni okullar... İspanya Batı Avrupa\'nın düzeyine çıkabilir.', 'İspanyol modernleşme reformu', 'Modernleşmeyi Tamamla'),

  // ───────── Portekiz ─────────
  card('por', 'por', 1, 'por_court_brazil_1807', 'Sarayın Brezilya\'ya Taşınması', [1805, 1807, 1812], 'Hanedan',
    'Yabancı ordular Lizbon\'a yürüyor. Britanya donanması kraliyet ailesini Rio de Janeiro\'ya götürmeyi teklif ediyor.',
    [
      { id: 'sail', label: 'Sarayı Rio\'ya Taşı', summary: '+8 Meşruiyet · Britanya +15 · -6 İstikrar (anayurtta)', ai: 1.4,
        apply: { legitimacy: 8, relations: { gbr: 15 }, stability: -6 } },
      { id: 'stay', label: 'Lizbon\'da Kal', summary: '+6 Prestij · -8 Meşruiyet riski', apply: { prestige: 6, legitimacy: -8 } },
    ]),
  card('por', 'por', 2, 'por_liberal_1820', '1820 Porto Liberal Devrimi', [1818, 1820, 1830], 'Anayasa',
    'Porto\'daki liberaller kralın dönmesini ve bir anayasa istiyor.',
    [
      { id: 'accept', label: 'Anayasayı Kabul Et', summary: 'Anayasa · Meşruti monarşi · -5 İstikrar', reform: true,
        apply: { addTrait: 'constitution', government: 'constitutional_monarchy', stability: -5 } },
      { id: 'reject', label: 'Mutlakiyetçilerle Kal (Dom Miguel)', summary: '+5 Meşruiyet · Liberal tepkisi · +6 Huzursuzluk', ai: 1.2, apply: { legitimacy: 5, unrestAll: 6 } },
    ]),
  tierCard('por', 'por', 3, 'por_fontismo_1851', 'Fontismo: Regenerasyon', 1, [1845, 1855, 1899],
    'Fontes Pereira de Melo yollar, demiryolları ve telgrafla Portekiz\'i yenilemek istiyor.', 'Regenerasyon reformu', 'Bayındırlık Programını Başlat'),

  // ───────── Hollanda ─────────
  card('ned', 'ned', 1, 'ned_batavian_1795', 'Batavya Devrimi', [1793, 1795, 1800], 'Devrim',
    'Patriotlar stadhouder Willem\'e karşı ayaklandı ve Fransız ordusunu destekliyor.',
    [
      { id: 'republic', label: 'Batavya Cumhuriyeti', summary: 'Cumhuriyet · Fransa +20 · Britanya -20 · -6 İstikrar',
        apply: { government: 'republic', relations: { fra: 20, gbr: -20 }, stability: -6 } },
      { id: 'orange', label: 'Oranje Hanedanına Sadık Kal', summary: '+6 Meşruiyet · Britanya +10 · +6 Huzursuzluk', ai: 1.3, apply: { legitimacy: 6, relations: { gbr: 10 }, unrestAll: 6 } },
    ]),
  card('ned', 'ned', 2, 'ned_cultivation_1830', 'Zorunlu Ekim Sistemi (Cultuurstelsel)', [1825, 1830, 1840], 'Sömürge',
    'Vali Van den Bosch, Cava köylülerinin topraklarının beşte birinde kahve ve şeker ekmesini öneriyor.',
    [
      { id: 'adopt', label: 'Sistemi Uygula', summary: 'Zorunlu Ekim Sistemi · +1 mevsimlik gelir', ai: 1.4, apply: { addTrait: 'cultivation_system', cost: -1 } },
      { id: 'no', label: 'Serbest Ticaretle Devam', summary: 'Serbest Ticaret', reform: true, apply: { addTrait: 'free_trade' } },
    ]),
  card('ned', 'ned', 3, 'ned_thorbecke_1848', 'Thorbecke Anayasası', [1845, 1848, 1855], 'Anayasa',
    'Avrupa\'yı saran devrimlerden çekinen kral, liberal Thorbecke\'nin hazırladığı anayasayı kabul edebilir.',
    [
      { id: 'accept', label: 'Anayasayı Kabul Et', summary: 'Anayasa · Meşruti monarşi · +6 İstikrar', reform: true, ai: 1.4,
        apply: { addTrait: 'constitution', government: 'constitutional_monarchy', stability: 6 } },
      { id: 'reject', label: 'Kral Yetkisini Koru', summary: '-6 İstikrar · +6 Huzursuzluk', apply: { stability: -6, unrestAll: 6 } },
    ]),
  card('ned', 'ned', 4, 'ned_colonial_1870', 'Liberal Sömürge Politikası', [1860, 1870, 1885], 'Sömürge',
    'Multatuli\'nin "Max Havelaar"ı zorunlu ekimin acımasızlığını gözler önüne serdi. Sistem kaldırılmalı mı?',
    [
      { id: 'abolish', label: 'Zorunlu Ekimi Kaldır', summary: 'Zorunlu Ekim Sistemi kalkar · +6 Prestij', reform: true, ai: 1.2, apply: { removeTrait: 'cultivation_system', prestige: 6 } },
      { id: 'keep', label: 'Geliri Koru', summary: '+0,5 mevsimlik gelir · Liberal tepkisi', apply: { cost: -0.5, factionApproval: { liberal: -10 } } },
    ], { conditions: { hasTrait: 'cultivation_system' } }),

  // ───────── İsveç ─────────
  card('swe', 'swe', 1, 'swe_gustav_1792', 'III. Gustav\'a Suikast', [1792, 1792, 1795], 'Hanedan',
    'Operada maskeli balo sırasında kral vuruldu. Soylu muhalefet güçleniyor.',
    [
      { id: 'regency', label: 'Naiplik Meclisi', summary: '+5 İstikrar · -4 Prestij', ai: 1.4, apply: { stability: 5, prestige: -4 } },
      { id: 'purge', label: 'Komplocuları Tasfiye Et', summary: '+5 Meşruiyet · -5 İstikrar', apply: { legitimacy: 5, stability: -5 } },
    ]),
  card('swe', 'swe', 2, 'swe_constitution_1809', '1809 Anayasası', [1805, 1809, 1815], 'Anayasa',
    'Finlandiya\'nın kaybından sonra subaylar IV. Gustav Adolf\'u tahttan indirdi. Yeni bir anayasa güçler ayrılığı getirebilir.',
    [
      { id: 'adopt', label: 'Hükümet Biçimi Yasası', summary: 'Anayasa · Meşruti monarşi · +6 İstikrar', reform: true, ai: 1.4,
        apply: { addTrait: 'constitution', government: 'constitutional_monarchy', stability: 6 } },
      { id: 'no', label: 'Mutlakiyete Dön', summary: '+4 Meşruiyet · Liberal tepkisi', apply: { legitimacy: 4, factionApproval: { liberal: -10 } } },
    ]),
  card('swe', 'swe', 3, 'swe_bernadotte_1810', 'Bernadotte Veliaht', [1809, 1810, 1818], 'Hanedan',
    'Riksdag, Fransız mareşali Jean-Baptiste Bernadotte\'u veliaht prens seçmeyi düşünüyor.',
    [
      { id: 'elect', label: 'Bernadotte\'u Seç', summary: 'Modern Ordu · +8 Prestij · Fransa +10', ai: 1.4, apply: { addTrait: 'modern_army', prestige: 8, relations: { fra: 10 } } },
      { id: 'danish', label: 'Danimarka Prensini Seç', summary: 'Danimarka +15 · +4 İstikrar', apply: { relations: { den: 15 }, stability: 4 } },
    ]),
  card('swe', 'swe', 4, 'swe_folkskola_1842', 'Folkskola Yasası', [1835, 1842, 1855], 'Eğitim',
    'Her kilise bölgesinde en az bir halk okulu açılması öneriliyor.',
    [
      { id: 'pass', label: 'Halk Okullarını Aç', summary: 'Halk Okulları · +3 Okuryazarlık · 1 mevsimlik gelir', reform: true, ai: 1.5, apply: { addTrait: 'public_schools', literacy: 3, cost: 1 } },
      { id: 'no', label: 'Kiliseye Bırak', summary: 'Din adamları memnun', apply: { factionApproval: { clerical: 10 } } },
    ], { conditions: { notTrait: 'public_schools' } }),

  // ───────── Lehistan ─────────
  card('pol', 'pol', 1, 'pol_may3_1791', '3 Mayıs Anayasası', [1790, 1791, 1793], 'Anayasa',
    'Dört Yıllık Sejm liberum vetoyu kaldıran, kentlilere hak tanıyan modern bir anayasa hazırladı. Komşular kaygılı.',
    [
      { id: 'adopt', label: 'Anayasayı Kabul Et', summary: 'Altın Özgürlük → Anayasa · Rusya -25 · +10 Prestij', reform: true, ai: 1.4,
        apply: { removeTrait: 'golden_liberty', addTrait: 'constitution', government: 'constitutional_monarchy', relations: { rus: -25, pru: -10 }, prestige: 10 } },
      { id: 'reject', label: 'Soyluların Ayrıcalıklarını Koru', summary: '+6 Meşruiyet · Rusya +10', apply: { legitimacy: 6, relations: { rus: 10 } } },
    ]),
  card('pol', 'pol', 2, 'pol_targowica_1792', 'Targowica Konfederasyonu', [1792, 1792, 1795], 'İç Savaş',
    'Anayasa karşıtı magnatlar Rus çariçesinin desteğiyle bir konfederasyon kurdu.',
    [
      { id: 'fight', label: 'Anayasayı Savun', summary: '-8 İstikrar · +8 Prestij · Rusya -15', ai: 1.2, apply: { stability: -8, prestige: 8, relations: { rus: -15 } } },
      { id: 'yield', label: 'Konfederasyona Katıl', summary: 'Anayasa kalkar · Rusya +20 · -12 Meşruiyet', apply: { removeTrait: 'constitution', addTrait: 'golden_liberty', relations: { rus: 20 }, legitimacy: -12 } },
    ], { requiresDecisionId: 'pol_may3_1791', requiresChoiceId: 'adopt' }),
  card('pol', 'pol', 3, 'pol_kosciuszko_1794', 'Kościuszko Ayaklanması', [1793, 1794, 1800], 'Ordu',
    'Tadeusz Kościuszko köylüleri tırpanlarla silahlandırıp yabancı orduya karşı ayaklanma çağrısı yapıyor.',
    [
      { id: 'rise', label: 'Ulusal Ayaklanma, Köylüleri Silahlandır', summary: 'Zorunlu Askerlik · -8 İstikrar · +10 Prestij · Soylu tepkisi', reform: true, ai: 1.2,
        apply: { addTrait: 'conscription', stability: -8, prestige: 10, factionApproval: { royalist: -10 } } },
      { id: 'no', label: 'Diplomasiye Güven', summary: '+5 İstikrar · -6 Prestij', apply: { stability: 5, prestige: -6 } },
    ]),
  tierCard('pol', 'pol', 4, 'pol_tier_up', 'Ulusal Eğitim Komisyonunun Mirası', 1, [1815, 1850, 1899],
    'Avrupa\'nın ilk eğitim bakanlığının yetiştirdiği kuşak devleti yenilemeye hazır.', 'Lehistan modernleşme reformu', 'Yenilenmeyi Başlat'),

  // ───────── ABD ─────────
  card('usa', 'usa', 1, 'usa_hamilton_1791', 'Hamilton\'un Mali Planı', [1790, 1791, 1795], 'Ekonomi',
    'Hazine Bakanı Hamilton eyalet borçlarının federal hükümetçe üstlenilmesini ve bir ulusal banka kurulmasını öneriyor.',
    [
      { id: 'adopt', label: 'Ulusal Bankayı Kur', summary: '+8 Bürokrasi · +1 mevsimlik gelir · Radikal tepkisi', reform: true, ai: 1.4,
        apply: { bureaucracy: 8, cost: -1, factionApproval: { jacobin: -8, liberal: 8 } } },
      { id: 'reject', label: 'Eyaletlerin Hakları (Jefferson)', summary: '+5 İstikrar · +5 Meşruiyet', apply: { stability: 5, legitimacy: 5 } },
    ]),
  card('usa', 'usa', 2, 'usa_monroe_1823', 'Monroe Doktrini', [1818, 1823, 1832], 'Diplomasi',
    'Latin Amerika bağımsızlıklarını kazanırken Avrupa\'nın kıtaya yeniden müdahalesine karşı bir ilke ilan edilebilir.',
    [
      { id: 'proclaim', label: 'Doktrini İlan Et', summary: 'Monroe Doktrini · +8 Prestij · İspanya -10', ai: 1.5, apply: { addTrait: 'monroe_doctrine', prestige: 8, relations: { esp: -10, gbr: 5 } } },
      { id: 'no', label: 'Tarafsız Kal', summary: '+3 İstikrar', apply: { stability: 3 } },
    ]),
  card('usa', 'usa', 4, 'usa_homestead_1862', 'Homestead Yasası', [1855, 1862, 1872], 'Toplum',
    'Batıdaki kamu topraklarının beş yıl işleyen her yerleşimciye 160 akre olarak verilmesi öneriliyor.',
    [
      { id: 'pass', label: 'Toprağı Yerleşimcilere Ver', summary: '+6 İstikrar · Asker kaynağı +5000 · +4 Prestij', reform: true, ai: 1.5, apply: { stability: 6, manpower: 5000, prestige: 4 } },
      { id: 'sell', label: 'Toprağı Sat', summary: '+2 mevsimlik gelir', apply: { cost: -2 } },
    ]),

  // ───────── Genel modernleşme yolu (kendi yolu olmayan devletler) ─────────
  {
    id: 'gen_army_reform', title: 'Avrupa Usulü Ordu', yearMin: 1800, yearTarget: 1825, yearMax: 1899,
    forTiers: [2, 3, 4], excludeNations: PATH_NATIONS, path: 'generic', step: 1, chainLabel: PATH_NAMES.generic, category: 'Ordu',
    description: 'Avrupalı subaylar ve danışmanlar orduyu Avrupa usulünde yeniden örgütlemeyi teklif ediyor. Eski askerî sınıflar ayrıcalıklarını kaybetmekten korkuyor.',
    conditions: { minTechs: 4, notTrait: 'modern_army' },
    choices: [
      { id: 'adopt', label: 'Yabancı Danışmanları Getir', summary: 'Modern Ordu · 1 mevsimlik gelir · -5 İstikrar', reform: true, ai: 1.3, apply: { addTrait: 'modern_army', cost: 1, stability: -5 } },
      { id: 'no', label: 'Geleneğe Bağlı Kal', summary: '+4 İstikrar · Kart 8 yıl sonra yeniden gelebilir', postpone: 8, apply: { stability: 4 } },
    ],
  },
  {
    id: 'gen_fiscal_reform', title: 'Maliye ve Kadastro Reformu', yearMin: 1805, yearTarget: 1835, yearMax: 1899,
    forTiers: [2, 3, 4], excludeNations: PATH_NATIONS, path: 'generic', step: 2, chainLabel: PATH_NAMES.generic, category: 'Ekonomi',
    description: 'Toprakların ölçülüp vergilerin merkezden toplanması, iltizamın ve aracıların kaldırılması öneriliyor.',
    conditions: { minBureaucracy: 30 },
    choices: [
      { id: 'adopt', label: 'Kadastroyu Başlat', summary: '+8 Bürokrasi · -6 İstikrar · Soylu tepkisi', reform: true, ai: 1.3, apply: { bureaucracy: 8, stability: -6, factionApproval: { royalist: -8 } } },
      { id: 'no', label: 'Mültezimlerle Devam', summary: '+0,5 mevsimlik gelir · Kart 8 yıl sonra yeniden gelebilir', postpone: 8, apply: { cost: -0.5 } },
    ],
  },
  {
    id: 'gen_schools', title: 'İlk Devlet Okulları', yearMin: 1820, yearTarget: 1850, yearMax: 1899,
    forTiers: [2, 3, 4], excludeNations: PATH_NATIONS, path: 'generic', step: 3, chainLabel: PATH_NAMES.generic, category: 'Eğitim',
    description: 'Din okullarının yanına devletin açtığı, memur ve subay yetiştirecek okullar kurulabilir.',
    conditions: { minStability: 30, notTrait: 'public_schools' },
    choices: [
      { id: 'adopt', label: 'Okulları Aç', summary: '+3 Okuryazarlık · +40 Araştırma · 1 mevsimlik gelir · Din adamı tepkisi', reform: true, ai: 1.3, apply: { literacy: 3, research: 40, cost: 1, factionApproval: { clerical: -8 } } },
      { id: 'no', label: 'Medreselere Bırak', summary: 'Din adamları memnun · Kart 8 yıl sonra yeniden gelebilir', postpone: 8, apply: { factionApproval: { clerical: 8 } } },
    ],
  },
  ...[
    { to: 3, from: 4, title: 'Devletin Kuruluşu', target: 1840, desc: 'Aşiret ve boy önderleri ortak bir hazine, düzenli bir ordu ve yazılı yasalar etrafında birleşmeye yakın.' },
    { to: 2, from: 3, title: 'Modernleşme Programı', target: 1855, desc: 'Yeni okullar, tersaneler ve bürokrasiyle devlet geleneksel düzenden çıkmaya hazır.' },
    { to: 1, from: 2, title: 'Sanayi Devletine Geçiş', target: 1870, desc: 'Fabrikalar, demiryolları ve okuryazar bir halk: Batı ile aynı düzeye çıkmanın eşiği.' },
  ].map(({ to, from, title, target, desc }, i): DecisionCard => {
    const seasons = REFORM_SEASONS[to] ?? 12;
    return {
      id: `gen_tier_${from}_${to}`, title, yearMin: 1805, yearTarget: target, yearMax: 1899,
      forTiers: [from], excludeNations: PATH_NATIONS, path: 'generic', step: 4 + i, chainLabel: PATH_NAMES.generic, category: 'Gelişmişlik Reformu',
      description: desc, tierJump: true, conditions: tierUpConditions(to),
      choices: [
        { id: 'start', label: 'Reformu Başlat', summary: `${seasons} mevsimlik reform başlar → düzey ${to} · -5 İstikrar · 1,5 mevsimlik gelir`, reform: true, ai: 1.4,
          apply: { startReform: { toTier: to, seasons, name: title }, stability: -5, cost: 1.5, factionApproval: { royalist: -8, clerical: -8, liberal: 10 } } },
        { id: 'postpone', label: 'Henüz Erken: Ertele', summary: '+3 İstikrar · Kart 5 yıl sonra yeniden gelebilir', ai: 0.6, postpone: 5, apply: { stability: 3 } },
      ],
    };
  }),
];

// Arayüz için: yol adımlarına mevcut zincir kartlarını da ekle (Osmanlı, Fransa, Britanya, ABD)
export const LEGACY_PATH_STEPS: Record<string, Array<{ id: string; step: number }>> = {
  ott: [{ id: 'ott_nizam_1793', step: 1 }, { id: 'ott_tanzimat_1839', step: 4 }],
  fra: [
    { id: 'fra_flight_to_varennes', step: 1 },
    { id: 'fra_terror_1793', step: 2 },
    { id: 'fra_brumaire_1799', step: 2.5 },
    { id: 'fra_continental_system_1806', step: 4 },
    { id: 'fra_july_revolution_1830', step: 5 },
    { id: 'fra_paris_commune_1871', step: 6 },
  ],
  gbr: [{ id: 'gbr_corn_laws_1846', step: 3 }],
  usa: [{ id: 'usa_civil_crisis_1861', step: 3 }],
};
