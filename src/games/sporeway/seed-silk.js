import { BufferGeometry,Mesh,DoubleSide,Matrix4,Object3D,Quaternion,ShaderMaterial } from 'three';
import { Clay,TAU } from './craft.js';
import { V,clamp,ease } from './layout.js';

// The distant blades lead the big flowers, then the wind reaches the lip.
// Use the same deformation on the stem, receptacle and resting parachutes.
export const sway=`
  uniform vec3 breeze;
  uniform float alarm;
  vec3 bend(vec3 p){
    float wind=mix(breeze.x,breeze.y,smoothstep(.1,1.4,-p.z));
    wind=mix(wind,breeze.z,smoothstep(1.4,4.9,-p.z));
    float h=smoothstep(-.19,1.49,p.y);
    float wave=sin(clock*1.31+p.z*1.72+p.x*.89-.69*p.y);
    float rustle=alarm*sin(clock*12.+p.z*4.+p.x*7.);
    return h*vec3(.128*wind+(.017+.026*wind)*wave+.021*rustle,
      -.041*wind-.012*rustle,.022*wave+.054*wind);
  }
`;

// Disc coordinates give a shallow cup hundreds of fine barbs without
// cutout textures. Merge the two ends of each fork back into a filtered
// streak as their screen separation falls below a pixel.
const fibres=room=>`
  varying vec3 disc;
  varying float visibility,depth;
  uniform float veil;
  uniform vec4 sunPath;
  varying float lightThrough;
  void main(){
    if(depth${room?'<0.':'>=0.'})discard;
    float k=abs(disc.z);
    float alpha;
    vec3 col=mix(vec3(.54,.731,.72),vec3(1.27,1.19,.984),k);
    if(disc.z<0.){
      float nut=1.-smoothstep(.015,.17,disc.y);
      col=mix(col,vec3(.49,.21,.039),nut);
      alpha=(.32+.47*nut+.15*disc.y)*(1.-smoothstep(.08,1.,abs(disc.x)));
    }else{
      float r=length(disc.xy);
      vec2 q=disc.xy+vec2(.00001);
      float angle=atan(q.y,q.x);
      float a=angle*19.+1.36*sin(angle*5.+k*13.)+r*(2.3+1.7*k);
      float split=smoothstep(.29,.91,r)*2.06;
      float blur=smoothstep(.36,2.43,fwidth(a));
      vec2 strands=.5+.5*cos(vec2(a+split,a-split*.74));
      strands*=strands;strands*=strands;strands*=strands;
      float hair=mix(max(strands.x,strands.y),.196+.128*split*.5,blur);
      float tip=1.-smoothstep(.61+.092*cos(3.*angle+18.*k),1.,r);
      float heart=1.-smoothstep(.01,.27,r);
      alpha=tip*(.157+.74*hair+.36*heart)*(.72+.4*k);
      col+=vec3(.41,.23,.065)*r*r*k;
    }
    col=mix(col,col*vec3(1.22,.86,.54)+vec3(.62,.27,.071)*lightThrough,sunPath.z);
    gl_FragColor=vec4(col,clamp(alpha,0.,1.)*visibility*(1.-veil));
    #include <colorspace_fragment>
  }
`;

// Twelve real seats on each head. Six respond to the weather, two to a
// fall and four to the final delivery. The first three on departure
// share their transform across the stencil boundary and the open room.
export function silk(){
  const g=new Clay(),seats=[],poses=[];
  const up=V(0,1,0),axis=V(),pose=new Object3D(),turn=new Quaternion(),target=V(),world=V();
  let roomEnd=0;
  function vertex(p,u,v,k){
    g.pos.push(p.x,p.y,p.z);g.colors.push(u,v,k);g.parts.push(g.tag);
  }
  function parachute(base,dir,length,radius,n,tint,mobile=false){
    if(mobile){
      seats.push({base,rotation:new Quaternion().setFromUnitVectors(up,dir)});
      poses.push(new Matrix4());
      base=V();dir=up;
    }
    g.tag=mobile?seats.length:0;
    const a=V(0,0,1);
    if(Math.abs(dir.z)>.92)a.set(1,0,0);
    const b=V().crossVectors(dir,a).normalize();a.crossVectors(b,dir);
    const hub=base.clone().addScaledVector(dir,length),p=V();
    // Crossed ribbons for the beak. Far heads only need one.
    const width=Math.min(.0045,radius*.062);
    for(const side of n<7?[a]:[a,b]){
      g.grid(1,1,(u,v)=>{
        p.copy(v?hub:base).addScaledVector(side,(2*u-1)*width);
        vertex(p,2*u-1,v,-tint);
      },false);
    }
    if(mobile){
      g.grid(5,3,(u,v,i,j)=>{
        const w=radius*[.027,.091,.079,.014][j];
        vertex(V(w*Math.cos(u*TAU),radius*(v-.4)*.58,w*Math.sin(u*TAU)),0,0,-1);
      });
    }
    const start=g.parts.length;
    vertex(hub,0,0,tint);
    for(let i=0;i<n;i++){
      const t=TAU*i/n,x=Math.cos(t),y=Math.sin(t);
      p.copy(hub).addScaledVector(a,x*radius).addScaledVector(b,y*radius)
        .addScaledVector(dir,radius*(.42+.12*Math.sin(3*t+hub.x*15)));
      vertex(p,x,y,tint);
      g.index.push(start,start+1+i,start+1+(i+1)%n);
    }
    if(mobile&&seats.length===3)roomEnd=g.index.length;
  }
  function mesh(bank,front,l,home,uniforms,test){
    uniforms.poses={value:poses};
    const geometry=g.geometry();
    function layer(parent,room,geo){
      const mat=new ShaderMaterial({
        uniforms,...(room?{}:test),side:DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,vertexColors:true,
        vertexShader:`
          uniform float clock;
          uniform vec4 sunPath;
          varying float lightThrough;
          ${sway}
          uniform mat4 poses[12];
          attribute float part;
          varying vec3 disc;
          varying float visibility,depth;
          void main(){
            vec3 p=position;
            disc=color;
            if(part>0.){
              mat4 m=poses[int(part)-1];
              p=(m*vec4(p,1.)).xyz;
              p+=bend(p)*m[3].w;
            }else p+=bend(p);
            visibility=1.-.7*smoothstep(1.65,5.8,-p.z);
            depth=p.z;
            vec3 dir=normalize(p-vec3(0.,.41,.8));
            lightThrough=smoothstep(.62,.985,dot(dir,normalize(vec3(sunPath.xy,-1.))));
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
        fragmentShader:fibres(room)
      });
      const mesh=new Mesh(geo,mat);parent.add(mesh);
      mesh.frustumCulled=false;
      mesh.name=room?'Room seeds':'Parachute seeds';
      return mesh;
    }
    layer(bank,false,geometry);
    let crossing;
    if(!home){
      // The first three seats are authored first. Share their vertex
      // buffers too, with a short independent draw range on the room side.
      const geo=new BufferGeometry();
      geo.setIndex(geometry.index);
      for(const name in geometry.attributes)geo.setAttribute(name,geometry.attributes[name]);
      geo.setDrawRange(0,roomEnd);
      crossing=layer(front,true,geo);
    }
    const count=seats.length;
    return (s,season,rescue,finish)=>{
      let outside=false;
      for(let i=0;i<count;i++){
        const seat=seats[i],room=!home&&i<3;
        const age=i<6?season-8.24-i*.272:i<8?rescue-(i-6)*.28:finish-(i-8)*.13;
        const t=clamp(age/(i<6?6.96:i<8?3.68:2.56),0,1);
        const release=ease(t*7),phase=t*11.5+i*2.39;
        const p=pose.position.copy(seat.base);
        let size=1;
        pose.quaternion.copy(seat.rotation);
        if(t>0 && t<1){
          const drift=(home?1:-1)*(.42+.075*i);
          target.set(p.x+drift*t+.103*Math.sin(phase),
            p.y+.21*Math.sin(4.9*t)-.34*t+.051*Math.cos(phase),
            p.z+.24*t+.123*Math.sin(phase*.65));
          if(room){
            target.x=.31-.165*i-.52*t+.15*Math.sin(phase);
            target.y=.835+.106*Math.sin(phase*.55)+i*.031;
            target.z=p.z+(l.depth-.12-p.z)*t;
          }
          p.lerp(target,release);
          axis.set(.48*Math.sin(phase),1,.35*Math.cos(phase*.62)).normalize();
          turn.setFromUnitVectors(up,axis);
          pose.quaternion.slerp(turn,ease(t*4.3));
          size=(1.-.36*release)*(1.-ease((t-.81)/.19));
          if(room){
            world.set(l.sign*p.x,l.y+p.y,p.z);
            let distance=world.distanceTo(s.eye);
            for(const h of s.palms)if(h.seen)distance=Math.min(distance,h.p.distanceTo(world)+.22);
            size*=ease((distance-.51)/.28);
            outside ||= p.z>-.27 && size>.001;
          }
        }else if(t===1){
          // Refill empty seats quietly in the lull, never snap back in flight.
          size=i<6?ease((season-16.61)/1.32):i<8?ease((age-3.72)/1.31):ease((age-2.58)/.69);
        }
        // The beak folds slightly as the free seed turns upright.
        pose.scale.set(size,t===1?size:size*(1-.31*release),size);
        pose.updateMatrix();
        poses[i].copy(pose.matrix);
        // The shader only uses xyz for the transform. Store how much
        // of the stem bend to inherit in the unused bottom-right entry.
        poses[i].elements[15]=t===1?1:1-release;
      }
      if(crossing)crossing.visible=outside;
    };
  }
  return {parachute,mesh};
}
