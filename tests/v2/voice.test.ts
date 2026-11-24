import { describe, expect, it } from 'vitest';
import { hasSyllableAudio, stitchEnabled, syllableFile } from '../../src/v2/core/voice';
import { VERIFIED_SYLLABLES } from '../../src/v2/data/syllableAudio';
import { SYLLABLES } from '../../src/v2/data/syllables';

describe('syllableFile', () => {
  it('一般與慢速的檔名', () => {
    expect(syllableFile('ㄇㄚ')).toBe('audio/syllables/ma.mp3');
    expect(syllableFile('ㄇㄚ', true)).toBe('audio/syllables/ma_slow.mp3');
  });
  it('不在字典裡：undefined', () => { expect(syllableFile('ㄈㄧ')).toBeUndefined(); });
});

describe('hasSyllableAudio（只有驗證過的才算有錄音）', () => {
  it('預設沒有任何已驗證的錄音', () => {
    expect(VERIFIED_SYLLABLES).toEqual([]);
    expect(hasSyllableAudio('ㄇㄚ')).toBe(false);
  });
  it('已驗證清單裡的音節，一定要在字典裡', () => {
    for (const k of VERIFIED_SYLLABLES) expect(k in SYLLABLES).toBe(true);
  });
});

describe('stitchEnabled', () => {
  it('沒有網址（Node 環境）時是 false', () => { expect(stitchEnabled()).toBe(false); });
});
