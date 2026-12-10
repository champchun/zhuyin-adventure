import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import { addItem, hasItem, itemList } from '../../src/v2/core/inventory';

describe('inventory', () => {
  it('addItem 不重複、不可變', () => {
    const s0 = newSaveV2();
    const s1 = addItem(s0, 'ㄅㄨ');
    expect(s0.items).toEqual([]);
    expect(addItem(s1, 'ㄅㄨ').items).toEqual(['ㄅㄨ']);
    expect(hasItem(s1, 'ㄅㄨ')).toBe(true);
    expect(hasItem(s0, 'ㄅㄨ')).toBe(false);
  });
  it('itemList 帶名稱', () => {
    expect(itemList(addItem(addItem(newSaveV2(), 'ㄅㄨ'), 'ㄈㄥ'))).toEqual([{ id: 'ㄅㄨ', word: '布' }, { id: 'ㄈㄥ', word: '風' }]);
  });
});
