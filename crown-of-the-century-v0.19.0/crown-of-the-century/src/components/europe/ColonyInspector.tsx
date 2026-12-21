import React from 'react';
import { Anchor, Compass, Flame, ShieldAlert, Swords, X } from 'lucide-react';
import {
  COLONY_EXPEDITION_COST,
  COLONY_INVEST_COST,
  COLONY_PACIFY_COST,
} from '../../core/data/empireEventsData';
import { getColonyContributionPreview, getNationNavalPower } from '../../core/simulation';
import { ColonyPolicy, GOOD_LABELS, GoodId, WorldState } from '../../core/types';

interface ColonyInspectorProps {
  state: WorldState;
  colonyId: string;
  onClose: () => void;
  onLaunchExpedition: (colonyId: string) => void;
  onInvestColony: (colonyId: string) => void;
  onPacifyColony: (colonyId: string) => void;
  onSetColonyPolicy: (colonyId: string, policy: ColonyPolicy) => void;
  onContestColony: (colonyId: string) => void;
  onResolveCrisis: (colonyId: string, mode: 'concede' | 'war') => void;
}

const POLICY_LABELS: Record<ColonyPolicy, string> = {
  extract: 'Sömürü',
  develop: 'Geliştirme',
  autonomy: 'Özerk',
};

export const ColonyInspector: React.FC<ColonyInspectorProps> = ({
  state,
  colonyId,
  onClose,
  onLaunchExpedition,
  onInvestColony,
  onPacifyColony,
  onSetColonyPolicy,
  onContestColony,
  onResolveCrisis,
}) => {
  const col = state.colonies?.[colonyId];
  if (!col) return null;

  const player = state.nations[state.playerNationId];
  const owner = col.ownerId ? state.nations[col.ownerId] : null;
  const rival = col.rivalOwnerId ? state.nations[col.rivalOwnerId] : null;
  const isMine = col.ownerId === player.id;
  const isRivalMine = col.rivalOwnerId === player.id;
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const navalPower = getNationNavalPower(player);
  const preview = getColonyContributionPreview(col, navalPower);
  const tension = col.crisisTension ?? 0;

  return (
    <aside className="absolute right-2 top-2 bottom-2 z-30 w-[300px] max-w-[46%] bg-[#F0E6CB] border border-[#B89C6E] rounded-2xl shadow-2xl text-[#2F2117] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2.5 bg-[#E2D3AE] border-b-2 border-[#B89C6E] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-display font-bold text-[#8E2B1E] flex items-center gap-1.5 truncate">
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{col.name}</span>
          </div>
          <div className="text-[11px] text-[#6B573F] flex items-center gap-1.5 flex-wrap mt-0.5">
            <span>{col.region}</span>
            <span>·</span>
            {owner ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#2F2117]">
                <span className="inline-block w-2 h-2 border border-[#CDB78C]" style={{ backgroundColor: owner.color }} />
                {owner.shortName}
              </span>
            ) : (
              <span>Sahipsiz Bölge</span>
            )}
            {rival && (
              <>
                <span>·</span>
                <span className="text-[#8E2B1E] font-semibold">Rakip: {rival.shortName}</span>
              </>
            )}
          </div>
        </div>
        <button onClick={onClose} className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer" aria-label="Kapat">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {/* Core Metrics */}
        <div className="grid grid-cols-3 gap-1.5 tabular-nums text-center">
          <div className="atlas-well p-2">
            <div className="text-[10px] text-[#6B573F]">Ticaret</div>
            <div className="font-mono font-bold text-[#87590F]">+{col.tradeValue}</div>
          </div>
          <div className="atlas-well p-2">
            <div className="text-[10px] text-[#6B573F]">Direniş</div>
            <div className="font-mono font-bold text-[#2F2117]">%{col.nativeResistance}</div>
          </div>
          <div className="atlas-well p-2">
            <div className="text-[10px] text-[#6B573F]">Huzursuzluk</div>
            <div className={`font-mono font-bold ${col.unrest >= 60 ? 'text-[#8E2B1E]' : col.unrest >= 30 ? 'text-[#87590F]' : 'text-[#2E6B3A]'}`}>
              %{col.unrest}
            </div>
          </div>
        </div>

        {/* Colonial Race & Tension Progress */}
        <div className="atlas-well p-2.5 space-y-2 tabular-nums">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#6B573F] font-medium">
                {owner ? `${owner.shortName} Hakimiyeti` : 'Keşif Durumu'}
              </span>
              <span className="font-mono font-bold text-[#2F2117]">%{col.progress} · Sv.{col.level}</span>
            </div>
            <div className="h-2 w-full bg-[#E2D3AE] border border-[#B89C6E] overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${col.progress}%`,
                  backgroundColor: owner?.color ?? '#5C442E',
                }}
              />
            </div>
          </div>

          {rival && (
            <>
              <div className="space-y-1 pt-1 border-t border-[#C4AE80]">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#8E2B1E] font-semibold">Rakip: {rival.shortName}</span>
                  <span className="font-mono font-bold text-[#8E2B1E]">%{col.rivalProgress ?? 0}</span>
                </div>
                <div className="h-2 w-full bg-[#E2D3AE] border border-[#B89C6E] overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${col.rivalProgress ?? 0}%`,
                      backgroundColor: rival.color,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#6B573F] flex items-center gap-1">
                    <Flame className="w-3 h-3 text-[#8E2B1E]" />
                    Kriz Gerilimi
                  </span>
                  <span className={`font-mono font-bold ${tension >= 60 ? 'text-[#8E2B1E]' : 'text-[#87590F]'}`}>
                    %{tension}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#E2D3AE] border border-[#B89C6E] overflow-hidden">
                  <div
                    className="h-full bg-[#8E2B1E] transition-all"
                    style={{ width: `${tension}%` }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Resources & Naval Info */}
        <div className="atlas-well p-2.5 space-y-1.5 text-[11px] tabular-nums">
          <div className="flex justify-between gap-2">
            <span className="text-[#6B573F] shrink-0">Kaynaklar</span>
            <span className="font-semibold text-[#2F2117] text-right">
              {Object.entries(col.resources)
                .map(([gid, amt]) => `${GOOD_LABELS[gid as GoodId]} +${amt}`)
                .join(', ')}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#6B573F]">Tahmini Gelir</span>
            <span className="font-mono font-bold text-[#2E6B3A]">+{preview.treasuryEst}A/m</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#6B573F]">Donanma Gücünüz</span>
            <span className="font-mono font-bold text-[#2C5A8E]">{navalPower}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          {!col.ownerId && (
            <button
              onClick={() => onLaunchExpedition(col.id)}
              disabled={player.treasury < COLONY_EXPEDITION_COST || ordersRem < 1}
              className="w-full py-2 px-3 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-45 text-[#2F2117] border border-[#CDB78C] rounded-lg text-xs font-bold cursor-pointer"
            >
              Keşif Seferi Başlat ({COLONY_EXPEDITION_COST}A · 1 Emir)
            </button>
          )}

          {isMine && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onInvestColony(col.id)}
                  disabled={player.treasury < COLONY_INVEST_COST || ordersRem < 1}
                  className="py-2 px-2 bg-[#3E6696] hover:bg-[#CFDBE8] disabled:opacity-45 text-[#2F2117] border border-[#CDB78C] rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Yatırım ({COLONY_INVEST_COST}A)
                </button>
                <button
                  onClick={() => onPacifyColony(col.id)}
                  disabled={player.treasury < COLONY_PACIFY_COST || ordersRem < 1}
                  className="py-2 px-2 bg-[#8E2B1E] hover:bg-[#7A2418] disabled:opacity-45 text-[#2F2117] border border-[#CDB78C] rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Bastır ({COLONY_PACIFY_COST}A)
                </button>
              </div>

              <div className="space-y-1">
                <div className="text-[10.5px] font-semibold text-[#6B573F]">Yönetim Politikası (1 Emir)</div>
                <div className="grid grid-cols-3 gap-1">
                  {(['extract', 'develop', 'autonomy'] as ColonyPolicy[]).map((pol) => (
                    <button
                      key={pol}
                      onClick={() => onSetColonyPolicy(col.id, pol)}
                      disabled={col.policy === pol || ordersRem < 1}
                      className={`py-1.5 text-[11px] font-semibold border rounded-lg cursor-pointer ${
                        col.policy === pol
                          ? 'bg-[#E6D9B8] text-[#2F2117] border-[#CDB78C]'
                          : 'bg-[#E2D3AE] hover:bg-[#E2D3AE] text-[#2F2117] border-[#A88A5C]'
                      }`}
                    >
                      {POLICY_LABELS[pol]}
                    </button>
                  ))}
                </div>
              </div>

              {rival && (
                <button
                  onClick={() => onContestColony(col.id)}
                  disabled={player.treasury < COLONY_INVEST_COST || ordersRem < 1 || navalPower < 15}
                  className="w-full py-2 px-3 bg-[#4F7A3E] hover:bg-[#CFE8DA] disabled:opacity-45 text-[#2F2117] border border-[#CDB78C] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Anchor className="w-3.5 h-3.5" />
                  <span>Donanma Eskortu ile İt ({COLONY_INVEST_COST}A · 1 Emir)</span>
                </button>
              )}
            </>
          )}

          {col.ownerId && !isMine && (
            <div className="space-y-2">
              {(!col.rivalOwnerId || isRivalMine) && (
                <button
                  onClick={() => onContestColony(col.id)}
                  disabled={player.treasury < COLONY_EXPEDITION_COST || ordersRem < 1 || navalPower < 25}
                  className="w-full py-2 px-3 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-45 text-[#2F2117] border border-[#CDB78C] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Anchor className="w-3.5 h-3.5" />
                  <span>
                    {isRivalMine ? 'Rakip Seferi Güçlendir' : 'Hak İddia Et / Rakip Çık'} ({COLONY_EXPEDITION_COST}A · 1 Emir)
                  </span>
                </button>
              )}
              {navalPower < 25 && (
                <p className="text-[10.5px] text-[#8E2B1E]">
                  Denizaşırı sömürge yarışına girmek için Ordu/Donanma sekmesinden en az 25 donanma gücü kurun.
                </p>
              )}
            </div>
          )}

          {(isMine || isRivalMine) && rival && tension >= 55 && (
            <div className="atlas-well p-2.5 space-y-2 border border-[#A6402F]">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#8E2B1E]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Sömürge Krizini Çözümle</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onResolveCrisis(col.id, 'concede')}
                  className="py-1.5 px-2 bg-[#E2D3AE] hover:bg-[#E2D3AE] text-[#2F2117] border border-[#B89C6E] rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Taviz (+140A)
                </button>
                <button
                  onClick={() => onResolveCrisis(col.id, 'war')}
                  className="py-1.5 px-2 bg-[#8E2B1E] hover:bg-[#7A2418] text-[#2F2117] border border-[#CDB78C] rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Swords className="w-3 h-3" />
                  <span>Savaş Aç</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
