import { getTraitMods } from './traits';
import { TIER_MANPOWER } from './data/history1790';
import { getProvinceTier } from './development';
import { getIntegrationManpowerMult } from './annexation';
// Asker kaynağı (manpower) ve eyalet garnizonları.
// Değerler gerçek kişi sayısıdır: havuz nüfusun yüzde 1-3'ü, garnizonlar eyaletin nüfusu,
// altyapısı, başkentliği ve kalesine göre birkaç yüz ile 30 bin arasında.
import { getLawOption, getNationActiveWar, getNationSocialMods, getNationTechModifiers } from './simulation';
import { Nation, Province, Regiment, WorldState } from './types';

const BASE_RECRUIT_RATE = 0.015; // nüfusun %1,5'i (askerlik yasası ve teknolojiyle değişir)
const POOL_REFILL_YEARS = 5; // boş havuz yaklaşık 5 yılda dolar
const GARRISON_REFILL = 0.12; // garnizon mevsimde hedefinin %12'si kadar dolar
export const GARRISON_UPKEEP_DIV = 2500; // bütçe: her 1500 garnizon askeri 1 altın (askeri bütçe %50'de)

const popOf = (p: Province) => p.pops.reduce((a, g) => a + g.size, 0) * 1000;

export function getNationPopulation(state: WorldState, nationId: string): number {
  let total = 0;
  for (const p of Object.values(state.provinces)) if (p.ownerId === nationId) total += popOf(p);
  return total;
}

// Askerlik yasası, anayasa, teknoloji ve kışlalara göre toplanabilir asker oranı
export function getRecruitRate(n: Nation): number {
  const cons = getLawOption(n, 'conscription')?.manpowerMult ?? 1;
  const constitution = getLawOption(n, 'constitution')?.manpowerMult ?? 1;
  const tech = 1 + getNationSocialMods(n).manpower / 100;
  const barracks = 1 + Math.min(5, n.buildingTotals?.barracks ?? 0) * 0.04;
  return BASE_RECRUIT_RATE * cons * constitution * tech * barracks;
}

export function getManpowerMax(state: WorldState, n: Nation): number {
  // Yeni alınmış (bütünleşmemiş) ya da isyandaki eyaletler havuza tam katkı vermez
  let pop = 0;
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== n.id) continue;
    // Geleneksel toplumlarda düzenli askere alma gücü düşüktür
    pop += popOf(p) * getIntegrationManpowerMult(p) * (TIER_MANPOWER[getProvinceTier(state, p)] ?? 1);
  }
  return Math.round(pop * getRecruitRate(n) * getTraitMods(n).manpowerMult);
}

export function getManpowerRegen(state: WorldState, n: Nation): number {
  const max = n.manpowerMax ?? getManpowerMax(state, n);
  const barracks = 1 + Math.min(5, n.buildingTotals?.barracks ?? 0) * 0.1;
  const mob = n.mobilization ? 2 : 1; // seferberlikte yedekler iki kat hızlı toplanır
  return Math.round((max / (POOL_REFILL_YEARS * 4)) * barracks * mob);
}

// Eyaletin barış zamanı garnizon hedefi
export function getGarrisonTarget(p: Province): number {
  const lvl = (id: string) => p.buildings.find((b) => b.id === id)?.level ?? 0;
  const raw =
    popOf(p) * 0.0012 * (TIER_MANPOWER[p.regionTier ?? 1] ?? 1) + // yerel muhafız ve milis: nüfusun binde 1,2'si (geleneksel bölgelerde daha az)
    p.infrastructure * 25 +
    (p.isCapital ? 4000 : 0) +
    lvl('fortress') * 4000 +
    lvl('barracks') * 1500 +
    (p.hasPort ? 500 : 0);
  return Math.round(Math.max(600, Math.min(30000, raw)) / 50) * 50;
}

// Ek garnizon sınırı: taban 1.000 + kışla 3.000/seviye + kale 2.000/seviye + teknoloji; başkentte %50 fazla
export function getGarrisonExtraCap(state: WorldState, p: Province): number {
  const owner = state.nations[p.ownerId];
  const lvl = (id: string) => p.buildings.find((b) => b.id === id)?.level ?? 0;
  const tech = owner ? getNationTechModifiers(owner).garrisonCap : 0;
  const raw = (1000 + lvl('barracks') * 3000 + lvl('fortress') * 2000 + tech) * (p.isCapital ? 1.5 : 1);
  return Math.round(raw / 500) * 500;
}

// Barış hedefi + ek garnizon (sınıra kırpılmış)
export function getGarrisonTotalTarget(state: WorldState, p: Province): number {
  const extra = Math.min(p.garrisonExtra ?? 0, getGarrisonExtraCap(state, p));
  const mob = state.nations[p.ownerId]?.mobilization ? 1.3 : 1;
  return Math.round((getGarrisonTarget(p) * mob) / 50) * 50 + Math.max(0, extra);
}

export function getNationGarrisonTotal(state: WorldState, nationId: string): number {
  let total = 0;
  for (const p of Object.values(state.provinces)) if (p.ownerId === nationId) total += p.garrison ?? 0;
  return total;
}

export function isProvinceContested(state: WorldState, p: Province): boolean {
  if (p.controllerId && p.controllerId !== p.ownerId) return true;
  if (p.revolt) return true;
  return Object.values(state.armies).some(
    (a) =>
      a.provinceId === p.id &&
      a.ownerId !== p.ownerId &&
      a.regiments.length > 0 &&
      getNationActiveWar(state, a.ownerId, p.ownerId) !== null
  );
}

// Mevsimlik: havuz yenilenir, garnizonlar havuzdan dolar
export function tickManpower(state: WorldState, n: Nation): void {
  n.manpowerMax = getManpowerMax(state, n);
  if (typeof n.manpower !== 'number') n.manpower = Math.round(n.manpowerMax * 0.7);
  n.manpower = Math.min(n.manpowerMax, n.manpower + getManpowerRegen(state, n));

  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== n.id) continue;
    if (typeof p.garrison !== 'number') p.garrison = getGarrisonTarget(p);
    if (isProvinceContested(state, p)) continue; // işgal ya da kuşatma altında dolmaz
    const target = getGarrisonTotalTarget(state, p);
    if (p.garrison < target) {
      const want = Math.min(target - p.garrison, Math.max(500, Math.round(target * GARRISON_REFILL)));
      const take = Math.min(want, Math.max(0, n.manpower));
      p.garrison += take;
      n.manpower -= take;
    } else if (p.garrison > target) {
      // Hedef düştüyse (ör. kale yıkıldı) fazlası havuza döner
      const back = Math.round((p.garrison - target) * 0.25);
      p.garrison -= back;
      n.manpower = Math.min(n.manpowerMax, n.manpower + back);
    }
  }
}

// Havuzdan asker çek (alay kurma, takviye). Çekilebilen miktarı döndürür.
export function drawManpower(n: Nation, amount: number): number {
  const take = Math.max(0, Math.min(amount, Math.floor(n.manpower ?? 0)));
  n.manpower = (n.manpower ?? 0) - take;
  return take;
}

export function returnManpower(n: Nation, amount: number): void {
  n.manpower = Math.min(n.manpowerMax ?? Infinity, (n.manpower ?? 0) + Math.max(0, Math.round(amount)));
}

// Muharebede garnizonu birliklere böler (her biri en çok 5.000 kişi, en çok 8 birlik)
export function buildGarrisonRegiments(p: Province): Regiment[] {
  const total = Math.max(0, Math.round(p.garrison ?? 0));
  if (total <= 0) return [];
  const hasFort = p.buildings.some((b) => b.id === 'fortress');
  const regs: Regiment[] = [];
  const artillery = hasFort ? Math.min(3000, Math.round(total * 0.15)) : 0;
  const infantry = total - artillery;
  const chunks = Math.min(8, Math.max(1, Math.ceil(infantry / 5000)));
  for (let i = 0; i < chunks; i++) {
    const size = i === chunks - 1 ? infantry - Math.floor(infantry / chunks) * (chunks - 1) : Math.floor(infantry / chunks);
    regs.push({
      id: `gar_${p.id}_inf${i}`,
      type: 'infantry',
      name: i === 0 ? `${p.capitalName} Garnizonu` : `${p.capitalName} Garnizonu ${i + 1}`,
      manpower: size,
      maxManpower: Math.max(size, 5000),
      morale: hasFort ? 72 : 62,
      experience: 14,
    });
  }
  if (artillery > 0) {
    regs.push({
      id: `gar_${p.id}_art`,
      type: 'artillery',
      name: `${p.capitalName} Kale Topçusu`,
      manpower: artillery,
      maxManpower: Math.max(artillery, 1500),
      morale: 70,
      experience: 16,
    });
  }
  return regs;
}

export const isGarrisonRegimentId = (id: string) => id.startsWith('gar_');
