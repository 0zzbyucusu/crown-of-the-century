import { CULTURAL_IDEAS, getLocalizedIdea } from '../../data/cultureData';
import { getIdeaCost, pickNextIdea, pickNextTech } from '../../researchChoice';
import { TECH_ITEMS } from '../../data/referenceData';
import { getCultureGainForecast, getResearchGainForecast, getTechCost } from '../../simulation';
import { Nation, WorldState } from '../../types';

export function updateResearchAndCulture(state: WorldState, n: Nation): void {
  const isPlayer = n.id === state.playerNationId;
  // Research points proportional to literacy, education budget, paper & universities
  const resGain = getResearchGainForecast(state, n);
  n.lastResearchGain = resGain;
  n.researchPoints += resGain;
  if (!n.activeTechId) n.activeTechId = pickNextTech(state, n);
  if (n.activeTechId) {
    const tech = TECH_ITEMS.find((t) => t.id === n.activeTechId);
    if (tech && n.unlockedTechs.includes(tech.id)) {
      n.activeTechId = pickNextTech(state, n);
    } else if (tech && n.researchPoints >= getTechCost(tech, state.year, n)) {
      n.researchPoints -= getTechCost(tech, state.year, n);
      n.unlockedTechs.push(tech.id);
      if (isPlayer) {
        state.chronicle.unshift({
          id: `tech_${Date.now()}_${Math.random()}`,
          year: state.year,
          season: state.season,
          category: 'ekonomi',
          text: `Araştırma tamamlandı: ${tech.name}.`,
        });
      }
      n.activeTechId = pickNextTech(state, n);
    }
  }

  // Sociological & Cultural Ideas progress (separate culturePoints pool)
  if (!Array.isArray(n.unlockedIdeas)) n.unlockedIdeas = [];
  const culGain = getCultureGainForecast(state, n);
  n.lastCultureGain = culGain;
  n.culturePoints = (n.culturePoints ?? 0) + culGain;
  if (!n.activeIdeaId) n.activeIdeaId = pickNextIdea(state, n);
  if (n.activeIdeaId) {
    const ideaDef = CULTURAL_IDEAS.find((i) => i.id === n.activeIdeaId);
    if (ideaDef && n.culturePoints >= getIdeaCost(ideaDef, n)) {
      n.culturePoints -= getIdeaCost(ideaDef, n);
      n.unlockedIdeas.push(ideaDef.id);
      if (isPlayer) {
        const loc = getLocalizedIdea(ideaDef, n.id);
        state.chronicle.unshift({
          id: `idea_${Date.now()}_${Math.random()}`,
          year: state.year,
          season: state.season,
          category: 'politika',
          text: `Kültürel ve sosyolojik fikir açıldı: ${loc.name} (${ideaDef.unlocksLabel}).`,
        });
      }
      n.activeIdeaId = pickNextIdea(state, n);
    }
  }
}
