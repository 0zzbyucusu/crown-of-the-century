// Kültür alanları ve kültüre göre bina adları.
// Bir binanın adı önce eyaletin çoğunluk dinine (ibadethane), sonra ülkenin kültür alanına göre seçilir.
import { BuildingId, CultureSphere, Province } from '../types';

export const CULTURE_SPHERE_LABELS: Record<CultureSphere, string> = {
  catholic: 'Katolik Avrupa',
  protestant: 'Protestan Dünya',
  orthodox: 'Ortodoks Dünya',
  islamic: 'İslam Dünyası',
  indic: 'Hint Alt Kıtası',
  confucian: 'Konfüçyüsçü Doğu Asya',
  japanese: 'Japonya',
  seasian: 'Güneydoğu Asya',
  african: 'Afrika',
  native: 'Yerli Amerika',
};

export const NATION_SPHERE: Record<string, CultureSphere> = {
  fra: 'catholic', esp: 'catholic', por: 'catholic', aut: 'catholic', bav: 'catholic', pol: 'catholic',
  pie: 'catholic', ven: 'catholic', pap: 'catholic', nap: 'catholic',
  gbr: 'protestant', pru: 'protestant', sax: 'protestant', ned: 'protestant', swe: 'protestant', den: 'protestant',
  swi: 'protestant', usa: 'protestant',
  rus: 'orthodox', eth: 'orthodox',
  ott: 'islamic', per: 'islamic', afg: 'islamic', buk: 'islamic', naj: 'islamic', oma: 'islamic', mor: 'islamic', waf: 'islamic',
  mar: 'indic', mys: 'indic', sik: 'indic',
  qng: 'confucian', kor: 'confucian', dai: 'confucian',
  jpn: 'japanese',
  sia: 'seasian', bur: 'seasian',
  saf: 'african',
  wna: 'native',
};

export function getNationSphere(nationId: string): CultureSphere {
  return NATION_SPHERE[nationId] ?? 'catholic';
}

type NameTable = Partial<Record<CultureSphere, string>>;

// Kültür alanına göre bina adları (tanımsız alanlar genel adı kullanır)
const BUILDING_SPHERE_NAMES: Partial<Record<BuildingId, NameTable>> = {
  farm_estate: {
    orthodox: 'Malikâne Tarlaları (Pomeştiye)', islamic: 'Çiftlik ve Has Arazisi', indic: 'Zamindari Tarlaları',
    confucian: 'Pirinç ve Darı Tarlaları', japanese: 'Pirinç Tarlaları (Ta)', seasian: 'Pirinç Tarlaları', african: 'Köy Tarlaları', native: 'Avlak ve Mısır Tarlası',
  },
  workshop: {
    islamic: 'Lonca Atölyesi', indic: 'Karkhana Atölyesi', confucian: 'Zanaat Atölyesi', japanese: 'Zanaat Atölyesi (Shokunin)',
    orthodox: 'Kustar Atölyesi', african: 'Demirci ve Dokumacı Atölyesi',
  },
  school: {
    catholic: 'Kolej ve Cemaat Okulu', protestant: 'Halk Okulu', orthodox: 'Kilise ve Gymnasium Okulu', islamic: 'Mektep ve Rüştiye',
    indic: 'Pathşala', confucian: 'Sishu (Klasik Okul)', japanese: 'Terakoya', seasian: 'Tapınak Okulu', african: 'Köy Okulu', native: 'Kabile Okulu',
  },
  university: {
    catholic: 'Üniversite', protestant: 'Araştırma Üniversitesi', orthodox: 'İmparatorluk Üniversitesi', islamic: 'Darülfünun',
    indic: 'Sanskrit ve Fars Koleji', confucian: 'Hanlin Akademisi', japanese: 'Shōheikō Akademisi', seasian: 'Saray Akademisi',
  },
  hospital: {
    islamic: 'Darüşşifa', confucian: 'Hekimhane', japanese: 'Yōjōsho (Şifahane)', indic: 'Ayurveda Şifahanesi', orthodox: 'Hastane',
  },
  printing_press: {
    islamic: 'Matbaa-i Âmire', confucian: 'Kitap Baskıevi', japanese: 'Mokuhanga Baskıevi', indic: 'Taş Baskı Matbaası',
  },
  fortress: {
    catholic: 'Yıldız Kale (Vauban)', protestant: 'Yıldız Kale', orthodox: 'Kremlin ve Tabya', islamic: 'Tabya ve Kale', indic: 'Kila (Hint Kalesi)',
    confucian: 'Sur ve Kule', japanese: 'Jōkaku (Şato)', seasian: 'Sur ve Hendek', african: 'Toprak Sur', native: 'Ahşap Palisat',
  },
  port: { islamic: 'İskele ve Liman', japanese: 'Liman (Minato)' },
  arsenal: {
    catholic: 'Arsenal', protestant: 'Kraliyet Arsenali', orthodox: 'Tula Tipi Silah Fabrikası', islamic: 'Tophane-i Âmire',
    indic: 'Top Dökümhanesi', confucian: 'Makine Arsenali', japanese: 'Silah Atölyesi (Teppō)',
  },
  shipyard: { islamic: 'Tersane-i Âmire', japanese: 'Tersane (Zōsenjo)', confucian: 'Fuzhou Tipi Tersane', orthodox: 'Amiralite Tersanesi' },
  barracks: {
    islamic: 'Kışla-i Hümayun', japanese: 'Samuray Garnizonu', confucian: 'Sancak Kışlası', indic: 'Sipahi Karargâhı', orthodox: 'Alay Kışlası',
  },
  granary: {
    islamic: 'Hububat Ambarı', confucian: 'Daimî Ambar (Changpingcang)', japanese: 'Pirinç Ambarı (Kura)', indic: 'Kothi Ambarı',
    orthodox: 'Köy Ambarı',
  },
  customs_house: { islamic: 'Gümrük Emaneti', confucian: 'Hong Gümrüğü', japanese: 'Gümrük (Unjōsho)' },
  bank: { islamic: 'Banka ve Sarraflar Çarşısı', confucian: 'Piaohao (Havale Evi)', japanese: 'Ryōgaeya ve Banka', indic: 'Sarraf ve Banka' },
  telegraph_office: { islamic: 'Telgrafhane' },
  opera_house: {
    catholic: 'Opera Binası', protestant: 'Konser Salonu ve Tiyatro', orthodox: 'İmparatorluk Tiyatrosu', islamic: 'Tiyatro ve Kıraathane',
    indic: 'Saray Sahnesi', confucian: 'Opera Sahnesi', japanese: 'Kabuki Tiyatrosu', seasian: 'Saray Dans Sahnesi', african: 'Şenlik Meydanı', native: 'Şenlik Alanı',
  },
  museum_library: {
    islamic: 'Kütüphane ve Müze-i Hümayun', confucian: 'İmparatorluk Kütüphanesi', japanese: 'Bunko (Kütüphane)', indic: 'Kütüphane ve Müze',
  },
  police_station: {
    catholic: 'Jandarma Karakolu', protestant: 'Polis Karakolu', orthodox: 'Polis ve Jandarma', islamic: 'Zaptiye Karakolu',
    confucian: 'Yamen (Sulh Dairesi)', japanese: 'Bugyōsho', indic: 'Kotwali', seasian: 'Muhafız Karakolu',
  },
  cotton_plantation: { indic: 'Pamuk Tarlaları', islamic: 'Pamuk Tarlaları', confucian: 'Pamuk Tarlaları', african: 'Pamuk Tarlaları' },
  vineyard: {
    catholic: 'Bağ ve Şaraphane', protestant: 'Bağ ve Şaraphane', orthodox: 'Bağ ve Şaraphane', islamic: 'Bağ ve Meyve Bahçesi',
    indic: 'Çay ve Baharat Bahçesi', confucian: 'Çay Bahçesi', japanese: 'Sake İmalathanesi', seasian: 'Baharat Bahçesi', african: 'Kahve ve Baharat Bahçesi',
  },
  engineering_school: {
    catholic: 'Politeknik Okulu', protestant: 'Teknik Yüksekokul', orthodox: 'Mühendisler Kolordusu Okulu', islamic: 'Mühendishane-i Berr-i Hümayun',
    confucian: 'Tongwen Guan (Yabancı Bilimler Okulu)', japanese: 'Bansho Shirabesho (Batı Bilimleri)', indic: 'Mühendislik Koleji',
  },
  workers_housing: { japanese: 'İşçi Nagaya Konutları' },
};

// İbadethane adı eyaletin çoğunluk dinine göre
function worshipName(religion: string, nationId: string): string {
  // Çoğunluk dini: "Ortodoks/İslam" gibi karma kayıtlarda ilk sıradaki
  const r = religion.toLocaleLowerCase('tr-TR').split('/')[0].trim();
  if (nationId === 'sik' || r.startsWith('sih')) return 'Gurdwara';
  if (nationId === 'eth') return 'Tewahedo Kilisesi';
  if (r.includes('şii')) return 'Cami ve İmamzade';
  if (r.includes('islam')) return 'Cami ve Külliye';
  if (r.startsWith('ortodoks')) return 'Ortodoks Kilisesi';
  if (r.startsWith('katolik')) return 'Katedral';
  if (r.startsWith('protestan')) return 'Protestan Kilisesi';
  if (r.startsWith('hindu')) return 'Mandir (Hindu Tapınağı)';
  if (r.startsWith('şinto')) return 'Şinto Mabedi ve Budist Tapınağı';
  if (r.startsWith('budist')) return 'Wat (Budist Tapınağı)';
  if (r.startsWith('konfüçyüs')) return 'Konfüçyüs Tapınağı';
  if (r.startsWith('yerel')) return 'Kutsal Koru';
  return 'Mabet';
}

export function getBuildingLabel(
  buildingId: BuildingId,
  nationId: string,
  defaultLabel: string,
  province?: Pick<Province, 'religionMix'>
): string {
  if (buildingId === 'place_of_worship') {
    const rel = province?.religionMix?.[0]?.name ?? '';
    return worshipName(rel, nationId);
  }
  const sphere = getNationSphere(nationId);
  return BUILDING_SPHERE_NAMES[buildingId]?.[sphere] ?? defaultLabel;
}
