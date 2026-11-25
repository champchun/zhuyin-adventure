import Phaser from 'phaser';
import { greyCanvas } from './grey';

/** 取得（必要時建立）某張貼圖的灰色版，回傳灰色版的 key（預設是原 key + '_g'）。已經有就直接回傳。 */
export function ensureGrey(scene: Phaser.Scene, key: string, darken = 1, suffix = '_g'): string {
  const gk = `${key}${suffix}`;
  if (scene.textures.exists(gk)) return gk;
  const src = scene.textures.get(key).getSourceImage() as HTMLCanvasElement | HTMLImageElement;
  scene.textures.addCanvas(gk, greyCanvas(src, darken));
  return gk;
}

export interface TileDraw { key: string; x: number; y: number }

/**
 * 一個區域的兩層地面：灰層在下、彩層在上。彩層 alpha 0→1 就是「顏色回來了」。
 * 兩層都在建立時一次畫好（RenderTexture），之後只動彩層的 alpha，不重畫。
 */
export class ZoneLayer {
  readonly grey: Phaser.GameObjects.RenderTexture;
  readonly color: Phaser.GameObjects.RenderTexture;
  private tween?: Phaser.Tweens.Tween;

  constructor(private scene: Phaser.Scene, x: number, y: number, w: number, h: number, draws: TileDraw[], depth = -100) {
    this.grey = scene.add.renderTexture(x, y, w, h).setOrigin(0).setDepth(depth);
    this.color = scene.add.renderTexture(x, y, w, h).setOrigin(0).setDepth(depth + 1).setAlpha(0);
    for (const d of draws) {
      this.grey.draw(ensureGrey(scene, d.key), d.x, d.y);
      this.color.draw(d.key, d.x, d.y);
    }
  }

  get colorAlpha(): number { return this.color.alpha; }

  setColored(on: boolean, animate: boolean, ms = 1200): void {
    this.tween?.stop();
    this.tween = undefined;
    const to = on ? 1 : 0;
    if (!animate || this.color.alpha === to) { this.color.setAlpha(to); return; }
    this.tween = this.scene.tweens.add({ targets: this.color, alpha: to, duration: ms, ease: 'Sine.inOut' });
  }

  destroy(): void { this.tween?.stop(); this.grey.destroy(); this.color.destroy(); }
}
