import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, Color, ShaderMaterial, MathUtils } from 'three';
import { inside, oct, solid } from './geometry.js';
import { LIMIT } from './formations.js';

export function atlas(canvasTex) {
  return canvasTex(512,256,g=>{
    let seed=71;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for (let i=0;i<2;i++) {
      g.save();
      g.translate(i*256,0);
      g.beginPath(); g.rect(0,0,256,256); g.clip();
      g.fillStyle=i===1?'black':'#ffffff';
      g.fillRect(0,0,256,256);
      const radial=g.createRadialGradient(134,165,9,128,128,170);
      radial.addColorStop(0,'#ffffff');
      radial.addColorStop(.6,'#a4a4a4');
      radial.addColorStop(1,'#ffffff');
      if(i!==1) { g.fillStyle=radial; g.fillRect(0,0,256,256); }
      if(i===1) {
        g.translate(128,128);
        for(let n=0;n<13;n++) {
          g.rotate(.35+random()*.32);
          g.beginPath(); g.moveTo(0,0);
          for(let k=1;k<=9;k++) {
            const x=k*22,y=random()*30-15;
            g.lineTo(x,y);
            if(random()<.28) {g.lineTo(x+26,y-31); g.moveTo(x,y);}
          }
          g.strokeStyle='#fff';
          g.lineWidth=1+random()*3;
          g.stroke();
        }
      } else {
        for(let n=0;n<19;n++) {
          g.fillStyle=random()<.5?'#ffffff32':'#34113f14';
          g.beginPath();
          for(let k=0;k<3;k++) g.lineTo(random()*256,random()*256);
          g.fill();
        }
      }
      g.restore();
    }
  });
}

export const surface = `
  uniform sampler2D sheet;
  uniform float clock;
  varying vec3 tint, N, V;
  varying vec2 st;
  varying float kind, facet;
  float stamp(float cell, vec2 q) {
    vec2 index=vec2(cell,0.);
    return texture2D(sheet,(index+.015+.97*clamp(q,0.,1.))/vec2(2.,1.)).r;
  }
  vec3 jewel(){
    float m=stamp(0.,st);
    vec3 n=normalize(N), v=normalize(V);
    vec2 a=abs(st-.5);
    float border=max(a.x,a.y);
    float gloss=smoothstep(.72,.82,st.y+.28*st.x-.09*v.x);
    float fire=pow(max(0.,1.-abs(st.x*.71+st.y-.64+.12*v.x)),27.);
    vec3 base=tint;
    // Reflected strip lights over a darker, parallax-shifted optical centre.
    vec2 q=st-.5+.052*v.xy;
    float facetBand=abs(abs(q.x)-abs(q.y));
    float seam=1.-smoothstep(.0,.025,facetBand);
    float side=step(abs(q.y),abs(q.x));
    float caustic=pow(max(0.,1.-abs(q.y+.32*q.x+.24)),34.);
    vec3 c=base*(.21+.54*m+.29*st.y+border*.93+side*.21+caustic*.78);
    // Alternating pavilion faces sit below the table of the stone.
    float depth=1.-smoothstep(.04,.44,border);
    float stepCut=step(.0,q.x*q.y)*.19+.36*side;
    c*=.87-.51*depth+depth*stepCut;
    c+=base*seam*.28+vec3(.23,.4,.51)*caustic*.36;
    float window=1.-smoothstep(.0,.021,abs(border-.315+.015*v.x));
    c+=base*(.23*window+.17*stepCut);
    c+=vec3(.38,.57,.68)*pow(max(0.,1.-abs(q.x-.37*q.y+.21)),72.);
    c+=vec3(.22,.27,.4)*(.23*gloss+.28*fire);
    float rim=1.-smoothstep(.003,.014,abs(border-.353));
    c+=rim*(base+.18)*.54;
    if(facet<0.) return base*(.32+.8*abs(n.y))+.16*vec3(.46,.72,1.);
    float shine=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.38,.72,.57)))),12.);
    return c*facet+vec3(1.,.96,.88)*(shine*.87+max(0.,facet-1.)*.47);
  }`;

export function tiles(root,s,sheet,clock) {
  const g=solid();
  let last=oct(.42,.42,-.5,.065);
  g.cap(last,[0,0,-.5],0xffffff,-1);
  for(const [w,z,f] of [[.47,-.33,.55],[.47,.18,-1],[.454,.28,1.54],[.405,.46,.62],[.39,.5,1.72]]) {
    const next=oct(w,w,z,.063);
    g.strip(last,next,0xffffff,f);
    last=next;
  }
  g.cap(last,[0,0,.525],0xffffff,1);
  const geometry=g.build();
  const data=new InstancedBufferAttribute(new Float32Array(LIMIT*4),4);
  geometry.setAttribute('info',data);
  const mesh=new InstancedMesh(geometry,new ShaderMaterial({
    ...inside,side:DoubleSide,uniforms:{sheet:{value:sheet},clock},
    vertexShader:`
      attribute float finish;
      attribute vec4 info;
      varying vec3 tint, N, V, damage;
      varying vec2 st;
      varying float kind, facet;
      void main(){
        vec3 p=position;
        if(info.x==0.) {
          float cut=step(.6,instanceColor.g)*.26+step(.42,instanceColor.r)*.17;
          p.xy*=1.-cut*max(0.,abs(p.x)+abs(p.y)-.5);
        }
        vec4 v=modelViewMatrix*instanceMatrix*vec4(p,1.);
        st=position.xy+.5;
        N=normalMatrix*mat3(instanceMatrix)*normal;
        V=-v.xyz;
        tint=instanceColor;
        kind=info.x;
        damage=info.yzw;
        facet=finish;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      ${surface}
      varying vec3 damage;
      void main(){
        vec3 c=jewel();
        if(damage.x>0.) {
          vec2 d=st-.5-damage.yz;
          float r=length(d);
          float cracks=stamp(1.,.5+.48*d)*(1.-smoothstep(damage.x*1.3,damage.x*1.3+.09,r));
          c+=vec3(1.,.87,.55)*(2.*cracks+2.*exp(-r*6.-damage.x*4.));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }),LIMIT);
  mesh.frustumCulled=false;
  root.add(mesh);
  const matrix=new Matrix4(), scale=new Vector3(), color=new Color();
  return state=>{
    mesh.count=0;
    for(const t of s.tiles) {
      if(!t.alive) continue;
      const u=MathUtils.clamp((s.age-t.arrival)/.39,0,1);
      const k=Math.max(.001,1+(u-1)**2*(2.45*u-1));
      const recoil=.055*Math.sin(t.crack*29)+.028*t.kick/.18*Math.sin(t.kick*34);
      const stress=.954-.08*Math.sin(Math.PI*t.crack/t.duration);
      matrix.makeRotationY(t.yaw);
      matrix.scale(scale.set(t.w*k*stress,t.h*k*stress,t.d*k));
      matrix.setPosition(t.x,t.y+(1-u)**2*s.dy,t.z-recoil-(1-u)*.42);
      mesh.setMatrixAt(mesh.count,matrix);
      mesh.setColorAt(mesh.count,color.setHex(t.color));
      data.setXYZW(mesh.count++,t.kind,t.crack?t.crack/t.duration:0,t.u,t.v);
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=data.needsUpdate=true;
  };
}
