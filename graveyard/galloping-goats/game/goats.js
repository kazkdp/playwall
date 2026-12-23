import { Group, Mesh, Object3D, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { place, recessed } from './craft.js';
import { clamp, FINISH, START } from './layout.js';

export const silks = [0xff192d,0x148aff,0xffc000,0x00b773,0xa360f4];
// coat, sunlit locks, muzzle, horn, stature, horn length, ear droop, beard
const breeds = [
  [0xffefce,0xfffbef,0xffd2a6,0xa55731, .65, .93,.15,.14],
  [0x97acc5,0xe0e7ef,0xe6dece,0x5e4665, .64,1.34,.12,.10],
  [0xe3903e,0xffcf81,0xffedca,0x874128, .58, .67,.94,.09],
  [0xa5673a,0xeebd83,0xefd6a8,0x5a3641, .69, .83,.53,.22],
  [0x30283c,0xfffaf1,0xfbe4ce,0xcc804b, .63,1.07,.23,.29],
];
const hoof=0x392337, pupil=0x211a2f, brass=0xffb528, ivory=0xfffaeb;
const tau=Math.PI*2;

// Each vertex belongs to a single rigid joint. Independent facial animation,
// four articulated legs and the costume all submit as one draw per goat.
function coat(bones) {
  return recessed(new ShaderMaterial({
    uniforms: { pose:{value:bones.map(b=>b.matrixWorld)} }, vertexColors:true,
    vertexShader:`
      attribute float joint;
      uniform mat4 pose[${bones.length}];
      varying vec3 tint;
      void main(){
        mat4 skin=pose[int(joint)];
        vec4 p=skin*vec4(position,1.);
        vec3 n=normalize(mat3(skin)*normal);
        float soft=clamp(.48+.6*dot(n,vec3(-.4,.79,.45)),0.,1.);
        float rim=pow(1.-abs(n.z),3.)*max(.0,n.y+.34);
        float streak=sin(position.y*185.+position.z*51.+sin(position.x*94.));
        tint=color*mix(vec3(.48,.39,.49),vec3(1.17,1.09,1.),soft)
          *(.985+.028*streak)+vec3(.17,.11,.051)*rim;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  }));
}

// Sculpt around cross-sections [height, centre x, radius x, radius z, centre z].
// Cross-section slopes give smooth normals even at the tapered muzzle and locks.
function loft(b, color, rings, sides=12) {
  const n=new Vector3(), tangent=new Vector3();
  let base;
  for (let j=0;j<rings.length;j++) {
    const [y,x,w,d,z=0]=rings[j];
    const a=rings[Math.max(0,j-1)], c=rings[Math.min(rings.length-1,j+1)];
    for(let i=0;i<sides;i++) {
      const angle=i*tau/sides, u=Math.cos(angle), v=Math.sin(angle);
      tangent.set(c[1]-a[1]+(c[2]-a[2])*u,c[0]-a[0],(c[4]||0)-(a[4]||0)+(c[3]-a[3])*v);
      n.crossVectors(tangent,n.set(-w*v,0,d*u)).normalize();
      const id=b.vertex(x+w*u,y,z+d*v,color,n,.86+.14*j/(rings.length-1));
      if(i===0 && j===0) base=id;
      if(j) {
        const prev=base+(j-1)*sides+(i+1)%sides;
        b.face(id-sides,id,prev,prev,id,prev+sides);
      }
    }
  }
}

function kid(batch, id) {
  const [fur,light,snout,horn,scale,length,droop,beard]=breeds[id];
  const color=silks[id], b=batch(true), bones=[];
  function bone(parent, x=0, y=0, z=0) {
    const joint=new Object3D();
    joint.position.set(x,y,z); parent?.add(joint);
    b.joint(bones.length); bones.push(joint);
    return joint;
  }
  const skeleton=bone(), body=bone(skeleton,0,.64);
  loft(b,fur,[
    [-.302,-.05,.005,.006],[-.27,-.052,.29,.15],[-.16,-.06,.48,.256],
    [.005,-.06,.546,.294],[.15,-.07,.52,.27],[.241,-.097,.374,.193],[.28,-.09,.003,.003],
  ],16);
  // Guard hairs, a flared ruff and overlapping locks on the shaggy one.
  for (const side of [-1,1]) {
    for(let j=0;j<(id===3?9:4);j++) {
      const x=-.46+j*(id===3?.106:.241), z=side*(.218-.33*x*x);
      const len=(id===3?.37:.27)+Math.sin(81*j)*.043;
      loft(b,j%3===0 && id!==4?light:fur,[
        [-len,x-.07,.001,.001,z],[-.13,x,.086,.057,z],[.048,x+.025,.045,.01,z*.96],
      ],6);
    }
  }
  loft(b,id===4?ivory:fur,[
    [-.24,.36,.002,.002],[-.102,.336,.185,.199],[.096,.37,.235,.255],
    [.335,.46,.193,.196],[.43,.485,.013,.013],
  ]);
  // Piped woollen racing cloth curving over both flanks.
  for(const [w,d,h,y,c] of [[.298,.312,.249,.052,0x56253b],[.287,.321,.245,.063,brass],[.264,.326,.23,.074,color]]) {
    loft(b,c,[
      [y-h,-.092,.014,.255],[y-.76*h,-.09,w*.77,d*.94],[y-.56*h,-.09,w,d],
      [y+.067,-.09,w,d*.93],[y+.205,-.09,w,.202],[y+.249,-.09,w,.004],
    ],12);
  }
  for(const side of [-1,1]) {
    const z=.328*side;
    b.box(ivory,-.09,.044,z,.135,.135,.014,Math.PI/4);
    b.box(color,-.09,.044,z+.009*side,.085,.085,.012,Math.PI/4);
    b.bud(brass,-.09,.044,z+.019*side,.034,.034,.009);
  }
  b.rod(color,.442,.218,0,.242,.084,.96,14,.24);
  b.rod(brass,.448,.195,0,.244,.014,1,14,.24);
  const bell=bone(body,.599,.214,.125);
  loft(b,brass,[[-.17,0,.089,.083],[-.158,0,.093,.086],[-.119,0,.065,.063],[-.054,0,.061,.061],[-.024,0,.029,.029],[0,0,.009,.009]],10);
  b.bud(0x70331f,0,-.17,0,.04,.034,.04);
  b.bud(ivory,.015,-.083,.06,.014,.024,.008);

  const tail=bone(body,-.52,.074);
  loft(b,light,[[0,0,.034,.036],[.06,-.076,.091,.079],[.13,-.119,.065,.056],[.211,-.129,.002,.002]],9);
  const head=bone(body,.462,.369);
  loft(b,fur,[
    [-.165,.13,.009,.012],[-.132,.144,.201,.175],[-.031,.103,.307,.262],
    [.094,.056,.324,.284],[.232,.013,.256,.233],[.305,-.016,.159,.145],[.333,-.024,.005,.004],
  ],16);
  loft(b,snout,[
    [-.157,.263,.004,.004],[-.132,.311,.112,.124],[-.061,.329,.166,.179],
    [.011,.327,.154,.175],[.071,.282,.084,.108],[.085,.281,.002,.002],
  ],12);
  b.oval(0x623142,.461,.005,0,.047,.042,.089,.12);
  b.beam(0x803f3b,[.481,-.05,0],[.446,-.084,.098],.009);
  b.beam(0x803f3b,[.446,-.084,.098],[.392,-.063,.155],.008);
  const ears=[], eyes=[];
  for (const side of [-1,1]) {
    b.joint(bones.indexOf(head));
    b.bud(0x321929,.494,.014,.042*side,.01,.013,.019);
    b.oval(id===4?ivory:0xee987c,.236,-.018,.231*side,.072,.034,.019,.1,0,.38*side);
    // Tapered, backswept horns with raised growth rings.
    const s=.115*side;
    loft(b,horn,[
      [.224,.014,.091,.083,s],[.327,.002,.087,.073,s*1.18],
      [.32+.111*length,-.039,.069,.06,s*1.34],[.322+.188*length,-.119*length,.048,.048,s*1.44],
      [.322+.219*length,-.215*length,.028,.027,s*1.5],[.31+.218*length,-.29*length,.001,.001,s*1.54],
    ],10);
    for(let j=0;j<3;j++) b.rod(0xe3ac70,-.011-j*.026,.355+j*.048*length,s*(1.22+j*.07),.085-.011*j,.013,.98,10,.34+j*.21);
    const ear=bone(head,-.071,.182,side*.188);
    ears.push(ear);
    b.oval(fur,-.089,0,.119*side,.105,.062,.19,.25,.14*side,-.54*side);
    b.oval(0xf49c90,-.052,-.01,.147*side,.074,.046,.167,.25,.14*side,-.54*side);
    const eye=bone(head,.197,.115,.228*side);
    eyes.push(eye);
    eye.rotation.y=.53*side;
    b.oval(0x49223a,0,0,0,.108,.123,.043);
    b.oval(ivory,.002,-.003,side*.013,.104,.111,.043);
    b.oval(id===1?0x245578:0x743a27,.019,0,side*.032,.086,.102,.045);
    b.oval(pupil,.028,.013,side*.041,.074,.084,.045);
    b.bud(0xffffff,.062,.055,side*.08,.027,.028,.012);
    b.bud(0xffecd3,.001,-.023,side*.084,.012,.011,.008);
    b.oval(id===4?ivory:0x693938,.001,.144,0,.076,.017,.022,id===0?-.25:.18);
  }
  b.joint(bones.indexOf(head));
  for(let i=-1;i<=1;i++) {
    const z=i*.069;
    loft(b,light,[[.174+i*.018,.265,.001,.001,z],[.285,.145,.128,.075,z],[.357,.072,.086,.068,z],[.416+i*.012,.099,.002,.002,z]],8);
  }
  const chin=bone(head,.275,-.125);
  loft(b,id===4?0x2f1f3f:light,[[-beard,.086,.001,.001],[-beard*.77,.017,.052,.046],[-.031,-.016,.073,.083],[.02,0,.041,.068]],8);
  if (id===4) b.rod(brass,.035,-.221,0,.05,.026,1,9,-.42);

  const legs=[];
  for(const fore of [-1,1]) for(const side of [-1,1]) {
    const x=fore*.306-.021, z=side*.158;
    const thigh=bone(skeleton,x,.55,z);
    loft(b,fur,[[-.294,.002,.049,.05],[-.219,0,.077,.07],[-.04,0,.135,.123],[.093,.007,.124,.117],[.15,0,.01,.01]],9);
    const shin=bone(skeleton,x,.285,z);
    loft(b,id===4?ivory:light,[[-.222,0,.053,.049],[-.156,0,.046,.041],[-.058,0,.062,.058],[.021,0,.073,.064],[.059,0,.01,.009]],8);
    const foot=bone(skeleton,x,0,z);
    for (const sign of [-1,1]) {
      loft(b,hoof,[[0,.017,.078,.035,sign*.033],[.031,.021,.083,.037,sign*.033],
        [.077,.002,.057,.031,sign*.026],[.096,0,.036,.022,sign*.025]],7);
    }
    legs.push({thigh,shin,foot,x,fore,side});
  }
  const model=new Mesh(b.geo(),coat(bones));
  model.frustumCulled=false;
  model.name=['Pip','Slate','Butterscotch','Bramble','Dandy'][id];
  model.scale.setScalar(scale);
  // Leg extension solved from moving shoulder to a planted hoof. The
  // stance part of each stride travels backwards at exactly track speed.
  function animate(r,clock,winner,party) {
    const phase=r.travel/scale/1.19;
    const run=r.drive, leap=r.leap, wind=r.windup, land=r.land;
    const t=clock+id*5.82, won=id===winner;
    const cheer=won?Math.sin(clamp(party/3.5)*Math.PI):0;
    const hop=cheer*Math.max(0,Math.sin(party*(id===2?12:7)))*(.27+id*.027);
    const idle=Math.sin(3*t);
    const bounce=run*Math.sin(2*tau*phase);
    const lift=leap*.56+hop;
    const squash=land*.083+wind*.071;
    const glance=clamp(Math.sin(t*1.17)-.69)*2.4;
    model.position.x=START+(FINISH-START)*r.progress;
    body.position.y=.64+.014*idle+.043*bounce+lift-squash;
    body.scale.y=1+idle*.013-squash*.33;
    body.rotation.z=run*.052*Math.cos(tau*phase)+r.pitch*.26+.092*wind+cheer*(id===1?.57:.2);
    head.rotation.y=-.32-r.progress*.26-glance*(1-run)-cheer*(id===4?1.01:.56);
    head.rotation.z=.036*idle+.111*bounce-.23*wind-.15*land+.17*leap+
      cheer*(id===0?.31: .27*Math.sin(10*t))-(winner>=0&&!won?.12:0)-r.trip*.45;
    head.rotation.x=.045*Math.sin(2*t)+cheer*Math.sin(12*t)*.19;
    tail.rotation.z=.35*Math.sin(t*(run?18:6))+leap*.47;
    tail.rotation.x=.48*Math.sin(t*11);
    chin.rotation.z=.24*Math.sin(t*6)+.44*bounce;
    bell.rotation.z=.21*Math.cos(4*t)+.51*run*Math.cos(tau*phase);
    for(let i=0;i<2;i++) {
      eyes[i].scale.y=1-.956*Math.pow(Math.max(0,Math.cos(t*2.37+id+1.1)),210);
      ears[i].rotation.x=(i?1:-1)*(droop+.12*bounce+.48*Math.pow(Math.max(0,Math.sin(4*t+i)),19));
    }
    for(let i=0;i<4;i++) {
      const l=legs[i], f=l.fore;
      const u=(phase+(f===1?.48:0)+(l.side===1?.154:0))%1;
      const swing=clamp((u-.38)/.62);
      const travel=u<.38?(.19-u)*1.19:-.2261*Math.cos(swing*Math.PI);
      const stretch=clamp(run*3.5)*(1-leap);
      const fx=l.x+travel*stretch+f*leap*.167;
      const fy=Math.sin(swing*Math.PI)*.173*stretch+lift+leap*.094+
        (f>0?cheer*.128+r.trip*.091:0);
      const hx=l.x, hy=body.position.y-.09+f*body.rotation.z*.153;
      const dx=fx-hx, dy=hy-fy-.067;
      const bend=Math.sqrt(Math.max(.001,.262*.262-.25*(dx*dx+dy*dy)));
      const kx=(hx+fx)*.5+f*bend, ky=(hy+fy+.067)*.5+f*bend*dx/Math.max(.2,dy);
      l.thigh.position.y=hy;
      l.thigh.rotation.z=Math.atan2(kx-hx,hy-ky);
      l.thigh.scale.y=Math.hypot(kx-hx,hy-ky)/.266;
      l.shin.position.x=kx; l.shin.position.y=ky;
      l.shin.rotation.z=Math.atan2(fx-kx,ky-fy-.067);
      l.shin.scale.y=Math.hypot(fx-kx,ky-fy-.067)/.213;
      l.foot.position.x=fx; l.foot.position.y=fy;
      l.foot.rotation.z=clamp(fy*3)*(-.38+leap*f*.32);
    }
    skeleton.updateMatrixWorld();
    return lift;
  }
  return {model,animate};
}

export function herd(world,size,batch,shadowMap) {
  const models=[];
  for(let i=0;i<5;i++) {
    const root=place(new Group(),size.lanes[i]); world.add(root);
    const goat=kid(batch,i);
    root.add(goat.model);
    const shadow=shadowMap(root);
    models.push({root,goat,shadow});
  }
  return {
    models,
    draw(race,clock) {
      for(let i=0;i<5;i++) {
        const {goat,shadow}=models[i];
        const lift=goat.animate(race.runners[i],clock,race.winner,race.party);
        shadow.position.x=goat.model.position.x;
        shadow.scale.setScalar(1-lift*.58);
      }
    },
  };
}
