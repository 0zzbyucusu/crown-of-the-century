import { WORLD_NATIONS_1790 } from './data/world1790Seeds';
import { GameOverState, Nation, WorldState } from './types';

const SHIP_POWER = {
  frigate: 10,
  ironclad: 28,
  transport: 3,
} as const;

export interface AchievementDef {
  id: string;
  scope: 'national' | 'global';
  nationIds?: string[]; // undefined = applies to all nations
  title: string;
  description: string;
  getProgress: (state: WorldState, nationId: string) => { done: boolean; currentText: string };
}

export interface EvaluatedAchievement {
  id: string;
  scope: 'national' | 'global';
  title: string;
  description: string;
  done: boolean;
  unlockedYear: number | null;
  currentText: string;
}

function ownedProvIds(state: WorldState, nationId: string): Set<string> {
  const set = new Set<string>();
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId === nationId) set.add(p.id);
  }
  return set;
}

function hasAllProvs(state: WorldState, nationId: string, reqIds: string[]): { done: boolean; count: number; total: number } {
  const owned = ownedProvIds(state, nationId);
  let count = 0;
  for (const id of reqIds) {
    if (owned.has(id)) count += 1;
  }
  return { done: count === reqIds.length, count, total: reqIds.length };
}

function nationAvgLiteracy(state: WorldState, nationId: string): number {
  let popSum = 0;
  let litWeighted = 0;
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== nationId) continue;
    for (const g of p.pops) {
      popSum += g.size;
      litWeighted += g.size * g.literacy;
    }
  }
  return popSum > 0 ? Math.round(litWeighted / popSum) : 0;
}

function nationTotalPopulationK(state: WorldState, nationId: string): number {
  let sum = 0;
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== nationId) continue;
    for (const g of p.pops) sum += g.size;
  }
  return sum;
}

function nationBuildingCount(state: WorldState, nationId: string, buildingId: string): number {
  let total = 0;
  for (const p of Object.values(state.provinces)) {
    if (p.ownerId !== nationId) continue;
    const b = p.buildings.find((x) => x.id === buildingId);
    if (b) total += b.level;
  }
  return total;
}

function nationNavalPower(nation: Nation | undefined): number {
  if (!nation?.fleet) return 0;
  return (
    nation.fleet.ships.frigate * SHIP_POWER.frigate +
    nation.fleet.ships.ironclad * SHIP_POWER.ironclad +
    nation.fleet.ships.transport * SHIP_POWER.transport
  );
}

function nationCombatWarships(nation: Nation | undefined): number {
  if (!nation?.fleet) return 0;
  return nation.fleet.ships.frigate + nation.fleet.ships.ironclad;
}

function nationArmyManpower(state: WorldState, nationId: string): number {
  let sum = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId !== nationId) continue;
    for (const r of a.regiments) sum += r.manpower;
  }
  return sum;
}

function nationColonyCount(state: WorldState, nationId: string): number {
  if (!state.colonies) return 0;
  return Object.values(state.colonies).filter((c) => c.ownerId === nationId && c.progress >= 100).length;
}

function nationAlliesCount(nation: Nation | undefined): number {
  if (!nation) return 0;
  return Object.values(nation.relations).filter((r) => r.alliance).length;
}

function nationTradePartnersCount(nation: Nation | undefined): number {
  if (!nation) return 0;
  return Object.values(nation.relations).filter((r) => r.tradeAgreement).length;
}

// ---------- 12 GLOBAL CENTURY ACHIEVEMENTS ----------

export const GLOBAL_ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'glob_industrial_giant',
    scope: 'global',
    title: 'Sanayi Devrimi Lokomotifi',
    description: 'Devletinizde en az 5 fabrika seviyesi ve 3 demiryolu hattı kurun.',
    getProgress: (state, nationId) => {
      const fac = nationBuildingCount(state, nationId, 'factory');
      const rail = nationBuildingCount(state, nationId, 'railway');
      return {
        done: fac >= 5 && rail >= 3,
        currentText: `Fabrika ${fac}/5 · Demiryolu ${rail}/3`,
      };
    },
  },
  {
    id: 'glob_enlightened_society',
    scope: 'global',
    title: 'Aydınlanma ve Okuryazarlık',
    description: 'Ülke geneli ortalama okuryazarlığı %70 üzerine çıkarın.',
    getProgress: (state, nationId) => {
      const lit = nationAvgLiteracy(state, nationId);
      return { done: lit >= 70, currentText: `%${lit} / %70` };
    },
  },
  {
    id: 'glob_debt_free_treasury',
    scope: 'global',
    title: 'Sarsılmaz Maliye',
    description: 'Borçsuz olarak hazinede en az 2.000A biriktirin ve pozitif bütçe yakalayın.',
    getProgress: (state, nationId) => {
      const n = state.nations[nationId];
      const tr = Math.round(n?.treasury ?? 0);
      const debt = Math.round(n?.debt ?? 0);
      const net = Math.round(n?.lastBudget?.net ?? 0);
      return {
        done: debt === 0 && tr >= 2000 && net > 0,
        currentText: `Hazine ${tr}/2000A · Borç ${debt}`,
      };
    },
  },
  {
    id: 'glob_iron_rule',
    scope: 'global',
    title: 'İstikrarlı Yönetim',
    description: 'İstikrar %82, meşruiyet %82 üzerine çıkarken darbe riskini %15 altında tutun.',
    getProgress: (state, nationId) => {
      const n = state.nations[nationId];
      const stab = Math.round(n?.stability ?? 0);
      const leg = Math.round(n?.legitimacy ?? 0);
      const coup = Math.round(n?.coupRisk ?? 0);
      return {
        done: stab >= 82 && leg >= 82 && coup <= 15,
        currentText: `İst %${stab}/82 · Meş %${leg}/82 · Darbe %${coup}`,
      };
    },
  },
  {
    id: 'glob_ocean_master',
    scope: 'global',
    title: 'Okyanusların Hâkimi',
    description: 'Donanma gücünüzü 140 üzerine çıkarın ve en az 2 Zırhlı Savaş Gemisi inşa edin.',
    getProgress: (state, nationId) => {
      const n = state.nations[nationId];
      const np = nationNavalPower(n);
      const ic = n?.fleet?.ships.ironclad ?? 0;
      return { done: np >= 140 && ic >= 2, currentText: `Donanma ${np}/140 · Zırhlı ${ic}/2` };
    },
  },
  {
    id: 'glob_colonial_empire',
    scope: 'global',
    title: 'Güneş Batmayan Sömürgeler',
    description: 'Denizaşırı en az 3 tam denetim altında sömürge bölgesi kurun.',
    getProgress: (state, nationId) => {
      const c = nationColonyCount(state, nationId);
      return { done: c >= 3, currentText: `${c}/3 Tam Sömürge` };
    },
  },
  {
    id: 'glob_diplomatic_architect',
    scope: 'global',
    title: 'Diplomasi Mimarı',
    description: 'Aynı anda en az 2 savunma ittifakı ve 4 ticaret antlaşması yürütün.',
    getProgress: (state, nationId) => {
      const n = state.nations[nationId];
      const al = nationAlliesCount(n);
      const tr = nationTradePartnersCount(n);
      return { done: al >= 2 && tr >= 4, currentText: `İttifak ${al}/2 · Ticaret ${tr}/4` };
    },
  },
  {
    id: 'glob_grand_army',
    scope: 'global',
    title: 'Büyük Ordu Reformu',
    description: 'Düzenli sahra ordularınızda toplam 35.000 üzeri asker bulundurun.',
    getProgress: (state, nationId) => {
      const mp = nationArmyManpower(state, nationId);
      return { done: mp >= 35000, currentText: `${(mp / 1000).toFixed(1)}K / 35.0K` };
    },
  },
  {
    id: 'glob_scientific_prestige',
    scope: 'global',
    title: 'Bilim ve Teknoloji Çağı',
    description: 'En az 16 teknoloji ve 6 kültürel fikir tamamlayın.',
    getProgress: (state, nationId) => {
      const n = state.nations[nationId];
      const tc = n?.unlockedTechs.length ?? 0;
      const ic = n?.unlockedIdeas?.length ?? 0;
      return { done: tc >= 16 && ic >= 6, currentText: `Teknoloji ${tc}/16 · Fikir ${ic}/6` };
    },
  },
  {
    id: 'glob_reform_constitution',
    scope: 'global',
    title: 'Anayasal Hukuk Devleti',
    description: 'Anayasada Meşruti Meclis veya Cumhuriyet, basın yasasında Özgür Basın uygulayın.',
    getProgress: (state, nationId) => {
      const n = state.nations[nationId];
      const conOk = n?.laws?.constitution === 'parliament' || n?.laws?.constitution === 'republic_charter';
      const pressOk = n?.laws?.press === 'free';
      return {
        done: conOk && pressOk,
        currentText: `Meclis: ${conOk ? 'Evet' : 'Hayır'} · Özgür Basın: ${pressOk ? 'Evet' : 'Hayır'}`,
      };
    },
  },
  {
    id: 'glob_great_power_top3',
    scope: 'global',
    title: 'Dünya İlk Üç Gücü',
    description: 'Prestij ve güç sıralamasında dünyada ilk 3 devlet arasına girin.',
    getProgress: (state, nationId) => {
      const rank = getNationGlobalRank(state, nationId).rank;
      return { done: rank <= 3, currentText: `Mevcut Sıra: #${rank}` };
    },
  },
  {
    id: 'glob_century_survivor',
    scope: 'global',
    title: 'Yüzyılı Aşan Devlet',
    description: '1850 yılını darbesiz ve toprak kaybetmeden geçin; prestijinizi 140 üzerine taşıyın.',
    getProgress: (state, nationId) => {
      const n = state.nations[nationId];
      const pr = Math.round(n?.prestige ?? 0);
      return {
        done: state.year >= 1850 && pr >= 140 && ownedProvIds(state, nationId).size > 0,
        currentText: `Yıl ${state.year}/1850 · Prestij ${pr}/140`,
      };
    },
  },
];

// ---------- NATION-SPECIFIC HISTORICAL MISSIONS FOR ALL 38 NATIONS ----------

type CustomMissionSpec = {
  suffix: string;
  title: string;
  description: string;
  getProgress: (state: WorldState, nationId: string) => { done: boolean; currentText: string };
};

function makeCustom(
  nationId: string,
  specs: [CustomMissionSpec, CustomMissionSpec, CustomMissionSpec]
): AchievementDef[] {
  return specs.map((sp) => ({
    id: `nat_${nationId}_${sp.suffix}`,
    scope: 'national' as const,
    nationIds: [nationId],
    title: sp.title,
    description: sp.description,
    getProgress: sp.getProgress,
  }));
}

const BESPOKE_NATION_MISSIONS: Record<string, AchievementDef[]> = {
  fra: makeCustom('fra', [
    {
      suffix: 'natural_borders',
      title: 'Ren ve Doğal Sınırlar',
      description: 'Brabant (Güney Hollanda) ve Ren Havzası üzerinde doğrudan kontrol sağlayın.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['brabant', 'rhineland', 'piedmont']);
        return { done: res.done, currentText: `${res.count}/${res.total} Stratejik Eyalet` };
      },
    },
    {
      suffix: 'code_civil',
      title: 'Devrim ve Yurttaşlık Yasası',
      description: 'Modern Anayasa veya İmparatorluk düzeninde Okuryazarlık %68 ve 4 Kültürel Fikir tamamlayın.',
      getProgress: (s, id) => {
        const n = s.nations[id];
        const lit = nationAvgLiteracy(s, id);
        const ideas = n?.unlockedIdeas?.length ?? 0;
        return { done: lit >= 68 && ideas >= 4, currentText: `Okuryazarlık %${lit}/68 · Fikir ${ideas}/4` };
      },
    },
    {
      suffix: 'mediterranean_empire',
      title: 'Akdeniz ve Afrika Sömürge Ağı',
      description: 'Cezayir veya Tunus dahil en az 2 denizaşırı sömürge kurun.',
      getProgress: (s, id) => {
        const algOk = s.colonies?.algiers?.ownerId === id && (s.colonies?.algiers?.progress ?? 0) >= 100;
        const cnt = nationColonyCount(s, id);
        return { done: algOk && cnt >= 2, currentText: `Cezayir: ${algOk ? 'Tamam' : 'Yok'} · Sömürge ${cnt}/2` };
      },
    },
  ]),

  gbr: makeCustom('gbr', [
    {
      suffix: 'britannia_rules',
      title: 'Britannia Dalgalara Hükmeder',
      description: 'En az 200 donanma gücüyle dünyanın açık ara birinci donanmasını kurun.',
      getProgress: (s, id) => {
        const np = nationNavalPower(s.nations[id]);
        return { done: np >= 200, currentText: `Donanma ${np}/200` };
      },
    },
    {
      suffix: 'workshop_of_world',
      title: 'Dünyanın Atölyesi',
      description: 'Büyük Britanya topraklarında 6 fabrika seviyesi ve Buharlı Lokomotif teknolojisini açın.',
      getProgress: (s, id) => {
        const fac = nationBuildingCount(s, id, 'factory');
        const loco = s.nations[id]?.unlockedTechs.includes('steam_locomotive') ?? false;
        return { done: fac >= 6 && loco, currentText: `Fabrika ${fac}/6 · Lokomotif: ${loco ? 'Var' : 'Yok'}` };
      },
    },
    {
      suffix: 'jewel_crown',
      title: 'Hint Tacının Hâkimi',
      description: 'Hindistan kıyılarından Bengal/Madras/Bombay ve Mysore veya Maratha topraklarını ekleyin.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['bengal', 'madras', 'bombay', 'mysore']);
        return { done: res.done, currentText: `${res.count}/${res.total} Hint Eyaleti` };
      },
    },
  ]),

  ott: makeCustom('ott', [
    {
      suffix: 'nizam_cedid',
      title: 'Nizam-ı Cedid ve Ordu Reformu',
      description: 'Genelkurmay veya Kuyruktan Dolma Tüfek teknolojisini açıp ordu sadakatini %70 üzerinde tutun.',
      getProgress: (s, id) => {
        const n = s.nations[id];
        const techOk = (n?.unlockedTechs.includes('general_staff') || n?.unlockedTechs.includes('breech_loading')) ?? false;
        const loy = Math.round(n?.militaryLoyalty ?? 0);
        return { done: techOk && loy >= 70, currentText: `Askeri Reform: ${techOk ? 'Tamam' : 'Bekliyor'} · Sadakat %${loy}/70` };
      },
    },
    {
      suffix: 'mesrutiyet',
      title: 'Kanun-i Esasi ve Meşrutiyet',
      description: 'Meşruti Monarşi veya Cumhuriyet yönetimine geçip meclis yasasını yürürlüğe koyun.',
      getProgress: (s, id) => {
        const n = s.nations[id];
        const govOk = n?.government === 'constitutional_monarchy' || n?.government === 'republic';
        const lawOk = n?.laws?.constitution === 'parliament' || n?.laws?.constitution === 'republic_charter';
        return { done: govOk && lawOk, currentText: `Rejim: ${govOk ? 'Meşrutiyet' : 'Mutlakiyet'} · Meclis: ${lawOk ? 'Açık' : 'Kapalı'}` };
      },
    },
    {
      suffix: 'three_continents',
      title: 'Üç Kıtada Devlet-i Aliyye',
      description: 'İstanbul, Rumeli, Kahire ve Bağdat merkezlerini elinizde tutup istikrarı %75 yapın.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['istanbul', 'rumelia', 'egypt', 'iraq']);
        const stab = Math.round(s.nations[id]?.stability ?? 0);
        return { done: res.done && stab >= 75, currentText: `Merkezler ${res.count}/4 · İstikrar %${stab}/75` };
      },
    },
  ]),

  pru: makeCustom('pru', [
    {
      suffix: 'german_unification',
      title: 'Demir ve Kan ile Alman Birliği',
      description: 'Brandenburg, Ren Havzası, Bavyera ve Avusturya veya Sakson kuşağını birleştirin.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['brandenburg', 'rhineland', 'silesia', 'bavaria']);
        return { done: res.done, currentText: `${res.count}/${res.total} Alman Eyaleti` };
      },
    },
    {
      suffix: 'krupp_steel',
      title: 'Ruhr ve Çelik Endüstrisi',
      description: 'Bessemer Çelik Fırını teknolojisini açın ve en az 3 Çelik Dökümhanesi kurun.',
      getProgress: (s, id) => {
        const steel = nationBuildingCount(s, id, 'steel_mill');
        const tech = s.nations[id]?.unlockedTechs.includes('bessemer_process') ?? false;
        return { done: steel >= 3 && tech, currentText: `Çelik ${steel}/3 · Bessemer: ${tech ? 'Açık' : 'Yok'}` };
      },
    },
    {
      suffix: 'general_staff',
      title: 'Prusya Genelkurmayı',
      description: 'En az 30.000 asker ve Genelkurmay teknolojisiyle kıtanın en disiplinli ordusunu kurun.',
      getProgress: (s, id) => {
        const mp = nationArmyManpower(s, id);
        const tech = s.nations[id]?.unlockedTechs.includes('general_staff') ?? false;
        return { done: mp >= 30000 && tech, currentText: `Ordu ${(mp / 1000).toFixed(1)}K/30K · Kurmay: ${tech ? 'Var' : 'Yok'}` };
      },
    },
  ]),

  aut: makeCustom('aut', [
    {
      suffix: 'danube_order',
      title: 'Viyana Düzeni ve İttifaklar',
      description: 'En az 2 büyük devletle ittifak kurun ve Avusturya/Macaristan/Bohemya bütünlüğünü koruyun.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['austria', 'bohemia', 'hungary', 'galicia']);
        const al = nationAlliesCount(s.nations[id]);
        return { done: res.done && al >= 2, currentText: `Toprak ${res.count}/4 · İttifak ${al}/2` };
      },
    },
    {
      suffix: 'italian_hegemony',
      title: 'Kuzey İtalya ve Adriyatik',
      description: 'Lombardiya ile birlikte Venedik ve Piyemonte üzerinde Habsburg egemenliği kurun.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['lombardy', 'venetia', 'piedmont']);
        return { done: res.done, currentText: `${res.count}/${res.total} İtalya Eyaleti` };
      },
    },
    {
      suffix: 'imperial_bureaucracy',
      title: 'Çok Uluslu İmparatorluk İdaresi',
      description: 'Devletinizde en az 2 yeni kültürü kabul edin ve istikrarı %78 üzerine taşıyın.',
      getProgress: (s, id) => {
        const ac = s.nations[id]?.acceptedCultures?.length ?? 0;
        const stab = Math.round(s.nations[id]?.stability ?? 0);
        return { done: ac >= 2 && stab >= 78, currentText: `Kültür ${ac}/2 · İstikrar %${stab}/78` };
      },
    },
  ]),

  rus: makeCustom('rus', [
    {
      suffix: 'warm_waters',
      title: 'Sıcak Denizlere İniş',
      description: 'Kırım ile birlikte Balkanlar veya Boğazlar yönünde yeni bir kıyı üssü kazanın.',
      getProgress: (s, id) => {
        const hasCrimea = ownedProvIds(s, id).has('crimea');
        const extra = hasAllProvs(s, id, ['wallachia', 'istanbul', 'rumelia', 'tabriz']).count;
        return { done: hasCrimea && extra >= 1, currentText: `Kırım: ${hasCrimea ? 'Var' : 'Yok'} · Güney İlerleme ${extra}/1` };
      },
    },
    {
      suffix: 'trans_siberian',
      title: 'Avrasya Demiryolu Ağı',
      description: 'Rus topraklarında en az 5 demiryolu hattı ve 25.000K üzeri nüfus gücüne ulaşın.',
      getProgress: (s, id) => {
        const rail = nationBuildingCount(s, id, 'railway');
        const pop = nationTotalPopulationK(s, id);
        return { done: rail >= 5 && pop >= 22000, currentText: `Demiryolu ${rail}/5 · Nüfus ${(pop / 1000).toFixed(1)}M` };
      },
    },
    {
      suffix: 'emancipation',
      title: 'Serflerin Özgürleşmesi ve Reform',
      description: 'Okuryazarlığı %50 üzerine çıkarın ve Anayasal/Vergi reformlarından en az 2 ilerici yasa geçirin.',
      getProgress: (s, id) => {
        const lit = nationAvgLiteracy(s, id);
        const edu = s.nations[id]?.laws?.education === 'public_schools' || s.nations[id]?.laws?.education === 'compulsory';
        return { done: lit >= 50 && edu, currentText: `Okuryazarlık %${lit}/50 · Halk Eğitimi: ${edu ? 'Açık' : 'Kapalı'}` };
      },
    },
  ]),

  pie: makeCustom('pie', [
    {
      suffix: 'risorgimento',
      title: 'Risorgimento: İtalya Birliği',
      description: 'Piyemonte, Lombardiya, Venedik, Roma ve Napoli topraklarını İtalyan bayrağı altında birleştirin.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['piedmont', 'lombardy', 'venetia', 'papal', 'naples']);
        return { done: res.done, currentText: `${res.count}/${res.total} İtalyan Eyaleti` };
      },
    },
    {
      suffix: 'statuto_albertino',
      title: 'Statuto Albertino Anayasası',
      description: 'Meşruti Monarşi veya Cumhuriyet yönetimine geçip meclis yasası uygulayın.',
      getProgress: (s, id) => {
        const n = s.nations[id];
        const ok = (n?.government === 'constitutional_monarchy' || n?.government === 'republic') && n?.laws?.constitution !== 'absolutism';
        return { done: ok, currentText: ok ? 'Anayasal Düzen Kuruldu' : 'Mutlakiyet sürüyor' };
      },
    },
    {
      suffix: 'mediterranean_fleet',
      title: 'Akdeniz Donanması ve Koloni',
      description: 'En az 60 donanma gücüne erişin ve Afrika kıyılarında bir sömürge kurun.',
      getProgress: (s, id) => {
        const np = nationNavalPower(s.nations[id]);
        const col = nationColonyCount(s, id);
        return { done: np >= 60 && col >= 1, currentText: `Donanma ${np}/60 · Sömürge ${col}/1` };
      },
    },
  ]),

  nap: makeCustom('nap', [
    {
      suffix: 'southern_italy',
      title: 'İtalya Krallığı (Güney Yolu)',
      description: 'Napoli\'den başlayarak Roma, Lombardiya ve Piyemonte\'yi birleştirin.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['naples', 'papal', 'lombardy', 'piedmont']);
        return { done: res.done, currentText: `${res.count}/${res.total} İtalya Eyaleti` };
      },
    },
    {
      suffix: 'mezzogiorno_industry',
      title: 'Güneyin Sanayileşmesi',
      description: '3 fabrika seviyesi ve %55 ortalama okuryazarlık elde edin.',
      getProgress: (s, id) => {
        const fac = nationBuildingCount(s, id, 'factory');
        const lit = nationAvgLiteracy(s, id);
        return { done: fac >= 3 && lit >= 55, currentText: `Fabrika ${fac}/3 · Okuryazarlık %${lit}/55` };
      },
    },
    {
      suffix: 'med_power',
      title: 'Akdeniz Ticaret Gücü',
      description: '75 donanma gücü ve 3 ticaret antlaşması sağlayın.',
      getProgress: (s, id) => {
        const np = nationNavalPower(s.nations[id]);
        const tr = nationTradePartnersCount(s.nations[id]);
        return { done: np >= 75 && tr >= 3, currentText: `Donanma ${np}/75 · Ticaret ${tr}/3` };
      },
    },
  ]),

  ned: makeCustom('ned', [
    {
      suffix: 'golden_trade',
      title: 'Yeni Altın Çağ Ticareti',
      description: 'Serbest Ticaret yasasıyla aynı anda 4 ticaret antlaşması ve 2.500A hazineye ulaşın.',
      getProgress: (s, id) => {
        const n = s.nations[id];
        const tr = nationTradePartnersCount(n);
        const gold = Math.round(n?.treasury ?? 0);
        return { done: tr >= 4 && gold >= 2500, currentText: `Ticaret ${tr}/4 · Hazine ${gold}/2500A` };
      },
    },
    {
      suffix: 'low_countries',
      title: 'Birleşik Aşağı Ülkeler',
      description: 'Hollanda ve Brabant (Güney Hollanda) eyaletlerini tek çatı altında birleştirin.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['holland', 'brabant']);
        return { done: res.done, currentText: `${res.count}/${res.total} Eyalet` };
      },
    },
    {
      suffix: 'spice_islands',
      title: 'Doğu Hint Takımadaları Hâkimiyeti',
      description: 'Batavia ile birlikte Hint/Pasifik bölgesinde toplam 2 tam sömürge yönetin.',
      getProgress: (s, id) => {
        const hasBat = ownedProvIds(s, id).has('batavia');
        const col = nationColonyCount(s, id);
        return { done: hasBat && col >= 2, currentText: `Batavia: ${hasBat ? 'Var' : 'Yok'} · Sömürge ${col}/2` };
      },
    },
  ]),

  esp: makeCustom('esp', [
    {
      suffix: 'imperial_revival',
      title: 'İspanyol İmparatorluğunun Dirilişi',
      description: 'İberya bütünlüğünü koruyup 140 donanma gücü ve 120 prestij kazanın.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['castile', 'catalonia', 'andalusia']);
        const np = nationNavalPower(s.nations[id]);
        const pr = Math.round(s.nations[id]?.prestige ?? 0);
        return { done: res.done && np >= 140 && pr >= 120, currentText: `İberya ${res.count}/3 · Donanma ${np}/140 · Prestij ${pr}/120` };
      },
    },
    {
      suffix: 'iberia_union',
      title: 'İberya Birliği',
      description: 'Portekiz eyaletini İspanya tacıyla birleştirin.',
      getProgress: (s, id) => {
        const ok = ownedProvIds(s, id).has('portugal');
        return { done: ok, currentText: ok ? 'Lizbon Birleşti' : 'Portekiz Bağımsız' };
      },
    },
    {
      suffix: 'atlantic_colonies',
      title: 'Yeni Dünya ve Afrika Sömürgeleri',
      description: 'Küba ve Filipinler\'i korurken en az 2 yeni sömürge bölgesi daha ekleyin.',
      getProgress: (s, id) => {
        const base = hasAllProvs(s, id, ['cuba', 'philippines']).count;
        const col = nationColonyCount(s, id);
        return { done: base === 2 && col >= 2, currentText: `Eski Üsler ${base}/2 · Yeni Sömürge ${col}/2` };
      },
    },
  ]),

  usa: makeCustom('usa', [
    {
      suffix: 'manifest_destiny',
      title: 'Kıtaya Yayılış (Batı Sınırı)',
      description: 'Louisiana ve Büyük Ovalara kadar Kuzey Amerika\'yı birleştirin.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['philadelphia', 'newyork', 'virginia', 'mississippi', 'west_na']);
        return { done: res.done, currentText: `${res.count}/${res.total} Kıta Eyaleti` };
      },
    },
    {
      suffix: 'industrial_republic',
      title: 'Sanayi Cumhuriyeti',
      description: '6 fabrika seviyesi, 4 demiryolu ve %75 üzeri okuryazarlık yakalayın.',
      getProgress: (s, id) => {
        const fac = nationBuildingCount(s, id, 'factory');
        const rail = nationBuildingCount(s, id, 'railway');
        const lit = nationAvgLiteracy(s, id);
        return { done: fac >= 6 && rail >= 4 && lit >= 75, currentText: `Fabrika ${fac}/6 · Ray ${rail}/4 · Oky %${lit}` };
      },
    },
    {
      suffix: 'two_ocean_navy',
      title: 'İki Okyanus Donanması',
      description: 'En az 120 donanma gücü ve 3 Zırhlı Savaş Gemisi inşa edin.',
      getProgress: (s, id) => {
        const np = nationNavalPower(s.nations[id]);
        const ic = s.nations[id]?.fleet?.ships.ironclad ?? 0;
        return { done: np >= 120 && ic >= 3, currentText: `Donanma ${np}/120 · Zırhlı ${ic}/3` };
      },
    },
  ]),

  qng: makeCustom('qng', [
    {
      suffix: 'self_strengthening',
      title: 'Kendini Güçlendirme Hareketi',
      description: 'En az 12 teknoloji açın ve Buharlı Fabrika ile Çelik Dökümhanesi kurun.',
      getProgress: (s, id) => {
        const tc = s.nations[id]?.unlockedTechs.length ?? 0;
        const fac = nationBuildingCount(s, id, 'factory');
        return { done: tc >= 12 && fac >= 3, currentText: `Teknoloji ${tc}/12 · Fabrika ${fac}/3` };
      },
    },
    {
      suffix: 'middle_kingdom',
      title: 'Orta Krallığın Bütünlüğü',
      description: 'Pekin, Şanghay, Kanton, Siçuan ve Mançurya\'yı yabancı işgalinden koruyup istikrarı %75 yapın.',
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, ['beijing', 'shanghai', 'canton', 'sichuan', 'manchuria']);
        const stab = Math.round(s.nations[id]?.stability ?? 0);
        return { done: res.done && stab >= 75, currentText: `Çin Eyaletleri ${res.count}/5 · İstikrar %${stab}/75` };
      },
    },
    {
      suffix: 'east_asian_tribute',
      title: 'Doğu Asya Deniz Kalkanı',
      description: 'En az 100 donanma gücü ve 35.000 üzeri düzenli orduya ulaşın.',
      getProgress: (s, id) => {
        const np = nationNavalPower(s.nations[id]);
        const mp = nationArmyManpower(s, id);
        return { done: np >= 100 && mp >= 35000, currentText: `Donanma ${np}/100 · Ordu ${(mp / 1000).toFixed(1)}K` };
      },
    },
  ]),

  jpn: makeCustom('jpn', [
    {
      suffix: 'meiji_modernization',
      title: 'Meiji Sanayi Atılımı',
      description: 'Anayasal Meşrutiyet veya Cumhuriyet düzeniyle 4 fabrika ve 14 teknolojiye ulaşın.',
      getProgress: (s, id) => {
        const tc = s.nations[id]?.unlockedTechs.length ?? 0;
        const fac = nationBuildingCount(s, id, 'factory');
        return { done: tc >= 14 && fac >= 4, currentText: `Teknoloji ${tc}/14 · Fabrika ${fac}/4` };
      },
    },
    {
      suffix: 'pacific_fleet',
      title: 'Pasifik Zırhlı Filosu',
      description: 'En az 130 donanma gücü ve 2 Zırhlı Savaş Gemisi kurun.',
      getProgress: (s, id) => {
        const np = nationNavalPower(s.nations[id]);
        const ic = s.nations[id]?.fleet?.ships.ironclad ?? 0;
        return { done: np >= 130 && ic >= 2, currentText: `Donanma ${np}/130 · Zırhlı ${ic}/2` };
      },
    },
    {
      suffix: 'east_asia_expansion',
      title: 'Kıta Kapısı',
      description: 'Japon adalarını korurken Kore veya Mançurya\'da kontrol kurun.',
      getProgress: (s, id) => {
        const home = hasAllProvs(s, id, ['edo', 'kyoto', 'kyushu']).done;
        const exp = hasAllProvs(s, id, ['seoul', 'manchuria']).count;
        return { done: home && exp >= 1, currentText: `Ana Adalar: ${home ? 'Tamam' : 'Eksik'} · Kıta ${exp}/1` };
      },
    },
  ]),
};

// Generator for the remaining 25 regional/medium states so ALL 38 nations have tailored historical goals!
function buildRegionalMissionsForNation(nationId: string, name: string, capitalProvinceId: string): AchievementDef[] {
  const nProvs = WORLD_NATIONS_1790.find((n) => n.id === nationId);
  const isCoastalFocus = ['por', 'swe', 'den', 'ven', 'oma', 'mor'].includes(nationId);
  const isUnifierFocus = ['bav', 'pap', 'pol'].includes(nationId);

  const regionalTargetMap: Record<string, { title: string; desc: string; targets: string[]; needCount: number }> = {
    por: { title: 'Atlantik Deniz Mirası', desc: 'Portekiz ve Brezilya hatlarını koruyup Afrika\'da 2 sömürge kurun.', targets: ['portugal', 'brazil_rio'], needCount: 2 },
    swe: { title: 'Baltık Aslanı', desc: 'İskandinavya ve Baltık çevresinde en az 3 eyalet birleştirin.', targets: ['stockholm', 'oslo', 'copenhagen', 'helsinki'], needCount: 3 },
    den: { title: 'Kuzey Denizleri Birliği', desc: 'Danimarka-Norveç birliğini koruyup Stockholm veya Kuzey Almanya\'yı kazanın.', targets: ['copenhagen', 'oslo', 'stockholm'], needCount: 3 },
    pol: { title: 'Lehistan-Litvanya Rönesansı', desc: 'Varşova ve Galiçya ile birlikte Doğu Avrupa sınırlarını genişletin.', targets: ['warsaw', 'galicia', 'kiev'], needCount: 2 },
    bav: { title: 'Güney Alman Konfederasyonu', desc: 'Bavyera merkezli olarak Avusturya, Prusya veya Ren yönünde en az 3 eyalete ulaşın.', targets: ['bavaria', 'rhineland', 'austria', 'brandenburg'], needCount: 2 },
    swi: { title: 'Alplerin Tarafsız Kalesi', desc: 'Bern & Alpler eyaletinde Yıldız Kale ve %80 üzeri okuryazarlık sağlayın.', targets: ['switzerland'], needCount: 1 },
    ven: { title: 'Adriyatik Kraliçesi', desc: 'Venedik ile birlikte Lombardiya, Mora veya İstanbul ticaret hattına uzanın.', targets: ['venetia', 'lombardy', 'rumelia'], needCount: 2 },
    pap: { title: 'İtalya Ruhani ve Siyasi Birliği', desc: 'Roma merkezli olarak Napoli veya Lombardiya topraklarını birleştirin.', targets: ['papal', 'naples', 'lombardy'], needCount: 2 },
    per: { title: 'Büyük İran Modernleşmesi', desc: 'Tahran ve Tebriz bütünlüğünü koruyup Kafkasya veya Herat yönünde güçlenin.', targets: ['tehran', 'tabriz', 'kabul', 'iraq'], needCount: 3 },
    afg: { title: 'Horasan ve İndus Geçidi', desc: 'Kabil merkezli olarak Buhara veya Pencap geçitlerini birleştirin.', targets: ['kabul', 'bukhara', 'lahore'], needCount: 2 },
    buk: { title: 'Türkistan İpek Yolu', desc: 'Buhara ve Semerkand\'ı modernize ederek 2 ticaret/sanayi merkezi kurun.', targets: ['bukhara', 'kabul', 'tehran'], needCount: 2 },
    naj: { title: 'Arabistan Yarımadası Birliği', desc: 'Riyad ile birlikte Hicaz, Umman veya Irak hatlarını birleştirin.', targets: ['riyadh', 'muscat', 'iraq', 'syria'], needCount: 2 },
    oma: { title: 'Hint Okyanusu Deniz Devleti', desc: 'Umman donanmasını büyütüp Doğu Afrika kıyılarında sömürge üssü kurun.', targets: ['muscat'], needCount: 1 },
    mar: { title: 'Hindistan Konfederasyon Zaferi', desc: 'Pune merkezli olarak Mysore, Pencap veya Bombay topraklarını birleştirin.', targets: ['pune', 'mysore', 'bombay', 'lahore'], needCount: 3 },
    mys: { title: 'Kaplanın Direnişi', desc: 'Mysore\'da yüksek askeri teknoloji ile Bombay veya Madras limanlarını alın.', targets: ['mysore', 'madras', 'bombay'], needCount: 2 },
    sik: { title: 'Pencap İmparatorluğu', desc: 'Lahor merkezli olarak Kabil veya Hint geçitlerine hâkim olun.', targets: ['lahore', 'kabul', 'pune'], needCount: 2 },
    kor: { title: 'Joseon Aydınlanması', desc: 'Seul\'de okul/üniversite yatırımlarıyla okuryazarlığı %65 üzerine çıkarın.', targets: ['seoul'], needCount: 1 },
    sia: { title: 'Güneydoğu Asya Dengesi', desc: 'Bangkok merkezli olarak Burma veya Vietnam üzerinde üstünlük kurun.', targets: ['bangkok', 'ava', 'hue'], needCount: 2 },
    dai: { title: 'Dai Viet Birliği', desc: 'Hue ile birlikte Bangkok veya Güney Çin sınırında güçlenin.', targets: ['hue', 'bangkok', 'canton'], needCount: 2 },
    bur: { title: 'Konbaung Gücü', desc: 'Ava ile birlikte Bengal veya Siyam geçitlerini ele geçirin.', targets: ['ava', 'bangkok', 'bengal'], needCount: 2 },
    mor: { title: 'Mağrip Deniz Kalesi', desc: 'Marakeş ile Cezayir/Tunus hattında varlık gösterip güçlü filo kurun.', targets: ['marrakesh'], needCount: 1 },
    eth: { title: 'Kızıldeniz ve Boynuz Kalesi', desc: 'Gondar\'ı koruyup Doğu Afrika veya Mısır yönünde güçlenin.', targets: ['gondar', 'egypt'], needCount: 1 },
    waf: { title: 'Sahra Altı Güç Birliği', desc: 'Kano merkezli olarak Batı Afrika ticaret ağını ve ordusunu büyütün.', targets: ['kano'], needCount: 1 },
    saf: { title: 'Güney Afrika Egemenliği', desc: 'Kongo havzasını dış müdahaleden koruyup 2.000A hazine ve modern ordu kurun.', targets: ['kongo'], needCount: 1 },
    wna: { title: 'Kıta Direnişi Konfederasyonu', desc: 'Büyük Ovaları savunup Louisiana\'yı ele geçirin.', targets: ['west_na', 'mississippi'], needCount: 2 },
  };

  const spec = regionalTargetMap[nationId] ?? {
    title: `${name} Bölgesel Yükselişi`,
    desc: 'Başkentinizi koruyup en az 3 eyaletlik bir güç alanı oluşturun.',
    targets: [capitalProvinceId],
    needCount: 1,
  };

  return makeCustom(nationId, [
    {
      suffix: 'sovereignty',
      title: spec.title,
      description: spec.desc,
      getProgress: (s, id) => {
        const res = hasAllProvs(s, id, spec.targets);
        const totalOwned = ownedProvIds(s, id).size;
        const ok = res.count >= spec.needCount && (isUnifierFocus ? totalOwned >= 3 : true);
        return {
          done: ok,
          currentText: `Hedef ${res.count}/${spec.needCount} · Toplam ${totalOwned} Eyalet`,
        };
      },
    },
    {
      suffix: isCoastalFocus ? 'maritime_wealth' : 'modern_state',
      title: isCoastalFocus ? 'Deniz Ticareti ve Sömürge' : 'Modern Devlet Reformu',
      description: isCoastalFocus
        ? 'En az 65 donanma gücü ve 1 tam sömürge veya 3 ticaret antlaşması kurun.'
        : 'Devletinizde %55 üzeri okuryazarlık ve en az 2 fabrika seviyesi inşa edin.',
      getProgress: (s, id) => {
        if (isCoastalFocus) {
          const np = nationNavalPower(s.nations[id]);
          const col = nationColonyCount(s, id);
          const tr = nationTradePartnersCount(s.nations[id]);
          return {
            done: np >= 65 && (col >= 1 || tr >= 3),
            currentText: `Donanma ${np}/65 · Sömürge ${col}/1 · Ticaret ${tr}/3`,
          };
        }
        const lit = nationAvgLiteracy(s, id);
        const fac = nationBuildingCount(s, id, 'factory');
        return {
          done: lit >= 55 && fac >= 2,
          currentText: `Okuryazarlık %${lit}/55 · Fabrika ${fac}/2`,
        };
      },
    },
    {
      suffix: 'diplomatic_respect',
      title: `${nProvs?.shortName ?? name} Prestiji`,
      description: 'Prestijinizi 95 üzerine taşıyın, istikrarı %75 yapın ve en az 1 savunma ittifakı kurun.',
      getProgress: (s, id) => {
        const n = s.nations[id];
        const pr = Math.round(n?.prestige ?? 0);
        const stab = Math.round(n?.stability ?? 0);
        const al = nationAlliesCount(n);
        return {
          done: pr >= 95 && stab >= 75 && al >= 1,
          currentText: `Prestij ${pr}/95 · İstikrar %${stab}/75 · İttifak ${al}/1`,
        };
      },
    },
  ]);
}

export const ALL_NATIONAL_ACHIEVEMENTS: AchievementDef[] = WORLD_NATIONS_1790.flatMap((n) => {
  if (BESPOKE_NATION_MISSIONS[n.id]) return BESPOKE_NATION_MISSIONS[n.id];
  return buildRegionalMissionsForNation(n.id, n.name, n.capitalProvinceId);
});

export const ALL_ACHIEVEMENTS: AchievementDef[] = [
  ...ALL_NATIONAL_ACHIEVEMENTS,
  ...GLOBAL_ACHIEVEMENTS,
];

export function getAchievementsForNation(nationId: string): AchievementDef[] {
  return ALL_ACHIEVEMENTS.filter((a) => !a.nationIds || a.nationIds.includes(nationId));
}

export function evaluateNationAchievements(
  state: WorldState,
  nationId: string
): EvaluatedAchievement[] {
  const nation = state.nations[nationId];
  const unlocked = nation?.unlockedAchievements ?? {};
  return getAchievementsForNation(nationId).map((def) => {
    const res = def.getProgress(state, nationId);
    const unlockedYear = unlocked[def.id] ?? (res.done ? state.year : null);
    return {
      id: def.id,
      scope: def.scope,
      title: def.title,
      description: def.description,
      done: res.done || unlockedYear !== null,
      unlockedYear,
      currentText: res.done ? 'Tamamlandı' : res.currentText,
    };
  });
}

export function checkAndUnlockAchievements(state: WorldState, nationId: string): AchievementDef[] {
  const nation = state.nations[nationId];
  if (!nation) return [];
  if (!nation.unlockedAchievements) nation.unlockedAchievements = {};
  const newlyUnlocked: AchievementDef[] = [];

  for (const def of getAchievementsForNation(nationId)) {
    if (nation.unlockedAchievements[def.id]) continue;
    const res = def.getProgress(state, nationId);
    if (res.done) {
      nation.unlockedAchievements[def.id] = state.year;
      nation.prestige += def.scope === 'national' ? 12 : 8;
      newlyUnlocked.push(def);
      state.chronicle.unshift({
        id: `ach_${def.id}_${state.turn}`,
        year: state.year,
        season: state.season,
        category: 'tarih',
        text: `Başarım Kazanıldı: "${def.title}" (+${def.scope === 'national' ? 12 : 8} Prestij)!`,
      });
    }
  }
  return newlyUnlocked;
}

export function computeNationCenturyScore(state: WorldState, nationId: string): number {
  const n = state.nations[nationId];
  if (!n) return 0;
  const provCount = ownedProvIds(state, nationId).size;
  if (provCount === 0) return 0;
  const popM = nationTotalPopulationK(state, nationId) / 1000;
  const fac = nationBuildingCount(state, nationId, 'factory');
  const rail = nationBuildingCount(state, nationId, 'railway');
  const lit = nationAvgLiteracy(state, nationId);
  const nav = nationNavalPower(n);
  const cols = nationColonyCount(state, nationId);
  const achCount = Object.keys(n.unlockedAchievements ?? {}).length;

  return Math.round(
    n.prestige * 2.2 +
      provCount * 14 +
      popM * 3.5 +
      fac * 18 +
      rail * 10 +
      lit * 1.4 +
      nav * 0.7 +
      nationCombatWarships(n) * 4 +
      cols * 35 +
      achCount * 24
  );
}

export function getNationGlobalRank(
  state: WorldState,
  nationId: string
): { rank: number; score: number; totalNations: number; leaderboard: Array<{ nationId: string; score: number }> } {
  const leaderboard = Object.values(state.nations)
    .map((n) => ({ nationId: n.id, score: computeNationCenturyScore(state, n.id) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  const idx = leaderboard.findIndex((x) => x.nationId === nationId);
  return {
    rank: idx >= 0 ? idx + 1 : leaderboard.length + 1,
    score: idx >= 0 ? leaderboard[idx].score : 0,
    totalNations: leaderboard.length,
    leaderboard,
  };
}

export function buildCenturyFinaleState(state: WorldState): GameOverState {
  const player = state.nations[state.playerNationId];
  const evals = evaluateNationAchievements(state, player.id);
  const rankInfo = getNationGlobalRank(state, player.id);
  const completed = evals
    .filter((e) => e.done)
    .map((e) => ({
      id: e.id,
      title: e.title,
      scope: e.scope,
      year: e.unlockedYear ?? state.year,
    }));
  const missed = evals
    .filter((e) => !e.done)
    .map((e) => ({
      id: e.id,
      title: e.title,
      scope: e.scope,
      progressText: e.currentText,
    }));

  const isTopPower = rankInfo.rank <= 3;
  const isGreatPower = rankInfo.rank <= 8;
  const honorTitle =
    rankInfo.rank === 1
      ? 'Yüzyılın Mutlak Hegemonu'
      : isTopPower
        ? 'Birinci Sınıf Büyük Güç'
        : isGreatPower
          ? 'Büyük Güç Konseyi Üyesi'
          : completed.length >= 6
            ? 'Reformcu Bölge Gücü'
            : 'Yüzyıl Tanığı';

  return {
    category: 'yuzyil',
    isVictory: isGreatPower || completed.length >= 4,
    rank: rankInfo.rank,
    score: rankInfo.score,
    honorTitle,
    title: isTopPower ? '1900 Yüzyıl Zaferi' : '1900 Yüzyıl Sonu Karnesi',
    reason: `${player.name}, 1790–1900 mücadelesini ${rankInfo.totalNations} devlet arasında #${rankInfo.rank} sırada (${rankInfo.score} Puan) ve "${honorTitle}" unvanıyla tamamladı.`,
    year: state.year,
    season: state.season,
    completedAchievements: completed,
    missedAchievements: missed,
  };
}
