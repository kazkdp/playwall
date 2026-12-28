import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { aim, drop, far, frameOffset, railSlope, railStart, railY, tread, wall } from './layout.js';

export const pane = { stencilWrite: true, stencilRef: 0x80, stencilFuncMask: 0x80,
  stencilFunc: T.EqualStencilFunc };
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}

function opening(root, L) {
  const g=new T.PlaneGeometry(L.PW,L.top-L.bottom);
  const mask = mesh(root, g, new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false, side: T.DoubleSide,
    stencilWrite: true, stencilWriteMask: 0x80, stencilRef: 0x80,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
  }));
  mask.position.set(0,(L.top+L.bottom)/2,L.glassZ);
  mask.renderOrder = -90;
  mask.name = 'Balcony aperture';
  return mask;
}

// One batch per rigid piece. Material codes select limestone, glaze, end grain,
// brass and painted trim in a single sunlit finish.
export function batch() {
  const parts = [];
  function add(geometry, c, x, y, z, kind = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const rgb = new T.Color(c), n = g.attributes.position.count;
    const col = new Float32Array(4 * n);
    for (let i = 0; i < n; i++) {
      col[4*i] = rgb.r; col[4*i+1] = rgb.g; col[4*i+2] = rgb.b; col[4*i+3] = kind;
    }
    g.setAttribute('pigment', new T.BufferAttribute(col, 4));
    g.deleteAttribute('uv');
    parts.push(g);
  }
  return {
    add,
    box(c, x, y, z, w, h, d, k = 0, bevel = 0, ...angles) {
      add(bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w,h,d),
        c,x,y,z,k,...angles);
    },
    pin(c,x,y,z,r,h,k=3,rx=0,rz=0) {
      add(new T.CylinderGeometry(r,r,h,16),c,x,y,z,k,rx,0,rz);
    },
    ball(c,x,y,z,r,k=1) { add(new T.SphereGeometry(r,14,10),c,x,y,z,k); },
    finish(parent, material) {
      const g = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      parts.length = 0;
      return mesh(parent,g,material);
    },
  };
}

export function finish(inside = true, split = 0) {
  return new T.ShaderMaterial({
    ...(inside ? pane : {}),
    uniforms:{split:{value:split},farEdge:{value:far}},
    vertexShader: `
      attribute vec4 pigment;
      varying vec4 paint;
      varying vec3 n, p, eye;
      void main(){
        p=position; paint=pigment;
        n=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(p,1.);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform float split,farEdge;
      varying vec4 paint;
      varying vec3 n,p,eye;
      float hash(vec2 a){vec3 q=fract(a.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float grain(vec2 v){
        vec2 a=floor(v), b=fract(v); b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        vec3 sun=mat3(viewMatrix)*normalize(vec3(-.45,.85,.35));
        vec3 c=paint.rgb;
        float spec=.035, power=16., k=paint.w;
        vec2 uv=p.xz+p.y*vec2(.542,1.);
        if(k<.5){
          c*=.94+.07*grain(uv*11.)+.104*grain(uv*296.);
          vec2 joint=abs(fract(p.xz/.45)-.5);
          float seam=smoothstep(.484,.499,max(joint.x,joint.y));
          if(p.x<split && N.y>.45)c*=1.-.49*seam;
          float contact=min(abs(p.x-split),abs(p.z+farEdge));
          c*=mix(vec3(.62,.69,.83),vec3(1.),smoothstep(.0,.18,contact));
          if(p.x>split && p.z<0.) c*=.82+.2*smoothstep(.0,.2,fract(-p.z/.26));
        }else if(k<1.5){
          spec=.49; power=52.;
          c*=.9+.16*grain(uv*30.);
        }else if(k<2.5){
          float u=p.y*164.+p.x*71.+p.z*5.;
          float rings=sin(u+grain(uv*16.)*4.+grain(uv*3.)*8.);
          c*=.83+.11*rings+.15*grain(uv*72.)+.14*grain(uv*7.);
          spec=.17; power=36.;
        }else if(k<3.5){
          spec=1.55; power=76.;
          c*=.62+.58*smoothstep(-.4,.7,reflect(-V,N).y);
        }
        if(k>4.5){
          c*=.78+.27*grain(uv*105.)+.15*grain(uv*16.);
        }
        float a=max(0.,dot(N,sun));
        float rim=pow(1.-abs(dot(N,V)),3.);
        vec3 light=vec3(.53,.59,.72)+a*vec3(.69,.61,.43);
        vec3 col=c*light+spec*(pow(max(0.,dot(normalize(V+sun),N)),power)+.32*rim);
        col=mix(col,vec3(.66,.83,1.),smoothstep(4.,14.,length(eye))*.72);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// Handrail runs and posts use the same centre lines as the capsule shapes.
export function stage(root,court,s){
  const {L}=s, {pit,stairs,rearTop}=L, w=stairs.width, b=batch(), material=finish(true,L.split);
  opening(root,L);
  const sky=mesh(root,new T.PlaneGeometry(48,32),new T.ShaderMaterial({...pane,
    vertexShader:`varying vec3 ray;
      void main(){ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      void main(){
        vec3 u=normalize(ray);
        vec3 c=mix(vec3(.68,.88,1.),vec3(.045,.47,1.),smoothstep(-.45,.4,u.y));
        c+=.16*pow(max(0.,dot(u,normalize(vec3(-.48,.35,-1.)))),12.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}),0,0,-9);
  sky.name='Summer sky';
  b.box(0xd8d1c5,pit.mid,-drop-.12,-far/2,pit.width,.24,far);
  const end=L.landing.near;
  for(const g of L.steps){
    b.box(0xdad4c9,stairs.mid,g.y-.21,-g.near-tread/2,w,.42,tread);
    b.box(0xf9efdb,stairs.mid,g.y-.009,-g.far+.012,w,.023,.027,1,.004);
    b.box(0x9e8d7b,stairs.mid,g.y-.003,-g.far+.037,w,.008,.007,1);
  }
  // A single inclined coping per side, with no exposed stair ends.
  // Extend the foundation below the pit, including the landing seam.
  const footAt=d=>.205-railSlope*Math.min(d,end);
  const base=-drop-1;
  for(const x of [L.split,L.edge]){
    for(const [lo,hi] of [[0,end],[end,far]]){
      const depth=hi-lo, mid=(lo+hi)/2, top=footAt(mid);
      const side=new T.BoxGeometry(2*wall,1,depth);
      const attr=side.attributes.position;
      for(let i=0;i<attr.count;i++)
        attr.setY(i,attr.getY(i)>0?footAt(mid-attr.getZ(i)):base);
      side.computeVertexNormals();
      b.add(side,0xd6cebc,x,0,-mid);
      const fall=footAt(lo)-footAt(hi);
      b.box(0xf5ead3,x,top+.008,-mid,2*wall+.012,.025,Math.hypot(depth,fall)+.012,1,.003,-Math.atan2(fall,depth));
    }
  }
  b.box(0xdbd7c9,stairs.mid,L.landing.y-.175,-(end+far)/2,w,.35,far-end);
  const grass=L.landing.grass;
  b.box(0x8b9e67,stairs.mid,L.landing.y-.005,-(far+grass)/2,w,.012,far-grass,5);
  for(const x of L.rails){
    const run=end-railStart, fall=railY(railStart)-railY(end), mid=(end+railStart)/2;
    const slope=Math.atan2(run,fall),length=Math.hypot(run,fall);
    b.pin(0xd2e6ed,x,railY(mid),-mid,.027,length,3,slope);
    for(const d of [railStart,end]) b.ball(0xd2e6ed,x,railY(d),-d,.028,3);
    for(let i=0;i<=16;i+=4){
      const d=i?i*tread:railStart;
      const foot=x===L.rails[1]?footAt(d)+.018:(L.steps[i||1]?.y??L.landing.y), height=railY(d)-foot;
      b.pin(0xbacfd5,x,foot+height/2,-d,.021,height);
      b.pin(0x788c8f,x,foot+.011,-d,.042,.022);
    }
  }
  // Continuous returns and a buried apron seal oblique views underneath
  // the court. The only paving at playing height is inside the shaft.
  const span=2*L.edge+24;
  b.box(0xd3c8b7,-L.edge,(base-.18)/2,-far/2,2*wall,-.18-base,far);
  b.box(0xb5ac9c,0,base-.19,-far/2,span,.42,far+1);
  b.box(0xd2cbc0,0,(rearTop+base)/2,-far-.09,span,rearTop-base+.08,.18);
  b.box(0xffedc9,0,rearTop,-far-.09,span,.08,.25,1,.012);
  for(let i=-12;i<=12;i++){
    const x=i*.48;
    b.box(0xdfbe9c,x,(rearTop-drop)/2,-far-.002,.018,drop+rearTop,.014);
    if(i%4===0)b.box(0xffdec1,x,(rearTop-drop)/2,-far-.01,.156,drop+rearTop+.08,.19,1,.01);
    for(let j=0;j<3;j++){
      const h=.17+.06*Math.sin(i*7+j);
      b.add(new T.IcosahedronGeometry(h,0),[0x66784c,0x879a60,0xadc180][j],
        x+j*.14,rearTop+.03+.1*Math.sin(i)+j*.04,-far-.34,5);
    }
  }
  function flare(obj,x=0,y=0,z=0){
    const a=obj.geometry.attributes.position;
    for(let i=0;i<a.count;i++)
      a.setX(i,a.getX(i)+frameOffset(L,x+a.getX(i),y+a.getY(i),z+a.getZ(i)));
  }
  const courtMesh=b.finish(court,material);
  courtMesh.name='Terrazzo stair and court';
  flare(courtMesh);
  const spikes=batch();
  spikes.box(0xba642c,0,-.032,0,L.boardWidth,.063,1.56,2,.014);
  for(let i=-7;i<=7;i++) for(let j=-7;j<=7;j++)
    spikes.add(new T.ConeGeometry(.028,.125,8),0xd6e9fa,i*L.boardWidth/16,.062,j*.102,3);
  const board=spikes.finish(court,material);
  board.name='Nail board';
  flare(board,pit.mid,-drop+.064,-aim);
  board.position.set(pit.mid,-drop+.064,-aim);
  return ()=>{
    board.visible=s.pitTarget==='nails';
    board.position.y=-drop+.064-.2*(1-s.pop);
  };
}
