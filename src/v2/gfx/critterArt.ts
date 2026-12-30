// 24 個小動物彩蛋的場景貼圖（程式畫）＋九種特效小圖。貼圖 key：v2_critter_<拼音>_<幀>、v2_fx_<特效>。
import Phaser from 'phaser';
import { SYLLABLES } from '../data/syllables';
import { ANIMAL_ART } from './critterAnimals';
import { FX_PROPS, PROP_ART } from './critterProps';
import type { CritterArt, FxArt } from './critterKit';
import { drawPixels } from './pixelArt';

export type { CritterArt, FxArt };
export const CRITTER_ART: Record<string, CritterArt> = { ...ANIMAL_ART, ...PROP_ART };
export const FX_ART: Record<string, FxArt> = FX_PROPS;

export const critterTextureKey = (key: string, frame = 0): string => `v2_critter_${SYLLABLES[key]?.file ?? key}_${frame}`;
export const fxTextureKey = (fx: string): string => `v2_fx_${fx}`;

/** Boot 階段呼叫一次：註冊所有小動物與特效貼圖。 */
export function prepareCritters(scene: Phaser.Scene): void {
  for (const [key, a] of Object.entries(CRITTER_ART)) a.frames.forEach((rows, f) => drawPixels(scene, critterTextureKey(key, f), rows, a.pal));
  for (const [fx, a] of Object.entries(FX_ART)) drawPixels(scene, fxTextureKey(fx), a.rows, a.pal);
}
