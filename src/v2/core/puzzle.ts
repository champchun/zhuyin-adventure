// 句子謎題的純邏輯（不依賴 DOM／Phaser）：刪音、組音、借字。
import { CONSONANTS } from '../../data/symbols';
import { SYLLABLES } from '../data/syllables';
import { RECIPES, isCritter } from '../data/recipes';
import type { BorrowPuzzle, ComposePuzzle, DeletePuzzle, DeleteTok } from '../data/puzzles';
import { craft } from './craft';
import { invalidNote, keyOf } from './syllable';
import type { Parts } from './syllable';
import type { SaveV2 } from './save';

/** 分色：聲母淺藍、介音淺綠、韻母淺橘。 */
export type SymCat = 'c' | 'm' | 'v';
export const categoryOf = (sym: string): SymCat => (CONSONANTS.includes(sym) ? 'c' : ['ㄧ', 'ㄨ', 'ㄩ'].includes(sym) ? 'm' : 'v');

// ───────── 刪音 ─────────
export const visibleTokens = (def: DeletePuzzle, removed: string[]): DeleteTok[] => def.tokens.filter((t) => !removed.includes(t.id));
export const sentenceOf = (def: DeletePuzzle, removed: string[]): string => visibleTokens(def, removed).map((t) => t.text).join('');
export const deleteDone = (def: DeletePuzzle, removed: string[]): boolean => def.tokens.every((t) => !t.removable || removed.includes(t.id));
/** 只有標成 removable 的才能刪；重複刪回傳原陣列。 */
export const removeToken = (def: DeletePuzzle, removed: string[], id: string): string[] =>
  def.tokens.some((t) => t.id === id && t.removable) && !removed.includes(id) ? [...removed, id] : removed;

// ───────── 組音 ─────────
export type Slots = (string | null)[];
export const emptyCompose = (n: number): Slots => Array.from({ length: n }, () => null);
/** 放進指定格（沒指定＝第一個空格）；格子被占住、或沒有空格就不動。 */
export function fillSlot(slots: Slots, sym: string, at?: number): Slots {
  const i = at ?? slots.indexOf(null);
  if (i < 0 || i >= slots.length || slots[i] !== null) return slots;
  return slots.map((s, k) => (k === i ? sym : s));
}
export const clearSlotAt = (slots: Slots, i: number): Slots => slots.map((s, k) => (k === i ? null : s));
export const slotsFull = (slots: Slots): boolean => slots.every((s) => s !== null);
export const slotsEmpty = (slots: Slots): boolean => slots.every((s) => s === null);

export type ComposeOutcome =
  | { kind: 'empty' }
  | { kind: 'target'; key: string }
  | { kind: 'critter'; key: string; word: string; save: SaveV2; isNew: boolean }
  | { kind: 'other'; key: string; word: string }
  | { kind: 'invalid'; key: string; note: string };

/** 依符號分類組成 Parts（順序不重要：ㄨㄅ 也當 ㄅㄨ）；同一類放兩個就拼不起來。 */
export function partsOf(syms: string[]): Parts | null {
  const p: Parts = {};
  for (const s of syms) {
    const k = categoryOf(s);
    if (p[k] !== undefined) return null;
    p[k] = s;
  }
  return p;
}

export function composeOutcome(def: ComposePuzzle, save: SaveV2, slots: Slots): ComposeOutcome {
  const syms = slots.filter((s): s is string => s !== null);
  if (!syms.length) return { kind: 'empty' };
  const parts = partsOf(syms);
  if (!parts) return { kind: 'invalid', key: syms.join(''), note: `「${syms.join('')}」兩個同一種的沒辦法拼在一起喔。` };
  const key = keyOf(parts);
  if (key === def.target) return { kind: 'target', key };
  if (!SYLLABLES[key]) return { kind: 'invalid', key, note: invalidNote(parts) };
  if (isCritter(key) && RECIPES[key]) {
    const r = craft(save, parts);
    if (r.kind === 'made') return { kind: 'critter', key, word: r.word, save: r.save, isNew: r.isNew };
  }
  return { kind: 'other', key, word: SYLLABLES[key].word };
}

// ───────── 借字 ─────────
export type BorrowCells = Record<string, (string | null)[]>;
export interface CellRef { g: string; i: number }
export const borrowStart = (def: BorrowPuzzle): BorrowCells => Object.fromEntries(def.groups.map((g) => [g.id, [...g.start]]));
export const borrowDone = (def: BorrowPuzzle, cells: BorrowCells): boolean =>
  def.groups.every((g) => g.goal.length === cells[g.id].length && g.goal.every((s, i) => cells[g.id][i] === s));
/** 把 from 格的方塊搬到 to 格（要能搬、目的地要是空格、不能原地）；不行回 null。 */
export function moveBlock(def: BorrowPuzzle, cells: BorrowCells, from: CellRef, to: CellRef): BorrowCells | null {
  const sym = cells[from.g]?.[from.i];
  if (!sym || !def.movable.includes(sym)) return null;
  if (cells[to.g]?.[to.i] !== null || (from.g === to.g && from.i === to.i)) return null;
  const next: BorrowCells = Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [...v]]));
  next[from.g][from.i] = null;
  next[to.g][to.i] = sym;
  return next;
}
/** 點一下方塊：搬到「另一組」的第一個空格（觸控替代拖曳）；沒有地方回 null。 */
export function autoMove(def: BorrowPuzzle, cells: BorrowCells, from: CellRef): BorrowCells | null {
  for (const g of def.groups) {
    if (g.id === from.g) continue;
    const i = cells[g.id].indexOf(null);
    if (i >= 0) return moveBlock(def, cells, from, { g: g.id, i });
  }
  return null;
}
