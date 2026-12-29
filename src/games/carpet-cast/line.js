import * as T from 'three';
import { vertexSpace, fragmentSpace } from './portals.js';
import { sculpt, tau } from './geometry.js';
import { clamp } from './placement.js';

export function tackle(root, shared) {
  const kit=new T.Group();
  root.add(kit);
  const material=new T.ShaderMaterial({
    uniforms:{...shared,basin:{value:1}},vertexColors:true,side:T.DoubleSide,
    vertexShader:vertexSpace+`
      varying vec3 paint;
      void main(){
        paint=color*(.82+.33*dot(normal,vec3(.4,.77,.4)));
        projectPoint(position);
      }`,
    fragmentShader:fragmentSpace+`
      varying vec3 paint;
      void main(){
        aperture();
        gl_FragColor=vec4(paint,1.);
        #include <colorspace_fragment>
      }`,
  });
  const float=sculpt();
  float.patch(16,20,(u,v)=>{
    const a=Math.PI*u,r=.037*Math.sin(a);
    return [r*Math.cos(tau*v),-.044*Math.cos(a),r*Math.sin(tau*v),
      u<.45?0xfff4cf:u<.51?0x993938:u<.56?0xffd972:0xff3029];
  },true);
  float.oval(0,.05,0,.007,.021,.007,0xffac28);
  float.oval(0,.069,0,.009,.009,.009,0xfff9a4);
  const bob=new T.Mesh(float.finish(),material);
  const pearl=new T.Mesh(new T.SphereGeometry(.013,10,7),new T.MeshBasicMaterial({color:0xffdf77}));
  const cord=sculpt();
  cord.patch(20,6,(u,v)=>[0,u,v,v<.5?0xfff7c6:0xe9ab50],true);
  const rope=new T.Mesh(cord.finish(),material);
  rope.frustumCulled=false;
  const pos=rope.geometry.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  kit.add(rope,bob,pearl);
  const via=new T.Vector3(),p=new T.Vector3(),end=new T.Vector3(),dir=new T.Vector3();
  const right=new T.Vector3(),cross=new T.Vector3(),axis=new T.Vector3(1,0,0);
  return (hand,lure,hole,t,tight,hidden,visible)=>{
    kit.visible=visible;
    if(!visible)return;
    const a=pearl.position.copy(hand.anchor);
    a.y=Math.max(a.y-.023,hole.y+.06);
    bob.visible=!hidden;
    bob.position.copy(lure);
    end.copy(lure); if(!hidden) end.y+=.065;
    via.lerpVectors(a,end,clamp((a.y-hole.y)/Math.max(.001,a.y-end.y)));
    if(end.y<hole.y){
      const f=Math.min(1,hole.r*.82/Math.max(.001,Math.hypot(via.x-hole.x,via.z-hole.z)));
      via.x=hole.x+(via.x-hole.x)*f;
      via.z=hole.z+(via.z-hole.z)*f;
    } else via.lerpVectors(a,end,.5);
    for(let i=0;i<=20;i++){
      const l=i<10?a:via,r=i<10?via:end,u=i<10?i/10:(i-10)/10;
      p.lerpVectors(l,r,u);
      p.x+=Math.sin(Math.PI*u)*(tight?.005*Math.sin(t*29+u*4):.016*Math.cos(t*2));
      p.y-=Math.sin(Math.PI*u)*(tight?.001:Math.min(.045,Math.abs(l.y-r.y)*.19));
      dir.subVectors(r,l).normalize();
      right.crossVectors(dir,axis).normalize(); cross.crossVectors(dir,right);
      for(let j=0;j<6;j++){
        const c=.0027*Math.cos(tau*j/6),s=.0027*Math.sin(tau*j/6);
        pos.setXYZ(i*6+j,p.x+right.x*c+cross.x*s,p.y+right.y*c+cross.y*s,p.z+right.z*c+cross.z*s);
      }
    }
    pos.needsUpdate=true;
  };
}
