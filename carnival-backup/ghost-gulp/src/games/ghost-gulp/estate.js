import {
  AlwaysStencilFunc, Color, EqualStencilFunc, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, ReplaceStencilOp, Shape, ShapeGeometry, Vector4,
} from '@iwsdk/core';
import { lacquer, random, TAU, turn, vec } from './craft.js';
import { heavens } from './sky.js';
import { dollhouse } from './theatre.js';
import { rooms } from './cast.js';
import { clamp, smooth } from './math.js';

const ink=0x19153a, slate=0x35325e, eaves=0x7867a7, trim=0xc57854;
const mustard=0xffbe47, cream=0xffed93, wine=0x793954;
const themes=rooms.map(room=>room.name);
const bays=[
  [0,-.025,-.327,.061],[-.245,.106,-.409,.043],[.237,.018,-.415,.044],
  [-.245,-.102,-.409,.044],[.237,-.146,-.415,.041],
];

function mask(parent,w,h) {
  const x=w*.5-.004,y=h*.5-.004,r=Math.min(.05,.08*Math.min(w,h))-.004;
  const s=new Shape();
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    s.absarc(i===0||i===3?x-r:r-x,i<2?y-r:r-y,r,a,a+Math.PI/2,false);
  }
  const cut=new Mesh(new ShapeGeometry(s,5),new MeshBasicMaterial({
    colorWrite:false,depthTest:false,depthWrite:false,
    stencilWrite:true,stencilWriteMask:128,stencilRef:128,stencilFunc:AlwaysStencilFunc,
    stencilZPass:ReplaceStencilOp,
  }));
  cut.renderOrder=-90;
  parent.add(cut);
}

function turret(b,x,y,z,r,h,lean) {
  // Overhanging fish-scale shingles. Offset every other course.
  const roof=[[.03,0],[1.18,0]];
  const radius=u=>.032+.45*(1-u)+.74*(1-u)**3;
  for(let j=0;j<8;j++){
    const u=j/8;
    roof.push([radius(u),u+.018],[radius(u+.125)-.05*(1-u),u+.125]);
  }
  b.gloss=.25;
  b.add(turn(roof,32,(p,a,j)=>{
    p.x+=lean*p.y**2;
    if(j>=2) p.y+=.022*Math.cos(8*a+Math.floor(j/2)*Math.PI)*(1-p.y);
  }),0x365790,x,y,z,r,h,r);
  b.ring(trim,x,y,z,r*1.18,.006,Math.PI/2);
  for(let i=0;i<8;i++){
    const a=TAU*i/8,u=Math.sin(a)*r,v=Math.cos(a)*r;
    b.line(trim,x+u*1.22,y+.006,z+v*1.22,x+u*.59+lean*r*.06,y+h*.25,z+v*.59,.003,.0018);
    b.oval(mustard,x+u*1.181,y-.004,z+v*1.181,.006,.011,.006,6);
  }
  const tip=x+lean*r;
  b.line(ink,tip,y+h-.02,z,tip,y+h+.064,z,.006,.002);
  b.oval(mustard,tip,y+h,z,.012,.014,.012,8);
  b.nugget(0xd3465c,tip+.042,y+h+.041,z,.05,.016,.006,0,0,-.13);
  b.nugget(cream,tip+.032,y+h+.042,z+.005,.005,.007,.002);
  b.gloss=.07;
}

function mansion(b) {
  // Wing towers have different floor lines, leaning spires and iron balconies.
  for(const side of [-1,1]) {
    const x=side<0?-.245:.237,y=side<0?.214:.125,z=-.522;
    b.tube(side<0?0x51497f:0x4a4177,x,(y-.34)/2,z,.127,.34+y,.112,10);
    for(let i=0;i<4;i++) {
      b.tube(i%2?eaves:slate,x,y-i*.179,z,.13,.018,.128,10);
      b.tube(ink,x,y-i*.179-.016,z,.129,.015,.115,10);
    }
    for(const s of [-1,1]){
      b.line(ink,x+s*.085,-.305,z+.093,x+s*.079,y,z+.082,.009,.007);
      for(let j=0;j<3;j++){
        b.light=1;
        b.box(mustard,x+s*.107,y-.082-.153*j,z+.061,.029,.072,.01,0,s*.88,0);
        b.light=0;
        b.box(ink,x+s*.112,y-.076-.153*j,z+.068,.038,.006,.011,0,s*.88,0);
      }
    }
    turret(b,x,y,z,.127,side<0?.24:.161,side*.39);
    // Tall chimneys with offset caps and lip masonry.
    const cx=x-side*.11;
    b.line(wine,cx,.01,z-.071,cx-side*.036,y+.12,z-.071,.036,.027,4);
    b.box(trim,cx-side*.036,y+.12,z-.071,.068,.023,.068);
    b.box(ink,cx-side*.036,y+.134,z-.071,.053,.006,.054);
  }
  b.box(0x514173,0,-.119,-.56,.63,.361,.257);
  b.box(0x614875,0,-.128,-.448,.298,.414,.216);
  for(let i=0;i<14;i++) b.box(i%2?0x765482:0x664370,0,.067-.028*i,-.336,.276,.022,.009);
  for(const s of [-1,1]){
    // Gable, scalloped bargeboards, cross-beams and hooded porch.
    b.box(ink,.092*s,.159,-.489,.306,.037,.385,0,0,-s*.84);
    b.box(0x8c579b,.092*s,.179,-.489,.313,.018,.391,0,0,-s*.84);
    for(let i=0;i<10;i++) {
      const y=.279-.0219*i;
      b.box(0x583c71,0,y,-.431,.016+.037*i,.023,.192);
      b.oval(trim,s*(.015+.019*i),y-.017,-.302,.013,.014,.007,6);
    }
    b.line(0xe79050,s*.007,.287,-.285,s*.193,.078,-.285,.005,.007);
    b.line(ink,s*.056,.197,-.294,s*.137,.108,-.294,.006,.004);
    b.ring(trim,s*.108,.091,-.292,.018,.003);
    b.line(ink,s*.139,.084,-.32,s*.12,-.308,-.32,.015,.018);
    b.line(trim,s*.132,-.082,-.309,s*.08,-.142,-.309,.006);
    b.box(0x8c4b63,s*.045,-.126,-.285,.134,.018,.099,0,0,-.19*s);
    b.box(mustard,s*.045,-.133,-.234,.134,.006,.006,0,0,-.19*s);
    b.box(ink,s*.094,-.225,-.296,.014,.168,.014);
    b.tube(trim,s*.094,-.295,-.296,.02,.031,.015,8);
    b.tag=s;
    b.box(slate,s*.041,-.198,-.32,.069,.173,.027,0,0,s*.041);
    b.light=1;
    b.box(cream,s*.04,-.181,-.305,.041,.06,.007);
    b.light=0;
    b.box(wine,s*.04,-.176,-.298,.046,.006,.01);
    b.oval(mustard,s*.014,-.227,-.302,.007,.007,.008,6);
    b.tag=0;
  }
  for(let i=0;i<4;i++)
    b.box(i%2?slate:eaves,0,-.283-i*.011,-.29+.022*i,.213+i*.012,.018,.048);
  for(const [x,y,z,r] of bays) {
    b.box(ink,x,y,z-.007,2.48*r,2.77*r,.032);
    b.tube(ink,x,y+.99*r,z,1.23*r,.025,1.23*r,14,Math.PI/2);
    b.light=1;
    b.tube(mustard,x,y+.99*r,z+.014,.96*r,.006,.96*r,14,Math.PI/2);
    b.box(0xff9732,x,y,z+.011,r*2,2.35*r,.008);
    b.light=0;
    for(const side of [-1,1]) {
      b.line(trim,x+side*r*1.29,y-.94*r,z+.028,x+side*r*1.29,y+r,z+.028,.0028);
      b.nugget(mustard,x+side*r*1.29,y+r,z+.028,.005,.013,.005);
      b.box(eaves,x+side*r*1.13,y,z+.019,.012,2.8*r,.021);
      b.line(ink,x,y+.94*r,z+.021,x+side*.67*r,y+1.73*r,z+.021,.004);
    }
    b.ring(trim,x,y+.99*r,z+.016,1.13*r,.003);
    b.nugget(cream,x,y+1.61*r,z+.022,.006,.012,.004);
    b.box(trim,x,y-1.35*r,z+.014,2.88*r,.016,.061);
    b.box(ink,x,y-1.55*r,z+.014,2.62*r,.009,.046);
  }
}

function casements(b) {
  for(let i=0;i<bays.length;i++){
    const [x,y,z,r]=bays[i];
    for(const side of [-1,1]) {
      b.tag=side*(i+1);
      const cx=x+side*r*.5;
      b.box(wine,cx,y,z+.027,r,2.48*r,.015);
      b.light=1;
      b.box(cream,cx,y+.21*r,z+.036,r*.76,1.76*r,.006);
      b.box(0xffb026,cx,y-.52*r,z+.04,r*.75,.29*r,.003);
      b.box(0xfffbcd,cx,y+.89*r,z+.04,r*.75,.32*r,.003);
      b.light=0;
      for(let j=0;j<3;j++) b.box(ink,cx,y+r*(.72-j*.58),z+.04,r,.005,.012);
      b.box(trim,cx,y-.94*r,z+.041,.72*r,.16*r,.008);
      for(const h of [-1,1]) b.oval(mustard,x+side*r,y+h*r*.85,z+.041,.006,.011,.009,6);
    }
  }
}

function grounds(b) {
  const rng=random(83);
  const leaf=new Shape();
  leaf.moveTo(0,-1);
  leaf.lineTo(-1,.11);leaf.lineTo(-.39,.01);leaf.lineTo(0,1);
  leaf.lineTo(.39,.01);leaf.lineTo(1,.11);
  const maple=new ShapeGeometry(leaf);
  b.box(0x22204b,0,-.464,-2.1,14,.256,4.19);
  for(let i=0;i<47;i++){
    const x=rng()*9-4.5;
    b.oval(i%2?0x423372:0x393a75,x,-.44,-1-rng()*2,.48,.12+rng()*.36,.51,10);
    for(let j=0;j<3;j++) b.tube(0x292256,x,-.19+j*.092,-1.25-i%4*.32,.161-j*.032,.32,0,6);
  }
  // Sweeping flagstone drive, with low hedges on both sides.
  for(let i=0;i<13;i++) {
    const u=i/13, x=.056*Math.sin(u*5.47), z=-.213+.0156*i;
    b.box(i%2?0x89729d:0x706797,x,-.318,z,.131+.039*u,.014,.024,0,.14*Math.cos(i*.51));
    for(const s of [-1,1]) b.shard(0xad846e,x+s*(.073+.017*u),-.324,z,.011,.013,.013);
  }
  for(const side of [-1,1]){
    // A pair of carriage lanterns, with little brass spires and iron frames.
    const x=.161*side;
    b.line(ink,x,-.34,-.099,x,-.127,-.099,.013,.007);
    b.tube(trim,x,-.158,-.099,.013,.016,.009,8);
    b.tube(ink,x,-.125,-.099,.017,.017,.029,6);
    b.tube(ink,x,-.055,-.099,.038,.026,.009,6);
    b.oval(mustard,x,-.041,-.099,.006,.009,.006,6);
    b.light=.88;
    b.tube(cream,x,-.092,-.099,.021,.049,.028,6);
    b.light=0;
    for(let i=0;i<6;i++){
      const u=Math.sin(i*TAU/6),v=Math.cos(i*TAU/6);
      b.line(wine,x+u*.022,-.118,-.099+v*.022,x+u*.03,-.067,-.099+v*.03,.0026,.002,4);
    }
    for(let i=0;i<15;i++) {
      const x=side*(.163+.043*i), z=-.108-.044*Math.cos(i*.46);
      b.box(0x432345,x,-.274,z,.024,.117+rng()*.046,.017,0,0,rng()*.38-.19);
      b.shard(trim,x,-.201,z,.017,.025,.013);
      if(i) for(let j=0;j<2;j++) b.line(0x653855,x,-.251-j*.045,z,x-side*.046,-.252-j*.045,z,.008);
    }
    for(let i=0;i<78;i++) {
      const x=side*(.124+rng()*.69),z=-.029-rng()*.361;
      b.shard(i%4?0x234465:0x287778,x,-.324,z,.021+rng()*.052,.012+rng()*.055,.04);
      if(i%4===0) b.shard(i%8?0xffbb3f:0xe85732,x,-.279,z,.012,.012,.012);
    }
    for(let i=0;i<3;i++) {
      const x=side*(.522+i*.26), z=-.267-i*.319;
      const h=i*.085+(side<0?.3:.348);
      b.line(ink,x,-.33,z,x+.068*side,h*.58-.33,z,.041,.023);
      const X=x+side*.043;
      for(let j=0;j<6;j++){
        const a=j*2.38, dx=Math.cos(a)*.141, dy=Math.sin(a)*.068;
        b.line(0x48264d,X,-.33+h*.47,z,X+dx,-.32+h+dy,z-.028,.017,.006);
        for(let k=0;k<8;k++) {
          const px=X+dx+.076*rng()-.038,py=h+dy-.251-.13*rng();
          const pz=z-rng()*.084;
          const dye=[0x75214b,0xba3545,0xed5832,0x872550][k%4];
          b.nugget(dye,px,py,pz,.085,.078,.091,0,a,k);
          // Clusters of pointed leaves catch a broken rim of sunset.
          b.tag=2;
          if(k%2) for(let f=0;f<4;f++){
            const t=f*2.4+.8*k;
            b.add(maple,[0xc8293a,0xf76428,0xf8952f,0xffbc57][f],px+.057*Math.cos(t),
              py+.042*Math.sin(t)+.029,pz+.074,.023,.029,.01,.3*Math.cos(t),.55*Math.sin(t),t);
          }
          b.tag=0;
        }
      }
    }
    for(let i=0;i<3;i++){
      const x=side*(.149+.046*i),z=-.062-.031*i;
      for(let k=0;k<7;k++) b.oval(k%2?0xdc5526:0xff8321,x+.018*Math.cos(k*.898),-.292,z+.018*Math.sin(k*.898),.018,.031,.018,6);
      b.line(0x548045,x,-.265,z,x+.009,-.248,z,.005);
    }
  }
}

// Local light pools just above the glass of each lamp and window. An
// analytic falloff on seven small quads keeps them cheap in both eyes.
function poolsOfLight(parent,cast,night) {
  const halos=cast(),card=new PlaneGeometry();
  for(const [x,y,z,r] of bays) {
    halos.tag=1;
    halos.add(card,cream,x,y+.3*r,z+.055,r*4,r*5.6,1);
  }
  halos.tag=0;
  for(const side of [-1,1]) halos.add(card,mustard,side*.161,-.092,-.066,.139,.144,1);
  const mat=lacquer(night.uniforms,{
    varyings:'varying vec2 tile; varying float glow;',
    motion:`
      tile=2.*uv-1.;
      glow=(1.-pose.z)*(.94+.06*sin(clock*3.2+position.x*94.));
      paint=mix(vec3(1.,.42,.105),face.rgb*.76+vec3(.23,.11,.02),part);
    `,
    surface:`
      float falloff=max(0.,1.-dot(tile,tile));
      float intensity=glow*falloff*falloff*mix(.44,.21,details.x);
      c=paint;
    `,alpha:'intensity',
  });
  mat.transparent=true;mat.depthWrite=false;mat.forceSinglePass=true;
  const mesh=halos.mount(parent,mat);
  const uv=new Float32Array((bays.length+2)*8);
  for(let i=0;i<uv.length;i+=8) uv.set(card.attributes.uv.array,i);
  mesh.geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
}

// Cut-paper charms drift out of the eaves. One little silhouette per hunt.
// Select an existing mesh on the chapter change, never rebuild in play.
function charms(parent,night,cast) {
  const cuts=[
    [[0,1],[.21,.29],[.95,.3],[.38,-.16],[.58,-.91],[0,-.5],[-.58,-.91],[-.38,-.16],[-.95,.3],[-.21,.29]],
    [[-1,-.38],[-.5,.04],[-.42,.36],[-.06,.63],[.4,.5],[.51,.3],[1,.38],[.5,-.03],[.4,-.39],[0,-.62],[-.4,-.45],[-.51,-.28]],
    [[-1,.38],[-.52,.44],[-.2,.21],[-.14,.49],[0,.31],[.14,.49],[.2,.21],[.52,.44],[1,.38],[.63,-.18],[.25,-.09],[0,-.44],[-.25,-.09],[-.63,-.18]],
    [[0,-1],[-.12,-.36],[-.63,-.25],[-.82,.22],[-.45,.18],[-.66,.65],[-.23,.39],[0,1],[.23,.39],[.66,.65],[.45,.18],[.82,.22],[.63,-.25],[.12,-.36]],
    [[.12,1],[.69,.54],[.72,.22],[.29,.44],[.29,-.52],[.06,-.84],[-.47,-.88],[-.64,-.59],[-.44,-.26],[.12,-.21]],
    [[.31,.99],[-.13,.66],[-.28,.25],[-.17,-.25],[.31,-.51],[.84,-.4],[.4,-.88],[-.27,-.86],[-.75,-.39],[-.79,.34],[-.36,.86]],
    [[0,1],[-.05,.22],[.42,.47],[.69,-.36],[.41,-.82],[0,-.96],[-.53,-.7],[-.73,-.29],[-.48,.51],[-.36,.11]],
    [[0,1],[.63,.07],[.76,-.31],[.48,-.8],[0,-.96],[-.48,-.8],[-.76,-.31],[-.63,.07]],
    [[-1,.31],[-.42,.83],[.42,.83],[1,.31],[0,-.91]],
    [[-.1,-.94],[-.1,.15],[-.4,.42],[-.32,.8],[0,.99],[.32,.8],[.4,.42],[.1,.15],[.1,-.94]],
    [[.12,1],[-.74,-.08],[-.14,-.08],[-.48,-1],[.74,.21],[.15,.21]],
    [[-.58,1],[.58,1],[.16,.06],[.58,-1],[-.58,-1],[-.16,.06]],
  ];
  const material=lacquer(night.uniforms,{motion:`
    float a=clock*(.108+.017*mod(part,3.))+part*.73;
    float f=fract(a);
    float rise=step(5.9,pose.w)*step(pose.w,6.1);
    p.xy=spin(.52*sin(a*8.)+part*.25)*p.xy;
    p.x*=.66+.34*cos(a*17.);
    p*=.014*sin(3.14159*f);
    p+=vec3(sign(part-9.5)*(.23+.31*fract(part*.37))+.06*sin(a*9.),
      .47-.79*mix(f,1.-f,rise),-.21-.43*fract(part*.42));
    paint=face.rgb*1.19+.15;
  `});
  const pools=cuts.map(points=>{
    const s=new Shape();
    s.moveTo(...points[0]);
    for(let i=1;i<points.length;i++) s.lineTo(...points[i]);
    const geo=new ShapeGeometry(s), batch=cast();
    batch.light=1;
    for(let i=0;i<20;i++) {
      batch.tag=i;
      batch.add(geo,cream,0,0,0);
    }
    const obj=batch.mount(parent,material);
    obj.visible=false;
    obj.frustumCulled=false;
    return obj;
  });
  let previous;
  return i=>{
    if(previous) previous.visible=false;
    previous=pools[i];
    previous.visible=true;
  };
}

function clockwork(parent,cast,night) {
  const face=cast();
  face.tube(ink,0,.154,-.316,.077,.034,.077,24,Math.PI/2);
  face.gloss=.6;
  face.ring(0xd59250,0,.154,-.292,.047,.0017);
  face.tube(0x2b3865,0,.154,-.297,.045,.012,.045,24,Math.PI/2);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    face.shard(i%2?0x82618c:trim,.022*Math.sin(a),.154+.022*Math.cos(a),-.29,
      .006,i%2?.014:.022,.003,0,0,-a);
  }
  face.ring(trim,0,.154,-.293,.072,.006);
  face.light=1;
  for(let i=0;i<40;i++) {
    const a=i*TAU/40;
    face.tag=i+1;
    face.box(i%5?0xffde94:0x7dffe6,.059*Math.sin(a),.154+.059*Math.cos(a),-.291,.004,i%5?.008:.018,.004,0,0,-a);
  }
  face.tag=0;
  face.oval(mustard,0,.154,-.281,.009,.009,.007,8);
  const timer=lacquer({...night.uniforms,pose:{value:new Vector4(40,0,0,0)}},{motion:`
    if(part>0.) {
      if(part>pose.x) paint*=.09;
      else if(pose.x<=10.) paint=vec3(1.,.21,.09);
    }`});
  face.mount(parent,timer);
  const hand=cast();
  hand.light=1;
  hand.nugget(cream,0,.022,0,.006,.033,.004);
  const needle=hand.mount(parent,night);
  needle.position.set(0,.154,-.285);
  const lights=[];
  for(let i=0;i<3;i++) {
    const lamp=cast();
    lamp.light=1;
    lamp.oval(i===2?0x64ffe6:0xffb94f,0,0,0,.024,.024,.015,12);
    lamp.ring(ink,0,0,0,.025,.003);
    const l=lamp.mount(parent,night);
    l.position.set((i-1)*.064,-.131,-.253);
    lights.push(l);
  }
  return (s,t)=>{
    timer.uniforms.pose.value.x=Math.ceil(40*s.progress);
    needle.rotation.z=-TAU*s.progress;
    for(let i=0;i<3;i++){
      const on=s.phase==='opening' ? i>=3-s.beat : i<s.chapter || s.phase==='boss' || s.phase==='award';
      lights[i].scale.setScalar(on?1.17+.13*Math.cos(t*11+i):.37);
    }
  };
}

export function estate(parent,cast,base,w,h,eye) {
  mask(parent,w,h);
  const inside=new Group();
  parent.add(inside);
  const scale=Math.min(w/1.1,h/.66,1.65);
  // A fixed, entry-time off-axis composition. Subsequent head motion gives
  // true parallax and never drags the mansion along with the player.
  const sx=clamp(eye.x/Math.max(.55,eye.z),-.46,.46);
  const sy=clamp(eye.y/Math.max(.55,eye.z),-.46,.46);
  inside.matrixAutoUpdate=false;
  inside.matrix.set(scale,0,sx*scale,0, 0,scale,sy*scale,0, 0,0,scale,0, 0,0,0,1);
  const hinges=bays.map(([x,,z,r])=>new Vector4(x,z+.028,r,0));
  const doors=bays.map(([x,y,z,r])=>{
    const p=vec(x,y,z+.018).applyMatrix4(inside.matrix);
    return {x:p.x,y:p.y,z:p.z,r:r*.89*scale};
  });
  const hue=new Color(0xffcc83), tint=new Vector4(), pulse=new Vector4();
  const night=lacquer({...base,face:{value:tint},pose:{value:pulse}},{motion:`
    if(part==2.){
      p.xy+=.005*vec2(sin(clock*2.+position.x*23.),sin(clock*3.+position.y*51.));
    } else if(part!=0.){
      vec2 pivot=vec2(sign(part)*.077,-.32);
      p.xz=pivot+spin(-part*pose.x)*(p.xz-pivot);
    }
    paint*=mix(vec3(1.),face.rgb*.79+.47,.66);
    if(finish.z>.9) paint=(paint*.67+face.rgb*.58)*(1.+pose.y);
    p.x+=.007*pose.z*sin(clock*34.)*smoothstep(-.29,.23,p.y);
  `,surface:`
    c*=1.-.64*pose.z;

    c=mix(c,vec3(.18,.114,.39),smoothstep(.82,4.,-local.z)*.64);
    c+=.036*vec3(.24,.52,1.)*max(0.,n.y);
    c+=.064*vec3(.23,.77,1.)*rim*smoothstep(-.32,.21,local.y);
  `});
  const scenery=cast();
  // Paint bounce light and contact shadows into the merged vertex colours
  // once, in estate coordinates. No lighting textures or dynamic shadows.
  const bulbs=[...bays,[-.161,-.092,-.099,.048],[.161,-.092,-.099,.048],[0,-.22,-.272,.06]];
  scenery.dye=(c,p,b)=>{
    if(b.light>.5) return;
    const occlusion=smooth((p.y+.36)/.23);
    const moon=smooth((p.y+.09)/.4)*(.8+.2*Math.sin(p.x*83+p.z*51));
    c.multiplyScalar(.55+occlusion*.43);
    c.b+=.092*moon;
    c.g+=.042*moon;
    if(p.z<-.8 || Math.abs(p.x)>.63) return;
    for(const [x,y,z,r] of bulbs){
      const d=((x-p.x)**2+(y-p.y)**2*.61+(z-p.z)**2)/(r*r);
      const glow=.59/(1+d*d*.29);
      c.r+=glow;
      c.g+=glow*.24;
      c.b+=glow*.036;
    }
  };
  grounds(scenery); mansion(scenery);
  scenery.mount(inside,night);
  const dim=heavens(inside,cast,night);
  const theatre=dollhouse(inside,cast,base);
  const cat=cast();
  cat.oval(ink,0,0,0,.021,.029,.017,10);
  cat.oval(ink,0,.034,.004,.027,.022,.022,10);
  for(const s of [-1,1]) {
    cat.line(ink,s*.014,.044,0,s*.024,.067,.001,.013,.001);
    cat.light=1;
    cat.oval(0xffdc68,s*.012,.036,.024,.006,.004,.003,6);
    cat.light=0;
  }
  cat.tag=1;
  cat.line(ink,.01,-.01,0,.045,-.005,0,.006);
  cat.line(ink,.045,-.005,0,.056,.028,0,.006,.004);
  const familiar=cat.mount(inside,lacquer(base,{motion:`
    if(part>0.) p.y+=.37*p.x*sin(clock*3.2);
    if(finish.z>.5) p.y=.036+(p.y-.036)*smoothstep(.0,.07,abs(sin(clock*.88)));
  `}));
  familiar.position.set(.127,.169,-.316);
  const smoke=cast();
  for(let i=0;i<14;i++){
    smoke.tag=i;
    smoke.oval(0x978ac3,0,0,0,.039,.03,.022,8);
  }
  const steam=smoke.mount(inside,lacquer(base,{alpha:'.29*(1.-rim)',motion:`
    float f=fract(clock*.41+part*.144);
    float side=step(6.5,part);
    p*=sin(3.14159*f);
    p+=vec3(mix(-.099,.091,side)+.132*f+.016*sin(clock*2.+f*9.),
      mix(.344,.255,side)+.264*f,-.596);
  `}));
  steam.frustumCulled=false;
  steam.material.transparent=true;
  steam.material.depthWrite=false;
  steam.material.forceSinglePass=true;
  poolsOfLight(inside,cast,night);
  const weather=charms(inside,night,cast);
  const updateClock=clockwork(inside,cast,night);
  const eyes=cast();
  for(const side of [-1,1]) {
    eyes.light=1;
    eyes.oval(0xffd164,side*.083,.025,.01,.068,.041,.016,14,0,0,side*.37);
    eyes.oval(ink,side*.073,.024,.024,.018,.036,.008,10);
    eyes.oval(cream,side*.066,.037,.03,.009,.011,.004,8);
  }
  const stare=eyes.mount(inside,night);
  stare.position.z=-.23;
  const doorsMat=lacquer({...base,hinges:{value:hinges},face:{value:tint},pose:{value:pulse}},{motion:`
    if(finish.z>.9) paint=(paint*.71+face.rgb*.53)*(1.+pose.y);
    paint*=1.-pose.z*.7;
    vec4 h=hinges[int(abs(part)) - 1];
    vec2 pivot=vec2(h.x+sign(part)*h.z,h.y);
    mat2 rot=spin(-sign(part)*h.w);
    p.xz=pivot+rot*(p.xz-pivot); n.xz=rot*n.xz;`});
  doorsMat.vertexShader='uniform vec4 hinges[5];\n'+doorsMat.vertexShader;
  const shutters=cast(); casements(shutters); shutters.mount(inside,doorsMat);
  const sparks=cast(),rng=random(991);
  sparks.light=1;
  for(let i=0;i<115;i++) {
    sparks.tag=i;
    const r=.001+rng()*.003;
    sparks.shard(i%3?0xffdf76:0x82ffd5,rng()*2-1,rng()*.82-.32,-.14-rng()*.87,r,r*1.3,r);
  }
  sparks.mount(inside,lacquer(base,{motion:`
    p.xy+=.053*vec2(cos(part+clock),sin(part*5.+clock*1.47));
    paint*=.65+.49*sin(clock*3.+part*7.);`}));
  inside.traverse(o=>{
    if(o.material) Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:EqualStencilFunc,
      stencilFuncMask:128,stencilWriteMask:0});
  });
  const nextColor=new Color();
  return {doors,update(s,t,dt){
    const hush=s.phase==='hush';
    const reveal=s.phase==='play' && s.time<1.15 || s.phase==='boss' && s.time<1.73;
    const blackout=hush?smooth(s.time/.62):0;
    hue.lerp(nextColor.set(s.room.color),1-Math.exp(-dt*4));
    tint.set(hue.r,hue.g,hue.b,0);
    const theme=themes.indexOf(s.room.name);
    theatre(s,theme);
    dim(blackout);
    familiar.visible=!hush && s.phase!=='boss';
    familiar.rotation.y=.29*Math.sin(t*1.82);
    weather(theme);
    pulse.set(pulse.x+((reveal?1.97:0)-pulse.x)*(1-Math.exp(-dt*11)),
      reveal?.73:.06*Math.sin(t*3)+.73*smooth((Math.sin(t*.64)-.97)*34),blackout,theme);
    stare.visible=hush && s.time>.45;
    stare.scale.set(1,smooth((s.time-.45)/.34)*(.61+.39*Math.sin(s.time*3.8)),1);
    stare.position.z=-.22+.128*smooth((s.time-.48)/1.69);
    updateClock(s,t);
    for(let i=0;i<hinges.length;i++) {
      let open=reveal?1:0;
      for(const g of s.ghosts) if(g.live && g.door===i)
        open=Math.max(open,smooth(g.age/.21)*(1-smooth((g.age-1.05)/.36)),smooth(g.exit*3),g.warp?1:0);
      const a=hinges[i];
      a.w+=(open*2.39-a.w)*(1-Math.exp(-dt*19));
    }
  }};
}
