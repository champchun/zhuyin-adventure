// 程式畫像素圖用的小工具（純函式，不依賴 Phaser）：格子、線、圓、自動描邊。
export type Grid = string[][];
export const mkGrid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string>(w).fill('.'));
export const toRows = (g: Grid): string[] => g.map((r) => r.join(''));
export const put = (g: Grid, x: number, y: number, ch: string): void => {
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = ch;
};
export const at = (g: Grid, x: number, y: number): string => g[y]?.[x] ?? '.';
export function line(g: Grid, x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) put(g, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), ch);
}
export function rect(g: Grid, x0: number, y0: number, x1: number, y1: number, ch: string): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, ch);
}
/** 橢圓：pick 依位置回傳字元（可做明暗），回傳 '' 表示不畫。 */
export function ellipse(g: Grid, cx: number, cy: number, rx: number, ry: number, pick: (x: number, y: number) => string): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) { const c = pick(x, y); if (c) put(g, x, y, c); }
  }
}
/** 自動描邊：緊鄰（上下左右）已上色格子的透明格變成描邊色。 */
export function outline(g: Grid, ch = 'O'): void {
  const add: [number, number][] = [];
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x] !== '.') continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = at(g, x + dx, y + dy);
      if (c !== '.' && c !== ch) { add.push([x, y]); break; }
    }
  }
  for (const [x, y] of add) g[y][x] = ch;
}
export const hash = (x: number, y: number, s = 0): number => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
