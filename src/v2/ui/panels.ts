// 背包、配方表、使用物品面板（DOM，疊在 Phaser 畫布上）。
import type Phaser from 'phaser';
import type { SaveV2 } from '../core/save';
import { itemList } from '../core/inventory';
import { solve, tryUse } from '../core/obstacle';
import { RECIPES, isCritter, recipeUnlocked } from '../data/recipes';
import { recipeEntries } from '../core/book';
import type { Obstacle } from '../data/obstacles';
import { SYLLABLES } from '../data/syllables';
import { drawItemCanvas } from '../gfx/itemArt';
import { obTextureKey } from '../gfx/obstacleArt';
import type { Line } from '../data/story';

export interface PanelCtx {
  save: () => SaveV2;
  setSave: (s: SaveV2) => void; // 同時存檔
  close: () => void;            // 關閉疊層並 resume 場景
  game: () => Phaser.Game;
  refresh: () => void;          // farm().refresh(true)
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
export function button(text: string, onClick: () => void, cls = 'v2-btn big'): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.onclick = onClick;
  return b;
}
export function itemIcon(id: string, px = 4): HTMLCanvasElement {
  const c = el('canvas', 'v2-icon');
  drawItemCanvas(c, id, px);
  return c;
}
/** Phaser 貼圖複製成 DOM 圖示（整數放大、不模糊）。沒有這張貼圖就是空畫布。 */
export function textureIcon(game: Phaser.Game, key: string, scale = 4): HTMLCanvasElement {
  const c = el('canvas', 'v2-icon');
  const src = game.textures.exists(key) ? (game.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number }) : null;
  if (src) {
    c.width = src.width * scale; c.height = src.height * scale;
    c.style.imageRendering = 'pixelated';
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, c.width, c.height);
  }
  return c;
}
/** 擋路者的 DOM 圖示。 */
export const obstacleIcon = (game: Phaser.Game, ob: Obstacle, scale = 4): HTMLCanvasElement => textureIcon(game, obTextureKey(ob.kind), scale);
const wordOf = (id: string) => SYLLABLES[id]?.word ?? id;
const header = (title: string, ctx: PanelCtx) => {
  const h = el('div', 'v2-ph');
  h.append(el('h2', 'mc-title', title), button('✕ 關閉', ctx.close, 'v2-btn big close'));
  return h;
};
const stoneBtn = (text: string, onClick: () => void, primary = false) => button(text, onClick, `v2-btn big mc-btn${primary ? ' primary' : ''}`);
/** 工具類物品（小動物不放背包、也不能拿去解擋路者）。 */
const toolItems = (save: SaveV2) => itemList(save).filter((it) => !isCritter(it.id));
const stoneCard = (cls = ''): HTMLDivElement => el('div', `mc-slot mc-card ${cls}`.trim());

export function renderBackpack(ctx: PanelCtx): HTMLElement {
  const root = el('div', 'v2-panel');
  const win = el('div', 'mc-win');
  win.append(header('🎒 背包', ctx));
  const items = toolItems(ctx.save());
  if (!items.length) win.append(el('div', 'v2-sub mc-sub', '背包空空的。去合成台（右上角 ⚒）拼一個音節，做出東西吧！'));
  const grid = el('div', 'mc-cards');
  for (const it of items) {
    const card = stoneCard();
    card.append(itemIcon(it.id, 6), el('div', 'mc-name', it.word), el('div', 'mc-syms', it.id));
    grid.append(card);
  }
  win.append(grid);
  root.append(win);
  return root;
}

export function renderRecipes(ctx: PanelCtx): HTMLElement {
  const root = el('div', 'v2-panel');
  const win = el('div', 'mc-win');
  win.append(header('📖 配方表', ctx));
  const entries = recipeEntries(ctx.save());
  const tools = entries.filter((e) => e.kind === 'tool');
  const critters = entries.filter((e) => e.kind === 'critter');
  win.append(el('div', 'mc-lab2', '配方'));
  const tg = el('div', 'mc-cards');
  for (const e of tools) {
    const card = stoneCard();
    if (e.state === 'known') {
      card.append(itemIcon(e.key, 6), el('div', 'mc-name', wordOf(e.key)), el('div', 'mc-syms', [...e.key].join(' ＋ ')));
    } else {
      card.classList.add('locked');
      card.append(el('div', 'mc-q', '？'), el('div', 'mc-hint', RECIPES[e.key].hint));
    }
    tg.append(card);
  }
  win.append(tg);
  const found = critters.filter((e) => e.state === 'known').length;
  win.append(el('div', 'mc-lab2', `小動物圖鑑 ${found}／${critters.length}`));
  const cg = el('div', 'mc-cards small');
  for (const e of critters) {
    const card = stoneCard();
    if (e.state === 'known') {
      card.append(itemIcon(e.key, 4), el('div', 'mc-name sm', wordOf(e.key)), el('div', 'mc-syms sm', [...e.key].join(' ＋ ')));
    } else {
      card.classList.add('locked');
      const sil = itemIcon(e.key, 4);
      sil.classList.add('sil');
      card.append(sil, el('div', 'mc-q sm', '？'));
    }
    cg.append(card);
  }
  win.append(cg);
  root.append(win);
  return root;
}

/** 使用物品：先看對話，再選背包裡的東西。 */
export function renderUse(ctx: PanelCtx, ob: Obstacle): HTMLElement {
  const root = el('div', 'v2-panel');
  const win = el('div', 'mc-win');
  root.append(win);
  const show = (msgText: string, mode: 'talk' | 'pick' | 'done', extra = '') => {
    win.replaceChildren();
    const row = el('div', 'v2-talk');
    row.append(obstacleIcon(ctx.game(), ob, 4), el('div', 'v2-bubble', msgText));
    win.append(row);
    if (extra) win.append(el('div', 'v2-newrecipe mc-new', extra));
    if (mode === 'talk') {
      win.append(stoneBtn('🎒 使用物品', () => show(ob.intro, 'pick'), true), stoneBtn('離開', ctx.close));
    } else if (mode === 'pick') {
      const items = toolItems(ctx.save());
      if (!items.length) win.append(el('div', 'v2-sub mc-sub', '你還沒有東西可以用。去合成台（右上角 ⚒）做一個吧！'));
      const grid = el('div', 'mc-cards');
      for (const it of items) {
        const b = el('button', 'mc-slot mc-card pick');
        b.type = 'button';
        b.append(itemIcon(it.id, 6), el('div', 'mc-name', it.word));
        b.onclick = () => use(it.id);
        grid.append(b);
      }
      win.append(grid, stoneBtn('返回', () => show(ob.intro, 'talk')), stoneBtn('離開', ctx.close));
    } else {
      win.append(stoneBtn('太棒了！', ctx.close, true));
    }
  };
  const use = (id: string) => {
    const r = tryUse(ob, id);
    if (!r.ok) { show(r.clue ?? '', 'pick'); return; }
    const before = ctx.save();
    const after = solve(before, ob.id);
    ctx.setSave(after);
    const learned = Object.values(RECIPES).filter((x) => x.kind !== 'critter' && !recipeUnlocked(before, x.syllable) && recipeUnlocked(after, x.syllable));
    show(ob.done, 'done', learned.length ? `✨ 你學會了新配方：${learned.map((x) => wordOf(x.syllable)).join('、')}` : '');
  };
  show(ob.intro, 'talk');
  return root;
}

/** 對話：一句一句播，最後一句按「好！」。`portrait(who)` 回傳貼圖 key（沒有就不放頭像）；播完呼叫 onEnd，再 close。 */
export function renderTalk(ctx: PanelCtx, lines: Line[], portrait: (who: string) => string | null = () => null, onEnd?: () => void, onShow?: (i: number) => void): HTMLElement {
  const root = el('div', 'v2-panel v2-dialog');
  let i = 0;
  const finish = () => { onEnd?.(); ctx.close(); };
  const show = () => {
    root.replaceChildren();
    const ln = lines[i];
    if (!ln) { finish(); return; } // 沒有台詞也要收尾，避免鎖死
    onShow?.(i);
    const row = el('div', 'v2-talk');
    const pk = portrait(ln.who);
    if (pk) row.append(textureIcon(ctx.game(), pk, 4));
    const bubble = el('div', 'v2-bubble');
    bubble.append(el('div', 'v2-who', ln.who), el('div', '', ln.text));
    row.append(bubble);
    const last = i >= lines.length - 1;
    root.append(row, button(last ? '好！' : '下一句 ▶', () => { if (last) finish(); else { i++; show(); } }, 'v2-btn big primary'));
  };
  show();
  return root;
}
