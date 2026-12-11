import { describe, expect, it } from 'vitest';
import { newSaveV2 } from '../../src/v2/core/save';
import { canCraft, clearSlot, CRAFT_HAND, craft, emptySlots, place, slotParts } from '../../src/v2/core/craft';

describe('craft', () => {
  it('made：起始配方 ㄅㄨ → 布', () => {
    const r = craft(newSaveV2(), { c: 'ㄅ', v: 'ㄨ' });
    expect(r.kind).toBe('made');
    if (r.kind === 'made') { expect(r.word).toBe('布'); expect(r.isNew).toBe(true); expect(r.save.items).toEqual(['ㄅㄨ']); }
  });
  it('重複合成 isNew=false 且 items 不重複', () => {
    const a = craft(newSaveV2(), { c: 'ㄅ', v: 'ㄨ' });
    if (a.kind !== 'made') throw new Error('expected made');
    const b = craft(a.save, { c: 'ㄅ', v: 'ㄨ' });
    expect(b.kind === 'made' && b.isNew).toBe(false);
    expect(b.kind === 'made' && b.save.items).toEqual(['ㄅㄨ']);
  });
  it('locked：有效音節但未解鎖（ㄅㄚ、ㄈㄥ）', () => {
    expect(craft(newSaveV2(), { c: 'ㄅ', v: 'ㄚ' }).kind).toBe('locked');
    expect(craft(newSaveV2(), { c: 'ㄈ', v: 'ㄥ' }).kind).toBe('locked');
  });
  it('解鎖後 ㄈㄥ、ㄏㄨㄛ 可做', () => {
    const s = { ...newSaveV2(), solved: ['ob_rps', 'ob_leaves'] };
    expect(craft(s, { c: 'ㄈ', v: 'ㄥ' }).kind).toBe('made');
    const r = craft(s, { c: 'ㄏ', m: 'ㄨ', v: 'ㄛ' });
    expect(r.kind === 'made' && r.word).toBe('火');
  });
  it('invalid：不是音節，附 note', () => {
    const r = craft(newSaveV2(), { c: 'ㄐ', v: 'ㄨ' });
    expect(r.kind).toBe('invalid');
    if (r.kind === 'invalid') expect(r.note).toContain('ㄧ');
  });
});

describe('合成台格子', () => {
  it('CRAFT_HAND 數量', () => {
    expect(CRAFT_HAND.c).toHaveLength(21);
    expect(CRAFT_HAND.m).toEqual(['ㄧ', 'ㄨ', 'ㄩ']);
    expect(CRAFT_HAND.v).toHaveLength(13);
    for (const s of ['ㄧ', 'ㄨ', 'ㄩ']) expect(CRAFT_HAND.v).not.toContain(s);
  });
  it('place 只接受該格允許的符號，且不可變', () => {
    const e = emptySlots();
    expect(place(e, 'c', 'ㄅ').c).toBe('ㄅ');
    expect(place(e, 'c', 'ㄚ')).toEqual(e);
    expect(place(e, 'm', 'ㄅ')).toEqual(e);
    expect(place(e, 'v', 'ㄅ')).toEqual(e);
    expect(e).toEqual({ c: null, m: null, v: null });
  });
  it('canCraft / slotParts / clearSlot', () => {
    let s = emptySlots();
    expect(canCraft(s)).toBe(false);
    expect(slotParts(s)).toBeNull();
    s = place(place(s, 'c', 'ㄅ'), 'm', 'ㄨ');
    expect(canCraft(s)).toBe(true);
    expect(slotParts(s)).toEqual({ c: 'ㄅ', v: 'ㄨ' }); // 聲母＋介音 ＝ ㄅㄨ
    s = place(s, 'v', 'ㄛ');
    expect(slotParts(s)).toEqual({ c: 'ㄅ', m: 'ㄨ', v: 'ㄛ' });
    s = clearSlot(clearSlot(s, 'm'), 'v');
    expect(canCraft(s)).toBe(false);
    expect(canCraft(place(s, 'v', 'ㄚ'))).toBe(true); // 聲母＋韻母 ＝ ㄅㄚ
  });
});
