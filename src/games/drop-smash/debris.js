import { Vector3 } from 'three';
import { clamp, colors, far, surface } from './layout.js';

export const capacities={shards:840,drops:432,foam:560,crowns:16,membranes:16,marks:216,trails:288};
const tau=2*Math.PI;
function particles(n) {
  const pos=new Float32Array(n*3),vel=new Float32Array(n*3),rad=new Float32Array(n);
  const color=new Uint32Array(n),life=new Float32Array(n),stamp=new Uint8Array(n);
  let cursor=0;
  function emit(p,v,r,c,duration,dot=false){
    const i=cursor++%n;
    p.toArray(pos,i*3);v.toArray(vel,i*3);
    rad[i]=r;color[i]=c;life[i]=duration;stamp[i]=dot;
  }
  return {pos,vel,rad,color,life,stamp,emit};
}
function rings(n) {return Array.from({length:n},()=>({active:false,p:new Vector3(),v:new Vector3()}));}
export function debrisField(s) {
  const {L,random}=s;
  const shards=particles(capacities.shards),drops=particles(capacities.drops),foam=particles(capacities.foam);
  const marks=rings(capacities.marks),trails=rings(capacities.trails),crowns=rings(16),membranes=rings(16);
  const eggs=rings(48), flows=rings(48), lists=[marks,trails,crowns,membranes,eggs];
  const p=new Vector3(), v=new Vector3(), axis=new Vector3();
  let eggIndex=0,mark=0,trailIndex=0,crown=0,tear=0,flow=0;
  function paint(a,x,z,g,c,r,frothy=false){
    a.p.set(x,g.y+.0025,z); a.g=g; a.color=c; a.r=r; a.foam=frothy;
    a.age=0;a.active=true; a.seed=random()*6;
  }
  function trail(x,z,g,c,r=.026) {
    paint(trails[trailIndex++%trails.length],x,z,g,c,r);
  }
  function pigment(x,z,g) {
    for(let i=0;i<marks.length;i++){
      const a=marks[(mark-1-i+marks.length)%marks.length];
      if(a.active && a.g===g && (a.p.x-x)**2+(a.p.z-z)**2<a.r*a.r*.38) return a.color;
    }
    return 0;
  }
  function jet(b,cap=false){
    axis.set(0,1,0).applyQuaternion(b.q);
    p.copy(b.p).addScaledVector(axis,b.m.half);
    if(cap) shards.emit(p,v.copy(axis).multiplyScalar(5),.036,0xef2522,2);
    for(let j=0;j<(cap?38:5);j++){
      v.copy(axis).multiplyScalar(3+random()*5);
      v.x+=random()*2-1;v.y+=random();v.z+=random()*2-1;
      foam.emit(p,v,.025+.035*random(),0xfffbee,.29+random()*.48);
    }
  }
  function impact(b,nail) {
    const type=b.type, fizzy=type==='cola', melon=type==='melon', latex=b.material==='balloon';
    const small=type==='cluster', carton=type==='egg-carton';
    const heavy=type==='jug'||type==='balloon'||nail;
    const liquid=type!=='mug'&&type!=='marble-jar';
    const color=fizzy?0xfffdf7:melon?0xf32246:b.color;
    const x=clamp(b.hit.x,-L.lane+.01,L.lane-.01),z=clamp(b.hit.z,-far+.01,-.01);
    const g=surface(L,x,-z);
    p.set(x,Math.max(b.hit.y,g.y+.01),z);
    s.spray?.burst(p,g.y,color,small?16:128+Math.floor(80*s.budget),s.clock);
    if(liquid){
      if(carton){
        for(let j=0;j<12;j++){
          const e=eggs[eggIndex++%eggs.length];
          const dx=j%4-1.5, dz=Math.floor(j/4)-1;
          e.active=true;e.color=colors[j%6];e.side=Math.sign(b.p.x);
          e.p.copy(p);e.p.y+=.059;
          e.v.set(dx*.78+random()*.25,1+random()*1.25,dz*1.32-.36+random()*.27);
          s.stats.eggs++;
        }
      }else{
        const r=small?.34:heavy?1.18:fizzy?.97:.78;
        paint(marks[mark++%marks.length],x,z,g,color,r,fizzy);
      }
      const a=crowns[crown++%16];
      paint(a,x,z,g,color,small?.21:heavy?.56:.37,fizzy);
      a.p.copy(p); a.v.copy(b.incoming); a.heavy=heavy; a.nail=nail;
      a.fingers=a.geyser=0;
      if(latex){
        const m=membranes[tear++%16];
        paint(m,x,z,g,color,b.m.r);m.p.copy(b.p);m.v.copy(b.incoming);
      }
      if(g.id>=0){
        const f=flows[flow++%flows.length];
        paint(f,x,z,g,color,.03,fizzy);
      }
    }
    const count=small?9:Math.floor((latex?81:63)*(.6+.4*s.budget));
    for(let i=0;i<count;i++){
      const angle=random()*tau,speed=(nail?5:1.5)+random()*(nail?6:3);
      v.set(Math.cos(angle)*speed,random()*3.45,Math.sin(angle)*speed);
      if(liquid&&!carton) drops.emit(p,v,random()*.014+.008,color,1.76,i%6===0);
      if(!latex && i<63*s.budget) shards.emit(p,v,random()*.022+.012,melon?0x321e1c:carton?0xfff6ce:
        b.type==='mug'?color:0xb9eeff,1.6+random()*1.6);
    }
    if(fizzy)for(let j=0;j<118;j++){
      v.set((random()-.5)*3,random()*4,(random()-.5)*3);
      foam.emit(p,v,.027+.068*random(),0xfffbf1,.69+random()*1.58);
    }
  }
  function move(batch,dt){
    const {pos,vel,life,stamp,color}=batch;
    for(let i=0;i<life.length;i++) if(life[i]>0){
      life[i]-=dt;
      const k=i*3;
      vel[k+1]-=dt*(batch===foam?7:9.81);
      const x=pos[k]+=vel[k]*dt, y=pos[k+1]+=vel[k+1]*dt, z=pos[k+2]+=vel[k+2]*dt;
      const g=surface(L,x,-z);
      if(!g){life[i]=0;continue;}
      if(y<g.y){
        if(batch===drops){
          if(stamp[i]) trail(x,z,g,color[i],.032+random()*.041);
          life[i]=0;
        } else {
          pos[k+1]=g.y+.007; vel[k+1]=Math.abs(vel[k+1])*(batch===foam?.14:.48);
          vel[k]*=.78;vel[k+2]*=.78;
        }
      }
    }
  }
  function update(dt){
    move(shards,dt);move(drops,dt);move(foam,dt);
    for(const e of eggs) if(e.active){
      e.v.y-=9.81*dt;
      e.p.addScaledVector(e.v,dt);
      e.p.x=e.side*clamp(e.side*e.p.x,.03,L.lane-.03);
      e.p.z=clamp(e.p.z,-far+.03,-.03);
      const g=surface(L,e.p.x,-e.p.z);
      if(e.p.y>g.y+.03)continue;
      paint(marks[mark++%marks.length],e.p.x,e.p.z,g,e.color,.32);
      s.play('egg',e.p,.46);
      for(let k=0;k<9;k++){
        v.set(random()*3-1.5,random()*2.7,random()*3-1.5);
        drops.emit(e.p,v,.018,e.color,1.8,true);
      }
      e.active=false;
    }
    for(const a of crowns) if(a.active){
      const t=a.age+=dt;
      if(t>.35) {a.active=false;continue;}
      if(t>=.02 && t<.14 && t>=a.fingers){
        a.fingers=t+.021;
        for(let j=0;j<6;j++){
          const theta=random()*tau;
          v.set(1.7*Math.cos(theta),random()*2.2+.6,1.7*Math.sin(theta));
          p.copy(a.p).addScaledVector(v,t);drops.emit(p,v,.015,a.color,1.3);
        }
      }
      if(a.heavy && t>=.04 && t<.24 && t>=a.geyser){
        a.geyser=t+.012;
        for(let j=0;j<6;j++){
          v.set(random()-.5,5.45+random()*1.55,random()-.5);
          drops.emit(a.p,v,.016+.024*random(),a.color,1.87,j%2===0);
        }
      }
    }
    for(const a of membranes) if(a.active && (a.age+=dt)>.29)a.active=false;
    for(const a of flows)if(a.active){
      a.age+=dt;
      const t=clamp(a.age/.27);
      a.p.z-=dt*.96;
      a.p.y=Math.max(a.g.y-.185,a.g.y+.004-.19*t*t);
      if(a.p.z<-a.g.far-.005 && t>=1) {
        a.g=surface(L,a.p.x,-a.p.z);
        if(!a.g||a.g.id<0){a.active=false;continue;}
        trail(a.p.x,a.p.z,a.g,a.color,.095); a.age=0;
      }
    }
    for(const list of lists) if(list===marks||list===trails) for(const a of list) if(a.active){
      a.age+=dt;
      if(s.wash>=0 && -a.p.z<s.wash*far) a.active=false;
    }
  }
  function clear(){
    for(const list of lists) for(const a of list)a.active=false;
    for(const a of flows)a.active=false;
    drops.life.fill(0);foam.life.fill(0);shards.life.fill(0);s.spray?.clear();
  }
  return {shards,drops,foam,eggs,marks,trails,crowns,membranes,flows,impact,jet,update,clear,pigment,trail};
}
