// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'en-tête de la fiche POI, le fil
// d'avancement de ses trois étapes, et la bande d'identification (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi.js`.
import {
  arg, attr, esc, estAdmin, estRegional, horodatage, icones, rampEtat, rt,
} from './partage';
import type { EntetePoi, FicheEnCours } from './etat';
import {
  rampPoiControles, rampPoiEcarts, rampPoiEtatImpose, rampPoiFige, rampVoletPoi,
} from './poi-fiche';
import {
  rampPoiCtx,
} from './poi-liste';

// ── L'en-tête de la fiche ──

export function rampPoiEntete(): string {
  const ctx = rampPoiCtx();
  const p = rampEtat().poiEnCours as FicheEnCours;
  const e = p.entete as EntetePoi;
  const fige = rampPoiFige();
  const d = fige ? 'disabled' : '';

  // Un astérisque marque ce que la validation exigera : sans ces cinq
  // champs, la fiche ne devient pas une inspection.
  const requis = (obligatoire?: boolean): string => (obligatoire ? ' <b class="ramp-requis">*</b>' : '');

  const champ = (cle: string, label: string, attrs?: string, o?: boolean): string => `
        <div class="ramp-champ">
            <label>${esc(label)}${requis(o)}</label>
            <input class="ramp-input" ${attrs || ''} ${d} value="${attr(e[cle] || '')}"
                   oninput="rampPoiChamp('${cle}', this.value)">
        </div>`;

  const liste = (cle: string, label: string, valeurs: string[], o?: boolean, vide?: string): string => `
        <div class="ramp-champ">
            <label>${esc(label)}${requis(o)}</label>
            <select class="ramp-select" ${d} onchange="rampPoiChamp('${cle}', this.value)">
                <option value="">${esc(vide || '— Choisir —')}</option>
                ${valeurs.map((v) => `<option value="${attr(v)}"
                    ${e[cle] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            </select>
        </div>`;

  // Liste déroulante ouverte : les valeurs viennent des paramètres, mais on
  // peut désigner ce qui n'y figure pas encore — un exploitant de passage
  // n'est pas toujours au fichier. « Autre… » découvre alors un champ libre.
  const listeOuverte = (cle: string, label: string, valeurs: string[], o?: boolean, placeholder?: string): string => {
    const valeur = e[cle] || '';
    const horsListe = !!valeur && !valeurs.includes(valeur);
    return `
        <div class="ramp-champ">
            <label>${esc(label)}${requis(o)}</label>
            <select class="ramp-select" ${d} onchange="rampPoiChampOuvert('${cle}', this.value)">
                <option value="">— Choisir —</option>
                ${valeurs.map((v) => `<option value="${attr(v)}"
                    ${valeur === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
                <option value="__autre__" ${horsListe ? 'selected' : ''}>${rt('autre_a_saisir')}</option>
            </select>
            ${horsListe || rampEtat().poiSaisieLibre[cle] ? `
            <input class="ramp-input" style="margin-top:.35rem;" ${d}
                   placeholder="${attr(placeholder || 'À saisir')}" value="${attr(valeur)}"
                   oninput="rampPoiChamp('${cle}', this.value)">` : ''}
        </div>`;
  };

  // L'État de l'instance se pose sur une fiche neuve, ou sur une fiche qui
  // n'en porte pas encore. Une fiche déjà renseignée garde le sien : la
  // rouvrir depuis un autre poste ne la déplace pas.
  const etatImpose = rampPoiEtatImpose();
  if (etatImpose && !fige && (!(rampEtat().poiEnCours || {}).id || !e.etat_inspection)) {
    e.etat_inspection = etatImpose;
  }

  // Les aéroports proposés suivent l'État d'inspection choisi : c'est là que
  // l'inspection a lieu. Sans État, la liste attend qu'on en choisisse un.
  const aeroports = (ctx.aeroports || [])
    .filter((a) => a.pays === e.etat_inspection)
    .map((a) => `${a.nom} (${a.code})`);

  // Une seule grille pour toute la section : les champs s'alignent alors
  // colonne par colonne, ce que des grilles séparées ne garantissaient pas.
  return `
    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">A</span>Identification</div>
        <div class="ramp-poi-grille ramp-poi-grille-4">
            ${champ('date', 'Date', 'type="date"', true)}
            ${champ('heure_debut', 'Heure de début', 'type="time"')}
            ${champ('heure_fin', 'Heure de fin', 'type="time"')}
            ${etatImpose
        ? `<div class="ramp-champ">
            <label>État d’inspection${requis(true)}</label>
            <!-- L'État vient de l'instance : il se lit, il ne se choisit pas.
                 Un champ désactivé n'est pas renvoyé par le formulaire, mais
                 la saisie vit dans l'état du module, non dans le DOM. -->
            <input class="ramp-input" disabled value="${attr(e.etat_inspection || etatImpose)}">
        </div>`
        : liste('etat_inspection', 'État d’inspection', ctx.etats_inspection, true)}

            ${liste('place', 'Lieu (aéroport)', aeroports, false,
                e.etat_inspection ? '— Choisir —' : '— Choisir d’abord l’État —')}
            ${liste('type_inspection', 'Type d’inspection', ctx.types_inspection)}
            ${listeOuverte('exploitant', 'Exploitant', ctx.exploitants, true, 'Exploitant non répertorié')}
            ${champ('aoc', 'N° de CTA (AOC)')}

            ${liste('etat_exploitant', 'État de l’exploitant', ctx.pays)}
            ${liste('type_exploitation', 'Type d’exploitation', ctx.types_exploitation)}
            ${champ('route_depuis', 'Provenance')}
            ${champ('vol_depuis', 'N° de vol (arrivée)')}

            ${champ('route_vers', 'Destination')}
            ${champ('vol_vers', 'N° de vol (départ)')}
            ${champ('affreteur', 'Affrété par (le cas échéant)')}
            ${liste('etat_affreteur', 'État de l’affréteur', ctx.pays)}

            <div class="ramp-champ">
                <label>Type d’aéronef${requis(true)}</label>
                <!-- Mille désignations : la liste déroulante sert quand on
                     connaît le code, la loupe quand on cherche par modèle. -->
                <div class="ramp-champ-avec-bouton">
                    <select class="ramp-select" ${d} onchange="rampPoiChamp('aeronef', this.value)">
                        <option value="">— Choisir —</option>
                        ${ctx.aeronefs.map((v) => `<option value="${attr(v)}"
                            ${e.aeronef === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
                    </select>
                    <button class="btn btn-outline btn-sm ramp-btn-icone" type="button" ${d}
                            title="${rt('rechercher_modele')}" aria-label="${rt('rechercher_modele')}"
                            onclick="rampOuvrirSelecteurAeronef()">${icones().search}</button>
                </div>
            </div>
            ${champ('immatriculation', 'Immatriculation', '', true)}
            ${champ('numero_construction', 'N° de construction')}
            ${liste('configuration', 'Configuration', ctx.configurations)}

            ${liste('etat_licences', 'État de délivrance des licences', ctx.pays)}
            ${liste('etat_licences_2', '2ᵉ État de délivrance', ctx.pays)}
            ${champ('autorite', 'Autorité compétente')}
        </div>
    </div>`;
}

// ── Fil d'avancement ──
// Trois étapes, comme le circuit des activités du module « Exécution de la
// Surveillance » : la fiche se remplit et se soumet, le valideur l'accepte ou
// la renvoie, puis elle part chez l'exploitant. Les boutons d'étape se tiennent
// au bout du fil, sur la même ligne.

export const RAMP_POI_ETAPES = (): { cle: string; label: string }[] => [
  { cle: 'soumission', label: rt('poi_etape_soumission') },
  { cle: 'validation', label: rt('poi_etape_validation') },
  { cle: 'transmission', label: rt('poi_etape_transmission') },
];

export const rampPoiEtape = (): string => {
  const p = rampEtat().poiEnCours || {};
  if (p.transmis_le) return 'transmise';
  if (p.statut === 'validee') return 'transmission';
  if (p.statut === 'soumis') return 'validation';
  return 'soumission';
};

export function rampPoiFil(): string {
  const p = rampEtat().poiEnCours || {};
  const etape = rampPoiEtape();
  const rang = ({ soumission: 0, validation: 1, transmission: 2, transmise: 3 } as Record<string, number>)[etape] as number;
  const renvoyee = !!p.renvoye_le && p.statut === 'brouillon';

  // Chaque étape est un bouton : on consulte ce qu'elle porte. Une étape que
  // le circuit n'a pas atteinte reste inerte — il n'y a rien à y voir.
  const vue = rampPoiVue();
  const atteint = rampPoiRangAtteint();
  const etapes = RAMP_POI_ETAPES().map((e, i) => {
    const classe = i < rang ? 'done' : (i === rang ? 'current' : '');
    const atteinte = i <= atteint;
    return `<button type="button"
                    class="eval-step ramp-proc-step ${i === 0 && renvoyee ? 'rejected' : classe}${
                        vue === e.cle ? ' selected' : ''}${atteinte ? '' : ' verrouillee'}"
                    ${atteinte ? '' : 'disabled'}
                    title="${attr(rampPoiEtapeInfo(e.cle))}"
                    onclick="rampPoiVoirEtape(${arg(e.cle)})">${esc(e.label)}</button>`;
  }).join('');

  return `
    <div class="ramp-proc-barre">
        <div class="eval-steps ramp-proc-fil">${etapes}</div>
        <div class="ramp-proc-actions">${rampPoiActions()}</div>
    </div>`;
}

// Ce que chaque étape dit de la fiche : qui l'a portée, et quand.
export function rampPoiEtapeInfo(cle: string): string {
  const p = rampEtat().poiEnCours || {};
  if (cle === 'soumission') {
    if (p.renvoye_le && p.statut === 'brouillon') {
      return `Renvoyée le ${horodatage(p.renvoye_le)}${p.motif_renvoi ? ` — ${p.motif_renvoi}` : ''}`;
    }
    return p.soumis_le ? `Soumise le ${horodatage(p.soumis_le)} par ${p.soumis_par}`
      : 'Saisie en cours par l’inspecteur';
  }
  if (cle === 'validation') {
    return p.valide_le ? `Validée le ${horodatage(p.valide_le)} par ${p.valide_par}`
      : 'En attente de validation';
  }
  return p.transmis_le
    ? `Transmise le ${horodatage(p.transmis_le)}${p.transmis_a ? ` — ${p.transmis_a}` : ''}`
    : 'En attente de transmission à l’exploitant';
}

// Les boutons de passage d'étape, et le renvoi. Chacun n'apparaît qu'à
// l'étape où il a un sens, et pour qui en a le droit.
export function rampPoiActions(): string {
  const p = rampEtat().poiEnCours || {};
  const etape = rampPoiEtape();
  const peutSaisir = rampEtat().poi.peutSaisir;
  const peutValider = estAdmin() || estRegional();
  const b = [];

  if (etape === 'soumission' && peutSaisir) {
    b.push(`<button class="btn btn-primary btn-sm" onclick="rampSoumettrePoi()">${rt('poi_soumettre')}</button>`);
  }
  if (etape === 'validation' && peutValider) {
    b.push(`<button class="btn btn-outline btn-sm ramp-btn-renvoi" onclick="rampRenvoyerPoi()">
            ${icones().back} Renvoyer</button>`);
    b.push(`<button class="btn btn-primary btn-sm" onclick="rampValiderPoi()">
            ${icones().check} Valider</button>`);
  }
  if (etape === 'validation' && !peutValider) {
    b.push('<span class="ramp-sous-titre">' + rt('attente_valideur') + '</span>');
  }
  // La transmission ne se déclare plus : elle est acquise dès que les deux
  // communications sont parties.
  // Partage de la transmission : une fiche validée se met à disposition
  // d'autres États, lettres et pièces comprises. Tant qu'aucune notification
  // n'est partie, il n'y a rien à partager — le bouton reste inerte.
  if (p.statut === 'validee' && peutSaisir) {
    const communiquee = (p.communications || []).some((c) => c.envoye);
    b.push(`<button class="btn btn-outline btn-sm" ${communiquee ? '' : 'disabled'}
                title="${attr(communiquee ? '' : rt('aucune_notification_envoyee'))}"
                onclick="rampPoiOuvrirPartage()">
            ${icones().upload} ${rt('par_partager')}</button>`);
  }
  if (p.inspection_id) {
    b.push(`<button class="btn btn-outline btn-sm" onclick="rampVoirInspectionDuPoi()">
            ${icones().list} Voir l’inspection</button>`);
  }
  return b.join('');
}

// L'étape consultée. Par défaut celle où en est le circuit ; on peut revenir
// sur les précédentes pour les relire.
// Étapes consultables : celle où en est le circuit, et toutes celles que la
// fiche a déjà traversées — une fiche renvoyée revient au brouillon, mais son
// étape de validation garde les observations qu'il faut pouvoir relire.
export const rampPoiRangAtteint = (): number => {
  const p = rampEtat().poiEnCours || {};
  const rangEtape = ({ soumission: 0, validation: 1, transmission: 2, transmise: 3 } as Record<string, number>)[rampPoiEtape()] as number;
  const historique = p.valide_le ? 2
    : ((p.soumis_le || (p.commentaires || []).length) ? 1 : 0);
  return Math.max(rangEtape, historique);
};

export const rampPoiVue = (): string => {
  const etape = rampPoiEtape();
  const parDefaut = etape === 'transmise' ? 'transmission' : etape;
  const demandee = rampEtat().poiVue;
  const rangDemande = ({ soumission: 0, validation: 1, transmission: 2 } as Record<string, number>)[demandee] as number;
  return demandee && rangDemande <= rampPoiRangAtteint() ? demandee : parDefaut;
};

export function rampPoiVoirEtape(cle: string): void {
  rampEtat().poiVue = cle;
  rampVoletPoi();
}

// ── Bande d'identification ──
// Ce qu'on garde sous les yeux en parcourant les cinquante-quatre items :
// de quelle fiche il s'agit, sur quel appareil, où, et où elle en est.
export function rampPoiBande(): string {
  const p = rampEtat().poiEnCours || {};
  const e = p.entete || {};
  const valide = p.statut === 'validee';
  const statut = p.transmis_le ? 'Transmise'
    : (valide ? 'Validée' : (p.statut === 'soumis' ? 'Soumise' : 'Brouillon'));
  const bloc = (titre: string, valeur: unknown): string => `<span class="ramp-poi-bande-bloc">
        <i>${esc(titre)}</i><b>${esc(valeur || '—')}</b></span>`;
  return `
    <div class="ramp-poi-bande">
        ${bloc('POI', p.reference || 'Nouvelle')}
        ${bloc('Exploitant', e.exploitant)}
        ${bloc('Immat.', e.immatriculation)}
        ${bloc('Aéroport', e.place)}
        ${bloc('Items', `${rampPoiControles()} / ${rampPoiCtx().items.length}`)}
        ${bloc('Écarts', String(rampPoiEcarts()))}
        ${bloc('Statut', statut)}
    </div>`;
}
