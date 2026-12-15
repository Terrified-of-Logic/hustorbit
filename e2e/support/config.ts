import * as fs from 'node:fs';
import * as path from 'node:path';

/** 允许通过环境变量覆盖端口，避免与本地已占用端口冲突；默认值与开发端口 5173/8080 错开。 */
function port(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? parsed : fallback;
}

function findRepoRoot(): string {
  const candidates = [process.cwd()];
  if (typeof __dirname === 'string') candidates.push(path.resolve(__dirname, '..', '..'));
  return candidates.find((candidate) =>
    fs.existsSync(path.join(candidate, 'src', 'backend', 'go.mod')) &&
    fs.existsSync(path.join(candidate, 'apps', 'web', 'package.json'))) ?? process.cwd();
}

export const REPO_ROOT = findRepoRoot();
export const E2E_DIR = path.join(REPO_ROOT, 'e2e');
export const RUN_DIR = path.join(E2E_DIR, '.tmp', 'run');
export const DIST_DIR = path.join(REPO_ROOT, 'apps', 'web', 'dist');
export const BACKEND_DIR = path.join(REPO_ROOT, 'src', 'backend');
export const DATA_DIR = path.join(REPO_ROOT, 'src', 'data');

/** 真实后端（未配置模型）：验证主链路与无模型降级。 */
export const WEB_PORT = port('E2E_WEB_PORT', 15173);
export const API_PORT = port('E2E_API_PORT', 18080);
/** 真实后端（配置本地 stub 模型）：验证流式回答与失败重试。 */
export const STUB_WEB_PORT = port('E2E_STUB_WEB_PORT', 15174);
export const STUB_API_PORT = port('E2E_STUB_API_PORT', 18081);
/** 本地 OpenAI 兼容模型桩，仅作为模型上游，不替代后端接口。 */
export const STUB_MODEL_PORT = port('E2E_STUB_MODEL_PORT', 18090);

export const WEB_ORIGIN = `http://127.0.0.1:${WEB_PORT}`;
export const STUB_WEB_ORIGIN = `http://127.0.0.1:${STUB_WEB_PORT}`;
export const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;
export const STUB_API_ORIGIN = `http://127.0.0.1:${STUB_API_PORT}`;
export const STUB_MODEL_ORIGIN = `http://127.0.0.1:${STUB_MODEL_PORT}`;

/** 由 global-setup 用后端 CLI 写入临时数据库的种子账号。 */
export const SEED_ACCOUNT = {
  nickname: 'e2e_seed_student',
  password: 'e2e-seed-pass-123',
} as const;
