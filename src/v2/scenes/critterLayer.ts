// 小動物與派對編排（從場景抽出）：三種模板 walker／prop／floater，全由 CRITTER_DEFS 驅動。
// 只管「當前這張地圖」的小動物；換圖時 clear() 全部銷毀（精靈、補間、氣泡）。
import Phaser from 'phaser';
import { view } from '../../core/view';
import { STATIONARY, critterKeysOn, plazaCandidates, propSlot, spawnOf, wanderStep } from '../core/critters';
import { zoneColored } from '../core/obstacle';
import type { SaveV2 } from '../core/save';
import type { CritterDef } from '../data/critters';
import { MAPS, MAP_W, T } from '../data/maps';
import type { MapId, Pt } from '../data/maps';
import { regionIdAt } from '../data/regions';
import { CRITTERS, critterDef } from '../data/recipes';
import { critterTextureKey, fxTextureKey } from '../gfx/critterArt';

/** 場景給小動物層的小介面。 */
export interface CritterHost {
  scene: Phaser.Scene;
  mapId(): MapId;
  save(): SaveV2;
  walkable(x: number, y: number): boolean;
  /** 主角所在格 */
  tile(): Pt;
}

export interface CritterObj {
  key: string; def: CritterDef; spr: Phaser.GameObjects.Image;
  tx: number; ty: number;
  /** 站在地上時的腳底 y（跳舞、小跳都以它為基準）；飄浮者是目前高度。 */
  baseY: number;
  /** 飄浮者的巡航高度與速度（px/秒）。 */
  fy: number; speed: number;
  nextAt: number; stepping: boolean; hopping?: boolean; frame: number;
  idle?: Phaser.Tweens.Tween; dance?: Phaser.Tweens.Tween;
  bubble?: Phaser.GameObjects.Container;
}

const LEASH = 8; // 漫步的小動物離出生點最遠的格數（曼哈頓距離）

export class CritterLayer {
  readonly critters = new Map<string, CritterObj>();
  partyOn = false;
  /** 派對時從別張圖趕來的賓客（派對進行中 sync 不能把它們當成不屬於這張圖而銷毀）。 */
  private guests = new Set<string>();

  constructor(private host: CritterHost) {}

  private get scene() { return this.host.scene; }

  /** 依存檔同步：只留下掉在當前地圖的小動物。 */
  sync(save: SaveV2, animate: boolean): void {
    const owned = [...new Set([...critterKeysOn(save, this.host.mapId()), ...(this.partyOn ? this.guests : [])])];
    for (const [k, c] of [...this.critters]) {
      if (owned.includes(k)) continue;
      this.critters.delete(k);
      this.destroyObj(c);
    }
    for (const k of owned) if (!this.critters.has(k)) this.spawn(k, animate);
  }

  /** 全部銷毀（換圖／重建場景）。 */
  clear(): void {
    for (const c of this.critters.values()) this.destroyObj(c);
    this.critters.clear();
    this.guests.clear();
    this.partyOn = false;
  }

  private destroyObj(c: CritterObj) {
    c.idle?.stop(); c.dance?.stop();
    this.scene.tweens.killTweensOf(c.spr);
    if (c.bubble) { this.scene.tweens.killTweensOf(c.bubble); c.bubble.destroy(); }
    c.spr.destroy();
  }

  private spawn(key: string, pop: boolean) {
    const scene = this.scene;
    const mapId = this.host.mapId();
    const def = critterDef(key)!;
    const idx = CRITTERS.indexOf(key);
    const spr = scene.add.image(0, 0, critterTextureKey(key, 0)).setOrigin(0.5, 1);
    const c: CritterObj = { key, def, spr, tx: 0, ty: 0, baseY: 0, fy: 0, speed: 0, nextAt: scene.time.now + 500 + Math.random() * 600, stepping: false, frame: 0 };
    if (def.behavior === 'floater') {
      const n = [...this.critters.values()].filter((o) => o.def.behavior === 'floater').length;
      c.fy = 92 + (n % 4) * 13; c.speed = 7 + (idx % 4) * 2.5; c.baseY = c.fy;
      spr.setPosition(((idx * 97) % (MAP_W * T)), c.fy).setDepth(8000);
    } else {
      const home = def.behavior === 'prop' || STATIONARY.includes(key) ? propSlot(key, idx, mapId) : this.freeSpawn(c);
      c.tx = home.x; c.ty = home.y; c.baseY = home.y * T + 16;
      spr.setPosition(home.x * T + 8, c.baseY).setDepth(c.baseY);
    }
    this.critters.set(key, c);
    this.startIdle(c);
    if (pop) {
      const sc = spr.scale; spr.setScale(0);
      scene.tweens.add({ targets: spr, scale: sc, duration: 350, ease: 'Back.out' });
      this.fx('sparkle', spr.x, spr.y - 8, 3);
    }
  }

  /** 中心格附近最近的空格（中心已被占用就往外找，不重疊）。 */
  private freeSpawn(c: CritterObj): Pt {
    const sp = spawnOf(this.host.mapId());
    for (let r = 0; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        const dx = r - Math.abs(dy);
        for (const x of dx === 0 ? [sp.x] : [sp.x - dx, sp.x + dx]) {
          const y = sp.y + dy;
          if (this.canStand(c, x, y)) return { x, y };
        }
      }
    }
    return sp;
  }

  /** 站著不動時的小動作：靜物輕輕擺動、魚原地小跳；漫步者與飄浮者沒有。 */
  private startIdle(c: CritterObj) {
    c.idle?.stop(); c.idle = undefined;
    if (c.def.behavior === 'prop') {
      c.spr.setAngle(-3);
      c.idle = this.scene.tweens.add({ targets: c.spr, angle: 3, duration: 900 + (c.key.length % 3) * 150, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else if (STATIONARY.includes(c.key)) {
      c.idle = this.scene.tweens.add({ targets: c.spr, y: c.baseY - 4, duration: 260, yoyo: true, repeat: -1, repeatDelay: 700, delay: Math.random() * 600, ease: 'Sine.out' });
    }
  }

  /** 漫步者能不能走到這格：可走、已彩色、不擋出生點、不壓人和其他小動物、不離中心太遠。 */
  private canStand(c: CritterObj, x: number, y: number): boolean {
    const mapId = this.host.mapId();
    const save = this.host.save();
    if (!this.host.walkable(x, y)) return false;
    if (!zoneColored(save, regionIdAt(mapId, x, y))) return false;
    const start = MAPS[mapId].start;
    if (x === start.x && y === start.y) return false;
    const me = this.host.tile();
    if (x === me.x && y === me.y) return false;
    const sp = spawnOf(mapId);
    if (Math.abs(x - sp.x) + Math.abs(y - sp.y) > LEASH) return false;
    for (const o of this.critters.values()) if (o !== c && o.def.behavior !== 'floater' && o.tx === x && o.ty === y) return false;
    // 已持有的靜物／原地小跳者的固定格（它們可能還沒生成），也不能站
    for (const k of critterKeysOn(save, mapId)) {
      if (k === c.key) continue;
      const d = critterDef(k);
      if (d && (d.behavior === 'prop' || STATIONARY.includes(k))) { const p = propSlot(k, CRITTERS.indexOf(k), mapId); if (p.x === x && p.y === y) return false; }
    }
    return true;
  }

  update(time: number, delta: number): void {
    const scene = this.scene;
    for (const c of this.critters.values()) {
      if (c.def.behavior === 'floater') {
        if (!this.partyOn) {
          c.spr.x += (c.speed * delta) / 1000;
          if (c.spr.x > MAP_W * T + 16) c.spr.x = -16;
        }
        continue;
      }
      c.spr.setDepth(c.baseY);
      if (c.def.behavior !== 'walker' || STATIONARY.includes(c.key) || this.partyOn || c.stepping || c.hopping || time < c.nextAt) continue;
      const n = wanderStep({ x: c.tx, y: c.ty }, Math.random, (x, y) => this.canStand(c, x, y));
      if (n.x === c.tx && n.y === c.ty) { c.nextAt = time + 600 + Math.random() * 600; continue; }
      if (n.x !== c.tx) c.spr.setFlipX(n.x < c.tx);
      c.tx = n.x; c.ty = n.y; c.baseY = n.y * T + 16; c.stepping = true;
      c.frame = 1 - c.frame;
      c.spr.setTexture(critterTextureKey(c.key, c.frame));
      scene.tweens.add({ targets: c.spr, x: n.x * T + 8, y: c.baseY, duration: 320, ease: 'Linear', onComplete: () => {
        c.stepping = false; c.spr.setTexture(critterTextureKey(c.key, 0)); c.nextAt = scene.time.now + 600 + Math.random() * 600;
      } });
    }
  }

  /** 點小動物：冒出 say 氣泡＋fx 粒子，約 1.2 秒；不開疊層、不凍結。 */
  say(c: CritterObj): void {
    const scene = this.scene;
    c.bubble?.destroy();
    const txt = scene.add.text(0, 0, c.def.say, { fontFamily: 'sans-serif', fontStyle: 'bold', fontSize: '9px', color: '#2b1b00', resolution: view.zoom }).setOrigin(0.5);
    const w = Math.ceil(txt.width) + 8, h = Math.ceil(txt.height) + 4;
    const bg = scene.add.graphics();
    bg.fillStyle(0xfff6dc, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 4).lineStyle(1, 0x7a4a1a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 4);
    bg.fillStyle(0xfff6dc, 1).fillTriangle(-3, h / 2 - 1, 3, h / 2 - 1, 0, h / 2 + 3);
    const top = c.spr.y - c.spr.displayHeight - h / 2 - 5;
    const box = scene.add.container(c.spr.x, top, [bg, txt]).setDepth(9500);
    c.bubble = box;
    scene.tweens.add({ targets: box, y: top - 5, alpha: { from: 1, to: 0 }, duration: 1200, ease: 'Sine.out', onComplete: () => { box.destroy(); if (c.bubble === box) c.bubble = undefined; } });
    if (!c.stepping && !c.hopping && !this.partyOn && !STATIONARY.includes(c.key)) {
      c.hopping = true; // 走路或正在跳時不疊加
      scene.tweens.add({ targets: c.spr, y: c.baseY - 3, duration: 100, yoyo: true, onComplete: () => { c.hopping = false; c.spr.y = c.baseY; } });
    }
    this.fx(c.def.fx, c.spr.x, c.spr.y - c.spr.displayHeight / 2, 5);
  }

  /** 特效小圖往上飄散。 */
  fx(name: string, x: number, y: number, n = 4): void {
    const scene = this.scene;
    const key = fxTextureKey(name);
    if (!scene.textures.exists(key)) return;
    for (let i = 0; i < n; i++) {
      const p = scene.add.image(x + (Math.random() - 0.5) * 8, y, key).setDepth(9400).setScale(0.7);
      scene.tweens.add({ targets: p, x: p.x + (Math.random() - 0.5) * 22, y: p.y - 14 - Math.random() * 12, alpha: 0, duration: 750 + Math.random() * 300, delay: i * 60, ease: 'Sine.out', onComplete: () => p.destroy() });
    }
  }

  /** 世界座標點到的小動物（取最前面的一個）。 */
  at(wx: number, wy: number): CritterObj | undefined {
    let best: CritterObj | undefined;
    for (const c of this.critters.values()) {
      const b = c.spr.getBounds();
      if (wx >= b.x - 2 && wx <= b.right + 2 && wy >= b.y - 2 && wy <= b.bottom + 2 && (!best || c.spr.depth > best.spr.depth)) best = c;
    }
    return best;
  }

  /** 站在某格上的地面小動物（面對互動用）。 */
  onTile(x: number, y: number): CritterObj | undefined {
    return [...this.critters.values()].find((c) => c.def.behavior !== 'floater' && c.tx === x && c.ty === y);
  }

  // ───────── 結局派對 ─────────
  /**
   * 派對賓客全部到這張圖來：還沒在這裡的就生出來（從門口走進來；instant 則直接站定），
   * 全部都不寫存檔（替身也只是場景裡的樣板）。
   */
  gather(keys: string[], instant = false): void {
    const door = this.host.mapId() === 'hill' ? MAPS.hill.doors[0] : MAPS[this.host.mapId()].start;
    for (const k of keys) {
      this.guests.add(k);
      if (this.critters.has(k)) continue;
      this.spawn(k, false);
      const c = this.critters.get(k)!;
      if (!instant && c.def.behavior === 'walker') { c.spr.setPosition(door.x * T + 8, door.y * T + 16); c.tx = door.x; c.ty = door.y; c.baseY = door.y * T + 16; }
      else if (!instant && c.def.behavior === 'prop') { const sc = c.spr.scale; c.spr.setScale(0); this.scene.tweens.add({ targets: c.spr, scale: sc, duration: 450, ease: 'Back.out' }); }
    }
    this.startParty(instant);
  }

  /** 小動物集合到當前地圖的安全區空格跳舞（instant：不用走過去，直接站定）。 */
  startParty(instant = false): void {
    const scene = this.scene;
    this.partyOn = true;
    // 沒有被占用的廣場格子，分給漫步者與飄浮者
    const propTiles = new Set([...this.critters.values()].filter((c) => c.def.behavior === 'prop').map((c) => `${c.tx},${c.ty}`));
    const me = this.host.tile();
    const spots = plazaCandidates(this.host.mapId()).filter((p) => !propTiles.has(`${p.x},${p.y}`) && !(p.x === me.x && p.y === me.y));
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
    const stride = [7, 5, 3, 1].find((k) => gcd(k, spots.length) === 1)!; // 與格數互質：不會分到同一格
    let i = 0;
    for (const c of this.critters.values()) {
      c.idle?.stop(); c.idle = undefined; c.dance?.stop();
      c.spr.setAngle(0);
      let danceY = c.baseY;
      if (c.def.behavior !== 'prop') {
        const sp = spots[(i++ * stride) % spots.length];
        c.tx = sp.x; c.ty = sp.y;
        danceY = sp.y * T + 16;
        c.baseY = danceY;
        scene.tweens.killTweensOf(c.spr);
        const ty = c.def.behavior === 'floater' ? danceY - 10 : danceY;
        if (instant) c.spr.setPosition(sp.x * T + 8, ty);
        else scene.tweens.add({ targets: c.spr, x: sp.x * T + 8, y: ty, duration: 800, ease: 'Sine.inOut' });
        if (c.def.behavior === 'floater') c.baseY = danceY - 10;
        c.stepping = false;
      } else c.spr.y = c.baseY;
      c.dance = scene.tweens.add({ targets: c.spr, y: c.baseY - 5, duration: 220 + (i % 4) * 40, yoyo: true, repeat: -1, delay: (instant ? 0 : 850) + Math.random() * 300, ease: 'Sine.out' });
    }
  }

  /** 派對結束：停止跳舞，回到平常的樣子；小動物留在原地。 */
  endParty(): void {
    const scene = this.scene;
    this.partyOn = false;
    for (const c of this.critters.values()) {
      c.dance?.stop(); c.dance = undefined;
      scene.tweens.killTweensOf(c.spr);
      if (c.def.behavior === 'floater') scene.tweens.add({ targets: c.spr, y: c.fy, duration: 600, ease: 'Sine.inOut' });
      else { c.spr.y = c.baseY; this.startIdle(c); }
      c.baseY = c.def.behavior === 'floater' ? c.fy : c.baseY;
      c.nextAt = scene.time.now + 600 + Math.random() * 600;
    }
  }

  debug() {
    return [...this.critters.values()].map((c) => ({ key: c.key, behavior: c.def.behavior, tx: c.tx, ty: c.ty, x: Math.round(c.spr.x), y: Math.round(c.spr.y) }));
  }
}
