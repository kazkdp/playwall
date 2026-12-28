const floor=-.345,navy=0x152454,pearl=0xfff8dc,gold=0xffb624;

// A little striped fish, facing down the local +x axis. The striped
// sections overlap the body so they read from above as well as the side.
export function reefFish({lathe,ball}){
  lathe(0xff7214,0,0,0,.064,.036,.025);
  for(const x of [-.031,.019]){
    lathe(navy,x,0,0,.013,.035,.025);
    lathe(pearl,x,0,0,.008,.037,.026);
  }
  lathe(0xffb333,-.069,0,0,.022,.031,.008);
  for(const s of [-1,1]){
    ball(navy,.043,.008,s*.018,.009);
    ball(0xffffff,.046,.011,s*.025,.003);
    lathe(0xff9b1c,-.007,-.01,s*.025,.019,.009,.009,.44);
  }
}

function whale({part,lathe,ball}){
  // Taper to the tail, with a pale countershaded chin and cheek freckles.
  const blue=0x3876d6;
  part(4);
  lathe(blue,.092,0,0,.492,.297,.291,0,undefined,22);
  lathe(0xaff6fa,.145,-.107,0,.427,.202,.267,0,undefined,20);
  lathe(blue,-.346,.019,0,.291,.151,.145,-.29);
  for(const s of [-1,1]){
    lathe(0x2a58ba,-.634,.151,s*.084,.168,.06,.119,-.27);
    lathe(0x6aaceb,-.663,.17,s*.105,.121,.044,.097,-.27);
    const z=s*.263;
    ball(navy,.265,.007,z,.048);
    ball(0xfffdf4,.278,.022,z+s*.04,.013);
    lathe(0xff9696,.174,-.055,s*.273,.046,.018,.011);
    for(let j=0;j<4;j++)ball(0x99d9ff,.105-.052*j,.102+.016*Math.sin(2*j),s*(.269-.007*j),.013);
    for(let j=0;j<=24;j++){
      const u=j/24;
      lathe(navy,.34+.205*u,-.064-.061*Math.sin(u*2.43),s*(.24-.07*u-.105*u*u),
        .012,.01,.016,0,[[-1,0],[0,1],[1,0]],6);
    }
    part(s<0?7:8);
    lathe(0x2959b8,-.118,-.128,s*.246,.201,.064,.089,.63);
    lathe(0x62bafa,-.17,-.178,s*.267,.13,.037,.078,.63);
    part(4);
  }
  lathe(0x12408a,.169,.286,0,.044,.012,.034);
  // A puff of bubbles from the blowhole, carried off by the current.
  part(9);
  for(let j=0;j<8;j++){
    const x=.087*Math.sin(j*2.4),y=.039*j,r=.021+.005*(j%4);
    ball(0x72f2ff,x,y,0,r);
    ball(0xfaffff,x-.006,y+.007,r*.77,r*.33);
  }
  part(0);
}

export function coralGarden(art,spots){
  const {part,box,lathe,ball,post}=art;
  const [anemone,chest,shell]=spots;
  // Kelp and fans wrap around the viewer, leaving a channel for the calf.
  for(let j=0;j<14;j++){
    const a=j*2.4,r=2.43+.77*Math.sin(j*5),x=r*Math.sin(a),z=r*Math.cos(a);
    lathe(j%2?0x215285:0x313d87,x,floor,z,.47,.23,.36);
    part(10);
    for(let i=-1;i<=1;i++){
      const h=.36+.21*Math.cos(a+i)+.18*(j%2);
      lathe(i?0x07858c:0x2bd2aa,x+i*.12,floor+h,z,.079,h+.08,.05,-.2*i);
    }
    part(0);
  }
  for(const s of [-1,1]){
    const x=s*.72,z=-.88;
    lathe(0x5154ac,x,floor,z,.331,.21,.29);
    for(let j=-2;j<=2;j++){
      const y=-.011+.094*Math.cos(j*2+s);
      const c=j%2?0xff5965:0xff8b63;
      lathe(c,x+.074*j,y-.124,z,.039,.234,.046,-j*.31);
      for(const d of [-1,1]){
        lathe(c,x+.099*j+d*.049,y+.013,z,.025,.081,.025,-d*.74);
        ball(0xffbd91,x+.099*j+d*.095,y+.071,z,.026);
      }
    }
    for(let k=0;k<4;k++){
      const px=x-.15+s*k*.067,py=-.14+.045*Math.sin(k*7);
      post(0xff9926,px,floor,z+.203,.025,py-floor,.039);
      post(0xffd749,px,py,z+.203,.045,.024);
      post(0x9e423b,px,py+.024,z+.203,.028,.001);
    }
  }

  // A swaying anemone on a rock.
  part(1);
  lathe(0x57378c,anemone.x,-.284,anemone.z,.104,.072,.088);
  for(let k=0;k<13;k++){
    const a=k*2.4,x=anemone.x+.066*Math.cos(a),z=anemone.z+.053*Math.sin(a);
    const height=.074+.025*Math.sin(k*7);
    lathe(k%2?0xf53783:0xc041ba,x,-.245+height,z,.023,height+.016,.025,-.19*Math.cos(a));
    ball(k%2?0xffc2af:0xff8185,x+.017*Math.cos(a),-.245+height*2,z,.024);
  }
  // A sea chest with a curved lid, brass straps, rivets and a keyhole.
  part(2);
  const z=chest.z;
  box(0x572a49,0,-.234,z,.099,.109,.076);
  box(0xb6522e,0,-.132,z,.096,.026,.079);
  for(let j=0;j<5;j++)box(j%2?0xa94b31:0xcd6937,0,-.319+.041*j,z,.098,.018,.078);
  lathe(0xae492d,0,-.132,z,.101,.071,.078,0,[[0,1],[.48,.95],[.89,.8],[1,0]],16);
  for(const s of [-1,1]){
    box(gold,s*.072,-.223,z,.012,.113,.082);
    lathe(gold,s*.072,-.125,z,.015,.06,.066);
    for(let j=0;j<3;j++)ball(0xffe184,s*.072,-.292+j*.078,z+.083,.006);
  }
  for(const y of [-.328,-.167])box(0xffc935,0,y,z,.103,.011,.084);
  box(gold,0,-.183,z+.09,.028,.033,.009);
  ball(navy,0,-.176,z+.098,.01);
  box(navy,0,-.191,z+.099,.005,.009,.002);
  // A scallop unfurled around a single luminous pearl.
  part(3);
  for(let i=-4;i<=4;i++){
    const a=i*.148;
    lathe(i%2?0x884bcd:0xcd80fa,shell.x+.066*Math.sin(a),-.278+.111*Math.cos(a),
      shell.z-.025,.025,.119,.031,-a);
  }
  lathe(0x9a54c9,shell.x,-.301,shell.z,.101,.043,.083);
  lathe(0xf698c8,shell.x,-.275,shell.z,.099,.024,.086);
  ball(0xffe7f7,shell.x,-.215,shell.z+.036,.052);
  ball(pearl,shell.x-.016,-.196,shell.z+.075,.014);
  whale(art);
}
