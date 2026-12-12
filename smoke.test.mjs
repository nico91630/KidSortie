import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
test('page HTML and browser JavaScript parse',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const match=html.match(/<script>([\s\S]*?)<\/script>/);
 assert.ok(match,'Missing inline application script');
 assert.doesNotThrow(()=>new vm.Script(match[1]));
 for(const feature of ['mapPanel','home-tiles','favCount','preferencesDialog','profileSave','loadMore','manifest.webmanifest','serviceWorker','event-core.mjs'])assert.ok(html.includes(feature),'Missing '+feature);
});
test('manifest and PWA resources present',()=>{
 const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.start_url,'/KidSortie/');
 assert.ok(manifest.icons.length);
 for(const path of ['sw.js','icons/kidsorties.svg','event-core.mjs'])assert.ok(fs.statSync(path).size>100);
});

test('Essonne nature and family catalogue is geolocated and public',()=>{
 const catalogue=JSON.parse(fs.readFileSync('data/places.json','utf8'));
 assert.ok(catalogue.places.length>=20);
 const keys=new Set();
 for(const place of catalogue.places){
  assert.ok(place.id&&!keys.has(place.id),'Duplicate or missing place id');
  keys.add(place.id);
  assert.equal(place.kind,'place');
  assert.ok(Number.isFinite(place.lat)&&Number.isFinite(place.lon));
  assert.ok(place.url.startsWith('https://'));
  assert.ok(place.title&&place.description&&place.category);
 }
});

test('KidSorties 6.0 includes functional profile and mobile navigation',()=>{
 const html=fs.readFileSync('index.html','utf8');
 for(const id of ['profileOpen','profileSave','profileRadius','profileFree','preferencesDialog','showsChip','christmasChip','freshness']){
  assert.ok(html.includes('id="'+id+'"'),'Missing '+id);
 }
 assert.ok(html.includes('data-tab="map"'),'Missing mobile map navigation');
 assert.ok(html.includes('touchstart')&&html.includes('touchend'),'Missing touch gestures');
 assert.ok(html.includes('formatEventDate'),'Missing event date presentation');
});
