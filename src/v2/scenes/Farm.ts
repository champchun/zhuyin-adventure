// 農莊鎮探索場景。規則（尋路、擋路者、變彩色）都在純邏輯裡；這裡只負責畫面、輸入與補間動畫。
import Phaser from 'phaser';
import { VIEW_H, VIEW_W, view } from '../../core/view';
import { DIR_VEC, adjacentObstacle, findPath, obstacleAt } from '../core/explore';
import type { Dir } from '../core/explore';
import { activeObstacles, zoneColored } from '../core/obstacle';
import type { SaveV2 } from '../core/save';
import { FARM_TILES, MAP_H, MAP_W, START, TABLE, T, tileKeyAt, walkableTile } from '../data/farmMap';
import type { Pt } from '../data/farmMap';
import type { Obstacle } from '../data/obstacles';
import { REGIONS, regionBounds, regionIdAt } from '../data/regions';
import { obTextureKey } from '../gfx/obstacleArt';
import { ZoneLayer } from '../gfx/zoneLayers';
import type { TileDraw } from '../gfx/zoneLayers';

export interface FarmHooks {
  save: () => SaveV2;
  /** 主角和擋路者互動：場景已經凍結輸入，外面開介面，結束後呼叫 resume()。 */
  onInteract: (ob: Obstacle) => void;
}

const STEP_MS = 140;

interface ObObj { def: Obstacle; spr: Phaser.GameObjects.Image; sh?: Phaser.GameObjects.Image }

export class FarmScene extends Phaser.Scene {
  private hooks!: FarmHooks;
  private layers = new Map<string, ZoneLayer>();
  private obs = new Map<string, ObObj>();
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
  /** 點擊擋路者：走到旁邊後自動互動。 */
  private pending?: string;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private act: Phaser.Input.Keyboard.Key[] = [];

  constructor() { super('Farm'); }

  create() {
    this.hooks = this.registry.get('hooks') as FarmHooks;
    this.layers = new Map(); this.obs.clear();
    this.tx = START.x; this.ty = START.y; this.dir = 'right';
    this.moving = false; this.frozen = false; this.queue = []; this.pending = undefined; this.stepN = 0; this.walking = false;

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    this.act = [this.input.keyboard!.addKey('SPACE'), this.input.keyboard!.addKey('ENTER')];
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p));
    this.scale.on('resize', () => this.applyView());

    // 每個 region 一組灰層＋彩層（只畫屬於該 region 的格子，外框 RenderTexture 取它的外框）
    for (const r of REGIONS) {
      const b = regionBounds(r.id);
      const draws: TileDraw[] = [];
      for (let y = b.y0; y <= b.y1; y++) {
        for (let x = b.x0; x <= b.x1; x++) {
          if (regionIdAt(x, y) === r.id) draws.push({ key: tileKeyAt(FARM_TILES[y][x], x, y), x: (x - b.x0) * T, y: (y - b.y0) * T });
        }
      }
      this.layers.set(r.id, new ZoneLayer(this, b.x0 * T, b.y0 * T, (b.x1 - b.x0 + 1) * T, (b.y1 - b.y0 + 1) * T, draws));
    }
    this.drawTable();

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
    this.layers.forEach((l, id) => l.setColored(zoneColored(save, id), animate));
    const active = activeObstacles(save);
    for (const [id, o] of [...this.obs]) {
      if (active.some((a) => a.id === id)) continue;
      this.obs.delete(id); // 先從表裡拿掉，格子馬上可以走
      this.vanishObstacle(o, animate);
    }
    for (const def of active) if (!this.obs.has(def.id)) this.spawnObstacle(def, save);
  }

  private spawnObstacle(def: Obstacle, save: SaveV2) {
    // 缺口格屬於靠廣場那一側的 region；那一側有顏色才上色（否則灰色）
    const key = obTextureKey(def.kind);
    const colored = zoneColored(save, regionIdAt(def.x, def.y));
    const cx = def.x * T + 8, by = def.y * T + 16;
    const sh = def.kind === 'rps' ? this.add.image(cx, by - 2, 'shadow').setDepth(1) : undefined;
    const spr = this.add.image(cx, by, colored ? key : `${key}_g`).setOrigin(0.5, 1).setDepth(by);
    this.obs.set(def.id, { def, spr, sh });
  }

  /** 通過了：換成彩色圖，輕輕往上飄、淡出，再消失。 */
  private vanishObstacle(o: ObObj, animate: boolean) {
    o.sh?.destroy();
    if (!animate) { o.spr.destroy(); return; }
    o.spr.setTexture(obTextureKey(o.def.kind));
    this.tweens.add({ targets: o.spr, alpha: 0, y: o.spr.y - 6, duration: 700, onComplete: () => o.spr.destroy() });
  }

  /** 開介面（合成台、背包…）時：停止走路、忽略點擊，直到 resume()。 */
  freeze(): void {
    this.frozen = true;
    this.queue = [];
    this.pending = undefined;
  }

  /** 介面關掉後：解除凍結，再把顏色／擋路者同步。 */
  resume(): void {
    this.frozen = false;
    this.refresh(true);
  }

  /** 夥伴原地跳一下（答對時用）。 */
  cheer(): void {
    if (!this.partner) return;
    const p = this.partner;
    this.tweens.add({ targets: p, y: p.y - 6, duration: 140, yoyo: true, repeat: 1, ease: 'Sine.out' });
  }

  /** 合成台：貼圖 v2_table（Task 3 補正式圖；沒有就用暫時的方塊）。格子本身不可走（地形字元 T）。 */
  private drawTable() {
    if (!this.textures.exists('v2_table')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0x8a5a2b).fillRect(0, 4, T, 12).fillStyle(0xc08a4a).fillRect(0, 4, T, 4).fillStyle(0x5a3a1a).fillRect(0, 14, T, 2);
      g.generateTexture('v2_table', T, T);
      g.destroy();
    }
    this.add.image(TABLE.x * T + 8, TABLE.y * T + 16, 'v2_table').setOrigin(0.5, 1).setDepth(TABLE.y * T + 16);
  }

  /** 除錯用：直接把主角放到某格（目視驗證、測試腳本用，不是玩法）。 */
  teleport(x: number, y: number, dir: Dir = 'right') {
    this.tx = x; this.ty = y; this.dir = dir; this.queue = []; this.walking = false;
    this.player.setPosition(x * T + 8, y * T + 16);
    this.partner?.setPosition(x * T + 8, y * T + 16);
    this.syncPlayerTexture();
    this.cameras.main.centerOn(this.player.x, this.player.y);
  }

  debug() {
    return {
      tx: this.tx, ty: this.ty, dir: this.dir, frozen: this.frozen,
      layerAlpha: Object.fromEntries([...this.layers].map(([id, l]) => [id, l.colorAlpha])),
      obstacles: [...this.obs.keys()],
    };
  }

  // ───────── 通行 ─────────
  private obstacleList(): Obstacle[] { return [...this.obs.values()].map((o) => o.def); }
  private walkable(x: number, y: number): boolean {
    return walkableTile(FARM_TILES[y]?.[x]) && !obstacleAt(x, y, this.obstacleList());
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
        await new Promise<void>((r) => this.tweens.add({ targets: this.player, x: n.x * T + 8, y: n.y * T + 16, duration: STEP_MS, ease: 'Linear', onComplete: () => r() }));
      }
    } finally {
      this.moving = false;
      this.lastStepEnd = this.time.now;
    }
    this.finishPending();
  }

  /** 點擊擋路者走到旁邊之後：轉向它並互動。 */
  private finishPending() {
    const id = this.pending;
    if (!id || this.frozen || this.queue.length) return;
    this.pending = undefined;
    const o = this.obs.get(id);
    if (!o) return;
    const d = (Object.keys(DIR_VEC) as Dir[]).find((k) => this.tx + DIR_VEC[k][0] === o.def.x && this.ty + DIR_VEC[k][1] === o.def.y);
    if (!d) return;
    this.dir = d;
    this.walking = false;
    this.syncPlayerTexture();
    this.interact(o.def);
  }

  private interact(ob: Obstacle) {
    this.frozen = true;
    this.queue = [];
    this.pending = undefined;
    this.hooks.onInteract(ob);
  }

  // ───────── 輸入 ─────────
  private onTap(p: Phaser.Input.Pointer) {
    if (this.frozen) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const x = Math.floor(w.x / T), y = Math.floor(w.y / T);
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const ob = obstacleAt(x, y, this.obstacleList());
    if (!ob && !this.walkable(x, y)) return;
    this.pending = undefined;
    const path = findPath({ x: this.tx, y: this.ty }, ob ? (cx, cy) => Math.abs(cx - x) + Math.abs(cy - y) === 1 : (cx, cy) => cx === x && cy === y, (cx, cy) => this.walkable(cx, cy));
    if (!path) return;
    this.marker.setPosition(x * T + 8, y * T + 8).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, alpha: 0, duration: 600, onComplete: () => this.marker.setVisible(false) });
    this.queue = path;
    if (ob) this.pending = ob.id;
    if (this.moving) return; // 正在走：run() 迴圈接著走新路線，走完再互動
    if (path.length) void this.run(); else this.finishPending();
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
    if (this.act.some((k) => Phaser.Input.Keyboard.JustDown(k))) {
      const ob = adjacentObstacle({ x: this.tx, y: this.ty }, this.dir, this.obstacleList());
      if (ob) { this.interact(ob); return; }
    }
    if (this.walking && this.time.now - this.lastStepEnd > 90) { this.walking = false; this.syncPlayerTexture(); }
    let d: Dir | undefined;
    if (this.cursors.left.isDown || this.wasd.A.isDown) d = 'left';
    else if (this.cursors.right.isDown || this.wasd.D.isDown) d = 'right';
    else if (this.cursors.up.isDown || this.wasd.W.isDown) d = 'up';
    else if (this.cursors.down.isDown || this.wasd.S.isDown) d = 'down';
    if (!d) return;
    const [dx, dy] = DIR_VEC[d];
    this.dir = d;
    this.syncPlayerTexture();
    const nx = this.tx + dx, ny = this.ty + dy;
    if (this.walkable(nx, ny)) { this.queue = [{ x: nx, y: ny }]; void this.run(); }
  }
}
