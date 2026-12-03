import { resolve } from 'node:path';

/** ai-cli 自己的目錄設定：子行程（runner、vendor CLI）cwd 不同，相對值會指到別處。 */
const AI_CLI_DIR_VARS = ['AI_CLI_STATE_DIR', 'AI_CLI_CONFIG_DIR'] as const;

/**
 * vendor CLI 子行程環境：保留呼叫端環境，標記這個 CLI 是 ai-cli 啟動的。
 * SessionStart hook 可據此注入 worker 政策，避免把主導者派工規則套到 worker。
 * AI_CLI_STATE_DIR／AI_CLI_CONFIG_DIR 若是相對路徑，以本行程的 cwd 解析成絕對路徑再交下去：
 * runner 的 cwd 是安裝根目錄、worker 的 cwd 是 workFolder，沿用相對值會讓 set_config 寫的偏好、
 * runner 寫的刪除紀錄與 MCP／doctor 讀的位置分家。
 */
export function buildWorkerEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, AI_CLI_WORKER: '1' };
  // Windows 的環境變數名稱不分大小寫（process.env 查得到 ai_cli_state_dir），展開成一般物件後要自己比。
  const win = process.platform === 'win32';
  for (const key of Object.keys(env)) {
    const name = win ? key.toUpperCase() : key;
    if (!(AI_CLI_DIR_VARS as readonly string[]).includes(name)) continue;
    const value = env[key];
    // 一律 resolve（對已是完整路徑的值是冪等的）：Windows 的 \foo、D:foo 被 isAbsolute 視為絕對，其實仍隨磁碟／cwd 變。
    if (value) env[key] = resolve(value);
  }
  return env;
}

/** 穩定識別碼也供驗收器辨識機制拒絕；只檢查 ai-cli 自己的環境。 */
export const NESTED_DISPATCH_ERROR = 'AI_CLI_NESTED_DISPATCH_BLOCKED: 此行程是 ai-cli 派出的 worker（AI_CLI_WORKER=1），禁止再派工以免遞迴；派工內容應由你自己完成。只有確定需要巢狀派工時，才設定 AI_CLI_ALLOW_NESTED=1 解除限制。';

/** 派工與接管共用同一個判斷：標記為 worker、且沒有明示解除巢狀限制。 */
export function isNestedWorker(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.AI_CLI_WORKER === '1' && env.AI_CLI_ALLOW_NESTED !== '1';
}

export function assertCanStartJob(env: NodeJS.ProcessEnv = process.env): void {
  if (isNestedWorker(env)) {
    throw new Error(NESTED_DISPATCH_ERROR);
  }
}
