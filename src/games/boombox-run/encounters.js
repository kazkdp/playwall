import {
  ShaderMaterial, SphereGeometry, InstancedMesh, Object3D, Vector3,
  MeshBasicMaterial, TorusGeometry, Color,
} from '@iwsdk/core';
import { mesh, group, finish, tau } from './toys.js';
import { crossingVertex, crossingFragment } from './bay.js';
import { fish,bubbles,clamp,ramp,PAIR } from './chart.js';
import { bubbleAt,contact,fishAt,fishLength,leaned } from './score.js';
import { surface } from './wake.js';
import { melody } from './groove.js';
import { loadFish } from './models.js';

function soap(root,pane,time,geo){
  const rupture={value:0};
  const m=mesh(root,geo,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...pane,time,rupture},
    vertexShader:`
      ${crossingVertex}
      uniform float time,rupture;
      varying vec3 n,v;
      void main(){
        vec3 p=position;
        p*=1.+.034*sin(time*3.7+p.x*3.)*sin(p.y*4.+time*2.);
        p.xy*=vec2(1.+rupture*.12,1.-rupture*.13);
        windowPosition(p);
        n=normalMatrix*normal;v=-(modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*vec4(-v,1.);
      }`,
    fragmentShader:`
      ${crossingFragment}
      uniform float time,rupture;
      varying vec3 n,v;
      void main(){
        windowClip();
        vec3 N=normalize(n),V=normalize(v);
        float f=1.-clamp(dot(N,V),0.,1.);
        vec3 r=reflect(-V,N);
        float film=sin(5.*N.x+3.*N.y+time*1.7)+.5*cos(6.*N.y-1.1*time);
        float phase=18.*f+4.*N.y+film*1.5;
        vec3 tint=.54+.46*cos(phase+vec3(.1,2.1,4.3));
        vec3 c=mix(vec3(.16,.59,1.),tint,.87);
        float fringe=pow(.5+.5*cos(phase*2.2),4.)*smoothstep(.18,.61,f);
        c+=vec3(.64,.49,.96)*fringe;
        vec3 key=normalize(vec3(-.54+.08*sin(time),.76,.28));
        float glint=smoothstep(.947,.996,dot(key,r));
        float arc=smoothstep(.79,.97,dot(N,normalize(vec3(-.4,.73,.56))))*
                    smoothstep(.17,.29,f)*(1.-smoothstep(.36,.47,f));
        float gleam=glint+arc+.8*smoothstep(.983,.999,dot(r,normalize(vec3(.6,-.78,.42))));
        float rim=smoothstep(.57,.96,f);
        float a=clamp(.081+.78*f*f+.19*fringe+.29*rim+.90*gleam,0.,1.);
        c+=vec3(.84,.92,1.)*(gleam+.43*rim);
        gl_FragColor=vec4(c,a*(1.-smoothstep(.26,1.,rupture)));
        ${finish}
      }`,
  }));
  m.visible=false;m.renderOrder=3;
  return {m,rupture,prev:new Vector3(),order:-1,burst:-1};
}

// Fixed droplet pool for swimming hands, passing tails and bubble ruptures.
function spray(root){
  const pool=Array.from({length:96},()=>({p:new Vector3(),v:new Vector3(),life:0,size:0}));
  const drops=new InstancedMesh(new SphereGeometry(1,7,5),new MeshBasicMaterial({
    transparent:true,opacity:.72,depthWrite:false,
  }),pool.length);
  drops.frustumCulled=false;root.add(drops);
  const m=new Object3D();
  let cursor=0,lastTrail=0;
  for(let i=0;i<pool.length;i++)drops.setColorAt(i,new Color([0xfff7d5,0x61f4ff,0xffffff,0xffabcf][i%4]));
  function toss(p,n,r,side=0){
    if(p.z<.022)return;
    for(let i=0;i<n;i++){
      const q=pool[cursor++%pool.length],a=tau*i/n+cursor*2.4;
      q.p.set(p.x+r*Math.cos(a),p.y+r*Math.sin(a),p.z);
      q.v.set(Math.cos(a)*.24,.12+Math.sin(a)*.30,Math.cos(a*3)*.11);
      if(side){q.v.x+=side*.33;q.v.y+=.34;q.v.z-=.24;}
      q.falling=side!==0;
      q.life=.48;q.size=.006+.007*(cursor%5)/4;
    }
  }
  return {
    toss,
    trail(p,t){if(t>lastTrail+.053){lastTrail=t;toss(p,3,.019);}},
    update(dt){
      let count=0;
      for(const q of pool){
        if((q.life-=dt)<=0)continue;
        q.p.addScaledVector(q.v,dt);q.v.y+=(q.falling?-2.7:.16)*dt;
        if(q.p.z<.01)continue;
        m.position.copy(q.p);m.scale.setScalar(q.size*clamp(q.life*4));
        if(q.falling)m.scale.y*=1.6;
        m.updateMatrix();
        drops.setMatrixAt(count++,m.matrix);
      }
      drops.count=count;drops.instanceMatrix.needsUpdate=true;
    },
    clear(){for(const q of pool)q.life=0;drops.count=lastTrail=0;},
  };
}

export function encounters(root,pane,time,w,h,sound,alive){
  const swimmers=fish.map(()=>group(root));
  const ready=loadFish(swimmers,time,pane,alive);
  const geometry=new SphereGeometry(1,28,18);
  const pool=Array.from({length:4},()=>soap(root,pane,time,geometry));
  const sprayFx=spray(root),ripples=surface(root,w,h),tune=melody();
  const wrist=new Vector3();
  let lastSplash=-10,nextSpray=0,strokes=0,acknowledged=false,duetMask=0;
  for(const q of pool){
    q.ring=mesh(root,new TorusGeometry(1,.026,5,30),new MeshBasicMaterial({
      color:0xb4ffff,transparent:true,depthWrite:false,
    }));
    q.ring.visible=false;
  }
  const passes=fish.map(()=>({held:0,participated:false,reacted:false,length:1}));
  const wake=new Vector3();
  let previous=-1,trail=0;
  function reset(base,space){
    previous=-1;trail=nextSpray=strokes=duetMask=0;lastSplash=-10;acknowledged=false;
    sprayFx.clear();ripples(null);tune.reset();
    for(const q of pool){q.order=q.burst=-1;q.m.visible=q.ring.visible=false;}
    for(const [i,f] of fish.entries()){
      swimmers[i].visible=false;
      Object.assign(passes[i],{held:0,participated:false,reacted:false,length:fishLength(w,h,space,base,f.side)});
    }
  }
  function update(dt,b,base,eye,input,state){
    state.bubble=null;state.fish=null;ripples(null);
    const now=time.value;
    if(b>=32&&b<64&&now>trail){
      for(let i=0;i<2;i++){
        const hand=input.hands[i];
        if(!hand.linked||hand.speed<=.16)continue;
        sprayFx.toss(hand,3,.012,i?1:-1);input.reply=Math.max(.42,input.reply);
        if(b-lastSplash>1.52){
          lastSplash=b;sound.splash(i);strokes++;
        }
        if(strokes>=2&&!acknowledged&&b>36&&b<42){
          acknowledged=true;sound.say('splash');
        }
      }
      trail=now+.074;
    }
    for(let i=0;i<bubbles.length;i++){
      const e=bubbles[i];
      if(b<e.start||b>e.end+.35)continue;
      const q=pool[i%pool.length],m=q.m,p=m.position;
      const fresh=q.order!==i;
      if(fresh){
        q.order=i;q.burst=-1;q.rupture.value=0;m.visible=true;
      }
      if(q.burst<0){
        q.prev.copy(p);
        bubbleAt(p,e,b,base,eye);
        if(fresh||b-previous>.55)q.prev.copy(p);
        m.scale.setScalar(e.radius*ramp(b,e.start,e.start+.46));
        const hand=p.z>.02&&input.hands.find(h=>contact(h,p,e.radius+.069,q.prev));
        if(hand||b>=e.end){
          q.burst=b;
          q.ring.position.copy(p);
          sprayFx.toss(p,hand?13:6,e.radius*.72);
          if(hand){
            hand.buzz?.(.15,26);
            const note=tune.hit(b,e);
            sound.pop(note);input.reply=1;input.popAt=b;input.popSide=e.side;
            if(e===bubbles[0])sound.say('giggle');
            if(e.arrival===PAIR){
              duetMask|=e.side<0?1:2;
              if(duetMask===3)input.duetAt=b;
            }
          }
        }else state.bubble??=p;
      }
      if(q.burst>=0){
        const u=clamp((b-q.burst)/.34);
        q.rupture.value=clamp(u*2.6);m.visible=u<.39;
        q.ring.visible=u<1;q.ring.scale.setScalar(e.radius*(.72+u*.92));
        q.ring.material.opacity=.88*(1-u)**2;
      }
    }
    for(const q of pool)if(q.order>=0&&b>bubbles[q.order].end+.35)q.m.visible=q.ring.visible=false;
    for(let i=0;i<fish.length;i++){
      const f=fish[i],obj=swimmers[i],run=passes[i];
      obj.visible=b>=f.start&&b<f.end;
      if(!obj.visible)continue;
      const p=fishAt(obj.position,f,b,base,eye,run.length,w,h);
      state.fish=p;
      const swim=(i?10:7.8)*now;
      obj.rotation.set(.075*Math.cos(swim*.4),-Math.PI*.5+
        f.side*(.11+.84*(1-ramp(b,f.arrival-6,f.arrival-3))+.42*Math.exp(-((b-f.arrival+2)**2)*.32))+.07*Math.sin(swim),
        -.10*f.side+.074*Math.sin(swim*.5),'YZX');
      obj.scale.setScalar(run.length/.206*ramp(b,f.start,f.start+1.25));
      wake.copy(p);wake.z-=.34*run.length;
      sprayFx.trail(wake,now);
      // The next silhouette can be visible while the previous rush recedes.
      if(b>=f.arrival-5)sound.wash(p);
      if(p.z>=-.5*run.length)ripples(p,run.length);
      if(p.z>0&&p.z<=run.length*.51&&now>nextSpray){
        nextSpray=now+.075;
        wake.z=.055;sprayFx.toss(wake,6,run.length*.19);
      }
      if(b>=f.warn&&b<=f.arrival)
        run.participated||=leaned(run,eye.x-base.x,f.side,dt);
      if(b>f.arrival&&!run.reacted){
        run.reacted=true;
        if(run.participated)input.reply=1;else input.miss=1;
      }
    }

    sprayFx.update(dt);previous=b;
  }
  // Emit from the posed gloves independently of the player's tracking.
  function paddle(hero,b){
    if(b<32||b>=64||time.value<nextSpray)return;
    nextSpray=time.value+.084;
    for(const {hand,s} of hero.sides){
      hand.getWorldPosition(wrist).applyMatrix4(pane.inverseGlass.value);
      sprayFx.toss(wrist,2,.018,-s);
    }
  }
  function interrupt(){for(const p of passes)p.held=0;previous=-1;}
  return {ready,reset,update,paddle,interrupt};
}
