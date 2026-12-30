import { describe, expect, it } from 'vitest';
import { BLOCKED, FARM_TILES, MAP_H, MAP_W, PATH_Y, START, ZONES_N, TILE_KEY, ZONE_W, walkableTile } from '../../src/v2/data/farmMap';
import { OBSTACLES } from '../../src/v2/data/obstacles';

describe('農莊鎮地圖', () => {
  it('14 列、每列 40 字，字元都有貼圖', () => {
    expect(FARM_TILES.length).toBe(MAP_H);
    for (const row of FARM_TILES) {
      expect(row.length).toBe(MAP_W);
      for (const ch of row) expect(TILE_KEY[ch], `未知地形 ${ch}`).toBeTruthy();
    }
  });
  it('起點可走；四道圍牆的缺口（主路）可走；圍牆其他格擋路', () => {
    expect(walkableTile(FARM_TILES[START.y][START.x])).toBe(true);
    for (let i = 1; i < ZONES_N; i++) {
      expect(walkableTile(FARM_TILES[PATH_Y][i * ZONE_W])).toBe(true);
      expect(BLOCKED.has(FARM_TILES[PATH_Y - 1][i * ZONE_W])).toBe(true);
      expect(BLOCKED.has(FARM_TILES[PATH_Y + 1][i * ZONE_W])).toBe(true);
    }
  });
  it('從起點出發，每個可走的格子都走得到（沒有封死的口袋）', () => {
    const seen = new Set<number>([START.y * 100 + START.x]);
    const q = [START];
    while (q.length) {
      const c = q.shift()!;
      for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
        const x = c.x + dx, y = c.y + dy;
        if (!walkableTile(FARM_TILES[y]?.[x]) || seen.has(y * 100 + x)) continue;
        seen.add(y * 100 + x);
        q.push({ x, y });
      }
    }
    let walkable = 0;
    for (const row of FARM_TILES) for (const ch of row) if (walkableTile(ch)) walkable++;
    expect(seen.size).toBe(walkable);
  });
});

describe('農莊鎮擋路者', () => {
  // TODO(M2-T2)：舊 40×14 地圖與新座標不符，Task 2 換成 32×24 地圖時整個改寫。
  it.skip('三個擋路者都站在主路的圍牆缺口（x=8、16、24），缺口本身可走', () => {
    expect(OBSTACLES.map((o) => [o.x, o.y])).toEqual([[8, PATH_Y], [16, PATH_Y], [24, PATH_Y]]);
    for (const o of OBSTACLES) {
      expect(o.x % ZONE_W).toBe(0);
      expect(walkableTile(FARM_TILES[o.y][o.x])).toBe(true);
      expect(BLOCKED.has(FARM_TILES[o.y - 1][o.x])).toBe(true);
      expect(BLOCKED.has(FARM_TILES[o.y + 1][o.x])).toBe(true);
    }
  });
  it.skip('x=32 的缺口沒有擋路者、可走（常開）', () => {
    expect(OBSTACLES.some((o) => o.x === 32)).toBe(false);
    expect(walkableTile(FARM_TILES[PATH_Y][32])).toBe(true);
  });
});
