// 二代 M2b：三張 18×14 主題小地圖（農莊小鎮／營地與溪邊／呼呼山坡）。
// 一張圖 = 288×224 px（T=16），剛好裝進 320×240 畫面。每格恰屬一個 region（矩形集合）；
// 擋路者站在牆缺口，缺口兩側是不可走的樹／岩／水／柵欄。地形字元對應 gfx/terrainArt 的貼圖。
import type { Region } from './regions';
import type { PuzzleSign } from './puzzles';

export const T = 16;
export interface Pt { x: number; y: number }
export type MapId = 'farm' | 'camp' | 'hill';
export const MAP_IDS: MapId[] = ['farm', 'camp', 'hill'];
export const isMapId = (x: unknown): x is MapId => typeof x === 'string' && (MAP_IDS as string[]).includes(x);

export const MAP_W = 18;
export const MAP_H = 14;

// ───────── 地形字元 ─────────
export const TILE_KEY: Record<string, string> = {
  '.': 'v2_grass_0', ',': 'v2_flower', '#': 'v2_tree', '=': 'v2_path', d: 'v2_dirt', w: 'v2_water', R: 'v2_roof', H: 'v2_wall', D: 'v2_door',
  F: 'v2_fence', f: 'v2_firepit', N: 'v2_tent', r: 'v2_rock', B: 'v2_bridge', '>': 'v2_exit_r', '<': 'v2_exit_l', k: 'v2_dry',
  L: 'v2_line', h: 'v2_hay', S: 'v2_sign', Y: 'v2_mill_top', y: 'v2_mill_base', m: 'v2_meadow', Z: 'v2_flowerbed',
};
/** 草地有 4 種變化格；依格子座標決定（純函式，同座標永遠同一種）。 */
export const grassVariant = (x: number, y: number): number => (x * 7 + y * 13 + (((x * 5 + y * 3) % 7 === 0) ? 2 : 0) + (((x + 2 * y) % 5 === 0) ? 1 : 0)) % 4;
/** 某格實際用的貼圖 key（草地換成變化格）。 */
export const tileKeyAt = (ch: string, x: number, y: number): string => (ch === '.' ? `v2_grass_${grassVariant(x, y)}` : TILE_KEY[ch]);
export const BLOCKED = new Set(['#', 'w', 'R', 'H', 'D', 'F', 'f', 'N', 'r', 'L', 'h', 'S', 'Y', 'y']);
export const walkableTile = (ch: string | undefined): boolean => ch !== undefined && !BLOCKED.has(ch);

export interface Door { x: number; y: number; to: MapId; arrive: Pt }
/** 站在地圖上的 NPC 格（探索時不可走；底下的地形本身可走）。 */
export interface NpcCell { id: 'doctor' | 'huhu'; x: number; y: number }
/** 結局後山坡上多出來的 NPC 站位（山頂花圃，花盆缺口 (9,6) 的後面）。 */
export const HILL_PARTY_NPCS: { id: 'granny' | 'grandpa' | 'doctor'; x: number; y: number }[] = [
  { id: 'granny', x: 7, y: 4 }, { id: 'grandpa', x: 11, y: 4 }, { id: 'doctor', x: 10, y: 5 },
];
export interface MapDef {
  id: MapId; name: string; w: number; h: number;
  tiles: string[];
  /** 出生／預設抵達點 */
  start: Pt;
  doors: Door[];
  npcs: NpcCell[];
  /** 石碑：點它開句子謎題（底下的地形不可走，從旁邊互動）。 */
  signs?: PuzzleSign[];
  regions: Region[];
  /** 這張圖永遠彩色的安全區 region id */
  safeRegion: string;
}

// 圖例：. 草 , 花 # 樹 = 小徑 d 菜畦 w 水 R/H/D 屋頂／牆／門 F 柵欄 f 熄滅的營火 N 帳篷 r 岩石 B 木板橋
//       > < 出口箭頭 k 乾裂地 L 曬衣繩 h 乾草堆 S 路牌 Y/y 風車 m 山坡草 Z 花圃
const FARM_TILES = [
  '##################',
  '#.,..,.,.#.,.,#,.#',
  '#RRR...,.#RRR.r.,#',
  '#HDH.....rHDH,#..#',
  '#.=..,...#.=..#..#',
  '#.=......#.=,.#,.#',
  '#,=....S.#.=..#S.#',
  '#================>',
  '#.,..,.,.#..,.#.,#',
  '#.,.....,rddddw,.#',
  '#dddd....#ddddwww#',
  '#dddd..,.#,dd,www#',
  '#dddd,...#.,..#ww#',
  '##################',
];
const CAMP_TILES = [
  '###############w##',
  '#,.,.#.,..,.,.,w,#',
  '#..,.#..LLL..,.w.#',
  '#.#..#,.FFF..h.w,#',
  '#...,#.,....===w=>',
  '#,...#FFFFFF=#=w.#',
  '#.S..#.N.,Nr=r=w.#',
  '<============S=B=#',
  '#..,.#.,f=.N.#,w.#',
  '#.,..#,..=,..##w,#',
  '####r#r##=#r###w.#',
  '###kkdddkkdddk#w.#',
  '###kkrkkkkkdkk#w.#',
  '###############w##',
];
const HILL_TILES = [
  '##################',
  '###mm,mZZZZZmm,m##',
  '###m,mmZZZZZmmYm##',
  '###,mmZZmmmZZmy,##',
  '###m,mZmmmmmZm,m##',
  '###mm,mmm=mmm,mm##',
  '###rr#FFF=FFF#rr##',
  '##rmm,mmm=mmm,mmr#',
  '##m,mmmmm====mm,m#',
  '##mSrmmm,mmm=m,mm#',
  '#<===========mrm,#',
  '##m,mmmmmmmrm,mmm#',
  '###mm,mmmmmm,mmm##',
  '##################',
];

export const MAPS: Record<MapId, MapDef> = {
  farm: {
    id: 'farm', name: '農莊小鎮', w: MAP_W, h: MAP_H, tiles: FARM_TILES, start: { x: 4, y: 7 },
    doors: [{ x: 17, y: 7, to: 'camp', arrive: { x: 1, y: 7 } }],
    npcs: [{ id: 'doctor', x: 3, y: 7 }],
    signs: [{ id: 'tablet', x: 7, y: 6 }],
    regions: [
      { id: 'farm_start', name: '農莊入口', rects: [[0, 0, 8, 13]] },
      { id: 'farm_mid', name: '菜園與民宅', rects: [[9, 0, 13, 13]] },
      { id: 'farm_east', name: '池塘與村口', rects: [[14, 0, 17, 13]] },
    ],
    safeRegion: 'farm_start',
  },
  camp: {
    id: 'camp', name: '營地與溪邊', w: MAP_W, h: MAP_H, tiles: CAMP_TILES, start: { x: 1, y: 7 },
    doors: [
      { x: 0, y: 7, to: 'farm', arrive: { x: 16, y: 7 } },
      { x: 17, y: 4, to: 'hill', arrive: { x: 2, y: 10 } },
    ],
    npcs: [],
    regions: [
      { id: 'camp_start', name: '營地入口', rects: [[0, 0, 4, 9], [0, 10, 2, 13]] },
      { id: 'camp_mid', name: '營火與帳篷', rects: [[5, 6, 11, 9], [12, 7, 12, 9]] },
      { id: 'camp_garden', name: '乾地菜園', rects: [[3, 10, 14, 13]] },
      { id: 'camp_pasture', name: '牧場', rects: [[5, 0, 14, 5], [12, 6, 12, 6], [13, 6, 14, 9]] },
      { id: 'camp_creek', name: '溪邊', rects: [[15, 0, 17, 13]] },
    ],
    safeRegion: 'camp_start',
  },
  hill: {
    id: 'hill', name: '呼呼山坡', w: MAP_W, h: MAP_H, tiles: HILL_TILES, start: { x: 2, y: 10 },
    doors: [{ x: 1, y: 10, to: 'camp', arrive: { x: 16, y: 4 } }],
    npcs: [{ id: 'huhu', x: 9, y: 4 }],
    regions: [
      { id: 'hill_start', name: '山腳草坡', rects: [[0, 0, 1, 13], [17, 0, 17, 13], [2, 7, 16, 13]] },
      { id: 'hill_top', name: '山頂花圃', rects: [[2, 0, 16, 6]] },
    ],
    safeRegion: 'hill_start',
  },
};

export const SAFE_REGIONS: string[] = MAP_IDS.map((id) => MAPS[id].safeRegion);

export const doorAt = (mapId: MapId, x: number, y: number): Door | undefined => MAPS[mapId].doors.find((d) => d.x === x && d.y === y);
