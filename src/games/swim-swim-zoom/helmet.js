import { ShaderMaterial, Vector2 } from '@iwsdk/core';
import { loft, ring, rounded, disc, oval, lathe, mesh, finish } from './toys.js';

export const yellow=0xffbe14, butter=0xffdc46, honey=0xe57b04, orange=0xff5912,
  tangerine=0xff8122, rust=0xaa320b, seal=0x11182e, navy=0x203351, slate=0x526786,
  aqua=0x18f4e0, ivory=0xffefd0, biscuit=0xce9963;

const power=(x,k)=>Math.sign(x)*Math.pow(Math.abs(x),k);
const shell=rows=>loft(rows,([w,h,z,k=.76],c,s)=>[w*power(c,k),h*power(s,k),z],48);
const bezel=rows=>loft(rows,([w,h,z],c,s)=>{
  const x=w*power(c,.65),y=h*power(s,.65);
  return [x,y-4,z-.00218*x*x-.0026*y*y];
},56);

function display(head){
  const gaze={value:new Vector2()},mood={value:new Vector2()},wink={value:0},lid={value:1},talk={value:0};
  // The visor is a single continuous curved surface all the way to its rubber lip.
  const glass=bezel(Array.from({length:11},(_,i)=>[96*(1-i/10),64*(1-i/10),115]));
  mesh(head,glass,new ShaderMaterial({
    uniforms:{gaze,mood,lid,talk,wink},
    vertexShader:`
      varying vec2 p; varying vec3 N,V;
      void main(){
        p=vec2(position.x,position.y+4.)/64.;
        vec4 w=modelMatrix*vec4(position,1.);
        V=cameraPosition-w.xyz; N=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform vec2 gaze,mood;
      uniform float lid,talk,wink;
      varying vec2 p; varying vec3 N,V;
      float light(float d){
        float aa=clamp(fwidth(d),.009,.065);
        return 1.-smoothstep(-aa*.6,aa*.6,d)+.36*exp(-13.*max(d,0.));
      }
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        vec3 r=reflect(-v,n);
        float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
        vec3 c=mix(vec3(.002,.006,.021),vec3(.013,.044,.104),smoothstep(.18,1.,p.y));
        c+=vec3(.02,.15,.22)*edge;
        float sky=p.y+.125*p.x*p.x+.04*r.y;
        c+=vec3(.03,.05,.085)*smoothstep(.62,.70,sky);
        vec2 glint=(p-vec2(-.91,.72))*vec2(5.,17.);
        glint.y-=glint.x*.85;
        c+=.27*exp(-dot(glint,glint));
        vec2 q=p-gaze;
        vec2 e=vec2(abs(q.x)-.59,q.y-.105);
        float happy=mood.x,oh=mood.y;
        float blink=wink*step(0.,q.x);
        float bend=max(happy,blink)*(.105-3.2*e.x*e.x);
        vec2 rad=vec2(.14+.103*oh+.068*max(happy,blink),.32-.253*happy+.074*oh);
        rad.y*=mix(lid,.115,blink);
        float d=length(vec2(e.x,max(abs(e.y-bend)-max(0.,rad.y-rad.x),0.))*
                                   vec2(1.,max(1.,rad.x/rad.y)))-rad.x;
        vec2 m=p-gaze*.46;
        m.y+=.435+.055*oh;
        float x=clamp(m.x,-.236,.236);
        float smile=length(vec2(m.x-x,m.y+(.11-2.35*x*x)))-.042;
        float open=length(m*vec2(1.,1.4-.68*oh))-(.082+.128*talk+.049*oh);
        float mouth=mix(smile,open,max(oh,smoothstep(.04,.46,talk)));
        // A navy pupil appears only during the big startled double take.
        float pupil=length(e-vec2(.022,.026))-.117*oh;
        d=max(d,-pupil-(1.-smoothstep(.4,.9,oh)));
        c+=vec3(.014,.84,1.)*light(min(mouth,d));
        c+=vec3(.20,.5,.46)*smoothstep(.12,.24,e.y)*(1.-smoothstep(-.06,.02,d));
        vec2 cheek=vec2(abs(p.x)-.946,p.y+.29);
        c+=vec3(.014+.53*happy,.33,.45)*exp(-dot(cheek,cheek*vec2(44.,136.)));
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
  }));
  return {gaze,mood,lid,talk,wink};
}

function phones({joint,add},head){
  const ears=[];
  // Rounded leather crown follows an ellipse, with a padded underside and piping.
  function band(rx,ry,z,w,d){
    const rows=Array.from({length:31},(_,i)=>.16+i*(Math.PI-.32)/30);
    return loft(rows,(a,c,s)=>{
      const lift=w*power(c,.57);
      return [(rx+lift)*Math.cos(a),(ry+lift)*Math.sin(a),z-d*power(s,.57)];
    },16);
  }
  add(head,band(133,102,-6,7,24),rust,0,0,0,.17);
  add(head,band(135,109,-6,8,24),orange,0,0,0,.32);
  for(const s of [-1,1]){
    add(head,band(135,108,-6+23*s,2,1.8),tangerine);
    const ear=joint(head,'earcup',s*110,-3,-6);
    ears.push(ear);
    ear.rotation.y=s*1.43;
    add(ear,rounded(40,55,25,9,2),rust,0,46,19,.18);
    add(ear,rounded(36,44,22,8,2),orange,0,53,22);
    add(ear,rounded(24,5,4,2),tangerine,0,66,33);
    const layer=(profile,color,g=.52,emit=0,cue=0)=>
      add(ear,lathe(profile,36).rotateX(Math.PI/2),color,0,0,0,g,emit,cue);
    layer([[0,-8],[41,-8],[50,-3],[54,4],[54,10],[51,16],[41,19]],seal,.15);
    layer([[50,10],[52,13],[53,18],[53,28],[51,34],[45,39],[34,42],[0,42]],orange);
    layer([[47,36],[46,39],[42,42],[39,43],[36,42]],tangerine);
    layer([[39,41],[38,44],[35,46],[0,46]],rust);
    layer([[36,45],[34,47],[0,47]],navy);
    add(ear,ring(30,3.6,32),aqua,0,0,47,.35,.68,s);
    layer([[24,46],[24,48],[22,50],[0,51]],orange);
    add(ear,disc(13,2),tangerine,0,0,51);
    add(ear,disc(8,3),aqua,0,0,52,.27,.6,s);
  }
  return ears;
}

// A joined pair of eighth notes, cast in relief. Local +Z is towards the viewer.
export function notes({add},parent,x,y,z,k,color){
  for(const s of [-1,1]){
    add(parent,oval(5*k,3.9*k,1.5*k,12),color,x+k*s*7,y+k*(-8+s*1.6),z,.38,0,0,.32);
    add(parent,rounded(3*k,17*k,2*k,k),color,x+k*(s*7+3.5),y+k*(1+s*1.6),z);
  }
  add(parent,rounded(17*k,5*k,2*k,k),color,x+3.5*k,y+9*k,z,.48,0,0,.218);
}

export function helmet(kit,parent){
  const {joint,add}=kit;
  const head=joint(parent,'helmet',0,203,2);
  // Back casting, inset parting gasket, brow and visor. The shell is open at
  // the face so no underlying sphere can poke through the curved display.
  add(head,shell([[0,0,-101],[47,37,-98],[80,63,-89],[99,79,-76],
    [113,90,-56],[121,96,-32],[123,98,-13]]),yellow);
  add(head,shell([[123,98,-13],[122,97,-10],[123,98,-8]]),honey);
  add(head,shell([[123,98,-8],[123,98,11],[120,96,32],[114,90,53],
    [109,82,64,.70],[101,74,74,.65],[95,65,78,.65]]),yellow);
  add(head,bezel([[103,72,87],[108,75,100],[108,75,107],[106,73,112],
    [103,71,115],[99,68,115]]),yellow);
  add(head,bezel([[104,72,114],[102,70,116],[99,67,116]]),butter);
  add(head,bezel([[100,68,116],[98,66,117],[95,63,116],[94,62,114]]),seal,.0,0,0,.19);
  const back=joint(head,'acoustic vent',0,-4,-100);
  back.rotation.y=Math.PI;
  // Recessed service hatch and three pairs of curved exhaust slots.
  add(back,disc(25,5,32),honey,0,0,-1);
  add(back,disc(23,6,32),butter);
  add(back,disc(20,6,32),yellow,0,0,1);
  notes(kit,back,-2,0,5,1.06,rust);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=s*(55+9*i);
      add(back,rounded(5,28-5*i,5,2.4,2).rotateY(s*.26),honey,x,-6,-3-2.35*i,.34,0,0,-s*.14);
      add(back,rounded(3.5,23-5*i,4,1.7),navy,x,-6,-1.8-2.35*i,.18,0,0,-s*.14);
    }
    for(const v of [-1,1])add(back,disc(2.4,3,10),honey,s*33,v*30,-1.6);
  }
  const ears=phones(kit,head);
  const face=display(head);
  return {head,face,ears};
}
