import { DoubleSide, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { Sculpt } from './sculpt.js';
import { worlds } from './circuit.js';

// Bake each miniature into one coloured mesh. The surface channel holds
// an animation group so a flock never costs one draw per bird.
const up=new Vector3(0,1,.7).normalize();
function facet(b,a,c,d,color,id){
  const k=b.xyz.length/3;
  for(const p of [a,c,d])b.vertex(new Vector3(...p),up,color,id,0,0);
  b.indices.push(k,k+1,k+2);
}
function orchard(b){
  const bark=0x653550,petal=[0xdb5277,0xff8a80,0xffbd83];
  b.oval([-.87,-.97,.02],[.63,.32,.34],0x633655);
  b.oval([-.88,-.76,.02],[.55,.13,.37],0xc85665);
  b.sweep([[-.89,-.83,0,.2],[-.46,-.51,0,.122],[-1,.06,0,.061],[-.69,.52,0,.024]],bark);
  for(let j=0;j<5;j++){
    const x=[-1.07,-.57,-.96,-.43,-.73][j],y=[-.13,.07,.25,.37,.55][j];
    b.sweep([[-.78,y-.35,0,.054],[-.8,y-.11,0,.053],[x,y-.18,0,.035],[x,y,0,.02]],bark);
    for(let k=0;k<5;k++){
      const u=(k-2)*.071;
      b.oval([x+u,y-.06*Math.abs(k-2),.08*Math.sin(k)],[.122,.095,.098],petal[(k+j)%3],0,[0,0,-u*2],8);
    }
  }
  for(let j=0;j<14;j++){
    const x=-1+(j*5%13)*.053,y=-.12+(j*7%11)*.061,z=.13+.03*(j%3),id=10+j;
    const tip=[x,y+.083,z],base=[x,y-.09,z],mid=[x+.018,y,z+.028];
    for(const sign of [-1,1]){
      const edge=[x+sign*.052,y+.022,z];
      facet(b,tip,edge,mid,sign===1?0xffda7e:0xff4961,id);
      facet(b,base,edge,mid,sign===1?0xff8250:0xfff0ad,id);
    }
    b.sweep([[x,y-.09,z,.006],[x+.04,y-.12,z,.005],[x-.04,y-.16,z,.004],
      [x-.03,y-.2,z,.001]],0xffda7e,id,4,5);
  }
}

function gorge(b){
  for(let i=0;i<2;i++){
    const x=.71+i*.28;
    b.oval([x,-.46,-.1],[.28,1.01+i*.12,.31],0x244569);
    b.oval([x,.48+i*.12,-.1],[.27,.148,.29],0x32948e);
    for(let j=0;j<5;j++){
      const u=x-.125+j*.039;
      b.sweep([[u,.5+i*.12,.11,.041],[u-.1,.44,.28,.037],[u+.035,-.37,.23,.035],
        [u-.046,-.81,.31,.06]],j%2?0x44ddea:0xa4f4ff,2);
    }
  }
  for(let j=0;j<13;j++){
    const a=j*Math.PI/12,x=-.7+.38*Math.cos(a),y=-.76+.81*Math.sin(a);
    b.oval([x,y,.13],[.109,.149,.17],j%2?0x347684:0x225377,0,[0,0,a*.6],7);
    if(j>2 && j<10)b.oval([x,y-.16,.27],[.028,.067,.038],0x73dcff,30+j);
  }
  for(let j=0;j<18;j++){
    b.oval([.51+j*.04,-.81+.074*Math.sin(j*4),.34],[.073,.094,.07],0x84dfe5,2,[0,0,0],7);
  }
}

function kilns(b){
  for(let j=0;j<5;j++){
    const x=[-.96,-.67,.4,.94,.73][j],y=[.29,-.29,-.51,.46,.01][j],z=j*.09;
    const rock=j%2?0xd66948:0xa33838;
    b.sweep([[x,-1.34,z,.247],[x,-.68,z,.185],[x,y-.15,z,.092],[x,y,z,.107]],rock,0,10,6);
    for(const k of [0,1,2]){
      b.oval([x,y-.11*k,z],[.139,.046,.138],k===2?0x723145:0xffac50);
    }
    b.oval([x,y+.02,z+.02],[.115,.033,.115],0xffed81,3);
    b.oval([x,y-.39,z+.149],[.049,.098,.036],0xff8e37,3);
  }
  for(let j=0;j<10;j++){
    const x=.71+.044*Math.sin(j*8),y=.04,z=.59+.024*j;
    facet(b,[x-.095,y,z],[x+.042,y+.012,z],[x+.042,y-.012,z],0xd64d48,50+j);
    for(const d of [-1,1]){
      facet(b,[x-.072,y+.05*d,z],[x+.026,y,z+.035],[x+.035,y+.087*d,z],
        d===1?0xffe69a:0xff8760,50+j);
    }
  }
}

function sound(b){
  for(let i=0;i<17;i++){
    const x=(i%2?1:-1)*(.54+.072*(i%8)),y=-.93+.17*Math.sin(i);
    b.oval([x,y,0],[.15,.42,.16],i%2?0x306594:0x463a80,0,[0,0,x*.42],6);
    b.oval([x,y+.24,.04],[.081,.125,.077],0x85dedb,0,[0,0,x*.42],6);
  }
  // A broad, undulating manta, inlaid with a line of luminous spots.
  const cyan=0x61faeb;
  b.oval([0,0,0],[.115,.17,.079],cyan,70);
  b.sweep([[0,-.08,0,.028],[0,-.24,0,.017],[.17,-.33,0,.01],[.23,-.58,0,0]],cyan,70);
  for(const d of [-1,1]){
    const a=[0,.143,0],w=[.407*d,.079,-.03],tip=[.147*d,-.138,.012],base=[0,-.12,0];
    const bow=[.18*d,.116,.075],knee=[.23*d,.012,.031];
    facet(b,a,bow,knee,0x88d7ff,70);facet(b,knee,bow,w,cyan,70);
    facet(b,knee,tip,w,0x658cfe,70);facet(b,knee,a,tip,0x618fee,70);
    facet(b,a,base,tip,cyan,70);
    b.oval([d*.086,.063,.081],[.018,.024,.014],0x293454,70);
    b.sweep([[d*.054,.102,0,.018],[d*.115,.183,0,.038],
      [d*.032,.211,0,.028],[d*.058,.246,0,.003]],cyan,70,5,6);
    for(let j=2;j<5;j++)b.oval([d*(.046+j*.059),.079-.012*j,.079],
      [.012,.012,.012],0xffffff,70,[0,0,0],6);
  }
}

export function landmarks(parent,uniforms,windowTest){
  const wake={value:-1};
  const material=new ShaderMaterial({
    ...windowTest,side:DoubleSide,vertexColors:true,uniforms:{...uniforms,wake},
    vertexShader:`
      attribute vec3 surface;
      uniform float clock,wake;
      varying vec3 ink;
      void main(){
        vec3 p=position;
        float id=surface.z;
        float shine=0.;
        if(id==2.){
          shine=.19*pow(.5+.5*sin(p.y*24.+clock*9.+p.x*10.),3.);
        }else if(id==3.){
          shine=.29+.15*sin(clock*6.+p.x);
        }else if(id>=10. && id<30.){
          float t=smoothstep(0.,2.1,wake-.058*(id-10.));
          p.xy+=t*vec2(.48+.24*sin(clock*1.8+id),.56+.23*cos(id*1.3));
          p.y-=.09*(1.-t);
          shine=.36*t;
        }else if(id>=30. && id<50.){
          float t=max(0.,wake-.115*(id-33.));
          p.y-=.20*sin(t*4.)*exp(-t*2.);
          shine=3.1*exp(-4.*abs(wake-.115*(id-33.)));
        }else if(id>=50. && id<70.){
          float t=max(0.,wake-.128*(id-50.));
          float u=smoothstep(.0,.22,t);
          p.xy=mix(vec2(.71,.05),p.xy,u);
          p.x-=.83*t;
          p.y+=.27*t+u*(.15*sin(t*5.+id)+.037*sin(t*15.+id)*sign(position.y-.04));
          shine=.47;
        }else if(id==70.){
          float t=smoothstep(0.,3.2,wake);
          p.y+=.19*sin(clock*3.1+abs(p.x)*6.)*abs(p.x)*2.3;
          p.xy+=vec2(.65-1.67*t,-.54+.92*sin(t*3.14)+.045*sin(clock*1.7));
          shine=.27;
        }
        ink=color*(.49+.46*max(0.,dot(normal,normalize(vec3(-.4,.8,.43))))+shine);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 ink;
      void main(){
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  });
  const places=[orchard,gorge,kilns,sound].map((build,i)=>{
    const b=new Sculpt();build(b);
    const m=b.mesh(parent,material);
    m.name=worlds[i];m.renderOrder=3;m.frustumCulled=false;
    return m;
  });
  let start=Infinity;
  return s=>{
    if(s.events.includes('landmark'))start=s.time;
    if(s.rush.active || s.run.phase==='ready')start=Infinity;
    wake.value=Math.max(-1,s.time-start);
    for(let i=0;i<4;i++)places[i].visible=i===s.sky && !s.rush.active;
    // Keep even the nearest branches behind the deep bank and follow-through.
    const m=places[s.sky],d=9,glass=uniforms.aperture.value.z;
    const k=d/(s.launch.z-glass), a=uniforms.aperture.value;
    m.position.set(-k*s.launch.x,-k*s.launch.y,glass-d)
      .addScaledVector(uniforms.directionOfTravel.value,s.push);
    m.scale.set((1+k)*a.x,(1+k)*a.y,.78);
  };
}
