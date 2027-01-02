import { V,clamp,ease } from './layout.js';
import { TAU,responsive,paint } from './craft.js';
import { WIDE,crest } from './wheels.js';

// Everything the turning and swinging crossings are made of: one surface
// shader, the path that joins like a ball in a socket, bark, hooks and rings.
export const PETAL=1,PATH=2,SEED=3,GREEN=4,DEW=5,BARK=6,CAP=7,CUT=8,HULL=9,LAMP=10,SILK=11,BRASS=12,RINGS=13,YARN=14;
// The path and its rims stand proud of the banks by this much.
export const LIFT=.003;
// A shade between two colours, in steps, so the palette stays small.
const mixed=new Map();
export function blend(a,b,k){
  k=Math.round(clamp(k,0,1)*16);if(!k)return a;if(k===16)return b;
  const key=`${a},${b},${k}`;
  if(!mixed.has(key)){let c=0;for(const s of [16,8,0])c|=Math.round((a>>s&255)+((b>>s&255)-(a>>s&255))*k/16)<<s;mixed.set(key,c)}
  return mixed.get(key);
}
const surface=`
  float kind=floor(id+.5);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.){nv=-nv;n=-n;}
  float facing=clamp(dot(nv,v),0.,1.),day=1.-.6*night;
  vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  float spark=max(0.,dot(r,sun)),out1=length(local.xz);
  vec3 sky=mix(vec3(.24,.24,.16),vec3(.78,.88,.95),smoothstep(-.25,.45,r.y))*mix(1.,.45,night);
  // Light that has come through a petal or a leaf from the other side.
  vec3 through=pigment*(.16+.75*max(0.,-dot(n,sun)))*day;
  if(kind==1.){
    float a=atan(local.x,local.z),w=fwidth(a*150.);
    float line=pow(.5+.5*sin(a*150.+2.*sin(out1*60.)),3.)*(1.-smoothstep(.4,1.5,w));
    c=pigment*(vec3(.60,.59,.63)+.42*max(0.,dot(n,sun)))*mix(vec3(1.),vec3(.5,.62,.85),night*.6);
    c*=1.-.13*line;
    c+=through*.55+vec3(1.,.95,.92)*(.16*pow(1.-facing,3.)+.1*pow(spark,16.))*day;
  }else if(kind==2.){
    // The way across: satin, warm from below, and brighter while it waits.
    float a=sin(local.x*900.+3.*sin(local.z*40.))*sin(local.z*900.+2.*sin(local.x*50.));
    c*=1.+.05*a*(1.-smoothstep(.5,1.6,fwidth(local.x*900.)+fwidth(local.z*900.)));
    c+=pigment*.32+sky*(.03+.22*pow(1.-facing,4.))+vec3(1.,.94,.75)*pow(spark,30.)*.28*day;
    c+=pigment*(call*.34+focus*.3);
  }else if(kind==3.)c+=vec3(1.,.75,.35)*pow(spark,22.)*.35+pigment*.25*pow(1.-facing,2.);
  else if(kind==4.){
    c+=through*.3+vec3(.6,.75,.3)*pow(1.-facing,3.)*.22+vec3(1.,1.,.8)*pow(spark,26.)*.16*day;
  }else if(kind==5.)c=mix(c*.55,vec3(.8,.92,1.),.25+.6*pow(1.-facing,2.))*(1.-.5*night)+vec3(1.)*pow(spark,60.)*1.4;
  else if(kind==6.){
    vec3 q=local*vec3(1.,.28,1.);
    float fleck=hash(floor(q.xy*900.)+floor(q.zx*900.));
    float fibre=sin(local.x*310.+5.*sin(local.y*23.)+3.*sin(local.z*41.))*sin(local.z*290.+4.*sin(local.y*19.+1.));
    c*=.90+.13*fleck+.13*fibre;
    c+=sky*.045*pow(1.-facing,2.);
  }else if(kind==7.){
    c+=pigment*(.12+.34*night)+sky*(.05+.42*pow(1.-facing,4.))+vec3(1.,.96,.88)*(pow(spark,52.)*.75+pow(spark,7.)*.07)*day;
  }else if(kind==8.){
    // Fresh cut wood, with rings on an end and long grain on a face.
    float end=step(.75,abs(n.z)),ring=length(local.xy*vec2(1.,1.06)+vec2(.004,-.003));
    float rings=sin(ring*1050.+2.*sin(atan(local.y,local.x)*3.)+1.4*sin(ring*310.));
    // Reckoned across both, so an upright face has its grain as well.
    float over=local.x+local.y*.83,grain=sin(over*640.+2.6*sin(local.z*19.)+1.7*sin(local.z*47.+over*90.));
    c*=mix(.95+.10*grain,.90-.17*rings,end);
    c+=sky*.05*pow(1.-facing,2.)+pigment*(call*.3+focus*.24);
  }else if(kind==9.)c+=through*.25+sky*(.04+.36*pow(1.-facing,4.))+vec3(1.,1.,.88)*pow(spark,40.)*.4*day;
  else if(kind==10.)c=pigment*(.72+.42*facing+.5*night)+c*.2;
  else if(kind==11.)c=pigment*(.62+.35*max(0.,dot(n,sun))+.4*pow(spark,6.))*mix(vec3(1.),vec3(.6,.72,1.),night*.5);
  else if(kind==12.)c=c*.42+pigment*sky*(.35+.65*pow(1.-facing,2.))+vec3(1.,.86,.55)*(pow(spark,36.)*1.1+.2*pow(spark,5.))*day;
  else if(kind==13.){
    // A sawn top: rings that wander round the heart, and a few dry cracks.
    vec2 q=local.xz;float a=atan(q.x,q.y),far=length(q)*(1.+.045*sin(a*3.+.7)+.025*sin(a*5.+2.)),w=fwidth(far);
    float year=sin(far*1000.+1.6*sin(far*210.)+.5*sin(a*9.)),late=smoothstep(.1,.95,year)*(1.-smoothstep(.0012,.004,w));
    float ray=sin(a*64.+5.*sin(far*90.))*smoothstep(.008,.03,far);
    float split=exp(-pow(sin(a*1.5+.4+.25*sin(far*80.))*far*330.,2.))*smoothstep(.016,.05,far)*(1.-smoothstep(.0008,.003,w));
    c*=1.03-.24*late+.03*ray-.5*split;
    c*=mix(vec3(.82,.70,.58),vec3(1.),smoothstep(.004,.034,far));
    c+=sky*.05*pow(1.-facing,2.);
  }else if(kind==14.){
    // Laid cord, with a pale halo of loose fibres.
    c*=.93+.16*hash(floor(local.xy*1700.)+floor(local.zx*1700.));
    c+=vec3(.26,.18,.08)*pow(1.-facing,3.)*day;
  }
  c+=vec3(.62,.4,.14)*focus*pow(1.-facing,2.)*.5;
  float front=abs(out1-wave*.62);
  c+=vec3(1.,.72,.2)*.75*exp(-front*front*900.)*exp(-wave*1.9)*step(wave,3.)*glow;
`;
// `header` and `motion` are for something that moves in its own vertex shader,
// and `paint` is drawn on top of its surface.
export function finish(u,glow=0,header='',motion='',paint=''){
  const call={value:0};
  return {call,...responsive({...u,call},surface+paint,glow,'uniform float call;',header,motion)};
}

// A stretch of path from `from` to `to` along `angle`, seen from (x,y,z).
// It has real thickness and a raised, rolled rim. `tongue` ends it in a half
// circle past `to`. Otherwise a matching notch is cut, its points blunted.
export function ribbon(g,{x=0,y=0,z=0,angle=0,from=.02,to,tongue,back=0,waist=.66,look,col,tip,rim,kind=PATH,reach=to}){
  const c=Math.cos(angle),n=Math.sin(angle),W=WIDE,ball=W+(tongue?0:.0012),rows=18;
  g.tag=kind;
  g.grid(36,rows+1,(u,v,i,j)=>{
    const q=u<.5?4*u-1:3-4*u,top=u<.5,k=Math.min(1,j/rows),round=Math.sqrt(Math.max(0,1-q*q));
    const wide=W*(waist+(1-waist)*ease(k/.42)),X=q*wide;
    const across=(tongue?q:clamp(q,-.8,.8))*W,bulge=Math.sqrt(Math.max(0,ball*ball-across*across)),end=to+(tongue?bulge:-bulge),start=from-back*round;
    const Z=start+(end-start)*k;
    const edge=Math.abs(q),h=look?crest(look,clamp(Z/reach,0,1)):0;
    const lip=.0024*ease((edge-.76)/.14)*ease((1.005-edge)/.06);
    let Y=h+LIFT+(top?lip-.0008*(1-q*q):-.0035-.0065*round);
    if(j>rows)Y=h+LIFT-.0015;
    const far=clamp((to-Z)/.05,0,1),shade=top?(edge>.8?1.04:.93+.07*edge):.52;
    g.vertex(x+X*c+Z*n,y+Y,z+Z*c-X*n,edge>.79?rim:blend(tip,col,far*1.4-.2),shade*(j>rows?.7:1)*(.9+.1*ease(k*3)));
  });
  // The notch has a dish under it that the tongue turns on, so there is never
  // a hole beside the joint, whatever the angle.
  if(!tongue)g.grid(40,3,(u,v)=>{
    const a=u*TAU,r=[W+.0005,W+.0035,W+.0025,0][Math.round(v*3)];
    g.vertex(x+to*n+r*Math.sin(a),y+LIFT+[-.0075,-.0062,-.0125,-.0145][Math.round(v*3)],z+to*c+r*Math.cos(a),rim,.72);
  });
  if(!tongue)g.grid(40,1,(u,v)=>{const a=u*TAU,r=(W+.0005)*v;g.vertex(x+to*n+r*Math.sin(a),y+LIFT-.0075,z+to*c+r*Math.cos(a),tip,.6)});
  return g;
}
// A tongue laid into the near bank or a notch laid into the far one.
export function landing(g,p,bank,skin){
  ribbon(g,{x:p.x,y:p.y,z:p.z,angle:bank>0?Math.PI:0,from:-.082,to:0,tongue:bank<0,back:.03,waist:1,...skin});
}
// A tube with a skin of its own. `skin(angle,i)` returns [swell, colour, shade].
export function limb(g,points,radius,n,skin){
  const axis=V(),across=V(),out=V(),p=V(),last=points.length-1;
  g.grid(n,last,(u,v,i,j)=>{
    if(!i){
      axis.subVectors(points[Math.min(j+1,last)],points[Math.max(0,j-1)]).normalize();
      if(!j)across.set(Math.abs(axis.x)>.88?0:1,Math.abs(axis.x)>.88?1:0,0);
      out.crossVectors(across,axis).normalize();across.crossVectors(axis,out);
    }
    const a=u*TAU,[k,col,shade]=skin(a,j),w=radius[j]*k;
    p.copy(points[j]).addScaledVector(across,w*Math.sin(a)).addScaledVector(out,w*Math.cos(a));
    g.vertex(p.x,p.y,p.z,col,shade);
  });
}
// Furrowed bark: long ridges that wander, split and join again.
export const barkSkin=(dark,light,seed=0,depth=.13)=>(a,i)=>{
  const s=i*.16+seed,wander=.9*Math.sin(s*.9)+.5*Math.sin(s*2.1+a);
  const ridge=Math.abs(Math.sin(a*4+wander))**.55,fine=Math.abs(Math.sin(a*9-wander*1.7+Math.sin(s*3.3)));
  const k=ridge*.72+fine*.28;
  return [1-depth+depth*1.25*k,k>.52?light:dark,.5+.62*k];
};
// Hide the foot of a post in moss, grass and a few pebbles.
export function tuft(g,x,y,z,rand,size=1,greens=[0x6f9a34,0x8fb544,0x54822f]){
  g.tag=GREEN;
  for(let i=0;i<15;i++){
    const a=i*2.4,r=(.03+.055*Math.sqrt(i/15))*size,k=(.03-.014*i/15)*(.8+.5*rand())*size;
    g.bean(x+r*Math.sin(a),y+.004,z+r*Math.cos(a),k*1.2,k*.72,k*1.2,greens[i%3],6,4,.16);
  }
  for(let i=0;i<20;i++){
    const a=i*2.4+rand(),r=(.035+.06*rand())*size;
    g.leaf(x+r*Math.sin(a),y,z+r*Math.cos(a),a,.035+.03*rand(),.0042,.07+.08*rand(),greens[(i+1)%3]);
  }
  g.tag=BARK;
  for(let i=0;i<5;i++){const a=i*1.9+.6,r=.11*size;g.bean(x+r*Math.sin(a),y+.006,z+r*Math.cos(a),.015+.01*rand(),.011,.013+.006*rand(),0x8b8378,6,4,.1)}
}
export function ring(g,p,r,thick,col,n=18,flat=true){
  const points=[];
  for(let i=0;i<=n;i++){const a=i/n*TAU;points.push(flat?V(p.x+r*Math.sin(a),p.y,p.z+r*Math.cos(a)):V(p.x+r*Math.sin(a),p.y+r*Math.cos(a),p.z))}
  g.cord(points,thick,col,8);
}
// A winding round a limb, from point i0 to i1 of its line.
export function winding(points,radius,i0,i1,turns,lift,n=90,phase=0){
  const out=[],axis=V(),a=V(),b=V(0,0,1),side=V();
  for(let i=0;i<=n;i++){
    const t=i/n,f=i0+(i1-i0)*t,j=Math.min(points.length-2,Math.floor(f)),q=phase+t*turns*TAU;
    axis.subVectors(points[j+1],points[j]).normalize();
    side.crossVectors(axis,b).normalize();a.crossVectors(side,axis).normalize();
    const r=radius[j]+(radius[j+1]-radius[j])*(f-j)+lift;
    out.push(points[j].clone().lerp(points[j+1],f-j).addScaledVector(side,r*Math.cos(q)).addScaledVector(a,r*Math.sin(q)));
  }
  return out;
}

// For the densely modelled cups, frame, perches and joints, shade the
// carved relief at its vertices. Keep grain and end rings at pixel scale.
export function carved(u){
  const focus={value:0},wave={value:9};
  const light=`
    vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
    vec3 v=normalize(viewDir),nv=mat3(viewMatrix)*norm;
    float key=max(0.,dot(norm,sun));
    float edge=1.-min(1.,abs(dot(nv,v))),day=1.-.6*night;
    float spark=max(0.,dot(reflect(-v,nv),mat3(viewMatrix)*sun));
    vec3 lit=mix(vec3(.42,.42,.48),vec3(.72,.76,.79),.5+.5*norm.y);
    lit+=key*vec3(.62,.51,.37);
    lit*=mix(vec3(1.),vec3(1.19,.91,.71),harvest*(.35+.65*key));
    pigment*=lit*mix(vec3(1.),vec3(.47,.64,.86),night);
    pigment+=.082*edge*edge*edge*vec3(1.,.91,.7);
    if(part==4.||part==1.)pigment+=color*(.07+.3*max(0.,-dot(norm,sun)))*day;
    if(part==12.||part==7.||part==5.){
      pigment+=vec3(1.,.91,.73)*(.78*pow(spark,28.)*day+.17*edge*edge);
      if(part==12.)pigment*=.69+.34*edge;
    }
    if(part==10.)pigment=color*(.9+.45*night);
    pigment+=focus*(.26*color+vec3(.62,.4,.14)*edge*edge*.5);
    if(wave<2.){
      float d=length(local.xz)-wave*.62;
      pigment+=vec3(1.,.72,.2)*.75*exp(-d*d*900.-wave*1.9);
    }
  `;
  const grain=`
    if(id==6.||id==14.){
      float fibre=sin(local.x*310.+3.*sin(local.z*41.+local.y*23.));
      c*=.93+.14*hash(floor(local.xy*900.)+floor(local.zx*900.))+.09*fibre;
    }else if(id==8.){
      float x=local.x+.83*local.y;
      c*=.96+.10*sin(x*640.+2.6*sin(local.z*19.)+1.7*sin(local.z*47.+x*90.));
    }else if(id==13.){
      float a=atan(local.x,local.z);
      float r=length(local.xz)*(1.+.045*sin(a*3.+.7)+.025*sin(a*5.+2.));
      c*=1.02-.2*smoothstep(.1,.95,sin(r*1000.+1.6*sin(r*210.)+.5*sin(a*9.)))*(1.-smoothstep(.0012,.004,fwidth(r)));
    }
  `;
  return {focus,wave,mat:paint({...u,focus,wave},'uniform float focus,wave;','',grain,{},'',light)};
}
