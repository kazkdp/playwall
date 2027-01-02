import { agate,spectrum,waterglass } from './jewels.js';
import { enamel } from './guest-art.js';
import { paper } from './bellows.js';
import { glaze } from './rime.js';
import { rosewood } from './marimba.js';
import { styles } from './harbour.js';
import { finish as harbourFinish } from './shipyard.js';
import { villageLight } from './village.js';
import { BufferAttribute,BufferGeometry,Mesh } from 'three';
import { paint,responsive } from './craft.js';
import { skyMaterial,waterMaterial,livingMaterial,mirrorMaterial } from './ocean-light.js';
import { hiveSky,hiveMaterial,hiveCanopy } from './hive-light.js';
import { hollowSky,hollowMaterial,hollowPlants } from './hollow-light.js';
import { meadowSky,meadowMaterial } from './meadow-light.js';
import { groveSky,groveMaterial,groveForest } from './grove-light.js';
import { frostSky,lakeMaterial,frostMaterial,frostMirror } from './frost-light.js';
import { material as clock } from './clocks.js';
import { ropework } from './linkage.js';
import { KNOTS } from './rope.js';
import { leafy,varnish } from './frond.js';
import { surface as lacquer } from './coracle.js';
import { finish } from './joinery.js';
import { rimMaterial } from './ripple.js';
import { feather } from './plume.js';

// Any world can be the first one after a reload.
// The wall readies them behind the loading hex (prewarm.js), since a Quest
// stops for a moment at each new one. They stay until the game closes, so a
// crossing can throw its own copies away and never wait for them again.
// A new bridge or world with a shader of its own belongs in this list.
export const later=(u,bridge=u)=>[
  ...[paper,glaze,rosewood,agate,spectrum,waterglass].flatMap(make=>[make(bridge).mat,rimMaterial(make(bridge).mat)]),
  ...styles.map(style=>harbourFinish(u,style)),
  skyMaterial(u),waterMaterial(u),livingMaterial(u),mirrorMaterial(u),rimMaterial(livingMaterial(u)),
  villageLight(u),rimMaterial(villageLight(u)),
  enamel(u),enamel(u,true),paint(u),paint(bridge),ropework(bridge),ropework(bridge,{},undefined,'',KNOTS),leafy(bridge),varnish(bridge),
  hiveSky(u),hiveMaterial(u),hiveCanopy(u),responsive(bridge,lacquer).mat,finish(bridge).mat,feather(bridge).mat,feather(bridge,true).mat,
  hollowSky(u),hollowMaterial(u),hollowPlants(u),
  meadowSky(u),meadowMaterial(u),
  groveSky(u),groveMaterial(u),groveForest(u),
  ...[hiveMaterial,hiveCanopy,hollowMaterial,hollowPlants,meadowMaterial,groveMaterial,groveForest,frostMaterial].map(make=>rimMaterial(make(u))),
  frostSky(u),lakeMaterial(u),frostMaterial(u),frostMirror(u),
];
// The clocks have no normals, which makes theirs a different shader from the
// one the wall would ready. They wait on a bare point that never shows.
export function laterClocks(root,u){
  const bare=new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(3),3));
  for(const room of [false,true]){
    const waiting=new Mesh(bare,clock(u,{},room));
    waiting.visible=false;root.add(waiting);
  }
}
