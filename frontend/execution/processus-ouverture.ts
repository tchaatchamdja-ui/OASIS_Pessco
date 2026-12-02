// OASIS — « Exécution de la Surveillance » (SURV) : l'ouverture du volet du
// processus — le chargement d'une activité, le bandeau, la sortie, l'écran de
// l'étape courante, le rechargement, le passage d'une étape ou d'une
// sous-étape à l'autre, et la lecture seule (ADR-003, 5.c — n° 5.f.171).
//
// Porté à la lettre depuis `exec-processus.js`.
import { badgeStatut, dessinerPage, esc, execApiRacine, icones, notifDeActivite, ouvrirDossier, rafraichir, te } from './partage';
import { apiDe } from './partage-constatations';
import { apercuNotification, demarrerNotification, editerNotification, etatProc, naviguer, ouvrirEchanges } from './partage-processus';
import { EXEC_PROC, EXEC_PROC_VERS_DOSSIER, execProcEtat, execProcStatutBadge, poserProc, proc } from './processus-etat';
import { execProcEnAction, execShowSlider, fermerOrigine, valeurChamp } from './processus-coiffe';
import { execProcFicheAffichee, execProcPanneau, execProcSousDefaut } from './processus-etapes';
import type { ActiviteProc, DossierProc, NotifProc, PlanProc } from './processus-types';

// ══════════════════════════════════════
//  Ouverture du volet
// ══════════════════════════════════════
export async function execProcCharger(activiteId: string, notifId: string | null): Promise<{ notif: NotifProc | null; dossier: DossierProc | null }> {
  const notifs = etatProc().data.notifications || [];
  const notif = notifId
    ? notifs.find((n) => n.id === notifId) || null
    : notifDeActivite(activiteId, notifs) as NotifProc | null;
  let dossier: DossierProc | null = null;
  if (notif) {
    const entete = (etatProc().data.dossiers || []).find((d) => d.notification_id === notif.id);
    // Le détail porte les rapports et les constatations, absents de la liste.
    if (entete) dossier = await apiDe()(`${execApiRacine()}/dossiers/${entete.id}`).catch(() => entete) as DossierProc | null;
  }
  return { notif, dossier };
}

export async function execOpenActiviteProcessus(planId: string, activiteId: string, etape?: string): Promise<void> {
  // Hors plan : `activiteId` désigne la notification, seule source d'information.
  const horsPlan = planId === 'hors-plan';
  const plans = etatProc().data.plansValidesPlanif || etatProc().data.plansValides || [];
  const plan: PlanProc | null | undefined = horsPlan ? null : plans.find((p) => p.id === planId);
  let act: ActiviteProc | null | undefined = plan ? (plan.activites || []).find((a) => a.id === activiteId) : null;

  const { notif, dossier } = await execProcCharger(activiteId, horsPlan ? activiteId : null);
  if (horsPlan) {
    if (!notif) return;
    act = {
      id: notif.activite_id || notif.id,
      prestataire_id: notif.prestataire_id,
      prestataire_nom: notif.prestataire_nom || '',
      objet: notif.objet_activite || '',
      date_debut: notif.date_activite || '',
      date_fin: notif.date_fin_effective || '',
      secteur_id: notif.secteur_id || '',
      perimetre: notif.perimetre_activite || '',
    };
  }
  if (!act) return;

  // La page d'appel est retenue : « Retour » y ramène, quel que soit le menu
  // depuis lequel l'activité a été ouverte.
  const origine = {
    page: etatProc().currentPage,
    sub: etatProc().currentPage === 'etats' && window.EXEC_ETATS ? window.EXEC_ETATS.sub : '',
  };
  poserProc({ planId, activiteId, notifId: horsPlan ? activiteId : null, horsPlan,
    act, plan, notif, dossier, actif: true, origine });
  const etat = execProcEtat(notif, dossier);
  proc().etape = etape || etat.courante || 'transmission';
  execProcAfficher();
}

// Bandeau du volet : mêmes informations à toutes les étapes.
export const execProcTitre = (): string => {
  const a = proc().act || {} as ActiviteProc;
  const n = proc().notif;
  const d = proc().dossier;
  const refs = [n && n.reference, d && d.reference].filter(Boolean).join(' / ') || '—';
  // Le statut brut du dossier reste « soumis » de la validation à la clôture :
  // il ne dit pas où en est le circuit. Le bandeau reprend donc le statut du
  // processus, celui-là même que porte la colonne « Statut » des listes.
  const statut = n
    ? execProcStatutBadge(n, d)
    : badgeStatut((d && d.statut) || 'planifie');
  const bloc = (libelle: string, valeur: string): string => `<span class="exec-proc-bandeau-item"><i>${esc(libelle)}</i>${valeur}</span>`;
  return `<div class="exec-proc-bandeau">
    <button class="btn btn-outline btn-sm exec-proc-retour" onclick="execProcRetourListe()">
      ${icones().back || ''} Retour
    </button>
    ${bloc('Prestataire', `<strong>${esc(a.prestataire_nom || '—')}</strong>`)}
    ${bloc('Objet', esc(a.objet || a.description || '—'))}
    ${bloc(te('proc_references'), `<span class="exec-proc-bandeau-ref">${esc(refs)}</span>`)}
    ${bloc('Statut', statut)}
  </div>`;
};

// Sortie du processus : le volet se ferme et l'on revient à la page d'où
// l'activité a été ouverte — liste des activités, ou l'un des états.
export function execProcRetourListe(): void {
  const origine = (EXEC_PROC && EXEC_PROC.origine) || {};
  if (EXEC_PROC) EXEC_PROC.actif = false;
  fermerOrigine();
  if (origine.sub && window.EXEC_ETATS) window.EXEC_ETATS.sub = origine.sub;
  naviguer(origine.page || 'plan_surveillance');
}

// Affiche l'étape courante : soit un écran propre au processus (notification,
// confirmation), soit le formulaire Dossier, embarqué tel quel.
export function execProcAfficher(): void {
  const cible = EXEC_PROC_VERS_DOSSIER[proc().etape as string];
  if (cible && proc().dossier) {
    etatProc().selectedDossier = null;      // force le rechargement du détail
    ouvrirDossier((proc().dossier as DossierProc).id, cible);
    return;
  }
  const sous = proc().sousEtape || execProcSousDefaut();
  proc().sousEtape = sous;

  // Dès la validation interne, la fiche officielle devient l'écran de
  // consultation : elle se lit avant la transmission, et après.
  if (proc().etape === 'notification' && proc().notif
      && execProcFicheAffichee(sous)) {
    execProcEnAction(() => apercuNotification((proc().notif as NotifProc).id));
    return;
  }
  // Le formulaire est l'écran des sous-étapes « Soumission » et
  // « Validation ». Il s'ouvre toujours en lecture seule : « Déclencher »
  // l'active pour la saisie, « Autoriser l'édition » pour la correction.
  if (proc().etape === 'notification' && (sous === 'soumission' || sous === 'validation')) {
    const ouvrir = proc().notif
      ? () => editerNotification((proc().notif as NotifProc).id)
      : () => demarrerNotification(proc().planId, proc().activiteId);
    if (!proc().notif && proc().horsPlan) return;
    execProcEnAction(ouvrir).then(() => execProcAppliquerLecture(sous));
    return;
  }
  // Le fil de discussion est l'écran de l'étape Confirmation.
  if (proc().etape === 'confirmation' && proc().notif) {
    execProcEnAction(() => ouvrirEchanges((proc().notif as NotifProc).id));
    return;
  }
  execShowSlider(execProcTitre(), execProcPanneau(), '', 'max');
}

// Recharge notification et dossier, puis réaffiche.
export async function execProcRecharger(etape?: string): Promise<void> {
  await rafraichir();
  const { notif, dossier } = await execProcCharger(proc().activiteId, proc().notifId);
  proc().notif = notif;
  proc().dossier = dossier;
  // Après toute transition, le formulaire revient en lecture seule : l'édition
  // se redemande explicitement.
  proc().editionAutorisee = false;
  const etat = execProcEtat(notif, dossier);
  proc().etape = etape || etat.courante || proc().etape;
  execProcAfficher();
  if (etatProc().currentPage === 'plan_surveillance') dessinerPage();
}

export function execProcAller(etape: string): void {
  const etat = execProcEtat(proc().notif, proc().dossier);
  if (!etat.ouvertes[etape]) return;
  proc().etape = etape;
  proc().sousEtape = null;
  proc().editionAutorisee = false;
  execProcAfficher();
}

export function execProcConsulter(sousEtape: string): void {
  proc().sousEtape = sousEtape;
  proc().editionAutorisee = false;
  execProcAfficher();
}

// Verrouille le formulaire hébergé tant que l'édition n'est pas autorisée.
export function execProcAppliquerLecture(sous: string): void {
  if (!['soumission', 'validation'].includes(sous) || proc().editionAutorisee) return;
  requestAnimationFrame(() => {
    const hote = document.querySelector('.exec-proc-hote');
    if (!hote) return;
    hote.classList.add('exec-proc-lecture');
    hote.querySelectorAll<HTMLInputElement>('input, select, textarea, button').forEach((el) => { el.disabled = true; });
    // Le pied du formulaire (enregistrer, aperçu) n'a pas cours en lecture.
    const pied = document.querySelector<HTMLElement>('#execSlider .exec-slider-footer');
    if (pied) pied.style.display = 'none';
  });
}

export function execProcBasculerEdition(): void {
  proc().observations = valeurChamp('exec_proc_observations');
  proc().editionAutorisee = !proc().editionAutorisee;
  execProcAfficher();
}
