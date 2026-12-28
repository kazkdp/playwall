const floor=-.345,cream=0xfffadd;

// Modelled in metres.
export function firefly({ball,lathe}){
  lathe(0xe6ff51,0,-.009,0,.016,.023,.016);
  ball(0x382454,0,.012,.002,.015);
  for(const s of [-1,1]){
    lathe(0x9ef5ff,s*.023,.011,0,.009,.022,.005,-s*.89);
    ball(cream,s*.006,.014,.014,.004);
  }
}

export function fireflyHollow(art,spots){
  const {part,lathe,ball,post,box}=art;
  const [bells,lamp,fern]=spots;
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
}
