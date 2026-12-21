import { Nation, WorldState } from './types';

// Kara ordusu teçhizat kuşakları. Silah teknolojisini araştırmak yeni kuşağı AÇAR; muharebe bonusu ise
// ordu yeniden donatılınca işler (gemilerdeki tersane yenilemesi gibi). Yeni kurulan alaylar ülkenin
// o anki kuşağıyla gelir.

export interface EquipmentTier {
  tier: number;
  name: string;
  short: string;
  requires: string[]; // bu teknolojilerden biri yeterli
}

export const EQUIPMENT_TIERS: EquipmentTier[] = [
  { tier: 0, name: 'Çakmaklı Tüfek ve Düz Namlu Top', short: 'Çakmaklı', requires: [] },
  { tier: 1, name: 'Kapsüllü Tüfek', short: 'Kapsüllü', requires: ['percussion_cap'] },
  { tier: 2, name: 'Yivli ve Kuyruktan Dolma Tüfek', short: 'Yivli', requires: ['minie_ball', 'breech_loading'] },
  { tier: 3, name: 'Seri Atışlı Tüfek ve Makineli Tüfek', short: 'Seri atışlı', requires: ['repeating_rifles', 'machine_gun'] },
];

// Bu teknolojilerin muharebe bonusu teçhizat kuşağına bağlıdır
export const EQUIPMENT_GATED_TECHS: Record<string, number> = {
  percussion_cap: 1,
  minie_ball: 2,
  breech_loading: 2,
  machine_gun: 3,
  repeating_rifles: 3,
};

export const REFIT_SEASONS = 2;

export function getAvailableEquipmentTier(n: Nation): number {
  let best = 0;
  for (const t of EQUIPMENT_TIERS) if (t.requires.length === 0 || t.requires.some((r) => n.unlockedTechs.includes(r))) best = Math.max(best, t.tier);
  return best;
}

export function getEquipmentTier(n: Nation | undefined): number {
  return n?.equipment?.tier ?? 0;
}

export function isTechCombatActive(n: Nation, techId: string): boolean {
  const gate = EQUIPMENT_GATED_TECHS[techId];
  return gate === undefined || getEquipmentTier(n) >= gate;
}

// Yeniden donatım bedeli: sahra ordusundaki alay başına, kuşak ilerledikçe pahalanır.
// Silah stoku varsa alay başına 1,5 birim kullanılır; eksik silah altınla karşılanır (birim başına 8).
export function getRefitCost(state: WorldState, n: Nation): { gold: number; arms: number; regiments: number; target: number } {
  const target = getAvailableEquipmentTier(n);
  const regiments = Object.values(state.armies)
    .filter((a) => a.ownerId === n.id)
    .reduce((s, a) => s + a.regiments.length, 0);
  const tierMult = 1 + target * 0.3;
  const armsNeed = Math.round(regiments * 1.5);
  const armsHave = Math.max(0, Math.floor(n.goodsStock?.arms ?? 0));
  const armsUsed = Math.min(armsNeed, armsHave);
  const gold = Math.round((40 + regiments * 14) * tierMult + (armsNeed - armsUsed) * 8);
  return { gold, arms: armsUsed, regiments, target };
}

export function canRefit(state: WorldState, n: Nation): { ok: boolean; reason?: string } {
  const cur = getEquipmentTier(n);
  const avail = getAvailableEquipmentTier(n);
  if (n.equipment?.refitUntilTurn && n.equipment.refitUntilTurn > state.turn) return { ok: false, reason: 'Yeniden donatım zaten sürüyor.' };
  if (avail <= cur) return { ok: false, reason: 'Ordu en yeni teçhizatla donatılmış; yeni kuşak için silah teknolojisi araştırın.' };
  const c = getRefitCost(state, n);
  if (n.treasury < c.gold) return { ok: false, reason: `Yetersiz hazine (${c.gold} gerekli).` };
  return { ok: true };
}

export function startRefit(state: WorldState, n: Nation): { gold: number; target: number } {
  const c = getRefitCost(state, n);
  n.treasury -= c.gold;
  if (n.goodsStock) n.goodsStock.arms = Math.max(0, (n.goodsStock.arms ?? 0) - c.arms);
  n.equipment = { tier: getEquipmentTier(n), refitUntilTurn: state.turn + REFIT_SEASONS, refitTarget: c.target };
  return { gold: c.gold, target: c.target };
}

// Mevsim sonu: biten donatımlar yeni kuşağa geçer. Yapay zekâ yeni kuşak açıldıysa ve parası yetiyorsa donatır.
export function tickEquipment(state: WorldState, reserveOf: (n: Nation) => number): void {
  for (const n of Object.values(state.nations)) {
    const eq = n.equipment;
    if (eq?.refitUntilTurn && eq.refitUntilTurn <= state.turn) {
      const target = eq.refitTarget ?? getAvailableEquipmentTier(n);
      n.equipment = { tier: Math.max(eq.tier, target) };
      if (n.id === state.playerNationId) {
        const t = EQUIPMENT_TIERS.find((x) => x.tier === n.equipment!.tier);
        state.chronicle.unshift({ id: `refit_${state.turn}`, year: state.year, season: state.season, category: 'politika', text: `Ordu yeniden donatıldı: ${t?.name ?? 'yeni teçhizat'}.` });
      }
      continue;
    }
    if (n.id === state.playerNationId) continue;
    if (!canRefit(state, n).ok) continue;
    const c = getRefitCost(state, n);
    const atWar = state.wars.some((w) => [w.attackerId, w.defenderId, ...(w.attackerAllies ?? []), ...(w.defenderAllies ?? [])].includes(n.id));
    if (n.treasury - c.gold >= reserveOf(n) * (atWar ? 0.3 : 1) && Math.random() < (atWar ? 0.5 : 0.25)) startRefit(state, n);
  }
}
