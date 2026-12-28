const {sin,cos,PI}=Math,tau=2*PI;

// The broad rings pass behind the night side and in front of the lit limb.
// Stars stay fixed to the direction of the view, including on a full turn.
export const orbit=`
  void main(){
    vec3 d=normalize(ray);
    vec2 st=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
    float haze=exp(-abs(d.y)*5.7);
    vec3 c=mix(vec3(.006,.004,.045),vec3(.275,.149,.466),haze);
    vec3 dust=texture2D(weather,d.xy*.64+d.z*.23).rgb;
    float band=abs(d.y-.31*d.x-.38+.23*d.z);
    c+=vec3(.148,.066,.29)*exp(-band*6.)*smoothstep(.26,.81,dust.r);
    for(int i=0;i<2;i++){
      vec2 grid=st*(i==0?37.:91.);
      vec2 cell=floor(grid);
      vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
      h+=dot(h,h.yzx+33.33);
      vec2 rnd=fract((h.xx+h.yz)*h.zy);
      float star=length(fract(grid)-.18-.64*rnd);
      float size=.049+.05*rnd.x;
      c+=vec3(.67,.79,1.)*step(.89,rnd.y)*(1.-smoothstep(.0,size,star));
    }
    // A short, infrequent meteor crossing above the far rim.
    float age=mod(time+3.,21.);
    vec2 trail=st-vec2(.73-.52*age,.68-.21*age);
    float tail=length(vec2(trail.x*.019,trail.y-.405*trail.x));
    c+=vec3(.62,.85,1.)*(1.-smoothstep(.0,.006,tail))*step(0.,trail.x)
       *smoothstep(0.,.17,age)*(1.-smoothstep(.96,1.34,age));
    vec3 axis=normalize(vec3(-.38,.46,-1.));
    vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
    vec2 q=vec2(dot(d,right),dot(d,cross(right,axis)))/.282;
    q=mat2(.951,-.309,.309,.951)*q;
    float r=length(q);
    if(dot(d,axis)>0.){
      c+=vec3(.09,.28,.61)*exp(-abs(r-1.)*9.);
      if(r<1.){
        vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
        float light=dot(n,normalize(vec3(.94,.68,.14)));
        vec2 map=vec2(atan(n.x,n.z)*.098+time*.00081,n.y*.62);
        float detail=texture2D(weather,map).r;
        float lat=n.y+.052*detail+.016*sin(11.*n.x);
        vec3 gas=mix(vec3(.061,.211,.67),vec3(.22,.93,1.),smoothstep(-.69,.52,sin(31.*lat)+.7*sin(15.*lat)));
        gas=mix(gas,vec3(.98,.93,.68),.74*smoothstep(.63,.84,detail+.12*cos(lat*71.)));
        c=mix(vec3(.019,.015,.104),gas,.057+.93*smoothstep(-.13,.86,light));
        c+=vec3(.18,.43,.87)*pow(1.-n.z,3.)*(.45+.55*light);
      }
      float ring=length(q*vec2(1.,4.2));
      if((r>1.||q.y<0.)&&ring>1.22&&ring<2.08){
        float edge=smoothstep(1.22,1.31,ring)*(1.-smoothstep(2.,2.08,ring));
        float gap=smoothstep(.012,.029,abs(ring-1.73));
        vec3 ice=mix(vec3(.36,.29,.66),vec3(1.,.74,.49),.5+.46*sin(15.*ring));
        c=mix(c,ice,edge*gap*(.67+.14*cos(141.*ring)));
      }
    }
    gl_FragColor=vec4(c*visitLight,1.);
    #include <colorspace_fragment>
  }
`;

export function lunarBasin({point,rings,tri,quad,random}){
  // Pale rays spread from impact sites. The first half metre stays flat.
  const radius=[0,.24,.51,.83,1.26,1.8,2.65,3.6,5.2,6.7,8.7,11.4,15,19,26];
  rings(84,radius.length,(i,j,a)=>{
    const r=radius[i],h=r<=.51?0:Math.min(1,(r-.51)*.4);
    const y=-.345+h*(.17*sin(a*4+r*.34)+.083*cos(a*7-r)+.075*random()-.32);
    const v=.9+.17*sin(a*6+r)+.09*random();
    return point(r*sin(a),y,-r*cos(a),r<.51?0xb4a8d6:r<1.8?0x807ab0:0x625d94,v,1);
  });
  // Three jagged escarpments, each with a steep shadow face and a bright lip.
  for(let k=0;k<3;k++){
    const r=[10,15,22][k],count=124;
    const profile=[];
    for(let i=0;i<count;i++){
      const a=i*tau/count;
      const h=.05+.05*k+.035*sin(a*11+k)+.09*random()+.054*cos(6*a-.8*k);
      const gap=cos(a+.12)>.72?.49:1;
      profile.push([h*r*gap,r*(.93+.093*random())]);
    }
    rings(count,5,(j,i,a)=>{
      const [h,d]=profile[i],w=d*[.61,.75,.94,1,1.11][j];
      const y=[-1.43,.18*h-.44,h*.87,h,h*.86][j];
      const side=profile[(i+1)%count][0]>h?.57:1.14;
      return point(w*sin(a),y,-w*cos(a),[0x2b2a58,0x49476e,0x7674a5,0xb1bbe5,0x595785][j],side);
    });
  }
  function crater(x,z,r){
    const rim=[[0,-.455,0x252754],[.6,-.41,0x3b396b],[.73,-.297,0xb5b7da],
      [.82,-.28,0xd3c1e8],[1.32,-.62,0x686193],[1.44,-1.23,0x393964]];
    rings(22,rim.length,(j,i,a)=>{
      const [w,h,c]=rim[j],d=w*r*(1+.067*sin(5*a)+.03*cos(8*a));
      return point(x+d*sin(a),h+d*.043*cos(3*a),z+d*cos(a),c,.79+.35*sin(a+.46));
    });
  }
  crater(-1.52,-2.77,.79);crater(2.1,-1.14,.56);crater(-2.9,1.75,1.48);
  crater(1.31,3.6,1.12);crater(-.73,-1.13,.28);
  // A few angular fragments on the lip of the player's overlook.
  for(let i=0;i<138;i++){
    const a=i*2.4,d=.61+random()*1.69,r=.013+.108*random()**3;
    const x=sin(a)*d,z=cos(a)*d;
    if(Math.abs(x)<.4 && z<0)continue;
    const y=-.35-.154*(d-.51);
    rings(5,3,(j,k,b)=>{
      const w=[1.32,.95,0][j]*r;
      return point(x+w*sin(b),y+[-.16,r*.19,r*.74][j],z+.74*w*cos(b),
        [0x353461,0x847ca4,0xd3c6ee][j],.83+.39*sin(b));
    });
  }

  // Research outpost on a stepped shelf. Windows are emissive faces in
  // the same draw as the domes. No lights, shadow maps or external models.
  const cx=2.92,cz=-6.34;
  rings(24,4,(j,i,a)=>{
    const d=[2.91,2.37,2.29,0][j];
    return point(cx+d*sin(a),[-1.86,-.09,.03,.03][j],cz+d*cos(a),
      [0x25284f,0x454267,0x928db7,0x838aae][j],.77-.21*sin(a));
  });
  function dome(x,z,r){
    const skin=[[1,0,0x323d6a],[1,.22,0x768ac1],[.94,.23,0x2c315b],[.94,.47,0x242345],
      [1,.5,0xecba72],[.94,.64,0xd0e7ff],[.66,1.01,0x92cbe5],[.24,1.19,0xf5f5ff],[0,1.19,0xffffff]];
    rings(24,skin.length,(j,i,a)=>{
      const [w,h,c]=skin[j];
      return point(x+w*r*sin(a),.03+h*r,z+w*r*cos(a),c,.74-.43*sin(a)+.07*cos(a*12),3);
    });
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      const v=(s,h)=>point(x+.95*r*sin(a+s),.03+h*r,z+.95*r*cos(a+s),0xffc65c,1.95,3);
      quad(v(-.11,.28),v(.11,.28),v(.11,.42),v(-.11,.42));
    }
  }
  dome(cx,cz,.77);dome(cx-1.11,cz+.38,.41);dome(cx+.79,cz+.9,.47);
  // Tilted photovoltaic arrays and a lattice communications mast.
  for(let i=0;i<3;i++){
    const x=cx-.91+.39*i,z=cz+1.48;
    const v=(u,h)=>point(x+u,.28+h,z-.56*h,0x324376,1,3);
    quad(v(-.024,-.25),v(.024,-.25),v(.024,0),v(-.024,0));
    for(let j=-2;j<2;j++)for(let k=-1;k<1;k++){
      const panel=(u,h)=>point(x+(j+u)*.089,.28+(k+h)*.112,z-.56*(k+h)*.112+.01,0x629bea,.97,3);
      quad(panel(0,0),panel(0,.94),panel(.92,.94),panel(.92,0));
    }
  }
  const mast=(x,y,c)=>point(cx+.98+x,y,cz-.45,c,1,3);
  for(const s of [-1,1]){
    quad(mast(.11*s,0,0x8590bd),mast(.075*s,0,0xc6d8ff),mast(0,1.95,0x7874b2),mast(.021*s,1.95,0xbbd8ff));
    tri(mast(.046*s,1.98,0xff9757),mast(0,1.91,0xff6332),mast(0,2.04,0xffc575));
  }
  // A service ramp connects the runway to the outpost, with dipped
  // edge lights that taper into the distance.
  function ramp(t,x,h,c){
    return point(1.11+1.03*t+x,-.41+.448*t+h,-2.12-t*2.46,c,1,3);
  }
  for(let i=0;i<10;i++){
    const a=i/10,b=(i+1)/10,c=i%2?0x435183:0x48558a;
    quad(ramp(a,-.33,0,c),ramp(a,.33,0,c),ramp(b,.33,0,c),ramp(b,-.33,0,c));
    for(const s of [-1,1]){
      const v=(dx,h,c)=>ramp(a,s*.28+dx,h+.22,c);
      quad(v(0,-1,0x191d3e),v(0,-.22,0x262d56),ramp(b,s*.28,0,0x262d56),ramp(b,s*.28,-.8,0x191d3e));
      quad(v(-.019,-.87,0x3a3463),v(.019,-.87,0x3a3463),v(.019,-.17,0x343651),v(-.019,-.17,0x343651));
      quad(v(-.029,-.18,0xff9742),v(.029,-.18,0xff9742),v(.029,-.131,0xffec93),v(-.029,-.131,0xffec93));
    }
  }
}
