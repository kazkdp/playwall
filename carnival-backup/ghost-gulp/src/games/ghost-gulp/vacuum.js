import { Grabbed, GrabSystem, Group, Matrix4, Mesh, MeshBasicMaterial,
  OneHandGrabbable, Quaternion, SphereGeometry, Vector4 } from '@iwsdk/core';
import { lacquer, TAU, turn, vec } from './craft.js';
import { colors, sovereigns } from './cast.js';
import { clamp, smooth } from './math.js';

const teal=0x07908a, jade=0x40e0bd, deep=0x06555d, gold=0xfbb451, patina=0xac5627;
const dark=0x19223a, rubber=0x362138, ivory=0xffecaf, red=0xe93448;
const half=Math.PI/2;

// Two broad softboxes and the warm horizon reflected in the spinning
// metal. Analytic studio lights are shared by the tool, bell and jar.
const polish=`
  if(details.z<.8 && details.y>.45) {
    vec3 r=reflect(-v,n);
    float band=smoothstep(-.17,-.08,r.y)-smoothstep(-.06,.04,r.y);
    float brass=step(paint.g*1.27,paint.r);
    float roll=.42+.36*smoothstep(.0,.54,r.y)+.21*smoothstep(.02,.64,-r.y);
    float strip=smoothstep(.56,.97,dot(r,vec3(-.81,.53,.25)));
    float box=smoothstep(.84,.91,dot(r,vec3(.63,.66,-.41)));
    float edge=smoothstep(.85,1.,dot(r,vec3(.21,-.64,.74)));
    vec3 reflection=vec3(.79,.96,1.)*(strip*.29+box*.44+rim*.28)
      +vec3(1.,.56,.31)*(.39*edge+.082*band);
    c=c*roll+reflection*mix(vec3(.63),paint+vec3(.21,.2,.14),brass)
      +paint*(brass*.29*band+.24*max(0.,n.y));
    c+=pow(high,96.)*vec3(.82,.74,.61);
  }`;

function hardware(cast,frame,metal) {
  const b=cast();
  b.gloss=.68;
  b.dye=(c,p,part)=>{
    if(part.light>.2) return;
    const seam=Math.min(Math.abs(p.z-.036),Math.abs(p.z+.093),Math.abs(p.z+.166));
    c.multiplyScalar(.57+.43*smooth(seam/.014));
    if(c.r>c.g*1.45) {
      const stain=smooth((Math.cos(283*p.x+34*p.z)*Math.sin(191*p.z+93*p.y)-.55)*2.4);
      c.r*=1-stain*.38; c.b+=stain*.05;
    }
  };
  b.tag=-1;
  // Fluted cast bell, rolled rim and dark inset throat. Barrel axis is −Z.
  const profile=[[.026,-.019],[.032,.006],[.034,.048],[.038,.067],[.057,.093],
    [.061,.094],[.065,.105],[.064,.113],[.059,.116],[.052,.112],[.043,.096],[.029,.067]];
  b.add(turn(profile,36,(p,a)=>{
    const flute=1+.035*Math.cos(a*12);
    p.x*=flute; p.z*=flute;
  }),teal,0,0,-.099,1,1,1,-half);
  for(const [z,r,t,c] of [[-.209,.06,.006,gold],[-.2,.062,.002,patina],[-.162,.038,.004,gold],
    [-.155,.036,.002,ivory],[-.124,.034,.005,patina],[-.098,.04,.004,gold],[-.085,.046,.003,patina]])
    b.ring(c,0,0,z,r,t);
  b.ring(ivory,0,0,-.204,.064,.0014);
  b.ring(patina,0,0,-.174,.044,.002);
  b.tube(dark,0,0,-.162,.031,.059,.044,32,-half);
  b.light=1;
  b.ring(jade,0,0,-.195,.044,.002);
  b.light=0;
  for(let i=0;i<12;i++) {
    const a=TAU*i/12,x=Math.cos(a),y=Math.sin(a);
    b.line(i%3?deep:gold,.034*x,.034*y,-.126,.035*x,.035*y,-.152,.0025);
    b.tube(dark,.055*x,.055*y,-.192,.0043,.006,.0043,6,half);
    b.tube(gold,.055*x,.055*y,-.188,.0031,.004,.0031,6,half);
    b.line(i%2?patina:gold,x*.039,y*.039,-.165,x*.058,y*.058,-.193,.0013,.0019,5);
    if(i%2===0) b.box(ivory,.035*x,.035*y,-.14,.0016,.005,.014,0,0,a);
  }
  b.tag=0;
  for(let i=0;i<4;i++) b.ring(i%2?deep:rubber,0,0,-.104-.005*i,.036,.003);
  for(const s of [-1,1]){
    b.line(patina,s*.038,.037,.022,s*.05,.056,.031,.007,.006);
    b.tube(gold,s*.05,.058,.031,.008,.008,.009,8);
    b.tube(dark,s*.05,.063,.031,.006,.004,.006,8);
  }
  // Rubber ribs, enamel flywheel casing, bolted inspection plates.
  b.gloss=.13;
  b.line(rubber,0,-.139,.023,0,-.025,-.006,.024,.03,12);
  for(let i=0;i<7;i++) b.tube(dark,0,-.136+i*.012,.021-i*.003,.025,.006,.027,12,-.25);
  b.gloss=.69;
  b.tube(gold,0,-.142,.022,.029,.012,.027,14,-.25);
  b.box(red,0,-.059,-.039,.024,.039,.018,.28);
  b.oval(teal,0,0,-.022,.062,.059,.093,24);
  b.tube(deep,0,0,-.017,.051,.158,.055,28,half);
  b.tube(teal,0,0,-.02,.054,.137,.058,28,half);
  b.ring(gold,0,0,.033,.057,.0016);
  b.ring(patina,0,0,.029,.057,.001);
  b.ring(gold,0,0,-.078,.055,.002);
  b.tube(patina,0,0,.049,.063,.021,.06,28,half);
  b.tube(dark,0,0,.062,.054,.012,.054,32,half);
  b.ring(gold,0,0,.065,.057,.006);
  b.ring(ivory,0,0,.067,.051,.0016);
  b.ring(deep,0,0,.07,.046,.002);
  // A second set of progress lights surrounds the impeller. The
  // mansion dial can be eclipsed by the king during the finale.
  b.light=1; b.gloss=.08;
  for(let i=0;i<40;i++) {
    const a=i*TAU/40;
    b.tag=i+1;
    b.box(i%5?jade:ivory,Math.sin(a)*.049,Math.cos(a)*.049,.074,.0044,i%5?.005:.009,.002,0,0,-a);
  }
  b.tag=0; b.light=0; b.gloss=.69;
  for(let i=0;i<10;i++) {
    const a=TAU*i/10,x=Math.sin(a),y=Math.cos(a);
    b.tube(patina,x*.057,y*.057,.071,.004,.005,.004,6,half);
    b.box(dark,x*.057,y*.057,.074,.005,.001,.0012,0,0,a);
  }
  for(const s of [-1,1]) {
    b.tube(patina,s*.057,0,-.011,.033,.013,.033,22,0,0,half);
    b.tube(gold,s*.064,0,-.011,.029,.008,.03,22,0,0,half);
    b.tube(deep,s*.069,0,-.011,.025,.005,.025,18,0,0,half);
    // A tiny enamel mascot in a milled recess on either side plate.
    b.ring(ivory,s*.071,0,-.011,.023,.0013,0,half,0);
    b.tube(dark,s*.071,0,-.011,.021,.003,.021,20,0,0,half);
    b.light=.61;
    b.oval(jade,s*.074,.002,-.011,.003,.013,.012,12);
    for(let j=-1;j<2;j++) b.oval(jade,s*.074,-.008,-.011+.007*j,.002,.005,.004,6);
    b.light=0;
    for(const side of [-1,1]) {
      b.oval(dark,s*.077,.003,-.011+.0047*side,.001,.003,.0018,8);
      b.oval(ivory,s*.078,.004,-.011+.0047*side,.0006,.0009,.0006,6);
    }
    for(let j=0;j<3;j++){
      const y=(j-1)*.007;
      b.line(gold,s*.06,y,.014,s*.057,y*1.79,.037-.003*j,.0029,.0009);
    }
    b.line(gold,s*.046,-.016,.039,s*.059,-.036,.018,.006);
    b.line(patina,s*.059,-.036,.018,s*.055,-.035,-.073,.006);
    b.line(gold,s*.055,-.035,-.073,s*.031,-.014,-.119,.006);
    for(let j=0;j<5;j++) {
      b.box(j?dark:gold,s*.051,.016,-.04-j*.009,.008,.021,.004,-.33,0,s*.26);
      if(j) b.box(jade,s*.055,.016,-.04-j*.009,.002,.014,.0015,-.33,0,s*.26);
    }
    for(let j=0;j<3;j++){
      const z=-.006-.025*j;
      b.tube(gold,s*(.058+.04*z),-.035,z,.0078,.004,.0078,8,half);
    }
  }
  b.tube(patina,0,.052,-.014,.05,.022,.054,28);
  b.tube(gold,0,.064,-.014,.053,.007,.051,28);
  b.tube(deep,0,.068,-.014,.045,.004,.045,28);
  for(let i=0;i<18;i++) {
    const a=TAU*i/18;
    b.box(i%3?gold:dark,.052*Math.sin(a),.055,-.014+.052*Math.cos(a),.004,.011,.003,0,a);
  }
  b.light=1;
  b.ring(jade,0,.069,-.014,.042,.002,half);
  b.mount(frame,metal);

  const rotor=cast();
  rotor.gloss=.84;
  rotor.light=.35;
  for(let i=0;i<9;i++) {
    const a=i*TAU/9;
    const x=Math.sin(a),y=Math.cos(a);
    rotor.oval(i%3?jade:gold,x*.029,y*.029,0,.008,.017,.004,10,.2,0,-a+.36);
    rotor.oval(ivory,x*.033-y*.004,y*.033+x*.004,.003,.0011,.009,.001,6,.21,0,-a+.36);
  }
  rotor.ring(patina,0,0,.001,.016,.003);
  rotor.tube(gold,0,0,.004,.014,.012,.014,8,half);
  rotor.oval(0x77ffeb,0,0,.011,.008,.008,.005,12);
  const fan=rotor.mount(frame,metal);
  fan.position.z=.071;
  return fan;
}


// Open shells, narrow opaque glints and brass collars keep the contents
// readable without refraction or a second scene render.
function bottle(parent,cast,metal,y,z,r,h,c) {
  const glass=cast(), glints=cast();
  const shell=turn([[.87,0],[.98,.06],[1,.25],[1,.76],[.96,.91],[.83,1]],28);
  glass.add(shell,0x75f6fd,0,y,z,r,h,r);
  const shellMat=lacquer(metal.uniforms,{cross:true,surface:`
    vec3 ref=reflect(-v,n);
    float pane=smoothstep(.8,.94,dot(ref,vec3(-.82,.41,.39)));
    float stripe=smoothstep(.92,.968,dot(ref,vec3(.77,.26,-.58)));
    float shine=pane*.28+stripe*.41;
    c=vec3(.086,.51,.72)+shine+rim*vec3(.45,.64,.57);
  `,alpha:'.059+.29*rim+shine'});
  shellMat.transparent=true;
  shellMat.depthWrite=false;
  shellMat.forceSinglePass=true;
  glass.mount(parent,shellMat);
  glints.gloss=.61;
  for(const a of [-.85,.98,2.4]) {
    const x=r*Math.sin(a),Z=z+r*Math.cos(a);
    glints.oval(0xbcffff,x,y+h*.59,Z,.026*r,h*.266,.027*r,8,0,a,0);
    glints.oval(ivory,x,y+h*.222,Z,.031*r,h*.044,.029*r,8);
  }
  for(const u of [.04,.96]) {
    glints.ring(c,0,y+h*u,z,r*.94,.052*r,half);
    glints.ring(ivory,0,y+h*(u<.5?.087:.913),z,r*.972,.013*r,half);
  }
  // Graduation marks and spring clips are attached to the glass.
  for(const side of [-1,1]) {
    for(let j=0;j<7;j++){
      const a=side*.62;
      glints.box(ivory,Math.sin(a)*r*1.003,y+h*(.21+j*.091),z+Math.cos(a)*r*1.003,
        r*(j%3?.076:.163),.001,.0014,0,a);
    }
    glints.line(patina,r*side,y+.058*h,z,r*side,y+.94*h,z,.0016);
    for(const u of [.1,.9]) glints.oval(gold,r*side,y+h*u,z,.003,.006,.004,8);
  }
  glints.mount(parent,metal);
}

function collector(frame,cast,metal,troupe) {
  bottle(frame,cast,metal,.069,-.014,.048,.083,gold);
  const cap=cast();
  cap.gloss=.76;
  cap.tube(gold,0,0,.041,.05,.009,.049,28);
  cap.oval(teal,0,.004,.041,.047,.014,.047,20);
  cap.ring(patina,0,.012,.041,.033,.002,half);
  cap.oval(gold,0,.018,.041,.014,.01,.014,12);
  cap.ring(ivory,0,.003,.041,.048,.001,half);
  for(let i=0;i<12;i++) {
    const a=TAU*i/12,x=Math.sin(a),z=Math.cos(a);
    cap.line(gold,.015*x,.017,.041+.015*z,.031*x,.012,.041+.031*z,.002,.0007);
  }
  cap.box(patina,0,-.003,.09,.019,.024,.01);
  cap.box(gold,0,-.004,.095,.012,.015,.005);
  const lid=cap.mount(frame,metal);
  lid.position.set(0,.153,-.055);
  const balls=Array.from({length:6},()=>({...troupe.puppet(frame,true),v:vec(),kind:0,age:0}));
  const delta=vec(),lastPos=vec(),drift=vec(),speed=vec(),inv=new Quaternion();
  let moving=false;
  let count=0;
  function insert(kind) {
    const a=balls[count++%balls.length];
    a.kind=kind;
    a.age=0;
    a.mesh.position.set(0,.087,-.014);
    a.v.set(.1*Math.cos(count*4),.46,.112*Math.sin(count*4));
    for(const b of balls) if(a!==b && b.mesh.visible) b.v.y+=.16;
  }
  function move(s,dt,t) {
    const open=s.phase==='award'?smooth(s.time/.36):0;
    lid.rotation.x=-open*2.14;
    const n=Math.min(count,balls.length);
    if(frame.visible && moving && dt>0){
      drift.subVectors(frame.position,lastPos).divideScalar(dt).clampLength(0,1.25);
      delta.subVectors(speed,drift).multiplyScalar(.18).applyQuaternion(inv.copy(frame.quaternion).invert());
      speed.copy(drift);drift.copy(delta);
    } else {drift.set(0,0,0);speed.set(0,0,0);}
    moving=frame.visible;lastPos.copy(frame.position);
    for(let i=0;i<balls.length;i++) {
      const a=balls[i], m=a.mesh;
      if(i>=n || open>=1) {m.visible=false;continue;}
      a.age+=dt;
      a.animate(a.kind,t,i,0,0,null,a.age);
      const p=m.position,v=a.v;
      v.add(drift);
      const press=smooth((Math.hypot(p.x,p.z+.014)-.022)*104);
      const bounce=.18*Math.sin(a.age*34)*Math.exp(-a.age*4);
      const size=.012*(1-open);
      m.scale.set(size*(1+.19*press-bounce),size*(1+bounce),size*(1-.31*press));
      m.rotation.y=Math.atan2(p.x,.016+p.z+.014)*press+.26*Math.sin(t*2+i);
      m.rotation.z=clamp(-v.x*1.46,-.74,.74);
      v.z+=dt*.17;
      v.y+=dt*(.38*Math.sin(t*4+i*2.1)-.11);
      v.x+=dt*.33*Math.cos(i+t*3); v.z+=dt*.3*Math.sin(i+t*3);
      v.multiplyScalar(Math.exp(-dt*1.46));
      p.addScaledVector(v,dt);
      for(let j=0;j<i;j++) {
        const b=balls[j];
        delta.subVectors(p,b.mesh.position);
        const d=delta.length();
        if(d>=.025 || d<.00001) continue;
        delta.multiplyScalar(1/d);
        p.addScaledVector(delta,.025-d);
        const speed=b.v.dot(delta)-v.dot(delta);
        if(speed>0) {v.addScaledVector(delta,speed*.88); b.v.addScaledVector(delta,-speed*.88);}
      }
      const r=Math.hypot(p.x,p.z+.014);
      if(r>.032) {
        delta.set(p.x,0,p.z+.014).divideScalar(r);
        p.addScaledVector(delta,.032-r);
        v.addScaledVector(delta,-1.87*Math.max(0,v.dot(delta)));
      }
      if(p.y<.086 || p.y>.135) {
        v.y=p.y<.086?Math.max(.095,.76*Math.abs(v.y)):-.84*Math.abs(v.y);
        p.y=clamp(p.y,.086,.135);
      }
    }
  }
  return {insert,move,reset(){count=0;moving=false;}};
}

const finite=p=>p && Number.isFinite(p.x+p.y+p.z);
const squeezed=h=>h.active || h.start || (h.hand && (h.shape?.curl>.68 || h.shape?.pinch>.81));
export function owner(hands,last) {
  let best=null,score=-Infinity;
  for(const h of hands) {
    if(!finite(h.shape?.palm??h) || !finite(h.dir) || Math.hypot(h.dir.x,h.dir.y,h.dir.z)<.5) continue;
    const rank=(squeezed(h)?5:0)+(h.start?3:0)+(last===h.id?.74:0)-h.dir.z+.21*h.y;
    if(rank>score) {best=h;score=rank;}
  }
  return best;
}

export function vacuum(parent,cast,base,troupe,glassZ) {
  const dial=new Vector4(40,0,0,0);
  const frame=new Group(), metal=lacquer({...base,pose:{value:dial}},{cross:true,surface:polish,motion:`
    if(part<0.) {
      float lip=smoothstep(.12,.2,-p.z);
      float plug=max(0.,pose.w),kick=max(0.,-pose.w);
      p.xy*=1.+lip*(.16*plug+.046*kick);
      p.z+=lip*(.014*plug+.008*kick);
    }
    if(part>0.) {
      if(part>pose.x) paint*=.035;
      else if(pose.x<=10.) paint=vec3(1.,.17,.045);
      paint+=vec3(.35,.5,.22)*pose.y;
    } else if(finish.z>.85) {
      paint+=vec3(.36,.5,.76)*(pose.z+pose.y);
    } else if(finish.y>.5) {
      // Slightly tarnished recesses with polished ridges.
      float grain=sin(p.y*530.+sin(p.z*183.)+p.x*82.);
      paint*=.95+.055*grain;
      if(color.r>color.g*1.4) paint=mix(paint,vec3(.07,.26,.19),.14*smoothstep(.72,.97,grain));
    }`});
  parent.add(frame);
  frame.visible=false;
  const fan=hardware(cast,frame,metal);
  const tank=collector(frame,cast,metal,troupe);
  const pos=vec(),dir=vec(),up=vec(0,1,0),mat=new Matrix4(),rotation=new Quaternion();
  const aim={x:0,y:0,z:0,dx:0,dy:0,dz:0,on:false};
  let side=null,spin=0,nextPulse=0;
  function track(h,dt,t,s) {
    dial.x=Math.ceil(40*s.progress);
    dial.y=clamp(1-(s.elapsed-s.last)*4)+s.pressure*.72;
    frame.visible=!!h;
    if(!h) {side=null;spin=0;aim.on=false;return null;}
    pos.copy(h.shape?.palm??h);
    pos.z-=glassZ;
    dir.copy(h.dir).normalize();
    mat.lookAt(vecZero,dir,up);
    rotation.setFromRotationMatrix(mat);
    const snap=h.id!==side || frame.position.distanceToSquared(pos)>.18;
    side=h.id;
    frame.quaternion.slerp(rotation,snap?1:1-Math.exp(-dt*41));
    pos.y+=.073;
    frame.position.lerp(pos,snap?1:1-Math.exp(-dt*48));
    const on=!!squeezed(h) && (s.phase==='attract' || s.phase==='play' || s.phase==='boss');
    spin+=((on?1+.37*s.pressure:0)-spin)*(1-Math.exp(-dt*(on?8:4)));
    if(s.phase==='award') {
      // Leave the hand free to lift the souvenir after it clears the cap.
      const k=1-smooth((s.time-.64)/.44);
      frame.visible=k>.001;
      frame.scale.setScalar(Math.max(k,.001));
    } else frame.scale.setScalar(1);
    // Keep the ray and rendered rim registered through bellows motion.
    const recoil=s.kick*Math.sin((1-s.kick)*Math.PI);
    dial.w=s.jam>.02?s.jam:-recoil;
    frame.position.x+=spin*.0009*Math.sin(t*131);
    dial.z=spin;
    fan.rotation.z+=dt*(1+spin*(33-s.jam*25));
    dir.set(0,0,-1).applyQuaternion(frame.quaternion);
    frame.position.addScaledVector(dir,-.011*recoil);
    pos.copy(frame.position).addScaledVector(dir,.216-.014*s.jam-.008*recoil);
    aim.x=pos.x;aim.y=pos.y;aim.z=pos.z;
    aim.dx=dir.x;aim.dy=dir.y;aim.dz=dir.z;aim.on=on;
    if(on && t>nextPulse) {h.buzz?.(.045+.105*s.load,55);nextPulse=t+.102;}
    return aim;
  }
  const vecZero=vec();
  return {frame,track,tank,get spin(){return spin;}};
}

// Little music-box scenes occupy only the bottom centimetres of the
// jar, leaving the collectible visible through a full turn.
function souvenir(cast,jar,metal,k) {
  const b=cast();
  b.gloss=.51;
  const dye=colors[k];
  b.ring(dye,0,.093,0,.063,.003,half);
  b.tube(deep,0,-.062,0,.065,.009,.063,24);
  b.ring(dye,0,-.058,0,.061,.0026,half);
  for(let j=0;j<10;j++){
    const a=j*TAU/10,x=.048*Math.sin(a),z=.048*Math.cos(a);
    switch(k) {
      case 5: // Rose garden
        b.line(deep,x,-.061,z,x,-.047,z,.002);
        b.oval(red,x,-.045,z,.008,.006,.008,8);
        b.oval(gold,x,-.041,z,.003,.003,.003,6);
        break;
      case 13: // Organ pipes
        b.tube(j%2?gold:patina,x,-.055,z,.005,.014+.009*Math.sin(a),.005,8);
        b.tube(dark,x,-.047+.0045*Math.sin(a),z,.003,.002,.003,6);
        break;
      case 14: // Velvet cushion and pearls
        b.oval(0xa81d56,x,-.055,z,.016,.007,.017,8);
        b.oval(ivory,x,-.047,z,.004,.004,.004,8);
        break;
      case 15: // Toadstools
        b.tube(ivory,x,-.055,z,.003,.012,.003,6);
        b.oval(j%2?red:gold,x,-.049,z,.01,.006,.01,8);
        b.oval(ivory,x,-.044,z,.002,.002,.002,6);
        break;
      case 16: // Floating islands
        b.nugget(j%2?jade:deep,x,-.053,z,.018,.009,.018);
        if(j%2) b.shard(0x70adff,x,-.04,z,.004,.012,.004);
        break;
      case 17:
        b.ring(gold,x,-.05,z,.009,.0016,half);
        b.box(patina,x,-.052,z,.013,.007,.008,0,a,0);
        break;
      case 18: // The King's crystal cavern
        b.nugget(j%2?jade:dye,x,-.052,z,.01,.015+.006*Math.cos(a),.008,0,a,.26);
        break;
    }
    b.nugget(j%2?dye:gold,x,.099,z,.004,.007,.004);
  }
  const scene=b.mount(jar,metal);
  scene.visible=false;
  return scene;
}

export function prizes(parent,cast,base,troupe,world,glassZ) {
  const jar=new Group(),bell=new Group(),metal=lacquer(base,{cross:true,surface:polish});
  parent.add(jar,bell);
  jar.visible=bell.visible=false;
  const b=cast();
  b.gloss=.68;
  bottle(jar,cast,metal,-.068,0,.074,.146,gold);
  b.tube(teal,0,-.071,0,.073,.016,.071,32);
  b.tube(gold,0,-.082,0,.076,.007,.076,32);
  b.tube(gold,0,.083,0,.069,.015,.068,32);
  b.tube(red,0,.094,0,.063,.009,.061,32);
  for(let i=0;i<20;i++) b.oval(ivory,Math.sin(i*TAU/20)*.068,.083,Math.cos(i*TAU/20)*.068,.002,.005,.002,6);
  b.ring(gold,0,.115,0,.022,.005);
  b.ring(patina,0,.115,0,.017,.0018);
  b.ring(ivory,0,-.076,0,.074,.0016,half);
  b.tube(patina,0,.1,0,.025,.006,.021,24);
  for(let j=0;j<14;j++) {
    const a=j*TAU/14;
    b.nugget(j%2?jade:gold,.054*Math.sin(a),.099,.054*Math.cos(a),.005,.005,.009,0,a);
    b.box(deep,.073*Math.sin(a),-.07,.073*Math.cos(a),.006,.008,.002,0,a);
  }
  b.mount(jar,metal);
  const scenes=sovereigns.map(k=>souvenir(cast,jar,metal,k));
  const prize=troupe.puppet(jar);
  let tilted=false,lastChime=0;
  const stars=[];
  for(let i=-1;i<=1;i++){
    const badge=cast();
    badge.gloss=.74;
    badge.nugget(gold,0,0,0,.012,.016,.006);
    badge.nugget(jade,0,0,.004,.007,.009,.005);
    const jewel=badge.mount(jar,metal);
    jewel.position.set(i*.027,-.07,.075-Math.abs(i)*.005);
    stars.push(jewel);
  }
  const stand=cast();
  stand.gloss=.78;
  stand.tube(dark,0,-.049,0,.091,.014,.087,32);
  stand.tube(red,0,-.032,0,.088,.021,.076,32);
  stand.ring(ivory,0,-.025,0,.078,.003,half);
  stand.oval(gold,0,-.018,0,.076,.067,.076,26);
  stand.ring(patina,0,-.014,0,.076,.004,half);
  stand.ring(ivory,0,-.006,0,.075,.0016,half);
  stand.ring(patina,0,.041,0,.036,.002,half);
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    stand.nugget(i%2?teal:red,.074*Math.sin(a),.001,.074*Math.cos(a),.005,.008,.003,0,a);
  }
  stand.tube(deep,0,.049,0,.019,.024,.018,14);
  stand.mount(bell,metal);
  const button=cast();
  button.gloss=.68;
  button.tube(gold,0,0,0,.011,.028,.011);
  button.oval(red,0,.021,0,.043,.017,.043,20);
  button.ring(ivory,0,.023,0,.039,.002,half);
  const key=button.mount(bell,metal);
  const from=vec(),to=vec(),axis=vec(),offset=vec();
  // A separate SDK handle owns six-axis manipulation. Keep it outside the
  // animated glass hierarchy and convert its pose back to game space.
  const proxy=new Mesh(new SphereGeometry(.078,10,7),new MeshBasicMaterial({visible:false}));
  const grab=world?.getSystem?.(GrabSystem);
  const entity=world?.createTransformEntity(proxy);
  const q=new Quaternion(), up=vec(0,1,0), zero=vec(), look=new Matrix4();
  const heldPos=vec(),heldRotation=new Quaternion();
  let armed=false, enabled=false, latch=null, inspect=0, lastHeld=false;
  function enable(value) {
    if(!entity || enabled===value) return;
    enabled=value;
    if(value) entity.addComponent(OneHandGrabbable,{rotate:true,translate:true});
    else {
      if(entity.hasComponent(Grabbed)) grab?.forceRelease(entity);
      entity.removeComponent(OneHandGrabbable);
    }
  }
  function reset() {
    enable(false);
    latch=null;inspect=0;armed=false;lastHeld=false;
    jar.visible=bell.visible=false;
  }
  function align() {
    proxy.position.copy(jar.position).applyMatrix4(parent.matrixWorld);
    parent.getWorldQuaternion(proxy.quaternion).multiply(jar.quaternion);
    proxy.updateMatrixWorld(true);
  }
  function handle(s,hands,dt) {
    s.held=false;
    if(s.time<1.11) return;
    if(!enabled) {align();enable(true);}
    const grabbed=entity?.hasComponent(Grabbed);
    const id=grabbed?grab?.getHolderHand(entity):latch;
    let h=null;
    for(const hand of hands) {
      const p=hand.shape?.palm??hand;
      if(!finite(p)||!finite(hand.dir)) continue;
      if(id) {if(hand.id===id) h=hand;continue;}
      // Trigger select also works on controllers without a squeeze button.
      if(squeezed(hand) && Math.hypot(p.x-jar.position.x,p.y-jar.position.y,p.z-glassZ-jar.position.z)<.137) {
        h=hand;latch=hand.id;break;
      }
    }
    if(grabbed && h) {
      parent.worldToLocal(heldPos.copy(proxy.position));
      parent.getWorldQuaternion(q).invert();
      heldRotation.copy(q).multiply(proxy.quaternion);
      s.held=true;
    } else if(h && squeezed(h)) {
      heldPos.copy(h.shape?.palm??h);heldPos.z-=glassZ;
      look.lookAt(zero,axis.copy(h.dir),up);
      heldRotation.setFromRotationMatrix(look);
      s.held=true;
    } else {
      if(grabbed) grab?.forceRelease(entity);
      latch=null;
      if(lastHeld) s.time=1.25;
    }
    if(s.held) armed=false;
    if(s.held && !lastHeld) h.buzz?.(.16,45);
    lastHeld=s.held;
    inspect=clamp(inspect+dt*(s.held?9:-4));
  }
  function present(frame,eye,kind,best) {
    reset();
    from.set(0,.114,-.014).applyQuaternion(frame.quaternion).add(frame.position);
    to.set(eye.x-.091,eye.y-.124,Math.max(.082,eye.z-.43));
    bell.position.set(eye.x+.154,eye.y-.206,Math.max(.09,eye.z-.46));
    tilted=false;lastChime=0;
    for(let i=0;i<scenes.length;i++) scenes[i].visible=sovereigns[i]===kind;
    prize.animate(kind,0,0);
    stars[0].visible=best>=3;
    stars[2].visible=best>=6;
  }
  function display(s,t,kind,eye,events) {
    const a=s.phase==='award'?s.time:0;
    jar.visible=a>.2;
    bell.visible=a>.86;
    if(!jar.visible) return;
    const u=smooth((a-.2)/.79);
    jar.scale.setScalar(.12+.88*u);
    jar.position.lerpVectors(from,to,u);
    jar.position.y+=.132*Math.sin(u*Math.PI)+.012*Math.sin(t*3);
    jar.rotation.set(0,(1-u)*TAU+.22*Math.sin(t*1.91),0);
    if(inspect>0) {
      jar.position.lerp(heldPos,smooth(inspect));
      jar.quaternion.slerp(heldRotation,smooth(inspect));
    }
    if(enabled && !s.held) align();
    const upright=axis.copy(up).applyQuaternion(jar.quaternion).y;
    if(!s.held || upright>.96) tilted=false;
    if(s.held && !tilted && upright<.82 && t-lastChime>1.04) {
      tilted=true;lastChime=t;events?.('tilt',jar.position);
    }
    for(const scene of scenes) if(scene.visible) scene.rotation.y=t*.38;
    prize.animate(kind,t,1);
    prize.mesh.scale.setScalar(.037);
    prize.mesh.position.y=.006+.005*Math.sin(t*4);
    prize.mesh.rotation.z=.17*Math.sin(5*t)*(1-upright);
    offset.copy(eye).sub(jar.position).applyQuaternion(q.copy(jar.quaternion).invert());
    prize.mesh.rotation.y=Math.atan2(offset.x,offset.z)+.16*Math.sin(t*2.47);
    prize.mesh.position.x=Math.sin(prize.mesh.rotation.y)*.012;
    prize.mesh.position.z=Math.cos(prize.mesh.rotation.y)*.012;
    bell.scale.setScalar(smooth((a-.86)/.22));
    key.position.y=.068+.006*Math.sin(t*7);
  }
  function ring(hands,touches) {
    if(!bell.visible) return false;
    let over=false;
    for(const h of hands) {
      const p=h.shape?.palm??h;
      if(!finite(p) || !finite(h.dir)) continue;
      offset.copy(bell.position).sub(p); offset.z+=glassZ;
      if(offset.lengthSq()<.014) over=true;
      axis.copy(h.dir).normalize();
      const dist=offset.dot(axis);
      if(armed && squeezed(h) && dist>0 && offset.addScaledVector(axis,-dist).length()<.139) return true;
    }
    for(const p of touches) if(Math.hypot(p.x-bell.position.x,p.y-bell.position.y,p.d-glassZ-bell.position.z)<.113) over=true;
    if(armed && over) return true;
    if(!over && !hands.some(squeezed)) armed=true;
    return false;
  }
  return {present,display,handle,ring,reset,jar,bell,dispose(){
    reset();
    entity?.dispose();
    proxy.geometry.dispose();proxy.material.dispose();
  }};
}
