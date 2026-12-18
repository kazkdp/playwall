import { Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { Sculpt, GOLD, GLASS, LIGHT, enamel, pane } from './sculpt.js';
import { TAU, ease } from './flight.js';

function ornament(kind) {
  const b=new Sculpt();
  const jewel=(x,y,r,color)=>b.oval([x,y,.039],[r,r,.074],color,GLASS,[0,0,0],9);
  if(kind==='star') {
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      b.oval([Math.sin(a)*.095,.72+Math.cos(a)*.095,0],[.056,.13,.046],0xa8fcff,LIGHT,[0,0,-a],8);
    }
  } else if(kind==='blossom'){
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      b.oval([Math.sin(a)*.138,.72+Math.cos(a)*.138,0],[.093,.155,.054],0xff738f,LIGHT,[0,0,-a],8);
    }
    jewel(0,.72,.091,0xffcd46);
  } else if(kind==='moon') {
    b.sweep([[.128,.956,0,0],[-.274,.914,0,.119],[-.26,.413,0,.139],[.196,.579,0,0]],0xbffcff,LIGHT,10,14);
    jewel(.074,.76,.053,0x9987ff);
  } else if(kind==='butterfly') {
    for(const s of [-1,1]) {
      b.oval([.128*s,.78,.012],[.098,.178,.049],0xff9771,LIGHT,[0,0,-s*.76]);
      b.oval([.098*s,.59,.012],[.109,.086,.047],0x54ffd6,LIGHT);
    }
    b.oval([0,.703,.04],[.035,.191,.042],0xffc344,GOLD);
  } else if(kind==='music') {
    b.sweep([[0,.559,0,.025],[0,.706,0,.032],[0,.865,0,.023],[0,.946,0,.023]],0xffce48,GOLD);
    b.sweep([[0,.931,0,.059],[.128,.903,0,.054],[.19,.786,0,.03],[.094,.764,0,0]],0x8b92ff,LIGHT);
    jewel(-.062,.575,.107,0xa890ff);
  } else {
    b.sweep([[0,.801,0,0],[0,.57,0,.09],[0,.46,0,.174],[0,.395,0,.006]],
      kind==='crown'?0xff5752:0x28eacd,GLASS,9,7);
  }
  return b;
}

export function gate(parent,uniforms) {
  const root = new Group(); parent.add(root);
  const b = new Sculpt(), p = new Vector3(), n = new Vector3();
  const mat = enamel(uniforms);
  for(const [r,w,tint,finish] of [[1,.053,0xffad20,GOLD],[.948,.013,0xfff8a7,LIGHT],[1.102,.014,0xffd761,GOLD]]) {
    b.grid(56,6,(u,h)=>{
      const a = TAU*u, t = -TAU*h;
      const x = Math.sin(a), y = Math.cos(a);
      n.set(x*Math.cos(t),y*Math.cos(t),Math.sin(t));
      p.set(x*r,y*r,0).addScaledVector(n,w);
      b.vertex(p,n,tint,finish,u,h);
    });
  }
  for(let j=0;j<24;j++) {
    const a = j*TAU/24, r = j%6===0 ? .099 : j%3===0 ? .063 : .028;
    b.oval([Math.sin(a)*1.055,Math.cos(a)*1.055,0],[r,r,.054],j%6?0xffec83:0xffac14,GOLD,[0,0,-a],7);
    if(j%6===0) b.oval([Math.sin(a)*1.055,Math.cos(a)*1.055,.047],[.058,.062,.038],0xb2ffff,LIGHT,[0,0,-a],7);
  }
  b.mesh(root,mat);
  const ornaments={};
  for(const kind of ['sun','moon','music','butterfly','blossom','star','crown']){
    const symbol=ornament(kind);
    symbol.sweep([[0,1,0,.013],[0,.88,0,.013],[0,.78,0,.013],[0,.68,0,.011]],0xffefa2,LIGHT,5,3);
    ornaments[kind]=symbol.mesh(root,mat);
  }
  const crown = new Sculpt();
  for (const s of [-1,1]) for(let j=0;j<3;j++) {
    const y = .4-j*.22;
    crown.sweep([[s*1,0,0,.022],[s*1.27,y-.18,.03,.18],[s*1.39,y-.05,0,.062],[s*(1.62-j*.14),y+.28,0,0]],0xffcb37,GOLD);
  }
  const wings = crown.mesh(root,mat);
  const tint={value:new Color(0xffbd47)};
  const preview={value:0};
  const haze = new Mesh(new PlaneGeometry(3.48,3.48),new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...uniforms,tint,preview},
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 point, eye;
      varying vec2 xy;
      void main(){
        xy = position.xy;
        point = (toStage*modelMatrix*vec4(position,1.)).xyz;
        eye = (toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      uniform float clock,preview;
      uniform vec3 tint;
      varying vec2 xy;
      void main(){
        clipGlass();
        float d = abs(length(xy)-1.);
        float k = .44*exp(-d*6.)+.25*exp(-d*21.);
        float gleam = pow(max(0.,dot(xy,vec2(sin(clock*2.),cos(clock*2.)))/max(.01,length(xy))),28.);
        vec3 gold=vec3(1.,.75+.24*gleam,.14+.54*gleam);
        float window=preview*(1.-smoothstep(.8,.97,length(xy)));
        vec3 sky=mix(tint,vec3(1.),.26+.19*sin(xy.x*5.+clock+xy.y*3.));
        gl_FragColor = vec4(mix(gold,sky,preview*.63+window*.37),k*(.67+gleam)+.39*window);
        #include <colorspace_fragment>
      }`,
  }));
  root.add(haze); haze.renderOrder=4;
  const goldwork=new Sculpt();
  for(let i=-2;i<=2;i++){
    const x=i*.27,h=1.52-Math.abs(i)*.137;
    goldwork.sweep([[x*.74,.89,0,.133],[x*.86,1.1,0,.113],[x,h-.19,0,.045],[x,h,0,.007]],0xffb53c,GOLD);
    goldwork.oval([x,h,0],[.048,.048,.048],0xffedd2,LIGHT);
    goldwork.oval([x*.78,1.015,.097],[.055,.081,.029],i%2?0xfa6378:0x63f7db,GLASS);
  }
  const diadem=goldwork.mesh(root,mat);

  const source=new Vector3();
  const badges=Object.entries(ornaments);
  return s=>{
    const q=s.hoop;
    root.visible=!!q;
    if(!q) return;
    const t=s.time;
    const u=s.mode==='race'?1:ease(s.flight/.49);
    source.set(0,.082,-.48);
    root.position.lerpVectors(source,q,u);
    root.position.y+=.092*Math.sin(Math.PI*u);
    root.scale.setScalar(q.radius*(.28+.72*u)*(1+(.024+.038*s.hint)*Math.sin(t*4.7)));
    root.rotation.set(-.14-.11*q.y,-q.x*.95,.063*Math.sin(2.2*t));
    for(const [kind,obj] of badges) obj.visible=q.kind===kind;
    diadem.visible=q.kind==='crown';
    wings.visible=q.kind==='crown'||q.kind==='butterfly';
    wings.scale.y=q.kind==='crown'?1.14:.62;
    tint.value.set(q.kind==='star'?0x63feff:q.kind==='blossom'?0xff7a98:0xffbc2d);
    preview.value=.26+.22*s.hint+.23*(1-ease(s.butterfly.distanceTo(q)/.17));
  };
}
