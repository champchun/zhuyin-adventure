import { describe, expect, it } from 'vitest';
import { OB_ART, obTextureKey } from '../../src/v2/gfx/obstacleArt';
import { parsePixels } from '../../src/v2/gfx/pixelArt';
import { OBSTACLES } from '../../src/v2/data/obstacles';

describe('擋路者像素圖', () => {
  it('每個擋路者都有貼圖，key 以 v2_ 開頭', () => {
    for (const o of OBSTACLES) {
      expect(OB_ART[o.kind], o.id).toBeTruthy();
      expect(obTextureKey(o.kind)).toMatch(/^v2_ob_/);
    }
    expect(obTextureKey('rps')).toBe('v2_ob_rps');
    expect(obTextureKey('leaves')).toBe('v2_ob_leaves');
    expect(obTextureKey('fence')).toBe('v2_ob_fence');
  });
  it('尺寸：猜拳小孩 16×24，落葉堆與柵欄 16×16；字元都在調色盤內', () => {
    const want = { rps: 24, leaves: 16, fence: 16 } as const;
    for (const [kind, h] of Object.entries(want)) {
      const a = OB_ART[kind as keyof typeof want];
      expect(a.rows.length, kind).toBe(h);
      expect(parsePixels(a.rows, a.pal)[0].length, kind).toBe(16);
    }
  });
  it('七個 kind 齊全，新四個 16×16，且至少 3 種顏色', () => {
    expect(Object.keys(OB_ART).sort()).toEqual(['bridge', 'fence', 'knot', 'leaves', 'pot', 'rps', 'seed']);
    for (const kind of ['seed', 'knot', 'bridge', 'pot'] as const) {
      const a = OB_ART[kind];
      expect(a.rows.length, kind).toBe(16);
      expect(parsePixels(a.rows, a.pal)[0].length, kind).toBe(16);
    }
    for (const [kind, a] of Object.entries(OB_ART)) {
      expect(new Set(a.rows.join('').split('').filter((c) => c !== '.')).size, kind).toBeGreaterThanOrEqual(3);
    }
  });
  it('四個新擋路者彼此不同、也不是舊圖的複製', () => {
    const keys = Object.keys(OB_ART) as (keyof typeof OB_ART)[];
    const seen = new Set(keys.map((k) => OB_ART[k].rows.join('|')));
    expect(seen.size).toBe(keys.length);
  });
  it('不用純黑，且不是空白圖', () => {
    for (const a of Object.values(OB_ART)) {
      for (const c of Object.values(a.pal)) expect(c.toLowerCase()).not.toBe('#000000');
      expect(a.rows.some((r) => /[^.]/.test(r))).toBe(true);
    }
  });
});
