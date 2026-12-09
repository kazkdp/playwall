#!/usr/bin/env node
/**
 * Native Nano Banana 3 Headless World Asset Pipeline for Slingshot Smash (PlayWall / Quest 3).
 *
 * Connects headlessly to `gemini-nano-banana-3` via the Gemini Interactions API (`v1beta/interactions`)
 * using `process.env.GEMINI_API_KEY` to generate a complete, VRAM-safe, auto-discovered world pack:
 *   - 3 pixel-aligned native RGBA depth layers (`layer0_sky`, `layer1_mid`, `layer2_frame`)
 *   - Camera-space 3D surface normal maps (`layer1_mid_normal`, `layer2_frame_normal`) for dynamic relighting
 *   - Palette-matched seamless painterly fortress textures (`tex_wood`, `tex_stone`)
 *   - Auto-sampled `theme.json` (horizon `fogColor`, `ambientTint`, `showFramingRocks`, `particleStyle`, `gorgeAudio`)
 *   - Stacked `_preview_composite.png` & raw PNG cache under `_nb3_staging/slingshot/<world>/`
 *
 * NOTE: Strictly an offline build-time tool. Never imported or executed at game runtime.
 *
 * Usage:
 *   GEMINI_API_KEY=... node src/games/slingshot/assets/build-world-layers.mjs <input-image-or-"generate:prompt"> <world-name> [--skip-existing]
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MODEL_ID = 'gemini-nano-banana-3';
const DEFAULT_NEUTRAL_NORMAL = { r: 128, g: 128, b: 255 };

const DECOMPOSE_PROMPT = [
  'Decompose the attached 16:9 storybook valley painting into EXACTLY 3 pixel-aligned, full-canvas RGBA PNG layers in order, keeping identical 16:9 framing, horizon line, lighting, brushwork, and scale without cropping, zooming, or re-centering any element.',
  'CRITICAL COMPOSITION RULE: Remove any close-up foreground rock cliffs or stone walls along the left and right edges beside the central bridge clearing so projectiles have wide open valley airspace.',
  '',
  'Output 3 separate full-canvas PNG images in this exact order:',
  '1) Layer 0 (Far Sky — SOLID OPAQUE): Painted sky, glowing cumulus clouds, sunbeams, and distant misty mountain peaks ONLY. Cleanly paint out and inpaint behind all midground hills, waterfalls, windmill, ruins, cottages, bridges, and all foreground trees/branches/rocks.',
  '2) Layer 1 (Midground Valley — TRANSPARENT RGBA): Rolling green hills, distant waterfall, windmill, cliffside ruins, winding stream, and distant cottages with a clean open valley gorge drop-off at the lower center. The sky above the hills MUST be cleanly transparent RGBA, and all close foreground trees, arches, and close left/right rock cliffs MUST be completely removed and cleanly inpainted.',
  '3) Layer 2 (Upper Corner Framing Foliage — TRANSPARENT RGBA): Delicate hanging oak leaves and slender overhanging tree branches STRICTLY confined to the top ~25% left and right corners ONLY. Keep the ENTIRE center, the lower left and right sides, and the entire bottom 75% of the canvas 100% transparent RGBA so no 2D painted rock, arch, or trunk sits close to the center fortress.',
].join('\n');

const FALLBACK_SINGLE_LAYER_PROMPTS = {
  layer0_sky:
    'Using the attached 16:9 painting as exact pixel-aligned reference (same framing, horizon line, lighting, brushwork), output ONLY Layer 0 (Far Sky — SOLID OPAQUE): sky, clouds, sunbeams, and distant misty mountain peaks only, with all midground hills, waterfall, windmill, ruins, and foreground trees/rocks cleanly painted out.',
  layer1_mid:
    'Using the attached 16:9 painting as exact pixel-aligned reference (same framing, horizon line, lighting, brushwork), output ONLY Layer 1 (Midground Valley — TRANSPARENT RGBA): rolling hills, distant waterfall, windmill, ruins, and cottages with an open gorge drop-off at the lower center. Remove all close foreground trees, stone arches, and close left/right foreground cliffs. Make the sky above the hills cleanly transparent RGBA.',
  layer2_frame:
    'Using the attached 16:9 painting as exact pixel-aligned reference (same framing, brushwork, foliage palette), output ONLY Layer 2 (Upper Corner Framing Foliage — TRANSPARENT RGBA): delicate hanging oak leaves and slender overhanging branches STRICTLY confined to the top ~25% left and right corners ONLY. Leave the entire center, lower left/right sides, and bottom 75% 100% transparent RGBA with zero rocks, arches, or trunks.',
};

const NORMAL_MAP_PROMPT = (subjectLabel) => [
  `Generate a pixel-aligned camera-space 3D surface normal map for this painted ${subjectLabel}.`,
  'Strict rules:',
  '- Exact 1:1 pixel alignment with the input image. Zero cropping, scaling, shifting, or stylization drift.',
  '- Standard tangent/camera-space normal encoding: R = +X (facing right), G = +Y (facing up), B = +Z (facing toward camera).',
  '- Every flat/empty background region colored #8080FF in the input MUST remain exact flat #8080FF (rgb(128, 128, 255)).',
  '- Capture clear 3D volumetric form: sunlit hillside slopes, cliff facets, cylindrical windmill tower, stone ruins, and foliage depth clusters so dynamic point lights cast realistic bounce lighting across the painting.',
  '- Pure smooth normal map colors only — NO albedo color, NO text, NO borders, NO ambient occlusion shading.',
].join('\n');

const WOOD_TEXTURE_PROMPT = [
  'Using the attached world sky and midground landscape paintings strictly as art-direction, brushwork, and color-palette references, generate a 1:1 flat-lit, seamlessly tileable hand-painted storybook timber planks texture.',
  '- Horizontal crafted oak/cedar beams with crisp hand-painted wood grain, subtle dark inked bevel seams between planks, and tiny forged nail rivets.',
  '- Even diffuse lighting (NO harsh directional cast shadows, NO perspective tilt, straight orthographic top-down view) so it tiles seamlessly in 3D on wooden fortress beams.',
  '- Match the exact warm watercolor/gouache painterly charm and palette harmony of the reference world.',
].join('\n');

const STONE_TEXTURE_PROMPT = [
  'Using the attached world sky and midground landscape paintings strictly as art-direction, brushwork, and color-palette references, generate a 1:1 flat-lit, seamlessly tileable hand-painted storybook carved masonry stone texture.',
  '- Interlocking dressed ashlar limestone/granite blocks with crisp hand-painted chisel bevels, subtle mossy mortar crevices, and gentle warm/cool tonal stone variation.',
  '- Even diffuse lighting (NO harsh directional cast shadows, NO perspective tilt, straight orthographic front view) so it tiles seamlessly in 3D on stone fortress blocks, bridge dais, and bridge framing piers.',
  '- Match the exact painterly storybook brushwork and color palette of the reference world.',
].join('\n');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function rgbToHex(r, g, b) {
  const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clampByte(r), clampByte(g), clampByte(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/**
 * Calls the Gemini Interactions API (`v1beta/interactions`) with `gemini-nano-banana-3`
 * and extracts all returned image Buffers in chronological order from `model_output` steps.
 */
async function callNanoBanana3(apiKey, {
  input,
  imageSize = '1K',
  aspectRatio = undefined,
  background = undefined,
  thinkingLevel = 'high',
  store = false,
  previousInteractionId = undefined,
  maxRetries = 3,
}) {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required to invoke gemini-nano-banana-3.');
  }
  const responseFormat = {
    type: 'image',
    mime_type: 'image/png',
    image_size: imageSize,
  };
  if (aspectRatio) responseFormat.aspect_ratio = aspectRatio;
  if (background) responseFormat.background = background;

  const payload = {
    model: MODEL_ID,
    input,
    store,
    generation_config: {
      thinking_level: thinkingLevel,
    },
    response_format: responseFormat,
  };
  if (previousInteractionId) {
    payload.previous_interaction_id = previousInteractionId;
  }

  let lastErr = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(`${API_BASE}?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.text();
        const retryable = res.status === 429 || res.status >= 500;
        if (retryable && attempt < maxRetries) {
          console.warn(`  [retry ${attempt}/${maxRetries}] HTTP ${res.status}, waiting ${attempt * 2500}ms...`);
          await sleep(attempt * 2500);
          continue;
        }
        throw new Error(`Interactions API HTTP ${res.status}: ${body}`);
      }
      const interaction = await res.json();
      const images = extractModelOutputImages(interaction);
      if (images.length === 0) {
        throw new Error(`No image blocks found in model_output steps (interaction id=${interaction.id ?? 'unknown'})`);
      }
      return { id: interaction.id, images, raw: interaction };
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && !String(err.message).includes('HTTP 400') && !String(err.message).includes('HTTP 403')) {
        console.warn(`  [retry ${attempt}/${maxRetries}] ${err.message}`);
        await sleep(attempt * 2500);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export function extractModelOutputImages(interaction) {
  const images = [];
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (const step of steps) {
    if (step?.type !== 'model_output') continue;
    const blocks = step.content ?? step.outputs ?? step.parts ?? [];
    for (const block of blocks) {
      if (block?.type === 'image' && block?.data) {
        images.push({
          buffer: Buffer.from(block.data, 'base64'),
          mimeType: block.mime_type || 'image/png',
        });
      }
    }
  }
  if (images.length === 0 && Array.isArray(interaction?.outputs)) {
    for (const block of interaction.outputs) {
      if (block?.type === 'image' && block?.data) {
        images.push({
          buffer: Buffer.from(block.data, 'base64'),
          mimeType: block.mime_type || 'image/png',
        });
      }
    }
  }
  return images;
}

/**
 * Composites a transparent RGBA layer PNG over flat neutral normal blue (#8080FF) in memory
 * so Nano Banana 3 sees exact neutral normal background outside the painted silhouette.
 */
async function compositeOverNeutralNormalBlue(rgbaPngBuf) {
  const meta = await sharp(rgbaPngBuf).metadata();
  const w = meta.width || 1024;
  const h = meta.height || 576;
  return sharp({
    create: {
      width: w,
      height: h,
      channels: 4,
      background: { r: DEFAULT_NEUTRAL_NORMAL.r, g: DEFAULT_NEUTRAL_NORMAL.g, b: DEFAULT_NEUTRAL_NORMAL.b, alpha: 1 },
    },
  })
    .composite([{ input: rgbaPngBuf, blend: 'over' }])
    .png()
    .toBuffer();
}

/**
 * Post-processes a generated normal map with sharp:
 * Locks every pixel where the corresponding RGBA albedo layer has alpha < 8
 * back to exact rgb(128, 128, 255) so transparent edges never produce lighting seams.
 */
export async function maskNormalMapToAlpha(normalBuf, alphaLayerBuf, maxWidth) {
  const alphaMeta = await sharp(alphaLayerBuf).metadata();
  const srcW = alphaMeta.width || 1024;
  const srcH = alphaMeta.height || 576;
  const outW = Math.min(maxWidth, srcW);
  const outH = Math.max(1, Math.round((srcH / srcW) * outW));

  const [alphaRaw, normalRaw] = await Promise.all([
    sharp(alphaLayerBuf)
      .resize(outW, outH, { fit: 'fill', kernel: 'lanczos3' })
      .ensureAlpha()
      .raw()
      .toBuffer(),
    sharp(normalBuf)
      .resize(outW, outH, { fit: 'fill', kernel: 'lanczos3' })
      .removeAlpha()
      .raw()
      .toBuffer(),
  ]);

  const out = Buffer.from(normalRaw);
  const pixelCount = outW * outH;
  for (let p = 0; p < pixelCount; p++) {
    const alpha = alphaRaw[p * 4 + 3];
    if (alpha < 8) {
      const i = p * 3;
      out[i] = DEFAULT_NEUTRAL_NORMAL.r;
      out[i + 1] = DEFAULT_NEUTRAL_NORMAL.g;
      out[i + 2] = DEFAULT_NEUTRAL_NORMAL.b;
    }
  }

  return sharp(out, { raw: { width: outW, height: outH, channels: 3 } });
}

/**
 * Auto-samples `fogColor` (horizon band 50-65% height of layer0_sky) and `ambientTint`
 * (blended upper sky + midground opaque average) using sharp raw pixel inspection.
 */
export async function sampleWorldTheme(layer0Buf, layer1Buf, overrides = {}) {
  const skyW = 256;
  const skyH = 144;
  const skyRaw = await sharp(layer0Buf)
    .resize(skyW, skyH, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer();

  // Sample fogColor from the lower-middle horizon band (~50% to 65% height)
  const fogY0 = Math.floor(skyH * 0.50);
  const fogY1 = Math.floor(skyH * 0.65);
  let fr = 0, fg = 0, fb = 0, fCount = 0;
  for (let y = fogY0; y < fogY1; y++) {
    for (let x = 0; x < skyW; x++) {
      const i = (y * skyW + x) * 3;
      fr += skyRaw[i];
      fg += skyRaw[i + 1];
      fb += skyRaw[i + 2];
      fCount++;
    }
  }
  const fogColor = rgbToHex(fr / Math.max(1, fCount), fg / Math.max(1, fCount), fb / Math.max(1, fCount));

  // Sample upper sky (10% to 45% height) + opaque midground average for ambientTint
  const topY0 = Math.floor(skyH * 0.10);
  const topY1 = Math.floor(skyH * 0.45);
  let sr = 0, sg = 0, sb = 0, sCount = 0;
  for (let y = topY0; y < topY1; y++) {
    for (let x = 0; x < skyW; x++) {
      const i = (y * skyW + x) * 3;
      sr += skyRaw[i];
      sg += skyRaw[i + 1];
      sb += skyRaw[i + 2];
      sCount++;
    }
  }
  sr /= Math.max(1, sCount);
  sg /= Math.max(1, sCount);
  sb /= Math.max(1, sCount);

  let mr = sr, mg = sg, mb = sb;
  if (layer1Buf) {
    const midRaw = await sharp(layer1Buf)
      .resize(skyW, skyH, { fit: 'fill' })
      .ensureAlpha()
      .raw()
      .toBuffer();
    let accR = 0, accG = 0, accB = 0, mCount = 0;
    for (let p = 0; p < skyW * skyH; p++) {
      const i = p * 4;
      if (midRaw[i + 3] >= 128) {
        accR += midRaw[i];
        accG += midRaw[i + 1];
        accB += midRaw[i + 2];
        mCount++;
      }
    }
    if (mCount > 0) {
      mr = accR / mCount;
      mg = accG / mCount;
      mb = accB / mCount;
    }
  }

  const ambientTint = rgbToHex(sr * 0.65 + mr * 0.35, sg * 0.65 + mg * 0.35, sb * 0.65 + mb * 0.35);

  return {
    fogColor,
    ambientTint,
    showFramingRocks: overrides.showFramingRocks ?? true,
    particleStyle: overrides.particleStyle ?? 'pollen',
    gorgeAudio: overrides.gorgeAudio ?? 'splash',
  };
}

/**
 * Writes a stacked `_preview_composite.png` in the staging folder so the 3 decomposed layers
 * can be visually audited in one glance.
 */
async function buildPreviewComposite(layer0Path, layer1Path, layer2Path, outPath) {
  const baseW = 1280;
  const baseH = 720;
  const [l0, l1, l2] = await Promise.all([
    sharp(layer0Path).resize(baseW, baseH, { fit: 'fill' }).removeAlpha().png().toBuffer(),
    sharp(layer1Path).resize(baseW, baseH, { fit: 'fill' }).ensureAlpha().png().toBuffer(),
    sharp(layer2Path).resize(baseW, baseH, { fit: 'fill' }).ensureAlpha().png().toBuffer(),
  ]);
  await sharp(l0)
    .composite([
      { input: l1, blend: 'over' },
      { input: l2, blend: 'over' },
    ])
    .png()
    .toFile(outPath);
}

async function exportWorldPack({ worldId, stageDir, outDir, themeOverrides }) {
  fs.mkdirSync(outDir, { recursive: true });

  const l0Buf = fs.readFileSync(path.join(stageDir, 'layer0_sky.png'));
  const l1Buf = fs.readFileSync(path.join(stageDir, 'layer1_mid.png'));
  const l2Buf = fs.readFileSync(path.join(stageDir, 'layer2_frame.png'));
  const l1NormBuf = fs.readFileSync(path.join(stageDir, 'layer1_mid_normal.png'));
  const l2NormBuf = fs.readFileSync(path.join(stageDir, 'layer2_frame_normal.png'));
  const woodBuf = fs.readFileSync(path.join(stageDir, 'tex_wood.png'));
  const stoneBuf = fs.readFileSync(path.join(stageDir, 'tex_stone.png'));

  const exportsList = [];

  // 1. layer0_sky.webp (max 2048px wide, Q85, opaque)
  const pL0 = path.join(outDir, 'layer0_sky.webp');
  await sharp(l0Buf)
    .resize({ width: 2048, withoutEnlargement: true, kernel: 'lanczos3' })
    .removeAlpha()
    .webp({ quality: 85, effort: 6 })
    .toFile(pL0);
  exportsList.push(pL0);

  // 2. layer1_mid.webp (max 1024px wide, Q85, RGBA)
  const pL1 = path.join(outDir, 'layer1_mid.webp');
  await sharp(l1Buf)
    .resize({ width: 1024, withoutEnlargement: true, kernel: 'lanczos3' })
    .ensureAlpha()
    .webp({ quality: 85, alphaQuality: 92, effort: 6 })
    .toFile(pL1);
  exportsList.push(pL1);

  // 3. layer1_mid_normal.webp (max 1024px wide, Q90, RGB, alpha-masked to #8080FF)
  const pL1N = path.join(outDir, 'layer1_mid_normal.webp');
  const maskedL1N = await maskNormalMapToAlpha(l1NormBuf, l1Buf, 1024);
  await maskedL1N.webp({ quality: 90, effort: 6 }).toFile(pL1N);
  exportsList.push(pL1N);

  // 4. layer2_frame.webp (max 1024px wide, Q85, RGBA)
  const pL2 = path.join(outDir, 'layer2_frame.webp');
  await sharp(l2Buf)
    .resize({ width: 1024, withoutEnlargement: true, kernel: 'lanczos3' })
    .ensureAlpha()
    .webp({ quality: 85, alphaQuality: 92, effort: 6 })
    .toFile(pL2);
  exportsList.push(pL2);

  // 5. layer2_frame_normal.webp (max 512px wide, Q90, RGB, alpha-masked to #8080FF)
  const pL2N = path.join(outDir, 'layer2_frame_normal.webp');
  const maskedL2N = await maskNormalMapToAlpha(l2NormBuf, l2Buf, 512);
  await maskedL2N.webp({ quality: 90, effort: 6 }).toFile(pL2N);
  exportsList.push(pL2N);

  // 6. tex_wood.webp (512x512, Q85, RGB)
  const pWood = path.join(outDir, 'tex_wood.webp');
  await sharp(woodBuf)
    .resize(512, 512, { fit: 'cover', kernel: 'lanczos3' })
    .removeAlpha()
    .webp({ quality: 85, effort: 6 })
    .toFile(pWood);
  exportsList.push(pWood);

  // 7. tex_stone.webp (512x512, Q85, RGB)
  const pStone = path.join(outDir, 'tex_stone.webp');
  await sharp(stoneBuf)
    .resize(512, 512, { fit: 'cover', kernel: 'lanczos3' })
    .removeAlpha()
    .webp({ quality: 85, effort: 6 })
    .toFile(pStone);
  exportsList.push(pStone);

  // 8. Auto-sampled theme.json
  const theme = await sampleWorldTheme(l0Buf, l1Buf, themeOverrides);
  const pTheme = path.join(outDir, 'theme.json');
  fs.writeFileSync(pTheme, JSON.stringify(theme, null, 2) + '\n', 'utf8');

  // 9. Stacked preview composite in staging cache
  const previewPath = path.join(stageDir, '_preview_composite.png');
  await buildPreviewComposite(
    path.join(stageDir, 'layer0_sky.png'),
    path.join(stageDir, 'layer1_mid.png'),
    path.join(stageDir, 'layer2_frame.png'),
    previewPath,
  );

  console.log(`\n[${worldId}] Exported Quest 3 VRAM-safe world pack to ${outDir}:`);
  for (const fp of exportsList) {
    const meta = await sharp(fp).metadata();
    const kb = (fs.statSync(fp).size / 1024).toFixed(1);
    console.log(`  - ${path.basename(fp)}: ${meta.width}x${meta.height} (${meta.channels}ch) — ${kb} KB`);
  }
  console.log(`  - theme.json: ${JSON.stringify(theme)}`);
  console.log(`  - preview composite: ${previewPath}`);
}

async function runWorldPipeline({ apiKey, inputArg, worldId, skipExisting = false, themeOverrides = {} }) {
  const stageDir = path.resolve('_nb3_staging/slingshot', worldId);
  const outDir = path.resolve('src/games/slingshot/assets/worlds', worldId);
  fs.mkdirSync(stageDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });

  // Resolve master input image (file path or "generate:<prompt>")
  let masterPath;
  if (inputArg.startsWith('generate:')) {
    const genPrompt = inputArg.slice('generate:'.length).trim();
    masterPath = path.join(stageDir, 'master.png');
    if (!skipExisting || !fs.existsSync(masterPath)) {
      console.log(`[${worldId}] Step 0: Generating master painting via ${MODEL_ID}...`);
      const res = await callNanoBanana3(apiKey, {
        input: `${genPrompt}. Wide 16:9 storybook watercolor/gouache landscape with an open central valley gorge drop-off and no close foreground cliffs crowding the left or right edges.`,
        imageSize: '2K',
        aspectRatio: '16:9',
        thinkingLevel: 'high',
      });
      fs.writeFileSync(masterPath, res.images[0].buffer);
    } else {
      console.log(`[${worldId}] Step 0: Reusing cached ${masterPath}`);
    }
  } else {
    masterPath = path.resolve(inputArg);
    if (!fs.existsSync(masterPath)) {
      throw new Error(`Input image not found: ${masterPath}`);
    }
  }

  const masterBuf = fs.readFileSync(masterPath);
  const masterExt = path.extname(masterPath).toLowerCase();
  const masterMime = masterExt === '.png' ? 'image/png' : (masterExt === '.webp' ? 'image/webp' : 'image/jpeg');
  const masterB64 = masterBuf.toString('base64');

  const pL0Raw = path.join(stageDir, 'layer0_sky.png');
  const pL1Raw = path.join(stageDir, 'layer1_mid.png');
  const pL2Raw = path.join(stageDir, 'layer2_frame.png');

  // ---- Step 1: Native 3-Layer RGBA Decomposition (1 API Call, background UNSET!) ----
  const allLayersCached = skipExisting && fs.existsSync(pL0Raw) && fs.existsSync(pL1Raw) && fs.existsSync(pL2Raw);
  if (allLayersCached) {
    console.log(`[${worldId}] Step 1: Reusing cached 3 raw layers in ${stageDir}`);
  } else {
    console.log(`[${worldId}] Step 1: Native 3-layer RGBA decomposition via ${MODEL_ID} (2K, thinking_level=high)...`);
    const decomp = await callNanoBanana3(apiKey, {
      input: [
        { type: 'image', data: masterB64, mime_type: masterMime },
        { type: 'text', text: DECOMPOSE_PROMPT },
      ],
      imageSize: '2K',
      aspectRatio: '16:9',
      // CRITICAL GUARDRAIL: Leave background unset so Layer 0 keeps its solid opaque sky!
      thinkingLevel: 'high',
      store: true,
    });

    console.log(`  received ${decomp.images.length} image block(s) from 3-layer decomposition call`);
    const targets = [
      { key: 'layer0_sky', file: pL0Raw, transparent: false },
      { key: 'layer1_mid', file: pL1Raw, transparent: true },
      { key: 'layer2_frame', file: pL2Raw, transparent: true },
    ];

    if (decomp.images.length >= 3) {
      fs.writeFileSync(pL0Raw, decomp.images[0].buffer);
      fs.writeFileSync(pL1Raw, decomp.images[1].buffer);
      fs.writeFileSync(pL2Raw, decomp.images[2].buffer);
    } else {
      // If NB3 emitted fewer than 3 images in one turn, save any returned layers and complete missing ones natively
      for (let i = 0; i < Math.min(decomp.images.length, 3); i++) {
        fs.writeFileSync(targets[i].file, decomp.images[i].buffer);
      }
      for (let i = decomp.images.length; i < 3; i++) {
        const t = targets[i];
        console.log(`  completing ${t.key} via native ${MODEL_ID} call...`);
        const single = await callNanoBanana3(apiKey, {
          input: [
            { type: 'image', data: masterB64, mime_type: masterMime },
            { type: 'text', text: FALLBACK_SINGLE_LAYER_PROMPTS[t.key] },
          ],
          imageSize: '2K',
          aspectRatio: '16:9',
          background: t.transparent ? 'transparent' : undefined,
          thinkingLevel: 'high',
        });
        fs.writeFileSync(t.file, single.images[single.images.length - 1].buffer);
      }
    }

    // Verify Layer 1 & Layer 2 actually have genuine transparent pixels (alpha < 250);
    // if the single-shot multi-layer output returned an opaque sky on Layer 1/2, re-roll that layer cleanly with native background: "transparent"!
    for (const check of [
      { key: 'layer1_mid', file: pL1Raw },
      { key: 'layer2_frame', file: pL2Raw },
    ]) {
      const buf = fs.readFileSync(check.file);
      const { data, info } = await sharp(buf).resize(128, 72, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let transparentPx = 0;
      const totalPx = info.width * info.height;
      for (let p = 0; p < totalPx; p++) {
        if (data[p * 4 + 3] < 240) transparentPx++;
      }
      const transparentRatio = transparentPx / totalPx;
      console.log(`  alpha check ${check.key}: ${(transparentRatio * 100).toFixed(1)}% transparent`);
      if (transparentRatio < 0.12) {
        console.log(`  -> ${check.key} lacked native alpha; requesting dedicated transparent RGBA pass...`);
        const retry = await callNanoBanana3(apiKey, {
          input: [
            { type: 'image', data: masterB64, mime_type: masterMime },
            { type: 'text', text: FALLBACK_SINGLE_LAYER_PROMPTS[check.key] },
          ],
          imageSize: '2K',
          aspectRatio: '16:9',
          background: 'transparent',
          thinkingLevel: 'high',
        });
        fs.writeFileSync(check.file, retry.images[retry.images.length - 1].buffer);
      }
    }
  }

  // ---- Step 2: Camera-Space 3D Surface Normal Maps ----
  const pL1NormRaw = path.join(stageDir, 'layer1_mid_normal.png');
  if (skipExisting && fs.existsSync(pL1NormRaw)) {
    console.log(`[${worldId}] Step 2a: Reusing cached ${pL1NormRaw}`);
  } else {
    console.log(`[${worldId}] Step 2a: Generating camera-space normal map for layer1_mid (1K)...`);
    const compMid = await compositeOverNeutralNormalBlue(fs.readFileSync(pL1Raw));
    const normRes = await callNanoBanana3(apiKey, {
      input: [
        { type: 'image', data: compMid.toString('base64'), mime_type: 'image/png' },
        { type: 'text', text: NORMAL_MAP_PROMPT('midground valley hills, cliffs, waterfall, windmill, and ruins') },
      ],
      imageSize: '1K',
      aspectRatio: '16:9',
      thinkingLevel: 'high',
    });
    fs.writeFileSync(pL1NormRaw, normRes.images[normRes.images.length - 1].buffer);
  }

  const pL2NormRaw = path.join(stageDir, 'layer2_frame_normal.png');
  if (skipExisting && fs.existsSync(pL2NormRaw)) {
    console.log(`[${worldId}] Step 2b: Reusing cached ${pL2NormRaw}`);
  } else {
    console.log(`[${worldId}] Step 2b: Generating camera-space normal map for layer2_frame (1K -> 512px export)...`);
    const compFrame = await compositeOverNeutralNormalBlue(fs.readFileSync(pL2Raw));
    const normRes = await callNanoBanana3(apiKey, {
      input: [
        { type: 'image', data: compFrame.toString('base64'), mime_type: 'image/png' },
        { type: 'text', text: NORMAL_MAP_PROMPT('upper-corner overhanging branches and leaf clusters') },
      ],
      imageSize: '1K',
      aspectRatio: '16:9',
      thinkingLevel: 'high',
    });
    fs.writeFileSync(pL2NormRaw, normRes.images[normRes.images.length - 1].buffer);
  }

  // ---- Step 3: Palette-Matched Seamless Painterly Fortress Textures ----
  const l0RefB64 = (await sharp(fs.readFileSync(pL0Raw)).resize(1024, 576, { fit: 'inside' }).png().toBuffer()).toString('base64');
  const l1RefB64 = (await sharp(fs.readFileSync(pL1Raw)).resize(1024, 576, { fit: 'inside' }).png().toBuffer()).toString('base64');

  const pWoodRaw = path.join(stageDir, 'tex_wood.png');
  if (skipExisting && fs.existsSync(pWoodRaw)) {
    console.log(`[${worldId}] Step 3a: Reusing cached ${pWoodRaw}`);
  } else {
    console.log(`[${worldId}] Step 3a: Generating seamless painterly timber texture (tex_wood.webp)...`);
    const woodRes = await callNanoBanana3(apiKey, {
      input: [
        { type: 'image', data: l0RefB64, mime_type: 'image/png' },
        { type: 'image', data: l1RefB64, mime_type: 'image/png' },
        { type: 'text', text: WOOD_TEXTURE_PROMPT },
      ],
      imageSize: '1K',
      aspectRatio: '1:1',
      thinkingLevel: 'high',
    });
    fs.writeFileSync(pWoodRaw, woodRes.images[woodRes.images.length - 1].buffer);
  }

  const pStoneRaw = path.join(stageDir, 'tex_stone.png');
  if (skipExisting && fs.existsSync(pStoneRaw)) {
    console.log(`[${worldId}] Step 3b: Reusing cached ${pStoneRaw}`);
  } else {
    console.log(`[${worldId}] Step 3b: Generating seamless painterly masonry stone texture (tex_stone.webp)...`);
    const stoneRes = await callNanoBanana3(apiKey, {
      input: [
        { type: 'image', data: l0RefB64, mime_type: 'image/png' },
        { type: 'image', data: l1RefB64, mime_type: 'image/png' },
        { type: 'text', text: STONE_TEXTURE_PROMPT },
      ],
      imageSize: '1K',
      aspectRatio: '1:1',
      thinkingLevel: 'high',
    });
    fs.writeFileSync(pStoneRaw, stoneRes.images[stoneRes.images.length - 1].buffer);
  }

  // ---- Step 4 & 5: Auto-Sampled theme.json + Quest 3 VRAM-Safe WebP Export + Composite Preview ----
  await exportWorldPack({ worldId, stageDir, outDir, themeOverrides });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h') || args.length === 0) {
    console.log(
      'Usage:\n' +
      '  GEMINI_API_KEY=... node src/games/slingshot/assets/build-world-layers.mjs <input-image-or-"generate:prompt"> <world-name> [--skip-existing]\n\n' +
      'Optional theme overrides:\n' +
      '  --rocks=true|false   --particles=pollen|leaves|fireflies|snow|stardust   --audio=splash|echo',
    );
    process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
  }

  const apiKey = process.env.GEMINI_API_KEY || '';
  const skipExisting = args.includes('--skip-existing');
  const readFlag = (prefix) => {
    const f = args.find((a) => a.startsWith(prefix));
    return f ? f.slice(prefix.length) : undefined;
  };
  const rocksFlag = readFlag('--rocks=');
  const themeOverrides = {
    ...(rocksFlag !== undefined ? { showFramingRocks: rocksFlag !== 'false' } : {}),
    ...(readFlag('--particles=') ? { particleStyle: readFlag('--particles=') } : {}),
    ...(readFlag('--audio=') ? { gorgeAudio: readFlag('--audio=') } : {}),
  };

  const positional = args.filter((a) => !a.startsWith('--'));
  const [inputArg, worldId = 'valley'] = positional;
  if (!inputArg) {
    console.error('Error: Missing <input-image-or-"generate:prompt"> argument.');
    process.exit(1);
  }

  await runWorldPipeline({ apiKey, inputArg, worldId, skipExisting, themeOverrides });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
