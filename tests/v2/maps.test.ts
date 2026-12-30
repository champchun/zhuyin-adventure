import { describe, expect, it } from 'vitest';
import { BLOCKED, MAPS, MAP_IDS, SAFE_REGIONS, TILE_KEY, doorAt, grassVariant, tileKeyAt, walkableTile } from '../../src/v2/data/maps';
import type { MapId, Pt } from '../../src/v2/data/maps';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { regionIdAt, regionTiles } from '../../src/v2/data/regions';

const inRange = (p: Pt) => p.x >= 0 && p.x < 18 && p.y >= 0 && p.y < 14;
const REGION_IDS = ['farm_start', 'farm_mid', 'farm_east', 'camp_start', 'camp_mid', 'camp_garden', 'camp_pasture', 'camp_creek', 'hill_start', 'hill_top'];
const ORDER = OBSTACLES.map((o) => o.id);
const k = (m: MapId, x: number, y: number) => `${m}:${x},${y}`;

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
});

describe('地圖內容（M2b Task B）', () => {
  it('tiles 只含已定義字元；每張的 regions id 恰為規格集合', () => {
    for (const id of MAP_IDS) for (const row of MAPS[id].tiles) for (const ch of row) expect(TILE_KEY[ch], `${id} 未知地形 ${ch}`).toBeTruthy();
    expect(MAP_IDS.flatMap((id) => MAPS[id].regions.map((r) => r.id)).sort()).toEqual([...REGION_IDS].sort());
    for (const id of MAP_IDS) expect(MAPS[id].regions.map((r) => r.id)).toContain(MAPS[id].safeRegion);
  });
  it('每張地圖每格恰屬一個明確的 region 矩形（不靠安全區後備）', () => {
    for (const id of MAP_IDS) {
      const count = new Map<string, number>();
      for (const r of MAPS[id].regions) for (const [x0, y0, x1, y1] of r.rects) {
        expect(x0 <= x1 && y0 <= y1 && x0 >= 0 && y0 >= 0 && x1 < 18 && y1 < 14, `${r.id} 矩形`).toBe(true);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) count.set(`${x},${y}`, (count.get(`${x},${y}`) ?? 0) + 1);
      }
      for (let y = 0; y < 14; y++) for (let x = 0; x < 18; x++) expect(count.get(`${x},${y}`), `${id} (${x},${y})`).toBe(1);
    }
  });
  it('regionIdAt／regionTiles 與 rects 一致', () => {
    expect(regionIdAt('farm', 4, 7)).toBe('farm_start');
    expect(regionIdAt('farm', 9, 7)).toBe('farm_mid');
    expect(regionIdAt('farm', 14, 7)).toBe('farm_east');
    expect(regionIdAt('camp', 12, 6)).toBe('camp_pasture');
    expect(regionIdAt('hill', 9, 4)).toBe('hill_top');
    expect(regionTiles('hill_top').length).toBeGreaterThan(0);
    for (const o of OBSTACLES) expect(o.colors.some((c) => regionIdAt(o.map, o.x, o.y) === c), `${o.id} 格在自己的 pocket`).toBe(true);
  });
  it('草地變化格穩定；walkableTile／tileKeyAt', () => {
    for (let y = 0; y < 14; y++) for (let x = 0; x < 18; x++) expect(grassVariant(x, y)).toBe(grassVariant(x, y));
    expect(tileKeyAt('.', 3, 4)).toBe(`v2_grass_${grassVariant(3, 4)}`);
    expect(tileKeyAt('#', 0, 0)).toBe('v2_tree');
    expect(walkableTile('.')).toBe(true);
    expect(walkableTile('#')).toBe(false);
    expect(walkableTile(undefined)).toBe(false);
    for (const ch of '#wRHDFfNrLhSYy') expect(BLOCKED.has(ch), ch).toBe(true);
    for (const ch of '.,=dkB><mZ') expect(BLOCKED.has(ch), ch).toBe(false);
  });
  it('NPC 站位格：不可走？（NPC 格底下地形可走，但在探索時視為牆），且不與抵達點／門／擋路者重疊', () => {
    expect(MAPS.farm.npcs).toEqual([{ id: 'doctor', x: 3, y: 7 }]);
    expect(MAPS.hill.npcs).toEqual([{ id: 'huhu', x: 9, y: 4 }]);
    expect(MAPS.camp.npcs).toEqual([]);
    for (const id of MAP_IDS) {
      const m = MAPS[id];
      const arrivals = MAP_IDS.flatMap((o) => MAPS[o].doors.filter((d) => d.to === id).map((d) => d.arrive));
      const special = [...(arrivals.some((a) => a.x === m.start.x && a.y === m.start.y) ? [] : [m.start]), ...arrivals, ...m.doors, ...OBSTACLES.filter((o) => o.map === id)].map((p) => `${p.x},${p.y}`);
      expect(new Set(special).size, `${id} 出生／抵達／門／擋路者互不重疊`).toBe(special.length);
      for (const n of m.npcs) { expect(inRange(n)).toBe(true); expect(special).not.toContain(`${n.x},${n.y}`); }
      for (const p of [m.start, ...arrivals, ...m.doors]) expect(walkableTile(m.tiles[p.y][p.x]), `${id} (${p.x},${p.y}) 可走`).toBe(true);
    }
  });
});

// ───────── 可達性（跨地圖，門視為連通；未通過的擋路者與 NPC 當牆）─────────
const walkIn = (m: MapId, x: number, y: number, solved: Set<string>): boolean => {
  const d = MAPS[m];
  if (x < 0 || y < 0 || x >= d.w || y >= d.h || !walkableTile(d.tiles[y][x])) return false;
  if (d.npcs.some((n) => n.x === x && n.y === y)) return false;
  return !OBSTACLES.some((o) => o.map === m && o.x === x && o.y === y && !solved.has(o.id));
};
/** 從 farm.start 出發，走到的格子（含跨門）。回傳 Map<key, 步數>。 */
function reach(solvedIds: string[], from: { map: MapId; at: Pt } = { map: 'farm', at: MAPS.farm.start }): Map<string, number> {
  const solved = new Set(solvedIds);
  const dist = new Map<string, number>([[k(from.map, from.at.x, from.at.y), 0]]);
  const q: { m: MapId; x: number; y: number }[] = [{ m: from.map, ...from.at }];
  while (q.length) {
    const c = q.shift()!;
    const d0 = dist.get(k(c.m, c.x, c.y))!;
    const next: { m: MapId; x: number; y: number }[] = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ m: c.m, x: c.x + dx, y: c.y + dy }));
    const door = doorAt(c.m, c.x, c.y);
    if (door) next.push({ m: door.to, ...door.arrive });
    for (const n of next) {
      if (dist.has(k(n.m, n.x, n.y)) || !walkIn(n.m, n.x, n.y, solved)) continue;
      dist.set(k(n.m, n.x, n.y), d0 + (n.m === c.m ? 1 : 0));
      q.push(n);
    }
  }
  return dist;
}
const fronts = (id: string): Pt[] => {
  const o = OBSTACLES.find((a) => a.id === id)!;
  return [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy })).filter((p) => walkableTile(MAPS[o.map].tiles[p.y]?.[p.x]) && !MAPS[o.map].npcs.some((n) => n.x === p.x && n.y === p.y));
};
const pocketTiles = (id: string): Pt[] => {
  const o = OBSTACLES.find((a) => a.id === id)!;
  return o.colors.flatMap(regionTiles).filter((p) => walkIn(o.map, p.x, p.y, new Set(ORDER)));
};

describe('擋路者缺口與可達性', () => {
  it('每位擋路者站在可走的缺口格，兩側（垂直於通道）不可走', () => {
    for (const o of OBSTACLES) {
      const t = MAPS[o.map].tiles;
      const w = (x: number, y: number) => walkableTile(t[y]?.[x]);
      expect(w(o.x, o.y), o.id).toBe(true);
      const ns = !w(o.x, o.y - 1) && !w(o.x, o.y + 1);
      const ew = !w(o.x - 1, o.y) && !w(o.x + 1, o.y);
      expect(ns || ew, `${o.id} 缺口兩側`).toBe(true);
    }
  });
  it('全部解掉後，所有可走格（NPC 格除外）都走得到', () => {
    const seen = reach(ORDER);
    for (const id of MAP_IDS) for (let y = 0; y < 14; y++) for (let x = 0; x < 18; x++) {
      if (walkIn(id, x, y, new Set(ORDER))) expect(seen.has(k(id, x, y)), `${id} (${x},${y}) 走不到`).toBe(true);
    }
  });
  it('第 N 位的面前，只解掉前 N−1 位時可達（七位逐一，跨地圖）', () => {
    ORDER.forEach((id, i) => {
      const seen = reach(ORDER.slice(0, i));
      const o = OBSTACLES.find((a) => a.id === id)!;
      expect(fronts(id).some((p) => seen.has(k(o.map, p.x, p.y))), `${id} 面前`).toBe(true);
    });
  });
  it('每個 pocket：只解到前一位時完全不可達，解掉自己（含前置）後全部可達', () => {
    ORDER.forEach((id, i) => {
      const o = OBSTACLES.find((a) => a.id === id)!;
      const tiles = pocketTiles(id);
      const before = reach(ORDER.slice(0, i));
      expect(tiles.some((p) => before.has(k(o.map, p.x, p.y))), `${id} 解前`).toBe(false);
      const after = reach(ORDER.slice(0, i + 1));
      for (const p of tiles) expect(after.has(k(o.map, p.x, p.y)), `${id} 解後 (${p.x},${p.y})`).toBe(true);
    });
  });
  it('門：農莊 (17,7) 在落葉前走不到；營地 (17,4) 在木橋前走不到；呼呼怪格在花盆前後都不能走', () => {
    expect(reach(['ob_rps']).has(k('farm', 17, 7))).toBe(false);
    expect(reach(['ob_rps', 'ob_leaves']).has(k('farm', 17, 7))).toBe(true);
    expect(reach(ORDER.slice(0, 5)).has(k('camp', 17, 4))).toBe(false);
    expect(reach(ORDER.slice(0, 6)).has(k('camp', 17, 4))).toBe(true);
    expect(reach(ORDER.slice(0, 6)).has(k('hill', 9, 7))).toBe(true);
    expect(reach(ORDER.slice(0, 6)).has(k('hill', 9, 5))).toBe(false);
    expect(reach(ORDER).has(k('hill', 9, 5))).toBe(true);
    expect(reach(ORDER).has(k('hill', 9, 4))).toBe(false);
  });
  it('水 (9,10) 的面前在解掉火之後可達，且不需要先解剪／石', () => {
    const seen = reach(['ob_rps', 'ob_leaves', 'ob_fence']);
    expect(fronts('ob_seed').some((p) => seen.has(k('camp', p.x, p.y)))).toBe(true);
    expect(seen.has(k('camp', 12, 5))).toBe(false); // 剪還沒解，牧場進不去
  });
  it('回頭：抵達格與門格可走，來回連通', () => {
    for (const [fromMap, door] of [['farm', MAPS.farm.doors[0]], ['camp', MAPS.camp.doors[0]], ['camp', MAPS.camp.doors[1]], ['hill', MAPS.hill.doors[0]]] as const) {
      expect(walkableTile(MAPS[fromMap].tiles[door.y][door.x])).toBe(true);
      expect(walkableTile(MAPS[door.to].tiles[door.arrive.y][door.arrive.x])).toBe(true);
    }
    const back = reach(ORDER, { map: 'hill', at: MAPS.hill.start });
    expect(back.has(k('farm', 4, 7))).toBe(true);
    expect(back.has(k('camp', 1, 7))).toBe(true);
  });
  it('每個 pocket 至少 12 個可走格', () => {
    for (const o of OBSTACLES) expect(pocketTiles(o.id).length, o.id).toBeGreaterThanOrEqual(12);
  });
  it('各圖入口走到該圖每位擋路者面前 ≤ 40 步（前面的都解掉）', () => {
    OBSTACLES.forEach((o, i) => {
      const entry = o.map === 'farm' ? MAPS.farm.start : MAPS[o.map].start;
      const seen = reach(ORDER.slice(0, i), { map: o.map, at: entry });
      const d = Math.min(...fronts(o.id).map((p) => seen.get(k(o.map, p.x, p.y)) ?? Infinity));
      expect(d, o.id).toBeLessThanOrEqual(40);
    });
  });
});
