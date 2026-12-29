import {
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, Mesh, PlaneGeometry,
  MeshBasicMaterial, MeshStandardMaterial, CylinderGeometry, ShaderMaterial,
} from 'three';
import { carving, BRASS, INK, IVORY, PAINT } from './paint.js';
import { ANGLES } from './pond.js';
import { BUTTON_X, BUTTON_Z, TAIL } from './slap.js';

const TEAL = 0x06767d, OAK = 0xb35833, RED = 0xff3545;
const PI = Math.PI;

export function booth(group,w,h,glass) {
  const mask = new Mesh(new PlaneGeometry(w-.008,h-.008),new MeshBasicMaterial({
    depthTest: false, depthWrite: false, colorWrite: false, stencilWrite: true,
    stencilRef: 128, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
  mask.position.z = glass;
  group.add(mask);
  const back = carving(), trim = carving();
  const half = w/2, top = h/2;
  // Painted sunset, layered river banks and rushes behind the striped canopy.
  back.box(0x47427d,0,0,-.765,w+5,h+5,.03);
  const r = Math.min(.24,.29*h);
  for (let i=0; i<3; i++) back.drum([0xee6471,0xff9454,0xffd074][i],0,.17*h,-.69+i*.016,
    r*(1.48-i*.23),.015,undefined,56,PI/2);
  for (let i=-10; i<=10; i++) {
    const x = i*.24;
    back.ball(0x295074,x,-.25*h,-.56,.28,.22+.088*Math.sin(4*i),.055);
    back.ball(TEAL,x,-.36*h,-.42,.28,.21+.084*Math.cos(5*i),.048);
    if (i) {
      for (let j=-1; j<=1; j++) {
        back.ball(j ? 0x16af97 : 0x61d688,x+j*.055,-.24*h,-.35,.037,.16,.022,-j*.48);
      }
    }
  }
  const columns = 2*Math.ceil(w/.22)+1, stripe = w/columns;
  for (let i=0; i<columns; i++) {
    const x = (i+.5)*stripe-half, c = i%2 ? IVORY : RED;
    back.box(c,x,top-.016,-.106,stripe,.035,.208,.30);
    back.drum(c,x,top-.05,-.017,stripe*.5,.022,undefined,24,PI/2);
    back.box(i%2 ? 0x9b4028 : OAK,x,-top+.017,-.021,stripe-.002,.12,.033);
    const u = 2*x/w;
    back.ball(0xffefaa,x,top-.155+.056*u*u,-.167,.015);
    back.box(INK,x,top-.087+.028*u*u,-.167,.004,.14-.056*u*u,.004);
  }
  back.mesh(group,new MeshStandardMaterial({
    vertexColors: true, roughness: .94, stencilWrite: true, stencilRef: 128, stencilFunc: EqualStencilFunc,
  })).position.z = glass;
  trim.box(OAK,0,-top+.015,0,w,.058,.085);
  trim.box(BRASS,0,-top+.039,.044,w,.011,.012);
  trim.box(INK,0,-top+.003,.044,w,.013,.012);
  for (const side of [-1,1]) {
    const x = side*(half-.021);
    trim.box(INK,x,0,.001,.056,h,.05);
    trim.box(RED,x,0,.03,.042,h,.014);
    trim.box(BRASS,x-side*.023,0,.03,.008,h,.016);
    const n = Math.ceil(h/.085);
    for (let i=0; i<n; i++) trim.ball(IVORY,x,(i+.5)*h/n-top,.039,.012,.012,.009);
  }
  trim.mesh(group).position.z = glass;
}

export function tubePosition(i) {
  const angle = ANGLES[i]+[ -.73, -.41, .45, -.45 ][i];
  return { x: .327*Math.sin(angle), z: .327*Math.cos(angle) };
}

export function table(root) {
  const p = carving(), glass = carving();
  p.drum(0x752e28,0,-.054,0,.273,.047,.236,80);
  p.drum(OAK,0,-.023,0,.287,.04,.271,80);
  p.ring(BRASS,0,-.039,0,.276,.005,80);
  p.drum(0x20bab6,0,-.006,0,.262,.012,undefined,80);
  p.ring(TEAL,0,.002,0,.261,.016,80);
  p.ring(0x87f8dc,0,.015,0,.257,.004,80);
  p.ring(BRASS,0,.002,0,.282,.006,80);
  for (const r of [.084,.174,.218]) p.ring(0x60dcd0,0,0,0,r,.0012,72);
  for (let i=0; i<48; i++) {
    const a = i*PI/24, x = Math.sin(a), z = Math.cos(a);
    p.ball(i%3 ? IVORY : BRASS,.281*x,.006,.281*z,.004);
    if (i%3 === 0) {
      p.ball(0x079d9e,.057*x,0,.057*z,.013,.001,.013);
      p.ball(IVORY,.146*x,0,.146*z,.003,.001,.003);
    }
  }
  // A flush brass bell mouth so a rolling marble can pass across it.
  p.drum(INK,0,.0006,0,.036,.001);
  p.ring(BRASS,0,.002,0,.036,.005);
  p.ring(OAK,0,.002,0,.028,.002);
  for (let i=0; i<4; i++) {
    const {x,z} = tubePosition(i);
    p.box(TEAL,x*.89,-.026,z*.89,.073,.036,.125,0,Math.atan2(x,z));
    p.drum(INK,x,-.003,z,.031,.019,.035);
    p.drum(PAINT[i],x,.012,z,.026,.014,.031);
    p.drum(BRASS,x,.022,z,.025,.007);
    p.drum(BRASS,x,.279,z,.026,.009);
    p.ball(PAINT[i],x,.284,z,.024,.013,.024);
    for (let j=1;j<5;j++) p.ring(IVORY,x,.025+.05*j,z,.022,.0015,22);
    glass.add(new CylinderGeometry(.022,.022,.25,24,1,true),IVORY,x,.15,z);
  }
  p.mesh(root);
  glass.mesh(root,new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying float edge;
      void main(){
        vec4 p = modelViewMatrix*vec4(position,1.);
        edge = pow(1.-clamp(dot(normalize(normalMatrix*normal),normalize(-p.xyz)),0.,1.),2.);
        gl_Position = projectionMatrix*p;
      }`,
    fragmentShader: `
      varying float edge;
      void main(){
        gl_FragColor = vec4(.72,1.,1.,.073+.88*edge);
        #include <colorspace_fragment>
      }`,
  }));
  const lever = carving(), button = carving(), pivot = .339, d = TAIL-pivot;
  lever.box(0xb31532,0,0,.052,.066,.032,.112);
  lever.drum(0xb31532,0,0,d,.085,.032,.079);
  lever.drum(RED,0,.019,d,.083,.015,.085);
  lever.ring(IVORY,0,.027,d,.066,.003);
  // A cream palm print, facing the player.
  lever.ball(IVORY,0,.027,d+.013,.025,.0015,.022);
  for (let j=-2;j<=2;j++) {
    const thumb = j===-2;
    lever.ball(IVORY,j*.014,.027,d+(thumb ? .004 : -.018),.0055,.002,
      thumb ? .009 : .022-.004*Math.abs(j));
  }
  const paddle = lever.mesh(root);
  paddle.position.set(0,.067,pivot);
  button.box(TEAL,-.022,-.045,-.051,.077,.042,.14,0,.4);
  button.drum(INK,0,-.006,0,.059,.091);
  button.drum(BRASS,0,.057,0,.05,.036);
  button.ball(0xffd658,0,.075,0,.049,.015,.049);
  for (let i=-1;i<=1;i++) button.ball(IVORY,i*.018,.09,0,.007,.003,.007);
  const restart = button.mesh(root);
  restart.position.set(BUTTON_X,0,BUTTON_Z);
  restart.visible = false;
  return { paddle, restart };
}
