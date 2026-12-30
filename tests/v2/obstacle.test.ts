import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { activeObstacles, isSolved, obstacleById, solve, tryUse, zoneColored } from '../../src/v2/core/obstacle';

const SPEC = [
  ['ob_rps', 20, 11, 'ㄅㄨ'], ['ob_leaves', 26, 11, 'ㄈㄥ'], ['ob_fence', 26, 17, 'ㄏㄨㄛ'], ['ob_seed', 15, 17, 'ㄕㄨㄟ'],
  ['ob_knot', 6, 17, 'ㄐㄧㄢ'], ['ob_bridge', 6, 11, 'ㄕ'], ['ob_pot', 15, 4, 'ㄊㄨ'],
];

describe('obstacle', () => {
  it('資料：七位擋路者與規格表逐項相等', () => {
    expect(OBSTACLES).toHaveLength(7);
    expect(OBSTACLES.map((o) => [o.id, o.x, o.y, o.need])).toEqual(SPEC);
    expect(OBSTACLES.map((o) => o.kind)).toEqual(['rps', 'leaves', 'fence', 'seed', 'knot', 'bridge', 'pot']);
    expect(OBSTACLES.map((o) => o.colors)).toEqual([['east1'], ['east2'], ['camp'], ['garden'], ['ranch'], ['stream'], ['hill']]);
    for (const o of OBSTACLES) { expect(o.intro).toBeTruthy(); expect(o.clue).toBeTruthy(); expect(o.done).toBeTruthy(); }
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
    expect(activeObstacles(s).map((o) => o.id)).toEqual(SPEC.slice(1).map((r) => r[0]));
  });
  it('obstacleById 找不到會丟錯', () => { expect(() => obstacleById('x')).toThrow(); });
  it('zoneColored：plaza 恆 true，其他區通過後才彩色', () => {
    let s = newSaveV2();
    expect(zoneColored(s, 'plaza')).toBe(true);
    expect(zoneColored(s, 'east1')).toBe(false);
    s = solve(s, 'ob_rps');
    expect(zoneColored(s, 'east1')).toBe(true);
    expect(zoneColored(s, 'east2')).toBe(false);
    expect(zoneColored(solve(s, 'ob_pot'), 'hill')).toBe(true);
  });
});
