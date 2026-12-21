import { applyRoyalMarriageTies, isMarriageableDynast, marryDynast } from '../turn/dynasty';
import { CASUS_BELLI_DEFS, PEACE_TERM_META, THREAT_COALITION_JOIN_THRESHOLD } from '../data/diplomacyData';
import { GOVERNMENT_RELATION_MATRIX } from '../data/politicsData';
import { canNationReachTarget, clamp, getMilitaryLoyalty, getNationActiveWar, getNationProvinces, getNationTotalArmyManpower, isAtWar, recalcAllBudgets, saveWorld, spendOrder } from '../simulation';
import { ActiveWar, CasusBelliId, Nation, PeaceTermSelection, Province, WorldState } from '../types';
import { getAnnexAllEligibility, getPeaceProvinceCap, getVassalizeEligibility, transferProvince } from '../annexation';
import { adjustForOccupation, aiAnswersCall, canFormAlliance, executeSeparatePeace, evaluateSeparatePeace, getAllyProvinceCap, getContributionShares, isSideLeader, refuseCall, sideOf } from '../alliances';

export type DiplomaticActionType =
  | 'improve_relations'
  | 'trade_agreement'
  | 'military_access'
  | 'alliance'
  | 'non_aggression'
  | 'guarantee'
  | 'embargo'
  | 'join_coalition'
  | 'declare_war'
  | 'make_peace';

export function getDiplomaticAgreementBreakdown(
  state: WorldState,
  actor: Nation,
  target: Nation,
  kind: 'trade_agreement' | 'military_access' | 'alliance' | 'non_aggression' | 'guarantee'
): { willAccept: boolean; score: number; factors: Array<{ label: string; value: number }> } {
  const rel = actor.relations[target.id];
  const relScore = rel?.score ?? 0;
  const factors: Array<{ label: string; value: number }> = [];

  if (kind === 'guarantee') {
    const actorMp = getNationTotalArmyManpower(state, actor.id);
    const targetMp = getNationTotalArmyManpower(state, target.id);
    factors.push({ label: 'İlişki Düzeyi', value: Math.round(relScore * 0.4) });
    factors.push({ label: 'Güç Farkı Caydırıcılığı', value: actorMp >= targetMp ? 12 : -15 });
    const threatPen = -Math.round((actor.threat ?? 0) * 0.4);
    if (threatPen !== 0) factors.push({ label: 'Küresel Tehdit Algısı', value: threatPen });
    const total = factors.reduce((s, f) => s + f.value, 0);
    return { willAccept: total >= 0 && !isAtWar(state, actor.id, target.id), score: total, factors };
  }

  factors.push({ label: 'İkili İlişki', value: Math.round(relScore * 0.55) });
  const govCompat = GOVERNMENT_RELATION_MATRIX[actor.government]?.[target.government] ?? 0;
  if (govCompat !== 0) factors.push({ label: 'Yönetim Biçimi Uyumu', value: Math.round(govCompat * 0.5) });

  const sharedRivals = Object.values(state.nations).filter(
    (other) =>
      other.id !== actor.id &&
      other.id !== target.id &&
      (actor.relations[other.id]?.score ?? 0) <= -30 &&
      (target.relations[other.id]?.score ?? 0) <= -30
  ).length;
  if (sharedRivals > 0) factors.push({ label: `Ortak Rakipler (${sharedRivals})`, value: Math.min(18, sharedRivals * 8) });

  const threatPen = -Math.round((actor.threat ?? 0) * 0.5);
  if (threatPen !== 0) factors.push({ label: 'Küresel Tehdit Cezası', value: threatPen });

  if (kind === 'trade_agreement') {
    factors.push({ label: 'Hedef Ticari Eğilim', value: Math.round((target.personality.mercantile - 40) * 0.4) });
    if (rel?.embargo) factors.push({ label: 'Aktif Ambargo', value: -40 });
  } else if (kind === 'military_access') {
    factors.push({ label: 'Sınır Geçiş Güveni', value: 4 });
    if (rel?.tradeAgreement) factors.push({ label: 'Ticaret Ortaklığı', value: 8 });
    if (rel?.nonAggressionUntilYear && state.year < rel.nonAggressionUntilYear) {
      factors.push({ label: 'Saldırmazlık Paktı', value: 10 });
    }
    if (target.coalitionAgainstId === actor.id) factors.push({ label: 'Denge Koalisyonu Üyesi', value: -55 });
  } else if (kind === 'alliance') {
    factors.push({ label: 'İttifak Güven Eşiği', value: -18 });
    if (target.coalitionAgainstId === actor.id) factors.push({ label: 'Denge Koalisyonu Üyesi', value: -60 });
  } else if (kind === 'non_aggression') {
    factors.push({ label: 'Savaşçı Kişilik Direnci', value: -Math.round((target.personality.aggression - 45) * 0.35) });
  }

  const total = factors.reduce((s, f) => s + f.value, 0);
  return {
    willAccept: total >= 0 && !isAtWar(state, actor.id, target.id),
    score: total,
    factors,
  };
}

export function getWarDeclarationPreview(
  state: WorldState,
  attackerId: string,
  targetId: string,
  cbId: CasusBelliId
) {
  const attacker = state.nations[attackerId];
  const target = state.nations[targetId];
  const def = CASUS_BELLI_DEFS[cbId];
  const rel = attacker?.relations[targetId];
  const preparedJustification = (attacker?.warJustifications ?? []).find(
    (j) => j.targetNationId === targetId && j.cbId === cbId && j.ready && state.year <= j.readyUntilYear
  );
  const pen = preparedJustification ? def.preparedPenalty : def.unpreparedPenalty;
  const reachability = canNationReachTarget(state, attackerId, targetId);

  let blockedReason: string | undefined;
  if (!attacker || !target || attacker.id === target.id) blockedReason = 'Geçersiz hedef devlet.';
  else if (isAtWar(state, attackerId, targetId)) blockedReason = 'Bu devletle zaten savaş halindesiniz.';
  else if (getNationProvinces(state, targetId).length === 0) blockedReason = 'Hedefin toprağı kalmamış.';
  else if (attacker.overlordId) blockedReason = 'Uydu devlet kendi başına savaş ilan edemez; metbuunuz savaşırsa yanında yer alırsınız.';
  else if (target.overlordId === attacker.id) blockedReason = 'Kendi uydunuza savaş açamazsınız.';
  else if (rel?.truceUntilYear && state.year < rel.truceUntilYear) {
    blockedReason = `Barış antlaşması ateşkesi ${rel.truceUntilYear} yılına kadar geçerli.`;
  } else if (rel?.nonAggressionUntilYear && state.year < rel.nonAggressionUntilYear) {
    blockedReason = `Saldırmazlık paktı ${rel.nonAggressionUntilYear} yılına kadar sürüyor.`;
  } else if (cbId === 'coalition_war' && (target.threat ?? 0) < THREAT_COALITION_JOIN_THRESHOLD) {
    blockedReason = `Koalisyon savaşı için hedefin tehdidi en az ${THREAT_COALITION_JOIN_THRESHOLD} olmalı.`;
  } else if (!reachability.reachable && cbId !== 'coalition_war') {
    blockedReason = reachability.reason ?? 'Hedefle kara sınırı, askeri geçiş izni veya liman/donanma bağlantısı yok.';
  }

  const incomingDefenders: Array<{ nationId: string; reason: string }> = [];
  const seenDef = new Set<string>([attackerId, targetId]);
  if (target) {
    for (const other of Object.values(state.nations)) {
      if (seenDef.has(other.id) || getNationProvinces(state, other.id).length === 0) continue;
      if (isAtWar(state, other.id, targetId)) continue;
      // Saldırganla da müttefik olan devlet iki müttefikinden birine karşı savaşmaz; tarafsız kalır
      if (attacker?.relations[other.id]?.alliance) continue;
      if (target.relations[other.id]?.alliance) {
        incomingDefenders.push({ nationId: other.id, reason: 'Savunma İttifakı' });
        seenDef.add(other.id);
      } else if (other.relations[targetId]?.guarantee) {
        incomingDefenders.push({ nationId: other.id, reason: 'Bağımsızlık Garantisi' });
        seenDef.add(other.id);
      } else if (other.coalitionAgainstId === attackerId) {
        incomingDefenders.push({ nationId: other.id, reason: 'Denge Koalisyonu' });
        seenDef.add(other.id);
      }
    }
  }

  const attackerAlliesEligible = Object.values(state.nations)
    .filter(
      (other) =>
        other.id !== attackerId &&
        other.id !== targetId &&
        !seenDef.has(other.id) &&
        getNationProvinces(state, other.id).length > 0 &&
        !!attacker?.relations[other.id]?.alliance &&
        !isAtWar(state, other.id, attackerId) &&
        // Savunma tarafındaki herhangi bir devletle müttefikse saldırıya katılmaz
        ![targetId, ...incomingDefenders.map((d) => d.nationId)].some((d) => other.relations[d]?.alliance)
    )
    .map((n) => n.id);

  return {
    canDeclare: !blockedReason,
    blockedReason,
    reachability,
    preparedJustification,
    isPrepared: !!preparedJustification || cbId === 'coalition_war',
    stabilityDelta: pen.stability,
    legitimacyDelta: pen.legitimacy,
    militaryLoyaltyDelta: pen.militaryLoyalty,
    threatDelta: pen.threat,
    provinceCostMult: pen.provinceCostMult,
    incomingDefenders,
    attackerAlliesEligible,
    def,
  };
}

export function startWarJustification(
  state: WorldState,
  targetNationId: string,
  cbId: CasusBelliId
): { ok: boolean; msg: string } {
  const player = state.nations[state.playerNationId];
  const target = state.nations[targetNationId];
  const def = CASUS_BELLI_DEFS[cbId];
  if (!player || !target || player.id === target.id) return { ok: false, msg: 'Geçersiz hedef devlet.' };
  if (def.prepTurns <= 0) return { ok: false, msg: 'Bu gerekçe için hazırlık yapılamaz.' };
  if (isAtWar(state, player.id, target.id)) return { ok: false, msg: 'Zaten savaş halindesiniz.' };
  if (!Array.isArray(player.warJustifications)) player.warJustifications = [];
  if (player.warJustifications.some((j) => j.targetNationId === target.id)) {
    return { ok: false, msg: `${target.shortName} için zaten aktif bir hak iddiası süreci var.` };
  }
  if (player.treasury < def.prepGold) {
    return { ok: false, msg: `Gerekçe hazırlamak için ${def.prepGold}A hazine gerekli.` };
  }
  const ord = spendOrder(player, 1);
  if (!ord.ok) return ord;

  player.treasury -= def.prepGold;
  const infil = player.intelNetwork?.[target.id] ?? 0;
  const totalTurns = Math.max(1, def.prepTurns - (infil >= 50 ? 1 : 0));
  player.warJustifications.push({
    id: `cb_${player.id}_${target.id}_${Date.now()}`,
    targetNationId: target.id,
    cbId,
    turnsRemaining: totalTurns,
    totalTurns,
    ready: false,
    readyUntilYear: state.year + 3,
  });
  state.chronicle.unshift({
    id: `cb_start_${target.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'diplomasi',
    text: `${target.shortName} için "${def.shortLabel}" savaş gerekçesi hazırlanıyor (${totalTurns} mevsim${infil >= 50 ? ', istihbarat hızlandırmalı' : ''}).`,
  });
  recalcAllBudgets(state);
  saveWorld(state);
  return {
    ok: true,
    msg: `${target.shortName} için gerekçe hazırlığı başladı (${totalTurns} mevsim, -${def.prepGold}A, -1 Emir).`,
  };
}

export function cancelWarJustification(state: WorldState, justificationId: string): { ok: boolean; msg: string } {
  const player = state.nations[state.playerNationId];
  if (!player?.warJustifications) return { ok: false, msg: 'Kayıt bulunamadı.' };
  const idx = player.warJustifications.findIndex((j) => j.id === justificationId);
  if (idx === -1) return { ok: false, msg: 'Hak iddiası bulunamadı.' };
  player.warJustifications.splice(idx, 1);
  saveWorld(state);
  return { ok: true, msg: 'Diplomatik hak iddiası geri çekildi.' };
}

export function declareWarWithCasusBelli(
  state: WorldState,
  attackerId: string,
  targetId: string,
  cbId: CasusBelliId,
  callAllies = true
): { ok: boolean; msg: string } {
  const attacker = state.nations[attackerId];
  const target = state.nations[targetId];
  const preview = getWarDeclarationPreview(state, attackerId, targetId, cbId);
  if (!preview.canDeclare || !attacker || !target) {
    return { ok: false, msg: preview.blockedReason ?? 'Savaş ilanı yapılamıyor.' };
  }

  if (attacker.id === state.playerNationId) {
    const ord = spendOrder(attacker, 1);
    if (!ord.ok) return ord;
  }

  if (preview.preparedJustification && attacker.warJustifications) {
    attacker.warJustifications = attacker.warJustifications.filter(
      (j) => j.id !== preview.preparedJustification!.id
    );
  }

  if (!attacker.relations[target.id]) {
    attacker.relations[target.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  }
  if (!target.relations[attacker.id]) {
    target.relations[attacker.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  }
  const rel = attacker.relations[target.id];
  const rev = target.relations[attacker.id];
  rel.alliance = false;
  rev.alliance = false;
  rel.tradeAgreement = false;
  rev.tradeAgreement = false;
  rel.guarantee = false;
  rel.score = clamp(rel.score - 55, -100, 100);
  rev.score = rel.score;

  attacker.stability = clamp(attacker.stability + preview.stabilityDelta, 5, 100);
  attacker.legitimacy = clamp(attacker.legitimacy + preview.legitimacyDelta, 5, 100);
  attacker.threat = clamp((attacker.threat ?? 0) + preview.threatDelta, 0, 100);

  if (preview.militaryLoyaltyDelta !== 0) {
    for (const ch of attacker.characters) {
      if (ch.alive && (ch.role === 'general' || ch.role === 'admiral')) {
        ch.loyalty = clamp(ch.loyalty + preview.militaryLoyaltyDelta, 5, 100);
      }
    }
    attacker.militaryLoyalty = getMilitaryLoyalty(attacker);
  }

  // Threat ripples hurt relations with other powers when aggressive
  if (preview.threatDelta >= 12) {
    for (const other of Object.values(state.nations)) {
      if (other.id === attacker.id || other.id === target.id) continue;
      if (attacker.relations[other.id]) {
        attacker.relations[other.id].score = clamp(attacker.relations[other.id].score - Math.round(preview.threatDelta * 0.6), -100, 100);
      }
      if (other.relations[attacker.id]) {
        other.relations[attacker.id].score = clamp(other.relations[attacker.id].score - Math.round(preview.threatDelta * 0.6), -100, 100);
      }
    }
  }

  const playerId = state.playerNationId;
  // Müttefik çağrısı: yapay zekâ müttefikleri karar verir; reddeden ittifakı bozar ve prestij kaybeder.
  // Denge koalisyonu üyeleri her zaman katılır.
  const defenderAllies: string[] = [];
  for (const d of preview.incomingDefenders) {
    if (d.nationId === playerId || d.reason === 'Denge Koalisyonu') {
      defenderAllies.push(d.nationId);
      continue;
    }
    if (aiAnswersCall(state, d.nationId, target.id, attacker.id, true)) defenderAllies.push(d.nationId);
    else refuseCall(state, d.nationId, target.id);
  }
  const attackerAllies: string[] = [];
  const offensiveCalls: string[] = [];
  if (callAllies) {
    for (const aid of preview.attackerAlliesEligible) {
      if (aid === playerId) {
        offensiveCalls.push(aid);
        continue;
      }
      // Yapay zekâ lider, saldırı savaşına yalnız ilişkisi iyi müttefiklerini çağırır
      if (attacker.id !== playerId && (attacker.relations[aid]?.score ?? 0) < 30) continue;
      if (aiAnswersCall(state, aid, attacker.id, target.id, false)) attackerAllies.push(aid);
      else refuseCall(state, aid, attacker.id);
    }
  }

  // If player is an ally of defender or attacker, send call_to_arms if not primary
  if (defenderAllies.includes(playerId)) {
    const idx = defenderAllies.indexOf(playerId);
    defenderAllies.splice(idx, 1);
    if (!state.incomingProposals) state.incomingProposals = [];
    state.incomingProposals.push({
      id: `cta_def_${target.id}_${Date.now()}`,
      fromNationId: target.id,
      type: 'call_to_arms',
      title: `${target.shortName} Savaşa Çağırıyor`,
      description: `${attacker.shortName}, müttefikiniz/garantiniz altındaki ${target.name} devletine savaş ilan etti! Savunma savaşına katılıyor musunuz?`,
      reasonSummary: 'Savunma ittifakı / bağımsızlık garantisi yükümlülüğü',
      year: state.year,
      season: state.season,
      expiresTurn: state.turn + 2,
      targetEnemyId: attacker.id,
    });
  }

  // Oyuncu, yapay zekâ müttefikinin saldırı savaşına çağrılır
  if (offensiveCalls.includes(playerId)) {
    if (!state.incomingProposals) state.incomingProposals = [];
    state.incomingProposals.push({
      id: `cta_att_${attacker.id}_${Date.now()}`,
      fromNationId: attacker.id,
      type: 'call_to_arms',
      title: `${attacker.shortName} Savaşa Çağırıyor`,
      description: `Müttefikiniz ${attacker.shortName}, ${target.name} devletine savaş açtı ve sizi yanında görmek istiyor. Reddederseniz ittifak bozulur ve prestij kaybedersiniz.`,
      reasonSummary: 'İttifak yükümlülüğü (saldırı savaşı)',
      year: state.year,
      season: state.season,
      expiresTurn: state.turn + 2,
      targetEnemyId: target.id,
    });
  }

  const war: ActiveWar = {
    id: `war_${attacker.id}_${target.id}_${Date.now()}`,
    attackerId: attacker.id,
    defenderId: target.id,
    attackerAllies,
    defenderAllies,
    startYear: state.year,
    warScore: 0,
    attackerExhaustion: 0,
    defenderExhaustion: 0,
    casusBelli: preview.isPrepared ? preview.def.name : preview.def.unpreparedLabel,
    casusBelliId: cbId,
  };
  state.wars.push(war);

  const alliesText = defenderAllies.length > 0
    ? ` (${defenderAllies.map((id) => state.nations[id]?.shortName).filter(Boolean).join(', ')} savunmaya katıldı)`
    : '';

  state.chronicle.unshift({
    id: `war_${attacker.id}_${target.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'savas',
    text: `${attacker.shortName}, ${target.shortName} devletine "${war.casusBelli}" gerekçesiyle savaş ilan etti!${alliesText}`,
  });

  recalcAllBudgets(state);
  saveWorld(state);
  return {
    ok: true,
    msg: `${target.shortName} devletine savaş ilan edildi (${war.casusBelli})${alliesText}.`,
  };
}

export function getProvincePeaceCost(
  state: WorldState,
  prov: Province,
  winnerId: string,
  cbId?: CasusBelliId
): number {
  const popK = prov.pops.reduce((s, p) => s + p.size, 0);
  let base = prov.isCapital ? 34 : clamp(Math.round(11 + popK / 480 + prov.buildings.length * 1.5), 10, 26);
  const isCore = prov.isCoreOf.includes(winnerId);
  if (isCore || cbId === 'border_claim') base = Math.round(base * 0.75);
  else if (cbId === 'unprovoked_aggression') base = Math.round(base * 1.15);
  return Math.max(8, base);
}

export function evaluatePeaceTreaty(
  state: WorldState,
  warId: string,
  proposerId: string,
  terms: PeaceTermSelection
) {
  const war = state.wars.find((w) => w.id === warId);
  if (!war) {
    return {
      valid: false,
      totalCost: 0,
      aiAcceptScore: -100,
      willAccept: false,
      warFavorScore: 0,
      truceYears: 3,
      threatDelta: 0,
      reasons: [] as Array<{ label: string; value: number }>,
      note: 'Aktif savaş bulunamadı.',
      blockedReason: 'Aktif savaş bulunamadı.' as string | undefined,
      provinceCap: 0,
      provinceCapLabel: '',
      annexAllCheck: { ok: false, reasons: [] as string[] },
      vassalizeCheck: { ok: false, reasons: [] as string[] },
      separatePeace: false,
      shares: [] as Array<{ nationId: string; points: number; share: number }>,
      myBudget: 0,
    };
  }
  const proposerOnAtt = war.attackerId === proposerId || !!war.attackerAllies?.includes(proposerId);
  const mySide = sideOf(war, proposerId) ?? (proposerOnAtt ? 'attacker' : 'defender');
  const shares = getContributionShares(war, mySide);
  // Lider değilseniz barış masası ayrı barış olarak çalışır: yalnız kendi talepleriniz, kendi katkı payınızla
  if (!isSideLeader(war, proposerId)) {
    const sep = evaluateSeparatePeace(state, warId, proposerId, terms, (p) => getProvincePeaceCost(state, p, proposerId, war.casusBelliId));
    const ok = sep.ok && sep.willAccept;
    return {
      valid: sep.ok,
      totalCost: sep.cost,
      aiAcceptScore: sep.budget - sep.cost,
      willAccept: ok,
      warFavorScore: proposerOnAtt ? war.warScore : -war.warScore,
      truceYears: 3,
      threatDelta: terms.demandProvinceIds.length * 6,
      reasons: [
        { label: 'Katkı payınıza düşen skor', value: sep.budget },
        { label: 'Talep edilen şart puanı', value: -sep.cost },
      ],
      note: !sep.ok ? (sep.reason ?? 'Ayrı barış yapılamaz.') : ok ? 'Düşman ayrı barışı kabul etmeye hazır.' : `Talepler payınızı aşıyor (${sep.cost} > ${sep.budget}).`,
      blockedReason: sep.ok ? undefined : sep.reason,
      provinceCap: 1,
      provinceCapLabel: 'Ayrı barış',
      annexAllCheck: { ok: false, reasons: ['Ayrı barışta olmaz.'] },
      vassalizeCheck: { ok: false, reasons: ['Ayrı barışta olmaz.'] },
      separatePeace: true,
      shares,
      myBudget: sep.budget,
    };
  }
  const loserId = proposerOnAtt ? war.defenderId : war.attackerId;
  const proposer = state.nations[proposerId];
  const warFavorScore = proposerOnAtt ? war.warScore : -war.warScore;
  const loserExh = proposerOnAtt ? war.defenderExhaustion ?? 0 : war.attackerExhaustion ?? 0;
  const loserCap = state.nations[loserId]?.capitalProvinceId;
  const capOccupied = loserCap ? state.provinces[loserCap]?.controllerId === proposerId : false;

  let totalCost = 0;
  let threatDelta = 0;
  let blockedReason: string | undefined;
  // Savaş gerekçesi kaç eyalet alınabileceğini belirler; kendi asli topraklarınız sayılmaz
  const capInfo = getPeaceProvinceCap(war, proposerId);
  const annexAllCheck = getAnnexAllEligibility(state, war, proposerId, loserId, warFavorScore);
  const vassalizeCheck = getVassalizeEligibility(state, war, proposerId, loserId, warFavorScore);
  if (terms.annexAll) {
    if (!annexAllCheck.ok) blockedReason = `Tam ilhak olmaz: ${annexAllCheck.reasons[0]}`;
    const all = getNationProvinces(state, loserId);
    for (const prov of all) {
      totalCost += Math.round(getProvincePeaceCost(state, prov, proposerId, war.casusBelliId) * 0.7);
      threatDelta += prov.isCoreOf.includes(proposerId) ? 4 : 9;
    }
    threatDelta += 10;
  } else {
    let nonCore = 0;
    for (const pid of terms.demandProvinceIds) {
      const prov = state.provinces[pid];
      if (!prov || prov.ownerId !== loserId) continue;
      const pc = adjustForOccupation(getProvincePeaceCost(state, prov, proposerId, war.casusBelliId), prov, proposerId);
      totalCost += pc;
      threatDelta += prov.isCoreOf.includes(proposerId) ? 3 : 6;
      if (!prov.isCoreOf.includes(proposerId)) nonCore += 1;
    }
    // Katkı payı: müttefikleri olan lider, skorun yalnız kendi payı kadarını kendine harcayabilir
    const myShare = shares.find((x) => x.nationId === proposerId)?.share ?? 1;
    if (myShare < 0.999 && totalCost > Math.max(0, warFavorScore) * myShare + 10) {
      blockedReason = `Savaşa katkınız %${Math.round(myShare * 100)}: kendi talepleriniz en çok ${Math.round(Math.max(0, warFavorScore) * myShare + 10)} puan olabilir (şu an ${totalCost}).`;
    }
    // Müttefikler adına istenen eyaletler: her biri kendi payı ve sınırı içinde
    for (const [allyId, pids] of Object.entries(terms.allyDemands ?? {})) {
      const share = shares.find((x) => x.nationId === allyId)?.share ?? 0;
      const cap = getAllyProvinceCap(share);
      let allyCost = 0;
      let allyNonCore = 0;
      for (const pid of pids) {
        const prov = state.provinces[pid];
        if (!prov || prov.ownerId !== loserId) continue;
        allyCost += adjustForOccupation(getProvincePeaceCost(state, prov, allyId), prov, allyId);
        if (!prov.isCoreOf.includes(allyId)) allyNonCore += 1;
        threatDelta += 2;
      }
      totalCost += allyCost;
      const allyName = state.nations[allyId]?.shortName ?? allyId;
      if (allyNonCore > cap) blockedReason = blockedReason ?? `${allyName} için en çok ${cap} yeni eyalet istenebilir.`;
      else if (allyCost > Math.max(0, warFavorScore) * share + 5) blockedReason = blockedReason ?? `${allyName} katkı payı (%${Math.round(share * 100)}) bu talepler için yetmiyor.`;
    }
    if (nonCore > capInfo.cap) {
      blockedReason = capInfo.cap === 0
        ? `${capInfo.label} gerekçesiyle toprak istenemez (yalnızca kendi asli topraklarınız).`
        : `${capInfo.label}: en çok ${capInfo.cap} eyalet istenebilir (kendi asli topraklarınız hariç).`;
    }
  }
  if (terms.vassalize) {
    if (terms.annexAll) blockedReason = blockedReason ?? 'Tam ilhak ile uydu devlet birlikte seçilemez.';
    else if (!vassalizeCheck.ok) blockedReason = blockedReason ?? `Uydu devlet olmaz: ${vassalizeCheck.reasons[0]}`;
    totalCost += 35;
    threatDelta += 6;
  }
  if (terms.warReparations) {
    totalCost += PEACE_TERM_META.warReparations.scoreCost;
    threatDelta += PEACE_TERM_META.warReparations.threatDelta;
  }
  if (terms.goldIndemnity >= 260) {
    totalCost += PEACE_TERM_META.goldIndemnity260.scoreCost;
    threatDelta += PEACE_TERM_META.goldIndemnity260.threatDelta;
  } else if (terms.goldIndemnity >= 120) {
    totalCost += PEACE_TERM_META.goldIndemnity120.scoreCost;
    threatDelta += PEACE_TERM_META.goldIndemnity120.threatDelta;
  }
  if (terms.tradeConcession) {
    totalCost += PEACE_TERM_META.tradeConcession.scoreCost;
    threatDelta += PEACE_TERM_META.tradeConcession.threatDelta;
  }
  if (terms.humiliate) {
    totalCost += PEACE_TERM_META.humiliate.scoreCost;
    threatDelta += PEACE_TERM_META.humiliate.threatDelta;
  }
  if (terms.enforceReform) {
    totalCost += PEACE_TERM_META.enforceReform.scoreCost;
    threatDelta += PEACE_TERM_META.enforceReform.threatDelta;
  }

  const reasons: Array<{ label: string; value: number }> = [
    { label: 'Mevcut Savaş Skoru', value: warFavorScore },
    { label: 'Rakip Savaş Yorgunluğu', value: Math.round(loserExh * 0.4) },
  ];
  if (capOccupied) reasons.push({ label: 'Başkent İşgali Baskısı', value: 18 });
  const isWhitePeace = totalCost === 0;
  if (isWhitePeace) reasons.push({ label: 'Beyaz Barış Eğilimi', value: 14 });
  if (totalCost > 0) reasons.push({ label: 'Talep Edilen Şart Puanı', value: -totalCost });
  if (terms.enforceReform) reasons.push({ label: 'Rejim Dayatma Direnci', value: -8 });
  if ((proposer?.threat ?? 0) >= 40 && totalCost > 0) reasons.push({ label: 'Yüksek Tehdit Güvensizliği', value: -8 });

  const rawScore = reasons.reduce((s, r) => s + r.value, 0);
  const aiAcceptScore = blockedReason ? Math.min(-1, rawScore) : rawScore;
  const truceYears = clamp(3 + Math.floor(totalCost / 25), 3, 6);

  return {
    valid: true,
    totalCost,
    aiAcceptScore,
    willAccept: aiAcceptScore >= 0,
    warFavorScore,
    truceYears,
    threatDelta,
    reasons,
    blockedReason,
    provinceCap: capInfo.cap,
    provinceCapLabel: capInfo.label,
    annexAllCheck,
    vassalizeCheck,
    separatePeace: false,
    shares,
    myBudget: Math.round(Math.max(0, warFavorScore) * (shares.find((x) => x.nationId === proposerId)?.share ?? 1)),
    note: blockedReason
      ? blockedReason
      : aiAcceptScore >= 0
      ? 'Rakip bu barış şartlarını kabul etmeye hazır.'
      : `Şartlar fazla ağır (${Math.abs(aiAcceptScore)} puan daha savaş skoru veya şart indirimi gerekli).`,
  };
}

export function executePeaceTreaty(
  state: WorldState,
  warId: string,
  winnerId: string,
  terms: PeaceTermSelection
): { ok: boolean; msg: string } {
  const idx = state.wars.findIndex((w) => w.id === warId);
  if (idx === -1) return { ok: false, msg: 'Aktif savaş bulunamadı.' };
  const war = state.wars[idx];
  const winnerOnAtt = war.attackerId === winnerId || !!war.attackerAllies?.includes(winnerId);
  const loserId = winnerOnAtt ? war.defenderId : war.attackerId;
  const winner = state.nations[winnerId];
  const loser = state.nations[loserId];
  if (!winner || !loser) return { ok: false, msg: 'Taraf devlet bulunamadı.' };

  if (!isSideLeader(war, winnerId)) {
    const res = executeSeparatePeace(state, warId, winnerId, terms, (p) => getProvincePeaceCost(state, p, winnerId, war.casusBelliId));
    if (res.ok) {
      recalcAllBudgets(state);
      saveWorld(state);
    }
    return res;
  }
  let evalRes = evaluatePeaceTreaty(state, warId, winnerId, terms);
  if (winnerId === state.playerNationId && !evalRes.willAccept) {
    return { ok: false, msg: evalRes.note };
  }
  if (evalRes.blockedReason) {
    // Yapay zekâ ya da oyuncuya gelen teklif kuralı aşıyorsa şartlar kurala indirilir
    const cap = evalRes.provinceCap;
    let nonCore = 0;
    terms = {
      ...terms,
      annexAll: terms.annexAll && evalRes.annexAllCheck.ok,
      vassalize: !!terms.vassalize && !terms.annexAll && evalRes.vassalizeCheck.ok,
      demandProvinceIds: terms.demandProvinceIds.filter((pid) => {
        const prov = state.provinces[pid];
        if (!prov || prov.ownerId !== loserId) return false;
        if (prov.isCoreOf.includes(winnerId)) return true;
        nonCore += 1;
        return nonCore <= cap;
      }),
    };
    evalRes = evaluatePeaceTreaty(state, warId, winnerId, terms);
  }

  // 1. Transfer demanded provinces permanently (yeni toprak bütünleşmemiş başlar)
  const transferredNames: string[] = [];
  const toTransfer = terms.annexAll ? getNationProvinces(state, loserId).map((p) => p.id) : terms.demandProvinceIds;
  for (const pid of toTransfer) {
    const prov = state.provinces[pid];
    if (!prov || prov.ownerId !== loserId) continue;
    transferProvince(state, prov, winnerId);
    transferredNames.push(prov.name);
  }
  // Müttefiklerin payına düşen eyaletler
  if (!terms.annexAll) {
    for (const [allyId, pids] of Object.entries(terms.allyDemands ?? {})) {
      if (!state.nations[allyId]) continue;
      for (const pid of pids) {
        const prov = state.provinces[pid];
        if (!prov || prov.ownerId !== loserId) continue;
        transferProvince(state, prov, allyId);
        transferredNames.push(`${prov.name} → ${state.nations[allyId].shortName}`);
      }
    }
  }
  if (terms.annexAll) {
    for (const col of Object.values(state.colonies ?? {})) {
      if (col.ownerId === loserId) col.ownerId = winnerId;
    }
    for (const v of Object.values(state.nations)) if (v.overlordId === loserId) v.overlordId = null;
  }
  if (terms.vassalize && !terms.annexAll) {
    loser.overlordId = winnerId;
    loser.vassalSinceTurn = state.turn;
    // Uydu devletin dış politikası metbuya bağlanır: başka ittifakları dağılır
    for (const [oid, rel] of Object.entries(loser.relations)) {
      if (oid === winnerId || !rel.alliance) continue;
      rel.alliance = false;
      const back = state.nations[oid]?.relations[loser.id];
      if (back) back.alliance = false;
    }
  }

  // 2. Return ALL other temporarily occupied provinces between war participants
  const attParticipants = new Set([war.attackerId, ...(war.attackerAllies ?? [])]);
  const defParticipants = new Set([war.defenderId, ...(war.defenderAllies ?? [])]);
  for (const prov of Object.values(state.provinces)) {
    const ownerAtt = attParticipants.has(prov.ownerId);
    const ownerDef = defParticipants.has(prov.ownerId);
    if ((ownerAtt || ownerDef) && prov.controllerId !== prov.ownerId) {
      prov.controllerId = prov.ownerId;
    }
  }

  // 3. Apply financial, trade, prestige & reform terms
  if (!winner.relations[loser.id]) {
    winner.relations[loser.id] = { score: -25, alliance: false, tradeAgreement: false, embargo: false };
  }
  if (!loser.relations[winner.id]) {
    loser.relations[winner.id] = { score: -25, alliance: false, tradeAgreement: false, embargo: false };
  }
  const winRel = winner.relations[loser.id];
  const losRel = loser.relations[winner.id];

  const clauses: string[] = [];
  if (terms.annexAll) clauses.push(`${loser.name} tamamen ilhak edildi (${transferredNames.join(', ')})`);
  else if (transferredNames.length > 0) clauses.push(`Eyalet devri: ${transferredNames.join(', ')}`);
  if (terms.vassalize && !terms.annexAll) clauses.push(`${loser.shortName} uydu devlet oldu`);

  if (terms.goldIndemnity > 0) {
    const paid = Math.min(loser.treasury + 80, terms.goldIndemnity);
    loser.treasury = Math.max(0, loser.treasury - paid);
    winner.treasury += paid;
    clauses.push(`${paid}A acil tazminat`);
  }
  if (terms.warReparations) {
    winRel.reparationsUntilYear = state.year + PEACE_TERM_META.warReparations.durationYears;
    winRel.reparationsAmount = 28;
    clauses.push(`${PEACE_TERM_META.warReparations.durationYears} yıl savaş tazminatı`);
  }
  if (terms.tradeConcession) {
    winRel.tradeConcessionUntilYear = state.year + PEACE_TERM_META.tradeConcession.durationYears;
    winRel.embargo = false;
    losRel.embargo = false;
    winRel.embargoById = losRel.embargoById = null;
    clauses.push('ticaret imtiyazı');
  }
  if (terms.humiliate) {
    winner.prestige += 22;
    loser.prestige = Math.max(0, loser.prestige - 25);
    clauses.push('diplomatik üstünlük');
  }
  if (terms.enforceReform) {
    if (loser.government === 'absolute_monarchy' || loser.government === 'empire') {
      loser.government = 'constitutional_monarchy';
      if (!loser.unlockedIdeas?.includes('civic_charter')) {
        loser.unlockedIdeas = [...(loser.unlockedIdeas ?? []), 'civic_charter'];
      }
      clauses.push('Meşruti yönetim düzenlemesi');
    } else if (winner.government === 'republic' && loser.government !== 'republic') {
      loser.government = 'republic';
      clauses.push('Cumhuriyet düzeni');
    }
  }

  // 4. Set truce & clear blockades
  const truceEnd = state.year + evalRes.truceYears;
  winRel.truceUntilYear = truceEnd;
  losRel.truceUntilYear = truceEnd;

  for (const aId of attParticipants) {
    const natA = state.nations[aId];
    if (natA?.fleet?.blockadeTargetId && defParticipants.has(natA.fleet.blockadeTargetId)) {
      natA.fleet.blockadeTargetId = null;
    }
    if (natA && winnerId === aId) {
      for (const dId of defParticipants) {
        if (natA.relations[dId]) natA.relations[dId].truceUntilYear = truceEnd;
        if (state.nations[dId]?.relations[aId]) state.nations[dId].relations[aId].truceUntilYear = truceEnd;
      }
    }
  }
  for (const dId of defParticipants) {
    const natD = state.nations[dId];
    if (natD?.fleet?.blockadeTargetId && attParticipants.has(natD.fleet.blockadeTargetId)) {
      natD.fleet.blockadeTargetId = null;
    }
  }

  winner.prestige += clauses.length > 0 ? 10 : 4;
  winner.threat = clamp((winner.threat ?? 0) + evalRes.threatDelta, 0, 100);

  // Clean up if loser lost all territory
  if (getNationProvinces(state, loserId).length === 0) {
    for (const [aid, army] of Object.entries(state.armies)) {
      if (army.ownerId === loserId) delete state.armies[aid];
    }
  }

  state.wars.splice(idx, 1);
  const summaryText = clauses.length > 0 ? clauses.join(' · ') : 'Beyaz Barış (statüko korundu)';
  state.chronicle.unshift({
    id: `peace_${war.id}_${Date.now()}`,
    year: state.year,
    season: state.season,
    category: 'diplomasi',
    text: `${winner.shortName} ile ${loser.shortName} barış imzaladı (${summaryText}; ateşkes ${truceEnd} yılına kadar).`,
  });

  recalcAllBudgets(state);
  saveWorld(state);
  return { ok: true, msg: `Barış antlaşması imzalandı (${summaryText}). Ateşkes: ${truceEnd}.` };
}

export function respondToProposal(
  state: WorldState,
  proposalId: string,
  accept: boolean
): { ok: boolean; msg: string } {
  if (!Array.isArray(state.incomingProposals)) state.incomingProposals = [];
  const idx = state.incomingProposals.findIndex((p) => p.id === proposalId);
  if (idx === -1) return { ok: false, msg: 'Teklif süresi dolmuş veya bulunamadı.' };
  const prop = state.incomingProposals[idx];
  state.incomingProposals.splice(idx, 1);

  const player = state.nations[state.playerNationId];
  const sender = state.nations[prop.fromNationId];
  if (!player || !sender) return { ok: false, msg: 'Devlet bulunamadı.' };

  if (!player.relations[sender.id]) {
    player.relations[sender.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  }
  if (!sender.relations[player.id]) {
    sender.relations[player.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  }
  const rel = player.relations[sender.id];
  const rev = sender.relations[player.id];

  if (prop.type === 'royal_marriage') {
    const ch = player.characters.find((c) => c.id === prop.characterId);
    if (accept) {
      if (!ch || !isMarriageableDynast(ch)) {
        saveWorld(state);
        return { ok: false, msg: 'Bu hanedan üyesi artık evlenemez; teklif düştü.' };
      }
      marryDynast(state, player, ch, sender);
      applyRoyalMarriageTies(state, player, sender, 15);
      player.prestige += 5;
      player.legitimacy = clamp(player.legitimacy + 4, 5, 100);
      // Aynı karakter için bekleyen diğer evlilik tekliflerini kaldır
      state.incomingProposals = state.incomingProposals.filter((p) => !(p.type === 'royal_marriage' && p.characterId === ch.id));
      state.chronicle.unshift({
        id: `royal_${ch.id}_${state.turn}`,
        year: state.year,
        season: state.season,
        category: 'diplomasi',
        text: `${ch.name}, ${sender.shortName} sarayından ${ch.spouseName} ile evlendi (Hanedan Evliliği).`,
      });
      saveWorld(state);
      return { ok: true, msg: `${ch.name} ile ${ch.spouseName} evlendi. ${sender.shortName} ile ilişki +15.` };
    }
    rel.score = clamp(rel.score - 5, -100, 100);
    rev.score = clamp(rev.score - 5, -100, 100);
    saveWorld(state);
    return { ok: true, msg: `${sender.shortName} evlilik teklifi reddedildi.` };
  }

  if (prop.type === 'trade_agreement') {
    if (accept) {
      rel.tradeAgreement = true;
      rev.tradeAgreement = true;
      rel.embargo = false;
      rev.embargo = false;
      rel.score = clamp(rel.score + 8, -100, 100);
      rev.score = rel.score;
      recalcAllBudgets(state);
      saveWorld(state);
      return { ok: true, msg: `${sender.shortName} ile ticaret antlaşması imzalandı.` };
    }
    rel.score = clamp(rel.score - 4, -100, 100);
    rev.score = rel.score;
    saveWorld(state);
    return { ok: true, msg: `${sender.shortName} ticaret teklifi reddedildi.` };
  }

  if (prop.type === 'alliance') {
    if (accept && !canFormAlliance(player, sender).ok) {
      return { ok: false, msg: canFormAlliance(player, sender).reason ?? 'İttifak sınırı.' };
    }
    if (accept) {
      rel.alliance = true;
      rev.alliance = true;
      rel.militaryAccess = true;
      rev.militaryAccess = true;
      rel.score = clamp(rel.score + 10, -100, 100);
      rev.score = rel.score;
      state.chronicle.unshift({
        id: `ally_prop_${sender.id}_${Date.now()}`,
        year: state.year,
        season: state.season,
        category: 'diplomasi',
        text: `${sender.shortName} ile savunma ittifakı kuruldu.`,
      });
      saveWorld(state);
      return { ok: true, msg: `${sender.shortName} ile savunma ittifakı kuruldu.` };
    }
    rel.score = clamp(rel.score - 6, -100, 100);
    rev.score = rel.score;
    saveWorld(state);
    return { ok: true, msg: `${sender.shortName} ittifak teklifi reddedildi.` };
  }

  if (prop.type === 'non_aggression') {
    if (accept) {
      const endY = state.year + 5;
      rel.nonAggressionUntilYear = endY;
      rev.nonAggressionUntilYear = endY;
      saveWorld(state);
      return { ok: true, msg: `${sender.shortName} ile ${endY} yılına kadar saldırmazlık paktı imzalandı.` };
    }
    saveWorld(state);
    return { ok: true, msg: `${sender.shortName} saldırmazlık teklifi reddedildi.` };
  }

  if (prop.type === 'peace_offer' && prop.warId && prop.peaceTerms) {
    if (accept) {
      return executePeaceTreaty(state, prop.warId, player.id, prop.peaceTerms);
    }
    saveWorld(state);
    return { ok: true, msg: `${sender.shortName} barış teklifi reddedildi; savaş devam ediyor.` };
  }

  if (prop.type === 'call_to_arms' && prop.targetEnemyId) {
    const enemyWar = state.wars.find(
      (w) =>
        (w.attackerId === prop.targetEnemyId && w.defenderId === sender.id) ||
        (w.defenderId === prop.targetEnemyId && w.attackerId === sender.id)
    );
    if (accept && enemyWar) {
      if (enemyWar.defenderId === sender.id) {
        enemyWar.defenderAllies = Array.from(new Set([...(enemyWar.defenderAllies ?? []), player.id]));
      } else {
        enemyWar.attackerAllies = Array.from(new Set([...(enemyWar.attackerAllies ?? []), player.id]));
      }
      player.prestige += 6;
      saveWorld(state);
      return { ok: true, msg: `Müttefik çağrısına uyuldu; ${sender.shortName} safında savaşa girildi!` };
    }
    rel.alliance = false;
    rev.alliance = false;
    rel.guarantee = false;
    rel.score = clamp(rel.score - 30, -100, 100);
    rev.score = rel.score;
    player.prestige = Math.max(0, player.prestige - 12);
    saveWorld(state);
    return { ok: true, msg: `Çağrı reddedildi: ${sender.shortName} ittifakı bozuldu (-12 prestij).` };
  }

  if (prop.type === 'coalition_ultimatum') {
    if (accept) {
      const pay = Math.min(player.treasury, 160);
      player.treasury -= pay;
      sender.treasury += pay;
      player.threat = Math.max(0, (player.threat ?? 0) - 22);
      for (const n of Object.values(state.nations)) {
        if (n.coalitionAgainstId === player.id) n.coalitionAgainstId = null;
      }
      recalcAllBudgets(state);
      saveWorld(state);
      return { ok: true, msg: `Koalisyon ültimatomu kabul edildi (-${pay}A, tehdit -22). Denge koalisyonu dağıldı.` };
    }
    return declareWarWithCasusBelli(state, sender.id, player.id, 'coalition_war', true);
  }

  if (prop.type === 'colonial_crisis' && prop.colonyId) {
    const col = state.colonies?.[prop.colonyId];
    if (col) {
      if (accept) {
        if (col.ownerId === player.id) {
          col.ownerId = sender.id;
          col.progress = Math.max(col.progress, col.rivalProgress ?? 50);
        }
        col.rivalOwnerId = null;
        col.rivalProgress = 0;
        col.crisisTension = 0;
        player.treasury += 140;
        rel.truceUntilYear = state.year + 4;
        rev.truceUntilYear = state.year + 4;
        rel.score = clamp(rel.score + 10, -100, 100);
        rev.score = rel.score;
        recalcAllBudgets(state);
        saveWorld(state);
        return { ok: true, msg: `${col.name} krizinde diplomatik anlaşma sağlandı (+140A tazminat, 4 yıl ateşkes).` };
      }
      col.crisisTension = 0;
      if (!isAtWar(state, player.id, sender.id)) {
        return declareWarWithCasusBelli(state, player.id, sender.id, 'colonial_rivalry', true);
      }
      saveWorld(state);
      return { ok: true, msg: `${col.name} talebi reddedildi.` };
    }
  }

  saveWorld(state);
  return { ok: true, msg: 'Teklif yanıtlandı.' };
}

export function diplomaticAction(
  state: WorldState,
  targetNationId: string,
  action: DiplomaticActionType
): { ok: boolean; msg: string } {
  const player = state.nations[state.playerNationId];
  const target = state.nations[targetNationId];
  if (!target || target.id === player.id) return { ok: false, msg: 'Geçersiz hedef devlet.' };

  if (!player.relations[target.id]) {
    player.relations[target.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  }
  if (!target.relations[player.id]) {
    target.relations[player.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  }
  const rel = player.relations[target.id];
  const rev = target.relations[player.id];

  if (action === 'declare_war') {
    return declareWarWithCasusBelli(state, player.id, target.id, 'unprovoked_aggression', true);
  }

  if (action === 'make_peace') {
    const warInfo = getNationActiveWar(state, player.id, target.id);
    if (!warInfo) return { ok: false, msg: 'Aktif savaş bulunamadı.' };
    return executePeaceTreaty(state, warInfo.war.id, player.id, {
      demandProvinceIds: [],
      warReparations: false,
      goldIndemnity: 0,
      tradeConcession: false,
      humiliate: false,
      enforceReform: false,
    });
  }

  const ord = spendOrder(player, 1);
  if (!ord.ok) return ord;

  if (action === 'improve_relations') {
    const cost = 40;
    if (player.treasury < cost) {
      player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
      return { ok: false, msg: `Yetersiz hazine (${cost}A gerekli).` };
    }
    player.treasury -= cost;
    const dipCap = Math.min(24, 14 + Math.round((player.characters.find((c) => c.cabinetSlot === 'foreign')?.diplomacy ?? 5) * 0.8));
    rel.score = clamp(rel.score + dipCap, -100, 100);
    rev.score = rel.score;
    saveWorld(state);
    return { ok: true, msg: `${target.shortName} ile ilişkiler geliştirildi (+${dipCap}, yeni puan: ${rel.score}).` };
  }

  if (action === 'trade_agreement') {
    if (!rel.tradeAgreement) {
      const check = getDiplomaticAgreementBreakdown(state, player, target, 'trade_agreement');
      if (!check.willAccept) {
        player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
        return { ok: false, msg: `${target.shortName} ticaret antlaşmasını reddetti (Skor: ${check.score}).` };
      }
    }
    rel.tradeAgreement = !rel.tradeAgreement;
    rev.tradeAgreement = rel.tradeAgreement;
    if (rel.tradeAgreement) {
      rel.embargo = false;
      rev.embargo = false;
      rel.score = clamp(rel.score + 8, -100, 100);
      rev.score = rel.score;
    }
    recalcAllBudgets(state);
    saveWorld(state);
    return { ok: true, msg: `${target.shortName}: Ticaret antlaşması ${rel.tradeAgreement ? 'imzalandı' : 'feshedildi'}.` };
  }

  if (action === 'military_access') {
    if (!rel.militaryAccess) {
      const check = getDiplomaticAgreementBreakdown(state, player, target, 'military_access');
      if (!check.willAccept) {
        player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
        return { ok: false, msg: `${target.shortName} askeri geçiş iznini reddetti (Skor: ${check.score}).` };
      }
    }
    rel.militaryAccess = !rel.militaryAccess;
    rev.militaryAccess = rel.militaryAccess;
    if (rel.militaryAccess) {
      rel.score = clamp(rel.score + 4, -100, 100);
      rev.score = rel.score;
    } else {
      rel.score = clamp(rel.score - 6, -100, 100);
      rev.score = rel.score;
    }
    state.chronicle.unshift({
      id: `milacc_${target.id}_${Date.now()}`,
      year: state.year,
      season: state.season,
      category: 'diplomasi',
      text: `${target.shortName} ile karşılıklı askeri geçiş antlaşması ${rel.militaryAccess ? 'imzalandı' : 'iptal edildi'}.`,
    });
    saveWorld(state);
    return {
      ok: true,
      msg: `${target.shortName}: Askeri geçiş izni ${rel.militaryAccess ? 'sağlandı (ordularınız topraklarından yürüyebilir)' : 'kaldırıldı'}.`,
    };
  }

  if (action === 'alliance') {
    if (!rel.alliance) {
      if (isAtWar(state, player.id, target.id)) {
        player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
        return { ok: false, msg: 'Savaş halindeki devletle ittifak kurulamaz.' };
      }
      const capChk = canFormAlliance(player, target);
      if (!capChk.ok) {
        player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
        return { ok: false, msg: capChk.reason ?? 'İttifak sınırı.' };
      }
      const check = getDiplomaticAgreementBreakdown(state, player, target, 'alliance');
      if (!check.willAccept) {
        player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
        return { ok: false, msg: `${target.shortName} ittifak teklifini reddetti (Kabul puanı: ${check.score}).` };
      }
    }
    rel.alliance = !rel.alliance;
    rev.alliance = rel.alliance;
    if (rel.alliance) {
      rel.militaryAccess = true;
      rev.militaryAccess = true;
    } else {
      rel.score = clamp(rel.score - 20, -100, 100);
      rev.score = rel.score;
    }
    state.chronicle.unshift({
      id: `ally_${target.id}_${Date.now()}`,
      year: state.year,
      season: state.season,
      category: 'diplomasi',
      text: `${target.shortName} ile ittifak ${rel.alliance ? 'kuruldu' : 'bozuldu'}.`,
    });
    saveWorld(state);
    return { ok: true, msg: `${target.shortName}: İttifak ${rel.alliance ? 'kuruldu' : 'bozuldu'}.` };
  }

  if (action === 'non_aggression') {
    const active = !!rel.nonAggressionUntilYear && state.year < rel.nonAggressionUntilYear;
    if (active) {
      player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
      return { ok: false, msg: `${rel.nonAggressionUntilYear} yılına kadar saldırmazlık paktı zaten geçerli.` };
    }
    const check = getDiplomaticAgreementBreakdown(state, player, target, 'non_aggression');
    if (!check.willAccept) {
      player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
      return { ok: false, msg: `${target.shortName} saldırmazlık paktını reddetti (Puan: ${check.score}).` };
    }
    const until = state.year + 5;
    rel.nonAggressionUntilYear = until;
    rev.nonAggressionUntilYear = until;
    rel.score = clamp(rel.score + 6, -100, 100);
    rev.score = rel.score;
    saveWorld(state);
    return { ok: true, msg: `${target.shortName} ile ${until} yılına kadar saldırmazlık paktı imzalandı.` };
  }

  if (action === 'guarantee') {
    if (!rel.guarantee) {
      const check = getDiplomaticAgreementBreakdown(state, player, target, 'guarantee');
      if (!check.willAccept) {
        player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
        return { ok: false, msg: `${target.shortName} garantörlük teklifini kabul etmedi (Puan: ${check.score}).` };
      }
      rel.guarantee = true;
      rel.score = clamp(rel.score + 10, -100, 100);
      rev.score = rel.score;
      state.chronicle.unshift({
        id: `guar_${target.id}_${Date.now()}`,
        year: state.year,
        season: state.season,
        category: 'diplomasi',
        text: `${target.shortName} devletinin bağımsızlığı güvence altına alındı.`,
      });
      saveWorld(state);
      return { ok: true, msg: `${target.shortName} bağımsızlık garantisi altına alındı.` };
    }
    rel.guarantee = false;
    rel.score = clamp(rel.score - 12, -100, 100);
    rev.score = rel.score;
    saveWorld(state);
    return { ok: true, msg: `${target.shortName} üzerindeki bağımsızlık garantisi kaldırıldı.` };
  }

  if (action === 'join_coalition') {
    if (player.coalitionAgainstId === target.id) {
      player.coalitionAgainstId = null;
      saveWorld(state);
      return { ok: true, msg: `${target.shortName} karşıtı denge koalisyonundan ayrıldınız.` };
    }
    if ((target.threat ?? 0) < THREAT_COALITION_JOIN_THRESHOLD) {
      player.ordersRemaining = (player.ordersRemaining ?? 0) + 1;
      return { ok: false, msg: `Koalisyon kurmak için ${target.shortName} tehdidi en az ${THREAT_COALITION_JOIN_THRESHOLD} olmalı.` };
    }
    player.coalitionAgainstId = target.id;
    state.chronicle.unshift({
      id: `pcoal_${target.id}_${Date.now()}`,
      year: state.year,
      season: state.season,
      category: 'diplomasi',
      text: `${target.shortName} tehdidine karşı Denge Koalisyonuna katıldınız.`,
    });
    saveWorld(state);
    return { ok: true, msg: `${target.shortName} karşıtı Denge Koalisyonuna katıldınız.` };
  }

  if (action === 'embargo') {
    if (rel.embargo && rel.embargoById && rel.embargoById !== player.id) {
      return { ok: false, msg: `Bu ambargoyu ${target.shortName} uyguladı; yalnızca o kaldırabilir. İlişkileri düzeltmek kaldırılmasını sağlar.` };
    }
    rel.embargo = !rel.embargo;
    rev.embargo = rel.embargo;
    rel.embargoById = rev.embargoById = rel.embargo ? player.id : null;
    if (rel.embargo) {
      rel.tradeAgreement = false;
      rev.tradeAgreement = false;
      rel.score = clamp(rel.score - 14, -100, 100);
      rev.score = rel.score;
    }
    recalcAllBudgets(state);
    saveWorld(state);
    return {
      ok: true,
      msg: rel.embargo
        ? `${target.shortName}: Ambargo uygulandı. Varsa ticaret anlaşması iptal oldu; kendi ticaret kapasiteniz %3 düşer, büyük bir devletseniz hedefin kapasitesi %8 düşer.`
        : `${target.shortName}: Ambargo kaldırıldı.`,
    };
  }

  return { ok: false, msg: 'Geçersiz diplomatik hamle.' };
}
