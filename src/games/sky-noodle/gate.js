import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3, Vector4,
} from '@iwsdk/core';
import { bore, halfDepth, rim, side } from './courses.js';
import { TAU, ease } from './flight.js';
import { hitStop, passageTime } from './circuit.js';
import { pane } from './sculpt.js';

// Sweep the cross section of one vane eight times. The lips flare away
// from the scoring plane on both faces. Each hard bevel has its own normal.
// Third column selects the surface on the way to the next point.
// 0 is the barrel, 1 gold, 2 light inlay and 3 the dark enamel edge.
const profile=[
  [bore,0,0], [1.012,-.74,3], [1.023,-.91,2], [1.046,-1,1],
  [1.129,-.92,3], [rim,-.65,0], [rim,.65,3], [1.129,.92,1],
  [1.046,1,2], [1.023,.91,3], [1.012,.74,0],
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
      vertex(1.072,0,u,2,0,0,sign);
      for(const [r,z] of profile)vertex(r,z,u,1,0,0,sign);
      for(let j=0;j<profile.length;j++) {
        const a=base+j+1, b=base+1+(j+1)%profile.length;
        if(u)index.push(base,b,a); else index.push(base,a,b);
      }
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
  varying vec4 signal;
  varying vec3 coord;
`;
const vertexShader=`
  ${common}
  uniform mat4 toStage;
  attribute vec4 centre,axis,action,flight;
  varying vec3 point,eye;
  #ifndef HALO
    attribute vec2 detail,split;
    varying vec3 outward;
  #endif
  void main(){
    // Negative age means an intact ring. Only the metal holds for impact.
    float age=action.z;
    float u=clamp((age-${hitStop})/${passageTime-hitStop},0.,1.);
    float kick=1.-pow(1.-u,4.);
    vec3 n=axis.xyz;
    #ifdef HALO
      if(age>=0.)n=flight.xyz;
    #endif
    vec3 right=normalize(cross(abs(n.y)>.9999?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
    mat3 basis=mat3(right,cross(n,right),n);
    vec3 p;
    #ifdef HALO
      float r=1.06+.36*position.z;
      float z=0.;
      if(age>=0.){
        float wave=1.-pow(1.-min(1.,age/.32),3.);
        r=.62+1.56*wave+.18*position.z;
        z=.73*wave;
      }
      p=vec3(position.xy*r,z);
      coord=vec3(position.xy,position.z);
    #else
      // Pin the waist to the hitbox even while the outer lip pops.
      float width=mix(.60,1.,clamp(action.x,0.,1.));
      float r=1.+(length(position.xy)-1.)*width;
      r+=flight.w*(r-1.)*${.16*rim/(rim-1)};
      vec3 local=vec3(normalize(position.xy)*r,position.z*axis.w*width);
      float twist=action.w*(kick*.44+u*1.3);
      mat2 spin=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
      float shrink=1.-smoothstep(.08,1.,u);
      p=vec3(spin*(split*(1.07+.89*kick)+(local.xy-1.07*split)*shrink),local.z*shrink);
      outward=basis*normalize(vec3(spin*normal.xy,normal.z));
      coord=vec3(detail,position.z*action.w);
    #endif
    p=basis*p;
    #ifndef HALO
      p+=flight.xyz*kick*(.92+.39*action.y);
    #endif
    p=centre.xyz+p*centre.w;
    point=(toStage*modelMatrix*vec4(p,1.)).xyz;
    eye=(toStage*vec4(cameraPosition,1.)).xyz;
    signal=action;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;

// A nearer preview must never draw through the gold opening, in either eye.
const previewMask=`
  uniform vec4 targetDisc;
  void clearTarget(){
    if(signal.x==0. && targetDisc.w>0.){
      vec3 axis=targetDisc.xyz-eye;
      vec3 ray=normalize(point-eye);
      if(length(cross(axis,ray))<1.18*targetDisc.w)discard;
    }
  }`;

const finish=`
  ${pane}
  ${common}
  ${previewMask}
  uniform float clock;
  varying vec3 outward;
  void main(){
    clipGlass(); clearTarget();
    float a=min(signal.x,1.), aligned=signal.y;
    vec3 view=normalize(eye-point), n=normalize(outward);
    vec3 light=normalize(vec3(-.47,.82,.47));
    float diffuse=.5+.5*dot(n,light);
    float fresnel=1.-abs(dot(n,view));
    vec3 ref=reflect(-view,n);
    float highlight=pow(max(0.,dot(ref,light)),22.);
    vec2 sweep=vec2(sin(clock*2.4),cos(clock*2.4));
    float glint=pow(max(0.,dot(ref.xy,sweep)),8.);
    vec3 metal=mix(vec3(.012,.18,1.),vec3(1.,.39,.022),a);
    vec3 lamp=mix(vec3(.08,.72,1.),vec3(1.,.87,.32),a);
    vec3 c;
    if(coord.y<.5) {
      // Arrows run down both walls of the barrel toward the exit.
      float v=coord.z+abs(coord.x-.5)*2.9;
      float stripe=abs(fract(.61*v-clock*1.45)-.5);
      float aa=clamp(fwidth(v)*.33,.003,.12);
      float arrow=1.-smoothstep(.09-aa,.09+aa,stripe);
      float edge=smoothstep(.31,.48,abs(coord.x-.5));
      c=vec3(.013,.027,.084)+metal*(.17+.18*diffuse);
      c+=lamp*(.56+.41*a)*arrow*(1.-edge)+metal*.36*edge;
    } else if(coord.y<1.5) {
      float polish=pow(max(0.,dot(normalize(n.xy+.0001),sweep)),18.);
      c=metal*(.50+.98*diffuse*diffuse)+.56*polish;
      c+=vec3(.91,.93,1.)*(.66*highlight+.31*glint+.22*fresnel*fresnel);
      float cut=abs(coord.x-.5)*8.+abs(abs(coord.z)-.96)*22.;
      vec3 gem=mix(vec3(.025,.92,.87),vec3(.042,.021,.079),smoothstep(.50,.72,cut));
      c=mix(c,gem,a*(1.-smoothstep(.84,1.,cut)));
    } else if(coord.y<2.5) {
      c=lamp+vec3(.14,.13,.15)+aligned*.53;
    } else {
      c=vec3(.012,.02,.059)+metal*(.085+.14*diffuse*diffuse);
      c+=vec3(1.,.88,.69)*(.74*highlight+.18*glint);
    }
    c+=lamp*(.32*aligned)+.29*glint*metal;
    if(signal.x>3.5){
      c=coord.y<.5?c:coord.y<1.5?vec3(1.,.023,.16)*(.6+diffuse)+glint:
        coord.y<2.5?vec3(1.,.68,.87):vec3(.22,.007,.096);
    }else if(signal.x>2.5){
      float check=mod(floor(coord.x*6.)+step(.9,abs(coord.z)),2.);
      c=coord.y<.5?c:coord.y<2.5?mix(vec3(.023,.025,.11),vec3(1.),check):
        vec3(1.,.52,.02)*(.74+diffuse);
    }else if(signal.x>1.5){
      // White hot inlay and a travelling spectrum across the eight cuts.
      float k=clock*4.+coord.x*5.+dot(point.xy,vec2(5.,8.));
      vec3 prism=.5+.5*cos(k+vec3(.0,2.1,4.2));
      vec3 ice=vec3(.012,.77,1.)+vec3(.29,.29,.6)*prism;
      c=coord.y<.5?vec3(.014,.16,.34)+ice*c.r:
        coord.y<1.5?ice*(.75+diffuse*.53)+.44*glint:
        coord.y<2.5?vec3(1.):vec3(.033,.20,.48)+.57*prism;
      c+=pow(max(0.,sin(k)),8.)*.67;
    }
    if(signal.z>=0.){
      c=mix(vec3(1.,1.,.91),c,smoothstep(${hitStop},.145,signal.z));
      c+=vec3(.43,.17,.012);
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

const shine=`
  ${pane}
  ${common}
  ${previewMask}
  uniform float clock;
  void main(){
    clipGlass(); clearTarget();
    float x=abs(coord.z);
    float alpha;
    vec3 c;
    if(signal.z>=0.){
      float edge=1.-smoothstep(.025,.082+fwidth(x),x);
      alpha=(.93*edge+.45*exp(-6.*x))*(1.-smoothstep(.026,.31,signal.z));
      c=mix(vec3(1.,.49,.045),vec3(1.,1.,.83),edge);
    }else if(signal.x>2.5){
      alpha=exp(-x*3.)*.71;
      c=signal.x>3.5?vec3(1.,.016,.27):vec3(1.,.75,.14);
    }else if(signal.x>1.5){
      float band=abs(x-.59-.19*sin(clock*5.));
      alpha=.73*exp(-3.*x)+.62*exp(-27.*band);
      c=vec3(.13,.94,1.)+.44*vec3(1.,.18,.22)*sin(clock*4.+6.*coord.x);
    }else if(signal.x<0.){
      alpha=signal.y*(.36*(1.-smoothstep(.03,.12+fwidth(x),x))+.15*exp(-4.*x));
      if(tunnel>.5)alpha+=signal.y*.35*(1.-smoothstep(.08,.28+fwidth(x),x));
      c=vec3(.30,.72,1.);
    }else{
      alpha=exp(-x*4.)*(.40+.28*signal.y);
      c=mix(vec3(.018,.34,1.),vec3(1.,.59,.076),signal.x);
    }
    gl_FragColor=vec4(c,min(.96,alpha));
    #include <colorspace_fragment>
  }`;

// A single tensioned skin. Leave the centre clear and keep its boundary
// pinned to the scoring circle, including on a reverse approach.
function membrane(parent,uniforms){
  const geometry=new BufferGeometry(), xyz=[0,0,0], indices=[];
  for(let j=0;j<6;j++)for(let i=0;i<24;i++){
    const a=TAU*i/24,r=(j+1)/6;
    xyz.push(r*Math.cos(a),r*Math.sin(a),0);
    const k=1+j*24+i,l=1+j*24+(i+1)%24;
    if(j)indices.push(k-24,k,l,l,l-24,k-24);
    else indices.push(0,k,l);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  const vector=()=>({value:new Vector3()});
  const skin={...uniforms,uNose:vector(),centre:vector(),right:vector(),up:vector(),
    axis:vector(),radius:{value:0},tension:{value:0},arrival:{value:0},inlet:{value:0}};
  const mesh=new Mesh(geometry,new ShaderMaterial({
    uniforms:skin,side:DoubleSide,forceSinglePass:true,depthWrite:false,transparent:true,
    vertexShader:`
      uniform mat4 toStage;
      uniform vec3 centre,axis,right,up,uNose;
      uniform float radius,tension;
      varying vec3 point,eye,film;
      void main(){
        vec3 p=centre+radius*(position.x*right+position.y*up);
        vec3 d=p-uNose;
        d-=axis*dot(d,axis);
        float strain=exp(-2.6*dot(d,d)/(radius*radius))*(1.-dot(position.xy,position.xy));
        p+=axis*tension*strain*min(.063,.51*radius);
        film=vec3(position.xy,strain*abs(tension));
        point=(toStage*modelMatrix*vec4(p,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${pane}
      varying vec3 film;
      uniform float clock,arrival,inlet;
      void main(){
        clipGlass();
        float r=length(film.xy), edge=smoothstep(.58,1.,r);
        float shift=.5+.5*sin(dot(film.xy,vec2(4.,-6.))+clock*2.7+film.z*6.);
        float fringe=.5+.5*cos(r*49.-film.z*10.+shift*3.);
        vec3 amber=mix(vec3(1.,.42,.028),vec3(1.,.94,.41),fringe);
        vec3 c=mix(amber,vec3(.35,1.,.96),shift*shift*.48);
        c=mix(c,vec3(.13,.88,1.)+vec3(.76,.18,.3)*shift,inlet);
        float light=edge*(.20+.40*fringe)+film.z*(.12+.24*fringe)+arrival*(.07+.52*edge);
        gl_FragColor=vec4(c+arrival*.42,min(light,.87));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='Tension film';mesh.frustumCulled=false;mesh.renderOrder=4;
  parent.add(mesh);
  return s=>{
    mesh.visible=s.bolt===1 && !s.run?.ended;
    if(!mesh.visible)return;
    const q=s.hoop,d=side(s.pos,q);
    skin.inlet.value=Number(q.entry);
    skin.uNose.value.copy(s.pos);skin.centre.value.copy(q.center);
    skin.right.value.copy(q.right);skin.up.value.copy(q.up);
    skin.axis.value.copy(q.normal);skin.radius.value=q.radius;
    skin.tension.value=-Math.sign(d)*ease(1-Math.abs(d)/.26)*ease(s.approach*3);
    skin.arrival.value=s.arrival;
  };
}

export function gate(parent,uniforms,capacity) {
  uniforms.targetDisc={value:new Vector4(0,0,0,0)};
  const stream=()=>new InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(DynamicDrawUsage);
  const centre=stream(),axis=stream(),action=stream(),flight=stream();
  function layer(geometry,glow) {
    geometry.setAttribute('centre',centre);
    geometry.setAttribute('axis',axis);
    geometry.setAttribute('action',action);
    geometry.setAttribute('flight',flight);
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
  const solids=layer(vanes(),false), glow=layer(halo(),true), film=membrane(parent,uniforms);
  function write(i,q,gold,light,age,sign,pop){
    const c=q.center,n=q.normal,v=q.exit;
    centre.setXYZW(i,c.x,c.y,c.z,q.radius);
    axis.setXYZW(i,n.x,n.y,n.z,q.depth);
    action.setXYZW(i,q.ruby?4:q.entry && gold>=0?q.finish?3:2:gold,light,age,sign);
    flight.setXYZW(i,v.x,v.y,v.z,pop);
  }
  return s=>{
    const {center:c,radius}=s.hoop;
    uniforms.targetDisc.value.set(c.x,c.y,c.z,s.road?radius:0);
    let count=0;
    const hint=s.hint*(.14+.14*Math.sin(s.time*4.1));
    for(let j=0;j<s.all.length;j++) {
      const q=s.all[j];
      if(q.hit>=0 && s.time-q.hit<passageTime)
        write(count++,q,1,q.precision,s.time-q.hit,q.stream,0);
    }
    if(s.run?.ended){
      solids.instanceCount=count;
    }else if(s.rush.active){
      // One gold target, a blue turn and translucent depth cues. All
      // four use the same two draw calls, even on overlapping impacts.
      for(let i=0;i<s.rush.visible;i++){
        const role=i===0?1:i===1?0:-1;
        write(count++,s.gates[i],role,i<2?s.approach:1.38-.12*i,-1,1,0);
      }
      solids.instanceCount=count-Math.max(0,s.rush.visible-2);
    }else{
      const q=s.hoop, lit=q.line || s.bolt===1 || !!s.cut;
      if(s.cut)write(count++,s.cut,1,0,-1,1,0);
      write(count++,q,+lit,lit?Math.max(s.approach,s.arrival,hint):0,-1,
        side(s.pos,q)>0?-1:1,s.pop);
      const next=s.gates[1];
      if(lit && s.visible>1)write(count++,next,0,0,-1,side(s.pos,next)>0?-1:1,0);
      // Show the row before the player banks into it. Every preview
      // has already passed the same two-eye clearance test.
      if(q.line && s.visible>2){
        const far=s.gates[2];
        write(count++,far,0,0,-1,side(s.pos,far)>0?-1:1,0);
      }
      solids.instanceCount=count;
      if(!q.line && s.visible>1){
        if(!lit)write(count++,next,-1,1,-1,1,0);
        else if(s.visible>2)write(count++,s.gates[2],-1,ease((s.unroll-.72)/.28),-1,1,0);
      }
    }
    glow.instanceCount=count;
    centre.needsUpdate=axis.needsUpdate=action.needsUpdate=flight.needsUpdate=true;
    film(s);
  };
}
