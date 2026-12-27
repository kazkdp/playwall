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
function hop(time,count=2) {
  const cycle=time%(.48*count+.56);
  if(cycle>=count*.48) return 0;
  const t=(cycle%.48)/.36;
  return t<1 ? 4*t*(1-t) : 0;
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
};
