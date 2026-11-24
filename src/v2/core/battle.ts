// 二代戰鬥引擎：純邏輯，不依賴 DOM。函式會直接修改傳入的 BattleState。
import { SYLLABLES } from '../data/syllables';
import type { SyllableDef } from '../data/syllables';
import { invalidNote, keyOf, partsLength, splitKey } from './syllable';
import type { Parts } from './syllable';

export interface MonsterDef { id: string; name: string; pic: string; syllable: string }
export interface BattleConfig {
  monsters: MonsterDef[];
  /** 頭目護盾戰：monsters 是依序要解開的「名字鎖」，自由拼只能削血 */
  boss?: boolean;
  hp?: number;
  hearts?: number;
  atkEvery?: number;
  dict?: Record<string, SyllableDef>;
}
export interface BattleState {
  monsters: MonsterDef[];
  boss: boolean;
  dict: Record<string, SyllableDef>;
  idx: number;
  hp: number;
  maxHp: number;
  hearts: number;
  maxHearts: number;
  atkEvery: number;
  /** 有效回合數（決定反擊週期） */
  casts: number;
  /** 這隻（這把鎖）還沒拼出名字時，已經拼過的有效次數（決定提示） */
  misses: number;
  named: string[];
  fled: string[];
  found: string[];
  finished: boolean;
}
export type CastResult =
  | { kind: 'invalid'; key: string; note: string }
  | { kind: 'name'; key: string; word: string; monster: MonsterDef }
  | { kind: 'flee'; key: string; word: string; damage: number; isNew: boolean; monster: MonsterDef }
  | { kind: 'hit'; key: string; word: string; damage: number; isNew: boolean; attacked: boolean; refilled: boolean };

export const DEFAULTS = { hp: 4, bossHp: 8, hearts: 3, atkEvery: 2, hintAfter: 3 };

export function createBattle(cfg: BattleConfig, found: string[] = []): BattleState {
  const boss = !!cfg.boss;
  const hp = cfg.hp ?? (boss ? DEFAULTS.bossHp : DEFAULTS.hp);
  const hearts = cfg.hearts ?? DEFAULTS.hearts;
  return {
    monsters: cfg.monsters, boss, dict: cfg.dict ?? SYLLABLES,
    idx: 0, hp, maxHp: hp, hearts, maxHearts: hearts, atkEvery: cfg.atkEvery ?? DEFAULTS.atkEvery,
    casts: 0, misses: 0, named: [], fled: [], found: [...found], finished: cfg.monsters.length === 0,
  };
}

export const current = (s: BattleState): MonsterDef => s.monsters[s.idx];
export const untilAttack = (s: BattleState): number => s.atkEvery - (s.casts % s.atkEvery);

/** 拼了 DEFAULTS.hintAfter 次還沒拼出名字：回傳答案的組成（畫面讓那幾張卡發亮） */
export function hintParts(s: BattleState): Parts | undefined {
  if (s.finished || s.misses < DEFAULTS.hintAfter) return undefined;
  if (!s.boss && s.hp <= 0) return undefined;
  return splitKey(current(s).syllable);
}

export function castSyllable(s: BattleState, p: Parts): CastResult {
  if (s.finished) throw new Error('戰鬥已經結束');
  const key = keyOf(p);
  const def = s.dict[key];
  if (!def) return { kind: 'invalid', key, note: invalidNote(p) };
  const m = current(s);
  const isNew = !s.found.includes(key);
  if (isNew) s.found.push(key);
  s.casts++;
  if (key === m.syllable) {
    s.named.push(m.id);
    s.misses = 0;
    if (!s.boss) s.hp = 0;
    return { kind: 'name', key, word: def.word, monster: m };
  }
  s.misses++;
  const damage = (partsLength(key) === 3 ? 2 : 1) + (isNew ? 1 : 0);
  s.hp -= damage;
  if (s.boss) s.hp = Math.max(1, s.hp);
  else if (s.hp <= 0) {
    s.fled.push(m.id);
    return { kind: 'flee', key, word: def.word, damage, isNew, monster: m };
  }
  let attacked = false, refilled = false;
  if (s.casts % s.atkEvery === 0) {
    attacked = true;
    s.hearts--;
    if (s.hearts <= 0) { s.hearts = s.maxHearts; refilled = true; }
  }
  return { kind: 'hit', key, word: def.word, damage, isNew, attacked, refilled };
}

/** 這隻（這把鎖）處理完了，換下一隻。一般怪物重置血量與回合；頭目的血量與回合延續。 */
export function nextMonster(s: BattleState): void {
  s.idx++;
  s.misses = 0;
  if (s.idx >= s.monsters.length) { s.finished = true; return; }
  if (!s.boss) { s.hp = s.maxHp; s.casts = 0; }
}
