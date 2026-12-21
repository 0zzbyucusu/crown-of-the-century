import { getMarchEta, isHostileProvince } from '../../core/fronts';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SEA_ZONES } from '../../core/data/seaZones';
import { getNavalFronts, getSquadrons, warshipCount } from '../../core/naval';
import { Minus, Plus, RotateCcw, Search, X } from 'lucide-react';
import { ATLAS_H, ATLAS_W, getRealWorldAtlas } from '../../core/data/realGeoAtlas';
import { isAtWar } from '../../core/simulation';
import { MapOverlay, Province, WorldState } from '../../core/types';
import { getIntelLevel, getIntelTier, IntelTier } from '../../core/intel';
import { TERRAIN_LABELS } from '../../core/types';
import { PAPER_TEXTURE_URI } from './paperTexture';

interface EuropeMapProps {
  state: WorldState;
  overlay: MapOverlay;
  onChangeOverlay: (ov: MapOverlay) => void;
  selectedProvinceId: string | null;
  selectedColonyId?: string | null;
  onSelectProvince: (id: string) => void;
  onSelectColony?: (colonyId: string) => void;
  focusRequest?: { provinceId: string; zoom?: number; nonce: number } | null;
  onOpenEmpire?: () => void;
  selectedSquadronId?: string | null;
  onSelectSquadron?: (squadronId: string) => void;
}

const OVERLAY_TABS: Array<{ id: MapOverlay; label: string; tip: string }> = [
  { id: 'political', label: 'Siyasi', tip: 'Ülke sınırları ve sahiplik. Çizgili alanlar işgal altındaki eyaletlerdir.' },
  { id: 'economy', label: 'Ekonomi', tip: 'Altyapı ve bina sayısına göre eyaletlerin gelişmişliği.' },
  { id: 'market', label: 'Pazar', tip: 'Pazar erişimi: üretimin ulusal pazara ne kadar ulaştığı. Yol, nehir, liman ve demiryolu artırır.' },
  { id: 'culture', label: 'Kültür', tip: 'Her eyaletin çoğunluk kültürü.' },
  { id: 'unrest', label: 'Huzursuzluk', tip: 'Eyalet huzursuzluğu. %50 üstünde grev ve isyan başlar.' },
  { id: 'military', label: 'Askeri', tip: 'Ordu konumları ve kaleler. Yabancı ordu büyüklüğü istihbarat seviyenize göre görünür.' },
];

// Kültür paleti: dil ailelerine göre gruplanmış, Victoria 2 kültür haritası tonları
const CULTURE_COLORS: Record<string, string> = {
  // Latin
  Fransızca: '#2F5FC4', Oksitanca: '#5E86D6', Bretonca: '#3E9BA0', Baskça: '#8F4A7A',
  İspanyolca: '#EBC66E', Katalanca: '#E3A94E', Portekizce: '#3E84C9', İtalyanca: '#5AAA5E', Romence: '#D9C24A',
  // Germen
  Almanca: '#7A8794', İngilizce: '#D2464F', İskoçça: '#B04A72', Felemenkçe: '#E98F3A', Flamanca: '#E8B04A',
  İsveççe: '#5AA2D6', Danca: '#A9414E', Norveççe: '#C25E5E', Fince: '#8ED0E0',
  // Kelt
  İrlandaca: '#3FA35A',
  // Slav ve Baltık
  Rusça: '#6E9A6A', Ukraynaca: '#A6C25A', Lehçe: '#CE6C92', Çekçe: '#6B7FC2', Sırpça: '#B8433A',
  Litvanca: '#C9A24B', Letonca: '#9E5A3A', Gürcüce: '#C27A5A', Macarca: '#7FB069',
  // Türk, İran, Arap
  Türkçe: '#B8433A', Tatarca: '#9E7B3B', 'Azerbaycan Türkçesi': '#C7623A', Özbekçe: '#4FAFA6', Uygurca: '#6FB89E',
  Farsça: '#7CAA5E', Peştuca: '#A1865A', Arapça: '#C7AE78', Rumca: '#5E9AD6', Amharca: '#62A052',
  // Asya
  'Çince (Han)': '#E0B048', 'Çince (Min)': '#D69A3E', Çince: '#E0B048', Kantonca: '#E3C25A', Mançuca: '#C2843A',
  Tibetçe: '#B07A5A', Japonca: '#E9D2C8', Korece: '#6C93CC', Vietnamca: '#D2703F', Tayca: '#8370C0',
  Burmaca: '#B3964E', Cavaca: '#9E6A3E', Tagalogca: '#5EA8A0',
  // Hint
  Marathaca: '#E58B3E', Bengalce: '#A6744E', Tamilce: '#C25A6A', Hintçe: '#D98C5A', Pencapça: '#D79C4E', Kannadaca: '#4F9A60',
  // Afrika ve Amerika
  Bantu: '#7E9152', Hausaca: '#CBA864', Mande: '#B88A4E', 'Yerli Halklar': '#B49470',
};

const UNKNOWN_FILL = '#8E8878';

function cultureColor(name: string): string {
  const primary = name.split('/')[0].trim();
  const direct = CULTURE_COLORS[name] ?? CULTURE_COLORS[primary];
  if (direct) return direct;
  // Tanımsız kültür: addan türetilen sabit bir renk
  let h = 0;
  for (const ch of primary) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h}, 42%, 56%)`;
}

const OVERLAY_LEGENDS: Record<MapOverlay, Array<{ color: string; label: string }>> = {
  political: [
    { color: '#FFF5D6', label: 'Seçili Eyalet' },
    { color: '#D4A24C', label: 'Sömürge' },
    { color: '#D2464F', label: 'İşgal / Cephe' },
  ],
  economy: [
    { color: '#2F8F4E', label: 'Sanayileşmiş' },
    { color: '#8CC152', label: 'Gelişen' },
    { color: '#E6C34A', label: 'Orta' },
    { color: '#C9BCA0', label: 'Kırsal' },
    { color: '#8E8878', label: 'Bilinmiyor (istihbarat)' },
  ],
  market: [
    { color: '#2F8F4E', label: '%85+ Erişim' },
    { color: '#8CC152', label: '%70–84' },
    { color: '#E6C34A', label: '%55–69' },
    { color: '#D2564A', label: '<%55' },
    { color: '#8E8878', label: 'Bilinmiyor' },
  ],
  culture: [
    { color: '#2F5FC4', label: 'Fransız' },
    { color: '#D2464F', label: 'İngiliz' },
    { color: '#7A8794', label: 'Alman' },
    { color: '#B8433A', label: 'Türk' },
    { color: '#E0B048', label: 'Çin' },
  ],
  unrest: [
    { color: '#7FB069', label: 'Sakin (<%18)' },
    { color: '#E6C34A', label: 'Gerilim (%18–29)' },
    { color: '#E5873A', label: 'Risk (%30–49)' },
    { color: '#C8352E', label: 'Grev/İsyan (%50+)' },
    { color: '#8E8878', label: 'Bilinmiyor' },
  ],
  military: [
    { color: '#2F5FC4', label: 'Dost Ordu' },
    { color: '#C8352E', label: 'Yabancı Ordu' },
    { color: '#6B5B45', label: 'Kale' },
    { color: '#CFC4A8', label: 'Boş' },
  ],
};

// Victoria 2 tarzı: renkler doygun kalır, kâğıt tonuna %10 karışarak yumuşar
function atlasTone(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const paper = [0xd9, 0xcf, 0xb6];
  const mix = 0.1;
  const out = [0, 2, 4].map((i, k) => {
    const v = parseInt(clean.slice(i, i + 2), 16);
    return Math.round(v * (1 - mix) + paper[k] * mix).toString(16).padStart(2, '0');
  });
  return `#${out.join('')}`;
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function getProvinceFill(
  state: WorldState,
  p: Province,
  overlay: MapOverlay,
  hasArmy: boolean
): string {
  const owner = state.nations[p.ownerId];
  if (overlay === 'political') return atlasTone(owner?.color ?? '#8C8574');
  // Yabancı eyaletlerde bu katmanlar istihbarat ister: yetersizse "bilinmiyor" rengi
  if (p.ownerId !== state.playerNationId && overlay !== 'military' && overlay !== 'culture') {
    const tier = getIntelTier(getIntelLevel(state, p.controllerId || p.ownerId));
    if (tier !== 'estimate' && tier !== 'full') return UNKNOWN_FILL;
  }
  if (overlay === 'economy') {
    const score = p.infrastructure + p.buildings.length * 10;
    if (score >= 95) return '#2F8F4E';
    if (score >= 70) return '#8CC152';
    if (score >= 50) return '#E6C34A';
    return '#C9BCA0';
  }
  if (overlay === 'market') {
    const ma = p.marketAccess?.total ?? 60;
    if (ma >= 85) return '#2F8F4E';
    if (ma >= 70) return '#8CC152';
    if (ma >= 55) return '#E6C34A';
    return '#D2564A';
  }
  if (overlay === 'culture') {
    const top = p.cultureMix[0]?.name ?? 'Diğer';
    return cultureColor(top);
  }
  if (overlay === 'unrest') {
    if (p.unrest >= 50) return '#C8352E';
    if (p.unrest >= 30) return '#E5873A';
    if (p.unrest >= 18) return '#E6C34A';
    return '#7FB069';
  }
  const hasFort = p.buildings.some((b) => b.id === 'fortress');
  if (hasArmy) return owner?.id === state.playerNationId ? '#2F5FC4' : '#C8352E';
  if (hasFort) return '#6B5B45';
  return '#CFC4A8';
}

function clampPan(x: number, y: number, zoom: number): { x: number; y: number } {
  const maxX = Math.max(80, ATLAS_W * zoom * 0.48);
  const maxY = Math.max(60, ATLAS_H * zoom * 0.48);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

function formatTransform(x: number, y: number, zoom: number): string {
  return `translate(${(ATLAS_W / 2 + x).toFixed(1)}, ${(ATLAS_H / 2 + y).toFixed(1)}) scale(${zoom.toFixed(3)}) translate(${-ATLAS_W / 2}, ${-ATLAS_H / 2})`;
}

interface ProvincePolygonsProps {
  provinces: Province[];
  provincePaths: Record<string, string>;
  state: WorldState;
  overlay: MapOverlay;
  armyProvinceSet: Set<string>;
  strokeScale: number;
  onHover: (id: string | null) => void;
  onClickProvince: (id: string) => void;
}

const ProvincePolygons = memo<ProvincePolygonsProps>(({
  provinces,
  provincePaths,
  state,
  overlay,
  armyProvinceSet,
  strokeScale,
  onHover,
  onClickProvince,
}) => {
  return (
    <>
      {provinces.map((p) => {
        const d = provincePaths[p.id];
        if (!d) return null;
        const fill = getProvinceFill(state, p, overlay, armyProvinceSet.has(p.id));
        const isOccupied = !!p.controllerId && p.controllerId !== p.ownerId;
        return (
          <g key={p.id}>
            <path
              d={d}
              fill={fill}
              stroke="none"
              className="cursor-pointer"
              onMouseEnter={() => onHover(p.id)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onClickProvince(p.id)}
            />
            {isOccupied && (
              <path
                d={d}
                fill="url(#occupiedHatch)"
                pointerEvents="none"
              />
            )}
          </g>
        );
      })}
    </>
  );
});
ProvincePolygons.displayName = 'ProvincePolygons';

export const EuropeMap: React.FC<EuropeMapProps> = ({
  state,
  overlay,
  onChangeOverlay,
  selectedProvinceId,
  selectedColonyId,
  onSelectProvince,
  onSelectColony,
  focusRequest,
  onOpenEmpire,
  selectedSquadronId,
  onSelectSquadron,
}) => {
  const atlas = useMemo(() => getRealWorldAtlas(), []);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const gRef = useRef<SVGGElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const wheelSyncTimer = useRef<number | null>(null);

  const [view, setView] = useState({ x: 0, y: 0, zoom: 1.04 });
  const viewRef = useRef({ x: 0, y: 0, zoom: 1.04 });
  const dragRef = useRef({ active: false, moved: false, sx: 0, sy: 0, vx: 0, vy: 0, scaleX: 1, scaleY: 1 });
  // Dokunmatik jestlerde haritayı her karede yeniden çizmek yerine hazır görüntüyü kaydırırız
  // (telefonda kasmayı ve pil tüketimini büyük ölçüde azaltır). Jest bitince gerçek çizim yapılır.
  const bitmapRef = useRef<{ k: number; ox: number; oy: number; lx: number; ly: number; css: number; v0: { x: number; y: number; zoom: number } } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredColonyId, setHoveredColonyId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const applyTransformDirect = useCallback((v: { x: number; y: number; zoom: number }) => {
    if (gRef.current) {
      gRef.current.setAttribute('transform', formatTransform(v.x, v.y, v.zoom));
    }
  }, []);

  const commitView = useCallback((next: { x: number; y: number; zoom: number }) => {
    viewRef.current = next;
    applyTransformDirect(next);
    setView(next);
  }, [applyTransformDirect]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (wheelSyncTimer.current !== null) window.clearTimeout(wheelSyncTimer.current);
    };
  }, []);

  const focusOnPoint = useCallback((px: number, py: number, zoom: number) => {
    const clamped = clampPan((ATLAS_W / 2 - px) * zoom, (ATLAS_H / 2 - py) * zoom, zoom);
    commitView({ x: clamped.x, y: clamped.y, zoom });
  }, [commitView]);

  useEffect(() => {
    if (!focusRequest) return;
    const pt = atlas.provinceCenters[focusRequest.provinceId];
    if (pt) {
      focusOnPoint(pt[0], pt[1], focusRequest.zoom ?? 2.8);
    }
  }, [focusRequest, atlas, focusOnPoint]);

  const regionJumps = useMemo(() => {
    const c = atlas.provinceCenters;
    const playerCap = state.nations[state.playerNationId]?.capitalProvinceId;
    const mid = (a: string, b: string): [number, number] => {
      const pa = c[a] ?? [ATLAS_W / 2, ATLAS_H / 2];
      const pb = c[b] ?? pa;
      return [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
    };
    return [
      { id: 'world', label: 'Dünya', action: () => commitView({ x: 0, y: 0, zoom: 1.04 }) },
      ...(playerCap && c[playerCap]
        ? [{ id: 'cap', label: 'Başkent', action: () => focusOnPoint(c[playerCap][0], c[playerCap][1], 3.3) }]
        : []),
      { id: 'europe', label: 'Avrupa', action: () => focusOnPoint(...mid('lorraine', 'austria'), 2.8) },
      { id: 'ottoman', label: 'Osmanlı', action: () => focusOnPoint(...mid('istanbul', 'ankara'), 2.8) },
      { id: 'america', label: 'Amerika', action: () => focusOnPoint(...mid('philadelphia', 'cuba'), 2.1) },
      { id: 'asia', label: 'Asya', action: () => focusOnPoint(...mid('delhi', 'wuhan'), 2.2) },
    ];
  }, [atlas, commitView, focusOnPoint, state.nations, state.playerNationId]);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; zoom: number; ax: number; ay: number } | null>(null);

  const toAtlasPoint = (clientX: number, clientY: number): { x: number; y: number } => {
    const b = bitmapRef.current;
    if (b) return { x: (clientX - b.ox) / b.k, y: (clientY - b.oy) / b.k };
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: ATLAS_W / 2, y: ATLAS_H / 2 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const r = pt.matrixTransform(ctm.inverse());
    return { x: r.x, y: r.y };
  };

  const beginSingleDrag = (clientX: number, clientY: number, moved: boolean) => {
    // Ekran pikselini harita birimine çevir (dikey telefonda da iki eksende aynı hız)
    const k = bitmapRef.current?.k ?? svgRef.current?.getScreenCTM()?.a ?? 0;
    const rect = svgRef.current?.getBoundingClientRect();
    const scaleX = k > 0 ? 1 / k : rect && rect.width > 0 ? ATLAS_W / rect.width : 1;
    const scaleY = k > 0 ? 1 / k : rect && rect.height > 0 ? ATLAS_H / rect.height : 1;
    dragRef.current = {
      active: true,
      moved,
      sx: clientX,
      sy: clientY,
      vx: viewRef.current.x,
      vy: viewRef.current.y,
      scaleX,
      scaleY,
    };
  };

  const startBitmapGesture = () => {
    const svg = svgRef.current;
    if (!svg || bitmapRef.current) return;
    const ctm = svg.getScreenCTM();
    const rect = svg.getBoundingClientRect();
    if (!ctm || !(ctm.a > 0)) return;
    // Arayüz ölçeği (CSS zoom) açıksa ekran pikselini öğenin kendi pikseline çevir
    const css = svg.clientWidth > 0 ? rect.width / svg.clientWidth : 1;
    bitmapRef.current = { k: ctm.a, ox: ctm.e, oy: ctm.f, lx: rect.left, ly: rect.top, css: css > 0 ? css : 1, v0: { ...viewRef.current } };
  };

  const paintBitmap = () => {
    const svg = svgRef.current;
    const b = bitmapRef.current;
    if (!svg || !b) return;
    const v1 = viewRef.current;
    const s = v1.zoom / b.v0.zoom;
    const cx = ATLAS_W / 2;
    const cy = ATLAS_H / 2;
    const tx = cx + v1.x - s * (cx + b.v0.x);
    const ty = cy + v1.y - s * (cy + b.v0.y);
    const Tx = (1 - s) * (b.ox - b.lx) + b.k * tx;
    const Ty = (1 - s) * (b.oy - b.ly) + b.k * ty;
    svg.style.transformOrigin = '0 0';
    svg.style.transform = `translate(${(Tx / b.css).toFixed(1)}px, ${(Ty / b.css).toFixed(1)}px) scale(${s.toFixed(4)})`;
  };

  const endBitmapGesture = () => {
    if (!bitmapRef.current) return;
    bitmapRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (svgRef.current) svgRef.current.style.transform = '';
    applyTransformDirect(viewRef.current);
  };

  const schedulePaint = () => {
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (bitmapRef.current) paintBitmap();
        else applyTransformDirect(viewRef.current);
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch') startBitmapGesture();
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      const mid = toAtlasPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      const v = viewRef.current;
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        zoom: v.zoom,
        ax: ATLAS_W / 2 + (mid.x - ATLAS_W / 2 - v.x) / v.zoom,
        ay: ATLAS_H / 2 + (mid.y - ATLAS_H / 2 - v.y) / v.zoom,
      };
      dragRef.current.active = false;
      dragRef.current.moved = true;
      return;
    }
    beginSingleDrag(e.clientX, e.clientY, false);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinchRef.current && pointersRef.current.size >= 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      const pinch = pinchRef.current;
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const zoom = Math.max(0.95, Math.min(12, pinch.zoom * (dist / pinch.dist)));
      const mid = toAtlasPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      const next = clampPan(
        mid.x - ATLAS_W / 2 - zoom * (pinch.ax - ATLAS_W / 2),
        mid.y - ATLAS_H / 2 - zoom * (pinch.ay - ATLAS_H / 2),
        zoom
      );
      viewRef.current = { x: next.x, y: next.y, zoom };
      schedulePaint();
      return;
    }
    if (!dragRef.current.active) return;
    const rawDx = e.clientX - dragRef.current.sx;
    const rawDy = e.clientY - dragRef.current.sy;
    if (Math.hypot(rawDx, rawDy) > 5) dragRef.current.moved = true;
    if (dragRef.current.moved) {
      const next = clampPan(
        dragRef.current.vx + rawDx * dragRef.current.scaleX,
        dragRef.current.vy + rawDy * dragRef.current.scaleY,
        viewRef.current.zoom
      );
      viewRef.current = { ...viewRef.current, x: next.x, y: next.y };
      schedulePaint();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasPinching = pinchRef.current !== null;
    pointersRef.current.delete(e.pointerId);
    if (wasPinching) {
      if (pointersRef.current.size < 2) {
        pinchRef.current = null;
        const rest = Array.from(pointersRef.current.values())[0];
        if (rest) beginSingleDrag(rest.x, rest.y, true);
        else {
          dragRef.current.active = false;
          endBitmapGesture();
          setView({ ...viewRef.current });
        }
      }
      return;
    }
    if (pointersRef.current.size === 0) endBitmapGesture();
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    if (dragRef.current.moved) {
      setView({ ...viewRef.current });
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    const factor = e.deltaY > 0 ? 0.86 : 1.16;
    const cur = viewRef.current;
    const nextZoom = Math.max(0.95, Math.min(12, cur.zoom * factor));
    const ratio = nextZoom / cur.zoom;
    const clamped = clampPan(cur.x * ratio, cur.y * ratio, nextZoom);
    const next = { x: clamped.x, y: clamped.y, zoom: nextZoom };
    viewRef.current = next;
    applyTransformDirect(next);

    if (wheelSyncTimer.current !== null) window.clearTimeout(wheelSyncTimer.current);
    wheelSyncTimer.current = window.setTimeout(() => {
      wheelSyncTimer.current = null;
      setView({ ...viewRef.current });
    }, 90);
  };

  const adjustZoom = (factor: number) => {
    const cur = viewRef.current;
    const nextZoom = Math.max(0.95, Math.min(12, cur.zoom * factor));
    const ratio = nextZoom / cur.zoom;
    const clamped = clampPan(cur.x * ratio, cur.y * ratio, nextZoom);
    commitView({ x: clamped.x, y: clamped.y, zoom: nextZoom });
  };

  const handleClickProvince = useCallback((id: string) => {
    if (!dragRef.current.moved) onSelectProvince(id);
  }, [onSelectProvince]);

  const provinces = useMemo(() => Object.values(state.provinces), [state.provinces]);

  const ownershipSignature = useMemo(
    () => provinces.map((p) => `${p.id}:${p.ownerId}:${p.controllerId}`).join('|'),
    [provinces]
  );
  const nationBorderPathD = useMemo(() => {
    const parts: string[] = [];
    for (const e of atlas.sharedEdges) {
      const oa = state.provinces[e.a]?.ownerId;
      const ob = state.provinces[e.b]?.ownerId;
      if (oa && ob && oa !== ob) {
        parts.push(e.d);
      }
    }
    return parts.join('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atlas.sharedEdges, ownershipSignature]);

  // Pre-index armies by provinceId
  const { armyProvinceSet, armySummaryList } = useMemo(() => {
    const set = new Set<string>();
    const map = new Map<string, { provinceId: string; totalMp: number; ownerId: string; isAtWarOwner: boolean; slot: number }>();
    const slots = new Map<string, number>();
    for (const a of Object.values(state.armies)) {
      if (a.regiments.length === 0) continue;
      set.add(a.provinceId);
      const mp = a.regiments.reduce((s, r) => s + r.manpower, 0);
      const key = `${a.provinceId}|${a.ownerId}`;
      const cur = map.get(key);
      if (cur) {
        cur.totalMp += mp;
      } else {
        const atWar = state.wars.some(
          (w) =>
            w.attackerId === a.ownerId ||
            w.defenderId === a.ownerId ||
            w.attackerAllies?.includes(a.ownerId) ||
            w.defenderAllies?.includes(a.ownerId)
        );
        const slot = slots.get(a.provinceId) ?? 0;
        slots.set(a.provinceId, slot + 1);
        map.set(key, { provinceId: a.provinceId, totalMp: mp, ownerId: a.ownerId, isAtWarOwner: atWar, slot });
      }
    }
    return { armyProvinceSet: set, armySummaryList: Array.from(map.values()) };
  }, [state.armies, state.wars]);

  // War front provinces (occupied or bordering active enemy)
  const warFrontProvIds = useMemo(() => {
    const fronts = new Set<string>();
    if (state.wars.length === 0) return fronts;
    for (const p of provinces) {
      const holderId = p.controllerId || p.ownerId;
      if (p.controllerId && p.controllerId !== p.ownerId) {
        fronts.add(p.id);
        continue;
      }
      if (armyProvinceSet.has(p.id)) {
        const hasAdjacentEnemy = p.neighbors.some((nid) => {
          const np = state.provinces[nid];
          if (!np) return false;
          const nHolder = np.controllerId || np.ownerId;
          return nHolder !== holderId && isAtWar(state, holderId, nHolder);
        });
        if (hasAdjacentEnemy) fronts.add(p.id);
      }
    }
    return fronts;
  }, [provinces, armyProvinceSet, state]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return provinces
      .filter((p) => p.name.toLowerCase().includes(q) || p.capitalName.toLowerCase().includes(q))
      .slice(0, 7);
  }, [provinces, searchQuery]);

  const hovered = hoveredId ? state.provinces[hoveredId] : null;
  const hoveredColony = hoveredColonyId ? state.colonies?.[hoveredColonyId] : null;
  const showCityLabels = view.zoom >= 2.0;
  const strokeScale = 1 / Math.sqrt(view.zoom);
  const labelScale = 1 / Math.pow(view.zoom, 0.58);
  const legendItems = OVERLAY_LEGENDS[overlay];

  // Ülke ve eyalet etiketleri: güncel sahipliğe göre konumlanır, birbirinin üstüne binmez
  const labelLayout = useMemo(() => {
    type Box = { x1: number; y1: number; x2: number; y2: number };
    const placed: Box[] = [];
    const hits = (b: Box) => placed.some((o) => b.x1 < o.x2 && b.x2 > o.x1 && b.y1 < o.y2 && b.y2 > o.y1);
    const groups = new Map<string, string[]>();
    for (const p of provinces) {
      if (!atlas.provinceCenters[p.id]) continue;
      const arr = groups.get(p.ownerId) ?? [];
      arr.push(p.id);
      groups.set(p.ownerId, arr);
    }
    const items: Array<{ ownerId: string; x: number; y: number; spread: number; text: string }> = [];
    for (const [ownerId, ids] of groups) {
      const nat = state.nations[ownerId];
      if (!nat) continue;
      // Etiket, başkentle karadan bağlantılı ana toprak parçasının ortasına yazılır
      const startId = state.provinces[nat.capitalProvinceId]?.ownerId === ownerId ? nat.capitalProvinceId : ids[0];
      const own = new Set(ids);
      const seen = new Set<string>([startId]);
      const queue = [startId];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const nid of state.provinces[cur]?.neighbors ?? []) {
          if (own.has(nid) && !seen.has(nid)) {
            seen.add(nid);
            queue.push(nid);
          }
        }
      }
      const anchor = atlas.provinceCenters[startId];
      const radius = 60 + Math.sqrt(seen.size) * 30;
      let core = Array.from(seen)
        .map((id) => atlas.provinceCenters[id])
        .filter((pt) => Math.hypot(pt[0] - anchor[0], pt[1] - anchor[1]) <= radius);
      if (core.length === 0) core = [anchor];
      const x = core.reduce((a, pt) => a + pt[0], 0) / core.length;
      const y = core.reduce((a, pt) => a + pt[1], 0) / core.length;
      const spread = Math.max(8, ...core.map((pt) => Math.hypot(pt[0] - x, pt[1] - y)));
      items.push({ ownerId, x, y, spread, text: nat.shortName.toLocaleUpperCase('tr-TR') });
    }
    items.sort((a, b) => {
      if (a.ownerId === state.playerNationId) return -1;
      if (b.ownerId === state.playerNationId) return 1;
      return b.spread - a.spread;
    });
    const nations: Array<{ ownerId: string; x: number; y: number; fs: number; ls: number; text: string }> = [];
    for (const it of items) {
      // Ad kendi toprağının genişliğine sığacak kadar büyük yazılır; okunamayacak kadar küçükse yakınlaşınca görünür
      const charW = it.text.length * 0.74 + (it.text.length - 1) * 0.16;
      const fitFs = (2 * it.spread + 16) / charW;
      const fs = Math.min(Math.max(5.6, Math.min(14, it.spread * 0.13 + 4.5)) * labelScale, fitFs);
      if (fs * view.zoom < 4.4 && it.ownerId !== state.playerNationId) continue;
      const ls = fs * 0.16;
      const w = it.text.length * fs * 0.74 + (it.text.length - 1) * ls;
      for (const dy of [0, -fs * 0.7, fs * 0.7]) {
        const box = { x1: it.x - w / 2 - 1, y1: it.y + dy - fs * 0.85, x2: it.x + w / 2 + 1, y2: it.y + dy + fs * 0.3 };
        if (!hits(box)) {
          placed.push(box);
          nations.push({ ownerId: it.ownerId, x: it.x, y: it.y + dy, fs, ls, text: it.text });
          break;
        }
      }
    }
    const provLabels: Array<{ id: string; x: number; y: number; fs: number; text: string }> = [];
    if (view.zoom >= 2.8) {
      const fs = 3.9 * labelScale;
      for (const p of provinces) {
        const c = atlas.provinceCenters[p.id];
        if (!c) continue;
        const y = c[1] + (p.isCapital ? 15 : 7) * labelScale;
        const w = p.name.length * fs * 0.56;
        const box = { x1: c[0] - w / 2, y1: y - fs, x2: c[0] + w / 2, y2: y + fs * 0.3 };
        if (hits(box)) continue;
        placed.push(box);
        provLabels.push({ id: p.id, x: c[0], y, fs, text: p.name });
      }
    }
    return { nations, provLabels };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownershipSignature, view.zoom, state.playerNationId, atlas]);

  return (
    <div className="relative w-full h-full bg-[#9FB7C4] overflow-hidden select-none touch-none">
      {/* Overlay Mode Bar + Province Search */}
      <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 flex-wrap max-w-[calc(100%-220px)]">
        <div className="flex items-center gap-0.5 bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg p-0.5">
          {OVERLAY_TABS.map((t) => (
            <button
              key={t.id}
              data-tip={t.tip}
              onClick={() => onChangeOverlay(t.id)}
              className={`px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap rounded-md ${
                overlay === t.id
                  ? 'bg-[#E6D9B8] text-[#2F2117]'
                  : 'text-[#2F2117] hover:bg-[#E2D3AE]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative">
          {!searchOpen ? (
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Eyalet Ara"
              title="Eyalet Ara"
              className="h-[30px] w-[30px] flex items-center justify-center bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg text-[#2F2117] hover:bg-[#E2D3AE] cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex items-center bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg px-2 h-[30px] gap-1.5">
              <Search className="w-3 h-3 text-[#8E2B1E] shrink-0" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Eyalet / şehir..."
                className="bg-transparent text-[11px] text-[#2F2117] outline-none w-28 sm:w-36 placeholder:text-[#6B573F]"
              />
              <button
                onClick={() => { setSearchOpen(false); setSearchQuery(''); }}
                className="text-[#6B573F] hover:text-[#2F2117] cursor-pointer"
                aria-label="Aramayı Kapat"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {searchOpen && searchResults.length > 0 && (
            <div className="absolute top-8.5 left-0 w-52 bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg overflow-hidden z-30">
              {searchResults.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    const pt = atlas.provinceCenters[p.id];
                    if (pt) focusOnPoint(pt[0], pt[1], 4.2);
                    onSelectProvince(p.id);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="w-full px-2.5 py-1.5 text-left text-[11px] hover:bg-[#E2D3AE] flex items-center justify-between gap-2 cursor-pointer border-b border-[#B89C6E]/40 last:border-0"
                >
                  <span className="text-[#2F2117] font-medium truncate">{p.name}</span>
                  <span className="text-[10px] text-[#6B573F] shrink-0">{state.nations[p.ownerId]?.shortName}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Region Jump Controls */}
      <div className="absolute bottom-12 left-2.5 z-20 flex items-center gap-0.5 bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg p-0.5">
        {regionJumps.map((j) => (
          <button
            key={j.id}
            onClick={j.action}
            className="px-2 py-1 text-[10.5px] font-semibold rounded-md text-[#2F2117] hover:bg-[#E6D9B8] hover:text-[#2F2117] transition-colors cursor-pointer whitespace-nowrap"
          >
            {j.label}
          </button>
        ))}
      </div>

      {/* Zoom controls (left edge) */}
      <div className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1.5">
        <button
          onClick={() => adjustZoom(1.32)}
          aria-label="Yakınlaştır"
          className="w-10 h-10 flex items-center justify-center bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg text-[#2F2117] hover:bg-[#E2D3AE] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          onClick={() => adjustZoom(0.76)}
          aria-label="Uzaklaştır"
          className="w-10 h-10 flex items-center justify-center bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg text-[#2F2117] hover:bg-[#E2D3AE] cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          onClick={() => commitView({ x: 0, y: 0, zoom: 1.04 })}
          aria-label="Dünya Görünümü"
          className="w-10 h-10 flex items-center justify-center bg-[#F0E6CB] border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg text-[#8E2B1E] hover:bg-[#E2D3AE] cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>


      {/* Zoom Controls + Active Overlay Legend */}
      <div className="absolute bottom-2.5 left-2.5 z-20 flex items-center gap-2">
        <div className="hidden md:flex items-center gap-2.5 px-2.5 py-1.5 bg-[#F0E6CB]/96 border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg text-[10.5px] font-medium text-[#2F2117]">
          {legendItems.map((it) => (
            <span key={it.label} className="flex items-center gap-1 whitespace-nowrap">
              <span className="inline-block w-2.5 h-2.5 border border-[#B89C6E] shrink-0" style={{ backgroundColor: it.color }} />
              <span>{it.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Enriched Hover Tooltip (Stil B Parchment) */}
      {(hovered || hoveredColony) && (
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 bg-[#F0E6CB]/98 border border-[#B89C6E] shadow-[inset_0_0_0_1px_#46555A] rounded-lg text-[11px] pointer-events-none max-w-[380px] text-[#2F2117]">
          {hoveredColony ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-[#8E2B1E]">◆ {hoveredColony.name}</span>
              <span className="text-[#6B573F]">
                {hoveredColony.ownerId ? state.nations[hoveredColony.ownerId]?.shortName : 'Sahipsiz Sömürge'}
              </span>
              {hoveredColony.rivalOwnerId && (
                <span className="text-[#8E2B1E] font-semibold">
                  vs {state.nations[hoveredColony.rivalOwnerId]?.shortName}
                </span>
              )}
              <span className="text-[#2F2117] font-mono tabular-nums">
                %{hoveredColony.progress}
                {hoveredColony.rivalOwnerId ? ` / %${hoveredColony.rivalProgress ?? 0}` : ''} · Tic {hoveredColony.tradeValue}
              </span>
            </div>
          ) : hovered ? (() => {
            const isOwnProv = hovered.ownerId === state.playerNationId;
            const holder = hovered.controllerId || hovered.ownerId;
            const lvl = isOwnProv ? 100 : getIntelLevel(state, holder);
            const tier: IntelTier = isOwnProv ? 'full' : getIntelTier(lvl);
            const pop = hovered.pops.reduce((a, g) => a + g.size, 0);
            const popTxt =
              tier === 'full'
                ? `${(pop / 1000).toFixed(2)}M`
                : tier === 'estimate'
                  ? `${((pop * 0.85) / 1000).toFixed(1)}-${((pop * 1.15) / 1000).toFixed(1)}M`
                  : tier === 'glimpse'
                    ? `≈${(Math.round(pop / 500) * 0.5).toFixed(1)}M`
                    : '?';
            return (
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-[#8E2B1E]">{hovered.isCapital ? '★ ' : ''}{hovered.name}</span>
                  <span className="text-[#6B573F] font-medium">{state.nations[hovered.ownerId]?.shortName}</span>
                  <span className="text-[#6B573F]">· {TERRAIN_LABELS[hovered.terrain]}{hovered.hasPort ? ' · Liman' : ''}</span>
                  {hovered.controllerId && hovered.controllerId !== hovered.ownerId && (
                    <span className="text-[#8E2B1E] font-semibold">İşgal: {state.nations[hovered.controllerId]?.shortName}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap font-mono tabular-nums text-[10.5px]">
                  <span>Nüfus {popTxt}</span>
                  <span>
                    Garnizon{' '}
                    {tier === 'full'
                      ? Math.round(hovered.garrison ?? 0).toLocaleString('tr-TR')
                      : tier === 'estimate'
                        ? `~${(Math.round((hovered.garrison ?? 0) / 1000) * 1000).toLocaleString('tr-TR')}`
                        : '?'}
                  </span>
                  {tier === 'full' ? (
                    <>
                      <span>Pazar %{hovered.marketAccess?.total ?? 60}</span>
                      <span className="text-[#87590F] font-semibold">Huzursuzluk %{hovered.unrest}</span>
                    </>
                  ) : (
                    <span className="text-[#87590F]">İstihbarat %{lvl}{tier === 'blind' ? ' · ayrıntı yok' : ''}</span>
                  )}
                  {tier === 'full' && (hovered.strikeActive || (hovered.epidemicTurns ?? 0) > 0) && (
                    <span className="text-[#8E2B1E] font-semibold">
                      {hovered.strikeActive ? 'Grev' : ''}{hovered.strikeActive && (hovered.epidemicTurns ?? 0) > 0 ? '/' : ''}{(hovered.epidemicTurns ?? 0) > 0 ? hovered.epidemicName ?? 'Salgın' : ''}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[#6B573F]">Ayrıntı için eyalete tıklayın</div>
              </div>
            );
          })()
          : null}
        </div>
      )}

      {/* Global SVG Atlas — Stil B Retro Pixel-Parchment Cartography */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${ATLAS_W} ${ATLAS_H}`}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        style={{ willChange: 'transform' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
      >
        <defs>
          <radialGradient id="worldSeaGrad" cx="50%" cy="46%" r="72%">
            <stop offset="0%" stopColor="#AFC4CF" />
            <stop offset="100%" stopColor="#8FA9B8" />
          </radialGradient>
          <pattern id="paperGrain" width="64" height="64" patternUnits="userSpaceOnUse">
            <image href={PAPER_TEXTURE_URI} width="64" height="64" preserveAspectRatio="none" />
          </pattern>
          <pattern id="seaGrain" width="110" height="110" patternUnits="userSpaceOnUse">
            <image href={PAPER_TEXTURE_URI} width="110" height="110" preserveAspectRatio="none" />
          </pattern>
          <pattern id="occupiedHatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#E39A92" strokeWidth="2.1" strokeOpacity="0.5" />
          </pattern>
          <clipPath id="world-real-land">
            <path d={atlas.landPathD} />
          </clipPath>
        </defs>

        <rect width={ATLAS_W} height={ATLAS_H} fill="url(#worldSeaGrad)" />
        <rect width={ATLAS_W} height={ATLAS_H} fill="url(#seaGrain)" opacity="0.22" pointerEvents="none" />

        <g ref={gRef} transform={formatTransform(view.x, view.y, view.zoom)}>
          {/* Subtle cartographic latitude/longitude lines */}
          <path d={atlas.graticuleD} fill="none" stroke="#5F7C8C" strokeWidth={0.45 * strokeScale} opacity="0.18" strokeDasharray="3 5" pointerEvents="none" />

          {/* Deniz bölgelerinin sınırları (kara bunların üstüne çizilir) */}
          {atlas.seaZoneBorderD && (
            <path
              d={atlas.seaZoneBorderD}
              fill="none"
              stroke="#3F5868"
              strokeWidth={0.55 * strokeScale}
              strokeDasharray={`${(2.4 * strokeScale).toFixed(2)} ${(1.8 * strokeScale).toFixed(2)}`}
              opacity="0.38"
              pointerEvents="none"
            />
          )}

          {/* Concentric Stil B dashed coastal wave rings rendered behind landmass */}
          <path
            d={atlas.landPathD}
            fill="none"
            stroke="#C6D6DD"
            strokeWidth={11 * strokeScale}
            strokeLinejoin="round"
            opacity="0.5"
            pointerEvents="none"
          />
          <path
            d={atlas.landPathD}
            fill="none"
            stroke="#E2ECEE"
            strokeWidth={5.2 * strokeScale}
            strokeLinejoin="round"
            opacity="0.6"
            pointerEvents="none"
          />

          {/* Base warm parchment landmass */}
          <path d={atlas.landPathD} fill="#CFC4A8" stroke="#1E1B14" strokeWidth={1.4 * strokeScale} strokeLinejoin="round" />

          {/* Provinces clipped to coastlines */}
          <g clipPath="url(#world-real-land)">
            <ProvincePolygons
              provinces={provinces}
              provincePaths={atlas.provincePaths}
              state={state}
              overlay={overlay}
              armyProvinceSet={armyProvinceSet}
              strokeScale={strokeScale}
              onHover={setHoveredId}
              onClickProvince={handleClickProvince}
            />

            {/* Kuşatmada düşmana geçen kırsal kazalar taralı gösterilir */}
            {provinces.map((p) => {
              const lost = p.kazasLost ?? 0;
              if (lost <= 0 || (p.controllerId && p.controllerId !== p.ownerId)) return null;
              const kp = atlas.kazaPaths[p.id];
              if (!kp) return null;
              return kp.slice(1, 1 + lost).map((d, i) =>
                d ? <path key={`kz_${p.id}_${i}`} d={d} fill="url(#occupiedHatch)" pointerEvents="none" /> : null
              );
            })}

            {/* Kaza sınırları (eyalet içi, ince kesik çizgi) — yakınlaşınca görünür */}
            {view.zoom >= 1.7 && atlas.kazaLinesD && (
              <path
                d={atlas.kazaLinesD}
                fill="none"
                stroke="#2A2418"
                strokeOpacity={Math.min(0.32, 0.12 + (view.zoom - 1.7) * 0.1)}
                strokeWidth={0.32 * strokeScale}
                strokeDasharray={`${(1.1 * strokeScale).toFixed(2)} ${(0.8 * strokeScale).toFixed(2)}`}
                pointerEvents="none"
              />
            )}

            {/* Eyalet sınırları (her sınır bir kez çizilir) */}
            {atlas.provinceBorderD && (
              <path
                d={atlas.provinceBorderD}
                fill="none"
                stroke="#2A2418"
                strokeOpacity={0.46}
                strokeWidth={0.42 * strokeScale}
                strokeLinejoin="round"
                pointerEvents="none"
              />
            )}

            {/* Dynamic International Frontier Borders */}
            {nationBorderPathD && (
              <path
                d={nationBorderPathD}
                fill="none"
                stroke="#1E1B14"
                strokeOpacity={0.82}
                strokeWidth={1.25 * strokeScale}
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}

            {/* Yumuşak kâğıt dokusu (Victoria 2 tarzı mat yüzey) */}
            <rect x={-200} y={-200} width={ATLAS_W + 400} height={ATLAS_H + 400} fill="url(#paperGrain)" opacity={0.32} pointerEvents="none" />

            {/* Major real world rivers in classic cartographic blue */}
            <g fill="none" stroke="#4A7896" strokeWidth={0.9 * strokeScale} strokeLinecap="round" strokeLinejoin="round" opacity="0.76" pointerEvents="none">
              {atlas.rivers.map((r) => (
                <path key={r.name} d={r.d} />
              ))}
            </g>

            {/* Terrain & Fortress Micro-Icons */}
            <g pointerEvents="none" opacity="0.78">
              {provinces.map((p) => {
                const center = atlas.provinceCenters[p.id];
                if (!center) return null;
                const [cx, cy] = center;
                const hasFort = p.buildings.some((b) => b.id === 'fortress');
                if (hasFort && view.zoom >= 1.55) {
                  return (
                    <g key={`icn_${p.id}`} transform={`translate(${cx - 5 * labelScale}, ${cy - 4.5 * labelScale}) scale(${labelScale * 0.85})`}>
                      <path d="M-3,2 L-3,-2 L-1.5,-2 L-1.5,-0.5 L0,-0.5 L0,-2 L1.5,-2 L1.5,-0.5 L3,-0.5 L3,-2 L4,-2 L4,2 Z" fill="#151B1B" />
                    </g>
                  );
                }
                if ((p.terrain === 'mountain' || p.terrain === 'hills') && view.zoom >= 1.65) {
                  return (
                    <g key={`icn_${p.id}`} transform={`translate(${cx + 4 * labelScale}, ${cy - 3 * labelScale}) scale(${labelScale})`}>
                      <path d="M-2.2,1.2 L0,-1.4 L2.2,1.2" fill="none" stroke="#151B1B" strokeWidth="0.95" strokeLinecap="round" />
                    </g>
                  );
                }
                if (p.terrain === 'forest' && view.zoom >= 1.85) {
                  return (
                    <g key={`icn_${p.id}`} transform={`translate(${cx + 4 * labelScale}, ${cy - 3 * labelScale}) scale(${labelScale})`}>
                      <path d="M0,-2 L0,2 M-1.6,0 L1.6,0" stroke="#16301F" strokeWidth="0.95" strokeLinecap="round" />
                    </g>
                  );
                }
                return null;
              })}
            </g>

            {/* Hover highlight overlay */}
            {hoveredId && hoveredId !== selectedProvinceId && atlas.provincePaths[hoveredId] && (
              <path
                d={atlas.provincePaths[hoveredId]}
                fill="#FFFFFF"
                fillOpacity={0.14}
                stroke="#E9EDEA"
                strokeWidth={1.15 * strokeScale}
                pointerEvents="none"
              />
            )}

            {/* Selected province highlight */}
            {selectedProvinceId && atlas.provincePaths[selectedProvinceId] && (
              <path
                d={atlas.provincePaths[selectedProvinceId]}
                fill="#FFF5D6"
                fillOpacity={0.18}
                stroke="#FDF4DC"
                strokeWidth={2.2 * strokeScale}
                pointerEvents="none"
              />
            )}
          </g>

          {/* Crisp ink coastline */}
          <path d={atlas.landPathD} fill="none" stroke="#1E1B14" strokeWidth={0.95 * strokeScale} pointerEvents="none" />

          {/* İsyan işaretleri */}
          {provinces.filter((p) => p.revolt).map((p) => {
            const c = atlas.provinceCenters[p.id];
            if (!c) return null;
            return (
              <g key={`rev_${p.id}`} transform={`translate(${c[0] + 5 * labelScale}, ${c[1] - 6 * labelScale}) scale(${labelScale})`} pointerEvents="none">
                <circle r={3.4} fill="#8E2B1E" stroke="#F0E6CB" strokeWidth={0.8} />
                <text y={1.5} textAnchor="middle" fontSize={4.6} fontWeight={700} fill="#F0E6CB">!</text>
              </g>
            );
          })}

          {/* Okyanus adları (uzaktan) ve deniz bölgesi adları (yakından) */}
          {view.zoom < 1.4 ? (
            <g fill="#3F5868" fontSize={9.5 * labelScale} fontFamily="Cinzel, serif" fontWeight="600" opacity="0.6" letterSpacing={2.4 * labelScale} fontStyle="italic" textAnchor="middle" pointerEvents="none">
              {atlas.oceans.map((o, idx) => (
                <text key={`${o.label}_${idx}`} x={o.x} y={o.y}>{o.label}</text>
              ))}
            </g>
          ) : (
            <g fill="#3F5868" fontSize={6.2 * labelScale} fontFamily="Cinzel, serif" fontWeight="600" opacity="0.62" letterSpacing={0.8 * labelScale} fontStyle="italic" textAnchor="middle" pointerEvents="none">
              {SEA_ZONES.map((z) => {
                const c = atlas.seaZoneCenters[z.id];
                return c ? <text key={`zl_${z.id}`} x={c[0]} y={c[1] + 14 * labelScale}>{z.name}</text> : null;
              })}
            </g>
          )}

          {/* Lightweight Static Colonial Region Pins (mobile-safe, zero continuous animations) */}
          {state.colonies && Object.values(state.colonies).map((col) => {
            const pt = atlas.colonyPoints[col.id];
            if (!pt) return null;
            const owner = col.ownerId ? state.nations[col.ownerId] : null;
            const rival = col.rivalOwnerId ? state.nations[col.rivalOwnerId] : null;
            const isMine = col.ownerId === state.playerNationId;
            const isSelected = selectedColonyId === col.id;
            const tension = col.crisisTension ?? 0;
            const sz = (isSelected ? 5.2 : 4.3) * labelScale;
            return (
              <g
                key={`col_${col.id}`}
                transform={`translate(${pt[0]}, ${pt[1]})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredColonyId(col.id)}
                onMouseLeave={() => setHoveredColonyId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dragRef.current.moved) return;
                  if (onSelectColony) onSelectColony(col.id);
                  else if (onOpenEmpire) onOpenEmpire();
                }}
              >
                {tension >= 50 && (
                  <circle
                    r={sz + 2.2 * labelScale}
                    fill="none"
                    stroke="#8F2622"
                    strokeWidth={1.15 * labelScale}
                    strokeDasharray={`${2.2 * labelScale} ${1.5 * labelScale}`}
                  />
                )}
                {isSelected && (
                  <polygon
                    points={`0,${-(sz + 2 * labelScale)} ${sz + 2 * labelScale},0 0,${sz + 2 * labelScale} ${-(sz + 2 * labelScale)},0`}
                    fill="none"
                    stroke="#FDF4DC"
                    strokeWidth={1.4 * labelScale}
                  />
                )}
                <polygon
                  points={`0,${-sz} ${sz},0 0,${sz} ${-sz},0`}
                  fill={isMine ? '#D4A24C' : owner ? owner.color : '#98A5A3'}
                  stroke="#151B1B"
                  strokeWidth={1.1 * labelScale}
                />
                {rival && (
                  <polygon
                    points={`0,${-sz} ${sz},0 0,${sz}`}
                    fill={rival.color}
                    stroke="#151B1B"
                    strokeWidth={0.7 * labelScale}
                  />
                )}
              </g>
            );
          })}

          {/* Ülke adları: Victoria 2 tarzı aralıklı büyük harfler, renge göre koyu/açık mürekkep */}
          <g pointerEvents="none" textAnchor="middle" opacity={showCityLabels ? 0.6 : 0.95}>
            {labelLayout.nations.map((lb) => {
              const nat = state.nations[lb.ownerId];
              if (!nat) return null;
              const light = hexLuminance(atlasTone(nat.color)) > 0.58;
              return (
                <text
                  key={`nat_${lb.ownerId}`}
                  x={lb.x}
                  y={lb.y}
                  fontSize={lb.fs}
                  letterSpacing={lb.ls}
                  fontFamily="Cinzel, serif"
                  fontWeight={700}
                  fill={light ? '#231F18' : '#FBF5E6'}
                  stroke={light ? '#F3EAD3' : '#1E1B14'}
                  strokeOpacity={light ? 0.35 : 0.55}
                  strokeWidth={lb.fs * 0.16}
                  paintOrder="stroke"
                  textDecoration={lb.ownerId === state.playerNationId ? 'underline' : undefined}
                >
                  {lb.text}
                </text>
              );
            })}
          </g>

          {/* Eyalet adları (yakınlaşınca) */}
          {labelLayout.provLabels.length > 0 && (
            <g pointerEvents="none" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic">
              {labelLayout.provLabels.map((pl) => (
                <text
                  key={`pl_${pl.id}`}
                  x={pl.x}
                  y={pl.y}
                  fontSize={pl.fs}
                  fill="#1E1B14"
                  stroke="#F3EAD3"
                  strokeOpacity={0.6}
                  strokeWidth={pl.fs * 0.22}
                  paintOrder="stroke"
                >
                  {pl.text}
                </text>
              ))}
            </g>
          )}

          {/* Tier 2: Capital city markers & names when zoomed in */}
          {showCityLabels && provinces.filter((p) => p.isCapital).map((p) => {
            const center = atlas.provinceCenters[p.id];
            if (!center) return null;
            const [cx, cy] = center;

            return (
              <g key={`lbl_${p.id}`} pointerEvents="none">
                <rect
                  x={cx - 3.2 * labelScale}
                  y={cy - 3.2 * labelScale}
                  width={6.4 * labelScale}
                  height={6.4 * labelScale}
                  fill="#C9A24B"
                  stroke="#151B1B"
                  strokeWidth={0.9 * labelScale}
                />
                <text
                  x={cx}
                  y={cy + 9.2 * labelScale}
                  textAnchor="middle"
                  fontSize={8.2 * labelScale}
                  fontWeight={700}
                  fill="#FDF4DC"
                  stroke="#151B1B"
                  strokeWidth={2.2 * labelScale}
                  paintOrder="stroke"
                >
                  {p.capitalName}
                </text>
              </g>
            );
          })}

          {/* Crossed Swords War Front Sprites */}
          {warFrontProvIds.size > 0 && Array.from(warFrontProvIds).map((pid) => {
            const pt = atlas.provinceCenters[pid];
            if (!pt || (state.fronts ?? []).some((f) => f.provinceId === pid)) return null;
            return (
              <g
                key={`wf_${pid}`}
                transform={`translate(${pt[0]}, ${pt[1] + 2 * labelScale}) scale(${labelScale})`}
                pointerEvents="none"
              >
                <line x1="-4" y1="-4" x2="4" y2="4" stroke="#E39A92" strokeWidth="1.7" strokeLinecap="round" />
                <line x1="4" y1="-4" x2="-4" y2="4" stroke="#E39A92" strokeWidth="1.7" strokeLinecap="round" />
                <circle cx="0" cy="0" r="1.4" fill="#E9EDEA" stroke="#151B1B" strokeWidth="0.6" />
              </g>
            );
          })}

          {/* Oyuncunun yürüyüş yolları: kesikli çizgi ve varış süresi */}
          {Object.values(state.armies)
            .filter((a) => a.ownerId === state.playerNationId && a.march && !a.frontId && a.march.path.length > 0)
            .map((a) => {
              const pts = [a.provinceId, ...a.march!.path].map((id) => atlas.provinceCenters[id]).filter((c): c is [number, number] => !!c);
              if (pts.length < 2) return null;
              const end = pts[pts.length - 1];
              const eta = getMarchEta(state, a);
              const hostile = isHostileProvince(state, a.ownerId, state.provinces[a.march!.targetId]!);
              const col = hostile ? '#8E2B1E' : '#2E1A12';
              return (
                <g key={`march_${a.id}`} pointerEvents="none">
                  <polyline
                    points={pts.map((c) => c.join(',')).join(' ')}
                    fill="none"
                    stroke={col}
                    strokeWidth={1.6 * labelScale}
                    strokeDasharray={`${4 * labelScale} ${2.5 * labelScale}`}
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                  <circle cx={end[0]} cy={end[1]} r={3.2 * labelScale} fill={col} stroke="#F3EAD3" strokeWidth={0.8 * labelScale} />
                  <text
                    x={end[0]}
                    y={end[1] - 5 * labelScale}
                    textAnchor="middle"
                    fontSize={7.5 * labelScale}
                    fontWeight={700}
                    fill={col}
                    stroke="#F3EAD3"
                    strokeWidth={2 * labelScale}
                    paintOrder="stroke"
                  >
                    {eta ?? '?'}m
                  </text>
                </g>
              );
            })}

          {/* Açık cepheler: muharebe (çapraz kılıç) ve kuşatma (kale, ilerleme halkası) */}
          {(state.fronts ?? []).map((f) => {
            const pt = atlas.provinceCenters[f.provinceId];
            if (!pt) return null;
            const mineFront = [...f.attackerArmyIds, ...f.defenderArmyIds].some((id) => state.armies[id]?.ownerId === state.playerNationId) || f.attackerId === state.playerNationId || f.defenderId === state.playerNationId;
            if (!mineFront && !showCityLabels && !warFrontProvIds.has(f.provinceId)) return null;
            const r = 6.5;
            const prog = f.siege && f.kind === 'siege' ? Math.max(0.02, f.siege.progress / 100) : 0;
            const circ = 2 * Math.PI * r;
            return (
              <g key={`front_${f.id}`} transform={`translate(${pt[0]}, ${pt[1] + 6 * labelScale}) scale(${labelScale})`} pointerEvents="none">
                <circle r={r} fill={mineFront ? '#F3EAD3' : '#E6D9B8'} stroke="#2E1A12" strokeWidth="0.9" />
                {f.kind === 'siege' ? (
                  <>
                    <circle r={r} fill="none" stroke="#87590F" strokeWidth="2" strokeDasharray={`${circ * prog} ${circ}`} transform="rotate(-90)" />
                    <path d="M-3.4,2.6 L-3.4,-1.6 L-2.2,-1.6 L-2.2,-0.6 L-0.6,-0.6 L-0.6,-1.6 L0.6,-1.6 L0.6,-0.6 L2.2,-0.6 L2.2,-1.6 L3.4,-1.6 L3.4,2.6 Z" fill="#2E1A12" />
                  </>
                ) : (
                  <>
                    <line x1="-3.4" y1="-3.4" x2="3.4" y2="3.4" stroke="#8E2B1E" strokeWidth="1.6" strokeLinecap="round" />
                    <line x1="3.4" y1="-3.4" x2="-3.4" y2="3.4" stroke="#8E2B1E" strokeWidth="1.6" strokeLinecap="round" />
                  </>
                )}
                {f.seasons > 0 && (
                  <text x={r + 1.5} y={-r + 2} fontSize="5.5" fontWeight={700} fill="#2E1A12" stroke="#F3EAD3" strokeWidth="1.6" paintOrder="stroke">
                    {f.seasons}
                  </text>
                )}
              </g>
            );
          })}

          {/* Oyuncu filolarının yolculuk çizgileri */}
          {getSquadrons(state)
            .filter((sq) => sq.ownerId === state.playerNationId && sq.march && sq.march.path.length > 0)
            .map((sq) => {
              const pts = [sq.zoneId, ...sq.march!.path].map((z) => atlas.seaZoneCenters[z]).filter((c): c is [number, number] => !!c);
              if (pts.length < 2) return null;
              return (
                <polyline
                  key={`sqm_${sq.id}`}
                  points={pts.map((p) => `${p[0]},${p[1]}`).join(' ')}
                  fill="none"
                  stroke="#2C5A8E"
                  strokeWidth={1.1 * strokeScale}
                  strokeDasharray={`${(3 * strokeScale).toFixed(2)} ${(2 * strokeScale).toFixed(2)}`}
                  opacity="0.85"
                  pointerEvents="none"
                />
              );
            })}

          {/* Deniz muharebeleri */}
          {getNavalFronts(state).map((f) => {
            const c = atlas.seaZoneCenters[f.zoneId];
            if (!c) return null;
            return (
              <g key={`nf_${f.id}`} transform={`translate(${c[0]}, ${c[1] - 14 * labelScale}) scale(${labelScale})`} pointerEvents="none">
                <circle r={5.2} fill="#8E2B1E" stroke="#F3EAD3" strokeWidth={1} />
                <path d="M-2.8,-2.8 L2.8,2.8 M2.8,-2.8 L-2.8,2.8" stroke="#F3EAD3" strokeWidth={1.3} strokeLinecap="round" />
              </g>
            );
          })}

          {/* Filolar: deniz bölgesinde gemi işareti ve savaş gemisi sayısı */}
          {(() => {
            const byZone = new Map<string, number>();
            return getSquadrons(state).map((sq) => {
              const c = atlas.seaZoneCenters[sq.zoneId];
              const owner = state.nations[sq.ownerId];
              if (!c || !owner) return null;
              const slot = byZone.get(sq.zoneId) ?? 0;
              byZone.set(sq.zoneId, slot + 1);
              const isMine = sq.ownerId === state.playerNationId;
              const warships = warshipCount(sq.ships);
              const tier: IntelTier = isMine ? 'full' : getIntelTier(getIntelLevel(state, sq.ownerId));
              const label = tier === 'blind' || tier === 'glimpse' ? '?' : tier === 'estimate' ? `~${Math.max(1, Math.round(warships / 5) * 5)}` : `${warships}`;
              const dx = ((slot % 3) - 1) * 21 * labelScale;
              const dy = Math.floor(slot / 3) * 12 * labelScale;
              const sel = selectedSquadronId === sq.id;
              return (
                <g
                  key={`sq_${sq.id}`}
                  transform={`translate(${c[0] + dx}, ${c[1] + dy}) scale(${labelScale})`}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragRef.current.moved && onSelectSquadron) onSelectSquadron(sq.id);
                  }}
                >
                  <rect x={-10} y={-5.5} width={20} height={11} rx={5.5} fill="#1B2326" stroke={sel ? '#F7E7B0' : isMine ? '#E3C77E' : '#566A70'} strokeWidth={sel ? 1.8 : 1.2} />
                  <circle cx={-5.2} cy={0} r={3.4} fill={owner.color} stroke="#151B1B" strokeWidth={0.6} />
                  <path d="M-7.2,0.4 L-3.2,0.4 L-4,1.8 L-6.4,1.8 Z M-5.2,0.4 L-5.2,-2.2 L-3.6,-0.4" fill="#F3EAD3" stroke="#F3EAD3" strokeWidth={0.35} />
                  <text x={3.2} y={2.3} textAnchor="middle" fontSize="6.3" fontFamily="JetBrains Mono, monospace" fontWeight="800" fill="#E9EDEA">{label}</text>
                  {sq.cargo && <circle cx={9} cy={-5} r={2.2} fill="#B8862F" stroke="#1B2326" strokeWidth={0.6} />}
                  {sq.frontId && <circle cx={-9} cy={-5} r={2.2} fill="#8E2B1E" stroke="#1B2326" strokeWidth={0.6} />}
                </g>
              );
            });
          })()}

          {/* Stil B Army Flag Banners [ |12 ] Visible Even at Normal Map Zoom */}
          {armySummaryList.map((info) => {
            const owner = state.nations[info.ownerId];
            const center = atlas.provinceCenters[info.provinceId];
            if (!owner || !center) return null;
            const isPlayerArmy = owner.id === state.playerNationId;
            if (!showCityLabels && !isPlayerArmy && !info.isAtWarOwner && info.totalMp < 7500) {
              return null;
            }
            const cx = center[0] + (info.slot % 2 === 1 ? 15 : info.slot > 0 ? -15 : 0) * labelScale;
            const cy = center[1];
            const armyTier: IntelTier = isPlayerArmy ? 'full' : getIntelTier(getIntelLevel(state, info.ownerId));
            const kVal = armyTier === 'blind' || armyTier === 'glimpse'
              ? '?'
              : armyTier === 'estimate'
                ? `~${Math.max(1, Math.round(info.totalMp / 5000) * 5)}`
                : info.totalMp >= 10000
                  ? `${Math.round(info.totalMp / 1000)}`
                  : `${(info.totalMp / 1000).toFixed(1)}`;
            return (
              <g
                key={`army_${info.provinceId}_${info.ownerId}`}
                transform={`translate(${cx}, ${cy - 9.5 * labelScale}) scale(${labelScale})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!dragRef.current.moved) onSelectProvince(info.provinceId);
                }}
              >
                {/* Parchment Box */}
                <rect
                  x={-11.5}
                  y={-5.5}
                  width={23}
                  height={11}
                  fill="#1B2326"
                  stroke={isPlayerArmy ? '#E3C77E' : '#566A70'}
                  strokeWidth="1.25" rx="2"
                />
                {/* Left Colored Nation Flag Stripe */}
                <rect
                  x={-11}
                  y={-5}
                  width={5}
                  height={10}
                  fill={owner.color}
                />
                <line x1={-6} y1={-5.5} x2={-6} y2={5.5} stroke="#151B1B" strokeWidth="0.85" />
                <text
                  x={3}
                  y={2.4}
                  textAnchor="middle"
                  fontSize="6.7"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                  fill="#E9EDEA"
                >
                  {kVal}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
