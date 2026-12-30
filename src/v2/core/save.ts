import { isMapId } from '../data/maps';
import type { MapId } from '../data/maps';

// 二代存檔。二代只「讀」一代存檔（拿夥伴），絕不寫一代的 key。
export const V1_KEY = 'zhuyin-adventure-save-v1';
export const V2_KEY = 'zhuyin-adventure-save-v2';

export type PartnerId = 'bobo' | 'momo' | 'popo';
export const PARTNERS: PartnerId[] = ['bobo', 'momo', 'popo'];
const isPartner = (x: unknown): x is PartnerId => typeof x === 'string' && (PARTNERS as string[]).includes(x);

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }
export function defaultStorage(): StorageLike {
  return {
    getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 私密模式等：忽略 */ } },
  };
}

export interface SaveV2 {
  v: 2;
  partner: PartnerId | null;
  /** 持有物品（音節 key，不重複） */
  items: string[];
  /** 已通過的障礙 id */
  solved: string[];
  /** 看過的劇情旗標（introSeen、partySeen） */
  seen: string[];
  /** 目前所在地圖 */
  mapId: MapId;
  /** 彩蛋小動物（音節 key）第一次做出來時所在的地圖 */
  critterMaps: Record<string, MapId>;
}
export const newSaveV2 = (): SaveV2 => ({ v: 2, partner: null, items: [], solved: [], seen: [], mapId: 'farm', critterMaps: {} });

/** 只看一眼一代存檔，回傳孩子帶的夥伴（party[active].species）；沒有、壞掉、不認得一律 null。 */
export function peekV1Partner(st: StorageLike = defaultStorage()): PartnerId | null {
  const raw = st.getItem(V1_KEY);
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as { party?: { species?: unknown }[]; active?: number } | null;
    const party = d?.party;
    if (!Array.isArray(party) || !party.length) return null;
    const sp = (party[d?.active ?? 0] ?? party[0])?.species;
    return isPartner(sp) ? sp : null;
  } catch { return null; }
}

const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);

const critterMapsOf = (x: unknown): Record<string, MapId> => {
  const out: Record<string, MapId> = {};
  if (x && typeof x === 'object' && !Array.isArray(x)) for (const [k, v] of Object.entries(x)) if (isMapId(v)) out[k] = v;
  return out;
};

export function loadV2(st: StorageLike = defaultStorage()): SaveV2 {
  const raw = st.getItem(V2_KEY);
  if (!raw) return newSaveV2();
  try {
    const d = JSON.parse(raw) as Partial<Record<keyof SaveV2, unknown>> | null;
    if (!d || d.v !== 2) return newSaveV2();
    return { v: 2, partner: isPartner(d.partner) ? d.partner : null, items: strings(d.items), solved: strings(d.solved), seen: strings(d.seen), mapId: isMapId(d.mapId) ? d.mapId : 'farm', critterMaps: critterMapsOf(d.critterMaps) };
  } catch { return newSaveV2(); }
}
export const saveV2 = (s: SaveV2, st: StorageLike = defaultStorage()): void => st.setItem(V2_KEY, JSON.stringify(s));

export const hasSeen = (s: SaveV2, flag: string): boolean => s.seen.includes(flag);
export const markSeen = (s: SaveV2, flag: string): SaveV2 => (hasSeen(s, flag) ? s : { ...s, seen: [...s.seen, flag] });

export const setMap = (s: SaveV2, id: MapId): SaveV2 => (s.mapId === id ? s : { ...s, mapId: id });
export const critterMapOf = (s: SaveV2, key: string): MapId => s.critterMaps[key] ?? 'farm';
/** 只在第一次記錄；已經有的不改。 */
export const recordCritter = (s: SaveV2, key: string, mapId: MapId): SaveV2 => (key in s.critterMaps ? s : { ...s, critterMaps: { ...s.critterMaps, [key]: mapId } });
