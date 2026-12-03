import { iwsdkDev } from '@iwsdk/vite-plugin-dev';
import { defineConfig } from 'vite';

// Official IWSDK setup (npx @iwsdk/create, 1.2.0). iwsdk.config.json is the
// project authority; the dev plugin adds the IWER emulator in development only.
export default defineConfig({
  plugins: [iwsdkDev()],
  base: './',
  build: { target: 'esnext', sourcemap: true },
  esbuild: { target: 'esnext' },
  resolve: { dedupe: ['three', '@pmndrs/uikit'] },
  optimizeDeps: { exclude: ['@babylonjs/havok'], esbuildOptions: { target: 'esnext' } },
});
