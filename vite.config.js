import { iwsdkDev } from '@iwsdk/vite-plugin-dev';
import { defineConfig } from 'vite';

// One id per build (the commit on CI). The page compares it with
// version.json on the server to notice that the site was updated since it
// was loaded (src/version.js).
const BUILD_ID = process.env.GITHUB_SHA?.slice(0, 12) || `local-${Date.now()}`;
const versionFile = {
  name: 'playwall-version',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) }); },
};

// Official IWSDK setup (npx @iwsdk/create, 1.2.0). iwsdk.config.json is the
// project authority; the dev plugin adds the IWER emulator in development only.
export default defineConfig({
  plugins: [iwsdkDev(), versionFile],
  base: './',
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  build: { target: 'esnext', sourcemap: true },
  esbuild: { target: 'esnext' },
  resolve: { dedupe: ['three', '@pmndrs/uikit'] },
  optimizeDeps: { exclude: ['@babylonjs/havok'], esbuildOptions: { target: 'esnext' } },
});
