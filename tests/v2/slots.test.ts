import { describe, expect, it } from 'vitest';
import { canCast, clearUnlocked, initialSlots, placeCard, removeCard, toParts } from '../../src/v2/core/slots';
import { FARM_ZONES } from '../../src/v2/data/zone1';

const gate = FARM_ZONES[0];     // 韻母 ㄚ 已放好
const garden = FARM_ZONES[2];   // 全部自己選

describe('initialSlots', () => {
  it('鎖住的格子預先放好，其餘是空的', () => {
    expect(initialSlots(gate)).toEqual({ c: null, m: null, v: 'ㄚ' });
    expect(initialSlots(garden)).toEqual({ c: null, m: null, v: null });
  });
});

describe('placeCard / removeCard', () => {
  it('放牌：回傳新物件，不改原本的', () => {
    const s0 = initialSlots(garden);
    const s1 = placeCard(s0, 'c', 'ㄅ', garden);
    expect(s1.c).toBe('ㄅ');
    expect(s0.c).toBeNull();
  });
  it('同一層再放一張會換掉', () => {
    let s = placeCard(initialSlots(garden), 'c', 'ㄅ', garden);
    s = placeCard(s, 'c', 'ㄇ', garden);
    expect(s.c).toBe('ㄇ');
  });
  it('鎖住的格子不能換，也不能拿掉', () => {
    const s0 = initialSlots(gate);
    expect(placeCard(s0, 'v', 'ㄛ', gate)).toEqual(s0);
    expect(removeCard(s0, 'v', gate)).toEqual(s0);
  });
  it('手牌裡沒有的卡放不進去', () => {
    const s0 = initialSlots(garden);
    expect(placeCard(s0, 'c', 'ㄈ', garden)).toEqual(s0);   // 菜園的聲母沒有 ㄈ
    expect(placeCard(s0, 'm', 'ㄧ', garden)).toEqual(s0);   // 本區沒有介音
  });
  it('拿掉：把那格清空', () => {
    let s = placeCard(initialSlots(garden), 'v', 'ㄚ', garden);
    s = removeCard(s, 'v', garden);
    expect(s.v).toBeNull();
  });
});

describe('clearUnlocked / canCast / toParts', () => {
  it('清掉玩家放的牌，保留鎖住的', () => {
    let s = placeCard(initialSlots(gate), 'c', 'ㄇ', gate);
    s = clearUnlocked(s, gate);
    expect(s).toEqual({ c: null, m: null, v: 'ㄚ' });
  });
  it('聲母與韻母都放了才能施法', () => {
    expect(canCast(initialSlots(gate))).toBe(false);
    expect(canCast(placeCard(initialSlots(gate), 'c', 'ㄇ', gate))).toBe(true);
  });
  it('toParts：沒有介音就不帶 m；不能施法回 null', () => {
    expect(toParts(initialSlots(gate))).toBeNull();
    expect(toParts(placeCard(initialSlots(gate), 'c', 'ㄇ', gate))).toEqual({ c: 'ㄇ', v: 'ㄚ' });
    expect(toParts({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' })).toEqual({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' });
  });
});
