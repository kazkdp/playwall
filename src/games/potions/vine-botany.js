// The room growth shares one indexed mesh. Each blade begins inside the
// parent stem. Its stalk, fold and point inherit the same growth and load.
import { Vector3 } from 'three';

const {sin,cos,abs,PI}=Math, tau=2*PI;
const young=[0xa0be42,0x83b94f,0xb9ca51];

// Widths from stalk to point. The two shoulders of the ivy have little
// swept-back lobes. Younger shoots carry narrower, simpler blades.
const spear=[.012,.147,.224,.205,.112,0];
const lobes=[.012,.236,.403,.285,.36,.227,.151,.082,0];
const cordate=[.013,.258,.38,.387,.329,.232,.122,0];
const ivyColours=[0x548e32,0x18654b,0x75a132,0x1c5834,0x749529,0x34783c,0x49862d];
const filament=[.42,.997,1.073,1.126];

export function botany(surface,vertex) {
  // A short, curved petiole emerges radially from the parent ring. The
  // blade starts at its last collar, sharing the same hinge and load.
  function leaf(base,dir,size,delay,wind,seed,small=false) {
    const youngShoot=small || size<.038;
    const narrow=youngShoot || seed%11===5;
    const lobed=!narrow && (seed%3===0 || seed%5===2);
    const outline=narrow ? spear : lobed ? lobes : cordate;
    const hue=youngShoot ? young[seed%young.length] :
      seed%31===8 ? 0xc39836 : ivyColours[seed%ivyColours.length];
    const cross=new Vector3(dir.y,-dir.x,0);
    if(cross.lengthSq()<.001) cross.set(0,dir.z,-dir.y);
    cross.normalize().applyAxisAngle(dir,.82*sin(seed*2.17));
    const normal=new Vector3().crossVectors(cross,dir);
    const phase=sin(1.82*seed),bias=cos(seed*3.21);
    const stalk=.15+.029*bias, width=1.04+.125*sin(seed*1.74);
    const folded=new Vector3();
    const tip=new Vector3(),p=new Vector3();
    const heel=base.clone().addScaledVector(dir,size*stalk)
      .addScaledVector(normal,size*.044).addScaledVector(cross,size*.036*phase);
    const span=youngShoot?.057:.079;
    surface(3,size>.09 && !youngShoot?2:1,(u,t)=>{
      const a=tau*u+phase;
      const radius=size*(.028-.011*t+.007*sin(PI*t));
      p.lerpVectors(base,heel,t).addScaledVector(cross,radius*cos(a))
        .addScaledVector(normal,radius*sin(a)-size*.022*sin(PI*t));
      vertex(p,base,youngShoot?0x9bb544:0x739141,.38+.28*t+.14*sin(a),
        delay,span,wind,0,u,-4);
    },false,true);
    // Shoulder notches sweep back past the heel on older blades. A
    // raised central rib rolls through the cup into a hooked, off-axis tip.
    const rows=outline.length-1;
    // Keep five columns on the large, cupped silhouettes. A central
    // ridge suffices on the small blades and pays for the lateral shoots.
    surface(narrow || size<.094 ? 2 : 4,rows,(u,t)=>{
      const s=u*2-1,edge=abs(s),i=Math.round(t*rows);
      const arch=sin(PI*t),point=t*t*t*t;
      const back=lobed ? (i===2?.18:i===4?.068:0) :
        narrow ? 0 : i===1?.115:i===2?.091:0;
      const blade=outline[i]*width*(1+s*.088*sin(seed+5*t));
      const curl=.19+.06*phase;
      const twist=(.16*bias+.13*sin(4*t+seed))*s*(t-.21);
      const cup=.074*(1-edge)-.161*edge+.128*s*s*s*s;
      const flute=.039*sin(14*t+seed)*edge;
      const ridge=arch*(curl+cup+twist+flute)-point*(.07+.104*bias);
      p.copy(heel)
        .addScaledVector(dir,size*((1-stalk)*t-edge*back*(1+s*.15*bias)))
        .addScaledVector(cross,size*(s*blade+.052*phase*arch+.087*bias*point))
        .addScaledVector(normal,size*ridge);
      p.y-=size*(.116+.082*phase)*t*t;
      if(t===1 && s===0) tip.copy(p);
      const light=(.23+.65*t+.25*arch)*(1+.24*s*phase+.23*s*cross.y+.15*(1-edge));
      // Store the displacement to a folded spear in local millimetres.
      // The heel never moves off the petiole. Both margins wrap around
      // the midrib and meet at the same curled point in every pose.
      folded.copy(heel).addScaledVector(dir,size*(.72*t-.17*point))
        .addScaledVector(cross,size*(.19*s*blade+.048*phase*arch))
        .addScaledVector(normal,size*(.19*edge*blade+.066*arch+.23*point)).sub(p);
      vertex(p,base,hue,light,delay,span,wind,0,s,t,folded);
    },true);
    return tip;
  }

  // A finer, tapering hook grows opposite a blade. Spiral in a plane
  // that turns with the shoot, then lift the end out of that plane.
  function curl(base,dir,size,delay,wind,seed) {
    const up=new Vector3(-dir.y,dir.x,0).normalize();
    const normal=new Vector3().crossVectors(dir,up);
    const p=new Vector3();
    surface(3,16,(u,t)=>{
      const a=2.63*PI*t, radius=.32-.25*t;
      const x=.50*(1-(1-t)**5)+radius*sin(a), y=.32-radius*cos(a);
      const r=.032*(1-.93*t), edge=cos(tau*u)*r;
      p.copy(base).addScaledVector(dir,size*(x-edge*sin(a)))
        .addScaledVector(up,size*(y+edge*cos(a)))
        .addScaledVector(normal,size*(.21*t*sin(seed)+r*sin(tau*u)));
      vertex(p,base,0x8fb747,.44+.53*t+.18*sin(tau*u),delay,.078,wind);
    },false,true);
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
      vertex(p,base,colour,light,delay,.086,wind,glow,sleeping?0:u,sleeping?-5-y:t>=0?-2-t:-1);
    }
    // Green stalk, rolled shoulder and five slender sepals.
    surface(10,3,(u,t)=>{
      const a=tau*u+phase, lobe=cos(tau*5*u);
      const rad=.005+.21*t*t+.061*sin(t*PI);
      point(a,rad,t*(.29+.09*lobe*t),t===1?0x98bc53:0x497631,.52+.36*t+.13*lobe,0);
    },false,true);
    // Curled fuchsia skirt. Each lobe reflexes away from the inner cup.
    surface(sleeping?15:20,4,(u,t)=>{
      const a=tau*u+phase, fold=cos(tau*5*u);
      const r=.085+.255*sin(t*2.16)+.14*t**4+.061*t*fold;
      const y=.15+.65*t+t*t*(.11*fold-.055*t+.038*sin(a));
      const roll=t*t*(.048*fold+.033*sin(phase+2*a));
      point(a+.12*t,r+roll,y-.73*roll,t===1?lip:outer,.57+.43*t+.21*fold,.028+.073*t,u,t);
    },false,sleeping);
    surface(10,2,(u,t)=>{
      const a=tau*u+phase+PI/5, fold=cos(tau*5*u);
      const r=.123+.16*sin(2.3*t)+.036*t*fold;
      point(a,r,.25+.668*t+.061*t*fold,t===1?lip:inner,.44+.54*t+.12*fold,.045+.29*t,u,t);
    },false,true);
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
      },false,true);
    }
  }
  // A short fork starts inside a collar. Keep the shared parent hinge
  // through growth, weight and recoil, including when a leaf unfolds.
  function spray(base,dir,length,delay,wind,seed,plant) {
    const side=new Vector3(dir.y,-dir.x,0).normalize();
    const up=new Vector3().crossVectors(side,dir);
    const centre=new Vector3(),p=new Vector3();
    const bow=sin(2.7*seed)*.18;
    surface(3,6,(u,t)=>{
      centre.copy(base).addScaledVector(dir,length*t)
        .addScaledVector(side,length*bow*sin(PI*t));
      centre.y+=length*(.12*sin(PI*t)-.15*t*t);
      const a=tau*u,r=length*(.041-.026*t);
      p.copy(centre).addScaledVector(side,r*cos(a)).addScaledVector(up,r*sin(a));
      vertex(p,centre,0x648133,.57+.25*cos(a)+.31*t,delay+.027*t,.014,wind,0,u,-7-t);
    },false,true);
    const tip=centre.clone();
    for(const s of [-1,1]) {
      const blade=dir.clone().addScaledVector(side,s*1.44);
      blade.y-=.38;
      plant.leaf(tip,blade.normalize(),length*(1.09+.15*s),delay+.042+.011*s,wind,seed+5+s,s<0);
    }
    plant.leaf(tip,dir,length*.8,delay+.056,wind,seed+8,true);
  }

  // The first dose grows the main route. Later doses open this spur.
  // Delays are in units of fill. Reserve the parent length first, then
  // size every daughter at its own attachment using the room limits.
  function spur(base,axis,length,wind,seed,plant) {
    const lateral=new Vector3(-axis.z,0,axis.x).normalize();
    const normal=new Vector3().crossVectors(axis,lateral);
    const direction=turn=>axis.clone().applyAxisAngle(normal,turn);
    const size=Math.min(.093,.95*length);
    plant.leaf(base,direction(1.05),size,1.12,wind,seed+7);
    plant.leaf(base,direction(-1.16),.83*size,1.53,wind,seed+8);
    const centre=new Vector3(),p=new Vector3();
    const arc=sin(seed*2.1)*.21;
    surface(4,8,(u,t)=>{
      centre.copy(base).addScaledVector(axis,length*t)
        .addScaledVector(lateral,length*arc*sin(t*PI))
        .addScaledVector(normal,.12*length*t*t);
      const a=tau*u,r=length*(.049-.031*t);
      p.copy(centre).addScaledVector(lateral,r*cos(a)).addScaledVector(normal,r*sin(a));
      vertex(p,centre,0x71973b,.67+.22*sin(a),2.04+t*.57,.14,wind,0,u,-7-t);
    });
    const tip=centre.clone();
    plant.leaf(tip,direction(.31),size*.64,2.78,wind,seed+6,true);
    plant.curl(tip,direction(-.87),size*1.1,3.26,wind,seed);
    plant.leaf(tip,direction(1.19),size,4.15,wind,seed+2);
    plant.leaf(tip,direction(-1.59),size*.85,4.42,wind,seed+3);
    plant.leaf(tip,direction(.66),size*.76,4.68,wind,seed+5,true);
    plant.bell(tip,.63*size,5.24,wind,seed,true);
    // The sixth-dose bud opens on the seventh. A last pair of bracts
    // frames it as the mature fruit gains weight.
    plant.leaf(tip,direction(2.16),.68*size,7.14,wind,seed+9,true);
    plant.leaf(tip,direction(-2.42),.54*size,7.44,wind,seed+10,true);
  }
  return {leaf,curl,bell,spray,spur};
}

// Across the blade s=-1..1, from stalk to tip t=0..1. Let secondary
// veins fade before the spacing falls below a pixel in either eye.
export const BLADE = /* glsl */ `
  flat in vec3 bladeSun;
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
    sheen*=1.-smoothstep(.06,.32,width);
    c*=.87+sheen+.17*arch-.105*trough;
    c+=vec3(.042,.046,.014)*smoothstep(.47,.96,s)*arch;
    c+=vec3(.19,.195,.043)*(rib+.55*veins+.38*edge);
    // Branch off the side veins. Taper the finer structure out
    // before it degenerates into headset shimmer.
    float fork=fract(sweep-.5)*2.-1.;
    float lace=abs(fract(s*4.6+.28*fork*fork+2.2*t)-.5);
    float fine=(1.-smoothstep(.015,.083,lace))*(1.-smoothstep(.09,.29,footprint));
    float nap=sin(51.*t+21.*uv.x)*cos(31.*t-32.*uv.x);
    c*=.91+.06*nap*(1.-smoothstep(.12,.45,footprint))+.11*arch;
    c+=vec3(.047,.058,.01)*fine*arch*(1.-s);
    c+=vec3(.085,.070,.009)*(edge*.61+.29*veins)*t;
    // The visible geometric normal follows the curl and the flutter.
    // World up is independent of the head tilt and of triangle winding.
    vec3 face=cross(dFdx(toFragment),dFdy(toFragment));
    face*=inversesqrt(max(1.e-22,dot(face,face)));
    vec3 worldFace=face*mat3(viewMatrix);
    float up=worldFace.y;
    float sky=smoothstep(-.48,.82,up);
    float grazing=1.-abs(dot(face,normalize(toFragment)));
    vec3 sun=bladeSun;
    vec3 viewer=normalize(-toFragment)*mat3(viewMatrix);
    float wax=max(0.,dot(worldFace,normalize(sun+viewer)));
    float through=max(0.,-dot(worldFace,sun));
    float detail=1.-smoothstep(.08,.46,width);
    c*=mix(vec3(.69,.84,.95),vec3(1.13,1.08,.92),sky)*(.73+.27*smoothstep(.0,.29,t));
    c+=vec3(.047,.07,.027)*edge*(.31+.69*grazing)*detail;
    float gloss=wax*wax;
    gloss*=gloss;
    c+=vec3(.115,.104,.048)*gloss*gloss*sky*arch*detail;
    // Light filtering through the thin edge and capillaries is
    // strongest when looking up into the sunlit side of a fan.
    c+=vec3(.12,.136,.017)*through*(.64*edge+.29*veins+.26*rib+.15*arch)*detail;
    c+=vec3(.004,.015,.019)*(1.-sky)*arch;
    return mix(c,vec3(.50,.89,1.),frost*(.054+.28*edge+.105*(veins+rib)));
  }
`;
