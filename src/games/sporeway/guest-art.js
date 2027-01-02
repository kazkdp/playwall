import { DoubleSide,FrontSide,InstancedMesh,Object3D,Vector4,ShaderMaterial } from 'three';
import { Clay,TAU } from './craft.js';
import { V } from './layout.js';

// All six casts use the same wet enamel. A moving sky reflection, skylight
// through the rim and little travelling glints, all at the vertices.
// Tags 1 tail, 2 pearl, 3 wing, 4 lantern, 5 bell, 6 thread, 7 syrup, 8 ice.
export function enamel(u,bell=false){
  return new ShaderMaterial({uniforms:{...u,motion:{value:Array.from({length:12},()=>new Vector4())}},vertexColors:true,side:bell?FrontSide:DoubleSide,transparent:bell,depthWrite:!bell,
    vertexShader:`
    uniform vec4 motion[12],sunPath;
    uniform float clock,night;
    attribute float part;
    varying vec3 lit;varying float glass;
    void main(){
      vec3 p=position,n=normal;
      float beat=clock*13.+float(gl_InstanceID)*1.73;
      vec4 action=motion[gl_InstanceID];
      float unfurl=action.x,shine=.0;
      if(part==1.)p.x+=.014*sin(beat+p.z*60.)*smoothstep(.008,.066,-p.z);
      if(part==3.){
        float a=unfurl*(.64+.48*sin(beat*3.));
        p.y+=abs(p.x)*sin(a);p.x*=cos(a);
      }
      if(part==4.)shine=.6+.4*sin(beat*.37);
      if(part==5.){
        float k=.09*sin(clock*4.-p.y*36.);
        p.xz*=1.+k;p.y*=1.-k;
        shine=.28+.14*cos(clock*4.+p.y*80.);
      }
      if(part==6.){
        float k=max(0.,-p.y);
        p.xz+=k*.14*vec2(sin(k*45.-clock*3.+p.x*37.),cos(k*26.+clock*3.));
        p.y*=1.-.88*unfurl;shine=.48;
      }
      if(part==7.){
        float neck=smoothstep(.009,.047,p.y);
        p.xz*=mix(.42,1.,action.y)*(1.-.46*unfurl*neck);
        p.y*=mix(1.55,1.,action.y);
        p.xyz+=vec3(.032*action.y+.016*unfurl,.094*unfurl,0.)*neck;
        shine=.16;
      }
      vec4 obj=vec4(p,1.);
      #ifdef USE_INSTANCING
        obj=instanceMatrix*obj;n=mat3(instanceMatrix)*n;
      #endif
      vec4 mv=modelViewMatrix*obj;
      vec3 v=normalize(-mv.xyz),N=normalize(normalMatrix*n);
      float rim=1.-abs(dot(N,v));
      glass=.33+.52*rim+.14*pow(abs(cos(atan(p.x,p.z)*6.)),8.);
      vec3 r=reflect(-v,N)*mat3(viewMatrix);
      vec3 sun=normalize(vec3(sunPath.x-.23,.73,.44));
      float flash=max(0.,dot(sun,r));
      float window=smoothstep(.84,.94,r.y)+smoothstep(.95,.99,r.x);
      float k=.85+.43*(N*mat3(viewMatrix)).y;
      vec3 pearl=.48+.48*cos(vec3(.2,2.2,4.3)+rim*6.+p.z*95.);
      vec3 dye=color;
      if(part==1.||part==2.)dye+=pearl*.31;
      if(part==8.)dye=mix(dye,vec3(1.,.59,.18),unfurl);
      lit=dye*(k*(1.-.43*night)+shine)+rim*rim*(.22+.33*pearl)
        +(.23*window+1.7*pow(flash,46.)+.24*pow(flash,6.))*vec3(.97,1.,1.);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec3 lit;varying float glass;
      void main(){
        gl_FragColor=vec4(lit,${bell?'glass':'1.'});
        #include <colorspace_fragment>
      }`});
}
const ink=0x16132b,white=0xfff7da,gold=0xffb62e;
function eyes(g,x,y,z,r){
  for(const d of [-1,1]){
    g.bean(d*x,y,z,r,r,r,ink,9,6,0);
    g.bean(d*(x+.37*r),y+.44*r,z+.75*r,.29*r,.29*r,.29*r,white,5,3);
  }
}

function fish(g){
  g.tag=1;
  g.grid(20,19,(u,v,i,j)=>{
    const a=u*TAU,r=Math.sin(Math.PI*v)**.63*(.53+.78*v),h=Math.cos(a);
    g.vertex(.016*r*Math.sin(a),.022*r*h,.087*v-.046,
      h<-.33?0xffedaf:h<.15?0x56e4ca:h<.65?0x068dad:0x123072,(i+j)%3?.94:1.26);
  });
  for(const d of [-1,1]){
    // Forked tail and long, translucent-looking flying fins with gilt rays.
    g.grid(7,6,(u,v,i)=>g.vertex(.002*Math.sin(u*5),d*(.005*u+v*(.008+.017*u)),
      -.036-v*(.023+.016*u),i%3?0xe56b38:0xffcb55),false);
    g.grid(9,6,(u,v,i)=>g.vertex(d*(.012+v*(.026+.013*Math.sin(u*3))),
      -.003+v*(.016+.006*Math.sin(u*4)),.013-u*.016-v*(.016+.03*u),i%3?0x46bfc6:0xffda77),false);
    g.cord([V(d*.014,.008,.019),V(d*.016,0,.015),V(d*.014,-.009,.019)],.001,gold,5);
  }
  g.tag=0;eyes(g,.012,.006,.026,.005);
  g.bean(0,-.004,.04,.005,.002,.002,0xff8451,8,4);
}
function ladybirds(g){
  g.bean(0,.009,.021,.014,.011,.012,ink,10,6);
  for(const d of [-1,1]){
    for(let i=0;i<3;i++){
      const z=.012*(i-1);
      g.cord([V(d*.012,.009,z),V(d*.021,.008,z*1.25),V(d*.025,0,z*1.5)],.0015,ink,4);
    }
    g.cord([V(d*.006,.015,.025),V(d*.013,.026,.034),V(d*.016,.025,.035)],.0008,ink,4);
    g.bean(d*.011,.014,.022,.004,.004,.005,white,6,4);
    g.tag=3;
    g.grid(12,9,(u,v)=>{
      const a=u*Math.PI,b=v*Math.PI;
      g.vertex(d*(.0007+.020*Math.sin(a)*Math.sin(b)),.006+.020*Math.cos(a)*Math.sin(b),.023*Math.cos(b)-.004,0xea2318);
    },false);
    for(const [a,b] of [[.39,1.02],[.96,1.43],[.49,2.03],[1.03,2.41]]){
      g.bean(d*.020*Math.sin(a)*Math.sin(b),.006+.0194*Math.cos(a)*Math.sin(b),
        .023*Math.cos(b)-.004,.0044,.0041,.0044,ink,7,4,0);
    }
    g.tag=0;
  }
  eyes(g,.006,.011,.031,.003);
}
function frost(g){
  g.tag=8;
  for(let i=0;i<12;i++){
    const a=i*TAU/12,x=.037*Math.sin(a),z=.037*Math.cos(a),h=i%2?.022:.046;
    g.lathe(x,0,z,[[-.003,.016],[h*.45,.013],[h,.008],[h+.014,0,0,white]],i%2?0xabddff:0x50bbe4,6);
    for(const d of [-1,1])g.cord([V(x,h*.35,z),V(x*1.45+d*z*.24,h*.72,z*1.45-d*x*.24)],[.004,.0004],0xdffcff,4);
  }
  g.lathe(0,0,0,[[0,.046],[.013,.055],[.032,.04],[.036,.028]],0x72d8ee,12);
}
function bell(g){
  g.tag=5;
  g.grid(72,25,(u,v,i,j)=>{
    const a=u*TAU,b=v*Math.PI*.52,scallop=Math.cos(a*12),r=.082*Math.cos(b)*(1+.033*scallop);
    g.vertex(r*Math.sin(a),.079*Math.sin(b)+.006*scallop*(1-v)**4,r*Math.cos(a),
      j<2?0xffb3c7:i%6===0?0xffdaac:j<5?0x8945cf:0x7c6be7,.72+.28*v);
  });
}
function jellyfish(g){
  for(let i=0;i<12;i++){
    const a=i*TAU/12,x=Math.sin(a),z=Math.cos(a);
    g.tag=4;
    g.bean(.074*x,.029,.074*z,.0045,.0045,.0045,0xffedac,8,6);
    g.tag=6;
    const line=Array.from({length:23},(_,j)=>{
      const k=j/22,r=.063-.031*k+.006*Math.sin(11*k);
      return V(x*r,-k*(i%2?.123:.093)-.003,z*r);
    });
    g.cord(line,line.map((_,j)=>.0037-.002*j/22),i%2?0xffa2be:0x79eee4,6);
    g.bean(...line.at(-1).toArray(),.004,.007,.004,0xffdf72,7,5);
  }
  g.tag=4;g.bean(0,.005,0,.046,.028,.046,0xf68fb2,20,12);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    g.bean(.021*Math.sin(a),.038,.021*Math.cos(a),.009,.015,.009,0xffc67a,10,7);
  }
  g.tag=0;eyes(g,.018,.036,.071,.006);
}
function honey(g){
  g.tag=7;
  g.lathe(0,0,0,[[0,0],[.002,.048],[.006,.049],[.009,.043],[.011,.034],
    [.012,.024],[.015,.017],[.019,.011],[.024,.007],[.031,.005],[.037,.006],
    [.042,.009],[.049,.011],[.055,.008],[.058,0]],0xff8404,32,.056);
  for(let i=0;i<7;i++){
    const a=i*2.4;
    g.bean(.042*Math.sin(a),.004,.042*Math.cos(a),.012,.005,.012,0xffad10,10,6);
    g.bean(.036*Math.sin(a),.009,.036*Math.cos(a),.002,.002,.002,0xffeb7a,6,4);
  }
}
function floating(g){
  g.tag=4;g.bean(0,0,-.006,.007,.006,.012,0xffdc31,10,7);
  g.tag=0;g.bean(0,0,.006,.006,.006,.008,0x511646,8,6);
  g.tag=3;
  for(const d of [-1,1])g.bean(d*.012,.004,0,.013,.0015,.006,0x9deff7,8,5,0);
}
export function guests(root,u){
  const casts={fish,ladybirds,frost,jellyfish,honey,floating};
  const dome=new Clay();bell(dome);
  const cap=dome.mesh(root,enamel(u,true));cap.visible=false;cap.renderOrder=999;
  const mat=enamel(u),o=new Object3D(),pool={};
  for(const [kind,model] of Object.entries(casts)){
    const g=new Clay();model(g);
    const m=pool[kind]=new InstancedMesh(g.geometry(),mat,12);
    m.name=kind;m.frustumCulled=m.visible=false;root.add(m);
  }
  let last;
  return s=>{
    if(last)last.visible=false;
    cap.visible=false;
    const t=s.trouble,m=pool[t?.kind];
    if(!m||t.mode!=='visit'||s.phase!=='crossing')return;
    last=m;m.count=0;
    for(const q of t.items){
      if(q.scale<.001)continue;
      o.position.copy(q.p);o.scale.setScalar(q.scale);
      o.rotation.set(q.pitch,q.yaw,0,'YXZ');o.updateMatrix();
      mat.uniforms.motion.value[m.count].set(t.kind==='floating'?1:q.open,q.puddle??0,0,0);
      if(t.kind==='jellyfish'){
        cap.visible=true;cap.position.copy(o.position);cap.rotation.copy(o.rotation);cap.scale.copy(o.scale);
      }
      m.setMatrixAt(m.count++,o.matrix);
    }
    m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;
  };
}
