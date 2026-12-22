import { pickNextIdea, pickNextTech } from '../researchChoice';
import { BUILDING_BUILD_TURNS, BUILDING_COSTS } from '../data/referenceData';
import { clamp, getNationTechModifiers, isBuildingUnlocked } from '../simulation';
import { getAIReserve } from './fiscal';
import { BuildingId, Nation, Province, WorldState } from '../types';

export function developNation(state: WorldState, n: Nation, provs: Province[]) {
  const playerId = state.playerNationId;
  const nationsList = Object.values(state.nations);
  // 1. Auto-select tech & cultural ideas
  if (!n.activeTechId) n.activeTechId = pickNextTech(state, n);
  if (!n.activeIdeaId) n.activeIdeaId = pickNextIdea(state, n);

  const tMod = getNationTechModifiers(n);
  if (tMod.autonomyCap < 100) {
    for (const p of provs) p.autonomy = Math.min(p.autonomy, tMod.autonomyCap);
  }

  // 2. Yatırım: nakit yedeğin üstündeki fazla ihtiyaca göre binalara harcanır.
  // Zengin ülke daha sık ve mevsimde birden fazla bina kurar (servet birikmesini önler).
  if (!Array.isArray(n.constructionQueue)) n.constructionQueue = [];
  const surplus = n.treasury - getAIReserve(n);
  // Aynı anda en çok 2 + eyalet/4 inşaat sürer
  const maxQueue = 2 + Math.floor(provs.length / 4);
  if (surplus > 0 && n.constructionQueue.length < maxQueue) {
    const buildChance = clamp(0.16 + surplus / 3000, 0.16, 0.9);
    const maxBuilds = clamp(Math.floor(surplus / 350), 1, 3);
    for (let k = 0; k < maxBuilds; k++) {
      if (Math.random() >= buildChance) break;
      const targetProv = provs[Math.floor(Math.random() * provs.length)];
      const desired = chooseAIBuilding(state, n, targetProv);
      if (!desired) continue;
      const cost = BUILDING_COSTS[desired];
      if (n.treasury - cost < getAIReserve(n) * 0.5) break;
      // Yapay zekâ da oyuncu gibi inşaat süresi bekler (v0.20); aynı eyalette aynı bina ikinci kez sıraya girmez
      if (n.constructionQueue.some((q) => q.provinceId === targetProv.id && q.buildingId === desired)) continue;
      n.treasury -= cost;
      const totalTurns = BUILDING_BUILD_TURNS[desired] ?? 2;
      n.constructionQueue.push({
        id: `proj_ai_${n.id}_${targetProv.id}_${desired}_${state.turn}_${k}`,
        provinceId: targetProv.id,
        buildingId: desired,
        turnsRemaining: totalTurns,
        totalTurns,
      });
    }
  }
}

// Eyalet başına en yüksek bina seviyesi (yapay zekâ için)
const AI_LEVEL_CAP: Partial<Record<BuildingId, number>> = { school: 2, university: 1, hospital: 2, port: 2, railway: 2, road: 2 };

// Ülkenin mal açığına ve eyaletin durumuna göre kurulacak binayı seçer
function chooseAIBuilding(state: WorldState, n: Nation, p: Province): BuildingId | null {
  const lvl = (id: BuildingId) => p.buildings.find((b) => b.id === id)?.level ?? 0;
  const ok = (id: BuildingId) => lvl(id) < (AI_LEVEL_CAP[id] ?? 3) && isBuildingUnlocked(state, n, id, p).ok;
  const short = (g: keyof Nation['goodsNet']) => (n.goodsNet[g] ?? 0) < 0;
  const total = (id: BuildingId) => n.buildingTotals?.[id] ?? 0;
  const chance = (pct: number) => Math.random() < pct;
  const order: Array<[boolean, BuildingId]> = [
    [short('grain'), 'farm_estate'],
    [short('grain') && lvl('granary') < 2, 'granary'],
    [short('cotton') && (p.resources.cotton ?? 0) > 0, 'cotton_plantation'],
    [(short('wine') || short('luxury')) && (p.resources.wine ?? 0) > 0, 'vineyard'],
    [p.unrest > 35 && lvl('police_station') === 0, 'police_station'],
    [p.unrest > 25 && lvl('place_of_worship') === 0, 'place_of_worship'],
    [lvl('railway') === 0, 'railway'],
    [short('arms') && total('arsenal') < 3, 'arsenal'],
    [p.isCapital && lvl('bank') === 0, 'bank'],
    [p.isCapital && lvl('museum_library') === 0, 'museum_library'],
    [p.isCapital && lvl('engineering_school') === 0, 'engineering_school'],
    [p.autonomy > 30 && lvl('telegraph_office') === 0, 'telegraph_office'],
    [lvl('factory') > 0 && lvl('workers_housing') === 0, 'workers_housing'],
    [short('coal') || short('iron'), 'mine'],
    [short('glass'), 'glassworks'],
    [short('steel'), 'steel_mill'],
    [short('textiles') || short('arms'), 'factory'],
    [short('textiles') || short('arms'), 'workshop'],
    [short('paper'), 'printing_press'],
    [short('rubber') && (p.resources.rubber ?? 0) > 0, 'rubber_works'],
    [short('oil') && (p.resources.oil ?? 0) > 0, 'oil_rig'],
    [short('electricity'), 'power_plant'],
    [p.hasPort && lvl('port') === 0, 'port'],
    [lvl('school') < 2, 'school'],
    [lvl('school') >= 1 && lvl('university') === 0 && Math.random() < 0.3, 'university'],
    [lvl('hospital') === 0, 'hospital'],
    [p.hasPort && lvl('customs_house') === 0 && chance(0.35), 'customs_house'],
    [p.hasPort && total('shipyard') < 2 && chance(0.2), 'shipyard'],
    [total('barracks') < 3 && chance(0.2), 'barracks'],
    [p.hasRiver && lvl('canal') === 0 && chance(0.2), 'canal'],
    [total('chemical_plant') < 2 && chance(0.2), 'chemical_plant'],
    [p.isCapital && lvl('opera_house') === 0 && chance(0.25), 'opera_house'],
    [true, 'factory'],
    [true, 'farm_estate'],
  ];
  for (const [want, id] of order) if (want && ok(id)) return id;
  return null;
}
