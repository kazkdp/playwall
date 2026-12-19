import {
  DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, ShaderMaterial,
} from '@iwsdk/core';
import { bore, halfDepth, passageTime, relayTime, rim, side } from './courses.js';
import { TAU, ease } from './flight.js';
import { clearCore } from './tracks.js';
import { pane } from './sculpt.js';

// Sweep the cross section of one vane eight times. The lips flare away
// from the scoring plane on both faces. Each hard bevel has its own normal.
// Third column selects the surface on the way to the next point.
// 0 is the barrel, 1 gold, 2 light inlay and 3 the dark enamel edge.
const profile=[
  [bore,0,0], [.94,-.74,3], [.951,-.91,2], [.974,-1,1],
  [1.057,-.92,3], [rim,-.65,0], [rim,.65,3], [1.057,.92,1],
  [.974,1,2], [.951,.91,3], [.94,.74,0],
];

function vanes() {
  const geometry=new InstancedBufferGeometry();
  const xyz=[],normal=[],detail=[],split=[],index=[];
  const count=8, slices=10;
  for(let i=0;i<count;i++) {
    const mid=TAU*i/count, dx=Math.cos(mid), dy=Math.sin(mid);
    function vertex(r,z,u,surface,nr,nz,cap=0) {
      const angle=mid+(u-.5)*(TAU/count-.032);
      const x=Math.cos(angle), y=Math.sin(angle);
      // Taper the seam ends, keeping the waist perfectly circular.
      const taper=1-.29*Math.abs(2*u-1)**4;
      const radius=bore+(r-bore)*taper;
      xyz.push(radius*x,radius*y,z*taper);
      normal.push(nr*x-cap*y,nr*y+cap*x,nz);
      detail.push(u,surface);
      split.push(dx,dy);
    }
    for(let j=0;j<profile.length;j++){
      const [r,z,finish]=profile[j], [r2,z2]=profile[(j+1)%profile.length];
      const nr=(z2-z)*halfDepth, nz=r-r2;
      const base=xyz.length/3;
      for(let k=0;k<=slices;k++){
        vertex(r,z,k/slices,finish,nr,nz);
        vertex(r2,z2,k/slices,finish,nr,nz);
        if(k===slices)break;
        const a=base+k*2;
        index.push(a,a+2,a+1,a+1,a+2,a+3);
      }
    }
    // Close the cut ends. They become visible as the vanes separate.
    for(const u of [0,1]) {
      const base=xyz.length/3, sign=u*2-1;
      vertex(1,0,u,2,0,0,sign);
      for(const [r,z] of profile)vertex(r,z,u,1,0,0,sign);
      for(let j=0;j<profile.length;j++) {
        const a=base+j+1, b=base+1+(j+1)%profile.length;
        if(u)index.push(base,b,a); else index.push(base,a,b);
      }
    }
  }
  // The finish carries three folded feathers on each side. Collapse
  // them to the seam on ordinary gates so they share the solid draw.
  for(const sign of [-1,1])for(let i=0;i<3;i++){
    const y=.23-i*.23, end=1.75-.145*i, top=.69-.39*i;
    const points=[
      [1.01,y+.115,0],[1.01,y-.115,0],
      [end-.22,top-.32,0],[end,top,0],[1.18,y+.14,0],
      [1.19,y+.015,.72],
    ];
    for(let j=0;j<5;j++){
      const k=xyz.length/3;
      for(const pt of [points[j],points[(j+1)%5],points[5]]){
        xyz.push(sign*pt[0],pt[1],pt[2]);
        normal.push(.19*sign,.3,1);
        detail.push(pt[2],4+j);
        split.push(sign,0);
      }
      index.push(k,k+1,k+2);
    }
  }
  geometry.setIndex(index);
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('normal',new Float32BufferAttribute(normal,3));
  geometry.setAttribute('detail',new Float32BufferAttribute(detail,2));
  geometry.setAttribute('split',new Float32BufferAttribute(split,2));
  return geometry;
}

// Confine soft light to a narrow annulus, leaving the view through the
// centre clear. No bloom or offscreen buffers, including in the room.
function halo() {
  const geometry=new InstancedBufferGeometry(), xyz=[],index=[];
  for(let i=0;i<=72;i++) {
    const a=TAU*i/72, x=Math.cos(a), y=Math.sin(a);
    xyz.push(x,y,-1,x,y,1);
    const j=i*2;
    if(i<72)index.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  geometry.setIndex(index);
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  return geometry;
}

const common=`
  varying vec4 signal, feature;
  varying vec3 coord;
`;
const vertexShader=`
  ${common}
  uniform mat4 toStage;
  attribute vec4 centre,axis,action,toy;
  varying vec3 point,eye;
  #ifndef HALO
    attribute vec2 detail,split;
    varying vec3 outward;
  #endif
  void main(){
    vec3 n=axis.xyz;
    vec3 right=normalize(cross(vec3(0.,1.,0.),n));
    mat3 basis=mat3(right,cross(n,right),n);
    // action = target strength, alignment, passage progress, travel sign.
    float a=action.x, t=action.z;
    float release=1.-(1.-t)*(1.-t);
    float width=mix(.46,1.,a)*(1.-smoothstep(.21,1.,t));
    float push=release*(.56+.13*action.y);
    vec3 p;
    #ifdef HALO
      // Open the annulus inward for the split-second wash of gold.
      // The solid rim and its light separate as the wave leaves the glass.
      float inside=toy.w>-1.5 ? .0 : mix(.57,.035,step(.0001,t));
      float r=mix(inside,1.43+.57*release,.5+.5*position.z);
      p=vec3(position.xy*r*step(.001,a),action.w*t*.50);
      coord=vec3(position.xy*r,r);
    #else
      vec2 radial=normalize(position.xy);
      float r=mix(${bore},dot(position.xy,radial),width);
      float twist=t*t*action.w*.44;
      mat2 spin=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
      vec2 vane=mix(radial,split,smoothstep(.15,.95,t));
      p=vec3(spin*(vane*r+split*push),position.z*axis.w*width);
      if(detail.y>3.5){
        float unfurl=step(2.5,toy.x)*width;
        p=vec3(spin*(split*(1.+push)+(position.xy-split)*unfurl),position.z*axis.w*unfurl);
      }
      p.z+=action.w*t*(.85+.32*action.y);
      outward=basis*normalize(vec3(spin*normal.xy,normal.z*${halfDepth}/max(axis.w,.01)));
      coord=vec3(detail,position.z*action.w);
    #endif
    p=centre.xyz+basis*p*centre.w;
    point=(toStage*modelMatrix*vec4(p,1.)).xyz;
    eye=(toStage*vec4(cameraPosition,1.)).xyz;
    signal=action; feature=toy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;

const finish=`
  ${pane}
  ${common}
  uniform float clock;
  varying vec3 outward;
  void main(){
    clipGlass();
    float a=signal.x, aligned=signal.y, t=signal.z;
    vec3 view=normalize(eye-point);
    vec3 n=normalize(outward);
    vec3 light=normalize(vec3(-.47,.82,.47));
    float diffuse=.5+.5*dot(n,light);
    float fresnel=1.-abs(dot(n,view));
    vec3 ref=reflect(-view,n);
    float highlight=pow(max(0.,dot(ref,light)),22.);
    vec2 sweep=vec2(sin(clock*2.4),cos(clock*2.4));
    float glint=pow(max(0.,dot(ref.xy,sweep)),8.);
    vec3 metal=mix(vec3(.061,.39,.46),vec3(1.,.39,.022),a);
    vec3 lamp=mix(vec3(.22,.86,.95),vec3(1.,.87,.32),a);
    bool ruby=feature.x>.5 && feature.x<1.5;
    if(ruby) {
      metal=vec3(.95,.014,.071);
      lamp=vec3(1.,.55,.106);
    }
    vec3 c;
    if(coord.y>3.5) {
      vec3 tint=coord.y>6.5?vec3(1.,.85,.38):vec3(1.,.34,.024);
      c=mix(tint,vec3(1.,.98,.76),coord.x);
    } else if(coord.y<.5) {
      // Arrows run down both walls of the barrel toward the exit.
      float v=coord.z+abs(coord.x-.5)*2.9;
      float stripe=abs(fract(.61*v-clock*1.45)-.5);
      float aa=clamp(fwidth(v)*.33,.003,.12);
      float arrow=1.-smoothstep(.09-aa,.09+aa,stripe);
      float edge=smoothstep(.31,.48,abs(coord.x-.5));
      c=vec3(.013,.027,.084)+metal*(.082+.18*diffuse);
      c+=lamp*(.15+.82*a)*arrow*(1.-edge);
      c+=metal*.36*edge;
    } else if(coord.y<1.5) {
      float polish=pow(max(0.,dot(normalize(n.xy+.0001),sweep)),18.);
      c=metal*(.24+.24*a+.98*diffuse*diffuse)+.56*polish;
      c+=vec3(.91,.93,1.)*(.66*highlight+.31*glint+.22*fresnel*fresnel);
      // Small enamel diamonds in the face of each gold vane. Cool
      // glass belongs to the sky, coral glass to the room.
      float cut=abs(coord.x-.5)*8.+abs(abs(coord.z)-.96)*22.;
      vec3 gem=feature.x<.5?vec3(.025,.92,.87):vec3(1.,.083,.062);
      if(ruby)gem=vec3(1.,.81,.18);
      gem=mix(gem,vec3(.042,.021,.079),smoothstep(.50,.72,cut));
      c=mix(c,gem,a*(1.-smoothstep(.84,1.,cut)));
    } else if(coord.y<2.5) {
      c=lamp+vec3(.14,.13,.15)+aligned*.53;
    } else {
      c=vec3(.012,.02,.059)+metal*(.045+.14*diffuse*diffuse);
      c+=vec3(1.,.88,.69)*(.74*highlight+.18*glint);
    }
    float lightUp=.24*aligned*a+.84*(1.-smoothstep(0.,.34,t))*step(.0001,t);
    c+=lamp*lightUp+.29*glint*metal;
    vec3 afterglow=mix(vec3(1.,.92,.49),vec3(1.,.37,.026),smoothstep(.27,.85,t));
    c=mix(c,afterglow,smoothstep(.015,.29,t)*.91);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

const shine=`
  ${pane}
  ${common}
  uniform float clock;
  void main(){
    clipGlass();
    float a=signal.x, k=signal.y, t=signal.z;
    float r=coord.z;
    float alpha=exp(-abs(r-1.)*9.3)*(.55+.31*k);
    vec3 c=mix(vec3(1.,.46,.043),vec3(1.,.9,.41),k);
    if(feature.x>.5 && feature.x<1.5)c=vec3(1.,.035,.13);
    // A narrow wave travels inward in the sky and outward in the
    // room. Keep it outside the scoring circle and off the previews.
    if(t==0. && a>0. && r>1.06){
      float u=fract(clock*.94);
      float wave=feature.x>=2.?u:1.-u;
      float band=abs(r-1.08-.30*wave);
      alpha+=.42*(1.-smoothstep(.002,.025,band))*4.*u*(1.-u);
      if(feature.x>2.5 && r<1.25){
        float cells=floor(atan(coord.y,coord.x)*6.3662)+step(1.165,r);
        c=mix(vec3(.014,.018,.062),vec3(1.,.98,.84),mod(cells,2.));
        if(r>1.23 || r<1.10)c=vec3(1.,.55,.056);
        alpha=.96;
      }
    }
    // A luminous striped sail fills half the aperture. The centre is
    // always open and its cut-out uses the same radius as collision.
    if(feature.w>-1.5 && r<${bore} && t==0.) {
      float edge=dot(coord.xy,feature.yz)-feature.w*r;
      float lip=r-${bore*clearCore};
      float width=min(edge,lip);
      float cover=smoothstep(-.008,.008,width);
      float stripe=smoothstep(.65,.88,cos(42.*edge));
      c=mix(vec3(.76,.037,.19),vec3(1.,.36,.05),stripe);
      c=mix(vec3(1.,.91,.66),c,smoothstep(.012,.058,width));
      alpha=cover*(.58+.14*stripe+.28*(1.-smoothstep(.01,.042,width)));
    }
    if(t>0.) {
      float u=1.-(1.-t)*(1.-t);
      float wave=abs(r-(.84+.89*u));
      float line=exp(-wave*32.);
      float wash=exp(-wave*3.7);
      float light=1.-smoothstep(.05,.84,t);
      alpha=light*(.65*line+wash*(.56+.21*k)+.36*(1.-smoothstep(.1,1.1,r)));
      float outer=1.43+.57*u;
      alpha*=smoothstep(.035,.19,r)*(1.-smoothstep(outer-.38,outer,r));
      c=mix(vec3(1.,.41,.018),vec3(1.,.99,.67),min(1.,line+.24*wash));
    }
    gl_FragColor=vec4(c,min(.92,alpha)*a);
    #include <colorspace_fragment>
  }`;

export function gate(parent,uniforms,capacity) {
  // A single instance stream drives both draws for the entire course.
  const stream=()=>new InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(DynamicDrawUsage);
  const centre=stream(),axis=stream(),action=stream(),toy=stream();
  function layer(geometry,glow) {
    geometry.setAttribute('centre',centre);
    geometry.setAttribute('axis',axis);
    geometry.setAttribute('action',action);
    geometry.setAttribute('toy',toy);
    const material=new ShaderMaterial({
      uniforms,vertexShader,fragmentShader:glow?shine:finish,
      defines:glow?{HALO:1}:{},transparent:glow,depthWrite:!glow,
      side:DoubleSide,forceSinglePass:true,
    });
    const mesh=new Mesh(geometry,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=glow?5:2;
    mesh.name=glow?'Rim light':'Flight gates';
    parent.add(mesh);
    return geometry;
  }
  const solids=layer(vanes(),false), glow=layer(halo(),true);
  return s=>{
    let count=0;
    const handoff=s.struck?(s.time-s.struck.hit)/relayTime:2;
    const arrival=ease(1-Math.abs(handoff-1)*2.4);
    // If the pilot pauses or misses, let the target itself breathe.
    const hint=s.hint*(.14+.14*Math.sin(s.time*4.1));
    const direction=s.direction || (s.hoop.index===0?1:-1);
    const gateCount=s.gates.length;
    for(const q of s.all) {
      const since=s.time-q.hit, spent=since<passageTime;
      const ahead=(q.index-s.hoop.index)*direction;
      if(!spent){
        // Show one turn ahead. The fork needs the whole field, and
        // a room preview would cover the sky opening on the way out.
        if(s.runState==='finish' || ahead<0 || ahead>1)continue;
        if(q.ruby && s.direction!==1)continue;
        if(ahead && ((s.direction>0 && s.hoop.shortcut) || (s.hoop.row.z<0 && q.row.z>0)))continue;
      }
      const c=q.center,n=q.normal, target=ahead===0;
      centre.setXYZW(count,c.x,c.y,c.z,q.radius);
      axis.setXYZW(count,n.x,n.y,n.z,q.depth);
      const bright=spent ? 1 : target ? .82+.18*ease(handoff) : 0;
      const light=spent?q.precision:target?Math.max(s.approach,arrival*.88,hint):0;
      const sign=spent?q.stream:side(s.pos,q)>0?-1:1;
      action.setXYZW(count,bright,light,spent?Math.max(.001,since/passageTime):0,sign);
      const vane=q.row.shutter;
      const finish=s.direction>0 && q.index===gateCount-1;
      const kind=q.ruby?1:finish?3:q.row.z>0?2:0;
      toy.setXYZW(count,kind,Math.cos(q.angle),Math.sin(q.angle),
        vane && !spent?Math.cos(vane.span*.5):-2);
      count++;
    }
    solids.instanceCount=glow.instanceCount=count;
    centre.needsUpdate=axis.needsUpdate=action.needsUpdate=toy.needsUpdate=true;
  };
}
