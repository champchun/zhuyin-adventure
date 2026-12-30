import { describe, expect, it } from 'vitest';
import { PARTY_STANDINS, critterKeysOn, partyCritters, plazaCandidates } from '../../src/v2/core/critters';
import { markSeen, newSaveV2, recordCritter } from '../../src/v2/core/save';
import { FIREWORK_MAX_LIVE, FIREWORK_SYMBOLS, planBursts } from '../../src/v2/gfx/fireworks';
import { HILL_PARTY_NPCS, MAPS, walkableTile } from '../../src/v2/data/maps';
import { OBSTACLES } from '../../src/v2/data/obstacles';
import { ALL_SYMBOLS } from '../../src/data/symbols';

describe('critterKeysOn（派對後山坡的小動物）', () => {
  const base = { ...newSaveV2(), items: ['ㄇㄠ', 'ㄏㄨㄚ'] };
  const s1 = recordCritter(recordCritter(base, 'ㄇㄠ', 'farm'), 'ㄏㄨㄚ', 'camp');
  it('派對前：只回掉在該圖的', () => {
    expect(critterKeysOn(s1, 'farm')).toEqual(['ㄇㄠ']);
    expect(critterKeysOn(s1, 'hill')).toEqual([]);
  });
  it('派對後：山坡多出全部彩蛋，其他圖不變', () => {
    const s = markSeen(s1, 'partySeen');
    expect(critterKeysOn(s, 'hill').sort()).toEqual(['ㄇㄠ', 'ㄏㄨㄚ'].sort());
    expect(critterKeysOn(s, 'camp')).toEqual(['ㄏㄨㄚ']);
  });
  it('沒有彩蛋：派對後山坡是替身，且 partyCritters 不寫入 items', () => {
    const s = markSeen(newSaveV2(), 'partySeen');
    expect(critterKeysOn(s, 'hill').sort()).toEqual([...PARTY_STANDINS].sort());
    expect(partyCritters(s)).toEqual(PARTY_STANDINS);
    expect(s.items).toEqual([]);
  });
});

describe('煙火規劃', () => {
  it('符號池就是 37 個注音', () => {
    expect(FIREWORK_SYMBOLS).toHaveLength(37);
    expect(FIREWORK_SYMBOLS).toEqual(ALL_SYMBOLS);
  });
  it('planBursts：數量、位置在畫面內、符號合法、同時存活粒子不超過上限', () => {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const b = planBursts(rand, 8, 288, 224);
    expect(b).toHaveLength(8);
    for (const x of b) {
      expect(x.x).toBeGreaterThan(40); expect(x.x).toBeLessThan(288 - 40);
      expect(x.y).toBeGreaterThan(30); expect(x.y).toBeLessThan(120);
      expect(x.parts.length).toBeGreaterThan(0);
      for (const p of x.parts) { expect(FIREWORK_SYMBOLS).toContain(p.ch); expect(p.color).toMatch(/^#[0-9a-f]{6}$/i); }
    }
    expect(Math.max(...b.map((x) => x.parts.length)) * 3).toBeLessThanOrEqual(FIREWORK_MAX_LIVE);
  });
});

describe('山坡派對 NPC 站位', () => {
  it('婆婆、爺爺、博士各有一格，可走、不重疊、不壓呼呼怪與花盆', () => {
    expect(HILL_PARTY_NPCS.map((n) => n.id).sort()).toEqual(['doctor', 'grandpa', 'granny']);
    const taken = new Set(MAPS.hill.npcs.map((n) => `${n.x},${n.y}`));
    const pot = OBSTACLES.find((o) => o.id === 'ob_pot')!;
    taken.add(`${pot.x},${pot.y}`);
    for (const n of HILL_PARTY_NPCS) {
      expect(walkableTile(MAPS.hill.tiles[n.y][n.x]), n.id).toBe(true);
      expect(taken.has(`${n.x},${n.y}`), n.id).toBe(false);
      taken.add(`${n.x},${n.y}`);
    }
  });
});

describe('山坡集合場地', () => {
  it('山腳安全區的空格夠 24 隻彩蛋＋玩家站的一格同時跳舞', () => {
    expect(plazaCandidates('hill').length).toBeGreaterThanOrEqual(26);
  });
});
