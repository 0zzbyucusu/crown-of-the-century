import { PROVINCE_REGION_TIER_1790 } from './data/history1790';
import { NATIONAL_PATH_CARDS } from './data/nationalPaths';
import { ALL_DECISION_CARDS, clamp, getAllWarsForNation, getNationAvgLiteracy, getNationProvinces } from './simulation';
import { addTrait, removeTrait } from './traits';
import { DecisionCard, EventConditions, Nation, WorldState } from './types';
import { applyDecisionChoiceFor } from './simulation';
import { getTierLabel } from './development';

// Tarihsel olay motoru (v0.22).
// - Kartlar yıl penceresine ve koşullara bakar; "yearTarget" olan kartlar esnek zamanlıdır: hedef yıldan önce
//   küçük, sonra artan bir olasılıkla gelir; koşullar uymazsa kayar, pencere kapanınca hiç gelmez.
// - Oyuncuya kart açılır; yapay zekâ ülkeleri ulusal ve genel yol kartlarını kişiliklerine göre kendisi seçer.
// - Düzey atlama reformu birkaç mevsim sürer; istikrar çökerse başarısız olur.

export function getAllEventCards(): DecisionCard[] {
  return [...ALL_DECISION_CARDS, ...NATIONAL_PATH_CARDS];
}

export function industryLevels(state: WorldState, nationId: string): number {
  return getNationProvinces(state, nationId).reduce(
    (s, p) => s + p.buildings.filter((b) => b.id === 'mine' || b.id === 'workshop' || b.id === 'factory' || b.id === 'steel_mill').reduce((a, b) => a + b.level, 0),
    0
  );
}

// Koşulların her biri: [sağlandı mı, açıklama]
export function describeConditions(state: WorldState, n: Nation, c: EventConditions | undefined): Array<{ ok: boolean; text: string; progress?: number }> {
  if (!c) return [];
  const out: Array<{ ok: boolean; text: string; progress?: number }> = [];
  if (c.minLiteracy !== undefined) {
    const v = getNationAvgLiteracy(state, n.id);
    out.push({ ok: v >= c.minLiteracy, text: `Okuryazarlık %${c.minLiteracy}+ (şu an %${Math.round(v)})`, progress: v / c.minLiteracy });
  }
  if (c.minBureaucracy !== undefined) out.push({ ok: n.bureaucracyEfficiency >= c.minBureaucracy, text: `Bürokrasi %${c.minBureaucracy}+ (şu an %${Math.round(n.bureaucracyEfficiency)})`, progress: n.bureaucracyEfficiency / c.minBureaucracy });
  if (c.minStability !== undefined) out.push({ ok: n.stability >= c.minStability, text: `İstikrar %${c.minStability}+ (şu an %${Math.round(n.stability)})`, progress: n.stability / c.minStability });
  if (c.maxStability !== undefined) out.push({ ok: n.stability <= c.maxStability, text: `İstikrar en çok %${c.maxStability}` });
  if (c.minTechs !== undefined) out.push({ ok: n.unlockedTechs.length >= c.minTechs, text: `${c.minTechs}+ teknoloji (şu an ${n.unlockedTechs.length})`, progress: n.unlockedTechs.length / c.minTechs });
  if (c.techs?.length) for (const t of c.techs) out.push({ ok: n.unlockedTechs.includes(t), text: `Teknoloji: ${t}` });
  if (c.government?.length) out.push({ ok: c.government.includes(n.government), text: 'Uygun yönetim biçimi' });
  if (c.atWar !== undefined) {
    const war = getAllWarsForNation(state, n.id).length > 0;
    out.push({ ok: war === c.atWar, text: c.atWar ? 'Savaşta olmak' : 'Barışta olmak' });
  }
  if (c.minIndustry !== undefined) {
    const v = industryLevels(state, n.id);
    out.push({ ok: v >= c.minIndustry, text: `Sanayi ${c.minIndustry}+ seviye (şu an ${v})`, progress: v / c.minIndustry });
  }
  if (c.hasTrait) out.push({ ok: (n.traits ?? []).includes(c.hasTrait), text: 'Gerekli ulusal özellik' });
  if (c.notTrait) out.push({ ok: !(n.traits ?? []).includes(c.notTrait), text: 'Engelleyen özellik yok' });
  if (c.minPrestige !== undefined) out.push({ ok: n.prestige >= c.minPrestige, text: `Prestij ${c.minPrestige}+` });
  return out;
}

function conditionsMet(state: WorldState, n: Nation, c: EventConditions | undefined): boolean {
  return describeConditions(state, n, c).every((x) => x.ok);
}

// Kart bu ülke için mi? Ülkeye özgü, düzeye özgü (genel yol) ya da küresel (yalnız oyuncu)
export function cardMatchesNation(card: DecisionCard, n: Nation, isPlayer: boolean): boolean {
  if (card.nationId) return card.nationId === n.id;
  if (card.nationIds) return card.nationIds.includes(n.id);
  if (card.forTiers) {
    if (card.excludeNations?.includes(n.id)) return false;
    return card.forTiers.includes(n.devTier ?? 1);
  }
  return isPlayer;
}

export function isCardEligible(state: WorldState, n: Nation, card: DecisionCard, isPlayer: boolean): boolean {
  if (!cardMatchesNation(card, n, isPlayer)) return false;
  if (state.year < card.yearMin || state.year > card.yearMax) return false;
  const history = n.decisionHistory ?? {};
  if (history[card.id]) return false;
  if (isPlayer && state.triggeredDecisions.includes(card.id)) return false;
  if (card.requiresDecisionId) {
    const prev = history[card.requiresDecisionId];
    if (!prev) return false;
    if (card.requiresChoiceId && prev !== card.requiresChoiceId) return false;
  }
  if (card.tierJump && n.reform) return false; // aynı anda tek reform
  const cd = n.eventCooldowns?.[card.id];
  if (cd !== undefined && state.turn < cd) return false;
  return conditionsMet(state, n, card.conditions);
}

// Esnek zamanlama: hedef yıldan önce mevsimde %5, sonra %35'ten başlayıp her yıl artar
export function cardFireChance(state: WorldState, card: DecisionCard): number {
  if (!card.yearTarget) return 1;
  if (state.year < card.yearTarget) return 0.05;
  return Math.min(0.9, 0.35 + (state.year - card.yearTarget) * 0.1);
}

function aiPickChoice(n: Nation, card: DecisionCard): string {
  const reformBias = 0.5 + (n.personality?.reform ?? 50) / 100; // 0,5–1,5
  const weights = card.choices.map((c) => Math.max(0.05, (c.ai ?? 1) * (c.reform ? reformBias : 1)));
  const total = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < card.choices.length; i++) {
    r -= weights[i];
    if (r <= 0) return card.choices[i].id;
  }
  return card.choices[card.choices.length - 1].id;
}

export function tickHistoricalEvents(state: WorldState): void {
  const cards = getAllEventCards();
  const pid = state.playerNationId;
  // Oyuncu: bekleyen kart yoksa uygun olan ilk kart açılır
  const player = state.nations[pid];
  if (player && !state.pendingDecision) {
    for (const card of cards) {
      if (!isCardEligible(state, player, card, true)) continue;
      if (Math.random() > cardFireChance(state, card)) continue;
      state.pendingDecision = card;
      state.triggeredDecisions.push(card.id);
      break;
    }
  }
  // Yapay zekâ: mevsimde en çok bir ulusal ya da genel yol kartı
  for (const n of Object.values(state.nations)) {
    if (n.id === pid) continue;
    if (getNationProvinces(state, n.id).length === 0) continue;
    for (const card of cards) {
      if (!card.nationId && !card.nationIds && !card.forTiers) continue; // küresel kartlar yalnız oyuncu için
      if (!isCardEligible(state, n, card, false)) continue;
      if (Math.random() > cardFireChance(state, card)) continue;
      applyDecisionChoiceFor(state, n, card, aiPickChoice(n, card));
      break;
    }
  }
}

// Kart seçeneklerinin v0.22 ile gelen ek etkileri
export function grossRevenue(n: Nation): number {
  const b = n.lastBudget;
  if (!b) return 0;
  return Math.max(0, (b.landTax ?? 0) + (b.consumptionTax ?? 0) + (b.incomeTax ?? 0) + (b.tariff ?? 0) + Math.max(0, b.tradeExport ?? 0));
}

// Kart bedelini ülkenin gelirine göre ölçekler: küçük devletler için de aynı ağırlıkta olsun
export function eventCostAmount(n: Nation, seasons: number): number {
  return Math.round(grossRevenue(n) * seasons);
}

export function applyEventExtras(state: WorldState, n: Nation, ap: DecisionCard['choices'][number]['apply']): void {
  if (ap.cost) {
    const amt = eventCostAmount(n, ap.cost);
    if (amt > 0) {
      const paid = Math.min(n.treasury, amt);
      n.treasury -= paid;
      n.debt += amt - paid;
    } else n.treasury += -amt;
  }
  if (ap.literacy) {
    for (const p of getNationProvinces(state, n.id)) for (const pop of p.pops) pop.literacy = clamp(pop.literacy + ap.literacy, 1, 98);
  }
  if (ap.bureaucracy) n.bureaucracyEfficiency = clamp(n.bureaucracyEfficiency + ap.bureaucracy, 5, 100);
  if (ap.manpower) n.manpower = Math.max(0, (n.manpower ?? 0) + ap.manpower);
  if (ap.unrestMinorities) {
    const accepted = n.acceptedCultures ?? [];
    for (const p of getNationProvinces(state, n.id)) {
      const dom = p.cultureMix[0]?.name;
      if (dom && accepted.length > 0 && !accepted.includes(dom)) p.unrest = clamp(p.unrest + ap.unrestMinorities, 0, 100);
    }
  }
  if (ap.addTrait) addTrait(n, ap.addTrait);
  if (ap.removeTrait) removeTrait(n, ap.removeTrait);
  if (ap.relations) {
    for (const [oid, d] of Object.entries(ap.relations)) {
      const o = state.nations[oid];
      if (!o || oid === n.id) continue;
      if (n.relations[oid]) n.relations[oid].score = clamp(n.relations[oid].score + d, -100, 100);
      if (o.relations[n.id]) o.relations[n.id].score = clamp(o.relations[n.id].score + d, -100, 100);
    }
  }
  if (ap.startReform && !n.reform && (n.devTier ?? 1) > ap.startReform.toTier) {
    n.reform = { toTier: ap.startReform.toTier, startTurn: state.turn, untilTurn: state.turn + ap.startReform.seasons, name: ap.startReform.name };
  }
}

// Ertelenen kart: geçmişten silinir, bir süre sonra yeniden gelebilir
export function postponeCard(state: WorldState, n: Nation, cardId: string, years: number): void {
  if (n.decisionHistory) delete n.decisionHistory[cardId];
  if (!n.eventCooldowns) n.eventCooldowns = {};
  n.eventCooldowns[cardId] = state.turn + Math.round(years * 4);
  if (n.id === state.playerNationId) state.triggeredDecisions = state.triggeredDecisions.filter((id) => id !== cardId);
}

// Süren reformlar: her mevsim istikrar biraz erir; istikrar %15'in altına düşerse reform çöker.
// Tamamlanınca ülke bir üst düzeye çıkar ve anayurt eyaletleri de onunla yükselir (sömürgeler kendi düzeyinde kalır).
export function tickReforms(state: WorldState): void {
  for (const n of Object.values(state.nations)) {
    const r = n.reform;
    if (!r) continue;
    const isPlayer = n.id === state.playerNationId;
    if (n.stability < 15) {
      n.reform = null;
      if (r.cardId) postponeCard(state, n, r.cardId, 6); // birkaç yıl sonra yeniden denenebilir
      n.stability = clamp(n.stability - 8, 5, 100);
      n.legitimacy = clamp(n.legitimacy - 5, 5, 100);
      state.chronicle.unshift({
        id: `reform_fail_${n.id}_${state.turn}`,
        year: state.year,
        season: state.season,
        category: 'politika',
        text: isPlayer ? `${r.name} çöktü: istikrar dağıldı, gelenekçiler galip geldi (istikrar -8, meşruiyet -5).` : `${n.shortName}: ${r.name} başarısız oldu.`,
      });
      continue;
    }
    if (state.turn < r.untilTurn) {
      n.stability = clamp(n.stability - 0.4, 5, 100);
      continue;
    }
    const prev = n.devTier ?? 1;
    n.devTier = r.toTier;
    n.reform = null;
    n.prestige = Math.max(0, n.prestige + 8);
    for (const p of getNationProvinces(state, n.id)) {
      if (PROVINCE_REGION_TIER_1790[p.id] !== undefined) continue; // sömürge ve sınır bölgeleri
      if ((p.isCoreOf ?? []).includes(n.id) && (p.regionTier ?? prev) > r.toTier) p.regionTier = r.toTier;
    }
    state.chronicle.unshift({
      id: `reform_done_${n.id}_${state.turn}`,
      year: state.year,
      season: state.season,
      category: isPlayer ? 'politika' : 'tarih',
      text: `${isPlayer ? '' : `${n.shortName}: `}${r.name} tamamlandı. Yeni gelişmişlik düzeyi: ${r.toTier}. ${getTierLabel(r.toTier)} (prestij +8).`,
    });
  }
}
