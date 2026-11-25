# 二代計畫 2：農莊鎮探索地圖（Phaser）與灰白變彩色 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把計畫 1 的「區域選單」換成可以走路探索的農莊鎮地圖：灰白的鎮、看得見的灰色剪影怪物（巡邏／追擊），碰到怪物進戰鬥，找回名字後該區以動畫恢復彩色，前一區完成才開下一區的柵欄門。

**Architecture:** 探索用 Phaser（`src/v2/scenes/Farm.ts`），戰鬥沿用計畫 1 的 DOM 畫面（`mountBattle`），以疊層蓋在 Phaser 畫布上；碰到怪物時場景凍結、開戰鬥疊層，關閉後場景 `resume()` 並以補間動畫恢復該區顏色。灰白變彩色用「每區兩層 RenderTexture（灰層在下、彩層在上），彩層 alpha 0→1」；灰色貼圖由 canvas 像素運算預先產生（不依賴 WebGL 後製）。怪物行為重用一代的純邏輯 `src/core/monsters.ts`（`stepMonsters`）。

**Tech Stack:** TypeScript、Vite 多頁面、Phaser 3.80、Vitest、playwright-core（只做一次性煙霧測試，不進 repo）

## Global Constraints

- 在 `v2-pinyin` 分支上做；每個任務結束做一個**本地 commit**，**不 push**（使用者已授權本地 commit）。
- commit 訊息結尾：`Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`
- **一代程式與存檔完全不動**：不修改 `src/` 下一代的任何檔案（`src/core/*`、`src/data/*`、`src/gfx/*`、`src/scenes/*`、`src/main.ts`）。二代只能 import 它們（唯讀）：`generateTextures`（`src/gfx/sprites.ts`）、`stepMonsters`／`makeMon`／`stunMon`／`MonState`（`src/core/monsters.ts`）、`view`／`VIEW_W`／`VIEW_H`／`computeFit`／`computeZoom`（`src/core/view.ts`）。
- 二代絕不寫一代的 localStorage key（`zhuyin-adventure-save-v1`、`zhuyin-adventure-settings-v1`）；二代存檔只有 `zhuyin-adventure-save-v2`，欄位不變：`{v:2, partner, found[], named[], done[]}`。
- 畫面 320×240 邏輯像素，canvas 解析度 = 邏輯 × 整數倍率（`view.zoom`），相機 zoom 同倍率；一格 16×16。
- 二代檔案放 `src/v2/`、測試放 `tests/v2/`；純邏輯不 import Phaser（才能用 Vitest 測，Vitest 環境是 node，沒有 DOM）。
- 所有「凍結輸入／開疊層」的流程必須成對還原（一代教訓：`ui.blocking` 沒還原會把地圖輸入鎖死）；任何 `await` 之後的狀態還原放 `finally`。
- 不要跑一代的端對端測試（`tests/e2e/play.mjs`）。
- vitest 偶爾出現「1 個 Unhandled Error」且測試數變少（暫時性），重跑即可。
- 使用者面向的文字用繁體中文。
- 未追蹤的 `proto/`、`.codegraph/` 不要 commit；只 stage 任務列出的檔案。
- 怪物外型本計畫仍用 emoji 暫代（畫成 canvas 貼圖）；像素圖留給之後的計畫。

## File Structure

| 檔案 | 責任 |
|---|---|
| `src/v2/gfx/grey.ts` | 純像素灰階運算 `greyInPlace`、canvas 包裝 `greyCanvas`（Task 1） |
| `src/v2/gfx/zoneLayers.ts` | `ensureGrey`（產生灰色貼圖）、`ZoneLayer`（灰層＋彩層、`setColored`）（Task 1） |
| `src/v2/dev/fadeSpike.ts` | 開發用實驗頁：驗證灰白變彩色（Task 1 建，Task 5 刪） |
| `src/v2/data/farmMap.ts` | 農莊鎮地圖（40×14，5 區各 8 格寬）、地形表、怪物擺放（Task 2） |
| `src/v2/core/explore.ts` | 純邏輯：區域判定、柵欄門開關、變彩色判定、怪物可見、尋路（Task 2） |
| `src/v2/gfx/textures.ts` | Boot 時準備貼圖：呼叫一代 `generateTextures`、灰色地形、emoji 怪物貼圖（Task 3） |
| `src/v2/scenes/Boot.ts`、`src/v2/scenes/Farm.ts` | Phaser 場景（Task 3） |
| `src/v2/ui/stage.ts` | 建立 Phaser 遊戲、畫布貼合視窗（Task 3） |
| `src/v2/main.ts`、`src/v2/style.css` | 啟動流程、戰鬥疊層、HUD（Task 3 加開發入口、Task 4 改成正式流程） |

---

### Task 1: 灰白變彩色技術實驗（風險 R5）

**Files:**
- Create: `src/v2/gfx/grey.ts`
- Create: `src/v2/gfx/zoneLayers.ts`
- Create: `src/v2/dev/fadeSpike.ts`
- Modify: `src/v2/main.ts`（最後的啟動分支前面加一個 `?spike=fade` 分支）
- Test: `tests/v2/grey.test.ts`

**Interfaces:**
- Produces:
  - `greyInPlace(d: Uint8ClampedArray, darken?: number): void`
  - `greyCanvas(src: HTMLCanvasElement | HTMLImageElement, darken?: number): HTMLCanvasElement`
  - `ensureGrey(scene: Phaser.Scene, key: string, darken?: number, suffix?: string): string`（回傳灰色貼圖 key，預設 `key + '_g'`）
  - `interface TileDraw { key: string; x: number; y: number }`（x、y 是相對該層左上角的像素）
  - `class ZoneLayer { constructor(scene, x, y, w, h, draws: TileDraw[], depth?: number); get colorAlpha(): number; setColored(on: boolean, animate: boolean, ms?: number): void; destroy(): void }`

- [ ] **Step 1: 寫失敗的測試** `tests/v2/grey.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { greyInPlace } from '../../src/v2/gfx/grey';

describe('greyInPlace', () => {
  it('把彩色像素變成灰色（R=G=B），alpha 不變', () => {
    const d = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128, 10, 20, 30, 0]);
    greyInPlace(d);
    for (const i of [0, 4, 8]) {
      expect(d[i]).toBe(d[i + 1]);
      expect(d[i + 1]).toBe(d[i + 2]);
    }
    expect([d[3], d[7], d[11]]).toEqual([255, 128, 0]);
    expect(d[0]).toBe(76); // 0.299 × 255
    expect(d[4]).toBe(150); // 0.587 × 255
  });
  it('原本就是灰色的不變', () => {
    const d = new Uint8ClampedArray([100, 100, 100, 255]);
    greyInPlace(d);
    expect(Array.from(d)).toEqual([100, 100, 100, 255]);
  });
  it('darken 會把亮度乘上去（怪物剪影用）', () => {
    const d = new Uint8ClampedArray([200, 200, 200, 255]);
    greyInPlace(d, 0.5);
    expect(Array.from(d)).toEqual([100, 100, 100, 255]);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/v2/grey.test.ts`
Expected: FAIL（找不到 `../../src/v2/gfx/grey`）

- [ ] **Step 3: 實作** `src/v2/gfx/grey.ts`

```ts
// 灰白化。greyInPlace 是純像素運算（可用 Vitest 測）；greyCanvas 是 canvas 包裝（只在瀏覽器用）。

/** 把 RGBA 像素就地轉成灰階（感知亮度），alpha 不動。darken 再乘上去：1 = 原亮度，0.35 = 深灰剪影。 */
export function greyInPlace(d: Uint8ClampedArray, darken = 1): void {
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.round((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * darken);
    d[i] = y; d[i + 1] = y; d[i + 2] = y;
  }
}

export function greyCanvas(src: HTMLCanvasElement | HTMLImageElement, darken = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  greyInPlace(img.data, darken);
  g.putImageData(img, 0, 0);
  return c;
}
```

- [ ] **Step 4: 跑測試確認通過**

Run: `npx vitest run tests/v2/grey.test.ts`
Expected: PASS（3 項）

- [ ] **Step 5: 寫** `src/v2/gfx/zoneLayers.ts`

```ts
import Phaser from 'phaser';
import { greyCanvas } from './grey';

/** 取得（必要時建立）某張貼圖的灰色版，回傳灰色版的 key（預設是原 key + '_g'）。已經有就直接回傳。 */
export function ensureGrey(scene: Phaser.Scene, key: string, darken = 1, suffix = '_g'): string {
  const gk = `${key}${suffix}`;
  if (scene.textures.exists(gk)) return gk;
  const src = scene.textures.get(key).getSourceImage() as HTMLCanvasElement | HTMLImageElement;
  scene.textures.addCanvas(gk, greyCanvas(src, darken));
  return gk;
}

export interface TileDraw { key: string; x: number; y: number }

/**
 * 一個區域的兩層地面：灰層在下、彩層在上。彩層 alpha 0→1 就是「顏色回來了」。
 * 兩層都在建立時一次畫好（RenderTexture），之後只動彩層的 alpha，不重畫。
 */
export class ZoneLayer {
  readonly grey: Phaser.GameObjects.RenderTexture;
  readonly color: Phaser.GameObjects.RenderTexture;
  private tween?: Phaser.Tweens.Tween;

  constructor(private scene: Phaser.Scene, x: number, y: number, w: number, h: number, draws: TileDraw[], depth = -100) {
    this.grey = scene.add.renderTexture(x, y, w, h).setOrigin(0).setDepth(depth);
    this.color = scene.add.renderTexture(x, y, w, h).setOrigin(0).setDepth(depth + 1).setAlpha(0);
    for (const d of draws) {
      this.grey.draw(ensureGrey(scene, d.key), d.x, d.y);
      this.color.draw(d.key, d.x, d.y);
    }
  }

  get colorAlpha(): number { return this.color.alpha; }

  setColored(on: boolean, animate: boolean, ms = 1200): void {
    this.tween?.stop();
    this.tween = undefined;
    const to = on ? 1 : 0;
    if (!animate || this.color.alpha === to) { this.color.setAlpha(to); return; }
    this.tween = this.scene.tweens.add({ targets: this.color, alpha: to, duration: ms, ease: 'Sine.inOut' });
  }

  destroy(): void { this.tween?.stop(); this.grey.destroy(); this.color.destroy(); }
}
```

- [ ] **Step 6: 寫實驗頁** `src/v2/dev/fadeSpike.ts`

```ts
// 開發用（網址 ?spike=fade）：畫一小塊草地，先灰白，點一下畫面就恢復彩色。
// 用來驗證「灰白變彩色」在專案的 Phaser 設定下可行（設計文件風險 R5）。Task 5 會刪掉這個檔。
import Phaser from 'phaser';
import { generateTextures } from '../../gfx/sprites';
import { ZoneLayer } from '../gfx/zoneLayers';
import type { TileDraw } from '../gfx/zoneLayers';

export function runFadeSpike(parent: HTMLElement): Phaser.Game {
  class Spike extends Phaser.Scene {
    layer!: ZoneLayer;
    constructor() { super('spike'); }
    create() {
      generateTextures(this);
      const draws: TileDraw[] = [];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) draws.push({ key: (i + j) % 3 === 0 ? 't_flower' : 't_grass', x: i * 16, y: j * 16 });
      this.layer = new ZoneLayer(this, 0, 0, 96, 64, draws);
      this.input.on('pointerdown', () => this.layer.setColored(true, true, 600));
    }
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: 96, height: 64, pixelArt: true, backgroundColor: '#000000',
    render: { preserveDrawingBuffer: true }, scene: Spike,
  });
  (window as any).__spike = { game, scene: () => game.scene.getScene('spike') as Spike };
  return game;
}
```

- [ ] **Step 7: 接進 `src/v2/main.ts`**

在檔案最上面的 import 區加一行：

```ts
import { runFadeSpike } from './dev/fadeSpike';
```

把檔案最後的啟動分支（原本是 `if (!save.partner) showPartner(); else if (devZone) ...`）改成在最前面多一個分支：

```ts
if (new URLSearchParams(location.search).get('spike') === 'fade') runFadeSpike(app);
else if (!save.partner) showPartner();
else if (devZone) startZone(devZone);
else showMenu();
```

- [ ] **Step 8: 型別檢查與全部測試**

Run: `npx tsc --noEmit` → Expected: 無錯誤
Run: `npm test` → Expected: 全部通過

- [ ] **Step 9: 在真實瀏覽器驗證技術（一次性腳本，放 scratchpad，不進 repo）**

啟動 `npm run dev`（背景執行，**輪詢等到 `http://localhost:5199/v2/index.html` 回 200 才繼續**：`npx vite --port 5199`）。用 playwright-core 啟動系統 Edge/Chrome（啟動方式參考 `tests/e2e/play.mjs` 開頭的 `exe` 與 `chromium.launch`），開 `http://localhost:5199/v2/index.html?spike=fade`，等 800ms。在頁面內讀 `window.__spike.game.canvas` 的像素：把 canvas 用 `drawImage` 畫到另一張暫時 canvas，再對區塊 `x 18..30、y 2..14`（落在第 2 欄第 1 列，是 `t_grass`）取 `getImageData` 平均 r、g、b。

預期：
1. 點擊前：`max(|r-g|, |g-b|) <= 3`（灰色）。
2. 對畫面點一下、等 1000ms 後：`g > r + 30` 且 `g > b + 30`（草地綠色回來）。
3. 沒有 `pageerror`、沒有 console error（`favicon.ico` 的 404 不算）。

**若第 1 或第 2 項不成立**：不要硬改技術，回報 BLOCKED，附實際讀到的 r、g、b 與用的是 WebGL 還是 Canvas（`game.renderer.type`：2 = WebGL、1 = Canvas）。結束後把 dev server 停掉。

- [ ] **Step 10: Commit**

```bash
git add src/v2/gfx/grey.ts src/v2/gfx/zoneLayers.ts src/v2/dev/fadeSpike.ts src/v2/main.ts tests/v2/grey.test.ts
git commit -m "二代：灰白變彩色（灰層＋彩層 alpha 補間）與實驗頁

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

回報時請附 Step 9 實際讀到的數值與 `game.renderer.type`。

---

### Task 2: 農莊鎮地圖資料與探索純邏輯

**Files:**
- Create: `src/v2/data/farmMap.ts`
- Create: `src/v2/core/explore.ts`
- Test: `tests/v2/farmMap.test.ts`、`tests/v2/explore.test.ts`

**Interfaces:**
- Consumes: `FARM_ZONES`、`ZoneDef`（`src/v2/data/zone1.ts`，`zone.id`、`zone.monsters[].id`、`zone.boss`）；`SaveV2`、`newSaveV2`（`src/v2/core/save.ts`，欄位 `named: string[]`、`done: string[]`）。
- Produces（`farmMap.ts`）:
  - 常數 `T = 16`、`ZONE_W = 8`、`MAP_W = 40`、`MAP_H = 14`、`PATH_Y = 7`、`START = {x:1, y:7}`
  - `TILE_KEY: Record<string,string>`（地形字元 → 一代貼圖 key）、`BLOCKED: Set<string>`、`walkableTile(ch: string | undefined): boolean`
  - `FARM_TILES: string[]`（14 列、每列 40 字）
  - `interface Pt { x: number; y: number }`
  - `interface FarmMon { id: string; zone: string; emoji: string; x: number; y: number; ai: 'patrol' | 'chase'; patrol?: Pt[]; boss?: boolean }`、`FARM_MONS: FarmMon[]`
- Produces（`explore.ts`）:
  - `zoneIndexAt(x: number): number`、`zoneOfMon(m: FarmMon): ZoneDef`
  - `gateOpen(save: SaveV2, i: number): boolean`（第 i 道柵欄守在 x = i×8，通往第 i 區）
  - `zoneColored(zone: ZoneDef, save: SaveV2): boolean`
  - `monVisible(m: FarmMon, save: SaveV2): boolean`
  - `findPath(from: Pt, goal: (x:number,y:number)=>boolean, walkable: (x:number,y:number)=>boolean): Pt[] | null`（BFS，不含起點；起點就符合目標時回 `[]`）

- [ ] **Step 1: 寫失敗的測試** `tests/v2/farmMap.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { BLOCKED, FARM_MONS, FARM_TILES, MAP_H, MAP_W, PATH_Y, START, TILE_KEY, ZONE_W, walkableTile } from '../../src/v2/data/farmMap';
import { FARM_ZONES } from '../../src/v2/data/zone1';

describe('農莊鎮地圖', () => {
  it('14 列、每列 40 字，字元都有貼圖', () => {
    expect(FARM_TILES.length).toBe(MAP_H);
    for (const row of FARM_TILES) {
      expect(row.length).toBe(MAP_W);
      for (const ch of row) expect(TILE_KEY[ch], `未知地形 ${ch}`).toBeTruthy();
    }
  });
  it('起點可走；四道圍牆的缺口（主路）可走；圍牆其他格擋路', () => {
    expect(walkableTile(FARM_TILES[START.y][START.x])).toBe(true);
    for (let i = 1; i < FARM_ZONES.length; i++) {
      expect(walkableTile(FARM_TILES[PATH_Y][i * ZONE_W])).toBe(true);
      expect(BLOCKED.has(FARM_TILES[PATH_Y - 1][i * ZONE_W])).toBe(true);
      expect(BLOCKED.has(FARM_TILES[PATH_Y + 1][i * ZONE_W])).toBe(true);
    }
  });
  it('從起點出發，每個可走的格子都走得到（沒有封死的口袋）', () => {
    const seen = new Set<number>([START.y * 100 + START.x]);
    const q = [START];
    while (q.length) {
      const c = q.shift()!;
      for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
        const x = c.x + dx, y = c.y + dy;
        if (!walkableTile(FARM_TILES[y]?.[x]) || seen.has(y * 100 + x)) continue;
        seen.add(y * 100 + x);
        q.push({ x, y });
      }
    }
    let walkable = 0;
    for (const row of FARM_TILES) for (const ch of row) if (walkableTile(ch)) walkable++;
    expect(seen.size).toBe(walkable);
  });
});

describe('農莊鎮怪物擺放', () => {
  const zoneRange = (id: string) => { const i = FARM_ZONES.findIndex((z) => z.id === id); return [i * ZONE_W, i * ZONE_W + ZONE_W - 1]; };
  it('每個非頭目怪物剛好對到一隻地圖怪物；頭目區只有一隻頭目', () => {
    for (const z of FARM_ZONES.filter((z) => !z.boss)) {
      for (const m of z.monsters) {
        const hits = FARM_MONS.filter((f) => f.id === m.id);
        expect(hits.length, m.id).toBe(1);
        expect(hits[0].zone).toBe(z.id);
      }
    }
    const boss = FARM_MONS.filter((f) => f.boss);
    expect(boss.length).toBe(1);
    expect(boss[0].zone).toBe(FARM_ZONES.find((z) => z.boss)!.id);
    const known = new Set(FARM_ZONES.filter((z) => !z.boss).flatMap((z) => z.monsters.map((m) => m.id)));
    for (const f of FARM_MONS) if (!f.boss) expect(known.has(f.id), `多出來的 ${f.id}`).toBe(true);
  });
  it('起點與巡邏點都可走、在自己的區裡；巡邏點彼此相鄰；沒有兩隻同起點', () => {
    const starts = new Set<string>();
    for (const f of FARM_MONS) {
      const [x0, x1] = zoneRange(f.zone);
      const pts = [{ x: f.x, y: f.y }, ...(f.patrol ?? [])];
      for (const p of pts) {
        expect(walkableTile(FARM_TILES[p.y][p.x]), `${f.id} (${p.x},${p.y})`).toBe(true);
        expect(p.x >= x0 && p.x <= x1, `${f.id} 超出自己的區`).toBe(true);
      }
      for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y)).toBe(1);
      expect(starts.has(`${f.x},${f.y}`)).toBe(false);
      starts.add(`${f.x},${f.y}`);
    }
  });
  it('每隻怪物至少有一格貼著主路（走主路一定會碰到）', () => {
    for (const f of FARM_MONS) {
      const pts = [{ x: f.x, y: f.y }, ...(f.patrol ?? [])];
      expect(pts.some((p) => Math.abs(p.y - PATH_Y) === 1), f.id).toBe(true);
    }
  });
});
```

`tests/v2/explore.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { findPath, gateOpen, monVisible, zoneColored, zoneIndexAt } from '../../src/v2/core/explore';
import { newSaveV2 } from '../../src/v2/core/save';
import { FARM_MONS } from '../../src/v2/data/farmMap';
import { FARM_ZONES } from '../../src/v2/data/zone1';

const save = (over: Partial<ReturnType<typeof newSaveV2>> = {}) => ({ ...newSaveV2(), ...over });

describe('zoneIndexAt', () => {
  it('每 8 格一區，最後一區到地圖盡頭', () => {
    expect([0, 7, 8, 15, 16, 31, 32, 39].map(zoneIndexAt)).toEqual([0, 0, 1, 1, 2, 3, 4, 4]);
  });
});

describe('gateOpen', () => {
  it('第 0 道（起點）永遠開；第 i 道要前一區完成', () => {
    expect(gateOpen(save(), 0)).toBe(true);
    expect(gateOpen(save(), 1)).toBe(false);
    expect(gateOpen(save({ done: ['gate'] }), 1)).toBe(true);
    expect(gateOpen(save({ done: ['gate'] }), 2)).toBe(false);
    expect(gateOpen(save({ done: ['gate', 'stable', 'garden', 'laundry'] }), 4)).toBe(true);
  });
});

describe('zoneColored', () => {
  const gate = FARM_ZONES[0], stable = FARM_ZONES[1];
  it('一區的名字全部找回才恢復彩色；逃走（沒找回）維持灰色', () => {
    expect(zoneColored(gate, save())).toBe(false);
    expect(zoneColored(gate, save({ named: ['horse1'] }))).toBe(true);
    expect(zoneColored(stable, save({ named: ['mom1'] }))).toBe(false);
    expect(zoneColored(stable, save({ named: ['mom1', 'horse2'] }))).toBe(true);
  });
});

describe('monVisible', () => {
  const horse = FARM_MONS.find((m) => m.id === 'horse1')!;
  const boss = FARM_MONS.find((m) => m.boss)!;
  it('名字找回了就不見', () => {
    expect(monVisible(horse, save())).toBe(true);
    expect(monVisible(horse, save({ named: ['horse1'] }))).toBe(false);
  });
  it('頭目要四個名字都找回才不見', () => {
    expect(monVisible(boss, save({ named: ['boss_dad', 'boss_mom', 'boss_scarf'] }))).toBe(true);
    expect(monVisible(boss, save({ named: ['boss_dad', 'boss_mom', 'boss_scarf', 'boss_hair'] }))).toBe(false);
  });
});

describe('findPath', () => {
  const grid = ['..#.', '..#.', '....'];
  const walk = (x: number, y: number) => grid[y]?.[x] === '.';
  it('繞過障礙走到目標，不含起點', () => {
    const p = findPath({ x: 0, y: 0 }, (x, y) => x === 3 && y === 0, walk)!;
    expect(p[p.length - 1]).toEqual({ x: 3, y: 0 });
    expect(p.length).toBe(7);
    expect(p.some((s) => s.x === 2 && s.y < 2)).toBe(false);
  });
  it('起點就是目標：回空陣列；走不到：回 null', () => {
    expect(findPath({ x: 0, y: 0 }, (x, y) => x === 0 && y === 0, walk)).toEqual([]);
    expect(findPath({ x: 0, y: 0 }, (x, y) => x === 9 && y === 9, walk)).toBeNull();
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/v2/farmMap.test.ts tests/v2/explore.test.ts`
Expected: FAIL（找不到模組）

- [ ] **Step 3: 實作** `src/v2/data/farmMap.ts`

```ts
// 農莊鎮探索地圖：40×14 格，五個區由左到右各 8 格寬（村口／馬廄／菜園／晾衣場／農舍）。
// 區與區之間隔一道樹牆，牆的缺口在主路（y = 7）上，缺口放一扇柵欄門，前一區完成才開。
// 地形字元對應一代的貼圖（唯讀使用）。
export const T = 16;
export const ZONE_W = 8;
export const ZONES_N = 5;
export const MAP_W = ZONE_W * ZONES_N;
export const MAP_H = 14;
export const PATH_Y = 7;
export interface Pt { x: number; y: number }
export const START: Pt = { x: 1, y: PATH_Y };

export const TILE_KEY: Record<string, string> = {
  '.': 't_grass', ',': 't_flower', '#': 't_tree', '=': 't_path', d: 't_dirt', w: 't_water', R: 't_roof', H: 't_wall', D: 't_door',
};
export const BLOCKED = new Set(['#', 'w', 'R', 'H', 'D']);
export const walkableTile = (ch: string | undefined): boolean => ch !== undefined && !BLOCKED.has(ch);

function buildTiles(): string[] {
  const g: string[][] = Array.from({ length: MAP_H }, () => Array<string>(MAP_W).fill('.'));
  const put = (x: number, y: number, ch: string) => { g[y][x] = ch; };
  const rect = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, ch);
  };
  // 外框與區間圍牆（樹）
  rect(0, 0, MAP_W - 1, 0, '#'); rect(0, MAP_H - 1, MAP_W - 1, MAP_H - 1, '#');
  rect(0, 0, 0, MAP_H - 1, '#'); rect(MAP_W - 1, 0, MAP_W - 1, MAP_H - 1, '#');
  for (let i = 1; i < ZONES_N; i++) rect(i * ZONE_W, 0, i * ZONE_W, MAP_H - 1, '#');
  // 主路：穿過各道圍牆的缺口
  rect(1, PATH_Y, MAP_W - 2, PATH_Y, '=');
  const many = (pts: number[][], ch: string) => pts.forEach(([x, y]) => put(x, y, ch));
  // 村口 x 0..7
  many([[3, 2], [6, 3], [2, 11], [5, 10]], '#'); many([[1, 4], [4, 5], [6, 9], [3, 9]], ',');
  // 馬廄 x 8..15：屋子（屋頂 + 牆 + 門）
  rect(10, 2, 13, 2, 'R'); rect(10, 3, 13, 3, 'H'); put(11, 3, 'D');
  many([[14, 10], [9, 11]], '#'); many([[12, 9], [9, 5]], ',');
  // 菜園 x 16..23：兩塊菜畦
  rect(18, 3, 22, 4, 'd'); rect(18, 10, 22, 11, 'd');
  many([[17, 2], [23, 12]], '#'); many([[20, 5], [19, 9]], ',');
  // 晾衣場 x 24..31
  many([[25, 2], [30, 2], [26, 11], [29, 11]], '#'); many([[27, 4], [28, 9]], ',');
  // 農舍 x 32..39：大房子 + 通到門口的小路
  rect(34, 1, 38, 2, 'R'); rect(34, 3, 38, 4, 'H'); put(36, 4, 'D'); rect(36, 5, 36, 6, '=');
  many([[33, 10], [38, 10]], ','); many([[33, 2]], '#');
  return g.map((r) => r.join(''));
}
export const FARM_TILES: string[] = buildTiles();

export interface FarmMon {
  /** 非頭目：等於 zone1.ts 裡那隻怪物的 id；頭目：'boss'（四個名字鎖都找回才算打倒） */
  id: string;
  zone: string;
  emoji: string;
  x: number;
  y: number;
  ai: 'patrol' | 'chase';
  /** 巡邏路線（接在起點後面，來回走） */
  patrol?: Pt[];
  boss?: boolean;
}

export const FARM_MONS: FarmMon[] = [
  { id: 'horse1', zone: 'gate', emoji: '🐴', x: 5, y: 6, ai: 'patrol', patrol: [{ x: 5, y: 5 }] },
  { id: 'mom1', zone: 'stable', emoji: '👩', x: 12, y: 6, ai: 'patrol', patrol: [{ x: 13, y: 6 }] },
  { id: 'horse2', zone: 'stable', emoji: '🐴', x: 10, y: 8, ai: 'patrol', patrol: [{ x: 11, y: 8 }] },
  { id: 'dad1', zone: 'garden', emoji: '👨', x: 18, y: 6, ai: 'patrol', patrol: [{ x: 19, y: 6 }] },
  { id: 'eight1', zone: 'garden', emoji: '8️⃣', x: 21, y: 8, ai: 'patrol', patrol: [{ x: 20, y: 8 }] },
  { id: 'pull1', zone: 'garden', emoji: '🥕', x: 22, y: 6, ai: 'chase' },
  { id: 'scarf1', zone: 'laundry', emoji: '🧣', x: 26, y: 6, ai: 'patrol', patrol: [{ x: 27, y: 6 }] },
  { id: 'crawl1', zone: 'laundry', emoji: '🐛', x: 29, y: 8, ai: 'patrol', patrol: [{ x: 28, y: 8 }] },
  { id: 'hair1', zone: 'laundry', emoji: '💇', x: 30, y: 6, ai: 'chase' },
  { id: 'boss', zone: 'house', emoji: '🌫️', x: 35, y: 6, ai: 'patrol', patrol: [{ x: 35, y: 5 }], boss: true },
];
```

- [ ] **Step 4: 實作** `src/v2/core/explore.ts`

```ts
// 探索地圖的純邏輯（不依賴 Phaser）。
import { ZONE_W } from '../data/farmMap';
import type { FarmMon, Pt } from '../data/farmMap';
import { FARM_ZONES } from '../data/zone1';
import type { ZoneDef } from '../data/zone1';
import type { SaveV2 } from './save';

export const zoneIndexAt = (x: number): number => Math.max(0, Math.min(FARM_ZONES.length - 1, Math.floor(x / ZONE_W)));
export const zoneOfMon = (m: FarmMon): ZoneDef => FARM_ZONES.find((z) => z.id === m.zone)!;

/** 第 i 道柵欄（守在 x = i × ZONE_W，通往第 i 區）：前一區完成才開；第 0 道（起點）永遠開。 */
export const gateOpen = (save: SaveV2, i: number): boolean => i <= 0 || save.done.includes(FARM_ZONES[i - 1].id);

/** 一區的名字全部找回才恢復彩色；逃走（沒找回）的就維持灰色。 */
export const zoneColored = (zone: ZoneDef, save: SaveV2): boolean => zone.monsters.every((m) => save.named.includes(m.id));

/** 地圖上還看不看得到這隻怪：名字找回了就不見；頭目要四個名字都找回才不見。 */
export function monVisible(m: FarmMon, save: SaveV2): boolean {
  if (m.boss) return !zoneColored(zoneOfMon(m), save);
  return !save.named.includes(m.id);
}

/** 廣度優先尋路。回傳走法（不含起點）；起點就符合目標回 []；走不到回 null。 */
export function findPath(from: Pt, goal: (x: number, y: number) => boolean, walkable: (x: number, y: number) => boolean): Pt[] | null {
  const key = (x: number, y: number) => y * 1000 + x;
  const prev = new Map<number, number>([[key(from.x, from.y), -1]]);
  const q: Pt[] = [from];
  while (q.length) {
    const c = q.shift()!;
    if (goal(c.x, c.y)) {
      const path: Pt[] = [];
      let k = key(c.x, c.y);
      while (prev.get(k) !== -1) { path.unshift({ x: k % 1000, y: Math.floor(k / 1000) }); k = prev.get(k)!; }
      return path;
    }
    for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
      const nx = c.x + dx, ny = c.y + dy;
      if (!walkable(nx, ny) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), key(c.x, c.y));
      q.push({ x: nx, y: ny });
    }
  }
  return null;
}
```

- [ ] **Step 5: 跑測試確認通過**

Run: `npx vitest run tests/v2/farmMap.test.ts tests/v2/explore.test.ts`
Expected: PASS。若「沒有封死的口袋」失敗，表示 `buildTiles` 的裝飾把某格圍死了——**微調裝飾座標**（不要放寬測試）；若「每隻怪物至少有一格貼著主路」或「巡邏點在自己的區裡」失敗，同樣調整怪物座標。

- [ ] **Step 6: 型別檢查與全部測試**

Run: `npx tsc --noEmit && npm test`
Expected: 全部通過

- [ ] **Step 7: Commit**

```bash
git add src/v2/data/farmMap.ts src/v2/core/explore.ts tests/v2/farmMap.test.ts tests/v2/explore.test.ts
git commit -m "二代：農莊鎮地圖資料與探索純邏輯（柵欄門、變彩色、尋路）

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Phaser 探索場景（走路、怪物巡邏追擊、柵欄門、變彩色）

**Files:**
- Create: `src/v2/gfx/textures.ts`
- Create: `src/v2/scenes/Boot.ts`
- Create: `src/v2/scenes/Farm.ts`
- Create: `src/v2/ui/stage.ts`
- Modify: `src/v2/main.ts`（加 `?explore=1` 開發入口）

**Interfaces:**
- Consumes: Task 1 的 `ZoneLayer`、`TileDraw`、`ensureGrey`（`src/v2/gfx/zoneLayers.ts`）；Task 2 的 `FARM_TILES`、`FARM_MONS`、`TILE_KEY`、`T`、`ZONE_W`、`MAP_W`、`MAP_H`、`PATH_Y`、`START`、`walkableTile`、`FarmMon`、`Pt`（`farmMap.ts`）與 `findPath`、`gateOpen`、`monVisible`、`zoneColored`、`zoneOfMon`（`explore.ts`）；`FARM_ZONES`、`ZoneDef`（`zone1.ts`）；`SaveV2`（`save.ts`）；一代唯讀：`generateTextures`、`makeMon`／`stepMonsters`／`stunMon`／`MonState`、`view`／`VIEW_W`／`VIEW_H`／`computeFit`／`computeZoom`。
  一代貼圖 key（Boot 後已存在）：`player_down`、`player_up`、`player_side`（朝右，向左要 `setFlipX(true)`）、`shadow`、`woodgate`、`mon_bobo`／`mon_momo`／`mon_popo`（32×32 夥伴，地圖上縮 0.5 倍）、地形 `t_grass`、`t_flower`、`t_tree`、`t_path`、`t_dirt`、`t_water`、`t_roof`、`t_wall`、`t_door`。
- Produces:
  - `emojiKey(e: string): string`（= `em_${e}`）、`prepareFarmTextures(scene: Phaser.Scene): void`（`textures.ts`）。怪物剪影貼圖 key 是 `emojiKey(e) + '_s'`。
  - `class BootScene extends Phaser.Scene`（`'Boot'`）、`class FarmScene extends Phaser.Scene`（`'Farm'`）
  - `interface FarmHooks { save: () => SaveV2; onContact: (zone: ZoneDef) => void }`；場景從 `this.registry.get('hooks')` 取得
  - `FarmScene` 方法：`refresh(animate: boolean): void`（依存檔同步各區顏色、柵欄門、怪物）、`resume(): void`（戰鬥結束後呼叫：解除凍結、讓所有怪物暫停 `STUN_TURNS` 回合、再 `refresh(true)`）、`debug(): { tx: number; ty: number; frozen: boolean; layerAlpha: number[]; gates: number[]; mons: string[] }`
  - `interface Stage { game: Phaser.Game; farm: () => FarmScene; dispose: () => void }`、`mountStage(parent: HTMLElement, hooks: FarmHooks): Stage`（`stage.ts`）

- [ ] **Step 1: 寫** `src/v2/gfx/textures.ts`

```ts
import Phaser from 'phaser';
import { generateTextures } from '../../gfx/sprites';
import { FARM_MONS, TILE_KEY } from '../data/farmMap';
import { ensureGrey } from './zoneLayers';

export const emojiKey = (e: string): string => `em_${e}`;

/** 把 emoji 畫成 32×32 的貼圖（怪物外型之後換成像素圖前的暫代）。已經有就直接回傳 key。 */
function emojiTexture(scene: Phaser.Scene, emoji: string): string {
  const key = emojiKey(emoji);
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d')!;
  g.font = '26px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(emoji, 16, 17);
  scene.textures.addCanvas(key, c);
  return key;
}

/** Boot 階段呼叫一次：一代的程式繪圖素材（唯讀使用）、灰色地形、怪物的彩色與深灰剪影貼圖。 */
export function prepareFarmTextures(scene: Phaser.Scene): void {
  generateTextures(scene);
  for (const k of new Set(Object.values(TILE_KEY))) ensureGrey(scene, k);
  for (const m of FARM_MONS) ensureGrey(scene, emojiTexture(scene, m.emoji), 0.35, '_s');
}
```

- [ ] **Step 2: 寫** `src/v2/scenes/Boot.ts`

```ts
import Phaser from 'phaser';
import { prepareFarmTextures } from '../gfx/textures';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    prepareFarmTextures(this);
    this.scene.start('Farm');
  }
}
```

- [ ] **Step 3: 寫** `src/v2/scenes/Farm.ts`

```ts
// 農莊鎮探索場景。規則（怪物巡邏追擊、尋路、柵欄門、變彩色）都在純邏輯裡；這裡只負責畫面、輸入與補間動畫。
import Phaser from 'phaser';
import { VIEW_H, VIEW_W, view } from '../../core/view';
import { makeMon, stepMonsters, stunMon } from '../../core/monsters';
import type { MonState } from '../../core/monsters';
import { findPath, gateOpen, monVisible, zoneColored, zoneOfMon } from '../core/explore';
import type { SaveV2 } from '../core/save';
import { FARM_MONS, FARM_TILES, MAP_H, MAP_W, PATH_Y, START, T, TILE_KEY, ZONE_W, walkableTile } from '../data/farmMap';
import type { FarmMon, Pt } from '../data/farmMap';
import { FARM_ZONES } from '../data/zone1';
import type { ZoneDef } from '../data/zone1';
import { emojiKey } from '../gfx/textures';
import { ZoneLayer } from '../gfx/zoneLayers';
import type { TileDraw } from '../gfx/zoneLayers';

export interface FarmHooks {
  save: () => SaveV2;
  /** 主角碰到某區的怪物：場景已經凍結輸入，外面開戰鬥，結束後呼叫 resume()。 */
  onContact: (zone: ZoneDef) => void;
}

const STEP_MS = 140;
type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

interface MonObj { def: FarmMon; st: MonState; spr: Phaser.GameObjects.Image; sh: Phaser.GameObjects.Image }

export class FarmScene extends Phaser.Scene {
  private hooks!: FarmHooks;
  private layers: ZoneLayer[] = [];
  private gates = new Map<number, Phaser.GameObjects.Image>();
  private mons = new Map<string, MonObj>();
  private monStates = new Map<string, MonState>();
  private player!: Phaser.GameObjects.Image;
  private pShadow!: Phaser.GameObjects.Image;
  private partner?: Phaser.GameObjects.Image;
  private partnerShadow?: Phaser.GameObjects.Image;
  private marker!: Phaser.GameObjects.Image;
  private tx = START.x;
  private ty = START.y;
  private dir: Dir = 'right';
  private moving = false;
  private frozen = false;
  private queue: Pt[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() { super('Farm'); }

  create() {
    this.hooks = this.registry.get('hooks') as FarmHooks;
    this.layers = []; this.gates.clear(); this.mons.clear(); this.monStates.clear();
    this.tx = START.x; this.ty = START.y; this.dir = 'right';
    this.moving = false; this.frozen = false; this.queue = [];

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p));
    this.scale.on('resize', () => this.applyView());

    // 各區的灰層＋彩層
    FARM_ZONES.forEach((_, i) => {
      const draws: TileDraw[] = [];
      for (let y = 0; y < MAP_H; y++) {
        for (let x = i * ZONE_W; x < (i + 1) * ZONE_W; x++) draws.push({ key: TILE_KEY[FARM_TILES[y][x]], x: (x - i * ZONE_W) * T, y: y * T });
      }
      this.layers.push(new ZoneLayer(this, i * ZONE_W * T, 0, ZONE_W * T, MAP_H * T, draws));
    });
    // 柵欄門（第 1～4 區入口；第 0 區沒有）
    for (let i = 1; i < FARM_ZONES.length; i++) {
      this.gates.set(i, this.add.image(i * ZONE_W * T + 8, PATH_Y * T + 16, 'woodgate').setOrigin(0.5, 1).setDepth(PATH_Y * T + 16));
    }

    this.marker = this.add.image(0, 0, 'spark').setVisible(false).setDepth(5000);
    this.pShadow = this.add.image(0, 0, 'shadow').setDepth(1);
    this.player = this.add.image(this.tx * T + 8, this.ty * T + 16, 'player_side').setOrigin(0.5, 1);
    this.syncPlayerTexture();
    const partner = this.hooks.save().partner;
    if (partner) {
      this.partnerShadow = this.add.image(0, 0, 'shadow').setDepth(1).setScale(0.8);
      this.partner = this.add.image(this.tx * T + 8, this.ty * T + 16, `mon_${partner}`).setOrigin(0.5, 1).setScale(0.5);
    }

    this.cameras.main.startFollow(this.player, true, 0.2, 0.2);
    this.cameras.main.roundPixels = true;
    this.applyView();
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.refresh(false);
  }

  private applyView() {
    const c = this.cameras.main;
    c.setZoom(view.zoom);
    const mw = MAP_W * T, mh = MAP_H * T;
    c.setBounds(Math.min(0, (mw - VIEW_W) / 2), Math.min(0, (mh - VIEW_H) / 2), Math.max(mw, VIEW_W), Math.max(mh, VIEW_H));
    if (this.player) c.centerOn(this.player.x, this.player.y);
  }

  // ───────── 依存檔同步 ─────────
  refresh(animate: boolean): void {
    const save = this.hooks.save();
    FARM_ZONES.forEach((z, i) => this.layers[i].setColored(zoneColored(z, save), animate));
    for (const [i, g] of [...this.gates]) {
      if (!gateOpen(save, i)) continue;
      this.gates.delete(i); // 先從表裡拿掉，格子馬上可以走
      if (animate) this.tweens.add({ targets: g, alpha: 0, duration: 500, onComplete: () => g.destroy() });
      else g.destroy();
    }
    for (const def of FARM_MONS) {
      const visible = monVisible(def, save);
      const obj = this.mons.get(def.id);
      if (visible && !obj) this.spawnMon(def);
      else if (!visible && obj) this.vanishMon(obj, animate);
    }
  }

  private spawnMon(def: FarmMon) {
    let st = this.monStates.get(def.id);
    if (!st) { st = makeMon({ id: def.id, x: def.x, y: def.y, ai: def.ai, patrol: def.patrol }); this.monStates.set(def.id, st); }
    const sh = this.add.image(st.x * T + 8, st.y * T + 14, 'shadow').setDepth(1);
    const spr = this.add.image(st.x * T + 8, st.y * T + 16, `${emojiKey(def.emoji)}_s`).setOrigin(0.5, 1).setScale(0.625).setDepth(st.y * T + T);
    this.mons.set(def.id, { def, st, spr, sh });
  }

  /** 名字找回來了：先換成彩色圖放大淡出，再消失。 */
  private vanishMon(o: MonObj, animate: boolean) {
    this.mons.delete(o.def.id);
    o.sh.destroy();
    if (!animate) { o.spr.destroy(); return; }
    o.spr.setTexture(emojiKey(o.def.emoji));
    this.tweens.add({ targets: o.spr, scale: 1, alpha: 0, y: o.spr.y - 8, duration: 700, onComplete: () => o.spr.destroy() });
  }

  /** 戰鬥關掉後：解除凍結，怪物暫停幾回合（不會馬上又撞上），再把顏色／柵欄／怪物同步。 */
  resume(): void {
    this.frozen = false;
    for (const st of this.monStates.values()) stunMon(st);
    this.refresh(true);
  }

  debug() {
    return {
      tx: this.tx, ty: this.ty, frozen: this.frozen,
      layerAlpha: this.layers.map((l) => l.colorAlpha),
      gates: [...this.gates.keys()].sort((a, b) => a - b),
      mons: [...this.mons.keys()],
    };
  }

  // ───────── 通行與怪物回合 ─────────
  private gateClosedAt(x: number, y: number): boolean {
    return y === PATH_Y && x % ZONE_W === 0 && this.gates.has(x / ZONE_W);
  }
  private monAt(x: number, y: number): boolean {
    for (const o of this.mons.values()) if (o.st.x === x && o.st.y === y) return true;
    return false;
  }
  private walkable(x: number, y: number): boolean {
    return walkableTile(FARM_TILES[y]?.[x]) && !this.gateClosedAt(x, y) && !this.monAt(x, y);
  }
  private blockedForMonsters(x: number, y: number): boolean {
    return !walkableTile(FARM_TILES[y]?.[x]) || this.gateClosedAt(x, y);
  }

  /** 主角剛走一步，輪到怪物（同步回合制，重用一代的規則）。回傳怪物移動動畫與碰到主角的怪物。 */
  private monsterTurn(): { done: Promise<void>; contact?: FarmMon } {
    const live = [...this.mons.values()];
    if (!live.length) return { done: Promise.resolve() };
    const res = stepMonsters(live.map((o) => o.st), { x: this.tx, y: this.ty }, (x, y) => this.blockedForMonsters(x, y));
    const tweens: Promise<void>[] = [];
    for (const mv of res.moves) {
      const o = this.mons.get(mv.id)!;
      o.spr.setDepth(mv.to.y * T + T);
      tweens.push(new Promise<void>((r) => this.tweens.add({ targets: o.spr, x: mv.to.x * T + 8, y: mv.to.y * T + 16, duration: STEP_MS, ease: 'Linear', onComplete: () => r() })));
      this.tweens.add({ targets: o.sh, x: mv.to.x * T + 8, y: mv.to.y * T + 14, duration: STEP_MS, ease: 'Linear' });
    }
    return { done: Promise.all(tweens).then(() => undefined), contact: res.contact ? this.mons.get(res.contact)?.def : undefined };
  }

  private async run() {
    if (this.moving) return;
    this.moving = true;
    try {
      while (this.queue.length && !this.frozen) {
        const n = this.queue.shift()!;
        if (!this.walkable(n.x, n.y)) { this.queue = []; break; }
        this.dir = n.x > this.tx ? 'right' : n.x < this.tx ? 'left' : n.y > this.ty ? 'down' : 'up';
        this.syncPlayerTexture();
        const prev = { x: this.tx, y: this.ty };
        this.tx = n.x; this.ty = n.y;
        if (this.partner) this.tweens.add({ targets: this.partner, x: prev.x * T + 8, y: prev.y * T + 16, duration: STEP_MS, ease: 'Linear' });
        const mt = this.monsterTurn();
        await Promise.all([
          new Promise<void>((r) => this.tweens.add({ targets: this.player, x: n.x * T + 8, y: n.y * T + 16, duration: STEP_MS, ease: 'Linear', onComplete: () => r() })),
          mt.done,
        ]);
        if (mt.contact) { this.queue = []; this.contact(mt.contact); break; }
      }
    } finally {
      this.moving = false;
    }
  }

  private contact(def: FarmMon) {
    this.frozen = true;
    this.queue = [];
    this.hooks.onContact(zoneOfMon(def));
  }

  // ───────── 輸入 ─────────
  private onTap(p: Phaser.Input.Pointer) {
    if (this.frozen) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const x = Math.floor(w.x / T), y = Math.floor(w.y / T);
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const onMon = this.monAt(x, y);
    if (!onMon && !this.walkable(x, y)) return;
    const path = findPath({ x: this.tx, y: this.ty }, onMon ? (cx, cy) => Math.abs(cx - x) + Math.abs(cy - y) === 1 : (cx, cy) => cx === x && cy === y, (cx, cy) => this.walkable(cx, cy));
    if (!path) return;
    this.marker.setPosition(x * T + 8, y * T + 8).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, alpha: 0, duration: 600, onComplete: () => this.marker.setVisible(false) });
    this.queue = path;
    void this.run();
  }

  private syncPlayerTexture() {
    if (this.dir === 'down') this.player.setTexture('player_down').setFlipX(false);
    else if (this.dir === 'up') this.player.setTexture('player_up').setFlipX(false);
    else this.player.setTexture('player_side').setFlipX(this.dir === 'left');
  }

  update() {
    this.player.setDepth(this.player.y);
    this.pShadow.setPosition(this.player.x, this.player.y - 2);
    if (this.partner && this.partnerShadow) {
      this.partner.setDepth(this.partner.y - 0.5);
      this.partnerShadow.setPosition(this.partner.x, this.partner.y - 2);
    }
    if (this.moving || this.frozen) return;
    let d: Dir | undefined;
    if (this.cursors.left.isDown || this.wasd.A.isDown) d = 'left';
    else if (this.cursors.right.isDown || this.wasd.D.isDown) d = 'right';
    else if (this.cursors.up.isDown || this.wasd.W.isDown) d = 'up';
    else if (this.cursors.down.isDown || this.wasd.S.isDown) d = 'down';
    if (!d) return;
    const [dx, dy] = DIRS[d];
    this.dir = d;
    this.syncPlayerTexture();
    const nx = this.tx + dx, ny = this.ty + dy;
    if (this.walkable(nx, ny)) { this.queue = [{ x: nx, y: ny }]; void this.run(); }
  }
}
```

- [ ] **Step 4: 寫** `src/v2/ui/stage.ts`

```ts
// 建立 Phaser 遊戲並讓畫布貼合視窗（做法同一代 src/main.ts：畫布解析度 = 邏輯 × 整數倍率，顯示大小用 CSS 精確等比例）。
import Phaser from 'phaser';
import { VIEW_H, VIEW_W, computeFit, computeZoom, view } from '../../core/view';
import { BootScene } from '../scenes/Boot';
import { FarmScene } from '../scenes/Farm';
import type { FarmHooks } from '../scenes/Farm';

export interface Stage { game: Phaser.Game; farm: () => FarmScene; dispose: () => void }

export function mountStage(parent: HTMLElement, hooks: FarmHooks): Stage {
  view.zoom = computeZoom();
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: VIEW_W * view.zoom, height: VIEW_H * view.zoom, backgroundColor: '#1d1630',
    pixelArt: true, roundPixels: true, antialias: false, disableContextMenu: true,
    scale: { mode: Phaser.Scale.NONE }, input: { touch: { capture: true } },
    render: { preserveDrawingBuffer: true }, // 煙霧測試要從畫布讀像素
    scene: [],
  });
  game.registry.set('hooks', hooks);
  game.scene.add('Farm', FarmScene, false);
  game.scene.add('Boot', BootScene, true);

  const applyFit = () => {
    const f = computeFit();
    view.fit = f;
    const cv = game.canvas;
    if (!cv) return;
    cv.style.width = Math.floor(VIEW_W * f) + 'px';
    cv.style.height = Math.floor(VIEW_H * f) + 'px';
    cv.style.imageRendering = Number.isInteger(f) ? 'pixelated' : 'auto';
    game.scale.refresh();
  };
  applyFit();
  let t: number | undefined;
  const onResize = () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      const z = computeZoom();
      if (z !== view.zoom || game.scale.width !== VIEW_W * z) { view.zoom = z; game.scale.resize(VIEW_W * z, VIEW_H * z); }
      applyFit();
    }, 80);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  return {
    game,
    farm: () => game.scene.getScene('Farm') as FarmScene,
    dispose: () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      game.destroy(true);
    },
  };
}
```

- [ ] **Step 5: 在 `src/v2/main.ts` 加開發入口 `?explore=1`**

加 import：

```ts
import { mountStage } from './ui/stage';
```

在檔案最後的啟動分支，`?spike=fade` 之後、`!save.partner` 之前加一個分支：

```ts
const exploreDev = new URLSearchParams(location.search).get('explore') === '1';
// …
if (new URLSearchParams(location.search).get('spike') === 'fade') runFadeSpike(app);
else if (exploreDev && save.partner) {
  // 開發入口（Task 4 會換成正式流程）：把碰到的區 id 記在 window.__contact
  const stage = mountStage(app, { save: () => save, onContact: (z) => { (window as any).__contact = z.id; } });
  (window as any).__v2 = { stage, farm: () => stage.farm(), setSave: (s: SaveV2) => { save = s; } };
} else if (!save.partner) showPartner();
else if (devZone) startZone(devZone);
else showMenu();
```

（`exploreDev` 常數放在 `devZone` 附近即可；`SaveV2` 型別已在檔案頂端 import。）

同時在 `src/v2/style.css` 加：

```css
.v2-stage { position:fixed; inset:0; display:flex; justify-content:center; align-items:center; background:#1d1630; }
.v2-stage canvas { display:block; touch-action:none; }
```

並把 `mountStage` 的 `parent` 改成這個 class 的容器：在 `?explore=1` 分支裡先 `const holder = document.createElement('div'); holder.className = 'v2-stage'; app.replaceChildren(holder);` 再 `mountStage(holder, …)`。

- [ ] **Step 6: 型別檢查、全部測試、建置**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: 全部通過

- [ ] **Step 7: 瀏覽器煙霧測試（一次性腳本，放 scratchpad，不進 repo）**

啟動 dev server（`npx vite --port 5199`，輪詢等到網址回 200）。playwright-core + 系統 Edge/Chrome（參考 `tests/e2e/play.mjs` 啟動方式）。每次測試前在 `localStorage` 寫入 `zhuyin-adventure-save-v2` = `{"v":2,"partner":"momo","found":[],"named":[],"done":[]}`，開 `http://localhost:5199/v2/index.html?explore=1`，等 1500ms，用 `window.__v2.farm().debug()` 讀狀態。預期：

1. 剛進場：`layerAlpha` 是 5 個 0；`gates` 是 `[1,2,3,4]`；`mons` 有 10 個 id（`horse1`、`mom1`、`horse2`、`dad1`、`eight1`、`pull1`、`scarf1`、`crawl1`、`hair1`、`boss`）；`tx=1,ty=7`；沒有 pageerror。
2. 灰色像素：畫布縮放比 `s = canvas.width / 320`。取邏輯座標 `x 16..40、y 56..70`（第 1～2 欄、第 3 列的草地，畫面上方有 8px 空邊所以對應地圖 y 48..62）的平均色，`max(|r-g|,|g-b|) <= 3`。
3. 變彩色像素：在頁面裡執行 `__v2.setSave({v:2,partner:'momo',found:[],named:['horse1'],done:['gate']}); __v2.farm().refresh(false)`，再取同一塊平均色 → `g > r + 30` 且 `g > b + 30`；`debug().layerAlpha[0] === 1`；`gates` 變成 `[2,3,4]`；`mons` 不再有 `horse1`。
4. 走路碰怪物：重新載入（存檔回到全空），`page.keyboard.down('ArrowRight')` 按住，最多 8 秒內 `window.__contact` 要變成 `'gate'`；此時 `debug().frozen === true`、`tx` 在 4..6 之間；放開按鍵。
5. 點擊走路：重新載入，對畫布點到「右邊第 3 格」（計算：`cam = farm().cameras.main`，目標格 (4,7) 的世界座標 `(4*16+8, 7*16+8)`，螢幕座標 = `canvasRect.left + (wx - cam.worldView.x) * canvasRect.width / 320`、`top` 同理用 `worldView.y` 與 `canvasRect.height / 240`），1500ms 內 `tx===4 && ty===7`，且 `window.__contact` 還沒設。
6. 柵欄門擋路：重新載入，用 `__v2.farm()` 無法傳送，所以把存檔設成 `named:['horse1']` 但 `done:[]`（只名字找回、區沒完成），refresh 後 `gates` 仍是 `[1,2,3,4]`；按住 ArrowRight 直到 `tx` 不再增加，`tx` 應停在 7（x=8 的柵欄門前一格，`ty===7`）。

**若灰色像素或變彩色像素不符，或走路卡住，回報 BLOCKED 附實際讀值。**結束後停掉 dev server。

- [ ] **Step 8: Commit**

```bash
git add src/v2/gfx/textures.ts src/v2/scenes/Boot.ts src/v2/scenes/Farm.ts src/v2/ui/stage.ts src/v2/main.ts src/v2/style.css
git commit -m "二代：Phaser 探索場景（走路、怪物巡邏追擊、柵欄門、灰白變彩色）

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

回報時請附 Step 7 各項實際讀到的數值，以及你有沒有調整任何貼圖 key（例如 `woodgate` 外觀不合適時）。

---

### Task 4: 正式流程：探索 → 戰鬥疊層 → 回到地圖

**Files:**
- Modify: `src/v2/main.ts`
- Modify: `src/v2/style.css`

**Interfaces:**
- Consumes: `mountStage`、`Stage`（`src/v2/ui/stage.ts`）；`FarmHooks`、`FarmScene.resume()`／`refresh()`／`debug()`；`mountBattle(root, opts): () => void`、`BattleResult`（`src/v2/ui/battleUi.ts`，`opts = { zone, partner, found, onEnd }`）；`applyBattleResult`、`photoPieces`（`src/v2/core/progress.ts`）；`saveV2`、`loadV2`、`defaultStorage`（`src/v2/core/save.ts`）；`FARM_ZONES`。
- Produces: 有夥伴存檔時預設進探索地圖；碰到怪物開戰鬥疊層；`?menu=1` 保留計畫 1 的區域選單（開發／除錯用）；`?zone=<id>` 保留（直接進該區戰鬥，沒有地圖）。

- [ ] **Step 1: 加 CSS** 到 `src/v2/style.css`（Task 3 的 `.v2-stage` 已在）

```css
.v2-hud { position:fixed; top:8px; left:8px; z-index:5; background:rgba(0,0,0,.55); color:#fff6dc; padding:4px 10px; border-radius:10px; font-size:15px; pointer-events:none; }
.v2-overlay { position:fixed; inset:0; z-index:10; background:var(--bg); overflow:auto; padding:10px 14px 40px; }
.v2-overlay-in { max-width:760px; margin:0 auto; }
```

- [ ] **Step 2: 改 `src/v2/main.ts`**

(a) 新增 `startExplore()`（放在 `startZone` 後面）：

```ts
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
```

(b) `choose(id)` 結尾的 `showMenu()` 改成 `startExplore()`。

(c) 最後的啟動分支改成：

```ts
const params = new URLSearchParams(location.search);
const devZone = FARM_ZONES.find((z) => z.id === params.get('zone'));
if (params.get('spike') === 'fade') runFadeSpike(app);
else if (!save.partner) showPartner();
else if (devZone) startZone(devZone);
else if (params.get('menu') === '1') showMenu();
else startExplore();
```

（原本的 `dev`、`devZone`、`exploreDev` 常數與 `?explore=1` 分支刪掉，上面這段取代它們。）

要 import：`Stage`（`import type { Stage } from './ui/stage'`）。

- [ ] **Step 3: 型別檢查、全部測試、建置**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: 全部通過

- [ ] **Step 4: 瀏覽器煙霧測試（一次性腳本，放 scratchpad，不進 repo）**

同 Task 3 的做法啟動與連線。測試前寫入 `zhuyin-adventure-save-v2` = `{"v":2,"partner":"momo","found":[],"named":[],"done":[]}`，並確認一代 key `zhuyin-adventure-save-v1` 沒有。開 `http://localhost:5199/v2/index.html`（不帶參數）。預期：

1. 直接是探索地圖（有 `canvas`、`.v2-hud` 文字含「全家福 0 / 4」），`.v2-overlay` 是 `hidden`。
2. 按住 ArrowRight，最多 8 秒內 `.v2-overlay` 變成可見（不是 hidden），裡面有戰鬥畫面；放開按鍵。`__v2.farm().debug().frozen === true`。
3. 戰鬥：用 `tests` 無法重用計畫 1 的腳本，請讀 `src/v2/ui/battleUi.ts` 的 `data-r` 選擇器自己寫——村口的韻母 ㄚ 已放好，只要點聲母卡 ㄇ、按「拼！」，會觸發名字暴擊「馬」。等 `.v2-monster` 出現 `named` 之類的結果狀態（以實際 class 為準）。
4. 點「← 回農莊」：`.v2-overlay` 回到 hidden；`debug().frozen === false`；2000ms 內 `debug().layerAlpha[0] >= 0.99`、`debug().gates` 變 `[2,3,4]`、`debug().mons` 沒有 `horse1`；`__v2.getSave()` 的 `named` 含 `horse1`、`done` 含 `gate`；`.v2-hud` 仍是「全家福 0 / 4」。
5. **沒有按「拼」就直接點「← 回農莊」也要能回到地圖**（重新載入、再碰一次怪物後直接點回農莊）：`frozen === false`、可以再走動（按 ArrowLeft 後 `tx` 變小）、`layerAlpha[0]` 仍是 0（沒找回名字不變色）；剛回來的 3 步內不會又立刻進戰鬥。
6. `localStorage` 的一代 key `zhuyin-adventure-save-v1` 全程是 `null`；沒有 pageerror。
7. `?menu=1` 仍顯示計畫 1 的區域選單；`?zone=gate` 仍直接進村口戰鬥。

**若第 4 或第 5 項不成立（地圖鎖死、沒變色），回報 BLOCKED 附實際狀態。**

- [ ] **Step 5: Commit**

```bash
git add src/v2/main.ts src/v2/style.css
git commit -m "二代：探索地圖接上戰鬥疊層，打完該區恢復彩色並開下一道柵欄門

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: 收尾：刪掉實驗頁、文件、完整驗證

**Files:**
- Delete: `src/v2/dev/fadeSpike.ts`（整個 `src/v2/dev/` 資料夾）
- Modify: `src/v2/main.ts`（拿掉 `runFadeSpike` 的 import 與 `?spike=fade` 分支）
- Modify: `AGENTS.md`

- [ ] **Step 1: 刪除實驗頁**

```bash
git rm src/v2/dev/fadeSpike.ts
```

在 `src/v2/main.ts` 刪掉 `import { runFadeSpike } ...` 與 `if (params.get('spike') === 'fade') runFadeSpike(app);` 那個分支（把 `else if (!save.partner)` 改成 `if (!save.partner)`）。

- [ ] **Step 2: 更新 `AGENTS.md`**

找到以「- 二代（拼音，進行中）」開頭的那一條，做三處修改：
1. 把「探索地圖、灰白變彩色、怪物外型尚未做（下一份計畫）。」換成：「探索地圖（Phaser）：`scenes/Boot`、`scenes/Farm`（走路、怪物巡邏追擊重用一代 `src/core/monsters.ts`、柵欄門、碰到怪物進該區戰鬥）、`ui/stage`（建遊戲、畫布貼合視窗）；地圖與怪物擺放在 `data/farmMap`（40×14，五區各 8 格寬，區間圍牆缺口在主路 y=7，放柵欄門，前一區完成才開），純邏輯在 `core/explore`（`gateOpen`／`zoneColored`／`monVisible`／`findPath`）。灰白變彩色：每區兩層 RenderTexture（灰層在下、彩層在上，彩層 alpha 0→1），灰色貼圖由 `gfx/grey` 的 canvas 像素運算預先產生（`gfx/zoneLayers`），不依賴 WebGL 後製；名字全部找回才變彩色，逃走就維持灰色。戰鬥仍是計畫 1 的 DOM 畫面，以 `.v2-overlay` 疊在 Phaser 畫布上，關閉時一定要呼叫 `FarmScene.resume()`（碰到怪物時場景被凍結）。怪物外型目前是 emoji 畫成 canvas 貼圖（暫代，像素圖尚未做）。」
2. 把標題裡的「（拼音，進行中）」保留。
3. 網址參數那一句補上：`?menu=1` 回到計畫 1 的區域選單（開發除錯用）；有夥伴存檔時預設進探索地圖。

- [ ] **Step 3: 完整驗證**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: 全部通過（`npm test` 若出現「1 個 Unhandled Error」且測試數變少，重跑）。確認 `dist/v2/index.html` 存在。

- [ ] **Step 4: Commit**

```bash
git add AGENTS.md src/v2/main.ts
git commit -m "文件：二代探索地圖結構；移除灰白變彩色實驗頁

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

## Self-Review

**1. 設計文件對照**
- 第 6 節「灰白變彩色，技術未驗證」→ Task 1 實驗並在真實瀏覽器驗證；Task 3 Step 7 第 2、3 項在正式場景再驗一次。
- 第 4 節「怪物是地圖上看得見的灰色剪影，會巡邏、追擊，走近進入戰鬥」→ Task 2 擺放、Task 3 `stepMonsters`＋剪影貼圖。
- 第 4 節「一區處理完才解鎖下一區出口」→ `gateOpen` 與柵欄門（Task 2、3）；「已完成的區可以重打」→ 逃走的怪物留在地圖上，碰到會再進該區戰鬥。
- 「名字找回，附近恢復顏色；逃走維持灰色」→ `zoneColored`（名字全找回才變色）。
- 「農舍牆上的全家福多一塊」→ 本計畫只做 HUD 的「全家福 N / 4」（`photoPieces`），**牆上的畫框圖沒做**（列為後續）。
- 第 5 節聲音、第 3 節戰鬥規則：沿用計畫 1，本計畫沒改。

**2. 本計畫刻意沒做（之後再說）**
- 怪物像素圖（目前 emoji 暫代，風險 R6）。
- 農舍牆上的全家福畫框、頭目戰的過場。
- 第二區（聲調等）。
- 探索地圖的背景音樂／音效。

**3. 型別一致性檢查**
`ensureGrey(scene, key, darken?, suffix?)`（Task 1）在 Task 3 `textures.ts` 以 `(scene, key, 0.35, '_s')` 呼叫，剪影 key `emojiKey(e) + '_s'` 與 `Farm.spawnMon` 一致；`ZoneLayer`／`TileDraw` 在 Task 3 `Farm.ts` 的用法與 Task 1 定義一致；`FarmHooks`、`Stage`、`mountStage` 在 Task 3 定義、Task 4 使用一致；`FarmMon.id === 'boss'` 在 Task 2 的 `monVisible` 靠 `m.boss` 判斷。`player_*` 貼圖 key 已對照一代 `sprites.ts`（`player_down`／`player_up`／`player_side`）。

**4. 已知的未驗證項目（實作時會暴露）**
- emoji 在 canvas 的繪製依平台字型而定，剪影後可能略糊；若 `8️⃣`（按鍵 emoji）畫不出來，改成別的 emoji 並同步 `farmMap.ts`。
- `woodgate` 貼圖當柵欄門的外觀要看實際畫面是否合適，不合適可換成一代其他貼圖 key。
- 無頭 Edge 的渲染器可能是 Canvas 而非 WebGL；兩者都要能通過 Task 1 的像素驗證。
