import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { Group } from 'three';
import { audio } from './audio.js';
import { cues, materials, warnings, cast, scenery } from './cues.js';
import { scores, score } from './score.js';
import { kinds } from './incidents.js';
import { species } from './levels.js';
import { simulation } from './simulation.js';
import { V, survey } from './layout.js';

const here=new URL('./',import.meta.url);
const files=readdirSync(new URL('sounds/',here));
const text=name=>readFileSync(new URL(name,here),'utf8');
const state=()=>simulation(survey(1.22,.75,V(0,.2,.97)));

test('each emitted event, warning, greeting and score has recorded takes with CC0 sources',()=>{
  const names=new Set();
  for(const file of readdirSync(here)){
    if(!file.endsWith('.js')||file.endsWith('.test.js'))continue;
    // A guest's cue is handed to guest(), which emits it (guests.js).
    for(const [,cue] of text(file).matchAll(/=guest\('([a-z]+)'/g))names.add(cue);
    for(const [,arg] of text(file).matchAll(/(?:s|sim)\.emit\(([^,]+)/g)){
      if(arg==='cue')continue;
      const literals=arg.slice(arg.indexOf('?')+1).match(/'[a-z]+'/g);
      assert.ok(literals,file+' '+arg);
      for(const literal of literals)names.add(literal.slice(1,-1));
    }
  }
  assert.deepEqual(names,new Set(Object.keys(cues)));
  assert.deepEqual(Object.keys(warnings).sort(),Object.keys(kinds).sort());
  assert.deepEqual(Object.keys(cast).sort(),Object.keys(species).sort());
  const takes=new Set([...Object.values(cues).map(c=>c[0]),...Object.values(warnings),
    ...Object.values(cast).map(c=>c[0]),...scenery.flat(),...scores.map(c=>c[0]),
    'door','boat','cheer3','rain','ratchet',...materials]);
  const expected=[];
  for(const name of takes){
    if(materials.includes(name))for(let i=1;i<=4;i++)expected.push(name+i+'.ogg');
    else expected.push(name+'.ogg');
  }
  assert.deepEqual(files.sort(),expected.sort());
  const rows=text('SOUNDS.md').split('\n');
  let total=0;
  for(const file of files){
    const path='sounds/'+file;
    const row=rows.find(line=>line.startsWith('| ['+file+']('+path+')'));
    assert.ok(row,file);
    for(const source of row.split('<br>')){
      assert.match(source,/https:\/\/github\.com\/.*\/blob\/[a-f0-9]{40}\//);
      assert.match(source,/\[CC0\]\(https:/);
    }
    total+=statSync(new URL(path,here)).size;
  }
  assert.ok(total<=3000000);
});

test('a lock plays the next note, trouble suspends replies, the door plays the complete phrase once',()=>{
  for(const [map,[lead,,notes]] of scores.entries()){
    const s=state(),heard=[],part=score((...args)=>heard.push(args));
    part.reset(map,0);part.joint(s.origin);part.joint(s.origin);
    assert.deepEqual(heard.map(c=>c[3]),notes.slice(0,2).map(n=>2**((n-64)/12)));
    s.arrived=2;
    part.update(s,12,true);part.update(s,25,true);
    assert.equal(heard.length,2);
    part.update(s,26,false);part.update(s,26.2,false);
    assert.equal(heard.length,4);
    heard.length=0;s.phase='open';
    for(let i=0;i<720;i++)part.update(s,26.3+i/72,false);
    const melody=heard.filter(c=>c[1]===s.track.exit.start);
    assert.ok(melody.every(c=>c[0]===lead));
    assert.deepEqual(melody.map(c=>c[3]),notes.map(n=>2**((n-64)/12)));
  }
});

// Model scheduling and ownership only. Measurements in SOUNDS.md use Chromium.
function fixture(){
  const started=[],panners=[];
  const param=()=>({value:0,setValueAtTime(){},setTargetAtTime(){}});
  const node=()=>({connect(){},disconnect(){this.gone=true}});
  const ctx={currentTime:0,createWaveShaper:node,
    createGain:()=>({...node(),gain:param()}),
    createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
    createPanner(){
      const pan={...node(),positionX:param(),positionY:param(),positionZ:param()};
      panners.push(pan);return pan;
    },
    createBufferSource:()=>({...node(),playbackRate:param(),
      start(at){this.at=at;started.push(this)},stop(){this.stopped=true}}),
    async decodeAudioData(bytes){
      const id=new Uint8Array(bytes)[0];
      if(!id)throw Error('bad file');
      return {id,duration:1};
    }};
  const assets=Object.fromEntries(files.map((f,i)=>[f,'data:audio/ogg,%'+(i+1).toString(16).padStart(2,'0')]));
  const bus=audio(()=>({ctx,master:node()}),assets);
  return {bus,ctx,started,panners};
}

test('alternating takes, head-relative position, 16 voices including delayed notes and complete shutdown',async()=>{
  const {bus,ctx,started,panners}=fixture(),s=state(),head=new Group(),root=new Group(),p=V(.4,0,0);
  await bus.ready;bus.open();bus.update(s,root,head);
  for(let i=0;i<16;i++){
    ctx.currentTime+=2;
    bus.play('step',p,'red');
    if(i)assert.notEqual(started.at(-1).buffer.id,started.at(-2).buffer.id);
  }
  head.position.x=.6;head.updateMatrixWorld();bus.update(s,root,head);
  assert.ok(Math.abs(panners[0].positionX.value+.2)<1e-6);
  ctx.currentTime+=2;
  const before=started.length;
  for(const name of Object.keys(cues))if(!['click','snap','cheer'].includes(name))bus.play(name,p,name==='visitor'?3:'red');
  bus.play('click',p);bus.play('cheer',p);bus.play('snap',p);
  assert.equal(started.length-before,16);
  assert.ok(started.some(src=>src.at>ctx.currentTime));
  bus.dispose();bus.dispose();bus.play('click',p);bus.update(s,root,head);
  assert.equal(started.length-before,16);
  assert.ok(started.every(src=>src.gone));
  assert.ok(started.slice(before).every(src=>src.stopped));
  assert.ok(panners.every(pan=>pan.gone));
});

test('a corrupt take cannot silence its family or revive a closed game',async()=>{
  const {ctx,started}=fixture();
  for(const cancel of [true,false]){
    const a=audio(()=>({ctx,master:{}}),{'wood1.ogg':'data:,%00','wood2.ogg':'data:,x'});
    a.open();if(cancel)a.dispose();
    await a.ready;a.update(state(),new Group(),null);a.play('step',V());
    assert.equal(started.length,cancel?0:1);a.dispose();
  }
});

test('each warning starts at its source, once per incident, even after a change of view',async()=>{
  const {bus,ctx,started,panners}=fixture(),s=state(),root=new Group(),head=new Group();
  await bus.ready;bus.open();bus.update(s,root,head);
  root.position.x=.12;root.updateMatrixWorld();
  for(const [kind,key] of Object.entries(warnings)){
    const p=V(.24,.65,.41);
    s.trouble={kind,mode:'wait',p,dir:1};
    bus.update(s,root,head);
    ctx.currentTime+=4;
    const before=started.length;
    s.trouble.mode='warn';
    bus.update(s,root,head);bus.update(s,root,head);
    assert.equal(started.length,before+1,kind);
    const file=files[started.at(-1).buffer.id-1];
    assert.ok(file.startsWith(key),file);
    const x=kind==='wind'?s.layout.x-.74:p.x;
    assert.ok(Math.abs(panners[0].positionX.value-x-.12)<1e-6,kind);
  }
  bus.dispose();
});

// Exercise the same Vite glob, decoder, panners and limiter as the lazy game.
test('Chromium renders a full spatial mix without clipping and silence after disposal',async t=>{
  const {chromium}=await import('playwright');
  const {existsSync}=await import('node:fs');
  const executablePath=[chromium.executablePath(),'/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
  if(!executablePath)return t.skip('Chromium is unavailable');
  const {build}=await import('vite');
  const {fileURLToPath}=await import('node:url');
  const entry=fileURLToPath(new URL('audio.js',here));
  const bundle=await build({configFile:false,logLevel:'error',build:{
    write:false,lib:{entry,name:'spore',formats:['iife']},
  }});
  const browser=await chromium.launch({executablePath});
  try{
    const page=await browser.newPage();
    await page.addScriptTag({content:bundle[0].output[0].code});
    const result=await page.evaluate(async names=>{
      const p={x:.1,y:0,z:-.4};
      const ctx=new OfflineAudioContext(2,96000,48000);
      const make=ctx.createBufferSource.bind(ctx),decode=ctx.decodeAudioData.bind(ctx);
      let decoded=0,voices=0;
      ctx.createBufferSource=()=>{
        const src=make(),start=src.start.bind(src);
        src.start=time=>{voices++;start(time)};
        return src;
      };
      ctx.decodeAudioData=async bytes=>{const b=await decode(bytes);decoded++;return b};
      const bus=window.spore.audio(()=>({ctx,master:ctx.destination}));
      await bus.ready;bus.open();
      bus.update({world:{map:0,light:{}},ship:{},track:{exit:{start:p},row:[]},folk:[],arrived:0});
      for(const name of names)if(!['click','snap','cheer'].includes(name))bus.play(name,p,name==='visitor'?1:'red');
      bus.play('click',p);bus.play('snap',p);bus.play('cheer',p);
      const pause=ctx.suspend(.12),render=ctx.startRendering();
      await pause;bus.dispose();bus.play('cheer',p);await ctx.resume();
      const mix=await render;
      let peak=0,tail=0;
      for(let c=0;c<2;c++){
        const x=mix.getChannelData(c);
        for(let i=0;i<x.length;i++){
          peak=Math.max(peak,Math.abs(x[i]));
          if(i>9600)tail=Math.max(tail,Math.abs(x[i]));
        }
      }
      return {decoded,voices,peak,tail};
    },Object.keys(cues));
    assert.equal(result.decoded,files.length);
    assert.equal(result.voices,16);
    assert.ok(result.peak>.01&&result.peak<.55);
    assert.equal(result.tail,0);
  }finally{await browser.close()}
});
