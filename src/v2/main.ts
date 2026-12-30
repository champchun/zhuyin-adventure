import './style.css';
import { SPECIES } from '../data/monsters';
import { defaultStorage, hasSeen, loadV2, markSeen, PARTNERS, peekV1Partner, saveV2, setMap } from './core/save';
import type { PartnerId, SaveV2 } from './core/save';
import { OBSTACLES } from './data/obstacles';
import { CAMP_ARRIVE, CAMP_ARRIVE_WHO, DOCTOR_FREE_TALK, DOCTOR_INTRO, DOCTOR_NAME, GRANDPA_LINES, GRANNY_LINES, HILL_ARRIVE, HILL_ARRIVE_WHO, HUHU_APOLOGY, HUHU_IDLE, HUHU_NAME, HUHU_THANKS, OVERHEARD, OVERHEARD_WHO, PARTY_LINES, doctorHint } from './data/story';
import type { Line } from './data/story';
import type { Interactable } from './scenes/Farm';
import { renderCraft } from './ui/craftUi';
import { renderPuzzle } from './ui/puzzleUi';
import { PUZZLES, PUZZLE_OF_OBSTACLE } from './data/puzzles';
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
    pad?.setVisible(padWanted); // 疊層關了就把 D-Pad 與工具鈕還回來（要在 resume 之前：結局對話會在 resume 裡接著開，要能再把它們藏起來）
    tools.hidden = false;
    stage.farm().resume(); // 一定要呼叫：場景被凍結，沒 resume 地圖就鎖死
    story(); // 解開木橋的面板關閉後，這裡播自言自語第二句（佇列只在沒有疊層時才開）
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
    if (who === HUHU_NAME) return 'v2_npc_huhu';
    if (who === '夥伴' && save.partner) return `v2_partner_${save.partner}`;
    return null;
  };
  const talk = (lines: Line[], onEnd?: () => void, onShow?: (i: number) => void): boolean => openPanel(() => renderTalk(ctx, lines, portraitOf, onEnd, onShow), true);
  const say = (who: string, texts: string[]): Line[] => texts.map((text) => ({ who, text }));
  /** 博士：第一次講開場，之後依進度給提示。 */
  const doctorTalk = () => {
    if (!hasSeen(save, 'introSeen')) { setSave(markSeen(save, 'introSeen')); return talk(say(DOCTOR_NAME, DOCTOR_INTRO)); }
    return talk(say(DOCTOR_NAME, [doctorHint(save.solved), ...(OBSTACLES.every((o) => save.solved.includes(o.id)) ? [DOCTOR_FREE_TALK] : [])]));
  };
  // ───────── 劇情排隊：同時只開一個疊層，轉場台詞與自言自語依序播，不互相重疊 ─────────
  const storyQueue: Line[][] = [];
  const pump = () => {
    if (open || !storyQueue.length || stage.farm().isSwitching()) return;
    if (talk(storyQueue[0])) storyQueue.shift(); // 開不起來就留著，下次關閉／抵達時再試
  };
  /** 依存檔進度把該播的劇情排進佇列（先 markSeen，不會重複排）。 */
  const checkStory = () => {
    const map = save.mapId;
    const once = (flag: string, lines: Line[]) => { if (hasSeen(save, flag)) return; setSave(markSeen(save, flag)); storyQueue.push(lines); };
    if (!hasSeen(save, 'introSeen')) return; // 開場對話先講
    if (map === 'camp') {
      once('camp1', say(CAMP_ARRIVE_WHO, CAMP_ARRIVE));
      once('overheard1', say(OVERHEARD_WHO, [OVERHEARD[0]]));
      if (save.solved.includes('ob_bridge')) once('overheard2', say(OVERHEARD_WHO, [OVERHEARD[1]]));
    } else if (map === 'hill') once('hill1', say(HILL_ARRIVE_WHO, HILL_ARRIVE));
  };
  const story = () => { checkStory(); pump(); };
  /** 場景沒有東西要處理（開不起來也要解凍，避免鎖死）。 */
  const settle = (ok: boolean) => { if (!ok) { stage.farm().resume(); pad?.setVisible(padWanted); tools.hidden = false; } };

  const puzzleHooks = { cheer: () => stage.farm().cheer(), celebrate: () => stage.farm().celebrate() };
  stage = mountStage(stageEl, {
    save: () => save,
    onMap: (id) => { if (save.mapId !== id) setSave(setMap(save, id)); },
    onInteract: (t: Interactable) => {
      // 場景在互動時已凍結
      if (t.kind === 'puzzle') settle(openPanel(() => renderPuzzle(ctx, PUZZLES[t.id], puzzleHooks), true));
      else if (t.kind === 'obstacle') {
        const pz = PUZZLE_OF_OBSTACLE[t.ob.id];
        settle(pz ? openPanel(() => renderPuzzle(ctx, PUZZLES[pz], puzzleHooks), true) : openPanel(() => renderUse(ctx, t.ob)));
      }
      else if (t.id === 'doctor') settle(doctorTalk());
      else if (t.id === 'huhu') settle(talk(say(HUHU_NAME, [save.solved.includes('ob_pot') ? HUHU_THANKS : HUHU_IDLE])));
      else settle(talk(say(t.id === 'granny' ? '星星婆婆' : '金幣爺爺', t.id === 'granny' ? GRANNY_LINES : GRANDPA_LINES)));
    },
    // 進場自動播一次博士的開場對話
    onReady: () => { setTimeout(() => { if (!hasSeen(save, 'introSeen')) settle(doctorTalk()); else { stage.farm().maybeParty(); story(); } }, 0); },
    onArrive: () => story(),
    // 結局：呼呼怪道歉 → 派對（播到派對段才放煙火、動物集合）；關掉（播完或 ✕／Esc）時存 partySeen 並補完最後狀態
    onParty: () => {
      const farm = stage.farm();
      const finish = () => { setSave(markSeen(save, 'partySeen')); farm.finishFinale(); };
      onCloseOnce = finish;
      if (!talk([...HUHU_APOLOGY, ...PARTY_LINES], undefined, (i) => { if (i >= HUHU_APOLOGY.length) farm.finaleStage(1); })) { onCloseOnce = undefined; finish(); farm.resume(); }
    },
  });
  if (padWanted) pad = mountTouchPad(app, { setDir: (d) => stage.farm().setHeldDir(d), action: () => stage.farm().pressAction() });
  (window as any).__v2 = { stage, farm: () => stage.farm(), getSave: () => save, setSave: (s: SaveV2) => { save = s; stage.farm().refresh(false); updateHud(); } };
  dispose = () => { window.removeEventListener('keydown', onKey); pad?.dispose(); stage.dispose(); };
}

if (!save.partner) showPartner();
else startExplore();
