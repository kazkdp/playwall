// All coordinates, including the SDK's filtered fingertips, are stage-local.
// Capture the player's position once on entry. Never make a moving head
// chase a moving target. Five adventures fit in a shallow two-row arc.
export function layout(n,eye,floor){
  const child=Math.min(1,Math.max(0,(eye.y-floor-.8)/.8));
  const distance=Math.min(.445+.079*child,Math.max(.33,eye.z-.06));
  const r=distance*(n===1?.301:n===2?.226:.162);
  const cells=[];
  for(let i=0;i<n;i++){
    const top=n>3?Math.ceil(n/2):n;
    const row=i<top?0:1,count=row?n-top:top;
    const col=i-(row?top:0)-(count-1)/2;
    const angle=col*r*2.68/distance;
    cells.push({x:eye.x+distance*Math.sin(angle),y:eye.y-distance*.225+(n>3?(row?-1:1)*r*1.48:0),
      z:eye.z-distance*Math.cos(angle),r,angle});
  }
  return cells;
}

// Select on a fresh approach, never on the hand that was already there
// when the wall opened. Ignore lost tracking, including the return frame.
export function selector(){
  const samples=new Map();
  function scan(cells,touches,hands,dt,armed){
    let best=Infinity,choice=-1;
    for(const p of samples.values())p.seen=false;
    function check(id,x,y,z,pad){
      if(!Number.isFinite(x+y+z))return;
      let p=samples.get(id);
      if(!p){p={x,y,z,ready:false};samples.set(id,p);}
      p.seen=true;
      const dx=x-p.x,dy=y-p.y,dz=z-p.z,len=dx*dx+dy*dy+dz*dz;
      const linked=dt>0&&dt<.25&&len<.35**2;
      let outside=true;
      for(const [i,c] of cells.entries()){
        const r=c.r+pad,a=p.x-c.x,b=p.y-c.y,d=p.z-c.z;
        const along=Math.max(0,Math.min(1,-(a*dx+b*dy+d*dz)/(len||1)));
        const near=Math.hypot(a+along*dx,b+along*dy,d+along*dz);
        const now=Math.hypot(x-c.x,y-c.y,z-c.z);
        if(now<r+.025)outside=false;
        if(armed&&linked&&p.ready&&near<=r&&near<best&&len>1e-8){
          best=near;choice=i;
        }
      }
      if(!linked||!armed)p.ready=false;
      if(outside)p.ready=true;
      p.x=x;p.y=y;p.z=z;
    }
    for(const t of touches)check('tip'+t.id,t.x,t.y,t.d,.011);
    for(const h of hands){
      const p=h.hand?h.shape?.palm:h;
      if(p)check('hand'+h.id,p.x,p.y,p.z,.026);
    }
    for(const [id,p] of samples)if(!p.seen)samples.delete(id);
    return choice;
  }
  return {scan,reset:()=>samples.clear()};
}
