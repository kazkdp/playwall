// One stage unit is the distance between neighbouring singers. Only the stage
// placement uses metres. Sample the player's height once, never chase their head.
export const tops = [.86, 1.16, .82];
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export function placement(w, h, eyeY = .24) {
  const s = Math.min(.31, w * .26, h * .45);
  // Keep the right singer clear of the shared exit ring on small walls.
  const x = Math.min(0, w / 2 + .045 - .228 - s * 1.16);
  const y = clamp(eyeY - .43, -.5 * h + .29 * s, .5 * h - 1.46 * s);
  return { s, x, y, z: .066 + .4 * s };
}

// IWSDK poke is a binary press. Use PlayWall's tracked joints so we can
// measure displacement after contact and follow a hand right down the jelly.
function probe(p, layout, held, pad) {
  const { x, y, z, s } = layout;
  const u = (p.x - x) / s, v = (p.y - y) / s, d = ((p.z ?? p.d) - z) / s;
  if (!Number.isFinite(u + v + d)) return null;
  // A palm spans the gap on small walls. Give the previous singer a few
  // millimetres of hysteresis so tracking noise doesn't play a drum roll.
  const staying = held && Math.abs(u - (held.i - 1)) < .5 + .008/s;
  const i = staying ? held.i : clamp(Math.round(u) + 1, 0, 2);
  const dx = u - (i - 1), h = tops[i], sticky = held?.i === i;
  const extra = pad / s + (sticky ? .065 : 0);
  const side = dx / (.415 + extra), front = d / (.36 + extra);
  const crown = (v - .57 * h) / (.43 * h + extra);
  // A child can also tap the pom-pom or the curl. These regions trigger
  // only a tap until the hand reaches the body itself.
  const tuft = i !== 2 && v > h*.86 && v < h + (i === 0 ? .22 : .136) + extra &&
    Math.hypot(dx + (i === 0 ? .10 : .02),d) < (i === 0 ? .195 : .111) + extra;
  if (!tuft && (v < -.02 - extra || d < -.35 - extra ||
      side * side + front * front + Math.max(0, crown) ** 2 > 1)) return null;
  // Top-down pats and frontal pokes both work. Lock the direction on entry
  // so a sustained squish cannot turn back into a tap halfway down.
  const down = sticky ? held.down : v > h * .80 || d < .16;
  const depth = down ? (h - v + pad / s) / (h * .55) : (.35 - d) / .4;
  return { i, down, depth: clamp(depth), dx: clamp(dx, -.36, .36), y:v, z:d, tuft };
}

function aim(h, layout, held) {
  if (!h.active || !h.dir || h.dir.z >= -.05) return null;
  const t = (layout.z - h.z) / h.dir.z;
  if (t < 0 || t > 3) return null;
  const hit = probe({ x: h.x + t * h.dir.x, y: h.y + t * h.dir.y, z: layout.z }, layout, held, .006);
  // Lowering the controller ray over a singer plays the same bend as a palm.
  return hit && { ...hit, remote: true };
}

export function contacts(layout) {
  const held = new Map();
  return (dt, tips, hands, fingers = [], holds={}, blocked) => {
    const pressed = [null, null, null];
    for (const id of ['left', 'right']) {
      if (blocked?.has(id)) { held.delete(id); continue; }
      const hand = hands.find(h => h.id === id);
      const tip = tips.find(q => q.id === id);
      const old = held.get(id);
      const palm = hand?.shape?.palm;
      const direct = hand && !hand.hand ? hand : palm;
      const a = direct && probe(direct, layout, old, .018);
      const b = tip && (!hand || hand.hand) && probe(tip, layout, old, .009);
      let hit = a || b;
      if (a && b && a.i === b.i && b.depth > a.depth) hit = b;
      // One musical note per hand. Multiple fingertips can indent that
      // singer without accidentally playing the adjacent key.
      const points = [];
      if (b) points.push(b);
      for (const finger of fingers) {
        if (finger.id !== id) continue;
        const point = probe(finger,layout,old,.008);
        if (!point) continue;
        points.push(point);
        if (!hit) hit = point;
      }
      if (!hit && hand && !hand.hand) hit = aim(hand, layout, old);
      if (holds[id]) hit=holds[id];
      const pointer=tip ?? (hand && !hand.hand ? hand : null);
      if (!holds[id] && pointer) {
        const u=(pointer.x-layout.x)/layout.s;
        const v=(pointer.y-layout.y)/layout.s;
        const d=((pointer.z ?? pointer.d)-layout.z)/layout.s;
        if (Math.hypot(Math.abs(u)-.439,v-.595,d-.034)<.138 && Math.abs(u)>.335 && (!old || old.prop==='five')) {
          hit={i:1,dx:clamp(u,-.36,.36),depth:.04,y:v,z:d,down:false,prop:'five',side:Math.sign(u)};
        }
      }
      if (hit) {
        if (old?.i !== hit.i) hand?.buzz?.(.23, 30);
        hit.gap = 0;
        const same = points.filter(p=>p.i===hit.i);
        // Keep the joint list separate from the hand's own hit record.
        hit = {...hit, points:same,
          grips:hit.prop==='arm' ? [{side:hit.side,pull:hit.pull,dx:hit.dx}] : []};
        held.set(id, hit);
      } else if (old && (old.gap += dt) < .045) hit = old;
      else held.delete(id);
      if (hit) {
        const other = pressed[hit.i];
        pressed[hit.i] = other ? {
          ...(hit.depth>other.depth ? hit : other), points:other.points.concat(hit.points),
          grips:other.grips.concat(hit.grips), cheeks:other.dx*hit.dx<-.012 && hit.i===2,
        } : hit;
        if (hit.i===2 && pressed[2].points.some(p=>p.dx<-.09) && pressed[2].points.some(p=>p.dx>.09)) {
          pressed[2].cheeks=true;
        }
      }
    }
    return pressed;
  };
}

// Sample a short gesture, never the underlying hand positions. Bounded even
// for an indefinitely held note. Interpolate at the playback frame rate.
const MAX_HOLD = 1.6;
export function gestureAt(note, elapsed) {
  const path = note.path;
  let k = 0;
  while (k+1 < path.length && path[k+1].at <= elapsed) k++;
  const a = path[k], b = path[k+1];
  if (!b) return a;
  const f = clamp((elapsed - a.at) / (b.at - a.at));
  return { depth:a.depth + f*(b.depth-a.depth), dx:a.dx + f*(b.dx-a.dx) };
}

// A phrase gets one answer after a breath. A new touch always takes priority.
export function phraseBook() {
  const notes = [], open = new Map();
  let answer = null, quiet = 0;
  return {
    clear() {
      answer=null;
      notes.length=0;
      open.clear();
    },
    launch(score,t) {
      answer={start:t,next:0,length:score.length,score};
    },
    begin(i, t, depth, dx = 0) {
      if (answer) { answer = null; notes.length = 0; }
      const note = { i, t, depth, duration: .15, path:[{ at:0, depth, dx }] };
      notes.push(note);
      open.set(i, note);
      if (notes.length > 12) notes.shift();
    },
    hold(i, depth, t, dx = 0) {
      const note = open.get(i);
      if (!note) return;
      note.depth = Math.max(note.depth, depth);
      const at = t - note.t;
      if (at <= MAX_HOLD && at - note.path.at(-1).at >= 1/32) {
        note.path.push({ at, depth, dx });
      }
    },
    end(i, t) {
      const note = open.get(i);
      if (!note) return;
      note.duration = clamp(t - note.t, .115, MAX_HOLD);
      open.delete(i);
      quiet = t;
    },
    step(t, sing, arrange) {
      if ((!answer && !notes.length) || open.size) return;
      if (!answer) {
        if (t - quiet < .75) return;
        while (notes.length > 1 && t - notes[0].t > 4.75) notes.shift();
        if (notes.length < 2) { notes.length = 0; return; }
        const score = arrange?.(notes);
        const length = score?.length ?? Math.max(...notes.map(n => n.t - notes[0].t + n.duration));
        answer = { start: t, next: 0, length, score };
      }
      const sequence = answer.score?.events ?? notes;
      while (answer.next < sequence.length) {
        const note = sequence[answer.next];
        const at = note.at ?? (note.t-notes[0].t);
        if (at > t-answer.start) break;
        answer.next++;
        sing(note,t-answer.start-at);
      }
      if (t - answer.start >= answer.length) {
        answer = null;
        notes.length = 0;
      }
    },
    get answering() { return !!answer; },
    get waiting() { return !answer && !open.size && notes.length>=2; },
  };
}

export function spring(body, target, dt, softness = 1) {
  // Substeps keep the wobble stable at the wall's 50ms maximum frame time.
  const n = Math.max(1, Math.ceil(dt * 120)), step = dt / n;
  for (let i = 0; i < n; i++) {
    body.speed += ((target - body.squish) * 760/softness - body.speed * (target ? 43 : 18)/Math.sqrt(softness)) * step;
    body.squish = clamp(body.squish + body.speed * step, -.36, 1);
  }
}
