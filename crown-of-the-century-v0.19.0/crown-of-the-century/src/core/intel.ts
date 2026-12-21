import { Province, WorldState } from './types';

// Oyuncunun bir ülke hakkındaki istihbarat seviyesi (0-100) bilgi görünürlüğünü belirler.
// Kendi eyaletleriniz her zaman tam bilgidir.
export const INTEL_TIERS = {
  blind: 0, // < 20: yalnızca ad, sahip ve arazi
  glimpse: 20, // 20-44: yaklaşık nüfus ve çoğunluk kültürü
  estimate: 45, // 45-74: nüfus ve okuryazarlık aralıkları, kaynak ve bina sayısı
  full: 75, // 75+: tam değerler
} as const;

export type IntelTier = 'blind' | 'glimpse' | 'estimate' | 'full';

// Komşuluk önbelleği: oyuncunun sınır komşuları her tur bir kez hesaplanır
let borderCache: { key: string; set: Set<string> } | null = null;
function getPlayerBorders(state: WorldState): Set<string> {
  const key = `${state.turn}|${state.playerNationId}|${Object.keys(state.provinces).length}`;
  if (borderCache && borderCache.key === key) return borderCache.set;
  const set = new Set<string>();
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== state.playerNationId) continue;
    for (const nid of p.neighbors) {
      const np = state.provinces[nid];
      if (np && np.ownerId !== state.playerNationId) set.add(np.ownerId);
    }
  }
  borderCache = { key, set };
  return set;
}

// Diplomatik ilişkilerden gelen taban bilgi: elçilik, tüccar ve sınır gözlemi
export function getBaselineIntel(state: WorldState, targetId: string): number {
  const me = state.nations[state.playerNationId];
  const target = state.nations[targetId];
  if (!me || !target) return 0;
  const rel = me.relations[targetId];
  let base = 0;
  if (rel?.alliance) base += 30;
  if (rel?.tradeAgreement) base += 10;
  if (getPlayerBorders(state).has(targetId)) base += 10;
  if ((rel?.score ?? 0) >= 50) base += 5;
  if (target.prestige >= 70) base += 10; // büyük güçler hakkında genel bilgi herkesçe bilinir
  return base;
}

export function getIntelLevel(state: WorldState, holderId: string | null | undefined): number {
  if (!holderId) return 0;
  if (holderId === state.playerNationId) return 100;
  const me = state.nations[state.playerNationId];
  const spy = me?.intelNetwork?.[holderId] ?? 0;
  return Math.max(0, Math.min(100, spy + getBaselineIntel(state, holderId)));
}

export function getIntelTier(level: number): IntelTier {
  if (level >= INTEL_TIERS.full) return 'full';
  if (level >= INTEL_TIERS.estimate) return 'estimate';
  if (level >= INTEL_TIERS.glimpse) return 'glimpse';
  return 'blind';
}

// Eyaletin mevcut elindeki ülke üzerinden (işgal varsa işgalci) istihbarat katmanı
export function getProvinceIntel(state: WorldState, p: Province) {
  const holderId = p.controllerId || p.ownerId;
  const level = getIntelLevel(state, holderId);
  return { holderId, level, tier: getIntelTier(level) };
}

// Yaklaşık değer: istihbarat düştükçe daha geniş bir aralığa yuvarlanır
export function approxValue(value: number, tier: IntelTier): number {
  const step = tier === 'glimpse' ? 500 : tier === 'estimate' ? 100 : 1;
  return Math.round(value / step) * step;
}

export function intelRangeText(value: number, tier: IntelTier, unitSuffix = ''): string {
  if (tier === 'full') return `${value}${unitSuffix}`;
  const spread = tier === 'estimate' ? 0.15 : 0.4;
  const lo = Math.max(0, Math.round(value * (1 - spread)));
  const hi = Math.round(value * (1 + spread));
  return `~${lo}-${hi}${unitSuffix}`;
}

export const INTEL_HINT =
  'Bu ülke hakkında yeterli istihbaratınız yok. Sömürge > İstihbarat bölümünden "Bilgi Topla" operasyonu başlatın. İttifak, ticaret anlaşması ve ortak sınır da bilgi sağlar.';
