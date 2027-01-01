import { InstancedMesh,Object3D } from 'three';
import { Clay,TAU,paint } from './craft.js';
import { V,ease } from './layout.js';
import { roofed } from './dragonfly.js';
import { react } from './reactions.js';
import { busy,ground,hang,onBridge,turnTo } from './trouble.js';

// Ice as big as their heads. They crouch under their caps and dare not move,
// until somebody holds a hand over them: whoever is under it walks on, so the
// hand is an umbrella to lead them across with. It stops by itself.
const COUNT=18,LONG=19,MOST=3;
const at=V();
export const hail={
  step(s,t,dt){
    const l=s.layout;
    if(t.mode==='wait'){
      if(!busy(s))return;
      t.dir=Math.sign(l.x-s.eye.x)||l.sign;t.next=.5;t.n=0;t.hits=0;t.hung=0;t.p=V(l.x,l.y+.7,l.depth/2);
      t.ice=Array.from({length:COUNT},(_,i)=>({p:V(),vel:V(),r:.011+.008*((i*.618)%1),live:0,age:0,rest:0,spin:0,axis:i*2.4}));
      turnTo(t,'fall');s.emit('gust',t.p);return;
    }
    const over=t.time>LONG||t.time>5&&!onBridge(s,-.1).length;
    for(const a of onBridge(s,-.02)){
      if(over){if(a.gag==='duck')a.gag=null;continue}
      if(t.time<.6)continue;
      const roof=roofed(s,a.p);
      if(roof){if(a.gag==='duck'){a.gag=null;if(!a.dry){a.dry=true;s.emit('hello',a.p,a.type)}}}
      else if(a.gag!=='duck'||s.clock>a.until-.25)react(a,'duck',s.clock,1.4);
    }
    if(!over&&t.time>t.next){
      const q=t.ice.find(q=>!q.live);
      if(q){
        t.n++;t.next=t.time+.2+.12*Math.sin(t.n*2.1);
        const folk=onBridge(s,-.05),a=t.n%5<3&&folk.length?folk[(t.n*7)%folk.length]:null;
        const r=x=>{const v=Math.sin(x*127.1)*43758.5;return v-Math.floor(v)};
        q.p.set(a?a.p.x+.03*(r(t.n)-.5):l.x+.5*(r(t.n)-.5),l.y+.95,a?a.p.z+.04*(r(t.n+9)-.5):l.sill+l.span*r(t.n+5));
        q.vel.set(0,-.5,0);q.live=1;q.age=0;q.rest=0;q.hit=false;
      }
    }
    let falling=0;
    for(const q of t.ice){
      if(!q.live)continue;
      q.age+=dt;const was=q.p.y;
      q.vel.y=Math.max(-1.25,q.vel.y-2.9*dt);q.p.addScaledVector(q.vel,dt);q.spin+=dt*(2+6*q.vel.length());
      // Off the back of a hand.
      for(const h of s.palms)if(h.seen&&!h.grip&&Math.abs(h.n.y)>.4&&q.vel.y<0&&was>h.p.y+.01&&q.p.y<h.p.y+.032+q.r&&Math.hypot(q.p.x-h.p.x,q.p.z-h.p.z)<.088){
        q.vel.set((q.p.x-h.p.x)*6+t.dir*.25,.52,(q.p.z-h.p.z)*5);q.hit=true;h.buzz?.(.28,26);s.emit('ting',q.p);
      }
      if(q.vel.y<0&&!q.hit){
        const a=onBridge(s,-.05).find(a=>Math.hypot(a.p.x-q.p.x,a.p.z-q.p.z)<.030+q.r&&q.p.y<a.p.y+a.cap+q.r&&q.p.y>a.p.y);
        if(a){
          q.hit=true;q.vel.set(t.dir*.22,.6,.2*Math.sin(t.n));a.squash=.9;s.emit('bop',a.p,a.type);
          // Most only get a bump. Every fourth one slips over the edge.
          if(++t.hits%4===0&&t.hung<MOST){t.hung++;hang(s,a,t.dir)}
        }
      }
      if(q.vel.y<0&&Math.abs(q.p.x-l.x)<.085&&ground(s,q.p.z,at)&&was>at.y&&q.p.y<at.y+q.r){
        q.p.y=at.y+q.r;q.vel.set(q.vel.x*.7+t.dir*.2,.42,q.vel.z*.7);s.emit('ting',q.p);
      }
      if(q.p.y<l.floor+q.r){
        q.p.y=l.floor+q.r;if(q.vel.y<-.3&&q.rest===0)s.emit('ting',q.p);
        q.vel.y*=-.4;if(Math.abs(q.vel.y)<.12)q.vel.y=0;q.vel.x*=.86;q.vel.z*=.86;q.rest+=dt;
      }
      if(q.rest>0)q.rest+=dt;
      if(q.rest>2.4||q.age>7)q.live=0;
      if(q.p.y>l.y)falling++;
    }
    if(over&&!falling&&t.time>5.5&&!t.ice.some(q=>q.live)){
      for(const a of s.folk)a.dry=false;
      turnTo(t,'done');
    }
  },
};
export function stones(root,u){
  const g=new Clay();
  g.grid(22,14,(a,v)=>{
    const e=a*TAU,b=v*Math.PI,x=Math.sin(b)*Math.sin(e),y=-Math.cos(b),z=Math.sin(b)*Math.cos(e);
    const r=1+.055*Math.sin(x*5+1)*Math.sin(y*6)+.05*Math.sin(z*5+y*3);g.vertex(x*r,y*r,z*r,0xcfe9f8,1);
  });
  const mat=paint(u,'','',`
    // Cloudy rings inside clear ice, like a real hailstone cut in half.
    vec3 nv=normalize(mat3(viewMatrix)*n);float facing=clamp(dot(nv,v),0.,1.);
    vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz,sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
    vec2 q=nv.xy+.10*sin(local.yz*9.);float deep=length(q-vec2(.06,-.05)),ring=.5+.5*sin(deep*21.);
    float core=smoothstep(.34,.10,deep),crack=smoothstep(.06,.0,abs(sin(atan(q.y,q.x)*2.5+deep*2.)*deep))*smoothstep(.25,.6,deep);
    c=mix(vec3(.10,.30,.48),vec3(.42,.70,.86),ring*.75);
    c=mix(c,vec3(.86,.95,1.),max(core,crack*.5))*(.70+.35*n.y)*mix(1.,.62,night);
    c+=vec3(.55,.75,.9)*pow(1.-facing,2.5)*.5+vec3(1.)*(pow(max(0.,dot(r,sun)),70.)*1.1+pow(max(0.,dot(r,sun)),9.)*.15);
  `);
  const geometry=g.mesh(root,mat).geometry;root.children.at(-1).removeFromParent();
  const ice=new InstancedMesh(geometry,mat,COUNT),o=new Object3D();ice.frustumCulled=false;ice.count=0;ice.visible=false;root.add(ice);
  return s=>{
    const t=s.trouble;ice.visible=t?.kind==='hail'&&!!t.ice&&t.mode!=='done'&&s.phase!=='celebrate';
    if(!ice.visible)return;
    ice.count=0;
    for(const q of t.ice){
      if(!q.live)continue;
      // On the real floor it melts away.
      const k=Math.min(ease(q.age*8),1-ease((q.rest-1.5)/.9));if(k<.01)continue;
      o.position.copy(q.p);o.scale.setScalar(q.r*k);o.rotation.set(q.spin,q.axis,q.spin*.4);o.updateMatrix();ice.setMatrixAt(ice.count++,o.matrix);
    }
    ice.instanceMatrix.needsUpdate=true;
  };
}
