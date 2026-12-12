import * as T from 'three';

export const clamp=t=>Math.max(0,Math.min(1,t));
const rise=t=>1-(1-clamp(t))**3;

// Make the trestle follow the actual centreline, with separate inner and
// outer stringers. All the timber and bolts share one instanced draw.
export function trestle(batch) {
  const wood=batch(new T.BoxGeometry(1,1,1),0xffffff,640);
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
  const guide=batch(new T.BoxGeometry(1,1,1),0xffb337,640,false);
  guide.material.transparent=true;
  guide.material.opacity=.55;
  guide.material.depthWrite=false;
  const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),delta=new T.Vector3();
  const parts=[],points=[],starts=[],lamps=[];

  let last=0;
  function reset(path) {
    const {bays,span}=path.spec;
    wood.count=guide.count=0;
    lamps.length=points.length=starts.length=parts.length=0;
    last=0;
    if(!bays)return;
    const at=(i,side,y)=>{
      const s=path.room/2+(i-bays/2)*span;
      const p=path.at(s),d=path.at(s+.001).sub(path.at(s-.001));d.y=0;d.normalize();
      return p.add(new T.Vector3(d.z*side,y,-d.x*side));
    };
    for(let i=0;i<bays;i++){
      points.push(at(i+.5,0,0));starts.push(null);
      const beam=(a,b,size,color,delay)=>parts.push({i,a,b,size,color:new T.Color(color),delay});
      if(path.spec.bridge!=='timber'){
        const stone=path.spec.bridge==='stone';
        const trim=stone?0xe4a853:0xbc7a35,deep=stone?0x633628:0x113d45,paint=stone?0xab5131:0x993221;
        const post=(u,x,y,h,w,c,delay=.08)=>beam(at(u,x,y),at(u,x,h),w,c,delay);
        const across=(u,y,w,c,depth=.082)=>beam(at(u,-depth,y),at(u,depth,y),w,c,.07);
        const edge=(x,y,w,c)=>beam(at(i,x,y),at(i+1,x,y),w,c,.16);
        for(const sign of [-1,1]){
          const x=sign*.067;
          edge(x,-.039,.024,deep);edge(x,-.027,.008,trim);
          edge(x*1.12,-.049,.007,paint);
          if(stone){
            // Three segmented masonry arches, alternating voussoirs and keystones.
            for(let j=0;j<5;j++){
              const u=i+j/5,v=u+.2;
              const arch=t=>-.187+.122*Math.sin(Math.PI*(t%3)/3);
              const cap=Math.abs((u+.1)%3-1.5)<.09;
              beam(at(u,x,arch(u)),at(v,x,arch(v)),cap?.037:.025,cap?trim:j%2?0xe1ae71:0xc68b4f,.105);
              post(u+.1,x,arch(u+.1),-.04,.027,j%2?paint:0x974022,.06);
            }
          }else{
            // Main cables over the two towers with gold vertical hangers.
            const cable=t=>t<2?.009+t*.103:t>7?.009+(9-t)*.103:.041+.174*((t-4.5)/2.5)**2;
            const outer=.126*sign;
            for(let j=0;j<3;j++){
              const u=i+j/3;
              beam(at(u,outer,cable(u)),at(u+1/3,outer,cable(u+1/3)),.0065,trim,.19);
              post(u,outer,-.037,cable(u),.0026,0xa45930,.15);
              if(sign===1)across(u,-.039,.007,deep,.127);
            }
            edge(outer,-.04,.016,paint);edge(outer,-.027,.006,trim);
            edge(x,-.083,.01,deep);
            beam(at(i,x,-.039),at(i+.5,x,-.083),.008,paint,.11);
            beam(at(i+.5,x,-.083),at(i+1,x,-.039),.008,paint,.11);
          }
        }
        for(const u of i===0?[0,1]:[i+1]){
          if(stone&&u%3===0){
            across(u,-.205,.05,deep);across(u,-.19,.043,0xeac486);
            for(const sign of [-1,1]){
              const x=sign*.066;
              post(u,x,-.189,-.035,.041,0xc58148);
              for(const y of [-.17,-.128,-.076])post(u,x,y,y+.008,.048,0xf3cf8b);
            }
          }
          if(!stone&&(u===2||u===7)){
            across(u,-.125,.041,deep,.152);
            across(u,.212,.022,paint,.135);
            across(u,.227,.009,trim,.153);
            across(u,.236,.008,deep,.161);
            for(const sign of [-1,1]){
              const x=sign*.126;
              post(u,x,-.12,.244,.03,paint);
              for(const y of [-.111,-.046,.018,.195,.235])post(u,x,y,y+.01,.037,trim,.13);
              lamps.push({p:at(u,x,.256),i});
              post(u,x,.244,.268,.021,0xffdf73,.2);
              post(u,x,.268,.274,.027,deep,.21);
              post(u,x,.274,.288,.007,trim,.22);
            }
          }
        }
        continue;
      }
      for(const j of i===0?[0,1]:[i+1]){
        beam(at(j,-.081,-.151),at(j,.081,-.151),.018,0x472a22,0);
        for(const sign of [-1,1]){
          beam(at(j,sign*.066,-.15),at(j,sign*.051,-.044),.014,0x89451e,.035);
          beam(at(j,sign*.071,-.065),at(j,sign*.071,-.046),.019,0xe4a343,.22);
        }
        beam(at(j,-.078,-.044),at(j,.078,-.044),.015,0xa96532,.115);
      }
      for(const sign of [-1,1]){
        const x=sign*.056;
        beam(at(i,x,-.145),at(i+1,x,-.054),.009,0xb96e36,.09);
        beam(at(i,x,-.054),at(i+1,x,-.145),.009,0x9e5024,.125);
        beam(at(i,sign*.066,-.14),at(i+1,sign*.066,-.14),.011,0x643721,.105);
        beam(at(i,x,-.03),at(i+1,x,-.03),.017,0x81431e,.18);
        beam(at(i,x*1.12,-.101),at(i+1,x*1.12,-.101),.005,0xdd9d46,.23);
      }
    }
  }
  function claim(made,now){
    for(let i=0;i<made.length;i++)if(made[i]&&starts[i]===null){
      starts[i]=last=Math.max(now,last+.065);
    }
  }
  function draw(now){
    wood.count=guide.count=0;
    for(const {i,a,b,size,color,delay} of parts){
      const built=starts[i]!==null, t=built?rise((now-starts[i]-delay)/.19):0;
      const o=t>0?wood:guide;
      const fraction=t||1;
      delta.subVectors(b,a);
      dummy.scale.set(size*(t?1:.58),fraction*delta.length(),size*(t?1:.58));
      dummy.position.copy(a).lerp(b,fraction*.5);
      dummy.quaternion.setFromUnitVectors(axis,delta.normalize());
      dummy.updateMatrix();
      if(t)wood.setColorAt(o.count,color);
      o.setMatrixAt(o.count++,dummy.matrix);
    }
    wood.instanceMatrix.needsUpdate=guide.instanceMatrix.needsUpdate=true;
    if(wood.instanceColor)wood.instanceColor.needsUpdate=true;
  }
  // Initialise the colour attribute before PlayWall prewarms the material.
  wood.setColorAt(0,new T.Color());wood.count=guide.count=0;
  return {points,lamps,starts,reset,claim,draw,settled:now=>now>=last+.43};
}

// Synchronise each sound with a visible contact. Suppress overlapping attacks
// on fast sweeps so one frame cannot trigger a burst of full-volume clicks.
export function mechanism(sfx){
  const events=[];
  let next=0;
  function cue(when,kind,key){events.push({when,kind,key})}
  function update(now){
    for(let j=events.length-1;j>=0;j--){
      const {when,kind,key}=events[j];
      if(now<when)continue;
      events.splice(j,1);
      if(now<next)continue;
      next=now+.032;
      if(kind==='steel'){
        sfx.tone({f:1620+key%4*110,f2:1260,d:.072,peak:.026});
        sfx.noise({f:4100,f2:2100,d:.037,peak:.057});
      }else{
        const deep=kind==='beam';
        sfx.tone({type:'triangle',f:(deep?148:292)+key%5*12,f2:deep?68:143,d:deep?.15:.077,peak:deep?.11:.069});
        sfx.noise({f:deep?530:970,f2:270,d:.065,peak:.085});
      }
    }
  }
  return {cue,update};
}
