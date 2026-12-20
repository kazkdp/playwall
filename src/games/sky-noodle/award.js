import { inView } from './vista.js';
import { CanvasTexture, LinearFilter, Matrix4, Mesh, PlaneGeometry,
  ShaderMaterial, SRGBColorSpace, Vector3 } from '@iwsdk/core';
import { pane } from './sculpt.js';
import { tunnelCount } from './rush.js';

const up=new Vector3(0,1,0);
const directions=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
const ink='#142043',cream='#fff9d8',gold='#ffcf39',cyan='#69ffeb',ruby='#ff7499';
const fraction=t=>Math.min(1,Math.max(0,t));

// One reusable award at the depth of the departing hoop. The ribbon,
// dragon and score use the same per-eye window clip.
export function timeAward(parent,uniforms){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=216;
  const g=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.generateMipmaps=false;map.minFilter=LinearFilter;
  const fade={value:1};
  const card=new Mesh(new PlaneGeometry(1,216/512),new ShaderMaterial({
    uniforms:{...uniforms,award:{value:map},fade},
    transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 point,eye;
      varying vec2 coord;
      void main(){
        coord=uv;
        point=(toStage*modelMatrix*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      varying vec2 coord;
      uniform sampler2D award;
      uniform float fade;
      void main(){
        clipGlass();
        vec4 c=texture2D(award,coord);
        gl_FragColor=vec4(c.rgb,c.a*fade);
        #include <colorspace_fragment>
      }`,
  }));
  card.name='Seconds earned';card.visible=false;card.renderOrder=8;
  card.material.addEventListener('dispose',()=>map.dispose());
  parent.add(card);

  function draw(seconds,accent,hits){
    g.clearRect(0,0,512,216);
    g.lineCap=g.lineJoin='round';
    const y=hits<0?112:88;
    // Stopwatch silhouette, gold crown and a single high contrast amount.
    g.strokeStyle=ink;g.lineWidth=21;
    g.beginPath();g.moveTo(54,y-59);g.lineTo(92,y-59);g.stroke();
    g.beginPath();g.arc(73,y,48,0,Math.PI*2);g.stroke();
    g.fillStyle=accent;g.fill();
    g.strokeStyle=ink;g.lineWidth=11;
    g.beginPath();g.moveTo(73,y-28);g.lineTo(73,y);g.lineTo(95,y+10);g.stroke();
    const label='+'+Number(seconds.toFixed(1))+'s';
    g.font='italic 1000 148px sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.lineWidth=22;g.strokeText(label,308,y+9,330);
    const glow=g.createLinearGradient(0,y-29,0,y+58);
    glow.addColorStop(0,cream);glow.addColorStop(1,accent);
    g.fillStyle=glow;g.fillText(label,308,y+9,330);
    if(hits>=0){
      for(let j=0;j<tunnelCount;j++){
        const x=(j-7)/7;
        g.beginPath();g.arc(256+x*200,191-24*x*x,10,0,2*Math.PI);
        g.lineWidth=8;g.stroke();
        g.fillStyle=j<hits?accent:'#40577a';g.fill();
      }
    }
    map.needsUpdate=true;
  }

  const frame=new Matrix4(),side=new Vector3(),rise=new Vector3();
  const center=new Vector3(),base=new Vector3(),sample=new Vector3(),ray=new Vector3(),diff=new Vector3();
  const aperture=uniforms.aperture.value;
  const exit={center:new Vector3(),radius:.19};
  let born=-10,duration=0,width=0,total=0,ordinary=false;
  // Choose once, at contact. Favour the outside of the turn and avoid
  // both active apertures. A lean never drags the prize across the view.
  function place(s,q,large,stream){
    const {eye}=s;
    inView(q.center,s,center);
    const sky=center.z<aperture.z;
    const distance=eye.distanceTo(center);
    const depth=eye.z-center.z;
    if(sky)frame.identity();
    else frame.lookAt(eye,center,up);
    side.setFromMatrixColumn(frame,0);
    rise.setFromMatrixColumn(frame,1);
    card.quaternion.setFromRotationMatrix(frame);
    const unit=sky?depth:distance;
    width=unit*(large ? .34 : stream ? .22 : .235);
    const project=sky?(eye.z-aperture.z)/depth:1;
    if(sky)width=Math.min(width,.78*aperture.x/project);
    const shift=Math.min(.21*unit,q.radius*.94+width*.23);
    let best=-Infinity;
    for(const [x,y] of directions){
      sample.copy(center).addScaledVector(side,x*shift).addScaledVector(rise,y*shift);
      if(sky){
        const mx=Math.max(0,aperture.x-width*project*.57-.034);
        const my=Math.max(0,aperture.y-width*project*.30-.01);
        const px=eye.x+(sample.x-eye.x)*project,py=eye.y+(sample.y-eye.y)*project;
        sample.x+=(Math.max(-mx,Math.min(mx,px))-px)/project;
        sample.y+=(Math.max(-my,Math.min(my,py))-py)/project;
      }
      ray.subVectors(sample,eye).normalize();
      let score=.09*y+.22*sample.distanceTo(center)/unit;
      // Prefer separation from the next target to vertical motion.
      const n=s.rush.active?s.rush.visible:s.visible;
      for(let i=0;i<Math.min(2,n);i++){
        const gate=s.gates[i];
        inView(gate.center,s,diff).sub(eye);
        const radius=gate.radius/Math.max(.01,diff.length());
        const gap=ray.distanceTo(diff.normalize())-radius;
        score+=(i===0?1:.5)*Math.min(.30,gap)-6*Math.max(0,.11-gap);
      }
      if(s.cut){
        const gap=ray.distanceTo(inView(s.cut.center,s,diff).sub(eye).normalize());
        score-=5*Math.max(0,.22-gap);
      }
      // Reserve the crossing and the short stretch Pip is swimming into.
      for(let j=0;j<2;j++){
        inView(s.pos,s,diff).sub(eye).addScaledVector(s.vel,j*.13);
        const gap=ray.distanceTo(diff.normalize());
        score-=4*Math.max(0,.15-gap);
      }
      if(score>best){best=score;base.copy(sample);}
    }
  }

  return s=>{
    const r=s.run;
    if(!r.timed){card.visible=false;born=-10;return;}
    const recap=s.events.includes('breakout');
    if(recap || (s.events.includes('ring') && r.reward>0)){
      const q=s.struck,stream=recap || q.tunnel;
      if(recap && !s.rush.hits){card.visible=false;born=-10;return;}
      const large=q.entry || recap;
      const combine=ordinary && !stream && !large && s.time-born<.48;
      total=stream?r.bonus:r.reward+(combine?total:0);
      ordinary=!stream && !large;
      born=s.time;
      duration=large?.98:stream?.58:.85;
      draw(total,stream || q.entry?cyan:q.ruby?ruby:gold,stream?s.rush.hits:-1);
      if(recap)exit.center.copy(s.pos);
      place(s,recap?exit:q,large,stream);
    }
    const age=s.time-born;
    card.visible=age<duration;
    if(!card.visible)return;
    const pop=fraction(age/.14);
    fade.value=fraction((duration-age)/.18);
    card.scale.setScalar(width*(.86+.14*pop+.15*Math.sin(pop*Math.PI)));
    card.position.copy(base).addScaledVector(rise,width*.07*pop);
  };
}
