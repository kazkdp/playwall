// Walkers face +Z. Both pairs of feet have a flat crease at floor height.
function hare({fold,pair,part}) {
  fold([[-11,8,0],[-7,12,4.8,6,2],[-2,11,4.4,6,2],[5,11,3.7,7,3],[10,9,0]],1.17,.51);
  fold([[-15,13,0],[-11,12,2.6,10,8],[-8,8,0]],.44,1);
  const nose=[0,10,15], brow=[3.2,13,9], cheek=[3.9,10,8], crown=[0,15,7], nape=[0,13,2];
  pair(.65,nose,crown,brow);
  pair(.44,crown,brow,nape);
  pair(.98,nose,brow,cheek);
  pair(.36,nose,cheek,[0,7,8]);
  pair(1.26,cheek,brow,nape);
  pair(.76,[0,7,8],cheek,nape);
  fold([[13,10,0],[14,10.66,.91,10,9.46],[16,10,0]],-1,-1);
  const dot=(a,b)=>[3.2*a+3.9*b+.06,10+3*a,15-6*a-7*b];
  pair(-1,dot(.52,.12),dot(.62,.17),dot(.49,.32),dot(.35,.33));
  part(1);
  const root=[1.5,13,8], tip=[6,26,-3], ridge=[3.8,21,3];
  pair(1.26,root,[1.2,20,5],tip,ridge);
  pair(.61,root,ridge,tip,[6,19,2]);
  pair(1.22,root,[6,19,2],[3,12,6]);
  part(2);
  pair(.77,[2,7,4],[4,0,5],[4,0,12],[4.5,1.5,11]);
  pair(1.28,[2,7,4],[4,0,5],[4,4,1]);
  part(3);
  pair(1.18,[2,10,-6],[5.8,5,-2],[5,0,-8],[2,3,-10]);
  pair(.72,[5,0,-8],[5.8,5,-2],[5,1,2],[4,0,3]);
  pair(.51,[2,10,-6],[4.5,6,-9],[5,0,-8]);
}

// Two bounds, then sit. The same arc drives travel, foot tuck and the hit targets.
function hop(time) {
  const cycle=time%1.52;
  const t=(cycle<.48 ? cycle : cycle-.48)/.36;
  return t<1 ? 4*t*(1-t) : 0;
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
  hare:{
    build:hare,walkSpeed:.94,hop,span:.36,radius:.15,washSeconds:.56,
    targets:[[.079,-.035,.098],[.113,.091,.075],[.199,.032,.065]],
    pose:`
      if(joint==1.) {
        float hinge=smoothstep(.13,.26,position.y);
        transformed.z-=hinge*(.057*uPhase+.036*uReaction);
        transformed.x+=hinge*.019*sign(position.x)*uReaction;
      }
      if(joint==2. || joint==3.) {
        float stretch=uPhase*(1.-smoothstep(.0,.06,position.y));
        transformed.z+=stretch*(joint==2. ? .03 : -.076);
        transformed.y+=stretch*.014;
      }`,
    detail:`
      float tip=smoothstep(.14,.26,p.y);
      dye=mix(dye,1.78,tip);
      delay=.27*tip;`,
    shine:`
      float stroke=1.-smoothstep(.005,.029,abs(p.y-.44*(uPaintAge-.08)));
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
