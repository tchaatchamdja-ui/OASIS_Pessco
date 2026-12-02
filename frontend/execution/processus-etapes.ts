// OASIS — « Exécution de la Surveillance » (SURV) : les écrans propres au
// processus — les sous-étapes de la Notification et leur fil, les écrans de
// consultation, les boutons de transition, l'entête d'une étape, et les
// intervenants attendus (ADR-003, 5.c — n° 5.f.171).
//
// Porté à la lettre depuis `exec-processus.js`.
import { dateLisible, esc, escFonction, estPrestataire, execApiRacine, icones, peutContribuer, peutValider, te } from './partage';
import { apiDe } from './partage-constatations';
import { EXEC_PROC_ETAPES, dans, execProcEtat, execProcFilHtml, execProcLigne, proc } from './processus-etat';
import { execProcAfficher } from './processus-ouverture';
import type { ActiviteProc, AttendusProc, NotifProc } from './processus-types';

/** Le rang d'un statut de notification dans son circuit, ou -1. */
const rangDe = (st: unknown): number => (['brouillon', 'soumis', 'valide', 'envoye', 'acte'] as unknown[]).indexOf(st);

// ══════════════════════════════════════
//  Écrans propres au processus
// ══════════════════════════════════════
export function execProcPanneau(): string {
  const sous = proc().sousEtape || execProcSousDefaut();
  return proc().etape === 'confirmation'
    ? execProcPanConfirmation()
    : execProcPanNotification(sous);
}

// Sous-étapes de chaque étape : le fil sert à consulter, jamais à agir.
export const EXEC_PROC_SOUS: Record<string, { id: string; label: string }[]> = {
  notification: [
    { id: 'soumission', label: 'Soumission' },
    { id: 'validation', label: 'Validation' },
    { id: 'transmission', label: 'Transmission' },
  ],
  // Confirmation : une seule page, échanges et confirmation côte à côte.
  confirmation: [],
};

// La fiche officielle est l'écran de la seule sous-étape « Transmission »,
// dès que la notification est validée : on la relit avant de l'envoyer.
export function execProcFicheAffichee(sous: string): boolean {
  const st = proc().notif ? (proc().notif as NotifProc).statut : '';
  return sous === 'transmission' && dans(['valide', 'envoye', 'acte'], st);
}

// Sous-étape franchie ?
export function execProcSousFaite(id: string): boolean | undefined {
  const n = proc().notif;
  const st = n ? n.statut : '';
  const rang = rangDe(st);
  return ({
    soumission: rang >= 1,
    validation: rang >= 2,
    transmission: rang >= 3,
    echanges: st === 'acte',
    accord: st === 'acte',
  } as Record<string, boolean>)[id];
}

// Sous-étape à consulter par défaut : la première non franchie.
export function execProcSousDefaut(): string {
  const liste = EXEC_PROC_SOUS[proc().etape as string] || [];
  const enCours = liste.find((x) => !execProcSousFaite(x.id));
  return (enCours || liste[liste.length - 1] || {} as { id?: string }).id || '';
}

export function execProcSousFil(): string {
  const liste = EXEC_PROC_SOUS[proc().etape as string];
  if (!liste) return '';
  const courante = proc().sousEtape || execProcSousDefaut();
  const enCours = execProcSousDefaut();
  return execProcFilHtml(liste.map((x) => ({
    id: x.id, label: x.label,
    done: execProcSousFaite(x.id),
    current: enCours === x.id,
    selected: courante === x.id,
    // Toutes les sous-étapes franchies, plus celle en cours, sont consultables.
    disabled: !execProcSousFaite(x.id) && x.id !== enCours,
    onClick: `execProcConsulter('${x.id}')`,
  })), true);
}

// Qui a transmis la notification, et quand.
export function execProcInfoTransmission(): string {
  const n = proc().notif;
  if (!n || proc().etape !== 'notification') return '';
  if ((proc().sousEtape || execProcSousDefaut()) !== 'transmission') return '';
  if (!execProcSousFaite('transmission')) return '';
  const par = n.envoye_par_nom || n.envoye_par || '';
  return `<div class="exec-proc-transmission">
    <span><i>${te('transmise_le')}</i> <strong>${dateLisible(n.date_envoi)}</strong></span>
    ${par ? `<span><i>${te('par_auteur')}</i> <strong>${esc(par)}</strong></span>` : ''}
    <span><i>${te('proc_destinataire')}</i> <strong>${esc(n.interlocuteur_nom || n.prestataire_interlocuteur || n.prestataire_nom || '')}</strong></span>
  </div>`;
}

// Notification renvoyée : l'initiateur retrouve les observations du
// validateur à la sous-étape « Soumission », là où il corrige.
export function execProcBanniereRejet(): string {
  const n = proc().notif;
  if (!n || proc().etape !== 'notification') return '';
  if ((proc().sousEtape || execProcSousDefaut()) !== 'soumission') return '';
  if (n.statut !== 'brouillon' || !n.motif_rejet) return '';
  return `<div class="exec-proc-rejet">
    <span class="exec-proc-rejet-titre">Notification renvoyée pour correction${n.date_rejet ? ` le ${dateLisible(n.date_rejet)}` : ''}</span>
    <span class="exec-proc-rejet-motif">${esc(n.motif_rejet)}</span>
  </div>`;
}

// Sous-étape « Validation (interne) » : observations à l'initiateur et
// autorisation de corriger directement le formulaire.
export function execProcBlocValidation(): string {
  if (proc().etape !== 'notification' || !proc().notif) return '';
  if ((proc().sousEtape || execProcSousDefaut()) !== 'validation') return '';
  return `<div class="exec-proc-validation">
    <label class="form-label" for="exec_proc_observations">${te('observations_initiateur')}</label>
    <textarea class="form-control" id="exec_proc_observations" rows="2"
      placeholder="${te('renseigner_si_corrections')}">${esc(proc().observations || (proc().notif as NotifProc).motif_rejet || '')}</textarea>
  </div>`;
}

// Boutons de transition — ceux des menus « Déclenchement » et « Exécution ».
export function execProcActionsEtape(): string {
  const n = proc().notif;
  const st = n ? n.statut : '';
  const peut = peutContribuer();
  const peutValid = peutValider();
  const rang = rangDe(st);
  const sousCourante = proc().sousEtape || execProcSousDefaut();
  const boutons: string[] = [];

  if (proc().etape === 'notification') {
    // Bascule lecture seule / édition, en tête des actions de l'étape.
    if (n && sousCourante === 'validation' && peutValid) {
      const edite = !!proc().editionAutorisee;
      boutons.push(`<button class="btn btn-sm ${edite ? 'btn-primary' : 'btn-outline'}" onclick="execProcBasculerEdition()">
        ${icones().edit || ''} ${edite ? 'Revenir en lecture seule' : 'Autoriser l’édition'}</button>`);
    }
    // « Déclencher » ouvre la saisie ; une fois le brouillon enregistré, il
    // n'y a plus rien à déclencher : la reprise de la saisie passe par
    // « Modifier ».
    if (sousCourante === 'soumission' && rang < 1 && peut && !proc().editionAutorisee) {
      boutons.push(n
        ? `<button class="btn btn-sm btn-primary" onclick="execProcDeclencher()">${icones().edit || ''} Modifier</button>`
        : `<button class="btn btn-sm btn-primary" onclick="execProcDeclencher()">${icones().send || ''} Déclencher</button>`);
    }
    if (n && st === 'brouillon' && peut) boutons.push(`<button class="btn btn-sm btn-primary" onclick="execProcAction('submit','proc_msg_notif_soumise')">${te('soumettre')}</button>`);
    if (n && st === 'soumis' && peutValid) boutons.push(`<button class="btn btn-sm btn-primary" onclick="execProcAction('validate','proc_msg_notif_validee')">${te('valider')}</button>`);
    if (n && st === 'soumis' && peutValid) boutons.push(`<button class="btn btn-sm exec-btn-rejet" onclick="execProcRejeter()">${te('rejeter')}</button>`);
    if (n && st === 'valide' && peut) boutons.push(`<button class="btn btn-sm btn-primary" onclick="execProcAction('send','proc_msg_notif_transmise')">${te('transmettre')}</button>`);
    // Avant transmission, la notification validée peut repartir en correction.
    if (n && st === 'valide' && sousCourante === 'transmission' && peut) {
      boutons.push(`<button class="btn btn-sm exec-btn-rejet" onclick="execProcRenvoyerSoumission()">${te('renvoyer')}</button>`);
    }
  }
  // 4. L'action qui clôt l'étape Confirmation siège sur la ligne du titre.
  if (proc().etape === 'confirmation' && n && st !== 'acte' && peut && !estPrestataire()) {
    boutons.push(`<button class="btn btn-sm btn-primary exec-proc-btn-accord" onclick="execProcValiderAccord()">${te('confirmer_activite')}</button>`);
  }
  return boutons.length ? `<div class="exec-proc-actions-etape">${boutons.join('')}</div>` : '';
}

// ── Écrans de consultation ──
// Une sous-étape déjà franchie se relit ; celle en cours affiche son écran de
// travail. Les transitions passent par les boutons d'action de l'étape.
export function execProcPanNotification(sous: string): string {
  const n = proc().notif;
  const a = proc().act || {} as ActiviteProc;
  if (!n) {
    return `<p class="exec-proc-vide">${te('activite_non_declenchee')}<br>
      ${te('utilisez_declencher')}</p>`;
  }
  // Les sous-étapes Soumission et Validation affichent le formulaire ; ce
  // panneau ne sert qu'aux cas où il n'a pas pu être ouvert.
  if (sous === 'soumission') {
    return `<div class="exec-proc-bloc">
      ${execProcLigne('Notification', esc(n.reference || ''))}
      ${execProcLigne(te('proc_creee_le'), dateLisible(n.date_creation))}
      ${execProcLigne(te('proc_soumise_le'), dateLisible(n.date_soumission))}
      ${execProcLigne('Prestataire', esc(a.prestataire_nom || ''))}
    </div>`;
  }
  if (sous === 'validation') {
    return execProcSousFaite('validation')
      ? `<div class="exec-proc-bloc">
          ${execProcLigne(te('proc_validee_le'), dateLisible(n.date_validation))}
          ${execProcLigne('Validateur', esc(n.validateur_id || ''))}
        </div>`
      : `<p class="exec-proc-vide">${te('proc_validation_attente')}</p>${n.motif_rejet ? `<div class="exec-proc-bloc">${execProcLigne(te('proc_motif_dernier_rejet'), esc(n.motif_rejet))}</div>` : ''}`;
  }
  return `<p class="exec-proc-vide">${te('notification_non_transmise')}</p>`;
}

// Sans notification transmise, l'étape Confirmation n'a rien à afficher.
export function execProcPanConfirmation(): string {
  return `<p class="exec-proc-vide">${te('notification_a_transmettre')}</p>`;
}

export function execProcEnteteEtape(): string {
  const e = EXEC_PROC_ETAPES.find((x) => x.id === proc().etape) || {} as { id?: string; cle?: string };
  const etat = execProcEtat(proc().notif, proc().dossier);
  const fait = etat.faites[proc().etape as string];
  return `<div class="exec-proc-titre">
      <h4>${escFonction()(e.cle ? te(e.cle) : '')}</h4>
      <span class="exec-proc-etat ${fait ? 'fait' : ''}">${te(fait ? 'proc_etape_franchie' : 'proc_a_traiter')}</span>
      ${execProcSousFil()}
      ${execProcActionsEtape()}
    </div>
    ${execProcAttendusHtml()}
    ${execProcInfoTransmission()}
    ${execProcBanniereRejet()}
    ${execProcBlocValidation()}`;
}

// ── Informer : qui est attendu à cette étape ────────────────────────
// La réponse est demandée au serveur, qui seul sait résoudre un poste ou un
// rôle d'équipe en comptes. Elle est gardée le temps de l'étape affichée.
const EXEC_PROC_ATTENDUS: { cle: string; data: AttendusProc | null; enCours: boolean } = { cle: '', data: null, enCours: false };

export function execProcCleEtape(): string | undefined {
  const sous = proc().sousEtape || execProcSousDefaut();
  const liste = EXEC_PROC_SOUS[proc().etape as string] || [];
  return (sous && liste.some((s) => s.id === sous)) ? `${proc().etape}:${sous}` : proc().etape;
}

export function execProcAttendusHtml(): string {
  if (!proc().notif) return '';
  const cle = `${(proc().notif as NotifProc).id}|${execProcCleEtape()}`;
  if (EXEC_PROC_ATTENDUS.cle !== cle) {
    if (!EXEC_PROC_ATTENDUS.enCours) {
      EXEC_PROC_ATTENDUS.enCours = true;
      apiDe()(`${execApiRacine()}/processus/attendus?notification_id=${encodeURIComponent(String((proc().notif as NotifProc).id))}`
        + `&etape=${encodeURIComponent(String(execProcCleEtape()))}`)
        .then((r) => { EXEC_PROC_ATTENDUS.cle = cle; EXEC_PROC_ATTENDUS.data = r as AttendusProc | null; })
        .catch(() => { EXEC_PROC_ATTENDUS.cle = cle; EXEC_PROC_ATTENDUS.data = null; })
        .finally(() => { EXEC_PROC_ATTENDUS.enCours = false; execProcAppliquerAttendus(); });
    }
    return '';
  }
  const d = EXEC_PROC_ATTENDUS.data;
  if (!d || !d.declare) return '';
  const lignes = (d.lignes || []).map((l) => {
    // `cible` nomme déjà la personne quand l'acteur est désigné nominativement :
    // on ne répète les noms que s'ils apportent autre chose (poste, équipe).
    const noms = (l.personnes || []).join(', ');
    const repete = !noms || noms === l.cible;
    return `<span class="exec-proc-attendu">
      <strong>${esc(l.role)}</strong>${l.cible ? ` — ${esc(l.cible)}` : ''}
      ${repete ? '' : `<em>${esc(noms)}</em>`}
    </span>`;
  }).join('');
  return `<div class="exec-proc-attendus${d.peut_agir ? '' : ' bloque'}">
      <span class="exec-proc-attendus-titre">${te('proc_intervenants_attendus')}</span>
      ${lignes}
      ${d.peut_agir ? '' : '<span class="exec-proc-attendus-refus">' + te('non_designe_etape') + '</span>'}
    </div>`;
}

// Les actions de l'étape se grisent quand le processus ne désigne pas le
// compte courant : le refus se lit avant le clic, pas après.
export function execProcAppliquerAttendus(): void {
  const d = EXEC_PROC_ATTENDUS.data;
  const volet = document.getElementById('execSlider');
  if (!volet) return;
  const bandeau = volet.querySelector('.exec-proc-attendus');
  if (!bandeau && d && d.declare) { execProcAfficher(); return; }
  if (!d || !d.declare || d.peut_agir) return;
  volet.querySelectorAll<HTMLButtonElement>('.exec-proc-actions-etape button').forEach((b) => {
    b.disabled = true;
    b.title = te('proc_etape_reservee');
  });
}
