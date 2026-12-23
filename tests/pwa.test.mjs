import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('service worker caches only offline page, never meal or API data',async()=>{
 const handlers={};const cached=[];let networkFailure=false;
 const context={self:{addEventListener:(name,handler)=>{handlers[name]=handler},clients:{claim:async()=>{}}},caches:{open:async()=>({add:async path=>cached.push(path)}),keys:async()=>[],match:async path=>path==='/offline.html'?'offline':null},fetch:async()=>{if(networkFailure)throw Error('offline');return 'online'},Response:{error:()=>null}};
 vm.runInNewContext(await readFile(new URL('../public/sw.js',import.meta.url),'utf8'),context);
 let installed;handlers.install({waitUntil:p=>{installed=p}});await installed;assert.deepEqual(cached,['/offline.html']);
 let response;handlers.fetch({request:{method:'GET',mode:'navigate'},respondWith:p=>{response=p}});assert.equal(await response,'online');
 networkFailure=true;handlers.fetch({request:{method:'GET',mode:'navigate'},respondWith:p=>{response=p}});assert.equal(await response,'offline');
 let intercepted=false;handlers.fetch({request:{method:'GET',mode:'cors'},respondWith:()=>{intercepted=true}});handlers.fetch({request:{method:'POST',mode:'navigate'},respondWith:()=>{intercepted=true}});assert.equal(intercepted,false);
});

test('PWA, Apple and tab icons have matching public files and declared pixel sizes', async()=>{
  const {moduleUrl}=await import('./ts-module.mjs');
  const {default:manifest}=await import(await moduleUrl('../app/manifest.ts'));
  const {brandIcon,tabIcon,touchIcon}=await import(await moduleUrl('../lib/app-icons.ts'));
  const asset=src=>readFile(new URL('../public'+src,import.meta.url));
  const {icons,theme_color,background_color,display}=manifest();
  assert.equal(display,'standalone');
  assert.equal(theme_color,'#FFF0BC');
  assert.equal(background_color,theme_color);
  assert.deepEqual(icons.map(i=>[i.sizes,i.purpose]),[['192x192','any'],['512x512','any'],['512x512','maskable']]);
  assert.match((await asset(brandIcon)).toString(),/viewBox="0 0 128 128"/);
  for (const icon of [...icons,{src:touchIcon,sizes:'180x180'},{src:tabIcon,sizes:'32x32'}]) {
    const png=await asset(icon.src);
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
    assert.equal(new URL(icon.src,import.meta.url).search,new URL(brandIcon,import.meta.url).search);
  }
});
