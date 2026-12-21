import { applyCultureAcceptance, getAcceptCultureCost, getCultureAcceptInfo } from '../actions/politics';
import { getNationProvinces } from '../simulation';
import { Nation, WorldState } from '../types';
import { getAIReserve } from './fiscal';

// Yapay zekâ yılda bir azınlık kültürlerini gözden geçirir: ağırlığı olan ve huzursuz bir kültürü
// hazinesi elveriyorsa resmen kabul eder (oyuncuyla aynı kurallar ve bedel; emir harcamaz).
export function aiConsiderCultureAcceptance(state: WorldState, n: Nation): void {
  if (state.season !== 'kis' || Math.random() > 0.5) return;
  if (n.stability < 30) return; // kabul istikrar yer; zaten sarsılan devlet beklemeyi seçer
  const accepted = new Set(n.acceptedCultures ?? []);
  const cands = new Set<string>();
  for (const p of getNationProvinces(state, n.id)) {
    const dom = p.cultureMix[0]?.name;
    if (dom && !accepted.has(dom)) cands.add(dom);
  }
  if (cands.size === 0) return;
  const cost = getAcceptCultureCost(n);
  if (n.treasury < cost + getAIReserve(n)) return;
  const best = [...cands]
    .map((c) => getCultureAcceptInfo(state, n, c))
    .filter((i) => i.eligible && i.avgUnrest >= 35)
    .sort((a, b) => b.popShare - a.popShare)[0];
  if (!best) return;
  n.treasury -= cost;
  applyCultureAcceptance(state, n, best.name);
  if (n.prestige >= 40) {
    state.chronicle.unshift({
      id: `aicult_${n.id}_${state.turn}`,
      year: state.year,
      season: state.season,
      category: 'diplomasi',
      text: `${n.shortName}, ${best.name} kültürünü resmen kabul etti.`,
    });
  }
}
