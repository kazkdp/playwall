import * as T from 'three';
import {clamp,ease} from '../placement.js';
import {vertexSpace,fragmentSpace} from '../portals.js';
import {sculpt} from '../geometry.js';
import {onNet} from './shoal.js';
import {V} from './workshop.js';
import {track} from './layout.js';

export function drainage(root,l,shared,cue){
  const o=l.hole,h=l.half,p=V(),q=V(),matrix=new T.Matrix4();
  // A single instanced pass for foam, falling beads and bubbles. Negative
  // Z scale clips behind the glass instead of below the floor.
  function pool(geo,n,kind){
    const material=new T.ShaderMaterial({uniforms:shared,transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true,
      vertexShader:vertexSpace+`
        varying vec2 st;varying float basin;
        void main(){
          st=uv;basin=sign(instanceMatrix[2].z);
          vec3 p=position;
          #if TYPE == 2
            p.x*=.71+.29*cos(uv.y*17.+instanceMatrix[3].x*63.);
          #endif
          projectPoint((instanceMatrix*vec4(p,1.)).xyz);
        }`.replace('#if TYPE', '#if '+kind),
      fragmentShader:fragmentSpace+`
        varying vec2 st;varying float basin;
        uniform sampler2D water;
        uniform float time;
        void main(){
          aperture(basin);
          vec3 c=vec3(.42,.9,1.);
          float a;
          #if TYPE == 1
            a=.78;
          #elif TYPE == 2
            vec3 w=texture2D(water,vec2(st.x*1.7,localP.y*3.+time*2.)).rgb;
            float edge=abs(2.*st.x-1.);
            a=(.42+.52*w.r+.26*edge)*(1.-smoothstep(.63,1.,st.y));
            c+=w.r+edge*.28;
          #else
            float glint=pow(max(0.,cos(st.x*6.28-1.9)*sin(st.y*3.14)),8.);
            c+=.72*glint;
            a=.35+.43*glint+.23*abs(st.y*2.-1.);
          #endif
          gl_FragColor=vec4(c,a);
        }`.replaceAll('TYPE',String(kind))
    });
    const m=new T.InstancedMesh(geo,material,n);
    m.name=['Spray','Capillary waves','Runoff'][kind];
    m.frustumCulled=false;root.add(m);m.count=0;
    return m;
  }
  const drops=pool(new T.SphereGeometry(1,6,4),110,0);
  const annulus=new T.RingGeometry(.94,1,22);annulus.rotateX(-Math.PI/2);
  const rings=pool(annulus,28,1);
  const curtain=sculpt();
  curtain.patch(8,1,(u,v)=>[(v-.5)*(.32+.68*(1-u)), -u, .03*Math.sin(u*4),0xffffff,v,u]);
  const sheets=pool(curtain.finish(),23,2);
  function add(m,v,x,y,z){
    if(m.count>=m.instanceMatrix.count)return;
    matrix.makeScale(x,y,z).setPosition(v);
    m.setMatrixAt(m.count++,matrix);
  }
  const poolDrops=Array.from({length:84},()=>({pos:V(),vel:V(),life:0,r:0}));
  const waves=Array.from({length:26},()=>({pos:V(),life:0}));
  const threads=Array.from({length:20},(_,i)=>({
    x:((i*7)%19-9)/11,z:((i*13)%21-10)/12,age:4,depth:0,rate:0
  }));
  let cursor=0,front=0,prior=1,dropDelay=0;
  function ring(v){
    if(Math.hypot(v.x-o.x,v.z-o.z)>o.r*.89)return;
    const w=waves[front++%waves.length];
    w.pos.copy(v).y=o.y+.002;w.life=.55;
  }
  function bead(v,r,dy,mode=1){
    const d=poolDrops[cursor++%poolDrops.length];
    d.pos.copy(v);d.r=r;d.life=.83;d.mode=mode;
    d.vel.set(.105*Math.cos(cursor*4),dy,.105*Math.sin(cursor*4));
  }
  function burst(v,kind){
    for(let i=0;i<9;i++)bead(v,.003+.004*Math.random(),.3+.64*Math.random(),kind);
  }
  function step(s,dt){
    drops.count=sheets.count=rings.count=0;
    const t=s.time,y=s.net.y-o.y;
    dropDelay-=dt;
    shared.touch.value.set(o.x,o.z,h,Math.min(1,Math.abs(s.speed))*ease(1-Math.abs(y)/.26));
    onNet(p,s,h,0,0);
    const level=p.y-o.y;
    if(level*prior<=0&&prior!==level){
      ring(p);burst(p,1);cue(level<0?'wet':'drain',p);
    }
    prior=level;
    if(Math.abs(y)<.022+Math.abs(s.speed)*dt&&Math.abs(s.speed)>.01){
      for(let i=0;i<4;i++){
        onNet(p,s,h,i&1?1:-1,i&2?1:-1);
        ring(p);bead(p,.006,.58);
      }
    }
    for(let i=0;i<threads.length;i++){
      const d=threads[i];
      onNet(p,s,h,d.x,d.z);
      const height=p.y-o.y;
      if(height<0){
        d.depth=Math.max(d.depth,clamp(-height/.072));
        d.age=0;
        if(Math.random()<dt*(.21+Math.abs(s.speed)*2))bead(p,.006,.17,2);
        continue;
      }
      d.age+=dt;
      const wet=d.depth*clamp(1-d.age/(.71+.43*Math.sin(i)**2));
      const running=wet*(.49+.51*clamp(Math.abs(s.speed)));
      if(running>.01){
        const length=Math.min(height,(.14+.46*(i%4)/3)*running+.036);
        add(sheets,p,(i%4===0?.105:.018)*running,length,.16*running);
        d.rate+=dt*running*16;
        if(d.rate>=1){
          d.rate--;p.y-=length*.72;
          bead(p,.0035+.003*wet,-.23);
        }
      }else if(d.depth&&d.age<2.3&&Math.random()<dt*.58)bead(p,.004,-.09);
      if(d.age>2.3)d.depth=0;
    }
    if(s.tip>.56){
      for(let i=-1;i<=1;i++){
        onNet(p,s,h,i*.23,-1);
        track(q,l,(l.inlet.z-p.z)/(l.inlet.z-l.exit.z));
        add(sheets,p,.05*ease(s.tip),Math.max(.001,p.y-q.y)*1.31,.09);
        if(Math.random()<dt*7)bead(q,.006,.37,-1);
      }
    }
    for(const f of s.fish){
      if(f.state==='slide'&&Math.random()<dt*19)bead(f.p,.006,.34,-1);
      if(f.state==='home'&&f.age<.32&&Math.random()<dt*27)bead(f.p,.008,.21,-2);
    }
    for(const d of poolDrops){
      if(d.life<=0)continue;
      const bubble=Math.abs(d.mode)===2;
      d.life-=dt;d.vel.y-=bubble?0:dt*5.6;d.pos.addScaledVector(d.vel,dt);
      if(d.mode===1&&d.pos.y<=o.y&&d.vel.y<0){
        ring(d.pos);d.life=0;
        if(dropDelay<0){dropDelay=.11;cue('drip',d.pos);}
        continue;
      }
      if((d.mode===2&&d.pos.y>o.y)||(d.mode===-1&&d.vel.y<-.43)){d.life=0;continue;}
      const r=d.r*ease(d.life*6);
      add(drops,d.pos,r,r*(1+.6*Math.abs(d.vel.y)),d.mode<0?-r:r);
    }
    for(const w of waves){
      if(w.life<=0)continue;
      w.life-=dt;
      const r=Math.min(.017+(.55-w.life)*.24,o.r*.93-Math.hypot(w.pos.x-o.x,w.pos.z-o.z));
      if(r>.01)add(rings,w.pos,r,1,r);
    }
    for(let i=0;i<18;i++){
      const u=(t*1.14+i*.383)%1;
      track(p,l,u);p.x+=l.trough*.78*Math.sin(i*5);p.y+=.007;
      add(drops,p,.006,.004,-.012);
    }
    drops.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=sheets.instanceMatrix.needsUpdate=true;
  }
  return {step,burst};
}
