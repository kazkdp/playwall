const floor=-.345,cream=0xffedc6,red=0xec3849;
const tau=2*Math.PI;

// A rolled rim and two rings of spots.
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

export function toadstoolWood(art,spots){
  const {lathe,post,part,vertex}=art;
  const [acorn,mushroom,basket]=spots;

  // A giant acorn in an oak cup.
  part(1);
  const x=acorn.x,z=acorn.z;
  lathe(0xc86a2c,x,-.221,z,.088,.124,.085,0,
    [[-1,0],[-.81,.64],[-.39,.92],[.18,1],[.76,.91],[1,0]],16);
  lathe(0xffbe64,x-.033,-.236,z+.078,.012,.047,.006,-.16);
  lathe(0x793434,x,-.138,z,.104,.063,.097,0,undefined,16);
  const bead=[[-1,0],[-.28,1],[.58,.8],[1,0]];
  for(let row=0;row<3;row++)for(let j=0;j<14;j++){
    const a=(j+.5*row)*tau/14,r=.086-.008*row;
    lathe(row===1?0x9e4b28:0xb56232,x+r*Math.sin(a),-.165+.027*row,z+r*Math.cos(a),
      .024,.021,.021,.31,bead,5);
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
    lathe(0xd47b35,bx+.086*Math.sin(a),-.275,bz+.086*Math.cos(a),.008,.074,.008,-.129*Math.sin(a),[[-1,.7],[1,1]],6);
  }
  post(0xffbf5b,bx,-.218,bz,.105,.024,.105,16);
  // One continuous bent cane with alternating bands of willow.
  function cane(i,j,c){
    const a=i*Math.PI/22-Math.PI/2,b=j*tau/7;
    vertex([bx+(.09+.014*Math.cos(b))*Math.sin(a),-.203+(.151+.014*Math.cos(b))*Math.cos(a),
      bz-.019+.014*Math.sin(b)],c,.85+.23*Math.cos(b));
  }
  for(let i=0;i<22;i++){
    const c=i%2?0xcd7430:0xec9c42;
    for(let j=0;j<7;j++){
      cane(i,j,c);cane(i+1,j,c);cane(i,j+1,c);
      cane(i+1,j,c);cane(i+1,j+1,c);cane(i,j+1,c);
    }
  }
  for(let i=0;i<12;i++){
    const a=i*2.4,r=i<8?.068:.033,dx=bx+r*Math.sin(a),dz=bz+r*Math.cos(a);
    const y=i<8?-.179:-.139;
    lathe(i%3?0x6346ad:0xe32a55,dx,y,dz,.031,.032,.031,0,undefined,8);
    lathe(i%3?0x41306b:0x449338,dx,y+.029,dz,.013,.006,.012,0,[[-1,0],[0,1],[1,0]],6);
    lathe(i%3?0xb69be5:0xff9881,dx+.014,y+.017,dz+.019,.005,.004,.005,0,[[-1,0],[0,1],[1,0]],5);
  }
  part(0);
}
