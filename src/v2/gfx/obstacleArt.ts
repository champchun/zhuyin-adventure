// 三個擋路者的像素圖（程式畫，沒有圖檔）。風格同地形與角色：3～4 階明暗、深色輪廓（不用純黑）、光源左上。
// 猜拳小孩 16×24（腳底貼格底）；落葉堆、乾木柵欄 16×16。
import Phaser from 'phaser';
import type { ObstacleKind } from '../data/obstacles';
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

export const OB_ART: Record<ObstacleKind, { rows: string[]; pal: Palette }> = {
  rps: { rows: RPS_ROWS, pal: RPS_PAL },
  leaves: { rows: leavesRows(), pal: LEAVES_PAL },
  fence: { rows: fenceRows(), pal: FENCE_PAL },
  // TODO(M2-T3)：以下四個先借用既有圖，Task 3 換成正式像素圖。
  seed: { rows: leavesRows(), pal: LEAVES_PAL },
  knot: { rows: fenceRows(), pal: FENCE_PAL },
  bridge: { rows: fenceRows(), pal: FENCE_PAL },
  pot: { rows: RPS_ROWS, pal: RPS_PAL },
};
export const obTextureKey = (kind: ObstacleKind): string => `v2_ob_${kind}`;

/** Boot 階段呼叫一次：三個擋路者的彩色貼圖與灰色版（`_g`）。 */
export function prepareObstacles(scene: Phaser.Scene): void {
  for (const kind of Object.keys(OB_ART) as ObstacleKind[]) {
    drawPixels(scene, obTextureKey(kind), OB_ART[kind].rows, OB_ART[kind].pal);
    ensureGrey(scene, obTextureKey(kind));
  }
}
