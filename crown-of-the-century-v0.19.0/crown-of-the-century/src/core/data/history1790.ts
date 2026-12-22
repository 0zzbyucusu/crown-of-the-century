// 1790 tarihsel kalibrasyon verisi (v0.20). Kaynak tablosu: "1790 verisi: oyun ve tarih karşılaştırması" belgesi.
// Değerler yaklaşık tarihsel tahminlerdir (McEvedy–Jones nüfus atlası, 1787 İspanya, 1790 ABD ve 1792 Japon
// sayımları, Maddison verileri, dönemin bütçe, ordu ve donanma kayıtları üzerine ikincil literatür).

// Eyalet nüfusu (bin kişi)
export const PROVINCE_POP_1790: Record<string, number> = {
  // Fransa ~28 milyon
  ile_de_france: 3580, flandre: 2310, normandy: 2070, brittany: 1870, champagne: 1720, lorraine: 1990, loire: 1900,
  burgundy: 1810, aquitaine: 2020, auvergne: 1580, lyon: 2280, pyrenees: 1110, languedoc: 1840, provence: 1920,
  // Britanya: anayurt ~14,4 milyon, sömürgeler ~32 milyon
  london: 4800, midlands: 3500, scotland: 1600, ireland: 4500,
  canada_east: 160, hudson: 20, bengal: 25000, madras: 5000, bombay: 1800, sydney: 3,
  // Osmanlı ~23 milyon
  istanbul: 2000, rumelia: 2600, serbia: 1800, wallachia: 2100, bursa: 1500, izmir: 1600, ankara: 1900,
  trabzon: 1200, erzurum: 1200, syria: 2000, iraq: 1300, egypt: 3800,
  // Rusya ~30 milyon
  stpetersburg: 1600, moscow: 8500, kiev: 7000, riga: 1300, crimea: 1000, kazan: 5100, astrakhan: 1000,
  urals: 2500, caucasus: 900, omsk: 700, irkutsk: 350, okhotsk: 50,
  // Qing ~300 milyon
  beijing: 66500, manchuria: 3000, shanghai: 85000, wuhan: 50000, canton: 25000, fujian: 15000, sichuan: 15000,
  xian: 30000, yunnan: 8000, xinjiang: 1500, tibet: 1000,
  // Avusturya ~23 milyon
  austria: 4000, bohemia: 4500, hungary: 7800, galicia: 3300, brabant: 2300, lombardy: 1100,
  // Prusya ~5,7 milyon
  brandenburg: 1800, east_prussia: 1300, silesia: 1800, westphalia: 350, rhineland: 450,
  // Orta Avrupa
  bavaria: 2100, saxony: 1900, switzerland: 1700,
  holland: 2100, batavia: 4000, capetown: 70,
  stockholm: 2200, helsinki: 700,
  copenhagen: 1650, oslo: 850,
  warsaw: 5800, vilnius: 3200,
  piedmont: 2300, genoa: 900,
  venetia: 2300, papal: 2400,
  naples: 4900, sicily: 1600,
  // İspanya: anayurt ~10,5 milyon, sömürgeler ~10,7 milyon
  castile: 3700, catalonia: 2300, navarre: 2100, andalusia: 2400,
  cuba: 270, mexico: 4800, bogota: 1800, peru: 1200, laplata: 1000, philippines: 1600, mississippi: 40,
  // Portekiz
  portugal: 3000, brazil_rio: 1400, brazil_bahia: 1100,
  // ABD 1790 sayımı 3,93 milyon
  philadelphia: 670, newyork: 340, boston: 1010, virginia: 1070, charleston: 720, ohio: 110,
  west_na: 150,
  // Orta Doğu ve Orta Asya
  tehran: 2000, isfahan: 1700, tabriz: 1300,
  kabul: 2200, herat: 1300,
  bukhara: 1500, tashkent: 1100,
  riyadh: 400, muscat: 500,
  // Hindistan
  pune: 12000, delhi: 18000, nagpur: 10000, mysore: 4000, lahore: 4500,
  // Doğu ve Güneydoğu Asya
  edo: 10000, kyoto: 10500, kyushu: 5000, hokkaido: 4500,
  seoul: 8500, pyongyang: 5500,
  bangkok: 3500, hue: 7000, ava: 4000,
  // Afrika
  marrakesh: 3000, gondar: 4000, kano: 5500, timbuktu: 2500, kongo: 2000, zambezi: 2000,
};

// Eyalet okuryazarlığı (yetişkin, %)
export const PROVINCE_LIT_1790: Record<string, number> = {
  ile_de_france: 50, flandre: 44, normandy: 42, brittany: 30, champagne: 42, lorraine: 46, loire: 38, burgundy: 40,
  aquitaine: 36, auvergne: 28, lyon: 42, pyrenees: 26, languedoc: 32, provence: 36,
  london: 55, midlands: 50, scotland: 65, ireland: 32, canada_east: 30, hudson: 30, bengal: 5, madras: 5, bombay: 5, sydney: 40,
  istanbul: 8, rumelia: 4, serbia: 3, wallachia: 3, bursa: 4, izmir: 5, ankara: 3, trabzon: 3, erzurum: 2, syria: 4, iraq: 3, egypt: 3,
  stpetersburg: 15, moscow: 6, kiev: 5, riga: 30, crimea: 4, kazan: 4, astrakhan: 3, urals: 4, caucasus: 4, omsk: 3, irkutsk: 3, okhotsk: 2,
  beijing: 22, manchuria: 14, shanghai: 28, wuhan: 20, canton: 20, fujian: 20, sichuan: 16, xian: 16, yunnan: 12, xinjiang: 5, tibet: 5,
  austria: 30, bohemia: 35, hungary: 18, galicia: 10, brabant: 40, lombardy: 30,
  brandenburg: 48, east_prussia: 40, silesia: 40, westphalia: 46, rhineland: 46,
  bavaria: 35, saxony: 55, switzerland: 60,
  holland: 65, batavia: 4, capetown: 30,
  stockholm: 70, helsinki: 60,
  copenhagen: 65, oslo: 65,
  warsaw: 13, vilnius: 10,
  piedmont: 25, genoa: 24, venetia: 25, papal: 20, naples: 12, sicily: 10,
  castile: 14, catalonia: 20, navarre: 15, andalusia: 12,
  cuba: 15, mexico: 8, bogota: 8, peru: 7, laplata: 15, philippines: 8, mississippi: 25,
  portugal: 12, brazil_rio: 8, brazil_bahia: 6,
  philadelphia: 55, newyork: 55, boston: 75, virginia: 40, charleston: 30, ohio: 45,
  west_na: 2,
  tehran: 5, isfahan: 5, tabriz: 5, kabul: 3, herat: 4, bukhara: 5, tashkent: 4, riyadh: 3, muscat: 4,
  pune: 5, delhi: 5, nagpur: 4, mysore: 5, lahore: 5,
  edo: 45, kyoto: 45, kyushu: 35, hokkaido: 28,
  seoul: 16, pyongyang: 13,
  bangkok: 15, hue: 12, ava: 18,
  marrakesh: 4, gondar: 3, kano: 3, timbuktu: 4, kongo: 2, zambezi: 2,
};

// Gelişmişlik düzeyi: 1 Batı devleti · 2 Gelişen · 3 Geleneksel · 4 Kabile ve dağınık yönetim
export const NATION_TIER_1790: Record<string, number> = {
  gbr: 1, fra: 1, ned: 1, pru: 1, aut: 1, swe: 1, den: 1, sax: 1, bav: 1, swi: 1, pie: 1, ven: 1, usa: 1,
  esp: 2, por: 2, rus: 2, pol: 2, nap: 2, pap: 2, ott: 2,
  qng: 3, jpn: 3, kor: 3, mar: 3, mys: 3, sik: 3, per: 3, afg: 3, buk: 3, dai: 3, sia: 3, bur: 3, mor: 3, eth: 3, oma: 3, naj: 3,
  waf: 4, saf: 4, wna: 4,
};

// Eyaletin kendi bölge düzeyi (sahibinden farklıysa). Etkin düzey = sahibin düzeyi ile bunun kötü olanı.
export const PROVINCE_REGION_TIER_1790: Record<string, number> = {
  // Habsburg'un doğusu daha geri
  hungary: 2, galicia: 2,
  // Sömürgeler ve sınır bölgeleri
  bengal: 3, madras: 3, bombay: 3, sydney: 2, hudson: 2,
  batavia: 3, capetown: 2,
  cuba: 2, mexico: 2, bogota: 2, peru: 2, laplata: 2, philippines: 3, mississippi: 2,
  brazil_rio: 2, brazil_bahia: 2,
  omsk: 3, irkutsk: 3, okhotsk: 3, caucasus: 3,
  iraq: 3,
};

export const TIER_LABELS: Record<number, string> = {
  1: 'Batı devleti',
  2: 'Gelişen devlet',
  3: 'Geleneksel devlet',
  4: 'Kabile ve dağınık yönetim',
};

// Düzey etkileri (ilk öneri; denge aşamasında ayarlanacak)
export const TIER_TAX: Record<number, number> = { 1: 1, 2: 0.75, 3: 0.4, 4: 0.2 };
export const TIER_RESEARCH_COST: Record<number, number> = { 1: 1, 2: 1.25, 3: 1.6, 4: 2 };
export const TIER_COMBAT: Record<number, number> = { 1: 0, 2: -5, 3: -15, 4: -20 };
// Piyasaya katılan nüfus payı: geleneksel toplumlarda halkın çoğu kendi ürettiğini tüketir
export const TIER_MARKET: Record<number, number> = { 1: 1, 2: 0.85, 3: 0.4, 4: 0.3 };
// Giyimde pazar payı daha da düşük: geleneksel hanelerin çoğu kendi dokumasını giyer
export const TIER_TEXTILE_MARKET: Record<number, number> = { 1: 1, 2: 0.85, 3: 0.15, 4: 0.1 };
// Asker toplama ve garnizon gücü
export const TIER_MANPOWER: Record<number, number> = { 1: 1, 2: 0.8, 3: 0.5, 4: 0.4 };
// Atölye ve fabrika verimliliği (vasıflı emek, sermaye, örgütlenme)
export const TIER_INDUSTRY: Record<number, number> = { 1: 1, 2: 0.8, 3: 0.6, 4: 0.5 };
// Okuryazarlık artış hızı: okul ağı, matbaa ve kâğıt; geri bölgelerde yavaş (v0.22)
export const TIER_LITERACY: Record<number, number> = { 1: 1, 2: 0.45, 3: 0.25, 4: 0.15 };
// Asker başına bakım: serf ve köylü askerler, yerel geçim yükü yüzünden geleneksel devletlerde ordu ucuzdur
export const TIER_UPKEEP: Record<number, number> = { 1: 1, 2: 0.7, 3: 0.5, 4: 0.4 };

// Devlet geliri hedefi (Britanya = 100, Hindistan geliri dahil). Prusya domain gelirleriyle, Osmanlı taşra
// gelirleriyle birlikte sayıldı; Rusya, İsveç ve Danimarka büyük ordularını besleyebilsin diye üst sınırda.
export const REVENUE_TARGET_1790: Record<string, number> = {
  gbr: 100, qng: 80, fra: 85, aut: 45, rus: 50, usa: 8, esp: 30, jpn: 25, mar: 20, pru: 22, ott: 22, ned: 15,
  por: 9, nap: 9, kor: 8, pie: 6, den: 7, swe: 6, per: 5, pol: 6, ven: 4, pap: 4, sax: 4, bav: 4, swi: 2,
};

// Kara ordusu hedefi: sahra ordusu + garnizon (kişi), tarihteki büyüklüğün yaklaşık yarısı
export const ARMY_TARGET_1790: Record<string, number> = {
  qng: 300000, rus: 150000, aut: 140000, pru: 95000, fra: 85000, ott: 75000, gbr: 60000, mar: 50000, jpn: 50000,
  esp: 40000, den: 30000, swe: 25000, pol: 25000, pie: 20000, ned: 18000, sax: 15000, nap: 15000, por: 12000,
  bav: 10000, swi: 9000, ven: 5000, usa: 5000, pap: 3000,
};

// Başlangıç donanması (her oyun gemisi ≈ 8 hat gemisi)
export const FLEET_1790: Record<string, number> = {
  gbr: 18, fra: 9, esp: 9, rus: 8, ned: 5, den: 4, swe: 3, ott: 3, por: 2, ven: 1, nap: 1, usa: 0, oma: 1, mor: 1,
  // Hat gemisi olmayan kıyı devletleri: düşük nitelikli kıyı gemileri
  qng: 1, jpn: 1, kor: 1, dai: 1, sia: 1, bur: 1, mys: 1, per: 0, pie: 1, pap: 0,
};

// Tarihsel mali kapasite katsayısı: 1790 gelirlerini tablodaki hedeflere oturtur (test düzeneğiyle ölçülerek ayarlandı)
export const TAX_CALIB_1790: Record<string, number> = { fra: 2.14, gbr: 0.87, ott: 1.22, rus: 2.60, qng: 0.37, aut: 2.28, pru: 1.75, esp: 2.04, usa: 0.35, por: 1.15, ned: 1.36, swe: 1.27, den: 2.06, pol: 0.81, bav: 1.00, sax: 1.86, swi: 0.57, pie: 1.74, ven: 0.50, pap: 1.25, nap: 1.44, per: 3.30, afg: 2.01, buk: 3.01, naj: 5.00, oma: 6.00, mar: 1.71, mys: 2.23, sik: 1.90, jpn: 2.39, kor: 1.04, sia: 1.77, dai: 1.32, bur: 1.71, mor: 1.71, eth: 1.54, waf: 3.01, saf: 5.75, wna: 6.00 };

// Başlangıç sahra orduları (kişi): kara ordusu hedefinden garnizonlar düşülerek bulundu.
// Garnizonu zaten hedefi aşan küçük devletler (ABD, Papalık, Venedik, Portekiz…) yalnız garnizonla başlar.
export const FIELD_TARGET_1790: Record<string, number> = {
  aut: 80000, rus: 80000, pru: 55000, qng: 60000, fra: 25000, ott: 15000, mar: 20000, jpn: 20000, den: 12000,
  swe: 10000, gbr: 10000, pol: 10000, esp: 8000, sax: 8000, pie: 6000, ned: 5000, usa: 0,
};

// Başlangıç borcu (altın). Britanya ve Fransa'nın borcu ağır; iflas sınırının (mevsimlik brüt gelirin 12 katı) altında.
export const DEBT_1790: Record<string, number> = {
  gbr: 5800, fra: 2750, esp: 1550, aut: 1300, rus: 1100, ott: 900, ned: 800,
};
// 1789–90 vergi grevi: Fransa gelirinin ancak yaklaşık %45'ini toplayabiliyor; birkaç yılda toparlanır
export const TAX_COLLAPSE_1790: Record<string, number> = { fra: 0.45 };

// 1790 sanayi ve zanaat (v0.21): bu eyaletlerde maden, atölye ve fabrika seviyeleri tarihe göre yazılır.
// Britanya açık ara önde (Lancashire pamuğu, Midlands kömür ve demiri, Clyde); Fransa demir ve Lyon ipeği;
// Avusturya Hollandası kıtanın kömür ve demir bölgesi; Ural demiri; Asya'da fabrika değil el zanaatı atölyeleri.
export const INDUSTRY_1790: Record<string, Array<{ id: 'mine' | 'workshop' | 'factory'; level: number }>> = {
  midlands: [{ id: 'mine', level: 3 }, { id: 'factory', level: 2 }, { id: 'workshop', level: 2 }],
  london: [{ id: 'workshop', level: 2 }, { id: 'factory', level: 1 }],
  scotland: [{ id: 'mine', level: 2 }, { id: 'workshop', level: 1 }],
  flandre: [{ id: 'mine', level: 2 }, { id: 'workshop', level: 1 }],
  lorraine: [{ id: 'mine', level: 2 }],
  lyon: [{ id: 'workshop', level: 2 }],
  normandy: [{ id: 'workshop', level: 1 }],
  ile_de_france: [{ id: 'workshop', level: 2 }],
  brabant: [{ id: 'mine', level: 2 }, { id: 'workshop', level: 1 }],
  silesia: [{ id: 'mine', level: 2 }, { id: 'workshop', level: 1 }],
  rhineland: [{ id: 'mine', level: 1 }],
  westphalia: [{ id: 'workshop', level: 1 }],
  bohemia: [{ id: 'mine', level: 1 }, { id: 'workshop', level: 2 }],
  urals: [{ id: 'mine', level: 2 }],
  moscow: [{ id: 'workshop', level: 1 }],
  stockholm: [{ id: 'mine', level: 2 }],
  catalonia: [{ id: 'workshop', level: 1 }],
  bursa: [{ id: 'workshop', level: 1 }],
  philadelphia: [{ id: 'workshop', level: 1 }],
  boston: [{ id: 'workshop', level: 1 }],
  shanghai: [{ id: 'workshop', level: 3 }],
  canton: [{ id: 'workshop', level: 2 }],
  beijing: [{ id: 'workshop', level: 2 }],
  bengal: [{ id: 'workshop', level: 2 }],
  madras: [{ id: 'workshop', level: 1 }],
  delhi: [{ id: 'workshop', level: 1 }],
  kyoto: [{ id: 'workshop', level: 2 }],
  edo: [{ id: 'workshop', level: 1 }],
};

// Nüfus artış hızı katsayısı (v0.21): oyunun olağan artışı yılda ~%0,9. 1790–1900 tarihsel artış hızlarına göre:
// Fransa yavaş (%0,33), ABD göçle çok hızlı (%2,7), Rusya ve Prusya hızlı, Asya ve Afrika yavaş.
// Eyaletin ilk sahibine (asli toprak) göre işler; sömürge ve göç bölgeleri ayrıca yazılı.
export const POP_GROWTH_NATION: Record<string, number> = {
  gbr: 0.9, fra: 0.37, pru: 1.25, sax: 0.9, bav: 0.7, swi: 0.7, aut: 0.67, rus: 1.15, pol: 1.2, ott: 0.45,
  esp: 0.58, por: 0.6, ned: 0.9, swe: 0.9, den: 0.9, pie: 0.65, ven: 0.6, pap: 0.55, nap: 0.6,
  usa: 2.7, wna: 0.5,
  qng: 0.29, jpn: 0.39, kor: 0.3, mar: 0.6, mys: 0.6, sik: 0.6, per: 0.4, afg: 0.4, buk: 0.4, naj: 0.4, oma: 0.4,
  dai: 0.62, sia: 0.75, bur: 0.6, mor: 0.3, eth: 0.4, waf: 0.3, saf: 0.3,
};
export const POP_GROWTH_PROVINCE: Record<string, number> = {
  // İrlanda: 1845 kıtlığı ve göç yüzünden yüzyılda yerinde saydı
  ireland: 0.3,
  // Hindistan
  bengal: 0.75, madras: 0.7, bombay: 0.7,
  // Göçmen sömürgeleri
  canada_east: 2.4, hudson: 3.0, sydney: 4.0, capetown: 2.2, mississippi: 2.0,
  // İspanyol ve Portekiz Amerikası, Asya sömürgeleri
  cuba: 1.8, mexico: 1.0, bogota: 1.1, peru: 1.1, laplata: 1.7, philippines: 1.55,
  brazil_rio: 2.0, brazil_bahia: 1.8, batavia: 2.0,
};
