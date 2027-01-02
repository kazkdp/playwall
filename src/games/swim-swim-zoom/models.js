import {AssetManager, DoubleSide, ShaderMaterial} from '@iwsdk/core';
import tang from './assets/fish-2.glb?url';
import butterfly from './assets/fish-5.glb?url';
import puffer from './assets/fish-3.glb?url';
import snapper from './assets/fish-6.glb?url';
import angel from './assets/fish-4.glb?url';
import {species} from './school.js';
import { crossingVertex, crossingFragment } from './bay.js';
import { finish } from './toys.js';

// Each slot owns its pose and material. Geometry and skin stay with the SDK.
export function loadFish(roots,time,pane,alive){
  const urls=[tang,butterfly,puffer,snapper,angel];
  const assets=urls.map((url,id)=>AssetManager.loadGLTF(url,'swim-swim-zoom-'+species[id].file));
  return Promise.all(roots.map(async(root,slot)=>{
    const id=slot===5?1:slot,kind=species[id];
    const gltf=await assets[id];
    if(!alive())return;
    const model=gltf.scene.clone(true);
    model.traverse(o=>{
      if(!o.isMesh)return;
      const map=o.material.map;
      o.geometry.userData.shared=true;
      if(map)map.userData.shared=true;
      o.frustumCulled=false;
      o.material=new ShaderMaterial({
        side:DoubleSide,forceSinglePass:true,vertexColors:true,
        defines:{SPECIES:id},
        uniforms:{...pane,time,skin:{value:map},speed:{value:kind.speed},shape:{value:kind.scale}},
        vertexShader:`
          ${crossingVertex}
          uniform float time,speed;uniform vec3 shape;
          varying vec3 N,V,C; varying vec2 coord;
          void main(){
            vec3 p=position*shape;
            float stroke=speed*time+37.*p.x;
            float tail=1.-smoothstep(-.097,.045,p.x);
            float fin=smoothstep(.027,.052,abs(p.z))*(1.-smoothstep(.025,.063,p.x));
            p.z+=.023*tail*tail*sin(stroke);
            p.y+=.007*fin*sin(time*speed*1.6);
            vec3 n=normalize(normal/shape);
            n.x-=tail*(.851*tail*cos(stroke)-.36*sin(stroke))*n.z;
            windowPosition(p);
            N=mat3(modelMatrix)*n; V=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
            C=color;coord=uv;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
        fragmentShader:`
          ${crossingFragment}
          uniform sampler2D skin;
          varying vec3 N,V,C; varying vec2 coord;
          void main(){
            windowClip();
            vec3 n=normalize(N),v=normalize(V);
            if(dot(n,v)<0.)n=-n;
            vec3 key=normalize(vec3(-.45,.85,.38));
            float rim=pow(1.-max(0.,dot(n,v)),3.);
            vec3 light=mix(vec3(.30,.35,.53),vec3(1.18,1.09,.97),smoothstep(-.64,.95,dot(n,key)));
            light+=vec3(.09,.15,.17)*max(0.,-n.y);
            vec3 c=C;
            #if SPECIES != 1 && SPECIES != 3
              c*=texture2D(skin,coord).rgb;
            #endif
            float sat=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);
            float dye=smoothstep(.045,.18,sat);
            #if SPECIES == 1
              c=mix(c,vec3(1.,.69,.015)*max(c.r,max(c.g,c.b)),dye);
            #elif SPECIES == 2
              c=mix(c,vec3(.21,.91,.25)*max(c.r,c.g),dye);
            #elif SPECIES == 3
              c=mix(c,vec3(1.,.074,.043)*max(c.r,max(c.g,c.b)),dye);
            #elif SPECIES == 4
              c=mix(c,vec3(.63,.086,1.)*max(c.r,max(c.g,c.b)),dye);
            #endif
            c=c*light+rim*vec3(.045,.236,.285);
            c+=.19*pow(max(0.,dot(n,normalize(key+v))),46.);
            // Silhouette in the deep, colour at the glass, a wet edge on exit.
            float depth=smoothstep(.18,3.5,-atGlass.z);
            c=mix(c,vec3(.008,.124,.235)+rim*vec3(.07,.39,.47),depth);
            c+=vec3(.12,.41,.47)*exp(-abs(atGlass.z)*21.)*(.16+rim);
            vec3 hot=max(c-.69,vec3(0.));
            c=min(c,vec3(.69))+.31*hot/(.31+hot);
            gl_FragColor=vec4(c,1.);
            ${finish}
          }`,
      });
    });
    root.add(model);
  }));
}
