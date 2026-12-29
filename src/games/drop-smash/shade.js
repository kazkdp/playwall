import * as T from 'three';
import { slope } from './layout.js';
import { instances, wet } from './optics.js';

// Soft shade under everything on the shelves and the ledge: a tight dark
// line where it touches and a wide weak one around it. Something in the hand
// over the ledge shades it too, wider and weaker with height, which is what
// tells the eye how high it is.
const limit=150, flat=new T.Quaternion(), turn=new T.Quaternion(), tip=new T.Quaternion(), up=new T.Vector3(0,1,0);
const p=new T.Vector3(), axis=new T.Vector3(), side=new T.Vector3(1,0,0), inverse=new T.Matrix4();
export function shades(root,s){
  const {L}=s;
  const batch=instances(root,new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),wet('',`
    // A rounded box: \`data.xy\` is the hard middle as a share of each side.
    vec2 o=abs(coord*2.-1.);
    float d=length(max(o-data.xy,0.)/(1.-data.xy));
    float k=1.-smoothstep(0.,1.,d);
    // Coloured glass lets its own colour through.
    c=tint*data.w;alpha=data.z*k*k;`,.6,false,false),limit,'Room shade',1);
  batch.m.material.polygonOffset=true;batch.m.material.polygonOffsetFactor=batch.m.material.polygonOffsetUnits=-2;
  function put(at,q,x,z,spread,strength,color,through){
    batch.put(at,q,x+spread,1,z+spread,color,x/(x+spread)*.8,z/(z+spread)*.8,strength,through);
  }
  function under(at,q,x,z,color,through,k,h=0){
    if(k<.02)return;
    if(!h)put(at,q,x*.9,z*.9,.012,.62*k,0x1a0f08,1);
    put(at,q,x,z,.05+.5*h,.42*k/(1+7*h),color,through);
  }
  const clear=m=>m.neck>0||m.shape==='balloon';
  tip.setFromAxisAngle(side,-Math.atan(slope));
  inverse.copy(L.dock).invert();
  return rack=>{
    batch.m.count=0;
    const S=L.size;
    for(const a of rack)if(a.scale>.02){
      const {m}=a, r=m.r*S*a.scale, tray=a.type==='eggs';
      p.copy(a.p);p.y-=(m.neck||m.shape==='mug'||tray?m.half:m.r)*S;p.y+=.0012;
      const x=tray?.116*S:r*(m.neck||m.shape==='mug'?.95:.5), z=tray?.079*S:x;
      under(p,flat,x,z,clear(m)?a.color:0x140c07,clear(m)?.22:1,a.scale);
    }
    for(const b of s.pool){
      const waiting=b.mode==='perch', held=b.mode==='held', loose=b.mode==='free'&&b.p.z>.02;
      if(!waiting&&!held&&!loose)continue;
      p.copy(b.p);if(held)p.applyMatrix4(inverse);
      if(Math.abs(p.x)>L.half||p.z<.01||p.z>L.front)continue;
      const {m}=b, long=m.neck>0||m.shape==='mug';
      axis.set(0,1,0).applyQuaternion(b.q);
      const lying=long?Math.hypot(axis.x,axis.z):0;
      const low=long?m.r*lying+m.half*Math.abs(axis.y):b.type==='eggs'?m.half:m.r;
      const h=Math.max(0,p.y-slope*p.z-low-.006);
      if(h>.6||p.y<0)continue;
      p.y=slope*p.z+.0015;
      turn.setFromAxisAngle(up,lying>.2?Math.atan2(-axis.z,axis.x):0).premultiply(tip);
      const x=m.r*(long?.95:.55)*(1-lying)+m.half*.93*lying, z=m.r*(lying>.3?.45:long?.95:.55);
      under(p.applyMatrix4(L.dock),turn,x*S,z*S,clear(m)?b.color:0x140c07,clear(m)?.25:1,(b.fade??1)*(1-h/.6),h*S);
    }
    batch.finish();
  };
}
