import { describe, expect, it } from 'vitest';
import { parsePixels } from '../../src/v2/gfx/pixelArt';
import { grassVariant, MAP_H, MAP_W } from '../../src/v2/data/farmMap';

describe('parsePixels', () => {
  const pal = { a: '#ff0000', b: '#00ff00' };
  it('依調色盤解析，. 是透明', () => {
    expect(parsePixels(['a.b', 'b.a'], pal)).toEqual([['#ff0000', null, '#00ff00'], ['#00ff00', null, '#ff0000']]);
  });
  it('未知字元 throw', () => {
    expect(() => parsePixels(['axb'], pal)).toThrow();
  });
  it('列長不一致 throw', () => {
    expect(() => parsePixels(['ab', 'a'], pal)).toThrow();
  });
});

describe('grassVariant', () => {
  it('回傳 0..3 的整數且同座標穩定', () => {
    const seen = new Set<number>();
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const v = grassVariant(x, y);
      expect(Number.isInteger(v) && v >= 0 && v <= 3).toBe(true);
      expect(grassVariant(x, y)).toBe(v);
      seen.add(v);
    }
    expect(seen.size).toBe(4);
  });
  it('相鄰格盡量不同', () => {
    let same = 0, n = 0;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W - 1; x++) { n++; if (grassVariant(x, y) === grassVariant(x + 1, y)) same++; }
    expect(same / n).toBeLessThan(0.3);
  });
});
