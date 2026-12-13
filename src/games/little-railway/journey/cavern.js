import {vault} from './vault.js';
import * as T from 'three';
import {kit} from './art.js';

export const centre=.144, aperture=.268, gate=.28, depth=5.6;
const tau=Math.PI*2;
const polar=(r,a,z)=>[r*Math.sin(a),centre+r*Math.cos(a),z];

// The barrel has an opaque rear face, visible only from behind.
export function collar(parent){
  const k=kit(parent);
  const profile=[
    [.268,-gate,0x351e29],[.268,-.052,0x8b4729],[.268,-.044,0xe79f42],
    [.268,-.038,0x643427],[.268,.005,0xae5b2e],[.272,.019,0xffcf65],
    [.28,.025,0xffe69a],[.284,.025,0x563331],[.287,.022,0x197677],
    [.296,.022,0xe49236],[.298,.024,0x733718],[.312,.019,0xa86236],
    [.319,.01,0xffc665],[.319,.001,0x86431f],[.316,-.011,0x98542c],
    [.316,-.116,0xe0a34c],[.317,-.127,0x734029],[.302,-.33,0x63371e],[.268,-.33,0x291b24]
  ];
  const positions=[],colors=[];
  for(let i=1;i<profile.length;i++){
    const [r,z,c]=profile[i-1],[s,h]=profile[i];
    for(let j=0;j<64;j++){
      const a=j*tau/64,b=(j+1)*tau/64;
      const shade=new T.Color(c).multiplyScalar(i===15?.82+.16*Math.sin(j*4):1);
      const p=polar(r,a,z),q=polar(r,b,z),u=polar(s,a,h),v=polar(s,b,h);
      for(const pt of [p,q,u,q,v,u]){
        positions.push(...pt);colors.push(shade.r,shade.g,shade.b);
      }
    }
  }
  const rim=new T.BufferGeometry();
  rim.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  rim.computeVertexNormals();k.add(rim,0xffffff,0,0,0,0,0,0,colors);
  for(let i=0;i<16;i++){
    const a=i*tau/16;
    k.box(0x56342a,...polar(.315,a,-.061),.005,.004,.11,-a);
    k.add(new T.CylinderGeometry(.007,.008,.006,8),0xffcd62,...polar(.306,a,.023),0,Math.PI/2);
    k.box(0xffce62,...polar(.291,a,.025),.015,.015,.004,Math.PI/4-a);
    k.box(0x2f9991,...polar(.291,a,.028),.009,.009,.004,Math.PI/4-a);
    if(i%4===0){
      k.box(0x683d2d,...polar(.318,a,-.059),.051,.008,.124,-a);
      k.box(0xffc057,...polar(.323,a,-.059),.038,.005,.11,-a);
      k.box(0x175358,...polar(.326,a,-.059),.021,.004,.098,-a);
    }
  }
  // Raised sunburst at the crown.
  for(let i=-3;i<=3;i++)k.box(0xffcd62,...polar(.299,i*.045,.028),.005,i===0?.044:.029,.006,-i*.045);
  k.add(new T.OctahedronGeometry(.024).scale(.93,1.19,.64),0x1daca5,0,centre+.292,.037);
  const ring=k.finish();ring.material.side=T.DoubleSide;
  const back=new T.Mesh(new T.CircleGeometry(.304,64),new T.MeshStandardMaterial({color:0x59342c,side:T.BackSide}));
  back.position.set(0,centre,-.33);parent.add(back);
}

// All vertices stay on their original eye ray. A homogeneous depth transform
// fits the cavern behind the opening but in front of the barrel back. This
// keeps other railway scenery from occluding a gallery metres behind the wall.
function interior(time,inside){
  return new T.ShaderMaterial({
    defines:inside?{VAULT:1}:{},side:T.DoubleSide,vertexColors:true,userData:{mineInterior:true},
    uniforms:{time,gate:{value:gate},centre:{value:centre},radius:{value:aperture}},
    vertexShader:`
      varying vec3 pigment,local,eye;
      uniform float gate,time;
      attribute float glow;
      void main(){
        mat3 basis=mat3(modelViewMatrix);
        eye=transpose(basis)*(-modelViewMatrix[3].xyz)/dot(basis[0],basis[0]);
        local=position;
        float d=max(0.,-local.z-gate);
        #ifdef VAULT
        if(glow==-1.){
          float a=time*.56;
          local.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xz-vec2(0.,1.87))+vec2(0.,1.87);
          local.y+=.04*sin(1.55*time);
        }else if(glow< -1.){
          local+=.076*vec3(sin(time*.47+glow),cos(time*.83+glow*12.),sin(time*.37-glow));
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
        // Keep the hall in front of the wall without changing either eye ray.
        gl_Position.z=.32*gl_Position.z-.68*gl_Position.w;
        #else
        float f=d/max(.001,eye.z+gate+.04);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local+eye*f,1.+f);
        #endif
        float flicker=.91+.07*sin(8.3*time+position.z*5.)+.045*sin(17.*time+position.x*4.);
        float pulse=.89+.11*sin(2.3*time+position.x*9.-position.z);
        float light=.75+.18*normal.y+.14*normal.z;
        vec3 c=color*light;
        if(glow<0.)c=color*(glow==-1.?1.45+.33*sin(time*2.):1.15+.9*sin(time*2.+glow*17.));
        else if(glow>0.)c=color*glow*(glow>1.9?flicker:pulse);
        else{
          float side=abs(position.x);
          float lamp=exp(-5.*length(vec3(side-.156,position.y-.21,position.z+.318)));
          lamp+=.82*exp(-4.*length(vec3(position.x+.198,position.y-.17,position.z+.717)));
          lamp+=.85*exp(-3.*length(vec3(position.x-.24,position.y-.11,position.z+1.225)));
          #ifdef VAULT
          lamp+=exp(-3.*abs(length(local.xz-vec2(0.,.04))-1.33)-2.*abs(local.y-.65))*smoothstep(-.1,.25,local.z);
          float sun=exp(-1.65*length(local-vec3(0.,.38,1.87)));
          c+=vec3(1.4,.44,.08)*sun*pulse;
          float rim=exp(-2.2*abs(length(local.xz-vec2(0.,.04))-1.74));
          c+=vec3(.36,.142,.038)*rim*exp(-abs(local.y-.7)*1.55)*flicker;
          c+=vec3(.01,.11,.14)*exp(-2.*abs(local.y+1.));
          #endif
          float blue=exp(-4.*length(vec3(side-.26,position.y-.086,position.z+.53)));
          c*=vec3(.81,.7,.85)+vec3(3.6,1.85,.5)*lamp*flicker+vec3(.2,2.,2.8)*blue*pulse;
        }
        c*=glow>1.9?.21:(glow==0.?.115:.026);
        pigment=mix(c,vec3(.009,.023,.062),smoothstep(.85,6.,d)*.52);
      }`,
    fragmentShader:`
      uniform float gate,centre,radius;
      varying vec3 pigment,local,eye;
      void main(){
        #ifndef VAULT
        if(eye.z<=-gate)discard;
        vec2 q=mix(eye.xy,local.xy,(eye.z+gate)/(eye.z-local.z))-vec2(0.,centre);
        if(dot(q,q)>radius*radius)discard;
        #endif
        vec3 result=pigment;
        #ifdef VAULT
        // Soft light in the air surrounding the sunstone. Stop the ray at
        // the visible surface so foreground wood still occludes the glow.
        vec3 beam=local-eye;
        vec3 heart=vec3(0.,.42,1.87)-eye;
        vec3 closest=beam*clamp(dot(heart,beam)/dot(beam,beam),0.,1.)-heart;
        result+=vec3(.21,.081,.014)*exp(-6.*dot(closest,closest));
        #endif
        gl_FragColor=vec4(result,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function cavern(parent,inside=false){
  // Pack stone, timber, lamps and crystal facets into a single draw.
  const xyz=[],rgb=[],shine=[];
  function face(a,b,c,color,power=0){
    const col=new T.Color(color);
    for(const v of [a,b,c]){
      xyz.push(...v);rgb.push(col.r,col.g,col.b);shine.push(power);
    }
  }
  const solid=(geo,c,power=0)=>{
    const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,col=new T.Color(c);
    for(let i=0;i<p.count;i++){
      xyz.push(p.getX(i),p.getY(i),p.getZ(i));rgb.push(col.r,col.g,col.b);shine.push(power);
    }
    g.dispose();if(geo!==g)geo.dispose();
  };
  function bar(a,b,w,c,h=w){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),m=p.clone().lerp(q,.5);
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),q.sub(p).normalize());
    solid(new T.BoxGeometry(w,h,p.distanceTo(m)*2+.001).applyQuaternion(rot).translate(...m.toArray()),c);
  }
  const axis=d=>centre-.18*d;
  let prev,mouth;
  for(const [d,r] of [[gate,.269],[.34,.333],[.39,.361],[.62,.427],[.89,.5],[1.21,.61],[1.54,.82],[1.92,1.24],[2.52,1.69],[3.5,2.28],[4.7,2.7],[depth,3.1],[depth,0]]){
    if(inside&&d<.62)continue;
    const loop=[];
    for(let i=0;i<24;i++){
      const a=tau*i/24+.085*Math.sin(d*17);
      const size=r*(d===gate?1:1+.12*Math.sin(i*91+d*25));
      loop.push([size*Math.cos(a),(d===gate?centre:axis(d))+size*Math.sin(a),-d]);
    }
    if(prev)for(let i=0;i<24;i++){
      const j=(i+1)%24;
      const palette=d<.42?[0x965035,0xa8623d,0x854936,0x684039,0x613339]:
        [0x263048,0x48415a,0x49405b,0x323655,0x292441];
      face(prev[i],loop[i],prev[j],palette[(i*7+xyz.length)%5]);
      face(loop[i],loop[j],prev[j],palette[(i*3+1)%5]);
    }
    if(!prev)mouth=loop;
    prev=loop;
  }
  function vein(x,y,z,size,purple=false){
    const palette=purple?[0x9667fe,0xf3bfff,0x754de0,0xdf9eff]:[0x15d6de,0xb9fff0,0x168fc1,0x47fcdd];
    for(let j=-2;j<=2;j++){
      const angle=j*.37+Math.sign(x)*.25,h=size*(j===0?1:.44+.24*Math.sin(j*21+1)),w=size*.12;
      const tip=[x-Math.sin(angle)*h,y+Math.cos(angle)*h,z];
      const ring=(i,t)=>[x+w*Math.cos(i*tau/5)-Math.sin(angle)*t,y+Math.cos(angle)*t,z+w*Math.sin(i*tau/5)];
      for(let i=0;i<5;i++){
        const a=ring(i,0),b=ring(i+1,0),u=ring(i,h*.73),v=ring(i+1,h*.73);
        face(a,b,u,palette[i%4],.76);face(b,v,u,palette[i%4],1.18);
        face(u,v,tip,palette[(i+1)%4],1.64);
      }
    }
  }
  const gold=0xe9a74d,wood=0xb66937,dark=0x693334;
  function lantern(x,y,z,s){
    bar([x,y,z],[x,y-.052*s,z],.004*s,dark);
    for(const [dy,r,h,c,p] of [[.054,.023,.012,0x317073,0],[.081,.016,.044,0xffbd4c,2.9],[.106,.021,.008,gold,0]]){
      solid(new T.CylinderGeometry(r*.78*s,r*s,h*s,8).translate(x,y-dy*s,z),c,p);
    }
    for(const side of [-1,1])bar([x+side*.013*s,y-.058*s,z+.008*s],[x+side*.013*s,y-.105*s,z+.008*s],.003*s,dark);
  }
  for(const [d,s] of [[.36,1],[.77,1.06],[1.29,1.13],[2,1.22]]){
    const y=axis(d)-.055*(d-.36),z=-d,r=.243*s,b=y-.21*s,t=y+.228*s;
    bar([-r-.04*s,t,z],[r+.04*s,t,z],.044*s,wood);
    for(const sign of [-1,1]){
      const x=sign*r;
      bar([x,b,z],[x,t,z],.043*s,wood);
      bar([x,t-.116*s,z],[x*.52,t,z],.033*s,0xd18a47);
      for(const h of [b,t-.065*s,t])bar([x,h,z-.026*s],[x,h,z+.026*s],.054*s,dark,.022*s);
      solid(new T.IcosahedronGeometry(.008*s,0).translate(x,t,z+.03*s),gold);
      if(sign===Math.sign(Math.sin(5*d)))lantern(sign*.156*s,t-.016*s,z+.042*s,s);
      if(inside&&d<1)vein(sign*(r-.024*s),b+.055*s,z+.08*s,s*(sign<0?.185:.134),sign>0);
    }
  }
  // A plank bridge ends over the drop. The rails narrow in perspective.
  for(let j=inside?4:3;j<31;j++){
    const d=.136+.066*j,y=.04-.14*d;
    bar([-.20,y,-d],[.20,y,-d],.06,j%3?wood:0x8f492e,.022);
  }
  for(const sign of [-1,1]){
    for(const x of [.074,.19]){
      const y=x<.1?.058:.17,start=inside?.375:.32;
      bar([sign*x,y-.14*start,-start],[sign*x,y-.14*2.15,-2.15],.012,x<.1?0x91acaf:wood);
    }
    for(let i=2;i<=8;i++){
      const z=-.26*i,y=.04+z*.14;
      bar([sign*.19,y,z],[sign*.19,y+.13,z],.019,wood);
    }
    for(let j=0;j<9;j++){
      const d=1.9+j*.39;
      vein(sign*(.55+d*.17),axis(d)-.55,-d,.48+.25*Math.cos(j*4),j%3===0);
    }
  }
  for(let j=-4;j<=4;j++)vein(j*.37,-1.66,-4.8+.2*Math.cos(j*6),1.39+.32*Math.sin(j*21),j%2===0);
  if(inside)vault({face,solid,bar,lantern,vein},mouth);
  const g=new T.BufferGeometry();
  for(const [name,data,n] of [['position',xyz,3],['color',rgb,3],['glow',shine,1]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));
  g.computeVertexNormals();
  const time={value:0},o=new T.Mesh(g,interior(time,inside));
  o.name=inside?'Sunstone vault':'Sunstone depths';o.frustumCulled=false;parent.add(o);
  return dt=>{time.value+=dt};
}
