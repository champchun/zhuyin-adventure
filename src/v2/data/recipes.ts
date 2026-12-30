// 合成配方：鍵＝音節 key。unlockedBy＝該障礙通過後才解鎖；缺省＝起始配方。
// kind：tool＝解擋路者的物品（缺省）；critter＝「注音鍊金術」小動物彩蛋（不能解鎖擋路者）。
import type { SaveV2 } from '../core/save';
import { CRITTER_DEFS } from './critters';
import type { CritterDef } from './critters';

export interface Recipe { syllable: string; icon: string; hint: string; unlockedBy?: string; kind?: 'tool' | 'critter' }

export const RECIPES: Record<string, Recipe> = {
  'ㄅㄨ': { syllable: 'ㄅㄨ', icon: 'ㄅㄨ', hint: '能包住石頭的東西' },
  'ㄈㄥ': { syllable: 'ㄈㄥ', icon: 'ㄈㄥ', hint: '能把輕輕的東西吹走', unlockedBy: 'ob_rps' },
  'ㄏㄨㄛ': { syllable: 'ㄏㄨㄛ', icon: 'ㄏㄨㄛ', hint: '能把乾乾的東西燒掉', unlockedBy: 'ob_leaves' },
  'ㄕㄨㄟ': { syllable: 'ㄕㄨㄟ', icon: 'ㄕㄨㄟ', hint: '能讓乾乾的種子喝飽的東西', unlockedBy: 'ob_fence' },
  'ㄐㄧㄢ': { syllable: 'ㄐㄧㄢ', icon: 'ㄐㄧㄢ', hint: '能把打結的繩子剪開的東西', unlockedBy: 'ob_seed' },
  'ㄕ': { syllable: 'ㄕ', icon: 'ㄕ', hint: '硬硬的，能墊在小溪上當踏腳的東西', unlockedBy: 'ob_knot' },
  'ㄊㄨ': { syllable: 'ㄊㄨ', icon: 'ㄊㄨ', hint: '能讓花盆裡長出小芽的東西', unlockedBy: 'ob_bridge' },
  // 彩蛋：由 CRITTER_DEFS 產生
};
for (const c of CRITTER_DEFS) RECIPES[c.key] = { syllable: c.key, icon: c.key, hint: c.hint, kind: 'critter' };

/** 24 個彩蛋的音節 key。 */
export const CRITTERS: string[] = CRITTER_DEFS.map((c) => c.key);
export const critterDef = (key: string): CritterDef | undefined => CRITTER_DEFS.find((c) => c.key === key);
export const isCritter = (key: string): boolean => CRITTERS.includes(key);

export const recipeUnlocked = (save: SaveV2, syllable: string): boolean => {
  const r = RECIPES[syllable];
  if (!r) return false;
  return !r.unlockedBy || save.solved.includes(r.unlockedBy);
};
