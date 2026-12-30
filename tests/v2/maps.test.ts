import { describe, expect, it } from 'vitest';
import { MAPS, MAP_IDS, SAFE_REGIONS, doorAt } from '../../src/v2/data/maps';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { regionIdAt, regionTiles } from '../../src/v2/data/regions';

const inRange = (p: { x: number; y: number }) => p.x >= 0 && p.x < 18 && p.y >= 0 && p.y < 14;
const REGION_IDS = ['farm_start', 'farm_mid', 'farm_east', 'camp_start', 'camp_mid', 'camp_garden', 'camp_pasture', 'camp_creek', 'hill_start', 'hill_top'];

describe('maps 骨架（M2b Task A）', () => {
  it('三張 18×14，tiles 尺寸一致', () => {
    expect(MAP_IDS).toEqual(['farm', 'camp', 'hill']);
    for (const id of MAP_IDS) {
      const m = MAPS[id];
      expect([m.id, m.w, m.h]).toEqual([id, 18, 14]);
      expect(m.tiles).toHaveLength(14);
      for (const row of m.tiles) expect(row).toHaveLength(18);
    }
  });
  it('出生／抵達點與門在範圍內', () => {
    for (const id of MAP_IDS) {
      expect(inRange(MAPS[id].start), `${id} start`).toBe(true);
      for (const d of MAPS[id].doors) { expect(inRange(d), `${id} door`).toBe(true); expect(inRange(d.arrive), `${id} arrive`).toBe(true); }
    }
  });
  it('門與抵達點與規格表一致', () => {
    expect(MAPS.farm.start).toEqual({ x: 4, y: 7 });
    expect(MAPS.farm.doors).toEqual([{ x: 17, y: 7, to: 'camp', arrive: { x: 1, y: 7 } }]);
    expect(MAPS.camp.doors).toEqual([
      { x: 0, y: 7, to: 'farm', arrive: { x: 16, y: 7 } },
      { x: 17, y: 4, to: 'hill', arrive: { x: 2, y: 10 } },
    ]);
    expect(MAPS.hill.doors).toEqual([{ x: 1, y: 10, to: 'camp', arrive: { x: 16, y: 4 } }]);
    expect(doorAt('camp', 17, 4)?.to).toBe('hill');
    expect(doorAt('camp', 5, 5)).toBeUndefined();
  });
  it('擋路者 map 與座標與規格表逐項相等', () => {
    expect(OBSTACLES.map((o) => [o.id, o.map, o.x, o.y])).toEqual([
      ['ob_rps', 'farm', 9, 7], ['ob_leaves', 'farm', 14, 7], ['ob_fence', 'camp', 5, 7], ['ob_seed', 'camp', 9, 10],
      ['ob_knot', 'camp', 12, 6], ['ob_bridge', 'camp', 15, 7], ['ob_pot', 'hill', 9, 6],
    ]);
    for (const o of OBSTACLES) expect(inRange(o)).toBe(true);
  });
  it('安全區 id 與 colors 引用的 id 都在規格集合內且全域唯一', () => {
    expect(SAFE_REGIONS).toEqual(['farm_start', 'camp_start', 'hill_start']);
    const colors = OBSTACLES.flatMap((o) => o.colors);
    expect(new Set(colors).size).toBe(colors.length);
    for (const c of colors) expect(REGION_IDS).toContain(c);
    for (const s of SAFE_REGIONS) { expect(REGION_IDS).toContain(s); expect(colors).not.toContain(s); }
    expect(new Set([...colors, ...SAFE_REGIONS]).size).toBe(10);
  });
  it('regionIdAt 空殼時一律回安全區', () => {
    expect(regionIdAt('farm', 3, 3)).toBe('farm_start');
    expect(regionIdAt('camp', 99, 99)).toBe('camp_start');
    expect(regionTiles('hill_top')).toEqual([]);
  });
  // TODO(M2b-TB)：Task B 填入 regions 後，取消 skip 並補「每格恰屬一個 region、id 集合」
  it.skip('每張地圖每格恰屬一個 region（TODO(M2b-TB)）', () => {
    for (const id of MAP_IDS) expect(MAPS[id].regions.length).toBeGreaterThan(0);
  });
});
