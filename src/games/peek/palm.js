const sand=-.345,cream=0xfff4ce,red=0xf53e40,orange=0xff7534,ink=0x381932;

// Small crabs on the room floor.
export function crab({part,lathe,ball}){
  part(4);
  lathe(red,0,0,0,.185,.123,.139,0,undefined,9);
  lathe(0xffae58,0,-.048,.058,.158,.076,.092);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(.173+.04*j);
      lathe(orange,s*.154,-.066,-.08+j*.073,.105,.024,.023,-s*.33);
      lathe(red,x,-.148,-.08+j*.073,.024,.089,.022,s*.38);
    }
    lathe(red,s*.08,.107,.035,.025,.085,.031,-s*.2);
    ball(cream,s*.092,.172,.009,.062);
    ball(ink,s*.087,.178,.052,.039);
    part(s<0?7:8);
    lathe(orange,s*.231,.049,0,.108,.032,.032,s*.52);
    lathe(red,s*.318,.123,0,.083,.073,.066,s*.26);
    for(const d of [-1,1])
      lathe(d<0?orange:red,s*.319+d*.051,.187,0,.033,.065,.045,-d*.31);
    part(4);
  }
  lathe(ink,0,.001,.141,.038,.029,.011);
  lathe(0xff8d8b,0,-.011,.149,.024,.011,.005);
}

export function palmCay(art,spots){
  const {part,lathe,ball,box,post,vertex}=art;
  const [pail,castle,fruit]=spots;
  // A candy-striped pail with a hinged handle.
  part(1);
  post(0x04a3b2,pail.x,sand,pail.z,.072,.232,.092,18);
  for(let j=0;j<2;j++){
    const r=.077+j*.007;
    post(cream,pail.x,sand+.047+.078*j,pail.z,r,.031,r+.003,18);
  }
  post(0x0fd9cb,pail.x,-.13,pail.z,.101,.024,.101,18);
  lathe(0xffcd77,pail.x,-.106,pail.z,.087,.025,.083);
  for(let i=-6;i<=6;i++){
    const a=i*.255;
    box(0xffca35,pail.x+.093*Math.sin(a),-.13+.085*Math.cos(a),pail.z,.014,.008,.009,-a);
  }
  for(const s of [-1,1])ball(orange,pail.x+s*.093,-.13,pail.z,.017);

  // A liftable sand fort with crenellations, an arch and a pennant.
  part(2);
  const z=castle.z;
  box(0xdf8c45,0,-.267,z,.094,.076,.069);
  for(let j=-1;j<=1;j++){
    const x=j*.063,y=j?-.151:-.091;
    post(j?0xffbc5c:0xffd675,x,sand,z,.044,y-sand,.034,12);
    post(0xdc8043,x,y-.014,z,.042,.014);
    for(let k=0;k<6;k++)box(0xffda7c,x+.032*Math.sin(k*Math.PI/3),y+.009,z+.032*Math.cos(k*Math.PI/3),.011,.013,.01);
    lathe(0x8a4533,x,y-.041,z+.036,.009,.016,.004);
  }
  box(0x823725,0,-.317,z+.071,.026,.029,.003);
  lathe(0x823725,0,-.289,z+.071,.026,.029,.004);
  post(0x7d4330,-.026,-.093,z,.004,.091);
  for(const v of [[-.026,-.011,z],[-.026,-.057,z],[-.097,-.034,z]])vertex(v,red,1);

  // Golden pineapple with a diamond rind and a leafy crown.
  part(3);
  const {x,z:fz}=fruit;
  lathe(0xffa413,x,-.225,fz,.091,.122,.091,0,undefined,16);
  for(let row=-2;row<=2;row++)for(let k=0;k<10;k++){
    const a=(k+.5*row)*Math.PI/5,r=.091-.006*row*row;
    const dx=x+r*Math.sin(a),dz=fz+r*Math.cos(a);
    lathe(0xffdb47,dx,-.225+row*.037,dz,.022,.021,.02,0,[[-1,0],[0,1],[1,0]],5);
  }
  for(let i=-2;i<=2;i++)
    lathe(i%2?0x17854a:0x6cbe28,x+i*.024,-.081-.01*Math.abs(i),fz+.017*(i%2),
      .023,.071,.027,-i*.49);
  part(0);
}
