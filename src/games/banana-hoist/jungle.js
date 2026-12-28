import {
  Color, InstancedMesh, Mesh, Object3D, PlaneGeometry, ShaderMaterial,
  SRGBColorSpace, TextureLoader,
} from '@iwsdk/core';
import { cream, dark, gold, lacquer, light, pi, recessed, red, tau, teal } from './art.js';
import { smooth } from './rope.js';
import { lanes } from './monkeys.js';
import valleyUrl from './valley.webp?url';

function landscape(root,base) {
  let done=false;
  const painting=new TextureLoader().load(valleyUrl,()=>{done=true;},undefined,()=>{done=true;});
  painting.colorSpace=SRGBColorSpace;
  const layer=(w,h,z,fragment,transparent=false)=>{
    const mat=recessed(new ShaderMaterial({
      uniforms:{...base,painting:{value:painting}},transparent,depthWrite:!transparent,
      vertexShader:`
        varying vec2 p;
        void main() {
          p=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 p;
        uniform float clock, ascent, resetMix;
        uniform sampler2D painting;
        void main() {
          ${fragment}
          #include <colorspace_fragment>
        }`,
    }));
    const mesh=new Mesh(new PlaneGeometry(w,h),mat);
    mesh.position.z=z; root.add(mesh); return mesh;
  };
  // Only the distant cliffs and sky are painted. Mirrored outer banks fill
  // peripheral views when looking across the opening from very close up.
  const sky=layer(90,65,-2.82,`
    vec2 uv=vec2(.515+p.x/6.3,.151+.667*ascent+(p.y+.83)/9.45);
    float u=1.-abs(mod(uv.x,2.)-1.);
    vec3 c=texture2D(painting,vec2(u,clamp(uv.y,.001,.999))).rgb;
    if(resetMix>0.) {
      vec3 summit=texture2D(painting,vec2(u,clamp(uv.y+.667,.001,.999))).rgb;
      c=mix(c,summit,resetMix);
    }
    float mist=smoothstep(.66,1.1,ascent+resetMix);
    vec3 air=mix(vec3(.12,.55,.57),vec3(1.,.82,.5),mist);
    float ray=p.x*.76+p.y*.53+.045*sin(clock*.37);
    float shaft=pow(max(0.,cos(ray*4.3)),7.)+.43*pow(max(0.,cos(ray*10.4)),4.);
    c=mix(c,air,.09+.32*smoothstep(.43,.99,abs(uv.x-.5)));
    c+=vec3(1.,.74,.27)*(.105+.127*mist)*shaft*smoothstep(-1.88,.79,p.y);
    float border=smoothstep(1.01,2.82,abs(p.x));
    c*=mix(vec3(1.),vec3(.59,.77,.78),border*(1.-.68*mist));
    c=mix(c,c*vec3(1.15,.99,.91),mist);
    gl_FragColor=vec4(c,1.);
  `);
  sky.renderOrder=2;
  const fall=layer(1.68,4.6,-1.06,`
    float t=clock*.86;
    float a=p.x+.018*sin(p.y*4.+t)*p.x+.013*sin(23.*p.x+t*.4);
    float f=sin(a*57.)+.6*sin(a*133.)+.34*sin(a*299.);
    float fall=p.y+t*1.24;
    float lane=sin(81.*a+1.65*sin(13.*a+clock*.6));
    float stream=sin(a*121.+.7*sin(fall*9.+f))*.5+.5;
    float white=smoothstep(.79,1.49,stream+.43*sin((p.y+t)*9.+f)+.2*f);
    float edge=1.-smoothstep(.47,.78,abs(a)+.064*f);
    vec3 c=mix(vec3(.018,.53,.67),vec3(.52,.96,.92),.55+.24*f);
    float spray=p.y+3.1*ascent+.025*sin(14.*a+t*4.);
    float lace=smoothstep(.63,1.,lane)*smoothstep(-.6,.8,sin(fall*16.+a*22.));
    c+=.22*white+.09*lace+.19*smoothstep(.2,.69,abs(a));
    c=mix(c,vec3(.89,1.,.94),.75*(1.-smoothstep(-.22,.06,p.y+min(ascent*3.,1.2))));
    float landing=smoothstep(-.43,-.32,p.y+3.1*ascent);
    float foam=(1.-smoothstep(-.33,-.14,spray+.027*f));
    c=mix(c,vec3(.88,.99,.93),foam*.76);
    gl_FragColor=vec4(c,edge*(.39+.23*white+.11*lace+.2*foam)*(1.-smoothstep(.45,.73,ascent))*landing*(1.-resetMix));
  `,true);
  const river=layer(24,12,-6.005,`
    float t=clock*.83;
    float wave=sin(p.y*78.+sin(p.x*14.+t)+t*4.)+sin(p.y*141.-p.x*6.+t*2.);
    vec3 c=mix(vec3(.012,.25,.29),vec3(.038,.72,.64),.5+.24*wave);
    float glint=smoothstep(1.38,1.98,wave);
    c+=glint*vec3(.68,.76,.48)+.18*max(0.,1.-abs(p.x*2.));
    float depth=6.-p.y;
    c=mix(c,vec3(.59,.94,.87),.67*smoothstep(.12,1.08,depth));
    gl_FragColor=vec4(c,(1.-smoothstep(.31,1.02,depth))*(1.-resetMix));
  `,true);
  // One low sheet of spray, between the falls and the near bank. Keep
  // the edges soft as it passes below the opening during the climb.
  const haze=layer(2.64,.62,-.65,`
    float a=p.x*8.+clock*.67;
    float billow=.046*sin(a)+.027*cos(2.33*a-1.97*clock)+.018*cos(4.87*a);
    float cloud=1.-smoothstep(.018,.29,abs(p.y-billow*.68));
    float edge=1.-smoothstep(.21,1.27,abs(p.x));
    gl_FragColor=vec4(.79,1.,.93,cloud*edge*.54*(1.-resetMix));
  `,true);
  haze.renderOrder=2;
  fall.renderOrder=0;
  river.renderOrder=1;
  river.rotation.x=-pi/2;
  return {
    get ready(){return done;},
    update(s) {
      fall.visible=s<.73;
      haze.visible=river.visible=s<.28;
      haze.position.y=-.284-s*3.1;
      river.position.y=-.365-s*3.1;
    },
    dispose(){painting.dispose();},
  };
}

function fan(b,x,y,z,r,k) {
  const palette=[0x137451,0x52b74b,0x0c9981,0xabc83c,0x288935,0x458232,0x8dca39];
  for(let j=0;j<7;j++) {
    const a=(j-3)*.48+.22*Math.sin(k+j*2), d=r*(.68+.3*Math.cos(j*2.8+k));
    const end=[x+Math.sin(a)*d,y+Math.cos(a)*d*.94-.12*r,z+.24*r*Math.sin(j)];
    b.blade(palette[(j+k)%7],[x,y,z],end,r*.125,r*.21,.4);
    if(j%2===0) b.tube(0x92c635,[[x,y,z+.006],[x*.5+end[0]*.5,(y+end[1])*.5+r*.21,z+r*.054],[end[0],end[1],end[2]]],.003,5,3);
  }
}
function orchid(b,x,y,z,r) {
  b.finish(.12);
  for(let k=0;k<5;k++) {
    const a=tau*k/5;
    const dx=Math.sin(a)*r,dy=Math.cos(a)*r;
    b.blade(k%2?0xff5d60:0xef2853,[x,y,z],[x+dx,y+dy,z+.24*r],.38*r,.001);
  }
  b.ball(0xffbe21,x,y,z+r*.2,r*.28,r*.26,r*.22,7);
  b.line(light,[x,y,z],[x+.24*r,y+.15*r,z+.72*r],r*.065,4);
  b.ball(light,x+.24*r,y+.15*r,z+.72*r,r*.12,r*.12,r*.12,6);
}

function vine(b,x,y,z,h,s) {
  b.tube(0x305927,[[x,y,z],[x-.08*s,y-.4*h,z+.09],[x-.015*s,y-.75*h,z],[x-.04*s,y-h,z+.06]],.012);
  for(let k=0;k<7;k++) {
    const u=k/8, a=x-s*.078*Math.sin(u*pi),v=y-h*u;
    b.blade(k%2?0x6eae32:0x1e8544,[a,v,z+.048],[a+.095*(k%2?1:-1),v-.12,z+.055],.041,.034);
  }
  for(let k=0;k<6;k++) b.ball(k%2?0xff4d5a:0xff9c19,x-s*.04+.015*Math.sin(k*3),
    y-h-.029*k,z+.063,.032-k*.003,.049-k*.004,.03,7,0,0,.55*Math.sin(k*3));
}
function idol(b,x,y,z,s) {
  const rock=0x967745, sun=0xcba668, shade=0x564838;
  for(let i=0;i<5;i++) {
    b.box(i%2?rock:0x807050,x,y-.26*i,z,.393,.25,.34,0,i%2 ? .05:-.02);
    b.box(sun,x,y+.104-.26*i,z,.42,.034,.36);
  }
  b.box(rock,x,y+.16,z,.49,.409,.381);
  for(const sign of [-1,1]) {
    b.ring(shade,x+.092*sign,y+.21,z+.195,.063,.029,9);
    b.ball(0x5bfcd0,x+.092*sign,y+.21,z+.204,.034,.034,.029,8);
    b.box(sun,x+.092*sign,y+.29,z+.204,.179,.052,.083,0,0,.29*sign);
    b.ring(sun,x+.241*sign,y+.162,z+.12,.063,.028,8);
  }
  b.box(sun,x,y+.144,z+.236,.089,.136,.109);
  b.box(shade,x,y+.016,z+.196,.29,.062,.04);
  for(let i=-2;i<=2;i++) b.box(sun,x+i*.053,y+.03,z+.217,.043,.034,.037);
  for(let i=0;i<3;i++) b.box(i===0?shade:sun,x,y+.39+i*.069,z,.64-.1*i,.066,.43);
  fan(b,x,y+.49,z,.49,s);
  vine(b,x+.19*(s===1?-1:1),y+.42,z+.19,.51,s===1?-1:1);
}

function scenery(make,root,base) {
  const mat=lacquer(base,{animate:`
    // The nearest banks move a little in the waterfall breeze.
    float leaf=step(shade.r*1.19,shade.g);
    p.x+=.009*leaf*sin(clock*1.6+p.y*9.+p.z*2.);
  `,surface:`
    float haze=smoothstep(.42,1.7,-raw.z);
    col=mix(col, mix(vec3(.08,.42,.42),vec3(.58,.61,.37),ascent),haze*.58);
    col*=.78+.22*smoothstep(-.31,.24,raw.y);
  `});
  const rows=[];
  for(let i=0;i<6;i++) {
    const b=make();
    for(const side of [-1,1]) {
      const j=i+(side===1?1:0),offset=.13*Math.sin(j*4.7);
      const x=side*(.96+offset);
      if(i===2 || i===3) idol(b,side*(.828+offset*.46),-.37+offset,-.68,side===1?1:2);
      for(let k=0;k<4;k++) {
        b.stone(k%2?0x126453:0x267960,x+side*(.46+k*.21),-.29+offset,-.89-k*.13,.58,.32+k*.09,.35,.3,k,.3);
        fan(b,x+side*(.26+.22*k),-.18+offset,-.81-.12*k,.52,j+k);
      }
      fan(b,side*(.664+offset*.6),-.19+offset,-.295,.37,j);
      if(i%2===0) vine(b,side*.608,.18+offset,-.32,.43+offset,side);
      if(i===4 || i===5) {
        vine(b,side*.568,.49,-.44,.48+offset,side);
        fan(b,side*.553,-.138,-.39,.3,i);
        orchid(b,side*.509,-.039,-.311,.084);
        orchid(b,side*.584,-.108,-.283,.053);
      }
      if(i>3) {
        b.tube(0x5e3420,[[side*1.45,.09,-.56],[side*.88,-.13,-.6],[side*.52,-.16,-.59]],.044);
        fan(b,side*.61,-.165,-.61,.27,i);
      }
    }
    rows.push(b.mesh(root,mat));
  }
  // Sprigs tucked into the corners belong to the wooden stand. They
  // provide a stationary reference against the scrolling canyon.
  const sprigs=make();
  for(const side of [-1,1]) {
    fan(sprigs,side*.54,-.328,-.045,.196,side+3);
    orchid(sprigs,side*.481,-.254,-.028,.048);
    orchid(sprigs,side*.437,-.297,-.024,.028);
    for(let k=0;k<3;k++) sprigs.blade([0x046b57,0x3da645,0x88bd30][k],
      [side*.546,.325,-.038],[side*(.436+k*.044),.274-.064*k,-.028],.022,-.015);
    orchid(sprigs,side*.512,.258,-.012,.037);
  }
  sprigs.mesh(root,lacquer(base));
  // Reuse banks below the window for a second pass at treetop height.
  return s=>{
    const climb=6.85*s;
    for(let i=0;i<rows.length;i++) {
      const row=rows[i];
      let y=i*1.015-.55-climb;
      if(y< -2.35 && i<2) y+=6.09;
      row.visible=y>-2.35 && y<1.49;
      row.position.y=y;
    }
  };
}

function wildlife(make,root,base) {
  const b=make();
  for(let i=0;i<3;i++) {
    const x=i*.36,y=i===1 ? .08:-.11*i,z=-i*.079;
    const body=[0xff382c,0xffb40e,0x007ec1][i];
    b.joint=0;
    b.ball(body,x,y,z,.076,.052,.048,10);
    b.ball(body,x+.048,y+.032,z,.05,.051,.051,9);
    b.ball(cream,x+.067,y+.036,z+.03,.03,.033,.021,8);
    b.ball(dark,x+.071,y+.045,z+.049,.011,.011,.011,6);
    b.ball(gold,x+.097,y+.026,z,.023,.029,.02,7,0,0,.5);
    b.blade(teal,[x-.05,y,z],[x-.22,y-.066,z],.026,.015);
    for(let s=0;s<2;s++) {
      b.joint=1+s+i*2;
      for(let j=0;j<4;j++) b.blade([body,gold,teal,0x2950b5][j],[x+.03,y,z],
        [x-.02-j*.046,y+.14-j*.018,z+(s?1:-1)*.07],.028,.014);
    }
  }
  const birdMat=lacquer(base,{bones:7});
  const flock=b.mesh(root,birdMat);
  const f=make();
  for(let k=0;k<9;k++) {
    const x=.165*k,y=.16*Math.sin(7*k),z=.062*Math.cos(k);
    f.joint=19+k;f.ball(dark,x,y,z,.007,.022,.007,6);
    for(const sign of [-1,1]) {
      f.joint=2*k+(sign===1?1:2);
      f.ball(0x242259,x+sign*.028,y+.011,z,.032,.043,.007,7,0,0,-sign*.75);
      f.ball(k%2?0xff8c23:0x41fffd,x+sign*.025,y+.011,z+.005,.024,.031,.006,7,0,0,-sign*.75);
      f.ball(k%2?0xffe93c:0x199fff,x+sign*.016,y-.018,z,.017,.02,.006,6);
    }
  }
  const wingMat=lacquer(base,{bones:28});
  const butterflies=f.mesh(root,wingMat);
  butterflies.scale.setScalar(.67);
  return (t,s)=>{
    const lap=(t+2)%12;
    flock.visible=lap<5;
    flock.position.set(lap*.83-2.23,.23-.31*s+.086*Math.sin(lap*4),-.694);
    for(let j=0;j<6;j++) {
      const i=j>>1,a=(j%2?1:-1)*(.8+Math.sin(15*t+i));
      const m=birdMat.uniforms.pose.value[j+1].makeRotationX(a);
      centerJoint(m,i*.36,i===1 ? .08:-.11*i,-i*.079);
    }
    butterflies.position.set(.37*Math.sin(.79*t)-.42,.025+.14*Math.cos(t),-.326);
    for(let j=0;j<18;j++) {
      const k=j>>1;
      const m=wingMat.uniforms.pose.value[j+1].makeRotationY((j%2?1:-1)*(.65+.61*Math.cos(23*t+k)));
      centerJoint(m,.165*k,.16*Math.sin(7*k),.062*Math.cos(k));
      const bob=.099*Math.cos(3*t+k);
      m.elements[13]+=bob;
      if(j%2===0) wingMat.uniforms.pose.value[19+k].makeTranslation(0,bob,0);
    }
  };
}

function centerJoint(m,x,y,z) {
  const e=m.elements;
  m.setPosition(x-e[0]*x-e[4]*y-e[8]*z,y-e[1]*x-e[5]*y-e[9]*z,z-e[2]*x-e[6]*y-e[10]*z);
}

export function jungle(make,root,base) {
  const canyon=landscape(root,base), banks=scenery(make,root,base), birds=wildlife(make,root,base);
  const sprig=make(), point=new Object3D(), tint=new Color();
  sprig.stone(0xffffff,0,0,0,1,1,1);
  const pool=new InstancedMesh(sprig.geometry(),lacquer(base),126);
  pool.frustumCulled=false;root.add(pool);
  const confetti=[red,gold,light,0x05dad5,0xff5499,cream], leaves=[0x96ce34,0xe3b728,0x4da324];
  return {
    get ready(){return canyon.ready;},
    update(t,race,motion) {
      const s=race.scroll;
      base.ascent.value=s;
      canyon.update(s);banks(s);birds(t,s);
      let count=0;
      const party=race.phase==='celebrate';
      const elapsed=race.phaseTime, winner=lanes[race.winner];
      const puff=party?smooth((elapsed-1.98)/1.72):0;

      for(let i=0;i<126;i++) {
        const u=i*1.33869%1, v=i*7.22545%1;
        let color;
        if(i<18) {
          const k=(u+t*.14)%1;
          point.position.set(1.52*v-.76+.084*Math.sin(8*k+i),.55-1.22*k,-.21-.19*u);
          point.scale.set(.026,.007,.003); color=leaves[i%3];
        } else if(party) {
          // One pop at the split, then a shower from the side cannons.
          const initial=i<53;
          const k=elapsed-(initial?u*.15:.54+u*1.51);
          if(k<0 || k>2.47) continue;
          const side=i%2?1:-1, turn=k*(2.14+v);
          const x=initial?winner+side*(.1+v*.58)*k:side*(.482-(.14+.23*v)*k);
          const y=initial ? .235+(.07+u*.38)*k-.48*k*k:-.215+(1.12+v*.41)*k-.79*k*k;
          point.position.set(x+.026*Math.sin(i+turn*3),y,-.023-.183*u);
          const fall=(1-puff)*(.86+.37*v);
          point.scale.set(.014*fall,.006*fall,.0018*fall);
          color=confetti[i%6];
        } else if(i<76 && s<.21) {
          const k=(u+t*(1.07+v))%1;
          point.position.set(.89*v-.445,-.365-s*3.1+.45*k*(1-k),-.91+k*.33);
          point.scale.setScalar(.022*(1-k));color=0xc9ffff;
        } else if(race.boost>0) {
          const k=(u+t*1.67)%1;
          point.position.set(lanes[0]+.117*Math.sin(i*9.2),-.25+.34*k,-.07-.086*v);
          point.scale.set(.005,(.012+.014*motion.tension)*(1-k),.005);color=light;
        } else if(i<52) {
          const k=(u+.087*t)%1;
          point.position.set(1.37*v-.685+.03*Math.sin(t+i),.9*k-.49,-.43-.33*v);
          point.scale.setScalar(.005*Math.pow(Math.sin(k*pi),2)*(.68+.32*Math.cos(i+3*t)));
          color=light;
        } else continue;
        point.rotation.set(t*4+i,t*5+i,i+t*3);
        point.updateMatrix();pool.setMatrixAt(count,point.matrix);
        pool.setColorAt(count++,tint.set(color));
      }
      pool.count=count;pool.instanceMatrix.needsUpdate=true;pool.instanceColor.needsUpdate=true;
    },
    dispose(){pool.dispose();canyon.dispose();},
  };
}
