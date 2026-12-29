import { Mesh, Quaternion, Vector4 } from '@iwsdk/core';
import { TAU, turn, vec, lacquer } from './craft.js';
import { castList, colors, GOLD, LIMIT, royal } from './cast.js';
import { smooth } from './math.js';
const ink=0x201333, milk=0xfff6e3, gold=0xffb738;

function sculpture(cast,k,small=false,masked=false) {
  const b=cast(), color=colors[k], boss=royal(k);
  const {width:fat,height:tall,mouth:mw,costume}=castList[k];
  const profile=[[.018,-1.42],[.32,-1.3],[.63,-1.12],[.84,-.97],[.95,-.85],
    [.94,-.65],[.95,-.38],[.995,-.12],[1,.13],[.95,.415],[.82,.675],[.58,.885],[.32,1.003],[.008,1.05]];
  b.tag=1; b.gloss=.24;
  // Extra loops down the spine keep the hem continuous over a long pull.
  const rings=[];
  for(let j=0;j<profile.length;j++){
    const p=profile[j], next=profile[j+1];
    rings.push(p);
    if(next && !small) rings.push([(p[0]+next[0])/2,(p[1]+next[1])/2]);
  }
  // Scalloped, light-tipped folds run along the pull, following the
  // actual vertices instead of sliding a pattern across the stretched tail.
  b.dye=(c,p)=>{
    const u=Math.max(0,-p.y/tall);
    const ridge=Math.cos(lobes*Math.atan2((p.x-.09*u)/fat,p.z+.13*u)+1);
    c.multiplyScalar(1+.21*ridge*smooth(u));
    const edge=smooth((u-.86+.12*ridge)*3.9);
    c.r+=.22*edge;c.g+=.49*edge;c.b+=.62*edge;
  };
  const lobes=costume==='fin'?3:costume==='bear'?4:costume==='flame'?7:5;
  b.add(turn(rings,small?12:32,(p,a,j)=>{
    const u=Math.max(0,1-j/(small?7:14));
    const flare=1+.16*Math.cos(lobes*a+1)*u;
    p.y=p.y*tall+.235*u*Math.cos(lobes*a+1);
    p.x=p.x*fat*flare+(k===3?.96:.47)*u*u;
    p.z=p.z*.87*flare-.54*u*u;
  }),color,0,0,0);
  b.dye=null;
  for(const s of [-1,1]) {
    // Paddling sleeves and the individual silhouettes.
    b.tag=2;
    if(small) b.oval(color,s*fat*1.02,-.26,.07,.255,.445,.238,6,.24,0,s*(k===3?1.35:.79));
    if(!boss && !small) {
      // A short, skinned sleeve fills the space when a hand reaches
      // away from the chest. Its upper ring follows the palm centre.
      b.tag=14;b.light=fat;
      b.add(turn([[.184,0],[.153,.5],[.14,1]],8),color,s,0,0);
      b.tag=2;b.light=0;
      b.oval(color,s*fat*1.22,-.443,.182,.192,.176,.175,8);
      for(let j=0;j<3;j++) b.oval(color,s*(fat*1.227+.089*j),-.588+.082*j,.224,.092,.124,.081,6,0,0,s*(.24+j*.47));
    }
    b.tag=3;
    if(costume==='bear') {
      b.oval(color,s*.77,.68,0,.312,.355,.26,10);
      b.oval(0xff578b,s*.79,.72,.193,.186,.18,.07,8);
    }
    if(costume==='rabbit') {
      b.oval(color,s*.45,1.085,0,.195,.496,.143,10,0,0,-s*.28);
      b.oval(0xff9e97,s*.47,1.17,.107,.106,.315,.046,8,0,0,-s*.28);
    }
    if(costume==='bat') {
      for(let j=0;j<3;j++){
        b.line(0x532454,s*(.76+.19*j),.13,.01,s*(1.18+.28*j),.29+j*.23,-.12,.247,.018,6);
        b.line(0xd472f5,s*.78,.22,.08,s*(1.18+.28*j),.29+j*.23,-.12,.051,.016,6);
      }
    }
    if(costume==='cat') {
      b.line(color,s*.61,.59,0,s*1.01,1.29,-.055,.344,.02,8);
      b.line(0xff84a8,s*.68,.78,.19,s*.948,1.158,.025,.145,.01,6);
      for(let j=0;j<2;j++) b.line(ink,s*.65,-.1,.728,s*1.23,-.096-j*.17,.52,.021,.009);
    }
    if(costume==='horn') {
      b.line(boss?0x502250:color,s*.61,.58,0,s*1.03,1.25,-.19,.32,.018,10);
      if(boss) b.line(gold,s*.84,.94,-.1,s*.89,1.025,-.12,.187,.15,10);
    }
    if(costume==='fin') for(let i=0;i<2;i++)
      b.line(i?0x2c73e2:0x7af6ff,s*.62,.31-i*.33,.02,s*1.22,.88-i*.55,-.75,.185,.012);
    if(masked) {
      b.oval(ink,s*.352,.144,.766,.387,.33,.109,12,0,s*.41,s*.22);
      b.line(ink,s*.56,.17,.653,s*.974,.331,.04,.125,.092,8);
      b.line(ink,0,.18,.87,s*.23,.18,.843,.086,.072);
    }
    const eyeX=s*.36*fat;
    const tilt=k===2||boss?s*.22:k===0?-s*.16:0;
    b.tag=4;
    // Eye and mouth pigments carry the local centre, tilt and width.
    // The shader paints in that coordinate system, even during a blink.
    b.light=Math.abs(eyeX);
    b.gloss=tilt;
    b.oval(boss?gold:color,eyeX,.14,.793,.207,.272,.119,small?8:20,0,0,tilt);
    b.light=0;
    b.gloss=.04;
    b.tag=3;
    b.oval(k===1?0xed4278:0xff849c,s*.625*fat,-.117,.68,.152,.068,.053,small?6:10,0,s*.55,0);
    if(!small) {
      b.tag=9;
      const y=.492+tilt*s*.51;
      b.line(ink,s*.19*fat,.477,.793,s*.34*fat,y+.035,.763,.032,.038);
      b.line(ink,s*.34*fat,y+.035,.763,s*.507*fat,y-.004,.683,.038,.009);
      b.tag=3;
      b.light=.52;
      for(let j=0;j<3;j++) {
        const x=.514+j*.067;
        b.oval(milk,s*x*fat,-.133+.041*(j%2),.741-.037*j,.019,.021,.019,6);
      }
      b.light=0;
    }
  }
  b.tag=5;

  b.light=mw;
  b.gloss=k===2||boss?1:0;
  b.oval(ink,0,-.254,.834,mw,.195,.087,small?8:16);
  b.light=0; b.gloss=.12;
  if(!small && !boss && castList[k].flight==='bounce') {
    // A growing sleep bubble with two specular glints.
    b.tag=15;b.light=.82;
    b.ring(0x9ffaff,0,0,0,.41,.033);
    b.oval(milk,-.19,.19,0,.092,.051,.043,8,0,0,.67);
    b.oval(milk,-.26,.045,0,.038,.038,.036,6);
    b.light=0;
  }
  if(!small && castList[k].flight==='tease'){
    // Fold the white flag into the palm when the bluff is over.
    b.tag=16;
    b.line(gold,0,-.21,0,0,1.04,0,.035);
    b.oval(gold,0,1.05,0,.076,.076,.076,8);
    b.light=.54;
    for(let j=0;j<7;j++) b.box(milk,.077+j*.145,.671,0,.151,.56,.047);
    b.light=0;
    b.tag=10;
    b.oval(0xff6689,0,-.39,.925,.122,.18,.052,10);
    b.line(0xb12755,0,-.31,.971,0,-.464,.977,.009,.003);
  }
  b.tag=3;
  if(!small && (costume==='bear'||costume==='rabbit')) {
    // Stitched bow with a little button at the knot.
    const x=costume==='bear'?-.68:.56, y=costume==='bear'?.63:.77;
    for(const s of [-1,1]){
      b.oval(0xc42759,x+s*.118,y,.438,.158,.117,.084,8,0,0,s*.27);
      b.oval(0xff7792,x+s*.146,y+.034,.507,.072,.017,.016,6,0,0,s*.27);
    }
    b.oval(gold,x,y,.517,.076,.082,.054,8);
  }
  if(costume==='sailor') {
    b.tube(ink,0,.958,0,.52,.121,.53,14);
    b.oval(milk,0,1.094,0,.61,.197,.61,14);
    b.oval(0xfd4a3c,0,1.294,0,.114,.063,.114,8);
    b.nugget(gold,0,.974,.535,.099,.12,.071);
    if(!small) {
      b.ring(gold,0,1.006,0,.52,.026,Math.PI/2);
      for(const s of [-1,1]) b.line(0xee3153,0,-.711,.824,s*.61,-.49,.623,.064,.042);
      b.nugget(milk,0,-.697,.822,.104,.129,.093);
    }
  }
  if(costume==='flower') {
    for(let i=0;i<6;i++) {
      const a=TAU*i/6;
      b.oval(milk,.58+.211*Math.cos(a),.754+.211*Math.sin(a),.42,.163,.143,.071,8);
    }
    b.oval(gold,.58,.754,.526,.169,.169,.087,10);
  }
  if(costume==='flame') {
    for(let i=0;i<4;i++) {
      const x=i*.22-.34;
      b.line(i%2?0xffd238:0xff7821,x,.78,0,x+.33,1.39+.19*Math.sin(i*2),-.31,.238,.004,8);
    }
  }
  if(costume==='sprout') {
    b.line(0x438441,0,.85,0,0,1.36,0,.051);
    for(const side of [-1,1])
      b.oval(side<0?0x1cc781:0x89f332,.276*side,1.37,0,.362,.134,.103,10,0,0,side*.45);
  }
  if(k===GOLD || boss) {
    b.tag=boss?6:3;
    b.gloss=.75;
    b.tube(0x8d264b,0,1.086,0,.435,.213,.44,16);
    b.ring(gold,0,1.01,0,.463,.063,Math.PI/2);
    b.ring(0xffeb99,0,1.119,0,.458,.026,Math.PI/2);
    if(!small) for(let j=0;j<14;j++){
      const a=j*TAU/14;
      b.oval(j%2?milk:0xff7571,.486*Math.sin(a),1.066,.486*Math.cos(a),.034,.035,.034,6);
    }
    for(let i=0;i<7;i++) {
      const x=Math.sin(i*TAU/7), z=Math.cos(i*TAU/7);
      b.line(gold,.39*x,1,.39*z,.53*x,1.38,.53*z,.193,.014,5);
      b.nugget(0xfff292,.53*x,1.39,.53*z,.063,.079,.063);
    }
    b.nugget(milk,0,1.147,.53,.129,.182,.071);
    b.nugget(k===13?0x46cfef:k===14?0xa430ef:boss?0xe71856:0x00cba7,0,1.147,.565,.101,.151,.077);
  } else if(k===0 || k===3) {
    for(let i=0;i<3;i++) b.oval(color,.2*i-.18,.95,-.13,.158,.28+i*.033,.14,8,-.53,0,-.5);
  }
  if(boss) {
    b.tag=3;
    for(const s of [-1,1]) {
      const velvet=k===13?0x27316b:k===14?0xb12456:0x612165;
      b.oval(velvet,s*.39,-.655,.68,.423,.259,.19,10,0,0,s*.25);
      b.oval(gold,s*.46,-.571,.837,.218,.026,.036,8,0,0,s*.3);
      b.oval(0x351536,s*.33,-.711,.852,.137,.034,.027,8,0,0,-s*.26);
      if(!small) for(let j=0;j<5;j++) {
        const a=j*.246;
        b.oval(milk,s*.91*Math.sin(a),-.882+.24*a,.76*Math.cos(a),.107,.108,.101,8);
      }
    }
    b.nugget(0xffc84a,0,-.63,.91,.214,.197,.123);
    b.nugget(0x29dbcc,0,-.623,.986,.125,.137,.073);
  }
  if(boss && !small) {
    b.gloss=.48;
    if(costume==='horn'){
      b.tag=11;
      // The Baron's monocle and drooping watch chain.
      b.ring(gold,-.41,.14,.941,.309,.028);
      b.ring(milk,-.41,.14,.946,.278,.008);
      b.line(gold,-.705,.057,.898,-.763,-.26,.771,.017);
      b.line(gold,-.763,-.26,.771,-.574,-.52,.796,.017);
      b.nugget(milk,-.748,-.253,.782,.05,.077,.055);
    } else if(costume==='cat') {
      for(const s of [-1,1]){
        b.ring(gold,s*1.018,.212,.413,.12,.022);
        b.nugget(0x803ceb,s*1.033,.052,.425,.101,.154,.085);
        b.oval(milk,s*1.021,.078,.49,.028,.032,.024,6);
      }
      b.tag=12;
      // The Duchess opens her fan on the upstroke.
      for(let i=-5;i<=5;i++){
        const a=i*.19;
        const x=.78+.97*Math.sin(a),y=-.78+.97*Math.cos(a);
        b.line(i%2?0xb32e61:0xf64d92,.78,-.78,1.04,x,y,1.04,.026,.126,4);
        b.line(gold,.78,-.78,1.113,x,y,1.116,.009);
      }
      b.oval(gold,.78,-.78,1.094,.089,.095,.084,8);
    } else if(costume==='feast'){
      for(const s of [-1,1]){
        b.oval(0xf38633,s*.69,-.26,.671,.381,.29,.193,10);
        b.oval(0xffb363,s*.78,-.18,.84,.142,.087,.036,8);
        b.line(milk,s*.74,.826,0,s*1.01,1.365,0,.133,.088,8);
        b.oval(milk,s*.994,1.374,.02,.213,.18,.127,8);
      }
    } else if(costume==='twin'){
      for(let j=0;j<2;j++){
        const s=j?1:-1;
        b.oval(0x29699f,s*.67,.77,0,.255,.211,.245,10);
        b.ring(milk,s*.659,.791,.204,.135,.026);
        b.nugget(0xfe8967,s*.664,.783,.227,.085,.101,.077);
      }
    } else if(costume==='clock'){
      b.ring(gold,0,.526,.758,.238,.037);
      b.tube(ink,0,.526,.75,.217,.035,.217,16,Math.PI/2);
      for(let i=0;i<12;i++){
        const a=i*TAU/12;
        b.oval(milk,.177*Math.sin(a),.526+.177*Math.cos(a),.78,.013,.024,.012,6,0,0,-a);
      }
      b.tag=13;
      b.line(gold,0,.526,.789,0,.689,.789,.021);
      b.line(milk,0,.526,.792,.105,.503,.792,.023);
      b.tag=3;
      for(const s of [-1,1]) b.oval(milk,s*.3,-.372,.901,.357,.112,.116,10,0,0,s*.25);
    } else if(costume==='phantom'){
      for(const s of [-1,1]) {
        b.line(0x402175,s*.85,-.64,-.01,s*1.54,.79,-.39,.343,.029,7);
        b.line(gold,s*.89,-.531,.22,s*1.54,.79,-.39,.036,.013);
        b.shard(0x5affe8,s*1.54,.813,-.39,.087,.18,.087);
      }
    } else {
      // Treble pair sewn into the Maestro's velvet bow.
      for(const s of [-1,1]){
        b.oval(milk,s*.55,-.69,.875,.065,.042,.023,8);
        b.line(milk,s*.496,-.69,.876,s*.496,-.535,.877,.013);
      }
    }
    b.gloss=.2;
    for(const s of [-1,1]) {
      // Cross-sections from shoulder to wrist. The hand has its own
      // rigid transform so it cannot shear into the braced sleeve.
      b.tag=7;
      const sleeve=turn(Array.from({length:13},(_,i)=>[.188-.05*Math.sin(i*Math.PI/12),i/12]),10);
      b.add(sleeve,color,s,0,0);
      b.tag=8;
      b.ring(gold,s*.848,0,0,.196,.033,0,Math.PI/2);
      if(costume==='bat' && s>0) {
        b.line(ink,s,-.223,.2,s+.039,.18,.2,.069,.051);
        b.line(milk,s+.039,.18,.2,s+.128,1.14,.2,.037,.013);
        b.shard(gold,s+.128,1.14,.2,.072,.119,.071);
      }
      b.oval(color,s,0,0,.236,.244,.202,12);
      for(let i=0;i<3;i++) b.oval(color,s*1.13,-.137+i*.137,.09,.176,.096,.128,8);
    }
  }
  return b.geometry();
}

const motion=`
  float a=pose.x*4.2+pose.w, tug=pose.y, reel=pose.z;
  pattern=position.xy;
  if(part==9.) {
    p.y+=.042*sin(a*1.17+sign(p.x))+.109*tug+.085*expression.z;
    p.z-=.062*tug;
  }
  if(part==4.){
    float side=sign(p.x), tilt=finish.y;
    pattern=spin(-tilt)*(p.xy-vec2(side*finish.z,.14))/vec2(.207,.272);
    pattern-=expression.xy;
    p.y=.14+(p.y-.14)*face.x*(1.-expression.w*step(0.,side)*.91);
    p.x*=1.+.048*tug;
    p.z+=.024*tug;
  }
  if(part==5.) {
    pattern=(position.xy+vec2(0.,.254))/vec2(finish.z,.195);
    p.y=-.254+(p.y+.254)*face.y+.092*pattern.x*pattern.x*(1.-tug);
    p.z+=.024*tug;
    p.x*=face.z;
  }
  if(part==11.) {
    float slip=smoothstep(.22,.34,act.x);
    p.xy=spin(slip*.86)*(p.xy-vec2(-.732,-.236))+vec2(-.732,-.236);
    p.y-=slip*.34;
  }
  if(part==12.){
    float fan=.23+.77*smoothstep(-.63,.72,sin(a*1.74))*(1.-tug);
    p.xy=vec2(.78,-.78)+(p.xy-vec2(.78,-.78))*fan;
  }
  if(part==13.) p.xy=spin(-floor(clock*3.)*.5236)*(p.xy-vec2(0.,.526))+vec2(0.,.526);
  if(part==6.){
    p.y+=.039+.041*sin(1.49*a);
    p.xy=spin(.059*cos(a*1.49))*p.xy;
  }
  if(part==10.) {
    p.y+=.036*sin(a*3.);
    p.z-=.34*(1.-gesture.w);
    p.x+=.064*sin(a*2.);
  }
  if(part==15.) {
    p=p*act.z+vec3(.24+.24*act.z,-.25-.18*act.z,1.02);
  }
  vec3 flagHand=vec3(1.16,.19,.39);
  if(part==16.) {
    p.y+=p.x*.095*sin(4.*a-p.x*3.);
    p=flagHand+act.y*p;
  }
  if(part==2. || part==14.){
    float hand=sign(p.x);
    if(part==14.) {p=vec3(hand*finish.z*1.22,-.443,.182);details.z=0.;}
    vec3 mitten=p-vec3(hand*1.18,-.41,.15);
    p.x-=hand*.83;
    float paddle=.39*sin(a*1.62)+tug*(.43+.7*sin(a*4.9+hand));
    p.xy=spin(hand*paddle)*p.xy;
    p.x+=hand*.83;

    p=mix(p,mitten*.79+vec3(hand*.34,.12,1.01),gesture.x);
    if(hand<0.) p.y-=.63*gesture.y*smoothstep(.08,.78,sin(a*2.));
    p=mix(p,vec3(hand*.36,-.51,.92)+mitten*.81,gesture.z);
    if(hand>0.) p=mix(p,flagHand+mitten,act.y);
    if(part==14.) {
      vec3 socket=vec3(hand*.68*finish.z,-.124,.09);
      vec3 axis=normalize(p-socket);
      vec3 across=normalize(cross(axis,abs(axis.y)<.95?vec3(0.,1.,0.):vec3(0.,0.,1.)));
      vec3 vertical=cross(across,axis);
      p=mix(socket,p,position.y)+(position.x-hand)*across+position.z*vertical;
      n=normal.x*across+normal.z*vertical;
    }

  }
  float tail=smoothstep(.14,1.37,-p.y);
  float pulse=sin(a)*.047+sin(6.*a)*.036*tug;
  p.xz*=1.-pulse;
  p.y*=1.+pulse+tail*.084*sin(a+position.x*4.);
  p.x+=tail*.17*sin(a*1.48+position.y*2.);
  if(part==7. || part==8.) {
    float side=sign(position.x);
    vec4 hold=side<0.?leftPost:rightPost;
    vec3 root=vec3(side*.82,-.21,-.05);
    vec3 tip=mix(vec3(side*1.43,-.11+.32*sin(a*1.5+side),.24),hold.xyz,hold.w);
    if(part==8.) p=tip+position-vec3(side,0.,0.);
    else {
      float k=position.y;
      vec3 elbow=vec3(side*.23,-.29,0.)*hold.w;
      vec3 axis=normalize(tip-root+elbow*(1.-2.*k)*3.14);
      vec3 across=normalize(cross(axis,abs(axis.y)<.95?vec3(0.,1.,0.):vec3(0.,0.,1.)));
      vec3 vertical=cross(across,axis);
      p=mix(root,tip,k)+elbow*sin(k*3.14159)+across*(position.x-side)+vertical*position.z;
      n=across*normal.x+vertical*normal.z+axis*normal.y;
    }
  }
  if(part==1.) {
    paint*=mix(vec3(.29,.21,.64),vec3(1.26,1.13,1.13),smoothstep(-1.14,.53,position.y));
    paint+=vec3(.009,.013,.064);
  }

  // Each transverse loop follows a different point on the same centreline.
  // Draw out the skirt first. Hold the face together until the cheeks meet
  // the brass lip. The final wave travels up through the forehead and ears.
  if(tug>0. || reel>0. || bend.z>0.) {
    vec3 unpulled=p;
    bool arm=part==7. || part==8. || part==14. || part==2.;
    float height=arm?-.11:position.y;
    float strand=smoothstep(.18,1.34,-height);
    float neck=smoothstep(.02,.57,reel);
    float level=clamp((height+.52)/2.14,0.,1.);
    float swallow=smoothstep(.68+.18*level,.82+.18*level,reel);
    float section=arm?0.:mix(.09*tug,1.,strand*tug);
    float squeeze=smoothstep(.39,.55,reel)*(1.-smoothstep(.7,.83,reel));
    float entry=clamp(1.-.88/max(1.,length(lip)),.23,.95);
    float pull=mix(mix(section,max(section,entry),neck),1.,swallow);
    float wave=sin(pull*3.141593);
    float waist=1.-strand*tug*.83;
    p.xz*=waist*(1.+face.w*tug+.22*squeeze);
    p.y*=1.-.29*squeeze;
    p.xz=spin(strand*tug*(2.82+sin(3.*a)))*p.xz;
    vec3 arc=vec3(.38*sin(a*2.+height*1.8)+bend.x*3.,-.48+.21*cos(a*2.),0.);
    // Momentum carries caught ghosts around the stream before they snap in.
    arc.xy+=vec2(cos(bend.w),sin(bend.w))*bend.y*1.27;
    p=p*(1.-swallow)*mix(1.,.23,strand*tug)+lip*pull+arc*wave;
    // A plugged cheek rests on the physical brass lip. Compress along
    // the intake axis, leaving ears and hands kicking outside the bell.
    if(reel>.28 && part!=6.){
      vec3 axis=intake.xyz;
      vec3 cheek=p-lip;
      float width=min(1.,intake.w);
      vec3 rest=unpulled*width;
      if(part==7. || part==8.) rest.y+=.29*sin(a*4.)*width;
      rest-=axis*dot(axis,rest)*.56;
      rest+=axis*(.44*width);
      rest.x+=width*.046*sin(15.*a);
      float jam=smoothstep(.28,.55,reel)*(1.-smoothstep(.68,.9,reel));
      p=lip+mix(cheek,rest*(1.-swallow),jam*(1.-strand));
    }
    if(part==6. && bend.z>0.){
      float k=bend.z;
      p=position;
      p.xy=spin(k*7.)*(p.xy-vec2(0.,1.1))+vec2(0.,1.1);
      p=mix(p,lip,k)+sin(k*3.141593)*vec3(.7,1.,0.);
    }
  }
  // Both mittens meet at one point in wall space. Do this after the gulp
  // deformation so the elbows stretch while the joined hands stay together.
  if(part==2. || part==14.) {
    float side=sign(position.x);
    vec4 grip=side<0.?leftPost:rightPost;
    if(grip.w>0.){
      vec3 joined=grip.xyz;
      if(part==2.) {
        vec3 palm=position-vec3(side*1.22*act.w,-.443,.182);
        if(bend.z<0.) {
          // Raise the mitten, spread the fingertips, then fold them into the palm.
          float closed=smoothstep(-.54,.54,sin(3.7*clock));
          palm.xy=spin(2.68)*palm.xy;
          palm.y*=mix(1.8,.86,closed);
          palm.z+=closed*.14*smoothstep(.03,.23,palm.y);
          palm*=1.58;
        }
        joined+=palm;
        paint+=vec3(.38,.21,.067)*grip.w;
      } else {
        vec3 shoulder=vec3(side*.69*act.w,-.13,.06);
        shoulder+=lip*tug*.09;
        vec3 elbow=vec3(0.,-.32,.13);
        float k=position.y;
        vec3 axis=normalize(joined-shoulder+elbow*(1.-2.*k)*3.14);
        vec3 across=normalize(cross(axis,abs(axis.y)<.95?vec3(0.,1.,0.):vec3(0.,0.,1.)));
        vec3 up=cross(across,axis);
        joined=mix(shoulder,joined,k)+elbow*sin(k*3.14159)
          +across*(position.x-side)+up*position.z;
        n=across*normal.x+up*normal.z;
      }
      p=mix(p,joined,grip.w);
    }
  }
`;
// Painted glass eyes with an inset iris, reflected window and a second
// pin light. Soft boundaries stay legible on the much smaller jar puppets.
const surface=`
  // Perspective interpolation can return 3.9999998 for an entire
  // triangle painted with tag 4. Round before selecting the paint.
  float part=floor(details.x+.5);
  if(part==4.) {
    vec2 d=pattern;
    float r=length(d);
    vec3 ink=vec3(.013,.006,.04);
    float iris=(1.-smoothstep(.68,.86,r))*smoothstep(.38,.58,r)*clamp(.34-d.y,0.,1.);
    c=ink+iris*(.64*paint+vec3(.073,.08,.17));
    c+=vec3(.12,.11,.22)*smoothstep(.14,.96,d.y);
    c=mix(c,vec3(1.),1.-smoothstep(.238,.296,length(d-vec2(-.27,.32))));
    c+=vec3(.59,.97,1.)*(1.-smoothstep(.086,.158,length(d-vec2(.36,-.28))));
  } else if(part==5.) {
    vec2 d=pattern;
    c=vec3(.035,.006,.052)+vec3(.133,.002,.007)*max(-d.y,0.);
    float tongue=length((d+vec2(0.,.69))*vec2(.73,1.));
    c=mix(c,vec3(1.,.082,.21),1.-smoothstep(.426,.492,tongue));
    if(details.y>.5) {
      float fang=abs(abs(d.x)-.49)-.24*(d.y+.07);
      c=mix(c,vec3(1.,.95,.83),1.-smoothstep(-.016,.035,fang));
    }
  } else if(part<3. || part==7. || part==8. || part==14.) {
    float light=clamp(.5+.5*dot(n,vec3(-.39,.78,.49)),0.,1.);
    c+=vec3(.021,.031,.064)+.18*paint*(1.-light);
    c+=rim*(vec3(.25,.56,.82)+.29*paint);
    c+=vec3(.23,.21,.26)*smoothstep(.83,.99,light);
    c+=pose.y*.074*(1.+sin(clock*27.));
    if(part==1. && pattern.y<-.47) {
      float hem=pattern.y+.83+.094*cos(pattern.x*8.);
      float lace=1.-smoothstep(.019,.048,abs(hem));
      vec2 dotUV=vec2(fract(pattern.x*3.6+.5)-.5,(hem-.104)*3.6);
      float embroidery=1.-smoothstep(.088,.16,length(dotUV));
      c+=(lace*.25+embroidery*.50)*vec3(.73,1.,.95);
    }
  }`;

export function troupe(parent,cast,base) {
  const masked=sculpture(cast,2,false,true);
  const bodies=colors.map((_,k)=>sculpture(cast,k));
  const minis=colors.map((_,k)=>sculpture(cast,k,true));
  const inverse=new Quaternion(), local=vec();
  function puppet(group,small=false) {
    const pose=new Vector4(),face=new Vector4(1,1,1,0),lip=vec();
    const act=new Vector4();
    const expression=new Vector4(),intake=new Vector4(),gesture=new Vector4();
    const bend=new Vector4(),left=new Vector4(),right=new Vector4();
    const mat=lacquer({...base,pose:{value:pose},face:{value:face},lip:{value:lip},
      act:{value:act},gesture:{value:gesture},intake:{value:intake},expression:{value:expression},bend:{value:bend},leftPost:{value:left},rightPost:{value:right}},
      {motion,surface,cross:true,varyings:'varying vec2 pattern; uniform vec4 expression;'});
    mat.vertexShader='uniform vec4 bend,leftPost,rightPost,intake,gesture,act;\n'+mat.vertexShader;
    const mesh=new Mesh(bodies[0],mat);
    mesh.frustumCulled=false;
    mesh.visible=false;
    group.add(mesh);
    function animate(k,t,id,tug=0,reel=0,g=null,captive=-1) {
      mesh.visible=true;
      mesh.geometry=g?.thief?masked:(small?minis:bodies)[k];
      const a=t*4.2+id;
      const beat=g?.beat||0, gag=g?.act;
      const weight=smooth(beat/.16)*(1-smooth((beat-.84)/.16));
      const nap=gag==='nap'?weight:0, peek=gag==='peekaboo'?weight:0;
      const feint=gag==='surrender', sneeze=gag==='sneeze';
      const windup=sneeze?weight*(1-smooth((beat-.56)/.06)):0;
      const surprise=feint||sneeze?smooth((beat-.57)/.06)*weight:0;
      const panic=g?.holding?smooth(g.reach):0;
      act.set(g?.strain||0,feint?weight*(1-smooth((beat-.5)/.12)):0,
        nap*(.71-.32*Math.cos(beat*12.56)),castList[k].width);
      pose.set(t,tug,reel,id);
      const blink=smooth((Math.cos(a*.53)-.981)*62)*(1-tug);
      const coy=g?.state==='tease'||g?.state==='inspect';
      const startled=Math.min(1,tug+(g?.flee??0)*2+panic+surprise+(g?.escape||0)*2);
      const glance=Math.tanh(3*Math.sin(.61*a))*.107;
      const folded=captive<0?0:smooth((captive-.24)/.37)*(1-smooth((captive-2.1)*1.8));
      const laugh=g?.reaction==='laugh',song=(g?.singing||0)>0;
      const alarm=g?.reaction==='gasp' || g?.strain>0;
      const down=smooth((g?.strain||0)*6)*(1-smooth(((g?.strain||0)-.48)*5));
      expression.set(glance*(1-tug)+.164*(g?.looking||0),.046*Math.cos(a)-.19*down+.118*(g?.lookY||0),
        alarm?.92:coy?.5*(1+Math.sin(a)):0,coy?smooth((Math.sin(a)-.83)*6)*(1-tug):0);
      const flap=Math.abs(Math.sin(a*(song?4.8:2.62)));
      face.set((1-.94*blink+.33*startled)*(laugh?.31:1-.38*folded),
        (song||laugh?.44+.89*flap:.74+.26*Math.sin(a*2.02)+.59*startled)*(1-.73*folded),
        1+.14*Math.cos(a)-.24*tug,k===1?.32:0);
      if(g?.wall && g.knock>1.22) {
        expression.z=1;
        face.x=1.27;face.y=.89;face.z=.65;
      }
      face.x*=1-.92*Math.max(nap,windup);
      face.y*=1-.47*nap+.39*panic+.36*surprise;
      face.w+=windup*.28;
      const cover=k===0 && !g?.helper?smooth((tug-.38)*2)*(1-smooth(reel*2)):0;
      const tongue=feint?surprise:k===2 && (coy||laugh||tug>.1)?1-smooth(reel*3):0;
      gesture.set(Math.max(cover,peek),peek,folded,tongue);
      if(peek) expression.w=peek;
    }
    return {mesh,animate,lip,bend,left,right,intake};
  }
  const actors=Array.from({length:LIMIT},()=>puppet(parent));
  function pin(v,g,post,weight) {
    local.set(post.x,post.y,post.z+.064).sub(g).applyQuaternion(inverse).divideScalar(g.r);
    v.set(local.x,local.y,local.z,weight);
  }
  function clasp(a,g,other,helper) {
    const lead=helper.holding;
    const hand=g.x<other.x?a.right:a.left;
    local.lerpVectors(g,other,.5);
    local.y+=(g.r+other.r)*.06+.015*Math.sin(lead.age*23);
    local.z+=.024;
    local.sub(g).applyQuaternion(inverse).divideScalar(g.r);
    const reach=smooth(helper.reach)*(1-smooth((lead.reel-.07)/.29));
    hand.set(local.x,local.y,local.z,reach);
  }
  function update(state,eye,ray) {
    for(let i=0;i<LIMIT;i++) {
      const g=state.ghosts[i], a=actors[i], m=a.mesh;
      if(!g.live || g.r<.0001) {m.visible=false; continue;}
      const t=g.age,angle=g.serial*2.4+state.elapsed*8;
      m.position.set(g.x,g.y,g.z);
      m.scale.setScalar(g.r);
      const yaw=Math.atan2(eye.x-g.x,eye.z-g.z);
      m.rotation.set(-Math.atan2(eye.y-g.y,Math.max(.25,Math.hypot(eye.x-g.x,eye.z-g.z)))*.72,
        yaw+.14*Math.sin(3*t)+g.looking*.29,
        .14*Math.sin(4*t+g.serial)+g.tension*.15*Math.cos(33*t)-.24*g.vx,'YXZ');
      if(g.wall || g.escape) {
        const goal=g.wall?.point;
        const turn=Math.atan2((goal?.x??g.tx)-g.x,(goal?.z??g.tz)-g.z)-yaw;
        const weight=g.wall?1-smooth((g.knock-1.04)/.43):smooth(g.escape/.48);
        m.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*weight;
        if(g.wall && g.knock>1.04) m.rotation.z+=.44*(1-weight);
      }
      if(g.act) {
        const u=g.beat, w=smooth(u/.16)*(1-smooth((u-.84)/.16));
        switch(g.act) {
          case 'bat': m.rotation.z+=Math.PI*w;break;
          case 'bow': m.rotation.x+=1.02*w;m.rotation.y+=.44*Math.sin(u*6.28)*w;break;
          case 'nap': m.rotation.z+=.37*w;break;
          case 'surrender': m.rotation.z+=.21*w*Math.sin(u*25);break;
          case 'sneeze': m.rotation.x+=w*(-.45+1.3*smooth((u-.56)/.07));break;
          case 'peekaboo': m.rotation.z+=.31*w*Math.sin(u*10);break;
        }
      }
      if(g.holding) m.rotation.z+=g.looking*g.reach*(.29+.078*Math.sin(t*26));
      const twin=g.page && state.king===16;
      a.animate(twin?16:g.kind,t,g.serial,g.tension,g.reel,g);
      a.bend.set(g.whip,g.orbit,g.crown,angle);
      inverse.copy(m.quaternion).invert();
      if(royal(g.kind)||twin){
        const weight=g.kind===5?smooth((t-.54)/.84):0;
        pin(a.left,g,state.doors[1],weight*(1-smooth((g.strain-.25)/.06)));
        pin(a.right,g,state.doors[2],weight*(1-smooth((g.strain-.56)/.06)));
      } else {
        a.left.w=a.right.w=0;
        if((state.phase==='attract' || g.state==='again') && !g.tension && !g.reel) {
          a.bend.z=-1;
          a.right.set(1.49,.36,.57,1);
        }
        if(g.wall && g.knock>0 && g.knock<1.22) {
          const beat=Math.min(Math.abs(g.knock-.46),Math.abs(g.knock-.92));
          const reach=smooth(g.knock/.28)*(1-smooth((g.knock-.98)/.24));
          local.copy(g.wall.point).sub(g).applyQuaternion(inverse).divideScalar(g.r);
          local.multiplyScalar(1-.48*smooth(beat/.19));
          a.right.set(local.x,local.y,local.z,reach);
        }
        if(g.thief && g.age>1 && !g.exit) {
          const hand=g.side===1?a.left:a.right;
          pin(hand,g,g.thief,smooth((g.age-1)/.38)*(1-smooth(g.strain*2)));
          hand.y+=.12*Math.sin(g.age*21);
        }
        if(g.holding) clasp(a,g,g.holding,g);
        if(g.helper) clasp(a,g,g.helper,g.helper);
      }
      if(ray && (g.tension || g.reel || g.crown)){
        a.lip.copy(ray).sub(m.position).applyQuaternion(inverse).divideScalar(g.r);
        local.set(ray.dx,ray.dy,ray.dz).applyQuaternion(inverse);
        a.intake.set(local.x,local.y,local.z,.079/g.r);
      }
    }
  }
  return {update,puppet,dispose(){
    masked.dispose();
    for(const geo of bodies) geo.dispose();
    for(const geo of minis) geo.dispose();
  }};
}
