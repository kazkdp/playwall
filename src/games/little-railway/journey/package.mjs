// Bundle a portable, self-contained WebGL viewer for local review.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const local=p=>new URL(p,import.meta.url);
const code=(await build({entryPoints:[fileURLToPath(local('desktop.js'))],bundle:true,format:'iife',target:'es2022',minify:true,write:false,legalComments:'inline'})).outputFiles[0].text;
const html=readFileSync(local('index.html'),'utf8'),base64=readFileSync(local('../model/emerald-express.glb')).toString('base64');
const gates=readFileSync(local('../model/Gates.glb')).toString('base64');
const scenery=readFileSync(local('../model/Wayside.glb')).toString('base64');
const island=readFileSync(local('../model/Windroot.glb')).toString('base64');
const marsh=readFileSync(local('../model/LanternMarsh.glb')).toString('base64');
const hillSky=readFileSync(local('./honeywind.webp')).toString('base64');
const daylight=readFileSync(local('./summer-sky.webp')).toString('base64');
const painting=readFileSync(local('./sundown.webp')).toString('base64');
const billows=readFileSync(local('./billows.webp')).toString('base64');
const license=readFileSync(local('../../../../node_modules/three/LICENSE'),'utf8');
writeFileSync(process.argv[2]||'Little-Railway.html',html.replace('<script type="module" src="./desktop.js"></script>',()=>'<script>/*'+license+'*/\nwindow.marshModel="'+marsh+'";window.hillSky="data:image/webp;base64,'+hillSky+'";window.daySky="data:image/webp;base64,'+daylight+'";window.paintedLake="data:image/webp;base64,'+painting+'";window.cloudBank="data:image/webp;base64,'+billows+'";window.gateModel="'+gates+'";window.waysideModel="'+scenery+'";window.windrootModel="'+island+'";window.railModel="'+base64+'";\n'+code.replaceAll('</script','<\\/script')+'</script>'));
