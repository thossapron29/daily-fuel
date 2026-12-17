import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const css=await readFile(new URL('../app/style.css',import.meta.url),'utf8');
const colors=Object.fromEntries([...css.matchAll(/--([a-z-]+):\s*(#[\da-f]{6});/gi)].map(([,name,hex])=>[name,hex]));

function luminance(hex) {
  const [r,g,b]=hex.slice(1).match(/../g).map(part=>{
    const c=parseInt(part,16)/255;
    return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;
  });
  return 0.2126*r+0.7152*g+0.0722*b;
}

function check(foreground,background,minimum) {
  const a=luminance(colors[foreground]),b=luminance(colors[background]);
  const ratio=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
  assert.ok(ratio>=minimum,`${foreground} on ${background} has contrast ${ratio.toFixed(2)}`);
}

test('primary controls and text stay readable across warm and cool surfaces',()=>{
  for(const surface of ['canvas','paper','butter-soft','butter-wash','blue-soft']){
    for(const text of ['ink','muted','primary']) check(text,surface,4.5);
  }
  check('ink','butter',4.5);
  check('butter-ink','butter-soft',4.5);
  for(const bar of ['primary','carbs','fat']) check(bar,'track',3);
});
