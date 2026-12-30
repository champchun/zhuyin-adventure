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


// ───────── M2b 新地形：營地、溪邊、山坡 ─────────
const ellipse = (g: Grid, cx: number, cy: number, rx: number, ry: number, fn: (x: number, y: number, nx: number, ny: number) => string) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (x - cx) / rx, ny = (y - cy) / ry;
    if (nx * nx + ny * ny <= 1) put(g, x, y, fn(x, y, nx, ny));
  }
};
/** 草地＋木頭（木頭的亮色用 H，避免蓋掉草的 h）。 */
const WOODG: Palette = { ...GRASS, w: '#e0a862', x: '#b87a3e', y: '#82502a', o: '#4a2c1c', H: '#f4cc88' };
/** 影子：腳下一條暗草。 */
const shadow = (g: Grid, x0: number, x1: number, y: number) => { for (let x = x0; x <= x1; x++) put(g, x, y, 'D'); };

// 木柵欄（橫向，左右可接）
function fenceRows(): string[] {
  const g = grassGrid(2);
  shadow(g, 0, 15, 14);
  for (const y0 of [5, 10]) for (let x = 0; x < N; x++) { put(g, x, y0, 'H'); put(g, x, y0 + 1, 'w'); put(g, x, y0 + 2, 'x'); put(g, x, y0 + 3, 'o'); }
  for (const x0 of [2, 10]) {
    for (let y = 3; y <= 13; y++) { put(g, x0 - 1, y, 'o'); put(g, x0, y, 'w'); put(g, x0 + 1, y, 'x'); put(g, x0 + 2, y, 'o'); }
    put(g, x0, 3, 'H'); put(g, x0 - 1, 3, 'o'); put(g, x0 + 1, 2, 'o'); put(g, x0, 2, 'o'); put(g, x0 + 2, 3, 'o'); put(g, x0, 4, 'H');
    put(g, x0 + 1, 14, 'o'); put(g, x0, 14, 'o');
  }
  return rowsOf(g);
}

// 熄滅的營火：石頭圍圈，中間是焦黑的木柴與灰燼
function firepitRows(): string[] {
  const g = grassGrid(1);
  ellipse(g, 8, 9.5, 7, 5, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.62 ? 'A' : 'q'));
  ellipse(g, 8, 9.5, 5.2, 3.2, () => 'q');
  // 圍圈的石頭：每顆左上亮、右下暗
  const stone = (x: number, y: number) => { put(g, x, y, 'E'); put(g, x + 1, y, 'A'); put(g, x, y + 1, 'A'); put(g, x + 1, y + 1, 'B'); put(g, x + 2, y + 1, 'C'); put(g, x + 1, y + 2, 'C'); };
  for (const [x, y] of [[2, 8], [4, 5], [7, 4], [10, 5], [12, 8], [11, 11], [8, 12], [4, 11]]) stone(x, y);
  // 焦黑的木柴（交叉）與灰燼
  for (let i = 0; i < 6; i++) { put(g, 5 + i, 8 + (i > 2 ? 1 : 0), 'y'); put(g, 5 + i, 10 - (i > 2 ? 1 : 0), 'x'); }
  put(g, 6, 7, 'o'); put(g, 9, 11, 'o'); put(g, 7, 9, 'p'); put(g, 8, 9, 'p'); put(g, 9, 9, 'p');
  for (const [x, y] of [[6, 10], [10, 8], [8, 7]]) put(g, x, y, 'p');
  put(g, 12, 3, 'p'); put(g, 11, 2, 'p'); put(g, 12, 1, 'p'); // 一縷剛熄的細煙
  return rowsOf(g);
}
const FIREPIT_PAL: Palette = { ...GRASS, A: '#a8a8b4', E: '#d6d6e0', B: '#7e7e8c', C: '#585866', x: '#6a4a34', q: '#6a5a4c', p: '#bcb4ac', y: '#4a3a30', o: '#2e2420' };

// 帳篷：紅白條紋 A 字形，左面受光、右面較暗，門簾是深色三角
function tentRows(): string[] {
  const g = grassGrid(0);
  shadow(g, 1, 15, 14);
  for (let y = 2; y <= 13; y++) {
    const half = Math.round(((y - 1) / 12) * 7);
    for (let x = 8 - half; x <= 7 + half; x++) {
      const left = x < 8;
      const stripe = (Math.floor((x - (8 - half)) / 2) % 2) === 0;
      put(g, x, y, left ? (stripe ? 't' : 'u') : (stripe ? 'v' : 'z'));
    }
    put(g, 8 - half - 1, y, 'o'); put(g, 7 + half + 1, y, 'o');
  }
  put(g, 7, 1, 'o'); put(g, 8, 1, 'o'); put(g, 7, 2, 'f'); put(g, 8, 2, 'f'); // 頂端小旗
  put(g, 8, 0, 'f'); put(g, 9, 0, 'f');
  for (let y = 8; y <= 13; y++) { const h = Math.round(((y - 7) / 6) * 2); for (let x = 8 - h - 1; x <= 7 + h + 1; x++) put(g, x, y, y > 8 ? 'k' : 'o'); }
  for (let x = 1; x <= 14; x++) put(g, x, 13, 'o');
  return rowsOf(g);
}
const TENT_PAL: Palette = { ...GRASS, t: '#fff2dc', u: '#e88a70', v: '#d9c8a8', z: '#b4503c', o: '#5a2c28', k: '#3a2024', f: '#ffd24a' };

// 岩石（擋路的大石頭）
function rockRows(): string[] {
  const g = grassGrid(3);
  shadow(g, 2, 14, 14); shadow(g, 3, 13, 15);
  ellipse(g, 8, 8.5, 7, 5.6, (x, y, nx, ny) => {
    const light = -(nx * 0.7 + ny * 0.8) + hash(x, y, 14) * 0.3 - 0.15;
    return light > 0.55 ? 'E' : light > 0.1 ? 'A' : light > -0.4 ? 'B' : 'C';
  });
  const edge: number[][] = [];
  const inside = (x: number, y: number) => ((x - 8) / 7) ** 2 + ((y - 8.5) / 5.6) ** 2 <= 1;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inside(x, y) && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1))) edge.push([x, y]);
  for (const [x, y] of edge) g[y][x] = 'o';
  for (const [x, y] of [[6, 7], [7, 7], [8, 8], [9, 9], [10, 9]]) put(g, x, y, 'C'); // 裂紋
  put(g, 5, 6, 'F'); put(g, 6, 5, 'F'); put(g, 4, 8, 'E');
  return rowsOf(g);
}
const ROCK_PAL: Palette = { ...GRASS, E: '#dcdce6', A: '#b0b0be', B: '#868696', C: '#5e5e70', o: '#3c3c4c', F: '#f4f4fa' };

// 木板橋（東西向跨溪，上下看得到水）
function bridgeRows(): string[] {
  const g = grid('b');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (hash(x, y, 31) < 0.08) put(g, x, y, 'd');
  for (const [x, y, w] of [[2, 1, 4], [9, 14, 4], [11, 0, 3]]) for (let i = 0; i < w; i++) put(g, (x + i) % N, y, 'l');
  for (let x = 0; x < N; x++) {
    const c = x % 4;
    for (let y = 3; y <= 12; y++) put(g, x, y, c === 0 ? 'o' : c === 1 ? 'w' : c === 2 ? 'x' : 'y');
    put(g, x, 2, 'o'); put(g, x, 13, 'o');
    put(g, x, 14, 's'); put(g, x, 15, 's');
  }
  for (const y of [3, 12]) for (let x = 0; x < N; x++) put(g, x, y, x % 4 === 0 ? 'o' : 'h'); // 邊上的扶木
  for (const x of [1, 5, 9, 13]) { put(g, x, 6, 'y'); put(g, x, 9, 'y'); } // 釘子
  return rowsOf(g);
}
const BRIDGE_PAL: Palette = { ...WATER_PAL, ...WOOD, s: '#2a5ea8' };

// 出口箭頭：小徑上畫一枚金黃色箭頭（右／左），讓小朋友看得到哪裡是門
function exitRows(dir: 1 | -1): string[] {
  const g = grid('p');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = hash(x, y, 3); if (r < 0.09) put(g, x, y, 'd'); else if (r > 0.93) put(g, x, y, 'l'); }
  const px = (x: number, y: number, c: string) => put(g, dir === 1 ? x : 15 - x, y, c);
  // 輪廓
  for (let i = 0; i < 6; i++) { px(7 + i, 3 + i, 'o'); px(7 + i, 12 - i, 'o'); }
  for (let y = 6; y <= 9; y++) { px(1, y, 'o'); }
  for (let x = 1; x <= 7; x++) { px(x, 5, 'o'); px(x, 10, 'o'); }
  // 箭身＋箭頭（填色，上亮下暗）
  for (let x = 2; x <= 7; x++) { px(x, 6, 'h'); px(x, 7, 'g'); px(x, 8, 'g'); px(x, 9, 'e'); }
  for (let i = 0; i < 5; i++) for (let y = 4 + i; y <= 11 - i; y++) { if (7 + i >= 7) px(8 + i - (i > 0 ? 0 : 0), y, y < 8 ? 'g' : 'e'); }
  for (let y = 4; y <= 11; y++) px(7, y, y < 8 ? 'g' : 'e');
  px(8, 4, 'h'); px(9, 5, 'h'); px(8, 5, 'h');
  px(13, 7, 'o'); px(13, 8, 'o');
  return rowsOf(g);
}
const EXIT_PAL: Palette = { ...PATH_PAL, g: '#ffd23a', h: '#fff0a0', e: '#e0a21c', o: '#7a4a1c' };

// 乾裂地（缺水的菜園）
function dryRows(): string[] {
  const g = grid('m');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = hash(x, y, 41); if (r < 0.16) put(g, x, y, 'l'); else if (r > 0.9) put(g, x, y, 'd'); }
  // 龜裂
  const crack = (pts: number[][]) => pts.forEach(([x, y]) => put(g, x, y, 'c'));
  crack([[1, 3], [2, 3], [3, 4], [4, 4], [5, 5], [5, 6], [6, 7], [7, 7]]);
  crack([[9, 1], [9, 2], [10, 3], [11, 3], [11, 4], [12, 5], [13, 5]]);
  crack([[3, 10], [4, 11], [5, 11], [6, 12], [7, 13], [8, 13]]);
  crack([[11, 9], [12, 10], [12, 11], [13, 12], [14, 12]]);
  crack([[0, 14], [1, 14], [2, 13]]);
  put(g, 2, 2, 'e'); put(g, 10, 7, 'e'); put(g, 6, 9, 'e'); put(g, 14, 2, 'e');
  // 枯草
  for (const [x, y] of [[13, 13], [2, 7]]) { put(g, x, y, 'y'); put(g, x + 1, y - 1, 'y'); put(g, x - 1, y - 1, 'y'); put(g, x, y - 1, 'x'); }
  return rowsOf(g);
}
const DRY_PAL: Palette = { m: '#c8a468', l: '#dcc088', d: '#b08c52', c: '#7a5a34', e: '#ecd8a8', y: '#8a7440', x: '#a89458' };

// 曬衣繩：兩根木柱之間拉繩，掛著衣服
function lineRows(): string[] {
  const g = grassGrid(0);
  shadow(g, 1, 15, 14);
  for (const x0 of [0, 14]) for (let y = 2; y <= 14; y++) { put(g, x0, y, 'w'); put(g, x0 + 1, y, 'y'); }
  for (let x = 0; x < N; x++) { put(g, x, 3, 'A'); put(g, x, 4, 'B'); }
  const shirt = (x0: number, c1: string, c2: string) => { for (let y = 5; y <= 10; y++) for (let x = x0; x < x0 + 4; x++) put(g, x, y, x < x0 + 2 ? c1 : c2); put(g, x0 - 1, 6, c1); put(g, x0 + 4, 6, c2); put(g, x0 - 1, 7, c1); put(g, x0 + 4, 7, c2); };
  shirt(3, 'W', 'P'); shirt(9, 'K', 'Q');
  return rowsOf(g);
}
const LINE_PAL: Palette = { ...GRASS, w: '#e0a862', y: '#82502a', A: '#e8e0d0', B: '#9a8e7a', W: '#ffffff', P: '#d0d4ea', K: '#ff9ec4', Q: '#d9609a' };

// 乾草堆
function hayRows(): string[] {
  const g = grassGrid(1);
  shadow(g, 2, 14, 14); shadow(g, 3, 13, 15);
  ellipse(g, 8, 8.5, 6.8, 6, (x, y, nx, ny) => {
    const light = -(nx * 0.6 + ny * 0.8) + hash(x, y, 51) * 0.35 - 0.15;
    return light > 0.5 ? 'H' : light > 0 ? 'L' : light > -0.5 ? 'M' : 'Q';
  });
  const inside = (x: number, y: number) => ((x - 8) / 6.8) ** 2 + ((y - 8.5) / 6) ** 2 <= 1;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inside(x, y) && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1))) g[y][x] = 'o';
  for (const [x, y] of [[6, 5], [9, 6], [5, 9], [10, 10], [7, 12]]) { put(g, x, y, 'Q'); put(g, x + 1, y + 1, 'Q'); put(g, x + 2, y, 'H'); } // 草紋
  return rowsOf(g);
}
const HAY_PAL: Palette = { ...GRASS, H: '#fff0a0', L: '#f2d65c', M: '#d9b440', Q: '#b08a2c', o: '#6e5220' };

// 路牌
function signRows(): string[] {
  const g = grassGrid(2);
  shadow(g, 3, 12, 14);
  for (let y = 7; y <= 14; y++) { put(g, 7, y, 'w'); put(g, 8, y, 'x'); put(g, 9, y, 'y'); }
  put(g, 6, 14, 'D'); put(g, 10, 14, 'D');
  for (let x = 1; x <= 14; x++) { put(g, x, 1, 'o'); put(g, x, 8, 'o'); }
  for (let y = 2; y <= 7; y++) { put(g, 1, y, 'o'); put(g, 14, y, 'o'); for (let x = 2; x <= 13; x++) put(g, x, y, y === 2 ? 'H' : y < 6 ? 'w' : 'x'); }
  put(g, 14, 4, 'o'); put(g, 14, 5, 'o');
  // 板上的箭頭
  for (let x = 4; x <= 10; x++) { put(g, x, 4, 'y'); put(g, x, 5, 'y'); }
  put(g, 11, 4, 'y'); put(g, 11, 5, 'y'); put(g, 10, 3, 'y'); put(g, 10, 6, 'y'); put(g, 12, 4, 'o');
  put(g, 3, 3, 'H'); put(g, 12, 3, 'H');
  return rowsOf(g);
}

// 風車：上半（葉片）與下半（塔身＋小門），疊起來是一座
function millTopRows(): string[] {
  const g = grassGrid(2);
  // 塔頂（尖頂）
  for (let y = 9; y <= 15; y++) { const half = Math.round(((y - 8) / 8) * 5); for (let x = 8 - half; x <= 7 + half; x++) put(g, x, y, x < 8 ? 'r' : 's'); put(g, 8 - half - 1, y, 'o'); put(g, 7 + half + 1, y, 'o'); }
  for (let x = 4; x <= 11; x++) put(g, x, 8, 'o');
  // 葉片（X 形，木框＋白布）
  const blade = (dx: number, dy: number) => { for (let i = 1; i <= 7; i++) { const x = 8 + dx * i, y = 5 + dy * i; put(g, x, y, 'w'); put(g, x + (dy !== 0 ? dx : 0), y + (dx !== 0 ? dy : 0), 'c'); put(g, x - 1 * dx, y, 'x'); } };
  blade(-1, -1); blade(1, -1); blade(-1, 1); blade(1, 1);
  for (let i = 1; i <= 6; i++) { put(g, 8 + i, 5 - i + 1, 'c'); put(g, 8 - i, 5 - i + 1, 'c'); }
  ellipse(g, 8, 5, 2, 2, (_x, _y, nx, ny) => (nx + ny < 0 ? 'H' : 'x'));
  put(g, 8, 5, 'o');
  return rowsOf(g);
}
function millBaseRows(): string[] {
  const g = grassGrid(2);
  shadow(g, 2, 14, 14); shadow(g, 3, 13, 15);
  for (let y = 0; y <= 14; y++) { const half = 5 + Math.round((y / 14) * 2); for (let x = 8 - half; x <= 7 + half; x++) put(g, x, y, x < 8 - half + 2 ? 'r' : x > 7 + half - 3 ? 's' : 'q'); put(g, 8 - half - 1, y, 'o'); put(g, 7 + half + 1, y, 'o'); }
  for (let y = 0; y <= 14; y += 4) for (let x = 2; x <= 13; x++) if (g[y][x] !== 'o' && g[y][x] !== 'b') g[y][x] = 's';
  // 門
  for (let y = 9; y <= 14; y++) for (let x = 6; x <= 9; x++) put(g, x, y, y === 9 && (x === 6 || x === 9) ? 'q' : x < 8 ? 'w' : 'x');
  for (let y = 8; y <= 14; y++) { put(g, 5, y, 'o'); put(g, 10, y, 'o'); } for (let x = 6; x <= 9; x++) put(g, x, 8, 'o');
  put(g, 9, 12, 'H');
  // 小窗
  for (let y = 3; y <= 5; y++) for (let x = 7; x <= 8; x++) put(g, x, y, y === 3 ? 'H' : 'k');
  for (const [x, y] of [[6, 3], [9, 3], [6, 4], [9, 4], [6, 5], [9, 5], [7, 6], [8, 6], [7, 2], [8, 2]]) put(g, x, y, 'o');
  return rowsOf(g);
}
const MILL_PAL: Palette = { ...GRASS, w: '#e0a862', x: '#b87a3e', H: '#f4cc88', r: '#e8dcc0', q: '#d2c3a0', s: '#b09c78', o: '#5a4430', c: '#fff6e4', k: '#7ec0f0' };

// 山坡草（偏黃綠，點綴小石）
function meadowRows(): string[] {
  const g = grassGrid(3);
  for (const [x, y] of [[3, 7], [12, 11], [8, 3]]) { put(g, x, y, 'A'); put(g, x + 1, y, 'E'); put(g, x, y + 1, 'B'); put(g, x + 1, y + 1, 'B'); }
  return rowsOf(g);
}
const MEADOW_PAL: Palette = { b: '#6dbb4a', l: '#9ad65e', d: '#4f9f3c', D: '#3a8334', h: '#c8f080', A: '#b0b0a0', E: '#dcdccc', B: '#8a8a7c' };

// 山頂花圃（可走）：深色土壤上開滿小花
function flowerbedRows(): string[] {
  const g = grid('m');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = hash(x, y, 61); if (r < 0.15) put(g, x, y, 'd'); else if (r > 0.92) put(g, x, y, 'l'); }
  const bloom = (cx: number, cy: number, p: string, q: string, core: string) => { put(g, cx, cy - 1, p); put(g, cx - 1, cy, p); put(g, cx + 1, cy, q); put(g, cx, cy + 1, q); put(g, cx, cy, core); put(g, cx, cy + 2, 'G'); put(g, cx - 1, cy + 2, 'H'); };
  bloom(3, 3, 'K', 'Q', 'Y'); bloom(10, 2, 'W', 'P', 'Y'); bloom(7, 8, 'V', 'U', 'Y'); bloom(13, 9, 'K', 'Q', 'Y'); bloom(2, 11, 'Y', 'E', 'R'); bloom(9, 13, 'W', 'P', 'R');
  return rowsOf(g);
}
const FLOWERBED_PAL: Palette = { m: '#7a4e30', d: '#5e3a24', l: '#946440', G: '#3c9439', H: '#58b848', K: '#ff9ec4', Q: '#d9609a', W: '#ffffff', P: '#d7d4e8', Y: '#ffe14a', E: '#e0a21c', R: '#e0443c', V: '#b49cff', U: '#7a64d0' };

// ───────── 對外 ─────────
export const TERRAIN_KEYS = [
  'v2_grass_0', 'v2_grass_1', 'v2_grass_2', 'v2_grass_3', 'v2_flower', 'v2_tree', 'v2_path', 'v2_dirt', 'v2_water', 'v2_roof', 'v2_wall', 'v2_door', 'v2_gate',
  'v2_fence', 'v2_firepit', 'v2_tent', 'v2_rock', 'v2_bridge', 'v2_exit_r', 'v2_exit_l', 'v2_dry', 'v2_line', 'v2_hay', 'v2_sign', 'v2_mill_top', 'v2_mill_base', 'v2_meadow', 'v2_flowerbed',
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
  drawPixels(scene, 'v2_fence', fenceRows(), WOODG);
  drawPixels(scene, 'v2_firepit', firepitRows(), FIREPIT_PAL);
  drawPixels(scene, 'v2_tent', tentRows(), TENT_PAL);
  drawPixels(scene, 'v2_rock', rockRows(), ROCK_PAL);
  drawPixels(scene, 'v2_bridge', bridgeRows(), BRIDGE_PAL);
  drawPixels(scene, 'v2_exit_r', exitRows(1), EXIT_PAL);
  drawPixels(scene, 'v2_exit_l', exitRows(-1), EXIT_PAL);
  drawPixels(scene, 'v2_dry', dryRows(), DRY_PAL);
  drawPixels(scene, 'v2_line', lineRows(), LINE_PAL);
  drawPixels(scene, 'v2_hay', hayRows(), HAY_PAL);
  drawPixels(scene, 'v2_sign', signRows(), WOODG);
  drawPixels(scene, 'v2_mill_top', millTopRows(), MILL_PAL);
  drawPixels(scene, 'v2_mill_base', millBaseRows(), MILL_PAL);
  drawPixels(scene, 'v2_meadow', meadowRows(), MEADOW_PAL);
  drawPixels(scene, 'v2_flowerbed', flowerbedRows(), FLOWERBED_PAL);
}
