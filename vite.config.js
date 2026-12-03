import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  base: './',
  build: { target: 'esnext', sourcemap: true, rollupOptions: {
    input: { playwall: fileURLToPath(new URL('./index.html', import.meta.url)), lab: fileURLToPath(new URL('./interaction-lab/index.html', import.meta.url)) }
  } },
  optimizeDeps: { exclude: ['@babylonjs/havok'] },
});
