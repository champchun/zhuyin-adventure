import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import { recipeEntries } from '../../src/v2/core/book';
import { CRITTER_DEFS } from '../../src/v2/data/critters';

describe('recipeEntries', () => {
  it('空存檔：ㄅㄨ known、其餘工具 hint、小動物 unknown；7＋24 筆', () => {
    const e = recipeEntries(newSaveV2());
    expect(e.filter((x) => x.kind === 'tool')).toHaveLength(7);
    expect(e.filter((x) => x.kind === 'critter')).toHaveLength(24);
    expect(e).toHaveLength(31);
    expect(e.find((x) => x.key === 'ㄅㄨ')!.state).toBe('known');
    expect(e.find((x) => x.key === 'ㄈㄥ')!.state).toBe('hint');
    expect(e.filter((x) => x.kind === 'critter').every((x) => x.state === 'unknown')).toBe(true);
  });
  it('solved 含 ob_rps：ㄈㄥ 變 known', () => {
    const s = { ...newSaveV2(), solved: ['ob_rps'] };
    const e = recipeEntries(s);
    expect(e.find((x) => x.key === 'ㄈㄥ')!.state).toBe('known');
    expect(e.find((x) => x.key === 'ㄏㄨㄛ')!.state).toBe('hint');
  });
  it('items 含 ㄇㄠ：貓 known，其他 unknown', () => {
    const e = recipeEntries({ ...newSaveV2(), items: ['ㄇㄠ'] });
    expect(e.find((x) => x.key === 'ㄇㄠ')!.state).toBe('known');
    expect(e.find((x) => x.key === 'ㄍㄡ')!.state).toBe('unknown');
  });
  it('順序：工具在前（RECIPES 順序），小動物依 CRITTER_DEFS', () => {
    const e = recipeEntries(newSaveV2());
    expect(e.slice(0, 7).map((x) => x.key)).toEqual(['ㄅㄨ', 'ㄈㄥ', 'ㄏㄨㄛ', 'ㄕㄨㄟ', 'ㄐㄧㄢ', 'ㄕ', 'ㄊㄨ']);
    expect(e.slice(7).map((x) => x.key)).toEqual(CRITTER_DEFS.map((c) => c.key));
  });
});
