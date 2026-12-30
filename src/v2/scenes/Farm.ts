// 探索場景（農莊／營地／山坡三張 18×14 小地圖）。規則（尋路、擋路者、變彩色）都在純邏輯裡；
// 這裡只負責畫面、輸入與補間動畫。一次只存在一張地圖的物件；小動物與派對編排在 critterLayer。
import Phaser from 'phaser';
import { VIEW_H, VIEW_W, view } from '../../core/view';
import { needsParty, partyCritters } from '../core/critters';
import { DIR_VEC, findPath, obstacleAt } from '../core/explore';
import type { Dir } from '../core/explore';
import { arriveFor, nextMapFor } from '../core/mapSwitch';
import { activeObstacles, zoneColored } from '../core/obstacle';
import { hasSeen } from '../core/save';
import type { SaveV2 } from '../core/save';
import { HILL_PARTY_NPCS, MAPS, MAP_H, MAP_W, T, isMapId, tileKeyAt, walkableTile } from '../data/maps';
import type { MapDef, MapId, Pt } from '../data/maps';
import type { Obstacle } from '../data/obstacles';
import type { PuzzleId } from '../data/puzzles';
import { regionBounds, regionIdAt } from '../data/regions';
import { npcTextureKey } from '../gfx/characterArt';
import type { NpcId } from '../gfx/characterArt';
import { obTextureKey } from '../gfx/obstacleArt';
import { launchFireworks } from '../gfx/fireworks';
import type { Fireworks } from '../gfx/fireworks';
import { ZoneLayer } from '../gfx/zoneLayers';
import type { TileDraw } from '../gfx/zoneLayers';
import { CritterLayer } from './critterLayer';
import { PUZZLES } from '../data/puzzles';

export interface FarmHooks {
  save: () => SaveV2;
  /** 主角和擋路者／NPC 互動：場景已經凍結輸入，外面開介面，結束後呼叫 resume()。 */
  onInteract: (t: Interactable) => void;
  /** 場景建好之後呼叫一次（開場對話用）。 */
  onReady?: () => void;
  /** 結局開始（七位都通過、還沒辦過）：場景已凍結；外面播對話（HUHU_APOLOGY＋PARTY_LINES），播到派對段時呼叫 finaleStage(1)，關閉時呼叫 finishFinale() 再 resume()。 */
  onParty?: () => void;
  /** 換了地圖：外面把 mapId 存進存檔。 */
  onMap?: (id: MapId) => void;
  /** 換圖（淡入）完成、輸入解凍之後：外面可以播轉場台詞。 */
  onArrive?: (id: MapId) => void;
}

export type Interactable = { kind: 'obstacle'; ob: Obstacle } | { kind: 'npc'; id: NpcId } | { kind: 'puzzle'; id: PuzzleId };

const STEP_MS = 140;
const FADE_MS = 150;

interface ObObj { def: Obstacle; spr: Phaser.GameObjects.Image; sh?: Phaser.GameObjects.Image; q: Phaser.GameObjects.Image }

export class FarmScene extends Phaser.Scene {
  private hooks!: FarmHooks;
  private mapId: MapId = 'farm';
  private map: MapDef = MAPS.farm;
  private layers = new Map<string, ZoneLayer>();
  private obs = new Map<string, ObObj>();
  private npcs = new Map<NpcId, Phaser.GameObjects.Image>();
  /** 當前圖上的 NPC 格（含還沒有圖的呼呼怪占位）；探索時視為牆。 */
  private npcPos = new Map<string, Pt>();
  /** 石碑頭上的「？」（還沒解開時才有）。 */
  private signQ = new Map<string, Phaser.GameObjects.Image>();
  private crit!: CritterLayer;
  private ready = false;
  private player!: Phaser.GameObjects.Image;
  private pShadow!: Phaser.GameObjects.Image;
  private partner?: Phaser.GameObjects.Image;
  private partnerShadow?: Phaser.GameObjects.Image;
  private marker!: Phaser.GameObjects.Image;
  private tx = 0;
  private ty = 0;
  private dir: Dir = 'right';
  /** 累計步數：奇偶決定走路貼圖，下／上面向時還會左右翻轉，看起來像兩腳交替。 */
  private stepN = 0;
  /** 正在走路（連續按住方向鍵時，兩步之間不會閃回站姿）。 */
  private walking = false;
  private lastStepEnd = 0;
  private moving = false;
  /** 疊層（合成台、對話…）開著：由外面 freeze()／resume() 管。 */
  private frozen = false;
  /** 正在換圖（淡出→重建→淡入）：期間忽略輸入、不可再觸發門。 */
  private switching = false;
  private queue: Pt[] = [];
  /** 點擊擋路者／NPC：走到旁邊後自動互動。 */
  private pending?: Interactable;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private act: Phaser.Input.Keyboard.Key[] = [];
  /** 觸控 D-Pad 按住的方向（鍵盤優先）與互動鈕的待處理按下。 */
  private heldDir: Dir | null = null;
  private actionQueued = false;
  /** 結局編排狀態：huhu 已轉彩色、NPC 已登場、小動物已集合；fw＝進行中的煙火。 */
  private fin = { active: false, huhu: false, npcs: false, gathered: false };
  private fw?: Fireworks;

  constructor() { super('Farm'); }

  private get locked(): boolean { return this.frozen || this.switching; }

  create() {
    this.hooks = this.registry.get('hooks') as FarmHooks;
    this.layers = new Map(); this.obs.clear(); this.npcs.clear(); this.npcPos.clear(); this.ready = false;
    this.crit = new CritterLayer({ scene: this, mapId: () => this.mapId, save: () => this.hooks.save(), walkable: (x, y) => this.walkable(x, y), tile: () => ({ x: this.tx, y: this.ty }) });
    this.dir = 'right';
    this.moving = false; this.frozen = false; this.switching = false; this.queue = []; this.pending = undefined; this.stepN = 0; this.walking = false;
    this.heldDir = null; this.actionQueued = false;

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    this.act = [this.input.keyboard!.addKey('SPACE'), this.input.keyboard!.addKey('ENTER')];
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p));
    this.scale.on('resize', () => this.applyView());

    const id = isMapId(this.hooks.save().mapId) ? this.hooks.save().mapId : 'farm';
    this.marker = this.add.image(0, 0, 'spark').setVisible(false).setDepth(5000);
    this.pShadow = this.add.image(0, 0, 'shadow').setDepth(1);
    this.player = this.add.image(0, 0, 'v2_player_side_0').setOrigin(0.5, 1);
    const partner = this.hooks.save().partner;
    if (partner) {
      this.partnerShadow = this.add.image(0, 0, 'shadow').setDepth(1).setScale(0.8);
      this.partner = this.add.image(0, 0, `v2_partner_${partner}`).setOrigin(0.5, 1);
    }

    this.cameras.main.startFollow(this.player, true, 0.2, 0.2);
    this.cameras.main.roundPixels = true;
    this.buildMap(id, MAPS[id].start);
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

  // ───────── 地圖：建立／銷毀／切換 ─────────
  /** 銷毀當前圖的所有物件（圖層、擋路者與其 ？／補間、NPC、小動物）。 */
  private destroyMap() {
    this.layers.forEach((l) => l.destroy());
    this.layers.clear();
    for (const o of this.obs.values()) { this.tweens.killTweensOf(o.q); this.tweens.killTweensOf(o.spr); o.q.destroy(); o.spr.destroy(); o.sh?.destroy(); }
    this.obs.clear();
    for (const n of this.npcs.values()) { this.tweens.killTweensOf(n); n.destroy(); }
    this.npcs.clear(); this.npcPos.clear();
    for (const q of this.signQ.values()) { this.tweens.killTweensOf(q); q.destroy(); }
    this.signQ.clear();
    this.crit.clear();
    this.fw?.stop(); this.fw = undefined;
    this.fin = { active: false, huhu: false, npcs: false, gathered: false };
  }

  /** 載入某張圖並把主角放到 arrive；不淡入淡出、不觸發門（換圖動畫見 switchTo）。 */
  private buildMap(id: MapId, arrive: Pt) {
    this.destroyMap();
    this.mapId = id; this.map = MAPS[id];
    this.hooks.onMap?.(id);
    // 每個 region 一組灰層＋彩層（只畫屬於該 region 的格子，外框 RenderTexture 取它的外框）
    for (const r of this.map.regions) {
      const b = regionBounds(r.id);
      const draws: TileDraw[] = [];
      for (let y = b.y0; y <= b.y1; y++) {
        for (let x = b.x0; x <= b.x1; x++) {
          if (regionIdAt(id, x, y) === r.id) draws.push({ key: tileKeyAt(this.map.tiles[y][x], x, y), x: (x - b.x0) * T, y: (y - b.y0) * T });
        }
      }
      this.layers.set(r.id, new ZoneLayer(this, b.x0 * T, b.y0 * T, (b.x1 - b.x0 + 1) * T, (b.y1 - b.y0 + 1) * T, draws));
    }
    this.queue = []; this.pending = undefined; this.walking = false;
    this.tx = arrive.x; this.ty = arrive.y;
    this.player.setPosition(this.tx * T + 8, this.ty * T + 16);
    this.partner?.setPosition(this.tx * T + 8, this.ty * T + 16);
    this.syncPlayerTexture();
    this.applyView();
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.refresh(false);
  }

  /** 走進門：淡出、換圖、淡入；期間 switching＝輸入凍結，不會再觸發門。 */
  private switchTo(to: MapId, arrive: Pt) {
    if (this.switching) return;
    this.switching = true;
    this.queue = []; this.pending = undefined; this.heldDir = null; this.actionQueued = false;
    const cam = this.cameras.main;
    cam.fadeOut(FADE_MS, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.buildMap(to, arrive);
      cam.fadeIn(FADE_MS, 0, 0, 0);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => { this.switching = false; this.hooks.onArrive?.(to); });
    });
  }

  /** 正在換圖：外面（開疊層前）要檢查，換圖中不開。 */
  isSwitching(): boolean { return this.switching; }

  // ───────── 依存檔同步 ─────────
  refresh(animate: boolean): void {
    const save = this.hooks.save();
    if (!this.switching && save.mapId !== this.mapId && isMapId(save.mapId)) { this.buildMap(save.mapId, MAPS[save.mapId].start); return; }
    this.layers.forEach((l, id) => l.setColored(zoneColored(save, id), animate));
    const active = activeObstacles(save, this.mapId);
    for (const [id, o] of [...this.obs]) {
      if (active.some((a) => a.id === id)) continue;
      this.obs.delete(id); // 先從表裡拿掉，格子馬上可以走
      this.vanishObstacle(o, animate);
    }
    for (const def of active) if (!this.obs.has(def.id)) this.spawnObstacle(def);
    this.syncNpcs(animate);
    this.syncSigns(save);
    this.crit.sync(save, animate);
    if (animate && !this.frozen) this.maybeParty(); // 疊層還開著（frozen）時不辦，等 resume()
  }

  /** 石碑：沒解開時頭上有跳動的「？」，解開後拿掉。 */
  private syncSigns(save: SaveV2) {
    for (const sg of this.map.signs ?? []) {
      const def = PUZZLES[sg.id];
      const done = def.kind === 'delete' ? hasSeen(save, def.seenFlag) : true;
      const q = this.signQ.get(sg.id);
      if (done && q) { this.tweens.killTweensOf(q); q.destroy(); this.signQ.delete(sg.id); }
      else if (!done && !q) {
        const cx = sg.x * T + 8, by = sg.y * T + 2;
        const nq = this.add.image(cx, by, 'v2_qmark').setOrigin(0.5, 1).setDepth(sg.y * T + 17);
        this.tweens.add({ targets: nq, y: by - 3, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.signQ.set(sg.id, nq);
      }
    }
  }

  /** 全鎮彩色波紋（謎題通過的慶祝）：幾圈波紋＋閃光，從主角附近往外擴。 */
  celebrate(): void {
    const pts: [number, number][] = [[this.player.x, this.player.y - 8], [MAP_W * T * 0.25, MAP_H * T * 0.4], [MAP_W * T * 0.5, MAP_H * T * 0.5], [MAP_W * T * 0.75, MAP_H * T * 0.4]];
    pts.forEach(([x, y], i) => this.time.delayedCall(i * 160, () => { this.ripple(x, y); this.crit.fx('sparkle', x, y, 5); }));
  }

  /** 呼呼怪已經是彩色的：辦過派對，或結局正在進行且它已經轉色。 */
  private huhuColored(): boolean { return hasSeen(this.hooks.save(), 'partySeen') || this.fin.huhu; }
  private npcKey(id: NpcId): string { return id === 'huhu' && !this.huhuColored() ? `${npcTextureKey(id)}_g` : npcTextureKey(id); }

  /** NPC：當前圖的 MapDef.npcs；辦過派對（或正在辦）之後，婆婆、爺爺、博士也站在山坡上。 */
  private syncNpcs(animate = false) {
    const save = this.hooks.save();
    for (const n of this.map.npcs) {
      this.npcPos.set(n.id, { x: n.x, y: n.y });
      if (!this.npcs.has(n.id)) this.spawnNpc(n.id, false);
    }
    if (this.mapId === 'hill' && (this.fin.npcs || hasSeen(save, 'partySeen'))) {
      for (const n of HILL_PARTY_NPCS) if (!this.npcs.has(n.id)) { this.npcPos.set(n.id, { x: n.x, y: n.y }); this.spawnNpc(n.id, animate); }
    }
  }

  private spawnNpc(id: NpcId, pop: boolean) {
    const p = this.npcPos.get(id)!;
    const by = p.y * T + 16;
    const spr = this.add.image(p.x * T + 8, by, this.npcKey(id)).setOrigin(0.5, 1).setDepth(by);
    this.npcs.set(id, spr);
    if (pop) { spr.setAlpha(0); this.tweens.add({ targets: spr, alpha: 1, duration: 500 }); this.crit.fx('sparkle', spr.x, by - 12); }
  }

  // ───────── 結局（呼呼怪和解與復興派對）─────────
  /** 山坡上花盆通過、還沒辦過：凍結場景、呼呼怪轉彩色，外面接著播對話。只辦一次（辦完由 main 存 partySeen）。 */
  maybeParty(): void {
    if (!this.ready || this.switching || this.mapId !== 'hill' || this.crit.partyOn || this.fin.active || !needsParty(this.hooks.save())) return;
    this.freeze();
    this.fin.active = true;
    this.crit.partyOn = true;
    this.colorHuhu(true);
    this.hooks.onParty?.();
  }

  /** 呼呼怪灰→彩：疊一張彩色圖淡入（約 1 秒），完成後換貼圖；animate=false 直接換。 */
  private colorHuhu(animate: boolean) {
    if (this.fin.huhu) return;
    this.fin.huhu = true;
    const g = this.npcs.get('huhu');
    if (!g) return;
    if (!animate) { g.setTexture(npcTextureKey('huhu')); return; }
    const c = this.add.image(g.x, g.y, npcTextureKey('huhu')).setOrigin(0.5, 1).setDepth(g.depth + 1).setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 1000, ease: 'Sine.inOut', onComplete: () => { g.setTexture(npcTextureKey('huhu')); c.destroy(); } });
    this.ripple(g.x, g.y - 12);
    this.crit.fx('sparkle', g.x, g.y - 12, 6);
  }

  /** 結局第二階段（對話進行到派對段）：婆婆、爺爺、博士登場、放煙火、小動物集合跳舞。 */
  finaleStage(n: number): void {
    if (!this.fin.active || n < 1 || this.fin.gathered) return;
    this.fin.gathered = true; this.fin.npcs = true;
    this.colorHuhu(true);
    this.syncNpcs(true);
    this.fw = launchFireworks(this, MAP_W * T, MAP_H * T, 4000);
    this.crit.gather(partyCritters(this.hooks.save()));
  }

  /** 結局收尾（對話播完或中途關閉）：不管進行到哪，最後狀態都要完整（呼呼怪彩色、NPC 就位、小動物站定）。煙火讓它自然放完。 */
  finishFinale(): void {
    if (!this.fin.active) return;
    this.colorHuhu(false);
    if (!this.fin.gathered) {
      this.fin.gathered = true; this.fin.npcs = true;
      this.syncNpcs(false);
      this.crit.gather(partyCritters(this.hooks.save()), true);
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
  setHeldDir(dir: Dir | null): void { this.heldDir = this.locked ? null : dir; }

  /** 觸控互動鈕：等同按 Space（面對東西就互動；正在走的話走完這步再處理）。 */
  pressAction(): void { if (!this.locked) this.actionQueued = true; }

  /** 介面關掉後：解除凍結，再把顏色／擋路者同步。 */
  resume(): void {
    this.frozen = false;
    if (this.crit.partyOn) this.crit.endParty();
    this.fin.active = false; // 結局收尾後 fin.huhu／npcs 留著，之後以存檔的 partySeen 為準
    this.refresh(true);
  }

  /** 夥伴原地跳一下（答對時用）。 */
  cheer(): void {
    if (!this.partner) return;
    const p = this.partner;
    this.tweens.add({ targets: p, y: p.y - 6, duration: 140, yoyo: true, repeat: 1, ease: 'Sine.out' });
  }

  /** 除錯用：直接把主角放到某格（目視驗證、測試腳本用，不是玩法）。 */
  teleport(x: number, y: number, dir: Dir = 'right') {
    this.tx = x; this.ty = y; this.dir = dir; this.queue = []; this.walking = false;
    this.player.setPosition(x * T + 8, y * T + 16);
    this.partner?.setPosition(x * T + 8, y * T + 16);
    this.syncPlayerTexture();
    this.cameras.main.centerOn(this.player.x, this.player.y);
  }

  /** 除錯用：直接換到某張圖的某格（不淡入淡出，也會存 mapId）。 */
  goto(id: MapId, x: number, y: number, dir: Dir = 'right') {
    this.dir = dir;
    this.buildMap(id, { x, y });
  }

  debug() {
    return {
      mapId: this.mapId, tx: this.tx, ty: this.ty, dir: this.dir, frozen: this.locked, switching: this.switching,
      layerAlpha: Object.fromEntries([...this.layers].map(([id, l]) => [id, l.colorAlpha])),
      obstacles: [...this.obs.keys()],
      npcs: [...this.npcs.keys()],
      partyOn: this.crit.partyOn,
      critters: this.crit.debug(),
    };
  }

  // ───────── 通行 ─────────
  private obstacleList(): Obstacle[] { return [...this.obs.values()].map((o) => o.def); }
  private walkable(x: number, y: number): boolean {
    return walkableTile(this.map.tiles[y]?.[x]) && !obstacleAt(x, y, this.obstacleList()) && !this.npcAt(x, y);
  }
  private npcAt(x: number, y: number): NpcId | undefined {
    for (const [id, p] of this.npcPos) if (p.x === x && p.y === y) return id as NpcId;
    return undefined;
  }
  /** 某格上可互動的東西：擋路者、NPC（含呼呼怪）。 */
  private interactableAt(x: number, y: number): Interactable | undefined {
    const ob = obstacleAt(x, y, this.obstacleList());
    if (ob) return { kind: 'obstacle', ob };
    const sg = (this.map.signs ?? []).find((g) => g.x === x && g.y === y);
    if (sg) return { kind: 'puzzle', id: sg.id };
    const id = this.npcAt(x, y);
    return id && this.npcs.has(id) ? { kind: 'npc', id } : undefined;
  }
  private posOf(t: Interactable): Pt {
    if (t.kind === 'obstacle') return { x: t.ob.x, y: t.ob.y };
    if (t.kind === 'puzzle') return (this.map.signs ?? []).find((g) => g.id === t.id)!;
    return this.npcPos.get(t.id)!;
  }
  /** 站在 (cx,cy) 能不能和它說話：相鄰；呼呼怪躲在花盆後面，從正下方 3 格內隔著花盆也行。 */
  private canTalkFrom(t: Interactable, cx: number, cy: number): Dir | undefined {
    const p = this.posOf(t);
    const d = (Object.keys(DIR_VEC) as Dir[]).find((k) => cx + DIR_VEC[k][0] === p.x && cy + DIR_VEC[k][1] === p.y);
    if (d) return d;
    return t.kind === 'npc' && t.id === 'huhu' && cx === p.x && cy > p.y && cy - p.y <= 3 ? 'up' : undefined;
  }

  private async run() {
    if (this.moving) return;
    this.moving = true;
    try {
      while (this.queue.length && !this.locked) {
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
        if (this.switching) { this.queue = []; break; } // 換圖時場景已重建，這一步不再處理
        const door = nextMapFor(this.mapId, this.tx, this.ty);
        if (door && !this.locked) { this.queue = []; this.switchTo(door.to, door.arrive); break; }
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
    if (!t || this.locked || this.queue.length) return;
    this.pending = undefined;
    const d = this.canTalkFrom(t, this.tx, this.ty);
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
    if (this.locked) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const x = Math.floor(w.x / T), y = Math.floor(w.y / T);
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const hit = this.crit.at(w.x, w.y);
    if (hit) { this.crit.say(hit); return; }
    const target = this.interactableAt(x, y);
    if (!target && !this.walkable(x, y)) return;
    this.pending = undefined;
    const path = findPath({ x: this.tx, y: this.ty }, target ? (cx, cy) => !!this.canTalkFrom(target, cx, cy) : (cx, cy) => cx === x && cy === y, (cx, cy) => this.walkable(cx, cy));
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
    this.crit.update(time, delta);
    this.player.setDepth(this.player.y);
    this.pShadow.setPosition(this.player.x, this.player.y - 2);
    if (this.partner && this.partnerShadow) {
      this.partner.setDepth(this.partner.y - 0.5);
      this.partnerShadow.setPosition(this.partner.x, this.partner.y - 2);
    }
    if (this.moving || this.locked) return;
    const pressed = this.act.some((k) => Phaser.Input.Keyboard.JustDown(k)) || this.actionQueued;
    this.actionQueued = false;
    if (pressed) {
      const [fx, fy] = DIR_VEC[this.dir];
      const t = this.interactableAt(this.tx + fx, this.ty + fy);
      if (t) { this.interact(t); return; }
      const near = this.crit.onTile(this.tx + fx, this.ty + fy);
      if (near) { this.crit.say(near); return; }
      // 面對門按互動：往前走一步（走上門格就換圖）
      if (nextMapFor(this.mapId, this.tx + fx, this.ty + fy) && this.walkable(this.tx + fx, this.ty + fy)) { this.queue = [{ x: this.tx + fx, y: this.ty + fy }]; void this.run(); return; }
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
