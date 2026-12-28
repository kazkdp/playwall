// The player stands on the lip of a mossy bluff. Farther out, the bridge,
// its lamps and the little homes give the parasols a human scale.
const {sin,cos,PI,hypot}=Math, tau=2*PI;
const floor=-.345;

export function grove(kit){
  const {point,tri,quad,random,rings}=kit;
  function bluff(x,y,z,r,hue,n=13){
    const shape=[[1.03,-3,0x263b54],[1,-.53,0x374551],[.94,-.24,0x525246],
      [.91,-.112,0x44734b],[.75,-.015,hue],[.31,.01,hue],[0,0,hue]];
    const offset=random()*7;
    rings(n,shape.length,(j,i,a)=>{
      const [w,h,clr]=shape[j],radius=r*w*(1+.13*sin(3*a+offset)+.075*cos(5*a));
      return point(x+radius*sin(a),y+h*r+r*w*.048*sin(4*a),z+radius*cos(a),
        clr,.74+.32*sin(a-1.1)+.14*random());
    });
  }

  // The stems curve on the way up. Alternating warm and cool ribs run
  // into the raised lip. The same bent cap surface locates its freckles.
  function parasol(x,y,z,h,r,c,lean,detail=0){
    const n=[6,12,24][detail],phase=random()*tau;
    const tilt=.08*sin(phase),round=.36+random()*.32;
    const shape=detail?[[.36,-.08,0x59404b],[.19,.21,0xc07a52],[.118,.61,0xffcc83],
      [.147,.84,0xeb9c64],[.29,.99,0x8e4650]]:
      [[.32,-.13,0x624253],[.13,.58,0xffcd78],[.172,1,0x873842]];
    rings(n,shape.length,(j,i,a)=>{
      const [w,t,clr]=shape[j],d=w*r*(1+.13*cos(5*a));
      return point(x+lean*t*t+r*.095*sin(t*PI+phase)*(1-t)+d*sin(a),
        y+h*t,z+d*cos(a),clr,.52+.37*sin(a-1.36)+.06*sin(a*7));
    });
    const top=h+y,bend=a=>tilt*sin(a)+.045*cos(3*a+phase)+.018*sin(5*a);
    function capPoint(a,w,elevation,clr,brightness){
      const d=w*r*(1+.048*sin(a*3+phase));
      return point(x+lean+d*sin(a),top+r*(elevation+w*bend(a)),z+d*cos(a),clr,brightness);
    }
    const profile=detail===0?
      [[.12,-.07,0x6e3548],[1,0,0xffb96d],[.81,.24,c],[0,round,c]]:
      [[.11,-.18,0x773345],[.39,-.12,0xca6551],[.96,-.04,0xffcb77],
       [1,0,0xffdc82],[.98,.047,c],[.81,.59*round,c],[.49,.88*round,c],[0,round,c]];
    rings(n,profile.length,(j,i,a)=>{
      const [w,v,clr]=profile[j],gill=detail && j<3;
      const shade=gill?(i%2?.94:.46):.81+.36*w*sin(a-1.3)+.11*cos(5*a);
      return capPoint(a,w,v,clr,shade);
    });
    if(!detail)return;
    const count=detail===2?16:7;
    for(let i=0;i<count;i++){
      const a=i*2.4,w=i%3===1?.67:.89,size=.029+random()*.039;
      const spot=(u,v)=>{
        const d=w+v,high=d>.81?.047+(.98-d)*(.59*round-.047)/.17:
          .59*round+(.81-d)*.29*round/.32;
        return capPoint(a+u/w,d,high+.012,0xffdf9a,.72+.27*sin(a-1.3));
      };
      const centre=spot(0,0);
      let last=spot(size,0);
      for(let k=1;k<=6;k++){
        const p=spot(size*cos(k*PI/3),size*sin(k*PI/3));
        tri(last,p,centre);last=p;
      }
    }
    // Moss hanging in clumps from the damp side of the rolled rim.
    for(let i=0;i<detail*5;i++){
      const a=phase+.47*sin(i*2)+i%2*2.7,l=.048+random()**2*.26,w=.023+random()*.041;
      const v=(u,h,col)=>capPoint(a+u,.964,h,col,.84);
      tri(v(-w,0,0x573531),v(w,0,0x594233),v(.01,-l,0x969837));
      tri(v(0,-l*.38,0x4a442b),v(w*1.56,-l*.51,0x9dad44),v(.01,-l*.9,0x65812d));
    }
  }

  // At this distance the lean only exposes a fraction of a degree.
  // Draw fixed silhouettes on successive ridges instead of solid backs.
  function ridge(x,y,z,r,a){
    const offset=random()*7;
    const v=(dx,h,c)=>point(x+dx*r*cos(a),y+r*h,z+dx*r*sin(a),c);
    const base=v(0,-4,0x25354a);
    let last=v(-1.15,-3,0x31485b);
    for(let i=0;i<=10;i++){
      const u=i*.2-1;
      const next=v(u,.075*sin(3*i+offset)-.34*u*u,0x405861);
      tri(base,last,next);last=next;
    }
    tri(base,last,v(1.15,-3,0x31485b));
  }
  function spire(x,y,z,h,r,a,c,lean,base){
    const t=random()*.29+.36;
    const v=(dx,dy,col)=>point(x+lean*dy+dx*r*cos(a),y+dy*h,z+dx*r*sin(a),col);
    quad(v(-.29,base,0x37405b),v(.29,base,0x37405b),v(.105,1,0x725060),v(-.105,1,0x725060));
    const mid=v(0,.985,0xab7067);
    for(const side of [-1,1]){
      const tip=v(side,1,0xb07058),shoulder=v(.73*side,1+t*.34,c);
      tri(mid,v(.15*side,.93,0x614154),tip);
      tri(mid,tip,shoulder);
      tri(mid,shoulder,v(0,1+t*.53,c));
    }
  }

  // Rings of outcrops continue behind the viewer. Leave a notch towards
  // sunrise for the moth to pass behind the closer stacks.
  for(let row=0;row<2;row++){
    const count=row?23:16;
    for(let i=0;i<count;i++){
      const a=(i+.28*random())*tau/count,d=(row?29:15)+random()*5;
      const x=d*sin(a),z=-d*cos(a),gap=cos(a-.22)>.936;
      const y=(random()*.19-.059)*d-(gap?d*.08:0),r=d*(.14+.12*random());
      ridge(x,y,z,r,a);
      for(let j=0;j<3;j++){
        const h=d*(.055+random()*.27)*(gap?.42:1);
        spire(x+(j-1)*r*.49,y-.1,z+.23*r*sin(j*4),h,h*(.33+.28*random()),a,
          [0x92384b,0xb95843,0x5a405e][j],h*.13*sin(i+j),Math.min(-.36,-.24*r/h));
      }
    }
  }
  for(let i=1;i<11;i++){
    const a=i*tau/11,d=5.9+random()*3;
    if(cos(a)>.8)continue;
    const x=d*sin(a),z=-d*cos(a),y=random()*.9-.71;
    bluff(x,y,z,2.72,0x7a963f);
    parasol(x,y,z,2+random()*3.3,1.55,0xb74341,.54*sin(i),1);
    parasol(x+.96,y-.18,z+.36,1+random(),.77,0xf18b39,-.13);
  }
  bluff(-3.58,.55,-9.8,3.34,0xbab449,23);
  bluff(4.47,-.13,-5.72,2.65,0x95ac48);
  parasol(-4.55,.35,-10.24,3.63,2.36,0xc73b39,-.7,2);
  parasol(-2.95,.4,-10.3,2.21,1.33,0xed7236,.39,1);
  parasol(4.43,-.24,-6.1,2.68,1.6,0xd84c36,.19,2);
  parasol(3.26,-.22,-5.55,1.68,.89,0xfc9439,-.13,1);

  function house(x,y,z,r,roof){
    const courses=[[.8,-.55,0x54383e],[.86,1.23,0xffbf68],[1.32,1.23,0x68263b],
      [1.08,1.55,roof],[.38,2.24,roof],[.04,2.97,0xffb659]];
    rings(9,courses.length,(i,k,a)=>{
      const [w,h,c]=courses[i];
      return point(x+w*r*sin(a),y+h*r,z+w*r*cos(a),c,.72+.31*sin(a-.75));
    });
    for(let j=-1;j<2;j++){
      const win=(a,h)=>point(x+.87*r*sin(a),y+h*r,z+.87*r*cos(a),0xffde76,1.95);
      const a=.64*j+.28;
      quad(win(a-.13,.37),win(a+.13,.37),win(a+.13,.93),win(a-.13,.93));
    }
  }
  for(const [x,y,z,r] of [[-4.63,.52,-8.35,.27],[-3.84,.52,-8,.33],[-3.14,.49,-7.87,.2],
    [-2.47,.51,-8.57,.23],[-2,.43,-8.73,.18],[3.29,-.14,-4.94,.19],[3.96,-.13,-4.47,.16]]){
    house(x,y,z,r,r>.21?0x92434a:0x365369);
  }

  // Stone crossing. Both faces, soffits and deck share the same arch spans.
  const bays=6;
  function span(t,h,side,c,l=1){
    return point(-2.81+6.08*t-.109*side,.51-.67*t+.19*sin(PI*t)+h,
      -8.61+3.57*t+.19*side,c,l);
  }
  for(let i=0;i<bays;i++){
    const a=i/bays,b=(i+1)/bays;
    for(const s of [-1,1]){
      const strip=(u,v,h,k,c,l)=>quad(span(u,h,s,c,l),span(v,h,s,c,l),span(v,k,s,c,l),span(u,k,s,c,l));
      strip(a-.013,a+.013,-3,-.48,0x4f4550,.7);
      strip(a,b,-.12,0,0x6c4a47,1);
      strip(a,b,0,.041,0xffbf65,.93);
      strip(a-.006,a+.006,0,.18,0x653341,.9);
      strip(a-.008,a+.008,.18,.264,0xffcc69,1.75);
    }
    quad(span(a,0,-1,0xaa835a),span(b,0,-1,0xaa835a),span(b,0,1,0xaa835a),span(a,0,1,0xaa835a));
    for(let k=0;k<10;k++){
      const u=PI*k/10,v=PI*(k+1)/10;
      const arch=(q,s,r,c)=>span((i+.5-r*cos(q))/bays,-.58+r*1.1*sin(q),s,c);
      for(const s of [-1,1]){
        const c=k%2?0xc18a60:0xba7457;
        quad(arch(u,s,.427,c),arch(v,s,.427,c),arch(v,s,.49,c),arch(u,s,.49,c));
        quad(arch(u,s,.49,0x785854),arch(v,s,.49,0x785854),
          span((i+.5-.49*cos(v))/bays,-.09,s,0x92634d),span((i+.5-.49*cos(u))/bays,-.09,s,0x92634d));
      }
      quad(arch(u,1,.427,0x3e3043),arch(v,1,.427,0x3e3043),arch(v,-1,.427,0x3e3043),arch(u,-1,.427,0x3e3043));
    }
  }

  // Offset the two framing trunks so the view changes with a lean.
  for(const [x,y,z,h,r,lean] of [[-1.94,-.56,-2.24,2.21,1.29,.24],[2.24,-.42,-2.54,2.55,1.64,-.28],
    [-1.57,-.46,1.8,2.77,1.3,-.14],[1.13,-.68,2.83,2.24,1.31,.25]]){
    bluff(x,y,z,1.32,0x7a9d3b);
    parasol(x,y-.062,z,h,r,0xd83738,lean,2);
    parasol(x+.45,y-.03,z+.43,h*.41,r*.39,0xff7933,-.07,1);
    parasol(x-.53,y-.09,z+.35,h*.28,r*.32,0xffa83c,.08,1);
  }
  // Little cypress groups around the village, then broken grassy edges
  // on the nearest banks. Keep a clear gap beneath the arches.
  for(const [x,y,z,h] of [[-5.24,.46,-8.3,.83],[-3.48,.54,-8.13,.48],[-1.75,.39,-8.6,.72],
    [3.21,-.15,-5,.78],[4.48,-.16,-4.28,.64],[-5.86,.46,-9.4,1.06]]){
    for(let i=0;i<3;i++){
      const px=x+(i-1)*.119,pz=z+.06*cos(i*4),height=h*(i===1?1:.57+random()*.32);
      const v=(u,w,c)=>point(px+u*height,y+w*height,pz,c);
      const top=v(0,1,0x87a743),base=v(0,-.14,0x143739);
      tri(base,v(-.136,.22,0x164b42),top);
      tri(base,top,v(.136,.22,0x478835));
    }
  }
  for(const [x,y,z,r] of [[-1.94,-.56,-2.24,1.32],[2.24,-.42,-2.54,1.32],[-3.58,.55,-9.8,3.34],[4.47,-.13,-5.72,2.65]]){
    for(let i=0;i<120;i++){
      const a=i*2.4,d=.42+.38*random();
      const px=x+r*d*sin(a),pz=z+r*d*cos(a),py=y+r*(.048*d*sin(4*a)-.055);
      const w=r*(.005+.021*random());
      tri(point(px-w,py,pz,0x326232),point(px+w,py,pz,0x526929),
        point(px+w*sin(i),py+r*(.068+.051*random()),pz, i%4?0x99b63c:0xffc84f,1.36));
    }
  }
  meadow(kit,parasol);
}

function meadow({rings,point,tri,random},parasol){
  // Level at the three targets. The drop behind them opens the view into
  // the gorge. Keep plants out of all three reveal paths.
  function height(d,a){
    const edge=Math.max(0,d-.455);
    return floor+edge*(.22*sin(4*a)+.19*cos(7*a)+.23-.68*edge);
  }
  const radial=[0,.21,.35,.455,.54,.64,.8,1,1.23,1.52,2.3];
  const tones=[0x709446,0x91aa47,0xa1b94d,0x81a23f,0x668733,0x587732,0x396236,
    0x274937,0x1e3940,0x223345,0x27344d];
  rings(54,radial.length,(j,i,a)=>{
    const d=radial[j],y=height(d,a);
    const light=.78+random()*.32+.2*sin(5*a+d*3);
    return point(d*sin(a),y,-d*cos(a),tones[j],d===0?.96:light,1);
  });
  // Curved, folded leaves, with wind weight only on the tips.
  function leaf(x,y,z,a,len,w,up,col){
    const dx=sin(a),dz=cos(a);
    const base=point(x,y,z,0x164334);
    const tip=point(x+len*dx,y+up,z+len*dz,col,1.5,2);
    const mid=(b,v)=>point(x+.54*len*dx+w*b*dz,y+.65*up+v*w,z+.54*len*dz-w*b*dx,col,.7+.27*b);
    const l=mid(-1,0),r=mid(1,0),m=mid(0,.38);
    tri(base,l,m);tri(m,l,tip);tri(m,r,tip);tri(base,r,m);
  }
  for(let i=0;i<39;i++){
    const a=random()*tau,d=.49+random()*.59;
    const x=sin(a)*d,z=-cos(a)*d,y=height(d,a)-.027;
    const scale=(.51+random()*.93)*(Math.abs(x)<.39?.35:1);
    if(i%4===1 && Math.abs(x)>.47)
      parasol(x,y,z,.184*scale,.104*scale,i%3?0xff9b39:0xe85138,.01);
    for(let j=0;j<7;j++){
      const b=j*2.4+.3*i;
      leaf(x,y,z,b,scale*(.07+.13*random()),scale*.039,scale*(.084+.14*random()),
        [0x96be39,0x23875a,0x459e43,0xaaca3c][(i+j)%4]);
    }
  }
  for(let i=0;i<430;i++){
    const a=random()*tau,d=.38+random()*.56,x=d*sin(a),z=-d*cos(a);
    if(z<0 && Math.abs(x)<.35 && d<.46)continue;
    const y=height(d,a)-.018,h=.035+.06*random(),w=.004+random()*.011;
    const c=i%9?0x9fc134:0xf7ca49;
    tri(point(x-w,y,z-w*sin(i),0x26512b),point(x+w,y,z+w*sin(i),0x46692e),
      point(x+.019*sin(3*i),y+h,z+.028*cos(i),c,1.26,2));
  }
}
