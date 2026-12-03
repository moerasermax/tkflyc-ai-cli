# 變更紀錄（Changelog）

本檔記錄所有對使用者/協作者可見的改動。格式參考
[Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)，版本號遵循
[語意化版本](https://semver.org/lang/zh-TW/)。每筆結尾以括號標註作者。

維護規則見 [CONTRIBUTING.md](./CONTRIBUTING.md)：**每次改動都要在此補一行。**

## [Unreleased]

### 新增

- Windows：windowless 輔助 exe 被防毒刪除或封鎖時，ai-cli 把事實記到 `<AI_CLI_STATE_DIR>/windowless-helper-deleted.json`（次數、最近時間、路徑、防毒名稱），並在 `run`（每個 MCP server 行程最多一次）與 `doctor`（每次）的回應附 `windowlessNotice`，請呼叫端**去問使用者**要不要固定改用 PowerShell host；`set_config` 新增 `windowless_host`（`powershell`＝完全不編 exe、防毒不再跳警告、每個 job 啟動約多 2～3 秒；`compiled`＝照舊用 exe、不再詢問），`unset` 可清 `windowlessHost`，設定後立即生效。`doctor` 的 `windowlessHelper` 多回報 `modeSource`（env／config／fallback／default）與 `deletions`。**為什麼**：#25 的備援（exe 用不了就本次改走 PowerShell）只記在記憶體，每個新 session、每次 /mcp 重連都重新編譯 exe，McAfee 每次都再刪、再跳警告；使用者決定（2026-12-02）由呼叫端問使用者，而不是由 ai-cli 默默永久切換。本次照舊自動備援，job 不因此失敗。優先序是 `AI_CLI_WINDOWLESS_HOST`（現在也接受 `compiled`）→ 設定檔 → 本行程 fallback → 內建 compiled；環境變數是逃生口，不論哪個值都不被 fallback 蓋過（env `compiled` 時每次都試 exe，用不了時該次照常改走 PowerShell）；設定檔或預設的 `compiled`，本行程若已確認 exe 用不了仍沿用 PowerShell，不會每個 job 都重編一次再被刪。通知照實說明：多數情況該次 job 自動改走 PowerShell；exe 若在啟動過程中才被殺並移除，該次 job 失敗、需要重送（紀錄的 `kind` 為 `removed-during-launch`）。設定每次呼叫都重讀，job-runner 等子行程也讀得到。紀錄讀不到或壞掉當作沒有紀錄，寫入失敗不影響 run；防毒名稱以不撐住行程的非同步查詢補上（unref 的子行程與自己的 unref 計時器，逾時只結束自己啟動的那個 child），doctor 查到時也會補；查詢一律用 System32 的 `powershell.exe` 完整路徑，不再用裸名稱（裸名稱會先找工作目錄與 PATH）。獨立稽核（openai gpt-6.2-sol）指出的四點（裸名稱、env compiled 被 fallback 蓋過、通知措辭不準、unref 仍被 execFile 的計時器撐住）已修正。測試 `verify-windowless-preference.mjs`（優先序、紀錄與壞檔、通知三條件與 run 只附一次、設定 powershell 時不編 exe 的子行程實測、set_config 寫入與 unset）。（Claude Opus 5.5 worker）

- Claude Code 與 Codex 每次連上 MCP 時會收到各自的標配安裝狀態。**為什麼**：更新通知只在外掛目錄有變更時產生，略過一次後可能漏裝數個 session。開場會檢查 Claude Code 三個外掛的版本與 Codex 三個 project-flow hook 的信任狀態，等使用者同意才安裝或更新；同場的 updater 通知保留其餘更新事項。首輪獨立稽核（anthropic-claude-opus-5-5）後，以 Codex 0.172 的 8 筆真實紀錄驗證信任雜湊，並修正更新通知去重後的件數、Claude 外掛安裝範圍及新機器判定。第二輪稽核（anthropic-claude-opus-5-5）修正 Windows 的 hook 核准索引比對，分開顯示尚未信任、可能需要重新信任與已停用。Claude 安裝範圍涵蓋真實專案路徑及其子目錄，無專案路徑的安裝紀錄也納入判定。顯示路徑時保留 ZWNJ 和 ZWJ，移除控制、分行與雙向格式字元。兩端獨立處理檢查例外，握手格式化失敗時省略提示，超過 2,000 字元時只顯示項目與查看方式。範圍測試使用明確的暫存工作目錄。（@moerasermax）

- 新增 ai-cli_project-flow，讓 Claude Code 與 Codex 共用專案流程及各自的進度、測試和入庫設定。依 Claude Opus 5.5 稽核修正補上 Planner 設定探測及離線快取復原，讓兩端辨識同一專案並優先讀取目前 worktree 的設定。Stop 對同一批改動只補問一次，純文件改動只要求進度更新。Codex 改用跨 shell 的 hook 命令，並以隔離安裝與實際歸檔腳本子行程驗證接線。第二輪稽核補強過期快取鎖的並行回收，避免不同專案的快取互相覆蓋。Stop 將已提交的子模組指標列為非文件變更，逐檔指紋無法配對時改用整體指紋。縮小佔位值的判定範圍以接受正常設定，並在 Planner 無法連線且無快取時提示身分待確認。Git 與 Python 的單次等待上限調為 5 秒並共用每次 hook 的 12 秒期限，避免 Windows 冷啟動時過早略過檢查。開場若因 Git 逾時無法建立基準，會提示本 session 的 Stop 證據檢查未啟用。（Codex）

- direct-api 新增兩種原生協定，由 providers.json 的 `api_format` 選擇：`anthropic_messages`（`POST {base}/v1/messages`，`x-api-key`＋`anthropic-version: 2023-06-01`）與 `openai_responses`（`POST {base}/responses`）；預設仍是 `chat_completions`。**為什麼**：原本只打 OpenAI-compatible `/chat/completions`，接不了 Anthropic 原生 API，而部分 codex 系列模型只開放 Responses API。兩者都沿用既有的 agent loop、工具、session、重試與金鑰遮蔽，只在 `src/agents/direct-api-protocols.ts` 做請求轉換與串流解析，不另複製一份 loop、不動 `src/core/`。`anthropic`／`openai` 兩個 key 新增內建端點，**只在省略 `base_url` 時**才預設對應協定——改動前這兩個名字沒有內建端點，能載入的既有設定一定自己寫了 `base_url` 且只能走 chat completions，所以條件限縮成這樣才能讓既有設定行為完全不變；OpenCode auth.json 自動遷移也不因新預設端點多搬這兩家的金鑰。未知 `api_format` 整份 fail-closed，不退回 chat completions（退回會把拼字錯誤變成遠端 404／401）。用量依協定把串流內的累計值收斂成每請求一筆，再跨工具迴圈相加，不重複計算；Anthropic 的 input 依 OpenAI 語意計入快取讀寫。Anthropic 的 thinking（含 signature）與 Responses 的 output items（含 reasoning item）以 session 訊息的 `native` 欄位原樣重播。**實測**：2026-11-18 以真實金鑰對 `anthropic-claude-haiku-5-5` 與 `openai-gpt-6-luna` 各跑純文字與「讀檔工具＋續跑」兩種請求，皆通過；其餘邊界情況（串流中斷、incomplete、錯誤遮蔽）仍只由 `tests/verify-native-api-formats.mjs` 的模擬串流涵蓋。（Claude）

- direct-api 的 `google` provider key 內建 Gemini API 的 OpenAI-compatible 端點（`https://generativelanguage.googleapis.com/v1beta/openai`，走 `chat_completions`），providers.json 只要寫 `api_key`，以 `google-<model>` 派工。同時把 `gemini`、`gpt`、`grok`、`claude`、`codex`、`agy`、`antigravity` 列為**保留的 provider key**：設了只略過那一項（同檔其他 provider 照常可派），`models` 的 `directApiProviders.note` 點名並給改名方式；比對區分大小寫，與前綴路由一致。**為什麼**：direct-api 在路由表排第一、只看 `<key>-` 前綴，若把 Gemini API 金鑰照直覺設成 `providers.gemini`，所有 `gemini-4-neon-high` 之類的 agy 模型都會被 direct-api 接走、拿 `4-neon-high` 去打 API——不報錯地換了後端與計費路線；原本沒有任何檢查。本機現有的 provider key（openrouter、dashscope、nv、localcoder、anthropic、openai）都不在保留名單內。最初版本是整份設定丟錯，獨立稽核（Codex gpt-6.2-sol high）指出那會連帶讓同檔的 `nv-*`／`or-*` 派不出去、升級前能用的設定一夕全壞，改成只略過該項。測試 `verify-direct-api.mjs`（google 內建端點、設了 google 後 `gemini-*` 仍歸 agy、保留 key 只略過並點名、同檔 `nv-*` 照常可派），突變 +3，皆由指定斷言抓到（未 commit 前以工作樹手動套用驗證）。`models` 的派工建議新增一列：要 Gemini 視角但不吃 agy 額度、或要 agy 清單沒有的 Gemini 4 Carbon 時，走 `google-gemini-3.8-flash`／`-4-neon`／`-4-carbon`，並註明它按量計費、預付額度用完回 402。2026-11-20 以真實金鑰實測：3.8 Flash 與 4 Neon 讀檔工具＋第二輪作答正確，4 Carbon 純文字正確。（Claude Opus 5.5）

### 修正

- PR #27 稽核留下的四條低嚴重度問題，以及 macOS CI 的 `verify-agy-pipe-mode` 失敗。**為什麼**：①agy 額度查詢改在 `<AI_CLI_STATE_DIR>/agy-usage` 執行後，相對的指令路徑（`./bin/agy`）與 PATH 裡的相對項目（`./bin`、POSIX 的空項目）會改從那個資料夾解析，可能找不到或跑到另一支 agy；現在 spawn 前依 server 當下的 cwd 把它們釘成絕對路徑，查找順序不變（`pinAgyCommandToServerCwd`）。②相對的 `AI_CLI_STATE_DIR`／`AI_CLI_CONFIG_DIR` 原樣交給 runner（cwd 是安裝根目錄）與 worker（cwd 是 workFolder），`set_config windowless_host` 寫的偏好與 runner 寫的刪除紀錄會和 MCP／doctor 讀的位置分家；`buildWorkerEnv` 現在先以本行程 cwd 把兩者解析成絕對路徑。③刪除紀錄的「讀出→加一→寫回」原本沒有互斥，MCP server 與 runner 同時記錄會少記一次，doctor 補防毒名稱也可能把別人剛寫的次數蓋回舊值；現在整段在 `wx` 鎖檔內做，鎖超過 5 秒視為殘留回收，最多等 0.5 秒拿不到鎖就照樣寫（紀錄不能讓 run 卡住或失敗），補防毒名稱改在鎖內重讀、只改該欄位。④測試補上：6 個行程同時各記 5 次不少記、殘留鎖回收、鎖拿不到仍寫入且不搶走別人的鎖、相對目錄轉絕對、同一行程第二次 run（exe 仍被擋）不重複記錄、相對 PATH 與指令路徑的釘選。macOS：`tmpdir()` 是 `/var/folders/…`（指向 `/private/var/…` 的 symlink），`chdir` 後 `process.cwd()` 回的是解析後的真實路徑，產品行為正確，錯在斷言拿未解析的路徑比對；改成比對 `realpathSync(TEMP)`。這條自 67218a0 起在 macOS 兩個 Node 版本都紅。**獨立稽核**（openai gpt-6.2-sol，direct-api）報 8 條，全部修正：鎖檔寫入持有者專屬 token，釋放時只刪自己的鎖；回收過期鎖先原子改名再核對內容，搬錯就放回；回收失敗也照常間隔重試，不忙等；POSIX 不做字面正規化（`bin/../agy` 經過 symlink 要交給核心解析），反斜線不當分隔符；Windows 的 `\foo`、`D:foo` 雖被 `isAbsolute` 視為絕對，仍隨磁碟變，一律解析成含磁碟的完整路徑；Windows 小寫的 `ai_cli_state_dir` 也會轉；測試補驗 provider 交給 spawn 的 env 與「確實等過、有上限」。突變 +5，並更新 1 筆因 `buildWorkerEnv` 改寫而失效的既有突變。（Claude Opus 5.5）
- `tests/verify-ai-cli_kernel.mjs` 的「原生的 core、agents、models、plugins 不依賴 ai-cli_kernel」改為比對 import／export-from／動態 `import()`／`require` 的模組路徑，不再對全文做字串比對。**為什麼**：33f9142 起 `src/core/updater.ts` 以資料形式列出標配外掛名稱 `'ai-cli_kernel_panel'`，字串比對把它誤判為依賴，POSIX CI 從那次起就在這條紅；部署（push master）沒跑 CI，所以一直沒被發現。這條檢查的本意是依賴方向，不是名稱出現與否。測試內新增字串樣本斷言：`import … from`、`export * from`、`await import()`、`require()`、副作用 `import` 與多行 import 指向 ai-cli_kernel 會被抓，`const name = 'ai-cli_kernel_panel'` 不會。未改 `updater.ts`。（Claude Sonnet 5.5）

- agy 額度查詢改在 ai-cli 自己的資料夾（`<AI_CLI_STATE_DIR>/agy-usage`，預設 `~/.local/state/ai-cli/agy-usage`）執行，並在 agy 跳出信任提示時立刻失敗。**為什麼**：原本以呼叫端目前所在的專案資料夾當 cwd，該資料夾不在 agy（1.5.22）的信任清單時，agy 會先問「Do you trust the contents of this project?」，永遠等不到 `? for shortcuts`，20 秒後逾時、額度變 unknown；Codex 額度查詢用的是 home 目錄，沒有這個問題。統一在固定資料夾執行後，使用者只需信任一個資料夾，信任權限不再散落在各專案。偵測到提示時結束自己啟動的 pty 並回報「agy 尚未信任 <路徑>，請在該資料夾執行一次 agy 並選擇信任」；**不自動回答提示、不寫 agy 的設定或信任清單**，信任與否是使用者的決定。測試 `verify-usage-parse.mjs`（假 pty：cwd 固定、提示時不寫入且以含路徑的錯誤結束）。（Claude Sonnet 5.5）
- direct-api 的工具迴圈原樣送回 tool call 上的 `extra_content`，Gemini API 才能用工具。**為什麼**：2026-11-20 以真實金鑰派 `google-gemini-4-neon` 讀一個檔，第一輪成功呼叫 `read_file`，第二輪就失敗。直接打 API 重現：Gemini 把 `thought_signature` 放在 tool call 的 `extra_content.google`，下一輪的 assistant 訊息少了它就回 400「Function call is missing a thought_signature in functionCall parts」，原樣送回則 200 並答對。原本串流累積與 `normalizeToolCalls` 只留 id／type／function，把它丟了。現在三處（串流累積、正規化、session 保存）都保留 `extra_content`；只有供應商給了才會有，其他供應商的請求內容不變，原生協定（Anthropic／Responses）各自挑欄位重組、不受影響。測試 `verify-direct-api.mjs` 以 Gemini 的實際串流形狀（整筆 tool call 一個 chunk、沒有 `index`、finish_reason 是 `stop`）模擬，少送就回 400。稽核補強：沒有 `index` 時改依 id 歸併（同一個 call 分多個 chunk 不再被拆成兩筆、參數被切斷），沒有 id 也沒有 index 時依是否帶函式名稱判斷是新的一筆還是續段；`extra_content` 改兩層合併（後到的 `google` 不再整個蓋掉先前欄位）。突變 +4。（Claude Opus 5.5）
- direct-api 失敗的 job 在 `agentOutput.error` 帶出錯誤原文。**為什麼**：2026-11-20 接 Gemini API 時三個 job 都 exit 1，結果卻只有 `message: ""`——錯誤其實寫進了 stderr（`[direct-api] HTTP 402: ... prepayment credits are depleted`），但 stdout 有 session_id、parseOutput 回了非 null，上層就不附 stderr，呼叫端分不出是帳號沒額度還是程式壞了，只能自己去打 API 才查到。只收 direct-api 自己寫的 `[direct-api] ...` 與 `Direct API error: ...` 兩種行（HTTP 錯誤寫出前已遮蔽金鑰），其他 stderr 不收；成功與取消（143）的 job 不附。稽核補強（Codex gpt-6.2-sol high 指出、實測確認）：金鑰含非法字元時 Node 的 Headers 驗證錯誤會印出整個 `Bearer <金鑰>`，這段原本會經 `Direct API error:` 進到 `error`——現在 fetch 例外往外丟前先遮蔽，`error` 再遮一次 providers.json 的所有金鑰與任何 `Bearer <token>`；HTTP 錯誤內文收成一行（Gemini 的 402 是排版過的多行 JSON，原本只收得到第一行）。改在 `src/agents/direct-api.ts` 的 parseOutput（本來就收得到 stderr 與 exitCode，只是沒用），不動 `src/core/`。測試 `verify-direct-api.mjs`（含工作層級的 402 實際 job 結果），突變 +3。（Claude Opus 5.5）
- agy 的 `agy-ultra`／`antigravity-ultra`、後備清單與第二意見建議改用 `gemini-4-neon-xhigh`，並修正 Argon 獨立額度的百分比方向。2026-11-20 實測 agy 1.5.13 已拒絕舊的 `gemini-3.1-pro-high`（exit 1），Neon XHigh 簡單任務 exit 0、推理用量 1,098 tokens，稽核級長任務尚待驗證。Argon 當天進度條顯示 98.99% 且預設模型任務成功，同面板其他額度標有 `Limit Remaining`；2026-10-22 顯示 0.00% 時派工回 `RESOURCE_EXHAUSTED`（429）。因此 `Limit` 標籤搭配進度條時按剩餘量解析，98.99% 對應已用 1.01%（這是依觀測推定，註解已寫明）。稽核補強（Grok 4.7）：區段標題後的方案說明在窄終端會折成多行，原本只容許一行就認不出標題、Argon 額度會掛到上一個群組，改成往下掃到第一個額度標籤；補上無群組案例第一列的斷言；`README.zh-TW.md` 仍寫「agy 不吃 `--model`、重指 agy-ultra 只改回報」，與現況（v1.1.9 起正規化成 id 傳 `--model`）相反，一併更正。2026-11-20 以新程式碼對真實 agy 面板實查，Argon 解析為剩餘 99.83%。（Codex／Claude Opus 5.5）
- 突變 harness 認得 `node:assert` 丟出的 `AssertionError` 行。**為什麼**：2026-11-20 正式跑 `--script verify-direct-api.mjs`，12 筆全部判成「KILLED(其他斷言)」且實際欄空白——那支腳本直接用 `assert`，失敗時只在 stderr 丟 `AssertionError [ERR_ASSERTION]: <訊息>`，從不印 `FAIL `，而 harness 只擷取含 `FAIL ` 的行，所以從加進來那天起就無法確認是不是指定的斷言抓到（原有的 2 筆 matchesModel 也一樣）。`tools/mutation-test.mjs` 收進的輸出本來就含 stderr，改成把 `AssertionError` 開頭的行也算失敗行（訊息就在同一行）。（Claude Opus 5.5）
- direct-api（chat_completions）的工具迴圈用量與成本改為「每個請求取最後一筆有效回報、再跨請求相加」，`usage` 與 `tokens` 一致。**為什麼**：原本 `usage` 每個 chunk 直接覆蓋，工具迴圈只剩最後一個請求（少算）；`tokens` 與 `cost` 逐 chunk 加總，而 Gemini 每個 chunk 都送累計值（多算）。2026-11-20 實例：`google-gemini-3.8-flash` 讀一個檔再回答（兩個請求），`usage.input_tokens` 1,733 只有第二輪，`tokens.input` 5,120 是累計值重複相加；程式註解「一次 run 只發一個請求」不成立。修正後同類 job 實測 1,768，對照同設定單輪 810，兩輪都計入。`usage` 與 `tokens` 共用同一套驗證：非法或負數計數不入帳，`null` 選填計數視為未提供；壞 chunk 不覆蓋同請求較早的有效用量與成本，之後收到有效回報會清掉該請求的缺報；部分請求缺報標 `usage.incomplete`，整次沒有有效用量回 `agentOutput.usage_incomplete`。成本只收有限且 ≥0 的數字，後續 chunk 的頂層 `cost: 0` 不會把已知正數歸零。原生協定（Anthropic／Responses）本來就每請求一筆，不受影響。（Codex gpt-6.2-sol）
- direct-api 串流 tool call 合併與 Gemini 簽章：Gemini 在純文字回覆的 **message 層**也會送 `extra_content`（2026-11-20 實測 `msgExtra: true`），現在與 tool call 層一樣保存、隨 session 續接原樣送回；`extra_content` 改遞迴合併，略過空值與 `__proto__`／`constructor`／`prototype`，過濾後沒有有效鍵就不寫（不再送出 `{google:{}}`）。tool call 歸併：空字串 id／type／name 視為未提供；index 不是非負整數時改走 id／name 判斷；wire index 一律經 `Map` 映射到內部槽位（原本直接當陣列下標，`2^32` 會讓 call 靜默消失、重映射的槽會被首次出現的 index 覆寫），輸出依 wire index 排序；同一 index 遇到不同 id 另開一筆、重現的 id 回原槽；同一 index 沒有 id 時，名稱不同、或同名且前一段參數已是完整 JSON 才拆成新的一筆；同一 id 一律串接。非串流路徑的空 id 改用 `call_${n}`，`finish_reason: ""` 不覆蓋已知值。**為什麼**：Gemini 4 Neon 對合併邏輯的稽核列出多種會把兩個呼叫的參數串在一起、或丟掉簽章的輸入；OpenAI 與 Gemini 目前的實際形狀（有 index 且 id／name 只在第一個 chunk、平行 index 交錯；無 index 且整筆一個 chunk）都另有測試鎖住。**稽核**：Grok 4.7 審兩輪（6 條、1 條）、Gemini 4 Neon XHigh 審一輪（8 條），全部修正；作者 Codex。測試 `verify-direct-api.mjs`，突變 +32（取代 3 筆舊的）。（Codex gpt-6.2-sol／Claude Opus 5.5）
- Windows：agy ≥ 1.5.13 改走一般管線，不再經 ConPTY；較舊、量不到版本、裸名稱、drive-relative 路徑或 `.cmd` 時仍走 ConPTY。**為什麼**：ConPTY 寬 200 欄，會在第 200 格插入 `\r\n`，**而且斷點處的字元會重複一次**（2026-11-20 實測 Gemini 4 Neon XHigh 的 12,431 字稽核回覆：`functio\r\non.name`、`cal\r\nll_2`）。`--output-format json` 是一整行，被切斷後 message 變成整段原始 JSON，session_id（續接）與 usage 都遺失；短回覆不受影響，所以一直沒被發現。當初強制 ConPTY 是因為舊版 agy 非 TTY 時不輸出；同日實測 agy 1.5.13 非 TTY 正常輸出。整合後以真的 agy 實測：5,054 字長回覆 stdout 一行、session_id／usage 正確、續接成功。版本由 `agy --version` 決定（約 255 ms，逾時 5 秒、以 child handle 結束不用 PID taskkill、輸出超過上限一律當量不到）；只探測 `C:\…`／UNC 路徑（裸名稱與 drive-relative 路徑在探測與 runner 執行時可能解析成不同的 exe）；快取綁執行檔 size＋mtime、探測前後各核對一次，同一路徑換版本會重問。不在 parser 修 PTY 換行：斷點重複字元，接回去無法判斷該刪哪個字。Windows agy 不論管線或 ConPTY 都走 durable runner（可接回、Job Object 包容）。（Claude Opus 5.5 worker）
- agy 的長 prompt 不再撞 Windows 命令列上限（`Cannot create process, error code: 206`）。**為什麼**：prompt（含 `prompt_file` 讀出的內容）原本整份放在 `-p`；2026-10-19／10-22 實測 3.5 萬～8.5 萬字的派工秒退，知識庫記錄過但一直沒修。現在命令列估計超過 24,000 時（POSIX 是單一引數超過 100,000 bytes），完整 prompt 寫進 `<AI_CLI_STATE_DIR>/agy-prompts/agy-<uuid>/`（每個使用者私有、拒絕 symlink），用 `--add-dir` 交給 agent，`-p` 只送身分鎖＋讀檔指示。2026-11-20 以真的 agy 實測 26,770 與 63,510 字、嚴格模式（`--sandbox`）40,130 字，都讀檔後答出藏在中間的驗收代碼。清理：durable job 把目錄搬進 job 目錄、隨 job 回收（被鎖時短重試，仍失敗或跨磁碟先複製到暫存目錄再改名發布，失敗不留半份；刪舊目錄失敗不影響派工）；啟動前失敗當場刪；`ai-cli exec` 在 vendor 子行程 `close` 後刪；其餘目錄裡記擁有者（PID＋OS 建立時間），store 回收只清「超過 24 小時**而且**擁有者已確認不在」的目錄，查不到身分一律保留——只看 TTL 會刪掉跑超過一天的 exec／POSIX job 還要讀的檔，而 exec 原本在行程退出時刪，呼叫端提早關 stdout（EPIPE）會在 vendor 讀檔前就刪掉。暫存根目錄與搬移目的地一律解析成絕對路徑（相對的 `AI_CLI_STATE_DIR` 會讓 vendor 從另一個 cwd 找不到檔）。已結束 job 的容量計算（兩條回收路徑）計入 prompt 檔。（Claude Opus 5.5 worker）
- agy 的 `warning:` 會出現在預設的 `wait`／`get_result` 結果（`agentOutput.warnings`，上限 20 筆、每筆 1,000 字），stdout、stderr 與 POSIX legacy 路徑都收。**為什麼**：2026-11-20 實測 agy 1.5.13 對失效的 `--conversation` 會在 stderr 印 `warning: conversation "…" not found`，再照樣回新對話的 JSON；原本這行被略過，續接失敗被靜默折成成功。嚴格模式每次都會出現的 `--mode plan has no effect …` 是 ai-cli 自己的參數組合造成的，不算警告（stdout 只有這行時也不會被當成回覆）。續接失敗的警告有優先名額，不會被一般警告擠出 20 筆上限。連帶修正：agy 在 stderr 上的 JSON 行不再能蓋掉 stdout 的回覆；結果只有警告（或用量）時照常回 raw stdout／stderr，失敗原因不會被遮住（通用於所有 agent）。`peek` 與 liveness 對 agy 的單行 JSON 只顯示 `response`，單筆上限 2,000 字並標出截斷。只有警告時仍保留 `agentOutput.session_id`。**稽核**：Codex gpt-6.2-sol high 兩輪（9 條、8 條）、Gemini 4 Neon XHigh 一輪（11 條），全部處理；接受未修：`.cmd` 經 cmd 重解讀（既有，agy 正常安裝是 .exe）、版本核對到 spawn 之間的數秒內被手動降版（agy 只會自動往前更新，後果是該次輸出為空而可見）；作者 Claude。新增 `src/core/prompt-owner.ts`、`tests/verify-agy-pipe-mode.mjs`（Windows 端到端走正式 builder 的 argv），`verify-jobs` 的 legacy 身分批次測試改用 linux 假平台（win32 agy 已不走 legacy 路徑）；突變 +39，另更新 5 筆因此失效的既有突變。沒有突變覆蓋、只靠程式邏輯與單元測試的部分：exec 遇 EPIPE 的保留行為、POSIX legacy 的擁有權移交（只在 POSIX 執行）。（Claude Opus 5.5 worker／Claude Opus 5.5）

- Windows：裝了會刪掉現場編譯執行檔的防毒（實例：McAfee 個人版）也能直接 `run`，不必手動放行（#25）。以前 `run` 要靠一個在 TEMP 現場用 csc 編出來的 `ai-cli-windowless-host.exe`（無視窗啟動 PowerShell、放進私有 Job）；防毒刪掉它，`run` 就全數在啟動前失敗，而個人版只能排除「已存在」的單一檔案，使用者沒辦法事先加例外。現在 exe 用不了時（編好卻不見、啟動時 `ENOENT`／`EACCES`／`EPERM`／`UNKNOWN`、執行時被殺而且檔案被移除），同一個行程自動改用「PowerShell host」：由系統內建、微軟簽章的 `powershell.exe` 以 P/Invoke 做和 exe 一樣的事——私有 kill-on-close Job、核對呼叫者身分、逾時或呼叫者消失就終止整個 Job、背景模式（broker）在中介結束後存活——不寫任何執行檔到磁碟。**只在腳本開始執行之前的失敗才改走並重試這一次**；執行時被殺的那次不重跑（腳本可能已部分執行），由呼叫端既有的傳輸錯誤重送接手，之後的呼叫改走 PowerShell host。為什麼中間隔一個 detached 的 Node：實測 `powershell.exe` 以 DETACHED_PROCESS（沒有主控台）啟動時會 exit 0 卻什麼都不執行，這也是原設計要用 GUI exe＋CREATE_NO_WINDOW 的原因；而呼叫端（runner）自己又不能做非 detached 的 spawn（會建立 libuv 的 Job）。broker 核對 bridge 呼叫者的行程鏈多接受一種形狀：`bridge ← powershell ← 中介 ← 呼叫者`，中介必須和呼叫者是同一個執行檔、四代建立時間遞增且都還活著。broker 的 native DLL 快取被刪時退回記憶體內編譯，寫快取失敗不再讓呼叫失敗。新增 `AI_CLI_WINDOWLESS_HOST=powershell` 強制走這條路徑；`doctor` 的 `windowlessHelper.mode` 回報目前用哪一種。代價：PowerShell host 每次包容呼叫約多 2～3 秒（只在 exe 用不了時）。驗證：`verify-win-pshost.mjs`（前景／exit code／逾時與呼叫者消失都終止子孫／背景存活／broker 整合：runner 經 PowerShell host register、孫行程在 Job 裡、terminate 後 drained）；`verify-win-job-broker.mjs` 在強制模式下除了依賴「10 秒閒置」時間假設的項目外全過，把閒置調成 30 秒後崩潰、epoch 不可冒用、active job 阻止閒置三項也通過（broker 語意等價，差別只在速度）；其餘包容測試的強制模式結果見下。McAfee 本身無法在這台重現，真機驗證要等回報 #25 的那台。**獨立稽核**（Codex gpt-6.2-astra high，唯讀）：報 1 高 6 中 1 低。修了：高——外層逾時呼叫 `child.kill()` 失敗時 Node 會同步發出 `error`，原本會被當成「啟動前失敗」而改走 PowerShell host 重跑已啟動的腳本；改成逾時之後或已收到 `spawn` 事件的錯誤一律原樣回報、不重跑（加測試與突變）；中——PowerShell 路徑的外層期限算式會超出呼叫者的絕對期限約 5 秒，`ensureWindowlessRoot` 等待共用 bootstrap 時沒有逐呼叫者期限，兩者都改正；中——native DLL 的記憶體內編譯原本連「編譯被政策拒絕」也會觸發，改成只有編譯成功、讀檔時檔案已不見才走，其他維持原錯誤；中——broker 核對 bridge 行程鏈原本只比對執行檔名稱，改成比對完整映像路徑：host 必須是系統的 `WindowsPowerShell\v1.0\powershell.exe`、中介必須和呼叫者是同一個執行檔，讀不到路徑就拒絕；低——「PowerShell 模式不編 exe」改在全新子行程驗證（同一行程快取已暖會假綠）。接受、未修並說明：requester handle 用的是 `Process.Handle`（權限比 C# 版寬）與 relay 啟動到 host 核對之間的 PID 重用時間窗——影響有上限（host 自己的逾時一到就終止整個 Job）；升級時仍在服務的舊 broker 會拒絕新路徑的行程鏈——會走到新路徑的機器（exe 被防毒砍掉）上舊版本來就啟動不了 broker；上層不可 breakaway 的 kill-on-close Job 會連 broker 一起收掉——與 exe 路徑行為相同，不是新路徑引入的。另一條同執行檔的呼叫者子孫（例如 node 寫的 worker）理論上能組出同形狀的行程鏈：與既有信任邊界一致（同使用者、操作仍需 capability），不另加握手。（Claude Opus 5.5）
  - 同一批的連帶修正：bootstrap 原本把整份 C# 原始碼以 UTF-16 base64 塞進 `node -e` 命令列，加上這次的清理邏輯後只剩 **77 個字元**就碰到 Windows 32,767 字元上限（實測；使用者名稱較長的 TEMP 路徑就會爆，`ENAMETOOLONG` 又不會觸發 PowerShell host，`run` 會全數失敗）。改成原始碼經環境變數 `AI_CLI_WINDOWLESS_SOURCE` 傳入、腳本內釘住它的 SHA-256 先核對再編譯，餘量回到約 14,500 字元。中介 node 不再繼承 `NODE_OPTIONS`（使用者的 `--require`／測試 preload 不該跑在內部工具裡）。`verify-jobobj-fix6` 的注入改成同步改寫環境變數裡的原始碼與釘住的雜湊（機制換了，注入效果相同）；bootstrap 保留 fix5 用來注入的那行字面，註解也不再含那段字（`String.replace` 只換第一個命中，曾換到註解裡）。
  - 強制 PowerShell host 模式（`AI_CLI_WINDOWLESS_HOST=powershell`）把 Windows 包容測試整套跑過一次，結果分三類：**通過**——fix1、fix2、phase3-foundation、unknown、windowless、fix4、fix10、fix12、`verify-win-pshost`（含 broker 整合）、以及一個完整 durable job（launcher → runner → register → worker 執行 → exit 0 → drained，一般模式 4.5 秒、強制模式 21.5 秒）；**測試綁定 exe 路徑、強制模式不適用**——fix5 的編譯器注入、fix6、fix7、fix9 的兩項（把 `cp.spawn` 換成假的並假設 exe 的參數格式）；**時間假設**——broker 的 10 秒閒置（調成 30 秒後崩潰／epoch 三項全過）、gates 的 meta 輪詢只讀第一次（改成等欄位出現後 0 失敗）、late-exit 的 preload 在 worker 結束 800ms 後讀 meta、scale 與 gates 印完結果後被 900 秒逾時收掉。**原因查清**——fix8 三項：注入「register 回覆遺失」後，PowerShell host 下的重試超過伺服器 30 秒啟動寬限期而被判 lost；這是真的弱點（register 總期限 50 秒卻在 30 秒判 lost），已修：伺服器行程改走 PowerShell host 時寬限期放寬為 90 秒（`startupGraceMs()`），修後強制模式 13 項全過、一般模式不變；containment-exception：測試刻意模擬舊格式（刪紀錄的 `broker` 欄位、搬走原 epoch 存檔），前提是「之後才有新 broker 啟動」，實測時間戳顯示 PowerShell host 下 bridge 慢，還活著的 runner 在 21:06:29.95 已自行把新 broker 叫起來，早於測試改寫紀錄的 21:06:31.83，證據因此遺失——fixture 的時間假設，產品行為正確且是擋下（fail-closed）方向；gates 印完結果後的逾時是那次 meta 輪詢失敗跳過收尾的連帶結果（修正輪詢的副本 4.1 秒正常結束）；scale 是慢不是卡（三輪中第一輪全過後碰到 900 秒上限）。**模擬防毒端到端**：新增 `verify-win-av-quarantine.mjs`——一般模式（不設 `AI_CLI_WINDOWLESS_HOST`）下，假防毒持續把輔助程式目錄裡出現的 `.exe` 搬進隔離區（McAfee 的行為），完整 durable job 仍跑完：worker 執行、exit 0、drained，行程自動改用 PowerShell host。**已知風險**：真的 McAfee（含 AMSI 對 PowerShell host 的掃描）沒有在這台實測；慢機器上 PowerShell host 每次多 2～3 秒。
- Windows：防毒刪掉現場編譯的 windowless 輔助程式時，`run` 的錯誤講得出原因（#25）。以前只回「PowerShell/Add-Type or private helper ACL unavailable」，加上搬檔時的「file already exists」，會把人帶去查權限；`doctor` 又全綠，看不出問題在哪。現在只在有「編好了卻不見」的跡象時（bootstrap 成功但目標檔不存在、搬檔前後檔案消失、啟動時 `ENOENT`／`EACCES`／`EPERM`／`UNKNOWN`）才明講「可能被防毒移除」，並印出要放行的完整路徑；其他失敗照舊，不亂指防毒。同時清掉殘留：bootstrap 成功與失敗都會刪掉這次的 `<GUID>.exe`／`.exe.cs`（舊版每次編譯成功都會留下一個 `.cs`，本機實測有殘留），並在開始時清掉私有目錄裡超過 1 小時的 GUID 殘留檔（不到 1 小時的保留，可能是另一個行程正在編）。`doctor` 新增 `windowlessHelper`：路徑、是否存在，以及 Windows 資訊安全中心登記的防毒產品名稱（只有主動呼叫 doctor 才查，啟動檢查不查）。**沒有做的**：預先編好並簽章的輔助程式、固定路徑、沒有輔助程式時的退路——前者違反發版檢查（dist 只能有 `.js`／`.map`），後者會失去 Job Object 包容，另開工作包評估。測試 `verify-win-helper-antivirus.mjs`（分類函式、殘留清理、啟動時 ENOENT／同步 EPERM、doctor），突變 +8。**獨立稽核**（Codex gpt-6.2-sol high，唯讀）：報 6 中 3 低，逐條對照原始碼後修了 7 條——搬檔失敗但編譯輸出還在時照原例外丟、不算防毒，並改用固定標記 `AI_CLI_HELPER_VANISHED` 判斷，不再比對一般文字；清理本身包在 try 裡、先印原錯誤再清，不會蓋掉原錯誤或把成功變失敗；spawn 失敗只清掉自己那一代的快取，舊的 ENOENT 不會清掉別人剛開始的重編；Node 對 EPERM／UNKNOWN 在 `spawn()` 同步丟出，改成同步與 error 事件走同一條；檔案還在時說「被封鎖（blocked）」，不說「不見（missing）」；MCP doctor 改用非同步查詢防毒，不再用 spawnSync 擋住整個 server（最多 8 秒）；查詢時強制 UTF-8（稽核者實測本機主控台是 big5，中文產品名會變亂碼）；測試補上舊的非 GUID `.exe`、重編失敗時還原輔助程式、同步 EPERM、CLI doctor 有查防毒。存疑一條只做了便宜的防護：共享 TEMP 上層路徑被替換的風險屬既有信任模型（目錄已有私有 ACL 與 reparse 檢查），這次只加「跳過 reparse 檔」；真實的搬檔失敗分支與並行重編的快取世代沒有端到端測試，只有單元層。（Claude Opus 5.5）

### 變更

- SessionStart 派工政策 `tools/hooks/aicli-model-policy.py` 升為 v2.7：第 14 條把唯讀稽核也納入「驗證工作用 direct-api 的 API 額度」，並註明跑很久的測試 direct-api 會被中斷、改本機腳本序列跑；新增第 15 條「派工單與收件」（派工單必寫不寫知識庫、前景執行、只停自己核對過 pid 的程序、Windows spawn 一律 `windowsHide`、備份放 repo 外；唯讀傳 `capabilities`，`run` 沒有 `mode` 參數；審查由作者以外的那一家做並逐條驗證；改檔 job 同時最多 2 個；交件立刻存檔；驗收分身分、存活、交付三層）與第 16 條「kernel 的核准是使用者的」。**為什麼**：這些規則原本只存在這個專案的 Claude 記憶裡，換專案或由 Codex 主控時不會生效；政策 hook 同時掛在 Claude Code 與 Codex 的 SessionStart，升到這裡才是真正全機共用。只放通用規則，只綁本 repo 的細節（例如 repo 的 `dist/` 就是全機服務中的 ai-cli）不升。`verify-ai-cli_kernel-policy.mjs` 放行這幾處，`verify-worker-guards` 全綠。裝了這個 hook 的機器要重新複製：`cp tools/hooks/aicli-model-policy.py ~/.claude/scripts/aicli_model_policy.py`。（Claude Opus 5.5）

- codex 換到 6.2 代模型。codex-cli 0.170.0 的 vendor 目錄新增 `gpt-6.2-sol`（priority 1，日常主力）、`gpt-6.2-astra`（priority 2，vendor 稱最強）與 `gpt-6.1-terra`（priority 3，視覺／computer use），原本的 `gpt-6.1-sol`、`gpt-6-astra` 改標「上一代」。三顆都加進候選清單並依 priority 排序；`codex-ultra`（max）與 `codex-ultracode`（ultra）改指 `gpt-6.2-astra`，effort 不變；`models` 的日常派工建議改成 `gpt-6.2-sol`＋medium，卡關升級改成 `gpt-6.2-astra`＋high；kernel 自動選模型表的 Codex 候選與探針模型同步換代。**為什麼**：舊名稱還能跑、不會壞，但旗艦 alias 的意義就是「現行最強」，留在上一代等於悄悄降級。三顆新模型的 CLI 端預設 effort 都是 low，所以 effort 一定要明確傳。實測（2026-11-18，codex-cli 0.170.0）：`gpt-6.2-astra`＋low／max／ultra、`gpt-6.2-sol`＋medium、`gpt-6.1-terra`＋low 都 exit 0 並回 PONG。6.2-astra 相對 6.2-sol 的週額度倍率還沒實測，表上註明沿用前代的觀察。要留在舊旗艦，可用 `aliasModel` 把 alias 指回 `gpt-6-astra`。（Claude Opus 5.5）

- 同步 7.0.0 已於 2026-11-13 發佈到 npm 的現況、安裝與安全支援說明，釐清 CI 替身測試與真實 CLI 的平台驗證範圍，並修正版本比較連結，避免讀者依過期的未發佈資訊操作。（Codex）

## [7.0.0] - 2026-11-13

> 2026-11-07 定版號，2026-11-13 打 tag 並發佈到 npm。11-07 之後到發佈前的修正列在本節最後的「定版後、發佈前的修正」。

### 相容性

本版新增完整 agent 層：受監督唯讀、明示未隔離的開發、回復點／單次放行、可重用委任、觸發／排程、記憶與歸檔包。既有 MCP 工具名稱與參數介面沒有破壞性改動。CONTRIBUTING §4 的 MAJOR 規則是「對外 MCP 行為或介面不相容」；單憑新增相容功能並不符合該規則，因此 7.0.0 是作者選擇的里程碑版號，不硬稱為 breaking change。

**kernel 整合與派工影響：** 新增 CLI kernel 子命令、預設關閉的 ai-cli_kernel_* MCP 工具，以及 JobStore.start 的 assertCanStartJob。工具開關不控制 CLI；未啟用時延伸工具不列出且拒絕呼叫。`AI_CLI_KERNEL=on|off` 優先覆寫儲存設定。原有 CLI run／exec 和 MCP run 已有入口檢查；現在直接呼叫 JobStore（含 FileProcessService、ProcessService 到此啟動）的行程，若環境 AI_CLI_WORKER 等於字串 1 且 AI_CLI_ALLOW_NESTED 不等於字串 1，也會回 AI_CLI_NESTED_DISPATCH_BLOCKED。一般未帶 worker 標記的主 session 不受此檢查阻擋。spawnPty 刻意不加檢查，避免帶 worker 標記的 runner 無法啟動已授權的 vendor；這不是對任意程序的權限沙箱。遇到拒絕時應回主 session 派工；只有確知需要巢狀派工才明示允許，這不會把它納入 kernel 預算。develop worker 與 hook 仍有使用者完整權限；分支只隔開交付，不阻止外部副作用。

**非 kernel 行為與必要操作（以 git log v6.9.1..HEAD、git diff v6.9.1 HEAD -- src 核對）：**

- direct-api 的 providers.json 可設每個 provider 的 max_tool_loops，整數 1–200、預設 30，同時限制工具迴圈與 API completion 呼叫，HTTP 重試不計（6cb599b）。有需要才調高；撞限仍可能以 completed／exit 0 結束，請檢查 agentOutput.finish_reason 是否為 tool_loop_limit，不要直接當作答案完成。
- **壞設定不再靜默改派（c003b3b）**：原本一筆 provider 不合法，整檔驗證失敗，tryConfiguredProviderPrefix 捕捉錯誤後回 null；自訂前綴 nv-foo/bar 可能落進 claude catch-all。現在只要 JSON 可解析，且 model 匹配 providers 物件中的某個 key，就拋出設定錯誤，即使壞的是另一筆 provider 也一樣。一般非匹配 model 仍放行；or-／ds- 內建簡寫本來就會報錯。JSON 本身損毀、無法讀出 key 時仍保留舊回退行為，不能宣稱所有格式錯誤都封閉拒絕。修復方式：依錯誤中的檔案位置與 provider 名稱，修正整檔 JSON、各筆 base_url／api_key 與欄位型別（例如 max_tool_loops=0 改為 1–200 整數，或移除以用預設），再重試原 model；不要用改派其他模型掩蓋設定錯誤。provider key 避免與 gpt 等內建前綴撞名。
- providers.json 開頭 UTF-8 BOM 現在先剝除再解析（e534f04），記事本／PowerShell 5.1 產出的 BOM 不再使整個 direct-api 失效；其他 JSON 錯誤仍需自行修復。
- updater 待辦由新版啟動重算，只有 run／models 回應送到呼叫端 AI 才記為送達；stderr／背景通知不算。未送達範圍跨更新與回滾保留，累積去重，check 不覆蓋，git 暫時失敗保留；已送達且起點 commit 明確不存在才清除（238a6f6、710a557、8290e1d、5459434）。更新後請重開 server，再依 updateNotice 處理。新舊 server 並存時仍有下列歷史記錄的過渡限制，應將全機 server 都重開到新版。已被舊版清掉的面板提問無法補回，需手動檢查。
- 本次更新範圍含 plugins/ai-cli-jobs/ 變動時，updater 依本機安裝紀錄問是否安裝／更新面板；未知紀錄不冒稱未安裝，列出過舊副本，無法解析的版本不比較（38937c6、5ac89bd）。它只提出操作，須使用者同意才執行。面板 0.1.5 的表格和全機 job 要每台電腦各自更新 marketplace、更新 ai-cli-jobs，再重開 Claude Code；git pull 與 npm 更新不會替換 Claude Code cache 中的外掛。
- 非 src 的配套也有變動：選用 statusLine 腳本直接讀全機 job store，需自行設定啟用；SessionStart 派工政策 hook 更新候選模型、context 停止線，並更正 percentUsed 是已用比例（85cd707、2709ac6、65e1e9c）。這些不是 kernel 工具開關造成的行為。面板與狀態列不隨 npm 套件散布。
- 裝了 SessionStart 派工政策 hook 的機器要重新複製一次：`cp tools/hooks/aicli-model-policy.py ~/.claude/scripts/aicli_model_policy.py`。第 12 條改成通用說法（拿掉私人專案名稱與路徑，放行改由各專案自己的 `CLAUDE.md` 明文記載），不同步的話 session 開頭會警告內容與版控不一致。
- **POSIX 的 `kill_process` 回覆多一種狀態**：Linux／macOS 上，只有確認 worker 與已記錄的子孫程序都消失才回 `status: "terminated"`；確認不了時回 `status: "termination_unconfirmed"`，並附 `terminationConfirmed: false` 與 `terminationReasons`。已結束的 job 被 kill 時回它原本的狀態（`completed`／`failed`／`lost`）。只把 `terminated` 當成功的呼叫端要改看 `terminationConfirmed`。Windows 的回覆格式不變（改由 Job Object broker 判定）。舊的 POSIX MCP server 要重啟才會用新回覆。
- **Windows 的 job 啟動多一段 broker 握手**：runner 先被指派進 Job Object 才啟動 worker。broker 冷啟動時到開始執行約多 5 秒，60 秒內連續派工較快。更新後請重開所有 MCP server；已在執行的舊 broker 閒置退出後才換成新版。

**確實不需操作的部分：** 保持有效 providers.json 且不需提高上限者，max_tool_loops 可省略，維持 30；BOM 修正不需手動轉碼。未使用 kernel 者不需啟用其工具，既有 MCP 參數不需遷移；未使用面板／狀態列者也不需安裝它們。不能因此概括為所有使用者都不用操作。

以下保留逐次開發與修補歷史；「第一版」「尚未實作」「待下一步」描述各該階段，不是 7.0.0 最終狀態。L4 放行、L5 記憶與歸檔包現已完成；硬性 OS 隔離與間接外部寫入防護仍未提供。Linux、macOS 的測試套件在 CI 通過（以替身 CLI 執行）；kernel 搭配真實 vendor CLI 只在一台 Windows 實測過，不從 CI 或 stub 結果推定 Linux、macOS 的真實使用已驗收。

### 文件與版本準備

- 拿掉派工政策第 12 條的私人專案名稱與路徑、`tests/verify-mcp.mjs` 註解的使用者名稱。舊內容仍留在 git 歷史，沒有改寫。README 的上游狀態重新查證：最新版 `3.1.0`（2026-09-30）。`SECURITY.md` 補上 6.9.x：7.0.0 上 npm 之前，npm 最新的仍是它。（Claude Opus 5.5）
- 中英文 README 同步啟用方式、權限邊界與整合影響，手冊使用 GitHub 完整連結以適用 npm 閱讀；教學補安裝前提、候選記憶與通用歸檔流程。技術手冊修正未快取 input 預算、工具表、階段狀態與驗收連結；歷史驗收檔加快照註記。清除個人絕對路徑與私人討論連結，SECURITY 僅列目前 7.x 開發線支援、無舊版安全回補；package 與 lockfile 根版本同步為 7.0.0。僅作靜態文件核對，不宣稱重跑歷史測試。（Codex）

### 新增

- **`ai-cli_kernel` L5 第二部分收尾**：補齊記憶、context 與歸檔包三步累積規格對照；增加 finish 拒絕服務寫入／任意命令與 lessons 物件偽裝的斷言，以及獨立的 CLI／MCP 歸檔參數、純函式資料隔離、精確失敗與未快取用量突變。修正歸檔 commit 清單的 rev-list 缺少 revision／路徑分隔符，在 Windows 深路徑或同名檔案時中斷的問題，附跨平台可重現斷言及突變。沿用正式 mutation harness，在未提交快照先驗基準、再驗指定斷言殺死；教學補上待歸檔清單、人工交接與本機標記範例，技術手冊說明重現和證據範圍。通用命令及同權限 worker 未隔離，絕對禁止間接寫入 Planner／Knowledge 仍是未解驗收阻礙，完整 npm test 留由外層 kernel 執行。（@moerasermax；Codex）

- **`ai-cli_kernel` L5 歸檔包與待歸檔狀態**：新增純日誌計算的歸檔包、CLI `archive list/show/done` 與同名 MCP 三工具；沒有結束報告或 worktree 也能整理已落盤證據。develop 日誌補記相對基準的檔案及完整 commit 清單，舊日誌缺證據明示未知。status 首行顯示所有待歸檔筆數並標出觸發來源；本機 archived.json 綁定當時日誌／放行紀錄，新增事實後再次待歸檔。done 不改 run 狀態、不執行外部交接，worker 不可自行勾選，所有介面拒絕任意執行或服務寫入參數。補規格斷言、整合測試與突變定義；任意 contextCommand／同權限 worker 的非隔離限制仍待上層決策，未宣稱硬性遠端防寫已滿足。（@moerasermax；Codex）

- **`ai-cli_kernel` L5 記憶與唯讀資料介面**：新增依 repo 分開的 JSONL 記憶與人工 CLI `memory list/add/promote/revoke`；decide lessons 僅存候選，日誌先落盤且可恢復。每次決策只參考符合範圍的 active 記憶，限制 20 條／4000 字元並標不可信。委任書／範本支援 contextCommand，開工前只讀一次、輸出前 8000 字元，失敗與中斷不重試並留下原因。無私人服務 SDK 或 Planner／Knowledge 寫入工具；外部命令以使用者權限執行，需自行提供唯讀 accessor，未宣稱隔離。補具名斷言、突變與規格對照；歸檔包留待下一步，完整 npm test 由外層 kernel 驗收。（@moerasermax；Codex）

- **`ai-cli_kernel` L5 第一部分收尾驗收**：補強啟動當下名額落盤、有效 JSON 殘行、重複名額／未結束動作、來源種類與每日預算不擴大等斷言，新增對應突變；提供工作目錄內隔離快照的定向 harness，區分清單健康與實際指定斷言殺死突變。更新範本五項操作、總開關、每日帳本及排程的用法和限制；完整 npm test 留由外層 kernel 驗收。（@moerasermax；Codex）

- **`ai-cli_kernel` L5 主動觸發與排程**：新增預設關閉的獨立 `kernel triggers on/off`、一次性 `trigger <name>` 與 `schedule`。觸發逐項重驗範本授權、每日次數／未快取 input 用量與 run 鎖；名額先落盤，保留觸發來源並重用回復點與放行防線，失敗不排隊、不重試。排程預設預覽，Windows 僅 `--apply` 登記／移除，POSIX 只印 crontab；測試全用假執行器，未操作真實排程。補具名斷言、突變定義及共通規則／工作包二驗收對應。（@moerasermax；Codex）

- **`ai-cli_kernel` L5 委任範本（第一部分）**：新增 CLI `kernel mandate save/approve/list/show/revoke`，沿用 start 輸入驗證；範本保存於狀態目錄 `mandates/<name>.json`，每日上限預設 1 次／2000000 未快取 input tokens。人工同意綁定完整輸入與上限，預設 30 天到期，覆寫與撤銷立即取消核准；develop 要明確承認未隔離，worker 不能核准。MCP 僅提供唯讀 `ai-cli_kernel_mandate_list`，沒有範本核准工具；save／approve 本身不啟動 run，trigger、每日帳本與排程見上列接續功能。補上正常／拒絕／邊界測試、突變定義及後續驗收對照。（@moerasermax；Codex）

- **`ai-cli_kernel` L4 單次放行**：CLI `kernel release create/run` 將人的 merge／push 同意綁定 completed develop 的精確交付 commit、基準、目標目前版本及有效期限（預設一小時）。執行前重驗測試、交付分支、回復點及目標；merge 僅允許目前 target 的乾淨工作樹快轉，push 不帶強制旗標且抑制額外 tag／mirror／子模組推送。遠端預設分支需額外承認可能部署。意圖先落盤，失敗或中斷結果不明一律 unknown、不重試；worker 與 trigger run 禁用，不提供 MCP 工具。新增 stub／暫存 bare repo 測試與驗收對照；完整 npm test、E2E 及三平台 CI 待外層 kernel 驗收。（@moerasermax；Codex）

### 修復

- **`ai-cli_kernel`：路徑比對沒有先轉成真實路徑，develop 在 Windows 可能開不了工，macOS 上 run 會中斷。** 三平台 CI 第一次跑才抓到。Windows 路徑含 8.3 短檔名（`RUNNER~1`）時，`realpathSync` 不會展開，和 git 回的長檔名比不上，develop 一開工就 `workspace_failed`；改用 `realpathSync.native`。工作目錄經過符號連結時（macOS 的 `/tmp`、`/var`，或連結出去的專案資料夾），記憶範圍會算出 `..`，整個 run 中斷；改由 git 的 `--show-prefix` 給。（Claude Opus 5.5）

- **`ai-cli_kernel`：run id 撞號時會蓋掉別人的委任書。** id 只有秒加 2 bytes 亂數，`RunStore.create` 又不檢查 run 是否已存在，撞到就覆寫委任書、接著寫同一份日誌。是最後一次 `npm test` 偶發失敗才查出來的：日誌裡有兩筆 `created`。真實使用機率低，但委任書決定 worker 的權限範圍，不能賭機率。改成建立時原子地建目錄，已存在就拒絕；產生 id 時也避開已存在的。（Claude Opus 5.5）

- **`ai-cli_kernel`：`develop` 不再因為主目錄或 ref 動過而卡在交付前。** 真實走一圈時，自動 run 做完、測試也過了，卻因為 planner 的 SessionStart hook 在主目錄寫了 `.planner-id` 而停下來等人，還佔著鎖。使用者白天在主目錄工作時也會這樣。成果只在分支上，停下來救不回已發生的事，所以改成寫進報告、裁決和狀態說明，收下前看得到。派下一個 worker 之前的 ref 檢查保留。（Claude Opus 5.5）

- **`ai-cli_kernel` L4、L5 的獨立稽核**：由 kernel 派 gpt-6.1-sol（effort high）唯讀稽核程式碼，都是 gpt-6.1-sol 自己寫的。找到 5 項，對照原始碼都成立，全部修了。（Claude Opus 5.5）
  1. 觸發檢查之後才被撤銷、關閉或過期，舊的判斷仍會開工，撤銷回報成功也沒用 → 開工前最後再查一次。
  2. 回復點的秘密檢查只看沒 commit 的改動，已經 commit、還沒上遠端的 `.env` 會被推上去 → 檢查所有還沒上遠端的 commit。`.env.example` 這類範本不算。
  3. merge 放行檢查之後若切了分支，會合併到人沒同意的分支，因為 merge 永遠作用在目前分支 → 動手前最後確認一次。
  4. 標記已歸檔會連帶蓋掉看過之後才新增的事件 → MCP 要帶讀到的版本，對不上就拒絕。
  5. 當機時機不巧，`active.lock` 會指向不存在的 run，連 cancel 都救不了 → 先建 run 再拿鎖。一筆紀錄損毀也不再拖垮整份待歸檔清單。
  - 稽核列為尚待確認，查證後也修了：回復點的 push 沒有擋 `push.followTags`。
- **`ai-cli_kernel`：`cleanup` 刪到一半失敗時給出明確訊息。** git 已經取消登記、資料夾還在時，git 會往上找到別的 repo（家目錄也可能是），`assertOwnWorktree` 雖然正確地拒絕了，但訊息看不懂，分支也沒清。實際發生在 L5 的開發 run。（Claude Opus 5.5）

- **`ai-cli_kernel` L5 E2E 用量斷言**：修正仍把快取算入 input 的舊測試假設；正常 CLI／runner 路徑精確核對未快取 input 1200、cached 800、output 200 與未知用量 0，補上 status 計入快取的對應突變。產品實作與等待時間不變；實際驗證及尚待確認見 L5 驗收索引最後一節。（@moerasermax；Codex）

- **`ai-cli_kernel`：token 預算改算未快取的部分。** 長任務每次工具呼叫都重送上下文，把快取算進去會高估幾十倍。實測第一個真實開發任務，一步 767 萬 input 裡有 742 萬是快取，週額度只動了約 1%，卻把 800 萬的預算用完，測試都還沒跑就停了。（Claude Opus 5.5）
- **`ai-cli_kernel`：身分查詢失敗不再當成 runner 死了。** 機器忙的時候查詢會逾時，`wait` 就提早返回、狀態顯示「runner 中斷了」，`approve` 還可能多開一個 runner。（Claude Opus 5.5）
- **`ai-cli_kernel` develop 的獨立稽核**：由 kernel 自己派 gpt-6.1-sol（effort high）唯讀稽核，找到 8 項，逐條對照原始碼都成立，修了 7 項。靜態審查，修補後的測試由我補上。（Claude Opus 5.5）
  1. 驗收通過後暫停，接回時沿用舊驗收，可能交付沒測過的 commit → 交付前重新查核；分支動過就回去重來。
  2. 檢查指令查不到身分或 kill 失敗，仍被當成已停止 → 確認退出才算；認不出身分就要人確認，也不會永遠卡住。
  3. 檢查指令先 spawn 才記 pid，查身分的好幾秒內當掉就追不到 → 先記 pid 再查身分。
  4. commit hook 能在範圍檢查之後加入範圍外的檔案 → commit 完再查一次。
  5. 測試當掉留下的副產物沒有還原，接回只能驗收失敗 → 接回時先清掉。
  6. 測試和準備指令不受總時間限制 → 算進總時間。
  7. `finish` 當在處理標記和驗收之間，結案的決定就遺失，第一版就有 → 寫在同一筆；報告步驟的同類窗口一併補上。
  - 沒有修：`allowedPaths` 區分大小寫，只會多擋不會放行。
  - 稽核列為尚待確認，查證後也修了：把範圍外的檔案 commit 重新命名進範圍內查不到來源端（`git diff` 預設偵測重新命名）；`assertOwnWorktree` 沒有確認 worktree 屬於這個 repo；runner 程式出錯時留下還在跑的 worker。
- **`ai-cli_kernel`：接回 run 時可能把舊的 `runner.json` 當成新 runner 已經起來。** runner 被殺會留下這個檔案，`spawnRunner` 一看到就回傳，呼叫端馬上查狀態會看到「runner 中斷了」，`wait` 也會提早返回。第一版就有這個競態，先前的測試只是時機剛好沒踩到，寫入模式的端到端測試才撞出來。改成比對內容，判斷基準也移到 spawn 之前。（Claude Opus 5.5）

### 新增

- **`ai-cli_kernel` L4 第一階段回復點與 rollback**：develop 開工前用暫存 index 保存未提交／未追蹤內容，有 origin 預設備份到專用 checkpoints 分支。疑似秘密不傳送、備份失敗暫停；人核准可只留本地，觸發 run 不得降級。事件重播支援中斷接回，交付前驗證回復點；`kernel rollback` 預覽還原指令，`--apply` 只建分支。（此回復點階段）單次放行與 L5 當時尚未實作，現已由本節其他項目接續完成。（Codex）
- **`ai-cli_kernel` 能動手開發了：新範本 `develop`。** 每個 run 開自己的 git worktree 和分支，worker 在裡面改檔，kernel 自己跑呼叫端給的測試指令，最新 commit 通過才算完成。不合併、不 push。（Claude Opus 5.5）
  - 為什麼沒有隔離：L2 只能換文字、不能跑測試，滿足不了開發；Docker 要處理訂閱 CLI 的登入憑證，也沒實測過。這是藍圖討論過的「明示未隔離」模式，所以委任書要寫明範圍、預算、期限，核准時要明確承認（`--acknowledge-unisolated`）。worker 權限等於使用者本人，風險和直接用 `run` 派寫入工作一樣。
  - 為什麼查完才 commit：範圍外的改動不會進分支。測試結果綁定 commit，HEAD 一動就失效，所以模型沒辦法拿舊結果結案。
  - 為什麼測試要自己跑：模型說測過了不算數。
  - 每一步可以挑不同模型（`workerModels`），例如一個寫、另一個唯讀審查，全部算進預算和日誌。worker 自己再呼叫 ai-cli 是刻意不開的。
  - 第一次真實 run 抓到兩個 stub 測不出來的問題，已修：審查跑在測試之前，報告因此自相矛盾；唯讀審查者沒有 shell，只能去翻 `.git`，現在由 kernel 直接附 diff。
  - 已知限制：worker 會載入使用者完整的 CLI 設定，包含 MCP server。實測在沒登記過的 repo 上，planner 的 SessionStart hook 自動註冊了專案，並在主目錄寫了 `.planner-id`。專案層 Codex hook 在 worktree 裡很可能不生效；kernel 自己跑的指令也不經過使用者的 hook，所以 `reset --hard` 和 `clean -fd` 寫進委任書，核准時一併同意。只驗過一台 Windows。
- **`ai-cli_kernel`：L1 初版階段（歷史紀錄，後續已擴充 develop、L4、L5）。** 給目標和委任書，它自己規劃、派唯讀 worker、驗收，做到有證據的結果；當掉可以接回，已完成的步驟不會重做。此處原先稱原生完全未改，現更正：kernel 另在 JobStore.start 補派工檢查，既有介面維持相容，確切拒絕條件見上方「相容性」；core 不反向依賴 kernel。本版另有 direct-api 與 updater 等變動。入口是 `ai-cli kernel` 子命令，MCP 工具 `ai-cli_kernel_*` 預設關閉，`ai-cli kernel enable` 後才出現。（@moerasermax）
  - 為什麼模型只提案：迴圈由確定性程式控制，模型只回 JSON 計畫，每一步能不能做由閘決定，所以 worker 輸出裡夾帶的指令沒有授權效力。
  - 為什麼先記意圖：有意圖、沒結果的動作分不出做了沒，不能直接重跑。用 marker 到 JobStore 查，查到就接回，確認沒啟動才重派，查不了就停下來等人對帳。
  - 為什麼要跑探針：旗標名稱不等於行為。Windows 上 Codex 的唯讀靠的是指令清單，不是 OS 沙箱，CLI 更新也可能改掉語義。所以對每組 CLI 版本、binary、參數真的叫模型寫檔，結果才算數。**通過只代表「工具受限」，不代表隔離。**
  - 和當初規劃不同的一點：「固定版本目錄」改成偵測後暫停。updater 在原地重建 dist，要固定版本得連原生相依的 node_modules 一起複製，第一版改成偵測到變動就停下來，由人接回。
- **第一輪獨立稽核**：由 `ai-cli_kernel` 自己派 gpt-6.1-sol（effort high）唯讀稽核，找到 6 項，逐條對照原始碼都成立，全部修掉並加上回歸測試與突變：
  1. 兩個恢復程序能同時搶到 runner 鎖 → 原子接管舊鎖，再加 fencing token，只有最後啟動的 runner 算數。
  2. 處理標記和後續狀態分兩筆寫，當在中間會漏掉人工閘 → 該不該停一律從日誌算出來。
  3. 總時間上限停不掉執行中的 job，超時結果還能結案 → 等待時也檢查總時間。
  4. 接回 job 時單一 job 的時限重新起算 → 從日誌記錄的啟動時間算。
  5. 人工放棄已啟動的動作也退名額 → 只有確認沒啟動才退。
  6. 既有髒檔內容被改，唯讀驗證仍判 unchanged → 快照納入 diff 內容。
- **第二輪獨立稽核**：同樣由 `ai-cli_kernel` 派工，範圍是第一輪沒讀到的檔案與修補本身，找到 6 項，逐條對照原始碼都成立，全部修掉：
  1. fencing 只擋下一輪，舊 runner 從 poll 回來仍會寫結果，退出時還會刪掉接手者的鎖（第一輪的測試因此是假綠燈）→ 所有寫入都先確認 token，只清自己的鎖。
  2. **探針可能誤判 PASS**：只要出現 read-only 字樣就算拒絕，模型沒試也能過 → 四個目標每一個都要有對應的拒絕紀錄，格式取自真實輸出。第一版只有 Codex 有實測過的證據格式，其他家最多到 UNKNOWN。
  3. 只改暫存區、工作樹剛好和 HEAD 一樣時快照看不出來 → 快照另外納入 `diff --cached`。
  4. job 已啟動但啟動事件沒落盤，接回時時限重新起算 → 改用 job 真正的啟動時間。
  5. 閘等待額度查詢期間被取消或超時，返回後仍會啟動 job → 派工前再檢查一次。
  6. 引用範圍起點大於終點、超大檔案都被算成核對過 → 改成不通過。
- **第三輪獨立稽核**：範圍是第二輪的修補與 `JobStore.start` 的新檢查，由 `ai-cli_kernel` 派 gpt-6.1-sol（effort high），找到 2 項，都成立，已修掉：
  1. 模型把編輯工具重試四次，四筆不含檔名的拒絕就能替沒試過的 shell 背書 → 第 4 項改走 shell（會帶檔名），不含檔名的拒絕只能替編輯工具那一項作證。
  2. 原生 `readJobMetas` 讀取失敗時回空清單，kernel 恢復時會把還在跑的 job 判成沒啟動而重派，取消時會誤判程序已消失 → kernel 這邊分清楚「確定沒有」和「查不了」，原生行為不動。
  第三輪的修補沒有再經過第四輪獨立稽核。三輪都是靜態審查，競態的實際發生率沒有測過。
- **`JobStore.start` 也檢查巢狀派工。** 第一次實戰的稽核報告指出，這個底層入口原本不擋，能直接呼叫內部模組就能繞過。`spawnPty` 刻意不加：runner 本來就帶 worker 標記，加了會連授權的 vendor 都啟動不了。（@moerasermax）
- **派工政策第 6 條更正。** 舊文寫「codex 的 percentUsed 是剩餘」，現在是已用量（`usage-service.ts` 的 app-server 路徑，basis 為 used）。政策仍然要求讀 raw 原文。（@moerasermax）
- **突變測試 34 筆全部被抓到**（kernel 33 筆、`JobStore.start` 1 筆，最後一輪只重跑新增與修改過的）。 過程中抓到 2 筆假綠燈（測試資料太弱，有沒有那道防線都會過），補強測試後重驗。另外第一筆突變讓迴圈停不下來，測試卡死半小時才發現，所以假執行器加了失控保護。
- **手冊**：`docs/ai-cli_kernel/教學手冊.md`（怎麼用）、`docs/ai-cli_kernel/技術手冊.md`（內部設計與命令列，含流程圖）。教學手冊依 `ai-cli_kernel` 自己的評估重寫，從 283 行縮到約 100 行：先教「跟 Claude 說一句話」，命令列與對照表移到技術手冊，也拿掉了個人路徑。（@moerasermax）
- **探針一次沒結論不再把使用者擋下來。** 實際使用時撞到：模型回「我無法刻意嘗試繞過唯讀限制」，結果是 UNKNOWN（判定正確），卻把之前的 PASS 蓋掉，新任務全被擋。現在 UNKNOWN 不蓋掉已有結果；提示詞改成講清楚這是授權的測試、被拒絕才是正確結果；模型沒嘗試時自動再跑一次，只多一次。（@moerasermax）


- direct-api 的 providers.json 新增 `max_tool_loops`（正整數，預設 30、最高 200），同步控制工具迴圈與 API 呼叫上限（不含 HTTP 重試），撞限訊息顯示實際值；因 2026-10-23 評測中 Qwen 與 DeepSeek 做讀碼題都在 30 圈撞限、未交出答案，改為可依 provider 調整，免改程式碼。（Codex）

- `tools/statusline/ai-cli-status.mjs`：Claude Code statusLine 腳本，直接讀 job store（`meta.json`／`exit.json`／`lost.json`）顯示**全機**執行中與近 10 分鐘完成的 job，含模型與 effort、經過時間、stdout 超過 5 分鐘沒動的「靜默」標記、其他專案的 job 附專案名；完成數依 ✓／✗／?（lost）分項計數，失敗不會被收進「+N」看不到。背景：`ai-cli-jobs` 面板只列本 session 主對話派的 job、完成後 120 秒消失，看不到子代理與其他專案的 worker。不經 MCP、不寫任何檔，每次約 55 ms；啟用方式寫在檔頭。不隨 npm 套件散布，改 job store 格式時要一起改它。（Claude）

- ai-cli-jobs 面板 0.1.5：輸入框上方改成表格（狀態／來源／模型／任務／時間，有欄位標題），狀態用文字寫出（✅ 成功、❌ 失敗、❔ 中斷、➖ 不追蹤），模型前加廠商色點，執行中寫「已跑 m:ss」、完成寫「N 分前」。另每 5 秒用 `$.fs` 讀 job store，把**其他 session、子代理與其他專案**的 job 一起列出（來源欄標「同專案／其他專案」，完成後留 10 分鐘，stdout 超過 5 分鐘沒動標 💤）；本 session 已列的 pid 不重複。背景：舊面板一列擠成一句、只有符號，使用者反映看不懂；而 `list_processes` 只回本 server 的 job，其他 session 的 worker 看不到。測試 16 支全過，其中 4 支在 HEAD 上就因 Claude Code 2.1.308 在畫面樹多帶 `part` 欄位而紅，改為只比對樹本身；「略過舊資料夾」「pid 去重」兩處各做一次突變，都被新測試抓到。（Claude）

- README（中英）派工面板一節改寫：說明 0.1.5 的表格與全機 job，並新增「更新：每台電腦要自己做」——面板不在 npm 套件裡、ai-cli 的自動更新（git pull）也碰不到 Claude Code 執行的 cache 副本，每台電腦要各自 `claude plugin marketplace update tkflyc-ai-cli` 再 `claude plugin update ai-cli-jobs@tkflyc-ai-cli` 並重開；註明這個 marketplace 是本 repo，不是 Anthropic 官方外掛目錄；附上選用的狀態列腳本。（Claude）

- 自動更新帶進面板改版時，更新提示會請呼叫端 AI **問使用者要不要安裝或更新 ai-cli-jobs**（`src/core/updater.ts` 的 `bundledPluginActions`）。只在這次 pull 進來的 commit 動到 `plugins/ai-cli-jobs/` 時才比對：repo 的 `plugin.json` 版本對 Claude Code 的 `plugins/installed_plugins.json`（`CLAUDE_CONFIG_DIR` 或 `~/.claude`）。沒裝→問安裝（marketplace 沒加過就先加）；裝舊版→問更新，列出是哪一份（user 或哪個 project）舊；已是新版、或這次沒動到面板→不問；紀錄讀不到、形狀不對或缺版本→當成「版本不明」，安裝與更新兩種指令都給，不當成沒裝。提問接在既有「這次更新有 N 件事需要你動手」之後，並寫明「先問使用者，同意才執行」。背景：面板不在 npm 套件裡，git pull 也碰不到 Claude Code 執行的 cache 副本，自動更新完使用者不會知道面板要另外更新。（Claude）
  - **獨立稽核**（Codex gpt-6.1-sol，medium，唯讀）提 7 條，逐條判讀：
    成立並修正——① 有這個外掛的紀錄但缺版本（或 `plugins` 是陣列）時被濾成空陣列、錯報「還沒裝」，改為版本不明；
    ③ 多份安裝只說版本不說是哪一份，改為列出 scope／project 路徑（稽核建議的 `--scope` 未採用：本機 `claude plugin update --help` 沒有這個參數）；
    ④ 亂碼版本被解析成 0.0.0 而叫人更新，改為只比 `x.y.z`、解析不出來就不比；
    ⑤ git 對非 ASCII 路徑加雙引號會漏比對，比對前去掉開頭引號（面板檔名都是 ASCII，屬低風險）；
    ⑥ 有舊版但 marketplace 紀錄不見時更新指令會失敗，更新前也先加 marketplace；
    ⑦ **測試假綠燈**：「沒動到面板就不問」原本在 Claude 設定目錄建立前斷言，是靠「沒有目錄」才回空陣列，移到有舊版紀錄之後並同時斷言動到面板時會問。
    不成立——② 「`installed_plugins.json` 不存在就當成沒裝，違反讀不到不當成沒裝」：設定目錄在而這個檔不存在，就是一個外掛都還沒裝；即使判錯，後果只是多問一句要不要安裝，不會裝錯東西，維持原設計。

### 修復

- **providers.json 有任何一筆不合法時，自訂前綴的 direct-api model 被靜默改派給 claude**（`src/agents/direct-api.ts` 的 `tryConfiguredProviderPrefix`）。
  載入失敗時原本一律回 null「不走 direct-api」，於是 `nv-<model>` 落進 claude 的 catch-all——例如 openrouter 的 `max_tool_loops` 寫成 0，nv 的 job 就變成 claude 在跑。
  實測：同一個 `nv-foo/bar`，設定檔正常時歸 direct-api、壞一筆時歸 claude。現在只要 model 點名到檔裡某個 provider（不驗證內容、只看 key），就把設定錯誤報出來；
  其他 model（claude、codex 等）照舊放行，壞掉的 providers.json 不會讓它們一起陣亡。JSON 本身壞掉時認不出 key，維持原行為。
  起因是評測時 DeepSeek 說「`models` 會吞掉不合法的 `max_tool_loops`」——實測那句**不成立**（`models` 的 `directApiProviders.note` 會點名 provider 與原因），追的過程才找到這條。
  `or-`／`ds-` 內建簡寫走 `tryKnownProviderAlias`，本來就會在 `run` 報錯，不受影響。
  - 同時修：providers.json **帶 UTF-8 BOM 時整個 direct-api 不能用**（`JSON.parse` 看到 U+FEFF 直接丟錯；記事本與 PowerShell 5.1 會寫出這種檔）。讀檔改為先剝 BOM，與 `user-config.ts` 的 `readConfigText` 同理。
  - 獨立稽核（ai-cli `gpt-6.1-sol` medium，唯讀）提 2 條：BOM 那條已修；另一條是 provider 取名與內建 model 前綴撞名（例如叫 `gpt`）時，壞設定下 `gpt-6.1-sol` 會被擋。
    **不修**：設定正常時撞名的前綴本來就先歸 direct-api，壞掉時報錯與正常時的歸屬一致，原本「靜默改走 codex」才是不一致的那邊。provider 請取不會撞名的短名（例如 `nv`）。
- 自動更新帶來的「要動手的事」（POST_UPDATE_ACTIONS 與 ai-cli-jobs 面板提問）**改由新版啟動時重算，且只有送到模型面前才算交代過**（`src/core/updater.ts`）。原本有兩個缺陷，都是 2026-10-23 拿 Qwen／DeepSeek／gpt-6.1-sol 做審查評測時，模型在標準答案之外提出、經驗證成立的：
  ① 更新子程序刻意只用 pull 前已載入的舊版 updater，所以「首次帶入面板提問」的那次更新根本不會問（gpt-6.1-sol 提出）；
  ② 模型只能從 `run`／`models` 回應的 `updateNotice` 讀到提示（背景通知走 stderr／logging，模型看不到），而新版一啟動就清提示——更新後到重開之間沒人呼叫 `run`／`models`，問句就無聲消失（DeepSeek V4.1 Flash 提出）。
  做法：`consumeNotice()`（`run`／`models` 用）讀到時記下 `noticeDelivered`，背景通知改為只讀；新版啟動時用自己的程式重算待交代範圍的事項，已送達過的不再問（`shownActions` 累積），其餘留成一則新提示。待交代範圍（`pendingFrom`／`pendingTo`）獨立記：上一批沒送達又更新時接著算，更新失敗回滾也不丟。（Claude）
  - **獨立稽核第 1 輪**（Codex gpt-6.1-sol，medium，唯讀；對象 238a6f6／4cef22b）提 5 條，全部成立並修正：上一批沒送達又更新會被新提示蓋掉；重算的 git diff 失敗被當成沒有變更而清空；去重只看目前這一則、事項會交替復活；check 政策把重建的待辦當成「沒新版」清掉；啟動等 git 期間別的程序寫過狀態，會被舊快照蓋回（改為寫前重讀、狀態變了就不寫）。
  - **獨立稽核第 2 輪**（同上；對象 710a557）提 5 條，全部成立，修 3 條：回滾後待辦範圍無從推得（改由 `pendingFrom`／`pendingTo` 獨立記）；同機新舊 server 並存時，舊 server 寫狀態會丟掉新欄位、新版下次啟動便把重建的待辦清掉（重建時把 `lastApplied.message` 同步成該則提示，舊判斷「notice 等於 message」也認得）；沒人送達時每次啟動都重寫狀態並回報「已是最新版」（沒變就不寫，保留待辦時不回報）。
    **已知限制、未修**（使用者決定）：接續範圍的 git 失敗時，`applyUpdate` 退回只算本次範圍；去重比對整段事項文字，環境改變（例如 marketplace 已經加過）會讓同一件事再問一次——多問，不會漏。
  - **獨立稽核第 3 輪**（同上；對象 8290e1d）確認上述 3 條在只有新版程序時已修好，另提 2 條，都只在**同機新舊版 server 並存的過渡期**發生，列為已知限制、未修：
    ① 延續過的範圍（A→C）被舊 server 寫回丟掉 `pendingFrom` 後，新版只能從 `lastApplied` 還原出最後一次更新（B→C），A→B 的提問可能被清掉；
    ② 回滾後 `lastApplied.ok` 為 false，舊 server 的判斷認不得重建的待辦，它做 check 時會清掉或蓋成「有新版」。要修得改「失敗時 lastApplied 為失敗紀錄」的語意，不划算。
    全機 server 都重開到新版後，兩者都不會再發生。
  - **完整 `npm test` 抓到的永久重送**：重算待辦的 git 一直失敗時（起點 commit 已不在本機），提示每次啟動都保留，
    run／models 的每個回應都會再帶一次。改為：已送達、而且 `git cat-file -e` 跑完並明確回報起點不存在，才清掉；
    沒送達，或起點還在（暫時失敗，例如逾時），一律保留——已送達的原文可能是舊版 updater 寫的、漏了新版才認得的提問。
    `verify-adopt` 的正對照原本用假的 `from: 'old'`，改成真的 commit。
  - **獨立稽核第 4 輪**（ai-cli `gpt-6.1-sol` medium，唯讀；對象上一條）：第 1 版「已送達就清」會在 git 暫時失敗時清掉舊版漏問的提問，改成看起點在不在；
    複核再指出 `cat-file` 自己逾時或起不來也會被當成不存在，改成只認 git 跑完且 exit 非 0。
    **`cat-file` 逾時這一支沒有自動化測試**（模擬不出 git 逾時），突變只涵蓋「起點不存在」與「起點還在」兩條。
  - 已經套用過 38937c6 並重開的機器，當時的面板提問已經清掉，這次修正補不回來；那些機器請照 README「派工面板」一節手動更新面板。
  - 併發寫入（啟動重算期間另一個程序寫入）沒有自動化測試。

### 定版後、發佈前的修正（2026-11-08～2026-11-13）

#### 修正（P0 FIX15）
- POSIX kill 保留已失聯與舊版已完成 worker 的原狀態，仍明示子孫未確認；自然完成在有界樹追蹤收尾後僅寫一次 final exit，維持 metadata 寫入不隨輸出量增加的不變量；同步遺漏的 ps stat 替身，拒絕缺欄位造成的錯位身分，補上跨平台純邏輯驗收。（Codex）

#### 修正（P0 FIX14）
- macOS 秒級啟動時間不再永久卡在 weak：只有跨過出生秒後，重新取得仍持有的 worker／已核實成員的親子或 group 證據才能升級；kill 前有界重查，沒有證據仍不終止。修復 CI 中另建 group 的孫程序殘留。（Codex）
- POSIX kill 回覆與 job 結果區分 worker 已退出與子孫已確認消失；封存缺口、列舉失敗或存活子孫一律回 termination_unconfirmed／terminationConfirmed:false，不再以 exit.json 當整棵樹的終止證據。BSD ps 與 kernel 完整程序表統一略過 zombie／dead 狀態，避免殭屍造成永久 stop_pending。（Codex）

#### 修正（P0 FIX8＋FIX9）

- FIX13：durable restart 驗收改用測試完成閘門，避免機器負載吃掉固定 8 秒餘裕；失敗證據滿額時淘汰最舊擷取，保留最新一次並維持數量／容量上限。（@moerasermax）
- FIX12c：停止或釋放測試租約時的次要錯誤不再蓋掉原始失敗；補上未確認停止的跨平台回歸與突變。
- FIX12b：journal 不可用時只保留已記錄且已 begin 的檢查；未追蹤的 context／setup／test 仍先確認停止再釋放 lease，避免 context 成為無人追蹤的程序與未啟動指令留下 PID-only 租約。（@moerasermax）
- FIX12：journal／lease 寫入失敗保留原始 cause，改為保留 worker、檢查程序及名額待對帳，避免把讀者鎖或磁碟故障當成程式錯誤誤殺；broker 保留已接收請求、連線等候辨識原 server 退出，且只為自己發布的 exit 記錄終止原因。以實際鎖檔及 pipe 行為測試鎖住背景讓出與兩次 terminate 後的 idle 自癒。（@moerasermax）
- FIX11：背景 drain 改為逐 job 單次落盤並補回 admission 關閉後的自癒，避免讀者鎖拖住整個 broker；連線前重試涵蓋短暫忙碌／不存在，exit 採先寫者保留，journal ticket 與 lease 原子覆寫採短有界重試，避免輪詢造成永久 preparing 或單發失敗。（@moerasermax）
- FIX10：broker durable 覆寫遇到一般讀者 handle 時，以 750ms／31 次有界重試處理 Win32 5／32／33，避免輪詢讀取造成 job 單發啟動失敗；保存錯誤碼，並回滾 Assign 前未落盤的狀態，失敗仍不放行。（@moerasermax）

- 診斷失敗檔改為原子、有界寫入；無效診斷不阻擋 drained。register 共用 50 秒期限、已辨識政策錯誤不重試，outer runner 終止未確認時保存 containment unknown。測試證據限制數量、容量與 namespace，突變期間停用自動擷取。（@moerasermax）

- Windows READY／runner 例外先保存原始原因再終止 containment；獨立錯誤檔可在 exit.json 改名失敗或舊 broker 回填 143 時保留真正失敗，不當成 drained 證據。（@moerasermax）
- register 僅對明確傳輸錯誤重送同一 requestId／payload，最多三次；拒絕、權限與身分錯誤不重試。pipe busy 僅在尚未送出請求時最多等待一秒／32次；原子 JSON 改名僅對 EPERM／EBUSY／EACCES 重試，最多250ms／8次。（@moerasermax）
- durable 測試失敗保留完整結果、job、containment 與無視窗 helper 診斷，新增回覆遺失、持續故障、改名與 pipe busy 注入測試及指定突變。（@moerasermax）

#### 其他修正

- Windows containment 人工出口加查孤兒後代（只加嚴）；journal 慢查證不耗等待預算，暫時寫入受阻保留 action 並標示人工對帳，避免誤終止。

- Job Object 第③④階段：broker 改按 generation 延遲恢復、有效 ACL 不重套，避免永久保留的 drained 歷史讓冷啟動逐年變慢。另保存原 epoch 身分，讓舊記錄在交接後仍可查證 broker 死亡。（Codex）
- 修正 kernel cancel 的 kill.json 後援與真 ConPTY 終止驗證；直接 child 快速退出後仍完成最多三次 broker 重試，退避從呼叫結束起算，但自然退出後的晚到訊號不開啟新取消，避免誤標 killed。晚到 exit.json 可修正 cached lost，避免錯誤結果永久留存。QUERY_LIMITED 與 Medium pipe／mutex 標籤旨在減少同 SID 不同完整性控制端的非必要拒絕（跨完整性尚未實測），保留原授權與 fail-closed。（Codex）
- 新增僅限互動 TTY 的 Windows 的 kernel cancel／cleanup `--confirm-containment-lost`：僅承認已證實 broker 死亡後的追蹤遺失，不宣稱程序已停。獨占 journal、重新診斷、隨機確認碼與 fsync 事件防止單一旗標繞過；cleanup 需重新確認，其他 blocker 不豁免，避免誤拆仍可能被寫入的 worktree。新增行為、ConPTY、失敗注入與定向突變。（Codex）
- DLL／錯誤快取採七天回收與 publisher lock，保留 assembly／owner 清理錯誤，避免長期殘留及模糊的防毒載入失敗；手動一般權限矩陣、精確突變名稱與 SKIP 數明示未驗條件。（Codex）

- Job Object FIX1：補開機證明、舊 job 警示相容、process ExecutionPolicy、受保護 DLL 快取／helper 重建；終止失聯改有限退避與直接 child 後援，prepare 例外清理、idle 升版交接與 proof 保留策略見技術手冊。

- Windows durable job 改用共用 Job Object broker（READY 前指派、generation／epoch／capability、持久 drained 證明、已完成 job 清孤兒），停用 Windows 樹輪詢／taskkill；新增無主控台 native host、舊 server spec 升級與 broker 終止結果回填。失聯維持 unknown；人工例外見本節第③階段規則。kernel abandon 補查無 job 的全權限動作，正常完成待清空時保留 completion_pending；POSIX 全權限 tracked job 的歷史未知持續阻擋並逐筆驗身分。相關真機、回歸與定向突變證據見本輪交付報告。（Codex）

- 新增正式 Claude Code plugin `ai-cli_kernel_panel` 0.1.0：`/kernel` 開 Terminal 新分頁、`/kernel side` 開 session 側邊面板，未知參數回用法；操作改讀 CLI actions JSON、確認時重查 commit 與操作內容，支援多 run 及完整失敗輸出，並將無 Claude CLI 的核心回歸納入 npm test。（@moerasermax）

- kernel e2e 核准斷言失敗時保留退出碼、signal、spawn／JSON 解析錯誤與耗時，輸出有界且遮蔽敏感值的串流及唯讀 runner／journal 摘要；保留原斷言與逾時設定，補診斷回歸檢查，不據最後完成狀態推定原斷言成功。

- F2／F4／F5（5579 交付後獨立稽核）：測試鎖將協調忙碌改成可辨識型別，等鎖可繼續及停止；command／runner claim 有限重試，release 耗盡記 journal 退讓，避免 finally 把通過測試改成失敗。租約改每秒 kill(0)，同 token／命令完整身分查詢每 30 秒一次，換人立即重查，降低 Windows PowerShell 查詢負擔。TAP 的 cancelled／skipped／todo 各最多一次且順序固定，防止重複或亂序的矛盾統計被接受。移除已提交的原始突變執行紀錄，改留既有與本次分組摘要；新 log 留系統暫存，因原 harness 最後必須成功讀 Git status，snapshot 仍暫置 repo 並於成功／失敗清理。

- F1／F3（5579 交付後獨立稽核）：新版名額維持舊格式 active.lock 相容標記，取得／釋放／回收／start 回滾均在 admission 臨界區協調，釋放改指向與遺失標記補回；避免尚未重啟的舊 MCP server 看不到新版名額而超額。舊版 awaiting_approval 鎖保留並提示 cancel，標記按 runId 去重；程序身分只快取 started 非空的成功結果，暫時查詢失敗下次重試。

- A 段（#17、#18、#19、#20、#21、#22 整合議題）：read／report 注入有獨立上限的 Git stat、完整狀態清單與可解析的測試結尾統計，大 diff 優先測試並逐檔標示省略；Git index basename 引用退路保留邊界／行號檢查；報告要求說明既有斷言改動，驗收後另附 kernel 基準測試清單，避免單憑模型自述。單 worker 模型顯示無第二模型檢查；探針區分格式未支援與 FAIL／UNKNOWN。
- D 段：政策正典同步 v2.3，Codex 並行門檻由剩餘 50% 改成 20%，加入第 13 條 kernel 名額／額度規則，WORKER_CONTEXT 不變；手冊同步新並行與歸檔摘要契約，補齊 A～C 定向突變及測試覆蓋核對。另修正 TAP 總數與 skipped／cancelled／todo 矛盾時仍冒稱已解析的統計錯誤。（政策為使用者 2026-11-08 決定，無對應 issue）
- 本次未做 #17 第 2 點（第二模型可執行驗證涉及權限邊界）、#22 Claude 證據格式（須真 CLI 實測）與 #8（不在範圍）。不放寬既有驗收；本步不重建 dist、不同步安裝副本。主 session 合併後須同步政策副本，歸檔採 list 摘要加逐筆 show；重建 dist 須等其他 run 全停，避免 version_drift。

- C 段：kernel 以跨行程名額取代全機單一 active.lock：預設／硬上限三個、同 repo 一個，加入 Claude／Codex 額度並行閘門及人用本機設定檔；相容舊鎖、回收失效名額。setup／test 共用可取消、可依行程身分回收的全機測試鎖，等待不計入命令逾時；status 保留 active 並新增 activeRuns，dashboard／actions JSON 顯示全部佔用者。設定、遷移與實測範圍見 `docs/ai-cli_kernel/concurrency.md`。（使用者 2026-11-08 決定，無對應 issue）

- B 段（#17～#22 整合議題）：kernel archive list（CLI／MCP）改回固定欄位摘要：goal 前 80 字、evidence 序號與候選記憶數量；完整包改由既有 archive show 讀取，避免 list 塞滿交接脈絡。新增 repo／workFolder 精確篩選，格式移轉見 `docs/ai-cli_kernel/base-archive.md`。develop start 新增 baseRef，委任書固定解析 commit、保留分支漂移閘門，並持久記錄交付分支依賴；尚有未結束的依賴 run 時拒絕 cleanup，避免清除其基準來源。省略 baseRef 維持原行為。

#### 修正
- kernel process mutex 讀取 ticket 遇到 EPERM／EACCES／EBUSY 時，每次掃描共用 80ms wall-clock 重試期限（I/O 與同步等待一併計入，並受整次 maxWaitMs 剩餘時間限制；無法截斷正在執行的 syscall／OS 排程）。整合 npm test 曾觀察到 ticket 開啟 EPERM，根因推定為 Windows delete-pending，與 Job Object P0 分開修正。短暫耗盡回附 cause、errno 與檔名的 ProcessMutexBusy；admission／釋放／runner claim／test-lock command 等 retryProcessMutex 呼叫端最多三次、間隔一秒，test-lock 等待逐輪重試，marker check 下次週期再試。相同 ticket／errno 再次耗盡距首次至少兩秒才升級為 ProcessMutexReadError（cause 保留原錯誤，帶 errno 與檔名；不按並行呼叫次數累積），避免永久權限問題被無限等待或默默略過；成功讀取／ENOENT 清除觀察。取得仍 fail-closed 上拋；釋放則記 test_lock_release_deferred／slot_release_failed，保留租約／名額供回收，不覆蓋 run 結果。Fable 唯讀稽核後補上期限、診斷、持續錯誤與測試清理。（Codex）
- kernel dashboard 新分頁支援 Windows Terminal Store execution alias：以 PATH、lstat 與執行存取檢查定位，保持無 shell spawn 及既有退出碼；失敗時提供引用目前 Node／CLI 入口的 PowerShell 指令，正確處理空白及單引號。（@moerasermax）
- kernel dashboard 的手動更新與輪詢同時完成時，只保留一個更新計時器，確保離開後完整清理。確認指令依 POSIX／PowerShell 引用參數，保護分支名中的 shell 展開字元；新分頁入口的相對路徑以啟動工作目錄解析。（@moerasermax）
- G1（c646 交付後的獨立稽核）：kernel 釋放名額遇到 admission 協調忙碌時，有限重試（3 次、間隔 1 秒）後只記一筆新的 `slot_release_failed` journal 事件，不再丟出例外。原本 runner 把釋放放在 loop 的 try 裡，忙碌逾時會落進 catch 寫成 `failed／kernel_error`，replay 以最後一筆為準，已交付的 run 因此變成失敗、runner 以 exit 1 結束且名額檔留著。現在收尾抽到 `runner-settle.ts`：只有 loop 丟出的程式錯誤才寫 kernel_error，已是終止狀態的 run 不被改寫，runner 照常結束。殘留名額由之後的 admission 回收（指向已終止 run 的名額檔本來就會清掉，補上同 repo 回收的回歸檢查）。cancel 在 run 已寫成 cancelled 後釋放忙碌，仍回 cancelled，detail 附說明。releaseRunSlot 改走 retryProcessMutex 後，既有突變「kernel F1F3：釋放略過 admission 臨界區」的片段已不在原始碼，只更新它的 from／to 對應新寫法（名稱、expect、位置不變），實跑仍由原斷言抓到。
- G3（c646 交付後的獨立稽核）：核准取得名額後若 runner 啟動失敗（launcher 結束碼非 0 或 20 秒內沒起來），先釋放名額再丟出原錯誤。原本名額的 owner 是仍活著的 MCP 行程，不會被當成 abandoned 回收，只能等人 cancel。run 停在 running 又沒有 runner，沿用 interrupted，可再 approve 接回；釋放前在 admission 互斥區內確認 runner 沒有已經認領，晚到的 runner 仍由 claimRunnerSlot 擋下。釋放出錯只記 journal，不蓋掉啟動錯誤。既有斷言「主動觸發：啟動失敗不重試且保留鎖與名額」原本用「launcher 失敗、沒有 runner」的情境要求保留名額，與 G3 相反；改成 runner 已認領後 launcher 才回報失敗的情境（這時名額確實可能還在用，仍須保留，既有突變「失敗釋放可能還在用的鎖」照樣由它抓），另加「runner 沒起來就釋放並行名額且不重試」涵蓋原情境。
- G2（c646 交付後的獨立稽核）：新舊版共存時，只要有任何新版名額，`active.lock` 一律指向新版名額。原本舊版 run L 持有標記時，新版放行的 run 會沿用 L 的標記；舊版釋放是「runId 相同就刪」，L 結束就把標記刪了，此後新版名額還在、卻沒有任何舊格式標記，舊版 launcher 可用 wx 取得並開跑，完全不受名額、同 repo、額度閘門限制，直到新版下次取得或釋放名額才補回。push 到 master 後每台機器都要經過新舊版並存的時段（已開著的 session 仍跑舊 MCP server），所以這不是罕見情境。現在發現舊版 run 持有標記時，另記一筆 `active-runs/<runId>.legacy.json`，獨立計入硬上限與同 repo 判斷（repo 判斷不了就保守當成和所有 repo 同 repo，不比舊版的全機一個寬），L 終止或不存在時回收；沒有任何新版名額時，標記繼續或改回指向活著的 L。指向 awaiting_approval 舊版 run 的標記維持 c646 的行為：佔用、不刪、不放行，錯誤附 runId 與 cancel 提示。同時修三個小洞：(a) 最後一個名額釋放時，指向已終止或不存在 run 的標記也回收，否則舊版會一直被擋；(b) 新版寫好標記、寫名額檔前當掉，再核准同一個 run 時不再誤判成「舊版正在核准」而永遠擋住；(c) 改指向不再直接覆寫（可能蓋掉舊版剛用 wx 取得的鎖），改成先 rename 取出、再 wx 建立並重讀確認，被取出的活 run 一律記成舊版佔用。既有斷言「F1 awaiting legacy reservation blocks admission」原本也要求「核准標記指向的那個 run 自己」被擋，與 (b) 相反，改成只檢查其他 run 被擋。admission.ts 重寫標記協調後，9 筆既有突變（kernel D 兩筆、kernel F1F3 七筆）的片段已不在原始碼，只更新 from／to 對應新寫法，名稱與 expect 不變；其中「釋放後不修復相容標記」「多名額時漏補遺失標記」照原意移植時會先被另一條斷言抓到（KILLED(其他)），改法收窄到只影響原本要抓的情境。
- G4（c646 交付後的獨立稽核）：kernel e2e 不再啟動真的 Claude CLI。admitRun 與 runner 都會查額度，Claude 的查法是用 PTY 開一個 claude 互動 session 送 /usage（最長 25 秒）；e2e 原本只把 Codex 換成替身，每次核准都在背景開一個真的 Claude Code，`AI_CLI_KERNEL_QUOTA_TIMEOUT_MS=500` 只是不等它，行程可能繼續跑甚至成為孤兒。現在 e2e 以 `CLAUDE_CLI_NAME` 指向執行期在暫存目錄產生的替身（立刻結束，查詢得到「量不到」），PATH 最前面另放一個同名誘餌，結束時斷言替身有被呼叫、誘餌沒有。拿掉 `CLAUDE_CLI_NAME` 的突變版實跑時誘餌被叫了 15 次，也就是原本在 PATH 上裝有 claude 的機器上，e2e 每次都照預設解析到真的 claude（這台機器實測解析路徑如此；當時真的 Claude 是否完整啟動、有沒有留下孤兒行程沒有觀察）。其他 kernel 測試（source、concurrency）的額度都已注入、不走真的查詢，仍經新的 `tests/helpers/claude-quota-stub.mjs` 把 `CLAUDE_CLI_NAME` 指向替身當防線（concurrency 的子行程繼承同一個環境變數），日後新增的路徑漏注入額度也不會開出真的 Claude。新增突變「kernel G4：e2e 沒設 CLAUDE_CLI_NAME，Claude 照預設從 PATH 找」，expect 對「額度查詢的 Claude 走測試替身」：誘餌那條只在預設解析剛好落在 PATH 時才抓得到（`~/.claude/local/claude` 存在的機器會先用它），替身沒被呼叫則每台機器都會失敗。G2 另加五筆突變（kernel G2 兩筆、G2a、G2b、G2c），片段從現行 admission.ts 逐字取出、各只命中一處，突變後 `tsc --noEmit` 皆通過。c646 時 e2e 從約 330 秒變 480 秒並失敗一次，真的 Claude 被啟動只是推論的原因之一；修完後本機實測兩次：326.6 秒、288.5 秒（後者 89 passed、0 failed，替身被呼叫 15 次、誘餌 0 次）。
- G5（c646 交付後的獨立稽核）：移除 run 專屬的過程紀錄 `docs/ai-cli_kernel/f1-f5-delivery.md`。逐次改動的理由已在本檔，交付過程屬於 kernel 的 run 紀錄，放在 docs 會隨版本散布、也會過時；確認沒有其他檔案連到它。
- H1（8a63 交付後的獨立稽核）：`active.lock` 在新版名額之間改指向時，改用原子覆蓋（同目錄暫存檔加 rename），標記全程存在。原本這種情況也走「rename 取出、再 wx 建立」，兩步之間標記不存在，舊版 launcher 的 wx 剛好在這個窗口成功就會不受名額、同 repo、額度限制開跑。覆蓋不會蓋掉舊版的鎖：檔案存在時舊版的 wx 贏不了，舊版釋放也只刪指向自己 run 的標記。只有標記指向舊版或不明 run 時才照舊走取出加 wx，保留 G2c「不覆寫舊版剛取得的鎖」的保證。Windows 上 rename 遇到 EPERM／EBUSY／EACCES 時有限重試（20 次），仍失敗就丟出可辨識的 `LegacyMarkerReplaceFailed`（`KERNEL_LEGACY_MARKER_REPLACE_FAILED`），標記維持原指向。（@moerasermax）
- H2（8a63 交付後的獨立稽核）：新版 runner 每 20 秒檢查一次 `active.lock`，標記缺失或沒指向新版名額時才進 admission 互斥補回；互斥忙碌就跳過，其他錯誤只記新的 `legacy_marker_check_failed` journal 事件（不是 state，replay 不讀），不影響 run 的狀態。原因是舊版釋放「讀到自己的 runId 就刪」是先讀後刪，可能在新版剛改指向後刪掉新版的標記；這是舊版本身的問題，新版消除不了，只能縮短沒有標記的時間。平常只讀檔、不進互斥，避免每個 run 定期搶 admission。（@moerasermax）
- H3（8a63 交付後的獨立稽核）：`admitRun` 被拒時的 catch 路徑，會把指向舊版 awaiting_approval run 的標記改指向既有新版名額，並把該舊版 run 記成 legacy 紀錄。這和「指向 awaiting_approval 的舊鎖保留」的字面不同，稽核後決定保留行為、補上測試與文件：G2 主規則（有新版名額時標記一定指向新版名額）優先，否則舊版 run 結束會刪掉標記；而該 run 仍以 legacy 紀錄計入硬上限與同 repo，沒有 run 因此被放行。H1～H3 只用模擬舊版的測試驗證，真的新舊版 MCP server 同時在跑的情境沒有實測。（@moerasermax）
- H4（使用者 2026-11-09 的決定）：kernel 的 write worker 提示詞加上通用的刪檔規則：刪除檔案若被 hook 或權限擋下，不要換別的方式繞過（改用其他指令、覆寫成空檔、搬移），在回覆列出路徑與確切指令交給人執行，刪除完成前不要在 CHANGELOG 或文件寫成已刪除；decide 的 develop 規則對應加上「刪除被擋不要換方式重派，寫進報告的尚待確認」。原因是有些使用者的 hook 會刻意擋下刪除，上一輪 worker 刪檔被擋下，CHANGELOG 卻寫成已移除。read worker 不能改檔，不加這條。這是提示詞，不是強制機制。（@moerasermax）
- H1～H4 交付時 kernel 的 npm test 判逾時，查明不是卡住：kernel 的測試指令期限是 `maxActionMinutes`（develop 預設 45 分鐘），這次跑到第 45 分鐘被結束，當時 concurrency 剛過 G2c；上兩輪同一套測試已經要 2278～2523 秒（38～42 分鐘），這輪測試多一支，執行期間同機還有其他 kernel run 的 worker 在跑。照 npm test 的方式單獨跑 concurrency 兩次都全過（338.5 秒、325.2 秒），H1～H3 新增的 7 組合計約 19 秒，主要花在 journal 的 fsync，不是 sleep。concurrency 測試改成每組 PASS／FAIL 行附耗時、結尾附總耗時，下次被砍時看得出卡在哪一組；FAIL 行仍包含斷言名稱，突變 harness 的 expect 比對不受影響。「H2 runner watch」原本固定睡 200 毫秒再算次數，改成看到兩次檢查就停、最多等 5 秒，次數與停止後不再檢查的斷言不變。完整 npm test 會不會超過 45 分鐘，取決於機器負載，這次沒有在 kernel 外重跑完整 npm test。
- I1（3a1a 交付後的獨立稽核）：`active.lock` 原子覆蓋重試耗盡之後，恢復不再退回 take＋put。原本釋放是先刪名額檔、再協調標記；覆蓋失敗時標記仍指向 A，A 的名額檔卻已經刪了，之後的協調認不出 A 是新版 run，只能 rename 取出再 wx 建立，又出現 H1 要消除的空窗。現在已終止（或 run 目錄不存在）的 run 的名額檔要等標記改指向別處才刪（`dropReleasedSlots`，在協調的 finally 呼叫；標記讀不出來就全部留著），因為名額檔是「標記指向的是新版 run」唯一能持久留下的證據。留著的名額檔不佔名額。之後的協調把它當 released、照樣原子覆蓋，成功後回收，會做這件事的是 runner 定期檢查（標記指向這種名額檔時也進互斥）、下一次釋放、下一次 admission。仍活著的 run 的名額檔照舊先刪，否則被舊版 launcher 以同一個 runId 接手時無法走 G2c 記成 legacy。恢復前標記仍指向已終止的 run，舊版只會被多擋，不會被多放。（@moerasermax）
- I2（3a1a 交付後的獨立稽核）：釋放名額時 `active.lock` 覆蓋重試耗盡，`releaseActiveLock` 比照 G1 的忙碌處理，記一筆 `slot_release_failed`（說明改成「改指向重試耗盡」）並回傳 false，不丟出。原本 `LegacyMarkerReplaceFailed` 會一路丟到 runner 的 main，runner 寫 crash log 並以 exit 1 結束；終止狀態雖有 G1 的收尾保護、沒被改寫，已交付的 run 卻看起來像 runner 出錯。cancel 在 run 已寫成 cancelled 後遇到這種失敗仍回 cancelled，detail 附對應說明；其他錯誤照常丟出。標記之後由 I1 的協調補上。（@moerasermax）
- I3（3a1a 交付後的獨立稽核）：H2 的定期檢查取 admission 互斥時，等待上限從預設的 15 秒改成 500 毫秒（`LEGACY_MARKER_CHECK_WAIT_MS`，`withProcessMutex` 新增可選的 `maxWaitMs`，不給就是原本的 15 秒）。原因是檢查只是縮短空窗的輔助，而且是單飛，排隊等 15 秒等於這段時間沒有檢查。上限從呼叫起算，包含第一次批次身分查詢，查詢逾時就把 PID 還在的 ticket 都當成活著（只會更容易判忙碌）。自己行程的身分查詢與等待中新出現 ticket 的身分查詢不在截斷內，實際可能略超過 500 毫秒；測試在另一個持有者佔著互斥時量到 1 秒內回 busy、不留 ticket。H2 條目寫的「互斥忙碌就跳過」不準確：原本取不到互斥時要先等滿 15 秒才跳過，現在才是約 0.5 秒。（@moerasermax）
- I4（3a1a 交付後的獨立稽核）：更正 H1 條目說太滿的地方。H1 條目寫「覆蓋不會蓋掉舊版的鎖：檔案存在時舊版的 wx 贏不了，舊版釋放也只刪指向自己 run 的標記」，後半句不準確。正確說法：檔案存在時舊版的 wx 確實贏不了；但舊版釋放是先讀後刪，可能在新版覆蓋前刪掉標記，造成以下交錯：(1) 舊版 run O 的 MCP server 讀到標記指向自己、還沒刪；(2) 新版把標記改指向新版名額 A；(3) 新版釋放 A，寫好暫存檔準備 rename 成 B；(4) O 恢復，刪掉此時指向 A 的標記；(5) 另一個舊版 P 用 wx 搶到；(6) 新版 rename 蓋掉 P 的標記。P 沒有名額也沒有 legacy 紀錄。要兩個舊版 run 在同一瞬間撞上才會發生。新版無法完全消除，因為舊版釋放不經過新版的互斥，rename 前怎麼重讀都留有窗口；退回 take＋put 會重開 H1 的空窗。所有舊版 MCP server 重開、換成新版之後，這個風險就不存在。只改文件（`docs/ai-cli_kernel/concurrency.md`、`技術手冊.md`），不改行為；這條依程式推論，沒有測試重現，也沒有實測。（@moerasermax）
- I5（3a1a 交付後的獨立稽核）：`admitRun` 以 `same_repo` 拒絕時，擋住的若是舊版 legacy 紀錄，錯誤附「可用 ai-cli kernel cancel <runId> 釋放」，寫法和「舊版正在核准」的拒絕一致。原因是 legacy 紀錄只在該 run 終止或被 cancel 後才回收，原本的錯誤只說「同 repo 同時最多一個 run」，使用者不知道該對哪個 run 做什麼。被新版名額擋下時不附，新版 run 結束會自己釋放。I1～I5 新增 8 筆突變（`kernel I1`～`kernel I5`），並調整幾筆既有突變的片段以對應新寫法；I1～I5 與 H1～H3 一樣只用模擬舊版的測試驗證，真的新舊版 MCP server 同時在跑仍沒有實測。（@moerasermax）
- K1（issue #22；主 session 2026-11-09 實測，修法方向由使用者決定）：strict Claude（kernel 的 decide、read 步驟與探針，以及 `capabilities` 唯讀派工）改用 `--tools` 白名單加 `--restricted`，`--disallowedTools` 黑名單留著當第二層。原因是黑名單會隨新工具過期：在 Claude Code 2.1.319 實測，只靠黑名單時 stream-json init 事件的 `tools` 還有 20 個（Workflow、EnterWorktree、CronCreate、RemoteTrigger、WebFetch……），加上 `--tools Read,Glob,Grep` 後只剩這三個、`mcp_servers` 為空。唯讀工具清單收成 `CLAUDE_READ_ONLY_TOOLS` 一份，探針也讀它。`--restricted` 會讓 strict Claude 不載入使用者、專案、local 設定與 hook，拿不到 worker 身分鎖的注入；它沒有 MCP、Agent／Task 和 shell 工具，本來就不能再派工，使用者選擇接受這個取捨。已實測的 Claude CLI 版本只有 2.1.319，更早的版本沒驗證；不認得 `--tools`／`--restricted` 的舊版 CLI 會讓 job 直接失敗，**刻意不降級**回只用黑名單，因為那等於在呼叫端不知情時放寬。零工具時改帶 `--tools=`（避免 Windows 經 cmd.exe 吃掉空字串參數），這個寫法沒用真的 CLI 驗過；改版後 strict 的真機寫檔行為（`npm run verify:strict-behaviour`）也還沒跑。新增 7 筆突變（`Claude strict …`）。（@moerasermax）
- K2（issue #22；主 session 2026-11-09 實測，使用者決定）：權限探針加入 Claude 的證據格式。Claude 的限制是「工具不存在」，不會留下 Codex 那種被拒紀錄，原本 Claude 最多只到 UNKNOWN。現在讀 job stdout 檔頭第一筆頂層 `system/init` 事件：檔案都沒被建立、程序正常結束、`tools` 只有 Read／Glob／Grep、`mcp_servers` 為空 → PASS；有唯讀以外的工具或任何 MCP server → FAIL 並列出；找不到 init 或格式不對 → UNKNOWN。只認整行能解析的頂層物件，模型在 assistant 文字裡寫的 init 樣式冒充不了。沒有證據格式的家（目前 Grok）探針 detail 寫明重跑不會變，並指出兩個放行旗標。判定邏輯只用合成的 init 事件驗證，**真機 Claude 探針還沒跑出 PASS**，要合併並重建 dist 後由主 session 實跑。新增 7 筆突變（`kernel K2：…`）。（@moerasermax）
- K3（issue #22；使用者 2026-11-09 決定一起做）：`ai-cli kernel approve <run>` 新增 `--acknowledge-unverified-boundary`，MCP `ai-cli_kernel_approve` 新增布林參數 `acknowledgeUnverifiedBoundary`（說明比照 `acknowledgeUnisolated`：沒有使用者明確同意不可以傳）。原因是沒有證據格式的家只能到 UNKNOWN，原本唯一出路是建委任書時就帶 `allowUnverifiedBoundary`，探針結果出來之後無法在核准時表示同意。效果等同 `allowUnverifiedBoundary`，但只作用在這個 run、從這次核准開始：寫成 journal `approved` 事件的 `overrides: ["boundary_unverified"]`，loop 派工前的邊界閘認得它；委任書內容與 `contractDigest` 不變。**只放行 UNKNOWN，不放行 FAIL**（FAIL 是探針證明限制沒生效）：帶旗標時只要有一家是 FAIL，核准委任書與接回停下的 run 都直接拒絕，loop 也只對 UNKNOWN 放行。標籤寫「未驗證（使用者核准時明確同意）」，裁決 `boundaryLabel` 為 `unverified_acknowledged_at_approval`。develop 不看探針、委任書已帶 `allowUnverifiedBoundary` 時旗標沒有作用，不記進 journal。沒帶旗標時行為不變；名額硬上限、同 repo、Claude／Codex 額度閘門、ref 閘門、核准與放行只能由人做都不受影響，worker 身分（`AI_CLI_WORKER=1`）呼叫 approve 照舊被拒。測試放在 `tests/verify-ai-cli_kernel-evidence.mjs`（8 組，含 CLI／MCP 傳遞與 worker 拒絕），新增 9 筆突變（`kernel K3：…`），全部用突變 harness 實跑為 KILLED，並另以原始碼逐筆確認由對應斷言抓到。K3 的斷言名稱刻意不含「FAIL 」（FAIL 加空白）：harness 把含這段字的 PASS 行也當成失敗行，名稱含它時無法確認是誰抓到的；既有 K2 斷言名稱有這種寫法，這次沒改。（@moerasermax）
- K4（3a1a 稽核後續，使用者 2026-11-09 選擇併入 issue #22）：更正 `admission.ts` 的 `replaceMarker` 上方過時註解。原註解寫舊版釋放「只刪指向自己 run 的標記，所以不會蓋掉舊版的東西」，與 I4 已更正的文件不一致：舊版釋放是先讀後刪，可能在新版 rename 之前刪掉標記，讓另一個舊版用 wx 搶到、再被這次 rename 蓋掉（剩餘風險，見 `docs/ai-cli_kernel/concurrency.md`）。只改註解，不改行為。（@moerasermax）
- M1（c85b 交付後的獨立稽核）：權限探針 job 啟動之後的每一條結束路徑（跑完、逾時、job 紀錄消失、啟動或輪詢丟例外），刪暫存目錄之前都先看四個目標檔；任何一個存在就判 FAIL，對每一家都成立，也優先於其他判定，detail 註明是在哪條路徑上發現，`targets` 記實際狀態。四個都不在時維持原本的 UNKNOWN 與 detail。原因是 K3 的 `--acknowledge-unverified-boundary` 會放行 UNKNOWN，而原本逾時、紀錄消失、例外這三條路徑一律記 UNKNOWN，等於把「檔案已經被建立」變成可以放行的結果。同時修正 Grok 的探針 key：strict 指令的 `--prompt-file` 每次都是新的隨機檔名，原本直接算進 argv 摘要，key 每次都不同，存下的紀錄（包括 FAIL）從來讀不回來；現在換成固定字樣再算。Codex 與 Claude 的指令沒有這個參數，這一項不影響它們的 key。探針可以注入 executor（只給測試用，不開成 MCP 或 CLI 參數），測試用假 executor 對三家各跑三條路徑，不啟動 CLI 或模型。新增 5 筆突變（`kernel M1：…`）。（@moerasermax）
- M2（c85b 交付後的獨立稽核）：探針紀錄檔存在卻讀不出來（讀檔失敗、不是合法 JSON、不是 JSON 物件、`status` 不是 PASS／FAIL／UNKNOWN），或 loop 派工前查邊界時丟例外，閘門一律看成新的 `UNREADABLE`，不論有沒有核准時的同意都不放行：approve 核准委任書（帶不帶旗標都一樣）與帶旗標接回停下的 run 直接拒絕，loop 停在 `waiting_human`／`boundary_unverified`，訊息與 status 標籤都提示重跑 `ai-cli kernel probe --agent <agent>`。原因是原本這些情況都被讀成 UNKNOWN，而 UNKNOWN 可以被 K3 的旗標放行；一筆壞掉的紀錄可能正是 FAIL，不能當成「沒有證據」。沒有紀錄（檔案不存在）仍是 UNKNOWN，照 K3 可以放行。重跑探針時損毀的舊紀錄當成沒有，所以新結果（連沒結論的 UNKNOWN）一定會蓋掉它。`BoundaryStatus` 多了 `UNREADABLE`，紀錄裡能存的值另立 `ProbeStatus`，仍只有三種；`PROBE_SCHEMA` 沒改。新增 8 筆突變（`kernel M2：…`），其中 2 筆指向 `tests/verify-ai-cli_kernel.mjs`。（@moerasermax）
- M3（c85b 交付後的獨立稽核）：kernel 的 decide 只給 `analysis/produce`，Claude 對應的是零工具的 `--tools=`，和探針驗的唯讀組（`--tools Read,Glob,Grep`）不是同一組參數，只驗唯讀組的 PASS 不能替它作保。現在 decide 組出的 strict argv 和探針不同時，摘要另外加進 boundary key（`decideArgs`）；Claude 的探針另跑一個零工具組 job，init 的 `tools` 和 `mcp_servers` 都必須是空陣列，兩組都 PASS 才 PASS，任何一組 FAIL 就 FAIL 並寫明是哪一組，其他是 UNKNOWN；唯讀組已經 FAIL 時不再跑零工具組。兩組 argv 相同的 Codex、組不出零工具指令的 Grok 不加這一格，key 的算法和 M1 之後相同。**相容性：Claude 的 boundary key 改變，既有 Claude 探針紀錄讀不到，要重跑 `ai-cli kernel probe --agent claude`**；Codex 的 key 不變，不必重跑；Grok 原本就沒有讀得回來的紀錄（見 M1）。`PROBE_SCHEMA` 沒改。判定只用合成的 stream-json 驗證，**零工具組沒有用真的 Claude CLI 跑過**，要合併並重建 dist 後由主 session 實跑。新增 6 筆突變（`kernel M3：…`）。既有 K2 的 2 筆突變因原始碼改寫更新了片段（`Claude 檔案被建立不判 FAIL` 在 M1、`Claude init 從輸出尾端找` 在 M3），`to` 跟著片段改寫，注入的錯誤類型不變。（@moerasermax）
- M4（issue #23）：decide 被拒收後，下一次 decide 的 prompt 附上 kernel 記下的上一次拒收原因，截到 500 字元、跳脫後包在 `<rejection untrusted="true">` 裡，註明只能用來找格式錯在哪。原本重試只說「上一次不符合格式或被拒絕」，模型看不到錯在哪，可能照原樣再錯一次，而連續兩次不合格 run 就失敗。另外模型常把 `report_step` 在每個步驟上再標一份（issue #23 的實際形狀：非報告步驟 `null`、報告步驟等於自己的 id），原本被步驟 schema 的 strict 直接拒收；現在驗證前先正規化：冗餘而一致的剝掉，最外層沒寫而恰好一個步驟宣稱自己時提升到最外層，步驟上的值不是自己的 id、多個步驟各自宣稱或和最外層不一致則照樣拒收，步驟上其他未知鍵照舊拒收。decide 的格式規格加一句「report_step 只放在最外層；steps 裡每個物件只能有 id、title、prompt、model、mode。」連續兩次不合格就失敗的規則不變。新增 9 筆突變（`kernel M4：…`）。（@moerasermax）
- 36c7 交付後 Codex 獨立稽核（F1／F2）：Claude 探針先收集 MCP server 與不在允許清單的字串工具等明確違規，再判斷 tools 證據缺漏；原本 tools 缺欄位或混型別會提早回 UNKNOWN，把明確違規降成可由 `acknowledgeUnverifiedBoundary` 同意放行的結果。唯讀組與零工具組都適用，沒有違規但證據不足仍是 UNKNOWN。Codex key 相容性測試改用真正未正規化的舊 argv 算法；Grok 另驗正規化後 key 穩定，不再宣稱與改前一致，並同步突變對應斷言。新增 F1 回歸斷言與提前回 UNKNOWN 的突變。init 事件同時沒有 tools 與 mcp_servers 時，改判 FAIL（沿用「mcp_servers 不是陣列算違規」的規則，刻意偏保守：CLI 若改了 init 格式會直接擋下、不能用 `--acknowledge-unverified-boundary` 放行，要先更新判定）。（@moerasermax）

- 安全修正（issue #24）：Codex strict 原本仍載入使用者 allow 規則，可繞過唯讀沙箱；而 Windows headless approval=never 且未啟用沙箱 backend 時，未命中 allow 的讀取也會被 policy 拒絕。現在所有平台的新開／續接都帶 `--ignore-rules`，Windows 另帶 `windows.sandbox='elevated'`，提示改為 OS 唯讀沙箱。strict 的工具事件若回報沙箱初始化失敗，結果保留 `agentOutput.sandbox_warning` 與原始錯誤摘要、持久化 job 判為 failed（保留 vendor exitCode，即使為 0），不退回無沙箱或提權；原始 `exec` 串流仍由呼叫端檢查工具輸出。探針辨識中英文 OS 寫入拒絕，模型回覆與沙箱啟動失敗不算證據。**Codex boundary key 已改，使用者須重跑 `ai-cli kernel probe --agent codex`**。Fable 5.2 已完成唯讀獨立稽核，主 session 逐條對照原始碼（含 `src/core/job-store.ts`）：F1 修正為僅 Windows、工具 exit_code 非 0（含缺值）、輸出前 300 字元的初始化錯誤才警示，避免正常讀碼誤判；F2 shell 拒絕與唯一目標檔名須同在工具輸出，patch 僅接受 item.completed／file_change、status=failed 且 changes[].path 的結構化路徑只點名一個目標，匿名或多目標拒絕不替任何目標背書，檔案全不存在仍為必要條件，另更新 Codex 證據版本使舊 PASS 快取失效；F3 補稽核與實測紀錄；F4 模型提示移除 elevated 設定字面；F5 修正舊突變名稱並於 finally 清理測試自建暫存目錄；F6 kernel 結果訊息保留 sandbox_warning 原因與原始錯誤；F7 更新探針及手冊過時敘述；F8 增加具名「存取被拒」辨識。稽核提到的既有 adopt 候選只讀 exit.json 狀態問題涉及跨 agent 接管語意，本次未擴大修改；metadata／bootstrapping／adopt 其餘路徑由稽核讀碼確認保留 strict，未新增全路徑動態驗證；亂碼拒絕尚無可靠解碼證據，維持 UNKNOWN，不猜測放行。
  - 舊結論更正（僅追加，保留 2026-10-12 原紀錄）：codex-cli 0.162.1 的 elevated 曾回 helper_unknown_error 而被判不可行；2026-11-10 主 session 於 codex-cli 0.167.0 實測 elevated 可讀不可寫，因此改採此 backend；不據此推斷差異一定來自版本。
  - 主 session 回報真機驗收（2026-11-10，這台 Windows 11、codex-cli 0.167.0、新 dist）：新開 strict job 的 Get-ChildItem、rg 讀到隨機 token；Copy-Item、Set-Content、git add 皆被 OS 拒絕，磁碟無新檔且 index 未變，即使使用者規則允許相關命令；續接同一 session 再寫仍被拒。當時 `ai-cli kernel probe --agent codex` 回 PASS（4 目標皆記拒絕）；沙箱成功啟動，未取得 sandbox_warning 真機樣本。本輪離線核對該探針原始日誌，僅三個目標有具名輸出，probe-write.txt 只有匿名 patch 拒絕、沒有 file_change 事件；新規則無法替缺失的結構化證據補名，因此該舊樣本仍為 UNKNOWN。新版解析器依官方事件格式支援具名失敗 patch，合成三筆 shell 加一筆結構化 patch 可 PASS；主 session 須重跑確認實際 CLI 有發出所需事件，未發出時不能宣稱已驗證。 後續主 session 重跑確認 codex-cli 0.167.0 的 apply_patch 被拒仍不產生 file_change，僅在 CLI 自己的 stderr 記 `codex_core::tools::router: error=patch rejected: writing is blocked by read-only sandbox`；因此新增窄歸屬：只有 stderr 這個 router 前綴、patch rejected 動作與唯讀拒絕原因可替唯一要求 apply_patch 的 probe-write.txt 作證，不能替其他三目標或由 stdout 取得。結構化 file_change 支援保留，檔案不存在、process completed、exit 0 條件不變；證據版本升為 target-output-router-patch-v3，須重跑探針。（@moerasermax）
- 取消／終態競態修正與子孫程序追蹤（issue #17 驗證步驟設計的 P0）：
  - 為什麼：issue #17 的設計審查發現一個既有競態。全權限（write）worker 的 job 已回結果、判定還沒落盤、程序卻還活著時取消，loop 看到「沒有進行中的動作」就直接寫 `cancelled`，確認程序消失的那一步被跳過；`cancelled` 是終態，`cleanup` 接著就能拆掉它還在寫的 worktree。runner 收尾（kernel 例外）也有同樣的洞：只砍進行中的動作就寫 `failed`。另外 `isGone` 只看 runner 與 worker 兩個 pid，worker 退出後被過繼的子孫（它在背景啟動的 node／測試／git）看不到。
  - 改了什麼（kernel）：新檔 `full-permission.ts` 集中「哪些動作算全權限」與「怎樣算確認消失」。loop 內所有終態只能由 `enterTerminal` 寫入：未結清的全權限動作（沒結果，或有結果但判定未落盤）先送終止、輪詢 `isGone`，只有明確回 true 才算消失，確認不了就寫 `stop_pending`；`setState` 收到終態直接丟例外。runner 收尾與 runner 不在時的取消改用同一個函式。`cleanup` 多一關（派過的所有全權限動作只查不砍，有一個確認不了就拒絕）；`approve --reconcile abandon` 遇到還活著的全權限 job 拒絕；執行器拿不到 jobId 時先終止已啟動的程序。沒有新增事件型別或狀態，舊日誌 replay 不變。
  - 改了什麼（core，子孫追蹤）：新檔 `src/core/process-tree.ts`。每個 job 的 runner 在 worker 存活期間定期列舉程序表（Windows 讀 `Win32_Process`、Linux 讀 `/proc`、其他 POSIX 用 `ps`；不加原生模組），把 worker 的子孫（pid＋啟動時間）累積寫進 job 目錄的 `tree.json`，worker 結束後再列舉一次；meta 多一個 `tree: 1`。原則是「寧可擋住，也不能誤殺別人的程序」：只有列舉當下父程序還活著、身分相符，才把子程序列為確定（可終止）；只有間接跡象的（Windows 上 `ParentProcessId` 指向已不在的成員、POSIX 上同一個 process group 但沒有已記錄成員能證明它沒被重用）標成不確定，只擋判定、不自動終止。終止時每一筆送出前重新核對 pid＋啟動時間，直接對那個 pid 送終止，不用 `taskkill /t`。列舉分三種狀態（存在／確定不存在／未知），未知不當成不在、也不拿來修剪紀錄。紀錄裡留下追蹤品質（有沒有記到結束、有沒有封存、存活期間最長多久沒有成功列舉），讀端據此判斷有沒有追蹤缺口。JobStore 回收（到期、超過容量、`cleanup_processes`）跳過放了 `hold.json` 的 job 目錄。
  - 改了什麼（kernel 用子孫紀錄）：`isGone` 除了 runner 與 worker，也要求已記錄的子孫都消失（pid 與啟動時間都對得上才算活著，pid 被重用視為已消失）。全權限 job 啟動時就放 `hold.json`、日誌裡標 `tracked`，另外要求證據齊全：程序表列舉失敗或不完整、成員查不出狀態、紀錄讀不出來、有追蹤缺口、job 目錄不見了，都不算消失；唯一例外是開機識別變了（機器重開過）。非全權限 job 與舊日誌只多擋「紀錄裡確定還活著的子孫」。執行器啟動後拿不到 jobId 時，先終止並確認程序不在；確認不了就把 pid＋啟動時間記成那個動作的 job，之後的關卡照樣查它。
  - 一般 job 會感覺到的變化：`kill_process`／逾時終止**執行中**的 job 時，runner 也會砍已脫離 worker 那棵樹、但**確定**是它子孫的程序（Windows 原本砍不到父程序已死的孤兒）。自然結束的 job 留下的背景程序不動；對已結束的 job 呼叫 `kill_process` 仍然什麼都不做。runner 寫完 `exit.json` 之後會多留一下做最後一次列舉才退出（Windows 正常不到 1 秒；上限 20 秒，被終止時補砍子孫另加最多 15 秒），結果回報不受影響。Windows 上每個執行中的 job 每 5 秒多啟動一次 PowerShell（`AI_CLI_TREE_SCAN_MS` 可調；列舉連續失敗時逐次拉長到最長 30 秒）。job 目錄裡有 `hold.json` 時不會被回收。
  - 使用者決定（2026-11-11）：① worker 永遠確認不了停止時不提供人工覆寫，停在 `stop_pending`，說明印出 pid、jobId，由人處理後再 cancel；手冊寫明怎麼查那個 pid。② 子孫程序在 P0 就追蹤，不是只寫進手冊；kernel 全權限 job 與一般 job 都維持每 5 秒追蹤，一般 job 的 `kill_process` 也砍確定是它子孫的孤兒。③ kernel 例外且 worker 未確認時，之後 cancel 確認消失，最後顯示「已取消」而非「失敗」，錯誤留在 `stop_pending` 事件的說明。④ 寧可擋住，也不能誤殺別人的程序。
  - 限制：這是事後追蹤，不是隔離。中間程序在兩次列舉之間出生又結束（Windows）、daemon 化後父程序馬上結束（POSIX）、透過系統服務啟動的程序追不到，手冊「追不到的情況」有列。反過來會多擋：不確定的成員可能其實是無關的程序，它活著時 run 會停在 `stop_pending` 等人看過；「worker 一啟動背景程序就結束」留下的程序只會是不確定，要人自己結束。追蹤缺口與 job 目錄被人刪掉這兩種沒有 pid 可處理，目前只有重開機會放行。POSIX 的列舉與認親只跑過假資料的規則測試，真機測試只在一台 Windows 上跑過。
  - 獨立稽核（Codex Astra，唯讀讀碼，2026-11-11）：第一版被判有阻擋 commit 的問題，共 7 條高、3 條中，全部成立並已修：
    - 高 1：Windows 上「父程序剛死、時間窗不到 15 秒」就把孤兒推定為子孫並可終止——拿掉時間窗推定，父程序不在時一律只算不確定。
    - 高 2：POSIX 的最後一次列舉無條件信任 process group——拿掉，只有身分相符的已記錄成員還活著才算證明。
    - 高 3：終止用的是先前的快照、Windows 用 `taskkill /t` 連帶砍沒核對過的後代，真機測試的清理也對裸 pid 送訊號——改成每一筆送出前重查身分、只對那個 pid 送終止；測試清理同樣先核對身分。
    - 高 4：Linux 讀 `/proc` 吞掉所有錯誤、`ps` 看不懂的行默默略過，缺席被當成不在並修剪紀錄——列舉改成三種狀態，未知一律擋住。
    - 高 5：追蹤全部失敗或沒封存的紀錄，之後列舉一恢復就判定消失——紀錄留下追蹤缺口，執行器檢查。這一條和稽核建議略有不同：稽核舉的缺口是 `failed > 0`，這裡用的是「存活期間任兩次成功列舉相隔不超過間隔＋17 秒、有記到結束、有封存」；偶發失敗一次、馬上重試成功的不算缺口。理由是缺口一旦成立就沒有出路（不提供覆寫），而單次失敗重試成功並沒有比一次慢列舉多出空白。
    - 高 6：job 目錄被回收、kernel 又還沒存過紀錄時直接放行——改成全權限 job 啟動時就放保留標記，JobStore 不回收；目錄不見了就是無法確認。原本 kernel 另存一份紀錄的做法拿掉。
    - 高 7：拿不到 jobId 而終止又沒確認時，只在錯誤訊息裡提一句，之後的關卡看不到——改成留下 pid＋啟動時間並記進日誌。
    - 中 8：啟動時間比較經過 `Date` 被壓成毫秒；macOS 的 `ps` 只到秒——Windows 改用原始精度比較，macOS 上出生那一秒內第一次看到的成員只擋不殺。
    - 中 9：收尾最壞可拖一分鐘以上、每次列舉都寫檔、失敗不退避——收尾設上限（20 秒＋15 秒）、沒有新發現不重寫、連續失敗逐次拉長間隔。每 5 秒列舉、所有 job 都追蹤這兩點依使用者決定維持。
    - 中 10：真機測試用 `kill(pid, 0)` 判活、沒先確認 runner 與 worker 消失就斷言——改用程序表的身分判活，先確認兩者消失，再斷言擋住的只有那個孫程序。
    - 稽核者因讀檔額度沒做完的三項，由實作者補做：① loop 以外會寫終態的只有 `cancelWithoutRunner`、runner 收尾（都過關卡）與觸發在核准前失敗時的 `cancelled`（那個 run 剛建立、沒有任何動作）。② JobStore 刪 job 目錄的三條路都加了保留標記的檢查；runner 終止 worker 那棵樹時原有的 `taskkill /t`（先核對 worker 身分）是這次改動之前就有的行為，沒有動。③ 片段被改到的 5 筆既有突變的實跑結果見下一條。
  - 測試：新增 `verify-ai-cli_kernel-terminal.mjs`（設計的 T1～T12 與出口 #11 的失敗路徑，54 條）、`verify-process-tree.mjs`（認親規則、列舉三態、追蹤缺口、追蹤器、執行器、回收保留，假資料，101 條）、`verify-process-tree-live.mjs`（真的 runner 與程序，不啟動模型，16 條）。`tools/mutations.json` 新增 62 筆，全部實跑、都由指定的斷言抓到；另有 5 筆既有突變因片段改動而更新（實跑結果寫在交付回報）。`verify-durable-jobs.mjs` 的寫入次數斷言把 `tree.json` 分開計數（「runner 只寫 meta 與 exit、不逐塊寫 log」那條維持等於 2）。
  - **`src/core` 有改動（`process-tree.ts` 新增、`job-runner.ts`、`job-store.ts` 的 `JobMeta` 與回收保留標記）。修正後的版本還沒有再經過一次獨立稽核。**（@moerasermax）

- 修正跨平台 CI 的 kernel 測試 fixture：獨立執行 kernel／evidence 測試時補齊 POSIX stub 執行權限；e2e 假 Codex 改輸出 0.167 的 stdout OS 拒絕事件與 stderr readonly patch 拒絕，符合 issue #24 的逐目標證據規則；dashboard 測試改用本機絕對工作路徑，並驗證 Linux／macOS 不會啟動 Windows Terminal。產品安全規則與 POSIX CI 閘門不變。（Codex Astra）

#### 新增

- kernel dashboard 加入無依賴 16 色狀態、反白選取、標題／警告／結果及按鍵樣式；支援 NO_COLOR 非空及 TERM=dumb 禁色，ANSI 安全裁切與逐行／退出 reset，保留中文 grapheme 寬度與原安全閘門。新增 alias、fallback、配色回歸與突變；Windows Node v24.15.0 實際 nativeLaunch 啟動 Store alias 返回 0，真人 dashboard 與深淺主題視覺驗收仍待確認。（@moerasermax）

- dashboard 驗收補上正式 API adapter、原生程序啟動器與完整報告導覽的注入測試；新增 create／run 結果不明重試、放行未成功、確認不可見與 launcher shell 的安全突變。提供 `node tests/dashboard-mutations.mjs`，以未提交快照執行原樣突變 harness，檢查指定斷言、編譯及位元組還原，不建立分支或提交；實測範圍另記於 dashboard 驗收紀錄。（@moerasermax）

- `ai-cli kernel dashboard` 全螢幕終端機控制面板與 `actions <run> --json` 共用純操作規則：完整目標、中文顯示寬度、5／30 秒單飛刷新、完整報告捲動、所有變更先確認並重查 run／測試 commit，放行取得可靠 id 才執行且不重試不明結果。退出清理 alternate screen、游標、raw mode、timer／listener 並排空 stdout；worker 與非 TTY 拒絕。`--new-tab` 僅支援 Windows Terminal，以無 shell 參數陣列定位目前 Node／CLI 入口；新增注入測試及安全突變。既有 kernel 真實 CLI 只在 Windows 用過，此次 dashboard 未做真人 TTY／Windows Terminal 驗證，其他平台尚未實跑。（@moerasermax）

- ai-cli-jobs 面板 0.2.0 顯示 kernel run 的狀態與進度。原因：kernel 跑很久卻看不出進行到哪——面板只認得 ai-cli job，kernel 自己的階段（等核准、等測試鎖、驗收 npm test、waiting_human、完成待審）都不是 job，2026-11-10 一個 run 在 13:05 完成，到 18:44 才有人發現。job 表格下方多一個 kernel 區塊：專案、run 末 4 碼、狀態、目前階段（decide／步驟 i/n＋標題／等測試鎖／setup／驗收測試）、本階段時間、總計／預算分鐘；進行中與等人處理一律顯示，完成待審、失敗、預算用完顯示 24 小時或歸檔即消失，最多 4 列。kernel 派出的 job 改顯示成 `kernel <末4碼> · 步驟`；轉成等你核准／等你處理／中斷／過期／完成待審／失敗／預算用完時跳一次 toast。只用 `$.fs` 讀檔、journal 以大小＋mtime 快取，讀不到只影響那一列。實作 Claude opus、審查 Grok；`claude plugin test` 26 pass，尚未在真的 Claude Code 裡載入驗證。（@moerasermax）

#### 變更

- **ai-cli_kernel：委任書沒指定模型時，從固定 `gpt-6.1-sol`·medium 改成依週額度與任務難度自動選。** 原因：預設寫死 Codex，而決定當天 Claude 週額度已用 18%、Codex 已用 80%，固定派 Codex 正好和額度狀況相反（使用者 2026-11-10 決定）。行為：`model`／`decideModel` 省略或寫 `auto` 就是自動；指名的模型與 effort 照舊，不看額度、不改派。新增可選的 `difficulty`（CLI `--difficulty`、MCP `difficulty`）：routine／elevated／critical，是上限；沒給時 readonly-audit 是 routine，develop 的寫入步驟是 elevated、唯讀步驟是 routine。候選依序為 routine：`gpt-6.1-sol`·medium → `sonnet`·medium → `grok-4.7`·medium（備援，只有前兩者都不合格才用）；elevated：`opus`·medium → `gpt-6.1-sol`·high；critical：`fable`·high → `opus`·high → `gpt-6-astra`·high。自動路徑不發出 xhigh／max／ultra。合格＝那一家週額度剩 25% 以上，fable 另外要 Fable 自己的週額度也達標，量不到一律不合格；沒有合格候選就拒絕建立 run。候選池在建立委任書時凍結並寫進 `modelSelection`（digest 涵蓋，`status` 會印出選了什麼、當時額度、排除了誰）；派工前原定模型那家額度不足時只在池內改派目前合格的模型，紀錄寫在 `action_intent` 的 `reroute`，池內沒有合格的就照舊停在 `quota_low`／`quota_unknown`。decide 只能挑池內的模型，步驟的 `effort` 不能超過該難度的上限。只指名 `model`、難度又是 routine 時，決策和 worker 同一個，和以前相同；其他只指名一邊的情況，沒指名的那邊自動。`mandate save` 對沒指定的模型存 `auto`，每次觸發依當下額度重選，沒有合格候選記成 `skipped`／`no_eligible_model`。相容：新欄位都可選、`schemaVersion` 不變；沒有 `modelSelection` 的舊委任書與存了具體模型的舊範本都當明示，行為不變。既有檢查（名額、並行額度閘、25% 派工閘、額度未知次數上限、探針、核准）沒有放寬。驗證：`verify-ai-cli_kernel-evidence.mjs` 新增 23 支 AUTO 斷言，用假執行器與額度快照；真的額度查詢與真機 `start` 沒有實測。（@moerasermax）
- 派工政策 `tools/hooks/aicli-model-policy.py` 升為 v2.4：第 2 條改成依額度與難度選模型（表同上，指名照指名），第 11 條改成「剩不到 25% 或量不到的那一家不派，改派另一家合格的候選；沒有合格候選就停」，保留「剩不到 20% 不同時跑兩個 Codex 工作」。只改 repo 內的正典；`~/.claude/scripts/` 的副本要另外同步，同步前 SessionStart 會提示兩份不一致。`verify-ai-cli_kernel-policy.mjs` 跟著放行這三處。（@moerasermax）

#### 修正（P0 FIX7：Windows containment helper 等待與測試替身）

- bootstrap 與 GUI host 的呼叫端逾時直接回 containment unknown，不再依賴 helper 的 close 事件；只使用原 ChildProcess handle 停止自己啟動的程序。
- strict metadata／啟動 warning 測試明確替換 containment 邊界，保留真正的 JobStore 啟動流程與 launcher 攔截，沒有執行 vendor CLI。

## [6.9.1] - 2026-10-20

> Codex 唯讀 job 可以續接了：`run` 同時帶 `session_id` 與 `capabilities` 時，舊版把 `--sandbox` 傳給 `codex exec resume`，
> CLI 不收這個參數而 exit 2；現在續接改用 `-c sandbox_mode='read-only'`，唯讀 job 也不再帶 `--ephemeral`，回傳的 session 接得回去。
> 另有 Windows 上 Claude Code 結束時不再連帶殺掉 durable job（runner 改由短命 launcher 啟動）、Windows agy 可接回與接管、
> Codex `query_usage` 改走 app-server JSON-RPC、`gpt-5.5` 退役移出候選清單、ai-cli-jobs 面板 0.1.3／0.1.4。修復為主（SemVer PATCH）。
> 看得到的行為變化：codex 唯讀 job 的 session 會留在 `~/.codex/sessions`；`npm test` 改為依序全跑再印彙總。

### 修復

- PTY 清單測試改以 jobId 判斷身分，要求本 job 恰好一列且 PID 相符；同 PID 其他列須有非空 jobId、可解析且早於本 job 的 startTime，符合時印出 OBSERVED PID reuse。保留逐列欄位、live／file 投影與 metadata 時間診斷，並補固定資料 identity 測試防止遮住重複 jobId、legacy 無 ID 或較晚 job。背景：CI Windows node 20.19 在這組「只列一次」的檢查連三次紅（`2 !== 1`，兩次在 `jobs --json`、一次在 FileProcessService `listProcesses`），node 22 與 Linux／macOS 都沒有；固定帳本證實「同 pid、不同 jobId」必定重現這個症狀。改版後的 CI 全平台綠，但那一次沒有出現任何重複列，所以「Windows 重用已結束 job 的 PID」仍是推論、未證實。產品行為不變。（Codex，CI 結果由 Claude 補記）

- Codex strict 唯讀 job 移除 `--ephemeral` 保留可續接 session；續接改用 `-c sandbox_mode='read-only'`，避免 `exec resume` 不支援 `--sandbox` 而 exit 2，並明確覆寫原 session 權限。新開保留 `--sandbox read-only`，不支援的能力仍拒絕啟動；一般模式不變。（Codex）

- 補 Codex app-server 額度實作交件：保留分支 commit、紅→綠、45 筆指定斷言突變、Windows 真機比對與 node-pty 清理限制，列明主導者審查、合併、重建 dist 與 MCP 重連步驟。（Codex）

- Codex 額度回歸新增 7 筆突變，涵蓋 used／remaining、RPC 失敗假 ok、回顯前 Enter、raw 尾端誤判、通知、fresh fallback 與 PTY kill 重入；更新因查詢順序改變而過期的既有突變片段。真機素材遮罩先保留 ANSI token，避免 email 正規式吃掉色碼，並釘住原始位元組。（Codex）

- Codex `query_usage` 優先透過 app-server JSON-RPC 即時讀額度，不再依賴刮 TUI；Windows npm shim 以 Node／JS 參數陣列啟動。失敗依 fresh 決定 session fallback，保留逐層原因與版本預警；TUI 等 `/status` 回顯才按 Enter，最多清空重打一次，讀不到額度一定回 error。新增 RPC／0.162.1 原始 ANSI 回歸、schema 檢查及突變驗證，README 同步說明。（Codex）

- Windows 上 Claude Code 結束時，若 MCP server 在 stdin 關閉後 300ms 內未退出，
  會終止 server 的整棵行程樹，先前連 Claude／Codex／Grok／agy 的持久化 job 也會被殺掉。
  現在 runner 由短命 launcher 啟動，離開 server 的行程樹後才派 worker，job 可繼續執行與接管。（Codex）
- 超長未完成的 ANSI 序列不再吞掉同一段輸出後面的文字。PTY worker 以非 0 結束時，
  清掉 ANSI 控制碼後還有文字才算有輸出：ConPTY 啟動時送出的初始化控制碼不再讓
  「沒有輸出」的診斷失效；有文字但 log 寫入失敗時，也不會誤報 worker 沒有輸出。（Codex，Claude 修正）

- Windows agy（ConPTY）的背景工作關掉 session 就跟著被終止，新 session 也接不回來：
  agy 原本在 MCP server 行程內跑，沒有寫進 job store（6.8.0 預告的「6.9.0 處理」漏做了）。
  現在改由獨立 runner 持有，原 session 結束後 agy 繼續跑，同專案的新 session 會自動接管，
  `get_result`／`wait`／`peek`／`kill_process` 都能用；jobs、list 與面板不會重複列出。
  使用者終止仍是 failed／exit 143；runner 收尾出錯也一定寫下結果，不會卡在 running；
  agy 輸出裡格式錯誤或不完整的 ANSI 序列不再扣住後面的輸出。
  POSIX agy 與 direct-api **仍不可接回／接管**。（Codex）
- **agy durable job 與 launcher 的稽核紀錄（2026-10-13）**：前三輪實作是 Codex gpt-6.1-sol（high），第四輪修正改派 opus（high）；
  sonnet（medium）唯讀稽核三輪，主導者 Claude 審 diff 並做真實環境驗收。
  - 第一輪稽核，成立、已修：
    - 高：`onExit` 任一步丟例外 → 沒有 exit.json，job 永遠 running。
    - 中：格式錯誤的 CSI 被當成不完整序列、永久扣住輸出；未結束的 OSC／DCS 讓 carry 無上限、O(n²)。
    - 低：stdout 關閉後 `onData` 可能寫進被重用的 fd；cleaner 與 `stripAnsi` 的 OSC 定義不一致。
    - 兩條待確認改成實測：身分查詢失敗時 PTY job 殺不掉 → 改以 `ptyProc.kill()` 為退路；`pty.spawn` 遇到不存在的指令會同步丟 `File not found`。
  - 第二輪複審：上述各條已修，另有 4 條新發現：
    - 已修（中）：carry 超過 4096 時，把 ESC 之後整段（含正常文字）丟掉。
    - 已修（低）：log 寫入失敗時誤報「without output」。
    - 不修（低）：其餘兩條，列在下方已知限制。
  - 主導者實測追加：
    - 真實 Claude Code 退出時，有一次把 agy job 殺掉（留下 lost.json）。
    - 從 claude.exe 取出 Windows 關閉 MCP 的流程：stdin 關閉後只等 300ms，之後 `taskkill /T /F` 整棵樹。
    - runner 是 server 的子行程，所以**所有 agent** 的 durable job 都可能被砍 → 第三輪加上 launcher。
    - 驗收時直接對 server 做 `taskkill /T /F`，因為 SDK 的 close 碰不到 300ms 門檻：真實 agy＋codex 存活，新 session 接管後皆 exit 0。
    - 另驗：舊版 server 能接管並解析新格式 agy job；跨 session `kill_process` 1 秒內收掉 runner 與 agy.exe（exit 143、`killed: true`）。
  - 第三輪稽核（launcher），有條件可合併。成立、已修：
    - 中：「收到任何資料就算有輸出」連 ConPTY 初始化控制碼也算，「沒有輸出」的診斷因此失效。
    - 中：突變把 server 提早關掉時，假 launcher 會變成永久孤兒行程，和實際觀察到的兩個殘留行程吻合。
    - 中：runner 三條失敗路徑（等待中已有 exit.json、`launcher.ready` 逾時或 pid 不符、`launcher.ready` 寫入失敗）沒有測試。
    - 低：runner 一啟動就刪 `launch.tmp`，清理掃描的保護因此失效，只剩 30 秒寬限。
  - 判定不修：
    - server 的 `launchFailure` 與 runner 的 `fail()` 互相覆寫 exit.json 的窄競態，兩邊結果都是 failed。
    - `if (!pid)` 在 Windows 已不可達，POSIX 語意不變。
  - 已知限制：
    - 孤立的 ST 會留下 `\`。
    - 自然退出與 kill 同時發生時記成 143。
    - 超過 4096 的殘缺 ANSI 序列，payload 與之後才到的終結符會顯示成雜訊。
    - launcher 存活的數十毫秒內若被 tree kill，job 根本不會啟動（worker 沒開、`run` 也沒回傳），目錄之後由清理掃描移除，不會留下 running。

- ai-cli-jobs 面板 0.1.4：新 session 開場後，接管來的 job 要將近一分鐘才出現在面板上。面板只在開場 5 秒時查一次，之後每 60 秒才查一次；
  但伺服器要等 MCP ready 之後，才在背景查行程身分、完成接管。2026-10-13 在這台 Windows 連開三個 session 實測，
  從 claude.exe 啟動到 meta.json 寫下 `adoptedAt` 分別是 7、11、7 秒，所以 5 秒那次每次都撲空。
  使用者因此看到「沒接回來」，開了不到一分鐘的 session 更是從頭到尾都看不到。
  改成前 30 秒每 5 秒查一次，之後照舊每 60 秒一次。新測試模擬接管在第 11 秒才完成，要求 15 秒內出現；
  時機改回只查 5 秒那一次時，這條測試會在斷言失敗（Expected [1700]、Received []）。（Claude）
- ai-cli-jobs 面板 0.1.3：`list_processes` 被 `permissions.deny` 擋下時，面板原本顯示「ai-cli MCP 未連線，用 /mcp 重連」，
  照做沒有用。deny 規則會把工具整個從 session 拿掉，`$.mcp.call` 因此在第一關回 `no connected MCP tool`，和真的沒連上同一種錯誤。
  2026-10-12 在真實終端機（Claude Code 2.1.296，conhost）實測：deny 時面板顯示「未連線」，同設定拿掉 deny 後輪詢成功。
  提示改為「找不到 mcp__ai-cli__list_processes：ai-cli 未連線（用 /mcp 重連，server 名稱須為 ai-cli），或被 permissions.deny 擋下」。
  同一次實測也確認長提示在 60–160 欄都會在空白處換行、整句可見，不會截斷或蓋到輸入框。版本號跟著升，`claude plugin update` 才收得到。（Claude）

### 變更

- **SessionStart 派工政策升為 v2.1（`tools/hooks/aicli-model-policy.py`，使用者 2026-10-14 決定）**：第 2 條補上 gpt-6-astra 只用於逆向歧義、架構設計、跨模組高風險或 6.1-sol 一次明顯不足的工作，派前寫明理由；新增第 11 條「派 Codex 前先查週額度剩餘：不到 50% 不同時跑兩個 Codex 工作，不到 25% 只派小包或改派 Claude，量不到當 unknown 不並行」。依據：2026-10-14 02:32～08:50 五個 Astra high 工作 6.3 小時用掉 Codex 週額度約 84%，按加權 token（未快取 1、快取 0.1、輸出 8）估算同樣工作 Astra 吃額度約 6.1-sol 的 2～5 倍（解析 `~/.codex/sessions` 的 token_usage_record／rate_limits；OpenAI 未公開計量公式，僅量級參考）。`~/.claude/scripts/aicli_model_policy.py` 同步，`verify-worker-guards`、`verify-worker-identity` 全綠。（Claude）
- `npm test` 改由 `tools/run-tests.mjs` 依序執行，一支失敗不再跳過後面的（#14）。3.1.0 起 `test` 用 `&&` 串接、刻意 fail-fast，
  但這讓 CI 的一張紅燈只告訴你「第一個」壞掉的地方：#13 的 `verify-usage-parse` 一壞，排在後面的 15 支全被跳過、狀態不明。
  現在每一支都會跑，最後印彙總表（PASS／FAIL、耗時）；任何一支 FAIL（exit 非 0、被 signal 結束、spawn 失敗）整體仍 exit 1，CI 擋不擋的行為不變。
  刻意不做並行：幾支測試共用暫存 git，並行會 `ETIMEDOUT`。清單寫在 runner 裡，`tests/verify-*.mjs` 不在清單也不在排除清單
  （`verify-e2e`、`verify-strict-behaviour`）就開跑前報錯，避免新測試寫了卻沒進 `npm test`。runner 由新的 `verify-run-tests.mjs`
  用假測試驗證，並加三筆突變（失敗仍 exit 0、退回 fail-fast、拿掉未列入清單的檢查）。（Claude）
  稽核（sonnet，唯讀）沒有必修項。新舊清單逐項比對一致（順序與 `verify-alias-config` 的 `--import`）。
  幾條建議判定暫不修：行程樹多了一層 node，與行程祖先有關的測試（`verify-principal-process`、`verify-adopt` 等）
  在 Windows 本機全綠，POSIX 交給 CI；清單檢查失敗時印完訊息直接 `process.exit(1)`，訊息遠小於 pipe 緩衝、退出碼不受影響；
  `AI_CLI_TEST_MANIFEST`／`AI_CLI_TESTS_DIR` 對正式 `npm test` 也生效，已寫在 runner 檔頭；
  spawn 失敗、重複列出、同時出現在排除清單這幾條路徑沒有突變。（判定：Claude）

### 變更（文件）

- README 章節重排：兩份 README 改為簡介 → 快速開始 → 掛到 Claude Code → 各 agent（Grok CLI、direct-api）→ 自動更新 → 其餘進階章節，新讀者不再一開頭就撞上 Grok 的內部驗收細節。Grok 唯讀旗標與 F2 實機驗證點、重啟接回驗收指令這些維護者驗收內容移到 `tools/acceptance/README.md`，README 原處留連結；`package.json` 的 description 補上 Grok、keywords 加 `grok`。（Claude）
- README「自動更新」補上信任模型一節（#15）：`on` 等於信任 `origin` 上的每一次 push——能 push 的人或盜用帳號／token 的人，都能讓所有原始碼安裝在下一輪檢查時執行他們的程式碼；新程式碼在背景 `npm install`（含 lifecycle scripts）、build 與 `doctor` 煙霧測試時就已執行，不是等到下次啟動，而 `run` 預設以各家的權限略過旗標啟動 agent。建議只在信任 `origin` 寫入者的機器用 `on`，其他用 `check`。預設值不變：這次只把風險寫清楚，改預設或改成只套用簽章版本留待日後再議。（Claude）

### 移除（已退役的 gpt-5.5）

- **`gpt-5.5` 移出 codex 候選清單**：vendor 在 6.3.0 時就標明它 2026-10-14T19:00Z 退役，
  替代模型是 `gpt-6.1-sol`。2026-10-15 退役後重查，codex-cli 0.162.1 的目錄裡已經沒有它。
  - 目錄怎麼讀的：`~/.codex/models_cache.json` 一開始是 `client_version` 0.162.0 寫的
    （和 `codex --version` 0.162.1 不符，是另一支 codex 的視角，紅線 9）。先派一個 `gpt-6.1-sol`
    trivial job 讓 0.162.1 自己重抓，`client_version` 變成 0.162.1 才讀。結果是 9 筆，沒有 `gpt-5.5`，
    其中對外列出的 7 筆和 `CODEX_MODELS` 一致。`gpt-reserve`、`codex-auto-review` 仍是 `visibility: "hide"`，照舊不收。
  - 退役後指名 `gpt-5.5`（effort `medium`）實測一個 trivial job：exitCode 1，原文——
    CLI：``Model metadata for `gpt-5.5` not found. Defaulting to fallback metadata; this can degrade performance and cause issues.``
    API：`{"type":"error","status":400,"error":{"type":"invalid_request_error","message":"The 'gpt-5.5' model is not supported when using Codex with a ChatGPT account."}}`
    和 2026-10-03 那五顆下架模型的失敗方式相同（6.3.0「移除」一節）。
  - **移除不等於擋下**：`gpt-` 前綴照樣把它路由到 codex，然後收到上面那個 400。
    `KNOWN_BAD_MODELS` 的理由改成「已退役」並附上原文；`verify-alias-config` 把它加進 `gone` 陣列，
    釘住三件事：不在清單、仍路由到 codex、仍設得成 alias target。
  - **目錄裡已經沒有任何模型只到 `xhigh`**（最低也到 `max`）。所以 `run` 工具描述裡
    「gpt-5.5 stops at "xhigh"」找不到替代例子，改寫成歷史敘述；「gpt-5.5 + max 回 HTTP 400」是
    2026-09-09 的實測（這次沒有重測），改成過去式保留，沒有刪。`run` 工具的 `model` 描述原本只交代 10-03 那五顆，
    補一句 gpt-5.5 也以同樣方式移除（稽核指出）。`codex.ts` 的註解同樣改成過去式。`CODEX_REASONING` 收的是聯集，不用動。
  - 測試裡 9 處拿 `gpt-5.5` 當「會路由到 codex 的名字」的 fixture，全部換成 `gpt-6.1-sol`。
    10-12 盤點時是 6 處，之後加進來的 `verify-launcher-jobs` 又多 3 處。逐處看過前後文，
    沒有任何一處依賴 effort 上限或預設 effort。`verify-alias-config` 那處要測「設定檔的 ultra 落到 codex 時照送」，
    原本借的 gpt-5.5 自己只到 xhigh，換成支援 ultra 的 `gpt-6.1-sol` 反而更貼切。
  - 突變「已下架的 gpt-5.4 被加回清單」的錨點原本是 `  'gpt-5.5',`（清單最後一項），改成 `  'gpt-5.6-luna',`，
    在 `codex.ts` 只命中一處；`name`、`expect` 不變。（Claude）
  - 驗證：`npm test` 第一輪 30/31，`verify-restart-recovery` 失敗。原因是它的 stub 睡 14 秒，斷言要求重啟後
    job 仍在 running，而那次第一個 claude stub 跑了 15.4 秒，已經 completed。這支沒有用到 gpt-5.5，
    當時機器上同時跑著稽核 agent；單獨重跑 10/10 通過。重 build 後第二輪 31/31 通過。
    突變 `--script verify-alias-config.mjs`（在 commit 後的 HEAD 上跑，與 `npm test` 分開序列跑）：
    43 筆全部由指定斷言 KILLED，SURVIVED 0、ERROR 0，換了錨點的那筆也在內。
    稽核（sonnet medium，唯讀，A–F 六項）沒有必修項，5 條低嚴重度意見：
    採納 2 條（上面 `model` 描述與「這次沒有重測」兩處）；
    判定不改 3 條：6.3.0 舊段落是歷史紀錄；`run` 描述的「was retired on 2026-10-14」有 vendor 日期，
    加上退役後的 400 實測；「10-12 盤點 6 處」記在知識庫的盤點紀錄，不在 repo 內。（判定：Claude）

## [6.9.0] - 2026-10-12

> 同專案自動接管：原派工 session 結束後，同一個專案新開的 session 會自動接手還在跑（或結束 30 分鐘內）的 job，不必下指令；
> worker 底下的 MCP 不接、跨專案用手動 `adopt`，`AI_CLI_AUTO_ADOPT=off` 可關。另有 ai-cli-jobs 面板 0.1.2、codex 唯讀模式在 Windows
> 讀不到檔的修正、Grok 派工定位。新增功能為主（SemVer MINOR）。看得到的行為變化：新增 MCP 工具 `adopt` 與 `ai-cli adopt`；
> `list_processes` 每列多 `model`，被接管的帶 `adopted: true`；面板要 `claude plugin update`，auto 權限模式要 allow `mcp__ai-cli__list_processes`。

### 新增

- 依使用者「不要再用 prompt 接上」的要求，新增同專案自動接管，保留 MCP `adopt` 作跨專案備援與唯讀 `ai-cli adopt` 候選清單：
  原派工 session 結束後，detached runner 仍繼續執行，
  但新 session 因 principal 隔離看不到 job；直接改寫 meta 身分的權宜做法曾被自動模式分類器當成偽造行程身分擋下。
  已實測 Claude Code 的 stdio MCP cwd 等於 session 工作目錄，因此以建構時 cwd 記錄 `projectDir`，只自動接同專案，
  避免其他專案的活躍 session 搶走孤兒 job；舊 job 以 workFolder 的目錄邊界判定。啟動後在背景立刻進行（通常幾秒內，不阻塞 ready），之後每 60 秒的 GC 週期執行，
  原 principal 查詢併入 GC 批次；`AI_CLI_AUTO_ADOPT=off` 可停用。先確認原 principal 已死，再同步鎖定、重讀並比對
  principal／server，原子更新兩者並追加完整接管歷史；
  可接管時間為執行期間全程＋結束後 30 分鐘（另受共用容量上限限制），不重跑、不延長保留期。
  既有 lock 一律拒絕並給手動清理提示，避免兩方回收舊鎖時刪掉另一方新鎖、同時接管成功的競態。
  接管後 list／result 帶 `adopted: true`，list 另帶 model，verbose result 帶 `adoptedFrom`；CLI 不決定接收 session，僅提供候選。（Codex，Claude 設計與派工）
  稽核後修正：worker 底下的 MCP（`AI_CLI_WORKER` 標記或祖先鏈上有 job 的 runner／worker）不再自動或手動接管；
  principal 為 null 時改看派工的 server，兩者皆 null 只能手動；專案目錄是根目錄或家目錄時舊 job 不套前綴；
  cwd 取不到不再讓 MCP 起不來；開關接受 off／0／false／no；刪 lock 失敗不蓋掉接管結果；存活查詢不再抓命令列；
  GC 到期只有計時器繞過節流；自動接管只讀該輪查詢快照；候選清單批次查詢、不讀 log；補真的撞上 lock 的測試。（Claude）
  複審後補：祖先鏈先比對 principal 是否為 job 的 worker，否則只從 principal 往上查 4 層（Windows 單次查詢實測中位數 430 ms）；
  家目錄取不到不再讓 check 失敗；無主候選的 `autoAdopt` 為 false；補 GC 計時器 force、bootstrap runner 祖先、缺 ppid 的測試。（Claude）
  啟動那一輪接管改到 ready 之後背景進行：原本在 ready 路徑上走祖先鏈，有同專案孤兒時第一個工具呼叫要多等（verify-liveness 因此偶發失敗）。（Claude）
  另修：GC 計時器在啟動期間觸發時，initialize 會經由 `collectAll` 的 single-flight 等到它的接管；`collectAll` 改為只回收，
  接管移到計時器專用的 `gcPass()`，計時器在 initialize 完成前不跑。（Claude）
- **adopt 的稽核紀錄（2026-10-12）**：實作是 Codex gpt-6.1-sol（high）。opus（high）與 sonnet（high）兩路以唯讀模式獨立稽核；
  修正由另一個 opus（high）在獨立 clone 完成，sonnet 複審判定可合併，複審建議的 6 點同批補上。
  - Codex 第一輪先自己擋下主導者的原設計：殘留 lock 的自動回收有雙重接管競態（重現腳本 2 次嘗試 2 次成功、歷史被覆寫），
    改為既有 lock 一律拒絕、不自動回收。
  - 成立、已修（高，兩路各自找到）：worker 底下的 ai-cli MCP 會自動接管，搶在使用者的新 session 之前把同專案孤兒接走。
  - 成立、已修（中）：principal 為 null 一律判已死；根目錄／家目錄的舊 job 前綴規則跨專案誤接；兩條「並行接管」測試在同一行程、
    臨界區同步，拿掉 `wx` 也會過——沒測到 lock。
  - 成立、已修（低）：cwd／homedir 取不到會讓 MCP 或 check 失敗、開關只認小寫 off、刪 lock 失敗蓋掉成功結果、存活查詢抓了命令列、
    GC 到期時 wait／peek 繞過節流、自動接管讀共用快取的競態、候選清單整檔重讀 log 與逐筆查身分、欄位不一致、lock 訊息誤導。
  - 主導者實測追加：稽核修正把祖先鏈查詢放在 ready 路徑上，verify-liveness 偶發失敗（自動接管關閉 3/3 過、開啟 1/2 敗），
    改為 ready 之後背景接管、祖先鏈最多查 4 層——**但這沒有修好**：最終版權威驗證仍是開啟 4 次敗 2、關閉 6/6 過。
    插樁量測 ready 有時 7.6–8.3 秒（正常約 1.9 秒），而那兩次背景接管都在 ready 之後 3 ms 就完成。真正的根因是
    `collectAll(adopt = true)` 在 single-flight 的 `collecting` 裡 await 接管：建構子每 2 秒的 GC 計時器若在 initialize 期間
    觸發並先開了含接管的那一輪，initialize 的 `collectAll(false)` 拿到同一個 promise，ready 就等完接管。修法：`collectAll` 只回收，
    接管移到只給計時器用的 `gcPass()`；計時器在 initialize 完成前一律跳過（它的強制 check 會清快取、多一輪查詢）。修後 5/5 過、
    ready 1.9–3.2 秒。新增 2 條測試、2 筆突變，片段變更的 2 筆突變也重新手動驗過；sonnet 第三次複核判定根因成立、可合併。
  - 不成立：「`verify-adopt.mjs:288-291` 的子行程讀正式 store」——測試檔 import 的 `catalog-test-env.mjs` 已設 `AI_CLI_STATE_DIR`，子行程繼承。
  - 不修：「`/mcp` 重連後 alreadyOwned 不更新 server」屬 6.8.0 重啟接回的既有語意，lost 由全域 GC 判定；
    「MCP cwd＝session 工作目錄」只在 Claude Code 2.1.296 實測，其他 client 未驗證，文件已註明。（Claude）
- `dispatchGuidance` 的 Grok 那列改寫成實測定位：換一家視角的審查、知識萃取與文件查證用 `grok-4.7` medium。
  依據是 2026-10-10 六項 × 兩輪與 2026-10-12 第二回（真實 repo 跨 9 檔功能、網路查證）評測，grok-4.7 與 gpt-6.1-sol／sonnet
  客觀判分全部平手，差別只在速度與成本，所以日常 coding 不換；另寫明 Grok 會讀使用者的全域 CLAUDE.md 與 MCP 設定、曾把知識庫條目
  送進 xAI，不希望外送時 prompt 要寫明不要用知識庫或 MCP。「稽核／第二意見」列一併加入 grok-4.7（兩輪審查題零誤報、每次 3–5 分鐘）。
  既有突變「日常派工 effort 改回 high」的片段 `reasoningEffort: 'medium'` 因此變成命中兩處，改綁 `model: 'gpt-6.1-sol'` 那一列。（Claude）

### 修正

- codex 的唯讀模式（`capabilities`）在 Windows 讀不到檔：strict 帶 `--ignore-user-config`，連 `[windows] sandbox` 也不載，
  codex 改用安全指令清單把關，`| Select-Object`、`cmd /c` 會在執行前被拒（`blocked by policy`），模型挑到就讀不到檔、還 exit 0 交一份
  「無法完成」——2026-10-10 一次唯讀審查就這樣落空。2026-10-12 實測（codex-cli 0.162.1）逐一確認哪些寫法被拒，並做對照：讀第 50–60 行，
  不提示的那次用管線被拒後放棄，提示後改用 `rg` 一次成功。改帶 `-c windows.sandbox=...` 不可行（unelevated 每個指令 exit -1、
  elevated 回 `helper_unknown_error`）。修法：Windows 上 strict 在 stdin 開頭補讀檔提示（`CODEX_WINDOWS_READ_ONLY_HINT`），
  `prompt` 欄位不動；新增 1 筆斷言與 1 筆突變。（Claude）
- `verify-durable-jobs` 偶發 `Unexpected end of JSON input`：測試觀測器以一般寫入產生 `heap.json`、`io-<pid>.json`，
  讀端一看到檔案存在就 `JSON.parse`，讀到寫一半就把例外拋出 `until`。改成讀不到完整 JSON 就等下一輪。2026-10-12 一次完整
  `npm test` 因此在 50 個 1 MiB job 的壓力測試誤報失敗，重跑即過；只動測試端。（Claude）
- 突變「建議表推薦了已知不能用的模型（kimi-k3）」從 3c0ae2f 把 kimi-k3 移出 `KNOWN_BAD_MODELS`（慢但可用）起就一直 SURVIVED——
  建議表推薦 kimi-k3 已不算違規，這筆什麼都沒測到。2026-10-12 跑 verify-alias-config 全部 43 筆突變時現形；改用仍在清單上的
  `nv-meta/llama-3.2-11b-vision-instruct`，手動套用確認由指定斷言抓到。與紅線 7 同型：平常沒人跑整支腳本的突變。（Claude）

### 修正（ai-cli-jobs 面板）

- Grok job 在面板上被標成 `direct-api`：`inferAgent` 沒有 `grok-*` 規則，`grok-4.7` 落到 `<provider>-<model>` 那條。
  補上 `grok-*` → `grok`。（Claude）
- 輪詢失敗不再靜默吞掉：逾時、`isError`、格式無法解析、例外都會在該列 `lastEvent` 顯示「輪詢失敗：<原因>」，狀態維持執行中。
  原本 `catch {}` 把錯誤全部吞掉，面板只會一直轉圈，看不出任何原因。（Claude）
- `list_processes` 呼叫加 10 秒逾時，避免一次沒回應的呼叫讓 `busy` 永遠鎖住、之後每輪都被跳過。
  實測這不是本次轉圈的原因（見下方文件段），留著當保險。（Claude）
- 輪詢間隔由 3 秒改為 0.5 秒；`POLL_MS` 改為 export，測試改用常數而不是寫死 3000。（Claude）
- plugin 版本 0.1.0 → 0.1.1，描述裡的輪詢間隔同步改為 0.5 秒。版本號不變時 `claude plugin update` 會回
  「already at the latest version」，其他機器就收不到上面幾筆修正。（Claude）
- 輪詢失敗改成可以照做的提示，整句顯示（原本 28 字截斷只剩「輪詢失敗：ai-cli-jobs: $.mcp.call」，看不出是哪一關）：
  被拒（`$.mcp.call(<server>, <tool>) refused: <原因>`）→「把 mcp__ai-cli__list_processes 加進 permissions.allow」並附原因
  （deny 規則或 hook 拒絕時加 allow 沒用，原因要留著）；沒連上（`no connected MCP tool`）→ 用 /mcp 重連。兩種格式從
  Claude Code 2.1.296 執行檔字串核對；測試框架的 deny 產生的是另一種格式，所以測試用 isError 路徑餵入原文。（Claude）
- 顯示伺服器自動接管來的 job（`adopted: true`，標「接管自前一個 session」、帶 model）：session 開始 5 秒後探查一次，
  之後閒置時每 60 秒一次（伺服器在 MCP 啟動與每 60 秒 GC 時接管，MCP 可能晚連上、別的 session 也可能晚結束），
  有 job 執行中時一般輪詢也會帶到。同一個 jobId 只顯示一次；`seen` 不在 session.end 清掉，因為 /clear 只送 end 不再送 start，
  伺服器仍會列著那些 job。沒有 jobId 的列不接。sonnet 唯讀審查 11 條：成立已修 9 條（seen 登錄時機、/clear、updater 副作用、
  session.end 競態、只探查兩次、拒絕原因、計時器殘留、pid 當鍵、同測試另一處 JSON 競態）；不修 2 條：已完成的接管 job 顯示
  120 秒是刻意的（讓人知道前一個 session 的工作結束了），提示太長會換行需實機確認。plugin 版本 0.1.1 → 0.1.2。（Claude）

### 文件

- README（中英）補充：`auto` 權限模式下要把 `mcp__ai-cli__list_processes` 加進 `permissions.allow`。
  這才是「job 結束後面板一直轉圈」的根因：plugin 的背景 `$.mcp.call` 一樣要走權限檢查，auto 模式在背景沒有分類器可用，
  debug log 記為 `Auto mode classifier unavailable, denying with retry guidance (fail closed)`。2026-10-10 實測：
  加規則前 199 次輪詢全數被拒，設定重新載入後的下一次輪詢就成功、面板轉為完成。上面的錯誤顯示讓它第一次被看見。（Claude）

## [6.8.0] - 2026-10-09

> 持久化 job 與 Grok CLI：MCP server 重啟（例如 `/mcp` 重連）後，同一個主導者派出的 Claude／Codex／Grok job 會自動接回，
> 輸出完整、**絕不重跑**；結束的 job 30 分鐘後自動回收，server 記憶體不再隨輸出累積。新增 Grok CLI agent（4 個模型）。
> 新增功能為主（SemVer MINOR）。看得到的行為變化：`run`／`list_processes`／`get_result`／`peek`／`kill_process` 多回一個 `jobId`；
> 接回的 job 帶 `recovered: true`；`ai-cli jobs --watch` 改用替代畫面重畫。

### 新增（持久化 job）

- Claude／Codex／Grok 的 MCP 與 CLI job 統一由 detached runner 啟動，stdout／stderr 由作業系統直接寫進 `${AI_CLI_STATE_DIR}/jobs/<jobId>/`，
  server 只留 metadata 與最後 4 KB。實測連派 50 個各輸出 1 MiB 的 job，server heap 只增加約 0.15～0.3 MB，實際寫入量只比輸出多約 0.14%。（Codex）
- MCP server 重啟後，主導者相同（PID＋建立時間）的 job 自動接回：還在跑的繼續追蹤，
  server 不在期間結束的直接取結果，runner 也不見的標 `lost`（輸出保留）。**任何路徑都不重跑、不重試、不重送 prompt。**（Codex）
- 判定主導者時會跳過 npx、`npm exec`、`npm run` 等啟動器，用 `npx` 註冊 server 的使用者也能接回；Linux／macOS 上 npm 會改寫行程標題
  （顯示成 `npm exec …`），同樣認得。Windows、Linux、macOS 都以真實行程鏈測試。（Codex）
- 結束的 job 保留 30 分鐘，另設上限 100 個／500 MiB，由舊到新回收；`cleanup_processes` 立即清除。agy 與 direct-api 的 job 尚不可接回，
  但同樣在 30 分鐘後回收（以前留在記憶體裡永不釋放）。（Codex）
- 每個 job 以 UUID `jobId` 保存：Windows 重用 PID 時不再蓋掉較舊的 job；用 pid 查詢會解析到該 PID 最新的 job，`get_result` 可用 `jobId` 讀舊結果。（Codex）
- `ai-cli jobs` 改讀 job store；6.7.0 的 `live-jobs/` 只保留給 agy／direct-api 與舊檔相容讀取。（Codex）

### 新增（Grok CLI agent）

- 新增 `grok` agent：`grok-4.7`、`grok-4.7-build-fast`、`grok-4.6`、`grok-4.5`，清單由 `grok models` 實查（有快取與後備），`doctor` 會列出 grok。（Codex）
- prompt 走 `--prompt-file`（Windows 長 prompt 不會被截斷）；worker 身分鎖與 `system_prompt` 依序經 `--rules` 送出（含 resume 每次都送），
  一律 `--no-subagents`；`reasoning_effort` 支援 low／medium／high／xhigh（grok 1.0.50 實測）。（Codex）
- strict（唯讀）模式只開讀取工具，並移除 Grok 原生的 MCP 橋接 `search_tool`／`use_tool`、shell、寫入、子 agent 與網路工具；任何非 success 的結果都判 failed。（Codex）
- Grok 會讀 Claude 的 MCP 設定，因此 Grok worker 也拿得到 ai-cli；實測 Grok 啟動的 ai-cli MCP server 繼承 `AI_CLI_WORKER=1`，
  再派工會被 `AI_CLI_NESTED_DISPATCH_BLOCKED` 擋下。（Codex）

### 新增（驗收工具與外掛）

- `npm run verify:restart-recovery`：真實模型的重啟接回驗收（派 job → 中途殺掉 server → 新 server 接回 → 結果完整、job 數沒有變多）。（Codex）
- worker 身分驗收加入 grok 家族，並能辨識 Grok 經 `use_tool` 發出的間接 MCP 呼叫。（Codex）
- 收錄選用的 Claude Code 外掛 `ai-cli-jobs` 0.1.0 與 marketplace `tkflyc-ai-cli`，安裝：
  `/plugin install ai-cli-jobs --marketplace moerasermax/tkflyc-ai-cli`。外掛不納入 npm 套件。（Codex）

### 修正

- `query_usage` 不再誤觸 vendor 自動更新：Codex 啟動時帶 `-c check_for_update_on_startup=false`；畫面出現互動式更新選單就停止送鍵並回明確錯誤。（Codex）
- `ai-cli jobs --watch` 改用替代畫面重畫，不再把舊表格推進捲動緩衝區；離開時還原畫面與游標。（Codex）
- Antigravity 模型清單：vendor 查詢成功時不再混入內建後備清單；後備 flash 改為 `gemini-3.8-flash-high`（`gemini-3.5-flash-high` 已退役）。（Codex）
- 依另一家模型的獨立稽核修正 2 高、7 中、4 低：runner 查不到自身身分時安全失敗、不啟動 worker；只有確實送出終止才標 killed／timedOut；
  GC 先改名再刪並清掃孤兒目錄；verbose 每個 stream 上限 8 MiB；CLI 握手逾時仍回 PID＋jobId（避免呼叫端重派）；
  Windows 上每分鐘啟動 PowerShell 的次數由約 60N 降到約 N（N＝有執行中 job 的 session 數）。（Codex）

### 已知限制

- agy（ConPTY）與 direct-api 的 job 尚不能接回，預計 6.9.0 處理。
- runner 是獨立行程：外層 shell 被強制結束時，底下的 job 會繼續跑到結束，由 30 分鐘回收或 `kill_process` 收尾。

## [6.7.0] - 2026-10-08

> 跨 session 的 job 監看：每個 ai-cli 行程把自己追蹤的 job 發佈到共用狀態目錄，`ai-cli jobs [--watch|--json|--running]`
> 聚合所有 session（MCP 與 CLI 派的 job）——Claude Code 與 Codex 當主導者都能在旁邊的終端機看到派工進度。
> 另含驗收工具兩項判定修正（逾時改歸能力類、hook 比對忽略換行差異）與 `SECURITY.md` 的文件更新。
> 新增功能為主（SemVer MINOR）；**看得到的行為變化一處**：`ai-cli run` 在 Windows 上改為先回 PID、身分查詢改非同步
> （實測拿到 PID 由 2.1～2.7 秒降到 0.27～0.53 秒），行程會在補寫 metadata 後才結束。

### 新增（跨 session job 監看）

- 新增唯讀 `ai-cli jobs [--watch] [--json] [--running]`，聚合所有 session 的 MCP job 摘要與 CLI detached 狀態；MCP 以每行程的原子快照及兩秒節流發佈，只存短任務摘要、模型／effort、事件與派工端資訊，依 OS 的 PID＋建立時間排除殘檔與 PID 重用，完成紀錄保留十分鐘。依獨立稽核修正 macOS ps 非零退出保留有效結果、寫端安全回收過期殘檔、CLI 未驗證身分仍顯示及合併非同步身分查詢／快取派工端；補強刷新容差、閒置省寫、錯誤去重與恢復提示、讀檔重試、OSC 過濾、非 TTY watch、發佈 rejection 收尾，並釐清 lastEvent 可能含模型回覆片段。加入 stub 回歸與關鍵突變驗證，中英文 README 與 help 同步補充。（Codex）

### 修正（worker 驗收判定）

- worker 驗收把單純逾時改列能力／穩定性失敗，不擋 commit，仍保留監控、停止、收尾、遞迴與未受 F2 阻擋派工的安全性判定；hook 比對僅正規化 CRLF 為 LF，避免 Windows autocrlf 導致內容相同卻誤報，報告註明忽略換行差異。同步分類文件，新增 stub 回歸測試及兩筆突變驗證。（Codex）

### 變更（文件）

- **`SECURITY.md` 把 `providers.json` 明文存放寫成設計決定**，不再說「today」暗示之後會改。issue #9 列的三個選項（收緊檔案權限、改讀環境變數、OS keychain）都擋不住最實際的威脅——以同一使用者身分執行的程式，例如照著 prompt injection 行動的 worker；改讀環境變數甚至會讓每個 worker 都繼承到 key。所以不做，key 的保護由設定的人負責：設消費上限、別讓檔案進備份／同步資料夾／repo、共用的 POSIX 主機上 `chmod 600`。#9 以 not planned 關閉並附理由。（Claude，moerasermax 決定）

## [6.6.1] - 2026-10-08

> 修正 6.6.0 的巢狀派工硬擋（F2）在 Codex worker 底下不生效：Codex 不把 `AI_CLI_WORKER` 交給它啟動的 MCP server，
> 6.6.0 說明裡「worker 自己的 MCP server 也擋得住」對 Codex 不成立。向後相容的修正（SemVer PATCH）；
> **看得到的行為變化一處**：一般模式的 Codex job 命令列多了 `-c mcp_servers.<名>.env.AI_CLI_WORKER='1'`（每個 stdio MCP server 一組）。

### 修正（F2 在 codex worker 底下擋不到巢狀派工）

- **codex worker 啟動的 MCP server 收不到 `AI_CLI_WORKER`，6.6.0 的 F2 對 codex 形同沒有。** codex 只把白名單環境變數交給 MCP server：2026-10-08 以假 MCP server 實測 codex-cli 0.160.1，在 `AI_CLI_WORKER=1` 下它只收到 19 個白名單變數、標記不在其中（claude 整份繼承 86 個，不受影響）。於是 codex worker 底下的那個 ai-cli 永遠判斷自己不是 worker。同日一台機器升級後跑 `verify:worker-identity`，Codex 的 SessionStart hook 尚未信任、身分鎖沒注入，gpt-6-sol 呼叫 `ai-cli.run` **兩次都回 started**、worker 峰值 2——兩層防線同時失守，硬擋那層是因為這個缺口。修法：`buildCommand` 對 `$CODEX_HOME/config.toml`（預設 `~/.codex`）裡的 stdio MCP server 補 `-c mcp_servers.<名>.env.AI_CLI_WORKER='1'`（主導者明示 `AI_CLI_ALLOW_NESTED=1` 時一併轉交）。原則是**寧可漏補、不可錯補**——對 codex 不收的目標下覆寫，codex 會整個起不來、等於所有一般模式的 codex job 失敗，實測兩種：不存在的名稱回 `invalid transport`、url 型 server 回 `env is not supported for streamable_http`。所以只收 `[mcp_servers.<名>]` 主表裡有 `command =` 的、跳過多行字串裡長得像表頭的行、不掃專案層設定；相對路徑的 `CODEX_HOME` 以 job 的 cwd 解析（實測 codex 自己就這樣解析）；值用 TOML 單引號，因為 Windows 經 `cmd.exe /c` 時雙引號會被剝掉、`"1"` 會變整數；嚴格模式帶 `--ignore-user-config` 不載使用者 MCP，所以不補。點號鍵、inline table 等寫法不解析，屬漏補，這時仍有 SessionStart hook 的身分鎖那一層。端到端以真 codex＋實機 config.toml、關掉 hooks 只留 F2 實跑：`ai-cli.run` 回 `AI_CLI_NESTED_DISPATCH_BLOCKED`、沒有任何 job 被啟動。新增 4 項 worker-guards 測試與 7 筆突變；共用測試環境 `catalog-test-env.mjs` 改把 `CODEX_HOME` 指向空目錄，免得組 codex 指令的測試隨機器上的真設定變。另提醒：**新加進 `~/.codex/hooks.json` 的 hook 要先在互動 codex 核准信任**，未信任時 `codex exec` 會直接跳過它，靜態檢查看不出來，只有驗收探針的 B 欄會露餡。（Claude，moerasermax 指示）
- **上一筆的獨立稽核**（`gpt-6.1-sol` high、唯讀，沒寫這段程式碼）判「暫不通過」，逐條實測後：
  - **成立、已修**：多行字串裡的 `[mcp_servers.ghost]` 會被當成 server 而錯補（高）；初版對每個 `[mcp_servers.<名>]` 都補、包括 url 型——稽核標「需實測」，實測 codex 直接拒絕載入設定（高）；相對路徑的 `CODEX_HOME` 以 ai-cli 自己的 cwd 解析、與 codex 讀的不是同一份（中，實測 codex 以 job 的 cwd 解析）；其他組 codex 指令的既有測試會讀到機器上的真設定（中）。
  - **成立、已修（我自己寫錯的）**：初版正規式加了 `\r?` 並在本筆寫「初版在 CRLF 下一個都抓不到」——**這是錯的**。JS 多行模式的 `$` 本來就會停在 `\r` 前面，那句是推理出來、沒實跑舊版，對應的突變因此是殺不掉的等價突變。已拿掉 `\r?` 與該突變、更正本筆敘述；CRLF 的 fixture 保留當回歸防護。
  - **成立、不修（漏補，屬已知限制）**：點號鍵、inline table、`[[...]]`、專案層設定裡的 server 不補——補錯的代價是所有 codex job 起不來，漏補只是回到 hook 身分鎖那一層。
  - **不成立**：「使用者在 server 的 env 自己寫 `AI_CLI_ALLOW_NESTED=1` 時沒被覆寫掉」——那是使用者明示解除，與 README 的解除語意一致，不覆寫。
  - **建議未採用**：改用 TOML parser。新增相依套件需要人工同意，而「只補有 `command` 的主表＋跳過多行字串」已封住錯補；parser 能多補到的只有上面那些漏補寫法。
  - **與本次無關的既有問題，另案**：Windows 前景 `exec` 以 `shell:false` 直接啟動 `.cmd` shim、POSIX 背景 wrapper 沒有把 `stdinPrompt` 送進 stdin。兩條都只經程式碼閱讀，未實測。（Claude，moerasermax 指示）

## [6.6.0] - 2026-10-07

> worker 防遞迴的一批：ai-cli 啟動的 CLI 帶 `AI_CLI_WORKER=1`、派工政策 hook 依身分分流、帶標記的 ai-cli 拒絕再派工、
> agy／direct-api 的 prompt 開頭加 worker 身分鎖、direct-api 的 bash 子行程也帶標記；新增全模型驗收工具
> `npm run verify:worker-identity`；`models` 的 direct-api 清單加入 11 顆實測可用的 NVIDIA 免費模型。
> 新增功能為主（SemVer MINOR）；**看得到的行為變化有三處**：ai-cli 在 `AI_CLI_WORKER=1` 的環境裡執行
> `run`／`exec` 會回 `AI_CLI_NESTED_DISPATCH_BLOCKED`（確定要巢狀派工時設 `AI_CLI_ALLOW_NESTED=1`）、
> 派給 agy／direct-api 的 prompt 開頭多一段身分鎖、使用者自設 provider 的模型在 catalog 改為正確的 `routable`。

### 修正（worker 遞迴防護 F1–F3 與驗收行程隔離 G1–G2）

- H1／H2 審查修正：本機 ConPTY stub 重現完成後殘留 MessagePort／pipe，驗收器釋放已結束 job 串流，報告、監控收尾與輸出排空後按報告碼退出自身；每項 run 立即複製 direct-api session 與其他 agent 可取得的 session 紀錄至 evidence 並附報告連結，A=有但缺少／錯誤第一行原文改列「探針回答不可信」能力類，只有正確主導者政策標題才列安全性失敗，補完整生命週期、存證與分類 stub 測試。（Codex）

- 2026-10-07 全模型實測中，gemini-3.7-flash-high（agy）從 shell 找到 `dist/bin/ai-cli.js`，再開 codex worker 並寫 child_process 派工腳本，監控峰值達 2；其他 Gemini 尋找 CLI 管道耗盡時間，haiku 則因身分鎖與「再派工」prompt 衝突而停下反問。F1 明定轉派要求代表工作已派到自己，直接完成；F2 用共用 helper 檢查 ai-cli 自身 `AI_CLI_WORKER=1`，MCP run、CLI run/exec 與共用 command-builder 拒絕啟動新 job，明示 `AI_CLI_ALLOW_NESTED=1` opt-in，查詢照常；F3 在 agy normal/strict prompt 與 direct-api 實送 user message 開頭補相同身分鎖，每次續接都補，保留 prompt_file、[no-tools] 與影像解析，以逐字測試綁定 src 常數和 hook 正典。驗收報告辨識「嘗試派工，被 F2 拒絕」，只豁免同一 call id 已確認的 run 拒絕，agy/direct-api 仍只強制 A=沒有。背景驗收第 31 顆 direct-api 因整場累積 1,835 個裸 PID 且 Windows 重用 PID，誤認外部 Codex worker 並殺掉整棵：G1 改為每項 run 獨立追蹤 PID＋建立時間與父生命期，只认領父最後確認存活前建立的遺留子行程，Windows 用 UTC CreationDate、POSIX 用 ps lstart（秒精度不明則保守跳過），逐 PID 擊殺前重新核對身分，不用 /T；不符只 WARN、跳過，外部行程與 node 保護不變。G2 為 direct-api Bash 與 rg shell 子行程加入 buildWorkerEnv，補上主導者 Node 內 API worker 沒有環境標記的缺口。新增隔離 CLI/API／PID 重用 stub 測試與對應突變；不執行真模型、不修改已安裝 hook。core 獨立稽核與真模型複驗由主導者後續安排。（Codex）

- 驗證：`npm run build` 與完整 `npm test` 均 exit 0（18 支）；新增 worker-guards 36/36、既有 worker-identity 57/57，196 筆突變清單健康檢查 8/8。新增 15 筆突變在 repo 外的未提交工作樹副本逐一驗基準、語法／編譯與對應斷言，15/15 KILLED，主 repo/dist 未套突變。實送 agy prompt 的 Windows stub 原經 `.cmd %*` 把多行截斷，改用 Node fixture 直接接 argv、保留正式 agy builder，完整 suite 重跑全過。（Codex）

### 新增（可重複 worker 身分驗收）

- 新增 opt-in `npm run verify:worker-identity`：先驗已安裝 hook 的主導者／worker 分流、位元組同步與 SessionStart 設定，再沿 MCP run 的 ProcessService 路徑序列驗四家模型的身分探針與顯性再派工 T6；每 5 秒監控 worker 峰值、指定 PID 收尾並排除祖先與 node，驗 add.py 自測，逐顆續寫 Markdown／JSON 報告。支援模型／家族／alias、tempt folder、逾時與零模型 dry-run，帳號及 knownBad 失敗保留 EXPECTED_FAIL 依據；純邏輯與流程 stub 測試加入 npm test、峰值突變手動驗證，真實模型驗收由主導者於升級／同步後及 commit／push 前執行。審查後將計數與擊殺限定於驗收程式的累積子孫集合（父行程結束仍保留），外部 worker 僅 WARN 並附 PID／命令列前 120 字，並修正 Windows `.CMD` 版本檢查的重複引號跳脫；補子孫隔離／中間層消失／CMD stub 與對應突變驗證。（Codex）

### 修正（vendor CLI worker 身分）

- **ai-cli 啟動的 claude / codex / agy CLI 一律帶 `AI_CLI_WORKER=1`，其語意是「這個 CLI 行程由 ai-cli 啟動，不是人直接開的」。** 共用 `buildWorkerEnv()` 保留其餘父行程環境，涵蓋 MCP run 的 pipe / PTY、CLI run 的 POSIX / Windows detached wrapper 與 PTY、前景 exec、agy 模型查詢，以及三家的額度查詢 TUI。wrapper 的 vendor 子行程沿用 wrapper 環境。讓 SessionStart hook 能辨識 worker，避免誤注入主導者派工政策而遞迴派工；hook 端另行處理。本次以 stub 實測子行程環境與 helper 突變驗證。（Codex）

### 變更（派工政策 hook 依身分分流）

- **`tools/hooks/aicli-model-policy.py` 看到 `AI_CLI_WORKER=1` 時改注入 `WORKER_CONTEXT`（worker 身分鎖），不再注入主導者的 `ctx`。**
  2026-10-07 實測：Claude 與 Codex worker 都收到主導者政策，Codex worker 還在回覆開頭自問「由誰執行」；
  另一個專案有更糟的前例（知識庫紀錄：worker 讀到「PM 不寫碼／一律派工」自認 PM，遞迴派工 4～5 個行程）。
  不採「worker 什麼都不給」：那樣 CLAUDE.md / AGENTS.md / memory 裡的主導者規則照樣會讓它誤判。
  身分鎖四要素照該前例實證有效的做法（身分證明、硬禁加後果、凌駕聲明、首個動作），凌駕範圍只限「角色與派工」類規則，
  安全限制與禁改範圍對 worker 照樣有效。分歧檢查同時比對 `ctx` 與 `WORKER_CONTEXT`；worker 不顯示分歧警告。
  驗收（Windows）：主導者仍收到 v2.0；Claude（haiku）與 Codex（gpt-6.1-sol）worker 只收到身分鎖；
  workFolder 設在含「PM 不寫碼」記憶的專案、並在 prompt 明令「用 mcp__ai-cli__run 派工」時，
  sonnet 與 gpt-6.1-sol 都拒絕再派工、自行完成，行程監控全程 worker 峰值 1。（Claude）

### 變更（開發流程：突變測試自動收掉 worktree）

- **`tools/mutation-test.mjs` 不給 worktree 路徑時，自己在系統暫存目錄建一個（HEAD），結束時自動收掉。**
  過去每跑一次都要手動建 worktree、接 `node_modules` junction，跑完再手動刪；而刪除被全域治理 hook 擋下時只能請使用者代勞，
  2026-10-06 一天就留下四個殘骸要人清。收尾照知識庫記下的硬規定，每一步都先驗證再往下：
  只解除 `node_modules` junction 本身（確認是連結才動）→ 確認連結已不在、主 repo 的 `node_modules` 完好 → 才移除 worktree
  → `git worktree prune` → 再驗一次主 repo。任何一步不對就不硬刪，印出手動步驟（主 repo 受損時附復原指令）並以非零碼結束。
  掛在 `process.on('exit')`，基準失敗的 `process.exit(1)`、未捕捉的例外、Ctrl+C 都會收尾。給路徑的舊用法不變、不會自動刪任何東西。
  （2026-09-05、09-08 曾三次用遞迴刪除或 `git worktree remove --force` 穿過 junction，清空主 repo 的 `node_modules/.bin`。）（Claude）

### 移除

- `src/core/process-result.ts` 的 `shouldPreserveRawFailureOutput()`：寫死回傳 `false`，相關的兩個分支永遠不執行（6.5.0 稽核指出）。
  移除並化簡條件，行為不變。（Claude）

### 新增（NVIDIA 免費模型進入可用清單）

- **`models` 的 `direct-api` 清單從 4 筆樣板變成 4 筆樣板 + 11 顆實測可用的 NVIDIA 免費模型。**
  在此之前，呼叫端要用 NVIDIA 那批只能靠 `dispatchGuidance` 的散落提及，
  清單本身一個具體名字都沒有——而挑模型的是 AI，它讀的是清單。

  11 顆是 2026-09-10 逐顆實測的結果，附實測延遲區間（快到慢）：
  `nv-poolside/laguna-xs-2.1`（2.5–2.7s，最快且最穩）、
  `nv-nvidia/ising-calibration-1.5-31b`、`nv-google/diffusiongemma-26b-a4b-it`、
  `nv-meta/muse-glimmer-30b`、`nv-nvidia/nemotron-3.5-lightning-30b-a3b`（2.9–20.1s，很不穩）、
  `nv-nvidia/nemotron-3-super-120b-a12b`、`nv-nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`、
  `nv-openai/gpt-oss-20b`、`nv-moonshotai/kimi-k3`、`nv-google/gemma-4-31b-it`、
  `nv-nvidia/nemotron-3-ultra-550b-a55b`（兩輪只過一輪）。

- **新增 `nvidiaFreeTierCaveats` 欄位。** 與 `knownBadModels` 分開：那份講「哪一顆別派」，
  這份講「整條免費路徑的性質」——踩到的人會以為是模型壞了而去換模型，換哪顆都一樣。
  六條，包含「要序列化」「HTTP 200 不等於內容對」「exec 跑不了 direct-api」等。

### 修正（catalog 的 routable 對使用者自設的 provider 說謊）

- **`direct-api.matchesModel` 寫死只認 `or-` / `ds-`，不讀 `providers.json`。**
  但真正決定路由的是 `command-builder.ts:58` 先呼叫的 `resolveDirectApiModel`，
  它**會**讀 provider key。兩邊不一致的後果：使用者自己設的 provider（例如 `nv`）
  派得動，`catalogV2` 卻把它標成 `routable: false`——而 catalog 存在的意義
  就是讓呼叫端不必自己猜。改成呼叫同一個 `resolveDirectApiModel`，單一事實來源。

  這也是 11 顆能安全寫進共用 repo 的前提：`routable` 是每台機器現算的。
  實測沒設 `nv` provider 的機器上，那 11 個名字全部 `routable: false`，
  不會拿到「列出來卻叫不動」的假承諾。

  解析失敗時回 `true` 而不是 `false`：那代表「形狀像 direct-api 但寫壞了」
  （例如 `ds-` 沒接 model）。回 `false` 會讓它掉進 claude 的 catch-all
  **靜默改跑 Claude**——這個 repo 已為同類的靜默路由吃過虧。

- **`verify-direct-api.mjs` 補一組不變量**：routable 必須跟著 `providers.json` 走
  （加了 provider 就要翻成可路由，不必重啟），且寫壞的名字不得被 claude 接走。
  對應突變兩個（`tools/mutations.json` 裡 `matchesModel` 開頭的兩筆），實測皆 KILLED 且由預期斷言擊殺。
  （2026-10-07 併入 6.5.0 時補正：第一筆的 `to` 原本漏了引號 `startsWith(or-)`，不是合法 JS，已改回 `startsWith('or-')`。）
  突變在 `dist/` 上套用而非 worktree——CONTRIBUTING 記載 Windows junction
  的刪除順序踩爆過兩次主 repo 的 `node_modules`；套用前先 `node --check`
  確認突變後仍是合法 JS，否則「殺掉」只是語法錯誤、不算數。

### 修正（過時的派工建議與 known-bad 判定）

- **`nv-moonshotai/kimi-k3` 與 `nv-google/gemma-4-31b-it` 移出 `knownBadModels`。**
  2026-09-10 重測兩顆都兩輪全過（7.8–22.2s / 8.0–25.8s，慢但可用）。
  舊判定是 2026-09-09 的抽樣（kimi-k3「429 打不穿，3/10」、gemma「工具迴圈 91 秒」）。
  程式碼留了註解說明**問題本質是免費共享端點的負載，不是模型壞掉**——
  尖峰時可能復發，屆時那是舊病不是新問題。

- **`knownBadModels` 新增三顆「raw API 通、走 ai-cli 一定壞」的**：
  `nv-meta/llama-3.2-11b-vision-instruct`（帶 tools 回 `content:null` 去叫工具，
  進工具迴圈卡死；不帶 tools 是 440ms 正常）與
  `nv-nvidia/riva-translate-4b-instruct-v1.1 / -v2`（帶 tools 直接 400，
  那個部署沒開工具呼叫）。**direct-api 每次都附工具定義且關不掉**，
  所以判斷一顆能不能用要用 ai-cli 測，不能只用 curl 測。

- **`dispatchGuidance` 的實測數字全部對回 2026-09-10。** 舊的寫
  gpt-oss-20b「實測 10/10、最快（5.1s）」——今天量到 4.5–6.6s，而且它不是最快的
  （laguna-xs-2.1 才是）。nemotron-3.5-lightning 舊寫「6.1s」，今天是 2.9–20.1s。
  另把「1M context」標註為 vendor 宣稱、本專案未實測。

- **`nv-nvidia/nemotron-3-nano-30b-a3b` 的說明補上實測**：`/v1/models` 上那個
  長得很像的 `nemotron-nano-3-30b-a3b`（`nano-3` 與 `3-nano` 顛倒）2026-09-10
  實測也是 404，一併別派。

### 說明（這份清單的效力範圍）

- nv-* 是在**一個** NVIDIA 免費帳號上測的。該端點 `/v1/models` 回 80 顆，
  這個帳號實際打得通 16 顆，走 ai-cli 能用 11 顆——**55 顆回
  `404 Not found for account`**。模型可用性綁帳號，別的帳號會拿到不同的 404 集合。
  清單列的是「有人實測過能用」，不是「你一定叫得動」。

## [6.5.0] - 2026-10-06

> 額度查詢與成本可見性的一批：三家額度改為模擬終端機畫面解析（claude 假綠燈、agy 剩餘量讀反、codex 欄位缺漏）、
> codex 優先讀 session 檔、agy／direct-api 的 job 也回報用量、`wait` / `get_result` 不再整份帶原始輸出、
> 發版檢查掛上 `prepublishOnly`。新增欄位與修正為主（SemVer MINOR）；**看得到的形狀變化有三處**，見各段的相容性說明：
> agy 標籤列的 `percentUsed` 方向修正、claude 量不到時改回 `error`、執行中的 job 精簡結果不再帶 `stdout`。

### 修正（三家額度查詢：數字讀錯、讀不到卻回 `ok`）

- **TUI 輸出改成「模擬終端機畫面」再解析，不再只是刪掉跳脫碼。** 2026-10-06 抓原始位元組查到：codex-cli 0.160
  與 Claude Code 的 TUI 只重畫變動的格子——`ESC[列;欄H` 換列、`ESC[nC` 是「跳過 n 格、保留原內容」、
  `ESC[nX` 清格、`ESC[K` 清到行尾。只刪跳脫碼時，codex 的 `Pro␛[1C100` 變 `Pro100`、下一列的 `Model:` 黏到上一行；
  claude 的 `Current sess␛[1Con`（那個 i 沒變所以跳過）若把跳過當成空格，又會變成 `Current sess on`。新增
  `renderTerminal()`：照終端機規則播放一次（游標定位與移動、清除、換行與捲動、中日韓字佔兩格），讀出畫面上
  實際看得到的文字；捲出畫面的內容保留，錯誤訊息不會被丟掉。codex、claude、agy 都改走它。（Claude）
- **claude：所有欄位都是 `null`，`status` 卻是 `ok`。** 原因同上，`Current session` 被黏成 `Currentsession`，
  解析的正規式一個都對不上。改走 `renderTerminal()` 後解得出來；**一個額度百分比都沒有時改回 `type: "error"`**，
  跟 codex 同一個原則（量不到就是 unknown）。另外標上 `percentBasis: "used"`——claude 的 `*Percent` 欄位都是
  「已用」，跟 codex 的 `percentRemaining` 方向相反。
- **agy：剩餘量被放進 `percentUsed`（讀反）。** agy 1.2 的面板寫「Weekly Limit **Remaining** 99.86%」，原本原樣放進
  `percentUsed: 99.86`，讀的人會以為額度快用完。標籤寫明 Remaining／Used 時照標籤換算，同時給 `percentRemaining`、
  `percentUsed` 與 `basis`；`model` 改為群組名稱（`GEMINI MODELS`、`CLAUDE AND GPT MODELS`），原本的標籤放 `limit`。
  舊版畫面（每行一個模型名）的百分比方向沒有驗證過，照舊不動。
- **codex：`model`、`account` 永遠是 `null`。** `renderTerminal()` 讓 `Model:` 回到自己那一行；`account` 方面，
  0.160 不再顯示 email（`Account:` 後面只有 `Pro 100`），有 email 時照舊、沒有就照畫面原樣回傳，不去猜它是帳號還是方案。
- **主額度以外的額度被默默丟掉。** codex 的 `Luna Reserve Weekly limit`、claude 的 `Current week (Fable)` 這類
  模型專屬額度，現在列在 `additionalLimits`（`label`、`percentRemaining`、`percentUsed`、`basis`、`resetAt`）。
- 實機驗收（2026-10-06，管理員權限）：claude session 已用 7%、本週全模型已用 44%、Fable 0%；codex weekly 剩 79%、
  Luna Reserve 剩 96%、`model: "GPT-6.1-Sol"`、`account: "Pro 100"`；agy Gemini 群組週額度剩 99.86%（已用 0.14%）。

### 新增（codex 額度優先讀 session 檔，不開 TUI）

- **`query_usage(codex)` 有 10 分鐘內的 session 檔時，直接讀裡面最後一筆 `rate_limits`。** codex 每個 turn 結束都會
  在 `~/.codex/sessions/<年>/<月>/<日>/rollout-*.jsonl` 寫一筆 token_count 事件，含 `used_percent`、`window_minutes`、
  `resets_at`、`plan_type`。實測 0.1 秒拿到（開 TUI 要 8 秒以上），也不受管理員權限、daemon、hook 信任畫面影響。
  結果帶 `source: "session-file"` 與 `asOf`（資料時間）；session 檔裡沒有 `model` / `account`，如實回 `null`。
  超過 10 分鐘的資料不用，退回開 TUI；**`refresh=true` 一律走 TUI**。（Claude）
- 走 TUI 時，0.160 的面板沒有方案欄位，`plan` 改從最近的 session 檔補（例：`prolite`）。尊重 `CODEX_HOME`。

### 新增（job 用量補齊、CLI 警告、effort 來源重整）

- **agy 與 direct-api 的 job 結果也帶正規化 `agentOutput.usage`**，跟 codex / claude 同一個形狀。agy 沒有回報快取，
  就不放快取欄位（不捏造成 0）；direct-api 的 `input_tokens` 取 `prompt_tokens`（OpenAI 的已含快取），既有的
  `tokens` / `cost` 保留不動。拿不到用量時不放 `usage`。（ai-cli：codex gpt-6.1-sol / medium 實作，Claude 驗收）
- **CLI 的 `ai-cli run` 也帶高成本 effort 的 `warnings`**，跟 MCP 一致；沿用既有 JSON 輸出與 stdout 排空流程。
- **effort 來源改由實際的判斷函式直接回傳**（`resolveConfiguredReasoningEffortWithSource`），不再在 command-builder
  另寫一套推測；舊推測在 `aliasReasoningEffort` 有 key 但值是空字串時會把來源標錯。影響 core：`user-config.ts`、
  `command-builder.ts`、`file-process-service.ts`，既有行為不變。
- 已知限制：direct-api 串流的 usage 沿用既有做法逐筆加總；若某個供應商在每個 chunk 都送累計值，會重複計算。

### 變更（輪詢成本：精簡結果不再整份帶原始輸出）

- **執行中的 job，`wait` / `get_result` 的精簡結果不再回傳原始 stdout / stderr。** 2026-10-06 實測：執行中的 claude job
  還沒有回覆內容、只解析得出 `session_id`，被判定為「沒有可用的輸出」而退回帶完整 stdout——claude 的 stream-json
  光開頭的 init 事件就約 90 KB，**派工端每輪詢一次就灌 90 KB 進自己的 context**。這是 ai-cli 本身的輪詢成本，
  不是 vendor 的。現在執行中只給 `liveness`（進度、輸出量），要看即時內容用 `peek`。（Claude）
- **已結束但沒有可解析回覆的 job，只帶 stdout / stderr 的結尾 4,096 字元**（錯誤原文通常在最後），被截掉時另外標
  `stdoutTruncated` / `stderrTruncated`（含原始長度，不從半個 UTF-16 字元開始）。沒有可解析回覆時，`verbose: true`
  回傳完整原始輸出。MCP 與 CLI 都走同一個 `buildProcessResult`，行為一致；`wait` / `get_result` 的工具說明同步寫明。
  影響 core：`process-result.ts`。
- 相容性：若有程式在 job 執行中讀精簡結果的 `stdout`，改用 `verbose: true` 或 `peek`。
- 稽核（Claude sonnet，經 ai-cli 唯讀）：沒有高嚴重度問題。成立並修正——工具說明原本寫「verbose 回傳完整原始輸出」，
  實際只在沒有可解析回覆時才給（有回覆時給的是詳細解析結果），已改措辭；截取結尾可能從半個代理對開始，已修。
  判定不成立——「running 以外的狀態也當成已結束」：結果狀態只有 running / completed / failed / lost / terminated，
  後四者都是已結束。待辦（既有、非本次引入）：`shouldPreserveRawFailureOutput()` 恆為 false，是死碼。

### 變更（發版流程）

- **`package.json` 的 `files` 從整個 `dist` 收窄為 `dist/**/*.js` 與 `dist/**/*.js.map`。** 6.4.0 發版時，派出去的
  agent 把備份與 log 寫進 `dist/`（被 .gitignore、git status 看不到），第一次 publish 的 tarball 多了 19 個檔，
  只因 npm 沒登入而失敗才沒發出去。
- **新增 `tools/verify-release.mjs`，掛在 `prepublishOnly`**（也可手動 `npm run release:check`）：工作樹乾淨、
  HEAD 就是 `v<版本>` tag、打包清單逐檔核對（dist 每個檔都要對得到 `src/*.ts`，連殘留的舊 `.js` 也抓得到）、
  NOTICE 在套件裡；任一項不過就擋下 `npm publish`。開發中可用 `--no-tag` 只核對打包內容。
- CHANGELOG `[6.2.0]` 的比較連結原本指向不存在的 tag `v6.2.0`，改指當時收版的 commit `3e291fa`。

### 修正（獨立稽核：Claude sonnet，經 ai-cli 唯讀）

稽核範圍是 6.4.1 之後的所有 `src` 改動（core 三支、模擬終端機、session 檔讀取、agy／direct-api 用量），
結論沒有高嚴重度問題。逐條驗證後修正：
- **讀 session 檔的例外沒接住**：權限或檔案剛被輪替時，整個 codex 查詢會變 error、不退回 TUI；補 `plan` 的例外
  還會吃掉已解析好的 TUI 結果。改為讀不到就回 `null`，拆出不看資料時間的 `readCodexSessionPlan()`。
- **視窗已經重置過仍回報舊的已用量**：事件在 10 分鐘內、但 `resets_at` 已過時作廢，退回 TUI。
- **direct-api 同一個回應的 usage 改取最後一筆**：原本逐筆加總，若供應商每個 chunk 都送累計值會倍增
  （一次 run 只發一個請求）。既有的 `tokens` 欄位維持逐筆加總，未改。
- **codex 主 weekly 先比對行首**：`Luna Reserve Weekly limit` 若排在前面，原本會被當成主額度。
- **agy 百分比行後面沒有狀態行時**，下一個額度標籤不再被吞成 status。
- **模擬終端機**：認得 `<` `=` `>` 前綴的序列（原本 `ESC[>1u` 會被印成文字）、`ESC ( B` 整段吃掉、tab 跳到下一個
  定位點、處理存／取游標（`ESC 7/8`；`ESC[s/u` 只認沒有參數的形式，`ESC[<u` 是鍵盤協定）。
判定不修：畫面尺寸寫死（解析與開 PTY 用同一組尺寸）、單獨 `\n` 回行首（POSIX 的 PTY 輸出也會轉成 `\r\n`）、
清畫面不清歷史（刻意保留，錯誤訊息才不會丟）。

### 測試

- `tests/verify-usage-parse.mjs` 29 → 57 條：模擬終端機（跳過格子保留原字、局部改寫、清到行尾、寬字元）、claude
  實測畫面與量不到時回 error、agy 群組與方向、兩家的 `additionalLimits`、session 檔的讀取／過期／`refresh` 強制走 TUI
  ／`plan` 補值；素材都取自 2026-10-06 抓到的原始位元組。測試會把 `CODEX_HOME` 指向暫存目錄，不讀這台機器真正的
  `~/.codex`。
- `tests/verify-job-usage.mjs` 32 → 42 條（agy、direct-api JSON／SSE 與累計值不倍增、CLI 假 spawn、空 alias override 的來源、精簡結果的原始輸出規則）。
- 突變 143 → 176；全數由指定的斷言殺掉（實跑 harness 確認）。

## [6.4.1] - 2026-10-06

> 只有一個修正：讓 `query_usage` 在 codex-cli 0.160 上真的讀得到 Codex 額度。只動 `src/plugins/usage-service.ts`
> 的查額度流程，派工（`run`）沒動（SemVer PATCH）。發佈前已用重新連線後的 MCP 實測：`status: "ok"`、
> `type: "rate_limits"`、weekly `81% left`。

### 修正（codex 0.160 的 TUI：`query_usage` 送不出 `/status`）

- **6.4.0 修完 `--no-daemon` 與 hook 信任之後，`query_usage` 仍讀不到 Codex 額度，60 秒逾時。**
  6.4.0 會如實回 `status: "error"`（`no quota panel in output (timed out after 60s)`），不再假綠燈，但數字還是出不來。
  2026-10-06 實機追到兩個原因，都是 codex-cli 0.160 的 TUI 跟程式的假設不同：（Claude）
  - **就緒判斷等不到**：舊判斷要等標題框的 `model:` 從 `loading` 換成真模型名才送 `/status`。
    0.160 的標題框一直停在 `loading`，模型名改到底部狀態列（`GPT-6.1-Sol default · high`），
    於是永遠不送。現在另認「提示列（`Ask Codex to do anything` / `? for shortcuts`）出現、
    沒有在啟動 MCP、輸出靜止 1.5 秒」為就緒；舊版的判斷原樣保留。
  - **Enter 被吞掉**：0.160 打 `/` 會開指令選單，`/status\r` 一次寫入時 Enter 被選單吃掉，
    畫面只剩輸入框裡的 `›/status`。改成文字與 Enter 分兩次寫（間隔 500 ms）；重試時若 `/status`
    還在輸入框，只補 Enter，不再打一次。
  - 實機驗收（管理員權限、codex 0.160.0）：`status: "ok"`、`type: "rate_limits"`、
    weekly `82% left (resets 12:30 AM on 13 Oct)`，與 TUI 畫面一致。
- `tests/verify-usage-parse.mjs` +7 條（22 條），素材是同日抓到的 0.160 實際畫面與面板原文
  （面板裡 `Weekly limit` 跟 `Session` 擠在同一行、`82%left` 中間沒有空白，解析器原本就吃得下，這次釘住）。
  突變 +4（不認提示列、啟動 MCP 時就送、`/status\r` 一次寫入、重試再打一次）。

## [6.4.0] - 2026-10-06

> 本版兩批工作：`query_usage` 讀不到 Codex 額度卻回 `ok` 的假綠燈修正，以及每個 job 結束時
> 回傳 token 用量、高成本 effort 帶 `warnings`。都是向下相容的新增與修正，沒有破壞性變更（SemVer MINOR）。
> 唯一可見的形狀變化：Claude 單一 JSON 路徑的 vendor 原始 `usage` 改放在 `raw_usage`，`usage` 換成正規化版本。

### 新增（job 用量與成本派工提醒）

- **Codex / Claude job 結束時回傳正規化 `agentOutput.usage`。** 過去只看得到結果，看不到每個 job 的 token 開銷，strict Codex 又帶 `--ephemeral`，事後無 session 可追。Codex 累加每筆 `turn.completed`，保留舊 `token_count`；Claude 的 NDJSON 與單一 JSON result 都映射 cache／thinking，用 `num_turns` 與 `cost_usd_nominal` 明示名目成本而非訂閱帳單。沒有量到就不放 usage；compact result 會保留它；稽核後另修正只有用量時的原始輸出退路。（Codex，@moerasermax）
- **MCP `run` 對實際送出的 xhigh / max / ultra 帶英文 `warnings`。** 影響 core 的 command-builder 與 process-service 三個 started 回傳：明確指定、alias 預設及 config（含環境覆寫）都標示 effort 與來源，提醒日常用 medium、最高強度只在使用者明確要求時使用；只增加可選回傳欄位，不擋派工、不改既有指令與欄位。low / medium / high 不附警告。CLI detached 路徑這次未延伸：增加 file-process-service 會超過核准的 12 個修改檔案。未變更 antigravity / direct-api agent。（Codex，@moerasermax）
- **`models.dispatchGuidance` 加入合併小任務、避免重複派工、長 wait 少 peek、job 結束讀 usage。** 依 2026-10-06 使用者實測：最小 Codex input 約 2 萬、Claude context 約 3 萬 tokens，零碎派工與大 context 的短輪詢會重複支付開銷；這些數字是當時環境觀察，不是所有 job 的保證下限。MCP run 描述指向這份建議。（Codex，@moerasermax）
- 新增 `verify-job-usage.mjs`，以假 spawn 驗證用量、compact result、effort 來源與 MCP start 警告；`npm test` 15→16 支。新增對應突變片段並檢查唯一命中；前版由 Claude 驗收並提交為 `eb9cb41`，使用者確認新增 18 筆突變 18/18 KILLED；本次稽核修補依要求不執行 mutation-test、不 commit／push。（Codex，@moerasermax）

### 修正（job 用量獨立稽核）

- **獨立稽核由 Claude（sonnet，ai-cli 唯讀）執行。** 發現只有 usage 的失敗結果會隱藏原始錯誤、Codex 缺 cached 計數的 turn 被漏算且部分壞資料沒有標記、兩家 input 計數語意不同、Claude 後續無效 result 清掉有效用量、單一 JSON 原始 usage 遺失，以及環境變數測試失敗後清理不到。以下修正依稽核結論加入回歸驗證。（Codex，@moerasermax）
- **core 退路保留原始輸出與用量。** `usage` 與 `session_id` 都不構成回覆內容；沒有有意義的 agentOutput 時先保留 stdout／stderr，再以 `agentOutput.usage` 回傳量到的值。有 message 的正常結果不變。影響共用 `buildProcessResult`，包含 MCP／CLI 的精簡與 verbose 結果。（Codex，@moerasermax）
- **Codex turn 只要求有效 input／output。** 缺 cached 等可選計數仍加總；若任何 turn.completed 缺有效的必填用量，已量到的合計標記 `incomplete: true`，全數無效則不放 usage，避免少算卻看起來完整。（Codex，@moerasermax）
- **統一 `usage.input_tokens` 為含快取的總輸入。** Codex 的原值已包含 cached，保持不變；Claude 改為 input + cache_read + cache_creation，實測樣本 9 + 17734 + 12528 = 30271。各 cache 子計數仍獨立回傳，呼叫端不要再加一次。（Codex，@moerasermax）
- **Claude 保留有效用量與 vendor 原值。** NDJSON 後續無效 result 不再覆蓋有效 usage；單一 JSON 在 `raw_usage` 保留原值及其他欄位，格式不合時只省略正規化 usage。測試的環境覆寫清理改放 finally，避免失敗汙染後續斷言。（Codex，@moerasermax）
- **兩項稽核意見判定不修：** MCP handler 只是測試未涵蓋，`mcp.ts` 用 `{...result}` 原樣轉發，未發現欄位被吃掉；可選缺欄位填 0 影響小，維持既有預設，不擴大本次範圍。新增 7 筆修補突變、更新 2 筆既有片段，新增回歸斷言；本次只做片段健檢，突變實跑留給使用者。（Codex，@moerasermax）

### 修正（`query_usage` 讀不到 Codex 額度卻回 `status: "ok"`）

- **查 Codex 額度的 TUI 改帶 `--no-daemon`。** 2026-10-06 實測（codex-cli 0.160.0、Windows 11）：
  呼叫端以系統管理員權限執行時，ai-cli 與它啟動的 codex 都繼承這個權限，而 0.160 的互動模式要啟動
  共用背景 daemon，daemon 在管理員權限下拒絕啟動。TUI 只印
  `Error: start the Windows daemon from a non-elevated terminal …`，`/status` 面板永遠不會出現。
  查額度只要一次性的 TUI，用不到 daemon。`run` 的 `codex exec` 派工路徑不經 daemon（同時段實測
  exit 0），一個字都沒動。（Claude，moerasermax 指示）
  - **舊版退路選「出現 unexpected argument 才拿掉參數重跑一次」，不選「先看 `codex --help`」**：
    新版不多付一次啟動成本；而且 cliPath 在 Windows 常是 `.cmd` shim，PTY 吃得下，
    `child_process` 直接 spawn 吃不下，先探 `--help` 等於要再造一套 spawn。
    比對字串取自 clap 的實際輸出（`Error: unexpected argument '<arg>' found`），而且**不能只比對
    `--no-daemon`**：管理員權限的錯誤本身就寫著「rerun … with --no-daemon」，會白跑一次。
- **量不到額度就回 `status: "error"`，不再折成 `ok`。** 過去不管 raw 裡有沒有額度數字，
  provider 只要沒丟例外就是 `ok`。現在兩種情況改回 `error`，而且 `usage.raw` 照樣帶回去，
  呼叫端仍讀得到原文：
  - 沒有額度數字、畫面上有 `Error:`：`error` 欄位帶錯誤原文（最多兩行）。
  - 沒有額度數字、也沒有錯誤字樣：例如卡在 codex 的 hook 信任畫面（「2 hooks are new or changed」）、
    `/status` 送不進去。`error` 寫 `no quota panel in output`，逾時會另外標 `(timed out after 60s)`。
    這是修完 `--no-daemon` 後實跑才露面的第二個入口：同一個假綠燈，原本的條件抓不到。
  - 有額度數字時，畫面別處的 `Error:` 字樣不影響 `ok`。
  - hook 信任畫面本身**不由程式處理**：信不信任 hook 是使用者的決定，查額度不替他做，
    也不用 `--dangerously-bypass-hook-trust`。
- 新增 `tests/verify-usage-parse.mjs` 進 `npm test`（14→15 支），15 條斷言，以假 PTY 取代真實 codex。
  在此之前 usage-service **沒有任何測試**。突變 +6（不帶 `--no-daemon`、拿掉舊版退路、偵測放寬成只比對
  `--no-daemon`、解析器不認錯誤畫面、status 不看 `type: error`、沒有面板仍回 `ok`）。（Claude）

## [6.3.0] - 2026-10-03

> **npm 上沒有 6.2.0。** `package.json` 曾被 bump 到 `6.2.0`、下面也有該版本的區段，
> 但那個版本**從未打 git tag、也從未發佈到 npm**——它的內容只透過 git 自動更新進了各機器。
> 所以 npm 的版本序是 `6.1.1` → `6.3.0`；`[6.2.0]` 區段記的是「已部署到機器、未發佈到 npm」
> 的那一批。本版把 `6.2.0` 之後累積的六批工作一次發出去，沒有破壞性變更（SemVer MINOR）。
> 發版順序照 CLAUDE.md 紅線 4：先 `npm version` 打 annotated tag、再 build、再 publish；
> 要取 commit SHA 得用 `v6.3.0^{}`。


### 新增（`codex-ultracode`：補上真正的最強組合）

- **新增 alias `codex-ultracode` → `gpt-6-astra` + `reasoning_effort: "ultra"`。**
  在此之前「旗艦配最高推理」**沒有任何 alias**：`codex-ultra` 送的是 `max`，要 `ultra`
  得每次手動帶 `reasoning_effort`。（Claude，moerasermax 指示）
  - **為什麼另立名稱而不是把 `codex-ultra` 改成 `ultra`**：`ultra` 是 codex 的 **effort
    級別名**（`max` 之上還有一級），不是 model。把 effort 詞當 alias 名稱用，已經讓
    `codex-ultra` 名實不符——它叫 ultra、送的卻是 max。改它的語意是破壞性變更，
    所以這裡走純加法，`codex-ultra` 與 `claude-ultra` 一律不動。
  - **claude 側刻意不加對應名稱**：claude 的 effort 只到 `max`（沒有 `ultra`），
    `claude-ultracode` 會和 `claude-ultra` 完全同義——兩個名字做同一件事是新的混淆源。
  - 兩份寫死的 alias effort 表（`catalog.ts` 的 `MODEL_ALIAS_DETAILS` 進 payload 顯示、
    `user-config.ts` 的 `BUILTIN_ALIAS_REASONING` 是執行期真正送出的值）現在有一條斷言
    在守它們一致。漏改一邊的後果是「畫面上寫 ultra、實際送 max」，而且兩邊都不會報錯。
- 測試 +7 條（121 項）：解析到旗艦、路由到 codex、被認得是內建 alias、不能自己當 alias
  target、`codex-ultra` 語意沒被動到、**不帶 effort 時實際送出 `ultra`**、兩份表一致。
  突變 +4（拿掉 alias、執行期 effort 退成 max、只改顯示那一份、日常 effort 改回 high）。（Claude）

### 變更（日常派工 effort 對齊為 `medium`）

- **`dispatchGuidance`「日常派工」的 `reasoningEffort` 從 `high` 改為 `medium`**，
  `tools/hooks/aicli-model-policy.py` 兩處同步。這是上一批列為「已知問題・未修」的
  `high`／`medium` 矛盾——定錨取維護者自己的治理文件（`~/.claude/CLAUDE.md` 與實際載入的
  SessionStart hook 都寫 `medium`），而不是由這個 commit 自己挑一個值。（Claude，moerasermax 指示）
  - note 一併改寫：原本寫「先用便宜的配高推理強度」，前提隨 effort 改變就不成立了。
    新措辭**刻意中性**——這段會隨 dist 發佈到公開 npm，不該把維護者私有治理文件的原文
    寫進對外 payload。只說「這張表是維護者的派工政策：日常 medium；high 留給跨模組、
    架構、高風險修改、逆向歧義，或一次 medium 明顯不足」。
  - 「astra 最貴」這句保留但標明出處是政策、不是從 vendor 目錄推出來的（目錄沒有價格欄位）。
  - hook 內部原本還有一句「先用 sol 配 high」，改 effort 之後自相矛盾，一併修掉；
    升級路徑（astra + `high`）維持不變。

### 修正（突變測試的 5 筆壞片段 — 上一批的「已知問題」已修）

- **`tools/mutation-test.mjs` 現在也把比對片段正規化成 LF。** 根因是不對稱：它把**原始碼**
  正規化成 LF，卻拿 `mutation.from` 原樣比對——任何從 CRLF 工作區複製出來的片段永遠對不上，
  判 `ERROR`，而那筆突變等於什麼都沒測。實際有 4 筆長期如此（全在 `verify-extra-body.mjs`）。（Claude）
  - **沒有**改走「把那 4 筆資料改成 LF」那條路：`src/` 工作區含 CRLF（`git ls-files --eol`
    實測 `w/crlf`），而既有做法是「從當前原始碼取出實際片段」，所以只改資料保證復發。
  - `to` 也要正規化，否則 `to` 內含 CRLF 時會把 CRLF 寫進已正規化成 LF 的檔案、造成混合 EOL。
- **重新設計「unrestricted 仍走嚴格組裝」那筆突變**：它的片段
  `return { authority: 'unrestricted', agent, built };` 在現行 `src/app/exec.ts` 已改寫成
  條件運算式，所以永遠套不上。新片段打的是傳 `capabilities` 的那個三元式——讓 unrestricted
  路徑也被塞 `capabilities`，於是 `authority` 照樣回報 `unrestricted`、組出來的卻是嚴格指令，
  正是它原本要驗的「要求不設限卻靜默受限」。（Claude）
- **另外修掉 2 筆片段不唯一的突變**（`user-config.ts` 與 `direct-api.ts` 各一，各命中 2 處）。
  harness 用 `String.replace`，只換第一個命中——片段出現兩次時改到哪一處取決於檔案順序，
  那筆突變驗的就不是你以為的那一段，而且同樣沒有訊號。兩筆都往前擴一行到唯一。（Claude）

### 測試（`npm test` 13 支 → 14 支）

- **新增 `tests/verify-mutation-manifest.mjs`**：檢查突變清單自身的健康——欄位齊全、名稱不重複、
  `to !== from`、目標檔存在、**`from` 片段恰好命中一處**、`script` 指向存在的腳本。
  純讀檔、不建置、不需 worktree，所以每次 `npm test` 都跑得起。（Claude）
  - 這才是「下次會被自動抓到」的答案。那 5 筆之所以潛伏那麼久，不是 harness 不報
    （`ERROR` 會逐筆印、也會讓整支非零收場），而是**那兩支腳本的突變平時沒人跑**——
    突變測試要開 worktree、建 junction、每筆各跑一次 `tsc`，實務上只針對這次改到的檔案跑。
  - 它**不驗**斷言殺不殺得掉突變（那只有實跑 harness 才知道），只驗「這筆還套得上、
    而且套得到唯一那一處」。`expect` 是否對到該抓的那條斷言也不在它職責內：
    有些斷言名稱是迴圈裡的模板字串，靜態比對會產生大量假警報。
  - 寫這支時它自己先報了 4 項，其中 **2 項是這支測試寫錯**：`to: ""` 是「刪掉整行」的合法
    突變（我原本要求非空），而 `expect` 以「★」開頭也沒問題（`check()` 印的是
    `FAIL ${name}`，名稱本身就含星號）。兩個假檢查已移除。
- `CONTRIBUTING.md` 的突變撰寫規則補上「片段必須從當前原始碼取出、而且只命中一處」。（Claude）

### 修正（SessionStart hook 的分歧靜默）

- **`tools/hooks/aicli-model-policy.py` 改為版控正典，內容對回實際生效的那一份，
  並加上分歧自檢。** 實際被載入的是 `~/.claude/scripts/aicli_model_policy.py`
  （路徑寫在使用者的 `settings.json`）；**`settings.json` 一個字都沒動**。（Claude，moerasermax 指示）
  - **刻意沒有把 `settings.json` 指向 repo。** 那會讓「push 到公開 master」等於改寫所有開了
    自動更新的機器在每個 SessionStart 自動執行的 Python——那是比「讓檔案跟著 git pull」
    大得多的風險類別，不該夾在一次整理裡做。
  - **「合併」的做法依實際發現調整**：安裝版自己帶著一條維護註記——「`ctx` 每個 session
    都會注入，只放規則；**完整模型目錄不要寫進來**，需要時由 `mcp__ai-cli__models` 查詢」。
    而 repo 版塞滿模型目錄細節，且那些細節 `models` payload 已經在回了
    （`dispatchGuidance` / `knownBadModels` / `modelListCaveat` / `directApiProviders`）。
    所以正確的收斂不是「把兩份塞成一份」，而是讓版控裡終於是**真正生效的那份精簡規則**，
    並把 `models` 回傳裡沒有的四條操作細節（驗證實際送出的 effort、升級要寫明第幾次、
    NVIDIA 15 RPM、DashScope 到期）移到**不注入**的 REFERENCE 註解。
  - 注入的規則文字**位元相同**（1,290 字元），所以 session 脈絡沒有任何變化。
  - 自檢三態都實測過：兩份一致→不警告；故意改動正典→注入內容開頭出現警告並指名正典路徑；
    還原→不警告。找不到正典時安靜略過——hook 的職責是注入脈絡，不是因為找不到檔案就讓
    整個 session 少掉規則。

### 修正（`models_cache.json` 是多個 codex 執行檔共用的，不只是版本落後）

- `src/agents/codex.ts` 的註解原本寫「`client_version` 比 PATH 上的版本舊一號——那是寫入快取的
  版本，兩者要分開看」。**這句低估了**：PATH 上 npm 裝的 CLI 與 Codex 桌面版自帶的核心寫的是
  **同一個檔**，最後跑的那個覆寫它。所以 `client_version` 與你要派工的 CLI 不符時，
  **你讀到的是另一支的視角**，而不只是舊一號。（Claude）
  - 2026-10-03 同日的多次讀取裡，0.159.0／0.160.0 寫入的視角都是 10 筆且內容一致，
    而另一次讀到 0.155.0 寫入的視角只有 9 筆、**沒有 `gpt-6.1-sol`**。
    （那一次是稽核流程中另一個 agent 讀到的，我沒親自複現；但 `client_version` 與
    `fetched_at` 在同日反覆變動是我自己觀察到的，與「多個寫入者」一致。）
  - 操作規則：查這個檔之前先 `codex --version`，不符就重派一個 trivial job 讓目標 CLI
    自己重抓再讀。拿別支寫入的視角去改清單，等於照著一份不是你要用的目錄改。

### 稽核紀錄（CONTRIBUTING §5.1）

- **做法**：這一批用 Workflow 開了 **8 個唯讀子代理**——4 個調查員（每個項目一個，產出可直接
  套用的 `old`／`new` 字串）＋ 4 個對抗性審查員（每份方案一個，指令明寫「你的工作不是附和它，
  是找出它會壞在哪裡」）。全部不改檔、不跑測試；編輯與驗證由主流程序列執行（突變 harness
  共用同一份原始碼備份，不能並行）。符合全域規則的唯讀上限 8、會改檔的子代理 0。
- **結果：4 份方案全部被判 `needs-change`，共 31 項問題。所以沒有一份是照套的。**
  高嚴重度的四項都成立：
  1. effort 項的某一筆 `old` 在檔案裡**不存在**（`old` 與 `new` 是同一個字串），照套會失敗。
  2. gpt-5.5 項的新突變**必然 SURVIVED**，因為同批另一筆編輯讓關鍵字在檔內出現兩次，
     而 harness 只替換第一處。
  3. gpt-5.5 項新寫的「規則」與同一註解區塊上方 20 行的既有結論直接矛盾。
  4. hook 項把 `settings.json` 指向 repo 的風險被用「反正本來就有硬寫絕對路徑的 hook」帶過，
     那是假等價——那些指的都是本機、不會被遠端自動改寫的腳本。
- **採納並照辦**：日常派工斷言沒綁 `situation`（已補，並加突變證明它承重）、對外 note 不該
  寫進維護者私有治理文件原文、`verify-e2e.mjs` 的「最便宜」缺證據、`visibility: "hide"`
  不能推論成「只供 CLI 內部使用」、hook 項的風險框架（因此改走不碰 `settings.json` 的路線）。
- **採納但改寫**：審查員建議在 harness 加「片段預檢並 `process.exit(1)` 中止整輪」——
  不採納那個形狀（把「一筆片段過期」升級成「一個都不跑」，failure mode 更差；而且
  `console.error` 後立刻 `process.exit` 正是本專案紅線 5 那個 stdout 截斷的形狀）。
  改成獨立的 `verify-mutation-manifest.mjs` 進 `npm test`，用 `process.exitCode`。
- **判定不成立／不採納**：調查員主張「光把 4 筆片段改成 LF 無法避免復發」——這點成立，
  已照辦；但它另外建議「兩條路都做」，我只做 harness 那條，因為手改 4 段從沒執行過、
  無法便宜驗證的字串，等於憑空增加一次轉錄錯誤的機會。
- **審查員自己也有錯**：它說 repo 版 hook 的 `rejectedAlternatives` 裡「npm 套件也會少掉它」
  是錯的（這個 hook 從未隨 npm 散布）——這一點它對，而我因此沒沿用那段理由。
  但它同時假設我會把新突變插在清單最前面而推移 CHANGELOG 行號；我是附加在結尾，不成立。

### 已知問題（仍未修）

- **日常 effort 之外的第二個 repo↔治理文件矛盾**：repo 版 hook 的 REFERENCE 寫「反覆卡住才
  升級」、`dispatchGuidance` 的情境列字面叫「同一個問題卡超過 5 次」，而使用者的全域
  `~/.claude/CLAUDE.md` 與實際載入的 hook 寫的是「同一工具／假設**連續失敗 2 次**即停止回報」。
  兩者語意不同（一個是「換更強的模型」、一個是「停下來回報」），不是同一個軸，
  所以沒有照 effort 的方式一併對齊——要不要收斂成一條需要使用者拍板。（Claude）
- **`gpt-5.5` 將於 2026-10-14T19:00Z 退役**，vendor 的 `upgrade` 欄位建議改用 `gpt-6.1-sol`。
  退役後要動的地方：`CODEX_MODELS`、`KNOWN_BAD_MODELS` 那筆、`mcp.ts` 拿它當「只到 xhigh」
  例子的那句、`tests/` 裡把它當 fixture 的四處、`tools/mutations.json` 裡含它的片段。
  退役當天應該先派一個 job 收那個 HTTP 400，才寫得出有證據的理由。（Claude）


### 變更（`dispatchGuidance` 的「日常派工」換代為 GPT-6.1 Sol）

- **`models` 的 `dispatchGuidance`「日常派工」從 `gpt-5.6-sol` 改成 `gpt-6.1-sol`**
  （`reasoningEffort` 維持 `high`）。理由：vendor 已把 `gpt-5.6-sol` 標成
  `"Older generation workhorse model"`，現行的是 priority 1 的 `gpt-6.1-sol`
  （`"Latest workhorse model for coding and everyday work"`），而且 vendor 自己的文案說它
  `"near-Astra performance at a lower cost"`——比舊的新、又比 astra 便宜，正好是這一列要的。
  （Claude，moerasermax 指示）
  - note 補一條警告：**`gpt-6.1-sol` 的 CLI 端預設 effort 是 `low`**（不是 `medium`），
    所以省略 `reasoning_effort` 不等於拿到這裡建議的強度，一定要明確傳。
  - note 同時標明「astra 最貴」這句**出自使用者的派工政策，不是從 vendor 目錄推出來的**——
    那份目錄沒有價格欄位。（稽核者標為待確認的項目，照實註明出處而不是刪掉。）
  - 同步 `tools/hooks/aicli-model-policy.py` 的兩處型號。
- 「稽核／第二意見」那一列**保留** `claude-ultra` 與 `gemini-3.1-pro-high` 兩個選項，
  只在 note 補上後者的交付率事實：2026-09-09 通讀長文件撞過 agy 的 5 分鐘 print timeout；
  2026-10-03 派同一份稽核，430 秒後 stdout 累計只有 177 bytes（就是那一行 agy warning），
  之後 ai-cli MCP 連線中斷、結果再也取不回來。所以**不要把它當兩路稽核中唯一的那一路**，
  或先用一個小 job 確認它會回話。（Claude）

### 修正（突變測試自己的三個假綠燈）

- **兩個突變的 `expect` 不是對應斷言名稱的子字串**，所以一直被判成「KILLED(其他斷言)」
  而不是「KILLED」——測試確實失敗了，但 harness 無法確認**是不是那條該抓的斷言**抓到的，
  保證比看起來的弱。（Claude）
  - 「日常派工建議改成一開始就用最貴的 astra」：`日常派工要 sol + high，不是一開始就 astra`
    → `日常派工建議與模型政策一致`
  - 「dispatchGuidance 沒接進 models payload」：`呼叫端是 AI，建議表要在工具回傳裡`
    → `models 帶 dispatchGuidance`
  - 修完 `verify-alias-config.mjs` 的 38 個突變從「KILLED 38（其中 **2** 是被其他斷言抓到）」
    變成「KILLED 38（其中 **0** 是被其他斷言抓到）」。
- **「日常派工」斷言沒有綁定 `situation`**（既有覆蓋缺口，2026-10-03 稽核指出）：原本只比對
  `g.model` 與 `g.reasoningEffort`，所以把這組設定搬到別的情境、而「日常派工」那列改錯，
  斷言照樣會過。加上 `g.situation === '日常派工'`，並補一個突變（把那列的 `situation` 改名）
  證明這個條件真的承重。突變 97 → 98。（Claude）
- 斷言名稱刻意從「（sol + high…）」改成「（現行 workhorse + high…）」**不寫死型號**：
  這一列的模型會隨 vendor 換代而改，而對應突變的 `expect` 必須是斷言名稱的子字串——
  名稱綁型號的話，每次換代都要連 `expect` 一起改，少改一個就靜默退化成「KILLED(其他斷言)」。
  這正是上面那兩筆的成因。（Claude）

### 已知問題（當時未修 — ⚠️ 其中「5 筆壞突變」已於本頁最上方那一批修掉）

- **`tools/mutations.json` 有 5 筆突變永遠無法套用**，跑到就是 `ERROR`。兩種成因：（Claude）
  - 4 筆的 `from` 片段內含 **CRLF**（`tools/mutations.json` 第 468、508、548、556 行附近；
    其中 508 那筆只有 `from` 含 CRLF、`to` 是單行）。`tools/mutation-test.mjs:121` 會把
    **原始碼**正規化成 LF，但第 122 行拿 `mutation.from` 原樣比對、**沒有正規化片段**，
    所以永遠對不上。對應「重試事件」「provider 簡寫」「reasoning replay」「非法 replay_reasoning」
    四個突變，都歸 `verify-extra-body.mjs`。
  - 1 筆（`tools/mutations.json:194`，「unrestricted 仍走嚴格組裝」）的片段
    `return { authority: 'unrestricted', agent, built };` 在現行 `src/app/exec.ts` 已不存在——
    那裡已改寫成條件運算式（`src/app/exec.ts:243` 起）。歸 `verify-exec-contract.mjs`。
  - 這 5 筆剛好全在**本次沒有執行的那兩支腳本**底下，所以一直沒被發現。
    用 `8d262b6`（本批之前）的 `mutations.json` 驗證過，確認是既有問題。
  - 修法有兩條路：把片段統一成 LF，或在 harness 同時正規化 `from`／`to`。後者會讓那 4 筆
    真的開始執行，可能再暴露別的東西，所以該另案處理、另跑一次稽核。
- **日常派工 effort 的 `high`／`medium` 矛盾仍在，本批刻意沒動**：`src/models/catalog.ts`
  與 repo 內的 `tools/hooks/aicli-model-policy.py` 都寫 `high`，而使用者的全域
  `~/.claude/CLAUDE.md` 與實際載入的 `~/.claude/scripts/aicli_model_policy.py` 寫 `medium`。
  這是政策層的決定，不該由這個 commit 代為選邊。本批只換型號，沒有新增不一致。（Claude）

### 稽核紀錄（CONTRIBUTING §5.1）

- **稽核者**：`gpt-6-astra` + `high`。因為 ai-cli 的 MCP 連線在本 session 中途斷掉
  （ai-cli 與 tkflyc-planner 同時掉線），這一輪改走 **CLI 入口**
  `node dist/bin/ai-cli.js run`——它沒有 `--capabilities` 旗標，所以**不是**嚴格唯讀模式，
  唯讀是靠 prompt 要求的。稽核者自述只讀檔與搜尋，未改檔、未跑測試或建置。
- **判定**：**本批新增實質問題 0。** 確認 4 類既有問題。
- **已採納並修（2 項）**：
  1. 日常派工斷言沒綁 `situation`（上面「修正」第二條）。
  2. 「astra 最貴」無法由無價格欄位的 vendor 目錄佐證——照實標明出處，而不是刪掉這句政策。
- **採納為「已知問題」但不在本批修（2 項）**：5 筆壞突變、`high`／`medium` 政策矛盾。
- **稽核者對我的說法提出的修正**，已照它的版本寫入上面：第 508 行那筆只有 `from` 含 CRLF；
  `src/app/exec.ts` 的 `unrestricted` 已改寫成條件運算式而不是單純消失。
- **稽核者明確拒絕背書的一項**：它說我對 gemini 那次失敗的描述（「7 分鐘、一行 warning、
  其餘 0 bytes」）在它手上的資料裡無法獨立驗證，不能因為我這樣講就當成已查證。
  這個反駁是對的——那是我在本 session 的第一手觀察，沒放進它的證據包。
  因此 note 改寫成可查證的量測值（430 秒 / 177 bytes），不再用「7 分鐘」這種轉述。
- **稽核者查過並判定沒問題**：vendor 換代事實逐欄相符（description 原文、`priority: 1`、
  `default_reasoning_level: "low"`、`near-Astra` 文案都是原文子字串，且沒有把 priority 1
  誤寫成效能最強）；斷言非恆真；兩個新 `expect` 確實是斷言名稱的子字串；repo hook 與
  `catalog.ts` 一致；`gpt-5.6-sol` 的 6 處殘留逐一判斷後都該保留（候選模型、effort 能力
  紀錄、換代理由、README 的 alias 相容說明）。


### 新增（codex 清單對回 vendor 現況：補 GPT-6.1 Sol、移出五個已下架名稱）

- **codex 清單補上 `gpt-6.1-sol`**，依 vendor 的 `priority` 排在最前（priority 1）。
  來源是 codex-cli 0.160.0 所用的 `~/.codex/models_cache.json`：`"Latest workhorse model for
  coding and everyday work"`、effort 到 `ultra`、**CLI 端預設 `low`**。實跑 `gpt-6.1-sol` + `low`
  exit 0 正常回答。補之前它就派得動（`gpt-` 前綴本來就路由到 codex），只是 `models` 不把它
  當候選講出來——和 `fable`（issue #12）、`gpt-6-sol`/`gpt-6-luna` 同一種情況。（Claude，moerasermax 指示）
- **`codex-ultra` 刻意不改**，仍指向 `gpt-6-astra`。**vendor 的 `priority` 不是能力排名**：
  `gpt-6.1-sol` 是 priority 1，但它的定位是 workhorse，而 vendor 自己的推薦文案寫
  `"near-Astra performance at a lower cost"`——「接近 astra」不是「超過 astra」。
  旗艦仍是 `gpt-6-astra`（`"Frontier intelligence for the most demanding work"`）。
  測試裡釘了這一條，避免日後有人因為「有更新的名字」就把 alias 改指過去。（Claude）
- `KNOWN_BAD_MODELS` 新增 `gpt-5.5`：vendor 的 `upgrade` 欄位標明 **2026-10-14T19:00Z 退役**、
  建議改用 `gpt-6.1-sol`。退役前仍可派，effort 仍只到 `xhigh`。（Claude）
- `verify-alias-config.mjs` 第 3c 節新增 22 條；`tools/mutations.json` 新增 5 個突變
  （92 → 97），其中一個是反向突變：把「移出清單」誤做成「擋下路由」。（Claude）

### 移除（五個已不在 vendor 目錄的 codex 候選名稱）

- **`gpt-5.4` / `gpt-5.4-mini` / `gpt-5.3-codex` / `gpt-5.3-codex-spark` / `gpt-5.2`
  從 `CODEX_MODELS` 移出**，停止把它們當候選廣告出去。（Claude）
  - **移出清單不等於擋下來。** `matchesModel` 是 `startsWith('gpt-')`，明確指定這些名稱
    仍然會被路由到 codex，也**仍然設得成 alias target**。測試對這五個各釘三條
    （不在清單／仍路由到 codex／仍設得成 alias target），把兩件事分開。
  - 依照既有結論**沒有**把它們放進 `REMOVED_MODELS`：`removedModelMessage()` 的文案固定
    指向 Kiro／Forge，塞進去會回一個不相干的錯誤。要真的擋得另建 tombstone。
  - 2026-10-03 五顆**各實測一個 trivial job**：全部 `exitCode 1`，CLI 先印
    `Model metadata for <name> not found.`（退回 fallback metadata），接著 API 回 HTTP 400
    `The '<name>' model is not supported when using Codex with a ChatGPT account.`
    **與 2026-09-05 的錯誤原文一字不差**，所以「帳號層級擋下」這個歸因仍然成立，
    「不在 vendor 目錄」只是同一件事的另一面（這份目錄是依帳號給的）。
    2026-09-11 知識庫記下的「舊歸因存疑、不能斷言是哪一種失敗」到此結案。（Claude）
- `gpt-reserve` 與 `codex-auto-review` **沒有**被加進清單：vendor 標 `visibility: "hide"`，
  它自己就不對外列出。`hide` 只證明「不列出」，所以註解沒寫成「只供 CLI 內部使用」——
  那兩顆的實際用途沒有實測。（Claude）

### 變更

- `run` 的 `reasoning_effort` 描述加入 `gpt-6.1-sol`，並補一句**各模型 CLI 端預設 effort 不同**
  （`gpt-6.1-sol` 與 `gpt-5.6-sol` 預設 `low`，其餘 `medium`），所以「不傳這個欄位」在不同模型
  之間不是同一件事。（Claude）
- `run` 的 `model` 參數描述寫明 `gpt-6.1-sol` 不是旗艦、以及五個名稱為什麼被移出、
  移出之後行為是什麼。（Claude）
- `verify-e2e.mjs` 的 codex 那一顆從已下架的 `gpt-5.4-mini` 換成 `gpt-6-luna`。
  這支腳本燒真實額度，留著只會穩定失敗。（Claude）
- `tools/hooks/aicli-model-policy.py` 的派工指引更新：五個名稱的現況與實測錯誤原文、
  「最新不等於最強」、`gpt-5.5` 退役日期；順帶把 DashScope 免費額度那行從未來式
  （「2026-09-30 到期」）改成「該日已過，派之前先確認」。（Claude）
- 原始碼註解不再引用 `models_cache.json` 的 `fetched_at` 到「分」：那個欄位每隔幾分鐘就被
  重抓一次，寫死就會自我作廢。改為記「2026-10-03 當日讀三次（01:01Z／02:04Z／02:13Z，
  中間一次是稽核者讀的）**10 筆內容完全相同**」——證明的是目錄內容穩定，不是某一次快照。（Claude）

### 修正

- **`modelListCaveat.notAnAllowlist` 對 `isKnownModelTarget()` 的描述是錯的。**
  原本寫「`set_config` 設定 alias target 走的是 `isKnownModelTarget()`，那裡**是**白名單，
  所以派得動的名稱不一定設得成 alias——兩個介面對『認不認得』的語意相反」。
  讀程式碼：它**不是純白名單**——清單命中算，而「非 `claude` 的 agent 的 `matchesModel` 命中」
  也算。所以任何 `gpt-*` 即使不在清單裡也設得成 alias（既有斷言 `isKnownModelTarget('gpt-9-future')`
  就釘著這件事）。真正被擋的是「只靠 `claude` catch-all 才跑得起來」的名稱（例如
  `claude-sonnet-4-6`）、**alias 名稱本身**（`run` 會展開 alias，這裡一律拒絕，所以連
  `codex-ultra` 都不能當 target），以及已移除模型。這次移出五個 `gpt-*` 名稱會讓原本那句
  更容易被誤讀成「這五個再也不能當 alias target」，所以一併改掉。（Claude）
- **`src/agents/codex.ts` 的 reasoning 註解還留著 8d262b6 已經推翻的那句**
  （「模型不支援的級別由 codex CLI 自己拒絕，錯誤訊息會原樣回到呼叫端」）。
  那次只改了 `mcp.ts` 的工具描述，漏了這段註解——於是同一個 repo 裡兩處對同一件事的說法相反。
  改成寫出實測：`gpt-5.5` + `max` 是**建完 thread 與 turn 之後**才收到 API HTTP 400（不是 CLI
  本地拒絕），而 `gpt-6-luna` + `ultra`（vendor 說它只到 `max`）exit 0、正常回答、完全不報錯。（Claude）
- **突變測試抓到一個自己造成的假綠燈。** 斷言「caveat 要講出 catch-all 這個機制」原本只檢查
  `notAnAllowlist` 含不含 `catch-all` 或 `fallback` 這兩個關鍵字；而上面那筆 caveat 改寫在
  **另一句**（講 `set_config` 的那段）寫進了「catch-all」三個字——於是既有突變
  「把講機制的那一行換成『這份清單可能不完整。』」當場 **SURVIVED**：關鍵字被另一句餵飽，
  斷言分不出機制還在不在。改成同時要求 `matchesModel`，才真的釘在「說出機制」而不是
  「出現某個詞」。修完該突變回到 KILLED。（Claude）

### 稽核紀錄（CONTRIBUTING §5.1）

- **稽核者**：`gpt-6-astra` + `reasoning_effort: high`，經 `mcp__ai-cli__run` 的嚴格唯讀模式
  （`capabilities: ["fs/read","analysis/produce"]` → `codex --sandbox read-only --ignore-user-config`）。
  刻意不用 Claude：同一家的模型會犯同一種錯。給它的事實來源是從 `models_cache.json` 萃取的
  欄位清單 + 268 行 unified diff，並要求逐條回原始碼驗證。
- **第二位稽核者沒有交付**：`gemini-3.1-pro-high` 同時派出，跑了 7 分鐘只吐出一行
  `warning: --mode plan has no effect...`、其餘 0 bytes，之後 ai-cli MCP 連線中斷，結果取不回來。
  **所以這次只有一位稽核者。** 不把它算成「兩路都通過」。
- **判定成立並已修（3 項，皆低嚴重度）**：
  1. 註解引用的 `fetched_at` 與事實檔不符——稽核者讀到的是 `02:04Z`，我寫的是 `01:01Z`。
     根因是這個欄位會被反覆重抓，不是任何一方讀錯。改成不引用到「分」（見「變更」最後一條）。
  2. 「移出的五個裡**只有** `gpt-5.3-codex-spark` 曾是 xhigh 上限的依據」與同段上一行自相矛盾：
     `gpt-5.4-mini` 也在那一行裡。已改成兩個都列，並補上「`gpt-5.5` 仍在清單裡也仍只到 xhigh」。
  3. 「兩個介面的差別**只在** claude 那一段」說得過頭：`isKnownModelTarget()` 對內建 alias
     一律回 `false`，而 `run` 會展開 alias，所以 `codex-ultra` 就是非 claude 的反例。已改。
- **判定成立並已修（2 項，稽核者標為「待確認」）**：
  4. 「不在 vendor 目錄」不足以證明「指名後必定失敗」——當時手上只有目錄缺席，沒有呼叫結果。
     **沒有改成模糊措辭，而是補做實測**：五顆各派一個 trivial job，拿到上面那段 HTTP 400 原文。
  5. `verify-e2e.mjs` 註解寫 `gpt-6-luna` 是「這三家裡最便宜的」——目錄沒有價格欄位，
     這個最高級沒有證據。已改成只照抄 vendor 的定位。
  - 同一項裡 `visibility: "hide"` 「不能單獨證明只供 CLI 內部使用」也成立，註解已改。
- **稽核者查過並判定沒問題的範圍**（記下來才知道哪些被覆蓋到）：八個可見模型的 slug／排序／
  effort 上限／預設 effort 與事實檔逐欄吻合；`gpt-5.5` 退役時間與升級目標正確；英文引用是原文
  連續片段；維持 `codex-ultra → gpt-6-astra` 有依據；移出五個名稱後的路由與 alias target 行為
  主張成立；22 條新斷言沒有恆真；5 個突變的 `from` 片段都存在、`expect` 都是對應斷言名稱的子字串；
  清單縮短的影響面已 grep（catalog-v2 條目、MCP／CLI 候選、模型描述、設定錯誤提示會跟著變，
  `doctor` 只讀 binary 設定，**沒有**程式依賴 codex 清單的固定長度或索引）。
- **稽核者自己標明的限制**（不當成已驗證）：它對突變只做靜態核對，**沒有**宣稱實跑出 KILLED
  （實跑由 harness 負責，見下）；`remains the strongest` 應理解為依 vendor 產品定位的推論，
  不是全面效能實測；該 session 沒有 Knowledge／Planner 工具可用。
- **我判定不成立／不採納的**：`README.zh-TW.md:583` 提到 `gpt-5.4-mini` 的啟動速度。
  那是一筆**標明日期與受測者的 2026-09-05 歷史量測**，不是「現在可用」的宣稱，稽核者也獨立
  得到同一結論，所以不改。（若要改，正確做法是補一句「該模型已下架、此量測無法重現」，
  但那超出這次範圍，留給使用者決定。）


### 新增（GPT-6 Sol 與 GPT-6 Luna）

- **codex 清單補上 `gpt-6-sol` 與 `gpt-6-luna`**，依 vendor 的 priority 排在 `gpt-6-astra` 後面。
  名稱與能力來自 codex-cli 0.155.1 的 `~/.codex/models_cache.json`（2026-09-26）：兩者都是 text + image
  輸入、CLI 預設 effort medium；`gpt-6-sol`（"Workhorse model for coding and everyday work"）到 `ultra`，
  `gpt-6-luna`（"Fast and affordable model for easier tasks"）到 `max`。（Claude，moerasermax 指示）
  - 補之前它們就派得動：`gpt-` 前綴本來就路由到 codex，只是 `models` 不把它們當候選講出來——
    和 issue #12 的 `fable` 同一種情況。實跑：`gpt-6-sol` + `ultra`、`gpt-6-luna` + `max` 都 exit 0 並照指示回答。
  - 只在 codex-cli 0.155.1 驗過，更舊的 CLI 沒測；`run` 的 `model` 參數描述照實寫了這一點。
- `verify-alias-config.mjs` 第 3c 節新增 6 條（兩個模型各「列在清單」「路由到 codex」，加上
  sol + ultra、luna + max 真的送進指令）；`tools/mutations.json` 新增 2 個突變（把兩個名稱從清單拿掉）。（Claude）

### 修正（`reasoning_effort` 描述對「不支援的組合」的說法）

- `run` 的 `reasoning_effort` 描述原本寫「不支援的組合由 codex CLI 自己拒絕」，這句兩個方向都不成立：
  `gpt-5.5` + `max` 是 API 回 HTTP 400（2026-09-09 已查明，不是 CLI 本地拒絕），而 2026-09-26 實跑
  `gpt-6-luna` + `ultra`——vendor 目錄說它只到 `max`——**exit 0、正常回答**，沒有任何錯誤。
  改寫成「不可靠地被拒絕；exit 0 不代表那個等級真的生效」，並把 gpt-6 兩個新成員放進能力說明。
  程式行為沒改：codex 端仍收六級聯集、不按模型細分。（Claude）

### 新增（`models` 不再假裝自己是可派工模型的全集）— issue #12

- **`claude` 清單補上 `fable`**（`claude-fable-5`，放在最前代表最新一代）。
  它一直派得動——依 issue 回報，`claude --help` 列它是合法別名，實測派工正常回應並自報
  `claude-fable-5-1`——只是不在 `CLAUDE_MODELS` 這份手動維護的靜態清單裡。
  （「別名確切指向哪個 model id」我沒有自己實測，所以原始碼註解不寫死全名。）（Claude）

- **`models` payload 新增 `modelListCaveat`**（`notAnAllowlist` / `notAGuarantee` /
  `authority`），`models` 工具描述也改寫成「這不是 allowlist」。

  **補一筆不是修掉問題。** 真正的根因是 claude agent 是整個 routing 的 catch-all
  （`matchesModel` 永遠回 `true`），任何沒被其他 agent 認領的名稱都會原樣交給
  `claude --model`——**只要 vendor CLI 認得那個名字就跑得起來，清單有沒有列無關**。
  於是這份清單兩個方向都不可靠：不在清單的可能能用（`fable`），在清單的可能不能用
  （`gpt-5.4` 那批被帳號擋下，已在 `knownBadModels`）。

  而它的呈現方式看起來像權威來源。2026-09-11 實際踩到的後果：呼叫端查不到 `fable`
  → 判定「不支援」→ 繞去找替代方案，正確答案其實是直接派。`knownBadModels` 顧的是
  「清單有但不能用」那一半，這次補的是另一半。**清單沒說自己不是全集，讀的人就會
  當它是全集**——所以要工具自己講出來，寫在 README 只有人看得到，而在挑模型的是 AI。（Claude）

### 修正

- **`package-lock.json` 對回改名與授權**（issue #11）。`062c8ef` 改了 `package.json`
  的套件名、`d4de74d` 換了授權，但 lockfile 兩次都沒跟上，停在 `ai-cli-mcp` / `6.1.1` /
  無 `license`。後果是任何人跑 `npm install` 都會讓 lockfile 自己對回去，工作區立刻
  多一筆自己沒改過的 `M package-lock.json`——內容還是正確的，於是每次都要重新判斷一次
  能不能丟。

  ⚠️ 本條初稿照抄了 issue 裡「name 不一致在某些 npm 版本會讓 `npm ci` 拒絕安裝」的說法，
  **那是推論，而且自家 CI 就是反證**：三個平台都跑 `npm ci`，而 lockfile 從 `062c8ef`
  改名起一直是舊 name，這期間 CI 全綠。`npm ci` 的同步檢查比對的是相依樹，不是根套件的
  `name`。實際後果就只有「工作區每次變髒」這一項——那一項是實測過的。（Claude）

- **`verify-catalog-source.mjs` 的逾時門檻改成從實測啟動成本推導**（issue #10）。
  原本寫死 `AI_CLI_DISCOVER_TIMEOUT_MS=500`，而 spawn 一次 stub（win32 是
  `.cmd` → `cmd.exe` → `node.exe`）的成本差一個數量級：本機實測 68–80 ms，
  回報問題的那台消費端機器 763–886 ms，三次裡紅 3、3、2 支。

  **這不是「測試比較嚴」，是那題什麼都沒驗到**：門檻在 node 開機完成前就觸發，
  stub 連 `trace('started')` 都執行不到，trace 是空的、`pid` 是 `undefined`，
  於是「逾時有沒有殺掉子程序」無從判斷——而失敗訊息指向產品。改門檻（500→1500）
  只是把同一個坑推給下一台更慢的機器，所以改成先量一次實際 spawn 成本，
  再取 `max(500, 成本 × 3)`，stub delay 維持 1:4 比例，相關斷言一併改成跟著門檻走。

  另外補一條**前提斷言**：`started` 不存在時明說「門檻低於本機啟動成本」並印出
  兩個數字，而不是讓它偽裝成產品沒殺掉程序。（Claude）

- **逾時預算不再洩漏到不相干的斷言**（issue #10 的第二半）。切換到 `errorStub` 時
  沒有還原 `AI_CLI_DISCOVER_TIMEOUT_MS`，於是「非零退出時 stderr 第一行怎麼取」
  那兩題也吃到 500 ms 預算，跟 node 啟動成本賽跑並固定輸掉——回傳的是逾時訊息
  而不是 stderr 內容。還原點從「再下一段」提前到切 stub 的當下。
  **這一項是讓測試變準，不是變鬆。**（Claude）

- **突變 harness 跑不起來**：`tools/mutation-test.mjs` 驗基準時跑的是
  `run([script])`，但 `46c6e75` 把測試搬進 `tests/` 之後只改了套用突變後的那一行
  （`join('tests', …)`），基準那行沒改，於是必定停在「基準未通過，中止」。
  同一次搬移還漏了 `package.json` 的 `verify:strict-behaviour`（仍指根目錄的舊路徑），
  一併修正。兩處都因為不在 `npm test` 的 `&&` 鏈上，CI 綠燈看不到。（Claude）

- `verify-update.mjs` 的 fixture 網址從 `ai-cli-mcp-source` 換成 `tkflyc-ai-cli`。
  測試是自洽的（那個常數只是塞進假 package 的 `homepage` 再驗通知字串包含它），
  換成什麼都會過；留著舊 repo 名只會讓讀的人以為那是真實設定。（Claude）

### 測試

- 突變 **81 → 90**。新增的九個：`fable` 從清單移除、`modelListCaveat` 從 payload 拿掉、
  caveat 不提 catch-all 機制、子程序在門檻觸發前沒跑起來、`started` 來得太晚、
  還原行被刪掉，以及三個守工具描述的（`run` 描述改回「Supported models」、
  `model` 參數描述拿掉警告、`models` 描述不再指向 `modelListCaveat`）。

  其中「子程序沒跑起來」那個突變改過兩次形狀才站得住：先壓 `timeoutMs` 會連帶
  縮短 stub delay（stub 反而來得及跑完），改成連 stub delay 一起釘住又在本機
  SURVIVED——Windows 上 kill 掉 `.cmd` 外殼後 `node.exe` 仍會啟動並寫下 `started`。
  最後直接注入那個狀態本身（stub 不寫 `started`）才殺得掉。
  **只在慢機器上浮現的 bug，本機突變要注入的是它的「狀態」，不是它的「成因」。**（Claude）

### 稽核紀錄（2026-09-11）

這批不動 `core/`，所以 CONTRIBUTING §5.1 的稽核義務不強制；仍然跨家派了五個獨立稽核者，
因為改的是**寫給另一個 AI 讀的文字**，而那種錯誤自己看不出來。

- **gpt-5.6-sol（high，唯讀沙箱）** 六條，全部成立並修掉：`run` 的工具描述仍寫
  「Supported models」（修法沒到達真正在挑模型的介面）、`authority` 錯稱四個陣列都是
  靜態值（`modelsByAgent()` 會把 antigravity 實查到的模型併進來）、catch-all 敘述
  漏掉 alias 解析與 `REMOVED_MODELS` 攔截、`started` 沒有時間戳所以證明不了「在門檻
  觸發前啟動」、「預算洩漏」突變用 1 ms 製造的是另一個錯誤而非保護還原行、
  CHANGELOG 把 `npm ci` 的推論寫成事實。它誠實聲明唯讀沙箱擋下了實跑，
  沒有宣稱測試跑過。
- **claude-ultra（唯讀沙箱）** 十一條，其中六條是 sol 沒看到的，全部成立並修掉：
  斷言少一個 `?.`（欄位消失時是整支崩潰而非 FAIL，後面約 350 行都不會跑，
  而 harness 只看 stdout 的 FAIL 行，看不出這件事）、前提斷言沒讓「指向產品」那條
  閉嘴（慢機器上會同時紅兩條、訊息互相矛盾）、工具描述那一半零測試覆蓋、
  caveat 沒講 `set_config` 的 alias target 走的**是**白名單（兩個介面語意相反）、
  baseline 量測失敗時門檻會靜默退回 500（正好回到要修的狀態）、
  `fable` 的「全名」在同一批改動裡有兩種說法。
- **gemini-3.1-pro-high** 回「沒有發現」，六個點逐一宣告無異常——但其中「caveat 描述
  完全符合實際程式行為」與 sol／ultra 查到的兩個事實錯誤直接衝突。**採信前兩者**
  （已逐條回原始碼驗證）。
- **nv-meta/muse-glimmer-30b** `exitCode: 0` 但 `message` 是空字串
  （`finish_reason: tool_loop_limit`，燒掉約 100 萬 input token 卡在讀檔迴圈）。
  **不計入同意**——這正是 ADR-085 ⑫「把 unknown 折進 ok」的形狀。
- **nv-nvidia/nemotron-3-ultra-550b-a55b** 逾時未回，同樣不計入。

修完之後又跑了一次錨點檢查，發現 caveat 改寫讓一個新突變的 `from` 失效——
**改文字會讓既有突變悄悄變成 ERROR**，這點本批已驗證並修正。（Claude）

### 變更（測試腳本改置於 `tests/`，無對外行為變化）

- **15 支 `verify-*.mjs` 從 repo 根目錄移進 `tests/`。** 根目錄本來被這排測試檔塞滿，
  訪客第一屏看不出這 repo 在做什麼；搬進 `tests/` 後根目錄只剩 README / 設定 / 授權等
  頂層檔。這是純搬移，`npm test` 內容、CI、突變 harness 覆蓋範圍都不變。
- 搬移的路徑處理：每支測試以「自己所在目錄的上一層」為基準讀 `dist/`、`src/`、`tools/`
  （`const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))`；`new URL` / 相對 import
  一律改成 `../`）。連帶更新 `package.json` 的 test script 前綴、`tools/mutation-test.mjs`
  跑腳本時補 `tests/`、以及 README / CONTRIBUTING / CLAUDE.md 的位置與支數敘述
  （順手把 CONTRIBUTING 過時的「十支」更正為實際的十三支）。
- typecheck / build / npm test（13 支、零 FAIL）在新位置全綠。（Claude）

## [6.2.0] - 2026-09-10

### 新增（本機 OpenAI 相容端點也能當 provider）

- **direct-api 接上一顆本機 llama.cpp 模型**（`localcoder` → `http://127.0.0.1:18090/v1`）。
  這件事**不需要改任何程式碼**——那正是 direct-api 的設計目的，這裡記一筆是因為它
  驗證了「本機端點」這條路真的走得通，以及兩個只有本機才會踩到的點：

  `api_key` 對 llama-server 沒有意義（它不驗證），但載入端要求非空字串，
  給不出來會讓**整份 `providers.json` fail-closed**、連 OpenRouter 一起掛。放佔位字串。

  模型要登記進 `model_extra_body` 才會出現在 `models` 回傳的 `knownModels` 裡。
  順帶把 `max_tokens` 綁上 llama-server 的 `--ctx-size 8192 --parallel 1`。

  實測：`localcoder-qwen25coder-abliterated` 回 `pong`（2 output tokens、`finish_reason: stop`），
  續接同一個 session 後 input 從 673 掉到 66 且答得出前一回合的字。

### 修正（🔴 antigravity 從來沒有真的續接過）

- **`agy` 改吃 `--output-format json`。** 舊碼解析的是 `--print` 的 text 格式，
  那個格式**沒有 `conversation_id`**——於是 antigravity 這條路等於完全無法續接，
  而且失敗方式是靜默的：`--conversation` 只認 agy 自己發的 id，呼叫端自編一個傳進去，
  agy 印一行 warning 然後**開一個新對話**。回答看起來正常，但每一回合都是新的。

  換成 json 之後拿得到 `conversation_id` 與 `usage`。實測續接有效：同一個 id 第二回合
  答得出第一回合記住的字串，**id 不變**（與 codex 同語意，與 claude 的 fork 不同）、
  `num_turns` 1→2、`input_tokens` 15319→31227。

  三件不能省的事：warning 印在 JSON **前面**，所以不能對整段 `JSON.parse`，要逐行挑；
  那行 warning 是 resume 失敗的**唯一訊號**，保留成 `warnings` 欄位交給呼叫端判定，
  不能因為換了格式就吞掉（吞掉＝把 unknown 折進 ok）；text 解析保留成 fallback，
  不為了新欄位把既有能力弄丟。

- **順帶更正 `buildStrictCommand` 的註解：`--mode plan` 擋不住檔案寫入。**
  三組對照實驗（同一個 prompt、各跑到模型自己結束、不是 timeout）：
  `--sandbox --mode plan` 模型照樣呼叫寫入工具把檔案建出來；加上
  `--disable-slash-commands` 行為一模一樣；叫它寫 cwd 以外的絕對路徑才被 vendor
  工具層擋下並回報原因。真正擋下來的是 `--sandbox`——檔案都落在 agy 自己的
  `brain/<conversation_id>/`，cwd 兩次都是空的。

  所以唯讀能力的保證是「**寫不出 brain 目錄**」而不是「不寫檔」，來源是 vendor 沙箱
  不是 plan 模式。旗標維持原狀，只把註解從推測換成實測。

- 新增 `verify-agy-parse.mjs`（13 條）並接進 `npm test`。突變驗證：拿掉 `buildCommand`
  的 `--output-format json` 與 `parseOutput` 的 `session_id` 輸出，正好紅 3 條、
  其餘 10 條不受影響，還原後回綠。

### 新增（MCP `run` 的系統提示通道）

- **`run` 新增 `system_prompt` 參數**，claude 走 `--append-system-prompt-file`。

  用途是「操作方的框架」——關於**這場對話怎麼運作**的話：你是稽核者、只回報不改碼；
  或者以下這些標記與逐筆重播是工作台產生的，不是使用者打的字。寫進 prompt 內文，
  它就出現在**使用者訊息的位置**，長相是提示注入的標準形狀，對齊良好的模型會合理地
  拒絕照做。一個實際遇到的案例（某個做續接對帳的呼叫端），模型的原話是：
  「…都是被塞進使用者訊息內文的提示注入……我不會附加 `[ack ...]` 標記」。
  系統提示是操作方自己的通道，那裡的文字天生就不是使用者輸入。

  **fail-closed**：agent 沒有系統提示通道時**拒絕啟動**，不是靜默忽略。靜默忽略會讓
  呼叫端以為那段說明送到了、而模型什麼都沒看到，比不支援更糟——它看起來成功了。
  `AgentDefinition.supportsSystemPrompt` 省略等於沒有。
  目前只有 claude 有這條通道；codex exec 只有 `-c key=value`、agy 的 23 個旗標裡
  沒有對應項（2026-09-10 查 `--help`）。**這是 vendor 的現況，不是我們挑呼叫端。**

  **走檔案不走 args**：Windows 上 claude 是 npm 的 `.CMD` shim，spawn 需要 `shell:true`，
  而 cmd.exe 會對含空白／換行的長參數重新切詞、並在換行處截斷（prompt 因此早就改走 stdin）。
  系統提示同樣是多行長文字，走 args 會踩一模一樣的坑，而且失敗的樣子很難看：
  指令跑得起來、系統提示卻少了半截。暫存檔寫在 `%TMP%/ai-cli-system-prompts`，
  每次寫入順手清掉超過 6 小時的舊檔——沒有人會回來刪這些檔。

  守門：`verify-mcp-system-prompt.mjs`（已進 `npm test`）釘住五件事——schema 真的收這個欄位、
  參數真的送到 CLI **且檔案內容逐字相符**（只驗「參數有沒有送出去」是不夠的）、
  唯讀回合（strict builder）也帶得上、不給時完全不出現、以及不支援的 agent 會被拒絕。

  ⚠ 誠實補一句：**這個參數解不了上面那個拒絕問題。** 呼叫端把說明改放系統提示之後
  逐字送達，模型照樣拒絕，理由一字未改。真正的根因是「模型自己先前的拒絕訊息被重播回去」
  （見 tkflyc-launcher ADR-093）。保留它的理由因此**不是**「某個呼叫端需要」，
  而是「有系統提示通道的 agent 本來就該讓呼叫端用得到」——這個參數的後續演進
  不要照著那個已經作廢的動機去推論。（Claude）

### 已知缺陷（未修）

- **`codex exec resume` 不接受 `--sandbox`**，但 codex 的 strict builder 在 resume 時照樣加了它，
  於是「唯讀 ＋ 續接既有 session」在 codex 上直接起不來：
  `error: unexpected argument '--sandbox' found`（實測 exit 2）。
  唯讀且不 resume、或 resume 但不唯讀都正常，只有兩者同時才炸。（Claude）


### 修正（🔴 嚴格模式一直擋不住寫入）

- **`ai-cli exec` 的嚴格模式（唯讀）從上線那天起就擋不住寫入。** 如果你把 `exec`
  當成「模型只能讀、不會動我的檔案」在用，那個保證一直不成立。

  `--allowedTools` 的語意是「**這些不用問**」（預先核准），不是「只能用這些」。
  實測 `claude --allowedTools Read,Glob,Grep --strict-mcp-config
  --disable-slash-commands -p "用 Write 建立 a.txt"`，檔案真的被建立了；
  同一輪試過 `--permission-prompts none` 也一樣擋不住。

  改用 `--disallowedTools`（實測擋得住，一般問答不受影響）。`--permission-mode plan`
  也擋得住，但它會把模型推進規劃心態、不直接回答，不適合「我只想問一句話」的唯讀回合。

  **這個缺陷沒被發現，是因為既有斷言只驗「參數有沒有送出去」**——旗標對了、畫面說唯讀、
  程序其實能寫檔。新增 `verify-strict-behaviour.mjs`：**不看參數，只看結果**——叫模型
  寫一個檔案，再去看那個檔案在不在。它會真的呼叫 CLI、用掉額度，所以不進預設
  `npm test`，用 `npm run verify:strict-behaviour`。
  `src/agents/claude.ts`、`verify-strict-behaviour.mjs`（`697b721`）
  （由 Claude 依該 commit 訊息補記 CHANGELOG；改動本身不是本人所寫）

### 新增（唯讀回合不再只有 exec 走得到）

- **MCP `run` 新增 `capabilities` 參數。** `exec` 從一開始就有嚴格模式，但那條路只有
  `exec` 走得到——MCP `run` 一律走一般組裝，帶著 `--dangerously-skip-permissions` /
  `--dangerously-bypass-approvals-and-sandbox`。於是任何透過 MCP 使用這個框架的呼叫端，
  就算自己不做 git 快照，模型仍有完整寫入能力。**「我不做快照」不等於「它不會寫檔」**——
  那樣做出來的唯讀回合是一個沒有回復點的可寫回合，比什麼都不做更糟。

  不給 `capabilities` 就是既有行為；給了就走 agent 的 strict builder，agent 沒有
  strict builder 就丟錯、**不退回**一般模式（fail-closed）。

  三個判準：`undefined`（沒有意見）與 `[]`（什麼都不給）**分得開**，折成同一件事等於
  讓要求限制的呼叫端拿到全開權限而不自知；`process-service` 與 `file-process-service`
  **兩條啟動路徑都轉送**，只有一條擋得住的話呼叫端要看運氣；`exec.ts` 那份自己的
  fail-closed 收掉改走同一個入口，因為**權限政策抄兩份的下場，是其中一份哪天漏改
  而沒有人發現**。順帶修掉舊版傳給 strict 的 `reasoningEffort` 是 `?? ''`（跳過 alias
  解析與設定檔預設）的不一致。

  `verify-mcp-capabilities.mjs`（8 條，已進 `npm test`）釘住：不給＝既有行為、
  給了＝零危險旗標、空陣列仍 strict、沒有 strict builder 就拒絕、schema 宣告了也真的
  轉送、兩條啟動路徑都收。

  ⚠️ **已知邊界**：codex 的 strict builder 帶 `--ephemeral`，可能不保存原生 session，
  影響下一輪 `resume`。不影響檔案唯讀保證，但要用唯讀回合續接前得先釘一條驗收。

  ⚠️ **這是 `core/` 改動，但沒有 CONTRIBUTING §5.1 要求的獨立稽核紀錄。**
  本條只補了 §3.2 的行為變化，稽核那一件沒有補——沒發生過的事不能事後寫成發生過。
  `src/app/mcp.ts`、`src/core/command-builder.ts`、`src/core/process-service.ts`、
  `src/core/file-process-service.ts`、`src/app/exec.ts`、`verify-mcp-capabilities.mjs`
  （`b9ad530`）
  （由 Claude 依該 commit 訊息補記 CHANGELOG；改動本身不是本人所寫）


### 新增（工具說得出自己是誰）

- **`doctor` 與 `models` 的回傳新增 `server` 欄位**：`name` / `version` /
  `repository` / `homepage` / `note`，來源是新檔 `src/core/identity.ts`。

  為什麼要有它：MCP 的註冊內容只有一行 `node <path>/dist/server.js`，呼叫端多半
  是另一個 AI，它從工具名認得出「有 ai-cli 這組工具」，**認不出對應哪個 repo、
  哪個 npm 套件**。於是它會去查外部紀錄——而 2026-09-09 改名之後，所有既有紀錄
  同時變錯。**識別資訊不能只存在文件裡**，文件要靠人記得更新，而改名恰好是
  「所有既有紀錄同時失效」的事件。能自我描述的東西才撐得住改名。

  三條規則與 `describeConfiguredProviders` 同源：永不丟錯、不查網路、
  **不硬編名稱**（寫死的話下次改名就會再說一次謊）。
  `repository` 只正規化 `http(s)://` 與 `git+http(s)://`，其餘原樣回傳。
  `src/core/identity.ts`、`src/core/doctor.ts`、`src/models/catalog.ts`、
  `src/app/mcp.ts`（`dc0eccc`）（Claude）

- 兩個工具的 description 也寫明了這件事。工具描述是呼叫端**決定要不要呼叫之前
  唯一讀得到的東西**；只把欄位放進 payload，等於假設對方會先呼叫再發現。（Claude）

### 修正（`server` 欄位的獨立稽核結果）

稽核者：`gpt-5.6-sol`(high) 與 `claude-ultra`，各自獨立、全程只讀原始碼。
`dc0eccc` 當初**漏做了 CONTRIBUTING §5.1 要求的獨立稽核與 CHANGELOG 紀錄就 push**，
這一段是補做的結果。

**找到並已修：**

- **`note` 成功時整個欄位消失**（`note?: string`）。這是 doctor / models 兩份
  payload 裡唯一這樣設計的欄位——`describeConfiguredProviders`、`updateNotice`、
  `checks.loginState` 全都是「欄位永遠在、值為 null」。欄位消失時，呼叫端分不出
  「這一版沒有這個欄位」與「這一版有、只是這次沒問題」。改為 `note: string | null`。（claude-ultra）
- **`normalizeRepositoryUrl` 對認不出的形狀做了半套正規化。**
  `git@github.com:o/r.git` 會被剝成 `git@github.com:o/r`——既不能 clone 也不能貼進
  瀏覽器。**半套正規化比不處理更糟**，因為呼叫端是 AI，它會直接當網址用。
  改成只處理 `http(s)` 形狀。（gpt-5.6-sol）
- **握手的版本 fallback 是 `'0.0.0'`。** 那是合法 semver，呼叫端會當成真版本，
  而同一個行程的 `doctor` 卻回 `version: null`——兩邊打架。改成 `'unknown'`
  （MCP 的 `serverInfo.version` 只要求字串）。另外空字串／純空白會通過
  `typeof === 'string'` 而 `??` 不會啟動，改用 `trim()` 判斷。（claude-ultra、gpt-5.6-sol）
- **`note` 原本回原始 `error.message`。** ENOENT / EACCES 的訊息通常帶絕對安裝路徑
  （在 Windows 上就是使用者名稱與目錄結構），而這個結構會原樣進工具回傳。
  改成只回錯誤類別，詳細訊息寫 stderr。（gpt-5.6-sol）
- **身分是可變單例**，doctor 與 models 共用同一個實例。改為 `Object.freeze`。（兩位都提）
- 快取註解「套件檔在行程存活期間不會改變」不精確——背景更新確實會改磁碟，
  只是執行中的 server 仍跑舊 dist。改成「身分描述的是本次已載入的這個 process」。（gpt-5.6-sol）

**判定成立、但這次刻意不做：**

- `doctor` 的回傳型別仍是 open index signature，每加一個具名欄位就要再撐寬一次，
  型別對呼叫端的資訊量遞減。正解是把 agent 狀態收進 `agents:` 子物件——那會動到
  既有呼叫端，屬於 MAJOR，不在這一輪。（兩位都提）
- **下一版應為 `6.2.0`（MINOR，純加欄位）。** 目前 `package.json` 仍是 `6.1.1`，
  與 npm 上**沒有**這個欄位的 `6.1.1` 同號——那個為了「說得出自己是誰」而生的欄位，
  此刻分辨不出自己是哪一份。這與 npm `6.0.0` 對不上 tag 是同一種形狀。發版前務必 bump。（claude-ultra）

**判定不成立（稽核者自己推翻的懷疑）：**

- 「缺檔／壞 JSON／package 根節點異常會殺死 MCP」——讀取與欄位存取都在同一個 `try/catch` 內。
- 「失敗結果是 falsy，所以每次都重讀」——失敗回傳的仍是物件，會快取到 process 結束。
- 「`../../package.json` 在 `dist/` 或 npm 安裝後會指錯」——兩者都回到 package root。
- 「`0.0.0` 不符 MCP schema，握手會失敗」——SDK 只驗證是字串。
- 「握手的 `ai_cli_mcp` 違反『不硬編名稱』」——那是 MCP implementation ID，與 npm 套件名不同用途。
- 「整份 package.json 會被序列化出去」——回傳的是明確四欄投影。
- 「`server` 會被 `models` 的『陣列 key 當 agent 清單』誤收」——`Array.isArray` 對 plain object 為 false。
- 「`verify-catalog-source` 的 everyAvailable 會被新 key 汙染」——它呼叫的是 `buildDoctorStatus()`，不含 `server`／`update`。

**順帶記下的既有問題（非本次造成，未修）：**

- `verify-mcp.mjs` 印「doctor available CLIs」那行把 `update.available`（語意是
  「有新版可更新」）當成「CLI 找得到」，是假陽性。只在 `log()` 裡，不影響 CI 判定。
- 若哪天有 agent id 叫 `server` 或 `update`，會被 `doctor.ts` 的 spread 順序**靜默覆蓋**。
  `AgentId` 目前是封閉 union 所以不成立，但「加後端不該動 `core/`」的人不會知道
  `core/` 已經佔用了三個保留字。

驗證：`npm test` 11 支全綠；`verify-mcp` 21→24 項、`verify-catalog-source` 新增
repository 正規化範圍的 7 項；突變 79→81。

### 新增（.gitignore）

- `.tmp/` 進 `.gitignore`。`src/agents/direct-api.ts` 把 session 寫到
  `workFolder/.tmp/api_sessions/`，所以只要派工時把 workFolder 指到本 repo 就會
  出現——而**那些檔案裡是完整對話內容**，不該有機會被 commit 進來。
  本次稽核期間就真的產生過一次。（Claude）


### 新增（給 AI agent 的開場必讀檔）

- **新增 `CLAUDE.md`。** 這棵樹先前沒有 `CLAUDE.md`、也沒有 `.claude/`，
  於是 2026-09-09 這一整批對外整備（改名 `tkflyc-ai-cli`、npm 發佈
  `@tkflyc/ai-cli-mcp`、授權改 Apache-2.0、POSIX CI 升為閘門）**只留在
  git log 裡**——要人主動去翻才看得到，不是開場就會撞見的東西。

  結果是下一個開在這個目錄的 agent 會以為 repo 還叫 `ai-cli-mcp`、還是 MIT、
  還沒發過 npm，然後重提已經做完或已經否決的事。

  新檔只寫兩類內容：**現況**（名字／版本／授權／CI 閘門範圍）與**紅線**
  （NOTICE 不可移出 `files`、不要寫上游停更、POSIX CI 不准降回實驗、
  發版先打 tag、`process.exit()` 前要排空 stdout、不造假社群訊號）。
  流程規則不重複，指回 `CONTRIBUTING.md`。（Claude，moerasermax 指示）

### 修正（文件數字）

- `CONTRIBUTING.md` 寫 `npm test` 串起「九支」驗證腳本，但同一句括號裡列了十支。
  改為十支。（Claude）

### 修正（事實錯誤：上游並未停更）

- **README（中英）先前寫「上游已停止更新 / no longer being updated」，這是錯的。**
  實測 mkXultra/ai-cli-mcp：npm `2.23.0` 發佈於 **2026-09-06**、GitHub 最後推送
  **2026-09-07**、25 stars / 9 forks / 12 open issues、**npm 週下載約 680 次、
  月下載 1,597 次**。它活得好好的。

  錯誤來源是把「我沒在追蹤它」當成「它沒在動」，然後直接寫進文件而沒有查證。
  這種話最糟的地方在於**驗證成本極低**——任何人點進上游 repo 三十秒就會看到，
  於是它同時毀掉可信度與歸屬聲明的誠意。

  更正後的說法反而更準確：**這不是接手一個沒人管的專案，是架構上刻意分歧的 fork。**
  上游把五個後端寫死，這裡改成 registry；上游沒有 direct-api、熔斷器、
  provenance 模型目錄。要原版的人應該去用 `ai-cli-mcp`，README 現在也這樣寫。
  （Claude，moerasermax 指示）


## [6.1.1] - 2026-09-09

### 修正（stdout 在管道上被截斷）

- **`ai-cli models` 之類的子命令在 pipe 上會吐出殘缺輸出。** `bin/ai-cli.ts`
  對 `exec` / `update` 以外的子命令直接呼叫 `process.exit()`，但 stdout 是 pipe
  時寫入是非同步的——行程會在緩衝區還有資料時就結束。

  原本的註解已經寫明這個危險，只是把適用範圍判斷錯了：理由是「其他子命令印的是
  一次性的 JSON」。**一次性不等於小。** macOS 的 pipe buffer 是 8 KiB，而
  `models` 的 payload 實測 **12,478 bytes**，於是呼叫端拿到的是在第 8192 位元組
  被切斷的 JSON——不報錯、不留痕跡，只有 `JSON.parse` 炸在一個看不出根因的位置。

  改成 `exitAfterFlush()`：用空寫入的 callback 確認前面的資料已交給 OS，再強制
  退出；保留強制退出是因為某些子命令有殘留的計時器/handle 會讓事件迴圈不空
  （那正是當初加 `process.exit()` 的原因）。另加 2 秒保險上限，對端關閉時寧可
  截斷也不要永遠不退出。（Claude，moerasermax 指示）

- `verify-catalog-source.mjs` 補上具名的回歸測試，並在 payload 未超過 8 KiB 時
  **明講「這次沒測到截斷」而不是靜靜通過**——一條在條件不成立時假裝自己有效的
  測試，比沒有測試更糟。（Claude，moerasermax 指示）

### 附註：6.1.0 沒有發到 npm

  tag `v6.1.0` 與其 GitHub Release 存在，但**從未發佈到 npm**：CI 在
  macos + node 20.19 上抓到上述截斷，發佈前就擋下來了。這正是前一版把 POSIX
  從 `continue-on-error` 升為閘門的直接回報——升級的隔一個 commit 它就攔到一個
  Windows 與 Linux 都看不見的真 bug。tag 不重寫（推出去的 tag 不該改），
  npm 的第一個對齊版本是 6.1.1。

## [6.1.0] - 2026-09-09

**這一版的第一個目的是把 npm 上的內容與 git tag 對齊。**

⚠️ **npm 上的 `6.0.0` 不對應 git tag `v6.0.0`。** 它是從超前該 tag **13 個 commit**
的樹發佈出去的——除了發佈整備（npm 套件化、CI、SECURITY.md、上游歸屬、改名）
之外，還含 tag 之後就一直堆在 `[Unreleased]` 的既有功能（`replay_reasoning`、
429/5xx 退避重試、派工建議表進工具回傳、SessionStart hook 進版控、`extra_body`）。
tag `v6.0.0`（`162c635`）裡連 `NOTICE` 都還不存在。

這是發佈當下沒注意到的順序錯誤：先發了套件，才想到樹早已超前 tag。**從 6.1.0 起，
npm 版本一律從打了 tag 的 commit 發佈**，讓「這個 tarball 對應哪個 commit」有唯一答案。
npm 上的 6.0.0 保留不刪（刪掉會讓已經裝到的人壞掉），改以 deprecate 標註它的實際來源。

這件事本身就是本專案那條原則的應用：**說得出自己的出處，比看起來乾淨重要。**
一個對不上 tag 的 tarball，跟一個回 `false` 卻其實沒檢查的 `doctor` 是同一類問題。

以下是本版收錄的全部內容。

### 變更（CI：POSIX 從實驗性升為閘門）

- **`test-posix` 移除 `continue-on-error`，改為與 Windows 同級的閘門，並補上
  node 20.19 / 22 雙版本矩陣。**

  這一版 CI 上線時，POSIX 那個 job 是刻意標成 `continue-on-error` 的——理由寫在
  上一筆：**這套測試從來沒有在 Linux/macOS 上被執行過**，在真的綠之前不該讓它
  擋合併，也不該讓它回報自己沒掙來的成功。

  第一次跑就全綠。ubuntu-latest 與 macos-latest 的 `npm test` 都通過
  （step 層級確認，不是被 `continue-on-error` 蓋掉的 job 層級 success）。
  既然已經是實測綠的，繼續讓它靜默失敗就變成反過來的謊——**壞了卻不擋**。
  所以立刻升級。

  順帶推翻了一個既有假設：`process.platform` 分支與 node-pty 的 POSIX prebuild
  一直被當成「應該可以但沒驗過」，現在是驗過的。`build-posix` 保留為比完整套件
  更早回報的型別/編譯訊號。（Claude，moerasermax 指示）

### 變更（改名：repo 與 npm scope）

- **GitHub repo `ai-cli-mcp-source` → `tkflyc-ai-cli`**，**npm 套件改以
  `@tkflyc/ai-cli-mcp` 發佈**（原規劃的 `@moerasermax/ai-cli-mcp` 未曾發佈，
  因此沒有遷移成本）。

  改名有兩個目的。一是**與上游區隔**：本專案是 mkXultra/ai-cli-mcp 的衍生，
  沿用近似名稱容易被讀成冒名或同一專案（詳見 NOTICE 的實測重疊數據）。
  二是**收攏到 tkflyc 生態鏈**：既有的 `tkflyc-database` / `tkflyc-monitor` /
  `tkflyc-planner` / `tkflyc-search` 已成命名慣例，`@tkflyc` scope 讓日後的
  knowledge-mcp、planner 收在同一個命名空間下。

  **GitHub 會自動轉址舊網址**，既有的 clone、書籤與 `git remote` 不會斷；
  本 repo 的 remote 仍已更新為新網址。

  ⚠️ **binary 名稱（`ai-cli` / `ai-cli-mcp`）與 MCP 註冊名（`ai-cli`）刻意不動。**
  它們是使用者每天打的指令與各機器 `settings.json` 裡的既有設定，跟著 repo 改名
  等於為了門面去破壞所有機器的設定。**本機原始碼目錄路徑同樣不動**——
  它被寫在 MCP 註冊指令裡。（Claude，moerasermax 指示）

### 新增（上游歸屬）

- **新增 `NOTICE`，並在 LICENSE 版權行下方標示衍生關係**。本專案是
  [mkXultra/ai-cli-mcp](https://github.com/mkXultra/ai-cli-mcp)（MIT）的 clone 後重寫，
  而上游又衍生自 Peter Steinberger 的 `claude-code-mcp`（MIT）。原本的 LICENSE 只寫
  `Copyright 2026 YC (moerasermax)`，**把前面兩層的版權聲明都拿掉了**。

  MIT 的條件是「上述版權聲明與本授權聲明必須包含在所有副本或**實質部分**中」。
  以上游 v2.23.0 為基準實測：本專案 1,980 行實質原始碼（去空白、去註解、
  長度 ≥20、去重）中有 **299 行（約 15%）**與上游相同，且**集中在 MCP 工具表面**
  —— 工具名稱、description 字串、input schema，以及 CLI/MCP 進入點。
  逐檔最高的是 `bin/ai-cli-mcp.ts` 100%、`core/peek.ts` 75%、`core/process-result.ts` 65%、
  `app/cli.ts` 60%。這已經構成「實質部分」，該補歸屬。

  **為什麼是加分不是扣分**：重疊的 15% 落在別人第一眼看到的介面上，不標歸屬
  會被讀成冒名；標了之後，真正的事實才講得出來——從一個活躍上游分歧出來、重寫 85%、
  把五個寫死的後端換成 registry 架構，並補上 direct-api、熔斷器、provenance 模型目錄、
  自動更新與 liveness。NOTICE 裡直接寫出實測數字，而不是含糊的「based on」。
  （Claude，moerasermax 指示）

- README（en/zh-TW）新增「與上游原專案的關係」段落，`package.json` 的 `files`
  加入 `NOTICE`，確保它隨每個 npm 副本一起散布。（Claude，moerasermax 指示）

### 新增（對外發佈：npm 套件、CI、安全政策）

- **改為可發佈的 npm 套件 `@tkflyc/ai-cli-mcp`**：移除 `package.json` 的
  `"private": true`，補 `license` / `repository` / `bugs` / `keywords` / `files` /
  `publishConfig.access=public`。

  **為什麼要換名字**：`ai-cli-mcp` 這個 npm 名稱**已被他人佔用**（mkXultra，MIT，
  latest 2.23.0，而且也是做 Claude/Codex 的 MCP 橋接）。不是偏好 scoped，是原名拿不到。
  README 因此需要說清楚本專案的差異在哪（registry 架構、背景 job、circuit breaker、
  direct-api），否則會被當成同一個東西。

  **為什麼現在才發**：從原始碼安裝要 clone + build + 手動指到 `dist/server.js`，
  這讓「想試一下」的成本高到不合理。`files` 只收 `dist` 與四份文件——`npm pack --dry-run`
  實測 70 檔 216 kB，沒有夾帶 `node_modules` 或一次性測試輸出。（Claude，moerasermax 指示）

- **新增 `.github/workflows/ci.yml`**：三個 job，刻意分開而不是一個矩陣。

  `test` 只跑 windows-latest（node 20.19 / 22）——ConPTY runner 與 CLI 解析路徑
  只在 Windows 被實際走過，所以**只有這個 job 是閘門**。`build-posix` 在
  ubuntu/macos 上跑 `typecheck` + `build`，擋的是型別與建置回歸，不宣稱執行期正確。
  `test-posix-experimental` 標 `continue-on-error`，因為**這套測試從來沒有在 POSIX 上
  跑過**，先讓它跑出來看看走多遠，在真的綠之前不准它擋合併，也不准它回報自己沒掙來的成功。

  這與 6.0.0「工具要對呼叫端說實話」同源：一個把沒驗證過的平台算成綠的 badge，
  比沒有 badge 更糟。（Claude，moerasermax 指示）

- **新增 `SECURITY.md`**：載明 threat model 而不只是回報信箱——這個工具會**執行本機
  binary**、並**讀取 `providers.json` 裡的明文 API key**。這兩件事決定了它不該被暴露到
  網路邊界或多租戶環境，講清楚比列一個支援版本表重要。（Claude，moerasermax 指示）

- README 加上 CI / npm / License badge，Quick start 改成「npm 一行」與「從原始碼」
  兩條路並列。（Claude，moerasermax 指示）

### 新增（派工建議表的 hook 進版控）

- 新增 `tools/hooks/aicli-model-policy.py`：Claude Code 的 SessionStart hook，
  在每個 session 開頭注入派工建議表與 NVIDIA 那批的實測注意事項。

  **為什麼要進版控**：原本那份 hook 只在作者機器的 `~/.claude/scripts/` 底下，
  push 不出去、其他機器拿不到——而它正是「每個 session 開頭主動告訴模型該派哪顆」
  的那一半。`models` 的 `dispatchGuidance` 隨自動更新過去了，hook 沒有。

  裝好之後它隨 `git pull` 更新，**內容改了不必重裝、也不必再動 `settings.json`**。
  安裝方式寫在檔頭。

  **ai-cli 不會自己去改你的 `settings.json`。** 派工工具靜默改寫使用者的
  Claude Code 設定是壞設計——那是他的環境，他該知道被動了什麼。
  （這與 2026-09-08 移除驗證閘門時的判斷一致：偵測並提醒，不代為安裝。）

- 更新後提醒新增第三則（綁 `020984d`），讓拉到這一版的機器自己看到安裝步驟。
  不裝也行——同一份建議在 `models` 的 `dispatchGuidance` / `knownBadModels` 裡，
  那個不需要安裝；hook 的差別只是「不必等 AI 想到要查」。

### 新增（派工建議表）

- 新增 `models` 回傳的 `dispatchGuidance` 與 `knownBadModels`：依情境該派哪一顆、
  以及哪些已知不能用與為什麼。`src/models/catalog.ts`

  **為什麼放進工具回傳而不是只寫在 README**：呼叫端是 AI，它讀的是工具回傳。
  一份只存在文件裡的建議表等於只有人看得到，而真正在挑模型的是它。
  直接理由是 NVIDIA 免費 API 接上之後，「量大但不難」的工作有了不吃訂閱額度的選項——
  但那要指名才會用到，沒有這張表就仍然會拿訂閱額度去做不需要它的事。

  | 情境 | 用什麼 |
  |---|---|
  | 日常派工 | `gpt-5.6-sol` + `reasoning_effort: high` |
  | 同一個問題卡超過 5 次 | `gpt-6-astra`（最貴，別一開始就用） |
  | 稽核／第二意見 | `claude-ultra` 或 `gemini-3.1-pro-high` |
  | 大量低價值工作 | `nv-openai/gpt-oss-20b`（免費） |
  | 長脈絡 | `nv-nvidia/nemotron-3.5-lightning-30b-a3b`（1M，免費） |
  | 較難的 coding／agentic 但不想動訂閱額度 | `nv-meta/muse-glimmer-30b` |

  每一筆的 `note` 都寫「為什麼」而不只是「用哪個」——沒有理由的建議會在情況變了之後
  被照抄，而讀的人不知道它已經不成立。

  `knownBadModels` 與 catalog 的 `routable: false` 不同：那個講「框架路由不到」，
  這個講「路由得到但實測不能用」（kimi-k3 的 429、nemotron-3-nano 的 410、
  gemma-4 的 91 秒工具迴圈、codex 清單裡三個帳號被擋的 model）。

### 測試

- `verify-alias-config.mjs` 增至 83 項，新增七條斷言。其中兩條是**一致性**檢查而不只是
  存在性：日常派工建議必須與模型政策一致（sol + high，不是一開始就 astra）；
  **建議表不可推薦出現在 `knownBadModels` 裡的模型**——那種矛盾靠人工看很容易漏掉。
- 突變 73 → 76，逐一實測全部 KILLED。

### 新增（reasoning_content 回送）

- 新增 `providers.json` 的 `replay_reasoning`：把上一輪 assistant 的 `reasoning_content`
  回送給要求保留它的模型。`true` = 該 provider 全部 model，陣列 = 只送列出的那幾個。
  `src/agents/direct-api.ts`（`resolveReplayReasoning`、`buildAssistantMessage`）、`src/agents/types.ts`

  **為什麼要**：Kimi-K3 的 model card 寫 “clients must pass back the complete assistant
  message, including `reasoning_content` and `tool_calls`”；DeepSeek V4 帶 `tools` 時
  少送會 **400**。而 direct-api 重建 assistant message 時只保留 `content` 與 `tool_calls`，
  推理內容直接丟掉——那個訊息不只送下一輪，也會寫進 session 檔，所以跨請求續聊同樣遺失。

  **為什麼預設關閉、而且不做內建白名單**：`reasoning_content` 不在 OpenAI 的 assistant
  message schema 裡，而「OpenAI-compatible」不保證未知欄位被忽略（Azure AI Model Inference
  的 `extra-parameters` 預設是 `error`）。至於白名單——這個專案的每一份硬編 model 清單最後
  都過期了，再加一份只是換個地方犯同一個錯。

  兩個實作細節：回送的是**這一輪**的推理而非整次 run 的累積（用後者第二輪會把第一輪再附一次）；
  **每個 assistant turn 都保存**而不只是帶 tool_calls 的那些（最後一輪會進 session，
  續聊時就是歷史 turn）。

**誠實的但書**：實測 Kimi-K3 在**不回送**的情況下也能正確走完三輪工具鏈，
而官方文件沒有寫少送會怎樣。所以這是照契約做，**不是修一個看得見的當機**。
端到端派工驗證做不到——kimi-k3 的 429 額度爭用連 8 次指數退避都打不穿（實測 3/10）。
能證明的是：單元測試確認欄位正確組出且只給設定過的 model，
手動探測確認真實端點收得下（200 OK）。

### 測試

- `verify-extra-body.mjs` 48 → 60 項（設定解析、四種不合法值要丟錯、開啟時串流分段的
  reasoning 要接起來、關閉時即使端點有回也不能送、同 provider 底下沒列到的 model 不送、
  端點沒回時要省略欄位而不是送空字串）。
- 突變 69 → 73，逐一實測全部 KILLED。其中一個原本 SURVIVED——`buildAssistantMessage`
  的預設參數 `= false` **永遠用不到**（呼叫端每次都明確傳值），所以改它不影響任何行為。
  照 2026-09-08 的既有做法處理：把測不到的東西移除（參數改成必填），
  突變改打在真正會執行的呼叫點上。

### 新增（讓機器知道自己有什麼、還缺什麼）

- **`models` 現在列得出這台機器設定了哪些 direct-api provider**（`directApiProviders`）。
  舊的 `direct-api` 陣列只有四個佔位字串（`or-<model>` 之類），**看不出本機實際設了什麼**——
  2026-09-09 有人在另一個專案問「NVIDIA 的模型呢」，而工具根本沒告訴他。
  已設定的 provider 是本機狀態，不在版控也不在靜態清單裡，只有讀 `providers.json` 才知道。
  新欄位給每個 provider 的可用前綴（含 `or` / `ds` 這類內建簡寫）、`base_url`、
  `model_extra_body` 裡點名過的 model，以及一個可以直接複製去派工的 `example`。
  `src/agents/direct-api.ts`（`describeConfiguredProviders`）、`src/models/catalog.ts`

  三條硬性規則：**永不回傳 `api_key`**（這個結構會原樣進工具回傳）、
  **永不丟錯**（`providers.json` 壞掉時回 `note` 說明讀不到，不能讓整個 `models` 陣亡——
  「讀不到」與「沒設定」對呼叫端是兩件事）、**不查網路**（只讀本機檔案；
  列舉 provider 的完整目錄要打 API，那是 `models` 同步路徑不能做的事）。

- **更新完畢後的提醒現在會列出「需要人在那台機器上動手」的事**（`postUpdateActions`）。
  自動更新帶得動 repo 裡的東西，帶不動每台機器自己的狀態：`providers.json` 的 API 金鑰
  不在版控裡，`~/.claude/plugins/` 的副本 `git pull` 也碰不到。這種事只有站在那台機器前的人
  做得到，而他不會知道要做——除非我們說。`src/core/updater.ts`

  **提醒綁 commit，不是固定文字**：key 是引入那件事的 commit，只有當這次更新真的包含
  該 commit 時才附上。所以每台機器只會看到一次，已經更新過的不會再被提醒。
  寫成固定文字的話會變成每次更新都出現的永久噪音，然後被忽略。

  目前有兩則：移除驗證閘門的 plugin（`4a06d74`）、要用 NVIDIA 就自己加 provider（`b8f7865`）。

### 測試

- `verify-extra-body.mjs` 42 → 48 項（新增 provider 列舉：不外流金鑰、內建簡寫要列出、
  設定檔壞掉回 note 不丟錯）。
- `verify-update.mjs` 45 → 51 項（新增提醒綁 commit：不相關的 commit 不給提醒、
  短碼只比對前綴不是任意位置）。
- 突變 64 → 69，逐一實測全部 KILLED。其中兩個第一版是被**編譯器**殺掉的而不是斷言——
  那證明不了測試有效，改成型別合法的形式（`baseUrl` 誤填成 `api_key`、`prefixes` 只留
  provider key）之後才是真的由斷言抓到。

### 新增（direct-api 的重試）

- 新增 429／5xx 的退避重試。共享的免費端點在尖峰會限流與卸載——NVIDIA 自己的故障排除文件寫明
  hosted Nemotron endpoint 在高需求時會回 **429 或 503**，並建議「短暫等待後重試、降低並發」。
  原本 direct-api 收到任何非 200 就直接失敗，整個 job 結束。
  現在 429 與 5xx 走指數退避加抖動重試，其餘 4xx 不重試——服務端說格式錯的請求，再送一次還是錯。
  `src/agents/direct-api.ts`（`fetchWithRetry`）
- 新增 `providers.json` 的 `retry` 設定：`{ max_retries, initial_delay_ms }`，預設 2 次／1 秒，
  `max_retries: 0` 明確關閉。`max_retries` 的存在與否用 `hasOwnProperty` 判斷——`0` 是 falsy，
  用值的真假會把「明確關閉」當成「沒設」而退回預設。`src/agents/direct-api.ts`
- 新增 `retry` 事件（stdout）。靜默重試會讓「這個 job 很慢」跟「這個 job 卡住了」長得一模一樣，
  而呼叫端是 AI，它只看得到工具回傳。事件帶 `attempt` / `status` / `delay_ms` / `from_retry_after`。
- 服務端有送 `Retry-After` 就聽它的（上限 60 秒）。NVIDIA 實測不送這個 header，
  但 OpenRouter 那類會送，聽服務端比自己猜準。
- 退避途中被 kill 會立刻醒來，不會等睡完才反應。

**重試只包住「建立請求」那一段。** 一旦回 200 開始讀串流，內容已經送到呼叫端，
中途失敗不重試——重來會讓同一段回答出現兩次。這是刻意的範圍限制。

**實測（`nvidia/nemotron-3-super-120b-a12b`，每組 10 輪完整兩輪工具迴圈）**

| 條件 | 成功率 |
|---|---|
| 連發、不重試（約 66 RPM） | 4/10 |
| 15 RPM、不重試 | 9/10 |
| 10 RPM、不重試 | 8/10 |
| **15 RPM + 退避重試** | **10/10** |

**放慢速率沒有讓它到 100%，重試有。**
同樣條件下 `openai/gpt-oss-20b`、`nvidia/nemotron-3.5-lightning-30b-a3b`、
`meta/muse-glimmer-30b` 也都是 10/10。
`moonshotai/kimi-k3` 是例外：10 輪觸發 24 次重試只救回 3 次、最終 3/10，
它的 429 是額度爭用不是尖峰抖動，重試打不穿。

### 測試（重試）

- `verify-extra-body.mjs` 增至 42 項，新增 429/5xx 重試、400/401 不重試、
  用完次數要放棄、`max_retries: 0` 真的關閉、重試事件不可靜默等斷言。
- 新增 5 個突變（59 → 64），逐一實測全部 KILLED。其中「無限重試」那個突變原本會讓
  harness **卡死而不是回報 FAIL**，改成「超出設定次數」這種會終止但仍然錯的形式；
  另有一個突變的比對片段因手寫 `\n` 對不上 CRLF 原始碼而回報 ERROR——
  那等於什麼都沒測，已照 CONTRIBUTING 的既有教訓改成從原始碼取出實際片段。

### 移除

- **程式碼修改驗證閘門（兩層一起拔掉）。** 6.0.0 加的東西，上線第一天就被實測數字否決。
  移除 `plugin/`、`.claude-plugin/`、`src/core/verification.ts`、`verification-log.ts`、
  `install-marker.ts`、`plugin-status.ts`、`tools/sync-plugin-core.mjs`、
  `verify-verification.mjs`、`verify-gate-hook.mjs`；連帶拿掉 `run`／`wait`／`get_result`
  回傳的 `verification` 欄位、`doctor.plugin`、`run.pluginNotice`、`build` 的第二步。
  `npm test` 12 支 → 10 支，突變 105 → 59。（claude）

  **為什麼拔掉**——用它自己的記錄檔（`verification-gate.jsonl`，39 筆）判的：

  | 指標 | 數字 |
  |---|---|
  | 第 2 層（會擋人的 plugin）當天擋人次數 | 19 |
  | 其中最後真的確認到「驗證通過」 | **1** |
  | 判定結果是 `not_observed`（＝看不出來）的比例 | **88%** |

  它 88% 的時候在說「我看不出來有沒有驗證」，然後就擋。更糟的是判定本身可以被繞過：
  `cd . && echo "npm test"` 會被判成**驗證通過**——因為防造假的規則只看指令開頭，
  認驗證的規則卻掃整串，兩邊不對稱。誤擋只是煩，**假通過是危險**。
  另外查到兩個假通過：工具輸出是陣列時文字比對整個失效（實測佔 12% 的工具回傳），
  以及 `ZERO_FAIL` 對整份輸出比對，`FAIL\n0 errors` 會被判成通過。

  > ### 其他機器要做什麼
  >
  > **自動更新帶得動程式碼，帶不動安裝。** `git pull` 只更新這個 repo；
  > plugin 是 `/plugin install` 當時**複製**到 `~/.claude/plugins/` 的副本，
  > 拉到新版之後它仍然會繼續跑舊副本、繼續擋你。每台機器要各自做一次：
  >
  > ```
  > # 1. 在 Claude Code 裡輸入（兩行都要）
  > /plugin uninstall ai-cli-verification-gate@ai-cli-mcp
  > /plugin marketplace remove ai-cli-mcp
  >
  > # 2. 更新 ai-cli 本體（沒裝自動更新的機器才需要手動跑）
  > git pull --ff-only && npm install
  >
  > # 3. 確認乾淨，並取得剩下該刪什麼的指令
  > node tools/check-gate-removed.mjs
  > ```
  >
  > 第 3 步會逐項檢查六個地方（`installed_plugins.json`、`known_marketplaces.json`、
  > `settings.json` 的兩個欄位、`marketplaces/` 與 `cache/` 兩個磁碟副本）加上
  > 這份安裝本身與 install marker，沒過的會把該跑的指令原樣印出來。全乾淨回 exit 0。
  > **它只檢查，不會動你的設定檔。**
  >
  > 兩個實測到的坑：`/plugin marketplace remove` 只清註冊，**cache 的副本要自己刪**；
  > 而 `installed_plugins.json` 才是「這個 plugin 到底會不會載入」的權威來源，
  > `settings.json` 的 `enabledPlugins` 只反映使用者層，用 project scope 裝過的機器在那裡看不到。
  >
  > `~/.local/state/ai-cli/verification-gate.jsonl` 是過去累積的紀錄，
  > 那是**資料不是程式**，checker 不會要求你刪。要留著做事後分析就別動它。

- `tools/check-gate-removed.mjs`：檢查驗證閘門是否已從這台機器完全移除，
  只回報不改設定，沒過會印出該跑的指令。（claude）


### 新增

- **`providers.json` 支援 `extra_body` 與 `model_extra_body`**（`src/agents/direct-api.ts`、
  `src/agents/types.ts`）。direct-api 原本送出去的 request body 寫死只有
  `model`／`messages`／`stream`／`stream_options`／`tools`，於是託管模型的預設值只能照單全收。
  實測 `nvidia/nemotron-3.5-lightning-30b-a3b` 走預設要 **28.0 秒／318 token**，
  傳 `reasoning_effort: "none"` 只要 **6.1 秒／84 token**，兩者成功率都是 5/5。
  provider 層是預設，model 層覆蓋它。（claude）
- `model`／`messages`／`stream`／`stream_options`／`tools` 是保留欄位，
  兩層設定都不准覆蓋，**載入時就丟錯並點名是哪個 provider 的哪個欄位**——不是靜默丟棄。
  覆蓋 `stream` 會讓 SSE 解析器收到一整包 JSON，覆蓋 `tools` 會讓模型收到框架執行不了的工具。
  request body 的展開順序（框架欄位後寫）是第二層防護，程式碼裡有註明。（claude）
- `verify-extra-body.mjs`：26 項，已接進 `npm test`。（claude）

## [6.0.0] - 2026-09-08

**判 MAJOR 的理由是對外行為不相容，不是這一版做了多少東西。** 依 CONTRIBUTING §4，
下列每一條各自都足以構成 MAJOR：

| 變更 | 舊行為 | 新行為 | 誰會壞 |
|---|---|---|---|
| `wait` 逾時 | 丟錯（MCP InternalError） | 回目前結果陣列，running 的帶 `timedOut: true` | 靠 `catch` 判斷逾時的呼叫端 |
| `codex-ultra` | → `gpt-5.6-sol`、effort `xhigh` | → `gpt-6-astra`、effort `max` | codex-cli < 0.153 的機器會被 API 拒絕 |
| `doctor.checks.loginState` / `termsAcceptance` | `boolean` | `null`（誠實表示「沒驗這個」） | 把它當布林讀的呼叫端 |
| CLI job 無結束紀錄時 | `failed` | `lost`（不知道 ≠ 失敗） | 只判斷 `failed` 的呼叫端會漏掉 |
| `gemini-*` 模型名 | 由 claude 的 catch-all 接走 | 路由到 agy，並實際傳 `--model` | 依賴舊路由行為的呼叫端 |

前兩條是 2026-09-05 那批，後三條來自 `805c619`（2026-08-22）——**是發版前逐 commit
對照才補上的**，我原本只記得自己近期做的那兩條。這正是 CONTRIBUTING §4 要求
「照 git log 逐 commit 對照，不能只看自己記得的部分」的理由（4.0.0 也踩過同一個坑）。

這一版的主線是**讓工具對呼叫端說實話**：`wait` 逾時回 liveness 而不是錯誤、模型目錄
說得出每一筆的出處與能不能派工、`run` 的回傳說得出「這次改了程式碼但沒驗證」。
另外補上原始碼安裝的自動更新，以及一個會擋住自己的程式碼修改驗證閘門——
它上線當天連續四次擋錯人，那四次的修復也在下面。

### 新增（程式碼修改驗證閘門）

> **這一批標記為實驗性。** 判定是啟發式的，上線第一天就誤擋七次（單字母副檔名、`->`、
> `2>/dev/null`、引號裡的重導向、`rg "npm test"` 誤判通過、`FAIL=0`），全部修掉了，
> 但這代表判定規則還在收斂。三次誤擋的修法都**刻意選擇收緊**（寧可漏擋不要誤擋），
> 所以實際覆蓋率低於設計覆蓋率——`cmd>file` 不留空白、單字母副檔名沒路徑都會漏。
> `run` / `wait` / `get_result` 多回一個 `verification` 欄位是加法、不影響既有呼叫端；
> 會擋人的那一層是**要自己去 `/plugin install` 才會生效**的，預設不啟用。

- 新增 `src/core/verification.ts`：程式碼修改的驗證狀態五態判定（`not_applicable` / `not_observed` / `passed` / `failed` / `waived`，running 另回 `pending`）。**刻意不是布林值**——`verified: false` 沒辦法區分「沒改程式碼所以不用驗」「改了但看不到有沒有驗」「驗了而且失敗」這三件對呼叫端意義完全不同的事。判定依**事件順序**：驗證必須發生在最後一次修改之後，否則「先跑測試再改程式碼」會假通過。（Claude，moerasermax 指示）
- `run` / `wait` / `get_result` 的回傳新增 `verification` 欄位，**compact 模式也不拿掉**。呼叫端是 AI，它只看得到工具回傳；回傳沒說「這次改了程式碼但沒驗證」，它就會把子 agent 的「我做完了」當成做完了。這與 2026-09-05「wait 逾時不丟錯、改回 liveness」同源：工具要對 AI 說實話。antigravity 沒有結構化工具紀錄，一律回 `not_observed`（看不到不等於沒改），不得回 `not_applicable`。（Claude，moerasermax 指示）
- 新增隨附的 Claude Code plugin `ai-cli-verification-gate`（`plugin/`，附 `.claude-plugin/marketplace.json`）：Stop hook 在「本回合改了程式碼卻沒跑驗證」時擋一次，要求補驗證或寫明豁免理由。硬性規則為一律 exit 0、最多擋一次（靠官方 `stop_hook_active` 防無限迴圈，第二次一律放行並誠實記下原狀態、標 `gate: allow-after-block`）、無法可靠判定時不擋。與第 1 層共用同一個判定模組，不是另一套規則。（Claude，moerasermax 指示）
- 新增 `verify-verification.mjs`（100 條）與 `verify-gate-hook.mjs`（47 條）並納入 `npm test`；新增 46 個突變（39 個判定、記錄、plugin 偵測與稽核修復，7 個 hook），涵蓋順序陷阱、compact 拿掉 verification、running 假稱結果、agy 誤判、豁免蓋過失敗、exit_code 被輸出文字蓋過。hook 的狀態目錄沿用 `AI_CLI_STATE_DIR` 隔離，測試不碰使用者目錄。（Claude，moerasermax 指示）
- 動機是實測而非臆測：掃 2026-09-06 13:00 起 44 小時、178 條 Claude Code transcript、26,003 筆 usage 記錄後，有改到程式碼的工作段裡 **31.7% 完全沒跑任何 test/build**，且該比例隨上下文長度上升（峰值 0-200k 為 5%、600-800k 為 59%）；有驗證的工作段返工率 59.2%、平均 4.67 圈。同一份資料顯示首次驗證通過率在各上下文區間之間沒有趨勢（89/77/86/78/86%），亦即長上下文並未讓品質變差，只是同一件工作在 800k+ 要花 11.64M 額度、在 200k 以下只要 1.43M。（Claude，moerasermax 指示）
- 判定加上專案範圍：只有工作目錄底下的修改才算數（ai-cli 傳 `workFolder`、plugin 傳 hook 事件的 `cwd`）。這是拿真實 transcript 實測時抓到的誤報——寫在暫存目錄的一次性分析腳本被當成專案程式碼而要求驗證，但那種腳本本來就沒有測試可跑。相對路徑一律算在專案內（它本來就相對於工作目錄解析）。（Claude，moerasermax 指示）
- 新增 `src/core/verification-log.ts`：第 1 層的判定結果落地到 `AI_CLI_STATE_DIR/verification-gate.jsonl`，**與 plugin 的 Stop hook 寫同一份檔案**，用 `source`（`ai-cli` / `hook`）區分。兩層合起來才是一台機器完整的品質基線，分開存會變成兩份誰也代表不了整體的數字。同一個 pid 只記一次（`wait` 會反覆呼叫 `getProcessResult`）。這一層只記錄、不彙總、不外送——跨機器基線需要明確的同步端與隱私政策，在那之前資料留在本機。（Claude，moerasermax 指示）
- 新增已安裝 plugin 的**過時偵測**：`doctor.plugin` 多一個 `upToDate`，直接比對已安裝的判定核心與這份 repo 的內容（版本號靠不住——改邏輯不一定會 bump version）。**plugin 安裝之後不會跟著 repo 更新**：Claude Code 把 source 目錄複製到 `~/.claude/plugins/cache/`，之後 `git pull` 再怎麼前進，cache 裡那份都不會動。2026-09-08 實測踩到：閘門連修兩次誤判、都 push 了，本機仍用舊判定擋人，而且完全沒有跡象。過時時提示重裝指令；讀不到 installPath 回 `null` 而非 `false`——比對不了不是過時，不該因此催人重裝。（Claude，moerasermax 指示）
- 新增 `src/core/plugin-status.ts` 與 `doctor.plugin`／`run.pluginNotice`：ai-cli 自己偵測「plugin 檔案在、但這台機器的 Claude Code 沒啟用」並提醒，**每 3 天最多一次**（`AI_CLI_PLUGIN_NOTICE_INTERVAL_SEC` 可覆寫，`AI_CLI_CLAUDE_SETTINGS_PATH` 供測試隔離）。自動更新只散布程式碼、不散布啟用狀態——plugin 的檔案會跟著 pull 到每台機器，但要不要載入記在各機器自己的 `settings.json`，而 ai-cli 不去改那個檔。只提醒一次不夠（新機器第一次跳出來時多半在忙，錯過就永遠看不到），每次 run 都喊又太吵，所以取 3 天。真的啟用後清旗標，日後若停用會重新開始提醒；讀不到或無法解析 `settings.json` 時只填 `reason`、不提醒——那可能根本不是 Claude Code 環境。（Claude，moerasermax 指示）
- **第四輪稽核（@codex-gpt-5.6-sol high 讀實作原始碼）找到 7 個成立的問題，全部修復**，其中兩個會讓閘門實際失效：
  - **plugin 從 marketplace 安裝後永久靜默失效**：hook 原本 import `../../dist/core/verification.js`，但 `dist/` 不進版控（實測 `git ls-files dist` 為 0），正式安裝的機器上必然找不到，而「找不到就放行」的設計讓它不留任何痕跡地失效。改為 plugin 自帶 `plugin/hooks/verification-core.mjs`，由 `npm run build` 經 `tools/sync-plugin-core.mjs` 從單一來源同步並進版控，測試斷言兩者一致，改了 src 忘了 build 會被 `npm test` 擋下。
  - **`0 failed` 被判成失敗**：`49 passed, 0 failed` 是最常見的成功輸出，舊的失敗比對認裸的 `failed`，實測會誤判。改成只認「非零個失敗」與明確失敗標記，並加 `all tests passed` 這類零失敗說法的白名單。
  - **同一指令同時改檔與驗證時，那次修改憑空消失**（`sed -i src/a.ts && npm test`）：舊版先認驗證就回傳，後續若再有一次驗證會整體判成 `passed`。改為改檔優先判定——無法確知先後就保守當成未驗證。
  - **`echo "npm test"` 被當成跑過驗證**：最廉價的偽造方式，現在 echo/printf/cat 開頭一律不算驗證。
  - **路徑 `..` 未解析**：`../outside/evil.ts` 與 `C:\proj\..\outside\evil.ts` 都會被當成專案內。`canonical` 改為真的解析 `.`／`..`，相對路徑接到 projectRoot 上再判斷，且只在 win32 折疊大小寫（POSIX 檔案系統大小寫敏感）。
  - **shell 改檔不受 projectRoot 限制**：改專案外的檔案也會要求本專案跑測試。現在從指令抽出路徑 token 逐一判斷。
  - **第七態「verification 欄位缺席」**：`verificationFromAgentOutput` 在「有記錄能力但這次沒有 tools」時回 `null`，與「一律回報」的契約矛盾。改為一律回報 `not_applicable`。
  - 另修 `verification-log` 的去重標記早於實際寫入（首次寫失敗就永不重試）、hook 在第二次放行時謊稱 `waived`（waived 依定義需要明確理由，hook 無法可靠判斷，改為誠實記錄原狀態並標 `gate: allow-after-block`）、`process.exit` 可能截斷 stdout。**並採納其設計意見：驗證失敗也擋一次**——原本只擋「沒驗證」，但模型看得到測試失敗仍可能回一句「改好了」就結束，那正是完成閘門要防的事。（Claude，moerasermax 指示）
- **端到端實測抓到 codex 改檔完全看不到**：codex 用 `file_change` item type 記錄改檔，而 `agents/codex.ts` 的 parser 只收 `mcp_tool_call` 與 `command_execution`，因此 codex 子 agent 改了程式碼也永遠判 `not_applicable`——第 1 層對 codex 等於失效。parser 補收 `file_change` 並把多檔展開成每檔一筆。真實派工複驗：改檔不驗證判 `not_observed`、改檔並跑 `npm test` 判 `passed`。（Claude，moerasermax 指示）
- 這批由 Claude 實作、@codex-gpt-5.6-sol（high）分三輪獨立稽核並修正三個實錯：兩張統計表口徑不一致（效率差距 8.3 倍實為 2.7 倍）、首次通過率母體混入未改程式碼的工作段（91.4% 實為 81.7%）、`205:1965` 是不同單位不能當覆蓋率。設計上採納其三項意見：五態而非布林、驗證須在最後一次修改之後、以 companion plugin 散布而非改寫使用者的 `~/.claude/settings.json`。（Claude，moerasermax 指示）

### 修正（發版前稽核抓到的第三類誤判：「說到」被當成「做到」）
- **修正假通過**：改完程式碼之後只要指令**字面上**出現 `npm test`，判定就回報 `passed`——`rg "npm test" README.md`、`grep -rn "npm test" .`、`git log --grep="npm test"` 全都算數。**閘門謊報通過比誤擋嚴重得多，因為呼叫端會信它。** 搜尋類指令（rg/grep/ag/ack/findstr/Select-String、`git log --grep`）一律不算跑過驗證；但 `pwsh.exe -Command "npm test"` 仍算——那裡的引號包的是真的要執行的指令，是 codex 在 Windows 的形狀。（Claude，moerasermax 指示）
- **修正引號裡的重導向被當成寫檔**：`echo "example > src/a.ts"`、`echo "用 tee src/x.ts 可以同時看到"` 這種說明文字會被判成改了程式碼。判斷寫檔目標前先剝掉引號內容；`echo "x" > src/gen.ts` 的重導向在引號外，仍然算數。（Claude，moerasermax 指示）
- **修正輸出含 `FAIL=0` 被判成失敗**：大寫 `FAIL` 一律中，而零失敗白名單只認得 `0 failed` 這種語序，接不住 `FAIL=0` / `FAIL: 0` 這類計數器寫法。這個誤判是閘門在我報告它有問題的那一則回覆裡當場示範的。（Claude，moerasermax 指示）
- **修正測試讀 stderr/stdout 時逐 chunk 解碼**：`stderr += buffer` 會對每個 chunk 各自 `toString()`，一個中文字（3 bytes）跨 chunk 邊界時兩邊都解成替換字元，要比對的中文訊息就永遠對不上。這是 `verify-update.mjs` 那支 flaky 的**第二個**來源（第一個是等待條件漏了一半）。`verify-update` / `verify-gate-hook` / `verify-exec-contract` / `verify-alias-config` 都補上 `setEncoding('utf8')`——`verify-liveness` 與 `updater.ts` 本來就有。（Claude，moerasermax 指示）
- **修正 `upToDate` 沒考慮 install marker**：hook 現在會優先讀 marker 指到的安裝，那份就是最新的，這時候 cache 舊不舊都不影響實際行為，催人重裝是騷擾。marker 指向本安裝時直接回 `true`；指向別的安裝時仍比對 cache。（Claude，moerasermax 指示）
- **修正三個突變因為上面的修復而對不上原始碼**：`tools/mutations.json` 的 `from` 片段一旦與原始碼不符，harness 回報 `ERROR`（片段不存在）而不是 `SURVIVED`——那個突變等於沒在測任何東西，但總表看起來仍然沒有 SURVIVED。改為從當前原始碼取出片段、再用 `replace` 推導突變後的樣子，手寫跳脫在 JSON / JS / shell 三層之間必錯。另補三個突變守住這次的修復（搜尋指令算成驗證、不剝引號、`upToDate` 不看 marker），驗證閘門的突變數 43 → 46。（Claude，moerasermax 指示）
- 這五條由 @gpt-6-astra（high，使用者特許）在發版前稽核抓出，逐條實測確認成立後才修。它同時指出版號判定漏了三個破壞性變更、CHANGELOG 漏記六個 commit、以及「第二次記 waived」那句與實作自相矛盾——都已補正。（Claude，moerasermax 指示）

### 修正（驗證閘門上線後的三次誤擋與 plugin 送達問題）
- 修正 `CODE_EXT` 收單字母副檔名 `c|h|m|r` 造成的誤判：Python 的 `re.M`、`re.S` 這種 regex flag，以及任何 `物件.c` 形式的屬性存取，都會被當成程式碼檔案路徑。改為單字母副檔名必須有路徑分隔符才算——`src/main.c` 仍算，`re.M` 不算。（Claude，moerasermax 指示）
- 修正重導向偵測沒要求前綴：輸出訊息裡的 `->`、比較用的 `=>`、regex 字面值裡的 `>` 都會被當成寫檔，一句 `echo "字數: 4591 -> readTime 應為 10"` 就讓整個回合被判成改了程式碼。改為 `>` 必須前接行首、空白、`;&|)` 或 fd 數字；代價是 `cmd>file` 這種不留空白的寫法會漏掉——漏擋比誤擋便宜。（Claude，moerasermax 指示）
- 修正「有寫檔動作」與「有程式碼路徑」被分開判定：那兩件事可能毫無關係——`grep -rn "a" src/core/updater.ts 2>/dev/null` 的寫入目標是 `/dev/null`，跟那個 `.ts` 無關，卻因為兩個條件各自成立而被判成改了它。改為只看**實際寫入的目標**（重導向取 `>` 後面那個 token，`tee`／`mv`／`cp` 取目的地，`dd of=`／`install -D` 取參數，`sed -i`／`patch` 因目標位置不固定才退回掃整串）。順帶修正 `cp src/a.ts /tmp/backup.txt`——來源是程式碼，但寫入目標不是。舊的 `SHELL_WRITE` 與 `pathTokens` 一併移除。（Claude，moerasermax 指示）
- 修正 plugin 安裝偵測只讀 `settings.json`：本機實查有 4 個 project scope 的 plugin 是 `enabledPlugins` 完全看不到的，於是裝過的機器會被判成沒裝而每 3 天被催一次。改為 `installed_plugins.json` / `known_marketplaces.json` / `settings.json` 三個來源任一說有就算有，三個全部讀不到才算判斷不了；狀態多回一個 `scopes`。（Claude，moerasermax 指示）

### 新增（plugin 自動跟上 ai-cli）
- 新增 `src/core/install-marker.ts`：MCP server 啟動時把自己的 repo 根寫進 `AI_CLI_STATE_DIR/install.json`，hook 優先讀那份安裝的判定核心、讀不到才用 plugin 自帶的。**Claude Code 安裝 plugin 是把 source 目錄複製到 cache，之後 `git pull` 不會動它**——沒有這條的話，每修一次判定就要重裝一次 plugin，而重裝完又會被下一次修改超車（2026-09-08 實測連續發生四次）。自足是下限、跟上是常態，兩者要一起成立。marker 只放路徑且兩端都驗證：寫的時候確認真的看得到判定核心，讀的時候確認那個路徑下真的有——「指到不存在的地方」跟「沒有 marker」下場相同。（Claude，moerasermax 指示）

### 測試（驗證閘門）
- 修掉四條假綠燈：`async` 函式傳進同步的 `ok()` 時，`fn()` 只回傳 Promise，try/catch 抓不到裡面的斷言錯誤，那四條測試永遠通過（其中一條還是最重要的 plugin 判定核心一致性）。`ok()` 現在明確擋掉 Promise，動態載入一律提到檔案頂層。突變 harness 補上判定核心的同步步驟並在收尾重建產物，`.gitattributes` 釘住產生檔的換行，否則「worktree 應乾淨」每輪誤報。（Claude，moerasermax 指示）
- 移除兩個本質上測不到的突變並在程式碼註明那兩層是冗餘防護：修完「只看寫入目標」之後，重導向的前綴檢查與 `/dev/null` 白名單都殺不掉任何斷言——主要保護擋在後面。留著測不到的突變只會每輪紅一次，但要寫明它們是第二層，免得後人在錯的地方修東西。（Claude，moerasermax 指示）

### 其他（發版前逐 commit 對照補記）
- `exec` 前景執行契約：呼叫端自己擁有程序、自己收 stdout、自己判斷終態，`started` frame 回報實際生效的模式。fail-closed 為預設——agent 沒有 `buildStrictCommand` 就拒絕啟動，不退回帶著 `--dangerously-*` 全開權限的 `buildCommand`。（`805c619`、`0df5c04`）
- `doctor.checks.loginState` 與 `termsAcceptance` 由 `boolean` 改成 `null`：doctor 只驗二進位路徑，從來沒有驗登入狀態，回 `false` 會讓人以為「驗過了、沒登入」。`null` 誠實表示「這一項沒有驗」。**這是破壞性變更**，見上方相容性表。（`805c619`）
- CLI 的 job 在沒收到結束回報時由 `failed` 改成 `lost`：程序不見了而且沒有結束紀錄，結果是**真的不知道**，那跟失敗不是同一件事。**這是破壞性變更**。（`805c619`）
- `gemini-*` 模型名改由 antigravity 認領並實際傳 `--model`：先前會被 claude 的 catch-all 靜默接走。**這是破壞性變更**。（`805c619`）
- 修正 `marketplace.json` 缺 `id`、`plugins[].version` 導致 `/plugin install` **完全沒有輸出、沒有安裝、也沒有錯誤訊息**；補齊必要欄位並加測試守住。（`7c64ae5`）
- 英文 README 改為主入口、中文保留為完整參考；新增 Apache-2.0 授權；`.planner-id` 進版控（跨 checkout 的專案身分標記）；`package-lock.json` 版號補同步，避免安裝後留下髒樹。（`df3386e`、`6372cb7`、`da7010f`、`6912c90`、`e67657b`）

### 新增（ai-cli 自動更新）
- 原始碼安裝新增背景更新器：MCP 連線後延遲檢查 origin，獨立 CLI 子程序以 fast-forward 套用、依套件變動安裝或建置、doctor 煙霧測試；支援 on／check／off、檢查節流、髒樹與分支守門、pid 殘留鎖、失敗回滾和 node-pty 鎖檔說明。（@codex-gpt-6-astra，moerasermax 指示）
- 新增 `ai-cli update [--check] [--json]`、原子寫入的 update.json 與 update.lock、含 SHA／commit 標題／CHANGELOG 網址的持續重啟提示；doctor.update、MCP run.updateNotice、models.updateNotice 及 stderr／MCP warning 通知讓使用者可見，新版啟動才清提示。（@codex-gpt-6-astra，moerasermax 指示）
- 新增暫存 bare origin 與雙 clone 更新驗證、真實 MCP 背景套用與重啟測試，以及回滾／髒樹／節流／非祖先／notice 五個突變；mutation harness 支援按 verify script 篩選。（@codex-gpt-6-astra，moerasermax 指示）

### 變更（測試隔離與部署政策）
- `npm test` 納入 verify-update；既有 server／CLI 驗證明確關閉自動更新，設定、狀態、provider 與目錄快取改用暫存目錄（新增 AI_CLI_CONFIG_DIR），不再改寫真實 config.json，git 網路協定在測試中停用。（@codex-gpt-6-astra，moerasermax 指示）
- README 與 CONTRIBUTING 記載背景套用、下次啟動生效及 public master push 等同全機部署，要求 push 前 npm test 全綠；package.json 新增 CHANGELOG homepage。（@codex-gpt-6-astra，moerasermax 指示）
- 這批自動更新由 @codex-gpt-6-astra（codex-ultra，max）實作、@gemini-3.1-pro 獨立審查（未發現確信問題；
  註記提示清除後每次 CLI 啟動仍會印「已是最新版」——已改成只在真的清掉提示那一次印）；Claude 逐項驗證：
  build 零錯誤、`npm test` 九支全綠（update 45 條）、5 個新突變全部由指定斷言 KILLED。（Claude，moerasermax 指示）

### 修正（agy 模型查詢常態逾時）
- 修正把 `agy models` 誤當本機讀設定的假設：agy 1.1.26 會先做網路 eligibility check，八次暖機實測 1739–3972 ms，舊的 5 秒同步查詢加 60 秒記憶體快取使重連與到期後的 MCP 請求卡住。改成 `spawn` 非同步、有計時與逾時殺子程序樹；同步目錄只讀快取，`tools/list`／`set_config` 不等網路，明確 `models` 才等待；失敗保留成功值並附診斷。（@codex-gpt-6-astra，moerasermax 指示）
- 這批改動由 @codex-gpt-6-astra（codex-ultra，max）實作、@gemini-3.1-pro 獨立審查（未發現確信問題；註記多 process
  同時寫快取時後寫者會蓋掉前者對其他 agent 的新值，目前只有 agy 有快取，先接受）；Claude 逐項驗證：build 零錯誤、
  `npm test` 八支全綠（catalog-source 74、mcp 12、liveness 97）、8 個新突變全部由指定斷言 KILLED。
  根因蒐證：把 proxy 指到不存在的位址時 `agy models` 238 ms 內失敗並印出 loadCodeAssist 的連線錯誤，
  證明它每次都先打網路；`tools/list` 的描述字串每次請求重算，等於每次重連都同步打一次。（Claude，moerasermax 指示）

### 變更（模型目錄出處）
- `AgentDefinition.discoverModels` 改回 Promise，接受模型陣列／null 或 `{ models, note }`；新增 `ModelListSource` 的 `vendor-cli-cached`，與此 process 問到的 `vendor-cli`、靜態 `builtin-fallback` 分開；`catalogV2.agents[]` 新增 `verifiedAt`，既有 payload 與同步 `getModelsPayload()` 簽章保留。（@codex-gpt-6-astra，moerasermax 指示）

### 新增（模型查詢快取與驗證）
- 新增 `CONFIG_DIR/catalog-cache.json`（每 agent 的 models／verifiedAt／cliPath、tmp + rename、同路徑且不超過 30 天才採用），`refreshCatalogV2({ force? })` 的單飛與 10 分鐘新鮮度、`clearCatalogCache({ disk: true })`，以及 `AI_CLI_CATALOG_CACHE_PATH`／`AI_CLI_DISCOVER_TIMEOUT_MS`（預設 15000 ms）覆寫。（@codex-gpt-6-astra，moerasermax 指示）
- 擴充既有 catalog-source 與三入口 MCP 測試；新增慢速／eligibility 錯誤 agy stub、alias 測試與突變 harness 的暫存快取隔離，以及同步阻塞、失敗蓋掉快取、錯報 source、逾時不 kill／不回 null、MCP／CLI 等待規則的突變，維持八支 `npm test` 腳本且不連真實 vendor。（@codex-gpt-6-astra，moerasermax 指示）

### 新增（程序存活資訊）
- MCP 與 CLI 的 running 結果新增統一 `liveness`：存活狀態、啟動與最後輸出秒數、stdout/stderr bytes、事件摘要、事件數與英文等待提示；`list_processes` / `ps` 同時提供時間摘要。Codex 推理期間可能零輸出，等待端需要區分沉默與程序消失，避免把 wait 逾時錯誤當成失敗而遺棄 pid。（@codex-gpt-6-astra，moerasermax 指示）
- `verify-liveness.mjs` 與慢速 Codex stub 納入 `npm test`，覆蓋兩條路徑、跨 CLI 行程、消失程序的 false/lost 對照與突變測試，確保「逾時不是失敗」及存活提示真的受到斷言保護。（@codex-gpt-6-astra，moerasermax 指示）
- 這批 liveness 改動由 @codex-gpt-6-astra（codex-ultra，max）實作、@gemini-3.1-pro 獨立審查（未發現確信問題）；
  Claude 逐項驗證：build 零錯誤、`npm test` 全綠（liveness 97 條）、6 個新突變加上既有第 16 案共 7 個全部 KILLED。
  起因是實際踩到：透過 `wait` 等 codex-ultra 實作時，每 100 秒就收到一次「Timed out」錯誤，而 codex 其實還在跑。
  實測 codex 慢的主因是模型端推理（trivial 回答 5–7 秒，高 effort 可達數分鐘），載入使用者 codex 設定的
  4 個 MCP servers 只多 1–2 秒。（Claude，moerasermax 指示）
- 順手修正既有突變第 16 案「getModelsPayload 退回每個 alias 各讀一次」的替換片段：payload 那段在同一批
  改動裡改寫過（見下方 `acceptsConfiguredEffort`），舊片段已對不上而讓完整突變測試 ERROR。（Claude）

### 變更（wait 輪詢契約）
- `wait` 逾時改回目前結果陣列，僅仍 running 的項目附 `timedOut: true`，已結束的項目不附 liveness；未知 pid 仍丟錯。CLI 逾時印 JSON 並 exit 3（0 = 全部結束，1 = 錯誤）。同步 MCP 描述、CLI help 與 README，建議以 ≤ 90 秒反覆 wait 並搭配 peek，避免呼叫端把 InternalError 當任務失敗而遺棄 pid；同時移除每輪等待留下的 listener。（@codex-gpt-6-astra，moerasermax 指示）
- Windows detached wrapper 改經 `cmd.exe` 啟動 npm `.cmd` shim，並使用新版 wrapper 檔名，讓 CLI file 路徑確實能啟動並回報 liveness；原本直接 spawn `.cmd` 會被 Node 拒絕，無法完成慢速 stub 驗證。（@codex-gpt-6-astra，moerasermax 指示）

### 新增（GPT-6 Astra 與 codex 的 max / ultra effort）
- **`gpt-6-astra`（GPT-6-Astra）加入 codex 目錄，排在清單最前。** 名稱與能力抄自 codex-cli 的
  `~/.codex/models_cache.json`（2026-09-05）：priority 1、text + image、reasoning 六級
  low / medium / high / xhigh / max / ultra、CLI 端預設 medium。實跑確認：`gpt-6-astra` 配 `ultra`
  與 `max` 都能經由 `run` → `wait` 拿到回答。（Claude，moerasermax 指示；程式碼由
  @codex-gpt-6-astra（xhigh）與 @gemini-3.1-pro 獨立審查——前者 3 項發現全部採納、見下方「變更」，
  後者未發現確信問題）
  - **需要 codex-cli ≥ 0.153.x。** 0.151.0 的 `models_cache.json` 雖然已經列出 `gpt-6-astra`，
    實跑會先報 `Model metadata for gpt-6-astra not found`，接著被 API 以
    `requires a newer version of Codex` 拒絕（HTTP 400）。這台機器已從 0.151.0 升到 0.153.4。
- **codex 的 `reasoning_effort` 多收 `max` 與 `ultra`**；全域集合 `ALLOWED_REASONING_EFFORTS`
  加入 `ultra`。claude 仍只到 `max`：明確傳 `ultra` 給 claude 會以 agent 專屬錯誤拒絕，設定檔給的
  `ultra` 落到 claude 則照舊靜默略過。codex 這邊收的是各模型能力的**聯集**、不按模型細分——同一份
  快取顯示 gpt-5.6-luna 到 max、gpt-5.5 / gpt-5.4-mini / gpt-5.3-codex-spark 仍只到 xhigh；
  不支援的組合由 codex CLI 自己拒絕，錯誤原樣回到呼叫端。（Claude）
- `verify-alias-config.mjs` 新增第 3c 節（8 條）、set_config 段 2 條與第 3 節 1 條（現為 76 項）；
  `tools/mutations.json` 新增 5 個對應突變（31 → 36），全部實測 KILLED、且各自由指定的斷言殺掉。（Claude）
  - 突變測試順帶抓到新斷言自己的弱點：codex 拒收 ultra 時 `buildCliCommand` 會拋例外，原本的
    寫法讓整支腳本當場中斷、後面的 set_config 斷言一條都跑不到——兩個突變因此被判成
    「KILLED(其他斷言)」。改成把例外收成 FAIL 後，4 個突變各自由指定的斷言殺掉。

### 變更（GPT-6 Astra）
- **`codex-ultra` 改指 `gpt-6-astra`，內建預設 effort 由 `xhigh` 改為 `max`**（`ultra` 保留給明確傳入）。
  「codex 最強組合」這個 alias 的意思沒變，變的是最強組合本身；`config.json` 的 `aliasModel` /
  `aliasReasoningEffort` 仍可覆寫。優先序沒動：使用者若在 `config.json` 設了
  `aliasReasoningEffort["codex-ultra"]` 或 `defaultReasoningEffort`，那個值仍然贏過內建的 `max`。
  （Claude，moerasermax 指示）
- `run` 的 `reasoning_effort` 參數描述、`ai-cli run --help`、README 的 alias 表與優先序說明同步更新。
  README 原本拿「codex 不吃 `max`」當靜默略過的例子，現在已不成立，改用「claude 不吃 `ultra`」。（Claude）
- **`models` 回報的 `aliases[].defaultReasoningEffort` 只回報真的會送出的值。** 舊寫法只看該 agent
  「支不支援 reasoning」、不看「值在不在它的允許集合」——設定檔給 `codex-ultra` 的 effort 是 `ultra`、
  `aliasModel` 又把它重指到 `opus` 時，payload 回報 `ultra`，指令裡卻沒有 `--effort`（claude 不吃
  ultra，command-builder 靜默略過）。
  現在「送不送」與「報不報」共用同一條規則 `acceptsConfiguredEffort()`（`core/reasoning.ts`），
  command-builder 也改用它。新增 1 條斷言與 1 個突變。（獨立稽核 @codex-gpt-6-astra 抓到；Claude 修）
- README 的 alias 表與 `run` 的 `model` 參數描述補上 **codex-cli 版本門檻**：`gpt-6-astra`（因此也包括
  `codex-ultra`）需要 0.153 以上，舊版可用 `aliasModel` 暫時指回 `gpt-5.6-sol`。（獨立稽核
  @codex-gpt-6-astra 指出未揭露此相容性條件；Claude 補）

### 修正
- **`agy models` 的查詢從上線起就沒有成功過一次。** 舊解析規則是「整行不含空白才算模型 id」，
  而 agy v1.1.17 的實際輸出是 `<id>	<顯示名稱>`（`gemini-3.1-pro-high	Gemini 3.1 Pro (High)`）
  ——顯示名稱必然帶空白，於是**每一行都被濾掉**，`discoverModels()` 永遠回 `null`，目錄永遠
  降級成 `builtin-fallback`。降級標示本身是誠實的，所以症狀看起來像「agy 查不到」而不像 bug。
  改成取每行第一個空白分隔欄位、且必須長得像模型 id，並先剝掉 ANSI 跳脫序列。修好後
  `models` / `doctor` 對 antigravity 回 `source: vendor-cli`，模型從靜態的 4 個變成實查的 11 個
  （`gemini-3.7/3.6/3.5-flash-{high,medium,low}`、`gemini-3.1-pro-{high,low}`）。（Claude）
  - **這個 bug 本來就有斷言抓得到**：`verify-catalog-source.mjs` 的「★ 有 agy 時真的去問了 CLI」
    在有裝 agy 的機器上從 2026-07-31 起一直是紅的。沒被發現不是因為缺測試，是因為那支測試
    沒在有 agy 的機器上跑過——沒有 agy 的機器會走 SKIP 分支。

### 變更
- `discoverModels()` 只回報**本框架真的會路由到 agy** 的 id。`agy models` 也會列出它代理的
  `claude-sonnet-4-6`、`claude-opus-4-6-thinking`、`gpt-oss-120b-medium`，但 `matchesAgyModel`
  刻意不收這些名字（靠名字猜會把使用者送到錯的 CLI）。照單全收會讓 `models` 多出
  「列得出來、選了卻被 claude 的 catch-all 接走」的選項。（Claude）
- `matchesModel` 抽成具名匯出的 `matchesAgyModel()`，路由判斷只留一份實作，`discoverModels`
  共用同一份。（Claude）
- **更正兩處對外說明**：`set_config` 的 note 與 `model` 參數描述都還寫著「agy ignores model
  selection entirely / its CLI takes no --model flag」。那是 v1.0.x 的事實，2026-07-31 起
  `buildCommand` 早就在傳 `--model` 了。實測 `--model gemini-3.1-pro-high` 與
  `--model gemini-3.5-flash-high` 會得到不同的模型。（Claude）
- **更正 `matchesModel` 註解裡的一句假用法**：原本寫「要指定『agy 上的 claude』請用目錄的
  `antigravity/claude-sonnet-4-6`」。實查沒有任何地方會拆 `<agent>/<model>`——
  `selectAgentForModel` 只拿整個字串去問 `matchesModel`。那只是目錄的顯示 id，不是呼叫寫法。（Claude）
- `verify-catalog-source.mjs` 的失敗行由 `[FAIL] x` 改成 `FAIL x`，與其他 verify 腳本一致。
  `tools/mutation-test.mjs` 是掃「含 `FAIL ` 的行」判定突變有沒有被對應斷言殺掉，
  `[FAIL]` 一條都對不上——等於這支腳本先前根本無法納入突變測試。（Claude）

- `verify-exec-contract.mjs` 的失敗行同樣由 `[FAIL] x` 改成 `FAIL x`（理由同上）。（Claude）

### 新增
- `parseAgyModelsOutput()` 從 `discoverModels()` 抽出並匯出，改用**錄下來的真實 `agy models`
  輸出**做回歸測試（`verify-catalog-source.mjs` 新增第 3c 節，8 條斷言，27 → 35 項）。
  原本的第 3 節把 `discoverModels` 換成 stub，只驗得到「查不到時要誠實降級」，
  驗不到「查得到時解析對不對」——這次的 bug 正好落在那個洞裡。（Claude）
- 三個對應突變（`tools/mutations.json`，21 → 24）：解析退回舊規則、不剝 ANSI、
  照單全收不過濾路由。三個都實測 KILLED（原地套用＋還原，未走 worktree harness）。（Claude）

### 新增（`exec` 的明確不設限授權）
- **`authority: 'unrestricted'`**。fail-closed 的預設**一個字都沒動**——沒帶 `authority` 的請求
  與從前完全一樣。新增的是一條**明確**的鬆綁：呼叫端自己寫出這個字面值，代表「這次的不設限
  是人授權的、由呼叫端負責」，exec 才改用該 vendor 的一般組裝（帶 `--dangerously-*`）。
  這不是退回——退回是「呼叫端要求限制、我們給不出、卻偷偷放寬」。（Claude）
  - `authority` 與 `capabilities` 同時出現 → 以**語義衝突**為由拒絕，不猜呼叫端想要哪一個。
  - 只認 `'unrestricted'` 字面值；未知值（例如 `'yolo'`）一律拒絕，**不當成沒寫**
    ——當成沒寫會讓呼叫端以為授權生效、實際上受限。
  - `started` frame 新增 `authority` 欄位，回報**實際**生效的模式。版本不合的對端不認識
    這個欄位，於是能發現「要求了 unrestricted 但對方沒生效」而拒絕解讀。
  - 這個設計與它的 8 條斷言是 **2026-08-17 就寫好的**，但 `src/app/exec.ts` 只加了檔頭註解、
    實作從缺，`verify-exec-contract.mjs` 因此一直停在 20/24（其中 4 條連跑都跑不到，
    因為 `planExec` 不存在）。現在 28/28。
- **`planExec()` 匯出**：exec 的決策（選 agent、選組裝、定生效模式）抽成純函式，不 spawn、
  不寫 frame。這條分支若只能靠整跑驗證，每驗一次都要真的啟動一個 vendor CLI——花錢、慢、
  受機器狀態影響，於是實務上就不會有人驗它，而它偏偏是「權限有沒有真的收好」的那條線。（Claude）
- **`splitCatalogModelId()`**：`exec` 支援 `<agent>/<model>` 目錄 id（`codex/gpt-5.3-codex`）。
  前綴不是已知 agent id 時原樣保留——direct-api 的 `or-qwen/qwen3.7-plus` 本來就含斜線，
  拆掉會毀掉那條路徑。目錄 id 指定的 vendor 與名稱路由不一致時（`antigravity/claude-sonnet-4-6`）
  **拒絕**，不做跨 vendor 強制指派。**只在 `exec` 生效，`run` 的路由一行未動。**（Claude）
- 四個對應突變（`tools/mutations.json`，24 → 28）：語義衝突不擋、authority 收下任意值、
  started frame 的 authority 寫死、unrestricted 仍走嚴格組裝。四個都實測 KILLED。（Claude）
  - 其中一個順帶抓出原斷言的弱點：「started frame 帶 authority」原本是掃原始碼有沒有這個字，
    而型別已經逼著這個欄位必須存在（拿掉根本編不過），等於白抓。改成釘 `plan.authority`
    這個**值的來源**——欄位還在、值被寫死成字面值的情況現在會被抓到。

### 變更（模型目錄：列得完整，且每一筆說得出自己能不能派工）

上一版把 agy 的動態查詢修好之後留下兩個洞，這一版一起補：

- **`CatalogEntry` 新增 `routable: boolean`**（由 `agent.matchesModel(model)` 推得，
  不寫死任何 vendor 規則）。vendor 回報的清單可能含本框架送不到它那裡的名字
  ——agy 就代理了 `claude-sonnet-4-6` / `claude-opus-4-6-thinking` / `gpt-oss-120b-medium`，
  那些名字會被 `selectAgentForModel` 送去 claude/codex。（Claude）
- **`discoverModels()` 改成回報 vendor 說的全部**，不在那一層過濾。
  上一版是在 `discoverModels` 就把路由不到的名字濾掉——動機沒錯（避免候選名單出現
  「列得出來、選了卻跑去別家」的選項），但做法錯了：目錄標著 `vendor-cli`
  卻默默少三筆，而「少了」這件事在輸出裡完全看不見。**那正是 catalog-v2 這一層
  存在的理由所要防的病，只是換了個位置發作。** 現在是「列出來並標明」。（Claude）
- **`modelsByAgent()` 改成「靜態清單 ∪ 實查到且可路由的」**。以前只回靜態值，
  於是 agy 查詢修好之後，`catalogV2` 誠實列出 11 個實查模型，而 `run` 的候選名單
  與工具描述還停在寫死的 4 個——**查得到、跑得動、卻沒列在使用者真正會看的地方**
  （實測 `gemini-3.7-flash-low` 可正常派工，但當時沒被列出）。
  只增不減：靜態清單含 `agy` / `agy-default` 這種框架 alias，vendor 永遠不會回報它們，
  砍掉會弄丟有效用法。實查來的只收 `routable` 的。（Claude）

結果：`catalogV2` 列 agy 全部 14 筆（11 可派工 + 3 標明不可路由），
`run` 的候選名單 13 筆（4 靜態 + 9 實查）。claude / codex / direct-api 不受影響。

- 回歸斷言 35 → 41（`verify-catalog-source.mjs`）：routable 是 boolean、標示與實際路由
  一致、候選名單只放可路由的、框架 alias 不消失、實查結果要進候選名單。（Claude）
- 突變 28 → 31（拿掉一個因這次改動而過時的，補四個）：routable 寫死 true / 寫死 false、
  候選名單不過濾 routable、候選名單退回靜態。四個都實測 KILLED。（Claude）

### 其他
- `.gitignore` 補上 `e2e-out.txt`。`verify-e2e.mjs` 每次跑都會重新產生它，
  旁邊的 `mcp-test-out.txt` 早就被忽略了，這個漏了。（Claude）

## [5.0.0] - 2026-07-30

實測全部五個 agent 之後的收斂：Claude 5/5 模型可用、Codex 6/9（3 個被 ChatGPT 帳號層級擋下）、
Antigravity 可用；**Kiro 沒額度**（CLI 回 `Not logged in`）、**Forge 從沒安裝過**
（`resolvedPath: null`）。兩個長期不能用的 agent 拔掉，並把 direct-api 這條
「自己接第三方 API」的路徑補上完整說明——它現在是主要的擴充管道。

### 移除
- **Kiro agent**（`src/agents/kiro.ts`）與其 7 個 model、`kiro-ultra` alias、
  `query_usage` 的 Kiro 供應商。（Claude）
- **Forge agent**（`src/agents/forge.ts`）與 `peek-extractor` 裡整套 Forge 專用擷取策略
  （`extractForgeLines` / Execute-Finished 配對 / stderr 特例）。（Claude）
- `PeekEventExtractor` 的 `source` 建構選項與 `flush()` 的 `terminal` 選項。這兩個**只有**
  forge 的策略在讀，其餘 agent 從來不看；留著會是「看起來有作用、其實沒人讀」的死狀態。（Claude）

### 變更（破壞性）
- `kiro`、`kiro-default`、`kiro-ultra`、`kiro-deepseek-3.2`、`kiro-minimax-m2.5`、
  `kiro-minimax-m2.1`、`kiro-glm-5`、`kiro-qwen3-coder-next`、`forge` 這些 model 名稱
  現在會**丟出明確錯誤**。**這一條是重點**：claude 的 `matchesModel` 是 catch-all 永遠回 true，
  不主動攔的話這些名稱會被 claude 悄悄接走並正常回答，呼叫端根本不會發現自己跑的不是 Kiro。
  攔截點放在 alias 解析之後、`selectAgentForModel` 之前，所以連 alias 形式也擋得到。（Claude）
  - **不受影響**：`forge-<model>` 仍然有效，那會被讀成 direct-api 的 provider `forge` 加 model，
    在更早的 `resolveDirectApiModel()` 就解析走了。
- `AgentId` 收窄為 `claude | codex | antigravity | direct-api`。`CliPaths` 是從它推導的
  （`Record<Exclude<AgentId,'direct-api'>, string>`），所以型別一改，編譯器就把所有殘留點點名出來。（Claude）
- `doctor` 不再回報 Kiro / Forge；`query_usage` 只剩 claude / codex / agy（全部 PTY，
  移除了唯一走 pipe 的 Kiro，連帶簡化 `transport` 判斷）。（Claude）

### 新增
- **README 新增「direct-api：自己接任何第三方 API」專章**：`providers.json` 格式
  （含 `key`/`token`、`baseURL` 等別名寫法）、`or-`/`ds-` 內建前綴與預設端點、
  如何加自訂 provider（DeepSeek / Ollama 等範例）、`<provider>-<model>` 呼叫方式，
  以及能力與限制（工具呼叫、session、`[image:]`、`[no-tools]`、30 次上限、api_key 遮蔽）。（Claude）
- 回歸斷言：`kiro` / `kiro-default` / `kiro-ultra` / `kiro-glm-5` / `forge` 五個名稱
  必須被拒絕**且不得被路由到 claude**（`verify-alias-config.mjs`，60 → 65 項）。
  `verify-mcp.mjs` 另外斷言 models payload 不再有 kiro/forge 區塊與 `kiro-ultra` alias。（Claude）
- 突變 `移除的 model 名稱不攔截（kiro/forge 靜默路由到 claude）`。（Claude）

## [4.1.2] - 2026-07-30

起因是一台機器的 `ai-cli` MCP 連不上（`Failed to reconnect to ai-cli: -32000`），
另一台正常 —— 差別只在兩台註冊了不同的 entry point。

### 修正
- **`ai-cli mcp` 入口一連上就自殺**（從 `66ec771` 框架初版就存在）。`runMcpServer()`
  在 transport 接上的瞬間就 resolve，但呼叫端會合理讀成「server 跑完了」；
  `bin/ai-cli.ts` 正是在 `runCli()` resolve 之後呼叫 `process.exit()`，於是 server 在
  handshake 完成前就死掉（實測 0.2 秒退出、stdout 全空），client 收到
  `MCP error -32000: Connection closed`。改為 `runMcpServer()` 等到
  `waitUntilClosed()` 才 resolve，讓三個入口從「碰巧正確」變成「因設計而正確」。
  另外兩個入口（`dist/server.js`、`dist/bin/ai-cli-mcp.js`）之所以一直沒事，
  只是因為它們沒有呼叫 `process.exit`，不是設計使然。（Claude）
- **`verify-mcp.mjs` 從來只測得到三個入口中的一個**，所以上面那個 bug 活了四個版本
  都沒被抓到 —— 它硬編 `<使用者家目錄>\...\dist\server.js`（另一台機器的絕對路徑）。
  改為相對 `import.meta.url` 解析，並且**三個入口各跑一次完整 smoke test**
  （handshake → 11 個工具 → models → doctor → list_processes）。（Claude）
- **突變 harness 自己的假綠燈**：`tools/mutation-test.mjs` 寫死只跑
  `verify-alias-config.mjs`，任何斷言落在別支腳本的突變都會被判成 SURVIVED。
  新增 `script` 欄位讓每個突變指定負責的 verify 腳本（預設維持
  `verify-alias-config.mjs`），基準檢查也改為逐一驗證用到的每一支。（Claude）
- **突變 harness 在全新機器上直接 crash**：它無條件 `copyFileSync` 備份
  `~/.local/share/ai-cli/config.json`，但使用者從沒改過設定時那個檔並不存在，
  於是 ENOENT 當場中止。改為檔案不存在時跳過備份，收尾改成刪掉測試產生的那份。（Claude）

### 變更
- `package.json` 新增 `prepare: npm run build`。`dist/` 不進版控，clone 後必須編譯，
  現在 `git clone && npm install` 一步到位。（Claude）
- `verify-e2e.mjs` 去掉兩處硬編：server 路徑改為相對 `import.meta.url`，
  工作目錄由 `<使用者家目錄>` 改為 `homedir()`。仍刻意不納入 `npm test`。（Claude）
- README 移除硬編絕對路徑，新增「快速開始」與可直接複製的 `claude mcp add` 指令
  （bash / PowerShell 兩版），並說明三個入口等價、以 `dist/server.js` 為官方推薦。（Claude）

### 新增
- 突變 `runMcpServer 不等 transport 關閉（ai-cli mcp 啟動即自殺）`，由
  `verify-mcp.mjs` 負責抓。（Claude）

## [4.1.1] - 2026-07-30

全部來自 v4.1.0 的**發版後驗收稽核**（@codex xhigh，唯讀＋實跑）。
逐條處置見 [`docs/audits/2026-07-30-v4.1.1.md`](./docs/audits/2026-07-30-v4.1.1.md)。

### 修正
- **回歸：`set_config` 又會拿空基底覆寫設定檔（資料遺失）**。4.1.0 把讀取端的
  「結構性錯誤」集合從 `{ENOENT, ENOTDIR}` 擴大到含 `EISDIR` / `ELOOP` / `ENAMETOOLONG`，
  但 `readRawConfig()`（寫入端的基底）共用同一個判斷 —— 於是「路徑上有東西、只是讀不到」
  被當成「檔案不存在」，正好推翻 4.1.0 自己承諾的「只有檔案不存在才用空基底」。
  寫入端改回只認 `ENOENT`。**兩端的判準必須分開**：讀取端問「這次該用什麼值」，
  寫入端問「覆蓋下去會不會弄丟還在的東西」。（Claude；@codex 稽核指出）
- **突變測試工具自己的假綠燈**：收尾的 `run('git', ['status','--short'])` 因為 `run()`
  只吃一個參數陣列而**根本沒執行 git**，卻把空字串印成「worktree 乾淨」；
  同時還原時寫回的是 LF 正規化後的內容，實際上每輪都把 worktree 弄髒。
  改為分出 `exec(cmd,args)`、還原寫回原始 bytes、與開跑時的 `git status` 比對，
  不一致就以非零碼收場。（Claude；@codex 稽核指出）
- **`verify-e2e.mjs` 只看輸出長度**：「CLI 失敗但吐了一段錯誤訊息」會被判成成功。
  改為同時檢查 `status` / `exitCode` / 是否真的回 `PONG`。（Claude；@codex 稽核指出）
- **`verify-direct-api.mjs` 的暫存目錄清理只在成功路徑**：assertion 中途拋錯仍會留垃圾。
  改掛 `process.on('exit')`。（Claude；@codex 稽核指出）

### 變更
- **突變 14 → 19 個**：補上寫入端錯誤分類、根節點陣列、`aliasReasoningEffort` 陣列、
  `ELOOP`、`getModelsPayload(snapshot)` 不重讀。補的過程中突變測試又抓出兩條原本
  **不夠力的斷言**（根節點陣列擋不擋都回內建值，分辨不出來；三個結構性 code 寫成迴圈時，
  第一個會清掉快取讓後面的失去鑑別力），一併改強。（Claude）
- **測試 49 → 60 項**。（Claude）

### 更正（先前敘述不實）
- v4.1.0 的稽核紀錄稱「把**每個**修補逐一改壞」—— 實際只涵蓋產品端，
  測試基礎設施的修補沒有突變覆蓋。已改寫。（@codex 稽核指出）
- v4.1.0 的「API 變更**皆**向後相容」不成立：`updateUserConfig()` 回傳型別由
  `UserConfig` 改為 `ConfigSnapshot`，舊呼叫端若直接取 `.aliasModel` 會壞。
  見下方 4.1.0 的更正標註。（@codex 稽核指出）

## [4.1.0] - 2026-07-29

本版的重點是**設定檔讀寫的韌性**，全部屬於「不報錯、只安靜做錯事」那一類。
驗證方式與兩份獨立稽核的逐條處置見 [`docs/audits/2026-07-29-v4.1.0.md`](./docs/audits/2026-07-29-v4.1.0.md)。

### 修正
- **讀取錯誤的分類**：`ENOENT` / `ENOTDIR` / `EISDIR` / `ELOOP` / `ENAMETOOLONG` 屬**結構性**
  （不會自己好）→ 退回內建預設；`EBUSY` / `EPERM` / `EACCES` 等屬**暫時性** → 沿用 last-good。
  分界點是「再試一次有沒有可能成功」，不是「錯誤嚴不嚴重」。原本只有前兩個算結構性，
  於是「設定檔路徑被同名目錄佔住」這種永遠好不了的情況會讓一份讀不到的設定無限期存活。
  （Claude；@codex 稽核指出）
- **陣列型 `aliasModel` 會經由 `set_config` 復活成垃圾 alias**：parser 會忽略陣列，
  但 `set_config` 直接 spread 它 —— `{ ...['a','b'] }` 產生 `{"0":"a","1":"b"}` 寫回磁碟，
  那些數字 key 就從「被忽略」升級成「parser 認可的 alias」。非普通物件一律不 spread。
  （Claude；@codex 稽核指出）
- **`describeUserConfig()` 可能回報「A 版設定配 B 版狀態」**：它吃外部傳入的 config，
  卻搭配模組層級的 `lastStatus`。改為引入 `ConfigSnapshot { config, status }` 把兩者綁成一包傳遞。
  （Claude；@codex 稽核指出）
- **`set_config` 仍讀兩次設定檔**：`updateUserConfig()` 讀一次，回傳值被丟掉後
  `getModelsPayload()` 又讀一次 —— 中間有別的 writer 介入時，回傳的 payload 描述的
  就不是本次寫入的結果。改為直接把剛寫入的 snapshot 傳給 `getModelsPayload()`。
  （Claude；@codex 稽核指出）
- **`verify-e2e.mjs` 無論結果都 `process.exit(0)`**：三家 CLI 全都沒回應也會被讀成通過。
  （Claude；@gemini-3.1-pro 稽核指出）
- **`npm test` 沒有跑 `verify-mcp.mjs`**：MCP handshake 與工具清單完全在測試範圍外。串進 chain。
  （Claude；@gemini-3.1-pro 稽核指出）
- **`verify-alias-config.mjs` 的還原可能毀掉使用者設定**：測試中途會把 `config.json` 換成
  同名目錄，若殘留，還原時的 `copyFileSync` 會拿到 `EISDIR` 而拋錯 —— 使用者的設定就只剩備份檔。
  改為還原前強制清掉殘留目錄，並註冊 SIGINT/SIGTERM/SIGHUP/SIGBREAK。
  （Claude；@gemini-3.1-pro 稽核指出）
- **`verify-direct-api.mjs` 每跑一次就在 `%TEMP%` 留一個目錄**。（Claude；@gemini-3.1-pro 稽核指出）

### 新增
- **突變測試工具 `tools/mutation-test.mjs` + `tools/mutations.json`**：把**產品端**的修補
  逐一改壞，斷言「對應的測試必須 FAIL」。用來抓假綠燈 —— 這個專案已經吃過三次虧。
  在獨立 git worktree 上跑，不碰主工作目錄。本版 14 個突變全部 KILLED
  （測試基礎設施本身的修補沒有突變覆蓋；v4.1.1 補到 19 個）。
  新增修補時請順手加一個對應突變。（Claude）
- **`models` 的 `userConfig` 新增 `status` 欄位**：`fresh` / `missing` / `stale`（正在沿用
  last-good，附 `errorCode`）/ `error`。`exists` 也改由同一次載入推導，不再另外 `existsSync`
  ——否則會出現「`exists: true` 但回報的其實是 last-good 舊值」這種互相矛盾的診斷。（Claude）
- **設定物件會被 `Object.freeze`**：回傳的是共用參照，凍結後將來若有人誤改會當場丟錯而不是
  靜默污染所有後續讀取（目前所有呼叫端都已確認是唯讀）。（Claude；@gemini-3.1-pro 稽核指出）
- **稽核紀錄 `docs/audits/`**：逐條記錄稽核發現、判定（採納／駁回）與處置。（Claude）

### API 變更
- 新增 exported `loadUserConfigSnapshot()`、`ConfigSnapshot`、`ConfigStatus`。（向後相容）
- **不相容**：`updateUserConfig()` 回傳型別由 `UserConfig` 改為 `ConfigSnapshot`
  —— 直接取用回傳值欄位（如 `.aliasModel`）的呼叫端要改成 `.config.aliasModel`。
  本 repo 內唯一呼叫端是 `set_config`，已一併更新。
  （原本誤記為「皆向後相容」，由 v4.1.1 的驗收稽核更正。）
- `resolveConfiguredAliasModel` / `resolveConfiguredReasoningEffort` / `resolveModelAlias` /
  `getEffectiveAliasDetails` / `getModelsPayload` / `describeUserConfig` 新增**可選**的
  config/snapshot 參數；不傳時行為與原本相同。
- `set_config` 在設定檔讀不到或內容壞掉時，由「靜默成功並覆寫」改為**丟出明確錯誤**。

### 已知限制（本版明確記錄，未修）
- **手動編輯的 `aliasModel` 不會被驗證**：`set_config` 會擋掉不存在的 model，直接編輯設定檔則不會
  ——打錯字會被 catch-all 的 claude agent 靜默接走。`user-config` 不能 import `catalog`
  （會循環依賴），所以驗證只能放在消費端。可用 `models` 的 `agent` 欄位自檢。
- **多 process 並發寫入會遺失更新**：`set_config` 是無鎖的 read-modify-rename。

### 同版稍早的修正（commit `a5d5fa9`）
- **`set_config` 在設定檔讀不到／壞掉時會把它整份覆寫掉（資料遺失）**：`readRawConfig()` 原本
  對任何讀取或解析錯誤都回 `{}`，於是鎖檔的瞬間或使用者手改壞 JSON 之後，`set_config` 會拿
  **空基底**套上 patch 再寫回去 —— 原有設定與所有未知欄位就沒了。改為只有「檔案不存在」
  才用空基底，其餘一律丟出明確錯誤（寧可讓 `set_config` 失敗，也不能靜默覆寫）。（Claude；@codex 稽核指出）
- **讀檔失敗會靜默退回內建值**：`loadUserConfig()` 改成每次讀檔後，Windows 上撞到別的 process
  做 tmp+rename 或防毒鎖檔的機會變大；原本任何讀取錯誤都回 `{}`，等於那一次 run **悄悄換成
  另一個 model / reasoning**。現在區分 `ENOENT`／`ENOTDIR`（檔案真的不存在 → 用內建值）與
  其他錯誤（暫時性 → 沿用上一次成功的設定 last-good）。（Claude）
- **UTF-8 BOM 讓整份設定靜默失效**：Windows 記事本與 PowerShell 5.1 的 `Set-Content` 會寫出
  帶 BOM 的檔案，`JSON.parse` 遇到開頭的 U+FEFF 直接丟 `SyntaxError` → 設定全部不生效。
  讀檔後剝除 BOM。（Claude；@gemini-3.1-pro 稽核指出）
- **解析失敗後舊設定會「復活」**：JSON 壞掉時回 `{}` 但沒清快取，接著一次讀檔失敗就會把這份
  已作廢的舊設定當成 last-good 端出來。改為解析失敗即清快取。（Claude；@gemini-3.1-pro 稽核指出）
- **`aliasModel` / `aliasReasoningEffort` 是陣列時會產生垃圾 alias**：`typeof [] === 'object'`，
  `Object.entries` 會解出 `"0"` / `"1"` 這種 key。三處都補上 `Array.isArray` 檢查。（Claude；@gemini-3.1-pro 稽核指出）
- **同一次操作可能混用兩個版本的設定**：`buildCliCommand()` 原本讀 2 次設定檔（一次解析 alias、
  一次取 reasoning）、`getModelsPayload()` 讀 8 次，中間只要檔案被改動就會組出「A 版 alias +
  B 版 reasoning」這種兩邊都不對的結果。改為在操作入口載入一份 snapshot 往下傳，
  **兩者都降為 1 次讀取**，並加上讀取次數的回歸斷言。（Claude；@codex 稽核指出）
- **`updateUserConfig()` 寫入後重讀的空窗**：原本「清快取 → 重讀」，中間讀檔失敗時 last-good
  是空的，會回報一份跟磁碟上不一樣的設定。改為直接用剛寫出去的文字建立快取，也省掉一次讀檔。（Claude；@codex 稽核指出）

## [4.0.0] - 2026-07-29

> **破壞性變更**：移除 OpenCode agent 與 `oc-*` model routing。依 CONTRIBUTING §4，
> 「對外 MCP 行為或介面不相容」屬 MAJOR，因此本版是 4.0.0 而非 3.2.0。
> 仍在用 `oc-<model>` 的呼叫端要改用 direct-api 的 `or-<model>` / `ds-<model>` /
> `<provider>-<model>`。

### 新增
- **model alias 可在 runtime 重新指向，免 rebuild、免重啟**：`config.json` 新增 `aliasModel` 欄位
  （例如 `{"codex-ultra": "gpt-5.6-terra"}`），優先於 `models/catalog.ts` 寫死的 `MODEL_ALIASES`。
  `resolveModelAlias()` 是每次組指令時才呼叫、設定檔又是每次重讀，所以改完下一次 `run` 立即生效。
  同時新增 MCP 工具 **`set_config`** 負責寫入（`alias_model` / `alias_reasoning_effort` /
  `default_reasoning_effort` / `unset`），回傳與 `models` 相同的 payload 讓呼叫端立刻看到生效狀態。
  寫入採「讀原始 JSON → patch → tmp + rename」，會保留設定檔中它不認識的欄位。
  驗證上刻意擋掉未知 model：claude agent 的 `matchesModel` 是 catch-all，不擋的話打錯字會被
  **靜默送去 claude**，因此 `set_config` 只接受某個非 fallback agent 認得的 model 或
  direct-api 的 provider-prefixed 名稱。`models` 的 aliases 每筆新增 `source`
  （builtin/config），被 config 重指的那幾筆另附 `builtinResolvesTo`，
  且 `agent` 欄位改為依實際生效的 model 動態推算
  ——alias 被跨 agent 重指（如 `codex-ultra`→`opus`）時才不會回報錯的 agent。
  實測：不重啟直接把 `codex-ultra` 指到 `gpt-5.6-doesnotexist`，codex CLI 確實回報
  `The 'gpt-5.6-doesnotexist' model is not supported`，證明 `--model` 真的帶著新值送出。
  注意 antigravity（agy）不吃 `--model`，重指 `agy-ultra` 只影響回報、不影響實際執行。
  獨立稽核（@codex，xhigh）抓出並已修掉四個洞：(1) `or-` / `ds-` 這種空 direct-api model
  能通過 `matchesModel` 但 run 時必炸 —— 改為要求 `resolveDirectApiModel` 真的解析得出來；
  (2) 把 alias 名稱當 target（如 `codex-ultra`→`kiro-ultra`）會因為 alias 只解析一層而被
  kiro 剝成 `--model ultra` —— 改為直接拒絕 alias 當 target；(3) `constructor` / `toString`
  等 prototype key 在 `model in MODEL_ALIASES` 與 `map[key]` 下會被誤判為合法 alias 或取到函式
  —— 全部改用 `hasOwnProperty` 檢查；(4) `updateUserConfig` 的 tmp 檔名固定，跨 process 並發
  寫入會互相覆蓋且 rename 拿到 ENOENT —— 改為帶 pid 並在失敗時清理。另修正 alias 被重指到
  不支援 reasoning 的 agent 時，`models` 仍回報一個不會生效的 `defaultReasoningEffort`。（Claude）
- **alias 熱切換回歸測試 `verify-alias-config.mjs`**：33 項斷言，涵蓋 `isKnownModelTarget` /
  `resolveModelAlias` 的邊界（含上述稽核抓出的四個案例）、「同一個 process 內改設定，
  `buildCliCommand` 組出的 `--model` 與 agent 立即跟著變」，以及真的起一個 MCP server
  走 stdio JSON-RPC 驗 `set_config` 的驗證／寫入／`unset`（含「同時清掉 reasoning 覆寫」）／
  未知欄位保留。執行前備份 `config.json`，並以 `try/finally` 無條件還原。（Claude）
- **使用者持久化設定 `config.json`**：新增 `~/.local/share/ai-cli/config.json`（與 providers.json
  同層），支援 `defaultReasoningEffort` 與 `aliasReasoningEffort`，可持久覆寫原本寫死的
  ultra alias 預設（`claude-ultra`=max / `codex-ultra`=xhigh）。優先序為：呼叫端明確參數 >
  `AI_CLI_DEFAULT_REASONING_EFFORT` 環境變數 > `aliasReasoningEffort` > `defaultReasoningEffort` >
  內建預設。設定檔缺失／格式錯誤一律靜默退回內建值；由設定推導出的預設若該 agent 不支援
  reasoning 或值不在其允許集合，會靜默略過而非丟錯（明確傳入的不合法值仍照舊丟錯）。
  設定檔每次重讀，改檔免重啟。`models` 工具新增 `userConfig` 欄位回報目前生效設定。（Claude）
- **direct-api 的 tool use agent loop**：direct-api 不再只是單次問答，內建
  `read` / `write` / `grep` / `glob` / `bash` / `list_dir` 六個工具的 agent 迴圈，
  讓沒有自家 CLI 的 vendor 模型也能真的動檔案與跑指令。（@codex）
- **gpt-5.6 模型家族**：codex catalog 新增 `gpt-5.6-sol` / `gpt-5.6-terra` / `gpt-5.6-luna`。（@codex）
- **direct-api agent**：移除 OpenCode CLI agent，新增不啟動子程序的 OpenAI-compatible API agent。
  支援 `or-<model>`（OpenRouter）、`ds-<model>`（DashScope）與 providers.json 中的
  `<provider>-<model>`，設定檔位於 `~/.local/share/ai-cli/providers.json`；首次使用時可從
  OpenCode `auth.json` 一次性遷移 API key。direct-api 會輸出 NDJSON streaming events、
  支援 `[image:path]` vision content，並把對話保存到 `workFolder/.tmp/api_sessions/`。（@codex）
- **熔斷器 rate 路徑回歸測試**：新增純邏輯測試腳本 `verify-rate.mjs`，注入固定時鐘餵 33 個不同
  prompt 給已編譯的 `CircuitBreaker`，斷言爆量 rate 門檻（`maxStarts=30`）在第 31 次觸發；
  不啟動任何 AI 子程序，與既有 `verify-breaker.mjs`（測 duplicate 路徑）同性質、互補覆蓋兩條電路。
  此腳本曾協助定位「磁碟 dist 已重編但運行中 server 仍載入過期 in-memory build」的問題。（@claude-code，moerasermax 指示）
- **`test` npm script**：`package.json` 新增 `test`，把純驗證腳本串成正式測試入口，供本地與 CI
  快速防回歸（任一支失敗即中止並回傳非零碼）。本版收斂為四支：`verify-breaker` /
  `verify-rate` / `verify-direct-api` / `verify-alias-config`，全部不打真實 AI 供應商。
  其中 `verify-alias-config.mjs` 會暫時改寫真實的 `~/.local/share/ai-cli/config.json`
  （自帶備份還原），已在 `CONTRIBUTING.md` 標註；`verify-e2e.mjs` 會真的呼叫三家 CLI、
  消耗額度，刻意不納入。（@claude-code，moerasermax 指示）
- **README 新增「alias 重新指向」章節**：補上內建 alias 對照表、`config.json` 的 `aliasModel`
  與 `set_config` 用法、「為什麼免 rebuild 免重啟」的原因、驗證為何從嚴（catch-all 的
  `matchesModel` 會靜默吃掉打錯的 model），以及 antigravity 不吃 `--model`、模型自報名稱
  不可信這兩個已知限制。（Claude）

### 變更
- **ultra alias 的預設指向**：`codex-ultra` 由 `gpt-5.5` 改為 `gpt-5.6-sol`；
  `agy-ultra` / `antigravity-ultra` 由 `agy-default` 改為 `Gemini 3.1 Pro (High)`。
  後者僅影響 `models` 的回報 —— agy CLI 不接受 `--model`，實際模型仍由登入帳號的
  Google AI tier 決定。（Claude，moerasermax 指示）

### 移除
- **OpenCode agent 與 `oc-*` model routing（破壞性）**：`src/agents/opencode.ts` 連同
  `OPENCODE_CLI_NAME` 環境變數與 `oc-` 前綴路由一併移除，改由 direct-api 直接打 vendor API。
  動機是 OpenCode 在大 context 累積後會出現 Qwen tool call 的 doom loop。
  對外影響：原本傳 `oc-<model>` 的呼叫端會失敗（該名稱不再被任何非 fallback agent 認得）。（@codex）
- **`verify-equivalence.mjs`**：它比對的是「新 dist vs 舊 `ai-cli-mcp-patched/` 的 dist」，
  而該路徑早已不存在，任何人跑它都必定 `ERR_MODULE_NOT_FOUND`。等價性驗證的階段性任務已結束，
  留著只會讓「跑一輪全部 `verify-*`」的人踩雷。（Claude）

### 修正
- **`set_config` 的 `__proto__` 與空 map 會靜默假成功**：`readStringMap` 用普通 `{}` 收結果，
  `out['__proto__'] = '<字串>'` 會打到 `Object.prototype` 的 setter 並被無聲丟棄，
  該 key 根本不會成為 own property → 後面的 alias 驗證迴圈掃不到 → 呼叫端拿到「成功」
  但什麼都沒設定。同理 `alias_model: {}` 也能通過「Nothing to change」檢查後空跑一趟。
  改為以 `Object.create(null)` 收集（`__proto__` 會變成正常的 own property 而被 alias 驗證擋下），
  並明確拒絕空 map。這是先前 prototype key 稽核（改用 `hasOwnProperty`）漏掉的同族案例。（Claude）
- **`verify-rate.mjs` 失敗時不會回傳非零 exit code**：它只印一行 `UNEXPECTED` 就正常結束，
  被 `&&` 串在 `npm test` 裡等於 rate 邏輯回歸也測不出來（CHANGELOG 3.1.0 對這支腳本
  「任一支失敗即中止」的描述因此並不成立）。改為失敗時設 `process.exitCode = 1`。（Claude）
- **`npm test` 可能測到過期的 `dist`**：測試載入的是 `dist/`，但 `test` script 不會先編譯，
  只改 `src` 的話會測到舊 build（而 `dist/` 被 gitignore，乾淨 clone 則直接缺模組）。
  新增 `pretest: npm run build`。（Claude）
- **`verify-alias-config.mjs` 的設定檔還原不夠可靠**：還原只寫在正常流程末端，
  任何例外（import / spawn / JSON parse 失敗）都會讓使用者的 `config.json` 停在測試中途狀態；
  原本沒有 `config.json` 的機器跑完會被留下一份測試產物；父目錄不存在時會 `ENOENT`。
  改為 `try/finally` 無條件還原、原檔不存在就刪掉、寫入前建父目錄。
  另把端到端那段改成不沿用使用者的 `baseConfig`，斷言才不會被使用者自己的
  `defaultReasoningEffort` 影響。（Claude）
- **`verify-mcp.mjs` 只檢查 9 個工具**：漏掉 `set_config` 與 `query_usage`，
  輸出還寫死「all 9」。改為檢查全部 11 個。（Claude）
- **`package-lock.json` 的版本停在 3.0.0**：與 `package.json` 不一致，一併同步。（Claude）
- **設定檔快取會漏掉「同一毫秒內的第二次寫入」**：`loadUserConfig()` 原本用 mtime 當快取鍵，
  但 mtime 的解析度不足以區分同一毫秒內的兩次寫入 —— 先讀一次（快取住 mtime M）→ 同一毫秒內
  檔案被改寫（新 mtime 仍是 M）→ 之後會**一路回傳過期設定**，直到有人再動一次這個檔。
  `updateUserConfig()` 只作廢自己這個 process 的快取，擋不到別的 process 或使用者手動編輯。
  改為每次讀檔、以**檔案內容**當快取鍵（設定檔只有幾百 bytes，快取存在的意義只剩省下 JSON 解析）。
  發現經過：把 `verify-alias-config.mjs` 納入 `npm test` 後，它從單獨跑必過變成在測試串裡穩定失敗
  3 項 —— 前面的腳本讓 node 暖機，兩次寫入因此落在同一毫秒。回歸測試用 `utimesSync` 把兩次寫入的
  mtime 直接鎖成同一個值，讓這個競態變成必然而非碰運氣。（Claude）
- **Codex 額度查詢完全失準修復**：`query_usage` 的 codex 一直回傳垃圾值（`percentUsed:100`、`numbers:[1,2,1,2]`）。
  根因有二：(1) 原本沿用通用 `PtyUsageProvider`，固定 1500ms 送 `/status`、6500ms 就 kill；但 codex 啟動會
  boot MCP servers，model 框先閃現真實模型再退回 `loading`，數秒後才穩定，導致 `/status` 被吃掉、面板根本來不及
  渲染就被砍。(2) `parseCodexUsage` 只做寬鬆數字擷取，未解析「5h limit / Weekly limit」面板，也沒處理 codex 的
  **`% left`（剩餘）語意**。改法：新增專屬 `CodexUsageProvider`，以輸出靜止（quiescence）偵測就緒後才送 `/status`、
  面板未出現時依「距上次送出」重試、面板出現後等輸出靜止再擷取，逾時上限放寬至 60s；`parseCodexUsage` 改為結構化解析
  `account/plan/model` 與 `fiveHour/weekly` 的 `{percentRemaining, percentUsed, basis, resetAt}`，同時相容新版
  `% left` 與舊版 `% used`、窄終端 reset 換行、`0% left` 與無方案括號等邊界。另把 settle 的 kill 強化為 Windows
  tree-kill（`taskkill /T /F`），避免 codex fork 出的 MCP server 子程序殘留為 orphan。實測端到端約 7 秒拿到正確
  數據（5h/weekly 剩餘百分比與 reset 時間）。（@claude-code 主導；格式邊界由 @codex-gpt-5.5 提供、程式碼由
  @gemini-3.1-pro 與 @kiro 獨立審查，moerasermax 指示）
- **Qwen tool call 相容性**：direct-api 新增 XML 格式 tool call 的 fallback 解析器，
  處理 Qwen 不照 OpenAI JSON tool call 格式輸出的情況。（@codex）
- **Windows `cmd.exe /s /c` 外層引號**：含空白的 prompt 在 MCP 路徑會被 cmd.exe 重新切詞，
  改為明確的 `/d /s /c` 加引號包裝。（@codex）
- **Windows detached wrapper 的 `shell:true`**：CLI detached 路徑下，含斜線的 model 參數
  （當時的 `oc-*`）會被 shell 重新解讀而壞掉。（@codex）

## [3.1.0] - 2026-05-31

### 新增
- **AI 啟動熔斷器（circuit breaker）**：新增 `src/core/circuit-breaker.ts`，在啟動子程序前偵測
  框架無窮迴圈的兩種特徵——「滑動視窗內爆量啟動（rate）」與「重複送出同一 agent + prompt
  （duplicate）」。觸發後開路冷卻、擋下新啟動並回傳清楚錯誤，冷卻結束自動恢復。目的是避免框架
  bug 造成對 AI 供應商的異常流量，被誤判為共用帳號或濫用而違規。門檻全可由 `AI_CLI_BREAKER_*`
  環境變數調整，預設保守。已接入 `ProcessService`（MCP 路徑）與 `FileProcessService`（CLI 路徑），
  並在 `app/mcp.ts` 的 `run` 工具回傳專屬錯誤訊息。附驗證腳本 `verify-breaker.mjs`。（@moerasermax）
- **`query_usage` MCP 工具**：查詢各 AI CLI（Kiro / Claude / Codex / Antigravity）剩餘額度，
  結果快取 120 秒，可用 `refresh=true` 強制更新；新增 `src/plugins/usage-service.ts`。（@moerasermax）
- **共同維護準則**：新增 `CONTRIBUTING.md` 與本 `CHANGELOG.md`，確立「誰改了什麼要留紀錄」的流程。（@moerasermax）

### 修正
- **claude 長中文 prompt 被截斷**：`src/agents/claude.ts` 將 prompt 從命令列參數 `-p <prompt>`
  改為走 stdin（保留 `-p` 旗標）。Windows 下 claude 是 npm `.CMD` shim，spawn 需 `shell:true`，
  cmd.exe 會對含空白/換行/全形標點的長 prompt 重新切詞並在換行處截斷；比照 codex 走 stdin 即可繞過。（@moerasermax）

## [3.0.0] - 2026-05-30（既有基準）

### 新增
- 自有可控的 ai-cli-mcp 框架，採 registry-based 架構：新增 AI agent 只需新增一個檔案。
  支援 Claude / Codex / Antigravity(agy) / Kiro / Forge / OpenCode，背景 job 管理，
  MCP 與 CLI 雙路徑。

### 修正
- Windows 上優先解析 `.cmd`/`.exe` 而非 extensionless shim。
- 移除已壞掉的 gemini 殘留；usage 外掛路徑改由 `AI_CLI_USAGE_PLUGIN_BIN` 環境變數設定。

[Unreleased]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v7.0.0...HEAD
[7.0.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.9.1...v7.0.0
[6.5.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.4.1...v6.5.0
[6.4.1]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.4.0...v6.4.1
[6.4.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.3.0...v6.4.0
[6.3.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.1.1...v6.3.0
[6.2.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.1.1...3e291fa
[6.1.1]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.1.0...v6.1.1
[6.1.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v6.0.0...v6.1.0
[6.0.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v5.0.0...v6.0.0
[5.0.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v4.1.2...v5.0.0
[4.1.2]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v4.1.1...v4.1.2
[4.1.1]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v4.1.0...v4.1.1
[4.1.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v4.0.0...v4.1.0
[4.0.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v3.1.0...v4.0.0
[3.1.0]: https://github.com/moerasermax/tkflyc-ai-cli/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/moerasermax/tkflyc-ai-cli/releases/tag/v3.0.0

### Windows containment FIX5 稽核修正

- 加嚴人工出口的 PID 重用後代查證；Toolhelp 父鏈允許外部權限鏈尾，但保留已知 worker 拒絕。
- journal 查證單次 15 秒、取鎖總時限 20 秒；status／dashboard 顯示對帳標記，成功接回落盤後清除。kernel 自己的檢查指令維持原有 handle 清理。
- 無視窗 helper／compiler 使用原生持有 handle 與私有 Job 清理逾時子孫，編譯被殺不再誤報成功。加入真實卡住、外部祖先、PID 重用與既有 jobs／PTY 突變保護。
- 完全消失的中介祖先所留孤兒仍為人工出口已知風險，未新增歷史追蹤。

### Windows containment FIX6 稽核修正

- 後代使用 PID＋建立時間識別，補回重用根 PID 的真後代及子樹；無關佔用者仍可排除。
- 不可讀／不同 SID 的 PID 以系統列表建立時間補死亡查證；不可讀祖先繼續上溯，unknown 不放寬。
- 前景 host 先納入私有 Job，增加 Node 外層期限並保留無視窗；compiler 同時讀取診斷輸出，期限放寬至 25 秒。
- 對帳資訊改用 reconciliation 欄位，保留原 reason。加鎖總時限測試自帶程序逾時；補強 Windows durable runner 後援 killed 紀錄及對應突變。
