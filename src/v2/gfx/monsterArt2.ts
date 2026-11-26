// 聖劍傳說 2 風格的怪物像素圖（程式畫，沒有圖檔）。Q 版：頭大身小、眼睛＋小嘴、深色調輪廓（不用純黑）、光源左上。
// 一般怪物 16×16、頭目 24×24，腳底貼著最下面一列。深灰剪影由 textures.ts 用 ensureGrey 產生，所以每隻的外形都要有自己的特徵。
import Phaser from 'phaser';
import { drawPixels } from './pixelArt';
import type { Palette } from './pixelArt';

/** 把一段字串置中補成固定寬度（只是讓對稱的列好寫）。 */
const c = (s: string, w = 16): string => {
  const l = Math.floor((w - s.length) / 2);
  return '.'.repeat(l) + s + '.'.repeat(w - s.length - l);
};
/** 靠左補成固定寬度（不對稱的列用）。 */
const L = (s: string, w = 16): string => s + '.'.repeat(w - s.length);

const FACE = { e: '#2a1a30', w: '#ffffff', m: '#b03a4a', c: '#ff9aa8' } as const;
type Art = { rows: string[]; pal: Palette };

// ───────── 馬（長耳、鬃毛、長嘴巴、四隻蹄）─────────
const HORSE_PAL: Palette = {
  ...FACE, O: '#5a3320', a: '#c98a4a', A: '#eeb97a', d: '#96602e', M: '#5a3420', n: '#f6dcb6', k: '#7a4a2a', H: '#3e2616',
};
const HORSE = [
  c('OO........OO'),
  c('OAO.OOOO.OaO'),
  c('OAdOOMMOOdaO'),
  c('OAAAMMMMaaaadO'),
  c('OAAaaMMaaaaadO'),
  c('OAaweaaaaweadO'),
  c('OAaeeaaaaeeadO'),
  c('OAnnnnnnnndO'),
  c('Onnkn' + 'nnnknnO'),
  c('OdnnmmnndO'),
  c('OAaaaaaaaadO'),
  c('OAaaaaaaaadO'),
  c('OAaaaaaaaddO'),
  c('OaaO....OaaO'),
  c('OaaO....OaaO'),
  c('OHHO....OHHO'),
];

// ───────── 媽媽（髮髻、圍裙裙擺）─────────
const MOM_PAL: Palette = {
  ...FACE, O: '#5a2a2a', h: '#b8703c', H: '#7e4424', L: '#e0a060', s: '#ffddb8', t: '#e8a67e',
  D: '#ea6a8a', d: '#b83e66', A: '#fff2dc', S: '#e8d4b4',
};
const MOM = [
  c('OOOO'),
  c('OLhhHO'),
  c('OhhhHO'),
  c('OOLhhhhhhhhHOO'),
  c('OLhhhhhhhhhhHO'),
  c('OhhhhssssssHHO'),
  c('OhswessssweshO'),
  c('Ohs' + 'ee' + 'ssss' + 'ee' + 'shO'),
  c('OsccssmmssccsO'),
  c('OOtsssssstOO'),
  c('OLDDDDDDdO'),
  c('OsODAAAADOsO'),
  c('OLDDAAAADDdO'),
  c('OLDDAAAAADDdO'),
  c('OLDDDSAAASDDDdO'),
  c('OOOOOOOOOOOOOO'),
];

// ───────── 爸爸（大草帽、八字鬍、吊帶褲）─────────
const DAD_PAL: Palette = {
  ...FACE, O: '#4a3018', y: '#f2d070', Y: '#c49a38', B: '#d84a3a', s: '#ffddb8', t: '#e8a67e',
  r: '#f2786a', R: '#d84a3a', q: '#a62e2a', u: '#4a78c8', b: '#7aa4ee', z: '#2e4e92', k: '#6a4228', M: '#6a4228',
};
const DAD = [
  c('OOOOOO'),
  c('OyyyyyyO'),
  c('OyBBBBBByO'),
  c('OyyyyyyyyyyO'),
  c('OOyyyyyyyyyyyyOO'),
  c('OYYYYYYYYYYYYO'),
  c('Os' + 'we' + 'ssss' + 'we' + 'sO'),
  c('Os' + 'ee' + 'ssss' + 'ee' + 'sO'),
  c('OscMMMMMMcsO'),
  c('OOtsmmstOO'),
  c('OrRRRRRRRRqO'),
  c('OsOubuuuuuzOsO'),
  c('OsOuuuuuuuzOsO'),
  c('OuuuzOOuuuzO'),
  c('OuuuzOOuuuzO'),
  c('OkkkkOOkkkkO'),
];

// ───────── 8（兩個疊起來的圓、腰細細的）─────────
const EIGHT_PAL: Palette = { ...FACE, q: '#f4faff', O: '#1c3a6a', a: '#4aa8f0', A: '#9ad6ff', d: '#2a6cb8', y: '#ffe070' };
const EIGHT = [
  c('OOOOOO'),
  c('OAAAaaadO'),
  c('OAAaaaaaadO'),
  c('OA' + 'we' + 'aa' + 'we' + 'adO'),
  c('OA' + 'ee' + 'aa' + 'ee' + 'adO'),
  c('OAc' + 'amma' + 'cdO'),
  c('OAaaaaaadO'),
  c('OAaaadO'),
  c('OAaadO'),
  c('OAAaaaaaaddO'),
  c('OAaa' + 'qqqq' + 'aadO'),
  c('OAaa' + 'q' + 'aa' + 'q' + 'aadO'),
  c('OAaa' + 'qqqq' + 'aadO'),
  c('OAaa' + 'q' + 'aa' + 'q' + 'addO'),
  c('OAdd' + 'qqqq' + 'dddO'),
  c('OOOOOOOOOO'),
];

// ───────── 紅蘿蔔（拔：頭頂綠葉、尖尖的身體）─────────
const CARROT_PAL: Palette = {
  ...FACE, O: '#7a3410', a: '#f08a2a', A: '#ffb860', d: '#c25a14', G: '#4caf3a', g: '#8be06a', N: '#25702a',
};
const CARROT = [
  c('Ng..gN..Ng'),
  c('NgGNgGNgGN'),
  c('OgGOgGOgGO'),
  c('OOGgGgOO'),
  c('OAAaaaaaaddO'),
  c('OAweaaaawedO'),
  c('OAeeaaaaeedO'),
  c('OAcaammaacdO'),
  c('OAaaadaaaddO'),
  c('OAaaaaaaddO'),
  c('OAaadaaddO'),
  c('OAaaaaddO'),
  c('OAaadO'),
  c('OaddO'),
  c('OdO'),
  c('O'),
];

// ───────── 圍巾（帕：一圈圍著臉、兩條長長的尾巴與流蘇）─────────
const SCARF_PAL: Palette = {
  ...FACE, O: '#6a1a30', a: '#e84a5a', A: '#ff8a94', d: '#b02a44', y: '#f6d060', Y: '#b8902a',
};
const SCARF = [
  c('OOOOOOOOOO'),
  c('OAAAAAAAAddO'),
  c('OAAaaaaaaaaddO'),
  c('OAAweaaaaweadO'),
  c('OAAeeaaaaeeadO'),
  c('OAAcaaammaacdO'),
  c('OAAaaaaaaaaadO'),
  c('OOddddddddddOO'),
  c('..OAadO..OAadO..'),
  c('..OAadO..OAadO..'),
  c('..OyyyO..OyyyO..'),
  c('..OAadO..OAadO..'),
  c('..OAadO..OYyYO..'),
  c('..OyyyO.........'),
  c('..OYyYO.........'),
  c('...Y.Y.Y........'),
];

// ───────── 毛毛蟲（爬：左邊大頭＋觸角，後面一節一節拱起來）─────────
const WORM_PAL: Palette = {
  ...FACE, O: '#2a5a1a', a: '#7ed348', A: '#b8f070', d: '#4a9a2a', T: '#e8509a', f: '#f6d060',
};
const WORM = [
  '.OO..OO.........',
  '..O..O..........',
  '..OOOOOOO.......',
  '.OAAAaaaaO......',
  '.OAweawedO......',
  '.OAeeaeedO..OOO.',
  '.OAcammcdO.OaaO.',
  '.OAaaaaadO.OAadO',
  '.OAaaaaddOOaaddO',
  '..OOOddddOOaddO.',
  '..OaaO.OaaO.OaaO',
  '..OOOO.OOOO.OOOO',
];

// ───────── 頭髮（髮：亂亂的大髮團，頭頂尖尖、兩邊披下長髮）─────────
const HAIR_PAL: Palette = {
  ...FACE, O: '#2a1a3a', a: '#6a4430', A: '#a87450', d: '#3e2618', s: '#ffddb8', t: '#e8a67e',
};
const HAIR = [
  '..O...O..O...O..',
  '.OAO.OAOOAO.OAO.',
  '.OAAOAAaaAAOAaO.',
  'OAAAAAaaaaaaaadO',
  'OAAAaaaaaaaaaadO',
  'OAAaaaaaaaaaaddO',
  'OAAOssssssssOadO',
  'OAAO' + 'swesswes' + 'OadO',
  'OAAO' + 'seessees' + 'OadO',
  'OAAOcssmmsscOadO',
  'OAAO' + 'tsssssst' + 'OadO',
  'OAAaOOOOOOOOaadO',
  'OAAaO......OaddO',
  'OAaaO......OaadO',
  'OaaO........OadO',
  '.OO..........OO.',
];

// ───────── 頭目：霧團（24×24，用圓疊起來畫成蓬蓬的雲，再貼上臉）─────────
const BOSS_PAL: Palette = {
  ...FACE, O: '#3a2a5a', a: '#a89ad0', A: '#d8ceff', d: '#7a68a8', D: '#54457e', p: '#8a58c0', q: '#f0f0ff',
};
const BOSS_CIRCLES: [number, number, number][] = [
  [12, 7, 6], [6.5, 10.5, 5], [17.5, 10.5, 5], [12, 13, 9.5], [4.5, 16, 3.6], [19.5, 16, 3.6],
  [5, 20.5, 3], [11, 21, 2.6], [16, 21, 2.6], [20, 20.5, 3],
];
function bossRows(): string[] {
  const W = 24, H = 24;
  const inside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < W && y < H &&
    BOSS_CIRCLES.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r);
  const g: string[][] = [];
  for (let y = 0; y < H; y++) {
    const r: string[] = [];
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) { r.push('.'); continue; }
      if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) { r.push('O'); continue; }
      const light = !inside(x - 2, y - 2) || !inside(x - 2, y) || !inside(x, y - 2) || !inside(x - 3, y - 3);
      const dark = !inside(x + 2, y + 2) || !inside(x + 2, y) || !inside(x, y + 2);
      const dark2 = !inside(x + 1, y + 1) || !inside(x + 3, y + 3) || !inside(x, y + 3);
      r.push(dark ? 'D' : light ? 'A' : dark2 ? 'd' : 'a');
    }
    g.push(r);
  }
  const put = (x: number, y: number, s: string) => { [...s].forEach((ch, i) => { g[y][x + i] = ch; }); };
  // 兩顆大眼睛（白底、大黑瞳、左上高光）
  const EYE = ['.qqqq.', 'qqeeqq', 'qeewqq', 'qeeeeq', 'qqeeqq', '.qqqq.'];
  for (const ex of [5, 13]) EYE.forEach((r, i) => put(ex, 9 + i, r));
  // 臉頰與小嘴（露出兩顆小尖牙）
  put(4, 15, 'cc'); put(18, 15, 'cc');
  put(9, 16, 'mmmmmm'); put(10, 17, 'qmmq');
  return g.map((r) => r.join(''));
}

export const MONSTER_ART: Record<string, Art> = {
  v2_mon_horse: { rows: HORSE, pal: HORSE_PAL },
  v2_mon_mom: { rows: MOM, pal: MOM_PAL },
  v2_mon_dad: { rows: DAD, pal: DAD_PAL },
  v2_mon_eight: { rows: EIGHT, pal: EIGHT_PAL },
  v2_mon_carrot: { rows: CARROT, pal: CARROT_PAL },
  v2_mon_scarf: { rows: SCARF, pal: SCARF_PAL },
  v2_mon_worm: { rows: WORM, pal: WORM_PAL },
  v2_mon_hair: { rows: HAIR, pal: HAIR_PAL },
  v2_mon_boss: { rows: bossRows(), pal: BOSS_PAL },
};

/** 把列表補成固定尺寸：每列補到同寬、列數補到 h（腳底貼著最下面一列）。 */
export function fitMonster(rows: string[], w: number, h: number): string[] {
  const out = rows.map((r) => (r.length >= w ? r.slice(0, w) : r + '.'.repeat(w - r.length)));
  const blank = '.'.repeat(w);
  while (out.length && out[out.length - 1] === blank) out.pop();
  while (out.length > h && out[0] === blank) out.shift();
  while (out.length < h) out.unshift(blank);
  return out.slice(-h);
}

export const monsterSize = (key: string): number => (key === 'v2_mon_boss' ? 24 : 16);

/** Boot 階段呼叫一次：產生所有怪物的彩色貼圖（灰色剪影由 textures.ts 另外產生）。 */
export function prepareMonsters(scene: Phaser.Scene): void {
  for (const [key, a] of Object.entries(MONSTER_ART)) {
    const s = monsterSize(key);
    drawPixels(scene, key, fitMonster(a.rows, s, s), a.pal);
  }
}
