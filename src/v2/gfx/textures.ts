import Phaser from 'phaser';
import { generateTextures } from '../../gfx/sprites';
import { FARM_MONS } from '../data/farmMap';
import { prepareCharacters } from './characterArt';
import { prepareMonsters } from './monsterArt2';
import { prepareTerrain, TERRAIN_KEYS } from './terrainArt';
import { ensureGrey } from './zoneLayers';

/** Boot 階段呼叫一次：一代的程式繪圖素材（唯讀使用）、灰色地形、怪物的彩色與深灰剪影貼圖。 */
export function prepareFarmTextures(scene: Phaser.Scene): void {
  generateTextures(scene);
  prepareTerrain(scene);
  prepareCharacters(scene);
  for (const k of TERRAIN_KEYS) ensureGrey(scene, k);
  prepareMonsters(scene);
  for (const m of FARM_MONS) ensureGrey(scene, m.art, 0.35, '_s');
}
