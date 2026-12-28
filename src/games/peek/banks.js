const {sin,cos,PI}=Math,tau=PI*2;

// The upper cirrus and the sea below move at different rates. A broad
// wash at the horizon hides the transition between the two projections.
export const sunset=`
  void main(){
    vec3 d=normalize(ray);
    float h=d.y;
    float dist=length(d-normalize(vec3(-.53,.26,-1.)));
    vec3 horizon=mix(vec3(.91,.34,.49),vec3(1.,.73,.37),exp(-dist*1.9));
    vec3 c=mix(horizon,vec3(.154,.13,.536),smoothstep(.016,.81,h));
    vec2 q=d.xz/(abs(h)+.123);
    vec2 drift=vec2(time*.0021,.001*time);
    vec3 n=texture2D(weather,q*.119+drift).rgb;
    float w=n.r+.22*texture2D(weather,q*.33+drift*2.45).b;
    if(h>0.){
      vec3 lit=mix(vec3(.61,.27,.54),vec3(1.,.73,.58),smoothstep(.47,.66,w));
      c=mix(c,lit,smoothstep(.48,.735,w)*.79*smoothstep(.01,.19,h));
      c+=vec3(1.,.49,.18)*(.32*exp(-dist*2.8)+.74*exp(-dist*9.));
      c=mix(c,vec3(1.,1.,.84),1.-smoothstep(.083,.087,dist));
    }else{
      vec3 bed=mix(vec3(.27,.17,.5),vec3(.99,.57,.53),smoothstep(.34,.79,w));
      bed+=vec3(.34,.28,.24)*smoothstep(.69,.87,n.b);
      c=mix(horizon,bed,smoothstep(0.,.265,-h));
    }
    c=mix(horizon,c,smoothstep(.0,.042,abs(h)));
    gl_FragColor=vec4(c*visitLight,1.);
    #include <colorspace_fragment>
  }
`;

// A slow, uninterrupted glide, seen broadside and from below. The tail
// flexes behind the wing beat. The flight is independent of opening a gate.
export const flight=`
  if(kind==3.){
    float u=mod(time+8.,84.)/39.;
    float beat=sin(time*1.04-abs(p.z)*.57+.55*min(p.x,0.));
    p.y+=beat*(abs(p.z)*.37+.11*max(0.,-p.x));
    p.yz=mat2(.845,-.535,.535,.845)*p.yz;
    p*=smoothstep(0.,.09,u)*(1.-smoothstep(.91,1.,u));
    p+=vec3(-19.+38.*min(1.,u),4.55+.69*sin(6.28*u),-14.+2.2*sin(3.14*u));
  }else if(kind==4.){
    p.y+=.12*sin(.41*time+p.x*.1);
    p.x+=.34*sin(time*.16+p.z*.06);
  }
`;

function skyRay({point,quad,tri}){
  for(const side of [-1,1]){
    const v=(x,y,z,c)=>point(x,y,z*side,c,1,3);
    const wing=[[1.48,.15,0],[1.55,.21,.64],[1.06,.18,1.13],[.89,.16,1.58],
      [.82,.28,2.3],[.92,.58,3.16],[-.16,.38,2.36],[-.52,.1,1.68],[-.84,-.07,.75],[-1.57,-.11,0]];
    let rim,inner;
    const centre=v(.16,-.39,0,0xf4c492);
    for(const [x,y,z] of wing){
      const a=v(x,y,z,0xffc66d),b=v(x*.94,y-.039,z*.92,0x183355);
      if(rim!==undefined){quad(rim,a,b,inner);tri(inner,b,centre);}
      rim=a;inner=b;
    }
    const tip=v(-4.48,-.28,0,0x282752);
    tri(v(-1,-.14,0,0x3f3b73),v(-1.18,-.05,.32,0x282752),tip);
    quad(v(1.37,.01,.22,0x715486),v(1.35,.02,.64,0x59416d),
      v(2.02,.17,.89,0x343566),v(1.86,.19,.54,0x2c3864));
    for(let i=0;i<5;i++){
      const x=.8-i*.22;
      tri(v(x,-.39,.08,0x243d55),v(x-.078,-.4,.15,0x314362),v(x+.12,-.29,.52,0x263e60));
    }
  }
}

export function cloudBanks(kit){
  const {point,quad,rings,random,tri}=kit;
  skyRay(kit);
  function island(x,y,z,r,falls){
    const profile=[[.04,-1.66,0x312654],[.33,-1.07,0x603e70],[.66,-.71,0x8d5072],
      [.87,-.29,0x564066],[1,-.133,0xb77160],[.94,-.074,0xe4ac49],[.77,-.01,0x9eaa46],[0,.048,0xe2c46b]];
    const seed=random()*tau;
    rings(falls?17:10,profile.length,(i,j,a)=>{
      const [radius,h,c]=profile[i],w=r*radius*(1+.081*sin(3*a+seed)+.052*sin(7*a));
      return point(x+w*sin(a),y+h*r+.047*w*sin(4*a),z+w*cos(a),c,.76-.32*sin(a)+.09*cos(8*a));
    });
    // Slender trees and a tiny beacon on the grassy summit.
    for(let i=0;i<(falls?16:7);i++){
      const a=i*2.4,w=r*(.19+random()*.58),px=x+w*sin(a),pz=z+w*cos(a);
      const h=r*(.095+random()*.32);
      rings(5,3,(j,k,t)=>{
        const d=[.024,.163,0][j]*h;
        return point(px+d*sin(t),y+h*[-.12,.21,1][j],pz+d*cos(t),[0x48365a,0x245056,0xa1b73b][j],.77-.3*sin(t));
      });
    }
    if(!falls)return;
    const tower=[[.12,0,0x684354],[.082,.45,0xffecc7],[.118,.46,0x844059],[.095,.49,0x743e56],
      [.079,.61,0xffdf75],[.128,.62,0x6c344a],[0,.84,0xd5414d]];
    rings(12,tower.length,(i,j,a)=>{
      const [w,h,c]=tower[i];
      return point(x+r*w*sin(a),y+r*h,z+r*w*cos(a),c,i===4?1.94:.84-.29*sin(a));
    });
    for(let i=0;i<5;i++){
      const x0=x+(i-2)*r*.047;
      let left,right;
      for(let j=0;j<=9;j++){
        const v=s=>point(x0+s*r*(.024+j*.0016),y-r*.35*(j/3)**2-.014*r,
          z+r*(.62+.61*(1-Math.exp(-j*.82))),j>6?0xfabedf:i%2?0x7dcfea:0xbbf4f9,1,2);
        const a=v(-1),b=v(1);
        if(j)quad(left,right,b,a);
        left=a;right=b;
      }
    }
  }
  for(let i=0;i<16;i++){
    const a=i*tau/16+.12,d=16+random()*12;
    island(sin(a)*d,(random()-.31)*4,-cos(a)*d,1.16+random()*1.85,false);
  }
  island(4.84,.56,-7.67,1.85,true);
  island(-4.56,.08,-6,1.03,false);
  island(-2.55,1.28,6.88,1.59,true);
  island(4.86,.42,2.57,1.21,false);

  // Balloons are distant scale cues. Leave the space above the covers clear.
  for(const [x,y,z,r] of [[-3.35,.61,-8,.37],[-4.67,1.25,-9.8,.245],[2.3,1.22,-10,.26],[1.4,.88,7,.33]]){
    const skin=[[.23,-1.97],[.28,-1.53],[.16,-1.49],[.19,-1.09],[.78,-.45],[1,.24],[.74,.79],[0,1.07]];
    rings(16,skin.length,(i,j,a)=>{
      const [w,h]=skin[i];
      return point(x+r*w*sin(a),y+r*h,z+r*w*cos(a),i<4?0x7c3944:j%4<2?0xffdd8c:0xbe375d,.82-.26*sin(a),4);
    });
  }

  // A low cloud shelf supports the hiding places. Lit banks roll away
  // below the viewer, in front of and behind the floating islands.
  const disc=point(0,-.345,0,0xffebdc,1,1);
  const corner=i=>point(.69*sin(i*tau/40),-.345,.69*cos(i*tau/40),0xe0c3e7,1,1);
  for(let i=0;i<40;i++)tri(disc,corner(i),corner(i+1));
  const rows=[[.6,-.8,0x75578e],[1,-.22,0xac83bb],[.93,.17,0xe7a7c0],[.65,.38,0xffd4bc],[0,.49,0xfff6df]];
  for(let row=0;row<3;row++){
    const count=[32,38,48][row];
    for(let i=0;i<count;i++){
      const a=i*tau/count,d=[.76,3,9][row]*(1+random()*.45),r=d*(.205+random()*.25);
      const y=row===0?-.35-.43*r:-.48-d*(.155+.19*random());
      rings(row===2?7:10,rows.length,(j,k,b)=>{
        const [w,h,c]=rows[j];
        return point(d*sin(a)+r*w*sin(b),y+r*h,d*cos(a)+r*w*cos(b),c,1-.15*sin(b)*w);
      });
    }
  }
}
