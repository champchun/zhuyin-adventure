# 二代里程碑 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把二代農莊鎮改成 32×24 中央廣場小鎮，做出七位擋路者、單音／三拼合成、注音鍊金術小動物、結局派對與觸控操作。

**Architecture:** 沿用 M1 的純邏輯＋Phaser 場景＋DOM 疊層。「區域」改成資料驅動的 region（矩形集合分割整張地圖），擋路者通過後對應 region 變彩色。新增 NPC／合成台／小動物三類場景物件，互動統一走 `onInteract`。

**Tech Stack:** TypeScript、Vite 多頁、Phaser 3、Vitest（node 環境）。

規格：`docs/superpowers/specs/2026-12-30-zhuyin-v2-craft-m2-design.md`（本計畫的固定值以它為準）。

## Global Constraints

- **一代程式與存檔完全不動**：只改 `src/v2/`、`tests/v2/`、`docs/`、`AGENTS.md`（二代那一條）、`package.json` 不動。一代存檔 key `zhuyin-adventure-save-v1` 只讀。
- 分支 `v2-craft`；**絕對不要 push、不要合併 main**。
- 沒有戰鬥／失敗懲罰；物品使用後不消耗；不教聲調、不做物品＋物品合成。
- 畫面邏輯尺寸固定 320×240（`core/view`，不改）；地圖 32×24、T=16；出生點 (15,11)、合成台 (15,9)。
- 素材全部程式繪圖（`gfx/pixelArt` 的 `parsePixels`／`drawPixels`，SNES 風：3–4 階明暗、深色帶色相的描邊、不用純黑、左上打光），貼圖 key 一律 `v2_` 開頭。
- 聲音：不得標 `VERIFIED_SYLLABLES`（保持空）；新音節只加進 `data/syllables`（`file` 欄位用拼音）。
- 觸控／按鈕：符號按鈕 ≥56×56px。
- 任何開疊層的流程都要成對 `freeze()`／`resume()`（否則地圖鎖死）。
- 每個任務結束：`npx tsc --noEmit` 乾淨、`npx vitest run`（全部）通過，再 commit。commit 訊息繁體中文，結尾加 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`。
- 七位擋路者固定值（id／kind／座標／需要／物品名／解鎖）見規格表，不得更動。

---

### Task 1: 合成邏輯與資料（無畫面）

**Files:**
- Modify: `src/v2/core/syllable.ts`、`src/v2/core/craft.ts`、`src/v2/core/save.ts`、`src/v2/core/obstacle.ts`、`src/v2/data/syllables.ts`、`src/v2/data/recipes.ts`、`src/v2/data/obstacles.ts`
- Test: `tests/v2/craft.test.ts`、`tests/v2/syllable.test.ts`、`tests/v2/recipes.test.ts`、`tests/v2/obstacle.test.ts`、`tests/v2/save.test.ts`（既有，更新並補）

**Interfaces:**
- Produces:
  - `Parts = { c?: string; m?: string; v?: string }`；`keyOf(p)` ＝ `(c??'')+(m??'')+(v??'')`。
  - `canCraft(slots)`：三格任一非 null 即 true。`slotParts(slots)`：全空回 null，否則回有放的那些格。
  - `ObstacleKind = 'rps'|'leaves'|'fence'|'seed'|'knot'|'bridge'|'pot'`；`Obstacle.colors` 改為 **region id 字串陣列**（`string[]`）；`zoneColored(save, regionId)`（取代以索引的版本；`'plaza'` 永遠 true）。
  - `OBSTACLES`（七個，順序＝規格表）；`RECIPES` 加 `kind?: 'tool'|'critter'`（缺省 tool）。
  - `SaveV2.seen: string[]`；`markSeen(save, flag)`、`hasSeen(save, flag)`（放在 `core/save.ts`）。
  - `CRITTERS: string[]`（`data/recipes.ts` 匯出，24 個 key）、`isCritter(key)`、`critterDef(key)`；`data/critters.ts` 匯出 `CRITTER_DEFS`、`CritterBehavior`、`CritterFx`。
- Consumes: 現有 `craft()`、`CRAFT_HAND`、`SYLLABLES`。

規格要點：
1. `SYLLABLES` 新增（word／file）：ㄕㄨㄟ 水 shui、ㄐㄧㄢ 剪 jian、ㄕ 石 shi、ㄊㄨ 土 tu，加上規格表的 24 個小動物彩蛋（保留既有 15＋ㄈㄥ、ㄏㄨㄛ）。更新檔頭註解。
2. `RECIPES`：七個主線依鏈設 `unlockedBy`（ㄅㄨ 無；ㄈㄥ→ob_rps；ㄏㄨㄛ→ob_leaves；ㄕㄨㄟ→ob_fence；ㄐㄧㄢ→ob_seed；ㄕ→ob_knot；ㄊㄨ→ob_bridge），每個有 `icon`（＝音節 key）與 `hint`（給小朋友的線索，例如水：「能讓乾乾的種子喝飽的東西」）。24 個小動物彩蛋（見規格表；兔因與土同 key 已剔除）：`data/critters.ts` 的 `CRITTER_DEFS`（key／word／behavior／say／fx／hint），每個在 RECIPES 有 `kind:'critter'`、無 `unlockedBy`。
3. `OBSTACLES` 七個：`intro`／`clue`／`done` 用繁體中文、口吻是「忘記自己需要什麼的小角色／物件」（不是壞人）；`colors` 填 region id：ob_rps→`['east1']`、ob_leaves→`['east2']`、ob_fence→`['camp']`、ob_seed→`['garden']`、ob_knot→`['ranch']`、ob_bridge→`['stream']`、ob_pot→`['hill']`。（region id 由 Task 2 的資料定義，須一致。）
4. `invalidNote`：沿用規則；`hasI` 要同時檢查 m／v；`c` 可能 undefined 時不可噴錯。
5. `loadV2`：`seen` 用 `strings()` 補預設 `[]`；`newSaveV2` 含 `seen: []`；M1 舊存檔相容。`tests/v2/save.test.ts` 鎖住一代 key 只讀的測試必須保留。
6. 刪掉 `ZONES_N`／`ZONE_W` 對 `core/obstacle.ts` 的依賴（若 `farmMap` 尚未改，先讓型別過關：本任務允許暫時保留舊 `farmMap` 常數，Task 2 會整個換掉；但 `core/obstacle.ts` 不得再 import 它們）。

- [ ] **Step 1: 寫失敗測試**（至少）：`slotParts`／`canCraft` 對「只放聲母」「只放介音」「全空」「c+m」「c+v」「c+m+v」；`craft` 能做出 ㄕ（石，需先 solved ob_knot）與 ㄩ（魚）；`craft` 對 ㄇㄠ（貓）回 made 且 isNew；`RECIPES` 鏈 `unlockedBy` 逐項正確；`OBSTACLES` 長度 7、id／座標／need 與規格表逐項相等；`zoneColored(save,'plaza')` 恆 true、`zoneColored(save,'east1')` 在 solved 含 ob_rps 後才 true；`loadV2` 補 `seen`；`SYLLABLES` 每個 key 的 `file` 唯一。
- [ ] **Step 2: 跑測試確認失敗**（`npx vitest run tests/v2`）
- [ ] **Step 3: 實作** 上述資料與邏輯。
- [ ] **Step 4: tsc 乾淨、全部測試通過**
- [ ] **Step 5: Commit**（`二代 M2：七位擋路者與單音／三拼合成的資料與邏輯`）

---

### Task 2: 32×24 中央廣場地圖與 region

**Files:**
- Rewrite: `src/v2/data/farmMap.ts`
- Create: `src/v2/data/regions.ts`
- Modify: `src/v2/core/explore.ts`、`src/v2/scenes/Farm.ts`、`src/v2/gfx/zoneLayers.ts`（如需）、`src/v2/gfx/terrainArt.ts`（如需新增地形格）、`src/v2/gfx/textures.ts`（如需）
- Test: `tests/v2/farmMap.test.ts`、`tests/v2/explore.test.ts`、`tests/v2/regions.test.ts`

**Interfaces:**
- Produces:
  - `farmMap`：`MAP_W=32`、`MAP_H=24`、`T=16`、`START={x:15,y:11}`、`TABLE={x:15,y:9}`；`FARM_TILES: string[]`（24 列×32 字元）；`walkableTile`、`tileKeyAt` 維持；合成台格子不可走（它是物件）。
  - `regions.ts`：`interface Region { id: string; name: string; rects: [number,number,number,number][] }`（含右下，格座標）；`REGIONS: Region[]`，id 必須含 `plaza`（永遠彩色）以及 `east1 east2 camp garden ranch stream hill`；`regionIdAt(x,y): string`；`regionTiles(id): Pt[]`；`regionBounds(id)`。
  - `core/explore.ts`：`zoneIndexAt` 刪除，改 `regionIdAt`；`findPath`、`obstacleAt`、`adjacentObstacle` 不變；新增純函式 `reachableFrom(start, walkable): Set<number>`（BFS，key＝y*1000+x）給測試與場景共用。
- Consumes: Task 1 的 `OBSTACLES`（座標、colors）、`zoneColored(save, regionId)`。

規格要點：
1. 版面：中央廣場約 x 11..19、y 8..14（含出生點與合成台），以樹牆／水溝／柵欄圍出；六條動線由廣場往外（東、東南、南、西南、西、北）。每位擋路者站在動線的缺口格（缺口兩側是不可走的樹／水），通過前缺口封死、通過後可走。
2. 東側三位串聯：ob_rps (20,11) → 東側村口 region（`east1`）→ ob_leaves (26,11) → `east2`（含往南到營地的小路）→ ob_fence (26,17) → `camp`。南 ob_seed (15,17)→`garden`；西南 ob_knot (6,17)→`ranch`；西 ob_bridge (6,11)（跨在一條南北向小溪上）→`stream`；北 ob_pot (15,4)→`hill`，花盆放在山坡上的小花圃入口。各擋路者「前面」那一側（靠廣場）屬於 `plaza`，「後面」才是它的 pocket region。
3. 每一格恰屬一個 region（`regions.test` 驗證 32×24 全覆蓋且不重複）；每個 pocket region 至少 20 個可走格並有裝飾（樹、花、屋、菜畦等），讓「恢復彩色」看得出差別。
4. 場景：每個 region 一組 `ZoneLayer`（只畫該 region 的格子到它的外框 RenderTexture，其他格跳過），`refresh` 依 `zoneColored(save, region.id)` 上色；`plaza` 永遠彩色。擋路者貼圖的灰／彩依它所屬 pocket region 是否已彩色決定（沿用 M1 作法）。
5. 場景把合成台畫在 TABLE（先用既有貼圖或 Task 3 之前的暫用方塊，`v2_table` key；Task 3 會補圖），不可走。

- [ ] **Step 1: 寫失敗測試**：
  - `FARM_TILES` 24 列、每列 32 字元；START 與 TABLE 的格子可走性（START 可走、TABLE 站位 (15,9) 為物件格＝不可走，但 (15,10) 可走）。
  - `REGIONS` 全覆蓋唯一（每格恰一個）；id 集合＝規格；`plaza` 含 START 與 (15,10)。
  - **可達性**：把七個擋路者格都當牆，從 START BFS：每位擋路者的四鄰至少一格可達（可以走到它面前互動）；且 `ob_rps` 之後的區域（例如 (27,11)）不可達。依序「解掉前 N 位」後 BFS：ob_leaves 的 pocket 格子在 ob_rps 解掉前不可達、解掉後可達；對七位逐一驗證「前一位解掉後才進得去它背後的 pocket」。南／西南／西／北四條支線的 pocket 在各自擋路者解掉前也不可達。
  - START 到每位擋路者面前的步數（BFS 最短路，擋路者當牆）介於 6 與 40 格（約 3～6 秒，STEP_MS=140）。
  - 每個 pocket region 可走格 ≥ 20。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作** 地圖資料、regions、explore、Farm 場景（含鏡頭 bounds 用新 MAP_W/H）。
- [ ] **Step 4: 目視驗證**：啟動 dev server，用 Playwright（playwright-core＋系統 Edge，腳本放 scratchpad，不進 repo）截圖：初始畫面、走到每位擋路者前各一張；確認灰白／彩色分區正確、沒有格子缺貼圖。把截圖路徑寫進報告檔。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2：32×24 中央廣場地圖與 region 彩色分區`）

---

### Task 3: 新素材（擋路者、主線物品、NPC、合成台、？氣泡）

**Files:**
- Modify: `src/v2/gfx/obstacleArt.ts`、`src/v2/gfx/itemArt.ts`、`src/v2/gfx/characterArt.ts`、`src/v2/gfx/textures.ts`、`src/v2/scenes/Boot.ts`（如需）
- Test: `tests/v2/obstacleArt.test.ts`、`tests/v2/itemArt.test.ts`、`tests/v2/characterArt.test.ts`（沿用既有測試寫法）

**Interfaces:**
- Produces:
  - `OB_ART` 補 `seed`（乾枯的種子，灰褐、蔫的小芽）、`knot`（纏成一團的繩結）、`bridge`（斷成兩截的木橋）、`pot`（空花盆）；沿用 M1 的 kind→`v2_ob_<kind>` 貼圖與 `_g` 灰版機制。
  - `ITEM_ART` 補 `ㄕㄨㄟ`（水滴／水杯）、`ㄐㄧㄢ`（剪刀）、`ㄕ`（石頭）、`ㄊㄨ`（土堆／土袋）。
  - NPC 貼圖 `v2_npc_doctor`（嘟嘟博士，白鬍子長袍）、`v2_npc_granny`（星星婆婆）、`v2_npc_grandpa`（金幣爺爺）；合成台 `v2_table`（木合成台，格子紋面）；問號氣泡 `v2_qmark`（8×8 左右，黃底白字「？」感）。
  - `npcTextureKey(id: 'doctor'|'granny'|'grandpa')`。
- Consumes: `parsePixels`／`drawPixels`、`ensureGrey`（灰版自動產生，擋路者與 NPC 不需灰版；NPC 只在彩色 region 出現）。

- [ ] **Step 1: 寫失敗測試**：每張新圖都是矩形（每列等長）、只用調色盤內的字元、含至少 3 種顏色、沒有純黑 `#000000`（沿用 M1 的檢查方式）；`ITEM_ART` 含七個主線 key（ㄅㄨ ㄈㄥ ㄏㄨㄛ ㄕㄨㄟ ㄐㄧㄢ ㄕ ㄊㄨ）；`OB_ART` 七個 kind 齊全。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作** 全部素材；在 `prepareFarmTextures`／`prepareObstacles`／`prepareCharacters` 註冊。
- [ ] **Step 4: 目視驗證**：寫一個 Playwright 腳本（scratchpad）開一張「素材總覽」截圖（把每個貼圖用 `page.evaluate` 畫到 canvas 放大 6 倍排成一張圖；或暫時用 `window.__v2` 取得貼圖後 drawImage），檢查風格一致、辨識度（灰版也要看得出是什麼）。路徑寫進報告檔。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2：七位擋路者、物品、小動物、NPC 與合成台素材`）

---

### Task 3b: 24 個小動物彩蛋素材

**Files:**
- Create: `src/v2/gfx/critterArt.ts`
- Modify: `src/v2/gfx/itemArt.ts`（`ITEM_ART` 加 24 個 key 供圖鑑／合成成品格圖示用）、`src/v2/gfx/textures.ts`／`Boot`（註冊）
- Test: `tests/v2/critterArt.test.ts`

**Interfaces:**
- Produces: `critterTextureKey(key: string, frame = 0): string`（`v2_critter_<拼音 file>_<frame>`）；每個 `CRITTER_DEFS` 都有場景貼圖（16×16 內，SNES 風格）：`walker` 類（貓狗魚雞鴨豬羊熊蛙車）各 2 幀（走路／換腳或擺動），`prop` 與 `floater` 類 1 幀即可（floater 可畫稍大，≤24×16）。另有 12×12 以內的特效小圖 `v2_fx_<fx>`（九種：heart splash petal leaf rain sparkle note bubble puff），以及 `v2_say` 氣泡底圖（可用文字加圓角矩形在場景程式畫，不一定要貼圖）。`ITEM_ART` 對每個 critter key 有物品圖（可直接用 frame 0 的圖放大，或另畫更精緻版本）。
- Consumes: Task 1 的 `CRITTER_DEFS`。

- [ ] **Step 1: 寫失敗測試**：每個 `CRITTER_DEFS` key 都有場景貼圖資料與 `ITEM_ART`；walker 有 2 幀；每張圖矩形、只用調色盤字元、≥3 色、無純黑；九種 fx 圖都存在。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作** 全部素材（24 隻風格一致、圖形一眼可辨：貓有三角耳與尾巴、鴨有扁嘴、車有輪子等）。
- [ ] **Step 4: 目視驗證**：Playwright 產生「小動物總覽」圖（每隻放大 6 倍排成 6×4 網格，標名稱），逐隻檢查可辨識度；不合格的重畫。路徑寫進報告檔。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2：24 個小動物彩蛋素材`）

---

### Task 4: 場景互動——合成台、NPC、？氣泡、小動物、結局派對

**Files:**
- Modify: `src/v2/scenes/Farm.ts`、`src/v2/main.ts`、`src/v2/ui/panels.ts`（新增 `renderTalk`）、`src/v2/data/obstacles.ts`（無需改）
- Create: `src/v2/data/story.ts`（嘟嘟博士／婆婆／爺爺台詞、派對台詞）、`src/v2/core/critters.ts`（純邏輯）
- Test: `tests/v2/critters.test.ts`、`tests/v2/story.test.ts`

**Interfaces:**
- Produces:
  - `FarmHooks.onInteract` 改為 `(t: Interactable) => void`，`type Interactable = { kind: 'obstacle'; ob: Obstacle } | { kind: 'table' } | { kind: 'npc'; id: 'doctor'|'granny'|'grandpa' }`。
  - `FarmScene`：面對合成台／NPC 按 Space／Enter 或點它（走到旁邊後）觸發；擋路者行為不變。
  - `core/critters.ts`：`ownedCritters(save): string[]`（`save.items` ∩ `CRITTERS`，依 `CRITTERS` 順序）、`isPartyReady(save): boolean`（七位擋路者全 solved）、`needsParty(save): boolean`（`isPartyReady && !hasSeen(save,'partySeen')`）、`wanderStep(pos, rand, walkable): Pt`（純隨機步；`rand` 注入以便測試，只走可走格、不離開彩色 region）。
  - `data/story.ts`：`DOCTOR_INTRO: string[]`（第一次進場：無聲大霧把拼在一起的聲音拆散、小鎮變灰白、這是合成台、先拼 ㄅ＋ㄨ 試試看，3～5 句）、`DOCTOR_HINTS`（依已通過數量給下一步提示，至少 7 句，對應各擋路者方向）、`PARTY_LINES: {who:string; text:string}[]`（博士、夥伴、星星婆婆、金幣爺爺、小動物們，結尾稱號感謝；口吻同一代 `ENDING_LINES`）。
- Consumes: Task 2 的 TABLE、REGIONS；Task 3 的貼圖與 `critterTextureKey`、`npcTextureKey`。

規格要點：
1. 博士站在合成台旁（廣場，例如 (14,9)），第一次與他對話（`seen` 無 `introSeen`）播 `DOCTOR_INTRO` 並 `markSeen`；之後按目前進度給 `DOCTOR_HINTS`。遊戲開始（進場）時若沒看過 intro，自動走到「可互動」狀態前不強迫；但**進場自動播一次**博士的開場對話（凍結→對話→關閉→resume）。
2. **尚未通過的擋路者一律顯示灰色版**（`_g` 貼圖；目前因貼圖依「缺口格所屬 region」決定，廣場邊的擋路者永遠是彩色，灰版成了死程式碼——改成「active＝灰」，通過瞬間換回彩色圖再淡出，`vanishObstacle` 已有此動畫）；灰色擋路者頭上放 `v2_qmark`，上下微微跳動（tween，yoyo、重複）；通過後與擋路者一起消失。
3. 小動物（依 `CRITTER_DEFS.behavior` 三種模板，共用一套場景程式，不為個別動物寫專屬邏輯）：
   - `walker`：在已彩色 region 內隨機漫步（每隻每 600–1200ms 一步，`wanderStep` 純函式、`rand` 注入）；魚在原地小跳。
   - `prop`：固定在廣場附近的固定格（依 key 決定、互不重疊、不擋出生點／合成台前一格／各動線口；純函式 `propSlot(key, index)` 有測試），靜止，輕微擺動（tween）。
   - `floater`：貼圖深度高於地面，沿固定高度水平慢飄、到邊緣循環。
   - 點擊（或走到旁邊按互動）任何小動物：顯示 `say` 氣泡 1.2 秒＋對應 `fx` 粒子（用 `v2_fx_<fx>` 小圖往上飄散的簡單 tween），不開疊層、不凍結場景。
   - 新做出的小動物立刻出現（walker 從合成台旁出現）。
4. 結局派對：`needsParty(save)` 在 `resume()`／`refresh()` 後成立時觸發一次——全鎮所有 region 變彩色（本來就是），星星婆婆與金幣爺爺在廣場出現，所有小動物（含 prop／floater）集合到廣場並上下跳舞（tween），播 `PARTY_LINES` 對話後 `markSeen(save,'partySeen')`、存檔；之後回到自由探索，NPC 與小動物留在廣場。
5. 通過擋路者時加一圈「彩色波紋」：在該擋路者位置畫一個從小變大淡出的圓環（Phaser Graphics tween）搭配既有的彩層淡入。
6. `main.ts`：`onInteract` 依種類開對應疊層（合成台→`renderCraft`、NPC→`renderTalk`、擋路者→`renderUse`）；每條路徑都要保證 `close()` 之後 `resume()`。HUD 進度文字改 `通過 n／7`。

- [ ] **Step 1: 寫失敗測試**：`ownedCritters`、`isPartyReady`（6 位不是、7 位才是）、`needsParty`（看過就 false）、`propSlot`（24 個互不重複且皆可走、不在禁用格）、`wanderStep`（固定 rand 序列→預期方向；不可走時原地不動；不會走出可走集合）、`DOCTOR_HINTS` 長度與每句非空、`PARTY_LINES` 非空且包含博士／婆婆／爺爺。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作**（場景＋`main.ts`＋`panels.renderTalk`＋`story`＋`critters`）。
- [ ] **Step 4: 煙霧測試**（Playwright，腳本放 scratchpad）：開場對話出現並可關閉（關閉後地圖可走）；點合成台開合成台；用 `window.__v2.setSave` 設成 solved 前六位＋有 ㄊㄨ 配方後讓花盆通過→派對對話出現、播完後 `partySeen` 為 true；做出貓後 `ownedCritters` 含 ㄇㄠ 且貓出現在場景、點它冒出「喵～」氣泡。把結果與一張派對截圖路徑寫進報告檔。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2：合成台、NPC、小動物與結局派對`）

---

### Task 5: 觸控操作（D-Pad、互動鈕）與 iPad 版面

**Files:**
- Create: `src/v2/ui/touchPad.ts`
- Modify: `src/v2/scenes/Farm.ts`（輸入來源）、`src/v2/main.ts`、`src/v2/style.css`、`src/v2/ui/craftUi.ts`（尺寸）
- Test: `tests/v2/touchPad.test.ts`（純邏輯部分）

**Interfaces:**
- Produces:
  - `FarmScene.setHeldDir(dir: Dir | null): void`（觸控持續方向；與鍵盤並存，鍵盤優先）、`FarmScene.pressAction(): void`（等同按 Space：面對東西就互動）。
  - `touchPad.ts`：`mountTouchPad(parent, hooks: { setDir(d: Dir|null): void; action(): void }): { dispose(): void; setVisible(v: boolean): void }`；純函式 `dirFromOffset(dx, dy, deadzone): Dir | null`（以點擊點相對於 D-Pad 中心的偏移判方向，超過死區才算；絕對值大的軸決定方向）。
  - `shouldShowTouchPad(): boolean`：`matchMedia('(pointer: coarse)')` 為真、或網址含 `?pad=1`；開了疊層（合成台等）時隱藏。
- Consumes: Task 4 的互動流程。

規格要點：
1. D-Pad 在左下（半透明、圓形十字，整體 ≥150px，每個方向區 ≥56px），可按住連續走（pointerdown 設方向、pointerup／pointercancel／pointerleave 清除）；右下大圓鈕（≥88px）寫「互動」。畫面上其他區域仍可點地面走路（`onTap` 不變）。避免觸控 D-Pad 被當成地面點擊（D-Pad 元素 `pointer-events:auto` 且阻止事件冒泡到畫布）。
2. 疊層開著時隱藏 D-Pad／互動鈕（`openPanel`／`close` 同步）。
3. 合成台符號按鈕與輸入格 ≥56×56px（含手機寬度：符號格 56px 時 390 寬一列放不下就換行即可，不得小於 56）；HUD 工具鈕 ≥56px（已是）。
4. 桌機（滑鼠）預設不顯示 D-Pad，用 `?pad=1` 可強制顯示（方便測試與截圖）。

- [ ] **Step 1: 寫失敗測試**：`dirFromOffset`（四方向、死區內回 null、斜向取絕對值大者）。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作**。
- [ ] **Step 4: 目視驗證**：Playwright 以 1024×768（`hasTouch: true`）與 390×800 開 `?pad=1`，截圖；用滑鼠按住 D-Pad 右鍵 800ms，確認主角位置右移；按互動鈕面對合成台能開窗。路徑寫進報告檔。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2：觸控 D-Pad、互動鈕與 iPad 版面`）

---

### Task 6: 面板石頭風、配方表（剪影＋圖鑑）、HUD

**Files:**
- Modify: `src/v2/ui/panels.ts`、`src/v2/style.css`、`src/v2/main.ts`（HUD 文字）
- Test: `tests/v2/panels.test.ts`（純資料部分）

**Interfaces:**
- Produces: `recipeEntries(save): { key: string; kind: 'tool'|'critter'; state: 'known'|'hint'|'unknown' }[]`（依 RECIPES／CRITTER_DEFS 順序，7＋24 筆）（純函式，放 `core/inventory.ts` 或新檔 `core/book.ts`；`known`＝工具配方已解鎖 或 小動物已發現；`hint`＝工具配方未解鎖（顯示「？」＋提示）；`unknown`＝小動物未發現（剪影「？」，不給提示））。
- Consumes: Task 1 的 `RECIPES`、`CRITTERS`、`isCritter`。

規格要點：
1. 背包（只列 tool 類物品）、配方表（分兩區：「配方」＝七個主線；「小動物圖鑑」＝24 個彩蛋（網格，格子小一點，已發現數量顯示「n／24」））、使用物品面板，全部套 `.mc-win` 石頭視窗外觀（卡片用石頭格子 `.mc-slot` 風格，不再用深紫圓角卡）；關閉鈕沿用。使用物品面板裡不列小動物。
2. 配方表主線卡：已解鎖顯示物品圖＋名稱＋「ㄅ ＋ ㄨ」之類拆解；未解鎖顯示「？」＋提示。圖鑑卡：未發現顯示剪影「？」，已發現顯示圖＋名稱＋拆解。
3. 灰白擋路者的 `使用物品` 面板沿用 M1 流程；「學會新配方」提示改為列出新解鎖配方名稱。
4. 保持所有面板在 390 寬手機不橫向溢出。

- [ ] **Step 1: 寫失敗測試**：`recipeEntries` 在空存檔、solved 含 ob_rps、items 含 ㄇㄠ 三種情況的狀態。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作**（panels＋樣式）。
- [ ] **Step 4: 目視驗證**：Playwright 截圖背包／配方表／使用物品（桌面 1024×768 與手機 390×800）。路徑寫進報告檔。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2：面板石頭風與配方表圖鑑`）

---

### Task 7: 文件與整體煙霧測試

**Files:**
- Modify: `AGENTS.md`（只改長長那一條「二代」條目：改成中央廣場 32×24、七位擋路者、region、鍊金術小動物、NPC／派對、觸控、`seen` 存檔欄位；其餘不動）、`README.md`（只在提到二代處更新一句；若無就不動）

- [ ] **Step 1:** 更新 `AGENTS.md` 二代條目（內容要與程式一致；列出新增模組與資料檔名、存檔欄位、七位擋路者鏈、region 規則、`?pad=1`）。
- [ ] **Step 2:** 寫並跑一支完整煙霧腳本（scratchpad，Playwright）：新存檔→選夥伴→開場對話→合成布→用布通過猜拳小孩→……用 `setSave` 加速到只剩花盆→做出土→通過花盆→派對對話→`partySeen`。桌面與手機各跑一次，記錄 PASS／FAIL。
- [ ] **Step 3:** `npx tsc --noEmit`、`npx vitest run`、`npm run build` 全過。
- [ ] **Step 4: Commit**（`文件：AGENTS.md 二代條目更新為里程碑 2`）
