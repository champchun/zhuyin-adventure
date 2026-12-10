// 合成台：三層格子（聲母／介音／韻母）＋符號卡。沒有任何懲罰：做不出來只會有提示。
import { CRAFT_HAND, canCraft, clearSlot, craft, emptySlots, place, slotParts } from '../core/craft';
import type { CraftSlots } from '../core/craft';
import { playSymbol, playSyllable } from '../core/voice';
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

  const top = el('div', 'v2-sticky');
  const h = el('div', 'v2-ph');
  h.append(el('h2', '', '⚒ 合成台'), button('✕ 關閉', ctx.close, 'v2-btn big close'));
  const slotRow = el('div', 'v2-slots');
  const msg = el('div', 'v2-msg');
  const actions = el('div', 'v2-actions');
  const craftBtn = button('⚒ 合成', () => doCraft(), 'v2-btn big primary');
  const clearBtn = button('清除', () => { slots = emptySlots(); msg.replaceChildren(); draw(); });
  actions.append(craftBtn, clearBtn);
  top.append(h, slotRow, actions, msg);

  const hand = el('div', 'v2-hand');
  for (const L of LAYERS) {
    const band = el('div', `v2-band ${L.cls}`);
    band.append(el('div', 'v2-lab', L.k === 'm' ? '介音（可以不放）' : L.label));
    const row = el('div', 'v2-row');
    for (const sym of CRAFT_HAND[L.k]) {
      const b = el('button', 'v2-cd', sym);
      b.type = 'button';
      b.onclick = () => { slots = place(slots, L.k, sym); msg.replaceChildren(); void playSymbol(sym); draw(); };
      row.append(b);
    }
    band.append(row);
    hand.append(band);
  }
  root.append(top, hand);

  function draw() {
    slotRow.replaceChildren();
    for (const L of LAYERS) {
      const v = slots[L.k];
      const s = el('button', `v2-slot ${L.cls}`);
      s.type = 'button';
      s.append(el('span', 'v2-hintlab', v ? '' : L.label), el('span', '', v ?? ''));
      s.onclick = () => { if (v) { slots = clearSlot(slots, L.k); msg.replaceChildren(); draw(); } };
      slotRow.append(s);
    }
    craftBtn.disabled = !canCraft(slots);
  }

  function doCraft() {
    const parts = slotParts(slots);
    if (!parts) return;
    const r = craft(ctx.save(), parts);
    msg.replaceChildren();
    if (r.kind === 'made') {
      ctx.setSave(r.save);
      const row = el('div', 'v2-made');
      row.append(itemIcon(r.key, 7), el('div', '', `做出了 ${r.word}！`), el('div', 'v2-symbols', r.key));
      msg.append(row);
      void playSyllable(r.key); // 沒有錄音就只顯示符號
      cheer();
    } else if (r.kind === 'locked') {
      msg.append(el('div', 'v2-soft', '這個你還不會做，去找找線索吧'));
    } else {
      msg.append(el('div', 'v2-soft', r.note));
    }
  }
  draw();
  return root;
}
