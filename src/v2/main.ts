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
  showMenu();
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

const dev = new URLSearchParams(location.search).get('zone');
const devZone = FARM_ZONES.find((z) => z.id === dev);
const exploreDev = new URLSearchParams(location.search).get('explore') === '1';
if (new URLSearchParams(location.search).get('spike') === 'fade') runFadeSpike(app);
else if (exploreDev && save.partner) {
  // 開發入口（Task 4 會換成正式流程）：把碰到的區 id 記在 window.__contact
  const holder = document.createElement('div');
  holder.className = 'v2-stage';
  app.replaceChildren(holder);
  const stage = mountStage(holder, { save: () => save, onContact: (z) => { (window as any).__contact = z.id; } });
  (window as any).__v2 = { stage, farm: () => stage.farm(), setSave: (s: SaveV2) => { save = s; } };
} else if (!save.partner) showPartner();
else if (devZone) startZone(devZone);
else showMenu();
