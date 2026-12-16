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

// A travelling front in wall metres, sheared slightly with distance into
// the room. Share the falloff with the shader so perches and dew stay put.
export function gustAt(front,x,z) {
  const u=Math.max(0,1-Math.abs(x+z*front.z-front.x)*1.32);
  return front.y*u*u*(3-2*u);
}
export const GUST = `
  uniform vec3 front;
  float gustAt(vec3 p) {
    return front.y*(1.-smoothstep(0.,1.,abs(p.x+p.z*front.z-front.x)*1.32));
  }
`;

// Secondary motion lives beyond the petiole. Dew samples the same tip
// wave as the GPU. The phase follows the joint even under a hand brush.
export function tipWave(t,joint,wind) {
  return (.00042+.0036*Math.abs(wind))*Math.sin(t*4.1+joint.x*9+joint.z*5-.94);
}
export function breeze(grotto=false) {
  const west = spring(4.5, 4), east = spring(5.2, 5);
  function air(t) {
    const gust = .5 + .5*Math.sin(.52*t+1.6*Math.sin(.17*t));
    return (grotto ? .025+.78*gust**5 : .06+.94*gust**3)*(.68*Math.sin(1.35*t)+.32*Math.sin(2.81*t+.61));
  }
  return (dt, magic)=>{
    const t = magic.time.value;
    const strength = 1-.32*magic.focus.value+.3*magic.celebrate.value;
    // A quiet interval separates opposite sweeps. No jumps in amplitude
    // at the wrap, even on a wide wall or when the session resumes.
    const period=grotto ? 24 : 19;
    const lap=Math.floor((t+10)/period), dir=lap%2 ? -1 : 1;
    const u=Math.min(1,((t+10)%period)/6.8);
    const span=magic.wallSize.value.x*.5+1.99;
    const power=(.47+.43*magic.season.value)*(1-.8*magic.focus.value);
    const edge=Math.min(1,8*u,8*(1-u));
    magic.front.value.set(dir*(2*u-1)*span,dir*power*edge*edge*(3-2*edge),.29*dir);
    magic.wind.value = air(t)*strength;
    magic.lean.value.set(west.step(dt,air(t-.55)*strength),east.step(dt,air(t-.19)*strength));
  };
}
