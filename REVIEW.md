# CI 修復紀錄

2026-12-22，修復於 8bea112d6e25。

- 繁中 README 補齊 Ko-fi 和綠界連結，文件與產品目錄檢查通過。
- 將 css-what 8.1.0 指定在直接依賴它的 css-select。npm 10.9.9 安裝預檢通過，npm 11.16.0 重產鎖檔無差異。
- Windows SQLite 測試核對超長路徑的 ENOENT 和完整錯誤訊息，並在根目錄清理失敗時核對內層取消原因。原有 Linux 錯誤檢查保留。
