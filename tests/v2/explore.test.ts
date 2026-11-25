import { describe, expect, it } from 'vitest';
import { findPath, gateOpen, monVisible, zoneColored, zoneIndexAt } from '../../src/v2/core/explore';
import { newSaveV2 } from '../../src/v2/core/save';
import { FARM_MONS } from '../../src/v2/data/farmMap';
import { FARM_ZONES } from '../../src/v2/data/zone1';

const save = (over: Partial<ReturnType<typeof newSaveV2>> = {}) => ({ ...newSaveV2(), ...over });

describe('zoneIndexAt', () => {
  it('每 8 格一區，最後一區到地圖盡頭', () => {
    expect([0, 7, 8, 15, 16, 31, 32, 39].map(zoneIndexAt)).toEqual([0, 0, 1, 1, 2, 3, 4, 4]);
  });
});

describe('gateOpen', () => {
  it('第 0 道（起點）永遠開；第 i 道要前一區完成', () => {
    expect(gateOpen(save(), 0)).toBe(true);
    expect(gateOpen(save(), 1)).toBe(false);
    expect(gateOpen(save({ done: ['gate'] }), 1)).toBe(true);
    expect(gateOpen(save({ done: ['gate'] }), 2)).toBe(false);
    expect(gateOpen(save({ done: ['gate', 'stable', 'garden', 'laundry'] }), 4)).toBe(true);
  });
});

describe('zoneColored', () => {
  const gate = FARM_ZONES[0], stable = FARM_ZONES[1];
  it('一區的名字全部找回才恢復彩色；逃走（沒找回）維持灰色', () => {
    expect(zoneColored(gate, save())).toBe(false);
    expect(zoneColored(gate, save({ named: ['horse1'] }))).toBe(true);
    expect(zoneColored(stable, save({ named: ['mom1'] }))).toBe(false);
    expect(zoneColored(stable, save({ named: ['mom1', 'horse2'] }))).toBe(true);
  });
});

describe('monVisible', () => {
  const horse = FARM_MONS.find((m) => m.id === 'horse1')!;
  const boss = FARM_MONS.find((m) => m.boss)!;
  it('名字找回了就不見', () => {
    expect(monVisible(horse, save())).toBe(true);
    expect(monVisible(horse, save({ named: ['horse1'] }))).toBe(false);
  });
  it('頭目要四個名字都找回才不見', () => {
    expect(monVisible(boss, save({ named: ['boss_dad', 'boss_mom', 'boss_scarf'] }))).toBe(true);
    expect(monVisible(boss, save({ named: ['boss_dad', 'boss_mom', 'boss_scarf', 'boss_hair'] }))).toBe(false);
  });
});

describe('findPath', () => {
  const grid = ['..#.', '..#.', '....'];
  const walk = (x: number, y: number) => grid[y]?.[x] === '.';
  it('繞過障礙走到目標，不含起點', () => {
    const p = findPath({ x: 0, y: 0 }, (x, y) => x === 3 && y === 0, walk)!;
    expect(p[p.length - 1]).toEqual({ x: 3, y: 0 });
    expect(p.length).toBe(7);
    expect(p.some((s) => s.x === 2 && s.y < 2)).toBe(false);
  });
  it('起點就是目標：回空陣列；走不到：回 null', () => {
    expect(findPath({ x: 0, y: 0 }, (x, y) => x === 0 && y === 0, walk)).toEqual([]);
    expect(findPath({ x: 0, y: 0 }, (x, y) => x === 9 && y === 9, walk)).toBeNull();
  });
});
