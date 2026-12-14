import {chamfer} from './joinery.js';
import * as T from 'three';

export const clamp=t=>Math.max(0,Math.min(1,t));
const rise=t=>1-(1-clamp(t))**3;

// Each crossing follows the actual centreline. All spans share the same
// beam, cap and blueprint batches, including elevated crossing decks.
export function trestle(batch,baked=false,kit=false) {
  const wood=batch(chamfer(.5,.5,.105,1).rotateX(-Math.PI/2),0xffffff,512);
  // Shade the joints where each member seats in the next. All spans still
  // share one geometry. The brass and wood colours come from each instance.
  const {position,normal}=wood.geometry.attributes;
  const colors=[];
  for(let j=0;j<position.count;j++){
    const light=(position.getY(j)>0?.9:.61)*(1-.24*Math.abs(normal.getY(j)));
    colors.push(light,light*.98,light*.96);
  }
  wood.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  wood.material.vertexColors=true;
  wood.material.roughness=.57;
  const caps=batch(new T.CylinderGeometry(.74,1,.48,8).rotateX(Math.PI/2),0xffbf56,64);
  Object.assign(caps.material,{metalness:.48,roughness:.3});
  const guide=batch(new T.BoxGeometry(1,1,1),0xffb337,512,false);
  guide.material.transparent=true;
  guide.material.opacity=.55;
  guide.material.depthWrite=false;
  const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),delta=new T.Vector3();
  const mounts=[],fixtures=[],medallions=[],parts=[],points=[],starts=[],lamps=[];

  let last=0;
  function reset(path) {
    let {bays,span}=path.spec;
    caps.count=wood.count=guide.count=0;
    lamps.length=points.length=starts.length=parts.length=0;
    mounts.length=fixtures.length=medallions.length=0;
    last=0;
    if(!bays)return;
    let origin=path.centre;
    const at=(i,side,y)=>{
      const s=origin+(i-bays/2)*span;
      const p=path.at(s),d=path.at(s+.001).sub(path.at(s-.001));d.y=0;d.normalize();
      return p.add(new T.Vector3(d.z*side,y,-d.x*side));
    };
    const stud=(i,u,x,y,size)=>{
      const p=at(u,x,y);
      const axis=at(u,x*2,y).sub(p).normalize();
      medallions.push({i,p,axis,size});
    };
    const {shape,bridge}=path.spec;
    const near=at(bays/2,1,0).z>at(bays/2,-1,0).z?1:-1;
    const gallery=bridge==='gallery'||bridge==='timber',twilight=bridge==='suspension';
    // A portal uses the local tangent, but its posts stay plumb on hills.
    // Sweep the roof in short facets to kick up both copper eaves.
    function portal(i,u,beam,arch){
      const cedar=0x984627,brass=0xffbe61,patina=0x277971;
      const across=(a,b,y,w,c)=>beam(at(u,a,y),at(u,b,y),w,c,.10);
      const p=at(u,0,0),axis=at(u,1,0).sub(p),yaw=Math.atan2(-axis.z,axis.x);
      const mount=(kind,x,y)=>mounts.push({kind,i,p:at(u,x,y),yaw});
      across(-.135,.135,-.032,.015,cedar);
      for(const sign of [-1,1]){
        const x=.129*sign;
        const post=(a,b,w,c)=>beam(at(u,x,a),at(u,x,b),w,c,.05);
        post(-.032,.244,.018,cedar);
        post(-.038,.009,.029,patina);
        post(.009,.018,.027,brass);
        post(.207,.234,.026,brass);
        stud(i,u,x*1.1,.219,.006);
        const rib=arch?[[.13,.205],[.105,.238],[.055,.256],[0,.262]]:
          [[.13,.19],[.117,.236],[.076,.275],[0,.292]];
        const sweep=(profile,w,color,delay)=>{
          for(let j=1;j<profile.length;j++){
            const point=([a,h])=>at(u,a*sign,h);
            beam(point(profile[j-1]),point(profile[j]),w,color,delay);
          }
        };
        sweep(rib,.015,arch?cedar:brass,.12);
        if(arch){
          sweep([[0,.29],[.06,.277],[.116,.258],[.154,.261],[.171,.273]],.019,patina,.17);
        }
      }
      if(arch){
        across(-.163,.163,.245,.012,cedar);
        fixtures.push({i,p:at(u,.145*(i%2?1:-1),.241),kind:'pendant',size:.73,yaw});
        if(kit)mount('RoofCap',0,.291);
        else across(-.031,.031,.303,.012,brass);
      }else{
        across(-.162,.142,.25,.013,patina);
        if(kit){
          mount('ChimeCharm',-.156,.248);
          mount('Semaphore',.098,.266);
        }else{
          fixtures.push({i,p:at(u,-.132,.248),kind:baked?'Bell':'pendant',size:.72,yaw});
          across(.061,.146,.269,.017,0xca4834);
          across(.114,.132,.27,.019,0xffe9bb);
        }
      }
    }
    for(let i=0;i<bays;i++){
      points.push(at(i+.5,0,0));starts.push(null);
      const beam=(a,b,size,color,delay)=>parts.push({i,a,b,size,color:new T.Color(color),delay});
      // Curved shoes at the ends make the join to the bare rails readable.
      for(const u of [0,bays])if(i===(u?bays-1:0)){
        const dir=u?-1:1;
        beam(at(u,-.079,-.031),at(u,.079,-.031),.016,0x245267,0);
        for(const sign of [-1,1]){
          beam(at(u,sign*.074,-.031),at(u+dir*.46,sign*.074,-.031),.014,0xffbb59,.08);
          stud(i,u+.18*dir,sign*.082,-.031,.005);
        }
      }
      if(!twilight){
        for(const x of [-.055,.055])beam(at(i,x,-.029),at(i+1,x,-.029),.012,0x823d29,.04);
        if(i===1||i===bays-2||i===(bays>>1))portal(i,i+.5,beam,gallery);
        if(gallery)for(const x of [-.15,.15]){
          beam(at(i,x,.25),at(i+1,x,.25),.012,0x27635d,.16);
        }
        continue;
      }
      // Cable bridge with pierced lantern crowns.
      {
        const trim=0xffc36a,deep=0x213c65,paint=shape?0x218883:0xcb4336;
        const post=(u,x,y,h,w,c,delay=.08)=>beam(at(u,x,y),at(u,x,h),w,c,delay);
        const across=(u,y,w,c,depth=.082)=>beam(at(u,-depth,y),at(u,depth,y),w,c,.07);
        const edge=(x,y,w,c)=>beam(at(i,x,y),at(i+1,x,y),w,c,.16);
        for(const sign of [-1,1]){
          const x=sign*.067;
          edge(x,-.033,.014,deep);edge(x,-.025,.005,trim);
          const outer=.126*sign;
          if(shape==='summit'){
            // Splayed stays instead of a suspended cable. Attach each fan
            // to its own tower, even when the roadbed bends at the ends.
            const tower=i<4?2:7;
            if(i!==4){
              const foot=i<tower?i:i+1;
              // Follow the outer edge on curved approaches so a straight
              // chord cannot cut across the locomotive's clearance envelope.
              const steps=2*Math.abs(foot-tower);
              const stay=t=>at(tower+(foot-tower)*t,outer,.202-.227*t);
              for(let j=0;j<steps;j++)beam(stay(j/steps),stay((j+1)/steps),.0045,trim,.16);
              stud(i,foot,outer*1.06,-.033,.006);
            }
            if(sign===1)across(i,-.038,.01,deep,.13);
          }else{
            const cable=t=>t<2?.009+t*.103:t>7?.009+(9-t)*.103:.041+.174*((t-4.5)/2.5)**2;
            for(let j=0;j<3;j++){
              const u=i+j/3;
              beam(at(u,outer,cable(u)),at(u+1/3,outer,cable(u+1/3)),.0065,trim,.19);
              post(u,outer,-.037,cable(u),.0026,0xa45930,.15);
              if(sign===1)across(u,-.039,.007,deep,.127);
            }
            // The last bay ends after the final regular hanger. Seat both
            // ends in matching brass shoes and tie the outer cable to the deck.
            if(i===0||i===bays-1){
              const end=i===0?0:bays;
              post(end,outer,-.04,.013,.012,deep,.12);
              post(end,outer,.003,.015,.016,trim,.17);
              if(end&&sign===1)across(end,-.039,.009,deep,.127);
            }
          }
          edge(outer,-.04,.016,paint);edge(outer,-.027,.006,trim);
        }
        for(const u of i===0?[0,1]:[i+1]){
          if(u===2||u===7){
            across(u,-.064,.023,deep,.147);
            across(u,.212,.022,paint,.135);
            across(u,.227,.009,trim,.153);
            across(u,.236,.008,deep,.161);
            for(const sign of [-1,1]){
              const x=sign*.126;
              post(u,x,-.064,.244,.025,paint);
              for(const y of [-.046,.018,.195,.235])post(u,x,y,y+.01,.037,trim,.13);
              for(const y of [-.046,.018,.195,.235])stud(i,u,sign*.145,y,.0064);
              if(baked){
                const p=at(u,x,.256);
                lamps.push({p,i});
                fixtures.push({i,p,kind:'Crown',size:1});
                if(u===7&&sign===near){
                  post(u,x,.277,.319,.004,trim,.21);
                  const pin=at(u,x,.319);
                  pin.x+=.035;
                  fixtures.push({i,p:pin,kind:'Sock',size:1});
                }
                continue;
              }
              // A cage holds each lantern between a brass sill and peaked roof.
              for(const du of [-.083,.083])for(const dx of [-.009,.009])
                post(u+du,x+dx,.244,.269,.002,deep,.21);
              post(u,x,.242,.246,.029,trim,.19);
              post(u,x,.274,.279,.021,paint,.22);
              lamps.push({p:at(u,x,.256),i});
              post(u,x,.244,.268,.021,0xffdf73,.2);
              post(u,x,.268,.274,.027,deep,.21);
              post(u,x,.274,.288,.007,trim,.22);
            }
          }
        }
      }
    }
    // Low brass-edged decks leave room for the lower train.
    for(origin of path.spans){
      bays=5;span=.098;
      for(let j=0;j<bays;j++){
        const i=points.length;
        points.push(at(j+.5,0,0));starts.push(null);
        const beam=(a,b,size,color,delay)=>parts.push({i,a,b,size,color:new T.Color(color),delay});
        beam(at(j,-.078,-.036),at(j,.078,-.036),.014,0x173f53,.03);
        for(const x of [-.063,.063]){
          stud(i,j+.5,x*1.11,-.033,.005);
          const p=(u,y)=>at(j+u,x,y);
          beam(p(0,-.032),p(1,-.032),.016,0x17516a,.05);
        }
        if(j===2)portal(i,j+.5,beam,gallery);
      }
    }
  }
  function claim(made,now,sounds){
    for(let i=0;i<made.length;i++)if(made[i]&&starts[i]===null){
      starts[i]=last=Math.max(now,last+.065);
      sounds?.cue(last+.09,'beam',i);
      sounds?.cue(last+.41,'latch',i);
      if(lamps.some(l=>l.i===i))sounds?.cue(last+.28,'cable',i);
    }
  }
  const faceNormal=new T.Vector3(0,0,1),hinge=new T.Vector3();
  function draw(now){
    caps.count=wood.count=guide.count=0;
    for(const {i,a,b,size,color,delay} of parts){
      const built=starts[i]!==null, t=built?rise((now-starts[i]-delay)/.19):0;
      const o=t>0?wood:guide;
      delta.subVectors(b,a);
      // Diagonal braces swing about their lower socket. Vertical columns
      // telescope, then their retaining collars seat with a small recoil.
      const brace=Math.abs(delta.y)>.024&&Math.hypot(delta.x,delta.z)>.034;
      const fraction=!t?1:brace?.72+.28*t:t;
      if(t&&t<1){
        if(brace){
          hinge.set(-delta.z,0,delta.x).normalize();
          delta.applyAxisAngle(hinge,(1-t)*(delta.y>0?-1:1)*.91);
        }
        delta.multiplyScalar(1+.044*Math.sin(t*Math.PI*3)*t);
      }
      dummy.scale.set(size*(t?1:.58),fraction*delta.length(),size*(t?1:.58));
      dummy.position.copy(a).addScaledVector(delta,fraction*.5);
      dummy.quaternion.setFromUnitVectors(axis,delta.normalize());
      dummy.updateMatrix();
      if(t)wood.setColorAt(o.count,color);
      o.setMatrixAt(o.count++,dummy.matrix);
    }
    for(const {i,p,axis,size} of medallions){
      if(starts[i]===null)continue;
      const t=clamp((now-starts[i]-.3)/.11);
      if(!t)continue;
      dummy.position.copy(p).addScaledVector(axis,.026*(1-t*t));
      dummy.scale.setScalar(size*Math.min(1,t*4));
      dummy.quaternion.setFromUnitVectors(faceNormal,axis);
      dummy.rotateZ((1-t)*Math.PI);
      dummy.updateMatrix();caps.setMatrixAt(caps.count++,dummy.matrix);
    }
    caps.instanceMatrix.needsUpdate=wood.instanceMatrix.needsUpdate=guide.instanceMatrix.needsUpdate=true;
    if(wood.instanceColor)wood.instanceColor.needsUpdate=true;
  }
  // Initialise the colour attribute before PlayWall prewarms the material.
  wood.setColorAt(0,new T.Color());caps.count=wood.count=guide.count=0;
  return {points,mounts,fixtures,lamps,starts,reset,claim,draw,settled:now=>now>=last+.43};
}

// Separate contact limits keep a fast stroke from masking the second
// (metal) impact. Drop stale events on frame stalls rather than replaying them.
export function mechanism(sfx){
  const events=[],next=new Map();
  function cue(when,kind,key){events.push({when,kind,key})}
  function update(now){
    for(let j=events.length-1;j>=0;j--){
      const {when,kind,key}=events[j];
      if(now<when)continue;
      events.splice(j,1);
      if(now-when>.105||now<(next.get(kind)??0))continue;
      next.set(kind,now+(kind==='steel'?.074:.058));
      const ratio=1+.018*Math.sin(key*13.7);
      const ring=(f,f2,d,peak,at=0,type='sine')=>
        sfx.tone({type,f:f*ratio,f2:f2*ratio,d,peak,at,a:.002});
      const strike=(f,f2,d,peak,at=0)=>sfx.noise({f,f2,d,peak,at,a:.001});
      if(kind==='cable'){
        ring(229,508,.18,.041,0,'triangle');
        ring(462,984,.205,.017);
      }else if(kind==='latch'){
        strike(3200,680,.048,.054);
        ring(412,184,.095,.066,0,'triangle');
        ring(1246,1218,.19,.024,.021);
      }else if(kind==='steel'){
        strike(5100,2040,.026,.036);
        ring(1840,1755,.082,.021);
        ring(2790,2740,.05,.009,.012);
      }else{
        const deep=kind==='beam';
        ring(deep?178:364,deep?83:159,deep?.14:.065,deep?.09:.055,0,'triangle');
        strike(deep?750:1420,deep?194:473,deep?.074:.038,deep?.064:.046);
        if(deep)ring(286,234,.099,.03,.019);
      }
    }
  }
  return {cue,update,reset(){events.length=0;next.clear()}};
}
