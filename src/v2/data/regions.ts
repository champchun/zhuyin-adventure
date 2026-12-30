// 彩色分區（region）：七個 pocket 各自有擋路者守著，其餘（廣場、通道、外圍樹林）都歸 plaza，永遠彩色。
// 擋路者所在的缺口格屬於「靠廣場那一側」的 region（前面），缺口後面才是它的 pocket。
import { MAP_H, MAP_W } from './farmMap';
import type { Pt } from './farmMap';

/** 格座標矩形 [x0, y0, x1, y1]，含右下。 */
export type Rect = [number, number, number, number];
export interface Region { id: string; name: string; rects: Rect[] }

const POCKETS: Region[] = [
  { id: 'east1', name: '東側村口', rects: [[21, 7, 26, 15]] },
  // 晾衣場＋往西通到柵欄缺口 (26,17) 的小路（缺口格屬於前面這一側）
  { id: 'east2', name: '晾衣場', rects: [[27, 7, 31, 16], [21, 16, 26, 16], [26, 17, 26, 17]] },
  { id: 'camp', name: '營地', rects: [[21, 18, 31, 23]] },
  { id: 'garden', name: '菜園', rects: [[9, 18, 20, 23]] },
  { id: 'ranch', name: '牧場', rects: [[0, 18, 8, 23]] },
  { id: 'stream', name: '溪邊', rects: [[0, 7, 5, 15]] },
  { id: 'hill', name: '山坡花圃', rects: [[9, 0, 21, 3]] },
];

const owner: string[][] = Array.from({ length: MAP_H }, () => Array<string>(MAP_W).fill('plaza'));
for (const r of POCKETS) for (const [x0, y0, x1, y1] of r.rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) owner[y][x] = r.id;

// plaza = 其餘全部，用一格高的橫條表示
const plazaRects: Rect[] = [];
for (let y = 0; y < MAP_H; y++) {
  let x = 0;
  while (x < MAP_W) {
    if (owner[y][x] !== 'plaza') { x++; continue; }
    const s = x;
    while (x < MAP_W && owner[y][x] === 'plaza') x++;
    plazaRects.push([s, y, x - 1, y]);
  }
}

export const REGIONS: Region[] = [{ id: 'plaza', name: '中央廣場', rects: plazaRects }, ...POCKETS];

export const regionIdAt = (x: number, y: number): string => owner[y]?.[x] ?? 'plaza';

export function regionTiles(id: string): Pt[] {
  const out: Pt[] = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (owner[y][x] === id) out.push({ x, y });
  return out;
}

/** 外框（格座標，含右下）。 */
export function regionBounds(id: string): { x0: number; y0: number; x1: number; y1: number } {
  const ts = regionTiles(id);
  return {
    x0: Math.min(...ts.map((t) => t.x)), y0: Math.min(...ts.map((t) => t.y)),
    x1: Math.max(...ts.map((t) => t.x)), y1: Math.max(...ts.map((t) => t.y)),
  };
}
