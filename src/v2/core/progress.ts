// 區域解鎖、戰鬥結果套用、全家福進度。純邏輯。
import type { ZoneDef } from '../data/zone1';
import type { SaveV2 } from './save';

export interface BattleSummary { named: string[]; fled: string[]; found: string[] }

const uniq = (a: string[]) => [...new Set(a)];

export const zoneUnlocked = (zones: ZoneDef[], save: SaveV2, i: number): boolean => i === 0 || save.done.includes(zones[i - 1].id);

/** 一場戰鬥打完（所有怪物都處理完）：合併發現與找回的名字，並標記這區完成。逃走的不算找回。 */
export function applyBattleResult(save: SaveV2, zoneId: string, r: BattleSummary): SaveV2 {
  return {
    ...save,
    found: uniq([...save.found, ...r.found]),
    named: uniq([...save.named, ...r.named]),
    done: uniq([...save.done, zoneId]),
  };
}

/** 全家福：頭目那一區的名字鎖找回幾個 */
export function photoPieces(zones: ZoneDef[], save: SaveV2): { have: number; total: number } {
  const ids = zones.filter((z) => z.boss).flatMap((z) => z.monsters.map((m) => m.id));
  return { have: ids.filter((id) => save.named.includes(id)).length, total: ids.length };
}
