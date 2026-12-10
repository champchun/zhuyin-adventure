// 物品圖示（16×16 點陣，給 DOM 用，不經過 Phaser）。鍵＝音節 key（ㄅㄨ=布、ㄈㄥ=風、ㄏㄨㄛ=火）。
// 風格同其他像素圖：3～4 階明暗、深色輪廓、不用純黑。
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

export const ITEM_ART: Record<string, ItemArt> = { 'ㄅㄨ': CLOTH, 'ㄈㄥ': WIND, 'ㄏㄨㄛ': FIRE };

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
