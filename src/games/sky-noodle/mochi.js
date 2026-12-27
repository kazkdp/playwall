import { Group, Vector3 } from '@iwsdk/core';
import { Sculpt, GOLD, LIGHT } from './sculpt.js';
import { clamp, crest, damp, ease } from './flight.js';
import { mochiFinish, SAIL, SCALES, FACE, EYE, HORN, BELLY, FIN } from './mochi-finish.js';
import { slipstream } from './wind.js';

const lilac=0xb397ff, iris=0x8060d9, violet=0x583b99, plum=0x321e50;
const cream=0xffedca, honey=0xffbb48, coral=0xff7492, peach=0xffac85, mint=0x79ffdc;

function joint(parent,x=0,y=0,z=0){
  const part=new Group();
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}

// Convex eye caps keep the iris, pupil and reflections on the same surface.
function eyeCap(batch,side){
  const p=new Vector3(),normal=new Vector3();
  const angle=side*.46,cs=Math.cos(angle),sn=Math.sin(angle);
  batch.grid(28,7,(u,v)=>{
    const a=u*2*Math.PI,r=1-v;
    const x=r*Math.cos(a),y=r*Math.sin(a),z=.106*(1-r*r);
    p.set(side*.482+.226*x*cs+sn*z,.255*y-.014,.786-.226*x*sn+cs*z);
    normal.set(x*cs+sn,y,-x*sn+cs).normalize();
    batch.vertex(p,normal,plum,EYE,x,y);
  });
}

function face(parent,mat){
  const head=joint(parent),skin=new Sculpt(),eyes=new Sculpt();
  skin.oval([0,0,0],[1,.87,.83],lilac,FACE,[0,0,0],36);
  skin.oval([0,-.32,.51],[.76,.47,.38],cream,0,[0,0,0],24);
  skin.oval([0,-.25,.78],[.43,.24,.225],cream,0,[0,0,0],20);
  for(const side of [-1,1]){
    // Little swept ears, curled honey horns and pale freckles.
    const stroke=(points,c,finish=0,flat=1)=>skin.sweep(points.map(([x,...p])=>[side*x,...p]),c,finish,10,12,flat);
    stroke([[.68,.21,-.16,.15],[1.04,.29,-.2,.36],[1.28,.53,-.28,.26],[1.39,.76,-.46,.01]],iris,0,.54);
    stroke([[.82,.31,-.046,.05],[1.02,.35,-.025,.21],[1.2,.52,-.12,.13],[1.32,.68,-.32,.005]],coral,8,.4);
    stroke([[.49,.6,-.14,.23],[.71,.86,-.1,.21],[.74,1.08,-.36,.12],[.59,1.19,-.57,.014]],honey,HORN);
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
    eyeCap(eyes,side);
    // Sweep the contrasting rim around the back so the ears read on a dive.
    stroke([[.8,.32,-.29,.034],[1.04,.39,-.421,.062],[1.25,.58,-.445,.045],[1.38,.74,-.46,.007]],lilac);
    stroke([[.78,.16,-.24,.02],[.96,.15,-.31,.072],[1.17,.29,-.4,.048],[1.26,.49,-.39,.008]],peach,FIN);
    // Pearl ear rims and tiny freckles on the snout.
    stroke([[.73,.34,-.08,.034],[.99,.39,.04,.049],[1.22,.56,-.12,.028],[1.37,.75,-.41,.005]],cream);
    skin.oval([side*1.17,.44,-.145],[.054,.062,.043],mint,LIGHT);
    for(let i=0;i<3;i++){
      skin.oval([side*(.65+i*.052),-.224+.026*(i%2),.659-.042*i],[.017,.017,.016],cream,LIGHT);
      skin.oval([side*(.207+i*.045),-.273+.02*(i%2),.982-.02*i],[.012,.012,.012],0xcf825c);
    }
    stroke([[.31,.442,.668,.006],[.386,.51,.663,.048],[.54,.48,.581,.048],[.619,.406,.546,.008]],violet);
  }
  // A little comet crest, legible from behind as well as in hover.
  for(let i=0;i<4;i++){
    const a=.5+i*.47, y=Math.cos(a),z=-Math.sin(a);
    skin.oval([0,y*.85,z*.8],[.168,.267-i*.024,.194],i%2?peach:coral,FIN,[.25-a,0,0],16);
  }
  skin.oval([0,.51,.668],[.129,.175,.049],honey,GOLD,[-.58,0,0],18);
  skin.oval([0,.51,.697],[.084,.132,.058],mint,LIGHT,[-.58,0,0],18);
  skin.oval([-.023,.557,.736],[.025,.035,.011],0xffffff,LIGHT);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      skin.oval([side*(.161+i*.076),.49+i*.047,.674-i*.056],
        [.032,.058,.021],cream,LIGHT,[-.61,side*.32,-side*.6],10);
    }
    // Gold and opal markings remain visible on the back of the head.
    for(let i=0;i<4;i++){
      const a=.24+.192*i,y=.21-.116*i,r=Math.sqrt(1-(y/.87)**2);
      skin.oval([side*r*Math.sin(a),y,-.83*r*Math.cos(a)],
        [.055,.099-.01*i,.027],i%2?cream:mint,LIGHT,[0,-side*a,-side*.55]);
    }
  }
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
  arm.oval([.7,.31,.06],[.154,.154,.154],honey,GOLD);
  arm.oval([.7,.334,.18],[.093,.094,.063],mint,LIGHT);
  arm.sweep([[.62,.35,.08,.082],[.67,.49,.1,.095],[.72,.57,.06,.046],[.817,.61,.03,.007]],honey,GOLD,10);
  // Close the web between shoulder and wrist. The trailing edge curves
  // back toward the flank and folds flat against it during the dive.
  for(const face of [-1,1]){
    arm.grid(10,6,(u,v)=>{
      const x=face===1?u:1-u;
      const h=x*(.31+.22*x*(1-x));
      arm.vertex(new Vector3(.7*x,h+.09*Math.sin(v*Math.PI)+face*.014,
        .06*x-v*(.69+.19*Math.sin(Math.PI*x))),new Vector3(0,face,0),
        peach,SAIL,x,v);
    });
  }
  arm.mesh(shoulder,mat).geometry.computeVertexNormals();
  const wrist=joint(shoulder,.7,.31,.06);
  const sail=new Sculpt(),p=new Vector3(),n=new Vector3();
  const tips=[[2.45,.67,.3],[2.01,.26,-.89],[1.14,-.09,-1.65],
    [.02,-.38,-1.78],[-.72,-.39,-.67]];
  for(let i=0;i<tips.length;i++){
    const [x,y,z]=tips[i];
    sail.sweep([[0,0,0,i ? .053 : .094],[x*.38,y*.4+.13,z*.38,.065],
      [x*.8,y+.063,z*.8,.036],[x,y,z,.012]],i?iris:lilac,0,8,10);
    // The gold spurs and opal wrist catch the light on the downstroke.
    if(i<4){
      sail.oval([x,y,z],[.036,.036,.036],honey,GOLD);
      sail.sweep([[x*.88,y*.95+.02,z*.88,.04],[x*.97,y+.026,z*.97,.037],
        [x*1.02,y+.04,z*1.02,.028],[x*1.05,y+.08,z*1.05,.004]],honey,GOLD,8,7);
    }
    if(!i){
      sail.sweep([[0,.035,0,.065],[.49,.43,.09,.1],[1.32,.63,.26,.046],[2.45,.67,.3,.006]],cream,0,10);
      continue;
    }
    const [ax,ay,az]=tips[i-1];
    for(const face of [-1,1]){
      sail.grid(14,12,(u,v)=>{
        const t=face===1?1-u:u,curve=4*t*(1-t);
        const r=v*(1-.137*curve);
        const lift=.39*r*(1-r)**2+.189*r*r*(1-r);
        p.set((ax+(x-ax)*t)*r,(ay+(y-ay)*t)*r*(1+.8*r*(1-r))+lift+
          curve*r*(.21*(1-r)+face*.016),(az+(z-az)*t)*r);
        n.set(0,face,0);
        sail.vertex(p,n,coral,SAIL,t,v);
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
  torso.oval([0,-.21,-1.04],[.668,.64,.865],iris,SCALES,[0,0,0],26);
  torso.oval([0,-.406,-.885],[.59,.52,.73],cream,BELLY,[0,0,0],24);
  for(let i=0;i<3;i++){
    torso.oval([0,.43-i*.071,-.96-.284*i],[.125,.238-i*.031,.157],peach,FIN,[-.47,0,0],14);
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const z=-1.03-.157*i;
      const r=Math.sqrt(1-((z+1.04)/.865)**2);
      torso.oval([side*.31*r,-.21+.57*r,z],[.069,.052,.105],
        i%2?peach:mint,LIGHT,[.16*i,0,-side*.47]);
    }
  }
  torso.mesh(parent,mat);
  const paws=[];
  for(const side of [-1,1]){
    for(const rear of [false,true]){
      const paw=new Sculpt();
      paw.oval([0,-.19,0],[.175,.32,.185],lilac,0,[0,0,0],14);
      paw.oval([0,-.42,.06],[.195,.141,.21],cream,0,[0,0,0],14);
      for(let j=-1;j<=1;j++)paw.oval([.1*j,-.44,.21-.03*Math.abs(j)],[.059,.067,.081],peach);
      paw.oval([0,-.55,.029],[.095,.028,.087],coral,FIN);
      for(let j=-1;j<=1;j++)
        paw.oval([.094*j,-.523,.155-.03*Math.abs(j)],[.039,.036,.042],coral,FIN);
      const leg=paw.mesh(parent,mat);
      leg.position.set(side*(rear ? .395 : .528),-.445,rear?-1.49:-.609);
      paws.push(leg);
    }
  }
  const tail=new Sculpt();
  tail.sweep([[0,0,0,.36],[0,-.14,-.47,.25],[0,.03,-.77,.131],[0,.37,-.91,.079]],lilac,SCALES,16,16);
  for(const side of [-1,1]){
    tail.oval([side*.116,.407,-.96],[.147,.285,.1],coral,FIN,[-.57,0,-side*.54],16);
    tail.oval([side*.116,.407,-1.03],[.074,.203,.057],peach,FIN,[-.57,0,-side*.54],14);
    tail.sweep([[side*.07,0,-.43,.082],[side*.18,.02,-.52,.101],
      [side*.27,.151,-.61,.076],[side*.29,.215,-.74,.008]],peach,FIN,8,9);
  }
  tail.oval([0,.295,-.988],[.065,.101,.068],mint,LIGHT);
  const tip=tail.mesh(parent,mat);
  tip.position.set(0,-.181,-1.56);
  return {paws,tip};
}

export function makeMochi(parent,uniforms,tailSpark){
  const rig=joint(parent),mat=mochiFinish(uniforms);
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
    // The head stays at the ring scoring point through each turn.
    rig.position.copy(pos);
    rig.scale.setScalar(unit);
    rig.rotation.set(pitch,yaw,s.tilt,'YXZ');
    head.rotation.set(.065*still*Math.sin(beat*.5)-.14*s.joy,.105*s.search*Math.sin(time*3),-.31*s.tilt);
    gaze.scale.y=1-.97*s.blink;
    mat.uniforms.fold.value=tuck;
    mat.uniforms.regal.value=s.royal;
    for(const {shoulder,wrist} of wings){
      const side=shoulder.scale.x;
      shoulder.rotation.set((.51+.16*Math.cos(beat))*(1-tuck),side*(.08+1.22*tuck),
        side*((.12+.64*flap)*(1-tuck)+.26*tuck),'YZX');
      wrist.rotation.set(.18*(1-tuck),.26*tuck,.37*Math.sin(beat-.94)*(1-tuck)-.22*tuck);
      // Pleat the sail between the fingers when the wrist sweeps back.
      wrist.scale.z=1-.68*tuck;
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
