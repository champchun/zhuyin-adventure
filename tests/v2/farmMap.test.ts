import { describe, expect, it } from 'vitest';
import { BLOCKED, FARM_TILES, MAP_H, MAP_W, START, TABLE, TILE_KEY, walkableTile } from '../../src/v2/data/farmMap';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { findPath, reachableFrom } from '../../src/v2/core/explore';
import { REGIONS, regionIdAt, regionTiles } from '../../src/v2/data/regions';

const walkAt = (x: number, y: number) => walkableTile(FARM_TILES[y]?.[x]);
const k = (x: number, y: number) => y * 1000 + x;
/** 把 solved 以外的擋路者當牆，從 START 做 BFS。 */
const reach = (solved: string[]) => {
  const walls = new Set(OBSTACLES.filter((o) => !solved.includes(o.id)).map((o) => k(o.x, o.y)));
  return reachableFrom(START, (x, y) => walkAt(x, y) && !walls.has(k(x, y)));
};
const front = (id: string) => {
  const o = OBSTACLES.find((a) => a.id === id)!;
  return [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy }));
};
/** 前一位（要先解掉才進得去它前面）。 */
const PREREQ: Record<string, string[]> = {
  ob_rps: [], ob_leaves: ['ob_rps'], ob_fence: ['ob_rps', 'ob_leaves'], ob_seed: [], ob_knot: [], ob_bridge: [], ob_pot: [],
};
const POCKETS = ['east1', 'east2', 'camp', 'garden', 'ranch', 'stream', 'hill'];

describe('農莊鎮地圖 32×24', () => {
  it('尺寸與字元', () => {
    expect([MAP_W, MAP_H]).toEqual([32, 24]);
    expect(FARM_TILES.length).toBe(24);
    for (const row of FARM_TILES) {
      expect(row.length).toBe(32);
      for (const ch of row) expect(TILE_KEY[ch], `未知地形 ${ch}`).toBeTruthy();
    }
  });
  it('出生點可走；合成台格不可走但前面一格可走', () => {
    expect(START).toEqual({ x: 15, y: 11 });
    expect(TABLE).toEqual({ x: 15, y: 9 });
    expect(walkAt(START.x, START.y)).toBe(true);
    expect(walkAt(15, 9)).toBe(false);
    expect(walkAt(15, 10)).toBe(true);
  });
  it('七位擋路者都站在可走的缺口格，兩側（垂直於通道）不可走', () => {
    for (const o of OBSTACLES) {
      expect(walkAt(o.x, o.y), o.id).toBe(true);
      const ns = !walkAt(o.x, o.y - 1) && !walkAt(o.x, o.y + 1);
      const ew = !walkAt(o.x - 1, o.y) && !walkAt(o.x + 1, o.y);
      expect(ns || ew, `${o.id} 缺口兩側`).toBe(true);
    }
  });
  it('全部解掉後，所有可走格都走得到', () => {
    const seen = reach(OBSTACLES.map((o) => o.id));
    let n = 0;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (walkAt(x, y)) n++;
    expect(seen.size).toBe(n);
  });
  it('每位擋路者的面前可達；沒解掉前一位時走不到', () => {
    for (const o of OBSTACLES) {
      const seen = reach(PREREQ[o.id]);
      expect(front(o.id).some((p) => seen.has(k(p.x, p.y))), `${o.id} 面前`).toBe(true);
    }
    expect(reach([]).has(k(27, 11))).toBe(false);
    const f = (id: string) => front(id).filter((p) => walkAt(p.x, p.y));
    expect(f('ob_leaves').some((p) => reach([]).has(k(p.x, p.y)) && p.x > 26)).toBe(false);
    expect(reach(['ob_rps']).has(k(27, 11))).toBe(false);
    expect(reach(['ob_rps', 'ob_leaves']).has(k(27, 11))).toBe(true);
  });
  it('每個 pocket 在擋路者解掉前不可達、解掉（含前一位）後可達', () => {
    for (const o of OBSTACLES) {
      const tiles = o.colors.flatMap(regionTiles).filter((p) => walkAt(p.x, p.y) && !OBSTACLES.some((a) => a.x === p.x && a.y === p.y));
      const others = OBSTACLES.map((a) => a.id).filter((id) => id !== o.id);
      const before = reach(others);
      expect(tiles.some((p) => before.has(k(p.x, p.y))), `${o.id} 解前`).toBe(false);
      const after = reach([...PREREQ[o.id], o.id]);
      expect(tiles.every((p) => after.has(k(p.x, p.y))), `${o.id} 解後`).toBe(true);
    }
  });
  it('出生點走到每位擋路者面前 4～40 步', () => {
    for (const o of OBSTACLES) {
      const walls = new Set(OBSTACLES.filter((a) => !PREREQ[o.id].includes(a.id)).map((a) => k(a.x, a.y)));
      const path = findPath(START, (x, y) => Math.abs(x - o.x) + Math.abs(y - o.y) === 1, (x, y) => walkAt(x, y) && !walls.has(k(x, y)));
      expect(path, o.id).not.toBeNull();
      expect(path!.length, o.id).toBeGreaterThanOrEqual(4);
      expect(path!.length, o.id).toBeLessThanOrEqual(40);
    }
  });
  it('每個 pocket 至少 20 個可走格', () => {
    for (const id of POCKETS) {
      const n = regionTiles(id).filter((p) => walkAt(p.x, p.y)).length;
      expect(n, id).toBeGreaterThanOrEqual(20);
    }
  });
  it('BLOCKED 含合成台', () => { expect(BLOCKED.has(FARM_TILES[TABLE.y][TABLE.x])).toBe(true); });
});

describe('regions', () => {
  it('id 集合', () => {
    expect(REGIONS.map((r) => r.id).sort()).toEqual(['plaza', ...POCKETS].sort());
  });
  it('32×24 每格恰屬一個 region，且 regionIdAt 與 rects 一致', () => {
    const owner = new Map<number, string>();
    for (const r of REGIONS) for (const [x0, y0, x1, y1] of r.rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      expect(owner.has(k(x, y)), `重複 ${x},${y}`).toBe(false);
      owner.set(k(x, y), r.id);
    }
    expect(owner.size).toBe(32 * 24);
    for (const [key, id] of owner) expect(regionIdAt(key % 1000, Math.floor(key / 1000))).toBe(id);
  });
  it('plaza 含出生點與 (15,10)', () => {
    expect(regionIdAt(15, 11)).toBe('plaza');
    expect(regionIdAt(15, 10)).toBe('plaza');
  });
});
