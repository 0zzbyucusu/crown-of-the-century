import { CASUS_BELLI_DEFS } from '../data/diplomacyData';
import { canNationReachTarget, declareWarWithCasusBelli, getAllWarsForNation, getNationTotalArmyManpower, isAtWar } from '../simulation';
import { CasusBelliId, Nation, Province, WorldState } from '../types';

export function considerWar(state: WorldState, n: Nation, provs: Province[]) {
  const playerId = state.playerNationId;
  const nationsList = Object.values(state.nations);
  // 8. Living AI war justification & opportunistic war declaration
  const readyJust = (n.warJustifications ?? []).find((j) => j.ready);
  if (readyJust && getAllWarsForNation(state, n.id).length === 0) {
    const target = state.nations[readyJust.targetNationId];
    if (target && !isAtWar(state, n.id, target.id)) {
      const rel = n.relations[target.id];
      const truceOk = !rel?.truceUntilYear || state.year >= rel.truceUntilYear;
      const myMp = getNationTotalArmyManpower(state, n.id);
      const targetMp = getNationTotalArmyManpower(state, target.id);
      const reachOk = canNationReachTarget(state, n.id, target.id).reachable;
      if (truceOk && reachOk && myMp >= targetMp * 0.85) {
        declareWarWithCasusBelli(state, n.id, target.id, readyJust.cbId, true);
      }
    }
  } else if (
    (n.warJustifications ?? []).length === 0 &&
    getAllWarsForNation(state, n.id).length === 0 &&
    n.personality.aggression >= 55 &&
    n.treasury >= 140 &&
    Math.random() < 0.045
  ) {
    const neighborOwners = new Set<string>();
    for (const p of provs) {
      for (const nid of p.neighbors) {
        const op = state.provinces[nid]?.ownerId;
        if (op && op !== n.id) neighborOwners.add(op);
      }
    }
    const targets = Array.from(neighborOwners)
      .map((id) => state.nations[id])
      .filter((t): t is Nation => {
        if (!t) return false;
        const rel = n.relations[t.id];
        if (rel?.alliance) return false;
        if (rel?.truceUntilYear && state.year < rel.truceUntilYear) return false;
        if (rel?.nonAggressionUntilYear && state.year < rel.nonAggressionUntilYear) return false;
        if ((rel?.score ?? 0) > -10) return false;
        if (!canNationReachTarget(state, n.id, t.id).reachable) return false;
        return getNationTotalArmyManpower(state, n.id) >= getNationTotalArmyManpower(state, t.id) * 0.9;
      });
    if (targets.length > 0) {
      const chosen = targets[Math.floor(Math.random() * targets.length)];
      const cbId: CasusBelliId = 'border_claim';
      n.warJustifications = [
        ...(n.warJustifications ?? []),
        {
          id: `cb_ai_${n.id}_${chosen.id}_${state.turn}`,
          targetNationId: chosen.id,
          cbId,
          turnsRemaining: CASUS_BELLI_DEFS[cbId].prepTurns,
          totalTurns: CASUS_BELLI_DEFS[cbId].prepTurns,
          ready: false,
          readyUntilYear: state.year + 3,
        },
      ];
      if (chosen.id === playerId) {
        state.chronicle.unshift({
          id: `ai_claim_${n.id}_${state.turn}`,
          year: state.year,
          season: state.season,
          category: 'diplomasi',
          text: `Uyarı: ${n.shortName}, sınır eyaletleriniz üzerinde hak iddiası hazırlamaya başladı!`,
        });
      }
    }
  }
}
