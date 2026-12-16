import { mix } from './valley-mesh.js';

const { sin,cos,PI,abs,max,min }=Math;

export function buildWoodland(b,l) {
  const {ground,path,spring,bank,width,centre,water,scale,h,w,depth}=l;
  const {rand,start,grid,vertex,pole,mound}=b;
  const tuft=[], roots=[];
  function leaves(p,size,tile,angle) {
    tuft.push({p,size,tile,angle});
  }
  // Sample more densely near the glass and along the two banks. The final
  // strips continue past both windows for someone peering across the sill.
  start('Meadow');
  grid(96,44,(u,v)=>{
    const d=.19+5.11*v**1.34;
    const t=2*u-1;
    const x=t*(w*.67*l.spread(d)+Math.abs(t)**18*6);
    const y=ground(x,d);
    const trail=abs(x-path(d))/width(d);
    const grass=sin(22*x+6*d)+cos(13*d-x*7);
    const nearPond=abs(x-spring(d))<bank(d)+width(d)*.14;
    const colour=nearPond && y<water+.018 ? 0x499988 :
      trail<.085 && d<depth ? 0xc49154 : grass>.32 ? 0x9aa934 : grass<-.81 ? 0x458340 : 0x809c32;
    vertex([x,y,-d],colour,.79+.27*rand()+.19*grass);
  });

  start('Garden walk');
  // Flat flagstones and a low split fence. Keep a gap below the front step.
  for(let j=0;j<31;j++) {
    const d=mix(.24,depth-.085*scale,j/30);
    for(let i=-1;i<=1;i++) {
      const x=path(d)+i*.062*width(d), z=d+.017*rand();
      const y=ground(x,z);
      mound([x,y+.003,-z],.042*width(d),.011,.05+.012*rand(),
        [0xffcf7e,0xc79158,0xe3bb84,0xdb9d69][Math.floor(rand()*4)],5);
    }
  }
  let last;
  for(const d of [.38,.68,1.02,1.38,1.73,2.08]) {
    const x=path(d)-.155*width(d), y=ground(x,d);
    const post=[x,y,-d], top=[x-.014,y+.27*scale,-d];
    pole(post,top,.024*scale,.020*scale,0x773524);
    mound(top,.026*scale,.026*scale,.026*scale,0xf4b956,5);
    if(last) for (const k of [.1,.21]) {
      pole([last[0],last[1]+k*scale,last[2]],[x,y+k*scale,-d],.017*scale,.017*scale,0xb0612c,5);
    }
    last=post;
  }

  start('Stepping rocks');
  for(let i=0;i<38;i++) {
    const side=i%2 ? 1:-1;
    const d=.32+2.14*rand(),x=spring(d)+side*bank(d)*(.71+.48*rand());
    const r=(.047+.083*rand())*scale;
    const y=max(water-.024,ground(x,d));
    mound([x,y,-d],r*1.4,r,r*1.1,i%3?0x597878:0x757669);
    if(i%3===0 && y>water) leaves([x,y+r*1.15,-d],r*2.6,2,side*.5);
  }
  start('Old trees');
  function oak(side,d,offset,size,lean) {
    const x=side*centre(d)+offset*width(d),y=ground(x,d);
    roots.push({x,d,radius:.18*size});
    const at=(u,v,z=0)=>[x+size*u+lean*v,y+size*v,-d+size*z];
    const knots=[at(0,-.025),at(.022,.26),at(-.024,.50),at(0,.79),at(.035,1.06)];
    for(let j=0;j<4;j++) {
      pole(knots[j],knots[j+1],size*[.109,.067,.057,.043][j],size*[.067,.057,.043,.021][j],0x693f27,8);
      // Seat each root on the slope at its own end. Stop short of the
      // flagstones even when the angular width of a window is small.
      const a=j*PI*.5;
      const root=at(.122*cos(a),0,.091*sin(a));
      const reach=min(.122*size,.19*width(d));
      root[0]=x+reach*cos(a);
      root[1]=ground(root[0],-root[2])-.034*size;
      pole(at(.014,.17),root,size*.061,size*.018,0x68432c);
    }
    for(let i=0;i<8;i++) {
      const dx=(i%2?1:-1)*(.13+.161*rand());
      const end=at(dx,.81+.28*rand(),.26*rand()-.13);
      const elbow=at(dx*.58,.68+.21*rand(),.11*rand()-.055);
      pole(knots[2+i%2],elbow,.036*size,.023*size,0x74402c);
      pole(elbow,end,.023*size,.01*size,0x694328);
      const r=(.107+.088*rand())*size;
      mound(end,r,r*.74,r*.84,[0x39763c,0x85aa28,0xaebb37,0x297448][i%4],7,.024);
      leaves([end[0],end[1]-.34*r,end[2]+.63*r],1.68*r,i%3?0:2,dx*2);
    }
  }
  oak(-1,1.09,-.343,h*1.19+.38*scale,-.06*scale);
  oak(-1,1.87,.437,h*1.35+.49*scale,.17*scale);
  oak(1,1.12,.492,h*1.24+.46*scale,.09*scale);
  oak(1,2.0,-.48,h*1.39+.35*scale,-.19*scale);
  oak(-1,3.0,-.48,h*1.55,-.19*scale);

  start('Wild mushrooms');
  for(let j=0;j<11;j++) {
    const d=.34+rand()*1.47;
    const x=path(d)+(j%2?1:-1)*(.148+.141*rand())*width(d);
    const y=ground(x,d),r=scale*(.02+.039*rand());
    pole([x,y-.005,-d],[x,y+1.45*r,-d],r*.28,r*.19,0xffdda1,5);
    mound([x,y+1.36*r,-d],r,r*.71,r,j%3?0xe63420:0xff9222,6);
    for(const sign of [-1,1]) mound([x+sign*.32*r,y+1.72*r,-d+.59*r],.155*r,.14*r,.16*r,0xffecaf,4);
  }
  // Crossed cutouts supply fine foliage over the solid trees and banks.
  for(let i=0;i<134;i++) {
    const d=.27+rand()*2.54;
    const x=i%2 ? path(d)+(i%4===1?1:-1)*width(d)*(.182+rand()*.38) :
      spring(d)+(i%4===0?1:-1)*(bank(d)+rand()*.22*width(d));
    let size=min(.4*scale,.285*width(d))*(.33+.67*rand());
    // Keep the serving sill visible down the left side of the path.
    // Lower the plants on this sightline, leaving full height at the edges.
    if(x<0 && d>1.1) {
      const offset=(x+centre(d))/width(d);
      const verge=max(0,1-abs(offset+.16)/.19);
      size*=1-.68*verge;
    }
    leaves([x,ground(x,d)+size*.39,-d],size,i%5===2?3:i%7===0?1:i%6===0?0:2,rand()-.5);
  }
  // Sink small pebbles into the margins of the flagstones. Share the
  // bank material so these survive the switch to the baked valley.
  start('Path margins','shore');
  for(let i=0;i<26;i++) {
    const d=.32+2.08*rand(), side=i%2 ? 1 : -1;
    const x=path(d)+side*width(d)*(.112+rand()*.033);
    for(let k=0;k<3;k++) {
      const r=(.008+.014*rand())*scale, px=x+r*(k-1)*1.8;
      mound([px,ground(px,d)-.003,-d],r*1.3,.72*r,r,k===1?0x987953:0xb89d75,5);
    }
  }
  start('Canopy and verge','leaves');
  for(const {p,size,tile,angle} of tuft) for(const yaw of [-.59,.76]) {
    grid(1,2,(u,v)=>{
      const a=size*((u-.5)*cos(angle)-(v-.16)*sin(angle));
      const b=size*((v-.16)*cos(angle)+(u-.5)*sin(angle)-.34);
      vertex([p[0]+a*cos(yaw),p[1]+b,min(-.158,p[2]+a*sin(yaw))],
        0xfff9df,.38+.73*v,(tile%2+.018+.964*u)*.5,(1-Math.floor(tile/2)+.018+.964*v)*.5);
    });
  }
  return roots;
}
