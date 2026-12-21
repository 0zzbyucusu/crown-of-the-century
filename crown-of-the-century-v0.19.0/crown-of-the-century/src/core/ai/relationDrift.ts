import { clamp } from '../simulation';
import { Nation, WorldState } from '../types';

export function driftRelations(state: WorldState, n: Nation, relToPlayer: Nation['relations'][string] | undefined) {
  const playerId = state.playerNationId;
  const nationsList = Object.values(state.nations);
  // Gentle relation drift
  if (state.season === 'yaz' && Math.random() < 0.06 && relToPlayer) {
    const d = n.personality.aggression > 60 ? -2 : 1;
    relToPlayer.score = clamp(relToPlayer.score + d, -100, 100);
    if (state.nations[playerId]?.relations[n.id]) {
      state.nations[playerId].relations[n.id].score = relToPlayer.score;
    }
  }
}
