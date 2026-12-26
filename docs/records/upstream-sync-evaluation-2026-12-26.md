# 上游同步評估與決策紀錄（2026-12-26，`rea-agents-7.2.0`）

## 1. 範圍

- 上游：[`morluto/rea`](https://github.com/morluto/rea)，前次水位 `rea-agents-6.10.1`（`8bb01b514ac766c0c3ecc8f362bd38186eaec9c2`）。
- 本次目標：最新正式版 `rea-agents-7.2.0`（`b945c9c83362fc49e12082378d09f77b2a386544`，2026-12-17 發布），中間的 `7.0.0`、`7.1.0` 一併帶入。不追 `main`。
- 量體：6,079 個 commit，8,369 個檔，約 +121.8 萬／−46.5 萬行。
- PR／issue 水位：#20474／#20422，即 7.2.0 發布前最後開出的號碼。發布後的項目留給下一個正式版。

## 2. 作法

`git merge-tree` 以 `rea-agents-6.10.1` 為基準，合併 fork `main` 與 `rea-agents-7.2.0`，逐一解衝突後以單一 commit 接在 `main` 上。上游歷史不進本 repo。

## 3. 衝突與本線修正

| 類別                                                                                                              | 處理                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 語系檔                                                                                                            | 只留英文與繁中。`messages.pot` 與 zh-TW 目錄重抽，缺的 329 句中 326 句採上游繁中譯文、3 句自譯，`translations check --strict` 0 缺漏。                                                        |
| README 三份                                                                                                       | 上游已整份重寫並附繁中版。以上游為底加回 Fork 說明與 Windows 範圍，移除社群、星數圖與其他語系連結，回報問題的連結改指本 repo。                                                                |
| `TextFileWrite.ts`、`ProcessOwnership.ts`、`GhidraInstallation.ts`、`ReferenceSource*`、`binaryPlistMaterializer` | 採上游。hard link 備援撤回，理由見 `docs/DECISIONS.md`。                                                                                                                                      |
| `OwnedStagedOutput.ts`                                                                                            | 保留本 fork 的 `bigint` 檔案識別碼，加上上游的失敗狀態重設。                                                                                                                                  |
| `WindowsOwnedProcess.ts`                                                                                          | 上游的失敗檢查加本 fork 的 `SystemRoot` 補值。                                                                                                                                                |
| `scripts/ci/*`、建置與驗證腳本                                                                                    | 上游版本為底，疊回 Dependabot 輕量模式、已知失敗清單、Windows 工具名稱與 `.exe` 處理。                                                                                                        |
| `.github/workflows/*`                                                                                             | 保留本 fork 的 Windows 版，加入上游的測試預測比對與註解刪除判斷。                                                                                                                             |
| `package.json`、鎖檔                                                                                              | 以上游鎖檔為底重產，只有 `glob`、`minimatch`、`brace-expansion`、`@isaacs/nonrecursive-glob-match` 四個套件，以及 `read-pkg` 底下的 `semver`（上游 5.7.2 在警示範圍，改 5.7.3），與上游不同。 |
| `licenses/*`                                                                                                      | 依賴清單由產生器重產。執行期授權原文以上游為底，換版的套件先核對鎖檔雜湊再換入。                                                                                                              |
| 測試                                                                                                              | 檢查本 fork CI 工作圖的測試保留本線斷言，其餘採上游並疊回 Windows 差異。                                                                                                                      |

## 4. 供應鏈與隱藏內容審查

- 掃描全部新增行：遠端腳本直管執行、破沙盒旗標、提示注入句式沒有命中。零寬字元 2 處，都是測試資料裡的 BOM。
- `github.repository == 'morluto/rea'` 的發佈守衛仍在，由 `releaseWorkflow` 測試鎖住。
- 新 workflow 的取捨見 `docs/DECISIONS.md` 2026-12-26。沒有拒收項目。

## 5. 驗證

- 本機：型別檢查、格式、lint、架構與模組邊界檢查通過；改到的測試檔逐一跑過。
- GitHub（只有 Windows）：在 `verify/sync-7.2.0` 分支跑完整 `ci.yml`。第一輪 54,000 多項測試有 160 項不在已知失敗清單內。
  - 75 項已修。多數是測試在 Windows 的寫法：假的 Rizin／objdump 仍去 `PATH` 找真的程式、假的 `lstat` 丟掉大整數選項、路徑用 `/` 比對。另有三項是合併時漏改（時間紀錄的假 `gh`、發版流程檢查、多餘的 `code-suggester` 覆寫）。
  - 85 項登記為 Windows 已知失敗。逐項看過原因：需要 POSIX 指令或 shell、需要 Rizin 或 macOS 工具、檢查檔案權限位元，或期待 POSIX 的錯誤代碼。沒有發現產品在 Windows 的新錯誤。
- 三個 Hopper 握手測試檔（22 項）在 Windows 改為略過：Hopper 沒有 Windows 版，REA 也拒絕這種主機，原本每輪光等逾時就要 72 分鐘，讓第 5 分片超過 60 分鐘上限。
- 已知失敗清單合計 676 項。清單只容許已列出的失敗，新的失敗仍會讓 CI 變紅。
- 第二輪結果以 `main` 上這次同步提交的 CI 為準。
