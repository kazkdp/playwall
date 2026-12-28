// Pure procedural mesh generation. The worker never touches the room, the
// renderer or any game state. The same builders work without worker support.
import { arrangements } from './nooks.js';
import { tour, WOOD, MOON, CLOUD } from './themes.js';
import { planting } from './planting.js';
import { weatherPixels } from './terrain.js';
import { mushroomValleyTerrain } from './valley.js';
import { skyWorldTerrain } from './sky.js';
import { vistaTerrain } from './vista.js';

export function terrain(id){
  const custom=id===WOOD || id===MOON || id===CLOUD;
  const kit=id===WOOD?mushroomValleyTerrain():custom?skyWorldTerrain(id):vistaTerrain(id);
  const data=kit.buffers();
  if(custom)data.weather=weatherPixels(kit.random);
  return data;
}

export function foreground(id,layout){
  return planting(id,arrangements[id][layout],layout);
}

// Send the terrain and first deal before preparing later variants. Use
// the actual starting layouts, including Palm Cay, for the opening tour.
export function* jobs(layouts){
  for(const id of tour)yield {id};
  for(let turn=0;turn<3;turn++)for(const id of tour){
    yield {id,layout:(layouts[id]+turn)%3};
  }
}
