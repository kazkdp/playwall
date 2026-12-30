import * as T from 'three';
import { vertexSpace, fragmentSpace } from './portals.js';
import { sculpt, tau } from './geometry.js';
import { clamp } from './placement.js';

export function tackle(root, shared) {
  const kit=new T.Group();
  root.add(kit);
  const material=new T.ShaderMaterial({
    uniforms:shared,vertexColors:true,side:T.DoubleSide,
    vertexShader:vertexSpace+`
      varying vec3 paint,eyeN,view;
      varying float trim;
      attribute vec2 joint;
      void main(){
        paint=color;
        eyeN=normalMatrix*normal;
        view=-(modelViewMatrix*vec4(position,1.)).xyz;
        trim=joint.x;
        projectPoint(position);
      }`,
    fragmentShader:fragmentSpace+`
      varying vec3 paint,eyeN,view;
      varying float trim;
      void main(){
        aperture(1.);
        vec3 N=normalize(eyeN),V=normalize(view);
        if(dot(N,V)<0.)N=-N;
        vec3 H=normalize(V+vec3(-.54,.71,.41));
        vec3 c=paint;
        if(trim>.5){
          float light=max(0.,dot(N,vec3(-.34,.77,.52)));
          c*=.46+.81*light;
          c+=vec3(.98,.92,.82)*pow(max(0.,dot(N,H)),46.);
          c+=vec3(.15,.32,.37)*pow(1.-max(0.,dot(N,V)),3.);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const float=sculpt();
  const shape=[[.001,-.046,0x915327],[.012,-.042,0xffd87e],[.021,-.036,0xffe7b8],
    [.031,-.022,0xfff4d1],[.036,-.008,0xfffeed],[.0365,-.005,0x381c22],
    [.037,-.004,0xe7841d],[.037,.0005,0xffed94],[.036,.003,0x8e131a],
    [.036,.006,0xee2023],[.034,.017,0xff2618],[.027,.028,0xff3d29],
    [.019,.036,0xef1c0e],[.012,.04,0x991928],[.011,.043,0xffc34e],
    [.008,.046,0xffef9f],[.005,.047,0x8a4311],[.005,.065,0xe19734]];
  float.patch(shape.length-1,24,(u,v)=>{
    const [r,y,c]=shape[Math.round(u*(shape.length-1))];
    return [r*Math.cos(tau*v),y,r*Math.sin(tau*v),c,u,v,1];
  },true);
  float.oval(0,.067,0,.008,.009,.008,0xffed74,1);
  const bob=new T.Mesh(float.finish(),material);
  const bead=sculpt();
  bead.oval(0,0,0,.013,.013,.013,0xffb136,1,8,14);
  bead.oval(0,-.011,0,.007,.005,.007,0xffed92,1,5,9);
  const pearl=new T.Mesh(bead.finish(),material);
  const cord=sculpt();
  cord.patch(20,6,(u,v)=>[0,u,v,v<.5?0xfff9da:0xd0842d],true);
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
