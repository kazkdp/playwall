// Opening trio. Sheet measurements in cm, nose points down -Z.
// A fan with alternating mountain and valley creases, a narrow pleated hem
// and a scalloped outer edge. Single sheet, visible from both sides.
function veil(panel, root, edge, depth) {
  const inner = edge.map(([y,z],i) => [
    root[0]+(i%2 ? depth : -depth)*.86,
    root[1]+(y-root[1])*.86, root[2]+(z-root[2])*.86, i%2 ? 1 : .76,
  ]);
  const rim = edge.map(([y,z],i)=>[root[0]+(i%2 ? depth : -depth),y,z]);
  // Rows across the pleats let the same curve bend both the body and
  // the fan. One long triangle would pivot as a rigid panel at the root.
  const rows=[.2,.4,.6,.8,1].map(t=>inner.map(p=>p.map((v,j)=>{
    const start=root[j]??1;
    return start+(v-start)*t;
  })));
  for(let i=1;i<edge.length;i++){
    const tone=i%2 ? .84 : 1.27;
    panel(tone,root,rows[0][i-1],rows[0][i]);
    for(let j=1;j<rows.length;j++){
      panel(tone,rows[j-1][i-1],rows[j][i-1],rows[j][i],rows[j-1][i]);
    }
    panel(.38,inner[i-1],rim[i-1],rim[i],inner[i]);
  }
}

function betta({ loft, pair, panel, part, eye }) {
  loft([[-17,0,0,0],[-13,.2,2.9,3.2],[-9,.5,3.8,4.5],[-2,1,3.35,4.2],
    [3,1.34,2.46,3.25],[6,1.5,1.8,2.16],[9,1.6,0,0]], [1.24,.87,1.08,.44]);
  pair(.72,[0,0,-17],[3.01,.4,-13],[2.8,3,-9],[0,5,-9]);
  eye(3.33,.68,-11.8,.84,.2);
  pair(1.4,[3.88,.6,-9],[2.81,3.2,-9],[3,1,-5],[2.9,-2.4,-9]);
  part(1);
  // Two hanging feelers and translucent-looking pleats under each cheek.
  pair(.73,[1.8,-2,-11],[3.7,-9,-12],[3.3,-14,-9],[3.4,-7,-10]);
  const fin=[3.8,0,-8];
  pair(.38,fin,[8,-3,-2],[9,-5,2]);
  pair(1.13,fin,[9,-5,2],[7,-7,0],[6,-7,-4]);
  part(2);
  veil(panel,[0,3,-4],[[8,-2],[13,3],[14,6],[13,8],[14,10],[10,9],[8,8],[5,6],[2,2]],.87);
  veil(panel,[0,.4,4],[[-3,-6],[-11,-4],[-13,-1],[-16,2],[-15,5],[-17,8],[-16,11],[-13,14],[-12,17],[-7,14]],1);
  part(3);
  veil(panel,[0,1.5,6],[[6,10],[12,17],[13,20],[11,22],[10,24],[7,25],[5,24],[2,26],
    [-1,25],[-4,26],[-7,24],[-9,23],[-12,19],[-12,16],[-10,12],[-6,8]],1.22);
}

function comet({ pair, fold, part }) {
  fold([[-15,1,0],[-11,3.6,2.5,1,-.8],[-6,3,3.4,.5,-2.6],[0,1.9,2.8,0,-2.4],
    [8,.5,1,0,-.65],[12,0,0]],1.21,.6);
  fold([[-18,.6,0],[-13,1.6,1.4,1,.42],[-11,1,0]],-1,-1);

  pair(.44,[2.67,.85,-10.5],[3.48,.42,-6],[1.2,.4,7],[2.61,-1.3,-5]);
  part(1);
  const shoulder=[1.7,.82,-6], wrist=[13,5,-9], tip=[29,7,15], seam=[14,3,-3];
  pair(1.38,shoulder,wrist,seam);
  pair(.5,wrist,tip,seam);
  pair(.85,shoulder,seam,[1.4,0,4]);
  pair(.8,[1.4,0,4],seam,[3,0,4]);
  pair(1.24,seam,tip,[13,1,5],[3,0,4]);
  pair(.56,[13,1,5],[3,0,4],[9,.65,5]);
  part(2);
  // Narrow folded tails, each bending independently behind the bird.
  let prev;
  for(let i=0;i<=12;i++){
    const t=i/12, x=1.3+t*7.6, z=5+33*t, w=1.48*(1-t*t), y=.25+2*Math.sin(t*5);
    const row=[[x-w,y,z],[x,y+w*.62,z],[x+w,y,z]];
    if(prev) for(let j=0;j<2;j++) {
      pair(j ? .5 : 1.3,prev[j],prev[j+1],row[j]);
      if(i<12) pair(j ? .5 : 1.3,prev[j+1],row[j+1],row[j]);
    }
    prev=row;
  }
}

function orchid({ fold, pair, part, fan }) {
  fold([[-9,1,0],[-6,2.6,1.55,1,-.4],[-2,2,2,.2,-1.3],[3,1,1.2,0,-1],[12,0,0]],1.35,.88);

  pair(1.14,[.7,1,-6],[2.3,3,-11],[6,4,-13],[3.8,3.7,-11],[2.3,2.9,-10]);
  part(2);
  fan([1,.12,0],[[1,.4,3],[3,.1,10],[8,1.2,14],[12,1,17],[13,2.3,12],
    [15,.7,8],[14,1.8,5],[11,.5,2],[6,1,0]], [.67,1,.94,.72,1.15,.89,.66,1],.105);
  part(1);
  fan([1.35,1,-3],[[1.2,1,-4],[7,2,-10],[11,2.7,-12],[16,2,-12],[23,3,-11],
    [21,1,-6],[19,2.1,-1],[15,1,2],[11,1.4,3],[5,.55,1],[1,1,-1]],
    [1,.82,.72,1.17,1.31,.82,.63,1.07,.94,.61],.075);
}

export const stars = {
  betta: {
    build:betta, flight:'goldfish', frequency:4.35, radius:.18, span:.45, washSeconds:.64,
    targets:[[0,-.075,.11],[0,.055,.125],[0,.173,.118]],
    pose:`
      // Each section moves as a unit, including the fan attachment.
      float along = clamp((position.z+.14)/.4,0.,1.);
      float wave = uPhase-3.05*along;
      float bend = .004+.061*along*along;
      float slope = .305*along*sin(wave)-7.625*bend*cos(wave);
      transformed.x += bend*sin(wave);
      transformed.z -= position.x*slope;
      float tail = smoothstep(.065,.25,position.z);
      if (joint == 1.) transformed.x += sign(position.x)*.021*sin(uPhase*1.7)*smoothstep(.036,.09,abs(position.x));
      if (joint > 1.5) transformed.y += (position.y-.015)*tail*(.065*cos(wave)+.22*uReaction);`,
    detail:`
      float ray = length(p.zy-vec2(.06,.015));
      delay = .15*smoothstep(.0,.2,ray);
      if(vFold.z>1.5) dye += .32*cos(ray*66.); `,
    shine:`
      float arc = 1.-smoothstep(.002,.021,abs(ray-.34*(uPaintAge-.21)));
      fluorescent += wet*mix(hue,paper,.62)*arc*step(1.5,vFold.z); `,
  },
  comet: {
    ink:`if(vFold.z==0.) {
      float eye = 1.-smoothstep(.004,.0054,length(vec2(abs(p.x)-.017,p.z+.111)));
      eye*=step(.008,p.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.006,.015),eye);
      fluorescent*=1.-eye;
    }`,
    build:comet, flight:'crane', frequency:8.4, radius:.21, span:.59, washSeconds:.58,
    pose:`
      if(joint==1.){
        float reach=max(0.,abs(position.x)-.026);
        float effort=.12+.88*smoothstep(-.38,.27,sin(.25*uPhase));
        float beat=.26+.62*effort*sin(uPhase-2.3*reach)+.58*uReaction;
        transformed.x += sign(position.x)*reach*(cos(beat)-1.);
        transformed.y += reach*sin(beat);
      } else if(joint==2.){
        float lag=smoothstep(.055,.37,position.z);
        float wave=.61*uPhase-12.*position.z+sign(position.x)*.73;
        transformed.y += .065*lag*sin(wave);
        transformed.x += .039*lag*cos(wave*.84);
      }`,
    detail:`
      float stream = vFold.z>1.5 ? p.z : abs(p.x);
      delay = .24*stream/.38;
      if(vFold.z==1.) dye+=.45*smoothstep(.18,.28,stream);`,
    shine:`
      float streak = 1.-smoothstep(.002,.036,abs(stream-.68*(uPaintAge-.18)));
      fluorescent += wet*mix(hue,paper,.65)*streak;`,
  },
  orchid: {
    ink:`if(vFold.z==0.) {
      float eye = 1.-smoothstep(.0027,.0041,length(vec2(abs(p.x)-.011,p.z+.061)));
      eye*=step(.008,p.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.006,.015),eye);
      fluorescent*=1.-eye;
    }`,
    build:orchid, flight:'butterfly', frequency:6.7, radius:.195, span:.46, washSeconds:.61,
    pose:`
      if(joint>.5) {
        float reach=max(0.,abs(position.x)-.014);
        float beat=.39+.78*sin(uPhase-reach*2.6-.55*(joint-1.))-.44*uReaction;
        transformed.x+=sign(position.x)*reach*(cos(beat)-1.);
        transformed.y+=reach*sin(beat);
      }`,
    detail:`
      vec2 q=vec2(abs(p.x),p.z);
      vec2 petal = vFold.z>1.5 ? vec2(.095,.107) : vec2(.16,-.045);
      vec2 axis=normalize(petal-vec2(.012,-.015));
      vec2 d=q-petal;
      float u=dot(d,axis), v=dot(d,vec2(-axis.y,axis.x));
      float lily=length(vec2(u*1.4,v*4.4));
      float mark=(1.-smoothstep(.065,.071,lily))*smoothstep(.033,.039,length(vec2(u*1.4+.017,v*5.)));
      delay=.18*length(q)/.23;
      dye=mix(dye,.18,mark);`,
    shine:`
      float opening = smoothstep(.26,.53,uPaintAge);
      fluorescent+=wet*mix(hue,paper,.72)*mark*opening*(.36+.8*(1.-smoothstep(.56,.84,uPaintAge)));`,
  },
};
