// Mix one brief sound from a patch of food. A single swing can break a
// dozen layers in one frame, and their landing order varies with frame rate.
const SOFT = 0, CRISP = 1, WET = 2, FRUIT = 3, CHOC = 4;
const material = {
  waffle: CRISP, wafer: CRISP, macaron: CRISP, sandwich: CRISP,
  jello: WET, syrup: WET, jam: WET, pudding: WET, sundae: WET,
  strawberry: FRUIT, blueberry: FRUIT, citrus: FRUIT, orange: FRUIT,
  candybar: CHOC, brownie: CHOC,
};

export function breakSounds(note, body, grit, rumble, wash, pan) {
  const weights = new Float32Array(5);
  let pieces, direct, position, force, next, roll, density, step;
  function reset() {
    pieces = position = force = next = roll = density = step = 0;
    direct = false;
    weights.fill(0);
  }
  reset();
  function crack(b, contact, x) {
    const type = material[b.food] ?? SOFT;
    // Let the icing or filling be audible through stacks of plain sponge.
    weights[type] += (contact ? 3 : 1) * (type === SOFT ? .6 : 1);
    position += x;
    direct ||= contact;
    force = Math.max(force, Math.min(1, Math.abs(b.vy)*.28));
    pieces++;
  }
  function flush(dt, now) {
    next = Math.max(0,next-dt);
    roll = Math.max(0,roll-dt);
    density = Math.max(0,density-12*dt);
    if (!pieces || next > (direct ? .039 : 0)) return;
    let type = SOFT;
    for (let i=1; i<weights.length; i++) if (weights[i]>weights[type]) type=i;
    const k = 1 + .08*Math.sin(++step*2.4);
    const level = (direct ? 1 : .55 + .22*force) * (1+.08*Math.min(4,pieces-1));
    const delay = direct ? .019 : 0;
    // Keep the ball and the deepest frequencies centred. Pan the broken
    // surface a little towards the part of the counter that gave way.
    pan?.setTargetAtTime(Math.max(-.72,Math.min(.72,position/pieces)),now,.012);
    if (type === CRISP || type === CHOC) {
      // Two fractures, then a short shower of crumbs.
      const f = (type === CRISP ? 5100 : 2760)*k;
      note(grit,f,f*.51,.37*level,.065,delay,.001);
      note(grit,f*.69,650,.23*level,.151,delay+.026*k,.002);
      note(body,f*.148,f*.049,.145*level,.093,delay);
    } else if (type === WET || type === FRUIT) {
      // A wet slap followed by two bubbles of different diameters.
      const f = (type === FRUIT ? 345 : 215)*k;
      note(grit,1380*k,285,.29*level,.185,delay,.002);
      note(body,f,1.98*f,.2*level,.094,delay+.007);
      note(body,f*1.72,3.7*f,.098*level,.073,delay+.064*k);
    } else {
      // Soft pancake and cake: an air pocket gives way beneath the crust.
      note(body,248*k,83,.25*level,.19,delay,.003);
      note(grit,1840*k,410,.26*level,.146,delay,.002);
      note(grit,870*k,270,.146*level,.17,delay+.045,.013);
    }
    density += pieces;
    if (density >= 4 && !roll) {
      // One low roll underneath the cascade, separate from the hand hit.
      note(rumble,134*k,52,.215,.42,.055,.026);
      note(rumble,188*k,84,.115,.38,.123,.014);
      note(wash, 1350*k, 295, .23, .49, .026, .065);
      roll = .39;
    }
    next = .074;
    weights.fill(0);
    pieces = force = position = 0;
    direct = false;
  }
  return { reset, crack, flush };
}
