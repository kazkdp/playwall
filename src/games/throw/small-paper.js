// A folded face with a dark nose, little inset ink eyes and a cream chin.
function face({pair,fold},z,wide) {
  const p=(x,y,d)=>[x*wide,y,z+d];
  const nose=p(0,1,-7), brow=p(3.6,4,-1), cheek=p(4.4,1,0);
  pair(.65,nose,p(0,6,1),brow);
  pair(.44,p(0,6,1),brow,p(0,4,6));
  pair(.98,nose,brow,cheek);
  pair(.36,nose,cheek,p(0,-2,0));
  pair(1.26,cheek,brow,p(0,4,6));
  pair(.76,p(0,-2,0),cheek,p(0,4,6));
  fold([[z-8,1,0],[z-6,1.66,.91,1,.46],[z-5,1,0]],-1,-1);
  // A small diamond inked directly onto the cheek.
  const dot=(a,b)=>p(3.6*a+4.4*b+.06,1+3*a,-7+6*a+7*b);
  pair(-1,dot(.52,.12),dot(.62,.17),dot(.49,.32),dot(.35,.33));
}

function glider(sheet) {
  const {pair,fold,part}=sheet;
  fold([[-12,1,0],[-6,4,4,1,-2],[1,3,4,0,-3],[10,1,0]],1.13,.5);
  face(sheet,-8,1);
  pair(1.34,[2.5,4,-9],[6,7.8,-8],[5,4,-6],[3,.8,-6]);
  pair(.48,[2.5,4,-9],[6,7.8,-8],[3.4,3,-8]);
  part(1);
  // Tension creases run from the shoulders to all four outstretched feet.
  const root=[2,1,-6], heel=[14,0,12], wrist=[19,3,-11], hip=[1,1,7], mid=[12,-2,1];
  pair(1.16,root,wrist,mid);
  pair(.69,root,mid,hip);
  pair(.97,hip,mid,heel);
  pair(.55,[2,1,-7],wrist,root);
  pair(.6,hip,heel,[2,1,6]);
  pair(.43,[1,1,7],[2,1,6],[3,0,1]);
  pair(1.48,wrist,[21,3,-12],[21,2,-10],[18.2,2.3,-9.7]);
  pair(1.46,heel,[15,.3,14],[13,0,14],[12.4,0,11]);
  part(2);
  fold([[6,1,0],[10,2.3,1.7,1,-.3],[15,5,2,3,1],
    [19,6,1.9,5,3],[23,3,1.4,2,.9],[26,0,0]],1.25,.55);
}

function hare(sheet) {
  const {fold,pair,part}=sheet;
  fold([[-10,2,0],[-5,4,3.7,1,-3],[2,5,4.2,0,-3.5],[7,4.6,4,0,-3],[11,2,0]],1.17,.51);
  face(sheet,-8,.88);
  fold([[8,2,0],[11,5,2.6,3,1],[15,6,0]],.44,1);
  part(1);
  const root=[1.5,4,-8], tip=[6,18,4], ridge=[3.8,12,-3];
  pair(1.26,root,[1.2,11,-5],tip,ridge);
  pair(.61,root,ridge,tip,[6,10,-2]);
  pair(1.22,root,[6,10,-2],[3,3,-6]);
  part(2);
  pair(.77,[2,1,-3],[4,-4,-5],[5,-5,-14],[3,-6,-12]);
  pair(1.28,[2,1,-3],[4,-4,-5],[4,-2,0]);
  part(3);
  pair(1.18,[2,3,6],[5,1,5],[4,-4,2],[2,-2,7]);
  pair(.72,[4,-4,2],[5,1,5],[5,-3,12],[3,-5,17]);
  pair(.51,[4,-4,2],[3,-5,17],[2,-5.5,15]);
}

function seahorse({pair,panel,fold,part,eye}) {
  // Cross folds taper continuously into a little open spiral. Each ring is
  // normal to the local tangent in profile, so the curl never pinches shut.
  const path=[[12,-3,2],[10,1,3.3],[7,3,2.3],[4,2,2.7],[1,0,4.1],[-3,1,3.8],
    [-6,4,2.7],[-9,5,2],[-12,4,1.55],[-14,1,1.4],[-14,-3,1.15],
    [-12,-6,.91],[-9,-6,.72],[-8,-4,.54],[-9,-2,.3],[-10,-2,.06]];
  let prev;
  for(let i=0;i<path.length;i++){
    const [y,z,r]=path[i], a=path[Math.max(0,i-1)], b=path[Math.min(i+1,path.length-1)];
    const th=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const ring=[[0,1],[.75,.26],[.68,-.48],[0,-1],[-.68,-.48],[-.75,.26]]
      .map(([x,d])=>[r*x,y-r*d*Math.sin(th),z+r*d*Math.cos(th),d>0?1:.81]);
    if(prev) for(let j=0;j<6;j++){
      const k=(j+1)%6;
      panel([1.3,.88,.58,.58,.88,1.3][j],prev[j],prev[k],ring[k],ring[j]);
    }
    if(i<7) pair(1.19,ring[0],ring[1],[0,y+2,z+r+1.85]);
    prev=ring;
  }
  fold([[-12,9.6,0],[-11,10.6,1,9.6,8.3],[-7,11,1.4,10,9],
    [-4,13.4,3,10.6,7.8],[.8,12,2.1,10,8],[2,10,0]],1.12,.6);
  eye(3.07,10.7,-4,.83);
  pair(.62,[0,12,-5],[1,16,-3],[2,13,0],[0,11,1]);
  part(1);
  const root=[1,1,2];
  const edge=[[1,5,6],[3,4,9],[1,2,11],[3,0,10],[1,-2,11],[3,-4,9],[1,-5,5]];
  for(let i=1;i<edge.length;i++)pair(i%2?.57:1.26,root,edge[i-1],edge[i]);
}

export const smallPaper = {
  glider: {
    build:glider,flight:'goldfish',frequency:3.9,span:.43,radius:.186,washSeconds:.57,
    pose:`
      if(joint==1.) {
        float reach=max(0.,abs(position.x)-.028);
        transformed.y+=reach*(.23*sin(uPhase-3.*position.z)+.55*uReaction);
      }
      if(joint==2.) transformed.x+=.066*sin(uPhase-position.z*8.)*smoothstep(.06,.26,position.z);`,
    detail:`
      float glint=abs(p.z+.58*abs(p.x)-.049);
      dye=mix(dye,.18,step(.5,vFold.z)*(1.-smoothstep(.003,.011,glint)));
      delay=.18*smoothstep(.03,.19,abs(p.x));`,
  },
  hare:{
    build:hare,flight:'butterfly',frequency:4.8,span:.35,radius:.151,washSeconds:.56,
    pose:`
      float hop=sin(uPhase);
      if(joint==1.) {
        float hinge=smoothstep(.04,.18,position.y);
        transformed.z+=hinge*(.046*cos(uPhase-.6)+.036*uReaction);
        transformed.x+=hinge*.019*sign(position.x)*sin(uPhase-.45);
      }
      if(joint==2. || joint==3.) {
        float paw=smoothstep(.055,.165,abs(position.z));
        transformed.z-=paw*sign(position.z)*(.5-.5*hop)*.083;
        transformed.y+=paw*.031*cos(uPhase);
      }`,
    detail:`
      float tip=smoothstep(.07,.18,p.y);
      dye=mix(dye,1.78,tip);
      delay=.27*tip;`,
    shine:`
      float stroke=1.-smoothstep(.005,.029,abs(p.y-.36*(uPaintAge-.17)));
      fluorescent+=wet*step(.042,p.y)*stroke*mix(hue,paper,.55);`,
  },
  seahorse:{
    build:seahorse,flight:'jellyfish',frequency:3.35,span:.32,radius:.142,washSeconds:.59,
    targets:[[.096,-.031,.079],[.013,.012,.084],[-.103,.003,.069]],
    pose:`
      float curl=.34*sin(.79*uPhase)*smoothstep(.03,.13,-position.y);
      vec2 pivot=vec2(-.074,.022);
      transformed.yz=pivot+mat2(cos(curl),sin(curl),-sin(curl),cos(curl))*(position.yz-pivot);
      if(joint==1.) transformed.x+=sign(position.x)*.028*sin(4.*uPhase)*smoothstep(.04,.11,position.z);`,
    detail:`
      delay=.24*smoothstep(-.1,.14,-p.y);
      float rib=abs(fract((p.y+.28*p.z)*22.)-.5);
      dye=mix(dye,.4,(1.-smoothstep(.04,.1,rib))*(1.-step(.08,p.y)));`,
    shine:`
      fluorescent+=wet*mix(hue,paper,.64)*(1.-smoothstep(.0,.04,abs(p.y-.19+.54*(uPaintAge-.22))));`,
  },
};
