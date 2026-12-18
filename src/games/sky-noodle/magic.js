import {
  Color, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  PlaneGeometry, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { Sculpt, GOLD, GLASS, LIGHT, enamel, pane } from './sculpt.js';
import { TAU, damp, ease } from './flight.js';
import { festival } from './festival.js';
import { brush } from './paint.js';
import { treasure } from './treasures.js';
import { wonders } from './wonders.js';
import { cutout } from '../kit.js';

function ornament(kind) {
  const b=new Sculpt();
  const jewel=(x,y,r,color)=>b.oval([x,y,.039],[r,r,.074],color,GLASS,[0,0,0],9);
  if(kind==='north') {
    for(const j of [-1,0,1]) {
      const h=.69+.102*j;
      b.sweep([[-.234,h,0,.019],[-.045,h+.204,0,.056],[.047,h-.181,0,.043],[.231,h+.022,0,.01]],
        j===1?0xa192ff:0x62ffe6,LIGHT,6,12);
    }
  } else if(kind==='blossom'){
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      b.oval([Math.sin(a)*.138,.72+Math.cos(a)*.138,0],[.093,.155,.054],0xff738f,LIGHT,[0,0,-a],8);
    }
    jewel(0,.72,.091,0xffcd46);
  } else if(kind==='moon') {
    b.sweep([[.128,.956,0,0],[-.274,.914,0,.119],[-.26,.413,0,.139],[.196,.579,0,0]],0xbffcff,LIGHT,10,14);
    jewel(.074,.76,.053,0x9987ff);
  } else if(kind==='butterfly') {
    for(const s of [-1,1]) {
      b.oval([.128*s,.78,.012],[.098,.178,.049],0xff9771,LIGHT,[0,0,-s*.76]);
      b.oval([.098*s,.59,.012],[.109,.086,.047],0x54ffd6,LIGHT);
    }
    b.oval([0,.703,.04],[.035,.191,.042],0xffc344,GOLD);
  } else if(kind==='music') {
    b.sweep([[0,.559,0,.025],[0,.706,0,.032],[0,.865,0,.023],[0,.946,0,.023]],0xffce48,GOLD);
    b.sweep([[0,.931,0,.059],[.128,.903,0,.054],[.19,.786,0,.03],[.094,.764,0,0]],0x8b92ff,LIGHT);
    jewel(-.062,.575,.107,0xa890ff);
  } else {
    b.sweep([[0,.801,0,0],[0,.57,0,.09],[0,.46,0,.174],[0,.395,0,.006]],
      kind==='crown'?0xff5752:0x28eacd,GLASS,9,7);
  }
  return b;
}

function hoop(parent,uniforms,second=false) {
  const root = new Group(); parent.add(root);
  const b = new Sculpt(), p = new Vector3(), n = new Vector3();
  const mat = enamel(uniforms);
  for(const [r,w,tint,finish] of [[1,.053,0xffad20,GOLD],[.948,.013,0xfff8a7,LIGHT],[1.102,.014,0xffd761,GOLD]]) {
    b.grid(56,6,(u,h)=>{
      const a = TAU*u, t = -TAU*h;
      const x = Math.sin(a), y = Math.cos(a);
      n.set(x*Math.cos(t),y*Math.cos(t),Math.sin(t));
      p.set(x*r,y*r,0).addScaledVector(n,w);
      b.vertex(p,n,tint,finish,u,h);
    });
  }
  for(let j=0;j<24;j++) {
    const a = j*TAU/24, r = j%6===0 ? .099 : j%3===0 ? .063 : .028;
    b.oval([Math.sin(a)*1.055,Math.cos(a)*1.055,0],[r,r,.054],j%6?0xffec83:0xffac14,GOLD,[0,0,-a],7);
    if(j%6===0) b.oval([Math.sin(a)*1.055,Math.cos(a)*1.055,.047],[.058,.062,.038],0xb2ffff,LIGHT,[0,0,-a],7);
  }
  b.mesh(root,mat);
  const ornaments={};
  const destinations=['butterfly','moon','blossom','north'];
  for(const kind of second?destinations:['sun','moon','music','butterfly','blossom','north','crown']){
    const symbol=ornament(kind);
    symbol.sweep([[0,1,0,.013],[0,.88,0,.013],[0,.78,0,.013],[0,.68,0,.011]],0xffefa2,LIGHT,5,3);
    ornaments[kind]=symbol.mesh(root,mat);
  }
  const crown = new Sculpt();
  for (const s of [-1,1]) for(let j=0;j<3;j++) {
    const y = .4-j*.22;
    crown.sweep([[s*1,0,0,.022],[s*1.27,y-.18,.03,.18],[s*1.39,y-.05,0,.062],[s*(1.62-j*.14),y+.28,0,0]],0xffcb37,GOLD);
  }
  const wings = crown.mesh(root,mat);
  const tint={value:new Color(0xffbd47)};
  const preview={value:0};
  const haze = new Mesh(new PlaneGeometry(3.48,3.48),new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...uniforms,tint,preview},
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 point, eye;
      varying vec2 xy;
      void main(){
        xy = position.xy;
        point = (toStage*modelMatrix*vec4(position,1.)).xyz;
        eye = (toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      uniform float clock,preview;
      uniform vec3 tint;
      varying vec2 xy;
      void main(){
        clipGlass();
        float d = abs(length(xy)-1.);
        float k = .44*exp(-d*6.)+.25*exp(-d*21.);
        float gleam = pow(max(0.,dot(xy,vec2(sin(clock*2.),cos(clock*2.)))/max(.01,length(xy))),28.);
        vec3 gold=vec3(1.,.75+.24*gleam,.14+.54*gleam);
        float window=preview*(1.-smoothstep(.8,.97,length(xy)));
        vec3 sky=mix(tint,vec3(1.),.26+.19*sin(xy.x*5.+clock+xy.y*3.));
        gl_FragColor = vec4(mix(gold,sky,preview*.63+window*.37),k*(.67+gleam)+.39*window);
        #include <colorspace_fragment>
      }`,
  }));
  root.add(haze);
  const goldwork=new Sculpt();
  if(!second)for(let i=-2;i<=2;i++){
    const x=i*.27,h=1.52-Math.abs(i)*.137;
    goldwork.sweep([[x*.74,.89,0,.133],[x*.86,1.1,0,.113],[x,h-.19,0,.045],[x,h,0,.007]],0xffb53c,GOLD);
    goldwork.oval([x,h,0],[.048,.048,.048],0xffedd2,LIGHT);
    goldwork.oval([x*.78,1.015,.097],[.055,.081,.029],i%2?0xfa6378:0x63f7db,GLASS);
  }
  const diadem=second?null:goldwork.mesh(root,mat);
  let last = null, alpha = 0, drop = null;
  return (state,dt) => {
    const { time:t, mode, flash } = state;
    const q=second?state.hoop?.alt:state.hoop;
    if(!second && mode==='festival' && state.phase<.93) {
      const u=state.phase;
      root.visible=true;
      root.scale.setScalar(.104*state.scale*(1+.47*ease(u/.37))*(1-ease((u-.52)/.41)));
      root.position.lerp(state.pos,damp(6.3,dt));
      root.position.z=Math.min(root.position.z,state.ceiling);
      root.rotation.y*=1-damp(5,dt);
      if(drop)drop.visible=false;
      diadem.visible=true;
      return;
    }
    if(last!==q) {
      preview.value=Number(q?.kind==='twin');
      if(preview.value)tint.value.set([0xff983a,0x5743d2,0xff6890,0x31e6c0][q.destination]);
      alpha=0; last=q; drop=ornaments[q?.kind==='twin'?destinations[q.destination]:q?.kind];
      for (const m of Object.values(ornaments)) m.visible=drop===m;
    }
    root.visible = !!q && state.opening>.25;
    if (!q) return;
    alpha += ((mode==='idle'||mode==='chase' ? .76 : 1)-alpha)*damp(5,dt);
    const fade=ease((state.opening-.25)/.75)*(1-.57*state.play.quiet);
    if(diadem) diadem.visible=q.kind==='crown';
    root.scale.setScalar(q.radius*alpha*fade*ease(1.1-flash)*(1+.026*Math.sin(t*4)+.069*state.assist));
    const branch=q.kind==='twin'?ease(alpha*1.52):1;
    root.position.set(q.x*branch,q.y*branch,q.z);
    root.rotation.y = -.22*q.x+.11*Math.sin(1.86*t);
    wings.visible = q.kind==='crown' || q.kind==='butterfly';
    wings.scale.y = q.kind==='crown'?1.23:.67;
    drop.rotation.z = .095*Math.sin(t*3);
    drop.scale.setScalar(mode==='thread' ? .05 : 1);
  };
}

const colors = [0xffbd47,0x6effec,0xff8da5,0xb0a7ff,0xfff1b3,0xff895d,0xffffff];
const poolSize = 440;
const rose=[0xff6c92,0xffc8b5,0xffdfdf], silver=[0x8cfaff,0xbcc4ff,0xffffff];
const axis = new Vector3(), temp = new Vector3(), ink = new Color();

// A single dynamic quad batch for motes, petals, sparks and firework trails.
// Alpha blending is safe over passthrough. Nothing posts to the renderer.
function sparks(parent,uniforms) {
  // Share one indexed quad. Every particle carries its centre, colour and
  // shape only once, and only the live prefix is uploaded on later frames.
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex([0,1,2,2,3,0]);
  geometry.setAttribute('position',new Float32BufferAttribute([
    -1,-1,0, 1,-1,0, 1,1,0, -1,1,0,
  ],3));
  geometry.instanceCount=0;
  const attr = (key,size) => {
    const a = new InstancedBufferAttribute(new Float32Array(poolSize*size),size);
    geometry.setAttribute(key,a.setUsage(DynamicDrawUsage));
    return a;
  };
  const centre = attr('centre',3), paint = attr('paint',4), shape = attr('shape',4);
  const streams = [centre,paint,shape];
  const mesh = new Mesh(geometry,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform mat4 toStage;
      attribute vec3 centre;
      attribute vec4 paint, shape;
      varying vec4 tint;
      varying vec3 point,eye,style;
      void main(){
        float c = cos(shape.z), s = sin(shape.z);
        vec3 p = centre + vec3(mat2(c,s,-s,c)*(position.xy*shape.xy),0.);
        point = (toStage*modelMatrix*vec4(p,1.)).xyz;
        eye = (toStage*vec4(cameraPosition,1.)).xyz;
        style = vec3(position.xy,shape.w);
        tint = paint;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${pane}
      varying vec4 tint;
      varying vec3 style;
      void main(){
        clipGlass();
        vec2 q = abs(style.xy);
        float r = length(q);
        float a = exp(-4.7*r*r);
        vec3 c = tint.rgb;
        if(style.z < .5) {
          float star = pow(max(0.,1.-sqrt(q.x)-sqrt(q.y)),.52);
          c = mix(c,vec3(1.),star);
          a = a*.65+star;
        } else if (style.z < 1.5) {
          a = 1.-smoothstep(.83,1.,r+style.x*style.y*.36);
          c *= .85+.23*style.y;
        } else if(style.z>3.5) {
          a=exp(-4.3*r*r);
        } else if(style.z>2.5) {
          float edge=length(vec2(q.x,style.y*1.38));
          float band=step(.59,q.y)*step(q.y,.71)*step(q.x,.5);
          float silk=1.-smoothstep(.87,1.,edge);
          vec3 gold=vec3(.81,.32,.043);
          c=mix(c,vec3(1.,.92,.52),a*1.3)*(.81+.19*cos(16.*style.x));
          c=mix(c,gold,band);
          float tassel=step(q.x,.09)*step(style.y,-.65);
          a=max(a,max(tassel,max(band,silk)));
        } else {
          a += .65*(1.-smoothstep(.14,.29,r));
        }
        gl_FragColor = vec4(c,min(1.,a*tint.a));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'Pollen and stardust'; parent.add(mesh);
  const pool = Array.from({ length: 193 },()=>({p:new Vector3(),v:new Vector3(),life:0}));
  let cursor = 0, count = 0, timer = 0, burst = 0;
  function stamp(p,x,y,rot,kind,color,opacity) {
    if(count>=poolSize || opacity<=.003) return;
    ink.set(color);
    centre.setXYZ(count,p.x,p.y,p.z);
    paint.setXYZW(count,ink.r,ink.g,ink.b,opacity);
    shape.setXYZW(count,x,y,rot,kind);
    count++;
  }
  function shower(p,n,size,life,speed,palette,heart=false,petal=false) {
    for(let i=0;i<n;i++) {
      const a = i*TAU/n, sn = Math.sin(a), cs = Math.cos(a);
      const s = speed*(heart?1:.44+Math.random()*.56);
      const f = pool[cursor++%pool.length];
      f.p.copy(p);
      f.v.set(heart?sn**3:sn,heart ? .8*cs-.31*Math.cos(2*a)-.15*Math.cos(3*a) : cs,(Math.random()-.57)*.85)
        .multiplyScalar(s);
      f.size = size*(.61+Math.random()*.72); f.life = f.total = life*(.66+Math.random()*.34);
      f.rot = a; f.c = palette[i%palette.length]; f.kind = petal?1:i%4===2?2:0;
    }
  }
  return (state,dt,spine) => {
    const { time:t, pos:p, mode, ceiling, sky, scale } = state;
    count = 0;
    for (const name of state.events) {
      if(name===state.reward) {
        const blossom=name==='blossom';
        shower(p,blossom?71:36,.018,blossom?2:.89,.46,blossom?rose:name==='moon'?silver:colors,false,blossom);
      }
      if(name==='release') shower(p,24,.014,.88,.17,colors);
      if(name==='find' || name==='won') {
        const play=state.play;
        shower(name==='find'?play.target:p,name==='won'?64:29,.018,1.32,.33,
          sky===2?rose:sky===1?silver:colors,false,sky===2);
      }
      if(name==='gift') {
        temp.copy(state.guide); temp.y+=.056*scale;
        shower(temp,46,.014,1.45,.18,state.play.gift==='flower'?rose:colors,false,state.play.gift==='flower');
      }
      if(name==='tiny')shower(p,18,.012,.61,.29,rose,true);
      if(name==='praise') shower(p,51,.018,1.3,.31,rose,true);
      if(name==='pop') shower(p,82,.04,1.42,.79,silver);
      if (name==='bloom') {
        temp.copy(p); temp.z = Math.min(temp.z,-.12);
        const heart=state.finale==='heart';
        shower(temp,heart?66:44,.034,1.37,.77,heart?rose:state.finale==='aurora'?silver:colors,heart || burst++%4===3);
      }
      if (name==='sneeze'||name==='hiccup'||name==='purr') {
        temp.copy(p); temp.z += .047*scale;
        shower(temp,name==='sneeze'?45:14,.013,.94,name==='sneeze' ? .34 : .19,colors,name==='purr');
      }
    }
    timer -= dt;
    const recent=t-state.rewardTime;
    const trail=state.reward==='moon' && recent<3 || mode==='dance' || mode==='heart';
    if(timer<=0 && state.opacity>.6 && state.opening>.2) {
      timer = Math.max(0,timer+.036);
      const f = pool[cursor++%pool.length];
      f.p.copy(trail?spine[3]:spine[spine.length-1]);
      f.v.set(Math.cos(t*27)*.039,.048+Math.sin(t*16)*.037,-.03);
      f.size = .013*state.size; f.life=f.total=.76; f.rot=t;
      f.c = sky===3?0x5cffe3:colors[(state.count+Math.floor(t*10))%colors.length];
      f.kind = sky===2 ? 1 : sky===1 ? 2 : 0;
      if(trail) {
        f.life=f.total=1.55;
        f.v.set(0,0,0); f.kind=3;
        f.c=mode==='heart'?0xff73af:0xb7fbff;
      }
    }
    for(let index=0;index<pool.length;index++) {
      const f=pool[index];
      if (f.life<=0) continue;
      f.life-=dt; if(f.kind!==3) f.v.y-=dt*.19; f.p.addScaledVector(f.v,dt);
      if (f.p.z>ceiling+.06) continue;
      const k = ease(f.life/f.total), r = f.size*(.33+k);
      stamp(f.p,r,r,f.rot+t,f.kind===3?0:f.kind,f.c,k);
      if(f.kind===3) {
        const j=pool[(index+1)%pool.length];
        const d=f.p.distanceTo(j.p);
        if(j.kind===3 && j.life>0 && d<.085){
          temp.lerpVectors(f.p,j.p,.5);
          stamp(temp,d,.0025,Math.atan2(j.p.y-f.p.y,j.p.x-f.p.x),2,silver[1],.57*k);
        }
      }
      if(mode==='festival' && f.kind===2) {
        axis.copy(f.p).addScaledVector(f.v,-.041);
        stamp(axis,r*.58,r*1.56,-f.rot,2,f.c,k*.64);
      }
    }
    wonders(state,stamp);
    if(sky===1 || sky===3) {
      const a=(t%8.81)/1.36;
      if(a<1) {
        temp.set(-2.1+4.68*a,.31-.68*a,-3.5);
        stamp(temp,.514,.013,-.145,2,0xb4f9ff,Math.sin(a*Math.PI));
        stamp(temp,.077,.077,t,0,0xffffff,Math.sin(a*Math.PI));
      }
    }
    if(state.reward==='butterfly' && recent<3.5 || sky===1 || sky===2) {
      const ring=state.reward==='butterfly' && recent<3.5;
      for(let i=0;i<9;i++) {
        const a=i*2.41+t*1.64;
        temp.set((ring?p.x:0)+Math.cos(a)*(ring ? .196:.782),(ring?p.y:0)+Math.sin(a*1.7)*.165,ring?p.z-.09:-.63);
        const r=(ring ? .019:.011)*(1+.23*Math.sin(i));
        for(const s of [-1,1]) {
          const flap=r*(.66+.31*Math.sin(t*21+i));
          axis.copy(temp); axis.x+=s*flap*.92;
          stamp(axis,flap,r*.713,s*.6,1,sky===1?0xd8f9ff:i%2?0xff9a73:0xffec75,ring?ease(3.5-recent):.81);
        }
      }
    }
    for(let i=0;i<62;i++) {
      const l = i*31.71, z = -.12-(i%9)*.28, petal = sky===2 && i%2 || sky===0 && i%5===0;
      const h = ((l+t*(petal ? .078 : .029))%1);
      temp.set((Math.sin(l*1.7)+.07*Math.cos(t+l))*(.62-z*.8),(sky===3?h-.56:.44-h)*(.92-z*.85),z);
      const w = (.007-z*.005)*(petal?1.34:1);
      stamp(temp,w,petal?w*.55:w,t+l,petal?1:0,petal?0xff8e9e:sky===3?0x88fcff:0xffefbf,
        Math.sin(h*Math.PI)*(.66+.34*Math.sin(l+t*2)));
    }
    geometry.instanceCount=count;
    for(const stream of streams) {
      stream.clearUpdateRanges();
      if(count) {
        stream.addUpdateRange(0,count*stream.itemSize);
        stream.needsUpdate=true;
      }
    }
  };
}

function invitation(parent) {
  const hint = cutout(.123,.104,(g,w,h)=>{
    g.scale(w/120,h/100);
    g.lineJoin='round'; g.lineCap='round';
    const hand = new Path2D('M19 86 L9 69 Q17 61 25 51 L35 30 Q42 22 45 31 L41 48 L82 36 Q98 31 93 41 L65 52 L102 45 Q115 44 108 55 L74 69 Q60 77 41 74 Z');
    g.fillStyle='rgba(64,40,101,.72)'; g.fill(hand);
    g.strokeStyle='#fff9dc'; g.lineWidth=4; g.stroke(hand);
    g.beginPath(); g.moveTo(70,4);g.quadraticCurveTo(72,16,84,18);g.quadraticCurveTo(72,20,70,32);
    g.quadraticCurveTo(68,20,56,18);g.quadraticCurveTo(68,16,70,4);
    g.fillStyle='#ffda56';g.fill();g.strokeStyle='#fff';g.lineWidth=1.7;g.stroke();
  });
  hint.renderOrder=7; parent.add(hint);
  return state=>{
    const on = (state.play.gift && state.play.age>2.8 && !state.play.deposit) || state.mode==='idle' && state.opening>.65 || state.mode==='return' && (!state.palmReady || state.guide.z > state.ceiling + .04);
    hint.visible = on && state.phase > .65 && state.ceiling > .02;
    hint.material.opacity = .83*ease((state.phase-.65)*2.8);
    hint.position.set(0,(-.181+.01*Math.sin(state.time*3))*state.scale,.009);
    hint.scale.setScalar(state.scale);
  };
}

export function magic(parent,uniforms) {
  const draw=brush(parent,uniforms);
  const tokenMat=enamel(uniforms);
  const flower=treasure(parent,tokenMat,'flower'), star=treasure(parent,tokenMat,'star');
  const ring = hoop(parent,uniforms), particles = sparks(parent,uniforms), cue = invitation(parent);
  const fork=hoop(parent,uniforms,true), show=festival(parent,uniforms);
  const wings = [-1,1].map(s=>{
    const b = new Sculpt();
    b.oval([s*.024,.01,0],[.023,.015,.004],0xffd566,LIGHT,[0,0,s*.46],9);
    b.oval([s*.018,-.009,0],[.016,.011,.003],0xff836b,LIGHT,[0,0,-s*.35],9);
    return b.mesh(parent,enamel(uniforms));
  });
  return (state,dt,spine) => {
    const p=state.play;
    draw(state,spine);
    for(const obj of [flower,star]) {
      obj.visible=p.kind===(obj===star?'stars':'blossoms');
      if(!obj.visible)continue;
      const zoom=state.scale*(obj===star?1.05:1.52)*ease(p.age*3)*(1-ease(p.hit/.4));
      obj.position.copy(p.target); obj.position.y+=.031*zoom;
      obj.rotation.y=.39*Math.sin(state.time*3);
      obj.scale.setScalar(zoom);
    }
    ring(state,dt); fork(state,dt); show(state,spine); particles(state,dt,spine); cue(state);
    for(let i=0;i<2;i++) {
      const m = wings[i];
      m.visible=p.kind==='catch' || state.mode==='chase' && !state.bell || state.opening<.88;
      m.position.copy(p.kind==='catch'?p.target:state.butterfly);
      m.scale.setScalar(p.kind==='catch'?1.42*state.scale*(1-ease(p.hit/.4))*ease(p.age*3):1);
      m.rotation.y = (i===0?1:-1)*(.56+.73*Math.sin(state.time*32));
    }
  };
}
