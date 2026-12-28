// Cloud Sea. The crease and contrasting wing tips stay legible in flight.
// The nose points along local +Z.
export function glider({vertex}){
  const nose=[0,0,.093],keel=[0,-.025,-.054];
  for(const s of [-1,1]){
    const fold=[s*.012,0,-.056],tip=[s*.078,.022,-.065];
    const stripe=[s*.059,.016,-.063];
    for(const p of [nose,keel,fold])vertex(p,0xce3463,.82);
    for(const p of [nose,fold,stripe])vertex(p,0xfff4bb,s<0?.85:1);
    for(const p of [nose,stripe,tip])vertex(p,0xff475e,1);
  }
}

export function cloudSea({lathe,post,box,ball,part,vertex},spots,cloud){
  const milk=0xfff9ed,berry=0xee3260,lemon=0xffc132,mint=0x36dad3;
  const indigo=0x414188,ground=-.345;
  function balloon(x,y,z,s,c){
    const skin=[[-1,.25],[-.46,.84],[.1,1],[.56,.89],[.89,.55],[1,0]];
    function point(i,[h,r]){
      const a=i*Math.PI/10,d=s*r*(i%2?1:.94);
      return [x+d*Math.sin(a),y+s*h*1.1,z+d*Math.cos(a)];
    }
    for(let i=0;i<20;i++){
      const paint=i%4<2?milk:c;
      for(let j=1;j<skin.length;j++){
        const a=point(i,skin[j-1]),b=point(i+1,skin[j-1]);
        const d=point(i,skin[j]),e=point(i+1,skin[j]);
        const light=.67+.076*j+.079*Math.cos((i+5)*Math.PI/10);
        for(const p of [a,b,d,b,d,e])vertex(p,paint,light);
      }
    }
    post(lemon,x,y-1.18*s,z,.32*s,.19*s,.42*s);
    for(const j of [-1,1])box(indigo,x+j*.28*s,y-1.37*s,z,.032*s,.28*s,.032*s,-j*.12);
    post(0xb85730,x,y-2.08*s,z,.35*s,.53*s,.445*s);
    post(lemon,x,y-1.65*s,z,.46*s,.12*s);
  }
  // A bank of rolling clouds with balloons in the gaps.
  for(let i=0;i<15;i++){
    const a=i*2.4;
    cloud(Math.cos(a)*2.31,ground-.095,Math.sin(a)*2.31,.54);
  }
  part(10);
  balloon(-1.35,.51,-2.39,.234,mint);
  balloon(1.5,1.05,-2.86,.32,lemon);
  balloon(1.56,.32,-2.16,.128,berry);

  // A drifting lamb with a gold bell. Each lock is a separate joint
  // so a gust can blow the fleece off in a ring around the little lamb.
  const wool=0xffffea,skin=0x684675,hoof=0x382850;
  part(4);
  lathe(0xe89899,0,0,0,.196,.154,.16);
  for(const s of [-1,1]){
    lathe(skin,s*.177,.112,.119,.104,.045,.05,s*.36);
    lathe(0xff9f9f,s*.203,.12,.15,.057,.025,.02,s*.36);
  }
  lathe(skin,0,.059,.178,.146,.14,.103,0,undefined,16);
  lathe(0xffc0af,0,.007,.259,.087,.052,.034);
  for(const s of [-1,1]){
    ball(hoof,s*.058,.087,.273,.023);
    ball(milk,s*.058-.007,.096,.29,.007);
    ball(skin,s*.025,.018,.291,.007);
  }
  for(let i=-1;i<=1;i++)ball(wool,i*.066,.181+.024*(1-i*i),.213,.054);
  lathe(berry,0,-.064,.127,.145,.033,.091);
  ball(lemon,0,-.104,.218,.039);
  ball(hoof,0,-.118,.254,.008);
  part(7);
  for(const s of [-1,1])for(const k of [-1,1]){
    const x=s*(.104+.026*k),z=k*.08;
    lathe(skin,x,-.174,z,.039,.098,.038);
    lathe(hoof,x,-.251,z,.049,.045,.051);
  }
  for(let i=0;i<12;i++){
    part(11+i);
    const a=i*Math.PI/6,x=.211*Math.cos(a),y=.142*Math.sin(a);
    lathe(i%2?wool:0xffeddf,x,y,-.035,.115,.12,.17);
    ball(wool,x*.85,y*.86,.045,.105);
  }

  // Slide the striped balloon, lift a rainbow, or push the windmill.
  const [basket,rainbow,mill]=spots;
  part(1);
  balloon(basket.x,-.149,basket.z,.094,berry);
  part(2);
  const z=rainbow.z;
  for(let i=0;i<3;i++){
    const y=ground+.049+i*.057;
    const r=.106-.009*i;
    lathe(i===1?0xaadbff:milk,0,y,z,r,.061,.086);
    for(const s of [-1,1])ball(i===1?0xcdf4ff:milk,s*.054,y+.014,z+.048,.044);
  }
  for(const [i,c] of [berry,lemon,mint,0x7d72f9].entries()){
    const r=.093-i*.017;
    for(let j=-7;j<=7;j++){
      const a=j*Math.PI/14;
      box(c,r*Math.sin(a),-.15+r*Math.cos(a),z,.011+r*.02,.009,.028,-a);
    }
  }
  for(const s of [-1,1])for(let j=-1;j<=1;j++)
    ball(milk,s*.068+j*.019,-.157+(j?0:.011),z+.032,.023);
  part(3);
  const x=mill.x;
  post(0x208ebc,x,ground,z,.081,.201,.052,14);
  post(mint,x,ground+.014,z,.082,.019,.08,14);
  post(berry,x,-.152,z,.076,.085,.014,14);
  lathe(indigo,x,-.297,z+.073,.025,.044,.009);
  ball(lemon,x+.009,-.303,z+.084,.005);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.62;
    box(indigo,x-.053*Math.sin(a),-.155+.053*Math.cos(a),z+.078,.008,.056,.008,a);
    box(i%2?lemon:milk,x-.069*Math.sin(a),-.155+.069*Math.cos(a),z+.084,.021,.039,.007,a);
  }
  ball(berry,x,-.155,z+.09,.023);
  part(0);
}
