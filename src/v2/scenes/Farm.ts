// 農莊鎮探索場景。規則（尋路、擋路者、變彩色）都在純邏輯裡；這裡只負責畫面、輸入與補間動畫。
import Phaser from 'phaser';
import { VIEW_H, VIEW_W, view } from '../../core/view';
import { STATIONARY, SPAWN, needsParty, ownedCritters, plazaCandidates, propSlot, wanderStep } from '../core/critters';
import { DIR_VEC, findPath, obstacleAt } from '../core/explore';
import type { Dir } from '../core/explore';
import { activeObstacles, zoneColored } from '../core/obstacle';
import { hasSeen } from '../core/save';
import type { SaveV2 } from '../core/save';
import { critterDef, CRITTERS } from '../data/recipes';
import type { CritterDef } from '../data/critters';
import { MAPS, MAP_H, MAP_W, T, tileKeyAt, walkableTile } from '../data/maps';
import type { Pt } from '../data/maps';
import type { Obstacle } from '../data/obstacles';
import { regionBounds, regionIdAt } from '../data/regions';

// TODO(M2b-TC)：暫時轉接層——場景只載入 farm；Task C 改成多地圖。
const REGIONS = MAPS.farm.regions;
const FARM_TILES = MAPS.farm.tiles;
const START = MAPS.farm.start;
// 合成台已從地圖移除（改由工具鈕開）；暫時放在地圖外，Task C 會整段刪掉。
const TABLE: Pt = { x: -4, y: -4 };
const NPC_POS = { doctor: { x: 3, y: 7 }, granny: { x: 6, y: 9 }, grandpa: { x: 7, y: 9 } } as const;
const regionIdHere = (x: number, y: number): string => regionIdAt('farm', x, y);
import { critterTextureKey, fxTextureKey } from '../gfx/critterArt';
import { npcTextureKey } from '../gfx/characterArt';
import type { NpcId } from '../gfx/characterArt';
import { obTextureKey } from '../gfx/obstacleArt';
import { ZoneLayer } from '../gfx/zoneLayers';
import type { TileDraw } from '../gfx/zoneLayers';

export interface FarmHooks {
  save: () => SaveV2;
  /** 主角和擋路者／合成台／NPC 互動：場景已經凍結輸入，外面開介面，結束後呼叫 resume()。 */
  onInteract: (t: Interactable) => void;
  /** 場景建好之後呼叫一次（開場對話用）。 */
  onReady?: () => void;
  /** 七位都通過、還沒辦過派對：場景已經凍結並讓小動物集合，外面播對話，結束後呼叫 resume()。 */
  onParty?: () => void;
}

export type Interactable = { kind: 'obstacle'; ob: Obstacle } | { kind: 'table' } | { kind: 'npc'; id: NpcId };

const STEP_MS = 140;

interface CritterObj {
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

interface ObObj { def: Obstacle; spr: Phaser.GameObjects.Image; sh?: Phaser.GameObjects.Image; q: Phaser.GameObjects.Image }

export class FarmScene extends Phaser.Scene {
  private hooks!: FarmHooks;
  private layers = new Map<string, ZoneLayer>();
  private obs = new Map<string, ObObj>();
  private npcs = new Map<NpcId, Phaser.GameObjects.Image>();
  private critters = new Map<string, CritterObj>();
  private ready = false;
  private partyOn = false;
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
  /** 點擊擋路者／合成台／NPC：走到旁邊後自動互動。 */
  private pending?: Interactable;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private act: Phaser.Input.Keyboard.Key[] = [];
  /** 觸控 D-Pad 按住的方向（鍵盤優先）與互動鈕的待處理按下。 */
  private heldDir: Dir | null = null;
  private actionQueued = false;

  constructor() { super('Farm'); }

  create() {
    this.hooks = this.registry.get('hooks') as FarmHooks;
    this.layers = new Map(); this.obs.clear(); this.npcs.clear(); this.critters.clear(); this.ready = false; this.partyOn = false;
    this.tx = START.x; this.ty = START.y; this.dir = 'right';
    this.moving = false; this.frozen = false; this.queue = []; this.pending = undefined; this.stepN = 0; this.walking = false;
    this.heldDir = null; this.actionQueued = false;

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
          if (regionIdHere(x, y) === r.id) draws.push({ key: tileKeyAt(FARM_TILES[y][x], x, y), x: (x - b.x0) * T, y: (y - b.y0) * T });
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
    this.ready = true;
    this.hooks.onReady?.();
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
    const active = activeObstacles(save, 'farm');
    for (const [id, o] of [...this.obs]) {
      if (active.some((a) => a.id === id)) continue;
      this.obs.delete(id); // 先從表裡拿掉，格子馬上可以走
      this.vanishObstacle(o, animate);
    }
    for (const def of active) if (!this.obs.has(def.id)) this.spawnObstacle(def);
    this.syncNpcs(animate);
    this.syncCritters(save, animate);
    if (animate && !this.frozen) this.maybeParty(); // 疊層還開著（frozen）時不辦，等 resume()
  }

  /** NPC：博士一直站在合成台旁；婆婆、爺爺辦過派對（或正在辦）之後留在廣場。 */
  private syncNpcs(animate = false) {
    const save = this.hooks.save();
    if (!this.npcs.has('doctor')) this.spawnNpc('doctor', false);
    if (this.partyOn || hasSeen(save, 'partySeen')) {
      for (const id of ['granny', 'grandpa'] as NpcId[]) if (!this.npcs.has(id)) this.spawnNpc(id, animate);
    }
  }

  private spawnNpc(id: NpcId, pop: boolean) {
    const p = NPC_POS[id];
    const by = p.y * T + 16;
    const spr = this.add.image(p.x * T + 8, by, npcTextureKey(id)).setOrigin(0.5, 1).setDepth(by);
    this.npcs.set(id, spr);
    if (pop) { spr.setAlpha(0); this.tweens.add({ targets: spr, alpha: 1, duration: 500 }); this.fx('sparkle', spr.x, by - 12); }
  }

  // ───────── 小動物（三種模板：walker／prop／floater，全由 CRITTER_DEFS 驅動）─────────
  private syncCritters(save: SaveV2, animate: boolean) {
    const owned = ownedCritters(save);
    for (const [k, c] of [...this.critters]) {
      if (owned.includes(k)) continue;
      this.critters.delete(k); c.idle?.stop(); c.dance?.stop(); this.tweens.killTweensOf(c.spr); c.bubble?.destroy(); c.spr.destroy();
    }
    for (const k of owned) if (!this.critters.has(k)) this.spawnCritter(k, animate);
  }

  private spawnCritter(key: string, pop: boolean) {
    const def = critterDef(key)!;
    const idx = CRITTERS.indexOf(key);
    const spr = this.add.image(0, 0, critterTextureKey(key, 0)).setOrigin(0.5, 1);
    const c: CritterObj = { key, def, spr, tx: 0, ty: 0, baseY: 0, fy: 0, speed: 0, nextAt: this.time.now + 500 + Math.random() * 600, stepping: false, frame: 0 };
    if (def.behavior === 'floater') {
      const n = [...this.critters.values()].filter((o) => o.def.behavior === 'floater').length;
      c.fy = 92 + (n % 4) * 13; c.speed = 7 + (idx % 4) * 2.5; c.baseY = c.fy;
      spr.setPosition(((idx * 97) % (MAP_W * T)), c.fy).setDepth(8000);
    } else {
      const home = def.behavior === 'prop' || STATIONARY.includes(key) ? propSlot(key, idx) : this.freeSpawn(c);
      c.tx = home.x; c.ty = home.y; c.baseY = home.y * T + 16;
      spr.setPosition(home.x * T + 8, c.baseY).setDepth(c.baseY);
    }
    this.critters.set(key, c);
    this.startIdle(c);
    if (pop) {
      const sc = spr.scale; spr.setScale(0);
      this.tweens.add({ targets: spr, scale: sc, duration: 350, ease: 'Back.out' });
      this.fx('sparkle', spr.x, spr.y - 8, 3);
    }
  }

  /** 合成台旁最近的空格（出生點已被占用就往外找，不重疊）。 */
  private freeSpawn(c: CritterObj): Pt {
    for (let r = 0; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        const dx = r - Math.abs(dy);
        for (const x of dx === 0 ? [SPAWN.x] : [SPAWN.x - dx, SPAWN.x + dx]) {
          const y = SPAWN.y + dy;
          if (this.critterCanStand(c, x, y)) return { x, y };
        }
      }
    }
    return SPAWN;
  }

  /** 站著不動時的小動作：靜物輕輕擺動、魚原地小跳；漫步者與飄浮者沒有。 */
  private startIdle(c: CritterObj) {
    c.idle?.stop(); c.idle = undefined;
    if (c.def.behavior === 'prop') {
      c.spr.setAngle(-3);
      c.idle = this.tweens.add({ targets: c.spr, angle: 3, duration: 900 + (c.key.length % 3) * 150, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else if (STATIONARY.includes(c.key)) {
      c.idle = this.tweens.add({ targets: c.spr, y: c.baseY - 4, duration: 260, yoyo: true, repeat: -1, repeatDelay: 700, delay: Math.random() * 600, ease: 'Sine.out' });
    }
  }

  /** 漫步者能不能走到這格：可走、已彩色、不擋出生點與合成台前一格、不壓人和其他小動物、不離出生點太遠。 */
  private critterCanStand(c: CritterObj, x: number, y: number): boolean {
    if (!this.walkable(x, y)) return false;
    if (!zoneColored(this.hooks.save(), regionIdHere(x, y))) return false;
    if ((x === START.x && y === START.y) || (x === TABLE.x && y === TABLE.y + 1)) return false;
    if (x === this.tx && y === this.ty) return false;
    if (Math.abs(x - SPAWN.x) + Math.abs(y - SPAWN.y) > LEASH) return false;
    for (const o of this.critters.values()) if (o !== c && o.def.behavior !== 'floater' && o.tx === x && o.ty === y) return false;
    // 已持有的靜物／原地小跳者的固定格（它們可能還沒生成），也不能站
    for (const k of ownedCritters(this.hooks.save())) {
      if (k === c.key) continue;
      const d = critterDef(k);
      if (d && (d.behavior === 'prop' || STATIONARY.includes(k))) { const p = propSlot(k, CRITTERS.indexOf(k)); if (p.x === x && p.y === y) return false; }
    }
    return true;
  }

  private updateCritters(time: number, delta: number) {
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
      const n = wanderStep({ x: c.tx, y: c.ty }, Math.random, (x, y) => this.critterCanStand(c, x, y));
      if (n.x === c.tx && n.y === c.ty) { c.nextAt = time + 600 + Math.random() * 600; continue; }
      if (n.x !== c.tx) c.spr.setFlipX(n.x < c.tx);
      c.tx = n.x; c.ty = n.y; c.baseY = n.y * T + 16; c.stepping = true;
      c.frame = 1 - c.frame;
      c.spr.setTexture(critterTextureKey(c.key, c.frame));
      this.tweens.add({ targets: c.spr, x: n.x * T + 8, y: c.baseY, duration: 320, ease: 'Linear', onComplete: () => {
        c.stepping = false; c.spr.setTexture(critterTextureKey(c.key, 0)); c.nextAt = this.time.now + 600 + Math.random() * 600;
      } });
    }
  }

  /** 點小動物：冒出 say 氣泡＋fx 粒子，約 1.2 秒；不開疊層、不凍結。 */
  private critterSay(c: CritterObj) {
    c.bubble?.destroy();
    const txt = this.add.text(0, 0, c.def.say, { fontFamily: 'sans-serif', fontStyle: 'bold', fontSize: '9px', color: '#2b1b00', resolution: view.zoom }).setOrigin(0.5);
    const w = Math.ceil(txt.width) + 8, h = Math.ceil(txt.height) + 4;
    const bg = this.add.graphics();
    bg.fillStyle(0xfff6dc, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 4).lineStyle(1, 0x7a4a1a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 4);
    bg.fillStyle(0xfff6dc, 1).fillTriangle(-3, h / 2 - 1, 3, h / 2 - 1, 0, h / 2 + 3);
    const top = c.spr.y - c.spr.displayHeight - h / 2 - 5;
    const box = this.add.container(c.spr.x, top, [bg, txt]).setDepth(9500);
    c.bubble = box;
    this.tweens.add({ targets: box, y: top - 5, alpha: { from: 1, to: 0 }, duration: 1200, ease: 'Sine.out', onComplete: () => { box.destroy(); if (c.bubble === box) c.bubble = undefined; } });
    if (!c.stepping && !c.hopping && !this.partyOn && !STATIONARY.includes(c.key)) {
      c.hopping = true; // 走路或正在跳時不疊加
      this.tweens.add({ targets: c.spr, y: c.baseY - 3, duration: 100, yoyo: true, onComplete: () => { c.hopping = false; c.spr.y = c.baseY; } });
    }
    this.fx(c.def.fx, c.spr.x, c.spr.y - c.spr.displayHeight / 2, 5);
  }

  /** 特效小圖往上飄散。 */
  private fx(name: string, x: number, y: number, n = 4) {
    const key = fxTextureKey(name);
    if (!this.textures.exists(key)) return;
    for (let i = 0; i < n; i++) {
      const p = this.add.image(x + (Math.random() - 0.5) * 8, y, key).setDepth(9400).setScale(0.7);
      this.tweens.add({ targets: p, x: p.x + (Math.random() - 0.5) * 22, y: p.y - 14 - Math.random() * 12, alpha: 0, duration: 750 + Math.random() * 300, delay: i * 60, ease: 'Sine.out', onComplete: () => p.destroy() });
    }
  }

  private critterAtPoint(wx: number, wy: number): CritterObj | undefined {
    let best: CritterObj | undefined;
    for (const c of this.critters.values()) {
      const b = c.spr.getBounds();
      if (wx >= b.x - 2 && wx <= b.right + 2 && wy >= b.y - 2 && wy <= b.bottom + 2 && (!best || c.spr.depth > best.spr.depth)) best = c;
    }
    return best;
  }

  // ───────── 結局派對 ─────────
  /** 七位都通過、還沒辦過派對才辦（只辦一次；辦完由 main 存 partySeen）。 */
  maybeParty(): void {
    if (!this.ready || this.partyOn || !needsParty(this.hooks.save())) return;
    this.partyOn = true;
    this.freeze();
    this.syncNpcs(true);
    // 沒有被占用的廣場格子，分給漫步者與飄浮者
    const propTiles = new Set([...this.critters.values()].filter((c) => c.def.behavior === 'prop').map((c) => `${c.tx},${c.ty}`));
    const spots = plazaCandidates().filter((p) => !propTiles.has(`${p.x},${p.y}`));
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
        this.tweens.killTweensOf(c.spr);
        this.tweens.add({ targets: c.spr, x: sp.x * T + 8, y: c.def.behavior === 'floater' ? danceY - 10 : danceY, duration: 800, ease: 'Sine.inOut' });
        if (c.def.behavior === 'floater') c.baseY = danceY - 10;
        c.stepping = false;
      } else c.spr.y = c.baseY;
      c.dance = this.tweens.add({ targets: c.spr, y: c.baseY - 5, duration: 220 + (i % 4) * 40, yoyo: true, repeat: -1, delay: 850 + Math.random() * 300, ease: 'Sine.out' });
    }
    this.time.delayedCall(900, () => this.fx('sparkle', START.x * T + 8, START.y * T - 24, 8));
    this.hooks.onParty?.();
  }

  /** 派對結束（對話關掉、resume 時）：停止跳舞，回到平常的樣子；NPC 與小動物留在廣場。 */
  private endParty() {
    this.partyOn = false;
    for (const c of this.critters.values()) {
      c.dance?.stop(); c.dance = undefined;
      this.tweens.killTweensOf(c.spr);
      if (c.def.behavior === 'floater') this.tweens.add({ targets: c.spr, y: c.fy, duration: 600, ease: 'Sine.inOut' });
      else { c.spr.y = c.baseY; this.startIdle(c); }
      c.baseY = c.def.behavior === 'floater' ? c.fy : c.baseY;
      c.nextAt = this.time.now + 600 + Math.random() * 600;
    }
  }

  private spawnObstacle(def: Obstacle) {
    // 還沒通過的擋路者一律灰色，頭上有一個上下跳動的「？」；通過時才換回彩色圖
    const key = obTextureKey(def.kind);
    const cx = def.x * T + 8, by = def.y * T + 16;
    const sh = def.kind === 'rps' ? this.add.image(cx, by - 2, 'shadow').setDepth(1) : undefined;
    const spr = this.add.image(cx, by, `${key}_g`).setOrigin(0.5, 1).setDepth(by);
    const qy = by - spr.height - 1;
    const q = this.add.image(cx, qy, 'v2_qmark').setOrigin(0.5, 1).setDepth(by + 1);
    this.tweens.add({ targets: q, y: qy - 3, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.obs.set(def.id, { def, spr, sh, q });
  }

  /** 通過了：彩色波紋＋換成彩色圖，輕輕往上飄、淡出，再消失。 */
  private vanishObstacle(o: ObObj, animate: boolean) {
    o.sh?.destroy();
    this.tweens.killTweensOf(o.q);
    if (!animate) { o.q.destroy(); o.spr.destroy(); return; }
    o.spr.setTexture(obTextureKey(o.def.kind));
    this.tweens.add({ targets: o.q, alpha: 0, y: o.q.y - 8, duration: 500, onComplete: () => o.q.destroy() });
    this.tweens.add({ targets: o.spr, alpha: 0, y: o.spr.y - 6, duration: 700, onComplete: () => o.spr.destroy() });
    this.ripple(o.def.x * T + 8, o.def.y * T + 8);
  }

  /** 彩色波紋：兩圈由小變大、淡出的圓環。 */
  private ripple(x: number, y: number) {
    [0xffd84a, 0x7be0ff].forEach((color, i) => {
      const g = this.add.graphics({ x, y }).setDepth(9000);
      g.lineStyle(2, color, 1).strokeCircle(0, 0, 8);
      g.setScale(0.3);
      this.tweens.add({ targets: g, scale: 4 + i * 1.5, alpha: 0, duration: 800, delay: i * 140, ease: 'Sine.out', onComplete: () => g.destroy() });
    });
  }

  /** 開介面（合成台、背包…）時：停止走路、忽略點擊，直到 resume()。 */
  freeze(): void {
    this.frozen = true;
    this.queue = [];
    this.pending = undefined;
    this.heldDir = null; this.actionQueued = false;
  }

  /** 觸控 D-Pad：持續方向（null＝放開）。與鍵盤並存，鍵盤優先；凍結時忽略。 */
  setHeldDir(dir: Dir | null): void { this.heldDir = this.frozen ? null : dir; }

  /** 觸控互動鈕：等同按 Space（面對東西就互動；正在走的話走完這步再處理）。 */
  pressAction(): void { if (!this.frozen) this.actionQueued = true; }

  /** 介面關掉後：解除凍結，再把顏色／擋路者同步。 */
  resume(): void {
    this.frozen = false;
    if (this.partyOn) this.endParty();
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
      npcs: [...this.npcs.keys()],
      partyOn: this.partyOn,
      critters: [...this.critters.values()].map((c) => ({ key: c.key, behavior: c.def.behavior, tx: c.tx, ty: c.ty, x: Math.round(c.spr.x), y: Math.round(c.spr.y) })),
    };
  }

  // ───────── 通行 ─────────
  private obstacleList(): Obstacle[] { return [...this.obs.values()].map((o) => o.def); }
  private walkable(x: number, y: number): boolean {
    return walkableTile(FARM_TILES[y]?.[x]) && !obstacleAt(x, y, this.obstacleList()) && !this.npcAt(x, y);
  }
  private npcAt(x: number, y: number): NpcId | undefined {
    return ([...this.npcs.keys()]).find((id) => NPC_POS[id].x === x && NPC_POS[id].y === y);
  }
  /** 某格上可互動的東西：擋路者、合成台、NPC。 */
  private interactableAt(x: number, y: number): Interactable | undefined {
    const ob = obstacleAt(x, y, this.obstacleList());
    if (ob) return { kind: 'obstacle', ob };
    if (x === TABLE.x && y === TABLE.y) return { kind: 'table' };
    const id = this.npcAt(x, y);
    return id ? { kind: 'npc', id } : undefined;
  }
  private posOf(t: Interactable): Pt {
    return t.kind === 'obstacle' ? { x: t.ob.x, y: t.ob.y } : t.kind === 'table' ? TABLE : NPC_POS[t.id];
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

  /** 點擊目標走到旁邊之後：轉向它並互動。 */
  private finishPending() {
    const t = this.pending;
    if (!t || this.frozen || this.queue.length) return;
    this.pending = undefined;
    const p = this.posOf(t);
    const d = (Object.keys(DIR_VEC) as Dir[]).find((k) => this.tx + DIR_VEC[k][0] === p.x && this.ty + DIR_VEC[k][1] === p.y);
    if (!d) return;
    this.dir = d;
    this.walking = false;
    this.syncPlayerTexture();
    this.interact(t);
  }

  private interact(t: Interactable) {
    this.frozen = true;
    this.queue = [];
    this.pending = undefined;
    this.hooks.onInteract(t);
  }

  // ───────── 輸入 ─────────
  private onTap(p: Phaser.Input.Pointer) {
    if (this.frozen) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const x = Math.floor(w.x / T), y = Math.floor(w.y / T);
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const hit = this.critterAtPoint(w.x, w.y);
    if (hit) { this.critterSay(hit); return; }
    const target = this.interactableAt(x, y);
    if (!target && !this.walkable(x, y)) return;
    this.pending = undefined;
    const path = findPath({ x: this.tx, y: this.ty }, target ? (cx, cy) => Math.abs(cx - x) + Math.abs(cy - y) === 1 : (cx, cy) => cx === x && cy === y, (cx, cy) => this.walkable(cx, cy));
    if (!path) return;
    this.marker.setPosition(x * T + 8, y * T + 8).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, alpha: 0, duration: 600, onComplete: () => this.marker.setVisible(false) });
    this.queue = path;
    if (target) this.pending = target;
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

  update(time: number, delta: number) {
    this.updateCritters(time, delta);
    this.player.setDepth(this.player.y);
    this.pShadow.setPosition(this.player.x, this.player.y - 2);
    if (this.partner && this.partnerShadow) {
      this.partner.setDepth(this.partner.y - 0.5);
      this.partnerShadow.setPosition(this.partner.x, this.partner.y - 2);
    }
    if (this.moving || this.frozen) return;
    const pressed = this.act.some((k) => Phaser.Input.Keyboard.JustDown(k)) || this.actionQueued;
    this.actionQueued = false;
    if (pressed) {
      const [fx, fy] = DIR_VEC[this.dir];
      const t = this.interactableAt(this.tx + fx, this.ty + fy);
      if (t) { this.interact(t); return; }
      const near = [...this.critters.values()].find((c) => c.def.behavior !== 'floater' && c.tx === this.tx + fx && c.ty === this.ty + fy);
      if (near) { this.critterSay(near); return; }
    }
    if (this.walking && this.time.now - this.lastStepEnd > 90) { this.walking = false; this.syncPlayerTexture(); }
    let d: Dir | undefined;
    if (this.cursors.left.isDown || this.wasd.A.isDown) d = 'left';
    else if (this.cursors.right.isDown || this.wasd.D.isDown) d = 'right';
    else if (this.cursors.up.isDown || this.wasd.W.isDown) d = 'up';
    else if (this.cursors.down.isDown || this.wasd.S.isDown) d = 'down';
    else if (this.heldDir) d = this.heldDir;
    if (!d) return;
    const [dx, dy] = DIR_VEC[d];
    this.dir = d;
    this.syncPlayerTexture();
    const nx = this.tx + dx, ny = this.ty + dy;
    if (this.walkable(nx, ny)) { this.queue = [{ x: nx, y: ny }]; void this.run(); }
  }
}
