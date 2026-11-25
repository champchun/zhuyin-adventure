import './style.css';
import { runFadeSpike } from './dev/fadeSpike';
import { SPECIES } from '../data/monsters';
import { applyBattleResult, photoPieces, zoneUnlocked } from './core/progress';
import { defaultStorage, loadV2, PARTNERS, peekV1Partner, saveV2 } from './core/save';
import type { PartnerId, SaveV2 } from './core/save';
import { FARM_ZONES } from './data/zone1';
import type { ZoneDef } from './data/zone1';
import { mountBattle } from './ui/battleUi';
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

function showMenu() {
  dispose?.(); dispose = undefined;
  app.replaceChildren(el('h1', '', '農莊鎮'));
  const ph = photoPieces(FARM_ZONES, save);
  app.append(el('div', 'v2-photo', `🖼️ 全家福：${'🟧'.repeat(ph.have)}${'⬜'.repeat(ph.total - ph.have)}　${ph.have} / ${ph.total}`));
  FARM_ZONES.forEach((z, i) => {
    const open = zoneUnlocked(FARM_ZONES, save, i);
    const mark = save.done.includes(z.id) ? '✅' : open ? '▶️' : '🔒';
    const b = button(`${mark} ${i + 1}. ${z.name}`, () => startZone(z), 'v2-btn v2-zone');
    b.disabled = !open;
    app.append(b);
  });
}

function startZone(z: ZoneDef) {
  dispose?.();
  app.replaceChildren(el('h1', '', z.name), el('div', 'v2-sub', z.intro));
  const holder = el('div');
  app.append(holder, button('← 回農莊鎮', showMenu));
  dispose = mountBattle(holder, {
    zone: z,
    partner: save.partner,
    found: save.found,
    onEnd: (r) => { save = applyBattleResult(save, z.id, r); saveV2(save, store); },
  });
}

function startExplore() {
  dispose?.(); dispose = undefined;
  const stageEl = el('div', 'v2-stage');
  const hud = el('div', 'v2-hud');
  const overlay = el('div', 'v2-overlay');
  overlay.hidden = true;
  app.replaceChildren(stageEl, hud, overlay);
  const updateHud = () => {
    const ph = photoPieces(FARM_ZONES, save);
    hud.textContent = `🖼️ 全家福 ${ph.have} / ${ph.total}`;
  };
  updateHud();

  let stage!: Stage;
  let battleDispose: (() => void) | undefined;
  const closeBattle = () => {
    battleDispose?.(); battleDispose = undefined;
    overlay.hidden = true;
    overlay.replaceChildren();
    stage.farm().resume(); // 一定要呼叫：場景在碰到怪物時被凍結，沒 resume 地圖就鎖死
  };
  const openBattle = (z: ZoneDef) => {
    overlay.hidden = false;
    const inner = el('div', 'v2-overlay-in');
    const holder = el('div');
    inner.append(el('h1', '', z.name), el('div', 'v2-sub', z.intro), holder, button('← 回農莊', closeBattle));
    overlay.replaceChildren(inner);
    battleDispose = mountBattle(holder, {
      zone: z, partner: save.partner, found: save.found,
      onEnd: (r) => { save = applyBattleResult(save, z.id, r); saveV2(save, store); updateHud(); },
    });
  };
  stage = mountStage(stageEl, { save: () => save, onContact: openBattle });
  (window as any).__v2 = { stage, farm: () => stage.farm(), getSave: () => save, setSave: (s: SaveV2) => { save = s; } };
  dispose = () => { battleDispose?.(); stage.dispose(); };
}

const params = new URLSearchParams(location.search);
const devZone = FARM_ZONES.find((z) => z.id === params.get('zone'));
if (params.get('spike') === 'fade') runFadeSpike(app);
else if (!save.partner) showPartner();
else if (devZone) startZone(devZone);
else if (params.get('menu') === '1') showMenu();
else startExplore();
