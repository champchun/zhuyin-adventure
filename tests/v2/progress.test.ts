import { describe, expect, it } from 'vitest';
import { applyBattleResult, photoPieces, zoneUnlocked } from '../../src/v2/core/progress';
import { newSaveV2 } from '../../src/v2/core/save';
import { FARM_ZONES } from '../../src/v2/data/zone1';

describe('zoneUnlocked', () => {
  it('第一區一開始就開；之後的區要前一區完成', () => {
    const s = newSaveV2();
    expect(zoneUnlocked(FARM_ZONES, s, 0)).toBe(true);
    expect(zoneUnlocked(FARM_ZONES, s, 1)).toBe(false);
    expect(zoneUnlocked(FARM_ZONES, { ...s, done: ['gate'] }, 1)).toBe(true);
    expect(zoneUnlocked(FARM_ZONES, { ...s, done: ['gate'] }, 2)).toBe(false);
  });
});

describe('applyBattleResult', () => {
  it('合併發現與找回的名字（去重），標記該區完成，不改原本的存檔', () => {
    const s0 = { ...newSaveV2(), found: ['ㄇㄚ'], named: ['horse1'] };
    const s1 = applyBattleResult(s0, 'stable', { named: ['mom1'], fled: ['horse2'], found: ['ㄇㄚ', 'ㄅㄚ'] });
    expect(s1.found).toEqual(['ㄇㄚ', 'ㄅㄚ']);
    expect(s1.named).toEqual(['horse1', 'mom1']);
    expect(s1.done).toEqual(['stable']);
    expect(s0.done).toEqual([]);
  });
  it('逃走的不算找回；重打同一區不會重複標記完成', () => {
    let s = applyBattleResult(newSaveV2(), 'gate', { named: [], fled: ['horse1'], found: [] });
    expect(s.named).toEqual([]);
    s = applyBattleResult(s, 'gate', { named: ['horse1'], fled: [], found: ['ㄇㄚ'] });
    expect(s.done).toEqual(['gate']);
    expect(s.named).toEqual(['horse1']);
  });
});

describe('photoPieces（全家福）', () => {
  it('以頭目區的名字鎖找回幾個計算', () => {
    expect(photoPieces(FARM_ZONES, newSaveV2())).toEqual({ have: 0, total: 4 });
    const s = { ...newSaveV2(), named: ['boss_dad', 'boss_hair', 'horse1'] };
    expect(photoPieces(FARM_ZONES, s)).toEqual({ have: 2, total: 4 });
  });
});
