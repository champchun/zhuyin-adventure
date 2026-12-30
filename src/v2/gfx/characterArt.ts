// 聖劍傳說 2 風格的主角與夥伴像素圖（程式畫，沒有圖檔）。Q 版：頭大身小、深色調輪廓（不用純黑）、光源左上。
// 玩家 16×24（腳底對齊格底）；夥伴 16×16，造型取自一代的波波（粉紅小惡魔）、摸摸（水母泡泡）、坡坡（貓與火尾）。
import Phaser from 'phaser';
import { ellipse, line, mkGrid, outline, put, rect, toRows } from './draw';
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


// ───────── NPC（16×24，同玩家的 Q 版身形；只在彩色區域出現，不需灰版）─────────
export type NpcId = 'doctor' | 'granny' | 'grandpa' | 'huhu';
export const npcTextureKey = (id: NpcId): string => `v2_npc_${id}`;

/** 先用玩家的正面頭部當底，再在上面疊臉部／帽子／鬍子等特徵，身體自己畫，最後自動補描邊。 */
function npcBase(): ReturnType<typeof mkGrid> {
  const g = mkGrid(16, 24);
  HEAD_DOWN.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') put(g, x, y, c); }));
  return g;
}
const px = (g: ReturnType<typeof mkGrid>, pts: [number, number][], ch: string) => pts.forEach(([x, y]) => put(g, x, y, ch));

// 嘟嘟博士：白頭髮、圓眼鏡、大白鬍子、白色長袍
const DOCTOR_PAL: Palette = {
  O: '#3b2f48',
  h: '#ffffff', r: '#dfe4ee', R: '#aab2c8', // 白髮
  s: '#ffddb8', t: '#e8a67e', c: '#f58f80', m: '#c4524c', e: '#2c1d33', w: '#ffffff',
  g: '#6a4a30', // 眼鏡框
  b: '#f4f6fb', B: '#c6cfe2', // 鬍子：亮／暗
  W: '#ffffff', L: '#e6ecf5', K: '#b4c0d8', // 長袍：亮／基／暗
  u: '#6fa8dc', U: '#3f6fb0', k: '#6b3f2a', // 衣領領帶、鞋
};
function doctorRows(): string[] {
  const g = npcBase();
  // 頭頂幾撮翹起的白髮
  px(g, [[5, 0], [8, 0], [10, 0]], 'h');
  // 圓眼鏡
  for (const x0 of [3, 9]) {
    px(g, [[x0 + 1, 8], [x0 + 2, 8], [x0, 9], [x0 + 3, 9], [x0, 10], [x0 + 3, 10], [x0 + 1, 11], [x0 + 2, 11]], 'g');
  }
  px(g, [[7, 9], [8, 9]], 'g');
  // 大白鬍子：蓋住下半張臉，往胸口垂下來
  rect(g, 3, 11, 12, 11, 'b'); rect(g, 3, 12, 12, 12, 'b'); rect(g, 4, 13, 11, 13, 'b');
  rect(g, 5, 14, 10, 15, 'b'); rect(g, 6, 16, 9, 17, 'b');
  px(g, [[3, 12], [4, 13], [5, 14], [6, 16], [12, 12], [11, 13], [10, 14], [9, 16]], 'B');
  px(g, [[7, 12], [8, 12]], 'B'); // 嘴縫
  // 長袍
  const coat = (y: number, x0: number, x1: number) => { rect(g, x0, y, x1, y, 'L'); put(g, x0, y, 'W'); put(g, x1, y, 'K'); };
  coat(14, 2, 13); coat(15, 1, 14);
  for (let y = 16; y <= 22; y++) coat(y, 1, 14);
  rect(g, 6, 18, 9, 22, 'u'); rect(g, 8, 18, 9, 22, 'U'); // 襯衫與領帶色
  line(g, 6, 18, 6, 22, 'K'); line(g, 9, 18, 9, 22, 'K');
  px(g, [[2, 20], [13, 20]], 'a'); put(g, 2, 20, 's'); put(g, 13, 20, 's'); // 手
  rect(g, 2, 23, 5, 23, 'k'); rect(g, 10, 23, 13, 23, 'k');
  // 蓋回鬍子最下面兩排（在領帶前面）
  rect(g, 6, 16, 9, 17, 'b'); px(g, [[6, 16], [6, 17]], 'B'); px(g, [[9, 16], [9, 17]], 'B');
  outline(g);
  return toRows(g);
}

// 星星婆婆：銀髮盤成圓髻、星星髮夾、粉紅披肩、紫色長裙
const GRANNY_PAL: Palette = {
  O: '#3b2438',
  h: '#f4f4fa', r: '#cfcfe0', R: '#9a9ab4', // 銀髮
  s: '#ffddb8', t: '#e8a67e', c: '#f58f80', m: '#c4524c', e: '#2c1d33', w: '#ffffff',
  Y: '#ffd24a', y: '#fff3a8', // 星星髮夾
  p: '#f08ab8', P: '#c85a90', Q: '#8e3a6a', // 披肩
  v: '#b9a0e6', V: '#8a70c0', D: '#5e4a98', // 長裙
  k: '#6b3f2a',
};
function grannyRows(): string[] {
  const g = npcBase();
  // 圓髻
  ellipse(g, 7.5, 1, 3.2, 1.5, (x, y) => (y < 1 || x < 7 ? 'h' : 'r'));
  px(g, [[6, 0], [7, 0], [8, 0], [9, 0]], 'h');
  // 星星髮夾（左邊額頭上）
  px(g, [[4, 3], [3, 4], [4, 4], [5, 4], [4, 5]], 'Y'); put(g, 4, 4, 'y');
  // 皺紋感的眉：細白眉
  px(g, [[4, 8], [5, 8], [10, 8], [11, 8]], 'r');
  // 披肩 + 長裙
  const band = (y: number, x0: number, x1: number, hi: string, base: string, sh: string) => { rect(g, x0, y, x1, y, base); put(g, x0, y, hi); put(g, x1, y, sh); };
  band(14, 2, 13, 'p', 'p', 'P'); band(15, 1, 14, 'p', 'p', 'P');
  band(16, 1, 14, 'p', 'p', 'Q'); band(17, 1, 14, 'p', 'P', 'Q');
  px(g, [[7, 16], [8, 16], [7, 17], [8, 17]], 'v'); // 披肩 V 領口露出裙子
  put(g, 7, 15, 'Y'); put(g, 8, 15, 'Y'); put(g, 7, 16, 'P'); put(g, 8, 16, 'P'); // 胸針
  px(g, [[7, 16], [8, 16]], 'Y'); px(g, [[7, 17], [8, 17]], 'v');
  for (let y = 18; y <= 22; y++) band(y, 2 - (y > 20 ? 1 : 0), 13 + (y > 20 ? 1 : 0), 'v', 'v', 'D');
  for (let y = 18; y <= 22; y++) put(g, 11, y, 'V');
  px(g, [[2, 18], [13, 18]], 's'); // 手
  rect(g, 4, 23, 6, 23, 'k'); rect(g, 9, 23, 11, 23, 'k');
  outline(g);
  return toRows(g);
}

// 金幣爺爺：草帽、白鬍子、胸前金幣徽章、手拄拐杖
const GRANDPA_PAL: Palette = {
  O: '#3b2f28',
  h: '#e6e6ee', r: '#b8b8c8', R: '#8a8aa0', // 白髮
  s: '#ffddb8', t: '#e8a67e', c: '#f58f80', m: '#c4524c', e: '#2c1d33', w: '#ffffff',
  a: '#f4cc78', A: '#c8884a', B: '#8a5a2e', // 草帽
  g: '#ffd24a', G: '#d89a22', y: '#fff3a8', // 金幣
  d: '#6fb87a', D: '#3f8a58', E: '#2a6240', // 綠背心
  n: '#f4e8d4', N: '#a08060', // 襯衫、拐杖
  k: '#6b3f2a',
};
function grandpaRows(): string[] {
  const g = npcBase();
  // 帽子：蓋住頭頂，寬帽簷
  for (let y = 0; y <= 3; y++) rect(g, 3, y, 12, y, '.');
  rect(g, 4, 0, 11, 0, '.');
  rect(g, 5, 0, 10, 3, 'a'); rect(g, 4, 2, 11, 3, 'a');
  rect(g, 1, 4, 14, 5, 'A'); rect(g, 1, 4, 14, 4, 'a'); rect(g, 12, 4, 14, 5, 'B');
  rect(g, 4, 3, 11, 3, 'B'); // 帽帶
  px(g, [[5, 1], [6, 1]], 'y');
  // 鬢角白髮
  px(g, [[1, 6], [2, 6], [1, 7], [2, 7], [13, 6], [14, 6], [13, 7], [14, 7]], 'h');
  // 白鬍子（短，嘴巴上方一撮＋下巴）
  rect(g, 4, 11, 11, 11, 'w'); rect(g, 5, 12, 10, 12, 'w'); px(g, [[4, 11], [11, 11]], 'r');
  px(g, [[7, 12], [8, 12]], 'r');
  // 綠背心＋襯衫
  const band = (y: number, x0: number, x1: number) => { rect(g, x0, y, x1, y, 'd'); put(g, x0, y, 'd'); put(g, x1, y, 'D'); };
  band(14, 2, 13); band(15, 1, 14); for (let y = 16; y <= 19; y++) band(y, 1, 14);
  rect(g, 6, 14, 9, 17, 'n'); px(g, [[6, 14], [9, 14]], 'n'); line(g, 6, 15, 6, 17, 'r'); line(g, 9, 15, 9, 17, 'r');
  // 胸前金幣徽章
  px(g, [[3, 16], [4, 16], [2, 17], [3, 17], [4, 17], [5, 17], [3, 18], [4, 18]], 'g'); // 先畫底
  rect(g, 2, 16, 5, 18, '.'); // 清掉再畫圓
  ellipse(g, 3.5, 17, 2.1, 2.1, (x, y) => (x + y < 20 ? 'g' : 'G'));
  px(g, [[3, 16]], 'y');
  // 褲子、鞋
  rect(g, 3, 20, 12, 22, 'D'); rect(g, 7, 20, 8, 22, '.'); rect(g, 3, 20, 12, 20, 'd');
  px(g, [[3, 20], [4, 20]], 'd');
  rect(g, 3, 23, 6, 23, 'k'); rect(g, 9, 23, 12, 23, 'k');
  px(g, [[1, 19], [14, 19]], 's'); // 手
  // 拐杖（右手邊，彎柄）
  line(g, 15, 14, 15, 23, 'N'); px(g, [[14, 13], [15, 13]], 'N'); put(g, 14, 14, 'N'); put(g, 14, 19, 's');
  outline(g);
  return toRows(g);
}

// 呼呼怪：圓滾滾的雲狀毛球小風之精靈，大大的嘴巴（一張嘴只有風跑出來），眉頭下垂、含著淚，表情寂寞
const HUHU_PAL: Palette = {
  O: '#44527f', // 輪廓（深藍灰）
  C: '#ffffff', c: '#eaf1ff', b: '#bccbef', B: '#93a6dc', // 雲白：高光／基／暗／深
  e: '#2a2c52', w: '#ffffff', // 眼睛
  m: '#5a3466', t: '#e8708f', // 嘴裡、舌頭
  p: '#f6b4c8', q: '#8fd4ff', // 腮紅、眼淚
};
function huhuRows(): string[] {
  const g = mkGrid(16, 24);
  // 毛球身體：主體橢圓＋頭頂與兩側的小毛團，往右下變暗
  const shade = (x: number, y: number) => (x + y > 21 ? 'b' : x + y > 17 && x > 8 ? 'c' : y < 8 && x < 8 ? 'C' : 'c');
  ellipse(g, 7.5, 12.5, 6.6, 8.2, shade);
  ellipse(g, 4.5, 5.2, 2.6, 2.2, () => 'C'); ellipse(g, 8, 3.6, 2.8, 2.4, () => 'C'); ellipse(g, 11.4, 5.2, 2.4, 2.2, () => 'c');
  ellipse(g, 1.8, 11.5, 1.8, 2.4, () => 'c'); ellipse(g, 13.6, 11.5, 1.8, 2.4, () => 'b');
  ellipse(g, 2.6, 17.5, 2, 2, () => 'c'); ellipse(g, 12.6, 17.5, 2, 2, () => 'b');
  // 下緣的暗面
  for (let x = 3; x <= 12; x++) put(g, x, 19, 'b');
  px(g, [[5, 20], [6, 20], [7, 20], [8, 20], [9, 20], [10, 20]], 'B');
  // 眼睛：小小的黑眼珠＋一點高光，眉頭往中間翹（難過）
  rect(g, 4, 10, 5, 12, 'e'); rect(g, 10, 10, 11, 12, 'e');
  px(g, [[4, 10], [10, 10]], 'w');
  px(g, [[3, 9], [4, 8], [5, 8], [6, 7]], 'B'); px(g, [[12, 9], [11, 8], [10, 8], [9, 7]], 'B');
  put(g, 3, 13, 'q'); put(g, 3, 14, 'q'); // 眼淚
  px(g, [[2, 14], [3, 15]], 'p'); px(g, [[13, 14], [12, 15]], 'p'); // 腮紅
  // 大嘴：圓圓張開，裡面深色、有舌頭——可是一張嘴只有風
  ellipse(g, 7.5, 16.4, 3.2, 2.9, (x, y) => (y >= 17 && Math.abs(x - 7.5) < 2.3 ? 't' : 'm'));
  px(g, [[6, 13], [7, 13], [8, 13], [9, 13]], 'B'); put(g, 7, 14, 'B'); put(g, 8, 14, 'B'); // 嘴上緣的小陰影
  // 底下一小縷風的尾巴，往右捲
  px(g, [[6, 21], [7, 21], [8, 21], [9, 21]], 'c'); px(g, [[9, 22], [10, 22], [11, 22]], 'c'); px(g, [[11, 23], [12, 23]], 'b');
  outline(g);
  return toRows(g);
}

export const NPC_ART: Record<NpcId, { rows: string[]; pal: Palette }> = {
  huhu: { rows: huhuRows(), pal: HUHU_PAL },
  doctor: { rows: doctorRows(), pal: DOCTOR_PAL },
  granny: { rows: grannyRows(), pal: GRANNY_PAL },
  grandpa: { rows: grandpaRows(), pal: GRANDPA_PAL },
};

// ───────── 合成台：木工作台，台面是 3×3 格子紋（幾格點亮），站在一格上 ─────────
export const TABLE_ART: { rows: string[]; pal: Palette } = (() => {
  const g = mkGrid(16, 16);
  rect(g, 0, 2, 15, 9, 'w');
  rect(g, 0, 2, 15, 2, 'h');
  // 3×3 格子線
  for (const x of [5, 10]) line(g, x, 3, x, 8, 'g');
  for (const y of [5]) line(g, 1, y, 14, y, 'g');
  // 幾格點亮（像注音符號放上去）
  for (const [x0, y0] of [[1, 3], [6, 6], [11, 3]]) rect(g, x0, y0, x0 + 3, y0 + 1, 'y');
  rect(g, 0, 9, 15, 9, 'x');
  // 台面下的木板與抽屜
  rect(g, 1, 10, 14, 13, 'p'); rect(g, 1, 10, 14, 10, 'q');
  rect(g, 6, 11, 9, 12, 'x'); put(g, 7, 11, 'n'); put(g, 8, 11, 'n');
  // 桌腳
  rect(g, 1, 14, 3, 15, 'x'); rect(g, 12, 14, 14, 15, 'x'); rect(g, 1, 14, 1, 15, 'p'); rect(g, 12, 14, 12, 15, 'p');
  outline(g);
  return { rows: toRows(g), pal: { O: '#3e2c24', h: '#f4d8a0', w: '#d8a868', p: '#b07c48', q: '#c8945a', x: '#7e5430', g: '#946c40', y: '#fff0a8', n: '#e8c050' } };
})();

// ───────── 問號氣泡：9×10，黃底深色「？」，頭上冒出來提醒「這裡有東西」─────────
export const QMARK_ART: { rows: string[]; pal: Palette } = {
  pal: { O: '#6a4a14', w: '#fff8c8', y: '#ffd84a', Y: '#e8a82c', B: '#4a2e10' },
  rows: [
    '..OOOOO..',
    '.OwyyyyO.',
    'OwyBBByYO',
    'OyByyyBYO',
    'OyyyyyBYO',
    'OyyyyBYYO',
    'OyyyByYYO',
    'OyyyyyYYO',
    '.OyyByYO.',
    '..OOOOO..',
  ],
};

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

/** Boot 階段呼叫一次：玩家 6 張、三種夥伴、三位 NPC、合成台與問號氣泡。 */
export function prepareCharacters(scene: Phaser.Scene): void {
  for (const [k, rows] of Object.entries(PLAYER_FRAMES)) drawPixels(scene, `v2_player_${k}`, rows, PLAYER_PAL);
  for (const [id, a] of Object.entries(PARTNER_ART)) drawPixels(scene, `v2_partner_${id}`, fitRows(a.rows, 16), a.pal);
  for (const [id, a] of Object.entries(NPC_ART)) drawPixels(scene, npcTextureKey(id as NpcId), a.rows, a.pal);
  drawPixels(scene, 'v2_table', TABLE_ART.rows, TABLE_ART.pal);
  drawPixels(scene, 'v2_qmark', QMARK_ART.rows, QMARK_ART.pal);
}

export { PLAYER_PAL };
