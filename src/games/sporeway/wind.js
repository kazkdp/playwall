import { InstancedBufferAttribute,InstancedBufferGeometry,Mesh,ShaderMaterial,DoubleSide,Vector2,Vector3,Vector4 } from 'three';
import { Clay,paint } from './craft.js';
import { V,clamp,ease } from './layout.js';
import { react } from './reactions.js';
import { busy,onBridge,hang,float,sheltered,turnTo } from './trouble.js';

// A storm blows across the room from the player's side: first a few leaves,
// then two hard gusts. Some are left hanging from the far rim, face to the
// player, some float off. A hand held up beside the bridge is a windbreak.
const RISE=2.7,BLOW=6.8,gusts=[.55,3.9];
const swell=x=>ease(x/.5)*ease((2.3-x)/.9);
function strength(t){
  if(t.mode==='rise')return .34*ease(t.time/RISE);
  if(t.mode==='blow')return .34+.66*Math.max(...gusts.map(g=>swell(t.time-g+.35)));
  if(t.mode==='drop')return .34*(1-ease(t.time/1.7));
  return 0;
}
// Who goes this time: hanging, floating and floating again, spread out.
function pluck(s,t,second){
  const free=onBridge(s).filter(a=>!sheltered(s,a.p,t.dir)),taken=[];
  free.sort((a,b)=>Math.sin(a.seed*7)-Math.sin(b.seed*7));
  for(const a of free){
    if(taken.length>=(second?3:2)||taken.length>=free.length)break;
    const hanging=taken.length%2===(second?1:0);
    if(hanging&&s.folk.some(b=>b.mode==='hang'&&Math.abs(b.p.z-a.p.z)<.12))continue;
    taken.push(a);
    t.queue.push({a,at:t.time+.08+.34*taken.length,hanging});
  }
}
export const wind={
  step(s,t,dt){
    const l=s.layout;
    if(t.mode==='wait'){
      if(!busy(s))return;
      t.dir=Math.sign(l.x-s.eye.x)||l.sign;t.queue=[];t.gone=0;t.blown=0;
      turnTo(t,'rise');s.emit('gust',V(l.x,l.y+.1,l.depth/2));
      for(const a of onBridge(s,0))react(a,'brake',s.clock,.8,.5+.13*(a.id%5));
    }
    t.force=strength(t);
    t.blown+=dt*(.35+1.5*t.force);
    s.world.wind=Math.max(s.world.wind,t.force);
    t.shut=t.mode==='blow';
    s.track.sway.x=t.dir*t.force*(.013+.012*Math.sin(s.clock*3.1)+.004*Math.sin(s.clock*7.3));
    for(const a of s.folk){
      const out=a.mode==='walk'&&a.edge.a>=0&&a.edge!==s.track.exit;
      const safe=out&&!!sheltered(s,a.p,t.dir);
      const hold=out&&!safe&&t.force>.45;
      // Lean into it, feet planted.
      const roll=out&&!safe?t.dir*t.force*(.42+.07*Math.sin(s.clock*13+a.seed)):0;
      a.roll=(a.roll??0)+(roll-(a.roll??0))*Math.min(1,dt*7);
      if(hold&&a.gag!=='brace')react(a,'brace',s.clock,99);
      if(a.hold&&!hold&&a.gag==='brace')a.until=s.clock+.25;
      a.hold=hold;
    }
    if(t.mode==='rise'&&t.time>RISE)turnTo(t,'blow');
    else if(t.mode==='blow'){
      while(t.gone<gusts.length&&t.time>gusts[t.gone]){
        pluck(s,t,t.gone++);s.emit('gust',V(l.x,l.y+.1,l.depth/2));
      }
      for(const q of t.queue)if(!q.done&&t.time>q.at){
        q.done=true;
        // Time to put a hand there still counts.
        if(q.a.mode!=='walk'||q.a.edge===s.track.exit||sheltered(s,q.a.p,t.dir))continue;
        if(q.hanging)hang(s,q.a,t.dir);
        else float(s,q.a,t.dir*.42,.46,.16*Math.sin(q.a.seed*3));
      }
      if(t.time>BLOW)turnTo(t,'drop');
    }else if(t.mode==='drop'&&t.time>1.7){
      s.track.sway.x=0;t.force=0;turnTo(t,'after');
      for(const a of s.folk){a.hold=false;if(a.mode==='walk'&&a.gag!=='balance')react(a,'dust',s.clock,.6,.09*(a.id%5))}
    }else if(t.mode==='after'&&t.time>1&&!s.folk.some(a=>a.mode==='hang'||a.mode==='float'))turnTo(t,'done');
  },
};

// Leaves and long curls of air, flown entirely by the vertex shader.
const path=`
  attribute vec4 fly;
  uniform float blown,gale,way;
  uniform vec3 stage;
  uniform vec4 shield[2];
  // Around a hand held up against the wind.
  vec3 part_(vec3 q){
    for(int i=0;i<2;i++){
      vec2 d=q.yz-shield[i].yz;float r=length(d)+1e-4;
      float past=smoothstep(-.07,.02,(q.x-shield[i].x)*way)*smoothstep(.55,.2,(q.x-shield[i].x)*way);
      q.yz+=d/r*max(0.,.135-r)*past*shield[i].w;
    }
    return q;
  }
`;
const instanced=(geo,count)=>{
  const g=new InstancedBufferGeometry();g.index=geo.index;
  for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);
  const fly=new Float32Array(count*4);
  for(let i=0;i<count;i++){fly[i*4]=(i*.618)%1;fly[i*4+1]=(i*.414+.1)%1;fly[i*4+2]=(i*.7549)%1;fly[i*4+3]=i}
  g.setAttribute('fly',new InstancedBufferAttribute(fly,4));g.instanceCount=count;
  return g;
};
export function gale(root,u){
  const own={blown:{value:0},gale:{value:0},way:{value:1},stage:{value:new Vector3()},
    shield:{value:[new Vector4(),new Vector4()]}};
  const g=new Clay();
  // One cupped leaf, 30 mm, with a pale rib and a stalk.
  g.grid(8,9,(a,b)=>{
    const t=b,side=(a*2-1),w=.0085*Math.sin(Math.PI*Math.min(1,t*1.04))**.8*(1+.13*Math.cos(t*40)*Math.abs(side));
    const fold=Math.abs(side);
    g.vertex(side*w,.0055*fold*fold+.004*Math.sin(t*3),.030*(t-.5),fold<.2?0xf2e3a0:0xffffff,.8+.2*fold);
  },false);
  g.cord([V(0,.0005,-.015),V(.001,.001,-.019),V(.003,.002,-.024)],[.0007,.0006,.0004],0xa8743a,4);
  const leaf=paint({...u,...own},path,`
    float k=fract(fly.x+blown*(.42+.2*fly.y)),n0=fly.w*2.4;
    float big=smoothstep(0.,.12,k)*smoothstep(1.,.86,k)*smoothstep(.03,.2,gale-.45*fract(fly.w*.37));
    vec3 hue=fract(fly.w*.31)<.34?vec3(.62,.20,.03):fract(fly.w*.31)<.67?vec3(.78,.43,.05):vec3(.25,.42,.07);
    pigment*=hue;
    float a=clock*(5.+4.*fly.y)+n0,b=clock*(3.+3.*fly.z)+n0*1.7;
    mat2 ra=mat2(cos(a),sin(a),-sin(a),cos(a)),rb=mat2(cos(b),sin(b),-sin(b),cos(b));
    p.yz=ra*p.yz;n.yz=ra*n.yz;p.xy=rb*p.xy;n.xy=rb*n.xy;
    vec3 at=vec3(way*mix(-.62,.95,k),mix(-.2,.34,fly.y)+.05*sin(k*9.+n0)+.03*sin(clock*2.+n0),(fly.z-.5)*stage.z);
    at.xy+=stage.xy;at.z+=stage.z*.5;
    at=part_(at);
    p=p*big*(.75+.6*fract(fly.w*.71))+at;
  `,'c+=pigment*.16;');
  const leaves=new Mesh(instanced(g.geometry(),54),leaf);
  const strip=new Clay();
  strip.grid(1,90,(a,b)=>strip.raw(a*2-1,b,0,0,0,0),false);
  const air=new Mesh(instanced(strip.geometry(),11),new ShaderMaterial({
    uniforms:own,transparent:true,depthWrite:false,side:DoubleSide,
    vertexShader:`${path}
    varying vec2 at;varying float show;
    vec3 line(float s){
      float k=fract(fly.x+blown*.36)*1.75-s*.5,x=mix(-.7,1.05,k);
      // Each one turns a loop on its way, at its own spot.
      float c=clamp((k-.3-.35*fly.y)/.11,0.,1.),q=c*6.2831853,r=.045+.03*fly.z;
      vec3 p=vec3(x+r*sin(q),mix(-.16,.3,fly.y)+.022*sin(x*7.+fly.w)+r*(1.-cos(q)),(fly.z-.5)*stage.z*.9+.03*sin(x*4.+fly.w));
      p.x*=way;p.xy+=stage.xy;p.z+=stage.z*.5;
      return part_(p);
    }
    void main(){
      float s=position.y;
      vec3 p=line(s),d=line(s+.01)-p;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec3 w=normalize(cross(mv.xyz,mat3(modelViewMatrix)*d));
      mv.xyz+=w*position.x*.0042*sin(3.14159*s);
      at=vec2(position.x,s);
      float k=fract(fly.x+blown*.36)*1.75-s*.5;
      show=smoothstep(0.,.15,k)*smoothstep(1.,.8,k)*smoothstep(.05,.5,gale)*smoothstep(0.,.3,s)*smoothstep(1.,.8,s);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec2 at;varying float show;
    void main(){gl_FragColor=vec4(.93,.98,1.,.62*show*(1.-at.x*at.x));}`}));
  for(const m of [leaves,air]){m.frustumCulled=false;m.visible=false;root.add(m)}
  air.renderOrder=999;
  return s=>{
    const t=s.trouble,on=t?.kind==='wind'&&t.force>.01&&s.phase!=='celebrate';
    leaves.visible=air.visible=on;
    if(!on)return;
    const l=s.layout;
    own.blown.value=t.blown;own.gale.value=t.force;own.way.value=t.dir;own.stage.value.set(l.x,l.y,l.depth);
    for(const [i,h] of s.palms.entries()){
      const k=h.seen&&!h.grip?clamp((Math.abs(h.n.x)-.3)*5,0,1):0;
      own.shield.value[i].set(h.p.x,h.p.y,h.p.z,k);
    }
  };
}
// The crossing leans with the wind: a shader for everything it is made of,
// the same sum for feet (`place` in landing.js). Both banks hold still.
export const swayUniforms=()=>({swayLine:{value:new Vector4()},swayPush:{value:new Vector3()},swayFoot:{value:new Vector2(0,1)}});
// For things that stand on the floor: the same shader, held still.
export const steady=u=>({...u,...u.swayPush&&{swayPush:{value:new Vector3()}}});
const a0=V(),a1=V(),push=V();
export function bendBridge(s,root,u){
  const l=s.layout,e=root.matrixWorld;
  a0.set(l.x,l.y,l.sill).applyMatrix4(e);a1.set(l.x,l.y,l.depth-l.sill).applyMatrix4(e);
  push.set(s.track.sway.x,s.track.sway.y,0);
  const length=push.length();
  push.transformDirection(e).multiplyScalar(length);
  u.swayPush.value.copy(push);
  const d=a1.sub(a0),k=1/d.lengthSq();
  u.swayLine.value.set(d.x*k,d.y*k,d.z*k,-d.dot(a0)*k);
  u.swayFoot.value.set(a0.y+l.floor-l.y,1/(l.y-l.floor));
}
