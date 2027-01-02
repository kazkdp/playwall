import { BufferGeometry,DoubleSide,Float32BufferAttribute,Matrix4,Mesh,Object3D,Quaternion,ShaderMaterial } from 'three';
import { TAU } from './craft.js';
import { V,clamp,ease } from './layout.js';
import { AIR,HEAD,LEAN,TO_RAY,WASH } from './meadow-light.js';

const {sin,cos,PI,sqrt}=Math;
const PHI=(1+sqrt(5))/2,fract=x=>x-Math.floor(x);
// A dandelion clock is one sphere. Every parachute on it is found per pixel
// along the view ray, in front and through to the far side, so a head has
// real depth, hundreds of fine hairs and hardly any triangles.

// Where seed i sits on a head of n, with its spin. The shader finds the same
// places, so the modelled stalks end exactly under their parachutes.
export function seat(i,n,spin,out=V()){
  const a=TAU*fract(i*PHI),y=1-(2*i+1)/n,r=sqrt(1-y*y),x=cos(a)*r,z=sin(a)*r;
  return out.set(x*cos(spin)-z*sin(spin),y,x*sin(spin)+z*cos(spin));
}
// The windward side goes bare first.
export const blown=(q,loss)=>q.x*.62+q.y*.45+q.z*.64+.13*sin(q.x*9+4*q.y)>1-loss;

// Hairs of one parachute: r from its middle, a round it. Lines thinner than
// a pixel melt into their own average instead of shimmering.
const hairs=`
  float hairs(float r,float a,float n,float size,float px){
    float gap=max(.0001,r*size*6.2831853/n),line=size*.030*(1.-.45*r);
    float off=abs(fract(a*n/6.2831853)-.5)*gap;
    float sharp=1.-smoothstep(line-px*.6,line+px*.9,off);
    float k=mix(sharp,min(1.,line*2.3/gap),smoothstep(.22,.75,px/gap));
    return max(k*(1.-smoothstep(.80,1.,r)),.9*(1.-smoothstep(.03,.10,r)));
  }
`;
const vertex=`
  precision highp float;
  attribute vec3 corner;
  attribute vec4 what;
  uniform float clock,blow,puff;
  uniform vec4 rider,hero;
  uniform mat4 poses[3];
  varying vec3 mid,disc;
  varying vec4 info;
  varying float show;
  ${HEAD}
  ${LEAN}
  void main(){
    vec3 p=position;
    float kind=what.x;
    info=what;disc=corner;show=1.;mid=p;
    if(kind<.5){
      p+=lean(p);mid=p;
      // A flat shield facing each eye, just in front of the heart.
      vec3 eye=-transpose(mat3(modelViewMatrix))*modelViewMatrix[3].xyz;
      vec3 f=normalize(eye-p),s=normalize(vec3(f.z,0.,-f.x)),u=cross(f,s);
      float far=length(eye-p),R=corner.z;
      p+=f*R*.45+(s*corner.x+u*corner.y)*R*(1.+.42*R/max(far-R,.3));
    }else{
      vec3 q=corner*abs(what.w);float s=what.y*6.2831853;
      disc=what.z>.5?vec3(corner.x/.03,corner.y,-1.):vec3(corner.x,corner.z,1.);
      float roll=.35*sin(clock*.9+s*5.),tip=.30*cos(clock*.7+s*3.);
      if(kind<1.5){
        // Seeds that are already on their way. The wind hurries them along.
        float u=fract(what.y*7.31+(clock*.010+blow*.050)*(.7+.6*fract(what.y*31.)));
        float wide=1.5-p.z*1.05;
        p.x=mix(-wide,wide,u);
        p.y+=.16*sin(clock*.31+s*4.)+.07*sin(clock*.83+s*9.);
        p.z+=.20*sin(clock*.23+s*7.);
        show=smoothstep(0.,.07,u)*smoothstep(1.,.93,u);
      }else if(kind<2.5){
        float back=floor(what.y*4.)-1.;
        p=rider.xyz+vec3(sin(rider.w),0.,cos(rider.w))*back*-.17;
        p.y+=.112+.030*sin(clock*.9+back*2.)+.05*back*back;roll*=.4;tip*=.3;
      }else if(kind<3.5){
        // Every arrival shakes a few loose.
        float u=puff/(2.6+1.6*fract(what.y*17.));
        vec3 dir=normalize(p);
        show=smoothstep(0.,.06,u)*smoothstep(1.,.70,u);
        float go=1.-pow(1.-min(u,1.),2.2);
        p=hero.xyz+dir*hero.w*(.9+1.0*go)+vec3(.55*go*go,.16*sin(u*3.14),.18*go*max(0.,dir.z));
        p.x+=.05*sin(u*9.+s*4.);p.z=min(p.z,-.16);
      }
      if(kind<3.5){
        q.xy=vec2(q.x*cos(roll)-q.y*sin(roll),q.x*sin(roll)+q.y*cos(roll));
        q.yz=vec2(q.y*cos(tip)-q.z*sin(tip),q.y*sin(tip)+q.z*cos(tip));
        p+=q*show;
      }else p=(poses[int(what.y*4.)]*vec4(q,1.)).xyz;
      mid=p;
    }
    ${TO_RAY}
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragment=room=>`
  precision highp float;
  uniform float clock,night,harvest,welcome;
  uniform vec4 sunPath,weather;
  varying vec3 mid,disc;
  varying vec4 info;
  varying float show;
  ${HEAD}
  ${AIR}
  ${hairs}
  uniform float ease;
  const float PHI=1.61803398875;
  // The parachutes that cover one point of the sphere. Returns how much
  // light they catch, and in .y whether that place still has seeds at all.
  vec2 canopy(vec3 h,float n,float loss,float px){
    float ring=max(.0001,1.-h.y*h.y);
    float k=max(2.,floor(log2(n*3.14159265*2.2360680*ring)/1.38848383));
    float fk=pow(PHI,k)/2.2360680;
    vec2 F=vec2(floor(fk+.5),floor(fk*PHI+.5));
    vec2 ka=2.*F/n,kb=6.2831853*(fract((F+1.)*PHI)-(PHI-1.));
    mat2 inv=mat2(ka.y,-ka.x,kb.y,-kb.x)/(ka.y*kb.x-ka.x*kb.y);
    vec2 cell=floor(inv*vec2(atan(h.z,h.x),h.y-1.+1./n));
    float size=2.75/sqrt(n),clear=1.,here=0.;
    for(int s=0;s<4;s++){
      vec2 uv=vec2(s==1||s==3?1.:0.,s>1?1.:0.);
      float i=clamp(dot(F,uv+cell),0.,n-1.),a=6.2831853*fract(i*PHI);
      float y=1.-(2.*i+1.)/n,r=sqrt(max(0.,1.-y*y));
      vec3 q=vec3(cos(a)*r,y,sin(a)*r);
      vec3 away=h-q;
      float far=length(away)/(size*(.86+.28*fract(i*.377)));
      if(far>1.||y<-.90)continue;
      float seat=fract(i*.7548);
      float gone=step(1.-loss,q.x*.62+q.y*.45+q.z*.64+.13*sin(q.x*9.+4.*q.y));
      if(gone>.5)continue;
      here=1.;
      vec3 e=normalize(vec3(-q.z,.0001,q.x)),f=cross(q,e);
      clear*=1.-hairs(far,atan(dot(away,f),dot(away,e))+seat*6.,17.,size,px)*.88;
    }
    return vec2(1.-clear,here);
  }
  void main(){
    if(${room?'mid.z<0.':'info.x>3.5&&mid.z>=0.'})discard;
    vec3 d=normalize(ray),s=sunDir(),shine=sunTone();
    float toward=max(0.,dot(d,s)),dark=sunPath.w;
    // Towards the sun only the hairs burn. The down between them stays clear,
    // or the great heads melt into one white cloud.
    float blaze=.40+.70*pow(toward,5.)+.9*pow(toward,40.),hush=1.-.55*pow(toward,14.);
    vec3 cool=mix(vec3(.40,.56,.74),vec3(.16,.24,.52),dark),milk=mix(vec3(1.),vec3(1.06,.86,.74),sunPath.z);
    vec3 col;float alpha;
    if(info.x<.5){
      float R=disc.z;
      vec3 o=(eyeAt-mid)/R;
      float b=dot(o,d),m=b*b-dot(o,o)+1.;
      if(m<=0.)discard;
      float root=sqrt(m),t=-b-root,px=length(fwidth(d))*max(.1,-b)*.72;
      vec3 h1=o+d*t,h2=o+d*(-b+root);
      float spin=info.w,c0=cos(spin),s0=sin(spin),n=floor(info.y+.5);
      // The outline is the tips of hairs, not the rim of a bubble.
      vec3 tip=normalize(h1+h2);
      float tufts=texture2D(cloudy,vec2(atan(tip.x,tip.y)*1.3+spin,tip.z*.7+spin)).b;
      float edge=smoothstep(.02+.14*tufts,.20+.34*tufts,m),lamp=lit(floor(info.z)),loss=max(0.,fract(info.z)-.01);
      vec3 g1=vec3(h1.x*c0+h1.z*s0,h1.y,h1.z*c0-h1.x*s0),g2=vec3(h2.x*c0+h2.z*s0,h2.y,h2.z*c0-h2.x*s0);
      vec2 front,back;float nut=0.,small=0.;
      if(px*sqrt(n)>(ease>.5?.34:.50)){
        // Too small to see a single hair.
        // Thin in the middle, thick towards the rim, with a brown heart.
        float speck=texture2D(cloudy,g1.xy*.9+g1.z*.5+spin).b;
        front=vec2((.30+.28*smoothstep(.95,.35,m))*(.35+.75*speck+.55*tufts)*(1.-smoothstep(1.-loss-.05,1.-loss+.05,dot(g1,vec3(.62,.45,.64)))));back=front;
        small=1.;nut=smoothstep(.06,.012,1.-m);
      }else{
        // Seen edge on, the hairs crowd together.
        float slant=px/(.10+.90*root);
        front=canopy(g1,n,loss,slant);
        // A busy headset leaves out the far side of the sphere.
        back=ease>.5?vec2(.55*front.y,front.y):canopy(g2,n,loss,slant);
      }
      // Light comes round and through: the side towards the sun burns.
      float l1=.42+.58*max(0.,dot(h1,s)*.6+.4*h1.y+.25),l2=.45+.75*max(0.,dot(h2,s));
      float inner=exp(-(1.-m)*3.4);
      vec3 heart=vec3(1.30,.50,.10)*lamp*(inner*.9+.10)*(.45+.55*dark+.25*welcome);
      vec3 near=milk*(cool*.62*(.6+.4*h1.y)+shine*(l1*.46+blaze*.40));
      vec3 deep=milk*(cool*.42+shine*(l2*.38+blaze*.62))*.86;
      float rim=pow(1.-root,2.2);
      near+=shine*rim*(.10+.55*blaze)*(1.-.7*step(.001,small));
      // A breath of down fills the head. It is thickest round the edge.
      float fog=(.13+.42*rim+.12*inner)*hush*max(front.y,back.y);
      float a2=back.x*.74*(.45+.55*hush),a1=front.x*(.90+.10*rim);
      col=deep*a2+heart*(1.-a2*.5);alpha=1.-(1.-a2)*(1.-.32*lamp*inner);
      col=mix(col,(near+deep)*(.36+.10*rim)*(1.-.25*inner),fog);alpha=1.-(1.-alpha)*(1.-fog);
      col=mix(col,near+heart*.45,a1);alpha=1.-(1.-alpha)*(1.-a1);
      col=mix(col,vec3(.30,.17,.07)*(cool+shine*.5),nut*.8);alpha=max(alpha,nut*.8);
      col*=edge;alpha*=edge;
    }else{
      float px=length(fwidth(disc.xy))*.72,w=abs(info.w);
      if(disc.z<0.){
        float nut=1.-smoothstep(.05,.22,disc.y);
        alpha=(.40+.55*nut)*(1.-smoothstep(.45,1.,abs(disc.x)));
        col=mix(milk*(cool*.5+shine*.5),vec3(.34,.15,.05)*(cool+shine*.5),nut)*alpha;
      }else{
        float r=length(disc.xy);if(r>1.)discard;
        alpha=.07+.86*hairs(r,atan(disc.y,disc.x),21.,1.,px);alpha*=1.-smoothstep(.8,1.,r)*.6;
        col=milk*(cool*.50+shine*(.34+.62*blaze))*alpha;
      }
      alpha*=show;col*=show;
    }
    ${room?'':`
    // Far heads soak up the colour of the air.
    float f=1.-exp(-max(0.,length(mid-vec3(0.,0.,.4))-1.6)*(.050+.050*weather.y));
    col=mix(col,(airTone(d)*1.04+shine*.10*blaze)*alpha,f*.66);`}
    vec3 c=col/max(alpha,.001);
    ${WASH}
    gl_FragColor=vec4(c,alpha);
    #include <colorspace_fragment>
  }`;

// Heads and seeds share one sorted, see-through draw.
export function clockwork(){
  const pos=[],corner=[],what=[],index=[],heads=[];
  const put=(p,c,w)=>{pos.push(p.x,p.y,p.z);corner.push(...c);what.push(...w);return pos.length/3-1};
  function head(p,R,{n=190,loss=0,lamp=0,spin=0}={}){heads.push({p:p.clone(),R,n,loss,lamp,spin})}
  function parachute(kind,p,key,size){
    const w=f=>[kind,key,f,size],n=10;
    for(const [x,z] of [[1,0],[0,1]]){
      const a=[[-1,0],[1,0],[1,.66],[-1,.66]].map(([s,h])=>put(p,[.03*s*(x||.0001),h,.03*s*z],w(1)));
      index.push(a[0],a[1],a[2],a[0],a[2],a[3]);
    }
    const hub=put(p,[0,.64,0],w(0)),from=hub+1;
    for(let i=0;i<n;i++)put(p,[1.04*sin(i*TAU/n),.98+.05*sin(i*3),1.04*cos(i*TAU/n)],w(0));
    for(let i=0;i<n;i++)index.push(hub,from+i,from+(i+1)%n);
  }
  function geometry(){
    // Painted far to near. The player never gets behind any of them.
    heads.sort((a,b)=>(a.p.z-a.R*.3)-(b.p.z-b.R*.3));
    const own=index.splice(0);
    for(const {p,R,n,loss,lamp,spin} of heads){
      const first=pos.length/3,w=[0,n,lamp+.01+Math.min(.97,loss),spin],k=1/cos(PI/8);
      for(let i=0;i<8;i++)put(p,[k*sin((i+.5)*TAU/8),k*cos((i+.5)*TAU/8),R],w);
      for(let i=1;i<7;i++)index.push(first,first+i,first+i+1);
    }
    index.push(...own);
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('corner',new Float32BufferAttribute(corner,3));
    g.setAttribute('what',new Float32BufferAttribute(what,4));
    g.setIndex(index);
    return g;
  }
  return {head,parachute,heads,mesh(parent,uniforms,test,room=false){
    const mesh=new Mesh(geometry(),material(uniforms,test,room));
    mesh.frustumCulled=false;parent.add(mesh);return mesh;
  }};
}
export const material=(uniforms,test,room)=>new ShaderMaterial({uniforms,...test,transparent:true,depthWrite:false,
  side:DoubleSide,forceSinglePass:true,vertexShader:vertex,fragmentShader:fragment(room)});

// Three seeds leave the great clock with the gust and sail right over the
// crossing. They share their transform on both sides of the glass, and fold
// away before they come near an eye or a hand.
export function roomSeeds(front,bank,uniforms,test,l,hero){
  const poses=uniforms.poses.value,pose=new Object3D(),turn=new Quaternion(),axis=V(),up=V(0,1,0),target=V(),world=V();
  const c=clockwork();
  for(let i=0;i<3;i++)c.parachute(4,V(),(i+.5)/4,.062+.008*i);
  const room=c.mesh(front,uniforms,{},true);room.name='Room seeds';
  const behind=new Mesh(room.geometry,material(uniforms,test,false));
  behind.frustumCulled=false;behind.name='Leaving seeds';bank.add(behind);
  const from=[V(.45,.30,.80),V(.05,.62,.74),V(.72,-.10,.62)].map(d=>d.normalize().multiplyScalar(hero.w).add(V(hero.x,hero.y,hero.z)));
  return (s,season)=>{
    let any=false;
    for(let i=0;i<3;i++){
      const t=clamp((season-8.24-i*.42)/7.4,0,1),phase=t*11.5+i*2.39,release=ease(t*5);
      let size=0;
      if(t>0&&t<1){
        target.set(.31-.165*i-.52*t+.15*sin(phase),.835+.106*sin(phase*.55)+i*.031,from[i].z+(l.depth-.12-from[i].z)*t);
        pose.position.copy(from[i]).lerp(target,release);
        // Clear the top of the glass's own frame and the heads beneath.
        pose.position.y=Math.max(pose.position.y,.74+.02*i);
        axis.set(.42*sin(phase),1,.35*cos(phase*.62)).normalize();
        pose.quaternion.copy(turn.setFromUnitVectors(up,axis));
        world.set(s.layout.sign*pose.position.x,l.y+pose.position.y,l.depth-pose.position.z);
        let near=world.distanceTo(s.eye);
        for(const h of s.palms)if(h.seen)near=Math.min(near,h.p.distanceTo(world)+.22);
        size=ease(t*9)*(1-ease((t-.84)/.14))*ease((near-.51)/.28);
        any||=size>.001;
      }
      pose.scale.setScalar(size);pose.updateMatrix();poses[i].copy(pose.matrix);
    }
    room.visible=behind.visible=any;
  };
}
export const noPoses=()=>[new Matrix4(),new Matrix4(),new Matrix4()];
