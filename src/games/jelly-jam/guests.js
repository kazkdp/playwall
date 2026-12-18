import {
  Mesh, ShaderMaterial, SphereGeometry, Float32BufferAttribute, ConeGeometry, Group,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, gold } from './sugar.js';
import { clamp } from './play.js';

// A whole row in one draw. Animate the tiny singers from their local
// coordinates so that the applause ripples out from the middle.
function minis(parent,seats) {
  const pieces=seats.map(x=>{
    const body=new SphereGeometry(1,20,14), pos=body.attributes.position;
    body.setAttribute('seat',new Float32BufferAttribute(new Float32Array(pos.count).fill(x),1));
    return body;
  });
  const mat=new ShaderMaterial({
    uniforms:{time:{value:0},applause:{value:0},rise:{value:1}},
    vertexShader:`
      attribute float seat;
      uniform float time, applause, rise;
      varying vec3 point, tint;
      void main(){
        float beat=time*8.-abs(seat)*12.;
        float bounce=max(0.,sin(beat));
        point=position;
        tint=.59+.39*cos(vec3(.21,2.35,4.31)+seat*1.72);
        vec3 p=point*vec3(1.-.15*point.y,1.+.076*sin(beat),.85);
        p.y+=applause*bounce*.61;
        p*=rise;
        p.x+=seat;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 point, tint;
      void main(){
        vec3 c=tint*(.8+.16*point.y)+.53*pow(1.-abs(point.z),2.);
        vec2 q=vec2(abs(point.x),point.y);
        if(point.z>0.) {
          c+=.76*exp(-66.*pow(length(point.xy-vec2(-.39,.67)),2.));
          c+=vec3(.26,.071,.055)*exp(-26.*pow(length(q-vec2(.54,-.14)),2.));
          float eye=length((q-vec2(.31,.13))*vec2(1.,.8))-.082;
          float mouth=length((q-vec2(0.,-.18))*vec2(.76,1.))-.115;
          c=mix(c,vec3(.14,.027,.16),1.-smoothstep(-.018,.018,min(eye,mouth)));
          c+=.87*(1.-smoothstep(.017,.034,length(q-vec2(.29,.165))));
        }
        ${finish}
      }`,
  });
  const mesh=new Mesh(mergeGeometries(pieces),mat);
  mesh.visible=false;
  mesh.frustumCulled=false;
  parent.add(mesh);
  return (t,scale,bounce,x,y,z,rise=1)=>{
    mesh.visible=scale*rise>.001;
    if (!mesh.visible) return;
    mesh.position.set(x,y,z);
    mesh.scale.setScalar(scale);
    mat.uniforms.time.value=t;
    mat.uniforms.rise.value=rise;
    mat.uniforms.applause.value=bounce;
  };
}

function partyHat(stage) {
  const root=new Group(), brass=gold();
  const stripes=new ShaderMaterial({
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      void main(){
        float a=sin(25.*st.y+6.283*st.x);
        vec3 c=mix(vec3(.92,.064,.31),vec3(.99,.86,.24),smoothstep(-.12,.12,a));
        c+=.18*cos(6.283*st.x);
        ${finish}
      }`,
  });
  const cone=new Mesh(new ConeGeometry(.167,.338,28),stripes);
  const star=new Mesh(new SphereGeometry(.047,14,10),brass);
  cone.position.y=.169;
  star.position.y=.345;
  root.add(cone,star);
  root.visible=false;
  root.rotation.z=-.32;
  stage.add(root);
  return root;
}

export function guests(parent,stage,width,height) {
  const row=minis(stage,[-11.6,-9.05,-6.54,6.54,9.05,11.6]);
  const visitor=minis(parent,[0]), baby=minis(stage,[0]), hat=partyHat(stage);
  let rise=0;
  return (t,dt,show)=>{
    const big=show.encore?.grand || show.act==='finale';
    const target=big || show.party>.2 ? 1 : clamp((show.buildup-.72)*3.3);
    rise+=(target-rise)*(1-Math.exp(-dt*7));
    // Move the row up from behind the lip, keeping the seats in place.
    row(t,.098,show.beat+.53,-.014,-.15+.108*rise,.578,rise);
    visitor(t,.045*show.peek,-.16,(-.47+.10*show.peek)*width,.205*height,.067);
    baby(t,.122*show.baby,.14,-1.04,.903,.051);
    hat.visible=show.party>.01;
    const pip=show.players[2];
    hat.position.set(1.1,pip.hop+.78*(1-.435*pip.squish),.06);
    hat.scale.setScalar(Math.min(1,show.party*3));
  };
}
