import { describe, expect, it } from 'vitest';
import { castSyllable, createBattle, current, DEFAULTS, hintParts, nextMonster, untilAttack } from '../../src/v2/core/battle';
import type { MonsterDef } from '../../src/v2/core/battle';

const mon = (id: string, name: string, syllable: string): MonsterDef => ({ id, name, pic: '❓', syllable });
const MA = mon('mom', '媽', 'ㄇㄚ');
const BA = mon('dad', '爸', 'ㄅㄚ');
const PA = mon('scarf', '帕', 'ㄆㄚ');
const p = (c: string, v: string, m?: string) => (m ? { c, m, v } : { c, v });

describe('createBattle', () => {
  it('預設數值', () => {
    const s = createBattle({ monsters: [MA] });
    expect(s).toMatchObject({ hp: DEFAULTS.hp, maxHp: 4, hearts: 3, atkEvery: 2, casts: 0, idx: 0, finished: false });
  });
  it('頭目預設血量 8；沒有怪物就已結束；帶入發現清單', () => {
    expect(createBattle({ monsters: [MA], boss: true }).maxHp).toBe(8);
    expect(createBattle({ monsters: [] }).finished).toBe(true);
    expect(createBattle({ monsters: [MA] }, ['ㄅㄚ']).found).toEqual(['ㄅㄚ']);
  });
});

describe('castSyllable：無效組合', () => {
  it('彈開：不扣血、不算回合、不動怪物', () => {
    const s = createBattle({ monsters: [MA] });
    const r = castSyllable(s, p('ㄈ', 'ㄧ'));
    expect(r).toEqual({ kind: 'invalid', key: 'ㄈㄧ', note: '「ㄈㄧ」這個音不存在。' });
    expect(s).toMatchObject({ casts: 0, hp: 4, hearts: 3 });
    expect(s.found).toEqual([]);
  });
});

describe('castSyllable：有效但不是名字', () => {
  it('二拼傷害 1，第一次發現 +1，並收進發現清單', () => {
    const s = createBattle({ monsters: [MA], hp: 99 });
    const r1 = castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(r1).toMatchObject({ kind: 'hit', key: 'ㄅㄚ', word: '爸', damage: 2, isNew: true });
    const r2 = castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(r2).toMatchObject({ kind: 'hit', damage: 1, isNew: false });
    expect(s.found).toEqual(['ㄅㄚ']);
    expect(s.hp).toBe(99 - 3);
  });
  it('三拼傷害 2（用自訂字典測）', () => {
    const dict = { 'ㄍㄨㄚ': { word: '瓜', file: 'gua' } };
    const s = createBattle({ monsters: [MA], hp: 99, dict });
    expect(castSyllable(s, p('ㄍ', 'ㄚ', 'ㄨ'))).toMatchObject({ kind: 'hit', damage: 3, isNew: true });
    expect(castSyllable(s, p('ㄍ', 'ㄚ', 'ㄨ'))).toMatchObject({ kind: 'hit', damage: 2, isNew: false });
  });
  it('每 2 個有效回合反擊一次，扣 1 顆心', () => {
    const s = createBattle({ monsters: [MA], hp: 99 });
    expect(untilAttack(s)).toBe(2);
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ attacked: false });
    expect(untilAttack(s)).toBe(1);
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ attacked: true, refilled: false });
    expect(s.hearts).toBe(2);
    expect(untilAttack(s)).toBe(2);
  });
  it('心用完：補滿、不結束', () => {
    const s = createBattle({ monsters: [MA], hp: 999, hearts: 1 });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ attacked: true, refilled: true });
    expect(s.hearts).toBe(1);
    expect(s.finished).toBe(false);
  });
  it('血量打光卻沒拼出名字：逃走，不計入找回，也不反擊', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    castSyllable(s, p('ㄅ', 'ㄚ'));
    const r = castSyllable(s, p('ㄆ', 'ㄚ'));
    expect(r).toMatchObject({ kind: 'flee', key: 'ㄆㄚ', monster: MA });
    expect(s.fled).toEqual(['mom']);
    expect(s.named).toEqual([]);
    expect(s.hearts).toBe(2);
  });
});

describe('castSyllable：拼出名字', () => {
  it('暴擊：名字找回，血量歸零，不反擊', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    const r = castSyllable(s, p('ㄇ', 'ㄚ'));
    expect(r).toMatchObject({ kind: 'name', key: 'ㄇㄚ', word: '媽', monster: MA });
    expect(s.named).toEqual(['mom']);
    expect(s.hp).toBe(0);
    expect(s.hearts).toBe(3);
  });
  it('以音節比對：馬與媽（都是 ㄇㄚ）都吃 ㄇㄚ', () => {
    const horse = mon('horse', '馬', 'ㄇㄚ');
    const s = createBattle({ monsters: [horse] });
    expect(castSyllable(s, p('ㄇ', 'ㄚ')).kind).toBe('name');
  });
  it('第一次就拼出名字也收進發現清單', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄇ', 'ㄚ'));
    expect(s.found).toEqual(['ㄇㄚ']);
  });
});

describe('nextMonster', () => {
  it('換下一隻：血量與回合重置、心保留；最後一隻之後結束', () => {
    const s = createBattle({ monsters: [MA, BA], hp: 4 });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(s.hearts).toBe(2);
    castSyllable(s, p('ㄇ', 'ㄚ'));
    nextMonster(s);
    expect(current(s)).toBe(BA);
    expect(s).toMatchObject({ hp: 4, casts: 0, misses: 0, hearts: 2, finished: false });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    nextMonster(s);
    expect(s.finished).toBe(true);
  });
  it('已結束的戰鬥再 castSyllable 會丟出錯誤', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄇ', 'ㄚ'));
    nextMonster(s);
    expect(() => castSyllable(s, p('ㄅ', 'ㄚ'))).toThrow();
  });
});

describe('hintParts', () => {
  it('拼了 3 次還沒拼出名字才提示，提示的是這隻怪物的答案', () => {
    const s = createBattle({ monsters: [MA], hp: 99 });
    expect(hintParts(s)).toBeUndefined();
    castSyllable(s, p('ㄅ', 'ㄚ')); castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(hintParts(s)).toBeUndefined();
    castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(hintParts(s)).toEqual({ c: 'ㄇ', v: 'ㄚ' });
  });
  it('無效組合不算次數；換下一隻後重算', () => {
    const s = createBattle({ monsters: [MA, BA], hp: 99 });
    for (let i = 0; i < 5; i++) castSyllable(s, p('ㄈ', 'ㄧ'));
    expect(hintParts(s)).toBeUndefined();
    castSyllable(s, p('ㄅ', 'ㄚ')); castSyllable(s, p('ㄅ', 'ㄚ')); castSyllable(s, p('ㄅ', 'ㄚ'));
    castSyllable(s, p('ㄇ', 'ㄚ'));
    nextMonster(s);
    expect(hintParts(s)).toBeUndefined();
  });
});

describe('頭目護盾戰', () => {
  const locks = [mon('b_dad', '爸', 'ㄅㄚ'), mon('b_mom', '媽', 'ㄇㄚ'), mon('b_scarf', '帕', 'ㄆㄚ')];
  it('自由拼只能削血，血量最低剩 1，不會逃走也不會倒下', () => {
    const s = createBattle({ monsters: locks, boss: true, hp: 3 });
    for (let i = 0; i < 6; i++) { const r = castSyllable(s, p('ㄇ', 'ㄛ')); expect(r.kind).toBe('hit'); }
    expect(s.hp).toBe(1);
    expect(s.fled).toEqual([]);
    expect(s.finished).toBe(false);
  });
  it('拼出目前這個名字才解鎖；解鎖後換下一個鎖，血量與回合不重置', () => {
    const s = createBattle({ monsters: locks, boss: true });
    castSyllable(s, p('ㄇ', 'ㄛ'));
    const hpBefore = s.hp, castsBefore = s.casts;
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ kind: 'name', monster: locks[0] });
    expect(s.hp).toBe(hpBefore);
    nextMonster(s);
    expect(current(s)).toBe(locks[1]);
    expect(s.casts).toBe(castsBefore + 1);
    expect(s.hp).toBe(hpBefore);
    expect(s.misses).toBe(0);
  });
  it('拼出別把鎖的名字不算解鎖（只是一般攻擊）', () => {
    const s = createBattle({ monsters: locks, boss: true });
    expect(castSyllable(s, p('ㄇ', 'ㄚ')).kind).toBe('hit');
  });
  it('全部解鎖後結束', () => {
    const s = createBattle({ monsters: locks, boss: true });
    for (const k of ['ㄅㄚ', 'ㄇㄚ', 'ㄆㄚ']) {
      expect(castSyllable(s, p(k[0], k[1])).kind).toBe('name');
      nextMonster(s);
    }
    expect(s.finished).toBe(true);
    expect(s.named).toEqual(['b_dad', 'b_mom', 'b_scarf']);
  });
});
