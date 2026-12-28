import { terrain, foreground, jobs } from './prepare.js';

self.onmessage=({data:layouts})=>{
  for(const {id,layout} of jobs(layouts)){
    const data=layout===undefined?terrain(id):foreground(id,layout);
    self.postMessage({id,layout,data},Object.values(data).map(a=>a.buffer));
  }
  self.postMessage(null);
};
