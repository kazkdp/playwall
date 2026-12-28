// Moonrise. A pair of tilted ice rings round a tiny striped gas giant.
export function planet({lathe,vertex}){
  lathe(0xff9154,0,0,0,.048,.044,.048,-.28,undefined,14);
  lathe(0xffce69,0,0,0,.049,.015,.049,-.28,undefined,14);
  function point(i,r){
    const a=i*Math.PI/12,x=r*Math.cos(a),z=r*Math.sin(a);
    return [.96*x,-.28*x-.27*z,.96*z];
  }
  for(const [inner,outer,c] of [[.059,.076,0xffe99c],[.08,.085,0xff998d]]){
    for(let i=0;i<24;i++){
      const a=point(i,inner),b=point(i,outer),d=point(i+1,inner),e=point(i+1,outer);
      for(const p of [a,b,d,b,d,e])vertex(p,c,1);
    }
  }
}

export function moonrise({lathe,post,box,ball,part},spots,spot){
  const milk=0xfffaf0,navy=0x20234c,steel=0x6473ac,gold=0xffb324;
  const coral=0xff4456,ice=0x8cffff,ground=-.345;
  const round=[[-1,0],[-1,.62],[-.78,.93],[-.51,1],[.51,1],[.78,.93],[1,.62],[1,0]];

  // Crater lips, a moon base and two blue arrays on the far ridge.
  for(let i=0;i<12;i++){
    const a=i*2.4,d=.77+(i%4)*.47,r=.11+.084*(i%3);
    const x=Math.sin(a)*d,z=Math.cos(a)*d;
    post(0xd3cef0,x,ground,z,r,.15*r,.81*r,14);
    post(0x655f97,x,ground+.15*r,z,.72*r,.001,.72*r,14);
  }
  const base=1.18,far=-2.7;
  post(steel,base,ground,far,.46,.32,.4,16);
  lathe(0xceeafb,base,-.04,far,.41,.37,.41,0,[[0,1],[.54,.84],[.88,.5],[1,0]],16);
  for(let i=-2;i<=2;i++){
    const a=i*.57;
    ball(ice,base+.394*Math.sin(a),-.12,far+.394*Math.cos(a),.056);
  }
  post(navy,base,.28,far,.022,.37);
  ball(coral,base,.66,far,.054);
  for(const [x,y,z] of [[-.88,.08,-1.7],[1.92,.25,-2.1]]){
    post(steel,x,ground,z,.032,y-ground);
    box(0xbbc4ff,x,y,z,.283,.147,.032);
    for(let j=-2;j<=2;j++)for(const s of [-1,1])
      box(0x3053ae,x+j*.109,y+s*.069,z+.034,.049,.062,.005);
  }

  // The little robot reaches up to catch its own head.
  spot(0,-1.29,.26,.14);
  part(4);
  lathe(0x39bdd8,0,-.082,0,.15,.124,.116,0,round,14);
  lathe(milk,0,-.072,.082,.127,.096,.057);
  for(let i=-1;i<=1;i++)ball([coral,gold,0x50eab9][i+1],i*.049,-.07,.133,.02);
  for(const s of [-1,1]){
    lathe(navy,s*.078,-.21,0,.043,.052,.046);
    lathe(gold,s*.085,-.25,.026,.072,.048,.103,0,round);
  }
  part(7);
  for(const s of [-1,1]){
    ball(steel,s*.152,-.056,0,.046);
    lathe(milk,s*.208,-.056,0,.087,.037,.043);
    ball(gold,s*.296,-.056,0,.058);
    ball(gold,s*.273,-.008,.017,.025);
  }
  part(8);
  lathe(milk,0,.193,0,.233,.158,.147,0,round,18);
  lathe(navy,0,.19,.092,.205,.121,.086,0,round,18);
  for(const s of [-1,1]){
    lathe(gold,s*.23,.189,0,.045,.083,.083);
    lathe(ice,s*.085,.203,.172,.026,.041,.013);
    lathe(0xff7a94,s*.134,.152,.156,.022,.01,.009);
  }
  for(let i=-2;i<=2;i++)ball(ice,i*.015,.148+i*i*.004,.177,.009);
  post(steel,0,.343,0,.01,.096);
  ball(coral,0,.444,0,.034);
  ball(milk,-.009,.455,.029,.009);

  // A cluster of cut crystals, a lifting rocket and a spare space helmet.
  const [rock,ship,helm]=spots;
  part(1);
  lathe(steel,rock.x,-.3,rock.z,.107,.057,.083);
  for(const i of [-1,1,0]){
    const x=rock.x+.055*i,z=rock.z+(i?.008:-.009);
    const h=i===0?.139:i<0?.106:.089;
    lathe(i?0x408bf7:0x28e1e7,x,-.318+h,z,.043,h,.052,-i*.23,
      [[-1,0],[-.81,.82],[.58,1],[1,0]],6);
    lathe(ice,x-.009,-.306+h,z+.046,.006,h*.51,.005,-i*.23);
  }
  for(const s of [-1,1])lathe(0x9284ff,rock.x+s*.027,-.274,rock.z+.057,
    .036,.059,.031,-s*.3,[[-1,0],[-.31,1],[.49,.85],[1,0]],6);
  part(2);
  const z=ship.z;
  post(navy,0,ground,z,.051,.059,.035);
  lathe(milk,0,-.213,z,.066,.089,.066,0,round,16);
  post(coral,0,-.145,z,.066,.101,.012,16);
  post(0x24bed5,0,-.279,z,.064,.025,.067,16);
  for(const s of [-1,1])lathe(coral,s*.074,-.275,z,.026,.073,.039,s*.19);
  lathe(gold,0,-.18,z+.064,.044,.044,.012);
  lathe(0x1e457f,0,-.18,z+.074,.033,.033,.009);
  ball(ice,-.012,-.168,z+.083,.009);
  part(3);
  const x=helm.x;
  for(let i=0;i<3;i++)post(i===1?gold:navy,x,ground+i*.025,z,.083,.026,.083,14);
  lathe(milk,x,-.172,z,.097,.113,.09,0,round,16);
  lathe(gold,x,-.168,z+.042,.091,.09,.057,0,undefined,16);
  lathe(0x263872,x,-.168,z+.054,.083,.079,.054,0,undefined,16);
  for(const s of [-1,1])lathe(steel,x+s*.096,-.177,z,.015,.046,.046);
  lathe(0x67dbff,x-.03,-.135,z+.097,.03,.01,.004,.53);
  ball(milk,x+.024,-.126,z+.096,.008);
  part(0);
}
