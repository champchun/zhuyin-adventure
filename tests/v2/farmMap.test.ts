import { describe, expect, it } from 'vitest';
import { BLOCKED, FARM_MONS, FARM_TILES, MAP_H, MAP_W, PATH_Y, START, TILE_KEY, ZONE_W, walkableTile } from '../../src/v2/data/farmMap';
import { FARM_ZONES } from '../../src/v2/data/zone1';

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
    for (let i = 1; i < FARM_ZONES.length; i++) {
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

describe('農莊鎮怪物擺放', () => {
  const zoneRange = (id: string) => { const i = FARM_ZONES.findIndex((z) => z.id === id); return [i * ZONE_W, i * ZONE_W + ZONE_W - 1]; };
  it('每個非頭目怪物剛好對到一隻地圖怪物；頭目區只有一隻頭目', () => {
    for (const z of FARM_ZONES.filter((z) => !z.boss)) {
      for (const m of z.monsters) {
        const hits = FARM_MONS.filter((f) => f.id === m.id);
        expect(hits.length, m.id).toBe(1);
        expect(hits[0].zone).toBe(z.id);
      }
    }
    const boss = FARM_MONS.filter((f) => f.boss);
    expect(boss.length).toBe(1);
    expect(boss[0].zone).toBe(FARM_ZONES.find((z) => z.boss)!.id);
    const known = new Set(FARM_ZONES.filter((z) => !z.boss).flatMap((z) => z.monsters.map((m) => m.id)));
    for (const f of FARM_MONS) if (!f.boss) expect(known.has(f.id), `多出來的 ${f.id}`).toBe(true);
  });
  it('起點與巡邏點都可走、在自己的區裡；巡邏點彼此相鄰；沒有兩隻同起點', () => {
    const starts = new Set<string>();
    for (const f of FARM_MONS) {
      const [x0, x1] = zoneRange(f.zone);
      const pts = [{ x: f.x, y: f.y }, ...(f.patrol ?? [])];
      for (const p of pts) {
        expect(walkableTile(FARM_TILES[p.y][p.x]), `${f.id} (${p.x},${p.y})`).toBe(true);
        expect(p.x >= x0 && p.x <= x1, `${f.id} 超出自己的區`).toBe(true);
      }
      for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y)).toBe(1);
      expect(starts.has(`${f.x},${f.y}`)).toBe(false);
      starts.add(`${f.x},${f.y}`);
    }
  });
  it('每隻怪物至少有一格貼著主路（走主路一定會碰到）', () => {
    for (const f of FARM_MONS) {
      const pts = [{ x: f.x, y: f.y }, ...(f.patrol ?? [])];
      expect(pts.some((p) => Math.abs(p.y - PATH_Y) === 1), f.id).toBe(true);
    }
  });
});
