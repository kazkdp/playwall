import * as T from 'three';

// Four rings around the two faces. The broad faces stay flat and the lacquer
// catches a separate highlight along each chamfer. Unit bounds on every axis.
export function bevel(){
  const pos=[],index=[];
  for(const [z,a,b] of [[-.5,.445,.473],[-.375,.5,.5],[.375,.5,.5],[.5,.445,.473]]){
    for(const [x,y] of [[a-.044,-b],[a,-b+.023],[a,b-.023],[a-.044,b],[-a+.044,b],[-a,b-.023],[-a,-b+.023],[-a+.044,-b]])
      pos.push(x,y,z);
  }
  for(let i=1;i<7;i++)index.push(0,i+1,i,24,24+i,25+i);
  for(let j=0;j<24;j++){
    const k=j%8===7?j-7:j+1;
    index.push(j,k,j+8,k,k+8,j+8);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);
  const flat=g.toNonIndexed();flat.computeVertexNormals();g.dispose();return flat;
}

// Single atlas of carved marks used only by the palm-sized seeds.
function emblems(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
  const c=canvas.getContext('2d');
  c.strokeStyle='white';c.lineWidth=10;c.lineCap='round';c.lineJoin='round';
  for(let j=0;j<7;j++){
    c.save();c.translate(64+j*128,64);c.beginPath();
    if(!j)for(let i=0;i<120;i++)c.lineTo(Math.cos(i*.107)*i*.38,Math.sin(i*.107)*i*.38);
    if(j===1){c.moveTo(-48,27);c.bezierCurveTo(-36,-51,36,-51,48,27);c.moveTo(-27,24);c.quadraticCurveTo(0,-48,27,24);}
    if(j===2){c.moveTo(0,-44);c.lineTo(47,35);c.lineTo(-47,35);c.closePath();}
    if(j===3){c.moveTo(0,45);c.lineTo(0,-39);for(const s of [-1,1]){c.moveTo(0,15);c.lineTo(39*s,-22);}}
    if(j===4){for(let i=0;i<=80;i++)c.lineTo(Math.sin(i*.146)*35,i-40);}
    if(j===5)for(let i=-1;i<=1;i++)c.rect(i*30-9,-26,18,54);
    if(j===6)for(let i=-2;i<=2;i++){c.moveTo(0,35);c.lineTo(48*Math.sin(i*.63),35-73*Math.cos(i*.63));}
    c.stroke();c.restore();
  }
  const tx=new T.CanvasTexture(canvas);tx.anisotropy=2;return tx;
}

export function finish(type){
  const seed=type==='seed', tile=type==='tile'||seed, metal=type==='brass'||type==='ball';
  return new T.ShaderMaterial({
    uniforms:{flash:{value:0},clock:{value:0},...(seed?{marks:{value:emblems()}}:{})},
    vertexShader:`
      varying vec3 p, tint, light;
      varying float face, gleam, pattern;
      ${seed?'attribute float mark;':''}
      void main(){
        p=position;
        mat3 basis=mat3(instanceMatrix);
        mat3 rot=mat3(normalize(basis[0]),normalize(basis[1]),normalize(basis[2]));
        vec3 n=normalize(rot*normal);
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 eye=normalize(-mv.xyz);
        vec3 key=normalize(vec3(-.5,.91,.38));
        float ndl=dot(n,key);
        vec3 vn=normalize(normalMatrix*n);
        float spec=max(0.,dot(vn,normalize(eye+normalMatrix*key)));
        light=vec3(.69+.21*n.y+.32*max(0.,ndl)) + vec3(.04,.02,.0)*ndl;
        gleam=pow(spec,${metal?'14.':'24.'})*${metal?'1.':'0.31'} + .08*pow(1.-max(0.,dot(vn,eye)),3.);
        face=step(.99,abs(normal.z));
        pattern=${seed?'mark':'mod(float(gl_InstanceID),6.)'};
        tint=instanceColor;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 p,tint,light;
      varying float face,gleam,pattern;
      uniform float flash,clock;
      ${seed?'uniform sampler2D marks;':''}
      void main(){
        vec3 col=tint;
        float grain=sin(96.*p.x+1.9*sin(p.y*6.+p.z*4.)+pattern);
        ${tile?`
          col*=.86+.14*face+.018*grain;
          col*=.76+.24*smoothstep(-.5,-.22,p.y);
          if(face>.5) {
            vec2 q=vec2(p.x,p.y*2.-sign(p.y)*.48);
            float pip=min(length(abs(q)-vec2(.211,.197)),length(q));
            if(pattern<1.5)pip=length(q);
            else if(pattern<3.5)pip=min(length(q-vec2(.19)),length(q+vec2(.19)));
            float aa=clamp(fwidth(pip),.004,.046);
            float ink=1.-smoothstep(.068-aa,.068+aa,pip);
            ${seed?`if(p.y>.0)ink=texture2D(marks,vec2((pattern+.5+q.x*1.16)/8.,.5+q.y*1.12)).a;
              col+=vec3(.25,.14,.02)*smoothstep(.36,.45,max(abs(p.x),abs(p.y))); `:''}
            col=mix(col,vec3(1.,.895,.65),ink);
            col*=.55+.45*smoothstep(.005,.013,abs(p.y));
          }
          col+=flash*vec3(.34,.21,.04);
        `:metal?`
          float stripe=smoothstep(.08,.28,p.y)-smoothstep(.27,.44,p.y);
          col*=.68+.32*stripe+.29*p.y;
          col+=vec3(.6,.32,.06)*stripe;
          col+=vec3(.24,.13,.02)*flash;
        `:`
          col*=.95+.052*grain+.035*sin(p.x*54.+p.z*11.+sin(p.y*7.));
        `}
        gl_FragColor=vec4(col*light+vec3(1.,.9,.74)*gleam,1.);
        #include <colorspace_fragment>
      }`
  });
}

export function shade(){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q;void main(){
      q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 q;void main(){
      gl_FragColor=vec4(.045,.019,.009,.38*(1.-smoothstep(.13,1.,dot(q,q))));
    }`});
}
