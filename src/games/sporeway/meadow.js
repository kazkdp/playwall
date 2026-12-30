import { BufferGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { clamp,ease,V } from './layout.js';
import { group,random } from './craft.js';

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
      uniform sampler2D page;
      uniform float clock,night,harvest,veil,welcome,village;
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

// Cover a full half-sphere behind the aperture. Project the original
// paintings from the fixed survey point. Outside the picture there is
// an independent angular UV set, with no folded or mirrored edge texels.
// Keep enough headroom for the low arch when the locked wall is below eye level.
const crown=l=>Math.max(l.height+.064,l.y+.65);

function valley(parent,l,sign,u,test,arrival){
  const distance=clamp(l.depth*.5,.68,1.1),eye=l.eye.y;
  const w=l.radius*2.36,h=l.height*2.3;
  const high=crown(l)+.09,low=Math.min(l.y-.65,-.55);
  // The brook bends towards the clear side of the bank. Reflect the
  // composition with the surveyed lane so the wood never masks the bend.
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
    return [sign*x,eye+y,-d,.5+(arrival?1:-1)*x*k/w,
      arrival?row(eye+y*k):(high-eye-y*k)/(high-low)];
  });
  terrain.setAttribute('grassUV',new Float32BufferAttribute(sideUV,2));
  add(parent,'Grass valley',terrain,ink(u,test,`
    vec2 edge=min(q,1.-q);
    float centre=smoothstep(.005,.07,min(edge.x,edge.y));
    vec3 grass=texture2D(sides,across).rgb;
    float pole=smoothstep(.41,.497,abs(across.y-.5));
    grass=mix(grass,mix(vec3(.012,.047,.023),vec3(.38,.53,.12),across.y),pole);
    c=texture2D(page,st).rgb;
    // The mill and the wheel are entirely in the painting. Keep
    // moving reflections in the water below the mill.
    float wet=smoothstep(.715,.87,q.y)*smoothstep(.02,.25,c.b);
    ${arrival?'':'wet*=1.-smoothstep(.06,.19,abs(q.x-.62));'}
    float ripple=sin(q.y*183.-clock*3.1+sin(q.x*52.+clock*.4)*1.6);
    c+=wet*vec3(.31,.25,.11)*smoothstep(.58,1.,ripple);
    c=mix(grass*.83,c*vec3(.88,.93,.94),centre);
  `, 'across=grassUV;', 'attribute vec2 grassUV;', 'varying vec2 across; uniform sampler2D sides;'));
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
    c+=vec3(2.6,2.3,1.6)*shine;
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
  valley(inside,l,side,{...u,page:b?art.mill:art.brook,sides:art.grass},test,b);
  thicket(inside,l,u,test);
  // A dome can surround the camera's frustum even when its entire
  // aperture is behind the player. Cull to the visible opening.
  for(const piece of inside.children)piece.geometry.boundingSphere=aperture.clone();
  canopy(rim,edge,u,b);
  const seeds=pollen(inside,l,u,test,b);
  return (active,quality)=>{
    inside.visible=rim.visible=active;
    seeds.visible=quality>.51;
  };
}
