import * as T from 'three';
import { aviatorMaterial } from './aviator-paint.js';

// Model units follow the proportions of the front elevation. The origin
// is the game's tag point. The root joint is at the base of the spine.
export const UNIT=.00068;
const vec=(...v)=>new T.Vector3(...v);
const ochre=0xd2946a,light=0xe9b789,cream=0xffe9ca,rose=0xeca99e,
  leather=0x553529,brass=0xc6944a,white=0xffffff;
const fur=[.79,0,0],metal=[.32,.78,0],eyeFinish=[.29,0,2];

export function buildFlyer(){
  const bones=[],origin=[],pos=[],uv=[],rgb=[],indices=[],weights=[],skin=[],finish=[];
  function joint(parent,name,x,y,z){
    const b=new T.Bone(),p=vec(x,y,z);
    b.name=name;
    b.position.copy(p);
    if(parent!==null){bones[parent].add(b);b.position.sub(origin[parent]);}
    b.position.multiplyScalar(UNIT);
    origin.push(p);
    return bones.push(b)-1;
  }
  const base=joint(null,'Spine',0,-104,0);
  const head=joint(base,'Head',0,12,0);
  const tail=joint(base,'Tail',0,-100,-32);
  const sides=[];
  const pigment=new T.Color();
  function vertex(p,bone,c,texture=[986,986],surface=fur,occlusion=1){
    pos.push(p.x*UNIT,p.y*UNIT,p.z*UNIT);
    pigment.setHex(c).multiplyScalar(occlusion);
    rgb.push(pigment.r,pigment.g,pigment.b);
    uv.push(texture[0]/2048,texture[1]/2048);
    finish.push(...surface);
    if(typeof bone==='number'){skin.push(bone,0,0,0);weights.push(1,0,0,0);}
    else{skin.push(bone[0],bone[1],0,0);weights.push(1-bone[2],bone[2],0,0);}
  }
  // Indexed rings with shared normals. Duplicate the final longitude on
  // the skull to place its texture seam under the back of the strap.
  function rings(n,count,put,flip=false,seam=false){
    const first=pos.length/3;
    for(let i=0;i<count;i++)for(let k=0;k<n;k++){
      put(i,2*Math.PI*k/(seam?n-1:n),k);
      if(!i || (seam && k===n-1))continue;
      const a=first+(i-1)*n+k,b=first+(i-1)*n+(k+1)%n;
      if(flip)indices.push(a,a+n,b,b,a+n,b+n);
      else indices.push(a,b,a+n,b,b+n,a+n);
    }
  }
  function oval(b,c,x,y,z,w,h,d,angle=0,n=8,m=5,surface=fur){
    const ca=Math.cos(angle),sa=Math.sin(angle);
    rings(n,m+1,(i,a)=>{
      const t=Math.PI*(i/m-.5),r=Math.cos(t);
      const X=w*Math.sin(a)*r,Y=h*Math.sin(t);
      vertex(vec(x+ca*X-sa*Y,y+sa*X+ca*Y,z+d*Math.cos(a)*r),b,c,undefined,surface);
    });
  }
  // A tapered sweep for tuft tips, limbs, the curved tail and the bridge.
  function sweep(b,path,radii,colors,n=8,ratio=1){
    const line=new T.CatmullRomCurve3(path.map(p=>vec(...p)));
    const last=radii.length-1,frames=line.computeFrenetFrames(last,false);
    const points=radii.map((_,i)=>line.getPointAt(i/last));
    rings(n,last+1,(i,a)=>{
      const p=points[i].clone().addScaledVector(frames.normals[i],Math.cos(a)*radii[i])
        .addScaledVector(frames.binormals[i],Math.sin(a)*radii[i]*ratio);
      vertex(p,typeof b==='function'?b(i/last):b,Array.isArray(colors)?colors[i]:colors);
    });
  }
  // Cheeks flare out below the eyes. Push the centre of the snout forward.
  const skull=[
    [1,2,2],[6,38,31],[16,65,48],[29,85,62],[44,93,69],
    [60,91,73],[78,87,76],[96,85,75],[115,81,70],[133,72,62],
    [148,55,49],[158,32,30],[162,.1,.1]
  ];
  rings(33,skull.length,(i,a)=>{
    a-=Math.PI;
    const [y,w,d]=skull[i],x=w*Math.sin(a),f=Math.cos(a);
    const snout=Math.exp(-((y-53)**2)/650)*Math.max(f,0)**6;
    const z=d*f+16*snout;
    vertex(vec(x,y,z),head,white,[512+a*161,512+(82-y)*3.1],
      [.82,0,1],y<15 ? .84 : 1);
  },false,true);

  const tummy=[[ -135,2,1],[-131,23,21],[-119,47,42],[-99,61,52],
    [-75,58,52],[-48,50,45],[-24,45,38],[-9,46,36],[8,39,36],[21,24,22]];
  rings(20,tummy.length,(i,a)=>{
    const [y,w,d]=tummy[i],x=w*Math.sin(a),z=d*Math.cos(a);
    const patch=z>0&&((y+77)/65)**2+(x/46)**2<1;
    const back=z<0&&i===6&&Math.abs(x)<20&&Math.abs(x)>5;
    vertex(vec(x,y,z),base,patch?cream:back?0xb67050:ochre,undefined,fur,
      [ .62,.78,.92,1,1,1,.91,.66,.42,.35][i]);
  });
  sweep(tail,[[0,-102,-27],[0,-111,-72],[8,-101,-118],[18,-65,-146],[24,-60,-166]],
    [8,12,14,15,16,17,18,16,11,0],[ochre,ochre,ochre,ochre,light,light,cream,cream,cream,cream],10);
  // Soft ruff with a pointed, layered silhouette.
  oval(base,cream,0,-21,39,40,27,13,0,12,6);
  for(const s of [-1,0,1]){
    sweep(base,[[s*15,-15,43],[s*22,-29,45],[s*28,s?-46:-60,50]],
      [9,16,15,10,0],cream,8,.68);
    sweep(head,[[s*10-4,146,8],[s*12+1,164,7],[s*19+12,s?177:189,4]],
      [11,14,9,0],light,7,.84);
  }
  // Curved leather strap running under both lens barrels.
  const strap=[[-10,0],[-9,4],[-6,5],[6,5],[9,4],[10,0]];
  rings(32,strap.length,(i,a)=>{
    const [dy,r]=strap[i],f=Math.cos(a);
    const y=107+41*f+dy;
    const t=Math.sqrt(Math.max(.05,1-((y-80)/85)**2));
    vertex(vec((88*t+r)*Math.sin(a),y,(79*t+r)*f),head,
      i===2?0x895944:i===3?0x714534:leather);
  });
  sweep(head,[[-21,145,54],[0,150,55],[21,145,54]],[5,7,7,7,5],leather);
  // Little inverted heart-shaped nose with a dark lower edge.
  const nose=[[51,.7,1],[54,6,4],[58,10,5],[61,8,4],[62,1,1]];
  rings(10,nose.length,(i,a)=>{
    const [y,w,r]=nose[i];
    vertex(vec(w*Math.sin(a),y,86+r*Math.cos(a)),head,
      [0x732b31,0xc05d61,0xf48c89,0xffb19b,0x9b4947][i],undefined,[.36,0,0]);
  });

  for(const s of [-1,1]){
    const side=s<0?'L':'R';
    const arm=joint(base,'Shoulder_'+side,s*36,-12,0);
    const elbow=joint(arm,'Elbow_'+side,s*72,-34,4);
    const paw=joint(arm,'Paw_'+side,s*112,-56,9);
    const foot=joint(base,'Leg_'+side,s*38,-102,0);
    const eye=joint(head,'Eye_'+side,s*43,78,68);
    const star=joint(paw,'High_five_'+side,s*112,-27,10);
    const ear=[];
    sides.push({s,arm,elbow,paw,foot,eye,ear,star});
    // Six linked joints along the cartilage. The shell wraps back over
    // the rim so the ears have real thickness from the rear and side.
    const centre=t=>vec(s*(69+141*t),105+161*t,-11-25*t);
    for(let j=0;j<6;j++){
      ear.push(joint(j===0?head:ear[j-1],'Ear_'+side+'_'+j,...centre(j/6).toArray()));
    }
    const earProfile=[
      [0,22],[.1,43],[.22,55],[.35,62],[.48,63],[.60,59],
      [.71,51],[.82,40],[.91,29],[.97,17],[1,1]
    ];
    const shell=[
      [-1,0,0xb27553],[-.97,.19,light],[-.91,.29,0xffd498],[-.84,.29,ochre],
      [-.78,.23,0xa7554d],[-.64,.09,0xd58077],[-.37,-.03,0xe99388],
      [0,-.07,0xffb7a6],[.39,0,0xffc4b0],[.66,.14,0xf3a497],
      [.79,.25,0xd78073],[.85,.3,0xffd99e],[.95,.22,light],[1,.02,ochre],
      [.91,-.24,ochre],[.54,-.44,light],[0,-.5,light],[-.58,-.39,ochre],[-.9,-.22,ochre]
    ];
    rings(shell.length,earProfile.length,(i,a,k)=>{
      const [t,w]=earProfile[i],[l,r,col]=shell[k],p=centre(t);
      p.x+=s*w*.76*l;p.y-=w*.65*l;p.z+=w*(r-.14*l);
      const idx=Math.min(t*6,5),j=Math.floor(idx);
      vertex(p,[ear[j],ear[Math.min(5,j+1)],idx-j],col,undefined,
        k>=4&&k<=10?[.78,0,3]:fur,.70+.30*Math.min(1,t*3));
    },s<0);
    for(let j=0;j<2;j++){
      sweep(ear[0],[[s*79,103,0],[s*99,107+j*6,9],[s*117,113+j*29,9]],
        [6,10,7,0],cream,7);
      sweep(head,[[s*73,59-j*10,15],[s*86,53-j*10,17],[s*(99-j*3),43-j*15,18]],
        [10,9,6,0],j?cream:light,7);
    }
    // Painted irises on shallow convex caps. Whites stay on the outer edge.
    const iris=[[1,-6],[.98,.3],[.80,3],[.43,5.5],[0,6]];
    rings(18,iris.length,(i,a)=>{
      const [r,lift]=iris[i],u=r*Math.cos(a),v=r*Math.sin(a);
      const x=43+20*u,y=78+21*v;
      vertex(vec(s*x,y,72-11*u+lift-1.5*r*r),eye,white,[124-117*u,128-117*v],eyeFinish);
    },s<0);

    // Brass rims, leather padding and inset blue lenses along the brow.
    const frame=vec(s*42,147,48);
    const normal=vec(.46*s,.73,.64).normalize(),right=vec(normal.z,0,-normal.x).normalize();
    const up=normal.clone().cross(right);
    const steps=[
      [0,-12,leather],[30,-12,leather],[34,-8,0x42281f],[35,-2,0x78503b],
      [34,2,0x42281f],[32,3,leather],[31,4,0xeeb75b],[31,9,brass],
      [29,11,0xffd681],[25,11,brass],[24,9,0x67452e],[23,8,0x442f2a],
      [23,8,white],[17,11,white],[8,12,white],[0,12.2,white]
    ];
    rings(18,steps.length,(i,a)=>{
      const [r,z,c]=steps[i],x=r*Math.cos(a),y=r*Math.sin(a);
      const p=frame.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(normal,z);
      vertex(p,head,c,i>=12?[128+x*5,896-y*5]:undefined,i>=12?[.24,.12,0]:i>=6&&i<11?metal:fur);
    });
    oval(head,brass,s*78,121,33,6,13,6,.55*s,7,4,metal);
    oval(head,leather,s*80,121,35,5,9,5,.55*s,7,4);
    // Arm weights interpolate to the moving wrist for cover and contact.
    sweep(t=>t<.5?[arm,elbow,2*t]:[elbow,paw,2*t-1],[[s*28,-9,0],[s*53,-23,1],[s*81,-44,5],[s*113,-56,9]],
      [14,18,17,16,15,12,9],[ochre,ochre,ochre,ochre,light,light,rose],10);
    oval(paw,rose,s*114,-57,10,13,10,9,-s*.3);
    for(let k=-1;k<=1;k++){
      oval(paw,rose,s*(124-Math.abs(k)*3),-59+k*6,11,8,4.1,4,s*(k*.24-.36),6,4);
      oval(foot,rose,s*(49+k*8),-178,28-Math.abs(k)*3,5.8,6,10,0,6,4);
    }
    oval(paw,rose,s*105,-65,15,5,8,4,-s*.22,6,4);
    oval(foot,ochre,s*43,-110,1,29,41,35,-s*.12,11,7);
    sweep(foot,[[s*43,-123,0],[s*42,-145,1],[s*45,-169,9],[s*49,-175,27]],
      [17,15,12,12,13,12,4],[ochre,ochre,light,rose,rose,rose,rose],9);
    // The high-five sparkle is attached to the wrist, not the scene.
    for(const angle of [0,Math.PI/2])
      oval(star,0xffd45b,s*112,-27,10,3,11,3,angle,6,3,metal);
  }
  const geo=new T.BufferGeometry();
  for(const [name,a,size] of [['position',pos,3],['color',rgb,3],['finish',finish,3],
    ['uv',uv,2],['skinWeight',weights,4]])geo.setAttribute(name,new T.Float32BufferAttribute(a,size));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Smooth the duplicate UV seam down the back of the skull.
  const normals=geo.attributes.normal,a=new T.Vector3(),b=new T.Vector3();
  for(let j=0;j<skull.length*33;j+=33){
    a.fromBufferAttribute(normals,j).add(b.fromBufferAttribute(normals,j+32)).normalize();
    normals.setXYZ(j,a.x,a.y,a.z);normals.setXYZ(j+32,a.x,a.y,a.z);
  }
  const mesh=new T.SkinnedMesh(geo,aviatorMaterial());
  mesh.name='Peek';mesh.frustumCulled=false;mesh.add(bones[base]);
  mesh.bind(new T.Skeleton(bones));
  return {mesh,bones,sides,base,head,tail};
}
