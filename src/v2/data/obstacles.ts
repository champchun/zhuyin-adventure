// 七位擋路者（忘記自己需要什麼的小角色／物件，不是壞人）。通過後消失，所在區域恢復彩色。
import type { MapId } from './maps';
export type ObstacleKind = 'rps' | 'leaves' | 'fence' | 'seed' | 'knot' | 'bridge' | 'pot';
export interface Obstacle {
  id: string; kind: ObstacleKind; map: MapId; x: number; y: number;
  /** 需要的物品（音節 key） */
  need: string; icon: string;
  intro: string; clue: string; done: string;
  /** 通過後恢復顏色的 region id（全域唯一，定義在 data/maps 各圖的 regions） */
  colors: string[];
}

export const OBSTACLES: Obstacle[] = [
  {
    id: 'ob_rps', kind: 'rps', map: 'farm', x: 9, y: 7, need: 'ㄅㄨ', icon: 'ob_rps',
    intro: '我出石頭！你想過去，就拿東西贏我！',
    clue: '石頭怕什麼？能把石頭包起來的東西呢？',
    done: '哇，你出布，我輸了！過吧！',
    colors: ['farm_mid'],
  },
  {
    id: 'ob_leaves', kind: 'leaves', map: 'farm', x: 14, y: 7, need: 'ㄈㄥ', icon: 'ob_leaves',
    intro: '沙沙沙……好多落葉，把小徑都堆住了！',
    clue: '落葉輕輕的。什麼東西能把輕輕的落葉吹走呢？',
    done: '呼——風一吹，落葉都飛走了，小徑通了！',
    colors: ['farm_east'],
  },
  {
    id: 'ob_fence', kind: 'fence', map: 'camp', x: 5, y: 7, need: 'ㄏㄨㄛ', icon: 'ob_fence',
    intro: '這道木柵欄乾乾的，我忘了自己該讓開……',
    clue: '木頭乾乾的。什麼東西能把乾乾的木頭燒掉呢？',
    done: '轟！火把柵欄燒掉了，營地通了！',
    colors: ['camp_mid'],
  },
  {
    id: 'ob_seed', kind: 'seed', map: 'camp', x: 9, y: 10, need: 'ㄕㄨㄟ', icon: 'ob_seed',
    intro: '我是一顆乾枯的種子，我忘了怎麼發芽了……',
    clue: '我好渴好渴。什麼東西能讓乾乾的種子喝飽呢？',
    done: '咕嚕咕嚕，喝飽水了！我要發芽囉！',
    colors: ['camp_garden'],
  },
  {
    id: 'ob_knot', kind: 'knot', map: 'camp', x: 12, y: 6, need: 'ㄐㄧㄢ', icon: 'ob_knot',
    intro: '我是纏成一團的繩結，我把牧場的路纏住了，解不開……',
    clue: '繩子打了好多結。什麼東西能把繩子喀嚓剪開呢？',
    done: '喀嚓！我鬆開了，牧場的路通了！',
    colors: ['camp_pasture'],
  },
  {
    id: 'ob_bridge', kind: 'bridge', map: 'camp', x: 15, y: 7, need: 'ㄕ', icon: 'ob_bridge',
    intro: '我是斷掉的木橋，小溪那邊過不去了……',
    clue: '小溪裡缺一塊踏腳的東西。硬硬的、圓圓的，是什麼呢？',
    done: '有石頭墊著，我又能走了！小溪通了！',
    colors: ['camp_creek'],
  },
  {
    id: 'ob_pot', kind: 'pot', map: 'hill', x: 9, y: 6, need: 'ㄊㄨ', icon: 'ob_pot',
    intro: '我是空蕩蕩的花盆，我忘了裡面該放什麼……',
    clue: '花盆裡空空的。什麼東西能讓小芽長出來呢？',
    done: '裝滿了土！小花要開了，大家來派對吧！',
    colors: ['hill_top'],
  },
];
