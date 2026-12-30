import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { activeObstacles, isSolved, obstacleById, solve, tryUse, zoneColored } from '../../src/v2/core/obstacle';

const SPEC = [
  ['ob_rps', 9, 7, 'ㄅㄨ'], ['ob_leaves', 14, 7, 'ㄈㄥ'], ['ob_fence', 5, 7, 'ㄏㄨㄛ'], ['ob_seed', 9, 10, 'ㄕㄨㄟ'],
  ['ob_knot', 12, 6, 'ㄐㄧㄢ'], ['ob_bridge', 15, 7, 'ㄕ'], ['ob_pot', 9, 6, 'ㄊㄨ'],
];

describe('obstacle', () => {
  it('資料：七位擋路者與規格表逐項相等', () => {
    expect(OBSTACLES).toHaveLength(7);
    expect(OBSTACLES.map((o) => [o.id, o.x, o.y, o.need])).toEqual(SPEC);
    expect(OBSTACLES.map((o) => o.kind)).toEqual(['rps', 'leaves', 'fence', 'seed', 'knot', 'bridge', 'pot']);
    expect(OBSTACLES.map((o) => o.colors)).toEqual([['farm_mid'], ['farm_east'], ['camp_mid'], ['camp_garden'], ['camp_pasture'], ['camp_creek'], ['hill_top']]);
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
  it('zoneColored：安全區恆 true，其他區通過後才彩色', () => {
    let s = newSaveV2();
    for (const id of ['farm_start', 'camp_start', 'hill_start']) expect(zoneColored(s, id)).toBe(true);
    expect(zoneColored(s, 'plaza')).toBe(false);
    expect(zoneColored(s, 'farm_mid')).toBe(false);
    s = solve(s, 'ob_rps');
    expect(zoneColored(s, 'farm_mid')).toBe(true);
    expect(zoneColored(s, 'farm_east')).toBe(false);
    expect(zoneColored(solve(s, 'ob_pot'), 'hill_top')).toBe(true);
  });
  it('activeObstacles(save, mapId)：只回該圖未通過的', () => {
    const s = newSaveV2();
    expect(activeObstacles(s, 'farm').map((o) => o.id)).toEqual(['ob_rps', 'ob_leaves']);
    expect(activeObstacles(s, 'camp').map((o) => o.id)).toEqual(['ob_fence', 'ob_seed', 'ob_knot', 'ob_bridge']);
    expect(activeObstacles(s, 'hill').map((o) => o.id)).toEqual(['ob_pot']);
    expect(activeObstacles(solve(s, 'ob_fence'), 'camp')).toHaveLength(3);
    expect(activeObstacles(s)).toHaveLength(7);
  });
});
