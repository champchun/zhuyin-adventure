import { describe, expect, it } from 'vitest';
import { CRITTER_DEFS } from '../../src/v2/data/critters';
import { RECIPES } from '../../src/v2/data/recipes';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { craft, slotParts, place, emptySlots } from '../../src/v2/core/craft';
import { splitKey } from '../../src/v2/core/syllable';
import { newSaveV2 } from '../../src/v2/core/save';

const MAIN = ['ㄅㄨ', 'ㄈㄥ', 'ㄏㄨㄛ', 'ㄕㄨㄟ', 'ㄐㄧㄢ', 'ㄕ', 'ㄊㄨ'];
const count = (b: string) => CRITTER_DEFS.filter((c) => c.behavior === b).length;

describe('彩蛋資料', () => {
  it('24 個、key 不重複、不與主線 7 個相撞', () => {
    expect(CRITTER_DEFS).toHaveLength(24);
    const keys = CRITTER_DEFS.map((c) => c.key);
    expect(new Set(keys).size).toBe(24);
    for (const k of keys) expect(MAIN).not.toContain(k);
  });
  it('每個 key 都在 SYLLABLES 與 RECIPES，word 一致', () => {
    for (const c of CRITTER_DEFS) {
      expect(SYLLABLES[c.key]?.word).toBe(c.word);
      expect(RECIPES[c.key]?.kind).toBe('critter');
      expect(c.say).toBeTruthy(); expect(c.hint).toBeTruthy();
    }
  });
  it('全部 SYLLABLES 的 file 不重複', () => {
    const files = Object.values(SYLLABLES).map((d) => d.file);
    expect(new Set(files).size).toBe(files.length);
  });
  it('行為分布 walker 10、prop 10、floater 4，詞彙合法', () => {
    expect([count('walker'), count('prop'), count('floater')]).toEqual([10, 10, 4]);
    const fx = ['heart', 'splash', 'petal', 'leaf', 'rain', 'sparkle', 'note', 'bubble', 'puff'];
    for (const c of CRITTER_DEFS) { expect(['walker', 'prop', 'floater']).toContain(c.behavior); expect(fx).toContain(c.fx); }
  });
  it('全新存檔 craft 每個彩蛋都 made（含單符號 ㄩ、兩符號 ㄐㄧ、三符號 ㄒㄩㄥ）', () => {
    for (const c of CRITTER_DEFS) {
      const r = craft(newSaveV2(), splitKey(c.key));
      expect(r.kind, c.key).toBe('made');
    }
    let s = place(emptySlots(), 'm', 'ㄩ');
    expect(craft(newSaveV2(), slotParts(s)!).kind).toBe('made');
    s = place(place(place(emptySlots(), 'c', 'ㄒ'), 'm', 'ㄩ'), 'v', 'ㄥ');
    const r = craft(newSaveV2(), slotParts(s)!);
    expect(r.kind === 'made' && r.word).toBe('熊');
  });
});

// ───────── core/critters（純邏輯） ─────────
import { SPAWN, isPartyReady, needsParty, ownedCritters, partyCritters, plazaCandidates, propSlot, wanderStep } from '../../src/v2/core/critters';
import { CRITTERS } from '../../src/v2/data/recipes';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { MAPS, MAP_IDS, walkableTile } from '../../src/v2/data/maps';
import { critterMapOf, markSeen, recordCritter } from '../../src/v2/core/save';
import { regionIdAt } from '../../src/v2/data/regions';

const allSolved = () => ({ ...newSaveV2(), solved: OBSTACLES.map((o) => o.id) });

describe('ownedCritters／派對條件', () => {
  it('只留小動物，依 CRITTERS 順序', () => {
    const s = { ...newSaveV2(), items: ['ㄅㄨ', 'ㄊㄤ', 'ㄇㄠ', 'ㄩ'] };
    expect(ownedCritters(s)).toEqual(['ㄇㄠ', 'ㄩ', 'ㄊㄤ']);
    expect(ownedCritters(newSaveV2())).toEqual([]);
  });
  it('isPartyReady：6 位不是，7 位才是', () => {
    const six = { ...newSaveV2(), solved: OBSTACLES.slice(0, 6).map((o) => o.id) };
    expect(isPartyReady(six)).toBe(false);
    expect(isPartyReady(allSolved())).toBe(true);
  });
  it('needsParty：看過就 false', () => {
    expect(needsParty(allSolved())).toBe(true);
    expect(needsParty(markSeen(allSolved(), 'partySeen'))).toBe(false);
    expect(needsParty(newSaveV2())).toBe(false);
  });
});

describe('ownedCritters(mapId)／partyCritters', () => {
  it('依 critterMaps 過濾；缺省視為 farm', () => {
    let s = { ...newSaveV2(), items: ['ㄇㄠ', 'ㄍㄡ', 'ㄩ'] };
    s = recordCritter(s, 'ㄍㄡ', 'camp');
    s = recordCritter(s, 'ㄩ', 'hill');
    expect(critterMapOf(s, 'ㄇㄠ')).toBe('farm');
    expect(ownedCritters(s, 'farm')).toEqual(['ㄇㄠ']);
    expect(ownedCritters(s, 'camp')).toEqual(['ㄍㄡ']);
    expect(ownedCritters(s, 'hill')).toEqual(['ㄩ']);
    expect(ownedCritters(s)).toEqual(['ㄇㄠ', 'ㄍㄡ', 'ㄩ']);
  });
  it('partyCritters：有彩蛋＝全部彩蛋；沒有＝羊雞狗貓替身（key 都在 CRITTER_DEFS）', () => {
    expect(partyCritters({ ...newSaveV2(), items: ['ㄅㄨ', 'ㄊㄤ', 'ㄇㄠ'] })).toEqual(['ㄇㄠ', 'ㄊㄤ']);
    const none = partyCritters({ ...newSaveV2(), items: ['ㄅㄨ'] });
    expect(none).toEqual(['ㄧㄤ', 'ㄐㄧ', 'ㄍㄡ', 'ㄇㄠ']);
    expect(none.map((k) => CRITTER_DEFS.find((c) => c.key === k)?.word)).toEqual(['羊', '雞', '狗', '貓']);
  });
});

describe('wanderStep', () => {
  const ok = () => true;
  const p = { x: 5, y: 5 };
  it('固定 rand → 方向', () => {
    expect(wanderStep(p, () => 0.1, ok)).toEqual(p);
    expect(wanderStep(p, () => 0.3, ok)).toEqual({ x: 5, y: 4 });
    expect(wanderStep(p, () => 0.5, ok)).toEqual({ x: 5, y: 6 });
    expect(wanderStep(p, () => 0.7, ok)).toEqual({ x: 4, y: 5 });
    expect(wanderStep(p, () => 0.99, ok)).toEqual({ x: 6, y: 5 });
  });
  it('不可走就原地不動；永遠不走出可走集合', () => {
    expect(wanderStep(p, () => 0.3, () => false)).toEqual(p);
    const set = (x: number, y: number) => x >= 4 && x <= 6 && y >= 4 && y <= 6;
    let c = p;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 500; i++) { c = wanderStep(c, rnd, set); expect(set(c.x, c.y)).toBe(true); }
  });
});

describe('propSlot', () => {
  const slots = CRITTERS.map((k, i) => propSlot(k, i));
  it('24 個互不重複，且都是農莊安全區的可走格', () => {
    expect(new Set(slots.map((s) => `${s.x},${s.y}`)).size).toBe(24);
    for (const s of slots) { expect(walkableTile(MAPS.farm.tiles[s.y][s.x])).toBe(true); expect(regionIdAt('farm', s.x, s.y)).toBe('farm_start'); }
  });
  it('不在出生點、NPC、主幹道、門與抵達點、擋路者接近格', () => {
    for (const s of slots) {
      expect(s).not.toEqual(MAPS.farm.start);
      for (const n of MAPS.farm.npcs) expect(s).not.toEqual({ x: n.x, y: n.y });
      expect(s.y).not.toBe(MAPS.farm.start.y);
      for (const o of OBSTACLES.filter((a) => a.map === 'farm')) expect(Math.abs(o.x - s.x) + Math.abs(o.y - s.y)).toBeGreaterThan(1);
    }
  });
  it('每張圖的候選格都夠多、都可走、都在安全區；小動物出生格可走', () => {
    for (const id of MAP_IDS) {
      const c = plazaCandidates(id);
      expect(c.length, id).toBeGreaterThanOrEqual(24);
      for (const p of c) { expect(walkableTile(MAPS[id].tiles[p.y][p.x])).toBe(true); expect(regionIdAt(id, p.x, p.y)).toBe(MAPS[id].safeRegion); }
      expect(new Set(CRITTERS.map((k, i) => propSlot(k, i, id)).map((p) => `${p.x},${p.y}`)).size, id).toBe(24);
    }
    expect(walkableTile(MAPS.farm.tiles[SPAWN.y][SPAWN.x])).toBe(true);
    expect(regionIdAt('farm', SPAWN.x, SPAWN.y)).toBe('farm_start');
  });
});
