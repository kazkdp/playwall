import {
  AlwaysStencilFunc, EqualStencilFunc, KeepStencilOp, ReplaceStencilOp,
  Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry,
  TextureLoader, Vector3, DoubleSide,
} from '@iwsdk/core';
import atlas from './kingdoms.webp?url';
import { landmarks } from './landmarks.js';
import picture from './horizon.webp?url';
import { Sculpt } from './sculpt.js';
import { TAU, damp } from './flight.js';

export const windowTest = {
  stencilWrite: true, stencilRef: 0x80, stencilFunc: EqualStencilFunc,
  stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp, stencilZPass: KeepStencilOp,
};

function windowMask(parent,w,h,z) {
  const x = w*.5-.004, y = h*.5-.004, r = Math.min(.05,Math.min(w,h)*.08);
  const shape = new Shape();
  shape.moveTo(-x+r,-y);
  shape.lineTo(x-r,-y); shape.quadraticCurveTo(x,-y,x,-y+r);
  shape.lineTo(x,y-r); shape.quadraticCurveTo(x,y,x-r,y);
  shape.lineTo(-x+r,y); shape.quadraticCurveTo(-x,y,-x,y-r);
  shape.lineTo(-x,-y+r); shape.quadraticCurveTo(-x,-y,-x+r,-y);
  const m = new Mesh(new ShapeGeometry(shape,6),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:0x80,stencilFunc:AlwaysStencilFunc,stencilZPass:ReplaceStencilOp,
  }));
  m.renderOrder = -90; m.position.z = z; parent.add(m);
}

function heavens(parent, uniforms) {
  let pending = 2;
  const done = () => pending--;
  const loader = new TextureLoader();
  const map = loader.load(picture,done,undefined,done);
  const plates = loader.load(atlas,done,undefined,done);
  map.name = 'Cloud sea';
  const loaded = { value: false }, atlasReady = { value: false };
  const sky = new Mesh(new PlaneGeometry(180,130),new ShaderMaterial({
    ...windowTest, uniforms:{...uniforms, panorama:{value:map}, plates:{value:plates}, loaded, atlasReady},
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 ray;
      void main(){
        ray = mat3(toStage)*((modelMatrix*vec4(position,1.)).xyz-cameraPosition);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock, night, blossom, north, festival, aurora, plunge;
      uniform bool loaded, atlasReady;
      uniform sampler2D panorama, plates;
      varying vec3 ray;
      void main(){
        vec3 d = normalize(ray);
        vec2 a = vec2(atan(d.x,-d.z),asin(d.y)+.215);
        vec2 p = vec2(.5,.48)+a*vec2(.51,.98);
        // These weights are uniform across the eye. Only sample the
        // skies in the current transition. Each painting can load alone.
        float moon = max(0.,night-north);
        float sunset = atlasReady ? max(0.,1.-night-blossom) : 1.;
        vec3 sky = vec3(0.);
        if(sunset>.0001){
          vec2 uv = 1.-abs(mod(p,2.)-1.);
          vec3 base = mix(vec3(1.,.71,.58),vec3(.28,.52,.89),smoothstep(.02,.9,p.y));
          vec3 clouds = loaded ? texture2D(panorama,uv).rgb : base;
          sky = sunset*mix(clouds,base,.8*smoothstep(.49,.83,abs(p.y-.5)));
        }
        if(atlasReady && sunset<.9999){
          vec2 panel = vec2(.5+.399*a.x,.51+.841*a.y);
          panel.x = 1.-abs(mod(panel.x,2.)-1.);
          panel.y = clamp(panel.y,.016,.984)/3.;
          if(moon>.0001) sky += texture2D(plates,panel+vec2(0.,.66667)).rgb*moon;
          if(blossom>.0001) sky += texture2D(plates,panel+vec2(0.,.33333)).rgb*blossom;
          if(north>.0001) sky += texture2D(plates,panel).rgb*north;
        }
        vec2 sun = a-mix(vec2(-.44,.013),vec2(.243,.109),night);
        float dist = length(sun);
        vec3 glow = mix(vec3(1.,.57,.19),vec3(.46,.7,1.),night);
        sky += glow*(.26*exp(-9.*dist)+.16*exp(-26.*dist));
        float radius = mix(.05,.124,moon);
        float orb = 1.-smoothstep(radius-.002,radius,dist);
        sky = mix(sky,vec3(1.,.995,.92)-vec3(.12,.05,.0)*moon,orb);
        sky *= 1.-.19*festival-.29*plunge;
        float halo=length((a-vec2(0.,-.26))*vec2(1.,1.85));
        sky+=plunge*vec3(.94,.64,.28)*exp(-halo*2.64);
        if(north+aurora>.0001){
          float ridge = .17+.059*sin(a.x*7.+clock*.25)+.023*sin(a.x*13.-clock*.22);
          float curtain = smoothstep(ridge-.016,ridge+.05,a.y)*exp(-max(0.,a.y-ridge)*5.);
          sky += (.5*north+.84*aurora)*curtain*mix(vec3(.08,.98,.61),vec3(.53,.38,.88),smoothstep(.05,.32,a.y-ridge))
            *(.67+.19*sin(a.x*44.+clock+a.y)+.086*sin(a.x*118.-clock*.71));
        }
        // The painting and the palette above are authored in sRGB.
        gl_FragColor = vec4(pow(max(vec3(0.),sky),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.name = 'Beyond the last temple';
  sky.position.z = -7; sky.renderOrder = 4; parent.add(sky);
  return {
    get ready(){ return pending===0; },
    update(){ loaded.value = !!map.image; atlasReady.value = !!plates.image; },
    dispose(){ map.dispose(); plates.dispose(); },
  };
}

// Small tapering prisms, grass shelves and curved eaves, baked into the
// same indexed mesh. The fourth parameter of each profile is corner lift.
function island(batch, falls, islandId, x, y, z, size, levels, waterfall) {
  const p = new Vector3(), n = new Vector3();
  const point = (dx,dy,dz) => [x+size*dx,y+size*dy,z+size*dz];
  const oval = (dx,dy,dz,w,h,d,c,rot=0) =>
    batch.oval(point(dx,dy,dz),[w*size,h*size,d*size],c,islandId,[0,0,rot],z < -1.7 || w < .09 ? 5 : 6);
  const profile = (cx,cz,rows,sides,rough=0,pattern=0) => {
    batch.grid(sides,rows.length-1,(u,h,i,j)=>{
      const [radius,level,c,lift=0] = rows[j];
      const theta = u*TAU + .16;
      const ripple = 1+rough*(.43*Math.sin(theta*3)+.57*Math.cos(theta*7));
      const edge = sides===8 && i%2 ? 1.33 : 1;
      const r = radius*ripple*edge;
      const a = rows[Math.max(0,j-1)], b = rows[Math.min(rows.length-1,j+1)];
      const dy = Math.max(.001,b[1]-a[1]);
      n.set(Math.sin(theta)*dy,a[0]-b[0],Math.cos(theta)*dy).normalize();
      p.set(...point(cx+r*Math.sin(theta),level+(i%2)*lift,cz+r*Math.cos(theta)));
      batch.vertex(p,n,c,islandId,pattern*2+u,h);
    });
  };
  profile(0,0,[[.006,-1.34,0x8573ac],[.35,-.86,0x725698],[.75,-.48,0x835284],
    [.97,-.14,0x7c525e],[1,-.054,0x247256],[.92,.052,0x8bbb56],[.002,.095,0xd5d46f]],15,.15,1);
  for(let j=0;j<6;j++) {
    const a = TAU*j/6;
    oval(.62*Math.cos(a),-.36,.62*Math.sin(a),.23,.27+.32*Math.sin(j+1)**2,.19,0x835e88,-.16*Math.cos(a));
    oval(.67*Math.cos(a),.057,.67*Math.sin(a),.27,.13,.23,j%2?0x56a66b:0x8fc957);
  }
  if (levels) {
    for(let j=0;j<levels;j++) {
      const h = .091+j*.367, r = .43-j*.063;
      profile(0,0,[[r*.68,h,0x7b2636],[r*.68,h+.056,0xffb149],[r*.69,h+.228,0xffd573],[r*.68,h+.31,0x99314a]],8,0,2);
      for(const sign of [-1,1]) for(const dz of [-1,1])
        profile(sign*r*.53,dz*r*.53,[[.036,h,0xb53337],[.031,h+.31,0xe75537]],5);
      profile(0,0,[[r*.62,h+.236,0x651d37],[r*1.12,h+.24,0xffaa27,.088],
        [r*1.11,h+.27,0xf0ad47,.085],[r*1.07,h+.28,0x176675,.082],
        [r*.54,h+.382,0x182851],[.01,h+.58,0x3f7389]],8,0,3);
      if (z > -1.7) for(const s of [-1,1]) {
        const edge = s*r*1.02;
        profile(edge,.81*r,[[.006,h+.12,0xe5422f],[.012,h+.295,0xffb33e]],4);
        oval(edge,h+.169,.81*r,.042,.061,.042,0xff5d36);
      }
    }
    const h = levels*.367+.29;
    profile(0,0,[[.031,h,0xff992a],[.024,h+.17,0xffb12d],[.001,h+.27,0xfff2b3]],6);
    oval(0,h+.125,0,.064,.064,.064,0xffb538);
  }
  for (const s of [-1,1]) {
    const dx = s*(levels ? .68 : .4), dy = s<0 ? .41 : .28;
    profile(dx,.21,[[.058,0,0x66324a],[.026,dy,0x902f43]],5);
    for(let j=0;j<5;j++) {
      const a = j*TAU/5;
      oval(dx+.157*Math.cos(a),dy+.12*Math.sin(a),.21+.105*Math.sin(2*a),.198,.147,.154,
        [0xff7695,0xffadac,0xffded0,0xf56b95,0xff9f9a][j]);
    }
  }
  // Pockets of blossom and moss along the lip, with strands of ivy.
  for (let i=0;i<(z < -1.7 ? 5 : 12);i++) {
    const a = .44+i*.18;
    const dx = Math.sin(a*2.76)*.82, dz = Math.cos(a*2.76)*.82;
    oval(dx,.123,dz,.081,.074,.091,i%3?0xffb78f:0xffe7af);
    if (i%2 && Math.abs(dx)>.27) {
      const end = -.32-.17*Math.cos(a*12.);
      profile(dx,dz,[[.002,end,0x258d7c],[.053,-.14,0x428655],[.083,.048,0x8eab48]],4);
    }
  }
  if(z> -1.7) {
    for(let i=0;i<36;i++) {
      const a=i*2.4, cx=Math.sin(a)*.815, cz=Math.cos(a)*.815;
      const h=.15+.05*Math.sin(7*a);
      batch.sweep([[...point(cx,.017,cz),size*.032],[...point(cx,.082,cz),size*.023],
        [...point(cx,.13,cz),size*.015],[...point(cx+.035,h,cz),0]],i%2?0x85cb58:0xbbe780,islandId,3,3);
    }
  }
  if (waterfall) {
    falls.grid(5,14,(u,h)=>{
      p.set(...point(.111+(u-.5)*(.34+.13*h),.117-h*h*2.7,.67+.89*h+.27*Math.sin(h*3.2)));
      falls.vertex(p,n,0xffffff,islandId,u,h);
    });
    // Spray shares the waterfall draw. The quad's normal encodes its
    // corners and the fractional value of surface.x offsets each drop.
    for(let j=0;j<18;j++){
      const seed=(j*.618034+islandId*.33)%1;
      p.set(...point(.111+.177*Math.cos(j*2.4),.107,.793));
      falls.grid(1,1,(u,h)=>{
        n.set(2*u-1,2*h-1,Math.sin(j*4.11));
        falls.vertex(p,n,0xffffff,islandId,8+seed,size);
      });
    }
  }
}

function landscape(parent, uniforms, scale) {
  const land = new Sculpt(), falls = new Sculpt();
  for (const [i, data] of [
    [-.8,-.59,-.89,.211,2,true], [1.14,-.56,-1.38,.283,3,true],
    [-1.63,.048,-2.21,.237,1,true], [.93,.02,-2.91,.219,2,true],
    [-.37,-1.35,-2.31,.29,0,true],[2.48,-.94,-2.84,.39,1,false],
    [-2.39,-1.56,-2.97,.49,2,true],[.48,-.467,-.56,.102,0,false],
  ].entries()) island(land,falls,i,...data);
  island(land,falls,8,.121*scale,-.107*scale,-.194,.149*scale,0,false);
  const vertexShader = `
    attribute vec3 surface;
    uniform float clock, night, blossom, festival, wake, north;
    varying vec3 tint;
    varying vec2 coord;
    void main(){
      vec3 p = position;
      p.y += .023*sin(clock*.69+surface.z*2.1);
      p.y += sin(1.7*surface.z)*(.12*night-.17*blossom);
      p.x += sign(p.x)*(.42*festival+.14*blossom);
      p.y -= festival*.66;
      if (surface.z>7.5) p.y -= wake*.9;
      if (surface.x<1.1 && ((color.r>.79 && color.b>.22) || color.g>.53))
        p.x+=.006*surface.y*sin(1.94*clock+position.z*12.);
      float light = .56+.44*dot(normal,normalize(vec3(-.64,.74,.26)));
      vec3 lit = color * mix(vec3(.21,.13,.41),vec3(1.32,1.14,.98),light);
      lit += vec3(.17,.066,.015)*max(0.,-normal.x);
      vec3 horizon = mix(vec3(.97,.58,.61),vec3(.16,.12,.36),night);
      lit *= mix(vec3(1.),vec3(.34,.46,.89),night);
      if(color.r>.8 && color.g>.36 && color.b<.2) lit += vec3(.89,.28,.04)*night;
      lit = mix(lit,lit.bgr*vec3(.663,1.24,2.2)+vec3(0.,.067,.16),north*.78);
      if(surface.x<1.1) lit *= .68+.43*surface.y;
      tint = mix(lit,horizon,.043+.61*smoothstep(.68,3.98,-p.z));
      coord = surface.xy;
      if(surface.x>7.5) {
        float life=fract(clock*(.59+normal.z*.16)+surface.x);
        float d=surface.y;
        p+=d*vec3(.25*normal.z*life,.28*life-2.04*life*life,1.21*life-.37*life*life);
        p.xy+=d*normal.xy*vec2(.019,.038)*sin(3.14159*life);
        coord=vec2(3.,0.)+normal.xy;
      }
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
  const solid = land.mesh(parent,new ShaderMaterial({
    uniforms,vertexColors:true,vertexShader,...windowTest,
    fragmentShader:`
      varying vec3 tint;
      varying vec2 coord;
      void main(){
        vec3 col = tint;
        if(coord.x>5.5) {
          float fluting = abs(fract(coord.x*48.)-.5);
          col *= .73+.27*smoothstep(.02,.21,fluting);
        } else if(coord.x>3.5) {
          vec2 pane = abs(fract(coord*vec2(36.,6.))-.5);
          float frame = smoothstep(.39,.44,max(pane.x,pane.y));
          col = mix(col*1.28,vec3(.22,.042,.052),frame*.8);
        } else if(coord.x>1.5) {
          col *= .91+.09*sin(coord.x*174.+sin(coord.y*16.));
        }
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
  solid.name = 'The hanging gardens';
  const water = falls.mesh(parent,new ShaderMaterial({
    uniforms,vertexColors:true,vertexShader,...windowTest,
    side:DoubleSide,transparent:true,depthWrite:false,
    fragmentShader:`
      uniform float clock, north;
      varying vec2 coord;
      void main(){
        if(coord.x>1.5) {
          vec2 q=coord-vec2(3.,0.);
          gl_FragColor=vec4(.92,.99,1.,.89*max(0.,1.-dot(q,q)));
          return;
        }
        float u = coord.x, v = coord.y;
        float ribbon = sin(u*37.+.7*sin(v*13.-clock*3.));
        float foam = sin(u*58.+v*12.-clock*4.2)*sin(v*32.-clock*7.);
        float alpha = (.69+.22*ribbon+.18*foam)*(1.-smoothstep(.52,1.,v));
        gl_FragColor = vec4(mix(vec3(.22,.66,1.)+north*vec3(-.21,.33,0.),vec3(1.,.97,.84),.38+.37*foam),alpha);
        #include <colorspace_fragment>
      }`,
  }));
  water.material.forceSinglePass = true;
}

export function skyWorld(parent, width, height, glass, uniforms) {
  windowMask(parent,width,height,glass);
  const sky = heavens(parent, uniforms);
  const scale=Math.min(1,width/.97,height/.61);
  const places=landmarks(parent,uniforms,windowTest);
  landscape(parent,uniforms,scale);
  return {
    get ready(){ return sky.ready; },
    update(state,dt) {
      sky.update();
      uniforms.festival.value += (state.regal-uniforms.festival.value)*damp(6.2,dt);
      uniforms.aurora.value = state.finale==='aurora' ? uniforms.festival.value : 0;
      uniforms.plunge.value=state.plunge;
      const home=state.play.farewell==='nest'?state.play.goodbye:0;
      uniforms.wake.value=state.opening*(1-home);
      places(state,dt);
      const blend = (key,on) => { uniforms[key].value += (Number(on)-uniforms[key].value)*damp(1.32,dt); };
      blend('night',state.sky===1 || state.sky===3);
      blend('blossom',state.sky===2);
      blend('north',state.sky===3);
      blend('celestial',state.variation===3);
      blend('pearl',state.variation===1);
      blend('sun',state.variation===2);
    },
    dispose:sky.dispose,
  };
}
