import { describe, expect, it } from 'vitest';
import { FARM_MONS } from '../../src/v2/data/farmMap';
import { MONSTER_ART, fitMonster, monsterSize } from '../../src/v2/gfx/monsterArt2';
import { parsePixels } from '../../src/v2/gfx/pixelArt';

const mask = (rows: string[]) => rows.map((r) => r.replace(/[^.]/g, '#')).join('/');

describe('怪物像素圖', () => {
  it('有 9 種，FARM_MONS 的 art 都找得到', () => {
    expect(Object.keys(MONSTER_ART).length).toBe(9);
    for (const m of FARM_MONS) expect(MONSTER_ART[m.art], m.id).toBeTruthy();
  });
  it('尺寸正確（一般 16×16、頭目 24×24），字元都在調色盤內，各列原本就等寬', () => {
    for (const [key, a] of Object.entries(MONSTER_ART)) {
      const s = monsterSize(key);
      for (const r of a.rows) expect(r.length, key).toBe(s);
      const rows = fitMonster(a.rows, s, s);
      expect(rows.length).toBe(s);
      expect(parsePixels(rows, a.pal)[0].length).toBe(s);
    }
  });
  it('不用純黑', () => {
    for (const a of Object.values(MONSTER_ART)) for (const c of Object.values(a.pal)) expect(c.toLowerCase()).not.toBe('#000000');
  });
  it('剪影（不透明範圍）每隻都不一樣', () => {
    const masks = Object.entries(MONSTER_ART).map(([k, a]) => mask(fitMonster(a.rows, monsterSize(k), monsterSize(k))));
    expect(new Set(masks).size).toBe(masks.length);
  });
});
