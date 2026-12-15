import {MathUtils,Vector3,SphereGeometry,Float32BufferAttribute} from 'three';

const ease=MathUtils.smoothstep;

// Progress follows the train. A long pause while digging cannot skip sunset.
export function solarTime(phase,s,room,drop,end){
  if(phase==='lap')return .5*ease(s,room-.35,drop);
  if(phase==='unloading'||phase==='celebrate')return .5;
  if(phase==='return')return .5+.5*ease(s,drop,drop+.56*(end-drop));
  return 0;
}

// Broad and narrow cloud shadows share a world-space projection. Evaluate
// on the vertices so fragments on the Quest only interpolate the wash.
const shadows=`
float shadeAt(vec3 p,float t){
  vec2 q=p.xz+vec2(.65,.9)*p.y;
  float a=sin(q.x*3.2+q.y*1.8-t*.18)+.58*sin(q.y*5.4-q.x*2.7+t*.24);
  return smoothstep(-.55,.42,a);
}`;

export function sunlight(engine,wagon,coach){
  const mist={value:0},charge={value:0},time={value:0},night={value:0},gold={value:0};
  const loco={value:engine.position},car={value:wagon.position};
  const third={value:coach?.position??engine.position},last={value:engine.position};
  function train([head,second=head,tail=head,end=head]){
    loco.value=head.position;car.value=second.position;
    third.value=tail.position;last.value=end.position;
  }
  function update(dt,target){
    time.value+=dt;
    // Cap the change at dawn, even when the route resets to a new room.
    const v=update.phase=MathUtils.clamp(target,update.phase-dt*.106,update.phase+dt*.24);
    night.value=ease(v,.52,.99);
    gold.value=ease(v,.02,.48)*(1-ease(v,.52,.93));
    return v;
  }
  update.phase=0;
  function apply(shader,source){
    Object.assign(shader.uniforms,{lrNight:night,lrGold:gold,lrClock:time});
    shader.vertexShader='uniform float lrClock; varying float lrShade;\n'+shadows+
      shader.vertexShader.replace('#include <project_vertex>',`
        lrShade=shadeAt(${source},lrClock);
        #include <project_vertex>`);
    shader.fragmentShader='uniform float lrNight,lrGold; varying float lrShade;\n'+shader.fragmentShader;
  }
  // Called after the portal clip has established railPos in both shaders.
  function moving(shader,pendant){
    apply(shader,'railPos');
    shader.uniforms.lrMist=mist;
    shader.fragmentShader='uniform float lrMist;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float inSky=smoothstep(0.,.35,-railPos.z);
      vec3 wash=mix(vec3(.98,1.,1.05),vec3(1.18,.77,.54),lrGold);
      wash*=mix(vec3(1.),vec3(.18,.29,.58),lrNight);
      float shade=lrShade*(1.-lrNight);
      vec3 painted=outgoingLight*wash*mix(vec3(1.),vec3(.54,.65,.86),shade);
      painted+=vec3(.009,.012,.022)+lrGold*vec3(.021,.007,.002);
      vec3 haze=mix(vec3(.47,.66,.88),vec3(.92,.48,.45),lrGold);
      haze=mix(haze,vec3(.055,.105,.24),lrNight);
      float distanceWash=smoothstep(2.4,10.,-railPos.z);
      float lowAir=1.-smoothstep(.08,.72,railPos.y);
      painted=mix(painted,haze,(.31+lrMist*lowAir)*distanceWash);
      ${pendant?`
        // Lantern paper holds its colour when the rest of the bridge cools.
        float core=smoothstep(.34,.78,outgoingLight.r)*smoothstep(.12,.44,outgoingLight.g);
        painted=mix(painted,vec3(1.,.57,.17)+outgoingLight*.36,core*(.44+.52*lrNight));
      `:''}
      outgoingLight=mix(outgoingLight,painted,inSky);
      #include <opaque_fragment>`);
  }
  // Soft contact shadows follow the wheelsets across every grade.
  function track(mat){
    const previous=mat.onBeforeCompile;
    mat.onBeforeCompile=shader=>{
      previous(shader);
      Object.assign(shader.uniforms,{lrEngine:loco,lrCar:car});
      Object.assign(shader.uniforms,{lrCoach:third,lrRear:last});
      shader.fragmentShader='uniform vec3 lrEngine,lrCar,lrCoach,lrRear;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 deltaE=railPos-lrEngine,deltaW=railPos-lrCar;
          float contact=min(dot(deltaE,deltaE),dot(deltaW,deltaW)*1.6);
          vec3 tail=railPos-lrCoach,rear=railPos-lrRear;
          contact=min(contact,min(dot(tail,tail),dot(rear,rear))*1.6);
          // The first lengths outside the glass borrow the colour of
          // the world. Let the railhead pick up the two paper lamps.
          float spill=1.-smoothstep(.0,.85,abs(railPos.z));
          vec3 railTint=mix(vec3(1.),vec3(1.13,.91,.76),lrGold);
          railTint=mix(railTint,vec3(.49,.62,.95),lrNight);
          outgoingLight*=mix(vec3(1.),railTint,spill);
          float wick=1.-smoothstep(.0,.16,abs(railPos.z-.038));
          outgoingLight+=vec3(.078,.034,.006)*wick*(.26+lrNight);
          outgoingLight*=.34+.66*smoothstep(.003,.033,contact);
          #include <opaque_fragment>`);
    };
  }
  // Preserve the baked pockets of shade. Keep the honey paper luminous.
  function baked(obj,offset){
    const mat=obj.material;
    const tree=obj.name==='LR_Canopy'||obj.name==='Windward leaves',flag=obj.name==='LR_Depot';
    const seed=obj.name==='LR_Glass',gate=obj.name==='LR_Home'||obj.name==='LR_Post';
    mat.customProgramCacheKey=()=>'windroot-baked-v3-'+obj.name;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.lrOffset={value:offset};
      shader.vertexShader='uniform vec3 lrOffset;\n'+shader.vertexShader;
      apply(shader,'transformed+lrOffset');
      shader.uniforms.lrCharge=charge;
      if(gate)shader.uniforms.lrHead=loco;
      shader.vertexShader='varying vec3 lrPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        lrPoint=position;
        ${tree?`
          float gust=sin(lrClock*1.57+position.x*6.)+.45*sin(lrClock*3.13+position.z*23.);
          transformed.x+=.008*gust*smoothstep(.245,.48,position.y);
          transformed.y+=.004*gust*smoothstep(.26,.44,position.y);
        `:flag?`
          float flap=smoothstep(.307,.411,position.x)*smoothstep(.215,.245,position.y);
          transformed.z+=.009*flap*sin(lrClock*4.2-position.x*49.);
        `:''}
      `);
      shader.fragmentShader='varying vec3 lrPoint;uniform vec3 lrHead;uniform float lrCharge;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float paper=smoothstep(.52,.91,outgoingLight.r)*smoothstep(.18,.52,outgoingLight.g);
        vec3 wash=mix(vec3(.99,1.11,1.22),vec3(1.14,.98,.88),lrGold);
        wash*=mix(vec3(1.),vec3(.23,.36,.68),lrNight);
        wash*=mix(vec3(1.),vec3(.65,.76,.92),lrShade*(1.-lrNight));
        outgoingLight*=mix(wash,vec3(1.15,.96,.74),paper);
        ${tree?`
          // Sun catches the left-hand tips as the crown moves through
          // the cloud shadow. Use canopy height in place of a rim pass.
          float rim=smoothstep(.32,.53,lrPoint.y-.31*lrPoint.x);
          outgoingLight+=rim*(vec3(.24,.103,.02)*lrGold*(1.-.8*lrShade)
            +vec3(.027,.058,.089)*lrNight*smoothstep(-.48,.04,lrPoint.x));
        `:''}
        ${gate?`
          // Local millimetre-scale light on the timbers and a soft pool
          // that follows the engine through each gate. No extra light pass.
          float post=abs(abs(lrPoint.x)-.36);
          vec3 wick=vec3(post-.118,lrPoint.y-.069,lrPoint.z-.044);
          float glow=1.-smoothstep(.0002,.008,dot(wick,wick));
          float eaves=smoothstep(.192,.264,lrPoint.y);
          vec3 offset=lrPoint-lrHead;
          float passing=1.-smoothstep(.01,.17,dot(offset,offset));
          outgoingLight+=vec3(.33,.126,.022)*glow*(.27+.73*lrNight);
          outgoingLight+=vec3(.16,.072,.023)*passing*(1.-eaves);
          outgoingLight+=eaves*mix(vec3(.043,.027,.012)*lrGold,vec3(.012,.032,.066),lrNight);
        `:''}
        ${seed?`
          float reach=lrPoint.y<0.?smoothstep(.72,1.,lrCharge):
            smoothstep(0.,.24,lrCharge+lrPoint.x*1.55+.07);
          outgoingLight*=mix(vec3(.63,.49,.46),vec3(1.65,1.15,.82),reach);
        `:''}
        ${tree||flag||obj.name==='LR_Roots'?`
          vec3 local=lrPoint-vec3(.17,.12,-.245);
          float window=1.-smoothstep(.002,.042,dot(local,local));
          vec3 under=lrPoint-vec3(-.028,-.476,-.051);
          float reflected=1.-smoothstep(.002,.054,dot(under,under));
          outgoingLight+=vec3(.52,.18,.039)*(window*(.18*lrGold+.32*lrNight)+reflected*lrCharge);
        `:''}
        #include <opaque_fragment>`);
    };
  }
  return {train,update,moving,track,baked,night,gold,charge,mist};
}

// One lobed volume per exhaust beat. The cream rim and lavender underside
// are vertex colours so overlapping puffs have stereo depth at close range.
export function steamCloud(){
  const g=new SphereGeometry(1,16,12);
  const p=g.attributes.position,c=[],sun=new Vector3(-.7,.8,-.4).normalize();
  for(let i=0;i<p.count;i++){
    const v=new Vector3().fromBufferAttribute(p,i);
    const rim=Math.max(0,sun.dot(v))**2;
    const up=.5+.5*v.y;
    const r=.88+.14*Math.sin(6*v.x+2*v.y)*Math.cos(5*v.z-3*v.y)+.07*Math.sin(8*v.y);
    p.setXYZ(i,r*v.x,r*v.y*.94,r*v.z);
    c.push(.48+.5*up+.24*rim,.45+.48*up+.12*rim,.59+.29*up);
  }
  g.setAttribute('color',new Float32BufferAttribute(c,3));
  return g;
}

// Mark only painted scenery. Silhouettes share a vertex wash and dry haze
// with the railway, while actual glass keeps its own source of light.
// Classify panes once in local space, never infer emission from red paint.
export function distant(mesh,lit,power={value:1}){
 mesh.userData.distant=true;
 if(lit){
   const p=mesh.geometry.attributes.position;
   const mask=new Float32Array(p.count);
   for(let i=0;i<p.count;i++)mask[i]=+lit(p.getX(i),p.getY(i),p.getZ(i));
   mesh.geometry.setAttribute('windowLight',new Float32BufferAttribute(mask,1));
   mesh.userData.power=power;
 }
 return mesh;
}

export function atmosphere(land,light,worldToRail){
 land.traverse(o=>{
   if(!o.userData.distant)return;
   const {power}=o.userData,mat=o.material,previous=mat.onBeforeCompile;
   const key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-distance-'+!!power;
   mat.onBeforeCompile=shader=>{
     previous(shader);
     Object.assign(shader.uniforms,{nightWash:light.night,sunsetWash:light.gold,landSpace:{value:worldToRail}});
     if(power)shader.uniforms.lamplight=power;
     shader.vertexShader=`
       uniform mat4 landSpace;
       uniform float nightWash,sunsetWash;
       ${power?'attribute float windowLight; uniform float lamplight;':''}
     `+shader.vertexShader.replace('#include <project_vertex>',`
       vec4 localPlace=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         localPlace=instanceMatrix*localPlace;
       #endif
       vec3 place=(landSpace*modelMatrix*localPlace).xyz;
       float farBank=smoothstep(2.,10.,-place.z);
       vec3 air=mix(vec3(.37,.54,.72),vec3(.79,.38,.33),sunsetWash);
       air=mix(air,vec3(.046,.102,.205),nightWash);
       vec3 daylight=mix(vec3(.93,.97,1.),vec3(1.07,.66,.52),sunsetWash);
       vec3 pigment=vColor.rgb*daylight;
       vec3 moon=vec3(.012,.026,.078)+vColor.rgb*vec3(.057,.065,.09)
         +vec3(.036,.055,.11)*dot(vColor.rgb,vec3(.26,.6,.14));
       pigment=mix(pigment,moon,nightWash);
       vColor.rgb=mix(pigment,air,farBank*(.32+.14*nightWash));
       ${power?`
         vec3 flame=vec3(1.,.55,.17)*(.62+.56*nightWash)+vColor.rgb*.22;
         vColor.rgb=mix(vColor.rgb,flame,windowLight*lamplight);
       `:''}
       #include <project_vertex>
     `);
   };
 });
}
