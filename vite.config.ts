import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: { input: { main: here('./index.html'), v2: here('./v2/index.html'), side: here('./v2/side.html') } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
