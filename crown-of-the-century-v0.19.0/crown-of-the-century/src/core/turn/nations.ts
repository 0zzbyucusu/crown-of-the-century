import { WorldState } from '../types';
import { updateTreasuryAndBureaucracy } from './nations/budget';
import { updatePopulation } from './nations/population';
import { updateResearchAndCulture } from './nations/research';
import { updatePoliticsDrift } from './nations/politics';
import { updateRegimeCharactersAndCoup } from './nations/regime';
import { tickConstructionQueue } from './nations/construction';
import { tickSpyMissions } from './nations/espionage';
import { refreshOrders } from './nations/orders';
import { tickManpower } from '../manpower';

// 2. Her ülke için mevsimlik güncelleme (sıra önemlidir; davranış değiştirmeden bölündü)
export function updateNationsSeason(state: WorldState): void {
  for (const n of Object.values(state.nations)) {
    const polMods = updateTreasuryAndBureaucracy(state, n);
    const nationProvs = updatePopulation(state, n);
    updateResearchAndCulture(state, n);
    updatePoliticsDrift(state, n, polMods, nationProvs);
    updateRegimeCharactersAndCoup(state, n, nationProvs);
    tickConstructionQueue(state, n);
    tickSpyMissions(state, n);
    refreshOrders(state, n);
    tickManpower(state, n);
  }
}
