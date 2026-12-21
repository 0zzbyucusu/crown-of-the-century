import React, { useState } from 'react';
import { X } from 'lucide-react';
import { getZoneCoastProvinces, SEA_ZONE_BY_ID, SEA_ZONES } from '../../core/data/seaZones';
import {
  estimateSeaSeasons,
  findSeaPath,
  getRefitInfo,
  getShipLabel,
  getSquadronCapacity,
  getSquadronPower,
  getSquadrons,
  getTransportCapacity,
  SHIP_CLASSES,
  squadronShipCount,
  warshipCount,
} from '../../core/naval';
import { getIntelLevel, getIntelTier } from '../../core/intel';
import { isAtWar } from '../../core/simulation';
import { ShipClass, WorldState } from '../../core/types';

interface Props {
  state: WorldState;
  squadronId: string;
  onClose: () => void;
  onMove: (squadronId: string, zoneId: string) => void;
  onCancelMove: (squadronId: string) => void;
  onRefit: (squadronId: string) => void;
  onSplit: (squadronId: string, take: Partial<Record<ShipClass, number>>) => void;
  onMerge: (targetId: string, sourceId: string) => void;
  onLand: (squadronId: string, provinceId: string) => void;
}

const btn = 'rounded-md border border-[#B89C6E] bg-[#F0E6CB] px-2 py-1 text-[11px] font-semibold hover:bg-[#E2D3AE] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed';

// Filo paneli: gemiler, moral, yük, yolculuk ve emirler
export const SquadronInspector: React.FC<Props> = ({ state, squadronId, onClose, onMove, onCancelMove, onRefit, onSplit, onMerge, onLand }) => {
  const [tab, setTab] = useState<'move' | 'manage'>('move');
  const sq = state.squadrons?.[squadronId];
  if (!sq) return null;
  const owner = state.nations[sq.ownerId];
  const player = state.nations[state.playerNationId];
  const isMine = sq.ownerId === state.playerNationId;
  const tier = isMine ? 'full' : getIntelTier(getIntelLevel(state, sq.ownerId));
  const zone = SEA_ZONE_BY_ID[sq.zoneId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const front = (state.navalFronts ?? []).find((f) => f.id === sq.frontId);
  const others = getSquadrons(state).filter((o) => o.id !== sq.id && o.zoneId === sq.zoneId);
  const mergeable = others.filter((o) => o.ownerId === sq.ownerId);
  const refit = isMine ? getRefitInfo(state, sq) : null;
  const shown = (n: number) => (tier === 'full' ? `${n}` : tier === 'estimate' ? `~${Math.max(1, Math.round(n / 5) * 5)}` : '?');

  const coast = getZoneCoastProvinces(sq.zoneId)
    .map((id) => state.provinces[id])
    .filter(Boolean)
    .filter((p) => {
      const holder = p.controllerId ?? p.ownerId;
      return holder === sq.ownerId || isAtWar(state, sq.ownerId, holder) || !!state.nations[sq.ownerId]?.relations[holder]?.alliance || !!state.nations[sq.ownerId]?.relations[holder]?.militaryAccess;
    });

  return (
    <aside className="absolute right-2 top-2 bottom-2 z-30 w-[300px] max-w-[46%] bg-[#F0E6CB] border border-[#B89C6E] rounded-2xl shadow-2xl text-[#2F2117] flex flex-col overflow-hidden">
      <div className="px-3 py-2.5 bg-[#E2D3AE] border-b-2 border-[#B89C6E] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-display font-bold text-[#8E2B1E] truncate">{sq.name}</div>
          <div className="text-[11px] text-[#6B573F] flex items-center gap-1.5 flex-wrap">
            <span className="inline-block w-2 h-2 border border-[#CDB78C] rounded-md" style={{ backgroundColor: owner?.color }} />
            <span className="font-medium text-[#2F2117]">{owner?.shortName}</span>
            <span>· {zone?.name}</span>
          </div>
        </div>
        <button onClick={onClose} className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer" aria-label="Kapat">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        <div className="atlas-well p-2.5 space-y-1">
          {SHIP_CLASSES.filter((c) => sq.ships[c] > 0).map((c) => (
            <div key={c} className="flex justify-between">
              <span>{getShipLabel(c)}</span>
              <span className="font-mono tabular-nums">{shown(sq.ships[c])}</span>
            </div>
          ))}
          {squadronShipCount(sq) === 0 && <div className="text-[#6B573F]">Filoda gemi kalmadı.</div>}
          {isMine && (
            <div
              className="flex justify-between border-t border-[#CDB78C] pt-1 text-[11px]"
              data-tip={`Savaş gücü: gemi kuşakları, donanma teknolojileri ve moral.\nNakliye başına ${getTransportCapacity(owner)} asker taşınır.`}
            >
              <span>Güç {getSquadronPower(state, sq)} · moral %{Math.round(sq.morale)}</span>
              <span>Taşıma {getSquadronCapacity(state, sq).toLocaleString('tr-TR')} kişi</span>
            </div>
          )}
        </div>

        {sq.refit && (
          <div className="atlas-well p-2 text-[11px]">
            Tersanede {sq.refit.count} gemi {getShipLabel(sq.refit.toClass)} olarak yenileniyor; {Math.max(0, sq.refit.readyTurn - state.turn)} mevsim kaldı.
          </div>
        )}
        {sq.cargo && (
          <div className="atlas-well p-2 text-[11px]">
            Taşınan ordu: <b>{sq.cargo.name}</b> ({sq.cargo.regiments.reduce((s, r) => s + r.manpower, 0).toLocaleString('tr-TR')} kişi)
            {sq.landingTargetId ? ` · çıkarma hedefi ${state.provinces[sq.landingTargetId]?.name}` : ' · çıkarma yeri seçilmedi'}
          </div>
        )}
        {front && (
          <div className="rounded-md border border-[#8E2B1E] bg-[#F3D9CF] px-2 py-1.5 text-[11px] text-[#5A1A12]">
            Deniz muharebesinde ({front.seasons} mevsim). Taktiği Cepheler ekranından seçin.
          </div>
        )}
        {sq.march && (
          <div className="atlas-well p-2 text-[11px] flex items-center justify-between gap-2">
            <span>
              Yolda: {SEA_ZONE_BY_ID[sq.march.targetZoneId]?.name} · ~{estimateSeaSeasons(state, sq, sq.march.path)} mevsim
            </span>
            {isMine && <button className={btn} onClick={() => onCancelMove(sq.id)}>Dur</button>}
          </div>
        )}

        {!isMine && (
          <div className="text-[11px] text-[#6B573F]">
            {isAtWar(state, player.id, sq.ownerId) ? 'Düşman filosu. Bu bölgeye filo gönderirseniz muharebe başlar.' : 'Yabancı filo.'}
          </div>
        )}

        {isMine && !front && (
          <>
            <div className="flex gap-1">
              <button className={`${btn} flex-1 ${tab === 'move' ? 'bg-[#E2D3AE]' : ''}`} onClick={() => setTab('move')}>Yolculuk ve çıkarma</button>
              <button className={`${btn} flex-1 ${tab === 'manage' ? 'bg-[#E2D3AE]' : ''}`} onClick={() => setTab('manage')}>Filo yönetimi</button>
            </div>

            {tab === 'move' && (
              <div className="space-y-2">
                {sq.cargo && coast.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-semibold text-[#8E2B1E]">Orduyu karaya çıkar (1 emir)</div>
                    {coast.map((p) => {
                      const hostile = isAtWar(state, sq.ownerId, p.controllerId ?? p.ownerId);
                      return (
                        <button key={p.id} className={`${btn} w-full text-left flex justify-between`} disabled={ordersRem < 1} onClick={() => onLand(sq.id, p.id)}>
                          <span>{p.name}</span>
                          <span className={hostile ? 'text-[#8E2B1E]' : 'text-[#2E6B3A]'}>{hostile ? 'çıkarma: cephe açılır' : 'güvenli iniş'}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="font-semibold text-[#8E2B1E]">Başka bölgeye gönder (1 emir)</div>
                <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                  {SEA_ZONES.filter((z) => z.id !== sq.zoneId)
                    .map((z) => ({ z, path: findSeaPath(state, sq.ownerId, sq.zoneId, z.id) }))
                    .filter((x) => !!x.path && !sq.refit)
                    .sort((a, b) => a.path!.length - b.path!.length)
                    .map(({ z, path }) => {
                      const enemies = getSquadrons(state).filter((o) => o.zoneId === z.id && isAtWar(state, sq.ownerId, o.ownerId) && warshipCount(o.ships) > 0);
                      return (
                        <button key={z.id} className={`${btn} w-full text-left flex justify-between`} disabled={ordersRem < 1} onClick={() => onMove(sq.id, z.id)}>
                          <span>{z.name}</span>
                          <span className="text-[#6B573F]">
                            ~{estimateSeaSeasons(state, sq, path!)} mevsim
                            {enemies.length > 0 ? <b className="ml-1 text-[#8E2B1E]">düşman</b> : null}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {tab === 'manage' && (
              <div className="space-y-2">
                {refit && (
                  <button
                    className={`${btn} w-full text-left`}
                    disabled={!refit.canRefit || ordersRem < 1}
                    onClick={() => onRefit(sq.id)}
                    data-tip={`Eski kuşak gemiler yeni kuşağa (${getShipLabel(refit.toClass)}) yenilenir: yeni gemi fiyatının yarısı, 2 mevsim. Bu sürede o gemiler filoda savaşmaz.`}
                  >
                    Tersanede yenile: {refit.count} gemi → {getShipLabel(refit.toClass)} · {refit.cost}A, 1 emir
                    {!refit.canRefit && refit.reason ? <span className="block text-[10px] font-normal text-[#6B573F]">{refit.reason}</span> : null}
                  </button>
                )}
                <div className="space-y-1">
                  <div className="font-semibold text-[#8E2B1E]">Filoyu böl (emirsiz)</div>
                  <div className="flex gap-1 flex-wrap">
                    <button
                      className={btn}
                      disabled={warshipCount(sq.ships) < 2 || !!sq.march}
                      onClick={() => {
                        const take: Partial<Record<ShipClass, number>> = {};
                        for (const c of SHIP_CLASSES) if (c !== 'transport') take[c] = Math.floor(sq.ships[c] / 2);
                        onSplit(sq.id, take);
                      }}
                    >
                      Savaş gemilerinin yarısı
                    </button>
                    <button
                      className={btn}
                      disabled={sq.ships.transport === 0 || warshipCount(sq.ships) === 0 || !!sq.march || !!sq.cargo}
                      onClick={() => onSplit(sq.id, { transport: sq.ships.transport })}
                    >
                      Nakliyeleri ayır
                    </button>
                  </div>
                </div>
                {mergeable.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-semibold text-[#8E2B1E]">Birleştir (emirsiz)</div>
                    {mergeable.map((o) => (
                      <button key={o.id} className={`${btn} w-full text-left`} onClick={() => onMerge(sq.id, o.id)}>
                        {o.name} bu filoya katılsın ({squadronShipCount(o)} gemi)
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {others.filter((o) => o.ownerId !== sq.ownerId).length > 0 && (
          <div className="text-[11px] text-[#6B573F]">
            Bu bölgede ayrıca: {others.filter((o) => o.ownerId !== sq.ownerId).map((o) => `${state.nations[o.ownerId]?.shortName} (${o.name})`).join(', ')}
          </div>
        )}
      </div>
    </aside>
  );
};
