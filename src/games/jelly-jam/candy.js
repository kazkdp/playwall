import {
  BoxGeometry, CylinderGeometry, Float32BufferAttribute, Mesh, Quaternion, ShaderMaterial,
  SphereGeometry, TorusGeometry, Vector3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish } from './sugar.js';

export const cream=0xffefc6, gold=0xffad30, plum=0x592479, cherry=0xff386e, mint=0x15dfce;
export const sweets=[cherry,0xff8b22,0xc257ff,mint,0xffce31,0x3485ff];

// Bake colours into each articulated piece. A gondola or the entire
// locomotive costs one draw even with its trim, bulbs and axles.
export function candy(uniforms) {
  const material=new ShaderMaterial({uniforms,vertexShader:`
    attribute vec4 enamel;
    varying vec3 paint,N,V;
    varying float lamp;
    uniform vec3 lit;
    void main() {
      vec4 mv=modelViewMatrix*vec4(position,1.);
      V=-mv.xyz;
      N=normalMatrix*normal;
      paint=enamel.rgb;
      float k=enamel.a;
      float level=k<2. ? lit.x : k<3. ? lit.y : lit.z;
      lamp=k<0. ? 1. : k<1. ? 0. : smoothstep(fract(k)-.14,fract(k)+.03,level);
      gl_Position=projectionMatrix*mv;
    }`,fragmentShader:`
    varying vec3 paint,N,V;
    varying float lamp;
    uniform float night;
    void main() {
      vec3 n=normalize(N), v=normalize(V);
      vec3 l=vec3(-.416,.768,.484);
      float d=dot(l,n);
      float rim=pow(1.-max(0.,dot(n,v)),3.);
      float glint=pow(max(0.,dot(n,normalize(v+l))),25.);
      vec3 c=paint*(.77+.29*d)+vec3(.055,.005,.089);
      c+=vec3(.52,.46,.36)*glint+vec3(.21,.14,.22)*rim;
      c+=vec3(.097,.031,.015)*max(0.,-n.y);
      c*=mix(vec3(1.),vec3(.61,.61,.88),night);
      c+=night*vec3(.06,.10,.14)*max(0.,n.y);
      c=mix(c,paint*1.14+vec3(.14,.12,.1)+.3*n.z,lamp);
      ${finish}
    }`});
  return (parent,build)=>{
    const parts=[];
    function add(g,x,y,z,color,light=0) {
      const n=g.attributes.position.count, data=new Float32Array(n*4);
      const red=(color>>16)/255, green=(color>>8&255)/255, blue=(color&255)/255;
      for(let i=0;i<data.length;i+=4) {
        data[i]=red;data[i+1]=green;data[i+2]=blue;data[i+3]=light;
      }
      g.deleteAttribute('uv');
      g.setAttribute('enamel',new Float32BufferAttribute(data,4));
      parts.push(g.translate(x,y,z));
    }
    function ball(x,y,z,w,h,d,c,k=0,n=12) {
      add(new SphereGeometry(1,n,Math.ceil(n*.64)).scale(w,h,d),x,y,z,c,k);
    }
    function bulb(x,y,z,r,c=cream,k=-1) {
      ball(x,y,z,r,r,r,c,k,7);
    }
    function drum(x,y,z,top,bottom,h,c,k=0,n=16) {
      add(new CylinderGeometry(top,bottom,h,n),x,y,z,c,k);
    }
    function rod(x,y,z,u,v,w,r,c,k=0,n=8) {
      const axis=new Vector3(u-x,v-y,w-z);
      const g=new CylinderGeometry(r,r,axis.length(),n);
      g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.normalize()));
      add(g,(x+u)/2,(y+v)/2,(z+w)/2,c,k);
    }
    function hoop(x,y,z,r,tube,c,k=0,n=44) {
      add(new TorusGeometry(r,tube,7,n),x,y,z,c,k);
    }
    function box(x,y,z,w,h,d,c,k=0) {
      add(new BoxGeometry(w,h,d),x,y,z,c,k);
    }
    build({ball,bulb,drum,rod,hoop,box});
    const mesh=new Mesh(mergeGeometries(parts),material);
    parent.add(mesh);
    return mesh;
  };
}
