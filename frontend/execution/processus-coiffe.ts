// OASIS — « Exécution de la Surveillance » (SURV) : le volet du processus —
// le fil qui coiffe tout écran affiché dans le volet, la colonne de l'accord,
// la répartition des actions entre la ligne du titre et la barre inférieure,
// et les enveloppes que l'ancien posait au chargement sur le volet, l'état
// d'une étape du dossier, la langue et le thème (ADR-003, 5.c — n° 5.f.171).
//
// Porté à la lettre depuis `exec-processus.js`. Les enveloppes se posent par
// `installerVolet()`, que le sas appelle au rang où l'ancien les posait : les
// fonctions enveloppées sont lues sur `window` **à ce moment-là**, comme avant.
import { dateLisible, datesValider, esc, escAttrDe, estPrestataire, execApiRacine, icones, peutContribuer, te, toastDe } from './partage';
import { apiDe, messageOpt } from './partage-constatations';
import { etatProc } from './partage-processus';
import { EXEC_PROC, EXEC_PROC_DATES, dans, execProcFilPrincipal, execProcLigne, proc } from './processus-etat';
import { execProcAfficher, execProcRecharger, execProcTitre } from './processus-ouverture';
import { execProcEnteteEtape, execProcFicheAffichee, execProcSousDefaut } from './processus-etapes';
import type { DossierProc, NotifProc } from './processus-types';

declare global {
  interface Window {
    EXEC_STATE?: unknown;
  }
}

type Volet = (title: string, bodyHtml: string, footerHtml: string, size?: string) => unknown;
type Fermer = (immediate?: boolean) => unknown;
type Fonction = (...args: unknown[]) => unknown;

// ══════════════════════════════════════
//  Composition : le fil coiffe tout écran affiché dans le volet
// ══════════════════════════════════════
// Les formulaires du module passent tous par execShowSlider /
// execSwitchSlider / _execFadeSliderContent. Tant qu'un processus est ouvert,
// on enveloppe leur corps du fil d'avancement : ils s'affichent donc dans la
// page de l'activité, sans être modifiés.
//
// Les fonctions d'origine, lues sur `window` par `installerVolet()`.
const _execProcOrig = {} as { show: Volet; switch: Volet; fade: Volet; close: Fermer };

// Le fil principal, puis l'entête de l'étape (titre, informations, sous-fil),
// puis l'écran hébergé : sa bordure supérieure vient au contact du sous-fil.
const execProcCoiffe = (bodyHtml: string): string => {
  if (!execProcCoiffeActive()) return bodyHtml;
  // Confirmation : discussions à gauche, confirmation de l'activité à droite.
  const corps = proc().etape === 'confirmation'
    ? `<div class="exec-proc-2col">
         <div class="exec-proc-col">${bodyHtml}</div>
         <div class="exec-proc-col exec-proc-col-accord">${execProcColonneAccord()}</div>
       </div>`
    : bodyHtml;
  // Le fil et l'entête de l'étape restent affichés quand le corps défile.
  return `<div class="exec-proc-entete-collant">${execProcFilPrincipal()}${execProcEnteteEtape()}</div>`
    + `<div class="exec-proc-hote">${corps}</div>`;
};

// Colonne droite de l'étape Confirmation : dates et périmètre retenus.
export function execProcColonneAccord(): string {
  const n = proc().notif;
  if (!n) return '';
  const acte = n.statut === 'acte';
  const peut = peutContribuer() && !estPrestataire();
  if (acte) {
    return `<h4 class="exec-proc-col-titre">${te('activite_confirmee_titre')}</h4>
      <div class="exec-proc-bloc">
        ${execProcLigne(te('proc_reference_activite'), esc(n.reference_activite || ''))}
        ${execProcLigne(te('proc_dates_confirmees'), `${dateLisible(n.date_debut_effective)} → ${dateLisible(n.date_fin_effective)}`)}
        ${execProcLigne(te('perimetre_valide'), esc(n.perimetre_valide || ''))}
      </div>`;
  }
  return `<h4 class="exec-proc-col-titre">${te('confirmer_activite')}</h4>
    <div class="exec-proc-bloc">
      <label class="form-label">${te('date_debut_confirmee')}</label>
      <input type="date" class="form-control" onchange="oasisDatesBorner(EXEC_PROC_DATES)" id="exec_proc_debut" value="${escAttrDe()((n.date_debut_effective || n.date_activite || '').slice(0, 10))}" ${peut ? '' : 'disabled'}>
      <label class="form-label">${te('date_fin_confirmee')}</label>
      <input type="date" class="form-control" onchange="oasisDatesBorner(EXEC_PROC_DATES)" id="exec_proc_fin" value="${escAttrDe()((n.date_fin_effective || '').slice(0, 10))}" ${peut ? '' : 'disabled'}>
      <label class="form-label">${te('perimetre_valide')}</label>
      <textarea class="form-control" id="exec_proc_perimetre" rows="8" ${peut ? '' : 'disabled'}>${esc(n.perimetre_valide || n.perimetre_activite || '')}</textarea>
      ${peut ? `<div class="exec-proc-accord-actions">
        <button class="btn btn-outline btn-sm" onclick="execProcEnregistrerAccord()">
          ${icones().check || ''} Enregistrer
        </button>
      </div>` : ''}
    </div>
    `;
}

/** La valeur d'un champ, ou `''` — `(document.getElementById(id) || {}).value || ''`. */
export const valeurChamp = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';

// Enregistrement sans franchir l'étape : les dates confirmées et le périmètre
// sont retenus, l'activité les reprend, et la confirmation reste à prononcer.
export async function execProcEnregistrerAccord(): Promise<void> {
  const val = valeurChamp;
  if (!proc().notif) return;
  if (!datesValider()(EXEC_PROC_DATES)) return;
  try {
    await apiDe()(`${execApiRacine()}/notifications/${(proc().notif as NotifProc).id}/accord`, {
      method: 'PUT',
      body: JSON.stringify({
        date_debut_effective: val('exec_proc_debut'),
        date_fin_effective: val('exec_proc_fin'),
        perimetre_valide: val('exec_proc_perimetre'),
      }),
    });
    toastDe()(te('confirmation_enregistree'), 'success');
    await execProcRecharger('confirmation');
  } catch (e) {
    toastDe()(messageOpt(e) || te('enregistrement_impossible'), 'error');
  }
}

// Les écrans repris de PESSCO nomment diversement le refus (« Rejeter »,
// « Renvoyer »). Dans le volet du processus, tous portent la même couleur.
// Pied du formulaire de notification, dans le volet du processus : l'aperçu
// n'y a plus cours et l'enregistrement porte un libellé court.
export function execProcAjusterPiedFormulaire(): void {
  if (!EXEC_PROC || !EXEC_PROC.actif) return;
  requestAnimationFrame(() => {
    document.querySelectorAll('#execSlider .exec-slider-footer button').forEach((b) => {
      const action = b.getAttribute('onclick') || '';
      if (action.includes('execPreviewNotificationFromForm')) b.remove();
      // Le volet ne se quitte que par le bandeau : les « Fermer » hérités des
      // écrans autonomes n'ont plus d'objet dans le processus.
      else if (/^\s*execCloseSlider\(\s*\)\s*;?\s*$/.test(action)) b.remove();
      else if (action.includes('execSaveNotificationDraft')) {
        // Seul le libellé change : l'icône du bouton est conservée.
        const texte = [...b.childNodes].find((x) => x.nodeType === 3 && (x.textContent as string).trim());
        if (texte) texte.textContent = ' Brouillon';
      }
    });
  });
}

// ── Répartition des actions entre la ligne de titre et la barre inférieure ──
// Les actions qui font franchir l'étape siègent sur la ligne du titre, à
// droite ; les impressions et exports rejoignent la barre inférieure.
export function execProcPiedVolet(volet: Element): Element {
  let pied = volet.querySelector('.exec-slider-footer');
  if (!pied) {
    pied = document.createElement('div');
    pied.className = 'exec-slider-footer';
    volet.appendChild(pied);
  }
  return pied;
}

const EXEC_PROC_IMPRESSION = /imprimer|exporter pdf|télécharger|generer pdf|générer pdf/i;

// Actions qui closent une étape : elles se lisent sur la ligne du titre, à
// droite. Elles sont reconnues à l'action portée par le bouton, non à l'étape
// consultée : un rapport renvoyé en rédaction depuis la Transmission fait
// réapparaître « Soumettre », qui rejoint la ligne comme les autres.
const EXEC_PROC_FIN_ETAPE: { action: string; cle?: string; classe: string }[] = [
  { action: 'execCloseRealisation', cle: 'proc_rediger_rapport', classe: 'exec-proc-btn-rapport' },
  { action: 'execSubmitDossier', classe: 'exec-proc-btn-soumettre' },
  { action: 'execSendRapportValidated', classe: 'exec-proc-btn-envoyer' },
  { action: 'execCloseDossier', cle: 'cloturer', classe: 'exec-proc-btn-cloturer' },
];

// Étape Réalisation déjà close : le bouton mène simplement à la rédaction.
// **À la lettre** : le bouton lit `libelle`, que ce repli ne porte pas — il
// reste sans texte, comme avant (la clé `cle` n'est pas lue).
const EXEC_PROC_REPLI_REALISATION: { classe: string; cle: string; action: string; libelle?: string } = {
  classe: 'exec-proc-btn-rapport', cle: 'proc_rediger_rapport', action: "execProcAller('rapport')",
};

// Étape Validation : « Valider » se décide en regard de la version soumise,
// dans la colonne Action de la table des rapports, et non en pied de page.
export function execProcValiderDansTable(volet: Element, pied: Element): void {
  const bouton = [...pied.querySelectorAll('button')]
    .find((b) => (b.getAttribute('onclick') || '').includes('execValidateRapport'));
  if (!bouton) return;
  const id = ((bouton.getAttribute('onclick') || '').match(/execValidateRapport\('([^']+)'\)/) || [])[1];
  const cellule = id && [...volet.querySelectorAll('.exec-data-table td')]
    .find((td) => td.querySelector(`button[onclick*="${id}"]`));
  if (!cellule) return;
  bouton.className = 'btn btn-sm btn-success exec-proc-btn-valider';
  cellule.classList.add('exec-proc-td-actions');
  cellule.insertBefore(bouton, cellule.firstChild);
}

// Table des versions du rapport : la version en cours se distingue des
// précédentes, qui restent consultables sans occuper le regard.
export function execProcSoignerTableRapports(volet: Element): void {
  volet.querySelectorAll('.exec-data-table').forEach((table) => {
    const lignes = [...table.querySelectorAll('tbody tr')]
      .filter((tr) => tr.querySelector('button[onclick*="execPreviewRapport"]'));
    if (!lignes.length) return;
    table.classList.add('exec-proc-rapports');
    // La version « en cours » est celle qui appelle une décision — elle porte
    // d'autres actions que l'aperçu ; à défaut, la plus récente.
    const courante = lignes.find((tr) => tr.querySelectorAll('button').length > 1) || lignes[0];
    lignes.forEach((tr) => {
      tr.classList.add('exec-proc-rap');
      const estCourante = tr === courante;
      if (estCourante) tr.classList.add('exec-proc-rap-courante');
      // La version se lit comme une pastille, non comme un texte de tableau.
      const cellule = tr.children[1];
      if (cellule && !cellule.querySelector('.exec-proc-version')) {
        const libelle = (cellule.textContent as string).trim();
        cellule.innerHTML = `<span class="exec-proc-version">${esc(libelle)}</span>`
          + (estCourante ? `<span class="exec-proc-version-courante">${te('proc_version_en_cours')}</span>` : '');
      }
      const ref = tr.children[0];
      if (ref) ref.classList.add('exec-proc-rap-ref');
    });
  });
}

// Les observations portées sur une version sont l'information utile de
// l'étape : elles s'affichent dépliées, sous un intitulé explicite.
export function execProcOuvrirCommentaires(volet: Element): void {
  volet.querySelectorAll<HTMLDetailsElement>('.exec-data-table details').forEach((d) => {
    d.open = true;
    d.classList.add('exec-proc-commentaires');
    const resume = d.querySelector('summary');
    if (resume && !resume.dataset.procTitre) {
      resume.dataset.procTitre = '1';
      const version = ((resume.textContent as string).match(/v\d+/) || [''])[0];
      resume.textContent = `Observations du validateur${version ? ` — ${version}` : ''}`;
    }
  });
}

export function execProcRepartirActions(): void {
  if (!EXEC_PROC || !EXEC_PROC.actif) return;
  requestAnimationFrame(() => {
    const volet = document.getElementById('execSlider');
    if (!volet) return;
    const titre = volet.querySelector('.exec-proc-titre');

    // Impressions et exports : barre inférieure, à droite.
    const pied = execProcPiedVolet(volet);
    // La fiche officielle s'imprime depuis la barre inférieure.
    if (proc().etape === 'notification' && proc().notif
        && execProcFicheAffichee(proc().sousEtape || execProcSousDefaut())
        && !pied.querySelector('.exec-proc-btn-fiche')) {
      const b = document.createElement('button');
      b.className = 'btn btn-outline btn-sm exec-proc-btn-impression exec-proc-btn-fiche';
      b.setAttribute('onclick', 'execProcImprimerFiche()');
      b.textContent = te('proc_imprimer_fiche');
      pied.appendChild(b);
    }
    volet.querySelectorAll('.exec-slider-body button, .exec-proc-titre button').forEach((b) => {
      if (!EXEC_PROC_IMPRESSION.test(b.textContent || '')) return;
      if (b.closest('.exec-slider-footer')) return;
      b.classList.add('exec-proc-btn-impression');
      pied.appendChild(b);
    });

    // Étape Validation : la validation se décide sur la ligne du rapport
    // concerné, dans la colonne Action de la table des versions.
    if (proc().etape === 'validation') execProcValiderDansTable(volet, pied);
    execProcSoignerTableRapports(volet);
    execProcOuvrirCommentaires(volet);

    // Les actions de fin d'étape quittent la barre inférieure pour la ligne du
    // titre : « Rédiger Rapport » à la Réalisation, « Soumettre » au Rapport,
    // « Envoyer » et « Clôturer » à la Transmission.
    if (!titre) return;
    // Le groupe d'actions de l'étape est repoussé à l'extrême droite de la
    // ligne : les boutons déplacés le rejoignent, ils ne suivent pas le titre.
    let cible = titre.querySelector('.exec-proc-actions-etape');
    if (!cible) {
      cible = document.createElement('div');
      cible.className = 'exec-proc-actions-etape';
      titre.appendChild(cible);
    }
    const groupe = cible;
    EXEC_PROC_FIN_ETAPE.forEach((fin) => {
      const bouton = [...pied.querySelectorAll('button')]
        .find((b) => (b.getAttribute('onclick') || '').includes(fin.action));
      if (!bouton) return;
      bouton.className = `btn btn-sm btn-primary ${fin.classe}`;
      if (fin.cle) bouton.textContent = te(fin.cle);
      groupe.appendChild(bouton);
    });
    const r = EXEC_PROC_REPLI_REALISATION;
    if (proc().etape === 'realisation' && (proc().dossier || {} as DossierProc).realisation_closed
        && !titre.querySelector(`.${r.classe}`)) {
      const b = document.createElement('button');
      b.className = `btn btn-sm btn-primary ${r.classe}`;
      b.setAttribute('onclick', r.action);
      b.textContent = r.libelle as string;
      groupe.appendChild(b);
    }
  });
}

// Étape « Rapport » : ses sous-onglets sont le fil d'avancement de l'étape.
// Ils rejoignent la ligne du titre, comme les sous-étapes de la Notification.
// La barre garde son identifiant : les bascules d'onglet continuent d'opérer.
export function execProcRemonterSousOnglets(): void {
  if (!EXEC_PROC || !EXEC_PROC.actif) return;
  requestAnimationFrame(() => {
    const titre = document.querySelector('#execSlider .exec-proc-titre');
    const barre = document.querySelector<HTMLElement>('#execSlider #dossier_redaction_subtab_bar');
    if (!titre || !barre || titre.contains(barre)) return;
    barre.style.marginBottom = '0';
    titre.insertBefore(barre, titre.querySelector('.exec-proc-actions-etape') || null);
  });
}

export function execProcMarquerRejets(): void {
  if (!EXEC_PROC || !EXEC_PROC.actif) return;
  requestAnimationFrame(() => {
    document.querySelectorAll('#execSlider button').forEach((b) => {
      if (/rejet|renvoy/i.test(b.textContent || '')) b.classList.add('exec-btn-rejet');
    });
  });
}

// Dans le processus, tout écran adopte le bandeau et la largeur du volet :
// certains écrans repris de PESSCO s'ouvraient en tiroir étroit (échanges).
// Un écran peut demander à ne pas être coiffé par le processus : il garde son
// bandeau, sa taille et son corps. C'est le cas du formulaire de constatation,
// volet ancré à droite ouvert depuis le rapport.
const execProcAutonome = (): boolean => !!(window.EXEC_STATE && etatProc().sliderAutonome);
const execProcCoiffeActive = (): boolean => !!(EXEC_PROC && EXEC_PROC.actif) && !execProcAutonome();
const execProcTitreOu = (title: string): string => (execProcCoiffeActive() ? execProcTitre() : title);
const execProcTailleOu = (size: string | undefined): string | undefined => (execProcCoiffeActive() ? 'max' : size);

// Le processus est une page, non une succession de tiroirs : le passage d'une
// étape ou d'une sous-étape à l'autre est immédiat, sans glissement ni fondu.
// Le volet ne se ferme, lui, que sur un menu, « Retour au portail » ou
// « Retour à la liste d'Activité » : le voile et la croix n'y donnent plus lieu.
export function execProcFixerVolet(): void {
  if (!execProcCoiffeActive()) return;
  const slider = document.getElementById('execSlider');
  const voile = document.getElementById('execSliderOverlay');
  if (slider) { slider.classList.add('exec-proc-instant', 'open'); }
  if (voile) { voile.classList.add('exec-proc-instant', 'open'); voile.onclick = null; }
  const croix = slider && slider.querySelector('.exec-slider-close');
  if (croix) croix.remove();
}

// Les barres inférieures s'alignent sur le chevron de rétraction de la barre
// latérale : les deux pieds de page ont alors la même hauteur.
export function execProcAlignerPieds(): void {
  const chevron = document.querySelector('.sidebar-toggle');
  if (!chevron) return;
  const h = Math.round(chevron.getBoundingClientRect().height);
  if (h) document.documentElement.style.setProperty('--exec-pied-hauteur', `${h}px`);
}

export function execProcApresRendu(): void {
  execProcAlignerPieds();
  execProcFixerVolet();
  execProcMarquerRejets();
  execProcAjusterPiedFormulaire();
  execProcRemonterSousOnglets();
  execProcRepartirActions();
}

export function execShowSlider(title: string, bodyHtml: string, footerHtml: string, size?: string): unknown {
  const r = _execProcOrig.show(execProcTitreOu(title), execProcCoiffe(bodyHtml), footerHtml, execProcTailleOu(size));
  if (!execProcAutonome()) execProcApresRendu();
  return r;
}
export function execSwitchSlider(title: string, bodyHtml: string, footerHtml: string, size?: string): unknown {
  const r = _execProcOrig.switch(execProcTitreOu(title), execProcCoiffe(bodyHtml), footerHtml, execProcTailleOu(size));
  if (!execProcAutonome()) execProcApresRendu();
  return r;
}
export function _execFadeSliderContent(title: string, bodyHtml: string, footerHtml: string, size?: string): unknown {
  const r = _execProcOrig.fade(execProcTitreOu(title), execProcCoiffe(bodyHtml), footerHtml, execProcTailleOu(size));
  if (!execProcAutonome()) execProcApresRendu();
  // Le fondu du corps est posé dans une frame ultérieure : on le retire après.
  requestAnimationFrame(() => requestAnimationFrame(execProcFixerVolet));
  return r;
}
// `immediate` marque la remise à zéro interne faite avant d'ouvrir un autre
// écran : le processus reste alors ouvert. Seule une fermeture demandée par
// l'utilisateur met fin au volet.
export function execCloseSlider(immediate?: boolean): unknown {
  if (EXEC_PROC && EXEC_PROC.enAction) EXEC_PROC.fermeDemandee = true;
  if (EXEC_PROC && !immediate && !EXEC_PROC.enAction) EXEC_PROC.actif = false;
  return _execProcOrig.close(immediate);
}
/** La fermeture d'origine, sans le processus (`_execProcOrig.close`), avec les seuls arguments reçus. */
export function fermerOrigine(...args: [immediate?: boolean]): unknown {
  return _execProcOrig.close(...args);
}

// Thème et langue ne sont pas des sorties du processus : ils rhabillent
// l'application, le volet est rétabli tel qu'il était.
export function execProcPreserver(fn: Fonction): Fonction {
  return function (...args: unknown[]) {
    if (!EXEC_PROC || !EXEC_PROC.actif) return fn.apply(null, args);
    EXEC_PROC.enAction = true;
    EXEC_PROC.fermeDemandee = false;
    // Le re-rendu de l'application ferme le volet (avec un retard d'animation) :
    // on le reprend aussitôt, à l'étape où il était.
    const reprendre = (): void => {
      proc().enAction = false;
      if (!proc().fermeDemandee) return;
      proc().fermeDemandee = false;
      _execProcOrig.close(true);
      execProcAfficher();
    };
    // La bascule de langue attend désormais le volet de traduction : elle rend
    // une promesse. Relâcher le volet avant qu'elle ait rendu le laisserait
    // fermé, sans que rien ne le dise.
    let resultat: unknown;
    try {
      resultat = fn.apply(null, args);
    } catch (e) {
      reprendre();
      throw e;
    }
    if (resultat && typeof (resultat as { then?: unknown }).then === 'function') {
      return (resultat as Promise<unknown>).then((v) => { reprendre(); return v; },
        (e) => { reprendre(); throw e; });
    }
    reprendre();
    return resultat;
  };
}

// Enveloppe une action du processus : les écrans qu'elle ouvre restent dans le
// volet, même si elles referment le volet courant au passage.
export async function execProcEnAction<T>(fn: () => T): Promise<Awaited<T>> {
  proc().enAction = true;
  try { return await fn(); } finally { proc().enAction = false; }
}

/**
 * Les enveloppes que l'ancien posait au chargement, dans son ordre : il lit
 * sur `window` les fonctions d'origine du volet, enveloppe l'état d'une étape
 * du dossier s'il en trouve un, pose les quatre fonctions du volet, puis
 * enveloppe la langue et le thème.
 */
export function installerVolet(): void {
  _execProcOrig.show = window.execShowSlider as Volet;
  _execProcOrig.switch = window.execSwitchSlider as Volet;
  _execProcOrig.fade = window._execFadeSliderContent as Volet;
  _execProcOrig.close = window.execCloseSlider as Fermer;

  // L'étape Réalisation reste ouverte à la saisie tant que le rapport n'est pas
  // soumis : clore l'exécution sur le terrain ouvre la rédaction sans figer les
  // constats déjà portés.
  const _execProcEtatEtape = window._dossierStepState;
  if (typeof _execProcEtatEtape === 'function') {
    window._dossierStepState = function (dossier, stepId) {
      const etat = _execProcEtatEtape(dossier, stepId);
      if (!EXEC_PROC || !EXEC_PROC.actif || stepId !== 'realisation' || !etat.closed) return etat;
      const lu = (dossier || {}) as { rapports?: { statut?: string }[]; statut?: string };
      const rapports = lu.rapports || [];
      const soumis = rapports.some((r) => dans(['soumis', 'valide', 'transmis'], r.statut));
      if (soumis || ((dossier || {}) as { statut?: string }).statut === 'cloture' || !peutContribuer()) return etat;
      return { ...etat, closed: false, editable: true };
    };
  }

  window.execShowSlider = execShowSlider;
  window.execSwitchSlider = execSwitchSlider;
  window._execFadeSliderContent = _execFadeSliderContent;
  window.execCloseSlider = execCloseSlider;

  window.execSetLang = execProcPreserver(window.execSetLang as Fonction);
  window.execSetTheme = execProcPreserver(window.execSetTheme as Fonction);
}
