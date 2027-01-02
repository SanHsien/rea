# CI 修復紀錄

## 2027-01-02 授權清單同步

- `11c5e72c1f` 的 Documentation 指出清單仍列 js-yaml 4.3.2。依鎖檔重新產生 4.3.3 的版本、網址及完整性欄位，`node scripts/generate-third-party-inventory.mjs --check` 通過。

## 2026-12-30 交叉驗證 Windows 失敗清單

- `f86b2deba6` 依 [六個 Windows 分片](https://github.com/SanHsien/rea/actions/runs/52640835284) 的測試報告移除 10 筆。該輪 60,678 項通過、4,430 項略過、100 項已知失敗。`setupConfigurationRollback` 的 8 筆和 `webScriptExport` 的 2 筆均以原名通過。17 個成功檢查未出現 Node.js 20 註記。
- `c873e66b07` 修正測試資料。Windows 目錄使用 junction，依 Win32 的路徑正規化結果驗證拒絕寫入。跨磁碟時為相同目標提供不同路徑寫法，並比對實際指向。回滾測試在確認目錄身分後注入失敗，保留原本的清理檢查。Windows 不提供 Linux 專用的解碼服務，斷言改為核對平台診斷。
- Windows 測試工作目錄清理遇到暫時占用，最多重試六次，仍失敗就回報。5 個完整測試檔共 59 通過、4 略過，原名 5 筆均通過。型別檢查、lint 通過。兩批合計 110 → 95，未新增豁免。

## 2026-12-30 Windows 設定、檔名與行程回歸 `d9ad75e2fc`

- [Windows CI 基準](https://github.com/SanHsien/rea/actions/runs/52625661675) 的六份測試分片共 60,648 通過、4,429 略過、131 已知失敗。依測試報告把清單從 154 筆降到 131 筆。
- 先辨認 Kilo 設定目錄上層被檔案擋住的狀況，Windows 輸出路徑按每段 255 個 UTF-16 單位的限制處理，繼續處理能寫入的同層檔案。設定回滾測試改成發布後才取得檔案控制代碼，避免測試本身阻止替換。
- 測試使用真實主機的設定路徑和清理介面。Windows 的 PTY 測試驗證不支援時明確拒絕，並核對未開啟資源。子行程提前關閉 stdin 時，測試工具另處理 Windows 的 EOF。
- 本機型別和 lint 檢查通過。依六個完整測試檔（85 通過、2 略過）的最新報告再移除 21 筆，原名對應 20 通過、1 筆限 macOS。兩次都使用 `known-failures.mjs update`，未新增豁免，剩 110 筆。`setupConfigurationRollback` 和 `webScriptExport` 另有本機缺符號連結權限的案例，先保留兩檔既有項目，等 Windows CI 覆核。

## 2026-12-30 `8eeb0ae1f4` 後的兩項清單外失敗

[CI](https://github.com/SanHsien/rea/actions/runs/52560050081) 有兩項測試在本機通過、在雲端失敗。`8eeb0ae1f4` 依本機結果把它們移出已知清單，所以變成紅燈。兩項都修根因，沒有加回清單。

- `packagePackIsolation`：雲端的 Git Bash 用 GNU `tar`，打不開 `-C` 後面帶磁碟機代號的路徑。`verify-package-pack.mjs` 與同樣寫法的 `verify-package.mjs` 改用相對路徑。本機以 GNU `tar` 重現同一錯誤，修正後 GNU 與 Windows 內建的 `tar` 都通過；`verify-package.mjs` 只檢查過語法、格式與型別，沒有完整執行。
- `ApktoolWorkspace.lifecycle`：讀取器開啟的是正規路徑，測試比對的是暫存資料夾原本的路徑。雲端的暫存路徑推測是短檔名（`RUNNER~1`），兩者不相等，模擬的拒絕就沒有觸發。測試改比對正規路徑。這台電腦沒有短檔名，無法重現，以 CI 結果為準。
- 依賴新鮮度：18 個套件的 registry 又出新版。版本與上游 7.2.0 相同、沒有安全警示，更新延後紀錄。

## 2026-12-29 Windows 執行環境、檔案編號與已知失敗

- `0a0541ce48` 更新 7 個啟用中的 workflow，21 處改用已核對 Node 24 runtime 的固定 action SHA。Windows CI 的 25 個相關檢查通過。遠端警告以實際 run 為準。
- `45bdaeefec`、`f55f974460`、`2d301f9f8a` 修正 CI 測試資料、磁碟機根目錄、工具路徑、Windows 原生測試替身及 Kiro 路徑模擬。需 POSIX shell、權限或平台專有工具的測試在 Windows 列為略過，保留其他平台的定義。
- `8eeb0ae1f4` 補齊設定檔發佈、技能檔案發佈、檔案快照的完整裝置與檔案編號。需保留狀態的文字快照從同一控制代碼取得 bigint，其他文字讀取沒有新增 stat。補測檔案異動、阻擋父目錄及命令列長度。
- 比對基準 `465de4c5ce` 的 666 筆清單。以本機 147 個完整測試檔的報告及檔案雜湊核對後，執行 `known-failures.mjs update`，減少 512 筆、增加 0 筆，剩 154 筆。原名對應 163 筆通過、348 筆略過，另 1 筆舊名稱已失效。略過不算通過。
- 本機沒有建立部分連結的權限，另有 Python bridge 逾時、JDK 與產生物差異。無法確認的案例保留，不能由 CI 的整體結果推論所有案例都通過。

## 2026-12-28 Windows 檔案識別碼與瀏覽器啟動

- 修正於 `c6ff656527`。Kuna 走訪兩個目錄時，2^53 和 2^53 + 1 原本會被當成同一個編號，測試實際回報 `cycle`。每次用一次 `bigint` 查詢取得完整的裝置與檔案編號。只有交給原有大小上限檢查的檔案大小轉為數字。ASAR 也直接比較候選路徑和已開啟控制代碼的完整編號。
- 2026-12-28 的 `ae8a2a772d` 因 `ROADMAP.md` 格式檢查失敗，測試分片未啟動，報表步驟卻嘗試讀取不存在的 `test-timings.json`。`bd684f51a1` 修正格式，僅彙整執行過的分片。分片未成功仍由最後的門禁拒絕，已執行卻缺少報表仍會失敗。先以原條件重現，再跑 `ciTestReports.test.ts` 共 25 項通過。
- 保留 `6c049d28f8` 對 ADB、用戶端設定及文字寫入的修正。其餘同一路徑前後比對仍照現有路線圖處理。沒有替共用讀檔程式加第二次 stat。
- 取用 [對應基底的 Windows 原生元件](https://github.com/SanHsien/rea/actions/runs/52193818931)，核對提交、ZIP 與模組雜湊。Kuna、ASAR 識別及解包測試共 12 項通過。串流配置測試先有兩項讀取 Linux 的 `/proc/self/fd` 失敗。Windows 改追蹤實際開啟的檔案，驗證拒絕修改過的項目時未再開啟檔案，該檔重跑 14 通過、7 條件略過。
- [早期排程](https://github.com/SanHsien/rea/actions/runs/42532712015) 的 20 秒交握逾時發生於 Linux。Windows 另有[權限不符](https://github.com/SanHsien/rea/actions/runs/51095997177/job/157782931414)，由 `9c23827660` 改用一般使用者執行，後續 [Windows 真實瀏覽器測試](https://github.com/SanHsien/rea/actions/runs/51948459007/job/160632200974) 通過。本機 `PlaywrightScenarioBrowser.test.ts` 模擬測試 45 通過、1 略過。現行 CI 無每日排程，未宣稱連續兩週無失敗。

## 2026-12-25 Windows 私有資料夾清理的時序錯誤

`evmCleanupRetry.test.ts` 在 CI 每次壞不同項目。根因在產品的 `closeRuntime`（`native/windows/src/filesystem.cc`）：
前一次清理把檔案標成待刪除，讀取端關閉後檔案才消失；若剛好落在「列出」與「開啟」之間，就把 Win32 2（檔案不存在）當成清理失敗。
現在只有這個錯誤碼視為已清完，其他錯誤照樣回報。上游 `main` 尚無相同修正。

本機以同一編譯器對照，各跑 5 次：修正前隨機失敗 6 次，修正後 0 次。已知失敗清單因此刪掉 3 項；`valid-cancel-close-failure` 仍固定失敗，保留在清單。

## 2026-12-25 plist 5.0.1 與授權清單

- plist 5.0.1 拒絕無效的物件位移與 trailer，三個測試因此失敗。移植上游 morluto/rea `029ad60f4` 的 `binaryPlistMaterializer` 與測試修正，本機 plist 相關測試通過。
- 依賴更新後未重產授權文件，`docs:check` 失敗。重產 `npm-dependencies.txt`，並從核對過雜湊的套件檔更新 parse5、entities、plist 的授權聲明。
- domutils 高風險警示：`css-select` 5.2.2 只有 release-please 的 `node-html-parser` 使用。上層沒有相容的新版，因此用 `overrides` 指定 domutils 4.1.0，並實測選擇器查詢正常。`node-html-parser` 改用 css-select 6 以上時移除。
- minimatch 中風險警示仍由 frida 帶入，維持 `.github/dependency-deferrals.json` 的延後理由。
- `main` 的 Windows 測試第 2 組：測試工具強制結束子行程後只等 1 秒，忙碌的 runner 上會誤判未結束。Windows 改等最多 15 秒，仍未結束照樣失敗。
- 依賴新鮮度：41 項延後紀錄過期。逐項對照上游 7.1.0 的釘版後重新延後，隨 7.1.0 同步處理。

## 2026-12-23 Windows 分支驗證

[第一輪](https://github.com/SanHsien/rea/actions/runs/51094392403) 的 Git Bash tar 將磁碟機代號當作遠端主機。`169db37a15` 指定 Windows 系統 tar，[第二輪](https://github.com/SanHsien/rea/actions/runs/51095997177) 已通過原生建置。第二輪為 44 個 job，28 成功、14 失敗、2 跳過。六片合併共 50,622 通過、1,350 失敗、3,607 跳過。

2026-12-22 至 23 日提交的修正如下。測試替身結果僅代表其涵蓋的情境。

- `cf50204289`、`b47b235aa7`、`1796279ce7`、`2239eeb5fb`、`176d995fd0` 修正 GitHub CLI、GDB、命令替身、預載 URL 與 CLI 工作目錄比對。
- `fef3e651fb`、`cec6e20d16`、`d9d6f46a3b`、`cae5e04725` 處理 Windows 路徑重複、Electron 程序基準、後代程序清理與 junction。
- `635f639108`、`6e961b6997` 修正 Windows 參考來源檔案身分檢查及 Git 路徑，平台由呼叫端傳入。
- `318dcc3e51`、`8a5c3c46af`、`48ad6a3a0a` 修正 Python 命令列長度、套件解壓與桌面安裝路徑。本機桌面測試仍有六項連結失敗。
- `11b6e76caa`、`6896e847dd` 改用合法檔名與 junction，限定 POSIX 權限及換行檔名案例。
- `a616c97c48`、`bd7dfc6ea7` 調整 Windows 工作流程與必要檢查。工作流程契約測試 495 通過、13 跳過。

2026-12-22，修復於 8bea112d6e25。

- 繁中 README 補齊 Ko-fi 和綠界連結，文件與產品目錄檢查通過。
- 將 css-what 8.1.0 指定在直接依賴它的 css-select。npm 10.9.9 安裝預檢通過，npm 11.16.0 重產鎖檔無差異。
- Windows SQLite 測試核對超長路徑的 ENOENT 和完整錯誤訊息，並在根目錄清理失敗時核對內層取消原因。原有 Linux 錯誤檢查保留。

## 2027-01-02 Windows 相依套件覆核

- `6d01663174` 修補 [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j)。比對 npm 發布的套件與 SHA-512，確認 `package-lock.json` 只有 `js-yaml` 從 4.3.2 改為 4.3.3。
- Node 24.22.1 與 npm 11.21.3 執行 npm ci（停用安裝腳本）、npm ls js-yaml --all 及 npm run deps:check 均通過。從 release-please 17.11.2 載入 4.3.3，成功解析 YAML。
