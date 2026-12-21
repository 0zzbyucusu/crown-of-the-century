import { getBuildingLabel } from '../../data/cultureSpheres';
import { BUILDING_LABELS, Nation, WorldState } from '../../types';

export function tickConstructionQueue(state: WorldState, n: Nation): void {
  const isPlayer = n.id === state.playerNationId;
  // Advance multi-turn construction queue
  if (!Array.isArray(n.constructionQueue)) n.constructionQueue = [];
  const remainingQueue = [];
  for (const proj of n.constructionQueue) {
    proj.turnsRemaining -= 1;
    if (proj.turnsRemaining <= 0) {
      const prov = state.provinces[proj.provinceId];
      if (prov && prov.ownerId === n.id) {
        const existing = prov.buildings.find((b) => b.id === proj.buildingId);
        if (existing) existing.level += 1;
        else prov.buildings.push({ id: proj.buildingId, level: 1 });
        if (proj.buildingId === 'road') prov.infrastructure = Math.min(100, prov.infrastructure + 14);
        if (proj.buildingId === 'port') prov.infrastructure = Math.min(100, prov.infrastructure + 10);
        if (proj.buildingId === 'railway') prov.infrastructure = Math.min(100, prov.infrastructure + 20);
        if (proj.buildingId === 'canal') prov.infrastructure = Math.min(100, prov.infrastructure + 8);
        if (proj.buildingId === 'workers_housing') prov.healthLevel = Math.min(100, prov.healthLevel + 4);
        if (proj.buildingId === 'school' || proj.buildingId === 'university') {
          prov.educationAccess = Math.min(100, prov.educationAccess + 16);
        }
        if (proj.buildingId === 'hospital') prov.healthLevel = Math.min(100, prov.healthLevel + 14);
        if (isPlayer) {
          state.chronicle.unshift({
            id: `bld_${proj.id}_${state.turn}`,
            year: state.year,
            season: state.season,
            category: 'ekonomi',
            text: `${prov.name}: ${getBuildingLabel(proj.buildingId, n.id, BUILDING_LABELS[proj.buildingId], prov)} inşası tamamlandı.`,
          });
        }
      }
    } else {
      remainingQueue.push(proj);
    }
  }
  n.constructionQueue = remainingQueue;
}
