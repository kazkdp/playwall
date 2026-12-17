// The sill, mouldings, inlays and ceramic basin share one opaque draw.
// Author the cross sections in wall metres so a wide window doesn't
// stretch the grain, the rolled lip of the bowl or the brass fittings.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { lilyFit, windowFit } from './lily-fit.js';

const {PI,cos,sin,min,max,sqrt}=Math,turn=2*PI;
export function windowGeometry(w,h) {
  const {water,heart,scale:k}=lilyFit(w,h);
  const {trim:b,span,rise,top}=windowFit(w,h);
  const xyz=[],rgb=[],uv=[],ix=[],tint=new Color();
  function patch(cols,rows,point) {
    const base=xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const [x,y,z,hex,light,u,v]=point(i/cols,j/rows,j);
      xyz.push(x,y,z);
      tint.setHex(hex).multiplyScalar(light);
      rgb.push(tint.r,tint.g,tint.b);
      uv.push(u,v);
      if(i && j) {
        const a=base+j*(cols+1)+i;
        ix.push(a-cols-2,a-cols-1,a,a-cols-2,a,a-1);
      }
    }
  }
  // Depth, light and colour change independently at each bead.
  const mould=[
    [-.50,-.45,.52],[-.50,.08,.52],[-.43,.22,1.36],[-.37,.20,.87],
    [-.32,.12,.56],[-.24,.20,.77],[.04,.29,1.19],[.31,.23,.87],
    [.36,.14,.41],[.40,.22,1.15],[.46,.24,1.45],[.50,.10,.76],[.50,-.45,.5],
  ];
  const wood=0x995631,brass=0xe9ab52;
  const joint=top-rise;
  for(const side of [-1,1]) {
    patch(30,mould.length-1,(t,v,i)=>{
      const [a,d,l]=mould[i], y=water+(joint-water+.35*b)*t;
      const wear=1+.027*sin(23*t+side)+.015*sin(43*t);
      return [side*(span+b*a*wear),y,b*d,wood,l*(.88+.15*sin(14*t+side)),y,a+.5];
    });
  }
  patch(84,mould.length-1,(t,v,i)=>{
    const [a,d,l]=mould[i],x=(2*t-1)*(span+b*.48);
    const u=x/span,crest=max(0,1-Math.abs(x)/(b*2.6))**2;
    return [x,top-rise*u*u+b*(a+crest*(.5+a)*.64),b*d+.002,
      wood,l*(1.03+.10*cos(17*t)),x,a+.5];
  });
  // Deep at the centre for the bowl, tapering back to the two uprights.
  const sill=[[-.38,.50,.55],[.88,.5,.98],[1,.43,1.46],[1,.26,1.08],
    [.92,.14,.47],[.98,.04,.86],[.96,-.24,.65],[.83,-.35,.94],[.77,-.5,.48],[-.38,-.5,.41]];
  const apron=.26*k;
  patch(104,sill.length-1,(t,v,i)=>{
    const [d,y,l]=sill[i],x=w*(t-.5);
    const curve=sqrt(max(0,1-(x/apron)**2));
    const depth=.032+.041*k+.145*k*curve;
    return [x,water+b*(y-.72)-.035*k*curve,depth*d,wood,l,x,v];
  });

  // Glazed foot, gold wires and rolled rim. Keep the surface and lip
  // inside the back row, including on the minimum height opening.
  const profile=[
    [.32,-.140,0x583719,.82],[.52,-.14,brass,1],[.56,-.129,brass,1.44],
    [.55,-.12,0x754125,.62],[.62,-.108,0x155052,.64],[.82,-.083,0x1e7877,.86],
    [.978,-.034,0x25736a,1.18],[.99,-.026,0x104849,1.31],
    [1,-.021,brass,.84],[1.01,-.012,brass,1.37],[.99,-.007,0xffdd85,1.14],
    [.973,-.005,0x673215,.62],[.986,.003,brass,1.13],[.994,.009,0xffdb80,1.37],
    [.974,.015,brass,1.16],[.941,.011,0x875221,.73],[.924,-.002,0x17494d,.8],
  ];
  patch(72,profile.length-1,(u,v,i)=>{
    const [r,y,c,l]=profile[i],a=u*turn;
    const glint=.73+.21*cos(a*7)+.10*sin(3*a)+.72*max(0,cos(a*4+.7))**14;
    return [.251*k*r*cos(a),water+k*y,heart.z+.151*k*r*sin(a),c,l*glint,u,-1];
  });
  patch(72,9,(u,v)=>[k*.235*v*cos(turn*u),water,heart.z+k*.143*v*sin(turn*u),0x146566,.74,u,-2-v]);
  function stud(x,y,z,r) {
    patch(12,6,(u,v)=>{
      const d=r*sin(PI*v);
      return [x+d*cos(turn*u),y-r*cos(PI*v),z+d*sin(turn*u),brass,
        .44+1.07*v+.52*max(0,sin(turn*u)),u,-1];
    });
  }
  function crest(y,z,size) {
    for(const side of [-1,0,1]) {
      const a=side*.88;
      patch(4,10,(u,v)=>{
        const r=(u-.5)*.34*size*sin(PI*v)**.79, height=size*v*(1-.19*Math.abs(side));
        return [height*sin(a)+r*cos(a),y+height*cos(a)-r*sin(a),
          z+.10*size*sin(PI*v)*(1-Math.abs(2*u-1)),0xffca69,.67+.84*u+.32*v,u,-1];
      });
    }
  }
  crest(top-b*.19,.34*b+.003,b*.84);
  crest(water-.105*k,heart.z+.153*k,.069*k);
  for(const side of [-1,1]) {
    stud(side*b*1.62,top-.07*b,.31*b+.003,b*.16);
    for(const y of [water,joint-b*.36]) {
      patch(6,7,(u,v)=>{
        const x=(u-.5)*1.14;
        return [side*(span+x*b),y+b*(.04+v*(.86+.67*(1-Math.abs(x)*1.74)**2)),
          b*(.318+.06*sin(PI*u))+.003,0xc18a42,.51+u*.8+.36*v,u,-1];
      });
      stud(side*span,y+.64*b,b*.4+.004,.14*b);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}

export function wizardWindow(w,h,magic) {
  const mat=new ShaderMaterial({
    vertexColors:true,side:DoubleSide,uniforms:{...magic},
    vertexShader:`
      varying vec3 pigment,local;
      varying vec2 grain;
      varying float shine;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 n=normalMatrix*normal;
        float spec=abs(dot(n,normalize(vec3(-.42,.7,.48)-normalize(p.xyz))));
        shine=pow(spec,14.);
        pigment=color;
        local=position;
        grain=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 pigment,local;
      varying vec2 grain;
      varying float shine;
      uniform float time,wind,impactAge,lilyScale;
      uniform vec3 nectarLight,heartCentre,lampL,lampR;
      void main(){
        vec3 c=pigment;
        vec3 q=(local-heartCentre)/lilyScale;
        if(grain.y>=0.) {
          float u=grain.x,v=grain.y;
          float band=51.*v+1.34*sin(17.*u+5.*v)+.66*sin(37.*u-3.*v);
          float mark=sin(band)+.46*cos(2.41*band+.68*sin(53.*u));
          float detail=1.-smoothstep(.5,2.45,fwidth(band));
          c*=.92+.17*detail*mark+.085*sin(u*39.+v*7.);
          c+=vec3(.11,.073,.035)*shine;
          vec3 toLamp=local-(local.x<0.?lampL:lampR);
          c+=vec3(.28,.125,.031)*max(0.,1.-dot(toLamp,toLamp)*19.);
          c*=.89+.10*sin(9.*local.x+12.*local.y+wind);
        }else if(grain.y< -1.5) {
          float radius=-grain.y-2.;
          float wave=sin(26.*radius-12.*impactAge)*smoothstep(0.,.23,impactAge)
            *(1.-smoothstep(1.46,2.55,impactAge));
          c+=nectarLight*(.27+.14*wave+.12*cos(time*2.+grain.x*37.));
          c+=vec3(.14,.18,.17)*smoothstep(.89,.99,radius);
        }else c+=vec3(.34,.245,.105)*shine;
        c+=nectarLight*.125*max(0.,1.-dot(q,q)*12.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const frame=new Mesh(windowGeometry(w,h),mat);
  frame.name='Apothecary window';
  return frame;
}
