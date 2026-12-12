import { familyRelevant } from './family-filter.mjs';
import fs from 'node:fs/promises';

const configuredIds = (process.env.OPENAGENDA_AGENDAS || '').split(',').map(s => s.trim()).filter(Boolean);
// Agenda public vérifié : animations Île-de-France Nature (OpenAgenda UID 68165804).
const ids = new Set([...configuredIds, '68165804']);
const key = process.env.OPENAGENDA_API_KEY || '';
const center = [48.611, 2.305]; // Brétigny-sur-Orge
const now = Date.now();
const maximumPages = 3;
const count = { received: 0, withoutCoordinates: 0, outsideRadius: 0, withoutTitle: 0, withoutTiming: 0, past: 0, notFamily: 0, retained: 0 };
const kilometers = (lat, lon) => {
  const p = Math.PI / 180;
  const a = Math.sin((lat - center[0]) * p / 2) ** 2 + Math.cos(lat * p) * Math.cos(center[0] * p) * Math.sin((lon - center[1]) * p / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};
const localized = val => typeof val === 'string' ? val : (val?.fr || val?.en || Object.values(val || {})[0] || '');
if (!key) {
  console.error('Configuration incomplète : OPENAGENDA_API_KEY et OPENAGENDA_AGENDAS sont nécessaires.');
  process.exit(1);
}
// Discover local public agendas automatically using the existing API key.
const searches = [
 'Brétigny-sur-Orge','La Norville','Arpajon','Saint-Germain-lès-Arpajon','Leuville-sur-Orge',
 'Marolles-en-Hurepoix','Saint-Michel-sur-Orge','Sainte-Geneviève-des-Bois','Longpont-sur-Orge',
 'Morsang-sur-Orge','Breuillet','Ollainville','Égly','Le Plessis-Pâté','Leudeville',
 'Vert-le-Grand','Lardy','Cheptainville','Ballancourt-sur-Essonne','Mennecy',
 'Montlhéry','Marcoussis','Épinay-sur-Orge','La Ville-du-Bois','Ris-Orangis',
 'Corbeil-Essonnes','Évry-Courcouronnes','Massy','Palaiseau','Dourdan','Étampes',
 'Essonne tourisme','Cœur d’Essonne','Val d’Essonne','Paris-Saclay',
 'médiathèques Essonne','spectacles jeune public Essonne','agenda des petits curieux',
 'fêtes foraines Essonne','fêtes de village Essonne','animations enfants Essonne',
 'spectacles familles Essonne','théâtre jeune public Essonne','ateliers parents enfants Essonne',
 'fermes pédagogiques Essonne','sorties nature enfants Essonne','animations forêt Essonne',
 'Le Plan Ris-Orangis','Saison Culturelle Val d’Yerres Val de Seine',
 'saison culturelle Marcoussis','festival enfance Essonne','Maison de l environnement Essonne',
 'chasses au trésor Essonne','musées jeune public Essonne','médiathèque Arpajon',
 'musee ateliers enfants Essonne','Ile-de-France Nature',
 'Noël Essonne','marché de Noël Essonne','village de Noël Essonne',
 'père Noël Essonne','spectacle de Noël jeune public','atelier Noël enfants Essonne',
 'illuminations Noël Essonne','patinoire Noël Essonne','parade de Noël Essonne',
 'vacances de Noël activités enfants Essonne'
];
let discovered = 0;
const agendaScores = new Map();
for (const term of searches) {
  try {
    const url = new URL('https://api.openagenda.com/v2/agendas');
    url.searchParams.set('key', key);
    url.searchParams.set('search', term);
    url.searchParams.set('size', '30');
    const response = await fetch(url, {signal: AbortSignal.timeout(20000)});
    if (!response.ok) throw Error('HTTP '+response.status);
    const body = await response.json();
    for (const agenda of body.agendas || []) if (agenda.uid) {
      const uid=String(agenda.uid);
      ids.add(uid); discovered++;
      const label=String([agenda.title?.fr||agenda.title,agenda.description?.fr||agenda.description].filter(Boolean).join(' ')).toLocaleLowerCase('fr');
      const local=/bretigny|arpajon|norville|coeur d.essonne|saint.michel|breuillet|ballancourt|mennecy|sainte.genevieve|essonne tourisme|mediatheque|petits curieux/i.test(label.normalize('NFD').replace(/[\u0300-\u036f]/g,''));
      agendaScores.set(uid,(agendaScores.get(uid)||0)+(local?5:1));
    }
    console.log('Recherche '+term+' : '+(body.agendas || []).length+' agendas trouvés');
  } catch (e) { console.warn('Découverte '+term+' : '+e.message); }
}
console.log('Agendas distincts à explorer : '+ids.size+' ('+discovered+' résultats de recherche)');
const collected = [];
let success = 0;
const ordered=[...ids].sort((a,b)=>(configuredIds.includes(b)||b==='68165804'?100:0)+(agendaScores.get(b)||0)-(configuredIds.includes(a)||a==='68165804'?100:0)-(agendaScores.get(a)||0));
for (const id of ordered.slice(0, 120)) {
  console.log('--- Agenda ' + id + ' ---');
  const startReceived = count.received;
  try {
    let cursor = null;
    for (let page = 0; page < maximumPages; page++) {
      const url = new URL('https://api.openagenda.com/v2/agendas/' + encodeURIComponent(id) + '/events');
      url.searchParams.set('key', key);
      url.searchParams.set('size', '100');
      if (cursor) for (const value of cursor) url.searchParams.append('after[]', String(value));
      url.searchParams.set('detailed', '1');
      url.searchParams.append('relative[]', 'current');
      url.searchParams.append('relative[]', 'upcoming');
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw Error('OpenAgenda HTTP ' + res.status);
      const body = await res.json();
      const events = body.events || [];
      console.log('Page ' + (page + 1) + ' : ' + events.length + ' événements reçus / total annoncé ' + (body.total ?? 'inconnu'));
      count.received += events.length;
      for (const event of events) {
        const place = event.location || {};
        const lat = Number(place.latitude ?? place.coordinates?.latitude ?? (Array.isArray(place.coordinates) ? place.coordinates[1] : NaN));
        const lon = Number(place.longitude ?? place.coordinates?.longitude ?? (Array.isArray(place.coordinates) ? place.coordinates[0] : NaN));
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) { count.withoutCoordinates++; continue; }
        if (kilometers(lat, lon) > 40) { count.outsideRadius++; continue; }
        const title = localized(event.title);
        if (!title) { count.withoutTitle++; continue; }
        const timings = event.timings || [];
        if (!timings.length) { count.withoutTiming++; continue; }
        const description = localized(event.description) + ' ' + localized(event.longDescription);
        const keywords = Array.isArray(event.keywords) ? event.keywords.join(' ') : localized(event.keywords);
        const test = (title + ' ' + description + ' ' + keywords).toLocaleLowerCase('fr');
        const normalizedTitle=title.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
        if (/preinscription|inscriptions? ouvertes?|sejours? (?:hiver|printemps|ete)|sont en ligne|recrutement|appel a candidatures|votez pour|webinaire|conference|formation professionnelle|don du sang/.test(normalizedTitle)) {count.notFamily++;continue;}
        const child = familyRelevant({title, description, keywords, minAge: event.age?.min ?? null});
        if (!child) { count.notFamily++; continue; }
        const category = /spectacle|théâtre|cirque|concert|marionnette|magie/.test(test) ? 'Spectacle' : /atelier|parc|jeu|loisir/.test(test) ? 'Loisir' : /musée|exposition|visite/.test(test) ? 'Découverte' : 'Événement';
        for (const time of timings) {
          const start = time.begin || time.start;
          const end = time.end || start;
          if (!start || !Number.isFinite(Date.parse(start))) { count.withoutTiming++; continue; }
          if (Date.parse(end) < now) { count.past++; continue; }
          collected.push({
            title, start, end, city: place.city || 'Essonne', lat, lon, category, familyVerified: true,
            minAge: event.age?.min ?? null, maxAge: event.age?.max ?? null,
            price: null,
            description: String(description || '').replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 1400),
            image: (()=>{const im=event.image;const v=typeof im==='string'?im:(im?.base||im?.url||'');return /^https?:\/\//.test(v)&&!v.endsWith('/main/')?v:null})(),
            source: 'OpenAgenda · agenda ' + id,
            url: event.canonicalUrl || 'https://openagenda.com/fr/agendas/' + encodeURIComponent(id) + '/events/' + encodeURIComponent(event.uid)
          });
          count.retained++;
        }
      }
      cursor = Array.isArray(body.after) && body.after.length ? body.after : null;
      if (!cursor || !events.length) break;
    }
    success++;
  } catch (error) { console.error('Erreur agenda ' + id + ' : ' + error.message); }
  console.log('Agenda ' + id + ' : ' + (count.received - startReceived) + ' événements lus');
}
console.log('Bilan détaillé : ' + JSON.stringify(count));
if (!success || count.received === 0) {
  console.error('Aucun événement reçu des sources : conservation du fichier existant.');
  process.exit(0);
}
const fresh = collected.filter(e => Date.parse(e.end || e.start) >= now);
const unique = [...new Map(fresh.map(e => [(e.title + '|' + e.start + '|' + e.city).toLocaleLowerCase('fr'), e])).values()].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
await fs.mkdir('data', { recursive: true });
await fs.writeFile('data/events.json', JSON.stringify({ updatedAt: new Date().toISOString(), events: unique }, null, 2) + '\n');
console.log(unique.length + ' sorties publiées. Anciennes entrées non présentes dans la collecte retirées.');
