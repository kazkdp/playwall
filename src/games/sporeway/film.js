import { CircleGeometry,Color,DoubleSide,Mesh,ShaderMaterial,Vector2 } from 'three';
import { ease } from './layout.js';

// Colours behind the glass in landscape.maps order. Move the two soft
// silhouettes on the CPU. Only the little disc pays for the interference.
const tints=[
  [0x65ede5,0xff9ca2,0x6796fa],[0xffdc71,0xff8834,0xffefc0],
  [0xb7acff,0x776bff,0x7aeacb],[0xffefaa,0xfffbf5,0x85cd83],
  [0xffb750,0xf3635a,0x92cb79],[0x8aeeff,0x69ecac,0xad8cff],
].map(row=>row.map(c=>new Color(c)));
const radius=.173;
export function film(root){
  const first=new Vector2(),second=new Vector2(),touch=new Vector2();
  const u={first:{value:first},second:{value:second},touch:{value:touch},tint:{value:tints[0]},
    time:{value:0},amount:{value:0},wake:{value:0},since:{value:0}};
  const material=new ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 p;
      uniform vec2 first,second,touch;
      uniform vec3 tint[3];
      uniform float amount,time,wake,since;
      void main(){
        float r=length(p);
        float wave=sin(55.*r-1.7*time+sin(28.*p.x+19.*p.y+time));
        float edge=1.-smoothstep(.111,.161,r);
        float a=1.-smoothstep(.0,.109,length(p-first));
        float b=1.-smoothstep(.0,.078,length(p-second));
        float d=length(p-touch)-since*.36;
        float ring=(1.-smoothstep(.0,.68,since))*exp(-4800.*d*d);
        vec3 c=mix(mix(tint[0],tint[1],a*wake),tint[2],b*wake);
        gl_FragColor=vec4(c+.13*wave+.48*ring,
          edge*(amount*(.28+.083*wave+.38*(a+b)*wake)+.46*ring));
        #include <colorspace_fragment>
      }`
  });
  const patch=new Mesh(new CircleGeometry(radius,32),material);
  patch.name='Door film';root.add(patch);
  return s=>{
    patch.visible=s.arrived>0&&!s.reveal&&s.phase!=='open'&&s.phase!=='next';
    if(!patch.visible)return;
    const l=s.layout,t=s.world.time;
    patch.position.set(l.x,l.y+.103,l.depth-.001);
    first.set(.111*Math.cos(t*.68),.110*Math.sin(t*.57));
    second.set(.115*Math.sin(t*.59),.092*Math.cos(t*.84));
    touch.set(s.ripplePoint.x-l.x,s.ripplePoint.y-l.y-.103);
    u.tint.value=tints[s.world.map];u.time.value=t;u.since.value=t-s.rippleAt;
    u.amount.value=s.arrived/s.folk.length;u.wake.value=ease(u.amount.value*3-2);
  };
}
