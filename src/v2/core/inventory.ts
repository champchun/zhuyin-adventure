import type { SaveV2 } from './save';
import { SYLLABLES } from '../data/syllables';

export const hasItem = (save: SaveV2, id: string): boolean => save.items.includes(id);
export const addItem = (save: SaveV2, id: string): SaveV2 => (hasItem(save, id) ? save : { ...save, items: [...save.items, id] });
export const itemList = (save: SaveV2): { id: string; word: string }[] =>
  save.items.map((id) => ({ id, word: SYLLABLES[id]?.word ?? id }));
