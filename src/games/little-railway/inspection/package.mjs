// Bundle a portable, self-contained WebGL viewer for local review.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const local=p=>new URL(p,import.meta.url);
const code=(await build({entryPoints:[fileURLToPath(local('viewer.js'))],bundle:true,format:'iife',target:'es2022',minify:true,write:false,legalComments:'inline'})).outputFiles[0].text;
const html=readFileSync(local('index.html'),'utf8'),base64=readFileSync(local('../model/emerald-express.glb')).toString('base64');
const license=readFileSync(local('../../../../node_modules/three/LICENSE'),'utf8');
writeFileSync(process.argv[2]||'Emerald-Express.html',html.replace('<script type="module" src="./viewer.js"></script>',()=>'<script>/*'+license+'*/\nwindow.railModel="'+base64+'";\n'+code.replaceAll('</script','<\\/script')+'</script>'));
