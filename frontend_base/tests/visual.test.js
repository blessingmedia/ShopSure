import test from 'node:test';
import assert from 'node:assert/strict';
import {describePixels,rankVisualMatches} from '../src/services/visualFeatures.js';
function picture(color){const data=new Uint8ClampedArray(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,inside=x>7&&x<25&&y>4&&y<28;data.set([...(inside?color:[250,248,240]),255],i)}return describePixels(data,32,32)}
test('visual features genuinely change rankings for different images',()=>{const red=picture([180,25,30]),blue=picture([20,40,190]);const entries=[{id:'red',descriptor:red},{id:'blue',descriptor:blue}];assert.equal(rankVisualMatches(red,entries)[0].id,'red');assert.equal(rankVisualMatches(blue,entries)[0].id,'blue')});
test('plain images produce no match rather than featured fallback products',()=>{const white=new Uint8ClampedArray(32*32*4).fill(255);assert.deepEqual(rankVisualMatches(describePixels(white,32,32),[{id:'red',descriptor:picture([180,25,30])}]),[])});
