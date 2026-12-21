import React from 'react';
import {
  canAnnexVassal,
  getIntegration,
  getOverextensionOrdersMod,
  getOverextensionStabilityDrift,
  getVassals,
  VASSAL_ANNEX_GOLD,
  VASSAL_ANNEX_MIN_SEASONS,
} from '../../core/annexation';
import { getNationProvinces } from '../../core/simulation';
import { WorldState } from '../../core/types';

// Devletin toprakları: bütünleşmemiş eyaletler, isyanlar, aşırı genişleme ve uydu devletler
export const TerritoryPanel: React.FC<{ state: WorldState; onAnnexVassal?: (vassalId: string) => void }> = ({ state, onAnnexVassal }) => {
  const player = state.nations[state.playerNationId];
  if (!player) return null;
  const provs = getNationProvinces(state, player.id);
  const loose = provs.filter((p) => getIntegration(p) < 100 || p.revolt).sort((a, b) => getIntegration(a) - getIntegration(b));
  const vassals = getVassals(state, player.id);
  const overlord = player.overlordId ? state.nations[player.overlordId] : null;
  const oe = player.overextension ?? 0;
  const drift = getOverextensionStabilityDrift(player);
  const ordMod = getOverextensionOrdersMod(player);
  if (loose.length === 0 && vassals.length === 0 && !overlord) return null;

  return (
    <div className="atlas-panel rounded-lg p-3 space-y-2 text-[12px] text-[#2F2117]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-display font-bold text-[#8E2B1E]">Topraklar ve Uydular</div>
        {loose.length > 0 && (
          <div
            className="tabular-nums"
            data-tip={`Aşırı genişleme: nüfusun ne kadarının henüz bütünleşmemiş topraklarda yaşadığı.\n%15 üstünde istikrar her mevsim düşer; %25 üstünde 1, %45 üstünde 2 emir kaybedilir.`}
          >
            Aşırı genişleme <b className={oe > 15 ? 'text-[#8E2B1E]' : ''}>%{oe.toFixed(1).replace('.', ',')}</b>
            {drift < 0 && <span className="ml-2 text-[#8E2B1E]">istikrar {drift.toFixed(2).replace('.', ',')}/mevsim</span>}
            {ordMod < 0 && <span className="ml-2 text-[#8E2B1E]">emir {ordMod}</span>}
          </div>
        )}
      </div>

      {overlord && (
        <div className="atlas-well px-2.5 py-1.5">
          {player.shortName}, <b>{overlord.shortName}</b> devletinin uydusu: vergi gelirinin %15'i haraç olarak gider, kendi başınıza savaş açamazsınız.
        </div>
      )}

      {loose.length > 0 && (
        <div className="space-y-1">
          {loose.slice(0, 8).map((p) => {
            const integ = getIntegration(p);
            return (
              <div key={p.id} className="flex items-center gap-2">
                <span className="w-40 truncate">{p.name}</span>
                <div className="flex-1 h-1.5 rounded-full bg-[#E2D3AE] overflow-hidden">
                  <div className="h-full bg-[#2C5A8E]" style={{ width: `${integ}%` }} />
                </div>
                <span className="w-24 text-right tabular-nums text-[11px]">
                  %{Math.round(integ)}
                  {p.revolt ? <b className="ml-1 text-[#8E2B1E]">İSYAN</b> : p.unrest >= 65 ? <span className="ml-1 text-[#8E2B1E]">gergin</span> : null}
                </span>
              </div>
            );
          })}
          {loose.length > 8 && <div className="text-[11px] text-[#6B573F]">+{loose.length - 8} eyalet daha</div>}
        </div>
      )}

      {vassals.length > 0 && (
        <div className="space-y-1">
          <div className="font-semibold text-[#8E2B1E]">Uydu devletler</div>
          {vassals.map((v) => {
            const chk = canAnnexVassal(state, v.id);
            const years = Math.floor((state.turn - (v.vassalSinceTurn ?? state.turn)) / 4);
            return (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 atlas-well px-2.5 py-1.5">
                <span>
                  <b>{v.shortName}</b> · {years} yıldır · ilişki {Math.round(v.relations[player.id]?.score ?? 0)}
                </span>
                {onAnnexVassal && (
                  <button
                    className="rounded-md border border-[#B89C6E] bg-[#F0E6CB] px-2 py-1 font-semibold hover:bg-[#E2D3AE] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                    disabled={!chk.ok}
                    onClick={() => onAnnexVassal(v.id)}
                    data-tip={`Barışçıl ilhak: uydunun bütün eyaletleri size katılır, bütünleşme %50'den başlar.\nKoşullar: en az ${VASSAL_ANNEX_MIN_SEASONS / 4} yıllık uydu ilişkisi, ilişki en az +30. Bedeli 2 emir ve ${VASSAL_ANNEX_GOLD}A.${chk.ok ? '' : `\nŞu an: ${chk.reason}`}`}
                  >
                    İlhak et
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
