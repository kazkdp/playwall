const navy=0x152454,pearl=0xfff8dc;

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
