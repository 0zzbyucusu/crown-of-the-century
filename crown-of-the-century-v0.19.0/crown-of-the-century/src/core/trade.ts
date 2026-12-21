import { BASE_PRICES, CHAIN_EVALUATION_ORDER } from './data/referenceData';
import { GoodId, Nation, TradeReport, WorldState } from './types';

// Dış ticaret: her ülkenin mal başına mevsimlik bir ticaret kapasitesi vardır.
// Açık önce depodan, sonra ithalatla kapatılır; fazla mal ihraç edilir. Dünya pazarında
// satıcı/alıcı yetmezse (önceki mevsimin dolum oranı) ithalat ve ihracat kısılır.

export const TRADE_LAW_EFFECTS: Record<
  string,
  { capacity: number; exportMargin: number; importCost: number; tariffIncome: number; label: string }
> = {
  free_trade: { capacity: 1.35, exportMargin: 1.1, importCost: 0.9, tariffIncome: 0.85, label: 'Serbest Ticaret' },
  mercantilism: { capacity: 0.9, exportMargin: 1.0, importCost: 1.1, tariffIncome: 1.2, label: 'Merkantilizm' },
  continental_blockade: { capacity: 0.5, exportMargin: 0.8, importCost: 1.25, tariffIncome: 0.8, label: 'Sert Abluka' },
};
const DEFAULT_LAW = { capacity: 1, exportMargin: 1, importCost: 1, tariffIncome: 1, label: '' };

// Devletin dış ticaretten aldığı pay (ihracat değeri üzerinden) ve ithalat için ödediği döviz bedeli
const EXPORT_STATE_SHARE = 0.1;
const IMPORT_STATE_COST = 0.1;
// Depodan bir mevsimde çekilebilecek en yüksek pay
const STOCK_DRAW_SHARE = 0.5;
// Modellenmeyen dünyanın (Amerika iç pazarı, Levant vb.) her malda alıp sattığı sabit miktar
export const REST_OF_WORLD_UNITS = 10;

export function getTradeLawEffects(lawId: string | undefined) {
  return (lawId && TRADE_LAW_EFFECTS[lawId]) || DEFAULT_LAW;
}

// Bu ülkeye ambargo uygulayan büyük devletler (en az 4 eyalet) ve bu ülkenin uyguladığı ambargolar
export function countEmbargoes(state: WorldState, nation: Nation): { against: number; imposed: number } {
  let against = 0;
  let imposed = 0;
  const provCount = (id: string) => Object.values(state.provinces).filter((p) => p.ownerId === id).length;
  for (const [otherId, rel] of Object.entries(nation.relations)) {
    if (!rel.embargo || !state.nations[otherId]) continue;
    imposed += 1;
    if (provCount(otherId) >= 4) against += 1;
  }
  return { against, imposed };
}

export interface TradeInputs {
  portCount: number;
  provinceCount: number;
  tradePartners: number;
  avgMarketAccess: number; // 0-100
  blockadeEffectiveness: number; // 0-1 (abluka yoksa 0)
  isUnlocked: (g: GoodId) => boolean;
}

export function computeForeignTrade(
  state: WorldState,
  nation: Nation,
  netBefore: Record<GoodId, number>,
  inp: TradeInputs
): { report: TradeReport; netAfter: Record<GoodId, number> } {
  const law = getTradeLawEffects(nation.laws.trade_law);
  const emb = countEmbargoes(state, nation);
  const tariff = nation.taxPolicy.tariff;

  const parts: TradeReport['capacityParts'] = [];
  // Kara ticareti eyalet sayısıyla, deniz ticareti limanlarla, anlaşmalar ortak sayısıyla büyür
  const base = Math.round((3 + inp.provinceCount * 0.6 + inp.portCount * 3 + inp.tradePartners * 2) * 10) / 10;
  parts.push({
    label: `Temel 3 + kara ${inp.provinceCount}×0,6 + liman ${inp.portCount}×3 + anlaşma ${inp.tradePartners}×2`,
    value: base,
  });
  const accessMult = 0.6 + (inp.avgMarketAccess / 100) * 0.6;
  parts.push({ label: 'Pazar erişimi', value: accessMult });
  parts.push({ label: law.label ? `Ticaret rejimi (${law.label})` : 'Ticaret rejimi', value: law.capacity });
  const tariffMult = Math.max(0.6, 1.15 - (tariff / 100) * 0.5);
  parts.push({ label: `Gümrük oranı %${tariff}`, value: tariffMult });
  const embargoMult = Math.max(0.4, 1 - 0.08 * emb.against - 0.03 * emb.imposed);
  if (emb.imposed > 0) parts.push({ label: `Ambargolar (${emb.imposed})`, value: embargoMult });
  const blockadeMult = 1 - 0.6 * inp.blockadeEffectiveness;
  if (inp.blockadeEffectiveness > 0) parts.push({ label: 'Deniz ablukası', value: blockadeMult });
  const capacity = Math.round(base * accessMult * law.capacity * tariffMult * embargoMult * blockadeMult * 10) / 10;

  const imports: TradeReport['imports'] = {};
  const exports: TradeReport['exports'] = {};
  const stockDraw: TradeReport['stockDraw'] = {};
  const wantImports: TradeReport['wantImports'] = {};
  const wantExports: TradeReport['wantExports'] = {};
  const netAfter = { ...netBefore };
  let exportIncome = 0;
  let importCost = 0;

  for (const g of CHAIN_EVALUATION_ORDER) {
    if (!inp.isUnlocked(g)) continue;
    const net = netBefore[g] ?? 0;
    const price = state.marketPrices[g] ?? BASE_PRICES[g];
    const fill = state.tradeFill?.[g] ?? { importFill: 1, exportFill: 1 };
    if (net < 0) {
      const draw = Math.min(-net, (nation.goodsStock[g] ?? 0) * STOCK_DRAW_SHARE);
      const rem = -net - draw;
      const want = Math.min(rem, capacity);
      const got = Math.round(want * fill.importFill * 10) / 10;
      if (draw > 0) stockDraw[g] = Math.round(draw * 10) / 10;
      if (want > 0) wantImports[g] = Math.round(want * 10) / 10;
      if (got > 0) imports[g] = got;
      importCost += got * price * IMPORT_STATE_COST * law.importCost;
      netAfter[g] = Math.round((net + draw + got) * 10) / 10;
    } else if (net > 0) {
      const want = Math.min(net, capacity);
      const sold = Math.round(want * fill.exportFill * 10) / 10;
      if (want > 0) wantExports[g] = Math.round(want * 10) / 10;
      if (sold > 0) exports[g] = sold;
      exportIncome += sold * price * EXPORT_STATE_SHARE * law.exportMargin;
      netAfter[g] = Math.round((net - sold) * 10) / 10;
    }
  }

  return {
    report: {
      capacity,
      capacityParts: parts,
      imports,
      exports,
      stockDraw,
      wantImports,
      wantExports,
      exportIncome: Math.round(exportIncome),
      importCost: Math.round(importCost),
      embargoesAgainst: emb.against,
      embargoesImposed: emb.imposed,
      tariffIncomeMult: law.tariffIncome,
    },
    netAfter,
  };
}

// Dünya pazarı dolum oranları: toplam ithalat isteği ile toplam ihracat arzı karşılaştırılır
export function updateTradeFill(state: WorldState): void {
  const fill: NonNullable<WorldState['tradeFill']> = {} as NonNullable<WorldState['tradeFill']>;
  for (const g of CHAIN_EVALUATION_ORDER) {
    let wantImp = 0;
    let wantExp = 0;
    for (const n of Object.values(state.nations)) {
      wantImp += n.tradeReport?.wantImports[g] ?? 0;
      wantExp += n.tradeReport?.wantExports[g] ?? 0;
    }
    fill[g] = {
      importFill: wantImp > 0 ? Math.min(1, (wantExp + REST_OF_WORLD_UNITS) / wantImp) : 1,
      exportFill: wantExp > 0 ? Math.min(1, (wantImp + REST_OF_WORLD_UNITS) / wantExp) : 1,
    };
  }
  state.tradeFill = fill;
}
