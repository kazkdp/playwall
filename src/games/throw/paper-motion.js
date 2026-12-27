// Level-one animation choices. Impacts never change how many hits count.
// Keep a family resemblance, with a bias towards a new pose and route each time.
const birds = ['flutter','pop','tumble'];
const fins = ['ripple','bloom','dive'];
const wings = ['flutter','bloom','freeze'];
const air = ['loop','glide','ribbon'];
const water = ['ribbon','glide','skip'];
const moves = {
  oarfish:[fins,['ribbon','glide']], kiteRay:[fins,['glide','ribbon']],
  rhamphorhynchus:[birds,air], sailfish:[fins,water],
  peregrine:[birds,air], thresher:[fins,water],
  hare:[['pop','shake','freeze'],['leap','skip']],
  seahorse:[['ripple','bloom','freeze'],water],
  betta:[fins,water], comet:[birds,air], orchid:[wings,air],
  crane:[['flutter','pop','freeze'],air], swallow:[birds,air],
  luna:[wings,air], angelfish:[fins,water], hatchling:[['pop','freeze','dive'],water],
  squid:[['ripple','shake','dive'],water], fox:[['shake','pop','freeze'],['leap','skip']],
  manta:[fins,['glide','ribbon']], goldfish:[fins,water],
  bat:[birds,air], dragonfly:[wings,air], hummingbird:[wings,air],
  jellyfish:[['bloom','pop','ripple'],water], butterfly:[wings,air], pterodactyl:[birds,air],
  dragon:[['ripple','dive','shake'],['ribbon','glide']],
  whale:[['dive','ripple','bloom'],['glide','ribbon']],
};

function pickNext(options, previous) {
  const choices = options.filter(x => x !== previous);
  return choices[Math.floor(Math.random()*choices.length)];
}

export function createMotionPicker() {
  let reaction, route;
  return f => {
    const [hits, paths] = moves[f.kind];
    reaction = f.reaction = pickNext(hits, reaction);
    // Only independent folded sheets have the extra central diamond.
    if (!f.heroCfg || f.sectionsHit === 4) {
      const fold = f.visitor && !f.walker && !f.heroCfg && route !== 'fold' && Math.random()<.125;
      route = f.route = fold ? 'fold' : pickNext(paths, route);
    }
  };
}

const PI = Math.PI;
const smooth = x => {
  x = Math.min(1,Math.max(0,x));
  return x*x*(3-2*x);
};

// Absolute offsets from the captured pose keep the recoil independent of frame rate.
export function react(f, k, floor, euler, rotation) {
  const p = Math.sin(PI*k), wave = Math.sin(2*PI*k)*p, side = f.retRollDir;
  const paused = f.reaction==='freeze';
  const open = paused ? smooth((k-.27)*5)*(1-smooth((k-.49)*2)) : p;
  const push = paused ? smooth((k-.27)/.73) : 1-(1-k)**3;
  let lift=.085*open, pitch=0, roll=0, yaw=0;
  f.spanScale = f.heightScale = f.beatSpeed = 1;
  f.reactionStrength = open;
  switch(f.reaction) {
    case 'pop':
      f.spanScale=1-.42*wave;
      f.heightScale=1-.31*wave;
      lift=.2*p;
      pitch=-.41*wave;
      break;
    case 'flutter':
      f.beatSpeed=1+1.12*p;
      roll=.38*p*Math.sin(PI*5*k);
      lift=.21*p;
      break;
    case 'ripple':
      yaw=.55*wave;
      roll=.33*wave;
      f.beatSpeed=1+.76*p;
      lift=.12*wave;
      break;
    case 'bloom':
      f.spanScale=1+.22*p;
      f.heightScale=1+.18*p;
      f.beatSpeed=1-.72*p;
      pitch=.45*p;
      break;
    case 'shake':
      yaw=.47*p*Math.sin(PI*7*k);
      f.beatSpeed=1+1.7*p;
      break;
    case 'tumble':
      roll=2*PI*smooth(k);
      lift=.23*p;
      break;
    case 'dive':
      lift=-.23*wave;
      pitch=-.62*p*Math.cos(PI*2*k);
      break;
    case 'freeze':
      f.beatSpeed=k<.27 ? 0 : 1+open;
      f.spanScale=1+.22*open;
      lift=.16*open;
      break;
  }
  f.pos.copy(f.impactPos);
  if(f.walker) {
    // Let a mid-bound impact settle from the actual height of the hare.
    f.pos.y=floor+lift;
    if(f.visitor?.hop) f.pos.y+=(f.impactPos.y-floor)*(1-smooth(k*2));
    pitch*=-.4;
  } else {
    f.pos.addScaledVector(f.knockVel,.16*push);
    f.pos.y+=lift;
  }
  f.quat.copy(f.impactQuat).multiply(rotation.setFromEuler(euler.set(pitch,yaw*side,roll*side)));
}

// All paths resolve at the original stamp, with no lateral snap at either end.
export function flourish(f,k) {
  const phase = smooth(k)*2*PI;
  const arch = Math.sin(k*PI)**2;
  const side = f.retRollDir;
  switch(f.route) {
    case 'loop': {
      // Hold forward progress briefly while the nose draws a loop.
      const a=2*PI*smooth(k/.6);
      f.pos.x+=side*.26*Math.sin(a);
      f.pos.y+=.2*(1-Math.cos(a));
      break;
    }
    case 'ribbon':
      f.pos.x+=side*arch*.36*Math.sin(phase*1.5);
      f.pos.y+=arch*.15*Math.cos(phase*1.5);
      break;
    case 'leap':
      f.pos.y+=.42*arch;
      break;
    case 'skip':
      f.pos.y+=.27*Math.sin(3*PI*k)**2*(1-k);
      break;
    case 'fold':
      f.fold=smooth((k-.04)/.3)*(1-smooth((k-.65)/.32));
      f.pos.y+=.12*arch;
      break;
    case 'glide':
      f.pos.x+=side*arch*.18;
      break;
  }
}

export function celebrate(f) {
  const k = f.t/f.dragonShimmer, lift = Math.sin(PI*k)**2;
  if(f.kind==='kiteRay') {
    f.pos.y+=.21*lift;
    f.pos.x+=.24*lift*f.retRollDir;
  } else if(f.kind==='whale') {
    // Breach once, then settle with a tail kick.
    f.pos.y+=.32*lift;
    f.pos.x+=.13*f.retRollDir*lift;
  } else {
    f.pos.y+=.22*lift*Math.sin(2*PI*k);
    f.pos.x+=.31*lift*f.retRollDir*Math.cos(2*PI*k);
  }
}
