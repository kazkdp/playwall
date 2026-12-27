import * as T from 'three';
import { ease } from './hunt.js';

// The trick happens in passthrough. Prefer a broad scanned surface for
// the hat, but never require physical contact with it. If none fits,
// reuse the approach space of a different already checked fracture.
export function hidingSpot(eye,boxes,gates,active,edges=[]) {
  // A room scan may span several rooms. Don't guide a turn toward a
  // surface behind a wall or a tall piece of furniture.
  function blocked(x,y,z){
    const dx=x-eye.x,dz=z-eye.z;
    for(const [a,b] of edges){
      const ex=b.x-a.x,ez=b.z-a.z,cross=dx*ez-dz*ex;
      if(Math.abs(cross)<1e-6)continue;
      const ax=a.x-eye.x,az=a.z-eye.z;
      const t=(ax*ez-az*ex)/cross,u=(ax*dz-az*dx)/cross;
      if(t>0 && t<1 && u>=0 && u<=1)return true;
    }
    const dir=new T.Vector3(dx,y+.32-eye.y,dz);
    const distance=dir.length(),ray=new T.Ray(eye,dir.normalize()),hit=new T.Vector3();
    return boxes.some(box=>ray.intersectBox(box,hit) && hit.distanceTo(eye)<distance);
  }
  let spot=null,score=-Infinity;
  for(const box of boxes){
    const {min,max}=box;
    if(!/^(table|desk|sofa|couch|bed|bench|other_furniture)$/i.test(box.label))continue;
    if(max.x-min.x<.52 || max.z-min.z<.52 ||
        max.y>eye.y-.53 || max.y<eye.y-1.06)continue;
    const x=(min.x+max.x)/2,z=(min.z+max.z)/2;
    const d=Math.hypot(x-eye.x,z-eye.z);
    if(d<1.05 || d>2.5 || blocked(x,max.y,z))continue;
    if(boxes.some(b=>b!==box && b.min.y<max.y+.55 && b.max.y>max.y+.03 &&
        x>b.min.x-.2 && x<b.max.x+.2 && z>b.min.z-.2 && z<b.max.z+.2))continue;
    const value=1-Math.abs(d-1.5);
    if(value>score){
      score=value;spot={x,y:max.y+.008,z,surface:true};
    }
  }
  if(spot)return spot;
  score=-Infinity;
  for(let i=0;i<gates.length;i++){
    const gate=gates[i];
    const d=Math.hypot(gate.x-eye.x,gate.z-eye.z);
    if(i===active || d<.51 || d>2.8 || blocked(gate.x,eye.y-.49,gate.z))continue;
    const value=1-Math.abs(d-1.04);
    if(value>score){
      score=value;spot={x:gate.x,y:eye.y-.49,z:gate.z,surface:false};
    }
  }
  // In a wide room the other openings can all be too far away. Reuse
  // the clear approach the player just took, stopping before its start.
  const gate=gates[active];
  if(!spot && gate && !gate.windowOnly && gate.approachLength>=1.2){
    const d=Math.min(1.5,gate.approachLength-.24);
    const x=gate.x+d*Math.sin(gate.yaw),z=gate.z+d*Math.cos(gate.yaw),y=eye.y-.49;
    if(Math.hypot(x-eye.x,z-eye.z)>.51 && !blocked(x,y,z))return {x,y,z,surface:false};
  }
  return spot;
}

// Single vertex-colour draw with a rolled gold brim, inset, silk ribbon
// and a band of four-point stars. The top hides the rabbit until lift-off.
export function rabbitHat(parent){
  const p=[],rgb=[],color=new T.Color(),tau=2*Math.PI;
  function put(x,y,z,c){
    const a=Math.atan2(x,z);
    const light=.82+.18*Math.cos(a+.57);
    color.setHex(c);rgb.push(color.r*light,color.g*light,color.b*light);p.push(x,y,z);
  }
  const rings=[
    [0,0],[.134,.005,0x191339],[.139,.019,0xffbd50],[.143,.03,0x413173],
    [.157,.122,0x503590],[.16,.13,0xffc760],[.166,.194,0x11b2ad],
    [.17,.202,0xffd378],[.213,.206,0x241857],[.228,.22,0xffad39],
    [.219,.232,0xffd563],[.153,.224,0x6b44ac],[.146,.198,0x28174c],[0,.166,0x120e2d]
  ];
  function vertex(i,a,c){const [r,y]=rings[i];put(r*Math.sin(a),y,r*Math.cos(a),c);}
  for(let i=1;i<rings.length;i++)for(let j=0;j<36;j++){
    const a=j*tau/36,b=(j+1)*tau/36,c=rings[i][2];
    vertex(i-1,a,c);vertex(i-1,b,c);vertex(i,a,c);
    vertex(i,a,c);vertex(i-1,b,c);vertex(i,b,c);
  }
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    const v=(x,y)=>put(.167*Math.sin(a)+x*Math.cos(a),.162+y,
      .167*Math.cos(a)-x*Math.sin(a),0xffee9b);
    for(let i=0;i<8;i++){
      const b=i*tau/8,r=i%2 ? .009:.026,s=i%2 ? .026:.009;
      v(0,0);v(r*Math.cos(b),r*Math.sin(b));v(s*Math.cos(b+tau/8),s*Math.sin(b+tau/8));
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const hat=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  hat.name='Runaway hat';hat.visible=false;parent.add(hat);
  return hat;
}

export function runAway(parent){
  const hat=rabbitHat(parent),launch=new T.Vector3(),bend=new T.Vector3();
  let spot,age=0,nextCall=0,shown=false;
  function begin(start,eye,place,side){
    spot=place;age=0;shown=false;nextCall=2;
    launch.copy(start);hat.position.copy(spot);hat.visible=true;
    const yaw=Math.atan2(eye.x-start.x,eye.z-start.z);
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const across=(spot.x-eye.x)*c-(spot.z-eye.z)*s;
    const arc=.76*(Math.sign(across)||side);
    bend.set(eye.x+arc*c,eye.y+.48,eye.z-arc*s);
  }
  function update(dt,point){
    age+=dt;
    const u=ease(age/1.26),rise=ease((age-1.96)/.58);
    const hop=Math.sin(Math.PI*rise);
    const y=.087+.284*rise+.094*hop+.009*Math.sin(age*7);
    point.copy(launch).multiplyScalar((1-u)**2)
      .addScaledVector(bend,2*u*(1-u)).addScaledVector(hat.position,u*u);
    point.y+=y*u*u+.25*Math.sin(Math.PI*u);
    hat.scale.setScalar(.001+.999*ease(age/.56));
    hat.rotation.z=.083*Math.sin(age*21)*ease((age-1.2)/.18)*(1-rise);
    const arrived=!shown && u===1;
    if(arrived)shown=true;
    const call=age>=nextCall;
    if(call)nextCall=age+4.5;
    return {u,rise,arrived,call,guide:call&&age>5,surface:spot.surface};
  }
  return {hat,begin,update};
}
