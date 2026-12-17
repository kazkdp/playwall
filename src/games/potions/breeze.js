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

// The instanced canopy and its supporting stem share the same joint
// displacement. BRUSH and the window clock must be in scope.
export const VINE_SWAY = `
  uniform vec2 lean;
  float windAt(vec3 joint,float gust) {
    return clamp((joint.x<0. ? lean.x : lean.y)+gust,-1.25,1.25);
  }
  vec3 sway(vec3 p,vec3 joint,float flex,float breeze) {
    p.xy+=flex*vec2(.014*breeze+.0016*sin(time*1.27+joint.y*7.),
                    .005*breeze+.001*sin(time*1.65+joint.z*6.));
    return brushed(p,.029*flex);
  }
`;

// Secondary motion lives beyond the petiole. Dew samples the same tip
// wave as the GPU. The phase follows the joint even under a hand brush.
export function tipWave(t,joint,wind) {
  const phase=t*4.1+joint.x*9+joint.z*5;
  const echo=Math.sin(t*2.57+joint.y*11-joint.z*6);
  return (.00021+.0037*Math.abs(wind))*Math.sin(phase-.94+.51*echo);
}

// A fruit pulls its whole stem down. On release the tip moves first.
// The recoil reaches the stiffer rings later and dies before reassignment.
export function branchDrop(magic,slot,weight) {
  const age=magic.recoil.value[slot];
  if(age<0) return .026*weight*magic.load.value[slot];
  const t=Math.max(0,age-.19*(1-weight));
  return .026*weight*Math.exp(-6*t)*Math.cos(12*t);
}
export function breeze() {
  const west = spring(4.5, 4), east = spring(5.2, 5);
  function air(t) {
    const gust = .5 + .5*Math.sin(.52*t+1.6*Math.sin(.17*t));
    return (.013+.78*gust**6)*(.68*Math.sin(1.35*t)+.32*Math.sin(2.81*t+.61));
  }
  return (dt, magic)=>{
    const t = magic.time.value;
    const strength = 1-.32*magic.focus.value+.3*magic.celebrate.value;
    // A quiet interval separates opposite sweeps. No jumps in amplitude
    // at the wrap, even on a wide wall or when the session resumes.
    const period=24;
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
