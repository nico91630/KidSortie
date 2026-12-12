// KidSorties : source hyperlocale Essonne (médiathèques, mairies, offices de tourisme).
// Les dates et liens des événements confirmés proviennent des publications des organisateurs.
// Coordonnées des centres-villes approximatives, jamais présentées comme adresse précise.
import fs from 'node:fs/promises';
import {familyRelevant} from './family-filter.mjs';
import {isNoelFamilyEvent} from './noel-theme.mjs';

const NOW=Date.now();
const towns={
 'bretigny sur orge':{name:'Brétigny-sur-Orge',lat:48.611,lon:2.305},
 'arpajon':{name:'Arpajon',lat:48.5902,lon:2.2476},
 'la norville':{name:'La Norville',lat:48.5853,lon:2.2616},
 'saint germain les arpajon':{name:'Saint-Germain-lès-Arpajon',lat:48.5946,lon:2.2558},
 'saint michel sur orge':{name:'Saint-Michel-sur-Orge',lat:48.63671,lon:2.320303},
 'leuville sur orge':{name:'Leuville-sur-Orge',lat:48.613,lon:2.266},
 'breuillet':{name:'Breuillet',lat:48.564,lon:2.175},
 'ollainville':{name:'Ollainville',lat:48.590,lon:2.220},
 'egly':{name:'Égly',lat:48.580,lon:2.222},
 'marolles en hurepoix':{name:'Marolles-en-Hurepoix',lat:48.562,lon:2.299},
 'longpont sur orge':{name:'Longpont-sur-Orge',lat:48.6425,lon:2.2929},
 'fleury merogis':{name:'Fleury-Mérogis',lat:48.6294,lon:2.3638},
 'sainte genevieve des bois':{name:'Sainte-Geneviève-des-Bois',lat:48.636,lon:2.326},
 'saint genevieve des bois':{name:'Sainte-Geneviève-des-Bois',lat:48.636,lon:2.326}
};
const townKeys=Object.keys(towns).sort((a,b)=>b.length-a.length);
const norm=x=>String(x||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const decode=x=>String(x||'').replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&eacute;/gi,'é').replace(/&rsquo;/gi,'’').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/\s+/g,' ').trim();
const month={janvier:0,fevrier:1,mars:2,avril:3,mai:4,juin:5,juillet:6,aout:7,septembre:8,octobre:9,novembre:10,decembre:11};
function dateOf(d,m,y,hour=11,minute=0){const mm=month[norm(m)];if(mm==null)return null;const t=new Date(Date.UTC(+y,mm,+d,hour,minute));if(t.getUTCDate()!==+d)return null;return t.toISOString()}
function parseDate(text){
 const results=[];
 const re=/(\d{1,2})\s+(janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[eé]cembre)\s+(20\d{2})(?:\s*(?:de|a|à)\s*(\d{1,2})\s*h\s*(\d{2})?)?/gi;
 for(const m of text.matchAll(re)){
  const iso=dateOf(m[1],m[2],m[3],m[4]!=null?Number(m[4])-1:11,m[5]?Number(m[5]):0);
  if(iso&&Date.parse(iso)>=NOW-86400000&&Date.parse(iso)<NOW+90*86400000)results.push({iso,dateOnly:m[4]==null});
 }
 // Dates sous la forme « 12 et 13 décembre 2026 » : deux journées, heure inconnue.
 const range=/(\d{1,2})\s+et\s+(\d{1,2})\s+(janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[eé]cembre)\s+(20\d{2})/gi;
 for(const m of text.matchAll(range)){
  for(const d of [m[1],m[2]]){const iso=dateOf(d,m[3],m[4]);if(iso&&Date.parse(iso)>=NOW-86400000)results.push({iso,dateOnly:true})}
 }
 const span=/du\s+(\d{1,2})\s+au\s+(\d{1,2})\s+(janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[eé]cembre)\s+(20\d{2})/gi;
 for(const m of text.matchAll(span)){
  for(let d=+m[1];d<=+m[2]&&d<+m[1]+35;d++){const iso=dateOf(d,m[3],m[4]);if(iso&&Date.parse(iso)>=NOW-86400000)results.push({iso,dateOnly:true})}
 }
 return [...new Map(results.map(x=>[x.iso,x])).values()].sort((a,b)=>a.iso.localeCompare(b.iso)).slice(0,35)
}
function townOf(text){const n=norm(text);const k=townKeys.find(x=>n.includes(x));return k?towns[k]:null}
const trusted=[
 {title:"Festi'Village de Noël",city:"La Norville",start:"2026-12-12T10:00:00+01:00",end:"2026-12-13T16:30:00+01:00",dateOnly:true,description:"Jeux pour enfants, ateliers créatifs, spectacles, manèges et rencontre avec le Père Noël.",url:"https://www.lanorville91.fr/agenda/festivillage-de-noel/",source:"Ville de La Norville"},
 {title:"Marché de Noël d'Arpajon",city:"Arpajon",start:"2026-12-12T10:00:00+01:00",end:"2026-12-13T18:00:00+01:00",description:"Marché de Noël et animations place du Marché. Samedi 10h-19h et dimanche 10h-18h.",url:"https://www.arpajon91.fr/278-1557/fiche/marche-de-noel-et-patinoire.htm",source:"Ville d'Arpajon"},
 {title:"3 p'tites notes",city:"Brétigny-sur-Orge",start:"2026-12-12T11:00:00+01:00",end:"2026-12-12T11:30:00+01:00",description:"Éveil musical pour les 0 à 5 ans à la médiathèque Marguerite Duras, sur réservation.",url:"https://mediatheques.coeuressonne.fr/agenda/agenda-et-programme/lecture/3-ptites-notes-12",source:"Médiathèques Cœur d'Essonne",minAge:0,maxAge:5},
 {title:"Modu'Laz Noël",city:"Longpont-sur-Orge",start:"2026-12-12T14:00:00+01:00",end:"2026-12-12T16:00:00+01:00",description:"Atelier pour fabriquer une décoration de Noël à la découpeuse laser, dès 8 ans. Entrée libre.",url:"https://mediatheques.coeuressonne.fr/agenda/agenda-et-programme/atelier/modulaz-noel",source:"Médiathèques Cœur d'Essonne",minAge:8},
 {title:"Tapis de lecture au salon Lire et Jouer",city:"Brétigny-sur-Orge",start:"2026-12-12T14:00:00+01:00",end:"2026-12-12T18:00:00+01:00",description:"Lecture, albums, comptines et jeux de doigts pour les enfants de 0 à 5 ans. Entrée libre.",url:"https://mediatheques.coeuressonne.fr/agenda/agenda-et-programme/lecture/tapis-de-lecture-au-salon-lire-et-jouer",source:"Médiathèques Cœur d'Essonne",minAge:0,maxAge:5},
 {title:"Théâtre : On a volé Noël !",city:"La Norville",start:"2026-12-16T17:00:00+01:00",end:"2026-12-16T18:00:00+01:00",description:"Un spectacle féerique pour enfants à la salle Pablo Picasso : magie, rires et poésie.",url:"https://www.lanorville91.fr/agenda/theatre-on-a-vole-noel/",source:"Ville de La Norville"},
 {title:"Patinoire de Noël d'Arpajon",city:"Arpajon",start:"2026-12-16T11:00:00+01:00",end:"2026-12-31T20:00:00+01:00",dateOnly:true,description:"Patinoire synthétique place du Marché du 16 au 31 décembre. Tarif annoncé : 3 € pour 20 minutes, patins inclus. Vérifier les horaires.",url:"https://www.arpajon91.fr/278-1557/fiche/marche-de-noel-et-patinoire.htm",source:"Ville d'Arpajon",price:3}
];
function wrap(x){
 const t=townOf(x.city);if(!t)return null;
 return {...x,lat:t.lat,lon:t.lon,locationApprox:true,category:/spectacle|théâtre|marionnette|conte/i.test(x.title)?'Spectacle':/lecture|histoire|atelier|patinoire|éveil|musical|notes/i.test(x.title)?'Loisir':'Événement',familyVerified:true,christmas:isNoelFamilyEvent(x),minAge:x.minAge??null,maxAge:x.maxAge??null,price:x.price??null,image:null}
}
const urls=[
 'https://mediatheques.coeuressonne.fr/agenda/agenda-et-programme',
 'https://mediatheques.coeuressonne.fr/agenda/agenda-et-programme/lecture?filter_audience=4',
 'https://mediatheques.coeuressonne.fr/agenda/agenda-et-programme/atelier',
 'https://www.lanorville91.fr/loisirs/agenda/'
];
async function fetchPage(url){const res=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'KidSorties/1.0; family outings index'}});if(!res.ok)throw Error('HTTP '+res.status);return res.text()}
function links(html,root){
 const links=new Set();
 for(const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)){
  try{
   const u=new URL(m[1],root);
   if(u.hostname==='mediatheques.coeuressonne.fr'&&u.pathname.startsWith('/agenda/agenda-et-programme/')&&/\/(lecture|atelier|spectacle|animation|jeux?)\//.test(u.pathname))links.add(u.href.split('#')[0]);
   if(u.hostname==='www.lanorville91.fr'&&u.pathname.startsWith('/agenda/')&&/noel|enfant|atelier|fete/.test(u.pathname))links.add(u.href.split('#')[0]);
  }catch{}
 }
 return [...links]
}
const out=trusted.filter(x=>Date.parse(x.end||x.start)>=NOW).map(wrap).filter(Boolean);
let checked=0;
try{
 const candidates=new Set();
 for(const url of urls)try{const html=await fetchPage(url);for(const l of links(html,url))candidates.add(l)}catch(e){console.warn('Liste '+url+' '+e.message)}
 for(const url of [...candidates].slice(0,90)){
  try{
   const html=await fetchPage(url);checked++;
   const title=decode((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)||[])[1])||decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]).split('|')[0];
   const body=decode(html);
   const city=townOf([title,decode((html.match(/<meta[^>]*name=[\"']description[\"'][^>]*content=[\"']([^\"']+)/i)||[])[1])].join(' '));
   const snippet=body.slice(0,550);
   if(!city||!familyRelevant({title,description:snippet}))continue;
   const bodyDates=parseDate(body.slice(0,2600));
   for(const date of bodyDates){
    const value=wrap({title,start:date.iso,end:date.iso,city:city.name,dateOnly:date.dateOnly,description:snippet.slice(0,280),url,source:'Agenda local Cœur d’Essonne'});
    if(value)out.push(value);
   }
  }catch(e){console.warn('Fiche '+url+' '+e.message)}
 }
}catch(e){console.warn('Collecte locale '+e.message)}
const unique=[...new Map(out.map(e=>[norm(e.title)+'|'+norm(e.city)+'|'+e.start.slice(0,10),e])).values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
await fs.mkdir('data',{recursive:true});
await fs.writeFile('data/local.json',JSON.stringify({updatedAt:new Date().toISOString(),source:'Agendas locaux et événements vérifiés',events:unique},null,2)+'\n');
console.log('Hyperlocal : '+checked+' fiches lues ; '+unique.length+' activités datées publiées');
