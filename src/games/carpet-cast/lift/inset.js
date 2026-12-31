import {Group,Matrix4,Mesh,PlaneGeometry,ShaderMaterial} from 'three';
import {clear,finite} from '../placement.js';
import {lightField} from '../water.js';
import {vertexSpace,fragmentSpace,masked} from '../portals.js';
import {layout} from './layout.js';
import {V,stock,oak,bronze,brass,teal} from './workshop.js';

// A miniature inside the existing aquarium. The simulation still works
// in metres. Only the display transform changes, never the adult's wall.
export function miniature(){
  const box={width:2.05,height:1.15,glass:-.018,floor:-.85,ceilY:2,
    x0:-3,x1:3,z0:.15,z1:3,boxes:[],edges:[]};
  return layout(box,V(.10,.245,1.93));
}

// Continue the sand channel up to the miniature's porthole. A real
// opening leaves the underwater canyon and the net visible below it.
function sand(root,l,shared){
  const floor=new Mesh(new PlaneGeometry(18,12,1,24),new ShaderMaterial({
    ...masked,uniforms:{...shared,base:{value:l.base}},
    vertexShader:vertexSpace+'void main(){projectPoint(position);}',
    fragmentShader:fragmentSpace+lightField+`
      uniform vec3 base;
      void main(){
        float rim=distance(localP.xz,hole.xz)-hole.w;
        if(rim<-.02)discard;
        float contact=min(rim,distance(localP.xz,base.xz)-.14);
        vec3 sun=lightAt(localP);
        float grain=texture2D(water,localP.xz*2.75).g;
        vec3 sand=mix(vec3(.14,.39,.42),vec3(.96,.72,.36),
          1.-smoothstep(.35,2.1,contact));
        sand*=.72+.19*grain+.22*sun.z+.08*sin(54.*localP.z+3.*grain);
        sand*=.48+.52*smoothstep(-.02,.15,contact);
        gl_FragColor=vec4(sand+vec3(.25,.55,.51)*sun.x,1.);
        #include <colorspace_fragment>
      }`
  }));
  // Dip underneath the existing reef bed beyond the flume.
  const pos=floor.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,-.45*Math.max(0,pos.getY(i)));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=l.hole.y-.008;
  root.add(floor);
}

export function recess(root,l,scan,eye,shared){
  sand(root,l,shared);
  const centre=V(0,0,scan.glass);
  const direction=finite(eye)?eye.clone().sub(centre):V(0,0,1);
  direction.z=Math.max(.25,direction.z);
  const distance=direction.length();
  direction.normalize();
  const height=l.top-l.hole.y;
  const focus=V((l.hole.x+l.base.x)*.5,l.hole.y+height*.51,l.hole.z);
  const pitch=.52;
  const size=Math.min(scan.height/(height+.69*l.hole.r),scan.width/(l.arm+l.hole.r+.40));
  const scale=size*Math.min(1.22,1+.40*size/distance);
  root.quaternion.setFromRotationMatrix(new Matrix4().lookAt(direction,V(),V(0,1,0)));
  root.rotateX(pitch);
  root.scale.setScalar(scale);
  // Keep the nearest brasswork behind the pane, including at oblique views.
  const depth=scale*(.53*height+.43*l.hole.r+.16);
  root.position.copy(centre).addScaledVector(direction,-depth)
    .sub(focus.multiplyScalar(scale).applyQuaternion(root.quaternion));
  root.updateMatrixWorld(true);
}

// A short, full-size control beside the player drives the same lever in
// the window. Test the entire stroke, the gate and the reach to the grip.
function station(scan,eye,side,current){
  if(!finite(eye)||!Number.isFinite(scan.floor))return null;
  const p=V();
  for(const dz of current?[0]:[.32,.23,.39,.17])for(const dx of current?[0]:[.19,.08,-.09]){
    const pivot=current?.pivot||V(eye.x+dx*side,eye.y-.365,eye.z-dz);
    if(pivot.z<scan.glass+.29||pivot.y<scan.floor+.26)continue;
    let ok=true;
    for(let i=0;i<=8&&ok;i++){
      const u=i/8;
      p.copy(pivot);p.y+=.19*u-.095;
      ok=clear(scan,p.x,p.y,p.z,.11)&&p.distanceTo(eye)>.30;
      p.copy(pivot);p.x-=side*.107*u;p.y+=.095;
      ok=ok&&clear(scan,p.x,p.y,p.z,.11)&&p.distanceTo(eye)>.30;
      p.lerpVectors(eye,pivot,u);
      ok=ok&&clear(scan,p.x,p.y,p.z,.07);
    }
    if(ok&&clear(scan,pivot.x-side*.048,pivot.y,pivot.z-.107,.175))
      return {pivot,side,remote:true};
  }
  return null;
}

export function control(frame,paint,shared,l){
  const parent=new Group(),g=stock(),lever=stock(),side=l.side;
  parent.name='Crane control';parent.visible=false;frame.add(parent);
  const mat=new ShaderMaterial({vertexShader:paint.vertexShader,fragmentShader:paint.fragmentShader,
    side:paint.side,vertexColors:true});
  // Borrow the grain and light textures. Only the coordinate system differs.
  mat.uniforms={...paint.uniforms,stage:{value:new Matrix4()},hole:{value:shared.hole.value.clone()},
    pane:{value:shared.pane.value.clone()}};
  const plate=(a,b,r,c)=>g.bar(V(0,a,-.123),V(0,b,-.123),r,c,.024);
  plate(-.14,.139,.047,oak);
  g.bar(V(.043*side,.095,-.123),V(-.145*side,.095,-.123),.042,oak,.024);
  const vertical=(r,c,z)=>g.bar(V(0,-.1,z),V(0,.1,z),r,c);
  vertical(.018,brass,-.10);vertical(.012,bronze,-.09);
  g.bar(V(0,.095,-.094),V(-.11*side,.095,-.094),.014,brass,0,5);
  for(const x of [0,-.107*side])g.oval(x,.095,-.089,.018,.018,.014,bronze,1);
  g.mesh(parent,mat,'Lever gate');
  const grip=(a,b,r,c,k)=>lever.bar(V(0,0,a),V(0,0,b),r,c,0,k,20);
  grip(-.112,-.042,.017,oak);grip(-.089,-.071,.026,bronze);
  grip(-.063,.057,.032,teal,4);grip(-.068,-.054,.034,brass);grip(.052,.066,.034,brass);
  grip(.062,.075,.023,oak);grip(.073,.077,.011,brass);
  const handle=lever.mesh(parent,mat,'Sliding grip');
  return {
    place(scan,eye){
      const mount=station(scan,eye,side);
      parent.visible=!!mount;
      if(mount)parent.position.copy(mount.pivot);
      mat.uniforms.hole.value.y=scan.floor;
      mat.uniforms.pane.value.z=scan.glass;
      return mount;
    },
    check(scan,eye,current){
      if(current&&current.pivot.distanceTo(eye)<.68&&station(scan,eye,side,current))return current;
      return this.place(scan,eye);
    },
    update(s){
      if(!parent.visible)return;
      mat.uniforms.stage.value.copy(frame.matrixWorld).invert();
      handle.position.subVectors(s.lever,parent.position);
    },
  };
}
