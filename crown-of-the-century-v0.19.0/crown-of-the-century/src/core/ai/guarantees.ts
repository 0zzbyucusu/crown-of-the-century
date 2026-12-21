import { getDiplomaticAgreementBreakdown } from '../actions/diplomacy';
import { clamp, getNationProvinces, isAtWar } from '../simulation';
import { Nation, WorldState } from '../types';

// Büyük güç garantileri: büyük güçler çevrelerindeki küçük devletlerin bağımsızlığını güvence altına alır.
// Garantör, garanti altındaki devlete saldırılırsa savunma çağrısı alır (ittifak gibi katılıp katılmamaya karar verir).
// Örnek: Avusturya Saksonya'yı garanti ediyorsa Prusya Saksonya'ya saldırınca Avusturya'yla da karşılaşabilir.

export function isGreatPower(state: WorldState, n: Nation): boolean {
  return n.prestige >= 60 && getNationProvinces(state, n.id).length >= 5 && !n.overlordId;
}

export function isSmallState(state: WorldState, n: Nation): boolean {
  return getNationProvinces(state, n.id).length <= 3 && n.prestige < 50;
}

export function getGuarantors(state: WorldState, wardId: string): Nation[] {
  return Object.values(state.nations).filter((g) => g.id !== wardId && g.relations[wardId]?.guarantee);
}

function maxGuarantees(n: Nation): number {
  return n.prestige >= 75 ? 3 : 2;
}

// Büyük gücün iki eyalet uzaklığındaki devletler: kendi sınırı ve sınırının ötesi
function nearbyNations(state: WorldState, n: Nation): Set<string> {
  const mine = new Set(getNationProvinces(state, n.id).map((p) => p.id));
  const ring1 = new Set<string>();
  for (const id of mine) for (const nb of state.provinces[id]?.neighbors ?? []) if (!mine.has(nb)) ring1.add(nb);
  const ring2 = new Set<string>(ring1);
  for (const id of ring1) for (const nb of state.provinces[id]?.neighbors ?? []) if (!mine.has(nb)) ring2.add(nb);
  const out = new Set<string>();
  for (const id of ring2) {
    const o = state.provinces[id]?.ownerId;
    if (o && o !== n.id) out.add(o);
  }
  return out;
}

// Garantiyi sürdürmenin anlamı kalmadıysa kaldır
function pruneGuarantees(state: WorldState, n: Nation): void {
  for (const [wid, rel] of Object.entries(n.relations)) {
    if (!rel?.guarantee) continue;
    const ward = state.nations[wid];
    const gone = !ward || getNationProvinces(state, wid).length === 0;
    if (gone || rel.score < -20 || isAtWar(state, n.id, wid) || (ward && !isSmallState(state, ward)) || ward?.overlordId) {
      rel.guarantee = false;
    }
  }
}

// Başkentler arası uzaklık (harita birimi): garanti yalnız yakın çevreye verilir
const GUARANTEE_RANGE = 70;
function capitalDistance(state: WorldState, a: Nation, b: Nation): number {
  const x = state.provinces[a.capitalProvinceId];
  const y = state.provinces[b.capitalProvinceId];
  if (!x || !y) return Infinity;
  return Math.hypot(x.cx - y.cx, x.cy - y.cy);
}

function pickWard(state: WorldState, n: Nation): Nation | null {
  const near = nearbyNations(state, n);
  const greats = Object.values(state.nations).filter((g) => g.id !== n.id && isGreatPower(state, g));
  let best: { ward: Nation; score: number } | null = null;
  for (const wid of near) {
    const w = state.nations[wid];
    if (!w) continue;
    if (!isSmallState(state, w) || w.overlordId || n.relations[wid]?.guarantee) continue;
    const dist = capitalDistance(state, n, w);
    if (dist > GUARANTEE_RANGE) continue;
    // Din farkı: İslam ile Hristiyan dünya arasında garanti olmaz; mezhep farkı isteği azaltır
    const relA = state.provinces[n.capitalProvinceId]?.religionMix?.[0]?.name ?? '';
    const relB = state.provinces[w.capitalProvinceId]?.religionMix?.[0]?.name ?? '';
    if (relA !== relB && (relA === 'İslam' || relB === 'İslam')) continue;
    const faithPen = relA !== relB ? 8 : 0;
    if (isAtWar(state, n.id, wid)) continue;
    const rel = n.relations[wid]?.score ?? 0;
    if (rel < 0) continue;
    if (getGuarantors(state, wid).length >= 2) continue;
    // Rakip bir büyük güce (ilişkisi kötü, müttefik değil) komşu olan küçük devlet daha çok korunmaya değer
    const wardProvs = getNationProvinces(state, wid);
    // Tehdit: rakip büyük güç ne kadar yakınsa küçük devlet o kadar tehlikede
    let exposure = 0;
    for (const g of greats) {
      if (n.relations[g.id]?.alliance || (n.relations[g.id]?.score ?? 0) >= 0) continue;
      if (!wardProvs.some((p) => p.neighbors.some((nb) => state.provinces[nb]?.ownerId === g.id))) continue;
      exposure = Math.max(exposure, 30 + Math.max(0, (60 - capitalDistance(state, g, w)) / 2));
    }
    const score = rel * 0.5 + exposure + (GUARANTEE_RANGE - dist) / 2 - faithPen + Math.random() * 8;
    if (!best || score > best.score) best = { ward: w, score };
  }
  return best?.ward ?? null;
}

function grant(state: WorldState, n: Nation, w: Nation, quiet = false): boolean {
  // Oyun başındaki garantiler tarihsel çerçevedir; sonradan verilenler küçük devletin rızasını ister
  if (!quiet && !getDiplomaticAgreementBreakdown(state, n, w, 'guarantee').willAccept) return false;
  if (!n.relations[w.id]) n.relations[w.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  if (!w.relations[n.id]) w.relations[n.id] = { score: 0, alliance: false, tradeAgreement: false, embargo: false };
  n.relations[w.id].guarantee = true;
  n.relations[w.id].score = clamp(n.relations[w.id].score + 10, -100, 100);
  w.relations[n.id].score = clamp(w.relations[n.id].score + 10, -100, 100);
  if (!quiet) {
    state.chronicle.unshift({
      id: `aiguar_${n.id}_${w.id}_${state.turn}`,
      year: state.year,
      season: state.season,
      category: 'diplomasi',
      text: `${n.shortName}, ${w.shortName} devletinin bağımsızlığını garanti etti.`,
    });
  }
  return true;
}

// Yılda bir (kış): yapay zekâ büyük güçleri garantilerini gözden geçirir
export function aiManageGuarantees(state: WorldState, n: Nation): void {
  if (n.id === state.playerNationId) return;
  pruneGuarantees(state, n);
  if (state.season !== 'kis' || !isGreatPower(state, n)) return;
  const count = Object.values(n.relations).filter((r) => r?.guarantee).length;
  if (count >= maxGuarantees(n) || Math.random() > 0.6) return;
  const w = pickWard(state, n);
  if (w) grant(state, n, w);
}

// Oyun başında: her yapay zekâ büyük gücü çevresinden 1–2 küçük devleti garanti eder
export function seedInitialGuarantees(state: WorldState): void {
  if (state.guaranteesSeeded) return;
  state.guaranteesSeeded = true;
  const greats = Object.values(state.nations)
    .filter((n) => n.id !== state.playerNationId && isGreatPower(state, n))
    .sort((a, b) => b.prestige - a.prestige);
  for (const n of greats) {
    const want = maxGuarantees(n);
    for (let i = 0; i < want; i++) {
      const w = pickWard(state, n);
      if (!w || !grant(state, n, w, true)) break;
    }
  }
}
