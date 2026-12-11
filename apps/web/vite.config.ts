import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.HUSTORBIT_API_TARGET || 'http://127.0.0.1:8080';
  const proxy = { '/api': { target, changeOrigin: true } };
  return {
    plugins: [react(), tailwindcss()],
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
