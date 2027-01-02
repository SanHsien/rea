# 路線圖

> 本 repo 後續工作的單一真相源。做完一項，就在同一個 commit 刪掉那一列；新工作只加在這裡。
> Code scanning 現況於 2026-11-02 依 `39d807708112` 重新查詢；依賴審計於 2026-11-08 重跑；其餘平台數字保留各自查詢日期，開工前先重查 GitHub。

本檔只管本 fork 的維護工作；REA 產品本身的方向寫在上游持有的 [`docs/development/roadmap.md`](docs/development/roadmap.md)，本 fork 不改那一份。

## 現況

2026-12-29 原列 11 處檔案識別碼已逐項核對。Windows 適用的 8 處均保留完整精度，包含本次補齊的 `ClientConfigurationPublication`、`SkillFilePublication` 與 `FilesystemSnapshot`。`LinuxHopperPublisher`、`GdbSessionManager`、`RizinDebugSessionManager` 的 Linux 路徑不在本 fork 的維護範圍。

`morluto/rea` 的 fork，僅維護 Windows（以 agent 做逆向工程的 CLI／MCP 工具）。2026-12-26 以 release 為單位淨樹同步到上游 `rea-agents-7.2.0`（前一次 2026-11-23 為 6.10.1），水位 PR #20474、issue #20422（`tools/upstream_baseline.json`、[`docs/DECISIONS.md`](docs/DECISIONS.md)）；發佈鏈都加了 `github.repository == 'morluto/rea'` 守衛，fork 不發版。
2026-11-02 查：code scanning open 0 筆。原有 90 筆已依現行原始碼逐筆判讀並用單筆 API dismiss（測試用途 76、誤報 9、接受風險 5），每筆理由、發佈 job 守衛鏈與重新評估條件見 [`docs/DECISIONS.md`](docs/DECISIONS.md)「2026-11-02：剩餘 90 筆 CodeQL 告警逐筆判讀」。這是告警判讀結果，不是重新掃描或動態漏洞驗證。2026-11-08：`npm audit` 8 筆 moderate（`glob`／`minimatch`）已用範圍限定的 `overrides` 修補，現為 0 筆，裁決與驗證見 [`docs/DECISIONS.md`](docs/DECISIONS.md)「2026-11-08」。2026-10-31 的其餘快照：open PR 0、Dependabot open alert 0；CI、CodeQL、Mutation sweep、Upstream check 最近一次 success，Release 為 skipped（fork 守衛）；issues 已停用，open issue 數「未查到」。查法：`gh api "repos/SanHsien/rea/code-scanning/alerts?state=open&per_page=100" --paginate`、`gh run list -R SanHsien/rea -b main`。

2027-01-02，release-please 使用的工具鏈將 `js-yaml` 從 4.3.2 修補至 4.3.3，處理 [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j)。僅更新 `package-lock.json` 中這一項套件，保留原本的相容範圍。

## 近期：可以直接動手

- [11c5e72c1f 的 CI](https://github.com/SanHsien/rea/actions/runs/53279124806) 留下 Windows Portable tests 的 Ghidra `bridge.sock` 權限錯誤，須在 Windows runner 重現並以原測試驗收。同時重驗 Windows 分片 4/6 的 SourceMap、瀏覽器、CLI、EVM、Ghidra 與 Cutter 等 8 個失敗測試檔。依賴新鮮度與 Dependabot 等上游正式版更新釘選後重驗，保留原有檢查。

- 偶發失敗：`lldbCallTracerFailures.test.ts` 的「retains journal readback cleanup and sibling facts (read fails: false, root fails: false)」在 CI 出現過，重跑就過。再出現時先查清理順序，不要直接加進已知失敗清單。

- 繼續縮小 Windows 已知失敗清單 `scripts/ci/known-failures-windows.json`。2026-12-30 從 154 筆降至 95 筆（原始 666 筆）。已核對 Windows runner 上的設定回滾與輸出路徑。下一批先看行程結束、輸出排空與測試資料就緒的時序。見 [覆核紀錄](REVIEW.md) 與 [決策紀錄](docs/DECISIONS.md)「已知失敗清單」。
- 測試若用檔案編號挑檔案，要用 `{ bigint: true }`：Windows 編號超過 2^53，一般數字會把相鄰檔案看成同一個。已修 `OciImageLayoutParser`；`jadxArchiveLifecycle`、`referenceSourceImport`、`analysisSnapshot` 等還是舊寫法，碰到時一起改。
- 2026-12-22 fork Actions 已恢復執行。檢查首筆 Dependabot PR 只開一組 Windows 測試，並確認沒有排程重跑或空白 Release。回貢上游前依 [決策紀錄](docs/DECISIONS.md) 還原。

## 中期：等條件成立再做

| 項目                                                                                                                                                                        | 觸發條件                                                                                  | 驗收方式                                                                                                                                                                                                                                                                         | 建議執行者  | 證據                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------- |
| 撤回 `minimatch`／`glob` 的 `overrides`（`@electron/asar`、`@stryker-mutator/core`、`@google-automations/git-file-utils`）與 `@isaacs/nonrecursive-glob-match` 1.0.3 的釘版 | 這些開發依賴的上游改依賴 `minimatch >=11.0.1`／`glob >=14.0.2`，或上游 `rea` 調整這些依賴 | 移除 `package.json` 對應 override 後 `tests/conformance/dependencyAdvisories.test.ts` 綠；CI success                                                                                                                                                                             | Codex       | [`docs/DECISIONS.md`](docs/DECISIONS.md) 2026-11-08                                                             |
| `cli-boundary` worker 堆積上限回到 768 MB                                                                                                                                   | full tier 加 coverage 再出現 `JavaScript heap out of memory`                              | `vitest.config.ts` 與 `ciTestProjects` 測試同步改值；手動 full tier run success                                                                                                                                                                                                  | Codex       | [`docs/DECISIONS.md`](docs/DECISIONS.md) 2026-10-24 `cli-boundary` 條目                                         |
| Windows Ghidra `java_home.save` 拒絕存取（上游 issue #7075）                                                                                                                | 上游合併修正，或本機 `rea doctor` 全綠但 Ghidra 啟動出現同樣錯誤                          | 隨同步或單獨移植；維護者在 Windows 實機用 Ghidra 分析一個檔案成功                                                                                                                                                                                                                | 維護者      | [`docs/records/upstream-sync-evaluation-2026-10-27.md`](docs/records/upstream-sync-evaluation-2026-10-27.md) §5 |
| 同步上游 `rea-agents-7.2.0` 之後的正式版                                                                                                                                    | 上游發布新的 `rea-agents-*` 正式版（`Upstream check` 週檢會報告）                         | 照 2026-12-26 的淨樹同步（`git merge-tree` 以上一個上游 tag 為基準）寫新的 `docs/records/upstream-sync-evaluation-<日期>.md`；vitest 以同步前後逐測試差集比對、回歸全修；推進 `tools/upstream_baseline.json`；`Upstream check`、CI success；完成後把本列版號改成這次同步到的版本 | Claude Opus | [`docs/records/upstream-sync-evaluation-2026-12-26.md`](docs/records/upstream-sync-evaluation-2026-12-26.md)    |

## 刻意不做

2026-12-28 複核。排程 42532712015 的交握逾時發生在 Linux。Windows 的權限問題已有修正與實跑紀錄，見 [覆核紀錄](REVIEW.md)。若 Windows 也重現，再以 `pw:protocol` 定位沒收到回覆的命令。保留原 20 秒上限，不自動重試。

| 不做什麼                                                                                         | 理由                                                                                                                                        | 什麼情況下重新考慮                           |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 追上游 `main` 尖端或提前合併上游 WIP 分支／未合併 PR（含 Windows 的 #5317、#6326、#6410、#5391） | 上游一天多次變動，以正式版本為同步粒度；提前合併 WIP 會讓之後的同步嚴重衝突（[`docs/DECISIONS.md`](docs/DECISIONS.md)「只留 `main` 分支」） | 維護者在本機實際遇到其中某個問題             |
| 從 fork 發佈 npm／MCP Registry 套件或部署網站                                                    | 發佈鏈已加 `morluto/rea` 守衛（[`docs/DECISIONS.md`](docs/DECISIONS.md) 2026-10-27「Workflow」）                                            | fork 決定獨立發行                            |
| 讓上游新增、只保證 POSIX 的測試在 Windows 全數通過                                               | 上游明言原始碼測試不保證在 Windows 通過（上游 #6308）；fork 以同步前後差集判斷回歸                                                          | 上游改為保證 Windows 測試                    |
| 用 `rea mcp add` 的 Windows 修補（#5811／#6347）；對上游開 PR 或留言                             | 替代作法是 `rea setup --client`；對外只打 `SanHsien/rea`（`.cursor/rules/no-upstream-pr.mdc`）                                              | 上游合併該修補；維護者在當次對話明確同意回貢 |

## 維護方式

上游：追 release 軌，`Upstream check` 每週跑；上游發新正式版才整批淨樹同步，發布後才開的 PR／issue 留到下一版。依賴：Dependabot 與月度新鮮度檢查，落後的釘版寫進 `.github/dependency-deferrals.json`；本機驗證用 `.nvmrc` 的 Node 24（Node 26 會讓 `scripts/lib/verifier-source-loader.mjs` 失敗）。
