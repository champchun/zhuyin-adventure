// 把一代的初始夥伴像素圖（32×32）畫到 canvas。只讀一代的圖資，不改它。
import { monsterRows } from '../../gfx/monsterArt';
import type { PartnerId } from '../core/save';

export function drawPartner(canvas: HTMLCanvasElement, id: PartnerId): void {
  const { rows, pal } = monsterRows(`mon_${id}`);
  const g = canvas.getContext('2d');
  if (!g) return;
  canvas.width = 32; canvas.height = 32;
  g.clearRect(0, 0, 32, 32);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.' && pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); }
  }));
}
