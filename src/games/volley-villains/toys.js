import * as T from 'three';
import { canvasTex } from '../kit.js';
import { add, parts, paint, gold, light, ink, blue, tau } from './parts.js';
import { DEPTH, safeZ } from './rally.js';

const neon={orb:0x29faff,fire:0xff3825,melon:0x88ff2b};
function orb(root) {
  const p=parts();
  p.ball(0x08b9fc,0,0,0,.066,.066,.066,0,24);
  p.ring(0xe8ffff,0,0,0,.066,.003,-.57);
  p.ring(0xa7ffff,0,0,0,.066,.002,1.27,.34);
  p.ball(0xfaffff,-.021,.023,.058,.016,.009,.005,.52);
  const m=p.mesh(root,paint(false,true));
  m.material.emissive.set(0x00bdc8);
  return m;
}
function fireball(root) {
  const p=parts();
  p.ball(0xe01a09,0,0,0,.063,.063,.063,0,20);
  for(let i=0;i<9;i++) {
    const a=i*tau/9;
    p.drum(i%2?0xff6316:0xff3012,-.072*Math.sin(a),.072*Math.cos(a),0,.001,.064,0,a,.022,6);
  }
  for(const i of [-1,1]) {
    p.ball(ink,i*.022,.009,.059,.023,.013,.007,i*.47);
    p.ball(light,i*.021,.009,.066,.014,.006,.003,i*.47);
  }
  p.path(ink,[[-.023,-.031,.052],[0,-.019,.06],[.023,-.031,.052]],.004,6);
  const m=p.mesh(root,paint(false,true));m.material.emissive.set(0x690400);
  return m;
}
function melon(root) {
  const p=parts();
  p.ball(0x79e03b,0,0,0,.078,.083,.078,0,24);
  for(let i=0;i<10;i++) p.ring(0x168234,0,0,0,.075,.008,0,i*Math.PI/10,24);
  p.path(0x397028,[[0,.071,0],[.007,.1,0],[.029,.095,0]],.006,8);
  p.ball(0x8ad82f,-.011,.092,0,.022,.009,.012,-.41);
  for(const i of [-1,1]) {
    p.ball(ink,i*.023,.011,.077,.009,.014,.006);
    p.ball(light,i*.023,.016,.082,.004);
    p.ball(0xff6646,i*.041,-.006,.068,.012,.006,.006);
  }
  p.path(ink,[[-.011,-.009,.08],[0,-.016,.081],[.011,-.009,.08]],.003,5);
  return p.mesh(root,paint(false,true));
}

function panGeometry() {
  const p=parts();
  p.box(0x913932,0,-.195,0,.045,.196,.036,.015);
  p.box(ink,0,-.205,0,.051,.139,.038,.012);
  p.box(gold,0,-.27,0,.058,.03,.045,.009);
  p.box(gold,0,-.14,0,.054,.051,.042,.008);
  p.drum(0x6483ac,0,0,0,.145,.044,Math.PI/2,0,.122,32);
  p.drum(0x222647,0,0,.021,.14,.004,Math.PI/2,0,.14,32);
  p.ring(0xf5e9c2,0,0,.024,.144,.006);
  p.ring(0x49406c,0,0,.023,.11,.003);
  p.ring(gold,0,0,-.022,.084,.006);
  p.drum(ink,0,0,-.022,.08,.006,Math.PI/2);
  p.ball(0xffebce,-.012,.003,.029,.072,.067,.009);
  p.ball(0xffebce,.046,-.019,.029,.046,.047,.008);
  p.ball(0xffaa00,-.002,.006,.033,.04,.039,.024);
  p.ball(light,-.015,.02,.055,.009,.005,.004);
  for(const i of [-1,1]) {
    p.ball(ink,i*.013,.009,.056,.003,.005,.002);
    p.ball(gold,i*.017,-.12,.023,.007);
  }
  return p.geometry();
}

// Ring strip in shot space. Resample the exact curve instead of holding
// previous frames, so a low frame rate never stretches the tail into chords.
function ribbon(parent) {
  const rings=18,segments=6, g=new T.BufferGeometry(),idx=[];
  const a=new T.BufferAttribute(new Float32Array(rings*segments*3),3);
  const colors=new T.BufferAttribute(new Float32Array(rings*segments*3),3);
  const c=new T.Color(), tint=new T.Color();
  a.setUsage(T.DynamicDrawUsage);
  for(let i=1;i<rings;i++) for(let j=0;j<segments;j++) {
    const k=i*segments+j,l=i*segments+(j+1)%segments;
    idx.push(k,l,k-segments,l,l-segments,k-segments);
  }
  g.setIndex(idx);g.setAttribute('position',a);g.setAttribute('color',colors);
  const m=add(parent,g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  m.frustumCulled=false;
  let kind;
  return (b,visible,time,eye)=>{
    m.visible=visible;
    if (!visible) return;
    const dz=b.b.z-b.a.z, k=Math.min(1,Math.max(0,(b.p.z-b.a.z)/dz));
    for(let i=0;i<rings;i++) {
      const f=i/(rings-1),u=Math.max(0,k-f*.29),arc=4*u*(1-u);
      const x=b.a.x+(b.b.x-b.a.x)*u+arc*b.spin;
      const y=b.a.y+(b.b.y-b.a.y)*u+arc*b.lift;
      const z=Math.min(b.a.z+dz*u,safeZ(eye,x,y));
      const flame=b.kind==='fire';
      const r=(1-f)*(flame ? .057+.017*Math.sin(47*f+time*34) : .028);
      if (kind!==b.kind) c.set(flame?0xffe72c:0xf6ffff).lerp(tint.set(neon[b.kind]),f**.5);
      for(let j=0;j<segments;j++) {
        const angle=tau*j/segments+f*3;
        a.setXYZ(i*segments+j,x+Math.cos(angle)*r,y+Math.sin(angle)*r,z);
        if(kind!==b.kind) colors.setXYZ(i*segments+j,c.r,c.g,c.b);
      }
    }
    if(kind!==b.kind) colors.needsUpdate=true;
    kind=b.kind;
    a.needsUpdate=true;
  };
}

function ball(parent,field,map,index) {
  const root=new T.Group();parent.add(root);
  const models={orb:orb(root),fire:fireball(root),melon:melon(root)};
  const glow=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
  root.add(glow);glow.scale.setScalar(.32);
  const trail=ribbon(parent);
  return (s,eye)=>{
    const b=s.shots[index], warn=!index && s.warning>0;
    const active=b.mode!=='off' && b.delay<=0;
    root.visible=warn || active;
    trail(b,active,s.time,eye);
    if(!root.visible)return;
    const kind=warn ? s.kind : b.kind;
    models.fire.visible=kind==='fire';
    models.melon.visible=kind==='melon';
    models.orb.visible=kind==='orb';
    const mesh=models[kind];
    const size=field.scale;
    if (warn) {
      const side=s.fake && s.warning>(kind==='fire'?.89:.48) ? -s.side : s.side;
      root.position.set(side*1.46*size,field.bossY+.35*size,-DEPTH+.55*size);
    } else root.position.copy(b.p);
    const far=Math.min(1,Math.max(0,-root.position.z/3));
    const scale=1+far*(size*2.84-1);
    const bounce=active && b.mode==='out' ? .29*Math.sin(41*b.t)*Math.exp(-11*b.t) : 0;
    root.scale.setScalar(scale*(warn?1+.127*Math.sin(s.time*25):1));
    mesh.scale.set(1+bounce,1-bounce,1);
    mesh.rotation.z=kind==='fire'?.24*Math.sin(s.time*14):s.time*(kind==='melon'?3:5);
    mesh.rotation.x=kind==='orb'?s.time*3:0;
    glow.material.color.set(neon[kind]);
    glow.material.opacity=kind==='melon'?.27:.77;
  };
}

export function toys(parent,field) {
  const map=canvasTex(128,128,(g)=>{
    const grad=g.createRadialGradient(64,64,18,64,64,64);
    grad.addColorStop(0,'#fff');grad.addColorStop(.32,'#ffffffa0');grad.addColorStop(1,'#ffffff00');
    g.fillStyle=grad;g.fillRect(0,0,128,128);
  });
  const first=ball(parent,field,map,0),second=ball(parent,field,map,1);
  const pan=panGeometry(), coat=paint(false,true);
  const pans=[add(parent,pan,coat),add(parent,pan,coat)];
  const sphere=add(parent,new T.SphereGeometry(.112,28,18),new T.MeshStandardMaterial({
    color:0x9cdfff,roughness:.25,metalness:.34,transparent:true,opacity:.26,depthWrite:false
  }));
  const prize=add(sphere,pan,coat,0,.021,0);
  prize.scale.setScalar(.42);prize.rotation.z=-.61;
  const p=parts();
  p.ring(0x88edff,0,0,0,.11,.003);
  p.ball(0xffffff,-.052,.065,.076,.021,.009,.003,.66);
  p.ball(light,-.024,.085,.069,.006);
  p.mesh(sphere,new T.MeshBasicMaterial({vertexColors:true}));
  const z=new T.Vector3(), y=new T.Vector3(), x=new T.Vector3(), rot=new T.Matrix4();
  return (s,eye)=>{
    first(s,eye);second(s,eye);
    sphere.visible=s.bubble.active;
    sphere.position.copy(s.bubble.p);
    sphere.scale.setScalar(Math.min(1,s.bubble.age*4)*(1+.06*Math.sin(s.time*7)));
    sphere.rotation.y=.29*Math.sin(s.time*2);
    for(let i=0;i<2;i++){
      const m=pans[i],h=s.hands[i];
      m.visible=s.pan>0 && h.tracked;
      if(!m.visible)continue;
      z.copy(h.normal).negate().normalize();
      if(!z.lengthSq())z.set(0,0,1);
      y.subVectors(h.p,h.wrist).normalize();
      x.crossVectors(y,z);
      if(x.lengthSq()<.001) x.set(1,0,0);
      x.normalize(); y.crossVectors(z,x);
      m.quaternion.setFromRotationMatrix(rot.makeBasis(x,y,z));
      m.position.copy(h.p).addScaledVector(z,-.026);
      m.scale.setScalar(Math.min(1,s.pan*4)*(1+.148*Math.sin(h.kick*37)*h.kick*4));
    }
  };
}
