import { Color } from 'three';

const DURATION = 1.6, PIN_SECONDS = 45;
const palettes = [
  // Name, zenith, horizon, sun, sky bounce, ground bounce, rim, night.
  ['Breakfast Bright', 0x4fb8ff, 0xfff1c9, 0xfff3d6, 0xdff3ff, 0xffc98f, 0xfff0b0, 0],
  ['Bubblegum Pop', 0xff7fd0, 0xffe2f4, 0xffe9f6, 0xffd2f0, 0xa9e8ff, 0xff9be0, 0],
  ['Sunset Syrup', 0x9a3f8f, 0xffa65a, 0xffc07a, 0xffb48a, 0x9b4a6c, 0xff7a2a, .35],
  ['Neon Disco Night', 0x1a0b46, 0x5a1d8c, 0xb7a4ff, 0x7a7cff, 0xff4fbf, 0x48fff0, 1],
].map(([name, zenith, horizon, sun, sky, ground, rim, night]) => ({
  name, colors: [zenith, horizon, sun, sky, ground, rim].map(c => new Color(c)), night,
}));

// Every shader reads the same mutable values. Capture the actual
// intermediate colours on a second tap, even halfway through a transition.
export function moods(saved = null) {
  let index = saved ?? 0, pin = saved === null ? 0 : PIN_SECONDS;
  const colors = palettes[index].colors.map(c => c.clone()), from = colors.map(c => c.clone());
  const [zenith, horizon, sun, sky, ground, rim] = colors;
  const uniforms = {
    uTime: { value: 0 }, uZenith: { value: zenith }, uHorizon: { value: horizon },
    uSun: { value: sun }, uSky: { value: sky }, uGround: { value: ground }, uRim: { value: rim },
    uNight: { value: palettes[index].night },
  };
  let elapsed = DURATION, oldNight = 0;
  function next() {
    for (let i = 0; i < colors.length; i++) from[i].copy(colors[i]);
    oldNight = uniforms.uNight.value;
    index = (index + 1) % palettes.length;
    elapsed = 0;
  }
  return {
    uniforms,
    get name() { return palettes[index].name; },
    get index() { return index; },
    get night() { return uniforms.uNight.value; },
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
    },
  };
}
