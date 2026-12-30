import { BufferGeometry, CircleGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { clamp,ease } from './layout.js';
import { group } from './craft.js';

// UVs use the artist's top-left origin. Share grid vertices so the near
// bank, the stream bed and the canopy meet even when seen from the side.
function sheet(cols,rows,sample){
  const positions=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,u=i/cols,v=j/rows]=sample(i/cols,j/rows);
    positions.push(x,y,z);uv.push(u,1-v);
    if(i && j){
      const a=j*(cols+1)+i;
      indices.push(a,a-1,a-cols-1,a-1,a-cols-2,a-cols-1);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  return g;
}

function ink(uniforms,test,fragment,vertex=''){
  return new ShaderMaterial({
    ...test,side:DoubleSide,uniforms,
    vertexShader:`
      varying vec2 st;
      varying float level;
      uniform float clock,wind;
      void main(){
        st=uv;level=0.;
        vec3 p=position;
        ${vertex}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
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

// Project from a fixed survey point, never from the live head or an XR
// eye. The same metre of scenery must stay put when the player leans.
function valley(parent,l,sign,arrival,u,test){
  const distance=clamp(l.depth*.5,.68,1.1),eye=l.eye.y;
  const w=l.radius*2.36,h=l.height*2.3;
  const project=(a,b,d)=>{
    const k=1+d/distance;
    // Extend the outermost foliage for a crouching viewer. Keep the
    // central mill, spillway and stream in the original projection.
    const canopy=.19*ease((.18-b)/.18);
    const bank=.18*ease((b-.87)/.13);
    return [sign*(a-.5)*w*k,eye+((.5-b)*h+canopy-bank-eye)*k,-d];
  };
  const terrain=sheet(72,52,(s,t)=>{
    const a=(72*s-2)/68,b=(52*t-2)/48;
    // Wrap the painting back to the aperture beyond its normal field of
    // view. Recede farthest into the sunlit cleft between the grass.
    const x=clamp(a,0,1),y=clamp(b,0,1);
    const inset=Math.min(a*34,b*24,(1-a)*34,(1-b)*24);
    const valley=ease(1-Math.abs(x-.55)*5.2);
    const d=1.72+(.6+1.88*valley)*ease((.74-y)*4)-.76*ease((y-.75)*4);
    return [...project(x,y,d+(d-.0002)*Math.min(0,inset)),a,b];
  });
  const background=ink(u,test,`
    vec2 edge=max(abs(q-.5)-.5,vec2(0.));
    vec2 sampleAt=1.-abs(1.-abs(q));
    c=texture2D(page,vec2(sampleAt.x,1.-sampleAt.y)).rgb;
    c*=1.-.45*smoothstep(0.,.04,max(edge.x,edge.y));
    // Catch sunlight only on the reflected highlights in the brook.
    float wet=smoothstep(.62,.87,q.y)*smoothstep(.02,.25,c.b);
    float ripple=sin(q.y*183.-clock*3.1+sin(q.x*52.+clock*.4)*1.6);
    c+=wet*vec3(.31,.25,.11)*smoothstep(.58,1.,ripple);
    c*=vec3(.88,.93,.94);
  `);
  add(parent,'Grass valley',terrain,background);
  if(!arrival)return;
  // The wheel is painted in three-quarter view. Turn the circular face
  // inside a fixed foreshortened mount. Leave the spillway stationary.
  const mount=group(parent,...project(510/1536,675/1024,1.72));
  const k=1+1.72/distance;
  mount.position.z+=.018;
  mount.scale.set(sign*w*k*54/1536,h*k*72/1024,1);
  const wheel=new CircleGeometry(1,36);
  const uv=wheel.attributes.uv;
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,(510+(uv.getX(i)-.5)*108)/1536,1-(675-(uv.getY(i)-.5)*144)/1024);
  // Submerge the paddles behind the painted foam at the waterline.
  return add(mount,'Mill wheel',wheel,ink(u,test,`
    if(level<-.77)discard;
    c=texture2D(page,st).rgb*vec3(.88,.93,.94);
  `,`level=(modelMatrix*vec4(p,0.)).y/length(vec2(modelMatrix[0].y,modelMatrix[1].y));`));
}

// Ribbed folded blades that follow the opening. Their central crease and
// their roots stay in place while a gust bends the exposed tips.
function canopy(parent,edge,u){
  const blade=ink(u,{},`
    float vein=abs(q.x-.5)*2.;
    float fibres=73.*q.x+1.3*sin(9.*q.y)+.58*sin(31.*q.x+q.y*6.);
    float grain=.1*sin(fibres)+.047*sin(fibres*2.7)+.039*sin(4.3*fibres+q.y*36.);
    float sun=smoothstep(.1,.91,q.y)+.11*sin(q.y*18.);
    c=mix(vec3(.007,.072,.039),vec3(.33,.58,.028),sun);
    float dapple=sin(q.y*37.+sin(q.x*5.+q.y*16.)+sin(q.y*17.));
    c*=.48+grain+.51*q.x+.12*dapple+.18*sin(7.*q.x+q.y*11.);
    c+=vec3(.27,.21,.017)*sun*smoothstep(.45,1.,dapple)*(.33+q.x);
    c+=vec3(.46,.42,.041)*(.48+.52*sun)*
      (.48*(1.-smoothstep(.01,.085,vein))+.88*smoothstep(.91,1.,vein));
  `,`p.x+=sin(clock*1.2+position.x*3.)*(.004+.011*wind)*(1.-st.y)*(1.-st.y);`);
  for(const side of [-1,1]){
    const points=side<0?edge:edge.slice().reverse();
    const curve=t=>{
      const f=40-t*48,i=Math.floor(f);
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
    add(parent,'Bent grass',sheet(8,86,(s,t)=>{
      const p=at(t),v=at(t+.018).sub(at(t-.018)).normalize();
      const w=(s*2-1)*(.043+.017*Math.sin(11*t+side))*ease(t/.18)*(1-ease((t-.69)/.31));
      return [p.x+v.y*w*side,p.y-v.x*w*side,.032+.009*Math.sin(8*t)+side*.017-.24*Math.abs(w),s,t];
    }),blade);
  }
}

const cutout=`
  vec4 texel=texture2D(page,st);
  if(texel.a<.48)discard;
  c=texel.rgb;
`;

export function meadow(stage,interior,l,edge,x,b,u,test,art){
  const inside=group(interior),rim=group(stage),side=Math.sign(x);
  const wheel=valley(inside,l,side,b,{...u,page:b?art.mill:art.brook},test);
  canopy(rim,edge,u);
  const moss={...u,page:art.moss};
  add(rim,'Mossy lip',sheet(40,6,(a,t)=>{
    const p=a*2-1;
    return [p*(l.radius+.05),-l.height+.043*p*p+(b?.063:.02)*p**6+(.61-t)*.34,
      .033+.025*Math.cos(p*4)-.038*Math.abs(t-.61)];
  }),ink(moss,{},cutout));

  // Bend the painted acorn around a flat, door-width jamb. The art's
  // threshold (615,1125) sits on the actual deck. The window glow comes
  // from the same greeting / last-wave signal as the dock lanterns.
  const cottage=group(inside,x,0,b?-.166:-.706);
  const width=.676;
  add(cottage,'Hollow',sheet(48,32,(a,t)=>{
    const dx=(a-615/1254)*width,y=(1125/1254-t)*width;
    const turn=Math.max(0,Math.abs(dx)-.094);
    return [dx,y,-turn*turn*3.3-.056*ease((y-.32)/.19)];
  }),ink({...u,page:art.hut},test,cutout+`
    float pane=1.-smoothstep(.053,.089,length(vec2(abs(q.x-.492)-.265,q.y-.6)));
    c*=.77+.15*q.y;
    // A little amber bounce from the floor inside the open door.
    float hollow=1.-smoothstep(.119,.132,length(vec2(q.x-.49,max(0.,.735-q.y))));
    c+=vec3(.065,.018,.006)*hollow*smoothstep(.73,.9,q.y);
    c+=pane*c*vec3(1.,.68,.28)*(.26*village+welcome);
  `));
  // Roll the moss down over the bank. Continue the bark into the cut
  // beneath the portal instead of exposing a cutout edge above water.
  add(cottage,'Root bed',sheet(36,16,(a,t)=>{
    const dx=(a-.5)*1.08;
    const drop=ease((t-.56)/.24);
    const y=-.162+(.63-t)*.63-.68*dx*dx-(l.height+.46)*drop;
    return [dx*(1-.13*drop),y,-.007-.55*dx*dx+.039*Math.sin(t*3.)];
  }),ink(moss,test,cutout+`
    c*=1.-.82*smoothstep(.54,.79,q.y);
  `));
  return (active,scene,turn)=>{
    inside.visible=rim.visible=active;
    if(!active)return;
    cottage.position.y=b?scene.destination:scene.departure;
    if(wheel)wheel.rotation.z=-turn*.55;
  };
}
