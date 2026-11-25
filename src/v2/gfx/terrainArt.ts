// 聖劍傳說 2 風格的 16×16 地形像素圖（程式畫，沒有圖檔）。
// 規則：每種材質 3～4 階（亮／基／暗／輪廓）、光源在左上、輪廓用深色調（不用純黑）。
import Phaser from 'phaser';
import { drawPixels } from './pixelArt';
import type { Palette } from './pixelArt';

const N = 16;
type Grid = string[][];
const grid = (fill: string): Grid => Array.from({ length: N }, () => Array<string>(N).fill(fill));
const rowsOf = (g: Grid): string[] => g.map((r) => r.join(''));
const put = (g: Grid, x: number, y: number, ch: string) => { if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = ch; };
const rect = (g: Grid, x0: number, y0: number, x1: number, y1: number, ch: string) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, ch);
};
/** 固定的偽亂數（同一組參數永遠同一個結果）。 */
const hash = (x: number, y: number, s = 0): number => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ───────── 調色盤（一律單一字元）─────────
const GRASS: Palette = { b: '#56b345', l: '#82d25c', d: '#3c9439', D: '#2c7634', h: '#a9e86e' };
const WOOD: Palette = { w: '#e0a862', x: '#b87a3e', y: '#82502a', o: '#4a2c1c', h: '#f4cc88' };

// ───────── 草地（4 種）與花 ─────────
/** 草簇：左上亮葉、右下暗根，三種形狀。 */
function tuft(g: Grid, x: number, y: number, kind: number) {
  if (kind === 0) { put(g, x, y - 1, 'l'); put(g, x + 1, y - 2, 'h'); put(g, x, y, 'd'); put(g, x + 1, y, 'D'); put(g, x + 2, y - 1, 'l'); }
  else if (kind === 1) { put(g, x, y, 'd'); put(g, x + 1, y, 'D'); put(g, x, y - 1, 'l'); put(g, x - 1, y, 'l'); }
  else { put(g, x, y, 'D'); put(g, x + 1, y - 1, 'l'); put(g, x + 1, y, 'd'); put(g, x + 2, y, 'd'); }
}
const GRASS_SPOTS: number[][][] = [
  [[3, 4, 0], [11, 3, 1], [6, 10, 2], [13, 12, 0], [1, 13, 1]],
  [[8, 2, 2], [2, 8, 0], [12, 8, 1], [5, 14, 0], [10, 13, 2]],
  [[5, 3, 1], [13, 5, 0], [2, 11, 2], [9, 9, 0], [11, 14, 1]],
  [[2, 2, 0], [9, 5, 2], [14, 10, 1], [4, 12, 0], [8, 15, 1]],
];
function grassGrid(variant: number): Grid {
  const g = grid('b');
  // 底層：極細的明暗雜點，讓大片草地不死板
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = hash(x, y, 11 + variant);
    if (r < 0.07) put(g, x, y, 'd'); else if (r > 0.95) put(g, x, y, 'l');
  }
  for (const [x, y, k] of GRASS_SPOTS[variant]) tuft(g, x, y, k);
  return g;
}

function flowerRows(): string[] {
  const g = grassGrid(1);
  // 三朵小花：花瓣受光面亮、背光面暗，花心黃或紅，莖葉兩片
  const bloom = (cx: number, cy: number, petal: string, shade: string, core: string) => {
    put(g, cx, cy - 1, petal); put(g, cx - 1, cy, petal); put(g, cx + 1, cy, shade); put(g, cx, cy + 1, shade);
    put(g, cx, cy, core);
    put(g, cx, cy + 2, 'D'); put(g, cx - 1, cy + 2, 'l'); put(g, cx + 1, cy + 3, 'd');
  };
  bloom(4, 4, 'W', 'P', 'Y'); bloom(11, 7, 'K', 'Q', 'Y'); bloom(6, 11, 'Y', 'E', 'R');
  return rowsOf(g);
}
const FLOWER_PAL: Palette = { ...GRASS, W: '#ffffff', P: '#d7d4e8', K: '#ff9ec4', Q: '#d9609a', Y: '#ffe14a', E: '#e0a21c', R: '#e0443c' };

// ───────── 樹 ─────────
function treeRows(): string[] {
  const g = grassGrid(0);
  // 樹蔭
  for (let x = 3; x <= 13; x++) { put(g, x, 14, 'D'); if (x > 3 && x < 13) put(g, x, 15, 'D'); }
  // 樹幹（左亮右暗，兩側有輪廓、底部有根）
  for (let y = 10; y <= 14; y++) { put(g, 6, y, 'o'); put(g, 7, y, 'k'); put(g, 8, y, 'u'); put(g, 9, y, 'v'); put(g, 10, y, 'o'); }
  put(g, 5, 14, 'o'); put(g, 11, 14, 'o'); put(g, 6, 14, 'v'); put(g, 10, 14, 'v'); put(g, 7, 13, 'u');
  rect(g, 6, 15, 10, 15, 'o');
  // 樹冠：橢圓，依與左上光源的夾角分亮／基／暗
  const cx = 7.5, cy = 5.6, rx = 7.3, ry = 5.9;
  const inside = (x: number, y: number) => y >= 0 && y < 12 && x >= 0 && x < N && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  for (let y = 0; y < 12; y++) for (let x = 0; x < N; x++) {
    if (!inside(x, y)) continue;
    const nx = (x - cx) / rx, ny = (y - cy) / ry;
    const light = -(nx * 0.65 + ny * 0.75); // 左上為正
    const s = light + hash(x, y, 5) * 0.3 - 0.15;
    g[y][x] = s > 0.55 ? 'H' : s > 0.2 ? 'l' : s > -0.25 ? 'm' : 'n';
  }
  // 輪廓：與外面相鄰的樹冠格
  const edge: [number, number][] = [];
  for (let y = 0; y < 12; y++) for (let x = 0; x < N; x++) {
    if (inside(x, y) && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1))) edge.push([x, y]);
  }
  for (const [x, y] of edge) g[y][x] = 'O';
  // 葉叢：亮部上的小暗縫、暗部上的亮點
  for (const [x, y] of [[5, 4], [9, 3], [4, 7], [8, 7]]) if (g[y][x] === 'l' || g[y][x] === 'm') put(g, x, y, 'm');
  for (const [x, y] of [[10, 8], [7, 10], [11, 6]]) if (g[y][x] === 'n') put(g, x, y, 'm');
  put(g, 4, 3, 'H'); put(g, 5, 2, 'H'); put(g, 3, 5, 'l');
  return rowsOf(g);
}
const TREE_PAL: Palette = { ...GRASS, O: '#1b4a2e', n: '#2c7f3a', m: '#3f9f44', l: '#66c04c', H: '#98e063', k: '#b87a46', u: '#8a5530', v: '#5e3a22', o: '#3a2418' };

// ───────── 小路 ─────────
function pathRows(): string[] {
  const g = grid('p');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = hash(x, y, 3);
    if (r < 0.09) put(g, x, y, 'd'); else if (r > 0.93) put(g, x, y, 'l');
  }
  // 上下邊緣：草地不規則地伸進來（柔邊），草的內側再墊一格暗土
  for (let x = 0; x < N; x++) {
    const top = Math.floor(hash(x, 1, 7) * 3.1); // 0..2
    const bot = Math.floor(hash(x, 2, 8) * 3.1);
    for (let y = 0; y < top; y++) put(g, x, y, hash(x, y, 4) < 0.35 ? 'D' : 'G');
    for (let y = 0; y < bot; y++) put(g, x, N - 1 - y, hash(x, y, 9) < 0.35 ? 'D' : 'G');
    put(g, x, top, hash(x, 5, 6) < 0.6 ? 's' : 'd');
    put(g, x, N - 1 - bot, hash(x, 6, 6) < 0.6 ? 's' : 'd');
    if (top > 0 && hash(x, 3, 2) < 0.3) put(g, x, top - 1, 'L');
  }
  // 碎石：左上亮、右下暗、底下一格影
  const pebble = (x: number, y: number, w: number) => {
    for (let i = 0; i < w; i++) { put(g, x + i, y, 'a'); put(g, x + i, y + 1, 'b'); }
    put(g, x, y, 'e'); put(g, x + w - 1, y + 1, 'c');
    for (let i = 0; i < w; i++) put(g, x + i + 1, y + 2, 's');
  };
  pebble(3, 5, 3); pebble(10, 8, 2); pebble(6, 10, 2); pebble(12, 4, 2); pebble(1, 9, 2);
  for (const [x, y] of [[8, 4], [4, 12], [13, 11], [9, 12], [14, 7]]) { put(g, x, y, 'b'); put(g, x + 1, y + 1, 's'); }
  return rowsOf(g);
}
const PATH_PAL: Palette = { p: '#d1ae76', l: '#e8cf98', d: '#b58f5a', s: '#9a7549', a: '#b8aa98', b: '#8f8272', c: '#6e6256', e: '#d6cab8', D: '#3c9439', G: '#56b345', L: '#82d25c' };

// ───────── 菜畦（翻過的土）─────────
function dirtRows(): string[] {
  const g = grid('m');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const band = y % 4;
    let ch = band === 0 ? 'l' : band === 3 ? 'd' : 'm';
    const r = hash(x, y, 21);
    if (band === 0 && r < 0.25) ch = 'm';  // 壟脊高光斷斷續續
    if (band === 3 && r < 0.3) ch = 's';   // 溝底更暗
    if (band === 1 && r > 0.9) ch = 'l';
    g[y][x] = ch;
  }
  for (const [x, y] of [[3, 6], [10, 2], [7, 13], [13, 9]]) { put(g, x, y, 'c'); put(g, x + 1, y, 'c'); put(g, x, y - 1, 'e'); } // 土塊
  for (const [x, y] of [[5, 1], [12, 5], [2, 10], [9, 9]]) { put(g, x, y, 'G'); put(g, x + 1, y - 1, 'H'); } // 小嫩芽
  return rowsOf(g);
}
const DIRT_PAL: Palette = { l: '#b57e48', m: '#97623a', d: '#6e4328', s: '#583420', c: '#7a4b2c', e: '#c99a64', G: '#58b848', H: '#8ee064' };

// ───────── 水 ─────────
function waterRows(): string[] {
  const g = grid('b');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (hash(x, y, 31) < 0.08) put(g, x, y, 'd');
  // 橫向波紋（以 16 為週期，上下左右都能接）
  for (const [x, y, w] of [[2, 3, 4], [9, 7, 4], [4, 11, 5], [12, 14, 3], [0, 8, 2]]) {
    for (let i = 0; i < w; i++) { put(g, (x + i) % N, y, 'l'); put(g, (x + i + 1) % N, y + 1, 'd'); }
    put(g, x % N, y, 'h');
  }
  for (const [x, y] of [[7, 1], [13, 5], [1, 13]]) put(g, x, y, 'h');
  return rowsOf(g);
}
const WATER_PAL: Palette = { b: '#3f8fe0', d: '#2e6cc0', l: '#6cb8f4', h: '#d6f0ff' };

// ───────── 屋頂（紅瓦，錯位排列，上下左右都能接）─────────
function roofRows(): string[] {
  const g = grid('m');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const band = Math.floor(y / 4), v = y % 4;
    const u = (x + (band % 2) * 4) % 8;
    let ch = 'm';
    if (v === 0) ch = 'l';
    else if (v === 3) ch = 'd';
    if (u === 7) ch = v === 0 ? 'm' : 'd';          // 瓦片之間的縫
    if (u === 0 && v > 0 && v < 3) ch = 'h';         // 左邊受光
    if (v === 3 && (u === 0 || u === 6 || u === 7)) ch = 'o'; // 瓦片下緣兩端收圓
    g[y][x] = ch;
  }
  return rowsOf(g);
}
const ROOF_PAL: Palette = { m: '#cc5238', l: '#ec7c58', h: '#e0664a', d: '#a03a30', o: '#6e2630' };

// ───────── 牆（暖色磚牆）與門 ─────────
function wallGrid(): Grid {
  const g = grid('m');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const band = Math.floor(y / 4), v = y % 4;
    const u = (x + (band % 2) * 4) % 8;
    let ch = 'm';
    if (v === 3) ch = 'o';        // 橫向砂漿縫
    else if (u === 7) ch = 'o';   // 縱向砂漿縫
    else if (v === 0 || u === 0) ch = 'l'; // 磚上緣、左緣受光
    else if (v === 2 || u === 6) ch = 'd'; // 磚右下較暗
    g[y][x] = ch;
  }
  for (const [x, y] of [[3, 1], [11, 5], [5, 9], [13, 13]]) put(g, x, y, 'd');
  for (let x = 0; x < N; x++) if (g[15][x] === 'o') g[15][x] = 'z'; // 牆腳深一階
  return g;
}
const WALL_PAL: Palette = { m: '#e2c590', l: '#f4e2b4', d: '#c7a468', o: '#a07c4c', z: '#7e5c38' };

function doorRows(): string[] {
  const g = wallGrid();
  // 門框：x3..12，頂部圓角
  for (let y = 1; y < N; y++) for (let x = 3; x <= 12; x++) {
    if (y === 1 && (x < 5 || x > 10)) continue;
    if (y === 2 && (x === 3 || x === 12)) continue;
    g[y][x] = 'O';
  }
  // 木門板：兩扇，左亮右暗
  for (let y = 2; y < N; y++) for (let x = 4; x <= 11; x++) {
    if (y === 2 && (x < 5 || x > 10)) continue;
    const c = (x - 4) % 4;
    g[y][x] = c === 0 ? 'w' : c === 3 ? 'y' : 'x';
  }
  for (let y = 3; y < N; y++) { g[y][7] = 'y'; g[y][8] = 'w'; } // 兩扇門的縫
  for (const y of [5, 12]) for (let x = 4; x <= 11; x++) g[y][x] = x === 4 ? 'h' : 'y'; // 橫木條
  put(g, 10, 9, 'G'); put(g, 10, 10, 'g'); put(g, 9, 9, 'H'); // 金色門把
  // 門檻石
  rect(g, 2, 15, 13, 15, 'z'); rect(g, 3, 14, 12, 14, 's'); put(g, 3, 14, 'S'); put(g, 4, 14, 'S');
  return rowsOf(g);
}
const DOOR_PAL: Palette = { ...WALL_PAL, ...WOOD, O: '#4a2c1c', G: '#f4c43a', g: '#c08a1e', H: '#fff0a0', s: '#a8a8b4', S: '#d0d0da' };

// ───────── 柵欄門（站在格子底部，透明背景）─────────
function gateRows(): string[] {
  const g = grid('.');
  // 兩根門柱：3 寬，圓帽，左亮右暗，外圍一圈深褐輪廓
  const post = (x0: number) => {
    for (let y = 3; y <= 15; y++) { put(g, x0 - 1, y, 'o'); put(g, x0, y, 'w'); put(g, x0 + 1, y, 'x'); put(g, x0 + 2, y, 'y'); put(g, x0 + 3, y, 'o'); }
    for (const [dx, dy, c] of [[0, 2, 'h'], [1, 2, 'w'], [2, 2, 'x'], [1, 1, 'w'], [0, 1, 'o'], [2, 1, 'o'], [1, 0, 'o'], [-1, 2, 'o'], [3, 2, 'o']] as [number, number, string][]) put(g, x0 + dx, dy, c);
    put(g, x0 - 1, 15, 'o'); put(g, x0 + 3, 15, 'o');
  };
  post(1); post(12);
  // 門板：兩根豎板（左亮右暗）＋上下兩根橫木，豎板之間留縫（看得到後面的小路）
  for (const x0 of [5, 9]) for (let y = 4; y <= 14; y++) { put(g, x0, y, 'w'); put(g, x0 + 1, y, 'x'); put(g, x0 + 2, y, 'o'); if (y === 4) { put(g, x0, y, 'o'); put(g, x0 + 1, y, 'o'); } }
  put(g, 5, 4, 'o'); put(g, 9, 4, 'o'); put(g, 5, 5, 'h'); put(g, 9, 5, 'h');
  for (const y0 of [6, 11]) for (let x = 4; x <= 12; x++) { put(g, x, y0, 'h'); put(g, x, y0 + 1, 'w'); put(g, x, y0 + 2, 'y'); put(g, x, y0 + 3, 'o'); put(g, x, y0 - 1, 'o'); }
  // 地面接觸的深色
  for (let x = 0; x <= 15; x++) if (g[15][x] === '.' ) put(g, x, 15, 'y');
  return rowsOf(g);
}

// ───────── 對外 ─────────
export const TERRAIN_KEYS = [
  'v2_grass_0', 'v2_grass_1', 'v2_grass_2', 'v2_grass_3', 'v2_flower', 'v2_tree', 'v2_path', 'v2_dirt', 'v2_water', 'v2_roof', 'v2_wall', 'v2_door', 'v2_gate',
] as const;

/** Boot 階段呼叫一次：產生所有 v2_ 地形貼圖（已存在的略過）。 */
export function prepareTerrain(scene: Phaser.Scene): void {
  for (let i = 0; i < 4; i++) drawPixels(scene, `v2_grass_${i}`, rowsOf(grassGrid(i)), GRASS);
  drawPixels(scene, 'v2_flower', flowerRows(), FLOWER_PAL);
  drawPixels(scene, 'v2_tree', treeRows(), TREE_PAL);
  drawPixels(scene, 'v2_path', pathRows(), PATH_PAL);
  drawPixels(scene, 'v2_dirt', dirtRows(), DIRT_PAL);
  drawPixels(scene, 'v2_water', waterRows(), WATER_PAL);
  drawPixels(scene, 'v2_roof', roofRows(), ROOF_PAL);
  drawPixels(scene, 'v2_wall', rowsOf(wallGrid()), WALL_PAL);
  drawPixels(scene, 'v2_door', doorRows(), DOOR_PAL);
  drawPixels(scene, 'v2_gate', gateRows(), WOOD);
}
