import { afterEach, describe, expect, it, vi } from 'vitest';
import { dirFromOffset, shouldShowTouchPad } from '../../src/v2/ui/touchPad';

describe('dirFromOffset', () => {
  it('四個方向', () => {
    expect(dirFromOffset(50, 0, 20)).toBe('right');
    expect(dirFromOffset(-50, 0, 20)).toBe('left');
    expect(dirFromOffset(0, -50, 20)).toBe('up');
    expect(dirFromOffset(0, 50, 20)).toBe('down');
  });
  it('死區內回 null', () => {
    expect(dirFromOffset(0, 0, 20)).toBeNull();
    expect(dirFromOffset(10, -10, 20)).toBeNull();
    expect(dirFromOffset(20, 0, 20)).toBe('right'); // 剛好到邊界就算
  });
  it('斜向取絕對值大的軸', () => {
    expect(dirFromOffset(40, 30, 20)).toBe('right');
    expect(dirFromOffset(30, -40, 20)).toBe('up');
    expect(dirFromOffset(-31, 30, 20)).toBe('left');
    expect(dirFromOffset(30, 30, 20)).toBe('down'); // 平手：上下優先（固定規則）
  });
});

describe('shouldShowTouchPad', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (coarse: boolean, search: string) => {
    vi.stubGlobal('window', { matchMedia: (q: string) => ({ matches: coarse && q.includes('coarse') }), location: { search } });
  };
  it('粗略指標（觸控）顯示', () => { stub(true, ''); expect(shouldShowTouchPad()).toBe(true); });
  it('?pad=1 強制顯示', () => { stub(false, '?pad=1'); expect(shouldShowTouchPad()).toBe(true); });
  it('桌機預設不顯示', () => { stub(false, ''); expect(shouldShowTouchPad()).toBe(false); });
  it('沒有 window（node）不顯示', () => { expect(shouldShowTouchPad()).toBe(false); });
});
