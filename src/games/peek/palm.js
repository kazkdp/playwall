const cream=0xfff4ce,red=0xf53e40,orange=0xff7534,ink=0x381932;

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
