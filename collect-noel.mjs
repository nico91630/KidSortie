// KidSorties : collecte saisonnière Noël via pages publiques Essonne Tourisme.
// Un événement est affiché seulement si date, ville et caractère familial sont identifiables.
// Jamais de date inventée, aucune réutilisation d'images sans droit.
import fs from 'node:fs/promises';
import { isNoelFamilyEvent, normNoel } from './noel-theme.mjs';

const ROOT='https://www.essonnetourisme.com';
const listings=[
 '/agenda/',
 '/agenda/marches-foires-salons/',
 '/agenda/distractions-loisirs/',
 '/agenda/initiations-decouvertes/',
 '/les-petites-histoires/marches-de-noel-essonne/'
];
const keyPages=[
 '/p/festi-village-de-noel/','/p/marche-de-noel-marcoussis/',
 '/p/marche-de-noel-2026/','/p/le-marche-de-noel-de-lime-andre-coudrier/',
 '/p/les-vacances-de-noel-a-la-ferme/','/p/la-magie-de-noel-a-linas/'
];
const center=[48.611,2.305],now=Date.now();
const distance=(lat,lon)=>{const p=Math.PI/180,a=Math.sin((lat-center[0])*p/2)**2+Math.cos(lat*p)*Math.cos(center[0]*p)*Math.sin((lon-center[1])*p/2)**2;return 12742*Math.asin(Math.sqrt(a))};
const month={janvier:0,fevrier:1,mars:2,avril:3,mai:4,juin:5,juillet:6,aout:7,septembre:8,octobre:9,novembre:10,decembre:11};
function plain(x){return String(x||'').replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&rsquo;/g,'’').replace(/&eacute;/g,'é').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim()}
async function get(path){const r=await fetch(new URL(path,ROOT),{signal:AbortSignal.timeout(18000),headers:{'User-Agent':'KidSorties/1.0; family outings index'}});if(!r.ok)throw Error('HTTP '+r.status);return r.text()}
function links(html){
 const found=new Set();
 for(const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)){
  try{const u=new URL(m[1],ROOT);if(u.host==='www.essonnetourisme.com'&&/^\/p\/[^/]+\/?$/.test(u.pathname)&&/noel|enfant|atelier|spectacle|ferme|marche|fete|village|patinoire|animation|illumination|p[eè]re/i.test(u.pathname))found.add(u.pathname)}catch{}
 }
 return [...found];
}
function structured(html){
 const events=[];
 for(const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{const obj=JSON.parse(m[1]);const visit=o=>{if(Array.isArray(o))o.forEach(visit);else if(o&&typeof o==='object'){if(o['@graph'])visit(o['@graph']);if([].concat(o['@type']||[]).some(t=>String(t).endsWith('Event')))events.push(o)}};visit(obj)}catch{}
 }
 return events;
}
function dates(text){
 const got=[];
 const re=/(\d{1,2})\s+(janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[eé]cembre)\s+(20\d{2})/gi;
 for(const m of text.matchAll(re)){
  const mm=month[normNoel(m[2])];const d=Number(m[1]),y=Number(m[3]);
  if(mm==null||d<1||d>31)continue;
  const dt=new Date(Date.UTC(y,mm,d,11));
  if(dt.getUTCMonth()===mm&&dt.getUTCDate()===d&&dt.getTime()>=now-86400000&&dt.getTime()<=now+65*86400000)got.push(dt.toISOString());
 }
 return [...new Set(got)];
}
function coords(html,thing){
 const geo=thing?.location?.geo||{};
 const lat=Number(geo.latitude),lon=Number(geo.longitude);
 if(geo.latitude!=null&&geo.longitude!=null&&Number.isFinite(lat)&&Number.isFinite(lon))return [lat,lon];
 const candidates=[
  /Latitude\s*:\s*(-?\d{1,2}\.\d+)\s*\/\s*Longitude\s*:\s*(-?\d{1,2}\.\d+)/i,
  /"latitude"\s*:\s*"?(-?\d{1,2}\.\d+)"?[\s\S]{0,100}?"longitude"\s*:\s*"?(-?\d{1,2}\.\d+)/i,
  /"lat"\s*:\s*(-?\d{1,2}\.\d+)[\s\S]{0,40}?"lng"\s*:\s*(-?\d{1,2}\.\d+)/i
 ];
 for(const re of candidates){const m=html.match(re);if(m)return [+m[1],+m[2]]}
 return null;
}
function eventFrom(html,path){
 const json=structured(html);
 const body=plain(html);
 const title=plain((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)||[])[1])||plain(json[0]?.name);
 const description=plain((html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)/i)||[])[1])||body.slice(0,600);
 if(!isNoelFamilyEvent({title,description:body.slice(0,1800)}))return [];
 const normalized=normNoel(title);
 if(/noel 2025|noel 2024|decembre 2025/.test(normalized))return [];
 const detectedCity=plain(json[0]?.location?.address?.addressLocality||'')||
   plain((html.match(/\b91\d{3}[\s,]+([A-ZÀ-Ü][A-Za-zÀ-ÿ' \-]{2,45})/i)||[])[1])||
   plain((html.match(/(?:commune|ville)\s*:\s*([^<\n]{3,45})/i)||[])[1]);
 const geo=coords(html,json[0]);
 if(!geo||!Number.isFinite(geo[0])||!Number.isFinite(geo[1])||distance(...geo)>40)return [];
 let occurrence=[];
 for(const e of json)if(e.startDate&&Number.isFinite(Date.parse(e.startDate))&&Date.parse(e.startDate)>=now-86400000)occurrence.push(String(e.startDate));
 // Privilégier la section « ouvertures » ; n'inférer aucune date de l'article.
 if(!occurrence.length){
   const opening=body.split(/Ouvertures|Dates et horaires|P[eé]riode d ouverture/i)[1]?.slice(0,950)||'';
   occurrence=dates(opening);
 }
 if(!occurrence.length)return [];
 const imageRaw=json[0]?.image;const image=typeof imageRaw==='string'&&imageRaw.startsWith('https://')?imageRaw:null;
 return occurrence.slice(0,15).map(start=>({
  title,start,end:start,city:detectedCity||'Essonne',lat:geo[0],lon:geo[1],
  category:/spectacle|concert|conte|theatre|marionnette/i.test(title)?'Spectacle':/atelier|activite|ferme/i.test(title)?'Loisir':'Événement',
  familyVerified:true,christmas:true,minAge:null,maxAge:null,price:null,
  description:description.slice(0,330),image,source:'Essonne Tourisme · Noël',
  url:new URL(path,ROOT).href
 }));
}
try{
 const found=new Set(keyPages),stats={listings:0,pages:0,events:0};
 for(const path of listings){
  try{const html=await get(path);stats.listings++;for(const p of links(html))found.add(p)}catch(err){console.warn('Liste '+path+': '+err.message)}
 }
 const events=[];
 const candidates=[...found].slice(0,160);
 for(let i=0;i<candidates.length;i+=4){
  await Promise.all(candidates.slice(i,i+4).map(async p=>{try{const html=await get(p);stats.pages++;events.push(...eventFrom(html,p))}catch(err){console.warn('Fiche '+p+': '+err.message)}}))
 }
 const unique=[...new Map(events.map(e=>[normNoel(e.title)+'|'+e.start+'|'+normNoel(e.city),e])).values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
 stats.events=unique.length;
 if(!stats.pages)throw Error('aucune fiche lisible');
 await fs.mkdir('data',{recursive:true});
 await fs.writeFile('data/noel.json',JSON.stringify({updatedAt:new Date().toISOString(),source:'Essonne Tourisme',events:unique},null,2)+'\n');
 console.log('Collecte Noël : '+JSON.stringify(stats));
}catch(error){console.warn('Collecte Noël : '+error.message+' ; données précédentes conservées')}
