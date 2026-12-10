// 二代音節字典：只收「有效的音節」。拼出不在這張表裡的組合，戰鬥時會彈開。
// 第一區（農莊鎮）範圍：聲母 ㄅㄆㄇㄈ × 韻母 ㄚㄛㄧㄨ，共 15 個（ㄈㄧ 不存在）。
// 合成解謎另加：ㄈㄥ（風）、ㄏㄨㄛ（火）。
// word：例字（顯示與產生錄音用；真實字帶有聲調，本版不教聲調）。file：音檔檔名（不含副檔名）。
export interface SyllableDef { word: string; file: string }

export const SYLLABLES: Record<string, SyllableDef> = {
  'ㄅㄚ': { word: '爸', file: 'ba' }, 'ㄅㄛ': { word: '波', file: 'bo' }, 'ㄅㄧ': { word: '筆', file: 'bi' }, 'ㄅㄨ': { word: '布', file: 'bu' },
  'ㄆㄚ': { word: '帕', file: 'pa' }, 'ㄆㄛ': { word: '坡', file: 'po' }, 'ㄆㄧ': { word: '皮', file: 'pi' }, 'ㄆㄨ': { word: '撲', file: 'pu' },
  'ㄇㄚ': { word: '媽', file: 'ma' }, 'ㄇㄛ': { word: '摸', file: 'mo' }, 'ㄇㄧ': { word: '米', file: 'mi' }, 'ㄇㄨ': { word: '木', file: 'mu' },
  'ㄈㄚ': { word: '髮', file: 'fa' }, 'ㄈㄛ': { word: '佛', file: 'fo' }, 'ㄈㄨ': { word: '夫', file: 'fu' },
  'ㄈㄥ': { word: '風', file: 'feng' }, 'ㄏㄨㄛ': { word: '火', file: 'huo' },
};
