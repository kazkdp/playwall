import {
  ShaderMaterial, SphereGeometry, InstancedMesh, Object3D, Vector3,
  MeshBasicMaterial, PlaneGeometry, Color,
} from '@iwsdk/core';
import { mesh, group, finish, tau } from './toys.js';
import { crossingVertex, crossingFragment } from './bay.js';
import { fish,bubbles,clamp,ramp,hold,PAIR,plays,reactions,moves } from './chart.js';
import { bubbleAt,tryPop,reachProfile,fishAt,fishLength,fishTurn,clearGuide,leaned } from './score.js';
import { surface } from './wake.js';
import { melody } from './groove.js';
import { loadFish } from './models.js';

function soap(root,pane,time,geo){
  const rupture={value:0},hue={value:0};
  const m=mesh(root,geo,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...pane,time,rupture,hue},
    vertexShader:`
      ${crossingVertex}
      uniform float time,rupture,hue;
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
      uniform float time,rupture,hue;
      varying vec3 n,v;
      void main(){
        windowClip();
        vec3 N=normalize(n),V=normalize(v);
        float f=1.-clamp(dot(N,V),0.,1.);
        vec3 r=reflect(-V,N);
        float film=sin(5.*N.x+3.*N.y+time*1.7)+.5*cos(6.*N.y-1.1*time);
        float phase=17.*f+4.*N.y+film*1.5+hue;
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
        float a=clamp(.108+.87*f*f+.19*fringe+.29*rim+.90*gleam,0.,1.);
        c+=vec3(.84,.92,1.)*(gleam+.43*rim);
        // An opening in the film races outwards from the touch.
        float tear=smoothstep(rupture-.075,rupture+.015,f+.079*film+.25);
        gl_FragColor=vec4(c+rupture*.84,a*tear);
        ${finish}
      }`,
  }));
  m.visible=false;m.renderOrder=3;
  return {m,rupture,hue,prev:new Vector3(),order:-1,burst:-1};
}

// A palm strike leaves two short refractive arcs and a spray of four-point
// highlights. The billboard lives in room space, facing the player at impact.
export function popLight(root,warm=false){
  const phase={value:0};
  const flash=mesh(root,new PlaneGeometry(2,2),new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{phase,warm:{value:warm?1:0}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;uniform float phase,warm;
      void main(){
        float r=length(p),t=1.-(1.-phase)*(1.-phase);
        float a=atan(p.y,p.x);
        float rim=abs(r-(.24+.48*t+.015*sin(7.*a+5.*t)));
        float soft=1.-smoothstep(.012,.044,rim);
        float ring=soft*(.64+.36*sin(4.*a+2.*t));
        float inner=1.-smoothstep(.003,.018,abs(r-.15-.52*t));
        float sector=floor((a+3.14159)*1.91);
        vec2 s=vec2(r-.33-t*(.38+.15*sin(13.*sector)),(fract((a+3.14159)*1.91)-.5)*r*.57);
        vec2 q=sqrt(abs(s));
        float stars=1.-smoothstep(.30,.37,q.x+q.y);
        vec3 c=.68+.32*cos(a*2.+vec3(1.,3.,5.)+t*3.);
        float alpha=ring+.48*inner+stars+max(0.,.58-r*1.5)*(1.-t);
        gl_FragColor=vec4(mix(c,vec3(1.,.65,.17),warm)+stars*.64,clamp(alpha,0.,1.)*(1.-phase));
        ${finish}
      }`,
  }));
  flash.visible=false;flash.renderOrder=4;
  return {flash,phase};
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
      const q=pool[cursor++%pool.length],a=tau*i/n+Math.sin(35*cursor)*.25;
      const radial=r*(.82+.25*Math.cos(13*cursor));
      q.p.set(p.x+radial*Math.cos(a),p.y+radial*Math.sin(a),p.z);
      const speed=.32+.19*Math.sin(cursor*3.8);
      q.v.set(Math.cos(a)*speed,.12+Math.sin(a)*speed,Math.cos(a*3)*.11);
      if(side){q.v.x+=side*.33;q.v.y+=.34;q.v.z-=.24;}
      q.falling=side!==0;
      q.life=.41;q.size=.003+.007*(cursor%5)/4;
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
    clear(){for(const q of pool)q.life=0;drops.count=lastTrail=cursor=0;},
  };
}

export function encounters(root,pane,time,w,h,sound,alive){
  const swimmers=fish.map(()=>group(root));
  const fry=group(root),dart={};
  const ready=loadFish(swimmers,time,pane,alive).then(()=>{
    if(alive()&&swimmers[0].children.length)fry.add(swimmers[0].children[0].clone(true));
  });
  // Enter on the free side. Skirt the crown, duck under a grab and
  // disappear into the reef without gating either start gesture.
  function visitor(t,input){
    const a=input.anchor,s=-input.offer;
    fry.visible=t>.88&&t<5.14;
    input.dart=null;
    if(!fry.visible)return;
    const k=ramp(t,.88,1.99),leave=ramp(t,4.1,5.14);
    const arc=tau*ramp(t,1.66,4.12);
    const x=s*(.334*Math.cos(arc)),y=.344*a.scale+.21+.096*Math.sin(arc*2);
    const z=.29*Math.sin(arc);
    fry.position.set((a.x+x)*k-.44*s*leave,
      (.08*(1-k)+k*(a.y+y))*(1-leave)+.08*leave,
      -1.1*(1-k)+k*(a.z+z)+.13*hold(t,3.65,4,4.21,4.52)-leave*(a.z+1.35));
    fry.rotation.set(.08*Math.sin(t*9),-Math.PI/2-s*arc+leave*Math.PI,.2*Math.sin(t*6));
    fry.scale.setScalar(.625*k*(1-leave));
    dart.weight=hold(t,1,1.65,4.08,4.57);
    dart.look=s*.79*Math.cos(arc);dart.high=Math.sin(arc*2);
    dart.catch=hold(t,3.38,3.96,4.11,4.54);dart.grin=hold(t,4.08,4.39,4.92,5.14);
    input.dart=dart;
  }
  const parts=Array.from({length:12},()=>new Vector3());
  function bounds(hero){
    let i=0;
    function at(bone,y,radius){
      const p=parts[i++];
      bone.localToWorld(p.set(0,y,0)).applyMatrix4(pane.inverseGlass.value);
      p.radius=radius*hero.root.scale.x;
    }
    at(hero.head,0,.175);at(hero.body,58,.146);
    for(const {arm,foot,hand} of hero.sides){
      at(arm.a,0,.045);at(arm.b,0,.091);at(hand,28,.069);
      at(foot,31,.09);at(arm.b,-30,.062);
    }
  }
  const geometry=new SphereGeometry(1,28,18);
  // Size for overlapping flights and the final .82 beat of the rupture.
  let capacity=1;
  for(let i=0;i<bubbles.length;i++){
    let j=i+1;
    while(j<bubbles.length&&bubbles[j].start<=bubbles[i].end+.83)j++;
    capacity=Math.max(capacity,j-i);
  }
  const pool=Array.from({length:capacity},()=>soap(root,pane,time,geometry));
  const sprayFx=spray(root),ripples=surface(root,w,h),tune=melody();
  const wrist=new Vector3(),front=new Vector3(0,0,1);
  let nextSpray=0,strokes=0,stairs=0,rainbow=0,acknowledged=false,duetMask=0;
  for(const q of pool)Object.assign(q,popLight(root));
  const passes=fish.map(()=>({held:0,participated:false,reacted:false,avoid:0,length:1}));
  const wake=new Vector3();
  let previous=-1,trail=0,fit;
  function reset(base,space){
    fit=reachProfile(base,space);
    previous=-1;trail=nextSpray=strokes=stairs=rainbow=duetMask=0;acknowledged=false;
    sprayFx.clear();ripples(null);tune.reset();
    for(const q of pool){q.order=q.burst=-1;q.m.visible=q.flash.visible=false;}
    for(const [i,f] of fish.entries()){
      swimmers[i].visible=false;
      Object.assign(passes[i],{held:0,participated:false,reacted:false,avoid:0,length:fishLength(w,h,space,base,f.side)});
    }
  }
  function swim(dt,b,now,input){
    const mask=input.swimming.tick(input.hands,b,now,dt);
    if(mask){
      sound.splash(mask);strokes++;
      if(strokes>=2&&!acknowledged&&b>reactions.splash[0]&&b<reactions.splash[1]&&!input.scene){
        acknowledged=true;sound.say('splash');
      }
    }
    if(now<=trail)return;
    trail=now+.077;
    for(let i=0;i<2;i++){
      const hand=input.hands[i];
      if(!hand.linked||hand.speed<.085)continue;
      sprayFx.toss(hand,3+Math.round(4*input.current.energy),.012,i?1:-1);
      input.reply=Math.max(.42,input.reply);
    }
  }
  function update(dt,b,base,eye,input,state,hero){
    state.bubble=null;state.fish=null;ripples(null);
    const now=time.value;
    if(state.phase==='swim')swim(dt,b,now,input);
    for(let i=0;i<bubbles.length;i++){
      const e=bubbles[i];
      if(b<e.start||b>e.end+.83||!plays(e,input.run))continue;
      const q=pool[i%pool.length],m=q.m,p=m.position;
      const fresh=q.order!==i;
      if(fresh){
        q.order=i;q.burst=-1;q.rupture.value=0;m.visible=true;
        q.hue.value=i*.8+.73*(input.run%3);
      }
      if(q.burst<0){
        q.prev.copy(p);
        bubbleAt(p,e,b,base,eye,fit);
        if(fresh||b-previous>.55)q.prev.copy(p);
        m.scale.setScalar(e.radius*ramp(b,e.start,e.start+.46));
        let hand=null;
        if(b<e.end)for(let k=0;k<2;k++){
          if(tryPop(input.hands[k],input.tips[k],p,q.prev,e)){
            hand=input.hands[k];break;
          }
        }
        if(hand||b>=e.end){
          q.burst=b;
          q.hit=!!hand;
          q.flash.position.copy(p);
          q.flash.quaternion.setFromUnitVectors(front,wrist.subVectors(eye,p).normalize());
          q.flash.scale.setScalar(e.radius*2.5);
          sprayFx.toss(p,hand?24:5,e.radius*.72);
          if(hand){
            state.lastPop=e.arrival;
            hand.buzz?.(.15,26);
            const note=tune.hit(b,e);
            sound.pop(note,e.side);input.reply=1;input.popAt=b;input.popSide=e.side;
            if(e.pattern==='stairs'&&++stairs===3)sound.flourish();
            if(e.pattern==='rainbow'&&++rainbow===3)input.current.ribbon=b;
            if(e===bubbles[0])sound.say('giggle');
            if(e.arrival===PAIR){
              duetMask|=e.side<0?1:2;
              if(duetMask===3)input.current.butterfly=input.duetAt=b;
            }
          }
        }else state.bubble??=p;
      }
      if(q.burst>=0){
        const u=clamp((b-q.burst)/.82);
        q.rupture.value=1.5*clamp(u*3.2);m.visible=u<.32;
        q.flash.visible=q.hit&&u<1;
        q.phase.value=u;
      }
    }
    for(const q of pool)if(q.order>=0&&b>bubbles[q.order].end+.83)q.m.visible=q.flash.visible=false;
    for(let i=0;i<fish.length;i++){
      const f=fish[i],obj=swimmers[i],run=passes[i];
      obj.visible=b>=f.start&&b<f.end;
      if(!obj.visible)continue;
      if(b>=f.warn&&b<=f.arrival)
        run.participated||=leaned(run,eye.x-base.x,f.side,dt);
      // A missed lean produces a gentle outward bank. Keep the accepted
      // direction fixed for the rest of this pass even if tracking changes.
      run.avoid+=((run.participated?0:1)-run.avoid)*(1-Math.exp(-dt*5));
      const p=fishAt(obj.position,f,b,base,eye,run.length,w,h,run.avoid);
      bounds(hero);
      clearGuide(p,f,b,run.length,parts);
      state.fish=p;
      const swim=(f.model?10:7.8)*now;
      obj.rotation.set(.075*Math.cos(swim*.4),-Math.PI*.5+
        f.side*fishTurn(b-f.arrival,f.arrival-f.cross)+.07*Math.sin(swim),
        -.10*f.side*run.avoid+.074*Math.sin(swim*.5),'YZX');
      obj.scale.setScalar(run.length/.206*ramp(b,f.start,f.start+1.25));
      wake.copy(p);wake.z-=.34*run.length;
      sprayFx.trail(wake,now);
      // The next silhouette can be visible while the previous rush recedes.
      if(b>=f.cross-2)sound.wash(p);
      if(p.z>=-.5*run.length)ripples(p,run.length);
      if(p.z>0&&p.z<=run.length*.51&&now>nextSpray){
        nextSpray=now+.075;
        wake.z=.055;sprayFx.toss(wake,6,run.length*.19);
      }
      if(b>f.arrival&&!run.reacted){
        run.reacted=true;
        if(run.participated){
          state.lean=-f.side;input.reply=1;sound.cleared(f.side);
          sprayFx.toss(wake,15,.12);
        }else input.miss=1;
      }
    }

    sprayFx.update(dt);previous=b;
  }
  // Emit from the posed gloves independently of the player's tracking.
  function paddle(hero,b){
    if(b<moves.swim[1]-1||b>=moves.swim[3]||time.value<nextSpray)return;
    nextSpray=time.value+.084;
    for(const {hand,s} of hero.sides){
      hand.getWorldPosition(wrist).applyMatrix4(pane.inverseGlass.value);
      sprayFx.toss(wrist,2,.018,-s);
    }
  }
  function interrupt(){for(const p of passes)p.held=0;previous=-1;}
  function chase(dt,b,input){
    if(input.act.swim>0)swim(dt,b,time.value,input);
    sprayFx.update(dt);
  }
  return {ready,reset,update,paddle,interrupt,visitor,chase};
}
