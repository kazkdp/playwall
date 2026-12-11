// Glazed wet-glass skinned hand overlay for Mode 2 (Magic Dip) using IWSDK's AnimatedHand.
// - Follows PlayWall's exact safe cloning contract (`src/play/tools.js`): shares the SDK
//   SkinnedMesh's vertex buffers & skeleton without mutating or disposing SDK-owned resources.
// - Adds a crisp liquid-glass clearcoat + prismatic Fresnel sheen (`NO transmission > 0`) that
//   swells from fingertips to wrist as beads coat the hand in Mode 2, filling any tiny gaps
//   between coated marbles when fingers spread wide, and vanishes cleanly when shaken/clapped off.

import { BufferGeometry, MeshPhysicalMaterial, Color } from '@iwsdk/core';
import { PALETTES } from './palettes.js';
import { MODE_MAGIC_DIP } from './bead-sim.js';

const SIDES = ['left', 'right'];

function attachHandGlaze(model, initialColor, initialRim) {
  let skin = null;
  model?.traverse(o => {
    if (!skin && o.isSkinnedMesh && o.renderOrder !== 999) skin = o;
  });
  if (!skin || !skin.parent) return null;

  const src = skin.geometry;
  const attrs = src?.attributes;
  if (!attrs?.position) return null;

  // Share the SDK's vertex buffers read-only (never modify or dispose them!)
  const geo = new BufferGeometry();
  for (const name in attrs) geo.setAttribute(name, attrs[name]);
  if (src.index) geo.setIndex(src.index);
  geo.boundingSphere = src.boundingSphere;
  geo.boundingBox = src.boundingBox;

  const wd = attrs.wristDist;
  let maxWD = 0.20;
  if (wd) {
    maxWD = 0;
    for (let i = 0; i < wd.count; i++) {
      const v = wd.getX(i);
      if (v > maxWD) maxWD = v;
    }
    if (maxWD < 0.04) maxWD = 0.20;
  }

  const uniforms = {
    uFrom: { value: maxWD + 0.02 },
    uGlazeAlpha: { value: 0.0 },
    uTime: { value: 0.0 },
    uRimCol: { value: initialRim.clone() },
  };

  // Glossy wet-glass clearcoat film (strictly NO transmission > 0!)
  const mat = new MeshPhysicalMaterial({
    color: initialColor.clone(),
    emissive: initialRim.clone(),
    emissiveIntensity: 0.22,
    roughness: 0.07,
    metalness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    if (wd) {
      shader.vertexShader =
        'attribute float wristDist;\nvarying float vGlazeWD;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n  transformed += normal * 0.0018;\n  vGlazeWD = wristDist;',
        );
      shader.fragmentShader =
        'uniform float uFrom;\nuniform float uGlazeAlpha;\nuniform float uTime;\nuniform vec3 uRimCol;\nvarying float vGlazeWD;\n' +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n  if (vGlazeWD < uFrom) discard;\n  float edgeBand = 1.0 - smoothstep(0.0, 0.022, vGlazeWD - uFrom);',
          )
          .replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n' +
              '  float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4);\n' +
              '  float shimmer = 0.65 + 0.35 * sin(uTime * 3.2 + vGlazeWD * 42.0);\n' +
              '  totalEmissiveRadiance += uRimCol * (fres * 0.78 * shimmer + edgeBand * 0.95) * uGlazeAlpha;',
          );
    } else {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  transformed += normal * 0.0018;',
      );
      shader.fragmentShader =
        'uniform float uGlazeAlpha;\nuniform float uTime;\nuniform vec3 uRimCol;\n' +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n' +
            '  float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4);\n' +
            '  totalEmissiveRadiance += uRimCol * fres * 0.85 * uGlazeAlpha;',
        );
    }
  };
  mat.customProgramCacheKey = () => (wd ? 'beads-hand-glaze-wd' : 'beads-hand-glaze');

  const glaze = skin.clone();
  glaze.geometry = geo;
  glaze.material = mat;
  glaze.renderOrder = 2; // Renders seamlessly right alongside coated beads
  glaze.frustumCulled = false;
  glaze.visible = false;
  skin.parent.add(glaze);

  return {
    model,
    glaze,
    mat,
    geo,
    uniforms,
    maxWD,
    hasWD: Boolean(wd),
    amount: 0,
    dispose() {
      glaze.parent?.remove(glaze);
      mat.dispose();
      // Detach all SDK-owned shared attributes before disposing our wrapper BufferGeometry
      for (const name of Object.keys(geo.attributes)) geo.deleteAttribute(name);
      geo.setIndex(null);
      geo.dispose();
    },
  };
}

export function createHandGlaze(world) {
  const handles = [null, null];

  const baseColor = new Color().setRGB(...PALETTES[0].stops[1]);
  const targetBase = baseColor.clone();
  const rimColor = new Color().setRGB(...PALETTES[0].stops[2]);
  const targetRim = rimColor.clone();
  let lastPalette = 0;

  function syncPalette(paletteIdx, dt) {
    if (paletteIdx !== lastPalette && PALETTES[paletteIdx]) {
      lastPalette = paletteIdx;
      const p = PALETTES[paletteIdx];
      targetBase.setRGB(p.stops[1][0], p.stops[1][1], p.stops[1][2]);
      targetRim.setRGB(p.stops[2][0], p.stops[2][1], p.stops[2][2]);
    }
    const k = Math.min(1, dt * 4.5);
    baseColor.lerp(targetBase, k);
    rimColor.lerp(targetRim, k);
  }

  function update(dt, time, mode, tracker, paletteIdx) {
    syncPalette(paletteIdx, dt);

    const handAdapters = world?.input?.xr?.visualAdapters?.hand;
    if (!handAdapters) return;

    const isMagicDip = mode === MODE_MAGIC_DIP;

    for (let s = 0; s < 2; s++) {
      const side = SIDES[s];
      const model = handAdapters[side]?.visual?.model ?? null;
      let h = handles[s];

      // Re-bind if the SDK created or swapped a hand model mid-session
      if (h && h.model !== model) {
        h.dispose();
        handles[s] = null;
        h = null;
      }
      if (!h && model) {
        h = attachHandGlaze(model, baseColor, rimColor);
        handles[s] = h;
      }
      if (!h) continue;

      const slot = tracker.slots[s];
      const targetAmt = isMagicDip && slot.active && slot.coatedCount > 15
        ? Math.min(1.0, slot.coatedCount / 220)
        : 0.0;

      // Fast liquid swell when coating, brisk clean fade when blasted off or leaving Mode 2
      const rate = targetAmt > h.amount ? 6.5 : 8.5;
      h.amount += (targetAmt - h.amount) * Math.min(1, dt * rate);
      if (h.amount < 0.008) h.amount = 0;

      const show = h.amount > 0.01;
      h.glaze.visible = show;
      if (!show) continue;

      h.mat.color.copy(baseColor);
      h.mat.emissive.copy(rimColor);
      h.mat.opacity = 0.54 * h.amount;
      h.uniforms.uGlazeAlpha.value = h.amount;
      h.uniforms.uTime.value = time;
      h.uniforms.uRimCol.value.copy(rimColor);
      if (h.hasWD) {
        // Rolls smoothly from fingertips down to wrist as bead count climbs
        h.uniforms.uFrom.value = (1.0 - h.amount) * (h.maxWD + 0.03) - 0.02;
      }
    }
  }

  function dispose() {
    for (let s = 0; s < 2; s++) {
      if (handles[s]) {
        handles[s].dispose();
        handles[s] = null;
      }
    }
  }

  return { update, dispose };
}
