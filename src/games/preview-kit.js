// Small helpers for the live previews inside the portals (each game's
// index.js). Contract for a preview:
// { back(ctx2d, w, h) draws the pod's back wall,
//   build(group, {r, depth}) adds props and returns {update(dt, t)} }.
// group origin: centre of the pod's back wall, z towards the player; keep
// props within r of the centre and between z = 0 and depth. A preview is a
// tiny diorama, not the game: a few meshes and one update, cheap enough for
// every portal at once.
import { MeshStandardMaterial } from '@iwsdk/core';

export const toy = (color, rough = .55) => new MeshStandardMaterial({ color, roughness: rough });
export const wrap = (x, a, b) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a));
export const sky = (g, w, h, top, bottom) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, top); s.addColorStop(1, bottom); g.fillStyle = s; g.fillRect(0, 0, w, h); };
export const stars = (g, w, h, n) => { g.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const x = (i * 97 % w), y = (i * 57 % h), s = (i % 3) + 1; g.globalAlpha = .4 + (i % 5) * .12; g.fillRect(x, y, s, s); } g.globalAlpha = 1; };
