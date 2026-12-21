import { getRulingOptionsForNation } from '../../data/politicsData';
import { applyRulingTransitionOutcome, clamp, computeCoupRiskTarget, getMilitaryLoyalty } from '../../simulation';
import { Character, Nation, Province, WorldState } from '../../types';

export function updateRegimeCharactersAndCoup(state: WorldState, n: Nation, nationProvs: Province[]): void {
  const isPlayer = n.id === state.playerNationId;
  // Advance active regime transition (2-4 turns)
  if (n.pendingRegimeTransition) {
    n.pendingRegimeTransition.turnsRemaining -= 1;
    for (const p of nationProvs) {
      p.unrest = clamp(Math.round(p.unrest + 1.2), 0, 100);
    }
    if (n.pendingRegimeTransition.turnsRemaining <= 0) {
      const trans = n.pendingRegimeTransition;
      const opt = getRulingOptionsForNation(n).find((o) => o.id === trans.targetOptionId);
      if (opt) {
        applyRulingTransitionOutcome(state, n, opt, trans.source);
      } else {
        n.pendingRegimeTransition = null;
      }
    } else if (isPlayer) {
      state.chronicle.unshift({
        id: `trans_tick_${state.turn}`,
        year: state.year,
        season: state.season,
        category: 'politika',
        text: `Rejim geçişi sürüyor (${n.pendingRegimeTransition.targetName}): kalan ${n.pendingRegimeTransition.turnsRemaining} mevsim.`,
      });
    }
  }

  // Character plotting & illness tick (seasonal)
  for (const c of n.characters) {
    if (!c.alive || c.exiled) continue;
    if ((c.sickTurns ?? 0) > 0) {
      c.sickTurns = (c.sickTurns ?? 1) - 1;
      c.health = Math.max(4, c.health - 6);
      if (c.sickTurns === 0) {
        c.illnessName = undefined;
        if (isPlayer) {
          state.chronicle.unshift({
            id: `rec_${c.id}_${state.turn}`,
            year: state.year,
            season: state.season,
            category: 'politika',
            text: `${c.name} hastalığını atlattı ve görevinin başına döndü.`,
          });
        }
      }
    }
    if (c.role !== 'ruler') {
      if (c.loyalty < 42) {
        c.plotProgress = clamp((c.plotProgress ?? 0) + (42 - c.loyalty) * 0.25, 0, 100);
      } else {
        c.plotProgress = Math.max(0, (c.plotProgress ?? 0) - 4);
      }
    }
  }

  // Sync military loyalty & coup risk update
  n.militaryLoyalty = getMilitaryLoyalty(n);
  const targetCoup = computeCoupRiskTarget(n);
  n.coupRisk = clamp(Math.round((n.coupRisk ?? 0) * 0.72 + targetCoup * 0.28), 0, 100);
  if (isPlayer && n.coupRisk >= 60 && (n.lastCoupWarningTurn ?? -99) + 4 <= state.turn) {
    n.lastCoupWarningTurn = state.turn;
    state.chronicle.unshift({
      id: `coupw_${state.turn}`,
      year: state.year,
      season: state.season,
      category: 'politika',
      text: `Uyarı: Darbe ve devrim riski %${n.coupRisk} (Ordu sadakati %${n.militaryLoyalty})! Kabine, ordu ve istikrarı güçlendirin.`,
    });
  }
}
