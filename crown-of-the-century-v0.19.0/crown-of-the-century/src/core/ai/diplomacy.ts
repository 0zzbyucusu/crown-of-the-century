import { canFormAlliance, getAllianceCount, getMaxAllies } from '../alliances';
import { getDiplomaticAgreementBreakdown, getNationProvinces, isAtWar } from '../simulation';
import { Nation, WorldState } from '../types';

export function conductDiplomacy(state: WorldState, n: Nation): Nation['relations'][string] | undefined {
  const playerId = state.playerNationId;
  const nationsList = Object.values(state.nations);
  // 7. Living AI-to-AI and AI-to-Player diplomacy & proposals
  const relToPlayer = n.relations[playerId];
  // Her ülke oyuncuya en fazla 12 mevsimde bir teklif gönderir
  const proposalCooldownOk = state.turn - (n.lastProposalTurn ?? -99) >= 12;
  if (relToPlayer && proposalCooldownOk && !isAtWar(state, n.id, playerId) && state.incomingProposals.length < 4 && Math.random() < 0.045) {
    const hasProposalFromMe = state.incomingProposals.some((p) => p.fromNationId === n.id);
    const bordersPlayer = getNationProvinces(state, n.id).some((p) =>
      p.neighbors.some((nid) => state.provinces[nid]?.ownerId === playerId)
    );
    const before = state.incomingProposals.length;
    if (!hasProposalFromMe) {
      if (!relToPlayer.tradeAgreement && !relToPlayer.embargo && n.personality.mercantile >= 55 && relToPlayer.score >= 12) {
        state.incomingProposals.push({
          id: `prop_tr_${n.id}_${state.turn}`,
          fromNationId: n.id,
          type: 'trade_agreement',
          title: `${n.shortName} Ticaret Antlaşması Teklifi`,
          description: `${n.name}, karşılıklı gümrük indirimi ve mal akışı için ticaret antlaşması öneriyor.`,
          reasonSummary: `Ticari eğilim (${n.personality.mercantile}) · İlişki ${relToPlayer.score > 0 ? `+${relToPlayer.score}` : relToPlayer.score}`,
          year: state.year,
          season: state.season,
          expiresTurn: state.turn + 3,
        });
      } else if (!relToPlayer.alliance && relToPlayer.score >= 45 && (state.nations[playerId]?.threat ?? 0) < 35) {
        state.incomingProposals.push({
          id: `prop_al_${n.id}_${state.turn}`,
          fromNationId: n.id,
          type: 'alliance',
          title: `${n.shortName} Savunma İttifakı Teklifi`,
          description: `${n.name}, ortak çıkarları korumak adına karşılıklı savunma ittifakı teklif ediyor.`,
          reasonSummary: `Yüksek güven (+${relToPlayer.score}) · Uyumlu diplomasi`,
          year: state.year,
          season: state.season,
          expiresTurn: state.turn + 3,
        });
      } else if (
        (!relToPlayer.nonAggressionUntilYear || state.year >= relToPlayer.nonAggressionUntilYear) &&
        relToPlayer.score >= 0 &&
        n.personality.aggression < 55 &&
        bordersPlayer
      ) {
        state.incomingProposals.push({
          id: `prop_nap_${n.id}_${state.turn}`,
          fromNationId: n.id,
          type: 'non_aggression',
          title: `${n.shortName} Saldırmazlık Paktı`,
          description: `${n.name}, sınır güvenliği için 5 yıllık karşılıklı saldırmazlık güvencesi istiyor.`,
          reasonSummary: `Barışçıl dış politika · Sınır gerilimini önleme`,
          year: state.year,
          season: state.season,
          expiresTurn: state.turn + 3,
        });
      }
    }
    if (state.incomingProposals.length > before) n.lastProposalTurn = state.turn;
  }

  // AI-to-AI alliances (ülke başına en fazla 3 ittifak; aday rastgele seçilir)
  // İttifak sınırı prestije bağlı (küçük devlet 1–2, büyük güç 3–4)
  if (Math.random() < 0.05 && getAllianceCount(n) < getMaxAllies(n) && !n.overlordId) {
    const pool = nationsList.filter(
      (other) =>
        other.id !== n.id &&
        other.id !== playerId &&
        getNationProvinces(state, other.id).length > 0 &&
        !isAtWar(state, n.id, other.id) &&
        (n.relations[other.id]?.score ?? 0) >= 25 &&
        !n.relations[other.id]?.alliance &&
        canFormAlliance(n, other).ok
    );
    const candidate = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : undefined;
    if (candidate) {
      const evalRes = getDiplomaticAgreementBreakdown(state, n, candidate, 'alliance');
      if (evalRes.willAccept) {
        n.relations[candidate.id].alliance = true;
        candidate.relations[n.id].alliance = true;
        n.relations[candidate.id].militaryAccess = true;
        candidate.relations[n.id].militaryAccess = true;
        state.chronicle.unshift({
          id: `aially_${n.id}_${candidate.id}_${state.turn}`,
          year: state.year,
          season: state.season,
          category: 'diplomasi',
          text: `${n.shortName} ve ${candidate.shortName} arasında savunma ittifakı kuruldu.`,
        });
      }
    }
  }
  // AI-to-AI ticaret anlaşmaları (ülke başına en fazla 5)
  const tradeCount = (x: Nation) => Object.values(x.relations).filter((r) => r.tradeAgreement).length;
  if (Math.random() < 0.06 && tradeCount(n) < 5) {
    const pool = nationsList.filter(
      (other) =>
        other.id !== n.id &&
        other.id !== playerId &&
        getNationProvinces(state, other.id).length > 0 &&
        !isAtWar(state, n.id, other.id) &&
        (n.relations[other.id]?.score ?? 0) >= 5 &&
        !n.relations[other.id]?.tradeAgreement &&
        !n.relations[other.id]?.embargo &&
        tradeCount(other) < 5
    );
    const candidate = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : undefined;
    if (candidate && getDiplomaticAgreementBreakdown(state, n, candidate, 'trade_agreement').willAccept) {
      n.relations[candidate.id].tradeAgreement = true;
      if (!candidate.relations[n.id]) candidate.relations[n.id] = { score: n.relations[candidate.id].score, alliance: false, tradeAgreement: false, embargo: false };
      candidate.relations[n.id].tradeAgreement = true;
    }
  }
  return relToPlayer;
}
