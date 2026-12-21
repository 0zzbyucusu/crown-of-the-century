// Crown of the Century — Kayıt yuvaları ve oyun ayarları (tarayıcı depolaması).
// Bir kayıt ~0,7–1 MB tuttuğu için 3 yuva güvenli sınırdır (tarayıcı ~5 MB'a izin verir).
import type { Season } from './types';

export const SLOT_COUNT = 3;
const LEGACY_KEY = 'crown_of_the_century_save_v1';
const slotKey = (n: number) => `cotc_slot_${n}`;
const META_KEY = 'cotc_slots_meta';
const ACTIVE_KEY = 'cotc_active_slot';
const SETTINGS_KEY = 'cotc_settings';

export interface SlotMeta {
  slot: number;
  nationId: string;
  nationName: string;
  color: string;
  year: number;
  season: Season;
  turn: number;
  savedAt: number;
  gameOver?: boolean;
}

export interface GameSettings {
  sound: boolean;
  uiScale: number; // 0.9 · 1 · 1.1 · 1.25
  autosave: 'action' | 'turn'; // her eylemde ya da yalnızca tur sonunda
}

export const DEFAULT_SETTINGS: GameSettings = { sound: true, uiScale: 1, autosave: 'action' };

const ls = (): Storage | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

export function getSettings(): GameSettings {
  try {
    const raw = ls()?.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: GameSettings): void {
  try {
    ls()?.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* depolama dolu */
  }
}

function readMeta(): Record<number, SlotMeta> {
  try {
    const raw = ls()?.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as Record<number, SlotMeta>) : {};
  } catch {
    return {};
  }
}

function writeMeta(m: Record<number, SlotMeta>) {
  try {
    ls()?.setItem(META_KEY, JSON.stringify(m));
  } catch {
    /* yoksay */
  }
}

// Eski tek kayıt varsa 1. yuvaya taşınır (bir kez)
export function migrateLegacySave(): void {
  const s = ls();
  if (!s) return;
  try {
    const legacy = s.getItem(LEGACY_KEY);
    if (!legacy) return;
    if (!s.getItem(slotKey(1))) {
      s.setItem(slotKey(1), legacy);
      const w = JSON.parse(legacy);
      const nat = w?.nations?.[w.playerNationId];
      const m = readMeta();
      m[1] = {
        slot: 1,
        nationId: w.playerNationId,
        nationName: nat?.shortName ?? w.playerNationId,
        color: nat?.color ?? '#888',
        year: w.year,
        season: w.season,
        turn: w.turn,
        savedAt: Date.now(),
        gameOver: !!w.gameOver,
      };
      writeMeta(m);
      if (!s.getItem(ACTIVE_KEY)) s.setItem(ACTIVE_KEY, '1');
    }
    s.removeItem(LEGACY_KEY);
  } catch {
    /* yoksay */
  }
}

export function getActiveSlot(): number {
  const v = Number(ls()?.getItem(ACTIVE_KEY) ?? 1);
  return v >= 1 && v <= SLOT_COUNT ? v : 1;
}

export function setActiveSlot(n: number): void {
  try {
    ls()?.setItem(ACTIVE_KEY, String(n));
  } catch {
    /* yoksay */
  }
}

export function listSlots(): Array<SlotMeta | null> {
  const m = readMeta();
  const out: Array<SlotMeta | null> = [];
  for (let i = 1; i <= SLOT_COUNT; i++) out.push(m[i] && ls()?.getItem(slotKey(i)) ? m[i] : null);
  return out;
}

export function getLatestSlot(): SlotMeta | null {
  return listSlots()
    .filter((x): x is SlotMeta => !!x)
    .sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;
}

export function firstEmptySlot(): number | null {
  const slots = listSlots();
  const i = slots.findIndex((x) => !x);
  return i >= 0 ? i + 1 : null;
}

// Ham yazma: başarılıysa true. Depolama doluysa false.
export function writeSlotRaw(n: number, json: string, meta: Omit<SlotMeta, 'slot' | 'savedAt'>): boolean {
  const s = ls();
  if (!s) return false;
  try {
    s.setItem(slotKey(n), json);
    const m = readMeta();
    m[n] = { ...meta, slot: n, savedAt: Date.now() };
    writeMeta(m);
    return true;
  } catch {
    return false;
  }
}

export function readSlotRaw(n: number): string | null {
  try {
    return ls()?.getItem(slotKey(n)) ?? null;
  } catch {
    return null;
  }
}

export function deleteSlot(n: number): void {
  try {
    ls()?.removeItem(slotKey(n));
    const m = readMeta();
    delete m[n];
    writeMeta(m);
  } catch {
    /* yoksay */
  }
}
