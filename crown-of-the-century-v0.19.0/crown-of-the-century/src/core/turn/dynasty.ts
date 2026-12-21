import { pickRandomName } from '../data/politicsData';
import { clamp, getLivingDynastyHeirs, isAtWar } from '../simulation';
import { Character, Nation, WorldState } from '../types';

// Evlenebilir hanedan üyesi: yaşıyor, sürgünde değil, bekar, 18-45 yaş
export function isMarriageableDynast(c: Character): boolean {
  return c.alive && !c.exiled && !!c.isDynasty && !c.married && c.age >= 18 && c.age <= 45;
}

function hasLivingDynasty(state: WorldState, n: Nation): boolean {
  return (
    n.id in state.nations &&
    n.government !== 'republic' &&
    n.characters.some((c) => c.alive && c.role === 'ruler') &&
    Object.values(state.provinces).some((p) => p.ownerId === n.id)
  );
}

// Evlilik ortağı olabilecek hanedanlar: monarşi, savaşta değil, ilişki 0 veya üstü
function pickPartnerHouse(state: WorldState, n: Nation): Nation | null {
  const candidates = Object.values(state.nations).filter(
    (o) =>
      o.id !== n.id &&
      hasLivingDynasty(state, o) &&
      !isAtWar(state, n.id, o.id) &&
      (n.relations[o.id]?.score ?? 0) >= 0
  );
  if (candidates.length === 0) return null;
  // İlişkisi iyi olanlar daha olası
  const weights = candidates.map((o) => 1 + Math.max(0, n.relations[o.id]?.score ?? 0) / 20);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

// İki hanedan arasında evlilik bağı: ilişki iki yönde de artar
export function applyRoyalMarriageTies(state: WorldState, a: Nation, b: Nation, bonus: number): void {
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    if (!x.relations[y.id]) x.relations[y.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
    x.relations[y.id].score = clamp(x.relations[y.id].score + bonus, -100, 100);
  }
}

export function marryDynast(state: WorldState, n: Nation, ch: Character, partner: Nation | null): void {
  ch.married = true;
  ch.spouseName = pickRandomName(partner?.id ?? n.id, 'spouse');
  ch.spouseNationId = partner?.id ?? null;
}

// Yılda bir: yapay zekâ hanedan evlilikleri, oyuncuya evlilik teklifleri, reşit olma ve yaşlanma uyarıları
export function tickDynastyAnnual(state: WorldState): void {
  if (!Array.isArray(state.incomingProposals)) state.incomingProposals = [];
  const playerId = state.playerNationId;

  for (const n of Object.values(state.nations)) {
    if (n.government === 'republic') continue;
    const isPlayer = n.id === playerId;

    for (const ch of n.characters) {
      if (!isMarriageableDynast(ch)) continue;

      if (!isPlayer) {
        // Yapay zekâ: yetişkin bekar hanedan üyeleri zamanla evlenir
        if (Math.random() < 0.35) {
          const partner = pickPartnerHouse(state, n);
          marryDynast(state, n, ch, partner);
          if (partner) applyRoyalMarriageTies(state, n, partner, 10);
          if (partner?.id === playerId) {
            state.chronicle.unshift({
              id: `ai_royal_${ch.id}_${state.year}`,
              year: state.year,
              season: state.season,
              category: 'diplomasi',
              text: `${n.shortName} hanedanından ${ch.name}, sarayınızdan ${ch.spouseName} ile evlendi (ilişki +10).`,
            });
          }
        }
        continue;
      }

      // Oyuncu: reşit olan hanedan üyesi için bir kez bildirim
      if (ch.age === 18) {
        state.chronicle.unshift({
          id: `of_age_${ch.id}`,
          year: state.year,
          season: state.season,
          category: 'politika',
          text: `${ch.name} reşit oldu ve evlendirilebilir. Evli hanedan üyeleri veliaht doğurabilir.`,
        });
      }

      // Oyuncu: başka bir hanedandan evlilik teklifi gelebilir
      const alreadyOffered = state.incomingProposals.some((p) => p.type === 'royal_marriage' && p.characterId === ch.id);
      if (!alreadyOffered && Math.random() < 0.3) {
        const partner = pickPartnerHouse(state, n);
        if (partner) {
          const rel = n.relations[partner.id]?.score ?? 0;
          state.incomingProposals.push({
            id: `prop_rm_${partner.id}_${ch.id}_${state.turn}`,
            fromNationId: partner.id,
            type: 'royal_marriage',
            characterId: ch.id,
            title: `${partner.shortName} Hanedan Evliliği Teklifi`,
            description: `${partner.name} sarayı, hanedanınızdan ${ch.name} (${ch.age}) için bir evlilik öneriyor. Evlilik veliaht doğma şansı açar ve iki saray arasında bağ kurar.`,
            reasonSummary: `Kabul: ilişki +15 · prestij +5 · meşruiyet +4 · Ret: ilişki -5 (şu an ${rel >= 0 ? '+' : ''}${rel})`,
            year: state.year,
            season: state.season,
            expiresTurn: state.turn + 4,
          });
        }
      }
    }

    if (isPlayer) warnAgingRuler(state, n);
  }
}

// Yaşlılık uyarısı her 5 yılda bir: veliaht yoksa 45 yaşından, varsa 60 yaşından itibaren
function warnAgingRuler(state: WorldState, n: Nation): void {
  const ruler = n.characters.find((c) => c.alive && c.role === 'ruler');
  if (!ruler) return;
  const heirs = getLivingDynastyHeirs(n);
  const threshold = heirs.length === 0 ? 45 : 60;
  if (ruler.age < threshold) return;
  const step = Math.floor(ruler.age / 5) * 5;
  if ((ruler.ageWarnedAt ?? 0) >= step) return;
  ruler.ageWarnedAt = step;

  const adultHeirs = heirs.filter((h) => h.age >= 18);
  let text: string;
  if (heirs.length === 0) {
    const rulerCanHaveChild = ruler.age <= 48;
    const advice = !ruler.married && rulerCanHaveChild
      ? 'Hükümdarı evlendirin; evli hükümdarın 48 yaşına kadar veliaht doğma şansı vardır.'
      : rulerCanHaveChild
        ? `Hükümdar evli; 48 yaşına kadar veliaht doğma şansı sürüyor (${48 - ruler.age} yıl kaldı).`
        : 'Hükümdarın artık çocuğu olamaz ve başka hanedan üyesi yok.';
    text = `Veraset tehlikesi: ${ruler.name} ${ruler.age} yaşında ve yaşayan veliaht yok. Hükümdar vefat ederse ana kol söner ve veraset krizi çıkar: tahta yan koldan biri geçer, meşruiyet ve istikrar ağır sarsılır. ${advice}`;
  } else if (adultHeirs.length === 0) {
    text = `Hükümdar yaşlanıyor: ${ruler.name} ${ruler.age} yaşında; veliahtlar henüz reşit değil.`;
  } else {
    text = `Hükümdar yaşlanıyor: ${ruler.name} ${ruler.age} yaşında. Taht ${adultHeirs[0].name} tarafından devralınacak.`;
  }
  state.chronicle.unshift({
    id: `age_warn_${ruler.id}_${step}`,
    year: state.year,
    season: state.season,
    category: 'politika',
    text,
  });
}
