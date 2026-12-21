import { updateTradeFill } from '../trade';
import { WorldState } from '../types';
import { BASE_PRICES, CHAIN_EVALUATION_ORDER } from '../data/referenceData';
import { clamp, round1 } from '../simulation';

export function updateGlobalMarket(state: WorldState): void {
  // Önceki mevsimin ithalat/ihracat isteklerinden dünya pazarı dolum oranları
  updateTradeFill(state);
  // 1. Update global market prices from aggregate supply/demand across all 38 nations (wide 0.40x–2.50x band)
  const eraProgress = clamp((state.year - 1790) / 110, 0, 1);
  for (const gid of CHAIN_EVALUATION_ORDER) {
    let supply = 20;
    let demand = 20;
    for (const n of Object.values(state.nations)) {
      supply += n.goodsProduced?.[gid] ?? Math.max(0, n.goodsNet[gid] ?? 0);
      demand += n.goodsConsumed?.[gid] ?? Math.max(0, -(n.goodsNet[gid] ?? 0));
    }
    // Historical era demand drift so prices dynamically shift across the century
    let eraDemandMult = 1;
    if (gid === 'timber') eraDemandMult = 1.22 - eraProgress * 0.48; // cheaper later as steel/coal replace wood
    if (gid === 'coal' || gid === 'iron' || gid === 'steel') eraDemandMult = 0.85 + eraProgress * 0.55;
    if (gid === 'glass') eraDemandMult = 0.9 + eraProgress * 0.45;
    if (gid === 'rubber') eraDemandMult = state.year >= 1840 ? 0.9 + eraProgress * 0.7 : 0.75;
    if (gid === 'oil') eraDemandMult = state.year >= 1859 ? 0.95 + eraProgress * 0.85 : 0.72;
    if (gid === 'electricity') eraDemandMult = state.year >= 1880 ? 1.1 + eraProgress * 0.5 : 0.8;

    const base = BASE_PRICES[gid];
    const ratio = (demand * eraDemandMult) / Math.max(10, supply);
    const target = clamp(base * Math.pow(ratio, 0.95), base * 0.4, base * 2.5);
    const nextPrice = round1((state.marketPrices[gid] ?? base) * 0.58 + target * 0.42);
    state.marketPrices[gid] = nextPrice;

    const hist = state.priceHistory[gid] ?? [];
    hist.push(nextPrice);
    if (hist.length > 12) hist.splice(0, hist.length - 12);
    state.priceHistory[gid] = hist;
  }
}
