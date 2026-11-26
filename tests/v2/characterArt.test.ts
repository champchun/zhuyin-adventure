import { describe, expect, it } from 'vitest';
import { PARTNER_ART, PLAYER_FRAMES, PLAYER_PAL, fitRows } from '../../src/v2/gfx/characterArt';
import { parsePixels } from '../../src/v2/gfx/pixelArt';

describe('角色像素圖', () => {
  it('玩家 6 張都是 16×24，且字元都在調色盤內', () => {
    expect(Object.keys(PLAYER_FRAMES).sort()).toEqual(['down_0', 'down_1', 'side_0', 'side_1', 'up_0', 'up_1']);
    for (const rows of Object.values(PLAYER_FRAMES)) {
      expect(rows.length).toBe(24);
      const px = parsePixels(rows, PLAYER_PAL);
      expect(px[0].length).toBe(16);
    }
  });
  it('夥伴整理後是 16×16，且字元都在調色盤內', () => {
    expect(Object.keys(PARTNER_ART).sort()).toEqual(['bobo', 'momo', 'popo']);
    for (const a of Object.values(PARTNER_ART)) {
      const rows = fitRows(a.rows, 16);
      expect(rows.length).toBe(16);
      expect(parsePixels(rows, a.pal)[0].length).toBe(16);
    }
  });
  it('不用純黑', () => {
    const all = [PLAYER_PAL, ...Object.values(PARTNER_ART).map((a) => a.pal)];
    for (const p of all) for (const c of Object.values(p)) expect(c.toLowerCase()).not.toBe('#000000');
  });
});
