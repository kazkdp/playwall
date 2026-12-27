// An articulated sheet. Each station owns a cross-fold shared by its two
// neighbours. The silhouette and the targets follow the same moving spine.
import {
  BufferGeometry, BufferAttribute, DynamicDrawUsage, DoubleSide, Mesh,
  MeshStandardMaterial, Matrix4, Vector3, Quaternion, Color,
} from '@iwsdk/core';

import { PAPER_PAINT } from './paper-paint.js';
import { cutLongPaper, longPaper } from './long-paper.js';

export const ribbonConfig = {
  id: 'dragon', rig: 'swim', zoneMode: 'spine4', scale: 1,
  flapHz: .58, shadowR: .16, audioFreq: 420, orbitPreset: 'ribbon',
};

const COUNT = 32;
const zoneAt = i => Math.min(3, Math.floor(i / 8));
const points = () => Array.from({length: COUNT+1}, () => new Vector3());
const UP = new Vector3(0,1,0);
// Bind each face to a permanent paint section. The moving spine only
// needs a position upload per frame, even during a four-colour reveal.
function ribbonPaint(geo,kind,vertices,panels) {
  const panel = new BufferAttribute(new Float32Array(panels.length*12),4);
  panels.forEach(({a,b,c,shade,trim},i)=>{
    const v=vertices[a];
    let station=v.i;
    if(kind==='kiteRay'){
      const x=(v.x+vertices[b].x+vertices[c].x)/3;
      if(v.pose?.wing) {
        station=Math.abs(x)<.10 ? 2 : (x<0 ? 8 : 16)+Math.min(7,Math.abs(x)*15);
      } else station=24+station/4;
    }
    // Section ownership stays constant across a face. Vary the rainbow
    // across its corners, even on the ray's single-station head.
    const zone=zoneAt(station);
    for(let k=0;k<3;k++){
      const corner=vertices[k===0?a:k===1?b:c];
      const band=kind==='kiteRay'
        ? (zone===0 ? corner.z/.39 : zone===3 ? corner.i/COUNT : (Math.abs(corner.x)-.09)/.43)
        : corner.i/8-zone;
      panel.setXYZW(i*3+k,station,shade,trim,band);
    }
  });
  geo.setAttribute('aPanel',panel);
  const uniforms={
    uTint:{value:Array.from({length:4},()=>new Color())},
    uWash:{value:[0,0,0,0]}, uPrism:{value:[0,0,0,0]}, uStart:{value:[.5,.5,.5,.5]},
    uFinish:{value:-1},
  };
  const mat=new MeshStandardMaterial({flatShading:true,side:DoubleSide,roughness:.94});
  mat.customProgramCacheKey=()=> 'throw-ribbon-wash-'+kind;
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=PAPER_PAINT+`
      attribute vec4 aPanel;
      uniform vec3 uTint[4];
      uniform float uWash[4],uPrism[4],uStart[4],uFinish;
      varying vec3 vDye,vGlow;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float fold=aPanel.y, trim=aPanel.z;
      vec3 paper=vec3(1.,.93,.78);
      vDye=paper*fold;
      vGlow=vDye*.28;
      if(fold<0.){
        vDye=fold==-1. ? vec3(.009,.006,.019) : vec3(1.,.95,.75);
        vGlow=vDye*.28;
      } else {
        int zone=min(3,int(aPanel.x*.125));
        float reveal=uWash[zone];
        if(reveal>0.){
          float station=aPanel.x/32.;
          float along=aPanel.x*.125-float(zone);
          float gap=abs(along-uStart[zone]);
          float wet=smoothstep(-.04,.17,reveal*1.22-gap);
          float edge=(1.-smoothstep(.01,.15,abs(reveal*1.22-gap-.12)))*(1.-smoothstep(.84,1.,reveal));
          vec3 ink=uPrism[zone]>.5 ? paperSpectrum(.92*aPanel.w+.08*trim) : uTint[zone];
          // The dragon's dorsal folds, the oarfish's lateral stripe and
          // the ray's wing pleats carry different highlights.
          float path=${kind==='dragon' ? 'along' : kind==='oarfish' ? '1.-along' : 'gap'};
          float mark=${kind==='dragon' ? 'smoothstep(.10,.45,trim)' : kind==='oarfish' ? 'smoothstep(.22,.45,trim)' : 'smoothstep(.82,1.21,fold)'};
          float shine=foldPulse(reveal,path)*(.18+.72*mark);
          float flight=1.-smoothstep(.025,.17,abs(station-uFinish));
          vec3 stain=mix(ink,paper,.31*trim)*fold;
          vDye=mix(vDye,stain,wet);
          vGlow*=1.-wet;
          vGlow+=pigmentLight(ink,wet,fold,.6,edge)
                +wet*mix(ink,paper,.34)*(shine+flight*(.32+.54*mark)+.17*mark);
        }
      }`);
    shader.fragmentShader='varying vec3 vDye,vGlow;\n'+shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vDye;')
      .replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vGlow;');
  };
  return {mat,uniforms};
}

// Local coordinates in centimetres. All panels are double-sided paper.
function pattern(kind) {
  const vertices = [], panels = [];
  const point = (i,x,y,z,pose) => {
    const index = vertices.length;
    vertices.push({i,x:x*.01,y:y*.01,z:z*.01,pose});
    return index;
  };
  const face = (a,b,c,shade=1,trim=0) => panels.push({a,b,c,shade,trim});
  const quad = (a,b,c,d,shade=1,trim=0) => {
    face(a,b,c,shade,trim);
    face(a,c,d,shade*.86,trim);
  };
  if (kind!=='dragon') {
    const sheet={vertices,panels,point,face,quad,wings:[]};
    cutLongPaper(sheet,kind);
    return sheet;
  }
  let last;
  for (let i=0;i<=COUNT;i++) {
    const t=i/COUNT, w=5.3-3.8*t*t, h=w*1.05;
    const ring = [[0,h],[.83*w,.47*h],[w,-.18*h],[0,-.93*h],[-w,-.18*h],[-.83*w,.47*h]]
      .map(([x,y])=>point(i,x,y,0));
    if (last) {
      for (let k=0;k<6;k++) {
        const m=(k+1)%6;
        quad(last[k],last[m],ring[m],ring[k],[1.12,.88,.77,.77,.88,1.12][k],(k===2 || k===3) ? .26 : 0);
      }
      if (i%2===0 && i<31) {
        const peak=point(i,0,h*(1.92-.28*t),-1);
        const ridge=point(i,.85,h+.8,1);
        face(last[0],peak,ridge,.92,.16);
        face(peak,ring[0],ridge,1.25,.48);
        face(last[0],ring[0],peak,.85,.13);
      }
    }
    last=ring;
  }

  for (const sign of [-1,1]) {
    const P=(x,y,z)=>point(0,x*sign,y,z);
    // Blunt muzzle, folded chin and a wide diamond cheek.
    const nose=P(0,2.9,19), lip=P(4.4,1.8,17), jaw=P(0,-3.9,16);
    const bridge=P(0,5.1,11), brow=P(6.4,5.8,7), crown=P(0,8.2,1);
    const cheek=P(7.6,.5,3), chin=P(5,-4.8,6), throat=P(0,-5.6,0);
    const ear=P(6.3,4,-4), neck=P(0,5,-3), mouth=P(4.8,-1,16.5);
    face(nose,lip,bridge,1.2,.16);
    face(bridge,lip,brow,1.05);
    face(lip,brow,cheek,1);
    face(lip,cheek,mouth,.76);
    face(bridge,crown,brow,1.14,.12);
    face(crown,ear,brow,.95);
    face(brow,ear,cheek,.8);
    face(ear,neck,crown,.7);
    quad(nose,lip,mouth,jaw,.95,.24);
    quad(mouth,cheek,chin,jaw,.82,.36);
    face(jaw,chin,throat,.64,.22);
    quad(ear,cheek,chin,throat,.87);
    // A printed iris with a pinprick of unpainted paper on the cheek.
    const dot=(u,v,r,shade,offset)=>{
      const mark=(a,b)=>P(4.4+2*a+3.2*b+offset,1.8+4*a-1.3*b,17-10*a-14*b);
      const centre=mark(u,v), ring=[];
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6;
        const b=r*Math.sin(a);
        ring.push(mark(u+.18*b+.021*r*Math.cos(a),v-.13*b+.066*r*Math.cos(a)));
      }
      ring.forEach((q,k)=>face(centre,q,ring[(k+1)%12],shade));
    };
    dot(.43,.31,1.04,-2,.07);
    dot(.43,.31,.85,-1,.12);
    dot(.48,.285,.2,-2,.17);

    // Pleated cheek frill and branching, swept antlers.
    const mane=P(12.6,6,-9), blade=P(10,1,-8), tip=P(11.3,-4,-6);
    face(brow,mane,cheek,1.12,.16);
    face(cheek,mane,blade,.74);
    face(cheek,blade,tip,1.18,.26);
    face(cheek,tip,chin,.87);
    const horn=[P(3,6,4),P(5.5,7,3),P(5.2,11,-2),P(7.2,10,-3),
      P(7.6,12,-9),P(9,11,-9),P(9.1,17,-15)];
    quad(horn[0],horn[1],horn[3],horn[2],1.12,.45);
    quad(horn[2],horn[3],horn[5],horn[4],.95,.41);
    face(horn[4],horn[5],horn[6],1.3,.65);
    const bevel=P(8.5,13.5,-8.4);
    face(horn[5],bevel,horn[6],.85,.35);
    face(horn[3],bevel,horn[5],.87,.28);
    face(horn[2],horn[3],P(5,16,-3.4),1.08,.42);
    // Curled whiskers taper to a single cut edge.
    let pair=[lip,mouth];
    for (const [x,y,z,w] of [[7,.8,20,.6],[11,1.8,21,.54],[15,1,19,.47],
      [17,-1,16,.37],[17,-3,13,.29],[15.8,-4,12,.16],[14.8,-3.5,13,.06]]) {
      const a=P(x,y+w,z), b=P(x,y-w,z);
      quad(pair[0],pair[1],b,a,1.25,.37);
      pair=[a,b];
    }
    // Long folded tail plumes in the final station's frame.
    const T=(x,y,z)=>point(COUNT,x*sign,y,z);
    const a=T(.9,0,2), b=T(4,3,-8), c=T(7,.2,-10), d=T(10,2,-19);
    face(a,b,c,.87,.08); face(b,c,d,1.12,.38);
    quad(a,T(0,3,-10),T(0,1,-24),T(3,-1,-13),1.18,.23);
    face(a,T(3,-1,-13),T(5,-5,-17),.94,.12);
  }
  return {vertices,panels};
}

export function createRibbonDragon(parent) {
  return createRibbon(parent,'dragon');
}

export function createRibbon(parent,kind) {
  const {vertices,panels,wings}=pattern(kind);
  const profile=longPaper[kind];
  const ray=kind==='kiteRay';
  const geo=new BufferGeometry();
  const position=new BufferAttribute(new Float32Array(panels.length*9),3).setUsage(DynamicDrawUsage);
  geo.setAttribute('position',position);
  const {mat,uniforms}=ribbonPaint(geo,kind,vertices,panels);
  const mesh=new Mesh(geo,mat);
  mesh.name='Paper ribbon '+kind;
  mesh.visible=false;
  mesh.frustumCulled=false;
  parent.add(mesh);

  const spine=points(), centres=points(), across=points(), vertical=points(), forward=points();
  const frames=Array.from({length:COUNT+1},()=>new Quaternion());
  const basis=new Matrix4(), rotation=new Quaternion();
  const world=vertices.map(()=>new Vector3());
  const delta=new Vector3(), direction=new Vector3(), inv=new Quaternion();
  const bounds={
    rotQ:new Quaternion(), zoneOrigins:Array.from({length:4},()=>new Vector3()),
    hitSpheres: Array.from({length:17},(_,j)=>({pos:new Vector3(),r:0,zone:zoneAt(j*2),station:j*2})),
  };
  if (ray) {
    // Nose and centre, independent left and right wings, then the train.
    bounds.hitSpheres=[
      ...[.34,.24,.14,.04].map(z=>({zone:0,pos:new Vector3(),z,r:.123})),
      ...wings.flatMap(({s,indices})=>indices.map((vertex,j)=>({
        zone:s<0?1:2, vertex,pos:new Vector3(),r:[.106,.11,.094,.082,.068][j],
      }))),
      ...Array.from({length:13},(_,j)=>({zone:3,pos:new Vector3(),station:Math.round(3+j*29/12),r:.075})),
    ];
    for(const sp of bounds.hitSpheres) sp.radius=sp.r;
  }
  // Capture the closest fold in the struck section before it swims away.
  function startWash(zone,hit) {
    let best=Infinity;
    for(const sp of bounds.hitSpheres){
      if(sp.zone!==zone) continue;
      const d=sp.pos.distanceToSquared(hit);
      if(d>=best) continue;
      best=d;
      const station = ray
        ? (zone===0 ? .25 : zone===3 ? sp.station/COUNT : Math.abs(vertices[sp.vertex].x)*1.875)
        : sp.station/8-zone;
      uniforms.uStart.value[zone]=station;
    }
  }
  let started=false;
  function update(f,scale,time,dt,safe) {
    mesh.visible=true;
    const step=(profile?.step ?? .047)*scale;
    const first=!started;
    if(first){
      direction.set(0,0,-1).applyQuaternion(f.quat);
      spine.forEach((p,i)=>p.copy(f.pos).addScaledVector(direction,i*step));
      started=true;
    }
    // Follow the head at constant arc length. Limit the bend at each joint
    // so a tight turn can't fold the whole tail back through the face.
    spine[0].copy(f.pos);
    direction.set(0,0,-1).applyQuaternion(f.quat);
    for(let i=1;i<=COUNT;i++){
      delta.subVectors(spine[i],spine[i-1]).normalize();
      const bend=delta.dot(direction);
      const pull=Math.min(.32,1-Math.exp(-dt*(9+12*(1-bend))));
      direction.lerp(delta,pull).normalize();
      spine[i].copy(spine[i-1]).addScaledVector(direction,step);
    }
    for(let i=0;i<=COUNT;i++){
      const t=i/COUNT, phase=time*(profile?.beat ?? 3.15)-t*8.6+f.phase;
      forward[i].subVectors(spine[Math.max(0,i-1)],spine[Math.min(COUNT,i+1)]).normalize();
      across[i].crossVectors(UP,forward[i]).normalize();
      delta.copy(spine[i]).addScaledVector(across[i],scale*Math.sin(phase)*(profile?.sway ?? .128)*Math.min(1,4*t));
      delta.y+=scale*Math.sin(phase+.95)*(profile?.lift ?? .118)*Math.min(1,5*t);
      // Increase damping down the tail to soften reversals at the room edge.
      const follow = first || !i || f.state==='return' ? 1 : 1-Math.exp(-dt/(.074*t));
      if (f.state==='fly' && !first && i) {
        // Avoid a tail flick when the head reverses in a narrow room.
        const distance=centres[i].distanceTo(delta);
        centres[i].lerp(delta,Math.min(follow,dt*3.5/Math.max(distance,.0001)));
      } else centres[i].lerp(delta,follow);
      if(i && safe && (f.state==='fly'||f.state==='hit')) safe(centres[i],.09,.3);
    }
    for(let i=0;i<=COUNT;i++){
      const z=forward[i], x=across[i], y=vertical[i];
      z.subVectors(centres[Math.max(0,i-1)],centres[Math.min(COUNT,i+1)]);
      if(z.lengthSq()<1e-7) z.set(0,0,1).applyQuaternion(f.quat);
      z.normalize();
      x.crossVectors(UP,z);
      if(x.lengthSq()<.001) x.set(1,0,0);
      x.normalize().applyAxisAngle(z,(profile?.twist ?? .23)*Math.sin(time*2.1-i*.18)+f.hitPulse*.38);
      y.crossVectors(z,x).normalize();
      // At a room boundary adjacent centres can briefly coincide. Limit
      // the turn of the local frame so the plumes never flip in one frame.
      rotation.setFromRotationMatrix(basis.makeBasis(x,y,z));
      const frame=frames[i];
      if(first) frame.copy(rotation);
      else frame.rotateTowards(rotation,dt*8);
      x.set(1,0,0).applyQuaternion(frame);
      y.set(0,1,0).applyQuaternion(frame);
      z.set(0,0,1).applyQuaternion(frame);
    }
    // Feed the usual swept collision and aim-assist code local spheres,
    // including the plumes. No invisible straight proxy through a bend.
    inv.copy(f.quat).invert();
    if (!ray) for(let j=0;j<bounds.hitSpheres.length;j++){
      const sp=bounds.hitSpheres[j], i=j*2;
      sp.pos.copy(centres[i]);
      if(i===0) sp.pos.addScaledVector(forward[i],.074*scale);
      if(i===COUNT) sp.pos.addScaledVector(forward[i],-.084*scale);
      sp.pos.sub(f.pos).applyQuaternion(inv).multiplyScalar(1/f.scale);
      sp.r=(profile ? (i===0 ? .116 : .09-.022*i/COUNT) : i===0 ? .155 : i===COUNT ? .14 : .103)*scale/f.scale;
      if(j%4===2) bounds.zoneOrigins[sp.zone].copy(sp.pos);
    }
    for(let k=0;k<vertices.length;k++){
      const {i,pose}=vertices[k];
      let {x,y,z}=vertices[k];
      if (pose?.wing) {
        const reach=Math.max(0,Math.abs(x)-.09);
        const angle=.32+(.54+.19*f.hitPulse)*Math.sin(time*2.9+f.phase-reach*2.7);
        x+=Math.sign(x)*reach*(Math.cos(angle)-1);
        y+=reach*Math.sin(angle);
      }
      world[k].copy(centres[i]).addScaledVector(across[i],x*scale)
        .addScaledVector(vertical[i],y*scale).addScaledVector(forward[i],z*scale);
    }
    if(ray){
      for(const sp of bounds.hitSpheres) {
        sp.r=sp.radius*scale/f.scale;
        if(sp.vertex!==undefined) sp.pos.copy(world[sp.vertex]);
        else if(sp.station!==undefined) {
          sp.pos.copy(centres[sp.station]);
          if(sp.station===COUNT) sp.pos.addScaledVector(forward[COUNT],-.071*scale);
        }
        else sp.pos.copy(centres[0]).addScaledVector(forward[0],sp.z*scale);
        sp.pos.sub(f.pos).applyQuaternion(inv).multiplyScalar(1/f.scale);
      }
      for(const [zone,index] of [1,5,10,20].entries()) bounds.zoneOrigins[zone].copy(bounds.hitSpheres[index].pos);
    }
    for(let i=0;i<4;i++){
      uniforms.uWash.value[i]=f.zoneReveal[i];
      uniforms.uTint.value[i].setHex(f.zoneTint[i]);
      uniforms.uPrism.value[i]=Number(!!f.zoneRainbow[i]);
    }
    uniforms.uFinish.value=f.state==='hit' ? (f.t-.27)*1.02 : -1;
    let n=0;
    for(const {a,b,c} of panels){
      for(let k=0;k<3;k++){
        const v=world[k===0?a:k===1?b:c];
        position.setXYZ(n++,v.x,v.y,v.z);
      }
    }
    position.needsUpdate=true;
  }
  return { bounds, update, startWash, centres, hide(){mesh.visible=false;},
    dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();} };
}
