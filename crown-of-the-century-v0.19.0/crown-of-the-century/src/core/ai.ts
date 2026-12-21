import { aiManageGuarantees } from './ai/guarantees';
import { aiConsiderCultureAcceptance } from './ai/culture';
import { getNationProvinces } from './simulation';
import { WorldState } from './types';
import { cleanupCoalitions } from './ai/coalitionCleanup';
import { tickAIRelations } from './ai/relations';
import { developNation } from './ai/development';
import { manageAIFinances } from './ai/fiscal';
import { buildMilitary } from './ai/military';
import { formCoalitions } from './ai/coalitions';
import { conductDiplomacy } from './ai/diplomacy';
import { considerWar } from './ai/warDeclaration';
import { driftRelations } from './ai/relationDrift';
import { moveAIArmies } from './ai/armyMovement';
import { simulateWarFronts } from './ai/warFronts';

// Yapay zekâ devletlerin mevsimlik hamleleri (davranış değiştirmeden bölündü; sıra önemlidir)
export function tickWorldAI(state: WorldState): void {
  const playerId = state.playerNationId;
  const nationsList = Object.values(state.nations);
  if (!Array.isArray(state.incomingProposals)) state.incomingProposals = [];

  // Expire outdated incoming proposals
  state.incomingProposals = state.incomingProposals.filter((p) => state.turn <= p.expiresTurn);

  // Clean coalitions if threat fell well below threshold or target vanished
  cleanupCoalitions(state);

  // Yapay zekâ ilişkilerinin kayması, bozulan ittifaklar ve ambargo kararları
  tickAIRelations(state);

  for (const n of nationsList) {
    if (n.id === playerId) continue;
    const provs = getNationProvinces(state, n.id);
    if (provs.length === 0) continue;

    manageAIFinances(state, n);
    developNation(state, n, provs);
    aiConsiderCultureAcceptance(state, n);
    aiManageGuarantees(state, n);
    buildMilitary(state, n);
    formCoalitions(state, n, provs);
    const relToPlayer = conductDiplomacy(state, n);
    considerWar(state, n, provs);
    driftRelations(state, n, relToPlayer);
  }

  moveAIArmies(state);
  simulateWarFronts(state);
}
