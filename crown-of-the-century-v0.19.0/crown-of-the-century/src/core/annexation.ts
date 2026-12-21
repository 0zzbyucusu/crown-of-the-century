// Crown of the Century — İlhak, bütünleşme, isyan ve uydu devletler.
// Toprak almak kolay, onu sindirmek zor: yeni alınan eyalet yıllarca tam verim vermez,
// huzursuzdur ve isyan edebilir. Bütünleşmemiş toprak çoğaldıkça devlet zorlanır.
import { clamp, getNationProvinces, isAtWar, spendOrder } from './simulation';
import { ActiveWar, CasusBelliId, Nation, Province, WorldState } from './types';

// ───────────────────────── Temel ölçüler ─────────────────────────

export const INTEGRATION_BASE_RATE = 2.4; // mevsim başına (yaklaşık 10 yılda tam bütünleşme)
export const NATIONALISM_YEAR = 1848; // milliyetçilik çağı: yabancı kültür daha zor sindirilir
export const ACCELERATE_COST_GOLD = 60;
export const ACCELERATE_GAIN = 12;
export const ACCELERATE_COOLDOWN = 4; // tur
export const VASSAL_ANNEX_MIN_SEASONS = 40; // 10 yıl
export const VASSAL_ANNEX_GOLD = 150;

export function getIntegration(p: Province): number {
  return typeof p.integration === 'number' ? clamp(p.integration, 0, 100) : 100;
}

export function isIntegrated(p: Province): boolean {
  return getIntegration(p) >= 100;
}

/** Bütünleşmenin vergi ve üretime etkisi (0,4 – 1). */
export function getIntegrationOutputMult(p: Province): number {
  if (p.revolt) return 0.1;
  return 0.4 + 0.6 * (getIntegration(p) / 100);
}

/** Bütünleşmenin asker kaynağına etkisi (0,3 – 1). */
export function getIntegrationManpowerMult(p: Province): number {
  if (p.revolt) return 0;
  return 0.3 + 0.7 * (getIntegration(p) / 100);
}

// Nüfus (kişi); pop büyüklükleri bin kişi cinsindendir
function popOf(p: Province): number {
  return p.pops.reduce((s, x) => s + x.size, 0) * 1000;
}

export function getNationPrimaryCulture(state: WorldState, n: Nation): string {
  return n.acceptedCultures?.[0] ?? state.provinces[n.capitalProvinceId]?.cultureMix?.[0]?.name ?? '';
}

function getNationReligion(state: WorldState, n: Nation): string {
  return state.provinces[n.capitalProvinceId]?.religionMix?.[0]?.name ?? '';
}

export function isAcceptedCultureFor(state: WorldState, n: Nation, p: Province): boolean {
  const dom = p.cultureMix?.[0]?.name ?? '';
  if (!dom) return true;
  const accepted = n.acceptedCultures && n.acceptedCultures.length > 0 ? n.acceptedCultures : [getNationPrimaryCulture(state, n)];
  return accepted.includes(dom);
}

export interface IntegrationRateInfo {
  rate: number; // mevsim başına puan
  seasonsLeft: number | null;
  parts: Array<{ label: string; value: string }>;
  blocked?: string;
}

export function getIntegrationRate(state: WorldState, n: Nation, p: Province): IntegrationRateInfo {
  const parts: IntegrationRateInfo['parts'] = [];
  const cur = getIntegration(p);
  if (cur >= 100) return { rate: 0, seasonsLeft: 0, parts };
  if (p.revolt) return { rate: 0, seasonsLeft: null, parts, blocked: 'İsyan sürerken bütünleşme durur.' };
  if (p.controllerId && p.controllerId !== p.ownerId) return { rate: 0, seasonsLeft: null, parts, blocked: 'İşgal altında bütünleşme durur.' };
  let mult = 1;
  if (isAcceptedCultureFor(state, n, p)) {
    mult *= 1.8;
    parts.push({ label: 'Aynı kültür', value: '×1,8' });
  } else {
    const nat = state.year >= NATIONALISM_YEAR;
    mult *= nat ? 0.55 : 0.8;
    parts.push({ label: nat ? 'Yabancı kültür (milliyetçilik çağı)' : 'Yabancı kültür', value: nat ? '×0,55' : '×0,8' });
  }
  const rel = getNationReligion(state, n);
  if (rel && p.religionMix?.[0]?.name && p.religionMix[0].name !== rel) {
    mult *= 0.85;
    parts.push({ label: 'Farklı din', value: '×0,85' });
  }
  if (p.unrest >= 70) {
    mult *= 0.5;
    parts.push({ label: 'Çok yüksek huzursuzluk', value: '×0,5' });
  } else if (p.unrest >= 50) {
    mult *= 0.75;
    parts.push({ label: 'Yüksek huzursuzluk', value: '×0,75' });
  }
  const stab = 0.7 + (n.stability / 100) * 0.5;
  mult *= stab;
  parts.push({ label: 'İstikrar', value: `×${stab.toFixed(2).replace('.', ',')}` });
  const bur = 0.75 + (n.bureaucracyEfficiency / 100) * 0.5;
  mult *= bur;
  parts.push({ label: 'Bürokrasi', value: `×${bur.toFixed(2).replace('.', ',')}` });
  const police = p.buildings.find((b) => b.id === 'police_station')?.level ?? 0;
  const school = p.buildings.find((b) => b.id === 'school')?.level ?? 0;
  if (police + school > 0) {
    const b = 1 + police * 0.12 + school * 0.06;
    mult *= b;
    parts.push({ label: 'Jandarma ve okul', value: `×${b.toFixed(2).replace('.', ',')}` });
  }
  const rate = Math.round(INTEGRATION_BASE_RATE * mult * 100) / 100;
  return { rate, seasonsLeft: rate > 0 ? Math.ceil((100 - cur) / rate) : null, parts };
}

// ───────────────────────── Toprak devri ─────────────────────────

/** Eyaleti yeni sahibine devreder. Sahibin çekirdek toprağıysa bütünleşme yüksek başlar. */
export function transferProvince(state: WorldState, prov: Province, newOwnerId: string, startIntegration?: number): void {
  const oldOwner = prov.ownerId;
  if (oldOwner === newOwnerId) return;
  const isCore = prov.isCoreOf.includes(newOwnerId);
  prov.ownerId = newOwnerId;
  prov.controllerId = newOwnerId;
  prov.garrison = 0;
  prov.garrisonExtra = 0;
  prov.kazasLost = 0;
  prov.revolt = null;
  prov.formerOwnerId = oldOwner;
  prov.annexedTurn = state.turn;
  prov.integration = typeof startIntegration === 'number' ? clamp(startIntegration, 0, 100) : isCore ? 70 : 0;
  if (!isCore) prov.unrest = clamp(prov.unrest + 14, 0, 100);
}

// ───────────────────────── Aşırı genişleme ─────────────────────────

export function computeOverextension(state: WorldState, n: Nation): number {
  let total = 0;
  let loose = 0;
  for (const p of getNationProvinces(state, n.id)) {
    const pop = popOf(p);
    total += pop;
    loose += pop * (1 - getIntegration(p) / 100);
  }
  return total > 0 ? Math.round((loose / total) * 1000) / 10 : 0;
}

export function getOverextensionOrdersMod(n: Nation): number {
  const oe = n.overextension ?? 0;
  return oe >= 45 ? -2 : oe >= 25 ? -1 : 0;
}

export function getOverextensionStabilityDrift(n: Nation): number {
  const oe = n.overextension ?? 0;
  return oe > 15 ? -Math.round((oe - 15) * 0.03 * 100) / 100 : 0;
}

// ───────────────────────── İsyan ─────────────────────────

function ownerArmyMenIn(state: WorldState, p: Province): number {
  let men = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId !== p.ownerId || a.provinceId !== p.id || a.frontId || a.march) continue;
    for (const r of a.regiments) men += r.manpower;
  }
  return men;
}

function chronicle(state: WorldState, id: string, text: string) {
  state.chronicle.unshift({ id: `${id}_${state.turn}`, year: state.year, season: state.season, category: 'toplum', text });
}

function touchesPlayer(state: WorldState, ...ids: Array<string | null | undefined>): boolean {
  return ids.some((x) => x === state.playerNationId);
}

function tickRevolts(state: WorldState, n: Nation, provs: Province[]) {
  for (const p of provs) {
    if (p.controllerId && p.controllerId !== p.ownerId) continue;
    const integ = getIntegration(p);
    if (!p.revolt) {
      if (p.isCapital || p.id === n.capitalProvinceId) continue;
      if (integ >= 70 || p.unrest < 65) continue;
      if (typeof p.revoltCalmUntilTurn === 'number' && state.turn < p.revoltCalmUntilTurn) continue;
      const foreign = !isAcceptedCultureFor(state, n, p);
      let chance = 0.03 + (p.unrest - 65) * 0.004 + (foreign ? 0.03 : 0) + (integ < 30 ? 0.02 : 0);
      if (ownerArmyMenIn(state, p) >= 5000) chance *= 0.3;
      if (Math.random() >= chance) continue;
      const support = p.formerOwnerId && p.formerOwnerId !== n.id && getNationProvinces(state, p.formerOwnerId).length > 0 ? p.formerOwnerId : null;
      p.revolt = { startTurn: state.turn, seasons: 0, rebels: Math.max(1500, Math.round(popOf(p) * 0.003)), supportId: support };
      if (touchesPlayer(state, n.id, support)) {
        const sup = support ? ` İsyancılar ${state.nations[support]?.shortName} yönetimine dönmek istiyor.` : '';
        chronicle(state, `revolt_${p.id}`, `${p.name} ayaklandı: ${p.revolt.rebels.toLocaleString('tr-TR')} isyancı.${sup} Bastırmak için bölgeye ordu gönderin.`);
      }
      continue;
    }
    // Süren isyan
    const rv = p.revolt;
    rv.seasons += 1;
    const armyMen = ownerArmyMenIn(state, p);
    const power = Math.max(0, p.garrison ?? 0) + armyMen;
    if (power >= rv.rebels * 1.2) {
      p.garrison = Math.max(0, Math.round((p.garrison ?? 0) - rv.rebels * 0.25));
      if (armyMen > 0) {
        for (const a of Object.values(state.armies)) {
          if (a.ownerId !== p.ownerId || a.provinceId !== p.id || a.frontId || a.march) continue;
          for (const r of a.regiments) r.manpower = Math.max(0, Math.round(r.manpower * 0.96));
        }
      }
      for (const pop of p.pops) pop.radicalism = clamp(pop.radicalism - 12, 2, 95);
      p.integration = clamp(integ - 6, 0, 100);
      p.revolt = null;
      p.revoltCalmUntilTurn = state.turn + 10;
      if (touchesPlayer(state, n.id, rv.supportId)) chronicle(state, `revolt_end_${p.id}`, `${p.name} isyanı bastırıldı (${rv.seasons} mevsim). Bölge sessiz ama kırgın.`);
      continue;
    }
    rv.rebels = Math.round(rv.rebels * 1.08);
    p.garrison = Math.max(0, Math.round((p.garrison ?? 0) * 0.8));
    const supporter = rv.supportId ? state.nations[rv.supportId] : null;
    const supporterAlive = !!supporter && getNationProvinces(state, supporter.id).length > 0;
    if (rv.seasons >= 6 && supporterAlive && supporter!.id !== n.id) {
      // Eyalet eski sahibine katılır
      transferProvince(state, p, supporter!.id, 85);
      p.unrest = clamp(p.unrest - 20, 0, 100);
      for (const pop of p.pops) pop.radicalism = clamp(pop.radicalism - 20, 2, 95);
      if (touchesPlayer(state, n.id, supporter!.id)) {
        chronicle(state, `secede_${p.id}`, `${p.name} isyanı başarıya ulaştı: eyalet ${n.shortName} yönetiminden ayrılıp ${supporter!.shortName} yönetimine katıldı.`);
      }
      continue;
    }
    if (rv.seasons >= 8) {
      for (const pop of p.pops) pop.radicalism = clamp(pop.radicalism - 10, 2, 95);
      p.integration = clamp(integ - 10, 0, 100);
      p.revolt = null;
      p.revoltCalmUntilTurn = state.turn + 10;
      if (touchesPlayer(state, n.id)) chronicle(state, `revolt_fade_${p.id}`, `${p.name} isyanı tükenip dağıldı; bölge harap.`);
    }
  }
}

// ───────────────────────── Uydu devletler ─────────────────────────

export function getVassals(state: WorldState, overlordId: string): Nation[] {
  return Object.values(state.nations).filter((v) => v.overlordId === overlordId && getNationProvinces(state, v.id).length > 0);
}

function warSideOf(w: ActiveWar, id: string): 'attacker' | 'defender' | null {
  if (w.attackerId === id || w.attackerAllies?.includes(id)) return 'attacker';
  if (w.defenderId === id || w.defenderAllies?.includes(id)) return 'defender';
  return null;
}

function tickVassal(state: WorldState, v: Nation) {
  const o = v.overlordId ? state.nations[v.overlordId] : null;
  if (!o || getNationProvinces(state, o.id).length === 0 || getNationProvinces(state, v.id).length === 0) {
    v.overlordId = null;
    return;
  }
  // Haraç: vergi gelirinin %15'i
  const gross = v.lastBudget?.grossTax ?? (v.lastBudget?.landTax ?? 0) + (v.lastBudget?.consumptionTax ?? 0) + (v.lastBudget?.incomeTax ?? 0);
  const tribute = Math.max(0, Math.min(Math.max(0, v.treasury), Math.round(gross * 0.15)));
  if (tribute > 0) {
    v.treasury -= tribute;
    o.treasury += tribute;
  }
  // Savaşlar: uydu, metbuunun savaşlarına onun tarafında katılır; uyduya saldırana metbu da karşı koyar
  const alliedWithAny = (nid: string, ids: string[]) => ids.some((x) => !!state.nations[nid]?.relations[x]?.alliance);
  for (const w of state.wars) {
    const oSide = warSideOf(w, o.id);
    const vSide = warSideOf(w, v.id);
    if (oSide && !vSide) {
      const enemy = oSide === 'attacker' ? w.defenderId : w.attackerId;
      if (enemy === v.id) continue;
      // Uydu, müttefiki olan bir devlete karşı savaşa sokulmaz
      const enemySide = oSide === 'attacker' ? [w.defenderId, ...(w.defenderAllies ?? [])] : [w.attackerId, ...(w.attackerAllies ?? [])];
      if (alliedWithAny(v.id, enemySide)) continue;
      if (oSide === 'attacker') w.attackerAllies = Array.from(new Set([...(w.attackerAllies ?? []), v.id]));
      else w.defenderAllies = Array.from(new Set([...(w.defenderAllies ?? []), v.id]));
    } else if (vSide === 'defender' && !oSide && w.defenderId === v.id) {
      if (alliedWithAny(o.id, [w.attackerId, ...(w.attackerAllies ?? [])])) continue;
      w.defenderAllies = Array.from(new Set([...(w.defenderAllies ?? []), o.id]));
    }
  }
  // Bağımsızlık: metbu ağır yenilgideyken kötü ilişkili uydu kopabilir
  const rel = v.relations[o.id]?.score ?? 0;
  const oLosing = state.wars.some((w) => {
    const s = warSideOf(w, o.id);
    if (!s) return false;
    const fav = s === 'attacker' ? w.warScore : -w.warScore;
    return fav <= -40;
  });
  if (rel <= -30 && oLosing && Math.random() < 0.15) {
    v.overlordId = null;
    if (touchesPlayer(state, v.id, o.id)) chronicle(state, `vassal_free_${v.id}`, `${v.shortName}, ${o.shortName} metbuluğunu tanımayı reddetti ve bağımsızlığını ilan etti.`);
  }
}

// ───────────────────────── Mevsim işleyişi ─────────────────────────

export function tickAnnexation(state: WorldState): void {
  for (const n of Object.values(state.nations)) {
    const provs = getNationProvinces(state, n.id);
    if (provs.length === 0) continue;
    for (const p of provs) {
      if (typeof p.integration !== 'number') p.integration = 100;
      if (p.integration >= 100) continue;
      const info = getIntegrationRate(state, n, p);
      p.integration = clamp(Math.round((p.integration + info.rate) * 10) / 10, 0, 100);
      if (p.integration >= 100 && !p.isCoreOf.includes(n.id)) {
        p.isCoreOf = [...p.isCoreOf, n.id];
        if (n.id === state.playerNationId) chronicle(state, `core_${p.id}`, `${p.name} artık devletin asli toprağı sayılıyor: tam bütünleşme tamamlandı.`);
      }
    }
    // Bölgede duran ordu (sıkıyönetim) yeni toprağı yatıştırır
    for (const p of provs) {
      if (getIntegration(p) >= 100 || p.revolt) continue;
      if (ownerArmyMenIn(state, p) >= 5000) for (const pop of p.pops) pop.radicalism = clamp(pop.radicalism - 1.5, 2, 95);
    }
    tickRevolts(state, n, provs);
    n.overextension = computeOverextension(state, n);
    const drift = getOverextensionStabilityDrift(n);
    if (drift < 0) n.stability = clamp(Math.round((n.stability + drift) * 10) / 10, 0, 100);
    if (n.overlordId) tickVassal(state, n);
  }
}

// ───────────────────────── Oyuncu eylemleri ─────────────────────────

export function canAccelerateIntegration(state: WorldState, p: Province): { ok: boolean; reason?: string } {
  const n = state.nations[state.playerNationId];
  if (!n || p.ownerId !== n.id) return { ok: false, reason: 'Eyalet sizin değil.' };
  if (getIntegration(p) >= 100) return { ok: false, reason: 'Eyalet zaten tam bütünleşmiş.' };
  if (p.revolt) return { ok: false, reason: 'İsyan sürerken olmaz.' };
  if (p.controllerId && p.controllerId !== p.ownerId) return { ok: false, reason: 'İşgal altında olmaz.' };
  if (typeof p.integrationActionTurn === 'number' && state.turn - p.integrationActionTurn < ACCELERATE_COOLDOWN) {
    return { ok: false, reason: `Valilik yeni değişti; ${ACCELERATE_COOLDOWN - (state.turn - p.integrationActionTurn)} tur sonra yeniden.` };
  }
  if (n.treasury < ACCELERATE_COST_GOLD) return { ok: false, reason: `${ACCELERATE_COST_GOLD}A gerekli.` };
  return { ok: true };
}

export function accelerateIntegration(state: WorldState, provinceId: string): { ok: boolean; msg: string } {
  const p = state.provinces[provinceId];
  if (!p) return { ok: false, msg: 'Eyalet bulunamadı.' };
  const chk = canAccelerateIntegration(state, p);
  if (!chk.ok) return { ok: false, msg: chk.reason ?? 'Olmaz.' };
  const n = state.nations[state.playerNationId];
  const ord = spendOrder(n, 1);
  if (!ord.ok) return ord;
  n.treasury -= ACCELERATE_COST_GOLD;
  p.integration = clamp(getIntegration(p) + ACCELERATE_GAIN, 0, 100);
  p.integrationActionTurn = state.turn;
  for (const pop of p.pops) pop.radicalism = clamp(pop.radicalism - 6, 2, 95);
  return { ok: true, msg: `${p.name}: yeni vali ve yerel eşraf uzlaşması — bütünleşme +${ACCELERATE_GAIN} (-1 Emir, -${ACCELERATE_COST_GOLD}A).` };
}

export function canAnnexVassal(state: WorldState, vassalId: string): { ok: boolean; reason?: string } {
  const n = state.nations[state.playerNationId];
  const v = state.nations[vassalId];
  if (!n || !v || v.overlordId !== n.id) return { ok: false, reason: 'Bu devlet uydunuz değil.' };
  const since = typeof v.vassalSinceTurn === 'number' ? state.turn - v.vassalSinceTurn : 0;
  if (since < VASSAL_ANNEX_MIN_SEASONS) return { ok: false, reason: `Uydu ilişkisi en az ${VASSAL_ANNEX_MIN_SEASONS / 4} yıl sürmeli (kalan ${Math.ceil((VASSAL_ANNEX_MIN_SEASONS - since) / 4)} yıl).` };
  if ((v.relations[n.id]?.score ?? 0) < 30) return { ok: false, reason: 'Uydunun size bakışı en az +30 olmalı.' };
  if (isAtWar(state, n.id, v.id)) return { ok: false, reason: 'Savaş halindesiniz.' };
  if (n.treasury < VASSAL_ANNEX_GOLD) return { ok: false, reason: `${VASSAL_ANNEX_GOLD}A gerekli.` };
  if ((n.ordersRemaining ?? 0) < 2) return { ok: false, reason: '2 emir gerekli.' };
  return { ok: true };
}

export function annexVassal(state: WorldState, vassalId: string): { ok: boolean; msg: string } {
  const chk = canAnnexVassal(state, vassalId);
  if (!chk.ok) return { ok: false, msg: chk.reason ?? 'Olmaz.' };
  const n = state.nations[state.playerNationId];
  const v = state.nations[vassalId];
  const ord = spendOrder(n, 2);
  if (!ord.ok) return ord;
  n.treasury -= VASSAL_ANNEX_GOLD;
  const provs = getNationProvinces(state, v.id);
  for (const p of provs) transferProvince(state, p, n.id, 50);
  for (const [aid, a] of Object.entries(state.armies)) if (a.ownerId === v.id) delete state.armies[aid];
  v.overlordId = null;
  n.threat = clamp((n.threat ?? 0) + 4 + provs.length * 2, 0, 100);
  chronicle(state, `vassal_annex_${v.id}`, `${v.name} barışçıl yoldan ${n.shortName} devletine katıldı (${provs.length} eyalet).`);
  return { ok: true, msg: `${v.shortName} ilhak edildi: ${provs.length} eyalet, bütünleşme %50'den başlıyor (-2 Emir, -${VASSAL_ANNEX_GOLD}A).` };
}

// ───────────────────────── Barış kuralları ─────────────────────────

const CB_PROVINCE_CAP: Record<CasusBelliId, number> = {
  border_claim: 2,
  trade_dispute: 1,
  colonial_rivalry: 1,
  regime_liberation: 0,
  unprovoked_aggression: 3,
  coalition_war: 1,
};

/** Savaş gerekçesine göre barışta alınabilecek (kazananın çekirdeği olmayan) eyalet sayısı. */
export function getPeaceProvinceCap(war: ActiveWar, winnerId: string): { cap: number; label: string } {
  const onAtt = war.attackerId === winnerId || !!war.attackerAllies?.includes(winnerId);
  if (!onAtt) return { cap: 2, label: 'Savunma savaşı' };
  const cb = war.casusBelliId;
  if (!cb) return { cap: 2, label: 'Savaş gerekçesi' };
  const labels: Record<CasusBelliId, string> = {
    border_claim: 'Sınır iddiası',
    trade_dispute: 'Ticaret ihtilafı',
    colonial_rivalry: 'Nüfuz rekabeti',
    regime_liberation: 'Rejim müdahalesi',
    unprovoked_aggression: 'Gerekçesiz savaş (fetih)',
    coalition_war: 'Koalisyon savaşı',
  };
  return { cap: CB_PROVINCE_CAP[cb] ?? 2, label: labels[cb] ?? 'Savaş gerekçesi' };
}

function sideIds(war: ActiveWar, winnerId: string): Set<string> {
  const onAtt = war.attackerId === winnerId || !!war.attackerAllies?.includes(winnerId);
  return new Set(onAtt ? [war.attackerId, ...(war.attackerAllies ?? [])] : [war.defenderId, ...(war.defenderAllies ?? [])]);
}

export function getAnnexAllEligibility(state: WorldState, war: ActiveWar, winnerId: string, loserId: string, warFavorScore: number): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const provs = getNationProvinces(state, loserId);
  const side = sideIds(war, winnerId);
  if (provs.length === 0) reasons.push('Rakibin toprağı yok.');
  if (provs.length > 4) reasons.push(`Rakip çok büyük (${provs.length} eyalet): en çok 4 eyaletli devlet tek barışla ilhak edilebilir.`);
  const free = provs.filter((p) => !side.has(p.controllerId ?? p.ownerId));
  if (free.length > 0) reasons.push(`Bütün eyaletleri işgal edilmeli (işgal dışı: ${free.map((p) => p.name).join(', ')}).`);
  if (warFavorScore < 75) reasons.push(`Savaş skoru en az +75 olmalı (şu an ${warFavorScore >= 0 ? '+' : ''}${Math.round(warFavorScore)}).`);
  if (state.nations[loserId]?.overlordId && state.nations[loserId]?.overlordId !== winnerId) reasons.push('Rakip başka bir devletin uydusu.');
  return { ok: reasons.length === 0, reasons };
}

export function getVassalizeEligibility(state: WorldState, war: ActiveWar, winnerId: string, loserId: string, warFavorScore: number): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const winner = state.nations[winnerId];
  const loser = state.nations[loserId];
  if (!winner || !loser) return { ok: false, reasons: ['Taraf bulunamadı.'] };
  if (winner.overlordId) reasons.push('Uydu devlet kendine uydu edinemez.');
  if (loser.overlordId) reasons.push('Rakip zaten bir uydu.');
  if (getVassals(state, loserId).length > 0) reasons.push('Kendi uyduları olan devlet uydu yapılamaz.');
  const cap = loser.capitalProvinceId ? state.provinces[loser.capitalProvinceId] : null;
  const capTaken = !!cap && sideIds(war, winnerId).has(cap.controllerId ?? cap.ownerId);
  if (warFavorScore < 50) reasons.push(`Savaş skoru en az +50 olmalı (şu an ${warFavorScore >= 0 ? '+' : ''}${Math.round(warFavorScore)}).`);
  else if (!capTaken && warFavorScore < 70) reasons.push('Başkenti işgal edin ya da skoru +70\'e çıkarın.');
  return { ok: reasons.length === 0, reasons };
}
