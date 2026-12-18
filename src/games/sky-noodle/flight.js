import { playtime } from './playtime.js';
import { gestures } from './gestures.js';
import { Vector3 } from '@iwsdk/core';

export const TAU = 2 * Math.PI;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const finite = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
const routes = [
  [[-.76,.12],[-.32,.8],[.33,.72],[.78,.03],[.42,-.65],[-.34,-.6],[0,.18]],
  [[.77,.5],[.3,-.55],[-.24,.58],[-.77,-.46],[-.62,.62],[.71,-.42],[0,.4]],
  [[-.66,-.54],[-.72,.52],[0,0],[.67,-.54],[.72,.58],[0,.78],[0,-.55]],
  [[0,.82],[.77,-.5],[-.82,.1],[.82,.18],[-.64,-.6],[-.5,.7],[.22,-.2]],
  [[-.71,-.51],[-.62,.49],[.28,.79],[.75,.05],[.35,-.59],[-.24,-.32],[-.11,.24]],
  [[.56,.77],[-.03,.43],[-.75,.65],[-.45,-.17],[.36,.32],[.69,-.42],[-.3,-.66]],
];
export const COUNT = routes[0].length;

export function course(width, height, round) {
  const w = Math.min(width * .37, .39), h = Math.min(height * .34, .22);
  const r = Math.min(.094, width * .11, height * .155);
  // ringSocket sits 45 mm beyond the right edge. PlaySystem filters out
  // hands within 22 cm of it. Leave 2 cm extra before the 1.25x guide gain.
  const right = (width * .5 + .045 - .22 - .02) * 1.25;
  const kinds = ['blossom','moon','butterfly','music'];
  return routes[round % routes.length].map(([x,y], i) => {
    const kind = i===0 ? 'sun' : i===COUNT-1 ? 'crown' : i===3 ? 'twin' :
      kinds[(round+i-(i<3 ? 1 : 2))%4];
    const direction = Math.floor(round/routes.length)%2 ? -1 : 1;
    const q = { x:Math.min(right,x*w*direction), y:y*h,
      z:.078+.041*Math.sin(i*2.2+round), radius:r, kind };
    if(kind==='twin') {
      q.x = Math.min(right,Math.max(.65*w,Math.abs(q.x)))*Math.sign(q.x||1);
      q.alt = { ...q, x:-q.x, y:-q.y*.78 };
    }
    return q;
  });
}

const finales = ['gold','heart','spirits','aurora'];
const heartX = a => Math.sin(a)**3;
const heartY = a => .77*Math.cos(a)-.33*Math.cos(2*a)-.15*Math.cos(3*a)-.069*Math.cos(4*a);

// PlayWall supplies wall-local IWSDK palm joints, grip, select and fingertips.
// This is a continuous steering gesture, with no grabbable or poke target.
function offered(h, held) {
  if (!h) return false;
  const p = h.hand ? h.shape?.palm : h;
  if (!finite(p) || p.z < -.035 || p.z > 3.5 || Math.abs(p.x) > 1.6 || Math.abs(p.y) > 1.5) return false;
  return !h.hand || (finite(h.shape.normal) && h.shape.curl < (held ? .61 : .42));
}
const palmOf = h => h.hand ? h.shape.palm : h;
const up = h => h.hand ? h.shape.normal.y > .58 : !!h.active;

// Rotate visits within this wall session. Keep only a counter, never a
// player's drawings or a persistent profile. A new session starts at random.
let visitIndex = Math.floor(Math.random()*12);
export function nextVisit() {
  const visit=visitIndex;
  visitIndex=(visitIndex+1)%12;
  return visit;
}

export function createFlight(width, height, random = Math.random, visit = 0) {
  const scale = Math.min(1, width / .97, height / .61);
  const rx = Math.min(.41, width * .39), ry = Math.min(.25, height * .39);
  const pos = new Vector3(.12 * scale, .02, -.17), vel = new Vector3();
  const guide = new Vector3(), aim = new Vector3(), anchor = new Vector3();
  const memory = gestures(), path = new Vector3(), drift = new Vector3();
  const takeoff = new Vector3();
  const oldGuide = new Vector3(), predicted = new Vector3(), perch = new Vector3();
  const nest = new Vector3(.121*scale,-.024*scale,-.194);
  pos.copy(nest);
  const events = [];
  const state = {
    mode: 'idle', sky: visit%4, route: visit, round: 0, count: 0, hoop: null, x: 0, y: 0,
    pos, vel, guide, scale, size: 1, growth: 0, time: 0, phase: 0, joy: 0,
    still: 0, blink: 0, tilt: 0, sneeze: 0, butterfly: new Vector3(),
    bell:false, prize:new Vector3(), carried:0, prizeSize:0,
    sleepy:1, waking:0, opening:0, pride:0, search:0, surprise:0, imp:0,
    nuzzle:0, shy:0, yawn:0, wave:0, cuddle:0, paddle:0, lookBack:1, flower:false,
    beat:0, plunge:0, regal:0, opacity:1, finale:'gold', reward:'', rewardTime:0, fork:0, assist:0,
    nest, variation: 0, hand: null, flash: 0, events, ceiling: .4, palmReady: false,
  };
  const invitations=playtime(state,random,width);
  let route = course(width, height, visit);
  let lost = 0, lastId = null, stillTime = 0, openTime = 0, petTime = 0;
  let gesture = 0, nextBlink = 1.7, mischief = 7, nextRing = .4, launchSide = 1;
  let lastStroke = -10, stroke = 0, lastTip = null, burstIndex = 0;
  let nextTrick = 0, pending = false, duet = 0, cup = 0, alignment = 0;
  let wakingAt = 2.42, previousHand = -10, touched = 0, readyAt = 0;
  let caughtAt=-10, encore=false;
  let look = 0, timid = 0, startled = 0, shape = null, greetings = 0, hideTime = -10;
  let locked = null, trick = null, trickTime = 0, dancePause = 0, lastFinale = '';
  const emit = name => events.push(name);
  function enter(mode) {
    if (state.mode === mode) return;
    // Hand stillness accumulated during a nap must not put Pip straight
    // back to sleep when the palm turns over.
    if (state.mode === 'perch') stillTime = 0;
    if (mode === 'perch') takeoff.copy(guide);
    state.mode = mode; state.phase = 0;
    if (mode === 'perch' || mode === 'loop' || mode === 'weave' || mode === 'chase') emit(mode);
    if (mode!=='follow' && mode!=='idle' && mode!=='dance') memory.clear();
  }
  function setHoop() {
    state.hoop = route[state.count] ?? null;
    if (state.hoop) { state.x = state.hoop.x; state.y = state.hoop.y; }
    if(state.hoop?.alt) {
      state.hoop.destination=(state.sky+1)%4;
      state.hoop.alt.destination=(state.sky+3)%4;
    }
  }
  setHoop();

  const priority = h => (h.hand ? 6 : h.active ? 4 : h.speed > .13 ? 2 : 0) + (h.id===lastId ? 1 : 0);
  function input(hands, touches, dt) {
    let first = null, second = null;
    state.palmReady = false;
    // Prefer the current palm, or the controller in use. A second idle
    // controller on the table shouldn't win just because it is leftmost.
    for (const h of hands) {
      if (!h || !offered(h, h.id === lastId)) continue;
      if (!first || priority(h) > priority(first)) {
        second = first; first = h;
      } else second = h;
    }
    if (!first) {
      if(state.hand) { previousHand=state.time; hideTime=state.time; }
      lost += dt; openTime = stillTime = duet = cup = 0;
      state.hand = null; lastTip = null; stroke = 0; memory.clear(); shape=null;
      if(trick) { trick=null; enter('idle'); }
      drift.set(0,0,0);
      if (lost > .14) lastId = null;
      return null;
    }
    lost = 0;
    const p = palmOf(first);
    if (lastId !== first.id) {
      guide.copy(p); openTime = stillTime = 0; memory.clear(); drift.set(0,0,0);
      if (lastId === null && (state.mode === 'idle' || state.mode==='chase')) {
        if(state.time-previousHand<4.6 && state.time-hideTime>.32) {
          emit('peek'); startled=.83; greetings++;
          if(greetings%3===0) timid=1.5;
        } else emit('hello');
      }
      wakingAt=Math.min(wakingAt,state.time);
      lastId = first.id;
    }
    state.hand = first.id;
    shape = first.shape;
    state.palmReady = !first.hand || up(first);
    const motion = guide.distanceTo(p);
    oldGuide.copy(guide);
    guide.lerp(p,damp(17+Math.min(16,motion*300),dt));
    if(motion>.18) { drift.set(0,0,0); memory.clear(); }
    else if(dt>0) drift.lerp(path.subVectors(guide,oldGuide).multiplyScalar(1/dt).clampLength(0,1.25),damp(15,dt));
    predicted.copy(guide).addScaledVector(drift,.034);
    stillTime = motion < .012 ? stillTime + dt : 0;
    // Allow a passenger to ride a resting palm through tracking jitter.
    // A deliberate sweep can launch him even when the wrist stays level.
    const resting = state.mode==='perch' && first.hand && first.shape.normal.y>.43;
    const steady = motion<.016 && drift.length()<.093;
    const carrying = resting && guide.distanceTo(takeoff)<.041;
    openTime = carrying || (!resting && up(first) && steady) ? openTime + dt : 0;
    duet = second && (second.hand || second.active && first.active) &&
      guide.distanceTo(palmOf(second)) > .16 ? duet + dt : 0;

    cup = second && up(first) && up(second) && guide.distanceTo(palmOf(second))<.156 ?
      cup+dt : 0;
    if(cup) perch.copy(guide).lerp(palmOf(second),.5);

    // Give a stroke priority over switching into two-hand play.
    for (const t of touches) {
      if (t.id === first.id || !Number.isFinite(t.d)) continue;
      const d = Math.hypot(t.x - pos.x, t.y - pos.y - .04 * scale, t.d - pos.z);
      if (d < .105 * scale && pos.z > .02) {
        duet = 0;
        if (lastTip === t.id && t.speed > .024 && t.speed < .85) stroke += t.speed * dt;
        lastTip = t.id; lastStroke = state.time;
        if (stroke > .016) {
          if (petTime < .35) emit('purr');
          petTime = .97; stroke = 0; touched = t.x<pos.x ? -1 : 1;
        }
      }
    }
    if (state.time - lastStroke > .12) { lastTip = null; stroke = 0; }
    return second;
  }

  function landing() {
    aim.copy(cup>.25 ? perch : guide);
    aim.y += .052 * scale; aim.z -= .01;
    aim.x += touched*.016*state.nuzzle; aim.y += .009*state.nuzzle;
    aim.x = clamp(aim.x, -.62, .62); aim.y = clamp(aim.y, -.49, .52);
  }
  function roam(t) {
    aim.set(rx * .52 * Math.sin(.89 * t + 1), ry * .39 * Math.sin(1.78 * t + .2),
      -.146 - .085 * Math.cos(1.22 * t));
  }

  function steer(t) {
    aim.set(clamp(predicted.x*1.25,-rx,rx),clamp(predicted.y*1.22+.057,-ry,ry),
      clamp(predicted.z-.165,-.035,.32));
    aim.y += (.006+.016*state.still)*Math.sin(t*3.6);
    aim.z += state.still*.038*Math.sin(t*2.8);
    const peek = ease(startled*1.6);
    aim.y += .068*Math.sin(peek*Math.PI);
    aim.z -= .062*peek;
  }

  function startTrick(name,t) {
    trick=name; trickTime=t; gesture=memory.direction;
    anchor.copy(pos);
    anchor.x=clamp(anchor.x,-rx*.43,rx*.43);
    anchor.y=clamp(anchor.y,-ry*.58,0);
    nextTrick=t+2.8;
    if(name==='dance') dancePause=.49;
    if(name==='wiggle') look=.98;
    enter(name);
    if(name!=='loop') emit(name);
  }

  function perform(t) {
    const u=t-trickTime;
    let finished=false;
    if(trick==='loop' || trick==='heart') {
      const heart=trick==='heart', duration=heart?1.94:1.32;
      const a=TAU*Math.min(1,u/duration), r=(heart ? .165:.116)*scale;
      const x=heart?heartX(a):Math.sin(a), y=heart?heartY(a):1-Math.cos(a);
      aim.set(anchor.x+gesture*r*x,anchor.y+r*y,anchor.z-.072*Math.sin(a));
      finished=u>=duration;
    } else if(trick==='dance') {
      if(u<dancePause) aim.copy(anchor);
      else {
        finished=memory.replay(u-dancePause,aim);
        aim.multiplyScalar(scale); aim.z+=.049;
      }
    } else if(trick==='wave') {
      steer(t);
      aim.y+=.044*Math.sin(u*4.6); finished=u>1.52;
    } else {
      // Reach for fingers, then draw back with a small startled hop.
      aim.copy(guide); aim.z-=.118-.034*Math.sin(u*12);
      aim.y+=.046*Math.cos(u*9); aim.x+=.042*Math.sin(u*12);
      finished=u>1.32;
    }
    if(finished || (u>.32 && openTime>1.15 && trick!=='dance' && trick!=='heart' && trick!=='wiggle')) {
      if(trick==='heart'||trick==='dance') { emit('praise'); state.pride=1; }
      trick=null; memory.clear(); enter('follow'); nextTrick=t+.52;
    }
  }

  function play(t, second) {
    if(lost>.14) {
      trick=null;
      if(state.mode!=='idle' && state.mode!=='chase') enter('idle');
    } else if(lost) { aim.copy(pos); return; }
    if(state.hand && (state.mode==='idle'||state.mode==='chase')) enter('follow');
    if(state.hand) {
      const together = cup>.32 && guide.z>.055 && guide.z<state.ceiling+.04;
      if(together || (duet>(state.mode==='perch' ? .65:.32) && petTime<=0 && t-lastStroke>.38)) {
        trick=null;
        enter(together?'perch':'weave');
      }
      if(trick) { perform(t); return; }
      if(state.mode==='weave') {
        if(duet && second) {
          const a=state.phase*2.65;
          aim.copy(guide).lerp(palmOf(second),.5-.49*Math.cos(a));
          aim.y+=.055+.091*scale*Math.sin(2*a); aim.z-=.11+.08*Math.cos(2*a);
          return;
        }
        enter('follow');
      }
      if(state.mode==='perch') {
        if(guide.z<state.ceiling+.07 && guide.z>.04 && (openTime || petTime>0 || together)) {
          if(together || petTime>0) takeoff.copy(guide);
          landing(); return;
        }
        if(shape && guide.distanceTo(takeoff)<.14) memory.sample(takeoff,t-.12,0,null);
        enter('follow');
      }
      if(openTime>.65 && guide.z>.055 && guide.z<state.ceiling+.04 && Math.abs(guide.x)<.62 && Math.abs(guide.y)<.46) {
        enter('perch'); landing(); return;
      }
      steer(t);
      const name = t>=nextTrick && memory.sample(guide,t,stillTime,shape);
      if(name) { startTrick(name,t); return; }
      if(state.opening<1) {
        const approach=ease(state.opening);
        aim.lerp(nest,1-approach);
        aim.y+=.038*Math.sin(approach*Math.PI);
      }
    } else if(state.opening<1) {
      aim.copy(nest);
      aim.y+=.04*state.opening;
      return;
    } else {
      roam(t);
      if(state.search>0) aim.x+=state.search*.063*Math.cos(t*4.4);
    }

    if(state.mode==='chase') {
      const a=state.phase*3.1;
      state.butterfly.set(rx*.6*Math.sin(a),ry*(.19+.41*Math.sin(a*1.8)),-.19+.057*Math.cos(a));
      if(state.bell) {
        // Pip snags a drifting temple bell and brings it forward, even
        // if the player has just returned.
        const age=t-caughtAt;
        if(age>3) {
          state.prize.set(-rx*.39,ry*(.19+.112*Math.sin(a)),-.128);
          aim.copy(state.prize); aim.y+=.042*scale; aim.z-=.063*scale;
          if(state.phase>.69 && pos.distanceTo(aim)<.037) {
            emit('catch'); caughtAt=t; look=1.35;
          }
        } else {
          aim.set(rx*.48*Math.sin(age*3),.054+.054*Math.sin(age*6),-.108+.147*Math.sin(age*1.83));
        }
      } else {
        aim.copy(state.butterfly); aim.z+=.054;
      }
      if(state.phase>2.8) enter('idle');
    } else if(t>mischief && (!state.hand || stillTime>1.3)) {
      mischief=t+7+random()*8;
      if(!state.hand && random()<.74) {
        state.bell=random()<.46;
        enter('chase');
      }
      else if(random()<.38) { timid=1.45; emit('question'); }
      else { emit('hiccup'); state.sneeze=.42; }
    }
  }

  function assist(dt) {
    const hoop=state.hoop;
    if(state.time<=nextRing || state.ceiling<=.015 || state.mode!=='follow' || !state.hand || state.opening<.68) {
      state.assist=alignment=0; return;
    }
    // Use the player's guide, independent of Pip's bobbing and head turns.
    const distance = q => Math.hypot(guide.x*1.25-q.x,guide.y*1.22+.057-q.y);
    const choice=hoop.alt && distance(hoop.alt)<distance(hoop) ? hoop.alt : hoop;
    const d=distance(choice)/choice.radius;
    state.assist=ease((1.65-d)/1.1);
    // Brief crossings while tracing a picture should remain free flight.
    // A swept arc is not a request to dive. Let a path resolve before
    // arming a ring, then accept a relaxed hover anywhere inside its rim.
    const copying=state.play.kind==='copy';
    const reach=copying ? .57 : 1.04;
    if(d<reach && drift.length()<.13 && (!memory.drawing || stillTime>.46)) {
      alignment+=dt;
      if(alignment>(copying ? .31 : .128)) {
        locked=choice; pending=false; enter('thread');
        alignment=0;
      }
    } else alignment=0;
  }
  function thread(q) {
    aim.set(q.x,q.y,q.z+(pending ? .105:-.09));
    const pullAway=Math.hypot(guide.x*1.25-q.x,guide.y*1.22+.057-q.y);
    if(!state.hand || (!pending && pullAway>q.radius*2.24)) {
      enter(state.hand?'follow':'idle'); aim.copy(pos); locked=null; return;
    }
    if(!pending && pos.distanceTo(aim)<.041) {
      pending=true; emit('dive');
    } else if(pending && pos.z>=q.z && Math.hypot(pos.x-q.x,pos.y-q.y)<q.radius) {
      if(q===state.hoop.alt) {
        state.fork=-1;
        for(let i=state.count+1;i<COUNT;i++) route[i].y*=-1;
      } else if(q.kind==='twin') state.fork=1;
      state.count++; state.lookBack=pos.x<0?1:-1;
      state.reward=q.kind; state.rewardTime=state.time;
      emit(q.kind);
      if(q.kind==='blossom' && state.sky===2) state.flower=true;
      state.flash=1; nextRing=state.time+.53;
      if(state.count===COUNT) {
        enter('festival'); burstIndex=0; state.popped=false;
        state.finale=state.round && random()<.12 && lastFinale!=='bubble' ? 'bubble' : finales[state.sky];
        lastFinale=state.finale;
        encore=random()<.29;
        launchSide=pos.x<0?-1:1;
      } else enter('follow');
      locked=null; setHoop();
    }
  }

  function festival(t,eyeZ,eyeX,eyeY) {
    const a=TAU*(t-1.68)/3.48, r=ease((t-1.01)/.98);
    state.beat=ease(t/.18)*(1-ease((t-.53)/.27));
    state.plunge=ease((t-.57)/.6)*(1-ease((t-1.21)/.52));
    const kind=state.finale;
    let x=Math.sin(a), y=.79*Math.sin(2*a);
    if(kind==='heart') { x=heartX(a); y=heartY(a); }
    if(kind==='spirits') { y=Math.cos(a); }
    if(kind==='aurora') { y=.58*Math.cos(a*3)-.24*Math.sin(a); }
    if(kind==='bubble') {
      x*=.44; y=.49*Math.sin(2*a)+.144*Math.sin(9*a);
      if(t>4.68 && !state.popped) { state.popped=true; emit('pop'); }
    }
    // Scale into the depth of the kingdom. Use the viewing angle at the
    // start of the dive, never drive the wall or camera with the player.
    if(!burstIndex) {
      anchor.set(clamp(eyeX/Math.max(.4,eyeZ),-.28,.28),clamp(eyeY/Math.max(.4,eyeZ),-.49,.49),0);
      burstIndex=1; emit('hush');
    }
    const dive=ease((t-.53)/.72);
    if(t>=1.22 && !state.raised) {emit('coronation'); state.raised=true;}
    const depth=.23*dive+r*(1.16+.38*Math.cos(a+.92))+.72*state.plunge;
    const span=Math.min(width*.87,1.04), rise=Math.min(height*.57,.53);
    aim.set(launchSide*x*span*r-anchor.x*depth, y*rise*r-anchor.y*depth,-depth);
    aim.y+=rise*(.061*(1-dive)-1.78*state.plunge);
    state.regal=r;
    state.opacity=(1-ease((t-5.17)/.75))*(1-ease((state.plunge-.42)/.51));
    if(t>1.63+(burstIndex-1)*.55 && burstIndex<=7) { emit('bloom'); burstIndex++; }
    if(t>5.14 && burstIndex===8) { emit('scatter'); burstIndex++; }
    if(t>6.12) { enter('return'); emit('gather'); state.regal=0; state.raised=false; }
  }
  function homecoming() {
    const safe=state.hand && guide.z>.055 && guide.z<state.ceiling+.04 &&
      Math.abs(guide.x)<.62 && Math.abs(guide.y)<.46;
    if(safe && state.palmReady) landing();
    else aim.set(0,-.04,-.08);
    if(state.mode==='return') {
      state.opacity=Math.max(state.opacity,ease((state.phase-.76)/.68));
      if(state.phase>1.52 && pos.distanceTo(aim)<.042 && safe && state.palmReady && stillTime>.28) {
        enter('sniff'); emit('sniff');
      }
    } else if(state.mode==='sniff') {
      if(!safe || !state.palmReady || pos.distanceTo(aim)>.105) { enter('return'); return; }
      if(state.phase>.94) { enter('sneeze'); state.sneeze=1; emit('sneeze'); }
    } else if(state.mode==='sneeze') {
      if(state.phase>.52 && !readyAt) { emit('giggle'); readyAt=state.time; }
      if(state.phase>1.16 && encore) {
        encore=false; state.sneeze=.63; emit('tiny');
      }
      if(state.phase>1.66) {
        state.round++;
        state.sky=(state.sky+(state.fork<0?3:1))%4;
        state.route=(state.route+1)%12;
        state.variation=random()<.032 ? 3 : random()<.18 ? 1+Math.floor(random()*2) : 0;
        state.flower=state.sky===2 && random()<.52;
        route=course(width,height,state.route);
        state.count=state.fork=readyAt=0; setHoop(); nextRing=state.time+.46;
        enter(openTime>.5?'perch':state.hand?'follow':'idle');
      }
    }
  }

  function mood(t,dt) {
    const m=state.mode, u=state.phase;
    petTime=Math.max(0,petTime-dt);
    timid=Math.max(0,timid-dt);
    startled=Math.max(0,startled-dt);
    look=Math.max(0,look-dt);
    const age=t-caughtAt;
    state.carried=age<2.2 ? ease(age/.22):0;
    state.prizeSize=age<2.2 ? 1-ease((age-1.57)/.51) :
      (m==='chase' && state.bell ? ease(u/.38)*ease((2.8-u)/.4):0);
    if(age>=1.49 && age-dt<1.49) emit('release');
    state.search=m==='idle' ? ease(lost*3)*ease((2.91-lost)/.93)*Number(previousHand>0) : 0;
    state.surprise=Math.max(ease(startled*1.7),m==='sneeze'?ease((.62-u)*3):0);
    state.shy=ease(Math.min(timid,1.5-timid)*2.15);
    state.imp=Math.max(look,state.mode==='chase' ? .75:0);
    const p=state.play;
    state.wave=m==='wave'?ease(Math.min(u,1.5-u)*4):p.farewell==='wave'?p.goodbye:
      p.requested==='wave'?p.answer:0;
    state.imp=Math.max(state.imp,p.mood==='mischievous' ? .67:0);
    state.pride=Math.max(state.pride,p.delight*.65);
    state.nuzzle=ease(petTime*3);
    state.pride=Math.max(state.pride-dt,0,state.flash*.67);
    state.cuddle+=((m==='perch' && cup>.25 ? 1:0)-state.cuddle)*damp(4,dt);
    const nap=(m==='perch' && !petTime && openTime>5.24) || (m==='follow' && !p.kind && stillTime>8);
    state.sleepy+=((nap?1:0)-state.sleepy)*damp(nap?2.3:9,dt);
    state.sleepy=Math.max(state.sleepy,1-ease(state.opening*2));
    state.waking=ease((1-state.opening)*2)*ease(state.opening*4);
    state.yawn=m==='perch' ? Math.sin(Math.PI*ease((openTime-4.04)/1.2)) : 0;
    if(m==='perch' && openTime>=4.17 && openTime-dt<4.17) emit('yawn');
    if(m==='follow' && stillTime>=1.13 && stillTime-dt<1.13) emit('question');
    state.joy=Math.max(petTime,p.delight,p.goodbye*.52,state.flash*.71,m==='sneeze' && u>.49 ? .83:0);
    if(t>nextBlink+.18) nextBlink=t+1.9+random()*2.7;
    const blinkAt=age=>Math.sin(Math.PI*clamp(age/.175,0,1));
    state.blink=Math.max(ease(petTime*4),ease(state.sneeze*2),state.sleepy,blinkAt(t-nextBlink),
      m==='sneeze'?Math.max(blinkAt(u-.46),blinkAt(u-.72)):0);
    state.paddle+=dt*(4.48+Math.min(5,vel.length()*3.75)+state.pride*4+(p.mood==='excited'?3.7:0));
  }
  // Bounded substeps give the spring the same response at 72 and 90 Hz.
  function step(delta, hands=[], touches=[], eyeZ=.8, eyeX=0, eyeY=.22) {
    const dt=clamp(delta||0,0,.05);
    events.length=0;
    state.time+=dt; state.phase+=dt;
    const t=state.time;
    eyeZ=Number.isFinite(eyeZ)?eyeZ:.39;
    state.ceiling=clamp(eyeZ-.35,-.35,1.55);
    const second=input(hands,touches,dt);
    state.opening=ease((t-wakingAt)/.61);
    if(state.opening<1) {
      const land=ease(t/1.68);
      state.butterfly.set(nest.x+.31*scale*(1-land)*Math.cos(t*4),nest.y+.23*(1-land)-.016*land,nest.z+.079);
    }
    const hoop=state.hoop;
    if(hoop) {
      hoop.z=Math.min(.078+.041*Math.sin(state.count*2.2+state.route),state.ceiling-.045);
      if(hoop.alt) hoop.alt.z=hoop.z;
    }
    if(state.mode==='thread' && state.ceiling<=.015) enter('idle');
    if(state.mode==='thread') thread(locked);
    else if(state.mode==='festival') festival(state.phase,eyeZ,eyeX,eyeY);
    else if(state.count===COUNT) homecoming();
    else { play(t,second); assist(dt); }
    invitations(dt,aim,stillTime);
    const big=state.mode==='festival', returning=state.count===COUNT && !big;
    aim.z=Math.min(aim.z,state.ceiling);
    if(!big) {
      aim.x=clamp(aim.x,-.77,.77);
      aim.y=clamp(aim.y,-.52,.56);
    }
    const rate=state.mode==='thread'?25:big?18:state.mode==='idle'?7:15;
    const steps=Math.max(1,Math.ceil(dt*100)), h=dt/steps;
    for(let i=0;i<steps;i++) {
      path.subVectors(aim,pos);
      vel.addScaledVector(path,h*rate*rate).multiplyScalar(1/(1+1.79*rate*h));
      vel.clampLength(0,big?3.6:returning?2.35:1.55);
      pos.addScaledVector(vel,h);
    }
    pos.z=Math.min(pos.z,state.ceiling);
    if(big && state.regal>.32) pos.z=Math.min(pos.z,-.45);
    const baby=state.mode==='perch'||returning;
    state.growth+=((returning?0:state.count)-state.growth)*damp(returning?5.2:6.3,dt);
    const size=big?1.45+2.47*state.regal:baby ? .74:1+state.count*.064;
    state.size+=(size-state.size)*damp(returning?7:4.3,dt);
    state.still=ease((stillTime-.36)/.72);
    state.tilt+=((state.still*.28+.071*Math.sin(t*2.8)-clamp(vel.x*.33,-.68,.68))-state.tilt)*damp(7,dt);
    state.flash=Math.max(0,state.flash-dt*1.9);
    state.sneeze=Math.max(0,state.sneeze-dt*2.5);
    mood(t,dt);
    return state;
  }
  return { state, step };
}
