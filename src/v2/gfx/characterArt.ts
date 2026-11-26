// 聖劍傳說 2 風格的主角與夥伴像素圖（程式畫，沒有圖檔）。Q 版：頭大身小、深色調輪廓（不用純黑）、光源左上。
// 玩家 16×24（腳底對齊格底）；夥伴 16×16，造型取自一代的波波（粉紅小惡魔）、摸摸（水母泡泡）、坡坡（貓與火尾）。
import Phaser from 'phaser';
import { drawPixels } from './pixelArt';
import type { Palette } from './pixelArt';

/** 把幾段字串接成一列（只是讓人看得出各段寬度）。 */
const row = (...parts: string[]): string => parts.join('');

const PLAYER_PAL: Palette = {
  O: '#3b2438', // 輪廓（深紫褐）
  h: '#e8964a', r: '#b9622c', R: '#7c3f26', // 頭髮：亮／基／暗
  s: '#ffddb8', t: '#e8a67e', // 皮膚：基／暗
  c: '#f58f80', m: '#c4524c', // 腮紅、嘴
  e: '#2c1d33', w: '#ffffff', // 眼睛
  l: '#8cc8ff', b: '#4f93e6', d: '#2f5fb4', // 上衣：亮／基／暗
  k: '#6b3f2a', // 腰帶、靴子
  p: '#d6a65e', q: '#a37a3e', // 褲子：基／暗
};

// ───────── 玩家：頭 14 列＋身體 10 列＝24 列 ─────────
const HEAD_DOWN = [
  '.......OO.......',
  '....OOOhrOOO....',
  '..OOhhhhhrrrOO..',
  '.OhhhhhhhhrrrrO.',
  '.OhhhhhhhhhrrrO.',
  'OhhhhhhhhhhhrrrO',
  'OhhhrrhhhrrrrrrO',
  row('Ohr', 'ssssssssss', 'rRO'),
  row('Or', 'ssssssssssss', 'tO'),
  row('Or', 'ss', 'we', 'ssss', 'we', 'ss', 'tO'),
  row('Or', 'ss', 'ee', 'ssss', 'ee', 'ss', 'tO'),
  row('Or', 's', 'cc', 'ss', 'mm', 'ss', 'cc', 's', 'tO'),
  row('..Ot', 'ssssssss', 'tO..'),
  '...OOOOOOOOOO...',
];

const HEAD_UP = [
  '.......OO.......',
  '....OOOhrOOO....',
  '..OOhhhhhrrrOO..',
  '.OhhhhhhhhrrrrO.',
  '.OhhhhhhhhhrrrO.',
  'OhhhhhhhhhhhrrrO',
  'OhhhhhhhhhhrrrrO',
  'OhhhhhhhrrrrrrrO',
  'OhhhhhhrrrrrrrrO',
  'OrhhhrrrrrrrrrrO',
  'OrrrrrrrrrrrrRRO',
  'OrrrrrrrrrrRRRRO',
  row('..O', 'RRRRRRRRRR', 'O..'),
  '...OOOOOOOOOO...',
];

const HEAD_SIDE = [
  '.......OO.......',
  '....OOOhrOOO....',
  '..OOhhhhhhrrOO..',
  '.OhhhhhhhhhhrrO.',
  '.OhhhhhhhhhhhrO.',
  'OhhhhhhhhhhhhrrO',
  'OhhhhhhhhhhsssrO',
  row('Ohhrr', 'sssssssss', 'tO'),
  row('Ohrrr', 'sssss', 'we', 'ss', 'tO'),
  row('Ohrrr', 'sssss', 'ee', 'ss', 'tO'),
  row('Orrr', 'ss', 'sss', 'cc', 'mm', 's', 'tO'),
  row('.ORR', 'ssssssss', 'tO..'),
  row('..OO', 'tssssssst', 'O..'),
  '...OOOOOOOOOO...',
];

const BODY_DOWN_0 = [
  '..OlbbbbbbbbdO..',
  '.OllObbbbbbOddO.',
  '.OllObbbbbbOddO.',
  '.OsOOkkkkkkOOsO.',
  '...OppppppppO...',
  '...OpppOOpppO...',
  '...OppqOOppqO...',
  '...OkkkOOkkkO...',
  '..OkkkkOOkkkkO..',
  '..OOOOOOOOOOOO..',
];
const BODY_DOWN_1 = [
  '..OlbbbbbbbbdO..',
  '.OllObbbbbbOddO.',
  '.OllObbbbbbOddO.',
  '.OsOOkkkkkkOOsO.',
  '...OppppppppO...',
  '...OpppOOpppO...',
  '...OkkkOOppqO...',
  '...OOOOOOkkkO...',
  '........OkkkkO..',
  '........OOOOOO..',
];

const BODY_SIDE_0 = [
  '...OlbbbbbbdO...',
  '...OlbOllObdO...',
  '...OlbOllObdO...',
  '...OkkOssOkkO...',
  '...OppppppppO...',
  '...OppppqpppO...',
  '...OppppqpppO...',
  '...OkkkkkkkkkO..',
  '...OkkkkkkkkkkO.',
  '...OOOOOOOOOOOO.',
];
const BODY_SIDE_1 = [
  '...OlbbbbbbdO...',
  '...ObOllObbdO...',
  '...ObOllObbdO...',
  '...OkkOssOkkO...',
  '...OppppppppO...',
  '...OppqOOpppO...',
  '..OpppO..OpppO..',
  '..OkkkO..OkkkkO.',
  '..OOOOO..OOOOOO.',
  '................',
];

// ───────── 夥伴 16×16 ─────────
const BOBO_PAL: Palette = {
  O: '#5a1f4a',
  a: '#e8509a', A: '#ff86bc', d: '#b02876', f: '#f9d4e4', // 粉紅身體：基／亮／暗／肚皮
  p: '#a65bb4', P: '#6c2e80', // 紫色翅膀
  g: '#f6c844', G: '#b88a20', // 金色小角
  e: '#2a1430', w: '#ffffff',
};
const BOBO = [
  '..OgO......OgO..',
  '..OgGOOOOOOGgO..',
  '.OAAAAaaaaaaaaO.',
  '.OAAAaaaaaaaaaO.',
  row('.O', 'Aa', 'we', 'aaaa', 'we', 'aa', 'O.'),
  row('.O', 'Aa', 'ee', 'aaaa', 'ee', 'aa', 'O.'),
  row('.O', 'aaaaaa', 'OO', 'aaaa', 'O.'),
  '.OaaaaaaaaaaadO.',
  'OpOdaaaaaaaadOpO',
  'OpPOdffffffdOPpO',
  '.OPOdffffffdOPO.',
  '..OOdffffffdOO..',
  '...OaaOOOOaaO...',
  '...OOOOOOOOOO...',
];

const MOMO_PAL: Palette = {
  O: '#1f4f6a',
  a: '#34d0cf', A: '#7cf0e8', d: '#2a8fb0', D: '#2a6a9a', h: '#e0fbfa', // 水母泡泡：基／亮／暗／深／高光
  e: '#1a2a3a', w: '#ffffff', c: '#f59ab0',
};
const MOMO = [
  '......OOOO......',
  '....OOAAAaOO....',
  '..OAAhhaaaaddO..',
  '.OAAhaaaaaaaddO.',
  '.OAaaaaaaaaaadO.',
  row('.Oaa', 'we', 'aaaa', 'we', 'ad', 'O.'),
  row('.Oaa', 'ee', 'aaaa', 'ee', 'ad', 'O.'),
  row('.O', 'aaaaa', 'ee', 'aaaad', 'O.'),
  '.OdaaaaaaaaaaDO.',
  '..OddddddddddO..',
  '..OdOOdOOdOOdO..',
  '..O.O.OO.OO.O...',
];

const POPO_PAL: Palette = {
  O: '#3a4a64',
  a: '#e0f0f2', A: '#ffffff', b: '#a9bbc8', // 貓：基／亮／暗
  m: '#e8458f', M: '#a82468', N: '#6a1a48', // 尾巴（含輪廓）
  g: '#ffd24a', G: '#f08a2a', y: '#fff3a8', // 尾尖火
  i: '#f4a8c0', n: '#e8708f', e: '#2a2038', w: '#ffffff',
};
const POPO = [
  '..OO......OO....',
  '..OiO....OiO....',
  '.OAaaOOOOaabO.G.',
  '.OAAaaaaaabbOGyG',
  row('.O', 'Aaaaaaaaab', 'O', 'GgG'),
  row('.Oa', 'we', 'aaaa', 'we', 'aO', 'NmN'),
  row('.Oa', 'ee', 'aaaa', 'ee', 'aO', 'NmN'),
  row('.Oaaaa', 'nn', 'aaaa', 'O', 'NmN'),
  row('.O', 'baaaaaaaab', 'O', 'NmN'),
  row('..O', 'baaaaaab', 'O', 'NmMN'),
  row('..O', 'baAAAAab', 'O', 'NmMN'),
  row('..O', 'baaaaaab', 'O', 'NmmN'),
  '..OaaOOOOaaONNNN',
  '..OOO....OOO....',
];

export const PLAYER_FRAMES: Record<string, string[]> = {
  down_0: [...HEAD_DOWN, ...BODY_DOWN_0],
  down_1: [...HEAD_DOWN, ...BODY_DOWN_1],
  up_0: [...HEAD_UP, ...BODY_DOWN_0],
  up_1: [...HEAD_UP, ...BODY_DOWN_1],
  side_0: [...HEAD_SIDE, ...BODY_SIDE_0],
  side_1: [...HEAD_SIDE, ...BODY_SIDE_1],
};
export const PARTNER_ART: Record<string, { rows: string[]; pal: Palette }> = {
  bobo: { rows: BOBO, pal: BOBO_PAL },
  momo: { rows: MOMO, pal: MOMO_PAL },
  popo: { rows: POPO, pal: POPO_PAL },
};

/** 把列表補成固定列數：全空的列拿掉，再從上方補空列，讓腳底貼著最下面。 */
export function fitRows(rows: string[], h: number): string[] {
  const w = rows[0].length;
  const blank = '.'.repeat(w);
  const kept = [...rows];
  while (kept.length && kept[kept.length - 1] === blank) kept.pop();
  while (kept.length > h && kept[0] === blank) kept.shift();
  while (kept.length < h) kept.unshift(blank);
  return kept;
}

/** Boot 階段呼叫一次：玩家 6 張（down/up/side × 站/走）與三種夥伴。 */
export function prepareCharacters(scene: Phaser.Scene): void {
  for (const [k, rows] of Object.entries(PLAYER_FRAMES)) drawPixels(scene, `v2_player_${k}`, rows, PLAYER_PAL);
  for (const [id, a] of Object.entries(PARTNER_ART)) drawPixels(scene, `v2_partner_${id}`, fitRows(a.rows, 16), a.pal);
}

export { PLAYER_PAL };
