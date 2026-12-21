// Hükümet kuralları: başbakan atama, kabine ve koalisyon kilitleri, tarihî karakterler,
// her grubun devlet adamı olması ve meşruti monarşi seçimleri.
import { pickRandomName } from './data/politicsData';
import {
  FACTION_TIMELINE,
  HISTORICAL_FIGURES,
  HistoricalFigure,
  ROYAL_FIGURES,
  START_CABINETS,
  START_CHARACTER_DEATHS,
} from './data/historicalFigures';
import { CabinetSlot, Character, IdeologyId, Nation, WorldState } from './types';

const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const SLOT_LOCK_TURNS = 4; // bakanlık koltuğu: 1 yıl
export const PM_LOCK_TURNS = 8; // başbakanlık: 2 yıl
export const COALITION_LOCK_TURNS = 4; // koalisyon değişikliği: 1 yıl
export const PARLIAMENT_TERM_YEARS = 5;

export type HeadOfGovRule = 'appointed' | 'parliament' | 'elected';

export function getHeadOfGovRule(n: Nation): HeadOfGovRule {
  if (n.government === 'constitutional_monarchy') return 'parliament';
  if (n.government === 'republic') return 'elected';
  return 'appointed';
}

export const HEAD_OF_GOV_RULE_TEXT: Record<HeadOfGovRule, string> = {
  appointed:
    'Mutlak yönetim: hükümdar başbakanı devlet adamları arasından atar. Atamadan sonra 2 yıl değiştirilemez; görevden alınan başbakanın grubu küser.',
  parliament:
    'Meşruti yönetim: başbakan, hükümet koalisyonundaki en güçlü grubun devlet adamlarından seçilir. Seçimi kaybeden hükümet düşer ve başbakanı meclis belirler.',
  elected:
    'Cumhuriyet: hükümet başkanı seçimle belirlenir. Seçimden sonra iktidardaki en güçlü grubun önderi otomatik olarak göreve gelir.',
};

export function isStatesman(c: Character): boolean {
  return c.alive && !c.exiled && (c.role === 'minister' || c.role === 'leader') && !c.isDynasty;
}

export function getGovCoalitionClout(n: Nation): number {
  return n.factions.filter((f) => f.inGovernment).reduce((a, f) => a + f.clout, 0);
}

export function getStrongestGovFaction(n: Nation) {
  return [...n.factions].filter((f) => f.inGovernment).sort((a, b) => b.clout - a.clout)[0] ?? null;
}

const statScore = (c: Character, slot: CabinetSlot) =>
  slot === 'treasurer' ? c.stewardship * 2 + c.admin : slot === 'foreign' ? c.diplomacy * 2 + c.admin : c.admin * 2 + c.diplomacy;

// Başbakanlık için uygun adaylar (kurala göre)
export function getChancellorCandidates(n: Nation): Character[] {
  const rule = getHeadOfGovRule(n);
  const statesmen = n.characters.filter(isStatesman);
  if (rule === 'appointed') return statesmen.filter((c) => c.loyalty >= 40);
  const top = getStrongestGovFaction(n);
  if (!top) return [];
  return statesmen.filter((c) => c.ideology === top.id);
}

// Bir koltuk için adaylar: başbakanlık kurala bağlı, diğerleri tüm devlet adamları ve subaylar
export function getSlotCandidates(n: Nation, slot: CabinetSlot): Character[] {
  if (slot === 'chancellor') return getChancellorCandidates(n);
  return n.characters.filter(
    (c) => c.alive && !c.exiled && c.role !== 'ruler' && c.role !== 'heir' && !(c.isDynasty && c.role !== 'minister')
  );
}

// Koltuk kilidi: yalnızca koltuk doluysa geçerlidir (ölüm/sürgünle boşalan koltuk hemen doldurulabilir)
export function getSlotLockRemaining(state: WorldState, n: Nation, slot: CabinetSlot): number {
  const holderId = n.cabinet?.[slot];
  if (!holderId) return 0;
  const holder = n.characters.find((c) => c.id === holderId);
  if (!holder || !holder.alive || holder.exiled) return 0;
  const until = n.cabinetLocks?.[slot] ?? 0;
  return Math.max(0, until - state.turn);
}

export function lockSlot(state: WorldState, n: Nation, slot: CabinetSlot): void {
  if (!n.cabinetLocks) n.cabinetLocks = {};
  n.cabinetLocks[slot] = state.turn + (slot === 'chancellor' ? PM_LOCK_TURNS : SLOT_LOCK_TURNS);
}

export function getCoalitionLockRemaining(state: WorldState, n: Nation): number {
  return Math.max(0, (n.coalitionLockUntil ?? 0) - state.turn);
}

function seatCharacter(n: Nation, slot: CabinetSlot, c: Character | null): void {
  if (!n.cabinet) n.cabinet = {};
  const prevId = n.cabinet[slot];
  if (prevId) {
    const prev = n.characters.find((x) => x.id === prevId);
    if (prev && prev.cabinetSlot === slot) prev.cabinetSlot = null;
  }
  if (c) {
    if (c.cabinetSlot && c.cabinetSlot !== slot) n.cabinet[c.cabinetSlot] = null;
    c.cabinetSlot = slot;
  }
  n.cabinet[slot] = c ? c.id : null;
}

// ─── Devlet adamı üretimi ───

function makeStatesman(state: WorldState, n: Nation, ideology: IdeologyId, factionName: string): Character {
  const r = () => Math.floor(Math.random() * 5);
  return {
    id: `gen_${n.id}_${state.turn}_${ideology}_${Math.floor(Math.random() * 99999)}`,
    name: pickRandomName(n.id, 'male'),
    title: `${factionName} Devlet Adamı`,
    role: 'minister',
    age: 34 + Math.floor(Math.random() * 18),
    health: 80 + Math.floor(Math.random() * 15),
    admin: 3 + r(),
    martial: 1 + Math.floor(Math.random() * 4),
    diplomacy: 3 + r(),
    stewardship: 3 + r(),
    loyalty: 60 + Math.floor(Math.random() * 25),
    ideology,
    traits: ['Yeni Nesil'],
    alive: true,
    isDynasty: false,
    plotProgress: 0,
  };
}

// Her grubun en az bir yaşayan devlet adamı olsun; toplamda en az 5 devlet adamı bulunsun
export function ensureFactionStatesmen(state: WorldState, n: Nation): void {
  for (const f of n.factions) {
    const has = n.characters.some((c) => isStatesman(c) && c.ideology === f.id);
    if (!has) n.characters.push(makeStatesman(state, n, f.id, f.name));
  }
  const total = n.characters.filter(isStatesman).length;
  if (total < 5 && n.factions.length > 0) {
    const f = [...n.factions].sort((a, b) => b.clout - a.clout)[total % n.factions.length];
    n.characters.push(makeStatesman(state, n, f.id, f.name));
  }
}

// Grup önder adını, o grubun en etkili devlet adamına bağlar (adı yoksa ya da önder öldüyse)
export function refreshFactionLeaders(n: Nation): void {
  for (const f of n.factions) {
    const leaderAlive = n.characters.some((c) => c.alive && !c.exiled && c.name === f.leaderName);
    if (leaderAlive) continue;
    const best = n.characters
      .filter((c) => c.alive && !c.exiled && c.ideology === f.id && c.role !== 'ruler')
      .sort((a, b) => b.diplomacy + b.admin - (a.diplomacy + a.admin))[0];
    if (best) f.leaderName = best.name;
  }
}

// ─── Kabineyi kurala göre doldur ───

// İktidardaki grupların üyeleri tercih edilir (muhalefet önderi kabineye kolay girmez)
const govBonus = (n: Nation, c: Character) => (n.factions.some((f) => f.inGovernment && f.id === c.ideology) ? 8 : 0);

export function pickChancellorByRule(n: Nation): Character | null {
  const cands = getChancellorCandidates(n);
  return (
    cands.sort((a, b) => statScore(b, 'chancellor') + govBonus(n, b) - (statScore(a, 'chancellor') + govBonus(n, a)))[0] ?? null
  );
}

// Boş koltukları (ya da istenirse tümünü) kurala uygun en iyi adaylarla doldurur
export function autoFillCabinet(state: WorldState, n: Nation, onlyEmpty = true): void {
  if (!n.cabinet) n.cabinet = {};
  const slots: CabinetSlot[] = ['chancellor', 'treasurer', 'foreign', 'interior'];
  for (const slot of slots) {
    const curId = n.cabinet[slot];
    const cur = curId ? n.characters.find((c) => c.id === curId) : null;
    if (onlyEmpty && cur && cur.alive && !cur.exiled) continue;
    let pick: Character | null = null;
    if (slot === 'chancellor') pick = pickChancellorByRule(n);
    else
      pick =
        n.characters
          .filter((c) => isStatesman(c) && (!c.cabinetSlot || c.cabinetSlot === slot))
          .sort((a, b) => statScore(b, slot) + govBonus(n, b) - (statScore(a, slot) + govBonus(n, a)))[0] ?? null;
    if (pick) seatCharacter(n, slot, pick);
    else if (cur && (!cur.alive || cur.exiled)) seatCharacter(n, slot, null);
  }
}

// Kurala aykırı başbakanı (ör. koalisyon değişti) kurala uygun biriyle değiştirir
export function enforceChancellorRule(state: WorldState, n: Nation, reason?: string): boolean {
  const rule = getHeadOfGovRule(n);
  if (rule === 'appointed') return false;
  const curId = n.cabinet?.chancellor;
  const cur = curId ? n.characters.find((c) => c.id === curId) : null;
  const top = getStrongestGovFaction(n);
  if (cur && cur.alive && !cur.exiled && top && cur.ideology === top.id) return false;
  ensureFactionStatesmen(state, n);
  const next = pickChancellorByRule(n);
  if (!next || next.id === cur?.id) return false;
  seatCharacter(n, 'chancellor', next);
  lockSlot(state, n, 'chancellor');
  if (n.id === state.playerNationId) {
    state.chronicle.unshift({
      id: `pm_${n.id}_${state.turn}_${next.id}`,
      year: state.year,
      season: state.season,
      category: 'politika',
      text: `${next.name} yeni hükümet başkanı oldu${reason ? ` (${reason})` : ''}.`,
    });
  }
  return true;
}

// ─── Tarihî karakterler ───

function figureToCharacter(f: HistoricalFigure, year: number): Character {
  return {
    id: f.id,
    name: f.name,
    title: f.title,
    role: f.role,
    age: Math.max(0, year - f.born),
    health: 88,
    admin: f.a,
    martial: f.m,
    diplomacy: f.d,
    stewardship: f.s,
    loyalty: 72,
    ideology: f.ideology,
    traits: f.traits,
    alive: true,
    isDynasty: f.dynasty === true || f.role === 'heir',
    plotProgress: 0,
    historical: true,
    historicalDeath: f.died,
    violentDeath: !!f.violent,
  };
}

function nationIsAlive(state: WorldState, nationId: string): boolean {
  return Object.values(state.provinces).some((p) => p.ownerId === nationId);
}

// O yıla kadar sahneye çıkması gereken tarihî karakterleri ekler
export function spawnHistoricalFigures(state: WorldState, announce = true): void {
  for (const f of [...HISTORICAL_FIGURES, ...ROYAL_FIGURES]) {
    if (f.appear > state.year || f.died < state.year) continue;
    const n = state.nations[f.nationId];
    if (!n || n.characters.some((c) => c.id === f.id)) continue;
    if (!nationIsAlive(state, n.id)) continue;
    // Hanedan üyeleri yalnızca o hanedan hâlâ tahttaysa doğar (cumhuriyet ya da yeni hanedanda doğmaz)
    if (f.dynasty && (n.government === 'republic' || n.voluntaryRegimeChangesUsed)) continue;
    n.characters.push(figureToCharacter(f, state.year));
    if (announce && n.id === state.playerNationId) {
      state.chronicle.unshift({
        id: `fig_${f.id}`,
        year: state.year,
        season: state.season,
        category: 'politika',
        text: `${f.name} (${f.title}) siyaset sahnesine çıktı.`,
      });
    }
  }
}

export function applyStartCharacterDeaths(n: Nation): void {
  for (const c of n.characters) {
    const d = START_CHARACTER_DEATHS[c.id];
    if (d && c.historicalDeath === undefined) {
      c.historicalDeath = d.died;
      c.violentDeath = !!d.violent;
      c.historical = true;
    }
  }
}

export function applyStartCabinet(n: Nation): void {
  const plan = START_CABINETS[n.id];
  n.cabinet = {};
  for (const c of n.characters) c.cabinetSlot = null;
  if (!plan) return;
  for (const [slot, cid] of Object.entries(plan) as Array<[CabinetSlot, string]>) {
    const c = n.characters.find((x) => x.id === cid && x.alive);
    if (c) seatCharacter(n, slot, c);
  }
}

// Tarihî ölüm yılına göre doğal ölüm olasılığı (calendar.ts kullanır)
export function adjustDeathChance(c: Character, year: number, base: number): number {
  if (c.historicalDeath === undefined) return base;
  if (c.violentDeath) return base;
  if (year >= c.historicalDeath) return Math.max(base, 0.6);
  return Math.min(base, 0.03);
}

// ─── Zamanla doğan gruplar ───

export function applyFactionTimeline(state: WorldState): void {
  for (const ev of FACTION_TIMELINE) {
    if (ev.year > state.year) continue;
    const n = state.nations[ev.nationId];
    if (!n || n.factions.some((f) => f.id === ev.faction.id)) continue;
    n.factions.push({ ...ev.faction, leaderName: ev.faction.leaderName ?? '' });
    if (n.id === state.playerNationId && state.turn > 0) {
      state.chronicle.unshift({
        id: `facnew_${n.id}_${ev.faction.id}_${state.year}`,
        year: state.year,
        season: state.season,
        category: 'politika',
        text: `Yeni siyasi akım doğdu: ${ev.faction.name}.`,
      });
    }
  }
}

// ─── Meşruti monarşi seçimleri ───

export function formGovernmentFromParliament(n: Nation): void {
  // Güç × memnuniyet sırasıyla gruplar çoğunluğa (%50) ulaşana kadar koalisyona girer
  const ranked = [...n.factions].sort((a, b) => b.clout * b.approval - a.clout * a.approval);
  let sum = 0;
  const chosen = new Set<string>();
  for (const f of ranked) {
    if (sum >= 50) break;
    chosen.add(f.id);
    sum += f.clout;
  }
  for (const f of n.factions) {
    const was = f.inGovernment;
    f.inGovernment = chosen.has(f.id);
    if (!was && f.inGovernment) f.approval = clampN(f.approval + 10, 2, 98);
  }
}

export function tickParliamentaryElection(
  state: WorldState,
  n: Nation,
  support: number
): void {
  if (n.government !== 'constitutional_monarchy') return;
  if (typeof n.nextElectionYear !== 'number') {
    n.nextElectionYear = state.year + 1 + Math.floor(Math.random() * PARLIAMENT_TERM_YEARS);
    return;
  }
  if (state.year < n.nextElectionYear) return;
  n.nextElectionYear = state.year + PARLIAMENT_TERM_YEARS;
  n.electionSupportPct = support;
  const isPlayer = n.id === state.playerNationId;
  if (support >= 50) {
    n.legitimacy = clampN(n.legitimacy + 4, 5, 100);
    if (isPlayer) {
      state.chronicle.unshift({
        id: `pelec_${n.id}_${state.year}`,
        year: state.year,
        season: state.season,
        category: 'politika',
        text: `${state.year} meclis seçimleri: hükümet koalisyonu %${support} destekle iktidarda kaldı. Sonraki seçim ${n.nextElectionYear}.`,
      });
    }
    return;
  }
  const before = getStrongestGovFaction(n)?.name ?? '';
  formGovernmentFromParliament(n);
  n.stability = clampN(n.stability - 3, 5, 100);
  n.coalitionLockUntil = state.turn + COALITION_LOCK_TURNS;
  enforceChancellorRule(state, n, 'meclis seçimi');
  if (isPlayer) {
    const after = getStrongestGovFaction(n)?.name ?? '';
    state.chronicle.unshift({
      id: `pfall_${n.id}_${state.year}`,
      year: state.year,
      season: state.season,
      category: 'politika',
      text: `${state.year} meclis seçimlerinde hükümet %${support} destekle düştü. ${before} iktidarı kaybetti; yeni koalisyonu ${after} yönetiyor. Sonraki seçim ${n.nextElectionYear}.`,
    });
  }
}

// ─── Yıllık bakım: tüm ülkeler ───

export function tickGovernmentAnnual(state: WorldState): void {
  spawnHistoricalFigures(state);
  applyFactionTimeline(state);
  for (const n of Object.values(state.nations)) {
    // Ölen sıradan karakterleri temizle (tarihî kişiler ve hanedan kayıtta kalır)
    n.characters = n.characters.filter((c) => c.alive || c.historical || c.isDynasty || c.role === 'ruler');
    ensureFactionStatesmen(state, n);
    refreshFactionLeaders(n);
    // Yapay zekâ ülkeleri boş koltukları doldurur ve başbakan kuralına uyar
    if (n.id !== state.playerNationId) {
      autoFillCabinet(state, n, true);
      enforceChancellorRule(state, n);
    } else {
      // Meclisli rejimlerde ölen başbakanın yerini meclis doldurur; mutlak yönetimde oyuncu atar
      const rule = getHeadOfGovRule(n);
      if (rule !== 'appointed') enforceChancellorRule(state, n, 'meclis kararı');
      else {
        const pmId = n.cabinet?.chancellor;
        const pm = pmId ? n.characters.find((c) => c.id === pmId) : null;
        if (!pm || !pm.alive || pm.exiled) {
          state.chronicle.unshift({
            id: `pmempty_${n.id}_${state.year}`,
            year: state.year,
            season: state.season,
            category: 'politika',
            text: 'Başbakanlık boş! Politika > Kabine ekranından yeni bir başbakan atayın (boş koltuk ceza getirir).',
          });
        }
      }
    }
  }
}
