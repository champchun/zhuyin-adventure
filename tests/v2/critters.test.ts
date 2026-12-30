import { describe, expect, it } from 'vitest';
import { CRITTER_DEFS } from '../../src/v2/data/critters';
import { RECIPES } from '../../src/v2/data/recipes';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { craft, slotParts, place, emptySlots } from '../../src/v2/core/craft';
import { splitKey } from '../../src/v2/core/syllable';
import { newSaveV2 } from '../../src/v2/core/save';

const MAIN = ['ㄅㄨ', 'ㄈㄥ', 'ㄏㄨㄛ', 'ㄕㄨㄟ', 'ㄐㄧㄢ', 'ㄕ', 'ㄊㄨ'];
const count = (b: string) => CRITTER_DEFS.filter((c) => c.behavior === b).length;

describe('彩蛋資料', () => {
  it('24 個、key 不重複、不與主線 7 個相撞', () => {
    expect(CRITTER_DEFS).toHaveLength(24);
    const keys = CRITTER_DEFS.map((c) => c.key);
    expect(new Set(keys).size).toBe(24);
    for (const k of keys) expect(MAIN).not.toContain(k);
  });
  it('每個 key 都在 SYLLABLES 與 RECIPES，word 一致', () => {
    for (const c of CRITTER_DEFS) {
      expect(SYLLABLES[c.key]?.word).toBe(c.word);
      expect(RECIPES[c.key]?.kind).toBe('critter');
      expect(c.say).toBeTruthy(); expect(c.hint).toBeTruthy();
    }
  });
  it('全部 SYLLABLES 的 file 不重複', () => {
    const files = Object.values(SYLLABLES).map((d) => d.file);
    expect(new Set(files).size).toBe(files.length);
  });
  it('行為分布 walker 10、prop 10、floater 4，詞彙合法', () => {
    expect([count('walker'), count('prop'), count('floater')]).toEqual([10, 10, 4]);
    const fx = ['heart', 'splash', 'petal', 'leaf', 'rain', 'sparkle', 'note', 'bubble', 'puff'];
    for (const c of CRITTER_DEFS) { expect(['walker', 'prop', 'floater']).toContain(c.behavior); expect(fx).toContain(c.fx); }
  });
  it('全新存檔 craft 每個彩蛋都 made（含單符號 ㄩ、兩符號 ㄐㄧ、三符號 ㄒㄩㄥ）', () => {
    for (const c of CRITTER_DEFS) {
      const r = craft(newSaveV2(), splitKey(c.key));
      expect(r.kind, c.key).toBe('made');
    }
    let s = place(emptySlots(), 'm', 'ㄩ');
    expect(craft(newSaveV2(), slotParts(s)!).kind).toBe('made');
    s = place(place(place(emptySlots(), 'c', 'ㄒ'), 'm', 'ㄩ'), 'v', 'ㄥ');
    const r = craft(newSaveV2(), slotParts(s)!);
    expect(r.kind === 'made' && r.word).toBe('熊');
  });
});
