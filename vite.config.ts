import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  clearScreen: false,
  server: {
    host: '127.0.0.1',
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**', '**/docs/**']
    }
  },
  resolve: {
    alias: {
      '@framework': path.resolve(rootDir, 'src/vendor/cubism-framework/src')
    }
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true
  },
  test: {
    include: ['src/**/*.test.ts']
  }
});
