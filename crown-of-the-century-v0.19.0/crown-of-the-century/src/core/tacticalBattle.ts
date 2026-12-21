// Cephe motorunun kullandığı muharebe düzenleri ve muharebe değiştiricileri.
// (Eski tek seferlik muharebe ekranı v0.18'de kaldırıldı; muharebeler cephelerde çözülür.)
import { CULTURAL_IDEAS } from './data/cultureData';
import { GOVERNMENT_PROFILES } from './data/politicsData';
import { TECH_ITEMS } from './data/referenceData';
import { isTechCombatActive } from './equipment';
import { BattleFormationId, BattleModifierItem, Nation, TerrainType } from './types';

export interface BattleFormationMeta {
  id: BattleFormationId;
  label: string;
  shortLabel: string;
  summary: string;
  fireBonus: number;
  shockBonus: number;
  defenseBonus: number;
  casualtyTakenMult: number;
  bestFor: string;
}

export const BATTLE_FORMATIONS: Record<BattleFormationId, BattleFormationMeta> = {
  balanced_line: {
    id: 'balanced_line',
    label: 'Klasik Merkez Hattı',
    shortLabel: 'Merkez Hattı',
    summary: 'Piyade ve muhafızlar derinlikli hat kurar; istikrarlı ateş ve kontrollü zayiat sağlar.',
    fireBonus: 6,
    shockBonus: 6,
    defenseBonus: 8,
    casualtyTakenMult: 0.94,
    bestFor: 'Piyade & Muhafız ağırlıklı ordular',
  },
  flank_cavalry: {
    id: 'flank_cavalry',
    label: 'Kanat Süvari Kuşatması',
    shortLabel: 'Kanat Kuşatması',
    summary: 'Süvari birliklerini kanatlara yayar; şok ve takip evresinde yüksek moral kırılması yaratır.',
    fireBonus: 0,
    shockBonus: 16,
    defenseBonus: -4,
    casualtyTakenMult: 1.07,
    bestFor: 'Süvari gücü yüksek saldırı orduları',
  },
  artillery_barrage: {
    id: 'artillery_barrage',
    label: 'Yoğun Topçu Ateşi',
    shortLabel: 'Topçu Ateşi',
    summary: 'Bataryaları sırtlardan yoğunlaştırır; açılış ateşinde düşman mevcudunu ve moralini eritir.',
    fireBonus: 18,
    shockBonus: 2,
    defenseBonus: 2,
    casualtyTakenMult: 1.0,
    bestFor: 'Topçu bataryalı kuşatma ve meydanlar',
  },
  defense_square: {
    id: 'defense_square',
    label: 'Derin Savunma Karesi',
    shortLabel: 'Savunma Karesi',
    summary: 'Süvari yarmalarına ve karşı ateşe karşı sıkı kare düzeni; zayiatı azaltıp morali korur.',
    fireBonus: 4,
    shockBonus: -2,
    defenseBonus: 18,
    casualtyTakenMult: 0.80,
    bestFor: 'Engebeli arazi, kale ve sayıca az kuvvetler',
  },
};

export const BATTLE_FORMATION_LIST: BattleFormationMeta[] = [
  BATTLE_FORMATIONS.balanced_line,
  BATTLE_FORMATIONS.flank_cavalry,
  BATTLE_FORMATIONS.artillery_barrage,
  BATTLE_FORMATIONS.defense_square,
];

export function computeNationCombatMods(nation: Nation | undefined): {
  techCombat: number;
  ideaCombat: number;
  govMorale: number;
  supplyMod: number;
  loyaltyMod: number;
} {
  if (!nation) {
    return { techCombat: 0, ideaCombat: 0, govMorale: 0, supplyMod: 0, loyaltyMod: 0 };
  }
  let techCombat = 0;
  for (const tid of nation.unlockedTechs) {
    const t = TECH_ITEMS.find((x) => x.id === tid);
    // Silah teknolojilerinin bonusu ancak ordu o kuşakla donatılınca işler
    if (t?.effects?.combat && isTechCombatActive(nation, tid)) techCombat += t.effects.combat;
  }
  let ideaCombat = 0;
  for (const iid of nation.unlockedIdeas ?? []) {
    const idDef = CULTURAL_IDEAS.find((x) => x.id === iid);
    if (idDef?.effects?.combat) ideaCombat += idDef.effects.combat;
  }
  const govProfile = GOVERNMENT_PROFILES[nation.government];
  const govMorale = govProfile?.armyMoraleMod ?? 0;

  const armsNet = nation.goodsNet?.arms ?? 0;
  const grainNet = nation.goodsNet?.grain ?? 0;
  const supplyMod = (armsNet < -1 ? -8 : armsNet > 2 ? 3 : 0) + (grainNet < -2 ? -6 : 0);

  const milLoy = nation.militaryLoyalty ?? 65;
  const loyaltyMod = milLoy < 40 ? -10 : milLoy < 55 ? -4 : milLoy >= 80 ? 5 : 0;

  return { techCombat, ideaCombat, govMorale, supplyMod, loyaltyMod };
}

export function getTerrainDefenseBonus(terrain: TerrainType, hasRiver: boolean, hasFort: boolean): Array<BattleModifierItem> {
  const mods: BattleModifierItem[] = [];
  if (terrain === 'mountain') mods.push({ label: 'Dağlık Geçit', value: 22 });
  else if (terrain === 'hills') mods.push({ label: 'Yüksek Tepe', value: 14 });
  else if (terrain === 'forest') mods.push({ label: 'Orman Siperi', value: 12 });
  else if (terrain === 'urban') mods.push({ label: 'Şehir Sokakları', value: 10 });
  if (hasRiver) mods.push({ label: 'Nehir Geçişi', value: 10 });
  if (hasFort) mods.push({ label: 'Yıldız Kale', value: 24 });
  return mods;
}
