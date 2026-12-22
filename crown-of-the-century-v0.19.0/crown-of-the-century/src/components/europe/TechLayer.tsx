import { EQUIPMENT_GATED_TECHS } from '../../core/equipment';
import React, { useMemo, useState } from 'react';
import {
  CULTURAL_IDEAS,
  getLocalizedIdea,
  IDEA_CATEGORY_LABELS,
} from '../../core/data/cultureData';
import { TECH_CATEGORY_LABELS, TECH_ITEMS, TECH_LANES } from '../../core/data/referenceData';
import { CULTURE_SPHERE_LABELS, getNationSphere } from '../../core/data/cultureSpheres';
import { canAdoptIdea, canResearchTech, getIdeaCost } from '../../core/researchChoice';
import { TreeNode, TreeView } from './TreeView';
import {
  getCultureGainBreakdown,
  getIndustrialEraLabel,
  getNationIdeaModifiers,
  getNationTechModifiers,
  getResearchGainBreakdown,
  getTechCost,
} from '../../core/simulation';
import { CulturalIdeaCategory, CulturalIdeaDef, TechItem, WorldState } from '../../core/types';

interface TechLayerProps {
  state: WorldState;
  onSelectTech: (techId: string) => void;
  onSelectIdea: (ideaId: string) => void;
}

function formatEffects(t: TechItem): string {
  const e = t.effects;
  if (!e) return '';
  const parts: string[] = [];
  if (e.industryMult) parts.push(`Sanayi +%${Math.round(e.industryMult * 100)}`);
  if (e.grainMult) parts.push(`Tarım +%${Math.round(e.grainMult * 100)}`);
  if (e.marketAccess) parts.push(`Pazar +${e.marketAccess}`);
  if (e.bureaucracy) parts.push(`Bürokrasi +${e.bureaucracy}`);
  if (e.research) parts.push(`Araştırma +${e.research}`);
  if (e.combat) parts.push(`Muharebe +%${e.combat}${EQUIPMENT_GATED_TECHS[t.id] ? ' (yeni teçhizat kuşağı açar; bonus ordu yeniden donatılınca işler)' : ''}`);
  if (e.naval) parts.push(`Donanma +%${e.naval}`);
  if (e.interestDelta) parts.push(`Faiz ${e.interestDelta}%`);
  if (e.autonomyCap) parts.push(`Özerklik Üst Sınırı %${e.autonomyCap}`);
  if (e.health) parts.push(`Sağlık +${e.health}`);
  if (e.stabilityDrift) parts.push(`İstikrar ${e.stabilityDrift > 0 ? '+' : ''}${e.stabilityDrift}/m`);
  if (e.unrestMod) parts.push(`Huzursuzluk ${e.unrestMod > 0 ? '+' : ''}${e.unrestMod}/m`);
  if (e.taxEffMod) parts.push(`Vergi +%${e.taxEffMod}`);
  if (e.militaryLoyalty) parts.push(`Ordu Sadakati ${e.militaryLoyalty > 0 ? '+' : ''}${e.militaryLoyalty}`);
  if (e.culture) parts.push(`Kültür +${e.culture}/m`);
  if (e.literacy) parts.push(`Okuryazarlık +${e.literacy}/m`);
  if (e.popGrowth) parts.push(`Nüfus artışı +‰${e.popGrowth}`);
  if (e.orders) parts.push(`Emir +${e.orders}`);
  if (e.manpower) parts.push(`Asker kaynağı +%${e.manpower}`);
  if (e.acceptCultureDiscount) parts.push(`Kültür Kabul -%${e.acceptCultureDiscount}`);
  return parts.join(' · ');
}

function formatIdeaEffects(i: CulturalIdeaDef): string {
  const e = i.effects;
  const parts: string[] = [];
  if (e.culture) parts.push(`Kültür +${e.culture}`);
  if (e.research) parts.push(`Bilim +${e.research}`);
  if (e.bureaucracy) parts.push(`Bürokrasi +${e.bureaucracy}`);
  if (e.stabilityDrift) parts.push(`İstikrar +${e.stabilityDrift}/m`);
  if (e.unrestMod) parts.push(`Huzursuzluk ${e.unrestMod}/m`);
  if (e.militaryLoyalty) parts.push(`Ordu Sadakati +${e.militaryLoyalty}`);
  if (e.combat) parts.push(`Muharebe +%${e.combat}`);
  if (e.taxEffMod) parts.push(`Vergi +%${e.taxEffMod}`);
  if (e.acceptCultureDiscount) parts.push(`Kültür Kabul -%${e.acceptCultureDiscount}`);
  if (e.literacy) parts.push(`Okuryazarlık +${e.literacy}/m`);
  if (e.popGrowth) parts.push(`Nüfus artışı +‰${e.popGrowth}`);
  if (e.orders) parts.push(`Emir +${e.orders}`);
  return parts.join(' · ');
}

const TECH_COLUMNS = ['1790', '1800', '1810', '1820', '1830', '1840', '1850', '1860', '1870', '1880', '1890'];
const IDEA_COLUMNS = ['1. Kademe', '2. Kademe', '3. Kademe', '4. Kademe'];

export const TechLayer: React.FC<TechLayerProps> = ({ state, onSelectTech, onSelectIdea }) => {
  const [mainTab, setMainTab] = useState<'tech' | 'ideas'>('tech');
  const [catFilter, setCatFilter] = useState<TechItem['category']>('toplum');
    const [showBreakdown, setShowBreakdown] = useState(false);

  const player = state.nations[state.playerNationId];
  const resBreak = getResearchGainBreakdown(state, player);
  const culBreak = getCultureGainBreakdown(state, player);
  const resGain = resBreak.total;
  const culGain = culBreak.total;
  const activeTech = TECH_ITEMS.find((t) => t.id === player.activeTechId) ?? null;
  const activeIdea = CULTURAL_IDEAS.find((i) => i.id === player.activeIdeaId) ?? null;
  const activeTechCost = activeTech ? getTechCost(activeTech, state.year, player) : 0;
  const unlockedIdeas = player.unlockedIdeas ?? [];
  const techMods = getNationTechModifiers(player);
  const ideaMods = getNationIdeaModifiers(player);
  const indScore = player.industrialScore ?? 0;
  const indEra = getIndustrialEraLabel(indScore);

  const etaTurns = activeTech
    ? Math.max(1, Math.ceil(Math.max(0, activeTechCost - player.researchPoints) / Math.max(1, resGain)))
    : 0;
  const activePct = activeTech ? Math.min(100, Math.round((player.researchPoints / activeTechCost) * 100)) : 0;

  const culPts = player.culturePoints ?? 0;
  const ideaEtaTurns = activeIdea
    ? Math.max(1, Math.ceil(Math.max(0, getIdeaCost(activeIdea, player) - culPts) / Math.max(1, culGain)))
    : 0;
  const ideaPct = activeIdea ? Math.min(100, Math.round((culPts / getIdeaCost(activeIdea, player)) * 100)) : 0;

  const ranking = useMemo(() => {
    return Object.values(state.nations)
      .sort((a, b) => (b.industrialScore ?? 0) - (a.industrialScore ?? 0))
      .slice(0, 6);
  }, [state.nations]);

  const sphere = getNationSphere(player.id);
  const ideaCats: CulturalIdeaCategory[] = ['anayasal', 'egitim', 'doktrin', 'yurttaslik', 'din', 'iktisat'];
  const techName = (id: string) => TECH_ITEMS.find((x) => x.id === id)?.name ?? id;

  const techNodes: TreeNode[] = TECH_ITEMS.filter(
    (t) => t.category === catFilter && (!t.spheres || t.spheres.includes(sphere))
  ).map((t) => {
    const done = player.unlockedTechs.includes(t.id);
    const active = player.activeTechId === t.id;
    const chk = canResearchTech(player, t);
    const cost = getTechCost(t, state.year, player);
    const year = t.year ?? 1790;
    const early = Math.max(0, year - state.year);
    const crossPrereqs = t.prereqs.filter((p) => TECH_ITEMS.find((x) => x.id === p)?.category !== t.category);
    const tip = [
      `${t.name} (${year})`,
      t.summary,
      formatEffects(t),
      t.unlocks && t.unlocks.length > 0 ? `Açar: ${t.unlocks.join(', ')}` : '',
      t.prereqs.length > 0 ? `Önkoşul: ${t.prereqs.map(techName).join(', ')}` : '',
      crossPrereqs.length > 0 ? `(Diğer daldan: ${crossPrereqs.map(techName).join(', ')})` : '',
      t.spheres ? `Kültüre özgü: ${CULTURE_SPHERE_LABELS[sphere]}` : '',
      done ? 'Araştırıldı.' : `Maliyet ${cost}${early > 0 ? ` (tarihinden ${early} yıl önce: +%${early * 4})` : ''}`,
      !done && !chk.ok ? chk.reason ?? '' : !done ? 'Araştırmak için tıklayın.' : '',
    ]
      .filter(Boolean)
      .join('\n');
    return {
      id: t.id,
      title: t.name,
      sub: done ? `${year} · ✓` : active ? `${year} · araştırılıyor` : `${year} · ${cost}${early > 0 ? ' ⚠' : ''}${crossPrereqs.length > 0 ? ' ↗' : ''}`,
      col: Math.min(10, Math.max(0, Math.floor((year - 1790) / 10))),
      lane: t.lane ?? TECH_LANES[t.category][0],
      status: done ? 'done' : active ? 'active' : chk.ok ? 'available' : 'locked',
      prereqs: t.prereqs,
      tip,
      badge: t.spheres ? '◆' : undefined,
      order: year,
    };
  });

  const ideaNodes: TreeNode[] = CULTURAL_IDEAS.filter((i) => !i.spheres || i.spheres.includes(sphere)).map((i) => {
    const loc = getLocalizedIdea(i, player.id);
    const done = unlockedIdeas.includes(i.id);
    const active = player.activeIdeaId === i.id;
    const chk = canAdoptIdea(state, player, i);
    const tip = [
      loc.name,
      loc.summary,
      formatIdeaEffects(i),
      i.earliestYear ? `En erken: ${i.earliestYear}` : '',
      i.prereqs.length > 0
        ? `Önkoşul: ${i.prereqs.map((p) => { const d = CULTURAL_IDEAS.find((x) => x.id === p); return d ? getLocalizedIdea(d, player.id).name : p; }).join(', ')}`
        : '',
      i.spheres ? `Kültüre özgü: ${CULTURE_SPHERE_LABELS[sphere]}` : '',
      done ? 'Benimsendi.' : `Maliyet ${getIdeaCost(i, player)} kültür puanı (her benimsenen fikir +%5)`,
      !done && !chk.ok ? chk.reason ?? '' : !done ? 'Geliştirmek için tıklayın.' : '',
    ]
      .filter(Boolean)
      .join('\n');
    return {
      id: i.id,
      title: loc.name,
      sub: done ? '✓ benimsendi' : active ? 'geliştiriliyor' : `${getIdeaCost(i, player)} kültür${i.earliestYear && state.year < i.earliestYear ? ` · ${i.earliestYear}+` : ''}`,
      col: i.tier - 1,
      lane: IDEA_CATEGORY_LABELS[i.category],
      status: done ? 'done' : active ? 'active' : chk.ok ? 'available' : 'locked',
      prereqs: i.prereqs,
      tip,
      badge: i.spheres ? '◆' : undefined,
      order: i.earliestYear ?? 1790,
    };
  });

  return (
    <div className="h-full w-full flex flex-col bg-[#E6D9B8] text-[#2F2117] overflow-hidden">
      {/* Header */}
      <div className="shrink-0 px-4 py-2.5 bg-[#F0E6CB] border-b-2 border-[#B89C6E] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold text-[#8E2B1E] whitespace-nowrap">
            Teknoloji, Sanayileşme ve Kültürel Fikirler
          </h1>
          <div className="text-[11px] text-[#6B573F] font-mono tabular-nums whitespace-nowrap">
            Bilim {player.unlockedTechs.length}/{TECH_ITEMS.length} (+{resGain}/m) · Kültür {unlockedIdeas.length}/{CULTURAL_IDEAS.length} (+{culGain}/m) · {indEra} ({indScore})
          </div>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg">
          <button
            onClick={() => setMainTab('tech')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              mainTab === 'tech' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
            }`}
          >
            Teknoloji Ağacı ({TECH_ITEMS.length})
          </button>
          <button
            onClick={() => setMainTab('ideas')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              mainTab === 'ideas' ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
            }`}
          >
            Kültürel Fikirler ({CULTURAL_IDEAS.filter((i) => !i.spheres || i.spheres.includes(getNationSphere(player.id))).length})
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        <div className="max-w-6xl mx-auto space-y-4">
          {mainTab === 'tech' && (
            <>
              {/* Active Research + Industrial Ranking Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 atlas-panel p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-[#6B573F]">Aktif Bilim Araştırması</div>
                      <div className="text-base font-semibold text-[#8E2B1E]">
                        {activeTech ? activeTech.name : 'Araştırma Seçilmedi'}
                      </div>
                    </div>
                    {activeTech && (
                      <span className="font-mono text-xs font-bold tabular-nums text-[#87590F] shrink-0">
                        {Math.floor(player.researchPoints)}/{activeTechCost} · ~{etaTurns} mevsim
                      </span>
                    )}
                  </div>
                  {activeTech && (
                    <>
                      <div className="h-2 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg overflow-hidden">
                        <div className="h-full bg-[#9A6E22]" style={{ width: `${activePct}%` }} />
                      </div>
                      <div className="text-xs text-[#2F2117]">{activeTech.summary}</div>
                      <div className="text-[11px] text-[#2E6B3A] font-medium tabular-nums">{formatEffects(activeTech)}</div>
                      {activeTech.unlocks && activeTech.unlocks.length > 0 && (
                        <div className="text-[10.5px] text-[#2C5A8E] font-medium">
                          Açtıkları: {activeTech.unlocks.join(' · ')}
                        </div>
                      )}
                    </>
                  )}
                  <div className="pt-2 border-t border-[#B89C6E] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B573F] tabular-nums">
                    <span>
                      Toplam: Sanayi +%{Math.round(techMods.industryMult * 100)} · Tarım +%{Math.round(techMods.grainMult * 100)} · Pazar +{techMods.marketAccess} · Muharebe +%{techMods.combat} · Donanma +%{techMods.naval}
                    </span>
                    <button
                      onClick={() => setShowBreakdown((v) => !v)}
                      className="text-[#8E2B1E] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {showBreakdown ? 'Puan dağılımını gizle' : 'Araştırma puanı dağılımı'}
                    </button>
                  </div>
                  {showBreakdown && (
                    <div className="pt-2 border-t border-[#B89C6E] grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[10.5px] tabular-nums">
                      {resBreak.items.map((it) => (
                        <div key={it.label} className="flex justify-between gap-2">
                          <span className="text-[#6B573F] truncate" title={it.note}>{it.label} ({it.note})</span>
                          <span className={`font-mono font-semibold shrink-0 ${it.value >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                            {it.value >= 0 ? `+${it.value}` : it.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 atlas-panel p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#8E2B1E]">Küresel Sanayileşme Sıralaması</h2>
                    <span className="text-[11px] text-[#6B573F] font-medium">{indEra}</span>
                  </div>
                  <p className="text-[10.5px] text-[#6B573F]">
                    Skor; fabrika, demiryolu, çelik üretimi, kentleşme ve keşfedilen teknolojilerden hesaplanır.
                  </p>
                  <div className="divide-y divide-[#B89C6E]">
                    {ranking.map((n, i) => (
                      <div key={n.id} className="py-1.5 flex items-center justify-between text-xs tabular-nums">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[#6B573F] w-4">{i + 1}.</span>
                          <span className="w-2.5 h-2.5 border border-[#CDB78C] rounded-md shrink-0" style={{ backgroundColor: n.color }} />
                          <span className={`truncate ${n.id === player.id ? 'text-[#8E2B1E] font-bold' : 'text-[#2F2117] font-medium'}`}>
                            {n.shortName}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-[#87590F]">{n.industrialScore ?? 0}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dal sekmeleri */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="text-[11px] text-[#6B573F] max-w-xl">
                  {TECH_ITEMS.length} teknoloji · sütunlar tarihsel yılı gösterir. Yılından önce araştırılan teknoloji her yıl için %4 pahalıdır (⚠).
                  ↗ işareti başka daldan önkoşul gerektiğini, ◆ işareti {CULTURE_SPHERE_LABELS[sphere]} kültürüne özgü teknolojiyi gösterir. Ayrıntı için kartın üzerine gelin ya da basılı tutun.
                </div>
                <div className="flex items-center gap-1 p-0.5 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg">
                  {(['toplum', 'sanayi', 'tarim', 'askeri'] as Array<TechItem['category']>).map((c) => {
                    const total = TECH_ITEMS.filter((t) => t.category === c && (!t.spheres || t.spheres.includes(sphere))).length;
                    const doneN = TECH_ITEMS.filter((t) => t.category === c && player.unlockedTechs.includes(t.id)).length;
                    return (
                      <button
                        key={c}
                        onClick={() => setCatFilter(c)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                          catFilter === c ? 'bg-[#E6D9B8] text-[#2F2117]' : 'text-[#6B573F] hover:text-[#2F2117]'
                        }`}
                      >
                        {TECH_CATEGORY_LABELS[c]} {doneN}/{total}
                      </button>
                    );
                  })}
                </div>
              </div>

              <TreeView nodes={techNodes} lanes={TECH_LANES[catFilter]} columns={TECH_COLUMNS} onSelect={onSelectTech} />
            </>
          )}

          {mainTab === 'ideas' && (
            <>
              {/* Active Cultural Idea & Separate Pool Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 atlas-panel p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-[#6B573F]">
                        Aktif Sosyolojik ve Kültürel Gelişim · {player.shortName} Tarihine Özel
                      </div>
                      <div className="text-base font-semibold text-[#8E2B1E]">
                        {activeIdea ? getLocalizedIdea(activeIdea, player.id).name : 'Fikir Seçilmedi'}
                      </div>
                    </div>
                    {activeIdea && (
                      <span className="font-mono text-xs font-bold tabular-nums text-[#2C5A8E] shrink-0">
                        {Math.floor(culPts)}/{getIdeaCost(activeIdea, player)} · ~{ideaEtaTurns} mevsim
                      </span>
                    )}
                  </div>
                  {activeIdea && (
                    <>
                      <div className="h-2 bg-[#E2D3AE] border border-[#B89C6E] rounded-lg overflow-hidden">
                        <div className="h-full bg-[#3E6696]" style={{ width: `${ideaPct}%` }} />
                      </div>
                      <div className="text-xs text-[#2F2117]">{getLocalizedIdea(activeIdea, player.id).summary}</div>
                      <div className="text-[11px] text-[#2E6B3A] font-medium tabular-nums">{formatIdeaEffects(activeIdea)}</div>
                      <div className="text-[10.5px] text-[#87590F] font-semibold">Etkisi: {activeIdea.unlocksLabel}</div>
                    </>
                  )}
                  <div className="pt-2 border-t border-[#B89C6E] text-[11px] text-[#6B573F] tabular-nums">
                    Açık fikir katkısı: Kültür +{ideaMods.culture}/m · Bilim +{ideaMods.research}/m · Bürokrasi +{ideaMods.bureaucracy} · Ordu Sadakati +{ideaMods.militaryLoyalty} · Kültür Kabul -%{ideaMods.acceptCultureDiscount}
                  </div>
                </div>

                <div className="lg:col-span-5 atlas-panel p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#8E2B1E]">Kültürel Puan Kaynakları</h2>
                    <span className="font-mono text-xs font-bold tabular-nums text-[#2C5A8E]">+{culGain}/mevsim</span>
                  </div>
                  <p className="text-[10.5px] text-[#6B573F]">
                    Bu puan teknolojiden ayrı birikir. Meşrutiyet ve Cumhuriyet geçişleri için ilgili anayasal fikirlerin açılması zorunludur (tarihi olaylar istisnadır).
                  </p>
                  <div className="divide-y divide-[#B89C6E] text-[11px] tabular-nums">
                    {culBreak.items.map((it) => (
                      <div key={it.label} className="py-1 flex justify-between gap-2">
                        <span className="text-[#6B573F] truncate" title={it.note}>{it.label}</span>
                        <span className={`font-mono font-semibold shrink-0 ${it.value >= 0 ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}`}>
                          {it.value >= 0 ? `+${it.value}` : it.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-[#6B573F]">
                {ideaNodes.length} fikir · kültür alanınız: <span className="text-[#87590F] font-semibold">{CULTURE_SPHERE_LABELS[sphere]}</span>. ◆ işaretli fikirler yalnızca bu kültüre özgüdür;
                diğer fikirlerin adı da kültürünüze ve ülkenize göre değişir. Bazı fikirler tarihsel yılından önce benimsenemez.
              </div>
              <TreeView
                nodes={ideaNodes}
                lanes={ideaCats.map((c) => IDEA_CATEGORY_LABELS[c])}
                columns={IDEA_COLUMNS}
                onSelect={onSelectIdea}
                colWidth={190}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
