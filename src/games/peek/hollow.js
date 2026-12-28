const cream=0xfffadd;

// Modelled in metres.
export function firefly({ball,lathe}){
  lathe(0xe6ff51,0,-.009,0,.016,.023,.016);
  ball(0x382454,0,.012,.002,.015);
  for(const s of [-1,1]){
    lathe(0x9ef5ff,s*.023,.011,0,.009,.022,.005,-s*.89);
    ball(cream,s*.006,.014,.014,.004);
  }
}
