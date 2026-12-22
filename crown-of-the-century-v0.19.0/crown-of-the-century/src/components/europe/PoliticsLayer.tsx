import { NationalPathPanel } from './NationalPathPanel';
import React, { useMemo, useState } from 'react';
import { TerritoryPanel } from './TerritoryPanel';
import {
  CABINET_SLOTS,
  GOVERNMENT_PROFILES,
  getRulingOptionsForNation,
  LAW_FACTION_REACTIONS,
  LAW_GOV_COMPATIBILITY,
  TRAIT_BONUSES,
} from '../../core/data/politicsData';
import { LAW_CATEGORIES } from '../../core/data/referenceData';
import {
  calculateOrdersMax,
  computeElectionSupport,
  evaluateRulingTransition,
  getActiveRulingOption,
  getCharacterBonusSummary,
  getLivingDynastyHeirs,
  getMilitaryLoyalty,
  getNationPoliticalModifiers,
  VOLUNTARY_REGIME_CHANGE_LIMIT,
  COLLATERAL_HEIR_COST,
} from '../../core/simulation';
import {
  getCoalitionLockRemaining,
  getGovCoalitionClout,
  getHeadOfGovRule,
  getSlotCandidates,
  getSlotLockRemaining,
  getStrongestGovFaction,
  HEAD_OF_GOV_RULE_TEXT,
} from '../../core/government';
import {
  CabinetSlot,
  GovernmentType,
  IdeologyId,
  LawCategory,
  WorldState,
} from '../../core/types';

type PoliticsTab = 'cabinet' | 'factions' | 'laws';

interface PoliticsLayerProps {
  state: WorldState;
  onEnactLaw: (cat: LawCategory['id'], optId: string) => void;
  onAssignCabinet: (slot: CabinetSlot, charId: string | null) => void;
  onRewardChar: (charId: string) => void;
  onTreatChar: (charId: string) => void;
  onExileChar: (charId: string) => void;
  onPurgeChar: (charId: string) => void;
  onMarryChar: (charId: string, style: 'noble' | 'state') => void;
  onRecruitChar: () => void;
  onAppointHeir: () => void;
  onToggleFaction: (factionId: IdeologyId) => void;
  onCampaign: () => void;
  onCentralization: (value: number) => void;
  onSwitchRuling: (optionId: string) => void;
  onCancelTransition: () => void;
  onAnnexVassal?: (vassalId: string) => void;
}

const GOV_ORDER: GovernmentType[] = [
  'absolute_monarchy',
  'constitutional_monarchy',
  'republic',
  'empire',
];

const ROLE_LABELS: Record<string, string> = {
  ruler: 'Hükümdar / Lider',
  heir: 'Veliaht',
  minister: 'Devlet Adamı',
  general: 'General',
  admiral: 'Amiral',
  leader: 'Grup Lideri',
};

export const PoliticsLayer: React.FC<PoliticsLayerProps> = ({
  state,
  onAnnexVassal,
  onEnactLaw,
  onAssignCabinet,
  onRewardChar,
  onTreatChar,
  onExileChar,
  onPurgeChar,
  onMarryChar,
  onRecruitChar,
  onAppointHeir,
  onToggleFaction,
  onCampaign,
  onCentralization,
  onSwitchRuling,
  onCancelTransition,
}) => {
  const [tab, setTab] = useState<PoliticsTab>('cabinet');

  const player = state.nations[state.playerNationId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const activeOption = getActiveRulingOption(player);
  const activeGov = GOVERNMENT_PROFILES[player.government] ?? GOVERNMENT_PROFILES.absolute_monarchy;
  const rulingOptions = useMemo(() => getRulingOptionsForNation(player), [player]);
  const polMods = getNationPoliticalModifiers(player);
  const ordInfo = calculateOrdersMax(player);
  const livingChars = player.characters.filter((c) => c.alive && !c.exiled);
  const heirs = getLivingDynastyHeirs(player);
  const milLoyalty = getMilitaryLoyalty(player);
  const coupRisk = player.coupRisk ?? 0;
  const isRepublic = player.government === 'republic';
  const electionSupport = player.electionSupportPct ?? computeElectionSupport(player);
  const voluntaryUsed = player.voluntaryRegimeChangesUsed ?? 0;
  const voluntaryLeft = Math.max(0, VOLUNTARY_REGIME_CHANGE_LIMIT - voluntaryUsed);
  const historicalChanges = player.historicalRegimeChanges ?? 0;
  const pendingTrans = player.pendingRegimeTransition ?? null;
  const hogRule = getHeadOfGovRule(player);
  const coalitionClout = getGovCoalitionClout(player);
  const coalitionLock = getCoalitionLockRemaining(state, player);
  const strongestGov = getStrongestGovFaction(player);

  const factionNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const f of player.factions) m[f.id] = f.name.split(' ')[0];
    return m;
  }, [player.factions]);

  const evaluatedOptions = useMemo(
    () => rulingOptions.map((o) => evaluateRulingTransition(state, player, o.id)).filter(Boolean),
    [state, player, rulingOptions]
  );

  const ruler = livingChars.find((c) => c.role === 'ruler');
  const agingRuler = !isRepublic && !!ruler && ruler.age >= 60;
  const hasCrisis =
    agingRuler ||
    (!isRepublic && heirs.length === 0) ||
    (isRepublic && electionSupport < 50) ||
    coupRisk >= 60 ||
    milLoyalty < 45;

  return (
    <div className="h-full overflow-y-auto p-4 bg-[#E6D9B8] text-[#2F2117]">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Header & Tab Switcher */}
        <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b-2 border-[#B89C6E]">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#8E2B1E]">
              Politika, Hanedan, Kabine ve Rejim
            </h2>
            <p className="text-xs text-[#6B573F] tabular-nums">
              {activeOption.name} · {activeGov.label} · Gönüllü Değişim Hakkı {voluntaryLeft}/{VOLUNTARY_REGIME_CHANGE_LIMIT}
              {historicalChanges > 0 ? ` · Tarihi Değişim ${historicalChanges}` : ''} · Kalan Emir {ordersRem}/{ordInfo.total}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg">
            <button
              onClick={() => setTab('cabinet')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'cabinet' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Kabine ve Hanedan
            </button>
            <button
              onClick={() => setTab('factions')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'factions' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Gruplar ve Rejim
            </button>
            <button
              onClick={() => setTab('laws')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'laws' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Yasalar ve Anayasa
            </button>
          </div>
        </div>

        <TerritoryPanel state={state} onAnnexVassal={onAnnexVassal} />

        {/* Gelişmişlik düzeyi, reform, ulusal özellikler ve ulusal yol */}
        <NationalPathPanel state={state} />

        {/* Key Political Indicators */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 text-xs tabular-nums">
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">İstikrar</div>
            <div className={`font-mono text-base font-bold ${player.stability < 35 ? 'text-[#8E2B1E]' : 'text-[#2F2117]'}`}>
              %{player.stability}
            </div>
            <div className="text-[10px] text-[#6B573F] mt-0.5">Düşerse darbe ve isyan artar</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Meşruiyet</div>
            <div className={`font-mono text-base font-bold ${player.legitimacy < 40 ? 'text-[#8E2B1E]' : 'text-[#8E2B1E]'}`}>
              %{player.legitimacy}
            </div>
            <div className="text-[10px] text-[#6B573F] mt-0.5">Yüksekse +1 Emir verir</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Ordu Sadakati</div>
            <div className={`font-mono text-base font-bold ${milLoyalty < 45 ? 'text-[#8E2B1E]' : milLoyalty < 65 ? 'text-[#87590F]' : 'text-[#2E6B3A]'}`}>
              %{milLoyalty}
            </div>
            <div className="text-[10px] text-[#6B573F] mt-0.5">Komutan, bütçe ve silah</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Darbe Riski</div>
            <div className={`font-mono text-base font-bold ${coupRisk >= 60 ? 'text-[#8E2B1E]' : coupRisk >= 35 ? 'text-[#87590F]' : 'text-[#2E6B3A]'}`}>
              %{coupRisk}
            </div>
            <div className="text-[10px] text-[#6B573F] mt-0.5">%100 olursa oyun biter</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">
              {isRepublic ? `Seçim (${player.nextElectionYear ?? state.year + 4})` : 'Veliaht'}
            </div>
            <div className={`font-mono text-base font-bold ${
              isRepublic
                ? electionSupport < 50 ? 'text-[#8E2B1E]' : 'text-[#2E6B3A]'
                : heirs.length === 0 ? 'text-[#8E2B1E]' : 'text-[#2C5A8E]'
            }`}>
              {isRepublic ? `%${electionSupport}` : `${heirs.length} kişi`}
            </div>
            <div className="text-[10px] text-[#6B573F] mt-0.5">
              {isRepublic ? '%50 altı kayıp' : '0 ise taht sonlanır'}
            </div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Rejim Emir Etkisi</div>
            <div className={`font-mono text-base font-bold ${polMods.ordersMod >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
              {polMods.ordersMod >= 0 ? '+' : ''}{polMods.ordersMod}
            </div>
            <div className="text-[10px] text-[#6B573F] mt-0.5">
              Vergi {polMods.taxEffMod >= 0 ? '+' : ''}{polMods.taxEffMod}% · Bilim {polMods.researchMod >= 0 ? '+' : ''}{polMods.researchMod}
            </div>
          </div>
        </div>

        {/* Active Transition Progress Banner */}
        {pendingTrans && (
          <div className="bg-[#E2D3AE] border border-[#A8843A] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1 flex-1 min-w-[240px]">
              <div className="font-semibold text-[#8E2B1E]">
                Aktif Rejim Geçişi: {pendingTrans.targetName} · {GOVERNMENT_PROFILES[pendingTrans.targetGovernment]?.label}
              </div>
              <div className="text-[11px] text-[#2F2117] tabular-nums">
                Kalan süre: {pendingTrans.turnsRemaining} / {pendingTrans.totalTurns} mevsim · Geçiş süresince huzursuzluk (+1,1), Emir (-1), ordu sadakati (-10) ve darbe riski (+14) baskısı sürer.
              </div>
              <div className="w-full h-1.5 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg overflow-hidden mt-1.5">
                <div
                  className="h-full bg-[#9A6E22]"
                  style={{
                    width: `${Math.max(10, Math.round(((pendingTrans.totalTurns - pendingTrans.turnsRemaining) / pendingTrans.totalTurns) * 100))}%`,
                  }}
                />
              </div>
            </div>
            <button
              onClick={onCancelTransition}
              className="px-3 py-1.5 rounded-lg border border-[#5A1A10] bg-[#8E2B1E] hover:bg-[#7A2418] text-[#FBF5E6] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Geçişi İptal Et (-5 İstikrar · Hak İade Edilmez)
            </button>
          </div>
        )}

        {/* Active Survival Warning */}
        {hasCrisis && (
          <div className="bg-[#EED6C9] border border-[#A6402F] rounded-lg px-3.5 py-2.5 text-xs text-[#8E2B1E] font-medium space-y-1">
            {!isRepublic && heirs.length === 0 && (
              <div>Veraset Krizi: Yaşayan hanedan veliahtı yok{ruler ? ` ve hükümdar ${ruler.age} yaşında` : ''}. Hükümdar vefat ederse ana kol söner ve veraset krizi çıkar: yan koldan biri tahta geçer, meşruiyet, istikrar ve prestij ağır sarsılır, darbe riski artar. Hükümdarı ya da bir hanedan üyesini evlendirerek veliaht edinin.</div>
            )}
            {!isRepublic && heirs.length === 0 && (
              <button
                disabled={player.treasury < COLLATERAL_HEIR_COST || ordersRem < 2}
                onClick={onAppointHeir}
                className="mt-1 px-2.5 py-1 bg-[#E2D3AE] hover:bg-[#D3BF95] disabled:opacity-35 border border-[#A6402F] rounded-lg text-[11px] text-[#2F2117] font-semibold cursor-pointer disabled:cursor-not-allowed"
                title="Hanedanın yan kolundan yetişkin bir veliaht ilan eder (-10 meşruiyet, -3 istikrar)"
              >
                Yan Koldan Veliaht Belirle <span className="font-mono text-[#87590F]">{COLLATERAL_HEIR_COST}A · 2 Emir</span>
              </button>
            )}
            {agingRuler && heirs.length > 0 && (
              <div>Hükümdar Yaşlanıyor: {ruler!.name} {ruler!.age} yaşında. Veliahtlar: {heirs.map((h) => `${h.name} (${h.age})`).join(', ')}.</div>
            )}
            {isRepublic && electionSupport < 50 && (
              <div>Seçim Riski: İktidar koalisyonu %{electionSupport} destekle çoğunluğun altında. {player.nextElectionYear} seçiminde kaybederseniz oyun biter; koalisyonu genişletin veya kampanya yapın.</div>
            )}
            {milLoyalty < 45 && (
              <div>Ordu Sadakati Düşük (%{milLoyalty}): Askeri bütçeyi artırın, silah açığını kapatın ve general/amiralleri ödüllendirin; aksi halde darbe riski hızla büyür.</div>
            )}
            {coupRisk >= 60 && (
              <div>Darbe Uyarısı (%{coupRisk}): İstikrar, meşruiyet, muhalefet memnuniyeti ve ordu sadakatini güçlendirin; %100 seviyesinde yönetim devrilir.</div>
            )}
          </div>
        )}

        {/* ============ TAB 1: CABINET & DYNASTY CHARACTERS ============ */}
        {tab === 'cabinet' && (
          <div className="space-y-4">
            <div className="atlas-panel p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="text-[11px] text-[#6B573F]">
                  Aktif {activeOption.kind === 'dynasty' ? 'Hanedan' : 'İktidar Partisi'} · {activeGov.label} · {activeOption.eraHint}
                </div>
                <div className="font-semibold text-[#8E2B1E]">{activeOption.name}</div>
                <div className="text-[11px]">
                  <span className="text-[#2E6B3A] font-medium">{activeOption.bonuses.join(' · ')}</span>
                  <span className="text-[#7A6650] mx-1.5">|</span>
                  <span className="text-[#8E2B1E] font-medium">{activeOption.penalties.join(' · ')}</span>
                </div>
                <div className="text-[10.5px] text-[#6B573F]">
                  Bakan atamasından sonra o koltuk 1 yıl, başbakanlık 2 yıl değiştirilemez (ölüm ya da sürgünle boşalan koltuk hemen doldurulur). Rejim veya hanedan değişimi &quot;Gruplar ve Rejim&quot; sekmesinden tek seferlik ve şartlı başlatılır.
                </div>
              </div>
              <button
                disabled={player.treasury < 80 || ordersRem < 1}
                onClick={onRecruitChar}
                className="px-3 py-1.5 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-40 border border-[#CDB78C] rounded-lg text-xs font-semibold text-[#2F2117] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                Yeni Aday Davet Et <span className="font-mono">80A</span>
              </button>
            </div>

            {/* 4 Cabinet Seats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {CABINET_SLOTS.map((slot) => {
                const assignedId = player.cabinet?.[slot.id] ?? '';
                const assigned = livingChars.find((c) => c.id === assignedId);
                const lockLeft = getSlotLockRemaining(state, player, slot.id);
                const isPm = slot.id === 'chancellor';
                const pmElected = isPm && hogRule === 'elected';
                const candidates = getSlotCandidates(player, slot.id);
                const options = assigned && !candidates.some((c) => c.id === assigned.id) ? [assigned, ...candidates] : candidates;
                const blocked = ordersRem < (isPm ? 2 : 1) || lockLeft > 0 || pmElected;
                const blockReason = pmElected
                  ? 'Cumhuriyette hükümet başkanını seçim belirler.'
                  : lockLeft > 0
                    ? `Kilitli: ${lockLeft} mevsim sonra değiştirilebilir.`
                    : ordersRem < (isPm ? 2 : 1)
                      ? 'Yeterli emir puanı yok.'
                      : '';
                return (
                  <div key={slot.id} className="atlas-panel p-3 space-y-2 text-xs">
                    <div>
                      <div className="font-semibold text-[#8E2B1E] flex items-center justify-between gap-2">
                        <span>{slot.label}</span>
                        {lockLeft > 0 && (
                          <span className="text-[10px] font-mono text-[#87590F]" data-tip={`Son atamadan sonra ${isPm ? '2 yıl' : '1 yıl'} beklenir.`}>
                            🔒 {lockLeft}m
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-[#6B573F]">{slot.effectLabel}</div>
                    </div>
                    <select
                      value={assignedId}
                      disabled={blocked}
                      data-tip={blockReason || (isPm ? HEAD_OF_GOV_RULE_TEXT[hogRule] : 'Bu koltuğa atanacak kişiyi seçin (1 Emir).')}
                      onChange={(e) => onAssignCabinet(slot.id, e.target.value || null)}
                      className="w-full bg-[#E2D3AE] border border-[#B89C6E] rounded-lg px-2 py-1.5 text-xs text-[#2F2117] font-medium cursor-pointer disabled:opacity-50"
                    >
                      {!isPm && <option value="">— Boş Koltuk —</option>}
                      {isPm && !assigned && <option value="">— Boş —</option>}
                      {options.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c[slot.statKey]} · {factionNameMap[c.ideology] ?? '—'} · Sad %{c.loyalty})
                        </option>
                      ))}
                    </select>
                    {assigned ? (
                      <div className="text-[10.5px] text-[#2F2117] tabular-nums">
                        {slot.statKey === 'admin' ? `Yönetim ${assigned.admin}` : slot.statKey === 'stewardship' ? `Maliye ${assigned.stewardship}` : `Diplomasi ${assigned.diplomacy}`}
                        {' · '}Sağlık %{assigned.health}
                        {(assigned.sickTurns ?? 0) > 0 ? <span className="text-[#8E2B1E] font-semibold"> · Hasta (-2)</span> : ''}
                      </div>
                    ) : (
                      <div className="text-[10px] text-[#8E2B1E] font-semibold">Koltuk boş · ceza uygulanır</div>
                    )}
                    {isPm && (
                      <div className="text-[10px] text-[#87590F] leading-snug">
                        {hogRule === 'appointed'
                          ? 'Hükümdar atar · 2 Emir · 2 yıl kilit'
                          : hogRule === 'parliament'
                            ? `Meclis: ${strongestGov?.name ?? '—'} grubundan · 2 Emir`
                            : 'Seçimle belirlenir'}
                      </div>
                    )}
                    <div className="text-[10px] text-[#6B573F] leading-snug">{slot.detailNote}</div>
                  </div>
                );
              })}
            </div>

            <div className="atlas-well px-3 py-2 text-[11px] text-[#6B573F] leading-snug">
              <span className="text-[#8E2B1E] font-semibold">Hükümet başkanı kuralı: </span>
              {HEAD_OF_GOV_RULE_TEXT[hogRule]}
            </div>

            {/* Character Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {livingChars.map((c) => {
                const { positives, negatives } = getCharacterBonusSummary(c);
                const traitHints = c.traits
                  .map((tr) => (TRAIT_BONUSES[tr] ? `${tr} (${TRAIT_BONUSES[tr]})` : tr))
                  .join(' · ');
                const isOfficer = c.role === 'general' || c.role === 'admiral';
                return (
                  <div key={c.id} className="atlas-panel p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#8E2B1E] flex items-center gap-1.5 flex-wrap">
                          <span>{c.name}</span>
                          {c.isDynasty && <span className="text-[10.5px] text-[#87590F]">· Hanedan</span>}
                          {isOfficer && <span className="text-[10.5px] text-[#2C5A8E]">· Ordu Sadakatine Bağlı</span>}
                          {c.cabinetSlot && (
                            <span className="text-[10.5px] text-[#2F2117]">
                              · {CABINET_SLOTS.find((s) => s.id === c.cabinetSlot)?.label.split(' ')[0]}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#6B573F]">
                          {ROLE_LABELS[c.role] ?? c.title} · Yaş {c.age} · Sağlık %{c.health}
                          {(c.sickTurns ?? 0) > 0 && (
                            <span className="text-[#8E2B1E] font-semibold"> · {c.illnessName} ({c.sickTurns}m)</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums text-[11px]">
                        <div className={c.loyalty < 42 ? 'text-[#8E2B1E] font-bold' : 'text-[#2E6B3A] font-semibold'}>
                          Sad %{c.loyalty}
                        </div>
                        {(c.plotProgress ?? 0) > 5 && (
                          <div className="text-[10px] text-[#8E2B1E] font-semibold">Komplo %{Math.round(c.plotProgress ?? 0)}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono text-[#2F2117] font-medium tabular-nums">
                      <span>Yön {c.admin}</span>
                      <span>Ask {c.martial}</span>
                      <span>Dip {c.diplomacy}</span>
                      <span>Mal {c.stewardship}</span>
                    </div>

                    <div className="text-[11px] text-[#6B573F]">
                      {c.age < 16 ? `Çocuk (${c.age} yaşında)` : c.married ? `Evli: ${c.spouseName}${c.spouseNationId && state.nations[c.spouseNationId] ? ` (${state.nations[c.spouseNationId].shortName})` : ''}` : c.isDynasty && c.age >= 18 && c.age <= 45 ? 'Bekar · evlendirilebilir' : 'Bekar'}
                      {typeof c.childrenCount === 'number' && c.childrenCount > 0 ? ` · ${c.childrenCount} çocuk` : ''}
                      {traitHints ? ` · ${traitHints}` : ''}
                    </div>

                    {(positives.length > 0 || negatives.length > 0) && (
                      <div className="text-[10.5px]">
                        {positives.length > 0 && <span className="text-[#2E6B3A] font-medium">{positives.join(' · ')}</span>}
                        {positives.length > 0 && negatives.length > 0 && <span className="text-[#7A6650] mx-1.5">|</span>}
                        {negatives.length > 0 && <span className="text-[#8E2B1E] font-medium">{negatives.join(' · ')}</span>}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#B89C6E]">
                      <button
                        disabled={player.treasury < 60 || ordersRem < 1}
                        onClick={() => onRewardChar(c.id)}
                        className="px-2 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[10.5px] text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed"
                        title="Sadakati artırır, darbe ve komplo riskini düşürür"
                      >
                        Ödül <span className="text-[#87590F] font-mono font-semibold">60</span>
                      </button>
                      <button
                        disabled={player.treasury < 45 || ordersRem < 1}
                        onClick={() => onTreatChar(c.id)}
                        className="px-2 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[10.5px] text-[#2E6B3A] font-medium cursor-pointer disabled:cursor-not-allowed"
                        title="Hastalığı tedavi eder ve yetenek cezasını kaldırır"
                      >
                        Tedavi <span className="font-mono font-semibold">45</span>
                      </button>
                      {!c.married && c.age >= 16 && (
                        <>
                          <button
                            disabled={player.treasury < 80 || ordersRem < 1}
                            onClick={() => onMarryChar(c.id, 'noble')}
                            className="px-2 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[10.5px] text-[#2C5A8E] font-medium cursor-pointer disabled:cursor-not-allowed"
                            title="Hanedan evliliği (+Prestij, +Meşruiyet, veliaht şansı)"
                          >
                            Soylu Evliliği <span className="font-mono font-semibold">80</span>
                          </button>
                          <button
                            disabled={player.treasury < 40 || ordersRem < 1}
                            onClick={() => onMarryChar(c.id, 'state')}
                            className="px-2 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[10.5px] text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed"
                            title="Devlet evliliği (+İstikrar, veliaht şansı)"
                          >
                            Evlendir <span className="font-mono font-semibold">40</span>
                          </button>
                        </>
                      )}
                      {c.role !== 'ruler' && c.age >= 16 && (
                        <>
                          <button
                            disabled={player.treasury < 30 || ordersRem < 1}
                            onClick={() => onExileChar(c.id)}
                            className="px-2 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[10.5px] text-[#87590F] font-medium cursor-pointer disabled:cursor-not-allowed"
                            title="Komplocuyu uzaklaştırır; darbe riskini düşürür"
                          >
                            Sürgün <span className="font-mono font-semibold">30</span>
                          </button>
                          <button
                            disabled={player.treasury < 50 || ordersRem < 1}
                            onClick={() => onPurgeChar(c.id)}
                            className="px-2 py-1 bg-[#8E2B1E] hover:bg-[#7A2418] disabled:opacity-35 border border-[#5A1A10] rounded-lg text-[10.5px] text-[#FBF5E6] font-semibold cursor-pointer disabled:cursor-not-allowed"
                            title="Sert tasfiye: darbe riskini hızla düşürür, meşruiyeti zedeler"
                          >
                            Tasfiye <span className="font-mono">50</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============ TAB 2: FACTIONS, GOVERNMENT COMPARISON & REGIME TRANSITION ============ */}
        {tab === 'factions' && (
          <div className="space-y-4">
            {/* 4 Government Forms Comparison */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-display font-bold text-[#8E2B1E]">
                  Dört Yönetim Biçimi: Artılar, Eksiler ve Kayıp Kuralı
                </h3>
                <span className="text-[11px] text-[#6B573F]">
                  Aktif biçim: {activeGov.label} · Diplomasi, ekonomi, bilim ve ordu moraline doğrudan bağlıdır
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {GOV_ORDER.map((gid) => {
                  const g = GOVERNMENT_PROFILES[gid];
                  const isActive = player.government === gid;
                  return (
                    <div
                      key={gid}
                      className={`rounded-lg border p-3 space-y-1.5 ${
                        isActive ? 'bg-[#E2D3AE] border-[#A6402F]' : 'bg-[#F0E6CB] border-[#B89C6E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#8E2B1E]">{g.label}</span>
                        {isActive && <span className="text-[10.5px] font-bold text-[#2E6B3A]">Aktif</span>}
                      </div>
                      <p className="text-[10.5px] text-[#6B573F] leading-snug">{g.description}</p>
                      <div className="text-[10.5px] text-[#2E6B3A] leading-snug font-medium">
                        Artı: {g.pros.join(' · ')}
                      </div>
                      <div className="text-[10.5px] text-[#8E2B1E] leading-snug font-medium">
                        Eksi: {g.cons.join(' · ')}
                      </div>
                      <div className="text-[10px] text-[#6B573F] pt-1 border-t border-[#B89C6E]">
                        {g.survivalRule}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Factions & Coalition */}
              <div className="lg:col-span-7 atlas-panel p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[#8E2B1E]">Çıkar Grupları ve Hükümet Koalisyonu</h3>
                  <span className="text-[11px] text-[#6B573F]" data-tip="Koalisyona grup almak ya da çıkarmak 1 Emir harcar ve koalisyonu 1 yıl kilitler.">
                    Koalisyon %{coalitionClout}{hogRule !== 'appointed' ? (coalitionClout >= 50 ? ' · Çoğunluk' : ' · Azınlık!') : ''}
                    {coalitionLock > 0 ? ` · 🔒 ${coalitionLock}m` : ' · 1 Emir'}
                  </span>
                </div>
                <p className="text-[11px] text-[#6B573F]">
                  Bir grubun gücü ve memnuniyeti hem seçim desteğini hem de rejim değişim şartlarını belirler. Muhalefette ve %38 altında kalan güçlü gruplar darbe riskini büyütür.
                </p>
                <div className="space-y-2.5">
                  {player.factions.map((f) => (
                    <div key={f.id} className="atlas-well p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[#2F2117]">{f.name}</span>
                          <span className="text-[11px] text-[#6B573F] ml-2">
                            {f.leaderName} · {f.inGovernment ? 'Hükümette' : 'Muhalefette'}
                          </span>
                        </div>
                        <button
                          disabled={ordersRem < 1 || coalitionLock > 0 || (f.inGovernment && hogRule !== 'appointed' && coalitionClout - f.clout < 50)}
                          data-tip={
                            coalitionLock > 0
                              ? `Koalisyon ${coalitionLock} mevsim daha değiştirilemez.`
                              : f.inGovernment && hogRule !== 'appointed' && coalitionClout - f.clout < 50
                                ? 'Bu grup çekilirse hükümet meclis çoğunluğunu (%50) kaybeder.'
                                : f.inGovernment
                                  ? 'Grubu muhalefete gönder (-14 memnuniyet).'
                                  : 'Grubu hükümete al (+14 memnuniyet).'
                          }
                          onClick={() => onToggleFaction(f.id)}
                          className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer disabled:opacity-35 whitespace-nowrap ${
                            f.inGovernment
                              ? 'bg-[#F0E6CB] border-[#A88A5C] text-[#2F2117] hover:bg-[#E2D3AE]'
                              : 'bg-[#E6D9B8] border-[#CDB78C] text-[#2F2117] hover:bg-[#E2D3AE]'
                          }`}
                        >
                          {f.inGovernment ? 'Muhalefete Al' : 'Hükümete Al'}
                        </button>
                      </div>
                      <div className="flex justify-between text-[11px] font-mono tabular-nums font-semibold">
                        <span className="text-[#87590F]">Siyasi Güç %{f.clout}</span>
                        <span className={f.approval >= 55 ? 'text-[#2E6B3A]' : f.approval >= 38 ? 'text-[#87590F]' : 'text-[#8E2B1E]'}>
                          Memnuniyet %{f.approval}
                          {!f.inGovernment && f.approval < 38 ? ' · Darbe Baskısı' : ''}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#F0E6CB] border border-[#B89C6E] rounded-lg overflow-hidden">
                        <div
                          className={`h-full ${f.approval >= 55 ? 'bg-[#4F7A3E]' : f.approval >= 38 ? 'bg-[#9A6E22]' : 'bg-[#8E2B1E]'}`}
                          style={{ width: `${f.approval}%` }}
                        />
                      </div>
                      <div className="text-[10.5px] text-[#6B573F]">{f.agenda}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Centralization, Military Loyalty & Elections */}
              <div className="lg:col-span-5 space-y-4">
                <div className="atlas-panel p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <h3 className="font-semibold text-[#8E2B1E]">Merkeziyetçilik</h3>
                    <span className="font-mono font-bold text-[#87590F] tabular-nums">%{player.centralization ?? 50}</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    step={5}
                    value={player.centralization ?? 50}
                    onChange={(e) => onCentralization(Number(e.target.value))}
                    className="w-full accent-[#8E2B1E] cursor-pointer"
                  />
                  <p className="text-[11px] text-[#6B573F] leading-relaxed">
                    Yüksek merkeziyetçilik eyalet özerkliğini düşürüp bürokrasi ve vergiyi artırır (+%0,16 verim/puan); düşük değer ise eyalet huzursuzluğunu yatıştırır.
                  </p>
                </div>

                <div className="atlas-panel p-4 space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <h3 className="font-semibold text-[#8E2B1E]">Ordu Sadakati Bağlantısı</h3>
                    <span className={`font-mono font-bold ${milLoyalty < 45 ? 'text-[#8E2B1E]' : milLoyalty < 65 ? 'text-[#87590F]' : 'text-[#2E6B3A]'}`}>
                      %{milLoyalty}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B573F] leading-relaxed">
                    General/amiral sadakati, askeri bütçe (%{player.taxPolicy.militaryBudget}), silah stoğu ({(player.goodsNet.arms ?? 0) >= 0 ? 'yeterli' : 'açık var'}) ve istikrardan hesaplanır. %45 altına düşerse darbe riski ve moral kaybı hızlanır.
                  </p>
                </div>

                {isRepublic && (
                  <div className="atlas-panel p-4 space-y-2.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <h3 className="font-semibold text-[#8E2B1E]">Genel Seçim Tahmini</h3>
                      <span className={`font-mono font-bold ${electionSupport >= 50 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                        %{electionSupport}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6B573F]">
                      Sonraki seçim yılı: {player.nextElectionYear ?? state.year + 4}. %50 altına düşerseniz iktidarı ve oyunu kaybedersiniz.
                    </div>
                    <button
                      disabled={player.treasury < 90 || ordersRem < 1}
                      onClick={onCampaign}
                      className="w-full py-2 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-40 border border-[#CDB78C] rounded-lg font-semibold text-[#2F2117] cursor-pointer disabled:cursor-not-allowed"
                    >
                      Seçim Kampanyası Düzenle (90A · 1 Emir)
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Historical Dynasty & Party Options (1-time voluntary, strict prerequisites, 2-4 turns) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-display font-bold text-[#8E2B1E]">
                  Tarihsel Hanedan, Parti ve Rejim Dönüşümü ({evaluatedOptions.length})
                </h3>
                <span className="text-[11px] text-[#6B573F] tabular-nums">
                  Kalan Gönüllü Hak: {voluntaryLeft}/{VOLUNTARY_REGIME_CHANGE_LIMIT} · Tarihi olay kartlarıyla gelen değişimler bu haktan düşülmez
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {evaluatedOptions.map((ev) => {
                  if (!ev) return null;
                  const { opt, active, allowed, turns, treasuryCost, emirCost, requirements, effectsPreview } = ev;
                  const targetGovLabel = GOVERNMENT_PROFILES[opt.preferredGovernment]?.label ?? opt.preferredGovernment;
                  return (
                    <div
                      key={opt.id}
                      className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                        active ? 'bg-[#E2D3AE] border-[#A6402F]' : 'bg-[#F0E6CB] border-[#B89C6E]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10.5px] text-[#6B573F]">
                              {opt.kind === 'dynasty' ? 'Hanedan' : 'Parti'} · {targetGovLabel} · {opt.eraHint}
                            </div>
                            <div className="font-semibold text-[#8E2B1E] text-sm mt-0.5">{opt.name}</div>
                          </div>
                          <span className="text-[11px] font-mono font-semibold tabular-nums text-[#87590F] whitespace-nowrap">
                            {active ? 'Aktif' : `${turns} mevsim · ${treasuryCost}A`}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#2F2117] leading-relaxed">{opt.description}</p>

                        <div className="text-[10.5px]">
                          <span className="text-[#2E6B3A] font-medium">Artı: {opt.bonuses.join(' · ')}</span>
                          <span className="text-[#7A6650] mx-1.5">|</span>
                          <span className="text-[#8E2B1E] font-medium">Eksi: {opt.penalties.join(' · ')}</span>
                        </div>

                        {!active && (
                          <>
                            <div className="pt-2 border-t border-[#B89C6E] space-y-1">
                              <div className="text-[10.5px] font-semibold text-[#8E2B1E]">Geçiş Şartları</div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-[10.5px] tabular-nums">
                                {requirements.map((req) => (
                                  <div
                                    key={req.label}
                                    className={req.met ? 'text-[#2E6B3A] font-medium' : 'text-[#8E2B1E] font-medium'}
                                  >
                                    {req.met ? '✓' : '✗'} {req.label}: {req.current} / {req.required}
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="pt-2 border-t border-[#B89C6E] text-[10.5px] text-[#6B573F] space-y-0.5 tabular-nums">
                              <div className="font-semibold text-[#2F2117]">Tamamlandığında Dalga Etkisi</div>
                              <div>Hizipler: {effectsPreview.factionGain} · {effectsPreview.factionLoss}</div>
                              <div>
                                Halk ve Ordu: Huzursuzluk +{effectsPreview.unrestDelta} · Ordu sadakati {effectsPreview.militaryLoyaltyDelta} · İstikrar {effectsPreview.stabilityDelta}
                              </div>
                              <div>Dış Diplomasi: {effectsPreview.diplomacySummary}</div>
                            </div>
                          </>
                        )}
                      </div>

                      <button
                        disabled={!allowed}
                        onClick={() => onSwitchRuling(opt.id)}
                        className="w-full py-2 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 bg-[#E6D9B8] hover:bg-[#E2D3AE] border-[#CDB78C] text-[#2F2117]"
                      >
                        {active
                          ? 'Mevcut İktidar'
                          : voluntaryLeft === 0
                            ? 'Gönüllü Değişim Hakkı Kullanıldı (0/1)'
                            : pendingTrans
                              ? 'Aktif Geçiş Sürüyor'
                              : allowed
                                ? `Geçiş Sürecini Başlat (${turns} mevsim · ${treasuryCost}A · ${emirCost} Emir)`
                                : 'Şartlar Henüz Sağlanmadı'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============ TAB 3: LAWS & CONSTITUTIONAL COMPATIBILITY ============ */}
        {tab === 'laws' && (
          <div className="space-y-3">
            <div className="text-xs text-[#6B573F]">
              Yasalar 1 Emir karşılığında anında yürürlüğe girer. Her yasanın ilgili çıkar gruplarına tepkisi ve mevcut yönetim biçimi ({activeGov.label}) ile uyumu aşağıda gösterilir.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {LAW_CATEGORIES.map((cat) => (
                <div key={cat.id} className="atlas-panel p-3 space-y-2">
                  <div className="text-xs font-semibold text-[#8E2B1E]">{cat.name}</div>
                  <div className="space-y-1.5">
                    {cat.options.map((opt) => {
                      const active = player.laws[cat.id] === opt.id;
                      const rx = LAW_FACTION_REACTIONS[cat.id]?.[opt.id];
                      const rxText = rx
                        ? Object.entries(rx)
                            .filter(([fid]) => factionNameMap[fid])
                            .map(([fid, val]) => `${factionNameMap[fid]} ${(val ?? 0) > 0 ? `+${val}` : val}`)
                            .join(' · ')
                        : '';
                      const compat = LAW_GOV_COMPATIBILITY[cat.id]?.[opt.id];
                      const aligned = compat?.alignsWith.includes(player.government) ?? false;
                      const clashed = compat?.clashesWith.includes(player.government) ?? false;
                      return (
                        <button
                          key={opt.id}
                          disabled={active || ordersRem < 1}
                          onClick={() => onEnactLaw(cat.id, opt.id)}
                          className={`w-full text-left p-2.5 rounded-lg border text-[11px] transition-colors ${
                            active
                              ? 'bg-[#E2D3AE] border-[#A6402F] border'
                              : 'bg-[#E2D3AE] border-[#B89C6E] hover:border-[#B89C6E] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed'
                          }`}
                        >
                          <div className="font-semibold text-[#2F2117] flex justify-between gap-2">
                            <span>{opt.label}</span>
                            {active ? (
                              <span className="text-[#8E2B1E] font-bold">Aktif</span>
                            ) : aligned ? (
                              <span className="text-[#2E6B3A] text-[10px] font-semibold">Rejimle uyumlu</span>
                            ) : clashed ? (
                              <span className="text-[#8E2B1E] text-[10px] font-semibold">Rejimle çatışır</span>
                            ) : null}
                          </div>
                          <div className="text-[10.5px] text-[#6B573F] mt-0.5">{opt.summary}</div>
                          {compat?.linkNote && (
                            <div className="text-[10px] text-[#2C5A8E] mt-0.5 leading-snug">{compat.linkNote}</div>
                          )}
                          {!active && rxText && (
                            <div className="text-[10px] text-[#6B573F] mt-1 tabular-nums">{rxText}</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
