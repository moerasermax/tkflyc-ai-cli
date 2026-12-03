/**
 * verify-windowless-preference.mjs 的 Windows 子行程情境（模式切換是行程層級，每個情境各開一個行程）。輸出一行 JSON。
 *
 *   node win-windowless-preference.mjs <fallback|config-powershell> <工作目錄>
 *
 * - fallback：輔助程式 spawn 同步丟 EPERM（檔案還在＝被封鎖；不動真的 exe）→ 本次改走 PowerShell host；
 *   之後依序改設定檔／env，回報 windowlessHostModeInfo，以及寫出的刪除紀錄。
 * - config-powershell：設定檔 windowlessHost=powershell → ensureWindowlessRoot／runWindowless 都不可編 exe，
 *   也不可啟動 exe；腳本照樣執行。
 */
import '../../tools/stubs/catalog-test-env.mjs';
import cp from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

delete process.env.AI_CLI_WINDOWLESS_HOST;
const host = await import('../../dist/core/win-job-host.js');
const pref = await import('../../dist/core/windowless-preference.js');
const userConfig = await import('../../dist/core/user-config.js');

const [scenario, dir] = process.argv.slice(2);
const result = { scenario };
const marker = join(dir, `${scenario}-${randomUUID()}.txt`);
const script = join(dir, `${scenario}-${randomUUID()}.ps1`);
writeFileSync(script, `Set-Content -LiteralPath '${marker}' -Value 'ran'\r\nexit 0\r\n`);
const helper = host.windowlessHostPath().target;
const setConfigHost = (value) => userConfig.updateUserConfig((raw) => { if (value === undefined) delete raw.windowlessHost; else raw.windowlessHost = value; });
const info = () => JSON.stringify(host.windowlessHostModeInfo());

const original = cp.spawn;
let helperSpawns = 0, compileBootstraps = 0, rootBootstraps = 0;
cp.spawn = (file, args, options) => {
  if (file === helper) {
    helperSpawns++;
    if (scenario === 'fallback') throw Object.assign(new Error('spawn EPERM'), { code: 'EPERM' });
  }
  if (file === process.execPath && args?.[0] === '-e') {
    const m = /-EncodedCommand['"],\s*"([A-Za-z0-9+/=]+)"/.exec(String(args[1]));
    const decoded = m ? Buffer.from(m[1], 'base64').toString('utf16le') : '';
    if (decoded.includes('$compile=$true')) compileBootstraps++;
    else if (decoded.includes('$compile=$false')) rootBootstraps++;
  }
  return original(file, args, options);
};
syncBuiltinESMExports();
try {
  if (scenario === 'config-powershell') {
    setConfigHost('powershell');
    await host.ensureWindowlessRoot();
  }
  try { await host.runWindowless(script); result.first = 'resolved'; }
  catch (error) { result.first = String(error?.message ?? error); }
  result.ran = existsSync(marker);
  if (scenario === 'fallback') {
    // 同一行程再跑一次：已改走 PowerShell，紀錄不可再累加（每個行程最多記一次）。
    rmSync(marker, { force: true });
    try { await host.runWindowless(script); result.second = 'resolved'; }
    catch (error) { result.second = String(error?.message ?? error); }
    result.afterSecondCount = pref.readWindowlessDeletion()?.count ?? null;
    result.afterFallback = info();
    setConfigHost('compiled');
    result.configCompiled = info();
    setConfigHost('powershell');
    result.configPowershell = info();
    process.env.AI_CLI_WINDOWLESS_HOST = 'powershell';
    result.envPowershell = info();
    // env compiled 是逃生口：fallback 已建立、設定檔又是 powershell，仍回 compiled／env。
    process.env.AI_CLI_WINDOWLESS_HOST = 'compiled';
    result.envCompiled = info();
    // 這時 exe 仍被擋（攔截照樣丟 EPERM）：該次 job 要照常改走 PowerShell 並成功，不可失敗。
    rmSync(marker, { force: true });
    const spawnsBefore = helperSpawns;
    try { await host.runWindowless(script); result.envCompiledRun = 'resolved'; }
    catch (error) { result.envCompiledRun = String(error?.message ?? error); }
    result.envCompiledRan = existsSync(marker);
    result.envCompiledTriedHelper = helperSpawns > spawnsBefore;
    result.envCompiledAfter = info();
    delete process.env.AI_CLI_WINDOWLESS_HOST;
    setConfigHost(undefined);
  }
  const record = pref.readWindowlessDeletion();
  result.record = record ? { count: record.count, kind: record.kind, path: record.path } : null;
  Object.assign(result, { helperSpawns, compileBootstraps, rootBootstraps });
} catch (error) {
  result.error = String(error?.stack ?? error);
} finally {
  cp.spawn = original;
  syncBuiltinESMExports();
  for (const f of [marker, script]) rmSync(f, { force: true });
}
// 不呼叫 process.exit：stdout 是 pipe，讓它自然排空（防毒名稱的 probe 已 unref，不會撐住行程）。
console.log(JSON.stringify(result));
