/**
 * #25 後續（使用者 2026-12-02 決定）：exe 被防毒刪掉時，由呼叫端問使用者要不要固定改用 PowerShell host。
 *
 * 驗：
 *   (a) windowlessHostMode 的來源優先序：env → 設定檔 windowlessHost → 本行程 fallback → 內建 compiled
 *   (b) 刪除紀錄寫入、累加、讀到壞檔不炸
 *   (c) windowlessNotice 只在「有紀錄、設定檔沒選、env 沒強制」時出現；run 每個 server 行程最多一次、doctor 每次
 *   (d) 設定檔選 powershell 時完全不編 exe（Windows 子行程實測）
 *   (e) set_config windowless_host 寫入、拒絕非法值、unset windowlessHost
 *
 * 設定與狀態都由 catalog-test-env 指到 os.tmpdir() 底下的暫存目錄，不碰真實使用者設定。
 */
import '../tools/stubs/catalog-test-env.mjs';
import cp from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

let failed = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || !detail ? '' : ' — ' + detail}`);
  if (!ok) failed++;
}

delete process.env.AI_CLI_WINDOWLESS_HOST;
const host = await import('../dist/core/win-job-host.js');
const pref = await import('../dist/core/windowless-preference.js');
const userConfig = await import('../dist/core/user-config.js');
const { AiCliMcpServer } = await import('../dist/app/mcp.js');

const stateDir = process.env.AI_CLI_STATE_DIR;
const configPath = userConfig.CONFIG_PATH;
check('測試的設定與狀態目錄在暫存區', stateDir.startsWith(tmpdir()) && configPath.startsWith(tmpdir()), `${stateDir} ${configPath}`);
const setConfigHost = (value) => userConfig.updateUserConfig((raw) => { if (value === undefined) delete raw.windowlessHost; else raw.windowlessHost = value; });
const withEnv = (value, fn) => {
  const saved = process.env.AI_CLI_WINDOWLESS_HOST;
  if (value === undefined) delete process.env.AI_CLI_WINDOWLESS_HOST; else process.env.AI_CLI_WINDOWLESS_HOST = value;
  try { return fn(); } finally { if (saved === undefined) delete process.env.AI_CLI_WINDOWLESS_HOST; else process.env.AI_CLI_WINDOWLESS_HOST = saved; }
};
const info = () => JSON.stringify(host.windowlessHostModeInfo());

// ---- (a) 優先序（本行程沒有 fallback）----
{
  check('什麼都沒設 → compiled／default', info() === JSON.stringify({ mode: 'compiled', source: 'default' }), info());
  setConfigHost('powershell');
  check('設定檔 powershell → powershell／config', info() === JSON.stringify({ mode: 'powershell', source: 'config' }), info());
  check('env compiled 蓋過設定檔 powershell → compiled／env', withEnv('compiled', info) === JSON.stringify({ mode: 'compiled', source: 'env' }), withEnv('compiled', info));
  setConfigHost('compiled');
  check('設定檔 compiled → compiled／config', info() === JSON.stringify({ mode: 'compiled', source: 'config' }), info());
  check('env powershell 蓋過設定檔 compiled → powershell／env', withEnv('powershell', info) === JSON.stringify({ mode: 'powershell', source: 'env' }), withEnv('powershell', info));
  check('env 非法值視同未設', withEnv('bogus', info) === JSON.stringify({ mode: 'compiled', source: 'config' }), withEnv('bogus', info));
  writeFileSync(configPath, JSON.stringify({ windowlessHost: 'nonsense', keep: 1 }));
  check('設定檔非法值忽略 → default', info() === JSON.stringify({ mode: 'compiled', source: 'default' }), info());
  setConfigHost(undefined);
  check('設定改完不必重啟就生效（每次呼叫重讀）', host.windowlessHostMode() === 'compiled');
}

// ---- (b) 刪除紀錄 ----
const recordPath = pref.windowlessDeletionPath();
check('紀錄放在 AI_CLI_STATE_DIR', recordPath === join(stateDir, 'windowless-helper-deleted.json'), recordPath);
{
  rmSync(recordPath, { force: true });
  check('沒有紀錄檔 → undefined', pref.readWindowlessDeletion() === undefined);
  const first = pref.recordWindowlessDeletion('C:\\fake\\ai-cli-windowless-host.exe', 'missing', null);
  const second = pref.recordWindowlessDeletion('C:\\fake\\ai-cli-windowless-host.exe', 'blocked', null);
  const read = pref.readWindowlessDeletion();
  check('寫入並累加次數', first?.count === 1 && second?.count === 2 && read?.count === 2 && read.kind === 'blocked' && read.path.endsWith('ai-cli-windowless-host.exe') && !Number.isNaN(Date.parse(read.lastAt)), JSON.stringify(read));
  check('原子寫入不留暫存檔', !readdirSync(stateDir).some((f) => f.endsWith('.tmp')));
  pref.updateWindowlessDeletionAntivirus(['McAfee LiveSafe']);
  check('doctor 查到的防毒名稱補進紀錄', JSON.stringify(pref.readWindowlessDeletion()?.antivirus) === '["McAfee LiveSafe"]');
  const third = pref.recordWindowlessDeletion('C:\\fake\\ai-cli-windowless-host.exe', 'missing', null);
  check('再次記錄沿用已知防毒名稱', third?.count === 3 && JSON.stringify(third.antivirus) === '["McAfee LiveSafe"]', JSON.stringify(third));
  // 非同步 probe：查到就補進紀錄
  rmSync(recordPath, { force: true });
  pref.recordWindowlessDeletion('C:\\fake\\x.exe', 'missing', async () => ['Probe AV']);
  await new Promise((r) => setTimeout(r, 50));
  check('非同步 probe 的結果補進紀錄', JSON.stringify(pref.readWindowlessDeletion()?.antivirus) === '["Probe AV"]', JSON.stringify(pref.readWindowlessDeletion()));
  for (const bad of ['{not json', '[]', '{"count":"x","lastAt":1}', '\u0000\u0001']) {
    writeFileSync(recordPath, bad);
    let threw = false, value;
    try { value = pref.readWindowlessDeletion(); } catch { threw = true; }
    check(`壞檔 ${JSON.stringify(bad)} 讀成沒有紀錄、不丟錯`, !threw && value === undefined);
  }
  writeFileSync(recordPath, '{broken');
  const overBroken = pref.recordWindowlessDeletion('C:\\fake\\x.exe', 'missing', null);
  check('壞檔上再記錄 → 從 1 重新計', overBroken?.count === 1 && pref.readWindowlessDeletion()?.count === 1);
  // 寫不進去（state dir 被同名檔案佔住）也不丟錯
  const savedState = process.env.AI_CLI_STATE_DIR;
  const blocker = join(mkdtempSync(join(tmpdir(), 'ai-cli-wl-block-')), 'file');
  writeFileSync(blocker, 'x');
  process.env.AI_CLI_STATE_DIR = join(blocker, 'state');
  let threw = false, result;
  try { result = pref.recordWindowlessDeletion('C:\\fake\\x.exe', 'missing', null); } catch { threw = true; }
  process.env.AI_CLI_STATE_DIR = savedState;
  check('state dir 不能寫 → 回 undefined、不丟錯', !threw && result === undefined);
  rmSync(join(blocker, '..'), { recursive: true, force: true });
}

// ---- (b 續) 多行程同時記錄不少記（MCP server 與 runner 可能同時偵測到）；鎖的殘留與逾時 ----
{
  rmSync(recordPath, { force: true });
  const prefUrl = new URL('../dist/core/windowless-preference.js', import.meta.url).href;
  const workers = 6, each = 5;
  const code = `const p = await import(${JSON.stringify(prefUrl)}); for (let i = 0; i < ${each}; i++) p.recordWindowlessDeletion('C:/fake/race.exe', 'blocked', null);`;
  const runs = Array.from({ length: workers }, () => new Promise((resolve) => {
    const child = cp.spawn(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env }, stdio: 'ignore', windowsHide: true });
    child.on('exit', resolve); child.on('error', resolve);
  }));
  await Promise.all(runs);
  check(`${workers} 個行程各記 ${each} 次 → 次數不少記`, pref.readWindowlessDeletion()?.count === workers * each, JSON.stringify(pref.readWindowlessDeletion()));
  check('記完不留鎖檔', !readdirSync(stateDir).some((f) => f.endsWith('.lock')));
  // 殘留的舊鎖（持有者已死）→ 回收，照常寫入
  const lockPath = `${recordPath}.lock`;
  writeFileSync(lockPath, '');
  const old = new Date(Date.now() - 60_000); utimesSync(lockPath, old, old);
  const before = pref.readWindowlessDeletion()?.count ?? 0;
  pref.recordWindowlessDeletion('C:/fake/x.exe', 'missing', null);
  check('殘留的舊鎖被回收、照常累加', pref.readWindowlessDeletion()?.count === before + 1 && !existsSync(lockPath));
  // 新鮮的鎖一直不放 → 等到期限後照樣寫入（紀錄不能讓 run 卡住或失敗）
  writeFileSync(lockPath, '');
  const t0 = Date.now();
  const r = pref.recordWindowlessDeletion('C:/fake/x.exe', 'missing', null);
  const waited = Date.now() - t0;
  check('鎖拿不到 → 確實等過（約 0.5 秒）、有上限，之後照樣寫入', r?.count === before + 2 && waited >= 400 && waited < 1500, `waited=${waited} ${JSON.stringify(r)}`);
  check('別人的鎖不被拿走', existsSync(lockPath));
  rmSync(lockPath, { force: true });
  // 持鎖期間鎖被別人換掉（持有過久被回收、對方建立了自己的鎖）→ 釋放時不刪別人的鎖
  pref.withDeletionRecordLock(() => { writeFileSync(lockPath, 'someone-else'); });
  check('釋放時核對 token，不刪別人的鎖', existsSync(lockPath) && readFileSync(lockPath, 'utf-8') === 'someone-else');
  rmSync(lockPath, { force: true });
  pref.withDeletionRecordLock(() => {});
  check('正常釋放會刪掉自己的鎖', !existsSync(lockPath));
}

// ---- 相對的 AI_CLI_STATE_DIR／AI_CLI_CONFIG_DIR：交給 runner／worker 前先釘成絕對路徑 ----
{
  const { buildWorkerEnv } = await import('../dist/core/worker-env.js');
  const saved = { s: process.env.AI_CLI_STATE_DIR, c: process.env.AI_CLI_CONFIG_DIR };
  const restore = () => {
    for (const k of Object.keys(process.env)) if (/^ai_cli_(state|config)_dir$/i.test(k)) delete process.env[k];
    if (saved.s !== undefined) process.env.AI_CLI_STATE_DIR = saved.s;
    if (saved.c !== undefined) process.env.AI_CLI_CONFIG_DIR = saved.c;
  };
  process.env.AI_CLI_STATE_DIR = 'rel-state'; process.env.AI_CLI_CONFIG_DIR = join('.', 'rel-config');
  let env;
  try { env = buildWorkerEnv(); } finally { restore(); }
  check('相對 state／config 目錄 → 以本行程 cwd 解析成絕對路徑', env.AI_CLI_STATE_DIR === resolvePath('rel-state') && env.AI_CLI_CONFIG_DIR === resolvePath('rel-config'), `${env.AI_CLI_STATE_DIR} ${env.AI_CLI_CONFIG_DIR}`);
  check('完整路徑不變、仍標記 worker', buildWorkerEnv().AI_CLI_STATE_DIR === resolvePath(saved.s) && buildWorkerEnv().AI_CLI_WORKER === '1');
  check('buildWorkerEnv 不改動本行程的 env', process.env.AI_CLI_STATE_DIR === saved.s);
  if (process.platform === 'win32') {
    // oo 被 isAbsolute 視為絕對，其實隨磁碟變：要補上本行程的磁碟代號
    process.env.AI_CLI_STATE_DIR = '\\rooted-state';
    try { env = buildWorkerEnv(); } finally { restore(); }
    check('Windows：\\rooted 這種隨磁碟變的寫法也釘成含磁碟的完整路徑', env.AI_CLI_STATE_DIR === resolvePath('\\rooted-state') && /^[A-Za-z]:/.test(env.AI_CLI_STATE_DIR), env.AI_CLI_STATE_DIR);
    // Windows 的環境變數名稱不分大小寫：小寫的 ai_cli_state_dir 也要轉
    delete process.env.AI_CLI_STATE_DIR; process.env.ai_cli_state_dir = 'rel-lower';
    try { env = buildWorkerEnv(); } finally { restore(); }
    const key = Object.keys(env).find((k) => k.toUpperCase() === 'AI_CLI_STATE_DIR');
    check('Windows：小寫的 ai_cli_state_dir 也轉成絕對路徑', !!key && env[key] === resolvePath('rel-lower'), `${key}=${key && env[key]}`);
  }
}

// ---- (c) 通知條件 ----
{
  rmSync(recordPath, { force: true });
  setConfigHost(undefined);
  check('沒有紀錄 → 不通知', pref.windowlessNotice() === null);
  pref.recordWindowlessDeletion('C:\\fake\\ai-cli-windowless-host.exe', 'missing', null);
  const notice = pref.windowlessNotice();
  check('有紀錄＋沒設定＋沒 env → 通知', typeof notice === 'string');
  check('通知明寫要問使用者、不得代為決定', !!notice && notice.includes('QUESTION FOR THE USER') && notice.includes('do not decide this yourself'));
  check('通知帶次數、時間、路徑、防毒、兩個選項', !!notice && notice.includes('1 time(s)') && notice.includes(pref.readWindowlessDeletion().lastAt)
    && notice.includes('C:\\fake\\ai-cli-windowless-host.exe') && notice.includes('Antivirus:')
    && notice.includes('set_config({ windowless_host: "powershell" })') && notice.includes('set_config({ windowless_host: "compiled" })') && notice.includes('2–3 seconds'), notice ?? '');
  check('env 強制 powershell → 不通知', withEnv('powershell', () => pref.windowlessNotice()) === null);
  check('env 強制 compiled → 不通知', withEnv('compiled', () => pref.windowlessNotice()) === null);
  setConfigHost('compiled');
  check('設定檔選 compiled → 不通知', pref.windowlessNotice() === null);
  setConfigHost('powershell');
  check('設定檔選 powershell → 不通知', pref.windowlessNotice() === null);
  setConfigHost(undefined);
  check('unset 之後又會通知', typeof pref.windowlessNotice() === 'string');
  check('通知誠實說明：通常自動備援、啟動中被移除則該次失敗需重送', /falls back to the PowerShell host automatically; if the helper is removed while a job is starting, that job fails and must be resubmitted/.test(pref.windowlessNotice() ?? ''));
  check('最近一次是 missing → 說明該次已自動改走 PowerShell', (pref.windowlessNotice() ?? '').includes('Most recent time: the helper was removed before the job started, so that job automatically used the built-in PowerShell host'));
  pref.recordWindowlessDeletion('C:\\fake\\ai-cli-windowless-host.exe', 'removed-during-launch', null);
  check('removed-during-launch 寫入並讀回', pref.readWindowlessDeletion()?.kind === 'removed-during-launch');
  check('最近一次是啟動中被移除 → 說明該次 job 失敗需重送', (pref.windowlessNotice() ?? '').includes('that job failed and must be resubmitted'), pref.windowlessNotice() ?? '');
  pref.recordWindowlessDeletion('C:\\fake\\ai-cli-windowless-host.exe', 'blocked', null);
  check('最近一次是 blocked → 說明被擋、該次已自動改走', (pref.windowlessNotice() ?? '').includes('the helper was blocked before the job started'));
  rmSync(recordPath, { force: true });
  pref.recordWindowlessDeletion('C:\\fake\\ai-cli-windowless-host.exe', 'missing', null);

  // run：每個 server 行程最多一次；doctor：每次
  const server = new AiCliMcpServer();
  try {
    server.getCliConfigurationError = () => null;
    server.processService.startProcess = async () => ({ pid: 4242, status: 'running' });
    const run = async () => JSON.parse((await server.handleRun({ prompt: 'x', workFolder: tmpdir() })).content[0].text);
    const r1 = await run();
    const r2 = await run();
    check('run 第一次附 windowlessNotice', typeof r1.windowlessNotice === 'string' && r1.windowlessNotice.includes('QUESTION FOR THE USER'), JSON.stringify(r1).slice(0, 300));
    check('run 第二次不再附（同一個 server 行程）', !('windowlessNotice' in r2), JSON.stringify(r2).slice(0, 300));
    const handler = server.server._requestHandlers.get('tools/call');
    const doctor = async () => JSON.parse((await handler({ method: 'tools/call', params: { name: 'doctor', arguments: {} } }, {})).content[0].text);
    if (process.platform === 'win32') {
      const d1 = await doctor();
      const d2 = await doctor();
      check('doctor 每次都附 windowlessNotice', typeof d1.windowlessNotice === 'string' && typeof d2.windowlessNotice === 'string');
      check('doctor windowlessHelper 顯示 modeSource 與 deletions', d1.windowlessHelper?.modeSource === 'default' && d1.windowlessHelper?.deletions?.count === 1, JSON.stringify(d1.windowlessHelper));
      setConfigHost('powershell');
      const d3 = await doctor();
      check('選了之後 doctor 不再附、modeSource=config', !('windowlessNotice' in d3) && d3.windowlessHelper?.mode === 'powershell' && d3.windowlessHelper?.modeSource === 'config', JSON.stringify(d3.windowlessHelper));
      setConfigHost(undefined);
    } else {
      console.log('SKIP doctor windowlessHelper（只在 Windows 回報）');
    }

    // ---- (e) set_config ----
    const setConfig = async (args) => {
      try { return { ok: JSON.parse((await handler({ method: 'tools/call', params: { name: 'set_config', arguments: args } }, {})).content[0].text) }; }
      catch (error) { return { error: String(error?.message ?? error) }; }
    };
    writeFileSync(configPath, JSON.stringify({ myCustomThing: { keep: 'me' } }));
    let res = await setConfig({ windowless_host: 'powershell' });
    let disk = JSON.parse(readFileSync(configPath, 'utf-8'));
    check('set_config windowless_host=powershell 寫入', !res.error && disk.windowlessHost === 'powershell' && disk.myCustomThing?.keep === 'me', JSON.stringify(res.error ?? disk));
    check('set_config 回傳的 userConfig 帶 windowlessHost', res.ok?.userConfig?.windowlessHost === 'powershell', JSON.stringify(res.ok?.userConfig));
    check('立即生效（不重啟）', host.windowlessHostModeInfo().source === 'config' && host.windowlessHostMode() === 'powershell');
    res = await setConfig({ windowless_host: 'Compiled' });
    disk = JSON.parse(readFileSync(configPath, 'utf-8'));
    check('set_config windowless_host=compiled（大小寫不拘）寫入', !res.error && disk.windowlessHost === 'compiled', JSON.stringify(res.error ?? disk));
    res = await setConfig({ windowless_host: 'exe' });
    check('set_config 拒絕非法值', !!res.error && res.error.includes('windowless_host'), JSON.stringify(res));
    res = await setConfig({ windowless_host: 1 });
    check('set_config 拒絕非字串', !!res.error);
    res = await setConfig({ unset: ['windowlessHost'] });
    disk = JSON.parse(readFileSync(configPath, 'utf-8'));
    check('unset windowlessHost 移除欄位、保留其他', !res.error && !('windowlessHost' in disk) && disk.myCustomThing?.keep === 'me', JSON.stringify(res.error ?? disk));
    const tools = await server.server._requestHandlers.get('tools/list')({ method: 'tools/list', params: {} }, {});
    const schema = tools.tools.find((t) => t.name === 'set_config');
    check('set_config schema 有 windowless_host enum', JSON.stringify(schema.inputSchema.properties.windowless_host?.enum) === '["powershell","compiled"]');
    check('set_config 說明寫清楚兩個值與要問使用者', schema.description.includes('"powershell"') && schema.description.includes('"compiled"') && schema.description.includes('question for the user'));
  } finally {
    await server.cleanup();
  }
}

// ---- (a 續) fallback 層 與 (d) powershell 不編譯：Windows 子行程（模式切換是行程層級）----
if (process.platform === 'win32') {
  const fixture = fileURLToPath(new URL('./fixtures/win-windowless-preference.mjs', import.meta.url));
  const work = mkdtempSync(join(tmpdir(), 'ai-cli-wl-pref-'));
  const scenario = (name) => {
    const r = cp.spawnSync(process.execPath, [fixture, name, work], { encoding: 'utf8', timeout: 180000, windowsHide: true, env: { ...process.env } });
    try { return JSON.parse(r.stdout.trim().split(/\r?\n/).pop()); } catch { return { raw: (r.stdout + r.stderr).slice(0, 800) }; }
  };
  try {
    {
      const r = scenario('fallback');
      check('exe 被擋 → 本次改走 PowerShell 並成功', r.first === 'resolved' && r.ran === true, JSON.stringify(r));
      check('之後來源是 fallback', r.afterFallback === JSON.stringify({ mode: 'powershell', source: 'fallback' }), JSON.stringify(r));
      check('設定檔 compiled 時，本行程已確認 exe 用不了仍沿用 PowerShell（不每次重編）', r.configCompiled === JSON.stringify({ mode: 'powershell', source: 'fallback' }), JSON.stringify(r));
      check('設定檔 powershell 優先於 fallback', r.configPowershell === JSON.stringify({ mode: 'powershell', source: 'config' }), JSON.stringify(r));
      check('env 優先於設定檔與 fallback', r.envPowershell === JSON.stringify({ mode: 'powershell', source: 'env' }), JSON.stringify(r));
      check('env compiled＋fallback 已建立＋設定檔 powershell → 仍是 compiled／env', r.envCompiled === JSON.stringify({ mode: 'compiled', source: 'env' }), JSON.stringify(r));
      check('env compiled 時 exe 仍被擋：該次照試 exe、改走 PowerShell 並成功', r.envCompiledRun === 'resolved' && r.envCompiledRan === true && r.envCompiledTriedHelper === true && r.envCompiledAfter === JSON.stringify({ mode: 'compiled', source: 'env' }), JSON.stringify(r));
      check('同一行程第二次 run（exe 仍被擋）不重複記錄', r.afterSecondCount === 1 && r.second === 'resolved', JSON.stringify(r));
      check('偵測到時寫入刪除紀錄（每行程一次）', r.record?.count === 1 && r.record?.kind === 'blocked' && typeof r.record?.path === 'string' && r.record.path.endsWith('ai-cli-windowless-host.exe'), JSON.stringify(r.record));
    }
    {
      const r = scenario('config-powershell');
      check('設定檔 powershell：ensureWindowlessRoot 與 runWindowless 都不編 exe', r.compileBootstraps === 0 && r.helperSpawns === 0 && r.rootBootstraps >= 1, JSON.stringify(r));
      check('設定檔 powershell：腳本照樣執行', r.ran === true && r.first === 'resolved', JSON.stringify(r));
      check('設定檔 powershell：不寫刪除紀錄', r.record === null, JSON.stringify(r));
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
} else {
  console.log('SKIP fallback／不編譯子行程（Windows only）');
}

if (failed) { console.log(`\n${failed} 項失敗`); process.exitCode = 1; }
else console.log('\n全部通過');
