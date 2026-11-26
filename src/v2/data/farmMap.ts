// 農莊鎮探索地圖：40×14 格，五個區由左到右各 8 格寬（村口／馬廄／菜園／晾衣場／農舍）。
// 區與區之間隔一道樹牆，牆的缺口在主路（y = 7）上，缺口放一扇柵欄門，前一區完成才開。
// 地形字元對應一代的貼圖（唯讀使用）。
export const T = 16;
export const ZONE_W = 8;
export const ZONES_N = 5;
export const MAP_W = ZONE_W * ZONES_N;
export const MAP_H = 14;
export const PATH_Y = 7;
export interface Pt { x: number; y: number }
export const START: Pt = { x: 1, y: PATH_Y };

export const TILE_KEY: Record<string, string> = {
  '.': 'v2_grass_0', ',': 'v2_flower', '#': 'v2_tree', '=': 'v2_path', d: 'v2_dirt', w: 'v2_water', R: 'v2_roof', H: 'v2_wall', D: 'v2_door',
};
/** 草地有 4 種變化格；依格子座標決定（純函式，同座標永遠同一種）。 */
export const grassVariant = (x: number, y: number): number => (x * 7 + y * 13 + (((x * 5 + y * 3) % 7 === 0) ? 2 : 0) + (((x + 2 * y) % 5 === 0) ? 1 : 0)) % 4;
/** 某格實際用的貼圖 key（草地換成變化格）。 */
export const tileKeyAt = (ch: string, x: number, y: number): string => (ch === '.' ? `v2_grass_${grassVariant(x, y)}` : TILE_KEY[ch]);
export const BLOCKED = new Set(['#', 'w', 'R', 'H', 'D']);
export const walkableTile = (ch: string | undefined): boolean => ch !== undefined && !BLOCKED.has(ch);

function buildTiles(): string[] {
  const g: string[][] = Array.from({ length: MAP_H }, () => Array<string>(MAP_W).fill('.'));
  const put = (x: number, y: number, ch: string) => { g[y][x] = ch; };
  const rect = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, ch);
  };
  // 外框與區間圍牆（樹）
  rect(0, 0, MAP_W - 1, 0, '#'); rect(0, MAP_H - 1, MAP_W - 1, MAP_H - 1, '#');
  rect(0, 0, 0, MAP_H - 1, '#'); rect(MAP_W - 1, 0, MAP_W - 1, MAP_H - 1, '#');
  for (let i = 1; i < ZONES_N; i++) rect(i * ZONE_W, 0, i * ZONE_W, MAP_H - 1, '#');
  // 主路：穿過各道圍牆的缺口
  rect(1, PATH_Y, MAP_W - 2, PATH_Y, '=');
  const many = (pts: number[][], ch: string) => pts.forEach(([x, y]) => put(x, y, ch));
  // 村口 x 0..7
  many([[3, 2], [6, 3], [2, 11], [5, 10]], '#'); many([[1, 4], [4, 5], [6, 9], [3, 9]], ',');
  // 馬廄 x 8..15：屋子（屋頂 + 牆 + 門）
  rect(10, 2, 13, 2, 'R'); rect(10, 3, 13, 3, 'H'); put(11, 3, 'D');
  many([[14, 10], [9, 11]], '#'); many([[12, 9], [9, 5]], ',');
  // 菜園 x 16..23：兩塊菜畦
  rect(18, 3, 22, 4, 'd'); rect(18, 10, 22, 11, 'd');
  many([[17, 2], [23, 12]], '#'); many([[20, 5], [19, 9]], ',');
  // 晾衣場 x 24..31
  many([[25, 2], [30, 2], [26, 11], [29, 11]], '#'); many([[27, 4], [28, 9]], ',');
  // 農舍 x 32..39：大房子 + 通到門口的小路
  rect(34, 1, 38, 2, 'R'); rect(34, 3, 38, 4, 'H'); put(36, 4, 'D'); rect(36, 5, 36, 6, '=');
  many([[33, 10], [38, 10]], ','); many([[33, 1], [33, 2]], '#');
  return g.map((r) => r.join(''));
}
export const FARM_TILES: string[] = buildTiles();

export interface FarmMon {
  /** 非頭目：等於 zone1.ts 裡那隻怪物的 id；頭目：'boss'（四個名字鎖都找回才算打倒） */
  id: string;
  zone: string;
  /** 怪物貼圖 key（src/v2/gfx/monsterArt2.ts） */
  art: string;
  x: number;
  y: number;
  ai: 'patrol' | 'chase';
  /** 巡邏路線（接在起點後面，來回走） */
  patrol?: Pt[];
  boss?: boolean;
}

export const FARM_MONS: FarmMon[] = [
  { id: 'horse1', zone: 'gate', art: 'v2_mon_horse', x: 5, y: 6, ai: 'patrol', patrol: [{ x: 5, y: 5 }] },
  { id: 'mom1', zone: 'stable', art: 'v2_mon_mom', x: 12, y: 6, ai: 'patrol', patrol: [{ x: 13, y: 6 }] },
  { id: 'horse2', zone: 'stable', art: 'v2_mon_horse', x: 10, y: 8, ai: 'patrol', patrol: [{ x: 11, y: 8 }] },
  { id: 'dad1', zone: 'garden', art: 'v2_mon_dad', x: 18, y: 6, ai: 'patrol', patrol: [{ x: 19, y: 6 }] },
  { id: 'eight1', zone: 'garden', art: 'v2_mon_eight', x: 21, y: 8, ai: 'patrol', patrol: [{ x: 20, y: 8 }] },
  { id: 'pull1', zone: 'garden', art: 'v2_mon_carrot', x: 22, y: 6, ai: 'chase' },
  { id: 'scarf1', zone: 'laundry', art: 'v2_mon_scarf', x: 26, y: 6, ai: 'patrol', patrol: [{ x: 27, y: 6 }] },
  { id: 'crawl1', zone: 'laundry', art: 'v2_mon_worm', x: 29, y: 8, ai: 'patrol', patrol: [{ x: 28, y: 8 }] },
  { id: 'hair1', zone: 'laundry', art: 'v2_mon_hair', x: 30, y: 6, ai: 'chase' },
  { id: 'boss', zone: 'house', art: 'v2_mon_boss', x: 35, y: 6, ai: 'patrol', patrol: [{ x: 35, y: 5 }], boss: true },
];
