import { describe, expect, it } from 'vitest';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { invalidNote, keyOf, partsLength, splitKey } from '../../src/v2/core/syllable';

describe('音節字典（第一區範圍）', () => {
  it('ㄅㄆㄇㄈ × ㄚㄛㄧㄨ 共 15 個有效音節，ㄈㄧ 無效', () => {
    const cs = ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ'], vs = ['ㄚ', 'ㄛ', 'ㄧ', 'ㄨ'];
    const valid = cs.flatMap((c) => vs.map((v) => c + v)).filter((k) => k in SYLLABLES);
    expect(valid).toHaveLength(15);
    expect('ㄈㄧ' in SYLLABLES).toBe(false);
  });
  it('每個音節有例字與 ASCII 檔名，檔名不重複', () => {
    const files = Object.values(SYLLABLES).map((d) => d.file);
    for (const d of Object.values(SYLLABLES)) {
      expect(d.word.length).toBe(1);
      expect(d.file).toMatch(/^[a-z]+$/);
    }
    expect(new Set(files).size).toBe(files.length);
  });
  it('例字：爸ㄅㄚ、媽ㄇㄚ、帕ㄆㄚ、髮ㄈㄚ', () => {
    expect(SYLLABLES['ㄅㄚ'].word).toBe('爸');
    expect(SYLLABLES['ㄇㄚ'].word).toBe('媽');
    expect(SYLLABLES['ㄆㄚ'].word).toBe('帕');
    expect(SYLLABLES['ㄈㄚ'].word).toBe('髮');
  });
});

describe('Parts 與 key', () => {
  it('keyOf 接起聲母、介音、韻母', () => {
    expect(keyOf({ c: 'ㄇ', v: 'ㄚ' })).toBe('ㄇㄚ');
    expect(keyOf({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' })).toBe('ㄍㄨㄚ');
  });
  it('partsLength 與 splitKey 互為反運算', () => {
    expect(partsLength('ㄇㄚ')).toBe(2);
    expect(partsLength('ㄍㄨㄚ')).toBe(3);
    expect(splitKey('ㄇㄚ')).toEqual({ c: 'ㄇ', v: 'ㄚ' });
    expect(splitKey('ㄍㄨㄚ')).toEqual({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' });
  });
});

describe('invalidNote 規律提示', () => {
  it('ㄐㄑㄒ 沒有 ㄧ：提示只喜歡跟 ㄧ 玩', () => {
    expect(invalidNote({ c: 'ㄐ', v: 'ㄚ' })).toContain('只喜歡跟 ㄧ');
    expect(invalidNote({ c: 'ㄒ', v: 'ㄨ' })).toContain('只喜歡跟 ㄧ');
    expect(invalidNote({ c: 'ㄑ', v: 'ㄛ' })).toContain('只喜歡跟 ㄧ');
  });
  it('ㄐㄑㄒ 有 ㄧ 不會用這條提示', () => {
    expect(invalidNote({ c: 'ㄐ', m: 'ㄧ', v: 'ㄗ' })).not.toContain('只喜歡跟 ㄧ');
  });
  it('ㄍㄎㄏ 配 ㄧ：提示不跟 ㄧ 玩', () => {
    expect(invalidNote({ c: 'ㄍ', v: 'ㄧ' })).toContain('不跟 ㄧ');
    expect(invalidNote({ c: 'ㄏ', m: 'ㄧ', v: 'ㄚ' })).toContain('不跟 ㄧ');
  });
  it('其他無效組合：通用提示，帶出音節', () => {
    expect(invalidNote({ c: 'ㄈ', v: 'ㄧ' })).toBe('「ㄈㄧ」這個音不存在。');
  });
  it('缺格不噴錯', () => {
    expect(invalidNote({ m: 'ㄩ' })).toBe('「ㄩ」這個音不存在。');
    expect(invalidNote({ c: 'ㄍ', m: 'ㄧ' })).toContain('不跟 ㄧ');
    expect(keyOf({ m: 'ㄩ' })).toBe('ㄩ');
  });
});

describe('新增音節', () => {
  it('例字與檔名', () => {
    const exp: Record<string, [string, string]> = {
      'ㄕㄨㄟ': ['水', 'shui'], 'ㄐㄧㄢ': ['剪', 'jian'], 'ㄕ': ['石', 'shi'], 'ㄊㄨ': ['土', 'tu'],
      'ㄇㄠ': ['貓', 'mao'], 'ㄍㄡ': ['狗', 'gou'], 'ㄏㄨㄚ': ['花', 'hua'], 'ㄩ': ['魚', 'yu'], 'ㄔㄜ': ['車', 'che'],
    };
    for (const [k, [w, f]] of Object.entries(exp)) expect(SYLLABLES[k]).toEqual({ word: w, file: f });
  });
});
