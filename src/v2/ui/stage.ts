// 建立 Phaser 遊戲並讓畫布貼合視窗（做法同一代 src/main.ts：畫布解析度 = 邏輯 × 整數倍率，顯示大小用 CSS 精確等比例）。
import Phaser from 'phaser';
import { VIEW_H, VIEW_W, computeFit, computeZoom, view } from '../../core/view';
import { BootScene } from '../scenes/Boot';
import { FarmScene } from '../scenes/Farm';
import type { FarmHooks } from '../scenes/Farm';

export interface Stage { game: Phaser.Game; farm: () => FarmScene; dispose: () => void }

export function mountStage(parent: HTMLElement, hooks: FarmHooks): Stage {
  view.zoom = computeZoom();
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: VIEW_W * view.zoom, height: VIEW_H * view.zoom, backgroundColor: '#1d1630',
    pixelArt: true, roundPixels: true, antialias: false, disableContextMenu: true,
    scale: { mode: Phaser.Scale.NONE }, input: { touch: { capture: true } },
    render: { preserveDrawingBuffer: true }, // 煙霧測試要從畫布讀像素
    scene: [],
  });
  game.registry.set('hooks', hooks);
  game.scene.add('Farm', FarmScene, false);
  game.scene.add('Boot', BootScene, true);

  const applyFit = () => {
    const f = computeFit();
    view.fit = f;
    const cv = game.canvas;
    if (!cv) return;
    cv.style.width = Math.floor(VIEW_W * f) + 'px';
    cv.style.height = Math.floor(VIEW_H * f) + 'px';
    cv.style.imageRendering = Number.isInteger(f) ? 'pixelated' : 'auto';
    game.scale.refresh();
  };
  applyFit();
  let t: number | undefined;
  const onResize = () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      const z = computeZoom();
      if (z !== view.zoom || game.scale.width !== VIEW_W * z) { view.zoom = z; game.scale.resize(VIEW_W * z, VIEW_H * z); }
      applyFit();
    }, 80);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  return {
    game,
    farm: () => game.scene.getScene('Farm') as FarmScene,
    dispose: () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      game.destroy(true);
    },
  };
}
