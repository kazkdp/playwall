import * as T from 'three';

// Four 1K expressions in one 2K atlas. Keep the pupils, lenses and a
// plain white texel in the unused corners of the first quadrant.
// UVs are in canvas pixels, origin at top left, including in the GLB.
export function paintAtlas(){
  if(typeof document==='undefined')return null;
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=2048;
  const c=sheet.getContext('2d');
  const ink='#47242a';
  function ellipse(x,y,w,h,fill,angle=0){
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill();
  }
  function shape(path,fill,width=0,stroke=ink){
    const p=new Path2D(path);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(width){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
  }
  function glow(x,y,w,h,rgb,alpha){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba('+rgb+','+alpha+')');g.addColorStop(1,'rgba('+rgb+',0)');
    ellipse(0,0,1,1,g);c.restore();
  }
  c.lineCap='round';c.lineJoin='round';
  // Longitude unwrapped around the head. The muzzle and rouge continue
  // around the cheek when Peek looks sideways.
  for(let i=0;i<4;i++){
    c.save();c.translate((i%2)*1024,Math.floor(i/2)*1024);
    c.fillStyle='#d2946a';c.fillRect(0,0,1024,1024);
    c.translate(512,512);c.scale(1.98,3.1);
    const fur=c.createLinearGradient(0,-88,0,86);
    for(const [n,v] of [[0,'#eaba89'],[.32,'#e1a777'],[.57,'#eeb789'],[.69,'#f8d7ad'],[.75,'#ffebcf'],[1,'#f2c7a7']])
      fur.addColorStop(n,v);
    c.fillStyle=fur;c.fillRect(-257,-90,514,180);
    for(const side of [-1,1]){
      const fade=c.createLinearGradient(side*82,0,side*164,0);
      fade.addColorStop(0,'#d2946a00');fade.addColorStop(1,'#d2946a');
      c.fillStyle=fade;c.fillRect(0,-90,side*257,180);
    }
    glow(0,31,60,31,'255,244,214',1);
    glow(0,37,43,28,'255,244,214',1);
    glow(0,-28,31,46,'255,230,179',.62);
    let seed=336;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      glow(53,-60,54,29,'91,37,25',.72);
      glow(46,2,31,27,'124,61,41',.54);
      glow(76,34,27,14,'253,110,97',.69);
      glow(74,35,21,10,'255,122,112',.46);
      // Fine broken brush strokes in the fur, fixed in model space.
      for(let j=0;j<560;j++){
        const x=rand()*109,y=rand()*115-49;
        const dx=(x/50+.2)*rand()*2.6,dy=(y>12?1:-1)*(1+rand()*5);
        c.strokeStyle=j%3?'#fff3c82a':'#a9593719';c.lineWidth=.18+rand()*.55;
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.7,y+dy*.2,x+dx,y+dy);c.stroke();
      }
      for(let k=0;k<3;k++)ellipse(70+k*4,33+k%2,1.05,.62,'#ffe0c8');
      if(i===2)shape('M34 -26 Q42 -35 52 -30',null,1.9,'#86492e');
      c.restore();
    }
    // Lip, two tiny incisors and tongue.
    if(i===2){
      ellipse(0,50,10,11,ink);ellipse(0,54,7,5,'#f9988c');
    }else{
      if(i!==1){
        shape('M-20 41 Q-10 44 0 38 Q10 44 20 41 Q12 62 0 62 Q-12 62 -20 41Z','#702d2a',1.8);
        shape('M-12 55 Q0 49 12 55 Q0 67 -12 55','#f18c7c');
        shape('M-10 41 L0 38 L10 41 Q7 49 0 45 Q-8 49 -10 41','#fffaf0',.8);
      }
      shape('M-28 36 C-24 45 -7 45 0 38 C7 45 24 45 28 36',null,2.35);
      if(i===3)shape('M-5 55 Q9 51 17 55 C21 72 -4 75 -5 55','#f78180',1.35);
    }
    shape('M0 32 L0 38',null,1.4);
    c.restore();
  }
  // Curved eye caps. In surprise leave more visible sclera.
  for(const small of [false,true]){
    c.save();c.translate(small?900:124,128);c.scale(1.14,1.14);
    ellipse(0,0,107,107,'#31191d');
    ellipse(0,3,94,92,'#fff8eb');
    c.translate(small?0:12,small?0:6);
    if(small)c.scale(.59,.59);
    const iris=c.createLinearGradient(0,-80,0,86);
    iris.addColorStop(0,'#210f18');iris.addColorStop(.58,'#371b16');iris.addColorStop(1,'#c17739');
    ellipse(0,0,80,91,iris);
    ellipse(1,-11,65,71,'#21141a');
    ellipse(4,-36,60,38,'#ffffff0d');
    ellipse(21,-44,19,18,'#fffdf8');
    ellipse(-38,46,7,6,'#ffc676');
    c.restore();
  }
  c.save();c.translate(128,896);c.scale(120,120);
  const lens=c.createLinearGradient(-.3,-1,.5,1);
  lens.addColorStop(0,'#598299');lens.addColorStop(.48,'#bedeea');lens.addColorStop(1,'#6b8496');
  c.fillStyle=lens;c.fillRect(-1,-1,2,2);
  shape('M-.97 .35 L.25 -.96 L.7 -.9 L-.71 .82Z','#ffffffe0');
  shape('M-.52 1 L1 -.69 L1 -.5 L-.34 1Z','#ffffff75');
  c.restore();c.fillStyle='white';c.fillRect(951,951,70,70);
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;map.flipY=false;
  return map;
}

// Fixed studio key and sky fill for predictable colour in passthrough.
// GGX specular, vertex roughness/metalness and warm ear backlighting all
// share the stencil-tested skin draw. Lenses are opaque coated glass.
export function aviatorMaterial(){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{atlas:{value:paintAtlas()},face:{value:new T.Vector2()},night:{value:0}},
    vertexShader:`
      #include <skinning_pars_vertex>
      attribute vec3 finish;
      uniform vec2 face;
      varying vec2 st;
      varying vec3 tint,N,P,style;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 mv=modelViewMatrix*vec4(transformed,1.);
        P=mv.xyz;
        N=normalize(normalMatrix*objectNormal);
        tint=color;
        style=finish;
        st=uv;
        if(finish.z==1.)st+=face;
        if(finish.z==2. && face.y>.1 && face.x<.1)st.x+=776./2048.;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform float night;
      varying vec2 st;
      varying vec3 tint,N,P,style;
      void main(){
        vec3 base=texture2D(atlas,st).rgb*tint;
        vec3 n=normalize(N),v=normalize(-P);
        vec3 l=normalize(vec3(-.44,.73,.63)),h=normalize(v+l);
        float nv=clamp(dot(n,v),.001,1.),nl=dot(n,l);
        float nh=clamp(dot(n,h),0.,1.);
        float a2=pow(style.x,4.);
        float f=nh*nh*(a2-1.)+1.;
        float D=a2/(3.14159*f*f);
        float k=pow(style.x+1.,2.)*.125;
        float G=1./(4.*mix(nv,1.,k)*mix(max(nl,0.),1.,k));
        vec3 F0=mix(vec3(.026),base,style.y);
        vec3 F=F0+(1.-F0)*pow(1.-clamp(dot(v,h),0.,1.),5.);
        vec3 fill=mix(vec3(.365,.268,.289),vec3(.86,.82,.81),n.y*.5+.5);
        vec3 key=vec3(1.,.97,.915)*smoothstep(-.52,1.,nl);
        vec3 c=base*(fill+.49*key)*(1.-.48*style.y);
        c+=min(vec3(.59),F*D*G*max(0.,nl)*.79);
        c+=style.y*base*.68*smoothstep(.18,.4,abs(n.y));
        if(style.z==3.)c+=vec3(.19,.046,.021)*max(0.,-nl);
        float rim=1.-nv;
        c+=pow(rim,2.)*vec3(.47,.3,.16)*max(0.,n.x*.75+n.y*.8);
        if(style.z==2.)c=mix(c,base,.72);
        c=mix(c,vec3(.092,.029,.024),.65*smoothstep(.71,.99,rim));
        c=mix(c,c*vec3(.75,.76,.97)+vec3(.1,.22,.35)*rim*rim,night);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
}
