import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hasSeen, loadV2, markSeen, newSaveV2, PARTNERS, peekV1Partner, saveV2, V1_KEY, V2_KEY } from '../../src/v2/core/save';
import type { StorageLike } from '../../src/v2/core/save';
import { startNewGame } from '../../src/core/save';

class Mem implements StorageLike {
  store = new Map<string, string>();
  writes: string[] = [];
  getItem(k: string) { return this.store.get(k) ?? null; }
  setItem(k: string, v: string) { this.writes.push(k); this.store.set(k, v); }
}

describe('存檔 key 鎖定', () => {
  it('二代 key 固定', () => { expect(V2_KEY).toBe('zhuyin-adventure-save-v2'); });
  it('一代 key 固定：一代真的把存檔寫在這個 key', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } });
    startNewGame();
    expect(V1_KEY).toBe('zhuyin-adventure-save-v1');
    expect(store.has(V1_KEY)).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('peekV1Partner（只讀一代存檔）', () => {
  let m: Mem;
  beforeEach(() => { m = new Mem(); });
  const v1 = (party: { species: string }[], active = 0) => JSON.stringify({ v: 1, party, active });

  it('沒有一代存檔：null', () => { expect(peekV1Partner(m)).toBeNull(); });
  it('取目前出戰那隻夥伴', () => {
    m.store.set(V1_KEY, v1([{ species: 'bobo' }, { species: 'popo' }], 1));
    expect(peekV1Partner(m)).toBe('popo');
  });
  it('active 沒填或超出範圍：退而取第一隻', () => {
    m.store.set(V1_KEY, JSON.stringify({ v: 1, party: [{ species: 'momo' }] }));
    expect(peekV1Partner(m)).toBe('momo');
    m.store.set(V1_KEY, v1([{ species: 'momo' }], 5));
    expect(peekV1Partner(m)).toBe('momo');
  });
  it('壞掉、不是 JSON、沒有隊伍、夥伴不認得：一律 null', () => {
    for (const raw of ['not json', '{}', JSON.stringify({ party: [] }), JSON.stringify({ party: [{ species: 'dragon' }] }), 'null']) {
      m.store.set(V1_KEY, raw);
      expect(peekV1Partner(m)).toBeNull();
    }
  });
  it('只讀：不會寫任何東西', () => {
    m.store.set(V1_KEY, v1([{ species: 'bobo' }]));
    peekV1Partner(m);
    expect(m.writes).toEqual([]);
  });
});

describe('二代存檔 loadV2 / saveV2', () => {
  it('沒有存檔：全新', () => {
    expect(loadV2(new Mem())).toEqual(newSaveV2());
    expect(newSaveV2()).toEqual({ v: 2, partner: null, items: [], solved: [], seen: [] });
  });
  it('存了再讀得回來', () => {
    const m = new Mem();
    const s = { ...newSaveV2(), partner: 'momo' as const, items: ['ㄅㄨ'], solved: ['ob_rps'] };
    saveV2(s, m);
    expect(loadV2(m)).toEqual(s);
  });
  it('只寫二代 key，一代存檔原封不動', () => {
    const m = new Mem();
    const raw = JSON.stringify({ v: 1, party: [{ species: 'bobo' }] });
    m.store.set(V1_KEY, raw);
    saveV2({ ...newSaveV2(), partner: 'bobo' }, m);
    loadV2(m);
    expect(m.writes).toEqual([V2_KEY]);
    expect(m.store.get(V1_KEY)).toBe(raw);
  });
  it('壞掉的存檔、欄位型別不對：退回全新，部分欄位不合就補預設', () => {
    const m = new Mem();
    m.store.set(V2_KEY, 'oops');
    expect(loadV2(m)).toEqual(newSaveV2());
    m.store.set(V2_KEY, JSON.stringify({ v: 2, partner: 'dragon', items: 'x', solved: ['a', 3] }));
    expect(loadV2(m)).toEqual({ v: 2, partner: null, items: [], solved: ['a'], seen: [] });
    m.store.set(V2_KEY, JSON.stringify({ v: 1, partner: 'bobo' }));
    expect(loadV2(m)).toEqual(newSaveV2());
  });
  it('items / solved：缺欄位補 []、壞資料過濾、存取得回來', () => {
    const m = new Mem();
    m.store.set(V2_KEY, JSON.stringify({ v: 2, partner: 'bobo' }));
    expect(loadV2(m)).toMatchObject({ items: [], solved: [] });
    m.store.set(V2_KEY, JSON.stringify({ v: 2, partner: null, items: ['ㄅㄨ', 5, null], solved: 'x' }));
    expect(loadV2(m)).toMatchObject({ items: ['ㄅㄨ'], solved: [] });
    const s = { ...newSaveV2(), items: ['ㄅㄨ'], solved: ['ob_rps'] };
    saveV2(s, m);
    expect(loadV2(m)).toEqual(s);
  });
  it('舊存檔（含 found/named/done）：丟棄舊欄位、保留 partner 與新欄位', () => {
    const m = new Mem();
    m.store.set(V2_KEY, JSON.stringify({ v: 2, partner: 'momo', found: ['ㄇㄚ'], named: ['horse1'], done: ['gate'] }));
    const s = loadV2(m);
    expect(s).toEqual({ v: 2, partner: 'momo', items: [], solved: [], seen: [] });
    expect(Object.keys(s).sort()).toEqual(['items', 'partner', 'seen', 'solved', 'v']);
  });
  it('PARTNERS 就是一代的三隻初始夥伴', () => { expect(PARTNERS).toEqual(['bobo', 'momo', 'popo']); });
});

describe('seen 旗標', () => {
  it('newSaveV2 含 seen；M1 舊存檔載入補 []', () => {
    expect(newSaveV2().seen).toEqual([]);
    const m = new Mem();
    m.store.set(V2_KEY, JSON.stringify({ v: 2, partner: 'bobo', items: ['ㄅㄨ'], solved: ['ob_rps'] }));
    expect(loadV2(m)).toEqual({ v: 2, partner: 'bobo', items: ['ㄅㄨ'], solved: ['ob_rps'], seen: [] });
  });
  it('markSeen／hasSeen 不重複、不可變，且能存讀', () => {
    const a = newSaveV2();
    const b = markSeen(markSeen(a, 'introSeen'), 'introSeen');
    expect(a.seen).toEqual([]);
    expect(b.seen).toEqual(['introSeen']);
    expect(hasSeen(b, 'introSeen')).toBe(true);
    expect(hasSeen(b, 'partySeen')).toBe(false);
    const m = new Mem(); saveV2(b, m);
    expect(loadV2(m).seen).toEqual(['introSeen']);
  });
});
