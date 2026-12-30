// 配方表／圖鑑的純資料：每個配方現在是「已知／提示／未知」哪一種。
import type { SaveV2 } from './save';
import { hasItem } from './inventory';
import { RECIPES, recipeUnlocked } from '../data/recipes';
import { CRITTER_DEFS } from '../data/critters';

export interface RecipeEntry { key: string; kind: 'tool' | 'critter'; state: 'known' | 'hint' | 'unknown' }

export function recipeEntries(save: SaveV2): RecipeEntry[] {
  const tools = Object.values(RECIPES).filter((r) => r.kind !== 'critter').map((r): RecipeEntry => ({
    key: r.syllable, kind: 'tool', state: recipeUnlocked(save, r.syllable) ? 'known' : 'hint',
  }));
  const critters = CRITTER_DEFS.map((c): RecipeEntry => ({ key: c.key, kind: 'critter', state: hasItem(save, c.key) ? 'known' : 'unknown' }));
  return [...tools, ...critters];
}
