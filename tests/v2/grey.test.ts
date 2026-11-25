import { describe, expect, it } from 'vitest';
import { greyInPlace } from '../../src/v2/gfx/grey';

describe('greyInPlace', () => {
  it('把彩色像素變成灰色（R=G=B），alpha 不變', () => {
    const d = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128, 10, 20, 30, 0]);
    greyInPlace(d);
    for (const i of [0, 4, 8]) {
      expect(d[i]).toBe(d[i + 1]);
      expect(d[i + 1]).toBe(d[i + 2]);
    }
    expect([d[3], d[7], d[11]]).toEqual([255, 128, 0]);
    expect(d[0]).toBe(76); // 0.299 × 255
    expect(d[4]).toBe(150); // 0.587 × 255
  });
  it('原本就是灰色的不變', () => {
    const d = new Uint8ClampedArray([100, 100, 100, 255]);
    greyInPlace(d);
    expect(Array.from(d)).toEqual([100, 100, 100, 255]);
  });
  it('darken 會把亮度乘上去（怪物剪影用）', () => {
    const d = new Uint8ClampedArray([200, 200, 200, 255]);
    greyInPlace(d, 0.5);
    expect(Array.from(d)).toEqual([100, 100, 100, 255]);
  });
});
