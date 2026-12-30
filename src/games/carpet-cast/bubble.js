import * as T from 'three';
import { vertexSpace, fragmentSpace } from './portals.js';
import { ease } from './placement.js';

export function scoop(root,shared){
  const mode={value:0};
  // The hand and the scoop share a soap-film highlight and colour.
  const film=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...shared,mode},
    vertexShader:vertexSpace+`
      varying vec3 n,v;
      void main(){
        n=normalMatrix*normal;v=-(modelViewMatrix*vec4(position,1.)).xyz;
        projectPoint(position);
      }`,
    fragmentShader:fragmentSpace+`
      varying vec3 n,v;
      uniform float mode,time;
      void main(){
        aperture(1.);
        vec3 N=normalize(n);
        float edge=1.-max(0.,dot(N,normalize(v)));
        vec3 hue=.68+.32*cos(vec3(1.2,3.2,4.9)+edge*7.+N.y*3.+time);
        vec3 c=mix(vec3(.24,.94,1.),vec3(1.,.76,.19),mode);
        float sun=pow(max(0.,dot(N,normalize(vec3(-.36,.59,.71)))),68.);
        float rim=smoothstep(.53,.92,edge);
        gl_FragColor=vec4(c*.55+hue*.57+sun,.049+.58*edge*edge+.32*rim+sun);
      }`
  });
  const sphere=new T.SphereGeometry(1,28,16);
  const orb=new T.Mesh(sphere,film),pearl=new T.Mesh(sphere,film);
  const ring=new T.Mesh(new T.PlaneGeometry(2.8,2.8),new T.ShaderMaterial({
    uniforms:{...shared,mode},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q;
      void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;
      uniform float time,mode;
      void main(){
        float r=length(q);
        float d=abs(r-1.);
        float line=1.-smoothstep(.026,.065,d);
        float sweep=.5+.5*sin(6.*atan(q.y,q.x)+time*4.);
        float halo=1.-smoothstep(.02,.32,d);
        float ticks=1.-smoothstep(.016,.042,abs(r-1.16-.042*sin(time*5.)));
        vec3 c=mix(vec3(.04,.91,1.),vec3(1.,.64,.06),mode);
        gl_FragColor=vec4(c+.57*line*sweep,.45*halo+line+ticks*(.18+.71*mode)*sweep);
      }`
  }));
  ring.rotation.x=-Math.PI/2;
  // A rising pair of chevrons teaches a lift. They turn over after a
  // stroke to show that lowering the hand resets the bubble.
  const hint=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...shared,mode},
    vertexShader:`varying vec2 q;
      void main(){
        q=position.xy;
        vec4 p=modelViewMatrix[3];
        p.xy+=q*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 q;
      uniform float mode,time;
      void main(){
        float y=q.y*(2.*mode-1.)-.11*sin(6.*time);
        float d=abs(abs(y+.67*abs(q.x))-.12);
        float a=(1.-smoothstep(.05,.09,d))*(1.-smoothstep(.28,.38,abs(q.x)));
        gl_FragColor=vec4(mix(vec3(.34,1.,1.),vec3(1.,.87,.28),mode),a);
      }`
  }));
  const handHint=hint.clone();
  root.add(orb,ring,pearl,hint,handHint);
  ring.renderOrder=hint.renderOrder=handHint.renderOrder=6;
  orb.renderOrder=pearl.renderOrder=5;
  let spent=0;
  return ({state:s,hand,fish,carrying:f},dt)=>{
    const active=s.phase==='shallows'||s.phase==='reef'||s.phase==='whale';
    const shallow=s.phase==='shallows';
    const show=active&&hand.tracked&&!f&&s.visitorCount<2&&(!shallow||fish.some(b=>b.state==='pool'));
    const lit=s.ready!==null;
    shared.touch.value.set(s.ring.x,s.ring.z,s.radius,show&&hand.armed?1:0);
    mode.value=lit||f?1:0;
    pearl.visible=show;ring.visible=show;orb.visible=show||!!f;
    hint.visible=show&&(lit||!hand.armed);
    handHint.visible=shallow&&hint.visible;
    if(f){
      orb.position.copy(f.p);
      orb.scale.setScalar(f.mesh.scale.x*(.65+.16*ease((f.age-.54)*3.7)));
    }
    if(!show)return;
    spent=hand.armed?0:spent+dt;
    const r=s.radius;
    pearl.position.copy(hand.anchor);pearl.position.y+=.052;
    pearl.scale.setScalar(lit?.037:.026);
    handHint.position.copy(pearl.position);
    handHint.position.y+=lit?.084:-.097;
    handHint.scale.setScalar(.068);
    ring.position.copy(s.ring);
    ring.scale.setScalar(r*(hand.armed?1:.72));
    hint.scale.setScalar(Math.max(.096,1.37*r));
    // Leave the contact ring under the hand. The gold film hugs exactly
    // one youngster, even when two siblings are within the ring.
    const selected=shallow&&lit?fish[s.ready]:null;
    orb.position.copy(selected?selected.p:s.ring);
    hint.position.copy(orb.position);hint.position.y+=r*1.75+.04;
    if(selected){
      orb.scale.setScalar(Math.max(r,selected.mesh.scale.x*.63));
      return;
    }
    const scale=r*(hand.armed?1:1+.37*ease(spent*6));
    orb.scale.set(scale,scale*(lit?.93:.54),scale);
    orb.visible=spent<.18;
  };
}
