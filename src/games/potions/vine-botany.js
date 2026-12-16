// The room growth shares one indexed mesh. Each blade begins inside the
// parent stem. Its stalk, fold and point inherit the same growth and load.
import { Vector3 } from 'three';

const {sin,cos,abs,PI}=Math, tau=2*PI;
const mature=[0x4e9045,0x378058,0x619838,0x35734a,0x729b38,0x408552];
const young=[0x8eb640,0x77b85b,0x94ba50];

// Widths from stalk to point. The two shoulders of the ivy have little
// swept-back lobes. Younger shoots carry narrower, simpler blades.
const ivy=[.019,.026,.30,.39,.275,.29,.156,.075,0];
const heart=[.017,.021,.254,.36,.35,.292,.197,.084,0];
const willow=[.024,.027,.155,.217,.192,.105,0];
const filament=[.42,.997,1.073,1.126];

export function botany(surface,vertex,grotto=false) {
  function leaf(base,dir,size,delay,wind,seed,small=false) {
    const shape=small ? willow : seed%3===0 ? ivy : heart;
    const palette=small ? young : mature;
    const hue=palette[seed%palette.length];
    const cross=new Vector3(-dir.y,dir.x,0);
    if(cross.lengthSq()<.001) cross.set(0,-dir.z,dir.y);
    cross.normalize().applyAxisAngle(dir,.94*sin(seed*2.17));
    const normal=new Vector3().crossVectors(dir,cross);
    const arc=.19+.062*cos(seed*1.82), curl=.24*sin(seed*.82);
    const tip=new Vector3(), p=new Vector3();
    surface(small?2:4,shape.length-1,(u,t)=>{
      const s=2*u-1, edge=abs(s), row=Math.round(t*(shape.length-1));
      const lobe=shape===ivy ? (row===3?.137:row===5?.064:0) : row===2?.076:0;
      const arch=sin(PI*t), width=shape[row]*(1+s*.089*sin(seed+t*4));
      const twist=arch*(arc-.113*edge+curl*s*(t-.24))
        +(grotto ? .045*(1-edge)*arch+.059*edge*arch*sin(15*t+seed) : 0);
      const bend=.10*sin(seed*3.7)*arch*t;
      p.copy(base).addScaledVector(dir,size*(t-lobe*edge))
        .addScaledVector(cross,size*(s*width+bend))
        .addScaledVector(normal,size*twist);
      p.y-=size*(.14+.078*cos(seed))*t*t;
      if(t===1 && s===0) tip.copy(p);
      const fold=.95+.19*s*cos(seed)+.11*s*cross.y+.16*(1-edge);
      const light=(.32+.61*t+.12*arch)*fold;
      vertex(p,base,hue,light,delay,small?.062:.079,wind,0,s,t);
    },true);
    return tip;
  }

  // A finer, tapering hook grows opposite a blade. Spiral in a plane
  // that turns with the shoot, then lift the end out of that plane.
  function curl(base,dir,size,delay,wind,seed) {
    const up=new Vector3(-dir.y,dir.x,0).normalize();
    const normal=new Vector3().crossVectors(dir,up);
    const p=new Vector3();
    surface(3,24,(u,t)=>{
      const a=2.63*PI*t, radius=.32-.25*t;
      const x=.50*(1-(1-t)**5)+radius*sin(a), y=.32-radius*cos(a);
      const r=.032*(1-.93*t), edge=cos(tau*u)*r;
      p.copy(base).addScaledVector(dir,size*(x-edge*sin(a)))
        .addScaledVector(up,size*(y+edge*cos(a)))
        .addScaledVector(normal,size*(.21*t*sin(seed)+r*sin(tau*u)));
      vertex(p,base,0x8fb747,.44+.53*t+.18*sin(tau*u),delay,.078,wind);
    });
  }

  function bell(base,size,delay,wind,seed,sleeping=false) {
    const phase=seed*2.4, tilt=.22*sin(phase);
    const violet=seed%3===1;
    const outer=violet?0x7554cd:0xc71a65, lip=violet?0xd9acff:0xff799d;
    const inner=violet?0x5731a2:0x941156;
    // Below -5 the shader can tuck the blossom into a bud. Both skirts
    // and the three pollen tips close with the same hinge at the branch.
    const p=new Vector3();
    function point(a,r,y,colour,light,glow,u=0,t=-1) {
      p.set(tilt*y*y+r*cos(a),-y,.16*y+r*sin(a)).multiplyScalar(size).add(base);
      vertex(p,base,colour,light,delay,.086,wind,glow,sleeping?0:u,sleeping?-5-y:grotto && t>=0?-2-t:-1);
    }
    // Green stalk, rolled shoulder and five slender sepals.
    surface(10,3,(u,t)=>{
      const a=tau*u+phase, lobe=cos(tau*5*u);
      const rad=.005+.21*t*t+.061*sin(t*PI);
      point(a,rad,t*(.29+.09*lobe*t),t===1?0x98bc53:0x497631,.52+.36*t+.13*lobe,0);
    });
    // Curled fuchsia skirt. Each lobe reflexes away from the inner cup.
    surface(20,4,(u,t)=>{
      const a=tau*u+phase, fold=cos(tau*5*u);
      const r=.085+.255*sin(t*2.16)+.14*t**4+.061*t*fold;
      const y=.15+.65*t+t*t*(.11*fold-.055*t+.038*sin(a));
      const roll=grotto ? t*t*(.048*fold+.033*sin(phase+2*a)) : 0;
      point(a+.12*t,r+roll,y-.73*roll,t===1?lip:outer,.57+.43*t+.21*fold,.028+.073*t,u,t);
    });
    surface(10,3,(u,t)=>{
      const a=tau*u+phase+PI/5, fold=cos(tau*5*u);
      const r=.123+.16*sin(2.3*t)+.036*t*fold;
      point(a,r,.25+.668*t+.061*t*fold,t===1?lip:inner,.44+.54*t+.12*fold,.045+.29*t,u,t);
    });
    for(let i=0;i<3;i++) {
      const a=phase+tau*i/3;
      surface(3,3,(u,t)=>{
        const y=filament[Math.round(3*t)]+.06*cos(a)*t;
        const r=size*(t===2/3?.061:t===1?.012:.016);
        // Slender filaments flare into a grain of pollen at the end.
        const spread=.12*t;
        p.set(tilt*y*y+spread*cos(a),-y,.16*y+spread*sin(a)).multiplyScalar(size).add(base);
        p.x+=r*cos(tau*u);
        p.z+=r*sin(tau*u);
        vertex(p,base,t>.5?0xffb642:0xffed9c,1.04,delay,.086,wind,.64,1,sleeping?-5-y:-1);
      });
    }
  }
  return {leaf,curl,bell};
}

// Across the blade s=-1..1, from stalk to tip t=0..1. Let secondary
// veins fade before the spacing falls below a pixel in either eye.
export const BLADE = /* glsl */ `
  vec3 bladeColour(vec3 c,vec2 uv,float frost) {
    float s=abs(uv.x), t=uv.y;
    float width=max(.012,fwidth(uv.x));
    float arch=sin(3.14159*t);
    float rib=(1.-smoothstep(.012,.043+width,s))*(1.-.78*t)*min(1.,.105/width);
    float sweep=t*5.2-(.55+.61*t)*s+.19*s*s+.09*uv.x;
    float d=abs(fract(sweep)-.5), footprint=fwidth(sweep);
    float veins=(1.-smoothstep(.0,.056+.42*footprint,d))*
        (1.-smoothstep(.12,.49,footprint))*(1.-s)*arch;
    float edge=smoothstep(.78,.99,s)*arch;
    float sheen=.061*sin(11.*uv.x+18.*t)+.043*cos(25.*t-6.*uv.x);
    // Soft shadow on the downhill side of each vein, then the pale
    // margin. Keep very small, grazing blades free of fine highlights.
    float trough=smoothstep(.06,.34,d)*(1.-smoothstep(.12,.52,footprint));
    c*=.87+sheen+.17*arch-.105*trough;
    c+=vec3(.042,.046,.014)*smoothstep(.47,.96,s)*arch;
    c+=vec3(.19,.195,.043)*(rib+.55*veins+.38*edge);
    #ifdef GROTTO
      // Branch off the side veins. Taper the finer structure out
      // before it degenerates into headset shimmer.
      float fork=fract(sweep-.5)*2.-1.;
      float lace=abs(fract(s*4.6+.28*fork*fork+2.2*t)-.5);
      float fine=(1.-smoothstep(.015,.083,lace))*(1.-smoothstep(.09,.29,footprint));
      float nap=sin(51.*t+21.*uv.x)*cos(31.*t-32.*uv.x);
      c*=.91+.06*nap*(1.-smoothstep(.12,.45,footprint))+.11*arch;
      c+=vec3(.047,.058,.01)*fine*arch*(1.-s);
      c+=vec3(.085,.070,.009)*(edge*.61+.29*veins)*t;
    #endif
    if(!gl_FrontFacing) c=c*vec3(.78,.94,.91)+vec3(.009,.017,.008);
    return mix(c,vec3(.50,.89,1.),frost*(.054+.28*edge+.105*(veins+rib)));
  }
`;
