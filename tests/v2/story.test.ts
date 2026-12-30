import { describe, expect, it } from 'vitest';
import { DOCTOR_HINTS, DOCTOR_INTRO, PARTY_LINES, doctorHint, DOCTOR_ALL_DONE } from '../../src/v2/data/story';
import { OBSTACLES } from '../../src/v2/data/obstacles';

describe('劇情台詞', () => {
  it('博士開場 3～5 句、每句非空，提到無聲大霧與 ㄅ＋ㄨ', () => {
    expect(DOCTOR_INTRO.length).toBeGreaterThanOrEqual(3);
    expect(DOCTOR_INTRO.length).toBeLessThanOrEqual(5);
    for (const l of DOCTOR_INTRO) expect(l.trim()).not.toBe('');
    expect(DOCTOR_INTRO.join('')).toContain('無聲大霧');
    expect(DOCTOR_INTRO.join('')).toContain('ㄅ');
  });
  it('提示至少 7 句（每位擋路者一句）、非空', () => {
    expect(DOCTOR_HINTS.length).toBeGreaterThanOrEqual(7);
    expect(DOCTOR_HINTS.length).toBe(OBSTACLES.length);
    for (const h of DOCTOR_HINTS) expect(h.trim()).not.toBe('');
  });
  it('doctorHint 依第一位沒通過的擋路者給提示，全過給收尾', () => {
    expect(doctorHint([])).toBe(DOCTOR_HINTS[0]);
    expect(doctorHint(['ob_rps', 'ob_leaves'])).toBe(DOCTOR_HINTS[2]);
    expect(doctorHint(OBSTACLES.map((o) => o.id))).toBe(DOCTOR_ALL_DONE);
  });
  it('派對台詞非空，含博士、婆婆、爺爺', () => {
    expect(PARTY_LINES.length).toBeGreaterThan(0);
    const who = PARTY_LINES.map((l) => l.who).join('|');
    for (const w of ['嘟嘟博士', '星星婆婆', '金幣爺爺']) expect(who).toContain(w);
    for (const l of PARTY_LINES) expect(l.text.trim()).not.toBe('');
  });
});
