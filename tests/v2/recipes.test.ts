import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import { CRITTERS, RECIPES, critterDef, isCritter, recipeUnlocked } from '../../src/v2/data/recipes';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { OBSTACLES } from '../../src/v2/data/obstacles';

describe('recipes', () => {
  it('每個配方的音節都在 SYLLABLES，鍵與 syllable 一致', () => {
    for (const [k, r] of Object.entries(RECIPES)) { expect(SYLLABLES[k]).toBeDefined(); expect(r.syllable).toBe(k); }
    expect(SYLLABLES['ㄈㄥ']).toEqual({ word: '風', file: 'feng' });
    expect(SYLLABLES['ㄏㄨㄛ']).toEqual({ word: '火', file: 'huo' });
  });
  it('每個障礙 need 都有配方', () => { for (const o of OBSTACLES) expect(RECIPES[o.need]).toBeDefined(); });
  it('recipeUnlocked：起始配方、依障礙解鎖、未知配方', () => {
    const s0 = newSaveV2();
    expect(recipeUnlocked(s0, 'ㄅㄨ')).toBe(true);
    expect(recipeUnlocked(s0, 'ㄈㄥ')).toBe(false);
    expect(recipeUnlocked(s0, 'ㄏㄨㄛ')).toBe(false);
    const s1 = { ...s0, solved: ['ob_rps'] };
    expect(recipeUnlocked(s1, 'ㄈㄥ')).toBe(true);
    expect(recipeUnlocked(s1, 'ㄏㄨㄛ')).toBe(false);
    expect(recipeUnlocked({ ...s0, solved: ['ob_leaves'] }, 'ㄏㄨㄛ')).toBe(true);
    expect(recipeUnlocked(s0, 'ㄅㄚ')).toBe(false);
  });
  it('主線 unlockedBy 依鏈，皆有 icon 與 hint', () => {
    const chain: [string, string | undefined][] = [['ㄅㄨ', undefined], ['ㄈㄥ', 'ob_rps'], ['ㄏㄨㄛ', 'ob_leaves'], ['ㄕㄨㄟ', 'ob_fence'], ['ㄐㄧㄢ', 'ob_seed'], ['ㄕ', 'ob_knot'], ['ㄊㄨ', 'ob_bridge']];
    for (const [k, u] of chain) { expect(RECIPES[k].unlockedBy).toBe(u); expect(RECIPES[k].icon).toBe(k); expect(RECIPES[k].hint).toBeTruthy(); }
    expect(OBSTACLES.map((o) => o.need)).toEqual(chain.map((c) => c[0]));
  });
  it('24 個彩蛋：critter、無 unlockedBy、有 hint', () => {
    expect(CRITTERS).toHaveLength(24);
    for (const k of CRITTERS) { expect(RECIPES[k].kind).toBe('critter'); expect(RECIPES[k].unlockedBy).toBeUndefined(); expect(RECIPES[k].hint).toBeTruthy(); expect(isCritter(k)).toBe(true); expect(SYLLABLES[k]).toBeDefined(); }
    expect(isCritter('ㄅㄨ')).toBe(false);
    expect(critterDef('ㄇㄠ')?.word).toBe('貓');
    expect(critterDef('ㄅㄨ')).toBeUndefined();
  });
});
