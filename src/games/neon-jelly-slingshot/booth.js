import {
  AlwaysStencilFunc, Color, ExtrudeGeometry, Mesh, MeshBasicMaterial, PlaneGeometry,
  ReplaceStencilOp, Shape, SphereGeometry, Vector3,
} from 'three';
import { BACK, FORK, GRAVITY, sample } from './play.js';
import { batch, flat, paints, jelly, wood, PINK, MINT, GOLD, CREAM, INK, RED, PLUM, colors } from './paint.js';

const segments = [0x3f, 6, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 7, 0x7f, 0x6f];
const dx = [0,1,1,0,-1,-1,0], dy = [2,1,-1,-2,-1,1,0];
function digits(line, value, count, x, y, unit, color) {
  for (let i = 0; i < count; i++) {
    const mask = segments[value % 10];
    for (let j = 0; j < 7; j++) {
      const horizontal = dx[j] === 0;
      line.put(x+dx[j]*unit,y+dy[j]*unit,.079,
        (horizontal ? 1.82 : .40)*unit,(horizontal ? .40 : 1.65)*unit,.003,
        mask & (1 << j) ? color : 0x38214b);
    }
    x -= 3.38*unit; value = Math.floor(value / 10);
  }
}

function carve(root) {
  // Single bevelled hardwood Y with a flared foot and a rounded throat.
  const shape = new Shape();
  shape.moveTo(-.028,-.18); shape.lineTo(.028,-.18); shape.lineTo(.021,-.116);
  shape.bezierCurveTo(.023,-.079,.136,-.11,.136,.007);
  shape.quadraticCurveTo(.113,.03,.09,.007);
  shape.bezierCurveTo(.09,-.08,.043,-.035,0,-.073);
  shape.bezierCurveTo(-.043,-.035,-.09,-.08,-.09,.007);
  shape.quadraticCurveTo(-.113,.03,-.136,.007);
  shape.bezierCurveTo(-.136,-.11,-.023,-.079,-.021,-.116);
  shape.closePath();
  const fork = new Mesh(new ExtrudeGeometry(shape, {
    depth: .036, bevelSize: .004, bevelThickness: .004, bevelSegments: 3, curveSegments: 12,
  }), wood());
  fork.material.color.setHex(GOLD);
  root.add(fork);
  return fork;
}

export function booth(root, w, h, glass, s) {
  const mask = new Mesh(new PlaneGeometry(w-.008,h-.008), new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true,
    stencilRef: 128, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
  }));
  mask.renderOrder = -90; mask.position.z = glass; root.add(mask);
  const fork = carve(root), frame = paints(root, false);
  const { box, line, rod, ball, bulb, badge, ring } = frame;
  const header = h/2, unit = Math.min(.011,w/50);

  function mount() {
    frame.begin();
    const y = s.rest, rim = y-.19;
    fork.position.set(0,y,FORK-.018);
    box.put(0,rim-.034,.106,w+.043,.068,.302,PLUM);
    box.put(0,rim-.01,.106,w+.059,.022,.313,RED);
    line.put(0,rim-.031,.259,w+.024,.006,.006,GOLD);
    line.put(0,rim-.056,.259,w+.024,.003,.004,PINK);
    const skirt = Math.abs(rim+h/2);
    if (skirt > .001) box.put(0,(rim-h/2)/2,glass+.015,w,skirt,.048,INK);
    for (let i=-1; i<=1; i+=2) {
      const len = w/2-.1;
      box.put(i*(.09+len*.5),rim+.002,.125,len,.007,.21,PLUM);
      line.put(i*(.09+len*.5),rim+.006,.212,len-.02,.001,.005,GOLD);
      for (let j=0; j<3; j++) {
        const x = i*(.10+(.36+.11*j)*len);
        badge.put(x,rim+.006,.123,.015,.015,.001,j===1?PINK:GOLD,0,-Math.PI/2);
      }
    }
    box.put(0,rim+.008,FORK,.146,.025,.105,INK);
    box.put(0,rim+.024,FORK,.112,.017,.09,RED);
    for (let k = -1; k <= 1; k += 2) {
      const x = k*.114;
      ball.put(k*.055,rim+.02,FORK,.008,.006,.008,GOLD);
      box.put(x,y,FORK,.061,.035,.058,RED);
      box.put(x,y-.021,FORK,.056,.009,.052,INK);
      box.put(x,y+.019,FORK,.058,.008,.052,MINT);
      ball.put(x,y,FORK+.031,.014,.014,.006,GOLD);
      bulb.put(x,y,FORK+.037,.008,.008,.003,CREAM);
      rod.link(.035*k,y-.086,FORK+.023,.081*k,y-.071,FORK+.023,.003,RED);
      const edge = k*(w/2-.011);
      box.put(edge,(rim+header)/2,.008,.054,header-rim+.06,.076,PLUM);
      line.put(edge-k*.017,(rim+header)/2,.047,.006,header-rim,.006,MINT);
      for (let j=0; j<11; j++) bulb.put(edge+k*.004,rim+(header-rim)*(j+.5)/11,.049,.006,.006,.005,j%2?GOLD:PINK);
    }
    box.put(0,y-.137,FORK,.059,.051,.052,RED);
    badge.put(0,y-.096,FORK+.024,.019,.019,.002,RED);
    badge.put(0,y-.096,FORK+.025,.012,.012,.002,CREAM);
    // Striped awning and scalloped hem.
    const n = 2*Math.round(w/.14)+1, span = (w+.06)/n;
    box.put(0,header,.007,w+.06,.107,.085,INK);
    for (let i=0; i<n; i++) {
      const x = span*(i-(n-1)/2), c = i%2 ? 0xffd696 : RED;
      box.put(x,header+.008,.018,span*1.01,.105,.084,c);
      ball.put(x,header-.039,.018,span*.50,.029,.042,c);
      bulb.put(x,header-.05,.059,.005,.005,.004,i%2?PINK:CREAM);
    }
    box.put(0,header,.063,unit*43,.091,.021,GOLD);
    box.put(0,header,.068,unit*42,.081,.017,INK);
    ring.put(-18.5*unit,header,.08,unit*1.44,unit*1.44,.009,PINK);
    bulb.put(-18.5*unit,header,.08,unit*.75,unit*.75,.003,PINK);
    badge.put(5.05*unit,header,.08,unit*1.7,unit*1.7,.01,GOLD);
    box.put(0,header+.063,.049,.45,.039,.029,PLUM);
    for (let i=0; i<9; i++) ball.put((i-4)*.048,header+.064,.064,.019,.019,.005,INK);
    frame.flush();
  }

  const live = paints(root,false);
  const guide = batch(root,new SphereGeometry(1,10,7),flat(true),48);
  const normal = new Mesh(new SphereGeometry(1,32,22),jelly(false));
  const mega = new Mesh(normal.geometry,jelly(false,true));
  root.add(normal,mega);
  const band = new Color(), cool = new Color(0x209ccb), hot = new Color(0xfff391);
  const dot = new Vector3(), velocity = new Vector3(), axis = new Vector3(0,1,0);
  function draw() {
    live.begin();
    const { time, pouch: p, shot, flight, pull, rest, snap } = s;
    digits(live.line, Math.min(s.score,999999),6,1.15*unit,header,unit,MINT);
    digits(live.line, Math.min(s.best,9999),4,18.6*unit,header,unit,GOLD);
    for (let i=0; i<9; i++) {
      const r = i < (s.cleared ? (s.cleared-1)%9+1 : 0) ? .017 : .012;
      live.badge.put((i-4)*.048,header+.064,.071,r,r,.01,r>.015 ? GOLD : PLUM,.12*Math.sin(time*3+i));
    }
    for (let i=0;i<3;i++) {
      const c = s.mega || i<s.charge ? MINT : INK;
      live.bulb.put((i-1)*.022,rest-.166,.246,.007,.007,.004,c);
    }
    const kick = .058*snap*snap*Math.sin((1-snap)*16);
    const z = p.z-kick, w = .039 + pull*.009;
    band.copy(cool).lerp(hot,pull).multiplyScalar(1+.58*pull+.45*s.near+snap);
    for (let k=-1;k<=1;k+=2) {
      const a = k*.108, x = p.x+k*w;
      live.rod.link(a,rest,FORK,x,p.y,z,.008-.003*pull,band);
      live.rod.link(a,rest+.004,FORK,x,p.y+.004,z,.0018,CREAM);
      live.ball.put(x,p.y,z,.012,.018,.015,PLUM);
    }
    live.ball.put(p.x,p.y-.019,z+.003,w+.005,.016,.035,PLUM);
    live.rod.link(p.x-w,p.y-.014,z+.024,p.x+w,p.y-.014,z+.024,.004,PINK);
    guide.mesh.count = 0;
    if (pull > .02) {
      const length = (shot.z-BACK)/-shot.vz;
      for (let i=1; i<=48; i++) {
        sample(shot, length*i/48, dot);
        const r = .007 + .00068*i;
        const dots = dot.z < glass ? guide : live.bulb;
        dots.put(dot.x,dot.y,dot.z,r,r,r,(i+Math.floor(time*12))%6 ? MINT : CREAM);
      }
    }
    guide.flush();
    const charged = flight ? shot.mega : s.mega;
    const blob = charged ? mega : normal;
    mega.visible = charged; normal.visible = !charged;
    normal.material.color.setHex(colors[s.color]);
    const radius = charged ? .077+.006*Math.sin(time*10) : .054+.007*s.near;
    if (flight) {
      const b = s.ball;
      velocity.set(shot.vx, shot.vy-GRAVITY*shot.t, shot.vz);
      const stretch = 1.12+velocity.length()*.023-.56*Math.cos(shot.t*32)*Math.exp(-shot.t*2);
      const r = radius/Math.sqrt(stretch);
      blob.position.set(b.x,b.y,b.z);
      blob.quaternion.setFromUnitVectors(axis,velocity.normalize());
      blob.scale.set(r,radius*stretch,r);
    } else {
      const f = Math.sin(time*6)*.065;
      blob.position.set(p.x,s.owner === null ? p.y+.009+.004*Math.sin(time*4) : p.y,z);
      blob.rotation.set(0,charged ? time*2 : 0,f);
      blob.scale.set(radius*(1+f),radius*(.94-f),radius*(1+.34*pull));
    }
    live.flush();
  }
  return { mount, draw };
}
