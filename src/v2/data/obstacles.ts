// 里程碑 1 的三個擋路者（站在主路缺口，通過後消失）。
export type ObstacleKind = 'rps' | 'leaves' | 'fence';
export interface Obstacle {
  id: string; kind: ObstacleKind; x: number; y: number;
  /** 需要的物品（音節 key） */
  need: string; icon: string;
  intro: string; clue: string; done: string;
  /** 通過後恢復顏色的區索引 */
  colors: number[];
}

export const OBSTACLES: Obstacle[] = [
  {
    id: 'ob_rps', kind: 'rps', x: 8, y: 7, need: 'ㄅㄨ', icon: 'ob_rps',
    intro: '我出石頭！你想過去，就拿東西贏我！',
    clue: '石頭怕什麼？能把石頭包起來的東西呢？',
    done: '哇，你出布，我輸了！過吧！',
    colors: [0],
  },
  {
    id: 'ob_leaves', kind: 'leaves', x: 16, y: 7, need: 'ㄈㄥ', icon: 'ob_leaves',
    intro: '沙沙沙……好多落葉，把路都堆住了！',
    clue: '落葉輕輕的。什麼東西能把輕輕的落葉吹走呢？',
    done: '呼——風一吹，落葉都飛走了，路通了！',
    colors: [1],
  },
  {
    id: 'ob_fence', kind: 'fence', x: 24, y: 7, need: 'ㄏㄨㄛ', icon: 'ob_fence',
    intro: '這道木柵欄乾乾的，擋住了去路。',
    clue: '木頭乾乾的。什麼東西能把乾乾的木頭燒掉呢？',
    done: '轟！火把柵欄燒掉了，路通了！',
    colors: [2, 3, 4],
  },
];
