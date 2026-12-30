import { describe, expect, it } from 'vitest';
import { ITEM_ART, itemRows } from '../../src/v2/gfx/itemArt';
import { parsePixels } from '../../src/v2/gfx/pixelArt';

describe('物品圖示', () => {
  it('每個配方都有圖示（布、風、火）', () => {
    // TODO(M2-T3)：其餘配方的圖示在 Task 3 補齊後，改成檢查全部 RECIPES。
    for (const k of ['ㄅㄨ', 'ㄈㄥ', 'ㄏㄨㄛ']) expect(ITEM_ART[k], k).toBeTruthy();
  });
  it('16×16，字元都在調色盤內', () => {
    for (const [k, a] of Object.entries(ITEM_ART)) {
      expect(itemRows(k).length, k).toBe(16);
      const px = parsePixels(a.rows, a.pal);
      expect(px.every((r) => r.length === 16), k).toBe(true);
    }
  });
  it('不用純黑，且不是空白圖', () => {
    for (const a of Object.values(ITEM_ART)) {
      for (const c of Object.values(a.pal)) expect(c.toLowerCase()).not.toBe('#000000');
      expect(a.rows.some((r) => /[^.]/.test(r))).toBe(true);
    }
  });
  it('未知物品回傳空陣列', () => { expect(itemRows('x')).toEqual([]); });
});
