import test from 'node:test';
import assert from 'node:assert/strict';
import {pinchActive,activeSources,controllerDown} from '../src/wall/setup-input.js';
test('physical pinch hysteresis avoids release flicker',()=>{assert.equal(pinchActive(.02,false),true);assert.equal(pinchActive(.03,true),true);assert.equal(pinchActive(.03,false),false);assert.equal(pinchActive(.04,true),false);assert.equal(pinchActive(NaN,true),false);});
test('tracked-only hands are considered and primary duplicates replaced',()=>{const left={handedness:'left',hand:{}},old={handedness:'right',hand:{}},right={handedness:'right',hand:{}};assert.deepEqual(activeSources({trackedSources:[left,old],inputSources:[right]},null),[left,right]);});
test('controller trigger or grip can drive setup',()=>{assert.ok(controllerDown({gamepad:{buttons:[{pressed:false},{value:.7}]}}));assert.equal(controllerDown({}),false);});
