import React from 'react';
import { getGarrisonExtraCap, getGarrisonTarget, getGarrisonTotalTarget } from '../../core/manpower';
import { ACCELERATE_COOLDOWN, ACCELERATE_COST_GOLD, ACCELERATE_GAIN, canAccelerateIntegration, getIntegration, getIntegrationManpowerMult, getIntegrationOutputMult, getIntegrationRate } from '../../core/annexation';
import { armyMen, computeReach, estimateSeasons, getFronts, getMarchEta, stepCost } from '../../core/fronts';
import { Anchor, Hammer, Handshake, MoveRight, Swords, X } from 'lucide-react';
import { BUILDING_BUILD_TURNS, BUILDING_COSTS, BUILDING_INFO } from '../../core/data/referenceData';
import { getBuildingLabel } from '../../core/data/cultureSpheres';
import { getBuildingUpkeep, isAtWar, isBuildingUnlocked } from '../../core/simulation';
import { planSeaInvasion } from '../../core/naval';
import { BUILDING_LABELS, GOOD_LABELS, POP_CLASS_LABELS, TERRAIN_LABELS } from '../../core/types';
import { BuildingId, WorldState } from '../../core/types';
import { approxValue, getProvinceIntel, INTEL_HINT, IntelTier } from '../../core/intel';

const TIER_LABEL: Record<IntelTier, string> = {
  blind: 'Yetersiz',
  glimpse: 'Sınırlı',
  estimate: 'Orta',
  full: 'Tam',
};

const popText = (totalPop: number, tier: IntelTier) => {
  if (tier === 'full') return `${(totalPop / 1000).toFixed(2)}M`;
  if (tier === 'glimpse') return `≈${(approxValue(totalPop, tier) / 1000).toFixed(1)}M`;
  return `${((totalPop * 0.85) / 1000).toFixed(1)}-${((totalPop * 1.15) / 1000).toFixed(1)}M`;
};

const pctText = (v: number, tier: IntelTier) => (tier === 'full' ? `${v}%` : `~${Math.round(v / 5) * 5}%`);

interface ProvinceInspectorProps {
  state: WorldState;
  provinceId: string;
  onClose: () => void;
  onBuild: (provinceId: string, buildingId: BuildingId) => void;
  onCancelConstruction: (projectId: string) => void;
  onMoveArmy: (armyId: string, targetProvId: string) => void;
  onLaunchBattle: (armyId: string, targetProvId: string) => void;
  onSetGarrisonExtra?: (provinceId: string, value: number) => void;
  onAccelerateIntegration?: (provinceId: string) => void;
  onOpenDiplomacy?: (nationId: string) => void;
}

const BUILD_OPTIONS: BuildingId[] = [
  'road',
  'port',
  'railway',
  'farm_estate',
  'sawmill',
  'mine',
  'glassworks',
  'workshop',
  'steel_mill',
  'rubber_works',
  'oil_rig',
  'power_plant',
  'factory',
  'school',
  'university',
  'hospital',
  'printing_press',
  'fortress',
  'granary',
  'canal',
  'cotton_plantation',
  'vineyard',
  'arsenal',
  'chemical_plant',
  'customs_house',
  'bank',
  'telegraph_office',
  'place_of_worship',
  'police_station',
  'opera_house',
  'museum_library',
  'engineering_school',
  'workers_housing',
  'barracks',
  'shipyard',
];

const BUILD_GROUP_LABELS: Record<'altyapi' | 'uretim' | 'toplum' | 'askeri', string> = {
  altyapi: 'Altyapı ve Ticaret',
  uretim: 'Üretim',
  toplum: 'Toplum, Eğitim ve İnanç',
  askeri: 'Askerî',
};

export const ProvinceInspector: React.FC<ProvinceInspectorProps> = ({
  state,
  provinceId,
  onClose,
  onBuild,
  onCancelConstruction,
  onMoveArmy,
  onLaunchBattle,
  onSetGarrisonExtra,
  onAccelerateIntegration,
  onOpenDiplomacy,
}) => {
  const p = state.provinces[provinceId];
  if (!p) return null;
  const owner = state.nations[p.ownerId];
  const controller = p.controllerId && p.controllerId !== p.ownerId ? state.nations[p.controllerId] : null;
  const player = state.nations[state.playerNationId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const isOwn = p.ownerId === state.playerNationId;
  const totalPop = p.pops.reduce((s, g) => s + g.size, 0);
  const avgLit = totalPop > 0 ? Math.round(p.pops.reduce((s, g) => s + g.literacy * g.size, 0) / totalPop) : 0;
  const armiesHere = Object.values(state.armies).filter((a) => a.provinceId === p.id);
  const playerArmiesHere = armiesHere.filter((a) => a.ownerId === state.playerNationId);
  const provQueue = (player.constructionQueue ?? []).filter((q) => q.provinceId === p.id);
  const intel = getProvinceIntel(state, p);
  // Kendi eyaletleriniz her zaman tam; yabancı eyaletler istihbarat seviyesine göre görünür
  const intelTier: IntelTier = isOwn ? 'full' : intel.tier;

  return (
    <aside className="absolute right-2 top-2 bottom-2 z-30 w-[300px] max-w-[46%] bg-[#F0E6CB] border border-[#B89C6E] rounded-2xl shadow-2xl text-[#2F2117] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2.5 bg-[#E2D3AE] border-b-2 border-[#B89C6E] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-display font-bold text-[#8E2B1E] truncate">
            {p.isCapital ? '★ ' : ''}{p.name}
          </div>
          <div className="text-[11px] text-[#6B573F] flex items-center gap-1.5 flex-wrap">
            <span className="inline-block w-2 h-2 border border-[#CDB78C] rounded-md" style={{ backgroundColor: owner?.color }} />
            <span className="font-medium text-[#2F2117]">{owner?.shortName}</span>
            {controller && <span className="text-[#8E2B1E] font-semibold">· İşgal: {controller.shortName}</span>}
            <span>·</span>
            <span>{TERRAIN_LABELS[p.terrain]}</span>
            {p.hasRiver && <span>· Nehir</span>}
            {p.hasPort && <span>· Liman</span>}
            {!isOwn && (
              <span className="text-[#87590F]">
                <span data-tip={'İstihbarat seviyesi bu ülke hakkında ne kadar bilgi gördüğünüzü belirler.\n%20: yaklaşık nüfus ve kültür · %45: aralıklı değerler · %75: tam bilgi.\nArtırmak için Sömürge > İstihbarat bölümünden "Bilgi Topla" operasyonu başlatın.'}>· İstihbarat %{intel.level} ({TIER_LABEL[intel.tier]})</span>
              </span>
            )}
          </div>
        </div>
        <button onClick={onClose} className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer" aria-label="Kapat">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Yabancı eyalet: sahibiyle (ve işgalciyle) diplomasiye geçiş */}
      {!isOwn && owner && onOpenDiplomacy && (
        <div className="px-3 py-2 border-b border-[#CDB78C] bg-[#EFE3C4] flex flex-wrap items-center gap-1.5 text-[11px]">
          {[owner, controller].filter((x): x is NonNullable<typeof x> => !!x && x.id !== state.playerNationId).map((nat) => {
            const rel = player.relations[nat.id];
            const atWar = state.wars.some((w) => {
              const a = [w.attackerId, ...(w.attackerAllies ?? [])];
              const d = [w.defenderId, ...(w.defenderAllies ?? [])];
              return (a.includes(player.id) && d.includes(nat.id)) || (d.includes(player.id) && a.includes(nat.id));
            });
            const status = atWar ? 'Savaşta' : rel?.alliance ? 'Müttefik' : rel?.tradeAgreement ? 'Ticaret anlaşması' : '';
            return (
              <button
                key={nat.id}
                onClick={() => onOpenDiplomacy(nat.id)}
                data-tip={`${nat.name} ile diplomasi ekranını aç: ilişkiler, anlaşmalar, ittifak, savaş gerekçesi ve barış.`}
                className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#E6D9B8] hover:bg-[#E2D3AE] border border-[#B89C6E] cursor-pointer"
              >
                <Handshake className="w-3.5 h-3.5 text-[#8E2B1E]" />
                <span className="font-semibold">{nat.shortName}</span>
                <span className={`font-mono tabular-nums ${(rel?.score ?? 0) >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>{(rel?.score ?? 0) > 0 ? '+' : ''}{Math.round(rel?.score ?? 0)}</span>
                {status && <span className={atWar ? 'text-[#8E2B1E] font-semibold' : 'text-[#6B573F]'}>· {status}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {/* Core Metrics */}
        {intelTier === 'blind' ? (
          <div className="atlas-well p-2.5 text-[11px] text-[#6B573F] leading-snug">{INTEL_HINT}</div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-1.5 tabular-nums text-center">
              <div className="atlas-well p-2" data-tip="Eyalet nüfusu. Vergi, üretim ve asker kaynağıdır.">
                <div className="text-[10px] text-[#6B573F]">Nüfus</div>
                <div className="font-mono font-bold text-[#2F2117]">{popText(totalPop, intelTier)}</div>
              </div>
              <div className="atlas-well p-2" data-tip="Okuryazarlık araştırmayı ve sanayi verimini artırır.">
                <div className="text-[10px] text-[#6B573F]">Okuryazarlık</div>
                <div className="font-mono font-bold text-[#2C5A8E]">
                  {intelTier === 'full'
                    ? `${avgLit}%`
                    : intelTier === 'glimpse'
                      ? '?'
                      : `~${Math.max(0, avgLit - 5)}-${Math.min(100, avgLit + 5)}%`}
                </div>
              </div>
              <div className="atlas-well p-2" data-tip="Huzursuzluk %50'yi aşarsa grev ve isyan çıkar, üretim %32 düşer.">
                <div className="text-[10px] text-[#6B573F]">Huzursuzluk</div>
                <div
                  className={`font-mono font-bold ${
                    intelTier !== 'full'
                      ? 'text-[#6B573F]'
                      : p.unrest >= 40
                        ? 'text-[#8E2B1E]'
                        : p.unrest >= 20
                          ? 'text-[#87590F]'
                          : 'text-[#2E6B3A]'
                  }`}
                >
                  {intelTier === 'full' ? `${p.unrest}%` : '?'}
                </div>
              </div>
            </div>

            <div
              className="flex items-center justify-between text-[11px] text-[#2F2117] tabular-nums atlas-well px-2.5 py-2"
              data-tip={`Garnizon, ordusu olmayan eyaleti savunur; ordu varsa ona katılır. Yenilirse dağılır ve sahibinin asker kaynağından yavaşça dolar.\nBarış hedefi: nüfus, altyapı, başkentlik, kale ve kışlaya göre.`}
            >
              <span className="font-semibold text-[#8E2B1E]">Garnizon</span>
              <span className="font-mono">
                {intelTier === 'full'
                  ? `${Math.round(p.garrison ?? 0).toLocaleString('tr-TR')}${isOwn ? ` / ${getGarrisonTotalTarget(state, p).toLocaleString('tr-TR')}` : ''} kişi`
                  : intelTier === 'estimate'
                    ? `~${(Math.round((p.garrison ?? 0) / 1000) * 1000).toLocaleString('tr-TR')} kişi`
                    : (p.garrison ?? 0) <= 0
                      ? 'yok gibi'
                      : (p.garrison ?? 0) < 3000
                        ? 'küçük'
                        : (p.garrison ?? 0) < 10000
                          ? 'orta'
                          : 'büyük'}
              </span>
            </div>

            {(() => {
              const total = Math.max(1, Math.round(p.kazaCount ?? 3));
              const lost = Math.max(0, p.kazasLost ?? 0);
              return (
                <div
                  className="flex items-center justify-between text-[11px] text-[#2F2117] tabular-nums atlas-well px-2.5 py-2"
                  data-tip={`Eyalet ${total} kazadan oluşur: ${p.capitalName} merkez kaza, ${total - 1} kırsal kaza.\nMerkez kazayı alan eyaletin tamamını alır; asıl garnizon oradadır.\nKırsal kazalar kuşatmada "Kırsalı Al" taktiğiyle tek tek alınır: düşmanın bu eyaletten aldığı üretim ve vergi düşer, merkez kuşatması hızlanır.`}
                >
                  <span className="font-semibold text-[#8E2B1E]">Kazalar</span>
                  <span>
                    1 merkez · {total - 1} kırsal
                    {lost > 0 && <span className="ml-1.5 font-semibold text-[#8E2B1E]">({lost} kırsal kaza düşmanda)</span>}
                  </span>
                </div>
              );
            })()}

            {(() => {
              const integ = getIntegration(p);
              if (integ >= 100 && !p.revolt) return null;
              if (!isOwn && intelTier !== 'full') return null;
              const info = getIntegrationRate(state, owner, p);
              const years = info.seasonsLeft ? Math.max(1, Math.round(info.seasonsLeft / 4)) : null;
              const tipParts = info.parts.map((x) => `${x.label}: ${x.value}`).join('\n');
              const former = p.formerOwnerId ? state.nations[p.formerOwnerId] : null;
              const acc = isOwn ? canAccelerateIntegration(state, p) : { ok: false };
              const supporter = p.revolt?.supportId ? state.nations[p.revolt.supportId] : null;
              return (
                <div className="atlas-well px-2.5 py-2 space-y-1.5 text-[11px] text-[#2F2117]">
                  <div
                    className="flex items-center justify-between"
                    data-tip={`Yeni alınan toprak hemen devletin asli toprağı olmaz. Bütünleşme %100'e ulaşınca eyalet asli toprak sayılır.\nBütünleşme düşükken vergi, üretim ve asker katkısı azalır, huzursuzluk artar ve isyan çıkabilir.\nMevsimlik artış: +${info.rate.toFixed(1).replace('.', ',')}\n${tipParts}`}
                  >
                    <span className="font-semibold text-[#8E2B1E]">Bütünleşme</span>
                    <span className="tabular-nums">
                      %{Math.round(integ)}
                      {info.blocked ? ' · durdu' : years ? ` · ~${years} yıl` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E2D3AE] overflow-hidden">
                    <div className="h-full bg-[#2C5A8E]" style={{ width: `${integ}%` }} />
                  </div>
                  <div className="text-[10.5px] text-[#6B573F]">
                    Vergi ve üretim %{Math.round(getIntegrationOutputMult(p) * 100)} · asker katkısı %{Math.round(getIntegrationManpowerMult(p) * 100)}
                    {former && !p.revolt ? ` · eski sahibi ${former.shortName}` : ''}
                    {info.blocked ? ` · ${info.blocked}` : ''}
                  </div>
                  {p.revolt && (
                    <div
                      className="rounded-md border border-[#8E2B1E] bg-[#F3D9CF] px-2 py-1.5 text-[#5A1A12]"
                      data-tip={`İsyan bastırılınca bölge bir süre sessiz kalır. Garnizon ve bölgedeki ordunuz isyancıların 1,2 katını geçerse isyan söner.${supporter ? `\n6 mevsim sürerse eyalet ${supporter.shortName} yönetimine geçer.` : '\n8 mevsim sürerse isyan kendiliğinden dağılır.'}`}
                    >
                      <b>İsyan</b>: {p.revolt.rebels.toLocaleString('tr-TR')} isyancı, {p.revolt.seasons} mevsimdir
                      {supporter ? `; ${supporter.shortName} yönetimine katılmak istiyorlar` : ''}. Bastırmak için bölgeye ordu gönderin.
                    </div>
                  )}
                  {isOwn && onAccelerateIntegration && integ < 100 && (
                    <button
                      className="w-full rounded-md border border-[#B89C6E] bg-[#F0E6CB] px-2 py-1.5 text-left font-semibold hover:bg-[#E2D3AE] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                      disabled={!acc.ok || ordersRem < 1}
                      onClick={() => onAccelerateIntegration(p.id)}
                      data-tip={`Yeni vali atanır, yerel eşrafla uzlaşılır: bütünleşme +${ACCELERATE_GAIN}, huzursuzluk biraz azalır.\nBedeli 1 emir ve ${ACCELERATE_COST_GOLD}A; aynı eyalette ${ACCELERATE_COOLDOWN} turda bir yapılabilir.\nBölgede en az 5.000 kişilik ordu bulundurmak da huzursuzluğu yatıştırır.`}
                    >
                      Valilik ve eşraf uzlaşması (+{ACCELERATE_GAIN}) · 1 emir, {ACCELERATE_COST_GOLD}A
                      {!acc.ok && 'reason' in acc && acc.reason ? <span className="block text-[10px] font-normal text-[#6B573F]">{acc.reason}</span> : null}
                    </button>
                  )}
                </div>
              );
            })()}

            {isOwn && onSetGarrisonExtra && (() => {
              const cap = getGarrisonExtraCap(state, p);
              const extra = Math.min(p.garrisonExtra ?? 0, cap);
              const baseT = getGarrisonTarget(p);
              const btn =
                'w-7 h-6 bg-[#E2D3AE] hover:bg-[#E6D9B8] disabled:opacity-35 border border-[#B89C6E] rounded text-[11px] font-bold text-[#2F2117] cursor-pointer';
              return (
                <div
                  className="atlas-well px-2.5 py-2 space-y-1.5 text-[11px] text-[#2F2117] tabular-nums"
                  data-tip={`Ek garnizon: eyalete barış hedefinin üstünde asker yerleştirirsiniz. Askerler asker kaynağı havuzundan mevsim mevsim gelir; azaltırsanız fazlası havuza döner.\nSınır: taban 1.000 + kışla 3.000/seviye + kale 2.000/seviye + askerî teknolojiler (başkentte %50 fazla).\nBakımı garnizonla birlikte bütçeden düşer. Emir harcamaz.`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#8E2B1E] whitespace-nowrap">Ek garnizon</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button className={btn} disabled={extra <= 0} onClick={() => onSetGarrisonExtra(p.id, extra - 1000)}>−</button>
                      <span className="font-mono min-w-[88px] text-center text-[10.5px] whitespace-nowrap">
                        {extra.toLocaleString('tr-TR')} / {cap.toLocaleString('tr-TR')}
                      </span>
                      <button className={btn} disabled={extra >= cap} onClick={() => onSetGarrisonExtra(p.id, extra + 1000)}>+</button>
                      <button className={`${btn} w-9`} disabled={extra >= cap} onClick={() => onSetGarrisonExtra(p.id, cap)} data-tip="Sınıra kadar doldur">En</button>
                    </div>
                  </div>
                  <div className="text-[10px] text-[#6B573F]">
                    Hedef toplam {(baseT + extra).toLocaleString('tr-TR')} kişi · kışla ve kale geliştirerek sınırı yükseltin
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center justify-between text-[11px] text-[#2F2117] tabular-nums atlas-well px-2.5 py-2">
              <span data-tip="Altyapı: yol ve bina kapasitesi. Üretimi ve pazar erişimini artırır.">Altyapı {intelTier === 'full' ? `${p.infrastructure}%` : '?'}</span>
              <span data-tip="Özerklik: yerel yönetimin bağımsızlığı. Yüksekse vergi ve pazar erişimi düşer.">Özerklik {intelTier === 'full' ? `${p.autonomy}%` : '?'}</span>
              <span data-tip="Sağlık: salgın riskini ve nüfus artışını etkiler. Hastane ile yükselir.">Sağlık {intelTier === 'full' ? `${p.healthLevel}%` : '?'}</span>
            </div>
          </>
        )}

        {p.marketAccess && intelTier === 'full' && (
          <div className="space-y-0.5 text-[11px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#6B573F]">Pazar Erişimi</span>
              <span className={`font-mono font-semibold ${p.marketAccess.total >= 80 ? 'text-[#2E6B3A]' : p.marketAccess.total >= 60 ? 'text-[#87590F]' : 'text-[#8E2B1E]'}`}>
                %{p.marketAccess.total}
              </span>
            </div>
            {!p.isCapital && (
              <div className="text-[10.5px] text-[#6B573F]">
                {[
                  p.marketAccess.river > 0 ? `Nehir +${p.marketAccess.river}` : '',
                  p.marketAccess.port > 0 ? `Liman +${p.marketAccess.port}` : '',
                  p.marketAccess.road > 0 ? `Yol +${p.marketAccess.road}` : '',
                  p.marketAccess.railway > 0 ? `Ray +${p.marketAccess.railway}` : '',
                  p.marketAccess.distancePenalty > 0 ? `Mesafe -${p.marketAccess.distancePenalty}` : '',
                  p.marketAccess.terrainPenalty > 0 ? `Arazi -${p.marketAccess.terrainPenalty}` : '',
                  p.marketAccess.autonomyPenalty > 0 ? `Özerklik -${p.marketAccess.autonomyPenalty}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>
        )}

        {p.importance && intelTier !== 'blind' && (
          <div className="text-[11px] text-[#2F2117]">
            <span className="text-[#6B573F]">Stratejik Önem: </span>
            <span className="font-semibold text-[#8E2B1E]">{p.importance}</span>
          </div>
        )}

        {intelTier === 'full' && (p.strikeActive || (p.epidemicTurns ?? 0) > 0) && (
          <div className="text-[11px] text-[#8E2B1E] bg-[#EED6C9] border border-[#A6402F] rounded-lg px-2.5 py-1.5 font-medium">
            {p.strikeActive ? 'Grev ve ayaklanma aktif (-%32 verim).' : ''}
            {p.strikeActive && (p.epidemicTurns ?? 0) > 0 ? ' ' : ''}
            {(p.epidemicTurns ?? 0) > 0 ? `${p.epidemicName ?? 'Salgın'} sürüyor (${p.epidemicTurns} mevsim).` : ''}
          </div>
        )}

        {/* Culture & Religion */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-[#8E2B1E]">Kültür, Din ve Demografi</div>
          {(intelTier === 'blind' || intelTier === 'glimpse') && p.cultureMix[0] && (
            <div className="text-[11px] text-[#2F2117]">Çoğunluk kültür: {p.cultureMix[0].name}</div>
          )}
          {(intelTier === 'estimate' || intelTier === 'full') && (
            <>
              <div className="text-[11px] text-[#2F2117]">
                {p.cultureMix.map((c) => `${c.name} ${pctText(c.pct, intelTier)}`).join(' · ')}
              </div>
              <div className="text-[11px] text-[#6B573F]">
                {p.religionMix.map((r) => `${r.name} ${pctText(r.pct, intelTier)}`).join(' · ')}
              </div>
            </>
          )}
          {intelTier === 'full' && (
            <div className="text-[10.5px] text-[#6B573F] tabular-nums">
              Şehirleşme %{p.urbanizationPct ?? 20} · Göç {(p.migrationNet ?? 0) > 0 ? `+${p.migrationNet}K` : (p.migrationNet ?? 0) < 0 ? `${p.migrationNet}K` : '0'}
            </div>
          )}
        </div>

        {/* Resources */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-[#8E2B1E]">Üretim Kaynakları</div>
          {intelTier === 'blind' && <div className="text-[11px] text-[#6B573F]">{INTEL_HINT}</div>}
          {intelTier === 'estimate' && (
            <div className="text-[11px] text-[#87590F] font-medium">
              {Object.keys(p.resources)
                .map((gid) => GOOD_LABELS[gid as keyof typeof GOOD_LABELS] ?? gid)
                .join(' · ')}
            </div>
          )}
          {intelTier === 'full' && (
            <div className="text-[11px] text-[#87590F] font-medium tabular-nums">
              {Object.entries(p.resources)
                .map(([gid, val]) => `${GOOD_LABELS[gid as keyof typeof GOOD_LABELS] ?? gid} +${val}`)
                .join(' · ')}
            </div>
          )}
        </div>

        {/* POP Summary */}
        {intelTier === 'full' && (
          <div className="space-y-1 pt-2 border-t border-[#B89C6E]">
            <div className="text-[11px] font-semibold text-[#8E2B1E]">Toplumsal Sınıflar (POP)</div>
            <div className="space-y-1 tabular-nums">
              {p.pops.slice(0, 6).map((pop) => (
                <div key={pop.popClass} className="flex items-center justify-between text-[11px]">
                  <span className="text-[#2F2117] font-medium">{POP_CLASS_LABELS[pop.popClass]}</span>
                  <span className="text-[#6B573F] font-mono">
                    {pop.size}K · Rad {pop.radicalism}% · YS {pop.standardOfLiving}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Armies Stationed & AI Tactical Battle Trigger */}
        {armiesHere.length > 0 && (isOwn || intelTier !== 'blind') && (
          <div className="space-y-2 pt-2 border-t border-[#B89C6E]">
            <div className="text-[11px] font-semibold text-[#8E2B1E]">Konuşlu Ordular</div>
            {armiesHere.map((a) => {
              const mp = a.regiments.reduce((s, r) => s + r.manpower, 0);
              return (
                <div key={a.id} className="atlas-well p-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#2F2117] truncate">{a.name}</span>
                    <span className="font-mono text-[11px] font-bold text-[#8E2B1E] shrink-0">
                      {isOwn || intelTier === 'full' ? `${(mp / 1000).toFixed(1)}K` : '?'}
                    </span>
                  </div>
                  {a.ownerId === state.playerNationId && (a.frontId || a.march) && (
                    <div className="text-[10px] text-[#87590F] font-semibold">
                      {a.frontId
                        ? `Cephede çarpışıyor (${getFronts(state).find((f) => f.id === a.frontId)?.kind === 'siege' ? 'kuşatma' : 'muharebe'}) · Cepheler ekranından yönetin`
                        : `Yürüyüşte → ${state.provinces[a.march!.targetId]?.name ?? '?'} · ${getMarchEta(state, a) ?? '?'} mevsim`}
                    </div>
                  )}
                  {a.ownerId === state.playerNationId && !a.frontId && (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <div className="text-[10px] text-[#6B573F]">Komşu eyalete yürüt (varış süresi araziye, yola ve mevsime bağlı):</div>
                        <div className="flex flex-wrap gap-1">
                          {p.neighbors.map((nid) => {
                            const np = state.provinces[nid];
                            if (!np) return null;
                            const holderId = np.controllerId || np.ownerId;
                            const friendly = holderId === state.playerNationId;
                            const relHolder = player.relations[holderId];
                            const hasAccess = !friendly && (!!relHolder?.alliance || !!relHolder?.militaryAccess);
                            const atWarTarget = !friendly && isAtWar(state, state.playerNationId, holderId);
                            const neutralBlocked = !friendly && !hasAccess && !atWarTarget;
                            return (
                              <button
                                key={nid}
                                disabled={ordersRem < 1 || neutralBlocked}
                                title={
                                  neutralBlocked
                                    ? 'Geçmek için Diplomasi ekranından Askeri Geçiş alın veya savaş ilan edin'
                                    : atWarTarget
                                      ? `Taarruz yürüyüşü: ~${estimateSeasons(stepCost(state, a.ownerId, np))} mevsimde varır. Düşman ordusu varsa meydan muharebesi, garnizon varsa kuşatma başlar. 1 emir.`
                                      : `${hasAccess ? 'Müttefik / askerî geçiş izniyle ' : ''}yürüyüş: ~${estimateSeasons(stepCost(state, a.ownerId, np))} mevsim. 1 emir.`
                                }
                                onClick={() => (atWarTarget ? onLaunchBattle(a.id, nid) : onMoveArmy(a.id, nid))}
                                className={`px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                                  atWarTarget
                                    ? 'bg-[#8E2B1E] hover:bg-[#7A2418] border border-[#5A1A10] text-[#FBF5E6]'
                                    : neutralBlocked
                                      ? 'bg-[#E6D9B8] border border-[#9E845E] text-[#7A6650]'
                                      : hasAccess
                                        ? 'bg-[#D7E4EE] border border-[#4F6F99] text-[#2C5A8E] hover:bg-[#3E6696] hover:text-[#2F2117]'
                                        : 'bg-[#F0E6CB] border border-[#A88A5C] text-[#2F2117] hover:bg-[#E6D9B8] hover:text-[#2F2117]'
                                }`}
                              >
                                {atWarTarget || neutralBlocked ? <Swords className="w-2.5 h-2.5" /> : <MoveRight className="w-2.5 h-2.5" />}
                                <span>
                                  {np.capitalName}
                                  {neutralBlocked ? ' (İzin Yok)' : `${hasAccess ? ' (Geçiş)' : ''} · ${estimateSeasons(stepCost(state, a.ownerId, np))}m`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {p.hasPort && (() => {
                        const neighborSet = new Set(p.neighbors);
                        const seaTargets = Object.values(state.provinces).filter((tp) => {
                          if (!tp.hasPort || neighborSet.has(tp.id)) return false;
                          const holderId = tp.controllerId || tp.ownerId;
                          return holderId !== state.playerNationId && isAtWar(state, state.playerNationId, holderId);
                        });
                        if (seaTargets.length === 0) return null;
                        return (
                          <div className="space-y-1 pt-1 border-t border-[#B89C6E]">
                            <div className="text-[10px] text-[#2C5A8E] font-semibold">Deniz Yoluyla Sefer (kıyıdaki filonun nakliyeleriyle):</div>
                            <div className="flex flex-wrap gap-1">
                              {seaTargets.slice(0, 8).map((tp) => {
                                const plan = planSeaInvasion(state, a.id, tp.id);
                                const blocked = !plan.ok;
                                const ev = { status: blocked ? 'blocked' : plan.dangerZones.length > 0 ? 'dangerous' : 'safe' };
                                const riskLabel = blocked ? 'Olmaz' : plan.dangerZones.length > 0 ? 'Yolda düşman' : `~${plan.seasons} mevsim`;
                                return (
                                  <button
                                    key={tp.id}
                                    disabled={!!a.frontId || ordersRem < 1 || blocked}
                                    data-tip={
                                      plan.reason ??
                                      `Nakliye ${plan.haveTransports}/${plan.neededTransports}. Ordu kıyıdaki filoya biner, filo yol alır, varınca çıkarma yapar (1 emir).`
                                    }
                                    onClick={() => onLaunchBattle(a.id, tp.id)}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                                      blocked
                                        ? 'bg-[#E6D9B8] border border-[#9E845E] text-[#7A6650]'
                                        : ev.status === 'dangerous'
                                          ? 'bg-[#EED6C9] border border-[#A6402F] text-[#8E2B1E] hover:bg-[#8E2B1E] hover:text-[#FBF5E6]'
                                          : 'bg-[#3E6696] hover:bg-[#CFDBE8] border border-[#7C9DC0] text-[#FBF5E6]'
                                    }`}
                                  >
                                    <Anchor className="w-2.5 h-2.5" />
                                    <span>{tp.capitalName} ({riskLabel})</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Quick build on owned provinces */}
        {isOwn && (
          <div className="space-y-2 pt-2 border-t border-[#B89C6E]">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#8E2B1E]">
              <span className="flex items-center gap-1.5">
                <Hammer className="w-3 h-3 text-[#87590F]" />
                <span>Bina & Altyapı İnşası</span>
              </span>
              <span className="font-mono text-[10px] text-[#6B573F]">1 Emir</span>
            </div>
            <div className="text-[11px] text-[#6B573F]">
              Mevcut: {p.buildings.map((b) => `${getBuildingLabel(b.id, p.ownerId, BUILDING_LABELS[b.id], p)} Sv.${b.level}`).join(' · ')}
            </div>
            {provQueue.length > 0 && (
              <div className="space-y-1">
                {provQueue.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg text-[10.5px] tabular-nums"
                  >
                    <div className="min-w-0 truncate text-[#2F2117] font-medium">
                      {getBuildingLabel(q.buildingId, p.ownerId, BUILDING_LABELS[q.buildingId], p)} · {q.turnsRemaining} mevsim
                    </div>
                    <button
                      onClick={() => onCancelConstruction(q.id)}
                      className="text-[#8E2B1E] font-semibold hover:underline shrink-0 cursor-pointer"
                    >
                      İptal
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              {(['altyapi', 'uretim', 'toplum', 'askeri'] as const).map((grp) => {
                // Eyalette hiç kurulamayacak binalar (liman, nehir, kaynak şartı) listelenmez
                const opts = BUILD_OPTIONS.filter((bid) => {
                  const info = BUILDING_INFO[bid];
                  if (info.category !== grp) return false;
                  if (info.requiresPort && !p.hasPort) return false;
                  if (info.requiresRiver && !p.hasRiver) return false;
                  if (info.requiresResource && !(p.resources[info.requiresResource] ?? 0)) return false;
                  return true;
                });
                if (opts.length === 0) return null;
                return (
                  <div key={grp} className="space-y-1.5">
                    <div className="text-[10.5px] font-semibold text-[#87590F] pt-1">{BUILD_GROUP_LABELS[grp]}</div>
              {opts.map((bid) => {
                const info = BUILDING_INFO[bid];
                const cost = BUILDING_COSTS[bid];
                const turns = BUILDING_BUILD_TURNS[bid];
                const unlock = isBuildingUnlocked(state, player, bid, p);
                const disabled = !unlock.ok || player.treasury < cost || ordersRem < 1;
                const label = getBuildingLabel(bid, player.id, BUILDING_LABELS[bid], p);
                return (
                  <button
                    key={bid}
                    disabled={disabled}
                    onClick={() => onBuild(p.id, bid)}
                    className="w-full px-2.5 py-2 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-45 border border-[#B89C6E] rounded-lg text-left cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] text-[#2F2117] font-semibold truncate" data-tip={`${label}: ${info.role}\n${info.effectText}`}>{label}</span>
                      <span className="text-[10.5px] text-[#87590F] font-mono font-semibold tabular-nums shrink-0" data-tip={`İnşa: ${cost} altın, ${turns} mevsim. Bakım: her seviye için mevsimde ${getBuildingUpkeep(bid).toLocaleString('tr-TR')} altın${getBuildingUpkeep(bid) === 0 ? ' (eğitim/sağlık bütçesinden ödenir)' : ''}.`}>{cost}A · {turns}m{getBuildingUpkeep(bid) > 0 ? ` · ${getBuildingUpkeep(bid).toLocaleString('tr-TR')}/m` : ''}</span>
                    </div>
                    <div className="text-[10px] text-[#6B573F] leading-snug mt-0.5">
                      {unlock.ok ? info.effectText : <span className="text-[#8E2B1E] font-medium">{unlock.reason}</span>}
                    </div>
                  </button>
                );
              })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {(() => {
          // Uzaktaki ordularını bu eyalete gönder (yol bulma ile)
          const candidates = Object.values(state.armies)
            .filter((a) => a.ownerId === state.playerNationId && !a.frontId && a.provinceId !== p.id && a.regiments.length > 0)
            .map((a) => {
              const n = computeReach(state, a, 30).get(p.id);
              return n ? { a, eta: estimateSeasons(n.cost), hostile: n.hostile } : null;
            })
            .filter((x): x is { a: typeof armiesHere[number]; eta: number; hostile: boolean } => !!x)
            .sort((x, y) => x.eta - y.eta)
            .slice(0, 5);
          if (candidates.length === 0) return null;
          return (
            <div className="pt-2 border-t border-[#B89C6E] space-y-1.5">
              <div className="text-[11px] font-semibold text-[#8E2B1E]">Buraya Ordu Gönder</div>
              <div className="flex flex-wrap gap-1">
                {candidates.map(({ a, eta, hostile }) => (
                  <button
                    key={a.id}
                    disabled={ordersRem < 1}
                    onClick={() => (hostile ? onLaunchBattle(a.id, p.id) : onMoveArmy(a.id, p.id))}
                    data-tip={`${a.name} (${Math.round(armyMen(a)).toLocaleString('tr-TR')} kişi) en kısa yoldan ${p.name} eyaletine yürür: ~${eta} mevsim. ${hostile ? 'Varınca muharebe, kuşatma ya da işgal başlar.' : ''} 1 emir.`}
                    className={`px-2 py-1 rounded-lg text-[10px] font-medium cursor-pointer disabled:opacity-40 border ${
                      hostile ? 'bg-[#8E2B1E] hover:bg-[#7A2418] border-[#5A1A10] text-[#FBF5E6]' : 'bg-[#F0E6CB] hover:bg-[#E6D9B8] border-[#A88A5C]'
                    }`}
                  >
                    {a.name} · {(armyMen(a) / 1000).toFixed(1)}K · {eta}m
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* If foreign province with no adjacent player army selected */}
        {!isOwn && playerArmiesHere.length === 0 && (
          <div className="pt-2 border-t border-[#B89C6E] text-[11px] text-[#6B573F]">
            Bu eyalete taarruz etmek için yukarıdaki "Buraya Ordu Gönder" düğmelerini kullanın ya da komşu eyaletteki ordunuzu seçip <span className="text-[#8E2B1E] font-semibold">{p.capitalName}</span> düğmesine basın. Varışta düşman ordusu varsa meydan muharebesi, garnizon varsa kuşatma başlar; cepheyi Cepheler ekranından yönetirsiniz.
          </div>
        )}
      </div>
    </aside>
  );
};
