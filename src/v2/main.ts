import './style.css';
import { SPECIES } from '../data/monsters';
import { defaultStorage, hasSeen, loadV2, markSeen, PARTNERS, peekV1Partner, saveV2, setMap } from './core/save';
import type { PartnerId, SaveV2 } from './core/save';
import { OBSTACLES } from './data/obstacles';
import { PARTY_LINES, DOCTOR_FREE_TALK, DOCTOR_INTRO, DOCTOR_NAME, GRANDPA_LINES, GRANNY_LINES, doctorHint } from './data/story';
import type { Line } from './data/story';
import type { Interactable } from './scenes/Farm';
import { renderCraft } from './ui/craftUi';
import { renderBackpack, renderRecipes, renderTalk, renderUse } from './ui/panels';
import type { PanelCtx } from './ui/panels';
import { drawPartner } from './ui/partner';
import { mountStage } from './ui/stage';
import { mountTouchPad, shouldShowTouchPad } from './ui/touchPad';
import type { TouchPad } from './ui/touchPad';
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
  const padWanted = shouldShowTouchPad();
  const stageEl = el('div', 'v2-stage');
  const hud = el('div', 'v2-hud');
  const progress = el('div', 'v2-progress');
  const tools = el('div', padWanted ? 'v2-tools with-pad' : 'v2-tools');
  hud.append(progress);
  const overlay = el('div', 'v2-overlay');
  overlay.hidden = true;
  app.replaceChildren(stageEl, hud, tools, overlay);
  const updateHud = () => { progress.textContent = `通過 ${OBSTACLES.filter((o) => save.solved.includes(o.id)).length}／${OBSTACLES.length}`; };
  updateHud();

  let stage!: Stage;
  let open = false;
  let pad: TouchPad | undefined;
  const setSave = (s: SaveV2) => { save = s; saveV2(save, store); updateHud(); };
  /** 這個疊層關掉時要做的事（派對對話：不管播完或按 ✕／Esc，都記下 partySeen）。 */
  let onCloseOnce: (() => void) | undefined;
  const close = () => {
    if (!open) return;
    open = false;
    const h = onCloseOnce; onCloseOnce = undefined; h?.();
    overlay.hidden = true;
    overlay.classList.remove('dock');
    overlay.replaceChildren();
    updateHud();
    stage.farm().resume(); // 一定要呼叫：場景被凍結，沒 resume 地圖就鎖死
    pad?.setVisible(padWanted); // 與 resume 成對：疊層關了就把 D-Pad 還回來
    tools.hidden = false;
  };
  const ctx: PanelCtx = { save: () => save, setSave, close, game: () => stage.game, refresh: () => stage.farm().refresh(true) };
  /** 同時只開一個疊層；開了就凍結場景。 */
  const openPanel = (build: () => HTMLElement, dock = false): boolean => {
    if (open || stage.farm().isSwitching()) return false;
    open = true;
    stage.farm().freeze();
    pad?.setVisible(false); // 與 freeze 成對
    tools.hidden = true;
    overlay.classList.toggle('dock', dock);
    const inner = el('div', 'v2-overlay-in');
    inner.append(build());
    overlay.replaceChildren(inner);
    overlay.hidden = false;
    overlay.scrollTop = 0;
    return true;
  };
  const toolBtn = (label: string, title: string, build: () => HTMLElement) => {
    const b = el('button', 'v2-tool', label);
    b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
    b.onclick = () => { openPanel(build); };
    tools.append(b);
  };
  toolBtn('⚒', '合成台', () => renderCraft(ctx, () => stage.farm().cheer()));
  toolBtn('🎒', '背包', () => renderBackpack(ctx));
  toolBtn('📖', '配方表', () => renderRecipes(ctx));
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onKey);

  const portraitOf = (who: string): string | null => {
    if (who === DOCTOR_NAME) return 'v2_npc_doctor';
    if (who === '星星婆婆') return 'v2_npc_granny';
    if (who === '金幣爺爺') return 'v2_npc_grandpa';
    if (who === '夥伴' && save.partner) return `v2_partner_${save.partner}`;
    return null;
  };
  const talk = (lines: Line[], onEnd?: () => void): boolean => openPanel(() => renderTalk(ctx, lines, portraitOf, onEnd), true);
  const say = (who: string, texts: string[]): Line[] => texts.map((text) => ({ who, text }));
  /** 博士：第一次講開場，之後依進度給提示。 */
  const doctorTalk = () => {
    if (!hasSeen(save, 'introSeen')) { setSave(markSeen(save, 'introSeen')); return talk(say(DOCTOR_NAME, DOCTOR_INTRO)); }
    return talk(say(DOCTOR_NAME, [doctorHint(save.solved), ...(OBSTACLES.every((o) => save.solved.includes(o.id)) ? [DOCTOR_FREE_TALK] : [])]));
  };
  /** 場景沒有東西要處理（開不起來也要解凍，避免鎖死）。 */
  const settle = (ok: boolean) => { if (!ok) { stage.farm().resume(); pad?.setVisible(padWanted); tools.hidden = false; } };

  stage = mountStage(stageEl, {
    save: () => save,
    onMap: (id) => { if (save.mapId !== id) setSave(setMap(save, id)); },
    onInteract: (t: Interactable) => {
      // 場景在互動時已凍結
      if (t.kind === 'obstacle') settle(openPanel(() => renderUse(ctx, t.ob)));
      else if (t.id === 'doctor') settle(doctorTalk());
      else settle(talk(say(t.id === 'granny' ? '星星婆婆' : '金幣爺爺', t.id === 'granny' ? GRANNY_LINES : GRANDPA_LINES)));
    },
    // 進場自動播一次博士的開場對話
    onReady: () => { setTimeout(() => { if (!hasSeen(save, 'introSeen')) settle(doctorTalk()); else stage.farm().maybeParty(); }, 0); },
    // 結局派對：小動物在廣場跳舞，對話貼在畫面下方；關掉時存 partySeen，只辦一次
    onParty: () => {
      onCloseOnce = () => setSave(markSeen(save, 'partySeen'));
      if (!talk(PARTY_LINES)) { onCloseOnce = undefined; setSave(markSeen(save, 'partySeen')); stage.farm().resume(); }
    },
  });
  if (padWanted) pad = mountTouchPad(app, { setDir: (d) => stage.farm().setHeldDir(d), action: () => stage.farm().pressAction() });
  (window as any).__v2 = { stage, farm: () => stage.farm(), getSave: () => save, setSave: (s: SaveV2) => { save = s; stage.farm().refresh(false); updateHud(); } };
  dispose = () => { window.removeEventListener('keydown', onKey); pad?.dispose(); stage.dispose(); };
}

if (!save.partner) showPartner();
else startExplore();
