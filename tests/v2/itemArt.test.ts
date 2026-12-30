import { describe, expect, it } from 'vitest';
import { ITEM_ART, itemRows } from '../../src/v2/gfx/itemArt';
import { parsePixels } from '../../src/v2/gfx/pixelArt';
import { RECIPES } from '../../src/v2/data/recipes';
import { CRITTER_DEFS } from '../../src/v2/data/critters';

const colorCount = (a: { rows: string[]; pal: Record<string, string> }) =>
  new Set(a.rows.join('').split('').filter((c) => c !== '.')).size;

describe('物品圖示', () => {
  it('每個配方（主線七個＋24 個小動物）都有圖示', () => {
    const tools = Object.values(RECIPES).filter((r) => r.kind === 'tool' || r.kind === undefined);
    expect(tools.map((r) => r.syllable)).toEqual(['ㄅㄨ', 'ㄈㄥ', 'ㄏㄨㄛ', 'ㄕㄨㄟ', 'ㄐㄧㄢ', 'ㄕ', 'ㄊㄨ']);
    for (const r of Object.values(RECIPES)) expect(ITEM_ART[r.syllable], r.syllable).toBeTruthy();
    for (const d of CRITTER_DEFS) expect(ITEM_ART[d.key], d.word).toBeTruthy();
  });
  it('每張圖至少 3 種顏色', () => {
    for (const [k, a] of Object.entries(ITEM_ART)) expect(colorCount(a), k).toBeGreaterThanOrEqual(3);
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
