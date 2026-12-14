import { describe, expect, it } from 'vitest';
import { isChunkLoadError } from './AppError';

describe('isChunkLoadError', () => {
  it('识别懒加载 chunk 获取失败', () => {
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: http://127.0.0.1:5173/src/pages/Landing.tsx'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading chunk 12 failed.'))).toBe(true);
  });

  it('普通运行时错误仍交给错误边界重试', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false);
  });
});
