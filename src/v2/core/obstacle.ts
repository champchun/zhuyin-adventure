import type { SaveV2 } from './save';
import { OBSTACLES } from '../data/obstacles';
import type { Obstacle } from '../data/obstacles';

export const isSolved = (save: SaveV2, id: string): boolean => save.solved.includes(id);
export function tryUse(ob: Obstacle, itemId: string): { ok: boolean; clue?: string } {
  return itemId === ob.need ? { ok: true } : { ok: false, clue: ob.clue };
}
export const solve = (save: SaveV2, id: string): SaveV2 => (isSolved(save, id) ? save : { ...save, solved: [...save.solved, id] });
export const obstacleById = (id: string): Obstacle => {
  const o = OBSTACLES.find((x) => x.id === id);
  if (!o) throw new Error(`unknown obstacle: ${id}`);
  return o;
};
export const zoneColored = (save: SaveV2, regionId: string): boolean =>
  regionId === 'plaza' || OBSTACLES.some((o) => o.colors.includes(regionId) && isSolved(save, o.id));
export const activeObstacles = (save: SaveV2): Obstacle[] => OBSTACLES.filter((o) => !isSolved(save, o.id));
