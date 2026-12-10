// 合成配方：鍵＝音節 key。unlockedBy＝該障礙通過後才解鎖；缺省＝起始配方。
import type { SaveV2 } from '../core/save';

export interface Recipe { syllable: string; icon: string; hint: string; unlockedBy?: string }

export const RECIPES: Record<string, Recipe> = {
  'ㄅㄨ': { syllable: 'ㄅㄨ', icon: 'cloth', hint: '能包住石頭的東西' },
  'ㄈㄥ': { syllable: 'ㄈㄥ', icon: 'wind', hint: '能把輕輕的東西吹走', unlockedBy: 'ob_rps' },
  'ㄏㄨㄛ': { syllable: 'ㄏㄨㄛ', icon: 'fire', hint: '能把乾乾的東西燒掉', unlockedBy: 'ob_leaves' },
};

export const recipeUnlocked = (save: SaveV2, syllable: string): boolean => {
  const r = RECIPES[syllable];
  if (!r) return false;
  return !r.unlockedBy || save.solved.includes(r.unlockedBy);
};
