export function snow({lathe,ball,post,part,box},spots){
  const milk=0xfffcf0,ice=0xb5e6fc,red=0xe73450,blue=0x23406e;
  const ground=-.345;
  const [fir,gift,igloo]=spots;
  function pine(x,y,z,s){
    post(0x70423c,x,y,z,.06*s,s*.68);
    for(let i=0;i<3;i++){
      const r=(.34-i*.066)*s;
      post([0x103e52,0x096262,0x189279][i],x,y+s*(.21+.23*i),z,r,.54*s,0);
      post(0xeaffff,x,y+s*(.32+.23*i),z,r*.86,.44*s,0);
    }
  }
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
    box(milk,igloo.x+.055*Math.sin(a),-.291+.062*Math.cos(a),igloo.z+.096,.015,.015,.017,-a);
  }
  for(const s of [-1,1])box(ice,igloo.x+s*.055,-.315,igloo.z+.096,.015,.029,.017);
  part(0);
}
