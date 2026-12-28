// First Snow. All dimensions in metres. The numbered parts share the
// landscape draw call, including the snowman's independently flying head.
export function snow({lathe,ball,post,part,box,spot,pine},spots){
  const milk=0xfffcf0,ice=0xb5e6fc,red=0xe73450,blue=0x23406e,coal=0x212344;
  const ground=-.345;
  const [fir,gift,igloo]=spots;
  // Snowdrifts, lantern windows and a little timber lodge on the hillside.
  for(let i=0;i<14;i++){
    const x=Math.sin(i*4)*2.8,z=-2.8-Math.cos(i*7);
    lathe(i%2?0xdbf4ff:0xb6ddf4,x,ground,z,.8,.16+.1*Math.sin(i),.51);
  }
  const x=-1.26,z=-2.75;
  box(0x99514a,x,.09,z,.44,.36,.38);
  for(const s of [-1,1]){
    box(0x6d3440,x+s*.26,.56,z,.34,.06,.49,-s*.57);
    box(milk,x+s*.26,.63,z,.35,.055,.49,-s*.57);
    box(0x652e38,x+s*.25,.105,z+.39,.107,.124,.02);
    for(const a of [-1,1])for(const b of [-1,1])
      box(0xffd662,x+s*.25+a*.043,.11+b*.048,z+.416,.034,.04,.01);
  }
  box(0x553041,x,-.03,z+.39,.089,.22,.02);
  box(0xaa5646,x-.3,.75,z,.08,.19,.08);
  box(milk,x-.3,.94,z,.1,.03,.1);
  for(let i=0;i<5;i++)ball(0xfdf8ef,x-.3-.028*i*i,1.02+i*.109,z,.055+.013*i);
  pine(-.69,ground,-1.1,.78);pine(.83,ground,-1.33,1.13);
  pine(1.32,ground,-1.97,.91);

  // A snowman in earmuffs. A knitted scarf stays behind when he sneezes.
  const at=-1.37;
  spot(0,at,.36,.245);
  lathe(0xe2f6ff,0,-.066,at,.309,.295,.276,0,undefined,18);
  for(const s of [-1,1]){
    lathe(0x734034,s*.33,.036,at,.015,.197,.014,-s*.98);
    lathe(0x734034,s*.448,.13,at,.012,.069,.012,-s*.14);
    lathe(red,s*.492,.152,at,.057,.078,.047,-s*.56);
    ball(red,s*.45,.166,at+.013,.028);
  }
  for(let i=0;i<3;i++)ball(blue,0,.047-i*.092,at+.258-.018*Math.abs(i-1),.024);
  for(let i=0;i<7;i++)box(i%2?0xff8454:red,.127+.006*i,.117-i*.033,at+.24,.036,.017,.018,.17);
  lathe(red,0,.128,at,.268,.069,.253,0,undefined,18);
  lathe(0xff8856,0,.14,at,.269,.022,.255,0,undefined,18);
  part(5);
  lathe(milk,0,.338,at,.228,.217,.219,0,undefined,20);
  for(let i=-6;i<=6;i++){
    const a=i*.239;
    ball(blue,.23*Math.sin(a),.338+.238*Math.cos(a),at,.021);
  }
  for(const s of [-1,1]){
    lathe(blue,s*.226,.345,at,.051,.091,.09);
    lathe(0xf44a61,s*.25,.348,at,.054,.075,.079);
    lathe(0xffa29a,s*.121,.303,at+.171,.041,.021,.014);
    lathe(coal,s*.081,.376,at+.198,.022,.031,.017);
    ball(milk,s*.081-.005,.386,at+.213,.007);
    lathe(blue,s*.088,.434,at+.177,.034,.01,.01,-s*.24);
  }
  for(let i=-2;i<=2;i++)ball(coal,i*.035,.242+.009*i*i,at+.192,.011);
  for(let i=0;i<7;i++)ball(i%2?0xff8732:0xff9e32,.009*i,.329+.002*i,at+.214+.018*i,.043-.005*i);

  // Push a snowy spruce, lift a ribboned parcel, or roll the igloo aside.
  part(1);
  pine(fir.x,ground,fir.z,.267);
  for(let j=0;j<8;j++){
    const a=j*2.4,r=.081-j*.005;
    ball(j%2?red:0xffbf38,fir.x+r*Math.sin(a),ground+.089+j*.022,fir.z+r*Math.cos(a),.012);
  }
  ball(0xffc448,fir.x,ground+.318,fir.z,.018);
  part(2);
  box(0xb22244,0,-.221,gift.z,.087,.117,.075);
  box(red,0,-.214,gift.z,.086,.106,.077);
  box(0xff5362,0,-.106,gift.z,.096,.03,.084);
  box(0xffb32f,0,-.207,gift.z,.018,.132,.086);
  box(0xffd15a,0,-.075,gift.z,.096,.007,.016);
  for(const s of [-1,1]){
    lathe(0xffb026,s*.036,-.052,gift.z,.044,.023,.016,s*.4);
    lathe(0xffe071,s*.036,-.049,gift.z+.014,.032,.011,.006,s*.4);
    lathe(0xff6f51,s*.036,-.049,gift.z+.02,.021,.006,.003,s*.4);
  }
  ball(0xffce49,0,-.056,gift.z+.01,.021);
  part(3);
  for(let j=0;j<6;j++){
    const r=.104-.0019*j*j;
    lathe(j%2?ice:0xdaefff,igloo.x,ground+.024+j*.043,igloo.z,r,.024,r,0,
      [[-1,0],[-1,.92],[-.64,1],[.64,1],[1,.92],[1,0]],14);
  }
  lathe(milk,igloo.x,ground+.258,igloo.z,.066,.035,.068);
  lathe(blue,igloo.x,-.287,igloo.z+.097,.045,.057,.014);
  for(let j=-3;j<=3;j++){
    const a=j*.53;
    box(milk,igloo.x+.055*Math.sin(a),-.291+.062*Math.cos(a),igloo.z+.104,.015,.015,.024,-a);
  }
  for(const s of [-1,1])box(ice,igloo.x+s*.055,-.315,igloo.z+.104,.015,.029,.024);
  part(0);
}
