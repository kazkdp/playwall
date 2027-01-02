import {
  ShaderMaterial, SphereGeometry, InstancedMesh, Object3D, Vector3,
  MeshBasicMaterial, PlaneGeometry, Color,
} from '@iwsdk/core';
import { mesh, group, finish, tau } from './toys.js';
import { crossingVertex, crossingFragment } from './bay.js';
import { fish,bubbles,clamp,ramp,hold } from './chart.js';
import { bubbleAt,tryPop,reachProfile,fishAt,fishLength,fishTurn,clearGuide,leaned } from './score.js';
import { voyage } from './voyage.js';
import { surface } from './wake.js';
import {species} from './school.js';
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
  const pool=Array.from({length:384},()=>({p:new Vector3(),v:new Vector3(),life:0,size:0}));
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
      let tries=0;
      while(pool[cursor%pool.length].life>0){
        if(++tries===pool.length)return;
        cursor++;
      }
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
  const swimmers=Array.from({length:6},()=>group(root));
  const ready=loadFish(swimmers,time,pane,alive);
  const parts=Array.from({length:14},()=>new Vector3());
  function at(i,bone,y,radius){
    const p=parts[i];
    bone.localToWorld(p.set(0,y,0)).applyMatrix4(pane.inverseGlass.value);
    p.radius=radius;
  }
  function bounds(hero){
    const scale=hero.root.scale.x;
    at(0,hero.head,0,.175*scale);at(1,hero.body,58,.146*scale);
    let i=2;
    for(const {arm,foot,hand} of hero.sides){
      at(i,arm.a,0,.045*scale);at(i+1,arm.b,0,.055*scale);
      at(i+2,hand,28,.069*scale);at(i+3,foot,31,.09*scale);
      // Include both extended sleeve spans, even during a safe-side sweep.
      for(let j=0;j<2;j++){
        const middle=parts[i+4+j],from=parts[i+j],to=parts[i+j+1];
        middle.lerpVectors(from,to,.5);
        middle.radius=Math.hypot(.029*scale,.5*from.distanceTo(to));
      }
      i+=6;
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
  const demo=soap(root,pane,time,geometry);
  const live=[];
  const sprayFx=spray(root),ripples=Array.from({length:3},()=>surface(root,w,h));
  const route=voyage(root,pane,sound,sprayFx,swimmers);
  const wrist=new Vector3(),front=new Vector3(0,0,1);
  let nextSpray=0;
  const friend=swimmers[5],launch=new Vector3(),release=new Vector3();
  let friendRelease=-1,bopRelease=-1,copyX=0,copyY=0;
  const clears={wall:0,sneeze:0,stream:0};
  for(const q of pool)Object.assign(q,popLight(root));
  const passes=fish.map(()=>({held:0,participated:false,reacted:false,avoid:0,length:1}));
  const wake=new Vector3();
  let previous=-1,trail=0,fit;
  function reset(base,space){
    route.reset();
    fit=reachProfile(base,space);
    previous=friendRelease=bopRelease=-1;
    copyX=copyY=trail=nextSpray=clears.wall=clears.sneeze=clears.stream=0;
    demo.m.visible=false;
    sprayFx.clear();for(const clear of ripples)clear(null);
    for(const q of pool){q.order=q.burst=-1;q.m.visible=q.flash.visible=false;}
    for(const obj of swimmers)obj.visible=false;
    for(const [i,f] of fish.entries()){
      Object.assign(passes[i],{held:0,participated:false,reacted:false,avoid:0,length:f.size*fishLength(w,h,space,base,f.side)});
    }
  }
  function swim(dt,b,now,input,eye){
    const mask=input.swimming.tick(input.hands,b,now,dt);
    input.stroke=mask;
    const trace=input.scene.name==='deep';
    if(mask){
      if(trace)sound.glint(mask);
      else sound.splash(mask);
      if(mask===3){
        // A shared splash at the midpoint, safely below the child's face.
        wrist.lerpVectors(input.hands[0],input.hands[1],.5);
        wrist.y-=.12;
        wrist.z=Math.min(wrist.z,eye.z-.40);
        sprayFx.toss(wrist,12,.042);
      }
    }
    if(now<=trail)return;
    trail=now+.077;
    for(let i=0;i<2;i++){
      const hand=input.hands[i];
      if(!hand.linked||hand.speed<.085)continue;
      sprayFx.toss(hand,1+Math.round(2*input.current.energy),.012,i?1:-1);
      input.reply=Math.max(.42,input.reply);
    }
  }
  // Use the spare butterflyfish between passes. Its movement follows a
  // filtered hand displacement, not a hit window or a required gesture.
  function story(dt,b,base,eye,input,hero){
    demo.m.visible=b>=105&&b<110;
    if(demo.m.visible){
      const a=input.anchor;
      hero.sides[1].hand.localToWorld(wrist.set(0,29,23)).applyMatrix4(pane.inverseGlass.value);
      demo.m.position.set(a.x-.32*a.scale,a.y+.34*a.scale,a.z-.21*a.scale);
      demo.m.position.lerp(wrist,ramp(b,107,109));
      demo.m.scale.setScalar(.067*ramp(b,105,106.5));
      demo.rupture.value=1.5*ramp(b,109.3,110);
      if(previous<109.5&&b>=109.5)sprayFx.toss(demo.m.position,12,.05);
    }
    let bubble=null;
    for(const q of live)if(bubbles[q.order].rescue&&q.burst<0)bubble=q.m;
    const show=hold(b,54,58,120,123)+hold(b,435,439,453,456);
    if(show>0){
      friend.visible=true;
      const [left,right]=input.hands;
      const hand=left.linked&&(!right.linked||left.speed>right.speed)?left:right;
      const copy=hold(b,59,63,84,88);
      const dx=hand.linked?hand.x-hand.px:0,dy=hand.linked?hand.y-hand.py:0;
      copyX=Math.max(-.17,Math.min(.17,copyX*Math.exp(-dt*4)+dx));
      copyY=Math.max(-.14,Math.min(.14,copyY*Math.exp(-dt*4)+dy));
      const returned=b>430;
      const approach=returned?hold(b,452,454,455,456):0;
      const face=returned?1:-1;
      const pos=friend.position;
      pos.set(.29+.04*Math.sin(b*.5)+copy*(copyX+.25*(eye.x-base.x)),
        .08+.05*Math.cos(b*.56)+copy*copyY,-.47);
      if(returned)pos.x*=-1;
      friend.rotation.set(.08*Math.sin(b),face>0?-.4:Math.PI+.4,
        .15*Math.sin(b*2)+copy*(copyY*4+copyX*2+.23*Math.sin(b*3)),'YZX');
      let size=1.34;
      if(bubble&&!returned){
        const k=ramp(b,88,94);
        pos.lerp(bubble.position,k);
        size+=(Math.min(1.34,bubble.scale.x*6.2)-size)*k;
      }else if(!returned&&friendRelease>=0&&b<friendRelease+3){
        const k=ramp(b,friendRelease,friendRelease+3);
        pos.lerp(launch,1-k);pos.y+=.15*Math.sin(k*Math.PI);
        size=.82+.52*k;
      }else if(approach&&bopRelease<0&&bubble){
        pos.lerp(wrist.copy(bubble.position).addScaledVector(front,-.17),approach);
        pos.x-=.12*approach;size-=.66*approach;
      }
      friend.scale.setScalar(size*show);
    }
    // The floating miniature is the real rig. Restore its exact calibrated
    // anchor on release, preview seeks, and replay.
    const a=input.anchor;
    const weight=ramp(b,420,426)*(bopRelease>=0?1-ramp(b,bopRelease,bopRelease+2.6):bubble?1:0);
    input.floating=weight>0;
    if(weight||input.wasFloating){
      hero.root.position.set(a.x,a.y,a.z);
      hero.root.scale.setScalar(a.scale);
      if(weight){
        const radius=bubble?.scale.x??.135;
        const size=Math.min(a.scale,radius*3.13);
        const centre=bubble?.position??release;
        hero.root.position.lerp(wrist.copy(centre).setY(centre.y-.226*size),weight);
        hero.root.scale.setScalar(a.scale+(size-a.scale)*weight);
        hero.root.rotation.z=.12*Math.sin(b*1.6)*weight;
      }else hero.root.rotation.z=0;
    }
    input.wasFloating=input.floating;
    input.freed=bopRelease>=0?1:0;
  }
  function update(dt,b,base,eye,input,state,hero){
    state.bubble=null;state.fish=null;for(const clear of ripples)clear(null);
    const now=time.value;
    input.paddling=b>=8&&b<88||b>=136&&b<168||b>=224&&b<272||b>=288&&b<310||
      b>=320&&b<350||b>=397&&b<402||b>=456&&b<519;
    input.stroke=0;
    if(input.paddling)swim(dt,b,now,input,eye);
    else input.swimming.coast(dt);
    if(b-previous>.55)for(const q of pool)if(q.order>=0&&b>=bubbles[q.order].end){
      q.order=-1;q.m.visible=q.flash.visible=false;
    }
    live.length=0;
    for(let i=0;i<bubbles.length;i++){
      const e=bubbles[i];
      if(b<e.start)break;
      if(b>e.end+.83)continue;
      const q=pool[i%pool.length],m=q.m,p=m.position;
      const fresh=q.order!==i;
      if(fresh&&b>=e.end)continue;
      if(fresh){
        q.order=i;q.burst=-1;q.rupture.value=0;m.visible=true;
        q.hue.value=i*.8+.73*(input.run%3);
      }
      if(q.burst<0){
        q.prev.copy(p);
        bubbleAt(p,e,b,base,eye,fit);
        if(fresh||b-previous>.55)q.prev.copy(p);
        const radius=e.rescue?e.radius+(e.pattern==='friend'?.13:.26)*(1-ramp(b,e.settle-4,e.settle)):e.radius;
        const fade=e.rescue?1:1-ramp(b,e.until,e.end);
        m.scale.setScalar(radius*fade*ramp(b,e.start,e.start+(e.rescue?6:.46)));
        q.hand=null;
      }
      live.push(q);
    }
    // Traverse each frame in hand-travel order. The wall can be swept
    // either way. A claim removes that film for the other hand immediately.
    for(let k=0;k<2;k++){
      const palm=input.hands[k],tip=input.tips[k];
      const h=tip.linked&&tip.speed>palm.speed?tip:palm;
      if(!h.linked)continue;
      if(h.speed*dt>.03){
        for(let i=0;i<live.length;i++){
          const item=live[i],p=item.m.position;
          item.rank=p.x*(h.x-h.px)+p.y*(h.y-h.py)+p.z*(h.z-h.pz);
          let j=i;
          while(j>0&&live[j-1].rank>item.rank){live[j]=live[j-1];j--;}
          live[j]=item;
        }
      }
      for(const q of live){
        if(q.hand||q.burst>=0)continue;
        const e=bubbles[q.order];
        if(b>=e.settle-.7&&b<e.until&&(!e.rescue||b>=e.settle-.45&&h.speed>.045)&&tryPop(palm,tip,q.m.position,q.prev,e))q.hand=palm;
      }
    }
    for(const q of live){
      const e=bubbles[q.order],m=q.m,p=m.position,hand=q.hand;
      if(q.burst<0){
        if(hand||b>=e.end){
          q.burst=b;
          q.hit=!!hand||e.rescue;
          if(e.rescue){
            if(e.pattern==='friend'){friendRelease=b;launch.copy(p);}
            else{bopRelease=b;release.copy(p);}
            state[e.pattern+'Saved']=!!hand;
            sound.flourish();
            if(!hand)sound.pop(0,e.side);
          }
          q.flash.position.copy(p);
          q.flash.quaternion.setFromUnitVectors(front,wrist.subVectors(eye,p).normalize());
          q.flash.scale.setScalar(e.radius*2.5);
          sprayFx.toss(p,hand?14:3,e.radius*.72);
          if(hand){
            state.lastPop=e.arrival;
            hand.buzz?.(.15,26);
            state.popCount++;
            const count=e.rescue?0:++clears[e.pattern];
            sound.pop(count?count-1:0,e.side);input.reply=1;input.popAt=b;input.popSide=e.side;
            if(count===8){
              sound.flourish();input.current.butterfly=input.duetAt=b;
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
    for(const obj of swimmers)obj.visible=false;
    story(dt,b,base,eye,input,hero);
    let measured=false;
    for(let i=0;i<fish.length;i++){
      const f=fish[i],obj=swimmers[f.model],run=passes[i];
      if(b<f.start||b>=f.end)continue;
      obj.visible=true;
      if(b>=f.warn&&b<=f.arrival)
        run.participated||=leaned(run,eye.x-base.x,f.side,dt);
      // A missed lean produces a gentle outward bank. Keep the accepted
      // direction fixed for the rest of this pass even if tracking changes.
      run.avoid+=((run.participated?0:1)-run.avoid)*(1-Math.exp(-dt*5));
      const p=fishAt(obj.position,f,b,base,eye,run.length,w,h,run.avoid);
      if(!measured){bounds(hero);measured=true;}
      clearGuide(p,f,b,run.length,parts);
      state.fish=p;
      const swim=species[f.model===5?1:f.model].speed*now;
      obj.rotation.set(.075*Math.cos(swim*.4),-Math.PI*.5+
        f.side*fishTurn(b-f.arrival,f.arrival-f.cross)+.07*Math.sin(swim),
        -.10*f.side*run.avoid+.074*Math.sin(swim*.5),'YZX');
      obj.scale.setScalar(run.length/.206*ramp(b,f.start,f.start+1.25));
      wake.copy(p);wake.z-=.34*run.length;
      sprayFx.trail(wake,now);
      // The next silhouette can be visible while the previous rush recedes.
      if(b>=f.cross-2)sound.wash(p,f.channel);
      if(p.z>=-.5*run.length)ripples[f.channel](p,run.length);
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

    route.update(dt,b,base,eye,input,state,hero,fit);
    sprayFx.update(dt);previous=b;
  }
  // Emit from the posed gloves independently of the player's tracking.
  function paddle(hero,input){
    if(!input.scene||!input.paddling||time.value<nextSpray)return;
    nextSpray=time.value+.084;
    for(const {hand,s} of hero.sides){
      hand.getWorldPosition(wrist).applyMatrix4(pane.inverseGlass.value);
      sprayFx.toss(wrist,1,.018,-s);
    }
  }
  function interrupt(){route.interrupt();for(const p of passes)p.held=0;previous=-1;}
  return {ready,reset,update,paddle,interrupt,contact:p=>sprayFx.toss(p,7,.045)};
}
