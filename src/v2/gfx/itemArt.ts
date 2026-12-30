// 物品圖示（16×16 點陣，給 DOM 用，不經過 Phaser）。鍵＝音節 key（ㄅㄨ=布、ㄈㄥ=風、ㄏㄨㄛ=火）。
// 風格同其他像素圖：3～4 階明暗、深色輪廓、不用純黑。
import { ellipse, line, mkGrid, outline, put, rect, toRows, hash } from './draw';
import { CRITTER_ART } from './critterArt';
import { parsePixels } from './pixelArt';
import type { Palette } from './pixelArt';

export interface ItemArt { rows: string[]; pal: Palette }

const CLOTH: ItemArt = {
  pal: { O: '#1e3a5f', w: '#ffffff', l: '#a8d4ff', b: '#4f93e6', B: '#2f5fb4' },
  rows: [
    '................',
    '................',
    '................',
    '..OOOOOOOOOOOO..',
    '.OwwlllbbbbbbBO.',
    '.OwllllbbbbbBBO.',
    '.OllllbbbbbbBBO.',
    '.OOOOOOOOOOOOOO.',
    '.OwwlllbbbbbBBO.',
    '.OwllllbbbbBBBO.',
    '.OllllbbbbbBBBO.',
    '.OlllbbbbbBBBBO.',
    '..OOOOOOOOOOOO..',
    '................',
    '................',
    '................',
  ],
};

const WIND: ItemArt = {
  pal: { O: '#4a6a8f', w: '#ffffff', l: '#d6ecff', b: '#9cc8f0' },
  rows: [
    '................',
    '................',
    '...OOOOOOO......',
    '..OwwwwwwlOOO...',
    '..OOOOOOOOOblO..',
    '.OOOOOOOOOOO....',
    'OwwwwwwwwwllbOO.',
    'OOOOOOOOOOOOblO.',
    '........OOOOO...',
    '...OOOOOOOOO....',
    '..OwwwwwllbO....',
    '..OOOOOOOOOO....',
    '................',
    '................',
    '................',
    '................',
  ],
};

const FIRE: ItemArt = {
  pal: { O: '#6a2a1c', r: '#d8402c', o: '#f58a30', y: '#ffd24a', w: '#fff3b0' },
  rows: [
    '................',
    '........O.......',
    '........OO......',
    '.......OorO.....',
    '.......OoorO....',
    '...O...OooroO...',
    '...OO..OooyroO..',
    '...OoO.OoyyroO..',
    '..OOooOoyyyyroO.',
    '..OoooooyywyyrO.',
    '..OooooyywwyyroO',
    '..OooooyywwwyroO',
    '...OooyyywwyyrO.',
    '....OoooyyyyroO.',
    '.....OOorrrrOO..',
    '.......OOOOO....',
  ],
};


// 水滴：圓潤的水珠，左上一道高光
const WATER: ItemArt = {
  pal: { O: '#1e3a5f', w: '#ffffff', l: '#a8d4ff', b: '#4f93e6', B: '#2f5fb4' },
  rows: [
    '................',
    '.......OO.......',
    '.......OO.......',
    '......OllO......',
    '......OlbO......',
    '.....OllbbO.....',
    '.....OlwbbO.....',
    '....OllwbbbO....',
    '....OlwlbbbO....',
    '...OllwlbbbBO...',
    '...OlwlbbbbBO...',
    '...OllbbbbbBO...',
    '...ObllbbbbBO...',
    '....ObbbbBBO....',
    '.....OBBBBO.....',
    '......OOOO......',
  ],
};

// 剪刀：銀色刀刃在中間交叉，下面兩個紅色握環
const SCISSORS: ItemArt = (() => {
  const g = mkGrid(16, 16);
  line(g, 3, 1, 9, 9, 'm'); line(g, 4, 1, 10, 9, 'm'); line(g, 3, 2, 8, 9, 's');
  line(g, 12, 1, 6, 9, 'm'); line(g, 11, 1, 5, 9, 'M'); line(g, 12, 2, 7, 9, 'm');
  put(g, 7, 8, 'p'); put(g, 8, 8, 'p'); put(g, 7, 9, 'p'); put(g, 8, 9, 'p'); // 軸心
  // 握把與握環
  line(g, 6, 10, 4, 12, 'r'); line(g, 9, 10, 11, 12, 'r');
  for (const cx of [3.5, 11.5]) ellipse(g, cx, 13, 2.6, 2.0, (x, y) => ((x - cx) ** 2 / 1.1 + (y - 13) ** 2 < 0.9 ? '' : x < cx && y < 13 ? 'q' : 'R'));
  outline(g);
  return { rows: toRows(g), pal: { O: '#3a3f52', s: '#f4f8ff', m: '#c0c8d8', M: '#8a93aa', p: '#d8a838', r: '#e0504a', R: '#a03038', q: '#ff9a8a' } };
})();

// 石頭：灰色圓石，左上亮、右下暗，旁邊一顆小石
const ROCK: ItemArt = (() => {
  const g = mkGrid(16, 16);
  const shade = (cx: number, cy: number, r: number) => (x: number, y: number): string => {
    const t = ((x - cx) + (y - cy)) / (2 * r) + (hash(x, y, 3) - 0.5) * 0.25;
    return t < -0.45 ? 'h' : t < -0.05 ? 'a' : t < 0.4 ? 'b' : 'c';
  };
  ellipse(g, 8, 8.5, 6.3, 5, shade(8, 8.5, 6));
  ellipse(g, 2.8, 13.2, 2.4, 1.9, shade(2.8, 13.2, 2.4));
  ellipse(g, 12.8, 14, 2.2, 1.6, shade(12.8, 14, 2.2));
  line(g, 9, 5, 8, 8, 'd'); line(g, 8, 8, 10, 10, 'd'); put(g, 5, 9, 'd'); put(g, 4, 10, 'd'); // 裂紋
  outline(g);
  return { rows: toRows(g), pal: { O: '#3a3d52', h: '#e8eaf2', a: '#b8bccc', b: '#8b90a6', c: '#5f647c', d: '#4a4e66' } };
})();

// 土堆：一座深淺褐色的小土丘，插著一把小鏟子
const SOIL: ItemArt = (() => {
  const g = mkGrid(16, 16);
  ellipse(g, 7, 12.5, 7, 4, (x, y) => {
    if (y < 8.5) return '';
    const t = (x - 4) / 6 + (y - 9) / 6 + (hash(x, y, 5) - 0.5) * 0.5;
    return t < 0.35 ? 'a' : t < 0.95 ? 'b' : 'c';
  });
  ellipse(g, 7, 10.2, 4.4, 2.6, (x, y) => (x + y < 15 ? 'a' : 'b'));
  for (const [x, y] of [[4, 11], [8, 9], [10, 12], [6, 13], [12, 13], [3, 13]]) put(g, x, y, 'h'); // 土塊亮點
  for (const [x, y] of [[9, 11], [5, 14], [11, 14]]) put(g, x, y, 'c');
  // 鏟子：木柄＋鐵鏟頭，插在右邊
  line(g, 13, 1, 11, 6, 'w'); put(g, 14, 1, 'w'); put(g, 12, 1, 'w'); // 握把 T
  rect(g, 10, 7, 12, 8, 'n'); put(g, 11, 9, 'n'); put(g, 10, 7, 'N'); put(g, 10, 8, 'N');
  outline(g);
  return { rows: toRows(g), pal: { O: '#3e2a1e', h: '#c49264', a: '#9a6a42', b: '#74502e', c: '#523a22', w: '#d8a85c', n: '#c8ced8', N: '#f0f4fa' } };
})();

// 24 個小動物彩蛋：直接用場景貼圖的第 0 幀（16×16）。
const CRITTER_ITEMS: Record<string, ItemArt> = Object.fromEntries(
  Object.entries(CRITTER_ART).map(([k, a]) => [k, { rows: a.frames[0], pal: a.pal }]),
);

export const ITEM_ART: Record<string, ItemArt> = {
  'ㄅㄨ': CLOTH, 'ㄈㄥ': WIND, 'ㄏㄨㄛ': FIRE, 'ㄕㄨㄟ': WATER, 'ㄐㄧㄢ': SCISSORS, 'ㄕ': ROCK, 'ㄊㄨ': SOIL,
  ...CRITTER_ITEMS,
};

export const itemRows = (id: string): string[] => ITEM_ART[id]?.rows ?? [];

/** 畫到 DOM canvas：每個像素放大 scale 倍，邊緣不模糊。 */
export function drawItemCanvas(canvas: HTMLCanvasElement, id: string, scale: number): void {
  const art = ITEM_ART[id];
  const px = art ? parsePixels(art.rows, art.pal) : [];
  const n = 16;
  canvas.width = n * scale; canvas.height = n * scale;
  canvas.style.imageRendering = 'pixelated';
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  px.forEach((r, y) => r.forEach((c, x) => { if (c) { g.fillStyle = c; g.fillRect(x * scale, y * scale, scale, scale); } }));
}
