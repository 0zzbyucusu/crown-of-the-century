import { NavyPanel } from './NavyPanel';
import { emptyShips, planSeaInvasion, warshipCount } from '../../core/naval';
import { adjustForOccupation, getContributionShares, getMaxAllies, getAllianceCount, isSideLeader, sideOf } from '../../core/alliances';
import React, { useEffect, useMemo, useState } from 'react';
import { getManpowerRegen, getNationGarrisonTotal, getRecruitRate } from '../../core/manpower';
import { getMarchEta } from '../../core/fronts';
import { getGuarantors } from '../../core/ai/guarantees';
import { getTierLabel } from '../../core/development';
import { NATIONAL_TRAITS } from '../../core/data/nationalTraits';
import { TECH_ITEMS } from '../../core/data/referenceData';
import { EQUIPMENT_TIERS, EQUIPMENT_GATED_TECHS, canRefit, getAvailableEquipmentTier, getEquipmentTier, getRefitCost } from '../../core/equipment';
import { getPendingNewArmies, getQueuedMenForArmy, getQueuedOrdersForArmy, getRecruitSeasons } from '../../core/recruitment';

const fmtN = (v: number) => Math.round(v).toLocaleString('tr-TR');
import { Anchor, Check, ChevronDown, ChevronUp, Handshake, Scale, ScrollText, ShieldAlert, Swords, X } from 'lucide-react';
import { CASUS_BELLI_DEFS, PEACE_TERM_META, PREPARABLE_CASUS_BELLI_LIST, THREAT_COALITION_JOIN_THRESHOLD } from '../../core/data/diplomacyData';
import {
  DiplomaticActionType,
  evaluateAmphibiousLanding,
  evaluatePeaceTreaty,
  getAllWarsForNation,
  getBlockadeEffectiveness,
  getDiplomaticAgreementBreakdown,
  getNationActiveWar,
  getNationCombatNavalPower,
  getNationNavalPower,
  getNationProvinces,
  getNationTotalArmyManpower,
  getProvincePeaceCost,
  getWarDeclarationPreview,
  isAtWar,
  ARMY_MAX_MEN,
  NEW_ARMY_COST,
  REGIMENT_COSTS,
  getArmyCapacity,
  getRegimentUpkeep,
  SHIP_COSTS,
} from '../../core/simulation';
import { CasusBelliId, PeaceTermSelection, Regiment, ShipClass, WorldState } from '../../core/types';

// ============== FAZ 5: MILITARY & NAVY LAYER ==============

interface MilitaryNavyLayerProps {
  state: WorldState;
  onLaunchBattle: (armyId: string, targetProvId: string) => void;
  onRecruitRegiment: (armyId: string, type: Regiment['type']) => void;
  onCreateArmy: (provinceId: string) => void;
  onAssignCommander: (armyId: string, charId: string | null) => void;
  onReinforceArmy: (armyId: string) => void;
  onBuildShip: (shipClass: ShipClass | 'merchant', provinceId: string, count: number) => void;
  onShowSquadron?: (squadronId: string) => void;
  onToggleBlockade: (targetNationId: string | null) => void;
  onNavalSkirmish: (targetNationId: string) => void;
  onRefitArmy?: () => void;
}

export const MilitaryNavyLayer: React.FC<MilitaryNavyLayerProps> = ({
  state,
  onLaunchBattle,
  onRecruitRegiment,
  onCreateArmy,
  onAssignCommander,
  onReinforceArmy,
  onBuildShip,
  onShowSquadron,
  onToggleBlockade,
  onNavalSkirmish,
  onRefitArmy,
}) => {
  const [tab, setTab] = useState<'army' | 'navy'>('army');
  const player = state.nations[state.playerNationId];
  const myProvs = useMemo(() => getNationProvinces(state, player.id), [state, player.id]);
  const [newArmyProvId, setNewArmyProvId] = useState<string>(() => player.capitalProvinceId);
  const myArmies = Object.values(state.armies).filter((a) => a.ownerId === player.id);
  const totalMp = getNationTotalArmyManpower(state, player.id);
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const commanders = player.characters.filter((c) => c.alive && !c.exiled && c.role !== 'ruler');
  const navalPower = getNationNavalPower(player);
  const combatNavalPower = getNationCombatNavalPower(player);
  const fleet = player.fleet;

  const activeBlockadeInfo = fleet?.blockadeTargetId
    ? getBlockadeEffectiveness(state, fleet.blockadeTargetId)
    : null;
  const incomingBlockadeInfo = getBlockadeEffectiveness(state, player.id);

  const navalRanking = useMemo(() => {
    return Object.values(state.nations)
      .map((n) => ({ nation: n, power: getNationNavalPower(n) }))
      .sort((a, b) => b.power - a.power)
      .slice(0, 8);
  }, [state.nations]);

  const blockadeTargets = useMemo(() => {
    return Object.values(state.nations)
      .filter((n) => n.id !== player.id)
      .sort((a, b) => (isAtWar(state, player.id, b.id) ? 1 : 0) - (isAtWar(state, player.id, a.id) ? 1 : 0) || b.prestige - a.prestige)
      .slice(0, 12);
  }, [state, player.id]);

  const warringNavalEnemies = useMemo(() => {
    return Object.values(state.nations).filter(
      (n) => n.id !== player.id && isAtWar(state, player.id, n.id)
    );
  }, [state, player.id]);

  return (
    <div className="h-full w-full flex flex-col bg-[#E6D9B8] text-[#2F2117] overflow-hidden">
      <div className="shrink-0 px-4 py-2.5 bg-[#F0E6CB] border-b-2 border-[#B89C6E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold text-[#8E2B1E] whitespace-nowrap">
            Ordu, Donanma ve Seferberlik
          </h1>
          <span className="text-[11px] text-[#6B573F] font-mono tabular-nums whitespace-nowrap hidden sm:inline">
            Kara {(totalMp / 1000).toFixed(1)}K · Donanma {navalPower} · Silah {(player.goodsNet.arms ?? 0).toFixed(1)}/m · Emir {ordersRem}
          </span>
        </div>
        <div className="flex items-center gap-1 p-0.5 atlas-well">
          <button
            onClick={() => setTab('army')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              tab === 'army' ? 'bg-[#E6D9B8] text-[#2F2117] border border-[#CDB78C]' : 'text-[#6B573F] hover:text-[#2F2117] hover:bg-[#E2D3AE]'
            }`}
          >
            Kara Orduları
          </button>
          <button
            onClick={() => setTab('navy')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              tab === 'navy' ? 'bg-[#E6D9B8] text-[#2F2117] border border-[#CDB78C]' : 'text-[#6B573F] hover:text-[#2F2117] hover:bg-[#E2D3AE]'
            }`}
          >
            Donanma ve Abluka
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {tab === 'army' && (
          <div className="max-w-6xl mx-auto space-y-4">
            {(() => {
              const mp = Math.floor(player.manpower ?? 0);
              const mpMax = player.manpowerMax ?? 0;
              const regen = getManpowerRegen(state, player);
              const garrisons = getNationGarrisonTotal(state, player.id);
              const pct = mpMax > 0 ? Math.round((mp / mpMax) * 100) : 0;
              return (
                <div className="atlas-panel p-3.5 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-[#8E2B1E]" data-tip={`Asker kaynağı: alay kurmak ve kayıpları yerine koymak için toplanabilecek erkek nüfus.\nÜst sınır nüfusun %${(getRecruitRate(player) * 100).toFixed(2)}'i: askerlik yasası, anayasa, teknoloji ve kışlalarla artar.\nHer mevsim +${fmtN(regen)} yenilenir; garnizonlar da bu havuzdan dolar.`}>
                      Asker Kaynağı
                    </div>
                    <div className="font-mono text-xs tabular-nums text-[#2F2117]">
                      {fmtN(mp)} / {fmtN(mpMax)} kişi · +{fmtN(regen)}/mevsim
                    </div>
                  </div>
                  <div className="h-2 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg overflow-hidden">
                    <div className={`h-full ${pct < 20 ? 'bg-[#A6402F]' : 'bg-[#4F7A3E]'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-[11px] text-[#6B573F] tabular-nums" data-tip="Her eyaletin nüfusuna, altyapısına, başkentliğine ve kalesine göre bir garnizonu vardır. Garnizon ordusu olmayan eyaleti savunur, ordu varsa ona katılır; yenilirse dağılır ve havuzdan yavaşça yeniden dolar.">
                    Eyalet garnizonları toplamı: {fmtN(garrisons)} kişi · Sahra orduları: {fmtN(myArmies.reduce((s, a) => s + a.regiments.reduce((x, r) => x + r.manpower, 0), 0))} kişi
                  </div>
                </div>
              );
            })()}

            {(() => {
              const cur = getEquipmentTier(player);
              const avail = getAvailableEquipmentTier(player);
              const curDef = EQUIPMENT_TIERS.find((t) => t.tier === cur);
              const nextDef = EQUIPMENT_TIERS.find((t) => t.tier === avail);
              const refitting = !!player.equipment?.refitUntilTurn && player.equipment.refitUntilTurn > state.turn;
              const cost = getRefitCost(state, player);
              const chk = canRefit(state, player);
              const waiting = Object.entries(EQUIPMENT_GATED_TECHS)
                .filter(([tid, g]) => player.unlockedTechs.includes(tid) && g > cur)
                .map(([tid]) => TECH_ITEMS.find((t) => t.id === tid))
                .filter(Boolean)
                .reduce((s, t) => s + (t?.effects?.combat ?? 0), 0);
              const upcoming = EQUIPMENT_TIERS.find((t) => t.tier === cur + 1);
              return (
                <div
                  className="atlas-panel p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  data-tip={`Teçhizat kuşağı: silah teknolojisini araştırmak yeni kuşağı açar; muharebe bonusu ancak ordu yeniden donatılınca işler.\nDonatım ${2} mevsim sürer; bedel sahra ordusundaki alay sayısına göre artar, stokta silah varsa kullanılır.\nKuşaklar: ${EQUIPMENT_TIERS.map((t) => t.name).join(' → ')}.`}
                >
                  <div className="space-y-0.5">
                    <div>
                      <span className="font-semibold text-[#8E2B1E]">Ordu teçhizatı:</span> {curDef?.name}
                    </div>
                    {refitting ? (
                      <div className="text-[#87590F] font-semibold">
                        Yeniden donatım sürüyor → {EQUIPMENT_TIERS.find((t) => t.tier === (player.equipment?.refitTarget ?? avail))?.name} ({Math.max(0, (player.equipment?.refitUntilTurn ?? 0) - state.turn)} mevsim)
                      </div>
                    ) : avail > cur ? (
                      <div className="text-[#8E2B1E]">Yeni kuşak hazır: {nextDef?.name} · bekleyen muharebe bonusu +%{waiting}</div>
                    ) : (
                      <div className="text-[#6B573F]">{upcoming ? `Sonraki kuşak: ${upcoming.name} (araştırma gerekir)` : 'En yeni kuşak.'}</div>
                    )}
                  </div>
                  {!refitting && avail > cur && onRefitArmy && (
                    <button
                      disabled={!chk.ok || ordersRem < 1}
                      onClick={onRefitArmy}
                      data-tip={`${cost.regiments} alay · ${cost.gold} altın${cost.arms > 0 ? ` · ${cost.arms} silah stoktan` : ''} · 1 emir · 2 mevsim`}
                      className="px-3 py-1.5 bg-[#8E2B1E] hover:bg-[#7A2418] disabled:opacity-40 text-[#FBF5E6] font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Yeniden donat ({cost.gold}A)
                    </button>
                  )}
                </div>
              );
            })()}

            <div className="atlas-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#2F2117]">
                Yeni sahra ordusu kurmak için eyalet seçin ({NEW_ARMY_COST}A · 1 Emir · 5.000 asker kaynağı · ilk piyade tugayı {getRecruitSeasons(state, 'infantry', newArmyProvId)} mevsimde toplanır). Bir ordu en çok {fmtN(ARMY_MAX_MEN)} kişi olabilir. İşgal ya da kuşatma altındaki eyalette ordu kurulamaz.
                {getPendingNewArmies(player).length > 0 && (
                  <div className="mt-1 text-[#87590F] font-semibold">
                    Toplanan ordular:{' '}
                    {getPendingNewArmies(player)
                      .map((o) => `${state.provinces[o.provinceId]?.name ?? '?'} (${Math.max(0, o.readyTurn - state.turn)} mevsim)`)
                      .join(', ')}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={newArmyProvId}
                  onChange={(e) => setNewArmyProvId(e.target.value)}
                  className="bg-[#E2D3AE] border border-[#B89C6E] rounded-lg px-2.5 py-1.5 text-xs text-[#2F2117] outline-none"
                >
                  {myProvs.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <button
                  disabled={player.treasury < NEW_ARMY_COST || ordersRem < 1 || (player.manpower ?? 0) < 5000}
                  onClick={() => onCreateArmy(newArmyProvId)}
                  className="px-3 py-1.5 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-35 text-[#2F2117] border border-[#CDB78C] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Yeni Ordu Kur
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {myArmies.map((a) => {
                const prov = state.provinces[a.provinceId];
                const warNeighbor = prov?.neighbors
                  .map((nid) => state.provinces[nid])
                  .find((np) => {
                    if (!np) return false;
                    const holderId = np.controllerId || np.ownerId;
                    return holderId !== player.id && isAtWar(state, player.id, holderId);
                  });

                return (
                  <div key={a.id} className="atlas-panel p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#8E2B1E] truncate">{a.name}</div>
                        <div className="text-[11px] text-[#6B573F]">
                          Konum: {prov?.name} · İkmal %{a.supply} · {a.regiments.length} birlik
                          {a.frontId ? ' · ⚔ cephede' : a.march ? ` · yürüyüşte → ${state.provinces[a.march.targetId]?.name ?? '?'} (${getMarchEta(state, a) ?? '?'} mevsim)` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          disabled={player.treasury < 55 || ordersRem < 1}
                          onClick={() => onReinforceArmy(a.id)}
                          className="px-2.5 py-1.5 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[11px] font-medium text-[#2F2117] cursor-pointer whitespace-nowrap"
                        >
                          İkmal (55A)
                        </button>
                        {warNeighbor && (
                          <button
                            disabled={!!a.frontId || ordersRem < 1}
                            data-tip={`${warNeighbor.name} eyaletine taarruz yürüyüşü (1 emir). Varınca muharebe, kuşatma ya da işgal başlar.`}
                            onClick={() => onLaunchBattle(a.id, warNeighbor.id)}
                            className="px-2.5 py-1.5 bg-[#8E2B1E] hover:bg-[#7A2418] disabled:opacity-40 text-[#FBF5E6] border border-[#5A1A10] text-[11px] font-semibold rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Swords className="w-3 h-3" />
                            <span>{warNeighbor.capitalName}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#6B573F] font-medium shrink-0">Komutan:</span>
                      <select
                        value={a.commanderId ?? ''}
                        onChange={(e) => onAssignCommander(a.id, e.target.value || null)}
                        className="flex-1 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg px-2 py-1 text-[11px] text-[#2F2117] outline-none"
                      >
                        <option value="">Atanmamış (Kurmay Heyeti)</option>
                        {commanders.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} (Askeri {c.martial})
                          </option>
                        ))}
                      </select>
                    </div>

                    {(() => {
                      const men = a.regiments.reduce((s, r) => s + r.manpower, 0);
                      const capMen = getArmyCapacity(a);
                      return (
                        <div className="space-y-1" data-tip={`Kadro: birliklerin tam mevcudu toplamı. Bir ordu en çok ${fmtN(ARMY_MAX_MEN)} kişi olabilir.\nEksik mevcut her mevsim havuzdan yavaşça tamamlanır; "İkmal" bir hamlede her birliğin dörtte birini tamamlar.`}>
                          <div className="flex justify-between text-[11px] tabular-nums">
                            <span className="text-[#6B573F]">Mevcut {fmtN(men)} / kadro {fmtN(capMen)} · bakım {Math.round(getRegimentUpkeep(player, men))}/mevsim</span>
                            <span className="font-mono text-[#2F2117]">sınır {fmtN(ARMY_MAX_MEN)}</span>
                          </div>
                          <div className="h-1.5 bg-[#E2D3AE] rounded overflow-hidden relative">
                            <div className="absolute inset-y-0 left-0 bg-[#D3BF95]" style={{ width: `${(capMen / ARMY_MAX_MEN) * 100}%` }} />
                            <div className="absolute inset-y-0 left-0 bg-[#C9786F]" style={{ width: `${(men / ARMY_MAX_MEN) * 100}%` }} />
                          </div>
                        </div>
                      );
                    })()}

                    <div className="space-y-1 text-xs tabular-nums">
                      {a.regiments.map((r) => (
                        <div key={r.id} className="flex justify-between atlas-well px-2.5 py-1.5">
                          <span className="text-[#2F2117] font-medium">{r.name}</span>
                          <span className="font-mono text-[11px] text-[#6B573F]">
                            {fmtN(r.manpower)}/{fmtN(r.maxManpower)} · Moral %{r.morale}
                          </span>
                        </div>
                      ))}
                    </div>

                    {getQueuedOrdersForArmy(player, a.id).length > 0 && (
                      <div className="space-y-1 text-[11px]" data-tip="Eğitimdeki birlikler süre dolunca orduya katılır. Ordu o zaman nerede olursa olsun takviye olarak ona ulaşır; ordu dağılmışsa eğitim yerinde yeni ordu kurulur.">
                        {getQueuedOrdersForArmy(player, a.id).map((o) => (
                          <div key={o.id} className="flex justify-between px-2.5 py-1 rounded-lg border border-dashed border-[#B89C6E] text-[#6B573F]">
                            <span>⏳ {REGIMENT_COSTS[o.type].label} — eğitimde ({state.provinces[o.provinceId]?.name ?? '?'})</span>
                            <span className="font-mono">{Math.max(0, o.readyTurn - state.turn)} mevsim</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {getArmyCapacity(a) + getQueuedMenForArmy(player, a.id) + REGIMENT_COSTS.artillery.maxMp <= ARMY_MAX_MEN && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1.5 border-t border-[#B89C6E]">
                        {(['infantry', 'cavalry', 'artillery', 'guard'] as Regiment['type'][]).map((rt) => {
                          const def = REGIMENT_COSTS[rt];
                          return (
                            <button
                              key={rt}
                              disabled={player.treasury < def.gold || ordersRem < 1 || (player.manpower ?? 0) < def.maxMp || getArmyCapacity(a) + getQueuedMenForArmy(player, a.id) + def.maxMp > ARMY_MAX_MEN}
                              data-tip={`${def.label}: ${def.gold} altın · ${fmtN(def.maxMp)} asker kaynağı · 1 Emir\nEğitim süresi: ${getRecruitSeasons(state, rt, prov && prov.ownerId === player.id ? prov.id : player.capitalProvinceId)} mevsim (2. seviye kışla 1 mevsim kısaltır)\nBakım: mevsimde yaklaşık ${getRegimentUpkeep(player, def.maxMp).toFixed(1).replace('.', ',')} altın`}
                              onClick={() => onRecruitRegiment(a.id, rt)}
                              className="py-1.5 px-1.5 bg-[#E2D3AE] hover:bg-[#E6D9B8] hover:text-[#2F2117] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[10px] text-center cursor-pointer transition-colors group"
                            >
                              <div className="text-[#2F2117] group-hover:text-[#2F2117] font-semibold truncate">+{def.label.split(' ')[0]}</div>
                              <div className="text-[#87590F] group-hover:text-[#2F2117] font-mono tabular-nums font-semibold">{def.gold}A · {fmtN(def.maxMp)}</div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {prov?.hasPort && (() => {
                      const neighborSet = new Set(prov.neighbors);
                      const coastalTargets = Object.values(state.provinces).filter((tp) => {
                        if (!tp.hasPort || neighborSet.has(tp.id)) return false;
                        const holderId = tp.controllerId || tp.ownerId;
                        return holderId !== player.id && isAtWar(state, player.id, holderId);
                      });
                      if (coastalTargets.length === 0) return null;
                      return (
                        <div className="pt-2 border-t border-[#B89C6E] space-y-1">
                          <div className="text-[10.5px] font-semibold text-[#2C5A8E]">
                            Deniz Yoluyla Sefer (kıyıdaki filonun nakliyeleriyle · 1 Emir)
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {coastalTargets.slice(0, 6).map((tp) => {
                              const plan = planSeaInvasion(state, a.id, tp.id);
                              const blocked = !plan.ok;
                              const risky = plan.ok && plan.dangerZones.length > 0;
                              const tag = blocked ? 'Olmaz' : risky ? 'Yolda düşman' : `~${plan.seasons} mevsim`;
                              return (
                                <button
                                  key={tp.id}
                                  disabled={!!a.frontId || ordersRem < 1 || blocked}
                                  data-tip={plan.reason ?? `Nakliye ${plan.haveTransports}/${plan.neededTransports}. Ordu kıyıdaki filoya biner, filo yol alır, varınca çıkarma yapar.${risky ? ' Yolda düşman filosu var: konvoy yakalanırsa nakliyelerle birlikte asker kaybedilir.' : ''}`}
                                  onClick={() => onLaunchBattle(a.id, tp.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                                    blocked
                                      ? 'bg-[#E6D9B8] border border-[#9E845E] text-[#7A6650]'
                                      : risky
                                        ? 'bg-[#EED6C9] border border-[#A6402F] text-[#8E2B1E]'
                                        : 'bg-[#3E6696] hover:bg-[#CFDBE8] border border-[#7C9DC0] text-[#FBF5E6]'
                                  }`}
                                >
                                  <Anchor className="w-3 h-3" />
                                  <span>{tp.capitalName} ({tag})</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'navy' && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 space-y-4">
              {incomingBlockadeInfo.active && (
                <div className="bg-[#EED6C9] border border-[#A6402F] rounded-lg p-3 text-xs text-[#8E2B1E] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                  <span className="font-semibold">
                    Limanlarımız Deniz Ablukası Altında ({incomingBlockadeInfo.blockaderIds.map((id) => state.nations[id]?.shortName).join(', ')})
                  </span>
                  <span className="font-mono font-bold">
                    Abluka Etkinliği %{Math.round(incomingBlockadeInfo.effectiveness * 100)}
                  </span>
                </div>
              )}

              <NavyPanel state={state} onBuildShip={onBuildShip} onShowSquadron={onShowSquadron} />
            </div>

            <div className="lg:col-span-5 atlas-panel p-4 space-y-2 self-start">
              <h2 className="text-sm font-bold text-[#8E2B1E]">Dünya Donanma Sıralaması</h2>
              <div className="divide-y divide-[#B89C6E]">
                {navalRanking.map(({ nation, power }, idx) => (
                  <div key={nation.id} className="py-2 flex items-center justify-between text-xs tabular-nums">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[#6B573F] w-4">{idx + 1}.</span>
                      <span className="w-2.5 h-2.5 rounded-md border border-[#CDB78C] shrink-0" style={{ backgroundColor: nation.color }} />
                      <span className={`truncate ${nation.id === player.id ? 'text-[#8E2B1E] font-bold' : 'text-[#2F2117]'}`}>
                        {nation.shortName}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#6B573F]">
                      {warshipCount(nation.fleet?.ships ?? emptyShips())} savaş gemisi · <span className="text-[#87590F] font-bold">{power}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============== FAZ 5A: INTERACTIVE DIPLOMACY, CASUS BELLI, PEACE TABLE & LIVING AI ==============

interface DiplomacyFullLayerProps {
  state: WorldState;
  onDiplomaticAction: (targetNationId: string, action: DiplomaticActionType) => void;
  onStartJustification: (targetNationId: string, cbId: CasusBelliId) => void;
  onCancelJustification: (justificationId: string) => void;
  onDeclareWarCB: (targetNationId: string, cbId: CasusBelliId, callAllies: boolean) => void;
  onExecutePeace: (warId: string, terms: PeaceTermSelection) => void;
  onRespondProposal: (proposalId: string, accept: boolean) => void;
  focus?: { nationId: string; nonce: number } | null; // eyalet panelinden gelince o ülkeyi göster
}

export const DiplomacyFullLayer: React.FC<DiplomacyFullLayerProps> = ({
  state,
  onDiplomaticAction,
  onStartJustification,
  onCancelJustification,
  onDeclareWarCB,
  onExecutePeace,
  onRespondProposal,
  focus,
}) => {
  const [filter, setFilter] = useState<'all' | 'major' | 'allies' | 'threat' | 'war'>('all');
  const [query, setQuery] = useState('');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  useEffect(() => {
    if (!focus) return;
    const target = state.nations[focus.nationId];
    if (!target) return;
    setFilter('all');
    setQuery(target.shortName);
    setHighlightId(target.id);
    const t = window.setTimeout(() => document.getElementById(`dip-card-${target.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.nonce]);
  const [expandedAcceptId, setExpandedAcceptId] = useState<string | null>(null);
  const [warModalTargetId, setWarModalTargetId] = useState<string | null>(null);
  const [selectedCbId, setSelectedCbId] = useState<CasusBelliId>('border_claim');
  const [callAllies, setCallAllies] = useState(true);
  const [peaceModalWarId, setPeaceModalWarId] = useState<string | null>(null);
  const [peaceTerms, setPeaceTerms] = useState<PeaceTermSelection>({
    demandProvinceIds: [],
    warReparations: false,
    goldIndemnity: 0,
    tradeConcession: false,
    humiliate: false,
    enforceReform: false,
  });

  const player = state.nations[state.playerNationId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const activePlayerWars = getAllWarsForNation(state, player.id);
  const proposals = state.incomingProposals ?? [];
  const justifications = player.warJustifications ?? [];
  const playerThreat = Math.round(player.threat ?? 0);

  const coalitionMembers = useMemo(
    () => Object.values(state.nations).filter((n) => n.coalitionAgainstId === player.id),
    [state.nations, player.id]
  );

  const nations = useMemo(() => {
    const majors = new Set(['fra', 'gbr', 'ott', 'rus', 'qng', 'aut', 'pru', 'esp', 'usa']);
    const q = query.trim().toLowerCase();
    return Object.values(state.nations)
      .filter((n) => n.id !== player.id && getNationProvinces(state, n.id).length > 0)
      .filter((n) => {
        if (q && !n.name.toLowerCase().includes(q) && !n.shortName.toLowerCase().includes(q)) return false;
        const rel = player.relations[n.id];
        if (filter === 'major') return majors.has(n.id);
        if (filter === 'allies') {
          return (
            !!rel?.alliance ||
            !!rel?.militaryAccess ||
            !!rel?.guarantee ||
            (!!rel?.nonAggressionUntilYear && state.year < rel.nonAggressionUntilYear)
          );
        }
        if (filter === 'threat') {
          return (n.threat ?? 0) >= THREAT_COALITION_JOIN_THRESHOLD || n.coalitionAgainstId === player.id;
        }
        if (filter === 'war') return isAtWar(state, player.id, n.id);
        return true;
      })
      .sort((a, b) => b.prestige - a.prestige);
  }, [state, player, filter, query]);

  const openWarModal = (targetId: string) => {
    const existingReady = justifications.find((j) => j.targetNationId === targetId && j.ready);
    setSelectedCbId(existingReady ? existingReady.cbId : 'border_claim');
    setCallAllies(true);
    setWarModalTargetId(targetId);
  };

  const openPeaceModal = (warId: string) => {
    const w = state.wars.find((x) => x.id === warId);
    if (!w) return;
    const enemyId = w.attackerId === player.id || w.attackerAllies?.includes(player.id) ? w.defenderId : w.attackerId;
    const occupied = getNationProvinces(state, enemyId)
      .filter((p) => p.controllerId === player.id && !p.isCapital)
      .slice(0, 1)
      .map((p) => p.id);
    setPeaceTerms({
      demandProvinceIds: occupied,
      warReparations: false,
      goldIndemnity: 0,
      tradeConcession: false,
      humiliate: false,
      enforceReform: false,
    });
    setPeaceModalWarId(warId);
  };

  const warTarget = warModalTargetId ? state.nations[warModalTargetId] : null;
  const warPreview = warTarget ? getWarDeclarationPreview(state, player.id, warTarget.id, selectedCbId) : null;

  const peaceWar = peaceModalWarId ? state.wars.find((w) => w.id === peaceModalWarId) : null;
  const peaceEnemyId = peaceWar
    ? peaceWar.attackerId === player.id || peaceWar.attackerAllies?.includes(player.id)
      ? peaceWar.defenderId
      : peaceWar.attackerId
    : null;
  const peaceEnemy = peaceEnemyId ? state.nations[peaceEnemyId] : null;
  const peaceEnemyProvs = useMemo(() => {
    if (!peaceEnemyId) return [];
    return getNationProvinces(state, peaceEnemyId).sort((a, b) => {
      const aOcc = a.controllerId === player.id ? 1 : 0;
      const bOcc = b.controllerId === player.id ? 1 : 0;
      return bOcc - aOcc || (a.isCapital ? 1 : 0) - (b.isCapital ? 1 : 0);
    });
  }, [state, peaceEnemyId, player.id]);
  const peaceEval = peaceWar ? evaluatePeaceTreaty(state, peaceWar.id, player.id, peaceTerms) : null;

  return (
    <div className="h-full w-full flex flex-col bg-[#E6D9B8] text-[#2F2117] overflow-hidden">
      <div className="shrink-0 px-4 py-2.5 bg-[#F0E6CB] border-b-2 border-[#B89C6E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold text-[#8E2B1E] whitespace-nowrap">
            Dünya Diplomasisi ve Güç Dengesi
          </h1>
          <span className="text-[11px] text-[#6B573F] font-mono tabular-nums hidden lg:inline whitespace-nowrap">
            {activePlayerWars.length} Aktif Savaş · Küresel Tehdit{' '}
            <span className={playerThreat >= THREAT_COALITION_JOIN_THRESHOLD ? 'text-[#8E2B1E] font-bold' : 'text-[#2F2117] font-semibold'}>
              {playerThreat}%
            </span>
            {coalitionMembers.length > 0 ? ` · Koalisyon ${coalitionMembers.length} Devlet` : ''} · Emir {ordersRem}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Devlet ara..."
            className="bg-[#E2D3AE] border border-[#B89C6E] rounded-lg px-2.5 py-1 text-xs text-[#2F2117] placeholder-[#6B573F] outline-none w-32 sm:w-40"
          />
          <div className="flex items-center gap-0.5 p-0.5 atlas-well">
            {([
              { id: 'all', label: 'Tümü' },
              { id: 'major', label: 'Büyük Güçler' },
              { id: 'allies', label: 'Pakt & İttifak' },
              { id: 'threat', label: 'Koalisyon' },
              { id: 'war', label: 'Savaşta' },
            ] as const).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                  filter === f.id ? 'bg-[#E6D9B8] text-[#2F2117] border border-[#CDB78C]' : 'text-[#6B573F] hover:text-[#2F2117] hover:bg-[#E2D3AE]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        <div className="max-w-6xl mx-auto space-y-4">
          {/* Incoming AI Diplomatic Proposals */}
          {proposals.length > 0 && (
            <section className="atlas-panel-elevated p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#8E2B1E]">
                  <ScrollText className="w-4 h-4 text-[#87590F]" />
                  <span>Gelen Diplomatik Teklifler ve Elçilik Mesajları ({proposals.length})</span>
                </div>
                <span className="text-[11px] text-[#6B573F]">Kabul veya ret kararınız anında yürürlüğe girer</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {proposals.map((prop) => {
                  const sender = state.nations[prop.fromNationId];
                  return (
                    <div key={prop.id} className="atlas-well p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-md border border-[#CDB78C] shrink-0" style={{ backgroundColor: sender?.color }} />
                          <span className="text-xs font-bold text-[#8E2B1E] truncate">{prop.title}</span>
                        </div>
                        <span className="text-[10.5px] font-mono text-[#6B573F] shrink-0">
                          {prop.year} · Son {Math.max(1, prop.expiresTurn - state.turn)} mevsim
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#2F2117] leading-relaxed">{prop.description}</p>
                      <div className="text-[11px] font-semibold text-[#87590F]">{prop.reasonSummary}</div>
                      {prop.peaceTerms && (
                        <div className="text-[11px] text-[#6B573F] tabular-nums">
                          Şartlar: {prop.peaceTerms.demandProvinceIds.length > 0
                            ? prop.peaceTerms.demandProvinceIds.map((pid) => state.provinces[pid]?.name).join(', ')
                            : 'Toprak devri yok'}
                          {prop.peaceTerms.goldIndemnity > 0 ? ` · ${prop.peaceTerms.goldIndemnity}A tazminat` : ''}
                          {prop.peaceTerms.warReparations ? ' · 4 yıl savaş tazminatı' : ''}
                        </div>
                      )}
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          onClick={() => onRespondProposal(prop.id, false)}
                          className="px-3 py-1 bg-[#F0E6CB] hover:bg-[#E2D3AE] border border-[#B89C6E] rounded-lg text-[11px] font-medium text-[#2F2117] cursor-pointer whitespace-nowrap"
                        >
                          Reddet
                        </button>
                        <button
                          onClick={() => onRespondProposal(prop.id, true)}
                          className="px-3 py-1 bg-[#E6D9B8] hover:bg-[#E2D3AE] text-[#2F2117] border border-[#CDB78C] font-semibold rounded-lg text-[11px] cursor-pointer whitespace-nowrap"
                        >
                          Kabul Et
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Active Casus Belli / War Justifications */}
          {justifications.length > 0 && (
            <section className="atlas-panel p-3.5 space-y-2">
              <div className="text-xs font-bold text-[#8E2B1E]">
                Hazırlanan Diplomatik Hak İddiaları (Casus Belli)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {justifications.map((j) => {
                  const tNat = state.nations[j.targetNationId];
                  const def = CASUS_BELLI_DEFS[j.cbId];
                  return (
                    <div key={j.id} className="atlas-well px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#2F2117] truncate">
                          {tNat?.shortName} · {def?.shortLabel}
                        </div>
                        <div className="text-[11px] text-[#6B573F] tabular-nums">
                          {j.ready
                            ? `Hazır (${j.readyUntilYear} yılına kadar düşük cezalı savaş)`
                            : `Hazırlanıyor: kalan ${j.turnsRemaining}/${j.totalTurns} mevsim`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {j.ready && (
                          <button
                            onClick={() => openWarModal(j.targetNationId)}
                            className="px-2.5 py-1 bg-[#8E2B1E] hover:bg-[#7A2418] text-[#FBF5E6] border border-[#5A1A10] text-[11px] font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Savaş Aç
                          </button>
                        )}
                        <button
                          onClick={() => onCancelJustification(j.id)}
                          className="px-2 py-1 bg-[#F0E6CB] hover:bg-[#E2D3AE] border border-[#B89C6E] text-[11px] text-[#6B573F] rounded-lg cursor-pointer"
                        >
                          İptal
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Active Wars Panel */}
          {activePlayerWars.length > 0 && (
            <section className="bg-[#EED6C9] border border-[#A6402F] rounded-lg p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#8E2B1E]">Aktif Savaşlar ve Cephe Durumu</span>
                <span className="text-[11px] text-[#FBEDE6]">
                  Savaşta ele geçirilen eyaletler geçici işgaldedir; kalıcı ilhak Barış Masasında yapılır
                </span>
              </div>
              <div className="space-y-2">
                {activePlayerWars.map((w) => {
                  const playerOnAtt = w.attackerId === player.id || !!w.attackerAllies?.includes(player.id);
                  const enemyId = playerOnAtt ? w.defenderId : w.attackerId;
                  const enemy = state.nations[enemyId];
                  const favScore = playerOnAtt ? w.warScore : -w.warScore;
                  const attNames = [state.nations[w.attackerId]?.shortName, ...(w.attackerAllies ?? []).map((id) => state.nations[id]?.shortName)].filter(Boolean);
                  const defNames = [state.nations[w.defenderId]?.shortName, ...(w.defenderAllies ?? []).map((id) => state.nations[id]?.shortName)].filter(Boolean);
                  const occCount = getNationProvinces(state, enemyId).filter((p) => p.controllerId === player.id).length;

                  return (
                    <div key={w.id} className="bg-[#F0E6CB] border border-[#A6402F] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#8E2B1E]">{enemy?.name}</span>
                          <span className="text-[#6B573F]">· {w.casusBelli} ({w.startYear}–)</span>
                          <span className={`font-mono font-bold ${favScore >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                            Skor {favScore >= 0 ? `+${favScore}` : favScore}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#6B573F]">
                          Taraf: {attNames.join(', ')} ⇄ {defNames.join(', ')} · İşgal ettiğiniz: {occCount} eyalet · Yorgunluk: Biz %{playerOnAtt ? w.attackerExhaustion ?? 0 : w.defenderExhaustion ?? 0} / Rakip %{playerOnAtt ? w.defenderExhaustion ?? 0 : w.attackerExhaustion ?? 0}
                        </div>
                        {(() => {
                          const side = sideOf(w, player.id);
                          if (!side) return null;
                          const sh = getContributionShares(w, side);
                          if (sh.length < 2) return null;
                          return (
                            <div className="text-[11px] text-[#6B573F]" data-tip="Savaş katkısı payları: barışta savaş skoru bu oranda bölünür.">
                              Katkı: {sh.map((x) => `${state.nations[x.nationId]?.shortName} %${Math.round(x.share * 100)}`).join(' · ')}
                            </div>
                          );
                        })()}
                      </div>
                      <button
                        onClick={() => openPeaceModal(w.id)}
                        className="px-3.5 py-1.5 bg-[#E6D9B8] hover:bg-[#E2D3AE] text-[#2F2117] border border-[#CDB78C] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>{isSideLeader(w, player.id) ? 'Barış Masasını Aç' : 'Ayrı Barış'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* World Nations Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {nations.map((n) => {
              const rel = player.relations[n.id];
              const score = rel?.score ?? 0;
              const atWar = isAtWar(state, player.id, n.id);
              const mp = getNationTotalArmyManpower(state, n.id);
              const ruler = n.characters.find((c) => c.role === 'ruler');
              const truceValid = !!rel?.truceUntilYear && state.year < rel.truceUntilYear;
              const napValid = !!rel?.nonAggressionUntilYear && state.year < rel.nonAggressionUntilYear;
              const nThreat = Math.round(n.threat ?? 0);
              const isInCoalitionAgainstPlayer = n.coalitionAgainstId === player.id;
              const playerInCoalitionAgainstN = player.coalitionAgainstId === n.id;
              const isExpanded = expandedAcceptId === n.id;

              const tradeEval = getDiplomaticAgreementBreakdown(state, player, n, 'trade_agreement');
              const accessEval = getDiplomaticAgreementBreakdown(state, player, n, 'military_access');
              const allyEval = getDiplomaticAgreementBreakdown(state, player, n, 'alliance');
              const napEval = getDiplomaticAgreementBreakdown(state, player, n, 'non_aggression');
              const guarEval = getDiplomaticAgreementBreakdown(state, player, n, 'guarantee');

              const activeStatuses = [
                rel?.alliance ? 'İttifak' : '',
                rel?.militaryAccess && !rel?.alliance ? 'Askeri Geçiş' : '',
                rel?.tradeAgreement ? 'Ticaret' : '',
                napValid ? `Saldırmazlık (${rel?.nonAggressionUntilYear})` : '',
                rel?.guarantee ? 'Garantiniz altında' : '',
                (n.devTier ?? 1) >= 3 ? getTierLabel(n.devTier ?? 1) : '',
                (() => {
                  const g = getGuarantors(state, n.id).filter((x) => x.id !== player.id);
                  return g.length > 0 ? `Koruyucu: ${g.map((x) => x.shortName).join(', ')}` : '';
                })(),
                truceValid ? `Ateşkes (${rel?.truceUntilYear})` : '',
                rel?.embargo ? 'Ambargo' : '',
                isInCoalitionAgainstPlayer ? 'Size Karşı Koalisyonda' : '',
                playerInCoalitionAgainstN ? 'Koalisyon Hedefi' : '',
              ].filter(Boolean);

              return (
                <div key={n.id} id={`dip-card-${n.id}`} className={`atlas-panel p-3.5 flex flex-col justify-between gap-2.5 text-xs ${highlightId === n.id ? 'ring-2 ring-[#C9A24B]' : ''}`}>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-md border border-[#CDB78C] shrink-0" style={{ backgroundColor: n.color }} />
                        <span className="font-bold text-[#8E2B1E] truncate">{n.name}</span>
                      </div>
                      <span className={`font-mono tabular-nums font-bold shrink-0 ${atWar ? 'text-[#8E2B1E]' : score >= 15 ? 'text-[#2E6B3A]' : score <= -20 ? 'text-[#8E2B1E]' : 'text-[#6B573F]'}`}>
                        {atWar ? 'Savaş' : score > 0 ? `+${score}` : score}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6B573F] truncate">
                      {n.dynastyName} · {ruler?.name}
                    </div>
                    <div className="text-[11px] text-[#2F2117] tabular-nums">
                      Ordu {(mp / 1000).toFixed(1)}K · Donanma {getNationNavalPower(n)} · Prestij {n.prestige} · Tehdit {nThreat}%
                    </div>
                    {activeStatuses.length > 0 && (
                      <div className="text-[11px] font-semibold text-[#87590F] leading-snug">
                        {activeStatuses.join(' · ')}
                      </div>
                    )}
                    {(n.traits ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {(n.traits ?? []).map((id) => NATIONAL_TRAITS[id]).filter(Boolean).map((tr) => (
                          <span key={tr.id} data-tip={tr.summary} className="px-1.5 py-0.5 rounded-full bg-[#E6D9B8] text-[#2F2117] text-[10px] cursor-help">
                            {tr.name}
                          </span>
                        ))}
                        {n.reform && <span className="px-1.5 py-0.5 rounded-full bg-[#F1DFC8] text-[#8E2B1E] text-[10px]" data-tip={`Düzey ${n.reform.toTier} için reform sürüyor`}>{n.reform.name}</span>}
                      </div>
                    )}

                    {/* Expandable AI Acceptance Reasoning */}
                    <button
                      onClick={() => setExpandedAcceptId(isExpanded ? null : n.id)}
                      className="text-[11px] font-semibold text-[#2C5A8E] hover:underline flex items-center gap-1 cursor-pointer pt-0.5"
                    >
                      <span>AI Kabul / Ret Gerekçeleri</span>
                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>

                    {isExpanded && (
                      <div className="atlas-well p-2.5 space-y-1.5 text-[10.5px] tabular-nums">
                        <div className="flex justify-between">
                          <span className="text-[#2F2117]">Ticaret Antlaşması:</span>
                          <span className={`font-semibold ${tradeEval.willAccept ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                            {tradeEval.willAccept ? 'Kabul' : 'Ret'} ({tradeEval.score >= 0 ? `+${tradeEval.score}` : tradeEval.score})
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#2F2117]">Askeri Geçiş İzni:</span>
                          <span className={`font-semibold ${accessEval.willAccept ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                            {accessEval.willAccept ? 'Kabul' : 'Ret'} ({accessEval.score >= 0 ? `+${accessEval.score}` : accessEval.score})
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#2F2117]">Savunma İttifakı:</span>
                          <span className={`font-semibold ${allyEval.willAccept ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                            {allyEval.willAccept ? 'Kabul' : 'Ret'} ({allyEval.score >= 0 ? `+${allyEval.score}` : allyEval.score})
                          </span>
                        </div>
                        <div className="text-[10px] text-[#6B573F] pt-1 border-t border-[#B89C6E]">
                          İttifak kalemleri: {allyEval.factors.map((f) => `${f.label} ${f.value >= 0 ? `+${f.value}` : f.value}`).join(' · ')}
                        </div>
                        <div className="flex justify-between pt-0.5">
                          <span className="text-[#2F2117]">Saldırmazlık / Garanti:</span>
                          <span className="text-[#6B573F] font-mono">
                            {napEval.willAccept ? 'Kabul' : 'Ret'} ({napEval.score}) · {guarEval.willAccept ? 'Kabul' : 'Ret'} ({guarEval.score})
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#B89C6E]">
                    {!atWar && (
                      <>
                        <button
                          disabled={ordersRem < 1 || player.treasury < 40}
                          onClick={() => onDiplomaticAction(n.id, 'improve_relations')}
                          className="px-2 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[10.5px] font-medium text-[#2F2117] cursor-pointer whitespace-nowrap"
                        >
                          İlişki (+16)
                        </button>
                        <button
                          disabled={ordersRem < 1}
                          onClick={() => onDiplomaticAction(n.id, 'trade_agreement')}
                          className={`px-2 py-1 border rounded-lg text-[10.5px] font-medium cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                            rel?.tradeAgreement
                              ? 'bg-[#4F7A3E] border-[#7CC09B] text-[#2F2117]'
                              : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:bg-[#E2D3AE]'
                          }`}
                        >
                          Ticaret
                        </button>
                        <button
                          disabled={ordersRem < 1}
                          onClick={() => onDiplomaticAction(n.id, 'military_access')}
                          className={`px-2 py-1 border rounded-lg text-[10.5px] font-medium cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                            rel?.militaryAccess
                              ? 'bg-[#3E6696] border-[#7C9EC0] text-[#2F2117]'
                              : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:bg-[#E2D3AE]'
                          }`}
                        >
                          Askeri Geçiş
                        </button>
                        <button
                          disabled={ordersRem < 1 || napValid}
                          onClick={() => onDiplomaticAction(n.id, 'non_aggression')}
                          className={`px-2 py-1 border rounded-lg text-[10.5px] font-medium cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                            napValid
                              ? 'bg-[#4F7A3E] border-[#7CC09B] text-[#2F2117]'
                              : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:bg-[#E2D3AE]'
                          }`}
                        >
                          Saldırmazlık
                        </button>
                        <button
                          disabled={ordersRem < 1}
                          onClick={() => onDiplomaticAction(n.id, 'alliance')}
                          data-tip={`Müttefikleriniz: ${getAllianceCount(player)}/${getMaxAllies(player)} (sınır prestijle artar: 25, 55 ve 90 prestijde).\nMüttefik savaşa çağırdığında reddederseniz ittifak bozulur ve 12 prestij kaybedersiniz.`}
                          className={`px-2 py-1 border rounded-lg text-[10.5px] font-medium cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                            rel?.alliance
                              ? 'bg-[#3E6696] border-[#7C9EC0] text-[#2F2117]'
                              : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:bg-[#E2D3AE]'
                          }`}
                        >
                          İttifak
                        </button>
                        <button
                          disabled={ordersRem < 1}
                          onClick={() => onDiplomaticAction(n.id, 'guarantee')}
                          className={`px-2 py-1 border rounded-lg text-[10.5px] font-medium cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                            rel?.guarantee
                              ? 'bg-[#3E6696] border-[#7C9EC0] text-[#2F2117]'
                              : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:bg-[#E2D3AE]'
                          }`}
                        >
                          Garanti
                        </button>
                        <button
                          disabled={ordersRem < 1}
                          onClick={() => onDiplomaticAction(n.id, 'embargo')}
                          className={`px-2 py-1 border rounded-lg text-[10.5px] font-medium cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                            rel?.embargo
                              ? 'bg-[#9A6E22] border-[#C0A57C] text-[#FBF5E6]'
                              : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:bg-[#E2D3AE]'
                          }`}
                        >
                          Ambargo
                        </button>
                        {(nThreat >= THREAT_COALITION_JOIN_THRESHOLD || playerInCoalitionAgainstN) && (
                          <button
                            disabled={ordersRem < 1}
                            onClick={() => onDiplomaticAction(n.id, 'join_coalition')}
                            className={`px-2 py-1 border rounded-lg text-[10.5px] font-semibold cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                              playerInCoalitionAgainstN
                                ? 'bg-[#8E2B1E] border-[#5A1A10] text-[#FBF5E6]'
                                : 'bg-[#F5E0B5] border-[#A8843A] text-[#87590F] hover:bg-[#EBD09B]'
                            }`}
                          >
                            {playerInCoalitionAgainstN ? 'Koalisyondan Çık' : 'Koalisyona Katıl'}
                          </button>
                        )}
                        <button
                          onClick={() => openWarModal(n.id)}
                          className="px-2.5 py-1 bg-[#EED6C9] hover:bg-[#8E2B1E] border border-[#A6402F] text-[#8E2B1E] hover:text-[#FBF5E6] rounded-lg text-[10.5px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                        >
                          Savaş ve Gerekçe
                        </button>
                      </>
                    )}
                    {atWar && (
                      <button
                        onClick={() => {
                          const wInfo = getNationActiveWar(state, player.id, n.id);
                          if (wInfo) openPeaceModal(wInfo.war.id);
                        }}
                        className="px-3 py-1 bg-[#E6D9B8] hover:bg-[#E2D3AE] text-[#2F2117] border border-[#CDB78C] font-semibold rounded-lg text-[10.5px] cursor-pointer whitespace-nowrap"
                      >
                        Barış Masası
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* War Declaration & Casus Belli Modal */}
      {warTarget && warPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#D8C8A2]/65 p-4">
          <div className="w-full max-w-2xl atlas-panel-elevated rounded-lg p-5 space-y-4 max-h-[88vh] overflow-y-auto text-[#2F2117]">
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-[#B89C6E]">
              <div>
                <div className="text-xs font-semibold text-[#87590F]">Diplomatik Gerekçe ve Savaş İlanı</div>
                <h2 className="font-display text-xl font-bold text-[#8E2B1E]">{warTarget.name}</h2>
              </div>
              <button onClick={() => setWarModalTargetId(null)} className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer" aria-label="Kapat">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#2F2117]">Savaş Sebebi (Casus Belli) Seçin</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {([...PREPARABLE_CASUS_BELLI_LIST, 'unprovoked_aggression', 'coalition_war'] as CasusBelliId[]).map((cbId) => {
                  const def = CASUS_BELLI_DEFS[cbId];
                  const readyClaim = justifications.find((j) => j.targetNationId === warTarget.id && j.cbId === cbId && j.ready);
                  const activeClaim = justifications.find((j) => j.targetNationId === warTarget.id && j.cbId === cbId && !j.ready);
                  const selected = selectedCbId === cbId;
                  return (
                    <button
                      key={cbId}
                      onClick={() => setSelectedCbId(cbId)}
                      className={`p-3 text-left rounded-lg border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#E6D9B8] border-[#CDB78C] text-[#2F2117]'
                          : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:border-[#B89C6E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${selected ? 'text-[#2F2117]' : 'text-[#8E2B1E]'}`}>{def.shortLabel}</span>
                        <span className={`text-[10.5px] font-mono font-semibold ${
                          selected
                            ? 'text-[#87590F]'
                            : readyClaim
                            ? 'text-[#2E6B3A]'
                            : activeClaim
                            ? 'text-[#2C5A8E]'
                            : 'text-[#6B573F]'
                        }`}>
                          {readyClaim ? 'Hazır' : activeClaim ? `${activeClaim.turnsRemaining} mevsim` : def.prepTurns > 0 ? `${def.prepTurns}m / ${def.prepGold}A` : 'Anlık'}
                        </span>
                      </div>
                      <p className={`text-[11px] mt-1 leading-snug ${selected ? 'text-[#2F2117]' : 'text-[#6B573F]'}`}>{def.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Impact Preview & Defenders */}
            <div className="atlas-well p-3.5 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#8E2B1E]">
                  {warPreview.isPrepared ? 'Hazır Gerekçe / Koalisyon Bedeli' : 'Hazırlıksız Ani Saldırı Cezası'}
                </span>
                <span className="text-[11px] text-[#6B573F] font-medium">
                  Eyalet Barış Maliyeti: x{warPreview.provinceCostMult.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="bg-[#F0E6CB] border border-[#B89C6E] rounded-lg p-2">
                  <div className="text-[10px] text-[#6B573F]">İstikrar</div>
                  <div className={`font-mono font-bold ${warPreview.stabilityDelta < -5 ? 'text-[#8E2B1E]' : 'text-[#87590F]'}`}>
                    {warPreview.stabilityDelta >= 0 ? `+${warPreview.stabilityDelta}` : warPreview.stabilityDelta}
                  </div>
                </div>
                <div className="bg-[#F0E6CB] border border-[#B89C6E] rounded-lg p-2">
                  <div className="text-[10px] text-[#6B573F]">Meşruiyet</div>
                  <div className={`font-mono font-bold ${warPreview.legitimacyDelta < -4 ? 'text-[#8E2B1E]' : 'text-[#2F2117]'}`}>
                    {warPreview.legitimacyDelta >= 0 ? `+${warPreview.legitimacyDelta}` : warPreview.legitimacyDelta}
                  </div>
                </div>
                <div className="bg-[#F0E6CB] border border-[#B89C6E] rounded-lg p-2">
                  <div className="text-[10px] text-[#6B573F]">Ordu Sadakati</div>
                  <div className={`font-mono font-bold ${warPreview.militaryLoyaltyDelta < 0 ? 'text-[#8E2B1E]' : 'text-[#2E6B3A]'}`}>
                    {warPreview.militaryLoyaltyDelta >= 0 ? `+${warPreview.militaryLoyaltyDelta}` : warPreview.militaryLoyaltyDelta}
                  </div>
                </div>
                <div className="bg-[#F0E6CB] border border-[#B89C6E] rounded-lg p-2">
                  <div className="text-[10px] text-[#6B573F]">Küresel Tehdit</div>
                  <div className={`font-mono font-bold ${warPreview.threatDelta >= 15 ? 'text-[#8E2B1E]' : 'text-[#87590F]'}`}>
                    +{warPreview.threatDelta}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#B89C6E] space-y-1">
                <div className="text-[11px] font-bold text-[#2F2117]">Savaşa Katılacak Müttefikler ve Garantörler</div>
                {warPreview.incomingDefenders.length === 0 ? (
                  <div className="text-[11px] text-[#6B573F]">Hedefi savunmaya katılacak dış ülke yok.</div>
                ) : (
                  <div className="text-[11px] font-semibold text-[#8E2B1E]">
                    {warPreview.incomingDefenders
                      .map((d) => `${state.nations[d.nationId]?.shortName} (${d.reason})`)
                      .join(' · ')}
                  </div>
                )}
                {warPreview.attackerAlliesEligible.length > 0 && (
                  <label className="flex items-center gap-2 pt-1 text-[11px] font-medium text-[#2C5A8E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={callAllies}
                      onChange={(e) => setCallAllies(e.target.checked)}
                      className="accent-[#4A3A2A]"
                    />
                    <span>
                      Müttefiklerimizi savaşa çağır ({warPreview.attackerAlliesEligible.map((id) => state.nations[id]?.shortName).join(', ')})
                    </span>
                  </label>
                )}
              </div>

              <div className="pt-2 border-t border-[#B89C6E] text-[11px] flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#2F2117]">Sefer Erişim Yolu:</span>
                <span className={`font-semibold ${warPreview.reachability.reachable ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                  {[
                    warPreview.reachability.viaLand ? 'Kara Sınırı / Askeri Geçiş Mevcut' : '',
                    warPreview.reachability.viaSea ? 'Deniz Çıkarması Mümkün' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Kara Sınırı ve Deniz/Liman Bağlantısı Yok'}
                </span>
              </div>

              {warPreview.blockedReason && (
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#8E2B1E] pt-1">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>{warPreview.blockedReason}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {warPreview.def.prepTurns > 0 && !warPreview.preparedJustification && (
                <button
                  disabled={ordersRem < 1 || player.treasury < warPreview.def.prepGold || justifications.some((j) => j.targetNationId === warTarget.id)}
                  onClick={() => {
                    onStartJustification(warTarget.id, selectedCbId);
                    setWarModalTargetId(null);
                  }}
                  className="px-4 py-2 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[#2F2117] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Hak İddiası Hazırla ({warPreview.def.prepTurns} Mevsim · {warPreview.def.prepGold}A)
                </button>
              )}
              <button
                disabled={!warPreview.canDeclare || ordersRem < 1}
                onClick={() => {
                  onDeclareWarCB(warTarget.id, selectedCbId, callAllies);
                  setWarModalTargetId(null);
                }}
                className="px-4 py-2 bg-[#8E2B1E] hover:bg-[#7A2418] disabled:opacity-35 text-[#FBF5E6] border border-[#5A1A10] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap flex items-center gap-1.5"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>{warPreview.isPrepared ? 'Haklı Savaş İlan Et (1 Emir)' : 'Bedeli Ödeyip Anında Savaş Aç'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Score-Based Peace Treaty Modal */}
      {peaceWar && peaceEnemy && peaceEval && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#D8C8A2]/65 p-4">
          <div className="w-full max-w-4xl atlas-panel-elevated rounded-lg p-5 space-y-4 max-h-[90vh] overflow-y-auto text-[#2F2117]">
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-[#B89C6E]">
              <div>
                <div className="text-xs font-semibold text-[#87590F]">Skor Puanlı Barış Antlaşması Masası</div>
                <h2 className="font-display text-xl font-bold text-[#8E2B1E]">
                  {player.shortName} — {peaceEnemy.name} {peaceEval.separatePeace ? 'Ayrı Barışı' : 'Antlaşması'}
                </h2>
              </div>
              <button onClick={() => setPeaceModalWarId(null)} className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer" aria-label="Kapat">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
              {/* Left: Selectable Terms */}
              <div className="lg:col-span-7 space-y-3">
                {peaceEval.separatePeace && (
                  <div className="rounded-md border border-[#8E2B1E] bg-[#F3D9CF] px-3 py-2 text-[11.5px] text-[#5A1A12]">
                    <b>Ayrı barış.</b> Bu savaşın lideri değilsiniz: yalnız kendiniz için barış yapar, savaştan çıkarsınız. Talepleriniz katkı
                    payınızla sınırlı (en çok 1 yeni eyalet). Müttefiklerinizle ilişki 25 puan düşer; savaşın lideriyle ittifakınız bozulur.
                  </div>
                )}
                {peaceEval.shares.length > 1 && (
                  <div
                    className="atlas-well p-3 space-y-1"
                    data-tip="Savaş katkısı: kazanılan kara ve deniz muharebeleri, düşürülen kaleler ve işgaller. Barışta savaş skoru bu paylara göre bölünür; herkes kendi işgal ettiği eyaleti daha ucuza ister."
                  >
                    <div className="font-bold text-[#8E2B1E]">Savaş Katkısı ve Paylar</div>
                    {peaceEval.shares.map((x) => (
                      <div key={x.nationId} className="flex justify-between tabular-nums">
                        <span>{state.nations[x.nationId]?.shortName}{x.nationId === player.id ? ' (siz)' : ''}</span>
                        <span>%{Math.round(x.share * 100)} · {Math.round(x.points)} puan</span>
                      </div>
                    ))}
                    <div className="text-[10.5px] text-[#6B573F]">Size düşen skor: {peaceEval.myBudget}</div>
                  </div>
                )}
                <div className="atlas-well p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#8E2B1E]">Eyalet Devri Talepleri</span>
                    <button
                      onClick={() =>
                        setPeaceTerms({
                          demandProvinceIds: [],
                          warReparations: false,
                          goldIndemnity: 0,
                          tradeConcession: false,
                          humiliate: false,
                          enforceReform: false,
                        })
                      }
                      className="text-[11px] font-semibold text-[#2C5A8E] hover:underline cursor-pointer"
                    >
                      Beyaz Barış (Temizle)
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {peaceEnemyProvs.map((p) => {
                      const occBy = p.controllerId && p.controllerId !== p.ownerId ? p.controllerId : null;
                      const allyOcc = !!occBy && occBy !== player.id && !peaceEval.separatePeace && peaceEval.shares.some((x) => x.nationId === occBy);
                      const claimant = allyOcc ? occBy! : player.id;
                      const cost = adjustForOccupation(getProvincePeaceCost(state, p, claimant, allyOcc ? undefined : peaceWar.casusBelliId), p, claimant);
                      const checked = allyOcc ? !!peaceTerms.allyDemands?.[occBy!]?.includes(p.id) : peaceTerms.demandProvinceIds.includes(p.id);
                      const occupied = p.controllerId === player.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() =>
                            setPeaceTerms((prev) => {
                              if (allyOcc) {
                                const cur = prev.allyDemands?.[occBy!] ?? [];
                                return { ...prev, allyDemands: { ...(prev.allyDemands ?? {}), [occBy!]: checked ? cur.filter((x) => x !== p.id) : [...cur, p.id] } };
                              }
                              return {
                                ...prev,
                                demandProvinceIds: checked ? prev.demandProvinceIds.filter((x) => x !== p.id) : [...prev.demandProvinceIds, p.id],
                              };
                            })
                          }
                          className={`w-full px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer ${
                            checked
                              ? 'bg-[#E6D9B8] border-[#CDB78C] text-[#2F2117]'
                              : 'bg-[#F0E6CB] border-[#B89C6E] text-[#2F2117] hover:border-[#B89C6E]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-3.5 h-3.5 rounded-md flex items-center justify-center border ${checked ? 'bg-[#B8862F] border-[#B8862F] text-[#2F2117]' : 'border-[#B89C6E] bg-[#E2D3AE]'}`}>
                              {checked && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span className="truncate font-medium">
                              {p.isCapital ? '★ ' : ''}{p.name}
                            </span>
                            {p.isCoreOf.includes(player.id) && (
                              <span className="text-[10px] font-semibold text-[#2C5A8E]" data-tip="Bu eyalet sizin asli toprağınız: gerekçe sınırına sayılmaz, alınınca hızlı bütünleşir.">asli toprak</span>
                            )}
                            <span className={`text-[10.5px] ${
                              checked
                                ? 'text-[#2F2117]'
                                : occupied
                                ? 'text-[#2E6B3A] font-semibold'
                                : 'text-[#6B573F]'
                            }`}>
                              {occupied ? 'İşgal Altında' : allyOcc ? `${state.nations[occBy!]?.shortName} işgalinde → ona` : occBy ? 'Başkasının işgalinde' : 'İşgal Dışı'}
                            </span>
                          </div>
                          <span className={`font-mono tabular-nums font-semibold shrink-0 ${checked ? 'text-[#87590F]' : 'text-[#87590F]'}`}>{cost} Puan</span>
                        </button>
                      );
                    })}
                  </div>
                  <div
                    className="text-[11px] text-[#6B573F]"
                    data-tip="Savaş gerekçeniz kaç eyalet isteyebileceğinizi belirler. Kendi asli topraklarınız bu sınıra sayılmaz. Alınan eyalet yıllarca tam verim vermez ve huzursuz olur."
                  >
                    {peaceEval.provinceCapLabel}: en çok <b>{peaceEval.provinceCap}</b> yeni eyalet istenebilir (asli topraklarınız hariç).
                  </div>
                </div>

                {!peaceEval.separatePeace && <div className="atlas-well p-3 space-y-2">
                  <div className="font-bold text-[#8E2B1E]">Devletin Geleceği</div>
                  {([
                    {
                      key: 'annexAll' as const,
                      label: `${peaceEnemy.shortName} devletini tamamen ilhak et`,
                      tip: 'Bütün eyaletler sizin olur; devlet tarihten silinir. Çok büyük tehdit yaratır ve yeni topraklar sıfırdan bütünleşir.\nKoşullar: en çok 4 eyaletli devlet, bütün eyaletleri işgal altında, savaş skoru en az +75.',
                      check: peaceEval.annexAllCheck,
                    },
                    {
                      key: 'vassalize' as const,
                      label: `${peaceEnemy.shortName} devletini uydu devlet yap`,
                      tip: 'Devlet yaşar ama size bağlanır: vergi gelirinin %15\'ini haraç öder, savaşlarınıza sizin yanınızda girer, kendi başına savaş açamaz. 10 yıl sonra ilişkiler iyiyse barışçıl yoldan ilhak edebilirsiniz.\nKoşullar: savaş skoru +50 ve başkent işgali (ya da +70).',
                      check: peaceEval.vassalizeCheck,
                    },
                  ]).map((opt) => {
                    const on = !!peaceTerms[opt.key];
                    return (
                      <label
                        key={opt.key}
                        data-tip={opt.tip}
                        className={`flex items-start gap-2 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg px-2.5 py-2 ${opt.check.ok || on ? 'cursor-pointer' : 'opacity-60'}`}
                      >
                        <input
                          type="checkbox"
                          className="accent-[#4A3A2A] mt-0.5"
                          checked={on}
                          disabled={!opt.check.ok && !on}
                          onChange={(e) =>
                            setPeaceTerms((prev) => ({
                              ...prev,
                              annexAll: opt.key === 'annexAll' ? e.target.checked : e.target.checked ? false : prev.annexAll,
                              vassalize: opt.key === 'vassalize' ? e.target.checked : e.target.checked ? false : prev.vassalize,
                            }))
                          }
                        />
                        <div className="min-w-0">
                          <div className="font-semibold">{opt.label}</div>
                          {!opt.check.ok && <div className="text-[10.5px] text-[#8E2B1E]">{opt.check.reasons.join(' ')}</div>}
                        </div>
                      </label>
                    );
                  })}
                </div>}

                <div className="atlas-well p-3 space-y-2">
                  <div className="font-bold text-[#8E2B1E]">Ekonomik, Ticari ve Siyasi Şartlar</div>
                  <div className="space-y-1.5">
                    <label className="flex items-center justify-between gap-2 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg px-2.5 py-2 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={peaceTerms.warReparations}
                          onChange={(e) => setPeaceTerms((prev) => ({ ...prev, warReparations: e.target.checked }))}
                          className="accent-[#4A3A2A]"
                        />
                        <span>{PEACE_TERM_META.warReparations.label}</span>
                      </div>
                      <span className="font-mono font-semibold text-[#87590F]">{PEACE_TERM_META.warReparations.scoreCost} Puan</span>
                    </label>

                    <div className="flex items-center justify-between gap-2 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg px-2.5 py-2">
                      <span>Acil Hazine Tazminatı</span>
                      <div className="flex items-center gap-1">
                        {[
                          { val: 0, label: 'Yok' },
                          { val: 120, label: '120A (10P)' },
                          { val: 260, label: '260A (22P)' },
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            onClick={() => setPeaceTerms((prev) => ({ ...prev, goldIndemnity: opt.val }))}
                            className={`px-2 py-0.5 rounded-lg border text-[10.5px] cursor-pointer ${
                              peaceTerms.goldIndemnity === opt.val
                                ? 'bg-[#E6D9B8] border-[#CDB78C] text-[#2F2117] font-semibold'
                                : 'bg-[#E2D3AE] border-[#B89C6E] text-[#2F2117] hover:bg-[#E2D3AE]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center justify-between gap-2 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg px-2.5 py-2 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={peaceTerms.tradeConcession}
                          onChange={(e) => setPeaceTerms((prev) => ({ ...prev, tradeConcession: e.target.checked }))}
                          className="accent-[#4A3A2A]"
                        />
                        <span>{PEACE_TERM_META.tradeConcession.label}</span>
                      </div>
                      <span className="font-mono font-semibold text-[#87590F]">{PEACE_TERM_META.tradeConcession.scoreCost} Puan</span>
                    </label>

                    <label className="flex items-center justify-between gap-2 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg px-2.5 py-2 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={peaceTerms.humiliate}
                          onChange={(e) => setPeaceTerms((prev) => ({ ...prev, humiliate: e.target.checked }))}
                          className="accent-[#4A3A2A]"
                        />
                        <span>{PEACE_TERM_META.humiliate.label}</span>
                      </div>
                      <span className="font-mono font-semibold text-[#87590F]">{PEACE_TERM_META.humiliate.scoreCost} Puan</span>
                    </label>

                    <label className="flex items-center justify-between gap-2 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg px-2.5 py-2 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={peaceTerms.enforceReform}
                          onChange={(e) => setPeaceTerms((prev) => ({ ...prev, enforceReform: e.target.checked }))}
                          className="accent-[#4A3A2A]"
                        />
                        <span>{PEACE_TERM_META.enforceReform.label}</span>
                      </div>
                      <span className="font-mono font-semibold text-[#87590F]">{PEACE_TERM_META.enforceReform.scoreCost} Puan</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right: Acceptance Calculation */}
              <div className="lg:col-span-5 atlas-well p-4 flex flex-col justify-between gap-4 tabular-nums">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#8E2B1E]">Antlaşma Dengesi</span>
                    <span className={`font-mono font-bold ${peaceEval.willAccept ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                      {peaceEval.willAccept ? 'Kabul Edilebilir' : 'Reddedilir'} ({peaceEval.aiAcceptScore >= 0 ? `+${peaceEval.aiAcceptScore}` : peaceEval.aiAcceptScore})
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px] pt-2 border-t border-[#B89C6E]">
                    {peaceEval.reasons.map((r) => (
                      <div key={r.label} className="flex justify-between">
                        <span className="text-[#6B573F]">{r.label}</span>
                        <span className={`font-mono font-bold ${r.value >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                          {r.value >= 0 ? `+${r.value}` : r.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-[#B89C6E] space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#6B573F]">Toplam Şart Puanı</span>
                      <span className="font-mono font-semibold text-[#2F2117]">{peaceEval.totalCost} Puan</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B573F]">Ateşkes Süresi</span>
                      <span className="font-mono text-[#2F2117]">{peaceEval.truceYears} Yıl ({state.year + peaceEval.truceYears}'e dek)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B573F]">Küresel Tehdit Artışı</span>
                      <span className="font-mono font-semibold text-[#87590F]">+{peaceEval.threatDelta}</span>
                    </div>
                  </div>

                  <p className={`text-[11px] leading-relaxed pt-1 font-medium ${peaceEval.willAccept ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                    {peaceEval.note}
                  </p>
                </div>

                <button
                  disabled={!peaceEval.willAccept}
                  onClick={() => {
                    onExecutePeace(peaceWar.id, peaceTerms);
                    setPeaceModalWarId(null);
                  }}
                  className="w-full py-2.5 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-35 text-[#2F2117] border border-[#CDB78C] font-semibold rounded-lg cursor-pointer flex items-center justify-center gap-2"
                >
                  <Handshake className="w-4 h-4" />
                  <span>Antlaşmayı İmzala ve Ateşkese Geç</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
