import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import {
  autoMove, borrowDone, borrowStart, categoryOf, clearSlotAt, composeOutcome, deleteDone, emptyCompose, fillSlot, moveBlock,
  partsOf, removeToken, sentenceOf, slotsFull,
} from '../../src/v2/core/puzzle';
import { PUZZLES, PUZZLE_OF_OBSTACLE } from '../../src/v2/data/puzzles';
import type { BorrowPuzzle, ComposePuzzle, DeletePuzzle } from '../../src/v2/data/puzzles';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { MAPS, walkableTile } from '../../src/v2/data/maps';
import { SYLLABLES } from '../../src/v2/data/syllables';

const tablet = PUZZLES.tablet as DeletePuzzle;
const rps = PUZZLES.rps as ComposePuzzle;
const fire = PUZZLES.fire as BorrowPuzzle;

describe('puzzle 資料', () => {
  it('擋路者對應的謎題存在、解的是同一位擋路者', () => {
    for (const [ob, pz] of Object.entries(PUZZLE_OF_OBSTACLE)) {
      expect(OBSTACLES.some((o) => o.id === ob)).toBe(true);
      const def = PUZZLES[pz];
      expect(def.kind === 'compose' || def.kind === 'borrow').toBe(true);
      expect((def as ComposePuzzle | BorrowPuzzle).obstacle).toBe(ob);
    }
  });
  it('組音：目標是有效音節，積木拼得出目標與彩蛋（貓、狗、魚、車）', () => {
    expect(SYLLABLES[rps.target]).toBeTruthy();
    for (const k of ['ㄅㄨ', 'ㄇㄠ', 'ㄍㄡ', 'ㄩ', 'ㄔㄜ']) expect([...k].every((s) => rps.tray.includes(s))).toBe(true);
  });
  it('石碑在農莊、站在擋住的地形上（從旁邊互動）', () => {
    const sg = MAPS.farm.signs![0];
    expect(sg.id).toBe('tablet');
    expect(walkableTile(MAPS.farm.tiles[sg.y][sg.x])).toBe(false);
    expect(walkableTile(MAPS.farm.tiles[sg.y + 1][sg.x])).toBe(true);
  });
});

describe('刪音', () => {
  it('分色：ㄇ 聲母、ㄨ 介音、ㄟ 韻母', () => {
    expect([categoryOf('ㄇ'), categoryOf('ㄨ'), categoryOf('ㄟ')]).toEqual(['c', 'm', 'v']);
  });
  it('刪掉 ㄇ、ㄟ 後句子縮合成「這裡有顏色」', () => {
    expect(sentenceOf(tablet, [])).toBe('這裡ㄇㄟ有顏色');
    let r: string[] = [];
    r = removeToken(tablet, r, 't2');
    expect(deleteDone(tablet, r)).toBe(false);
    r = removeToken(tablet, r, 't3');
    expect(deleteDone(tablet, r)).toBe(true);
    expect(sentenceOf(tablet, r)).toBe('這裡有顏色');
  });
  it('不能刪的字、重複刪都不變', () => {
    const r = removeToken(tablet, [], 't1');
    expect(r).toEqual([]);
    const r2 = removeToken(tablet, ['t2'], 't2');
    expect(r2).toEqual(['t2']);
  });
});

describe('組音', () => {
  const s0 = newSaveV2();
  it('fillSlot：放第一個空格、指定格被占住不動、滿了不動', () => {
    let s = emptyCompose(2);
    s = fillSlot(s, 'ㄅ');
    expect(s).toEqual(['ㄅ', null]);
    expect(fillSlot(s, 'ㄇ', 0)).toBe(s);
    s = fillSlot(s, 'ㄨ');
    expect(slotsFull(s)).toBe(true);
    expect(fillSlot(s, 'ㄈ')).toBe(s);
    expect(clearSlotAt(s, 0)).toEqual([null, 'ㄨ']);
  });
  it('ㄅ＋ㄨ（任何順序）＝目標', () => {
    expect(composeOutcome(rps, s0, ['ㄅ', 'ㄨ']).kind).toBe('target');
    expect(composeOutcome(rps, s0, ['ㄨ', 'ㄅ']).kind).toBe('target');
  });
  it('ㄇ＋ㄠ＝貓（彩蛋），存檔多一個物品；ㄩ 單格＝魚', () => {
    const o = composeOutcome(rps, s0, ['ㄇ', 'ㄠ']);
    expect(o.kind).toBe('critter');
    if (o.kind === 'critter') { expect(o.word).toBe('貓'); expect(o.save.items).toContain('ㄇㄠ'); }
    const f = composeOutcome(rps, s0, ['ㄩ', null]);
    expect(f.kind).toBe('critter');
  });
  it('存在但不是彩蛋（ㄅㄚ）＝other；不存在（ㄅㄍ 同類、ㄅㄡ）＝invalid；沒放＝empty', () => {
    expect(composeOutcome(rps, s0, ['ㄅ', 'ㄍ']).kind).toBe('invalid');
    expect(composeOutcome(rps, s0, ['ㄅ', 'ㄡ']).kind).toBe('invalid');
    expect(composeOutcome(rps, s0, [null, null]).kind).toBe('empty');
    expect(partsOf(['ㄧ', 'ㄨ'])).toBeNull();
  });
});

describe('借字', () => {
  it('起始：水窪 ㄕㄨㄟ、柴火缺中間；只有 ㄨ 能搬', () => {
    const c = borrowStart(fire);
    expect(c).toEqual({ water: ['ㄕ', 'ㄨ', 'ㄟ'], fire: ['ㄏ', null, 'ㄛ'] });
    expect(borrowDone(fire, c)).toBe(false);
    expect(moveBlock(fire, c, { g: 'water', i: 0 }, { g: 'fire', i: 1 })).toBeNull(); // ㄕ 不能搬
    expect(moveBlock(fire, c, { g: 'water', i: 1 }, { g: 'fire', i: 0 })).toBeNull(); // 目的地被占
  });
  it('把 ㄨ 借給柴火＝完成；起始不會被改動（不可變）', () => {
    const c = borrowStart(fire);
    const n = moveBlock(fire, c, { g: 'water', i: 1 }, { g: 'fire', i: 1 })!;
    expect(n).toEqual({ water: ['ㄕ', null, 'ㄟ'], fire: ['ㄏ', 'ㄨ', 'ㄛ'] });
    expect(borrowDone(fire, n)).toBe(true);
    expect(c.water[1]).toBe('ㄨ');
  });
  it('autoMove：點 ㄨ 就搬到另一組的空格；搬回來也行', () => {
    const c = borrowStart(fire);
    const n = autoMove(fire, c, { g: 'water', i: 1 })!;
    expect(borrowDone(fire, n)).toBe(true);
    const back = autoMove(fire, n, { g: 'fire', i: 1 })!;
    expect(back).toEqual(c);
  });
});
