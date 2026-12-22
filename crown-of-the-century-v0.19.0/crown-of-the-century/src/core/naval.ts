import { getTraitMods } from './traits';
// Crown of the Century — Donanma: deniz bölgelerindeki filolar, gemi kuşakları, tersane,
// mevsimlerce süren deniz muharebeleri, bölgeye dayalı abluka ve konvoyla çıkarma.
// Kara cepheleri gibi oyunu durdurmaz: her deniz cephesinde mevsim başına bir taktik seçilir (1 emir).
import { getProvinceZones, getZoneCoastProvinces, getZoneNeighbors, SEA_ZONE_BY_ID, STRAITS, SUEZ_YEAR } from './data/seaZones';
import { isFriendlyGround, landArmy } from './fronts';
import { addContributionSplit } from './alliances';
import { clamp, getNationProvinces, getNationTechModifiers, getShipCostMult, isAtWar, SHIP_COSTS, spendOrder } from './simulation';
import {
  ActiveWar,
  NavalFront,
  NavalSeasonReport,
  NavalTacticId,
  Nation,
  Province,
  ShipClass,
  Squadron,
  StrategicArmy,
  WarshipClass,
  WorldState,
} from './types';

// ───────────────────────── Sabitler ─────────────────────────

export const WARSHIP_CLASSES: WarshipClass[] = ['frigate', 'steam_frigate', 'ironclad', 'dreadnought'];
export const SHIP_CLASSES: ShipClass[] = [...WARSHIP_CLASSES, 'transport'];
export const WARSHIP_GEN: Record<WarshipClass, number> = { frigate: 1, steam_frigate: 2, ironclad: 3, dreadnought: 4 };

export const MERCHANT_COST = 40;
export const MERCHANT_UPKEEP = 0.4;
export const MERCHANT_INCOME = 1.2;
export const MERCHANT_PER_PORT = 4;
export const REFIT_COST_SHARE = 0.5;
export const REFIT_SEASONS = 2;
export const NAVAL_TACTICS: NavalTacticId[] = ['naval_line', 'naval_close', 'naval_evade'];

export const NAVAL_TACTIC_META: Record<NavalTacticId, { label: string; summary: string }> = {
  naval_line: {
    label: 'Hat Düzeni',
    summary: 'Gemiler tek sıra halinde borda ateşi açar. Dengeli; yakın dövüşe girmeye çalışan düşmanı cezalandırır.',
  },
  naval_close: {
    label: 'Yakın Dövüş',
    summary: 'Düşman hattına dalıp gemi gemiye çarpışma: iki taraf da çok gemi kaybeder, sonuç hızlı alınır. Kaçmaya çalışanı yakalar.',
  },
  naval_evade: {
    label: 'Çatışmadan Kaçın',
    summary: 'Filo mesafeyi korur ve çekilmeye çalışır: kayıp az, buharlı gemilerle kaçma şansı yüksek. Bölgeyi düşmana bırakır.',
  },
};

// Taktik karşılıkları: satırdaki, sütundakine karşı %20 üstünlük kazanır
const NAVAL_COUNTER: Record<NavalTacticId, NavalTacticId> = {
  naval_line: 'naval_close',
  naval_close: 'naval_evade',
  naval_evade: 'naval_line',
};

export function emptyShips(): Record<ShipClass, number> {
  return { frigate: 0, steam_frigate: 0, ironclad: 0, dreadnought: 0, transport: 0 };
}

export function normalizeShips(s: Partial<Record<ShipClass, number>> | undefined): Record<ShipClass, number> {
  const out = emptyShips();
  if (s) for (const c of SHIP_CLASSES) out[c] = Math.max(0, Math.round(s[c] ?? 0));
  return out;
}

export function getShipLabel(c: ShipClass | 'merchant'): string {
  return c === 'merchant' ? 'Ticaret Gemisi' : SHIP_COSTS[c].label;
}

export function isShipUnlocked(nation: Nation, c: ShipClass | 'merchant'): boolean {
  if (c === 'merchant') return true;
  const req = SHIP_COSTS[c].reqTech;
  return !req || nation.unlockedTechs.includes(req);
}

export function getBestWarshipClass(nation: Nation): WarshipClass {
  let best: WarshipClass = 'frigate';
  for (const c of WARSHIP_CLASSES) if (isShipUnlocked(nation, c)) best = c;
  return best;
}

export function getTransportCapacity(nation: Nation | undefined): number {
  return nation?.unlockedTechs.includes('screw_propeller') ? 750 : 500;
}

export function warshipCount(ships: Record<ShipClass, number>): number {
  return WARSHIP_CLASSES.reduce((s, c) => s + (ships[c] ?? 0), 0);
}

export function rawWarPower(ships: Record<ShipClass, number>): number {
  return WARSHIP_CLASSES.reduce((s, c) => s + (ships[c] ?? 0) * SHIP_COSTS[c].power, 0);
}

export function getSquadronPower(state: WorldState, sq: Squadron): number {
  const n = state.nations[sq.ownerId];
  const tech = n ? getNationTechModifiers(n).naval + getTraitMods(n).navalPower : 0;
  return Math.round(rawWarPower(sq.ships) * (1 + tech / 100) * (0.5 + clamp(sq.morale, 0, 100) / 200));
}

export function getSquadronSpeed(state: WorldState, sq: Squadron): number {
  const n = state.nations[sq.ownerId];
  const steam = !!n?.unlockedTechs.includes('screw_propeller');
  return steam && sq.ships.frigate === 0 ? 2 : 1;
}

export function squadronShipCount(sq: Squadron): number {
  return SHIP_CLASSES.reduce((s, c) => s + (sq.ships[c] ?? 0), 0);
}

// ───────────────────────── Erişim yardımcıları ─────────────────────────

export function getSquadrons(state: WorldState): Squadron[] {
  if (!state.squadrons) state.squadrons = {};
  return Object.values(state.squadrons);
}

export function getNationSquadrons(state: WorldState, nationId: string): Squadron[] {
  return getSquadrons(state).filter((s) => s.ownerId === nationId);
}

export function getNavalFronts(state: WorldState): NavalFront[] {
  if (!Array.isArray(state.navalFronts)) state.navalFronts = [];
  return state.navalFronts;
}

function chronicle(state: WorldState, text: string, id = 'naval') {
  state.chronicle.unshift({ id: `${id}_${state.turn}_${Math.floor(Math.random() * 1e6)}`, year: state.year, season: state.season, category: 'savas', text });
}

function zoneName(zoneId: string): string {
  return SEA_ZONE_BY_ID[zoneId]?.name ?? zoneId;
}

/** Ülkenin kendi limanlarının açıldığı bölgeler */
export function getNationHomeZones(state: WorldState, nationId: string): string[] {
  const set = new Set<string>();
  for (const p of getNationProvinces(state, nationId)) if (p.hasPort) for (const z of getProvinceZones(p.id)) set.add(z);
  return [...set];
}

/** Ana üs: başkent limanıysa onun bölgesi, değilse en kalabalık liman eyaletinin bölgesi */
export function getNationHomeZone(state: WorldState, nationId: string): string | null {
  const n = state.nations[nationId];
  if (!n) return null;
  const cap = state.provinces[n.capitalProvinceId];
  if (cap?.hasPort && cap.ownerId === nationId) {
    const z = getProvinceZones(cap.id)[0];
    if (z) return z;
  }
  // Başkente en yakın liman (kapalı Hazar gibi denizler ana üs olmaz)
  const ports = getHomePorts(state, nationId);
  return ports[0] ? getProvinceZones(ports[0].id)[0] : null;
}

const ISOLATED_ZONES = new Set(['caspian']);

/** Ülkenin limanları, başkente yakınlığa göre sıralı */
export function getHomePorts(state: WorldState, nationId: string): Province[] {
  const n = state.nations[nationId];
  const cap = n ? state.provinces[n.capitalProvinceId] : null;
  const d = (p: Province) => (cap ? Math.hypot(p.cx - cap.cx, p.cy - cap.cy) : 0);
  return getNationProvinces(state, nationId)
    .filter((p) => p.hasPort && (p.controllerId ?? p.ownerId) === nationId && getProvinceZones(p.id).some((z) => !ISOLATED_ZONES.has(z)))
    .sort((a, b) => d(a) - d(b));
}

function isOwnPortZone(state: WorldState, nationId: string, zoneId: string): boolean {
  return getZoneCoastProvinces(zoneId).some((pid) => {
    const p = state.provinces[pid];
    return !!p && p.ownerId === nationId && (p.controllerId ?? p.ownerId) === nationId;
  });
}

function hostileSquadronsIn(state: WorldState, nationId: string, zoneId: string): Squadron[] {
  return getSquadrons(state).filter((s) => s.zoneId === zoneId && s.ownerId !== nationId && isAtWar(state, nationId, s.ownerId) && squadronShipCount(s) > 0);
}

// ───────────────────────── Rota ─────────────────────────

function straitOpen(state: WorldState, nationId: string, a: string, b: string): boolean {
  const st = STRAITS.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  if (!st) return true;
  const p = state.provinces[st.provinceId];
  if (!p) return true;
  const holder = p.controllerId ?? p.ownerId;
  return holder === nationId || !isAtWar(state, nationId, holder);
}

/** Bölgeler arası en kısa deniz yolu (gidilecek bölgeler; bulunulan hariç) */
export function findSeaPath(state: WorldState, nationId: string, from: string, to: string): string[] | null {
  if (from === to) return [];
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, string>();
  const open = new Set<string>([from]);
  while (open.size) {
    let cur = '';
    let best = Infinity;
    for (const z of open) {
      const d = dist.get(z) ?? Infinity;
      if (d < best) { best = d; cur = z; }
    }
    open.delete(cur);
    if (cur === to) break;
    for (const nb of getZoneNeighbors(cur, state.year)) {
      if (!straitOpen(state, nationId, cur, nb)) continue;
      const nd = best + (SEA_ZONE_BY_ID[nb]?.size ?? 1);
      if (nd < (dist.get(nb) ?? Infinity)) {
        dist.set(nb, nd);
        prev.set(nb, cur);
        open.add(nb);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path: string[] = [];
  let z = to;
  while (z !== from) {
    path.unshift(z);
    z = prev.get(z)!;
  }
  return path;
}

export function pathCost(path: string[]): number {
  return path.reduce((s, z) => s + (SEA_ZONE_BY_ID[z]?.size ?? 1), 0);
}

export function estimateSeaSeasons(state: WorldState, sq: Squadron, path: string[]): number {
  return Math.max(1, Math.ceil(pathCost(path) / getSquadronSpeed(state, sq)));
}

// ───────────────────────── Toplamlar ve bakım ─────────────────────────

/** Ülkenin eski "donanma" toplamını filolardan yeniden hesaplar (güç hesapları ve başarımlar bunu okur) */
export function syncFleetTotals(state: WorldState): void {
  const totals: Record<string, Record<ShipClass, number>> = {};
  for (const sq of getSquadrons(state)) {
    const t = (totals[sq.ownerId] ??= emptyShips());
    for (const c of SHIP_CLASSES) t[c] += sq.ships[c] ?? 0;
  }
  for (const n of Object.values(state.nations)) {
    if (!n.fleet) n.fleet = { id: `flt_${n.id}`, name: `${n.shortName} Donanması`, ownerId: n.id, ships: emptyShips(), morale: 82, blockadeTargetId: null };
    n.fleet.ships = totals[n.id] ?? emptyShips();
    n.fleet.blockadeTargetId = null;
    const sqs = getNationSquadrons(state, n.id);
    n.fleet.morale = sqs.length ? Math.round(sqs.reduce((s, x) => s + x.morale, 0) / sqs.length) : 82;
  }
}

/** Donanma bakımı: filodaki, tersanede yenilenen gemiler ve ticaret gemileri */
export function getNationFleetUpkeep(state: WorldState, n: Nation): number {
  let up = 0;
  for (const sq of getNationSquadrons(state, n.id)) {
    for (const c of SHIP_CLASSES) up += (sq.ships[c] ?? 0) * SHIP_COSTS[c].upkeep;
    if (sq.refit) up += sq.refit.count * SHIP_COSTS[sq.refit.toClass].upkeep;
  }
  up += (n.merchantShips ?? 0) * MERCHANT_UPKEEP;
  return up;
}

export function getMerchantCap(state: WorldState, nationId: string): number {
  return getNationProvinces(state, nationId).filter((p) => p.hasPort).length * MERCHANT_PER_PORT;
}

/** Ticaret gemilerinin mevsimlik geliri (abluka bunu ayrıca keser) */
export function getMerchantIncome(state: WorldState, n: Nation): number {
  const ships = Math.min(n.merchantShips ?? 0, getMerchantCap(state, n.id));
  if (ships <= 0) return 0;
  let mult = 1;
  if (n.unlockedTechs.includes('steamboat')) mult += 0.1;
  if (n.unlockedTechs.includes('screw_propeller')) mult += 0.2;
  if (state.year >= SUEZ_YEAR) mult += 0.1;
  return Math.round(ships * MERCHANT_INCOME * mult * 10) / 10;
}

// ───────────────────────── Abluka ─────────────────────────

/** Limanın kapalı çıkışlarının payı (0–1) ve ablukayı yapanlar.
 *  Bir çıkış (deniz bölgesi), sahibiyle savaştaki bir savaş filosu karşı filo olmadan orada durursa kapalıdır. */
export function getProvinceBlockade(state: WorldState, p: Province): { share: number; blockaders: string[] } {
  const zones = getProvinceZones(p.id);
  if (!p.hasPort || zones.length === 0) return { share: 0, blockaders: [] };
  const owner = p.controllerId ?? p.ownerId;
  const out = new Set<string>();
  let closed = 0;
  for (const z of zones) {
    const before = out.size;
    const here = getSquadrons(state).filter((s) => s.zoneId === z && warshipCount(s.ships) > 0);
    const hostile = here.filter((s) => s.ownerId !== owner && isAtWar(state, owner, s.ownerId));
    if (hostile.length === 0) continue;
    const defended = here.some((s) => s.ownerId === owner || (!isAtWar(state, owner, s.ownerId) && hostile.some((h) => isAtWar(state, h.ownerId, s.ownerId))));
    if (defended) continue;
    closed += 1;
    for (const h of hostile) out.add(h.ownerId);
    void before;
  }
  return { share: closed / zones.length, blockaders: [...out] };
}

export function getProvinceBlockaders(state: WorldState, p: Province): string[] {
  if (!p.hasPort) return [];
  const owner = p.controllerId ?? p.ownerId;
  const out = new Set<string>();
  for (const z of getProvinceZones(p.id)) {
    const here = getSquadrons(state).filter((s) => s.zoneId === z && warshipCount(s.ships) > 0);
    const hostile = here.filter((s) => s.ownerId !== owner && isAtWar(state, owner, s.ownerId));
    if (hostile.length === 0) continue;
    const defended = here.some((s) => s.ownerId === owner || (!isAtWar(state, owner, s.ownerId) && hostile.some((h) => isAtWar(state, h.ownerId, s.ownerId))));
    if (defended) continue;
    for (const h of hostile) out.add(h.ownerId);
  }
  return [...out];
}

/** Bütün deniz çıkışları kapalıysa liman tam ablukadadır */
export function isProvinceBlockaded(state: WorldState, p: Province): boolean {
  return getProvinceBlockade(state, p).share >= 1;
}

export function computeBlockade(state: WorldState, targetId: string): { active: boolean; effectiveness: number; blockaderIds: string[]; attackerPower: number; defenderPower: number } {
  const ports = getNationProvinces(state, targetId).filter((p) => p.hasPort && getProvinceZones(p.id).length > 0);
  const defenderPower = getNationSquadrons(state, targetId).reduce((s, q) => s + getSquadronPower(state, q), 0);
  if (ports.length === 0) return { active: false, effectiveness: 0, blockaderIds: [], attackerPower: 0, defenderPower };
  const ids = new Set<string>();
  let blocked = 0;
  for (const p of ports) {
    const b = getProvinceBlockade(state, p);
    if (b.share > 0) {
      blocked += b.share;
      for (const x of b.blockaders) ids.add(x);
    }
  }
  if (blocked === 0) return { active: false, effectiveness: 0, blockaderIds: [], attackerPower: 0, defenderPower };
  const attackerPower = getSquadrons(state).filter((s) => ids.has(s.ownerId)).reduce((s, q) => s + getSquadronPower(state, q), 0);
  return { active: true, effectiveness: Math.round((blocked / ports.length) * 100) / 100, blockaderIds: [...ids], attackerPower, defenderPower };
}

// ───────────────────────── Tersane ─────────────────────────

function newSquadronId(state: WorldState, ownerId: string): string {
  let i = getNationSquadrons(state, ownerId).length + 1;
  while (state.squadrons?.[`sq_${ownerId}_${i}`]) i += 1;
  return `sq_${ownerId}_${i}`;
}

const SQUADRON_NAMES = ['Ana Filo', 'İkinci Filo', 'Üçüncü Filo', 'Dördüncü Filo', 'Beşinci Filo', 'Altıncı Filo', 'Yedinci Filo', 'Sekizinci Filo'];

export function createSquadron(state: WorldState, ownerId: string, zoneId: string, ships: Partial<Record<ShipClass, number>> = {}, name?: string): Squadron {
  if (!state.squadrons) state.squadrons = {};
  const id = newSquadronId(state, ownerId);
  const used = new Set(getNationSquadrons(state, ownerId).map((s) => s.name));
  const auto = SQUADRON_NAMES.find((x) => !used.has(x)) ?? `${zoneName(zoneId)} Filosu`;
  const sq: Squadron = { id, name: name ?? auto, ownerId, zoneId, ships: normalizeShips(ships), morale: 80, march: null, frontId: null, lastZoneId: zoneId, cargo: null, landingTargetId: null, refit: null };
  state.squadrons[id] = sq;
  return sq;
}

function deliverShips(state: WorldState, ownerId: string, provinceId: string, cls: ShipClass, count: number) {
  const zones = getProvinceZones(provinceId);
  const zoneId = zones[0];
  if (!zoneId) return;
  const host = getNationSquadrons(state, ownerId).find((s) => zones.includes(s.zoneId) && !s.frontId && !s.march);
  const sq = host ?? createSquadron(state, ownerId, zoneId);
  sq.ships[cls] += count;
}

export function getShipBuildSeasons(state: WorldState, provinceId: string, cls: ShipClass | 'merchant'): number {
  const lvl = state.provinces[provinceId]?.buildings.find((b) => b.id === 'shipyard')?.level ?? 0;
  if (cls === 'merchant' || cls === 'transport') return 1;
  return Math.max(1, 3 - Math.min(2, lvl));
}

export function getShipPrice(nation: Nation, cls: ShipClass | 'merchant'): number {
  if (cls === 'merchant') return MERCHANT_COST;
  return Math.round(SHIP_COSTS[cls].gold * getShipCostMult(nation));
}

/** Tersaneye gemi siparişi. Oyuncu için 1 emir; yapay zekâ için emirsiz. */
export function queueShipBuild(state: WorldState, nationId: string, cls: ShipClass | 'merchant', provinceId: string, count = 1, useOrder = true): { ok: boolean; msg: string } {
  const n = state.nations[nationId];
  const p = state.provinces[provinceId];
  if (!n || !p) return { ok: false, msg: 'Geçersiz tersane.' };
  if (p.ownerId !== nationId || (p.controllerId ?? p.ownerId) !== nationId) return { ok: false, msg: 'Tersane kendi elinizdeki bir eyalette olmalı.' };
  if (!p.hasPort || getProvinceZones(p.id).length === 0) return { ok: false, msg: `${p.name} limanı yok.` };
  if (p.revolt) return { ok: false, msg: 'İsyandaki eyalette gemi yapılmaz.' };
  if (!isShipUnlocked(n, cls)) return { ok: false, msg: 'Bu gemi için gereken teknoloji araştırılmadı.' };
  count = Math.max(1, Math.min(20, Math.round(count)));
  if (cls === 'merchant') {
    const queued = (n.shipQueue ?? []).filter((o) => o.cls === 'merchant').length;
    const cap = getMerchantCap(state, nationId);
    if ((n.merchantShips ?? 0) + queued + count > cap) return { ok: false, msg: `Ticaret filosu sınırı: ${cap} gemi (liman başına ${MERCHANT_PER_PORT}).` };
  }
  const price = getShipPrice(n, cls) * count;
  if (n.treasury < price) return { ok: false, msg: `Yetersiz hazine (${price}A gerekli).` };
  if (useOrder) {
    const ord = spendOrder(n, 1);
    if (!ord.ok) return ord;
  }
  n.treasury -= price;
  const seasons = getShipBuildSeasons(state, provinceId, cls);
  if (!n.shipQueue) n.shipQueue = [];
  for (let i = 0; i < count; i++) {
    n.shipQueue.push({ id: `so_${nationId}_${state.turn}_${n.shipQueue.length}_${i}`, cls, provinceId, readyTurn: state.turn + seasons });
  }
  return { ok: true, msg: `${p.name} tersanesine ${count} ${getShipLabel(cls)} siparişi verildi (-${price}A${useOrder ? ', -1 Emir' : ''}); ${seasons} mevsimde denize iner.` };
}

function tickShipQueues(state: WorldState) {
  for (const n of Object.values(state.nations)) {
    if (!n.shipQueue?.length) continue;
    const ready = n.shipQueue.filter((o) => o.readyTurn <= state.turn);
    if (!ready.length) continue;
    n.shipQueue = n.shipQueue.filter((o) => o.readyTurn > state.turn);
    const byKey = new Map<string, number>();
    for (const o of ready) {
      const p = state.provinces[o.provinceId];
      if (!p || p.ownerId !== n.id) continue; // tersane el değiştirdiyse sipariş yanar
      byKey.set(`${o.cls}|${o.provinceId}`, (byKey.get(`${o.cls}|${o.provinceId}`) ?? 0) + 1);
    }
    for (const [key, count] of byKey) {
      const [cls, pid] = key.split('|');
      if (cls === 'merchant') n.merchantShips = (n.merchantShips ?? 0) + count;
      else deliverShips(state, n.id, pid, cls as ShipClass, count);
      if (n.id === state.playerNationId) chronicle(state, `${state.provinces[pid]?.name} tersanesinde ${count} ${getShipLabel(cls as ShipClass | 'merchant')} denize indirildi.`, 'ship');
    }
  }
}

// ───────────────────────── Filo yönetimi ─────────────────────────

function ownSquadron(state: WorldState, sqId: string): Squadron | null {
  const sq = state.squadrons?.[sqId];
  return sq && sq.ownerId === state.playerNationId ? sq : null;
}

export function orderSquadronMove(state: WorldState, sqId: string, zoneId: string, useOrder = true): { ok: boolean; msg: string } {
  const sq = useOrder ? ownSquadron(state, sqId) : state.squadrons?.[sqId] ?? null;
  if (!sq) return { ok: false, msg: 'Filo bulunamadı.' };
  if (sq.frontId) return { ok: false, msg: 'Filo bir deniz muharebesinde; önce çatışmadan kaçmalı.' };
  if (sq.refit) return { ok: false, msg: 'Filo tersanede yenileniyor.' };
  if (!SEA_ZONE_BY_ID[zoneId]) return { ok: false, msg: 'Geçersiz deniz bölgesi.' };
  if (sq.zoneId === zoneId) return { ok: false, msg: 'Filo zaten orada.' };
  const path = findSeaPath(state, sq.ownerId, sq.zoneId, zoneId);
  if (!path) return { ok: false, msg: `${zoneName(zoneId)} bölgesine deniz yolu yok (boğaz kapalı olabilir).` };
  if (useOrder) {
    const ord = spendOrder(state.nations[sq.ownerId], 1);
    if (!ord.ok) return ord;
  }
  sq.march = { path, points: 0, targetZoneId: zoneId };
  sq.landingTargetId = null;
  return { ok: true, msg: `${sq.name} ${zoneName(zoneId)} bölgesine yola çıktı · tahmini ${estimateSeaSeasons(state, sq, path)} mevsim${useOrder ? ' (-1 Emir)' : ''}.` };
}

export function cancelSquadronMove(state: WorldState, sqId: string): { ok: boolean; msg: string } {
  const sq = ownSquadron(state, sqId);
  if (!sq?.march) return { ok: false, msg: 'Filonun yolculuğu yok.' };
  sq.march = null;
  sq.landingTargetId = null;
  return { ok: true, msg: `${sq.name} bulunduğu bölgede kaldı.` };
}

export function splitSquadron(state: WorldState, sqId: string, take: Partial<Record<ShipClass, number>>): { ok: boolean; msg: string; newId?: string } {
  const sq = ownSquadron(state, sqId);
  if (!sq) return { ok: false, msg: 'Filo bulunamadı.' };
  if (sq.frontId || sq.march || sq.refit) return { ok: false, msg: 'Filo şu an bölünemez (muharebe, yolculuk ya da yenileme).' };
  const moved = emptyShips();
  for (const c of SHIP_CLASSES) moved[c] = Math.max(0, Math.min(sq.ships[c], Math.round(take[c] ?? 0)));
  const total = SHIP_CLASSES.reduce((s, c) => s + moved[c], 0);
  if (total <= 0) return { ok: false, msg: 'Ayrılacak gemi seçilmedi.' };
  if (total >= squadronShipCount(sq)) return { ok: false, msg: 'Filonun bütün gemileri ayrılamaz.' };
  for (const c of SHIP_CLASSES) sq.ships[c] -= moved[c];
  const nsq = createSquadron(state, sq.ownerId, sq.zoneId, moved);
  nsq.morale = sq.morale;
  return { ok: true, msg: `${nsq.name} ${sq.name} filosundan ayrıldı (${total} gemi).`, newId: nsq.id };
}

export function mergeSquadrons(state: WorldState, targetId: string, sourceId: string): { ok: boolean; msg: string } {
  const a = state.squadrons?.[targetId];
  const b = state.squadrons?.[sourceId];
  if (!a || !b || a.id === b.id || a.ownerId !== b.ownerId) return { ok: false, msg: 'Filolar birleştirilemez.' };
  if (a.zoneId !== b.zoneId) return { ok: false, msg: 'Filolar aynı bölgede olmalı.' };
  if (a.frontId || b.frontId || a.march || b.march || a.refit || b.refit) return { ok: false, msg: 'Muharebedeki, yoldaki ya da yenilenen filo birleştirilemez.' };
  if (a.cargo && b.cargo) return { ok: false, msg: 'İki filo da ordu taşıyor.' };
  const ta = squadronShipCount(a);
  const tb = squadronShipCount(b);
  for (const c of SHIP_CLASSES) a.ships[c] += b.ships[c];
  a.morale = Math.round((a.morale * ta + b.morale * tb) / Math.max(1, ta + tb));
  if (b.cargo) {
    a.cargo = b.cargo;
    a.landingTargetId = b.landingTargetId ?? null;
  }
  delete state.squadrons![b.id];
  return { ok: true, msg: `${b.name}, ${a.name} ile birleşti.` };
}

export function getRefitInfo(state: WorldState, sq: Squadron): { toClass: WarshipClass; count: number; cost: number; canRefit: boolean; reason?: string } {
  const n = state.nations[sq.ownerId];
  const toClass = getBestWarshipClass(n);
  const count = WARSHIP_CLASSES.filter((c) => WARSHIP_GEN[c] < WARSHIP_GEN[toClass]).reduce((s, c) => s + sq.ships[c], 0);
  const cost = Math.round(getShipPrice(n, toClass) * REFIT_COST_SHARE * count);
  let reason: string | undefined;
  if (count === 0) reason = 'Filoda eski kuşak gemi yok.';
  else if (sq.frontId || sq.march) reason = 'Filo muharebede ya da yolda.';
  else if (sq.refit) reason = 'Yenileme zaten sürüyor.';
  else if (!isOwnPortZone(state, sq.ownerId, sq.zoneId)) reason = 'Filo kendi limanlarınızın bulunduğu bir bölgede olmalı.';
  else if (n.treasury < cost) reason = `${cost}A gerekli.`;
  return { toClass, count, cost, canRefit: !reason, reason };
}

export function refitSquadron(state: WorldState, sqId: string, useOrder = true): { ok: boolean; msg: string } {
  const sq = useOrder ? ownSquadron(state, sqId) : state.squadrons?.[sqId] ?? null;
  if (!sq) return { ok: false, msg: 'Filo bulunamadı.' };
  const info = getRefitInfo(state, sq);
  if (!info.canRefit) return { ok: false, msg: info.reason ?? 'Yenileme yapılamaz.' };
  const n = state.nations[sq.ownerId];
  if (useOrder) {
    const ord = spendOrder(n, 1);
    if (!ord.ok) return ord;
  }
  n.treasury -= info.cost;
  for (const c of WARSHIP_CLASSES) if (WARSHIP_GEN[c] < WARSHIP_GEN[info.toClass]) sq.ships[c] = 0;
  sq.refit = { toClass: info.toClass, count: info.count, readyTurn: state.turn + REFIT_SEASONS };
  return { ok: true, msg: `${info.count} eski gemi tersanede ${getShipLabel(info.toClass)} olarak yenileniyor (-${info.cost}A); ${REFIT_SEASONS} mevsim sürer.` };
}

function tickRefits(state: WorldState) {
  for (const sq of getSquadrons(state)) {
    if (!sq.refit || sq.refit.readyTurn > state.turn) continue;
    sq.ships[sq.refit.toClass] += sq.refit.count;
    if (sq.ownerId === state.playerNationId) chronicle(state, `${sq.name}: ${sq.refit.count} gemi yenilenip ${getShipLabel(sq.refit.toClass)} olarak filoya döndü.`, 'refit');
    sq.refit = null;
  }
}

// ───────────────────────── Ordu taşıma ve çıkarma ─────────────────────────

export function getSquadronCapacity(state: WorldState, sq: Squadron): number {
  return sq.ships.transport * getTransportCapacity(state.nations[sq.ownerId]);
}

function armyManpower(a: StrategicArmy): number {
  return a.regiments.reduce((s, r) => s + r.manpower, 0);
}

export interface SeaInvasionPlan {
  ok: boolean;
  reason?: string;
  squadronId?: string;
  path?: string[];
  seasons?: number;
  neededTransports: number;
  haveTransports: number;
  dangerZones: string[];
}

/** Ordunun bulunduğu limandan hedef kıyıya deniz yoluyla sefer planı */
export function planSeaInvasion(state: WorldState, armyId: string, targetId: string): SeaInvasionPlan {
  const army = state.armies[armyId];
  const target = state.provinces[targetId];
  const fail = (reason: string, needed = 0, have = 0): SeaInvasionPlan => ({ ok: false, reason, neededTransports: needed, haveTransports: have, dangerZones: [] });
  if (!army || !target) return fail('Geçersiz ordu ya da hedef.');
  const from = state.provinces[army.provinceId];
  if (!from?.hasPort || getProvinceZones(from.id).length === 0) return fail('Ordu bir liman eyaletinde olmalı.');
  if (!target.hasPort || getProvinceZones(target.id).length === 0) return fail('Hedefin kıyısı (limanı) olmalı.');
  if (target.id === from.id) return fail('Ordu zaten orada.');
  if (army.frontId || army.march) return fail('Ordu cephede ya da yolda.');
  if ((army.recoveringUntilTurn ?? 0) > state.turn) return fail('Ordu bozgundan toparlanıyor.');
  const men = armyManpower(army);
  const cap = getTransportCapacity(state.nations[army.ownerId]);
  const needed = Math.max(1, Math.ceil(men / cap));
  const fromZones = getProvinceZones(from.id);
  const candidates = getNationSquadrons(state, army.ownerId).filter((s) => fromZones.includes(s.zoneId) && !s.frontId && !s.march && !s.cargo && !s.refit);
  const best = candidates.sort((a, b) => b.ships.transport - a.ships.transport)[0];
  const have = best?.ships.transport ?? 0;
  if (!best || have < needed) {
    return fail(`${from.name} kıyısında yeterli nakliyesi olan filo yok: ${needed} nakliye gerekli (${men.toLocaleString('tr-TR')} kişi, gemi başına ${cap}), en çok ${have} var.`, needed, have);
  }
  const targetZones = getProvinceZones(target.id);
  let path: string[] | null = null;
  for (const tz of targetZones) {
    const p = findSeaPath(state, army.ownerId, best.zoneId, tz);
    if (p && (!path || pathCost(p) < pathCost(path))) path = p;
  }
  if (!path) return fail('Hedefe deniz yolu yok (boğaz kapalı olabilir).', needed, have);
  const route = [best.zoneId, ...path];
  const dangerZones = route.filter((z) => hostileSquadronsIn(state, army.ownerId, z).length > 0);
  return { ok: true, squadronId: best.id, path, seasons: path.length ? estimateSeaSeasons(state, best, path) : 1, neededTransports: needed, haveTransports: have, dangerZones };
}

export function orderSeaInvasion(state: WorldState, armyId: string, targetId: string, useOrder = true): { ok: boolean; msg: string } {
  const plan = planSeaInvasion(state, armyId, targetId);
  if (!plan.ok || !plan.squadronId) return { ok: false, msg: plan.reason ?? 'Sefer planlanamadı.' };
  const army = state.armies[armyId];
  const sq = state.squadrons![plan.squadronId];
  if (useOrder) {
    const ord = spendOrder(state.nations[army.ownerId], 1);
    if (!ord.ok) return ord;
  }
  delete state.armies[army.id];
  army.march = null;
  army.movedThisTurn = true;
  sq.cargo = army;
  sq.landingTargetId = targetId;
  sq.march = plan.path!.length ? { path: plan.path!, points: 0, targetZoneId: plan.path![plan.path!.length - 1] } : null;
  const target = state.provinces[targetId];
  const danger = plan.dangerZones.length ? ` Dikkat: yolda düşman filosu var (${plan.dangerZones.map(zoneName).join(', ')}).` : '';
  return { ok: true, msg: `${army.name} ${sq.name} gemilerine bindi; ${target.name} kıyısına tahmini ${plan.seasons} mevsimde çıkacak${useOrder ? ' (-1 Emir)' : ''}.${danger}` };
}

/** Taşınan orduyu bulunulan bölgenin kıyısındaki bir eyalete indir */
export function landCargo(state: WorldState, sqId: string, provinceId: string, useOrder = true): { ok: boolean; msg: string } {
  const sq = useOrder ? ownSquadron(state, sqId) : state.squadrons?.[sqId] ?? null;
  if (!sq?.cargo) return { ok: false, msg: 'Filo ordu taşımıyor.' };
  if (sq.frontId) return { ok: false, msg: 'Deniz muharebesi sürerken çıkarma yapılamaz.' };
  const p = state.provinces[provinceId];
  if (!p || !getProvinceZones(p.id).includes(sq.zoneId)) return { ok: false, msg: 'Eyalet bu bölgenin kıyısında değil.' };
  if (hostileSquadronsIn(state, sq.ownerId, sq.zoneId).length > 0) return { ok: false, msg: 'Bölgede düşman filosu varken çıkarma yapılamaz.' };
  const owner = sq.ownerId;
  const holder = p.controllerId ?? p.ownerId;
  const hostile = holder !== owner && isAtWar(state, owner, holder);
  if (!hostile && !isFriendlyGround(state, owner, p)) return { ok: false, msg: `${p.name} tarafsız bir devletin toprağı; savaş ya da geçiş izni olmadan çıkarma yapılamaz.` };
  if (useOrder) {
    const ord = spendOrder(state.nations[owner], 1);
    if (!ord.ok) return ord;
  }
  const army = sq.cargo;
  sq.cargo = null;
  sq.landingTargetId = null;
  state.armies[army.id] = army;
  if (hostile) {
    landArmy(state, army.id, p.id);
    if (owner === state.playerNationId || p.ownerId === state.playerNationId) chronicle(state, `${army.name} ${p.name} kıyısına çıkarma yaptı.`, 'landing');
  } else {
    army.lastProvinceId = army.provinceId;
    army.provinceId = p.id;
    army.march = null;
  }
  return { ok: true, msg: `${army.name} ${p.name} kıyısına ${hostile ? 'çıkarma yaptı; cephe açıldı' : 'indi'}${useOrder ? ' (-1 Emir)' : ''}.` };
}

// ───────────────────────── Deniz muharebesi ─────────────────────────

function warBetween(state: WorldState, a: string, b: string): ActiveWar | null {
  return state.wars.find((w) => {
    const sa = [w.attackerId, ...(w.attackerAllies ?? [])];
    const sd = [w.defenderId, ...(w.defenderAllies ?? [])];
    return (sa.includes(a) && sd.includes(b)) || (sa.includes(b) && sd.includes(a));
  }) ?? null;
}

function sameSide(w: ActiveWar, a: string, b: string): boolean {
  const sa = [w.attackerId, ...(w.attackerAllies ?? [])];
  const sd = [w.defenderId, ...(w.defenderAllies ?? [])];
  return (sa.includes(a) && sa.includes(b)) || (sd.includes(a) && sd.includes(b));
}

function frontSide(f: NavalFront, sqId: string): 'attacker' | 'defender' | null {
  if (f.attackerSquadronIds.includes(sqId)) return 'attacker';
  if (f.defenderSquadronIds.includes(sqId)) return 'defender';
  return null;
}

function sideSquadrons(state: WorldState, f: NavalFront, side: 'attacker' | 'defender'): Squadron[] {
  const ids = side === 'attacker' ? f.attackerSquadronIds : f.defenderSquadronIds;
  return ids.map((id) => state.squadrons?.[id]).filter((s): s is Squadron => !!s && s.frontId === f.id);
}

function sideTotals(state: WorldState, sqs: Squadron[]) {
  const ships = emptyShips();
  let power = 0;
  for (const s of sqs) {
    for (const c of SHIP_CLASSES) ships[c] += s.ships[c];
    power += getSquadronPower(state, s);
  }
  return { ships, power, warships: warshipCount(ships), transports: ships.transport };
}

function openNavalFront(state: WorldState, zoneId: string, a: Squadron[], b: Squadron[]): NavalFront {
  const f: NavalFront = {
    id: `nf_${zoneId}_${state.turn}_${Math.floor(Math.random() * 1e5)}`,
    zoneId,
    attackerId: a[0].ownerId,
    defenderId: b[0].ownerId,
    attackerSquadronIds: a.map((s) => s.id),
    defenderSquadronIds: b.map((s) => s.id),
    startTurn: state.turn,
    seasons: 0,
    attackerTactic: null,
    defenderTactic: null,
    tacticPaidTurn: {},
    reports: [],
    log: [`${zoneName(zoneId)}: ${state.nations[a[0].ownerId]?.shortName} ve ${state.nations[b[0].ownerId]?.shortName} filoları karşılaştı.`],
  };
  for (const s of [...a, ...b]) {
    s.frontId = f.id;
  }
  getNavalFronts(state).push(f);
  const pid = state.playerNationId;
  if ([...a, ...b].some((s) => s.ownerId === pid)) chronicle(state, `${zoneName(zoneId)} bölgesinde deniz muharebesi başladı. Cepheler ekranından taktik seçin.`, 'nfront');
  return f;
}

function closeNavalFront(state: WorldState, f: NavalFront) {
  for (const id of [...f.attackerSquadronIds, ...f.defenderSquadronIds]) {
    const s = state.squadrons?.[id];
    if (s && s.frontId === f.id) s.frontId = null;
  }
  state.navalFronts = getNavalFronts(state).filter((x) => x.id !== f.id);
}

function retreatSquadron(state: WorldState, sq: Squadron, fromZone: string) {
  const options = getZoneNeighbors(fromZone, state.year).filter((z) => straitOpen(state, sq.ownerId, fromZone, z));
  const safe = options.filter((z) => hostileSquadronsIn(state, sq.ownerId, z).length === 0);
  const pick =
    safe.find((z) => isOwnPortZone(state, sq.ownerId, z)) ??
    (sq.lastZoneId && safe.includes(sq.lastZoneId) ? sq.lastZoneId : undefined) ??
    safe[0];
  if (!pick) return; // kaçacak yer yok: bölgede kalır
  sq.lastZoneId = sq.zoneId;
  sq.zoneId = pick;
  sq.march = null;
  sq.landingTargetId = null;
}

/** Savaş gemisi kaybını filolara dağıtır: eski kuşak önce batar */
function sinkWarships(sqs: Squadron[], n: number): number {
  let left = n;
  let sunk = 0;
  for (const cls of WARSHIP_CLASSES) {
    for (const s of sqs) {
      while (left > 0 && s.ships[cls] > 0) {
        s.ships[cls] -= 1;
        left -= 1;
        sunk += 1;
      }
    }
    if (left <= 0) break;
  }
  return sunk;
}

function sinkTransports(state: WorldState, sqs: Squadron[], frac: number, notes: string[]): number {
  let lost = 0;
  for (const s of sqs) {
    const before = s.ships.transport;
    if (before <= 0) continue;
    const x = before * frac;
    const k = Math.min(before, Math.floor(x) + (Math.random() < x % 1 ? 1 : 0));
    if (k <= 0) continue;
    s.ships.transport -= k;
    lost += k;
    if (s.cargo) {
      const share = k / before;
      let dead = 0;
      for (const r of s.cargo.regiments) {
        const d = Math.round(r.manpower * share);
        r.manpower -= d;
        dead += d;
      }
      s.cargo.regiments = s.cargo.regiments.filter((r) => r.manpower > 0);
      if (dead > 0) notes.push(`${s.cargo.name}: batan nakliyelerle ${dead.toLocaleString('tr-TR')} asker kayboldu`);
    }
  }
  return lost;
}

function aiNavalTactic(own: number, enemy: number, hasCargo: boolean): NavalTacticId {
  if (hasCargo || own < enemy * 0.6) return 'naval_evade';
  if (own > enemy * 1.5) return 'naval_close';
  return 'naval_line';
}

function playerSideOf(state: WorldState, f: NavalFront): 'attacker' | 'defender' | null {
  const pid = state.playerNationId;
  if (sideSquadrons(state, f, 'attacker').some((s) => s.ownerId === pid)) return 'attacker';
  if (sideSquadrons(state, f, 'defender').some((s) => s.ownerId === pid)) return 'defender';
  return null;
}

export function getNavalPlayerSide(state: WorldState, f: NavalFront): 'attacker' | 'defender' | null {
  return playerSideOf(state, f);
}

function resolveNavalSeason(state: WorldState, f: NavalFront): NavalSeasonReport {
  const A = sideSquadrons(state, f, 'attacker');
  const D = sideSquadrons(state, f, 'defender');
  const ta = sideTotals(state, A);
  const td = sideTotals(state, D);
  const notes: string[] = [];
  const pSide = playerSideOf(state, f);
  let tA = f.attackerTactic ?? null;
  let tD = f.defenderTactic ?? null;
  const aOrdered = !!tA;
  const dOrdered = !!tD;
  if (!tA) tA = aiNavalTactic(ta.power, td.power, A.some((s) => !!s.cargo));
  if (!tD) tD = aiNavalTactic(td.power, ta.power, D.some((s) => !!s.cargo));
  if (pSide === 'attacker' && !aOrdered) notes.push('Filoya emir verilmedi: amiral kendi karar verdi (-%10 güç)');
  if (pSide === 'defender' && !dOrdered) notes.push('Filoya emir verilmedi: amiral kendi karar verdi (-%10 güç)');

  let pA = ta.power * (pSide === 'attacker' && !aOrdered ? 0.9 : 1);
  let pD = td.power * (pSide === 'defender' && !dOrdered ? 0.9 : 1);
  if (NAVAL_COUNTER[tA] === tD) { pA *= 1.2; notes.push(`${NAVAL_TACTIC_META[tA].label}, ${NAVAL_TACTIC_META[tD].label} karşısında üstün geldi`); }
  if (NAVAL_COUNTER[tD] === tA) { pD *= 1.2; notes.push(`${NAVAL_TACTIC_META[tD].label}, ${NAVAL_TACTIC_META[tA].label} karşısında üstün geldi`); }
  // Kışın açık denizde muharebe zordur
  if (state.season === 'kis') notes.push('Kış fırtınaları: iki taraf da daha az çarpıştı');
  const winterMult = state.season === 'kis' ? 0.7 : 1;
  const close = tA === 'naval_close' || tD === 'naval_close';
  const lossFrac = (ownP: number, enemyP: number, own: NavalTacticId) =>
    clamp((0.04 + (0.12 * enemyP) / Math.max(1, ownP + enemyP)) * (close ? 1.6 : 1) * (own === 'naval_evade' ? 0.5 : 1) * winterMult, 0, 0.6);
  const fA = ta.warships > 0 || td.warships > 0 ? lossFrac(pA, pD, tA) : 0;
  const fD = ta.warships > 0 || td.warships > 0 ? lossFrac(pD, pA, tD) : 0;
  const roundStoch = (x: number) => Math.floor(x) + (Math.random() < x % 1 ? 1 : 0);
  const lostA = td.warships > 0 ? sinkWarships(A, Math.min(ta.warships, roundStoch(ta.warships * fA))) : 0;
  const lostD = ta.warships > 0 ? sinkWarships(D, Math.min(td.warships, roundStoch(td.warships * fD))) : 0;
  // Nakliyeler: kendi savaş gemileri zayıfsa ağır kayıp
  const tFrac = (ownW: number, enemyW: number, f0: number) => (enemyW <= 0 ? 0 : ownW <= 0 ? 0.45 : clamp(f0 * (pA > pD ? 0.8 : 1.6), 0, 0.7));
  const tlA = ta.transports > 0 ? sinkTransports(state, A, tFrac(ta.warships, td.warships, fA), notes) : 0;
  const tlD = td.transports > 0 ? sinkTransports(state, D, tFrac(td.warships, ta.warships, fD), notes) : 0;

  // Moral
  const shareA = ta.warships > 0 ? lostA / ta.warships : 0;
  const shareD = td.warships > 0 ? lostD / td.warships : 0;
  for (const s of A) s.morale = clamp(Math.round(s.morale - 6 - shareA * 60 + (shareD > shareA ? 4 : 0)), 0, 100);
  for (const s of D) s.morale = clamp(Math.round(s.morale - 6 - shareD * 60 + (shareA > shareD ? 4 : 0)), 0, 100);

  // Kaçma
  const steamShare = (sqs: Squadron[]) => {
    const w = sqs.reduce((s, q) => s + warshipCount(q.ships), 0);
    return w > 0 ? sqs.reduce((s, q) => s + q.ships.steam_frigate + q.ships.ironclad + q.ships.dreadnought, 0) / w : 0;
  };
  const tryEvade = (sqs: Squadron[], tac: NavalTacticId, enemyTac: NavalTacticId) => {
    if (tac !== 'naval_evade') return false;
    const chance = clamp(0.35 + steamShare(sqs) * 0.3 - (enemyTac === 'naval_close' ? 0.15 : 0), 0.1, 0.85);
    return Math.random() < chance;
  };
  const aEscaped = tryEvade(A, tA, tD);
  const dEscaped = !aEscaped && tryEvade(D, tD, tA);
  if (aEscaped) {
    notes.push(`${state.nations[f.attackerId]?.shortName} filosu çatışmadan sıyrılıp çekildi`);
    for (const s of A) { s.frontId = null; retreatSquadron(state, s, f.zoneId); }
  } else if (dEscaped) {
    notes.push(`${state.nations[f.defenderId]?.shortName} filosu çatışmadan sıyrılıp çekildi`);
    for (const s of D) { s.frontId = null; retreatSquadron(state, s, f.zoneId); }
  }

  // Savaş katkısı: batırılan düşman gemileri, taraf içinde güç oranına göre bölünür
  addContributionSplit(state, A.map((q) => ({ nationId: q.ownerId, weight: rawWarPower(q.ships) + 1 })), f.defenderId, lostD * 2 + tlD * 0.5);
  addContributionSplit(state, D.map((q) => ({ nationId: q.ownerId, weight: rawWarPower(q.ships) + 1 })), f.attackerId, lostA * 2 + tlA * 0.5);

  return {
    turn: state.turn,
    year: state.year,
    season: state.season,
    attackerTactic: tA,
    defenderTactic: tD,
    attackerLost: lostA,
    defenderLost: lostD,
    attackerTransportsLost: tlA,
    defenderTransportsLost: tlD,
    notes,
  };
}

function removeEmptySquadrons(state: WorldState) {
  for (const s of getSquadrons(state)) {
    if (squadronShipCount(s) > 0 || s.refit) continue;
    if (s.cargo) {
      const owner = state.nations[s.ownerId];
      if (s.ownerId === state.playerNationId || owner) chronicle(state, `${s.name} battı; taşıdığı ${s.cargo.name} denizde yok oldu.`, 'sunk');
    }
    delete state.squadrons![s.id];
  }
}

function tickNavalFronts(state: WorldState) {
  for (const f of [...getNavalFronts(state)]) {
    if (!isAtWar(state, f.attackerId, f.defenderId)) {
      f.log.unshift('Barış: deniz muharebesi sona erdi.');
      closeNavalFront(state, f);
      continue;
    }
    const A = sideSquadrons(state, f, 'attacker');
    const D = sideSquadrons(state, f, 'defender');
    if (A.length === 0 || D.length === 0) {
      closeNavalFront(state, f);
      continue;
    }
    f.seasons += 1;
    const rep = resolveNavalSeason(state, f);
    f.reports.unshift(rep);
    if (f.reports.length > 6) f.reports.length = 6;
    f.attackerTactic = null;
    f.defenderTactic = null;
    // Bitiş: bir taraf yok olduysa ya da morali çöktüyse çekilir
    const A2 = sideSquadrons(state, f, 'attacker');
    const D2 = sideSquadrons(state, f, 'defender');
    const broken = (sqs: Squadron[]) => sqs.length === 0 || sqs.every((s) => warshipCount(s.ships) === 0 && s.ships.transport === 0) || sqs.reduce((s, q) => s + q.morale, 0) / sqs.length < 22;
    const aBroken = broken(A2);
    const dBroken = !aBroken && broken(D2);
    const noWarships = (sqs: Squadron[]) => sqs.every((s) => warshipCount(s.ships) === 0);
    if (aBroken || (noWarships(A2) && !noWarships(D2))) {
      for (const s of A2) { s.frontId = null; retreatSquadron(state, s, f.zoneId); }
      f.log.unshift(`${state.nations[f.attackerId]?.shortName} filosu yenilip çekildi.`);
      announceNavalEnd(state, f, 'defender');
      closeNavalFront(state, f);
    } else if (dBroken || (noWarships(D2) && !noWarships(A2))) {
      for (const s of D2) { s.frontId = null; retreatSquadron(state, s, f.zoneId); }
      f.log.unshift(`${state.nations[f.defenderId]?.shortName} filosu yenilip çekildi.`);
      announceNavalEnd(state, f, 'attacker');
      closeNavalFront(state, f);
    } else if (sideSquadrons(state, f, 'attacker').length === 0 || sideSquadrons(state, f, 'defender').length === 0) {
      closeNavalFront(state, f);
    }
  }
  removeEmptySquadrons(state);
}

function announceNavalEnd(state: WorldState, f: NavalFront, winner: 'attacker' | 'defender') {
  const w = winner === 'attacker' ? f.attackerId : f.defenderId;
  const l = winner === 'attacker' ? f.defenderId : f.attackerId;
  const pid = state.playerNationId;
  // Savaş skoru ve prestij
  const war = warBetween(state, w, l);
  if (war) {
    const onAtt = war.attackerId === w || !!war.attackerAllies?.includes(w);
    war.warScore = clamp(war.warScore + (onAtt ? 6 : -6), -100, 100);
  }
  if (state.nations[w]) state.nations[w].prestige += 2;
  if (w === pid || l === pid) {
    chronicle(state, `${zoneName(f.zoneId)} deniz muharebesi ${f.seasons} mevsim sürdü; ${state.nations[w]?.shortName} bölgeye hâkim oldu.`, 'nend');
  }
}

/** Bölgede karşılaşan düşman filoları muharebeye tutuşur; var olan muharebeye yeni gelenler katılır */
function openNewNavalFronts(state: WorldState) {
  const byZone = new Map<string, Squadron[]>();
  for (const s of getSquadrons(state)) {
    if (squadronShipCount(s) === 0) continue;
    const l = byZone.get(s.zoneId);
    if (l) l.push(s);
    else byZone.set(s.zoneId, [s]);
  }
  for (const [zoneId, sqs] of byZone) {
    // Var olan muharebeye katılım
    for (const f of getNavalFronts(state).filter((x) => x.zoneId === zoneId)) {
      for (const s of sqs) {
        if (s.frontId) continue;
        const war = warBetween(state, f.attackerId, f.defenderId);
        if (!war) continue;
        if (sameSide(war, s.ownerId, f.attackerId) && isAtWar(state, s.ownerId, f.defenderId)) { f.attackerSquadronIds.push(s.id); s.frontId = f.id; }
        else if (sameSide(war, s.ownerId, f.defenderId) && isAtWar(state, s.ownerId, f.attackerId)) { f.defenderSquadronIds.push(s.id); s.frontId = f.id; }
      }
    }
    const free = sqs.filter((s) => !s.frontId);
    for (const s of free) {
      if (s.frontId) continue;
      const enemy = free.find((o) => !o.frontId && o.ownerId !== s.ownerId && isAtWar(state, s.ownerId, o.ownerId));
      if (!enemy) continue;
      const war = warBetween(state, s.ownerId, enemy.ownerId);
      const mine = free.filter((o) => !o.frontId && (o.ownerId === s.ownerId || (war && sameSide(war, o.ownerId, s.ownerId) && isAtWar(state, o.ownerId, enemy.ownerId))));
      const theirs = free.filter((o) => !o.frontId && (o.ownerId === enemy.ownerId || (war && sameSide(war, o.ownerId, enemy.ownerId) && isAtWar(state, o.ownerId, s.ownerId))));
      // Bölgeye son giren saldıran sayılır
      const mineArrived = mine.some((o) => o.lastZoneId && o.lastZoneId !== zoneId);
      if (mineArrived) openNavalFront(state, zoneId, mine, theirs);
      else openNavalFront(state, zoneId, theirs, mine);
    }
  }
}

function tickMovement(state: WorldState) {
  for (const sq of getSquadrons(state)) {
    if (!sq.march || sq.frontId || sq.refit) continue;
    sq.march.points += getSquadronSpeed(state, sq);
    while (sq.march && sq.march.path.length > 0) {
      const next = sq.march.path[0];
      const cost = SEA_ZONE_BY_ID[next]?.size ?? 1;
      if (sq.march.points < cost) break;
      if (!straitOpen(state, sq.ownerId, sq.zoneId, next)) {
        if (sq.ownerId === state.playerNationId) chronicle(state, `${sq.name}: boğaz düşman elinde, geçilemedi.`, 'strait');
        sq.march = null;
        break;
      }
      sq.march.points -= cost;
      sq.lastZoneId = sq.zoneId;
      sq.zoneId = next;
      sq.march.path.shift();
      // Düşman filosunun bulunduğu bölgede durur (yakalanır)
      if (hostileSquadronsIn(state, sq.ownerId, next).length > 0) break;
    }
    if (sq.march && sq.march.path.length === 0) sq.march = null;
  }
}

function tickLandings(state: WorldState) {
  for (const sq of getSquadrons(state)) {
    if (!sq.cargo || !sq.landingTargetId || sq.march || sq.frontId) continue;
    const target = state.provinces[sq.landingTargetId];
    if (!target || !getProvinceZones(target.id).includes(sq.zoneId)) continue;
    if (hostileSquadronsIn(state, sq.ownerId, sq.zoneId).length > 0) continue;
    const res = landCargo(state, sq.id, target.id, false);
    if (!res.ok) {
      sq.landingTargetId = null;
      if (sq.ownerId === state.playerNationId) chronicle(state, `${sq.name}: çıkarma yapılamadı — ${res.msg}`, 'landfail');
    }
  }
}

function tickMorale(state: WorldState) {
  for (const sq of getSquadrons(state)) {
    if (sq.frontId) continue;
    const cap = isOwnPortZone(state, sq.ownerId, sq.zoneId) ? 85 : 70;
    const gain = isOwnPortZone(state, sq.ownerId, sq.zoneId) ? 10 : 3;
    if (sq.morale < cap) sq.morale = Math.min(cap, sq.morale + gain);
  }
}

// ───────────────────────── Yapay zekâ ─────────────────────────

function aiNaval(state: WorldState, n: Nation) {
  const mine = getNationSquadrons(state, n.id).filter((s) => !s.refit);
  if (mine.length === 0) return;
  const home = getNationHomeZone(state, n.id);
  // Aynı bölgedeki boştaki filoları birleştir
  for (const s of mine) {
    if (!state.squadrons?.[s.id] || s.frontId || s.march || s.cargo) continue;
    const other = mine.find((o) => o.id !== s.id && state.squadrons?.[o.id] && o.zoneId === s.zoneId && !o.frontId && !o.march && !o.cargo && !o.refit);
    if (other) mergeSquadrons(state, s.id, other.id);
  }
  const fleets = getNationSquadrons(state, n.id).filter((s) => !s.refit && !s.frontId && !s.cargo);
  const enemies = Object.values(state.nations).filter((e) => e.id !== n.id && isAtWar(state, n.id, e.id));
  for (const sq of fleets) {
    if (warshipCount(sq.ships) === 0) continue;
    const myPow = getSquadronPower(state, sq);
    let target: string | null = null;
    if (enemies.length > 0) {
      // En zayıf düşman filosunu ya da kıyısı korumasız düşmanı ara
      let best: { zone: string; score: number } | null = null;
      for (const e of enemies) {
        const eSqs = getNationSquadrons(state, e.id).filter((s) => warshipCount(s.ships) > 0);
        const ePow = eSqs.reduce((s, q) => s + getSquadronPower(state, q), 0);
        if (ePow > myPow * 1.25) continue; // çok güçlü düşmanla açık denizde karşılaşma
        const biggest = eSqs.sort((a, b) => getSquadronPower(state, b) - getSquadronPower(state, a))[0];
        const zone = biggest && myPow >= getSquadronPower(state, biggest) * 1.2 ? biggest.zoneId : getNationHomeZone(state, e.id);
        if (!zone) continue;
        const path = findSeaPath(state, n.id, sq.zoneId, zone);
        if (!path || pathCost(path) > 6) continue; // dünyanın öbür ucuna sefer yok
        const score = -pathCost(path) + (myPow / Math.max(1, ePow)) * 2;
        if (!best || score > best.score) best = { zone, score };
      }
      target = best?.zone ?? home;
      const threatHere = hostileSquadronsIn(state, n.id, sq.zoneId).reduce((s, q) => s + getSquadronPower(state, q), 0);
      if (threatHere > myPow * 1.4 && home) target = home;
    } else {
      target = home;
    }
    if (!target || target === sq.zoneId) continue;
    if (sq.march?.targetZoneId === target) continue;
    orderSquadronMove(state, sq.id, target, false);
  }
  // Barışta, parası olan ülke eski gemilerini yeniler
  if (enemies.length === 0 && n.treasury > 600) {
    for (const sq of getNationSquadrons(state, n.id)) {
      const info = getRefitInfo(state, sq);
      if (info.canRefit && info.count >= 2 && n.treasury - info.cost > 400) refitSquadron(state, sq.id, false);
    }
  }
  // Ticaret filosu
  if (n.treasury > 450 && Math.random() < 0.12) {
    const cap = getMerchantCap(state, n.id);
    const queued = (n.shipQueue ?? []).filter((o) => o.cls === 'merchant').length;
    if ((n.merchantShips ?? 0) + queued < Math.min(cap, getNationProvinces(state, n.id).filter((p) => p.hasPort).length * 2)) {
      const port = getNationProvinces(state, n.id).find((p) => p.hasPort && getProvinceZones(p.id).length > 0 && (p.controllerId ?? p.ownerId) === n.id);
      if (port) queueShipBuild(state, n.id, 'merchant', port.id, 1, false);
    }
  }
}

/** Yapay zekâ savaş gemisi siparişi (askerî yapay zekâ çağırır) */
export function aiQueueWarship(state: WorldState, n: Nation): boolean {
  const port = getHomePorts(state, n.id)[0];
  if (!port) return false;
  return queueShipBuild(state, n.id, getBestWarshipClass(n), port.id, 1, false).ok;
}

// ───────────────────────── Taktik seçimi ─────────────────────────

export function setNavalTactic(state: WorldState, frontId: string, tactic: NavalTacticId): { ok: boolean; msg: string } {
  const f = getNavalFronts(state).find((x) => x.id === frontId);
  if (!f) return { ok: false, msg: 'Deniz muharebesi bulunamadı.' };
  const side = playerSideOf(state, f);
  if (!side) return { ok: false, msg: 'Bu muharebede filonuz yok.' };
  if (!NAVAL_TACTICS.includes(tactic)) return { ok: false, msg: 'Geçersiz taktik.' };
  const n = state.nations[state.playerNationId];
  if (!f.tacticPaidTurn) f.tacticPaidTurn = {};
  if (f.tacticPaidTurn[n.id] !== state.turn) {
    const ord = spendOrder(n, 1);
    if (!ord.ok) return ord;
    f.tacticPaidTurn[n.id] = state.turn;
  }
  if (side === 'attacker') f.attackerTactic = tactic;
  else f.defenderTactic = tactic;
  return { ok: true, msg: `${zoneName(f.zoneId)}: bu mevsim "${NAVAL_TACTIC_META[tactic].label}" uygulanacak.` };
}

// ───────────────────────── Mevsim işleyişi ─────────────────────────

export function tickNaval(state: WorldState): void {
  if (!state.squadrons) state.squadrons = {};
  tickShipQueues(state);
  tickRefits(state);
  for (const n of Object.values(state.nations)) {
    if (n.id === state.playerNationId) continue;
    if (getNationProvinces(state, n.id).length === 0) continue;
    aiNaval(state, n);
  }
  tickNavalFronts(state);
  tickMovement(state);
  openNewNavalFronts(state);
  tickLandings(state);
  tickMorale(state);
  removeEmptySquadrons(state);
  syncFleetTotals(state);
}

// ───────────────────────── Eski kayıtların taşınması ─────────────────────────

/** Eski tek parça "donanma"yı bölgelerdeki filolara dağıtır (bir kez). */
export function migrateNavy(state: WorldState): void {
  if (state.squadrons) {
    if (!Array.isArray(state.navalFronts)) state.navalFronts = [];
    for (const s of Object.values(state.squadrons)) s.ships = normalizeShips(s.ships);
    return;
  }
  state.squadrons = {};
  state.navalFronts = [];
  for (const n of Object.values(state.nations)) {
    const ports = getNationProvinces(state, n.id).filter((p) => p.hasPort && getProvinceZones(p.id).length > 0);
    if (typeof n.merchantShips !== 'number') {
      const per = n.id === 'gbr' || n.id === 'ned' ? 2 : 1;
      n.merchantShips = ports.length * per;
    }
    if (!Array.isArray(n.shipQueue)) n.shipQueue = [];
    const ships = normalizeShips(n.fleet?.ships);
    if (ports.length === 0 || SHIP_CLASSES.every((c) => ships[c] === 0)) continue;
    const home = getNationHomeZone(state, n.id);
    if (!home) continue;
    // Birden çok denize kıyısı olan büyük donanmalar ikiye ayrılır (ör. Brest ve Tulon)
    const zones = [home, ...getNationHomeZones(state, n.id).filter((z) => z !== home)];
    const total = warshipCount(ships);
    if (total >= 8 && zones.length >= 2) {
      const second = emptyShips();
      for (const c of SHIP_CLASSES) {
        second[c] = Math.floor(ships[c] * 0.4);
        ships[c] -= second[c];
      }
      createSquadron(state, n.id, home, ships, 'Ana Filo');
      createSquadron(state, n.id, zones[1], second, `${zoneName(zones[1])} Filosu`);
    } else {
      createSquadron(state, n.id, home, ships, 'Ana Filo');
    }
  }
  syncFleetTotals(state);
}
