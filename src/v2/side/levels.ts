// 三關資料：地形平台、小怪、注音方塊、頭目。座標單位是像素（畫面 480×270，地面頂在 y=230）。
import type { Move } from './logic';

export interface Platform { x: number; y: number; w: number }
export interface EnemyDef { x: number; y: number; range: number; drop?: string }
export interface PickupDef { x: number; y: number; sym: string }
export interface BossDef { name: string; shields: Move[]; rotating: boolean; hp: number; emoji: string }
export interface LevelDef {
  id: number; title: string; width: number; hint: string;
  gaps: [number, number][];       // 坑洞 [x1, x2)
  platforms: Platform[];
  enemies: EnemyDef[];
  pickups: PickupDef[];
  checkpoints: number[];
  bossX: number;                  // 走過這裡頭目才醒來
  boss: BossDef;
}
export const GROUND_Y = 230;

export const LEVELS: LevelDef[] = [
  {
    id: 1, title: '第一關：石頭王', width: 1800,
    hint: '石頭王怕「布」。撿起 ㄅ 和 ㄨ，按 ⚒ 合成「布」（ㄅ＋ㄨ）！',
    gaps: [[560, 620], [1010, 1080]],
    platforms: [{ x: 300, y: 180, w: 90 }, { x: 700, y: 175, w: 90 }, { x: 860, y: 130, w: 80 }, { x: 1180, y: 170, w: 100 }],
    enemies: [{ x: 420, y: 214, range: 60, drop: 'ㄅ' }, { x: 780, y: 214, range: 70, drop: 'ㄨ' }, { x: 1250, y: 214, range: 60 }],
    pickups: [{ x: 330, y: 150, sym: 'ㄅ' }, { x: 880, y: 100, sym: 'ㄨ' }],
    checkpoints: [650, 1100], bossX: 1450,
    boss: { name: '石頭王', shields: ['rock'], rotating: false, hp: 5, emoji: '🪨' },
  },
  {
    id: 2, title: '第二關：布王', width: 2000,
    hint: '布王怕「剪」。撿起 ㄐ、ㄧ、ㄢ，合成「剪」（ㄐ＋ㄧ＋ㄢ）！',
    gaps: [[480, 550], [900, 980], [1300, 1360]],
    platforms: [{ x: 260, y: 175, w: 90 }, { x: 620, y: 170, w: 100 }, { x: 760, y: 120, w: 80 }, { x: 1080, y: 165, w: 100 }, { x: 1180, y: 115, w: 80 }],
    enemies: [{ x: 380, y: 214, range: 60, drop: 'ㄐ' }, { x: 700, y: 214, range: 60, drop: 'ㄧ' }, { x: 1120, y: 214, range: 50, drop: 'ㄢ' }, { x: 1500, y: 214, range: 60 }],
    pickups: [{ x: 290, y: 145, sym: 'ㄐ' }, { x: 790, y: 90, sym: 'ㄧ' }, { x: 1200, y: 85, sym: 'ㄢ' }],
    checkpoints: [600, 1000], bossX: 1650,
    boss: { name: '布王', shields: ['paper'], rotating: false, hp: 6, emoji: '📜' },
  },
  {
    id: 3, title: '第三關：剪刀王', width: 2200,
    hint: '剪刀王怕「石」，但他會換招：布→剪→石。撿起 ㄕ，合成「石」，三招輪著用！',
    gaps: [[520, 590], [940, 1020], [1380, 1450]],
    platforms: [{ x: 280, y: 175, w: 90 }, { x: 700, y: 170, w: 100 }, { x: 1100, y: 165, w: 100 }, { x: 1230, y: 115, w: 80 }, { x: 1600, y: 170, w: 100 }],
    enemies: [{ x: 400, y: 214, range: 60, drop: 'ㄕ' }, { x: 800, y: 214, range: 60 }, { x: 1200, y: 214, range: 60 }, { x: 1700, y: 214, range: 60 }],
    pickups: [{ x: 310, y: 145, sym: 'ㄕ' }],
    checkpoints: [650, 1050, 1500], bossX: 1850,
    boss: { name: '剪刀王', shields: ['scissors', 'paper', 'rock'], rotating: true, hp: 9, emoji: '✂️' },
  },
];
