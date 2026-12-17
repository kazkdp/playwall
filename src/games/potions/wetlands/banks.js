import {BufferGeometry} from 'three';
import {rng} from './sky.js';
import {Paint,install} from './paint.js';
const {PI,sin,cos,abs,pow}=Math;
const TAU=PI*2;
const timber=0x432938,ochre=0xae5941,ink=0x191a32,brass=0xd88c4c,paper=0xffcc78;
export function banks(parent,params,lamps,fit){
 const b=new Paint(),r=rng(82537),water=params.level.value;
 const foliage=rng(4397);
 function light(x,y,z,w=.054,reflect=true){
   b.line(ink,[x,y+w*.7,z],[x,y+w*1.8,z],w*.054);
   b.oval(0xff9c3b,x,y,z,w*.79,w,w*.79,8,5);
   b.line(0xffdda0,[x,y-w*.48,z],[x,y+w*.48,z],w*.73,w*.73,8);
   for(const s of [-1,1])b.box(ink,x,y+s*w*.95,z,w,.23*w,w);
   b.line(ochre,[x,y-w,z],[x,y-w*1.7,z],w*.08,w*.14);
   lamps.push([x,y,z+w*.84,w*4.55,.74,reflect]);
 }
 function house(x,y,z,k,loft){
   const box=(c,u,v,w,a,h,d,t)=>b.box(c,x+k*u,y+k*v,z+k*w,k*a,k*h,k*d,t);
   const p=(u,v,w)=>[x+k*u,y+k*v,z+k*w];
   for(const u of [-.7,-.44,.22,.67])for(const side of [-1,1]){
     const f=side*.438;
     b.line(timber,[x+k*u,water-.02,z+k*f],p(u,.016,f),k*.038,k*.031);
     b.line(ochre,p(u,-.047,f),p(u,.008,f),k*.034);
   }
   box(ink,0,-.043,0,1.63,.082,1.13);
   box(0xa14d31,0,.003,0,1.7,.037,1.15);
   box(0x74434a,.014,.352,-.06,1.24,.7,.81);
   for(const u of [-.54,-.27,.06,.33,.57])box(timber,u,.331,.369,.031,.666,.036);
   // The sliding screens have distinct strips of warm rice paper.
   for(const [u,width] of [[-.408,.215],[-.12,.253],[.19,.207],[.442,.15]]){
     box(ink,u,.3,.352,width+.035,.548,.025);
     box(u===-.12?0xff9041:paper,u,.347,.367,width,.36,.009);
     for(let i=-1;i<=1;i++)box(0x904232,u+width*i*.238,.347,.375,.007,.359,.008);
     for(const v of [.207,.306,.418,.487])box(0x8a3b2e,u,v,.378,width,.011,.007);
   }
   for(const s of [-1,1]){
     box(paper,s*.616,.341,-.024,.05,.313,.45);
     for(let i=-1;i<=1;i++)box(timber,s*.644,.342,-.018+.144*i,.014,.367,.014);
     box(ink,s*.643,.33,-.02,.01,.017,.45);
     box(timber,s*.686,.323,.495,.039,.64,.046);
     box(ochre,s*.637,.507,.495,.023,.216,.026,-s*.71);
   }
   box(timber,0,.552,.403,1.37,.086,.116);
   // Ridged tile roofs with a concave sweep and upturned eaves.
   function roof(cx,v,w,length,span,rise){
     function pt(u,d,s){
       return p(cx+length*u*(.95+.09*d),v+rise*Math.max(0,1-d)**1.6+.106*abs(u)**4*(.56+.44*d),w+s*span*d);
     }
     for(const s of [-1,1]){
       for(let j=0;j<10;j++){
         const u=j/5-1,m=u+.2;
         for(let i=0;i<5;i++){
           const t=i/5,h=t+.2;
           b.quad(pt(u,t,s),pt(m,t,s),pt(m,h,s),pt(u,h,s),
             [0x29334e,0x30405b,0x263452,0x323c5a,0x253553][i],.94+r()*.2);
           if(s===1&&j%2===0)b.line(0x465777,pt(u,t,s),pt(u,h,s),.007*k);
         }
         b.line(0x151027,pt(u,1,s),pt(m,1,s),.044*k);
         b.line(ochre,pt(u,1.025,s).map((a,i)=>i===1?a-.029*k:a),
           pt(m,1.025,s).map((a,i)=>i===1?a-.029*k:a),.014*k);
         if(s===1)b.line(0x574455,pt(u,0,s),pt(m,0,s),.033*k);
       }
     }
     for(const side of [-1,1]){
       const a=pt(side,0,1),e=pt(side,1,1),d=pt(side,1,-1);
       b.tri(a,d,e,0x392339);
     }
   }
   roof(0,.61,-.032,.86,.664,.395);
   if(loft){
     box(0x73454c,-.169,.97,-.083,.78,.4,.66);
     box(ink,-.169,1,.249,.691,.266,.044);
     box(paper,-.169,1,.273,.615,.209,.014);
     for(let i=-2;i<=2;i++)box(timber,i*.11-.169,1,.283,.023,.226,.016);
     box(ochre,-.169,.98,.284,.64,.016,.02);
     roof(-.17,1.18,-.074,.58,.521,.308);
     lamps.push([...p(-.14,1,.3),k*.42,.46,false]);
   }
   for(let i=0;i<5;i++){
     const u=-.326+i*.139;
     box(i%2?0xba4932:0xce5836,u,.467,.478,.134,.14+.018*cos(i),.01);
     box(0xf6af64,u,.414,.485,.104,.009,.005);
   }
   for(const u of [-.583,.536])light(...p(u,.394,.566),.069*k);
   lamps.push([...p(-.112,.295,.41),k*.537,.49]);
   for(let i=0;i<6;i++){
     const u=.97+.22*i;
     box(0x68413f,u,-.009,.31,.21,.042,.455);
     if(i%2===0){
       b.line(timber,[x+k*u,water-.018,z+.5*k],p(u,.182,.51),.023*k);
       box(brass,u,.182,.51,.062,.024,.062);
     }
   }
   light(...p(1.835,.307,.51),.05*k);
   box(ink,1.835,.401,.51,.175,.025,.046);
   box(timber,1.862,.196,.512,.024,.395,.028);
 }
 function trunk(x,z,h,radius,tilt){
   const base=[x,water-.06,z];let p=base;
   const limb=(a,d,w)=>b.line(0x1c2034,a,d,w,w*.74,8);
   for(let i=1;i<=7;i++){
     const u=i/7;
     const q=[x+tilt*u+.13*sin(u*8),water+h*u,z+.18*sin(u*6)];
     const w=radius*(1-.83*u);
     b.line(0x1b2139,p,q,i===1?radius*1.38:w+radius*.14,w,10);
     if(i>=3){
       const s=(i%2?1:-1)*Math.sign(x);
       const l=h*(.168+r()*.12),j=[q[0]+s*l*.51,q[1]+.13*l,q[2]-.23];
       const top=[q[0]+s*l,q[1]+.48*l,q[2]+.21];
       limb(q,j,w*.61);limb(j,top,w*.38);
       leaves(...top,l*.91);
     }
     p=q;
   }
   leaves(...p,h*.27);
   for(let i=0;i<7;i++){
     const a=i*2.4;
     limb([x,water+radius*.8,z],[x+radius*1.8*cos(a),water-.04,z+radius*1.9*sin(a)],radius*.55);
   }
 }
 function leaves(x,y,z,l){
   for(let i=0;i<7;i++){
     const a=i*2.4;
     b.oval([0x13233a,0x1b3443,0x183040,0x294754,0x254350,0x18263a,0x20384d][i],
        x+.65*l*cos(a),y+.18*l*sin(i*3)+i*.054*l,z+.36*l*sin(a),l*(.46+r()*.43),l*(.17+r()*.13),l*.53,6,3,.29);
   }
   for(let j=0;j<24;j++){
     const u=(2*r()-1)*l;
     const h=l*(.13+.29*r()),t=x+u;
     b.tri([t-h*.26,y,z],[t+h*.29,y,z],[t+.09*h,y-h,z+.12],j%3?0x172c3c:0x203547);
   }
 }
 function hammock(a,d,count,sag){
   const pos=u=>[a[0]+(d[0]-a[0])*u,a[1]+(d[1]-a[1])*u-sag*sin(PI*u),a[2]+(d[2]-a[2])*u];
   for(let j=0;j<count;j++){
     b.line(ink,pos(j/count),pos((j+1)/count),.008);
     if(j&&j%2===1){
       const q=pos(j/count);q[1]-=.102;
       light(...q,.059,j===1);
     }
   }
 }
 // Trees lift out of the flood plain. The right bank is further away,
 // leaving a broad wedge of empty sky and copper-coloured water.
 trunk(-3.54,-4.21,5.57,.38,.26);
 trunk(-5.33,-5.1,6.17,.51,-.85);
 trunk(4.34,-5.31,5.64,.45,-.61);
 trunk(6.73,-8.54,6.98,.51,.62);
 house(-3.02,water+.242,-4.68,.79,true);
 house(4.4,water+.255,-7.07,.71,true);
 house(6.46,water+1.35,-8.21,.738,false);
 hammock([3.82,1.07,-5.48],[6.67,1.88,-8.1],10,.49);
 hammock([-4.12,1.958,-3.52],[-2.86,1.31,-4.44],6,.18);
 hammock([4.29,1.38,-5.29],[3.49,.69,-6.65],8,.18);
 // Far forest edge with gaps between peninsulas.
 for(const s of [-1,1]){
   for(let i=0;i<31;i++){
     const z=-8.6-r()*10,x=s*(2.81+r()*11),h=(.69+2.58*r())*Math.min(1,abs(x)*.17);
     const w=.23+.29*r();
     b.oval(0x192843,x,water,z,w*2,.125,w*1.55,6,2);
     const tone=[0x1b3046,0x162843,0x092736,0x1d354c][i%4];
     const tip=foliage()*.29-.145;
     b.line(ink,[x,water,z],[x+tip,water+.94*h,z],.056,.011,3);
     // Distant cedars painted as broken, asymmetric silhouettes.
     for(let j=0;j<8;j++){
       const t=j/8,base=water+h*(.12+t*.74),a=x+t*tip;
       const len=w*(1-t*.81)*(.71+.58*foliage());
       for(const side of [-1,1]){
         const y=base-h*.08*foliage(),l=len*(.7+.45*foliage());
         b.tri([a-side*.09,base,z],[a+side*l,y,z+.03],[a+tip*.18,base+h*.23,z],tone,.88+.13*foliage());
         b.tri([a,base,z],[a+side*l*.71,y-h*.043,z],[a,base+h*.2,z],tone);
       }
     }
   }
   for(let i=0;i<3;i++){
     const x=s*(4.2+r()*4.31),z=-10.3-r()*4.8;
     b.box(0x43324c,x,water+.171,z,.63,.326,.31);
     b.box(paper,x,water+.19,z+.17,.142,.11,.012);
     b.box(ink,x,water+.364,z,.79,.09,.47);
     lamps.push([x,water+.173,z+.19,.37,.91,true]);
   }
 }
 // Keep the posts and near reeds on the left, across from the berth.
 // A chain of five posts along the reed edge gives parallax on a lean.
 for(let i=0;i<5;i++){
   const x=-1.12-.235*i,z=-1.62-.5*i,y=water+.29+r()*.14;
   b.line(0x412a36,[x,water,z],[x,y,z],.033,.031,7);
   for(const f of [.031,.05])b.line(0x9c6444,[x,y-f,z],[x,y-f-.014,z],.033);
   if(i===2){
     b.box(ink,x,y+.126,z,.14,.021,.14);
     b.box(paper,x,y+.058,z,.081,.12,.083);
     for(const j of [-1,1])b.box(ink,x+j*.047,y+.055,z+.043,.012,.136,.013);
     lamps.push([x,y+.066,z+.061,.274,.81]);
   }
 }
 // Timber mooring with a worn, flat cap. Include it in the same two
 // bank draws as the houses, including its reflection below the water.
 const {scale,roost}=fit;
 const [x,y,z]=roost.nest.map((v,i)=>v/scale.getComponent(i));
 const radius=Math.min(.095,.027/scale.x);
 b.line(0x663334,[x,water-.01,z],[x,y-.027,z],radius*.83,radius*.72,10);
 b.line(0xc68648,[x,y-.065,z],[x,y-.044,z],radius*.84,radius*.84,10);
 b.box(0x663935,x,y-.021,z,2*radius,.042,2*radius);
 b.box(0xdd9048,x,y-.006,z,2.05*radius,.012,2.05*radius);
 const g=b.geo();install(parent,g,params);
 // Only the low bank can still be seen in the reflection. Keep the same
 // vertex buffers and a short index for it, with no separate render pass.
 const reflected=new BufferGeometry();
 reflected.attributes=g.attributes;
 const idx=[];
 for(let i=0;i<b.idx.length;i+=3){
   const a=b.idx[i],c=b.idx[i+1],d=b.idx[i+2];
   if(Math.min(b.xyz[a*3+1],b.xyz[c*3+1],b.xyz[d*3+1])<water+1.3)idx.push(a,c,d);
 }
 reflected.setIndex(idx);
 install(parent,reflected,params,true);
 const reeds=new Paint();
 function patch(x,z,range){
   for(let i=0;i<76;i++){
     const f=x+(r()-.5)*range,d=z+(r()-.5)*.42;
     const h=.093+r()**2*.289,sw=(r()-.5)*.168;
     const col=[0x1e5455,0x183045,0x256262,0x417169][i%4];
     reeds.tri([f-.012,water,d],[f+.016,water,d],[f+sw,water+h,d+.02],col);
     if(i%18===0){
       reeds.line(0x738059,[f,water,d],[f+.025,water+h+.045,d],.003,.003,3);
       reeds.oval(0x9d6544,f+.024,water+h+.025,d,.009,.042,.01,5,3);
     }
   }
 }
 for(const s of [-1,1]){
   patch(s<0?-1.6:2.96,-1.96,.71);
   patch(s<0?-1.31:2.35,-1.11,.62);
   patch(2.5*s,-4,1.36);
   for(let j=0;j<34;j++){
     const x=s*(.58+r()*.91),z=-.61-r()*1.83,w=.032+r()*.084;
     if(s>0&&x>.66)continue;
     for(let i=1;i<10;i++){
       const pt=a=>[x+w*cos(a+j),water+.004,z+w*.81*sin(a+j)];
       reeds.tri([x,water,z],pt(i*.628),pt((i+1)*.628),j%2?0x245356:0x275e5a,1-.19*sin(i));
     }
     if(j%8===2){
       for(let i=0;i<9;i++){
         const x1=x+.038*cos(i*2.4),z1=z+.038*sin(i*2.4);
         reeds.tri([x-.014,water+.007,z],[x1,water+.045+.015*sin(i),z1],[x+.014,water+.006,z],0xfc96a0);
       }
       reeds.oval(0xffd878,x,water+.023,z,.017,.022,.017,6,3);
     }
   }
 }
 install(parent,reeds.geo(),params,false,false,true);
}
