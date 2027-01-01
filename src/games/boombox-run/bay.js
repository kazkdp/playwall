import {
  AlwaysStencilFunc, ReplaceStencilOp, MeshBasicMaterial, Shape, ShapeGeometry, ShaderMaterial,
  CylinderGeometry, ConeGeometry, PlaneGeometry, SphereGeometry, BackSide, TubeGeometry,
  CatmullRomCurve3, Vector3,
} from '@iwsdk/core';
import { paint, oval, mesh, group, gold, coral, cream, ink, stencil, finish, tau, lit } from './toys.js';

import { smooth, cues } from './score.js';

// The aperture lives on the stationary glass. Scenery moves only behind it.
export function aperture(root,w,h) {
  const a=w*.5-.005,b=h*.5-.005,r=Math.min(a,b)*.13;
  const path=new Shape();
  path.moveTo(a-r,b);path.lineTo(-a+r,b);path.quadraticCurveTo(-a,b,-a,b-r);
  path.lineTo(-a,-b+r);path.quadraticCurveTo(-a,-b,-a+r,-b);
  path.lineTo(a-r,-b);path.quadraticCurveTo(a,-b,a,-b+r);
  path.lineTo(a,b-r);path.quadraticCurveTo(a,b,a-r,b);
  const m=mesh(root,new ShapeGeometry(path,6),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:128,stencilFunc:AlwaysStencilFunc,
    stencilFail:ReplaceStencilOp,stencilZFail:ReplaceStencilOp,stencilZPass:ReplaceStencilOp,
  }));
  m.renderOrder=-90;
  // Narrow lacquer trim with a brass pinstripe and a string of signal flags.
  const trim=paint();
  const points=path.getPoints(6).map(p=>new Vector3(p.x,p.y,0));points.pop();
  const edge=new CatmullRomCurve3(points,true,'centripetal');
  trim.add(new TubeGeometry(edge,104,.012,7,true),ink);
  trim.add(new TubeGeometry(edge,104,.0035,5,true),gold,0,0,.011);
  for(const side of [-1,1]){
    const cord=new CatmullRomCurve3([new Vector3(a*side,b*.67,.006),new Vector3(a*.74*side,b*.79,.008),new Vector3(a*.59*side,b,.008)]);
    trim.add(new TubeGeometry(cord,12,.003,5),cream);
    for(let i=0;i<5;i++){
      const p=cord.getPointAt((i+.6)/5);
      trim.add(new ConeGeometry(a*.047,a*.079,3).rotateX(Math.PI).scale(1,1,.19),
        [coral,cream,0x00d8e2,gold,coral][i],p.x,p.y-a*.037,p.z,side*(.24+i*.06));
    }
  }
  trim.at(root,new MeshBasicMaterial({vertexColors:true}));
}

function sea(world,time,calm,ripple,sunset) {
  const g=new PlaneGeometry(45,28,80,72).rotateX(-Math.PI/2).translate(0,0,-14);
  mesh(world,g,new ShaderMaterial({
    ...stencil,
    uniforms:{t:time,calm,ripple,sunset},
    vertexShader:`
      uniform float t,calm;
      varying vec3 P;
      void main(){
        vec3 p=position;
        p.y=.013*sin(10.*p.x+3.*p.z+t*2.)+.018*sin(9.*p.z+t*1.6);
        p.y*=1.-calm;
        P=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float t,calm,sunset;
      uniform vec3 ripple;
      varying vec3 P;
      void main(){
        float d=-P.z;
        vec2 q=P.xz*vec2(8.,26.);
        float f=sin(q.x+sin(q.y*.45+t)+t*.8)*sin(q.y-t)+.54*sin(2.*q.x+q.y+t*2.);
        vec3 c=mix(vec3(.016,.75,.69),vec3(.007,.22,.64),smoothstep(0.,5.,d));
        c=mix(c,vec3(.176,.16,.64),.66*sunset);
        f*=1.-.945*calm;
        c+=.046*sin(8.*d+q.x*.32+t)*(1.-calm);
        c+=.079*smoothstep(.1,.25,f);
        c=mix(c,vec3(.57,1.,1.),smoothstep(1.06,1.14,f));
        float nearBoat=length((P.xz-vec2(-.1,-.38))*vec2(1.8,4.));
        c*=.64+.36*smoothstep(.6,.9,nearBoat);
        c+=.36*(1.-smoothstep(.015,.082,abs(nearBoat-.99+.04*f)));
        float r=length(P.xz-vec2(ripple.x,0.));
        float edge=abs(r-ripple.y*2.3);
        float wave=1.-smoothstep(.014,.058,edge);
        wave+=.6*(1.-smoothstep(.008,.035,abs(edge-.117)));
        c+=vec3(1.,1.,.45)*wave*ripple.z*(1.-smoothstep(.65,1.,ripple.y));
        c=mix(c,vec3(.19,.76,.92),smoothstep(5.,20.,d));
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`
  }),0,-.245,0);
}

export function bay(world,inside,time) {
  const ripple={value:new Vector3()},calm={value:0},sunset={value:0};
  // Sun, layered blue sky and broad rays, at depth so both eyes share the vista.
  mesh(world,new SphereGeometry(35,32,16),new ShaderMaterial({
    ...stencil,side:BackSide,uniforms:{sunset},
    vertexShader:`
      varying vec3 P;
      void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}
    `,
    fragmentShader:`
      uniform float sunset;
      varying vec3 P;
      void main(){
        vec3 dir=normalize(P);
        float h=smoothstep(-.023,.25,dir.y);
        vec3 c=mix(vec3(.83,.965,.93),vec3(.008,.49,.985),pow(h,.46));
        c=mix(c,mix(vec3(1.,.36,.135),vec3(.19,.055,.49),h),sunset);
        vec2 q=dir.xy-vec2(-.404,.055-.05*sunset);
        float d=length(q);
        c+=vec3(.23,.10,0.)*(1.-smoothstep(0.,.29,d));
        c+=.037*smoothstep(-.04,.04,sin(16.*atan(q.y,q.x)))*(1.-smoothstep(.09,.48,d));
        c=mix(c,vec3(1.,.86,.27),1.-smoothstep(.052,.053,d));
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
  }));
  sea(world,time,calm,ripple,sunset);
  const scene=paint();
  for(let j=0;j<12;j++){
    const x=(j-5.5)*1.54,y=.56+.23*Math.sin(j*2.3);
    for(let i=0;i<5;i++){
      const r=.17+.22*Math.sin(i*Math.PI/4);
      scene.add(oval(r*1.45,r*.6,r,10),0xffffff,x+.32*(i-2),y+r*.28,-9.6);
    }
  }
  for(let i=0;i<18;i++){
    const h=.28+.64*(.5+.5*Math.sin(i*4));
    scene.add(new ConeGeometry(1.3,h,7),i%2?0x46b4c7:0x2b9cad,(i-9)*1.34,h/2-.27,-10);
  }
  // Headlands, palms and a striped lighthouse.
  for(const side of [-1,1]){
    const x=side*2.13,z=-3.25;
    scene.add(oval(1.03,.14,.67),0xffd995,x,-.22,z);
    for(let i=0;i<7;i++)scene.add(oval(.265,.154,.24,10),i%2?0x1abc81:0x57d842,x-.71+i*.23,-.112+.079*Math.sin(i*7),z-.11);
    const palm=x+side*.34;
    scene.add(new CylinderGeometry(.031,.06,.65,7),0xad652a,palm,-.006,z+.25,.17*side);
    for(let i=0;i<7;i++){
      const a=i*tau/7;
      scene.add(oval(.25,.041,.094,10).rotateZ(-.3).rotateY(a),i%2?0x88d725:0x14a961,
        palm-.055*side+.16*Math.cos(a),.274+.03*Math.sin(a),z+.25-.159*Math.sin(a));
    }
    if(side<0){
      const l=x+.33;
      for(let i=0;i<5;i++)scene.add(new CylinderGeometry(.146-.012*(i+1),.146-.012*i,.103,12),i%2?coral:cream,l,-.08+i*.103,z+.21);
      scene.add(new CylinderGeometry(.116,.114,.037,12),ink,l,.407,z+.21);
      scene.add(new CylinderGeometry(.07,.07,.114,12),gold,l,.472,z+.21);
      scene.add(new ConeGeometry(.143,.117,12),coral,l,.581,z+.21);
    }
  }
  scene.at(world,inside);
  const deck=group(world,-.067,-.088,-.37);
  const boat=group(deck);
  const bulbs=lit(0x67fff6,true);
  for(let j=0;j<13;j++)scene.add(oval(.012,.012,.012,8),cream,(j-6)*.064,.018,.118);
  scene.at(deck,bulbs);
  return {deck,boat,update(t,state,act,b){
    const time=state.time,kick=Math.max(act.kicks[0],act.kicks[1]);
    calm.value=smooth((time-cues.calmStart)/1.2)*(1-smooth((time-cues.turnUp)/1.6));
    sunset.value=smooth((time-94)/5)*(1-smooth((time-cues.turnUp)/4));
    ripple.value.set(.11*act.drumSide,act.travel,act.wavePower);
    bulbs.color.setHex(state.powered?gold:0x67fff6).multiplyScalar(.58+kick+state.charge*(.66+.49*Math.cos(b*tau)));
    const bob=1-calm.value;
    deck.position.y=-.088+.011*Math.sin(t*2)*bob+.018*kick;
    deck.rotation.z=.023*Math.sin(t*1.5)*bob+.035*kick*act.drumSide;
    deck.rotation.x=.017*Math.cos(t*1.8)*bob;
  }};
}
