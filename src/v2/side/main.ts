import './side.css';
import Phaser from 'phaser';
import { LEVELS } from './levels';
import type { LevelDef } from './levels';
import { SIDE_H, SIDE_W, SideScene } from './SideScene';
import type { Ctl, SideHooks } from './SideScene';
import { MOVES, MOVE_IDS, SLOT_OF, addSymbol, clearLevel, compose, emptySlots, learnMove, levelUnlocked, loadSide, saveSide } from './logic';
import type { Bullet, Move, SideSave, Slots } from './logic';

const app = document.getElementById('app')!;
const store = window.localStorage;
let save: SideSave = loadSide(store);
let game: Phaser.Game | undefined;
const persist = () => saveSide(save, store);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function btn(text: string, fn: () => void, cls = 'sd-btn'): HTMLButtonElement { const b = el('button', cls, text); b.onclick = fn; return b; }

function showMenu() {
  game?.destroy(true); game = undefined;
  const m = el('div', 'sd-menu');
  m.append(el('h1', '', '注音洛克人：猜拳王'));
  const sub = el('div', '', '撿注音方塊，合成「布 ㄅㄨ」「剪 ㄐㄧㄢ」「石 ㄕ」，打倒三位猜拳王！');
  sub.style.cssText = 'opacity:.85;line-height:1.6;margin-bottom:14px';
  m.append(sub);
  for (const L of LEVELS) {
    const ok = levelUnlocked(save, L.id);
    const b = btn(`${save.cleared.includes(L.id) ? '⭐ ' : ''}${L.title}`, () => startLevel(L), ok ? 'sd-btn primary' : 'sd-btn');
    b.disabled = !ok;
    m.append(b);
  }
  app.replaceChildren(m);
}

function startLevel(L: LevelDef) {
  game?.destroy(true);
  const stage = el('div', 'sd-stage');
  const hud = el('div', 'sd-hud');
  const hpEl = el('div'); const bossEl = el('div', 'sd-boss');
  hud.append(hpEl, bossEl);
  const msg = el('div', 'sd-msg'); msg.hidden = true;
  const movesEl = el('div', 'sd-moves');
  const pad = el('div', 'sd-pad');
  app.replaceChildren(stage, hud, msg, movesEl, pad);

  const ctl: Ctl = { left: false, right: false, jump: false, fire: false };
  let bullet: Bullet = 'normal';
  let msgT: number | undefined;
  const say = (t: string) => { msg.textContent = t; msg.hidden = false; clearTimeout(msgT); msgT = window.setTimeout(() => { msg.hidden = true; }, 4500); };

  const renderMoves = () => {
    movesEl.replaceChildren();
    const opts: Bullet[] = ['normal', ...MOVE_IDS.filter((m) => save.moves.includes(m))];
    for (const o of opts) {
      const b = el('button', 'sd-mv' + (o === bullet ? ' on' : ''), o === 'normal' ? '●' : MOVES[o].icon + MOVES[o].name);
      b.onclick = () => { bullet = o; renderMoves(); };
      movesEl.append(b);
    }
  };
  renderMoves();

  const hooks: SideHooks = {
    onSymbol: (s) => { save = addSymbol(save, s); persist(); },
    onHp: (hp, max) => { hpEl.textContent = '❤'.repeat(hp) + '♡'.repeat(max - hp); },
    onBoss: (i) => {
      bossEl.replaceChildren();
      if (!i.awake) { bossEl.hidden = true; return; }
      bossEl.hidden = false;
      bossEl.append(el('div', '', `${i.name} 護盾 ${MOVES[i.shield].icon}${MOVES[i.shield].name}`));
      const bar = el('div', 'sd-bar'); const f = el('i'); f.style.width = `${(i.hp / i.max) * 100}%`; bar.append(f); bossEl.append(bar);
    },
    onMsg: say,
    onWin: () => {
      save = clearLevel(save, L.id); persist();
      const ov = el('div', 'sd-ov'); const card = el('div', 'sd-card');
      card.append(el('h2', '', `🎉 打倒${L.boss.name}！`), el('div', 'sd-note', L.id < LEVELS.length ? '你好厲害！下一關的猜拳王在等你。' : '三位猜拳王都被你打倒了，你是注音大英雄！'));
      const row = el('div', 'sd-row');
      const next = LEVELS[L.id];
      if (next) row.append(btn('下一關', () => startLevel(next), 'sd-btn primary'));
      row.append(btn('回選單', showMenu));
      card.append(row); ov.append(card); app.append(ov);
    },
  };

  const openCraft = () => {
    if (app.querySelector('.sd-ov')) return;
    const scene = game?.scene.getScene('Side') as SideScene | undefined;
    scene?.scene.pause();
    openCraftPanel(() => { scene?.scene.resume(); renderMoves(); });
  };
  const cycleBullet = () => {
    const opts: Bullet[] = ['normal', ...MOVE_IDS.filter((m) => save.moves.includes(m))];
    bullet = opts[(opts.indexOf(bullet) + 1) % opts.length]; renderMoves();
  };

  const mk = (label: string, cls: string, down: () => void, up: () => void) => {
    const b = el('button', 'sd-key ' + cls, label);
    const on = (e: Event) => { e.preventDefault(); b.classList.add('down'); down(); };
    const off = (e: Event) => { e.preventDefault(); b.classList.remove('down'); up(); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    return b;
  };
  const leftG = el('div'), rightG = el('div');
  leftG.append(mk('◀', '', () => { ctl.left = true; }, () => { ctl.left = false; }), mk('▶', '', () => { ctl.right = true; }, () => { ctl.right = false; }));
  rightG.append(mk('⚒', 'craft', openCraft, () => {}), mk('射', 'fire', () => { ctl.fire = true; }, () => { ctl.fire = false; }), mk('跳', '', () => { ctl.jump = true; }, () => { ctl.jump = false; }));
  pad.append(leftG, rightG);

  game = new Phaser.Game({
    type: Phaser.AUTO, parent: stage, width: SIDE_W, height: SIDE_H, backgroundColor: '#27204a',
    pixelArt: true, antialias: false, disableContextMenu: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 700 }, debug: false } },
    scene: [],
  });
  game.scene.add('Side', SideScene, true, { level: L, ctl, hooks, getBullet: () => bullet, cycleBullet, openCraft });
  (window as any).__side = { scene: () => game?.scene.getScene('Side') as SideScene, getSave: () => save, ctl };
}

function openCraftPanel(done: () => void) {
  let slots: Slots = emptySlots();
  const ov = el('div', 'sd-ov'); const card = el('div', 'sd-card');
  const note = el('div', 'sd-note', '點下面的注音方塊放進格子，再按「合成」。');
  const slotEls = el('div', 'sd-slots');
  const chips = el('div', 'sd-chips');
  const NAMES = { c: '聲母', m: '介音', v: '韻母' } as const;
  const redraw = () => {
    slotEls.replaceChildren();
    for (const k of ['c', 'm', 'v'] as const) {
      const s = el('button', 'sd-slot', slots[k] ?? ''); s.append(el('small', '', NAMES[k]));
      s.onclick = () => { slots = { ...slots, [k]: null }; redraw(); };
      slotEls.append(s);
    }
    chips.replaceChildren();
    if (!save.symbols.length) chips.append(el('div', '', '還沒撿到注音方塊。打倒小怪或找找看地上的方塊！'));
    for (const sym of save.symbols) {
      const slot = SLOT_OF[sym];
      const c = el('button', 'sd-chip' + (slot && slots[slot] === sym ? ' used' : ''), sym);
      c.onclick = () => { if (slot) { slots = { ...slots, [slot]: sym }; redraw(); } };
      chips.append(c);
    }
  };
  const doCraft = () => {
    const r = compose(slots, save.moves);
    if (r.kind === 'empty') { note.textContent = '先放一個注音方塊進格子！'; return; }
    if (r.kind === 'wrong') { note.textContent = `「${r.key}」噗……不是招式，方塊退回背包。`; slots = emptySlots(); redraw(); return; }
    save = learnMove(save, r.move); persist();
    const d = MOVES[r.move];
    note.textContent = `${d.icon} 做出了「${d.name}」（${d.word}）！${r.isNew ? '新招式學會了！' : ''}`;
    slots = emptySlots(); redraw();
  };
  const row = el('div', 'sd-row');
  row.append(btn('⚒ 合成', doCraft, 'sd-btn primary'), btn('關閉', () => { ov.remove(); done(); }));
  card.append(el('h2', '', '⚒ 合成台'), slotEls, chips, note, row);
  ov.append(card); app.append(ov); redraw();
}

showMenu();
