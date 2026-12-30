// 小動物／小物素材用的繪圖工具（純函式）：明暗橢圓、多邊形、聯集、旋轉橢圓、收尾描邊。
import { ellipse, mkGrid, outline, put, toRows } from './draw';
import type { Grid } from './draw';
import type { Palette } from './pixelArt';

export interface CritterArt { frames: string[][]; pal: Palette }
export interface FxArt { rows: string[]; pal: Palette }

/** 左上亮、右下暗的橢圓。 */
export function blob(g: Grid, cx: number, cy: number, rx: number, ry: number, hi = 'h', mid = 'm', lo = 'd'): void {
  ellipse(g, cx, cy, rx, ry, (x, y) => {
    const t = ((x - cx) / rx + (y - cy) / ry) / 2;
    return t < -0.3 ? hi : t < 0.28 ? mid : lo;
  });
}
/** 多邊形填色（取像素中心，even-odd）。 */
export function poly(g: Grid, pts: [number, number][], ch: string | ((x: number, y: number) => string)): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    const px = x + 0.5, py = y + 0.5;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) put(g, x, y, typeof ch === 'string' ? ch : ch(x, y));
  }
}
/** 多個橢圓的聯集（毛球、雲朵），整體一起打光。 */
export function union(g: Grid, es: [number, number, number, number][], pick: (x: number, y: number) => string): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (es.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)) put(g, x, y, pick(x, y));
  }
}
/** 旋轉橢圓（花瓣、葉子）。 */
export function tilted(g: Grid, cx: number, cy: number, rx: number, ry: number, ang: number, pick: (u: number, v: number) => string): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    const dx = x - cx, dy = y - cy;
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    if ((u / rx) ** 2 + (v / ry) ** 2 <= 1) put(g, x, y, pick(u / rx, v / ry));
  }
}
/** 收尾：自動描邊（字元 O）後轉成列字串。 */
export function done(g: Grid): string[] { outline(g, 'O'); return toRows(g); }
export const grid16 = (): Grid => mkGrid(16, 16);
export const grid12 = (): Grid => mkGrid(12, 12);
