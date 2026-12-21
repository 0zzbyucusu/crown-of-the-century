// Araştırma ve kültürel fikir seçimi: önkoşul, kültür alanı ve yıl kuralları; yapay zekâ tercihi
import { CULTURAL_IDEAS } from './data/cultureData';
import { getNationSphere } from './data/cultureSpheres';
import { TECH_ITEMS } from './data/referenceData';
import { CulturalIdeaDef, Nation, TechItem, WorldState } from './types';

// Her benimsenen fikir bir sonrakini %5 pahalılaştırır (toplum değişimi zamanla zorlaşır)
export function getIdeaCost(idea: CulturalIdeaDef, n: Nation): number {
  return Math.round(idea.cost * (1 + 0.05 * (n.unlockedIdeas?.length ?? 0)));
}

export function canResearchTech(n: Nation, tech: TechItem): { ok: boolean; reason?: string } {
  if (n.unlockedTechs.includes(tech.id)) return { ok: false, reason: 'Zaten araştırıldı.' };
  if (tech.spheres && !tech.spheres.includes(getNationSphere(n.id))) {
    return { ok: false, reason: 'Bu teknoloji sizin kültür alanınıza özgü değil.' };
  }
  const missing = tech.prereqs.filter((p) => !n.unlockedTechs.includes(p));
  if (missing.length > 0) {
    const names = missing.map((m) => TECH_ITEMS.find((t) => t.id === m)?.name ?? m).join(', ');
    return { ok: false, reason: `Önce gerekli: ${names}` };
  }
  return { ok: true };
}

export function canAdoptIdea(state: WorldState, n: Nation, idea: CulturalIdeaDef): { ok: boolean; reason?: string } {
  const have = n.unlockedIdeas ?? [];
  if (have.includes(idea.id)) return { ok: false, reason: 'Zaten benimsendi.' };
  if (idea.spheres && !idea.spheres.includes(getNationSphere(n.id))) {
    return { ok: false, reason: 'Bu fikir sizin kültür alanınıza özgü değil.' };
  }
  if (idea.earliestYear && state.year < idea.earliestYear) {
    return { ok: false, reason: `${idea.earliestYear} yılından önce benimsenemez.` };
  }
  const missing = idea.prereqs.filter((p) => !have.includes(p));
  if (missing.length > 0) {
    const names = missing.map((m) => CULTURAL_IDEAS.find((i) => i.id === m)?.defaultName ?? m).join(', ');
    return { ok: false, reason: `Önce gerekli: ${names}` };
  }
  return { ok: true };
}

// Kişiliğe göre dal ağırlıkları
function categoryWeight(n: Nation, cat: TechItem['category']): number {
  const p = n.personality ?? { aggression: 50, reform: 50, mercantile: 50 };
  if (cat === 'askeri') return 0.8 + p.aggression / 100;
  if (cat === 'sanayi') return 0.8 + p.mercantile / 100;
  if (cat === 'toplum') return 0.7 + p.reform / 100;
  return 1.1; // tarım ve sağlık: herkes için temel
}

// Bir sonraki teknoloji: yılı yaklaşmış olanlar öne çıkar, erken araştırma cezası kaçınılır.
// Oyuncu için kişilik ağırlığı yoktur (en yakın yıl); yapay zekâ kişiliğine göre seçer.
export function pickNextTech(state: WorldState, n: Nation): string | null {
  const isPlayer = n.id === state.playerNationId;
  const avail = TECH_ITEMS.filter((t) => canResearchTech(n, t).ok);
  if (avail.length === 0) return null;
  let best: TechItem | null = null;
  let bestScore = -Infinity;
  for (const t of avail) {
    const ahead = Math.max(0, (t.year ?? 1790) - state.year);
    const behind = Math.max(0, state.year - (t.year ?? 1790));
    let score = -ahead * 3 + Math.min(20, behind) * 0.5;
    if (!isPlayer) score = score * 1 + categoryWeight(n, t.category) * 10 + Math.random() * 6;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best?.id ?? null;
}

export function pickNextIdea(state: WorldState, n: Nation): string | null {
  const avail = CULTURAL_IDEAS.filter((i) => canAdoptIdea(state, n, i).ok);
  if (avail.length === 0) return null;
  const isPlayer = n.id === state.playerNationId;
  const p = n.personality ?? { aggression: 50, reform: 50, mercantile: 50 };
  let best: CulturalIdeaDef | null = null;
  let bestScore = -Infinity;
  for (const i of avail) {
    let score = -i.tier * 4 + (i.spheres ? 6 : 0); // kendi kültürüne özgü fikirler öncelikli
    if (!isPlayer) {
      if (i.category === 'anayasal') score += (p.reform - 50) / 8;
      if (i.category === 'doktrin') score += (p.aggression - 50) / 8;
      if (i.category === 'iktisat') score += (p.mercantile - 50) / 8;
      if (i.category === 'din') score += (50 - p.reform) / 10;
      score += Math.random() * 4;
    }
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best?.id ?? null;
}
