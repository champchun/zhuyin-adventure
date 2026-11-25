# 二代農莊鎮：聖劍傳說風格像素畫 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** 把二代農莊鎮探索畫面的素材（地形、柵欄門、玩家、夥伴、怪物）換成超任《聖劍傳說 2》風格的 16-bit 像素畫。戰鬥疊層、遊戲邏輯、存檔都不動。

**Architecture:** 新增二代專用繪圖模組 `src/v2/gfx/pixelArt.ts`：用「調色盤＋文字點陣圖」逐格畫素材，轉成 Phaser 貼圖（key 一律以 `v2_` 開頭，不覆蓋一代的 key）。灰白變彩色沿用 Task 1 的 `ensureGrey`（彩色貼圖照畫，灰色由 canvas 去色產生）。

**Tech Stack:** TypeScript、Phaser 3、Vitest（node，無 DOM）。

## Global Constraints

- 只改 `src/v2/`、`tests/v2/`；一代（`src/` 其他）完全不動；不跑 e2e。
- 格子 16×16 像素，畫面邏輯尺寸與縮放不變。
- 風格：飽和色彩；每種材質 3～4 階明暗（亮部、基色、暗部、輪廓）；輪廓用該色的深色，**不用純黑 #000**；光源在左上。
- 草地至少 4 種變化格（拼起來不重複）；樹冠圓潤有受光面；小路有碎石並與草地有邊緣過渡。
- 角色與怪物 Q 版（頭大身小），眼睛白底黑瞳或黑點有高光。
- 玩家 16×24、夥伴與怪物 16×16～24×24；腳底對齊格子底部（原點 0.5,1）。
- 純函式（調色盤解析、點陣圖驗證）要有 Vitest 測試；畫到 canvas 的部分不在 node 測，改用瀏覽器截圖檢查。
- Commit 訊息用繁體中文，結尾 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`；只做本地 commit，不 push。
- 截圖用 Playwright（playwright-core + 系統 Edge，腳本放 scratchpad，不進 repo），存成 PNG 並在回報中給出完整路徑。

---

### Task 1: 像素繪圖模組與地形、柵欄門

**Files:**
- Create: `src/v2/gfx/pixelArt.ts`、`src/v2/gfx/terrainArt.ts`、`tests/v2/pixelArt.test.ts`
- Modify: `src/v2/data/farmMap.ts`（`TILE_KEY` 改指向新貼圖 key，並讓同種地形可有變化格）、`src/v2/gfx/textures.ts`、`src/v2/scenes/Farm.ts`（柵欄門改用新貼圖）、必要時調整 `tests/v2/farmMap.test.ts`

**Interfaces:**
- Produces（`pixelArt.ts`）：
  - `parsePixels(rows: string[], palette: Record<string,string>): (string|null)[][]`：每個字元查調色盤，`.` 為透明（null）；字元不在調色盤或各列長度不一致時 throw。
  - `drawPixels(scene: Phaser.Scene, key: string, rows: string[], palette: Record<string,string>): string`：畫到 canvas 並加入貼圖（已存在就略過），回傳 key。
  - 調色盤色碼用 `#rrggbb`。
- Produces（`terrainArt.ts`）：`prepareTerrain(scene): void` 產生所有 `v2_` 地形貼圖：`v2_grass_0..3`、`v2_flower`、`v2_tree`、`v2_path`、`v2_dirt`、`v2_water`、`v2_roof`、`v2_wall`、`v2_door`、`v2_gate`（柵欄門，一格寬，站在格子底部）。
- 地圖仍以 `TILE_KEY` 字元查貼圖；草地變化由場景依格子座標決定（例如 `(x*7+y*13)%4`），變化規則寫成純函式 `grassVariant(x,y): number` 放在 `farmMap.ts` 並測試其回傳值在 0..3 且同座標穩定。

- [ ] **Step 1:** 寫 `tests/v2/pixelArt.test.ts`（parsePixels 正常、透明、未知字元 throw、列長不一致 throw；`grassVariant` 範圍與穩定性），確認失敗。
- [ ] **Step 2:** 實作 `pixelArt.ts` 與 `grassVariant`，測試通過。
- [ ] **Step 3:** 在 `terrainArt.ts` 逐格畫出上述地形（16×16 文字點陣圖）；`textures.ts` 的 `prepareFarmTextures` 呼叫 `prepareTerrain`，灰色版用 `ensureGrey` 為每個新地形 key 產生。
- [ ] **Step 4:** `farmMap.ts` 的 `TILE_KEY` 與 `Farm.ts` 改用新 key（草地用 `grassVariant`），柵欄門換 `v2_gate`；`tsc`、`npm test`、`npm run build` 全過。
- [ ] **Step 5:** 用 Playwright 截圖：(a) 剛開始的灰色全地圖；(b) 存檔設為第一區已完成後的彩色畫面（放大 3 倍，涵蓋村口到馬廄）。回報截圖路徑，並自評風格（草、樹、路、柵欄門各一句）。
- [ ] **Step 6:** Commit。

### Task 2: 玩家與夥伴

**Files:**
- Create: `src/v2/gfx/characterArt.ts`
- Modify: `src/v2/gfx/textures.ts`、`src/v2/scenes/Farm.ts`

**Interfaces:**
- Consumes: Task 1 的 `drawPixels`。
- Produces: `prepareCharacters(scene): void`，貼圖 `v2_player_{down,up,side}_{0,1}`（16×24，`_0` 站、`_1` 走）；夥伴 `v2_partner_{bobo,momo,popo}`（16×16；種類取自一代 `mon_bobo|momo|popo` 的外型特徵：看一代 `src/gfx/monsterArt.ts` 對應怪的顏色與特徵，畫成 Q 版）。`Farm.ts` 走路時在 `_0`/`_1` 之間交替，停下回到 `_0`；側面向左用 flipX。

- [ ] **Step 1:** 畫玩家（頭大、有髮色與衣服、4 方向中的 down/up/side）與三種夥伴。
- [ ] **Step 2:** `Farm.ts` 換貼圖並加走路動畫（每步交替一次）；影子沿用一代 `shadow`。
- [ ] **Step 3:** `tsc`、`npm test`、`npm run build` 全過；截圖：玩家往右走中、往上走中、夥伴跟隨（放大 3 倍）。
- [ ] **Step 4:** Commit。

### Task 3: 怪物

**Files:**
- Create: `src/v2/gfx/monsterArt2.ts`
- Modify: `src/v2/data/farmMap.ts`（`FarmMon` 的 `emoji` 改成 `art`，值為貼圖 key，如 `v2_mon_horse`）、`src/v2/gfx/textures.ts`、`src/v2/scenes/Farm.ts`、相關測試

**Interfaces:**
- Produces: `prepareMonsters(scene): void`，貼圖 `v2_mon_horse`（馬）、`v2_mon_mom`（媽媽）、`v2_mon_dad`（爸爸）、`v2_mon_eight`（８）、`v2_mon_carrot`（紅蘿蔔，拔）、`v2_mon_scarf`（圍巾，帕）、`v2_mon_worm`（毛毛蟲，爬）、`v2_mon_hair`（頭髮，髮）、`v2_mon_boss`（霧團頭目，較大 24×24）。對應 `farmMap.ts` 的 10 隻（horse1/horse2 共用馬）。深灰剪影 `_s` 版由 `ensureGrey(scene, key, 0.35, '_s')` 產生，彩色版在被叫出名字時顯示（沿用現有邏輯）。
- 怪物要有可愛表情（眼睛＋小嘴），輪廓粗而清楚，剪影也要能分辨是誰。

- [ ] **Step 1:** 畫 9 種怪物，改資料與場景（`def.emoji` → `def.art`），移除 emoji 貼圖程式（`emojiTexture`、`emojiKey` 若無他處使用就刪）。
- [ ] **Step 2:** `tsc`、`npm test`、`npm run build` 全過；截圖：全部怪物灰色剪影的樣子（把每區顯示出來）、以及彩色版並排的一張總覽圖（放大 4 倍）。
- [ ] **Step 3:** 更新 AGENTS.md 二代條目（一句：素材為 `src/v2/gfx` 的點陣圖調色盤程式繪圖，key 以 `v2_` 開頭）。Commit。
