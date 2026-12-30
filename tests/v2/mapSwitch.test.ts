import { describe, expect, it } from 'vitest';
import { arriveFor, nextMapFor } from '../../src/v2/core/mapSwitch';
import { MAPS, MAP_IDS } from '../../src/v2/data/maps';
import { ownedCritters } from '../../src/v2/core/critters';
import { critterMapOf, newSaveV2, recordCritter } from '../../src/v2/core/save';

describe('nextMapFor（門表）', () => {
  it('三張圖的門格都換圖並給抵達點', () => {
    expect(nextMapFor('farm', 17, 7)).toEqual({ to: 'camp', arrive: { x: 1, y: 7 } });
    expect(nextMapFor('camp', 0, 7)).toEqual({ to: 'farm', arrive: { x: 16, y: 7 } });
    expect(nextMapFor('camp', 17, 4)).toEqual({ to: 'hill', arrive: { x: 2, y: 10 } });
    expect(nextMapFor('hill', 1, 10)).toEqual({ to: 'camp', arrive: { x: 16, y: 4 } });
  });
  it('非門格回 null；同座標在別張圖不算門', () => {
    expect(nextMapFor('farm', 16, 7)).toBeNull();
    expect(nextMapFor('farm', 0, 7)).toBeNull();
    expect(nextMapFor('hill', 17, 7)).toBeNull();
    expect(nextMapFor('camp', 1, 7)).toBeNull();
  });
  it('抵達點不是門格（不會一抵達就再切換）', () => {
    for (const id of MAP_IDS) for (const d of MAPS[id].doors) expect(nextMapFor(d.to, d.arrive.x, d.arrive.y)).toBeNull();
  });
});

describe('arriveFor（回頭抵達點）', () => {
  it('從哪張圖來就用那扇門的抵達點', () => {
    expect(arriveFor('camp', 'farm')).toEqual({ x: 1, y: 7 });
    expect(arriveFor('farm', 'camp')).toEqual({ x: 16, y: 7 });
    expect(arriveFor('hill', 'camp')).toEqual({ x: 2, y: 10 });
    expect(arriveFor('camp', 'hill')).toEqual({ x: 16, y: 4 });
  });
  it('沒給來源或沒有門相連＝出生點', () => {
    expect(arriveFor('farm')).toEqual(MAPS.farm.start);
    expect(arriveFor('hill')).toEqual(MAPS.hill.start);
    expect(arriveFor('hill', 'farm')).toEqual(MAPS.hill.start);
    expect(arriveFor('farm', 'farm')).toEqual(MAPS.farm.start);
  });
});

describe('彩蛋所在地圖', () => {
  it('不同圖做出的彩蛋各自歸屬', () => {
    let s = newSaveV2();
    s = { ...s, items: ['ㄇㄠ', 'ㄍㄡ'] };
    s = recordCritter(s, 'ㄇㄠ', 'camp');
    s = recordCritter(s, 'ㄍㄡ', 'farm');
    expect(critterMapOf(s, 'ㄇㄠ')).toBe('camp');
    expect(ownedCritters(s, 'camp')).toEqual(['ㄇㄠ']);
    expect(ownedCritters(s, 'farm')).toEqual(['ㄍㄡ']);
    expect(ownedCritters(s, 'hill')).toEqual([]);
    expect(ownedCritters(s)).toEqual(expect.arrayContaining(['ㄇㄠ', 'ㄍㄡ']));
  });
});
