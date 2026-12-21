import { THREAT_COALITION_JOIN_THRESHOLD, THREAT_COALITION_WAR_THRESHOLD } from '../data/diplomacyData';
import { declareWarWithCasusBelli, isAtWar } from '../simulation';
import { Nation, Province, WorldState } from '../types';

export function formCoalitions(state: WorldState, n: Nation, provs: Province[]) {
  const playerId = state.playerNationId;
  const nationsList = Object.values(state.nations);
  // 5. Coalition formation against high-threat aggressors
  for (const agg of nationsList) {
    if (agg.id === n.id || (agg.threat ?? 0) < THREAT_COALITION_JOIN_THRESHOLD) continue;
    if (n.coalitionAgainstId || isAtWar(state, n.id, agg.id)) continue;
    const rel = n.relations[agg.id];
    const isStrongOrNeighbor =
      provs.some((p) => p.neighbors.some((nid) => state.provinces[nid]?.ownerId === agg.id)) ||
      n.prestige >= 55;
    if (isStrongOrNeighbor && (rel?.score ?? 0) <= 5 && !rel?.alliance) {
      n.coalitionAgainstId = agg.id;
      if (agg.id === playerId) {
        state.chronicle.unshift({
          id: `coal_join_${n.id}_${state.turn}`,
          year: state.year,
          season: state.season,
          category: 'diplomasi',
          text: `${n.shortName}, yükselen küresel tehdidinize (%${Math.round(agg.threat ?? 0)}) karşı Denge Koalisyonuna katıldı!`,
        });
      }
      break;
    }
  }

  // 6. Coalition ultimatum / war trigger at critical threat
  if (n.coalitionAgainstId && Math.random() < 0.35) {
    const agg = state.nations[n.coalitionAgainstId];
    if (agg && (agg.threat ?? 0) >= THREAT_COALITION_WAR_THRESHOLD && !isAtWar(state, n.id, agg.id)) {
      if (agg.id === playerId) {
        const alreadySent = state.incomingProposals.some((p) => p.type === 'coalition_ultimatum');
        if (!alreadySent) {
          state.incomingProposals.push({
            id: `prop_coal_${n.id}_${state.turn}`,
            fromNationId: n.id,
            type: 'coalition_ultimatum',
            title: `${n.shortName} ve Koalisyondan Ültimatom`,
            description: `Avrupa güçleri (%${Math.round(agg.threat ?? 0)} tehdit) yayılmanızı durdurmak için 160A tazminat veya işgal iadesi talep ediyor.`,
            reasonSummary: `Küresel tehdit kritik eşiği (${THREAT_COALITION_WAR_THRESHOLD}) aştı.`,
            year: state.year,
            season: state.season,
            expiresTurn: state.turn + 2,
          });
        }
      } else {
        // Koalisyonun açık bir savaşı varsa ayrı savaş açmak yerine ona saldıran tarafta katılır
        const coalitionWar = state.wars.find(
          (w) =>
            w.defenderId === agg.id &&
            [w.attackerId, ...(w.attackerAllies ?? [])].some((id) => state.nations[id]?.coalitionAgainstId === agg.id)
        );
        const onDefSide = coalitionWar && [coalitionWar.defenderId, ...(coalitionWar.defenderAllies ?? [])].includes(n.id);
        const alliedWithDefender =
          !!coalitionWar && [coalitionWar.defenderId, ...(coalitionWar.defenderAllies ?? [])].some((id) => n.relations[id]?.alliance);
        if (coalitionWar && !onDefSide && !alliedWithDefender) {
          coalitionWar.attackerAllies = Array.from(new Set([...(coalitionWar.attackerAllies ?? []), n.id]));
          if (agg.id === playerId || coalitionWar.attackerId === playerId) {
            state.chronicle.unshift({
              id: `coal_joinwar_${n.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'diplomasi',
              text: `${n.shortName}, ${agg.shortName} karşıtı koalisyon savaşına katıldı.`,
            });
          }
        } else if (!coalitionWar) {
          declareWarWithCasusBelli(state, n.id, agg.id, 'coalition_war', true);
        }
      }
    }
  }
}
