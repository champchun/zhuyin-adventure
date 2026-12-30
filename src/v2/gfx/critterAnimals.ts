// 動物與車（會走動的 walker＋鳥）。16×16，側面朝右，光源左上，自動描邊。walker 兩幀：換腳／擺動。
import { line, put, rect } from './draw';
import type { Grid } from './draw';
import { blob, done, grid16, poly, union } from './critterKit';
import type { CritterArt } from './critterKit';

const frames = (n: number, draw: (f: number) => Grid): string[][] => Array.from({ length: n }, (_, f) => done(draw(f)));
/** 四條腿：前後交替（f 決定哪一組踏下去）。 */
const legs = (g: Grid, xs: number[], y0: number, f: number, ch: string, paw?: string): void => {
  xs.forEach((x, i) => {
    const down = i % 2 === f % 2;
    rect(g, x, y0, x, down ? y0 + 2 : y0 + 1, ch);
    if (paw) put(g, x, down ? y0 + 2 : y0 + 1, paw);
  });
};

const CAT: CritterArt = {
  pal: { O: '#5a3220', h: '#f8c27c', m: '#e8913f', d: '#b8622c', w: '#fff1dc', e: '#2e2230', p: '#f2808a' },
  frames: frames(2, (f) => {
    const g = grid16();
    line(g, 3, 9, 1, 7, 'm'); line(g, 1, 7, 1, 4, 'm'); line(g, 1, 4, f ? 2 : 0, 3, 'd'); put(g, 1, 5, 'd'); put(g, 1, 7, 'd');
    legs(g, [4, 6, 9, 11], 11, f, 'd', 'w');
    blob(g, 7.5, 9, 5, 3.3);
    for (const x of [5, 7, 9]) put(g, x, 6, 'd'); // 背上虎斑
    // 兩隻三角耳
    for (const [x, y] of [[9, 2], [9, 3], [10, 3], [14, 2], [14, 3], [13, 3]]) put(g, x, y, 'm');
    put(g, 10, 4, 'm'); put(g, 13, 4, 'm');
    put(g, 9, 3, 'p'); put(g, 14, 3, 'p');
    blob(g, 11.5, 6.5, 3.4, 3);
    put(g, 11, 4, 'd'); put(g, 12, 4, 'd'); put(g, 11, 3, 'd');
    blob(g, 11.5, 8, 2, 1.2, 'w', 'w', 'w');
    put(g, 10, 6, 'e'); put(g, 13, 6, 'e'); put(g, 11, 7, 'p'); put(g, 12, 7, 'p');
    return g;
  }),
};

const DOG: CritterArt = {
  pal: { O: '#4a2c1c', h: '#e6b27a', m: '#c98a52', d: '#8a5430', w: '#fff0d8', e: '#2e2230', p: '#f2808a', r: '#d8403c' },
  frames: frames(2, (f) => {
    const g = grid16();
    line(g, 2, 8, f ? 1 : 0, 5, 'd'); line(g, 2, 9, 2, 8, 'd');
    legs(g, [4, 6, 9, 11], 11, f, 'd', 'w');
    blob(g, 7, 9, 5.2, 3.3);
    blob(g, 11.5, 6, 3, 2.8);
    blob(g, 14, 7.3, 1.9, 1.4, 'w', 'w', 'h');
    put(g, 15, 7, 'e'); put(g, 14, 7, 'e');
    for (let y = 4; y <= 8; y++) { put(g, 9, y, 'd'); put(g, 10, y, y < 8 ? 'd' : '.'); } // 垂下的大耳朵
    put(g, 9, 8, 'd');
    put(g, 12, 5, 'e');
    if (f) { put(g, 14, 9, 'p'); put(g, 14, 10, 'p'); } // 開心吐舌頭
    line(g, 9, 9, 10, 10, 'r'); // 項圈
    return g;
  }),
};

const FISH: CritterArt = {
  pal: { O: '#7a2c18', h: '#ffb060', m: '#f07a30', d: '#c24a24', w: '#ffffff', e: '#2e2230', l: '#ffe2b8' },
  frames: frames(2, (f) => {
    const g = grid16();
    poly(g, [[0.5, f ? 3.5 : 4.5], [5, 8.2], [0.5, f ? 11.5 : 12.5]], 'd'); // 尾鰭
    poly(g, [[6, 3.2], [11, 5], [6, 5.6]], 'd'); // 背鰭
    poly(g, [[7, 11], [10, 11.5], [6, 13.5]], 'd'); // 腹鰭
    blob(g, 8.5, 8, 5.5, 3.8);
    blob(g, 8.5, 10, 4, 1.6, 'l', 'l', 'h'); // 白肚子
    for (const [x, y] of [[7, 7], [9, 8], [6, 9], [8, 6]]) put(g, x, y, 'd');
    put(g, 11, 6, 'w'); put(g, 12, 6, 'w'); put(g, 11, 7, 'e'); put(g, 12, 7, 'w');
    put(g, 13, 9, 'd'); put(g, 12, 9, 'd');
    return g;
  }),
};

const BIRD: CritterArt = {
  pal: { O: '#1f3a6e', h: '#9ad8ff', m: '#4aa0ee', d: '#2a6cb8', w: '#f4fbff', e: '#2e2230', y: '#ffb02e' },
  frames: frames(1, () => {
    const g = grid16();
    poly(g, [[0.5, 10.5], [5, 8.5], [5, 11.5]], 'd'); // 尾巴
    poly(g, [[5.5, 8], [3.5, 1.5], [10.5, 6.5]], (x, y) => (x + y < 11 ? 'h' : 'm')); // 揚起的翅膀
    line(g, 6, 7, 5, 4, 'd');
    blob(g, 8.5, 9.5, 4.8, 3);
    blob(g, 8.5, 11, 3, 1.2, 'w', 'w', 'h');
    blob(g, 12, 7, 2.6, 2.4);
    put(g, 14, 7, 'y'); put(g, 15, 7, 'y'); put(g, 14, 8, 'y');
    put(g, 12, 6, 'e');
    return g;
  }),
};

const CHICKEN: CritterArt = {
  pal: { O: '#6a4a3a', h: '#ffffff', m: '#f2eef4', d: '#c4c0d6', r: '#e8402c', y: '#ffc23a', o: '#e88a20', e: '#2e2230' },
  frames: frames(2, (f) => {
    const g = grid16();
    // 腳
    for (const [x, up] of [[6, f === 1], [9, f === 0]] as [number, boolean][]) {
      line(g, x, 12, x, up ? 13 : 14, 'o'); put(g, x + 1, up ? 13 : 14, 'o');
    }
    poly(g, [[0.5, 5.5], [4.5, 7.5], [4.5, 11.5], [2, 10.5]], 'm'); // 尾羽
    line(g, 1, 6, 3, 9, 'd');
    blob(g, 7, 9, 4.7, 3.6);
    blob(g, 6.5, 9.5, 2.6, 1.7, 'm', 'd', 'd'); // 翅膀
    blob(g, f ? 11.5 : 11, f ? 6.5 : 5.5, 2.6, 2.6);
    const hy = f ? 1 : 0;
    for (const [x, y] of [[10, 2], [11, 2], [12, 2], [11, 1]]) put(g, x, y + hy, 'r'); // 雞冠
    put(g, 14, 5 + hy, 'y'); put(g, 14, 6 + hy, 'y'); put(g, 15, 5 + hy, 'y'); // 嘴
    put(g, 13, 7 + hy, 'r'); put(g, 13, 8 + hy, 'r'); // 肉垂
    put(g, 12, 5 + hy, 'e');
    return g;
  }),
};

const DUCK: CritterArt = {
  pal: { O: '#8a5a14', h: '#ffe680', m: '#ffd23c', d: '#e0a020', o: '#f08a20', q: '#c8620c', e: '#2e2230', w: '#fff6c8' },
  frames: frames(2, (f) => {
    const g = grid16();
    // 蹼腳
    if (f === 0) { rect(g, 4, 13, 7, 13, 'o'); line(g, 6, 11, 6, 12, 'o'); put(g, 9, 12, 'o'); put(g, 10, 12, 'o'); line(g, 9, 11, 9, 11, 'o'); }
    else { rect(g, 7, 13, 10, 13, 'o'); line(g, 9, 11, 9, 12, 'o'); put(g, 5, 12, 'o'); put(g, 6, 12, 'o'); put(g, 6, 11, 'o'); }
    poly(g, [[0.5, 6.5], [4.5, 8.5], [3, 10.5]], 'm'); // 翹尾巴
    blob(g, 6.5, 9.5, 5.4, 3.4);
    blob(g, 6, 9.6, 3, 1.8, 'm', 'd', 'd'); // 翅膀
    rect(g, 10, 6, 11, 8, 'm'); // 脖子
    blob(g, 11, 4.3, 2.9, 2.7);
    rect(g, 13, 5, 15, 5, 'o'); rect(g, 13, 6, 15, 6, 'q'); put(g, 15, 5, 'o'); // 寬扁嘴
    put(g, 12, 3, 'e'); put(g, 11, 2, 'h');
    return g;
  }),
};

const PIG: CritterArt = {
  pal: { O: '#7a3048', h: '#ffc4d0', m: '#f29bb0', d: '#cc6f8a', n: '#ffdce6', e: '#2e2230' },
  frames: frames(2, (f) => {
    const g = grid16();
    legs(g, [4, 6, 9, 11], 11, f, 'd');
    put(g, 1, 7, 'd'); put(g, 0, 6, 'd'); put(g, 1, 5, 'd'); put(g, 2, 5, 'd'); put(g, 2, 7, 'd'); // 捲尾巴
    blob(g, 7, 8.5, 5.5, 3.8);
    blob(g, 10.5, 8, 3.2, 3.1);
    poly(g, [[8, 4], [11.5, 4], [10, 6.5]], 'd'); put(g, 9, 5, 'm'); // 垂耳
    blob(g, 13.4, 8.8, 1.9, 1.7, 'n', 'n', 'm'); // 圓鼻頭
    put(g, 13, 9, 'd'); put(g, 14, 9, 'd');
    put(g, 11, 7, 'e');
    return g;
  }),
};

const SHEEP: CritterArt = {
  pal: { O: '#4a4660', h: '#ffffff', m: '#eef0f8', d: '#b8bede', f: '#6b5560', g: '#8a7480', e: '#fff6e8' },
  frames: frames(2, (f) => {
    const g = grid16();
    legs(g, [5, 7, 10, 12], 11, f, 'f');
    union(g, [[4.5, 8, 3.2, 3.2], [7.5, 6.5, 3.4, 3.2], [10.5, 8.2, 3.2, 3.2], [7.5, 9.5, 4.8, 2.6]], (x, y) => {
      const t = (x - 2) / 12 + (y - 4) / 8;
      return t < 0.55 ? 'h' : t < 1.05 ? 'm' : 'd';
    });
    put(g, 5, 7, 'd'); put(g, 8, 5, 'd'); put(g, 10, 8, 'd'); // 毛捲
    blob(g, 13.5, 7.2, 2.2, 2.7, 'g', 'f', 'f'); // 黑臉
    blob(g, 11.5, 5.4, 1.6, 0.9, 'f', 'f', 'f'); // 耳朵
    put(g, 14, 6, 'e'); put(g, 14, 9, 'g');
    union(g, [[12.5, 3.8, 2, 1.2]], () => 'h'); // 瀏海
    return g;
  }),
};

const BEAR: CritterArt = {
  pal: { O: '#4a2a18', h: '#c88a54', m: '#a8683c', d: '#7a4628', c: '#ecd0a0', e: '#2e2230' },
  frames: frames(2, (f) => {
    const g = grid16();
    legs(g, [3, 5, 8, 10], 11, f, 'd');
    rect(g, 4, 11, 4, 11, 'd'); rect(g, 9, 11, 9, 11, 'd'); rect(g, 6, 11, 6, 11, 'd'); rect(g, 11, 11, 11, 11, 'd');
    blob(g, 6.5, 8.5, 5.8, 4);
    blob(g, 9.5, 3.5, 1.6, 1.6); blob(g, 13.5, 3.5, 1.6, 1.6); // 圓耳朵
    put(g, 9, 4, 'c'); put(g, 14, 4, 'c');
    blob(g, 11.5, 6.6, 3.6, 3.3);
    blob(g, 13.2, 8, 2.1, 1.6, 'c', 'c', 'c');
    put(g, 14, 7, 'e'); put(g, 15, 7, 'e'); // 鼻子
    put(g, 10, 5, 'e'); put(g, 13, 5, 'e');
    return g;
  }),
};

const FROG: CritterArt = {
  pal: { O: '#1f4a28', h: '#9aea64', m: '#58b83c', d: '#368a30', b: '#dff4a8', w: '#ffffff', e: '#2e2230', p: '#f2808a' },
  frames: frames(2, (f) => {
    const g = grid16();
    const oy = f ? -1 : 0;
    // 後腿
    if (f) { rect(g, 0, 13, 3, 13, 'm'); rect(g, 12, 13, 15, 13, 'm'); line(g, 3, 12, 4, 11, 'm'); line(g, 12, 12, 11, 11, 'm'); }
    else { rect(g, 1, 12, 4, 13, 'm'); rect(g, 11, 12, 14, 13, 'm'); put(g, 1, 12, 'd'); put(g, 14, 12, 'd'); }
    blob(g, 8, 10 + oy, 6, 3.8);
    blob(g, 8, 11.5 + oy, 3.4, 1.8, 'b', 'b', 'b');
    blob(g, 5.5, 5.5 + oy, 2.2, 2.2, 'w', 'w', 'b'); blob(g, 10.5, 5.5 + oy, 2.2, 2.2, 'w', 'w', 'b'); // 凸眼睛
    put(g, 6, 6 + oy, 'e'); put(g, 7, 6 + oy, 'e'); put(g, 9, 6 + oy, 'e'); put(g, 10, 6 + oy, 'e');
    put(g, 6, 5 + oy, 'e'); put(g, 10, 5 + oy, 'e');
    line(g, 4, 9 + oy, 11, 9 + oy, 'd'); put(g, 3, 8 + oy, 'd'); put(g, 12, 8 + oy, 'd'); // 大嘴巴
    put(g, 4, 10 + oy, 'p'); put(g, 11, 10 + oy, 'p');
    return g;
  }),
};

const CAR: CritterArt = {
  pal: { O: '#4a1a28', h: '#ff7a68', m: '#e8402c', d: '#a82430', g: '#bfe6ff', G: '#7ab4e0', k: '#4a4a62', a: '#c8ccd8', y: '#ffe05a', s: '#8a8ea4' },
  frames: frames(2, (f) => {
    const g = grid16();
    const oy = f ? 0 : 0;
    // 車身與車廂
    poly(g, [[3.5, 8], [5, 4.5], [10.5, 4.5], [12.5, 8]], 'm');
    poly(g, [[5, 5.2], [6.7, 5.2], [6.7, 7.8], [4.2, 7.8]], 'g'); // 後窗
    poly(g, [[7.7, 5.2], [10, 5.2], [11.5, 7.8], [7.7, 7.8]], 'g'); // 前窗
    put(g, 5, 6, 'G'); put(g, 8, 6, 'G');
    rect(g, 0, 8 + oy, 15, 11 + oy, 'm');
    rect(g, 0, 8 + oy, 15, 8 + oy, 'h'); rect(g, 0, 11 + oy, 15, 11 + oy, 'd');
    put(g, 15, 9 + oy, 'y'); put(g, 14, 9 + oy, 'y'); put(g, 0, 9 + oy, 'd'); // 車燈
    rect(g, 7, 9 + oy, 8, 9 + oy, 'd'); // 車門把
    // 輪子
    for (const cx of [4.5, 11.5]) {
      blob(g, cx, 12, 2.5, 2.5, 'k', 'k', 'k');
      put(g, cx - 0.5, 12, 'a');
      if (f) { put(g, cx - 1.5, 11, 'a'); put(g, cx + 0.5, 13, 'a'); put(g, cx + 0.5, 11, 'a'); put(g, cx - 1.5, 13, 'a'); }
      else { put(g, cx - 0.5, 11, 'a'); put(g, cx - 0.5, 13, 'a'); put(g, cx - 1.5, 12, 'a'); put(g, cx + 0.5, 12, 'a'); }
    }
    return g;
  }),
};

export const ANIMAL_ART: Record<string, CritterArt> = {
  'ㄇㄠ': CAT, 'ㄍㄡ': DOG, 'ㄩ': FISH, 'ㄋㄧㄠ': BIRD, 'ㄐㄧ': CHICKEN, 'ㄧㄚ': DUCK, 'ㄓㄨ': PIG,
  'ㄧㄤ': SHEEP, 'ㄒㄩㄥ': BEAR, 'ㄨㄚ': FROG, 'ㄔㄜ': CAR,
};
