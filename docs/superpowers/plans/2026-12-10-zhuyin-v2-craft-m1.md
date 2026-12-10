# 二代注音合成解謎 里程碑 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development.

**Goal:** 把二代從「回合制拼音戰鬥」改成「注音合成解謎」：農莊鎮上有三位擋路者，孩子在合成台拼音節得到物品，放進背包，對擋路者使用物品解開。設計見 `docs/superpowers/specs/2026-12-10-zhuyin-v2-craft-design.md`。

**Architecture:** 純邏輯（配方、合成、背包、障礙）放在 `src/v2/core` 與 `src/v2/data`，可用 Vitest 測；Phaser `Farm` 場景只負責走路與偵測互動；合成台、背包、配方表、使用物品面板是 DOM 疊層（沿用 `.v2-overlay`）。像素素材沿用 `gfx/pixelArt.ts`。

**Tech Stack:** TypeScript、Phaser 3、Vite、Vitest。

## Global Constraints

- 只改 `src/v2/`、`tests/v2/`、文件；一代程式與一代存檔 key 完全不動（二代可 import 一代 `src/data/symbols` 唯讀取符號清單）。存檔 key 仍是 `zhuyin-adventure-save-v2`。
- 沒有失敗懲罰：不扣血、不扣錢、不重來；物品使用後**不消耗**。
- 一個音節一樣物品，名稱＝`SYLLABLES[key].word`；不教聲調。
- 所有注音符號一開始就能放進合成台；能做出什麼由配方是否解鎖決定。
- 沒有經使用者驗證的音檔（`VERIFIED_SYLLABLES` 目前為空）時，一律降級成顯示符號；不得把未驗證的 TTS 當標準單音。
- 畫面風格維持聖劍傳說式 16-bit 像素畫：3～4 階明暗、深色輪廓、不用純黑 #000；貼圖 key 以 `v2_` 開頭。
- 每個擋路者的互動要保證成對：開疊層就凍結場景，關閉一定 `resume()`。
- Commit 訊息繁體中文，結尾 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`；只做本地 commit，不 push；不跑 e2e；每個任務結束時 `tsc`、`npm test`、`npm run build` 都要過。
- 截圖用 Playwright（playwright-core＋系統 Edge，腳本放 scratchpad，不進 repo）。

## 里程碑 1 的內容（固定值，所有任務共用）

| 擋路者 | id | 位置 | 狀況 | need（音節） | 物品 | 解鎖方式 | 恢復顏色的區域 |
|---|---|---|---|---|---|---|---|
| 猜拳小孩 | `ob_rps` | (8,7) | 伸出拳頭＝石頭 | `ㄅㄨ` | 布 | 起始配方 | 區 0 |
| 落葉堆 | `ob_leaves` | (16,7) | 輕輕的落葉堆住路 | `ㄈㄥ` | 風 | 通過 `ob_rps` 後解鎖 | 區 1 |
| 木柵欄 | `ob_fence` | (24,7) | 乾乾的木柵欄 | `ㄏㄨㄛ` | 火 | 通過 `ob_leaves` 後解鎖 | 區 2、3、4（最後一個，區 3、4 一起恢復） |

地圖沿用 40×14（五區各 8 格寬，區間樹牆缺口在主路 y=7）。原本四道柵欄門：x=8、16、24 換成上面三個擋路者（站在缺口格，擋路）；x=32 的那一道拿掉（缺口常開）。擋路者通過後消失，缺口通行。

---

### Task 1: 配方、合成、背包、障礙的純邏輯與資料

**Files:**
- Modify: `src/v2/data/syllables.ts`（加 `ㄈㄥ`→風 file `feng`、`ㄏㄨㄛ`→火 file `huo`；更新檔頭註解）、`src/v2/core/save.ts`（新增欄位，見下）
- Create: `src/v2/data/recipes.ts`、`src/v2/data/obstacles.ts`、`src/v2/core/craft.ts`、`src/v2/core/inventory.ts`、`src/v2/core/obstacle.ts`
- Test: `tests/v2/craft.test.ts`、`tests/v2/inventory.test.ts`、`tests/v2/obstacle.test.ts`、`tests/v2/recipes.test.ts`、擴充 `tests/v2/save.test.ts`

**Interfaces（Produces，後續任務依賴，名稱型別請照用）：**

```ts
// save.ts：SaveV2 新增（舊欄位 named/done/found 本任務先保留，Task 2 才移除）
items: string[];   // 持有物品，用音節 key（如 'ㄅㄨ'），不重複
solved: string[];  // 已通過的障礙 id
// newSaveV2()、loadV2() 補預設 []、過濾非字串；舊存檔缺欄位要補 []

// data/recipes.ts
export interface Recipe { syllable: string; icon: string; hint: string; unlockedBy?: string } // unlockedBy = 障礙 id，該障礙 solved 後才解鎖；缺省＝起始配方
export const RECIPES: Record<string, Recipe>;   // 鍵＝音節 key：ㄅㄨ、ㄈㄥ、ㄏㄨㄛ
export const recipeUnlocked: (save: SaveV2, syllable: string) => boolean;

// data/obstacles.ts
export type ObstacleKind = 'rps' | 'leaves' | 'fence';
export interface Obstacle { id: string; kind: ObstacleKind; x: number; y: number; need: string; icon: string; intro: string; clue: string; done: string; colors: number[] }
export const OBSTACLES: Obstacle[];             // 上表三個；intro＝互動時的台詞、clue＝拿錯東西時的線索、done＝通過時的台詞、colors＝恢復顏色的區索引

// core/craft.ts
export type CraftResult =
  | { kind: 'invalid'; key: string; note: string }       // 不是音節，note 用 syllable.ts 的 invalidNote
  | { kind: 'locked'; key: string }                      // 有效音節但配方未解鎖
  | { kind: 'made'; key: string; word: string; save: SaveV2; isNew: boolean }; // 已有的物品再做一次 isNew=false，save 的 items 不重複
export function craft(save: SaveV2, parts: Parts): CraftResult;
// 合成台格子的純狀態（不依賴 ZoneDef）
export type CraftSlots = { c: string | null; m: string | null; v: string | null };
export const emptySlots: () => CraftSlots;
export function place(s: CraftSlots, k: 'c'|'m'|'v', sym: string): CraftSlots; // 只接受該格允許的符號
export function clearSlot(s: CraftSlots, k: 'c'|'m'|'v'): CraftSlots;
export const canCraft: (s: CraftSlots) => boolean;     // c 與 v 都有
export const slotParts: (s: CraftSlots) => Parts | null;
export const CRAFT_HAND: { c: string[]; m: string[]; v: string[] }; // 全部符號：c＝21 個聲母、m＝ㄧㄨㄩ、v＝16 個韻母（從 src/data/symbols 的 CONSONANTS/VOWELS 取，唯讀）

// core/inventory.ts
export const hasItem: (save: SaveV2, id: string) => boolean;
export const addItem: (save: SaveV2, id: string) => SaveV2;   // 不重複、不可變
export const itemList: (save: SaveV2) => { id: string; word: string }[];

// core/obstacle.ts
export const isSolved: (save: SaveV2, id: string) => boolean;
export function tryUse(ob: Obstacle, itemId: string): { ok: boolean; clue?: string };
export const solve: (save: SaveV2, id: string) => SaveV2;     // 不重複
export const obstacleById: (id: string) => Obstacle;
export const zoneColored: (save: SaveV2, zoneIndex: number) => boolean; // 該區在某障礙的 colors 內且該障礙已 solved
export const activeObstacles: (save: SaveV2) => Obstacle[];   // 尚未 solved 的
```

- [ ] **Step 1:** 寫測試（紅）：craft 的三種結果、重複合成 `isNew=false` 且 items 不重複、`place` 只接受允許符號、`tryUse` 對／錯（錯回 clue）、`recipes` 每個配方的音節都存在於 `SYLLABLES`、`recipeUnlocked`（起始配方、依障礙 solved 解鎖）、`zoneColored`（含最後一個障礙讓區 2、3、4 一起變彩色）、save 新欄位（缺欄位補預設、壞資料過濾；仍鎖住只讀一代 key）。
- [ ] **Step 2:** 實作資料與純邏輯至全部通過。台詞字串：intro/clue/done 各用一兩句孩子看得懂的繁體中文（例如猜拳小孩：intro「我出石頭！你想過去，就拿東西贏我！」、clue「石頭怕什麼？能把石頭包起來的東西呢？」、done「哇，你出布，我輸了！過吧！」；落葉堆與木柵欄也各寫三句，內容對應風吹得動輕的東西、火燒得掉乾的東西）；配方 `hint`（例如「能包住石頭的東西」「能把輕輕的東西吹走」「能把乾乾的東西燒掉」）。
- [ ] **Step 3:** `tsc`、`npm test`、`npm run build` 全過。Commit。

---

### Task 2: 場景改造——移除戰鬥與怪物，加入擋路者

**Files:**
- Delete：`src/v2/core/battle.ts`、`src/v2/ui/battleUi.ts`、`src/v2/gfx/monsterArt2.ts`、`src/v2/data/zone1.ts`、`src/v2/core/slots.ts`、`src/v2/core/progress.ts`（其內容已被 Task 1 的 `obstacle.ts` 取代），以及對應的測試（`battle`、`monsterArt`、`slots`、`zones`、`progress`）；`farmMap.ts` 的怪物資料與 `explore.ts` 內怪物相關函式
- Modify：`src/v2/data/farmMap.ts`、`src/v2/core/explore.ts`、`src/v2/core/save.ts`（移除 `named`/`done`/`found`；舊存檔載入時丟棄這些欄位、保留 `partner`）、`src/v2/gfx/textures.ts`、`src/v2/scenes/Farm.ts`、`src/v2/ui/stage.ts`、`src/v2/main.ts`（先讓它能編譯並進得了地圖，介面疊層留給 Task 3）、相關測試
- Create：`src/v2/gfx/obstacleArt.ts`、`tests/v2/obstacleArt.test.ts`

**Interfaces：**
- Consumes：Task 1 的 `OBSTACLES`、`isSolved`、`activeObstacles`、`zoneColored`。
- Produces：
  - `FarmHooks`：`{ save: () => SaveV2; onInteract: (ob: Obstacle) => void }`；`FarmScene.refresh(animate: boolean)`（依存檔更新擋路者顯示與各區顏色）、`resume()`、`debug()`（沿用）、`cheer()`（夥伴原地跳一下，Task 3 使用）。
  - `core/explore.ts`：`zoneIndexAt(x)`、`findPath(...)`（沿用）、`adjacentObstacle(pos: Pt, dir: 'up'|'down'|'left'|'right', obstacles: Obstacle[]): Obstacle | undefined`（朝向那一格有擋路者才回傳）、`obstacleAt(x, y, obstacles)`。擋路者所在格視為不可走，通過後（不在 `activeObstacles`）可走。
  - `gfx/obstacleArt.ts`：`prepareObstacles(scene)`，貼圖 `v2_ob_rps`（猜拳小孩伸拳頭，16×24）、`v2_ob_leaves`（落葉堆，16×16，輕盈的橘黃落葉）、`v2_ob_fence`（乾木柵欄，16×16，擋在缺口，比 `v2_gate` 更粗糙乾燥）。灰色版用 `ensureGrey`。畫在缺口格上。
- 地圖：把 x=8、16、24 的柵欄門換成擋路者；x=32 的柵欄門拿掉；移除 `FARM_MONS`、怪物巡邏、追擊、碰撞戰鬥的所有程式；玩家與夥伴行走、灰白變彩色（每區 `ZoneLayer`）保留，顏色改由 `zoneColored(save, i)` 決定，不再用 `monVisible`/名字。

- [ ] **Step 1:** 先寫/改測試（紅）：`adjacentObstacle`（朝向、鄰格、已通過的不回傳）、`obstacleAt`、`obstacleArt` 貼圖定義（尺寸、不含純黑、每個擋路者都有貼圖）、`farmMap` 擋路者所在格都在主路缺口且 x=32 缺口可走、save 舊存檔升級（含舊欄位丟棄、`partner` 保留）。
- [ ] **Step 2:** 實作：刪除戰鬥相關檔案與測試，改寫 `Farm.ts`（移除怪物與 contact，加入擋路者顯示、朝向記錄、Space／Enter 互動、點擊擋路者先走到旁邊再互動；互動時凍結場景並呼叫 `hooks.onInteract(ob)`）。`main.ts` 暫時以 `window.__v2` 與最小的 DOM 提示接上 `onInteract`，Task 3 會換成正式介面。
- [ ] **Step 3:** 畫三個擋路者貼圖，風格與地形、角色一致。
- [ ] **Step 4:** `tsc`、`npm test`、`npm run build` 全過。用 Playwright 截圖：(a) 開局灰色的村口，看得到猜拳小孩；(b) 存檔設為已通過 `ob_rps`、`ob_leaves` 後的畫面（區 0、1 彩色、擋路者消失、`ob_fence` 還在）。回報截圖完整路徑。
- [ ] **Step 5:** Commit。

---

### Task 3: 合成台、背包、配方表、使用物品介面

**Files:**
- Create：`src/v2/ui/craftUi.ts`（合成台）、`src/v2/ui/panels.ts`（背包、配方表、使用物品面板）、`src/v2/gfx/itemArt.ts`、`tests/v2/itemArt.test.ts`
- Modify：`src/v2/main.ts`、`src/v2/style.css`

**Interfaces：**
- Consumes：Task 1 的 `craft`、`CraftSlots` 系列、`CRAFT_HAND`、`RECIPES`、`recipeUnlocked`、`itemList`、`OBSTACLES`、`tryUse`、`solve`、`addItem`；Task 2 的 `FarmScene`（`refresh`、`resume`、`cheer`）與 `FarmHooks.onInteract`。
- Produces：
  - `gfx/itemArt.ts`：每個物品一組點陣圖資料（16×16，布、風、火）；`itemRows(id)`、`drawItemCanvas(canvas: HTMLCanvasElement, id: string, scale: number)`（DOM 圖示用，`image-rendering: pixelated`）。
  - 合成台：HUD 右上角按鈕 ⚒；面板上方是三層格子（聲母／介音／韻母，點符號放入、點格子取出），下方是三排符號卡（`CRAFT_HAND` 全部）與「合成」「清除」鈕。結果：`made` 顯示物品圖示＋「做出了 布！」並播放音節（`playSyllable`，沒有錄音就只顯示符號）、加入背包並存檔、夥伴跳一下（`farm().cheer()`）；`locked` 顯示「這個你還不會做，去找找線索吧」；`invalid` 顯示 `note`。**沒有任何懲罰**。
  - 背包：HUD 🎒，列出持有物品（圖示＋名稱）。
  - 配方表：HUD 📖，每個配方一格：已解鎖顯示圖示、名稱、音節拆解（ㄅ＋ㄨ）；未解鎖顯示「？」與 `hint`。
  - 使用物品：場景 `onInteract(ob)` 觸發；對話框顯示 `ob.intro` 與擋路者圖示，按鈕「使用物品」「離開」；選「使用物品」開啟背包選擇，選一樣後 `tryUse`：`ok` → 顯示 `ob.done`、`solve` 存檔、`farm().refresh(true)`（擋路者消失、區域變彩色）、若解鎖新配方提示「你學會了新配方：○」；失敗 → 顯示 `ob.clue`，回到選擇。
  - HUD 左上角顯示進度「通過 n／3」（取代舊的全家福）。
- 疊層規則：開啟任何疊層（合成台、背包、配方表、使用物品）時場景必須凍結，關閉後 `resume()`；同時只能開一個疊層（疊層開著時 HUD 按鈕不重複開）。

- [ ] **Step 1:** 寫測試（紅）：`itemArt`（每個物品 16×16、不含純黑、調色盤齊全）。純邏輯已在 Task 1 測過，不重複。
- [ ] **Step 2:** 實作物品圖示（布＝折疊的藍白布；風＝白色旋風；火＝橘紅火焰），再做各介面。介面風格與現有 `.v2-overlay` 一致，按鈕要夠大（兒童操作，最小 48px）。
- [ ] **Step 3:** `tsc`、`npm test`、`npm run build` 全過。Playwright smoke（腳本放 scratchpad）：
  1. 新存檔進入：看得到猜拳小孩；開合成台拼 ㄅㄨ 得到布，背包出現布；
  2. 做出布後對 `ob_leaves` 的位置不可達（被猜拳小孩擋住），改驗證：對猜拳小孩使用錯的東西得到線索（先以 `window.__v2.setSave` 給一個不對的物品，或在背包空時看到提示「你還沒有東西可以用」）；
  3. 走到猜拳小孩旁用布：擋路者消失、區 0 變彩色、存檔 `solved` 含 `ob_rps`；
  4. 配方表出現風；合成 ㄈㄥ 得到風，對落葉使用，區 1 變彩色；
  5. 合成 ㄏㄨㄛ 得火，對木柵欄使用，區 2、3、4 變彩色；
  6. 重新整理後狀態保留；
  7. 做 ㄅㄚ（有效但未解鎖）得到「還不會做」；亂拼（如 ㄐㄨ）得到無效提示。
  並截圖：合成台（拼到一半）、使用物品面板、配方表。回報截圖完整路徑。
- [ ] **Step 4:** Commit。

---

### Task 4: 收尾與文件

**Files:** Modify `AGENTS.md`（二代條目改寫成新架構）、必要時微調 CSS。`proto/` 不動。

- [ ] **Step 1:** 改寫 `AGENTS.md` 的二代條目：新玩法（探索＋合成解謎）、模組分工（`data/recipes`、`data/obstacles`、`core/craft`、`core/inventory`、`core/obstacle`、`core/explore`、`ui/craftUi`、`ui/panels`、`gfx/itemArt`、`gfx/obstacleArt`）、存檔欄位（`partner`、`items`、`solved`）、里程碑 1 的三位擋路者與解鎖順序、「所有符號一開始可用、配方逐步解鎖」「沒有失敗懲罰、物品不消耗」，並移除過時的戰鬥描述（怪物、名字鎖、`?menu=1`、`?zone=`）。
- [ ] **Step 2:** `grep` 確認沒有殘留對已刪檔案的引用（`battle`、`zone1`、`monsterArt2`、`FARM_MONS`、`emoji`）；完整 `tsc`、`npm test`、`npm run build`。
- [ ] **Step 3:** Commit。
