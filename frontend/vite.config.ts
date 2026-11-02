/// <reference types="vitest" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      host: true,
      // In development the browser calls /api on the Vite server, which forwards it to the API.
      // Same-origin requests mean no CORS configuration is needed.
      proxy: { '/api': env.VITE_PROXY_TARGET ?? 'http://localhost:4100' },
    },
    build: {
      rollupOptions: {
        output: {
          // Split heavy libraries into their own cacheable chunks.
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query'],
            map: ['leaflet', 'react-leaflet'],
            charts: ['recharts'],
            dnd: ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['src/test/setup.ts'],
      css: false,
    },
  };
});
