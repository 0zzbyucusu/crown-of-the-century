import { clamp, executePeaceTreaty, getNationProvinces, getNationTechModifiers, getNationTotalArmyManpower, getNationCombatNavalPower } from '../simulation';
import { Nation, PeaceTermSelection, WorldState } from '../types';
import { getPeaceProvinceCap } from '../annexation';
import { addContribution, adjustForOccupation, buildAllyDemands } from '../alliances';
import { getProvincePeaceCost } from '../actions/diplomacy';

export function simulateWarFronts(state: WorldState) {
  const playerId = state.playerNationId;
  // 9. Active AI war front simulation & realistic AI peace treaties
  for (let i = state.wars.length - 1; i >= 0; i--) {
    const w = state.wars[i];
    const involvesPlayer =
      w.attackerId === playerId ||
      w.defenderId === playerId ||
      !!w.attackerAllies?.includes(playerId) ||
      !!w.defenderAllies?.includes(playerId);

    const attSide = [w.attackerId, ...(w.attackerAllies ?? [])];
    const defSide = [w.defenderId, ...(w.defenderAllies ?? [])];

    const attStr = attSide.reduce((s, id) => {
      const nat = state.nations[id];
      return s + getNationTotalArmyManpower(state, id) * (1 + (nat ? getNationTechModifiers(nat).combat : 0) / 100);
    }, 0);
    const defStr = defSide.reduce((s, id) => {
      const nat = state.nations[id];
      return s + getNationTotalArmyManpower(state, id) * (1 + (nat ? getNationTechModifiers(nat).combat : 0) / 100);
    }, 0);

    // Kara bağlantısı olan savaşlar orduların yürüyüşü, muharebeler ve kuşatmalarla yürür (fronts.ts).
    // Kara bağlantısı yoksa (deniz aşırı) gemiler aşamasına kadar soyut deniz çıkarması kuralı geçerlidir.
    const holderIn = (ids: string[]) => (p: { controllerId?: string; ownerId: string }) => ids.includes(p.controllerId || p.ownerId);
    const isAtt = holderIn(attSide);
    const isDef = holderIn(defSide);
    const landContact = Object.values(state.provinces).some(
      (p) => isAtt(p) && p.neighbors.some((nid) => state.provinces[nid] && isDef(state.provinces[nid]))
    );

    // İşgal altında tutulan eyaletler her mevsim savaş skorunu besler (en çok ±5)
    if (landContact) {
      const occByAtt = Object.values(state.provinces).filter((p) => defSide.includes(p.ownerId) && attSide.includes(p.controllerId || p.ownerId)).length;
      const occByDef = Object.values(state.provinces).filter((p) => attSide.includes(p.ownerId) && defSide.includes(p.controllerId || p.ownerId)).length;
      w.warScore = clamp(w.warScore + clamp(occByAtt - occByDef, -5, 5), -100, 100);
    }

    if (!involvesPlayer && !landContact) {
      const ratio = attStr / Math.max(1000, attStr + defStr);
      const roll = Math.random();
      const delta = roll < ratio ? 7 + Math.floor(Math.random() * 6) : -(7 + Math.floor(Math.random() * 6));
      w.warScore = clamp(w.warScore + delta, -100, 100);

      if (Math.random() < 0.28) {
        const pushAttacker = delta > 0;
        const pusherId = pushAttacker ? w.attackerId : w.defenderId;
        const victimId = pushAttacker ? w.defenderId : w.attackerId;
        const victimProvs = getNationProvinces(state, victimId).filter((p) => p.controllerId === victimId);
        // Önce komşu eyalet işgal edilir; komşu yoksa yalnızca denizde üstün taraf kıyıya çıkarma yapabilir
        const adjacent = victimProvs.find((vp) =>
          vp.neighbors.some((nid) => state.provinces[nid]?.controllerId === pusherId)
        );
        const pusher = state.nations[pusherId];
        const victim = state.nations[victimId];
        const navalEdge =
          !!pusher && !!victim && getNationCombatNavalPower(pusher) >= getNationCombatNavalPower(victim) * 1.2;
        const targetProv = adjacent ?? (navalEdge ? victimProvs.find((vp) => vp.hasPort && !vp.isCapital) : undefined);
        if (targetProv) {
          targetProv.controllerId = pusherId;
          targetProv.garrison = 0; // garnizon dağıldı
          addContribution(state, pusherId, victimId, 6);
        }
      }

    }
    // Yapay zekâ liderler barışı kendileri imzalar; oyuncu yalnız müttefikse payını otomatik alır
    const playerIsLeader = w.attackerId === playerId || w.defenderId === playerId;
    if (!playerIsLeader) {
      if (Math.abs(w.warScore) >= 48 || (w.attackerExhaustion ?? 0) >= 65 || (w.defenderExhaustion ?? 0) >= 65) {
        const winnerId = w.warScore >= 0 ? w.attackerId : w.defenderId;
        const loserId = w.warScore >= 0 ? w.defenderId : w.attackerId;
        // Önce kendi asli toprakları, sonra savaş gerekçesinin izin verdiği kadar yeni toprak
        const occupied = getNationProvinces(state, loserId)
          .filter((p) => p.controllerId === winnerId && !p.isCapital)
          .sort((a, b) => Number(b.isCoreOf.includes(winnerId)) - Number(a.isCoreOf.includes(winnerId)));
        const score = Math.abs(w.warScore);
        const want = score >= 75 ? 3 : score >= 50 ? 2 : score >= 25 ? 1 : 0;
        const cap = getPeaceProvinceCap(w, winnerId).cap;
        let nonCore = 0;
        const demands = occupied.filter((p) => {
          if (p.isCoreOf.includes(winnerId)) return true;
          nonCore += 1;
          return nonCore <= cap;
        }).slice(0, want);
        // Küçük devletin başkenti düştüyse büyük güç onu uydu yapabilir
        const winnerNat = state.nations[winnerId];
        const loserNat = state.nations[loserId];
        const loserCap = loserNat ? state.provinces[loserNat.capitalProvinceId] : null;
        const vassalize =
          !!winnerNat && !!loserNat && !winnerNat.overlordId && !loserNat.overlordId &&
          score >= 60 && loserCap?.controllerId === winnerId &&
          getNationProvinces(state, loserId).length <= 3 &&
          getNationProvinces(state, winnerId).length >= 5 &&
          Math.random() < 0.35;
        // Müttefikler kendi işgal ettikleri eyaletleri katkı payları ve sınırları içinde alır
        const leaderIds = new Set(demands.map((p) => p.id));
        const allyDemandsRaw = buildAllyDemands(state, w, winnerId, [loserId], (p, c) => adjustForOccupation(getProvincePeaceCost(state, p, c), p, c));
        const allyDemands: Record<string, string[]> = {};
        for (const [aid, pids] of Object.entries(allyDemandsRaw)) {
          const rest = pids.filter((pid) => !leaderIds.has(pid));
          if (rest.length) allyDemands[aid] = rest;
        }
        const terms: PeaceTermSelection = {
          demandProvinceIds: vassalize ? demands.slice(0, 1).map((p) => p.id) : demands.map((p) => p.id),
          allyDemands,
          vassalize,
          warReparations: Math.abs(w.warScore) >= 22,
          goldIndemnity: Math.abs(w.warScore) >= 30 ? 120 : 0,
          tradeConcession: false,
          humiliate: false,
          enforceReform: false,
        };
        executePeaceTreaty(state, w.id, winnerId, terms);
      }
    } else {
      const aiEnemyId = w.attackerId === playerId ? w.defenderId : w.attackerId;
      const aiEnemy = state.nations[aiEnemyId];
      const playerLeads = w.attackerId === playerId || w.defenderId === playerId;
      if (playerLeads && aiEnemy && !state.incomingProposals.some((p) => p.warId === w.id && p.type === 'peace_offer')) {
        const playerFav = w.attackerId === playerId ? w.warScore : -w.warScore;
        const aiExh = w.attackerId === playerId ? w.defenderExhaustion ?? 0 : w.attackerExhaustion ?? 0;
        if ((playerFav >= 32 || aiExh >= 48) && Math.random() < 0.25) {
          const occupiedByPlayer = getNationProvinces(state, aiEnemyId).filter(
            (p) => p.controllerId === playerId && !p.isCapital
          );
          const peaceTerms: PeaceTermSelection = {
            demandProvinceIds:
              occupiedByPlayer.length > 0 && (getPeaceProvinceCap(w, playerId).cap > 0 || occupiedByPlayer[0].isCoreOf.includes(playerId))
                ? [occupiedByPlayer[0].id]
                : [],
            warReparations: playerFav >= 20,
            goldIndemnity: playerFav >= 28 ? 120 : 0,
            tradeConcession: false,
            humiliate: false,
            enforceReform: false,
          };
          state.incomingProposals.push({
            id: `prop_peace_${w.id}_${state.turn}`,
            fromNationId: aiEnemyId,
            type: 'peace_offer',
            title: `${aiEnemy.shortName} Barış Teklifi Gönderdi`,
            description: `${aiEnemy.name}, savaşı sonlandırmak için aşağıda yer alan şartlarla barış masası teklif ediyor.`,
            reasonSummary: `Savaş yorgunluğu %${aiExh} · Savaş skoru lehinize (${playerFav >= 0 ? '+' : ''}${playerFav})`,
            year: state.year,
            season: state.season,
            expiresTurn: state.turn + 2,
            warId: w.id,
            peaceTerms,
          });
        }
      }
    }
  }
}
