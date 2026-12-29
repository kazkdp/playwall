import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, Color, ShaderMaterial, MathUtils } from 'three';
import { inside, oct, solid } from './geometry.js';
import { JELLY, GOLD, LIMIT } from './formations.js';

export function atlas(canvasTex) {
  return canvasTex(1024,512,g=>{
    let seed=71;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for (let i=0;i<8;i++) {
      g.save();
      g.translate(i%4*256,Math.floor(i/4)*256);
      g.beginPath(); g.rect(0,0,256,256); g.clip();
      g.fillStyle=i===7?'black':'#ffffff';
      g.fillRect(0,0,256,256);
      const radial=g.createRadialGradient(134,165,9,128,128,170);
      radial.addColorStop(0,'#ffffff');
      radial.addColorStop(.6,'#a4a4a4');
      radial.addColorStop(1,'#ffffff');
      if(i!==7) { g.fillStyle=radial; g.fillRect(0,0,256,256); }
      if(i===1 || i===4) {
        for(let n=0;n<32;n++) {
          const x=random()*256, y=random()*256, r=i===4 ? 23+random()*22 : 3+random()*13;
          const bubble=g.createRadialGradient(x-r*.3,y-r*.5,0,x,y,r);
          bubble.addColorStop(0,'#fff'); bubble.addColorStop(.6,'#ffffff15');
          bubble.addColorStop(1,'#34262766');
          g.fillStyle=bubble; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
        }
      } else if(i===2 || i===3 || i===7) {
        g.translate(128,128);
        for(let n=0;n<13;n++) {
          g.rotate(.35+random()*.32);
          g.beginPath(); g.moveTo(0,0);
          for(let k=1;k<=9;k++) {
            const x=k*22,y=random()*30-15;
            g.lineTo(x,y);
            if(random()<.28) {g.lineTo(x+26,y-31); g.moveTo(x,y);}
          }
          g.strokeStyle=i===2?'#fff9':i===7?'#fff':'#070707';
          g.lineWidth=i===3?4+random()*5:1+random()*3;
          g.stroke();
        }
      } else if(i===5) {
        g.translate(128,128);
        for(const r of [82,64,37]) {
          g.strokeStyle=r===64?'#111':'#fff';
          g.lineWidth=12; g.beginPath(); g.arc(0,0,r,0,7); g.stroke();
        }
        for(let k=0;k<8;k++) { g.rotate(Math.PI/4); g.fillStyle='#222'; g.fillRect(-6,74,12,40); }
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
    vec2 index=vec2(mod(cell,4.),1.-floor(cell*.25));
    return texture2D(sheet,(index+.015+.97*clamp(q,0.,1.))/vec2(4.,2.)).r;
  }
  vec3 jewel(){
    float k=floor(kind+.5);
    float m=stamp(k>=7.?0.:k,st);
    vec3 n=normalize(N), v=normalize(V);
    vec2 a=abs(st-.5);
    float border=max(a.x,a.y);
    float gloss=smoothstep(.72,.82,st.y+.28*st.x-.09*v.x);
    float fire=pow(max(0.,1.-abs(st.x*.71+st.y-.64+.12*v.x)),27.);
    vec3 base=tint;
    if(k==6.) base=.52+.47*cos(vec3(0.,2.1,4.2)+st.x*5.+st.y*2.+clock*2.);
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
    if(k==1.) {
      float soft=1.-smoothstep(.22,.45,length(a));
      c=base*(.65+.6*soft)+vec3(1.,.46,.79)*(.42*pow(m,5.)+.27*gloss);
      c+=.64*exp(-100.*dot(q-vec2(-.19,.24),q-vec2(-.19,.24)));
    }
    if(k==2.) c+=vec3(.2,.32,.38)*(smoothstep(.28,.45,border)+pow(m,6.));
    if(k==3.) c=tint*m+vec3(1.,.21,.004)*(1.-smoothstep(.012,.17,m))*(1.5+.64*sin(clock*5.+st.x*6.));
    if(k==4.) c=mix(vec3(.63,.24,.042),vec3(1.,.95,.68),m);
    if(k==5.) c=mix(vec3(.14,.01,.012),c,m)+vec3(1.,.48,.01)*(1.-smoothstep(.1,.145,length(a)));
    if(k==5.) c+=vec3(1.,.33,.02)*(.85+.42*sin(7.*clock))*step(length(a),.136);
    if(k==6.) c+=vec3(.65)*step(abs(a.x+.5*st.y-.406),.022);
    if(k==7.) {
      float band=fract(st.y+.47*st.x+.46*v.x-.3*v.y);
      c=mix(vec3(.023,.061,.134),vec3(.84,.95,1.),smoothstep(.21,.67,band));
      c+=vec3(.21,.65,.9)*step(abs(st.x+.34*a.y-.49),.031);
    }
    if(k==8.) c=vec3(1.,.42,.013)*(1.+caustic+.4*side);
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
        if(info.x==1.) {
          p.xy*=1.-.74*pow(length(p.xy),4.);
          p.z-=sin(info.y*3.14159)*.32*max(0.,1.-length(p.xy-info.zw));
        }
        if(info.x==5.) p.xy*=1.-.37*length(p.xy);
        if(info.x==6.) p.x*=.79-.66*p.y;
        if(info.x==4.) p.z+=.034*sin(28.*p.x)*cos(22.*p.y);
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
        if(damage.x<0.) c+=vec3(.52,.21,.052)*-damage.x;
        if(damage.x>0.) {
          vec2 d=st-.5-damage.yz;
          float r=length(d);
          float cracks=stamp(7.,.5+.48*d)*(1.-smoothstep(damage.x*1.3,damage.x*1.3+.09,r));
          vec3 hot=kind==3.?vec3(1.,.15,.004):kind==2.?vec3(.56,.92,1.):vec3(1.,.87,.55);
          c+=hot*(2.*cracks+2.*exp(-r*6.-damage.x*4.));
          if(kind==3. || kind==5.) c+=hot*damage.x*(1.+sin(29.*clock)*.26);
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
      if(!t.alive || t.kind===GOLD) continue;
      const u=MathUtils.clamp((s.age-t.arrival)/.39,0,1);
      const k=Math.max(.001,1+(u-1)**2*(2.45*u-1));
      const wobble=t.kind===JELLY ? Math.sin(t.crack*56)*.24 : 0;
      const tremor=state.phase==='awaken'||state.phase==='charge' ? Math.sin(47*s.age+t.x*12)*.008 : 0;
      const recoil=.055*Math.sin(t.crack*29)+.028*t.kick/.18*Math.sin(t.kick*34);
      const stress=.954-.08*Math.sin(Math.PI*t.crack/t.duration);
      matrix.makeRotationY(t.yaw);
      matrix.scale(scale.set(t.w*k*(1+wobble)*stress,t.h*k*(1-wobble)*stress,t.d*k));
      matrix.setPosition(t.x+tremor,t.y+(1-u)**2*s.dy,t.z-recoil-(1-u)*.42);
      mesh.setMatrixAt(mesh.count,matrix);
      mesh.setColorAt(mesh.count,color.setHex(t.color));
      data.setXYZW(mesh.count++,t.kind,t.crack?t.crack/t.duration:-t.flash*8,t.u,t.v);
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=data.needsUpdate=true;
  };
}
