import { BoxGeometry, Color, MeshBasicMaterial, CylinderGeometry, Group, InstancedMesh, Object3D, TorusGeometry } from 'three';
import { bumper, GOLD, INK, IVORY, kart, PALETTE, PI, RED, paint } from './paint.js';
import { GRID, START, SPIN, PICKUP_GAP, REBOUND, ZAP } from './race.js';

const LANE = .235, DEPTH = .428, FAR = 3.28;
const BROWN = 0x853520;
function circuit(road) {
  const p = paint(), tape = paint();
  p.box(0x484464,0,-.014,-1.78,.8,.028,3.56);
  for (const side of [-1,1]) {
    p.box(0x2e2c4c,.235*side,.0005,-1.78,.118,.001,3.56);
    p.box(0x2f2949,.063*side,.0005,-1.78,.047,.001,3.56);
    p.box(GOLD,.343*side,.002,-1.78,.009,.002,3.56);
    p.box(INK,.382*side,.022,-1.78,.053,.056,3.56);
    p.box(IVORY,.382*side,.054,-1.78,.053,.04,3.56);
    for (let i=0;i<10;i++) {
      const z = -.46-i*.36;
      tape.box(0xfff5d6,side*LANE*.5,.003,z,.01,.003,.18);
      tape.box(RED,.382*side,.054,z,.057,.044,.18);
      tape.box(0xffeb8b,.382*side,.078,z,.036,.004,.023,0,false);
    }
  }
  p.mesh(road);
  return tape.mesh(road);
}

function checks(p,y,z,w,n,horizontal) {
  const size=w/n;
  for (let i=0;i<n;i++) for (let j=0;j<3;j++) {
    const col = (i+j)%2?0x0d0e20:0xfff7dc;
    p.box(col,(i-(n-1)/2)*size,horizontal?y:y+j*size,horizontal?z+j*size:z,
      size,horizontal?.002:size,horizontal?size:.007,0,false);
  }
}

function arch(road) {
  const p = paint();
  for (const i of [-1,1]) {
    p.box(RED,.406*i,.165,0,.064,.35,.065);
    p.box(GOLD,.406*i,.165,.033,.027,.35,.005);
    for (let k=0;k<6;k++) p.ball(IVORY,.406*i,.1+k*.035,.041,.009,.009,.009,6,false);
  }
  p.box(GOLD,0,.32,0,.91,.124,.071);
  p.box(INK,0,.32,.036,.898,.109,.006);
  checks(p,.288,.041,.884,28,false);
  checks(p,.005,-.026,.7,26,true);
  return p.mesh(road);
}

function cask() {
  const p = paint();
  p.add(new CylinderGeometry(.061,.061,.125,12).rotateZ(PI/2),BROWN,0,0,0);
  for (let i=0;i<12;i++) {
    const a=i*PI/6;
    p.add(new CylinderGeometry(.064,.064,.116,2,1,true,a,.48).rotateZ(PI/2),
      i%2?0xd76b24:0xf29937,0,0,0);
  }
  for (const side of [-1,1]) {
    p.add(new CylinderGeometry(.066,.066,.014,12).rotateZ(PI/2),INK,side*.043,0,0);
    p.add(new TorusGeometry(.055,.006,5,12).rotateY(PI/2),GOLD,side*.063,0,0);
  }
  p.add(new CylinderGeometry(.065,.065,.012,12).rotateZ(PI/2),IVORY,0,0,0);
  return p.mesh();
}

function pad() {
  const p = paint();
  p.box(0xff8922,0,0,0,.2,.004,.294,0,false);
  p.box(0xffdb00,0,.002,0,.186,.004,.282,0,false);
  p.box(0x653039,0,.004,0,.167,.004,.264,0,false);
  for (const side of [-1,1]) for (let i=-1;i<2;i++) {
    const z=.078*i;
    p.add(new BoxGeometry(.093,.004,.049).rotateY(-side*.52),0xffb600,side*.033,.008,z,false);
    // Raised, hot-white arrowheads point up the track.
    p.add(new BoxGeometry(.088,.004,.031).rotateY(-side*.52),0xfffe99,side*.033,.012,z, false);
  }
  return p.mesh();
}

function startGrid(road) {
  const p = paint();
  for (let i=0;i<PALETTE.length;i++) {
    const x = GRID[i]*LANE;
    const z = -DEPTH - START[i];
    const col = i ? IVORY : RED;
    p.box(col,x,.004,z+.098,.199,.003,.012,0,false);
    for (const side of [-1,1]) p.box(col,x+side*.094,.004,z+.058,.011,.003,.073,0,false);
  }
  for (const side of [-1,1])
    p.add(new BoxGeometry(.072,.003,.024).rotateY(-side*.55),RED,side*.027,.005,-DEPTH+.153,false);
  return p.mesh(road);
}

function vehicle(road,i) {
  const root = new Group();
  road.add(root);
  kart(root,PALETTE[i]);
  // Keep the squeeze across the car even as the tread spins.
  const rubber = new Group();
  root.add(rubber);
  const tire = bumper(rubber);
  const wire = paint();
  wire.drum(INK,0,.047,0,.0025,.094,0,.002,6);
  wire.ball(PALETTE[i],0,.096,0,.013);
  wire.ball(IVORY,-.003,.1,.01,.004,.004,.003,6,false);
  const antenna = wire.mesh(root);
  antenna.position.set(.042,.058,.032);
  let stripe;
  if (i===1) {
    const trim=paint();
    trim.ring(GOLD,0,.052,0,.063,.006,PI/2);
    trim.ring(GOLD,0,.108,0,.032,.005,PI/2);
    stripe=trim.mesh(root);
  }
  return {root,rubber,tire,antenna,stripe};
}

function pool(road,model,count) {
  const mesh = new InstancedMesh(model.geometry,model.material,count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  road.add(mesh);
  return mesh;
}

export function track(road) {
  const tape = circuit(road), finish = arch(road), grid = startGrid(road);
  const cars = PALETTE.map((_,i)=>vehicle(road,i));
  const barrels = pool(road,cask(),10), pads = pool(road,pad(),5);
  const orb = paint();
  orb.ball(0x9215ee,0,0,0,.055,.055,.055,12,false);
  orb.ring(0xff94ff,0,0,0,.059,.006,0);
  // White lightning mark shared by the pickups and the zap trail.
  for (const side of [-1,1])
    orb.add(new BoxGeometry(.015,.042,.006).rotateZ(-.56),IVORY,side*.004,side*.015,.056,false);
  orb.box(IVORY,0,0,.056,.03,.012,.006,0,false);
  const orbs = pool(road,orb.mesh(),5);
  const sparks = paint();
  sparks.ball(0xf696ff,0,0,0,.013,.013,.013,6,false);
  const bolt = pool(road,sparks.mesh(),16);
  const p = paint();
  p.drum(0x201936,0,0,0,.081,.001,0,.081,16);
  const shadows = pool(road,p.mesh(),16);
  const pose = new Object3D();

  function put(mesh,x,y,z,tilt,sx=1) {
    pose.position.set(x,y,z);
    pose.rotation.x = tilt;
    pose.scale.x = sx;
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++,pose.matrix);
  }
  return function draw(s,time) {
    const d = s.cars[0].d;
    grid.visible = d < DEPTH-.18;
    grid.position.z = d;
    tape.position.z = d%.36;
    finish.visible = s.length-d < FAR;
    finish.position.z = d-s.length-DEPTH;
    shadows.count = barrels.count = pads.count = 0;
    orbs.count=bolt.count=0;
    if (s.shot>0) {
      const from=s.cars[0], to=s.cars[s.victim];
      for (let i=0;i<16;i++) {
        const t=i/15, z=-DEPTH-(to.d-d)*t;
        if (z<-.035 && z>-3.45) put(bolt,(from.x+(to.x-from.x)*t)*LANE,
          .09+(.12+.022*Math.sin(i*8+time*65))*Math.sin(PI*t),z,0);
      }
    }
    for (let i=0;i<cars.length;i++) {
      const c=s.cars[i], model=cars[i];
      const gap=c.d-d, spin=i===0?s.spin/SPIN:0;
      const z=-DEPTH-gap, x=c.x*LANE;
      model.root.visible = z < -.082 && z > -3.52;
      if (!model.root.visible) continue;
      const rebound = c.bounce/REBOUND, shock=c.stun/ZAP;
      const wobble = Math.sin(PI*4*(1-rebound))*rebound*c.side;
      const squash = .31*rebound*Math.cos(PI*3*(1-rebound));
      model.rubber.scale.set(1-squash,1+squash*.61,1+squash*.29);
      const hop = Math.sin(PI*(spin+shock)), lean = Math.max(-7,Math.min(7,c.vx));
      model.root.position.set(x,.004+.002*Math.sin(18*time+i)+.063*hop,z);
      model.root.rotation.set(-.08*c.boost,PI*2*(spin+shock)-.034*lean,.33*hop+.017*lean+.24*wobble);
      model.tire.rotation.y = -c.d*11;
      model.antenna.rotation.z = 1.15*wobble+.19*Math.sin(10*time+i)+.038*lean;
      model.antenna.rotation.x = .18+.14*Math.sin(17*time+i)+c.boost*.22;
      if (model.stripe) model.stripe.visible = s.heat>=2;
      put(shadows,x,.003,z,0);
    }
    for (let i=0;i<s.count;i++) {
      const r=s.rows[i], z=d-r.d-DEPTH;
      if (r.orb && z+PICKUP_GAP > -3.41)
        put(orbs,r.pad*LANE,.097+.013*Math.sin(time*6+i),z+PICKUP_GAP,-.27);
      if (z < -3.41 || z > -.155) continue;
      put(pads,r.pad*LANE,.005,z,0,s.heat ? .9 : 1.11);
      for (let k=-1;k<=1;k++) {
        if (!(r.mask & (1<<(k+1))) || r.hit===k) continue;
        const x=(k+r.drift)*LANE;
        put(barrels,x,.068,z,d*14+i);
        put(shadows,x,.003,z,0,.84);
      }
    }
    pads.material.color.setScalar(1.23+.22*Math.sin(13*time));
    orbs.instanceMatrix.needsUpdate = bolt.instanceMatrix.needsUpdate = true;
    shadows.instanceMatrix.needsUpdate = barrels.instanceMatrix.needsUpdate = pads.instanceMatrix.needsUpdate = true;
  };
}

export function particles(road) {
  const mesh = new InstancedMesh(new BoxGeometry(1,1,1),new MeshBasicMaterial({toneMapped:false}),128);
  const bits = Array.from({length:mesh.instanceMatrix.count},()=>({
    life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,color:0,
  }));
  mesh.frustumCulled = false;
  mesh.count = 0;
  road.add(mesh);
  const pose=new Object3D(), tint=new Color();
  let cursor=0, trail=0;
  function burst(type,x,side,gap=0) {
    const win=type==='win', wood=type==='bonk', boost=type==='boost';
    const n=win?110:wood?24:boost?4:22;
    for (let i=0;i<n;i++) {
      const b=bits[cursor++%bits.length], sign=i%2?1:-1;
      b.x = win ? sign*.33 : x*LANE+(boost?sign*.027:side*-.064);
      b.y = win?.21:.055;
      b.z = -DEPTH-gap+(boost?.082:0);
      b.vx = win ? -sign*Math.random()*.66 : (Math.random()-.5)*.68;
      b.vy = (win?.41:.14)+Math.random()*(boost?.14:.62);
      b.vz = win ? -Math.random()*.6 : boost ? .79 : Math.random()*.6-.27;
      b.size = win?.011:wood?.009:.005;
      b.life = win?1.4:wood?.6:.21;
      b.color = type==='zap'||type==='pickup' ? (i%2 ? 0xe14dff : 0xfffdfe) : win ? PALETTE[i%4] : wood ? (i%2?0xffad53:BROWN) :
        (i%2?0xfffbe2:boost?0x2efaff:GOLD);
    }
  }
  function draw(s,dt) {
    const c=s.cars[0];
    if (s.phase==='racing' && c.boost && (trail-=dt)<=0) {
      burst('boost',c.x,0);
      trail=.033;
    }
    mesh.count=0;
    for (let i=0;i<bits.length;i++) {
      const b=bits[i];
      if (b.life<=0) continue;
      b.life-=dt;
      b.vy-=1.46*dt;
      b.x+=b.vx*dt; b.y+=b.vy*dt; b.z+=b.vz*dt;
      if (b.y<0 || b.life<=0 || b.z>-.025) { b.life=0; continue; }
      pose.position.set(b.x,b.y,b.z);
      pose.rotation.set(b.life*13,i+b.life*9,b.life*18);
      pose.scale.set(b.size,b.size*2.65,.003);
      pose.updateMatrix();
      mesh.setColorAt(mesh.count,tint.setHex(b.color));
      mesh.setMatrixAt(mesh.count++,pose.matrix);
    }
    if (mesh.count) mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
  }
  mesh.setColorAt(0,tint);
  return {burst,draw};
}
