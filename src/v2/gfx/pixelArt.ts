// 文字點陣圖 → 貼圖。parsePixels 是純函式（可用 Vitest 測）；drawPixels 畫到 canvas（只在瀏覽器用）。
import Phaser from 'phaser';

export type Palette = Record<string, string>;

/** 每個字元查調色盤，'.' 為透明（null）；字元不在調色盤或各列長度不一致時 throw。 */
export function parsePixels(rows: string[], palette: Palette): (string | null)[][] {
  const w = rows[0]?.length ?? 0;
  return rows.map((row, y) => {
    if (row.length !== w) throw new Error(`pixelArt：第 ${y} 列長度 ${row.length}，應為 ${w}`);
    return [...row].map((ch, x) => {
      if (ch === '.') return null;
      const c = palette[ch];
      if (!c) throw new Error(`pixelArt：(${x},${y}) 的字元「${ch}」不在調色盤`);
      return c;
    });
  });
}

/** 畫到 canvas 並加入貼圖（已存在就略過），回傳 key。 */
export function drawPixels(scene: Phaser.Scene, key: string, rows: string[], palette: Palette): string {
  if (scene.textures.exists(key)) return key;
  const px = parsePixels(rows, palette);
  const c = document.createElement('canvas');
  c.width = px[0]?.length ?? 1; c.height = px.length || 1;
  const g = c.getContext('2d')!;
  px.forEach((r, y) => r.forEach((col, x) => { if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }));
  scene.textures.addCanvas(key, c);
  return key;
}
