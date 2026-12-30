import { Clay,paint,TAU } from './craft.js';
import { V,ease } from './layout.js';

const {sin,cos,PI}=Math;

// A single mesh in millimetres. Each radial fan starts at the thorax.
// Its two coordinates describe distance to the margin and vein number.
function wings(g,rear,side){
  g.tag=rear?2:1;
  g.grid(32,5,(u,v)=>{
    const a=rear?-.18-1.24*u:1.28-1.53*u;
    const scallop=Math.sin(7*PI*u)**2;
    const edge=rear?35+5*sin(u*PI)-2.8*scallop+8*Math.exp(-(((u-.73)*19)**2)):
      31+24*sin(PI*(u**.68))-.95*scallop;
    const r=edge*v*(.29+.71*sin(PI*u)**.24);
    g.vertex(side*(2+r*cos(a)),(rear?-.8:.35)+v*(1.3*sin(PI*u)-v*1.8),
      (rear?-2:3)+r*sin(a),0xffffff);
    g.colors[g.colors.length-3]=u;g.colors[g.colors.length-2]=v;
  },false);
}

function insect(parent,u){
  const g=new Clay();
  const ink=0x2c1a21;
  g.bean(0,0,-6,2.2,2.1,11,ink,8,6);
  g.bean(0,.55,3,3.15,3,6,0x633527,9,6);
  g.bean(0,1,9,2.5,2.6,2.5,ink,8,6);
  for(const side of [-1,1]){
    const tip=V(6.5*side,8,19);
    g.cord([V(side,2,9),V(4*side,5.1,14),tip],[.33,.24,.28],ink,4);
    g.bean(tip.x,tip.y,tip.z,.57,.6,.86,0xffc467,5,4);
    g.bean(side*1.92,1.2,9.6,1,1.45,1.1,0x171827,6,5);
    for(let j=-1;j<=1;j++){
      g.cord([V(side,-1,3+j*3),V(4*side,-.7,3+j*5),V(side*6,-5,3+j*8)],
        [.41,.25,.18],ink,4);
    }
  }
  for(const side of [-1,1]){
    wings(g,true,side);wings(g,false,side);
  }
  const beat={value:0},flex={value:0};
  const material=paint({...u,beat,flex},'uniform float beat,flex;',`
    if(part>.5){
      float s=sign(p.x);
      float angle=beat-flex*(.13*color.y+(part>1.5?.095:0.));
      float c=cos(angle),f=sin(angle);
      vec2 wing=vec2(abs(p.x)-2.,p.y);
      p.x=s*(2.+dot(wing,vec2(c,-f)));
      p.y=dot(wing,vec2(f,c));
      n.xy=mat2(c,s*f,-s*f,c)*n.xy;
    }
  `,`
    if(id>.5){
      float v=pigment.y;
      float sectors=pigment.x*7.+.17*sin(5.*v+pigment.x*6.);
      float cell=abs(fract(sectors)-.5);
      float margin=v+.085*cell+.081*pow(abs(2.*pigment.x-1.),4.);
      vec3 ink=vec3(.022,.012,.029);
      vec3 amber=mix(vec3(.84,.113,.006),vec3(1.,.58,.063),smoothstep(.11,.77,v));
      float vein=smoothstep(.44,.49,cell)*smoothstep(.08,.5,v);
      c=mix(amber,ink,max(vein*.83,smoothstep(.775,.852,margin)));
      float spot=length(vec2(cell*3.9,(v-.877)*24.));
      vec3 mark=id>1.5?vec3(.16,.63,.8):vec3(1.,.89,.58);
      c=mix(c,mark,1.-smoothstep(.55,.93,spot));
      c=mix(ink,c,smoothstep(.07,.28,v));
      c*=.71+.45*abs(n.y);
      c+=vec3(.22,.096,.012)*rim;
      c*=mix(vec3(1.),vec3(.56,.65,.84),night);
    }
  `);
  const mesh=g.mesh(parent,material);
  mesh.name='Clover butterfly';
  return {mesh,beat,flex};
}

// The two perches are the actual animated leaf centres, in room space.
// Fly on the opposite side of the room to the loose wood and the queue.
export function butterfly(parent,l,u,perches){
  const [from,to]=perches.map(p=>p.contact);
  const {mesh,beat,flex}=insect(parent,u);
  const point=V(),ahead=V();
  function arc(p,t,a,b,dir,variant){
    const lift=sin(PI*t),sweep=TAU*t+variant;
    p.lerpVectors(a,b,ease(t));
    p.x+=l.sign*lift*(.155+.103*sin(sweep*1.4)+.042*sin(3*sweep));
    p.y+=lift*(Math.min(.87,l.y-l.floor-.1)+.086*sin(2*sweep)+.048*cos(4*sweep));
    p.z+=dir*lift*lift*Math.min(.058,.028*l.depth)*sin(2.5*sweep);
  }
  return (s,active,veil)=>{
    for(const plant of perches)plant.rest.value=0;
    const time=s.world.time;
    mesh.visible=active && time>1 && veil<1;
    if(!mesh.visible)return;
    const lap=Math.floor(time/18),phase=time%18,dir=lap%2?-1:1;
    const t=(phase-7.35)/5.65,progress=Math.max(0,Math.min(1,t));
    const flying=ease((t+.065)*11)*ease((1.055-t)*11);
    const a=dir>0?from:to,b=dir>0?to:from;
    const variant=lap*2.347;
    arc(point,progress,a,b,dir,variant);
    arc(ahead,progress+.001,a,b,dir,variant);
    const clearance=ease((point.distanceTo(s.eye)-.32)/.21);
    const size=clearance*ease((time-1)*1.6)*(1-veil);
    mesh.visible=size>.005;
    if(!mesh.visible)return;
    for(const plant of perches)plant.rest.value=size*(1-ease(point.distanceTo(plant.contact)/.079));
    const wingTime=time*TAU*5.35+.82*sin(time*6.7)+.22*sin(time*9.2);
    const glide=.5+.5*sin(7.4*time);
    const stroke=sin(wingTime);
    beat.value=(1-flying)*(.98+.39*sin(time*2.18))+
      flying*(.54+(.46+.41*glide)*stroke);
    flex.value=flying*cos(wingTime);
    mesh.scale.setScalar(.001*size);
    mesh.position.copy(point);
    mesh.position.y+=.006+.006*glide*stroke*flying;
    // Bank along the horizontal tangent. Turn on the leaf between visits
    // without a half-turn at the wrap of the clock.
    const turn=lap*PI+PI*ease((phase-14)/2.9);
    const yaw=Math.atan2(dir*(ahead.x-point.x),Math.max(.00052*l.depth,dir*(ahead.z-point.z)));
    const course=ease(t*8)*ease((1-t)*8);
    mesh.rotation.set(-.26*course*cos(PI*t),turn+yaw*course,
      .34*course*sin(progress*13+variant),'YXZ');
  };
}
