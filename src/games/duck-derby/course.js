import { DoubleSide, InstancedMesh, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector4 } from '@iwsdk/core';
import { clipping, enamel } from './model.js';
import { bank, center, width, propX, scroll, smooth, surface, LIP, targetPoint, podiumY, playerZ } from './race.js';

const red=0xf23f3b, gold=0xffbc34, white=0xfff4d5, brown=0xad4b24, blue=0x078baa, navy=0x103351;
const pi=Math.PI;

function hull(batch,parent,mat) {
  // Marine enamel surround with a brass rail and a shell medallion.
  const b=batch();
  b.shine=.47;
  b.box(navy,0,-.065,LIP,.817,.133,.034);
  b.box(0x07829a,0,-.065,LIP+.016,.804,.091,.011);
  b.box(gold,0,-.113,LIP+.022,.805,.005,.005);
  b.box(white,0,-.026,LIP+.022,.805,.006,.005);
  b.rod(gold,-.396,-.003,LIP,.396,-.003,LIP,.011,12);
  b.box(navy,0,-.131,LIP-.168,.817,.016,.369);
  for(let i=-7;i<=7;i++) {
    const x=i*.05;
    b.box(i%2?blue:0x32c5c0,x,-.068,LIP+.023,.043,.043,.003,0,0,pi/4);
    b.ball(white,x,-.068,LIP+.026,.006,.006,.003,7);
  }
  for(const side of [-1,1]){
    b.cyl(0xce6231,side*.384,-.047,LIP,.031,.183);
    b.cyl(gold,side*.384,.024,LIP,.033,.037);
    b.ball(gold,side*.384,.053,LIP,.023);
    for(let i=0;i<3;i++) b.cyl(white,side*.384,-.023-i*.048,LIP,.032,.021);
  }
  b.cyl(navy,0,-.064,LIP+.032,.058,.014,.058,20,pi/2);
  b.ring(gold,0,-.064,LIP+.042,.055,.006,24);
  for(let i=-3;i<=3;i++) {
    const a=i*.32;
    b.ball(gold,.021*Math.sin(a),-.087+.023*Math.cos(a),LIP+.044,.009,.024,.006,8,0,0,-a);
  }
  return b.mesh(parent,mat);
}

function marker(b,kind) {
  b.shine=.38;
  if(kind==='buoy') {
    b.cyl(red,0,.013,0,.045,.068,.023,14);
    b.cyl(white,0,.019,0,.033,.016,.028,14);
    b.ring(gold,0,.054,0,.012,.004,12,0,0,0);
    b.ring(red,0,.009,0,.042,.005,14,pi/2);
  } else if(kind==='mill') {
    for(const side of [-1,1]){
      b.ring(brown,side*.064,0,0,.096,.011,18,0,pi/2);
      b.ring(gold,side*.069,0,0,.092,.004,18,0,pi/2);
    }
    for(let j=0;j<10;j++){
      const a=j*pi*.2;
      b.rod(brown,0,0,0,0,.095*Math.cos(a),.095*Math.sin(a),.007);
      b.box(j%2?0xe98a37:tileRed,0,.101*Math.cos(a),.101*Math.sin(a),.163,.028,.023,a);
    }
    b.cyl(gold,0,0,0,.024,.184,.024,14,0,0,pi/2);
  }
}
const tileRed=0xbd4024;

function finish(b) {
  for(const side of [-1,1]){
    for(let j=0;j<7;j++) b.cyl(j%2?white:red,.377*side,j*.05,0,.022,.05);
    b.ball(gold,.377*side,.344,0,.036);
    // Short, outboard flags leave the sight line and jet clear.
    for(let row=0;row<3;row++) for(let col=0;col<4;col++)
      b.box((row+col)%2?navy:white,side*(.341-.036*col),.295-row*.034-.009*Math.sin(col),.009*Math.cos(col),.037,.036,.014,0,side*.13);
  }
}

// Deform the island to the same bend as the canal. The pose describes
// the centre and the linear and quadratic terms through both ends.
function island(batch,parent,base) {
  const b=batch(), pose=new Vector4();
  b.ball(0xe6b26d,0,-.01,0,.061,.05,.47,20);
  b.ball(0x76bf50,0,.025,0,.054,.037,.396,16);
  for(let j=-2;j<=2;j++){
    b.rock(0x0c886a,0,.07,j*.083,.043,.043,.068);
    b.rock(j%2?white:red,.013,.103,j*.083,.028,.027,.028);
    const z=j*.15;
    for(const side of [-1,1])
      b.box(0xffed52,.169+side*.021,.01,z,.061,.008,.018,0,-side*.61);
  }
  // Flower-covered limestone arch above the fast side.
  for(let k=-5;k<=5;k++) {
    const a=k*.29;
    b.box(k%2?0xf8be7d:white,.169+.119*Math.sin(a),.163+.117*Math.cos(a),.05,.041,.036,.058,0,0,-a);
    if(k%2) b.rock(0xec3269,.169+.125*Math.sin(a),.18+.126*Math.cos(a),.08,.019,.021,.017);
  }
  for(const side of [-1,1]) b.box(white,.169+side*.119,.083,.05,.024,.176,.056);
  const mesh=b.mesh(parent,enamel({...base,pose:{value:pose}},`
    p.x=p.x*pose.z+p.z*(pose.x+p.z*pose.y);
    if(pose.z<0.) n.x=-n.x;
  `,false,'if(local.z>.32) discard;'));
  return {mesh,pose};
}


// A pair of hinged barriers and a propeller controller at one hinge.
// Each side retracts the exact fraction p.open used by the simulation.
function butterfly(b) {
  b.cyl(blue,0,.092,0,.018,.176,.018,9);
  b.part=1;
  b.box(navy,-.445,0,0,.89,.055,.026);
  for(let j=0;j<7;j++) b.box(j%2?white:red,-.068-.122*j,0,.016,.119,.044,.01);
  b.part=0;
  b.rod(blue,0,.178,0,-.031,.178,0,.012);
  b.part=2;
  b.cyl(gold,0,0,0,.051,.025,.051,16,pi/2);
  for(let k=0;k<4;k++){
    const a=k*pi/2;
    b.ball(k%2?0xff6451:0x16ccd7,.033*Math.sin(a),.033*Math.cos(a),.021,.019,.032,.012,7,0,0,-a-.33);
  }
  b.ball(white,0,0,.036,.015,.015,.011,7);
}

function sideToy(b,kind) {
  b.cyl(0x15777f,0,-.066,0,.013,.145,.013,7);
  if(kind==='flower') {
    for(let k=0;k<7;k++){
      const a=2*pi*k/7;
      b.ball(k%2?0xee3765:0xff659c,.039*Math.sin(a),.039*Math.cos(a),0,.019,.034,.016,7,0,0,-a);
    }
    b.ball(gold,0,0,.015,.031,.031,.02,10);
    b.ball(0x65b349,-.026,-.074,0,.032,.011,.017,8,0,0,-.49);
  } else if(kind==='bell') {
    b.cyl(gold,0,0,0,.043,.056,.024);
    b.cyl(brown,0,-.029,0,.047,.009);
    b.ball(gold,0,-.041,0,.016,.016,.016,7);
    b.ring(gold,0,.039,0,.015,.004,10);
    b.box(red,0,.048,0,.066,.024,.018);
  } else {
    b.cyl(blue,0,-.033,0,.024,.038,.064,12);
    b.cyl(0x68ffff,0,-.015,0,.059,.006);
    b.cyl(gold,0,.009,0,.016,.042,.032);
    b.ring(white,0,.03,0,.031,.005,12,pi/2);
  }
}

function tippingBucket(batch,parent,base) {
  const b=batch(), pose=new Vector4();
  // Axle and two gantry towers. The barrel pivots around the axle.
  for (const side of [-1,1]) {
    b.box(brown,.385*side,-.223,0,.046,.49,.063);
    for(let k=0;k<6;k++) b.box(k%2?red:white,.385*side,-.062*k,0,.052,.047,.073);
    b.ball(gold,.385*side,.054,0,.037,.049,.037,8);
  }
  b.rod(navy,-.39,0,0,.39,0,0,.017);
  b.part=1;
  b.cyl(0x8b4523,0,-.11,0,.115,.018,.119,18);
  for(let j=0;j<18;j++) {
    const a=j*pi/9;
    b.box(j%2?0xc67335:0xf09541,.132*Math.sin(a),0,.132*Math.cos(a),.049,.224,.013,.17,a);
  }
  for(const h of [-.09,.062,.11]) {
    b.ring(gold,0,h,0,.135+h*.17,.011,20,pi/2);
  }
  b.cyl(navy,0,-.012,.141,.049,.016,.049,14,pi/2);
  b.ring(gold,0,-.012,.15,.047,.005,14);
  b.rock(0x4be5fd,0,-.018,.158,.025,.027,.012,1);
  b.cyl(0x4be5fd,0,.006,.158,.02,.036,.001,8);
  b.part=2;
  b.cyl(0x5cf2f9,0,0,0,.143,.011,.143,18);
  const obj=b.mesh(parent,enamel({...base,pose:{value:pose}},`
    if(tag.x>0.) {
      if(tag.x==2.) {
        p.xz*=.79+.21*pose.y;
        p.y+=-.079+.187*pose.y;
      }
      p.yz=rotate(pose.x)*p.yz;
      n.yz=rotate(pose.x)*n.yz;
    }
  `));
  obj.name='Tipping bucket';
  obj.frustumCulled=false;
  // A single sheet avoids stacked transparent layers. Keep a clear line
  // of sight to the player even if a slow duck is under the pour.
  const focus=new Vector4();
  const pour=new Mesh(new PlaneGeometry(1,1,18,8),new ShaderMaterial({
    uniforms:{...base,focus:{value:focus}}, transparent:true, depthWrite:false, side:DoubleSide,
    vertexShader:`
      uniform mat4 wall;
      uniform float clock;
      varying vec3 local;
      varying vec2 flow;
      void main(){
        flow=uv;
        float u=1.-uv.y;
        vec3 p=vec3(position.x*.217*(1.+u*.84),.025-.457*u,.124+.122*u*u);
        p.z+=.014*sin(47.*p.x+clock*17.+6.*u);
        p.y+=.012*cos(p.x*63.+clock*19.);
        local=(wall*modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${clipping}
      uniform float clock;
      uniform vec4 focus;
      varying vec2 flow;
      void main(){
        windowClip();
        vec3 eye=(wall*vec4(cameraPosition,1.)).xyz;
        vec3 ray=normalize(local-eye);
        float dist=length(cross(focus.xyz-eye,ray));
        float streak=sin(flow.x*76.+1.6*sin(flow.y*11.+clock*18.));
        float froth=smoothstep(.72,1.,streak)+1.-smoothstep(.01,.19,flow.y);
        vec3 tint=mix(vec3(.036,.62,.88),vec3(.81,1.,1.),min(1.,.16+froth*.8));
        float alpha=mix(.11,.58,smoothstep(.053,.136,dist));
        gl_FragColor=vec4(tint,alpha*focus.w*(.89+.11*streak));
        #include <colorspace_fragment>
      }`,
  }));
  pour.frustumCulled=false;
  obj.add(pour);
  return race=>{
    const p=race.bucket, z=scroll(race)-p.s+.30, t=race.pour;
    obj.visible=z> -2.94 && z<.64 && t<1.35;
    if(!obj.visible) return;
    const rise=smooth((t-.88)/.47);
    const full=smooth((z+2.74)/1.74);
    const tilt=2.12*smooth(t/.56);
    pose.set(tilt,full*(1-smooth((t-.34)/.43)),0,0);
    const me=race.ducks[0], strength=smooth((t-.31)/.2)*(1-smooth((t-.79)/.22));
    focus.set(me.x,me.y+.067,playerZ(me.s),strength);
    pour.visible=strength>0;
    obj.position.set(center(race,p.s-.3),.428+rise*.32,z);
    obj.scale.setScalar(Math.max(.001,smooth((z+2.94)/.41)*(1-rise)));
  };
}

// The tape tears at the point where the duck crosses it. The halves fly
// outwards and down, leaving space for the rising winner's pontoon.
function finishLine(batch,parent,base,mat) {
  const b=batch(), pose=new Vector4();
  finish(b);
  for(let j=0;j<24;j++) {
    b.part=j+1;
    for(let row=0;row<2;row++) b.box((j+row)%2?white:navy,(j-11.5)*.031,.069+.026*row,0,.031,.026,.006);
  }
  const line=b.mesh(parent,enamel({...base,pose:{value:pose}},`
    if(tag.x>0.) {
      float side=2.*step(pose.y,(tag.x-12.5)*.031)-1.;
      float t=pose.x;
      float f=1.-abs(p.x)/.38;
      p.x+=side*.15*t*f;
      p.z+=t*f*.32;
      p.y+=sin(p.x*24.+clock*5.)*(.005+t*.04)-.015*f-t*t*.19;
    }
  `));
  const plinth=batch();
  plinth.cyl(navy,0,-.067,0,.111,.117,.111,18);
  plinth.cyl(red,0,-.044,0,.114,.041,.114,18);
  plinth.cyl(gold,0,-.009,0,.123,.022,.123,18);
  plinth.cyl(white,0,.001,0,.104,.008,.104,18);
  const podium=plinth.mesh(parent,mat);
  return race=>{
    const t=race.celebration;
    line.position.z=scroll(race)-race.course.length;
    line.visible=line.position.z> -2.84;
    pose.set(smooth(t/.52),race.ducks[0].x,0,0);
    podium.position.set(0,podiumY(t)-.005,.005);
    podium.visible=t>.45 && t<3.94;
  };
}

export function route(batch,parent,base,mat) {
  const bow=hull(batch,parent,mat), fork=island(batch,parent,base);
  const bucket=tippingBucket(batch,parent,base), tape=finishLine(batch,parent,base,mat);
  const pool={}, gatePose=new Vector4();
  const gate=batch(); butterfly(gate);
  // Both hinges use the physical gate opening. Only one has a paddle.
  function wing(withPaddle) {
    return gate.mesh(parent,enamel({...base,pose:{value:gatePose}},`
      if(tag.x==1.) {
        p.x*=pose.x;
        p.xy=rotate(pose.y)*p.xy;
        n.xy=rotate(pose.y)*n.xy;
        p.y+=.048;
      } else if(tag.x==2.) {
        ${withPaddle ? 'p.xy=rotate(pose.z)*p.xy+vec2(-.031,.178);' : 'p=vec3(0.);'}
      }
    `));
  }
  const arm=wing(true), plain=wing(false);
  const stick=batch();
  stick.cyl(white,0,.043,0,.012,.129,.012,7);
  stick.cyl(red,0,.06,0,.013,.043,.013,7);
  stick.ball(gold,0,.11,0,.018,.018,.018,6);
  for(const kind of ['buoy','mill','flower','fountain','bell','pole']){
    const b=kind==='pole'?stick:batch();
    if(kind==='buoy'||kind==='mill') marker(b,kind);
    else if(kind!=='pole') sideToy(b,kind);
    const mesh=new InstancedMesh(b.geometry(),mat,kind==='pole'?12:3);
    mesh.name=kind;
    mesh.frustumCulled=false;
    parent.add(mesh);
    pool[kind]=mesh;
  }
  const temp=new Object3D(), point={};
  const submit=mesh=>{temp.updateMatrix(); mesh.setMatrixAt(mesh.count++,temp.matrix);};
  const pools=Object.values(pool);
  return {
    update(race,t) {
      const cam=scroll(race), near=cam-LIP, c=race.course;
      bow.position.x=center(race,near);
      bow.scale.x=(width(race,near)+.049)/.408;
      bow.position.y=surface(race,near);
      bow.rotation.z=Math.atan(bank(race,near));
      fork.mesh.visible=arm.visible=plain.visible=false;
      tape(race); bucket(race);
      for(const m of pools) m.count=0;
      for(const p of c.props){
        const z=cam-p.s;
        if(z< -2.8 || z>(p.type==='fork' ? .78:.31)) continue;
        const x=propX(race,p);
        if(p.type==='fork') {
          const mid=center(race,p.s), l=center(race,p.s-.47), r=center(race,p.s+.47);
          fork.mesh.visible=true;
          fork.mesh.position.set(x,0,z);
          fork.pose.set((l-r)/.94,(l+r-2*mid)/(.47*.94),race.mirror*p.side,z);
        }
        if(p.type==='gate'){
          const w=width(race,p.s), sign=race.mirror*p.side;
          gatePose.set(w,-Math.acos(1-.87*p.open/.89),p.angle,1);
          const k=1-smooth((z-.107)/.175);
          arm.visible=plain.visible=k>0;
          arm.position.set(x+w*sign,0,z);
          plain.position.set(x-w*sign,0,z);
          arm.scale.set(k*sign,k,k); plain.scale.set(-k*sign,k,k);
        }
        if(p.type==='buoy') {
          temp.position.set(x,.005*Math.sin(t*6+p.s),z);
          temp.rotation.set(0,0,.12*Math.sin(t*4));
          temp.scale.setScalar(1-smooth((z-.135)/.141));
          submit(pool.buoy);
        }
      }
      for(const p of race.targets) {
        if(p.type==='gate' || p.s<cam-.283 || p.s>cam+2.79) continue;
        targetPoint(point,race,p);
        temp.position.copy(point);
        const pulse=Math.min(1,p.response);
        const wave=Math.sin(t*18)*pulse;
        temp.rotation.set(p.type==='mill'?p.angle:0,0,p.type==='bell'?wave*.64:0);
        const size=p.type==='flower'?1+pulse*.33+.071*wave:1;
        temp.scale.setScalar(size*(1-smooth((point.z-.17)/.113)));
        submit(pool[p.type]);
      }
      temp.rotation.set(0,0,0);
      for(let s=Math.ceil((cam-.27)/.57)*.57;s<cam+2.6;s+=.57) {
        if(Math.abs(s-c.length)<.22 || race.targets.some(p=>Math.abs(s-p.s)<.12)) continue;
        for(let sign=-1;sign<=1;sign+=2) {
          const x=center(race,s)+sign*(width(race,s)+.024);
          temp.position.set(x,surface(race,s,x),cam-s);
          temp.scale.setScalar(1-smooth((cam-s-.148)/.122));
          submit(pool.pole);
        }
      }
      for(const m of pools) {m.visible=m.count>0; m.instanceMatrix.needsUpdate=true;}
    },
    dispose(){ for(const m of pools) m.dispose(); },
  };
}
