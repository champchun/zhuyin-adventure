// 句子謎題面板：貼在畫面下方（場景留在上面即時反應），注音方塊可拖曳；沒有懲罰，錯了只會輕輕彈回。
import { addItem } from '../core/inventory';
import { RECIPES, recipeUnlocked } from '../data/recipes';
import { SYLLABLES } from '../data/syllables';
import { markSeen, recordCritter } from '../core/save';
import { solve } from '../core/obstacle';
import {
  autoMove, borrowDone, borrowStart, categoryOf, clearSlotAt, composeOutcome, deleteDone, emptyCompose, fillSlot, moveBlock,
  removeToken, slotsFull, visibleTokens,
} from '../core/puzzle';
import type { BorrowCells, CellRef, Slots } from '../core/puzzle';
import { playSymbol, playSyllable } from '../core/voice';
import type { BorrowPuzzle, ComposePuzzle, DeletePuzzle, PuzzleDef } from '../data/puzzles';
import { button, el } from './panels';
import type { PanelCtx } from './panels';

export interface PuzzleHooks { cheer: () => void; celebrate: () => void }

const wordOf = (k: string) => SYLLABLES[k]?.word ?? k;

// ───────── 拖曳（指標事件：滑鼠、觸控、筆都通用）─────────
interface DragOpts {
  /** 拖曳中留在原地的樣子：copy＝原方塊不動（積木取用）；否則半透明。 */
  copy?: boolean;
  onTap?: () => void;
  onDouble?: () => void;
  /** 放開時：target＝指標下方最近的 [data-drop] 元素（沒有＝null）。moved＝拖了多遠（px）。 */
  onDrop?: (target: HTMLElement | null, moved: number) => void;
}
const MOVE_PX = 10;
const DOUBLE_MS = 380;

export function makeDraggable(node: HTMLElement, o: DragOpts): void {
  node.style.touchAction = 'none';
  let lastTap = 0;
  node.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button > 0) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY;
    let ghost: HTMLElement | null = null;
    let dist = 0;
    try { node.setPointerCapture(e.pointerId); } catch { /* 合成事件沒有指標可抓：忽略 */ }
    const move = (m: PointerEvent) => {
      dist = Math.max(dist, Math.hypot(m.clientX - sx, m.clientY - sy));
      if (dist < MOVE_PX) return;
      if (!ghost) {
        ghost = node.cloneNode(true) as HTMLElement;
        ghost.classList.add('pz-ghost');
        ghost.style.width = `${node.offsetWidth}px`; ghost.style.height = `${node.offsetHeight}px`;
        document.body.append(ghost);
        node.classList.add(o.copy ? 'pz-copying' : 'pz-lifted');
      }
      ghost.style.left = `${m.clientX - node.offsetWidth / 2}px`;
      ghost.style.top = `${m.clientY - node.offsetHeight / 2}px`;
    };
    const up = (u: PointerEvent) => {
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      try { node.releasePointerCapture(e.pointerId); } catch { /* 同上 */ }
      ghost?.remove();
      node.classList.remove('pz-copying', 'pz-lifted');
      if (!ghost) { // 點一下
        const now = u.timeStamp;
        if (o.onDouble && now - lastTap < DOUBLE_MS) { lastTap = 0; o.onDouble(); return; }
        lastTap = now;
        o.onTap?.();
        return;
      }
      const under = document.elementsFromPoint(u.clientX, u.clientY).find((n) => (n as HTMLElement).dataset?.drop !== undefined) as HTMLElement | undefined;
      o.onDrop?.(under ?? null, dist);
    };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
  });
}

const block = (sym: string, extra = ''): HTMLDivElement => {
  const b = el('div', `pz-blk ${categoryOf(sym)} ${extra}`.trim(), sym);
  b.dataset.sym = sym;
  return b;
};
const wobble = (n: HTMLElement) => { n.classList.remove('pz-wobble'); void n.offsetWidth; n.classList.add('pz-wobble'); };

// ───────── 共用外框 ─────────
interface Shell { root: HTMLElement; hint: HTMLElement; area: HTMLElement; msg: HTMLElement; closeBtn: HTMLButtonElement }
function shell(ctx: PanelCtx, def: PuzzleDef): Shell {
  const root = el('div', 'v2-panel pz');
  const win = el('div', 'mc-win pz-win');
  const h = el('div', 'v2-ph');
  const closeBtn = button('✕ 關閉', ctx.close, 'v2-btn big close');
  h.append(el('h2', 'mc-title', def.title), closeBtn);
  const hint = el('div', 'pz-hint', def.hint);
  const area = el('div', 'pz-area');
  const msg = el('div', 'v2-msg mc-msg pz-msg');
  win.append(h, hint, area, msg);
  root.append(win);
  return { root, hint, area, msg, closeBtn };
}
/** 完成後：右上角的「✕ 關閉」變成醒目的「太棒了！」，提示文字收起來（面板保持矮，場景的反應才看得見）。 */
function doneButton(s: Shell): void {
  s.closeBtn.textContent = '太棒了！';
  s.closeBtn.className = 'v2-btn big mc-btn primary pz-ok';
  s.hint.hidden = true;
}
/** 通過：存檔、場景立刻反應（面板在下面，波紋與變色看得見）、顯示完成訊息與關閉鈕。 */
function finish(ctx: PanelCtx, hooks: PuzzleHooks, s: Shell, doneText: string, learned = ''): void {
  hooks.cheer();
  hooks.celebrate();
  ctx.refresh();
  s.msg.replaceChildren(el('div', 'pz-win-text', `🎉 ${doneText}`));
  if (learned) s.msg.append(el('div', 'v2-newrecipe mc-new', learned));
  doneButton(s);
}
/** 通過擋路者之後新解鎖的配方（同 renderUse 的提示）。 */
function learnedNote(before: ReturnType<PanelCtx['save']>, after: ReturnType<PanelCtx['save']>): string {
  const ls = Object.values(RECIPES).filter((x) => x.kind !== 'critter' && !recipeUnlocked(before, x.syllable) && recipeUnlocked(after, x.syllable));
  return ls.length ? `✨ 你學會了新配方：${ls.map((x) => wordOf(x.syllable)).join('、')}` : '';
}

export function renderPuzzle(ctx: PanelCtx, def: PuzzleDef, hooks: PuzzleHooks): HTMLElement {
  if (def.kind === 'delete') return renderDelete(ctx, def, hooks);
  if (def.kind === 'compose') return renderCompose(ctx, def, hooks);
  return renderBorrow(ctx, def, hooks);
}

// ───────── 刪音 ─────────
function renderDelete(ctx: PanelCtx, def: DeletePuzzle, hooks: PuzzleHooks): HTMLElement {
  const s = shell(ctx, def);
  const already = ctx.save().seen.includes(def.seenFlag);
  let removed: string[] = already ? def.tokens.filter((t) => t.removable).map((t) => t.id) : [];
  const sentence = el('div', 'pz-sentence');
  s.area.append(sentence);

  const draw = () => {
    sentence.replaceChildren();
    for (const t of visibleTokens(def, removed)) {
      if (!t.removable) { sentence.append(el('span', 'pz-word', t.text)); continue; }
      const b = block(t.text, 'glow');
      const out = () => remove(t.id, b);
      makeDraggable(b, {
        onTap: () => { void playSymbol(t.text); wobble(b); s.msg.replaceChildren(el('div', 'v2-soft', '亮亮的是多出來的！拖出去，或連點兩下。')); },
        onDouble: out,
        onDrop: (target, moved) => { if (moved > 36 || !target) out(); },
      });
      sentence.append(b);
    }
  };
  const remove = (id: string, b: HTMLElement) => {
    const next = removeToken(def, removed, id);
    if (next === removed) return;
    b.classList.add('pz-fly');
    window.setTimeout(() => {
      removed = next;
      draw();
      if (deleteDone(def, removed) && !ctx.save().seen.includes(def.seenFlag)) {
        ctx.setSave(markSeen(ctx.save(), def.seenFlag));
        finish(ctx, hooks, s, def.done);
      }
    }, 260);
  };
  draw();
  if (already) { s.msg.replaceChildren(el('div', 'pz-win-text', '這裡有顏色！')); doneButton(s); }
  return s.root;
}

// ───────── 組音 ─────────
function renderCompose(ctx: PanelCtx, def: ComposePuzzle, hooks: PuzzleHooks): HTMLElement {
  const s = shell(ctx, def);
  let slots: Slots = emptyCompose(def.slots);
  let busy = false;

  const sentence = el('div', 'pz-sentence');
  const tray = el('div', 'pz-tray');
  s.area.append(sentence, tray);

  const place = (sym: string, at?: number) => {
    if (busy) return;
    const next = fillSlot(slots, sym, at);
    if (next === slots) return;
    slots = next;
    void playSymbol(sym);
    s.msg.replaceChildren();
    draw();
    if (slotsFull(slots)) window.setTimeout(evaluate, 350);
  };
  const clearLater = (ms: number) => { busy = true; window.setTimeout(() => { slots = emptyCompose(def.slots); busy = false; draw(); }, ms); };
  const evaluate = () => {
    if (busy) return;
    const out = composeOutcome(def, ctx.save(), slots);
    if (out.kind === 'empty') { s.msg.replaceChildren(el('div', 'v2-soft', '先把注音拖進空格喔！')); return; }
    if (out.kind === 'target') {
      busy = true;
      const before = ctx.save();
      const after = solve(addItem(before, out.key), def.obstacle);
      ctx.setSave(after);
      void playSyllable(out.key);
      finish(ctx, hooks, s, def.done, learnedNote(before, after));
      return;
    }
    if (out.kind === 'critter') {
      ctx.setSave(recordCritter(out.save, out.key, ctx.save().mapId));
      void playSyllable(out.key);
      hooks.cheer();
      ctx.refresh();
      s.msg.replaceChildren(el('div', 'pz-win-text', `✨ 「${out.key}」是「${out.word}」！牠跑出來了，會留在小鎮上陪你。`));
      clearLater(1100);
      return;
    }
    const note = out.kind === 'other' ? `「${out.key}」是「${out.word}」！可是它好像不是我們要的，再試試看～` : out.note;
    s.msg.replaceChildren(el('div', 'v2-soft', note));
    sentence.querySelectorAll('.pz-slot').forEach((n) => wobble(n as HTMLElement));
    clearLater(900);
  };

  const draw = () => {
    sentence.replaceChildren(el('span', 'pz-word', def.before), el('span', 'pz-word pz-subject', def.subject), el('span', 'pz-word', def.after));
    slots.forEach((sym, i) => {
      const cell = el('div', `pz-slot${sym ? ' filled' : ''}`);
      cell.dataset.drop = 'slot'; cell.dataset.i = String(i);
      if (sym) {
        const b = block(sym);
        makeDraggable(b, {
          onTap: () => { if (!busy) { slots = clearSlotAt(slots, i); draw(); } },
          onDrop: () => { if (!busy) { slots = clearSlotAt(slots, i); draw(); } }, // 拖出格子＝拿掉
        });
        cell.append(b);
      }
      sentence.append(cell);
    });
    sentence.append(button('✔ 拼好了', evaluate, 'v2-btn big mc-btn primary pz-go'));
  };
  for (const sym of def.tray) {
    const b = block(sym);
    makeDraggable(b, {
      copy: true,
      onTap: () => place(sym),
      onDrop: (target) => { if (target?.dataset.drop === 'slot') place(sym, Number(target.dataset.i)); },
    });
    tray.append(b);
  }
  draw();
  return s.root;
}

// ───────── 借字 ─────────
function renderBorrow(ctx: PanelCtx, def: BorrowPuzzle, hooks: PuzzleHooks): HTMLElement {
  const s = shell(ctx, def);
  let cells: BorrowCells = borrowStart(def);
  let done = false;
  const row = el('div', 'pz-groups');
  s.area.append(row);

  const apply = (next: BorrowCells | null, from?: HTMLElement) => {
    if (done) return;
    if (!next) { if (from) wobble(from); return; }
    cells = next;
    draw();
    if (borrowDone(def, cells)) {
      done = true;
      const before = ctx.save();
      const after = solve(before, def.obstacle);
      ctx.setSave(after);
      finish(ctx, hooks, s, def.done, learnedNote(before, after));
    }
  };
  const draw = () => {
    row.replaceChildren();
    for (const g of def.groups) {
      const solvedShape = g.goal.every((v, i) => cells[g.id][i] === v);
      const box = el('div', `pz-group ${g.id}`);
      const word = cells[g.id].filter(Boolean).join('');
      box.append(el('div', `pz-icon${solvedShape ? ' after' : ''}`, solvedShape ? g.iconAfter : g.iconBefore), el('div', 'pz-glabel', `${g.label}　${word}`));
      const line = el('div', 'pz-cells');
      cells[g.id].forEach((sym, i) => {
        const cell = el('div', `pz-slot${sym ? ' filled' : ''}`);
        cell.dataset.drop = 'cell'; cell.dataset.g = g.id; cell.dataset.i = String(i);
        if (sym) {
          const b = block(sym, def.movable.includes(sym) ? 'glow' : '');
          const from: CellRef = { g: g.id, i };
          makeDraggable(b, {
            onTap: () => {
              void playSymbol(sym);
              if (!def.movable.includes(sym)) { wobble(b); s.msg.replaceChildren(el('div', 'v2-soft', '這個要留在原來的地方喔，試試亮亮的那個！')); return; }
              apply(autoMove(def, cells, from), b);
            },
            onDrop: (target) => {
              if (target?.dataset.drop !== 'cell') { wobble(b); return; }
              apply(moveBlock(def, cells, from, { g: target.dataset.g!, i: Number(target.dataset.i) }), b);
            },
          });
          cell.append(b);
        }
        line.append(cell);
      });
      box.append(line);
      row.append(box);
    }
  };
  draw();
  return s.root;
}
