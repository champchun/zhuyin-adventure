// 《注音洛克人》純邏輯：招式（布剪石）、剋制、合成、頭目護盾。不依賴 Phaser，可在 node 測。
import { keyOf } from '../core/syllable';
import type { Parts } from '../core/syllable';

export type Move = 'paper' | 'scissors' | 'rock';
export type Bullet = Move | 'normal';

export interface MoveDef { id: Move; name: string; word: string; icon: string; color: number; parts: Parts }

/** 三個招式與它們的注音拼法：布 ㄅㄨ、剪 ㄐㄧㄢ、石 ㄕ（不教聲調）。 */
export const MOVES: Record<Move, MoveDef> = {
  paper: { id: 'paper', name: '布', word: 'ㄅㄨ', icon: '✋', color: 0x4fc3f7, parts: { c: 'ㄅ', m: 'ㄨ' } },
  scissors: { id: 'scissors', name: '剪', word: 'ㄐㄧㄢ', icon: '✌️', color: 0xef5350, parts: { c: 'ㄐ', m: 'ㄧ', v: 'ㄢ' } },
  rock: { id: 'rock', name: '石', word: 'ㄕ', icon: '✊', color: 0xa1887f, parts: { c: 'ㄕ' } },
};
export const MOVE_IDS: Move[] = ['paper', 'scissors', 'rock'];
const KEY_TO_MOVE: Record<string, Move> = Object.fromEntries(MOVE_IDS.map((m) => [keyOf(MOVES[m].parts), m]));

/** 布剋石、剪剋布、石剋剪。 */
const BEATS: Record<Move, Move> = { paper: 'rock', scissors: 'paper', rock: 'scissors' };
export const beats = (a: Move, b: Move): boolean => BEATS[a] === b;
/** 要打破某個護盾該用的招式。 */
export const counterOf = (shield: Move): Move => MOVE_IDS.find((m) => beats(m, shield))!;
/** 子彈打在頭目護盾上有沒有效。普通子彈永遠被彈開。 */
export const bulletBreaks = (b: Bullet, shield: Move): boolean => b !== 'normal' && beats(b, shield);

export type Slots = { c: string | null; m: string | null; v: string | null };
export const emptySlots = (): Slots => ({ c: null, m: null, v: null });
export type ComposeResult = { kind: 'empty' } | { kind: 'wrong'; key: string } | { kind: 'move'; move: Move; isNew: boolean };

/** 把三格拼成音節，是招式就學會；任一格有符號就能合成（和農莊的合成台一致）。 */
export function compose(slots: Slots, known: Move[]): ComposeResult {
  const p: Parts = {};
  if (slots.c) p.c = slots.c;
  if (slots.m) p.m = slots.m;
  if (slots.v) p.v = slots.v;
  const key = keyOf(p);
  if (!key) return { kind: 'empty' };
  const move = KEY_TO_MOVE[key];
  if (!move) return { kind: 'wrong', key };
  return { kind: 'move', move, isNew: !known.includes(move) };
}

/** 符號該放哪一格：ㄧㄨㄩ 是介音，其餘聲母／韻母（只處理本模式用到的）。 */
export const SLOT_OF: Record<string, 'c' | 'm' | 'v'> = { ㄅ: 'c', ㄨ: 'm', ㄐ: 'c', ㄧ: 'm', ㄢ: 'v', ㄕ: 'c', ㄆ: 'c', ㄇ: 'c' };

/** 頭目護盾輪替：固定順序 paper→scissors→rock（單一護盾的頭目永遠不換）。 */
export function nextShield(cur: Move, rotating: boolean): Move {
  if (!rotating) return cur;
  return MOVE_IDS[(MOVE_IDS.indexOf(cur) + 1) % MOVE_IDS.length];
}

/** 一個關卡需要學會哪個招式才打得動所有護盾（頭目的初始護盾對應）。 */
export const needsFor = (shields: Move[]): Move[] => [...new Set(shields.map(counterOf))];

export interface SideSave { v: 1; symbols: string[]; moves: Move[]; cleared: number[] }
export const newSideSave = (): SideSave => ({ v: 1, symbols: [], moves: [], cleared: [] });
export const SIDE_KEY = 'zhuyin-adventure-side-v1';
export function loadSide(st: { getItem(k: string): string | null }): SideSave {
  try {
    const raw = st.getItem(SIDE_KEY);
    if (!raw) return newSideSave();
    const j = JSON.parse(raw) as Partial<SideSave>;
    return {
      v: 1,
      symbols: Array.isArray(j.symbols) ? j.symbols.filter((s) => typeof s === 'string') : [],
      moves: Array.isArray(j.moves) ? j.moves.filter((m): m is Move => MOVE_IDS.includes(m as Move)) : [],
      cleared: Array.isArray(j.cleared) ? j.cleared.filter((n) => typeof n === 'number') : [],
    };
  } catch { return newSideSave(); }
}
export const saveSide = (s: SideSave, st: { setItem(k: string, v: string): void }): void => st.setItem(SIDE_KEY, JSON.stringify(s));
export const addSymbol = (s: SideSave, sym: string): SideSave => (s.symbols.includes(sym) ? s : { ...s, symbols: [...s.symbols, sym] });
export const learnMove = (s: SideSave, m: Move): SideSave => (s.moves.includes(m) ? s : { ...s, moves: [...s.moves, m] });
export const clearLevel = (s: SideSave, n: number): SideSave => (s.cleared.includes(n) ? s : { ...s, cleared: [...s.cleared, n] });
export const levelUnlocked = (s: SideSave, n: number): boolean => n === 1 || s.cleared.includes(n - 1);
