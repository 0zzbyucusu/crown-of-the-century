import { NATION_TIER_1790, PROVINCE_REGION_TIER_1790, TIER_LABELS } from './data/history1790';
import { Nation, Province, WorldState } from './types';

// Gelişmişlik düzeyi (1 Batı · 2 Gelişen · 3 Geleneksel · 4 Kabile). Düzey atlama reformları v0.22'de gelir.
export function getNationTier(n: Nation | undefined): number {
  return n?.devTier ?? 1;
}

// Eyaletin etkin düzeyi: sahibinin düzeyi ile eyaletin kendi bölge düzeyinden kötü olanı
export function getProvinceTier(state: WorldState, p: Province): number {
  const owner = state.nations[p.ownerId];
  return Math.max(getNationTier(owner), p.regionTier ?? getNationTier(owner));
}

export function getTierLabel(tier: number): string {
  return TIER_LABELS[tier] ?? TIER_LABELS[1];
}

export function defaultNationTier(id: string): number {
  return NATION_TIER_1790[id] ?? 2;
}

export function defaultRegionTier(provinceId: string, ownerId: string): number {
  return PROVINCE_REGION_TIER_1790[provinceId] ?? NATION_TIER_1790[ownerId] ?? 2;
}
