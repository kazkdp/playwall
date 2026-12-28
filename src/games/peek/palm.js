const sand=-.345,cream=0xfff4ce,red=0xf53e40,orange=0xff7534,ink=0x381932;

// The floor crabs share the juggler's silhouette, with fewer details.
export function crab({part,lathe,ball},small=false){
  part(4);
  lathe(red,0,0,0,.185,.123,.139,0,undefined,small?9:18);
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
    if(!small){
      ball(0xffffff,s*.087-.01,.193,.086,.012);
      lathe(0xff9381,s*.112,.003,.112,.032,.014,.013);
      lathe(ink,s*.093,.226,.046,.049,.009,.009,s*.24);
    }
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

export function palmCay(art,spots,spot){
  const {part,lathe,ball,box,post,vertex}=art;
  const [pail,castle,fruit]=spots;
  // Two leaning palms frame clear water and the boats beyond the cay.
  for(const s of [-1,1]){
    const x=s*.84,z=-.77+.12*s;
    spot(x,z,.23,.14);
    for(let i=0;i<12;i++){
      const r=.087-.003*i;
      lathe(i%2?0xc67336:0x994127,x-s*.00136*i*i,sand+i*.086,z,
        r,.112,r,s*.03*i,[[0,0],[0,1],[1,.77],[1,0]]);
    }
    part(10);
    for(let j=0;j<9;j++){
      const a=j*2.4,co=Math.cos(a),sn=Math.sin(a);
      // Each leaf folds down from a continuous, raised centre vein.
      const color=[0x0f885b,0x61ba36,0x98d52a][j%3];
      function leaf(u,side){
        const r=.61*u,w=.108*Math.sin(Math.PI*u)*side;
        return [x-s*.18+co*r-sn*w,.696+(.62+.13*Math.cos(j))*u-.89*u*u-.46*Math.abs(w),z+sn*r+co*w];
      }
      for(const side of [-1,1])for(let k=0;k<8;k++){
        const u=k/8,v=(k+1)/8;
        const base=leaf(u,0),edge=leaf(u,side),tip=leaf(v,0),end=leaf(v,side);
        const light=side<0?.75:1.1;
        for(const p of [base,edge,tip,tip,edge,end])vertex(p,color,light+.12*u);
      }
    }
    part(0);
    for(let k=-1;k<=1;k++)ball(0x883829,x-s*.17+.065*k,.61+.045*Math.abs(k),z+.066,.052);
    const boat=s*1.69,b=-3.66+.41*s;
    lathe(0x993a34,boat,sand+.021,b,.34,.088,.107);
    post(0x704732,boat,sand,b,.012,.73);
    for(const d of [-1,1]){
      const color=d===s?0xff5c51:cream;
      vertex([boat+.024*d,sand+.122,b],color,.88);
      vertex([boat+.024*d,sand+(d<0?.68:.52),b],color,1.12);
      vertex([boat+.268*d,sand+.128,b+.045],color,.96);
    }
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4+.47*s,px=s*.444;
      vertex([px-.016*Math.cos(a),sand+.008,-.51-.016*Math.sin(a)],0xff754a,.89);
      vertex([px+.016*Math.cos(a),sand+.008,-.51+.016*Math.sin(a)],0xff754a,1.1);
      vertex([px-.071*Math.sin(a),sand+.004,-.51+.071*Math.cos(a)],0xff754a,1);
    }
  }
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

  crab(art);
  part(9);
  ball(0x8b4226,0,0,0,.089);
  for(const s of [-1,1])ball(0x481e1b,s*.026,.017,.08,.013);
  ball(0x481e1b,0,-.022,.084,.013);
  part(0);
}
