import { InstancedMesh, Object3D, Group, Mesh, MeshBasicMaterial, PlaneGeometry, DoubleSide } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { layer, random } from './layout.js';
import { place, recessed } from './craft.js';

const seasons=[
  { sky:['#318ddb','#7adfff','#fff2c2'], sun:'#fffac6', far:'#93c6da', rock:'#598abe', shade:'#4570a3',
    ridge:'#478e90', hill:'#80bb55', forest:0x1b7560, tip:0x56ae54, grass:0x98ce4f, sod:0x579938,
    lane:0xffda86, bank:0xa4d443, water:0x46cacc, roof:0xc6432e, lime:0xfce2ac },
  { sky:['#f67662','#ffc076','#fff6b9'], sun:'#ffffdc', far:'#cc9390', rock:'#a35e6d', shade:'#795575',
    ridge:'#9c6748', hill:'#eaa335', forest:0xa83223, tip:0xff8421, grass:0xe6ae32, sod:0xb5662b,
    lane:0xffde98, bank:0xec7a1e, water:0x4cb7c3, roof:0x376e72, lime:0xffde99 },
  { sky:['#16245e','#4168be','#ffaab2'], sun:'#fff4c0', far:'#786eb1', rock:'#5b61a1', shade:'#353b86',
    ridge:'#415796', hill:'#afb6ec', forest:0x164268, tip:0xe1f6ff, grass:0xd6f2ff, sod:0x779ad1,
    lane:0xffe5c7, bank:0xbde6ff, water:0x3996db, roof:0x853047, lime:0xffbd77 },
];

// Three painted horizons in a single atlas. UVs at the outer edges extend
// the sky behind the side banks when the viewer leans past the aperture.
function horizons(world,size) {
  const H=704;
  const map=canvasTex(2048,3*H,(g,w)=>{
    for(let id=0;id<3;id++) {
      const p=seasons[id], rand=random(408+id*315);
      g.save(); g.translate(0,id*H);
      g.beginPath(); g.rect(0,0,w,H); g.clip();
      // Design units with +y up, 20 by 6.875 around the vista.
      g.translate(w/2,5.25*102.4); g.scale(102.4,-102.4);
      const sky=g.createLinearGradient(0,4.6,0,1);
      sky.addColorStop(0,p.sky[0]); sky.addColorStop(.56,p.sky[1]); sky.addColorStop(1,p.sky[2]);
      g.fillStyle=sky; g.fillRect(-11,-2,22,8);
      function path(c,...pts) {
        g.fillStyle=c; g.beginPath();
        for(let i=0;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1]);
        g.fill();
      }
      const sun=id===1?-1.86:2.89;
      const halo=g.createRadialGradient(sun,2.96,.24,sun,2.96,1.47);
      halo.addColorStop(0,p.sun+'bb'); halo.addColorStop(1,p.sun+'00');
      g.fillStyle=halo; g.fillRect(sun-1.5,1.46,3,3);
      g.fillStyle=p.sun; g.beginPath(); g.arc(sun,2.96,.253,0,7); g.fill();
      if(id===2) for(let j=0;j<168;j++) {
        g.fillStyle='#fff4b7'; g.beginPath(); g.arc(rand()*18-9,2+rand()*3,.004+rand()*.011,0,7); g.fill();
      }
      // Broken snow lines and shards of blue shade across the massif.
      for(let row=0;row<2;row++) {
        for(let j=-6;j<7;j++) {
          const x=j*1.8+(row?.32:-.5)+rand()*.47, y=1.98+rand()*.85+.41*row;
          const r=1.07+rand(), c=row?p.rock:p.far;
          path(c,x-r*1.53,.9,x-r*.58,y-.67,x-r*.41,y-.57,x-r*.16,y-.2,x,y,x+r*.11,y-.06,x+r*.53,y-.79,x+r*.72,y-.88,x+r*1.63,.9);
          if (!row) continue;
          path(p.shade,x,y,x+.04,y-.35,x-.16,y-.53,x+.16,y-1.08,x+.12,1,x+r*1.33,1,x+r*.53,y-.79,x+r*.1,y-.07);
          path(id===2?'#ffe0ce':'#fffbe8',x-.79,y-.65,x-.13,y-.07,x,y,x+.21,y-.09,x+.57,y-.64,
            x+.31,y-.48,x+.35,y-.68,x+.09,y-.32,x-.09,y-.55,x-.05,y-.31,x-.48,y-.76,x-.38,y-.43);
          for(let k=0;k<25;k++) {
            const v=rand()*1.17+.26, u=(rand()-.62)*v;
            path(u>0?'#ceeaff52':'#ecffff80',x+u,y-v,x+u+.043,y-v+.03,x+u-.16,y-v-.24);
          }
        }
      }
      for(let j=0;j<2;j++) {
        const ridge=x=>1.57+.18*Math.sin(x*1.6+id)+.17*Math.cos(2.65*x+j*2)-j*.25;
        g.fillStyle=j?p.hill:p.ridge; g.beginPath(); g.moveTo(-10,-2);
        for(let i=0;i<=240;i++) {
          const x=i/12-10;
          g.lineTo(x,ridge(x));
        }
        g.lineTo(10,-2); g.fill();
        for(let i=0;i<280;i++) {
          const x=rand()*20-10, y=ridge(x);
          path(g.fillStyle,x-.06,y-.07,x,y+.19*rand(),x+.06,y-.07);
        }
      }
      // Short dry-brush marks, baked once at portal warm-up.
      for(let i=0;i<3700;i++) {
        g.fillStyle=i%2?'#ffffff0c':'#4030690c';
        g.fillRect(rand()*20-10,rand()*5,.024+rand()*.126,.005+rand()*.019);
      }
      g.restore();
    }
  });
  const geo=new PlaneGeometry(20,6.875,3,3);
  const pos=geo.attributes.position, uv=geo.attributes.uv;
  const xx=[-96,-10,10,96], yy=[96,3.4375,-3.4375,-96];
  for(let j=0;j<16;j++) {
    const row=Math.floor(j/4), col=j%4;
    pos.setXY(j,xx[col],yy[row]);
    uv.setXY(j,col<2?.001:.999,row<2?.99:.01);
  }
  const sky=place(new Mesh(geo,recessed(new MeshBasicMaterial({map,toneMapped:false}))),layer(size.view,1.8125,29));
  world.add(sky);
  const cloudLayer=place(new Group(),layer(size.view,0,15)); world.add(cloudLayer);
  const clouds=[], dummy=new Object3D();
  const rand=random(87);
  const texture=canvasTex(256,96,(g)=>{
    for(let j=0;j<40;j++) {
      g.fillStyle=j<15?'#fff0d2':'#fffdf4'; g.beginPath();
      g.ellipse(54+rand()*148,53+rand()*12-j*.42,16+rand()*35,8+rand()*17,0,0,7); g.fill();
    }
  });
  const mat=recessed(new MeshBasicMaterial({map:texture,toneMapped:false,alphaTest:.5}));
  const bank=new InstancedMesh(new PlaneGeometry(1.82,.48),mat,6);
  bank.frustumCulled=false; cloudLayer.add(bank);
  for(let i=0;i<6;i++) clouds.push({y:2.24+rand()*1.35,scale:.64+rand()*.55});
  return (t,id)=>{
    map.repeat.y=1/3; map.offset.y=(2-id)/3;
    mat.color.set(id===2?0x847fbf:id===1?0xffdb9a:0xffffff);
    for(let i=0;i<6;i++) {
      dummy.position.set((t*.047+i*2.84)%17-8.5,clouds[i].y,0);
      dummy.scale.setScalar(clouds[i].scale);
      dummy.updateMatrix(); bank.setMatrixAt(i,dummy.matrix);
    }
    bank.instanceMatrix.needsUpdate=true;
  };
}

const wood=0x703d30, chalk=0xfff7ce, flags=[0xf43535,0xffb91e,0x00abb7,0xffeecd,0xf95864];

function pine(b,p,x,y,z,h,id,rand) {
  b.rod(wood,x,y+h*.24,z,h*.047,h*.48,.72,5);
  if (id===1) {
    b.stone(rand()<.5?0xe6441a:0xff9c0a,x,y+h*.63,z,h*.358,h*.419,h*.342);
    b.stone(0xffbd1e,x+h*.124,y+h*.8,z,h*.25,h*.28,h*.26);
    for(let i=0;i<4;i++) b.stone(0xc62013,x+h*(rand()-.5)*.45,y+h*(.45+rand()*.33),z+h*.298,h*.047,h*.055,h*.047);
  } else {
    for(let j=0;j<3;j++) {
      const r=h*(.3-.059*j), a=y+h*(.383+j*.204);
      b.rod(j===2?p.tip:p.forest,x,a,z,r,h*.449,.025,7);
      if(id===2 && j<2) b.rod(p.tip,x,a+h*.05,z,r*.93,h*.39,.025,7);
    }
  }
}

function cottage(b,p,x,y,z,k,id) {
  const wall=id===2?wood:p.lime;
  b.box(wall,x,y+k*.25,z,k*.77,k*.5,k*.53);
  b.box(wall,x,y+k*.48,z,k*.53,k*.53,k*.51,Math.PI/4);
  b.box(wood,x,y+k*.198,z+k*.27,.13*k,.38*k,.026*k);
  b.box(wood,x-.193*k,y+.728*k,z,.117*k,.369*k,.12*k);
  for(const side of [-1,1]) {
    b.box(p.roof,x+side*.213*k,y+.651*k,z,.674*k,.106*k,.758*k,-side*.71);
    if(id===2) b.box(0xfffbfc,x+side*.215*k,y+.717*k,z,.68*k,.062*k,.79*k,-side*.71);
    b.box(wood,x+side*.352*k,y+.249*k,z+.269*k,.044*k,.54*k,.028*k);
    b.box(0x422839,x+side*.219*k,y+.28*k,z+.27*k,.163*k,.19*k,.042*k);
    b.box(0xffcb4b,x+side*.219*k,y+.28*k,z+.299*k,.119*k,.143*k,.014*k);
    b.box(wood,x+side*.219*k,y+.28*k,z+.308*k,.014*k,.14*k,.007*k);
    b.box(p.roof,x+side*.219*k,y+.166*k,z+.291*k,.207*k,.044*k,.088*k);
  }
  b.box(wood,x,y+.48*k,z+.278*k,.782*k,.048*k,.04*k);
  b.bud(0xffcc63,x,y+.645*k,z+.251*k,.059*k,.059*k,.029*k);
}

function village(world, size, batch, id) {
  const p=seasons[id], rand=random(308+id), b=batch();
  const mid=place(new Group(),layer(size.view,.94,6.7)); world.add(mid);
  b.box(p.sod,0,-.65,-.25,32,1.37,1.14);
  for(let j=0;j<30;j++) {
    const x=16*rand()-8, y=.24*Math.sin(x*1.7+id);
    b.stone(p.grass,x,y-.28,-.47,1.32,.48,.61);
    if(Math.abs(x)>.63) pine(b,p,x,y,-.4,.44+.87*rand(),id,rand);
  }
  const town=[[-3.85,-2.57,1.78,4.67],[-4.97,-4.15,.42,3.67],[-4.7,-3.82,-2.99,1.46,2.38,3.3,4.42]][id];
  for(let j=0;j<town.length;j++) cottage(b,p,town[j],.036,.166,.764+.36*rand(),id);
  const mx=[-1.46,2.33,-1.83][id];
  b.rod(p.lime,mx,.563,.051,.292,1.066,.64,9);
  b.rod(p.roof,mx,1.219,.051,.31,.41,.02,9);
  b.box(wood,mx,.19,.31,.148,.34,.073);
  const wheel=batch();
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2, x=Math.cos(a), y=Math.sin(a);
    wheel.box(wood,.32*x,.32*y,0,.69,.037,.034,a);
    wheel.box(chalk,.474*x-.051*y,.474*y+.051*x,.022,.403,.103,.018,a);
    wheel.box(p.roof,.66*x-.051*y,.66*y+.051*x,.033,.034,.11,.018,a);
  }
  wheel.bud(0xed9325,0,0,.031,.091,.091,.076);
  const mill=wheel.mesh(mid,true); mill.position.set(mx,.937,.397);
  // Little spectators step forward at the fence.
  for(let j=0;j<19;j++) {
    const x=rand()*10-5;
    if(Math.abs(x-mx)<.42) continue;
    b.rod(flags[j%5],x,.15,.58,.065,.178,.56,6);
    b.bud(0xffc28a,x,.266,.58,.071,.072,.069);
    b.rod(flags[(j+1)%5],x,.333,.58,.085,.085,.22,7);
  }
  for(let i=-13;i<=13;i++) b.box(wood,i*.434,.117,.724,.052,.27,.049);
  b.box(0xa06637,0,.175,.73,11.7,.048,.048);
  b.mesh(mid,true);
  const banks=batch();
  const sides=place(new Group(),layer(size.view,0,1.06)); world.add(sides);
  for(let i=0;i<2;i++) {
    const sign=i?-1:1;
    for(let j=0;j<10;j++) {
      const x=sign*(5.71+rand()*1.24), y=rand()*4-3.6;
      banks.stone(p.sod,x,y,-.08,.62,.76,.47);
      pine(banks,p,x,y+.17,.05,rand()*.8+.73,id,rand);
    }
  }
  banks.mesh(sides,true);
  return {mid,sides,mill};
}

function courses(world,size,batch) {
  const dirt=seasons.map(()=>batch()), woodwork=batch();
  const rand=random(88);
  // Continuous folded hillside. Vertices at the back and lip of each
  // horizontal path are shared with the sloping meadow up to the next.
  for(let i=0;i<5;i++) {
    const f=size.lanes[i], next=size.lanes[i+1] || layer(size.view,1.083,4.74);
    const rows=[
      [next,.254,-.073,'sod'],
      [next,.302,-.169,'sod'],
      [next,.333,-.287,'grass'],
      [f,-.326,.068,'grass'],
      [f,-.241,-.011,'bank'],
      [f,-.167,-.011,'lane'],
      [f,.162,-.011,'lane'],
      [f,.222,-.026,'bank'],
      [f,.254,-.073,'sod'],
    ];
    if(i===0) rows.push([f,.27,-.47,'sod']);
    for(let row=0;row<rows.length;row++) {
      const [v,dz,dy,key]=rows[row];
      for(let j=0;j<=64;j++) {
        const u=j/64*17-8.5, ridge=Math.sin(2.1*u+i)+Math.sin(5.3*u+i*1.3)*.3;
        const rough=(row===0||row===8)?0:(rand()-.5)*(key==='lane'?.012:.043)+(row===2||row===3?.042*ridge:0);
        const x=v.x+u*v.scale, y=v.y+(dy+rough)*v.scale, z=v.z+dz;
        const shade=.87+rand()*.14+(row===2||row===3?.081*ridge:0);
        for(let k=0;k<3;k++) {
          const b=dirt[k], idx=b.vertex(x,y,z,seasons[k][key],null,shade);
          if (row && j) b.face(idx-66,idx-1,idx,idx-66,idx,idx-65);
        }
      }
    }
    const at=(x,y,z)=>[f.x+x*f.scale,f.y+y*f.scale,f.z+z];
    // Pale stone path flecks, daisies, little bluebells and grass blades.
    for(let j=0;j<65;j++) {
      const u=rand()*12-6, size=.018+rand()*.04;
      woodwork.box(j%3===0?0xc4984a:chalk,...at(u,-.006,rand()*.38-.22),size,.009,size*.34,0,0,rand()*.36);
      if(j%2===0) {
        const stem=at(u,.128+rand()*.1,-.263);
        woodwork.beam(0x558e33,at(u,0,-.251),stem,.011,.49,4);
        woodwork.stone([chalk,0xff9d22,0x9680ed,0xff6368][j/2%4],...stem,.032,.03,.029);
      }
    }
    // Scatter meadow tufts in clumps across the sunlit slopes.
    for(let j=0;j<(i===4?0:88);j++) {
      const x=rand()*12-6, y=.182+rand()*.318;
      const z=-.302, h=.05+rand()*.055;
      const tint=j%3===0?0x649721:0xd1e952;
      for(let k=0;k<3;k++) {
        const c=woodwork.vertex(...at(x-.026,y,z),tint,null,.69);
        woodwork.vertex(...at(x+.026,y,z),tint,null,.69);
        woodwork.vertex(...at(x+(k-1)*.077,y+h*(k===1?1.28:.8),z+.019),tint);
        woodwork.face(c,c+1,c+2);
      }
    }
    for (const side of [-1,1]) {
      const post=side*5.17;
      woodwork.rod(wood,...at(post,.217,-.19),.037,.434*f.scale);
      woodwork.bud(0xffca42,...at(post,.45,-.19),.055,.055,.055);
    }
  }
  const variants=dirt.map(b=>{
    const m=b.mesh(world,true); m.material.side=DoubleSide; return m;
  });
  woodwork.mesh(world,true);
  return variants;
}

// A spring runs along the foot of the slope, into the room-side reveal.
function brook(world,size,batch) {
  const root=place(new Group(),layer(size.view,-3.07,.384)); world.add(root);
  const b=batch(), ripples=batch(), rand=random(299);
  b.box(0x209cb0,0,-.84,-.273,27,1.72,.585);
  b.box(0x60e3df,0,.021,-.131,25,.021,.34);
  for(let j=0;j<43;j++) {
    const x=rand()*14-7;
    b.stone(j%2?0x749897:0x58787d,x,.04,-.271,.25+rand()*.262,.135+rand()*.124,.147);
    ripples.box(0xc9fff8,x,.048+rand()*.021,-.147+rand()*.179,rand()*.23+.062,.012,.023);
  }
  const x=-4.18;
  for(let j=-4;j<=4;j++) {
    const y=.235-.006*j*j;
    b.box(0xae5629,x+j*.133,y,-.098,.13,.066,.343,-j*.092);
    if(j%2===0) b.box(wood,x+j*.133,y+.058,.057,.035,.192,.04);
    if(j<4) b.beam(0xe2924a,[x+j*.133,y+.139,.05],[x+(j+1)*.133,y+.133-.012*j,.05],.02);
  }
  b.mesh(root,true);
  return ripples.mesh(root,true);
}

export function landscape(world,size,batch) {
  const horizon=horizons(world,size), tracks=courses(world,size,batch);
  const sets=seasons.map((p,i)=>village(world,size,batch,i));
  const water=brook(world,size,batch);
  const shadowTex=canvasTex(64,64,g=>{
    const c=g.createRadialGradient(32,32,0,32,32,32);
    c.addColorStop(0,'#441806b0'); c.addColorStop(1,'#46190d00');
    g.fillStyle=c; g.fillRect(0,0,64,64);
  });
  const soft=recessed(new MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,side:DoubleSide}));
  return {
    shadow(root) {
      const m=new Mesh(new PlaneGeometry(1.12,.318),soft);
      m.rotation.x=-Math.PI/2; m.position.y=.004; root.add(m); return m;
    },
    draw(t,round) {
      const id=round%sets.length;
      horizon(t,id);
      for(let i=0;i<sets.length;i++) {
        sets[i].mid.visible=sets[i].sides.visible=tracks[i].visible=i===id;
      }
      sets[id].mill.rotation.z=t*(id===2?.35:.7);
      water.position.x=.18*Math.sin(t*1.58);
    },
  };
}
