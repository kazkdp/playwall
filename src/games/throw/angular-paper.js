// Level one. Each cut is a single sheet mesh in centimetres, facing -Z.
// A long kite-shaped vane distinguishes this pterosaur from the short-tailed one.
function rhamphorhynchus({fold,pair,part,eye}) {
  fold([[-22,3.5,0],[-13,5.1,1.7,3.4,2.2],[-10,7,2.65,3.9,1],
    [-6,4.5,3.2,1,-2],[0,3,4,0,-3.9],[9,0,1.5,-1,-2],[13,-1,0]],1.16,.66);
  eye(2.72,4,-10,.94);
  pair(.54,[0,3.5,-22],[1.76,3.4,-13],[2.1,2.9,-11]);
  part(1);
  const neck=[2,1,-6], hip=[1,-1,9], wrist=[17,6,-11], tip=[35,2,9];
  const ridge=[16,3,-4], elbow=[8,1,6], notch=[18,0,3];
  pair(1.28,neck,wrist,ridge);
  pair(.52,neck,ridge,elbow);
  pair(.96,neck,elbow,hip);
  pair(1.18,elbow,ridge,notch);
  pair(.62,ridge,wrist,tip);
  pair(1.36,ridge,tip,notch);
  part(2);
  fold([[7,0,0],[10,-.2,1,-1,-1.8],[16,-.8,.8,-1.4,-2],
    [22,-1,.7,-1.6,-2],[28,-.4,.5,-1,-1.5],[31,0,0]],1.35,.6);
  const vane=[4.6,-.4,32], peak=[0,1.6,32];
  pair(.56,[0,-1,26],vane,peak);
  pair(1.38,peak,vane,[0,.2,39]);
}

function peregrine({pair,fold,fan,part,eye}) {
  fold([[-15,1,0],[-12,4,2.7,2,-1],[-9,5.8,3.6,2,-2.6],
    [-4,4.3,4.9,0,-5],[3,2.8,3.8,0,-3.7],[13,.2,0]],1.28,.59);
  fold([[-16,-.6,0],[-15,2.2,1.4,1,.2],[-12,2.6,1.9,1,-.4],[-11,1,0]],1.62,1.2);
  eye(3.48,2.15,-9.95,.97,.3);
  pair(1.69,[3.62,2,-9.4],[4.46,1.6,-6.3],[3.3,-2.7,-8.2]);
  part(1);
  const root=[2,1,-6], wrist=[14,4,-11], tip=[28,1,13], corner=[11,1,8];
  const seam=[13,2,-4], cuff=[19,0,9], back=[1,.2,6];
  pair(.64,root,wrist,seam);
  pair(1.14,root,seam,back);
  pair(.78,back,seam,corner);
  pair(1.32,wrist,[23,3,-3],seam);
  pair(.61,seam,[23,3,-3],tip);
  pair(1.21,seam,tip,cuff);
  pair(.84,seam,cuff,corner);
  pair(1.42,cuff,[23,.6,9.8],[24,0,13]);
  part(2);
  fan([0,0,6],[[2,0,5],[6.5,-1,19],[3.7,1,20],[0,0,21]],[1.22,.62,1.05],.18);
}

function sailfish({fold,pair,panel,eye,part}) {
  fold([[-30,1.6,0],[-18,2,1.1,1,.5],[-12,3,2.2,.8,-1.8],[-7,4.7,3.6,0,-3.8],
    [0,4.1,3.2,0,-4],[9,2,2.1,0,-2],[17,1,1,0,-1],[21,0,0]],1.1,.7);
  eye(2.86,.7,-10,1,.28);
  pair(.67,[2.8,0,-8],[12,-4,6],[4,-2,-1]);
  pair(1.24,[2.8,0,-8],[12,-4,6],[9,-2,4]);
  // Alternate mountain and valley folds in the high dorsal sail.
  part(1);
  const root=[0,2,-3], edge=[[0,3,-10],[.7,12,-8],[-.7,16,-5],[.9,15,-2],
    [-.8,15,1],[.8,13,4],[-.8,12,7],[.7,9,10],[-.6,8,12],[.5,5,14],[0,1,13]];
  for(let i=1;i<edge.length;i++) panel(i%2 ? .54 : 1.24,root,edge[i-1],edge[i]);
  part(2);
  for(const s of [-1,1]){
    const tip=[0,s*10,24], rib=[.96,s*3,18];
    pair(1.26,[0,0,15],rib,tip);
    pair(.87,[0,0,15],[0,0,20],rib);
    pair(.53,[0,0,20],rib,tip);
  }
}

function thresher({pair,fold,eye,part}) {
  fold([[-24,0,0],[-17,3,3,0,-2.4],[-10,4.7,4.7,0,-4.7],[-3,5.1,4.5,0,-5.1],
    [6,3.1,3.1,0,-3.5],[13,1.5,1.7,0,-1.7],[17,1,0]],1.16,.57);
  eye(3.6,.35,-15,.95,.24);
  pair(1.37,[0,4,-5],[0,14,3],[1,6,3],[0,3,7]);
  pair(.75,[0,4,-5],[1,6,3],[0,3,7]);
  const fin=[17,-5,6], root=[3.5,0,-10];
  pair(1.23,root,fin,[6,-2,-2]);
  pair(.61,[6,-2,-2],fin,[3,-2,2]);
  part(1);
  // The long upper blade grows from the same moving keel as the lower lobe.
  const heel=[0,0,13], notch=[0,1,19], rib=[1.6,4,18], bend=[0,12,24], tip=[0,21,34];
  pair(.65,heel,rib,bend);
  pair(1.23,rib,bend,tip);
  pair(.85,rib,tip,[0,9,24],notch);
  pair(1.12,heel,rib,notch);
  pair(1.33,heel,[1.1,-3,17],[0,-7,22]);
  pair(.61,notch,[1.1,-3,17],[0,-7,22]);
  pair(.84,heel,notch,[1.1,-3,17]);
}

// Shared vertices always undergo the same bend along the spine, including
// both sides of the seam where the fin meets the body.
const swim = `
  float tail=smoothstep(-.065,.32,position.z);
  transformed.x+=tail*(.082+.04*uReaction)*sin(uPhase-9.*position.z);`;

export const angularPaper = {
  rhamphorhynchus:{
    build:rhamphorhynchus,flight:'pterodactyl',frequency:4.2,span:.7,radius:.24,washSeconds:.63,
    targets:[[0,0,.24],[0,.303,.095]],
    pose:`
      if(joint==1.) {
        float d=max(0.,abs(position.x)-.02);
        float flap=.12+.5*sin(uPhase-3.1*d)+.36*uReaction;
        transformed.y+=d*sin(flap);
        transformed.x+=sign(position.x)*d*(cos(flap)-1.);
      } else if(joint==2.) {
        float t=smoothstep(.1,.39,position.z);
        transformed.x+=.07*t*sin(uPhase*.56-7.*position.z);
        transformed.y+=.053*t*cos(uPhase-6.*position.z);
      }`,
    detail:`
      float vane=smoothstep(.26,.38,p.z);
      delay=.21*vane+.12*abs(p.x);
      dye=mix(dye,.22,vane*(1.-smoothstep(.002,.012,abs(p.z-.322))));`,
    shine:`
      float pulse=1.-smoothstep(.0,.056,abs(p.z+.19-.79*uPaintAge));
      fluorescent+=wet*pulse*mix(hue,paper,.57);`,
  },
  sailfish:{
    build:sailfish,flight:'goldfish',frequency:5.3,span:.55,radius:.17,washSeconds:.58,
    targets:[[.006,-.128,.086],[.014,-.233,.058],[.045,-.016,.121],[.042,.093,.092],[0,.187,.086]],
    pose:swim+`
      if(joint==1.) {
        float sail=max(0.,position.y-.047);
        transformed.y+=sail*(.1*sin(uPhase*.61)+.24*uReaction);
        transformed.x+=sail*.15*sin(uPhase-14.*position.z);
      }`,
    detail:`
      float pleat=floor((p.z+.1)*33.);
      delay=.028*pleat*step(.5,vFold.z);`,
    shine:`
      float ray=1.-smoothstep(.015,.083,abs(uPaintAge-.23-.056*pleat));
      fluorescent+=wet*ray*smoothstep(.025,.075,p.y)*mix(hue,paper,.66);`,
  },
  peregrine:{
    build:peregrine,flight:'pterodactyl',frequency:7.6,span:.56,radius:.215,washSeconds:.56,
    pose:`
      float tuck=smoothstep(.18,.97,sin(.25*uPhase))*(1.-uReaction);
      if(joint==1.) {
        float d=max(0.,abs(position.x)-.02);
        float angle=.09+.63*sin(uPhase-2.8*d)*(1.-tuck)+.42*uReaction;
        transformed.x+=sign(position.x)*d*(cos(angle)*(1.-.57*tuck)-1.);
        transformed.y+=d*sin(angle);
        transformed.z+=d*.53*tuck;
      } else if(joint==2.) transformed.x*=1.-.39*tuck;`,
    detail:`
      float pinion=abs(p.x)-.33*p.z;
      float bar=min(abs(pinion-.147),abs(pinion-.182));
      dye=mix(dye,1.76,1.-smoothstep(.004,.012,bar));
      delay=.61*abs(p.x);`,
    shine:`
      float streak=1.-smoothstep(.003,.03,abs(pinion-.62*(uPaintAge-.16)));
      fluorescent+=wet*streak*mix(hue,paper,.5);`,
  },
  thresher:{
    build:thresher,flight:'goldfish',frequency:3.86,span:.61,radius:.172,washSeconds:.63,
    targets:[[0,-.129,.1],[.018,-.01,.12],[0,.117,.085],[.076,.214,.085],[.158,.286,.076]],
    pose:swim,
    detail:`
      float gill=abs(fract((p.z-.32*p.y)*60.)-.5);
      if(p.z>-.122 && p.z<-.072) dye=mix(dye,1.78,1.-smoothstep(.05,.17,gill));
      delay=.22*smoothstep(.08,.31,p.z);`,
    shine:`
      float arc=abs(p.z+.65*p.y-.94*(uPaintAge-.27));
      fluorescent+=wet*(1.-smoothstep(.01,.076,arc))*mix(hue,paper,.44);`,
  },
};
