import { cleanupFromState } from './support/stack';

/** 兜底清理：正常路径下 globalSetup 返回的清理函数已终止进程并删除 state.json。 */
export default async function globalTeardown(): Promise<void> {
  await cleanupFromState();
}
