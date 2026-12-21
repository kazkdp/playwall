import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  ShaderMaterial, DoubleSide, DynamicDrawUsage, Vector3, Group, PlaneGeometry, MeshBasicMaterial,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { currentBlock } from './encounters.js';
import { pool } from './metal.js';
import { sample, smooth, mix, point } from './flight.js';

// Wrapped along the curved grain so that the bands and inlaid lozenges
// are present on the reverse, too.
function koa(g, w, h) {
  let seed = 537;
  const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
  const gradient = g.createLinearGradient(0,0,w,0);
  for (const [u,c] of [[0,'#b04c12'],[.21,'#cf5b11'],[.53,'#f5861d'],[.76,'#da5c0d'],[1,'#e3892b']]) gradient.addColorStop(u,c);
  g.fillStyle=gradient; g.fillRect(0,0,w,h);
  for (let i=0; i<2400; i++) {
    const x=random()*1.6*w-.6*w, y=random()*h;
    const d=random()*.6*w, v=random()*26-13;
    g.strokeStyle=random()<.52?'rgba(93,23,7,.26)':'rgba(255,197,86,.28)';
    g.lineWidth=.4+random()**4*3.8;
    g.beginPath(); g.moveTo(x,y);
    g.bezierCurveTo(x+d*.34,y+v,x+d*.61,y-v*.8,x+d,y+v*.4);
    g.stroke();
  }
  for (const x of [134,w-134]) {
    for (const offset of [-23,23]) {
      g.fillStyle='#9f4c17'; g.fillRect(x+offset-16,0,32,h);
      g.fillStyle='#ffdfa2'; g.fillRect(x+offset-14,0,28,h);
      g.fillStyle='#fff2c2'; g.fillRect(x+offset-12,0,3,h);
    }
  }
  function inlay(x,y,r) {
    for (const [k,c] of [[1.04,'#72321a'],[1,'#ffecb0'],[.73,'#bc8f43'],[.67,'#079b9d'],[.48,'#31c7ba']]) {
      g.fillStyle=c; g.beginPath(); g.moveTo(x,y-r*k);
      g.lineTo(x+r*k,y); g.lineTo(x,y+r*k); g.lineTo(x-r*k,y); g.fill();
    }
    g.fillStyle='#ffd78c'; g.beginPath();g.arc(x,y,2.6,0,2*Math.PI);g.fill();
  }
  for (const y of [h/4,h*3/4]) {
    inlay(w*.5,y,54);
    for (const x of [134,w-134]) inlay(x,y,25);
  }
  for (let i=0; i<9000; i++) {
    g.fillStyle=random()>.55?'#fffac95a':'#582c1530';
    g.fillRect(random()*w,random()*h,random()**4*5+.7,random()*1.6);
  }
}

function wing() {
  const pos=[], uv=[], ix=[];
  const n = 80, m = 20;
  for (let i=0; i<=n; i++) {
    const u=i/n, t=2*u-1, q=Math.abs(t);
    const x=.169*t;
    const y=.071*Math.sqrt(t*t+.027)-.029;
    const cap=Math.sqrt(Math.max(.0001,1-Math.max(0,(q-.825)/.175)**2));
    const breadth=(.027-.008*q)*cap;
    for (let j=0; j<=m; j++) {
      const v=j/m, a=v*2*Math.PI;
      pos.push(x, y + breadth*Math.cos(a), .0105*cap*Math.sin(a)*(1-.22*q));
      uv.push(u,v);
      if (i<n && j<m) {
        const k=i*(m+1)+j;
        ix.push(k,k+1,k+m+1, k+1,k+m+2,k+m+1);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos,3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv,2));
  geo.setIndex(ix); geo.computeVertexNormals();
  return new Mesh(geo,new MeshStandardMaterial({
    map: canvasTex(1024,384,koa), roughness:.31, metalness:.08,
    emissive: 0x501701, emissiveIntensity:.32,
  }));
}

// One view-facing strip with a bright core, two stray hairs, and a broad
// soft falloff. Normal alpha also works against translucent passthrough.
function ribbon(parent, n, preview) {
  const geo=new BufferGeometry(), ix=[], uv=[];
  const pos=new Float32BufferAttribute(new Float32Array(n*6),3).setUsage(DynamicDrawUsage);
  for (let i=0; i<n; i++) {
    const k=i*2;
    if (i<n-1) ix.push(k,k+1,k+2,k+1,k+3,k+2);
    uv.push(i/(n-1),-1,i/(n-1),1);
  }
  geo.setAttribute('position',pos); geo.setAttribute('uv',new Float32BufferAttribute(uv,2)); geo.setIndex(ix);
  const mat = new ShaderMaterial({
    uniforms: { clock:{value:0}, alpha:{value:0} },
    transparent:true, depthWrite:false, side:DoubleSide, forceSinglePass:true,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 st;
      uniform float clock, alpha;
      void main(){
        float r=abs(st.y), core=1.-smoothstep(.03,.15,r);
        float spark=pow(max(0.,cos(st.x*89.-clock*8.)),18.);
        float wisp=1.-smoothstep(.0,.07,abs(r-.35-.12*sin(st.x*12.+clock*3.)));
        float glow=pow(1.-r,3.);
        float opacity=${preview
          ? '(.36*glow+core*(.67+.31*spark)+spark*.55*glow)*smoothstep(0.,.09,st.x)*(1.-smoothstep(.75,1.,st.x))'
          : '(.64*glow+.81*core+.37*wisp+.28*spark*glow)*smoothstep(0.,.72,st.x)'};
        vec3 c=mix(vec3(1.,.32,.018),vec3(1.,.91,.43),glow);
        c=mix(c,vec3(.98,.39,.018),smoothstep(.05,.29,r)*.84);
        gl_FragColor=vec4(c+vec3(.0,.09,.45)*core,min(1.,opacity)*alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh=new Mesh(geo,mat);
  mesh.frustumCulled=false; mesh.renderOrder=3;
  parent.add(mesh);
  const line=Array.from({length:n},()=>point());
  const normal=new Vector3(), view=new Vector3();
  return {
    line, mesh,
    draw(eye, width, t, alpha) {
      mesh.visible=alpha>.015;
      if (!mesh.visible) return;
      mat.uniforms.clock.value=t; mat.uniforms.alpha.value=alpha;
      for (let i=0; i<n; i++) {
        const p=line[i];
        view.subVectors(eye,p);
        normal.subVectors(line[Math.min(n-1,i+1)],line[Math.max(0,i-1)]).cross(view).normalize();
        normal.multiplyScalar(width*(preview?1:.22+.78*i/n));
        pos.setXYZ(i*2,p.x+normal.x,p.y+normal.y,p.z+normal.z);
        pos.setXYZ(i*2+1,p.x-normal.x,p.y-normal.y,p.z-normal.z);
      }
      pos.needsUpdate=true;
    },
  };
}

function star(g,w,h) {
  g.translate(w/2,h/2);
  const gradient=g.createRadialGradient(0,0,0,0,0,w/2);
  gradient.addColorStop(0,'#fffac0');
  gradient.addColorStop(.38,'#ffbf2a9e');
  gradient.addColorStop(1,'#ff9a0c00');
  g.fillStyle=gradient;g.fillRect(-w/2,-h/2,w,h);
  g.fillStyle='#ffffeb';
  for (let i=0; i<4; i++) {
    g.rotate(Math.PI/2);
    g.beginPath();g.moveTo(0,0);g.lineTo(0,-w*.48);
    g.quadraticCurveTo(w*.036,-h*.034,w*.48,0);g.fill();
  }
}

export function boomerang(group) {
  const hinge = new Group(), model=wing();
  group.add(hinge); hinge.add(model); model.name='Koa and turquoise';
  const guide=ribbon(group,72,true), trail=ribbon(group,44,false);
  const motes=pool(group,new PlaneGeometry(),new MeshBasicMaterial({
    map:canvasTex(64,64,star),depthWrite:false,transparent:true,toneMapped:false,
  }),32,'Golden sparks');
  motes.mesh.renderOrder=4;
  let spin=0, bank=0, fade=0, flying=false, size=1, elapsed=0;
  return {
    dispose() { motes.mesh.dispose(); },
    update(game, eye, t, dt) {
      motes.reset();
      const { pose, flight, preview, state, wave }=game;
      const side=state.side==='left'?-1:1;
      if (preview) {
        const path=guide.line;
        for (let i=0; i<path.length; i++) sample(preview,i/(path.length-1),path[i]);
        // A traveling glint indicates direction. Stop at first shield
        // contact so a blocked aim never promises a clean return.
        let end=path.length;
        for (let i=1; i<path.length; i++) {
          if (currentBlock(path[i-1],path[i],wave)) { end=i; break; }
        }
        guide.mesh.geometry.setDrawRange(0,Math.max(0,end-1)*6);
        for (let j=0; j<8; j++) {
          const u=(t*.64+j/8)%1;
          const n=Math.floor(u*(path.length-1));
          if(n>=end) continue;
          const q=path[n], k=path[n+1], w=u*(path.length-1)-n;
          motes.put(mix(q.x,k.x,w),mix(q.y,k.y,w),mix(q.z,k.z,w),
            .019*wave.a.s*Math.sin(u*Math.PI),0,0,t);
        }
      }
      guide.draw(eye,.013*wave.a.s,t,preview?1:0);
      if (flight) {
        if (!flying) {
          for (const p of trail.line) Object.assign(p,pose);
          flying=true;
        }
        elapsed += dt;
        // Resample at a fixed frequency for a consistent 0.60 s tail.
        while (elapsed>=1/72) {
          const p = trail.line.shift();
          trail.line.push(Object.assign(p,pose));
          elapsed-=1/72;
        }
        fade=1;
        spin+=dt*(flight.curl<0?1:-1)*(22+4*Math.cos(flight.t*6.28));
      } else {
        fade=Math.max(0,fade-dt*4.8);
        flying=false;
        spin=Math.atan2(Math.sin(spin),Math.cos(spin))*Math.exp(-dt*20);
      }
      trail.draw(eye,.024*wave.a.s,t,fade);
      if (fade>0) {
        for (let j=0; j<22; j++) {
          const u=(j/22+t*.64)%1, p=trail.line[Math.floor(u*43)];
          const w=(1-u)*.031*wave.a.s;
          motes.put(p.x+Math.sin(j*72)*w,p.y+Math.cos(j*17)*w,p.z+.009,
            (.012+.007*Math.cos(18*t+j*6))*Math.sqrt(u)*fade*wave.a.s,0,0,t+j);
        }
      }
      const pinch = state.phase==='held';
      const bob = Math.sin(game.catchTime*12)*.29;
      const k=1-Math.exp(-dt*17);
      bank=mix(bank,flight ? -1.13+.18*Math.sin(t*7) : pinch ? -.48 : -.32+bob, k);
      size=mix(size,flight ? .54*Math.min(1.15,wave.a.s) : .94,k);
      hinge.scale.setScalar(size);
      hinge.position.copy(pose);
      hinge.rotation.x=bank;
      hinge.rotation.z=mix(hinge.rotation.z,flight ? -.5*flight.curl : pinch ? side*game.bank*.78 : side*.09, k);
      model.rotation.z=spin;
    },
  };
}
