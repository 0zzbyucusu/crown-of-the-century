import React from 'react';
import { BATTLE_FORMATIONS } from '../../core/tacticalBattle';
import {
  armyMen,
  computeReach,
  estimateSeasons,
  getAvailableTactics,
  getFronts,
  getMarchEta,
  getPlayerSide,
  getRuralKazaCount,
  getTacticLabel,
  SIEGE_TACTIC_META,
} from '../../core/fronts';
import { BattleFormationId, Front, FrontTacticId, NavalFront, NavalTacticId, SiegeDefenseTacticId, SiegeTacticId, Squadron, StrategicArmy, WorldState } from '../../core/types';
import { getNavalFronts, getNavalPlayerSide, getSquadronPower, NAVAL_TACTIC_META, NAVAL_TACTICS, warshipCount } from '../../core/naval';
import { SEA_ZONE_BY_ID } from '../../core/data/seaZones';
import { WarOverview } from './WarOverview';

interface FrontsLayerProps {
  state: WorldState;
  onSetTactic: (frontId: string, tactic: FrontTacticId) => void;
  onRetreat: (frontId: string) => void;
  onSendArmy: (armyId: string, provinceId: string) => void;
  onCancelMarch: (armyId: string) => void;
  onShowProvince: (provinceId: string) => void;
  onSetNavalTactic?: (frontId: string, tactic: NavalTacticId) => void;
  onShowSquadron?: (squadronId: string) => void;
  onOpenDiplomacy?: (nationId: string) => void;
  onMobilize?: () => void;
}

const SEASON_TR: Record<string, string> = { kis: 'Kış', ilkbahar: 'İlkbahar', yaz: 'Yaz', sonbahar: 'Sonbahar' };
const TERRAIN_TR: Record<string, string> = {
  plains: 'Ova',
  farmland: 'Tarım arazisi',
  forest: 'Orman',
  hills: 'Tepelik',
  mountain: 'Dağlık',
  coastal: 'Kıyı',
  urban: 'Şehir',
};
const fmt = (v: number) => Math.round(v).toLocaleString('tr-TR');

function tacticSummary(t: FrontTacticId): string {
  if (t in BATTLE_FORMATIONS) return BATTLE_FORMATIONS[t as BattleFormationId].summary;
  return SIEGE_TACTIC_META[t as SiegeTacticId | SiegeDefenseTacticId].summary;
}

const Bar: React.FC<{ value: number; max?: number; color: string; tip?: string }> = ({ value, max = 100, color, tip }) => (
  <div className="h-1.5 bg-[#E2D3AE] rounded overflow-hidden" data-tip={tip}>
    <div className="h-full" style={{ width: `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%`, backgroundColor: color }} />
  </div>
);

export const FrontsLayer: React.FC<FrontsLayerProps> = ({ state, onSetTactic, onRetreat, onSendArmy, onCancelMarch, onShowProvince, onSetNavalTactic, onShowSquadron, onOpenDiplomacy, onMobilize }) => {
  const pid = state.playerNationId;
  const player = state.nations[pid];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const fronts = getFronts(state);
  const mine = fronts.filter((f) => getPlayerSide(state, f) !== null);
  const myArmies = Object.values(state.armies).filter((a) => a.ownerId === pid && a.regiments.length > 0);
  const freeArmies = myArmies.filter((a) => !a.frontId);
  const marching = myArmies.filter((a) => a.march && !a.frontId);

  const armyRow = (a: StrategicArmy) => {
    const owner = state.nations[a.ownerId];
    return (
      <div key={a.id} className="flex justify-between gap-2 text-[11px]">
        <span className="truncate">
          <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ backgroundColor: owner?.color }} />
          {a.name}
        </span>
        <span className="font-mono tabular-nums shrink-0">{fmt(armyMen(a))}</span>
      </div>
    );
  };

  const myNaval = getNavalFronts(state).filter((f) => getNavalPlayerSide(state, f) !== null);

  const renderNavalFront = (f: NavalFront) => {
    const side = getNavalPlayerSide(state, f)!;
    const sideSqs = (s: 'attacker' | 'defender') =>
      (s === 'attacker' ? f.attackerSquadronIds : f.defenderSquadronIds).map((id) => state.squadrons?.[id]).filter((q): q is Squadron => !!q && q.frontId === f.id);
    const A = sideSqs('attacker');
    const D = sideSqs('defender');
    const tot = (sqs: Squadron[]) => ({
      war: sqs.reduce((s, q) => s + warshipCount(q.ships), 0),
      tr: sqs.reduce((s, q) => s + q.ships.transport, 0),
      pow: sqs.reduce((s, q) => s + getSquadronPower(state, q), 0),
      mor: sqs.length ? Math.round(sqs.reduce((s, q) => s + q.morale, 0) / sqs.length) : 0,
    });
    const ta = tot(A);
    const td = tot(D);
    const chosen = side === 'attacker' ? f.attackerTactic : f.defenderTactic;
    const paid = f.tacticPaidTurn?.[pid] === state.turn;
    const rep = f.reports[0];
    const box = (label: string, nid: string, t: ReturnType<typeof tot>, sqs: Squadron[]) => (
      <div className="atlas-well p-2 space-y-1">
        <div className="text-[11px] font-semibold">
          <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ backgroundColor: state.nations[nid]?.color }} />
          {label}: {state.nations[nid]?.shortName}
        </div>
        <div className="text-[11px] tabular-nums">{t.war} savaş gemisi · {t.tr} nakliye · güç {t.pow}</div>
        <Bar value={t.mor} color="#2C5A8E" tip={`Filo morali %${t.mor}. %22'nin altına düşen taraf çekilir.`} />
        <div className="flex flex-wrap gap-1">
          {sqs.filter((q) => q.ownerId === pid).map((q) => (
            <button key={q.id} onClick={() => onShowSquadron?.(q.id)} className="text-[10.5px] underline text-[#2C5A8E] cursor-pointer">{q.name}</button>
          ))}
        </div>
      </div>
    );
    return (
      <div key={f.id} className="atlas-panel p-3 space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="font-display font-bold text-[#8E2B1E]">{SEA_ZONE_BY_ID[f.zoneId]?.name ?? f.zoneId}</div>
          <div className="text-[11px] text-[#6B573F]">{f.seasons} mevsimdir</div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {box('Saldıran', f.attackerId, ta, A)}
          {box('Savunan', f.defenderId, td, D)}
        </div>
        <div className="space-y-1">
          <div className="text-[11px] text-[#6B573F]">
            {chosen ? `Seçildi: ${NAVAL_TACTIC_META[chosen].label}${paid ? ' · değiştirmek ücretsiz' : ''}` : 'Seçilmedi: amiral -%10 güçle kendi seçecek · seçmek 1 emir'}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {NAVAL_TACTICS.map((t) => (
              <button
                key={t}
                data-tip={NAVAL_TACTIC_META[t].summary}
                disabled={!onSetNavalTactic || (!paid && ordersRem < 1)}
                onClick={() => onSetNavalTactic?.(f.id, t)}
                className={`px-1.5 py-1.5 text-[11px] font-semibold rounded border cursor-pointer disabled:opacity-50 ${chosen === t ? 'bg-[#B8862F] border-[#87590F] text-[#2F2117]' : 'bg-[#F0E6CB] border-[#B89C6E] hover:bg-[#E2D3AE]'}`}
              >
                {NAVAL_TACTIC_META[t].label}
              </button>
            ))}
          </div>
        </div>
        {rep && (
          <div className="text-[11px] text-[#4A3A2A] border-t border-[#CDB78C] pt-1.5">
            Son mevsim ({SEASON_TR[rep.season]} {rep.year}): {NAVAL_TACTIC_META[rep.attackerTactic].label} ↔ {NAVAL_TACTIC_META[rep.defenderTactic].label} · batan savaş gemisi {rep.attackerLost}/{rep.defenderLost}
            {rep.attackerTransportsLost + rep.defenderTransportsLost > 0 ? ` · batan nakliye ${rep.attackerTransportsLost}/${rep.defenderTransportsLost}` : ''}
            {rep.notes.length > 0 && <div className="text-[#6B573F]">{rep.notes.join(' · ')}</div>}
          </div>
        )}
      </div>
    );
  };

  const renderFront = (f: Front) => {
    const prov = state.provinces[f.provinceId];
    if (!prov) return null;
    const side = getPlayerSide(state, f)!;
    const att = f.attackerArmyIds.map((id) => state.armies[id]).filter((a): a is StrategicArmy => !!a);
    const def = f.defenderArmyIds.map((id) => state.armies[id]).filter((a): a is StrategicArmy => !!a);
    const attMen = att.reduce((s, a) => s + armyMen(a), 0);
    const defMen = f.kind === 'battle' ? def.reduce((s, a) => s + armyMen(a), 0) : Math.round(prov.garrison ?? 0);
    const attN = state.nations[f.attackerId];
    const defN = state.nations[f.defenderId];
    const tactics = getAvailableTactics(state, f, side);
    const chosen = side === 'attacker' ? f.attackerTactic : f.defenderTactic;
    const paid = f.tacticPaidTurn?.[pid] === state.turn;
    const fort = prov.buildings.find((b) => b.id === 'fortress')?.level ?? 0;
    const title = f.kind === 'siege' ? `${prov.capitalName} Kuşatması` : f.siege?.paused ? `${prov.capitalName} Kurtarma Muharebesi` : `${prov.name} Muharebesi`;
    const rep = f.reports[0];
    const reinforceOptions = freeArmies
      .map((a) => {
        const reach = computeReach(state, a, 30);
        const n = reach.get(f.provinceId);
        return n ? { a, eta: estimateSeasons(n.cost) } : null;
      })
      .filter((x): x is { a: StrategicArmy; eta: number } => !!x)
      .sort((x, y) => x.eta - y.eta);

    return (
      <div key={f.id} className="atlas-panel p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <button onClick={() => onShowProvince(prov.id)} className="text-sm font-bold text-[#8E2B1E] hover:underline cursor-pointer text-left">
              {f.kind === 'siege' ? '🏰 ' : '⚔ '}
              {title}
            </button>
            <div className="text-[11px] text-[#6B573F]">
              {f.seasons === 0 ? 'Ordular mevzileniyor · çarpışma bu tur sonunda başlar' : `${f.seasons}. mevsim`} · {TERRAIN_TR[prov.terrain] ?? prov.terrain}
              {prov.hasRiver ? ' · nehir' : ''}
              {fort > 0 ? ` · kale ${fort}. seviye` : ''} · Sizin tarafınız: <b>{side === 'attacker' ? 'saldıran' : 'savunan'}</b>
            </div>
          </div>
          <button
            disabled={ordersRem < 1}
            onClick={() => onRetreat(f.id)}
            data-tip={f.kind === 'battle' ? 'Ordularınız düzenli çekilir (%5 kayıp). Taraf boşalırsa muharebe kaybedilmiş sayılır. 1 emir.' : 'Kuşatmadan ya da kuşatılan şehirden ordularınızı çekin. 1 emir.'}
            className="px-2.5 py-1.5 bg-[#E2D3AE] hover:bg-[#D3BF95] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            Geri Çekil (1 emir)
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className={`atlas-well p-2.5 space-y-1.5 ${side === 'attacker' ? 'ring-1 ring-[#8E2B1E]' : ''}`}>
            <div className="flex justify-between text-[11px] font-semibold">
              <span>
                <span className="inline-block w-2.5 h-2.5 rounded-full mr-1 align-middle" style={{ backgroundColor: attN?.color }} />
                Saldıran · {attN?.shortName}
              </span>
              <span className="font-mono">{fmt(attMen)}</span>
            </div>
            <Bar value={f.attackerMorale} color="#8E2B1E" tip={`Moral %${f.attackerMorale}. %18'in altına düşen taraf kırılır.`} />
            <div className="text-[10px] text-[#6B573F]">Moral %{f.attackerMorale}</div>
            <div className="space-y-0.5">{att.map(armyRow)}</div>
          </div>
          <div className={`atlas-well p-2.5 space-y-1.5 ${side === 'defender' ? 'ring-1 ring-[#8E2B1E]' : ''}`}>
            <div className="flex justify-between text-[11px] font-semibold">
              <span>
                <span className="inline-block w-2.5 h-2.5 rounded-full mr-1 align-middle" style={{ backgroundColor: defN?.color }} />
                Savunan · {defN?.shortName}
              </span>
              <span className="font-mono">{fmt(defMen)}</span>
            </div>
            <Bar value={f.defenderMorale} color="#2C5A8E" tip={f.kind === 'siege' ? 'Garnizonun dayanma gücü: erzak ve gedik durumuna bağlı.' : `Moral %${f.defenderMorale}.`} />
            <div className="text-[10px] text-[#6B573F]">{f.kind === 'siege' ? `Dayanma %${f.defenderMorale}` : `Moral %${f.defenderMorale}`}</div>
            {f.kind === 'siege' ? (
              <div className="text-[11px]">Garnizon {fmt(prov.garrison ?? 0)} kişi{f.siege ? ` (başta ${fmt(f.siege.garrisonAtStart)})` : ''}</div>
            ) : (
              <div className="space-y-0.5">{def.map(armyRow)}</div>
            )}
          </div>
        </div>

        {f.siege && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span data-tip="Kuşatma ilerlemesi %100 olunca şehir düşer. Kale seviyesi, garnizon, topçu ve seçilen taktik hızını belirler.">
                Kuşatma ilerlemesi %{Math.round(f.siege.progress)}{f.siege.paused ? ' (askıda: kurtarma muharebesi)' : ''}
              </span>
              <span data-tip="Şehrin erzakı. Tükenince garnizon açlıktan erir ve kuşatma hızlanır.">Erzak %{Math.round(f.siege.supplies)}</span>
            </div>
            <Bar value={f.siege.progress} color="#87590F" />
            <Bar value={f.siege.supplies} color="#4F7A3E" />
            {(() => {
              const rural = getRuralKazaCount(prov);
              if (rural <= 0) return null;
              const taken = Math.min(rural, f.siege.kazasTaken ?? 0);
              return (
                <div
                  className="flex items-center justify-between text-[11px]"
                  data-tip="Kırsal kazalar merkezin dışındaki bölgelerdir. Her biri kuşatanın eline geçtikçe merkez kuşatması %18 hızlanır, şehrin erzakı daha çabuk biter ve eyaletin sahibine verdiği üretim düşer."
                >
                  <span>Kırsal kazalar: {taken}/{rural} kuşatanda</span>
                  <span className="flex gap-0.5">
                    {Array.from({ length: rural }).map((_, i) => (
                      <span key={i} className={`inline-block w-2.5 h-2.5 rounded-sm border border-[#6B573F] ${i < taken ? 'bg-[#8E2B1E]' : 'bg-[#EFE5C8]'}`} />
                    ))}
                  </span>
                </div>
              );
            })()}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex flex-wrap justify-between gap-1 text-[11px]">
            <span className="font-semibold text-[#8E2B1E]">Bu mevsimin taktiği</span>
            <span className="text-[#6B573F]">
              {chosen ? `Seçildi: ${getTacticLabel(chosen)}${paid ? ' · değiştirmek ücretsiz' : ''}` : 'Seçilmedi: kurmay heyeti -6 ile seçecek · seçmek 1 emir'}
            </span>
          </div>
          <div className={`grid gap-1.5 ${tactics.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : tactics.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {tactics.map((t) => (
              <button
                key={t}
                disabled={!paid && ordersRem < 1}
                onClick={() => onSetTactic(f.id, t)}
                data-tip={tacticSummary(t)}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-35 text-left ${
                  chosen === t ? 'bg-[#8E2B1E] text-[#FBF5E6] border-[#5A1A10]' : 'bg-[#E2D3AE] hover:bg-[#D3BF95] border-[#B89C6E]'
                }`}
              >
                {getTacticLabel(t)}
              </button>
            ))}
          </div>
          {f.kind === 'battle' && (
            <div className="text-[10px] text-[#6B573F] leading-snug">
              Karşılıklar: Kanat Kuşatması topçu ateşini, Topçu Ateşi kare düzenini, Kare Düzen süvari kuşatmasını alt eder. Rakibin geçen mevsimki taktiği raporda görünür.
            </div>
          )}
        </div>

        {reinforceOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-semibold">Takviye gönder:</span>
            {reinforceOptions.slice(0, 4).map(({ a, eta }) => (
              <button
                key={a.id}
                disabled={ordersRem < 1}
                onClick={() => onSendArmy(a.id, f.provinceId)}
                data-tip={`${a.name} (${fmt(armyMen(a))} kişi) bu cepheye yürür; varınca ${side === 'attacker' ? 'saldıran' : 'savunan'} tarafa katılır. 1 emir.`}
                className="px-2 py-1 bg-[#E2D3AE] hover:bg-[#D3BF95] disabled:opacity-35 border border-[#B89C6E] rounded-lg cursor-pointer"
              >
                {a.name} · {fmt(armyMen(a))} · {eta} mevsim
              </button>
            ))}
          </div>
        )}

        {rep && (
          <div className="atlas-well p-2.5 space-y-1 text-[11px]">
            <div className="font-semibold">
              Son mevsim ({SEASON_TR[rep.season]} {rep.year}): {getTacticLabel(rep.attackerTactic)} ↔ {getTacticLabel(rep.defenderTactic)}
            </div>
            <div className="font-mono tabular-nums">
              Saldıran kaybı {fmt(rep.attackerLoss)} · Savunan kaybı {fmt(rep.defenderLoss)}
              {rep.siegeProgressDelta !== undefined ? ` · kuşatma ${rep.siegeProgressDelta >= 0 ? '+' : ''}${rep.siegeProgressDelta}` : ''}
            </div>
            {rep.notes.map((n, i) => (
              <div key={i} className="text-[#6B573F]">· {n}</div>
            ))}
          </div>
        )}
        {f.log.length > 0 && <div className="text-[10.5px] text-[#6B573F] space-y-0.5">{f.log.slice(0, 3).map((l, i) => <div key={i}>{l}</div>)}</div>}
      </div>
    );
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-[#8E2B1E]">Savaşlar ve Cepheler</h2>
        <span className="text-[11px] text-[#6B573F]">Emir {ordersRem} · açık cephe {mine.length} · yürüyüşte {marching.length} ordu</span>
      </div>
      <WarOverview state={state} onShowProvince={onShowProvince} onOpenDiplomacy={onOpenDiplomacy} onMobilize={onMobilize} />

      <div className="atlas-panel p-3 text-[11px] text-[#4A3A2A] leading-snug">
        Muharebeler ve kuşatmalar mevsimler boyu sürer; bu sırada oyunun geri kalanı normal işler. Her cephede bu mevsim için bir taktik seçin
        (cephe başına 1 emir; seçmezseniz kurmay heyeti -6 cezayla seçer). Tur sonunda bütün cepheler aynı anda çözülür, ardından ordular yürür.
        Yeni varan ordular bir sonraki mevsim çarpışmaya katılır.
      </div>

      {mine.length === 0 && myNaval.length === 0 && <div className="atlas-panel p-4 text-sm text-[#6B573F]">Şu an açık bir cepheniz yok. Haritada bir ordunuzu seçip düşman eyaletine yürütün.</div>}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">{mine.map(renderFront)}</div>

      {myNaval.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#8E2B1E]">Deniz Muharebeleri</h3>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">{myNaval.map(renderNavalFront)}</div>
        </div>
      )}

      {marching.length > 0 && (
        <div className="atlas-panel p-4 space-y-2">
          <h3 className="text-sm font-semibold text-[#8E2B1E]">Yürüyüşteki Ordular</h3>
          {marching.map((a) => {
            const from = state.provinces[a.provinceId];
            const to = a.march ? state.provinces[a.march.targetId] : undefined;
            const eta = getMarchEta(state, a);
            return (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px] atlas-well px-2.5 py-1.5">
                <span>
                  <b>{a.name}</b> ({fmt(armyMen(a))}) · {from?.name} → {to?.name} · {eta ?? '?'} mevsim
                </span>
                <button onClick={() => onCancelMarch(a.id)} className="px-2 py-0.5 bg-[#E2D3AE] hover:bg-[#D3BF95] border border-[#B89C6E] rounded cursor-pointer">
                  Durdur
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
