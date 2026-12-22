import { getAllianceCount } from './alliances';
import { getIntegration } from './annexation';
import { tierUpConditions } from './data/nationalPaths';
import { getAvailableEquipmentTier, getEquipmentTier } from './equipment';
import { describeConditions, grossRevenue, industryLevels } from './events';
import { getNationAvgLiteracy, getNationProvinces } from './simulation';
import { ActiveObjective, LayerId, Nation, ObjectiveState, WorldState } from './types';

// Sayıya yönelme eki: 20'ye, 30'a, 75'e, 90'a
export function dat(v: number): string {
  const n = Math.abs(Math.round(v));
  const units = ["'a", "'e", "'ye", "'e", "'e", "'e", "'ya", "'ye", "'e", "'a"];
  const tens = ["'e", "'a", "'ye", "'a", "'a", "'ye", "'a", "'e", "'e", "'a"];
  if (n === 0) return `${v}'a`;
  if (n % 10 !== 0) return `${v}${units[n % 10]}`;
  if (n % 100 !== 0) return `${v}${tens[(n / 10) % 10]}`;
  return `${v}'e`;
}

// Hedefler (v0.22.6): oyuncuya ülkesinin durumuna göre 3 kısa/orta vadeli hedef verir.
// Hedef tamamlanınca ödül gelir ve yerine yenisi açılır; süresi dolarsa ceza yoktur, yalnız yenilenir.
// Seçim rastgele değildir: ülkenin o anki durumuna en uygun hedefler seçilir (kayıt-yükleme tutarlılığı için).

interface Template {
  id: string;
  layer: LayerId;
  years: number;
  reward: { prestige?: number; stability?: number; legitimacy?: number; gold?: number }; // gold: mevsimlik gelirin katı
  // Uygunluk puanı (0 = uygun değil); yüksek olan önce seçilir
  score: (s: WorldState, n: Nation) => number;
  make: (s: WorldState, n: Nation) => { base: number; target: number; param?: string };
  value: (s: WorldState, n: Nation, o: ActiveObjective) => number;
  title: (s: WorldState, o: ActiveObjective) => string;
  hint: string;
  unit?: (v: number) => string;
  needsStreak?: boolean; // değer >= hedef olan art arda mevsim sayısı (hedef = mevsim)
}

const pct = (v: number) => `%${Math.round(v)}`;
const num = (v: number) => `${Math.round(v)}`;

const TEMPLATES: Template[] = [
  {
    id: 'balance_budget',
    layer: 'economy',
    years: 4,
    reward: { stability: 4, prestige: 3 },
    score: (s, n) => ((n.lastBudget?.net ?? 0) < 0 ? 80 : 0),
    make: () => ({ base: 0, target: 4 }),
    value: (s, n) => ((n.lastBudget?.net ?? 0) >= 0 ? 1 : 0),
    needsStreak: true,
    title: () => 'Bütçeyi dengele: 4 mevsim art arda fazla ver',
    hint: 'Vergileri biraz artır, gereksiz alayları terhis et, ordu ya da bürokrasi bütçesini kıs.',
    unit: (v) => `${Math.round(v)}/4 mevsim`,
  },
  {
    id: 'reduce_debt',
    layer: 'economy',
    years: 8,
    reward: { prestige: 5, legitimacy: 3 },
    score: (s, n) => {
      const g = grossRevenue(n);
      return g > 0 && n.debt > g * 3 && (n.lastBudget?.net ?? 0) >= 0 ? 55 : 0;
    },
    make: (s, n) => ({ base: Math.round(n.debt), target: Math.round(n.debt * 0.5) }),
    value: (s, n) => n.debt,
    title: (s, o) => `Borcu yarıya indir (${num(o.target)} altına)`,
    hint: 'Barış döneminde bütçe fazlası ver; ekonomi ekranından borç ödeyebilirsin.',
    unit: num,
  },
  {
    id: 'treasury_reserve',
    layer: 'economy',
    years: 5,
    reward: { stability: 3 },
    score: (s, n) => {
      const g = grossRevenue(n);
      return g > 0 && n.treasury < g * 2 && (n.lastBudget?.net ?? 0) >= 0 ? 45 : 0;
    },
    make: (s, n) => ({ base: Math.round(n.treasury), target: Math.round(grossRevenue(n) * 4) }),
    value: (s, n) => n.treasury,
    title: (s, o) => `Hazinede ${num(o.target)} altın biriktir`,
    hint: 'Savaşa ya da kıtlığa karşı yedek akçe. Gelir dört mevsimlik birikince devlet rahatlar.',
    unit: num,
  },
  {
    id: 'industry',
    layer: 'economy',
    years: 6,
    reward: { prestige: 6, gold: 1 },
    score: (s, n) => (n.treasury > grossRevenue(n) * 2 ? 50 : 25),
    make: (s, n) => {
      const b = industryLevels(s, n.id);
      return { base: b, target: b + Math.max(3, Math.round(b * 0.25)) };
    },
    value: (s, n) => industryLevels(s, n.id),
    title: (s, o) => `Sanayiyi büyüt: ${o.target - o.base} seviye maden, atölye ya da fabrika ekle`,
    hint: 'Eyaletlere dokunup maden, atölye ya da fabrika kur. Kömür ve demir olan eyaletler daha verimlidir.',
    unit: (v) => `${Math.round(v)} seviye`,
  },
  {
    id: 'literacy',
    layer: 'economy',
    years: 8,
    reward: { prestige: 4, stability: 2 },
    score: (s, n) => ((n.devTier ?? 1) > 1 ? 60 : 30),
    make: (s, n) => {
      const b = getNationAvgLiteracy(s, n.id);
      return { base: Math.round(b), target: Math.min(95, Math.round(b) + ((n.devTier ?? 1) > 2 ? 3 : 5)) };
    },
    value: (s, n) => getNationAvgLiteracy(s, n.id),
    title: (s, o) => `Okuryazarlığı %${dat(o.target)} çıkar`,
    hint: 'Eğitim bütçesini artır, okul ve üniversite kur. Okuryazarlık araştırmayı hızlandırır, düzey atlamak için gerekir.',
    unit: pct,
  },
  {
    id: 'research',
    layer: 'tech',
    years: 5,
    reward: { prestige: 4 },
    score: () => 40,
    make: (s, n) => ({ base: n.unlockedTechs.length, target: n.unlockedTechs.length + 4 }),
    value: (s, n) => n.unlockedTechs.length,
    title: () => '4 yeni teknoloji araştır',
    hint: 'Teknoloji ekranından araştırma seç. Eğitim bütçesi ve okuryazarlık araştırmayı hızlandırır.',
    unit: (v) => `${Math.round(v)} teknoloji`,
  },
  {
    id: 'ideas',
    layer: 'tech',
    years: 6,
    reward: { prestige: 3, legitimacy: 3 },
    score: () => 28,
    make: (s, n) => ({ base: (n.unlockedIdeas ?? []).length, target: (n.unlockedIdeas ?? []).length + 2 }),
    value: (s, n) => (n.unlockedIdeas ?? []).length,
    title: () => '2 kültürel fikir benimse',
    hint: 'Teknoloji ekranındaki fikir ağacından bir fikir seç; kültür puanıyla ilerler.',
    unit: (v) => `${Math.round(v)} fikir`,
  },
  {
    id: 'stability',
    layer: 'politics',
    years: 4,
    reward: { legitimacy: 4, prestige: 2 },
    score: (s, n) => (n.stability < 50 ? 75 : 0),
    make: (s, n) => ({ base: Math.round(n.stability), target: Math.min(70, Math.round(n.stability) + 20) }),
    value: (s, n) => n.stability,
    title: (s, o) => `İstikrarı %${dat(o.target)} çıkar`,
    hint: 'Ağır vergileri hafiflet, savaşları bitir, hiziplerin taleplerine kulak ver.',
    unit: pct,
  },
  {
    id: 'calm_unrest',
    layer: 'map',
    years: 4,
    reward: { stability: 4 },
    score: (s, n) => (getNationProvinces(s, n.id).some((p) => p.unrest >= 55) ? 70 : 0),
    make: (s, n) => {
      const p = getNationProvinces(s, n.id).sort((a, b) => b.unrest - a.unrest)[0];
      return { base: Math.round(p.unrest), target: 35, param: p.id };
    },
    value: (s, n, o) => {
      const p = s.provinces[o.param ?? ''];
      return p && p.ownerId === n.id ? p.unrest : 100;
    },
    title: (s, o) => `${s.provinces[o.param ?? '']?.name ?? 'Eyalet'}: huzursuzluğu %35'in altına indir`,
    hint: 'Ek garnizon koy, bütünleşmeyi hızlandır, o kültürü kabul etmeyi düşün; vergiler de etkiler.',
    unit: pct,
  },
  {
    id: 'integrate',
    layer: 'map',
    years: 6,
    reward: { prestige: 4, stability: 2 },
    score: (s, n) => (getNationProvinces(s, n.id).some((p) => getIntegration(p) < 70) ? 65 : 0),
    make: (s, n) => {
      const p = getNationProvinces(s, n.id)
        .filter((x) => getIntegration(x) < 70)
        .sort((a, b) => getIntegration(b) - getIntegration(a))[0];
      return { base: Math.round(getIntegration(p)), target: 90, param: p.id };
    },
    value: (s, n, o) => {
      const p = s.provinces[o.param ?? ''];
      return p && p.ownerId === n.id ? getIntegration(p) : 0;
    },
    title: (s, o) => `${s.provinces[o.param ?? '']?.name ?? 'Eyalet'}: bütünleşmeyi %90'a çıkar`,
    hint: 'Eyalete dokunup "bütünleşmeyi hızlandır" eylemini kullan (1 emir). Huzur ve garnizon da hızlandırır.',
    unit: pct,
  },
  {
    id: 'alliance',
    layer: 'diplomacy',
    years: 5,
    reward: { prestige: 4 },
    score: (s, n) => (getAllianceCount(n) === 0 ? 50 : 0),
    make: () => ({ base: 0, target: 1 }),
    value: (s, n) => getAllianceCount(n),
    title: () => 'Bir müttefik edin',
    hint: 'Diplomasi ekranında ilişkisi iyi bir ülkeyle ittifak kur. Önce ilişkiyi iyileştirmek gerekebilir.',
    unit: (v) => `${Math.round(v)} müttefik`,
  },
  {
    id: 'friendship',
    layer: 'diplomacy',
    years: 5,
    reward: { prestige: 3 },
    score: (s, n) => (bestFriendCandidate(s, n) ? 35 : 0),
    make: (s, n) => {
      const id = bestFriendCandidate(s, n)!;
      return { base: Math.round(n.relations[id]?.score ?? 0), target: 60, param: id };
    },
    value: (s, n, o) => n.relations[o.param ?? '']?.score ?? 0,
    title: (s, o) => `${s.nations[o.param ?? '']?.shortName ?? 'Bir büyük güç'} ile ilişkiyi 60'a çıkar`,
    hint: 'Diplomasi ekranında ilişki geliştir, ticaret anlaşması yap. İyi ilişki ittifakın ve barışın kapısıdır.',
    unit: num,
  },
  {
    id: 'prestige',
    layer: 'politics',
    years: 8,
    reward: { legitimacy: 4, gold: 1 },
    score: () => 20,
    make: (s, n) => ({ base: Math.round(n.prestige), target: Math.round(n.prestige) + 15 }),
    value: (s, n) => n.prestige,
    title: (s, o) => `Prestiji ${dat(o.target)} çıkar`,
    hint: 'Zaferler, teknolojiler, ulusal yol kararları ve tamamlanan hedefler prestij getirir.',
    unit: num,
  },
  {
    id: 'equipment',
    layer: 'military',
    years: 6,
    reward: { prestige: 4 },
    score: (s, n) => (getAvailableEquipmentTier(n) > getEquipmentTier(n) ? 55 : getEquipmentTier(n) < 4 ? 15 : 0),
    make: (s, n) => ({ base: getEquipmentTier(n), target: getEquipmentTier(n) + 1 }),
    value: (s, n) => getEquipmentTier(n),
    title: (s, o) => `Ordunu ${o.target}. teçhizat kuşağına geçir`,
    hint: 'Silah teknolojilerini araştır, sonra Ordu ekranından teçhizat yenilemesini başlat (2 mevsim).',
    unit: (v) => `${Math.round(v)}. kuşak`,
  },
  {
    id: 'tier_ready',
    layer: 'politics',
    years: 10,
    reward: { prestige: 6 },
    score: (s, n) => ((n.devTier ?? 1) > 1 && !n.reform ? 58 : 0),
    make: (s, n) => {
      const c = describeConditions(s, n, tierUpConditions((n.devTier ?? 1) - 1));
      return { base: c.filter((x) => x.ok).length, target: c.length };
    },
    value: (s, n, o) => {
      if ((n.devTier ?? 1) < (o.param ? Number(o.param) : 99) || n.reform) return o.target;
      return describeConditions(s, n, tierUpConditions((n.devTier ?? 1) - 1)).filter((x) => x.ok).length;
    },
    title: () => 'Düzey atlama koşullarının hepsini sağla',
    hint: 'Siyaset ekranındaki ulusal yol panelinde eksik koşullar yazar: okuryazarlık, bürokrasi, teknoloji, istikrar, sanayi.',
    unit: (v) => `${Math.round(v)} koşul`,
  },
];

const TEMPLATE_BY_ID: Record<string, Template> = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

// Yakındaki güçlü bir devlet: prestij yüksek, başkenti yakın, ilişkisi orta
function bestFriendCandidate(s: WorldState, n: Nation): string | null {
  const myCap = s.provinces[n.capitalProvinceId];
  let best: { id: string; score: number } | null = null;
  for (const o of Object.values(s.nations)) {
    if (o.id === n.id || o.prestige < 45) continue;
    const rel = n.relations[o.id];
    if (!rel || rel.alliance || rel.score >= 45 || rel.score < -20) continue;
    const cap = s.provinces[o.capitalProvinceId];
    const dist = myCap && cap ? Math.hypot(myCap.cx - cap.cx, myCap.cy - cap.cy) : 999;
    if (dist > 260) continue;
    const sc = o.prestige - dist * 0.5;
    if (!best || sc > best.score) best = { id: o.id, score: sc };
  }
  return best?.id ?? null;
}

const ACTIVE_COUNT = 3;

function lowerIsBetter(id: string): boolean {
  return id === 'reduce_debt' || id === 'calm_unrest';
}

export function objectiveProgress(state: WorldState, o: ActiveObjective): { value: number; pct: number; done: boolean } {
  const t = TEMPLATE_BY_ID[o.id];
  const n = state.nations[state.playerNationId];
  if (!t || !n) return { value: 0, pct: 0, done: false };
  if (t.needsStreak) {
    const v = o.streak ?? 0;
    return { value: v, pct: Math.min(100, (v / o.target) * 100), done: v >= o.target };
  }
  const v = t.value(state, n, o);
  if (lowerIsBetter(o.id)) {
    const span = Math.max(1, o.base - o.target);
    return { value: v, pct: Math.max(0, Math.min(100, ((o.base - v) / span) * 100)), done: v <= o.target };
  }
  const span = Math.max(1e-6, o.target - o.base);
  return { value: v, pct: Math.max(0, Math.min(100, ((v - o.base) / span) * 100)), done: v >= o.target };
}

export interface ObjectiveView {
  id: string;
  title: string;
  hint: string;
  layer: LayerId;
  provinceId?: string;
  progressText: string;
  pct: number;
  yearsLeft: number;
  rewardText: string;
}

export function rewardText(t: Template, n: Nation): string {
  const r = t.reward;
  const parts: string[] = [];
  if (r.prestige) parts.push(`+${r.prestige} prestij`);
  if (r.stability) parts.push(`+${r.stability} istikrar`);
  if (r.legitimacy) parts.push(`+${r.legitimacy} meşruiyet`);
  if (r.gold) parts.push(`+${Math.round(grossRevenue(n) * r.gold)} altın`);
  return parts.join(' · ');
}

export function getObjectiveViews(state: WorldState): ObjectiveView[] {
  const n = state.nations[state.playerNationId];
  const os = state.objectives;
  if (!n || !os) return [];
  return os.active
    .map((o): ObjectiveView | null => {
      const t = TEMPLATE_BY_ID[o.id];
      if (!t) return null;
      const p = objectiveProgress(state, o);
      const unit = t.unit ?? num;
      return {
        id: o.id,
        title: t.title(state, o),
        hint: t.hint,
        layer: t.layer,
        provinceId: o.param && state.provinces[o.param] ? o.param : undefined,
        progressText: t.needsStreak ? unit(p.value) : `${unit(p.value)} / ${unit(o.target)}`,
        pct: p.pct,
        yearsLeft: Math.max(0, Math.ceil((o.deadlineTurn - state.turn) / 4)),
        rewardText: rewardText(t, n),
      };
    })
    .filter((x): x is ObjectiveView => !!x);
}

function pickNew(state: WorldState, n: Nation, os: ObjectiveState): void {
  while (os.active.length < ACTIVE_COUNT) {
    const taken = new Set(os.active.map((a) => a.id));
    const cands = TEMPLATES.filter((t) => !taken.has(t.id) && !((os.cooldown[t.id] ?? 0) > state.turn))
      .map((t) => {
        let sc = 0;
        try {
          sc = t.score(state, n);
        } catch {
          sc = 0;
        }
        return { t, sc };
      })
      .filter((c) => c.sc > 0)
      .sort((a, b) => b.sc - a.sc);
    if (cands.length === 0) return;
    // Aynı alandan iki hedef yerine çeşitlilik: zaten seçili alanlara küçük ceza
    const layers = new Set(os.active.map((a) => TEMPLATE_BY_ID[a.id]?.layer));
    cands.sort((a, b) => b.sc - (layers.has(b.t.layer) ? 15 : 0) - (a.sc - (layers.has(a.t.layer) ? 15 : 0)));
    const t = cands[0].t;
    let made: { base: number; target: number; param?: string };
    try {
      made = t.make(state, n);
    } catch {
      os.cooldown[t.id] = state.turn + 8;
      continue;
    }
    const o: ActiveObjective = { id: t.id, startTurn: state.turn, deadlineTurn: state.turn + t.years * 4, ...made };
    if (t.id === 'tier_ready') o.param = String(n.devTier ?? 1);
    if (t.needsStreak) o.streak = 0;
    // Daha başlarken tamamlanmış hedef verme
    if (objectiveProgress(state, o).done) {
      os.cooldown[t.id] = state.turn + 8;
      continue;
    }
    os.active.push(o);
  }
}

export function ensureObjectives(state: WorldState): void {
  const n = state.nations[state.playerNationId];
  if (!n) return;
  if (!state.objectives) state.objectives = { active: [], completed: [], cooldown: {} };
  pickNew(state, n, state.objectives);
}

// Mevsim sonunda: ilerleme, tamamlanma ödülü, süre dolumu, yeni hedef
export function tickObjectives(state: WorldState): void {
  const n = state.nations[state.playerNationId];
  if (!n) return;
  ensureObjectives(state);
  const os = state.objectives!;
  const keep: ActiveObjective[] = [];
  for (const o of os.active) {
    const t = TEMPLATE_BY_ID[o.id];
    if (!t) continue;
    if (t.needsStreak) o.streak = t.value(state, n, o) >= 1 ? (o.streak ?? 0) + 1 : 0;
    const p = objectiveProgress(state, o);
    if (p.done) {
      const r = t.reward;
      if (r.prestige) n.prestige += r.prestige;
      if (r.stability) n.stability = Math.min(100, n.stability + r.stability);
      if (r.legitimacy) n.legitimacy = Math.min(100, n.legitimacy + r.legitimacy);
      if (r.gold) n.treasury += Math.round(grossRevenue(n) * r.gold);
      const title = t.title(state, o);
      os.completed.unshift({ id: o.id, year: state.year, title });
      if (os.completed.length > 30) os.completed.length = 30;
      os.cooldown[o.id] = state.turn + 12;
      state.chronicle.unshift({
        id: `goal_done_${o.id}_${state.turn}`,
        year: state.year,
        season: state.season,
        category: 'politika',
        text: `Hedef tamamlandı: ${title} (${rewardText(t, n)}).`,
      });
      continue;
    }
    if (state.turn >= o.deadlineTurn) {
      os.cooldown[o.id] = state.turn + 8;
      state.chronicle.unshift({
        id: `goal_exp_${o.id}_${state.turn}`,
        year: state.year,
        season: state.season,
        category: 'politika',
        text: `Hedefin süresi doldu: ${t.title(state, o)}. Yerine yeni bir hedef verildi.`,
      });
      continue;
    }
    keep.push(o);
  }
  os.active = keep;
  for (const [k, v] of Object.entries(os.cooldown)) if (v <= state.turn) delete os.cooldown[k];
  pickNew(state, n, os);
}
