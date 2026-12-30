// 小動物彩蛋的純邏輯（不依賴 Phaser）：持有、派對條件、隨機漫步、固定格。
import { CRITTERS } from '../data/recipes';
import { MAPS, MAP_IDS, walkableTile } from '../data/maps';
import type { MapDef, MapId, Pt } from '../data/maps';
import { OBSTACLES } from '../data/obstacles';
import { regionIdAt } from '../data/regions';
import { critterMapOf, hasSeen } from './save';
import type { SaveV2 } from './save';

/** 持有的小動物 key（依 CRITTERS 順序）；給 mapId 時只回掉在該圖的。 */
export const ownedCritters = (save: SaveV2, mapId?: MapId): string[] =>
  CRITTERS.filter((k) => save.items.includes(k) && (mapId === undefined || critterMapOf(save, k) === mapId));

/** 派對替身（沒拼出任何彩蛋時由小鎮動物代替）：羊、雞、狗、貓。 */
export const PARTY_STANDINS = ['ㄧㄤ', 'ㄐㄧ', 'ㄍㄡ', 'ㄇㄠ'];
/** 派對時要上場的小動物 key：有彩蛋＝全部彩蛋；沒有＝替身。 */
export const partyCritters = (save: SaveV2): string[] => {
  const own = ownedCritters(save);
  return own.length ? own : [...PARTY_STANDINS];
};
/** 七位擋路者都通過了。 */
export const isPartyReady = (save: SaveV2): boolean => OBSTACLES.every((o) => save.solved.includes(o.id));
export const needsParty = (save: SaveV2): boolean => isPartyReady(save) && !hasSeen(save, 'partySeen');

/** 某張圖上該有的小動物：掉在該圖的；辦過派對後，山坡上還留著派對的賓客（全部彩蛋，沒有就是替身）。 */
export const critterKeysOn = (save: SaveV2, mapId: MapId): string[] => {
  const own = ownedCritters(save, mapId);
  if (mapId !== 'hill' || !hasSeen(save, 'partySeen')) return own;
  const guests = partyCritters(save);
  return CRITTERS.filter((k) => own.includes(k) || guests.includes(k));
};

/** 魚這類 walker 原地小跳，不漫步。 */
export const STATIONARY = ['ㄩ'];

/** 小動物出現的格子（農莊安全區，不在主幹道上）。 */
export const SPAWN: Pt = { x: 6, y: 9 };

/** 某張圖上小動物（漫步者）出生／聚集的中心格：農莊固定 SPAWN，其他圖取安全區候選格的中間一格。 */
export function spawnOf(mapId: MapId): Pt {
  if (mapId === 'farm') return SPAWN;
  const c = plazaCandidates(mapId);
  return c[Math.floor(c.length / 2)] ?? MAPS[mapId].start;
}

/** 純隨機步：rand() 只呼叫一次。<0.2 原地；其餘依序平分上下左右。不可走就原地不動。 */
export function wanderStep(pos: Pt, rand: () => number, walkable: (x: number, y: number) => boolean): Pt {
  const r = rand();
  if (r < 0.2) return pos;
  const i = Math.min(3, Math.floor(((r - 0.2) / 0.8) * 4));
  const [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]][i];
  const n = { x: pos.x + dx, y: pos.y + dy };
  return walkable(n.x, n.y) ? n : pos;
}

/** 永遠不能放東西的格子：出生點所在的橫列（主幹道）、各門與抵達點、NPC 格、擋路者的接近格。 */
function forbidden(map: MapDef, x: number, y: number): boolean {
  if (y === map.start.y) return true;
  for (const d of map.doors) if (d.x === x && d.y === y) return true;
  for (const id of MAP_IDS) for (const d of MAPS[id].doors) if (d.to === map.id && d.arrive.x === x && d.arrive.y === y) return true;
  for (const n of map.npcs) if (n.x === x && n.y === y) return true;
  for (const o of OBSTACLES) if (o.map === map.id && Math.abs(o.x - x) + Math.abs(o.y - y) <= 1) return true;
  return false;
}

/** 某張圖的安全區（永遠彩色）上，可以放小動物／小物的格子（可走、不在禁用格；依掃描順序）。 */
export function plazaCandidates(mapId: MapId = 'farm'): Pt[] {
  const map = MAPS[mapId];
  const out: Pt[] = [];
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    if (regionIdAt(mapId, x, y) !== map.safeRegion || !walkableTile(map.tiles[y][x]) || forbidden(map, x, y)) continue;
    out.push({ x, y });
  }
  return out;
}

const SLOT_CACHE = new Map<MapId, Pt[]>();
const slotsOf = (mapId: MapId): Pt[] => {
  let s = SLOT_CACHE.get(mapId);
  if (!s) {
    const c = plazaCandidates(mapId);
    const n = c.length;
    // 以互質的步長走訪，讓相鄰編號的物品不會擠在一起（n 與 7 互質時 24 個互不重複）
    const step = n % 7 === 0 ? 5 : 7;
    s = Array.from({ length: n }, (_, i) => c[(i * step) % n]);
    SLOT_CACHE.set(mapId, s);
  }
  return s;
};

/** 靜止小物的固定格：同 index 永遠同一格，24 個互不重複。key 保留給未來個別調整。 */
export function propSlot(_key: string, index: number, mapId: MapId = 'farm'): Pt {
  const slots = slotsOf(mapId);
  return slots[((index % slots.length) + slots.length) % slots.length];
}
