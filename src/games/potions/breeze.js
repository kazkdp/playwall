// Shared wind driver. The two sides lag a gust by different amounts. Short
// chain pendulums and the heavier lanterns use their own damped response.
export function spring(rate, damping) {
  let value = 0, velocity = 0;
  return {
    kick(impulse) {
      velocity = Math.max(-1.5, Math.min(1.5, velocity + impulse));
    },
    step(dt, target) {
      // Cap catch-up on resume and substep to keep the stiffest links stable.
      let remaining = Math.min(.1, dt);
      while (remaining > 0) {
        const h = Math.min(remaining, 1/90);
        velocity += ((target-value)*rate*rate - damping*velocity)*h;
        value += velocity*h;
        remaining -= h;
      }
      return value;
    },
  };
}

export function breeze() {
  const west = spring(4.5, 4), east = spring(5.2, 5);
  function air(t) {
    const gust = .5 + .5*Math.sin(.52*t+1.6*Math.sin(.17*t));
    return (.16+.84*gust*gust)*(.68*Math.sin(1.69*t)+.32*Math.sin(3.43*t+.61));
  }
  return (dt, magic)=>{
    const t = magic.time.value;
    const strength = 1-.32*magic.focus.value+.3*magic.celebrate.value;
    magic.wind.value = air(t)*strength;
    magic.lean.value.set(west.step(dt,air(t-.55)*strength),east.step(dt,air(t-.19)*strength));
  };
}
