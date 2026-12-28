// Continuous wave definitions for Coconut Shy.
// Pure (no three.js). Every wave keeps all 5 coconuts on turned-wood posts
// across the single readable depth lane while introducing playful variety
// from Wave 2 onward: tin helmets, golden crowns, staggered post heights,
// gently bobbing posts, and a slow horizontal swaying rack.
import { POST_COUNT, clamp } from './layout.js';

export function seeded(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// Build the 5-post layout for 0-based wave index `waveIndex`.
// Returns { wave, rackSwayAmp, rackSwayFreq, posts: [{ index, kind, helmet, yOff, bobAmp, bobFreq, bobPhase }] }
export function buildWave(waveIndex, { maxStagger = 0.055, maxSway = 0.085, rng = null } = {}) {
  const w = Math.max(0, Math.floor(waveIndex));
  const r = rng ?? seeded(101 + w * 37);
  const st = clamp(maxStagger, 0.015, 0.07);
  const sw = clamp(maxSway, 0.025, 0.11);

  const posts = Array.from({ length: POST_COUNT }, (_, i) => ({
    index: i,
    kind: 'normal',    // 'normal' | 'gold'
    helmet: false,     // starts wearing striped tin helmet (2 hits)
    yOff: 0,           // static vertical stagger relative to lane.y
    bobAmp: 0,         // gentle vertical bobbing amplitude (m)
    bobFreq: 0,        // rad/s
    bobPhase: i * 1.35,
  }));

  let rackSwayAmp = 0;
  let rackSwayFreq = 0;

  if (w === 0) {
    // Wave 1: 5 classic coconuts, level row, stationary — instant 2-second clarity.
    return { wave: 1, rackSwayAmp: 0, rackSwayFreq: 0, posts };
  }

  if (w === 1) {
    // Wave 2: Introduces Helmet Coconut + Golden Crown Coconut + gentle arch stagger!
    posts[1].helmet = true;
    posts[3].kind = 'gold';
    const arch = [-0.55, 0.35, 0.75, 0.35, -0.55];
    for (let i = 0; i < POST_COUNT; i++) posts[i].yOff = arch[i] * st;
    return { wave: 2, rackSwayAmp: 0, rackSwayFreq: 0, posts };
  }

  if (w === 2) {
    // Wave 3: Staggered zigzag heights + 1 gently bobbing center post + Helmet + Gold.
    posts[0].helmet = true;
    posts[2].kind = 'gold';
    posts[2].bobAmp = st * 0.72;
    posts[2].bobFreq = 1.65;
    const zig = [-0.7, 0.55, 0.0, 0.55, -0.7];
    for (let i = 0; i < POST_COUNT; i++) posts[i].yOff = zig[i] * st;
    return { wave: 3, rackSwayAmp: 0, rackSwayFreq: 0, posts };
  }

  if (w === 3) {
    // Wave 4: 2 Helmets + 1 Golden Crown + 2 gently bobbing posts (opposite phases).
    posts[1].helmet = true;
    posts[3].helmet = true;
    posts[2].kind = 'gold';
    posts[1].bobAmp = st * 0.68;
    posts[1].bobFreq = 1.75;
    posts[1].bobPhase = 0;
    posts[3].bobAmp = st * 0.68;
    posts[3].bobFreq = 1.75;
    posts[3].bobPhase = Math.PI;
    const steps = [-0.6, 0.15, 0.85, 0.15, -0.6];
    for (let i = 0; i < POST_COUNT; i++) posts[i].yOff = steps[i] * st;
    return { wave: 4, rackSwayAmp: 0, rackSwayFreq: 0, posts };
  }

  if (w === 4) {
    // Wave 5: Slow horizontal swaying rack + staggered heights + Helmet + Gold.
    rackSwayAmp = sw * 0.78;
    rackSwayFreq = 0.88;
    posts[2].helmet = true;
    posts[4].kind = 'gold';
    const slope = [-0.65, -0.25, 0.25, 0.6, -0.1];
    for (let i = 0; i < POST_COUNT; i++) posts[i].yOff = slope[i] * st;
    return { wave: 5, rackSwayAmp, rackSwayFreq, posts };
  }

  // Wave 6+: Playful cycling mix staying in the same crisp depth lane.
  const pattern = (w - 5) % 4;
  const pickIdx = (exclude = -1) => {
    let idx = Math.floor(r() * POST_COUNT);
    if (idx === exclude) idx = (idx + 2) % POST_COUNT;
    return idx;
  };

  const goldIdx = pickIdx();
  posts[goldIdx].kind = 'gold';
  const helm1 = pickIdx(goldIdx);
  posts[helm1].helmet = true;
  if (w >= 6 && pattern !== 1) {
    const helm2 = (helm1 + 2) % POST_COUNT;
    if (helm2 !== goldIdx) posts[helm2].helmet = true;
  }

  // Height stagger shapes.
  const shapes = [
    [-0.75, 0.45, -0.35, 0.45, -0.75],
    [0.65, -0.5, 0.75, -0.5, 0.65],
    [-0.7, -0.25, 0.35, 0.75, 0.1],
    [0.15, 0.7, -0.45, 0.7, 0.15],
  ];
  const sh = shapes[pattern];
  for (let i = 0; i < POST_COUNT; i++) posts[i].yOff = sh[i] * st;

  if (pattern === 0 || pattern === 2) {
    // Slow horizontal swaying rack.
    rackSwayAmp = sw * (0.72 + 0.18 * (pattern === 2 ? 1 : 0));
    rackSwayFreq = 0.85 + Math.min(0.32, (w - 5) * 0.04);
  }
  if (pattern === 1 || pattern === 2 || pattern === 3) {
    // 1–2 gently bobbing posts.
    const b1 = pattern === 1 ? 2 : 1;
    posts[b1].bobAmp = st * 0.72;
    posts[b1].bobFreq = 1.65 + (pattern === 3 ? 0.25 : 0);
    posts[b1].bobPhase = 0;
    if (pattern !== 2) {
      const b2 = pattern === 1 ? 0 : 3;
      posts[b2].bobAmp = st * 0.66;
      posts[b2].bobFreq = 1.65;
      posts[b2].bobPhase = Math.PI * 0.85;
    }
  }

  return { wave: w + 1, rackSwayAmp, rackSwayFreq, posts };
}
