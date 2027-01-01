import {
  DoubleSide, BufferGeometry, Color, CylinderGeometry, EqualStencilFunc, ExtrudeGeometry,
  Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshBasicMaterial,
  ShaderMaterial, Shape, SphereGeometry, TorusGeometry, Vector2,
} from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const tau=Math.PI*2, cream=0xfff6df, ink=0x142350, gold=0xffb922, coral=0xff3f36, aqua=0x17ded9;
export const stencil = { stencilWrite:true, stencilRef:0x80, stencilFunc:EqualStencilFunc, stencilWriteMask:0 };
export const finish = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
export function group(parent,x=0,y=0,z=0) {
  const g=new Group(); parent.add(g); g.position.set(x,y,z); return g;
}
export function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const m=new Mesh(geo,mat); parent.add(m); m.position.set(x,y,z); return m;
}
export function lit(color,inside=false) {
  return new MeshBasicMaterial({color,...(inside?stencil:{})});
}

// Diffuse vinyl with a warm key, cool bounce and a narrow white edge.
// No lights or camera changes. The view vector is per eye, even in stereo.
export function ceramic(inside=false, map=null, swim=null, crossing=null) {
  return new ShaderMaterial({
    vertexColors:true, ...(inside?stencil:{}),
    side:DoubleSide, forceSinglePass:true,
    uniforms:{ ...crossing, skin:{value:map}, motion:swim??{value:0} },
    defines:{ ...(crossing?{CROSSING:1}:{}), ...(map?{PAINTED:1}:{}), ...(swim?{FISH:1}:{}) },
    vertexShader:`
      varying vec3 paint,N,V; varying vec2 coord;
      #ifdef CROSSING
        uniform mat4 glassInverse;
        varying vec3 atGlass,eye;
      #endif
      uniform float motion;
      void main(){
        vec3 pos=position;
        coord=uv;
        #ifdef FISH
          float tail=smoothstep(.0,.106,-pos.x);
          pos.z+=tail*.023*sin(motion+pos.x*35.);
        #endif
        #ifdef CROSSING
          atGlass=(glassInverse*modelMatrix*vec4(pos,1.)).xyz;
          eye=(glassInverse*vec4(cameraPosition,1.)).xyz;
        #endif
        vec4 p=modelViewMatrix*vec4(pos,1.);
        N=normalMatrix*normal; V=-p.xyz; paint=color;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 paint,N,V; varying vec2 coord;
      #ifdef CROSSING
        varying vec3 atGlass,eye;
        uniform vec2 halfPane;
      #endif
      uniform sampler2D skin;
      void main(){
        #ifdef CROSSING
          if(atGlass.z<0.){
            vec2 hit=mix(eye.xy,atGlass.xy,eye.z/max(.0001,eye.z-atGlass.z));
            if(eye.z<=0.||any(greaterThan(abs(hit),halfPane))) discard;
          }
        #endif
        vec3 n=normalize(N), v=normalize(V);
        if(dot(n,v)<0.)n=-n;
        vec3 tint=paint;
        #ifdef PAINTED
          tint*=texture2D(skin,coord).rgb;
        #endif
        #ifdef GOLDEN
          float sun=max(tint.r,max(tint.g,tint.b));
          tint=mix(tint,vec3(1.,.59,.016)*sun,.91);
        #endif
        vec3 key=normalize(mat3(viewMatrix)*vec3(-.45,.8,.55));
        float k=dot(n,key);
        float rim=pow(1.-max(0.,dot(n,v)),3.);
        vec3 light=mix(vec3(.47,.51,.70),vec3(1.26,1.18,1.05),smoothstep(-.54,.96,k));
        float shine=pow(max(0.,dot(n,normalize(key+v))),38.);
        gl_FragColor=vec4(tint*light+rim*vec3(.26,.49,.54)+.215*shine,1.);
        ${finish}
      }`,
  });
}
export function rounded(w,h,d,r,s=1) { return new RoundedBoxGeometry(w,h,d,s,r); }
export const oval=(w,h,d,n=14)=>new SphereGeometry(1,n,Math.max(6,n/2|0)).scale(w,h,d);
export const ring=(r,b,n=24)=>new TorusGeometry(r,b,6,n);
export const disc=(r,d,n=24)=>new CylinderGeometry(r,r,d,n).rotateX(Math.PI/2);
export const lathe=(points,n=24)=>new LatheGeometry(points.map(([r,y])=>new Vector2(r,y)),n);
export function badge(r,d) {
  const path=new Shape();
  for(let i=0;i<10;i++){
    const a=(.25+i/10)*tau,s=i%2?r*.53:r;
    path[i?'lineTo':'moveTo'](s*Math.cos(a),s*Math.sin(a));
  }
  path.closePath();
  return new ExtrudeGeometry(path,{depth:d,bevelSize:d*.33,bevelThickness:d*.33,bevelSegments:1});
}

// Bake a whole moving part into one indexed mesh, keeping just paint and normals.
export function paint() {
  const parts=[];
  function add(geo,tint,x=0,y=0,z=0,roll=0) {
    if(roll)geo.rotateZ(roll);
    geo.translate(x,y,z);
    geo.deleteAttribute('uv');
    const c=new Color(tint),p=geo.attributes.position;
    const attr=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)c.toArray(attr,i*3);
    geo.setAttribute('color',new Float32BufferAttribute(attr,3));
    parts.push(geo.index?geo:mergeVertices(geo));
  }
  function build(){
    if(!parts.length)return new BufferGeometry();
    const g=mergeGeometries(parts); parts.length=0;
    return g;
  }
  return {add,build,at(parent,mat,x,y,z){return mesh(parent,build(),mat,x,y,z);}};
}
