import {
  AlwaysStencilFunc, CylinderGeometry, InstancedMesh, Matrix4, DoubleSide, EqualStencilFunc, KeepStencilOp, Mesh, MeshBasicMaterial, PlaneGeometry,
  ReplaceStencilOp, ShaderMaterial, Shape, ShapeGeometry, TubeGeometry, CatmullRomCurve3, Vector3,
} from '@iwsdk/core';
import { scroll } from './race.js';
import { enamel } from './model.js';

const cream=0xffeac0, tile=0xd45330, sienna=0x9c3924, trim=0xf7d290;
const shadow=0x944534, deep=0x193f54, pine=0x167364, leaf=0x75ae43, sun=0xffb31e;
const cherry=0xe84145, blue=0x109bb0, white=0xfff9e3;
const pi=Math.PI;

function aperture(group,w,h,z) {
  const x=w*.5-.004, y=h*.5-.004, a=Math.min(.05,.08*Math.min(w,h));
  const rect=new Shape();
  rect.moveTo(-x+a,-y); rect.lineTo(x-a,-y); rect.quadraticCurveTo(x,-y,x,-y+a);
  rect.lineTo(x,y-a); rect.quadraticCurveTo(x,y,x-a,y);
  rect.lineTo(-x+a,y); rect.quadraticCurveTo(-x,y,-x,y-a);
  rect.lineTo(-x,-y+a); rect.quadraticCurveTo(-x,-y,-x+a,-y);
  const mask=new Mesh(new ShapeGeometry(rect,5),new MeshBasicMaterial({
    colorWrite:false, depthWrite:false, depthTest:false, stencilWrite:true,
    stencilFunc:AlwaysStencilFunc,stencilRef:0x80, stencilZPass:ReplaceStencilOp,
  }));
  mask.renderOrder=-90; mask.position.z=z;
  group.add(mask);
}

function inside(m) {
  m.stencilWrite=true; m.stencilRef=0x80; m.stencilFunc=EqualStencilFunc;
  m.stencilFuncMask=0x80; m.stencilWriteMask=0;
  m.stencilFail=m.stencilZFail=m.stencilZPass=KeepStencilOp;
  return m;
}

function sky(root,base) {
  const plane=new Mesh(new PlaneGeometry(150,100),inside(new ShaderMaterial({
    uniforms:base,
    vertexShader:`
      varying vec2 coord;
      void main() {
        coord=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      void main(){
        vec3 col=mix(vec3(1.,.89,.64),vec3(.12,.65,.94),smoothstep(-.7,1.9,coord.y));
        col=mix(col,vec3(.046,.362,.80),smoothstep(4.,15.,coord.y));
        float d=length(coord-vec2(-2.92,1.43));
        col+=vec3(1.,.62,.23)*(.31/(.16+d*.6)+1.-smoothstep(.32,.34,d));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })));
  plane.position.z=-13; plane.renderOrder=3; root.add(plane);
}

function tree(b,x,y,z,h) {
  b.cyl(0x774631,x,y+h*.26,z,h*.056,h*.52,h*.043,6);
  b.rock(pine,x,y+h*.53,z,h*.168,h*.51,h*.165);
  b.rock(0x439353,x-.017,y+h*.67,z+.008,h*.128,h*.438,h*.13);
}
function flowers(b,x,y,z,w) {
  b.box(tile,x,y-.024,z,w,.051,.061);
  b.box(leaf,x,y,z,w*1.1,.038,.078);
  for(let i=0;i<5;i++) b.rock([0xe22d58,white,0xff6164][i%3],x+w*(.43-.21*i),y+.024*Math.cos(i*5),z+.034,.024,.027,.022);
}
function post(b,x,z,h) {
  for(let k=0;k<7;k++) b.cyl(k%2?cream:cherry,x,h*(k+.5)/7-.018,z,.015,h/7,.015,8);
  b.ball(sun,x,h-.016,z,.019,.021,.019,7);
}
function house(b,x,z,y,w,h,color,side,index) {
  b.origin(x,y,z,side,.64);
  const d=.52, front=d*.5;
  b.box(color,0,h*.5,0,w,h,d);
  b.box(0xb46141,0,.065,0,w+.013,.13,d+.013);
  b.box(trim,0,.143,0,w+.024,.032,d+.023);
  b.box(shadow,0,h-.047,0,w+.04,.093,d+.02);
  for (const sign of [-1,1]) {
    b.box(cream,sign*(w*.5-.024),h*.49,front,.048,h*.93,.023);
    for (let k=0;k<3;k++) b.box(trim,sign*(w*.5-.019),.212+k*.16,front+.01,.064,.055,.034);
    b.box(tile,sign*w*.246,h+.056,0,w*.59,.076,d+.14,0,0,-sign*.34);
    for (let k=0;k<6;k++) b.box(k%2?0xf17640:0xc84c2e,sign*w*.246,h+.099,-.285+k*.112,w*.583,.018,.034,0,0,-sign*.34);
  }
  b.rod(sienna,0,h+.157,-.35,0,h+.157,.35,.031);
  b.box(color,w*.266,h+.166,-.143,.1,.275,.1);
  b.box(sienna,w*.266,h+.306,-.143,.13,.049,.13);
  const door=index%2?0x216f79:deep;
  b.box(cream,0,.254,front+.007,.225,.41,.035);
  b.box(door,0,.252,front+.029,.18,.388,.032);
  b.cyl(door,0,.439,front+.029,.09,.032,.09,14,pi/2);
  for (let i=0;i<7;i++) {
    const u=(i-3)*.055;
    b.box(i%2?cream:(index%2?cherry:blue),u,.541,front+.078,.055,.027,.191,.36);
    b.box(i%2?cream:(index%2?cherry:blue),u,.488,front+.165,.055,.062,.022);
  }
  const rows=h>1.2?2:1;
  for(let row=0;row<rows;row++) for (const sign of [-1,1]) {
    const xx=w*.212*sign, yy=.728+(h-.925)*row;
    b.box(cream,xx,yy,front+.009,.156,.247,.022);
    b.box(deep,xx,yy,front+.025,.124,.215,.023);
    b.box(0x65bcc1,xx-.021,yy+.025,front+.039,.05,.141,.01);
    for(const s of [-1,1]) b.box(index%3===0?0x227377:pine,xx+s*.104,yy,front+.038,.056,.235,.018,0,s*-.43);
    b.box(trim,xx,yy-.123,front+.047,.215,.028,.085);
    if (row===0) flowers(b,xx,yy-.096,front+.073,.162);
  }
  b.origin();
}

function campanile(b,x,z,y,k) {
  b.origin(x,y,z,-.14,k);
  b.box(0xe99252,0,.816,0,.41,1.632,.41);
  for(let i=0;i<4;i++){
    const a=pi*.5*i;
    b.box(cream,Math.sign(Math.cos(a+.4))*.18,.88,Math.sign(Math.sin(a+.4))*.18,.043,1.63,.043);
    b.box(deep,.207*Math.sin(a),1.416,.207*Math.cos(a),.16,.32,.014,0,a);
  }
  for (const h of [1.18,1.64,1.71]) b.box(cream,0,h,0,.48,.07,.48);
  b.cyl(shadow,0,.919,.216,.161,.039,.161,20,pi/2);
  b.cyl(cream,0,.919,.24,.133,.018,.133,20,pi/2);
  b.rod(deep,0,.919,.256,0,1.016,.256,.011);
  b.rod(deep,0,.919,.256,.066,.878,.256,.011);
  b.cyl(0x2a9686,0,2,0,.316,.53,.032,4,0,pi/4);
  b.ball(sun,0,2.295,0,.069);
  b.origin();
}

function bridge(b,z,w,base) {
  for (let i=-9;i<=9;i++) {
    const a=i*.142, c=Math.cos(a), x=w*Math.sin(a);
    const y=base+w*.285*c;
    b.box(i%2?0xf8ce8a:0xf6b875,x,y,z,w*.157,.109,.33,0,0,-a*.34);
    b.box(cream,x,y+.066,z,w*.16,.052,.37,0,0,-a*.34);
    b.box(0xb36542,x,y+.121,z+.13,.019,.094,.021);
    b.box(0xb36542,x,y+.175,z+.13,w*.16,.02,.045,0,0,-a*.34);
  }
  for (const sign of [-1,1]) b.box(trim,sign*w,.052,z,.29,.54,.33);
}

function slide(b,x,z,sign) {
  const path=[];
  for(let j=0;j<=44;j++){
    const a=j*.207;
    const X=x+sign*.344*Math.cos(a), y=.777-.0147*j, Z=z+.365*Math.sin(a);
    path.push(new Vector3(X,y,Z));
    if(j%8===0 && j<31) b.rod(0xf8f0c8,X,-.01,Z,X,y,Z,.025);
  }
  b.put(new TubeGeometry(new CatmullRomCurve3(path),48,.061,7,false),sign>0?0xffad14:0xff5a41,0,0,0,1,1,1);
  for(let k=3;k<44;k+=6){
    const p=path[k], q=path[k+1];
    b.rod(cream,p.x,p.y,p.z,q.x,q.y,q.z,.064,10);
  }
}

// The static town is one draw. Bake warm key light, cool shadow fill,
// proximity to water and distance haze once, with no per-pixel lighting.
function bakeTown(mesh,moving=false) {
  const {position,normal,color}=mesh.geometry.attributes;
  for (let i=0;i<position.count;i++) {
    const x=normal.getX(i), y=normal.getY(i), z=normal.getZ(i);
    const diffuse=Math.min(1,Math.max(0,(-.46*x+.81*y+.36*z+.32)/.94));
    const light=diffuse*diffuse*(3-2*diffuse);
    const ao=.68+.32*Math.min(1,Math.max(0,position.getY(i)*5.7));
    const d=Math.max(0,Math.min(1,(-position.getZ(i)-1.45)/8.55));
    const fog=d*d*(3-2*d)*.78;
    const gain=(1-fog)*(.9+.15*y)*ao;
    color.setXYZ(i,
      color.getX(i)*(.59+.61*light)*gain+.66*fog,
      color.getY(i)*(.63+.44*light)*gain+.86*fog,
      color.getZ(i)*(.78+.15*light)*gain+.94*fog);
  }
  mesh.geometry.deleteAttribute('normal');
  if(!moving) mesh.geometry.deleteAttribute('tag');
}

function ferris(batch,root,mat) {
  const b=batch();
  for (let i=0;i<12;i++) {
    const a=i*pi/6, x=Math.sin(a)*1.03,y=Math.cos(a)*1.03;
    b.rod(cream,0,0,0,x,y,0,.017);
    b.rock([cherry,sun,blue][i%3],x,y,.036,.106,.1,.094);
    b.rock(cream,x,y,.036,.112,.049,.1);
  }
  b.ring(cherry,0,0,0,1.026,.031,44);
  b.ring(cream,0,0,0,.928,.019,44);
  b.cyl(sun,0,0,0,.171,.13,.171,20,pi/2);
  b.cyl(cherry,0,0,.09,.095,.11,.095,20,pi/2);
  const wheel=b.mesh(root,mat); wheel.position.set(.24,.638,-5.87); wheel.scale.setScalar(.424);
  return wheel;
}

export function riviera(group,root,PW,PH,base,batch) {
  aperture(group,PW,PH,root.position.z);
  sky(root,base);
  const mat=inside(enamel(base,'',true)), b=batch();
  const wheel=ferris(batch,root,mat);
  for (let i=-12;i<=12;i++){
    const y=1.05+.256*Math.cos(7*i)+.098*Math.sin(i*16);
    b.rock(i%2?0x599fa1:0x68a9bd,i*1.45,-.15,-8.5,2.14,y,1.75);
    if (i%2===0) for(let j=0;j<5;j++) {
      b.ball(0xfffcf0,i*1.95+j*.428,1.17+.134*Math.cos(i*5)+.093*Math.sin(j*2),-8.02,.55,.092+.02*j,.38,6);
    }
  }
  // The lagoon sits just below the course. Vertex shimmer and reflected
  // bands of the quay keep the water alive past the two curbs.
  const bay=batch();
  bay.box(0x28c7ca,0,-.149,-9,47,.24,18);
  const bayMat=enamel(base,'',true,`
      float shimmer=sin(61.*local.z+clock*2.6+1.4*sin(local.x*83.+clock));
      col=mix(vec3(.024,.35,.48),col,.44+.25*shimmer);
      col+=.17*smoothstep(.86,.98,shimmer)*vec3(.72,.94,1.);
      col*=.65+.41*smoothstep(.0,.108,abs(abs(local.x)-.511));
  `);
  bay.mesh(root,inside(bayMat));
  for(const side of [-1,1]) {
    b.rod(tile,.24+side*.21,0,-5.84,.24,.638,-5.84,.026);
    b.box(0xdf9765,side*2.82,-.11,-2.517,4.04,.356,4.98);
    b.box(0xffdda0,side*2.82,.07,-2.517,4.05,.054,4.99);
    for(let j=0;j<10;j++) {
      const x=side*(.8+j*.43);
      tree(b,x,.08,-4.62,.58+Math.cos(j*4)*.264);
      b.box(j%2?0xf7ae63:0xffcb88,x,.235,-5,.42,.47+j%3*.14,.54);
      b.cyl(tile,x,.53+j%3*.07,-5,.333,.145,.05,4,0,pi/4);
    }
    slide(b,side*.991,-3.29,side);
    for (let i=0;i<5;i++) b.rock(0x269366,side*(.95+.19*i),.51+i*.031,-3.975,.24,.226,.23,1);
  }
  campanile(b,-.602,-3.966,.062,.357);
  campanile(b,1.693,-4.18,.06,.387);
  bridge(b,-3.396,.679,.059);
  bridge(b,-4.72,.98,.025);
  // Festoon of individually tilted pennants between the upper balconies.
  for (let i=0;i<17;i++) {
    const x=(i-8)*.118,y=.61+.096*x*x;
    b.rod(0x784937,x,y,-1.87,x+.118,.61+.096*(x+.118)**2,-1.87,.005,4);
    b.cyl([cherry,cream,blue,sun][i%4],x,y-.048,-1.87,.002,.094,.063,3,0,0,x*.56);
  }
  const town=b.mesh(root,inside(new MeshBasicMaterial({vertexColors:true,toneMapped:false,side:DoubleSide})));
  bakeTown(town);
  town.name='Porto Limone';
  const banks=quays(root,base,batch);
  return {
    update(time,race) {
      wheel.rotation.z=time*.126;
      banks.update(race);
    },
    dispose:banks.dispose,
  };
}

// Each stretch of quay covers 1.36 m of track. All of the moving details
// are painted into the same mesh as their surroundings, including the mill.
function lemons(b,x,z) {
  b.cyl(tile,x,.156,z,.054,.132,.071,7);
  b.cyl(sienna,x,.267,z,.021,.182,.013,5);
  b.rock(pine,x,.38,z,.159,.146,.14);
  b.rock(leaf,x-.019,.432,z,.145,.137,.132);
  for(let i=0;i<7;i++) {
    const a=i*2.4;
    b.rock(0xffdb27,x+.114*Math.cos(a),.398+.047*Math.cos(a*3),z+.113*Math.sin(a),.021,.029,.021);
  }
}

function skiff(b,hull) {
  // Curl the gunwales towards both ends, narrowing the keel and the bow.
  const shape=new CylinderGeometry(1,.72,1,20);
  const a=shape.attributes.position;
  for(let i=0;i<a.count;i++) {
    const z=a.getZ(i);
    a.setX(i,a.getX(i)*(1-.42*z*z));
    a.setY(i,a.getY(i)+.87*z**6);
  }
  shape.computeVertexNormals();
  b.put(shape,hull,0,.017,0,.103,.106,.409);
  b.put(shape,cream,0,.028,0,.105,.103,.411);
  b.put(shape,0x9b5534,0,.031,0,.089,.103,.375);
}

function harbour(b,side) {
  b.origin(.649*side,0,side*.11,side*.067);
  b.part=1;
  const hull=side>0?0x1b3856:cherry;
  skiff(b,hull);
  for(const sign of [-1,1]) b.box(0xe18c4f,0,.098,sign*.133,.153,.021,.071);
  if(side<0) {
    b.cyl(trim,0,.288,0,.011,.46,.011,5);
    for(let j=0;j<6;j++) b.box(j%2?cream:blue,-.007-.026*Math.sin(j*.63),.153+.062*j,.019*(6-j),.018,.063,.038*(6-j));
    b.box(cherry,0,.496,-.064,.011,.053,.134);
  } else {
    b.rod(trim,-.072,.136,-.161,.114,.052,.227,.011);
    b.box(cream,0,.159,.404,.012,.161,.039);
    b.box(sun,0,.24,.414,.015,.035,.096);
  }
  b.part=0; b.origin();
  post(b,.549*side,.474,.256);
  b.box(0xce8544,.681*side,.053,-.542,.313,.084,.204);
  lemons(b,.904*side,.382);
  tree(b,1.08*side,.093,-.451,.66);
  house(b,1.164*side,-.095,.091,.87,1.03,side<0?0xffad5c:0xffce78,-side*1.22,side>0?1:2);
}

function village(b,side) {
  house(b,.977*side,-.141,.09,.872,side>0 ? .99:1.38,side>0?0xffa15e:0xffd274,-side*.98,side>0?1:2);
  const x=side*.69;
  b.rod(0x734d33,x,.528,-.582,x,.573,.493,.005,4);
  b.rod(0x734d33,x,.082,.493,x,.583,.493,.011,5);
  b.part=2;
  for(let i=0;i<6;i++) b.box([cream,0xea4864,blue][i%3],x,.453+i*.007,-.483+i*.16,.009,.152,.115);
  b.part=0;
  for(let i=0;i<8;i++) b.rock(i%3?0xe12b73:leaf,x+.045*side,.112+i*.027,.108+.06*Math.cos(2*i),.054,.068,.064);
  lemons(b,.888*side,.435);
}

function aqueduct(b,side) {
  const x=side*.81;
  b.box(0xdb8848,x,.652,0,.251,.137,1.36);
  b.box(trim,x,.723,0,.273,.04,1.36);
  for(const sign of [-1,1]) {
    b.box(0xe99b5e,x,.311,.563*sign,.24,.608,.213);
    b.box(trim,x,.267,.563*sign,.26,.052,.235);
    for(let i=0;i<6;i++) {
      const a=(i+.5)*.131*pi/2;
      b.box(i%2?trim:cream,x,.229+.354*Math.cos(a),sign*.459*Math.sin(a),.284,.115,.117,-sign*a);
    }
  }
  if(side<0) {
    b.part=3;
    for(let i=0;i<12;i++) {
      const a=i*pi/6;
      b.box(sienna,-.641,.326+.151*Math.cos(a),.151*Math.sin(a),.037,.302,.033,a);
      b.box(i%2?0xd36329:0xec8d38,-.637,.326+.268*Math.cos(a),.268*Math.sin(a),.161,.075,.096,a);
    }
    b.ring(0x8d4a2d,-.56,.326,0,.245,.024,24,0,pi/2);
    b.cyl(sun,-.575,.326,0,.058,.21,.058,10,0,0,pi/2);
    b.part=0;
  } else {
    flowers(b,.647,.236,0,.192);
    tree(b,.7,.09,.24,.388);
    tree(b,.757,.09,-.308,.346);
  }
  tree(b,side*1.2,.09,.287,.917);
}

function cascade(b,side) {
  for(let i=0;i<7;i++) {
    const z=(i-3)*.186, y=.247+.142*Math.cos(i*1.31);
    b.rock(i%2?0x40777c:0x607d7c,side*.951,y*.49,z,.363,y+.229,.23);
    b.rock(leaf,side*.86,1.39*y+.179,z,.224,.091,.243);
    if(i%3===1) tree(b,side*.991,y+.139,z,.456);
  }
  b.part=4;
  for(let i=0;i<9;i++){
    const z=.224+(i-4)*.041;
    b.rod(i%3?0x60dcf5:0xc3fffe,side*.775,.496,z,side*.52,.04,z+.031,.037,5);
    b.rock(white,side*(.535+.04*Math.cos(i)),.084,z,.079,.08,.075);
  }
  b.part=0;
}

function crowd(b,side,n,x,y) {
  const hats=[cherry,sun,blue,0x9361cd];
  for(let i=0;i<n;i++) {
    const z=(i-(n-1)*.5)*.182, shirt=hats[(i+(side>0?1:0))%4];
    const skin=i%3?0xffbe83:0xbf724e;
    b.part=5;
    b.cyl(shirt,x,y+.049,z,.049,.094,.036,6);
    b.rock(skin,x,y+.129,z,.052,.059,.052);
    b.rock(shirt,x,y+.164,z,.059,.031,.057);
    b.box(shirt,x-.04*side,y+.154,z,.067,.014,.079);
    for(const sign of [-1,1]){
      b.box(deep,x-.044*side,y+.13,z+sign*.018,.009,.016,.011);
      b.rod(skin,x,y+.071,z+sign*.032,x-side*.034,y+.129,z+sign*.074,.013,4);
    }
  }
  b.part=0;
}
function fair(b,side,festival) {
  const x=side*.873;
  if(festival) {
    for(let i=0;i<2;i++) {
      b.box(i?tile:trim,side*(.678+i*.269),.153+i*.069,0,.275,.154+i*.138,1.343);
      crowd(b,side,6,side*(.667+i*.262),.229+i*.138);
    }
  } else {
    for(const z of [-.286,.286]) {
      b.cyl(side>0?cherry:blue,x,.253,z,.223,.329,.223,10);
      b.cyl(cream,x,.468,z,.304,.186,.029,10);
      b.cyl(side>0?sun:cherry,x,.53,z,.173,.118,.014,10);
      b.rock(sun,x,.603,z,.031,.047,.031);
    }
    crowd(b,side,4,side*.579,.097);
  }
  for(let i=0;i<4;i++) {
    const z=(i-1.5)*.272, y=.798+.13*Math.cos(i*4);
    b.rod(trim,x,.294,z,x,y,z,.004,3);
    b.rock([cherry,sun,blue,0xec6097][i],x,y,z,.089,.121,.088,1);
  }
}

function quays(root,base,batch) {
  const material=inside(new ShaderMaterial({
    uniforms:base, vertexColors:true, side:DoubleSide,
    vertexShader:`
      attribute vec2 tag;
      varying vec3 tint;
      varying float depth;
      uniform float clock;
      void main(){
        vec3 p=position;
        float u=tag.x;
        if(u==1.) p.y+=.009*sin(clock*3.+p.z*4.);
        if(u==2.) p.x+=.023*sin(clock*4.+p.z*14.)*step(p.y,.49);
        if(u==3.) {
          float a=clock*1.74;
          p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.yz-vec2(.326,0.))+vec2(.326,0.);
        }
        if(u==4.) p.y+=.017*sin(clock*12.+p.z*41.+p.y*57.);
        if(u==5.) p.y+=.061*pow(.5+.5*sin(clock*9.+p.z*43.+p.x*21.),3.);
        p=(instanceMatrix*vec4(p,1.)).xyz;
        depth=-p.z;
        // Let the next block enter from behind the distant villas.
        p.x+=sign(p.x)*1.13*smoothstep(2.16,2.77,depth);
        p.y-=1.15*smoothstep(2.29,2.76,depth);
        tint=mix(color,vec3(.52,.79,.91),.16*smoothstep(1.3,3.36,depth));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float depth;
      void main(){
        if(depth<.002) discard;
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  }));
  const districts=[harbour,village,aqueduct,cascade,fair,(b,side)=>fair(b,side,true)];
  const blocks=districts.map((decorate,i)=>{
    const b=batch();
    for(const side of [-1,1]) {
      if(i!==0) {
        b.box(0xe6935b,side*.716,-.022,0,.394,.195,1.36);
        for(let j=0;j<4;j++) b.box(j%2?cream:trim,side*.718,.071,(j-1.5)*.34,.398,.048,.337);
      }
      decorate(b,side);
    }
    const mesh=new InstancedMesh(b.geometry(),material,3);
    mesh.name='Quay '+i;
    bakeTown(mesh,true);
    mesh.frustumCulled=false;
    root.add(mesh);
    return mesh;
  });
  const m=new Matrix4();
  return {
    update(race) {
      const cam=scroll(race), len=race.course.length;
      for(const mesh of blocks) mesh.count=0;
      const first=Math.floor(cam/1.36);
      for(let k=first;k<first+3;k++) {
        const s=(k+.5)*1.36;
        const block=s>len-2?5:s>len-5?4:s>len*.57?3:s>len*.36?2:s>len*.12?1:0;
        const mesh=blocks[block];
        // Vary the skyline without having to repeat vertex buffers.
        m.makeScale(k%2?-1:1,1+.085*Math.sin(k*4),1).setPosition(0,0,cam-s);
        mesh.setMatrixAt(mesh.count++,m);
      }
      for(const mesh of blocks) {
        mesh.visible=mesh.count>0;
        if(mesh.visible) mesh.instanceMatrix.needsUpdate=true;
      }
    },
    dispose(){ for (const mesh of blocks) mesh.dispose(); },
  };
}
