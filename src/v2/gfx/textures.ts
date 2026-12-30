import Phaser from 'phaser';
import { generateTextures } from '../../gfx/sprites';
import { npcTextureKey, prepareCharacters } from './characterArt';
import { prepareCritters } from './critterArt';
import { prepareObstacles } from './obstacleArt';
import { prepareTerrain, TERRAIN_KEYS } from './terrainArt';
import { ensureGrey } from './zoneLayers';

/** Boot 階段呼叫一次：一代的程式繪圖素材（唯讀使用）、灰色地形、擋路者。 */
export function prepareFarmTextures(scene: Phaser.Scene): void {
  generateTextures(scene);
  prepareTerrain(scene);
  prepareCharacters(scene);
  ensureGrey(scene, npcTextureKey('huhu')); // v2_npc_huhu_g：結局前的灰白呼呼怪
  for (const k of TERRAIN_KEYS) ensureGrey(scene, k);
  prepareObstacles(scene);
  prepareCritters(scene);
}
