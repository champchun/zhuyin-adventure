// 小動物彩蛋的純邏輯（不依賴 Phaser）：持有、派對條件、隨機漫步、固定格。
import { CRITTERS } from '../data/recipes';
import { FARM_TILES, NPC_POS, START, TABLE, walkableTile } from '../data/farmMap';
import type { Pt } from '../data/farmMap';
import { OBSTACLES } from '../data/obstacles';
import { regionIdAt } from '../data/regions';
import type { MapId } from '../data/maps';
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

/** 魚這類 walker 原地小跳，不漫步。 */
export const STATIONARY = ['ㄩ'];

/** 小動物出現在合成台旁（廣場，不在合成台正前方）。 */
export const SPAWN: Pt = { x: 16, y: 10 };

/** 純隨機步：rand() 只呼叫一次。<0.2 原地；其餘依序平分上下左右。不可走就原地不動。 */
export function wanderStep(pos: Pt, rand: () => number, walkable: (x: number, y: number) => boolean): Pt {
  const r = rand();
  if (r < 0.2) return pos;
  const i = Math.min(3, Math.floor(((r - 0.2) / 0.8) * 4));
  const [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]][i];
  const n = { x: pos.x + dx, y: pos.y + dy };
  return walkable(n.x, n.y) ? n : pos;
}

/** 永遠不能放東西的格子：出生點、合成台正前方、博士與婆婆爺爺的格子、各動線口與擋路者的接近格、主幹道。 */
function forbidden(x: number, y: number): boolean {
  if (x === START.x && y === START.y) return true;
  if (x === TABLE.x && y === TABLE.y + 1) return true;
  if (x === TABLE.x || y === START.y) return true; // 十字主幹道（含四個動線口）
  for (const p of Object.values(NPC_POS)) if (p.x === x && p.y === y) return true;
  for (const o of OBSTACLES) if (Math.abs(o.x - x) + Math.abs(o.y - y) <= 1) return true;
  return false;
}

/** TODO(M2b-TB)：仍用舊 32×24 農莊資料，Task B／C 改成各圖自己的擺放格。
 * 廣場上可以放東西的格子（彩色的 plaza、可走、不在禁用格；依掃描順序）。 */
export function plazaCandidates(): Pt[] {
  const out: Pt[] = [];
  for (let y = 8; y <= 14; y++) for (let x = 11; x <= 19; x++) {
    if (regionIdAt('farm', x, y) !== 'farm_start' || !walkableTile(FARM_TILES[y][x]) || forbidden(x, y)) continue;
    out.push({ x, y });
  }
  return out;
}

const SLOTS: Pt[] = (() => {
  const c = plazaCandidates();
  const n = c.length;
  // 以互質的步長走訪，讓相鄰編號的物品不會擠在一起（n 與 7 互質時 24 個互不重複）
  const step = n % 7 === 0 ? 5 : 7;
  return Array.from({ length: n }, (_, i) => c[(i * step) % n]);
})();

/** 靜止小物的固定格：同 index 永遠同一格，24 個互不重複。key 保留給未來個別調整。 */
export function propSlot(_key: string, index: number): Pt {
  return SLOTS[((index % SLOTS.length) + SLOTS.length) % SLOTS.length];
}
