import { skirt } from './clearance.js';
import { V,clamp,ease } from './layout.js';
import { reachable,busy,onBridge,ground,turnTo,leave,hang,float } from './trouble.js';
import { react } from './reactions.js';
import { roofed } from './dragonfly.js';

const pi=Math.PI;
const hand=(s,p,r)=>s.palms.find(h=>h.seen&&!h.grip&&!h.locked&&
  (h.p.distanceToSquared(p)<r*r||h.hasTip&&h.tip.distanceToSquared(p)<r*r));
function thanks(s,t,h,a){
  h?.buzz?.(.12,30);
  if(t.thanked)return;
  t.thanked=true;
  a??=onBridge(s,0)[0];
  if(a){a.wave=.95;a.thanks=h?.p.clone();a.thanksUntil=s.clock+.95;s.emit('saved',a.p,a.type)}
  for(const b of onBridge(s,0))if(b!==a)b.cheerAt=s.clock+.12+.073*(b.id%5);
}
function done(s,t){
  t.watch=null;
  for(const a of t.friends)a.hold=false;
  turnTo(t,'done');
}
// One quiet cue before the guests arrive. Reserve a moving patch of path,
// never a particular actor index. A hand may take anyone away at any time.
function guest(cue,count,play){
  return {step(s,t,dt){
    const l=s.layout;
    if(t.mode==='wait'){
      if(!busy(s,2))return;
      const mid=l.depth/2;
      t.friends=onBridge(s,0).sort((a,b)=>Math.abs(a.p.z-mid)-Math.abs(b.p.z-mid));
      t.p=V(l.x-t.dir*.27,l.y+.17,mid);t.watch=t.p;
      t.items=Array.from({length:count},(_,i)=>({i,p:V(),scale:0,yaw:0,pitch:0,open:0}));
      for(const a of t.friends)react(a,a.id%2?'freeze':'hide',s.clock,1.6,.055*(a.id%4));
      s.emit(cue,t.p);turnTo(t,'sign');
    }
    if(t.mode==='sign'){
      if(t.time<1.35)return;
      turnTo(t,'visit');
    }
    play(s,t,dt);
  }};
}

// A shoal breaks the surface in a travelling fan. A sideways palm turns
// a fish back. A flat one gives it a second, smaller leap.
export const fish=guest('splosh',5,(s,t)=>{
  const l=s.layout,mid=l.depth/2,high=l.y-l.floor+.21;
  let lead;
  for(const q of t.items){
    const i=q.i,v=(t.time-i*.36)/2.4;
    if(v<0||v>1){q.scale=0;continue}
    const k=2*v-1;
    q.scale=ease(v*12)*ease((1-v)*12)*(.82+.08*(i%3));
    q.p.set(l.x+t.dir*.51*k,l.floor+(high+.035*Math.sin(i*5))*(1-k*k),mid+(i-2)*Math.min(.084,l.span*.15));
    q.yaw=t.dir*pi/2;q.pitch=Math.atan2(2*high*k,.51);
    // Arc under the head as one continuous flight, including the approach.
    q.p.z+=Math.min(.32,l.span*.32)*ease((k+.35)*1.8);
    reachable(s,q.p,.58,-.51);
    const h=!q.bounce&&hand(s,q.p,.105);
    if(h){
      q.bounce=v;q.back=Math.abs(h.n.y)<.45;s.emit('boing',q.p);thanks(s,t,h);
    }
    if(q.bounce){
      const b=(v-q.bounce)/(1-q.bounce);
      q.p.y+=.3*Math.sin(b*pi);q.pitch-=.85*Math.cos(b*pi);
      if(q.back){q.p.x-=t.dir*1.4*(v-q.bounce);q.yaw+=pi*ease(b*5)}
    }else if(!q.passed&&v>.47){
      q.passed=true;
      const a=onBridge(s,0).find(a=>Math.abs(a.p.z-q.p.z)<.094);
      if(a){
        if(!t.lost.length&&i===2)hang(s,a,t.dir);
        else react(a,'duck',s.clock,.68);
      }
    }
    if(q.bounce)skirt(s,q.p,.075);
    if(!lead||Math.abs(k)<lead.dist){q.dist=Math.abs(k);lead=q}
  }
  if(lead)t.watch=lead.p;
  if(t.time>4)done(s,t);
});

// Each arrival weighs down the same curve that supports the walkers.
// Brush along the row or put a roof in the flight path before they settle.
export const ladybirds=guest('wing',6,(s,t,dt)=>{
  const l=s.layout;
  let load=0,alive=false;
  for(const q of t.items){
    const age=t.time-q.i*.54;
    if(age<0){alive=true;continue}
    const z=l.depth/2+(q.i-2.5)*Math.min(.077,l.span*.14);
    if(!q.from){
      if(!ground(s,z,q.p))q.p.set(l.x,l.y,z);
      q.p.x+=t.dir*(q.i%2?.036:.012);
      const k=ease(age/1.5);
      q.p.x-=t.dir*(1-k)*(.23+.05*Math.sin(q.i));
      q.p.y+=.34*(1-k)+.025*Math.sin(k*pi);
      q.scale=ease(age*3);q.open=1-ease((age-1.24)*4);q.yaw=t.dir*(1.3+.49*Math.sin(q.i));
      if(k<1)skirt(s,q.p,.04);
      if(!q.landed&&k===1){q.landed=true;s.emit('tread',q.p)}
      const h=hand(s,q.p,.108)||roofed(s,q.p);
      if(h||t.time>11+.08*q.i){
        q.from=q.p.clone();q.at=age;if(h)thanks(s,t,h);
      }else{load+=k;t.watch=q.p;alive=true}
    }
    if(q.from){
      const b=(age-q.at)/1.85;
      q.open=ease(b*9);q.scale=1-ease((b-.65)*3);
      q.p.copy(q.from);q.p.y+=b*.45;q.p.x-=t.dir*b*(.25+.12*Math.cos(q.i*4));
      q.p.z+=.075*Math.sin(b*7+q.i)*q.open;q.yaw+=dt*3;
      skirt(s,q.p,.04);
      if(b<1)alive=true;
    }
  }
  const w=s.track.sway;
  w.y+=(-.010*load-w.y)*Math.min(1,dt*6);
  for(const a of t.friends)if(a.mode==='walk'){
    a.hold=load>2.5;
    if(a.hold&&a.gag!=='brace')react(a,'brace',s.clock,2.7);
  }
  if(!alive){w.y=0;done(s,t)}
});

// Rime runs along the path and branches into a six-sided crown around
// the first pair of boots. Heat accumulates even if the hand goes away.
export const frost=guest('ice',9,(s,t,dt)=>{
  const a=t.friends[0],l=s.layout;
  if(a.mode!=='walk'){
    if(a.hand||a.mode==='pinch')thanks(s,t,a.hand??s.palms.find(h=>h.passenger===a),a);
    done(s,t);return;
  }
  a.hold=true;t.watch=a.p;
  const h=hand(s,a.p,.13)||roofed(s,a.p);
  t.warm=(t.warm??0)+dt*(h?1:0);
  const thaw=ease(t.warm/1.45+(t.time-9>0?(t.time-9)/2:0));
  if(thaw>=1){
    if(h)thanks(s,t,h,a);
    react(a,'dust',s.clock,.75);s.emit('ting',a.p);done(s,t);return;
  }
  for(const q of t.items){
    const i=q.i;
    const z=clamp(a.p.z-(8-i)*.041,l.sill,l.depth-l.sill);
    if(!ground(s,z,q.p))q.p.copy(a.p);
    q.scale=(i===8?1:.27)*ease((t.time-i*.17)*2)*(1-thaw);
    q.yaw=i*2.4;q.open=thaw;
  }
});

// A pulse of the bell reels up two threads. Tickle the underside or lift
// a passenger straight out. Released threads curl back inside the bell.
export const jellyfish=guest('tinkle',1,(s,t)=>{
  const q=t.items[0],l=s.layout,age=t.time;
  const near=ease(age/2),up=ease((age-2)*.7);
  if(!t.riders){
    t.riders=t.friends.slice(0,2);
    for(const a of t.riders)a.hold=true;
    t.center=t.riders[0].p.clone();
    if(t.riders.length>1)t.center.lerp(t.riders[1].p,.5);
  }
  q.p.copy(t.center);q.p.x+=t.dir*(-.38*(1-near)+.16*up);
  q.p.y+=.19+.15*up+.08*(1-near)+.014*Math.sin(4*age);
  q.p.z+=.36*up;
  reachable(s,q.p,.595,-.38);
  q.scale=ease(age*2);q.yaw=age*.36;t.watch=q.p;
  const h=s.palms.find(h=>h.seen&&!h.grip&&h.p.y<=q.p.y+.04&&h.p.distanceTo(q.p)<.17);
  if(!t.away&&(h||age>11||t.riders.some(a=>a.mode!==(t.lifted?'taken':'walk')))){
    t.away=age;
    const helper=h??s.palms.find(p=>t.riders.includes(p.passenger));
    if(helper)thanks(s,t,helper,helper.passenger??t.riders[0]);
    for(const a of t.riders){
      a.hold=false;
      if(a.mode==='taken'){a.from.copy(a.p);a.age=0;a.mode='return'}
    }
    s.emit('gloop',q.p);
  }
  if(t.away){
    const k=(age-t.away)/1.8;
    q.p.y+=k*.25;skirt(s,q.p,.092);q.scale*=1-ease(k);q.open=ease(k*3);
    if(k>=1)done(s,t);
  }else if(age>=2){
    for(const a of t.riders){
      if(!t.lifted)leave(s,a,'taken');
      a.p.copy(a.from);a.p.y+=(q.p.y-t.center.y-.10)*up;a.p.x+=(q.p.x-t.center.x)*up;
      a.p.z+=(q.p.z-t.center.z)*up;
      if(up>.8)reachable(s,a.p,.54);
      a.yaw+=.015;
    }
    t.lifted=true;
  }
});

// Two boots stuck in the same puddle. Each strand remembers the longest
// pull so a short reach or a tracking break doesn't undo it.
export const honey=guest('drip',2,(s,t,dt)=>{
  let stuck=false;
  for(const q of t.items){
    const a=t.friends[q.i];
    if(!a||q.free)continue;
    if(a.mode==='pinch'&&q.landed){
      q.open=Math.max(q.open,Math.min(1,a.p.distanceTo(q.p)/.09));
      if(q.open<1&&t.time<11){stuck=true;continue}
    }
    if(a.mode!=='walk'){
      a.hold=false;q.free=true;q.scale=0;
      if(a.mode==='pinch'||a.mode==='palm')thanks(s,t,a.hand??s.palms.find(h=>h.passenger===a),a);
      continue;
    }
    a.hold=true;
    const k=ease((t.time-q.i*.24)/2);
    q.puddle=ease((k-.84)/.16);q.yaw=t.dir<0?0:pi;
    q.p.copy(a.p);q.p.x-=t.dir*.24*(1-k);q.p.y+=.49*(1-k);
    if(k<.84)skirt(s,q.p,.055);
    q.scale=ease(t.time*3)*(.48+.52*k);
    t.watch=q.p;
    if(!q.landed&&k===1){q.landed=true;s.emit('gloop',q.p)}
    const h=hand(s,q.p,.13);
    if(h){
      q.start??=h.p.clone();
      q.open=Math.max(q.open,Math.min(1,q.start.distanceTo(h.p)/.084));
      q.rub=(q.rub??0)+dt;
    }else q.start=null;
    if(q.open>=1||q.rub>1.7||t.time>10+q.i||h&&k<.97){
      q.free=true;q.scale=0;a.hold=false;a.squash=.7;react(a,'dust',s.clock,.55);
      s.emit('pop',a.p);if(h)thanks(s,t,h,a);
    }else stuck=true;
  }
  if(!stuck)done(s,t);
});

// The friendly visit. Lantern flies tow the whole walking party up on
// seeds. A hand catches a rider or invites the swarm back down.
export const floating=guest('chime',12,(s,t)=>{
  const l=s.layout;
  if(!t.air){
    t.air=onBridge(s,0);
    for(const a of t.air)float(s,a,.19*t.dir,.24,.08*Math.cos(a.seed));
  }
  const h=hand(s,t.p,.14);
  if(!t.land&&(h||t.time>6||!t.air.some(a=>a.mode==='float'))){
    t.land=t.time;
    if(h)thanks(s,t,h,t.air[0]);
    for(const a of t.air)if(a.mode==='float'){a.from.copy(a.p);a.mode='return';a.age=0}
  }
  const fade=t.land?1-ease(t.time-t.land):1;
  t.p.set(l.x+t.dir*.16,l.y+.11,l.depth/2+.3);
  reachable(s,t.p,.54);
  for(const q of t.items){
    const a=q.i*2.4+t.time*2;
    q.p.copy(t.p);q.p.x+=.105*Math.sin(a);q.p.z+=.19*Math.cos(a);
    q.p.y+=.074*Math.sin(a*1.5);
    skirt(s,q.p,.028);
    q.scale=fade*ease(t.time*2)*(.83+.17*Math.cos(a*3));q.yaw=a;
  }
  if(!fade)done(s,t);
});
