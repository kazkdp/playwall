import * as T from 'three';
import { ease, SNOW } from './hunt.js';
import { spots } from './search.js';
import { snow } from './snow.js';
import { windowed } from './fracture.js';

// Rim, zenith, horizon, ground, shade, distant hills, sun.
export const paints=[
  [0x39ffe3,0x067bcf,0xfff1be,0xffd597,0xca834b,0x087c83,0xffef92],
  [0xa795ff,0x07082a,0x351d58,0x231844,0x0b0924,0x120d31,0xadeeff],
  [0x8abfff,0x080b36,0x614891,0xafaac8,0x66608c,0x474472,0x46d7ef],
  [0xffdd45,0x319ddb,0xfff6cf,0x9ad55a,0x3c914f,0x338868,0xffec84],
  [0xff99da,0x755bd0,0xffaf99,0xffdde5,0xe68ebc,0xbc79b8,0xffea94],
  [0xaeedff,0x3986b9,0xffe1d0,0xe5faff,0x8abed6,0x557891,0xfffbda],
  [0xc0ff68,0x185782,0xffc792,0x72b562,0x2f7048,0x134961,0xffecaa],
  [0xff924b,0xb63877,0xffcd75,0xf99947,0xb9473c,0xa53750,0xfff59a],
  [0x28dcff,0x35e9ef,0x05599c,0x21afbf,0x105c9a,0x073673,0xaaffff],
  [0xffc270,0x4238ae,0xffb982,0x6cb193,0x386480,0x3b5283,0xffec97]
];
const Y=-.345;
const tau=2*Math.PI;

// Build small, immutable sheets of vertex-colour geometry. No loaders or
// per-prop uniforms. Only the selected sheet is attached to the draw mesh.
export function scenery(id) {
  let cover=0;
  const parts=[],xyz=[],rgb=[],color=new T.Color(), palette=paints[id];
  let seed=711+id*173;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function vertex(p,c,light){
    parts.push(cover);xyz.push(...p);color.setHex(c);rgb.push(color.r*light,color.g*light,color.b*light);
  }
  function lathe(c,x,y,z,w,h,d,angle=0,profile=[[-1,0],[-.64,.77],[0,1],[.64,.77],[1,0]],n=9){
    const co=Math.cos(angle),sn=Math.sin(angle);
    let prev;
    for(const [level,r] of profile){
      const ring=[];
      for(let i=0;i<n;i++){
        const a=tau*i/n, px=w*r*Math.cos(a),py=h*level;
        ring.push([x+co*px-sn*py,y+sn*px+co*py,z+d*r*Math.sin(a)]);
      }
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n, light=.83+level*.19+.09*Math.cos(tau*i/n+2.5);
        if(prev.r){vertex(prev[i],c,light);vertex(prev[j],c,light);vertex(ring[i],c,light);}
        if(r){vertex(ring[i],c,light);vertex(prev[j],c,light);vertex(ring[j],c,light);}
      }
      ring.r=r;prev=ring;
    }
  }
  function post(c,x,y,z,r,h,top=r,n=9){
    lathe(c,x,y,z,r,h,r,0,[[0,0],[0,1],[1,top/r],[1,0]],n);
  }
  const ball=(c,x,y,z,r)=>lathe(c,x,y,z,r,r,r);
  const spot=(x,z,w,d)=>lathe(palette[4],x,Y+.002,z,w,.002,d,0,[[0,1],[1,0]],16);
  function box(c,x,y,z,w,h,d,angle=0){
    const co=Math.cos(angle),sn=Math.sin(angle);
    const pts=Array.from({length:8},(_,i)=>{
      const a=i&1?w:-w,b=i&2?h:-h;
      return [x+co*a-sn*b,y+sn*a+co*b,z+(i&4?d:-d)];
    });
    for(const [a,b,f,g,k] of [[0,1,3,2,.73],[4,5,7,6,.99],[2,3,7,6,1.12],
      [0,1,5,4,.55],[0,2,6,4,.88],[1,3,7,5,.69]])
      for(const i of [a,b,f,a,f,g])vertex(pts[i],c,k);
  }
  function cloud(x,y,z,s){
    for(let j=-2;j<=2;j++)lathe(id===4?0xffeced:0xfff8e8,x+j*s*.45,y,z,
      s*.73,s*(.78-.17*Math.abs(j)),s*.74);
  }
  function pine(x,y,z,s){
    post(0x70423c,x,y,z,.06*s,s*.68);
    for(let i=0;i<3;i++){
      const r=(.34-i*.066)*s;
      post([0x103e52,0x096262,0x189279][i],x,y+s*(.21+.23*i),z,r,.54*s,0);
      if(id===5)post(0xeaffff,x,y+s*(.32+.23*i),z,r*.86,.44*s,0);
    }
  }
  function cap(x,y,z,s){
    post(0xffdeb1,x,y,z,.105*s,.38*s,.066*s);
    lathe(0xe63c55,x,y+.38*s,z,.231*s,.177*s,.221*s,0,[[-.22,0],[-.17,.97],[0,1],[.62,.71],[1,.18],[1,0]],14);
    for(let i=0;i<8;i++)ball(0xffedc5,x+.18*s*Math.sin(i*tau/8),y+.454*s,z+.179*s*Math.cos(i*tau/8),.025*s);
  }
  function tower(x,y,z,s){
    post(0xeec6a1,x,y,z,.115*s,.49*s,.1*s,12);
    post(0x634faf,x,y+.46*s,z,.16*s,.32*s,0,12);
    post(0xffb22e,x,y+.73*s,z,.012*s,.12*s);
    ball(0xffdd69,x,y+.85*s,z,.027*s);
    for(const i of [0,1,2])lathe(0xffcf5c,x,y+(.1+i*.13)*s,z+.107*s,.021*s,.048*s,.01*s);
  }
  function blossom(x,y,z,s){
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      lathe(j%2?0xffc21a:0xffe347,x-s*.118*Math.sin(a),y+s*.118*Math.cos(a),z,
        .038*s,.079*s,.022*s,a);
    }
    lathe(0x8c4721,x,y,z+.021*s,.089*s,.089*s,.038*s);
    for(let i=0;i<9;i++)ball(0xe59732,x+.057*s*Math.sin(i*.698),y+.057*s*Math.cos(i*.698),z+.05*s,.008*s);
  }

  // Turn around inside and there is still scenery all the way to the skyline.
  for(let i=0;i<19;i++){
    const a=i*tau/19,d=2+random()*3.8,x=Math.sin(a)*d,z=Math.cos(a)*d,s=.45+random()*1.24;
    if(id===0 || id===4)cloud(x, id===4?Y+random()*1.9:1.35+random()*1.6,z,s*.53);
    if(id===2 || id===7)post(palette[4],x,Y,z,.48*s,s*(id===7?1.1:.25),.19*s,7);
    if(id===1 || id===5 || id===6)pine(x,Y,z,1.2*s);
    if(id===6 && i%2)cap(x*.66,Y,z*.66,s);
    if(id===3)blossom(x,Y+.1,z,.92*s);
    if(id===9 && i%2)pine(x,Y,z,s);
    if(id===8)lathe(i%2?0x087578:0x42cfac,x,Y,z,.14,s,.067,.3*Math.sin(i));
  }
  if(id===9){
    for(let j=-4;j<=4;j++) tower(j*.72-1.1,Y,-5.1+Math.cos(j),3.2-Math.abs(j)*.46);
  }
  for(let i=0;i<45;i++){
    const a=random()*tau,d=.43+random()*1.55,x=d*Math.sin(a),z=d*Math.cos(a);
    if(id===0 && d>1.03)continue;
    const r=.009+random()*.027;
    if(id===1 || id===8)ball(id===8?0x96fcff:0xffed86,x,Y+random()*1.55,z,r*.36);
    else lathe(i%3?palette[4]:0xffefc3,x,Y+r*.3,z,r*1.6,r*.75,r);
    if(id===3 || id===6){
      ball(i%2?0xff95ba:0xfffbdf,x,Y+r*1.7,z,r);
      ball(0xffc639,x,Y+r*2.3,z+.008,r*.54);
    }
  }
  // Former hiding props are landmarks behind the play area.
  const z=-1.52;
  spot(.01,z,.24,.126);
  if(id===0){
    for(let i=0;i<11;i++){
      const r=.093-.004*i;
      post(i%2?0xbb6336:0xa3502c,.009*i*i*.19,Y+i*.074,z,r,.086,r*.81);
    }
    for(let j=0;j<9;j++){
      const a=j*tau/9;
      for(let k=0;k<4;k++){
        const r=.076+k*.113;
        lathe([0x168556,0x49b841,0x86d63e][j%3],.18+Math.cos(a)*r,.49+.061*k-.035*k*k,
          z+Math.sin(a)*r,.145-.014*k,.039,.112-.014*k,-Math.cos(a)*(.44*k-.34));
      }
    }
    for(let i=0;i<3;i++)ball(0x894222,.125+i*.065,.425-Math.sin(i*3)*.03,z+.085,.049);
    // A conch, two tiny starfish and a pair of distant sailboats.
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=i*tau/5+.47*s;
        const px=s*.29;
        vertex([px-.012*Math.cos(a),Y+.008,-.57-.012*Math.sin(a)],0xff754a,.89);
        vertex([px+.012*Math.cos(a),Y+.008,-.57+.012*Math.sin(a)],0xff754a,1.1);
        vertex([px-.063*Math.sin(a),Y+.004,-.57+.063*Math.cos(a)],0xff754a,1);
      }
      const x=s*1.43,b=-3.6+.69*s;
      lathe(0x93412f,x,Y+.016,b,.249,.057,.095);
      post(0x83473b,x,Y,b,.012,.58);
      for(const dir of [-1,1]){
        const sail=dir===s?0xff7652:0xfffae5;
        vertex([x+.02*dir,Y+.112,b],sail,.9);
        vertex([x+.02*dir,Y+(dir<0 ? .55 : .39),b],sail,1.1);
        vertex([x+.194*dir,Y+.114,b+.037],sail,.96);
      }
    }
    for(let i=0;i<7;i++){
      const r=.021-i*.002;
      lathe(i%2?0xffc4a5:0xffefd7,.156+i*.011,Y+.012,-.66,r,r,r*1.35);
    }
    // Tide line around the sandbar.
    for(let i=0;i<26;i++)lathe(0xfffeed,Math.cos(i*tau/26)*1.18,Y+.003,Math.sin(i*tau/26)*1.18,.16,.009,.077);
  } else if(id===1 || id===2){
    lathe(id===1?0x17132f:0x777499,0,Y+.126,z,.132,.195,.09,-.18);
    for(let j=0;j<4;j++)lathe(palette[4],Math.sin(j*3.5)*.07,Y+.075+j*.055,z+.077,.024,.019,.015);
  } else if(id===3){
    post(0x42933b,0,Y,z,.049,.51,.027);
    for(const s of [-1,1])lathe(0x379644,s*.048,Y+.17,z,.055,.13,.047,-s*.51);
    blossom(0,Y+.5,z,1);
  } else if(id===4){
    cloud(0,Y+.12,z,.135);cloud(-.02,Y+.226,z,.1);
    for(let i=0;i<22;i++)cloud(Math.cos(i*2.4)*1.8,Y-.025,Math.sin(i*2.4)*1.8,.54);
  } else if(id===SNOW){
    snow({lathe,ball,post,box,part:i=>{cover=i;},spot,pine},spots);
  } else if(id===6) cap(0,Y,z,1);
  else if(id===7){
    lathe(0x2d9772,0,Y+.178,z,.104,.27,.079);
    for(const s of [-1,1]){
      lathe(0x218462,.105*s,Y+.184,z,.094,.041,.051,s*.45);
      lathe(0x309b69,.161*s,Y+.259+.04*s,z,.043,.11,.042);
      ball(0xfd7181,s*.161,Y+.372+.04*s,z,.036);
    }
    for(let j=0;j<7;j++)ball(0xffdf97,.036*Math.sin(j*2),Y+.055*j,z+.076,.006);
  } else if(id===8){
    lathe(0x6157ac,0,Y+.082,z,.152,.147,.079);
    for(let j=-2;j<=2;j++)lathe(j%2?0xff6556:0xff8b5f,j*.052,Y+.2,z,.036,
      .169+Math.sin(j*4)*.059,.04,-j*.14);
    for(let j=0;j<10;j++){
      const x=Math.cos(j*3)*1.35,y=.12+.33*Math.sin(j*7);
      lathe(j%2?0xffb13d:0xff5488,x,y,-1.5-j*.17,.126,.069,.046);
      lathe(0xffca6c,x-.132,y,-1.5-j*.17,.041,.081,.02);
      ball(0x112651,x+.067,y+.012,-1.46-j*.17,.012);
    }
  } else tower(0,Y,z,.91);
  for(const {x,z} of spots)spot(x,z,.11,.097);
  if(id!==SNOW){
    // Simple, shared search props for the remaining nine worlds.
    spots.forEach(({x,z},i)=>{
      cover=i+1;
      if(i===0){
        for(let j=-3;j<=3;j++){
          const a=j*.265;
          lathe(j%2?0xfa7254:0xffb479,x+.057*Math.sin(a),Y+.068+.11*Math.cos(a),z,
            .026,.118,.043,-a*.68);
        }
        ball(0xffefd1,x,Y+.044,z+.041,.041);
      }else if(i===1){
        post(0xb16437,x,Y,z,.086,.284,.086,13);
        for(const y of [.038,.241])post(0x544665,x,Y+y,z,.092,.027);
        post(0xffb35d,x,Y+.282,z,.091,.014);
      }else{
        for(let j=-1;j<=1;j++)lathe(j?palette[5]:palette[4],x+.05*j,Y+.125,z,
          .057,j?.132:.177,.08,-.17*j);
      }
    });
    // A round visiting bird (a puffer fish underwater) somersaults past.
    cover=4;
    ball(id===8?0xffa332:0xffcd46,0,0,0,.128);
    lathe(0xfff2ce,0,-.042,.067,.096,.079,.062);
    for(const s of [-1,1]){
      lathe(0xe55936,s*.134,.012,0,.045,.084,.04,-s*.63);
      ball(0x211634,s*.046,.025,.116,.017);
      ball(0xffffff,s*.046-.004,.03,.13,.005);
    }
    lathe(0xff693f,0,-.009,.142,.037,.019,.027);
  }
  // Only the very end of one folded ear can be seen, even from behind.
  cover=6;
  lathe(0xcb794a,0,0,0,.026,.05,.013,-.38);
  lathe(0xffce92,0,.002,.003,.024,.048,.013,-.38);
  lathe(0xf39087,0,0,.009,.016,.042,.01,-.38);
  cover=0;
  const g=new T.BufferGeometry();
  g.setAttribute('coverId',new T.Float32BufferAttribute(parts,1));
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeBoundingSphere();
  return g;
}

// A single painted panorama shader, with the ground projected onto a
// horizontal plane. Parallax belongs to the island, props and near ripples.
export function landscape(parent) {
  const u={time:{value:0},theme:{value:0}};
  for(const key of ['topSky','horizon','sand','shade','hill','sun'])u[key]={value:new T.Color()};
  const dome=new T.Mesh(new T.SphereGeometry(14,36,24),windowed(new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 p,eye;
      void main(){
        eye=transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p,eye;
      uniform vec3 topSky,horizon,sand,shade,hill,sun;
      uniform float theme,time;
      float grain(vec2 xy){return fract(52.982*fract(dot(xy,vec2(.06711,.00584))));}
      void main(){
        vec3 dir=normalize(p-eye);
        float y=dir.y;
        float x=atan(dir.x,-dir.z);
        vec3 col=mix(horizon,topSky,smoothstep(-.08,.83,y));
        float disc=length(dir-normalize(vec3(-.55,.37,-1.)));
        col+=sun*.26*pow(max(0.,1.-disc),6.);
        col=mix(col,sun,1.-smoothstep(.117,.121,disc));
        if(theme==2. && disc<.114){
          float land=sin(x*63.+y*44.)+.57*sin(81.*y-24.*x);
          col=mix(col,vec3(.2,.78,.42),smoothstep(.08,.21,land));
        }
        if(theme==1. || theme==2. || theme==9.){
          vec2 st=vec2(x,y)*68.;
          float k=grain(floor(st));
          if(k>.91 && disc>.125) col+=vec3(.86,.91,1.)*(1.-smoothstep(.025,.098,length(fract(st)-.5)))*(.7+.3*sin(k*68.+time*2.));
        }
        for(int i=0;i<3;i++){
          float f=float(i);
          float ridges=.074*sin(7.*x+theme+f*3.)+.034*sin(x*22.-f*5.)+.019*cos(x*43.+theme);
          float band=(.124-.047*f+ridges)*(theme==0. ? .52 : 1.);
          if(y<band)col=mix(horizon,hill,.25+.26*f);
        }
        if(y<0. && eye.y>-.345){
          vec2 q=eye.xz+dir.xz*((-.345-eye.y)/y);
          float r=length(q);
          float stripe=sin(q.y*11.+2.4*sin(3.*q.x))*.5+.5;
          vec3 ground=mix(sand,shade,.11*stripe+.19*smoothstep(.4,3.,r));
          float coast=1.17+.042*sin(8.*q.x+2.*q.y)+.029*sin(14.*q.y+time);
          if(theme==0. && r>coast){
            float ripple=sin(26.*q.y+2.*sin(6.*q.x+time)+time*1.7);
            ground=mix(vec3(.019,.84,.68),vec3(.015,.25,.68),smoothstep(1.,7.,r));
            ground+=.36*smoothstep(.93,1.,ripple)*max(0.,sin(q.x*14.-time));
            float foam=1.-smoothstep(.01,.08+.022*ripple,r-coast);
            ground=mix(ground,vec3(.93,1.,.94),foam*.91);
          }
          if(theme==8.)ground+=.14*pow(stripe,3.);
          col=mix(ground,col,smoothstep(6.,16.,r));
        }
        if(theme==8.)col+=vec3(.03,.16,.18)*pow(.5+.5*cos(dir.x*26.+dir.z*23.+time*.37),6.);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })));
  dome.renderOrder=-50;
  const cache=new Map();
  function get(i){
    if(!cache.has(i))cache.set(i,scenery(i));
    return cache.get(i);
  }
  const surround={value:false},moves={value:new T.Vector3()};
  const ear={value:new T.Vector3()},visitor={value:new T.Vector4()};
  const props=new T.Mesh(get(0),windowed(new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms:{surround,moves,ear,visitor,time:u.time,theme:u.theme},
    vertexShader:`
      varying vec3 ink;
      varying float z;
      uniform float theme,time;
      uniform vec3 moves,ear;
      uniform vec4 visitor;
      mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      attribute float coverId;
      void main(){
        vec3 p=position;
        if(coverId>=1. && coverId<=3.){
          float s=coverId-2.,u=moves[int(coverId)-1];
          vec3 pivot=vec3(s*.225,-.195,-.215);
          p-=pivot;
          p.xy=turn(u*(s==0.?.29:-s*1.56))*p.xy;
          p*=1.-smoothstep(.44,1.,u);
          p+=pivot+vec3(s*.29*u,(s==0.?.34*u:0.)+.07*sin(u*3.14159),-.14*u);
        }else if(coverId==4.){
          p.xy=turn(visitor.w)*p.xy;
          p+=visitor.xyz;
        }else if(coverId==5.){
          vec3 centre=vec3(0.,.338,-1.37);
          p-=centre;
          p.xy=turn(visitor.w)*p.xy;
          p+=centre+visitor.xyz;
        }else if(coverId==6.){
          p=ear.y< -1.?vec3(0.):p+ear;
        }
        ink=color;
        if(theme==0. && p.y>.28 && p.y<.76 && color.g>color.r){
          p.x+=.021*sin(time*1.6+p.z*5.)*smoothstep(.28,.58,p.y);
        }
        if(theme==8. && p.z< -1.35 && p.y>-.24){
          p.x+=.27*sin(time*.8);
          p.y+=.036*cos(time*1.4);
        }
        if(coverId==0. && theme==1. && color.r>.86 && color.g>.6){
          p.xy+=.042*vec2(cos(time+position.z*9.),sin(time+position.x*8.));
          ink*=.74+.36*sin(time*3.+position.z*9.);
        }
        z=p.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform bool surround;
      varying vec3 ink;
      varying float z;
      void main(){
        if(!surround && z>0.)discard;
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`
  })));
  parent.add(dome,props);
  let current=-1;
  function show(i,t,inside,visit,age,hidden){
    u.time.value=t;surround.value=inside;
    moves.value.fromArray(visit.moves);
    if(hidden<0)ear.value.set(0,-20,0);
    else {
      const p=spots[hidden];
      ear.value.set(p.x+.019,p.y+.147,p.z-.022);
    }
    const v=visit.variant,sign=v===1?-1:1;
    if(i===SNOW){
      // A shudder, a sneeze, then a soft bouncing landing. Sometimes
      // the head makes a complete turn, sometimes a little double hop.
      const beat=age%5.4-.83;
      const jump=ease(beat/.91),arc=4*jump*(1-jump);
      const bounce=Math.sin(Math.PI*ease((beat-.91)/.36));
      const wind=ease((beat+.56)/.46)*(1-ease(beat/.11));
      visitor.value.set(sign*.116*arc+.017*wind*Math.sin(32*age),
        (.29+v*.078)*arc-.047*wind+.066*bounce,0,
        sign*((v===2?tau*jump:.57*arc)+.12*wind+.09*bounce));
    }else{
      const k=(age%4.2)/4.2;
      visitor.value.set(sign*1.1*Math.sin(tau*k),.22+.11*Math.sin(tau*k*(2+v)),-.93,sign*tau*ease((k-.26)/.42));
    }
    if(i!==current){
      current=i;props.geometry=get(i);u.theme.value=i;
      ['topSky','horizon','sand','shade','hill','sun'].forEach((k,j)=>u[k].value.setHex(paints[i][j+1]));
    }
    windowed(dome.material,inside);windowed(props.material,inside);
  }
  return {show,prepare:get,dispose(){
    for(const g of cache.values())if(g!==props.geometry)g.dispose();
    cache.clear();
  }};
}
