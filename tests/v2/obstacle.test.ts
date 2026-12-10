import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { activeObstacles, isSolved, obstacleById, solve, tryUse, zoneColored } from '../../src/v2/core/obstacle';

const zones = (s: ReturnType<typeof newSaveV2>) => [0, 1, 2, 3, 4].map((i) => zoneColored(s, i));

describe('obstacle', () => {
  it('資料：三個擋路者在 y=7 缺口', () => {
    expect(OBSTACLES.map((o) => [o.id, o.x, o.y, o.need])).toEqual([['ob_rps', 8, 7, 'ㄅㄨ'], ['ob_leaves', 16, 7, 'ㄈㄥ'], ['ob_fence', 24, 7, 'ㄏㄨㄛ']]);
  });
  it('tryUse 對／錯', () => {
    const o = obstacleById('ob_rps');
    expect(tryUse(o, 'ㄅㄨ')).toEqual({ ok: true });
    expect(tryUse(o, 'ㄈㄥ')).toEqual({ ok: false, clue: o.clue });
  });
  it('solve 不重複、isSolved、activeObstacles', () => {
    const s = solve(solve(newSaveV2(), 'ob_rps'), 'ob_rps');
    expect(s.solved).toEqual(['ob_rps']);
    expect(isSolved(s, 'ob_rps')).toBe(true);
    expect(activeObstacles(s).map((o) => o.id)).toEqual(['ob_leaves', 'ob_fence']);
  });
  it('obstacleById 找不到會丟錯', () => { expect(() => obstacleById('x')).toThrow(); });
  it('zoneColored：最後一個障礙讓區 2、3、4 一起彩色', () => {
    let s = newSaveV2();
    expect(zones(s)).toEqual([false, false, false, false, false]);
    s = solve(s, 'ob_rps');
    expect(zones(s)).toEqual([true, false, false, false, false]);
    s = solve(solve(s, 'ob_leaves'), 'ob_fence');
    expect(zones(s)).toEqual([true, true, true, true, true]);
  });
});
