// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'étape « Transmission » de la fiche POI :
// la communication écrite due, ses destinataires, la lettre et son envoi (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi.js`.
import {
  arg, attr, esc, icones, memoriserDefilement, messageDe, rampApi, rampEtat, rampToast, rt,
} from './partage';
import type { AutoritePoi, CommunicationPoi, EcartPoi, FicheEnCours } from './etat';
import {
  rampPoiFil, rampPoiVue,
} from './poi-entete';
import {
  rampPoiDate, rampPoiMotifRenvoi, rampPoiQuand, rampPoiVueSaisie, rampPoiVueValidation,
} from './poi-etapes';
import {
  rampOuvrirPoi, rampPoiFige, rampVoletPoi,
} from './poi-fiche';
import {
  rampChargerPoi, rampPoiCtx,
} from './poi-liste';
import {
  rampPoiPieces,
} from './poi-pieces';

// ── Étape « Transmission » ──
// Les constats de catégorie 2 ou 3 appellent une communication écrite : à
// l'exploitant, qui doit produire ses actions correctives, et à l'autorité qui
// le surveille. Les deux lettres sont préparées ici, dans l'esprit des modèles
// du programme SAFA, puis envoyées depuis l'application.

export const RAMP_POI_CIBLES_ENVOI = [
  { cle: 'exploitant', titre: 'Communication à l’exploitant' },
  { cle: 'autorite', titre: 'Communication à l’autorité de surveillance' },
];

// La communication écrite est due dès que la fiche porte une classe 2 ou 3.
export const rampPoiCommunicationRequise = (): boolean =>
  /^(2|3)/.test((rampEtat().poiEnCours || {}).classe_action || '');

// L'autorité de l'État de l'exploitant, telle que le sous-menu Pays la connaît.
export function rampPoiAutorite(): AutoritePoi | null {
  const e = (rampEtat().poiEnCours || {}).entete || {};
  const liste = rampPoiCtx().autorites || [];
  return liste.find((a) => a.pays === e.etat_exploitant)
    || liste.find((a) => a.pays === e.etat_inspection) || null;
}

// Modèles de lettre, repris des communications écrites du programme SAFA et
// remis dans le contexte du dispositif régional.
export function rampPoiLettre(cible: string): string {
  const p = rampEtat().poiEnCours || {};
  const e = p.entete || {};
  const ctx = rampPoiCtx();
  const action = ctx.actions.find((a) => a.code === p.classe_action);
  const constats = Object.entries(p.items || {})
    .filter(([, i]) => i.ecart && i.ecart.categorie)
    .sort((a, b) => a[0].localeCompare(b[0]));
  const cat = (code: unknown): unknown => (ctx.categories.find((c) => c.code === code) || {}).label || code;
  const item = (code: unknown): unknown => (ctx.items.find((i) => i.code === code) || {}).label || code;
  const releve = constats.map(([code, i]) => { const ec = i.ecart as EcartPoi; return (
    `• ${code} — ${item(code)} (${cat(ec.categorie)})${ec.suivi
            ? ` — ${ec.suivi}` : ''}\n  ${ec.description}`); }).join('\n');
  const vol = [e.route_depuis, e.route_vers].filter(Boolean).join(' → ');
  const identification = [
    `Référence de l’inspection : ${p.reference || '—'}`,
    `Date et lieu : ${rampPoiDate(e.date)} — ${e.place || e.etat_inspection || '—'}`,
    `Exploitant : ${e.exploitant || '—'}${e.aoc ? ` (CTA ${e.aoc})` : ''}`,
    `Aéronef : ${e.aeronef || '—'} immatriculé ${e.immatriculation || '—'}`,
    vol ? `Vol : ${vol}${e.vol_depuis || e.vol_vers ? ` (${e.vol_depuis || e.vol_vers})` : ''}` : '',
  ].filter(Boolean).join('\n');

  if (cible === 'exploitant') {
    return [
      'Madame, Monsieur,',
      '',
      'Votre aéronef a fait l’objet d’une inspection sur aire de trafic conduite dans le cadre '
        + 'du programme régional d’inspections des aéronefs étrangers (SAFA/SANA) de l’UEMOA.',
      '',
      identification,
      '',
      `Classe d’action retenue : ${action ? `${action.code} — ${action.label}` : '—'}.`,
      '',
      constats.length ? `Les constats suivants ont été relevés :\n${releve}` : 'Aucun écart n’a été relevé.',
      '',
      'Pour les constats de catégorie 2 et 3, nous vous demandons de nous communiquer les actions '
        + 'correctives engagées ou prévues, ainsi que les preuves de leur mise en œuvre, afin de '
        + 'prévenir la réapparition de ces écarts. Nous vous invitons à adresser copie de ces '
        + 'éléments à l’autorité chargée de la surveillance de votre exploitation.',
      '',
      'Nous vous remercions de votre coopération en matière de sécurité du transport aérien et vous '
        + 'informons que d’autres inspections pourront être conduites lorsque vos aéronefs se '
        + 'poseront sur le territoire des États participant au programme.',
      '',
      'Veuillez agréer, Madame, Monsieur, l’expression de nos salutations distinguées.',
    ].join('\n');
  }
  return [
    'Madame, Monsieur,',
    '',
    'Un aéronef exploité par un opérateur placé sous votre surveillance a fait l’objet d’une '
      + 'inspection sur aire de trafic dans le cadre du programme régional d’inspections des '
      + 'aéronefs étrangers (SAFA/SANA) de l’UEMOA.',
    '',
    identification,
    '',
    `Classe d’action retenue : ${action ? `${action.code} — ${action.label}` : '—'}.`,
    '',
    constats.length ? `Constats relevés :\n${releve}` : 'Aucun écart n’a été relevé.',
    '',
    'L’exploitant a été invité à produire les preuves des actions correctives engagées. Compte tenu '
      + 'de la nature, du nombre ou de la répétition des constats, nous souhaiterions recevoir '
      + 'votre confirmation que ces actions correctives vous donnent satisfaction. Les éléments du '
      + 'rapport d’inspection peuvent également être utiles à vos propres activités de surveillance.',
    '',
    'Nous vous remercions de votre coopération en matière de sécurité du transport aérien.',
    '',
    'Veuillez agréer, Madame, Monsieur, l’expression de nos salutations distinguées.',
  ].join('\n');
}

export function rampPoiObjet(cible: string): string {
  const p = rampEtat().poiEnCours || {};
  const e = p.entete || {};
  return `Inspection sur aire de trafic ${p.reference || ''} — ${e.exploitant || ''}`
    + `${e.immatriculation ? ` (${e.immatriculation})` : ''}`
    + `${cible === 'autorite' ? ' — communication à l’autorité de surveillance' : ''}`;
}

// Le volet de la Transmission s'ouvre à la demande : fermé par défaut, l'étape
// tient à l'écran et l'on déplie ce qu'on vient traiter. Le commentaire disait
// « les trois volets » — les deux autres sont devenus des encarts d'envoi, sans
// bandeau repliable, et il restait seul à les annoncer (n° 5.f.36).
export const rampPoiVoletOuvert = (cle: string): boolean => !!rampEtat().poiVoletsTransmission[cle];

export function rampPoiBasculerVolet(cle: string): void {
  rampEtat().poiVoletsTransmission[cle] = !rampEtat().poiVoletsTransmission[cle];
  const zone = document.getElementById('rampPoiVue');
  if (!zone) { rampVoletPoi(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPoiVueTransmission();
  rendreDefilement();
}

// Entête cliquable d'un volet : intitulé, mention d'état, chevron.
// `action` : un bouton posé sur le bandeau, qui n'ouvre ni ne ferme le volet.
export const rampPoiVoletEntete = (cle: string, titre: string, mention: string, action?: string): string => `
    <div class="ramp-poi-volet-bandeau">
        <button class="ramp-card-entete ramp-poi-volet-entete" type="button"
                aria-expanded="${rampPoiVoletOuvert(cle)}"
                onclick="rampPoiBasculerVolet(${arg(cle)})">
            <span class="ramp-extension${rampPoiVoletOuvert(cle) ? ' ouvert' : ''}">${icones().chevronBas}</span>
            <span style="flex:1;">${esc(titre)}</span>
            ${mention ? `<span class="ramp-poi-envoi-etat">${mention}</span>` : ''}
        </button>
        ${action || ''}
    </div>`;

export function rampPoiEnvoiHtml(cible: string, titre: string): string {
  const p = rampEtat().poiEnCours || {};
  const faits = (p.communications || []).filter((c) => c.cible === cible);
  const dernier = faits[faits.length - 1] as CommunicationPoi;
  // Une notification partie ne se réécrit pas : la lettre reste lisible, mais
  // en l'état où elle a été envoyée. Une lettre consignée après un échec
  // d'envoi, elle, se corrige et se renvoie — sinon la fiche resterait bloquée
  // sur une panne de messagerie.
  const parties = faits.filter((c) => c.envoye);
  const modifiable = rampEtat().poi.peutSaisir && p.statut === 'validee' && !parties.length;
  const autorite = cible === 'autorite' ? rampPoiAutorite() : null;
  const destinataire = dernier ? dernier.destinataire
    : (autorite ? (autorite.emails || []).join(', ') : '');

  // La mention d'envoi se lit sous le bandeau : les deux bandeaux gardent
  // ainsi le même gabarit, et l'expéditeur y est nommé, pas identifié.
  const mention = faits.length
    ? `${dernier.envoye ? 'Envoyée' : 'Consignée'} ${esc(
            rampPoiQuand(dernier.envoye_le, dernier.envoye_par_nom || dernier.envoye_par))}${
            dernier.envoye ? '' : ' — courriel non parti'}`
    : '';

  return `
    <div class="ramp-card ramp-card-bandeau ramp-poi-envoi">
        <div class="ramp-card-entete ramp-poi-volet-entete ramp-poi-envoi-titre">
            <span style="flex:1;">${esc(titre)}</span>
        </div>
        ${mention ? `<p class="ramp-poi-envoi-mention">${mention}</p>` : ''}
        <div class="ramp-poi-envoi-corps">
            <div class="ramp-poi-grille ramp-poi-grille-4">
                <div class="ramp-champ" style="grid-column: 1 / -1;">
                    <label>Destinataire</label>
                    <input class="ramp-input" id="rampEnvoi_${cible}_dest" ${modifiable ? '' : 'disabled'}
                           placeholder="adresse@exemple.org" value="${attr(destinataire)}">
                </div>
                <div class="ramp-champ" style="grid-column: span 2;">
                    <label>Copie (Cc)</label>
                    <input class="ramp-input" id="rampEnvoi_${cible}_cc" ${modifiable ? '' : 'disabled'}
                           value="${attr(dernier ? dernier.copie : '')}">
                </div>
                <div class="ramp-champ" style="grid-column: span 2;">
                    <label>${rt('copie_cachee')}</label>
                    <input class="ramp-input" id="rampEnvoi_${cible}_cci" ${modifiable ? '' : 'disabled'}
                           value="${attr(dernier ? dernier.copie_cachee : '')}">
                </div>
            </div>
            <div class="ramp-champ">
                <label>${rt('com_c_objet')}</label>
                <input class="ramp-input" id="rampEnvoi_${cible}_objet" ${modifiable ? '' : 'disabled'}
                       value="${attr(dernier ? dernier.objet : rampPoiObjet(cible))}">
            </div>
            <div class="ramp-champ">
                <label>Message</label>
                <textarea class="ramp-input ramp-poi-lettre" rows="12" id="rampEnvoi_${cible}_msg"
                          ${modifiable ? '' : 'disabled'}>${esc(dernier ? dernier.message : rampPoiLettre(cible))}</textarea>
            </div>
            <div class="ramp-actions-bar" style="margin:0;">
                <span style="flex:1;"></span>
                <button class="btn btn-outline btn-sm" ${modifiable ? '' : 'disabled'}
                        onclick="rampPoiReinitialiserLettre(${arg(cible)})">
                    ${rt('retablir_modele')}</button>
                <button class="btn btn-primary btn-sm" ${modifiable ? '' : 'disabled'}
                        title="${attr(modifiable ? '' : 'Notification déjà envoyée')}"
                        onclick="rampEnvoyerCommunication(${arg(cible)})">
                    Envoyer</button>
            </div>
            ${faits.length > 1 ? `<p class="ramp-sous-titre" style="margin:.5rem 0 0;">
                ${faits.length} envois consignés.</p>` : ''}
        </div>
    </div>`;
}

export function rampPoiReinitialiserLettre(cible: string): void {
  const objet = document.getElementById(`rampEnvoi_${cible}_objet`) as HTMLInputElement | null;
  const msg = document.getElementById(`rampEnvoi_${cible}_msg`) as HTMLTextAreaElement | null;
  if (objet) objet.value = rampPoiObjet(cible);
  if (msg) msg.value = rampPoiLettre(cible);
}

export async function rampEnvoyerCommunication(cible: string): Promise<void> {
  const p = rampEtat().poiEnCours as FicheEnCours;
  const v = (suffixe: string): string => ((document.getElementById(`rampEnvoi_${cible}_${suffixe}`) || {}) as HTMLInputElement).value || '';
  try {
    const r = await rampApi(`/poi/${p.id}/communiquer`, {
      method: 'POST',
      body: JSON.stringify({
        cible,
        destinataire: v('dest'), copie: v('cc'), copie_cachee: v('cci'),
        objet: v('objet'), message: v('msg'),
      }),
    }) as { envoye?: unknown; erreur?: string; transmise?: unknown };
    const dejaTransmise = !!p.transmis_le;
    await rampChargerPoi();
    await rampOuvrirPoi(p.id);
    rampToast(r.envoye ? rt('m_communication_envoyee')
      : rt('m_communication_consignee') + (r.erreur ? ` : ${r.erreur}` : ''),
      r.envoye ? 'success' : 'warning');
    // Les deux communications parties, la fiche est transmise d'elle-même.
    if (r.transmise && !dejaTransmise) {
      setTimeout(() => rampToast(rt('communications_parties')), 1200);
    }
  } catch (e) { rampToast(messageDe(e) || rt('m_envoi_impossible'), 'error'); }
}


export function rampPoiVueTransmission(): string {
  const p = rampEtat().poiEnCours || {};
  const requise = rampPoiCommunicationRequise();
  const faites = new Set((p.communications || []).map((c) => c.cible));
  // L'autorité qui surveille l'exploitant se lit ici, avec le reste de ce
  // qu'il faut savoir sur la transmission, et non dans la lettre.
  const autorite = rampPoiAutorite();

  return `
    <div class="ramp-card ramp-card-bandeau">
        ${rampPoiVoletEntete('etat', 'Informations sur la Transmission',
            p.transmis_le ? 'Transmise' : (requise && !faites.has('exploitant')
                ? 'Communication écrite requise' : 'En attente'))}
        ${rampPoiVoletOuvert('etat') ? `<div class="ramp-poi-envoi-corps">
            ${autorite ? `<p class="ramp-sous-titre" style="margin:0 0 .4rem;">
                Autorité de surveillance : ${esc(autorite.aac || autorite.pays)}${autorite.site
                    ? ` · ${esc(autorite.site)}` : ''}</p>` : ''}
            <p class="ramp-sous-titre" style="margin:0 0 .4rem;">
                ${p.transmis_le
                    ? `Transmise ${esc(rampPoiQuand(p.transmis_le, p.transmis_par_nom || p.transmis_par))}${
                        p.transmis_a ? ` — ${esc(p.transmis_a)}` : ''}. Les pièces jointes sont figées.`
                    : 'La fiche sera transmise d’elle-même une fois les deux communications parties ; '
                      + 'les pièces jointes restent modifiables jusque-là.'}
            </p>
            ${requise ? `<p class="ramp-note ${faites.has('exploitant') ? '' : 'ramp-note-renvoi'}">
                Classe d’action ${esc(p.classe_action)} : les constats de catégorie 2 ou 3 appellent une
                communication écrite à l’exploitant — et, s’il y a lieu, à l’autorité qui le surveille.
                ${faites.has('exploitant') ? 'La communication à l’exploitant a été faite.'
                    : 'Elle conditionne la transmission de la fiche.'}
            </p>` : `<p class="ramp-sous-titre" style="margin:0;">
                Classe d’action ${esc(p.classe_action || '—')} : aucune communication écrite n’est exigée ;
                elle reste possible.</p>`}
        </div>` : ''}
    </div>
    <div class="ramp-poi-envois-rangee">
        ${RAMP_POI_CIBLES_ENVOI.map((c) => rampPoiEnvoiHtml(c.cle, c.titre)).join('')}
    </div>
    <div id="rampPoiPieces">${rampPoiPieces()}</div>`;
}

export function rampRenderPoiFiche(): string {
  const p = rampEtat().poiEnCours as FicheEnCours;
  const valide = p.statut === 'validee';
  const vue = rampPoiVue();

  // Haut de page fixe : on garde sous les yeux l'avancement du circuit et
  // l'identité de la fiche en parcourant les cinquante-quatre items.
  // Le retour et les repères de la fiche vivent dans l'entête du volet ; le
  // corps s'ouvre sur le fil d'avancement, qui reste collé en haut.
  const haut = `<div class="ramp-poi-haut">${rampPoiFil()}</div>`;

  const corps = vue === 'validation' ? rampPoiVueValidation()
    : (vue === 'transmission' ? rampPoiVueTransmission() : rampPoiVueSaisie());

  // Barre inférieure : l'enregistrement du brouillon s'y tient, à droite.
  const bas = rampPoiFige() ? '' : `
    <div class="ramp-poi-bas">
        <span class="ramp-sous-titre">
            La soumission passe la fiche au valideur ; la validation inscrit l’inspection
            et ses écarts aux états du module.
        </span>
        <span style="flex:1;"></span>
        <button class="btn btn-primary btn-sm" onclick="rampEnregistrerPoi()">${rt('enregistrer')}</button>
    </div>`;

  return `${haut}
    ${p.renvoye_le && p.statut === 'brouillon' && vue === 'soumission' ? rampPoiMotifRenvoi() : ''}
    ${!rampEtat().poi.peutSaisir && !valide && vue === 'soumission'
        ? '<p class="ramp-note">' + rt('consultation_seule') + '</p>' : ''}
    <div id="rampPoiVue">${corps}</div>
    ${bas}`;
}
