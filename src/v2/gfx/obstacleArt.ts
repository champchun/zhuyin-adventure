// 七個擋路者的像素圖（程式畫，沒有圖檔）。風格同地形與角色：3～4 階明暗、深色輪廓（不用純黑）、光源左上。
// 猜拳小孩 16×24（腳底貼格底）；落葉堆、乾木柵欄、乾枯種子、繩結、斷橋、空花盆 16×16。
import Phaser from 'phaser';
import type { ObstacleKind } from '../data/obstacles';
import { ellipse, line, mkGrid, outline, put as gput, rect, toRows } from './draw';
import { drawPixels } from './pixelArt';
import type { Palette } from './pixelArt';
import { ensureGrey } from './zoneLayers';

const N = 16;
type Grid = string[][];
const grid = (h: number): Grid => Array.from({ length: h }, () => Array<string>(N).fill('.'));
const rowsOf = (g: Grid): string[] => g.map((r) => r.join(''));
const put = (g: Grid, x: number, y: number, ch: string) => { if (y >= 0 && y < g.length && x >= 0 && x < N) g[y][x] = ch; };
const hash = (x: number, y: number, s = 0): number => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const row = (...parts: string[]): string => parts.join('');

// ───────── 猜拳小孩：正面站著，右手伸出一個拳頭（石頭）─────────
const RPS_PAL: Palette = {
  O: '#3b2438',
  h: '#e8c04a', r: '#b88a2c', R: '#7c5a22', // 金黃頭髮：亮／基／暗
  s: '#ffddb8', t: '#e8a67e', // 皮膚
  c: '#f58f80', m: '#c4524c', e: '#2c1d33', w: '#ffffff',
  l: '#ff9a8a', b: '#e0504a', d: '#a03038', // 紅上衣
  k: '#6b3f2a', p: '#4f93e6', q: '#2f5fb4', // 腰帶、藍短褲
  g: '#c8c4d0', // 拳頭上的指節亮點
};
const RPS_ROWS = [
  '....O.OOOO.O....',
  '...OhOhhhhOhO...',
  '..OhhhhhhhhhhO..',
  '.OhhhhhhhhhhhrO.',
  '.OhhhhhhhhhhrrO.',
  'OhhhhhhhhhhhrrrO',
  'OhhrrhhhhrrrrrrO',
  row('Ohr', 'ssssssssss', 'rRO'),
  row('Or', 'ssssssssssss', 'tO'),
  row('Or', 'ss', 'we', 'ssss', 'we', 'ss', 'tO'),
  row('Or', 'ss', 'ee', 'ssss', 'ee', 'ss', 'tO'),
  row('Or', 's', 'cc', 'ss', 'mm', 'ss', 'cc', 's', 'tO'),
  row('..Ot', 'ssssssss', 'tO..'),
  '...OOOOOOOOOO...',
  '.OlbbbbbdO.OOOOO',
  '.OllbbbbdOdOsgsO',
  '.OllbbbbdO.OstsO',
  '.OsOkkkkOO.OsssO',
  '..OOkkkkOO.OOOOO',
  '...OppppppO.....',
  '...OpppOpppO....',
  '...OppqOppqO....',
  '..OkkkkOkkkkO...',
  '..OOOOOOOOOOO...',
];

// ───────── 落葉堆：暖色落葉層層疊成一座小丘 ─────────
const LEAVES_PAL: Palette = {
  O: '#6a3a1c', // 輪廓
  y: '#fce07a', A: '#f8b43c', a: '#e8902c', d: '#b8601e', r: '#c8481f', R: '#8e3418', // 亮黃→深紅褐
  g: '#8fae3c', // 夾著一片還綠的
};
function leavesRows(): string[] {
  const g = grid(N);
  const inside = (x: number, y: number): boolean => {
    const a = ((x - 7.5) / 7.6) ** 2 + ((y - 10.2) / 5.4) ** 2 <= 1;
    const b = ((x - 7.3) / 5.2) ** 2 + ((y - 6.6) / 4.2) ** 2 <= 1;
    return a || b;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (edge) { put(g, x, y, 'O'); continue; }
    const r = hash(x, y, 7), lit = (15 - x - y) / 30; // 左上較亮
    let ch = r < 0.4 ? 'a' : r < 0.65 ? 'A' : r < 0.82 ? 'r' : 'd';
    if (lit > 0.1 && r > 0.6) ch = 'y';
    if (lit < -0.2 && r < 0.5) ch = r < 0.25 ? 'R' : 'd';
    put(g, x, y, ch);
  }
  // 幾片看得出葉形的落葉（兩格斜著，帶葉脈）
  const leaf = (x: number, y: number, a: string, b: string) => { put(g, x, y, a); put(g, x + 1, y + 1, b); put(g, x + 1, y, b); put(g, x + 2, y + 1, 'O'); };
  leaf(3, 9, 'y', 'A'); leaf(9, 7, 'y', 'r'); leaf(6, 11, 'r', 'R'); leaf(10, 10, 'y', 'a'); leaf(5, 5, 'A', 'd'); leaf(8, 13, 'A', 'r');
  put(g, 3, 11, 'g'); put(g, 4, 12, 'g'); put(g, 7, 6, 'y'); put(g, 8, 5, 'A');
  // 丘外飄落的兩片
  put(g, 1, 14, 'a'); put(g, 2, 14, 'O'); put(g, 13, 15, 'd'); put(g, 14, 14, 'A'); put(g, 14, 15, 'O');
  put(g, 11, 2, 'A'); put(g, 12, 2, 'O'); put(g, 12, 1, 'a');
  return rowsOf(g);
}

// ───────── 乾木柵欄：灰褐乾裂的粗木板，高低不齊，擋滿整個缺口 ─────────
const FENCE_PAL: Palette = {
  O: '#3e2c24',
  h: '#e2d0a8', w: '#c4a678', x: '#9c7e58', y: '#6e553c', // 乾木：亮／基／暗／深
  n: '#8a8a94', q: '#d8c060', // 鐵釘、乾草
};
function fenceRows(): string[] {
  const g = grid(N);
  const tops = [3, 1, 4, 2];
  tops.forEach((top, i) => {
    const x0 = i * 4;
    for (let y = top; y <= 15; y++) {
      put(g, x0, y, y === top ? 'O' : 'h');
      put(g, x0 + 1, y, y === top ? 'O' : 'w');
      put(g, x0 + 2, y, y === top ? 'O' : 'x');
      put(g, x0 + 3, y, 'O'); // 板與板之間的縫（深色）
    }
    // 斜削的板頭
    put(g, x0, top, ' '); g[top][x0] = 'O';
    if (i % 2 === 0) { g[top][x0 + 2] = '.'; put(g, x0 + 2, top + 1, 'O'); } else { g[top][x0] = '.'; put(g, x0, top + 1, 'O'); }
    // 乾裂紋
    const cy = 7 + ((i * 3) % 5);
    put(g, x0 + 1, cy, 'y'); put(g, x0 + 1, cy + 1, 'y'); put(g, x0 + 2, cy + 2, 'y');
  });
  // 兩根橫木（釘在板子外面）
  for (const y0 of [5, 11]) for (let x = 0; x < N; x++) {
    put(g, x, y0 - 1, 'O'); put(g, x, y0, 'h'); put(g, x, y0 + 1, 'w'); put(g, x, y0 + 2, 'y'); put(g, x, y0 + 3, 'O');
  }
  for (const [x, y] of [[1, 6], [5, 6], [9, 6], [13, 6], [1, 12], [5, 12], [9, 12], [13, 12]]) put(g, x, y, 'n');
  // 腳邊的乾草
  for (const [x, y] of [[0, 15], [3, 14], [8, 15], [12, 14], [15, 15]]) { put(g, x, y, 'q'); put(g, x + 1, y - 1, 'q'); }
  return rowsOf(g);
}


// ───────── 乾枯的種子：龜裂的乾土上，一株蔫掉、彎下腰的褐色小芽 ─────────
const SEED_PAL: Palette = {
  O: '#4a3420',
  a: '#e0c08c', b: '#c09c68', c: '#8e6e44', k: '#5e4428', // 乾土：亮／基／暗／裂縫
  s: '#a88a4c', S: '#6e5426', // 枯莖：基／暗
  l: '#b8a45c', L: '#7e6c36', // 蔫葉：基／暗
  d: '#f4e8c8', // 乾土亮點
};
function seedRows(): string[] {
  const g = mkGrid(N, N);
  ellipse(g, 7.5, 13.4, 7.4, 2.5, (x, y) => (y < 12 && x < 8 ? 'a' : y > 14 || x > 11 ? 'c' : 'b'));
  for (const [x, y] of [[3, 13], [2, 14], [4, 14]]) gput(g, x, y, 'k');
  for (const [x, y] of [[10, 13], [11, 14], [12, 14], [9, 15], [8, 14]]) gput(g, x, y, 'k');
  for (const [x, y] of [[6, 12], [12, 13], [5, 14]]) gput(g, x, y, 'd');
  // 彎下腰的枯莖（又高又細，頂端垂下來）
  for (const [x, y] of [[8, 12], [8, 11], [8, 10], [8, 9], [8, 8], [8, 7], [7, 5], [6, 4], [5, 4], [4, 5], [4, 6]]) gput(g, x, y, 's');
  for (const [x, y] of [[8, 6], [7, 6]]) gput(g, x, y, 's');
  for (const [x, y] of [[9, 12], [9, 11], [9, 10], [9, 9], [9, 8], [9, 7]]) gput(g, x, y, 'S');
  // 兩片垂下來的蔫葉
  for (const [x, y] of [[9, 9], [10, 9], [11, 9], [12, 10], [12, 11], [12, 12]]) gput(g, x, y, 'l');
  for (const [x, y] of [[10, 10], [11, 10], [11, 11], [11, 12]]) gput(g, x, y, 'L');
  for (const [x, y] of [[7, 10], [6, 10], [5, 10], [4, 11], [3, 12], [3, 13]]) gput(g, x, y, 'l');
  for (const [x, y] of [[6, 11], [5, 11], [4, 12]]) gput(g, x, y, 'L');
  // 小小的乾種子殼
  gput(g, 13, 13, 'S'); gput(g, 14, 13, 'S');
  outline(g);
  return toRows(g);
}

// ───────── 繩結：纏成一團的粗繩，兩端散開垂在外面 ─────────
const KNOT_PAL: Palette = {
  O: '#4e3820',
  h: '#f0dca4', a: '#d8b878', b: '#b4904e', c: '#80602c', // 麻繩：亮／基／暗／深
  f: '#e8d09c', // 散開的繩尾
};
function knotRows(): string[] {
  const g = mkGrid(N, N);
  ellipse(g, 7.5, 8, 5.6, 5.4, (x, y) => {
    const a = (x + y) % 5 < 2, b = (x - y + 20) % 6 < 3;
    const lit = x + y < 13 ? 1 : x + y > 17 ? -1 : 0;
    const base = a && !b ? 'h' : a || b ? 'a' : 'b';
    if (lit < 0) return base === 'h' ? 'a' : base === 'a' ? 'b' : 'c';
    if (lit > 0) return base === 'b' ? 'a' : base;
    return base;
  });
  // 繩圈的暗縫
  for (const [x, y] of [[4, 7], [5, 5], [7, 4], [9, 6], [10, 8], [8, 10], [6, 11], [5, 9]]) gput(g, x, y, 'c');
  line(g, 4, 5, 10, 11, 'c');
  // 兩條垂出來的繩尾
  line(g, 3, 11, 1, 13, 'a'); line(g, 1, 13, 2, 15, 'b'); gput(g, 1, 15, 'f'); gput(g, 3, 15, 'f');
  line(g, 12, 5, 14, 3, 'a'); line(g, 14, 3, 13, 1, 'b'); gput(g, 12, 1, 'f'); gput(g, 14, 1, 'f');
  outline(g);
  return toRows(g);
}

// ───────── 斷橋：兩截木板橋中間缺一大段，底下是深溝與溪水 ─────────
const BRIDGE_PAL: Palette = {
  O: '#3e2c24',
  h: '#e8c890', w: '#c49c64', x: '#946c40', y: '#6a4a2c', // 木板：亮／基／暗／深
  v: '#2e3050', V: '#4a4e7a', // 深溝
  u: '#5aa0e0', U: '#8cc8f4', // 溪水
  n: '#9a9aa4',
};
function bridgeRows(): string[] {
  const g = mkGrid(N, N);
  rect(g, 4, 3, 11, 15, 'v');
  for (let y = 4; y < 14; y += 3) rect(g, 5, y, 10, y, 'V');
  rect(g, 4, 13, 11, 15, 'u'); for (const x of [5, 8, 10]) gput(g, x, 14, 'U');
  // 左半截（齊整的一頭在外，斷口在內）
  const half = (x0: number, x1: number, broken: number[]) => {
    for (const [i, y] of [5, 7, 9].entries()) {
      for (let x = x0; x <= x1; x++) {
        const cut = broken[i];
        if ((x0 === 0 && x > cut) || (x0 > 0 && x < cut)) continue;
        gput(g, x, y, 'h'); gput(g, x, y + 1, 'w');
      }
      gput(g, x0 === 0 ? broken[i] : broken[i], y + 1, 'x');
    }
  };
  half(0, 6, [6, 4, 5]);
  half(9, 15, [9, 11, 10]);
  // 木板縫與釘子
  for (const x of [1, 14]) for (const y of [5, 7, 9]) gput(g, x, y, 'n');
  // 兩根護欄柱
  rect(g, 1, 2, 1, 4, 'y'); rect(g, 14, 2, 14, 4, 'y');
  // 垂在斷口、快掉下去的一塊斷木板
  line(g, 5, 10, 6, 13, 'x'); line(g, 6, 10, 7, 13, 'w');
  gput(g, 7, 12, 'y');
  outline(g);
  return toRows(g);
}

// ───────── 空花盆：陶土花盆，裡面只有黑黑的空洞，沒有土也沒有芽 ─────────
const POT_PAL: Palette = {
  O: '#4a2a22',
  h: '#f4b890', a: '#e08a5c', b: '#c0643e', c: '#8e4630', // 陶土：亮／基／暗／深
  e: '#4a2e2a', E: '#33201f', // 空洞
};
function potRows(): string[] {
  const g = mkGrid(N, N);
  // 盆身（梯形，往下收）
  for (let y = 7; y <= 14; y++) {
    const inset = Math.floor((y - 7) / 3);
    for (let x = 3 + inset; x <= 12 - inset; x++) {
      const edgeL = x === 3 + inset, edgeR = x === 12 - inset;
      gput(g, x, y, edgeL ? 'h' : edgeR ? 'c' : x >= 10 - inset ? 'b' : 'a');
    }
  }
  for (let x = 5; x <= 10; x++) gput(g, x, 10, 'c'); // 一圈花紋
  gput(g, 6, 11, 'b'); gput(g, 9, 11, 'b');
  // 盆口：寬邊＋空洞
  rect(g, 2, 5, 13, 6, 'a'); rect(g, 2, 5, 13, 5, 'h'); rect(g, 12, 5, 13, 6, 'b'); rect(g, 2, 6, 13, 6, 'b');
  ellipse(g, 7.5, 3.5, 5.4, 2.0, (x, y) => (y <= 3 ? 'E' : 'e'));
  rect(g, 2, 4, 13, 4, 'a');
  ellipse(g, 7.5, 3.5, 5.4, 1.9, (x, y) => (y <= 3 ? 'E' : 'e'));
  gput(g, 5, 4, 'e');
  outline(g);
  return toRows(g);
}

export const OB_ART: Record<ObstacleKind, { rows: string[]; pal: Palette }> = {
  rps: { rows: RPS_ROWS, pal: RPS_PAL },
  leaves: { rows: leavesRows(), pal: LEAVES_PAL },
  fence: { rows: fenceRows(), pal: FENCE_PAL },
  seed: { rows: seedRows(), pal: SEED_PAL },
  knot: { rows: knotRows(), pal: KNOT_PAL },
  bridge: { rows: bridgeRows(), pal: BRIDGE_PAL },
  pot: { rows: potRows(), pal: POT_PAL },
};
export const obTextureKey = (kind: ObstacleKind): string => `v2_ob_${kind}`;

/** Boot 階段呼叫一次：七個擋路者的彩色貼圖與灰色版（`_g`）。 */
export function prepareObstacles(scene: Phaser.Scene): void {
  for (const kind of Object.keys(OB_ART) as ObstacleKind[]) {
    drawPixels(scene, obTextureKey(kind), OB_ART[kind].rows, OB_ART[kind].pal);
    ensureGrey(scene, obTextureKey(kind));
  }
}
