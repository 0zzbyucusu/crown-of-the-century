import React, { useMemo, useState } from 'react';
import {
  COLONY_EXPEDITION_COST,
  COLONY_INVEST_COST,
  COLONY_PACIFY_COST,
  SPY_OPERATIONS,
} from '../../core/data/empireEventsData';
import {
  ALL_DECISION_CARDS,
  getColonyContributionPreview,
  getNationNavalPower,
  getSpyOperationBreakdown,
} from '../../core/simulation';
import {
  ChronicleEvent,
  ColonyPolicy,
  GOOD_LABELS,
  SEASON_LABELS,
  SpyOperationType,
  WorldState,
} from '../../core/types';

interface EmpireIntelLayerProps {
  state: WorldState;
  onLaunchExpedition: (colonyId: string) => void;
  onInvestColony: (colonyId: string) => void;
  onPacifyColony: (colonyId: string) => void;
  onSetColonyPolicy: (colonyId: string, policy: ColonyPolicy) => void;
  onLaunchSpyMission: (targetNationId: string, opType: SpyOperationType) => void;
  onUpdateSpyBudget: (value: number) => void;
}

type EmpireTab = 'colonies' | 'intel' | 'chronicle';
type ChronicleFilter = 'all' | ChronicleEvent['category'];

const POLICY_LABELS: Record<ColonyPolicy, string> = {
  extract: 'Sömürü',
  develop: 'Geliştirme',
  autonomy: 'Özerk',
};

const CHRONICLE_FILTERS: Array<{ id: ChronicleFilter; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'tarih', label: 'Tarih' },
  { id: 'politika', label: 'Politika' },
  { id: 'ekonomi', label: 'Ekonomi' },
  { id: 'toplum', label: 'Toplum' },
  { id: 'somurge', label: 'Sömürge' },
  { id: 'istihbarat', label: 'İstihbarat' },
];

const CAT_LABEL: Record<ChronicleEvent['category'], string> = {
  tarih: 'Tarih',
  politika: 'Politika',
  ekonomi: 'Ekonomi',
  toplum: 'Toplum',
  savas: 'Savaş',
  diplomasi: 'Diplomasi',
  somurge: 'Sömürge',
  istihbarat: 'İstihbarat',
};

export const EmpireIntelLayer: React.FC<EmpireIntelLayerProps> = ({
  state,
  onLaunchExpedition,
  onInvestColony,
  onPacifyColony,
  onSetColonyPolicy,
  onLaunchSpyMission,
  onUpdateSpyBudget,
}) => {
  const [tab, setTab] = useState<EmpireTab>('colonies');
  const [chronicleFilter, setChronicleFilter] = useState<ChronicleFilter>('all');
  const player = state.nations[state.playerNationId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const navalPower = getNationNavalPower(player);

  const targetCandidates = useMemo(() => {
    return Object.values(state.nations)
      .filter((n) => n.id !== player.id)
      .sort((a, b) => b.prestige - a.prestige);
  }, [state.nations, player.id]);

  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    () => targetCandidates[0]?.id ?? 'gbr'
  );
  const target = state.nations[selectedTargetId] ?? targetCandidates[0];

  const colonies = useMemo(() => {
    return Object.values(state.colonies ?? {}).sort((a, b) => {
      const rank = (c: typeof a) => (c.ownerId === player.id ? 0 : c.ownerId === null ? 1 : 2);
      return rank(a) - rank(b) || b.tradeValue - a.tradeValue;
    });
  }, [state.colonies, player.id]);

  const ownedColonies = colonies.filter((c) => c.ownerId === player.id && c.progress >= 100);
  const activeExpeditions = colonies.filter((c) => c.ownerId === player.id && c.progress < 100);
  const activeMissions = player.activeSpyMissions ?? [];
  const totalColonyIncome = ownedColonies.reduce(
    (sum, c) => sum + getColonyContributionPreview(c, navalPower).treasuryEst,
    0
  );

  const filteredChronicle = useMemo(() => {
    return state.chronicle.filter((ev) => chronicleFilter === 'all' || ev.category === chronicleFilter);
  }, [state.chronicle, chronicleFilter]);

  const relevantChains = useMemo(() => {
    return ALL_DECISION_CARDS.filter((d) => !d.nationId || d.nationId === player.id);
  }, [player.id]);

  const decisionHistory = player.decisionHistory ?? {};
  const spyBudget = player.spyBudget ?? 25;
  const spyUpkeep = Math.round(spyBudget * 0.55);

  return (
    <div className="h-full w-full flex flex-col bg-[#E6D9B8] text-[#2F2117] overflow-hidden">
      {/* Header & Tabs */}
      <div className="shrink-0 px-4 py-2.5 bg-[#F0E6CB] border-b-2 border-[#B89C6E] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold text-[#8E2B1E] whitespace-nowrap">
            İmparatorluk, Sömürge ve İstihbarat
          </h1>
          <div className="text-[11px] text-[#6B573F] font-mono tabular-nums whitespace-nowrap">
            {ownedColonies.length} Sömürge (+{totalColonyIncome}A/m) · {activeExpeditions.length} Sefer · Donanma {navalPower} · {activeMissions.length} Ajan · Emir {ordersRem}
          </div>
        </div>
        <div className="flex items-center gap-1 p-0.5 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg">
          {([
            { id: 'colonies', label: 'Sömürgecilik' },
            { id: 'intel', label: 'İstihbarat' },
            { id: 'chronicle', label: 'Tarih Kronolojisi' },
          ] as Array<{ id: EmpireTab; label: string }>).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {tab === 'colonies' && (
          <div className="max-w-6xl mx-auto space-y-4">
            <div className="atlas-panel px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B573F]">
              <div className="space-y-0.5">
                <div className="text-[#8E2B1E] font-semibold">Sömürge Ekonomisi ve Donanma Bağlantısı</div>
                <div>
                  Tamamlanan sömürgeler kauçuk ve petrol dahil kaynaklarını doğrudan ulusal üretime katar. Donanma gücünüz ({navalPower}) keşif sefer hızına +{Math.min(12, Math.floor(navalPower / 35))}%/mevsim katkı verir.
                </div>
              </div>
              <span className="font-mono font-semibold tabular-nums text-[#87590F]">
                Sefer {COLONY_EXPEDITION_COST}A · Yatırım {COLONY_INVEST_COST}A · Bastırma {COLONY_PACIFY_COST}A
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {colonies.map((col) => {
                const owner = col.ownerId ? state.nations[col.ownerId] : null;
                const isMine = col.ownerId === player.id;
                const isForeign = !!col.ownerId && !isMine;
                const ownerNav = owner ? getNationNavalPower(owner) : navalPower;
                const preview = getColonyContributionPreview(col, ownerNav);
                const statusText = !col.ownerId
                  ? 'Sahipsiz'
                  : col.progress < 100
                    ? `Seferde %${col.progress} (+%${preview.expeditionGain}/m)`
                    : `Kontrolde Sv.${col.level}`;
                const resLine = Object.entries(col.resources)
                  .map(([gid, val]) => `${GOOD_LABELS[gid as keyof typeof GOOD_LABELS] ?? gid} +${val}`)
                  .join(' · ');
                const hasStrategic = Boolean(col.resources.rubber || col.resources.oil);

                return (
                  <div
                    key={col.id}
                    className="atlas-panel p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#8E2B1E] truncate">{col.name}</div>
                          <div className="text-[11px] text-[#6B573F]">
                            {col.region} · {statusText}
                            {owner ? ` · ${owner.shortName}` : ''}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono font-bold tabular-nums text-[#87590F] shrink-0">
                          ~+{preview.treasuryEst}A/m
                        </span>
                      </div>

                      <div className={`text-[11px] font-medium ${hasStrategic ? 'text-[#2C5A8E]' : 'text-[#2F2117]'}`}>
                        {resLine}
                      </div>
                      <div className="text-[11px] text-[#6B573F] tabular-nums">
                        {col.importance} · Direniş %{col.nativeResistance} · Huzursuzluk %{col.unrest}
                      </div>
                      {isMine && (
                        <div className="text-[10px] text-[#6B573F] leading-snug">
                          Politika etkisi: {preview.policyNote}
                        </div>
                      )}

                      {col.ownerId && (
                        <div className="h-1.5 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg overflow-hidden mt-1">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${col.progress}%`,
                              backgroundColor: isMine ? '#8A5A10' : owner?.color ?? '#64748B',
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {!col.ownerId && (
                      <button
                        disabled={player.treasury < COLONY_EXPEDITION_COST || ordersRem < 1}
                        onClick={() => onLaunchExpedition(col.id)}
                        className="w-full py-1.5 px-3 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#CDB78C] text-[#2F2117] text-xs font-semibold rounded-lg cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        Sefer Başlat ({COLONY_EXPEDITION_COST}A · 1 Emir)
                      </button>
                    )}

                    {isMine && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1 bg-[#E2D3AE] p-0.5 rounded-lg border border-[#B89C6E]">
                          {(['extract', 'develop', 'autonomy'] as ColonyPolicy[]).map((pol) => (
                            <button
                              key={pol}
                              disabled={ordersRem < 1 && col.policy !== pol}
                              onClick={() => onSetColonyPolicy(col.id, pol)}
                              className={`flex-1 py-1 text-[10.5px] font-semibold rounded-lg cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                                col.policy === pol
                                  ? 'bg-[#E6D9B8] text-[#2F2117]'
                                  : 'text-[#6B573F] hover:text-[#2F2117]'
                              }`}
                            >
                              {POLICY_LABELS[pol]}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            disabled={player.treasury < COLONY_INVEST_COST || ordersRem < 1 || (col.progress >= 100 && col.level >= 3)}
                            onClick={() => onInvestColony(col.id)}
                            className="py-1.5 px-2 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[11px] text-[#2F2117] font-semibold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {col.progress < 100 ? `İlerlet (${COLONY_INVEST_COST}A)` : col.level >= 3 ? 'Maks. Seviye' : `Geliştir (${COLONY_INVEST_COST}A)`}
                          </button>
                          <button
                            disabled={player.treasury < COLONY_PACIFY_COST || ordersRem < 1}
                            onClick={() => onPacifyColony(col.id)}
                            className="py-1.5 px-2 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[11px] text-[#2F2117] font-semibold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            Bastır ({COLONY_PACIFY_COST}A)
                          </button>
                        </div>
                      </div>
                    )}

                    {isForeign && (
                      <div className="text-[11px] text-[#6B573F] pt-1 border-t border-[#B89C6E]">
                        {owner?.name} nüfuz alanında.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'intel' && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Agency & Target Selection */}
            <div className="lg:col-span-5 space-y-4">
              <div className="atlas-panel p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#8E2B1E]">İstihbarat Teşkilatı Bütçesi</h2>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#87590F]">
                    %{spyBudget} · -{spyUpkeep}A/mevsim
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={spyBudget}
                  onChange={(e) => onUpdateSpyBudget(Number(e.target.value))}
                  className="w-full accent-[#8E2B1E] cursor-pointer"
                />
                <p className="text-[11px] text-[#6B573F]">
                  Yüksek bütçe dış operasyonların başarı şansını artırır, ifşa riskini düşürür ve yabancı casusların sızma etkisini zayıflatır.
                </p>
              </div>

              <div className="atlas-panel p-4 space-y-2.5">
                <h2 className="text-sm font-semibold text-[#8E2B1E]">Hedef Devlet</h2>
                <select
                  value={target?.id ?? ''}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="w-full bg-[#E2D3AE] border border-[#B89C6E] rounded-lg px-3 py-2 text-xs text-[#2F2117] font-medium outline-none focus:border-[#A6402F]"
                >
                  {targetCandidates.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} — Sızma %{player.intelNetwork?.[n.id] ?? 0}
                    </option>
                  ))}
                </select>

                {target && (
                  <div className="pt-2 border-t border-[#B89C6E] space-y-1.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[#6B573F]">Sızma Ağı</span>
                      <span className="font-mono font-bold text-[#87590F]">
                        %{player.intelNetwork?.[target.id] ?? 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B573F]">Tahmini Hazine</span>
                      <span className="font-mono text-[#2F2117] font-medium">
                        {(player.intelNetwork?.[target.id] ?? 0) >= 20 ? Math.round(target.treasury) : 'Bilinmiyor (%20+ sızma)'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B573F]">İstikrar / Darbe Riski</span>
                      <span className="font-mono text-[#2F2117] font-medium">
                        {(player.intelNetwork?.[target.id] ?? 0) >= 35
                          ? `%${target.stability} / %${target.coupRisk ?? 0}`
                          : 'Bilinmiyor (%35+ sızma)'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B573F]">Ordu Sadakati</span>
                      <span className="font-mono text-[#2F2117] font-medium">
                        {(player.intelNetwork?.[target.id] ?? 0) >= 45
                          ? `%${target.militaryLoyalty ?? 60}`
                          : 'Bilinmiyor (%45+ sızma)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="atlas-panel p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#8E2B1E]">Aktif Görevler</h2>
                  <span className="text-[11px] font-mono tabular-nums text-[#6B573F]">{activeMissions.length}</span>
                </div>
                {activeMissions.length === 0 ? (
                  <p className="text-xs text-[#6B573F]">Şu anda sahada aktif ajan görevi bulunmuyor.</p>
                ) : (
                  <div className="space-y-2">
                    {activeMissions.map((m) => {
                      const opDef = SPY_OPERATIONS.find((o) => o.id === m.type);
                      const tNat = state.nations[m.targetNationId];
                      return (
                        <div
                          key={m.id}
                          className="px-3 py-2 atlas-well flex items-center justify-between gap-2 text-xs tabular-nums"
                        >
                          <div className="min-w-0">
                            <div className="text-[#2F2117] font-semibold truncate">
                              Ajan {m.agentName} · {opDef?.label ?? m.type}
                            </div>
                            <div className="text-[10.5px] text-[#6B573F]">
                              {tNat?.shortName ?? 'İç Güvenlik'} · Başarı %{m.successChance}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-[11px] text-[#87590F] shrink-0">
                            {m.turnsRemaining}/{m.totalTurns}m
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Operations with full risk/impact breakdown */}
            <div className="lg:col-span-7 atlas-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#8E2B1E]">
                  Gizli Operasyonlar {target ? `· ${target.shortName}` : ''}
                </h2>
                <span className="text-[11px] text-[#6B573F] font-mono tabular-nums">Her görev: 1 Emir</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SPY_OPERATIONS.map((op) => {
                  const bd = getSpyOperationBreakdown(
                    player,
                    op.id === 'counter_espionage' ? player : target,
                    op.id
                  );
                  const disabled = player.treasury < op.cost || ordersRem < 1 || (!target && op.id !== 'counter_espionage');
                  return (
                    <div
                      key={op.id}
                      className="atlas-well p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#8E2B1E]">{op.label}</span>
                          <span className="text-[11px] font-mono font-bold tabular-nums text-[#2E6B3A]">
                            %{bd.chance} başarı
                          </span>
                        </div>
                        <div className="text-[11px] text-[#2F2117] leading-relaxed">{op.summary}</div>
                        <div className="text-[10px] text-[#2C5A8E] font-medium leading-snug">{bd.impactNote}</div>
                        <div className="text-[10px] text-[#6B573F] tabular-nums">
                          Taban {bd.baseChance} · Sızma +{bd.infilBonus} · Dışişleri {bd.dipMod >= 0 ? `+${bd.dipMod}` : bd.dipMod} · Bütçe {bd.budgetMod >= 0 ? `+${bd.budgetMod}` : bd.budgetMod}
                          {bd.targetDefense > 0 ? ` · Hedef savunma -${bd.targetDefense}` : ''}
                        </div>
                        <div className="text-[10.5px] font-mono font-semibold tabular-nums text-[#8E2B1E]">
                          {op.cost}A · {op.turns}m · İfşa riski %{bd.exposureRisk}
                          {bd.relationPenalty < 0 ? ` (${bd.relationPenalty} ilişki, -4 prestij)` : ''}
                        </div>
                      </div>
                      <button
                        disabled={disabled}
                        onClick={() => onLaunchSpyMission(target?.id ?? player.id, op.id)}
                        className="w-full py-1.5 px-3 bg-[#F0E6CB] hover:bg-[#E6D9B8] hover:text-[#2F2117] disabled:opacity-35 border border-[#A88A5C] rounded-lg text-xs font-semibold text-[#2F2117] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        Görevi Başlat
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'chronicle' && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Decision Chain Progress */}
            <div className="lg:col-span-5 atlas-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#8E2B1E]">Tarihi Olay Zincirleri</h2>
                <span className="text-[11px] font-mono tabular-nums text-[#6B573F]">
                  {Object.keys(decisionHistory).length} / {relevantChains.length}
                </span>
              </div>
              <p className="text-[10.5px] text-[#6B573F]">
                Tarihi olay kartlarıyla tetiklenen yönetim değişimleri, Faz 3&apos;teki tek seferlik gönüllü değişim hakkınızdan düşülmez.
              </p>
              <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
                {relevantChains.map((ev) => {
                  const chosenId = decisionHistory[ev.id];
                  const chosenLabel = ev.choices.find((c) => c.id === chosenId)?.label;
                  const unlocked =
                    !ev.requiresDecisionId ||
                    (decisionHistory[ev.requiresDecisionId] &&
                      (!ev.requiresChoiceId || decisionHistory[ev.requiresDecisionId] === ev.requiresChoiceId));
                  const hasRegimeChange = ev.choices.some((c) => Boolean(c.apply.government));
                  const prereqTitle = ev.requiresDecisionId
                    ? ALL_DECISION_CARDS.find((d) => d.id === ev.requiresDecisionId)?.title
                    : null;
                  return (
                    <div
                      key={ev.id}
                      className="px-3 py-2 atlas-well space-y-0.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-semibold truncate ${chosenId ? 'text-[#2E6B3A]' : unlocked ? 'text-[#2F2117]' : 'text-[#7A6650]'}`}>
                          {ev.title}
                        </span>
                        <span className="font-mono text-[10.5px] text-[#6B573F] shrink-0 tabular-nums">
                          {ev.yearMin}–{ev.yearMax}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[#6B573F]">
                        {ev.chainLabel ? `${ev.chainLabel} · ` : ''}
                        {chosenLabel
                          ? `Alınan: ${chosenLabel}`
                          : unlocked
                            ? 'Zaman aralığında tetiklenecek'
                            : prereqTitle
                              ? `Ön koşul: ${prereqTitle}`
                              : 'Önceki karar bekliyor'}
                      </div>
                      {hasRegimeChange && (
                        <div className="text-[10px] text-[#87590F] font-semibold">
                          Rejim değişimi içerebilir · Gönüllü değişim hakkını yakmaz
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Searchable/Filterable Chronicle Log */}
            <div className="lg:col-span-7 atlas-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#8E2B1E]">Devlet Kronolojisi</h2>
                <div className="flex items-center gap-1 flex-wrap">
                  {CHRONICLE_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setChronicleFilter(f.id)}
                      className={`px-2.5 py-1 text-[10.5px] font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                        chronicleFilter === f.id
                          ? 'bg-[#E6D9B8] text-[#2F2117]'
                          : 'bg-[#E2D3AE] text-[#6B573F] hover:text-[#2F2117] border border-[#B89C6E]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="divide-y divide-[#B89C6E] max-h-[60vh] overflow-y-auto pr-1">
                {filteredChronicle.length === 0 ? (
                  <p className="py-6 text-xs text-[#6B573F] text-center">Bu kategoride henüz kayıt yok.</p>
                ) : (
                  filteredChronicle.slice(0, 80).map((ev) => (
                    <div key={ev.id} className="py-2 flex items-start gap-3 text-xs">
                      <span className="font-mono font-semibold text-[10.5px] text-[#87590F] tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                        {ev.year} {SEASON_LABELS[ev.season]}
                      </span>
                      <div className="min-w-0">
                        <span className="text-[10.5px] text-[#6B573F] font-medium mr-2">{CAT_LABEL[ev.category]} ·</span>
                        <span className="text-[#2F2117]">{ev.text}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
