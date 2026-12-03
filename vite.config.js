import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { target: 'esnext', sourcemap: true },
  optimizeDeps: { exclude: ['@babylonjs/havok'] },
});
