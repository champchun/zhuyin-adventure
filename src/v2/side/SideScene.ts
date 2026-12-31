import Phaser from 'phaser';
import { GROUND_Y } from './levels';
import type { LevelDef } from './levels';
import { MOVES, bulletBreaks, counterOf, nextShield } from './logic';
import type { Bullet, Move } from './logic';

export const SIDE_W = 480;
export const SIDE_H = 270;

export interface Ctl { left: boolean; right: boolean; jump: boolean; fire: boolean }
export interface SideHooks {
  onSymbol(sym: string): void;
  onHp(hp: number, max: number): void;
  onBoss(info: { name: string; hp: number; max: number; shield: Move; awake: boolean }): void;
  onMsg(text: string): void;
  onWin(): void;
}
export interface SideInit { level: LevelDef; ctl: Ctl; hooks: SideHooks; getBullet(): Bullet; cycleBullet(): void; openCraft(): void }

type Rect = Phaser.GameObjects.Rectangle;
const PLAYER_HP = 5;
const BOSS_KIND = ['rock', 'cloth', 'scissors'];

export class SideScene extends Phaser.Scene {
  private init0!: SideInit;
  private lvl!: LevelDef;
  private player!: Rect;
  private pimg!: Phaser.GameObjects.Image;
  private bimg!: Phaser.GameObjects.Image;
  private bg!: Phaser.GameObjects.TileSprite;
  private flags: { x: number; img: Phaser.GameObjects.Image }[] = [];
  private shootAt = 0;
  private bossHurtUntil = 0;
  private facing = 1;
  private hp = PLAYER_HP;
  private invUntil = 0;
  private fireAt = 0;
  private cp = { x: 40, y: 200 };
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private bullets!: Phaser.Physics.Arcade.Group;
  private foes!: Phaser.Physics.Arcade.Group;
  private shots!: Phaser.Physics.Arcade.Group;
  private drops!: Phaser.Physics.Arcade.Group;
  private boss!: Rect;
  private shieldBox!: Phaser.GameObjects.Ellipse;
  private shieldTxt!: Phaser.GameObjects.Text;
  private bossHp = 0;
  private bossAwake = false;
  private bossDead = false;
  private shield: Move = 'rock';
  private bossDir = -1;
  private bossShotAt = 0;
  private shieldAt = 0;
  private wall?: Rect;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private craftHeld = false;
  private cycleHeld = false;

  constructor() { super('Side'); }

  init(d: SideInit) { this.init0 = d; this.lvl = d.level; }

  private rect(x: number, y: number, w: number, h: number, color: number, alpha = 1): Rect {
    return this.add.rectangle(x, y, w, h, color, alpha);
  }

  preload() {
    const n = this.lvl.id;
    const imgs = [`bg${n}`, `ground${n}`, `plat${n}`, 'block0', 'block1', 'foe_hog0', 'foe_hog1', 'flag0', 'flag1',
      ...['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'jump', 'fall', 'shoot', 'hurt'].map((k) => `player_${k}`),
      ...['idle0', 'idle1', 'hurt', 'down'].map((k) => `boss_${BOSS_KIND[n - 1]}_${k}`)];
    for (const k of imgs) this.load.image(k, `side-art/${k}.png`);
  }

  create() {
    const L = this.lvl;
    this.hp = PLAYER_HP; this.invUntil = 0; this.bossAwake = false; this.bossDead = false; this.wall = undefined;
    this.physics.world.setBounds(0, 0, L.width, SIDE_H + 80);
    this.cameras.main.setBounds(0, 0, L.width, SIDE_H).setBackgroundColor('#27204a');
    // 遠景
    this.bg = this.add.tileSprite(0, 0, SIDE_W, SIDE_H, `bg${L.id}`).setOrigin(0).setScrollFactor(0).setDepth(-10);

    this.solids = this.physics.add.staticGroup();
    // 地面分段（坑洞留空）
    let x0 = 0;
    for (const [a, b] of [...L.gaps, [L.width, L.width] as [number, number]]) {
      if (a > x0) {
        this.solid(x0, GROUND_Y, a - x0, SIDE_H - GROUND_Y + 40, 0x5a8a4a, false);
        const tex = this.textures.get(`ground${L.id}`).getSourceImage() as HTMLImageElement;
        this.add.tileSprite(x0, GROUND_Y - 4, a - x0, tex.height, `ground${L.id}`).setOrigin(0).setDepth(1);
      }
      x0 = b;
    }
    for (const p of L.platforms) {
      this.solid(p.x, p.y, p.w, 8, 0x8b6f47, true);
      this.add.image(p.x, p.y - 6, `plat${L.id}`).setOrigin(0).setDisplaySize(p.w, 30).setDepth(1);
    }
    for (const x of L.checkpoints) this.flags.push({ x, img: this.add.image(x, GROUND_Y - 2, 'flag0').setOrigin(0.5, 1).setDepth(1) });

    this.player = this.rect(this.cp.x, this.cp.y, 14, 22, 0xffcf5c, 0);
    this.physics.add.existing(this.player);
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    pb.setCollideWorldBounds(true).setMaxVelocityY(600);
    this.pimg = this.add.image(0, 0, 'player_idle0').setOrigin(0.5, 1).setDepth(3);
    this.player.setDepth(2);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    this.bullets = this.physics.add.group({ allowGravity: false });
    this.shots = this.physics.add.group({ allowGravity: false });
    this.foes = this.physics.add.group();
    this.drops = this.physics.add.group();

    for (const e of L.enemies) {
      const r = this.rect(e.x, e.y, 16, 16, 0xc2527a, 0);
      this.physics.add.existing(r); this.foes.add(r);
      const im = this.add.image(e.x, e.y, 'foe_hog0').setOrigin(0.5, 1).setDepth(2);
      r.setData('img', im); r.once('destroy', () => im.destroy());
      r.setData({ x0: e.x, range: e.range, drop: e.drop ?? null, dir: 1 });
      (r.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    }
    for (const pk of L.pickups) this.makeDrop(pk.x, pk.y, pk.sym, false);

    // 頭目
    const bx = L.width - 120;
    this.boss = this.rect(bx, GROUND_Y - 34, 56, 64, 0x6b5b95, 0).setDepth(1);
    this.physics.add.existing(this.boss);
    (this.boss.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.bimg = this.add.image(bx, GROUND_Y - 2, `boss_${BOSS_KIND[L.id - 1]}_idle0`).setOrigin(0.5, 1).setDepth(2);
    this.shield = L.boss.shields[0];
    this.shieldBox = this.add.ellipse(bx, GROUND_Y - 34, 84, 88).setStrokeStyle(4, MOVES[this.shield].color).setDepth(3);
    this.shieldTxt = this.add.text(bx, GROUND_Y - 88, MOVES[this.shield].icon, { fontSize: '20px' }).setOrigin(0.5).setDepth(3);
    this.bossHp = L.boss.hp;
    this.add.text(bx, GROUND_Y - 110, L.boss.name, { fontSize: '12px', color: '#fff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(3).setName('bossName');

    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.foes, this.solids);
    this.physics.add.collider(this.drops, this.solids);
    this.physics.add.collider(this.boss, this.solids);
    this.physics.add.overlap(this.player, this.foes, () => this.hurt());
    this.physics.add.overlap(this.player, this.shots, (_p, s) => { s.destroy(); this.hurt(); });
    this.physics.add.overlap(this.player, this.boss, () => { if (this.bossAwake && !this.bossDead) this.hurt(); });
    this.physics.add.overlap(this.player, this.drops, (_p, d) => {
      const sym = (d as Rect).getData('sym') as string;
      d.destroy();
      this.init0.hooks.onSymbol(sym);
      this.init0.hooks.onMsg(`撿到 ${sym}`);
    });
    this.physics.add.overlap(this.bullets, this.foes, (b, f) => this.killFoe(b as Rect, f as Rect));
    this.physics.add.overlap(this.boss, this.bullets, (_bs, b) => this.hitBoss(b as Rect));
    this.physics.add.collider(this.bullets, this.solids, (b) => b.destroy());

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('LEFT,RIGHT,UP,A,D,W,SPACE,Z,X,C,V') as Record<string, Phaser.Input.Keyboard.Key>;
    this.init0.hooks.onHp(this.hp, PLAYER_HP);
    this.emitBoss();
    this.init0.hooks.onMsg(L.hint);
  }

  private solid(x: number, y: number, w: number, h: number, color: number, oneWay: boolean) {
    const r = this.rect(x + w / 2, y + h / 2, w, h, color, 0).setDepth(1);
    this.physics.add.existing(r, true);
    this.solids.add(r);
    if (oneWay) {
      const b = r.body as Phaser.Physics.Arcade.StaticBody;
      b.checkCollision.down = false; b.checkCollision.left = false; b.checkCollision.right = false;
    }
  }

  private makeDrop(x: number, y: number, sym: string, falls: boolean) {
    const r = this.rect(x, y, 22, 22, 0xfff0a8, 0).setDepth(2);
    const im = this.add.image(x, y, 'block0').setDepth(2);
    r.setData('i', im); r.once('destroy', () => im.destroy());
    this.physics.add.existing(r); this.drops.add(r);
    r.setData('sym', sym);
    const body = r.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(falls);
    if (!falls) { body.setImmovable(true); this.tweens.add({ targets: r, y: y - 5, yoyo: true, repeat: -1, duration: 700 }); }
    const t = this.add.text(x, y, sym, { fontSize: '14px', color: '#3b2a00', fontStyle: 'bold' }).setOrigin(0.5).setDepth(3);
    r.setData('t', t);
    r.once('destroy', () => t.destroy());
  }

  private emitBoss() {
    this.init0.hooks.onBoss({ name: this.lvl.boss.name, hp: this.bossHp, max: this.lvl.boss.hp, shield: this.shield, awake: this.bossAwake });
  }

  private hurt() {
    if (this.time.now < this.invUntil || this.bossDead) return;
    this.hp--;
    this.invUntil = this.time.now + 1200;
    const b = this.player.body as Phaser.Physics.Arcade.Body;
    b.setVelocity(-this.facing * 140, -180);
    if (this.hp <= 0) { this.respawn(); return; }
    this.init0.hooks.onHp(this.hp, PLAYER_HP);
  }

  private respawn() {
    this.hp = PLAYER_HP;
    this.invUntil = this.time.now + 1500;
    this.player.setPosition(this.cp.x, this.cp.y);
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.init0.hooks.onHp(this.hp, PLAYER_HP);
    this.init0.hooks.onMsg('回到檢查點，再試一次！');
  }

  private killFoe(b: Rect, f: Rect) {
    b.destroy();
    const sym = f.getData('drop') as string | null;
    if (sym) this.makeDrop(f.x, f.y - 8, sym, true);
    f.destroy();
  }

  private hitBoss(b: Rect) {
    if (!this.bossAwake || this.bossDead) { b.destroy(); return; }
    const type = b.getData('type') as Bullet;
    b.destroy();
    if (bulletBreaks(type, this.shield)) {
      this.bossHp--;
      this.bossHurtUntil = this.time.now + 220;
      this.emitBoss();
      if (this.bossHp <= 0) this.win();
    } else {
      this.init0.hooks.onMsg(`叮！被彈開了——要用「${MOVES[counterOf(this.shield)].name}」才打得動`);
    }
  }

  private win() {
    this.bossDead = true;
    this.bimg.setTexture(`boss_${BOSS_KIND[this.lvl.id - 1]}_down`);
    this.tweens.add({ targets: [this.shieldBox, this.shieldTxt], alpha: 0, duration: 600 });
    this.foes.clear(true, true); this.shots.clear(true, true);
    this.wall?.destroy();
    this.time.delayedCall(900, () => this.init0.hooks.onWin());
  }

  private fire() {
    const t = this.init0.getBullet();
    const color = t === 'normal' ? 0xffffff : MOVES[t].color;
    const r = this.rect(this.player.x + this.facing * 12, this.player.y - 2, 10, 6, color).setDepth(2);
    this.physics.add.existing(r); this.bullets.add(r);
    r.setData('type', t);
    const b = r.body as Phaser.Physics.Arcade.Body;
    this.shootAt = this.time.now;
    b.setAllowGravity(false); b.setVelocityX(this.facing * 300);
    this.time.delayedCall(1100, () => r.active && r.destroy());
  }

  update(time: number) {
    if (!this.player?.active) return;
    const c = this.init0.ctl;
    const k = this.keys;
    const left = c.left || k.LEFT.isDown || k.A.isDown;
    const right = c.right || k.RIGHT.isDown || k.D.isDown;
    const jump = c.jump || k.UP.isDown || k.W.isDown || k.SPACE.isDown || k.Z.isDown;
    const fire = c.fire || k.X.isDown;
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    if (left === right) pb.setVelocityX(0);
    else { pb.setVelocityX(left ? -120 : 120); this.facing = left ? -1 : 1; }
    if (jump && pb.blocked.down) pb.setVelocityY(-290);
    if (fire && time > this.fireAt) { this.fireAt = time + 260; this.fire(); }
    if (k.C.isDown && !this.craftHeld) this.init0.openCraft();
    this.craftHeld = k.C.isDown;
    if (k.V.isDown && !this.cycleHeld) this.init0.cycleBullet();
    this.cycleHeld = k.V.isDown;

    this.animate(time, pb, left !== right);
    if (this.player.y > SIDE_H + 40) this.respawn();
    for (const x of this.lvl.checkpoints) if (this.player.x > x && x > this.cp.x) { this.cp = { x, y: GROUND_Y - 30 }; this.init0.hooks.onMsg('檢查點！'); }

    // 小怪巡邏
    for (const f of this.foes.getChildren() as Rect[]) {
      const b = f.body as Phaser.Physics.Arcade.Body;
      const x0 = f.getData('x0') as number, range = f.getData('range') as number;
      let dir = f.getData('dir') as number;
      if (f.x > x0 + range) dir = -1; else if (f.x < x0 - range) dir = 1;
      f.setData('dir', dir);
      b.setVelocityX(dir * 40);
    }

    for (const d of this.drops.getChildren() as Rect[]) (d.getData('t') as Phaser.GameObjects.Text | undefined)?.setPosition(d.x, d.y);
    this.updateBoss(time);
  }

  private updateBoss(time: number) {
    if (this.bossDead) return;
    if (!this.bossAwake && this.player.x > this.lvl.bossX) {
      this.bossAwake = true;
      this.shieldAt = time + 5000; this.bossShotAt = time + 1500;
      const w = this.rect(this.lvl.bossX - 8, GROUND_Y - 60, 8, 220, 0x222222, 0.6);
      this.physics.add.existing(w, true);
      this.solids.add(w);
      this.wall = w;
      this.init0.hooks.onMsg(`${this.lvl.boss.name}出現了！看他的護盾，用剋制的招式打他！`);
      this.emitBoss();
    }
    if (!this.bossAwake) return;
    const bb = this.boss.body as Phaser.Physics.Arcade.Body;
    const lo = this.lvl.bossX + 50, hi = this.lvl.width - 40;
    if (this.boss.x < lo) this.bossDir = 1; else if (this.boss.x > hi) this.bossDir = -1;
    bb.setVelocityX(this.bossDir * 45);
    this.shieldBox.setPosition(this.boss.x, this.boss.y);
    this.shieldTxt.setPosition(this.boss.x, this.boss.y - 54);
    (this.children.getByName('bossName') as Phaser.GameObjects.Text).setPosition(this.boss.x, this.boss.y - 76);
    if (this.lvl.boss.rotating && time > this.shieldAt) {
      this.shieldAt = time + 5000;
      this.setShield(nextShield(this.shield, true));
    }
    if (time > this.bossShotAt) {
      this.bossShotAt = time + 2200;
      const s = this.rect(this.boss.x - 30, GROUND_Y - 12, 10, 10, 0xff5555).setDepth(2);
      this.physics.add.existing(s); this.shots.add(s);
      const sb = s.body as Phaser.Physics.Arcade.Body; sb.setAllowGravity(false); sb.setVelocityX(this.player.x < this.boss.x ? -100 : 100);
      this.time.delayedCall(4000, () => s.active && s.destroy());
    }
  }

  /** 貼圖動畫：主角、小怪、方塊、頭目、檢查點旗、背景視差。 */
  private animate(time: number, pb: Phaser.Physics.Arcade.Body, moving: boolean) {
    const air = !pb.blocked.down;
    let key = 'idle' + (Math.floor(time / 450) % 2);
    if (time < this.invUntil - 1000 && this.invUntil !== Infinity) key = 'hurt';
    else if (time - this.shootAt < 220) key = 'shoot';
    else if (air) key = pb.velocity.y < 0 ? 'jump' : 'fall';
    else if (moving) key = 'run' + (Math.floor(time / 90) % 4);
    this.pimg.setTexture('player_' + key).setPosition(this.player.x, this.player.y + 12).setFlipX(this.facing < 0)
      .setAlpha(time < this.invUntil && Math.floor(time / 80) % 2 ? 0.4 : 1);

    for (const f of this.foes.getChildren() as Rect[]) {
      const im = f.getData('img') as Phaser.GameObjects.Image;
      im.setTexture('foe_hog' + (Math.floor(time / 220) % 2)).setPosition(f.x, f.y + 9).setFlipX((f.getData('dir') as number) < 0);
    }
    const bi = Math.floor(time / 250) % 2;
    for (const d of this.drops.getChildren() as Rect[]) (d.getData('i') as Phaser.GameObjects.Image | undefined)?.setTexture('block' + bi).setPosition(d.x, d.y);
    if (!this.bossDead) {
      this.bimg.setTexture(`boss_${BOSS_KIND[this.lvl.id - 1]}_${time < this.bossHurtUntil ? 'hurt' : 'idle' + (Math.floor(time / 500) % 2)}`);
    }
    this.bimg.setPosition(this.boss.x, this.boss.y + 32);
    for (const f of this.flags) f.img.setTexture(this.cp.x >= f.x ? 'flag1' : 'flag0');
    this.bg.tilePositionX = this.cameras.main.scrollX * 0.3;
  }

  private setShield(m: Move) {
    this.shield = m;
    this.shieldBox.setStrokeStyle(4, MOVES[m].color);
    this.shieldTxt.setText(MOVES[m].icon);
    this.emitBoss();
  }

  /** 給測試與除錯用。 */
  debug() {
    return { x: this.player.x, y: this.player.y, hp: this.hp, bossHp: this.bossHp, shield: this.shield, awake: this.bossAwake, dead: this.bossDead, foes: this.foes.countActive(), drops: this.drops.countActive() };
  }
  teleport(x: number, y: number) { this.player.setPosition(x, y); (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0); }
  godMode() { this.invUntil = Infinity; }
}
