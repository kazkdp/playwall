import { BufferGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { clamp,ease,V } from './layout.js';
import { giantMeadow } from './giant-meadow.js';
import { Clay,paint,TAU,group,random } from './craft.js';

// UVs use the artist's top-left origin. Each sheet shares its grid vertices.
function sheet(cols,rows,sample,count=1){
  const positions=[],uv=[],indices=[];
  for(let n=0;n<count;n++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,u=i/cols,v=j/rows]=sample(i/cols,j/rows,n);
    positions.push(x,y,z);uv.push(u,1-v);
    if(i && j){
      const a=positions.length/3-1;
      indices.push(a,a-1,a-cols-1,a-1,a-cols-2,a-cols-1);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  return g;
}

function ink(uniforms,test,fragment,vertex='',declarations='',shared=''){
  return new ShaderMaterial({
    ...test,side:DoubleSide,uniforms,
    vertexShader:`
      ${shared}
      varying vec2 st;
      varying float level;
      uniform float clock,wind;
      ${declarations}
      void main(){
        st=uv;level=0.;
        vec3 p=position;
        ${vertex}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${shared}
      varying vec2 st;
      varying float level;
      uniform float clock,night,harvest,veil,welcome,village;
      uniform vec4 sunPath,weather;
      void main(){
        vec2 q=vec2(st.x,1.-st.y);
        vec3 c;
        ${fragment}
        c*=mix(vec3(1.),vec3(1.08,.91,.72),harvest);
        c*=mix(vec3(1.),vec3(.4,.56,.85),night);
        gl_FragColor=vec4(mix(c,vec3(.58,.69,.71),veil),1.);
        #include <colorspace_fragment>
      }`,
  });
}

function add(parent,name,g,material){
  const mesh=new Mesh(g,material);
  mesh.name=name;parent.add(mesh);
  return mesh;
}

// Cover a full half-sphere behind the aperture. Project the mill
// painting from the fixed survey point. Outside the picture there is
// an independent angular UV set, with no folded or mirrored edge texels.
// Keep enough headroom for the low arch when the locked wall is below eye level.
const crown=l=>Math.max(l.height+.064,l.y+.875);

// Match the axle to the mill on the curved backdrop. The wheel has
// actual depth and a shadowed housing so a lean reveals its buckets.
function millWheel(parent,sign,u,test,distance,eye,radius,w,h){
  const dx=(.336-.5)*w,dy=(.5-.657)*h-eye;
  // Intersection of the survey ray with the valley sphere.
  const a=dx*dx+dy*dy+distance*distance,b=distance*distance;
  const k=(b+Math.sqrt(b*b+a*(radius*radius-b)))/a*.91;
  const g=new Clay(),oak=0x754321,gold=0xc38736;
  const at=(i,r,d)=>V(r*Math.cos(i*TAU/12),r*Math.sin(i*TAU/12),d);
  g.bean(0,0,-.16,1.02,1.03,.07,0x3e2918,24,6);
  g.tag=1;
  for(const d of [0,.31]){
    const ring=Array.from({length:33},(_,j)=>at(j*12/32,.88,d));
    g.cord(ring,.078,d?gold:oak,6);
    for(let i=0;i<12;i+=2)g.cord([at(i,.11,d),at(i,.91,d)],.056,oak,5);
  }
  for(let i=0;i<12;i++){
    g.grid(4,1,(s,v,j)=>{
      const p=at(i+(j%3?.08:0),j<2?.78:1.04,-.05+.42*v);
      g.vertex(p.x,p.y,p.z,j<2?oak:gold);
    });
    const pin=at(i,.88,.38);
    g.bean(pin.x,pin.y,pin.z,.045,.045,.04,0xffd67c,5,3);
  }
  g.cord([V(0,0,-.1),V(0,0,.44)],.19,oak,12);
  g.bean(0,0,.456,.162,.162,.06,0xe29633,10,5);
  for(let i=0;i<15;i++){
    g.tag=2+i/16;
    g.bean(.54+.28*Math.sin(i*9),-.76,.21+.23*Math.sin(i*4),.023,.038,.022,0xd2fffb,4,2);
  }
  const rotor={value:0};
  const wheel=g.mesh(parent,paint({...u,rotor},'uniform float rotor;',`
    if(part==1.){
      mat2 spin=mat2(cos(rotor),-sin(rotor),sin(rotor),cos(rotor));
      p.xy=spin*p.xy;n.xy=spin*n.xy;
    }else if(part>=2.){
      float age=fract(rotor*1.91+fract(part));
      p.y+=age*(1.-age)*1.15;p.x+=age*.34;
    }
  `,`
    c*=.78+.21*key;
    if(id>=2.)c=pigment;
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,'uniform float veil;'));
  wheel.scale.set(sign*k*w*.044,k*h*.068,k*h*.062);
  wheel.position.set(sign*dx*k,eye+dy*k,distance*(1-k));
  wheel.rotation.y=sign*.28;
  wheel.name='Clover mill wheel';
  return rotor;
}

function valley(parent,l,sign,u,test){
  const distance=clamp(l.depth*.5,.68,1.1),eye=l.eye.y;
  const w=l.radius*2.36,h=l.height*2.3;
  const radius=Math.max(3.2,2*l.radius,2*(l.height+Math.abs(eye)));
  // Invert the existing composition, including its extra head/foot room.
  const row=y=>{
    if(Math.abs(y)<.32*h)return .5-y/h;
    let lo=-1,hi=2;
    for(let j=0;j<14;j++){
      const mid=(lo+hi)/2;
      const height=(.5-mid)*h+.19*ease((.18-mid)/.18)-.18*ease((mid-.87)/.13);
      if(height>y)lo=mid;else hi=mid;
    }
    return (lo+hi)/2;
  };
  const sideUV=[];
  const terrain=sheet(80,60,(s,t)=>{
    const lon=Math.PI*(s-.5),lat=Math.PI*(.5-t);
    const r=radius*Math.cos(lat);
    const x=r*Math.sin(lon),y=radius*Math.sin(lat),d=r*Math.cos(lon)+.000001;
    const k=distance/(distance+d);
    sideUV.push(s,1-t);
    return [sign*x,eye+y,-d,.5+x*k/w,row(eye+y*k)];
  });
  terrain.setAttribute('grassUV',new Float32BufferAttribute(sideUV,2));
  add(parent,'Grass valley',terrain,ink(u,test,`
    vec2 edge=min(q,1.-q);
    float centre=smoothstep(.005,.07,min(edge.x,edge.y));
    vec3 grass=texture2D(sides,across).rgb;
    float pole=smoothstep(.41,.497,abs(across.y-.5));
    grass=mix(grass,mix(vec3(.012,.047,.023),vec3(.38,.53,.12),across.y),pole);
    c=texture2D(page,st).rgb;
    float wet=smoothstep(.608,.74,q.y)*smoothstep(.03,.20,c.b)*smoothstep(.02,.12,c.g-c.r);
    float ripple=sin(q.y*183.-clock*3.1+sin(q.x*52.+clock*.4)*1.6);
    if(wet>.001){
      float flow=sin(104.*q.x+173.*q.y-4.*clock+2.1*ripple);
      vec2 refraction=vec2(flow,.82*ripple)*.0022;
      c=mix(c,texture2D(page,st+refraction).rgb,wet);
      c+=wet*vec3(.39,.38,.23)*smoothstep(.18,1.,ripple+.48*flow);
    }
    // Keep the wheel's recess dark between the moving spokes.
    vec2 hub=(q-vec2(.336,.657))/vec2(.044,.068);
    c=mix(c,vec3(.044,.024,.007),1.-smoothstep(.84,1.05,length(hub)));
    float shaft=.5+.5*sin(39.*q.x+25.*q.y+.26*clock+sin(71.*q.x+.42*clock));
    c*=.85+.15*shaft;
    c+=vec3(.59,.39,.098)*shaft*shaft*harvest*(1.-smoothstep(.38,.77,q.y));
    float fog=1.-smoothstep(.01,.176,abs(q.y-.68-.027*sin(12.*q.x+clock*.31)));
    c=mix(c,vec3(.74,.81,.56),weather.y*fog*.34);
    vec2 windowUV=(q-vec2(.224,.603))*vec2(1.5,1.);
    float first=1.-smoothstep(.012,.024,length(windowUV));
    float second=1.-smoothstep(.009,.022,length((q-vec2(.113,.596))*vec2(1.5,1.)));
    c+=vec3(.96,.32,.058)*(first*smoothstep(.1,1.,weather.z)+second*smoothstep(4.,5.,weather.z));
    float plume=(.46-q.y)*5.;
    float bend=.242-.041*plume+.014*plume*sin(8.*plume-clock*1.45);
    float smoke=1.-smoothstep(.0,.004+.026*max(0.,plume),abs(q.x-bend));
    c=mix(c,vec3(.89,.81,.57),.49*smoke*smoothstep(4.,5.,weather.z)*smoothstep(0.,.09,plume)
      *(1.-smoothstep(.15,1.,plume))*(.66+.34*sin(16.*plume-clock*2.)));
    c=mix(grass*.83,c*vec3(.88,.93,.94),centre);
  `, 'across=grassUV;', 'attribute vec2 grassUV;', 'varying vec2 across; uniform sampler2D page,sides;'));
  return millWheel(parent,sign,u,test,distance,eye,radius,w,h);
}

// Sample the same bend at a blade vertex and at a bead's attachment
// point. The bead rides the surface without stretching in the gust.
const breeze=`
  vec3 bend(float x,float t){
    float a=clock*1.2+x*3.;
    return (.004+.011*wind)*t*t*vec3(sin(a),.48*cos(a*.72),.65*sin(a*.83));
  }`;

// These tall, folded leaves lie just outside the head-on sight lines.
// Leaning across the opening reveals their sides at different depths.
function thicket(parent,l,u,test){
  const distance=clamp(l.depth*.5,.68,1.1);
  const blades=sheet(6,22,(s,t,n)=>{
    const side=n%2?1:-1,j=n>>1;
    const d=.23+j*.28,scale=1+d/distance;
    const width=(.1+.031*j)*(1-t**4);
    const rib=(2*s-1)*width;
    const sweep=.17*Math.sin(t*5.2+n*1.7)+.29*t*t;
    const x=side*((l.radius+.082)*scale+.165+sweep)+rib*.56;
    const y=l.eye.y+((2*t-1)*(l.height+.48)-l.eye.y)*scale;
    return [x,y,-d+side*rib*.85-.39*Math.abs(rib)+.09*Math.sin(t*6+n)];
  },8);
  add(parent,'Side grass',blades,ink(u,test,`
    float rib=abs(q.x-.5)*2.;
    float fibre=.064*sin(86.*q.x+sin(q.y*8.))+.045*sin(171.*q.x);
    float light=smoothstep(.04,.87,q.y+.12*sin(q.x*2.+level));
    c=mix(vec3(.006,.058,.033),vec3(.24,.485,.022),light);
    c*=.56+.44*q.x+fibre+.18*sin(q.y*14.+level);
    c+=vec3(.46,.51,.078)*light*(smoothstep(.95,1.,rib)+.3*(1.-smoothstep(0.,.09,rib)));
  `,`
    p+=bend(p.x,1.-st.y)*2.;
    level=position.z*9.+.33*sin(clock*.8);
  `,breeze));
}

function canopy(parent,edge,u,arrival){
  // Roll the rim back to the actual stencil plane. At grazing angles
  // a freestanding blade leaves a slit of passthrough along its edge.
  const fold=sheet(78,6,(s,t)=>{
    const p=edge[(41+Math.round(s*78))%80];
    const reach=.035-.016*clamp(p.x*4,-1,1);
    const k=1+.017*Math.sin(t*Math.PI);
    return [p.x*k,p.y,t*reach-.002];
  });
  add(parent,'Grass rim',fold,ink(u,{},`
    c=mix(vec3(.012,.083,.034),vec3(.155,.32,.033),q.y);
    c*=.83+.11*sin(34.*q.y)+.08*cos(21.*q.x);
  `));
  const blade=ink(u,{},`
    float vein=abs(q.x-.5)*2.;
    float fibres=73.*q.x+1.3*sin(9.*q.y)+.58*sin(31.*q.x+q.y*6.);
    float grain=.1*sin(fibres)+.047*sin(fibres*2.7)+.039*sin(4.3*fibres+q.y*36.);
    float sun=smoothstep(.1,.91,q.y)+.11*sin(q.y*18.);
    c=mix(vec3(.007,.072,.039),vec3(.33,.58,.028),sun);
    float dapple=sin(q.y*37.+sin(q.x*5.+q.y*16.)+sin(q.y*17.)+level);
    c*=.48+grain+.51*q.x+.12*dapple+.18*sin(7.*q.x+q.y*11.);
    c+=vec3(.27,.21,.017)*sun*smoothstep(.45,1.,dapple)*(.33+q.x);
    c+=vec3(.46,.42,.041)*(.48+.52*sun)*
      (.48*(1.-smoothstep(.01,.085,vein))+.88*smoothstep(.91,1.,vein));
  `,`
    p+=bend(p.x,1.-st.y);
    level=(.21+.62*wind)*sin(.59*clock+p.x*3.);
  `,breeze);
  const beads=[];
  for(const side of [-1,1]){
    const points=side<0?edge:edge.slice().reverse();
    const curve=t=>{
      const f=39-t*46,i=Math.floor(f);
      return points[(i+80)%80].clone().lerp(points[(i+81)%80],f-i);
    };
    // Resample by length. The portal superellipse crowds its corners.
    const path=[curve(0)],dist=[0];
    for(let i=1;i<=120;i++){
      path.push(curve(i/120));
      dist.push(dist[i-1]+path[i].distanceTo(path[i-1]));
    }
    const at=t=>{
      const d=clamp(t,0,1)*dist.at(-1);
      let i=1;
      while(dist[i]<d)i++;
      return path[i-1].clone().lerp(path[i],(d-dist[i-1])/(dist[i]-dist[i-1]));
    };
    const grass=sheet(8,86,(s,t)=>{
      const p=at(t),v=at(t+.018).sub(at(t-.018)).normalize();
      const w=(s*2-1)*(.043+.017*Math.sin(11*t+side))*ease(t/.18)*(1-ease((t-.69)/.31));
      return [p.x+v.y*w*side,p.y-v.x*w*side,.032+.009*Math.sin(8*t)+side*.017-.24*Math.abs(w),s,t];
    });
    add(parent,'Bent grass',grass,blade);
    const row=side===(arrival?1:-1)?58:43;
    for(const [j,column,r] of [[row,4,.015],[row+1,6,.0065],[row-4,3,.004]]){
      const pos=grass.attributes.position,i=j*9+column;
      beads.push([pos.getX(i),pos.getY(i),pos.getZ(i)+r*.35,r,j/86]);
    }
  }
  if(arrival){
    // Free ends peel away from the silhouette and curl into the room.
    // The root of each strip overlaps the rolled rim throughout the gust.
    const curls=sheet(6,19,(s,t,j)=>{
      const side=j%2?1:-1,outer=j>=2;
      const tall=side>0;
      const start=outer?18:(tall?13:11);
      const p=edge[side>0?start:80-start];
      const a=t*(outer?1.92:2.32);
      const length=outer?.142:tall?.251:.199;
      const f=(s*2-1)*(outer?.015:.026)*Math.pow(1-t,.62);
      const outward=length*(1-Math.cos(a))*.55;
      return [p.x+side*(outward+f*Math.cos(a)),p.y+length*Math.sin(a)-f*Math.sin(a),
        .009+.131*t*t+.09*t-.24*Math.abs(f),s,.25+.75*t];
    },4);
    add(parent,'Curled tips',curls,blade);
  }
  // Opaque, view-dependent glints and reflected grass. No scene readback.
  const drops=new SphereGeometry(1,14,10);
  drops.setAttribute('along',new InstancedBufferAttribute(new Float32Array(beads.map(b=>b[4])),1));
  const dew=new InstancedMesh(drops,ink(u,{},`
    float shine=pow(max(0.,1.-length(st-vec2(-.32,.48))),9.);
    float lens=smoothstep(-.28,.61,-st.y);
    c=mix(vec3(.012,.079,.066),vec3(.52,.73,.12),lens);
    c+=vec3(.58,.78,.72)*(level*.81+smoothstep(.16,.85,st.y)*.68);
    c+=vec3(2.6,2.3,1.6)*shine*(1.1+.56*harvest-.48*weather.x);
  `,`
    p=(instanceMatrix*vec4(p,1.)).xyz+bend(instanceMatrix[3].x,along);
    vec3 n=normalize(normalMatrix*normal);
    vec3 eye=normalize(-(modelViewMatrix*vec4(p,1.)).xyz);
    level=pow(1.-clamp(dot(n,eye),0.,1.),2.);
    st=n.xy-.54*eye.xy;
  `,breeze+'attribute float along;'),beads.length);
  const matrix=new Matrix4();
  beads.forEach(([x,y,z,r],i)=>dew.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(x,y,z)));
  dew.name='Dew';parent.add(dew);
}

// A small number of seeds on the far side of the glass. Use real depth
// and the bank stencil so none can stray into the hand or walking lane.
function pollen(parent,l,u,test,arrival){
  const rand=random(arrival?82:427);
  const seeds=new InstancedMesh(new IcosahedronGeometry(1),ink(u,test,`
    c=vec3(1.,.81,.32)*level;
  `,`
    vec3 origin=instanceMatrix[3].xyz;
    float seed=origin.x*17.+origin.z*4.;
    float phase=seed+clock*(.34+.09*sin(seed));
    float lit=.5+.5*sin(phase*1.71);
    level=.53+.64*lit;
    p=origin+mat3(instanceMatrix)*p*smoothstep(.02,.73,lit);
    p+=vec3(.085*sin(phase)+wind*.075,.059*sin(phase*1.4),.048*cos(phase));
  `),18);
  const matrix=new Matrix4();
  for(let i=0;i<seeds.count;i++){
    const r=.0016+.0024*rand();
    seeds.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(
      (rand()-.5)*l.radius*2.5,(rand()-.28)*l.height*1.6,-.38-rand()*.94));
  }
  seeds.name='Drifting pollen';parent.add(seeds);
  return seeds;
}

// Floor to canopy. The upper arc keeps its scale and centre even when
// the wall is high. The two last segments form a flat, unframed threshold.
export function clearing(l,b){
  const edge=[];
  for(let i=0;i<=80;i++){
    const j=Math.min(i,80-i),side=i<40?1:-1;
    const angle=Math.min(j,20)*Math.PI/40;
    const t=clamp((j-20)/19,0,1);
    const w=l.radius*(1+.018*Math.sin(7*angle*side)+.024*Math.sin(t*8+side)*t);
    const x=j===40?0:side*w*Math.pow(Math.sin(angle),b?.68:.42);
    const y=j>=20?l.floor*t:(b?l.height+.064:crown(l))*Math.pow(Math.cos(angle),.54)*(1+.021*Math.sin(9*angle*side));
    edge.push(V(x,y,0));
  }
  return edge;
}

export function meadow(stage,interior,l,edge,x,b,u,test,art,aperture){
  const inside=group(interior),rim=group(stage),side=Math.sign(x);
  let rotor;
  if(b){
    rotor=valley(inside,l,side,{...u,page:art.mill,sides:art.grass},test);
    thicket(inside,l,u,test);
  }
  const field=b?null:giantMeadow(inside,l,u,test);
  // A dome can surround the camera's frustum even when its entire
  // aperture is behind the player. Cull to the visible opening.
  for(const piece of inside.children){
    piece.geometry.boundingSphere=aperture.clone();
    piece.geometry.boundingSphere.center.sub(piece.position);
  }
  canopy(rim,edge,u,b);
  const seeds=pollen(inside,l,u,test,b);
  return (active,quality,turn)=>{
    if(rotor)rotor.value=turn;
    inside.visible=rim.visible=active;
    seeds.visible=quality>.51;
    if(field)field(quality);
  };
}
