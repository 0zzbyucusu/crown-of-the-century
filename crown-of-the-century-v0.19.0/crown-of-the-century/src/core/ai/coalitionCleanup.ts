import { getNationProvinces } from '../simulation';
import { Nation, WorldState } from '../types';

export function cleanupCoalitions(state: WorldState) {
  const nationsList = Object.values(state.nations);
  for (const n of nationsList) {
    if (n.coalitionAgainstId) {
      const target = state.nations[n.coalitionAgainstId];
      if (!target || getNationProvinces(state, target.id).length === 0 || (target.threat ?? 0) < 25) {
        n.coalitionAgainstId = null;
      }
    }
  }
}
