import * as T from 'three';
import { ease } from './hunt.js';

// A palm-sized plush. The entire cast of moving parts shares one sphere
// draw. Each part is posed in body space every frame, including catchlights.
export function plush(parent) {
  const material=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 tint;
      void main(){
        mat3 m=mat3(modelViewMatrix*instanceMatrix);
        vec3 n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        vec3 pigment=instanceColor;
        float rim=pow(1.-abs(n.z),3.);
        float key=dot(n,normalize(vec3(-.42,.75,.62)))*.5+.5;
        tint=pigment*(vec3(.58,.40,.46)+vec3(.56,.72,.68)*key)+rim*(pigment*.39+.038);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,16,12),material,64);
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name='Peek';
  parent.add(mesh);
  const local=new T.Object3D(),pivot=new T.Object3D(),m=new T.Matrix4(),col=new T.Color();
  const paw=new T.Vector3();
  let count=0;
  const fur=0xff873a,apricot=0xffac59,milk=0xffedc1,rose=0xff7275,ink=0x291733,
    plum=0x682a42,honey=0xffca52;
  function part(c,x,y,z,w,h,d,angle=0,base=null){
    local.position.set(x,y,z);local.rotation.set(0,0,angle);local.scale.set(w,h,d);
    local.updateMatrix();
    mesh.setMatrixAt(count,base?m.multiplyMatrices(base,local.matrix):local.matrix);
    mesh.setColorAt(count++,col.setHex(c));
  }
  function pose(t,lookX,lookY,cover,wave,joy,fold,night=false,side=1,invite=0,mood=null) {
    count=0;
    const tug=mood?.tug??0,tongue=mood?.tongue??0;
    const inhale=mood?.inhale??0,achoo=mood?.achoo??0;
    const breath=Math.sin(t*4), laugh=Math.sin(t*17)*joy;
    const blink=1-.955*ease((Math.sin(t*2.38)-.97)/.03);
    const eyes=Math.max(.045,blink*(1-joy*.75)*(1-achoo)*(.99-.44*inhale));
    const lamp=night?0xffe984:milk;
    const coat=night?0x381f52:fur;
    part(0xffdc70,.073+.012*Math.sin(t*6),-.027,-.038,.032,.031,.029);
    part(0xfffabc,.09+.012*Math.sin(t*6),-.02,-.019,.012,.014,.011);
    part(coat,0,-.026,0,.064,.069+.003*breath,.054);
    part(night?0x75436a:milk,0,-.033,.033,.047,.05,.025);
    for(const s of [-1,1]){
      part(coat,s*.04,-.082+s*joy*.012, .017,.031,.019,.038,-s*.13);
      part(rose,s*.042,-.083+s*joy*.012,.05,.015,.009,.006);
    }
    pivot.position.set(0,.048+breath*.003+laugh*.006,0);
    pivot.rotation.set(-lookY*.16-.39*inhale+.61*achoo,lookX*.34,Math.sin(t*2.2)*.064+wave*.13-joy*.17);
    pivot.updateMatrix();
    const head=pivot.matrix;
    for(const s of [-1,1]){
      const a=.32+Math.max(fold,tug)*1.56+.13*Math.sin(4*t+s)+s*.13+.25*joy-.32*achoo;
      const px=s*.039, dx=s*Math.sin(a), dy=Math.cos(a);
      part(coat,px+dx*.048,.05+dy*.048,-.009,.024,.068,.02,-s*a,head);
      part(night?plum:rose,px+dx*.049,.05+dy*.049,.003,.013,.049,.011,-s*a,head);
      part(night?ink:plum,px+dx*.097,.05+dy*.097,-.009,.019,.022,.016,-s*a,head);
    }
    part(coat,0,0,0,.089,.078,.071,0,head);
    part(coat,-.008,.072,.015,.014,.024,.013,-.64,head);
    part(coat,.011,.069,.016,.013,.021,.012,-.95,head);
    part(night?0x673869:milk,0,-.024,.044,.071,.041,.031,0,head);
    for(const s of [-1,1]){
      const x=s*.034, y=.007;
      part(lamp,x,y,.058,.026,.031*eyes,.015,0,head);
      part(ink,x+lookX*.006,y+lookY*.006*eyes,.069,.019,.025*eyes,.011,0,head);
      part(0xffffff,x-.006+lookX*.006,y+.01*eyes,.078,.006*eyes,.007*eyes,.003,0,head);
      part(0xffdcab,x+.008+lookX*.006,y-.008*eyes,.079,.0026*eyes,.0026*eyes,.002,0,head);
      part(plum,x,.044+.006*joy,.045,.012,.003,.005,s*(.18+.26*cover-.71*inhale+.41*achoo),head);
      part(rose,s*.055,-.021,.064,.011,.005,.004,-s*.14,head);
    }
    part(ink,.004*inhale*Math.sin(t*38),-.018,.076,.009+.003*inhale,.006,.005,0,head);
    part(plum,0,-.034,.074,.013+.006*joy,.006+.009*joy+.01*inhale+.007*achoo,.003,0,head);
    part(rose,0,-.038-.003*joy,.076,.008,.003+.002*joy,.002,0,head);
    if(tongue>.01){
      part(rose,.006*side,-.036-.008*tongue,.08,.009,.014*tongue,.005,-.29*side,head);
      part(0xffb6bc,.004*side,-.043-.007*tongue,.084,.002,.003*tongue,.001,0,head);
    }
    part(0xffffff,.003,-.031,.077,.0035,.004,.002,0,head);
    // Teal kerchief and a tiny brass star button.
    part(0x087982,0,-.01,.001,.069,.016,.057);
    part(0x2dddd0,-.055,-.023,.041,.012,.027,.009,-.69);
    part(honey,0,-.012,.06,.012,.012,.006);
    for(const s of [-1,1]){
      const hello=s===side?wave:0;
      const shy=s===side?cover*(1-invite):cover;
      const highFive=invite*hello;
      let x=s*(.079-.045*shy+.029*hello+.018*joy+.013*hello*Math.sin(t*16)-.027*highFive);
      let y=-.028+.084*shy+.104*hello+.072*joy+breath*.005;
      let z=.033+.058*shy+.015*hello+.048*highFive;
      // Pull his floppy ears down with both mitts, then let go.
      x+=(s*.119-x)*tug;y+=(.071-y)*tug;z+=(.008-z)*tug;
      if(s===side)paw.set(x,y,z+.016);
      part(coat,(s*.05+x)*.5,(y-.02)*.5,z*.55,.018,.022+Math.abs(y+.02)*.37,.022,-s*.34);
      part(night?0xb36377:apricot,x,y,z,.026,.027,.022);
      part(night?rose:milk,x,y,z+.016,.018,.017,.008);
      part(rose,x,y-.004,z+.023,.009,.006,.003);
      for(const finger of [-1,0,1]){
        part(rose,x+finger*.009,y+.007-.003*Math.abs(finger),z+.023,.0035,.004,.002);
      }
      part(coat,x-s*.018,y+.008,z+.006,.012,.014,.012);
    }
    // A tiny gold star asks for a high five, following the open paw.
    if(invite>.7){
      const k=ease((invite-.7)/.3)*(.85+.15*Math.sin(t*9));
      for(const a of [0,Math.PI/2]){
        part(0xffdf60,paw.x,paw.y+.043,paw.z,
          .003*k+.0001,.014*k+.0001,.004,a+.27*Math.sin(t*3));
      }
    }
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  pose(0,0,0,0,0,0,0);
  return {mesh,pose,paw};
}
