// 彩色注音煙火：用 37 個注音符號當粒子文字，往上炸開再落下。規劃是純函式（可測），播放用 Phaser Text。
import Phaser from 'phaser';
import { ALL_SYMBOLS } from '../../data/symbols';
import { view } from '../../core/view';

export const FIREWORK_SYMBOLS: string[] = [...ALL_SYMBOLS];
export const FIREWORK_COLORS = ['#ff6b6b', '#ffd84a', '#7be0ff', '#8dff8a', '#ff9ef0', '#ffa94d', '#b49bff'];
/** 同時存活的粒子（Text）上限：效能保險。 */
export const FIREWORK_MAX_LIVE = 80;
const PER_BURST = 12;
const LIFE_MS = 1700;

export interface Particle { ch: string; color: string; vx: number; vy: number }
export interface Burst { x: number; y: number; parts: Particle[] }

/** 規劃 n 發煙火：爆點在畫面上半部、每發 PER_BURST 顆符號粒子往四面八方飛。 */
export function planBursts(rand: () => number, n: number, w: number, _h: number): Burst[] {
  const out: Burst[] = [];
  for (let i = 0; i < n; i++) {
    const x = 50 + rand() * (w - 100);
    const y = 36 + rand() * 76;
    const parts: Particle[] = [];
    const base = rand() * Math.PI * 2;
    for (let k = 0; k < PER_BURST; k++) {
      const a = base + (k / PER_BURST) * Math.PI * 2;
      const sp = 26 + rand() * 18;
      parts.push({
        ch: FIREWORK_SYMBOLS[Math.floor(rand() * FIREWORK_SYMBOLS.length)],
        color: FIREWORK_COLORS[Math.floor(rand() * FIREWORK_COLORS.length)],
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 8,
      });
    }
    out.push({ x, y, parts });
  }
  return out;
}

export interface Fireworks { stop(): void }

/** 在場景上放煙火：約 durationMs 內陸續放出，stop() 立刻清掉所有粒子。 */
export function launchFireworks(scene: Phaser.Scene, w: number, h: number, durationMs = 4000): Fireworks {
  const bursts = planBursts(Math.random, 8, w, h);
  const live = new Set<Phaser.GameObjects.Text>();
  const timers: Phaser.Time.TimerEvent[] = [];
  let stopped = false;
  const kill = (t: Phaser.GameObjects.Text) => { scene.tweens.killTweensOf(t); live.delete(t); t.destroy(); };
  bursts.forEach((b, i) => {
    timers.push(scene.time.delayedCall((durationMs - LIFE_MS) * (i / Math.max(1, bursts.length - 1)), () => {
      if (stopped) return;
      for (const p of b.parts) {
        if (live.size >= FIREWORK_MAX_LIVE) break;
        const t = scene.add.text(b.x, b.y, p.ch, {
          fontFamily: 'sans-serif', fontStyle: 'bold', fontSize: `${10 + Math.floor(Math.random() * 4)}px`,
          color: p.color, stroke: '#2b1b4a', strokeThickness: 2, resolution: view.zoom,
        }).setOrigin(0.5).setDepth(9600).setScale(0.4);
        live.add(t);
        const prog = { v: 0 };
        scene.tweens.add({
          targets: prog, v: 1, duration: LIFE_MS, ease: 'Sine.out',
          onUpdate: () => {
            const s = prog.v;
            t.setPosition(b.x + p.vx * s, b.y + p.vy * s + 40 * s * s); // 往外炸開，後段被重力拉下
            t.setScale(0.4 + Math.min(1, s * 4) * 0.7).setAlpha(s < 0.7 ? 1 : 1 - (s - 0.7) / 0.3);
          },
          onComplete: () => kill(t),
        });
      }
    }));
  });
  return { stop() { stopped = true; timers.forEach((t) => t.remove(false)); for (const t of [...live]) kill(t); } };
}
