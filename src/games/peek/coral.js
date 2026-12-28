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

export function coralGarden(art,spots){
  const {part,box,lathe,ball,post}=art;
  const [anemone,chest,shell]=spots;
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
  part(0);
}
