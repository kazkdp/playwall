import {
  Mesh, MeshBasicMaterial, Object3D, ShaderMaterial, PlaneGeometry,
  InstancedMesh, OctahedronGeometry, Color, Vector3,
} from '@iwsdk/core';
import { vertex, finish } from './sugar.js';
import { candy, mint, gold, cherry, cream, plum, sweets } from './candy.js';
import { ferris, express, bounceHouse } from './midway.js';
import { total, capacity } from './rides.js';
import { clamp } from './play.js';

function lagoon(root,uniforms) {
  const sky=new Mesh(new PlaneGeometry(240,240),new ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:`
      varying vec3 p;
      uniform float night,time;
      void main() {
        vec2 q=p.xy;
        float h=smoothstep(-1.2,3.55,q.y);
        vec3 day=mix(vec3(1.,.72,.55),vec3(1.,.5,.68),smoothstep(-1.1,.48,q.y));
        day=mix(day,vec3(.26,.47,.97),smoothstep(-.35,3.2,q.y));
        vec3 c=mix(day,mix(vec3(.63,.23,.64),vec3(.085,.061,.315),h),night);
        vec2 cell=q*2.29;
        vec2 tile=floor(cell);
        float seed=fract(sin(dot(tile,vec2(13.634,73.49)))*1428.387);
        vec2 star=abs(fract(cell)-.17-.61*vec2(seed,fract(seed*67.)));
        float d=min(star.x+star.y*.34,star.y+star.x*.34);
        c+=smoothstep(.34,.91,seed)*(.9+.4*sin(2.*time+seed*27.))
          *(1.-smoothstep(.0,.054,d))*(.42+.58*night);
        vec2 moon=q-vec2(-.72,1.94);
        float r=length(moon);
        c+=vec3(1.,.98,.65)*(.26*exp(-2.31*r)+.95*(1.-smoothstep(.397,.41,r)));
        ${finish}
      }`,
  }));
  sky.position.z=-11;
  root.add(sky);
  const water=new Mesh(new PlaneGeometry(100,11).rotateX(-Math.PI/2),new ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:`
      varying vec3 p;
      uniform float night,time;
      void main() {
        float w=sin(p.z*19.+time*1.5+sin(p.x*4.))*sin(p.z*13.-time+p.x*6.);
        float x=p.x+.124*w;
        vec3 c=mix(vec3(.13,.79,.84),vec3(.18,.25,.67),night);
        c=mix(c,vec3(.35,.23,.68),.7*smoothstep(0.,3.,-p.z));
        c+=vec3(.63,.53,.2)*(.27+w*.19)*pow(abs(cos(x*5.)),9.);
        c+=vec3(.43,.44,.49)*smoothstep(.74,1.,w);
        c+=vec3(.074,.032,.173)*w;
        ${finish}
      }`,
  }));
  water.position.set(0,-.91,-5.51);
  // Continue the cutaway below the waterline. The surface and the
  // submerged face meet at the exact near edge, even when looking down.
  const deep=new Mesh(new PlaneGeometry(100,40),new ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:`
      varying vec3 p;
      uniform float night,time;
      void main(){
        float y=-20.+p.y;
        float wave=.036*sin(p.x*5.+time*.62)+.017*cos(p.x*13.-time);
        float glow=exp(y*3.);
        vec3 c=mix(vec3(.14,.05,.32),vec3(.055,.56,.75),glow);
        c+=vec3(.08,.23,.29)*exp(-abs(y+wave+.042)*32.);
        c+=vec3(.04,.047,.069)*sin(p.x*6.+y*3.+sin(p.x*3.-time*.36))*glow;
        vec2 q=vec2(p.x*3.,y*2.8-time*.29);
        vec2 tile=floor(q);
        float seed=fract(sin(dot(tile,vec2(1.13,82.71)))*230.46);
        float d=length(fract(q)-vec2(.16+.68*seed,.46));
        c+=vec3(.11,.21,.26)*(1.-smoothstep(.0,.016,abs(d-.085*seed)))*(.2+glow);
        c*=1.-.39*night;
        ${finish}
      }`,
  }));
  deep.position.set(0,-20.91,-.01);
  root.add(water,deep);
}

// Layered, wide scenery for close-up views from the edge of the window.
function skyline(root,model) {
  model(root,({ball,drum,rod,bulb})=>{
    for(let i=-9;i<=9;i++) {
      const x=i*1.81;
      ball(x,-1.7,-8,1.97,1.89+.49*Math.cos(i*1.7),1.36,0xa263cb);
      ball(x+.54,-1.34,-5.5,1.4,1.38+.27*Math.cos(i*2.9),1.21,0x6d49b0);
      if(i%2) {
        for(let j=-2;j<=2;j++) ball(x+j*.45,1.25+.58*Math.sin(i)+.214*(j%2),-7,.7,.327+.14*Math.cos(j*1.2),.48,0xffd6ca,0,9);
      }
    }
    for(let i=-9;i<=9;i++) {
      const x=i*.92,z=-3.82+.32*Math.sin(i*3.5),h=.187+.163*Math.cos(i*2.19);
      ball(x,-.63,z,.86,.5,.95,0x286eba);
      if(i%3===0) {
        // Striped circus tents with little glowing doorways.
        drum(x,-.108,z,.346,.414,.54,cream);
        drum(x,.31,z,.025,.485,.36,cherry);
        drum(x,.29,z,.205,.318,.08,cream);
        bulb(x,.517,z,.048,gold,-1);
        ball(x,-.043,z+.361,.105,.189,.055,plum);
        ball(x,-.06,z+.384,.079,.145,.044,gold,-1);
      }
      for(let j=0;j<2;j++) {
        const u=x+(j?.325:-.32),v=h+j*.175;
        rod(u,-.34,z+.394,u,v,z+.394,.043,plum);
        ball(u,v,z+.394,.211,.294,.196,j ? 0xf660a6 : mint,0,10);
        bulb(u-.066,v+.127,z+.54,.041,cream);
      }
    }
    for(const sign of [-1,1]) {
      for(let j=0;j<6;j++) {
        const x=(j*.355+2.593)*sign,y=-.53+.524*Math.sin(j*.825),z=-.51-j*.253;
        ball(x,y-.18,z,.374,.45,.333,j%2 ? 0x298dca : mint);
        rod(x,y,z,x,y+.64,z,.031,cream);
        ball(x,y+.64,z,.179,.228,.174,sweets[j]);
        drum(x,y+.628,z,.183,.185,.038,cream);
      }
    }
  });
  const balloon=model(root,({ball,drum,rod,bulb})=>{
    for(let i=0;i<10;i++){
      const a=i*.2*Math.PI;
      ball(.21*Math.cos(a),0,.21*Math.sin(a),.165,.405,.165,i%2 ? cherry : cream);
    }
    drum(0,-.346,0,.244,.109,.175,gold);
    for(const sign of [-1,1]) rod(sign*.096,-.412,0,sign*.077,-.587,0,.014,plum);
    drum(0,-.614,0,.124,.093,.11,0x9b445b);
    bulb(0,-.568,.086,.037,cream);
  });
  return t=>{
    balloon.position.set(1.42*Math.sin(t*.177+.39),1.355+.137*Math.sin(.72*t),-4.4);
    balloon.rotation.z=.09*Math.sin(t*.79);
  };
}

function fireworks(root) {
  const count=4, rays=19, tail=3;
  const sparks=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial({toneMapped:false}),count*rays*tail);
  sparks.frustumCulled=false;
  root.add(sparks);
  const dot=new Object3D(), color=new Color();
  function draw(s) {
    sparks.visible=s.fire>0;
    if(!sparks.visible) return;
    const finale=s.screen==='celebrate', time=(finale?4.3:1.5)-s.fire;
    let n=0;
    for(let i=0;i<count;i++) {
      if (!finale && i>=2) break;
      const a=time-i*.24, id=Math.floor(a/1.18);
      if(a<0) continue;
      const cx=finale ? [-2.46,.86,-.79,2.55][i] : [-1.63,0,1.69][s.last]+(i-.5)*.82;
      const cy=(finale ? [1.12,1.45,1.08,1.18][i] : 1.32)+.123*Math.cos(id*9);
      color.setHex([0xff5687,0xffd54c,0x41ffe8,0xe991ff][(i+id)%4]);
      for(let j=0;j<rays;j++) {
        const angle=j*2*Math.PI/rays+.27*id;
        for(let k=0;k<tail;k++) {
          const u=(a%1.18)-k*.054;
          if(u<0 || u>1) continue;
          const r=(1-(1-u)**3)*(j%2 ? .674 : .464);
          dot.position.set(cx+Math.cos(angle)*r,cy+r*Math.sin(angle)-.33*u*u,-2.44+Math.cos(5*j)*r);
          dot.scale.setScalar(.044*(1-u)*(1-.22*k));
          dot.updateMatrix();
          sparks.setMatrixAt(n,dot.matrix);
          sparks.setColorAt(n++,k===0 ? white : color);
        }
      }
    }
    sparks.count=n;
    sparks.instanceMatrix.needsUpdate=true;
    if(n) sparks.instanceColor.needsUpdate=true;
  }
  const white=new Color(0xfff5bf);
  draw.dispose=()=>sparks.dispose();
  return draw;
}

export function park(root) {
  const uniforms={lit:{value:new Vector3()},night:{value:0},time:{value:0}};
  const model=candy(uniforms);
  lagoon(root,uniforms);
  const scenery=skyline(root,model),wheel=ferris(root,model),train=express(root,model);
  const castle=bounceHouse(root,model),fire=fireworks(root);
  function update(t,s) {
    const dt=t-uniforms.time.value, ease=1-Math.exp(-dt*3.1);
    uniforms.time.value=t;
    const night=clamp((s.filled/total-.24)*1.33);
    uniforms.night.value+=(night-uniforms.night.value)*ease;
    const lit=uniforms.lit.value;
    for(let i=0;i<3;i++) {
      const ratio=s.rows[i].filter(Boolean).length/capacity[i];
      lit.setComponent(i,lit.getComponent(i)+(ratio-lit.getComponent(i))*ease);
    }
    wheel(s.clock);
    train(s.clock);
    scenery(t);
    castle(s);
    fire(s);
  }
  update.dispose=fire.dispose;
  return update;
}
