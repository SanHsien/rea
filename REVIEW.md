# CI 修復紀錄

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
