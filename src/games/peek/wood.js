const floor=-.345,cream=0xffedc6,red=0xec3849,ink=0x40213d;
const tau=2*Math.PI;

// A rolled rim and two rings of spots. The cap can spring separately
// from the stem under the snail, or move with the whole mushroom.
function cap({lathe},x,y,z,r,color){
  const sides=r<.09?10:16;
  lathe(cream,x,y-.053*r,z,r,.115*r,r,0,[[-1,0],[0,1],[1,0]],sides);
  lathe(color,x,y,z,r,.74*r,r,0,[[0,0],[0,1],[.32,.96],[.72,.73],[.94,.4],[1,0]],sides);
  const dots=sides===10?8:12;
  for(let i=0;i<dots;i++){
    const a=tau*i/dots,high=i%2===0,rho=(high?.536:.91)*r;
    lathe(0xfff5d9,x+rho*Math.sin(a),y+(high?.616:.286)*r,z+rho*Math.cos(a),
      r*.139,r*.098,r*.13,-.58*Math.sin(a),[[-1,0],[0,1],[1,0]],7);
  }
}

// Small mushrooms in the room grow from their bases on the real floor.
export function button(art){
  art.lathe(cream,0,.058,0,.03,.058,.03,0,[[-1,0],[-1,1],[0,.77],[1,.68],[1,0]]);
  cap(art,0,.105,0,.069,red);
}

function snail({lathe,ball,part}){
  // All parts share a foot pivot on top of the mushroom.
  part(4);
  lathe(0xfda945,0,.053,0,.302,.059,.098,0,undefined,16);
  lathe(0xffdb63,.168,.153,.008,.098,.153,.084,-.21);
  lathe(0xffd16b,.202,.258,.015,.117,.098,.106);
  lathe(ink,.208,.226,.117,.029,.019,.008);
  lathe(0xff7773,.208,.221,.124,.017,.009,.004);
  for(const s of [-1,1]){
    lathe(0xff875a,.202+s*.058,.243,.102,.022,.011,.011);
    part(s<0?7:8);
    lathe(0xffc850,.202+s*.051,.355,.035,.013,.078,.014,-.31*s);
    ball(0xffedb1,.202+s*.074,.424,.035,.048);
    ball(ink,.205+s*.07,.424,.071,.03);
    ball(0xffffff,.212+s*.07,.434,.096,.009);
  }
  // A spiral bun that can turn independently of its rider.
  part(9);
  lathe(0x842968,-.087,.206,0,.189,.19,.125,0,undefined,20);
  lathe(0xf25978,-.087,.207,0,.171,.172,.136,0,undefined,20);
  for(let j=0;j<64;j++){
    const a=j*.168,r=.152-.00223*j;
    const z=.131*Math.sqrt(1-(r/.172)**2);
    lathe(0xffc560,-.087+r*Math.cos(a),.207+r*Math.sin(a),z,
      .021,.021,.019,0,[[-1,0],[0,1],[1,0]],8);
  }
  part(0);
}

export function toadstoolWood(art,spots,spot){
  const {lathe,ball,post,part}=art;
  const [acorn,mushroom,basket]=spots;
  // A grove of tall, spotted parasols and banks of clover at the sides.
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(.86+j*.48),z=-1.17-j*.84,h=.92+.37*Math.cos(2*j+s);
      const r=.413+j*.074;
      lathe(0xffdeac,x,floor+h*.5,z,r*.34,h*.53,r*.34,0,
        [[-1,0],[-1,1],[-.64,.76],[.49,.54],[1,.75],[1,0]]);
      cap(art,x,floor+h,z,r,[0xe44648,0xff9139,0xbf4374][j]);
    }
    for(let i=0;i<5;i++){
      const x=s*(.66+.205*Math.cos(2*i)),z=-.45-.34*i;
      lathe(i%2?0x429453:0x75bd44,x,floor,z,.215,.19,.192);
      for(let j=0;j<5;j++){
        const a=j*tau/5;
        lathe(0xfff0bb,x+.034*Math.sin(a),-.151+.034*Math.cos(a),z+.043,.02,.033,.017,-a,[[-1,0],[0,1],[1,0]],7);
      }
      ball(0xff9e0c,x,-.15,z+.058,.024);
    }
  }
  spot(0,-1.28,.43,.27);
  part(10);
  lathe(cream,0,-.206,-1.28,.14,.153,.126,0,[[-1,0],[-1,1],[-.57,.81],[.45,.62],[1,1],[1,0]],16);
  cap(art,0,-.096,-1.28,.343,0xf46733);
  snail(art);

  // A giant acorn in an oak cup.
  part(1);
  const x=acorn.x,z=acorn.z;
  lathe(0xc86a2c,x,-.221,z,.088,.124,.085,0,
    [[-1,0],[-.81,.64],[-.39,.92],[.18,1],[.76,.91],[1,0]],16);
  lathe(0xffbe64,x-.033,-.236,z+.078,.012,.047,.006,-.16);
  lathe(0x793434,x,-.138,z,.104,.063,.097,0,undefined,16);
  for(let row=0;row<3;row++)for(let j=0;j<14;j++){
    const a=(j+.5*row)*tau/14,r=.086-.008*row;
    lathe(row===1?0x9e4b28:0xb56232,x+r*Math.sin(a),-.165+.027*row,z+r*Math.cos(a),
      .024,.021,.021,.31,undefined,6);
  }
  lathe(0x663228,x,-.08,z,.011,.046,.011,-.24);
  lathe(0x56aa34,x+.045,-.065,z,.042,.018,.016,.42);

  // A scarlet toadstool to lift.
  part(2);
  lathe(cream,0,-.232,mushroom.z,.069,.113,.065,0,
    [[-1,0],[-1,.9],[-.68,1],[.58,.61],[1,.74],[1,0]],16);
  lathe(0xfbb376,0,-.185,mushroom.z,.071,.022,.071);
  cap(art,0,-.128,mushroom.z,.105,red);

  // A woven berry basket. Arch the handle behind the berries.
  part(3);
  const bx=basket.x,bz=basket.z;
  post(0xab5229,bx,floor,bz,.076,.142,.094,14);
  for(let i=0;i<5;i++)post(i%2?0xe9953e:0xffbc5e,bx,floor+.026*i,bz,.079+.004*i,.02,.082+.004*i,14);
  for(let j=0;j<12;j++){
    const a=tau*j/12;
    lathe(0xd47b35,bx+.086*Math.sin(a),-.275,bz+.086*Math.cos(a),.008,.074,.008,-.129*Math.sin(a));
  }
  post(0xffbf5b,bx,-.218,bz,.105,.024,.105,16);
  for(let i=-10;i<=10;i++){
    const a=i*Math.PI/20;
    lathe(0xba5c23,bx+.09*Math.sin(a),-.203+.151*Math.cos(a),bz-.019,.017,.014,.012,-a);
  }
  for(let i=0;i<12;i++){
    const a=i*2.4,r=i<8?.068:.033,dx=bx+r*Math.sin(a),dz=bz+r*Math.cos(a);
    const y=i<8?-.179:-.139;
    ball(i%3?0x5240a0:0xe02347,dx,y,dz,.031);
    lathe(i%3?0x2d2464:0x449338,dx,y+.029,dz,.013,.006,.012);
  }
  part(0);
}
