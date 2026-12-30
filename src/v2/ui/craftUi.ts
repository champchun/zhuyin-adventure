// 合成台：仿 Minecraft 合成視窗——上面是輸入格（聲母／介音／韻母）→ 箭頭 → 成品格，下面是符號背包格。
// 沒有任何懲罰：做不出來只會有提示。點成品格＝取出（做出物品）。
import { CRAFT_HAND, canCraft, clearSlot, craft, emptySlots, place, slotParts } from '../core/craft';
import type { CraftSlots } from '../core/craft';
import { recordCritter } from '../core/save';
import { playSymbol, playSyllable } from '../core/voice';
import { CRITTERS } from '../data/recipes';
import { button, el, itemIcon } from './panels';
import type { PanelCtx } from './panels';

type Slot = 'c' | 'm' | 'v';
const LAYERS: { k: Slot; label: string; cls: string }[] = [
  { k: 'c', label: '聲母', cls: 'b' },
  { k: 'm', label: '介音', cls: 'g' },
  { k: 'v', label: '韻母', cls: 'o' },
];

export function renderCraft(ctx: PanelCtx, cheer: () => void): HTMLElement {
  const root = el('div', 'v2-panel');
  let slots: CraftSlots = emptySlots();

  const win = el('div', 'mc-win');
  const h = el('div', 'v2-ph');
  h.append(el('h2', 'mc-title', '合成'), button('✕ 關閉', ctx.close, 'v2-btn big close'));

  const craftRow = el('div', 'mc-craft');
  const inputs = el('div', 'mc-inputs');
  const arrow = el('div', 'mc-arrow', '➜');
  const out = el('button', 'mc-slot mc-out');
  out.type = 'button';
  craftRow.append(inputs, arrow, out);

  const msg = el('div', 'v2-msg mc-msg');
  const clearBtn = button('全部清除', () => { slots = emptySlots(); msg.replaceChildren(); draw(); }, 'v2-btn mc-clear');

  const inv = el('div', 'mc-inv');
  for (const L of LAYERS) {
    const sec = el('div', 'mc-sec');
    sec.append(el('div', `mc-lab ${L.cls}`, L.label));
    const grid = el('div', 'mc-grid');
    for (const sym of CRAFT_HAND[L.k]) {
      const b = el('button', 'mc-slot mc-sym', sym);
      b.type = 'button';
      b.onclick = () => { slots = place(slots, L.k, sym); msg.replaceChildren(); void playSymbol(sym); draw(); };
      grid.append(b);
    }
    sec.append(grid);
    inv.append(sec);
  }

  const top = el('div', 'mc-top');
  h.insertBefore(clearBtn, h.lastElementChild); // 清除鈕放標題列，省下上半部高度
  top.append(h, craftRow, msg);
  win.append(top, el('div', 'mc-lab2', '符號'), inv);
  root.append(win);

  function draw() {
    inputs.replaceChildren();
    for (const L of LAYERS) {
      const v = slots[L.k];
      const s = el('button', `mc-slot mc-in ${L.cls}`);
      s.type = 'button';
      s.append(el('span', 'mc-tag', v ? '' : L.label), el('span', 'mc-ch', v ?? ''));
      s.onclick = () => { if (v) { slots = clearSlot(slots, L.k); msg.replaceChildren(); draw(); } };
      inputs.append(s);
    }
    // 成品格：即時預覽（做得出來就顯示物品，點一下取出）
    out.replaceChildren();
    const parts = slotParts(slots);
    const r = canCraft(slots) && parts ? craft(ctx.save(), parts) : null;
    out.classList.toggle('ready', r?.kind === 'made');
    if (r?.kind === 'made') {
      out.append(itemIcon(r.key, 5), el('span', 'mc-word', r.word));
    } else {
      out.append(el('span', 'mc-ch dim', r ? '？' : ''));
    }
  }

  out.onclick = () => {
    const parts = slotParts(slots);
    if (!parts) { msg.replaceChildren(el('div', 'v2-soft', '先把符號放進上面的格子')); return; }
    const r = craft(ctx.save(), parts);
    msg.replaceChildren();
    if (r.kind === 'made') {
      // 彩蛋小動物掉在做出它的這張地圖上（第一次才記錄）
      ctx.setSave(CRITTERS.includes(r.key) ? recordCritter(r.save, r.key, ctx.save().mapId) : r.save);
      const row = el('div', 'v2-made');
      row.append(itemIcon(r.key, 5), el('div', '', `做出了 ${r.word}！`), el('div', 'v2-symbols', r.key));
      msg.append(row);
      void playSyllable(r.key); // 沒有錄音就只顯示符號
      cheer();
    } else if (r.kind === 'locked') {
      msg.append(el('div', 'v2-soft', '這個你還不會做，去找找線索吧'));
    } else {
      msg.append(el('div', 'v2-soft', r.note));
    }
  };

  draw();
  return root;
}
