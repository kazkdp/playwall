// Static shapes in landscape coordinates. A world supplies its own
// shoreline, height field and landmarks. The first 46 cm stay level.
const {sin,cos,PI}=Math;
export const tau=2*PI;
export function landforms(kit){
  const {point,tri,quad,rings,random}=kit;
  function profile(x,y,z,rows,n=9,tag=0,rough=0){
    rings(n,rows.length,(j,i,a)=>{
      const [w,h,c,d=w,bend=0]=rows[j],r=1+rough*(.67*sin(3*a+x)+.33*cos(7*a+z));
      return point(x+bend+w*r*sin(a),y+h,z+d*r*cos(a),c,.81-.29*sin(a+.48)+.06*cos(4*a),tag);
    });
  }
  function post(x,y,z,r,h,c,top=r,n=8,tag=0){
    profile(x,y,z,[[r,0,c],[top,h,c],[0,h,c]],n,tag);
  }
  function mound(x,y,z,r,h,c,shade,d=r,n=9){
    profile(x,y,z,[[r,-.18*h,shade,d],[r*.87,h*.46,c,d*.87],[r*.53,h*.8,c,d*.54],[0,h,c]],n,0,.15);
  }
  function box(x,y,z,w,h,d,c,tag=0){
    const v=[];
    for(let i=0;i<8;i++)v.push(point(x+(i&1?w:-w),y+(i&2?h:-h),z+(i&4?d:-d),c,(i&2?1.08:.62)-(i&1?.14:0),tag));
    for(const [a,b,c,d] of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]])quad(v[a],v[b],v[c],v[d]);
  }
  function disc(y,r,c,tag){
    const origin=point(0,y,0,c,1,tag);
    const v=i=>point(r*sin(tau*i/48),y,r*cos(tau*i/48),c,1,tag);
    for(let i=0;i<48;i++)tri(origin,v(i),v(i+1));
  }
  function ground(height,tone,distances=[0,.23,.46,.59,.81,1.12,1.5,1.9,2.4,3,3.7,4.5,5.5,6.8,8,9.6,11,13,16,20,25]){
    rings(88,distances.length,(j,i,a)=>{
      const r=distances[j],x=r*sin(a),z=-r*cos(a);
      const y=height(x,z,r);
      const slope=height(x-.07,z-.06,Math.hypot(x-.07,z-.06))-y;
      return point(x,y,z,tone(x,z,r,y),Math.max(.38,Math.min(1.25,.93-slope*4)),1);
    });
  }
  // Three offset ridges. Each crest has a sunlit shoulder and a shadow
  // face. Keep the skyline low in the centre, especially above the ear.
  function peaks(colors,snow=false,scale=1){
    for(let k=0;k<3;k++){
      const count=104,r=11+k*7;
      const shape=Array.from({length:count},(_,i)=>{
        const a=i*tau/count;
        const notch=.79-.22*cos(a-.15);
        return [r*(.94+.1*random()),r*scale*notch*(.058+k*.096+.104*random()+.071*sin(8*a+2*k)+.066*cos(5*a+k))];
      });
      rings(count,5,(j,i,a)=>{
        const [d,h]=shape[i],w=d*[.68,.84,.94,1,1.07][j];
        const y=[-3,h*.34-.27,h*(.61+.31*random()),h,h*.69][j];
        const side=shape[(i+1)%count][1]>h?.74:1.16;
        return point(w*sin(a),y,-w*cos(a),snow&&k>0&&j>=2?0xfff5fa:colors[k],side*(.65+.12*j));
      });
    }
  }
  function sprig(x,y,z,r,c,tag=2){
    for(let j=0;j<7;j++){
      const a=j*2.4+x,l=r*(.36+random()*.64),w=.11*l;
      const v=(u,t,h,k)=>point(x+u*w*cos(a)+l*t*sin(a),y+h*l,z-u*w*sin(a)+l*t*cos(a),c,k,tag);
      const base=v(0,0,0,.36),tip=v(0,.63,.82,1.3);
      for(const s of [-1,1])tri(base,v(s,.22,.52,.74+s*.25),tip);
    }
  }
  function pine(x,y,z,h,frost=false){
    post(x,y,z,.053*h,h*.4,0x563046,.035*h,5);
    for(let j=0;j<3;j++){
      const r=(.273-.047*j)*h,b=y+(.17+.21*j)*h;
      const c=[0x163a45,0x185952,0x238066][j];
      profile(x,b,z,[[0,0,c],[r,0,c],[0,h*.49,c]],7);
      if(frost)profile(x,b,z,[[r*.91,h*.068,0xaad4e8],[0,h*.5,0xfffaff]],7);
    }
  }
  // A distant flock, with all wings driven by the world clock.
  function flock(x,y,z,color){
    for(let i=-4;i<=4;i++){
      const px=x+i*.53,py=y+.17*sin(i*4),pz=z+Math.abs(i)*.48;
      for(const s of [-1,1]){
        tri(point(px,py,pz,color,1,7),point(px-.13,py,pz+.029,color,1,7),
          point(px-.12+.27*s,py+.092,pz-.08,color,1,8));
      }
    }
  }
  return {...kit,profile,post,mound,box,disc,ground,peaks,sprig,pine,flock};
}
