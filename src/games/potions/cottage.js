// The front threshold is the modelling origin. Walk around either end of
// the porch in stereo and the window reveals, eaves and return walls stay solid.
export function buildCottage(builder,{home,scale}) {
  const {start,quad,pole,mound,rand}=builder;
  const dark=0x492132, chestnut=0x8a4227, trim=0xf4b85a, plaster=0xffd897;
  const beam=(a,b,r,c=dark)=>pole(home(...a),home(...b),r*scale,r*scale,c);
  function block(x,y,z,w,h,d,c) {
    const v=(a,b,e)=>home(x+w*a/2,y+h*b/2,z+d*e/2);
    for (const side of [-1,1]) {
      quad(v(-1,-1,side),v(1,-1,side),v(1,1,side),v(-1,1,side),c,side>0?1:.54);
      quad(v(side,-1,-1),v(side,-1,1),v(side,1,1),v(side,1,-1),c,side>0?.68:.43);
      quad(v(-1,side,-1),v(1,side,-1),v(1,side,1),v(-1,side,1),c,side>0?1.23:.42);
    }
  }
  start('Apothecary');
  block(0,.205,-.33,.82,.41,.66,plaster);
  block(0,.016,-.33,.87,.063,.69,0x735445);
  for(const z of [0,-.66]) {
    quad(home(-.41,.41,z),home(.41,.41,z),home(.055,.79,z),home(-.02,.79,z),plaster);
    beam([-.424,.406,z],[.424,.406,z],.022);
    beam([.014,.42,z],[.014,.79,z],.014);
    for(const side of [-1,1]) {
      const x=side*.404;
      beam([x,0,z],[x,.42,z],.025);
      beam([x,.21,z],[x*.55,.41,z],.014);
    }
  }

  // Open the round top into the porch, with a wooden jamb on either side.
  block(0,.148,.013,.212,.281,.028,dark);
  for(let j=-4;j<=4;j++) {
    const h=.21+Math.sqrt(.01-(j*.022)**2);
    block(.022*j,h*.5,.03,.020,h,.015,j%2 ? 0x98512c : 0xac622f);
  }
  for(const side of [-1,1]) beam([side*.11,0,.04],[side*.11,.21,.04],.012);
  for(let j=0;j<12;j++) {
    const jamb=i=>[.11*Math.cos(i*Math.PI/12),.21+.11*Math.sin(i*Math.PI/12),.04];
    beam(jamb(j),jamb(j+1),.012);
  }
  mound(home(.062,.124,.056),.013*scale,.013*scale,.013*scale,trim);
  for(let j=0;j<3;j++) block(0,-.014-j*.023,.09+j*.057,.37+j*.038,.04,.16,0xb19472);
  for(const side of [-1,1]) {
    beam([side*.18,-.018,.136],[side*.18,.35,.136],.014,chestnut);
    beam([side*.18,.26,.136],[side*.10,.35,.136],.009,trim);
  }
  block(0,.34,.096,.446,.038,.21,0x693427);
  block(0,.359,.091,.46,.022,.217,0xb45321);

  // Recessed luminous panes with crossed timber mullions. Build both sides.
  function windowAt(x,y,z,w,h,side) {
    const p=(u,v,d)=>side ? home(x+side*d,y+h*v,z+w*u) : home(x+w*u,y+h*v,z+d);
    const panel=(r,d,col,glow=0)=>quad(p(-r,-r,d),p(r,-r,d),p(r,r,d),p(-r,r,d),col,1,glow);
    panel(.59,.004,dark);
    panel(.48,.009,0xffb83e,1);
    for (const i of [-.5,0,.5]) {
      const r=(i===0?.005:.011)*scale;
      pole(p(i,-.5,.021),p(i,.5,.021),r,r,dark,4);
      pole(p(-.5,i,.021),p(.5,i,.021),r,r,dark,4);
    }
    pole(p(-.69,-.56,.028),p(.69,-.56,.028),.018*scale,.018*scale,chestnut,4);
  }
  for(const s of [-1,1]) {
    windowAt(.28*s,.204,0,.135,.18,0);
    for(const z of [-.19,-.48]) windowAt(.41*s,.206,z,.16,.186,s);
  }
  windowAt(.014,.549,.016,.103,.12,0);
  start('Shingles and chimney');
  // Curved eaves with overlapping rows of individually tipped copper tiles.
  for(const s of [-1,1]) {
    const roof=(u,v,dy=0)=>[.014+s*u*.515,.804-.53*u+.096*u**4+.032*(2*v-1)**2+dy,.111-.89*v];
    for(let j=0;j<8;j++) {
      const a=j/8,b=(j+1)/8;
      quad(home(...roof(a,0,-.032)),home(...roof(b,0,-.032)),home(...roof(b,1,-.032)),home(...roof(a,1,-.032)),dark);
      for (const v of [0,1]) beam(roof(a,v),roof(b,v),.024,chestnut);
      for(let i=0;i<10;i++) {
        const v=i/10;
        const tint=[0xa83e25,0xd04f21,0xda6c28,0x9c382c,0xcd5929][Math.floor(rand()*5)];
        quad(home(...roof(a,v,.009)),home(...roof(b,v,.026)),home(...roof(b,v+.099,.023)),
          home(...roof(a,v+.099,.009)),tint,s>0?1.13:.76);
      }
    }
    beam(roof(1,0),roof(1,1),.023);
  }
  beam([.014,.837,.135],[.014,.837,-.796],.032,0x7b3522);
  block(-.29,.749,-.35,.124,.526,.118,0xb07954);
  for(let i=0;i<6;i++) block(-.29,.652+i*.059,-.35,.13,.013,.121,0x884334);
  block(-.29,1.008,-.35,.174,.04,.156,dark);
  block(-.29,1.033,-.35,.145,.014,.138,0xe1ac65);
}
