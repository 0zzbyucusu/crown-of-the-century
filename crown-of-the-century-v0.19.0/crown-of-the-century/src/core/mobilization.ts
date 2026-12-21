import { getAllWarsForNation, clamp, getNationTotalArmyManpower } from './simulation';
import { Nation, WorldState } from './types';

// Seferberlik: savaştaki bir devlet yedeklerini silah altına çağırır.
// Hemen: asker kaynağına üst sınırın %20'si eklenir, istikrar -4, 60 altın.
// Sürdükçe: asker kaynağı iki kat hızlı dolar, garnizon hedefleri %30 yüksek, alay eğitimi 1 mevsim kısa;
// ama toprak ve gelir vergisi %12 düşer (tarlada ve atölyede çalışan eller orduda) ve 8 mevsimden sonra
// her mevsim istikrar 1 düşer. Barış gelince seferberlik kendiliğinden kalkar.
export const MOBILIZE_COST = 60;
export const MOBILIZE_TAX_MULT = 0.88;

export function isMobilized(n: Nation | undefined): boolean {
  return !!n?.mobilization;
}

export function canMobilize(state: WorldState, n: Nation): { ok: boolean; reason?: string } {
  if (n.mobilization) return { ok: false, reason: 'Seferberlik zaten ilan edildi.' };
  if (getAllWarsForNation(state, n.id).length === 0) return { ok: false, reason: 'Seferberlik yalnız savaş sırasında ilan edilebilir.' };
  if (n.treasury < MOBILIZE_COST) return { ok: false, reason: `Yetersiz hazine (${MOBILIZE_COST} gerekli).` };
  return { ok: true };
}

export function applyMobilization(state: WorldState, n: Nation): number {
  const max = n.manpowerMax ?? 0;
  const callUp = Math.round(max * 0.2);
  n.manpower = Math.min(max * 1.2, (n.manpower ?? 0) + callUp);
  n.treasury -= MOBILIZE_COST;
  n.stability = clamp(n.stability - 4, 5, 100);
  n.mobilization = { sinceTurn: state.turn };
  return callUp;
}

export function demobilize(state: WorldState, n: Nation): void {
  n.mobilization = null;
  // Fazla çağrılan yedekler evlerine döner
  const max = n.manpowerMax ?? 0;
  if ((n.manpower ?? 0) > max) n.manpower = max;
  void state;
}

// Mevsim sonu: barışta seferberlik kalkar; uzun seferberlik halkı yorar.
// Yapay zekâ: savaşta, karşı taraf daha güçlüyse ya da savunuyorsa seferberlik ilan eder.
export function tickMobilization(state: WorldState): void {
  const pid = state.playerNationId;
  for (const n of Object.values(state.nations)) {
    const wars = getAllWarsForNation(state, n.id);
    if (n.mobilization) {
      if (wars.length === 0) {
        demobilize(state, n);
        if (n.id === pid) {
          state.chronicle.unshift({ id: `demob_${state.turn}`, year: state.year, season: state.season, category: 'politika', text: 'Barış geldi: seferberlik kaldırıldı, yedekler evlerine döndü.' });
        }
      } else if (state.turn - n.mobilization.sinceTurn > 8) {
        n.stability = clamp(n.stability - 1, 5, 100);
      }
      continue;
    }
    if (n.id === pid || wars.length === 0) continue;
    if (n.treasury < MOBILIZE_COST + 40) continue;
    let ours = 0;
    let theirs = 0;
    let defending = false;
    for (const w of wars) {
      const atk = [w.attackerId, ...(w.attackerAllies ?? [])];
      const def = [w.defenderId, ...(w.defenderAllies ?? [])];
      const mineAtk = atk.includes(n.id);
      if (!mineAtk && w.defenderId === n.id) defending = true;
      for (const id of mineAtk ? atk : def) ours += getNationTotalArmyManpower(state, id);
      for (const id of mineAtk ? def : atk) theirs += getNationTotalArmyManpower(state, id);
    }
    if ((defending && theirs > ours * 0.8) || theirs > ours * 1.3) {
      applyMobilization(state, n);
      if (n.prestige >= 40 || wars.some((w) => [w.attackerId, w.defenderId, ...(w.attackerAllies ?? []), ...(w.defenderAllies ?? [])].includes(pid))) {
        state.chronicle.unshift({ id: `mob_${n.id}_${state.turn}`, year: state.year, season: state.season, category: 'savas', text: `${n.shortName} seferberlik ilan etti.` });
      }
    }
  }
}
