// 開發用（網址 ?spike=fade）：畫一小塊草地，先灰白，點一下畫面就恢復彩色。
// 用來驗證「灰白變彩色」在專案的 Phaser 設定下可行（設計文件風險 R5）。Task 5 會刪掉這個檔。
import Phaser from 'phaser';
import { generateTextures } from '../../gfx/sprites';
import { ZoneLayer } from '../gfx/zoneLayers';
import type { TileDraw } from '../gfx/zoneLayers';

export function runFadeSpike(parent: HTMLElement): Phaser.Game {
  class Spike extends Phaser.Scene {
    layer!: ZoneLayer;
    constructor() { super('spike'); }
    create() {
      generateTextures(this);
      const draws: TileDraw[] = [];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) draws.push({ key: (i + j) % 3 === 0 ? 't_flower' : 't_grass', x: i * 16, y: j * 16 });
      this.layer = new ZoneLayer(this, 0, 0, 96, 64, draws);
      this.input.on('pointerdown', () => this.layer.setColored(true, true, 600));
    }
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: 96, height: 64, pixelArt: true, backgroundColor: '#000000',
    render: { preserveDrawingBuffer: true }, scene: Spike,
  });
  (window as any).__spike = { game, scene: () => game.scene.getScene('spike') as Spike };
  return game;
}
