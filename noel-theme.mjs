// Détection des sorties de Noël destinées aux enfants, sans assimiler tout marché commercial à une sortie familiale.
export const normNoel=s=>String(s??'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const holiday=/\b(noel|pere noel|mere noel|lutins?|rennes?|traineau|avent|calendrier de l avent|village de noel|christmas|illumination[s]? de noel)\b/;
const activities=/\b(manege[s]?|carrousel|petit train|patinoire|atelier[s]?|spectacle[s]?|conte[s]?|animation[s]?|parade[s]?|defile[s]?|maquillage|rencontre[s]?|photo[s]?|jeux?|chasse au tresor|visite[s]?|ferme|animaux|balade[s]?|lutins?|pere noel|mere noel|enfants?|famill(?:e|es|ial)|petits?)\b/;
const excluded=/\b(vente privee|vente de sapins|collecte|don du sang|recrutement|promotion commerciale|repas associatif|conference|messe|culte)\b/;
export function isNoelFamilyEvent(e){
 const title=normNoel(e.title),desc=normNoel([e.description,e.tags,e.keywords].filter(Boolean).join(' '));
 if(!title||excluded.test(title))return false;
 if(!holiday.test(title+' '+desc))return false;
 if(/marche de noel|marche artisanal|foire de noel/.test(title)){
  // Exiger une vraie animation familiale, pas seulement la présence de stands.
  return activities.test(desc)||/pere noel|manege|patinoire|village de noel/.test(title);
 }
 return activities.test(title)||activities.test(desc);
}
