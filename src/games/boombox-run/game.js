import {Group,Mesh,MeshBasicMaterial,PlaneGeometry,CircleGeometry,SphereGeometry,ShaderMaterial,Vector3} from '@iwsdk/core';
import {canvasTex,ease,sfx} from '../kit.js';
import {layout,selector} from './selection.js';

function lettering(parent,text,width,y,heading=false){
  const map=canvasTex(1024,192,(g,w,h)=>{
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    g.font='900 108px "DejaVu Sans", sans-serif';
    const outline=(tone,weight,dy)=>{
      g.lineWidth=weight;g.strokeStyle=tone;g.strokeText(text,w/2,h/2+dy,w-70);
    };
    outline('#061c47',27,7);outline('#103365',23,0);
    const ink=g.createLinearGradient(0,42,0,140);
    ink.addColorStop(0,heading?'#fff8aa':'#ffffff');
    ink.addColorStop(1,heading?'#ffae21':'#99fff8');
    g.fillStyle=ink;g.fillText(text,w/2,h/2,w-70);
  });
  const m=new Mesh(new PlaneGeometry(width,width*192/1024),new MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false,
  }));
  m.position.y=y;parent.add(m);return m;
}

// A real, translucent film around a miniature world. Only light metadata
// and procedural thumbnails live on this board. PlayWall owns ride loading.
function bubble(parent,ride){
  const root=new Group();parent.add(root);
  const film=new Mesh(new SphereGeometry(1,40,26),new ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 N,V;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;V=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N,V;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        float f=1.-clamp(dot(n,v),0.,1.);
        vec3 c=.66+.34*cos(13.*f+3.*n.y+vec3(0.,2.,4.));
        float a=dot(n,normalize(vec3(-.45,.66,.59)));
        float shine=smoothstep(.978,.998,a)+smoothstep(.989,.999,dot(n,normalize(vec3(-.19,.78,.6))));
        float edge=smoothstep(.37,.92,f);
        gl_FragColor=vec4(c+shine+.29*edge,.025+edge*.93+shine);
        #include <colorspace_fragment>
      }`,
  }));
  film.renderOrder=3;root.add(film);
  const back=new Mesh(new CircleGeometry(.99,64),new MeshBasicMaterial({
    map:canvasTex(512,512,ride.preview?.back??ride.icon),toneMapped:false,
  }));
  root.add(back);
  const preview=ride.preview?.build?.(root,{r:1,depth:1});
  return {root,preview};
}

export default {
  create({group,head,room,space,rides,open,PW,PH,world}){
    const layer=new Group(),xr=world?.renderer?.xr;
    group.add(layer);layer.visible=false;
    const eye=new Vector3(),touch=selector(),state={phase:'choosing',cells:[]};
    const choices=rides.map(ride=>{
      const pivot=new Group();layer.add(pivot);
      const item=bubble(pivot,ride);
      lettering(pivot,ride.title,2.58,-1.27);
      return {...item,pivot,ride};
    });
    const title=lettering(layer,'Bop’s Adventures',1,0,true);
    let active=false,age=0,placed=false;
    function place(){
      if(!head)return false;
      head.getWorldPosition(eye);group.worldToLocal(eye);
      if(!Number.isFinite(eye.x+eye.y+eye.z)||eye.z<=.08)return false;
      state.cells=layout(choices.length,eye,space?.()?.floorY??eye.y-1.2);
      for(const [i,c] of state.cells.entries()){
        const {pivot}=choices[i];pivot.position.copy(c);pivot.rotation.set(-.18,-c.angle,0,"YXZ");
        pivot.scale.setScalar(c.r);
      }
      const c=state.cells[0];
      if(c){
        title.position.set(eye.x,c.y+c.r*1.36,c.z);
        title.scale.setScalar(c.r*(choices.length===1?3.35:4.1));
      }
      return true;
    }
    function start(){
      layer.visible=false;state.cells=[];active=true;age=0;placed=false;touch.reset();state.phase='choosing';
      room?.setPortal?.(false);
    }
    function select(i){
      const c=state.cells[i];
      if(!active||!c)return false;
      // Launch coordinates are on the wall, even for a bubble within
      // reach of a player standing farther back.
      const clamp=(v,w)=>Math.min(w*.36,Math.max(-w*.36,v));
      return open(choices[i].ride.id,{x:clamp(c.x,PW),y:clamp(c.y,PH),r:Math.min(c.r,PH*.22,PW*.22)});
    }
    if(import.meta.env.DEV)state.go=id=>select(choices.findIndex(c=>c.ride.id===id));
    return {
      state,opened:start,resume:start,
      pause(){active=false;touch.reset();state.phase='opening';},
      update(dt,t,touches=[],hands=[]){
        if(!active)return;
        const frame=xr?.getFrame?.(),ref=xr?.getReferenceSpace?.();
        if(document.hidden||frame&&ref&&!frame.getViewerPose(ref)){
          touch.reset();return;
        }
        if(!placed)placed=layer.visible=place();
        if(!placed)return;
        age+=dt;
        for(const [i,item] of choices.entries()){
          const k=ease((age-i*.04)/.32);
          item.root.scale.setScalar(k*(1+.015*Math.sin(t*3+i)));
          item.preview?.update?.(dt,t);
        }
        const i=touch.scan(state.cells,touches,hands,dt,age>.43);
        if(i>=0&&select(i)){
          sfx.tone({type:'sine',f:360,f2:960,d:.125,peak:.08});
        }
      },
      dispose(){touch.reset();for(const item of choices)item.preview?.dispose?.();},
    };
  },
};
