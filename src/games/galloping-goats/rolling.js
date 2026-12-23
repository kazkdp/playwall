import { clamp, GUTTER, HALF, R, REST, targets } from './layout.js';

const STEP = 1/240;
const LIP = .002;
const TILT = 5 / 7; // moment of inertia of a solid rolling sphere
export const PUSH = .111;

export function machine(size, onEvent = () => {}) {
  const { length, angle, scale } = size;
  const gravity = 9.81 / scale, slope = gravity * Math.sin(angle);
  const drag = .21 / scale;
  const holes = targets(length);
  for (const h of holes) h.flash=0;
  const balls = Array.from({length: 5}, (_, i) => ({
    id:i, mode:i ? 'store' : 'ready', x:0, s:REST, y:R, vx:0, vs:0, vy:0,
    time:0, cool:0, hole:-1, hand:null,
  }));
  const state = { balls, holes, shots:0, contacts:0, returns:0, hits:[0,0,0], ready:0 };
  let debt=0, refill=0, rack=1;
  const sin=Math.sin(angle), cos=Math.cos(angle);
  let owner=null, originX=0, originS=0, lastS=0, speed=0, still=0;
  function set(b, mode) { b.mode=mode; b.time=0; }
  function reset(b) {
    set(b,'ready');
    b.x=0; b.s=REST; b.y=R; b.vx=b.vs=b.vy=0; b.hole=-1; b.hand=null;
    state.ready=b.id; owner=null;
  }
  function cancel() {
    if (owner !== null) reset(balls[state.ready]);
  }
  function release(b, hand) {
    const ds=b.s-REST;
    // Roll-out distance on this particular deck. Only the final 10% of
    // power comes from speed. Faster than an easy sweep buys nothing.
    const run=length*(.04+.93*clamp(ds/PUSH)+.10*clamp(speed/.52));
    const v=Math.sqrt(2*(slope*TILT+drag)*run);
    const yaw=clamp(Math.atan2(b.x,ds),-.93,.93);
    b.vx=v*Math.sin(yaw); b.vs=v*Math.cos(yaw);
    b.hand=owner; owner=null;
    state.ready=-1; state.shots++; refill=.37;
    set(b,'roll'); onEvent('launch',b,v);
    hand.buzz?.(.12,23);
  }
  // IWSDK's grab requires select. Use PlaySystem's tracked grip/palm in the
  // sloping deck basis to measure a contact stroke without a grab gesture.
  function input(hands,dt) {
    if (state.ready<0 || !dt) return;
    const b=balls[state.ready];
    for (let i=0;i<hands.length;i++) {
      const h=hands[i], p=h.shape?.palm || h;
      if (owner!==null && owner!==h.id) continue;
      const x=(p.x-size.x)/scale, dy=(p.y-size.y)/scale, dz=(size.near-p.z)/scale;
      const s=dz*cos+dy*sin, above=(dy*cos-dz*sin-R)*scale;
      if (!Number.isFinite(s+x+above) || Math.abs(above)>.112) continue;
      if (owner===null) {
        if (Math.abs(x)*scale>.093 || (s-REST)*scale<-.115 || (s-REST)*scale>.048) continue;
        originX=x; lastS=originS=s; speed=still=0;
        owner=h.id; set(b,'push');
        return;
      }
      const delta=s-lastS, push=s-originS;
      if (Math.abs(delta)*scale>.145 || Math.abs(x-originX)*scale>.17 || push<-.07) {
        cancel(); return;
      }
      speed+= (clamp(delta*scale/dt,0,.65)-speed)*clamp(18*dt);
      still=delta<.0007 ? still+dt : 0;
      lastS=s;
      if (push>b.s-REST) {
        b.s=REST+Math.min(push,PUSH);
        b.x=clamp((x-originX)*(b.s-REST)/push,-.133,.133);
      }
      if (b.s-REST>=PUSH-1e-5 || (b.s-REST>.024 && (still>.075 || push<b.s-REST-.006))) release(b,h);
      return;
    }
    cancel();
  }
  function impact(b,name,v) {
    if (b.cool<=0 && v>.045) { onEvent(name,b,v); b.cool=.052; }
  }
  function drain(b) {
    set(b,'chute'); b.vx=b.vs=0;
    onEvent('drain',b);
  }
  function score(b,index) {
    b.hole=index;
    const h=holes[index]; h.flash=1;
    state.hits[h.kind]++;
    set(b,'drop'); onEvent('hit',b,h.kind);
  }

  function roll(b,dt) {
    const grounded=b.y>=R-.0001 && b.vy<=0;
    const v=Math.hypot(b.vx,b.vs);
    if (grounded && v>0) {
      const slow=Math.max(0,1-drag*dt/v);
      b.vx*=slow; b.vs*=slow;
    }
    b.vs-=slope*dt*(grounded?TILT:1);
    b.vy-=gravity*cos*dt;
    b.x+=b.vx*dt; b.s+=b.vs*dt; b.y+=b.vy*dt;
    if (Math.abs(b.x)>HALF-R) {
      b.x=Math.sign(b.x)*(HALF-R);
      impact(b,'rail',Math.abs(b.vx));
      b.vx*=-.69; b.vs*=.965; b.vy=Math.max(b.vy,Math.abs(b.vx)*.14);
    }
    if (b.s>length-R) {
      b.s=length-R;
      impact(b,'rail',b.vs); b.vy=Math.max(b.vy,.123*b.vs);
      b.vs*=-.56; b.vx*=.93;
    }
    if (b.s<.034 || b.time>5.5) { drain(b); return; }
    // Sphere against the nearest point of the circular mouth. Gravity
    // acts freely over the void. Glancing blows retain tangential momentum.
    let over=false;
    for (let i=0;i<holes.length;i++) {
      const h=holes[i], dx=b.x-h.x, ds=b.s-h.s;
      const d=Math.hypot(dx,ds), gap=h.r-d;
      if (gap<-.007) continue;
      if (gap>0) over=true;
      if (gap>0 && b.y<-.009) { score(b,i); return; }
      if (gap>R || d<1e-8) break;
      const dy=Math.max(0,b.y-LIP), inward=Math.max(0,gap);
      const dist=Math.hypot(inward,dy);
      if (dist<R && dist>1e-7) {
        const nx=-inward*dx/(d*dist), ns=-inward*ds/(d*dist), ny=dy/dist;
        const pen=R-dist;
        b.x+=nx*pen; b.s+=ns*pen; b.y+=ny*pen;
        const speed=-(b.vx*nx+b.vs*ns+b.vy*ny);
        if (speed>0) {
          const bounce=speed*(speed>.16?1.27:1);
          b.vx+=nx*bounce; b.vs+=ns*bounce; b.vy+=ny*bounce;
          if (speed>.09) { state.contacts++; impact(b,'rim',speed); }
        }
        if (gap>0) {
          const f=1-1.25*dt;
          b.vx*=f; b.vs*=f;
        }
      }
      break;
    }
    if (!over && b.y<R) {
      b.y=R;
      if (b.vy<-.29) { impact(b,'bounce',-b.vy); b.vy*=-.23; }
      else b.vy=0;
    }
  }
  function collide(a,b) {
    const dx=a.x-b.x, ds=a.s-b.s, d=Math.hypot(dx,ds);
    if (d>=R*2 || !d || a.y<.01 || b.y<.01) return;
    const nx=dx/d, ns=ds/d, p=R-d*.5;
    a.x+=p*nx; a.s+=p*ns; b.x-=p*nx; b.s-=p*ns;
    const impulse=.83*((b.vx-a.vx)*nx+(b.vs-a.vs)*ns);
    if (impulse>0) {
      a.vx+=nx*impulse; a.vs+=ns*impulse;
      b.vx-=nx*impulse; b.vs-=ns*impulse;
      impact(a,'bounce',impulse);
    }
  }
  function step(dt) {
    refill-=dt;
    for (let i=0;i<holes.length;i++) holes[i].flash=Math.max(0,holes[i].flash-dt*2.7);
    for (let i=0;i<balls.length;i++) {
      const b=balls[i];
      b.cool-=dt; b.time+=dt;
      switch (b.mode) {
        case 'roll':
          roll(b,dt);
          if (b.mode==='roll') for (let j=0;j<i;j++) if(balls[j].mode==='roll') collide(b,balls[j]);
          break;
        case 'drop': {
          const h=holes[b.hole];
          b.x+=(h.x-b.x)*dt*28; b.s+=(h.s-b.s)*dt*28;
          b.y-=dt*(.62+gravity*b.time);
          if (b.y<-.082) drain(b);
          break;
        }
        case 'chute':
          b.y=Math.max(-.077,b.y-dt*1.2);
          if (b.time>.24) {
            b.x=GUTTER; b.s=length-.03; b.y=.017;
            set(b,'return'); onEvent('return',b);
          }
          break;
        case 'return':
          b.s-=dt*(.48+b.time*1.55);
          if (b.s<.097) b.y-=dt*1.5;
          if (b.s<.039) { state.returns++; set(b,'store'); onEvent('rack',b); }
          break;
        case 'feed': {
          const u=clamp(b.time/.245);
          b.x=.255*(1-u)*(1-u);
          b.s=REST; b.y=R-.059*Math.max(0,1-u*3)+.003*Math.sin(u*Math.PI);
          if (u===1) { reset(b); onEvent('cup',b); }
          break;
        }
      }
    }
    if (state.ready===-1 && refill<=0) {
      for (let i=0;i<balls.length;i++) {
        rack=(rack+1)%balls.length;
        if (balls[rack].mode==='store') {
          state.ready=-2; set(balls[rack],'feed'); break;
        }
      }
    }
  }
  return {
    state, cancel,
    update(dt,hands,enabled=true) {
      if (enabled) input(hands,dt); else cancel();
      debt+=dt;
      while(debt>=STEP) { step(STEP); debt-=STEP; }
    },
  };
}
