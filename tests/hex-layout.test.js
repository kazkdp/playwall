import test from 'node:test';
import assert from 'node:assert/strict';
import { hexLayout, pickGameCells, hexRadius, homeCell } from '../src/wall/hex-layout.js';
const sizes=[[1.1,.66],[.6,.4],[2.8,1.8],[1.6,.9]];
for(const [w,h] of sizes) test(`honeycomb ${w}x${h} stays inside the wall and has room for seven games in a flower`,()=>{
  const {cells,radius}=hexLayout(w,h);
  assert.ok(cells.length>=3);
  for(const c of cells){assert.ok(Math.abs(c.x)+Math.sqrt(3)*radius/2<=w/2+1e-9);assert.ok(Math.abs(c.y)+radius<=h/2+1e-9);}
  const games=pickGameCells(cells,7);
  assert.equal(games.length,7);assert.equal(new Set(games).size,7);
  const [mid,...ring]=games;
  for(const c of ring)assert.ok(Math.hypot(c.x-mid.x,c.y-mid.y)<=Math.sqrt(3)*radius*1.01,'every game hex touches the middle one');
});
test('hexes do not overlap',()=>{
  const {cells,radius}=hexLayout(1.6,.9);
  for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++)
    assert.ok(Math.hypot(cells[i].x-cells[j].x,cells[i].y-cells[j].y)>=Math.sqrt(3)*radius-1e-9);
});
test('hex size grows with the wall but stays touchable',()=>{
  assert.ok(hexRadius(.6,.4)>=.055);assert.ok(hexRadius(2.8,1.8)<=.12);
});
test('home hex sits below the wall, outside the play area, centred',()=>{
  for(const [w,h] of sizes){const r=hexRadius(w,h),c=homeCell(w,h,r);
    assert.equal(c.x,0);assert.ok(c.y+c.r<=-h/2);assert.ok(c.r>=.055);}
});
