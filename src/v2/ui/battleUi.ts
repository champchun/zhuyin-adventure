// 二代戰鬥畫面（DOM）。規則全在 core/battle.ts；這裡只負責畫面、點選與動畫計時。
import { castSyllable, createBattle, current, hintParts, nextMonster, untilAttack } from '../core/battle';
import type { BattleState, CastResult } from '../core/battle';
import { canCast, clearUnlocked, initialSlots, placeCard, removeCard, toParts } from '../core/slots';
import type { SlotKey, Slots } from '../core/slots';
import { hasSyllableAudio, playSymbol, playSyllable, stitchEnabled } from '../core/voice';
import type { PartnerId } from '../core/save';
import type { ZoneDef } from '../data/zone1';
import { SYLLABLES } from '../data/syllables';
import { drawPartner } from './partner';

export interface BattleResult { named: string[]; fled: string[]; found: string[] }
export interface BattleUiOpts {
  zone: ZoneDef;
  partner: PartnerId | null;
  /** 之前發現過的音節（用來判斷「新發現」） */
  found: string[];
  /** 所有怪物都處理完時呼叫一次 */
  onEnd: (r: BattleResult) => void;
}

const TEMPLATE = `
<div class="v2-top"><div data-r="hearts"></div><div data-r="prog"></div></div>
<div class="v2-arena" data-r="arena">
  <div class="v2-atkin" data-r="atkin"></div>
  <div class="v2-player" data-r="player">🧒<canvas data-r="partner"></canvas></div>
  <div class="v2-monster" data-r="monster"><div class="v2-say" data-r="say"></div><div class="v2-pic" data-r="pic"></div><div class="v2-hpbar"><i data-r="hp"></i></div></div>
  <button class="v2-snd" data-r="snd">🔊 再聽一次</button>
</div>
<div class="v2-main">
  <div class="v2-cards">
    <div class="v2-band b"><div class="v2-lab">聲母</div><div class="v2-row" data-r="rowc"></div></div>
    <div class="v2-band g"><div class="v2-lab">介音</div><div class="v2-row" data-r="rowm"></div></div>
    <div class="v2-band o"><div class="v2-lab">韻母</div><div class="v2-row" data-r="rowv"></div></div>
  </div>
  <div class="v2-ansWrap">
    <div class="v2-ans" data-r="ans">
      <div class="v2-slot b" data-r="sc"></div><div class="v2-slot g" data-r="sm"></div><div class="v2-slot o" data-r="sv"></div>
    </div>
    <button class="v2-cast" data-r="cast">✨ 拼！</button>
  </div>
</div>
<div class="v2-msg" data-r="msg"></div>
<div class="v2-dex" data-r="dex"></div>`;

const SLOT_LAB: Record<SlotKey, string> = { c: '聲母', m: '介音', v: '韻母' };
const KEYS: SlotKey[] = ['c', 'm', 'v'];
type Resolved = Exclude<CastResult, { kind: 'invalid' }>;

export function mountBattle(root: HTMLElement, opts: BattleUiOpts): () => void {
  root.innerHTML = TEMPLATE;
  const $ = (r: string) => root.querySelector<HTMLElement>(`[data-r="${r}"]`)!;
  const zone = opts.zone;
  const s: BattleState = createBattle({ monsters: zone.monsters, boss: zone.boss }, opts.found);
  let slots: Slots = initialSlots(zone);
  let busy = false;
  let alive = true;
  const later = (fn: () => void, ms: number) => { setTimeout(() => { if (alive) fn(); }, ms); };
  const setMsg = (t: string) => { $('msg').textContent = t; };

  if (opts.partner) drawPartner($('partner') as HTMLCanvasElement, opts.partner);
  else $('partner').hidden = true;

  function note(text: string) { const e = document.createElement('span'); e.className = 'v2-off-note'; e.textContent = text; return e; }

  function render() {
    $('hearts').textContent = '❤️'.repeat(s.hearts) + '🖤'.repeat(s.maxHearts - s.hearts);
    $('prog').textContent = zone.boss
      ? `名字解鎖 ${s.named.length} / ${s.monsters.length}`
      : `名字找回 ${s.named.length} / ${s.monsters.length}　逃走 ${s.fled.length}`;
    $('hp').style.width = `${(Math.max(0, s.hp) / s.maxHp) * 100}%`;
    $('atkin').textContent = !s.finished && s.hp > 0 ? `💥 ${untilAttack(s)} 回合後攻擊` : '';
    const done = s.named.length / s.monsters.length;
    $('arena').style.filter = `grayscale(${1 - done}) brightness(${0.55 + 0.45 * done})`;

    for (const k of KEYS) {
      const row = $('row' + k);
      row.replaceChildren();
      const locked = zone.locked?.[k];
      const cards = zone.hand[k];
      row.parentElement!.classList.toggle('off', !!locked || !cards.length);
      if (locked) { row.append(note('已經給你了')); continue; }
      if (!cards.length) { row.append(note('這一區用不到')); continue; }
      for (const sym of cards) {
        const b = document.createElement('button');
        b.className = 'v2-cd'; b.textContent = sym; b.dataset.k = k; b.dataset.s = sym;
        b.onclick = () => onCard(k, sym);
        row.append(b);
      }
    }
    for (const k of KEYS) {
      const el = $('s' + k);
      const usable = zone.hand[k].length > 0 || !!zone.locked?.[k];
      el.classList.toggle('na', !usable);
      el.classList.toggle('locked', !!zone.locked?.[k]);
      el.replaceChildren();
      if (slots[k]) el.textContent = slots[k];
      else if (usable) { const l = document.createElement('span'); l.className = 'v2-hintlab'; l.textContent = SLOT_LAB[k]; el.append(l); }
      el.onclick = () => { if (busy || s.finished) return; slots = removeCard(slots, k, zone); render(); };
    }
    ($('cast') as HTMLButtonElement).disabled = busy || s.finished || !canCast(slots);
    const h = hintParts(s);
    root.querySelectorAll<HTMLElement>('.v2-cd').forEach((b) => {
      b.classList.toggle('hint', !!h && h[b.dataset.k as SlotKey] === b.dataset.s);
    });
    $('dex').replaceChildren(document.createTextNode(s.found.length ? '發現的音節：' : '發現的音節：還沒有，快拼拼看！'));
    for (const key of s.found) {
      const sp = document.createElement('span');
      sp.textContent = `${key} ${SYLLABLES[key]?.word ?? ''}`.trim();
      $('dex').append(sp);
    }
  }

  function spawn() {
    const m = current(s);
    busy = false;
    slots = initialSlots(zone);
    $('monster').classList.remove('named', 'gone', 'hit', 'atk');
    $('pic').textContent = m.pic;
    const heard = hasSyllableAudio(m.syllable) || stitchEnabled();
    $('say').textContent = heard ? '？？？' : m.syllable;
    setMsg(heard
      ? '怪物偷走了一個名字！聽聽看牠在說什麼，也可以先亂拼拼看。'
      : '怪物偷走了一個名字！這個音還沒有錄音，看看牠頭上的符號，拼拼看。');
    render();
    later(() => { void playSyllable(m.syllable); }, 300);
  }

  function onCard(k: SlotKey, sym: string) {
    if (busy || s.finished) return;
    void playSymbol(sym);
    slots = placeCard(slots, k, sym, zone);
    render();
  }

  function shake() { const a = $('ans'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }

  function fire(emoji: string, done: () => void) {
    const arena = $('arena');
    const pr = document.createElement('div');
    pr.className = 'v2-proj'; pr.textContent = emoji; pr.style.left = '80px';
    arena.append(pr);
    requestAnimationFrame(() => { pr.style.left = `${arena.clientWidth - 140}px`; });
    later(() => { pr.remove(); done(); }, 400);
  }

  function onCast() {
    const p = toParts(slots);
    if (busy || s.finished || !p) return;
    const r = castSyllable(s, p);
    if (r.kind === 'invalid') { shake(); setMsg(`${r.note}（不扣血，也不算回合，換張卡試試。）`); return; }
    busy = true;
    void playSyllable(r.key);
    slots = clearUnlocked(slots, zone);
    render();
    fire(r.kind === 'name' ? '✨' : '⭐', () => resolve(r));
  }

  function resolve(r: Resolved) {
    const mon = $('monster');
    const m = r.kind === 'name' || r.kind === 'flee' ? r.monster : current(s);
    mon.classList.add('hit');
    later(() => mon.classList.remove('hit'), 200);
    if (r.kind === 'name') {
      mon.classList.add('named');
      $('say').textContent = `${m.name}（${m.syllable}）`;
      setMsg(`💥 暴擊！這就是牠的名字：${m.name}，念作 ${m.syllable}。名字回來了，世界多了一點顏色。`);
      if (!s.boss) later(() => mon.classList.add('gone'), 900);
      render();
      later(advance, 1800);
      return;
    }
    if (r.kind === 'flee') {
      mon.classList.add('gone');
      setMsg(`「${r.key}」${r.word}！牠撐不住，逃走了……可是名字還沒找回來。牠的名字是 ${m.name}，念作 ${m.syllable}。`);
      render();
      later(advance, 1800);
      return;
    }
    setMsg(`「${r.key}」${r.word}！造成 ${r.damage} 點傷害。${r.isNew ? '　🆕 新發現！' : ''}`);
    if (!r.attacked) { busy = false; render(); return; }
    mon.classList.add('atk');
    later(() => {
      mon.classList.remove('atk');
      const pl = $('player');
      pl.style.transform = 'translateX(-8px)';
      later(() => { pl.style.transform = ''; }, 160);
      setMsg(`${$('msg').textContent}\n${r.refilled ? '怪物反擊了！迷霧太濃，先休息一下（心補滿了）。' : '怪物反擊了！扣一顆心。'}再聽一次牠的聲音吧。`);
      busy = false;
      render();
      void playSyllable(m.syllable);
    }, 350);
  }

  function advance() {
    nextMonster(s);
    if (s.finished) {
      render();
      setMsg(zone.boss
        ? '🎉 四個名字都解開了！全家福恢復了彩色。'
        : `🎉 這一區結束：名字找回 ${s.named.length} 個、逃走 ${s.fled.length} 個。`);
      opts.onEnd({ named: [...s.named], fled: [...s.fled], found: [...s.found] });
      return;
    }
    spawn();
  }

  ($('cast') as HTMLButtonElement).onclick = onCast;
  ($('snd') as HTMLButtonElement).onclick = () => { if (!s.finished) void playSyllable(current(s).syllable); };
  spawn();

  return () => { alive = false; root.replaceChildren(); };
}
