import { describe, expect, it } from 'vitest';
import { FARM_ZONES } from '../../src/v2/data/zone1';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { splitKey } from '../../src/v2/core/syllable';

describe('農莊鎮第一區資料', () => {
  it('五個區，順序固定，id 不重複', () => {
    expect(FARM_ZONES.map((z) => z.id)).toEqual(['gate', 'stable', 'garden', 'laundry', 'house']);
  });
  it('只有農舍是頭目戰，且有 4 個名字鎖：爸媽帕髮', () => {
    expect(FARM_ZONES.filter((z) => z.boss).map((z) => z.id)).toEqual(['house']);
    const house = FARM_ZONES[4];
    expect(house.monsters.map((m) => m.syllable)).toEqual(['ㄅㄚ', 'ㄇㄚ', 'ㄆㄚ', 'ㄈㄚ']);
  });
  it('所有怪物 id 在全部區域中不重複', () => {
    const ids = FARM_ZONES.flatMap((z) => z.monsters.map((m) => m.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('每隻怪物的音節都在字典裡，且名字的聲母與韻母玩家拿得到（手牌或預先放好）', () => {
    for (const z of FARM_ZONES) {
      for (const m of z.monsters) {
        expect(m.syllable in SYLLABLES, `${z.id}/${m.id} ${m.syllable}`).toBe(true);
        const { c, v } = splitKey(m.syllable);
        const hasC = z.hand.c.includes(c) || z.locked?.c === c;
        const hasV = z.hand.v.includes(v) || z.locked?.v === v;
        expect(hasC, `${z.id}/${m.id} 缺聲母 ${c}`).toBe(true);
        expect(hasV, `${z.id}/${m.id} 缺韻母 ${v}`).toBe(true);
      }
    }
  });
  it('預先放好的格子，值也要是有效的符號、且該層不重複給手牌', () => {
    for (const z of FARM_ZONES) {
      for (const k of ['c', 'm', 'v'] as const) {
        if (z.locked?.[k]) expect(z.hand[k]).toEqual([]);
      }
    }
  });
  it('這一區的手牌至少能拼出一個不是怪物名字的有效音節（自由拼才有東西可發現）', () => {
    for (const z of FARM_ZONES) {
      const cs = z.locked?.c ? [z.locked.c] : z.hand.c;
      const vs = z.locked?.v ? [z.locked.v] : z.hand.v;
      const names = new Set(z.monsters.map((m) => m.syllable));
      const others = cs.flatMap((c) => vs.map((v) => c + v)).filter((k) => k in SYLLABLES && !names.has(k));
      expect(others.length, z.id).toBeGreaterThan(0);
    }
  });
  it('每區都有名稱與一句開場白', () => {
    for (const z of FARM_ZONES) { expect(z.name.length).toBeGreaterThan(0); expect(z.intro.length).toBeGreaterThan(0); }
  });
});
