const floor=-.345,cream=0xfffadd,ink=0x1b1743;

// Modelled in metres. The same firefly visits the frog and the real room.
export function firefly({ball,lathe}){
  lathe(0xe6ff51,0,-.009,0,.016,.023,.016);
  ball(0x382454,0,.012,.002,.015);
  for(const s of [-1,1]){
    lathe(0x9ef5ff,s*.023,.011,0,.009,.022,.005,-s*.89);
    ball(cream,s*.006,.014,.014,.004);
  }
}

function frog(art){
  const {ball,part,lathe}=art;
  const green=0x39d89d,lime=0x86ec76;
  part(4);
  // Folded legs and splayed toes on a water lily.
  lathe(green,0,.131,0,.204,.154,.161);
  lathe(0xffeb90,0,.118,.059,.152,.12,.122);
  for(const s of [-1,1]){
    lathe(0x1aaa83,s*.206,.101,0,.079,.141,.092,-s*.77);
    lathe(green,s*.135,.103,.115,.045,.109,.047,-s*.2);
    for(let j=-1;j<=1;j++)lathe(lime,s*.123+j*.034,.027,.157,.024,.023,.065,-j*.16);
  }
  lathe(green,0,.278,0,.286,.16,.2,0,undefined,18);
  lathe(lime,0,.244,.055,.259,.115,.162,0,undefined,16);
  lathe(ink,0,.219,.213,.052,.031,.013);
  lathe(0xff7981,0,.211,.223,.034,.015,.007);
  for(const s of [-1,1]){
    ball(green,s*.135,.39,.024,.119);
    ball(cream,s*.135,.397,.076,.096);
    ball(0x277663,s*.032,.318,.19,.009);
    part(7);
    ball(ink,s*.13,.391,.15,.052);
    ball(0xffffff,s*.13-.014,.411,.192,.015);
    part(8);
    lathe(0x70ed85,s*.195,.252,.133,.073,.064,.054);
    lathe(0xff9f8f,s*.195,.258,.182,.041,.019,.011);
    part(4);
  }
  // Keep the bug separate from the frog so it can fly away on the puff.
  part(9);firefly(art);part(0);
}

export function fireflyHollow(art,spots){
  const {part,lathe,ball,post,box}=art;
  const [bells,lamp,fern]=spots;
  // Dark banks, cattails and lily pads below the moon.
  lathe(0x11605e,0,floor,-1.13,.57,.052,.37,0,undefined,20);
  lathe(0x31ad83,0,floor+.042,-1.13,.56,.023,.366,0,undefined,20);
  for(const s of [-1,1]){
    const x=s*.83;
    lathe(0x213669,x,floor,-.85,.35,.19,.45);
    for(let i=0;i<5;i++){
      const a=i*.71,px=x+.085*(i-2),z=-.96+.147*Math.cos(a);
      const h=.48+.21*Math.sin(4*i+s);
      post(0x258c89,px,floor,z,.012,h);
      lathe(0x964177,px,floor+h,z,.039,.122,.039);
      lathe(0xffb456,px,floor+h+.065,z,.031,.061,.032);
      lathe(0x19afa0,px+s*.063,-.096,z+.035,.036,.256,.034,-s*.3);
    }
    for(let j=0;j<3;j++){
      const px=s*(.43+j*.24),z=-.54-.45*j;
      lathe(0x198b80,px,floor+.016,z,.14,.021,.135);
      for(let k=0;k<7;k++){
        const a=k*Math.PI*2/7;
        lathe(k%2?0xb88bff:0xfdafef,px+.049*Math.sin(a),floor+.071,z+.049*Math.cos(a),
          .033,.063,.027,-.87*Math.sin(a));
      }
      ball(0xffdc6c,px,floor+.097,z,.033);
    }
  }
  // Drifting lights get an explicit part. Never animate bright surfaces on
  // a cover, the ear or a visitor as if they were free fireflies.
  part(10);
  for(let i=0;i<58;i++){
    const a=i*2.4,r=1.38+.66*Math.sin(7*i);
    ball(0xffef61,r*Math.sin(a),.35+.57*Math.sin(1.74*i),r*Math.cos(a),.009+.004*Math.cos(i));
  }

  // Three drooping moonbells on a leafy tuft.
  part(1);
  for(let i=-1;i<=1;i++){
    const x=bells.x+.056*i,z=bells.z+.028*i,y=-.128-.048*Math.abs(i);
    lathe(0x2faa8e,bells.x+.028*i,-.218,z,.009,.128,.009,-.29*i);
    lathe(0x26c8a5,bells.x+.043*i,-.265,z,.032,.077,.039,-.58*i);
    lathe(i?0x9350d2:0xbe75ff,x,y,z,.048,.064,.05,0,
      [[-.88,0],[-.88,1],[-.43,.75],[.38,.76],[.84,.51],[1,0]],12);
    lathe(0xf1a3ff,x,y-.054,z,.048,.014,.051);
    ball(0xffce59,x,y-.081,z+.031,.017);
    ball(0x78e3c0,x,y+.049,z,.021);
  }
  // Lift the brass lantern by its arched handle.
  part(2);
  const z=lamp.z;
  post(0x783555,0,floor,z,.094,.034,.085,12);
  lathe(0xffce51,0,-.213,z,.078,.117,.078,0,
    [[-1,0],[-.9,.78],[-.58,1],[.58,1],[.9,.78],[1,0]],14);
  lathe(0xffeb89,0,-.212,z,.079,.099,.08,0,
    [[-1,0],[-.65,.94],[-.28,1],[.28,1],[.65,.94],[1,0]],14);
  // Crossed brass strips on the front of the lantern.
  for(const s of [-1,1])for(const d of [-1,1])
    box(0xbe6628,s*.035,-.214+d*.041,z+.082,.055,.004,.004,s*d*.86);
  ball(0xffab2b,0,-.214,z+.082,.013);
  for(const s of [-1,1])post(0xa35632,s*.075,-.312,z+.032,.009,.196);
  for(const y of [-.315,-.134])post(0xffa23d,0,y,z,.093,.016,.093,14);
  post(0x623455,0,-.12,z,.097,.049,.029,12);
  for(let i=-5;i<=5;i++){
    const a=i*.326;
    box(0xffbb54,.038*Math.sin(a),-.077+.036*Math.cos(a),z,.008,.007,.006,-a);
  }

  // A pair of curled fiddleheads with alternating mint-coloured leaves.
  part(3);
  for(const s of [-1,1]){
    const x=fern.x+s*.034,y=s<0?-.106:-.15;
    post(0x13948c,x,floor,fern.z,.013,y-floor);
    for(let j=0;j<6;j++){
      const d=j%2?1:-1;
      lathe(j%2?0x38ddad:0x12bba6,x+d*.026,-.309+j*.028,fern.z+.007*j,
        .019,.045,.022,-d*.92);
    }
    for(let i=0;i<16;i++){
      const a=i*.39,r=.043-i*.0019;
      ball(i<9?0x65edbe:0xb9f579,x+s*(.03-r*Math.cos(a)),y+r*Math.sin(a),fern.z,.014);
    }
  }
  part(0);
  frog(art);
}
