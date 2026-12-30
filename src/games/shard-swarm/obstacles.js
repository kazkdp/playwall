import { InstancedMesh, Mesh, MeshStandardMaterial, MeshBasicMaterial, OctahedronGeometry,
  Color, Vector3, Object3D, Matrix4 } from 'three';
import { segmentSphereHit } from './zones.js';

const CAP = 24;
const shells = [0x76edff, 0xffaf70, 0xde95ff];

// Local Y always points away from the surface. +Z points down the tunnel towards the player.
export function createObstacleDirector({ PW, PH, group, occludedParent, entrance = null, envMap = null }) {
  const bugs = Array.from({length:CAP}, () => ({active:false,priority:2.2}));
  const start = {active:false,x:0,y:0,z:.34,priority:3};
  const geometry = new OctahedronGeometry(1);
  const glass = new MeshStandardMaterial({envMap, metalness:.38,roughness:.12,
    envMapIntensity:1.7, flatShading:true, emissive:0x122a42});
  const hot = new MeshBasicMaterial({toneMapped:false});
  const parts = new InstancedMesh(geometry,glass,CAP*32);
  const cores = new InstancedMesh(geometry,hot,CAP*4);
  for (const mesh of [parts,cores]) {
    mesh.count=0;
    mesh.frustumCulled=false;
    group.add(mesh);
  }
  const prism = new Mesh(geometry,new MeshStandardMaterial({envMap,roughness:.12,metalness:.4}));
  prism.scale.set(.145,.19,.145);
  prism.visible=false;
  occludedParent.add(prism);
  const frame=new Matrix4(), piece=new Object3D(), tint=new Color();
  const axis=new Vector3(0,0,1), delta=new Vector3();
  let speedNow=0, lip=0;

  function segment(mesh,x,y,z,X,Y,Z,r,color) {
    delta.set(X-x,Y-y,Z-z);
    piece.position.set((x+X)/2,(y+Y)/2,(z+Z)/2);
    piece.scale.set(r,r,delta.length()*.62);
    piece.quaternion.setFromUnitVectors(axis,delta.normalize());
    piece.updateMatrix();
    mesh.setMatrixAt(mesh.count,piece.matrix.premultiply(frame));
    mesh.setColorAt(mesh.count++,tint.setHex(color));
  }

  function draw(b,t) {
    const s=b.size, step=t*(b.type===1?26:19)+b.seed;
    frame.makeRotationZ(b.face*Math.PI/2);
    frame.scale(delta.setScalar(s));
    frame.setPosition(b.x,b.y,b.z);
    const c=b.colorHex, length=[.12,.16,.10][b.type];
    // A dark spine, overlapping paired scales and lit joints.
    segment(parts,0,0,-length,0,0,.095,.064,0x213451);
    for(let i=0;i<4;i++) {
      const z=.066-i*length*.45;
      for(let side=-1;side<=1;side+=2)
        segment(parts,0,.042,z,side*(.07-i*.006),.005,z-.045,.033,i%2?c:0xc5efff);
    }
    segment(cores,0,.052,-.065,0,.055,.079,.018,c);
    segment(cores,-.043,.013,.088,.043,.013,.088,.027,0xff5934);
    segment(cores,-.023,.016,.099,.023,.016,.099,.012,0xfff9cd);
    const pairs=b.type+2;
    for(let i=0;i<pairs;i++) for(let side=-1;side<=1;side+=2) {
      const f=i/(pairs-1)-.5, phase=step+i*Math.PI+(side<0?Math.PI:0);
      const knee=side*(b.type===0?.105:.084), z=f*.14;
      const swing=.039*Math.cos(phase);
      segment(parts,side*.034,0,z,knee,.05,z+swing,.024,c);
      segment(parts,knee,.05,z+swing,knee*1.36,-.078+.052*Math.max(0,Math.sin(phase)),z+swing*1.5+f*.11,.019,0xbfefff);
    }
    if(b.type===2) for(let side=-1;side<=1;side+=2)
      segment(parts,side*.035,0,.062,side*.085,.018,.168,.025,c);
  }

  function spawn(tier,wave) {
    const count=wave===0?1:Math.min(6,2+Math.floor(tier/2)+(wave%3===0?1:0));
    for(let i=0;i<count;i++) {
      const b=bugs.find(item=>!item.active);
      if(!b) break;
      const type=(wave+i)%3, face=wave===0?0:(wave+Math.floor(i/2))%4;
      const size=Math.min(1,PW/.95,PH/.78)*[1,.86,1.08][type];
      Object.assign(b,{active:true,guard:false,type,face,size,seed:wave*2.4+i,age:0,
        lane:count===1?0:(i%2?1:-1)*.48, z:-(wave===0?6:10)-i*.87,
        w:.25*size,h:.16*size,colorHex:shells[type]});
    }

  }

  function spawnGuard() {
    spawn(0,0);
    const b=bugs[0];
    b.guard=true;
    b.size=1.16;
    b.z=-3.6;
    placeBug(b,0,b.z,b);
  }

  function placeBug(b,age,z,out) {
    const vertical=b.face%2, sign=b.face<2?1:-1;
    const lane=(b.lane+.16*Math.sin(b.seed+age*3))*(vertical?PH:PW)*.43;
    // Scuttle over the lip into view before striking the window.
    const radius=(vertical?PW*.58:PH*.57)-.078*b.size;
    // The first crawler climbs into the centre of the actual wall opening
    // and stays in range, even if the player takes time to learn the push.
    if(b.guard) {
      const u=Math.min(1,Math.max(0,(z+.9)/(entrance.depth+.05)));
      const climb=u*u*(3-2*u);
      out.x=lane*(1-.58*climb);
      out.y=-radius+(entrance.y+radius+.055*Math.sin(age*4))*climb;
      return;
    }
    const along=lip ? Math.max(0,Math.min(1,z/lip)) : 0;
    const sx=along ? 1+along*(entrance.width/PW-1) : 1;
    const sy=along ? 1+along*(entrance.height/PH-1) : 1;
    const edge=radius*(1-.33*Math.max(0,1+(z-lip)/1.25)**2);
    out.x=sign*(vertical?edge:lane)*sx;
    out.y=sign*(vertical?lane:-edge)*sy+(along ? entrance.y*along : 0);
  }

  // Leading a surface crawler uses the same path as drawing it. Dash speed
  // varies, so use its cycle average over the projectile's short flight.
  function intercept(b,distance,orbSpeed,out) {
    if(b===start) return false;
    const approach=speedNow*(.88+.35/Math.PI+.075*b.type);
    const eta=distance/(orbSpeed+approach);
    out.z=Math.min(b.guard ? entrance.depth-.85 : lip-.13,b.z+approach*eta);
    placeBug(b,b.age+eta,out.z,out);
    return true;
  }

  function update(dt,t,{speed,events,wall=false}) {
    speedNow=speed;
    lip=wall && entrance ? entrance.depth : 0;
    if(start.active) {
      start.y=(lip ? entrance.y : 0)+.035*Math.sin(t*2);
      start.z=lip+.34;
      prism.position.set(0,start.y,start.z);
      prism.rotation.y=t*1.7;
    }

    parts.count=cores.count=0;
    for(const b of bugs) {
      if(!b.active) continue;
      b.age+=dt;
      const dash=Math.max(0,Math.sin(b.age*6+b.seed));
      b.z+=dt*speed*(.88+.35*dash+.075*b.type);
      if(b.guard) b.z=Math.min(entrance.depth-.85,b.z);
      placeBug(b,b.age,b.z,b);
      if(!b.guard && b.z>=lip-.13) {
        b.active=false;
        events.onWindowShatter(b);
        if(!bugs.some(other=>other.active)) break;
      } else draw(b,t);
    }
    for(const mesh of [parts,cores]) if(mesh.count) {
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  }

  function testOrbHits(o,events) {
    const hits=(b,r)=>segmentSphereHit(o.prevX,o.prevY,o.prevZ,o.x,o.y,o.z,b.x,b.y,b.z,r+o.radius);
    if(start.active && hits(start,.22)) {
      events.onMenuPrismSmash(start);
      return true;
    }
    for(const b of bugs) if(b.active && hits(b,.16*b.size+.046)) {
      b.active=false;
      events.onCrystalHit(b);
      if(o.power) {
        const blast=.38+o.power*.96;
        events.onBurst(b,blast);
        for(const other of bugs) if(other.active &&
          Math.hypot(other.x-b.x,other.y-b.y,other.z-b.z)<blast) {
          other.active=false;
          events.onCrystalHit(other);
        }
        return true;
      }
      if(--o.pierceLeft<=0) return true;
    }
    return false;
  }
  function clearAllActive() {
    for(const b of bugs) b.active=false;
    parts.count=cores.count=0;
    start.active=prism.visible=false;
  }
  return {
    intercept,spawn,spawnGuard,update,testOrbHits,clearAllActive,
    threat(){
      let pressure=0;
      for(const b of bugs) if(b.active) pressure=Math.max(pressure,Math.max(.18,1+b.z/11));
      return pressure;
    },
    magnetTargets:[start,...bugs],
    resetForRun:clearAllActive,
    spawnMenuPrism(replay,color){
      start.active=prism.visible=true;
      prism.material.color.setHex(color);
      prism.material.emissive.setHex(color).multiplyScalar(.55);
    },
    processBreacherHands(hands,events){
      if(!start.active) return;
      for(const h of hands) {
        const p=h.shape?.palm || h;
        if(Math.hypot(p.x,p.y-start.y,p.z-start.z)<.21) {
          events.onMenuPrismSmash(start);
          break;
        }
      }
    },
    dispose(){
      for(const mesh of [parts,cores,prism]) {
        mesh.removeFromParent();
        mesh.dispose?.();
        mesh.material.dispose();
      }
      geometry.dispose();
    }
  };
}
