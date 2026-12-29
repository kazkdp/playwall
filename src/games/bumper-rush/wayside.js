import { InstancedMesh, Object3D } from 'three';
import { maple, pine, random } from './landscape.js';
import { GOLD, IVORY, PI, RED, paint } from './paint.js';
import { DEPTH, PATCHES, RUN, section, smooth } from './route.js';
import { FAR } from './ribbon.js';

function meadow(p) {
  p.ball(0x466153,.202,-.241,0,.286,.237,.425,8);
  p.ball(0x94b452,.185,-.091,0,.216,.105,.401,9);
  for (let i=0;i<5;i++) {
    const z=i*.088-.14, x=.054+.013*Math.cos(i*3);
    p.box(0x3b7046,x,.012,z,.006,.058,.007,.21*i-.42);
    p.ball([IVORY,GOLD,0xff9271][i%3],x,.041,z,.013,.011,.012,5);
  }
  p.ball(0x538947,.19,.017,-.128,.072,.056,.087,6);
}

function grove(p) {
  pine(p,.22,-.054,-.05,.51,0x205265);
  pine(p,.115,-.035,.16,.324,0x348266);
  maple(p,.17,-.04,-.242,.297,0xf37c36);
  p.ball(0x52843d,.074,.008,.095,.062,.047,.065,6);
}

function crag(p) {
  p.drum(0x745a68,.278,-.121,0,.361,.614,0,.236,6);
  p.drum(0xbd775c,.278,.211,0,.235,.062,0,.21,6);
  p.drum(0x8fa947,.278,.254,0,.212,.041,0,.173,6);
  pine(p,.24,.26,0,.182,0x326459);
  for(let i=0;i<4;i++) p.drum(i%2?0x95665d:0xe29364,.121,.036*i,.14,.135,.035,0,.121,6);
}

function chevron(p) {
  p.box(0x294454,0,.067,0,.019,.152,.024);
  p.box(0xffca4c,0,.171,0,.165,.123,.02);
  p.box(0x192640,0,.171,.012,.149,.107,.009);
  for(const x of [-.027,.027]) for(const k of [-1,1])
    p.box(0xffdb56,x,.171+k*.019,.019,.054,.022,.007,k*.87,false);
}

function podium(p) {
  p.drum(0x294458,0,.03,0,.062,.136,0,.047,8);
  p.drum(0xff982e,0,.107,0,.052,.02,0,.032,10);
  p.drum(GOLD,0,.132,0,.011,.063,0,.016,8);
  p.drum(GOLD,0,.182,0,.024,.076,0,.059,12);
  p.drum(0xffe88d,0,.226,0,.062,.012,0,.062,12);
  for (const k of [-1,1]) p.ring(GOLD,k*.05,.193,0,.027,.006,0,10);
  p.drum(0xffdb96,.088,.105,0,.006,.418,0,.005,6);
  p.ball(GOLD,.088,.32,0,.011);
  for(let j=0;j<3;j++) {
    p.box(j===1?IVORY:RED,.146,.292-.022*j,0,.118,.022,.007,-.054);
    p.box(j===1?0x24bfb4:0x154465,.135,.2-.018*j,0,.092,.018,.007,.074);
  }
}

// Each family has a fixed pool. Only update matrices for this short stretch
// of road, with no new meshes or materials when changing sections or heats.
export function wayside(road) {
  const pose=new Object3D(), batches=[], places=[], next=random(6723);
  function batch(build,count) {
    const p=paint();
    build(p);
    const source=p.mesh(), m=new InstancedMesh(source.geometry,source.material,count);
    m.frustumCulled=false;
    road.add(m);
    batches.push(m);
    return m;
  }
  const grass=batch(meadow,28), trees=batch(grove,28), rocks=batch(crag,28);
  const signs=batch(chevron,4), cups=batch(podium,18);
  const leaf=batch(p=>p.box(0xffab35,0,0,0,.027,.012,.004,.48),12);
  function put(m,x,y,z,k,side=1,angle=0) {
    pose.position.set(x,y,z);
    if(m===signs) pose.rotation.set(0,side*angle,side===1?0:PI);
    else pose.rotation.set(0,side===1?angle:PI-angle,0);
    pose.scale.setScalar(k);
    pose.updateMatrix();
    m.setMatrixAt(m.count++,pose.matrix);
  }
  for (let i=0;i<2*RUN+2;i++) for(const side of [-1,1]) {
    const d=i*.5;
    if(section(d,PATCHES.bridge,.36) || section(d,PATCHES.tunnel,.2)) continue;
    places.push({m:grass,d,side,x:.433,y:0,k:1});
    const cutting=section(d,PATCHES.cutting,.86), forest=section(d,PATCHES.forest,1);
    if(cutting) places.push({m:rocks,d,side,x:.519,y:0,k:(.78+next()*.42)*cutting});
    else if(forest || (i%4===0 && next()<.66 && d<98 && !section(d,PATCHES.falls))) {
      places.push({m:trees,d,side,x:.464+next()*.062,y:0,k:(.76+next()*.41)*(forest||.5)});
    }
  }
  for(const [d,side] of [[5,-1],[26,1],[37,-1],[43,1],[62,-1],[69,-1],[84,1],[95,-1]]) {
    for(let j=0;j<3;j++) places.push({m:signs,d:d+j*.58,side,x:.505,y:0,k:1});
  }
  for(let d=PATCHES.parade[0];d<RUN-.25;d+=.86)
    for(const side of [-1,1]) places.push({m:cups,d,side,x:.503,y:0,k:1});
  places.sort((a,b)=>a.d-b.d);

  return ({d,scale},lap,t)=>{
    for(const m of batches) m.count=0;
    for(const a of places) {
      const depth=DEPTH+(a.d-d)*scale;
      if(depth<.13) continue;
      if(depth>FAR) break;
      const side=a.side*(lap%2?-1:1);
      const k=smooth(.13,.54,depth)*(1-smooth(4.58,FAR,depth));
      const x=side*(a.x+.46*(1-smooth(.13,.57,depth)));
      // Sign faces point inwards. Reverse the arrow on mirrored heats.
      put(a.m,x,a.y,-depth,k*a.k,side,a.m===signs?-.39:0);
    }
    const breeze=section(d,PATCHES.forest,1.5);
    if(breeze) for(let i=0;i<12;i++) {
      const u=(i*.37+t*.49)%1;
      put(leaf,Math.sin(i*17+u*3.7)*.55,.41*(1-u),-.71-i*.29-.9*(1-u),
        Math.sin(u*PI)*breeze,1,t*4+i);
    }
    for(const m of batches) {
      m.visible=m.count>0;
      if(m.visible) m.instanceMatrix.needsUpdate=true;
    }
  };
}
