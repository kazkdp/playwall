import { Group, Mesh, LatheGeometry, Path, SphereGeometry, Vector3 } from 'three';
import { candy } from './sugar.js';

// Pip's original mould and painted face. The five little copies have
// fewer vertices, but use the same scallops, freckles and glassy eyes.
function mould(small) {
  const segments=small?28:64;
  const p=new Path();
  p.moveTo(0,.052);
  p.bezierCurveTo(.21,.039,.382,.048,.417,.225);
  p.bezierCurveTo(.493,.542,.34,.859,.111,.82);
  p.quadraticCurveTo(.05,.808,0,.804);
  const geo = new LatheGeometry(p.getPoints(small?5:14), segments);
  const pos = geo.attributes.position;
  // The lower edge pools into soft scallops like jelly coming out of a mould.
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
    const t = Math.atan2(x,z), a = 1 + .035*Math.cos(t*6)*Math.exp(-y*3);
    pos.setXYZ(j,x*a, y, z*a*.88);
  }
  geo.computeVertexNormals();
  // Weld just the normals at the lathe seam on the face.
  const count = pos.count / (segments+1), normal = geo.attributes.normal;
  for (let j = 0; j < count; j++) {
    const k = j + count * segments;
    const m = new Vector3().fromBufferAttribute(normal, j)
      .add(new Vector3().fromBufferAttribute(normal, k)).normalize();
    normal.setXYZ(j, m.x, m.y, m.z);
    normal.setXYZ(k, m.x, m.y, m.z);
  }
  return geo;
}

function figure(stage,body,trim,ball) {
  const root=new Group(),coat=candy(2,.82),face=coat.uniforms;
  root.add(new Mesh(body,coat));
  stage.add(root);
  const feet=[],arms=[];
  for(const side of [-1,1]) {
    const toe=new Mesh(ball,trim),arm=new Mesh(ball,trim);
    toe.scale.set(.121,.077,.131);
    toe.rotation.y=.25*side;
    arm.scale.set(.085,.142,.092);
    root.add(toe,arm);
    feet.push(toe);arms.push(arm);
  }
  return {root,face,feet,arms};
}
function stance(m,p,scale,press,lean,turn,t,stride,hug) {
  const {root,feet,arms}=m;
  root.position.set(p.x,p.y-.41*scale,p.z);
  root.rotation.set(0,turn,lean);
  root.scale.set(scale*(1+.31*press),scale*(1-.58*press+.013*Math.sin(t*4)),scale*(1+.29*press));
  for(let i=0;i<2;i++) {
    const side=2*i-1, kick=Math.sin(t*16)*side*stride;
    const arm=arms[i];
    arm.position.set(side*(.385-.142*hug),.322+.057*kick,.039+.279*hug);
    arm.rotation.set(-.26-.98*hug,0,side*(.66+.26*kick+.53*hug));
    feet[i].position.set(side*.225,.077+.084*Math.max(0,kick),.191+.041*kick);
    feet[i].rotation.x=.37*kick;
  }
}

export function pipRig(parent,small) {
  const trim=candy(2,1,false), m=figure(parent,mould(small),trim,new SphereGeometry(1,16,10));
  const size=small ? .444 : 1;
  let time=0;
  return function pose(dt,{pull={},press=0,turn=0,lean=0,run=false,hug=false,smile=0,gaze=0}={}) {
    time+=dt;
    stance(m,{x:0,y:.41*size,z:0},size,press,lean,turn,time,+run,+hug);
    trim.uniforms.clock.value=m.face.clock.value=time;
    m.face.pull.value.set(pull.x??0,pull.y??0,pull.z??0);
    m.face.song.value=smile;
    m.face.gaze.value=gaze;
    m.face.press.value=press;
    m.face.blink.value=Math.max(0,1-Math.abs(time%3.43-2.76)*14);
  };
}
