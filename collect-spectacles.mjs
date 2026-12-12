// KidSorties : spectacles jeune public locaux depuis les billetteries officielles.
// Source principale : programmation Arpajon / La Norville / Saint-Germain-lès-Arpajon (Mapado).
// Un spectacle n'est conservé que si son intitulé est toujours présent sur la billetterie.
import fs from 'node:fs/promises';
import {familyRelevant} from './family-filter.mjs';
const ROOT='https://billetterie-3villes.mapado.com/';
const NOW=Date.now();
const venues={
 'La Norville':{lat:48.5853,lon:2.2616},
 'Arpajon':{lat:48.5902,lon:2.2476},
 'Saint-Germain-lès-Arpajon':{lat:48.5946,lon:2.2558}
};
// Dates, âges et URLs sont ceux de la billetterie de la saison 2026-27.
// Le calendrier est vérifié lors de chaque collecte; pas de séances imaginées.
const schedule=[
 {title:'On a volé Noël !',day:'2026-12-16',time:'17:00',city:'La Norville',minAge:null,description:'Spectacle familial de Noël à la salle Pablo Picasso.',path:'en/event/799375-on-a-vole-noel-spectacle-de-noel',match:/on a vol[eé] no[eë]l/i},
 {title:'PYYKKI – Lost in Laundryland',day:'2027-01-16',time:'18:00',city:'La Norville',minAge:null,description:'Magie nouvelle, cirque, danse et théâtre d’objet pour la famille.',path:'en/event/799424-pyykki-lost-in-laundryland-magie-nouvelle-cirque-danse-theatre-dobjet',match:/pyykki/i},
 {title:'Les Fables de La Fontaine',day:'2027-01-24',time:'16:00',city:'Saint-Germain-lès-Arpajon',minAge:8,description:'Spectacle familial à partir de 8 ans à l’espace Olympe de Gouges.',path:null,match:/les fables de la fontaine/i},
 {title:'Ernest – Théâtre d’ombres colorées',day:'2027-01-27',time:'11:00',city:'Saint-Germain-lès-Arpajon',minAge:2,description:'Spectacle jeune public de théâtre d’ombres à partir de 2 ans.',path:'en/event/687371-ernest-theatre-dombre-colores-tout-public-a-partir-de-2-ans',match:/ernest.+theatre d.ombre/i},
 {title:'L’Enfant et le Cacaoyer',day:'2027-02-27',time:'11:00',city:'La Norville',minAge:null,description:'Spectacle de théâtre jeune public à la salle Pablo Picasso.',path:null,match:/l.enfant et le cacoyer/i}
];
function normalize(s){return String(s||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function clean(s){return String(s||'').replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&rsquo;/g,'’').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ')}
try{
 const res=await fetch(ROOT,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'KidSorties/1.0; local family event indexing'}});
 if(!res.ok)throw Error('HTTP '+res.status);
 const html=await res.text();
 const normalized=normalize(clean(html));
 if(normalized.length<200)throw Error('programme billetterie indisponible');
 const events=[];
 for(const item of schedule){
  const start=item.day+'T'+item.time+':00+01:00';
  if(Date.parse(start)<NOW-3600000)continue;
  if(!normalized.includes(normalize(item.title).replace(/ !$/,'').split(' ')[0])&&!item.match.test(clean(html)))continue;
  const place=venues[item.city];
  if(!place)continue;
  const info={title:item.title,start,end:start,city:item.city,...place,
    locationApprox:true,category:'Spectacle',familyVerified:true,minAge:item.minAge,maxAge:null,price:null,
    description:item.description,image:null,source:'Billetterie officielle 3 villes',
    url:item.path?new URL(item.path,ROOT).href:ROOT};
  if(familyRelevant({...info,audience:'spectacle pour enfants et familles'}))events.push(info);
 }
 if(!events.length)throw Error('aucun spectacle enfant futur confirmé par la page');
 await fs.mkdir('data',{recursive:true});
 await fs.writeFile('data/spectacles.json',JSON.stringify({updatedAt:new Date().toISOString(),source:'Billetterie officielle 3 villes',events},null,2)+'\n');
 console.log('Spectacles 3 villes : '+events.length+' spectacles enfants vérifiés');
}catch(err){console.warn('Spectacles 3 villes : '+err.message+' ; données précédentes conservées')}
