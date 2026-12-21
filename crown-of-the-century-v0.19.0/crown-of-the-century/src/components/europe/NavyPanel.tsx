import React, { useMemo, useState } from 'react';
import { getProvinceZones, SEA_ZONE_BY_ID } from '../../core/data/seaZones';
import {
  computeBlockade,
  getMerchantCap,
  getMerchantIncome,
  getNationSquadrons,
  getShipBuildSeasons,
  getShipLabel,
  getShipPrice,
  getSquadronPower,
  getTransportCapacity,
  isShipUnlocked,
  MERCHANT_UPKEEP,
  SHIP_CLASSES,
  squadronShipCount,
} from '../../core/naval';
import { getNationProvinces, isAtWar, SHIP_COSTS } from '../../core/simulation';
import { ShipClass, WorldState } from '../../core/types';

type BuildKind = ShipClass | 'merchant';

interface Props {
  state: WorldState;
  onBuildShip: (cls: BuildKind, provinceId: string, count: number) => void;
  onShowSquadron?: (squadronId: string) => void;
}

const KIND_INFO: Record<BuildKind, string> = {
  frigate: 'Yelkenli savaş gemisi. Ucuz ama buharlı kuşaklar karşısında zayıf.',
  steam_frigate: 'Buharlı pervaneli savaş gemisi: rüzgârdan bağımsız, filosu mevsimde 2 bölge yol alır.',
  ironclad: 'Zırhlı: ahşap filoları aşar. Kömür ve çelik tüketir.',
  dreadnought: 'Çelik taretli zırhlı: yüzyıl sonunun en güçlü gemisi.',
  transport: 'Asker taşır, savaş gücü yoktur. Düşman filosuna yakalanırsa batar.',
  merchant: 'Haritada görünmez; dış ticaret gelirine katkı yapar. Abluka bu geliri keser.',
};

const btn = 'rounded-md border border-[#B89C6E] bg-[#F0E6CB] px-2 py-1 text-[11px] font-semibold hover:bg-[#E2D3AE] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed';

// Donanma ekranı: filolar, tersane, ticaret filosu ve abluka durumu
export const NavyPanel: React.FC<Props> = ({ state, onBuildShip, onShowSquadron }) => {
  const player = state.nations[state.playerNationId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const ports = useMemo(
    () =>
      getNationProvinces(state, player.id).filter(
        (p) => p.hasPort && getProvinceZones(p.id).length > 0 && (p.controllerId ?? p.ownerId) === player.id
      ),
    [state, player.id]
  );
  const [kind, setKind] = useState<BuildKind>('frigate');
  const [portId, setPortId] = useState<string>(() => ports[0]?.id ?? '');
  const [count, setCount] = useState(1);
  const port = state.provinces[portId] ?? ports[0];
  const squadrons = getNationSquadrons(state, player.id);
  const queue = player.shipQueue ?? [];
  const price = getShipPrice(player, kind) * count;
  const unlocked = isShipUnlocked(player, kind);
  const seasons = port ? getShipBuildSeasons(state, port.id, kind) : 0;
  const merchantCap = getMerchantCap(state, player.id);
  const merchants = player.merchantShips ?? 0;
  const incoming = computeBlockade(state, player.id);
  const enemies = Object.values(state.nations).filter((n) => n.id !== player.id && isAtWar(state, player.id, n.id));

  return (
    <div className="space-y-4">
      <div className="atlas-panel p-4 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-[#8E2B1E]">Filolar</h2>
          <span className="text-[11px] text-[#6B573F]">Filolar deniz bölgelerinde durur. Haritada filoya dokunup yolculuk, çıkarma, bölme ve yenileme emri verin.</span>
        </div>
        {squadrons.length === 0 && <div className="text-xs text-[#6B573F]">Filonuz yok. Tersaneden gemi sipariş edin.</div>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {squadrons.map((sq) => (
            <div key={sq.id} className="atlas-well p-2.5 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{sq.name}</span>
                {onShowSquadron && (
                  <button className={btn} onClick={() => onShowSquadron(sq.id)}>Haritada</button>
                )}
              </div>
              <div className="text-[11px] text-[#6B573F]">
                {SEA_ZONE_BY_ID[sq.zoneId]?.name}
                {sq.march ? ` → ${SEA_ZONE_BY_ID[sq.march.targetZoneId]?.name}` : ''}
                {sq.frontId ? ' · muharebede' : ''}
                {sq.refit ? ' · tersanede yenileniyor' : ''}
                {sq.cargo ? ` · ${sq.cargo.name} taşıyor` : ''}
              </div>
              <div className="text-[11px] tabular-nums">
                {SHIP_CLASSES.filter((c) => sq.ships[c] > 0).map((c) => `${sq.ships[c]} ${getShipLabel(c)}`).join(' · ') || 'gemi yok'}
              </div>
              <div className="text-[11px] tabular-nums text-[#6B573F]">
                Güç {getSquadronPower(state, sq)} · moral %{Math.round(sq.morale)} · {squadronShipCount(sq)} gemi
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="atlas-panel p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#8E2B1E]">Tersane</h2>
        {ports.length === 0 ? (
          <div className="text-xs text-[#6B573F]">Gemi yapmak için elinizde bir liman eyaleti olmalı.</div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {(['frigate', 'steam_frigate', 'ironclad', 'dreadnought', 'transport', 'merchant'] as BuildKind[]).map((k) => {
                const ok = isShipUnlocked(player, k);
                const req = k !== 'merchant' ? SHIP_COSTS[k].reqTech : undefined;
                return (
                  <button
                    key={k}
                    onClick={() => setKind(k)}
                    data-tip={`${KIND_INFO[k]}${!ok && req ? `\nGerekli teknoloji: ${req}` : ''}`}
                    className={`rounded-lg border px-2 py-1.5 text-left text-[11px] cursor-pointer ${kind === k ? 'bg-[#B8862F] border-[#87590F]' : 'bg-[#F0E6CB] border-[#B89C6E] hover:bg-[#E2D3AE]'} ${ok ? '' : 'opacity-55'}`}
                  >
                    <div className="font-semibold">{getShipLabel(k)}</div>
                    <div className="tabular-nums text-[10px] text-[#4A3A2A]">
                      {getShipPrice(player, k)}A
                      {k === 'merchant' ? ` · gelir +${(1.2).toFixed(1).replace('.', ',')}` : k === 'transport' ? ` · ${getTransportCapacity(player)} kişi` : ` · güç ${SHIP_COSTS[k].power}`}
                      {!ok ? ' · kilitli' : ''}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <label className="flex items-center gap-1">
                Tersane
                <select
                  value={port?.id ?? ''}
                  onChange={(e) => setPortId(e.target.value)}
                  className="rounded border border-[#B89C6E] bg-[#F0E6CB] px-1 py-0.5"
                >
                  {ports.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({getProvinceZones(p.id).map((z) => SEA_ZONE_BY_ID[z]?.name).join(', ')})
                    </option>
                  ))}
                </select>
              </label>
              <span className="flex items-center gap-1">
                Adet
                {[1, 5, 10].map((c) => (
                  <button key={c} className={`${btn} ${count === c ? 'bg-[#E2D3AE]' : ''}`} onClick={() => setCount(c)}>{c}</button>
                ))}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#6B573F]">
                {count} {getShipLabel(kind)} · {price}A · {seasons} mevsimde denize iner
                {kind === 'merchant' ? ` · ticaret filosu ${merchants}/${merchantCap}` : ''}
              </span>
              <button
                className={`${btn} bg-[#E6D9B8]`}
                disabled={!unlocked || !port || player.treasury < price || ordersRem < 1}
                onClick={() => port && onBuildShip(kind, port.id, count)}
              >
                Sipariş ver (1 emir)
              </button>
            </div>
            {queue.length > 0 && (
              <div className="atlas-well p-2 text-[11px] space-y-0.5">
                <div className="font-semibold text-[#8E2B1E]">Yapımı süren</div>
                {Object.entries(
                  queue.reduce<Record<string, number>>((m, o) => {
                    const key = `${o.cls}|${o.provinceId}|${o.readyTurn}`;
                    m[key] = (m[key] ?? 0) + 1;
                    return m;
                  }, {})
                ).map(([key, n]) => {
                  const [cls, pid, ready] = key.split('|');
                  return (
                    <div key={key}>
                      {n} {getShipLabel(cls as BuildKind)} · {state.provinces[pid]?.name} · {Math.max(0, Number(ready) - state.turn)} mevsim
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <div className="atlas-panel p-4 space-y-2 text-xs">
        <h2 className="text-sm font-bold text-[#8E2B1E]">Ticaret Filosu ve Abluka</h2>
        <div
          data-tip={`Ticaret gemileri haritada görünmez; ihracat gelirine katkı yapar. Liman başına en çok 4 gemi.\nBuharlı gemiler ve Süveyş Kanalı (1869) verimi artırır. Gemi başına bakım ${MERCHANT_UPKEEP.toString().replace('.', ',')}A.\nDüşman ablukası bu geliri de keser.`}
        >
          {merchants} ticaret gemisi (sınır {merchantCap}) · mevsimlik gelir +{getMerchantIncome(state, player).toFixed(1).replace('.', ',')}A
        </div>
        <div className={incoming.active ? 'text-[#8E2B1E] font-semibold' : 'text-[#6B573F]'}>
          {incoming.active
            ? `Limanlarımız ablukada: %${Math.round(incoming.effectiveness * 100)} (${incoming.blockaderIds.map((id) => state.nations[id]?.shortName).join(', ')})`
            : 'Limanlarımız açık.'}
        </div>
        {enemies.length > 0 && (
          <div className="space-y-0.5">
            {enemies.map((e) => {
              const b = computeBlockade(state, e.id);
              return (
                <div key={e.id} className="flex justify-between">
                  <span>{e.shortName}</span>
                  <span className="tabular-nums">{b.active ? `ablukada %${Math.round(b.effectiveness * 100)}` : 'abluka yok'}</span>
                </div>
              );
            })}
          </div>
        )}
        <div className="text-[11px] text-[#6B573F]">
          Abluka kurmak için savaş filonuzu, savaştığınız devletin limanlarının açıldığı deniz bölgesine gönderin. Orada karşı filo yoksa liman kapanır:
          ticareti kesilir, kıyı kuşatmalarında şehrin erzağı daha çabuk biter.
        </div>
      </div>
    </div>
  );
};
