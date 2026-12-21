import { geoNaturalEarth1, geoPath, geoGraticule, geoContains, geoTransform } from 'd3-geo';
import { Delaunay } from 'd3-delaunay';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Geometry, Position } from 'geojson';
import land110m from 'world-atlas/land-110m.json';
import land50m from 'world-atlas/land-50m.json';
import { WORLD_PROVINCES_1790 } from './world1790Seeds';
import { INITIAL_COLONIES_1790 } from './empireEventsData';
import { SEA_ZONES } from './seaZones';

export const ATLAS_W = 1200;
export const ATLAS_H = 560;

// Real World Rivers plotted with authentic [lon, lat] waypoints
const WORLD_RIVERS: Array<{ name: string; coords: Array<[number, number]> }> = [
  { name: 'Seine', coords: [[4.7, 47.5], [2.35, 48.86], [0.15, 49.48]] },
  { name: 'Loire', coords: [[4.1, 45.2], [1.9, 47.9], [-2.2, 47.28]] },
  { name: 'Rhône', coords: [[8.2, 46.5], [4.84, 45.76], [4.65, 43.4]] },
  { name: 'Ren', coords: [[8.6, 46.8], [7.75, 48.58], [6.96, 50.94], [4.3, 51.95]] },
  { name: 'Tuna', coords: [[8.5, 48.0], [16.37, 48.21], [20.46, 44.79], [29.6, 45.2]] },
  { name: 'Volga', coords: [[32.5, 57.2], [44.0, 56.3], [49.1, 55.8], [48.0, 46.3]] },
  { name: 'Nil', coords: [[31.5, 0.5], [32.5, 15.6], [32.9, 24.0], [31.2, 30.0], [31.0, 31.4]] },
  { name: 'Dicle-Fırat', coords: [[39.0, 38.6], [40.0, 35.0], [44.4, 33.3], [48.5, 30.0]] },
  { name: 'İndus', coords: [[80.0, 32.0], [74.0, 33.0], [71.0, 29.0], [67.5, 24.0]] },
  { name: 'Ganj', coords: [[78.5, 30.0], [82.0, 25.5], [88.4, 22.6]] },
  { name: 'Yangtze', coords: [[98.0, 32.0], [106.6, 29.6], [114.3, 30.6], [121.5, 31.2]] },
  { name: 'Sarı Nehir', coords: [[99.0, 35.0], [108.9, 36.0], [116.0, 36.5], [119.0, 37.7]] },
  { name: 'Mississippi', coords: [[-93.0, 45.0], [-90.2, 38.6], [-90.1, 29.95]] },
  { name: 'Amazon', coords: [[-73.2, -3.7], [-60.0, -3.1], [-49.5, -0.3]] },
  { name: 'Kongo', coords: [[25.5, -1.0], [18.0, 0.0], [12.4, -6.0]] },
];

const OCEAN_LABELS: Array<{ label: string; lonlat: [number, number] }> = [
  { label: 'ATLANTİK', lonlat: [-36, 28] },
  { label: 'PASİFİK', lonlat: [-135, 16] },
  { label: 'PASİFİK', lonlat: [162, 16] },
  { label: 'HİNT OKYANUSU', lonlat: [74, -18] },
  { label: 'GÜNEY ATLANTİK', lonlat: [-18, -28] },
];

// Explicit narrow straits / coastal bridges that armies can cross without ocean transport
const NARROW_STRAIT_LAND_PAIRS = new Set<string>([
  'bursa|istanbul',
  'istanbul|rumelia',
  'istanbul|wallachia',
  'helsinki|stpetersburg',
  'egypt|syria',
  'kyushu|kyoto',
  'brazil_rio|laplata',
  'naples|sicily',
  'copenhagen|stockholm',
]);

// Explicit sea gaps that must NEVER become overland walking neighbors (require Naval Transport)
const OPEN_SEA_SEPARATED_PAIRS = new Set<string>([
  'brittany|london',
  'brittany|midlands',
  'flandre|london',
  'flandre|holland',
  'holland|london',
  'london|normandy',
  'ireland|midlands',
  'ireland|scotland',
  'copenhagen|holland',
  'copenhagen|westphalia',
  'copenhagen|oslo',
  'helsinki|riga',
  'kyushu|seoul',
  'edo|seoul',
  'hokkaido|okhotsk',
  'andalusia|marrakesh',
  'catalonia|marrakesh',
  'marrakesh|portugal',
  'marrakesh|sicily',
  'kano|sicily',
  'sicily|timbuktu',
  'naples|rumelia',
  'batavia|hue',
  'bangkok|batavia',
  'izmir|naples',
  'rumelia|sicily',
  'papal|sicily',
]);

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Deterministic fractal midpoint subdivision so both sides of a shared border get the EXACT same curve
function buildCanonicalEdgePoints(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  canonicalKey: string
): Array<[number, number]> {
  // Always subdivide in canonical direction so reverse traversal matches vertex-for-vertex
  const pts: Array<[number, number]> = [[ax, ay], [bx, by]];
  const len = Math.hypot(bx - ax, by - ay);
  const depth = len > 42 ? 3 : len > 16 ? 2 : len > 7 ? 1 : 0;
  let cur = pts;
  for (let lvl = 0; lvl < depth; lvl++) {
    const next: Array<[number, number]> = [];
    for (let i = 0; i < cur.length - 1; i++) {
      const [p1x, p1y] = cur[i];
      const [p2x, p2y] = cur[i + 1];
      const dx = p2x - p1x;
      const dy = p2y - p1y;
      const segLen = Math.hypot(dx, dy);
      next.push([p1x, p1y]);
      if (segLen > 3.5) {
        const mx = (p1x + p2x) * 0.5;
        const my = (p1y + p2y) * 0.5;
        const nx = -dy / segLen;
        const ny = dx / segLen;
        const h = hashStr(`${canonicalKey}_${lvl}_${i}`);
        const jitter = (((h % 1000) / 1000) - 0.5) * 0.26 * segLen;
        const clampedJ = Math.max(-4.5, Math.min(4.5, jitter));
        next.push([
          Math.round((mx + nx * clampedJ) * 10) / 10,
          Math.round((my + ny * clampedJ) * 10) / 10,
        ]);
      }
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

export interface SharedBorderEdge {
  a: string;
  b: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  d: string;
}

export interface RealGeoAtlas {
  landPathD: string;
  graticuleD: string;
  /** Eyaletin dış hattı (kazaların birleşimi), çizim koordinatında. */
  provincePaths: Record<string, string>;
  /** Eyalet merkezi, çizim koordinatında (Avrupa büyütmesi uygulanmış). */
  provinceCenters: Record<string, [number, number]>;
  /** Eyalet merkezi, oyun hesapları için büyütmesiz koordinatta. */
  provinceGameCenters: Record<string, [number, number]>;
  provinceNeighbors: Record<string, string[]>;
  sharedEdges: SharedBorderEdge[];
  /** Bütün eyalet sınırları tek çizgi (her sınır bir kez). */
  provinceBorderD: string;
  /** Eyalet içindeki kaza sınırları tek çizgi. */
  kazaLinesD: string;
  /** Her eyaletin kaza hatları; 0. kaza merkez kazadır. */
  kazaPaths: Record<string, string[]>;
  kazaCenters: Record<string, Array<[number, number]>>;
  colonyPoints: Record<string, [number, number]>;
  rivers: Array<{ name: string; d: string }>;
  oceans: Array<{ label: string; x: number; y: number }>;
  countryCenters: Array<{ ownerId: string; x: number; y: number; count: number }>;
  /** Deniz bölgeleri: tıklanabilir hücreler, bölgeler arası sınır çizgisi ve ad/filo konumu */
  seaZoneCells: Array<{ zoneId: string; d: string }>;
  seaZoneBorderD: string;
  seaZoneCenters: Record<string, [number, number]>;
}

let cachedAtlas: RealGeoAtlas | null = null;

function compactPath(d: string): string {
  return d.replace(/(\.\d)\d+/g, '$1');
}

function ringMaxLat(ring: Position[]): number {
  let maxLat = -90;
  for (let i = 0; i < ring.length; i++) {
    if (ring[i][1] > maxLat) maxLat = ring[i][1];
  }
  return maxLat;
}

function stripAntarctica(landGeo: FeatureCollection<Geometry>): FeatureCollection<Geometry> {
  const keptFeatures: FeatureCollection<Geometry>['features'] = [];
  for (const ft of landGeo.features) {
    const geom = ft.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      if (ringMaxLat(geom.coordinates[0]) >= -56) {
        keptFeatures.push(ft);
      }
    } else if (geom.type === 'MultiPolygon') {
      const polys = geom.coordinates.filter((poly) => ringMaxLat(poly[0]) >= -56);
      if (polys.length > 0) {
        keptFeatures.push({
          ...ft,
          geometry: { type: 'MultiPolygon', coordinates: polys },
        });
      }
    } else {
      keptFeatures.push(ft);
    }
  }
  return { type: 'FeatureCollection', features: keptFeatures };
}

// ───────────────────────── Avrupa büyütmesi ─────────────────────────
// Oyun büyük ölçüde Avrupa'da geçtiği için Avrupa'yı yumuşak bir "büyüteç" ile
// ~1,5 kat büyütüyoruz. Uzak bölgeler yerinde kalır; geçiş bölgesi hafifçe sıkışır.
// Fonksiyon tekdüze (katlanmaz): K < 2,2 olduğu sürece hiçbir nokta üst üste binmez.
const EUROPE_FOCUS_LONLAT: [number, number] = [14, 49.5];
const EUROPE_WARP_K = 0.55;
const EUROPE_WARP_R = 95;

function makeWarp(cx: number, cy: number) {
  const r2 = EUROPE_WARP_R * EUROPE_WARP_R;
  return (x: number, y: number): [number, number] => {
    const dx = x - cx;
    const dy = y - cy;
    const f = 1 + EUROPE_WARP_K * Math.exp(-(dx * dx + dy * dy) / r2);
    return [cx + dx * f, cy + dy * f];
  };
}

// ───────────────────────── Kıyı çizgisi ─────────────────────────
function isEuropeDetail(lon: number, lat: number): boolean {
  return lon > -26 && lon < 52 && lat > 32 && lat < 72;
}

function ringSignedArea(ring: Position[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  }
  return a / 2;
}

/** Douglas–Peucker; tolerans Avrupa'da ince, başka yerde kaba. */
function simplifyRing(ring: Position[]): Position[] | null {
  const n = ring.length;
  if (n < 5) return ring;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop()!;
    const [ax, ay] = ring[i0];
    const [bx, by] = ring[i1];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let maxD = -1;
    let maxI = -1;
    for (let i = i0 + 1; i < i1; i++) {
      const [px, py] = ring[i];
      const d = len > 1e-12 ? Math.abs(dy * px - dx * py + bx * ay - by * ax) / len : Math.hypot(px - ax, py - ay);
      if (d > maxD) { maxD = d; maxI = i; }
    }
    if (maxI < 0) continue;
    const [mx, my] = ring[maxI];
    const tol = isEuropeDetail(mx, my) ? 0.035 : 0.22;
    if (maxD > tol) {
      keep[maxI] = 1;
      stack.push([i0, maxI], [maxI, i1]);
    }
  }
  const out: Position[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(ring[i]);
  if (out.length < 4) return null;
  // Güvenlik: sarım yönü değişen ya da çöken halkayı özgün haliyle bırak
  // (ters dönmüş bir halka bütün küreyi kara diye boyayabilir).
  const a0 = ringSignedArea(ring);
  const a1 = ringSignedArea(out);
  if (Math.sign(a0) !== Math.sign(a1) || Math.abs(a1) < Math.abs(a0) * 0.4) return ring;
  return out;
}

function simplifyLand(geo: FeatureCollection<Geometry>): FeatureCollection<Geometry> {
  const features: FeatureCollection<Geometry>['features'] = [];
  const simpPoly = (poly: Position[][]): Position[][] | null => {
    const outer = simplifyRing(poly[0]);
    if (!outer) return null;
    const holes = poly.slice(1).map(simplifyRing).filter((r): r is Position[] => !!r);
    return [outer, ...holes];
  };
  for (const ft of geo.features) {
    const g = ft.geometry;
    if (!g) continue;
    if (g.type === 'Polygon') {
      const p = simpPoly(g.coordinates);
      if (p) features.push({ ...ft, geometry: { type: 'Polygon', coordinates: p } });
    } else if (g.type === 'MultiPolygon') {
      const polys = g.coordinates.map(simpPoly).filter((p): p is Position[][] => !!p);
      if (polys.length) features.push({ ...ft, geometry: { type: 'MultiPolygon', coordinates: polys } });
    } else {
      features.push(ft);
    }
  }
  return { type: 'FeatureCollection', features };
}

function hasPolygons(geo: FeatureCollection<Geometry> | null | undefined): boolean {
  if (!geo || !Array.isArray(geo.features)) return false;
  return geo.features.some((f) => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'));
}

/** Kara ızgarası (0,25°): kaza yerleştirirken denize düşen noktaları elemek için hızlı test. */
function buildLandGrid(geo: FeatureCollection<Geometry>): (lon: number, lat: number) => boolean {
  const RES = 4; // derece başına hücre
  const W = 360 * RES;
  const H = 180 * RES;
  const grid = new Uint8Array(W * H);
  const rings: Position[][] = [];
  for (const ft of geo.features) {
    const g = ft.geometry;
    if (!g) continue;
    if (g.type === 'Polygon') rings.push(...g.coordinates);
    else if (g.type === 'MultiPolygon') for (const p of g.coordinates) rings.push(...p);
  }
  if (rings.length === 0) return () => true;
  // Her kenarı yalnızca kestiği satırlara ekle (bütün kenarları her satırda taramaktan çok daha hızlı)
  const rowXs: number[][] = Array.from({ length: H }, () => []);
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j];
      const [x2, y2] = ring[i];
      if (y1 === y2) continue;
      const hi = Math.max(y1, y2);
      const lo = Math.min(y1, y2);
      const r0 = Math.max(0, Math.ceil((90 - hi) * RES - 0.5));
      const r1 = Math.min(H - 1, Math.floor((90 - lo) * RES - 0.5));
      for (let row = r0; row <= r1; row++) {
        const lat = 90 - (row + 0.5) / RES;
        if ((y1 > lat) !== (y2 > lat)) rowXs[row].push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
  }
  for (let row = 0; row < H; row++) {
    const xs = rowXs[row];
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] + 180) * RES - 0.5));
      const c1 = Math.min(W - 1, Math.floor((xs[k + 1] + 180) * RES - 0.5));
      for (let c = c0; c <= c1; c++) grid[row * W + c] = 1;
    }
  }
  return (lon: number, lat: number) => {
    const c = Math.floor((lon + 180) * RES);
    const r = Math.floor((90 - lat) * RES);
    if (c < 0 || c >= W || r < 0 || r >= H) return false;
    return grid[r * W + c] === 1;
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function insideConvex(poly: Array<[number, number]> | number[][], x: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length - 1; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[i + 1];
    const cr = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1);
    if (cr === 0) continue;
    const s = cr > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** Kaza sayısı: Avrupa'da 3–6, başka yerde 2–4; kara alanı ve nüfusla artar. */
function decideKazaCount(lon: number, lat: number, landAreaPx: number, popK: number): number {
  const europe = lon > -12 && lon < 46 && lat > 34 && lat < 71;
  if (europe) {
    const n = 3 + Math.floor(landAreaPx / 380) + (popK >= 1800 ? 1 : 0);
    return Math.max(3, Math.min(6, n));
  }
  const n = 2 + Math.floor(landAreaPx / 1400) + (popK >= 4000 ? 1 : 0);
  return Math.max(2, Math.min(4, n));
}

export interface AtlasLandInput {
  land110: unknown;
  land50?: unknown;
}

export function buildRealWorldAtlas(input: AtlasLandInput): RealGeoAtlas {
  const projection = geoNaturalEarth1()
    .center([16, 24])
    .scale(246)
    .translate([ATLAS_W * 0.5, ATLAS_H * 0.54]);

  const focusPx = projection(EUROPE_FOCUS_LONLAT) ?? [ATLAS_W / 2, ATLAS_H / 2];
  const warp = makeWarp(focusPx[0], focusPx[1]);
  const warpTransform = geoTransform({
    point(x: number, y: number) {
      const [wx, wy] = warp(x, y);
      this.stream.point(wx, wy);
    },
  });
  // Önce gerçek izdüşüm, ardından Avrupa büyütmesi
  const drawProjection = {
    stream: (s: Parameters<typeof projection.stream>[0]) => projection.stream(warpTransform.stream(s)),
  };
  const project = (lon: number, lat: number): [number, number] | null => {
    const p = projection([lon, lat]);
    return p ? [p[0], p[1]] : null;
  };
  const projectDraw = (lon: number, lat: number): [number, number] | null => {
    const p = projection([lon, lat]);
    return p ? warp(p[0], p[1]) : null;
  };

  const pathGen = geoPath(drawProjection as unknown as Parameters<typeof geoPath>[0]);
  const graticule = geoGraticule().extent([[-180, -56], [180, 82]]).step([15, 15]);

  const topo110 = input.land110 as Topology<{ land: GeometryCollection }>;
  const landGeo = stripAntarctica(feature(topo110, topo110.objects.land) as unknown as FeatureCollection<Geometry>);

  // Çizim için: Avrupa'da 1:50m ayrıntılı kıyı, başka yerde sadeleştirilmiş. Sorun çıkarsa 1:110m.
  let drawLand: FeatureCollection<Geometry> = landGeo;
  try {
    const topo50 = input.land50 as Topology<{ land: GeometryCollection }> | undefined;
    if (topo50 && topo50.objects && topo50.objects.land && (topo50.objects.land as { type?: string }).type) {
      const g50 = stripAntarctica(feature(topo50, topo50.objects.land) as unknown as FeatureCollection<Geometry>);
      const simp = simplifyLand(g50);
      if (hasPolygons(simp)) drawLand = simp;
    }
  } catch {
    drawLand = landGeo;
  }

  const landPathD = compactPath(pathGen(drawLand) ?? '');
  const graticuleD = compactPath(pathGen(graticule()) ?? '');
  const isLand = hasPolygons(landGeo) ? buildLandGrid(landGeo) : () => true;

  // ── Eyalet tohumları ──
  const allSeeds: Array<{ id: string; ownerId: string; lon: number; lat: number; x: number; y: number; popK: number }> = [];
  const provinceCenters: Record<string, [number, number]> = {};
  const provinceGameCenters: Record<string, [number, number]> = {};

  for (const p of WORLD_PROVINCES_1790) {
    const pt = project(p.lon, p.lat);
    if (!pt) continue;
    const w = warp(pt[0], pt[1]);
    provinceGameCenters[p.id] = [Math.round(pt[0] * 10) / 10, Math.round(pt[1] * 10) / 10];
    provinceCenters[p.id] = [Math.round(w[0] * 10) / 10, Math.round(w[1] * 10) / 10];
    allSeeds.push({ id: p.id, ownerId: p.ownerId, lon: p.lon, lat: p.lat, x: pt[0], y: pt[1], popK: p.popK ?? 0 });
  }

  // Oyun komşulukları özgün (büyütmesiz) geometriden hesaplanır — oyun dengesi değişmez.
  const delaunay = Delaunay.from(allSeeds, (d) => d.x, (d) => d.y);
  const voronoi = delaunay.voronoi([-120, -100, ATLAS_W + 120, ATLAS_H + 80]);

  const provinceNeighbors: Record<string, string[]> = {};
  allSeeds.forEach((seed, idx) => {
    const nbs: string[] = [];
    for (const ni of delaunay.neighbors(idx)) {
      const target = allSeeds[ni];
      if (!target) continue;
      const pk = pairKey(seed.id, target.id);
      if (OPEN_SEA_SEPARATED_PAIRS.has(pk)) continue;
      const dist = Math.hypot(seed.x - target.x, seed.y - target.y);
      if (dist >= 150) continue;
      if (NARROW_STRAIT_LAND_PAIRS.has(pk)) {
        nbs.push(target.id);
        continue;
      }
      const dLon = Math.abs(seed.lon - target.lon);
      if (dLon > 120 || dist >= 120) continue;
      const samples = [0.18, 0.34, 0.5, 0.66, 0.82];
      let waterHits = 0;
      for (const t of samples) {
        const sLon = seed.lon + (target.lon - seed.lon) * t;
        const sLat = seed.lat + (target.lat - seed.lat) * t;
        if (!geoContains(landGeo, [sLon, sLat])) {
          waterHits += 1;
          break;
        }
      }
      if (waterHits === 0) nbs.push(target.id);
    }
    provinceNeighbors[seed.id] = nbs;
  });
  for (const pk of NARROW_STRAIT_LAND_PAIRS) {
    const [a, b] = pk.split('|');
    if (provinceNeighbors[a] && provinceNeighbors[b]) {
      if (!provinceNeighbors[a].includes(b)) provinceNeighbors[a].push(b);
      if (!provinceNeighbors[b].includes(a)) provinceNeighbors[b].push(a);
    }
  }

  // ── Kaza tohumları (özgün eyalet hücresinin içinde, karada, eşit dağılmış) ──
  const KAZA_RMAX = 58;
  const KAZA_EDGE_RATIO = 0.8;
  const kazaPts: Array<{ prov: number; x: number; y: number }> = [];
  const kazaOfProv: number[][] = allSeeds.map(() => []);
  const toLonLat = (x: number, y: number): [number, number] | null => {
    const inv = projection.invert ? projection.invert([x, y]) : null;
    return inv ? [inv[0], inv[1]] : null;
  };

  allSeeds.forEach((seed, idx) => {
    const cell = voronoi.cellPolygon(idx) as unknown as Array<[number, number]> | null;
    const merkez = kazaPts.length;
    kazaPts.push({ prov: idx, x: seed.x, y: seed.y });
    kazaOfProv[idx].push(merkez);
    if (!cell || cell.length < 4) return;
    const rnd = mulberry32(hashStr(`kaza_${seed.id}`));
    const nbSeeds = Array.from(delaunay.neighbors(idx) as Iterable<number>).map((ni) => allSeeds[ni]).filter(Boolean);
    let edgeRatio = KAZA_EDGE_RATIO;
    const ok = (x: number, y: number): boolean => {
      const dSelf = Math.hypot(x - seed.x, y - seed.y);
      if (dSelf > KAZA_RMAX) return false;
      if (!insideConvex(cell, x, y)) return false;
      // Kaza, komşu eyaletin merkezine fazla yaklaşmasın: aksi halde komşuyu ikiye bölebilir
      for (const nb of nbSeeds) {
        if (dSelf > edgeRatio * Math.hypot(x - nb.x, y - nb.y)) return false;
      }
      const ll = toLonLat(x, y);
      if (!ll || !isLand(ll[0], ll[1])) return false;
      // Merkezle kara üzerinden bağlı olsun (deniz aşırı kaza olmasın)
      for (const t of [0.33, 0.66]) {
        const m = toLonLat(seed.x + (x - seed.x) * t, seed.y + (y - seed.y) * t);
        if (!m || !isLand(m[0], m[1])) return false;
      }
      return true;
    };
    // Örnekleme kutusu: hücrenin sınırları ile merkez çevresindeki karenin kesişimi
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const [cx, cy] of cell) {
      bx0 = Math.min(bx0, cx); by0 = Math.min(by0, cy);
      bx1 = Math.max(bx1, cx); by1 = Math.max(by1, cy);
    }
    bx0 = Math.max(bx0, seed.x - KAZA_RMAX); bx1 = Math.min(bx1, seed.x + KAZA_RMAX);
    by0 = Math.max(by0, seed.y - KAZA_RMAX); by1 = Math.min(by1, seed.y + KAZA_RMAX);
    const bw = Math.max(0.1, bx1 - bx0);
    const bh = Math.max(0.1, by1 - by0);
    const sample = (): [number, number] => [bx0 + rnd() * bw, by0 + rnd() * bh];
    // Kara alanını kestir
    let hits = 0;
    const N = 40;
    for (let i = 0; i < N; i++) {
      const [x, y] = sample();
      if (ok(x, y)) hits++;
    }
    const areaPx = (hits / N) * bw * bh;
    const count = decideKazaCount(seed.lon, seed.lat, areaPx, seed.popK);
    const mine: Array<[number, number]> = [[seed.x, seed.y]];
    // Sıkışık eyaletlerde (ör. Paris çevresi) kural ikinci turda biraz gevşetilir
    for (const ratio of [KAZA_EDGE_RATIO, 0.95]) {
      edgeRatio = ratio;
      while (mine.length < count) {
        let best: [number, number] | null = null;
        let bestScore = -1;
        for (let t = 0; t < 26; t++) {
          const [x, y] = sample();
          if (!ok(x, y)) continue;
          let dmin = Infinity;
          for (const [mx, my] of mine) dmin = Math.min(dmin, Math.hypot(x - mx, y - my));
          if (dmin > bestScore) { bestScore = dmin; best = [x, y]; }
        }
        if (!best || bestScore < 2.5) break;
        mine.push(best);
        kazaOfProv[idx].push(kazaPts.length);
        kazaPts.push({ prov: idx, x: best[0], y: best[1] });
      }
      if (mine.length >= count) break;
    }
  });

  // ── Kaza hücreleri çizim (büyütülmüş) koordinatında ──
  const kazaDraw = kazaPts.map((k) => warp(k.x, k.y));
  const kDel = Delaunay.from(kazaDraw);
  const kVor = kDel.voronoi([-120, -100, ATLAS_W + 120, ATLAS_H + 80]);

  const vKey = (x: number, y: number) => `${Math.round(x * 10)},${Math.round(y * 10)}`;
  const edgeCache = new Map<string, Array<[number, number]>>();
  const getEdgePoints = (x1: number, y1: number, x2: number, y2: number): Array<[number, number]> => {
    const k1 = vKey(x1, y1);
    const k2 = vKey(x2, y2);
    const forward = k1 < k2;
    const ek = forward ? `${k1}|${k2}` : `${k2}|${k1}`;
    let canonical = edgeCache.get(ek);
    if (!canonical) {
      canonical = forward
        ? buildCanonicalEdgePoints(x1, y1, x2, y2, ek)
        : buildCanonicalEdgePoints(x2, y2, x1, y1, ek);
      edgeCache.set(ek, canonical);
    }
    return forward ? canonical : [...canonical].reverse();
  };
  const ptsToD = (pts: Array<[number, number]>) =>
    `M${pts[0][0]} ${pts[0][1]}${pts.slice(1).map((p) => `L${p[0]} ${p[1]}`).join('')}`;

  type DEdge = { kaza: number; ka: string; kb: string; ax: number; ay: number; bx: number; by: number };
  const directed: DEdge[] = [];
  const undirectedOwners = new Map<string, number[]>();
  const kazaPathsByIdx: string[] = new Array(kazaPts.length).fill('');

  for (let ki = 0; ki < kazaPts.length; ki++) {
    const poly = kVor.cellPolygon(ki);
    if (!poly || poly.length < 4) continue;
    const parts: string[] = [];
    for (let i = 0; i < poly.length - 1; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[i + 1];
      const ka = vKey(ax, ay);
      const kb = vKey(bx, by);
      if (ka === kb) continue;
      const pts = getEdgePoints(ax, ay, bx, by);
      if (parts.length === 0) parts.push(`M${pts[0][0]} ${pts[0][1]}`);
      for (let pi = 1; pi < pts.length; pi++) parts.push(`L${pts[pi][0]} ${pts[pi][1]}`);
      directed.push({ kaza: ki, ka, kb, ax, ay, bx, by });
      const uk = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const list = undirectedOwners.get(uk);
      if (list) list.push(ki);
      else undirectedOwners.set(uk, [ki]);
    }
    if (parts.length) kazaPathsByIdx[ki] = compactPath(`${parts.join('')}Z`);
  }

  // Sınır sınıflandırması
  const sharedEdges: SharedBorderEdge[] = [];
  const provinceBorderParts: string[] = [];
  const kazaLineParts: string[] = [];
  const seenUndirected = new Set<string>();
  for (const e of directed) {
    const uk = e.ka < e.kb ? `${e.ka}|${e.kb}` : `${e.kb}|${e.ka}`;
    if (seenUndirected.has(uk)) continue;
    seenUndirected.add(uk);
    const owners = undirectedOwners.get(uk) ?? [];
    if (owners.length < 2) continue;
    const pa = kazaPts[owners[0]].prov;
    const pb = kazaPts[owners[1]].prov;
    const d = ptsToD(getEdgePoints(e.ax, e.ay, e.bx, e.by));
    if (pa === pb) {
      kazaLineParts.push(d);
      continue;
    }
    const sa = allSeeds[pa];
    const sb = allSeeds[pb];
    if (Math.hypot(sa.x - sb.x, sa.y - sb.y) >= 180) continue;
    provinceBorderParts.push(d);
    sharedEdges.push({
      a: sa.id,
      b: sb.id,
      x1: Math.round(e.ax * 10) / 10,
      y1: Math.round(e.ay * 10) / 10,
      x2: Math.round(e.bx * 10) / 10,
      y2: Math.round(e.by * 10) / 10,
      d,
    });
  }

  // Eyalet dış hatları: aynı eyaletin kazaları arasındaki kenarlar düşülür, kalanlar halkaya dizilir
  const provincePaths: Record<string, string> = {};
  const byProv: DEdge[][] = allSeeds.map(() => []);
  for (const e of directed) {
    const uk = e.ka < e.kb ? `${e.ka}|${e.kb}` : `${e.kb}|${e.ka}`;
    const owners = undirectedOwners.get(uk) ?? [];
    const prov = kazaPts[e.kaza].prov;
    const internal = owners.length >= 2 && owners.every((o) => kazaPts[o].prov === prov);
    if (!internal) byProv[prov].push(e);
  }
  allSeeds.forEach((seed, idx) => {
    const edges = byProv[idx];
    if (edges.length === 0) return;
    const fromKey = new Map<string, number[]>();
    edges.forEach((e, i) => {
      const l = fromKey.get(e.ka);
      if (l) l.push(i);
      else fromKey.set(e.ka, [i]);
    });
    const used = new Uint8Array(edges.length);
    const rings: string[] = [];
    for (let s = 0; s < edges.length; s++) {
      if (used[s]) continue;
      const pts: Array<[number, number]> = [];
      let cur = s;
      let guard = 0;
      while (cur >= 0 && !used[cur] && guard++ < 5000) {
        used[cur] = 1;
        const e = edges[cur];
        const ep = getEdgePoints(e.ax, e.ay, e.bx, e.by);
        if (pts.length === 0) pts.push(ep[0]);
        for (let i = 1; i < ep.length; i++) pts.push(ep[i]);
        const nexts = fromKey.get(e.kb) ?? [];
        cur = nexts.find((n) => !used[n]) ?? -1;
      }
      if (pts.length >= 3) rings.push(`${ptsToD(pts)}Z`);
    }
    if (rings.length) provincePaths[seed.id] = compactPath(rings.join(''));
  });

  const kazaPaths: Record<string, string[]> = {};
  const kazaCenters: Record<string, Array<[number, number]>> = {};
  allSeeds.forEach((seed, idx) => {
    kazaPaths[seed.id] = kazaOfProv[idx].map((ki) => kazaPathsByIdx[ki]);
    kazaCenters[seed.id] = kazaOfProv[idx].map((ki) => [
      Math.round(kazaDraw[ki][0] * 10) / 10,
      Math.round(kazaDraw[ki][1] * 10) / 10,
    ]);
  });

  const colonyPoints: Record<string, [number, number]> = {};
  for (const col of INITIAL_COLONIES_1790) {
    const pt = projectDraw(col.lon, col.lat);
    if (pt) colonyPoints[col.id] = [Math.round(pt[0] * 10) / 10, Math.round(pt[1] * 10) / 10];
  }

  // Ülke adı konumu: başkente yakın eyaletlerin ortası (büyütmesiz hesaplanıp sonra büyütülür)
  const capByOwner = new Map<string, [number, number]>();
  for (const p of WORLD_PROVINCES_1790) {
    if (p.isCapital && provinceGameCenters[p.id]) capByOwner.set(p.ownerId, provinceGameCenters[p.id]);
  }
  const nationSum = new Map<string, { sx: number; sy: number; count: number; totalCount: number }>();
  for (const s of allSeeds) {
    const cap = capByOwner.get(s.ownerId);
    const cur = nationSum.get(s.ownerId) ?? { sx: 0, sy: 0, count: 0, totalCount: 0 };
    cur.totalCount += 1;
    const maxRadius = s.ownerId === 'rus' ? 240 : s.ownerId === 'qng' ? 140 : s.ownerId === 'ott' ? 110 : 75;
    if (!cap || Math.hypot(s.x - cap[0], s.y - cap[1]) <= maxRadius) {
      cur.sx += s.x;
      cur.sy += s.y;
      cur.count += 1;
    }
    nationSum.set(s.ownerId, cur);
  }
  const countryCenters = Array.from(nationSum.entries()).map(([ownerId, v]) => {
    const cap = capByOwner.get(ownerId);
    const cx = v.count > 0 ? v.sx / v.count : cap ? cap[0] : 0;
    const cy = v.count > 0 ? v.sy / v.count : cap ? cap[1] : 0;
    const [wx, wy] = warp(cx, cy);
    return { ownerId, x: Math.round(wx * 10) / 10, y: Math.round(wy * 10) / 10, count: v.totalCount };
  });

  const rivers = WORLD_RIVERS.map((r) => {
    const pts = r.coords.map((c) => projectDraw(c[0], c[1])).filter((p): p is [number, number] => !!p);
    if (pts.length < 2) return { name: r.name, d: '' };
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    return { name: r.name, d };
  }).filter((r) => r.d.length > 0);

  const oceans = OCEAN_LABELS.map((o) => {
    const pt = projectDraw(o.lonlat[0], o.lonlat[1]);
    return pt ? { label: o.label, x: Math.round(pt[0] * 10) / 10, y: Math.round(pt[1] * 10) / 10 } : null;
  }).filter((o): o is { label: string; x: number; y: number } => !!o);

  // ── Deniz bölgeleri: bölge noktalarının Voronoi hücreleri (kara üstüne çizildiği için yalnız denizde görünür)
  const zonePts: Array<{ zoneId: string; x: number; y: number }> = [];
  const seaZoneCenters: Record<string, [number, number]> = {};
  for (const z of SEA_ZONES) {
    z.anchors.forEach(([lon, lat], i) => {
      const pt = projectDraw(lon, lat);
      if (!pt) return;
      zonePts.push({ zoneId: z.id, x: pt[0], y: pt[1] });
      if (i === 0) seaZoneCenters[z.id] = [Math.round(pt[0] * 10) / 10, Math.round(pt[1] * 10) / 10];
    });
  }
  const seaZoneCells: Array<{ zoneId: string; d: string }> = [];
  const zoneBorderParts: string[] = [];
  if (zonePts.length >= 3) {
    const zDel = Delaunay.from(zonePts, (d) => d.x, (d) => d.y);
    const zVor = zDel.voronoi([-120, -100, ATLAS_W + 120, ATLAS_H + 80]);
    const zEdges = new Map<string, { zone: string; ax: number; ay: number; bx: number; by: number }>();
    zonePts.forEach((zp, i) => {
      const poly = zVor.cellPolygon(i);
      if (!poly || poly.length < 4) return;
      seaZoneCells.push({ zoneId: zp.zoneId, d: compactPath(`M${poly.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L')}Z`) });
      for (let k = 0; k < poly.length - 1; k++) {
        const [ax, ay] = poly[k];
        const [bx, by] = poly[k + 1];
        const ka = vKey(ax, ay);
        const kb = vKey(bx, by);
        if (ka === kb) continue;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const prev = zEdges.get(key);
        if (prev) {
          if (prev.zone !== zp.zoneId) zoneBorderParts.push(ptsToD(getEdgePoints(ax, ay, bx, by)));
        } else {
          zEdges.set(key, { zone: zp.zoneId, ax, ay, bx, by });
        }
      }
    });
  }

  return {
    seaZoneCells,
    seaZoneBorderD: compactPath(zoneBorderParts.join('')),
    seaZoneCenters,
    landPathD,
    graticuleD,
    provincePaths,
    provinceCenters,
    provinceGameCenters,
    provinceNeighbors,
    sharedEdges,
    provinceBorderD: provinceBorderParts.join(''),
    kazaLinesD: kazaLineParts.join(''),
    kazaPaths,
    kazaCenters,
    colonyPoints,
    rivers,
    oceans,
    countryCenters,
  };
}

export function getRealWorldAtlas(): RealGeoAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = buildRealWorldAtlas({ land110: land110m, land50: land50m });
  return cachedAtlas;
}

/** Bir eyaletin kaza sayısı (merkez dahil). Harita yoksa 3 kabul edilir. */
export function getKazaCount(provinceId: string): number {
  const n = getRealWorldAtlas().kazaPaths[provinceId]?.length;
  return typeof n === 'number' && n > 0 ? n : 3;
}
