import { describe, expect, it } from 'vitest';
import { CRITTER_DEFS } from '../../src/v2/data/critters';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { CRITTER_ART, FX_ART, critterTextureKey } from '../../src/v2/gfx/critterArt';
import { parsePixels } from '../../src/v2/gfx/pixelArt';

const FX = ['heart', 'splash', 'petal', 'leaf', 'rain', 'sparkle', 'note', 'bubble', 'puff'];
const colors = (rows: string[]) => new Set(rows.join('').split('').filter((c) => c !== '.')).size;

describe('小動物場景貼圖', () => {
  it('貼圖 key 格式', () => {
    expect(critterTextureKey('ㄇㄠ')).toBe('v2_critter_mao_0');
    expect(critterTextureKey('ㄒㄩㄥ', 1)).toBe('v2_critter_xiong_1');
  });
  it('每個彩蛋都有場景貼圖，walker 兩幀、其餘至少一幀', () => {
    for (const d of CRITTER_DEFS) {
      const a = CRITTER_ART[d.key];
      expect(a, d.word).toBeTruthy();
      expect(a.frames.length, d.word).toBe(d.behavior === 'walker' ? 2 : 1);
      expect(SYLLABLES[d.key]).toBeTruthy();
    }
  });
  it('每幀矩形、≤24×16、只用調色盤字元、≥3 色、無純黑', () => {
    for (const d of CRITTER_DEFS) {
      const a = CRITTER_ART[d.key];
      for (const c of Object.values(a.pal)) expect(c.toLowerCase(), d.word).not.toBe('#000000');
      for (const rows of a.frames) {
        const px = parsePixels(rows, a.pal);
        expect(px.length, d.word).toBeLessThanOrEqual(16);
        expect(px[0].length, d.word).toBeLessThanOrEqual(24);
        expect(colors(rows), d.word).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it('九種特效小圖，≤12×12', () => {
    for (const fx of FX) {
      const a = FX_ART[fx];
      expect(a, fx).toBeTruthy();
      const px = parsePixels(a.rows, a.pal);
      expect(px.length).toBeLessThanOrEqual(12);
      expect(px[0].length).toBeLessThanOrEqual(12);
      expect(colors(a.rows), fx).toBeGreaterThanOrEqual(3);
      for (const c of Object.values(a.pal)) expect(c.toLowerCase()).not.toBe('#000000');
    }
  });
});
