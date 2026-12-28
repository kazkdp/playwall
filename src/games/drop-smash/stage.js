import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { aim, drop, far, railX, railStart, railY, tread } from './layout.js';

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

export function finish(inside = true) {
  return new T.ShaderMaterial({
    ...(inside ? pane : {}),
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
          if(p.x<0. && N.y>.45)c*=1.-.49*seam;
          float contact=min(abs(p.x),abs(p.z+5.55));
          c*=mix(vec3(.62,.69,.83),vec3(1.),smoothstep(.0,.18,contact));
          if(p.x>0. && p.z<0.) c*=.82+.2*smoothstep(.0,.2,fract(-p.z/.26));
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
  const {L}=s, w=L.lane, b=batch(), material=finish();
  opening(root,L);
  const sky=mesh(root,new T.PlaneGeometry(48,32),new T.ShaderMaterial({...pane,
    vertexShader:`varying vec3 ray;
      void main(){ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      void main(){
        vec3 u=normalize(ray);
        vec3 c=mix(vec3(.99,.94,.77),vec3(.068,.52,.99),smoothstep(-.4,.25,u.y));
        c+=.16*pow(max(0.,dot(u,normalize(vec3(-.48,.35,-1.)))),12.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}),0,0,-9);
  sky.name='Summer sky';
  b.box(0xd8d1c5,L.leftPitCenterX,-drop-.12,-far/2,L.pitWidth,.24,far);
  const end=L.landing.near;
  for(const g of L.steps){
    b.box(0xdad4c9,w/2,g.y-.21,-g.near-tread/2,w,.42,tread);
    b.box(0xf9efdb,w/2,g.y-.009,-g.far+.012,w,.023,.027,1,.004);
    b.box(0x9e8d7b,w/2,g.y-.003,-g.far+.037,w,.008,.007,1);
    b.box(0xf0dec2,0,(g.y+.18-drop)/2,-g.near-tread/2,.042,g.y+.18+drop,tread);
    b.box(0xffefd2,0,g.y+.179,-g.near-tread/2,.057,.023,tread,1,.005);
  }
  b.box(0xdbd7c9,w/2,L.landing.y-.175,-(end+far)/2,w,.35,far-end);
  b.box(0x8b9e67,w/2,L.landing.y-.005,-far+.389,w,.012,.778,5);
  b.box(0xeddabd,0,-drop+.39,-(end+far)/2,.042,.78,far-end);
  for(const x of [railX,w-railX]){
    const run=end-railStart, fall=railY(railStart)-railY(end), mid=(end+railStart)/2;
    const slope=Math.atan2(run,fall),length=Math.hypot(run,fall);
    for(const dy of [0,-.31]){
      b.pin(0xd2e6ed,x,railY(mid)+dy,-mid,.027,length,3,slope);
      for(const d of [railStart,end]) b.ball(0xd2e6ed,x,railY(d)+dy,-d,.028,3);
    }
    for(let i=0;i<=16;i+=4){
      const d=i?i*tread:railStart;
      const foot=L.steps[i||1]?.y??L.landing.y, height=railY(d)-foot;
      b.pin(0xbacfd5,x,foot+height/2,-d,.021,height);
      b.pin(0x788c8f,x,foot+.011,-d,.042,.022);
    }
  }
  // Paired treads share one dressed stone course and a pale coping.
  b.box(0xedd7b1,-L.pitWidth-.06,-drop+.58,-far/2,.12,1.16,far);
  for(let i=0;i<16;i+=2){
    const g=L.steps[i], top=g.y+.24, d=g.near+tread;
    b.box(0xe5cdb0,w+1.5,top-.48,-d,3,.96,2*tread);
    b.box(0xffebcd,w+.094,top+.021,-d,.20,.046,2*tread,1,.006);
    b.box(0xb2997c,w+.102,top+.002,-d,.014,.006,2*tread);
  }
  b.box(0xe5cdb0,w+1.5,L.landing.y-.077,-(end+far)/2,3,.54,far-end);
  b.box(0xffebcd,w+.094,L.landing.y+.211,-(end+far)/2,.2,.04,far-end,1,.006);
  b.box(0xecd4b6,0,-2.38,-far-.09,16,3.24,.18);
  b.box(0xffedc9,0,-.73,-far-.09,16,.08,.25,1,.012);
  for(let i=-12;i<=12;i++){
    const x=i*.48;
    b.box(0xdfbe9c,x,-1.81,-far-.002,.018,2.04,.014);
    if(i%4===0)b.box(0xffdec1,x,-1.85,-far-.01,.156,2.32,.19,1,.01);
    for(let j=0;j<3;j++){
      const h=.23+.09*Math.sin(i*7+j);
      b.add(new T.IcosahedronGeometry(h,0),[0x66784c,0x879a60,0xadc180][j],
        x+j*.14,-.6+.12*Math.sin(i)+j*.06,-far-.5,5);
    }
  }
  b.finish(court,material).name='Terrazzo stair and court';
  const spikes=batch();
  spikes.box(0xba642c,0,-.032,0,L.boardWidth,.063,1.56,2,.014);
  for(let i=-7;i<=7;i++) for(let j=-7;j<=7;j++)
    spikes.add(new T.ConeGeometry(.028,.125,8),0xd6e9fa,i*L.boardWidth/16,.062,j*.102,3);
  const board=spikes.finish(court,material);
  board.name='Nail board';
  board.position.set(L.leftPitCenterX,-drop+.064,-aim);
  return ()=>{
    board.visible=s.pitTarget==='nails';
    board.position.y=-drop+.064-.2*(1-s.pop);
  };
}
