import { Color } from 'three';

const DURATION = 1.6, PIN_SECONDS = 45;
const palettes = [
  // Sky painting, zenith, mist, clouds, rock, sun, sky bounce, ground bounce, rim.
  ['Morning Gold', 0xfff8e9, 0x387db8, 0xffdfab, 0xfff6e5, 0xfff7eb, 0xffedb9, 0xfff6df, 0xb67a52, 0xffb95c, 1, 0],
  ['High Noon Azure', 0xd2ffff, 0x1762bf, 0xbef6f5, 0xffffff, 0xd5fffe, 0xfffcf0, 0xc6efff, 0x7cc9bf, 0x74ffee, .29, 0],
  ['Sunset Amber', 0xffa17e, 0xae4f71, 0xffae76, 0xffad80, 0xffac83, 0xff944f, 0xffbf92, 0xae4158, 0xff6916, .93, 0],
  ['Starlit Lantern Twilight', 0x6559ac, 0x181344, 0x766ba2, 0x8789ce, 0x7368ac, 0xa99bff, 0x8eaaff, 0x854c77, 0x80bcff, 0, 1],
].map(([name, tint, zenith, mist, cloud, rock, sun, sky, ground, rim, beams, night]) => ({
  name, colors: [tint, zenith, mist, cloud, rock, sun, sky, ground, rim].map(c => new Color(c)), beams, night,
}));

// All shaders and lights read the same mutable values. Capture the actual
// intermediate colours on a second tap, even halfway through a transition.
export function moods(saved = null) {
  let index = saved ?? 0, pin = saved === null ? 0 : PIN_SECONDS;
  const colors = palettes[index].colors.map(c => c.clone()), from = colors.map(c => c.clone());
  const [tint, zenith, mist, cloud, rock, sun, sky, ground, rim] = colors;
  const uniforms = {
    uTime: { value: 0 }, uTint: { value: tint }, uMist: { value: mist }, uZenith: { value: zenith },
    uCloud: { value: cloud }, uRock: { value: rock }, uRim: { value: rim },
    uNight: { value: palettes[index].night }, uBeams: { value: palettes[index].beams },
  };
  let elapsed = DURATION, oldNight = 0, oldBeams = 1;
  function next() {
    for (let i = 0; i < colors.length; i++) from[i].copy(colors[i]);
    oldNight = uniforms.uNight.value;
    oldBeams = uniforms.uBeams.value;
    index = (index + 1) % palettes.length;
    elapsed = 0;
  }
  return {
    uniforms, rock, sun, sky, ground, cloud,
    get name() { return palettes[index].name; },
    get index() { return index; },
    dial() { pin = PIN_SECONDS; next(); },
    clear(total) { if (!pin && total % 3 === 0) next(); },
    update(dt) {
      uniforms.uTime.value += dt;
      pin = Math.max(0, pin - dt);
      if (elapsed === DURATION) return;
      elapsed = Math.min(DURATION, elapsed + dt);
      const t = elapsed / DURATION, k = t * t * (3 - 2 * t), goal = palettes[index];
      for (let i = 0; i < colors.length; i++) colors[i].lerpColors(from[i], goal.colors[i], k);
      uniforms.uNight.value = oldNight + k * (goal.night - oldNight);
      uniforms.uBeams.value = oldBeams + k * (goal.beams - oldBeams);
    },
  };
}
