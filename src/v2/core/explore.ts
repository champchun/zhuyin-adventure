// 探索地圖的純邏輯（不依賴 Phaser）。
import { ZONE_W } from '../data/farmMap';
import type { FarmMon, Pt } from '../data/farmMap';
import { FARM_ZONES } from '../data/zone1';
import type { ZoneDef } from '../data/zone1';
import type { SaveV2 } from './save';

export const zoneIndexAt = (x: number): number => Math.max(0, Math.min(FARM_ZONES.length - 1, Math.floor(x / ZONE_W)));
export const zoneOfMon = (m: FarmMon): ZoneDef => FARM_ZONES.find((z) => z.id === m.zone)!;

/** 第 i 道柵欄（守在 x = i × ZONE_W，通往第 i 區）：前一區完成才開；第 0 道（起點）永遠開。 */
export const gateOpen = (save: SaveV2, i: number): boolean => i <= 0 || save.done.includes(FARM_ZONES[i - 1].id);

/** 一區的名字全部找回才恢復彩色；逃走（沒找回）的就維持灰色。 */
export const zoneColored = (zone: ZoneDef, save: SaveV2): boolean => zone.monsters.every((m) => save.named.includes(m.id));

/** 地圖上還看不看得到這隻怪：名字找回了就不見；頭目要四個名字都找回才不見。 */
export function monVisible(m: FarmMon, save: SaveV2): boolean {
  if (m.boss) return !zoneColored(zoneOfMon(m), save);
  return !save.named.includes(m.id);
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
