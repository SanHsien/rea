# 決策紀錄

## 2026-12-22 只維護 Windows

維護者只使用 Windows。產品測試、整合、SQLite、打包與安裝驗證以 Windows x64 為準。Linux runner 只負責低成本、平台無關的檢查。保留上游 macOS、Linux 產品碼，不承諾相容性。平台專屬測試須逐例說明略過原因。

完整 CI 採六個 Windows x64 分片。第二次實跑最慢的分片已接近一小時，暫不再減片。fast tier 的 source 測試併入同一批六個分片（各分片先跑 source 的 k/6，再跑 built 的 k/6），不另設單程序的 `Source tests` job：它在 Windows 上超過 10 分鐘上限。依賴 Linux 工具鏈或 Termux 的十份工作流程存放在 `.github/upstream-workflows/`，供核對上游契約，GitHub 不會執行它們。Windows 分片無法證明這些平台的真實提供者可用。Windows 套件驗證產物僅供測試，不能代替上游發佈證明。

瀏覽器驗證要求一般使用者權限。只有 GitHub 託管的 Windows runner 會建立短生命週期的本機帳戶，授予工作目錄修改權，結束時撤銷授權並移除帳戶。此流程不適用於開發電腦或自管 runner。

回貢前從目標上游版本另開乾淨分支，只挑可共用的產品修正與回歸測試。若從 fork 分支整理，依該版還原 `.github/workflows/`（含 Hopper 與封存的工作流程）、移除 fork 的封存副本、還原 `scripts/ci/`、工作流程測試與平台矩陣，核對 CI required 的依賴與分片，移除 fork 專用文件及略過條件。通過上游各平台驗證後，另取得維護者明確授權才可送出。

### 已知失敗清單

Windows 上尚未通過的測試列在 `scripts/ci/known-failures-windows.json`（測試檔＋完整測試名稱）。全部測試照跑，CI 的測試指令經 `node scripts/ci/known-failures.mjs run -- <指令>` 判定：清單外的失敗、未列入的載入或 hook 錯誤、未處理的例外、沒有報告或沒有測試都算紅燈。清單內已通過或已消失的項目只印提醒。Stryker 預檢用 `scripts/ci/stryker-preflight*.config.mjs` 走同一份清單，因此不驗 Stryker 的 Vitest runner 外掛。

清單只減不增。修好測試後，下載 CI 的 `test-results`（內含 `test-outcome.json`）、`reverse-tools-quality-*`、`test-outcome-windows-*` 報告，重新產生：

```
node scripts/ci/known-failures.mjs update <報告.json>...
```

預設只移除；確定要收新增項目時才加 `--allow-additions`，並在 commit 說明原因。不穩定的測試（目前已見：EVM 清理重試、`cliTokenWindowOutput` 的 agent-only 呈現、`ghidraClient` 的 MZ 比較關閉失敗與 preauthentication 重連）可能單次通過；重新產生時把多次 run 的報告一起傳入，任一份仍失敗就會保留。

`verify:ghidra:loader-relocation` 需要 Linux Ghidra 與 ELF linker，本 fork 的 CI 不跑；回貢前連同 `.github/workflows/ghidra-bridge-sources.yml` 一起還原。

## 2026-12-21 降低 fork 的 GitHub Actions 用量

12 月 20、21 日 GitHub 再次因用量暫停 fork 的 Actions。Release 保留上游守衛，取消 main push 與 PR 關閉觸發，避免空跑。CI timings 與 Mutation sweep 改手動。CodeQL 與 Dependency freshness 取消排程，保留原有事件與手動入口。Upstream check 不變。

Dependabot 觸發或建立的 PR 只做變更規劃、靜態檢查、單一 Linux 建置與一組工作流程測試，保留結果彙整與必要檢查。即使加上 `ci:full` 也不展開完整矩陣。PR 標題檢查照常。需要完整驗證時手動執行 CI。

這些調整只適用於 fork。向上游提出 PR 前，還原上游的觸發條件、CI 選擇邏輯與對應測試。

## 先前決策

- **2026-11-08 依賴新鮮度重新評估（第二輪）**：registry 在 2026-11-05 至 11-07 又發佈 `frida` 17.26.2、`knip` 6.44.2、`oxfmt` 0.77.0、`oxlint` 1.92.0、`playwright-core` 1.65.0、`plist` 5.1.0，Dependency freshness 因此轉紅（`plist` 原本沒有 deferral 條目）。六個版本發佈都不到 7 天冷卻期（最早的 `playwright-core` 1.65.0 在 11-05 20:17 UTC），新版相容性也沒驗證，所以一律不升版，只在 `.github/dependency-deferrals.json` 更新 `deferredLatest` 並寫明日期與理由；`plist` 新增條目。冷卻期過後重新評估，不以延後視為已驗證。
- **2026-11-08 以 npm `overrides` 修補 `minimatch`／`glob` 的 8 筆 moderate 告警**：維護者授權艦隊規劃長裁決，依下列證據決定修補而非接受風險。
  - 現況證據：修補前 `npm audit` 8 筆 moderate（GHSA-g3hv-75wg-m249：`minimatch` 7.0.0–11.0.0；GHSA-3g3m-2fjr-6pw4：`glob` 9.0.0–14.0.1），傳播到 `@electron/asar`、`frida`、`@stryker-mutator/core`、`@google-automations/git-file-utils`（release-please 鏈）。`npm audit --omit=dev` 仍有 4 筆，因為 `@electron/asar` 與 `frida` 在 `dependencies`。npm registry 上 `frida` 最新為 17.26.2，依賴仍是 `minimatch ^10.0.1`，升 Frida 無法解決；`@electron/asar` 最新 4.3.1。
  - 可達性（讀碼，不是動態驗證）：本專案只從 `@electron/asar` 取 `getRawHeader`、`uncache`（`src/artifacts/AsarArtifactReader.ts:18`），不呼叫其 `glob`／`minimatch` 打包路徑；`frida` 的 `minimatch` 只出現在 `Device.getProcess(name)`（`node_modules/frida/build/src/frida.js:433`），`src` 內沒有呼叫 `getProcess(`。所以現行用法多半碰不到漏洞程式，但依賴圖與審計報告仍會亮，故仍選擇修補。
  - 決定：`package.json` 新增四個範圍限定的 override（不做全域覆蓋，因為 release-please 的 `code-suggester` 經 `glob@7.2.3` 需要 `minimatch@3`，全域升 11 會弄壞它）：`@electron/asar` → `glob` 14.0.2、`minimatch` 11.0.1；`frida`、`@stryker-mutator/core`、`@google-automations/git-file-utils` → `minimatch` 11.0.1。版本選的是各告警範圍之後的第一個修補版（`minimatch` 11.0.1 修 GHSA-g3hv-75wg-m249、`glob` 14.0.2 修 GHSA-3g3m-2fjr-6pw4），且發佈已超過 7 天冷卻期（2026-10-27）；較新的 `minimatch` 11.0.5（2026-11-05）、`glob` 14.0.4（2026-11-06）不到 7 天，不採用。`minimatch` 11.0.1 依賴 `@isaacs/nonrecursive-glob-match ^1.0.1`，未釘版會解析到 2026-11-05 才發佈的 1.1.0（同樣不到 7 天），所以另加頂層 override 把 `@isaacs/nonrecursive-glob-match` 釘在 1.0.3（2026-10-28），鎖檔不會解析到 1.1.0。`npm install --package-lock-only --ignore-scripts` 後 `package-lock.json` 移除根層 `glob`、`minimatch`，改為各 override 範圍內的巢狀 `glob` 14.0.2、`minimatch` 11.0.1 與 `@isaacs/nonrecursive-glob-match` 1.0.3，並把 `path-scurry`、`lru-cache` 更新到 3.0.0、11.5.3（皆已發佈超過 7 天）；`minimatch` 11 的 engines 是 `20 || >=22`，仍涵蓋 `.nvmrc` 的 Node 24。
  - 驗證：`npm audit`（含 dev 與 prod）為 `found 0 vulnerabilities`；Asar 與 Frida 的原始碼測試 53 passed；`npx stryker --version` 為 10.0.0；`npm run deps:check`、`npm run lint`（含模組邊界）exit 0；新增 `tests/conformance/dependencyAdvisories.test.ts` 鎖住鎖檔中不得出現上述兩個告警範圍的 `minimatch`／`glob`，在舊鎖檔上紅燈（`minimatch` 10.2.5）、新鎖檔綠燈。限制：本機只有 Node 26，`test:focused`（需 build，`options.mode` 錯誤）無法執行，所以 `tests/boundary/filesystem/asar*Admission.test.ts` 沒跑，留給 CI 的 Node 24 驗證。
  - 重新評估條件：`frida` 發佈改依賴 `minimatch >=11.0.1`，或上游 `rea` 自行調整這些依賴時，移除對應 override（見 ROADMAP 中期表）。這個 override 是 fork 端偏離，上游同步時要保留或重新判斷。
- **2026-11-06 依賴新鮮度重新評估**：依既有「隨上游正式版本同步」政策，對 19 筆新落後或延後失效的精確釘版更新 `.github/dependency-deferrals.json`，逐筆記錄理由與當前 `deferredLatest`；不更動釘版、lock、Node 支援下限或 workflow。新版相容性尚未驗證，registry 超過各記錄版本即重新要求評估。
  - `npm ci --ignore-scripts` 後才執行新鮮度檢查；未安裝依賴時 `npm outdated` 會回空集合，不能作為全部最新的證據。
  - 本次 `npm audit` 有 8 筆 moderate、0 high、0 critical（含間接依賴傳播），不是零漏洞。涉及 `glob` 的 GHSA-3g3m-2fjr-6pw4 與 `minimatch` 的 GHSA-g3hv-75wg-m249；Frida 17.25.2 仍依賴 `minimatch ^10.0.1`，更新 Frida 本身無法解決後者。安全修補與相關套件遷移另列 ROADMAP，不以新鮮度延後視為風險已消除。

- **上游基準**：`morluto/rea` `main`（MIT）。
- **2026-10-27 同步到上游 `rea-agents-6.8.0`：以 release 為單位的淨樹同步（PLAYBOOK §5 的有記錄例外）**：
  - 規模：前次水位 `988494a` 之後 1914 個 commit、約 +99 萬行，PR 1017 筆、issue 1321 筆。fork 是壓縮過的單一歷史、與上游沒有共同祖先，§5 的「逐項移植」在這個量體做不到。
  - 作法：本機建立一個從未推送的合成 commit（父為 `988494a`、樹等於 fork `main`）恢復三方合併的共同基底，合併 `rea-agents-6.8.0` 解完衝突後，只把合併結果的樹以單一 commit 接在 fork `main` 上；上游歷史不進 fork。
  - 目標選正式版本而不是 `main` 尖端：上游一天多次變動，正式版本是上游驗過的穩定點。之後仍以正式版本為粒度追蹤：`tools/upstream_baseline.json` 改為 `track: release`（`release_tag_prefix: rea-agents-`、`ticket_cutoff: release`），發布後才開的 PR／issue 留給下一個正式版本一起看；`tools/check_upstream_updates.py` 換成 repo-fleet-ops 正本（`84bc069`，逐位元組相同），workflow 以 `--ticket-cap 3000` 執行。
  - 保留：Windows 強化（上游已有等效修正的採上游）、繁中預設 README 與只留英文／繁中的語系政策、`zod` 4.6.7 與 `fast-uri` 3.1.9 安全修補。
  - Workflow：發佈鏈 `release.yml`（`merged-release`、`release-please`）、`release-recovery.yml`（`verify`）、`website-pages.yml`（`prepare`）加上 `github.repository == 'morluto/rea'` 守衛，fork 不會發佈 npm／MCP Registry 或部署網站。
  - 衝突處理、workflow 與供應鏈審查、PR／issue 分流與觸發條件：[`docs/records/upstream-sync-evaluation-2026-10-27.md`](records/upstream-sync-evaluation-2026-10-27.md)。
  - 同步後補充（推送後 fork CI 發現）：`tests/boundary/filesystem/ciPrHealth.test.ts` 的假 PR 日期固定，超過報告 14 天回看就失效，套用上游 `main` 的同一行修正（#7349 其中一段）；新落後的 5 個釘版（`isomorphic-git`、`oxfmt`、`oxlint`、`release-please`、`stream-chain`）記入 `.github/dependency-deferrals.json`（`release-please` 被 `patches/release-please+17.3.0.patch` 綁定版本）。
  - `tests/boundary/cli/cliJsonStdinCli.test.ts`（與 `tests/fixtures/cliJsonStdinProbe.mjs`）改用上游 `main` `e3066c170` 的版本：fork 的 `zod` 4.6.7 改變子程序啟動時的堆積用量，6.8.0 版測試的固定輸入大小剛好落在邊界；上游升級 zod 時改成依子程序實際堆積上限計算輸入大小。
  - Dependabot 警示 #5（`qs`，GHSA-6pq8-jhm2-2vcw，medium，dev）：上游以 `overrides.typed-rest-client.qs` 釘在 6.16.0（受影響範圍 `>= 6.7.0, <= 6.16.0`），fork 把 override 升到修補版 6.16.1（同 minor 的修補版，鎖檔只變這一筆，來源 registry.npmjs.org、沒有 install script），`npm audit` 為 0。上游跟進後回到上游值。
  - Dependabot 警示 #6（`vite`，GHSA-8g5g-mxqh-grgj，medium，dev，2026-11-04）：上游以 `overrides.vitepress.vite` 釘在 6.4.4（受影響範圍 `= 6.4.4`），fork 把 override 升到同 minor 修補版 6.4.5（鎖檔只變 `node_modules/vitepress/node_modules/vite` 一筆，來源 registry.npmjs.org，`npm install --package-lock-only --ignore-scripts`；同時以 `npm run licenses:generate` 重產 `licenses/npm-dependencies.txt`）。頂層 `vite` 8.3.5 不受影響。同期 `Dependabot Updates` 失敗（run 41802311525）的錯誤類型是 `pull_request_exists_for_latest_version`：vite 的 security update 撞上已關閉的 PR #1（vite 8.3.5）；告警關閉後該 job 不再處理 vite。上游跟進後回到上游值。
  - 本機驗證用 Node 24.22.1（`.nvmrc`）：Node 26 已移除 `stripTypeScriptTypes` 的 `mode: "transform"`，`scripts/lib/verifier-source-loader.mjs` 會丟 `ERR_INVALID_ARG_VALUE`（上游程式，未改）。
- **2026-10-28 `src/` 底下 12 筆 CodeQL 告警的判讀（上游程式帶進來，fork 未改這些行）**：8 筆在產品程式、4 筆在 `src/` 內的測試檔。逐筆讀原始碼與 CodeQL 資料流，沒有一筆需要在 fork 先修；理由也寫在各告警的 dismiss 說明上。
  - 誤報（false positive）：
    - #119 `src/hopper/HopperFileOffset.ts:138`、#31 `src/filesystem/RegularFile.ts:103`（`js/insecure-temporary-file`）：兩處都是 `open(path, O_RDONLY | O_NONBLOCK …)`，沒有 `O_CREAT`，不會在暫存目錄建立檔案；CodeQL 資料流裡的暫存目錄來源全部在 `*.test.ts`。
    - #97 `src/native/SignatureTargetBinding.ts:329`（`js/file-system-race`）：`lstat` 後以 `O_NOFOLLOW` 開檔，再用 `fstat` 比對 dev／ino（`identity(opened) !== identity(before)` 即中止），正是避免 TOCTOU 的寫法。
    - #38 `src/artifacts/SafeOutputTree.ts:317`：讀回時以 `O_NOFOLLOW` 開檔，`hashOutputFile` 會比對 `fileIdentity` 與內容雜湊。
  - 真實但低風險，不修（won't fix）：以下都是「先檢查、再用路徑讀」的空檔，但被讀的檔案都在本程式自己的目錄（同一使用者），能在空檔換檔的人本來就能直接改這些檔案，沒有跨權限邊界。
    - #96 `src/application/decompileDirectory/exportTree.ts:606`：`lstat` 後 `open(O_NOFOLLOW)`，未再比對身分；讀的是使用者指定輸出目錄裡本程式寫的 journal。上游 `main` 同一段完全相同。
    - #41 `src/javascript/analysis/JavaScriptAnalysisWorker.ts:714`：`stat` 檢查大小後 `readFile(path)`；檔案在 runtime 自有的 `PrivateRuntimeRoot`（POSIX 上是 `mkdtemp`，只有擁有者可寫）。上游 `main` 仍是同樣寫法（只改成讀 bytes）。
    - #42 `src/kuna/KunaProjectCache.ts:1062`：`stat` 檢查大小後 `readFile`；manifest 在 `REA_KUNA_CACHE_DIR`（或使用者快取）下。上游 `main` 已改寫這段（`8b7ee48a4` 等），仍是先 `lstat` 再讀。
    - #39 `src/flutter/FlutterBuildProvider.ts:1046`：重新開啟本程式剛寫進 `mkdtemp` 目錄的 `libapp.so`，緩衝區固定為宣告大小 +1，不會超讀。上游 `main` 相同。
  - 測試碼（used in tests）：#45、#46 `src/process/capture/FilesystemSnapshot.test.ts:69/161` 是測試故意換掉檔案來驗證身分偵測；#19、#20 `src/process/ExecFileOutput.test.ts:130/218` 用 `JSON.stringify` 把測試自己的暫存路徑組進子程序腳本。
  - 重新評估的觸發條件：下次同步上游後 CodeQL 重掃仍報；任一路徑改為讀取其他使用者可寫的位置（共用目錄、未經 `mkdtemp` 的暫存路徑）；或上游修掉其中一處（那時隨同步採用）。
- **2026-10-28 偏離上游：測試選擇（test selection）改以檔案傳給測試報告**：
  - 現象：6.8.0 同步後每次 push 的 `CI` 都在 `Portable tests` 的「Summarize slowest test files」以 `Argument list too long` 失敗（`81fc588cc` run 40549915887、`41df03d11` run 40672948317）。`scripts/ci/baseline.mjs` 只拿「main 上最近一次成功的 push run」當基準，同步後沒有成功的 push run，基準停在同步前的 `c9f13283`（差 4739 檔）；push 的 `planTestSelection` 會附上全部變更路徑，這份 JSON 經 `CI_TEST_SELECTION` 環境變數傳入步驟，超過 Linux 單一環境變數 128 KiB 的上限。只要 push 不成功基準就不前進，所以會一直失敗。
  - 不偏離上游的作法走不通：push 不會進 full tier（`plan.mjs` 只有 schedule、workflow_dispatch 與 PR 的 `ci:full` 標籤會），而 baseline 只認 push 事件，dispatch 或排程的全量 run 都不能當基準。
  - 改動（最小）：`plan.mjs` 把選擇寫到 `.cache/ci-test-selection/plan.json`，`changes` job 上傳成 artifact `ci-test-selection-plan`，`Portable tests` 下載後以 `CI_TEST_SELECTION_FILE` 交給 `scripts/ci/test-report.mjs`；不再經 job output 與環境變數（`test_selection` output 已移除）。測試：`tests/boundary/filesystem/ciTestReports.test.ts` 新增 4000 個變更路徑（超過 128 KiB）從檔案讀取的案例，`ciChangeScope.test.ts` 改驗檔案。
  - 觸發條件：下次同步上游時檢查 `ci.yml`、`scripts/ci/plan.mjs`、`scripts/ci/test-report.mjs` 的衝突；上游修掉同一缺陷（或改成不經環境變數傳遞）後，撤回本改動、採上游版。上游 `main`（`df7119aee`）仍是同樣寫法，列為觀察，不對上游開 PR 或留言。
- **2026-10-31 `scripts/` 底下 3 筆 critical `js/request-forgery` CodeQL 告警的判讀（上游測試／驗證治具帶進來，fork 未改這些行）**：3 筆皆為測試或驗證治具，無一筆為生產環境代碼，亦無一筆需要在 fork 先修；結論已同步寫入各告警的 dismiss 說明中。
  - 誤報（false positive）：
    - #7 `scripts/fixtures/page-cdp-proxy.mjs:151`：測試用 Chrome CDP loopback 代理。雖然 CodeQL 標記 `request.url` 流入 `fetch`，但程式在第 17 行已對路徑做嚴格白名單檢查（`request.url !== "/json/version" && request.url !== "/json/list"`，非兩者則立即 404 返回），實際傳入 `upstreamJson` 的 `path` 僅能為兩個常數字串之一，無法構造 SSRF 或存取非預期路徑；且服務僅監聽本機 127.0.0.1 隨機 TCP port。
  - 測試碼（used in tests）：
    - #8 `scripts/lib/browser-scenario-service-worker-setup-e2e.mjs:62`：Playwright E2E 測試專用的 loopback proxy，用於模擬 CDP 連線時 service worker 握手逾時與延遲等異常情境。伺服器僅監聽本機隨機 port，僅供本地測試與 Chrome/Playwright 連線，非對外公開服務。 資料流為真實但不修：`new URL(incoming.url, upstream)` 未鎖 host，`//host/path` 或 absolute-form 請求行會改打該 host（Node 26.12.1 實測）。不修的根據：前提是已能連到本機隨機 port，請求不帶標頭，只在 E2E 期間存活；由 `verify-real-browser.mjs` 經 `real-browser.yml`（`ci.yml:1001`）執行，不在 npm `files` 內。
    - #77 `scripts/verify-package-update.mjs:68`：打包更新驗證腳本中的本機 mock npm registry 治具。僅監聽 127.0.0.1 隨機 port 供本地 npm 執行測試，目標主機硬編碼為 `https://registry.npmjs.org`，非生產環境代碼。 執行路徑：由 `verify-package.mjs`、`verify-windows-package.mjs` 呼叫，跑在 `ci.yml:720`、`ci.yml:942`；上游 `release.yml:366` 的 qualification 會呼叫 `ci.yml`，是發版前驗證的一環（fork 有 repository 守衛不發版），但不在 npm `files` 內，不隨套件交付。host 前綴實測：`@host`、`.host` 被 Node parser 回 400，absolute-form 只得到不合理的 `registry.npmjs.orghttp`。
  - 重新評估的觸發條件：若任一檔案改為生產執行期依賴或對外公開暴露服務，或上游重構／修復該段測試治具時隨同步採用。
- **只留 `main` 分支，不提前合併上游 WIP 分支**：
  - 138 條分支（舊 release、修復分支、實驗分支與 bot 分支）名稱與 SHA 留存於 [`docs/records/removed-branches-2026-10-16.tsv`](records/removed-branches-2026-10-16.tsv)。
  - 分流評估詳見 [`docs/records/upstream-branch-evaluation-2026-10-16.md`](records/upstream-branch-evaluation-2026-10-16.md)：因上游屬超高頻迭代專案，提前合併 WIP 分支易造成未來同步嚴重衝突；採「跟隨上游主線 `main`」，未來實測遇到特定問題時再按紀錄提取對應修復。
- **fork 不發版、tag 停在 6.5.0、程式對應的上游版本看 `tools/upstream_baseline.json`**：舊有 35 個 tag 名稱與 SHA 留存於 [`docs/records/removed-tags-2026-10-16.tsv`](records/removed-tags-2026-10-16.tsv)；程式已同步到 6.8.0，但 fork 刻意不發版（發佈鏈設有守衛）也不推新 tag。
- **文件與語系慣例**：
  - 根目錄 `README.md` 預設繁體中文，新增 `README.en.md` 英文鏡像。
  - 不保留簡體中文，移除非繁體中文、非英文的所有 README 檔案（`docs/readme/`）與語系目錄（`website/locales/`），僅保留繁體中文與英文。
  - 移除所有宣傳上游的內容（Discord 徽章/社群、Trendshift 排名、Star 歷史圖表、skills.sh 連結與官方防 fork 宣告）。
  - GitHub About 欄位採用雙語（中文在前，`｜` 分隔），清空 `homepageUrl` 並補齊相關 topics。

- **2026-10-24 修補 Dependabot 警示（`package-lock.json`）**：
  - 動到 `package.json`、`package-lock.json`、`.cursor/rules/no-upstream-pr.mdc`、本檔，以及為 `zod` 4.6 所做的兩處最小程式碼調整（`src/cli/omittableDefaults.ts`、`src/domain/offsetDateTime.ts` 的註解與其測試），沒有同步上游。鎖檔由 `npm update vite fast-uri --package-lock-only --ignore-scripts` 產生；`npm ci --ignore-scripts` 驗證。
  - `vite` 8.3.2 → 8.3.5（Dependabot #1、#2、#3：GHSA-587h-7wmj-h5pm high、GHSA-r825-w8mm-5pxw 與 GHSA-698v-4r3x-3vcv medium）。`vite` 是 `vitest` 的 peer，只在 dev 使用；`vitepress` 另有自己的 `vite` 6.4.4，不在受影響範圍。Dependabot PR #1 保持開啟。
  - `fast-uri` 3.1.8 → 3.1.9（`npm audit` moderate，無警示）。
  - lock diff：只有上述兩個版本變動，加上 `vite` 8.3.5 自帶的巢狀 `rolldown` 1.2.15、`postcss` 8.5.31、`@oxc-project/types` 與平台 binding（18 個新條目，全部來自 `registry.npmjs.org`，沒有新的 install script）。
  - **已修 `zod` 4.4.3 → 4.6.7（`npm audit` high，GHSA-mrhx-c7xc-m3w5，無 Dependabot 警示）**：直接相依，lock 內只有一份 `zod`，`@modelcontextprotocol/*` 與 `incur` 都解析到它。
    - 攻擊路徑：`$ZodArray` 對沒有長度上限的陣列會收集每個失敗元素的 issue，超大輸入會耗盡記憶體。MCP 工具輸入（`src/server/registerArtifactTools.ts`、`registerBrowserScenarioTool.ts`）、被分析網站的 cookies／local_storage（`src/domain/browserScenarioCapture.ts`）與外部 MCP 伺服器回傳資料（`src/server/EvidenceMcpServer.ts`）在執行期都會經過 zod。
    - 升級讓 5 個測試失敗，原因有兩個，對外契約都維持和升級前相同：
    1. 省略秒數的時間（`2026-10-09T04:00Z`）：zod 4.6 的 `datetime({ offset: true })` 依 RFC 3339 拒絕，zod 4.4 接受。`src/domain/offsetDateTime.ts` 的手寫正則**不改**，CLI／MCP 仍接受這種寫法（不縮窄輸入），只更新註解。`src/domain/offsetDateTime.test.ts` 的 zod 對照組以具名常數 `INTENTIONAL_ZOD_DIVERGENCES` 只排除「omitted seconds」這一例，並新增獨立測試直接釘住「省略秒數仍被接受、`04Z` 與 `04:0Z` 仍被拒絕」。
    2. `--schema` 的 `required`：`incur`（0.6.1，最新 0.7.1 相同）的 `Schema.js` 呼叫 `z.toJSONSchema` 時沒有帶 `io: "input"`，所以從 zod 4.4 起，帶 `.default()` 的欄位在 `--schema`、`--llms`、MCP 輸出裡就會被列為必填，`src/cli/omittableDefaults.ts` 就是為了抵消這件事而存在。zod 4.6 對這個模組唯一的新變化是：`.default()` 欄位的 `optin` 由 `"optional"` 改成回報 `"defaulted"`，原本的判斷（`optin === "optional"`）因此落空，測試才失敗。現在兩個值都算（仍要求 `optout` 為 `undefined`，單純的 `.optional()` 不受影響），從 zod schema 判斷、沒有寫死欄位名單。`tests/boundary/cli/cliInputSchemaRequired.test.ts` 的期待值完全沒改。
    - 後處理的移除條件：`incur` 呼叫 `z.toJSONSchema` 時帶上 `io: "input"`，並且移除 `presentOmittableDefaults` 後上述測試仍全綠。這是對 `incur` 行為的 fork 端因應，不向上游回報（需維護者另行同意）。
    - 產生檔案的連動：zod 4.6 的 `z.toJSONSchema` 把可為 null 的欄位由 `{"anyOf":[{"type":"string"},{"type":"null"}]}` 改成 `{"type":["string","null"]}`。這是 JSON Schema 寫法的改變，語意等價，沒有寫程式轉回舊寫法。因此 `docs/error-contract.schema.json` 的 `declared_sha256`、`calculated_sha256` 兩個欄位以 `node scripts/generate-error-schema.mjs` 重新產生；`--schema`、`--llms` 與 MCP `inputSchema` 裡所有可為 null 的欄位也會一起變成這種寫法。`licenses/npm-dependencies.txt` 由 `npm run licenses:generate` 重產；`licenses/npm-runtime-notices.txt` 依 lock 內的 integrity 驗證過新 tarball 後更新 `fast-uri` 3.1.9 與 `zod` 4.6.7 的區段（授權文字與舊版逐字相同）及 runtime 指紋。`npm run docs:check:built` 全綠。`npm run docs:generate` 在這台 Windows 機器會因缺少 `native/windows/build` 而中止，所以改為逐一執行它底下的 generator 腳本。
  - **驗證限制**：本機是 Windows，完整 `vitest run` 在未改動的 `main` 也有 1831 個失敗（POSIX 訊號語意、缺少 `native/windows/build` 等），所以用同一台機器的前後差異比對。最終狀態（zod 4.6.7）失敗 1830 個；與 `main` 相比，唯一多出的是 `tests/acceptance/applications/runtime.test.ts` 的「reports a missing target through MCP and structured logs」（全套負載下逾時 15 秒），單獨重跑兩次都通過，屬負載造成的不穩定；`main` 另有 2 個只在基準線失敗的測試。`typecheck`、`lint`、`format:check`、`metadata:check`、`knip`（先 `npm run compile`）全綠；`offsetDateTime.test.ts` 與 `cliInputSchemaRequired.test.ts` 共 35 項通過。完整 gate 原本以 GitHub Actions 的 `CI` workflow 為準，但它在 main 上已有既存失敗：2026-10-24 手動觸發的 run 40087950360 在 `test`、`test-shard` 兩條 lane 發生 JavaScript heap out of memory，與本變更無關；截至本次提交，本 PR 目前的 head 尚無 `CI` 結果。因此本次以上述本機閘門加 fresh 審查驗收，main 的 OOM 另案修正。
  - 補上 `.cursor/rules/no-upstream-pr.mdc`（這個 fork 先前沒有），規定 PR、push、release 只打 `SanHsien/rea`。
- **2026-10-24：`cli-boundary` 測試 worker 堆積上限由 384 MB 調為 768 MB**（2026-10-28 已被上游取代：`rea-agents-6.8.0` 自行量測後改為 512 MiB，且 `ciTestProjects` 測試釘住該值，fork 改採上游；若 full tier 加 coverage 再出現 OOM，回到 768 MB 並同步更新該測試）：
  - 現象：`CI` 手動 run 40087950360（main `0379e16`，full tier、開 V8 coverage）的 `Test shard (6/6)` 在 `tests/boundary/cli/adbWindowFocus.test.ts` 發生 `JavaScript heap out of memory`（worker SIGABRT），`Portable tests` 合併報告時重播該錯誤、`CI required` 隨之失敗；同一 SHA 的 push run（fast tier、無 coverage）是綠的。
  - 根本原因：`cli-boundary` 使用 `isolate: false` 的長駐 forks worker，`execArgv` 固定 `--max-old-space-size=384`。10-17 新增的 adb 測試同時走 CLI 與 in-process MCP harness，把工具契約目錄與 MCP server 模組圖載入共用 worker；本地量測 full GC 後的存活堆積在 V8 coverage 下達 ~380 MB（無 coverage ~292 MB），等於上限，非單一測試洩漏。
  - 決策：保留「讓 worker 提早 GC」的上限設計，改為 768 MB（約 2 倍存活堆積），不跳過或搬移測試、不改 shard 分配。

## 2026-11-02：剩餘 90 筆 CodeQL 告警逐筆判讀

- 基準：`39d807708112494c7dddbf77e96611991a35b8ad`，90 筆 open，所有 most_recent_instance 的 commit_sha 與本機 HEAD 相同。僅查詢及操作 `SanHsien/rea`，不對上游操作。
- 維護者授權執行者判讀；以下每列都是獨立決定。以單筆 API PATCH 附該列理由及本節參照 dismiss，不變更掃描設定、不批次抑制規則。`used in tests` 是保留測試刻意行為；`won't fix` 是明確接受限定範圍內的風險，並非宣稱沒有競態或耗盡可能。
- 判讀依據為原始碼及現行工作流程，不宣稱已動態重現漏洞、重跑 CodeQL 或驗證真實 Ghidra/Electron/ADB。未改產品、治具或 workflow，故沒有需要先紅後綠的 bug 修正，亦不新增版本 CHANGELOG。
- 發佈鏈（ASCII；`always()` 只解除預設 skip，不能使其他 if 子句為真）：

```text
release.yml
  merged-release [repository == morluto/rea] --+
  release-please [repository == morluto/rea] --+-> qualification
                                                [根 success + release_created]
                                                  -> rehearsal [qualification success] (#2 #3 #5)
                                                  -> publish [qualification + rehearsal success]
                                                       -> verify-npm [publish success] (#74 #75 #76)
release-recovery.yml
  verify [repository == morluto/rea + main] (#1 #4)
    -> publish-mcp [needs verify，無 always]
```

- 所有列出的根 job 均帶 `github.repository == 'morluto/rea'`；在 fork 為 false。rehearsal 的直接 needs 是 `[merged-release, release-please, qualification]`，verify-npm 是 `[merged-release, release-please, publish]`。recovery 的告警直接在根 verify，無其他 needs。沒有可達的發佈告警，無需偏離上游修改 workflow。
- #6 單獨按產品碼判讀：search 的 `mode=literal` 用 contains，`mode=regex` 才編譯 caller-selected pattern；本機 bridge request 驗 token，並非把目標檔內容當 pattern。保留 Java regex 語意，不以 quote 或另一種引擎縮窄契約。StackOverflowError/編譯 stack exhaustion 轉成 regex_stack_exhausted，但 monitor 只在項目間檢查取消，單次 matcher.find 沒有硬性 deadline；接受自選昂貴 pattern 的 CPU 風險。若日後允許遠端不可信 caller、由目標內容產生 pattern 或承諾每次 match 的硬性預算，須重評並修正該邊界。
- #33 是隨 npm 交付的產品 active hook；#36/#37/#95 是開發驗證工具。逐筆理由不將它們冒稱測試假程式。#70 下載網址固定 Node 版本/檔名，目的地由本地 caller 決定，且 SHA-256 在使用前驗證；不是 HTTP 控制寫入路徑。
- 其餘按同規則/情境閱讀：filesystem race 是自有 fixture 安排/斷言，code construction 是測試資料/常數所產生的 probe，fakeHopper 是故意的失敗協定；三種模型 fixture 的 HTTP 內容是證據 bytes 而非目的路徑。均保留現行測試覆蓋。
- 執行結果：90 次單筆 PATCH 均回傳 dismissed，逐筆核對編號、dismissed_reason 與 dismissed_comment；最終重新以分頁 open API 查得 0 筆。分類為 used in tests 76、false positive 9、won't fix 5；未關閉任何未列於下表的告警。
- 重新評估條件：相關行/資料流變更、repository 守衛撤除、改為對外服務、驗證器成為產品安全准入，或 #33 的 digest 用於授權/完整性保證。保留原始證據語意；不新增掃描排除。
- 本機驗證（Windows，Node 24.22.1、npm 11.16.0；完整輸出與單筆 API 回應留在忽略目錄 `.cache/alert-triage/`）：`fnm exec --using 24.22.1 npx.cmd --yes npm@11.16.0 run check:pr` exit 1。第一次缺少 Windows native artifact，依 `native/windows/README.md` 從精確版本 `rea-agents@6.8.0` tarball 恢復兩個忽略檔；第二次因本節新增表格格式退出，已格式化修正。最後一次 10 個 Turbo 工作成功，Vitest 已有 SQLite `ENAMETOOLONG` assertion 失敗；以 `fnm exec --using 24.22.1 node node_modules/vitest/vitest.mjs run tests/acceptance/sqliteDatabaseCli.test.ts --project acceptance -t ENAMETOOLONG` 獨立重現 exit 1（Windows 回報路徑不存在，測試期待 ENAMETOOLONG；1 failed、19 skipped）。確認無法全綠後僅停止該輪擁有的 Vitest 程序家族，完整測試未跑完，並非 timeout 或成功。程式與測試仍為基準版，未為本次文件工作擴張修改平台測試。
- 因完整命令的 `&&` 會略過後續步驟，另以同一 pinned toolchain 分別執行：`npm run test:python` exit 1（21 tests、13 errors，Windows 缺少 resource 模組）；其中被略過的 `python3 -m unittest discover -s experiments/analysis-efficiency -p 'test_*.py' -v` 亦單獨執行，exit 1（91 tests、11 errors，包含建立 symlink 的 WinError 1314）。`npm run docs:check` exit 0（README consistency 8 passed）；`npm run jscpd`、`npm run scan:todos`、`npm run knip:production`、`npm run lint:typed` 均 exit 0（typed lint 保留既有 warnings）。完整 gate 未全綠，不將部分檢查或快取成功當作全套通過。
- GitHub 語意/API 依據：[jobs needs 與 skip/always](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-jobs)、[Code scanning 單筆更新與 dismissal 欄位](https://docs.github.com/en/rest/code-scanning/code-scanning#update-a-code-scanning-alert)。

| 告警 | 規則                                          | 位置（基準行號）                                                           | 決定           | 具體理由                                                                                                                                                                                                                                                                                                  |
| ---- | --------------------------------------------- | -------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #1   | `actions/cache-poisoning/poisonable-step`     | `.github/workflows/release-recovery.yml:86`                                | false positive | verify 本身帶 repository == morluto/rea 與 main 守衛；SanHsien/rea 無法執行第 86 行驗證步驟。                                                                                                                                                                                                             |
| #2   | `actions/cache-poisoning/poisonable-step`     | `.github/workflows/release.yml:395`                                        | false positive | rehearsal needs merged-release、release-please、qualification；兩個根 job 均有 repository == morluto/rea。qualification 要求至少一根 success 且 release_created=true，rehearsal 又要求 qualification success；always() 不會繞過這些條件。                                                                 |
| #3   | `actions/cache-poisoning/poisonable-step`     | `.github/workflows/release.yml:396`                                        | false positive | rehearsal 第 396 行 npm ci 與 #2 同 job；兩個根 job 有 repository == morluto/rea，qualification 要求根 success/release_created，rehearsal 要求 qualification success，fork 不可達。                                                                                                                       |
| #4   | `actions/untrusted-checkout/medium`           | `.github/workflows/release-recovery.yml:49`                                | false positive | verify 本身帶 repository == morluto/rea 與 main 守衛；第 49 行 source_sha checkout 在 fork 不可達。                                                                                                                                                                                                       |
| #5   | `actions/untrusted-checkout/medium`           | `.github/workflows/release.yml:387`                                        | false positive | rehearsal 第 387 行 checkout；needs 的兩根 merged-release/release-please 都有 repository == morluto/rea，qualification 要求根 success/release_created，rehearsal 要求 qualification success，fork 不可達。                                                                                                |
| #6   | `java/regex-injection`                        | `bridge/ghidra/ReaGhidraBridge.java:4714`                                  | won't fix      | 產品碼 search 只在呼叫者明選 mode=regex 時把其 pattern 交給 Pattern.compile；被分析字串只作 matcher 的輸入，不構造 pattern。這是本機分析 API 的明確能力，跳脫會破壞 regex 契約。接受呼叫者自選昂貴 regex 的 CPU 風險；StackOverflow 有結構化錯誤，但單次 find 並無硬性 CPU deadline，不能宣稱已防 ReDoS。 |
| #10  | `js/xss-through-exception`                    | `scripts/verify-package-update.mjs:39`                                     | used in tests  | verifyPackageUpdate 的 loopback mock registry，500 錯誤只供 npm 更新驗證；非產品 HTTP/HTML 服務，保留失敗原文供診斷。                                                                                                                                                                                     |
| #11  | `js/reflected-xss`                            | `tests/conformance/readiness/javascript-cli/index.js:23`                   | used in tests  | readiness CLI 測試治具以 loopback HTTP 回傳 request.url 與測試提示答案，測試對象的故意行為，非 REA 對外網頁。                                                                                                                                                                                             |
| #12  | `js/incomplete-sanitization`                  | `scripts/verify-windows-native.mjs:252`                                    | used in tests  | Windows native 驗證刻意同時傳全斜線及只換第一個反斜線的混合路徑，比對 requestedPath/finalPath/fileId；不是 sanitizer。                                                                                                                                                                                    |
| #13  | `js/incomplete-sanitization`                  | `scripts/verify-windows-native.mjs:347`                                    | used in tests  | Windows native 驗證刻意用只換第一個反斜線的 workspace 測 mixed-separator runtime ownership；不是 sanitizer。                                                                                                                                                                                              |
| #14  | `js/incomplete-sanitization`                  | `tests/boundary/cli/nativeSignatureCli.test.ts:84`                         | used in tests  | macOS signature CLI 的 forged 為固定 Example (ABCDE12345) 字串，只需處理該常數括號；沒有外部輸入，此正則只作測試 assertion。                                                                                                                                                                              |
| #21  | `js/bad-code-sanitization`                    | `tests/acceptance/applications/applicationWorkflowCli.test.ts:1443`        | used in tests  | applicationWorkflowCli 測試以固定 fields 與 UPDATED 值產生比較用 JavaScript 原始碼，非使用者程式碼插入執行入口。                                                                                                                                                                                          |
| #22  | `js/bad-code-sanitization`                    | `tests/boundary/browser/browserProcessStartup.test.ts:47`                  | used in tests  | browserProcessStartup 以測試暫存 portPath 的 JSON 字串產生延遲寫 DevToolsActivePort 子程序，僅供啟動時序驗證。                                                                                                                                                                                            |
| #23  | `js/bad-code-sanitization`                    | `tests/boundary/cli/cliSetup.test.ts:564`                                  | used in tests  | cliSetup 的互動旅程以測試選定的 accessible/clientStates 產生子程序，JSON.stringify 保留資料字串，非外部輸入。                                                                                                                                                                                             |
| #24  | `js/bad-code-sanitization`                    | `tests/boundary/cli/javascriptBundlerRuntimeScopes.test.ts:51`             | used in tests  | javascriptBundlerRuntimeScopes 以測試內固定 registrations 的 runtime/module/chunk/endpoint 經 JSON.stringify 產生 bundler fixture，交 CLI 做靜態分析，非外部程式碼執行入口。                                                                                                                              |
| #25  | `js/bad-code-sanitization`                    | `tests/boundary/cli/javascriptBundlerRuntimeScopes.test.ts:51`             | used in tests  | javascriptBundlerRuntimeScopes 以測試內固定 registrations 的 runtime/module/chunk/endpoint 經 JSON.stringify 產生 bundler fixture，交 CLI 做靜態分析，非外部程式碼執行入口。                                                                                                                              |
| #26  | `js/bad-code-sanitization`                    | `tests/boundary/cli/javascriptBundlerRuntimeScopes.test.ts:52`             | used in tests  | javascriptBundlerRuntimeScopes 以測試內固定 registrations 的 runtime/module/chunk/endpoint 經 JSON.stringify 產生 bundler fixture，交 CLI 做靜態分析，非外部程式碼執行入口。                                                                                                                              |
| #27  | `js/bad-code-sanitization`                    | `tests/boundary/cli/javascriptBundlerRuntimeScopes.test.ts:53`             | used in tests  | javascriptBundlerRuntimeScopes 以測試內固定 registrations 的 runtime/module/chunk/endpoint 經 JSON.stringify 產生 bundler fixture，交 CLI 做靜態分析，非外部程式碼執行入口。                                                                                                                              |
| #28  | `js/bad-code-sanitization`                    | `tests/boundary/cli/javascriptBundlerRuntimeScopes.test.ts:53`             | used in tests  | javascriptBundlerRuntimeScopes 以測試內固定 registrations 的 runtime/module/chunk/endpoint 經 JSON.stringify 產生 bundler fixture，交 CLI 做靜態分析，非外部程式碼執行入口。                                                                                                                              |
| #29  | `js/bad-code-sanitization`                    | `tests/boundary/providers/hopper/hopperClient.helperFailure.test.ts:221`   | used in tests  | hopperClient.helperFailure 以測試指定 stdout/stderr 及 stop 動作產生故意失敗的 helper 子程序。                                                                                                                                                                                                            |
| #30  | `js/resource-exhaustion`                      | `tests/fixtures/fakeHopper.mjs:183`                                        | used in tests  | fakeHopper 的 delay 是測試驅動者要求的延遲以測逾時/取消；非真實 Hopper bridge，不在 npm files 中。                                                                                                                                                                                                        |
| #33  | `js/file-system-race`                         | `scripts/electron-active-hook-boundaries.cjs:255`                          | won't fix      | 此檔在 npm files 中，是產品 Electron active hook，不能歸為測試碼。stat 後 readFile 再 dlopen 確有競態，雜湊僅為 attempted/completed 診斷，不作授權或安全放行；目標已在同一程序執行任意 JS，沒有新增權限。接受診斷可能失真及目標換檔造成超出 16 MiB 預檢的風險；不宣稱雜湊與實際載入 bytes 原子綁定。      |
| #34  | `js/file-system-race`                         | `scripts/verify/apple/macho-occurrences.mjs:15`                            | used in tests  | verifyMachOOccurrences 讀取驗證者自己的已編譯 bundle fixture，記下初始 bytes/permissions 以測 executable role；不是產品檔案准入。                                                                                                                                                                         |
| #35  | `js/file-system-race`                         | `scripts/verify/apple/macho-occurrences.mjs:77`                            | used in tests  | verifyMachOOccurrences 在權限切換測試後重讀同一 fixture 比對原始 bytes；競態警告落在驗收 assertion。                                                                                                                                                                                                      |
| #36  | `js/file-system-race`                         | `scripts/verify-apktool.mjs:68`                                            | won't fix      | verify-apktool 是明確執行的驗證腳本，stat/readFile 重新核對呼叫者選定 APK 的大小與 digest，不作產品准入或權限判斷；接受外部同時改檔導致驗證失敗，非穩定快照保證。                                                                                                                                         |
| #37  | `js/file-system-race`                         | `scripts/verify-adb.mjs:301`                                               | won't fix      | verify-adb 對本次 pull 的 artifact 重新核對 size/digest，非產品准入；接受外部同時改檔使驗證不一致，不宣稱 stat 與讀取原子化。                                                                                                                                                                             |
| #47  | `js/file-system-race`                         | `tests/acceptance/setup/hermesClientSetup.test.ts:255`                     | used in tests  | Hermes setup 驗證備份及安裝 skill 內容；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                        |
| #48  | `js/file-system-race`                         | `tests/acceptance/setup/qwenProfileSetup.test.ts:68`                       | used in tests  | Qwen setup 驗證安裝 skill 的 frontmatter；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                      |
| #50  | `js/file-system-race`                         | `tests/boundary/cli/clientProfiles.test.ts:71`                             | used in tests  | clientProfiles 驗證 setup 首次備份內容；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                        |
| #51  | `js/file-system-race`                         | `tests/boundary/cli/clientProfiles.test.ts:93`                             | used in tests  | clientProfiles 驗證重複 setup 不覆寫備份；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                      |
| #52  | `js/file-system-race`                         | `tests/boundary/cli/clientProfiles.test.ts:829`                            | used in tests  | clientProfiles 移除測試 trust 後寫測試 user config，驗證 excluded 提示；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                        |
| #53  | `js/file-system-race`                         | `tests/boundary/filesystem/analysisSnapshot.test.ts:138`                   | used in tests  | analysisSnapshot 讀取自有 JSON fixture 以準備篡改；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                             |
| #54  | `js/file-system-race`                         | `tests/boundary/filesystem/analysisSnapshot.test.ts:156`                   | used in tests  | analysisSnapshot 故意覆寫參數以驗證 EvidenceIntegrityError；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                    |
| #55  | `js/file-system-race`                         | `tests/boundary/filesystem/boundedFileBytes.test.ts:71`                    | used in tests  | boundedFileBytes 故意在 stat 後長大檔案以驗證容量限制；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                         |
| #56  | `js/file-system-race`                         | `tests/boundary/filesystem/asarStreamingAllocation.test.ts:132`            | used in tests  | asarStreamingAllocation 開測試 snapshot descriptor 以核對 descriptor 數量；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                     |
| #57  | `js/file-system-race`                         | `tests/boundary/filesystem/asarStreamingAllocation.test.ts:330`            | used in tests  | asarStreamingAllocation 開自有 archive descriptor 以測取消清理；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                |
| #58  | `js/file-system-race`                         | `tests/boundary/filesystem/directoryArtifactReaderOpen.test.ts:33`         | used in tests  | directoryArtifactReaderOpen 開自有 fixture 比對 sourceIdentity；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                |
| #59  | `js/file-system-race`                         | `tests/boundary/filesystem/directoryArtifactReaderOpen.test.ts:84`         | used in tests  | directoryArtifactReaderOpen 刻意同 inode 換內容以測來源變化；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                   |
| #60  | `js/file-system-race`                         | `tests/boundary/filesystem/flutterBuildProvider.test.ts:1497`              | used in tests  | flutterBuildProvider 讀取測試自建 APK bytes 後注入 admission 行為；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                             |
| #61  | `js/file-system-race`                         | `tests/boundary/filesystem/zipDetection.test.ts:395`                       | used in tests  | zipDetection 逐一改壞 fixture 簽章以驗證拒絕；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                  |
| #62  | `js/file-system-race`                         | `tests/boundary/providers/native/nativeSignatureTargetBinding.test.ts:175` | used in tests  | nativeSignatureTargetBinding 刻意同內容 rewrite 並改 mtime 以驗證 target guard；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                |
| #64  | `js/user-controlled-bypass`                   | `tests/fixtures/fakeHopper.mjs:216`                                        | used in tests  | fakeHopper 的已驗 token 之後，依 request.method 選擇 health/shutdown/hang/partial/exit 等故意失敗模式以測清理；這是測試協定分派，不是產品端授權 bypass。                                                                                                                                                  |
| #65  | `js/user-controlled-bypass`                   | `tests/fixtures/fakeHopper.mjs:236`                                        | used in tests  | fakeHopper 的已驗 token 之後，依 request.method 選擇 health/shutdown/hang/partial/exit 等故意失敗模式以測清理；這是測試協定分派，不是產品端授權 bypass。                                                                                                                                                  |
| #66  | `js/user-controlled-bypass`                   | `tests/fixtures/fakeHopper.mjs:237`                                        | used in tests  | fakeHopper 的已驗 token 之後，依 request.method 選擇 health/shutdown/hang/partial/exit 等故意失敗模式以測清理；這是測試協定分派，不是產品端授權 bypass。                                                                                                                                                  |
| #67  | `js/user-controlled-bypass`                   | `tests/fixtures/fakeHopper.mjs:242`                                        | used in tests  | fakeHopper 的已驗 token 之後，依 request.method 選擇 health/shutdown/hang/partial/exit 等故意失敗模式以測清理；這是測試協定分派，不是產品端授權 bypass。                                                                                                                                                  |
| #68  | `js/user-controlled-bypass`                   | `tests/fixtures/fakeHopper.mjs:244`                                        | used in tests  | fakeHopper 的已驗 token 之後，依 request.method 選擇 health/shutdown/hang/partial/exit 等故意失敗模式以測清理；這是測試協定分派，不是產品端授權 bypass。                                                                                                                                                  |
| #69  | `js/user-controlled-bypass`                   | `tests/fixtures/fakeHopper.mjs:247`                                        | used in tests  | fakeHopper 的已驗 token 之後，依 request.method 選擇 health/shutdown/hang/partial/exit 等故意失敗模式以測清理；這是測試協定分派，不是產品端授權 bypass。                                                                                                                                                  |
| #70  | `js/http-to-file-access`                      | `scripts/build-windows-native.mjs:64`                                      | false positive | Node build prerequisite 的 URL/版本/檔名固定，writeFile 目的 path 由本地呼叫者決定，HTTP bytes 只作內容；下游核對 SHASUMS256 後才解壓或使用，並非 HTTP 值控制目的路徑。                                                                                                                                   |
| #74  | `actions/cache-poisoning/poisonable-step`     | `.github/workflows/release.yml:464`                                        | false positive | verify-npm 第 464 行 setup-node；needs merged-release、release-please、publish，要求 publish success。publish 要求 qualification/rehearsal success；qualification 要求帶 repository == morluto/rea 守衛的根 job success/release_created，fork 不可達。                                                    |
| #75  | `actions/cache-poisoning/poisonable-step`     | `.github/workflows/release.yml:465`                                        | false positive | verify-npm 第 465 行 npm ci；needs merged-release、release-please、publish，要求 publish success；publish 經 qualification/rehearsal 受兩個帶 repository == morluto/rea 守衛的根 job success/release_created 限制，fork 不可達。                                                                          |
| #76  | `actions/untrusted-checkout/medium`           | `.github/workflows/release.yml:456`                                        | false positive | verify-npm 第 456 行 checkout；needs merged-release、release-please、publish，要求 publish success；publish 經 qualification/rehearsal 受兩個帶 repository == morluto/rea 守衛的根 job success/release_created 限制，fork 不可達。                                                                        |
| #78  | `js/shell-command-injection-from-environment` | `tests/boundary/process/gpuDescriptorPressure.test.ts:21`                  | used in tests  | gpuDescriptorPressure 用固定 shell 程式 ulimit -n 64; exec "$@"，process.execPath 與 fixture/target 路徑皆為獨立 argv，未插入 shell source；僅 POSIX 壓力測試。                                                                                                                                           |
| #79  | `js/bad-code-sanitization`                    | `scripts/verify-qwen-client.mjs:312`                                       | used in tests  | verify-qwen-client 的本機模型治具先 realpath 檢查 artifact 位於 runtime，下游腳本以 JSON.stringify 放入該路徑，再以 base64 傳給固定 node -e 解碼執行；只供客戶端相容性驗證，非產品輸入執行。                                                                                                              |
| #80  | `js/bad-code-sanitization`                    | `tests/boundary/javascript/mainModuleSource.test.ts:39`                    | used in tests  | mainModuleSource 只 eval it.each 內固定原始碼，驗證原生 main-module identity；非外部輸入。                                                                                                                                                                                                                |
| #81  | `js/bad-code-sanitization`                    | `tests/boundary/mcp/deferredRuntime.test.ts:709`                           | used in tests  | deferredRuntime 測試以本地 close helper 產生 createServer 替身，驗證 server/session finalization，非產品動態程式碼。                                                                                                                                                                                      |
| #82  | `js/bad-code-sanitization`                    | `tests/boundary/mcp/deferredRuntime.test.ts:710`                           | used in tests  | deferredRuntime 測試以本地 close helper 產生 createBinarySession 替身，驗證 server/session finalization，非產品動態程式碼。                                                                                                                                                                               |
| #83  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:93`           | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #84  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:101`          | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #85  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:102`          | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #86  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:103`          | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #87  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:104`          | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #88  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:111`          | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #89  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:120`          | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #90  | `js/bad-code-sanitization`                    | `tests/boundary/process/packageUpdateRegistryFailure.test.ts:121`          | used in tests  | packageUpdateRegistryFailure 以測試自有 workspace/prefix/packageRoot/tarball/descendants 與固定 dist URL 經 JSON.stringify 產生隔離 probe；驗證 registry 失敗時子程序清理，非外部輸入執行。                                                                                                               |
| #91  | `js/bad-code-sanitization`                    | `tests/boundary/sqlite/sqliteDatabaseProvider.test.ts:71`                  | used in tests  | sqliteDatabaseProvider 測試把自有 workerUrl.href JSON 字串放入延遲 import 子程序，以驗證啟動時序。                                                                                                                                                                                                        |
| #92  | `js/bad-code-sanitization`                    | `tests/fixtures/apktoolProcessTree.ts:52`                                  | used in tests  | apktoolProcessTree 是測試治具產生器，以自有 producer URL、mode、markerPath 產生假 apktool 入口。                                                                                                                                                                                                          |
| #93  | `js/bad-code-sanitization`                    | `tests/process-global/processObservationCommandFinalization.test.ts:52`    | used in tests  | processObservationCommandFinalization 測試產生 SIGTERM 延遲寫入 donePath 的子程序，驗證最後清理階段，路徑為測試自有。                                                                                                                                                                                     |
| #94  | `js/bad-code-sanitization`                    | `tests/process-global/updateMaintenance.test.ts:670`                       | used in tests  | updateMaintenance 產生假 Bun 安裝器，固定測試版本/argv/輸出大小/exit code 只用於更新流程回歸。                                                                                                                                                                                                            |
| #95  | `js/file-system-race`                         | `scripts/lib/verifier-file-snapshot-owner.mts:43`                          | won't fix      | verifier snapshot 的 lstat 只區分 ENOENT，未以其 metadata 放行；open 後才由自有 handle.readFile 取得內容並保留 handle 清理權。接受檢查後刪檔導致 verifier 失敗、換檔時快照採 open 時內容；不是產品安全 snapshot，也不保證 lstat/open 身分相同。                                                           |
| #98  | `js/file-system-race`                         | `tests/acceptance/setup/hermesClientSetup.test.ts:538`                     | used in tests  | Hermes setup 驗證備份與安裝 skill；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                             |
| #99  | `js/file-system-race`                         | `tests/boundary/binaryDiagnostics/recordedCrashProvider.test.ts:355`       | used in tests  | recordedCrashProvider 驗證外來 owner/取消後 snapshot bytes 不變；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                               |
| #100 | `js/file-system-race`                         | `tests/boundary/cli/cliSetup.test.ts:268`                                  | used in tests  | cliSetup 修補 alias 後驗證原始備份；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                            |
| #101 | `js/file-system-race`                         | `tests/boundary/cli/cliSetup.test.ts:279`                                  | used in tests  | cliSetup 重複執行後驗證備份不變；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                               |
| #102 | `js/file-system-race`                         | `tests/boundary/cli/environmentExportInputsCli.test.ts:94`                 | used in tests  | environmentExportInputsCli 故意放大 manifest 以測 read/snapshot 容量；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                          |
| #103 | `js/file-system-race`                         | `tests/boundary/filesystem/clientConfigurationTransactions.test.ts:488`    | used in tests  | clientConfigurationTransactions 驗證移除後 config mode 與保留欄位；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                             |
| #104 | `js/file-system-race`                         | `tests/boundary/filesystem/zipDetection.test.ts:86`                        | used in tests  | zipDetection 故意截短 ASAR 以驗證 extent 拒絕；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                                 |
| #105 | `js/file-system-race`                         | `tests/boundary/mcp/selectedSnapshotCleanupMcp.test.ts:178`                | used in tests  | selectedSnapshotCleanupMcp 驗證失敗清理後 snapshot 與原始 target 不變；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                         |
| #106 | `js/file-system-race`                         | `tests/boundary/process/processFilesystemCoverageAdapters.test.ts:191`     | used in tests  | processFilesystemCoverageAdapters 在 chmod 測試後讀 launched marker assertion；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                 |
| #107 | `js/file-system-race`                         | `tests/boundary/process/verifierCommandSemantics.test.ts:262`              | used in tests  | verifierCommandSemantics 驗證 close 後 artifact bytes 仍在；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                    |
| #108 | `js/file-system-race`                         | `tests/boundary/process/verifierCommandSemantics.test.ts:263`              | used in tests  | verifierCommandSemantics 驗證 close 後 peerArtifact bytes 仍在；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                |
| #109 | `js/file-system-race`                         | `tests/boundary/process/verifierCommandSemantics.test.ts:322`              | used in tests  | verifierCommandSemantics 驗證拒絕新 owner 後 caller-owned evidence 不變；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                       |
| #110 | `js/file-system-race`                         | `tests/boundary/providers/native/lldbCallTracerFailures.test.ts:1515`      | used in tests  | lldbCallTracerFailures 開自有檔案取得 FileHandle prototype，以注入 read/close 失敗；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                            |
| #111 | `js/file-system-race`                         | `tests/boundary/sqlite/sqliteDatabaseSnapshot.test.ts:70`                  | used in tests  | sqliteDatabaseSnapshot 驗證分析後 rollback journal bytes/identity 不變；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                        |
| #112 | `js/file-system-race`                         | `tests/composition/directAnalysisCleanup.test.ts:347`                      | used in tests  | directAnalysisCleanup 驗證自有 snapshot receipt 的 bytes；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                                      |
| #113 | `js/file-system-race`                         | `tests/process-global/artifactFileSourceLifecycle.test.ts:267`             | used in tests  | artifactFileSourceLifecycle 驗證 reader close 不關閉 caller handle 並保留 replacement bytes；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                   |
| #114 | `js/file-system-race`                         | `tests/process-global/gpuFileLifetime.test.ts:81`                          | used in tests  | gpuFileLifetime 開自有 fixture handle 取得 read prototype 以注入 read 失敗；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                    |
| #115 | `js/file-system-race`                         | `tests/process-global/setupConfigurationConflicts.test.ts:259`             | used in tests  | setupConfigurationConflicts 驗證並行替換後 config inode/bytes 保留；操作皆在測試自建暫存資源，告警是測試安排/斷言中的 stat/access 後路徑操作，非產品安全檢查。                                                                                                                                            |
| #116 | `js/http-to-file-access`                      | `scripts/verify/clients/gemini-model-fixture.mjs:28`                       | used in tests  | Gemini loopback 模型治具把 request body/URL 作 JSON 證據寫入 directory/gemini-incoming-N.json；目的地由驗證者與計數器決定，HTTP 值只在內容，非路徑。                                                                                                                                                      |
| #117 | `js/http-to-file-access`                      | `scripts/verify/clients/anthropic-model-fixture.mjs:30`                    | used in tests  | Anthropic loopback 模型治具把 request body/URL 作 JSON 證據寫入 directory/claude-incoming-N.json；目的地由驗證者與計數器決定，HTTP 值只在內容，非路徑。                                                                                                                                                   |
| #118 | `js/http-to-file-access`                      | `scripts/verify/clients/model-fixture.mjs:49`                              | used in tests  | OpenAI loopback 模型治具把 request body/URL 作 JSON 證據寫入 directory/prefix-incoming-N.json；directory/prefix 由驗證者提供，HTTP 值只在內容，非路徑。                                                                                                                                                   |

## 2026-11-18：CI workflow 再次 `disabled_manually`，原因仍未確認

- 事實：11-14 22:33Z 之後 CI 沒有 run；11-18 查到 `disabled_manually`，已 `gh workflow enable` 恢復 `active`。
- 已排除本機呼叫端（腳本、hook、fleet_ops、排程）與 GitHub 非活動停用（那會是 `disabled_inactivity`）。無法取得 disable 事件，沒有證據指認行為者，所以不加推測性防線；ROADMAP 該列保留並記載排除項。

## 2026-11-20：`CI` 拿掉每小時排程，只留每天全量（驗證性緩解）

- 事實：帳號 security log（`repo:SanHsien/rea created:2026-11-14..2026-11-20`）只有 2 筆 `workflows.enable_workflow`，沒有 `disable_workflow`，這段期間也沒有 `actions_policy_violation`。11-18 那次是 15:51Z 重新啟用後 23 分鐘、push run `44343113939` 執行中被停用。同 repo 每小時只跑一個 Ubuntu job 的 `CI timings` 從未停用；`CI` 每天 24 次排程，缺有效全量 artifact 時會展開 37～42 個含 macOS／Windows 的 job。
- 假設（未證實）：GitHub 平台端對公開 fork 的重型高頻排程做了處置。
- 做法：`ci.yml` 拿掉 `23 0-2,4-23 * * *`，只留 `23 3 * * *`（`CI_FORCE_FULL` 本來就只在這條為真，所以每天仍有一次強制全量）；`ciRequiredLanes.test.ts` 的排程斷言同步改。push、PR、`workflow_dispatch` 不變。
- 不選的做法：排程時跳過重型矩陣（要改 qualification／plan，深度偏離上游）；外部監看自動重新啟用（對假設沒有驗證力，且可能被視為對抗平台處置）。
- 驗收與還原：之後兩週 `CI` 都是 `active` 就視為假設成立、保留此分岔；兩週內又被停用就表示與頻率無關，還原成上游的兩條排程，改查其他方向。GitHub Support 工單由維護者決定是否送出（草稿在艦隊共用筆記）。

## 2026-11-21：停用的真正來源是 GitHub 的 fork 用量處置

- 事實：11-21 在已登入的瀏覽器看 `https://github.com/SanHsien/rea/actions`，整頁是「Workflows on this fork have been disabled. GitHub disabled workflows on this forked repository to reduce the amount of compute that is wasted. Workflows inherited from the upstream repository often run on schedules or events that aren’t needed on a fork.」同時 API 仍回 `actions/permissions` `enabled:true`、`CI` `active`。最後一次 run 是 11-20 20:20Z（`CI timings` 排程），之後所有排程都沒跑，包括 11-21 03:23Z 的每日全量。艦隊另兩個 fork（SkillSpector、agent-governance-toolkit）也看到同類 banner。
- 結論：之前的 `disabled_manually` 和這次的整個 fork 停用，都和 GitHub 對 fork 浪費算力的處置一致；11-20 只拿掉 `CI` 的每小時排程不夠，因為還有 `CI timings` 每小時排程與其他 30 支 workflow。
- API 看不出這種停用，所以 `CI` `active` 不能當健康訊號；觀察腳本改看最近一次 run 的時間。
- 下一步：依艦隊維運長的用量分析（共用筆記 `actions-usage-1121.md`）削減 fork 上不需要的排程後，再到 Actions 頁重新啟用。原因已知，GitHub Support 工單不再必要。

## 2026-11-21：`CI` 全量排程改成每週一次；`Mutation sweep`、`CI timings` 在 API 層停用

- 背景：見上一條。用量分析（艦隊共用筆記 `actions-usage-1121.md` §3）量到 10-31～11-20 每週約 6199 加權分鐘（Linux ×1、Windows ×2、macOS ×10），其中 `CI` 約 5618，大宗是含 macOS 的每日 41 job 全量；11-20 改成每天一次之後估計仍有約 4200。
- API 層停用（2026-11-21，不改檔案）：`gh workflow disable "Mutation sweep" -R SanHsien/rea`（`mutation.yml`，上游每天 04:47 的 mutation，約 388／週）與 `gh workflow disable "CI timings" -R SanHsien/rea`（`ci-timings.yml`，上游每小時 `17 * * * *`，每週約 168 個 run）。兩支都是 banner 點名的「繼承自上游、fork 用不到的排程」。YAML 沒動，所以 `mutationWorkflow.test.ts`、`ciRequiredLanes.test.ts` 斷言的內容不受影響；從檔案看不出這個狀態，所以記在這裡與 `FORK.md`。還原：`gh workflow enable "Mutation sweep" -R SanHsien/rea`、`gh workflow enable "CI timings" -R SanHsien/rea`。
- 改動：`ci.yml` 的排程從每天 `23 3 * * *` 改成每週一 `23 3 * * 1`，`CI_FORCE_FULL` 比對的字串同步改，所以這條排程仍是強制全量。
- 改之前先確認的風險：「排程全量太少，push 會不會因為沒有新鮮的全量 artifact 而每次擴成全量」。讀碼結論是不會：
  - 讀 `ci-full-qualification-v1` artifact 的只有 `Admit scheduled full qualification` 這一步，條件是 `github.event_name == 'schedule'`（`ci.yml:111`）；push 不跑它，`CI_SKIP_FULL` 為 false。
  - push 的 tier 只由 `plan.mjs:157-168` 決定：只有 schedule、`workflow_dispatch` 或 `CI_FULL`（`source_sha` 或 PR 的 `ci:full` 標籤，`ci.yml:126`）會是 `full`，push 一律 `fast`。
  - push 的比較基準來自 `baseline.mjs:35-66`：最近 100 個成功的 push run 中，第一個是 HEAD 祖先的 `head_sha`；與排程、artifact 都無關。
  - 找不到基準時走 `plan.mjs:193-197` 的 `full()`，但在 fast tier 這個函式只設 `code`、`runtime`（`plan.mjs:49-57`）；`package` 為 false，矩陣只有 `ubuntu-latest`（`plan.mjs:310-323`），沒有 macOS／ARM。本機以 `GITHUB_EVENT_NAME=push`、空 `BASE_SHA` 跑 `plan.mjs` 實測為 `tier fast`、只選 `code,runtime`、矩陣 `["ubuntu-latest"]`。
  - DECISIONS 11-20 寫的「缺有效全量 artifact 時會展開 37～42 個 job」說的是上游每小時那條**排程**（`CI_FORCE_FULL` 為 false 時才查 artifact，`qualification.mjs:61-159`），不是 push。現在唯一的排程是強制全量，artifact 查詢實際上不會被用到。
  - 新增測試釘住這件事：`ciRequiredLanes.test.ts`「forces full qualification on the only schedule and never consults the receipt on push」（`CI_FORCE_FULL` 必須比對唯一那條 cron；artifact 查詢只在 schedule、baseline 只在 push）；`ciChangeScope.test.ts`「keeps a push without any baseline on the Linux-only fast tier」。
- 預估：`CI` 每週一次全量約 410，加 push CI 約 750，加 CodeQL 約 135 與其他約 30，合計約 **1300／週**（原本約 6199，-79%）。push 的量取決於推送次數，這是估計，不是量測。
- 不選的做法：整段拿掉排程（約 900／週，但完全沒有定期全量，要靠手動 `gh workflow run CI`）；排程時跳過重型矩陣（要改 qualification／plan，深度偏離上游）。
- 驗收與還原：Actions 重新啟用後到 2026-12-04，至少每 8 天有一個新 run（`gh run list -R SanHsien/rea -L 1`；每週排程加 1 天容許 GitHub 排程延遲）。又被 GitHub 停用就再往下削（例如整段拿掉排程）。要回到上游行為：`ci.yml` 改回兩條排程與 `'23 3 * * *'`，刪掉兩個 fork 測試案例並把斷言改回。

## 2026-11-22：依賴新鮮度檢查把「查不到」報成「都是最新」（fail-open，已修）

- 事實：npm registry 回 E429 時，`npm outdated --json` 的結束碼是 1，stdout 是 `{"error": {"code": "E429", ...}}`。結束碼 1 同時也是「有套件落後」的正常結果，所以 `run_outdated` 照收；`classify` 把 `error` 當成一個套件名稱，取不到 `wanted`／`latest` 就跳過；`render` 看到零列就印「all direct pins are current」，`main` 回 0，workflow 綠燈。艦隊維運長以模擬限流重現（艦隊共用筆記 `freshness-checker-scope-1122.md`）。
- 修法（`tools/check_dependency_freshness.py`）：
  - `run_outdated` 檢查 payload：頂層 `error` 不帶版本欄位就是 npm 的失敗，丟 `FreshnessError`（真的叫 `error` 的套件有 `current`／`wanted`／`latest`，照常當一列）；結束碼非 0 卻沒有 stdout 也算失敗。
  - `classify` 遇到沒有可比較版本的列，標成 `CHECK FAILED`，不再當成「沒落後」跳過。
  - 查詢失敗時仍然寫出報告，內容是 `CHECK FAILED` 與 npm 的錯誤文字，不再出現「all direct pins are current」。
  - 結束碼：0 全部查過且最新或已延後；1 有釘版待評估；2 檢查不完整。新增 `--github-output`（寫 `needs_attention`、`check_failed`）與 `--strict`。
- `--strict` 在這裡不改變行為：這支檢查器本來就是有落後就回 1，把預設放寬成回 0 等於削弱現有閘門。收下這個旗標只是讓呼叫方式與艦隊其他 repo 一致。
- workflow（`dependency-freshness.yml`）：呼叫加上 `--strict --github-output`；新增一步在 `check_failed == 'true'` 時以自己的名稱失敗；原本的閘門改成「步驟沒成功，或 `needs_attention` 不是 `false`」就失敗，所以連輸出都沒寫出來的當機也算失敗。路徑過濾加上測試檔。
- 測試（`tools/test_check_dependency_freshness.py` 的 `LookupFailureTests`）：E429 payload、只有 stderr 的非 0 結束、缺 `latest` 的列，三種都必須出現 `CHECK FAILED`、結束碼非 0、`check_failed=true`；叫 `error` 的套件仍是一般列；乾淨查詢仍回 0 且 `needs_attention=false`。
- 沒做的事：不在這裡重試或退避 E429（失敗就是失敗，重跑由人或排程決定）；不改其他 repo，艦隊統一版檢查器由維運長另案處理。

## 2026-11-22：30 個落後釘版重新延後到 2026-12-07（不手動升級）

- 事實：修掉 fail-open 之後，Dependency freshness run 44974776819 正確失敗：30 個直接依賴的釘版落後於 registry，超過各自的 `deferredLatest`（例如 `@babel/parser` 8.0.4 對 8.1.3、`cborg` 6.1.3 對 7.0.0、`lint-staged` 16.4.0 對 17.6.1）。它們從 2026-11-07 起就被舊檢查器藏起來。
- 決定：不為了讓檢查變綠而手動升 30 個釘版。上游 `morluto/rea` 在 `rea-agents-6.10.1` 的釘版已查對（`gh api repos/morluto/rea/contents/package.json?ref=rea-agents-6.10.1`，另掃 4 個 workspace 的 package.json）：28 個與本 fork 完全相同（upstream unchanged），2 個已動（moved upstream）：`playwright-core` 上游改釘 1.64.1、`incur` 上游已移除。所以升級走 ROADMAP「同步上游 6.9.0–6.10.1」那一列，排在 CI 觀察期（2026-12-04）之後，不在這裡手動分岔。
- 做法：`.github/dependency-deferrals.json` 把這 30 項的 `deferredLatest` 改成目前 registry 最新版；`reason` 註明「moved upstream in 6.10.1 → taken with the upstream sync」或「upstream unchanged」，並寫 reviewed 2026-11-22、revisit 2026-12-07。檔案結構只有 `deferredLatest` 與 `reason` 兩欄，檢查器不認其他欄位，所以日期寫在 `reason` 內。
- 安全：`npm audit --json` 為 0 筆（info／low／moderate／high／critical 全 0），這 30 項沒有開啟中的公告。
- 重新評估條件：2026-12-07 到期，或 registry 又超過各自的 `deferredLatest`。到期時先看上游同步是否已完成；完成就刪掉已同步項目的延後條目。

## 2026-11-23：同步到上游 `rea-agents-6.10.1`（淨樹同步；撤回測試選擇偏離；本機 Windows 原生模組前提）

完整的衝突表、workflow 與供應鏈審查、PR／issue 分流與驗證在 [`docs/records/upstream-sync-evaluation-2026-11-23.md`](records/upstream-sync-evaluation-2026-11-23.md)。這裡只記會影響日後判斷的決定：

- **作法**：合成 commit 的父改為 `rea-agents-6.8.0` tag（樹等於 fork `main`），合併 `rea-agents-6.10.1` 後只把結果的樹以單一 commit 接在 `main` 上。基底是真實的上游點，衝突只出現在 fork 動過的地方；之後的同步照這個作法。上游 3441 個 commit、PR #7098–#12737、issue #7096–#12920 已審查，水位推進到 `rea-agents-6.10.1`、PR #12737、issue #12920。
- **撤回「測試選擇改以檔案傳遞」（2026-10-28 的偏離）**：上游把選擇上限定為 400 個檔、超過就跑完整套件，選擇 JSON 不會再隨變更路徑數量長大，原本的 `Argument list too long` 失敗模式不存在了。`ci.yml`、`plan.mjs`、`test-report.mjs` 與兩個測試回到上游版本，只保留 fork 的週排程與 `CI_FORCE_FULL` 比對字串。
- **fork 修正的處置**：上游已用等效作法解決的（zod 4.6 的 `omittableDefaults`／`offsetDateTime`、Windows 絕對路徑 pattern、`MacHopperPaths`、`qs`／`vite` override）採上游；上游沒有的（寫檔 hard link 備援、darwin 的 `settledLivePids`、Ghidra 磁碟機代號 `JAVA_HOME`、Windows 測試略過、`minimatch` 11.0.1 override、`zod` 4.6.7）保留或疊回。保留 fork 的 `codeql.yml` 與 `dependabot.yml`（上游同名新檔不採用）。
- **本機 Windows 的原生模組前提**：`run-exclusive` 與 verifier fixture 在 Windows 上需要 `native/windows/build/`，沒有它 `npm run build:cached`、`docs:check`、`test:prepare` 都會失敗。這不是 6.10.x 才有：2026-11-24 在同步前的 fork `main`（`f61ce6301`，6.8.0）乾淨檢出上跑 `npm run build:cached`，同樣以「Missing packaged Windows native file native/windows/build/manifest.json」失敗，訊息指示從同版 tarball 復原。這是上游刻意的前提，復原步驟在 `native/windows/README.md`；本機各檢出要放與自己版本相符的檔案（6.10.1 的 `rea-windows-x64.node` SHA-256 `801a9994…`、6.8.0 的 `6a015bfe…`，皆與 tarball 內 manifest 一致）。CI 在 Linux，不受影響。不改上游碼、不另列 ROADMAP。
- **依賴新鮮度**：同步後重跑 `tools/check_dependency_freshness.py`，上游已移除的 `incur` 從 `.github/dependency-deferrals.json` 刪除，`playwright-core` 改記上游 6.10.1 的釘版；同步後新落後的 `@toon-format/toon`、`knip`、`lint-staged` 與 registry 又出新版的 `oxlint`、`oxfmt` 照「釘版跟隨上游」延後到 2026-12-07。2026-11-24 重跑為 0 筆待評估（見紀錄 §7）。
- **同步後在 Windows 找到並修掉的 4 個回歸**（合併後失敗、純上游 6.10.1 檢出在同一台機器上通過）：
  - `src/ghidra/GhidraInstallation.test.ts` 的 fork 測試「磁碟機代號的 `JAVA_HOME` 在任何主機都算絕對路徑」：上游改成沒有 `application.properties` 就不探測 Java，win32 案例的假主機只認 POSIX 的 properties 路徑，探測次數變 0。假主機補上 Windows 的 properties 與 launcher 路徑。
  - `src/adb/AdbCommand.test.ts`「a signal exit」：上游改用真實子程序自送 SIGTERM。Windows 沒有訊號結束，自送 SIGTERM 等於 `TerminateProcess` 結束碼 1；fork 的 `WindowsOwnedProcess` 補上 `SystemRoot` 後子程序正常執行，結果就和「完成且回 false」無法區分（純上游的子程序缺 `SystemRoot`，結果剛好落在協定錯誤）。這個案例在 win32 略過，Linux／macOS 照跑；產品碼不動。
  - `tests/boundary/filesystem/ciCodeqlScope.test.ts`：驗的是上游 `CodeQL production` workflow 的形狀，fork 保留自己的 `codeql.yml`，模組載入就失敗。改驗 fork workflow 的觸發與語言矩陣；`scripts/ci/codeql-scope.mjs` 與 `.github/codeql/production.yml` 的上游斷言保留。
  - `tests/boundary/filesystem/documentationFacts.test.ts`：fork 用來取代 Discord 徽章的連結突變還指向舊路徑 `../installation.md#hopper`，改成上游搬移後的 `../getting-started/installation.md#hopper`。
- **Node 26 列結案**：6.10.1 的 `scripts/lib/verifier-source-loader.mjs` 先以 transform 模式探測，Node 26 上明確拒絕並提示改用 `.nvmrc` 的版本（2026-11-24 以 Node 26.12.1 實跑 `importVerifierSource` 得到該訊息），符合 ROADMAP 該列「上游明確擋下 Node 26」的觸發條件。`engines` 的 `>=26.12.1` 指已安裝套件的執行環境，source script 一律用 `.nvmrc`；ROADMAP 刪除該列。

## 2026-11-24：VitePress 網站排除 fork 的維護紀錄

- 現象：同步 6.10.1 後 `CI` 的 Documentation job（run 45330529235）在「Verify published routes, source links and local anchors」失敗：`ENOENT … docs/.vitepress/dist/records/removed-branches-2026-10-16.tsv`。同步前（`f61ce6301`）這個 job 是綠的；純上游 `rea-agents-6.10.1` 的 CI push run 44681430184 Documentation 為 success。
- 根因：上游 6.10.x 新增 `scripts/verify-documentation-routes.mjs`，掃描網站產生的每一頁的本地連結並確認目標存在。fork 的 `docs/DECISIONS.md` 與 `docs/records/*.md` 在 `docs/` 底下，被 VitePress 當成頁面渲染，裡面連到 `.tsv` 證據檔；VitePress 不發佈這類非 Markdown 檔，所以連結在產物裡是壞的。
- 決定：`docs/.vitepress/config.ts` 的 `srcExclude` 加上 `DECISIONS.md`、`records/**`。這些是 fork 的維護紀錄，在 GitHub 上閱讀即可，不屬於產品網站；不改上游的驗證腳本，也不改紀錄裡的連結。本機 `npm run verify:docs:routes` 由失敗轉為 `ok`（67 個公開路由、472 頁）。

## 2026-11-24：移除 `frida` 的 `minimatch` override，記錄 GHSA-g3hv-75wg-m249 例外

- 現象：同步 6.10.1 後 `CI` 的 Native package baseline（四個平台，run 45330529235、45334765291）在 `verify:package` 失敗：`Cannot omit a runtime or unresolved override: @isaacs/nonrecursive-glob-match`。純上游 `rea-agents-6.10.1` 的 CI push run 44681430184 這四個 job 都是 success。
- 根因：上游 6.10.x 新增 `scripts/lib/plugin-package.mjs`，打包時拿掉 `overrides`（Claude 遇到帶 override 的 manifest 會跳過安裝依賴），所以拒絕任何作用在 runtime 依賴上的 override，避免發佈的套件靜默失去它。fork 2026-11-08 加的 `frida.minimatch` 11.0.1 作用在 optional runtime 依賴 `frida` 上；它的 `minimatch` 11.0.1 又讓頂層 `@isaacs/nonrecursive-glob-match` 釘版變成 runtime（devOptional）。逐一檢查七個 override，只有這兩個不過。
- 決定（派工方 2026-11-24 核准，依 2026-11-08 條目「上游同步時要保留或重新判斷」重新判斷）：只移除 `frida.minimatch` override。`frida` 17.27.5 仍依賴 `minimatch ^10.0.1`，鎖檔改解析到 `minimatch` 10.2.6（optional runtime），仍在 GHSA-g3hv-75wg-m249（`>= 7.0.0, < 11.0.1`）範圍內；上游 6.10.1 帶的是同一情況（10.2.5）。`@isaacs/nonrecursive-glob-match` 1.0.3 變回純開發依賴，釘版保留。
- 風險判讀：`frida` 只在 `Device.getProcess(name)`（`node_modules/frida/build/src/frida.js:433`）用到 `minimatch`，`src/` 沒有任何 `getProcess(` 呼叫（2026-11-24 重查），漏洞程式在本 fork 的用法中走不到。`npm audit` 因此為 2 筆 moderate（`minimatch` 與其依賴者 `frida`），不是 0。
- 機器層：`tests/conformance/dependencyAdvisories.test.ts` 新增一條例外（`acceptedExceptions`），只放行 `node_modules/minimatch` 這一份，且要求它的依賴者只有 `node_modules/frida`；例外不再需要（版本離開告警範圍或該份消失）時測試會轉紅，提醒刪除。用舊鎖檔與「多一個依賴者」兩種變形實測都會紅。
- 連帶更新：`licenses/npm-dependencies.txt` 重產；`licenses/npm-runtime-notices.txt` 移除 `minimatch@11.0.1` 與 `@isaacs/nonrecursive-glob-match@1.0.3` 兩段 runtime 條目，換入 `minimatch@10.2.6`（archive 與鎖檔 integrity 相符，`LICENSE.md` 與上游 10.2.5 條目逐位元組相同），更新指紋；`licenses:check` 通過。
- 重新評估條件：`frida` 改依賴 `minimatch >=11.0.1` 時移除例外（ROADMAP 中期表）。

## 2026-12-04：`rea` CI 觀察到期（11-20～12-04），移除 `ci.yml` 週排程並恢復 `CI` 啟用

- 觀察結果（`ReaCiWatch`、`gh api repos/SanHsien/rea/actions/workflows/386364189`）：
  - 11-21 削減方案（`ci.yml` 改每週一 `23 3 * * 1`、`CI timings` 與 `Mutation sweep` 在 API 層停用）已落地。
  - 11-24 同步 `rea-agents-6.10.1` 期間連續執行多次 `CI`（11-24T02:32Z 曾再度被設為 `disabled_manually`，手動恢復後 11-26 10:56Z 又跑一次 `workflow_dispatch`）；隨後 `updated_at` `2026-11-28T13:15:26+08:00` 顯示單獨 `CI`（`386364189`）再度被設為 `disabled_manually`，11-27～12-04 持續停用（共 9 天異常記錄）。
  - 同期 `CodeQL`（11-30）、`Dependency freshness`（12-01）、`Dependabot Updates`（12-01～12-04）皆正常觸發，顯示本次非全 repo Actions 停用，而是針對 `CI` 重型多平台矩陣的平台防護。
- 決定：
  1. **不寄 GitHub Support 工單**：根因已確認為 GitHub 對公開 fork 節省算力的平台政策（11-21 Actions 頁 banner），無須再寄工單詢問門檻。
  2. **徹底移除 `ci.yml` 的 `schedule:` 觸發**：依 2026-11-21 條目「又被 GitHub 停用就再往下削（例如整段拿掉排程）」預定處置，移除 `cron: "23 3 * * 1"`，僅保留 `push`、`pull_request`、`workflow_dispatch`、`workflow_call`；有需要全量驗證時改由手動 `gh workflow run CI` 觸發。`tests/boundary/filesystem/ciRequiredLanes.test.ts` 同步改為斷言 `ci.on.schedule` 為 `undefined`（`ciChangeScope.test.ts` 與 `qualification` step 保留不動，維持最小上游差異）。
  3. **恢復 `CI` 啟用並結案 `ROADMAP.md`**：執行 `gh workflow enable 386364189 -R SanHsien/rea` 使 `push` / `PR` / 手動觸發恢復有效，並從 `ROADMAP.md` 移除該追蹤列。
- 事後追蹤（2026-12-04 15:54+08:00）：推送 `99a704c1c` 並啟用 `CI` 後，15:42 Dependabot 連開兩個安全性 PR（`ws`、`cross-spawn`）同步觸發多平台 `CI` 與 `CodeQL`，執行期間於 `2026-12-04T15:54:01+08:00` 單獨 `CI`（`386364189`）再度被 GitHub 設回 `disabled_manually`。證實即使完全移除 `schedule:`，Dependabot PR 連發重型矩陣仍會觸發平台防護；暫不反覆強制 enable，待後續評估是否調整 Dependabot PR 觸發策略。
- 還原條件：若未來 fork 決定恢復定期排程全量驗證，加回 `schedule:` 並還原 `ciRequiredLanes.test.ts` 對應斷言即可。

## 2026-12-10：重新啟用 `CI`，Dependabot 安全更新改為合併成一包

- 背景：12-04 啟用後，Dependabot 連開兩個安全性 PR 同時觸發多平台 `CI` 與 `CodeQL`，`CI` 又被 GitHub 設回 `disabled_manually`。維護者 12-10 指示 rea 要啟用 CI。
- 決定：`.github/dependabot.yml` 的 npm 與 pip 各加一個 `applies-to: security-updates` 群組（`npm-security`、`pip-security`），安全更新每個生態系只開一個 PR、只跑一次 CI；版本更新仍維持 `open-pull-requests-limit: 0`。關閉既有的零散安全 PR，由 Dependabot 重開成合併版。之後執行 `gh workflow enable` 啟用 `CI`。
- 驗收：啟用後兩週內 `gh api repos/SanHsien/rea/actions/workflows/ci.yml --jq .state` 維持 `active`。
- 又被停用時：改讓 Dependabot PR 只跑輕量 job（例如以 `github.actor` 判斷跳過多平台矩陣），再啟用；仍不寄 GitHub Support。

## 2026-12-26：同步到上游 `rea-agents-7.2.0`

- 範圍、逐檔處理、驗證結果與沒涵蓋的部分在 [`docs/records/upstream-sync-evaluation-2026-12-26.md`](records/upstream-sync-evaluation-2026-12-26.md)。
- **撤回 hard link 改名備援**：上游 `TextFileWrite.ts` 遇到檔案系統拒絕 hard link 時直接報錯並說明原因。本 fork 原本改用 rename 重試，但 rename 可能蓋掉同時寫入的檔案，所以改採上游。重新評估條件：維護者的 NTFS 磁碟實際出現這個錯誤。
- **只在 Linux 或 macOS 跑的新 workflow 不啟用**：`real-rizin.yml`、`real-client-registration.yml` 收到 `.github/upstream-workflows/`，`ci.yml` 不建立對應工作。`labeler.yml`（每小時排程）、`scorecard.yml`、`website-contributors.yml`、`release-abandon.yml`、`real-hopper*.yml` 只服務上游的發佈、社群或自架機器，不帶入。
- **`ci.yml` 沿用本 fork 的 Windows 版**：六個分片同時跑 source 與 built 測試，不採上游的 `test-shard-broad` 與獨立 source 工作。對應測試檢查本 fork 的工作圖，上游新增的報告與選擇規則測試保留。
- **`test:python` 只由 `python` 工作執行**：從 `check:ci:deep:job` 拿掉，避免完整檢查重跑一次。
- **覆寫**：上游已把 `css-what`、`domutils`、`vite` 帶到相同或更新的版本，本 fork 的覆寫移除；`glob` 14.0.9 與 `minimatch` 11.0.19 比上游新，保留。
- **移除 `frida` 底下 `minimatch` 10.x 的例外**：上游 7.2.0 已用覆寫讓 `frida` 改用新版，鎖檔只剩 `minimatch` 11.0.19 一份，不在警示範圍內，例外與對應測試一併刪除。

## 2026-12-26：程式碼掃描警示的判讀

61 筆中 49 筆在測試或測試夾具，只在開發時執行，以 `used in tests` 關閉。其餘 12 筆讀過程式，沒有需要修改的：

| 警示       | 位置                                       | 裁決與理由                                                             |
| ---------- | ------------------------------------------ | ---------------------------------------------------------------------- |
| #172       | `SafeOutputTree.ts`                        | 誤報：重新開檔後比對檔案身分，並重算雜湊                               |
| #169       | `JavaScriptAnalysisWorker.ts`              | 接受：檔案在自己的工作資料夾；有預期雜湊時讀完會比對                   |
| #166       | `DesktopBuildBundle.ts`                    | 接受：路徑是使用者指定的簽章金鑰，大小檢查只為擋錯檔                   |
| #167       | `DesktopExportReaders.ts`                  | 接受：讀自己存的截圖，大小檢查只為控制輸出                             |
| #178       | `updateNotice.ts`                          | 誤報：只把版本查詢結果寫進自己的快取檔                                 |
| #179       | `analysisErrorPresentation.ts`             | 誤報：只決定錯誤訊息怎麼顯示，沒有權限判斷                             |
| #126       | `appTaskDraftLineGuards.ts`                | 誤報：只判斷一行是否全是標記，結果不輸出成 HTML                        |
| #127、#128 | `verify-windows-native.mjs`                | 誤報：刻意只換第一個反斜線，用來測混合分隔符號                         |
| #133       | `verify-qwen-client.mjs`                   | 誤報：內容先轉成 base64 才放進指令                                     |
| #122       | `verify-real-ghidra-decompile-timeout.mjs` | 誤報：報告只含數字設定與執行紀錄                                       |
| #120       | `cache-retention.yml`                      | 誤報：只接受同 repo 預設分支的執行；取出的原始碼只用來算快取鍵，不執行 |

同一天 CodeQL 重掃 7.2.0 後又出現 46 筆，逐筆看過，沒有需要修改的：

- 37 筆在測試或測試夾具，只碰自己建立的暫存檔，或是刻意寫的慢正規式，以 `used in tests` 關閉。
- 5 筆接受：#198、#223（讀進來的內容會再驗大小）、#224、#225、#226（讀使用者自己的安裝檔、金鑰或截圖，只有同一個使用者能換掉）。
- 4 筆誤報：#194（網址主機固定，只放版本號）、#195（雜湊相符才寫檔）、#196（手動產生器，輸出路徑固定）、#197（只決定顯示哪段錯誤文字）。

**重新評估條件**：任一檔案改成處理別人能寫入的路徑時。

## 2026-12-30：文件類推送不再觸發 CI 與 CodeQL

本 fork 曾在 2026-12-21 被 GitHub 停用 Actions。定時流程先前已移除，剩下的用量來自每次推送：CI、四種語言的 CodeQL，以及 CI 跑完後的快取清理。

- 只改維護紀錄的推送不跑 CI，快取清理也跟著不跑。下一次 CI 會從最近一次成功的上層提交開始比對（`scripts/ci/baseline.mjs`），所以不會漏掉中間的修改。
- 只改 Markdown 的推送不跑 CodeQL。
- `ciRequiredLanes.test.ts` 逐字固定這份清單，之後再多排除任何檔案，測試就會失敗。
- PR 不過濾，必過檢查 `CI required` 不受影響。測試與掃描內容沒有減少。

**重新評估條件**：文件類修改弄壞檢查卻沒被發現，或再次被停用時。

## 2026-12-30：`minimatch` 覆寫 11.0.19 → 11.0.25

低於 11.0.25 有會吃滿 CPU 的漏洞（Dependabot #65，只影響開發工具）。四個 `overrides` 都釘在 11.0.19，所以 Dependabot 自己更新不了。只改 `package.json` 與鎖檔。

**重新評估條件**：同路線圖中撤回 `minimatch` 覆寫的那一列。

## 2026-12-30：修正 `stableArtifactConsumers` 的偶發失敗

「NuGet 套件在雜湊後被改掉」這項測試在 Windows 會偶發失敗：連續寫入兩次同樣長度的內容，本機量測 1500 次有 613 次檔案時間完全相同，程式因此看不出檔案改過。測試改成先把原檔時間設為一分鐘前，斷言不變。

**已知限制**：產品以檔案編號、大小與時間判斷檔案是否被改。同一個時鐘刻度內改成同樣大小的內容，仍然偵測不到。

**重新評估條件**：上游改用內容雜湊比對時。

## 2026-12-30：修正 `cliFormattingCapacity` 刪不掉暫存資料夾

「human TOON」這項測試假裝成互動式終端機，CLI 會在背景另開程式到 npm 查新版（`src/cli/updateNotice.ts`）。它沿用測試的工作資料夾，沒結束前 Windows 不讓刪，清理就以 `EBUSY` 失敗；npm 回應慢時才會發生。測試改為設定 `NO_UPDATE_NOTIFIER`，和其他 CLI 測試一致，斷言不變。

**產品沒有改**：在 Windows 的終端機使用時，這個背景檢查每天最多一次，執行期間會占住目前的資料夾。查詢上限 10 秒，影響小，先不和上游分歧。

**重新評估條件**：使用時遇到資料夾被占住，或上游改了更新檢查。

## 2026-12-30：放寬 `deferredRuntime` 測試的子程式時限

「keeps eager startup result 0」在雲端 Windows 連續兩次超過 15 秒。同一項先前通過時是 7.7、8.7、11.6 秒，整個檔案的耗時也由 91 秒升到 170 秒，另一項跑到 28.3 秒、上限 30 秒。這個檔案的 6 處子程式時限統一改為 60 秒；斷言不變，真的卡住仍會失敗。

**尚未查明**：雲端機器為什麼變慢。

**重新評估條件**：有任何一項超過 60 秒，就查產品啟動速度，不再加長時限。

## 2027-01-02：`ws` 8.23.4、`glob` 15.0.14、`minimatch` 11.0.26

- `ws` 8.23.4 以前，收到特製的訊息會卡住或吃光資源（Dependabot #67、#68，high，執行時會用到）。上游 7.2.0 仍釘 8.23.2；安全修補優先於「跟隨上游釘版」，所以先升。`.github/dependency-deferrals.json` 的延後紀錄一併移除。
- `glob` 15.0.14 以前的忽略規則可被繞過（Dependabot #66、#69，只影響開發工具）。只有 `@electron/asar` 用到它，本專案不呼叫它的打包路徑。新版 `glob` 要求 `minimatch` 11.0.26 以上，四個覆寫一起升。
- `tests/conformance/dependencyAdvisories.test.ts` 的受影響範圍同步更新，鎖檔退回舊版會失敗。

**撤回條件**：上游正式版的 `ws` 與 `@electron/asar` 依賴都已在修補版以上。
