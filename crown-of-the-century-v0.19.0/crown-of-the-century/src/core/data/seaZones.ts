// Crown of the Century — Deniz bölgeleri.
// Filolar bu bölgelerde durur ve bölgeden bölgeye yürür. Çoğu bölge Avrupa'dadır.

export interface SeaZoneDef {
  id: string;
  name: string;
  /** Yürüyüş maliyeti: kapalı denizler 1, okyanuslar 2–3 */
  size: number;
  /** Haritadaki bölge noktaları [boylam, enlem]; ilki ad ve filo işaretinin yeridir */
  anchors: Array<[number, number]>;
}

export const SEA_ZONES: SeaZoneDef[] = [
  { id: 'north_sea', name: 'Kuzey Denizi', size: 1, anchors: [[3, 56], [5, 58.5], [2.5, 53.5]] },
  { id: 'channel', name: 'Manş', size: 1, anchors: [[-1.5, 50], [1.2, 50.8], [-4.5, 49.5]] },
  { id: 'baltic', name: 'Baltık Denizi', size: 1, anchors: [[18.5, 56], [20, 58.5], [21, 61.5], [23, 64], [26, 60]] },
  { id: 'biscay', name: 'Biskay Körfezi', size: 1, anchors: [[-5.5, 45.8], [-3, 44.2], [-8.5, 44.8]] },
  { id: 'east_atlantic', name: 'Doğu Atlantik', size: 1, anchors: [[-14, 46], [-12, 39], [-14, 31], [-22, 55], [-8, 61], [6, 66], [-28, 42], [-19, 22]] },
  { id: 'west_med', name: 'Batı Akdeniz', size: 1, anchors: [[4.5, 39.8], [6.5, 37.8], [-2, 36.3], [8, 42.3], [1.5, 38.2]] },
  { id: 'central_med', name: 'Orta Akdeniz', size: 1, anchors: [[17.5, 36.5], [12, 39.2], [12.5, 34.8], [20, 38.3]] },
  { id: 'adriatic', name: 'Adriyatik', size: 1, anchors: [[15.5, 43], [17.8, 41.8], [13.4, 44.6]] },
  { id: 'aegean', name: 'Ege', size: 1, anchors: [[25, 38.6], [24.3, 40], [26, 36.4], [28.4, 40.75]] },
  { id: 'east_med', name: 'Doğu Akdeniz', size: 1, anchors: [[31, 34], [27.5, 34.4], [34.2, 33.6], [24, 34]] },
  { id: 'black_sea', name: 'Karadeniz', size: 1, anchors: [[34, 43.5], [31, 44], [37.5, 42.5], [29.5, 42.6]] },
  { id: 'caspian', name: 'Hazar Denizi', size: 1, anchors: [[50.5, 42], [51.2, 39]] },
  { id: 'west_atlantic', name: 'Batı Atlantik', size: 2, anchors: [[-58, 38], [-70, 32], [-48, 25], [-45, 48], [-58, 50]] },
  { id: 'caribbean', name: 'Karayip ve Meksika Körfezi', size: 1, anchors: [[-76, 16.5], [-90, 25], [-83, 20.5], [-65, 14.5]] },
  { id: 'south_atlantic', name: 'Güney Atlantik', size: 2, anchors: [[-18, -20], [0, -8], [-35, -36], [6, -30], [-48, -50], [-2, 2]] },
  { id: 'indian', name: 'Hint Okyanusu', size: 2, anchors: [[72, 4], [65, -12], [86, 8], [61, 18], [92, -12], [50, -22], [38, 20], [52, 26.5], [108, -26]] },
  { id: 'east_asia', name: 'Doğu Asya Denizleri', size: 2, anchors: [[126, 29], [133, 38], [116, 15], [109, 5], [139, 41], [119, 22]] },
  { id: 'pacific', name: 'Pasifik', size: 3, anchors: [[-140, 25], [172, 20], [-100, -2], [152, -22], [160, 45], [-120, -22], [-86, -32], [148, 52]] },
];

export const SEA_ZONE_BY_ID: Record<string, SeaZoneDef> = Object.fromEntries(SEA_ZONES.map((z) => [z.id, z]));

/** Bölge komşulukları (iki yönlü yazılır). Süveyş (1869 sonrası) ayrıca eklenir. */
const ADJ_PAIRS: Array<[string, string]> = [
  ['north_sea', 'channel'],
  ['north_sea', 'baltic'],
  ['north_sea', 'east_atlantic'],
  ['channel', 'biscay'],
  ['channel', 'east_atlantic'],
  ['biscay', 'east_atlantic'],
  ['east_atlantic', 'west_med'],
  ['east_atlantic', 'west_atlantic'],
  ['east_atlantic', 'south_atlantic'],
  ['east_atlantic', 'caribbean'],
  ['west_med', 'central_med'],
  ['central_med', 'adriatic'],
  ['central_med', 'aegean'],
  ['central_med', 'east_med'],
  ['aegean', 'east_med'],
  ['aegean', 'black_sea'],
  ['west_atlantic', 'caribbean'],
  ['west_atlantic', 'south_atlantic'],
  ['south_atlantic', 'indian'],
  ['south_atlantic', 'pacific'],
  ['indian', 'east_asia'],
  ['indian', 'pacific'],
  ['east_asia', 'pacific'],
];

export const SUEZ_YEAR = 1869;
export const SUEZ_PAIR: [string, string] = ['east_med', 'indian'];

/** Boğazlar: iki bölge arasından geçmek için bu eyaletin denetleyicisi geçen ülkeye düşman olmamalı */
export const STRAITS: Array<{ a: string; b: string; provinceId: string; name: string }> = [
  { a: 'aegean', b: 'black_sea', provinceId: 'istanbul', name: 'İstanbul ve Çanakkale Boğazları' },
  { a: 'north_sea', b: 'baltic', provinceId: 'copenhagen', name: 'Danimarka Boğazları' },
];

export function getZoneNeighbors(zoneId: string, year: number): string[] {
  const out: string[] = [];
  for (const [a, b] of ADJ_PAIRS) {
    if (a === zoneId) out.push(b);
    else if (b === zoneId) out.push(a);
  }
  if (year >= SUEZ_YEAR) {
    if (zoneId === SUEZ_PAIR[0]) out.push(SUEZ_PAIR[1]);
    else if (zoneId === SUEZ_PAIR[1]) out.push(SUEZ_PAIR[0]);
  }
  return out;
}

/** Liman eyaletlerinin açıldığı deniz bölgeleri */
export const PORT_ZONES: Record<string, string[]> = {
  flandre: ['channel', 'north_sea'],
  normandy: ['channel'],
  brittany: ['channel', 'biscay'],
  aquitaine: ['biscay'],
  languedoc: ['west_med'],
  provence: ['west_med'],
  london: ['channel', 'north_sea'],
  midlands: ['east_atlantic'],
  scotland: ['north_sea', 'east_atlantic'],
  ireland: ['east_atlantic'],
  canada_east: ['west_atlantic'],
  bengal: ['indian'],
  madras: ['indian'],
  bombay: ['indian'],
  sydney: ['pacific'],
  istanbul: ['aegean', 'black_sea'],
  rumelia: ['aegean'],
  bursa: ['aegean'],
  izmir: ['aegean'],
  trabzon: ['black_sea'],
  syria: ['east_med'],
  iraq: ['indian'],
  egypt: ['east_med', 'indian'],
  stpetersburg: ['baltic'],
  riga: ['baltic'],
  crimea: ['black_sea'],
  astrakhan: ['caspian'],
  okhotsk: ['pacific'],
  manchuria: ['east_asia'],
  shanghai: ['east_asia'],
  canton: ['east_asia'],
  fujian: ['east_asia'],
  brabant: ['north_sea', 'channel'],
  east_prussia: ['baltic'],
  westphalia: ['north_sea'],
  holland: ['north_sea'],
  batavia: ['east_asia', 'indian'],
  capetown: ['south_atlantic', 'indian'],
  stockholm: ['baltic'],
  helsinki: ['baltic'],
  copenhagen: ['baltic', 'north_sea'],
  oslo: ['north_sea'],
  genoa: ['west_med'],
  venetia: ['adriatic'],
  papal: ['central_med', 'adriatic'],
  naples: ['central_med'],
  sicily: ['central_med', 'west_med'],
  catalonia: ['west_med'],
  navarre: ['biscay'],
  andalusia: ['east_atlantic', 'west_med'],
  cuba: ['caribbean'],
  mexico: ['caribbean', 'pacific'],
  bogota: ['caribbean', 'pacific'],
  peru: ['pacific'],
  laplata: ['south_atlantic'],
  portugal: ['east_atlantic'],
  brazil_rio: ['south_atlantic'],
  brazil_bahia: ['south_atlantic'],
  philadelphia: ['west_atlantic'],
  newyork: ['west_atlantic'],
  boston: ['west_atlantic'],
  virginia: ['west_atlantic'],
  charleston: ['west_atlantic'],
  philippines: ['east_asia'],
  mississippi: ['caribbean'],
  isfahan: ['indian'],
  muscat: ['indian'],
  mysore: ['indian'],
  edo: ['east_asia', 'pacific'],
  kyoto: ['east_asia'],
  kyushu: ['east_asia'],
  hokkaido: ['east_asia', 'pacific'],
  seoul: ['east_asia'],
  pyongyang: ['east_asia'],
  bangkok: ['east_asia'],
  hue: ['east_asia'],
  ava: ['indian'],
  marrakesh: ['east_atlantic'],
  kongo: ['south_atlantic'],
  zambezi: ['indian'],
};

export function getProvinceZones(provinceId: string): string[] {
  return PORT_ZONES[provinceId] ?? [];
}

/** Bölgeye kıyısı olan liman eyaletleri */
export function getZoneCoastProvinces(zoneId: string): string[] {
  return Object.entries(PORT_ZONES)
    .filter(([, zs]) => zs.includes(zoneId))
    .map(([pid]) => pid);
}
