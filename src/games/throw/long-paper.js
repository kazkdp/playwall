// Fold templates share the dragon's 32 moving cross-sections. All dimensions
// here are centimetres. Positive Z faces forward and Y is up.
export const longPaper = {
  oarfish: { orbitPreset:'eyeCruise', step:.042, beat:3.25, sway:.052, lift:.128, twist:.12, audioFreq:355 },
  kiteRay: { orbitPreset:'kite', step:.029, beat:2.9, sway:.115, lift:.07, twist:.52, audioFreq:308 },
};

// Print the eye directly on a triangular cheek, using barycentric coordinates.
function eye({vertices,face,point}, a,b,c,side,u,v,r) {
  const A=vertices[a], B=vertices[b], C=vertices[c];
  // Project a circular ink dot into the plane of the face even if the
  // triangle is long and narrow. The paper itself carries the eye.
  const x=B.x-A.x, y=B.y-A.y, z=B.z-A.z;
  const X=C.x-A.x, Y=C.y-A.y, Z=C.z-A.z;
  const len=Math.hypot(x,y,z);
  const proj=(x*X+y*Y+z*Z)/(len*len);
  const h=Math.hypot(X-proj*x,Y-proj*y,Z-proj*z);
  const dot=(a,b)=>point(0,100*(A.x+a*x+b*X)+.1*side,
    100*(A.y+a*y+b*Y)+.11,100*(A.z+a*z+b*Z));
  const centre=dot(u,v), edge=[];
  for(let j=0;j<10;j++){
    const t=j*Math.PI/5;
    const dv=r*.01*Math.sin(t)/h;
    edge.push(dot(u+r*.01*Math.cos(t)/len-proj*dv,v+dv));
  }
  edge.forEach((p,j)=>face(centre,p,edge[(j+1)%10],-1));
}

function oarfish(sheet) {
  const {point,face,quad}=sheet;
  let last, peak;
  for(let i=0;i<=32;i++){
    const t=i/32;
    const profile=(1+.14*Math.sin(t*6))*(1-.95*t*t);
    const h=6.5*profile, w=2.65*profile;
    const ring=[[0,h],[w*.91,h*.36],[w,h*.12],[w,-h*.08],[w*.77,-h*.57],
      [0,-h],[-w*.77,-h*.57],[-w,-h*.08],[-w,h*.12],[-w*.91,h*.36]]
      .map(([x,y])=>point(i,x,y,0));
    if(last){
      for(let k=0;k<10;k++){
        const m=(k+1)%10, j=Math.min(k,9-k);
        const stripe = j===2;
        const tone=[1.14,1,.96,.89,.8][j];
        quad(last[k],last[m],ring[m],ring[k],tone,stripe?.46:0);
      }
    }
    const next=point(i,(i%2?1.45:-1.45)*profile,h+profile*(4.6+1.1*Math.sin(t*12)),-1.6);
    if(last) quad(last[0],peak,next,ring[0],i%2?1.18:.77,.14);
    peak=next;
    last=ring;
  }
  const tip=point(32,0,0,-5);
  last.forEach((p,k)=>face(p,last[(k+1)%10],tip,1));
  for(const s of [-1,1]){
    const P=(x,y,z)=>point(0,s*x,y,z);
    const nose=P(0,.4,13), crown=P(0,7,4);
    const brow=P(4,3.7,5), cheek=P(5.2,-.35,3);
    const chin=P(0,-4.3,6), nape=P(0,4,-3), throat=P(0,-4,-3);
    const back=P(3.3,.5,-3);
    face(nose,brow,cheek,1.06);
    face(nose,crown,brow,1.17);
    face(nose,cheek,chin,.85,.4);
    quad(cheek,brow,nape,back,.97);
    quad(cheek,back,throat,chin,.86,.28);
    face(chin,throat,nose,.74,.25);
    face(brow,crown,nape,1.15);
    eye(sheet,nose,brow,cheek,s,.39,.27,.63);
    const crest=P(2.8,12,-5);
    face(crown,P(.5,6,1),crest,.75);
    face(crown,crest,P(4,14,-13),1.1,.19);
    const root=P(4,.4,1), blade=P(13,-12,-7);
    face(root,blade,P(5,-2,3),.8);
    face(root,P(8,-2,-6),blade,1.22,.22);
  }
}

function kite(sheet) {
  const {point,quad,face}=sheet;
  // One head frame keeps the ray's broad disk flat while the train snakes.
  for(const s of [-1,1]){
    const P=(x,y,z)=>point(0,x*s,y,z,{wing:true});
    const nose=P(0,0,39), crown=P(0,6,21), root=P(0,0,0);
    const cheek=P(9,2.1,25), edge=P(13,-.6,9), belly=P(0,-3.2,21);
    face(nose,crown,cheek,1.16,.09);
    face(nose,cheek,belly,.8,.26);
    face(cheek,crown,root,1.06);
    face(edge,cheek,root,.86);
    quad(belly,cheek,edge,root,.77,.24);
    face(nose,belly,root,.68);
    eye(sheet,nose,crown,cheek,s,.18,.49,.84);
    const fold=P(27,2,17), wrist=P(35,1,14), tip=P(52,5,-2);
    const aft=P(24,-1,4), cuff=P(39,2,5);
    face(cheek,fold,edge,1.1,.14);
    face(edge,fold,aft,.9);
    face(fold,wrist,aft,1.06);
    face(aft,wrist,cuff,.78,.25);
    face(cuff,wrist,tip,1.18,.17);
    face(aft,cuff,tip,.88);
    sheet.wings.push({s,indices:[cheek,fold,wrist,cuff,tip]});
  }
  let prev;
  for(let i=0;i<=32;i++){
    const w=2.4-i*.04;
    const row=[point(i,-w,0,0),point(i,0,.79,0),point(i,w,0,0)];
    if(prev) for(let j=0;j<2;j++) quad(prev[j],prev[j+1],row[j+1],row[j],j?.86:1.15,.13);
    prev=row;
  }
  for(const s of [-1,1]){
    const blade=point(32,s*6,0,-7);
    face(prev[1],blade,point(32,0,2,-7),1.21,.28);
    face(point(32,0,2,-7),blade,point(32,0,0,-17),.82);
  }
}

export function cutLongPaper(sheet,kind) {
  if(kind==='kiteRay') kite(sheet);
  else oarfish(sheet);
}
