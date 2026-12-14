import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const webRootDir = path.dirname(fileURLToPath(import.meta.url));

export function resolveViteBasePath(
  mode: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const explicitBase = env.VITE_BASE_PATH?.trim();
  if (explicitBase) {
    const withLeading = explicitBase.startsWith('/') ? explicitBase : `/${explicitBase}`;
    return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
  }
  if (mode === 'github-pages' || env.GITHUB_PAGES === 'true') {
    return '/OIS-Next/';
  }
  return '/';
}

export default defineConfig(({ mode }) => ({
  root: webRootDir,
  base: resolveViteBasePath(mode),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(webRootDir, 'src'),
      '@ois/contracts': path.resolve(webRootDir, '../../packages/contracts/src/index.ts'),
      '@ois/ui': path.resolve(webRootDir, '../../packages/ui/src/index.ts'),
      '@ois/config': path.resolve(webRootDir, '../../packages/config/src/index.ts'),
    },
  },
  build: {
    outDir: path.resolve(webRootDir, '../../dist'),
    emptyOutDir: true,
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
}));
