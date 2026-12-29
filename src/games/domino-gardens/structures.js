import { paint, spectrum, random } from './settings.js';

const tau = Math.PI*2;
const {sin,cos,atan2,hypot}=Math;

// Equal arc intervals, including both ends. Paths are in pitch units here.
export function sample(points, step=1) {
  const lengths=[0];
  for(let i=1;i<points.length;i++) {
    const [x,z]=points[i], [a,b]=points[i-1];
    lengths.push(lengths[i-1]+hypot(x-a,z-b));
  }
  const length=lengths.at(-1), n=Math.max(1,Math.round(length/step)), result=[];
  for(let i=0,j=1;i<=n;i++) {
    const d=length*i/n;
    while(j<points.length-1 && lengths[j]<d) j++;
    const u=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
    result.push(points[j-1].map((x,k)=>x+(points[j][k]-x)*u));
  }
  return result;
}

// Edges are reversible. A rocker transfers an impulse across a corner or fork.
// Local +Z is the plug at the perimeter, Y is measured up from the floor.
export function shape(kind, seed, compact=false, crossing=false) {
  const rng=random(seed), tiles=[], parts=[], flip=rng()>.5?1:-1;
  let port, radius, maxY=0;
  function tile(x,z,y,yaw,birth,color=paint[kind],extra={}) {
    const t={x,z,y,yaw,birth,color,h:1.86,w:.9,d:.36,edges:[],...extra,id:tiles.length};
    tiles.push(t);
    maxY=Math.max(maxY,y+t.h);
    return t;
  }
  function link(a,b,delay=0) {
    a.edges.push({to:b.id,delay}); b.edges.push({to:a.id,delay});
  }
  function part(x,y,z,w,h,d,yaw,birth,color=paint.maple,type='wood',tilt=0,extra={}) {
    parts.push({x,y,z,w,h,d,yaw,birth,color,type,tilt,...extra});
    maxY=Math.max(maxY,y+h/2+Math.abs(sin(tilt))*d/2);
  }
  function run(points, start=0, interval=.018, color=paint[kind], parent=null) {
    let last=parent;
    for(let i=0;i<points.length;i++){
      const [x,z,y=0]=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(points.length-1,i+1)];
      const t=tile(x,z,y,atan2(b[0]-a[0],b[1]-a[1]),start+i*interval,typeof color==='function'?color(i):color);
      if(last) link(last,t);
      last=t;
    }
    return last;
  }
  function stem(z, end, color=paint[kind]){
    port=tile(0,z,0,Math.PI,0,color);
    return run(Array.from({length:z-end},(_,i)=>[0,z-i-1]),.02,.02,color,port);
  }

  if(kind==='spiral'){
    const turns=compact?1.6:2.45+rng()*.64, outer=1.65+turns*2.22;
    const curve=Array.from({length:361},(_,i)=>{
      const a=turns*tau*i/360, r=outer-2.22*a/tau;
      return [flip*r*sin(a),r*cos(a)];
    });
    const end=run(sample(curve),0,.014,i=>i%12===0?0xff4b39:paint.spiral);
    port=tiles[0]; port.rocker=true; end.bell=true;
    radius=outer+1;
  }
  if(kind==='bridge'){
    const n=compact?8:10+Math.floor(rng()*2), peak=compact?3.6:4.25+rng()*.45;
    // Keep the centre open under the two timber arch ribs. No slab across the tunnel.
    const level=z=>peak*(1-Math.pow(Math.abs(z)/n,1.55));
    const path=[];
    for(let z=n;z>=-n;z--){
      const y=level(z), time=(n-z)*.029;
      path.push([0,z,y]);
      if(!y)continue;
      part(0,y-.16,z,2.5,.32,1,0,time,z%2?paint.maple:0xf3b871);
      const low=level(Math.abs(z)+1);
      if(y-low>.32) part(0,(y+low-.32)/2,z,2.25,y-low-.32,.95,0,time,paint.honey);
      for(const side of [-1,1]){
        const x=side*.94;
        const bottom=Math.abs(z)>=n-2?0:Math.max(0,y-.87);
        part(x,(bottom+y-.29)/2,z,.4,y-.29-bottom,1.04,0,time,paint.oak);
        if(Math.abs(z)===n-3||Math.abs(z)===n-1)
          part(x,(y-.29)/2,z,.52,y-.29,.68,0,time,paint.honey);
        if(z%2===0) part(x,y+.026,z,.16,.065,.16,0,time,paint.gold,'brass');
      }
    }
    run(path,.23,.032); port=tiles[0]; port.rocker=true;
    // A second, continuous floor run actually passes under the blue run.
    const bend=[[1,n+.22],[2,n],[3,n-.8],[3.6,n-2],[3.6,2],[3.4,1],[2.6,.25],[1.7,0],[-4,0]];
    if(!crossing)run(sample(bend),.15,.025,paint.root,port).bell=true;
    radius=n+1.55;
  }
  if(kind==='helix'){
    const r=compact?3.55:4.8+rng()*.52, turns=compact?1.65:2.45+rng()*.37;
    const n=Math.round(tau*r*turns), rise=.235, top=n*rise;
    const end=tau*turns*flip;
    part(0,(top+1)/2,0,1.58,top+1,1.58,0,0,paint.honey,'post');
    for(const y of [.19,top+.92])part(0,y,0,1.94,.38,1.94,0,.03,paint.gold,'brass');
    const points=[];
    for(let i=0;i<=n;i++){
      const a=end*i/n, y=i*rise, t=i*.023;
      points.push([r*sin(a),r*cos(a),y]);
      if(i) {
        const mid=(r+1.62)*.5;
        part(mid*sin(a),y-.113,mid*cos(a),1.035,.226,r+.64,a,t,
          i%3===0?0xf3b36e:paint.maple,'step');
        if(i%5===0)part(1.05*sin(a),y+.04,1.05*cos(a),.24,.105,.24,a,t,paint.gold,'brass');
      }
    }
    const summit=run(points,.2,.023,i=>Math.floor(i/7)%2?0xbf78f2:0x7a2bd0);
    port=tiles[0]; port.rocker=true; summit.bell=true;
    const foot=tile(0,r+1.1,0,0,.13,0x8534d3);
    link(foot,port);port=foot;
    // A brass striker at the summit releases a captive marble down an outboard guide.
    const rr=r+2.04, x=sin(end)*rr, z=cos(end)*rr;
    for(const side of [-1,1])part(x+cos(end)*side*.35,top/2,z-sin(end)*side*.35,.14,top+.1,.14,end,.35,paint.honey,'post');
    for(const side of [-1,1]){
      const a=rr-.53;
      part(a*sin(end)+side*.51*cos(end),top-.13,a*cos(end)-side*.51*sin(end),.15,.26,1.96,end,n*.023,paint.honey);
    }
    part(x,top+.43,z,.69,.69,.69,0,n*.023+.14,0xff4947,'marble',0,{driver:summit.id,travel:top-1.8});
    const tail=tile(x,z,0,end,.5,0x7f22d9);
    link(summit,tail,.52);
    // Return from the tail uses the sliding counterweight in reverse.
    radius=rr+1;
  }
  if(kind==='wall'||kind==='pyramid'){
    const wall=kind==='wall', rows=compact?4:wall?6:7, half=compact?3:wall?6:rows-1;
    const start=half+1;
    const entry=stem(start,1);
    let lower=[];
    for(let j=0;j<rows;j++){
      const row=[], count=wall?half*2+1:(half-j)*2+1;
      const offset=wall&&j%2?.37:0;
      for(let k=0;k<count;k++){
        const col=k-(count-1)/2, x=col*1.02+offset;
        const pattern=wall&&(Math.abs(col)+(Math.abs(j-2))===2);
        const t=tile(x,0,j*1.86,0,.16+j*.145+Math.abs(col)*.028,
          pattern?0xffcd42:wall?(j%2?0xff771d:paint.wall):(j%2?0xffd122:paint.pyramid),
          {stack:true,row:j,col,w:.99,d:.69});
        if(k)link(row[k-1],t,.049);
        if(j){
          const under=lower.filter(b=>Math.abs(b.x-x)<.98);
          t.supports=under.map(b=>b.id);
          for(const b of under)link(b,t,.036);
        }else if(!col)link(entry,t);
        row.push(t);
      }
      lower=row;
    }
    radius=start+1;
  }
  if(kind==='tree'){
    const fork=stem(7,3);
    const size=compact?3:4;
    for(const sign of [-1,1]){
      const path=sample([[sign*.8,2.15],[sign*2,.5],[sign*2.2,-1]]);
      const bud=run(path,.14,.045,0x58bf39,fork);
      for(const s of [-1,1]){
        const twig=[];
        for(let i=1;i<=size;i++){
          const a=s>0?.81+i*.06:-.42+i*.04;
          twig.push([sign*(2.2+i*sin(a)),-1-i*cos(a)*.98]);
        }
        run(sample(twig),.42,.045,s>0?0xa3d935:0x10ae76,bud);
      }
    }
    radius=8;
  }
  if(kind==='fan'){
    const fork=stem(8,5);
    // Three visible diverters let seven spokes separate without sharing space.
    for(const s of [-1,0,1]){
      const hub=run([[s*.98,s?4.9:4],[s*2,s?4.6:3],[s*3,s?4:2]],.12,.035,paint.gold,fork);
      for(let j=-1;j<=1;j++){
        if(s&&j===s)continue;
        const a=s ? s*1.13+j*.77 : j*.61, n=(compact?4:6)+(s?0:1);
        const first=tiles.length;
        const index=s<0?j:s>0?6+j:3+j;
        run(Array.from({length:n},(_,i)=>[hub.x+sin(a)*(i+1.35),hub.z-cos(a)*(i+1.35)]),
          .26+index*.03,.038,spectrum[index],hub);
        tiles[first].w=.64;
      }
    }
    radius=10;
  }
  if(!port)throw new Error('Unknown seed '+kind);
  return {kind,tiles,parts,port:port.id,radius,maxY,compact};
}
