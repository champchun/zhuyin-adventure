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
    intro: '剛剛一陣大風，把我的布吹跑了！我只好一直出石頭，你過不去啦。',
    clue: '石頭最怕被包起來，能把石頭包住的是什麼呢？',
    done: '哇，你出布，我輸了！東邊小徑被大風吹來的落葉堆住了，去看看吧。',
    colors: ['farm_mid'],
  },
  {
    id: 'ob_leaves', kind: 'leaves', map: 'farm', x: 14, y: 7, need: 'ㄈㄥ', icon: 'ob_leaves',
    intro: '大風把落葉全吹到小徑上，堆成一座小山，路都堵住了！',
    clue: '落葉輕輕的，什麼東西能溫柔的把它們吹開呢？',
    done: '呼——落葉飛走了，路通了！前面就是營地，聽說營火也被大風吹熄了。',
    colors: ['farm_east'],
  },
  {
    id: 'ob_fence', kind: 'fence', map: 'camp', x: 5, y: 7, need: 'ㄏㄨㄛ', icon: 'ob_fence',
    intro: '大風把營火吹熄了，只剩木柵欄孤零零擋在這裡。營地冷冷清清的……',
    clue: '木柵欄乾乾的，什麼東西能把乾乾的木頭燒起來呢？',
    done: '轟！柵欄燒掉了，營地暖和了，南邊乾地上有顆被風吹來的種子，快去看看吧！',
    colors: ['camp_mid'],
  },
  {
    id: 'ob_seed', kind: 'seed', map: 'camp', x: 9, y: 10, need: 'ㄕㄨㄟ', icon: 'ob_seed',
    intro: '大風把我吹到這片乾乾的地上，我好渴，發不了芽了……',
    clue: '我好渴好渴，什麼東西能讓乾乾的種子喝個飽呢？',
    done: '咕嚕咕嚕，喝飽了，我要發芽囉！往山坡的路上，有隻小羊被繩子纏住了。',
    colors: ['camp_garden'],
  },
  {
    id: 'ob_knot', kind: 'knot', map: 'camp', x: 12, y: 6, need: 'ㄐㄧㄢ', icon: 'ob_knot',
    intro: '大風把曬衣繩吹成一團結，纏住了小羊，我們都動不了……',
    clue: '繩子打了好多結，什麼東西能喀嚓一下把它解開呢？',
    done: '喀嚓！繩子鬆開了，小羊自由啦，前面的小橋也被大風吹斷了。',
    colors: ['camp_pasture'],
  },
  {
    id: 'ob_bridge', kind: 'bridge', map: 'camp', x: 15, y: 7, need: 'ㄕ', icon: 'ob_bridge',
    intro: '大風把我吹斷了一塊，小溪那邊過不去了……',
    clue: '小溪裡缺一塊踏腳的東西，硬硬圓圓的，是什麼呢？',
    done: '有它墊著，我又能走了！山坡就在前面，風好像就是從那裡吹來的。',
    colors: ['camp_creek'],
  },
  {
    id: 'ob_pot', kind: 'pot', map: 'hill', x: 9, y: 6, need: 'ㄊㄨ', icon: 'ob_pot',
    intro: '大風把我的土吹得一點不剩，我空空的，什麼也種不了……',
    clue: '花盆裡空空的，什麼東西能讓小芽長出來呢？',
    done: '裝滿了，小芽冒出來了！後面那個圓圓的影子，好像有話想說呢。',
    colors: ['hill_top'],
  },
];
