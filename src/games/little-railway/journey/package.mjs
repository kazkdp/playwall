// Bundle a portable, self-contained WebGL viewer for local review.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const local=p=>new URL(p,import.meta.url);
const code=(await build({entryPoints:[fileURLToPath(local('desktop.js'))],bundle:true,format:'iife',target:'es2022',minify:true,write:false,legalComments:'inline'})).outputFiles[0].text;
const html=readFileSync(local('index.html'),'utf8'),base64=readFileSync(local('../model/emerald-express.glb')).toString('base64');
const painting=readFileSync(local('./emerald-valley.webp')).toString('base64');
const meadow=readFileSync(local('./meadow.webp')).toString('base64');
const washes=readFileSync(local('./washes.webp')).toString('base64');
const license=readFileSync(local('../../../../node_modules/three/LICENSE'),'utf8');
writeFileSync(process.argv[2]||'Little-Railway.html',html.replace('<script type="module" src="./desktop.js"></script>',()=>'<script>/*'+license+'*/\nwindow.paintedLake="data:image/webp;base64,'+painting+'";window.paintedMeadow="data:image/webp;base64,'+meadow+'";window.paintedWashes="data:image/webp;base64,'+washes+'";window.railModel="'+base64+'";\n'+code.replaceAll('</script','<\\/script')+'</script>'));
