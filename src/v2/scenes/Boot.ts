import Phaser from 'phaser';
import { prepareFarmTextures } from '../gfx/textures';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    prepareFarmTextures(this);
    this.scene.start('Farm');
  }
}
