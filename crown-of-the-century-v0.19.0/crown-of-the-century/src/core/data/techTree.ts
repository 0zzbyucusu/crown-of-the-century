// Crown of the Century — Teknoloji ağacı (HoI4 tarzı: yıl sütunları, dal satırları)
// Maliyet yıla göre artar; tarihsel yılından önce araştırılan teknoloji yıl başına %4 pahalıdır.
import { CultureSphere, TechItem } from '../types';

type Cat = TechItem['category'];
type Eff = NonNullable<TechItem['effects']>;

const eraOf = (year: number): 1 | 2 | 3 | 4 => (year < 1815 ? 1 : year < 1840 ? 2 : year < 1865 ? 3 : 4);
const costOf = (year: number) => Math.round(52 + (year - 1790) * 1.3);

const T = (
  id: string,
  name: string,
  category: Cat,
  year: number,
  lane: string,
  prereqs: string[],
  summary: string,
  effects: Eff,
  unlocks: string[] = [],
  spheres?: CultureSphere[]
): TechItem => ({
  id,
  name,
  category,
  era: eraOf(year),
  year,
  lane,
  cost: costOf(year),
  prereqs,
  summary,
  effects,
  unlocks,
  spheres,
});

// Dal (satır) sırası: arayüz bu sırayla dizer
export const TECH_LANES: Record<Cat, string[]> = {
  toplum: ['Devlet ve İdare', 'Maliye ve Ticaret', 'Eğitim ve Bilim', 'Basın ve Fikirler', 'Toplumsal Refah'],
  sanayi: ['Tekstil ve Makine', 'Enerji ve Metal', 'Ulaşım', 'Kimya ve Malzeme'],
  tarim: ['Tarım', 'Tıp ve Sağlık', 'Gıda ve Kentler'],
  askeri: ['Piyade ve Topçu', 'Örgüt ve Lojistik', 'Donanma'],
};

export const TECH_CATEGORY_LABELS: Record<Cat, string> = {
  toplum: 'Toplum ve Devlet',
  sanayi: 'Sanayi',
  tarim: 'Tarım ve Sağlık',
  askeri: 'Askerî',
};

export const TECH_ITEMS: TechItem[] = [
  // ═══════════════════════ TOPLUM VE DEVLET ═══════════════════════
  // — Devlet ve İdare —
  T('metric_system', 'Metrik Sistem ve Kadastro', 'toplum', 1795, 'Devlet ve İdare', [], 'Ölçü birliği ve tapu kaydı vergiyi ve ticareti düzenler.', { bureaucracy: 10, research: 1 }, ['Bürokrasi +10']),
  T('modern_census', 'Nüfus Sayımı ve İstatistik', 'toplum', 1801, 'Devlet ve İdare', [], 'Düzenli sayım vergi toplamayı ve asker alımını rasyonelleştirir.', { bureaucracy: 6, research: 1 }, ['Jandarma Karakolu']),
  T('prefect_system', 'Vilayet ve Valilik Sistemi', 'toplum', 1805, 'Devlet ve İdare', ['metric_system'], 'Merkezden atanan valiler eyalet özerkliğini kırar.', { bureaucracy: 6, autonomyCap: 80, stabilityDrift: 0.08 }, ['Özerklik sınırı %80']),
  T('civil_code', 'Medeni Kanun ve Hukuk Birliği', 'toplum', 1806, 'Devlet ve İdare', ['prefect_system'], 'Tek bir yazılı hukuk mülkiyeti ve sözleşmeyi güvenceye alır.', { stabilityDrift: 0.15, taxEffMod: 2, bureaucracy: 4 }),
  T('modern_police', 'Modern Polis Teşkilatı', 'toplum', 1829, 'Devlet ve İdare', ['modern_census'], 'Üniformalı, maaşlı polis kentlerde asayişi sağlar.', { unrestMod: -0.3 }),
  T('civil_service_exam', 'Liyakatli Memurluk Sınavı', 'toplum', 1835, 'Devlet ve İdare', ['civil_code'], 'Memurlar torpille değil sınavla alınır.', { bureaucracy: 8, orders: 1 }, ['+1 Emir']),
  T('statistical_office', 'Devlet İstatistik Bürosu', 'toplum', 1848, 'Devlet ve İdare', ['modern_census', 'polytechnic_schools'], 'Ticaret, nüfus ve hasat düzenli ölçülür; bütçe isabetlenir.', { taxEffMod: 3, bureaucracy: 4 }),
  T('telegraph_network', 'Elektrikli Telgraf Ağı', 'toplum', 1850, 'Devlet ve İdare', ['polytechnic_schools'], 'Başkentin emri taşraya saatler içinde ulaşır.', { bureaucracy: 8, autonomyCap: 55, marketAccess: 6 }, ['Telgraf İstasyonu', 'Özerklik sınırı %55']),
  T('civil_registry', 'Nüfus Cüzdanı ve Medeni Kayıt', 'toplum', 1870, 'Devlet ve İdare', ['statistical_office'], 'Her yurttaş kayıt altında; vergi ve askerlik eksiksiz işler.', { taxEffMod: 2, manpower: 5 }),
  T('administrative_courts', 'İdari Yargı ve Danıştay', 'toplum', 1875, 'Devlet ve İdare', ['civil_service_exam', 'civil_registry'], 'Devletin kendisi de hukuka bağlanır; yolsuzluk azalır.', { stabilityDrift: 0.12, bureaucracy: 6 }),

  // — Maliye ve Ticaret —
  T('double_entry_treasury', 'Devlet Muhasebesi (Çift Kayıt)', 'toplum', 1792, 'Maliye ve Ticaret', [], 'Hazine defterleri tüccar usulüyle tutulur; kaçak azalır.', { taxEffMod: 2 }),
  T('political_economy', 'Ekonomi Politik (Smith ve Ricardo)', 'toplum', 1796, 'Maliye ve Ticaret', [], 'Serbest piyasa ve iş bölümü düşüncesi devlet politikasına girer.', { industryMult: 0.03, taxEffMod: 1 }),
  T('consular_service', 'Konsolosluk ve Ticaret Ataşeleri', 'toplum', 1815, 'Maliye ve Ticaret', ['political_economy'], 'Yurtdışındaki konsoloslar tüccarın pazarını genişletir.', { marketAccess: 3 }),
  T('modern_banking', 'Merkez Bankacılığı ve Borsa', 'toplum', 1820, 'Maliye ve Ticaret', ['double_entry_treasury'], 'Devlet ucuza borçlanır, sanayi sermaye bulur.', { interestDelta: -1.4, industryMult: 0.05 }, ['Banka ve Borsa', 'Faiz -1,4']),
  T('customs_union', 'Gümrük Birliği (Zollverein)', 'toplum', 1834, 'Maliye ve Ticaret', ['consular_service'], 'İç gümrükler kalkar, ulusal pazar birleşir.', { marketAccess: 5, industryMult: 0.03 }),
  T('joint_stock', 'Anonim Şirket Hukuku', 'toplum', 1844, 'Maliye ve Ticaret', ['modern_banking'], 'Sınırlı sorumluluk büyük sermayeyi demiryoluna ve fabrikaya akıtır.', { industryMult: 0.05, marketAccess: 2 }),
  T('income_tax_admin', 'Gelir Vergisi İdaresi', 'toplum', 1842, 'Maliye ve Ticaret', ['double_entry_treasury', 'modern_census'], 'Sanayi ve ticaret geliri düzenli vergilendirilir.', { taxEffMod: 4 }),
  T('stock_clearing', 'Telgraflı Borsa ve Kambiyo', 'toplum', 1855, 'Maliye ve Ticaret', ['modern_banking', 'telegraph_network'], 'Sermaye piyasaları birleşir, borç ucuzlar.', { interestDelta: -1.0, marketAccess: 5 }),
  T('gold_standard', 'Altın Standardı', 'toplum', 1871, 'Maliye ve Ticaret', ['stock_clearing'], 'Paraya güven artar, dış borçlanma ucuzlar.', { interestDelta: -0.8, stabilityDrift: 0.08 }),

  // — Eğitim ve Bilim —
  T('scientific_societies', 'Bilim Akademileri ve Dernekler', 'toplum', 1795, 'Eğitim ve Bilim', [], 'Bilginler düzenli toplanır, buluşlar yayımlanır.', { research: 2 }),
  T('public_libraries', 'Halk Kütüphaneleri', 'toplum', 1815, 'Eğitim ve Bilim', ['scientific_societies'], 'Kitap halka açılır; okuma alışkanlığı yayılır.', { research: 1, culture: 1 }, ['Müze ve Kütüphane']),
  T('polytechnic_schools', 'Politeknik Enstitüleri', 'toplum', 1830, 'Eğitim ve Bilim', ['metric_system', 'scientific_societies'], 'Devlet mühendis ve teknisyen yetiştirir.', { research: 4, bureaucracy: 4 }, ['Mühendislik Okulu']),
  T('normal_schools', 'Öğretmen Okulları', 'toplum', 1833, 'Eğitim ve Bilim', ['public_libraries'], 'Eğitimli öğretmenler köy okullarını gerçekten işletir.', { literacy: 0.06 }),
  T('research_university', 'Araştırma Üniversitesi (Humboldt Modeli)', 'toplum', 1840, 'Eğitim ve Bilim', ['polytechnic_schools'], 'Öğretim ile araştırma birleşir; laboratuvar ve seminer doğar.', { research: 4 }),
  T('natural_sciences', 'Doğa Bilimleri ve Evrim Kuramı', 'toplum', 1859, 'Eğitim ve Bilim', ['research_university'], 'Jeoloji, biyoloji ve evrim kuramı dünya görüşünü değiştirir.', { research: 3, culture: 1, stabilityDrift: -0.04 }),
  T('women_education', 'Kız Okulları ve Kadın Eğitimi', 'toplum', 1860, 'Eğitim ve Bilim', ['normal_schools'], 'Kızlar da okula gider; aile okuryazarlığı ikiye katlanır.', { literacy: 0.06, popGrowth: 0.1 }),
  T('compulsory_schooling', 'Zorunlu ve Parasız İlköğretim', 'toplum', 1870, 'Eğitim ve Bilim', ['normal_schools'], 'Her çocuk okula gider; okuma yazma kitleselleşir.', { literacy: 0.12, culture: 1 }),
  T('laboratory_science', 'Sanayi Laboratuvarı ve Patent Sistemi', 'toplum', 1876, 'Eğitim ve Bilim', ['research_university'], 'Şirketler araştırmaya yatırım yapar; buluş korunur.', { research: 4, industryMult: 0.04 }),

  // — Basın ve Fikirler —
  T('romantic_nationalism', 'Romantik Milliyetçilik ve Folklor', 'toplum', 1810, 'Basın ve Fikirler', ['scientific_societies'], 'Halk şarkıları, dil ve tarih ulusal bilinç yaratır.', { culture: 2, militaryLoyalty: 3 }),
  T('rotary_press', 'Rotatif Matbaa ve Posta', 'toplum', 1828, 'Basın ve Fikirler', ['modern_census'], 'Ucuz gazete ve düzenli posta kamuoyunu hızlandırır.', { research: 3, bureaucracy: 3 }),
  T('penny_post', 'Ucuz Posta Pulu', 'toplum', 1840, 'Basın ve Fikirler', ['rotary_press'], 'Herkes mektup yazabilir; ticaret ve aile bağları güçlenir.', { bureaucracy: 3, marketAccess: 2, culture: 1 }),
  T('photography', 'Fotoğraf ve Litografi', 'toplum', 1839, 'Basın ve Fikirler', ['rotary_press', 'optical_glass'], 'Görüntü belgelenir; basın ve bilim yeni bir araç kazanır.', { culture: 1, research: 1 }),
  T('mass_newspapers', 'Kitlesel Gazetecilik', 'toplum', 1855, 'Basın ve Fikirler', ['penny_post'], 'Günlük gazeteler on binlerce satar; siyaset kitleselleşir.', { culture: 2, research: 1 }),
  T('public_opinion', 'Kamuoyu ve Propaganda', 'toplum', 1880, 'Basın ve Fikirler', ['mass_newspapers'], 'Devlet basını yönlendirmeyi öğrenir.', { stabilityDrift: 0.12, militaryLoyalty: 3 }),

  // — Toplumsal Refah —
  T('poor_laws', 'Yoksul Yardımı Yasaları', 'toplum', 1795, 'Toplumsal Refah', [], 'Kilise ve belediye yoksul yardımı düzenli hâle gelir.', { unrestMod: -0.15 }),
  T('savings_banks', 'Tasarruf Sandıkları', 'toplum', 1818, 'Toplumsal Refah', ['poor_laws'], 'Küçük tasarruf sahipleri sisteme bağlanır.', { stabilityDrift: 0.05, taxEffMod: 1 }),
  T('factory_acts', 'Fabrika Yasaları ve Çocuk İşçiliği Yasağı', 'toplum', 1833, 'Toplumsal Refah', ['poor_laws'], 'Çalışma saatleri sınırlanır, müfettişler fabrikayı denetler.', { unrestMod: -0.25, stabilityDrift: 0.08, popGrowth: 0.1 }),
  T('city_planning', 'Kent Planlaması (Haussmann)', 'toplum', 1853, 'Toplumsal Refah', ['factory_acts'], 'Geniş bulvarlar, parklar ve su şebekesi kenti yeniden kurar.', { stabilityDrift: 0.08, health: 2, marketAccess: 2 }),
  T('social_housing', 'Sosyal Konut', 'toplum', 1870, 'Toplumsal Refah', ['factory_acts'], 'İşçi aileleri için sağlıklı, ucuz konut.', { health: 3 }, ['İşçi Konutları']),
  T('trade_unions_legal', 'Sendika Hakkı', 'toplum', 1871, 'Toplumsal Refah', ['factory_acts'], 'İşçi örgütleri yasallaşır; grevler müzakereye döner.', { unrestMod: -0.3 }),
  T('public_sanitation', 'Pasteur Hijyen ve Aşı Ağı', 'toplum', 1882, 'Toplumsal Refah', ['germ_theory'], 'Salgınlar bastırılır, ortalama ömür uzar.', { health: 14, research: 3 }),
  T('social_insurance', 'Sosyal Sigorta (Kaza ve Emeklilik)', 'toplum', 1883, 'Toplumsal Refah', ['trade_unions_legal'], 'İşçi hastalık, kaza ve yaşlılıkta güvence altındadır.', { unrestMod: -0.4, stabilityDrift: 0.15, popGrowth: 0.1 }),
  T('electric_tramway', 'Elektrikli Tramvay ve Şehirleşme', 'toplum', 1888, 'Toplumsal Refah', ['electrification', 'city_planning'], 'Kentler büyür, işe gidip gelmek kolaylaşır.', { bureaucracy: 8, marketAccess: 6, research: 2 }),

  // ═══════════════════════ SANAYİ ═══════════════════════
  // — Tekstil ve Makine —
  T('spinning_mule', 'Mekanik İplik Eğirme (Mule)', 'sanayi', 1790, 'Tekstil ve Makine', [], 'Tek işçi yüzlerce iğ çalıştırır.', { industryMult: 0.05 }),
  T('cotton_gin', 'Çırçır Makinesi', 'sanayi', 1794, 'Tekstil ve Makine', ['spinning_mule'], 'Pamuk tohumdan hızla ayrılır; ucuz pamuk akar.', { industryMult: 0.03 }),
  T('jacquard_loom', 'Mekanik Dokuma (Jacquard)', 'sanayi', 1801, 'Tekstil ve Makine', ['spinning_mule'], 'Delikli kartlarla desenli kumaş makinede dokunur.', { industryMult: 0.1 }, ['Fabrika']),
  T('power_loom', 'Buharlı Dokuma Tezgâhı', 'sanayi', 1815, 'Tekstil ve Makine', ['jacquard_loom', 'watt_engine'], 'Dokuma buhar gücüne geçer.', { industryMult: 0.07 }),
  T('interchangeable_parts', 'Değiştirilebilir Parça', 'sanayi', 1820, 'Tekstil ve Makine', ['power_loom'], 'Standart parçalar onarımı ve seri üretimi mümkün kılar.', { industryMult: 0.05, combat: 3 }),
  T('machine_tools', 'Takım Tezgâhları', 'sanayi', 1840, 'Tekstil ve Makine', ['interchangeable_parts'], 'Torna ve freze makine yapan makineleri üretir.', { industryMult: 0.08 }),
  T('sewing_machine', 'Dikiş Makinesi', 'sanayi', 1851, 'Tekstil ve Makine', ['machine_tools'], 'Hazır giyim sanayisi doğar.', { industryMult: 0.05 }),
  T('assembly_line', 'Seri Üretim ve Standart Parça', 'sanayi', 1890, 'Tekstil ve Makine', ['machine_tools', 'electrification'], 'Montaj hattı ağır sanayide verimi katlar.', { industryMult: 0.18, marketAccess: 6 }),

  // — Enerji ve Metal —
  T('watt_engine', 'Watt Buhar Makinesi', 'sanayi', 1790, 'Enerji ve Metal', [], 'Ayrı yoğuşturuculu buhar makinesi madenden fabrikaya yayılır.', { industryMult: 0.05 }),
  T('puddling', 'Pudlaj Demiri', 'sanayi', 1795, 'Enerji ve Metal', ['watt_engine'], 'Kömürle işlenen dövme demir ucuzlar.', { industryMult: 0.05 }),
  T('hot_blast', 'Sıcak Hava Üflemeli Yüksek Fırın', 'sanayi', 1828, 'Enerji ve Metal', ['puddling'], 'Aynı kömürle üç kat demir.', { industryMult: 0.06 }),
  T('bessemer_process', 'Bessemer Çelik Fırını', 'sanayi', 1856, 'Enerji ve Metal', ['hot_blast', 'steam_locomotive'], 'Ucuz seri çelik ağır sanayi çağını başlatır.', { industryMult: 0.16, marketAccess: 5 }, ['Çelik Dökümhanesi']),
  T('open_hearth', 'Siemens-Martin Fırını', 'sanayi', 1865, 'Enerji ve Metal', ['bessemer_process'], 'Hurdayı da eriten yüksek kaliteli çelik.', { industryMult: 0.08 }),
  T('dynamo', 'Dinamo ve Jeneratör', 'sanayi', 1870, 'Enerji ve Metal', ['open_hearth'], 'Mekanik güç elektriğe çevrilir.', { industryMult: 0.05, research: 1 }),
  T('electrification', 'Sanayi Elektrifikasyonu', 'sanayi', 1882, 'Enerji ve Metal', ['dynamo'], 'Elektrik motorları ve gece vardiyası üretimi katlar.', { industryMult: 0.24, research: 4 }, ['Elektrik Santrali']),
  T('steam_turbine', 'Buhar Türbini', 'sanayi', 1884, 'Enerji ve Metal', ['electrification'], 'Santraller ve gemiler için yüksek verimli güç.', { industryMult: 0.07, naval: 6 }),

  // — Ulaşım —
  T('canal_engineering', 'Kanal Mühendisliği', 'sanayi', 1790, 'Ulaşım', [], 'Havuzlu kanallar ağır yükü ucuza taşır.', { marketAccess: 4 }),
  T('steamboat', 'Nehir Buharlısı', 'sanayi', 1807, 'Ulaşım', ['watt_engine', 'canal_engineering'], 'Nehir akıntısına karşı yük taşınır.', { marketAccess: 4 }),
  T('macadam_roads', 'Makadam Şose ve Köprücülük', 'sanayi', 1816, 'Ulaşım', ['canal_engineering'], 'Yağmurda bozulmayan taş yollar iç ticareti hızlandırır.', { marketAccess: 7 }),
  T('iron_bridges', 'Demir Köprüler', 'sanayi', 1820, 'Ulaşım', ['puddling', 'macadam_roads'], 'Geniş nehirler demirle aşılır.', { marketAccess: 3 }),
  T('steam_locomotive', 'Buharlı Lokomotif ve Ray', 'sanayi', 1829, 'Ulaşım', ['watt_engine', 'iron_bridges'], 'Demiryolu çağı başlar.', { marketAccess: 10, industryMult: 0.08 }, ['Demiryolu']),
  T('railway_network', 'Ulusal Demiryolu Ağı', 'sanayi', 1850, 'Ulaşım', ['steam_locomotive', 'joint_stock'], 'Ana hatlar ülkenin dört yanını birleştirir.', { marketAccess: 6, industryMult: 0.04 }),
  T('internal_combustion', 'İçten Yanmalı Motor ve Otomobil', 'sanayi', 1886, 'Ulaşım', ['oil_drilling', 'rubber_vulcanization'], 'Petrol ve kauçuk talebini sıçratan yeni ulaşım çağı.', { industryMult: 0.14, marketAccess: 8 }),

  // — Kimya ve Malzeme —
  T('optical_glass', 'Optik Cam ve Mercek Dökümü', 'sanayi', 1790, 'Kimya ve Malzeme', [], 'Hassas cam laboratuvarları ve denizcilik aletlerini besler.', { industryMult: 0.06, research: 2 }),
  T('gas_lighting', 'Havagazı Aydınlatması', 'sanayi', 1812, 'Kimya ve Malzeme', ['optical_glass', 'watt_engine'], 'Sokaklar ve fabrikalar gece de aydınlanır.', { industryMult: 0.03, research: 1 }),
  T('portland_cement', 'Portland Çimentosu', 'sanayi', 1824, 'Kimya ve Malzeme', ['gas_lighting'], 'Su altında sertleşen çimento liman ve köprüyü dayanıklı kılar.', { industryMult: 0.03, marketAccess: 2 }),
  T('rubber_vulcanization', 'Kauçuk Vulkanizasyonu', 'sanayi', 1844, 'Kimya ve Malzeme', ['portland_cement', 'chemical_fertilizer'], 'Isıya dayanıklı kauçuk conta, lastik ve kablo.', { industryMult: 0.09, marketAccess: 4 }, ['Kauçuk İşletmesi']),
  T('modern_chemistry', 'Ağır Kimya ve Sentetik Boya', 'sanayi', 1856, 'Kimya ve Malzeme', ['rubber_vulcanization'], 'Boya, ilaç ve patlayıcı hammaddesi sanayileşir.', { industryMult: 0.1, health: 6 }, ['Kimya Tesisi']),
  T('oil_drilling', 'Petrol Sondajı ve Rafinaj', 'sanayi', 1859, 'Kimya ve Malzeme', ['modern_chemistry', 'bessemer_process'], 'Ham petrolden gazyağı, yağlayıcı ve yakıt.', { industryMult: 0.14, marketAccess: 4 }, ['Petrol Kuyusu']),
  T('dynamite', 'Dinamit ve Patlayıcılar', 'sanayi', 1867, 'Kimya ve Malzeme', ['modern_chemistry'], 'Tünel, maden ve top mermisi için güvenli patlayıcı.', { industryMult: 0.04, combat: 3 }),

  // ═══════════════════════ TARIM VE SAĞLIK ═══════════════════════
  // — Tarım —
  T('crop_rotation', 'Dörtlü Ekim Nöbeti', 'tarim', 1790, 'Tarım', [], 'Nadas kalkar, şalgam ve yonca toprağı besler.', { grainMult: 0.14 }),
  T('potato_cultivation', 'Patates Tarımı', 'tarim', 1790, 'Tarım', [], 'Aynı tarladan üç kat kalori; nüfus artışını besler.', { grainMult: 0.06, popGrowth: 0.15 }),
  T('seed_drill', 'Tohum Ekme Makinesi', 'tarim', 1795, 'Tarım', ['crop_rotation'], 'Tohum sırayla ve derinliğinde ekilir.', { grainMult: 0.06 }),
  T('selective_breeding', 'Seçici Hayvan Islahı', 'tarim', 1800, 'Tarım', ['crop_rotation'], 'Daha iri koyun ve sığır; et ve yün artar.', { grainMult: 0.05, popGrowth: 0.1 }),
  T('enclosure', 'Toprak Birleştirme (Çit Hareketi)', 'tarim', 1805, 'Tarım', ['seed_drill'], 'Ortak araziler büyük çiftliklere dönüşür; köylü kente göçer.', { grainMult: 0.08, unrestMod: 0.1 }),
  T('chemical_fertilizer', 'Kimyasal Gübre ve Drenaj (Liebig)', 'tarim', 1840, 'Tarım', ['enclosure', 'scientific_societies'], 'Toprağın kimyası anlaşılır, verim sıçrar.', { grainMult: 0.18 }),
  T('steam_threshing', 'Buharlı Harman ve Değirmen', 'tarim', 1842, 'Tarım', ['seed_drill', 'watt_engine'], 'Büyük çiftliklerde verim katlanır, işgücü sanayiye geçer.', { grainMult: 0.14 }),
  T('mechanized_reaper', 'Mekanik Biçerdöver ve Silo', 'tarim', 1848, 'Tarım', ['steam_threshing'], 'Hasat haftalardan günlere iner.', { grainMult: 0.22 }),
  T('agricultural_colleges', 'Ziraat Mektepleri', 'tarim', 1852, 'Tarım', ['chemical_fertilizer', 'polytechnic_schools'], 'Bilimsel tarım köylüye öğretilir.', { grainMult: 0.06, research: 1 }),
  T('refrigeration_logistics', 'Soğuk Zincir ve Frigorifik Gemi', 'tarim', 1880, 'Tarım', ['mechanized_reaper', 'canning'], 'Et ve tahıl kıtalar arasında bozulmadan taşınır.', { grainMult: 0.16, health: 6 }),

  // — Tıp ve Sağlık —
  T('quarantine_medicine', 'Çiçek Aşısı ve Liman Karantinası', 'tarim', 1796, 'Tıp ve Sağlık', [], 'Jenner aşısı ve karantina salgın ölümlerini azaltır.', { health: 8 }),
  T('stethoscope', 'Stetoskop ve Klinik Tıp', 'tarim', 1816, 'Tıp ve Sağlık', ['quarantine_medicine'], 'Hastalık yatak başında muayeneyle tanınır.', { health: 3 }),
  T('anesthesia', 'Anestezi', 'tarim', 1846, 'Tıp ve Sağlık', ['stethoscope'], 'Eter ve kloroformla acısız ameliyat.', { health: 4 }),
  T('epidemiology', 'Epidemiyoloji ve Temiz Su', 'tarim', 1854, 'Tıp ve Sağlık', ['anesthesia', 'modern_census'], 'Koleranın sudan yayıldığı haritalarla kanıtlanır.', { health: 5 }),
  T('field_surgery', 'Antiseptik Cerrahi ve Sıhhiye', 'tarim', 1867, 'Tıp ve Sağlık', ['epidemiology'], 'Lister usulü antisepsi ameliyat ölümlerini azaltır.', { health: 10, combat: 4 }),
  T('germ_theory', 'Mikrop Kuramı (Pasteur ve Koch)', 'tarim', 1878, 'Tıp ve Sağlık', ['field_surgery'], 'Hastalığın nedeni bulunur; aşı ve serum geliştirilir.', { health: 6, popGrowth: 0.2 }),

  // — Gıda ve Kentler —
  T('canning', 'Konserve (Appert Usulü)', 'tarim', 1810, 'Gıda ve Kentler', ['optical_glass'], 'Gıda aylarca saklanır; ordu ve donanma iaşesi kolaylaşır.', { grainMult: 0.03, combat: 2 }),
  T('sewer_systems', 'Kanalizasyon ve Su Şebekesi', 'tarim', 1858, 'Gıda ve Kentler', ['epidemiology', 'portland_cement'], 'Kentlerin pis suyu dışarı akar, temiz su eve gelir.', { health: 6 }),
  T('pasteurization', 'Pastörizasyon', 'tarim', 1865, 'Gıda ve Kentler', ['sewer_systems'], 'Süt ve şarap ısıtılarak mikroptan arındırılır.', { health: 3, popGrowth: 0.1 }),

  // ═══════════════════════ ASKERÎ ═══════════════════════
  // — Piyade ve Topçu —
  T('gribeauval_artillery', 'Standart Sahra Topçusu (Gribeauval)', 'askeri', 1790, 'Piyade ve Topçu', [], 'Hafif ve standart toplar savaş gücünü artırır.', { combat: 10 }, ['Tophane']),
  T('light_infantry', 'Hafif Piyade ve Avcılar', 'askeri', 1795, 'Piyade ve Topçu', [], 'Dağınık düzende nişancılar düşman hattını yıpratır.', { combat: 5 }),
  T('column_tactics', 'Kol Taktikleri ve Kolordu Sistemi', 'askeri', 1800, 'Piyade ve Topçu', ['gribeauval_artillery'], 'Bağımsız kolordular hızlı yürür, ayrı ayrı savaşır.', { combat: 6 }),
  T('congreve_rockets', 'Congreve Roketleri', 'askeri', 1806, 'Piyade ve Topçu', ['gribeauval_artillery'], 'Hindistan’dan öğrenilen savaş roketi Avrupa’ya gelir.', { combat: 3 }),
  T('percussion_cap', 'Kapsüllü Tüfek', 'askeri', 1825, 'Piyade ve Topçu', ['light_infantry', 'interchangeable_parts'], 'Yağmurda da ateş alan güvenilir tüfek.', { combat: 6 }),
  T('breech_loading', 'Kuyruktan Dolma Tüfek (Dreyse)', 'askeri', 1848, 'Piyade ve Topçu', ['percussion_cap'], 'Yatarak dolan tüfek ateş hızını üçe katlar.', { combat: 14 }),
  T('minie_ball', 'Minié Mermisi ve Yivli Tüfek', 'askeri', 1849, 'Piyade ve Topçu', ['percussion_cap'], 'Yivli namlu menzili ve isabeti katlar.', { combat: 8 }),
  T('rifled_artillery', 'Yivli Top (Armstrong ve Krupp)', 'askeri', 1858, 'Piyade ve Topçu', ['minie_ball', 'bessemer_process'], 'Çelik, arkadan dolma toplar.', { combat: 8 }),
  T('machine_gun', 'Makineli Tüfek (Maxim)', 'askeri', 1884, 'Piyade ve Topçu', ['rifled_artillery', 'machine_tools'], 'Tek silah bir bölüğün ateş gücüne eşit.', { combat: 10 }),
  T('repeating_rifles', 'Seri Atışlı Tüfek ve Ağır Top', 'askeri', 1885, 'Piyade ve Topçu', ['breech_loading', 'rifled_artillery'], 'Şarjörlü tüfek yüzyıl sonu cephesini belirler.', { combat: 20 }),
  T('smokeless_powder', 'Dumansız Barut', 'askeri', 1886, 'Piyade ve Topçu', ['dynamite', 'repeating_rifles'], 'Görünmeyen nişancılar ve uzun menzil.', { combat: 6 }),

  // — Örgüt ve Lojistik —
  T('levee_logistics', 'Seferberlik ve Ordu İaşesi', 'askeri', 1793, 'Örgüt ve Lojistik', [], 'Kitlesel ordular araziden ve depodan beslenir; eyaletlere ulusal muhafız yazılır.', { manpower: 10, garrisonCap: 1000 }),
  T('staff_college', 'Harp Akademisi', 'askeri', 1810, 'Örgüt ve Lojistik', ['column_tactics'], 'Subaylar okulda yetişir.', { combat: 4, militaryLoyalty: 3 }),
  T('military_telegraph', 'Askerî Telgraf', 'askeri', 1855, 'Örgüt ve Lojistik', ['telegraph_network', 'staff_college'], 'Cephe karargâhı başkentle anında konuşur.', { combat: 4 }),
  T('general_staff', 'Genelkurmay ve Demiryolu İkmali', 'askeri', 1857, 'Örgüt ve Lojistik', ['staff_college', 'steam_locomotive'], 'Büyük ordular trenle sevk edilir ve planla yönetilir; garnizonlar demiryoluyla beslenir.', { combat: 16, garrisonCap: 1500 }),
  T('conscription_reserve', 'Yedek Asker Sistemi', 'askeri', 1860, 'Örgüt ve Lojistik', ['staff_college', 'modern_census'], 'Terhis olan asker yedekte kalır; savaşta hızla çağrılır, eyalet garnizonlarını doldurur.', { manpower: 15, garrisonCap: 2000 }),
  T('military_medicine', 'Askerî Sıhhiye ve Kızılhaç', 'askeri', 1864, 'Örgüt ve Lojistik', ['anesthesia'], 'Yaralı asker cepheden geri döner.', { combat: 3, health: 2 }),
  T('war_games', 'Harp Oyunları ve Tatbikat (Kriegsspiel)', 'askeri', 1870, 'Örgüt ve Lojistik', ['general_staff'], 'Savaş önceden masada ve sahada denenir.', { combat: 5 }),

  // — Donanma —
  T('copper_sheathing', 'Bakır Kaplı Fırkateynler', 'askeri', 1790, 'Donanma', [], 'Tekne kurtlanmaz, açık denizde hız kazanır.', { naval: 18 }),
  T('carronade', 'Karronad Topları', 'askeri', 1790, 'Donanma', [], 'Kısa menzilde yıkıcı hafif gemi topu.', { naval: 8 }),
  T('naval_signals', 'Deniz İşaret Sistemi', 'askeri', 1800, 'Donanma', ['copper_sheathing'], 'Filo bayraklarla tek vücut hâlinde manevra yapar.', { naval: 6 }),
  T('paixhans_guns', 'Patlayıcı Mermili Gemi Topu (Paixhans)', 'askeri', 1823, 'Donanma', ['carronade', 'naval_signals'], 'Ahşap gemiyi parçalayan mermiler.', { naval: 12 }),
  T('screw_propeller', 'Vidalı Pervane ve Buharlı Gemi', 'askeri', 1840, 'Donanma', ['paixhans_guns', 'steamboat'], 'Rüzgâra bağlı olmayan savaş gemisi.', { naval: 22 }),
  T('naval_mines', 'Deniz Mayınları', 'askeri', 1855, 'Donanma', ['screw_propeller'], 'Kıyıları ve boğazları ucuza korur.', { naval: 8 }),
  T('steam_ironclad', 'Buharlı Zırhlı Donanma', 'askeri', 1859, 'Donanma', ['screw_propeller', 'hot_blast'], 'Zırhlı gemiler ahşap filoları aşar.', { naval: 32 }, ['Zırhlı Gemi']),
  T('torpedo_boats', 'Torpido ve Kıyı Savunma Filosu', 'askeri', 1878, 'Donanma', ['steam_ironclad', 'dynamite'], 'Küçük botlar büyük zırhlıları tehdit eder.', { naval: 26 }),
  T('naval_war_college', 'Deniz Harp Okulu ve Deniz Gücü Kuramı', 'askeri', 1885, 'Donanma', ['steam_ironclad'], 'Mahan’ın deniz gücü kuramı stratejiyi değiştirir.', { naval: 10 }),
  T('dreadnought_steel', 'Çelik Zırhlı ve Taret Doktrini', 'askeri', 1895, 'Donanma', ['steam_ironclad', 'open_hearth', 'steam_turbine'], 'Okyanus hâkimiyetini pekiştiren modern filo.', { naval: 45 }),

  // ═══════════════════════ KÜLTÜR ALANINA ÖZGÜ ═══════════════════════
  T('nizam_cedid_drill', 'Nizam-ı Cedid Talimi', 'askeri', 1793, 'Piyade ve Topçu', [], 'Avrupa usulü talimli yeni piyade ocakları kurulur.', { combat: 6, militaryLoyalty: -2 }, [], ['islamic']),
  T('sepoy_drill', 'Avrupa Usulü Sipahi Talimi', 'askeri', 1790, 'Piyade ve Topçu', [], 'Fransız subaylarla eğitilmiş tüfekli taburlar.', { combat: 5 }, [], ['indic']),
  T('military_colonies', 'Askerî Koloniler', 'askeri', 1810, 'Örgüt ve Lojistik', [], 'Köylüler hem çiftçi hem asker olarak yerleştirilir; sınır eyaletleri silahlı köylerle korunur.', { manpower: 10, unrestMod: 0.1, garrisonCap: 1500 }, [], ['orthodox']),
  T('rangaku_medicine', 'Rangaku Tıbbı', 'tarim', 1800, 'Tıp ve Sağlık', [], 'Hollanda kitaplarından öğrenilen anatomi ve cerrahi.', { health: 4, research: 1 }, [], ['japanese']),
  T('terrace_irrigation', 'Teras Sulama ve Islak Pirinç', 'tarim', 1800, 'Tarım', [], 'Yamaçlara teraslar, kanallarla düzenli su.', { grainMult: 0.08 }, [], ['seasian', 'confucian', 'japanese']),
  T('self_strengthening_arsenals', 'Kendini Güçlendirme Arsenalleri', 'sanayi', 1861, 'Tekstil ve Makine', ['machine_tools'], 'Batı makineleriyle donanmış devlet arsenalleri ve tersaneleri.', { industryMult: 0.06, combat: 4 }, [], ['confucian']),
];

// Bir ülkenin bu teknolojiyi araştırıp araştıramayacağı (kültür alanına özgü teknolojiler)
export function isTechAvailableToSphere(tech: TechItem, sphere: CultureSphere): boolean {
  return !tech.spheres || tech.spheres.includes(sphere);
}
