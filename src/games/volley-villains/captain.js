import * as T from 'three';
import { canvasTex } from '../kit.js';
import { add, glass, gold, light, ink, blue, paint, parts, star, tau } from './parts.js';
import { DEPTH } from './rally.js';

const red=0xf03352, coral=0xff5551, cheek=0xaf163f, peach=0xffab73;
const sides=[-1,1];

function head(root) {
  const p=parts();
  p.ball(red,0,.03,0,1.045,1.04,.83,0,32);
  p.ball(coral,0,.09,.17,1,.91,.715,0,28);
  for (const i of sides) {
    p.ball(red,i*.66,-.1,.55,.32,.285,.214);
    p.ball(cheek,i*.67,-.109,.757,.128,.059,.026,i*.19);
    for(let j=0;j<3;j++) p.ball(peach,i*(.788-.067*j),-.065-.03*j,.788,.018);
    p.ball(peach,i*.84,.43,.48,.066);
  }
  // A crooked, toothy smile under the visor.
  p.ball(ink,0,-.26,.848,.368,.178,.053,.095,24);
  p.ball(0xff6071,.025,-.345,.889,.167,.067,.018,.09);
  p.box(0xfff4ca,-.106,-.178,.901,.123,.116,.041,.017,.09);
  p.box(0xfff4ca,.038,-.166,.901,.12,.094,.042,.017,.09);
  p.box(light,.182,-.16,.897,.105,.081,.042,.016,.11);
  p.ball(coral,0,-.06,.92,.116,.079,.071);
  p.ball(peach,-.027,-.032,.984,.042,.019,.008);
  p.ring(gold,-.945,-.21,.345,.143,.039);
  p.ball(light,-.945,-.074,.349,.063);
  return p.mesh(root);
}

function tricorne(parent) {
  const p=parts();
  p.ball(ink,0,.097,0,1.11,.52,.86,0,24);
  p.ball(0xd52234,0,.025,.02,1.135,.199,.9,0,24);
  const brim=[[-1.29,.46],[-1.22,.55],[-.79,.494],[-.58,.535],[-.32,.816],[-.194,.876],
    [.09,.897],[.259,.85],[.59,.55],[.77,.496],[1.207,.558],[1.285,.48],[1.17,.18],[.92,-.018],
    [.5,.015],[0,.05],[-.51,.015],[-.95,-.038],[-1.143,.143]];
  p.badge(gold,brim,0,0,.46,1,.22,.04);
  p.badge(blue,brim,0,.03,.715,.938,.065,.023);
  for(const i of sides) {
    p.box(0xffefbf,0,.415,.831,.65,.063,.046,.02,i*.55);
    for(const j of sides) p.ball(0xffefbf,i*.268,.41+j*.157,.836,.054);
    p.ball(light,i*.961,.27,.805,.039);
  }
  p.ball(0xfff5d5,0,.48,.858,.233,.212,.075,0,18);
  p.box(0xfff5d5,0,.323,.876,.244,.132,.093,.026);
  for(const i of sides) {
    p.ball(ink,i*.093,.47,.93,.061,.078,.016,-i*.21);
    p.box(ink,i*.042,.281,.926,.018,.053,.015);
  }
  p.ball(ink,0,.39,.931,.021);
  p.ball(0x02c7cb,.861,.644,.37,.19,.54,.09,-.67);
  p.path(light,[[.56,.223,.49],[.846,.736,.464],[1.139,.987,.42]],.022);
  for(let j=0;j<3;j++) p.ball(0x16eece,1.018-j*.09,.79-j*.104,.41,.205,.05,.041,.23);
  const m=p.mesh(parent); m.rotation.z=-.095;
  return m;
}

function barrel(parent) {
  const p=parts();
  p.drum(0x5f2a26,0,0,0,.85,.84,0,0,.771);
  for(let i=0;i<18;i++) {
    const a=i*tau/18, x=Math.sin(a),z=Math.cos(a);
    p.box([0xbf5827,0xde7431,0xf29640][i%3],.819*x,0,.819*z,.286,.75,.112,.018,0,a);
    if(z>.1) p.box(0x9b4321,.88*x,.013,.88*z,.018,.2+.139*Math.sin(i*2),.008,0,0,a);
    for(const j of sides) p.ball(gold,.929*x,j*.304,.929*z,.035);
  }
  for(const j of sides) {
    p.drum(blue,0,j*.304,0,.931,.136,0,0,.931,32);
    p.ring(gold,0,j*.372,0,.918,.036,Math.PI/2);
  }
  p.drum(gold,0,0,.91,.275,.116,Math.PI/2);
  p.drum(ink,0,0,.975,.22,.04,Math.PI/2);
  p.badge(light,star(),0,0,1,.189,.033);
  const m=p.mesh(parent); m.position.y=-.784;
  return m;
}

// All eight curling limbs share two draws. Deform the wood and suction cups
// together, weighting by distance from the shoulder, with no skeleton.
function arms(root,side) {
  const p=parts();
  const paths=[
    [[.61,-.73,-.2],[1.16,-.58,-.21],[1.58,-.11,.09],[1.63,.347,.55],[1.35,.34,.65]],
    [[.51,-.8,-.23],[1.38,-.92,-.29],[1.97,-.57,-.1],[2.18,-.17,.25],[2.06,-.026,.36]],
    [[.46,-1,0],[1.16,-1.29,.16],[1.64,-1.125,.54],[1.79,-.824,.6],[1.58,-.78,.665]],
    [[.12,-1,.06],[.417,-1.306,.62],[.929,-1.467,.837],[1.197,-1.32,.991],[1.256,-1.13,1.016]]
  ];
  paths.forEach((points,k)=>{
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(side*x,y,z)));
    const tube=new T.TubeGeometry(curve,24,.22,10);
    const pos=tube.attributes.position, v=new T.Vector3();
    for(let i=0;i<=24;i++) {
      const u=i/24, a=curve.getPointAt(u);
      for(let j=0;j<=10;j++) {
        const at=i*11+j;
        v.fromBufferAttribute(pos,at).sub(a).multiplyScalar(1.4-u).add(a);
        pos.setXYZ(at,v.x,v.y,v.z);
      }
      if(i>=9 && i%3===0) {
        const r=.22*(1.4-u);
        p.ball(peach,a.x,a.y,a.z+r*.912,r*.44,r*.428,.036,0,7);
        p.ball(cheek,a.x,a.y,a.z+r*.912+.03,r*.196,r*.196,.014,0,6);
      }
    }
    p.put(tube,k===1 ? red : coral,0,0,0);
    const end=curve.getPointAt(1);
    p.ball(coral,end.x,end.y,end.z,.093);
    if (!k) {
      p.drum(gold,side*1.62,.131,.298,.241,.161,.84,-side*.089,.233);
      p.ball(light,side*1.623,.048,.479,.058);
    }
  });
  const wave={value:0},bat={value:0};
  const mat=paint(true);
  const finish=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    finish(shader);
    shader.uniforms.wave=wave; shader.uniforms.bat=bat;
    shader.vertexShader='uniform float wave, bat;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float w = smoothstep(.64,1.76,abs(position.x));
      float up = smoothstep(-.55,.12,position.y);
      transformed.y += w*(.115*sin(wave+position.x*2.+position.y*3.)+.31*bat*up);
      transformed.x -= sign(position.x)*w*(.09*cos(wave+position.y*3.)+.59*bat*up);
      transformed.z += w*.38*bat*up;
    `);
  };
  p.mesh(root,mat);
  return s=>{
    wave.value=s.time*3.1+side;
    bat.value=s.swingSide===side ? Math.sin(Math.PI*s.swing/.35) : 0;
  };
}

// Seven hand-painted expressions on one curved visor. The atlas is drawn
// once. Only its UV offset and a small blink change during play.
function visor(parent) {
  const map=canvasTex(512,256*7,(g)=>{
    for (let j=0;j<7;j++) {
      g.save(); g.translate(256,128+j*256);
      const bg=g.createLinearGradient(0,-112,0,112);
      bg.addColorStop(0,'#383263'); bg.addColorStop(.57,'#171836'); bg.addColorStop(1,'#321e45');
      g.beginPath(); g.roundRect(-246,-116,492,232,115); g.fillStyle=bg; g.fill();
      g.lineWidth=10; g.strokeStyle='#ffbe49'; g.stroke();
      g.beginPath(); g.ellipse(-77,-84,96,7,-.04,0,tau); g.fillStyle='#7468a0'; g.fill();
      for(const side of sides) {
        g.save(); g.translate(107*side,4); g.scale(side,1);
        const col=['#8fffff','#fff472','#ff5636','#ffc938','#a8fafe','#ffb7dd','#74ffbc'][j];
        g.strokeStyle=g.fillStyle=col; g.lineWidth=16; g.lineCap='round';
        g.shadowColor=col; g.shadowBlur=19;
        g.beginPath();
        if (j===4) {
          for(let i=0;i<92;i++) g.lineTo(Math.cos(i*.16)*i*.64,Math.sin(i*.16)*i*.64);
          g.stroke();
        } else if(j===5) {
          g.moveTo(-42,18); g.quadraticCurveTo(0,-35,42,18); g.stroke();
        } else {
          g.ellipse(-8,11,29,j===0&&side<0?34:43,.1,0,tau); g.fill();
          g.beginPath(); g.moveTo(-64,-30); g.lineTo(43,j===0 && side>0?-29:-65); g.stroke();
          g.shadowBlur=0; g.fillStyle='white'; g.beginPath(); g.arc(-13,-3,12,0,tau); g.fill();
        }
        if(j===6) {
          g.shadowBlur=0; g.fillStyle='#e82750';
          for(let i=0;i<16;i++) {
            g.beginPath(); g.arc(68*Math.cos(i*4.6),53*Math.sin(i*3),19+i%4*6,0,tau); g.fill();
          }
          g.fillStyle='#ff6476'; g.beginPath(); g.ellipse(-6,-12,65,58,0,0,tau); g.fill();
          g.fillStyle='#361533';
          for(let i=0;i<4;i++) { g.beginPath();g.ellipse(-42+24*i,23*Math.sin(i*8),5,11,i,0,tau);g.fill(); }
        }
        g.restore();
      }
      g.restore();
    }
  });
  map.repeat.y=1/7;
  const geo=new T.PlaneGeometry(1.71,.737,26,6), pos=geo.attributes.position;
  for(let j=0;j<pos.count;j++) {
    const x=pos.getX(j),y=pos.getY(j);
    pos.setZ(j,-.468*x*x-.35*y*y);
  }
  const face=add(parent,geo,new T.MeshBasicMaterial({...glass,map,alphaTest:.46,toneMapped:false}),0,.274,.973);
  return s=>{
    const j=s.stun?6:s.hit?4:s.laugh?5:s.warning?(s.kind==='fire'?2:s.kind==='melon'?3:1):s.phase===3?3:0;
    map.offset.y=(6-j)/7;
    face.scale.y = !j && s.time%3.65>3.54 ? .27 : 1;
  };
}

export function captain(parent,field) {
  const root=new T.Group(); parent.add(root);
  const {scale,bossY}=field;
  const body=head(root), hat=tricorne(body), chest=barrel(root), eyes=visor(body);
  const left=arms(root,-1),right=arms(root,1);
  return s=>{
    const t=s.time, win=s.victory, hit=s.hit/.48;
    root.visible=win<1.55;
    root.position.set(0,bossY+scale*(.052*Math.sin(t*3.3)+win*2-win*win*2.8),-DEPTH-hit*.32-win*4.6);
    root.rotation.set(-hit*.23-win*5,win*8,.036*Math.sin(t*2)+hit*.16);
    const k=scale*(1+.057*Math.sin(hit*10)*hit);
    root.scale.set(k,scale*scale/k,k);
    body.rotation.z=s.stun?.15*Math.sin(t*8):.04*Math.sin(t*2.5);
    body.position.y=.041*Math.sin(t*(s.laugh?27:4));
    const f=s.phase===2 ? .95-s.burst : 0;
    hat.visible=s.phase===1 || s.phase===2 && s.burst>0;
    hat.position.set(2.96*f,.78+4.8*f-8.7*f*f,-.2-f);
    hat.rotation.z=-.095-7*f;
    chest.visible=s.phase<3;
    left(s);right(s);eyes(s);
  };
}
