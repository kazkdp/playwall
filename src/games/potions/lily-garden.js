// One instanced draw for the six pads, their articulated petals and pollen.
// The GLB supplies two prototypes. A late swap preserves all growth clocks.
import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  InstancedBufferAttribute, InstancedMesh, Matrix4, ShaderMaterial, Vector4,
} from '@iwsdk/core';
import { sculpt } from './harvest-art.js';
import { springMemory } from './spring-memory.js';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';

const {sin,cos,PI}=Math;

function originals() {
  const pad=sculpt(),petal=sculpt();
  pad.surface(20,3,(u,v,add)=>{
    const a=.15+(2*PI-.30)*u, r=.05*v*(.99+.033*sin(5*a));
    add(r*sin(a),.002*v*v+.0013*v*sin(3*a),r*cos(a),
      0x427245,u,v,.72+.34*v+.18*cos(20*PI*u));
  });
  petal.surface(4,5,(u,v,add)=>{
    const f=2*u-1, s=sin(v*PI)**.71;
    add(f*.009*s,.005*v*v+.004*f*f*s,.034*v,0xfff7df,u,v,.59+.55*v);
  });
  return [pad.geometry(),petal.geometry()];
}

function template(pad,petal) {
  const xyz=[],uv=[],colour=[],hinge=[],faces=[];
  // Per vertex, cache the sine and cosine of the azimuth and the petal tier.
  function append(g,a,tier) {
    const start=xyz.length/3;
    const {position:p,uv:st,color:c}=g.attributes;
    for(let j=0;j<p.count;j++) {
      xyz.push(p.getX(j),p.getY(j),p.getZ(j));
      uv.push(st.getX(j),st.getY(j));
      if(c) colour.push(c.getX(j),c.getY(j),c.getZ(j));
      else colour.push(1,1,1);
      hinge.push(sin(a),cos(a),tier);
    }
    for(const i of g.index.array) faces.push(start+i);
  }
  append(pad,0,-1);
  for(let j=0;j<7;j++)append(petal,2*PI*j/7,0);
  for(let j=0;j<5;j++)append(petal,2*PI*(j+.42)/5,1);
  const heart=sculpt();
  heart.oval(0,.009,0,.0085,.0065,.0085,0xffc14c,0,7);
  const pollen=heart.geometry();
  append(pollen,0,2);
  pollen.dispose();
  const g=new BufferGeometry();
  for(const [key,data,k] of [['position',xyz,3],['uv',uv,2],['ink',colour,3],['hinge',hinge,3]])
    g.setAttribute(key,new Float32BufferAttribute(data,k));
  g.setIndex(faces);
  return g;
}

export function lilyGarden(plan,uniforms) {
  const memory=springMemory();
  const count=memory.buds.length;
  const opened=new InstancedBufferAttribute(new Float32Array(count),1).setUsage(DynamicDrawUsage);
  const centres=plan.pads.map(({centre,radius})=>new Vector4(centre[0],centre[2],radius,0));
  uniforms.lilyPads={value:centres};
  uniforms.springLight={value:0};
  const material=new ShaderMaterial({
    uniforms:{...uniforms,lilyAtlas:{value:null}},
    side:DoubleSide,
    vertexShader:`
      ${HOME_VERTEX}
      attribute vec3 ink,hinge;
      attribute float opened;
      uniform float time;
      varying vec3 shade,world,eye;
      varying vec2 st;
      varying float tier;
      void main(){
        vec3 p=position;
        st=uv;
        tier=hinge.z;
        shade=ink;
        if(tier>=0. && tier<1.5) {
          float open=smoothstep(.16*tier,1.-.14*(1.-tier),opened);
          float angle=mix(1.69-.13*tier,.20+.47*tier+.061*hinge.y,open);
          float sn=sin(angle),cs=cos(angle);
          p*=mix(.75,1.,open)*(1.-.22*tier);
          p.yz=vec2(.005+p.y*cs+p.z*sn,.006+p.z*cs-p.y*sn);
          p.xz=vec2(hinge.y*p.x+hinge.x*p.z,-hinge.x*p.x+hinge.y*p.z);
          float glow=smoothstep(.0,.032,position.z);
          vec3 dye=mix(instanceColor,vec3(1.,.96,.86),.09+.32*glow);
          shade*=mix(vec3(.086,.19,.049),dye,smoothstep(0.,.53,opened))*(.58+.62*glow+.09*hinge.y);
        } else if(tier>1.5) {
          p*=.27+.73*opened;
        }
        world=(instanceMatrix*vec4(p,1.)).xyz;
        world.y+=.0023+.001*sin(35.*world.z+1.12*time);
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        gl_Position=gardenProjection(modelViewMatrix*vec4(world,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform vec2 wallSize;
      uniform sampler2D lilyAtlas;
      varying vec3 shade,world,eye;
      varying vec2 st;
      varying float tier;
      void main(){
        vec2 hit=mix(eye.xy,world.xy,eye.z/max(.001,eye.z-world.z));
        if(eye.z<=0. || any(greaterThan(abs(hit),wallSize*.5)) || inHomeView()) discard;
        vec3 tint=shade;
        #ifdef BAKED
          if(tier<1.5) tint*=texture2D(lilyAtlas,st).rgb;
        #endif
        gl_FragColor=vec4(mix(tint,vec3(.47,.64,.68),.085*smoothstep(.5,2.4,-world.z)),1.);
        #include <colorspace_fragment>
      }`,
  });
  const source=originals(), g=template(...source);
  for(const part of source) part.dispose();
  g.setAttribute('opened',opened);
  const mesh=new InstancedMesh(g,material,count);
  mesh.name='Spring lilies';
  mesh.frustumCulled=false;
  const pose=new Matrix4();
  plan.pads.forEach(({centre,radius},i)=>{
    pose.makeRotationY(2.4*i);
    pose.scale({x:radius/.05,y:radius/.05,z:radius/.05});
    pose.setPosition(...centre);
    mesh.setMatrixAt(i,pose);
    mesh.setColorAt(i,new Color(memory.buds[i].hex));
  });
  function install(pad,petal,atlas) {
    const next=template(pad,petal);
    next.setAttribute('opened',opened);
    mesh.geometry.dispose();
    mesh.geometry=next;
    material.uniforms.lilyAtlas.value=atlas;
    material.defines.BAKED=1;
    material.needsUpdate=true;
  }
  function update(stock,dt) {
    memory.update(stock,dt);
    let blooms=0,changed=false;
    for(let i=0;i<count;i++) {
      const value=memory.buds[i].open;
      blooms+=value;
      if(centres[i].w===value) continue;
      centres[i].w=value;
      opened.setX(i,value);
      changed=true;
    }
    if(changed) opened.needsUpdate=true;
    uniforms.springLight.value=Math.max(0,(blooms-2)/4);
  }
  return {mesh,install,update};
}
