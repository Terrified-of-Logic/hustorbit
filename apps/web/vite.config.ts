import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.HUSTORBIT_API_TARGET || 'http://127.0.0.1:8080';
  const proxy = { '/api': { target, changeOrigin: true } };
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'hustorbit-offline',
        apply: 'build',
        generateBundle(_, bundle) {
          const files = Object.keys(bundle).filter(name => name.startsWith('assets/')).sort();
          const assets = JSON.stringify(files);
          const version = createHash('sha256').update(assets).digest('hex').slice(0, 16);
          const source = readFileSync('sw.js', 'utf8')
            .replace('__ASSETS__', () => assets)
            .replace('__VERSION__', version)
            .replace('__OFFLINE__', () => JSON.stringify(readFileSync('offline.html', 'utf8')));
          this.emitFile({ type: 'asset', fileName: 'sw.js', source });
        },
      },
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    preview: { proxy },
    server: {
      port: 5173,
      proxy,
    },
  };
});
