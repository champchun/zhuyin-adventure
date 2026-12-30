// 觸控操作：左下半透明十字 D-Pad（按住連續走、滑動換方向）＋右下「互動」大鈕。
// 判方向與要不要顯示是純函式（可在 node 測）；DOM 部分只在 mountTouchPad 裡。
import type { Dir } from '../core/explore';

/** 以按下點相對於 D-Pad 中心的偏移判方向：沒超過死區回 null；絕對值大的軸決定方向（平手取上下）。 */
export function dirFromOffset(dx: number, dy: number, deadzone: number): Dir | null {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < deadzone) return null;
  if (ay >= ax) return dy < 0 ? 'up' : 'down';
  return dx < 0 ? 'left' : 'right';
}

/** 觸控裝置（粗略指標）或網址含 ?pad=1 才顯示。 */
export function shouldShowTouchPad(): boolean {
  if (typeof window === 'undefined') return false;
  if (/[?&]pad=1(&|$)/.test(window.location?.search ?? '')) return true;
  return !!window.matchMedia?.('(pointer: coarse)').matches;
}

export interface TouchPadHooks { setDir(d: Dir | null): void; action(): void }
export interface TouchPad { dispose(): void; setVisible(v: boolean): void }

const ARROWS: { d: Dir; ch: string }[] = [
  { d: 'up', ch: '▲' }, { d: 'left', ch: '◀' }, { d: 'right', ch: '▶' }, { d: 'down', ch: '▼' },
];

export function mountTouchPad(parent: HTMLElement, hooks: TouchPadHooks): TouchPad {
  const root = document.createElement('div');
  root.className = 'v2-pad';
  const dpad = document.createElement('div');
  dpad.className = 'v2-dpad';
  const arrows = new Map<Dir, HTMLElement>();
  for (const a of ARROWS) {
    const e = document.createElement('div');
    e.className = `v2-arrow ${a.d}`;
    e.dataset.dir = a.d;
    e.textContent = a.ch;
    dpad.append(e);
    arrows.set(a.d, e);
  }
  const act = document.createElement('button');
  act.type = 'button';
  act.className = 'v2-actbtn';
  act.textContent = '互動';
  root.append(dpad, act);
  parent.append(root);

  const stop = (e: Event) => { e.stopPropagation(); };
  const noMenu = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
  let held: Dir | null = null;
  let pid: number | null = null;
  const set = (d: Dir | null) => {
    if (d === held) return;
    held = d;
    arrows.forEach((e, k) => e.classList.toggle('on', k === d));
    hooks.setDir(d);
  };
  const dirAt = (e: PointerEvent): Dir | null => {
    const r = dpad.getBoundingClientRect();
    return dirFromOffset(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), r.width * 0.12);
  };
  const release = () => { pid = null; set(null); };
  dpad.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    pid = e.pointerId;
    try { dpad.setPointerCapture(e.pointerId); } catch { /* 合成事件沒有可捕捉的指標 */ }
    set(dirAt(e));
  });
  dpad.addEventListener('pointermove', (e) => { if (pid === e.pointerId) { e.stopPropagation(); set(dirAt(e)); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    dpad.addEventListener(t, (e) => { e.stopPropagation(); if (pid === null || pid === e.pointerId) release(); });
  }
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); hooks.action(); });
  for (const el of [dpad, act]) {
    el.addEventListener('contextmenu', noMenu);
    el.addEventListener('pointerup', stop);
    el.addEventListener('click', stop);
    el.addEventListener('selectstart', noMenu);
  }

  return {
    setVisible(v: boolean) { root.hidden = !v; if (!v) release(); },
    dispose() { release(); root.remove(); },
  };
}
