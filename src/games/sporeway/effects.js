import { advice } from './boat.js';
import { vineHint } from './vine.js';
import { hintFor,slot } from './scales.js';
import { heart,turnLeft } from './wheels.js';
import { askew,sunk } from './stones.js';
import { zipHint } from './zip.js';
import { InstancedMesh,MeshBasicMaterial,PlaneGeometry,OctahedronGeometry,Object3D,Color,
  ShaderMaterial,DoubleSide,DynamicDrawUsage } from 'three';
import { V,ease } from './layout.js';
import { orientFeet,palmPoint } from './hands.js';
import { component,sockets,socketPoint } from './links.js';
import { compatible } from './track.js';

export function effects(root){
  const o=new Object3D(),color=new Color(),v=V();
  const sparks=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial(),260);
  const shade=new InstancedMesh(new PlaneGeometry(),new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,
    vertexShader:`varying vec2 p;
    void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
    void main(){gl_FragColor=vec4(.018,.009,.005,.48*(1.-smoothstep(.04,.5,length(p))));}`
  }),32);
  for(const mesh of [sparks,shade]){
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(DynamicDrawUsage);root.add(mesh);
  }
  // The passthrough hand cutout clears earlier transparent draws at 998.
  shade.renderOrder=999;
  const pool=Array.from({length:52},()=>({p:V(),vel:V(),life:0}));
  let index=0;
  function emit(name,p){
    if(name!=='visitor'&&name!=='snap'&&name!=='click'&&name!=='cheer'&&name!=='rustle'&&name!=='palm'&&name!=='saved') return;
    const count=name==='cheer'?44:name==='palm'?4:name==='saved'?16:name==='snap'?23:name==='click'?30:13;
    for(let i=0;i<count;i++){
      const q=pool[index++%pool.length];
      q.p.copy(p);q.life=.56+Math.random()*.38;
      q.vel.set(Math.random()-.5,Math.random()*.58+.13,Math.random()-.5).multiplyScalar(count>20?1:.58);
      if(name==='click'){
        // A flat ring bursts out of the joint, square to the bridge.
        const angle=i/count*Math.PI*2,speed=.5+.16*Math.random();
        q.vel.set(speed*Math.cos(angle),speed*Math.sin(angle)+.12,(Math.random()-.5)*.14);
      }
      if(name==='visitor'){
        q.p.y+=.058;q.vel.multiplyScalar(.52);q.vel.y+=.21;
      }
      q.star=name==='visitor';
      q.wood=name==='snap'||name==='rustle';
      q.bounced=false;
      if(q.wood){
        q.p.z+=(Math.random()-.5)*.32;
        q.vel.x*=1.3;q.p.y+=.012;
      }
      q.tint=q.star?(i%2?0xfff4ae:0xb3faff):q.wood?[0x78992b,0xe5a24c,0xfbd083,0xaac54d][i%4]:i%3?0xffc33a:0x8ec842;
    }
  }
  function dot(x,y,z,r,col,stretch=1){
    if(sparks.count>=260)return;
    o.position.set(x,y,z);o.scale.set(r,r*stretch,r);
    o.rotation.set(0,0,stretch>1?0:x*32);o.updateMatrix();
    sparks.setColorAt(sparks.count,color.set(col));sparks.setMatrixAt(sparks.count++,o.matrix);
  }
  function shadow(p,w,d,a,stretch=0){
    const h=a?.hand??a?.push;
    orientFeet(o,a,a?.yaw??0);
    o.position.copy(p);
    if(h && a.age<a.boardTime)palmPoint(h,a.px,a.pz,o.position);
    o.translateY(h?.0007:.0014);
    if(a && !h){
      o.position.z-=.014*stretch;
      d*=1+.88*stretch;
    }
    o.rotateX(-Math.PI/2);o.scale.set(w,d,1);o.updateMatrix();
    shade.setMatrixAt(shade.count++,o.matrix);
  }
  function update(s,dt,quality){
    const l=s.layout,t=s.world.time;
    const {dark,rain,amber}=s.world.light;
    sparks.count=shade.count=0;
    if(!s.fold)for(const q of pool)q.life=0;
    for(const a of s.folk) if((a.mode==='walk'||a.hand||a.push) && a.p.z<=l.depth)
      shadow(a.p,(a.hand||a.push)?.036:.049,.038,a,amber*(1-dark));
    for(const p of s.track.pieces) if(p.home && p.base.y<l.floor+.12 && s.clock>3.8)
      shadow(v.set(p.base.x,l.floor,p.base.z),.25,l.span+.12);
    // Whatever flies over throws its shadow, wide on the floor, small on the path.
    const over=s.trouble?.watch;
    if(over&&!s.trouble.clear){
      shadow(v.set(over.x,l.floor+.004,over.z),.62,.5);
      const near=ease(1-Math.abs(over.x-l.x)/.34);
      if(near>.05&&over.z>l.sill&&over.z<l.depth-l.sill)shadow(v.set(l.x,l.y+.006,over.z),.108,.05+.2*near);
    }
    for(const q of pool) if(q.life>0){
      q.life-=dt;q.vel.y-=dt*.83;q.p.addScaledVector(q.vel,dt);
      if(q.wood && !q.bounced && q.vel.y<0 && (q.p.y<=l.floor+.004 ||
        Math.abs(q.p.x-l.x)<.06 && Math.abs(q.p.y-l.y)<.008)){
        q.vel.y*=-.44;q.vel.x*=.78;q.bounced=true;
      }
      if(q.p.y>l.floor)dot(q.p.x,q.p.y,q.p.z,(q.star?.0025:q.wood?.005:.009)*ease(q.life*6),q.tint,q.star?1.95:.37);
    }
    if(s.phase==='crossing'){
      // Whoever needs a hand wears a ring of gold dots once it is calm.
      for(const a of s.folk)if((a.mode==='hang'||a.mode==='float')&&a.age>1.6&&s.trouble.force<.3)for(let i=0;i<6;i++){
        const q=i*Math.PI/3+t*2.2;
        dot(a.p.x+.052*Math.sin(q),a.p.y+.028,a.p.z+.052*Math.cos(q),.0034,i%3?0xffd336:0xfff3ae);
      }
      for(const h of s.palms){
        const a=h.passenger;
        if(!a?.drop)continue;
        for(let i=0;i<6;i++){
          const angle=i*Math.PI/3+t*2;
          dot(a.mark.x+.033*Math.sin(angle),a.mark.y+.004,a.mark.z+.033*Math.cos(angle),.003,0xffe26e);
        }
      }
      for(const p of s.track.pieces)if(p.focus>.09 && (p.home||p.held)){
        for(let j=0;j<8;j++){
          const angle=t*2.8+j*2.4;
          dot(p.pos.x+.068*Math.sin(angle),p.pos.y+.05+.026*Math.cos(angle*1.44),
            p.pos.z+Math.cos(angle)*.126,.0037*p.focus,0xffda75);
        }
      }
      const cue=s.track.next?.scene??s;
      const target=cue.track;
      for(const e of target.edges){
        if(e.linked||e.kind==='link'||e.piece||(e.kind==='hand'&&e.assist))continue;
        let active=false,near=false;
        for(const p of target.pieces) if(p.held && compatible(p,e)){active=true;if(p.near===e)near=true}
        if(!active && e.kind!=='hand' && s.clock<7) continue;
        for(let i=0;i<(near?18:active?10:4);i++){
          const p=i%2?e.start:e.end,a=t*2.7+i*2.4;
          dot(p.x+.049*Math.cos(a),p.y+.03+.022*Math.sin(i+t*4),p.z+.039*Math.sin(a),
            (near?.008:.0045)*(1+.33*Math.sin(a)),i%3?0xffd336:0xfff3ae);
        }
      }
      const hint=s.track.point;
      if(hint)for(let i=0;i<9;i++){
        const q=i*2.4+t*1.8,r=.038+.006*Math.sin(t*4+i);
        dot(hint.x+r*Math.sin(q),hint.y+.026+.008*Math.cos(q*2),hint.z+r*Math.cos(q),.004,i%2?0xffdf75:0xfff7c4);
      }
      const fern=target.fern;
      if(fern&&!fern.pinned&&s.clock>4){
        // Trace the pull from the curl all the way into the dish.
        const k=(t*.45)%1,q=ease(k*1.3);
        if(fern.rest>1){
          v.copy(fern.acorn.pos);v.lerp(fern.hold,q);
          dot(v.x,v.y+.05+.10*Math.sin(Math.PI*q)*(1-fern.near),v.z,.0075*ease((1-k)*5),0xffea75);
        }
        if(fern.near>.2)for(let i=0;i<14;i++){const q=i/14*Math.PI*2+t*3;dot(fern.hold.x+.05*Math.cos(q),fern.hold.y+.008,fern.hold.z+.05*Math.sin(q),.0045,i%3?0xffd336:0xfff3ae)}
      }
      const line=target.rope;
      if(line&&!line.hooked){
        // From the loop over to the bollard, which wears a ring of lights.
        const k=(t*.45)%1,q=ease(k*1.3),{post}=line;
        for(let i=0;i<14;i++){const q=i/14*Math.PI*2+t*(3+5*line.near);dot(post.x+.045*Math.cos(q),post.y+.012,post.z+.045*Math.sin(q),.0045,i%3?0xffd336:0xfff3ae)}
        if(line.idle>1&&s.clock>4){v.lerpVectors(line.ring,post,q);dot(v.x,v.y+.03+.16*Math.sin(Math.PI*q),v.z,.0075*ease((1-k)*5),0xffea75)}
      }
      const ferry=target.boat;
      if(ferry&&ferry.rest>1&&s.clock>4){
        // A nudge along the rope, only while the boat has somewhere to go.
        const way=advice(cue),k=(t*.5)%1,room=way>0?ferry.high-ferry.z:ferry.z-ferry.low;
        if(way){v.copy(ferry.knob);dot(v.x,v.y+.03,v.z+way*ease(k*1.3)*Math.min(.34,room),.0075*ease((1-k)*5),0xffea75)}
      }
      const bloom=target.wheels;
      if(bloom&&!bloom.closed&&s.clock>4){
        // Sweep the short way round from a golden petal to its place.
        const f=bloom.list.find(f=>!f.fixed),k=(t*.45)%1;
        if(f?.ready){
          // Down onto the button, then a ripple where it lands.
          const top=heart(f),q=ease(k*1.6);
          dot(f.c.x,top+.022+.10*(1-q),f.c.z,.0080*ease((1-k)*4),0xffea75);
          if(k>.6)for(let i=0;i<9;i++){const a=i/9*Math.PI*2,r=.022+.05*(k-.6);dot(f.c.x+r*Math.cos(a),top+.016,f.c.z+r*Math.sin(a),.004*(1-k)*2.5,0xffd336)}
        }else if(f&&f.rest>.8){
          const q=f.angle-(bloom.roll?0:f.bend*f.side)+turnLeft(f)*ease(k*1.3),r=f.reach*(bloom.roll?1.25:.86),up=r*Math.cos(q);
          dot(f.c.x+r*Math.sin(q),f.c.y+(bloom.roll?up:.035),f.c.z+(bloom.roll?0:up),.0075*ease((1-k)*5),0xffea75);
        }
      }
      const caps=target.stones;
      if(caps&&!caps.closed&&s.clock>3){
        // Straight up from the cap, then round its rim once it stands.
        const f=caps.list.find(f=>!f.fixed),k=(t*.45)%1,q=ease(k*1.3),y=f.c.y-sunk(f);
        if(f.ready){const a=f.angle-askew(f)*q,r=f.r*.84;for(const d of [0,Math.PI])dot(f.c.x+r*Math.sin(a+d),y+.030,f.c.z+r*Math.cos(a+d),.0075*ease((1-k)*5),0xffea75)}
        else if(f.rest>.8)dot(f.c.x,y+.045+(f.c.y-y+.02)*q,f.c.z,.0080*ease((1-k)*5),0xffea75);
      }
      const ribs=target.fan;
      if(ribs&&!ribs.fixed&&s.clock>3){
        // Along the arc from a handle down to its bank.
        const k=(t*.42)%1,e=ribs.angle.at(-1);
        if(ribs.rest>1)for(const d of [-1,1]){const now=e*ribs.open,q=now+(e-now)*ease(k*1.3),r=ribs.long.at(-1)+.03;dot(ribs.knob[0].x,ribs.hub.y+r*Math.cos(q),ribs.hub.z+d*r*Math.sin(q),.0078*ease((1-k)*5),0xffea75)}
      }
      const mat=target.winder;
      if(mat&&!mat.fixed&&mat.rest>1&&s.clock>3){
        // Round and round the shell, a short tail behind it.
        for(let i=0;i<7;i++){const a=mat.turn+t*3-i*.20;dot(mat.knob.x,mat.shell.y+.100*Math.cos(a),mat.shell.z+.100*Math.sin(a),.0078*(1-i/8),0xffea75)}
      }
      const seat=target.zip&&zipHint(target.zip);
      if(seat){const k=(t*.5)%1,q=ease(k*1.3)*.34;dot(seat.knob.x,seat.knob.y+.02,seat.knob.z+q,.0078*ease((1-k)*5),0xffea75)}
      const weights=target.scales;
      if(weights&&weights.rest>1.2&&s.clock>3){
        const need=hintFor(s),k=(t*.45)%1,q=ease(k*1.3),size=.0075*ease((1-k)*5);
        const nut=weights.nuts.find(n=>n.home);
        if(need==='nut'&&nut){v.lerpVectors(nut.pos,slot(weights,0,V()),q);dot(v.x,v.y+.05+.12*Math.sin(Math.PI*q),v.z,size,0xffea75)}
        if(need==='cup')dot(weights.knob.x,weights.knob.y-.03-.2*q,weights.knob.z,size,0xffea75);
      }
      for(const pea of target.vine?.list??[])if(s.clock>4){
        // Draw the arc that the boat should follow from where it hangs.
        const way=vineHint(cue,pea),k=(t*.45)%1;
        if(way){
          const q=pea.angle+(way*pea.limit-pea.angle)*ease(k*1.3);
          dot(pea.p.x+pea.inward*.09,pea.pivot.y-pea.length*Math.cos(q)+.02,pea.pivot.z+pea.length*Math.sin(q),.0075*ease((1-k)*5),0xffea75);
        }
      }
      const bridge=target.draw;
      if(bridge&&!bridge.closed&&s.clock>4){
        // From the next free loop down to the peg.
        const leaf=bridge.leaves.find(l=>!l.hooked),k=(t*.45)%1;
        for(let i=0;i<14;i++){const q=i/14*Math.PI*2+t*3;dot(bridge.peg.x+.042*Math.cos(q),bridge.peg.y+.03,bridge.peg.z+.042*Math.sin(q),.0045,i%3?0xffd336:0xfff3ae)}
        if(leaf&&!leaf.held){v.lerpVectors(leaf.ring,leaf.hook,ease(k*1.3));dot(v.x,v.y+.03,v.z,.0075*ease((1-k)*5),0xffea75)}
      }
      const chain=target.chain;
      if(chain&&!chain.closed){
        const ends=sockets(chain),held=chain.pieces.some(p=>p.held);
        const ring=(p,near)=>{
          const count=near?16:7,r=near?.03+.022*(1-chain.hum):.045;
          for(let i=0;i<count;i++){
            const q=i/count*Math.PI*2+t*(near?6:1.8);
            dot(p.x+r*Math.cos(q),p.y-.042+r*Math.sin(q),p.z,near?.0052:.0036,i%3?0xffd336:0xfff3ae);
          }
        };
        for(const q of ends)ring(socketPoint(q.to),q===chain.lean||chain.lean?.to===q.to);
        if(chain.joined){
          // Everything is hooked up. Only the cord is left to pull.
          const {cord}=chain,k=(t*.6)%1;
          if(!cord.held)dot(cord.pos.x,cord.pos.y-.07-.15*ease(k*1.3),cord.pos.z,.0080*ease((1-k)*5),0xffea75);
          for(let i=0;i<12;i++){const q=i/12*Math.PI*2+t*3;dot(cord.pos.x+.036*Math.cos(q),cord.pos.y-.05,cord.pos.z+.036*Math.sin(q),.0040,i%3?0xffd336:0xfff3ae)}
        }else if(!held&&s.clock>4){
          // Show one next move: a waiting piece, or the end still in the gap.
          const root=chain.near.link,parts=root&&component(root.p);
          const tail=parts?.at(-1),open=tail?tail.x[tail.flip?0:tail.x.length-1]:chain.near.p;
          const p=chain.pieces.find(p=>p.home);
          const k=(t*.55)%1;
          v.lerpVectors(p?p.pos:open,p?open:chain.far.p,ease(k*1.3));
          dot(v.x,v.y+.05+.09*Math.sin(Math.PI*Math.min(1,k*1.3)),v.z,.0075*ease((1-k)*5),0xffea75);
          ring(p?open:chain.far.p,false);
        }
      }
      if(s.clock>6)for(const p of s.track.pieces)if(p.home){
        const k=(t*.46)%1;
        const dest=p.design;
        v.lerpVectors(p.pos,k<.5?dest.start:dest.end,ease((k*2)%1));
        dot(v.x,v.y+.076,v.z,.006,0xffea75);
        break;
      }
    }
    // Leave the socket lights legible through the ocean's evening light.
    const motes=s.world.map===0||s.world.map===5?16:42;
    for(let i=0;i<motes*quality;i++){
      const q=t*.58+i*2.4,x=l.x+.26*Math.sin(q)+s.world.wind*.062*Math.sin(q*.86),z=l.sill+l.span*((i*.618)%1);
      const y=l.y+.117+.211*Math.sin(t*.35+i);
      dot(x,y,z,(.0017+.0018*dark)*(.61+.38*Math.sin(q*5))*(1-rain),
        dark>.55&&s.world.map===2?0x86fff0:amber>.64?0xffad49:0xffea8b);
    }
    for(let i=0;i<56*quality && rain>.01;i++){
      const y=l.y+.68-((i*.57+t*1.15)%1.05);
      const x=l.x+.42*Math.sin(i*2.1)+(.045+.09*s.world.wind)*(l.y-y);
      dot(x,y,l.sill+l.span*((i*.618)%1),.00155*rain,0xa7d0f4,9);
    }
    sparks.instanceMatrix.needsUpdate=true;
    if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true;
    shade.instanceMatrix.needsUpdate=true;
  }
  return {emit,update};
}
