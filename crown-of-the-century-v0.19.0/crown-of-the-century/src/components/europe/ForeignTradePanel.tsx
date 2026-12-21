import React from 'react';
import { CHAIN_EVALUATION_ORDER } from '../../core/data/referenceData';
import { GOOD_LABELS, GoodId, WorldState } from '../../core/types';

interface ForeignTradePanelProps {
  state: WorldState;
}

// Pazar sekmesindeki dış ticaret özeti: kapasite, mal bazında ithalat/ihracat ve dünya pazarı dolumu
export const ForeignTradePanel: React.FC<ForeignTradePanelProps> = ({ state }) => {
  const player = state.nations[state.playerNationId];
  const r = player.tradeReport;
  if (!r) return null;

  const rows = (CHAIN_EVALUATION_ORDER as GoodId[])
    .map((g) => ({
      g,
      imp: r.imports[g] ?? 0,
      exp: r.exports[g] ?? 0,
      draw: r.stockDraw[g] ?? 0,
      wantImp: r.wantImports[g] ?? 0,
      wantExp: r.wantExports[g] ?? 0,
      fill: state.tradeFill?.[g],
    }))
    .filter((x) => x.imp > 0 || x.exp > 0 || x.draw > 0 || x.wantImp > 0 || x.wantExp > 0);

  const balance = r.exportIncome - r.importCost;

  return (
    <div className="atlas-panel p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-xs font-bold text-[#8E2B1E]">Dış Ticaret (bu mevsim)</div>
        <div className="text-[11px] tabular-nums text-[#6B573F]">
          İhracat payı <span className="font-mono font-semibold text-[#2E6B3A]">+{r.exportIncome}</span> · İthalat bedeli{' '}
          <span className="font-mono font-semibold text-[#8E2B1E]">-{r.importCost}</span> · Denge{' '}
          <span className={`font-mono font-bold ${balance >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
            {balance >= 0 ? '+' : ''}
            {balance}
          </span>
        </div>
      </div>

      <div className="atlas-well px-3 py-2 text-[11px] text-[#2F2117] space-y-1">
        <div>
          Ticaret kapasitesi: <span className="font-mono font-bold text-[#87590F]">{r.capacity}</span> birim / mal / mevsim
        </div>
        <div className="text-[#6B573F] tabular-nums">
          {r.capacityParts.map((p, i) => `${p.label}${i === 0 ? ` = ${p.value}` : ` ×${p.value.toFixed(2)}`}`).join(' · ')}
        </div>
        {r.embargoesAgainst > 0 && (
          <div className="text-[#8E2B1E]">Size ambargo uygulayan büyük devlet sayısı: {r.embargoesAgainst}</div>
        )}
        <div className="text-[#6B573F]">
          Açık önce depodan (en fazla yarısı), sonra ithalatla kapanır; fazla mal ihraç edilir. Eyalet sayısı, liman, ticaret anlaşması,
          düşük gümrük ve serbest ticaret kapasiteyi artırır; ambargo ve abluka düşürür.
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="text-[11px] text-[#6B573F]">Bu mevsim dış ticaret hareketi yok.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] tabular-nums">
            <thead>
              <tr className="text-[#6B573F] text-left">
                <th className="py-1 pr-2 font-semibold">Mal</th>
                <th className="py-1 pr-2 font-semibold text-right">İhracat</th>
                <th className="py-1 pr-2 font-semibold text-right">İthalat</th>
                <th className="py-1 pr-2 font-semibold text-right">Depodan</th>
                <th className="py-1 font-semibold text-right">Dünya pazarı</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const unmetImp = x.wantImp > 0 && x.imp < x.wantImp - 0.05;
                const unsoldExp = x.wantExp > 0 && x.exp < x.wantExp - 0.05;
                return (
                  <tr key={x.g} className="border-t border-[#CDB78C] text-[#2F2117]">
                    <td className="py-1 pr-2">{GOOD_LABELS[x.g]}</td>
                    <td className="py-1 pr-2 text-right font-mono text-[#2E6B3A]">{x.exp > 0 ? x.exp : '–'}</td>
                    <td className="py-1 pr-2 text-right font-mono text-[#87590F]">{x.imp > 0 ? x.imp : '–'}</td>
                    <td className="py-1 pr-2 text-right font-mono text-[#6B573F]">{x.draw > 0 ? x.draw : '–'}</td>
                    <td className="py-1 text-right text-[10.5px]">
                      {unmetImp ? (
                        <span className="text-[#8E2B1E] font-semibold">Satıcı az (%{Math.round((x.fill?.importFill ?? 1) * 100)})</span>
                      ) : unsoldExp ? (
                        <span className="text-[#87590F]">Alıcı az (%{Math.round((x.fill?.exportFill ?? 1) * 100)})</span>
                      ) : (
                        <span className="text-[#2E6B3A]">Dengeli</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
