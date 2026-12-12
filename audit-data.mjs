// Diagnostic sans dépendance de collecte : mesure la couverture réelle, pas le nombre de recherches lancées.
import fs from 'node:fs/promises';
import {familyRelevant} from './family-filter.mjs';
const names=['events','paris','essonne','familinparis','noel','local','evasion','spectacles'];
const now=Date.now();
const C=[48.611,2.305];
const distance=e=>{const lat=Number(e.lat),lon=Number(e.lon);if(!Number.isFinite(lat)||!Number.isFinite(lon))return Infinity;const p=Math.PI/180,a=Math.sin((lat-C[0])*p/2)**2+Math.cos(lat*p)*Math.cos(C[0]*p)*Math.sin((lon-C[1])*p/2)**2;return 12742*Math.asin(Math.sqrt(a))};
const source=[];
const joined=[];
for(const name of names){
 try{
  const o=JSON.parse(await fs.readFile('data/'+name+'.json','utf8')),raw=Array.isArray(o.events)?o.events:[];
  const valid=raw.filter(e=>e.title&&e.start&&Date.parse(e.end||e.start)>=now-3600000&&distance(e)<=40&&familyRelevant(e));
  source.push({name,read:raw.length,valid:valid.length,near10:valid.filter(e=>distance(e)<=10).length,near20:valid.filter(e=>distance(e)<=20).length,updatedAt:o.updatedAt||null});
  joined.push(...valid.map(e=>({...e,_source:name})));
 }catch(err){source.push({name,read:0,valid:0,near10:0,near20:0,updatedAt:null,error:'fichier absent ou incorrect'})}
}
const canon=s=>String(s||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const unique=[...new Map(joined.map(e=>[[canon(e.title),canon(e.city),String(e.start).slice(0,10)].join('|'),e])).values()];
const local=unique.filter(e=>distance(e)<=20),near=unique.filter(e=>distance(e)<=10);
const report={updatedAt:new Date().toISOString(),sources:source,summary:{validEvents:unique.length,near10:near.length,near20:local.length,between20And40:unique.length-local.length,near20Christmas:local.filter(e=>/noel|pere noel|lutins|patinoire/i.test(canon(e.title)+' '+canon(e.description))).length,near20Shows:local.filter(e=>e.category==='Spectacle').length}};
await fs.mkdir('data',{recursive:true});await fs.writeFile('data/quality.json',JSON.stringify(report,null,2)+'\n');
console.log('KidSorties couverture réelle :',JSON.stringify(report.summary));
for(const s of source)console.log(s.name,':',s.valid,'événements ;',s.near20,'dans 20 km');
