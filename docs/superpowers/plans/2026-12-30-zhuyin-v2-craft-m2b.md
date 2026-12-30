# 二代里程碑 2b Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把二代從單張 32×24 中央廣場改成三張 18×14 主題小地圖（農莊／營地／山坡）加門點切換，並加入呼呼怪與連鎖因果劇情、山坡結局派對。

**Architecture:** 沿用 M2 的純邏輯＋Phaser 場景＋DOM 疊層。新增 `data/maps`（多地圖）、存檔 `mapId`／`critterMaps`；場景一次只載入一張地圖，門點切換時淡出淡入並重建該圖的圖層、擋路者、NPC、小動物。劇情資料集中在 `data/story.ts`。

**Tech Stack:** TypeScript、Vite 多頁、Phaser 3、Vitest（node 環境）。

規格：`docs/superpowers/specs/2026-12-30-zhuyin-v2-craft-m2b-design.md`（固定值以它為準；與 M2 規格衝突時以它為準）。已完成基礎：M2 全部（commits fc8c5f0…4ec50cf）。

## Global Constraints

- **一代程式與存檔完全不動**：只改 `src/v2/`、`tests/v2/`、`docs/`、`AGENTS.md`（二代那一條）。一代存檔 key `zhuyin-adventure-save-v1` 只讀。
- 分支 `v2-craft`；**絕對不要 push、不要合併 main**。
- 沒有戰鬥／失敗懲罰；物品使用後不消耗；不教聲調、不做物品＋物品合成；`VERIFIED_SYLLABLES` 保持空。
- 畫面邏輯尺寸固定 320×240（`core/view`，不改）；每張地圖 18×14、T=16（288×224，置中不捲動）。
- 地圖與擋路者座標、門與抵達點、存檔欄位以規格為準。七位擋路者 id／kind／需要／解鎖鏈不變（ob_rps、ob_leaves、ob_fence、ob_seed、ob_knot、ob_bridge、ob_pot）。
- 素材沿用 M2 的像素風；貼圖 key 一律 `v2_` 開頭。呼呼怪是新角色，要有灰白與彩色兩版（見 Task D）。
- 任何開疊層／對話的流程都要成對 `freeze()`／`resume()`；地圖切換期間也要凍結輸入，完成後解凍。
- 觸控／按鈕 ≥56px；互動鈕 ≥80px。
- 每個任務結束：`npx tsc --noEmit` 乾淨、`npx vitest run`（全部）通過，再 commit。commit 訊息繁體中文，結尾加 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`。
- 暫時品標 `TODO(M2b-Tn)`；任務結束時不得留下指向已完成任務的 TODO。

---

### Task A: 多地圖資料模型、存檔與劇情資料骨架（無畫面）

**Files:**
- Create: `src/v2/data/maps.ts`（型別＋三張地圖的**空殼**：id／名稱／尺寸／出生點／門，tiles 與 regions 由 Task B 填）
- Modify: `src/v2/core/save.ts`、`src/v2/core/obstacle.ts`、`src/v2/data/obstacles.ts`、`src/v2/core/explore.ts`、`src/v2/data/regions.ts`、`src/v2/core/critters.ts`
- Test: `tests/v2/save.test.ts`、`tests/v2/obstacle.test.ts`、`tests/v2/critters.test.ts`、`tests/v2/maps.test.ts`（新）

**Interfaces:**
- Produces:
  - `type MapId = 'farm'|'camp'|'hill'`；`MAP_IDS: MapId[]`；`interface Door { x:number; y:number; to:MapId; arrive:Pt }`；`interface MapDef { id:MapId; name:string; w:number; h:number; tiles:string[]; start:Pt; doors:Door[]; regions:Region[]; safeRegion:string }`；`MAPS: Record<MapId, MapDef>`；`doorAt(mapId,x,y): Door|undefined`。
  - 規格表的門與抵達點：farm 門 (17,7)→camp 抵達 (1,7)；camp 門 (0,7)→farm 抵達 (16,7)、(17,4)→hill 抵達 (2,10)；hill 門 (1,10)→camp 抵達 (16,4)。出生 `farm.start=(4,7)`。
  - `Obstacle` 加 `map: MapId`，座標改成規格新表：rps farm (9,7)；leaves farm (14,7)；fence camp (5,7)；seed camp (9,10)；knot camp (12,6)；bridge camp (15,7)；pot hill (9,6)。`colors` 改成新的 region id（全域唯一字串）：farm 地圖安全區 `farm_start`（不屬於任何擋路者）；`ob_rps`→`['farm_mid']`、`ob_leaves`→`['farm_east']`；camp 安全區 `camp_start`；`ob_fence`→`['camp_mid']`、`ob_seed`→`['camp_garden']`、`ob_knot`→`['camp_pasture']`、`ob_bridge`→`['camp_creek']`；hill 安全區 `hill_start`；`ob_pot`→`['hill_top']`。（Task B 的 regions 必須用同樣的 id。）
  - `SaveV2.mapId: MapId`、`SaveV2.critterMaps: Record<string,MapId>`；`setMap(save,id)`、`critterMapOf(save,key): MapId`（缺省 `farm`）、`recordCritter(save,key,mapId)`（只在第一次記錄；做出已有的不改）；`loadV2` 補預設並驗證。
  - `zoneColored(save, regionId)`：安全區 id（`farm_start`、`camp_start`、`hill_start`）恆 true；`plaza` 舊 id 刪除。
  - `activeObstacles(save, mapId?)`：給 mapId 只回該圖未通過的擋路者。
  - `core/critters.ts`：`ownedCritters(save, mapId?)`（有 mapId 時只回在該圖的）；`isPartyReady`（七位全 solved，不變）；`needsParty(save)` 不變；另加 `partyCritters(save): string[]` ＝ 派對時要上場的 key 清單（有彩蛋＝全部彩蛋；沒有＝`['ㄧㄤ','ㄐㄧ','ㄍㄡ','ㄇㄠ']` 的替身，key 對應 CRITTER_DEFS 的羊雞狗貓）。
- Consumes: M2 的 `CRITTER_DEFS`、`Pt`、`Region`。

規格要點：
1. 舊 `data/farmMap.ts` 先保留（Task B／C 才刪），但 `core/explore.ts`／`core/obstacle.ts`／`data/regions.ts` 要改成以 `MAPS` 為準的新 API：`regionIdAt(mapId,x,y)`；`regionTiles(regionId)`（找到所屬地圖）；`reachableFrom` 不變。Task A 結束時 tsc 要乾淨：舊場景暫以「只載入 farm」的轉接層維持能編譯（標 `TODO(M2b-TC)`），不要求能玩。
2. 地圖空殼先給 `tiles` 全部 `'.'`（18×14）與空 `regions: []`，`safeRegion` 填上面的 id；`maps.test.ts` 先只驗：三張尺寸 18×14、出生／抵達點與門在範圍內、門的 `to`／`arrive` 與規格表一致、擋路者座標與 `map` 與規格表逐項相等、region id 全域唯一且 `colors` 引用的 id 都存在於規格列出的集合。

- [ ] **Step 1: 寫失敗測試**（含：舊存檔缺 `mapId`／`critterMaps` 補預設；非法 `mapId` 回 `farm`；`recordCritter` 只首次記；`activeObstacles(save,'camp')` 回 4 位；`partyCritters` 兩種情況；`zoneColored` 安全區恆 true）。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作**。
- [ ] **Step 4: tsc 乾淨、全部測試通過**（`it.skip` 只可用於「Task B 才有資料」的地圖內容測試，並標 `TODO(M2b-TB)`）。
- [ ] **Step 5: Commit**（`二代 M2b：多地圖資料模型、存檔 mapId 與擋路者新座標`）

---

### Task B: 三張 18×14 地圖內容與可達性測試

**Files:**
- Modify: `src/v2/data/maps.ts`（填 tiles、regions）、`src/v2/gfx/terrainArt.ts`（只在需要新地形時加，例如營火地、石橋／溪水、山坡草地、柵欄；SNES 風格，key `v2_` 開頭）、`src/v2/gfx/textures.ts`
- Delete: `src/v2/data/farmMap.ts`、`src/v2/data/regions.ts`（舊 32×24 資料；其 `T`、`walkableTile`、`tileKeyAt`、`reachableFrom` 等共用函式搬到 `data/maps.ts` 或 `core/explore.ts`，並更新所有 import）
- Test: `tests/v2/maps.test.ts`（取消 skip，補完整）、`tests/v2/explore.test.ts`、`tests/v2/regions.test.ts`

**Interfaces:**
- Produces: 三張地圖的完整 `tiles`／`regions`；`MAPS[id].regions` 的 id 符合 Task A 的集合（每張：安全區＋各擋路者的 pocket region）；`walkableTile(ch)`、`tileKeyAt(ch,x,y)`（草地變化格）仍可用。
- Consumes: Task A 的 `MapDef`／`Door`／`Obstacle.map`。

規格要點：
1. **農莊小鎮**：有嘟嘟博士站位 (3,7)（不可走，NPC 格）；出生 (4,7)；東邊一條主路 y=7；猜拳小孩 (9,7) 站在樹牆缺口、落葉堆 (14,7) 站在第二道缺口；門 (17,7) 在右緣。安全區是左側出生區（含 (3..8,*) 附近），中段與右段是 pocket。有民宅、菜畦、花、樹等裝飾，小動物（雞、狗）空間。
2. **營地與溪邊**：入口 (1,7)（左緣門 (0,7)）；營火／柵欄 (5,7) 擋主路；入口側為安全區；營地內有營火堆（熄滅的）貼圖位置、帳篷；(9,10) 乾枯種子在主路南側岔路上（旁邊是一小塊乾地菜園，`camp_garden`）；(12,6) 纏住繩結的小羊在主路北側往山坡的路上（曬衣繩、牧場 `camp_pasture`）；(15,7) 斷橋跨一條南北向小溪（`camp_creek`），過橋後往右上到門 (17,4)。
3. **呼呼山坡**：抵達 (2,10)（左下，門 (1,10)）；一條彎彎往上的小路到山頂的小花圃；花盆 (9,6) 站在花圃入口缺口，後面 (9,4) 是呼呼怪站位（NPC 格，不可走，在 `hill_top` region 內）；山坡草地、石頭、風車、樹。
4. 每個擋路者站在缺口格（左右或上下兩側不可走）；通過前擋路者格不可走，通過後可走（沿用 M2 的 `walkable` 判定）。每個 pocket region ≥ 12 個可走格，並有裝飾使「變彩色」看得出差別。**每格恰屬一個 region（每張地圖）**。
5. 玩家抵達點與門格、NPC 站位格、擋路者格互不重疊；抵達點格必須可走。

- [ ] **Step 1: 寫失敗測試**：
  - 每張 18×14 且每格屬一個 region（全覆蓋、不重複）、tiles 只含已定義字元。
  - **可達性**（把未通過的擋路者當牆、NPC 站位當牆）：從 `farm.start` 起；farm 的第 N 位在「只解掉前 N−1 位」時面前可達（全部七位逐一驗證，跨地圖：進入 camp 需通過 ob_leaves，走門切換視為連通）；門 (17,7) 在 ob_leaves 解掉前不可達；camp 的 (17,4) 門在 ob_bridge 前不可達；hill 的 ob_pot 面前可達但 (9,4) 以後（呼呼怪站位旁）不可達直到解掉；每個 pocket 在其擋路者通過前不可達、通過後（連同前置）可達；水 (9,10) 的面前在解掉火之後可達、且不需要先解剪／石。
  - 回頭：camp 的 (1,7) ↔ farm (16,7)、hill (2,10) ↔ camp (16,4) 抵達格可走、門格可走。
  - 每個 pocket ≥ 12 個可走格；步行距離（BFS）從各圖入口到該圖每位擋路者面前 ≤ 40 步。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作** 三張地圖、必要的新地形貼圖、刪除舊資料並修正所有 import（場景暫以 Task C 之前的轉接層能編譯為止，仍標 `TODO(M2b-TC)`）。
- [ ] **Step 4: 目視驗證**：Playwright（playwright-core＋系統 Edge；scratchpad 內寫腳本，不進 repo）逐圖截圖（用 `farm().teleport` 或暫時除錯入口；若 Task C 前場景無法顯示新地圖，改用一支獨立頁面腳本把 `MAPS[id].tiles` 用貼圖畫成 canvas 放大 3 倍，灰／彩兩版並排），確認版面、缺口、裝飾、灰彩分區。路徑寫進報告檔，並自己看圖修正。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2b：三張 18×14 主題地圖與可達性測試`）

---

### Task C: 多地圖場景、門切換、工具鈕右下

**Files:**
- Modify: `src/v2/scenes/Farm.ts`（可更名 `World.ts`，一併改 import；若改名請同步 `ui/stage.ts`、`main.ts`、測試）、`src/v2/main.ts`、`src/v2/ui/panels.ts`（移除 table 流程）、`src/v2/style.css`、`src/v2/gfx/textures.ts`
- Create（建議）: `src/v2/scenes/critterLayer.ts`（把小動物與派對編排從場景抽出：`syncCritters`、`spawnCritter`、`updateCritters`、`critterSay`、`fx` 等；以小介面接場景：`walkable`、`tx/ty`、`save`、`time`、`tweens`、`add`）
- Test: `tests/v2/mapSwitch.test.ts`（純邏輯部分）

**Interfaces:**
- Produces:
  - 場景：`loadMap(id: MapId, arrive?: Pt, fade = true)`（重建該圖的區域圖層、擋路者、NPC、小動物，鏡頭置中；切換時凍結輸入、淡出淡入約 300ms、完成後解凍）；`FarmScene.debug()` 增加 `mapId`；`teleport(x,y)` 仍可用（目前圖內）、新增 `goto(mapId, x, y)` 除錯用。
  - 存檔：換圖後 `setMap` 並由 `main.ts` 持久化；載入遊戲時回到存檔的 `mapId`（無效則 farm）與地圖出生點（或存檔位置不存，直接 `start`／上次門的抵達點：簡化為進入該圖的抵達點，新遊戲 farm.start）。
  - 純函式（可測）：`nextMapFor(mapId,x,y): {to:MapId; arrive:Pt}|null`（只看門表）；`arriveFor(mapId, from?:MapId): Pt`（回頭抵達點，用於載入存檔與門）。
  - 合成台物件移除：`FarmHooks.onInteract` 的 `{kind:'table'}` 分支與場景裡的桌子貼圖／互動刪除（`v2_table` 貼圖可留作未用或刪除）。博士站位 farm (3,7)。
  - HUD：⚒ 🎒 📖 三顆工具鈕改為右下角直排（互動鈕上方），各 ≥56px；左上進度 `通過 n／7` 不動；疊層開啟時 D-Pad／互動鈕／工具鈕同樣隱藏或不擋（沿用 Task 5 機制）。
- Consumes: Task A/B 的 `MAPS`、`Door`、`Obstacle.map`、`doorAt`、`zoneColored`、`regionIdAt`。

規格要點：
1. 一次只存在一張地圖的物件；切換時舊圖物件（圖層、擋路者、NPC、小動物、tween）要完整銷毀，避免洩漏。小動物只出現在 `critterMapOf(save,key)` 的那張圖；`craft` 做出新彩蛋時 `recordCritter(save,key,currentMap)`（由 `main.ts` 或場景的 onCrafted 處理）並立刻出現在當前地圖。
2. 門：走到門格或面對門按互動／點門就切換；門格要有視覺（路口的標示／地面箭頭貼圖，簡單即可）；進圖抵達點在規格；從哪裡來就回哪裡（回頭抵達點）。切換期間不可再次觸發。
3. 擋路者／NPC／氣泡／波紋／灰彩層邏輯沿用 M2，只是改成「當前地圖」範圍；`refresh()` 只處理當前地圖，但通過擋路者的 `solved` 影響所有地圖（跨圖一致）。
4. 派對與 `needsParty` 的**觸發地點改在 hill**（Task D 完成編排）；本任務只保證：在非 hill 地圖解開最後一位不可能（ob_pot 在 hill），並保留 `maybeParty` 呼叫點。
5. 鏡頭：18×14 地圖（288×224）小於畫面時置中，不捲動（沿用 M2 的 bounds 置中邏輯）。
6. 拆出 `critterLayer.ts` 時行為不變、測試照過；`Farm.ts` 縮到合理大小。
7. 載入存檔：`mapId` 在 `camp`／`hill` 時，要顯示對應圖與已通過的狀態（顏色、擋路者、彩蛋位置）。

- [ ] **Step 1: 寫失敗測試**：`nextMapFor` 在三張地圖的門格與非門格；`arriveFor` 回頭點；`critterMapOf` 與 `recordCritter` 整合（做兩隻不同圖的彩蛋，`ownedCritters(save,'camp')` 正確）。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作**（場景、main、CSS、拆檔）。
- [ ] **Step 4: 瀏覽器驗證**（Playwright，1024×768 與 390×800，`?pad=1`；scratchpad）：新遊戲 → 農莊畫面；setSave 解掉 ob_rps 與 ob_leaves 後走 `goto`／實際走到門 (17,7) → 營地，驗證抵達點 (1,7)、`debug().mapId==='camp'`、存檔 `mapId` 為 camp、回頭抵達農莊 (16,7)；到山坡 (2,10) 再回營地 (16,4)；切換中不能操作、切完不凍結；工具鈕在右下且 ≥56px；在營地做出一隻貓，換到農莊貓不在、回營地貓在。逐圖截圖並自己看圖修正。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2b：多地圖場景、門點切換與右下工具鈕`；拆檔另一個 commit 亦可）

---

### Task D: 呼呼怪與連鎖因果劇情、山坡結局

**Files:**
- Modify: `src/v2/data/story.ts`（台詞）、`src/v2/data/obstacles.ts`（intro／clue／done 改寫為連鎖因果）、`src/v2/scenes/Farm.ts`（或 `World.ts`）＋`src/v2/scenes/critterLayer.ts`（結局編排）、`src/v2/main.ts`（轉場／自言自語觸發）、`src/v2/gfx/characterArt.ts`（呼呼怪）、`src/v2/gfx/textures.ts`
- Create: `src/v2/gfx/fireworks.ts`（彩色注音煙火粒子）
- Test: `tests/v2/story.test.ts`、`tests/v2/characterArt.test.ts`

**Interfaces:**
- Produces:
  - `data/story.ts`：`DOCTOR_INTRO`（改寫，含「霧好像是從山坡那邊吹來的」）、`DOCTOR_HINTS`（沿用，依進度提示並符合新地點）、`CAMP_ARRIVE: string[]`（首次進營地）、`HILL_ARRIVE: string[]`（首次進山坡）、`OVERHEARD: [string, string]`（呼呼怪兩句，說話者「遠處的聲音」）、`HUHU_APOLOGY: {who:string; text:string}[]`、`PARTY_LINES`（改寫為山坡版：呼呼怪、夥伴、博士、婆婆、爺爺）。
  - `OBSTACLES[*].intro/clue/done` 依規格連鎖因果改寫（每位 intro 點出風的原因；done 指向下一位或山坡）。
  - 貼圖：`v2_npc_huhu`（呼呼怪，約 16×24，圓滾滾的小風之精靈／雲狀毛球，大大的嘴，表情寂寞）與灰白版 `v2_npc_huhu_g`（`ensureGrey`）；`npcTextureKey('huhu')`。
  - 觸發：`main.ts` 在地圖切換完成後：`camp` 且未看過 `camp1`→播 `CAMP_ARRIVE` 並 markSeen；接著（同一次到達或其後）`overheard1` 未看過→播 `OVERHEARD[0]` 並 markSeen；進 `hill` 且未看過 `hill1`→播 `HILL_ARRIVE`；解開 `ob_bridge` 並關閉疊層後（`resume` 時偵測）`overheard2` 未看過→播 `OVERHEARD[1]`。全部用 `.dock` 對話框、凍結／解凍成對、不與派對／博士開場重疊（排隊依序播）。
  - 結局：`needsParty(save)` 在 hill 且 resume 後成立時：呼呼怪由灰轉彩色（`v2_npc_huhu_g`→`v2_npc_huhu` 淡入）、走出一步（或原地）→ `HUHU_APOLOGY` → 星星婆婆與金幣爺爺登場（沿用 M2 NPC 貼圖）、嘟嘟博士也出現 → 彩色注音煙火（`fireworks.ts`：用 37 個注音符號當粒子文字，隨機彩色、往上炸開再落下，持續約 4 秒，符號 Text 需 `resolution: view.zoom`；總粒子數上限控制效能）→ `partyCritters(save)` 的動物全部傳送到山坡（補圖層：非當前圖的彩蛋也要生成貼圖與行為），站位在山坡空地、一起上下跳舞 → `PARTY_LINES` → `markSeen('partySeen')` 存檔；之後留在山坡，NPC 與動物留著（再次進山坡仍在；彩蛋動物仍各待在自己的地圖，只有派對當下集合）。
- Consumes: Task A–C。

規格要點：
1. 台詞風格：繁體中文、短句、友善、不嚇人；呼呼怪不是壞人。每位擋路者 intro≤2 句、clue 1 句、done≤2 句。所有台詞都要放在 `data/story.ts`／`data/obstacles.ts` 資料裡，不要寫死在場景程式。
2. 呼呼怪的 NPC 格 (9,4)（hill）在結局前是不可走的灰白 NPC；點它（走到旁邊）可對話：花盆未解開時說「…………」類簡短反應（`HUHU_IDLE`，1 句，如「（它縮成一團，不敢看你）」）。結局後不再是障礙但仍可互動說一句道謝。
3. 煙火與派對不得阻塞太久：對話可逐句點「下一句」；煙火在對話進行中同時播放；玩家按 Esc／關閉 = 結束對話但不重播（沿用「關閉即 markSeen」，並保證關閉後動物與 NPC 仍就定位）。
4. 沒有彩蛋時 `partyCritters` 的替身（羊雞狗貓）要用場景模板上場，不寫入存檔 items。

- [ ] **Step 1: 寫失敗測試**：`CAMP_ARRIVE`／`HILL_ARRIVE`／`HUHU_APOLOGY`／`PARTY_LINES` 非空；`OVERHEARD` 恰兩句且說話者正確；每位擋路者 intro/clue/done 非空、長度限制、intro 含風相關字詞（例如「風」）、done 不含空字串；呼呼怪貼圖矩形、≥3 色、無純黑、灰白版存在。
- [ ] **Step 2: 跑測試確認失敗**
- [ ] **Step 3: 實作**（劇情資料、呼呼怪美術、觸發排隊、結局編排、煙火）。
- [ ] **Step 4: 瀏覽器驗證**（Playwright，1024×768；scratchpad）：全新存檔 → 開場；解 rps、leaves → 進營地 → 轉場台詞＋自言自語第一句；解 fence/seed/knot/bridge（用真實面板流程）→ bridge 之後自言自語第二句；進山坡 → 轉場台詞；做出貓、花、雲、星（四種行為）→ 解 pot → 結局序列（截圖：呼呼怪灰白、轉彩色、煙火進行中、動物集合跳舞）；再做一次**零彩蛋**的存檔 → 派對由替身動物完成；重新載入不重播。逐項看圖並修正。
- [ ] **Step 5: tsc 乾淨、全部測試通過；Commit**（`二代 M2b：呼呼怪連鎖因果劇情與山坡結局派對`）

---

### Task E: 文件、整體煙霧測試與給使用者的截圖

**Files:**
- Modify: `AGENTS.md`（只改那一條二代長條目：改成三張 18×14 地圖、門與抵達點、存檔 `mapId`／`critterMaps`、新劇情與呼呼怪、結局在山坡、工具鈕位置；其餘不動）

- [ ] **Step 1:** 更新 `AGENTS.md` 二代條目（內容與程式一致，名稱先 grep 驗證）。
- [ ] **Step 2:** 完整煙霧腳本（Playwright，scratchpad，桌面 1024×768 `?pad=1` 與手機 390×800 各一次）：空存檔 → 選夥伴 → 開場 → 用真實 UI 依序合成並使用 7 件道具（跨三張地圖，用門切換，必要時 `goto` 輔助但門切換至少實測一次每道門的往返）→ 中途做 5 隻彩蛋（貓、魚、花、雲、星）→ 結局派對一次 → 重新載入不重播 → 零彩蛋路徑再跑一次派對。檢查沒有 pageerror／未預期 console error、每次關閉面板後場景未凍結、HUD `n／7` 正確、存檔 `mapId` 正確。印 PASS／FAIL。
- [ ] **Step 3:** 為使用者截圖（1024×768）：農莊小鎮、打開合成台（含右下工具鈕）、營地與溪邊、呼呼山坡、結局派對（煙火＋動物跳舞），檔名清楚（例如 `final-1-farm.png`…），放 scratchpad，報告裡列完整絕對路徑。
- [ ] **Step 4:** `npx tsc --noEmit`、完整 `npx vitest run`（known transient 重跑一次）、`npm run build` 全過。
- [ ] **Step 5: Commit**（文件 commit；若煙霧測試找到並修了 bug 則另有 commit）。
