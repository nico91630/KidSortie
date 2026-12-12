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

test('la carte a un repli fonctionnel si les cartes externes échouent',()=>{
 const html=fs.readFileSync('index.html','utf8');
 for(const fragment of ['function mapFallback(list,message)','function renderMap(list)','mapFallback(list,','cdnjs.cloudflare.com/ajax/libs/leaflet','cdn.jsdelivr.net/npm/leaflet','tile.openstreetmap.org'])assert.ok(html.includes(fragment),'Carte sans '+fragment);
});
test('Nature inclut les lieux et sorties de plein air',()=>{
 const html=fs.readFileSync('index.html','utf8');
 for(const fragment of ['function filteredNature()','function renderNature(list)','const outdoors=[','...upcoming,...permanent','id="natureChip"'])assert.ok(html.includes(fragment),'Nature sans '+fragment);
});
test('le logo et icône PWA portent la nouvelle identité',()=>{
 const logo=fs.readFileSync('icons/kidsorties-logo.svg','utf8');
 const icon=fs.readFileSync('icons/kidsorties.svg','utf8');
 const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 assert.ok(logo.includes('Billet jaune souriant'));
 assert.ok(icon.includes('ticket jaune souriant'));
 assert.ok(manifest.icons.some(i=>i.src.includes('kidsorties.svg?v=4')));
});
