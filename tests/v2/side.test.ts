import { describe, expect, it } from 'vitest';
import { LEVELS, GROUND_Y } from '../../src/v2/side/levels';
import { MOVES, MOVE_IDS, beats, bulletBreaks, compose, counterOf, emptySlots, levelUnlocked, newSideSave, nextShield, loadSide, SIDE_KEY, clearLevel } from '../../src/v2/side/logic';

describe('猜拳剋制', () => {
  it('布剋石、剪剋布、石剋剪', () => {
    expect(beats('paper', 'rock')).toBe(true);
    expect(beats('scissors', 'paper')).toBe(true);
    expect(beats('rock', 'scissors')).toBe(true);
    expect(beats('rock', 'paper')).toBe(false);
  });
  it('counterOf 與 bulletBreaks', () => {
    expect(counterOf('rock')).toBe('paper');
    expect(counterOf('paper')).toBe('scissors');
    expect(counterOf('scissors')).toBe('rock');
    expect(bulletBreaks('normal', 'rock')).toBe(false);
    expect(bulletBreaks('paper', 'rock')).toBe(true);
    expect(bulletBreaks('paper', 'paper')).toBe(false);
  });
  it('護盾輪替', () => {
    expect(nextShield('paper', true)).toBe('scissors');
    expect(nextShield('rock', true)).toBe('paper');
    expect(nextShield('rock', false)).toBe('rock');
  });
});

describe('合成', () => {
  const s = (c: string | null, m: string | null, v: string | null) => ({ c, m, v });
  it('布 ㄅㄨ、剪 ㄐㄧㄢ、石 ㄕ', () => {
    expect(compose(s('ㄅ', 'ㄨ', null), [])).toEqual({ kind: 'move', move: 'paper', isNew: true });
    expect(compose(s('ㄐ', 'ㄧ', 'ㄢ'), ['paper'])).toEqual({ kind: 'move', move: 'scissors', isNew: true });
    expect(compose(s('ㄕ', null, null), ['rock'])).toEqual({ kind: 'move', move: 'rock', isNew: false });
  });
  it('拼錯或空白', () => {
    expect(compose(emptySlots(), []).kind).toBe('empty');
    expect(compose(s('ㄅ', null, null), []).kind).toBe('wrong');
    expect(compose(s('ㄐ', 'ㄧ', null), []).kind).toBe('wrong');
  });
});

describe('關卡資料', () => {
  it('三關；每關頭目的初始護盾所需招式，其注音符號都能在本關或前面關卡取得', () => {
    expect(LEVELS).toHaveLength(3);
    const have = new Set<string>();
    for (const L of LEVELS) {
      for (const p of L.pickups) have.add(p.sym);
      for (const e of L.enemies) if (e.drop) have.add(e.drop);
      for (const sh of L.boss.shields) {
        const need = MOVES[counterOf(sh)];
        for (const sym of Object.values(need.parts)) expect(have.has(sym as string), `${L.id} 需要 ${sym}`).toBe(true);
      }
    }
  });
  it('每個必要符號都有固定撿拾點（不靠小怪運氣）', () => {
    for (const L of LEVELS) {
      const fixed = new Set(L.pickups.map((p) => p.sym));
      const dropped = L.enemies.filter((e) => e.drop).map((e) => e.drop!);
      for (const d of dropped) expect(fixed.has(d), `${L.id}:${d}`).toBe(true);
    }
  });
  it('檢查點、頭目、平台都在關卡範圍內，坑洞不在頭目區', () => {
    for (const L of LEVELS) {
      expect(L.bossX).toBeLessThan(L.width - 200);
      for (const [a, b] of L.gaps) { expect(a).toBeLessThan(b); expect(b).toBeLessThan(L.bossX - 100); }
      for (const p of L.platforms) { expect(p.x + p.w).toBeLessThan(L.width); expect(p.y).toBeLessThan(GROUND_Y); }
      for (const c of L.checkpoints) expect(c).toBeLessThan(L.bossX);
    }
  });
  it('跳得過的坑：最寬坑洞 ≤ 80px（跳躍水平距離約 140px）', () => {
    for (const L of LEVELS) for (const [a, b] of L.gaps) expect(b - a).toBeLessThanOrEqual(80);
  });
  it('頭目：第三關輪替、前兩關單一護盾', () => {
    expect(LEVELS.map((L) => L.boss.rotating)).toEqual([false, false, true]);
    expect(LEVELS[0].boss.shields).toEqual(['rock']);
    expect(MOVE_IDS).toHaveLength(3);
  });
});

describe('存檔', () => {
  it('關卡依序解鎖', () => {
    let sv = newSideSave();
    expect(levelUnlocked(sv, 1)).toBe(true);
    expect(levelUnlocked(sv, 2)).toBe(false);
    sv = clearLevel(sv, 1);
    expect(levelUnlocked(sv, 2)).toBe(true);
  });
  it('壞資料回預設', () => {
    expect(loadSide({ getItem: () => '{bad' })).toEqual(newSideSave());
    expect(loadSide({ getItem: (k) => (k === SIDE_KEY ? JSON.stringify({ moves: ['x', 'rock'], symbols: ['ㄅ'] }) : null) }).moves).toEqual(['rock']);
  });
});
