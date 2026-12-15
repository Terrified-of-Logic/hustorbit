// 为 Playwright 准备真实运行环境：编译 Go 后端、导入随仓数据、写入种子账号、
// 启动两个真实后端（无模型 / 本地 stub 模型）、stub 模型和前端静态代理服务器。
// 全部进程由 globalSetup 交给 Playwright 在结束时清理，不占用 5173/8080。
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as path from 'node:path';
import {
  API_ORIGIN,
  API_PORT,
  BACKEND_DIR,
  DATA_DIR,
  DIST_DIR,
  E2E_DIR,
  REPO_ROOT,
  RUN_DIR,
  SEED_ACCOUNT,
  STUB_API_ORIGIN,
  STUB_API_PORT,
  STUB_MODEL_ORIGIN,
  STUB_MODEL_PORT,
  STUB_WEB_ORIGIN,
  STUB_WEB_PORT,
  WEB_ORIGIN,
  WEB_PORT,
} from './config';

const EXE = process.platform === 'win32' ? '.exe' : '';
const TMP_DIR = path.join(E2E_DIR, '.tmp');
const BIN_DIR = path.join(RUN_DIR, 'bin');
const DB_DIR = path.join(RUN_DIR, 'db');
const LOGS_DIR = path.join(RUN_DIR, 'logs');
const CONFIG_DIR = path.join(RUN_DIR, 'config');
const WORK_NO_MODEL = path.join(RUN_DIR, 'work', 'no-model');
const WORK_STUB = path.join(RUN_DIR, 'work', 'stub');
const STATE_FILE = path.join(RUN_DIR, 'state.json');
const TEST_RESULTS_DIR = path.join(REPO_ROOT, 'test-results');
const KEEP_ARTIFACTS = process.env.E2E_KEEP_ARTIFACTS === '1';

interface Handle {
  name: string;
  child: ChildProcess;
  logFile: string;
}

const handles: Handle[] = [];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function tail(file: string, lines = 40): string {
  try {
    return fs.readFileSync(file, 'utf8').split(/\r?\n/).slice(-lines).join('\n');
  } catch {
    return '(无日志)';
  }
}

/** 删除本次运行的临时目录；`e2e/.tmp` 为空时一并删掉，避免留下空目录。 */
function removeRunDir(): void {
  fs.rmSync(RUN_DIR, { recursive: true, force: true });
  try {
    if (fs.existsSync(TMP_DIR) && fs.readdirSync(TMP_DIR).length === 0) fs.rmdirSync(TMP_DIR);
  } catch { /* 目录非空或已被删除 */ }
}

/** 子进程环境：去掉宿主机上可能存在的后端配置，保证测试只依赖显式传入的参数。 */
function cleanEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of [
    'PORT', 'HOST', 'DATABASE_PATH', 'AI_CONFIG_PATH', 'JWT_SECRET', 'APP_ENV', 'GIN_MODE',
    'BINGYAN_ENCRYPTION_KEY', 'BINGYAN_BASE_URL', 'READ_TIMEOUT', 'WRITE_TIMEOUT', 'SHUTDOWN_PERIOD',
  ]) {
    delete env[key];
  }
  return env;
}

/** Windows 下 Node 的 spawn 不会按 PATHEXT 查找 go，这里自己解析 PATH 中的可执行文件。 */
function resolveExecutable(name: string): string {
  if (path.isAbsolute(name)) return name;
  const dirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  const extensions = process.platform === 'win32'
    ? (process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)
    : [''];
  for (const dir of dirs) {
    for (const extension of extensions) {
      const lower = name.toLowerCase();
      const candidate = path.join(dir, lower.endsWith(extension.toLowerCase()) ? name : name + extension);
      try {
        if (fs.statSync(candidate).isFile()) return candidate;
      } catch { /* 继续找 */ }
    }
  }
  return name;
}

function runSync(description: string, command: string, args: string[], options: {
  cwd: string;
  env: NodeJS.ProcessEnv;
  input?: string;
  timeoutMs?: number;
  logFile?: string;
}): void {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    env: options.env,
    input: options.input,
    encoding: 'utf8',
    timeout: options.timeoutMs ?? 120_000,
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (options.logFile) {
    const output = `$ ${command} ${args.join(' ')}\n${result.stdout ?? ''}${result.stderr ?? ''}`;
    fs.writeFileSync(options.logFile, output);
  }
  if (result.error) throw new Error(`${description} 无法执行：${result.error.message}`);
  if (result.status !== 0) {
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.split(/\r?\n/).slice(-30).join('\n');
    throw new Error(`${description} 失败（exit ${result.status}）：\n${output}`);
  }
}

function appendLog(file: string, message: string): void {
  try {
    fs.appendFileSync(file, `${new Date().toISOString()} [e2e] ${message}\n`);
  } catch { /* 日志写入失败不影响测试 */ }
}

function spawnServer(name: string, command: string, args: string[], options: {
  cwd: string;
  env: NodeJS.ProcessEnv;
}): Handle {
  const logFile = path.join(LOGS_DIR, `${name}.log`);
  fs.writeFileSync(logFile, '');
  const fd = fs.openSync(logFile, 'a');
  let child: ChildProcess;
  try {
    child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ['ignore', fd, fd],
      windowsHide: true,
    });
  } finally {
    fs.closeSync(fd);
  }
  const handle: Handle = { name, child, logFile };
  handles.push(handle);
  child.on('error', (error) => appendLog(logFile, `spawn error: ${error.message}`));
  return handle;
}

async function stopHandle(handle: Handle): Promise<void> {
  const { child } = handle;
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(killTimer);
      resolve();
    };
    const killTimer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch { /* 已退出 */ }
      setTimeout(finish, 600);
    }, 4000);
    child.once('exit', finish);
    try {
      child.kill('SIGTERM');
    } catch {
      finish();
    }
  });
}

async function stopAll(): Promise<void> {
  for (const handle of [...handles].reverse()) {
    await stopHandle(handle);
  }
  handles.length = 0;
}

async function waitForHttp(url: string, options: { description: string; handle?: Handle; timeoutMs?: number }): Promise<Response> {
  const deadline = Date.now() + (options.timeoutMs ?? 30_000);
  let last = '';
  while (Date.now() < deadline) {
    const child = options.handle?.child;
    if (child && (child.exitCode !== null || child.signalCode !== null)) {
      throw new Error(`${options.description} 提前退出（exit ${child.exitCode ?? child.signalCode}）。日志：\n${tail(options.handle!.logFile)}`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return response;
      last = `HTTP ${response.status}`;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await sleep(150);
  }
  throw new Error(`等待 ${options.description}（${url}）超时：${last}${options.handle ? `\n日志：\n${tail(options.handle.logFile)}` : ''}`);
}

async function assertPortFree(port: number, label: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const server = net.createServer();
    server.once('error', (error: NodeJS.ErrnoException) => {
      server.close();
      reject(new Error(`端口 ${port}（${label}）已被占用，请先停止占用进程，或用 E2E_*_PORT 环境变量换用其它端口。${error.code === 'EADDRINUSE' ? '' : ` ${error.message}`}`));
    });
    server.once('listening', () => server.close(() => resolve()));
    server.listen(port, '127.0.0.1');
  });
}

function persistState(): void {
  const state = {
    startedAt: new Date().toISOString(),
    processes: handles.map((handle) => ({ name: handle.name, pid: handle.child.pid ?? 0 })),
  };
  fs.mkdirSync(RUN_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

/** 清理上一次中断运行可能留下的进程与临时目录。 */
async function cleanupPreviousRun(): Promise<void> {
  if (!fs.existsSync(RUN_DIR)) return;
  try {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as { processes?: { pid?: number; name?: string }[] };
    let killed = 0;
    for (const item of state.processes ?? []) {
      const pid = Number(item.pid);
      if (!Number.isInteger(pid) || pid <= 0) continue;
      try {
        process.kill(pid);
        killed += 1;
      } catch { /* 进程已不存在 */ }
    }
    if (killed) {
      appendLog(path.join(LOGS_DIR, 'setup.log'), `cleaned ${killed} stale process(es) from previous run`);
      await sleep(500);
    }
  } catch { /* 状态文件缺失或损坏 */ }
  removeRunDir();
}

function copyLogs(): void {
  try {
    if (!fs.existsSync(LOGS_DIR)) return;
    const target = path.join(TEST_RESULTS_DIR, 'e2e-logs');
    fs.mkdirSync(target, { recursive: true });
    for (const file of fs.readdirSync(LOGS_DIR)) {
      if (!file.endsWith('.log')) continue;
      fs.copyFileSync(path.join(LOGS_DIR, file), path.join(target, file));
    }
  } catch { /* 日志复制失败不影响测试结果 */ }
}

async function cleanupAfterFailure(): Promise<void> {
  await stopAll();
  copyLogs();
  fs.rmSync(STATE_FILE, { force: true });
  if (!KEEP_ARTIFACTS) removeRunDir();
}

export async function startStack(): Promise<() => Promise<void>> {
  await cleanupPreviousRun();
  for (const [port, label] of [
    [WEB_PORT, '前端（无模型栈）'],
    [STUB_WEB_PORT, '前端（stub 模型栈）'],
    [API_PORT, '后端（无模型）'],
    [STUB_API_PORT, '后端（stub 模型）'],
    [STUB_MODEL_PORT, 'stub 模型'],
  ] as const) {
    await assertPortFree(port, label);
  }
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error(`找不到前端构建产物 ${path.join(DIST_DIR, 'index.html')}，请先运行 pnpm build（pnpm test:e2e 会自动构建）`);
  }
  for (const source of [path.join(DATA_DIR, 'competitions'), path.join(DATA_DIR, 'academic', 'physics-pilot.json'), path.join(DATA_DIR, 'academic', 'majors-pilot.json')]) {
    if (!fs.existsSync(source)) throw new Error(`缺少导入数据：${source}`);
  }

  for (const dir of [BIN_DIR, DB_DIR, LOGS_DIR, CONFIG_DIR, WORK_NO_MODEL, WORK_STUB]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  persistState();

  const baseEnv = cleanEnv();
  const backendBin = path.join(BIN_DIR, `hustorbit-backend${EXE}`);
  const dbNoModel = path.join(DB_DIR, 'no-model.db');
  const dbStub = path.join(DB_DIR, 'stub-model.db');
  const seedEnv = { ...baseEnv, DATABASE_PATH: dbNoModel };

  try {
    // 1. 编译 Go 后端（放到临时目录，不改动仓库里的二进制）。
    runSync('构建 Go 后端', resolveExecutable('go'), ['build', '-o', backendBin, '.'], {
      cwd: BACKEND_DIR,
      env: baseEnv,
      timeoutMs: 240_000,
      logFile: path.join(LOGS_DIR, 'go-build.log'),
    });

    // 2. 导入随仓竞赛与学业数据，并写入种子账号；第二个后端使用同一份初始数据库副本。
    runSync('导入竞赛数据', backendBin, ['import-competitions', path.join(DATA_DIR, 'competitions')], {
      cwd: WORK_NO_MODEL,
      env: seedEnv,
      timeoutMs: 120_000,
      logFile: path.join(LOGS_DIR, 'import-competitions.log'),
    });
    for (const file of ['physics-pilot.json', 'majors-pilot.json']) {
      runSync(`导入学业数据 ${file}`, backendBin, ['import-academic', path.join(DATA_DIR, 'academic', file)], {
        cwd: WORK_NO_MODEL,
        env: seedEnv,
        timeoutMs: 60_000,
        logFile: path.join(LOGS_DIR, `import-${file}.log`),
      });
    }
    runSync('写入种子账号', backendBin, ['create-user', SEED_ACCOUNT.nickname], {
      cwd: WORK_NO_MODEL,
      env: seedEnv,
      input: `${SEED_ACCOUNT.password}\n`,
      timeoutMs: 60_000,
      logFile: path.join(LOGS_DIR, 'seed-account.log'),
    });
    // 干净退出后 WAL 已合并；如仍有 -wal/-shm 一并复制，保证副本一致。
    for (const suffix of ['', '-wal', '-shm']) {
      const from = `${dbNoModel}${suffix}`;
      if (fs.existsSync(from)) fs.copyFileSync(from, `${dbStub}${suffix}`);
    }

    // 3. 给 stub 后端写一份只指向本地模型桩的 AI 配置。
    const aiConfigPath = path.join(CONFIG_DIR, 'ai.stub.json');
    fs.writeFileSync(aiConfigPath, JSON.stringify({
      apiKey: 'e2e-stub-key',
      endpoint: `${STUB_MODEL_ORIGIN}/v1/chat/completions`,
      model: 'e2e-stub-model',
    }, null, 2));

    // 4. 启动本地模型桩。
    const stubModel = spawnServer('stub-model', process.execPath, [path.join(E2E_DIR, 'scripts', 'stub-model.mjs')], {
      cwd: REPO_ROOT,
      env: { ...baseEnv, E2E_STUB_MODEL_PORT: String(STUB_MODEL_PORT) },
    });
    persistState();
    await waitForHttp(`${STUB_MODEL_ORIGIN}/healthz`, { description: 'stub 模型', handle: stubModel });

    // 5. 启动两个真实后端：工作目录里都没有 config/ai.local.json，避免读取本机模型配置。
    const backendEnv = (databasePath: string, port: number, extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv => ({
      ...baseEnv,
      APP_ENV: 'development',
      GIN_MODE: 'release',
      HOST: '127.0.0.1',
      PORT: String(port),
      DATABASE_PATH: databasePath,
      ...extra,
    });
    const backendNoModel = spawnServer('backend-no-model', backendBin, [], {
      cwd: WORK_NO_MODEL,
      env: backendEnv(dbNoModel, API_PORT),
    });
    persistState();
    await waitForHttp(`${API_ORIGIN}/healthz`, { description: '真实后端（无模型）', handle: backendNoModel });

    const backendStub = spawnServer('backend-stub', backendBin, [], {
      cwd: WORK_STUB,
      env: backendEnv(dbStub, STUB_API_PORT, { AI_CONFIG_PATH: aiConfigPath }),
    });
    persistState();
    await waitForHttp(`${STUB_API_ORIGIN}/healthz`, { description: '真实后端（stub 模型）', handle: backendStub });

    // 6. 启动前端静态服务器（生产构建 + /api 代理），两个端口分别指向两个后端。
    const web = spawnServer('web', process.execPath, [path.join(E2E_DIR, 'scripts', 'serve-web.mjs')], {
      cwd: REPO_ROOT,
      env: {
        ...baseEnv,
        E2E_WEB_ROOT: DIST_DIR,
        E2E_WEB_SERVERS: JSON.stringify([
          { port: WEB_PORT, target: API_ORIGIN },
          { port: STUB_WEB_PORT, target: STUB_API_ORIGIN },
        ]),
      },
    });
    persistState();
    await waitForHttp(`${WEB_ORIGIN}/`, { description: '前端（无模型栈）', handle: web });
    await waitForHttp(`${STUB_WEB_ORIGIN}/`, { description: '前端（stub 模型栈）', handle: web });
    for (const origin of [WEB_ORIGIN, STUB_WEB_ORIGIN]) {
      const response = await fetch(`${origin}/api/v1/ping`, { signal: AbortSignal.timeout(5000) });
      const payload = await response.json().catch(() => null) as { message?: string } | null;
      if (!response.ok || payload?.message !== 'pong') {
        throw new Error(`前端代理到后端的健康检查失败：${origin}/api/v1/ping -> HTTP ${response.status} ${JSON.stringify(payload)}`);
      }
    }
    return async () => {
      await stopAll();
      copyLogs();
      fs.rmSync(STATE_FILE, { force: true });
      if (!KEEP_ARTIFACTS) removeRunDir();
    };
  } catch (error) {
    await cleanupAfterFailure();
    throw error;
  }
}

/** 兜底清理：仅当 globalSetup 返回的清理函数没有执行（例如进程被强制终止）时生效。 */
export async function cleanupFromState(): Promise<void> {
  if (!fs.existsSync(STATE_FILE)) return;
  try {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as { processes?: { pid?: number }[] };
    for (const item of state.processes ?? []) {
      const pid = Number(item.pid);
      if (!Number.isInteger(pid) || pid <= 0) continue;
      try { process.kill(pid); } catch { /* 已退出 */ }
    }
    await sleep(500);
  } catch { /* 忽略 */ }
  removeRunDir();
}
