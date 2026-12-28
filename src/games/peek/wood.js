const cream=0xffedc6,red=0xec3849;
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
