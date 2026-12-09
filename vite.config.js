import { iwsdkDev } from '@iwsdk/vite-plugin-dev';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// One id per build (the commit on CI). The page compares it with
// version.json on the server to notice that the site was updated since it
// was loaded (src/version.js).
const BUILD_ID = process.env.GITHUB_SHA?.slice(0, 12) || `local-${Date.now()}`;
const versionFile = {
  name: 'playwall-version',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) }); },
};

// Havok for Slingshot Smash only (Kas, 2026-12-09). world.features.physics
// stays false, so IWSDK never registers PhysicsSystem app-wide. But with it
// false the IWSDK build swaps @babylonjs/havok for a stub that throws, so this
// plugin points it back at the real package. Only src/games/slingshot uses
// physics, and that game is lazy-loaded, so Havok's JS and WASM download only
// when its portal opens. The game registers PhysicsSystem itself and
// unregisters it when it closes.
const HAVOK_ES = fileURLToPath(new URL('./node_modules/@babylonjs/havok/lib/esm/HavokPhysics_es.js', import.meta.url));
const lazyHavok = {
  name: 'playwall-lazy-havok',
  enforce: 'pre',
  resolveId(id) {
    if (id === '@babylonjs/havok' || id === 'virtual:iwsdk-disabled-havok') return HAVOK_ES;
  },
};

// Official IWSDK setup (npx @iwsdk/create, 1.2.0). iwsdk.config.json is the
// project authority; the dev plugin adds the IWER emulator in development only.
export default defineConfig({
  plugins: [lazyHavok, iwsdkDev(), versionFile],
  base: './',
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  build: { target: 'esnext', sourcemap: true },
  esbuild: { target: 'esnext' },
  resolve: { dedupe: ['three', '@pmndrs/uikit'] },
  optimizeDeps: { exclude: ['@babylonjs/havok'], esbuildOptions: { target: 'esnext' } },
});
