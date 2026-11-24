// 戰鬥畫面右邊答題區（三層格子）的狀態。純邏輯、不可變：每個函式回傳新物件。
import type { ZoneDef } from '../data/zone1';
import type { Parts } from './syllable';

export type SlotKey = 'c' | 'm' | 'v';
export type Slots = { c: string | null; m: string | null; v: string | null };

export const initialSlots = (z: ZoneDef): Slots => ({ c: z.locked?.c ?? null, m: z.locked?.m ?? null, v: z.locked?.v ?? null });

export function placeCard(s: Slots, k: SlotKey, sym: string, z: ZoneDef): Slots {
  if (z.locked?.[k] || !z.hand[k].includes(sym)) return s;
  return { ...s, [k]: sym };
}
export function removeCard(s: Slots, k: SlotKey, z: ZoneDef): Slots {
  if (z.locked?.[k]) return s;
  return { ...s, [k]: null };
}
export const clearUnlocked = (_s: Slots, z: ZoneDef): Slots => initialSlots(z);

export const canCast = (s: Slots): boolean => !!(s.c && s.v);
export function toParts(s: Slots): Parts | null {
  if (!s.c || !s.v) return null;
  return s.m ? { c: s.c, m: s.m, v: s.v } : { c: s.c, v: s.v };
}
