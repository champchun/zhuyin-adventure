import { describe, expect, it } from 'vitest';
import { CAMP_ARRIVE, DOCTOR_HINTS, DOCTOR_INTRO, HILL_ARRIVE, HUHU_APOLOGY, HUHU_IDLE, HUHU_NAME, HUHU_THANKS, OVERHEARD, OVERHEARD_WHO, PARTY_LINES, doctorHint, DOCTOR_ALL_DONE } from '../../src/v2/data/story';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { SYLLABLES } from '../../src/v2/data/syllables';

const sentences = (t: string) => t.split(/[。！？!?]/).filter((x) => x.trim() !== '').length;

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
  it('博士開場提到山坡的霧', () => {
    expect(DOCTOR_INTRO.join('')).toContain('霧好像是從山坡那邊吹來的');
  });
  it('轉場台詞：營地、山坡非空', () => {
    for (const l of [...CAMP_ARRIVE, ...HILL_ARRIVE]) expect(l.trim()).not.toBe('');
    expect(CAMP_ARRIVE.length).toBeGreaterThan(0);
    expect(HILL_ARRIVE.length).toBeGreaterThan(0);
  });
  it('呼呼怪自言自語恰兩句、說話者是遠處的聲音', () => {
    expect(OVERHEARD).toHaveLength(2);
    for (const l of OVERHEARD) expect(l.trim()).not.toBe('');
    expect(OVERHEARD_WHO).toBe('遠處的聲音');
  });
  it('呼呼怪：點它的台詞、道歉、道謝', () => {
    expect(HUHU_NAME).toBe('呼呼怪');
    expect(HUHU_IDLE.trim()).not.toBe('');
    expect(HUHU_THANKS.trim()).not.toBe('');
    expect(HUHU_APOLOGY.length).toBeGreaterThan(0);
    for (const l of [...HUHU_APOLOGY, ...PARTY_LINES]) { expect(l.who.trim()).not.toBe(''); expect(l.text.trim()).not.toBe(''); }
    expect(HUHU_APOLOGY.some((l) => l.who === HUHU_NAME)).toBe(true);
    expect(PARTY_LINES.some((l) => l.who === HUHU_NAME)).toBe(true);
  });
});

describe('擋路者連鎖因果台詞', () => {
  for (const o of OBSTACLES) {
    it(`${o.id}：intro 點出風、clue 一句且不洩題、done 一～二句`, () => {
      for (const t of [o.intro, o.clue, o.done]) expect(t.trim()).not.toBe('');
      expect(o.intro).toContain('風');
      expect(sentences(o.intro)).toBeLessThanOrEqual(2);
      expect(sentences(o.clue)).toBe(1);
      expect(sentences(o.done)).toBeLessThanOrEqual(2);
      expect(o.intro.length).toBeLessThanOrEqual(60);
      expect(o.clue.length).toBeLessThanOrEqual(40);
      expect(o.done.length).toBeLessThanOrEqual(60);
      expect(o.clue).not.toContain(SYLLABLES[o.need].word);
      expect(o.clue).not.toMatch(/[\u3105-\u3129]/); // 不直接寫注音符號
    });
  }
  it('done 依序把孩子帶往下一位／山坡', () => {
    const next = ['落葉', '營地', '種子', '小羊', '橋', '山坡', '後面'];
    OBSTACLES.forEach((o, i) => expect(o.done, o.id).toContain(next[i]));
  });
});
