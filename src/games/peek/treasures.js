// The bases of the new hiding places occupy the same three reach lanes.
// Keep handles and decorative pieces in the part that moves with them.
const floor=-.345,gold=0xffb52b,milk=0xfff2bc,ink=0x3e274a,leaf=0x318351;
const {sin,cos,PI}=Math;

export function hillCovers({part,lathe,post,ball,box},[pot,jar,boot]){
  const z=pot.z;
  // A potted sunflower with an overlapping double row of petals.
  part(1);
  post(0xbd5638,pot.x,floor,z,.056,.116,.083,16);
  post(0xfb8658,pot.x,-.245,z,.09,.032,.09,16);
  post(leaf,pot.x,-.222,z,.014,.115);
  for(const s of [-1,1])lathe(0x79bd35,pot.x+s*.045,-.197,z,.042,.018,.014,s*.44);
  for(let j=0;j<16;j++){
    const a=j*PI/8;
    lathe(j%2?gold:0xffe44a,pot.x-.064*sin(a),-.143+.064*cos(a),z+.019*(j%2),.022,.04,.014,a);
  }
  lathe(0x803b27,pot.x,-.143,z+.032,.057,.057,.024);
  for(let j=0;j<13;j++){
    const a=j*2.4,r=.012*Math.sqrt(j);
    ball(0xcf7333,pot.x+r*sin(a),-.143+r*cos(a),z+.052,.008);
  }
  // Honey crock with a gingham cloth cap and a striped bee label.
  part(2);
  lathe(0xe88819,0,-.211,jar.z,.103,.134,.094,0,
    [[-1,0],[-1,.72],[-.65,1],[.51,1],[.78,.66],[1,.68],[1,0]],18);
  post(0xe53544,0,-.138,z,.099,.064,.077,16);
  post(milk,0,-.116,z,.091,.013,.091,16);
  for(let i=0;i<14;i++){
    const a=i*PI/7;
    lathe(i%2?0xfff9dd:0xff7781,.087*sin(a),-.12,z+.087*cos(a),.012,.037,.012);
  }
  post(0x9e422a,0,-.08,z,.08,.028);
  ball(gold,0,-.049,z,.022);
  lathe(milk,0,-.221,z+.09,.053,.052,.01);
  for(const s of [-1,1])lathe(0x88dcea,s*.016,-.206,z+.1,.012,.018,.005,-s*.36);
  lathe(gold,0,-.23,z+.1,.034,.02,.008);
  for(const s of [-1,1])box(ink,s*.01,-.23,z+.108,.005,.018,.002);
  // A blue rain boot with a little daisy embroidered on the toe.
  part(3);
  const x=boot.x;
  post(0x1785bd,x-.024,floor,z,.071,.241,.075,14);
  post(0x2bded4,x-.024,-.116,z,.082,.047,.082,14);
  post(0x18446e,x-.024,-.07,z,.064,.002);
  lathe(0x26b7d8,x+.029,-.282,z,.077,.055,.075);
  lathe(0x173966,x,-.324,z,.108,.021,.081);
  for(let j=0;j<6;j++)ball(milk,x-.022+.028*sin(j*PI/3),-.203+.028*cos(j*PI/3),z+.07,.014);
  ball(gold,x-.022,-.203,z+.082,.017);
}

export function mesaCovers({part,post,lathe,ball},[urn,cactus,stone]){
  const z=urn.z;
  part(1);
  lathe(0xcc4933,urn.x,-.21,z,.1,.135,.093,0,
    [[-1,0],[-1,.65],[-.48,.99],[.16,.97],[.55,.54],[1,.5],[1,0]],16);
  for(const [h,r,c] of [[-.279,.101,0x2f98a1],[-.222,.1,milk],[-.095,.067,0x293e67]]){
    post(c,urn.x,h,z,r,.022,r,16);
  }
  for(let j=0;j<12;j++){
    const a=PI*j/6;
    lathe(gold,urn.x+.098*sin(a),-.237,z+.095*cos(a),.01,.016,.01);
  }
  part(2);
  post(0xd26938,0,floor,z,.065,.085,.089,16);
  post(0xfc974b,0,-.274,z,.092,.024);
  lathe(0x208465,0,-.162,z,.051,.119,.065);
  for(const s of [-1,1]){
    lathe(0x297957,.06*s,-.191,z,.044,.026,.036,s*.42);
    lathe(0x4ba953,.081*s,-.151+.018*s,z,.026,.069,.029);
    ball(0xff3a67,.081*s,-.088+.018*s,z,.019);
  }
  for(let j=0;j<6;j++)ball(0xfedd78,.019*sin(j*2.4),-.211+.024*j,z+.061,.006);
  for(let j=0;j<5;j++)ball(0xff707b,.023*sin(j*1.257),-.05,z+.024*cos(j*1.257),.017);
  part(3);
  // A cut geode, with layers of mineral around a crystalline heart.
  for(const [i,c] of [0x6c3745,0xffc582,0x38d9ce,0x166e92,0x143469].entries()){
    lathe(c,stone.x,-.197,z+i*.016,.108-i*.012,.15-i*.015,.06-i*.008,0,undefined,12);
  }
  for(let j=-1;j<=1;j++)lathe(j?0x88caff:0xeefaff,stone.x+.028*j,-.223,z+.092,
    .017,j?.037:.062,.016,-.33*j,[[-1,0],[-.85,1],[.52,.93],[1,0]],6);
}

export function keepCovers({part,box,lathe,post,ball},[shield,tower,crown]){
  const z=tower.z;
  part(1);
  for(const [i,c] of [gold,0xaa1940,0xd7354c].entries()){
    lathe(c,shield.x,-.197,z+i*.021,.104-i*.011,.15-i*.016,.033,0,
      [[-1,0],[-.59,.8],[-.14,1],[.81,1],[1,.07],[1,0]],12);
  }
  for(const a of [-.73,.73])lathe(milk,shield.x,-.196,z+.076,.017,.093,.01,a);
  ball(gold,shield.x,-.196,z+.085,.025);
  part(2);
  post(0xf2b980,0,floor,z,.082,.182,.071,14);
  post(0x8a4851,0,floor,z,.092,.03);
  post(gold,0,-.181,z,.093,.027);
  post(0x6545cd,0,-.156,z,.103,.132,.006,14);
  ball(gold,0,-.03,z,.017);
  for(const x of [-.031,.031])lathe(ink,x,-.22,z+.066,.015,.032,.01);
  part(3);
  box(0x561755,crown.x,-.301,z,.098,.044,.077);
  box(0xb4355d,crown.x,-.263,z,.104,.017,.086);
  post(gold,crown.x,-.255,z,.082,.099,.095,14);
  post(0xffe76e,crown.x,-.243,z,.092,.02);
  for(let j=0;j<8;j++){
    const a=j*PI/4,dx=crown.x+.083*sin(a),dz=z+.083*cos(a);
    post(0xffd448,dx,-.16,dz,.025,.094,.003,6);
    ball(j%2?0xcf244b:0x25c6df,dx,-.066,dz,.016);
  }
  for(let j=-1;j<=1;j++)lathe(j?0x166885:0xcb1750,crown.x+j*.049,-.201,z+.09-.019*Math.abs(j),
    .019,.027,.012,0,[[-1,0],[0,1],[1,0]],6);
}
