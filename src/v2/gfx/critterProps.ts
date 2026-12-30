// 小物（prop）、飄浮物（floater）與九種特效小圖。16×16 場景貼圖、12×12 特效。
import { ellipse, line, put, rect } from './draw';
import { blob, done, grid12, grid16, poly, tilted, union } from './critterKit';
import type { CritterArt, FxArt } from './critterKit';
import { hash } from './draw';

const one = (rows: string[]): string[][] => [rows];

const FLOWER: CritterArt = {
  pal: { O: '#6a2a4a', h: '#ffc0e0', m: '#ff86bc', d: '#d8508c', y: '#ffe040', Y: '#e0a020', s: '#4aa03c', S: '#2e7a30', l: '#78d058' },
  frames: one((() => {
    const g = grid16();
    line(g, 8, 9, 8, 15, 's'); line(g, 9, 9, 9, 15, 'S');
    tilted(g, 5.5, 12, 2.6, 1.3, -0.5, (u) => (u < 0 ? 'l' : 's')); tilted(g, 11.5, 11, 2.6, 1.3, 0.5, (u) => (u < 0 ? 's' : 'S'));
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      tilted(g, 8 + Math.cos(a) * 3.2, 5.5 + Math.sin(a) * 3.2, 2.4, 1.8, a, (u, v) => (u < -0.2 && v < 0.2 ? 'h' : u > 0.4 ? 'd' : 'm'));
    }
    blob(g, 8, 5.5, 1.8, 1.8, 'y', 'y', 'Y');
    return done(g);
  })()),
};

const TREE: CritterArt = {
  pal: { O: '#1e3a24', h: '#8ee060', m: '#4aa844', d: '#2c7a38', t: '#b07a44', T: '#7a4c28', r: '#e84c3c' },
  frames: one((() => {
    const g = grid16();
    poly(g, [[6.5, 8], [9.5, 8], [10.5, 15.5], [5.5, 15.5]], (x) => (x < 8 ? 't' : 'T')); // 樹幹
    rect(g, 5, 15, 10, 15, 'T');
    union(g, [[8, 4.5, 4.6, 3.6], [4.5, 7, 3.5, 3], [11.5, 7, 3.5, 3], [8, 8, 4, 2.4]], (x, y) => {
      const t = (x - 3) / 10 + (y - 1) / 9;
      return t < 0.55 ? 'h' : t < 1.05 ? 'm' : 'd';
    });
    for (const [x, y] of [[6, 4], [10, 6], [4, 7], [12, 8]]) put(g, x, y, 'h');
    for (const [x, y] of [[8, 8], [5, 9], [11, 9]]) put(g, x, y, 'd');
    put(g, 7, 6, 'r'); put(g, 11, 4, 'r'); // 小蘋果
    return done(g);
  })()),
};

const GRASS: CritterArt = {
  pal: { O: '#1e4a22', h: '#a8ee70', m: '#5cb83c', d: '#348a30', y: '#ffe040', w: '#ffffff', e: '#8a5a30', E: '#b88a54' },
  frames: one((() => {
    const g = grid16();
    ellipse(g, 8, 14.6, 6.5, 1.1, (x) => (x < 7 ? 'E' : 'e')); // 土
    // 五片葉子：底寬 2、往不同方向彎的尖葉
    const blades: [number, number, number][] = [[2, 3, 6], [5, 4, 2], [7, 7.5, 0.5], [9, 11, 3], [11, 13.5, 7]];
    for (const [bx, tx, ty] of blades) {
      poly(g, [[bx, 14.5], [bx + 2.2, 14.5], [tx + 0.5, ty]], (x, y) => (x <= bx + (tx - bx) * ((14.5 - y) / (14.5 - ty)) + 0.6 ? (y < 8 ? 'h' : 'm') : 'd'));
    }
    put(g, 8, 4, 'y'); put(g, 8, 3, 'y'); put(g, 7, 3, 'w'); put(g, 9, 3, 'w'); // 小白花
    return done(g);
  })()),
};

const CLOUD: CritterArt = {
  pal: { O: '#5a78a8', h: '#ffffff', m: '#e6f0ff', d: '#b4ccee', e: '#4a5a8a', p: '#ffb0c0' },
  frames: one((() => {
    const g = grid16();
    union(g, [[4.5, 9.5, 3.4, 3], [8.5, 7, 4.2, 4], [12, 9.5, 3.4, 3], [8, 10.5, 6.5, 2.6]], (x, y) => {
      const t = (x - 1) / 14 + (y - 3) / 10;
      return t < 0.6 ? 'h' : t < 1.05 ? 'm' : 'd';
    });
    put(g, 6, 9, 'e'); put(g, 10, 9, 'e'); put(g, 8, 10, 'e'); put(g, 5, 10, 'p'); put(g, 11, 10, 'p');
    return done(g);
  })()),
};

const STAR: CritterArt = {
  pal: { O: '#9a5a10', h: '#fff4a0', m: '#ffd23a', d: '#e8a020', e: '#6a3a10', p: '#ff9aa8' },
  frames: one((() => {
    const g = grid16();
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 3.4 : 7.6;
      pts.push([8 + Math.cos(a) * r, 8.6 + Math.sin(a) * r]);
    }
    poly(g, pts, (x, y) => { const t = (x - 8) / 8 + (y - 8.6) / 8; return t < -0.2 ? 'h' : t < 0.25 ? 'm' : 'd'; });
    put(g, 7, 8, 'e'); put(g, 9, 8, 'e'); put(g, 8, 10, 'e'); put(g, 6, 9, 'p'); put(g, 10, 9, 'p');
    return done(g);
  })()),
};

const MOON: CritterArt = {
  pal: { O: '#8a6a18', h: '#fff6b0', m: '#ffe068', d: '#e0b038', e: '#8a5a18', p: '#ffb0a0' },
  frames: one((() => {
    const g = grid16();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const a = ((x - 7) / 7) ** 2 + ((y - 8) / 7) ** 2 <= 1;
      const b = ((x - 11.5) / 6) ** 2 + ((y - 6.5) / 5.8) ** 2 <= 1;
      if (a && !b) put(g, x, y, x + y < 13 ? 'h' : x + y < 19 ? 'm' : 'd');
    }
    put(g, 4, 7, 'e'); put(g, 4, 8, 'e'); put(g, 5, 11, 'd'); put(g, 4, 10, 'p');
    return done(g);
  })()),
};

const BOAT: CritterArt = {
  pal: { O: '#2a3a5a', h: '#ffffff', m: '#e8ecf6', d: '#b8c0d8', t: '#b07a44', T: '#7a4c28', r: '#e84c3c', b: '#4a9ae8', l: '#9ad4ff', k: '#5a3a1c' },
  frames: one((() => {
    const g = grid16();
    line(g, 8, 2, 8, 10, 'k');
    poly(g, [[8.7, 2.5], [14.2, 9.4], [8.7, 9.4]], (x, y) => (x + y < 17 ? 'h' : 'm')); // 大帆
    poly(g, [[7.4, 4], [3, 9.4], [7.4, 9.4]], (x) => (x < 5 ? 'm' : 'd')); // 小帆
    put(g, 9, 1, 'r'); put(g, 10, 1, 'r'); put(g, 9, 2, 'r'); // 旗子
    poly(g, [[1.5, 10], [14.5, 10], [12, 13], [4, 13]], (x, y) => (y < 11 ? 't' : 'T'));
    rect(g, 1, 10, 14, 10, 'h');
    put(g, 6, 11, 'h'); put(g, 9, 11, 'h'); // 舷窗
    for (const x of [0, 3, 6, 9, 12]) { put(g, x, 14, 'l'); put(g, x + 1, 14, 'b'); put(g, x + 1, 15, 'b'); put(g, x + 2, 15, 'l'); }
    return done(g);
  })()),
};

const BALL: CritterArt = {
  pal: { O: '#3a3a6a', r: '#ff5a48', R: '#c4303c', y: '#ffd83a', Y: '#d8a020', b: '#4a9aee', B: '#2c68b8', w: '#ffffff', W: '#c8d0e8' },
  frames: one((() => {
    const g = grid16();
    ellipse(g, 8, 8, 6.5, 6.5, (x, y) => {
      const a = Math.atan2(y - 8, x - 8) + Math.PI; // 0..2π
      const sec = Math.floor((a / (2 * Math.PI)) * 6) % 6;
      const base = ['r', 'w', 'b', 'y', 'r', 'w'][sec];
      const shadow = (x - 8) / 6.5 + (y - 8) / 6.5 > 0.55;
      return shadow ? ({ r: 'R', w: 'W', b: 'B', y: 'Y' } as Record<string, string>)[base] : base;
    });
    put(g, 5, 4, 'w'); put(g, 4, 5, 'w'); put(g, 6, 3, 'w'); // 高光
    put(g, 8, 8, 'w'); put(g, 8, 7, 'Y'); put(g, 8, 9, 'Y');
    return done(g);
  })()),
};

const BELL: CritterArt = {
  pal: { O: '#7a4a10', h: '#fff0a0', m: '#ffcf3a', d: '#d89a20', D: '#a8680c', k: '#8a5a1c' },
  frames: one((() => {
    const g = grid16();
    ellipse(g, 8, 2.5, 1.8, 1.6, () => 'D'); put(g, 8, 2, '.'); // 吊環
    for (let y = 3; y <= 12; y++) {
      const half = y < 5 ? 3 + (y - 3) : y < 10 ? 4 + (y - 5) * 0.5 : 6.5 + (y - 10) * 0.4;
      for (let x = 0; x < 16; x++) {
        if (Math.abs(x + 0.5 - 8) <= half) put(g, x, y, x < 6 ? 'h' : x < 9 ? 'm' : x < 12 ? 'd' : 'D');
      }
    }
    rect(g, 2, 13, 13, 13, 'D'); rect(g, 3, 13, 5, 13, 'd');
    put(g, 5, 5, 'h'); put(g, 5, 7, 'h'); put(g, 6, 9, 'h');
    blob(g, 8, 14.2, 1.6, 1.3, 'm', 'd', 'D'); // 舌
    return done(g);
  })()),
};

const UMBRELLA: CritterArt = {
  pal: { O: '#4a2a4a', r: '#f0485c', R: '#b0304a', w: '#fff4f4', W: '#d4c0d8', k: '#7a5a3a', s: '#b8b8c8' },
  frames: one((() => {
    const g = grid16();
    // 傘面半圓＋波浪下緣，紅白相間
    for (let y = 1; y <= 8; y++) for (let x = 0; x < 16; x++) {
      const dx = (x + 0.5 - 8) / 7.5, dy = (y + 0.5 - 8.5) / 7;
      if (dx * dx + dy * dy <= 1 && y <= 8) {
        const panel = Math.floor((x + 0.5) / 3.2) % 2;
        const dark = x + y > 14 ? 1 : 0;
        put(g, x, y, panel ? (dark ? 'W' : 'w') : (dark ? 'R' : 'r'));
      }
    }
    for (const x of [1, 4, 7, 10, 13]) { put(g, x, 9, x % 2 ? 'w' : 'r'); put(g, x + 1, 9, x % 2 ? 'w' : 'r'); }
    put(g, 8, 0, 's');
    line(g, 8, 9, 8, 13, 'k'); line(g, 8, 13, 7, 14, 'k'); put(g, 6, 14, 'k'); // 傘柄 J
    return done(g);
  })()),
};

const EGG: CritterArt = {
  pal: { O: '#7a5a30', h: '#fffaf0', m: '#f6e4c0', d: '#d8bc88', s: '#c89858' },
  frames: one((() => {
    const g = grid16();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = (y + 0.5 - 8.4) / 6.9; // -1 頂 .. 1 底
      if (Math.abs(v) > 1) continue;
      const half = 5.2 * Math.sqrt(1 - v * v) * (1 + 0.14 * v);
      if (Math.abs(x + 0.5 - 8) > half) continue;
      const t = ((x + 0.5 - 8) / 5 + v) / 2;
      put(g, x, y, t < -0.25 ? 'h' : t < 0.25 ? 'm' : 'd');
    }
    for (const [x, y] of [[6, 6], [10, 5], [10, 10], [6, 11], [8, 8], [5, 9], [9, 12]]) put(g, x, y, 's');
    return done(g);
  })()),
};

const MELON: CritterArt = {
  pal: { O: '#1a4a24', h: '#78d860', m: '#3fa84a', d: '#1f6a38', s: '#2a8a3e', g: '#4a3a1c', l: '#a8e870' },
  frames: one((() => {
    const g = grid16();
    ellipse(g, 8, 9, 6.8, 5.6, (x, y) => {
      const stripe = Math.sin(Math.atan2(x - 8, y - 2.5) * 10) > 0.0;
      const t = ((x - 8) / 6.8 + (y - 9) / 5.6) / 2;
      if (stripe) return 'd';
      return t < -0.2 ? 'l' : 'h';
    });
    rect(g, 8, 2, 8, 3, 'g'); put(g, 9, 2, 'g'); // 蒂頭
    put(g, 5, 6, 'h'); put(g, 4, 7, 'h');
    return done(g);
  })()),
};

const CANDY: CritterArt = {
  pal: { O: '#7a2a5a', h: '#ffb8e0', m: '#ff6eb4', d: '#d03c8c', w: '#ffffff', y: '#ffe05a', c: '#9ae8ff', C: '#5ab8e8' },
  frames: one((() => {
    const g = grid16();
    poly(g, [[0.5, 4.5], [5, 7.5], [5, 9.5], [0.5, 12.5], [2, 8.5]], (x, y) => (y < 8 ? 'c' : 'C')); // 左包裝紙
    poly(g, [[15.5, 4.5], [11, 7.5], [11, 9.5], [15.5, 12.5], [14, 8.5]], (x, y) => (y < 8 ? 'c' : 'C')); // 右包裝紙
    blob(g, 8, 8.5, 4.2, 4.2, 'h', 'm', 'd');
    for (let i = -4; i <= 4; i++) { put(g, 8 + i, 8 + Math.round(i * 0.5) - 1 + 1, ((i + 8) % 3 === 0) ? 'w' : 'w'); }
    put(g, 6, 6, 'w'); put(g, 5, 7, 'w'); put(g, 10, 11, 'w');
    put(g, 3, 8, 'y'); put(g, 13, 8, 'y'); // 閃光
    return done(g);
  })()),
};

export const PROP_ART: Record<string, CritterArt> = {
  'ㄏㄨㄚ': FLOWER, 'ㄕㄨ': TREE, 'ㄘㄠ': GRASS, 'ㄩㄣ': CLOUD, 'ㄒㄧㄥ': STAR, 'ㄩㄝ': MOON,
  'ㄔㄨㄢ': BOAT, 'ㄑㄧㄡ': BALL, 'ㄓㄨㄥ': BELL, 'ㄙㄢ': UMBRELLA, 'ㄉㄢ': EGG, 'ㄍㄨㄚ': MELON, 'ㄊㄤ': CANDY,
};

// ── 特效小圖（12×12 以內）────────────────────────────────────
const fx = (pal: FxArt['pal'], draw: (g: ReturnType<typeof grid12>) => void): FxArt => {
  const g = grid12(); draw(g); return { rows: done(g), pal };
};

export const FX_PROPS: Record<string, FxArt> = {
  heart: fx({ O: '#7a1a3a', h: '#ff9ab8', r: '#f0405c', d: '#c02a4a' }, (g) => {
    ['..rrr..rrr..', '.rhhrrrrrrr.', '.rhrrrrrrdr.', '.rrrrrrrrdr.', '..rrrrrrdr..', '...rrrrdr...', '....rrdr....', '.....rr.....'].forEach((r, i) => [...r].forEach((c, x) => c !== '.' && put(g, x, i + 1, c)));
  }),
  splash: fx({ O: '#1c4a8a', h: '#e0f4ff', b: '#58b0f0', d: '#2e80d0' }, (g) => {
    poly(g, [[6, 1.5], [8.5, 6], [3.5, 6]], 'b'); blob(g, 6, 6, 2.6, 2.4, 'h', 'b', 'd');
    for (const [x, y] of [[1, 3], [10, 3], [2, 5], [9, 5], [0, 6], [11, 6]]) put(g, x, y, 'b');
    put(g, 5, 4, 'h'); line(g, 1, 9, 10, 9, 'b'); line(g, 2, 10, 9, 10, 'd');
  }),
  petal: fx({ O: '#8a2a5a', h: '#ffe0ee', m: '#ff9ac4', d: '#e060a0' }, (g) => {
    tilted(g, 6, 6, 4.4, 2.6, -0.7, (u, v) => (u < -0.3 && v < 0.2 ? 'h' : u > 0.5 ? 'd' : 'm'));
    put(g, 3, 8, 'd');
  }),
  leaf: fx({ O: '#1e4a22', h: '#a8ee70', m: '#5cb83c', d: '#348a30' }, (g) => {
    tilted(g, 6, 6, 4.6, 2.6, 0.7, (u, v) => (Math.abs(v) < 0.18 ? 'd' : v < 0 ? 'h' : 'm'));
    line(g, 2, 10, 3, 9, 'd');
  }),
  rain: fx({ O: '#2a4a8a', h: '#d8f0ff', b: '#6ab4ee', d: '#3a80cc' }, (g) => {
    for (const [cx, cy] of [[4, 4], [8, 8]]) {
      poly(g, [[cx, cy - 2.6], [cx + 1.9, cy + 0.4], [cx - 1.9, cy + 0.4]], 'b');
      blob(g, cx, cy + 1, 1.9, 1.7, 'h', 'b', 'd');
    }
  }),
  sparkle: fx({ O: '#b87a10', h: '#ffffff', m: '#ffe65a', d: '#ffc030' }, (g) => {
    poly(g, [[6, 0.5], [7.3, 4.7], [11.5, 6], [7.3, 7.3], [6, 11.5], [4.7, 7.3], [0.5, 6], [4.7, 4.7]], (x, y) => (Math.abs(x - 5.5) + Math.abs(y - 5.5) < 2.2 ? 'h' : x + y < 11 ? 'm' : 'd'));
  }),
  note: fx({ O: '#3a2a7a', h: '#c8b0ff', m: '#7a52e0', d: '#5a38b8' }, (g) => {
    blob(g, 4, 9, 2.5, 2, 'h', 'm', 'd');
    line(g, 6, 9, 6, 2, 'd'); line(g, 7, 9, 7, 2, 'm');
    poly(g, [[7, 2], [10.5, 4.5], [10.5, 6.5], [7, 4.5]], 'm');
  }),
  bubble: fx({ O: '#3a78b0', h: '#ffffff', b: '#9ad4ff', l: '#e0f4ff' }, (g) => {
    ellipse(g, 6, 6, 4.4, 4.4, (x, y) => (((x - 6) ** 2 + (y - 6) ** 2) > 13.5 ? 'b' : 'l'));
    put(g, 4, 4, 'h'); put(g, 4, 5, 'h'); put(g, 5, 3, 'h');
  }),
  puff: fx({ O: '#6a78b0', h: '#ffffff', m: '#ffffff', d: '#d4def6' }, (g) => {
    union(g, [[3.5, 7, 2.6, 2.4], [6.5, 5.2, 3, 2.8], [9, 7.5, 2.4, 2.2], [6, 8, 4.5, 1.8]], (x, y) => ((x - 1) / 10 + (y - 2) / 8 < 0.8 ? 'h' : 'd'));
  }),
};
