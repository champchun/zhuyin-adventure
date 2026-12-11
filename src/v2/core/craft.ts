import type { SaveV2 } from './save';
import { SYLLABLES } from '../data/syllables';
import { RECIPES, recipeUnlocked } from '../data/recipes';
import { invalidNote, keyOf } from './syllable';
import type { Parts } from './syllable';
import { addItem, hasItem } from './inventory';
import { CONSONANTS, VOWELS } from '../../data/symbols';

export type CraftResult =
  | { kind: 'invalid'; key: string; note: string }
  | { kind: 'locked'; key: string }
  | { kind: 'made'; key: string; word: string; save: SaveV2; isNew: boolean };

export function craft(save: SaveV2, parts: Parts): CraftResult {
  const key = keyOf(parts);
  const def = SYLLABLES[key];
  if (!def) return { kind: 'invalid', key, note: invalidNote(parts) };
  if (!RECIPES[key] || !recipeUnlocked(save, key)) return { kind: 'locked', key };
  const isNew = !hasItem(save, key);
  return { kind: 'made', key, word: def.word, save: addItem(save, key), isNew };
}

export type CraftSlots = { c: string | null; m: string | null; v: string | null };
type Slot = 'c' | 'm' | 'v';
export const CRAFT_HAND: { c: string[]; m: string[]; v: string[] } = {
  // ㄧㄨㄩ 只放在介音格，韻母格不重複出現；單拼 ㄅㄨ 這類音節就是「聲母＋介音」。
  c: [...CONSONANTS], m: ['ㄧ', 'ㄨ', 'ㄩ'], v: VOWELS.filter((s) => !['ㄧ', 'ㄨ', 'ㄩ'].includes(s)),
};
export const emptySlots = (): CraftSlots => ({ c: null, m: null, v: null });
export const place = (s: CraftSlots, k: Slot, sym: string): CraftSlots =>
  CRAFT_HAND[k].includes(sym) ? { ...s, [k]: sym } : s;
export const clearSlot = (s: CraftSlots, k: Slot): CraftSlots => ({ ...s, [k]: null });
export const canCraft = (s: CraftSlots): boolean => s.c !== null && (s.m !== null || s.v !== null);
export const slotParts = (s: CraftSlots): Parts | null => {
  if (s.c === null) return null;
  if (s.v !== null) return s.m ? { c: s.c, m: s.m, v: s.v } : { c: s.c, v: s.v };
  return s.m ? { c: s.c, v: s.m } : null; // 只有介音：ㄅ＋ㄨ ＝ ㄅㄨ
};
