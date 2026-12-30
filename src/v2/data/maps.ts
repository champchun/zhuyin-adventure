// 二代 M2b：三張 18×14 主題小地圖（農莊小鎮／營地與溪邊／呼呼山坡）。
// TODO(M2b-TB)：tiles 與 regions 目前是空殼（全 '.'、無 region），由 Task B 填入。
import type { Region } from './regions';

export interface Pt { x: number; y: number }
export type MapId = 'farm' | 'camp' | 'hill';
export const MAP_IDS: MapId[] = ['farm', 'camp', 'hill'];
export const isMapId = (x: unknown): x is MapId => typeof x === 'string' && (MAP_IDS as string[]).includes(x);

export const MAP_W = 18;
export const MAP_H = 14;

export interface Door { x: number; y: number; to: MapId; arrive: Pt }
export interface MapDef {
  id: MapId; name: string; w: number; h: number;
  tiles: string[];
  /** 出生／預設抵達點 */
  start: Pt;
  doors: Door[];
  regions: Region[];
  /** 這張圖永遠彩色的安全區 region id */
  safeRegion: string;
}

const blank = (): string[] => Array.from({ length: MAP_H }, () => '.'.repeat(MAP_W));

export const MAPS: Record<MapId, MapDef> = {
  farm: {
    id: 'farm', name: '農莊小鎮', w: MAP_W, h: MAP_H, tiles: blank(), start: { x: 4, y: 7 },
    doors: [{ x: 17, y: 7, to: 'camp', arrive: { x: 1, y: 7 } }],
    regions: [], safeRegion: 'farm_start',
  },
  camp: {
    id: 'camp', name: '營地與溪邊', w: MAP_W, h: MAP_H, tiles: blank(), start: { x: 1, y: 7 },
    doors: [
      { x: 0, y: 7, to: 'farm', arrive: { x: 16, y: 7 } },
      { x: 17, y: 4, to: 'hill', arrive: { x: 2, y: 10 } },
    ],
    regions: [], safeRegion: 'camp_start',
  },
  hill: {
    id: 'hill', name: '呼呼山坡', w: MAP_W, h: MAP_H, tiles: blank(), start: { x: 2, y: 10 },
    doors: [{ x: 1, y: 10, to: 'camp', arrive: { x: 16, y: 4 } }],
    regions: [], safeRegion: 'hill_start',
  },
};

export const SAFE_REGIONS: string[] = MAP_IDS.map((id) => MAPS[id].safeRegion);

export const doorAt = (mapId: MapId, x: number, y: number): Door | undefined => MAPS[mapId].doors.find((d) => d.x === x && d.y === y);
