import React, { useMemo, useState } from 'react';
import { BUILDING_BUILD_TURNS, BUILDING_COSTS, BUILDING_INFO, TECH_ITEMS } from '../../core/data/referenceData';
import {
  computeUrbanizationPct,
  getAcceptCultureCost,
  getCultureAcceptInfo,
  getMaxAcceptedCultures,
  getNationAvgLiteracy,
  getNationAvgSOL,
  getNationPopulation,
  getNationProvinces,
  getResearchGainBreakdown,
  isGoodUnlocked,
} from '../../core/simulation';
import { BuildingId, POP_CLASS_LABELS, PopClass, WorldState } from '../../core/types';

type SocietyTab = 'classes' | 'demographics' | 'education';
type DemoFilter = 'all' | 'trouble' | 'minority' | 'radical';

interface SocietyLayerProps {
  state: WorldState;
  onOpenTechLayer: () => void;
  onBuild: (provinceId: string, buildingId: BuildingId) => void;
  onRelief: (provinceId: string) => void;
  onQuarantine: (provinceId: string) => void;
  onSuppressStrike: (provinceId: string) => void;
  onAcceptCulture: (cultureName: string) => void;
}

const POP_CLASS_EXPLAIN: Record<PopClass, string> = {
  peasant: 'Toprak vergisi öder · tahıl/tekstil açığından ilk etkilenir',
  worker: 'Fabrika ve üretim gücü · elektrik/petrol/tahıldan etkilenir',
  artisan: 'Gelir vergisi öder · tekstil ve kauçuk dengesine duyarlıdır',
  bourgeois: 'Sermaye & gelir vergisi · lüks/cam/elektrik ve vergi >%55 hassas',
  noble: 'Muafiyet yoksa gelir vergisi · lüks/cam kıtlığı tepki doğurur',
  clergy: 'Eğitim ve laiklik yasalarına tepki verir · geleneksel nüfuz',
  soldier: 'Ordu ve seferberlik tabanı · tahıl açığı sadakati düşürür',
  clerk: 'Okuryazarlık ve bürokrasi · kağıt, cam ve elektrik verim katar',
};

export const SocietyLayer: React.FC<SocietyLayerProps> = ({
  state,
  onOpenTechLayer,
  onBuild,
  onRelief,
  onQuarantine,
  onSuppressStrike,
  onAcceptCulture,
}) => {
  const [tab, setTab] = useState<SocietyTab>('classes');
  const [demoFilter, setDemoFilter] = useState<DemoFilter>('all');

  const player = state.nations[state.playerNationId];
  const ordersRem = player.ordersRemaining ?? player.ordersMax ?? 10;
  const provs = useMemo(() => getNationProvinces(state, player.id), [state, player.id]);
  const totalPop = getNationPopulation(state, player.id);
  const avgLit = getNationAvgLiteracy(state, player.id);
  const avgSOL = getNationAvgSOL(state, player.id);
  const accepted = player.acceptedCultures ?? [];
  const acceptCost = getAcceptCultureCost(player);

  const avgUrban = useMemo(() => {
    if (provs.length === 0) return 0;
    return Math.round(provs.reduce((s, p) => s + (p.urbanizationPct ?? computeUrbanizationPct(p)), 0) / provs.length);
  }, [provs]);

  const strikeCount = provs.filter((p) => p.strikeActive).length;
  const epidemicCount = provs.filter((p) => (p.epidemicTurns ?? 0) > 0).length;
  const researchBreakdown = useMemo(() => getResearchGainBreakdown(state, player), [state, player]);
  const activeTech = TECH_ITEMS.find((t) => t.id === player.activeTechId);
  const techProgressPct = activeTech ? Math.min(100, Math.round((player.researchPoints / activeTech.cost) * 100)) : 0;

  // Aggregate POP classes across empire
  const classRows = useMemo(() => {
    const classAgg = new Map<PopClass, { size: number; lit: number; sol: number; rad: number; loy: number }>();
    for (const p of provs) {
      for (const pop of p.pops) {
        const cur = classAgg.get(pop.popClass) ?? { size: 0, lit: 0, sol: 0, rad: 0, loy: 0 };
        cur.size += pop.size;
        cur.lit += pop.literacy * pop.size;
        cur.sol += pop.standardOfLiving * pop.size;
        cur.rad += pop.radicalism * pop.size;
        cur.loy += pop.loyalty * pop.size;
        classAgg.set(pop.popClass, cur);
      }
    }
    return Array.from(classAgg.entries()).map(([cls, v]) => ({
      cls,
      size: v.size,
      share: totalPop > 0 ? Math.round((v.size / totalPop) * 1000) / 10 : 0,
      lit: v.lit / Math.max(1, v.size),
      sol: v.sol / Math.max(1, v.size),
      rad: v.rad / Math.max(1, v.size),
      loy: v.loy / Math.max(1, v.size),
    }));
  }, [provs, totalPop]);

  // All minority dominant cultures inside empire eligible for official acceptance
  const minorityCultures = useMemo(() => {
    const counts = new Map<string, { provCount: number; popK: number; avgUnrest: number }>();
    for (const p of provs) {
      const dom = p.cultureMix[0]?.name;
      if (!dom || accepted.includes(dom)) continue;
      const cur = counts.get(dom) ?? { provCount: 0, popK: 0, avgUnrest: 0 };
      const popSum = p.pops.reduce((s, g) => s + g.size, 0);
      cur.provCount += 1;
      cur.popK += popSum;
      cur.avgUnrest += p.unrest;
      counts.set(dom, cur);
    }
    return Array.from(counts.entries())
      .map(([name, info]) => ({
        name,
        provCount: info.provCount,
        popK: info.popK,
        avgUnrest: Math.round(info.avgUnrest / Math.max(1, info.provCount)),
        check: getCultureAcceptInfo(state, player, name),
      }))
      .sort((a, b) => b.popK - a.popK);
  }, [provs, accepted, state, player]);

  // Goods-to-class feedback lines tied to ALL relevant Phase 1 goods
  const goodsSignals = useMemo(() => {
    const grain = player.goodsNet.grain ?? 0;
    const textiles = player.goodsNet.textiles ?? 0;
    const luxury = player.goodsNet.luxury ?? 0;
    const paper = player.goodsNet.paper ?? 0;
    const glass = player.goodsNet.glass ?? 0;
    const rubber = player.goodsNet.rubber ?? 0;
    const oil = player.goodsNet.oil ?? 0;
    const elec = player.goodsNet.electricity ?? 0;

    const rubberOn = isGoodUnlocked(state, player, 'rubber');
    const oilOn = isGoodUnlocked(state, player, 'oil');
    const elecOn = isGoodUnlocked(state, player, 'electricity');

    return [
      {
        label: 'Tahıl',
        status: grain < -2 ? 'Kıtlık' : 'Dengede',
        ok: grain >= -2,
        text: grain < -2 ? `Açık (${grain.toFixed(1)}): Köylü/işçi/asker radikalliği +4,2 ve nüfus düşüşü` : `Yeterli (${grain >= 0 ? '+' : ''}${grain.toFixed(1)}): Temel beslenme ve nüfus büyümesi korunuyor`,
      },
      {
        label: 'Tekstil',
        status: textiles < -1.5 ? 'Kıtlık' : 'Dengede',
        ok: textiles >= -1.5,
        text: textiles < -1.5 ? `Açık (${textiles.toFixed(1)}): Alt sınıf ve zanaatkar huzursuzluğu artıyor` : `Yeterli (${textiles >= 0 ? '+' : ''}${textiles.toFixed(1)}): Giyim ihtiyacı karşılanıyor`,
      },
      {
        label: 'Lüks Mal',
        status: luxury < -1 ? 'Kıtlık' : 'Dengede',
        ok: luxury >= -1,
        text: luxury < -1 ? `Açık (${luxury.toFixed(1)}): Soylu ve burjuva radikalliği +2,4` : `Yeterli (${luxury >= 0 ? '+' : ''}${luxury.toFixed(1)}): Üst sınıflar memnun`,
      },
      {
        label: 'Kağıt & Basın',
        status: paper >= 0 ? 'Fazla' : 'Açık',
        ok: paper >= 0,
        text: paper >= 0 ? `Fazla (+${paper.toFixed(1)}): Okuryazarlık ve araştırma hızlanıyor` : `Açık (${paper.toFixed(1)}): Araştırma hızı -0,5 ceza alıyor`,
      },
      {
        label: 'Cam',
        status: glass < -1 ? 'Açık' : 'Dengede',
        ok: glass >= -1,
        text: glass < -1 ? `Açık (${glass.toFixed(1)}): Burjuva/soylu refahı düşüyor` : `Yeterli (${glass >= 0 ? '+' : ''}${glass.toFixed(1)}): +1 araştırma, sağlık ve aydın refahı`,
      },
      {
        label: 'Kauçuk',
        status: !rubberOn ? 'Kilitli' : rubber >= 0 && (player.goodsProduced?.rubber ?? 0) > 0 ? 'Aktif' : 'Eksik',
        ok: !rubberOn || (rubber >= 0 && (player.goodsProduced?.rubber ?? 0) > 0),
        text: !rubberOn
          ? '1840+ veya Kauçuk Vulkanizasyonu teknolojisiyle açılır'
          : rubber >= 0 && (player.goodsProduced?.rubber ?? 0) > 0
            ? `Üretim aktif (+${rubber.toFixed(1)}): İşçi ve zanaatkar refahını yükseltir`
            : 'Kauçuk üretimi yetersiz; sanayi verimi ve işçi refahı geride',
      },
      {
        label: 'Petrol',
        status: !oilOn ? 'Kilitli' : oil < -1.5 ? 'Açık' : oil >= 0 && (player.goodsProduced?.oil ?? 0) > 0 ? 'Aktif' : 'Nötr',
        ok: !oilOn || oil >= -1.5,
        text: !oilOn
          ? '1859+ veya Petrol Sondajı teknolojisiyle açılır'
          : oil < -1.5
            ? `Açık (${oil.toFixed(1)}): Kentli işçi ve burjuvada radikallik artışı`
            : (player.goodsProduced?.oil ?? 0) > 0
              ? 'Petrol fazlası: Kent refahı ve modern lojistik destekliyor'
              : 'Henüz yerli petrol üretimi yok',
      },
      {
        label: 'Elektrik',
        status: !elecOn ? 'Kilitli' : elec < -1 ? 'Kesinti' : elec >= 0 && (player.goodsProduced?.electricity ?? 0) > 0 ? 'Aktif' : 'Nötr',
        ok: !elecOn || elec >= -1,
        text: !elecOn
          ? '1880+ veya Sanayi Elektrifikasyonu ile açılır'
          : elec < -1
            ? `Açık (${elec.toFixed(1)}): Kentlerde huzursuzluk (+1,5) ve refah kaybı`
            : (player.goodsProduced?.electricity ?? 0) > 0
              ? 'Aktif şebeke: +%15 fabrika verimi, +1,5 bilim, sağlık ve refah artışı'
              : 'Elektrik Santrali kurarak ulusal şebekeyi başlatabilirsiniz',
      },
    ];
  }, [state, player]);

  const filteredProvs = useMemo(() => {
    return provs
      .filter((p) => {
        if (demoFilter === 'trouble') return !!p.strikeActive || (p.epidemicTurns ?? 0) > 0;
        if (demoFilter === 'radical') return p.unrest >= 35;
        if (demoFilter === 'minority') {
          const dom = p.cultureMix[0]?.name;
          return !!dom && accepted.length > 0 && !accepted.includes(dom);
        }
        return true;
      })
      .sort((a, b) => b.unrest - a.unrest);
  }, [provs, demoFilter, accepted]);

  return (
    <div className="h-full overflow-y-auto p-4 bg-[#E6D9B8] text-[#2F2117]">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Header & Tab Controls */}
        <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b-2 border-[#B89C6E]">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#8E2B1E]">
              Toplum, Kültür, Eğitim, Sağlık ve Demografi
            </h2>
            <p className="text-xs text-[#6B573F] tabular-nums">
              Kabul edilen kültür: {accepted.join(', ') || '—'} · Şehirleşme %{avgUrban} · Dış göç {(player.lastMigrationTotal ?? 0) >= 0 ? '+' : ''}{player.lastMigrationTotal ?? 0}K/mevsim
              {strikeCount > 0 ? ` · ${strikeCount} grev` : ''}
              {epidemicCount > 0 ? ` · ${epidemicCount} salgın` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg">
            <button
              onClick={() => setTab('classes')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'classes' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Sınıflar ve Refah
            </button>
            <button
              onClick={() => setTab('demographics')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'demographics' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Kültür ve Sağlık
            </button>
            <button
              onClick={() => setTab('education')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'education' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
              }`}
            >
              Eğitim ve Okuryazarlık
            </button>
          </div>
        </div>

        {/* Summary KPI Strip with plain-language connections */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs tabular-nums">
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Toplam Nüfus</div>
            <div className="font-mono text-base font-bold text-[#2F2117]">{(totalPop / 1000).toFixed(2)}M</div>
            <div className="text-[10px] text-[#6B573F]">Vergi ve tüketim tabanı</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Ort. Okuryazarlık</div>
            <div className="font-mono text-base font-bold text-[#2C5A8E]">%{avgLit}</div>
            <div className="text-[10px] text-[#6B573F]">Araştırma ve sanayiyi besler</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Yaşam Standardı</div>
            <div className="font-mono text-base font-bold text-[#8E2B1E]">{avgSOL}/20</div>
            <div className="text-[10px] text-[#6B573F]">7 altında radikallik artar</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Şehirleşme</div>
            <div className="font-mono text-base font-bold text-[#2F2117]">%{avgUrban}</div>
            <div className="text-[10px] text-[#6B573F]">%45 üstü salgın riski büyür</div>
          </div>
          <div className="atlas-panel px-3 py-2.5">
            <div className="text-[11px] text-[#6B573F]">Araştırma Hızı</div>
            <div className="font-mono text-base font-bold text-[#2E6B3A]">+{researchBreakdown.total}/mevsim</div>
            <div className="text-[10px] text-[#6B573F]">Eğitim sekmesinde dökümlü</div>
          </div>
        </div>

        {/* ============ TAB 1: POP CLASSES & GOODS FEEDBACK ============ */}
        {tab === 'classes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 atlas-panel p-4 overflow-x-auto">
              <h3 className="text-xs font-semibold text-[#8E2B1E]">Toplumsal Sınıflar (POP) ve İşlevleri</h3>
              <p className="text-[11px] text-[#6B573F] mt-0.5 mb-3">
                Her sınıfın refahı vergi yüküne ve mal stoklarına bağlıdır; radikallik ortalaması %60&apos;a ulaştığında eyalette grev başlar.
              </p>
              <table className="w-full text-xs tabular-nums min-w-[540px]">
                <thead>
                  <tr className="text-left text-[#6B573F] border-b border-[#B89C6E]">
                    <th className="py-2 font-semibold">Sınıf ve Bağlantısı</th>
                    <th className="py-2 font-semibold text-right">Nüfus</th>
                    <th className="py-2 font-semibold text-right">Okuryaz.</th>
                    <th className="py-2 font-semibold text-right">YS</th>
                    <th className="py-2 font-semibold text-right">Sadakat</th>
                    <th className="py-2 font-semibold text-right">Rad.</th>
                  </tr>
                </thead>
                <tbody>
                  {classRows.map((row) => (
                    <tr key={row.cls} className="border-b border-[#B89C6E] last:border-0 align-top">
                      <td className="py-2 pr-2">
                        <div className="font-semibold text-[#2F2117]">
                          {POP_CLASS_LABELS[row.cls]} <span className="text-[#6B573F] font-mono text-[10.5px]">%{row.share}</span>
                        </div>
                        <div className="text-[10.5px] text-[#6B573F] leading-snug">{POP_CLASS_EXPLAIN[row.cls]}</div>
                      </td>
                      <td className="py-2 text-right font-mono text-[#2F2117]">{(row.size / 1000).toFixed(2)}M</td>
                      <td className="py-2 text-right font-mono text-[#2C5A8E]">%{row.lit.toFixed(1)}</td>
                      <td className="py-2 text-right font-mono text-[#2F2117]">{row.sol.toFixed(1)}</td>
                      <td className="py-2 text-right font-mono text-[#2F2117]">%{row.loy.toFixed(0)}</td>
                      <td className={`py-2 text-right font-mono font-semibold ${row.rad >= 40 ? 'text-[#8E2B1E]' : row.rad >= 25 ? 'text-[#87590F]' : 'text-[#2E6B3A]'}`}>
                        %{row.rad.toFixed(0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5 atlas-panel p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-[#8E2B1E]">Ekonomik Malların Topluma Etkisi (8 Bağlantı)</h3>
              <div className="space-y-2 text-xs">
                {goodsSignals.map((g) => (
                  <div key={g.label} className="pb-2 border-b border-[#B89C6E] last:border-0 last:pb-0">
                    <div className="flex justify-between font-semibold">
                      <span className="text-[#2F2117]">{g.label}</span>
                      <span className={g.status === 'Kilitli' ? 'text-[#6B573F]' : g.ok ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}>
                        {g.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6B573F] mt-0.5 tabular-nums leading-snug">{g.text}</div>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-[#B89C6E] text-[11px] text-[#6B573F]">
                Fabrika ve atölye bulunan eyaletlerde köylüler işçiye dönüşür; yüksek refahlı sanayi kentlerine kırsaldan iç göç akar.
              </div>
            </div>
          </div>
        )}

        {/* ============ TAB 2: DEMOGRAPHICS, CULTURE ACCEPTANCE, HEALTH & INTERVENTIONS ============ */}
        {tab === 'demographics' && (
          <div className="space-y-3">
            {/* Threshold & Intervention Guide */}
            <div className="atlas-panel p-3.5 text-[11px] text-[#6B573F] space-y-1.5">
              <div className="font-semibold text-[#8E2B1E]">Eşik ve Müdahale Rehberi</div>
              <div>
                Grev eşiği: Huzursuzluk %60+ (-%32 üretim) · Dış göç: Huzursuzluk %48+ veya salgın (nüfus ABD&apos;ye göçer) · Salgın riski: Sağlık %44 altı / Şehirleşme %45 üstü · Asimilasyon: Okul/Üniversite + huzursuzluk %35 altı.
              </div>
              <div>
                <span className="text-[#2F2117] font-semibold">Yardım (50A):</span> +1,2 YS, -12 radikallik ·{' '}
                <span className="text-[#2F2117] font-semibold">Karantina (70A):</span> +8 sağlık, salgını 2 mevsim kısaltır ·{' '}
                <span className="text-[#2F2117] font-semibold">Bastır (40A):</span> Grevi bitirir, -18 radikallik, -2 istikrar ·{' '}
                Tüm hamleler 1 Emir harcar.
              </div>
            </div>

            {/* Official Minority Culture Acceptance Panel */}
            {minorityCultures.length > 0 && (
              <div className="atlas-panel p-3.5 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-xs font-semibold text-[#8E2B1E]">Azınlık Kültürünü Resmi Kabul Et</div>
                  <div className="text-[11px] text-[#6B573F] tabular-nums">
                    Bedel: {acceptCost}A · 1 Emir · Etkisi: {state.year >= 1848 ? '-6 İstikrar (milliyetçilik çağı: ana kültürde tepki)' : '-3 İstikrar'}, +3 Meşruiyet, ilgili eyaletlerde -18 radikallik ve +10 bütünleşme · Kabul edilen: {Math.max(0, accepted.length - 1)}/{getMaxAcceptedCultures(player)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {minorityCultures.map((mc) => (
                    <button
                      key={mc.name}
                      disabled={player.treasury < acceptCost || ordersRem < 1 || !mc.check.eligible}
                      data-tip={mc.check.eligible ? `${mc.name}: nüfus payı %${Math.round(mc.check.popShare * 100)}. Kabul edilen kültürün eyaletleri yerli sayılır: daha hızlı bütünleşir, daha az huzursuzlanır.` : mc.check.reason}
                      onClick={() => onAcceptCulture(mc.name)}
                      className="px-3 py-1.5 bg-[#E2D3AE] hover:bg-[#E6D9B8] hover:text-[#2F2117] disabled:opacity-40 border border-[#B89C6E] rounded-lg text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed tabular-nums"
                    >
                      {mc.name} Kabul Et{' '}
                      <span className="opacity-75">({mc.provCount} eyalet · ort. huz. %{mc.avgUnrest})</span>{' '}
                      <span className="font-mono font-semibold">{acceptCost}A</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#6B573F] tabular-nums">
                {filteredProvs.length} eyalet · Kalan Emir: {ordersRem}/{player.ordersMax ?? 10}
              </div>
              <div className="flex items-center gap-1.5">
                {([
                  ['all', 'Tümü'],
                  ['trouble', `Grev / Salgın (${strikeCount + epidemicCount})`],
                  ['radical', 'Yüksek Huzursuzluk'],
                  ['minority', 'Azınlık Kültür'],
                ] as Array<[DemoFilter, string]>).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setDemoFilter(id)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      demoFilter === id
                        ? 'bg-[#E6D9B8] text-[#2F2117] border-[#CDB78C]'
                        : 'bg-[#F0E6CB] border-[#B89C6E] text-[#6B573F] hover:text-[#2F2117]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="atlas-panel p-4 overflow-x-auto">
              <table className="w-full text-xs tabular-nums min-w-[820px]">
                <thead>
                  <tr className="text-left text-[#6B573F] border-b border-[#B89C6E]">
                    <th className="py-2 font-semibold">Eyalet</th>
                    <th className="py-2 font-semibold">Kültür ve Din</th>
                    <th className="py-2 font-semibold text-right">Şehir</th>
                    <th className="py-2 font-semibold text-right">Sağlık</th>
                    <th className="py-2 font-semibold text-right">Göç</th>
                    <th className="py-2 font-semibold text-right">Huz.</th>
                    <th className="py-2 font-semibold text-right">Müdahale</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProvs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#6B573F]">
                        Seçili filtreye uyan eyalet bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    filteredProvs.map((p) => {
                      const mig = p.migrationNet ?? 0;
                      const domCulture = p.cultureMix[0]?.name ?? '—';
                      const isMinority = accepted.length > 0 && !accepted.includes(domCulture);
                      const inEpi = (p.epidemicTurns ?? 0) > 0;
                      const schoolCost = BUILDING_COSTS.school;
                      const hospCost = BUILDING_COSTS.hospital;
                      return (
                        <tr key={p.id} className="border-b border-[#B89C6E] last:border-0">
                          <td className="py-2.5">
                            <div className="font-semibold text-[#2F2117]">{p.name}</div>
                            <div className="text-[10.5px] text-[#6B573F]">
                              {p.capitalName}
                              {p.strikeActive ? <span className="text-[#8E2B1E] font-semibold"> · Grev Aktif (-%32 üretim)</span> : ''}
                              {inEpi ? <span className="text-[#87590F] font-semibold"> · {p.epidemicName ?? 'Salgın'} ({p.epidemicTurns}m, -%16 üretim)</span> : ''}
                            </div>
                          </td>
                          <td className="py-2.5 text-[11px] text-[#2F2117]">
                            <div>
                              {p.cultureMix.map((c) => `${c.name} %${c.pct}`).join(' · ')}
                              {isMinority ? ' · Azınlık' : ''}
                            </div>
                            <div className="text-[#6B573F]">{p.religionMix.map((r) => `${r.name} %${r.pct}`).join(' · ')}</div>
                          </td>
                          <td className="py-2.5 text-right font-mono text-[#2F2117]">%{p.urbanizationPct ?? computeUrbanizationPct(p)}</td>
                          <td className={`py-2.5 text-right font-mono font-semibold ${p.healthLevel < 44 ? 'text-[#8E2B1E]' : 'text-[#2E6B3A]'}`}>
                            %{p.healthLevel}
                          </td>
                          <td className={`py-2.5 text-right font-mono ${mig > 0 ? 'text-[#2E6B3A]' : mig < 0 ? 'text-[#87590F]' : 'text-[#6B573F]'}`}>
                            {mig > 0 ? `+${mig}K` : mig < 0 ? `${mig}K` : '0'}
                          </td>
                          <td className={`py-2.5 text-right font-mono font-semibold ${p.unrest >= 60 ? 'text-[#8E2B1E]' : p.unrest >= 30 ? 'text-[#87590F]' : 'text-[#2E6B3A]'}`}>
                            %{p.unrest}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1">
                              <button
                                disabled={player.treasury < 50 || ordersRem < 1}
                                onClick={() => onRelief(p.id)}
                                className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                                title="Alt sınıflara +1,2 YS, -12 radikallik (-50A, 1 Emir)"
                              >
                                Yardım <span className="text-[#87590F] font-mono font-semibold">50</span>
                              </button>
                              <button
                                disabled={player.treasury < 70 || ordersRem < 1}
                                onClick={() => onQuarantine(p.id)}
                                className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                                title="+8 sağlık, aktif salgını 2 mevsim kısaltır (-70A, 1 Emir)"
                              >
                                Karantina <span className="text-[#87590F] font-mono font-semibold">70</span>
                              </button>
                              {p.strikeActive && (
                                <button
                                  disabled={player.treasury < 40 || ordersRem < 1}
                                  onClick={() => onSuppressStrike(p.id)}
                                  className="px-2 py-1 rounded-lg bg-[#8E2B1E] hover:bg-[#7A2418] disabled:opacity-35 border border-[#5A1A10] text-[10.5px] text-[#FBF5E6] font-semibold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                                  title="Grevi bitirir, -18 radikallik, -2 istikrar (-40A, 1 Emir)"
                                >
                                  Bastır <span className="font-mono">40</span>
                                </button>
                              )}
                              <button
                                disabled={player.treasury < schoolCost || ordersRem < 1}
                                onClick={() => onBuild(p.id, 'school')}
                                className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#2C5A8E] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                                title={`${BUILDING_INFO.school.role} (${schoolCost}A, ${BUILDING_BUILD_TURNS.school}m, 1 Emir)`}
                              >
                                Okul <span className="font-mono font-semibold">{schoolCost}</span>
                              </button>
                              <button
                                disabled={player.treasury < hospCost || ordersRem < 1}
                                onClick={() => onBuild(p.id, 'hospital')}
                                className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#2E6B3A] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                                title={`${BUILDING_INFO.hospital.role} (${hospCost}A, ${BUILDING_BUILD_TURNS.hospital}m, 1 Emir)`}
                              >
                                Hastane <span className="font-mono font-semibold">{hospCost}</span>
                              </button>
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

        {/* ============ TAB 3: EDUCATION, LITERACY & RESEARCH BREAKDOWN (LINKS TO TECH LAYER) ============ */}
        {tab === 'education' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Research Breakdown */}
              <div className="lg:col-span-7 atlas-panel p-4 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#8E2B1E]">Araştırma Hızı Dökümü</h3>
                  <span className="font-mono text-sm font-bold text-[#2E6B3A] tabular-nums">
                    Toplam +{researchBreakdown.total} / mevsim
                  </span>
                </div>
                <div className="divide-y divide-[#B89C6E] text-xs tabular-nums">
                  {researchBreakdown.items.map((item) => (
                    <div key={item.label} className="py-1.5 flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[#2F2117] font-semibold">{item.label}</span>
                        <span className="text-[#6B573F] text-[11px] ml-2">{item.note}</span>
                      </div>
                      <span className={`font-mono font-semibold shrink-0 ${item.value > 0 ? 'text-[#2E6B3A]' : item.value < 0 ? 'text-[#8E2B1E]' : 'text-[#6B573F]'}`}>
                        {item.value > 0 ? '+' : ''}{item.value.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Project Link to Dedicated Tech Layer */}
              <div className="lg:col-span-5 atlas-panel p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="text-[11px] text-[#6B573F]">Aktif Araştırma Projesi</div>
                  <h3 className="font-display text-base font-bold text-[#8E2B1E]">
                    {activeTech ? activeTech.name : 'Tüm teknolojiler açık'}
                  </h3>
                  {activeTech && (
                    <>
                      <div className="font-mono text-xs font-semibold text-[#2C5A8E] tabular-nums">
                        {Math.round(player.researchPoints)} / {activeTech.cost} Bilim
                      </div>
                      <div className="w-full h-2 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg overflow-hidden">
                        <div className="h-full bg-[#3E6696]" style={{ width: `${techProgressPct}%` }} />
                      </div>
                      <div className="text-xs text-[#2F2117] leading-relaxed">{activeTech.summary}</div>
                    </>
                  )}
                  <div className="text-[11px] text-[#6B573F] leading-snug">
                    Okuryazarlık artışını Ekonomi → Bütçe sekmesindeki Eğitim bütçesi, Politika → Eğitim/Din/Basın yasaları, okullar, kağıt fazlası ve üniversiteler belirler.
                  </div>
                </div>
                <button
                  onClick={onOpenTechLayer}
                  className="w-full px-4 py-2 bg-[#E6D9B8] hover:bg-[#E2D3AE] text-[#2F2117] border border-[#CDB78C] font-semibold text-xs rounded-lg cursor-pointer transition-colors"
                >
                  Teknoloji Ağacını Aç (4 Çağ · {TECH_ITEMS.length} Teknoloji)
                </button>
              </div>
            </div>

            {/* Province-Level Education & Assimilation Investments */}
            <div className="atlas-panel p-4 overflow-x-auto">
              <div className="mb-2">
                <h3 className="text-xs font-semibold text-[#8E2B1E]">Eyalet Bazında Eğitim, Okul ve Basın</h3>
                <p className="text-[11px] text-[#6B573F]">
                  Okul (120A · 2m): +16 eğitim erişimi · Üniversite (190A · 3m): +2,2 bilim/mevsim ve +16 erişim · Matbaa (120A · 2m): +2,8 kağıt ve bilim bonusu.
                </p>
              </div>
              <table className="w-full text-xs tabular-nums min-w-[720px]">
                <thead>
                  <tr className="text-left text-[#6B573F] border-b border-[#B89C6E]">
                    <th className="py-2 font-semibold">Eyalet</th>
                    <th className="py-2 font-semibold text-right">Okuryazarlık</th>
                    <th className="py-2 font-semibold text-right">Eğitim Erişimi</th>
                    <th className="py-2 font-semibold">Mevcut Yapılar</th>
                    <th className="py-2 font-semibold text-right">Yatırım (1 Emir)</th>
                  </tr>
                </thead>
                <tbody>
                  {provs.map((p) => {
                    const pPop = p.pops.reduce((s, g) => s + g.size, 0);
                    const pLit = pPop > 0 ? Math.round(p.pops.reduce((s, g) => s + g.literacy * g.size, 0) / pPop) : 0;
                    const sLvl = p.buildings.find((b) => b.id === 'school')?.level ?? 0;
                    const uLvl = p.buildings.find((b) => b.id === 'university')?.level ?? 0;
                    const prLvl = p.buildings.find((b) => b.id === 'printing_press')?.level ?? 0;
                    return (
                      <tr key={p.id} className="border-b border-[#B89C6E] last:border-0">
                        <td className="py-2 font-semibold text-[#2F2117]">{p.name}</td>
                        <td className="py-2 text-right font-mono text-[#2C5A8E] font-semibold">%{pLit}</td>
                        <td className="py-2 text-right font-mono text-[#2F2117]">%{p.educationAccess}</td>
                        <td className="py-2 text-[11px] text-[#6B573F]">
                          Okul {sLvl} · Üniversite {uLvl} · Matbaa {prLvl}
                        </td>
                        <td className="py-2 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              disabled={player.treasury < BUILDING_COSTS.school || ordersRem < 1}
                              onClick={() => onBuild(p.id, 'school')}
                              className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#2C5A8E] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              Okul <span className="font-mono font-semibold">{BUILDING_COSTS.school}</span>
                            </button>
                            <button
                              disabled={player.treasury < BUILDING_COSTS.university || ordersRem < 1}
                              onClick={() => onBuild(p.id, 'university')}
                              className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#8E2B1E] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              Üni <span className="font-mono font-semibold">{BUILDING_COSTS.university}</span>
                            </button>
                            <button
                              disabled={player.treasury < BUILDING_COSTS.printing_press || ordersRem < 1}
                              onClick={() => onBuild(p.id, 'printing_press')}
                              className="px-2 py-1 rounded-lg bg-[#E2D3AE] hover:bg-[#E2D3AE] disabled:opacity-35 border border-[#B89C6E] text-[10.5px] text-[#2F2117] font-medium cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              Matbaa <span className="font-mono font-semibold">{BUILDING_COSTS.printing_press}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
