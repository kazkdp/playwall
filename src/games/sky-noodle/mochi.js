import { Group, Vector3 } from '@iwsdk/core';
import { Sculpt, enamel, GOLD, LIGHT, GLASS } from './sculpt.js';
import { clamp, crest, damp, ease } from './flight.js';
import { slipstream } from './wind.js';

const lilac=0xb397ff, iris=0x8060d9, violet=0x583b99, plum=0x321e50;
const cream=0xffedca, honey=0xffbb48, coral=0xff7492, peach=0xffac85, mint=0x79ffdc;

function joint(parent,x=0,y=0,z=0){
  const part=new Group();
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}

function face(parent,mat){
  const head=joint(parent),skin=new Sculpt(),eyes=new Sculpt();
  skin.oval([0,0,0],[1,.87,.83],lilac,0,[0,0,0],32);
  skin.oval([0,-.32,.51],[.76,.47,.38],cream,0,[0,0,0],24);
  skin.oval([0,-.25,.78],[.43,.24,.225],cream,0,[0,0,0],20);
  for(const side of [-1,1]){
    // Little swept ears, curled honey horns and pale freckles.
    const stroke=(points,c,finish=0,flat=1)=>skin.sweep(points.map(([x,...p])=>[side*x,...p]),c,finish,10,12,flat);
    stroke([[.68,.21,-.16,.15],[1.04,.29,-.2,.36],[1.28,.53,-.28,.26],[1.39,.76,-.46,.01]],iris,0,.54);
    stroke([[.82,.31,-.046,.05],[1.02,.35,-.025,.21],[1.2,.52,-.12,.13],[1.32,.68,-.32,.005]],coral,8,.4);
    stroke([[.49,.6,-.14,.23],[.71,.86,-.1,.21],[.74,1.08,-.36,.12],[.59,1.19,-.57,.014]],honey,GOLD);
    skin.oval([side*.53,.714,-.15],[.218,.09,.217],honey,GOLD,[0,0,-side*.4],16);
    skin.oval([side*.68,-.226,.594],[.184,.093,.045],coral,0,[0,side*.57,-side*.13],14);
    for(let j=0;j<3;j++)skin.oval([side*(.78+.068*j),.39-.122*j,.37-.041*j],
      [.049,.05,.043],cream);
    skin.oval([side*.142,-.208,.988],[.041,.026,.019],0x905165,0,[0,side*.19,-side*.4]);
    stroke([[0,-.378,.966,.017],[.07,-.451,.95,.02],[.18,-.43,.946,.016],[.225,-.361,.932,.009]],plum);
    // Eyes are one separate batch with the eyelid pivot at eye height.
    const x=side*.465,turn=[0,side*.39,0];
    eyes.oval([x,0,.692],[.257,.305,.127],plum,0,turn,22);
    eyes.oval([x,-.024,.716],[.234,.277,.125],0xfff8ed,0,turn,22);
    eyes.oval([x-.016*side,-.018,.758],[.206,.257,.125],0x193459,GLASS,turn,22);
    eyes.oval([x-.018*side,-.084,.789],[.164,.153,.098],0x20c7c2,GLASS,turn,18);
    eyes.oval([x-.007*side,.011,.817],[.164,.191,.094],0x211737,0,turn,20);
    eyes.oval([x-.061,.097,.889+side*.018],[.071,.077,.032],0xffffff,LIGHT);
    eyes.oval([x+.063,-.05,.895-side*.018],[.029,.03,.019],0xffffff,LIGHT);
    stroke([[.31,.442,.668,.006],[.386,.51,.663,.048],[.54,.48,.581,.048],[.619,.406,.546,.008]],violet);
  }
  // A little comet crest, legible from behind as well as in hover.
  for(let i=0;i<4;i++){
    const a=.5+i*.47, y=Math.cos(a),z=-Math.sin(a);
    skin.oval([0,y*.85,z*.8],[.168,.267-i*.024,.194],i%2?peach:coral,0,[.25-a,0,0],14);
  }
  skin.oval([0,.51,.662],[.099,.144,.049],mint,LIGHT,[-.58,0,0]);
  skin.mesh(head,mat);
  const gaze=eyes.mesh(head,mat);
  gaze.position.y=.04;
  return {head,gaze};
}

// A scalloped sail stretched from the wrist to four curved fingers.
// Both faces are wound outwards so the lining shows during the upstroke.
function wing(parent,mat,side){
  const shoulder=joint(parent,side*.51,-.02,-1.04);
  const arm=new Sculpt();
  arm.sweep([[0,0,0,.158],[.23,.09,.03,.132],[.47,.27,.1,.115],[.7,.31,.06,.11]],iris,0,10);
  arm.oval([.7,.31,.06],[.134,.134,.134],honey,GOLD);
  // Close the web between shoulder and wrist. The trailing edge curves
  // back toward the flank and folds flat against it during the dive.
  for(const face of [-1,1]){
    arm.grid(10,6,(u,v)=>{
      const x=face===1?u:1-u;
      const h=x*(.31+.22*x*(1-x));
      arm.vertex(new Vector3(.7*x,h+.09*Math.sin(v*Math.PI)+face*.014,
        .06*x-v*(.69+.19*Math.sin(Math.PI*x))),new Vector3(0,face,0),
        v>.83?honey:peach,0,u,v);
    });
  }
  arm.mesh(shoulder,mat);
  const wrist=joint(shoulder,.7,.31,.06);
  const sail=new Sculpt(),p=new Vector3(),n=new Vector3();
  const tips=[[1.32,.38,.15],[1.03,.08,-.64],[.53,-.15,-1.1],[-.23,-.34,-1.26],[-.72,-.39,-.67]];
  for(let i=0;i<tips.length;i++){
    const [x,y,z]=tips[i];
    sail.sweep([[0,0,0,i ? .053 : .094],[x*.38,y*.4+.13,z*.38,.065],
      [x*.8,y+.063,z*.8,.036],[x,y,z,.012]],i?iris:lilac,0,8,10);
    if(!i)continue;
    const [ax,ay,az]=tips[i-1];
    for(const face of [-1,1]){
      sail.grid(10,8,(u,v)=>{
        const t=face===1?1-u:u,curve=4*t*(1-t);
        const r=v*(1-.16*curve);
        const lift=.39*r*(1-r)**2+.189*r*r*(1-r);
        p.set((ax+(x-ax)*t)*r,(ay+(y-ay)*t)*r*(1+.8*r*(1-r))+lift+
          curve*r*(.21*(1-r)+face*.016),(az+(z-az)*t)*r);
        n.set(0,face,0);
        sail.vertex(p,n,v>.87?honey:v>.62?peach:coral,0,u,v);
      });
    }
  }
  const membrane=sail.mesh(wrist,mat);
  membrane.geometry.computeVertexNormals();
  shoulder.scale.x=side;
  return {shoulder,wrist};
}

function body(parent,mat){
  const torso=new Sculpt();
  torso.oval([0,-.21,-1.04],[.668,.64,.865],iris,0,[0,0,0],24);
  torso.oval([0,-.406,-.885],[.59,.52,.73],cream,0,[0,0,0],22);
  for(let i=0;i<3;i++){
    torso.oval([0,.43-i*.071,-.96-.284*i],[.125,.238-i*.031,.157],peach,0,[-.47,0,0],14);
  }
  torso.mesh(parent,mat);
  const paws=[];
  for(const side of [-1,1]){
    for(const rear of [false,true]){
      const paw=new Sculpt();
      paw.oval([0,-.19,0],[.175,.32,.185],lilac,0,[0,0,0],14);
      paw.oval([0,-.42,.06],[.195,.141,.21],cream,0,[0,0,0],14);
      for(let j=-1;j<=1;j++)paw.oval([.1*j,-.44,.21-.03*Math.abs(j)],[.059,.067,.081],peach);
      const leg=paw.mesh(parent,mat);
      leg.position.set(side*(rear ? .395 : .528),-.445,rear?-1.49:-.609);
      paws.push(leg);
    }
  }
  const tail=new Sculpt();
  tail.sweep([[0,0,0,.36],[0,-.14,-.47,.25],[0,.03,-.77,.131],[0,.37,-.91,.079]],lilac,0,14,14);
  for(const side of [-1,1]){
    tail.oval([side*.088,.39,-.96],[.128,.233,.088],coral,0,[-.57,0,-side*.54],14);
  }
  const tip=tail.mesh(parent,mat);
  tip.position.set(0,-.181,-1.56);
  return {paws,tip};
}

export function makeMochi(parent,uniforms,tailSpark){
  const rig=joint(parent),mat=enamel(uniforms);
  rig.name='Mochi';
  const {head,gaze}=face(rig,mat),{paws,tip}=body(rig,mat);
  const wings=[wing(rig,mat,-1),wing(rig,mat,1)];
  const spine=Array.from({length:41},()=>new Vector3());
  const right=new Vector3(),up=new Vector3(),back=new Vector3();
  const wind=slipstream(parent,uniforms,spine,spine.map(()=>right),spine.map(()=>up));
  let yaw=0,pitch=0,beat=0,lastCrest=-1;
  return (s,dt,eye)=>{
    const {pos,vel,time,still,scale}=s;
    const front=crest(s);
    const tuck=front<0?0:ease(front/.16)*(1-ease((front-.76)/.57));
    const speed=Math.hypot(vel.x,vel.z);
    const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
    const heading=speed>.035?Math.atan2(vel.x,vel.z):yaw;
    const look=Math.atan2(eye.x-pos.x,eye.z-pos.z);
    const target=heading+turn(look-heading)*still*still;
    yaw+=turn(target-yaw)*damp(9+7*s.wind,dt);
    const slope=Math.atan2(vel.y,Math.max(.06,speed));
    const gazeAngle=Math.atan2(eye.y-pos.y,Math.hypot(eye.x-pos.x,eye.z-pos.z));
    pitch+=(-clamp(slope*(1-still)+gazeAngle*still,-1.23,1.23)-pitch)*damp(10,dt);
    beat+=dt*(14+7*s.wind)*(1-.72*tuck);
    const flap=Math.sin(beat),unit=.056*scale;
    // The head stays at the exact same scoring point as Pip.
    rig.position.copy(pos);
    rig.scale.setScalar(unit);
    rig.rotation.set(pitch,yaw,s.tilt,'YXZ');
    head.rotation.set(.065*still*Math.sin(beat*.5)-.14*s.joy,.105*s.search*Math.sin(time*3),-.31*s.tilt);
    gaze.scale.y=1-.97*s.blink;
    mat.uniforms.regal.value=s.royal;
    for(const {shoulder,wrist} of wings){
      const side=shoulder.scale.x;
      shoulder.rotation.set((.4+.14*Math.cos(beat))*(1-tuck),side*(.08+1.09*tuck),
        side*((.12+.64*flap)*(1-tuck)+.26*tuck),'YZX');
      wrist.rotation.set(.12*(1-tuck),.24*tuck,.42*Math.sin(beat-.94)*(1-tuck)-.26*tuck);
    }
    for(let i=0;i<paws.length;i++){
      const paw=paws[i];
      paw.rotation.x=.43+.27*Math.sin(beat*.64+i*2.1)*(1-tuck)+.97*tuck;
      paw.rotation.z=i===0?-s.wave*(2+.26*flap):0;
    }
    tip.rotation.y=.4*Math.sin(beat*.5)*(1-tuck);
    tip.rotation.x=.13*Math.cos(beat*.5)-.31*tuck;
    tip.scale.setScalar(1+.056*s.growth);
    // Feed the existing paint and gold ring wake with stage-space samples.
    right.set(1,0,0).applyQuaternion(rig.quaternion);
    up.set(0,1,0).applyQuaternion(rig.quaternion);
    back.set(0,0,-1).applyQuaternion(rig.quaternion);
    for(let i=0;i<spine.length;i++){
      const u=i/(spine.length-1);
      spine[i].copy(pos).addScaledVector(back,unit*u*(2.54+.056*s.growth))
        .addScaledVector(up,unit*u*(.2-.32*tuck))
        .addScaledVector(right,-unit*ease((u-.6)/.4)*Math.sin(tip.rotation.y));
    }
    wind(s,front);
    if(front>=1 && lastCrest<1)tailSpark?.(spine.at(-1),scale);
    lastCrest=front;
    return spine;
  };
}
