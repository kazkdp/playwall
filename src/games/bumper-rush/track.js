import { attractions } from './attractions.js';
import { speedLines } from './speed.js';
import { finishLights } from './signals.js';
import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Object3D, TorusGeometry } from 'three';
import { bumper, GOLD, INK, IVORY, kart, plate, PALETTE, PI, RED, paint } from './paint.js';
import { bubbleLift, STUN } from './arsenal.js';
import { GRID, START, SPIN, REBOUND, PICKUP, GUM } from './race.js';

import { cones, glove, gum, prize, ramp } from './prizes.js';
import { controls } from './drivers.js';
import { moving } from './moving.js';
import { powers } from './powers.js';
import { exhaustTrails } from './exhaust.js';
import { RAMPS, RUN, SETTLE, deck, slope } from './flight.js';
import { ITEMS } from './course.js';

export const LANE = .235, DEPTH = .428;
const FAR = 3.28;
const BROWN = 0x853520;
function circuit(road) {
  const p = paint(), tape = paint();
  p.box(0x37395b,0,-.014,-1.78,.8,.028,3.56);
  // Satin tarmac, recessed shoulder strips and moving reflectors.
  p.box(0x303455,0,.0005,-1.78,.108,.001,3.56);
  for (const side of [-1,1]) {
    p.box(0x303455,.235*side,.0005,-1.78,.108,.001,3.56);
    p.box(INK,.325*side,.001,-1.78,.031,.002,3.56);
    p.box(0x6470a3,.31*side,.002,-1.78,.004,.002,3.56);
    p.box(GOLD,.343*side,.002,-1.78,.009,.002,3.56);
    p.box(INK,.382*side,.022,-1.78,.053,.056,3.56);
    p.box(IVORY,.382*side,.054,-1.78,.053,.04,3.56);
    for (let i=0;i<10;i++) {
      const z = -.46-i*.36;
      tape.box(0xfff5d6,side*LANE*.5,.003,z,.01,.003,.18);
      tape.box(0xffda65,.325*side,.004,z,.012,.004,.037,0,false);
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
  const body=new Group();
  root.add(body);
  const driver=kart(body,PALETTE[i],true), hands=controls(body,i);
  // The rubber skirt deforms independently of the painted metal.
  const rubber = new Group();
  root.add(rubber);
  bumper(rubber);
  const number=paint();
  plate(number,i);
  const badge=number.mesh(body);
  // Move its pivot to the top screw, leaving a loose plate after a hit.
  badge.geometry.translate(0,-.057,-.078);
  badge.position.set(0,.057,.078);
  const wire = paint();
  wire.drum(INK,0,.047,0,.0025,.094,0,.002,6);
  wire.ball(PALETTE[i],0,.096,0,.013);
  wire.ball(IVORY,-.003,.1,.01,.004,.004,.003,6,false);
  const antenna = wire.mesh(body);
  antenna.position.set(.042,.058,.032);
  const jets=paint();
  for (const side of [-1,1]) {
    jets.drum(0x24ebff,side*.029,0,.019,.008,.038,PI/2,.001,8);
    jets.ball(IVORY,side*.029,0,.008,.005,.005,.019,8,false);
  }
  const exhaust=jets.mesh(body);
  exhaust.position.set(0,.047,.087);
  let stripe;
  if (i===1) {
    const trim=paint();
    trim.ring(GOLD,0,.138,-.005,.023,.004,PI/2);
    stripe=trim.mesh(body);
  }
  return {root,body,badge,hands,rubber,driver,antenna,stripe,exhaust};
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
  const movingDraw=moving(road,LANE,DEPTH);
  const extras=attractions(road,LANE,DEPTH);
  const lines=speedLines(road);
  const sprintDraw=finishLights(road);
  const trails=exhaustTrails(road);
  const cars = PALETTE.map((_,i)=>vehicle(road,i));
  // At least 2.0 m between rows, with just over 3 m in view.
  const props = {
    barrel:pool(road,cask(),3), glove:pool(road,glove(),3),
    gum:pool(road,gum(),3), cones:pool(road,cones(),3),
    strip:pool(road,pad(),3),
  };
  for (const kind in RAMPS) props[kind]=pool(road,ramp(kind),1);
  for (const key of ITEMS) props[key]=pool(road,prize(key),3);
  const powersDraw=powers(road,LANE,DEPTH);
  const gumPaint=paint();
  for (const side of [-1,1]) {
    gumPaint.ball(0xfb4db3,side*.036,.011,.077,.026,.013,.046,8,false);
  }
  const sticky=gumPaint.mesh(road);
  const checkpoint=paint();
  for (const side of [-1,1]) {
    checkpoint.box(INK,side*.399,.18,0,.05,.36,.052);
    checkpoint.box(0x55ffe0,side*.399,.18,.028,.025,.36,.007,0,false);
    for (let i=0;i<3;i++) {
      checkpoint.box(GOLD,side*.395,.21+i*.063,.035,.077,.024,.016,-side*.35,false);
    }
  }
  checkpoint.box(0x64ffdd,0,.005,0,.72,.005,.062,0,false);
  const gate=checkpoint.mesh(road);
  const marker=paint();
  for (const sign of [-1,1]) {
    marker.box(0xffd12b,.014*sign,0,0,.036,.012,.01,sign*.48,false);
    marker.box(INK,.014*sign,-.004,-.003,.04,.015,.01,sign*.48);
  }
  const pointer=marker.mesh(road);
  const p = paint();
  p.drum(0x201936,0,0,0,.081,.001,0,.081,16);
  const shadows = pool(road,p.mesh(),16);
  // One travelling highlight shared by gold strips and blue ramps.
  const arrow=paint();
  for (const side of [-1,1])
    arrow.add(new BoxGeometry(.091,.005,.015).rotateY(-side*.52),0xffffff,side*.033,0,0,false);
  const sweep=pool(road,arrow.mesh(),4);
  const batches=[...Object.values(props),shadows,sweep];
  const pose = new Object3D();

  function put(mesh,x,y,z,tilt,sx=1,sy=1,yaw=0,sz=1) {
    pose.position.set(x,y,z);
    pose.rotation.set(tilt,yaw,0);
    pose.scale.set(sx,sy,sz);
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
    for (const batch of batches) batch.count=0;
    const target=s.gates[s.sector]-d;
    gate.visible=s.sector<2 && target<FAR;
    gate.position.z=-target-DEPTH;
    const x0=s.cars[0].x*LANE;
    const height=s.cars[0].lift;
    // Keep the local car identifiable in a packed field.
    pointer.position.set(x0,.183+height+.005*Math.sin(time*5),-DEPTH);
    pointer.visible=s.phase!=='finish' && !s.pickup;
    powersDraw(s,time);
    movingDraw(s,time);
    extras(s);
    sprintDraw(s,time);
    lines(s);
    if (s.pickup && s.item) {
      const u=1-s.pickup/PICKUP;
      const size=1-u*u;
      put(props[s.item],x0,.13+height+.132*Math.sin(u*PI*.68),-DEPTH+.046,-.2,
        size,size,2*PI*u,size);
    }
    sticky.visible=s.gum>0;
    sticky.position.set(x0,0,-DEPTH);
    const stretch=s.gum/GUM;
    sticky.scale.set(.9+.12*Math.sin(time*24),.8+.24*Math.cos(time*24),.9+1.85*stretch);
    sticky.rotation.y=.21*Math.sin(time*21);
    for (let i=0;i<cars.length;i++) {
      const c=s.cars[i], model=cars[i];
      const gap=c.d-d, spin=i===0?s.spin/SPIN:0;
      const z=-DEPTH-gap, x=c.x*LANE;
      model.root.visible = z < -.082 && z > -3.52;
      if (!model.root.visible) continue;
      const rush=Math.max(0,c.speed/s.speed-1);
      const kick=Math.sin(PI*c.surge/.34);
      const wind=Math.sin(32*c.wind)*c.wind;
      const rebound = c.bounce/REBOUND, shock=c.stun/STUN;
      const end = c.fore*c.fore;
      const rock = Math.sin(PI*4*(1-rebound))*rebound;
      const wobble = rock*c.side*(1-.86*end);
      const nod = rock*c.fore;
      const squash = .31*rebound*Math.cos(PI*3*(1-rebound));
      model.rubber.scale.set(1-squash*(1-1.29*end),1+squash*.61,1+squash*(.29-1.29*end));
      const lift=c.lift+bubbleLift(c), land=c.landing/SETTLE;
      const settle=land*Math.sin(PI*3*(1-land));
      const spring=land*Math.sin(PI*2*(1-land));
      model.rubber.scale.y*=1-.29*spring;
      const hop = Math.sin(PI*(spin+shock)), lean = Math.max(-7,Math.min(7,c.vx));
      model.root.position.set(x,.004+.002*Math.sin(18*time+i)+.063*hop+lift+.022*Math.abs(settle)+.048*(1-Math.cos(c.flip+c.roll)),z);
      model.root.rotation.set(c.flip+c.pitch+.16*nod-.20*land*land+.095*settle+(!c.climb && !c.jump ?  .11*rush+.105*kick-.09*c.drag : 0),PI*2*(spin+shock)-.034*lean,c.roll+.33*hop+.017*lean+.24*wobble+.28*wind);
      model.body.position.y=-.009*Math.sin(PI*c.climb)-.006*kick-.013*spring+.004*c.float+.002*Math.sin(time*15+i)*Math.min(1,c.speed);
      model.body.rotation.z=-lean*.012+.045*wobble;
      const stand=!i && s.phase==='finish' && s.rank===1 ? Math.min(1,s.age*3) : 0;
      const rise=model.hands(c,time,spin+c.chicken+c.bubble,stand,c.grip||0);
      const eject=Math.sin(PI*Math.min(1,c.flat/.8));
      model.badge.position.z=.078+.014*eject;
      model.badge.rotation.z=.36*wobble+.12*nod+.09*Math.sin(38*time)*rush;
      model.badge.rotation.x=-.25*Math.abs(nod);
      const dent=c.flat ? Math.min(1,c.flat*4) : !i && s.jelly ? .68*Math.sin(PI*s.jelly/.63) : 0;
      const pop=Math.sin(PI*Math.min(1,c.flat/.28));
      model.root.scale.set(1+.28*dent,1-.72*dent+.19*pop,1+.22*dent).multiplyScalar(1+.61*c.inflate);
      model.driver.scale.setScalar(1-.29*c.inflate);
      model.body.rotation.y=.13*Math.sin(time*23)*Math.min(1,c.chicken*6);
      model.body.rotation.x=.19*Math.sin(time*8)*Math.min(1,c.bubble*5);
      model.body.scale.set(1-.065*end*squash,1-.13*Math.abs(squash),1+.2*squash);
      // Helmet pops free on a hard squash, then drops back into the seat.
      model.driver.position.y=.071+rise-.009*spring+.114*eject/model.root.scale.y;
      model.driver.scale.multiplyScalar(1-.28*dent);
      model.driver.scale.y*=1+1.6*eject;
      model.driver.rotation.set(.13*hop+.17*Math.sin(28*time)*spin+.33*rush+.37*kick-.6*c.drag-.65*lift-.28*settle-.38*nod,c.look-.036*lean+stand*.92,.07*Math.sin(time*7+i)-.48*wobble+.6*eject);
      model.exhaust.visible=c.boost>0;
      const thrust=Math.min(1,c.boost*6);
      model.exhaust.material.color.setHex(c.super ? 0xff8d32 : 0xffffff);
      model.exhaust.scale.set(1+.32*kick,.8+.38*thrust+.4*kick,thrust*(1.1+1.2*rush+1.3*kick+.33*Math.sin(time*37+i)));
      model.antenna.position.y=.058+.025*dent+.03*eject;
      model.antenna.rotation.z = 1.15*wobble+1.5*wind+.19*Math.sin(10*time+i)+.038*lean;
      model.antenna.rotation.x = .18+.14*Math.sin(17*time+i)+rush*.81+.21*kick+.48*settle+.91*nod;
      if (model.stripe) {
        model.stripe.visible=s.heat>=2;
        model.stripe.position.y=model.driver.position.y-.071;
      }
      const size=Math.max(.19,1-2.3*lift);
      put(shadows,x,c.climb ? lift+.013 : .003,z,c.climb ? c.pitch : 0,size,1,0,size);
    }
    trails(s,cars[0],time);
    for (let i=Math.max(0,s.cars[0].next-1);i<s.count;i++) {
      const r=s.rows[i], z=d-r.d-DEPTH;
      if (z < -3.41) break;
      if (z > -.155) continue;
      if (ITEMS.includes(r.reward)) {
        if (d<r.d && !s.item) {
          const bob=Math.sin(time*5+i), size=1+.05*bob;
          put(props[r.reward],r.pad*LANE,.114+.016*bob,z,-.27,size,size,.49*Math.sin(time*3+i));
          put(shadows,r.pad*LANE,.003,z,0,.53);
        }
      } else if (r.reward==='ramp') {
        // Keep the foot of the ramp behind the window as it passes the sill.
        const spring=r.kind==='spring' && d>r.d ? 1+1.5*Math.sin(Math.PI*Math.min(1,(d-r.d)/.25)):1;
        put(props[r.kind],r.pad*LANE,.004,z,0,1,spring,0,Math.min(1,(-z-.01)/RUN));
        if (z<-.43) {
          const u=.14+.73*((time*1.75)%1);
          put(sweep,r.pad*LANE,.023+deck(u,r.kind),z+RUN*(1-u),slope(u,r.kind));
        }
      } else if (r.reward) {
        put(props[r.reward],r.pad*LANE,.004,z,0);
        put(sweep,r.pad*LANE,.023,z+.093-.186*((time*2.6)%1),0);
      }
      if (r.hit && r.hazard==='glove') {
        const u=(d-r.d)/.27;
        if (u<1) put(props.glove,r.blocked*LANE,0,z,0,1.1-.25*u,(1-u)*(1+.48*Math.sin(u*PI*3)));
      }
      if (props[r.hazard] && !r.hit) {
        const x=r.blocked*LANE;
        if (r.hazard==='barrel') put(props.barrel,x,.068,z,d*14+i);
        else if (r.hazard==='glove') {
          const approach=Math.max(0,1-(r.d-d)/.42);
          const spring=.82+.14*Math.sin(10*time)-.4*Math.sin(PI*approach)+.41*approach**4;
          put(props.glove,x,0,z,0,1,spring);
        } else put(props[r.hazard],x,0,z,0);
        put(shadows,x,.003,z,0,.91);
      }
    }
    props.strip.material.color.setScalar(1.23+.22*Math.sin(13*time));
    for (const batch of batches) if (batch.count) batch.instanceMatrix.needsUpdate=true;
  };
}
