import * as T from 'three';
import { batch, pane } from './stage.js';
import { far, landingY, copingHeight } from './layout.js';

// The garden beyond the stairs: lawn, path, cottage, trees, hills and clouds.
// It stands upright although the flight itself is tipped toward the player.
// Its zero is the middle of the wall behind the landing, +Y is up, and `e` is
// the distance beyond that wall. Scenery only: nothing here is ever touched,
// and it stays softer than the paint so that the smashing stands out.
export const kinds={plain:0,leaf:1,lawn:2,path:3,tile:4,pane:5};
const smooth=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const cottage={x:3.7,e:8.6};

// Starts with the slope of the tipped bank, so that the two lawns meet
// without a crease, then levels off and rolls away into hills.
export function terrain(L){
  const slope=Math.tan(L.angle);
  const swell=(x,e)=>smooth(e,1.5,7)*(.16*Math.sin(x*.55+e*.4)+.12*Math.sin(x*.23-e*.31+2))
    +smooth(e,16,34)*(3.4+1.7*Math.sin(x*.13+.6)+.9*Math.sin(x*.29+e*.1));
  // The slope falls off with e, this is its running sum.
  const ease=6.5, rise=e=>slope*ease*(1-Math.exp(-e/ease));
  const raw=(x,e)=>rise(e)+swell(x,e);
  return (x,e)=>{
    // A level place for the cottage.
    const flat=1-smooth(Math.hypot((x-cottage.x)*.8,e-cottage.e),1.7,3.4);
    return raw(x,e)*(1-flat)+raw(cottage.x,cottage.e)*flat;
  };
}

export function sceneryFinish(){
  return new T.ShaderMaterial({...pane,
    vertexShader:`
      attribute vec4 pigment;
      varying vec4 paint;varying vec3 n,p;varying float away;
      void main(){
        paint=pigment;p=position;n=normal;
        vec4 at=vec4(position,1.);
        #ifdef USE_INSTANCING
          at=instanceMatrix*at;
        #endif
        vec4 v=modelViewMatrix*at;away=length(v.xyz);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec4 paint;varying vec3 n,p;varying float away;
      float hash(vec2 a){vec3 q=fract(a.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float grain(vec2 v){
        vec2 a=floor(v), b=fract(v); b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
      }
      // Detail that would be finer than a pixel fades to its average, or it
      // would crawl whenever the head moves.
      float fine(vec2 v){vec2 w=fwidth(v);return mix(grain(v),.5,smoothstep(.35,1.1,max(w.x,w.y)));}
      void main(){
        float k=paint.w;
        vec3 c=paint.rgb, N=normalize(n);
        float sun=dot(N,normalize(vec3(-.45,.85,.35)));
        if(k<.5)c*=.95+.1*fine(p.xy*9.+p.z);
        else if(k<1.5){
          vec2 u=p.xy*vec2(1.,1.1)+p.z*vec2(.73,.41);
          c*=.74+.34*fine(u*7.)+.2*fine(u*19.);
        }else if(k<2.5){
          // Mown in soft stripes.
          float s=sin(p.x*2.6), edge=fwidth(p.x*2.6);
          c*=1.+.045*smoothstep(-.25-edge,.25+edge,s)*(1.-smoothstep(9.,15.,-p.z));
          c*=.86+.2*fine(p.xz*3.1)+.1*fine(p.xz*31.);
        }else if(k<3.5){
          vec2 u=p.xz*vec2(2.9,2.4);u.x+=.5*mod(floor(u.y),2.);
          vec2 f=abs(fract(u)-.5), w=fwidth(u);
          float gap=max(smoothstep(.45-w.x,.485,f.x),smoothstep(.44-w.y,.48,f.y));
          c*=(.92+.16*hash(floor(u)))*(1.-.24*gap*(1.-smoothstep(.2,.7,max(w.x,w.y))));
        }else if(k<4.5){
          float row=p.y*8., w=fwidth(row);
          c*=mix(.88,.74+.3*fract(row),1.-smoothstep(.2,.8,w));
        }else c=mix(c,vec3(.86,.95,1.),.35+.3*N.y);
        vec3 light=mix(vec3(.5,.56,.66),vec3(1.12,1.07,.95),smoothstep(-.35,.95,sun));
        vec3 col=mix(c*light,vec3(.70,.85,.97),.62*smoothstep(9.,46.,away));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`});
}

// A soft round cushion. The light falls on it as on one big ball around
// `heart`, which is what makes several of them read as one leafy crown.
export function puff(b,color,x,y,z,r,{squash=.86,heart=[x,y-r*.4,z],detail=2,kind=kinds.leaf,low=.6,high=1.12,wobble=.09,seed=0}={}){
  const g=new T.IcosahedronGeometry(1,detail), a=g.attributes.position, m=g.attributes.normal, v=new T.Vector3(), o=new T.Vector3();
  const tops=[];
  for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(a,i).normalize();
    const k=r*(1+wobble*(Math.sin(v.x*4.1+seed)*Math.sin(v.y*4.7+seed*2)+.6*Math.sin(v.z*5.3+seed*3)));
    o.copy(v);tops.push(low+(high-low)*(.5+.5*v.y));
    v.multiplyScalar(k);v.y*=squash;
    a.setXYZ(i,v.x,v.y,v.z);
    v.x+=x-heart[0];v.y+=y-heart[1];v.z+=z-heart[2];
    v.normalize().multiplyScalar(.75).add(o).normalize();
    m.setXYZ(i,v.x,v.y,v.z);
  }
  b.add(g,color,x,y,z,kind);
  // Darker underneath, lighter on top.
  const p=g.attributes.pigment;
  for(let i=0;i<a.count;i++)p.setXYZ(i,p.getX(i)*tops[i],p.getY(i)*tops[i],p.getZ(i)*tops[i]);
}

function tree(b,x,y,z,h,color,random,kind){
  const trunk=h*.3, r=h*.3, heart=[x,y+trunk+r*.5,z];
  b.add(new T.CylinderGeometry(h*.03,h*.05,trunk*1.6,7),0x8a6a4e,x,y+trunk*.7,z,kinds.plain);
  const turn=random()*6.3, n=kind==='tall'?4:6;
  for(let i=0;i<n;i++){
    const a=turn+i*2.4, s=(.62+.3*random())*r;
    if(kind==='tall')puff(b,color,x+.12*r*Math.cos(a),y+trunk+r*(.35+.62*i),z+.12*r*Math.sin(a),r*(.88-.17*i),{heart,seed:random()*9,squash:1.05});
    else puff(b,color,x+(i?.62*r*Math.cos(a):0),y+trunk+r*(i?.3+.34*(i%3):1.05),z+(i?.5*r*Math.sin(a):0),i?s:r*.92,{heart,seed:random()*9});
  }
}

function house(b,y){
  const {x,e}=cottage, w=3, d=2.1, h=1.62, top=1.22, z=-e, front=z+d/2;
  const {box}=b, over=.22, run=w/2+over, pitch=Math.atan2(top,w/2), length=run/Math.cos(pitch);
  // The gable looks down the garden.
  const wall=new T.Shape([[-w/2,-.3],[w/2,-.3],[w/2,h],[0,h+top],[-w/2,h]].map(p=>new T.Vector2(...p)));
  b.add(new T.ExtrudeGeometry(wall,{depth:d,bevelEnabled:false}),0xf6eede,x,y,z-d/2,kinds.plain);
  for(const s of [-1,1])
    box(0xc9765a,x+s*(w/4+over/2),y+h+top/2-over*top/w+.06,z+.04,length+.05,.1,d+.5,kinds.tile,.03,0,0,-s*pitch);
  box(0xb5654c,x,y+h+top+.1,z+.04,.2,.1,d+.52,kinds.plain,.04);
  box(0xd9c3a8,x-.8,y+h+top*.75,z-.35,.34,1.1,.34,kinds.plain,.03);
  box(0xb98d72,x-.8,y+h+top*.75+.57,z-.35,.44,.1,.44,kinds.plain,.03);
  // Door, two windows with boxes of flowers, and a round one in the gable.
  box(0xe9dfcb,x,y+.58,front+.01,.78,1.3,.05,kinds.plain,.02);
  box(0x6fa3a8,x,y+.56,front+.035,.62,1.2,.05,kinds.plain,.02);
  box(0xe7c069,x+.21,y+.55,front+.075,.05,.05,.04,kinds.plain);
  box(0xcfc4b2,x,y-.05,front+.22,1.05,.12,.42,kinds.plain,.03);
  for(const s of [-1,1]){
    const u=x+s*.98;
    box(0xfffaf0,u,y+.88,front+.012,.62,.7,.05,kinds.plain,.02);
    for(const [i,j] of [[-1,-1],[1,-1],[-1,1],[1,1]])box(0x8fb9cc,u+i*.128,y+.88+j*.15,front+.034,.22,.26,.03,kinds.pane);
    box(0x9c6d4c,u,y+.45,front+.12,.68,.13,.18,kinds.plain,.02);
    for(let i=0;i<4;i++)puff(b,[0xf0b6c4,0xfff3e2][i%2],u-.24+i*.16,y+.55,front+.13,.095,{detail:0,seed:i});
  }
  b.add(new T.CylinderGeometry(.25,.25,.05,20),0xfffaf0,x,y+h+.42,front+.012,kinds.plain,Math.PI/2);
  b.add(new T.CylinderGeometry(.19,.19,.05,20),0x8fb9cc,x,y+h+.42,front+.026,kinds.pane,Math.PI/2);
}

export function world(root,L){
  let seed=4177;
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const at=terrain(L), group=new T.Group(), b=batch(), size=L.size;
  group.name='Far garden';
  group.position.set(0,landingY+copingHeight-.032,-far-.155).applyMatrix4(L.matrix);
  group.scale.setScalar(size);root.add(group);

  // Trees first: the lawn is darker under them.
  const greens=[0x7fae5a,0x6b9f57,0x8fb766,0x5d9160,0x9bbd6e];
  const trees=[
    [-1.9,8.8,2.5],[-3.7,7.4,2.9],[-5.6,9.4,3.3],[-3.1,11.2,3.4,'tall'],[-7.8,8,3.1],[-10.4,10.4,3.6],
    [.6,12.4,3.1],[1.5,13.6,3.8,'tall'],[6.9,10.6,3.3],[6.4,7.3,2.3],[8.8,8.7,3],[11.4,10.2,3.5,'tall'],[14.2,9.4,3.4],[-13.6,9,3.5],[5,13.2,3.9],[-.9,14.4,3.6]];
  // Far woods: single cushions along the foot of the hills.
  const woods=Array.from({length:34},(_,i)=>[-33+i*2+random(),17+3.5*random(),1.3+1.1*random()]);

  // Lawn, closer together where it is near and in the middle.
  const cols=56, rows=34, spots=[], tints=[], index=[], grass=new T.Color(0xa9c763), meadow=new T.Color(0x8db56b), tint=new T.Color();
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols*2-1, x=u*(9+33*u*u), e=j?.12+46*(j/rows)**2.1:0;
    let shade=1;
    for(const [tx,te,h] of trees)shade-=.3*Math.max(0,1-Math.hypot(x-tx-h*.1,(e-te)*1.2)/(h*.42));
    shade-=.24*Math.max(0,1-Math.hypot((x-cottage.x-.3)*.8,e-cottage.e)/2.2);
    tint.copy(grass).lerp(meadow,smooth(e,8,24)).multiplyScalar(Math.max(.55,shade));
    spots.push(x,at(x,e),-e);tints.push(tint.r,tint.g,tint.b,kinds.lawn);
    if(i<cols&&j<rows){const a=j*(cols+1)+i, c=a+cols+1;index.push(a,a+1,c,a+1,c+1,c);}
  }
  const lawn=new T.BufferGeometry();
  lawn.setAttribute('position',new T.Float32BufferAttribute(spots,3));
  lawn.setAttribute('pigment',new T.Float32BufferAttribute(tints,4));
  lawn.setIndex(index);lawn.computeVertexNormals();

  // A paved spot behind the landing, and a path that winds to the door.
  const ribbon=[], along=(t)=>{
    const goal=cottage.e-1.25, e=.03+goal*t;
    return {x:cottage.x*smooth(t,.12,.95)-.55*Math.sin(t*Math.PI*1.6)*smooth(t,.05,.4),e,half:.36+.75*(1-smooth(e,.75,1.35))};
  };
  const n=60, edge=(q,s,i)=>{const x=q.x+s*q.half*i;return [x,at(x,q.e)+.018,-q.e];};
  for(let i=0;i<n;i++){
    const p=along(i/n), q=along((i+1)/n);
    for(let j=-2;j<2;j++){
      const a=edge(p,1,j/2),c=edge(p,1,(j+1)/2),d=edge(q,1,j/2),f=edge(q,1,(j+1)/2);
      ribbon.push(...a,...c,...d,...c,...f,...d);
    }
  }
  const path=new T.BufferGeometry();
  path.setAttribute('position',new T.Float32BufferAttribute(ribbon,3));path.computeVertexNormals();
  b.add(path,0xe6d6b8,0,0,0,kinds.path);

  house(b,at(cottage.x,cottage.e));
  for(const [x,e,h,kind] of trees)tree(b,x,at(x,e)-.05,-e,h,greens[Math.floor(random()*5)],random,kind);
  for(const [x,e,r] of woods)puff(b,[0x6d9c66,0x7aa76c,0x648f68][Math.floor(random()*3)],x,at(x,e)+r*.45,-e,r,{seed:random()*9,detail:1});
  // Clipped bushes either side of the house, and a clump of colour in front.
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const x=cottage.x+s*(1.85+.55*i), e=cottage.e-.5+.12*i;
    puff(b,0x79a75c,x,at(x,e)+.24,-e,.4,{seed:i+s,squash:.95});
  }
  for(let i=0;i<14;i++){
    const s=i%2?1:-1, x=cottage.x+s*(.62+.13*i), e=cottage.e-1.32-.1*(i%3);
    puff(b,[0xcdb7ea,0xf6c3cc,0xfff1d8][i%3],x,at(x,e)+.08,-e,.15,{detail:1,seed:i});
  }
  // Two pots with round trees guard the start of the path.
  for(const s of [-1,1]){
    const x=s*.86, e=.36, y=at(x,e);
    b.add(new T.CylinderGeometry(.15,.105,.24,16),0xcf8a68,x,y+.1,-e,kinds.plain);
    b.add(new T.TorusGeometry(.15,.02,6,18),0xd89a78,x,y+.215,-e,kinds.plain,Math.PI/2);
    b.add(new T.CylinderGeometry(.017,.02,.3,6),0x8a6a4e,x,y+.32,-e,kinds.plain);
    puff(b,0x7dad58,x,y+.56,-e,.185,{seed:s,squash:1,heart:[x,y+.5,-e]});
  }

  const material=sceneryFinish();
  const ground=new T.Mesh(lawn,material);ground.name='Lawn';group.add(ground);
  b.finish(group,material).name='Cottage garden';

  // Clouds drift by in one batch and start again on the other side.
  const c=batch(), lobes=[[0,0,0,1],[.95,-.12,.1,.76],[-.98,-.16,0,.72],[.42,.42,-.1,.72],[-.44,.34,.12,.66],[1.65,-.3,0,.42],[-1.65,-.32,0,.4]];
  for(const [x,y,z,r] of lobes)puff(c,0xffffff,x,y,z,r,{kind:kinds.plain,squash:.74,low:.86,high:1.02,heart:[x*.7,-.7,0],seed:x*3,wobble:.05,detail:r>.9?2:1});
  const one=c.finish(group,material), reach=36, clouds=new T.InstancedMesh(one.geometry,material,6);
  group.remove(one);clouds.name='Clouds';clouds.frustumCulled=false;group.add(clouds);
  const sky=[[-26,12.5,-40,2.6],[-13,15.5,-44,3.1],[-3,11.2,-41,1.9],[9,14.6,-43,2.9],[21,11.8,-40,2.3],[31,16,-44,3]];
  const place=new T.Matrix4();
  let t=0;
  function drift(dt){
    t+=dt;
    for(let i=0;i<sky.length;i++){
      const [x,y,z,s]=sky[i], go=x+t*(.1+.012*i);
      place.makeScale(s,s,s).setPosition((go+reach)%(2*reach)-reach,y,z);
      clouds.setMatrixAt(i,place);
    }
    clouds.instanceMatrix.needsUpdate=true;
  }
  drift(0);
  return drift;
}
