import { clamp, computeElectionSupport, getNationPoliticalModifiers } from '../../simulation';
import { Nation, Province, WorldState } from '../../types';

export type PoliticalMods = ReturnType<typeof getNationPoliticalModifiers>;

export function updatePoliticsDrift(state: WorldState, n: Nation, polMods: PoliticalMods, nationProvs: Province[]): void {
  // Reset stability gently toward unrest equilibrium + political modifiers
  const avgUnrest =
    nationProvs.reduce((s, p) => s + p.unrest, 0) / Math.max(1, nationProvs.length);
  const stabDrift = (avgUnrest > 45 ? -1.4 : avgUnrest < 25 ? 1.0 : 0.2) + polMods.stabilityDriftMod;
  n.stability = clamp(Math.round(n.stability + stabDrift), 5, 100);
  n.prestige = Math.max(0, n.prestige + polMods.prestigeDrift);

  // Centralization gently adjusts province autonomy vs mild unrest pressure
  const cent = n.centralization ?? 50;
  for (const p of nationProvs) {
    if (cent >= 65 && p.autonomy > 12) p.autonomy = Math.max(8, p.autonomy - 1);
    else if (cent <= 35 && p.autonomy < 72) p.autonomy = Math.min(72, p.autonomy + 1);
    if (polMods.unrestMod !== 0) {
      p.unrest = clamp(Math.round(p.unrest + polMods.unrestMod * 0.5), 0, 100);
    }
  }

  // Dynamic faction approval & clout drift
  let cloutSum = 0;
  for (const f of n.factions) {
    let dApp = f.inGovernment ? 0.5 : -0.4;
    if (f.id === polMods.rulingOption.favoredIdeology) dApp += 1.0;
    if ((n.goodsNet.grain ?? 0) < -2 && (f.id === 'labor' || f.id === 'jacobin')) dApp -= 3.2;
    if ((n.goodsNet.luxury ?? 0) < -1 && (f.id === 'royalist' || f.id === 'liberal')) dApp -= 2.2;
    if (n.taxPolicy.incomeTax > 55 && (f.id === 'royalist' || f.id === 'liberal')) dApp -= 1.8;
    if (n.taxPolicy.consumptionTax > 60 && (f.id === 'labor' || f.id === 'jacobin')) dApp -= 2.0;
    if (avgUnrest > 45 && !f.inGovernment) dApp -= 1.1;
    f.approval = clamp(Math.round(f.approval + dApp), 4, 98);

    const dClout = f.inGovernment ? 0.25 : f.approval < 36 ? 0.45 : -0.15;
    f.clout = Math.max(4, f.clout + dClout);
    cloutSum += f.clout;
  }
  if (cloutSum > 0) {
    for (const f of n.factions) f.clout = Math.max(4, Math.round((f.clout / cloutSum) * 100));
  }

  // Legitimacy drift toward government coalition strength
  const support = computeElectionSupport(n);
  n.electionSupportPct = support;
  const legTarget = clamp(
    Math.round(support * 0.78 + polMods.rulingOption.legitimacyMod + polMods.governmentProfile.legitimacyTargetMod * 0.6),
    10,
    98
  );
  n.legitimacy = clamp(Math.round(n.legitimacy * 0.85 + legTarget * 0.15), 5, 100);
}
