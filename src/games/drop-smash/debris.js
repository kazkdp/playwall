import { Vector3 } from 'three';
import { clamp, colors, far, surface, tread } from './layout.js';

export const capacities={sheets:16,shards:840,drops:432,foam:560,crowns:16,membranes:16,marks:216,trails:288};
const waterTint=0x94dcf6, tau=2*Math.PI, ribbonLife=[.265,.18,.124];
export const liquidKind={paint:0,water:1,cola:2};
export const lift=slot=>.003+(slot%40)*.00018;

function particles(n,L) {
  const pos=new Float32Array(n*3),vel=new Float32Array(n*3),rad=new Float32Array(n);
  const color=new Uint32Array(n),life=new Float32Array(n),stamp=new Uint8Array(n);
  const right=new Uint8Array(n),amount=new Float64Array(n);
  let cursor=0;
  function emit(zone,p,v,r,c,duration,dot=false,volume=0){
    // Cosmetic spray can recycle other mist, never a pending deposit.
    let i=cursor++%n;
    for(let j=0;amount[i]>0;j++){
      if(j===n)return false;
      i=cursor++%n;
    }
    amount[i]=volume;
    right[i]=zone===L.stairs;
    pos[3*i]=clamp(p.x,zone.min+r,zone.max-r);pos[3*i+1]=p.y;
    pos[3*i+2]=clamp(p.z,-far+r,-r);v.toArray(vel,i*3);
    rad[i]=r;color[i]=c;life[i]=duration;stamp[i]=dot;return true;
  }
  return {pos,vel,rad,color,life,stamp,right,amount,emit};
}
function rings(n,start=0) {
  return Array.from({length:n},(_,i)=>({slot:i+start,active:false,p:new Vector3(),v:new Vector3()}));
}
export function debrisField(s) {
  const {L,random}=s;
  const minX=L.rails[0]+.028,maxX=L.rails[1]-.028;
  const shards=particles(capacities.shards,L),drops=particles(capacities.drops,L),foam=particles(capacities.foam,L);
  const marks=rings(capacities.marks),trails=rings(capacities.trails,capacities.marks),crowns=rings(16),membranes=rings(16);
  const sheets=rings(capacities.sheets), flights=rings(120), eggs=rings(48), flows=rings(48,capacities.marks+capacities.trails), lists=[marks,trails,crowns,membranes,eggs,flights,sheets];
  const p=new Vector3(), v=new Vector3(), axis=new Vector3();
  let sheet=0,flight=0,eggIndex=0,mark=0,trailIndex=0,crown=0,tear=0,flow=0;
  // Units are fractions of a vessel. Only the core, sheet and
  // volume-bearing drops can spend them. Mist and glitter are visual.
  const volume={released:0,deposited:0};
  function paint(a,x,z,g,c,r,kind=liquidKind.paint){
    const stair=g.id>=0;
    if(stair)x=clamp(x,minX+.004,maxX-.004);
    a.p.set(x,g.y+lift(a.slot),z);
    a.g=g;a.color=c;a.kind=kind;a.foam=kind===liquidKind.cola;
    // Restrict the footprint before rasterizing. At an edge the shader
    // clips the shorter side without moving the impact to the tread centre.
    a.r=stair?Math.min(r,.32,L.stairs.width*.31):r;
    a.rz=stair?Math.min(a.r,.49*tread):a.r;
    a.birth=s.clock;a.age=0;a.active=true;a.seed=random()*6;a.dirty=true;
  }
  // Coalesce only on the same surface, retaining the original depth
  // slot and edge noise. A tread holds a shallow film before overflowing.
  function mixChannel(from,to,t,shift){
    return Math.round(((from>>shift)&255)*(1-t)+((to>>shift)&255)*t);
  }
  function deposit(a,g){
    const {x,z}=a.p,{color,kind}=a;
    let wet=null;
    for(const m of marks){
      if(!m.active||m.g!==g||m.kind!==kind)continue;
      if(((m.p.x-x)/m.r)**2+((m.p.z-z)/m.rz)**2<.58){wet=m;break;}
    }
    if(!wet){
      wet=marks[mark++%marks.length];
      paint(wet,x,z,g,color,a.r,kind);wet.retained=0;
    }else{
      const t=a.amount/(wet.retained+a.amount);
      wet.color=mixChannel(wet.color,color,t,16)<<16|mixChannel(wet.color,color,t,8)<<8|mixChannel(wet.color,color,t,0);
      wet.r=Math.min(g.id<0?1.6:.32,Math.hypot(wet.r,a.r));
      wet.rz=g.id<0?wet.r:Math.min(.49*tread,wet.r);
      wet.dirty=true;
    }
    wet.retained+=a.amount;
    const capacity=g.id<0?3:kind===liquidKind.water?.11:kind===liquidKind.cola?.19:.28;
    const excess=Math.max(0,wet.retained-capacity);
    wet.retained-=excess;
    return excess;
  }
  // Carry the liquid kind in the unused high byte of the RGB trail ink.
  function trail(x,z,g,ink,r=.026){
    paint(trails[trailIndex++%trails.length],x,z,g,ink&0xffffff,r,ink>>>24);
  }
  function pigment(x,z,g) {
    const used=Math.min(mark,marks.length);
    for(let i=0;i<used;i++){
      const a=marks[(mark-1-i+marks.length)%marks.length];
      if(a.active && a.g===g && ((a.p.x-x)/a.r)**2+((a.p.z-z)/a.rz)**2<.38)
        return a.color|(a.kind<<24);
    }
    return 0;
  }
  function jet(b,cap=false){
    axis.set(0,1,0).applyQuaternion(b.q);
    p.copy(b.p).addScaledVector(axis,b.m.half);
    for(let j=0;j<(cap?38:5);j++){
      v.copy(axis).multiplyScalar(3+random()*5);
      v.x+=random()*2-1;v.y+=random();v.z+=random()*2-1;
      foam.emit(b.zone,p,v,.005+.011*random(),j%3?0xffedcf:0x985332,.21+random()*.29);
    }
  }
  // A packet owns its launch data even after the shell slot is reused.
  // Marks, runoff and the crown belong to the receiving tread.
  // Visual ribbon follows the moving core. Only its rim separates
  // into droplets. Fast, aerated cola tears first, viscous paint last.
  function ribbon(a){
    const r=sheets[sheet++%sheets.length];
    if(r.active&&r.amount>0)return;
    r.amount=a.amount*.14;a.amount-=r.amount;
    r.active=true;r.age=0;r.zone=a.zone;r.kind=a.kind;r.color=a.color;
    r.p.copy(a.p);r.v.copy(a.v);
    r.life=ribbonLife[a.kind];
    r.width=Math.sqrt(a.amount)*(.09+.18*a.energy)*(a.kind===1?1.42:1);
    r.yaw=Math.atan2(a.v.x,a.v.z);
    r.reach=Math.min(.64,.17+Math.hypot(a.v.x,a.v.z)*r.life);
    r.rise=a.kind===liquidKind.water?.035+.074*a.energy:.08+.33*a.energy;
    r.seed=sheet*2.4;r.torn=false;
  }
  function stretch(r,dt){
    const t=(r.age+=dt)/r.life;
    if(t>=1){r.active=false;return;}
    r.v.y-=9.81*dt;r.p.addScaledVector(r.v,dt);
    r.p.x=clamp(r.p.x,r.zone.min+.01,r.zone.max-.01);
    r.p.z=clamp(r.p.z,-far+.01,-.01);
    const floor=surface(L,r.p.x,-r.p.z).y;
    if(r.p.y<floor+.012){r.p.y=floor+.012;r.v.y=0;}
    if(t<.64||r.torn)return;
    r.torn=true;
    const dx=Math.sin(r.yaw),dz=Math.cos(r.yaw);
    const fingers=Math.max(1,Math.round(3*s.budget));
    for(let j=-fingers;j<=fingers;j++){
      const u=j/fingers, w=u*r.width*t, d=r.reach*t*(1-.4*u*u);
      p.set(r.p.x+dz*w+dx*d,r.p.y+r.rise*t,r.p.z-dx*w+dz*d);
      v.set(r.v.x+dz*u*.85+dx*.48,r.v.y+.48+.5*Math.cos(j*3),r.v.z-dx*u*.85+dz*.48);
      const amount=r.amount/(fingers+1-j);
      if(drops.emit(r.zone,p,v,r.kind===0?.021:.013,r.color|(r.kind<<24),3,true,amount))r.amount-=amount;
    }
    // Under saturation keep the remainder travelling as a core.
    if(r.amount>0){
      const a=flights[flight++%flights.length];
      a.active=true;a.zone=r.zone;a.age=0;a.p.copy(r.p);a.v.copy(r.v);
      a.amount=r.amount;a.kind=r.kind;a.color=r.color;a.speed=0;a.chip=true;a.r=.04;a.energy=.15;
      r.amount=0;
    }
    if(r.kind===liquidKind.cola && s.budget>.7)
      s.spray?.burst(r.p,r.color,32,s.clock,true);
  }
  function land(a,g){
    const {x,z}=a.p, {color,kind,energy:E}=a;
    a.active=false;
    a.p.y=g.y+.01;
    volume.deposited+=a.amount;
    if(a.chip)trail(x,z,g,color|(kind<<24),a.r);
    const excess=a.chip?0:deposit(a,g);
    if(!a.chip){
      const c=crowns[crown++%16];
      paint(c,x,z,g,color,(a.small?.21:.56)*Math.sqrt(E),kind);
      c.zone=a.zone;c.p.copy(a.p);c.v.copy(a.v);c.heavy=a.jet;c.energy=E;c.speed=a.speed;
      c.fingers=c.geyser=0;
      s.play('splash',a.p,.7*E,(kind===liquidKind.water?1.15:.98)*(1.14-.27*a.amount));
      if(a.jet)s.spray?.burst(a.p,color,128+Math.floor(80*s.budget*E),s.clock,false,clamp(a.speed/8.3,.3,1.1));
    }
    if(g.id>=0&&excess>.001){
      const width=Math.min(.014+.013*E,a.r*.16),f=flows[flow++%flows.length];
      paint(f,clamp(x,minX+width,maxX-width),z,g,color,width,kind);
      f.tail=0;f.ink=color|(kind<<24);f.remaining=excess;
      f.speed=kind===liquidKind.paint?.56:kind===liquidKind.water?1.38:.92;
      f.hang=kind===liquidKind.paint?.23:kind===liquidKind.water?.09:.14;
    }
  }
  function breach(b,nail,E,chip=false){
    const small=b.type==='cluster',fizzy=b.type==='cola',water=b.material==='balloon';
    const kind=fizzy?liquidKind.cola:water?liquidKind.water:liquidKind.paint;
    const color=fizzy?0xfffdf7:water?waterTint:b.color;
    const a=flights[flight++%flights.length],zone=b.zone;
    const amount=b.liquid?b.fill*(chip?.075:1):.76;
    if(b.liquid)b.fill-=amount;
    volume.released+=amount;
    const size=small?.35:water?.77:b.type==='jug'?1.18:fizzy?.97:.78;
    a.active=true;a.zone=zone;a.color=color;a.kind=kind;a.age=0;
    a.amount=amount;a.speed=b.impactSpeed||b.strike.length();a.chip=chip;a.small=small;a.energy=E;
    a.r=size*(.19+.81*E)*Math.sqrt(amount/.76);
    a.p.copy(b.hit);
    a.p.x=clamp(a.p.x,zone.min+.01,zone.max-.01);
    a.p.z=clamp(a.p.z,-far+.01,-.01);
    const g=surface(L,a.p.x,-a.p.z);
    const flat=b.normal.y<-.78 && b.strike.y< -2;
    a.jet=!water&&!chip && E>=.6 && (flat||nail);
    a.v.copy(b.strike).multiplyScalar(.68).addScaledVector(b.incoming,.17);
    // Retain tangential momentum. Deflect the blocked component back
    // into the lane, with the free surface trailing shell acceleration.
    a.v.addScaledVector(b.normal,-1.24*Math.max(0,a.v.dot(b.normal)));
    const slip=b.liquid?.19/b.resistance:0;
    axis.subVectors(a.p,b.com).cross(b.w).negate();
    a.v.addScaledVector(axis,b.liquid?.12:0);
    a.v.x-=b.tiltX*.8+b.rateX*slip;
    a.v.z-=b.tiltZ*.8+b.rateZ*slip;
    // Predictive floor contacts can fire several centimetres above
    // the surface. Keep falling until the liquid actually arrives.
    if(flat)a.v.y=Math.min(a.v.y,b.strike.y*.78);
    else if(!nail)a.v.y=Math.min(.72,a.v.y);
    if(!small&&!chip)ribbon(a);
    if(a.p.y<=g.y+.012)land(a,g);
    return a;
  }
  function impact(b,nail,E) {
    const type=b.type, fizzy=type==='cola', melon=type==='melon', latex=b.material==='balloon';
    const small=type==='cluster', carton=type==='egg-carton';
    const scale=Math.sqrt(E);
    const kind=fizzy?liquidKind.cola:latex?liquidKind.water:liquidKind.paint;
    const liquid=type!=='mug'&&type!=='marble-jar';
    const color=fizzy?0xfffdf7:latex?waterTint:b.color;
    const x=clamp(b.hit.x,b.zone.min+.01,b.zone.max-.01),z=clamp(b.hit.z,-far+.01,-.01);
    const g=surface(L,x,-z);
    p.set(x,Math.max(b.hit.y,g.y+.01),z);
    if(melon){
      // Pulp sticks near the split. The rind itself is solid debris.
      for(let i=0;i<36*s.budget;i++){
        const a=random()*tau,speed=(.25+1.25*random())*scale;
        v.set(Math.cos(a)*speed,.42+random()*.91,Math.sin(a)*speed);
        v.x+=b.incoming.x*.19;v.z+=b.incoming.z*.19;
        drops.emit(b.zone,p,v,.013+.021*random(),i%3?0xe83242:0xfa6456,1.6,true);
      }
      return;
    }
    if(carton){
      // Start in the same twelve cups that are drawn on the moving tray.
      const spacing=b.m.r*.49;
      v.copy(b.incoming).addScaledVector(b.normal,-Math.max(0,b.incoming.dot(b.normal)));
      for(let j=0;j<12;j++){
        const e=eggs[eggIndex++%eggs.length];
        e.active=true;e.color=colors[j%6];e.zone=b.zone;e.energy=E;
        axis.set((j%4-1.5)*spacing,.28*b.m.half,(Math.floor(j/4)-1)*spacing).applyQuaternion(b.q);
        e.p.copy(b.p).add(axis);
        e.v.crossVectors(b.spin,axis).multiplyScalar(.26).addScaledVector(v,.46)
          .addScaledVector(axis,6*scale).addScaledVector(b.normal,-(.33+random()*.65)*scale);
        s.stats.eggs++;
      }
      return;
    }
    const packet=liquid?breach(b,nail,E):null;
    if(latex){
      const m=membranes[tear++%16];
      paint(m,x,z,g,b.color,b.m.r);m.p.copy(b.p);m.v.copy(b.v).multiplyScalar(.25);
    }
    // Keep low-energy bursts local even when the secondary budget is full.
    const volumeDrops=E<=.45 ? 12+20*(E-.15) : 18+94*(E-.45);
    const count=small?6:Math.round(volumeDrops*(.6+.4*s.budget));
    const flakes=latex?0:Math.round((24+102*E)*s.budget);
    for(let i=0;i<Math.max(count,flakes);i++){
      const angle=random()*tau,speed=((nail?5:1.5)+random()*(nail?6:3))*scale;
      v.set(Math.cos(angle)*speed,random()*3.45*scale,Math.sin(angle)*speed);
      if(packet&&i<count){
        axis.copy(v);
        if(latex){
          // Water spreads out from beneath the flattening membrane.
          axis.multiplyScalar(nail?.32:.84);
          axis.x+=packet.v.x*.48;axis.z+=packet.v.z*.48;
          axis.y=.26+v.y*.34;
        }else if(!packet.jet){
          axis.multiplyScalar(.52).add(packet.v);
          axis.y=Math.min(axis.y,1.2);
        }
        const radius=(random()*.014+.008)*scale;
        drops.emit(b.zone,p,axis,latex?radius*.65:radius,color|(kind<<24),1.76);
      }
      if(i<flakes){
        // Fine chips slide and skip near the strike instead of following
        // the faster liquid fan, especially on the spike board.
        v.multiplyScalar(nail?.105:.24).addScaledVector(b.v,.28);
        v.y=Math.min(v.y,.86);
        shards.emit(b.zone,p,v,(random()*.022+.012)*scale,type==='marble-jar'?0xdfe8e6:b.color,1.6+random()*1.6,b.material!=='glass');
      }
    }
    if(fizzy)for(let j=0;j<118*E*s.budget;j++){
      v.set((random()-.5)*3,random()*4,(random()-.5)*3).multiplyScalar(scale);
      foam.emit(b.zone,p,v,(.008+.014*random())*scale,0xffedcf,.42+random()*.68);
    }
  }
  function move(batch,dt){
    const {pos,vel,life,stamp,color,right,rad}=batch;
    for(let i=0;i<life.length;i++) if(life[i]>0){
      life[i]-=dt;
      const k=i*3;
      // Light froth loses speed quickly after leaving the pressurised jet.
      if(batch===foam){
        const drag=1-3.8*dt;
        vel[k]*=drag;vel[k+1]*=drag;vel[k+2]*=drag;
      }
      vel[k+1]-=dt*9.81;
      const zone=right[i]?L.stairs:L.pit, r=rad[i];
      const tx=pos[k]+vel[k]*dt,tz=pos[k+2]+vel[k+2]*dt;
      const x=pos[k]=clamp(tx,zone.min+r,zone.max-r);
      const z=pos[k+2]=clamp(tz,-far+r,-r), y=pos[k+1]+=vel[k+1]*dt;
      if(tx!==x)vel[k]*=-.48;
      if(tz!==z)vel[k+2]*=-.48;
      const g=surface(L,x,-z);
      if(!g){life[i]=0;continue;}
      if(y<g.y){
        if(batch===drops){
          volume.deposited+=batch.amount[i];
          batch.amount[i]=0;
          if(stamp[i]) trail(x,z,g,color[i],.032+random()*.041);
          life[i]=0;
        } else {
          pos[k+1]=g.y+.007; vel[k+1]=Math.abs(vel[k+1])*(batch===foam?.14:.26);
          vel[k]*=.78;vel[k+2]*=.78;
        }
      }
    }
  }
  function update(dt){
    for(const r of sheets)if(r.active)stretch(r,dt);
    for(const a of flights)if(a.active){
      a.age+=dt;a.v.y-=9.81*dt;a.p.addScaledVector(a.v,dt);
      const x=clamp(a.p.x,a.zone.min+.01,a.zone.max-.01),z=clamp(a.p.z,-far+.01,-.01);
      if(x!==a.p.x)a.v.x*=-.28;
      if(z!==a.p.z)a.v.z*=-.28;
      a.p.x=x;a.p.z=z;
      const g=surface(L,x,-z);
      if(a.p.y<=g.y+.01)land(a,g);
    }
    move(shards,dt);move(drops,dt);move(foam,dt);
    for(const e of eggs) if(e.active){
      e.v.y-=9.81*dt;
      e.p.addScaledVector(e.v,dt);
      e.p.x=clamp(e.p.x,e.zone.min+.03,e.zone.max-.03);
      e.p.z=clamp(e.p.z,-far+.03,-.03);
      const g=surface(L,e.p.x,-e.p.z);
      if(e.p.y>g.y+.03)continue;
      const spot=marks[mark++%marks.length];
      paint(spot,e.p.x,e.p.z,g,e.color,.32*Math.sqrt(e.energy));spot.retained=.05;
      s.play('egg',e.p,.46*e.energy);
      for(let k=0;k<9*e.energy;k++){
        v.set(random()*3-1.5,random()*2.7,random()*3-1.5);
        drops.emit(e.zone,e.p,v,.018,e.color,1.8,true);
      }
      e.active=false;
    }
    for(const a of crowns) if(a.active){
      const t=a.age+=dt;
      if(t>.35) {a.active=false;continue;}
      if(a.energy>.45 && t>=.02 && t<.14 && t>=a.fingers){
        a.fingers=t+.021;
        for(let j=0;j<Math.round(6*a.energy*s.budget);j++){
          const theta=random()*tau;
          v.set(1.7*Math.cos(theta),random()*2.2+.6,1.7*Math.sin(theta));
          if(a.kind===liquidKind.water){v.x*=1.32;v.z*=1.32;v.y*=.34;}
          p.copy(a.p).addScaledVector(v,t);drops.emit(a.zone,p,v,.015,a.color,1.3);
        }
      }
      if(a.heavy && t>=.04 && t<.24 && t>=a.geyser){
        a.geyser=t+.012;
        for(let j=0;j<Math.round(6*a.energy*s.budget);j++){
          // The column rises with the blow, up to a fifth of the fall.
          v.set(random()-.5,a.speed*(.16+random()*.26),random()-.5);
          drops.emit(a.zone,a.p,v,.016+.024*random(),a.color|(a.kind<<24),1.87);
        }
      }
    }
    for(const a of membranes)if(a.active){
      if((a.age+=dt)>.29){a.active=false;continue;}
      a.v.y-=9.81*dt;a.p.addScaledVector(a.v,dt);
      const g=surface(L,a.p.x,-a.p.z);
      if(g)a.p.y=Math.max(g.y+.78*a.r*(1-(a.age/.29)**2),a.p.y);
    }
    for(const a of flows)if(a.active){
      a.age+=dt;
      if(s.wash>=0 && -a.p.z<s.wash*far){a.active=false;continue;}
      // Traverse the wet tread, then its vertical face, with no depth
      // overshoot. Carry excess time into the next tread.
      if(a.g.id<0){
        if(a.age>=.2)a.active=false;
        continue;
      }
      const travel=(a.g.far+a.p.z)/a.speed;
      if(a.age>=travel+a.hang){
        a.age-=travel+a.hang;
        a.tail=a.g.far+a.p.z;
        a.p.z=-a.g.far;
        a.g=L.steps[a.g.id+1]??L.landing;
        a.p.y=a.g.y+lift(a.slot);
        const left=a.remaining;
        if(left>.14)s.play('drip',a.p,.13,a.kind===liquidKind.paint?.83:1.17);
        a.remaining=Math.max(0,left-.095);
        trail(a.p.x,a.p.z-.024,a.g,a.ink,a.r*2.4*Math.min(1,left/.095));
        if(!a.remaining)a.active=false;
      }
    }
    for(const list of lists) if(list===marks||list===trails) for(const a of list) if(a.active){
      a.age+=dt;
      if(s.wash>=0 && -a.p.z<s.wash*far){a.active=false;a.dirty=true;}
    }
  }
  function clear(){
    for(const list of lists) for(const a of list){a.active=false;a.dirty=true;}
    for(const a of flows)a.active=false;
    mark=trailIndex=0;volume.released=volume.deposited=0;drops.amount.fill(0);
    drops.life.fill(0);foam.life.fill(0);shards.life.fill(0);s.spray?.clear();
  }
  return {volume,shards,drops,foam,eggs,marks,trails,crowns,membranes,flows,flights,sheets,breach,impact,jet,update,clear,pigment,trail};
}
