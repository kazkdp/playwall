// Balloon Mania — Procedural 512x256 Equirectangular Studio Softbox + Warm
// Living-Room Reflection Map + GPU PMREMGenerator Pre-Filtering.
//   - equirectTex: sampled directly in the single-draw-call balloon shader
//   - pmremEnvMap: roughness-filtered CubeUV envMap for liquid-gold PBR brass & enamel
import {
  CanvasTexture, EquirectangularReflectionMapping, LinearFilter, SRGBColorSpace,
  PMREMGenerator,
} from '@iwsdk/core';

export function createStudioEnv(renderer = null) {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // 1. Base studio + warm sunlit living-room vertical horizon gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.00, '#fff4dc');
  bg.addColorStop(0.28, '#d9e7f5');
  bg.addColorStop(0.48, '#f0d8b8');
  bg.addColorStop(0.54, '#6e4c36');
  bg.addColorStop(0.76, '#4a3126');
  bg.addColorStop(1.00, '#2a1b18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. Warm studio key glow (front-upper-right) & cool daylight fill (left)
  const keyGlow = ctx.createRadialGradient(w * 0.66, h * 0.28, 8, w * 0.66, h * 0.28, 125);
  keyGlow.addColorStop(0.0, 'rgba(255, 250, 232, 0.92)');
  keyGlow.addColorStop(0.45, 'rgba(255, 232, 185, 0.45)');
  keyGlow.addColorStop(1.0, 'rgba(255, 220, 170, 0.0)');
  ctx.fillStyle = keyGlow;
  ctx.fillRect(0, 0, w, h);

  const fillGlow = ctx.createRadialGradient(w * 0.22, h * 0.34, 8, w * 0.22, h * 0.34, 115);
  fillGlow.addColorStop(0.0, 'rgba(215, 240, 255, 0.85)');
  fillGlow.addColorStop(0.5, 'rgba(165, 210, 255, 0.35)');
  fillGlow.addColorStop(1.0, 'rgba(140, 190, 255, 0.0)');
  ctx.fillStyle = fillGlow;
  ctx.fillRect(0, 0, w, h);

  // 3. Signature Pixar curved studio softbox window panes (2x2 mullions)
  function drawSoftboxWindow(x, y, ww, wh, tint = '#ffffff') {
    ctx.save();
    ctx.shadowColor = tint;
    ctx.shadowBlur = 18;
    ctx.fillStyle = tint;
    const gap = 5;
    const pw = (ww - gap) * 0.5;
    const ph = (wh - gap) * 0.5;
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 2; col++) {
        const px = x + col * (pw + gap);
        const py = y + r * (ph + gap);
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 6);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawSoftboxWindow(w * 0.56, h * 0.14, 108, 68, '#fffdf5');
  drawSoftboxWindow(w * 0.14, h * 0.20, 82, 54, '#e6f5ff');

  // 4. Overhead skylight band + warm horizon rim gleam for crisp brass bevels
  const topBar = ctx.createLinearGradient(0, 8, 0, 28);
  topBar.addColorStop(0, 'rgba(255, 248, 224, 0.95)');
  topBar.addColorStop(1, 'rgba(255, 226, 168, 0.0)');
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 6, w, 24);

  const rimBar = ctx.createLinearGradient(0, h * 0.44, 0, h * 0.53);
  rimBar.addColorStop(0, 'rgba(255, 214, 128, 0.0)');
  rimBar.addColorStop(0.5, 'rgba(255, 224, 152, 0.62)');
  rimBar.addColorStop(1, 'rgba(255, 214, 128, 0.0)');
  ctx.fillStyle = rimBar;
  ctx.fillRect(0, h * 0.44, w, h * 0.10);

  const equirectTex = new CanvasTexture(c);
  equirectTex.mapping = EquirectangularReflectionMapping;
  equirectTex.colorSpace = SRGBColorSpace;
  equirectTex.minFilter = LinearFilter;
  equirectTex.magFilter = LinearFilter;
  equirectTex.needsUpdate = true;

  // Pre-filter through PMREMGenerator for smooth roughness-filtered PBR brass on Quest 3!
  let pmremRT = null;
  let pmremEnvMap = null;
  if (renderer && typeof PMREMGenerator === 'function') {
    try {
      const gen = new PMREMGenerator(renderer);
      gen.compileEquirectangularShader();
      pmremRT = gen.fromEquirectangular(equirectTex);
      pmremEnvMap = pmremRT.texture;
      gen.dispose();
    } catch {
      // Fallback cleanly to scene default IBL if renderer context isn't ready
      pmremEnvMap = null;
    }
  }

  return {
    equirectTex,
    pmremEnvMap,
    dispose() {
      pmremRT?.dispose();
      equirectTex.dispose();
    },
  };
}
