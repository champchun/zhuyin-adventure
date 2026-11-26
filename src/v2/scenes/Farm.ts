// 農莊鎮探索場景。規則（怪物巡邏追擊、尋路、柵欄門、變彩色）都在純邏輯裡；這裡只負責畫面、輸入與補間動畫。
import Phaser from 'phaser';
import { VIEW_H, VIEW_W, view } from '../../core/view';
import { makeMon, stepMonsters, stunMon } from '../../core/monsters';
import type { MonState } from '../../core/monsters';
import { findPath, gateOpen, monVisible, zoneColored, zoneOfMon } from '../core/explore';
import type { SaveV2 } from '../core/save';
import { FARM_MONS, FARM_TILES, MAP_H, MAP_W, PATH_Y, START, T, ZONE_W, tileKeyAt, walkableTile } from '../data/farmMap';
import type { FarmMon, Pt } from '../data/farmMap';
import { FARM_ZONES } from '../data/zone1';
import type { ZoneDef } from '../data/zone1';
import { emojiKey } from '../gfx/textures';
import { ZoneLayer } from '../gfx/zoneLayers';
import type { TileDraw } from '../gfx/zoneLayers';

export interface FarmHooks {
  save: () => SaveV2;
  /** 主角碰到某區的怪物：場景已經凍結輸入，外面開戰鬥，結束後呼叫 resume()。 */
  onContact: (zone: ZoneDef) => void;
}

const STEP_MS = 140;
type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

interface MonObj { def: FarmMon; st: MonState; spr: Phaser.GameObjects.Image; sh: Phaser.GameObjects.Image }

export class FarmScene extends Phaser.Scene {
  private hooks!: FarmHooks;
  private layers: ZoneLayer[] = [];
  private gates = new Map<number, Phaser.GameObjects.Image>();
  private mons = new Map<string, MonObj>();
  private monStates = new Map<string, MonState>();
  private player!: Phaser.GameObjects.Image;
  private pShadow!: Phaser.GameObjects.Image;
  private partner?: Phaser.GameObjects.Image;
  private partnerShadow?: Phaser.GameObjects.Image;
  private marker!: Phaser.GameObjects.Image;
  private tx = START.x;
  private ty = START.y;
  private dir: Dir = 'right';
  /** 累計步數：奇偶決定走路貼圖，下／上面向時還會左右翻轉，看起來像兩腳交替。 */
  private stepN = 0;
  /** 正在走路（連續按住方向鍵時，兩步之間不會閃回站姿）。 */
  private walking = false;
  private lastStepEnd = 0;
  private moving = false;
  private frozen = false;
  private queue: Pt[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() { super('Farm'); }

  create() {
    this.hooks = this.registry.get('hooks') as FarmHooks;
    this.layers = []; this.gates.clear(); this.mons.clear(); this.monStates.clear();
    this.tx = START.x; this.ty = START.y; this.dir = 'right';
    this.moving = false; this.frozen = false; this.queue = []; this.stepN = 0; this.walking = false;

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p));
    this.scale.on('resize', () => this.applyView());

    // 各區的灰層＋彩層
    FARM_ZONES.forEach((_, i) => {
      const draws: TileDraw[] = [];
      for (let y = 0; y < MAP_H; y++) {
        for (let x = i * ZONE_W; x < (i + 1) * ZONE_W; x++) draws.push({ key: tileKeyAt(FARM_TILES[y][x], x, y), x: (x - i * ZONE_W) * T, y: y * T });
      }
      this.layers.push(new ZoneLayer(this, i * ZONE_W * T, 0, ZONE_W * T, MAP_H * T, draws));
    });
    // 柵欄門（第 1～4 區入口；第 0 區沒有）
    for (let i = 1; i < FARM_ZONES.length; i++) {
      this.gates.set(i, this.add.image(i * ZONE_W * T + 8, PATH_Y * T + 16, 'v2_gate').setOrigin(0.5, 1).setDepth(PATH_Y * T + 16));
    }

    this.marker = this.add.image(0, 0, 'spark').setVisible(false).setDepth(5000);
    this.pShadow = this.add.image(0, 0, 'shadow').setDepth(1);
    this.player = this.add.image(this.tx * T + 8, this.ty * T + 16, 'v2_player_side_0').setOrigin(0.5, 1);
    this.syncPlayerTexture();
    const partner = this.hooks.save().partner;
    if (partner) {
      this.partnerShadow = this.add.image(0, 0, 'shadow').setDepth(1).setScale(0.8);
      this.partner = this.add.image(this.tx * T + 8, this.ty * T + 16, `v2_partner_${partner}`).setOrigin(0.5, 1);
    }

    this.cameras.main.startFollow(this.player, true, 0.2, 0.2);
    this.cameras.main.roundPixels = true;
    this.applyView();
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.refresh(false);
  }

  private applyView() {
    const c = this.cameras.main;
    c.setZoom(view.zoom);
    const mw = MAP_W * T, mh = MAP_H * T;
    c.setBounds(Math.min(0, (mw - VIEW_W) / 2), Math.min(0, (mh - VIEW_H) / 2), Math.max(mw, VIEW_W), Math.max(mh, VIEW_H));
    if (this.player) c.centerOn(this.player.x, this.player.y);
  }

  // ───────── 依存檔同步 ─────────
  refresh(animate: boolean): void {
    const save = this.hooks.save();
    FARM_ZONES.forEach((z, i) => this.layers[i].setColored(zoneColored(z, save), animate));
    for (const [i, g] of [...this.gates]) {
      if (!gateOpen(save, i)) continue;
      this.gates.delete(i); // 先從表裡拿掉，格子馬上可以走
      if (animate) this.tweens.add({ targets: g, alpha: 0, duration: 500, onComplete: () => g.destroy() });
      else g.destroy();
    }
    for (const def of FARM_MONS) {
      const visible = monVisible(def, save);
      const obj = this.mons.get(def.id);
      if (visible && !obj) this.spawnMon(def);
      else if (!visible && obj) this.vanishMon(obj, animate);
    }
  }

  private spawnMon(def: FarmMon) {
    let st = this.monStates.get(def.id);
    if (!st) { st = makeMon({ id: def.id, x: def.x, y: def.y, ai: def.ai, patrol: def.patrol }); this.monStates.set(def.id, st); }
    const sh = this.add.image(st.x * T + 8, st.y * T + 14, 'shadow').setDepth(1);
    const spr = this.add.image(st.x * T + 8, st.y * T + 16, `${emojiKey(def.emoji)}_s`).setOrigin(0.5, 1).setScale(0.625).setDepth(st.y * T + T);
    this.mons.set(def.id, { def, st, spr, sh });
  }

  /** 名字找回來了：先換成彩色圖放大淡出，再消失。 */
  private vanishMon(o: MonObj, animate: boolean) {
    this.mons.delete(o.def.id);
    o.sh.destroy();
    if (!animate) { o.spr.destroy(); return; }
    o.spr.setTexture(emojiKey(o.def.emoji));
    this.tweens.add({ targets: o.spr, scale: 1, alpha: 0, y: o.spr.y - 8, duration: 700, onComplete: () => o.spr.destroy() });
  }

  /** 戰鬥關掉後：解除凍結，怪物暫停幾回合（不會馬上又撞上），再把顏色／柵欄／怪物同步。 */
  resume(): void {
    this.frozen = false;
    for (const st of this.monStates.values()) stunMon(st);
    this.refresh(true);
  }

  debug() {
    return {
      tx: this.tx, ty: this.ty, frozen: this.frozen,
      layerAlpha: this.layers.map((l) => l.colorAlpha),
      gates: [...this.gates.keys()].sort((a, b) => a - b),
      mons: [...this.mons.keys()],
    };
  }

  // ───────── 通行與怪物回合 ─────────
  private gateClosedAt(x: number, y: number): boolean {
    return y === PATH_Y && x % ZONE_W === 0 && this.gates.has(x / ZONE_W);
  }
  private monAt(x: number, y: number): boolean {
    for (const o of this.mons.values()) if (o.st.x === x && o.st.y === y) return true;
    return false;
  }
  private walkable(x: number, y: number): boolean {
    return walkableTile(FARM_TILES[y]?.[x]) && !this.gateClosedAt(x, y) && !this.monAt(x, y);
  }
  private blockedForMonsters(x: number, y: number): boolean {
    return !walkableTile(FARM_TILES[y]?.[x]) || this.gateClosedAt(x, y);
  }

  /** 主角剛走一步，輪到怪物（同步回合制，重用一代的規則）。回傳怪物移動動畫與碰到主角的怪物。 */
  private monsterTurn(): { done: Promise<void>; contact?: FarmMon } {
    const live = [...this.mons.values()];
    if (!live.length) return { done: Promise.resolve() };
    const res = stepMonsters(live.map((o) => o.st), { x: this.tx, y: this.ty }, (x, y) => this.blockedForMonsters(x, y));
    const tweens: Promise<void>[] = [];
    for (const mv of res.moves) {
      const o = this.mons.get(mv.id)!;
      o.spr.setDepth(mv.to.y * T + T);
      tweens.push(new Promise<void>((r) => this.tweens.add({ targets: o.spr, x: mv.to.x * T + 8, y: mv.to.y * T + 16, duration: STEP_MS, ease: 'Linear', onComplete: () => r() })));
      this.tweens.add({ targets: o.sh, x: mv.to.x * T + 8, y: mv.to.y * T + 14, duration: STEP_MS, ease: 'Linear' });
    }
    return { done: Promise.all(tweens).then(() => undefined), contact: res.contact ? this.mons.get(res.contact)?.def : undefined };
  }

  private async run() {
    if (this.moving) return;
    this.moving = true;
    try {
      while (this.queue.length && !this.frozen) {
        const n = this.queue.shift()!;
        if (!this.walkable(n.x, n.y)) { this.queue = []; break; }
        this.dir = n.x > this.tx ? 'right' : n.x < this.tx ? 'left' : n.y > this.ty ? 'down' : 'up';
        this.stepN++;
        this.walking = true;
        this.syncPlayerTexture();
        const prev = { x: this.tx, y: this.ty };
        this.tx = n.x; this.ty = n.y;
        if (this.partner) this.tweens.add({ targets: this.partner, x: prev.x * T + 8, y: prev.y * T + 16, duration: STEP_MS, ease: 'Linear' });
        const mt = this.monsterTurn();
        await Promise.all([
          new Promise<void>((r) => this.tweens.add({ targets: this.player, x: n.x * T + 8, y: n.y * T + 16, duration: STEP_MS, ease: 'Linear', onComplete: () => r() })),
          mt.done,
        ]);
        if (mt.contact) { this.queue = []; this.contact(mt.contact); break; }
      }
    } finally {
      this.moving = false;
      this.lastStepEnd = this.time.now;
    }
  }

  private contact(def: FarmMon) {
    this.frozen = true;
    this.queue = [];
    this.hooks.onContact(zoneOfMon(def));
  }

  // ───────── 輸入 ─────────
  private onTap(p: Phaser.Input.Pointer) {
    if (this.frozen) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const x = Math.floor(w.x / T), y = Math.floor(w.y / T);
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const onMon = this.monAt(x, y);
    if (!onMon && !this.walkable(x, y)) return;
    const path = findPath({ x: this.tx, y: this.ty }, onMon ? (cx, cy) => Math.abs(cx - x) + Math.abs(cy - y) === 1 : (cx, cy) => cx === x && cy === y, (cx, cy) => this.walkable(cx, cy));
    if (!path) return;
    this.marker.setPosition(x * T + 8, y * T + 8).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, alpha: 0, duration: 600, onComplete: () => this.marker.setVisible(false) });
    this.queue = path;
    void this.run();
  }

  private syncPlayerTexture() {
    const walking = this.walking;
    const odd = this.stepN % 2 === 1;
    if (this.dir === 'left' || this.dir === 'right') {
      // 側面：站＝_0；走時 _1 與 _0 交替
      this.player.setTexture(`v2_player_side_${walking && odd ? 1 : 0}`).setFlipX(this.dir === 'left');
    } else {
      // 正面／背面：走時一律用 _1，隔一步左右翻轉＝換腳
      this.player.setTexture(`v2_player_${this.dir}_${walking ? 1 : 0}`).setFlipX(walking && !odd);
    }
  }

  update() {
    this.player.setDepth(this.player.y);
    this.pShadow.setPosition(this.player.x, this.player.y - 2);
    if (this.partner && this.partnerShadow) {
      this.partner.setDepth(this.partner.y - 0.5);
      this.partnerShadow.setPosition(this.partner.x, this.partner.y - 2);
    }
    if (this.moving || this.frozen) return;
    if (this.walking && this.time.now - this.lastStepEnd > 90) { this.walking = false; this.syncPlayerTexture(); }
    let d: Dir | undefined;
    if (this.cursors.left.isDown || this.wasd.A.isDown) d = 'left';
    else if (this.cursors.right.isDown || this.wasd.D.isDown) d = 'right';
    else if (this.cursors.up.isDown || this.wasd.W.isDown) d = 'up';
    else if (this.cursors.down.isDown || this.wasd.S.isDown) d = 'down';
    if (!d) return;
    const [dx, dy] = DIRS[d];
    this.dir = d;
    this.syncPlayerTexture();
    const nx = this.tx + dx, ny = this.ty + dy;
    if (this.walkable(nx, ny)) { this.queue = [{ x: nx, y: ny }]; void this.run(); }
  }
}
