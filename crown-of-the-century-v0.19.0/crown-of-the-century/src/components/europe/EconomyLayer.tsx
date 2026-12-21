import React, { useMemo, useState } from 'react';
import { getBuildingLabel } from '../../core/data/cultureSpheres';
import { ForeignTradePanel } from './ForeignTradePanel';
import {
  BASE_PRICES,
  BUILDING_BUILD_TURNS,
  BUILDING_COSTS,
  BUILDING_INFO,
  CHAIN_EVALUATION_ORDER,
  PRODUCTION_CHAINS,
} from '../../core/data/referenceData';
import {
  getBuildingUpkeep,
  getEffectiveHarvestFactor,
  getNationProvinces,
  getTradeOrderQuote,
  isBuildingUnlocked,
  isGoodUnlocked,
  previewTaxSliderDelta,
} from '../../core/simulation';
import {
  BUILDING_LABELS,
  BuildingId,
  GOOD_LABELS,
  GoodId,
  SEASON_LABELS,
  TERRAIN_LABELS,
  TaxPolicy,
  WEATHER_LABELS,
  WorldState,
} from '../../core/types';

type EconomyTab = 'budget' | 'market' | 'infra';

interface EconomyLayerProps {
  state: WorldState;
  onUpdateTax: (patch: Partial<TaxPolicy>) => void;
  onRepayDebt: (amount: number) => void;
  onTradeGood: (goodId: GoodId, side: 'buy' | 'sell', amount: number) => void;
  onBuild: (provinceId: string, buildingId: BuildingId) => void;
  onCancelConstruction: (projectId: string) => void;
}

const SLIDERS: Array<{
  key: keyof TaxPolicy;
  label: string;
  group: 'income' | 'spend';
  hint: string;
}> = [
  {
    key: 'landTax',
    label: 'Toprak Vergisi (Doğrudan)',
    group: 'income',
    hint: 'Köylü ve tarım gelirinden alınır; özerklik ve huzursuzluk verimi düşürür.',
  },
  {
    key: 'consumptionTax',
    label: 'Tüketim Vergisi (Dolaylı)',
    group: 'income',
    hint: 'Tüm halktan alınır; yüksek oran alt sınıfların yaşam standardını düşürür.',
  },
  {
    key: 'incomeTax',
    label: 'Gelir / Sermaye Vergisi',
    group: 'income',
    hint: 'Burjuva, zanaatkar ve (muafiyet yoksa) soyludan alınır; %55 üstü tepki doğurur.',
  },
  {
    key: 'tariff',
    label: 'Gümrük Tarifesi',
    group: 'income',
    hint: 'Liman, ticaret anlaşması, fabrika ve ray üzerinden alınır; abluka geliri %35 keser.',
  },
  {
    key: 'educationBudget',
    label: 'Eğitim Bütçesi',
    group: 'spend',
    hint: 'Okuryazarlık artışını ve mevsimlik bilimsel araştırma puanını büyütür.',
  },
  {
    key: 'healthBudget',
    label: 'Sağlık & Hijyen Bütçesi',
    group: 'spend',
    hint: 'Ortalama sağlık seviyesini ve nüfus artışını yükseltir, salgın riskini azaltır.',
  },
  {
    key: 'militaryBudget',
    label: 'Askeri Harcama',
    group: 'spend',
    hint: 'Kara ordusu ve donanma bakımını finanse eder; yetersiz bütçe morali düşürür.',
  },
  {
    key: 'bureaucracyBudget',
    label: 'Bürokrasi & Maliye',
    group: 'spend',
    hint: 'Vergi kaçağını azaltır ve mevsimlik Emir puanı kapasitesini destekler.',
  },
];

const QUICK_INFRA_BUILDS: BuildingId[] = [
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
  'granary',
  'canal',
  'cotton_plantation',
  'vineyard',
  'arsenal',
  'chemical_plant',
];

const ALL_BUILDING_IDS: BuildingId[] = [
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
  'printing_press',
  'school',
  'university',
  'hospital',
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

const BUILDING_CATEGORY_LABELS: Record<'uretim' | 'altyapi' | 'toplum' | 'askeri', string> = {
  uretim: 'Üretim',
  altyapi: 'Altyapı',
  toplum: 'Toplum & Bilim',
  askeri: 'Askeri',
};

function getPriceRegimeLabel(ratio: number): { text: string; colorClass: string } {
  if (ratio <= 0.72) return { text: 'Çok Ucuz', colorClass: 'text-[#2E6B3A]' };
  if (ratio <= 0.9) return { text: 'Ucuz', colorClass: 'text-[#2C5A8E]' };
  if (ratio >= 1.65) return { text: 'Kıtlık', colorClass: 'text-[#8E2B1E]' };
  if (ratio >= 1.25) return { text: 'Pahalı', colorClass: 'text-[#87590F]' };
  return { text: 'Dengeli', colorClass: 'text-[#6B573F]' };
}

function PriceSparkline({ points, base }: { points: number[]; base: number }) {
  const safe = points.length >= 2 ? points : [base, points[0] ?? base];
  const min = Math.min(base * 0.4, ...safe);
  const max = Math.max(base * 1.4, ...safe);
  const span = Math.max(1, max - min);
  const w = 220;
  const h = 58;
  const pad = 6;
  const coords = safe.map((val, i) => {
    const x = pad + (i / Math.max(1, safe.length - 1)) * (w - pad * 2);
    const y = h - pad - ((val - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const baseY = h - pad - ((base - min) / span) * (h - pad * 2);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14 overflow-visible" aria-label="Fiyat Trendi">
      <line
        x1={pad}
        y1={baseY}
        x2={w - pad}
        y2={baseY}
        stroke="#B89C6E"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <polyline
        fill="none"
        stroke="#8E2B1E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
      {safe.map((val, i) => {
        if (i !== safe.length - 1) return null;
        const x = pad + (i / Math.max(1, safe.length - 1)) * (w - pad * 2);
        const y = h - pad - ((val - min) / span) * (h - pad * 2);
        return <circle key={i} cx={x} cy={y} r="3" fill="#8E2B1E" />;
      })}
    </svg>
  );
}

export const EconomyLayer: React.FC<EconomyLayerProps> = ({
  state,
  onUpdateTax,
  onRepayDebt,
  onTradeGood,
  onBuild,
  onCancelConstruction,
}) => {
  const [tab, setTab] = useState<EconomyTab>('budget');
  const [selectedGood, setSelectedGood] = useState<GoodId>('steel');
  const [sortMode, setSortMode] = useState<'ma_asc' | 'ma_desc' | 'pop_desc'>('ma_asc');
  const [lowAccessOnly, setLowAccessOnly] = useState(false);
  const [showBuildingGuide, setShowBuildingGuide] = useState(true);

  const player = state.nations[state.playerNationId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const constructionQueue = player.constructionQueue ?? [];
  const b = player.lastBudget;
  const provs = useMemo(() => getNationProvinces(state, player.id), [state, player.id]);
  const weather = state.weather ?? 'normal';
  const harvestMult = getEffectiveHarvestFactor(state);

  const avgMarketAccess = useMemo(() => {
    if (provs.length === 0) return 0;
    return Math.round(provs.reduce((s, p) => s + (p.marketAccess?.total ?? 60), 0) / provs.length);
  }, [provs]);

  const bottleneckCount = useMemo(() => {
    return CHAIN_EVALUATION_ORDER.filter(
      (gid) => isGoodUnlocked(state, player, gid) && (player.productionChains?.[gid]?.efficiency ?? 100) < 95
    ).length;
  }, [state, player]);

  const sliderDeltas = useMemo(() => {
    const map = {} as Record<keyof TaxPolicy, number>;
    for (const s of SLIDERS) {
      map[s.key] = previewTaxSliderDelta(state, s.key, 5);
    }
    return map;
  }, [state]);

  const filteredProvs = useMemo(() => {
    const baseList = lowAccessOnly
      ? provs.filter((p) => (p.marketAccess?.total ?? 100) < 70)
      : [...provs];
    baseList.sort((a, c) => {
      if (sortMode === 'ma_asc') return (a.marketAccess?.total ?? 0) - (c.marketAccess?.total ?? 0);
      if (sortMode === 'ma_desc') return (c.marketAccess?.total ?? 0) - (a.marketAccess?.total ?? 0);
      const popA = a.pops.reduce((s, g) => s + g.size, 0);
      const popC = c.pops.reduce((s, g) => s + g.size, 0);
      return popC - popA;
    });
    return baseList;
  }, [provs, lowAccessOnly, sortMode]);

  const selectedChain = player.productionChains?.[selectedGood];
  const selectedDef = PRODUCTION_CHAINS[selectedGood];
  const selectedUnlocked = isGoodUnlocked(state, player, selectedGood);
  const selectedPrice = state.marketPrices[selectedGood] ?? BASE_PRICES[selectedGood];
  const selectedRatio = selectedPrice / BASE_PRICES[selectedGood];
  const selectedRegime = getPriceRegimeLabel(selectedRatio);
  const selectedHistory = state.priceHistory?.[selectedGood] ?? [selectedPrice];
  const priceDeltaPct = Math.round((selectedRatio - 1) * 100);
  const selectedStock = player.goodsStock[selectedGood] ?? 0;

  const buy5Cost = getTradeOrderQuote(state, selectedGood, 'buy', 5);
  const buy20Cost = getTradeOrderQuote(state, selectedGood, 'buy', 20);
  const sell5Gain = getTradeOrderQuote(state, selectedGood, 'sell', 5);
  const sell20Gain = getTradeOrderQuote(state, selectedGood, 'sell', 20);

  const grossTax = b.grossTax ?? b.landTax + b.consumptionTax + b.incomeTax + b.tariff;
  const totalExpenses =
    b.totalExpenses ?? b.educationCost + b.healthCost + b.militaryCost + (b.buildingUpkeep ?? 0) + b.bureaucracyCost + b.debtInterest;
  const leakPct = grossTax > 0 ? Math.round((b.adminLoss / grossTax) * 100) : 0;
  const taxBurdenPct = player.taxPolicy.landTax + player.taxPolicy.consumptionTax;

  return (
    <div className="h-full overflow-y-auto p-4 bg-[#E6D9B8] text-[#2F2117]">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Header & Interactive Tab Bar */}
        <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b-2 border-[#B89C6E]">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#8E2B1E]">
              Ekonomi, 15 Mallı Piyasa ve Devlet Maliyesi
            </h2>
            <p className="text-xs text-[#6B573F] tabular-nums">
              Hasat: {SEASON_LABELS[state.season]} · {WEATHER_LABELS[weather]} (×{harvestMult.toFixed(2)}) · Ort. Pazar Erişimi %{avgMarketAccess} · Fiyat Bandı %40–%250
              {bottleneckCount > 0 ? ` · ${bottleneckCount} üretim darboğazı` : ' · Zincirler verimli'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg">
            <button
              onClick={() => setTab('budget')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'budget' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Bütçe ve Vergi
            </button>
            <button
              onClick={() => setTab('market')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'market' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Üretim ve Pazar (15)
            </button>
            <button
              onClick={() => setTab('infra')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'infra' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Altyapı ve Binalar (18)
            </button>
          </div>
        </div>

        {/* Quiet KPI Summary Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs tabular-nums">
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Hazine</div>
            <div className="font-mono text-base font-bold text-[#8E2B1E]">{Math.round(player.treasury)}</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Mevsimsel Denge</div>
            <div className={`font-mono text-base font-bold ${b.net >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
              {b.net >= 0 ? '+' : ''}{b.net}
            </div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Devlet Borcu</div>
            <div className="font-mono text-base font-bold text-[#2F2117]">{Math.round(player.debt)}</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Mevsimlik Faiz (%{player.interestRate})</div>
            <div className="font-mono text-base font-bold text-[#8E2B1E]">-{b.debtInterest}</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Bürokrasi Verimi</div>
            <div className="font-mono text-base font-bold text-[#2C5A8E]">%{player.bureaucracyEfficiency}</div>
          </div>
        </div>

        {/* ============ TAB 1: BUDGET, TAX, TARIFF & DEBT ============ */}
        {tab === 'budget' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 atlas-panel p-4 space-y-4">
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#8E2B1E]">Vergi ve Gümrük Oranları</h3>
                  <span className="text-[11px] text-[#6B573F] tabular-nums">
                    Toprak+Tüketim: %{taxBurdenPct}
                    {taxBurdenPct > 115 ? ' (radikallik riski)' : taxBurdenPct > 105 ? ' (yaşam baskısı)' : ''}
                  </span>
                </div>
                <div className="space-y-3 text-xs tabular-nums">
                  {SLIDERS.filter((s) => s.group === 'income').map((s) => {
                    const delta5 = sliderDeltas[s.key];
                    return (
                      <label key={s.key} className="block space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#2F2117] font-semibold">{s.label}</span>
                          <span className="font-mono font-bold text-[#87590F]">%{player.taxPolicy[s.key]}</span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={95}
                          step={5}
                          value={player.taxPolicy[s.key]}
                          onChange={(e) => onUpdateTax({ [s.key]: Number(e.target.value) })}
                          className="w-full accent-[#8E2B1E] cursor-pointer"
                        />
                        <div className="text-[11px] text-[#6B573F] leading-snug">
                          {s.hint}{' '}
                          <span className={`font-mono font-semibold ${delta5 >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                            +%5 ayarda: {delta5 >= 0 ? '+' : ''}{delta5} net/mevsim
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#B89C6E]">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#8E2B1E]">Kamu Harcama Oranları</h3>
                  <span className="text-[11px] text-[#6B573F] tabular-nums">
                    Vergi kaçağı: %{leakPct} · Araştırma: +{player.lastResearchGain ?? 0}/mevsim
                  </span>
                </div>
                <div className="space-y-3 text-xs tabular-nums">
                  {SLIDERS.filter((s) => s.group === 'spend').map((s) => {
                    const delta5 = sliderDeltas[s.key];
                    return (
                      <label key={s.key} className="block space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#2F2117] font-semibold">{s.label}</span>
                          <span className="font-mono font-bold text-[#2C5A8E]">%{player.taxPolicy[s.key]}</span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={95}
                          step={5}
                          value={player.taxPolicy[s.key]}
                          onChange={(e) => onUpdateTax({ [s.key]: Number(e.target.value) })}
                          className="w-full accent-[#2C5A8E] cursor-pointer"
                        />
                        <div className="text-[11px] text-[#6B573F] leading-snug">
                          {s.hint}{' '}
                          <span className={`font-mono font-semibold ${delta5 >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                            +%5 ayarda: {delta5 >= 0 ? '+' : ''}{delta5} net/mevsim
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="atlas-panel p-4 space-y-3 text-xs tabular-nums">
                <h3 className="text-xs font-semibold text-[#8E2B1E]">Mevsimlik Bütçe Dökümü</h3>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#6B573F] pb-1 border-b border-[#B89C6E]">Gelirler</div>
                    <div className="flex justify-between"><span>Toprak Vergisi</span><span className="font-mono font-semibold text-[#2E6B3A]">+{b.landTax}</span></div>
                    <div className="flex justify-between"><span>Tüketim Vergisi</span><span className="font-mono font-semibold text-[#2E6B3A]">+{b.consumptionTax}</span></div>
                    <div className="flex justify-between"><span>Gelir Vergisi</span><span className="font-mono font-semibold text-[#2E6B3A]">+{b.incomeTax}</span></div>
                    <div className="flex justify-between"><span>Gümrük Tarifesi</span><span className="font-mono font-semibold text-[#2E6B3A]">+{b.tariff}</span></div>
                    <div className="flex justify-between"><span>Dış Ticaret Dengesi</span><span className={`font-mono font-semibold ${b.tradeExport >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>{b.tradeExport >= 0 ? '+' : ''}{b.tradeExport}</span></div>
                    {(b.merchantIncome ?? 0) > 0 && (
                      <div className="flex justify-between pl-3 text-[11px] text-[#6B573F]" data-tip="Ticaret gemilerinin getirdiği gelir; dış ticaret dengesine dahildir. Abluka bu geliri de keser.">
                        <span>· Ticaret filosu</span>
                        <span className="font-mono">+{(b.merchantIncome ?? 0).toFixed(1).replace('.', ',')}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-1 border-t border-[#B89C6E] font-semibold">
                      <span>Brüt Vergi</span>
                      <span className="font-mono text-[#2F2117]">+{grossTax}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#6B573F] pb-1 border-b border-[#B89C6E]">Giderler ve Kayıp</div>
                    <div className="flex justify-between"><span>Bürokratik Kaçak</span><span className="font-mono font-semibold text-[#8E2B1E]">-{b.adminLoss}</span></div>
                    <div className="flex justify-between"><span>Eğitim</span><span className="font-mono font-semibold text-[#8E2B1E]">-{b.educationCost}</span></div>
                    <div className="flex justify-between"><span>Sağlık</span><span className="font-mono font-semibold text-[#8E2B1E]">-{b.healthCost}</span></div>
                    <div className="flex justify-between" data-tip="Askerî giderlerin toplamı: sahra orduları, garnizonlar, donanma ve askerî binalar (kale, kışla, tersane). Askerî bütçe oranı bunların çoğunu ölçekler.">
                      <span>Askerî Giderler</span><span className="font-mono font-semibold text-[#8E2B1E]">-{b.militaryCost}</span>
                    </div>
                    {b.armyUpkeep !== undefined && (
                      <div className="pl-3 space-y-0.5 text-[11px] text-[#6B573F]">
                        <div className="flex justify-between" data-tip="Her sahra askeri için bakım (yaklaşık 700 askere mevsimde 1 altın, askerî bütçe %50'de). Kışlalar indirim sağlar."><span>· Sahra orduları</span><span className="font-mono">-{b.armyUpkeep}</span></div>
                        <div className="flex justify-between" data-tip="Eyalet garnizonları (yaklaşık 2.500 askere 1 altın)."><span>· Garnizonlar</span><span className="font-mono">-{b.garrisonUpkeep ?? 0}</span></div>
                        <div className="flex justify-between" data-tip="Gemi başına bakım: fırkateyn, zırhlı, nakliye."><span>· Donanma</span><span className="font-mono">-{b.fleetUpkeep ?? 0}</span></div>
                        <div className="flex justify-between" data-tip="Kale, kışla ve tersane bakımı (seviye başına)."><span>· Askerî binalar</span><span className="font-mono">-{b.militaryBuildingUpkeep ?? 0}</span></div>
                      </div>
                    )}
                    <div className="flex justify-between" data-tip="Askerî olmayan binaların bakımı: her seviye için mevsimde inşa bedelinin yaklaşık %0,5'i. Okul, üniversite ve hastane eğitim/sağlık bütçesinden ödenir.">
                      <span>Bina Bakımı</span><span className="font-mono font-semibold text-[#8E2B1E]">-{b.buildingUpkeep ?? 0}</span>
                    </div>
                    <div className="flex justify-between"><span>İdare, Ajan, Sömürge</span><span className="font-mono font-semibold text-[#8E2B1E]">-{b.bureaucracyCost}</span></div>
                    <div className="flex justify-between"><span>Borç Faizi</span><span className="font-mono font-semibold text-[#8E2B1E]">-{b.debtInterest}</span></div>
                    <div className="flex justify-between pt-1 border-t border-[#B89C6E] font-semibold">
                      <span>Toplam Gider</span>
                      <span className="font-mono text-[#8E2B1E]">-{totalExpenses}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#B89C6E] flex items-center justify-between text-sm font-semibold">
                  <span className="text-[#2F2117]">Net Mevsimsel Bakiye</span>
                  <span className={`font-mono ${b.net >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                    {b.net >= 0 ? '+' : ''}{b.net}
                  </span>
                </div>
                <div className="text-[11px] text-[#6B573F]">
                  Enflasyon: %{player.inflation} · Gelir vergisi %55 üstünde soylu/burjuva tepkisi başlar · Kaydırıcıları hareket ettirmek Emir puanı harcamaz.
                </div>
              </div>

              <div className="atlas-panel p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#8E2B1E]">Borç Yönetimi</h3>
                  <span className="text-[11px] text-[#6B573F] tabular-nums">
                    Yıllık faiz %{player.interestRate} · Kalan {Math.round(player.debt)}
                  </span>
                </div>
                <p className="text-[11px] text-[#6B573F]">
                  Bütçe açığı verildiğinde açık otomatik olarak borca yazılır, enflasyon +0,6 artar ve faiz yükü büyür. Fazla hazineyle anapara kapatarak faiz giderini düşürebilirsin.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    disabled={player.debt <= 0 || player.treasury < 1 || ordersRem < 1}
                    onClick={() => onRepayDebt(100)}
                    className="px-3 py-1.5 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-40 border border-[#B89C6E] rounded-lg text-xs font-semibold text-[#2F2117] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    100 Öde
                  </button>
                  <button
                    disabled={player.debt <= 0 || player.treasury < 1 || ordersRem < 1}
                    onClick={() => onRepayDebt(500)}
                    className="px-3 py-1.5 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-40 border border-[#B89C6E] rounded-lg text-xs font-semibold text-[#2F2117] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    500 Öde
                  </button>
                  <button
                    disabled={player.debt <= 0 || player.treasury < 1 || ordersRem < 1}
                    onClick={() => onRepayDebt(player.debt)}
                    className="px-3 py-1.5 bg-[#E6D9B8] hover:bg-[#E2D3AE] disabled:opacity-40 border border-[#CDB78C] rounded-lg text-xs font-semibold text-[#2F2117] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    Mümkün Olanı Kapat
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============ TAB 2: 15-GOOD PRODUCTION CHAINS, PRICES & TRADING ============ */}
        {tab === 'market' && (
          <div className="space-y-4">
            <ForeignTradePanel state={state} />
            {/* Selected Good Focus Card + Strategic Stockpile Trade */}
            <div className="atlas-panel p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-7 space-y-2">
                <div className="text-[11px] text-[#6B573F]">
                  {selectedDef.stageLabel}
                  {selectedDef.isAgricultural ? ' · Tarımsal (mevsim ve hava duyarlı)' : ''}
                  {!selectedUnlocked && selectedDef.availableFromYear
                    ? ` · ${selectedDef.availableFromYear} yılı veya ilgili teknolojiyle açılır`
                    : ''}
                </div>
                <div className="flex flex-wrap items-baseline gap-3">
                  <h3 className="font-display text-lg font-bold text-[#8E2B1E]">{GOOD_LABELS[selectedGood]}</h3>
                  <span className="font-mono text-base font-bold text-[#87590F] tabular-nums">
                    {selectedPrice.toFixed(1)}
                  </span>
                  <span className={`font-mono text-xs font-semibold tabular-nums ${selectedRegime.colorClass}`}>
                    ×{selectedRatio.toFixed(2)} {selectedRegime.text} ({priceDeltaPct >= 0 ? '+' : ''}{priceDeltaPct}%)
                  </span>
                  <span className="text-xs text-[#6B573F] tabular-nums">
                    Temel {BASE_PRICES[selectedGood]}
                  </span>
                </div>

                <div className="text-xs text-[#2F2117] tabular-nums">
                  Zincir:{' '}
                  {Object.keys(selectedDef.inputs).length === 0 ? (
                    <span className="text-[#6B573F]">Doğrudan doğal kaynak / tarım üretimi</span>
                  ) : (
                    <span>
                      {(Object.entries(selectedDef.inputs) as Array<[GoodId, number]>)
                        .map(([inp, amt]) => `${amt} ${GOOD_LABELS[inp]}`)
                        .join(' + ')}{' '}
                      → 1 {GOOD_LABELS[selectedGood]}
                    </span>
                  )}
                </div>

                {selectedChain && (
                  <div className="text-xs tabular-nums text-[#6B573F]">
                    Üretim {selectedChain.produced} / Potansiyel {selectedChain.potential} · Verim %{selectedChain.efficiency} · Depo {selectedStock}
                    {selectedChain.limitingInput ? (
                      <span className="text-[#8E2B1E] font-semibold">
                        {' '}· Darboğaz: {GOOD_LABELS[selectedChain.limitingInput]} yetersiz
                      </span>
                    ) : (
                      <span className="text-[#2E6B3A] font-semibold"> · Sorunsuz</span>
                    )}
                  </div>
                )}

                {/* Strategic Reserve Buy/Sell */}
                <div className="pt-2 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                  <span className="text-[#6B573F] mr-1">Stok Ticareti (1 Emir):</span>
                  <button
                    disabled={!selectedUnlocked || player.treasury < buy5Cost || ordersRem < 1}
                    onClick={() => onTradeGood(selectedGood, 'buy', 5)}
                    className="px-2.5 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    +5 Al <span className="font-mono font-semibold text-[#8E2B1E]">-{buy5Cost}</span>
                  </button>
                  <button
                    disabled={!selectedUnlocked || player.treasury < buy20Cost || ordersRem < 1}
                    onClick={() => onTradeGood(selectedGood, 'buy', 20)}
                    className="px-2.5 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    +20 Al <span className="font-mono font-semibold text-[#8E2B1E]">-{buy20Cost}</span>
                  </button>
                  <button
                    disabled={!selectedUnlocked || selectedStock < 5 || ordersRem < 1}
                    onClick={() => onTradeGood(selectedGood, 'sell', 5)}
                    className="px-2.5 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    5 Sat <span className="font-mono font-semibold text-[#2E6B3A]">+{sell5Gain}</span>
                  </button>
                  <button
                    disabled={!selectedUnlocked || selectedStock < 20 || ordersRem < 1}
                    onClick={() => onTradeGood(selectedGood, 'sell', 20)}
                    className="px-2.5 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] rounded-lg text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    20 Sat <span className="font-mono font-semibold text-[#2E6B3A]">+{sell20Gain}</span>
                  </button>
                </div>
              </div>

              <div className="md:col-span-5 atlas-well p-3">
                <div className="flex justify-between text-[11px] text-[#6B573F] mb-1">
                  <span>Son {selectedHistory.length} mevsim fiyat seyri</span>
                  <span className="font-mono tabular-nums">Kesikli çizgi: temel ({BASE_PRICES[selectedGood]})</span>
                </div>
                <PriceSparkline points={selectedHistory} base={BASE_PRICES[selectedGood]} />
              </div>
            </div>

            {/* Full 15-Good Interactive Table */}
            <div className="atlas-panel p-4 overflow-x-auto">
              <table className="w-full text-xs tabular-nums min-w-[720px]">
                <thead>
                  <tr className="text-left text-[#6B573F] border-b border-[#B89C6E]">
                    <th className="py-2 font-semibold">Mal</th>
                    <th className="py-2 font-semibold">Aşama / Durum</th>
                    <th className="py-2 font-semibold text-right">Fiyat</th>
                    <th className="py-2 font-semibold text-right">Temele Göre</th>
                    <th className="py-2 font-semibold text-right">Üretim</th>
                    <th className="py-2 font-semibold text-right">Tüketim</th>
                    <th className="py-2 font-semibold text-right">Net / Mevsim</th>
                    <th className="py-2 font-semibold text-right">Stok</th>
                    <th className="py-2 font-semibold text-right">Zincir Verimi</th>
                  </tr>
                </thead>
                <tbody>
                  {CHAIN_EVALUATION_ORDER.map((gid) => {
                    const unlocked = isGoodUnlocked(state, player, gid);
                    const def = PRODUCTION_CHAINS[gid];
                    const price = state.marketPrices[gid] ?? BASE_PRICES[gid];
                    const ratio = price / BASE_PRICES[gid];
                    const regime = getPriceRegimeLabel(ratio);
                    const prod = player.goodsProduced?.[gid] ?? 0;
                    const cons = player.goodsConsumed?.[gid] ?? 0;
                    const net = player.goodsNet[gid] ?? 0;
                    const chain = player.productionChains?.[gid];
                    const eff = chain?.efficiency ?? 100;
                    const active = selectedGood === gid;
                    return (
                      <tr
                        key={gid}
                        onClick={() => setSelectedGood(gid)}
                        className={`border-b border-[#B89C6E] last:border-0 cursor-pointer transition-colors ${
                          active ? 'bg-[#E2D3AE]' : 'hover:bg-[#E7D4A6]'
                        } ${!unlocked ? 'opacity-55' : ''}`}
                      >
                        <td className="py-2 font-semibold text-[#2F2117]">{GOOD_LABELS[gid]}</td>
                        <td className="py-2 text-[#6B573F]">
                          {def.stageLabel}
                          {!unlocked && def.availableFromYear ? ` · ${def.availableFromYear}+ keşif` : ''}
                        </td>
                        <td className="py-2 text-right font-mono font-semibold text-[#87590F]">{price.toFixed(1)}</td>
                        <td className={`py-2 text-right font-mono font-semibold ${regime.colorClass}`}>
                          ×{ratio.toFixed(2)} {regime.text}
                        </td>
                        <td className="py-2 text-right font-mono text-[#2F2117]">{prod.toFixed(1)}</td>
                        <td className="py-2 text-right font-mono text-[#6B573F]">{cons.toFixed(1)}</td>
                        <td className={`py-2 text-right font-mono font-semibold ${net >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                          {net >= 0 ? '+' : ''}{net.toFixed(1)}
                        </td>
                        <td className="py-2 text-right font-mono text-[#2F2117]">{player.goodsStock[gid] ?? 0}</td>
                        <td className={`py-2 text-right font-mono font-semibold ${eff < 95 ? 'text-[#8E2B1E]' : 'text-[#2E6B3A]'}`}>
                          {unlocked ? `%${eff}${chain?.limitingInput ? ` (${GOOD_LABELS[chain.limitingInput]})` : ''}` : 'Kilitli'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============ TAB 3: INFRASTRUCTURE, 18-BUILDING GUIDE & PROVINCES ============ */}
        {tab === 'infra' && (
          <div className="space-y-3">
            {/* Building Role Reference Guide */}
            <div className="atlas-panel p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#8E2B1E]">Bina Rehberi ve İşlevleri (18 Yapı)</h3>
                  <p className="text-[11px] text-[#6B573F]">
                    Her binanın ne ürettiği, maliyet/süre bilgisi ve açılış şartı.
                  </p>
                </div>
                <button
                  onClick={() => setShowBuildingGuide((v) => !v)}
                  className="px-2.5 py-1 bg-[#E2D3AE] hover:bg-[#E2D3AE] border border-[#B89C6E] rounded-lg text-[11px] font-semibold text-[#2F2117] cursor-pointer whitespace-nowrap"
                >
                  {showBuildingGuide ? 'Gizle' : 'Göster'}
                </button>
              </div>
              {showBuildingGuide && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2.5 text-xs pt-2 border-t border-[#B89C6E]">
                  {ALL_BUILDING_IDS.map((bid) => {
                    const info = BUILDING_INFO[bid];
                    const check = isBuildingUnlocked(state, player, bid);
                    return (
                      <div key={bid} className={`py-1.5 border-b border-[#B89C6E] ${!check.ok ? 'opacity-60' : ''}`}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-[#2F2117]">{getBuildingLabel(bid, player.id, BUILDING_LABELS[bid])}</span>
                          <span className="font-mono text-[10.5px] font-semibold text-[#87590F] tabular-nums shrink-0">
                            {BUILDING_COSTS[bid]}A · {BUILDING_BUILD_TURNS[bid]}m · {getBuildingUpkeep(bid) > 0 ? `bakım ${getBuildingUpkeep(bid).toLocaleString('tr-TR')}/m` : 'bakım bütçeden'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#6B573F] mt-0.5 leading-snug">
                          {BUILDING_CATEGORY_LABELS[info.category]} · {info.role}
                        </div>
                        <div className="text-[10.5px] text-[#2F2117] mt-0.5">
                          Etki: {info.effectText}
                          {!check.ok && check.reason ? (
                            <span className="text-[#8E2B1E] font-medium"> · Kilitli: {check.reason}</span>
                          ) : null}
                          {check.ok && info.requiresResource ? (
                            <span className="text-[#2C5A8E] font-medium"> · {info.requiresResource === 'oil' ? 'Petrol' : 'Kauçuk'} yatağı olan eyalette</span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {constructionQueue.length > 0 && (
              <div className="atlas-panel p-3 space-y-2">
                <div className="text-xs font-semibold text-[#8E2B1E]">
                  Devam Eden İnşaatlar ({constructionQueue.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs tabular-nums">
                  {constructionQueue.map((q) => {
                    const provName = state.provinces[q.provinceId]?.name ?? q.provinceId;
                    return (
                      <div
                        key={q.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 atlas-well"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#2F2117] truncate">{BUILDING_LABELS[q.buildingId]}</div>
                          <div className="text-[11px] text-[#6B573F] truncate">
                            {provName} · {q.turnsRemaining}/{q.totalTurns} mevsim kaldı
                          </div>
                        </div>
                        <button
                          onClick={() => onCancelConstruction(q.id)}
                          className="text-[11px] font-semibold text-[#8E2B1E] hover:underline shrink-0 cursor-pointer"
                        >
                          İptal
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#6B573F] tabular-nums">
                {provs.length} eyalet · Ort. pazar erişimi %{avgMarketAccess} · Kalan Emir {ordersRem}/{player.ordersMax ?? 10} (her inşaat 1 Emir).
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setLowAccessOnly((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    lowAccessOnly
                      ? 'bg-[#8E2B1E] border-[#5A1A10] text-[#FBF5E6]'
                      : 'bg-[#F0E6CB] border-[#B89C6E] text-[#6B573F] hover:text-[#2F2117]'
                  }`}
                >
                  Düşük Erişim (&lt;%70)
                </button>
                <button
                  onClick={() => setSortMode('ma_asc')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    sortMode === 'ma_asc' ? 'bg-[#E6D9B8] text-[#2F2117] border-[#CDB78C]' : 'bg-[#F0E6CB] border-[#B89C6E] text-[#6B573F]'
                  }`}
                >
                  Erişim ↑
                </button>
                <button
                  onClick={() => setSortMode('ma_desc')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    sortMode === 'ma_desc' ? 'bg-[#E6D9B8] text-[#2F2117] border-[#CDB78C]' : 'bg-[#F0E6CB] border-[#B89C6E] text-[#6B573F]'
                  }`}
                >
                  Erişim ↓
                </button>
                <button
                  onClick={() => setSortMode('pop_desc')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    sortMode === 'pop_desc' ? 'bg-[#E6D9B8] text-[#2F2117] border-[#CDB78C]' : 'bg-[#F0E6CB] border-[#B89C6E] text-[#6B573F]'
                  }`}
                >
                  Nüfus
                </button>
              </div>
            </div>

            <div className="atlas-panel p-4 overflow-x-auto">
              <table className="w-full text-xs tabular-nums min-w-[860px]">
                <thead>
                  <tr className="text-left text-[#6B573F] border-b border-[#B89C6E]">
                    <th className="py-2 font-semibold">Eyalet</th>
                    <th className="py-2 font-semibold">Coğrafya / Kaynak</th>
                    <th className="py-2 font-semibold text-right">Erişim</th>
                    <th className="py-2 font-semibold">Mevcut Yapılar</th>
                    <th className="py-2 font-semibold text-right">Hızlı İnşa</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProvs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#6B573F]">
                        Bu filtreyle eşleşen eyalet bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    filteredProvs.map((p) => {
                      const ma = p.marketAccess?.total ?? 60;
                      const bSummary = p.buildings
                        .map((bl) => `${BUILDING_INFO[bl.id].shortLabel} ${bl.level}`)
                        .join(' · ');
                      const resSummary = Object.keys(p.resources)
                        .map((gid) => GOOD_LABELS[gid as GoodId] ?? gid)
                        .join(', ');
                      return (
                        <tr key={p.id} className="border-b border-[#B89C6E] last:border-0">
                          <td className="py-2.5">
                            <div className="font-semibold text-[#2F2117]">
                              {p.isCapital ? '★ ' : ''}{p.name}
                            </div>
                            <div className="text-[10.5px] text-[#6B573F]">
                              {p.capitalName} · Özerklik {p.autonomy}%
                            </div>
                          </td>
                          <td className="py-2.5 text-[#6B573F]">
                            <div>
                              {TERRAIN_LABELS[p.terrain]}
                              {p.hasRiver ? ' · Nehir' : ''}
                              {p.hasPort ? ' · Liman' : ''}
                            </div>
                            <div className="text-[10.5px] text-[#2F2117] font-medium">{resSummary}</div>
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold">
                            <span className={ma >= 80 ? 'text-[#2E6B3A]' : ma >= 60 ? 'text-[#87590F]' : 'text-[#8E2B1E]'}>
                              %{ma}
                            </span>
                          </td>
                          <td className="py-2.5 text-[11px] text-[#6B573F] max-w-[180px] truncate" title={bSummary}>
                            {bSummary}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1 max-w-[380px]">
                              {QUICK_INFRA_BUILDS.map((bid) => {
                                const info = BUILDING_INFO[bid];
                                if (bid === 'port' && !p.hasPort) return null;
                                if (info.requiresResource && !(p.resources[info.requiresResource] ?? 0)) return null;
                                if (info.requiresRiver && !p.hasRiver) return null;
                                const unlock = isBuildingUnlocked(state, player, bid, p);
                                const cost = BUILDING_COSTS[bid];
                                const disabled = !unlock.ok || player.treasury < cost || ordersRem < 1;
                                const titleText = !unlock.ok
                                  ? `${BUILDING_LABELS[bid]} — Kilitli: ${unlock.reason}`
                                  : `${BUILDING_LABELS[bid]}: ${info.role} (${info.effectText} · ${cost}A · ${BUILDING_BUILD_TURNS[bid]}m · 1 Emir · bakım ${getBuildingUpkeep(bid).toLocaleString('tr-TR')}/mevsim)`;
                                return (
                                  <button
                                    key={bid}
                                    disabled={disabled}
                                    onClick={() => onBuild(p.id, bid)}
                                    title={titleText}
                                    className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                                  >
                                    {info.shortLabel} <span className="text-[#87590F] font-mono font-semibold">{cost}</span>
                                    {!unlock.ok ? <span className="text-[#8E2B1E] font-semibold"> · K</span> : <span className="text-[#6B573F] font-mono">·{BUILDING_BUILD_TURNS[bid]}m</span>}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
