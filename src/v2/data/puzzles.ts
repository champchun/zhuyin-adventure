// 二代 M2c：場景內拖曳注音方塊的「句子謎題」。三種動作：刪音（delete）、組音（compose）、拆音重組／借字（borrow）。
// 資料驅動：每個謎題一筆定義；純邏輯在 core/puzzle，畫面在 ui/puzzleUi。
export type PuzzleId = 'tablet' | 'rps' | 'fire';

export interface DeleteTok { id: string; text: string; removable?: boolean }
export interface DeletePuzzle {
  kind: 'delete'; id: PuzzleId; title: string; hint: string;
  tokens: DeleteTok[];
  /** 通過後記下的劇情旗標（save.seen） */
  seenFlag: string;
  done: string;
}
export interface ComposePuzzle {
  kind: 'compose'; id: PuzzleId; title: string; hint: string;
  /** 通過後解開的擋路者 */
  obstacle: string;
  before: string; subject: string; after: string;
  slots: number;
  target: string;
  /** 散落在場景裡的注音積木（含干擾與彩蛋用的符號） */
  tray: string[];
  done: string;
}
export interface BorrowGroup { id: string; label: string; start: (string | null)[]; goal: (string | null)[]; iconBefore: string; iconAfter: string }
export interface BorrowPuzzle {
  kind: 'borrow'; id: PuzzleId; title: string; hint: string;
  obstacle: string;
  groups: BorrowGroup[];
  /** 只有這些符號可以被拖走（其他的要留在原位） */
  movable: string[];
  done: string;
}
export type PuzzleDef = DeletePuzzle | ComposePuzzle | BorrowPuzzle;

export const PUZZLES: Record<PuzzleId, PuzzleDef> = {
  tablet: {
    kind: 'delete', id: 'tablet', title: '村口石碑', seenFlag: 'tabletDone',
    hint: '亮亮的注音是多出來的！把它拖出去，或連點兩下。',
    tokens: [
      { id: 't1', text: '這裡' },
      { id: 't2', text: 'ㄇ', removable: true },
      { id: 't3', text: 'ㄟ', removable: true },
      { id: 't4', text: '有' },
      { id: 't5', text: '顏色' },
    ],
    done: '句子縮起來了：「這裡有顏色」！小鎮的顏色在波紋裡閃了一下。',
  },
  rps: {
    kind: 'compose', id: 'rps', title: '猜拳小孩', obstacle: 'ob_rps',
    hint: '石頭最怕被包起來，能把石頭包住的是什麼呢？把注音拖進空格，拼出答案！',
    before: '我出', subject: '✊ 石頭', after: '，你出',
    slots: 2, target: 'ㄅㄨ',
    tray: ['ㄅ', 'ㄇ', 'ㄈ', 'ㄨ', 'ㄠ', 'ㄍ', 'ㄡ', 'ㄩ', 'ㄔ', 'ㄜ'],
    done: '你出布！巨大的手掌把石頭包住了，小孩把落葉堆踢開，東邊的路通了。',
  },
  fire: {
    kind: 'borrow', id: 'fire', title: '營火與水窪', obstacle: 'ob_fence',
    hint: '水窪裡的 ㄨ 好像可以借給柴火！把它拖進火的空格裡。',
    groups: [
      { id: 'water', label: '水窪', start: ['ㄕ', 'ㄨ', 'ㄟ'], goal: ['ㄕ', null, 'ㄟ'], iconBefore: '🌊', iconAfter: '💧' },
      { id: 'fire', label: '柴火', start: ['ㄏ', null, 'ㄛ'], goal: ['ㄏ', 'ㄨ', 'ㄛ'], iconBefore: '🪵', iconAfter: '🔥' },
    ],
    movable: ['ㄨ'],
    done: '水窪縮成一顆跳動的小水滴，柴火燒成熊熊營火，木柵欄也燒開了！',
  },
};

/** 擋路者 → 用哪個謎題取代「使用物品」（沒列的擋路者仍用合成台＋物品）。 */
export const PUZZLE_OF_OBSTACLE: Record<string, PuzzleId> = { ob_rps: 'rps', ob_fence: 'fire' };
/** 地圖上的石碑：點它開謎題。 */
export interface PuzzleSign { id: PuzzleId; x: number; y: number }
