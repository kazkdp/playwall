import * as T from 'three';
import { sculpt, tint, tau } from './geometry.js';
import { masked } from './portals.js';

// Small reusable gardens. Local Y points up from a ledge, including
// below the floor. Bend weights belong only to the leaf tips.
function garden(type){
  const g=sculpt();
  function stem(x,y,z,dx,dy,dz,w,end,base,tip){
    const dir=new T.Vector3(dx,dy,dz).normalize();
    const a=new T.Vector3(0,0,1).cross(dir).normalize(),b=dir.clone().cross(a);
    g.patch(2,5,(u,v)=>{
      const r=w*(1-u)+u*end,c=r*Math.cos(tau*v),s=r*Math.sin(tau*v);
      return [x+dx*u+a.x*c+b.x*s,y+dy*u+a.y*c+b.y*s,z+dz*u+a.z*c+b.z*s,tint(base,tip,u)];
    },true);
  }
  const pink=type===1;
  if(type<=1){
    const base=pink?0xb62676:0xd53b24,tip=pink?0xff99b4:0xffb23d;
    for(let i=-2;i<=2;i++){
      const h=.72-.116*Math.abs(i),x=i*.225,z=pink?.04*Math.sin(i):.18*Math.cos(i*3);
      stem(0,0,0,x,h,z,.075,.023,base,tip);
      for(const side of [-1,1]){
        const dx=.116*side;
        stem(x*.56,h*.56,z*.56,dx,.117,.018,.044,.034,base,tip);
        stem(x*.56+dx,h*.56+.117,z*.56+.018,dx*.23,.138,0,.034,.009,tip,0xffd2a2);
      }
    }
  }else if(type===2){
    // Rolled, dark openings on a cluster of indigo vase sponges.
    for(let i=0;i<5;i++)g.patch(5,9,(u,v)=>{
      const a=tau*i/5,r=[.082,.12,.088,.105,.074,.048][Math.round(u*5)];
      const h=[0,.21,.35,.44,.435,.3][Math.round(u*5)]*(1+.21*Math.sin(7*i));
      return [(.12+.2*h)*Math.sin(a)+r*Math.cos(v*tau),h,(.12+.2*h)*Math.cos(a)+r*Math.sin(v*tau),
        [0x321359,0x6235ac,0xb362ed,0xf2abff,0x934be6,0x220d49][Math.round(u*5)]];
    },true);
  }else if(type===3){
    for(let i=0;i<4;i++)g.patch(3,14,(u,v)=>{
      const a=v*tau,r=(.34-i*.044)*(1+.08*Math.sin(5*a+i))*u;
      return [r*Math.cos(a)+.12*Math.sin(i*4),.083*i+.08*u*u+.027*u*Math.cos(a*4),r*Math.sin(a),
        tint(0xbb2d2a,0xffb26b,u**3)];
    },true);
  }else if(type===4){
    g.patch(10,20,(u,v)=>{
      const a=v*tau,b=u*1.92,d=.5+.5*Math.sin(a*9+3*Math.sin(b*5));
      const r=(.31+.037*d)*Math.sin(b);
      return [r*Math.cos(a),.093+.277*Math.cos(b),r*Math.sin(a),tint(0xba6728,0xffdf67,d)];
    },true);
  }else{
    const soft=type===6;
    for(let i=0;i<9;i++)g.patch(5,2,(u,v)=>{
      const a=i*2.4,h=(.68+.24*Math.cos(i*3))*(soft?.48:1);
      const r=.087+.2*u+.065*Math.sin(u*5+i), w=(v-.5)*.14*(1-u**4);
      return [r*Math.cos(a)-w*Math.sin(a),h*u,r*Math.sin(a)+w*Math.cos(a),
        tint(soft?0xb92477:0x00535d,soft?0xffafb5:0x9cfa80,u),u,v,1,u*u];
    });
  }
  return g.finish();
}

function stone(g,x,y,z,w,h,d,seed,base=0x10254c,top=0x318384){
  g.patch(6,10,(u,v)=>{
    const a=v*tau,b=(u-.5)*Math.PI;
    const r=Math.cos(b)**.66*(1+.135*Math.cos(a*3+seed)+.058*Math.sin(a*4+b*5));
    const height=Math.sin(b)*(.94+.069*r*Math.cos(seed+a*2));
    return [x+r*w*Math.sin(a),y+h*height,z+r*d*Math.cos(a),tint(base,top,u*u)];
  },true);
}

const vertexShader=`
  attribute vec2 joint;
  uniform float time;
  uniform mat4 stage;
  varying vec3 point,paint;
  void main(){
    vec3 p=position;
    #ifdef USE_INSTANCING
      p.x+=.077*joint.y*sin(time*1.72+instanceMatrix[3].x*12.+p.y*2.);
      p=(instanceMatrix*vec4(p,1.)).xyz;
    #endif
    vec4 world=modelMatrix*vec4(p,1.);
    point=(stage*world).xyz;
    float net=sin(point.x*14.+time+.9*sin(point.z*12.))+sin(17.*point.z+8.*point.y-time*.73);
    float sun=.13*pow(max(0.,1.-abs(net)),3.);
    paint=color*(.81+sun+.28*abs(dot(normal,vec3(-.3,.85,.38))));
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const fragmentShader=`
  uniform vec4 hole;
  uniform float basin,time;
  varying vec3 point,paint;
  void main(){
    float d=basin>.5?hole.y-point.y:-point.z;
    if(d<.025)discard;
    vec3 tint=mix(vec3(.006,.29,.52),vec3(.002,.027,.158),smoothstep(.4,4.8,d));
    float caustic=sin(15.*point.x+3.*sin(point.z*7.+time*.52))+sin(12.*point.z+5.*point.y-time*.62);
    float lace=1.-smoothstep(.02,.21,abs(caustic));
    float depth=basin>.5?3.9:6.9;
    vec3 col=mix(paint,tint,smoothstep(.08,depth,d)*.96);
    col+=vec3(.027,.13,.133)*lace*(1.-smoothstep(.3,depth,d));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;
const blue=`
  uniform float time,basin;
  varying vec3 point;
  void main(){
    vec3 ray=normalize(point);
    float x=ray.x-ray.y*.34;
    float bands=.5+.28*sin(x*19.+time*.28)+.16*sin(x*55.-time*.33)+.06*sin(x*106.);
    float light=basin>.5?.21+.14*ray.z:smoothstep(-.38,.45,ray.y);
    vec3 c=mix(vec3(.004,.043,.20),vec3(.012,.57,.73),light);
    c+=vec3(.19,.45,.38)*light*light*(bands+.11);
    c+=vec3(.13,.23,.27)*pow(bands,4.)*smoothstep(-.25,.28,ray.y);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

export function ocean(root,shared,s){
  const kits=Array.from({length:7},(_,i)=>garden(i));
  const bed=new T.Group();
  root.add(bed);
  for(const floor of [false,true]){
    const parent=floor?bed:root, order=floor?-77:-88;
    const uniforms={...shared,basin:{value:+floor}};
    const back=new T.Mesh(new T.BoxGeometry(34,34,34),new T.ShaderMaterial({
      ...masked,side:T.BackSide,depthWrite:false,uniforms,
      vertexShader:`varying vec3 point;
        void main(){
          point=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,fragmentShader:blue,
    }));
    back.renderOrder=order;parent.add(back);
    const mat=new T.ShaderMaterial({...masked,uniforms,vertexShader,fragmentShader,vertexColors:true,side:T.DoubleSide});
    const rock=sculpt(),plots=kits.map(()=>[]);
    function plant(type,x,y,z,scale,angle){
      const o=new T.Object3D();
      o.position.set(x,y,z);o.scale.setScalar(scale);o.rotation.y=angle;
      if(floor)o.rotation.x=.98;
      o.updateMatrix();plots[type].push(o.matrix);
    }
    const bottom=-s.height*.5;
    for(let i=0;i<(floor?21:23);i++){
      const lane=Math.floor(i/7),a=tau*i/7+lane*.78;
      let x,y,z,w;
      if(floor){
        const r=1.095+lane*.248+.06*Math.sin(i*5);
        x=r*Math.sin(a); z=r*Math.cos(a);y=-.46-lane*.79+.04*Math.cos(i*4);w=.317+.066*lane;
      }else{
        x=(i%7-3)*(.29+lane*.37)*Math.max(1,s.width/1.6);
        y=bottom-.18+.18*Math.sin(i*3.5)-lane*.12+.032*x*x;
        z=-.34-lane*1.35+.124*Math.cos(i);w=.29+lane*.37;
      }
      stone(rock,x,y-w*.69,z,w,w*.89,w*.93,i);
      stone(rock,x+.59*w,y-.2*w,z+.37*w,w*.5,w*.38,w*.47,i+2,0x112e58,0x4fa791);
      const edge=floor?.82:1, reach=floor?1.43:.96;
      plant((i+lane*2)%7,x*edge,y-.032*w,z*edge,w*reach*(.89+.21*Math.cos(i*4)),floor?.32*Math.cos(i):i*4.1);
      plant((i+3+lane)%7,(x+.51*w)*edge,y,(z+.35*w)*edge,w*(floor?.97:.76),i);
    }
    if(!floor){
      // A weathered swim-through arch and distant canyon walls.
      for(let i=0;i<11;i++){
        const a=i*Math.PI/10;
        stone(rock,-1.21+.77*Math.cos(a),bottom+.926*Math.sin(a)-.16,-2.46,.24,.27,.42,i);
      }
      for(let i=-6;i<=6;i++)stone(rock,i*1.47,-2.4,-6.1+.71*Math.sin(i),1.4,2.07+.79*Math.cos(i*4.1),1.17,i);
    }else{
      for(let i=0;i<12;i++)stone(rock,1.72*Math.cos(i*tau/12),-3.39,1.72*Math.sin(i*tau/12),.73,1.55,.77,i);
    }
    rock.patch(18,28,(u,v)=>{
      const x=16*v-8,z=floor?12*u-6:-.044-u*10;
      const ripple=.022*Math.cos(24*z+2*Math.sin(x*4));
      return [x,(floor?-4.24:bottom-.39)+ripple+.08*Math.sin(x*4+z),z,tint(0x689d93,0xffdf9e,.47+ripple*16)];
    });
    const terrain=new T.Mesh(rock.finish(),mat);
    terrain.renderOrder=order+1;parent.add(terrain);
    for(let i=0;i<kits.length;i++){
      const mesh=new T.InstancedMesh(kits[i],mat,plots[i].length);
      plots[i].forEach((m,j)=>mesh.setMatrixAt(j,m));
      mesh.renderOrder=order+1;parent.add(mesh);
    }
  }
  return (hole,cycle)=>{
    // Lean the canyon along the initial sightline so the bottom is visible
    // at an oblique viewing angle. Never track subsequent head motion.
    const k=hole.r,turn=(cycle-1)*.37;
    bed.matrixAutoUpdate=false;
    bed.matrix.set(k, -hole.sx,0,hole.x, 0,1,0,hole.y, 0,-hole.sz,k,hole.z, 0,0,0,1);
    bed.matrixWorldNeedsUpdate=true;
    terrainTurn(bed,turn);
  };
}
function terrainTurn(bed,angle){
  for(const child of bed.children)if(child.material.vertexColors)child.rotation.y=angle;
}
