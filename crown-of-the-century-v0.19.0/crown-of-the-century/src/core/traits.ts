import { NATIONAL_TRAITS, START_TRAITS, TraitMods } from './data/nationalTraits';
import { Nation } from './types';

// Ulusal özelliklerin toplam etkisi. Çarpanlar çarpılır, puanlar toplanır.
export function getTraitMods(n: Nation | undefined): Required<TraitMods> {
  const out: Required<TraitMods> = {
    taxMult: 1, researchMult: 1, armyUpkeepMult: 1, fleetUpkeepMult: 1, navalPower: 0, manpowerMult: 1,
    minorityUnrest: 0, stabilityDrift: 0, tradeMult: 1, interestDelta: 0, combat: 0, defenseCombat: 0,
  };
  for (const id of n?.traits ?? []) {
    const m = NATIONAL_TRAITS[id]?.mods;
    if (!m) continue;
    if (m.taxMult) out.taxMult *= m.taxMult;
    if (m.researchMult) out.researchMult *= m.researchMult;
    if (m.armyUpkeepMult) out.armyUpkeepMult *= m.armyUpkeepMult;
    if (m.fleetUpkeepMult) out.fleetUpkeepMult *= m.fleetUpkeepMult;
    if (m.manpowerMult) out.manpowerMult *= m.manpowerMult;
    if (m.tradeMult) out.tradeMult *= m.tradeMult;
    out.navalPower += m.navalPower ?? 0;
    out.minorityUnrest += m.minorityUnrest ?? 0;
    out.stabilityDrift += m.stabilityDrift ?? 0;
    out.interestDelta += m.interestDelta ?? 0;
    out.combat += m.combat ?? 0;
    out.defenseCombat += m.defenseCombat ?? 0;
  }
  return out;
}

export function defaultTraits(nationId: string): string[] {
  return [...(START_TRAITS[nationId] ?? [])];
}

export function addTrait(n: Nation, id: string): void {
  if (!n.traits) n.traits = [];
  if (!n.traits.includes(id) && NATIONAL_TRAITS[id]) n.traits.push(id);
}

export function removeTrait(n: Nation, id: string): void {
  if (n.traits) n.traits = n.traits.filter((t) => t !== id);
}
