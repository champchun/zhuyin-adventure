// 彩色分區（region）：每張地圖的 regions 在 data/maps 定義（Task B 填入）。
// region id 全域唯一；安全區（MapDef.safeRegion）永遠彩色，其餘是擋路者守著的 pocket。
import { MAPS, MAP_IDS } from './maps';
import type { MapId, Pt } from './maps';

/** 格座標矩形 [x0, y0, x1, y1]，含右下。 */
export type Rect = [number, number, number, number];
export interface Region { id: string; name: string; rects: Rect[] }

const ownerOf = (mapId: MapId): Map<number, string> => {
  const m = new Map<number, string>();
  for (const r of MAPS[mapId].regions) for (const [x0, y0, x1, y1] of r.rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.set(y * 1000 + x, r.id);
  return m;
};
const OWNERS: Record<MapId, Map<number, string>> = { farm: ownerOf('farm'), camp: ownerOf('camp'), hill: ownerOf('hill') };

/** 某格屬於哪個 region；沒被任何 region 涵蓋（含地圖外）就當成該圖安全區。 */
export const regionIdAt = (mapId: MapId, x: number, y: number): string => OWNERS[mapId].get(y * 1000 + x) ?? MAPS[mapId].safeRegion;

/** region id 屬於哪張地圖（找不到回 undefined）。 */
export const mapOfRegion = (id: string): MapId | undefined => MAP_IDS.find((m) => MAPS[m].regions.some((r) => r.id === id));

export function regionTiles(id: string): Pt[] {
  const mapId = mapOfRegion(id);
  if (!mapId) return [];
  const out: Pt[] = [];
  for (const [key, rid] of OWNERS[mapId]) if (rid === id) out.push({ x: key % 1000, y: Math.floor(key / 1000) });
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** 外框（格座標，含右下）。 */
export function regionBounds(id: string): { x0: number; y0: number; x1: number; y1: number } {
  const ts = regionTiles(id);
  return {
    x0: Math.min(...ts.map((t) => t.x)), y0: Math.min(...ts.map((t) => t.y)),
    x1: Math.max(...ts.map((t) => t.x)), y1: Math.max(...ts.map((t) => t.y)),
  };
}
