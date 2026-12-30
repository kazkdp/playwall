import * as T from 'three';
import { clamp, count, far, landingY, near, rise, tread } from './layout.js';
import { pane } from './stage.js';

// A lump of slime is a row of weights strung along the outline of the stairs.
// The head flows over an edge and stretches, the rest is dragged after it and
// piles up on the step below. The volume never changes: where it is long it
// is thin.
const nodes=14, most=4, step=1/120, unit=tread+rise, flight=count*unit, end=flight+far-near;
const long=34, round=12, area=.0092;
// Distance along the outline to a place on it, and back.
function outline(out,s){
  if(s>=flight){out.d=near+s-flight;out.y=landingY;out.fall=false;return out;}
  const k=Math.max(0,Math.floor(s/unit)), t=s-k*unit;
  out.d=k*tread+Math.min(t,tread);out.y=-.04-(k+1)*rise-Math.max(0,t-tread);out.fall=t>tread;
  return out;
}
const along=d=>d>=near?flight+d-near:Math.floor(d/tread)*unit+d%tread;

export function slimes(s){
  const {L,random,film}=s, spot={}, p=new T.Vector3();
  const list=Array.from({length:most},()=>({active:false,at:new Float32Array(nodes),v:new Float32Array(nodes),x:0,color:0,serial:0,
    wobble:0,rate:0,fade:1,going:false,still:0,below:0,trail:0,moved:true,age:0,tail:0,head:0}));
  let serial=0, debt=0;
  function say(b,loud,pitch=1){
    outline(spot,b.at[nodes-1]);
    s.play('slime',p.set(b.x,spot.y,-spot.d),loud,pitch*(.9+.2*random()));
  }
  function spill(from){
    let b=list.find(a=>!a.active);
    if(!b)b=list.reduce((a,c)=>c.serial<a.serial?c:a);
    const d=clamp(-from.hit.z,.02,far-.2), middle=clamp(along(d),.09,end-.25);
    Object.assign(b,{active:true,x:clamp(from.hit.x,L.min+.2,L.max-.2),color:from.color,serial:++serial,
      wobble:.5,rate:-3,fade:1,going:false,still:0,trail:0,moved:true,age:0});
    for(let j=0;j<nodes;j++){b.at[j]=middle+(j/(nodes-1)-.5)*.13;b.v[j]=.5;}
    b.below=Math.floor(b.at[nodes-1]/unit);
  }
  function flowDown(b,dt){
    const {at,v}=b, rest=.15/(nodes-1);
    let fastest=0;
    for(let j=0;j<nodes;j++){
      outline(spot,at[j]);
      const flat=at[j]>=flight;
      // Gravity down a riser, a slight lean on a tread, and the weight of what
      // is heaped up behind.
      let f=spot.fall?9.4:flat?0:2.2;
      const back=j?at[j]-at[j-1]:rest, ahead=j<nodes-1?at[j+1]-at[j]:rest*1.6;
      f+=.075*(1/Math.max(back,.004)-1/Math.max(ahead,.004))*(flat?.5:1);
      // It would rather stay in one piece.
      if(j)f-=95*Math.max(0,back-1.5*rest);
      if(j<nodes-1)f+=95*Math.max(0,ahead-1.5*rest);
      if(j)f+=16*(v[j-1]-v[j]);
      if(j<nodes-1)f+=16*(v[j+1]-v[j]);
      v[j]+=(f-(spot.fall?11:15)*v[j])*dt/(1+20*dt);
      // On the level it sticks and stays a lump.
      if(flat)v[j]-=Math.sign(v[j])*Math.min(Math.abs(v[j]),.35*dt);
      v[j]=clamp(v[j],-.2,1.1);
    }
    for(let j=0;j<nodes;j++){
      at[j]=Math.min(at[j]+v[j]*dt,end-.13);
      if(j)at[j]=Math.max(at[j],at[j-1]+.0015);
      fastest=Math.max(fastest,Math.abs(v[j]));
    }
    // A slap on every new step it reaches.
    const k=Math.floor(at[nodes-1]/unit), low=at[nodes-1]%unit;
    if(k>b.below&&(low>.02||at[nodes-1]>flight)){
      b.below=k;b.rate+=2.6;
      if(at[0]<flight)say(b,.3);
    }
    b.rate-=(420*b.wobble+5.5*b.rate)*dt;b.wobble+=b.rate*dt;
    b.moved=true;b.age+=dt;
    // Still once neither end has got anywhere for a while; the weights in
    // between never stop trembling against each other.
    if(Math.abs(at[0]-b.tail)+Math.abs(at[nodes-1]-b.head)>.002){b.tail=at[0];b.head=at[nodes-1];b.still=0;}
    else b.still=Math.abs(b.wobble)<.004&&Math.abs(b.rate)<.05?b.still+dt:0;
    // A thin wet trail of its own colour.
    if((b.trail-=dt)<0&&fastest>.03&&!b.going){
      b.trail=.09;outline(spot,at[0]);
      if(!spot.fall)film.pour(b.x,-spot.d,.5,b.color,.07);
    }
  }
  // Things that roll through it make it shake and lose some speed.
  function poke(b){
    for(const a of s.pool)if(a.live&&a.entered&&!a.piece&&!a.cracking&&Math.abs(a.p.x-b.x)<.11+a.m.r&&a.v.lengthSq()>.05){
      const g=along(clamp(-a.p.z,0,far-.01));
      if(g<b.at[0]-.05||g>b.at[nodes-1]+.05)continue;
      outline(spot,g);
      if(a.p.y-a.m.r>spot.y+.09||s.clock<(a.stuck??0))continue;
      a.stuck=s.clock+.35;
      a.v.multiplyScalar(.6);s.engine.velocity(a);
      b.rate+=2.2;b.still=0;say(b,.24,1.15);
    }
  }
  function update(dt){
    debt+=dt;
    while(debt+1e-10>=step){
      debt-=step;
      for(const b of list)if(b.active){
        poke(b);
        if(b.going){
          b.fade-=step/.7;b.moved=true;
          for(let j=0;j<nodes;j++)b.at[j]=Math.min(b.at[j]+.9*step,end-.13+.001*j);
          if(b.fade<=0){b.active=false;continue;}
        }else if(b.still<.4)flowDown(b,step);
      }
    }
  }
  // Water carries off whatever it has passed.
  function wash(d){for(const b of list)if(b.active&&!b.going&&along(Math.min(d,far-.01))>b.at[0]){b.going=true;b.fade=1;}}
  return {list,spill,update,wash,clear(){for(const b of list){b.active=false;b.moved=true;}},get count(){return list.filter(b=>b.active).length;}};
}

export function slimeView(court,s){
  const {slimes:{list},L}=s, rows=long, cols=round+1, each=rows*cols;
  const position=new Float32Array(3*each*most), normal=new Float32Array(3*each*most), color=new Float32Array(3*each*most), place=new Float32Array(3*each*most);
  const index=[];
  for(let n=0;n<most;n++)for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){
    const a=n*each+i*cols+j,b=a+cols;
    index.push(a,a+1,b,a+1,b+1,b);
  }
  const g=new T.BufferGeometry(), attr=(name,a)=>{const v=new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage);g.setAttribute(name,v);return v;};
  const live=[attr('position',position),attr('normal',normal),attr('color',color),attr('place',place)];
  g.setIndex(index);
  const mat=new T.ShaderMaterial({...pane,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 color,place;
      varying vec3 V,N,tint,at;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        V=-mv.xyz;N=normalMatrix*normal;tint=color;at=place;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 V,N,tint,at;
      float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
      void main(){
        vec3 eye=normalize(V),n=normalize(N);
        if(dot(n,eye)<0.)n=-n;
        vec3 sun=mat3(viewMatrix)*normalize(vec3(-.45,.85,.35)),up=mat3(viewMatrix)*vec3(0.,1.,0.);
        vec3 R=reflect(-eye,n);
        float facing=max(0.,dot(n,eye)),fres=.04+.96*pow(1.-facing,4.),thick=at.z;
        // Light goes in and comes out again where it is thin.
        vec3 deep=tint*tint*.55,pale=mix(tint,vec3(1.),.22);
        vec3 c=mix(pale,mix(tint,deep,.55),smoothstep(.0,.055,thick)*facing)*(.62+.42*max(0.,dot(n,sun))+.16*max(0.,dot(n,up)));
        c+=tint*.35*pow(1.-facing,2.)*max(0.,.4+.6*dot(-eye,sun));
        // Bubbles and glitter that travel with it.
        vec2 q=at.xy*vec2(60.,60.),k=floor(q);
        float pick=hash(k),r=.12+.26*hash(k+7.);
        vec2 o=fract(q)-.5+(vec2(hash(k+3.),hash(k+5.))-.5)*.4;
        float e=length(o)/r;
        if(pick>.72){c=mix(c,pale*1.12,.4*(1.-smoothstep(.8,1.,e)));c+=.5*(1.-smoothstep(.1,.3,length(o+vec2(.3,-.35)*r)/r));}
        vec2 f=at.xy*230.;vec2 w=floor(f);
        float spark=step(.93,hash(w))*(1.-smoothstep(.2,.5,length(fract(f)-.5)));
        c+=spark*(.12+1.1*pow(max(0.,sin(40.*hash(w+2.)+9.*R.x+7.*R.y)),12.));
        vec3 sky=mix(vec3(.2,.3,.2),vec3(.8,.93,1.1),smoothstep(-.05,.35,dot(R,up)));
        c=mix(c,sky,fres*.8);
        float hot=max(0.,dot(R,sun));
        c+=vec3(1.,.98,.92)*(1.6*pow(hot,160.)+.22*pow(hot,16.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(g,mat);
  mesh.name='Slime';mesh.frustumCulled=false;court.add(mesh);
  const spot={}, tint=new T.Color(), line=new Float32Array(rows*5);
  // The outline with its corners rounded off, as far as the slime is thick.
  function middle(at,reach,o,i){
    let d=0,y=0;
    for(let k=-3;k<=3;k++){outline(spot,clamp(at+k*reach/3,0,end-.01));d+=spot.d;y+=spot.y;}
    line[i*5+o]=d/7;line[i*5+o+1]=y/7;
  }
  function shape(b,n){
    const base=n*each, {at}=b, total=at[nodes-1]-at[0], cap=.052;
    tint.set(b.color);
    let j=0;
    for(let i=0;i<rows;i++){
      // Closer together at the ends, where it curves most.
      const t=i/(rows-1), u=t-.6*Math.sin(2*Math.PI*t)/(2*Math.PI), q=at[0]-cap+u*(total+2*cap);
      while(j<nodes-2&&at[j+1]<q)j++;
      // Metres of outline a share of the volume is spread over, smoothed.
      const lo=Math.max(0,j-1),hi=Math.min(nodes-1,j+2), spread=(at[hi]-at[lo]+.012)/(hi-lo);
      const full=clamp(area*.15/(nodes-1)/.0115*.9/spread,.12,1.6);
      const off=q<at[0]?(at[0]-q)/cap:q>at[nodes-1]?(q-at[nodes-1])/cap:0, tip=Math.sqrt(Math.max(0,1-off*off));
      const w=.15*full**.42*(.25+.75*tip)*(tip>0?1:0), h=(.088*full**.62*tip**.8*(1+b.wobble*(.55+.45*Math.cos(9*t+b.age*3)))+.002)*b.fade;
      middle(q,.5*h+.016,0,i);line[i*5+2]=w*b.fade;line[i*5+3]=h;line[i*5+4]=q;
    }
    for(let i=0;i<rows;i++){
      const a=5*Math.max(0,i-1),c=5*Math.min(rows-1,i+1);
      let td=line[c]-line[a],ty=line[c+1]-line[a+1];
      const m=Math.hypot(td,ty)||1;td/=m;ty/=m;
      const d=line[5*i],y=line[5*i+1],w=line[5*i+2],h=line[5*i+3];
      for(let k=0;k<cols;k++){
        const v=3*(base+i*cols+k), f=(k/round-.5)*Math.PI, x=Math.sin(f), up=Math.cos(f)**.75*h;
        // Outward from the outline: (ty, td) turned a quarter, towards the air.
        position[v]=clamp(b.x+x*w,L.min+.003,L.max-.003);
        position[v+1]=y+up*td+.002;position[v+2]=-(d-up*ty)-.0;
        place[v]=x*w;place[v+1]=line[5*i+4]-at[0]+n*.7;place[v+2]=up;
        color[v]=tint.r;color[v+1]=tint.g;color[v+2]=tint.b;
      }
    }
    for(let i=0;i<rows;i++)for(let k=0;k<cols;k++){
      const v=3*(base+i*cols+k), a=3*(base+Math.max(0,i-1)*cols+k),c=3*(base+Math.min(rows-1,i+1)*cols+k), l=3*(base+i*cols+Math.max(0,k-1)),r=3*(base+i*cols+Math.min(round,k+1));
      const ax=position[c]-position[a],ay=position[c+1]-position[a+1],az=position[c+2]-position[a+2];
      const bx=position[r]-position[l],by=position[r+1]-position[l+1],bz=position[r+2]-position[l+2];
      let nx=by*az-bz*ay,ny=bz*ax-bx*az,nz=bx*ay-by*ax;
      const m=Math.hypot(nx,ny,nz)||1;
      normal[v]=nx/m;normal[v+1]=ny/m;normal[v+2]=nz/m;
    }
  }
  return ()=>{
    let any=false,changed=false;
    for(let n=0;n<most;n++){
      const b=list[n];
      if(b.active)any=true;
      if(!b.moved)continue;
      b.moved=false;changed=true;
      if(b.active)shape(b,n);else position.fill(0,3*n*each,3*(n+1)*each);
    }
    if(changed)for(const a of live)a.needsUpdate=true;
    mesh.visible=any;
  };
}
