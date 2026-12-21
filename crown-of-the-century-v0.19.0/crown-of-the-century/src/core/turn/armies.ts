import { computeBlockade } from '../naval';
import { drawManpower } from '../manpower';
import { WorldState } from '../types';
import { CASUS_BELLI_DEFS } from '../data/diplomacyData';
import { GOVERNMENT_PROFILES } from '../data/politicsData';
import { clamp, getAllWarsForNation, getLawOption, getMilitaryLoyalty, getNationProvinces, getNationSocialMods, isAtWar } from '../simulation';
import { WarJustification } from '../types';

export function tickArmiesAndWars(state: WorldState): void {
  // Güvenlik ağı: savaş yokken süren işgal varsa eyalet sahibine döner
  for (const p of Object.values(state.provinces)) {
    if (p.controllerId && p.controllerId !== p.ownerId && !isAtWar(state, p.ownerId, p.controllerId)) {
      p.controllerId = p.ownerId;
    }
  }
  // 3. Reset armies, winter attrition, war justifications & war exhaustion
  for (const a of Object.values(state.armies)) {
    a.movedThisTurn = false;
    const prov = state.provinces[a.provinceId];
    const owner = state.nations[a.ownerId];
    const ownerGov = owner ? GOVERNMENT_PROFILES[owner.government] : null;
    const milLoy = owner ? getMilitaryLoyalty(owner) : 60;
    const moraleRecovery = 5 + (ownerGov?.armyMoraleMod ?? 0) + (milLoy >= 65 ? 2 : milLoy < 40 ? -3 : 0);
    const inEnemyTerritory = prov ? (prov.controllerId || prov.ownerId) !== a.ownerId : false;
    // Takviye: askerlik yasası, anayasa ve teknolojilerin asker kaynağı çarpanı
    const consMult = owner ? (getLawOption(owner, 'conscription')?.manpowerMult ?? 1) * (getLawOption(owner, 'constitution')?.manpowerMult ?? 1) : 1;
    // Birlik kadrosunun mevsimde ~%4'ü (5.000'lik tugayda ~200 kişi), yasa ve teknolojiyle artar
    const reinforceRate = 0.04 * consMult * (1 + (owner ? getNationSocialMods(owner).manpower : 0) / 100);
    if (state.season === 'kis' && inEnemyTerritory) {
      a.supply = Math.max(30, a.supply - 14);
      for (const r of a.regiments) r.manpower = Math.max(200, Math.round(r.manpower * 0.94));
    } else {
      a.supply = Math.min(100, a.supply + 8);
      for (const r of a.regiments) {
        r.morale = clamp(r.morale + moraleRecovery, 15, 100);
        // Düşmanın elindeki toprakta takviye gelmez; müttefik ya da tarafsız toprakta yarı hızla gelir
        const holder = prov ? prov.controllerId || prov.ownerId : a.ownerId;
        const hostileGround = holder !== a.ownerId && isAtWar(state, a.ownerId, holder);
        const rate = holder === a.ownerId ? reinforceRate : reinforceRate * 0.5;
        if (!hostileGround && owner && r.manpower < r.maxManpower) {
          // Kayıplar asker kaynağı havuzundan karşılanır; havuz boşsa birlik eksik kalır
          r.manpower += drawManpower(owner, Math.min(r.maxManpower - r.manpower, Math.round(r.maxManpower * rate)));
        }
      }
    }
  }

  for (const n of Object.values(state.nations)) {
    const atWarAny = getAllWarsForNation(state, n.id).length > 0;
    n.threat = Math.max(0, Math.round(((n.threat ?? 0) - (atWarAny ? 0.15 : 0.45)) * 10) / 10);

    // Advance Casus Belli / War Justifications
    if (Array.isArray(n.warJustifications) && n.warJustifications.length > 0) {
      const kept: WarJustification[] = [];
      for (const j of n.warJustifications) {
        if (!j.ready) {
          j.turnsRemaining = Math.max(0, j.turnsRemaining - 1);
          if (j.turnsRemaining === 0) {
            j.ready = true;
            j.readyUntilYear = state.year + 2;
            if (n.id === state.playerNationId) {
              const tName = state.nations[j.targetNationId]?.shortName ?? j.targetNationId;
              const cbName = CASUS_BELLI_DEFS[j.cbId]?.shortLabel ?? j.cbId;
              state.chronicle.unshift({
                id: `cb_ready_${j.id}_${state.turn}`,
                year: state.year,
                season: state.season,
                category: 'diplomasi',
                text: `${tName} için "${cbName}" savaş gerekçesi hazır (${j.readyUntilYear} yılına kadar geçerli).`,
              });
            }
          }
          kept.push(j);
        } else if (state.year <= j.readyUntilYear) {
          kept.push(j);
        }
      }
      n.warJustifications = kept;
    }

    // Clear expired diplomatic treaty timers
    for (const rel of Object.values(n.relations)) {
      if (rel.truceUntilYear && state.year >= rel.truceUntilYear) delete rel.truceUntilYear;
      if (rel.nonAggressionUntilYear && state.year >= rel.nonAggressionUntilYear) delete rel.nonAggressionUntilYear;
      if (rel.tradeConcessionUntilYear && state.year >= rel.tradeConcessionUntilYear) delete rel.tradeConcessionUntilYear;
      if (rel.reparationsUntilYear && state.year >= rel.reparationsUntilYear) {
        delete rel.reparationsUntilYear;
        delete rel.reparationsAmount;
      }
    }
  }

  for (const w of state.wars) {
    const attBlockaded = computeBlockade(state, w.attackerId).active;
    const defBlockaded = computeBlockade(state, w.defenderId).active;
    const attOccupied = getNationProvinces(state, w.attackerId).filter((p) => p.controllerId !== p.ownerId).length;
    const defOccupied = getNationProvinces(state, w.defenderId).filter((p) => p.controllerId !== p.ownerId).length;
    w.attackerExhaustion = clamp((w.attackerExhaustion ?? 0) + 2 + (attBlockaded ? 2 : 0) + attOccupied * 2, 0, 100);
    w.defenderExhaustion = clamp((w.defenderExhaustion ?? 0) + 2 + (defBlockaded ? 2 : 0) + defOccupied * 2, 0, 100);
  }
}
