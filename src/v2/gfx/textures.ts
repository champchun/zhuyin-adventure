import Phaser from 'phaser';
import { generateTextures } from '../../gfx/sprites';
import { FARM_MONS } from '../data/farmMap';
import { prepareCharacters } from './characterArt';
import { prepareTerrain, TERRAIN_KEYS } from './terrainArt';
import { ensureGrey } from './zoneLayers';

export const emojiKey = (e: string): string => `em_${e}`;

/** 把 emoji 畫成 32×32 的貼圖（怪物外型之後換成像素圖前的暫代）。已經有就直接回傳 key。 */
function emojiTexture(scene: Phaser.Scene, emoji: string): string {
  const key = emojiKey(emoji);
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d')!;
  g.font = '26px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(emoji, 16, 17);
  scene.textures.addCanvas(key, c);
  return key;
}

/** Boot 階段呼叫一次：一代的程式繪圖素材（唯讀使用）、灰色地形、怪物的彩色與深灰剪影貼圖。 */
export function prepareFarmTextures(scene: Phaser.Scene): void {
  generateTextures(scene);
  prepareTerrain(scene);
  prepareCharacters(scene);
  for (const k of TERRAIN_KEYS) ensureGrey(scene, k);
  for (const m of FARM_MONS) ensureGrey(scene, emojiTexture(scene, m.emoji), 0.35, '_s');
}
