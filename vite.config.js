import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(projectDir, 'web'),
  base: './',
  server: {
    fs: { allow: [projectDir] },
  },
  build: {
    outDir: path.resolve(projectDir, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
