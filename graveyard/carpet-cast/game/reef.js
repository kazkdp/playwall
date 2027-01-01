import * as T from 'three';
import { sculpt, tint, tau } from './geometry.js';
import { masked } from './portals.js';
import { colonies } from './coral.js';
import { horizon, rockVertex, rockFragment } from './water.js';

// Layered limestone, warm tops grading into deep, nearly black undercuts.
function ledge(g,x,y,z,w,h,d,seed){
  const tilt=.13*Math.cos(seed*14);
  g.patch(6,12,(u,v)=>{
    const i=Math.round(6*u),a=tau*v;
    const folds=.13*Math.sin(a*3+seed)+.067*Math.cos(5*a-seed)+.05*Math.cos(6*a+u*7);
    const r=[0,.69,.97,.84,1,.74,0][i]*(1+folds);
    const t=[-1,-.81,-.35,-.07,.25,.75,.93][i]+r*(tilt*Math.cos(a)+.062*Math.cos(a*4+seed));
    const shade=[0x05112c,0x101836,0x172750,0x071933,0x124468,0x26756f,0x529985][i];
    return [x+w*(r*Math.cos(a)+tilt*t),y+h*t,z+d*r*Math.sin(a),shade,u,v];
  },true);
}

// A continuous opening through the rock with shelves on both shoulders.
function arch(g,base,scale){
  g.patch(30,10,(u,v)=>{
    const a=Math.PI*(u*1.06-.03),b=tau*v;
    const wear=.15*Math.sin(a*13+2*b)+.078*Math.cos(a*23+b);
    const r=(.17+.285*Math.abs(Math.cos(a))**5)*(1+wear);
    const c=tint(0x041533,0x306972,.46+.43*Math.cos(b));
    return [(-1.38+(.78+r*Math.cos(b))*Math.cos(a)+.17*Math.sin(a))*scale,
      base+(.99+r*Math.cos(b)+.041*Math.sin(a*7))*Math.sin(a)*scale,
      -2.48+r*1.81*Math.sin(b)+.11*Math.cos(a*4),c,.58+.37*Math.cos(b),v];
  },true);
}

function sand(g,s,shadows){
  const size=Math.max(4,s.width*1.8);
  g.patch(24,52,(u,v)=>{
    const x=size*(v*2-1),z=-.04-u*6;
    const hill=Math.sin(x*3+z*1.4)*.057+.042*Math.cos(5*z+x);
    const y=-s.height*.5-.15+z*.12+hill;
    let light=1;
    for(const [cx,cz,r] of shadows){
      const d=((x-cx)**2+(z-cz)**2)/(r*r);
      light=Math.min(light,.16+.84*Math.min(1,d*.78));
    }
    return [x,y,z,tint(0x265e76,0xffdf9b,light),u,v,1,0];
  });
}

// Three overlapping contour lines. Thinner spurs and a few branching
// silhouettes at the crests keep the distant reef from reading as mountains.
function headlands(g){
  for(let layer=0;layer<3;layer++){
    const depth=3.65+1.87*layer;
    function crest(x){
      const d=Math.abs(x-.47*Math.cos(layer+1));
      const shelf=(.5+.5*Math.sin(x*2.17-layer*2.6))**.46;
      return -1.49+.35*layer+Math.min(1.38,d*.34)*shelf
        +.14*Math.sin(x*6.1+layer)+.087*Math.cos(x*13.4);
    }
    g.patch(3,112,(u,v)=>{
      const x=(v-.5)*17;
      const z=-depth+.29*Math.sin(x*2.3+layer)+.14*Math.cos(x*4.1+u*8);
      return [x,crest(x)-(1-u)**2*3.4,z,tint(0x030c32,0x0a4562,u),u,v];
    });
    for(let i=0;i<22;i++){
      const x=5*Math.sin(i*3.84+layer),y=crest(x)-.14;
      const z=-depth+.29*Math.sin(x*2.3+layer)+.14*Math.cos(x*4.1+8);
      const h=.21+.23*Math.sin(i*13)**2;
      for(let j=-1;j<=1;j++)g.patch(3,1,(u,v)=>{
        const tip=(v-.5)*.12*(1-.91*u);
        return [x+tip+j*.19*u+.055*Math.sin(u*4),y+h*u*(1-.29*Math.abs(j)),z,0x0b344b,u,v];
      });
    }
  }
}

function valley(g,plant,s){
  const b=-s.height*.5,k=Math.max(.78,s.width/1.94),v=Math.max(.71,Math.min(s.height,1.42));
  const shadows=[];
  // The bright sand channel meanders out of view. Keep the middle free
  // down to the sand so there is space for a full procession.
  function outcrop(x,y,z,w,h,type,turn,scale){
    x*=k; y=b+y*v;
    ledge(g,x,y-h*.78,z,w*k,h,w*.83,x*8);
    ledge(g,x+w*.48,y-h*.53,z+w*.35,w*.5,h*.48,w*.44,z*7);
    shadows.push([x,z,w*1.54]);
    plant(type,x,y-.024,z,w*scale,turn);
  }
  outcrop(-.91,.09,-.38,.42,.34,0,.52,1.12);
  outcrop(-.67,-.064,-.28,.29,.25,2,-.7,.89);
  outcrop(.85,.075,-.43,.46,.33,1,-.38,1.31);
  outcrop(.58,-.095,-.28,.23,.22,3,.6,.98);
  outcrop(-1.42,.21,-1.12,.58,.7,5,.8,.91);
  outcrop(1.39,.19,-1.11,.64,.6,2,1.66,1.15);
  outcrop(1.12,-.132,-1.69,.56,.48,0,.05,.85);
  outcrop(-.43,-.221,-1.63,.38,.37,5,.22,.73);
  outcrop(.22,-.35,-2.72,.43,.42,3,.41,1.14);
  plant(5,-.87*k,b+.034,-.21,.43,.71);
  plant(4,-.75*k,b+.045,-.41,.39,2);
  plant(6,.84*k,b+.026,-.22,.46,.4);
  plant(5,.76*k,b+.021,-.39,.42,1.43);
  plant(3,1.26*k,b+.145,-.89,.57,.31);
  arch(g,b-.29,k);
  plant(3,-1.51*k,b-.29+k*.934,-2.43,.57,.7);
  ledge(g,-1.46*k,b-.29+.923*k,-2.46,.37*k,.194*k,.31,9);
  plant(5,-1.19*k,b-.29+k*1.064,-2.47,.37,.3);
  // The arch's feet and both foreground shoulders darken the sand.
  shadows.push([-2.1*k,-2.45,.98],[-.59*k,-2.42,.77]);
  headlands(g);
  sand(g,s,shadows);
}

function canyon(g,plant){
  // Coordinates are aperture radii across and metres down. Spiral the
  // overhangs as the canyon recedes, with unequal gaps between outcrops.
  for(let i=0;i<19;i++){
    const a=i*2.4+.48;
    const y=-.47-i*.164,r=1.41-i*.006+.12*Math.cos(i*4.75);
    const w=.39+.077*Math.sin(i*17);
    ledge(g,r*Math.cos(a),y,r*Math.sin(a),w,.32+.027*i,w*.91,i*3);
    ledge(g,1.33*r*Math.cos(a+.15),y-.32,1.31*r*Math.sin(a+.15),w*1.36,.66,w*1.24,i*7);
  }
  function shelf(angle,d,r,w,kind,accent){
    const a=angle*tau,c=Math.cos(a),z=Math.sin(a);
    const x=r*c,y=-d;
    ledge(g,x,y-.153,r*z,w*.93,.181,w*.83,d*73);
    // Grow into the open water. In the player's overhead view, branching
    // fans open across the shelf, not edge-on as in a side-on aquarium.
    const crown=r-.19*w;
    plant(kind,crown*c,y,crown*z,w*1.29,-a-Math.PI/2,.87);
    plant(accent,x-.52*w*z,y-.027,r*z+.52*w*c,w*1.07,-a-Math.PI/2,.64);
  }
  shelf(.58,.41,1.07,.47,0,5);
  shelf(.22,.56,1.08,.53,1,3);
  shelf(.955,.66,1.07,.48,2,6);
  shelf(.77,.68,1.03,.51,3,4);
  shelf(.406,.94,1.11,.56,6,2);
  shelf(.09,1.32,1.19,.61,0,5);
  shelf(.671,1.58,1.23,.56,5,1);
  shelf(.315,1.96,1.19,.6,4,2);
  shelf(.846,2.29,1.17,.52,3,5);
  // Leave the bottom open to the abyss instead of a flat floor.
}

export function ocean(root,shared,s){
  const kits=colonies(),bed=new T.Group();
  // Only the aperture can expose a masked mesh. A huge sky box or cliff
  // should not keep submitting work once the viewer turns away.
  const diskBounds=new T.Sphere(new T.Vector3(),1);
  const paneBounds=new T.Sphere(new T.Vector3(0,0,s.glass),.5*Math.hypot(s.width,s.height));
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
        }`,fragmentShader:horizon,
    }));
    // Draw the background last so opaque foreground rejects sky fragments.
    back.renderOrder=order+1;parent.add(back);
    const mat=new T.ShaderMaterial({...masked,uniforms,vertexShader:rockVertex,
      fragmentShader:rockFragment,vertexColors:true,side:T.DoubleSide});
    const rock=sculpt(),plots=kits.map(()=>[]);
    function plant(type,x,y,z,size,yaw,pitch=0){
      const o=new T.Object3D();
      o.position.set(x,y,z);o.scale.set(size,floor?.64*size:size,size);
      o.rotation.set(pitch,yaw,0,'YXZ');o.updateMatrix();plots[type].push(o.matrix);
    }
    if(floor)canyon(rock,plant);
    else valley(rock,plant,s);
    const terrain=new T.Mesh(rock.finish(),mat);
    terrain.renderOrder=order;parent.add(terrain);
    back.boundingSphere=terrain.boundingSphere=floor?diskBounds:paneBounds;
    for(let i=0;i<kits.length;i++){
      const mesh=new T.InstancedMesh(kits[i],mat,plots[i].length);
      plots[i].forEach((m,j)=>mesh.setMatrixAt(j,m));
      if(floor)mesh.boundingSphere=diskBounds;
      mesh.renderOrder=order;parent.add(mesh);
    }
  }
  return (hole,cycle)=>{
    const k=hole.r;
    diskBounds.radius=k;
    bed.matrixAutoUpdate=false;
    bed.matrix.set(k,-hole.sx,0,hole.x, 0,1,0,hole.y, 0,-hole.sz,k,hole.z, 0,0,0,1);
    bed.matrixWorldNeedsUpdate=true;
    for(const child of bed.children)if(child.material.vertexColors)child.rotation.y=(cycle-1)*.37;
  };
}
