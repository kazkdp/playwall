// Table coordinates in metres at nominal size, +Z towards the player.
// The simulation owns every jewel, including those on the recovery pads.
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export function ease(n) { n = clamp(n); return n*n*(3-2*n); }
export const value = [1, 2, 2, 3, 3, 4, 5, 6, 8, 10];
export const WARN = [.92, .78, .65];
export const SNAP = .15;
const OPEN = [1.75, 1.2, .88];
const FINALE = [9,7,6,8,5,3];
const pt = (x=0,y=0,z=0) => ({x,y,z});
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

export function layout(w,h,eye,glassZ) {
  const scale = Math.min(.94,w/1.12,h/.66);
  const depth = clamp(eye.z-.49,.24,.54)/scale;
  const y = clamp(eye.y-.31, -.5*h+.173*scale,.5*h-.25*scale);
  // Keep the recovery pads outside Home's 22 cm exclusion circle.
  const x = Math.min(0,w*.5+.045-.22-.35*scale);
  return {width:w,height:h,scale, x, y, glassZ, depth, chest:pt(0,-.104,depth+.222),
    bell:pt(-.252,-.096,depth+.161)};
}

function hand(id) {
  return {id, p:pt(), from:pt(), to:pt(), offset:pt(), down:false, valid:false,
    pinchAge:0, lost:0, held:null, blocked:false, mode:null, touching:false};
}
function guardian() {
  return {age:0, phase:'hidden', count:0, stage:0, gold:false, gild:0,
    scale:1.61, key:0, jaw:0, warn:0, nextTick:0, mood:'', feint:0, dodge:0,
    travel:0, x:0, y:0, z:0, popped:0};
}
function gem(i) {
  return {i,slot:0,deal:0,kind:0,status:'hidden',owner:null,clear:false,
    x:0,y:0,z:0,age:0,from:pt(),to:pt()};
}
export function round(table) {
  return {table,phase:'idle',age:0,time:0,elapsed:0,lights:0,run:0,score:0,combo:0,
    best:0,banked:0,fill:new Int8Array(40),caught:0,tier:0,wind:0,windAngle:0,toy:pt(),key:pt(),
    croc:guardian(),hands:[hand('left'),hand('right')],
    gems:Array.from({length:24},(_,i)=>gem(i))};
}
function phase(c,name) { c.phase=name; c.age=0; }
// One continuous character. A new offer only uses free slots, so a hand
// can carry the previous steal and a dropped jewel never stops the game.
function deal(s,c,emit) {
  phase(c,'rise');
  c.mood=''; c.locked=false; c.popped=0; c.count++; c.warn=0; c.dodge=0;
  c.stage=s.elapsed<7 ? 0 : s.elapsed<17 ? 1 : 2;
  c.duration=OPEN[c.stage];
  c.start=c.travel; c.lastX=c.x; c.lastFeint=c.feint;
  let n=0;
  const total=c.gold ? 12 : c.stage ? 2 : 1;
  for (const g of s.gems) {
    if (g.status!=='hidden') continue;
    g.deal=c.count; g.slot=n;
    g.kind=c.gold ? FINALE[n%6] : s.phase==='idle' ? 3 :
      (c.count*3+s.run+n*2)%5+(c.stage===2 || n===1 ? 5 : 0);
    g.status='mouth'; g.age=0; g.clear=false; g.owner=null;
    if (++n===total) break;
  }
  emit('rise',c);
}
function retreat(c) {
  c.start=c.travel; c.startJaw=c.jaw; c.warn=0;
  phase(c,'retreat');
}
function pose(s,c) {
  const a=c.age;
  c.gild=c.gold ? ease((s.elapsed-25)/.38) : 0;
  c.scale=1.61+.11*c.gild;
  const k=c.scale;
  if (c.phase==='rise') {
    c.travel=c.start+(1-c.start)*ease(a/.46);
    c.jaw=ease((a-.08)/.38);
  } else if (c.phase==='retreat') {
    c.travel=c.start*(1-ease(a/.55)); c.jaw=c.startJaw;
  } else if (c.phase==='warn') c.jaw=1-(.035+.05*c.warn)*Math.sin(a*44)**2;
  else if (c.phase==='snap') c.jaw=c.startJaw*(1-ease(a/SNAP));
  else if (c.phase==='react') {
    c.jaw=c.mood==='laugh' ? .44*Math.sin(a*15)**2 : .12*Math.sin(a*7)**2;
    c.travel=1-.21*ease(a/.43);
  } else if (c.phase==='open') c.jaw=1;
  // A single dodge per opening. Stop the head before the bite so an exit
  // is always measured against a predictable front lip.
  if (c.phase==='rise') {
    c.feint=c.lastFeint*(1-ease(a/.38));
    c.x=c.lastX*(1-ease(a/.38));
  } else c.x=c.feint*c.dodge;
  c.y=.05+.006*Math.sin(s.time*2.9)-.055*(1-c.travel)+.012*c.gild;
  c.z=s.table.depth-(s.table.depth+.34)*(1-c.travel)-.031*c.feint;
  for (const g of s.gems) if (g.status==='mouth') {
    const i=g.slot;
    g.x=c.x+(c.gold ? (i%4-1.5)*.057 : c.stage ? (i-.5)*.128 : 0);
    g.z=c.z+(c.gold ? .034-Math.floor(i/4)*.052 : .009-.019*c.feint);
    g.y=c.y+(.049*(1-c.jaw)-.004)*k+(c.gold ? .013*Math.sin(i*4)+.009 : 0);
  }
}
// Sweep physical motion in short steps. Only the front and sides are exits:
// going through the floor, hinge or roof cannot steal a jewel.
export function outside(g,c) {
  return g.z>c.z+.071*c.scale ||
    (Math.abs(g.x-c.x)>.112*c.scale && g.z>c.z-.124*c.scale);
}
function detach(s,g) {
  for (const h of s.hands) if (h.held===g) {h.held=null; h.blocked=true;}
  g.owner=null;
}
function reclaim(s,c,emit) {
  let caught=false;
  for (const g of s.gems) if (g.deal===c.count&&!g.clear&&g.status!=='hidden') {
    if (g.owner) caught=true;
    detach(s,g); g.status='hidden';
  }
  if (caught) { s.combo=0; s.caught++; }
  c.mood=caught||!c.popped?'laugh':'sulk';
  phase(c,'react');
  emit(caught?'caught':c.mood,c);
}
function guard(s,c,dt,emit) {
  c.age+=dt;
  if (c.phase==='hidden') {
    if (s.phase!=='play' && s.phase!=='idle') return;
    deal(s,c,emit);
  }
  c.key+=dt*(1.25+c.warn*13);
  if (c.phase==='rise' && c.age>=.46) { c.travel=1; c.feint=0; phase(c,'open'); }
  if (c.phase==='open' && s.phase==='play') {
    let closest=null, distance=.185;
    for (const h of s.hands) if (h.valid && !h.held) {
      for (const g of s.gems) if (g.status==='mouth') {
        const d=dist(h.p,g);
        if (d<distance) { closest=h; distance=d; }
      }
    }
    const grabbed=s.hands[0].held?.deal===c.count || s.hands[1].held?.deal===c.count;
    const alarm=closest || grabbed || c.popped;
    if (alarm || c.age>=c.duration) {
      // A hand already on the jewel starts the clock but never gets
      // dragged by the evasion. The first steal is free of time pressure.
      const side=closest && closest.p.x!==0 ? Math.sign(closest.p.x) : (c.count%2 ? 1 : -1);
      c.dodge=closest && !grabbed && !c.popped ? -side*[.042,.068,.085][c.stage] : 0;
      phase(c,'warn'); c.nextTick=0; emit('warning',c);
    }
  }
  if (c.phase==='warn') {
    c.warn=clamp(c.age/WARN[c.stage]);
    if (c.dodge && !c.popped && !c.locked)
      c.feint=ease(c.age/.21);
    if (c.age>=c.nextTick) {emit('tick',c); c.nextTick=c.age+.204-.146*c.warn;}
    if (c.warn>=1) {c.startJaw=c.jaw; phase(c,'snap');}
  }
  if (c.phase==='react' && c.age>.43) deal(s,c,emit);
  if (c.phase==='retreat' && c.age>=.55) {
    phase(c,'hidden'); c.travel=0;
  }
  pose(s,c);
}
function drop(s,h) {
  const g=h.held;
  detach(s,g);
  if (!g.clear) { g.status='mouth';return; }
  g.status='fall'; g.age=0;
  g.from.x=g.x; g.from.y=g.y; g.from.z=g.z;
  const side=h.id==='left'?-1:1;
  g.to.x=side*(.19+.052*(g.i%4)); g.to.y=-.144;
  g.to.z=s.table.depth+.11+.049*(Math.floor(g.i/4)%2);
}
function bank(s,h,emit) {
  const g=h.held;
  detach(s,g); g.status='bank'; g.age=0;
  g.from.x=g.x; g.from.y=g.y; g.from.z=g.z;
  s.combo++; s.best=Math.max(s.best,s.combo);
  const before=s.score;
  s.score+=value[g.kind]+Math.min(s.combo-1,5); s.banked++;
  for (let i=before;i<Math.min(s.score,s.fill.length);i++) s.fill[i]=i===before?g.kind:1;
  emit('bank',g,h);
  if (s.phase==='idle') {
    phase(s,'count'); s.lights=1; emit('light');
    retreat(s.croc);
  }
}
function inChest(b,p,down) {
  return Math.abs(p.x-b.x)<.151 && Math.abs(p.z-b.z)<.108 &&
    p.y>b.y-.083 && p.y<b.y+(down ? .078 : .165);
}
function carry(s,h,emit) {
  const g=h.held, c=s.croc, p=h.p;
  g.x=p.x+h.offset.x; g.y=p.y+h.offset.y; g.z=p.z+h.offset.z;
  if (g.deal===c.count && g.clear && (c.phase==='warn'||c.phase==='snap') && !outside(g,c)
     && g.z>c.z-.118*c.scale && Math.abs(g.y-c.y)<.07*c.scale) g.clear=false;
  if (!g.clear && outside(g,c)) {
    g.clear=true; c.popped=s.time; emit('steal',g,h);
  }
  if (!g.clear) {
    g.x=clamp(g.x,c.x-.11*c.scale,c.x+.11*c.scale);
    g.y=clamp(g.y,c.y-.026*c.scale,c.y+(.028+.055*c.jaw)*c.scale);
    g.z=Math.max(g.z,c.z-.12*c.scale);
  }
  const b=s.table.chest;
  // Include the tracked grip in the funnel. Small tables still accept a
  // centre-of-palm deposit if the pinch attached at the edge of a jewel.
  if (g.clear && (inChest(b,g,h.down)||inChest(b,p,h.down))) bank(s,h,emit);
  else if (!h.down) {drop(s,h); emit('drop',g);}
}
function interact(s,h,emit) {
  if (s.phase==='prize') {
    const nearBell=dist(h.p,s.table.bell)<.085, nearKey=dist(h.p,s.key)<.075;
    if (s.age>.48&&!h.touching) {
      if (nearBell) {
        const next=round(s.table);
        next.run=s.run+1; next.time=s.time;
        Object.assign(s,next); phase(s,'count'); s.lights=1;
        emit('bell'); emit('light'); return;
      }
      if (nearKey) {s.wind=3.6; emit('wind',s.key,h);}
    }
    h.touching=nearBell||nearKey;
    return;
  }
  if (s.phase!=='idle'&&s.phase!=='play') return;
  if (!h.held && h.down && !h.blocked) {
    let candidate=null, best=Infinity;
    for (const g of s.gems) {
      const c=s.croc;
      if (g.status!=='loose' && !(g.status==='mouth'&&
        (c.phase==='open'||c.phase==='warn')&&h.p.z>c.z-.116*c.scale)) continue;
      const d=dist(h.p,g);
      const easy=g.status==='loose'||s.phase==='idle';
      // A fresh pinch inside the jaws counts. Sweeping a closed fist
      // across the counter cannot vacuum up each successive offer.
      if (!easy && (h.pinchAge>.19 || h.p.z>c.z+.057*c.scale)) continue;
      if (d>(easy ? .081 : .058-.005*c.stage)/s.table.scale**.6) continue;
      if (d<best) {best=d;candidate=g;}
    }
    if (candidate) {
      const g=h.held=candidate;
      if (g.status==='mouth') s.croc.locked=true;
      g.status='held'; g.owner=h.id;
      h.offset.x=g.x-h.p.x; h.offset.y=g.y-h.p.y; h.offset.z=g.z-h.p.z;
      emit('grab',g,h);
    }
  }
  if (h.held) carry(s,h,emit);
}
function finish(s,emit) {
  phase(s,'prize'); s.elapsed=30;
  s.tier=s.score>=68?3:s.score>=30?2:s.score>=10?1:0;
  for (const h of s.hands) {h.held=null; h.touching=false;}
  for (const g of s.gems) {g.status='hidden'; g.owner=null;}
  retreat(s.croc);
  emit('finish',s.table.chest);
}
function advance(s,dt,emit) {
  s.time+=dt; s.age+=dt;
  if (s.phase==='count') {
    if (s.lights<3 && s.age>=s.lights*.55) {s.lights++; emit('light');}
    if (s.age>=1.65) {phase(s,'play');emit('go');}
  } else if (s.phase==='play') {
    s.elapsed+=dt;
    if (s.elapsed>=30-1e-8) finish(s,emit);
    else if (s.elapsed>=25 && !s.croc.gold) {
      const c=s.croc;
      c.gold=true;
      // The same head turns gold. Preserve anything already in a hand.
      for (const g of s.gems) if (g.status==='mouth') g.status='hidden';
      for (const h of s.hands) if (h.held && !h.held.clear) h.held.clear=outside(h.held,c);
      const jaw=c.jaw;
      deal(s,c,emit);
      c.jaw=jaw; c.age=.08+.38*jaw;
      for (const h of s.hands) if (h.held&&!h.held.clear) h.held.deal=c.count;
      emit('gold',c);
    }
  } else if (s.phase==='prize') {
    s.wind=Math.max(0,s.wind-dt);
    s.windAngle+=dt*(s.wind>0?11:.45);
  }
  guard(s,s.croc,dt,emit);
  for (const g of s.gems) {
    g.age+=dt;
    if (g.status==='fall'||g.status==='bank') {
      const banked=g.status==='bank', target=banked?s.table.chest:g.to;
      const f=clamp(g.age/(banked ? .19:.34));
      g.x=g.from.x+(target.x-g.from.x)*f;
      g.z=g.from.z+(target.z-g.from.z)*f;
      g.y=g.from.y+(target.y-g.from.y)*f*f+.035*Math.sin(f*Math.PI);
      if (f===1) g.status=banked?'hidden':'loose';
    }
  }
}
const silent=()=>{};
export function update(s,delta,inputs,emit=silent) {
  const dt=clamp(delta,0,.1), steps=Math.max(1,Math.ceil(dt*120));
  for (const h of s.hands) {
    const input=inputs[0]?.id===h.id?inputs[0]:inputs[1]?.id===h.id?inputs[1]:null;
    const shape=input?.shape;
    if (!h.held) h.mode=shape&&shape.curl>.67&&shape.pinch<.65?'palm':'tip';
    const p=shape?.[h.mode]??input;
    if (!p||!Number.isFinite(p.x+p.y+p.z)) {
      h.valid=false; h.lost+=dt;
      if (h.lost>.14) {if (h.held) drop(s,h); h.down=false;}
      continue;
    }
    const wasDown=h.down;
    const pinch=shape?.pinch>(wasDown ? .42 : .72);
    const fist=shape?.curl>(wasDown ? .5 : .74);
    h.down=!!(input.active||input.start||input.squeeze||pinch||fist);
    if (!h.down) h.blocked=false;
    if (!wasDown || !h.down) h.pinchAge=0;
    h.releasing=!!h.held&&wasDown&&!h.down;
    const {scale,y,glassZ}=s.table;
    h.to.x=(p.x-s.table.x)/scale; h.to.y=(p.y-y)/scale; h.to.z=(p.z-glassZ)/scale;
    Object.assign(h.from,h.valid && dist(h.p,h.to)<.52/scale?h.p:h.to);
    h.valid=true; h.lost=0;
  }
  for (let j=1;j<=steps;j++) {
    advance(s,dt/steps,emit);
    for (const h of s.hands) if (h.valid) {
      if (h.releasing) h.down=j<steps;
      if (h.down) h.pinchAge+=dt/steps;
      const k=j/steps;
      h.p.x=h.from.x+(h.to.x-h.from.x)*k;
      h.p.y=h.from.y+(h.to.y-h.from.y)*k;
      h.p.z=h.from.z+(h.to.z-h.from.z)*k;
      interact(s,h,emit);
    }
    const c=s.croc;
    if (c.phase==='snap'&&c.age>=SNAP) {
      emit('clack',c); reclaim(s,c,emit); c.warn=0;
    }
  }
}
