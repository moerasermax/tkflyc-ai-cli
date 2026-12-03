/**
 * #25 後續：windowless host 的「使用者偏好」與「exe 被防毒刪掉的紀錄」。
 *
 * 為什麼要有這支：exe 用不了時改走 PowerShell host 的決定只存在記憶體（win-job-host 的 fallbackMode）。
 * 每個新的 MCP server（每個 session、每次 /mcp 重連）都會重新編譯 exe，防毒每次都再刪、再跳警告。
 * 使用者決定（2026-12-02）：不由 ai-cli 默默永久切換，而是把「被刪過」記到磁碟，
 * 由呼叫端去問使用者要不要固定改用 PowerShell host（set_config windowless_host）。
 *
 * 這裡的所有讀寫都**不得讓 run 失敗**：紀錄讀不到或壞掉＝沒有紀錄；寫入失敗就算了。
 */
import { randomUUID } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { jobStateDir } from './live-jobs.js';
import { loadUserConfig, type UserConfig, type WindowlessHostPreference } from './user-config.js';

export const WINDOWLESS_DELETION_FILE = 'windowless-helper-deleted.json';
export function windowlessDeletionPath(): string { return join(jobStateDir(), WINDOWLESS_DELETION_FILE); }

export type WindowlessDeletionKind = 'missing' | 'blocked' | 'removed-during-launch';
const KINDS: readonly WindowlessDeletionKind[] = ['missing', 'blocked', 'removed-during-launch'];

export interface WindowlessDeletionRecord {
  /** 偵測到 exe 用不了的次數（每個行程最多記一次：切換後同一行程不會再編）。 */
  count: number;
  /** 最近一次偵測時間（ISO）。 */
  lastAt: string;
  /** 被刪（或被擋）的 exe 完整路徑。 */
  path: string;
  /**
   * missing＝檔案不見；blocked＝檔案還在但啟動被拒（這兩種該次 job 已自動改走 PowerShell）；
   * removed-during-launch＝exe 已啟動後才被殺並移除（該次 job 失敗、不重跑，需要重送）。
   */
  kind: WindowlessDeletionKind;
  /** Windows 資訊安全中心登記的防毒產品；null＝查不到或還沒查到。 */
  antivirus: string[] | null;
}

/** 讀刪除紀錄。檔案不在、讀失敗、內容不對 → undefined（當作沒有紀錄），永不丟錯。 */
export function readWindowlessDeletion(): WindowlessDeletionRecord | undefined {
  try {
    let text = readFileSync(windowlessDeletionPath(), 'utf-8');
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    const raw = JSON.parse(text) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const count = typeof raw.count === 'number' && Number.isFinite(raw.count) && raw.count > 0 ? Math.floor(raw.count) : undefined;
    if (count === undefined || typeof raw.lastAt !== 'string' || typeof raw.path !== 'string') return undefined;
    const antivirus = Array.isArray(raw.antivirus) && raw.antivirus.every((v) => typeof v === 'string') ? raw.antivirus as string[] : null;
    return { count, lastAt: raw.lastAt, path: raw.path, kind: KINDS.includes(raw.kind as WindowlessDeletionKind) ? raw.kind as WindowlessDeletionKind : 'missing', antivirus };
  } catch { return undefined; }
}

/** 原子寫入（暫存檔＋rename）。失敗只吞掉，不影響 run。 */
function writeRecord(record: WindowlessDeletionRecord): boolean {
  const target = windowlessDeletionPath();
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  try {
    mkdirSync(jobStateDir(), { recursive: true });
    writeFileSync(tmp, `${JSON.stringify(record, null, 2)}\n`, 'utf-8');
    renameSync(tmp, target);
    return true;
  } catch {
    try { rmSync(tmp, { force: true }); } catch { /* 清不掉就算了 */ }
    return false;
  }
}

/** 鎖檔：MCP server 與 runner 可能同時記錄，讀出→加一→寫回 要整段互斥，否則會少記一次或把新紀錄蓋回舊的。 */
const LOCK_WAIT_MS = 500, LOCK_STALE_MS = 5_000, LOCK_POLL_MS = 20;
function sleepSync(ms: number): void { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function readLockToken(path: string): string | undefined {
  try { return readFileSync(path, 'utf-8'); } catch { return undefined; }
}

/**
 * 回收過期的鎖，而且只回收「判定時看到的那一把」：先原子改名到自己專屬的名字，再核對內容；
 * 若改名搬走的其實是別人剛建立的新鎖（判定與改名之間被換掉），原樣放回。
 */
function reclaimStaleLock(lock: string, staleToken: string | undefined, token: string): void {
  const moved = `${lock}.${token}.stale`;
  try { renameSync(lock, moved); } catch { return; }
  if (readLockToken(moved) === staleToken) { try { rmSync(moved, { force: true }); } catch { /* ignore */ } return; }
  try { if (!existsSync(lock)) renameSync(moved, lock); else rmSync(moved, { force: true }); } catch { /* ignore */ }
}

/**
 * 在鎖內執行 read-modify-write。拿不到鎖（逾時、權限）時照樣執行：這只是紀錄，不能為了它讓 run 失敗或卡住。
 * 鎖檔內容是持有者專屬的 token：釋放時只刪自己的鎖（持有過久被別人回收後，不會反過來刪掉別人的）。
 * 超過 LOCK_STALE_MS 的鎖視為持有者已死，回收。每輪失敗都會睡 LOCK_POLL_MS，不忙等。
 */
export function withDeletionRecordLock<T>(fn: () => T, waitMs: number = LOCK_WAIT_MS): T {
  const lock = `${windowlessDeletionPath()}.lock`;
  const token = `${process.pid}-${randomUUID()}`;
  let held = false;
  const deadline = Date.now() + waitMs;
  try { mkdirSync(jobStateDir(), { recursive: true }); } catch { /* 下面 open 會再失敗，照樣不鎖執行 */ }
  for (;;) {
    try {
      const fd = openSync(lock, 'wx');
      try { writeSync(fd, token); held = true; }
      catch { try { rmSync(lock, { force: true }); } catch { /* 留下的空鎖會在 LOCK_STALE_MS 後被回收 */ } }
      finally { closeSync(fd); }
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') break;
      try {
        const staleToken = readLockToken(lock);
        if (Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS) reclaimStaleLock(lock, staleToken, token);
      } catch { /* 鎖剛好被放掉或讀不到：下一輪再試 */ }
      if (Date.now() >= deadline) break;
      sleepSync(LOCK_POLL_MS);
    }
  }
  try { return fn(); } finally {
    if (held && readLockToken(lock) === token) { try { rmSync(lock, { force: true }); } catch { /* ignore */ } }
  }
}

/**
 * 記下「這個行程偵測到 exe 用不了」。次數累加、時間與路徑更新；防毒名稱沿用舊紀錄，
 * 另外非同步（不擋呼叫端、不讓行程為它多活）查一次，查到就補進紀錄。
 * 測試可以把 probe 換掉（傳 null 表示不查）。
 */
export function recordWindowlessDeletion(
  path: string,
  kind: WindowlessDeletionKind,
  probe: (() => Promise<string[] | null>) | null = defaultAntivirusProbe,
): WindowlessDeletionRecord | undefined {
  try {
    const record = withDeletionRecordLock(() => {
      const previous = readWindowlessDeletion();
      const next: WindowlessDeletionRecord = {
        count: (previous?.count ?? 0) + 1,
        lastAt: new Date().toISOString(),
        path,
        kind,
        antivirus: previous?.antivirus ?? null,
      };
      return writeRecord(next) ? next : undefined;
    });
    if (!record) return undefined;
    if (probe) {
      probe().then((antivirus) => {
        if (antivirus) updateWindowlessDeletionAntivirus(antivirus);
      }, () => { /* 查不到就算了 */ });
    }
    return record;
  } catch { return undefined; }
}

/** doctor 查到防毒時順手補進紀錄（紀錄存在才補）。 */
export function updateWindowlessDeletionAntivirus(antivirus: string[] | null | undefined): void {
  if (!antivirus || antivirus.length === 0) return;
  try {
    withDeletionRecordLock(() => {
      // 鎖內重讀：只改 antivirus 欄位，不把別的行程剛寫的次數／時間蓋回舊值。
      const current = readWindowlessDeletion();
      if (current && JSON.stringify(current.antivirus) !== JSON.stringify(antivirus)) writeRecord({ ...current, antivirus });
    });
  } catch { /* 只是補欄位 */ }
}

function defaultAntivirusProbe(): Promise<string[] | null> {
  if (process.platform !== 'win32') return Promise.resolve(null);
  // 動態載入：doctor 靜態依賴 win-job-host，避免載入期循環；unref 讓 runner 等短命行程不必等它。
  return import('./doctor.js').then((doctor) => doctor.listAntivirusProductsAsync({ unref: true }));
}

/** 生效模式的來源：env＝AI_CLI_WINDOWLESS_HOST；config＝設定檔 windowlessHost；fallback＝本行程 exe 用不了；default＝內建。 */
export type WindowlessHostSource = 'env' | 'config' | 'fallback' | 'default';

export function envWindowlessHost(): WindowlessHostPreference | undefined {
  const value = process.env.AI_CLI_WINDOWLESS_HOST?.trim().toLowerCase();
  return value === 'powershell' || value === 'compiled' ? value : undefined;
}

export function configWindowlessHost(config: UserConfig = safeLoadConfig()): WindowlessHostPreference | undefined {
  return config.windowlessHost;
}

function safeLoadConfig(): UserConfig {
  try { return loadUserConfig(); } catch { return {}; }
}

/**
 * 要不要問使用者：有刪除紀錄、設定檔沒有 windowlessHost、環境變數沒有強制。
 * 回傳給呼叫端 agent 的文字明寫「這是要問使用者的問題，不得代為決定」。
 */
export function windowlessNotice(): string | null {
  // 不看平台：紀錄只會在 Windows 寫出，其他平台自然沒有紀錄。
  if (envWindowlessHost() || configWindowlessHost()) return null;
  const record = readWindowlessDeletion();
  if (!record) return null;
  const antivirus = record.antivirus && record.antivirus.length > 0 ? record.antivirus.join(', ') : 'unknown (run doctor to detect)';
  return [
    'QUESTION FOR THE USER — do not decide this yourself; ask the user and apply only their answer.',
    `ai-cli's compiled windowless helper was blocked or removed by security software ${record.count} time(s); most recently at ${record.lastAt}.`,
    `Path: ${record.path}. Antivirus: ${antivirus}.`,
    record.kind === 'removed-during-launch'
      ? 'Most recent time: the helper was removed while it was starting a job, so that job failed and must be resubmitted; later jobs on that server used the built-in PowerShell host.'
      : `Most recent time: the helper was ${record.kind === 'blocked' ? 'blocked' : 'removed'} before the job started, so that job automatically used the built-in PowerShell host instead.`,
    'Usually the affected job falls back to the PowerShell host automatically; if the helper is removed while a job is starting, that job fails and must be resubmitted. Every new ai-cli server rebuilds the helper, so the antivirus keeps removing it and showing warnings.',
    'Option 1: set_config({ windowless_host: "powershell" }) — never build the helper again; the antivirus stops warning; each job starts about 2–3 seconds slower.',
    'Option 2: set_config({ windowless_host: "compiled" }) — keep building the helper (e.g. after allowing it in the antivirus); if it is removed again the job still falls back for that run, and ai-cli stops asking.',
  ].join('\n');
}
