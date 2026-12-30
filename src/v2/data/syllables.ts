// 二代音節字典：只收「有效的音節」。拼出不在這張表裡的組合，戰鬥時會彈開。
// 第一區（農莊鎮）範圍：聲母 ㄅㄆㄇㄈ × 韻母 ㄚㄛㄧㄨ，共 15 個（ㄈㄧ 不存在）。
// 合成解謎另加：七位擋路者要的 ㄈㄥ（風）、ㄏㄨㄛ（火）、ㄕㄨㄟ（水）、ㄐㄧㄢ（剪）、ㄕ（石）、ㄊㄨ（土），
// 以及「注音鍊金術」彩蛋 24 個（見 data/critters）。
// word：例字（顯示與產生錄音用；真實字帶有聲調，本版不教聲調）。file：音檔檔名（不含副檔名）。
export interface SyllableDef { word: string; file: string }

export const SYLLABLES: Record<string, SyllableDef> = {
  'ㄅㄚ': { word: '爸', file: 'ba' }, 'ㄅㄛ': { word: '波', file: 'bo' }, 'ㄅㄧ': { word: '筆', file: 'bi' }, 'ㄅㄨ': { word: '布', file: 'bu' },
  'ㄆㄚ': { word: '帕', file: 'pa' }, 'ㄆㄛ': { word: '坡', file: 'po' }, 'ㄆㄧ': { word: '皮', file: 'pi' }, 'ㄆㄨ': { word: '撲', file: 'pu' },
  'ㄇㄚ': { word: '媽', file: 'ma' }, 'ㄇㄛ': { word: '摸', file: 'mo' }, 'ㄇㄧ': { word: '米', file: 'mi' }, 'ㄇㄨ': { word: '木', file: 'mu' },
  'ㄈㄚ': { word: '髮', file: 'fa' }, 'ㄈㄛ': { word: '佛', file: 'fo' }, 'ㄈㄨ': { word: '夫', file: 'fu' },
  'ㄈㄥ': { word: '風', file: 'feng' }, 'ㄏㄨㄛ': { word: '火', file: 'huo' },
  'ㄕㄨㄟ': { word: '水', file: 'shui' }, 'ㄐㄧㄢ': { word: '剪', file: 'jian' }, 'ㄕ': { word: '石', file: 'shi' }, 'ㄊㄨ': { word: '土', file: 'tu' },
  'ㄇㄠ': { word: '貓', file: 'mao' },
  'ㄍㄡ': { word: '狗', file: 'gou' },
  'ㄩ': { word: '魚', file: 'yu' },
  'ㄋㄧㄠ': { word: '鳥', file: 'niao' },
  'ㄐㄧ': { word: '雞', file: 'ji' },
  'ㄧㄚ': { word: '鴨', file: 'ya' },
  'ㄓㄨ': { word: '豬', file: 'zhu' },
  'ㄧㄤ': { word: '羊', file: 'yang' },
  'ㄒㄩㄥ': { word: '熊', file: 'xiong' },
  'ㄨㄚ': { word: '蛙', file: 'wa' },
  'ㄔㄜ': { word: '車', file: 'che' },
  'ㄏㄨㄚ': { word: '花', file: 'hua' },
  'ㄕㄨ': { word: '樹', file: 'shu' },
  'ㄘㄠ': { word: '草', file: 'cao' },
  'ㄩㄣ': { word: '雲', file: 'yun' },
  'ㄒㄧㄥ': { word: '星', file: 'xing' },
  'ㄩㄝ': { word: '月', file: 'yue' },
  'ㄔㄨㄢ': { word: '船', file: 'chuan' },
  'ㄑㄧㄡ': { word: '球', file: 'qiu' },
  'ㄓㄨㄥ': { word: '鐘', file: 'zhong' },
  'ㄙㄢ': { word: '傘', file: 'san' },
  'ㄉㄢ': { word: '蛋', file: 'dan' },
  'ㄍㄨㄚ': { word: '瓜', file: 'gua' },
  'ㄊㄤ': { word: '糖', file: 'tang' },
};
