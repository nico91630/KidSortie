// KidSorties — collecte de l'agenda Évasion FM.
// Extraction limitée aux fiches datées et localisées précisément dans les communes proches.
// Une publication d'actualité n'est jamais assimilée à la date d'un événement.
import fs from 'node:fs/promises';
import {familyRelevant} from './family-filter.mjs';
import {isNoelFamilyEvent} from './noel-theme.mjs';

const root='https://www.evasionfm.com', now=Date.now();
const towns={
 'bretigny sur orge':[48.611,2.305], 'arpajon':[48.5902,2.2476], 'la norville':[48.5853,2.2616],
 'breuillet':[48.564,2.175], 'ballancourt sur essonne':[48.524,2.385], 'saint germain les arpajon':[48.5946,2.2558],
 'saint michel sur orge':[48.6367,2.3203], 'sainte genevieve des bois':[48.636,2.326],
 'longpont sur orge':[48.6425,2.2929], 'ollainville':[48.590,2.220], 'egly':[48.580,2.222],
 'marolles en hurepoix':[48.562,2.299], 'leuville sur orge':[48.613,2.266],
 'la ville du bois':[48.658,2.266], 'montlhery':[48.637,2.273], 'lardy':[48.52,2.27],
 'mennecy':[48.565,2.435], 'morsang sur orge':[48.661,2.352], 'ris orangis':[48.651,2.414],
 'saint vrain':[48.54,2.33], 'etampes':[48.435,2.163], 'etrechy':[48.495,2.191],
 'marcoussis':[48.64,2.229], 'chilly mazarin':[48.703,2.315], 'le plessis pate':[48.613,2.329],
 'cheptainville':[48.550,2.271], 'vert le grand':[48.573,2.360], 'boissy sous saint yon':[48.554,2.211],
 'saint cheron':[48.552,2.124], 'dourdan':[48.528,2.01], 'saint fargeau ponthierry':[48.536,2.545]
};
const norm=s=>String(s||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const clean=s=>String(s||'').replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&rsquo;/g,'’').replace(/&eacute;/g,'é').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/\s+/g,' ').trim();
const month={janvier:0,fevrier:1,mars:2,avril:3,mai:4,juin:5,juillet:6,aout:7,septembre:8,octobre:9,novembre:10,decembre:11};
const km=(a,b)=>{const p=Math.PI/180,x=Math.sin((a-48.611)*p/2)**2+Math.cos(a*p)*Math.cos(48.611*p)*Math.sin((b-2.305)*p/2)**2;return 12742*Math.asin(Math.sqrt(x))};
async function get(url){const r=await fetch(url,{headers:{'User-Agent':'KidSorties/1.0 (metadata indexing, source links)'},signal:AbortSignal.timeout(16000)});if(!r.ok)throw Error('HTTP '+r.status);return r.text()}
function links(html){
 const found=new Set();
 for(const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)){
  try{
   const u=new URL(m[1],root);
   if(u.hostname!=='www.evasionfm.com'||u.pathname.startsWith('/evenements')||u.pathname.split('/').filter(Boolean).length!==1)continue;
   if(/\/(?:page-category|podcasts|actualites|frequences|replay|plan-du-site|deposez)/.test(u.pathname))continue;
   found.add(u.href.split('#')[0].split('?')[0]);
  }catch{}
 }
 return [...found];
}
function extractDate(plain){
 const m=plain.match(/\bDate\s+du\s+(\d{1,2})\s+([a-zéû]+)\s+(20\d{2})\s+[aà]\s+(\d{1,2})h(\d{2})?/i);
 if(!m)return null;
 const mm=month[norm(m[2])];if(mm==null)return null;
 const start=new Date(Date.UTC(+m[3],mm,+m[1],Number(m[4])-1,+m[5]||0));
 if(start.getUTCDate()!==+m[1]||start.getTime()<now-86400000||start.getTime()>now+100*86400000)return null;
 return start.toISOString();
}
function extractCity(plain){
 const m=plain.match(/\bLieu\s+(.{0,180}?)\s+Organisateur\b/i);
 if(!m)return null;
 const location=norm(m[1]);
 for(const [name,coords] of Object.entries(towns))if(location.includes(name))return {city:name.split(' ').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '),lat:coords[0],lon:coords[1]};
 return null;
}
function parse(html,url){
 const title=clean((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)||[])[1]);
 const page=clean(html);
 if(!title||!page.includes('Organisateur')||!page.includes('Lieu'))return null;
 const cut=page.indexOf('Date');
 const description=page.slice(Math.max(0,page.indexOf(title)+title.length),cut>0?cut:1200).slice(0,800);
 const family=familyRelevant({title,description})||isNoelFamilyEvent({title,description});
 if(!family)return null;
 const start=extractDate(page);
 const location=extractCity(page);
 if(!start||!location||km(location.lat,location.lon)>40)return null;
 const category=/spectacle|th[eé][aâ]tre|cirque|conte|marionnette/i.test(title)?'Spectacle':/atelier|jeu|ferme|patinoire|animation/i.test(title)?'Loisir':'Événement';
 return {title,start,end:start,...location,locationApprox:true,category,familyVerified:true,christmas:isNoelFamilyEvent({title,description}),minAge:null,maxAge:null,price:null,description:description.slice(0,350),image:null,source:'Évasion FM',url};
}
try{
 const found=new Set([
  'https://www.evasionfm.com/marche-de-noel-382',
  'https://www.evasionfm.com/marche-de-noel-de-marcoussis',
  'https://www.evasionfm.com/village-de-noel-playmobil',
  'https://www.evasionfm.com/festivillage-de-noel-du-12-au-13-decembre'
 ]);
 let listings=0;
 for(const p of ['/evenements/1','/evenements/2','/evenements/3','/evenements/4','/evenements/5']){
  try{const html=await get(root+p);listings++;for(const u of links(html))found.add(u)}catch(e){console.warn('Évasion liste '+p+': '+e.message)}
 }
 const all=[];let checked=0;
 const candidates=[...found].slice(0,160);
 for(let i=0;i<candidates.length;i+=4)await Promise.all(candidates.slice(i,i+4).map(async url=>{
  try{const e=parse(await get(url),url);checked++;if(e)all.push(e)}catch(err){console.warn('Évasion fiche '+url+': '+err.message)}
 }));
 if(!checked)throw Error('aucune fiche accessible');
 const events=[...new Map(all.map(e=>[norm(e.title)+'|'+e.start.slice(0,10)+'|'+norm(e.city),e])).values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
 // Les fiches historiques ne doivent pas effacer un fichier riche si le site change son HTML.
 if(events.length===0)throw Error('aucune fiche future vérifiable');
 await fs.mkdir('data',{recursive:true});
 await fs.writeFile('data/evasion.json',JSON.stringify({updatedAt:new Date().toISOString(),source:'Agenda Évasion FM',events},null,2)+'\n');
 console.log('Évasion: '+listings+' pages agendas, '+checked+' fiches, '+events.length+' sorties locales');
}catch(e){console.warn('Évasion: '+e.message+' ; catalogue précédent préservé')}
