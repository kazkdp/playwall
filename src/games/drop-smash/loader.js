import { Vector3 } from 'three';
import { batchSize, clamp, seat } from './layout.js';
import { colors } from './palette.js';
import { startRoll } from './rolling.js';

// A single carriage slides EMPTY. Once seated, the stock and its release
// point stay in the same column until the batch is finished.
export function loader(s) {
  const {L,stats,play,random}=s, {tray}=L;
  const rack={side:1,x:tray.x,type:'water',count:0,opening:0,loading:0};
  const cells=Array.from({length:batchSize},(_,i)=>seat(tray,i));
  let from=tray.x, pending=0, delay=0, elapsed=0, queued=null;
  function fill(sample,side,initial=false) {
    if(!initial && (pending || queued!==null || rack.opening>.02)) return false;
    const {type,color,fill}=sample;
    for(const b of s.pool) if(b.mode==='loaded') b.mode='idle';
    if(sample.mode==='held') sample.mode='idle';
    from=rack.x;
    rack.side=side;
    rack.type=type;
    rack.count=0;
    rack.loading=initial ? 0 : (from===side*tray.x ? .38:.74);
    elapsed=0;
    for(let i=0;i<batchSize;i++) {
      const b=s.spawn(type,'loaded',0,0,0,initial ? colors[i%colors.length]:color);
      b.fill=fill;
      b.slot=i;
      b.feed=true;
      b.scale=initial?1:0;
      rack.count++;
      position(b,0);
    }
    if(!initial) {
      stats.refills++;
      play('wood',null,.36);
    }
    return true;
  }
  function position(b,angle) {
    const {row,offset}=cells[b.slot];
    const u=.104, h=b.m.half*b.scale;
    b.p.set(rack.x+offset,tray.y+row*.229+u*Math.sin(angle)+h*Math.cos(angle),
      -tray.pivot+u*Math.cos(angle)-h*Math.sin(angle));
    b.q.setFromAxisAngle(axis,-angle);
  }
  const axis=new Vector3(1,0,0);
  function fire(all=true) {
    if(!rack.count || pending || queued!==null || rack.opening>.02) return false;
    // A quick tap while the carriage is arriving fires once, when seated.
    if(rack.loading) { queued=all; return true; }
    rack.single=!all; pending=all?rack.count:1;
    delay=.105;
    play('latch',null,.57);
    return true;
  }
  function launch(b) {
    b.mode='free'; b.age=0;
    b.p.applyMatrix4(L.toCourt);
    const {m}=b;
    // Give the lowest shelf the strongest push so the first row
    // rolls clear of the bottles dropping from the shelves above it.
    const speed=.34+.74/(1+cells[b.slot].row*1.8)+random()*.19;
    b.v.set(0,-.21,-speed);
    b.w.set(-3-random()*3,random()-.5,(random()-.5)*1.45);
    b.entering=true;
    if(m.glass) startRoll(b,Math.sqrt(2*Math.max(.02,b.p.y-L.top-m.r)/9.81));
    stats.sent++; rack.count--;
  }
  function update(dt) {
    if(rack.loading>0) {
      elapsed+=dt;
      const travel=rack.loading-.38;
      const t=travel>0 ? clamp(elapsed/travel):1;
      rack.x=from+(rack.side*tray.x-from)*t*t*(3-2*t);
      for(const b of s.pool) if(b.mode==='loaded'){
        const u=clamp((elapsed-travel-b.slot*.025)/.12);
        b.scale=u*u*(3-2*u);
      }
      if(elapsed>=rack.loading) {
        rack.loading=0;
        if(queued!==null) {
          const all=queued;
          queued=null;
          fire(all);
        }
      }
    }
    rack.opening=clamp(rack.opening+dt*(pending?8:-4));
    if(pending) delay-=dt;
    // Packed rows are released bottom first, with a brief clearance delay.
    // All columns in a row fall together without steering along x.
    const first=batchSize-rack.count, end=first+pending;
    for(const b of s.pool) if(b.mode==='loaded') {
      const active=pending && b.slot<end;
      position(b,active && !rack.single ? rack.opening*.4:0);
      if(active && delay<=0 && cells[b.slot].row===cells[first].row) {
        launch(b); pending--;
      }
    }
    if(pending && delay<=0) delay=.089;
  }
  return {rack,fill,fire,update};
}
