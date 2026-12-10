// 探索地圖的純邏輯（不依賴 Phaser）。
import { ZONES_N, ZONE_W } from '../data/farmMap';
import type { Pt } from '../data/farmMap';
import type { Obstacle } from '../data/obstacles';

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIR_VEC: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export const zoneIndexAt = (x: number): number => Math.max(0, Math.min(ZONES_N - 1, Math.floor(x / ZONE_W)));

/** 某格上的擋路者（obstacles 傳尚未通過的那些）。 */
export const obstacleAt = (x: number, y: number, obstacles: Obstacle[]): Obstacle | undefined => obstacles.find((o) => o.x === x && o.y === y);

/** 主角朝著 dir 的那一格有擋路者才回傳。 */
export function adjacentObstacle(pos: Pt, dir: Dir, obstacles: Obstacle[]): Obstacle | undefined {
  const [dx, dy] = DIR_VEC[dir];
  return obstacleAt(pos.x + dx, pos.y + dy, obstacles);
}

/** 廣度優先尋路。回傳走法（不含起點）；起點就符合目標回 []；走不到回 null。 */
export function findPath(from: Pt, goal: (x: number, y: number) => boolean, walkable: (x: number, y: number) => boolean): Pt[] | null {
  const key = (x: number, y: number) => y * 1000 + x;
  const prev = new Map<number, number>([[key(from.x, from.y), -1]]);
  const q: Pt[] = [from];
  while (q.length) {
    const c = q.shift()!;
    if (goal(c.x, c.y)) {
      const path: Pt[] = [];
      let k = key(c.x, c.y);
      while (prev.get(k) !== -1) { path.unshift({ x: k % 1000, y: Math.floor(k / 1000) }); k = prev.get(k)!; }
      return path;
    }
    for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
      const nx = c.x + dx, ny = c.y + dy;
      if (!walkable(nx, ny) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), key(c.x, c.y));
      q.push({ x: nx, y: ny });
    }
  }
  return null;
}
