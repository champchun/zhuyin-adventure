# 注音二代：地基與戰鬥切片 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出可玩的二代頁面 `v2/index.html`：選夥伴（可讀一代存檔）、農莊鎮五個區的選單，進區後打「自由拼＋名字暴擊」的回合制拼音戰鬥，進度存到二代存檔。

**Architecture:** 多頁面 Vite；一代 `index.html` 與 `src/` 既有程式不改行為。二代程式全放 `src/v2/`：純邏輯（音節字典、戰鬥引擎、手牌格子、存檔、進度）可用 Vitest 測；戰鬥畫面是 DOM 疊層（沿用一代 battleui 的做法，原型 `proto/mix.html` 已驗證）。探索地圖與灰白變彩色屬於下一份計畫，這份用「區域選單」暫代。

**Tech Stack:** TypeScript、Vite 5（multi-page）、Vitest、Web Audio API；不使用 Phaser（本計畫範圍內）。

**對應設計文件：** `docs/superpowers/specs/2026-11-24-zhuyin-v2-pinyin-design.md`

## 本計畫範圍與後續

- **本計畫（計畫 1）：** 多頁面地基、音節字典、戰鬥引擎（含頭目護盾戰）、手牌/格子邏輯、二代存檔與一代存檔唯讀、整音節錄音的播放與產生腳本、戰鬥 DOM 畫面、區域選單、文件。
- **下一份計畫（計畫 2，不在這裡）：** Phaser 探索地圖、巡邏／追擊怪物、灰白變彩色、怪物外型、全家福照片畫面。
- 設計文件與本計畫的差異（已回寫設計文件）：戰鬥用 DOM 而非 Phaser；一代存檔只讀得到夥伴（沒有玩家名字欄位）；存檔多一個 `done`（已完成的區域）。

## Global Constraints

- 一代程式行為不變：不得修改 `src/core/save.ts` 的 `SAVE_KEY`（`'zhuyin-adventure-save-v1'`）與 `SET_KEY`（`'zhuyin-adventure-settings-v1'`）。
- 二代存檔 key 固定為 `'zhuyin-adventure-save-v2'`；二代只讀一代存檔，**絕不寫** `'zhuyin-adventure-save-v1'`。
- 回覆與所有使用者可見文字用繁體中文。
- 沒驗證過的聲音不能當標準音：整音節錄音只有列在 `VERIFIED_SYLLABLES` 的音節才算「有錄音」；沒有錄音時降級為看符號，不用單音拼接代替（`?stitch=1` 僅為開發用旗標）。
- 金鑰只放環境變數，不進 repo、不寫進任何檔案、不經過 Claude。
- 戰鬥數值：怪物血量 4、頭目血量 8、心 3 顆、每 2 個有效回合反擊、拼了 3 次還沒拼出名字就提示；二拼傷害 1、三拼傷害 2、第一次發現的音節 +1。
- 不動第 0 關、`dc1`/`dc2`、`src/data/mazes.ts`；不把 `src/v2` 的測試放到 `tests/e2e`（端對端不在本機跑）。
- Git：每個 Task 結尾的 commit 步驟，**只有在使用者授權之後**才執行（使用者的固定規則：commit/push 只在被要求時做）。commit 訊息結尾加 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`。實作在分支 `v2-pinyin` 上做，不直接在 `main`。

## File Structure

```
vite.config.ts                       修改：multi-page input
v2/index.html                        新增：二代入口
src/v2/main.ts                       新增：啟動、選夥伴、區域選單、進戰鬥
src/v2/style.css                     新增：二代樣式（由原型改來）
src/v2/data/syllables.ts             新增：音節字典（第一區範圍 15 個）
src/v2/data/zone1.ts                 新增：農莊鎮五區（手牌、怪物、頭目）
src/v2/data/syllableAudio.ts         新增：已驗證錄音的音節清單
src/v2/core/syllable.ts              新增：Parts、keyOf、字典查詢、無效提示
src/v2/core/battle.ts                新增：戰鬥引擎（純邏輯）
src/v2/core/slots.ts                 新增：卡牌格子邏輯（純邏輯）
src/v2/core/save.ts                  新增：二代存檔、一代唯讀
src/v2/core/progress.ts              新增：區域解鎖、戰鬥結果套用、全家福進度
src/v2/core/voice.ts                 新增：音節錄音播放（含降級）
src/v2/ui/partner.ts                 新增：夥伴像素圖畫到 canvas
src/v2/ui/battleUi.ts                新增：戰鬥 DOM 畫面
tools/gen-syllable-voice.ts          新增：Azure 整音節錄音產生腳本
package.json                         修改：gen:syllables 指令
tests/v2/*.test.ts                   新增：各模組測試
AGENTS.md                            修改：新增二代段落
```

---

### Task 1: 多頁面地基

**Files:**
- Modify: `vite.config.ts`
- Create: `v2/index.html`, `src/v2/main.ts`

**Interfaces:**
- Produces: 開發時 `/v2/index.html` 可開；`npm run build` 輸出 `dist/index.html`（一代）與 `dist/v2/index.html`（二代），兩者資源路徑皆為相對路徑。

- [ ] **Step 1: 建立分支**

Run: `git checkout -b v2-pinyin`
Expected: `Switched to a new branch 'v2-pinyin'`（若使用者尚未授權建分支，先停下來問。）

- [ ] **Step 2: 改 vite 設定**

`vite.config.ts` 全文改成：

```ts
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: { input: { main: here('./index.html'), v2: here('./v2/index.html') } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
```

- [ ] **Step 3: 建立二代入口**

`v2/index.html`：

```html
<!doctype html>
<html lang="zh-TW">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
<title>注音夥伴 二代：拼音</title>
</head>
<body>
<div id="app"></div>
<script type="module" src="/src/v2/main.ts"></script>
</body>
</html>
```

`src/v2/main.ts`（暫時的樁，Task 8 會換掉）：

```ts
document.getElementById('app')!.textContent = '注音夥伴 二代（建置中）';
```

- [ ] **Step 4: 建置並確認兩個頁面都在**

Run: `npm run build`
Expected: 成功；然後 `ls dist dist/v2` 看得到 `dist/index.html` 與 `dist/v2/index.html`。

Run: `grep -o 'src="[^"]*"\|href="[^"]*"' dist/v2/index.html`
Expected: 資源路徑是相對路徑（例如 `../assets/...`），不是以 `/` 開頭。若是以 `/` 開頭，改用 `base: './'` 以外的做法前先停下來回報（GitHub Pages 是子路徑部署，絕對路徑會壞）。

- [ ] **Step 5: 確認一代不受影響**

Run: `npm test`
Expected: 全部通過（偶爾出現「1 個 Unhandled Error」且測試數變少是已知暫時性問題，重跑即可）。

- [ ] **Step 6: Commit（需使用者授權）**

```bash
git add vite.config.ts v2/index.html src/v2/main.ts
git commit -m "二代地基：多頁面 Vite 與 v2 入口"
```

---

### Task 2: 音節字典與無效提示

**Files:**
- Create: `src/v2/data/syllables.ts`, `src/v2/core/syllable.ts`
- Test: `tests/v2/syllable.test.ts`

**Interfaces:**
- Produces（`src/v2/data/syllables.ts`）：
  `export interface SyllableDef { word: string; file: string }`、`export const SYLLABLES: Record<string, SyllableDef>`
- Produces（`src/v2/core/syllable.ts`）：
  `export interface Parts { c: string; m?: string; v: string }`、
  `export const keyOf: (p: Parts) => string`、
  `export const partsLength: (key: string) => number`、
  `export const splitKey: (key: string) => Parts`、
  `export function invalidNote(p: Parts): string`（純文字，不含 HTML）

- [ ] **Step 1: 寫失敗的測試**

`tests/v2/syllable.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { invalidNote, keyOf, partsLength, splitKey } from '../../src/v2/core/syllable';

describe('音節字典（第一區範圍）', () => {
  it('ㄅㄆㄇㄈ × ㄚㄛㄧㄨ 共 15 個有效音節，ㄈㄧ 無效', () => {
    const cs = ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ'], vs = ['ㄚ', 'ㄛ', 'ㄧ', 'ㄨ'];
    const valid = cs.flatMap((c) => vs.map((v) => c + v)).filter((k) => k in SYLLABLES);
    expect(valid).toHaveLength(15);
    expect('ㄈㄧ' in SYLLABLES).toBe(false);
  });
  it('每個音節有例字與 ASCII 檔名，檔名不重複', () => {
    const files = Object.values(SYLLABLES).map((d) => d.file);
    for (const d of Object.values(SYLLABLES)) {
      expect(d.word.length).toBe(1);
      expect(d.file).toMatch(/^[a-z]+$/);
    }
    expect(new Set(files).size).toBe(files.length);
  });
  it('例字：爸ㄅㄚ、媽ㄇㄚ、帕ㄆㄚ、髮ㄈㄚ', () => {
    expect(SYLLABLES['ㄅㄚ'].word).toBe('爸');
    expect(SYLLABLES['ㄇㄚ'].word).toBe('媽');
    expect(SYLLABLES['ㄆㄚ'].word).toBe('帕');
    expect(SYLLABLES['ㄈㄚ'].word).toBe('髮');
  });
});

describe('Parts 與 key', () => {
  it('keyOf 接起聲母、介音、韻母', () => {
    expect(keyOf({ c: 'ㄇ', v: 'ㄚ' })).toBe('ㄇㄚ');
    expect(keyOf({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' })).toBe('ㄍㄨㄚ');
  });
  it('partsLength 與 splitKey 互為反運算', () => {
    expect(partsLength('ㄇㄚ')).toBe(2);
    expect(partsLength('ㄍㄨㄚ')).toBe(3);
    expect(splitKey('ㄇㄚ')).toEqual({ c: 'ㄇ', v: 'ㄚ' });
    expect(splitKey('ㄍㄨㄚ')).toEqual({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' });
  });
});

describe('invalidNote 規律提示', () => {
  it('ㄐㄑㄒ 沒有 ㄧ：提示只喜歡跟 ㄧ 玩', () => {
    expect(invalidNote({ c: 'ㄐ', v: 'ㄚ' })).toContain('只喜歡跟 ㄧ');
    expect(invalidNote({ c: 'ㄒ', v: 'ㄨ' })).toContain('只喜歡跟 ㄧ');
    expect(invalidNote({ c: 'ㄑ', v: 'ㄛ' })).toContain('只喜歡跟 ㄧ');
  });
  it('ㄐㄑㄒ 有 ㄧ 不會用這條提示', () => {
    expect(invalidNote({ c: 'ㄐ', m: 'ㄧ', v: 'ㄗ' })).not.toContain('只喜歡跟 ㄧ');
  });
  it('ㄍㄎㄏ 配 ㄧ：提示不跟 ㄧ 玩', () => {
    expect(invalidNote({ c: 'ㄍ', v: 'ㄧ' })).toContain('不跟 ㄧ');
    expect(invalidNote({ c: 'ㄏ', m: 'ㄧ', v: 'ㄚ' })).toContain('不跟 ㄧ');
  });
  it('其他無效組合：通用提示，帶出音節', () => {
    expect(invalidNote({ c: 'ㄈ', v: 'ㄧ' })).toBe('「ㄈㄧ」這個音不存在。');
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/v2/syllable.test.ts`
Expected: FAIL（找不到模組）。

- [ ] **Step 3: 寫字典資料**

`src/v2/data/syllables.ts`：

```ts
// 二代音節字典：只收「有效的音節」。拼出不在這張表裡的組合，戰鬥時會彈開。
// 第一區（農莊鎮）範圍：聲母 ㄅㄆㄇㄈ × 韻母 ㄚㄛㄧㄨ，共 15 個（ㄈㄧ 不存在）。
// word：例字（顯示與產生錄音用；真實字帶有聲調，本版不教聲調）。file：音檔檔名（不含副檔名）。
export interface SyllableDef { word: string; file: string }

export const SYLLABLES: Record<string, SyllableDef> = {
  'ㄅㄚ': { word: '爸', file: 'ba' }, 'ㄅㄛ': { word: '波', file: 'bo' }, 'ㄅㄧ': { word: '筆', file: 'bi' }, 'ㄅㄨ': { word: '布', file: 'bu' },
  'ㄆㄚ': { word: '帕', file: 'pa' }, 'ㄆㄛ': { word: '坡', file: 'po' }, 'ㄆㄧ': { word: '皮', file: 'pi' }, 'ㄆㄨ': { word: '撲', file: 'pu' },
  'ㄇㄚ': { word: '媽', file: 'ma' }, 'ㄇㄛ': { word: '摸', file: 'mo' }, 'ㄇㄧ': { word: '米', file: 'mi' }, 'ㄇㄨ': { word: '木', file: 'mu' },
  'ㄈㄚ': { word: '髮', file: 'fa' }, 'ㄈㄛ': { word: '佛', file: 'fo' }, 'ㄈㄨ': { word: '夫', file: 'fu' },
};
```

- [ ] **Step 4: 寫邏輯**

`src/v2/core/syllable.ts`：

```ts
// 音節的組成與無效提示。純邏輯，不依賴 DOM。
export interface Parts { c: string; m?: string; v: string }

export const keyOf = (p: Parts): string => p.c + (p.m ?? '') + p.v;
export const partsLength = (key: string): number => [...key].length;
export function splitKey(key: string): Parts {
  const a = [...key];
  return a.length === 3 ? { c: a[0], m: a[1], v: a[2] } : { c: a[0], v: a[1] };
}

/** 拼出不存在的組合時給小朋友看的說明（不扣血）；有規律可講的就講規律。 */
export function invalidNote(p: Parts): string {
  const key = keyOf(p);
  const hasI = p.m === 'ㄧ' || p.v === 'ㄧ';
  if ((p.c === 'ㄐ' || p.c === 'ㄑ' || p.c === 'ㄒ') && !hasI) return `「${key}」不存在。${p.c} 只喜歡跟 ㄧ 一起玩！`;
  if ((p.c === 'ㄍ' || p.c === 'ㄎ' || p.c === 'ㄏ') && hasI) return `「${key}」不存在。${p.c} 不跟 ㄧ 玩。`;
  return `「${key}」這個音不存在。`;
}
```

注意：測試中 `invalidNote({ c: 'ㄐ', m: 'ㄧ', v: 'ㄗ' })` 的 `v: 'ㄗ'` 只是湊一個有 ㄧ 的組合，檢查不會用「只喜歡跟 ㄧ」那條提示。

- [ ] **Step 5: 跑測試確認通過**

Run: `npx vitest run tests/v2/syllable.test.ts`
Expected: PASS。

Run: `npx tsc --noEmit`
Expected: 無錯誤。

- [ ] **Step 6: Commit（需使用者授權）**

```bash
git add src/v2/data/syllables.ts src/v2/core/syllable.ts tests/v2/syllable.test.ts
git commit -m "二代：音節字典與無效組合提示"
```

---

### Task 3: 戰鬥引擎

**Files:**
- Create: `src/v2/core/battle.ts`
- Test: `tests/v2/battle.test.ts`

**Interfaces:**
- Consumes: `Parts`、`keyOf`、`partsLength`、`splitKey`、`invalidNote`（Task 2）；`SYLLABLES`、`SyllableDef`
- Produces（全部從 `src/v2/core/battle.ts` 匯出）：
  - `interface MonsterDef { id: string; name: string; pic: string; syllable: string }`
  - `interface BattleConfig { monsters: MonsterDef[]; boss?: boolean; hp?: number; hearts?: number; atkEvery?: number; dict?: Record<string, SyllableDef> }`
  - `interface BattleState`（欄位見下方程式碼）
  - `type CastResult`
  - `const DEFAULTS`
  - `createBattle(cfg, found?: string[]): BattleState`
  - `current(s): MonsterDef`
  - `untilAttack(s): number`
  - `hintParts(s): Parts | undefined`
  - `castSyllable(s, p: Parts): CastResult`（會修改 `s`）
  - `nextMonster(s): void`（會修改 `s`；最後一隻之後 `s.finished = true`）

- [ ] **Step 1: 寫失敗的測試**

`tests/v2/battle.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { castSyllable, createBattle, current, DEFAULTS, hintParts, nextMonster, untilAttack } from '../../src/v2/core/battle';
import type { MonsterDef } from '../../src/v2/core/battle';

const mon = (id: string, name: string, syllable: string): MonsterDef => ({ id, name, pic: '❓', syllable });
const MA = mon('mom', '媽', 'ㄇㄚ');
const BA = mon('dad', '爸', 'ㄅㄚ');
const PA = mon('scarf', '帕', 'ㄆㄚ');
const p = (c: string, v: string, m?: string) => (m ? { c, m, v } : { c, v });

describe('createBattle', () => {
  it('預設數值', () => {
    const s = createBattle({ monsters: [MA] });
    expect(s).toMatchObject({ hp: DEFAULTS.hp, maxHp: 4, hearts: 3, atkEvery: 2, casts: 0, idx: 0, finished: false });
  });
  it('頭目預設血量 8；沒有怪物就已結束；帶入發現清單', () => {
    expect(createBattle({ monsters: [MA], boss: true }).maxHp).toBe(8);
    expect(createBattle({ monsters: [] }).finished).toBe(true);
    expect(createBattle({ monsters: [MA] }, ['ㄅㄚ']).found).toEqual(['ㄅㄚ']);
  });
});

describe('castSyllable：無效組合', () => {
  it('彈開：不扣血、不算回合、不動怪物', () => {
    const s = createBattle({ monsters: [MA] });
    const r = castSyllable(s, p('ㄈ', 'ㄧ'));
    expect(r).toEqual({ kind: 'invalid', key: 'ㄈㄧ', note: '「ㄈㄧ」這個音不存在。' });
    expect(s).toMatchObject({ casts: 0, hp: 4, hearts: 3 });
    expect(s.found).toEqual([]);
  });
});

describe('castSyllable：有效但不是名字', () => {
  it('二拼傷害 1，第一次發現 +1，並收進發現清單', () => {
    const s = createBattle({ monsters: [MA], hp: 99 });
    const r1 = castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(r1).toMatchObject({ kind: 'hit', key: 'ㄅㄚ', word: '爸', damage: 2, isNew: true });
    const r2 = castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(r2).toMatchObject({ kind: 'hit', damage: 1, isNew: false });
    expect(s.found).toEqual(['ㄅㄚ']);
    expect(s.hp).toBe(99 - 3);
  });
  it('三拼傷害 2（用自訂字典測）', () => {
    const dict = { 'ㄍㄨㄚ': { word: '瓜', file: 'gua' } };
    const s = createBattle({ monsters: [MA], hp: 99, dict });
    expect(castSyllable(s, p('ㄍ', 'ㄚ', 'ㄨ'))).toMatchObject({ kind: 'hit', damage: 3, isNew: true });
    expect(castSyllable(s, p('ㄍ', 'ㄚ', 'ㄨ'))).toMatchObject({ kind: 'hit', damage: 2, isNew: false });
  });
  it('每 2 個有效回合反擊一次，扣 1 顆心', () => {
    const s = createBattle({ monsters: [MA], hp: 99 });
    expect(untilAttack(s)).toBe(2);
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ attacked: false });
    expect(untilAttack(s)).toBe(1);
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ attacked: true, refilled: false });
    expect(s.hearts).toBe(2);
    expect(untilAttack(s)).toBe(2);
  });
  it('心用完：補滿、不結束', () => {
    const s = createBattle({ monsters: [MA], hp: 999, hearts: 1 });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ attacked: true, refilled: true });
    expect(s.hearts).toBe(1);
    expect(s.finished).toBe(false);
  });
  it('血量打光卻沒拼出名字：逃走，不計入找回，也不反擊', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    castSyllable(s, p('ㄅ', 'ㄚ'));
    const r = castSyllable(s, p('ㄆ', 'ㄚ'));
    expect(r).toMatchObject({ kind: 'flee', key: 'ㄆㄚ', monster: MA });
    expect(s.fled).toEqual(['mom']);
    expect(s.named).toEqual([]);
    expect(s.hearts).toBe(2);
  });
});

describe('castSyllable：拼出名字', () => {
  it('暴擊：名字找回，血量歸零，不反擊', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    const r = castSyllable(s, p('ㄇ', 'ㄚ'));
    expect(r).toMatchObject({ kind: 'name', key: 'ㄇㄚ', word: '媽', monster: MA });
    expect(s.named).toEqual(['mom']);
    expect(s.hp).toBe(0);
    expect(s.hearts).toBe(3);
  });
  it('以音節比對：馬與媽（都是 ㄇㄚ）都吃 ㄇㄚ', () => {
    const horse = mon('horse', '馬', 'ㄇㄚ');
    const s = createBattle({ monsters: [horse] });
    expect(castSyllable(s, p('ㄇ', 'ㄚ')).kind).toBe('name');
  });
  it('第一次就拼出名字也收進發現清單', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄇ', 'ㄚ'));
    expect(s.found).toEqual(['ㄇㄚ']);
  });
});

describe('nextMonster', () => {
  it('換下一隻：血量與回合重置、心保留；最後一隻之後結束', () => {
    const s = createBattle({ monsters: [MA, BA], hp: 4 });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(s.hearts).toBe(2);
    castSyllable(s, p('ㄇ', 'ㄚ'));
    nextMonster(s);
    expect(current(s)).toBe(BA);
    expect(s).toMatchObject({ hp: 4, casts: 0, misses: 0, hearts: 2, finished: false });
    castSyllable(s, p('ㄅ', 'ㄚ'));
    nextMonster(s);
    expect(s.finished).toBe(true);
  });
  it('已結束的戰鬥再 castSyllable 會丟出錯誤', () => {
    const s = createBattle({ monsters: [MA] });
    castSyllable(s, p('ㄇ', 'ㄚ'));
    nextMonster(s);
    expect(() => castSyllable(s, p('ㄅ', 'ㄚ'))).toThrow();
  });
});

describe('hintParts', () => {
  it('拼了 3 次還沒拼出名字才提示，提示的是這隻怪物的答案', () => {
    const s = createBattle({ monsters: [MA], hp: 99 });
    expect(hintParts(s)).toBeUndefined();
    castSyllable(s, p('ㄅ', 'ㄚ')); castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(hintParts(s)).toBeUndefined();
    castSyllable(s, p('ㄅ', 'ㄚ'));
    expect(hintParts(s)).toEqual({ c: 'ㄇ', v: 'ㄚ' });
  });
  it('無效組合不算次數；換下一隻後重算', () => {
    const s = createBattle({ monsters: [MA, BA], hp: 99 });
    for (let i = 0; i < 5; i++) castSyllable(s, p('ㄈ', 'ㄧ'));
    expect(hintParts(s)).toBeUndefined();
    castSyllable(s, p('ㄅ', 'ㄚ')); castSyllable(s, p('ㄅ', 'ㄚ')); castSyllable(s, p('ㄅ', 'ㄚ'));
    castSyllable(s, p('ㄇ', 'ㄚ'));
    nextMonster(s);
    expect(hintParts(s)).toBeUndefined();
  });
});

describe('頭目護盾戰', () => {
  const locks = [mon('b_dad', '爸', 'ㄅㄚ'), mon('b_mom', '媽', 'ㄇㄚ'), mon('b_scarf', '帕', 'ㄆㄚ')];
  it('自由拼只能削血，血量最低剩 1，不會逃走也不會倒下', () => {
    const s = createBattle({ monsters: locks, boss: true, hp: 3 });
    for (let i = 0; i < 6; i++) { const r = castSyllable(s, p('ㄇ', 'ㄛ')); expect(r.kind).toBe('hit'); }
    expect(s.hp).toBe(1);
    expect(s.fled).toEqual([]);
    expect(s.finished).toBe(false);
  });
  it('拼出目前這個名字才解鎖；解鎖後換下一個鎖，血量與回合不重置', () => {
    const s = createBattle({ monsters: locks, boss: true });
    castSyllable(s, p('ㄇ', 'ㄛ'));
    const hpBefore = s.hp, castsBefore = s.casts;
    expect(castSyllable(s, p('ㄅ', 'ㄚ'))).toMatchObject({ kind: 'name', monster: locks[0] });
    expect(s.hp).toBe(hpBefore);
    nextMonster(s);
    expect(current(s)).toBe(locks[1]);
    expect(s.casts).toBe(castsBefore + 1);
    expect(s.hp).toBe(hpBefore);
    expect(s.misses).toBe(0);
  });
  it('拼出別把鎖的名字不算解鎖（只是一般攻擊）', () => {
    const s = createBattle({ monsters: locks, boss: true });
    expect(castSyllable(s, p('ㄇ', 'ㄚ')).kind).toBe('hit');
  });
  it('全部解鎖後結束', () => {
    const s = createBattle({ monsters: locks, boss: true });
    for (const k of ['ㄅㄚ', 'ㄇㄚ', 'ㄆㄚ']) {
      expect(castSyllable(s, p(k[0], k[1])).kind).toBe('name');
      nextMonster(s);
    }
    expect(s.finished).toBe(true);
    expect(s.named).toEqual(['b_dad', 'b_mom', 'b_scarf']);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/v2/battle.test.ts`
Expected: FAIL（找不到模組）。

- [ ] **Step 3: 寫引擎**

`src/v2/core/battle.ts`：

```ts
// 二代戰鬥引擎：純邏輯，不依賴 DOM。函式會直接修改傳入的 BattleState。
import { SYLLABLES } from '../data/syllables';
import type { SyllableDef } from '../data/syllables';
import { invalidNote, keyOf, partsLength, splitKey } from './syllable';
import type { Parts } from './syllable';

export interface MonsterDef { id: string; name: string; pic: string; syllable: string }
export interface BattleConfig {
  monsters: MonsterDef[];
  /** 頭目護盾戰：monsters 是依序要解開的「名字鎖」，自由拼只能削血 */
  boss?: boolean;
  hp?: number;
  hearts?: number;
  atkEvery?: number;
  dict?: Record<string, SyllableDef>;
}
export interface BattleState {
  monsters: MonsterDef[];
  boss: boolean;
  dict: Record<string, SyllableDef>;
  idx: number;
  hp: number;
  maxHp: number;
  hearts: number;
  maxHearts: number;
  atkEvery: number;
  /** 有效回合數（決定反擊週期） */
  casts: number;
  /** 這隻（這把鎖）還沒拼出名字時，已經拼過的有效次數（決定提示） */
  misses: number;
  named: string[];
  fled: string[];
  found: string[];
  finished: boolean;
}
export type CastResult =
  | { kind: 'invalid'; key: string; note: string }
  | { kind: 'name'; key: string; word: string; monster: MonsterDef }
  | { kind: 'flee'; key: string; word: string; damage: number; isNew: boolean; monster: MonsterDef }
  | { kind: 'hit'; key: string; word: string; damage: number; isNew: boolean; attacked: boolean; refilled: boolean };

export const DEFAULTS = { hp: 4, bossHp: 8, hearts: 3, atkEvery: 2, hintAfter: 3 };

export function createBattle(cfg: BattleConfig, found: string[] = []): BattleState {
  const boss = !!cfg.boss;
  const hp = cfg.hp ?? (boss ? DEFAULTS.bossHp : DEFAULTS.hp);
  const hearts = cfg.hearts ?? DEFAULTS.hearts;
  return {
    monsters: cfg.monsters, boss, dict: cfg.dict ?? SYLLABLES,
    idx: 0, hp, maxHp: hp, hearts, maxHearts: hearts, atkEvery: cfg.atkEvery ?? DEFAULTS.atkEvery,
    casts: 0, misses: 0, named: [], fled: [], found: [...found], finished: cfg.monsters.length === 0,
  };
}

export const current = (s: BattleState): MonsterDef => s.monsters[s.idx];
export const untilAttack = (s: BattleState): number => s.atkEvery - (s.casts % s.atkEvery);

/** 拼了 DEFAULTS.hintAfter 次還沒拼出名字：回傳答案的組成（畫面讓那幾張卡發亮） */
export function hintParts(s: BattleState): Parts | undefined {
  if (s.finished || s.misses < DEFAULTS.hintAfter) return undefined;
  if (!s.boss && s.hp <= 0) return undefined;
  return splitKey(current(s).syllable);
}

export function castSyllable(s: BattleState, p: Parts): CastResult {
  if (s.finished) throw new Error('戰鬥已經結束');
  const key = keyOf(p);
  const def = s.dict[key];
  if (!def) return { kind: 'invalid', key, note: invalidNote(p) };
  const m = current(s);
  const isNew = !s.found.includes(key);
  if (isNew) s.found.push(key);
  s.casts++;
  if (key === m.syllable) {
    s.named.push(m.id);
    s.misses = 0;
    if (!s.boss) s.hp = 0;
    return { kind: 'name', key, word: def.word, monster: m };
  }
  s.misses++;
  const damage = (partsLength(key) === 3 ? 2 : 1) + (isNew ? 1 : 0);
  s.hp -= damage;
  if (s.boss) s.hp = Math.max(1, s.hp);
  else if (s.hp <= 0) {
    s.fled.push(m.id);
    return { kind: 'flee', key, word: def.word, damage, isNew, monster: m };
  }
  let attacked = false, refilled = false;
  if (s.casts % s.atkEvery === 0) {
    attacked = true;
    s.hearts--;
    if (s.hearts <= 0) { s.hearts = s.maxHearts; refilled = true; }
  }
  return { kind: 'hit', key, word: def.word, damage, isNew, attacked, refilled };
}

/** 這隻（這把鎖）處理完了，換下一隻。一般怪物重置血量與回合；頭目的血量與回合延續。 */
export function nextMonster(s: BattleState): void {
  s.idx++;
  s.misses = 0;
  if (s.idx >= s.monsters.length) { s.finished = true; return; }
  if (!s.boss) { s.hp = s.maxHp; s.casts = 0; }
}
```

- [ ] **Step 4: 跑測試與型別檢查**

Run: `npx vitest run tests/v2/battle.test.ts`
Expected: PASS（全部）。

Run: `npx tsc --noEmit`
Expected: 無錯誤。

- [ ] **Step 5: Commit（需使用者授權）**

```bash
git add src/v2/core/battle.ts tests/v2/battle.test.ts
git commit -m "二代：戰鬥引擎（自由拼、名字暴擊、逃走、頭目護盾）"
```

---

### Task 4: 手牌格子邏輯與第一區資料

**Files:**
- Create: `src/v2/core/slots.ts`, `src/v2/data/zone1.ts`
- Test: `tests/v2/slots.test.ts`, `tests/v2/zones.test.ts`

**Interfaces:**
- Consumes: `Parts`（Task 2）、`MonsterDef`（Task 3）、`SYLLABLES`
- Produces（`src/v2/data/zone1.ts`）：
  - `interface ZoneDef { id: string; name: string; intro: string; hand: { c: string[]; m: string[]; v: string[] }; locked?: { c?: string; m?: string; v?: string }; monsters: MonsterDef[]; boss?: boolean }`
  - `const FARM_ZONES: ZoneDef[]`（順序：`gate` 村口、`stable` 馬廄、`garden` 菜園、`laundry` 晾衣場、`house` 農舍）
- Produces（`src/v2/core/slots.ts`）：
  - `type SlotKey = 'c' | 'm' | 'v'`、`type Slots = { c: string | null; m: string | null; v: string | null }`
  - `initialSlots(z: ZoneDef): Slots`
  - `placeCard(s: Slots, k: SlotKey, sym: string, z: ZoneDef): Slots`（不可變；鎖住的格子或手牌沒有這張卡就原樣回傳）
  - `removeCard(s: Slots, k: SlotKey, z: ZoneDef): Slots`（鎖住的格子不動）
  - `clearUnlocked(s: Slots, z: ZoneDef): Slots`
  - `canCast(s: Slots): boolean`、`toParts(s: Slots): Parts | null`

- [ ] **Step 1: 寫第一區資料測試**

`tests/v2/zones.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { FARM_ZONES } from '../../src/v2/data/zone1';
import { SYLLABLES } from '../../src/v2/data/syllables';
import { splitKey } from '../../src/v2/core/syllable';

describe('農莊鎮第一區資料', () => {
  it('五個區，順序固定，id 不重複', () => {
    expect(FARM_ZONES.map((z) => z.id)).toEqual(['gate', 'stable', 'garden', 'laundry', 'house']);
  });
  it('只有農舍是頭目戰，且有 4 個名字鎖：爸媽帕髮', () => {
    expect(FARM_ZONES.filter((z) => z.boss).map((z) => z.id)).toEqual(['house']);
    const house = FARM_ZONES[4];
    expect(house.monsters.map((m) => m.syllable)).toEqual(['ㄅㄚ', 'ㄇㄚ', 'ㄆㄚ', 'ㄈㄚ']);
  });
  it('所有怪物 id 在全部區域中不重複', () => {
    const ids = FARM_ZONES.flatMap((z) => z.monsters.map((m) => m.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('每隻怪物的音節都在字典裡，且名字的聲母與韻母玩家拿得到（手牌或預先放好）', () => {
    for (const z of FARM_ZONES) {
      for (const m of z.monsters) {
        expect(m.syllable in SYLLABLES, `${z.id}/${m.id} ${m.syllable}`).toBe(true);
        const { c, v } = splitKey(m.syllable);
        const hasC = z.hand.c.includes(c) || z.locked?.c === c;
        const hasV = z.hand.v.includes(v) || z.locked?.v === v;
        expect(hasC, `${z.id}/${m.id} 缺聲母 ${c}`).toBe(true);
        expect(hasV, `${z.id}/${m.id} 缺韻母 ${v}`).toBe(true);
      }
    }
  });
  it('預先放好的格子，值也要是有效的符號、且該層不重複給手牌', () => {
    for (const z of FARM_ZONES) {
      for (const k of ['c', 'm', 'v'] as const) {
        if (z.locked?.[k]) expect(z.hand[k]).toEqual([]);
      }
    }
  });
  it('這一區的手牌至少能拼出一個不是怪物名字的有效音節（自由拼才有東西可發現）', () => {
    for (const z of FARM_ZONES) {
      const cs = z.locked?.c ? [z.locked.c] : z.hand.c;
      const vs = z.locked?.v ? [z.locked.v] : z.hand.v;
      const names = new Set(z.monsters.map((m) => m.syllable));
      const others = cs.flatMap((c) => vs.map((v) => c + v)).filter((k) => k in SYLLABLES && !names.has(k));
      expect(others.length, z.id).toBeGreaterThan(0);
    }
  });
  it('每區都有名稱與一句開場白', () => {
    for (const z of FARM_ZONES) { expect(z.name.length).toBeGreaterThan(0); expect(z.intro.length).toBeGreaterThan(0); }
  });
});
```

- [ ] **Step 2: 寫格子邏輯測試**

`tests/v2/slots.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { canCast, clearUnlocked, initialSlots, placeCard, removeCard, toParts } from '../../src/v2/core/slots';
import { FARM_ZONES } from '../../src/v2/data/zone1';

const gate = FARM_ZONES[0];     // 韻母 ㄚ 已放好
const garden = FARM_ZONES[2];   // 全部自己選

describe('initialSlots', () => {
  it('鎖住的格子預先放好，其餘是空的', () => {
    expect(initialSlots(gate)).toEqual({ c: null, m: null, v: 'ㄚ' });
    expect(initialSlots(garden)).toEqual({ c: null, m: null, v: null });
  });
});

describe('placeCard / removeCard', () => {
  it('放牌：回傳新物件，不改原本的', () => {
    const s0 = initialSlots(garden);
    const s1 = placeCard(s0, 'c', 'ㄅ', garden);
    expect(s1.c).toBe('ㄅ');
    expect(s0.c).toBeNull();
  });
  it('同一層再放一張會換掉', () => {
    let s = placeCard(initialSlots(garden), 'c', 'ㄅ', garden);
    s = placeCard(s, 'c', 'ㄇ', garden);
    expect(s.c).toBe('ㄇ');
  });
  it('鎖住的格子不能換，也不能拿掉', () => {
    const s0 = initialSlots(gate);
    expect(placeCard(s0, 'v', 'ㄛ', gate)).toEqual(s0);
    expect(removeCard(s0, 'v', gate)).toEqual(s0);
  });
  it('手牌裡沒有的卡放不進去', () => {
    const s0 = initialSlots(garden);
    expect(placeCard(s0, 'c', 'ㄈ', garden)).toEqual(s0);   // 菜園的聲母沒有 ㄈ
    expect(placeCard(s0, 'm', 'ㄧ', garden)).toEqual(s0);   // 本區沒有介音
  });
  it('拿掉：把那格清空', () => {
    let s = placeCard(initialSlots(garden), 'v', 'ㄚ', garden);
    s = removeCard(s, 'v', garden);
    expect(s.v).toBeNull();
  });
});

describe('clearUnlocked / canCast / toParts', () => {
  it('清掉玩家放的牌，保留鎖住的', () => {
    let s = placeCard(initialSlots(gate), 'c', 'ㄇ', gate);
    s = clearUnlocked(s, gate);
    expect(s).toEqual({ c: null, m: null, v: 'ㄚ' });
  });
  it('聲母與韻母都放了才能施法', () => {
    expect(canCast(initialSlots(gate))).toBe(false);
    expect(canCast(placeCard(initialSlots(gate), 'c', 'ㄇ', gate))).toBe(true);
  });
  it('toParts：沒有介音就不帶 m；不能施法回 null', () => {
    expect(toParts(initialSlots(gate))).toBeNull();
    expect(toParts(placeCard(initialSlots(gate), 'c', 'ㄇ', gate))).toEqual({ c: 'ㄇ', v: 'ㄚ' });
    expect(toParts({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' })).toEqual({ c: 'ㄍ', m: 'ㄨ', v: 'ㄚ' });
  });
});
```

- [ ] **Step 3: 跑測試確認失敗**

Run: `npx vitest run tests/v2/zones.test.ts tests/v2/slots.test.ts`
Expected: FAIL（找不到模組）。

- [ ] **Step 4: 寫第一區資料**

`src/v2/data/zone1.ts`：

```ts
// 第一區：農莊鎮。五個區由淺入深：村口（教學）→ 馬廄 → 菜園 → 晾衣場 → 農舍（頭目）。
// 手牌＝這一區玩家拿得到的卡；locked＝預先放好、不能換的格子（這時該層的 hand 要是空的）。
// 怪物的圖先用 emoji 暫代（外型之後在探索地圖那份計畫裡設計）。
import type { MonsterDef } from '../core/battle';

export interface ZoneDef {
  id: string;
  name: string;
  intro: string;
  hand: { c: string[]; m: string[]; v: string[] };
  locked?: { c?: string; m?: string; v?: string };
  monsters: MonsterDef[];
  boss?: boolean;
}

const mon = (id: string, name: string, pic: string, syllable: string): MonsterDef => ({ id, name, pic, syllable });

export const FARM_ZONES: ZoneDef[] = [
  {
    id: 'gate', name: '村口', intro: '迷霧蓋住了農莊鎮，連村口的馬都沒有名字了。韻母 ㄚ 已經放好，只要選對聲母！',
    hand: { c: ['ㄇ', 'ㄅ', 'ㄈ'], m: [], v: [] }, locked: { v: 'ㄚ' },
    monsters: [mon('horse1', '馬', '🐴', 'ㄇㄚ')],
  },
  {
    id: 'stable', name: '馬廄', intro: '馬廄裡灰灰的。這次聲母和韻母都要自己選。',
    hand: { c: ['ㄇ', 'ㄅ'], m: [], v: ['ㄚ', 'ㄛ'] },
    monsters: [mon('mom1', '媽', '👩', 'ㄇㄚ'), mon('horse2', '馬', '🐴', 'ㄇㄚ')],
  },
  {
    id: 'garden', name: '菜園', intro: '菜園的蘿蔔和小雞都失去了名字。多試幾個組合，看看會發現什麼音！',
    hand: { c: ['ㄇ', 'ㄅ', 'ㄆ'], m: [], v: ['ㄚ', 'ㄛ', 'ㄧ'] },
    monsters: [mon('dad1', '爸', '👨', 'ㄅㄚ'), mon('eight1', '八', '8️⃣', 'ㄅㄚ'), mon('pull1', '拔', '🥕', 'ㄅㄚ')],
  },
  {
    id: 'laundry', name: '晾衣場', intro: '晾衣繩上的東西都變灰了。四個聲母都要用上！',
    hand: { c: ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ'], m: [], v: ['ㄚ', 'ㄛ', 'ㄧ', 'ㄨ'] },
    monsters: [mon('scarf1', '帕', '🧣', 'ㄆㄚ'), mon('crawl1', '爬', '🐛', 'ㄆㄚ'), mon('hair1', '髮', '💇', 'ㄈㄚ')],
  },
  {
    id: 'house', name: '農舍', intro: '迷霧偷走了牆上的全家福！頭目身上鎖著四個名字，要一個一個拼回來。',
    hand: { c: ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ'], m: [], v: ['ㄚ', 'ㄛ', 'ㄧ', 'ㄨ'] }, boss: true,
    monsters: [mon('boss_dad', '爸', '🌫️', 'ㄅㄚ'), mon('boss_mom', '媽', '🌫️', 'ㄇㄚ'), mon('boss_scarf', '帕', '🌫️', 'ㄆㄚ'), mon('boss_hair', '髮', '🌫️', 'ㄈㄚ')],
  },
];
```

- [ ] **Step 5: 寫格子邏輯**

`src/v2/core/slots.ts`：

```ts
// 戰鬥畫面右邊答題區（三層格子）的狀態。純邏輯、不可變：每個函式回傳新物件。
import type { ZoneDef } from '../data/zone1';
import type { Parts } from './syllable';

export type SlotKey = 'c' | 'm' | 'v';
export type Slots = { c: string | null; m: string | null; v: string | null };

export const initialSlots = (z: ZoneDef): Slots => ({ c: z.locked?.c ?? null, m: z.locked?.m ?? null, v: z.locked?.v ?? null });

export function placeCard(s: Slots, k: SlotKey, sym: string, z: ZoneDef): Slots {
  if (z.locked?.[k] || !z.hand[k].includes(sym)) return s;
  return { ...s, [k]: sym };
}
export function removeCard(s: Slots, k: SlotKey, z: ZoneDef): Slots {
  if (z.locked?.[k]) return s;
  return { ...s, [k]: null };
}
export const clearUnlocked = (_s: Slots, z: ZoneDef): Slots => initialSlots(z);

export const canCast = (s: Slots): boolean => !!(s.c && s.v);
export function toParts(s: Slots): Parts | null {
  if (!s.c || !s.v) return null;
  return s.m ? { c: s.c, m: s.m, v: s.v } : { c: s.c, v: s.v };
}
```

- [ ] **Step 6: 跑測試與型別檢查**

Run: `npx vitest run tests/v2/zones.test.ts tests/v2/slots.test.ts`
Expected: PASS。若 zones 測試的「缺聲母／缺韻母」失敗，代表某區手牌漏了怪物名字需要的符號，改 `zone1.ts` 的手牌，不要改測試。

Run: `npx tsc --noEmit`
Expected: 無錯誤。

- [ ] **Step 7: Commit（需使用者授權）**

```bash
git add src/v2/core/slots.ts src/v2/data/zone1.ts tests/v2/slots.test.ts tests/v2/zones.test.ts
git commit -m "二代：手牌格子邏輯與農莊鎮五區資料"
```

---

### Task 5: 二代存檔、一代唯讀與進度

**Files:**
- Create: `src/v2/core/save.ts`, `src/v2/core/progress.ts`
- Test: `tests/v2/save.test.ts`, `tests/v2/progress.test.ts`

**Interfaces:**
- Consumes: `ZoneDef`、`FARM_ZONES`（Task 4）
- Produces（`src/v2/core/save.ts`）：
  - `const V1_KEY = 'zhuyin-adventure-save-v1'`、`const V2_KEY = 'zhuyin-adventure-save-v2'`
  - `type PartnerId = 'bobo' | 'momo' | 'popo'`、`const PARTNERS: PartnerId[]`
  - `interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }`
  - `interface SaveV2 { v: 2; partner: PartnerId | null; found: string[]; named: string[]; done: string[] }`
  - `newSaveV2(): SaveV2`、`defaultStorage(): StorageLike`
  - `peekV1Partner(st?: StorageLike): PartnerId | null`（只讀）
  - `loadV2(st?: StorageLike): SaveV2`、`saveV2(s: SaveV2, st?: StorageLike): void`
- Produces（`src/v2/core/progress.ts`）：
  - `interface BattleSummary { named: string[]; fled: string[]; found: string[] }`
  - `zoneUnlocked(zones: ZoneDef[], save: SaveV2, i: number): boolean`
  - `applyBattleResult(save: SaveV2, zoneId: string, r: BattleSummary): SaveV2`
  - `photoPieces(zones: ZoneDef[], save: SaveV2): { have: number; total: number }`

- [ ] **Step 1: 寫存檔測試**

`tests/v2/save.test.ts`：

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadV2, newSaveV2, PARTNERS, peekV1Partner, saveV2, V1_KEY, V2_KEY } from '../../src/v2/core/save';
import type { StorageLike } from '../../src/v2/core/save';
import { startNewGame } from '../../src/core/save';

class Mem implements StorageLike {
  store = new Map<string, string>();
  writes: string[] = [];
  getItem(k: string) { return this.store.get(k) ?? null; }
  setItem(k: string, v: string) { this.writes.push(k); this.store.set(k, v); }
}

describe('存檔 key 鎖定', () => {
  it('二代 key 固定', () => { expect(V2_KEY).toBe('zhuyin-adventure-save-v2'); });
  it('一代 key 固定：一代真的把存檔寫在這個 key', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } });
    startNewGame();
    expect(V1_KEY).toBe('zhuyin-adventure-save-v1');
    expect(store.has(V1_KEY)).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('peekV1Partner（只讀一代存檔）', () => {
  let m: Mem;
  beforeEach(() => { m = new Mem(); });
  const v1 = (party: { species: string }[], active = 0) => JSON.stringify({ v: 1, party, active });

  it('沒有一代存檔：null', () => { expect(peekV1Partner(m)).toBeNull(); });
  it('取目前出戰那隻夥伴', () => {
    m.store.set(V1_KEY, v1([{ species: 'bobo' }, { species: 'popo' }], 1));
    expect(peekV1Partner(m)).toBe('popo');
  });
  it('active 沒填或超出範圍：退而取第一隻', () => {
    m.store.set(V1_KEY, JSON.stringify({ v: 1, party: [{ species: 'momo' }] }));
    expect(peekV1Partner(m)).toBe('momo');
    m.store.set(V1_KEY, v1([{ species: 'momo' }], 5));
    expect(peekV1Partner(m)).toBe('momo');
  });
  it('壞掉、不是 JSON、沒有隊伍、夥伴不認得：一律 null', () => {
    for (const raw of ['not json', '{}', JSON.stringify({ party: [] }), JSON.stringify({ party: [{ species: 'dragon' }] }), 'null']) {
      m.store.set(V1_KEY, raw);
      expect(peekV1Partner(m)).toBeNull();
    }
  });
  it('只讀：不會寫任何東西', () => {
    m.store.set(V1_KEY, v1([{ species: 'bobo' }]));
    peekV1Partner(m);
    expect(m.writes).toEqual([]);
  });
});

describe('二代存檔 loadV2 / saveV2', () => {
  it('沒有存檔：全新', () => {
    expect(loadV2(new Mem())).toEqual(newSaveV2());
    expect(newSaveV2()).toEqual({ v: 2, partner: null, found: [], named: [], done: [] });
  });
  it('存了再讀得回來', () => {
    const m = new Mem();
    const s = { ...newSaveV2(), partner: 'momo' as const, found: ['ㄇㄚ'], named: ['horse1'], done: ['gate'] };
    saveV2(s, m);
    expect(loadV2(m)).toEqual(s);
  });
  it('只寫二代 key，一代存檔原封不動', () => {
    const m = new Mem();
    const raw = JSON.stringify({ v: 1, party: [{ species: 'bobo' }] });
    m.store.set(V1_KEY, raw);
    saveV2({ ...newSaveV2(), partner: 'bobo' }, m);
    loadV2(m);
    expect(m.writes).toEqual([V2_KEY]);
    expect(m.store.get(V1_KEY)).toBe(raw);
  });
  it('壞掉的存檔、欄位型別不對：退回全新，部分欄位不合就補預設', () => {
    const m = new Mem();
    m.store.set(V2_KEY, 'oops');
    expect(loadV2(m)).toEqual(newSaveV2());
    m.store.set(V2_KEY, JSON.stringify({ v: 2, partner: 'dragon', found: 'x', named: ['a', 3], done: null }));
    expect(loadV2(m)).toEqual({ v: 2, partner: null, found: [], named: ['a'], done: [] });
    m.store.set(V2_KEY, JSON.stringify({ v: 1, partner: 'bobo' }));
    expect(loadV2(m)).toEqual(newSaveV2());
  });
  it('PARTNERS 就是一代的三隻初始夥伴', () => { expect(PARTNERS).toEqual(['bobo', 'momo', 'popo']); });
});
```

- [ ] **Step 2: 寫進度測試**

`tests/v2/progress.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { applyBattleResult, photoPieces, zoneUnlocked } from '../../src/v2/core/progress';
import { newSaveV2 } from '../../src/v2/core/save';
import { FARM_ZONES } from '../../src/v2/data/zone1';

describe('zoneUnlocked', () => {
  it('第一區一開始就開；之後的區要前一區完成', () => {
    const s = newSaveV2();
    expect(zoneUnlocked(FARM_ZONES, s, 0)).toBe(true);
    expect(zoneUnlocked(FARM_ZONES, s, 1)).toBe(false);
    expect(zoneUnlocked(FARM_ZONES, { ...s, done: ['gate'] }, 1)).toBe(true);
    expect(zoneUnlocked(FARM_ZONES, { ...s, done: ['gate'] }, 2)).toBe(false);
  });
});

describe('applyBattleResult', () => {
  it('合併發現與找回的名字（去重），標記該區完成，不改原本的存檔', () => {
    const s0 = { ...newSaveV2(), found: ['ㄇㄚ'], named: ['horse1'] };
    const s1 = applyBattleResult(s0, 'stable', { named: ['mom1'], fled: ['horse2'], found: ['ㄇㄚ', 'ㄅㄚ'] });
    expect(s1.found).toEqual(['ㄇㄚ', 'ㄅㄚ']);
    expect(s1.named).toEqual(['horse1', 'mom1']);
    expect(s1.done).toEqual(['stable']);
    expect(s0.done).toEqual([]);
  });
  it('逃走的不算找回；重打同一區不會重複標記完成', () => {
    let s = applyBattleResult(newSaveV2(), 'gate', { named: [], fled: ['horse1'], found: [] });
    expect(s.named).toEqual([]);
    s = applyBattleResult(s, 'gate', { named: ['horse1'], fled: [], found: ['ㄇㄚ'] });
    expect(s.done).toEqual(['gate']);
    expect(s.named).toEqual(['horse1']);
  });
});

describe('photoPieces（全家福）', () => {
  it('以頭目區的名字鎖找回幾個計算', () => {
    expect(photoPieces(FARM_ZONES, newSaveV2())).toEqual({ have: 0, total: 4 });
    const s = { ...newSaveV2(), named: ['boss_dad', 'boss_hair', 'horse1'] };
    expect(photoPieces(FARM_ZONES, s)).toEqual({ have: 2, total: 4 });
  });
});
```

- [ ] **Step 3: 跑測試確認失敗**

Run: `npx vitest run tests/v2/save.test.ts tests/v2/progress.test.ts`
Expected: FAIL（找不到模組）。

- [ ] **Step 4: 寫存檔模組**

`src/v2/core/save.ts`：

```ts
// 二代存檔。二代只「讀」一代存檔（拿夥伴），絕不寫一代的 key。
export const V1_KEY = 'zhuyin-adventure-save-v1';
export const V2_KEY = 'zhuyin-adventure-save-v2';

export type PartnerId = 'bobo' | 'momo' | 'popo';
export const PARTNERS: PartnerId[] = ['bobo', 'momo', 'popo'];
const isPartner = (x: unknown): x is PartnerId => typeof x === 'string' && (PARTNERS as string[]).includes(x);

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }
export function defaultStorage(): StorageLike {
  return {
    getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 私密模式等：忽略 */ } },
  };
}

export interface SaveV2 {
  v: 2;
  partner: PartnerId | null;
  /** 發現過的音節 */
  found: string[];
  /** 找回名字的怪物 id */
  named: string[];
  /** 打完（所有怪物都處理完）的區域 id */
  done: string[];
}
export const newSaveV2 = (): SaveV2 => ({ v: 2, partner: null, found: [], named: [], done: [] });

/** 只看一眼一代存檔，回傳孩子帶的夥伴（party[active].species）；沒有、壞掉、不認得一律 null。 */
export function peekV1Partner(st: StorageLike = defaultStorage()): PartnerId | null {
  const raw = st.getItem(V1_KEY);
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as { party?: { species?: unknown }[]; active?: number } | null;
    const party = d?.party;
    if (!Array.isArray(party) || !party.length) return null;
    const sp = (party[d?.active ?? 0] ?? party[0])?.species;
    return isPartner(sp) ? sp : null;
  } catch { return null; }
}

const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);

export function loadV2(st: StorageLike = defaultStorage()): SaveV2 {
  const raw = st.getItem(V2_KEY);
  if (!raw) return newSaveV2();
  try {
    const d = JSON.parse(raw) as Partial<Record<keyof SaveV2, unknown>> | null;
    if (!d || d.v !== 2) return newSaveV2();
    return { v: 2, partner: isPartner(d.partner) ? d.partner : null, found: strings(d.found), named: strings(d.named), done: strings(d.done) };
  } catch { return newSaveV2(); }
}
export const saveV2 = (s: SaveV2, st: StorageLike = defaultStorage()): void => st.setItem(V2_KEY, JSON.stringify(s));
```

- [ ] **Step 5: 寫進度模組**

`src/v2/core/progress.ts`：

```ts
// 區域解鎖、戰鬥結果套用、全家福進度。純邏輯。
import type { ZoneDef } from '../data/zone1';
import type { SaveV2 } from './save';

export interface BattleSummary { named: string[]; fled: string[]; found: string[] }

const uniq = (a: string[]) => [...new Set(a)];

export const zoneUnlocked = (zones: ZoneDef[], save: SaveV2, i: number): boolean => i === 0 || save.done.includes(zones[i - 1].id);

/** 一場戰鬥打完（所有怪物都處理完）：合併發現與找回的名字，並標記這區完成。逃走的不算找回。 */
export function applyBattleResult(save: SaveV2, zoneId: string, r: BattleSummary): SaveV2 {
  return {
    ...save,
    found: uniq([...save.found, ...r.found]),
    named: uniq([...save.named, ...r.named]),
    done: uniq([...save.done, zoneId]),
  };
}

/** 全家福：頭目那一區的名字鎖找回幾個 */
export function photoPieces(zones: ZoneDef[], save: SaveV2): { have: number; total: number } {
  const ids = zones.filter((z) => z.boss).flatMap((z) => z.monsters.map((m) => m.id));
  return { have: ids.filter((id) => save.named.includes(id)).length, total: ids.length };
}
```

- [ ] **Step 6: 跑測試與型別檢查**

Run: `npx vitest run tests/v2/save.test.ts tests/v2/progress.test.ts`
Expected: PASS。

Run: `npx tsc --noEmit`
Expected: 無錯誤。

- [ ] **Step 7: Commit（需使用者授權）**

```bash
git add src/v2/core/save.ts src/v2/core/progress.ts tests/v2/save.test.ts tests/v2/progress.test.ts
git commit -m "二代：存檔（一代唯讀）與區域進度"
```

---

### Task 6: 整音節錄音：播放與產生腳本

**Files:**
- Create: `src/v2/data/syllableAudio.ts`, `src/v2/core/voice.ts`, `tools/gen-syllable-voice.ts`
- Modify: `package.json`（scripts 加 `gen:syllables`）
- Test: `tests/v2/voice.test.ts`

**Interfaces:**
- Consumes: `SYLLABLES`（Task 2）；一代的 `ZHUYIN_AUDIO`（`src/data/audioMap.ts`，只讀）
- Produces（`src/v2/data/syllableAudio.ts`）：`export const VERIFIED_SYLLABLES: string[]`（預設空陣列）
- Produces（`src/v2/core/voice.ts`）：
  - `syllableFile(key: string, slow?: boolean): string | undefined`（例 `'audio/syllables/ma.mp3'`、慢速 `'audio/syllables/ma_slow.mp3'`）
  - `hasSyllableAudio(key: string): boolean`
  - `stitchEnabled(): boolean`（網址有 `?stitch=1`，僅開發用）
  - `assetUrl(path: string): string`
  - `playSymbol(sym: string): Promise<void>`（一代的單一符號音，卡牌點擊用）
  - `playSyllable(key: string, slow?: boolean): Promise<boolean>`（有播出聲音回傳 true）

- [ ] **Step 1: 寫失敗的測試**

`tests/v2/voice.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { hasSyllableAudio, stitchEnabled, syllableFile } from '../../src/v2/core/voice';
import { VERIFIED_SYLLABLES } from '../../src/v2/data/syllableAudio';
import { SYLLABLES } from '../../src/v2/data/syllables';

describe('syllableFile', () => {
  it('一般與慢速的檔名', () => {
    expect(syllableFile('ㄇㄚ')).toBe('audio/syllables/ma.mp3');
    expect(syllableFile('ㄇㄚ', true)).toBe('audio/syllables/ma_slow.mp3');
  });
  it('不在字典裡：undefined', () => { expect(syllableFile('ㄈㄧ')).toBeUndefined(); });
});

describe('hasSyllableAudio（只有驗證過的才算有錄音）', () => {
  it('預設沒有任何已驗證的錄音', () => {
    expect(VERIFIED_SYLLABLES).toEqual([]);
    expect(hasSyllableAudio('ㄇㄚ')).toBe(false);
  });
  it('已驗證清單裡的音節，一定要在字典裡', () => {
    for (const k of VERIFIED_SYLLABLES) expect(k in SYLLABLES).toBe(true);
  });
});

describe('stitchEnabled', () => {
  it('沒有網址（Node 環境）時是 false', () => { expect(stitchEnabled()).toBe(false); });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/v2/voice.test.ts`
Expected: FAIL。

- [ ] **Step 3: 寫資料與播放模組**

`src/v2/data/syllableAudio.ts`：

```ts
// 已經由使用者「逐個聽過、確認就是這個音」的整音節錄音。
// 檔案放在 public/audio/syllables/<file>.mp3 與 <file>_slow.mp3（用 npm run gen:syllables 產生）。
// 沒列在這裡的音節，戰鬥時降級為看符號（不會拿沒驗證的聲音當標準音）。
export const VERIFIED_SYLLABLES: string[] = [];
```

`src/v2/core/voice.ts`：

```ts
// 二代音節播放。整音節錄音只認 VERIFIED_SYLLABLES；沒有時回傳 false，讓畫面降級成看符號。
import { ZHUYIN_AUDIO } from '../../data/audioMap';
import { SYLLABLES } from '../data/syllables';
import { VERIFIED_SYLLABLES } from '../data/syllableAudio';

export function syllableFile(key: string, slow = false): string | undefined {
  const d = SYLLABLES[key];
  return d ? `audio/syllables/${d.file}${slow ? '_slow' : ''}.mp3` : undefined;
}
export const hasSyllableAudio = (key: string): boolean => VERIFIED_SYLLABLES.includes(key);
/** 開發用：網址加 ?stitch=1 時，沒有整音節錄音就把單音檔接起來播（聽起來不像真的音節，不是正式功能） */
export const stitchEnabled = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('stitch') === '1';
/** 二代頁面在 /v2/ 底下，音檔在站台根目錄的 audio/ */
export const assetUrl = (path: string): string => new URL('../' + path, document.baseURI).href;

let ctx: AudioContext | null = null;
const bufs = new Map<string, AudioBuffer | null>();
function ac(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
async function loadUrl(path: string): Promise<AudioBuffer | null> {
  if (bufs.has(path)) return bufs.get(path) ?? null;
  try {
    const r = await fetch(assetUrl(path));
    const b = await ac().decodeAudioData(await r.arrayBuffer());
    bufs.set(path, b);
    return b;
  } catch { bufs.set(path, null); return null; }
}
function start(b: AudioBuffer, delay: number) {
  const c = ac();
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(c.currentTime + delay);
}

/** 點卡牌時的單一符號音（一代已驗證的音檔） */
export async function playSymbol(sym: string): Promise<void> {
  const p = ZHUYIN_AUDIO[sym];
  if (!p) return;
  const b = await loadUrl(p);
  if (b) start(b, 0);
}

/** 播整個音節；真的播出聲音才回傳 true。 */
export async function playSyllable(key: string, slow = false): Promise<boolean> {
  if (hasSyllableAudio(key)) {
    const f = syllableFile(key, slow);
    const b = f ? await loadUrl(f) : null;
    if (b) { start(b, 0); return true; }
    return false;
  }
  if (stitchEnabled()) {
    const bs = await Promise.all([...key].map((s) => (ZHUYIN_AUDIO[s] ? loadUrl(ZHUYIN_AUDIO[s]) : Promise.resolve(null))));
    bs.forEach((b, i) => { if (b) start(b, i * 0.22); });
    return bs.some(Boolean);
  }
  return false;
}
```

- [ ] **Step 4: 寫產生腳本**

`tools/gen-syllable-voice.ts`：

```ts
// 以 Azure AI Speech 預先產生二代的「整個音節」錄音（一般與慢速各一個 mp3）。
//   npm run gen:syllables -- --dry          只列出要產生的音節與預估字元數，不呼叫 Azure
//   npm run gen:syllables                   產生缺少的音節
//   npm run gen:syllables -- --only ㄇㄚ    只產生指定音節（試聽用）
//   npm run gen:syllables -- --force        已存在也重新產生
// 環境變數：AZURE_SPEECH_KEY、AZURE_SPEECH_REGION（必填）；AZURE_SPEECH_VOICE（預設 zh-TW-HsiaoChenNeural）、
// AZURE_SPEECH_RATE（一般速度，預設 -10%）、AZURE_SPEECH_SLOW_RATE（慢速，預設 -40%）。金鑰只放環境變數，不要寫進檔案或 commit。
// 產生後請逐個聽過，確認「就是這個音」，再把音節加進 src/v2/data/syllableAudio.ts 的 VERIFIED_SYLLABLES。
// 注意：念的是例字（如「媽」），所以聲音帶有那個字的聲調；本版不教聲調。
import fs from 'node:fs';
import path from 'node:path';
import { SYLLABLES } from '../src/v2/data/syllables';

const args = process.argv.slice(2);
const has = (f: string) => args.includes(f);
const only = has('--only') ? args[args.indexOf('--only') + 1] : '';
const VOICE = process.env.AZURE_SPEECH_VOICE ?? 'zh-TW-HsiaoChenNeural';
const RATE = process.env.AZURE_SPEECH_RATE ?? '-10%';
const SLOW = process.env.AZURE_SPEECH_SLOW_RATE ?? '-40%';
const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION;
const OUT = path.resolve('public/audio/syllables');
const FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ssml = (text: string, rate: string) =>
  `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-TW"><voice name="${VOICE}"><prosody rate="${rate}">${esc(text)}</prosody></voice></speak>`;

async function synth(text: string, rate: string): Promise<Buffer> {
  const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': KEY!,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': FORMAT,
      'User-Agent': 'zhuyin-adventure-syllable-gen',
    },
    body: ssml(text, rate),
  });
  if (!res.ok) throw new Error(`Azure ${res.status} ${res.statusText}: ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

const entries = Object.entries(SYLLABLES).filter(([k]) => !only || k === only);
if (only && !entries.length) { console.error(`字典裡沒有音節 ${only}`); process.exit(1); }
const jobs = entries.flatMap(([k, d]) => [
  { key: k, text: d.word, rate: RATE, file: path.join(OUT, `${d.file}.mp3`) },
  { key: k, text: d.word, rate: SLOW, file: path.join(OUT, `${d.file}_slow.mp3`) },
]);
const todo = jobs.filter((j) => has('--force') || !fs.existsSync(j.file));
// Azure 中文每字以 2 個字元計費；這裡只是粗估
const chars = todo.reduce((a, j) => a + j.text.length * 2, 0);
console.log(`音節 ${entries.length} 個，要產生 ${todo.length} 個檔案，預估計費字元約 ${chars}。`);
for (const j of todo) console.log(`  ${j.key}　${j.text}　${path.basename(j.file)}`);
if (has('--dry') || !todo.length) process.exit(0);
if (!KEY || !REGION) { console.error('請設定環境變數 AZURE_SPEECH_KEY 與 AZURE_SPEECH_REGION'); process.exit(1); }

fs.mkdirSync(OUT, { recursive: true });
for (const j of todo) {
  fs.writeFileSync(j.file, await synth(j.text, j.rate));
  console.log(`已產生 ${path.basename(j.file)}`);
}
console.log('完成。請逐個聽過，確認沒問題再加進 src/v2/data/syllableAudio.ts 的 VERIFIED_SYLLABLES。');
```

`package.json` 的 `scripts` 加一行（放在 `gen:voice` 後面）：

```json
    "gen:syllables": "vite-node tools/gen-syllable-voice.ts"
```
（注意前一行 `gen:voice` 結尾補逗號。）

- [ ] **Step 5: 跑測試、型別檢查、試跑 dry**

Run: `npx vitest run tests/v2/voice.test.ts`
Expected: PASS。

Run: `npx tsc --noEmit`
Expected: 無錯誤。

Run: `npm run gen:syllables -- --dry`
Expected: 列出 15 個音節、30 個檔案、預估字元約 60，不呼叫網路。

- [ ] **Step 6: 使用者手動步驟（請在使用者那邊進行，Claude 不碰金鑰）**

這一步不阻擋後續任務：沒有錄音時戰鬥會降級成看符號，開發時可用 `?stitch=1`。使用者要產生錄音時：
1. 用自己的環境變數設定 `AZURE_SPEECH_KEY`、`AZURE_SPEECH_REGION`。
2. `npm run gen:syllables -- --only ㄇㄚ` 先試一個，聽 `public/audio/syllables/ma.mp3` 與 `ma_slow.mp3`。
3. 滿意再跑 `npm run gen:syllables` 產生全部，逐個聽過。
4. 把確認過的音節加進 `VERIFIED_SYLLABLES`（例：`['ㄇㄚ', 'ㄅㄚ']`）。

- [ ] **Step 7: Commit（需使用者授權）**

```bash
git add src/v2/data/syllableAudio.ts src/v2/core/voice.ts tools/gen-syllable-voice.ts package.json tests/v2/voice.test.ts
git commit -m "二代：整音節錄音播放（含降級）與 Azure 產生腳本"
```

---

### Task 7: 戰鬥 DOM 畫面

**Files:**
- Create: `src/v2/ui/partner.ts`, `src/v2/ui/battleUi.ts`, `src/v2/style.css`

**Interfaces:**
- Consumes: `createBattle`、`castSyllable`、`current`、`nextMonster`、`untilAttack`、`hintParts`、`BattleState`、`CastResult`（Task 3）；`initialSlots`、`placeCard`、`removeCard`、`clearUnlocked`、`canCast`、`toParts`、`Slots`、`SlotKey`（Task 4）；`ZoneDef`（Task 4）；`PartnerId`（Task 5）；`playSymbol`、`playSyllable`、`hasSyllableAudio`、`stitchEnabled`（Task 6）；一代的 `monsterRows`（`src/gfx/monsterArt.ts`，只讀）
- Produces（`src/v2/ui/partner.ts`）：`drawPartner(canvas: HTMLCanvasElement, id: PartnerId): void`
- Produces（`src/v2/ui/battleUi.ts`）：
  - `interface BattleResult { named: string[]; fled: string[]; found: string[] }`
  - `interface BattleUiOpts { zone: ZoneDef; partner: PartnerId | null; found: string[]; onEnd: (r: BattleResult) => void }`
  - `mountBattle(root: HTMLElement, opts: BattleUiOpts): () => void`（回傳取消函式，停掉所有計時器並清空 root）

這個 Task 是畫面，沒有單元測試；驗證靠 Task 8 的瀏覽器煙霧測試與使用者實際玩。

- [ ] **Step 1: 夥伴像素圖**

`src/v2/ui/partner.ts`：

```ts
// 把一代的初始夥伴像素圖（32×32）畫到 canvas。只讀一代的圖資，不改它。
import { monsterRows } from '../../gfx/monsterArt';
import type { PartnerId } from '../core/save';

export function drawPartner(canvas: HTMLCanvasElement, id: PartnerId): void {
  const { rows, pal } = monsterRows(`mon_${id}`);
  const g = canvas.getContext('2d');
  if (!g) return;
  canvas.width = 32; canvas.height = 32;
  g.clearRect(0, 0, 32, 32);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.' && pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); }
  }));
}
```

- [ ] **Step 2: 樣式**

`src/v2/style.css`（由 `proto/mix.html` 的樣式改來，類別加 `v2-` 前綴）：

```css
:root { --bg:#2b2147; --panel:#3a2d63; --ink:#fff6dc; --accent:#ffcf5c; --blue:#166082; --green:#4fa832; --orange:#e87430; --ok:#7dffb0; }
* { box-sizing: border-box; }
html, body { margin:0; background:var(--bg); color:var(--ink); font-family: system-ui, "Noto Sans TC", "Microsoft JhengHei", sans-serif; -webkit-user-select:none; user-select:none; }
body { padding: 10px 14px 40px; max-width: 760px; margin: 0 auto; touch-action: manipulation; }
h1 { font-size: 20px; margin: 6px 0; }
.v2-sub { font-size: 14px; opacity:.8; line-height:1.6; margin-bottom: 10px; }
.v2-btn { background:var(--panel); color:var(--ink); border:2px solid rgba(255,255,255,.3); border-radius:12px; padding:10px 14px; cursor:pointer; font-size:16px; margin:4px 6px 4px 0; }
.v2-btn.primary { background:var(--accent); color:#2b1b00; border-color:transparent; font-weight:800; }
.v2-btn:disabled { opacity:.4; cursor:default; }
.v2-zone { display:block; width:100%; text-align:left; }
.v2-photo { margin:10px 0; font-size:18px; }

.v2-top { display:flex; justify-content:space-between; align-items:center; font-size:15px; margin:6px 0; gap:8px; flex-wrap:wrap; }
.v2-arena { position:relative; height:170px; border-radius:18px; border:3px solid rgba(255,255,255,.15); overflow:hidden; background:linear-gradient(#7fd0ff 0%, #bfe9ff 58%, #7ed06a 58%, #4fa94a 100%); filter:grayscale(1) brightness(.55); transition: filter 1s ease; }
.v2-player { position:absolute; left:14px; bottom:14px; font-size:50px; display:flex; align-items:flex-end; gap:2px; transition: transform .2s; }
.v2-player canvas { width:64px; height:64px; image-rendering:pixelated; }
.v2-monster { position:absolute; right:60px; bottom:14px; text-align:center; transition: transform .25s, opacity .6s; }
.v2-pic { font-size:70px; line-height:1; filter: grayscale(1) brightness(.2) contrast(1.4); transition: filter .5s; }
.v2-monster.named .v2-pic { filter:none; }
.v2-monster.gone { opacity:.15; transform: translateY(14px); }
.v2-say { position:absolute; top:-40px; left:50%; transform:translateX(-50%); white-space:nowrap; font-size:14px; background:#fff6dc; color:#2b1b00; border-radius:12px; padding:3px 10px; }
.v2-hpbar { width:80px; height:8px; margin:4px auto 0; background:rgba(0,0,0,.45); border-radius:6px; overflow:hidden; }
.v2-hpbar i { display:block; height:100%; background:#ff6b6b; transition: width .3s; }
.v2-monster.hit { transform: translateX(14px) rotate(8deg); }
.v2-monster.atk { transform: translateX(-90px); }
.v2-snd { position:absolute; right:8px; top:8px; border:none; background:rgba(0,0,0,.5); color:#fff; border-radius:12px; padding:7px 12px; font-size:15px; cursor:pointer; }
.v2-atkin { position:absolute; left:10px; top:8px; background:rgba(0,0,0,.5); border-radius:12px; padding:5px 10px; font-size:13px; }
.v2-proj { position:absolute; bottom:60px; font-size:34px; transition: left .35s linear; pointer-events:none; }

.v2-main { display:flex; gap:12px; margin-top:12px; align-items:stretch; }
.v2-cards { flex:1; min-width:0; display:flex; flex-direction:column; border:2px solid rgba(255,255,255,.25); border-radius:12px; overflow:hidden; }
.v2-band { flex:1; min-height:80px; padding:6px 10px; display:flex; flex-direction:column; gap:4px; }
.v2-band.b { background:var(--blue); } .v2-band.g { background:var(--green); } .v2-band.o { background:var(--orange); }
.v2-lab { font-size:12px; opacity:.85; }
.v2-row { display:flex; gap:8px; flex-wrap:wrap; align-items:center; min-height:52px; }
.v2-band.off { opacity:.35; filter:grayscale(.6); }
.v2-off-note { font-size:13px; opacity:.9; }
.v2-cd { width:50px; height:50px; border-radius:12px; border:3px solid rgba(0,0,0,.3); background:#fff6dc; color:#2b1b00; font-size:28px; font-weight:800; cursor:pointer; }
.v2-cd:active { transform:scale(.95); }
.v2-cd.hint { animation: v2pulse .7s infinite alternate; box-shadow:0 0 0 5px var(--ok); }
@keyframes v2pulse { to { transform: scale(1.12); } }

.v2-ansWrap { width:112px; display:flex; flex-direction:column; gap:8px; }
.v2-ans { flex:1; display:flex; flex-direction:column; border:2px solid rgba(255,255,255,.25); border-radius:12px; overflow:hidden; }
.v2-slot { flex:1; min-height:80px; display:flex; align-items:center; justify-content:center; font-size:40px; font-weight:800; color:#fff; cursor:pointer; position:relative; }
.v2-slot.b { background:var(--blue); } .v2-slot.g { background:var(--green); } .v2-slot.o { background:var(--orange); }
.v2-slot.locked { box-shadow: inset 0 0 0 3px rgba(255,255,255,.55); cursor:default; }
.v2-slot.na { opacity:.3; cursor:default; }
.v2-hintlab { position:absolute; font-size:12px; opacity:.55; font-weight:400; }
.v2-ans.shake { animation: v2shake .3s; }
@keyframes v2shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
.v2-cast { border:none; border-radius:12px; padding:12px 0; font-size:18px; font-weight:800; background:var(--accent); color:#2b1b00; cursor:pointer; }
.v2-cast:disabled { opacity:.35; cursor:default; }
.v2-msg { min-height:56px; font-size:16px; line-height:1.5; margin-top:10px; white-space:pre-line; }
.v2-dex { margin-top:6px; font-size:14px; line-height:1.9; }
.v2-dex span { display:inline-block; background:var(--panel); border-radius:10px; padding:1px 8px; margin:0 4px 4px 0; }
```

- [ ] **Step 3: 戰鬥畫面**

`src/v2/ui/battleUi.ts`：

```ts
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
```

- [ ] **Step 4: 型別檢查**

Run: `npx tsc --noEmit`
Expected: 無錯誤。常見問題：`$('rowc')` 這種字串是靠 `'row' + k`（k 為小寫 `c`/`m`/`v`）組出來的，模板裡的 `data-r` 值要是 `rowc`、`rowm`、`rowv`、`sc`、`sm`、`sv`，已對應。

- [ ] **Step 5: Commit（需使用者授權）**

```bash
git add src/v2/ui/partner.ts src/v2/ui/battleUi.ts src/v2/style.css
git commit -m "二代：戰鬥 DOM 畫面與樣式"
```

---

### Task 8: 啟動流程、區域選單與煙霧測試

**Files:**
- Modify: `src/v2/main.ts`（取代 Task 1 的樁）

**Interfaces:**
- Consumes: `FARM_ZONES`（Task 4）；`defaultStorage`、`loadV2`、`saveV2`、`peekV1Partner`、`PARTNERS`、`SaveV2`（Task 5）；`applyBattleResult`、`photoPieces`、`zoneUnlocked`（Task 5）；`mountBattle`（Task 7）；`drawPartner`（Task 7）；一代的 `SPECIES`（`src/data/monsters.ts`，只讀，取夥伴名字與個性）

流程：
1. 啟動 → 讀二代存檔。
2. 沒有夥伴：若讀得到一代夥伴，自動帶入並說「好久不見」；否則三選一。選定後存檔。
3. 區域選單：列五區（鎖／完成狀態）、全家福進度；點區進戰鬥。
4. 網址加 `?zone=<區 id>` 可直接進那一區（開發用，不檢查解鎖）。

- [ ] **Step 1: 寫 main.ts**

`src/v2/main.ts`：

```ts
import './style.css';
import { SPECIES } from '../data/monsters';
import { applyBattleResult, photoPieces, zoneUnlocked } from './core/progress';
import { defaultStorage, loadV2, PARTNERS, peekV1Partner, saveV2 } from './core/save';
import type { PartnerId, SaveV2 } from './core/save';
import { FARM_ZONES } from './data/zone1';
import type { ZoneDef } from './data/zone1';
import { mountBattle } from './ui/battleUi';
import { drawPartner } from './ui/partner';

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
if (!save.partner) showPartner();
else if (devZone) startZone(devZone);
else showMenu();
```

- [ ] **Step 2: 型別檢查與建置**

Run: `npx tsc --noEmit`
Expected: 無錯誤。

Run: `npm run build`
Expected: 成功；`dist/v2/index.html` 存在。

- [ ] **Step 3: 煙霧測試（拋棄式腳本，不 commit）**

先在背景啟動開發伺服器：`npx vite --port 5199`（等它印出 Local 網址）。

在專案根目錄建立 `tmp_smoke_v2.mjs`（用完就刪，已被 `.gitignore` 之外，記得刪）：

```js
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 420, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const log = (...a) => console.log(...a);
const text = (sel) => p.locator(sel).first().innerText();

// 1) 沒有任何存檔 → 選夥伴
await p.goto('http://localhost:5199/v2/index.html');
await p.evaluate(() => localStorage.clear());
await p.reload();
log('選夥伴畫面按鈕數', await p.locator('button').count());
await p.getByText('選 摸摸').click();

// 2) 區域選單：只有第一區開
log('選單', (await p.locator('.v2-zone').allInnerTexts()).join(' | '));
log('第二區 disabled', await p.locator('.v2-zone').nth(1).isDisabled());

// 3) 進村口，用 ㄅㄚ（有效但不是名字）打一下，再拼 ㄇㄚ 暴擊
await p.locator('.v2-zone').first().click();
await p.waitForSelector('.v2-cd');
const pick = (k, s) => p.click(`.v2-cd[data-k="${k}"][data-s="${s}"]`);
await pick('c', 'ㄈ'); await p.click('.v2-cast'); await p.waitForTimeout(600);
log('一般攻擊訊息', (await text('.v2-msg')).split('\n')[0]);
await pick('c', 'ㄇ'); await p.click('.v2-cast'); await p.waitForTimeout(600);
log('暴擊訊息', await text('.v2-msg'));
await p.waitForTimeout(2200);

// 4) 存檔：二代 key 有寫、一代 key 沒有被寫
const keys = await p.evaluate(() => ({ v1: localStorage.getItem('zhuyin-adventure-save-v1'), v2: JSON.parse(localStorage.getItem('zhuyin-adventure-save-v2')) }));
log('v1 存檔', keys.v1, 'v2 存檔', JSON.stringify(keys.v2));

// 5) 回選單 → 第二區解鎖
await p.getByText('← 回農莊鎮').click();
log('第二區 disabled', await p.locator('.v2-zone').nth(1).isDisabled());

// 6) 重新整理後夥伴與進度還在
await p.reload();
log('重新整理後直接是選單', (await p.locator('.v2-zone').allInnerTexts()).join(' | '));

// 7) 有一代存檔時自動帶入夥伴
await p.evaluate(() => { localStorage.removeItem('zhuyin-adventure-save-v2'); localStorage.setItem('zhuyin-adventure-save-v1', JSON.stringify({ v: 1, party: [{ species: 'popo' }], active: 0 })); });
await p.reload();
log('一代存檔→問候', await text('.v2-sub'));
log('一代存檔沒被改', await p.evaluate(() => localStorage.getItem('zhuyin-adventure-save-v1')));

// 8) 頭目區直接進
await p.getByText('一起出發').click();
await p.goto('http://localhost:5199/v2/index.html?zone=house');
await p.waitForSelector('.v2-cd');
log('頭目進度', await text('.v2-top'));
log('錯誤', errs);
await b.close();
```

Run: `node tmp_smoke_v2.mjs`
Expected（逐項對照，任何一項不符就是 bug，要修）：
- 選夥伴畫面有 3 個「選」按鈕（`button` 數為 3）。
- 選單第一區是 `▶️ 1. 村口`，其餘 `🔒`；第二區 `disabled` 為 `true`。
- 一般攻擊訊息含「新發現」與「造成 2 點傷害」（ㄈㄚ 是新音節，村口韻母已鎖 ㄚ）。
- 暴擊訊息含「💥 暴擊！這就是牠的名字：馬」。
- `v1 存檔` 為 `null`；`v2 存檔` 含 `"partner":"momo"`、`"done":["gate"]`、`"named":["horse1"]`、`found` 含 `ㄈㄚ`、`ㄇㄚ`。
- 回選單後第二區 `disabled` 為 `false`。
- 重新整理後直接是選單（不是選夥伴）。
- 有一代存檔（寫入的夥伴是 popo）：問候文字含「坡坡」，且 `一代存檔沒被改` 與寫入的字串完全相同。
- 頭目進度顯示「名字解鎖 0 / 4」。
- `錯誤` 為 `[]`。

跑完：停掉開發伺服器、刪除 `tmp_smoke_v2.mjs`。

**這個煙霧測試驗證不到的**（要使用者自己玩）：畫面好不好看、手機點選手感、聲音（預設沒有錄音，會是符號降級；開發時可試 `?stitch=1&zone=gate`）。

- [ ] **Step 4: 一代回歸檢查**

Run: `npm test`
Expected: 全部通過。

Run: `git status --short`
Expected: 只有二代相關檔案；`tmp_smoke_v2.mjs` 已刪除。

- [ ] **Step 5: Commit（需使用者授權）**

```bash
git add src/v2/main.ts
git commit -m "二代：啟動流程（夥伴帶入）、農莊鎮區域選單與進戰鬥"
```

---

### Task 9: 文件

**Files:**
- Modify: `AGENTS.md`
- Modify: `README.md`（若有「專案結構」或「開發」段落，加二代入口一行；沒有就跳過）

- [ ] **Step 1: 更新 AGENTS.md**

在 `AGENTS.md` 的「結構與慣例」清單最後（`任何 say() / modal …` 那條之前或之後都可）新增一條：

```markdown
- 二代（拼音，進行中）：多頁面 Vite，入口 `v2/index.html`，程式全在 `src/v2/`，測試在 `tests/v2/`；**一代程式與存檔完全不動**。存檔 key `zhuyin-adventure-save-v2`（二代只讀一代 `zhuyin-adventure-save-v1` 的 `party[active].species` 來帶入夥伴，絕不寫；`tests/v2/save.test.ts` 鎖住兩個 key）。純邏輯：`core/syllable`（音節字典 `data/syllables`、無效提示）、`core/battle`（回合制戰鬥引擎：自由拼＋名字暴擊＋逃走＋頭目名字鎖）、`core/slots`（三層答題格）、`core/progress`（區域解鎖）、`core/save`。戰鬥畫面是 DOM（`ui/battleUi`）。第一區農莊鎮資料在 `data/zone1`（`gate`／`stable`／`garden`／`laundry`／`house`，後者是頭目）。聲音：整音節錄音只認 `data/syllableAudio` 的 `VERIFIED_SYLLABLES`（使用者逐個聽過才加），沒有錄音就降級成看符號；`npm run gen:syllables` 用使用者自己的 Azure 金鑰產生；網址加 `?stitch=1` 可開發用單音拼接（不是正式功能）。網址加 `?zone=<區 id>` 可直接進那一區。探索地圖、灰白變彩色、怪物外型尚未做（下一份計畫）。設計文件在 `docs/superpowers/specs/`，計畫在 `docs/superpowers/plans/`。
```

另外在「指令」段落的最後加一行：

```markdown
- 二代：`npm run dev` 後開 `/v2/index.html`；`npm run gen:syllables -- --dry` 看要產生哪些整音節錄音。
```

- [ ] **Step 2: 全部驗證**

Run: `npm test`
Expected: 全部通過。

Run: `npm run build`
Expected: 成功。

Run: `git status --short`
Expected: 只有預期的檔案；`proto/` 與 `.codegraph/` 仍是未追蹤（不是這個計畫的一部分，不要加進 commit）。

- [ ] **Step 3: Commit（需使用者授權）**

```bash
git add AGENTS.md README.md
git commit -m "文件：二代（拼音）結構與指令"
```
（若 README.md 沒有改動就只 add AGENTS.md。）

---

## Self-Review

**Spec coverage（對照設計文件）：**
- 多頁面架構、存檔 key 分離、一代唯讀、key 鎖定測試 → Task 1、5。
- 戰鬥規則（有效音節攻擊、暴擊、無效彈開附規律提示、每 2 回合反擊、心補滿、逃走、提示 3 次、傷害 1/2/+1）→ Task 2、3；頭目名字鎖 → Task 3。
- 三層卡牌區／答題區／拼！按鈕 → Task 4（邏輯）、7（畫面）。
- 第一區五區流程、手牌、字典 15 音節 → Task 2、4。
- 夥伴三隻、讀一代存檔、沒有就三選一 → Task 5、8。
- 聲音：整音節錄音、驗證清單、降級、產生腳本 → Task 6、7。
- 測試：字典、傷害、回合、逃走、暴擊、頭目、存檔、發現清單去重（`applyBattleResult` 與 `found` 內去重）→ Task 2–5。
- **本計畫不含：** 探索地圖、巡邏／追擊、灰白變彩色（只有戰鬥場景的 CSS 灰階淡入）、怪物外型、全家福照片畫面（只有選單上的文字進度）、聲調、密室——都在設計文件「後續」或下一份計畫。

**Placeholder scan：** 無 TBD/TODO；每個程式步驟都附完整程式；Task 6 Step 6 是使用者手動步驟（金鑰），有明確指令。

**Type consistency：** `Parts`（Task 2）→ Task 3、4 使用相同欄位 `c/m?/v`；`MonsterDef`（Task 3）→ Task 4 `ZoneDef.monsters`；`CastResult` 的 `kind` 四種（`invalid`/`name`/`flee`/`hit`）在 Task 3 測試與 Task 7 的 `resolve` 一致；`PartnerId`、`SaveV2.done` 在 Task 5 定義，Task 7、8 使用；`SlotKey` 的 `'c'|'m'|'v'` 與畫面 `data-r` 的 `rowc/rowm/rowv/sc/sm/sv` 對應。

**已知不確定處（執行時要留意）：**
- Task 1 Step 4：`base: './'` 下巢狀頁面的資源路徑是否為相對路徑，未實測；Step 4 有檢查，失敗要先回報。
- Task 7：`monsterRows('mon_bobo')` 在瀏覽器環境下是否正常，只在 Task 8 的煙霧測試驗證。
- 煙霧測試用系統 Edge（與先前原型測試相同做法）；環境沒有 Edge 時要換 `channel: 'chrome'`。
