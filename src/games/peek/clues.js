import * as T from 'three';
import { windowed } from './fracture.js';
import { ease } from './hunt.js';

// Paw pads are drawn on the ground in the same coordinate system as the
// hiding places. A raised edge and a shaded hollow read from both eyes.
const inks=[0xb55e2b,0xffdf57,0x655a99,0x347b42,0xb659a5,
  0x5386bb,0x175236,0x9a3931,0x086197,0x255b60];
const rims=[0xffedb1,0xffffd5,0xf2deff,0xffdf59,0xfff8ed,
  0xffffff,0xb6f566,0xffce6a,0x8cfff9,0xffcd65];

export function tracks(parent){
  const count=13, pos=new T.BufferAttribute(new Float32Array(count*12),3);
  const g=new T.BufferGeometry(),uv=[],indices=[];
  for(let i=0;i<count;i++){
    uv.push(-1,-1,1,-1,1,1,-1,1);
    const j=i*4;
    indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  const ink={value:new T.Color()},rim={value:new T.Color()};
  const m=windowed(new T.ShaderMaterial({
    uniforms:{ink,rim},side:T.DoubleSide,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform vec3 ink,rim;
      float paw(vec2 q){
        q.x=abs(q.x);
        float pad=length((q-vec2(0.,-.21))*vec2(.92,1.15))-.44;
        float toe=length((q-vec2(.47,.29))*vec2(1.,.8))-.18;
        float middle=length((q-vec2(0.,.50))*vec2(1.,.88))-.195;
        return min(pad,min(toe,middle));
      }
      void main(){
        float d=paw(p);
        if(d>.092)discard;
        float lip=smoothstep(-.045,.082,d);
        float light=smoothstep(-.16,.04,paw(p+vec2(.035,-.075)));
        gl_FragColor=vec4(mix(ink*(.74+.43*light),rim,lip),1.);
        #include <colorspace_fragment>
      }`
  }));
  const mesh=new T.Mesh(g,m);
  mesh.name='Peek paw trail';mesh.visible=false;mesh.frustumCulled=false;
  parent.add(mesh);
  function print(i,x,z,angle,size){
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let j=0;j<4;j++){
      const a=size*uv[8*i+2*j],b=size*uv[8*i+2*j+1];
      pos.setXYZ(4*i+j,x+a*c+b*s,-.338,z+a*s-b*c);
    }
  }
  function update(theme,inside,side,age,run){
    mesh.visible=true;
    windowed(m,inside);
    ink.value.setHex(inks[theme]);rim.value.setHex(rims[theme]);
    for(let i=0;i<7;i++){
      const u=i/6,step=i%2?1:-1;
      const x=side*(-.154+.382*Math.sin(u*1.74))+.022*step;
      print(i,x,-.035-.332*u*u+.013*step,side*(1.29-1.48*u),
        .037*ease((age-i*.076)/.125));
    }
    // The second set only appears as Peek actually runs to the other cover.
    for(let j=0;j<6;j++){
      const u=j/5;
      print(7+j,-side*(.045+.307*u),-.115-.25*u*u+.021*(j%2?1:-1),
        -side*(1.42-u),.033*ease((run-u*.81)/.19));
    }
    pos.needsUpdate=true;
    g.setDrawRange(0,run>0?count*6:42);
  }
  return {mesh,update};
}

// A single batch of world-space flecks for the entire room. Each burst
// originates on its own seam and travels toward the room, with gravity
// for sand and snow and buoyancy for fireflies, bubbles and petals.
export function drifts(parent,gates){
  const max=10*9;
  const geo=new T.BufferGeometry(),uv=[],index=[];
  const positions=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  const data=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<max;i++){
    const j=i*4;
    uv.push(-1,-1,1,-1,1,1,-1,1);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  geo.setAttribute('position',positions);
  geo.setAttribute('motion',data);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 motion;
      varying vec2 p;
      varying float id;
      void main(){
        p=uv;id=motion.z;
        float c=cos(motion.y),s=sin(motion.y);
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.xy+=mat2(c,s,-s,c)*uv*motion.x;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float id;
      void main(){
        float r=length(p);
        float alpha=1.-smoothstep(.58,.88,r);
        vec3 col=vec3(1.,.65,.21);
        if(id==5.){
          float a=atan(p.y,p.x);
          float arms=abs(sin(3.*a))*r;
          alpha=(1.-smoothstep(.067,.15,arms))*(1.-smoothstep(.74,.98,r));
          col=vec3(.75,.94,1.);
        }else if(id==8.){
          col=vec3(.33,.91,1.);
          alpha=.18*alpha+.77*(1.-smoothstep(.045,.13,abs(r-.71)));
          if(length(p-vec2(-.3,.34))<.145){col=vec3(1.);alpha=1.;}
        }else if(id==1. || id==6.){
          col=mix(vec3(1.,1.,.73),vec3(.52,1.,.035),smoothstep(.1,.41,r));
          alpha=1.-smoothstep(.09,.31,r)+.35*(1.-smoothstep(.18,1.,r));
        }else if(id==3. || id==4.){
          col=id==3.?vec3(1.,.65,.06):vec3(1.,.48,.75);
          alpha=1.-smoothstep(.65,.83,length(p*vec2(1.85,1.)));
        }else if(id==2. || id==9.){
          col=id==2.?vec3(.72,.79,1.):vec3(1.,.7,.22);
          alpha=1.-smoothstep(.68,.93,r+5.*abs(p.x*p.y));
        }
        gl_FragColor=vec4(col,clamp(alpha,0.,1.));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;parent.add(mesh);
  return function update(t,search,eye,active){
    if(!search){mesh.visible=false;return;}
    let n=0;
    for(let i=0;i<gates.length;i++){
      const gate=gates[i],id=search.themes[i];
      if(gate.sealed || i===active || eye.distanceTo(gate)<.63 || t<.6+i*.049)continue;
      const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
      const falls=id===0 || id===5 || id===7;
      for(let j=0;j<9;j++){
        const u=((t+i*1.71-j*.078+4.8)%4.8)/1.85;
        if(u>=1)continue;
        const seed=i*53+j*7.7;
        const dx=u*(.152*Math.sin(seed)+.08*Math.cos(6*u+seed));
        const z=.018+u*(.21+.08*Math.sin(seed));
        const y=gate.y+.25*Math.sin(seed*1.7)+(falls ? .12-.47*u*u:.25*u-.1)+.025*Math.sin(8*u+seed);
        const radius=(id===0||id===7 ? .006:.015)*Math.sin(Math.PI*u)**.65;
        for(let v=0;v<4;v++){
          positions.setXYZ(n*4+v,gate.x+c*dx+s*z,y,gate.z-s*dx+c*z);
          data.setXYZ(n*4+v,radius,seed+u*3,id);
        }
        n++;
      }
    }
    mesh.visible=n>0;
    if(n){
      geo.setDrawRange(0,n*6);
      positions.needsUpdate=data.needsUpdate=true;
    }
  };
}
