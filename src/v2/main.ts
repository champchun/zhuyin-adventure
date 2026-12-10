import './style.css';
import { SPECIES } from '../data/monsters';
import { defaultStorage, loadV2, PARTNERS, peekV1Partner, saveV2 } from './core/save';
import type { PartnerId, SaveV2 } from './core/save';
import { itemList } from './core/inventory';
import { solve, tryUse } from './core/obstacle';
import type { Obstacle } from './data/obstacles';
import { drawPartner } from './ui/partner';
import { mountStage } from './ui/stage';
import type { Stage } from './ui/stage';

const app = document.getElementById('app')!;
const store = defaultStorage();
let save: SaveV2 = loadV2(store);
let dispose: (() => void) | undefined;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function button(text: string, onClick: () => void, cls = 'v2-btn'): HTMLButtonElement {
  const b = el('button', cls, text);
  b.onclick = onClick;
  return b;
}
function partnerCanvas(id: PartnerId): HTMLCanvasElement {
  const c = el('canvas');
  c.style.cssText = 'width:96px;height:96px;image-rendering:pixelated;display:block;margin:6px 0';
  drawPartner(c, id);
  return c;
}
function choose(id: PartnerId) {
  save = { ...save, partner: id };
  saveV2(save, store);
  startExplore();
}

function showPartner() {
  dispose?.(); dispose = undefined;
  app.replaceChildren(el('h1', '', '注音夥伴 二代：拼音'));
  const old = peekV1Partner(store);
  if (old) {
    const sp = SPECIES[old];
    app.append(
      el('div', 'v2-sub', `好久不見！一代陪你冒險的 ${sp.name} 還記得你。這次迷霧偷走了世界的「名字」和「顏色」，一起把它們拼回來吧！`),
      partnerCanvas(old),
      button('一起出發', () => choose(old), 'v2-btn primary'),
    );
    return;
  }
  app.append(el('div', 'v2-sub', '迷霧偷走了世界的「名字」和「顏色」！選一位夥伴，一起把它們拼回來吧。'));
  for (const id of PARTNERS) {
    const sp = SPECIES[id];
    const card = el('div');
    card.append(partnerCanvas(id), el('div', 'v2-sub', `${sp.name}（${sp.symbol}）：${sp.desc}`), button(`選 ${sp.name}`, () => choose(id), 'v2-btn primary'));
    app.append(card);
  }
}

function startExplore() {
  dispose?.(); dispose = undefined;
  const stageEl = el('div', 'v2-stage');
  const hud = el('div', 'v2-hud');
  const overlay = el('div', 'v2-overlay');
  overlay.hidden = true;
  app.replaceChildren(stageEl, hud, overlay);
  const updateHud = () => { hud.textContent = `🎒 ${itemList(save).map((i) => i.word).join('、') || '（空）'}`; };
  updateHud();

  let stage!: Stage;
  const close = () => {
    overlay.hidden = true;
    overlay.replaceChildren();
    updateHud();
    stage.farm().resume(); // 一定要呼叫：場景在互動時被凍結，沒 resume 地圖就鎖死
  };
  // 最小的互動提示（Task 3 會換成正式的合成台／背包介面）
  const openInteract = (ob: Obstacle) => {
    overlay.hidden = false;
    const inner = el('div', 'v2-overlay-in');
    const msg = el('div', 'v2-sub', ob.intro);
    inner.append(msg);
    for (const it of itemList(save)) {
      inner.append(button(`用「${it.word}」`, () => {
        const r = tryUse(ob, it.id);
        if (r.ok) { save = solve(save, ob.id); saveV2(save, store); msg.textContent = ob.done; }
        else msg.textContent = r.clue ?? '';
      }));
    }
    inner.append(button('離開', close));
    overlay.replaceChildren(inner);
  };
  stage = mountStage(stageEl, { save: () => save, onInteract: openInteract });
  (window as any).__v2 = { stage, farm: () => stage.farm(), getSave: () => save, setSave: (s: SaveV2) => { save = s; stage.farm().refresh(false); updateHud(); } };
  dispose = () => { stage.dispose(); };
}

if (!save.partner) showPartner();
else startExplore();
