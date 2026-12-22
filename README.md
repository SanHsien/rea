<div align="center">

[English](README.en.md) · **繁體中文**

# REA：逆向一切

**本 fork 只維護 Windows。** 下方 macOS 與 Linux 說明保留上游功能資料，詳見 [fork 維護範圍](FORK.md)。

### 通過一個 MCP 服務，逆向分析二進位檔案、應用程式和執行階段行為。

**看到喜歡的功能，弄清它的工作原理，深入到二進位層面。**

[![npm version](https://img.shields.io/npm/v/rea-agents?style=flat-square&color=cb3837)](https://www.npmjs.com/package/rea-agents)
[![MCP tool catalog](https://img.shields.io/badge/MCP-tool_catalog-5c4ee5?style=flat-square)](docs/reference/mcp-contracts.md#generated-catalog)
[![Node.js requirements](https://img.shields.io/badge/Node.js-requirements-339933?style=flat-square&logo=nodedotjs&logoColor=white)](#current-status)
[![MIT license](https://img.shields.io/badge/license-MIT-f4c430?style=flat-square)](LICENSE)

[快速開始](#快速開始) · [REA 的工作原理](#rea-的工作原理) · [可以分析什麼](#可以分析什麼) · [案例](#案例) · [建置 RL 環境](#建置-rl-環境) · [常見問題](#常見問題) · [GNU objdump 與 Rizin 工具](docs/reverse-engineering-tools.md) · [文件](#文件)

<code>npx rea-agents setup</code>

</div>

> **Fork 說明**：本專案為 [morluto/rea](https://github.com/morluto/rea) 的 Fork 分支，由 [SanHsien/rea](https://github.com/SanHsien/rea) 維護。
> 本分支重點修復了 Windows 11 原生環境下的跨平臺檔案系統權限（NTFS Hard Link fallback）、路徑解析、Ghidra Linux fixture 宿主適配、進程樹銷毀超時等關鍵問題。
> 詳細審查與強固化技術報告請參見 [docs/records/codebase-review-and-windows-hardening-2026-10-17.md](docs/records/codebase-review-and-windows-hardening-2026-10-17.md)。
> 與上游的差異、授權與追蹤方式見 [FORK.md](FORK.md)。

<div align="center">

<br />

<img src="docs/assets/rea-hopper-analysis.png" alt="REA 在 Hopper 中啟動分析橋，檢查原生二進位檔案" width="1200" />

<br />

</div>

---

在應用中看到一個想加入自己產品的功能？讓 AI 代理用 REA 調查它。即使沒有原始碼，AI 代理也可以檢查應用、解釋功能的工作方式、展示證據，並為你的專案實現類似功能。

REA 將 AI 代理連接到分析工具，用於檢查原生二進位檔案、JavaScript 和 Electron 應用、.NET 程式集以及網站。你也可以在終端中使用同樣的工具。分析在本機執行，結果包含支撐各項結論的證據和相關限制。

設定流程會向 AI 代理註冊 REA，並安裝對應的工作流程指引。原生分析可以使用已有的 Hopper、Ghidra、IDA 或 Kuna；設定流程也可以在你核准後安裝 Hopper。靜態 JavaScript 分析不需要原生分析引擎。

## 快速開始

Linux 上的 Ghidra、JADX、韌體工具啟動和靜態 JavaScript/Electron 分析需要相容 procps 的系統 `ps`，用於檢查程序所有權。復原步驟見安裝指南的 Linux 程序所有權前提。

### 設定 AI 代理

安裝 Node.js 和 npm 後，執行：

```bash
npx rea-agents setup
```

選擇 AI 代理，檢查計劃中的變更並核准。設定流程會添加 REA 的 MCP 服務和對應的工作流程指引，並備份已有組態。完成後重新啟動 AI 代理。設定流程會直接記錄所選的執行環境和 REA 進入點腳本。如果是透過套件執行器取得，請保留其快取項目；請在目標專案之外的受信任目錄中執行套件取得。安裝與復原細節見下方設定指南。

設定流程支援 Claude Code、Codex、Cursor、Gemini CLI、Grok Build 和[其他 AI 代理](docs/getting-started/installation.md#supported-agents)。提供者組態、手動註冊 MCP、Claude Code/Codex 外掛和 Cursor Marketplace 外掛見[安裝與設定](docs/getting-started/installation.md)。

MCP 公告精簡輸入 Schema，以減少上下文開銷；精簡 Schema 省略的指引見工具說明。完整工具集和標準的伺服器驗證不變。見 MCP 合約指南的「Compact input schema profile」。

`tools/list` 預設省略輸出 Schema：沒有任何模型 API 會讀取它們，而且 REA 自己驗證每個結果。設定 `REA_MCP_OUTPUT_SCHEMA_PROFILE=compact` 可在 4,096 位元組預算內公告各輸出 Schema。兩種設定都保留標準的伺服器端驗證和完整的結構化結果。見 MCP 合約指南的「Output schemas」。

### 詢問 AI 代理

```text
弄清 Notes 應用的搜尋功能如何工作，展示證據，並為我的專案實現類似功能。
```

把 Notes 替換為目標應用，並描述你想瞭解的功能。

### 使用終端

檢查已解包的 JavaScript/Electron 應用目錄或 ASAR 檔案：

```bash
npx -y rea-agents@latest analyze-javascript-application /absolute/path/to/app --json
```

結果包含模組、匯入、Electron 邊界及相關證據。將路徑替換為你的目標路徑，例如 Windows 上的 `"D:/apps/example"`。

如果需要經常使用，可以安裝 `rea` 命令：

```bash
npm install --global rea-agents
rea --help
```

原生分析需要先設定分析提供者。原生命令、提供者選擇、快照和腳本用法見 [CLI 與 Evidence 指南](docs/getting-started/cli.md)。

### 更新 REA

REA 更新較快，新版本經常包含錯誤修復。請將安裝的版本保持最新。

通過 `npm install --global` 或 `bun add --global` 安裝的 CLI 使用：

```bash
rea update
```

`rea --update` 是 `rea update` 的別名，接受相同的全域輸出選項。更新命令合計最多保留 4 MiB 的 stdout/stderr；命令結束後會拒絕過大的中繼資料回應，詳細安裝記錄採用有界診斷。進度輸出遵守終端背壓並等待已提交的寫入完成。

Bun 全域更新需要 Bun 1.2.17 或更新版本。如果使用較舊的 Bun 版本，請先手動升級 Bun，再執行 `rea update`。

要更新 AI 代理註冊和 skill，請執行更新命令輸出的設定命令。

如果使用 `npx`，通過以下命令更新 AI 代理設定：

```bash
npx rea-agents@latest setup
```

檢查設定變更並重新啟動 AI 代理。單次 CLI 操作可使用 `npx rea-agents@latest`，後接所需命令。使用 Bun 時，用 `bunx rea-agents@latest` 代替 `npx rea-agents@latest`。

## REA 的工作原理

AI 代理通過 MCP 呼叫 REA，檢查目標並追蹤相關程式碼。REA 返回發現及對應證據。AI 代理據此提出後續問題、解釋行為，或編寫並測試實現。CLI 命令使用同樣的工作流程。

![REA 調查流程：AI 代理詢問本地目標的行為，REA 使用分析工具檢查和追蹤目標，AI 代理再利用返回的程式碼、引用和未知項進行解釋、實現與測試。](website/public/assets/figures/rea-investigation-flow.svg)

[打開完整尺寸的圖示](website/public/assets/figures/rea-investigation-flow.svg)。

<a id="current-status"></a>

## 可以分析什麼

REA 需要 Node.js 22.x（>=22.23.4）、24.x（>=24.22.1）或 26+ (>=26.12.1)，以及 npm。額外工具和主機支援取決於分析目標：

| 目標                  | REA 返回的內容                                                                 | 要求與指南                                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 原生二進位檔案        | 偽程式碼、組合語言、字串、符號、呼叫和引用                                     | Hopper、Ghidra、IDA 或 Kuna；[原生分析](docs/guides/native/native-investigation.md)                                                                   |
| 離線 ELF 佈局         | 節、段、原始符號/重定位資訊及靜態防護機制候選項                                | Linux x64 上由呼叫方提供的 pwntools；[二進位診斷](docs/guides/native/binary-diagnostics.md)                                                           |
| Go 二進位檔案         | 內嵌編譯器版本、模組、替換項和建置設定                                         | 內建靜態 ELF/PE/thin Mach-O 檢查；無需安裝 Go                                                                                                         |
| WASM 工件             | 驗證、節、精確的匯入/匯出 WAT 形式及解碼後的 WAT                               | 呼叫方提供的 WABT 1.0.42；`inspect_wasm_artifact`                                                                                                     |
| EVM 位元組碼          | 分派選擇器、位元組偏移、推斷的參數和狀態可變性                                 | Linux x64 上的本地原始位元組/十六進位輸入載體；[離線 EVM 指南](docs/guides/evm/evm-bytecode.md)                                                       |
| Rust 二進位檔案       | 內嵌的 cargo-auditable crate 名稱、版本、來源與相依關係                        | 內建靜態 ELF/PE/thin Mach-O/WebAssembly 模組檢查；[Rust 二進位檔案](docs/rust-binaries.md)                                                            |
| Erlang BEAM           | IFF 區塊、atom、匯出、匯入、lambda 與 Code 標頭                                | 內建靜態 BEAM 檢查；[Erlang BEAM](docs/erlang-beam.md)                                                                                                |
| PE 憑證               | Authenticode WIN_CERTIFICATE 項目與 PKCS#7 簽署者／X.509 身分欄位              | 內建靜態 PE 檢查；[PE 憑證](docs/pe-certificates.md)                                                                                                  |
| PE 匯入               | 匯入與延遲載入的 DLL 名稱、序數、IAT RVA 與 pefile 匯入雜湊                    | 內建靜態 PE 檢查；[PE 匯入](docs/pe-imports.md)                                                                                                       |
| ELF note              | PT_NOTE/SHT_NOTE 擁有者、類型與支援的 note 中繼資料                            | 內建靜態 ELF 檢查；[ELF note](docs/elf-notes.md)                                                                                                      |
| Apple IPS 崩潰報告    | .ips 中繼資料、執行緒、映像、暫存器與已記載的崩潰類別                          | 內建靜態 JSON 檢查；[Apple IPS](docs/apple-ips.md)                                                                                                    |
| Linux 核心模組        | .modinfo 鍵值、__versions CRC、this_module 是否存在與簽章尾段                  | 內建靜態 ELF 檢查；[核心模組](docs/kernel-modules.md)                                                                                                 |
| 已記錄的 Linux 崩潰   | 原始 note 記錄、每個已記錄執行緒的暫存器/訊號及可選的對映候選項                | Linux x64 上由呼叫方提供的 pwntools；可選的 GDB/pwndbg；[已記錄崩潰](docs/guides/native/recorded-crashes.md)                                          |
| 桌面安裝目錄          | 執行階段候選、支持檔案、元件標記與後續操作                                     | 有界的目錄與檔頭檢查；[桌面應用](docs/desktop-applications.md)                                                                                        |
| JavaScript / Electron | 模組、匯入、source map、路由、IPC、原生附加元件和 `rea audit-release-exposure` | Node.js 和 npm；Linux 需相容 procps 的 `ps`；[應用分析](docs/guides/javascript/javascript-application-workflows.md)                                   |
| 網站                  | 頁面結構、腳本、網路觀察結果和按請求獲取的螢幕擷取畫面                         | Chrome 系瀏覽器；[瀏覽器分析](docs/guides/web/browser-observation.md)                                                                                 |
| 已保存的網路擷取      | 請求、回應、可訪問的酬載和來源位置                                             | HAR / Fiddler Everywhere SAZ；原生 mitmproxy 擷取需要 Linux 上的 mitmdump；[擷取指南](docs/guides/web/web-network-captures.md)                        |
| 封包擷取              | 端點、DNS、TLS SNI、通訊協定分佈和 HTTP 請求                                   | 呼叫端提供的 tshark 和 capinfos；[pcap 指南](docs/guides/data/pcap-analysis.md)                                                                       |
| .NET 程式集           | 中繼資料、CIL 指令、聲明的原生依賴和建置對比                                   | 靜態檢查；[托管程式碼指南](docs/guides/managed/managed-code-analysis.md)                                                                              |
| PyInstaller 執行檔    | CArchive 成員、Python 版本、進入點腳本與擷取出的位元組碼                       | 無（僅靜態）；[Python 打包應用](docs/python-packaged-applications.md)                                                                                 |
| Android APK           | 清單聲明、類別、反編譯的方法和引用                                             | Linux/macOS/Windows x64 上的無界面 JADX 和完整 JDK；[Android 指南](docs/guides/android/android-analysis.md)                                           |
| Android 裝置          | 裝置、套件、程序、日誌、傾印、螢幕擷取以及 APK/檔案傳輸                        | 呼叫端提供的 adb（模擬器或實體裝置）；[ADB 指南](docs/guides/android/adb-device-analysis.md)                                                          |
| JEB 專案              | 引擎支援的專案單元、成品摘要和型別/方法的虛擬碼                                | 由呼叫端啟動、提供 MCP 的 JEB 用戶端，透過 REA_JEB_MCP_URL 選擇；[JEB 指南](docs/providers/jeb-analysis.md)                                           |
| Android 資源          | 解碼後的清單、字串表、語系和版本資訊                                           | 呼叫端提供的 Apktool 啟動器；[資源指南](docs/guides/android/apktool-resource-analysis.md)                                                             |
| Flutter 應用          | Dart 快照雜湊、依 ABI 的程式庫雜湊及引擎建置來源                               | 無（靜態 APK 解析）；[Flutter 指南](docs/guides/android/flutter-analysis.md)                                                                          |
| 韌體                  | 區域、提取結果和轉交原生分析的內容                                             | 內建 UEFI/NVAR；Linux 上的外部 Binwalk / Unblob；[韌體指南](docs/guides/firmware/firmware-analysis.md)                                                |
| 封包記錄              | 指定欄位、重複值、篩選條件與解碼規則                                           | Linux: TShark 4.x + prlimit; [封包分析指南](docs/guides/data/packet-captures.md)                                                                      |
| 錄製的邏輯訊號        | 解碼註解、樣本範圍與診斷資訊                                                   | Linux: sigrok-cli 0.7.2 + prlimit; [訊號記錄指南](docs/guides/signals/signal-recordings.md)                                                           |
| 軟體包與資源          | 檔案清單、摘要、plist、Apple bundle 結構和提取的資源                           | [製品與 JavaScript 指南](docs/guides/javascript/javascript-artifact-reconstruction.md)、[Apple 應用](docs/guides/apple/apple-application-analysis.md) |
| 處理程序行為          | 終端輸出、互動、退出和檔案系統觀察結果，以及執行對比                           | 支援原生 PTY 的 Linux/macOS；[處理程序擷取](docs/guides/runtime/process-capture.md)                                                                   |
| SQLite 資料庫         | 資料表、欄位、索引、檢視、觸發器和選定普通資料表的列                           | 本機資料庫/WAL 快照；Node.js 24.x >=24.15 或 26+，具備原生 SQLite 限制 API                                                                            |
| GPU 程式碼物件        | CUDA/HIP 目標、選定核心參數和資源、保留的 PTX 文字                             | 內建靜態 ELF/PE/fatbin/CUBIN/PTX 檢查；[GPU 程式碼物件](docs/gpu-code-objects.md)                                                                     |
| 模型檔案              | GGUF / safetensors 中繼資料、張量宣告和衍生總量                                | 內建標頭檢查；可選完整檔案雜湊；[模型檔案](docs/model-artifacts.md)                                                                                   |
| IL2CPP 中繼資料       | Unity global-metadata.dat 組件映像、型別與方法名稱、索引範圍                   | 靜態解碼版本 24、27、29、31 和 39；無需 Unity                                                                                                         |
| Godot PCK             | 封存清單與擷取、原始標頭和目錄資訊、選定內容身分                               | 靜態格式 2、3 和 4；無需 Godot                                                                                                                        |
| APK 簽章              | v1/v2/v3/v3.1 簽署者、憑證指紋、金鑰輪換和摘要自洽性                           | 無（僅靜態）；`inspect_apk_signature`                                                                                                                 |
| Windows 捷徑          | Shell Link 目標、引數、工作目錄、ExtraData 與 Tracker droid 資訊               | 內建靜態 LNK 檢查；[Windows 捷徑](docs/guides/native/windows-shortcut.md)                                                                             |
| DWARF 編譯單元        | 編譯單元名稱、目錄、producer、語言與 dwo_name                                  | 內建靜態 ELF、Mach-O 與 PE 檢查；[DWARF 編譯單元](docs/guides/native/dwarf-units.md)                                                                  |
| ELF 相依性            | DT_NEEDED、SONAME、RPATH/RUNPATH、GNU 版本與未定義匯入                         | 內建靜態 ELF 檢查；[ELF 相依性](docs/elf-dependencies.md)                                                                                             |
| 二進位強化            | ELF、PE 與 Mach-O 的 PIE、NX、RELRO、CFG 及相關標頭旗標                        | 內建靜態標頭檢查；[二進位強化](docs/binary-hardening.md)                                                                                              |
| NuGet 套件            | 套件身分、相依群組、授權、儲存庫與 ZIP 內容                                    | 內建靜態 .nupkg 檢查；[NuGet 套件](docs/guides/managed/nuget-nupkg.md)                                                                                |
| Deno compile 執行檔   | 虛擬檔案、進入點、記錄的選項與 npm 快照長度                                    | 無（僅靜態）；[Deno compile 執行檔](docs/deno-standalone.md)                                                                                          |

靜態 JavaScript 和 .NET 檢查讀取提供的檔案，不執行應用。執行階段擷取會以你的使用者權限執行目標或與之互動；各執行階段指南說明瞭具體影響。

<a id="choosing-a-deep-analysis-provider"></a>

大型二進位檔可透過 `REA_GHIDRA_STARTUP_TIMEOUT_MS` 或 `REA_HOPPER_STARTUP_TIMEOUT_MS` 延長提供者啟動期限。

不同提供者支援的原生格式和主機系統有所不同。請參閱 [Hopper 與 Ghidra 設定](docs/getting-started/installation.md#hopper)、[IDA 指南](docs/providers/ida-provider.md)、[Kuna](docs/kuna-provider.md)和[實驗性 Windows Ghidra 支援](docs/providers/windows-ghidra-p0.md)。Ghidra 也支援 [16 位 DOS 分析](docs/providers/ghidra-dos.md)。提供者選擇見 [CLI 指南](docs/getting-started/cli.md#choose-a-provider)。對於最新 npm 版本發佈後新增的功能，請查看[發佈可用性](docs/getting-started/installation.md#released-package-and-main)。

## 案例

<a href="https://rea.tools/showcase/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/rea-showcases-dark.svg" />
    <img alt="DX-Ball 聲音平移、Notion 剪貼簿橋接與 TH04 彈幕環案例的插圖" src="docs/assets/rea-showcases.svg" />
  </picture>
</a>

### DX-Ball：重建聲像計算

沿聲音呼叫追蹤到根據位置計算聲像的輔助函數，檢查指令，將不完整的偽程式碼轉為 C。重建結果通過了 3,205 個原始 x86 測試用例，並復現了編譯後函數的全部 63 個位元組。

[閱讀案例](https://rea.tools/showcase/dx-ball/) ·
[重建專案儲存庫](https://github.com/N0zoM1z0/dx-ball)

### Notion：追蹤 Electron 剪貼簿橋

找到渲染處理程序的剪貼簿 API，沿 preload 和 IPC 追蹤到主處理程序，並檢查富格式剪貼簿資料。

[閱讀案例](https://rea.tools/showcase/notion/)

### TH04：恢復 DOS 環形子彈的計算

檢查原始 PC-98 遊戲的 16 位指令，恢復固定角度和瞄準角度的計算，並將重建的 C++ 與當年的編譯器輸出進行對比。

[閱讀案例](https://rea.tools/showcase/th04/) ·
[重建專案儲存庫](https://github.com/N0zoM1z0/th04)

### 用 REA 建置 RL 環境

錄製網頁應用的工作階段，把它的 API 變成工具，並匯出 AI 代理可以使用的環境。用 AgentEnv 執行它，再加入任務和獎勵檢查，用於 RL 訓練或評估。

[閱讀指南](https://rea.tools/guides/rl-environments/) ·
[觀看影片](https://x.com/reatools/status/2112574822584918075?s=20)

如果你用 REA 分析了有趣的目標，我們很想瞭解。歡迎通過 [issue](https://github.com/morluto/rea/issues) 或 [pull request](https://github.com/morluto/rea/pulls) 分享案例，說明目標、你的問題、REA 如何提供幫助，以及你的發現。

## 建置 RL 環境

給 AI 代理一個本機環境，讓它練習找到 issue、建立資料夾等任務，而不需要執行原始應用。可用於強化學習（RL），或測試代理完成任務的能力。

REA 把錄製的 API 請求與回應變成代理可以呼叫的工具。環境使用錄製的資料，只有在錄製證實了變更的效果時才支援該變更。

在 AI 代理中設定好 REA 後，把下面的範例 URL 和資料夾任務換成你自己的：

```text
Use REA to build an RL environment from my test web app at
http://127.0.0.1:3000.
Cover listing, creating, renaming, and deleting folders. You may create and
remove test folders. Leave existing data unchanged.
Save it in a folder named my-env. Check which operations work and tell me
how to run it.
```

<details>
<summary>改用命令列</summary>

如果你已經有一個包含該應用錄製的瀏覽器請求與回應的檔案，可以使用這些命令。執行結果還需要 AgentEnv 和 Docker。

```sh
rea environment-build ./session.har ./my-env --name my-env --json
agent-env run ./my-env
```

</details>

REA 會匯出可執行的環境，並附帶一個基本測試，用來檢查它能啟動並回應。把它和你的 RL 框架搭配使用，定義任務目標、加入獎勵檢查並執行訓練。

[建置環境](https://rea.tools/guides/rl-environments/) ·
[環境參考](docs/agent-environments.md) ·
[在 X 上觀看示範](https://x.com/reatools/status/2112574822584918075?s=20)

### 桌面應用環境

REA 也可以建置 Linux 桌面應用的環境，代理透過螢幕截圖、滑鼠和鍵盤使用它。只要一句話的請求，例如「幫我建置一個 Gnote 環境，讓代理把橄欖油加進購物清單筆記」，你的 AI 代理就會在本機建置電腦上安裝該應用、撰寫任務、匯出環境，並在全新的電腦中檢查任務。負責建置的機器需要 amd64 或 arm64 的 Linux、Docker，以及指南所釘選版本的 agentenv 框架。

[設定桌面應用環境](docs/desktop-build-computer.md)

## 常見問題

<details>
<summary><strong>哪些 AI 代理可以使用 REA？</strong></summary>

任何支援本地 MCP 服務的 AI 代理都可以使用。設定流程會設定[受支援的 AI 代理](docs/getting-started/installation.md#supported-agents)；其他客戶端可通過[手動註冊 MCP](docs/getting-started/installation.md#mcp-registry) 使用。

</details>

<details>
<summary><strong>需要原生分析引擎嗎？</strong></summary>

深入的原生分析依目標和操作使用 Hopper、Ghidra、IDA 或 Kuna。靜態 JavaScript 和 .NET 檢查不需要原生分析引擎。設定流程可以在你核准後安裝 Hopper；Ghidra、IDA 和 Kuna 則使用已有安裝。選項與支援的目標見[提供者設定](docs/getting-started/installation.md#hopper)。

</details>

<details>
<summary><strong>需要先啟動 Hopper 嗎？</strong></summary>

REA 會在操作需要時啟動 Hopper。在 macOS 上，首次執行時可能會出現對話框，讓你選擇演示模式或啟用授權。見 [Hopper 啟動與故障排查](docs/getting-started/installation.md#launcher-paths-and-troubleshooting)。

</details>

<details>
<summary><strong>從 skills.sh 安裝 skill 有什麼作用？</strong></summary>

skill 為 AI 代理提供調查指引。使用 `npx rea-agents setup` 註冊 REA 的 MCP 服務並安裝對應的指引，然後重新啟動 AI 代理。見[僅安裝 skill](docs/getting-started/installation.md#skill-only-installation)。

</details>

<details>
<summary><strong>REA 返回什麼程式碼？</strong></summary>

原生分析返回偽程式碼和組合語言。JavaScript/Electron 分析恢復模組及其關係。AI 代理利用這些發現編寫並測試實現；[案例](#案例)提供了完整示例。

</details>

<details>
<summary><strong>REA 會上傳我的應用嗎？</strong></summary>

REA 在本機分析目標。AI 代理會接收工具結果，其模型提供商有自己的資料政策。

</details>

<details>
<summary><strong>遇到錯誤時該怎麼辦？</strong></summary>

先更新；最近的版本可能已經修復了問題。

通過 npm 安裝的 CLI 使用：

```bash
rea update
```

通過 `npx` 設定 AI 代理時使用：

```bash
npx rea-agents@latest setup
```

如果正在使用 AI 代理，請完成[設定更新](#更新-rea)並重新啟動 AI 代理。重試同一任務。如果問題仍然存在，請[提交 issue](https://github.com/SanHsien/rea/issues)，附上 REA 版本、目標類型、復現步驟和錯誤輸出。

</details>

## 文件

可以先閱讀網站上的[實操指南](https://rea.tools/guides/)。具體選項、前提條件和結果契約見：

- [安裝與設定](docs/getting-started/installation.md)：AI 代理註冊、提供者組態、更新和卸載。
- [就緒檢查與故障排查](docs/getting-started/installation.md#check-readiness-for-your-task)：診斷特定 AI 代理或分析引擎。
- [CLI 與 Evidence](docs/getting-started/cli.md)：命令、提供者選擇、快照、匯入/匯出和退出狀態。
- [MCP 契約](docs/reference/mcp-contracts.md)和[AI 代理提示詞](docs/getting-started/mcp-prompts.md)：工具結果、會話和引導式調查。
- [工具目錄](docs/reference/mcp-contracts.md#generated-catalog)：建置時生成的工具、提供者和 CLI 命令清單。
- [路線圖](docs/development/roadmap.md)：計劃中的工作和能力跟蹤。

請按照 [SECURITY.md](SECURITY.md) 報告漏洞。

## 免責聲明

負責任使用的相關指引請見 [DISCLAIMER.md](DISCLAIMER.md)。

REA 用於合法的研究、教育、互通性、軟體保存，以及分析你擁有或獲准檢查的軟體。

本專案對非法或未經授權使用的立場涵蓋所有 REA 版本、分發管道和執行平台；
每份副本仍適用其隨附的授權。

## 參與貢獻

歡迎幫助改進 REA！你可以[提交 issue](https://github.com/SanHsien/rea/issues) 報告錯誤或建議功能，也可以[提交 pull request](https://github.com/SanHsien/rea/pulls) 改進程式碼或文件。

開發設定和檢查見 [CONTRIBUTING.md](CONTRIBUTING.md)，驗證流程見[測試指南](docs/development/testing.md)，專案結構見[架構圖](docs/architecture/architecture.mermaid)。

## 授權條款

[MIT](LICENSE)

REA 自行編寫的程式碼採用 MIT 授權；第三方內容保留各自的授權和著作權聲明。
依賴清單、授權原文及外部工具條款見[第三方聲明](THIRD_PARTY_NOTICES.md)。

**使用者須自行合法取得商用工具及所需使用權**，包括 IDA Pro / Hex-Rays 反編譯器、
Hopper 和 JEB，並遵守各自授權。REA 不提供工具授權、金鑰或啟用權利；試用版和
展示版也須遵守廠商對使用者、功能、自動化及輸出分享的限制。不得使用破解副本、
竊取或違規共用金鑰，也不得繞過授權限制。本指引不變更 MIT 或第三方授權。

---

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/SanHsien) [![台灣贊助（綠界 ECPay）](https://img.shields.io/badge/%E5%8F%B0%E7%81%A3%E8%B4%8A%E5%8A%A9-%E7%B6%A0%E7%95%8C%20ECPay-2EA44F?style=for-the-badge)](https://p.ecpay.com.tw/C93537C)
