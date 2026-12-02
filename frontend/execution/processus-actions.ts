// OASIS — « Exécution de la Surveillance » (SURV) : les actions du processus —
// la boîte qui confirme un passage d'étape, les transitions de la
// notification, le renvoi, le rejet, l'impression de la fiche, la
// confirmation de l'activité, et les enveloppes que l'ancien posait au
// chargement sur les actions du dossier et des notifications (ADR-003, 5.c —
// n° 5.f.171).
//
// Porté à la lettre depuis `exec-processus.js`. Les enveloppes se posent par
// `installerActions()`, que le sas appelle au rang où l'ancien les posait :
// chaque fonction enveloppée est lue sur `window` **à ce moment-là**, et
// remplacée sur `window` — par `Reflect`, qui lit et écrit `window[nom]` comme
// l'ancien, sans typer chacune. Une enveloppe appelée sans receveur (un
// `onclick`) transmet `window`, comme le faisait l'ancien, écrit hors mode
// strict : `this ?? window`.
import { datesValider, escAttr, esc, execApiRacine, icones, te, toastDe } from './partage';
import { apiDe, messageOpt } from './partage-constatations';
import { saisirDe } from './partage-processus';
import { EXEC_PROC, EXEC_PROC_DATES, execProcEtat, execProcLibelleEtape, proc } from './processus-etat';
import { execProcEnAction, valeurChamp } from './processus-coiffe';
import { execProcAfficher, execProcCharger, execProcRecharger } from './processus-ouverture';
import type { DialogueProc, NotifProc } from './processus-types';

// ══════════════════════════════════════
//  Confirmation avant de franchir une étape
// ══════════════════════════════════════
// Franchir une étape engage le circuit : chaque passage se confirme dans une
// boîte de dialogue qui rappelle l'étape quittée et celle qui s'ouvre.
// `saisie` ajoute un champ d'observations : la promesse rend alors le texte
// saisi (chaîne, éventuellement vide) plutôt que `true`.
export function execProcConfirmer({ titre, message, depuis, vers, libelle, saisie }: DialogueProc): Promise<string | boolean> {
  return new Promise((resoudre) => {
    const fond = document.createElement('div');
    fond.className = 'exec-proc-dialogue-fond';
    fond.innerHTML = `
      <div class="exec-proc-dialogue" role="dialog" aria-modal="true">
        <h4>${esc(titre)}</h4>
        <p>${esc(message)}</p>
        ${depuis && vers ? `<div class="exec-proc-dialogue-fil">
          <span>${esc(depuis)}</span>${icones().next || '→'}<span class="vers">${esc(vers)}</span>
        </div>` : ''}
        ${saisie ? `<label class="form-label">${esc(saisie.label || '')}</label>
          <textarea class="form-control exec-proc-dialogue-saisie" rows="4"
            placeholder="${escAttr(saisie.placeholder || '')}"></textarea>` : ''}
        <div class="exec-proc-dialogue-actions">
          <button class="btn btn-outline btn-sm" data-rep="non">${te('cancel')}</button>
          <button class="btn btn-primary btn-sm" data-rep="oui">${esc(libelle || 'Confirmer')}</button>
        </div>
      </div>`;
    const champ = (): HTMLTextAreaElement | null => fond.querySelector('.exec-proc-dialogue-saisie');
    const fermer = (accepte: boolean): void => {
      const valeur = saisie && accepte ? (champ() || {} as { value?: string }).value || '' : false;
      fond.remove();
      resoudre(saisie ? valeur : accepte);
    };
    fond.addEventListener('click', (ev) => {
      const rep = (ev.target as Element).closest<HTMLElement>('[data-rep]');
      if (rep) fermer(rep.dataset.rep === 'oui');
      else if (ev.target === fond) fermer(false);
    });
    document.body.appendChild(fond);
    requestAnimationFrame(() => (champ() || fond.querySelector<HTMLElement>('[data-rep="oui"]') || {} as { focus?: () => void }).focus?.());
  });
}

// Les écrans repris de PESSCO posent leur propre confirmation : la boîte du
// processus l'a déjà posée, on ne demande pas deux fois. Ils passent par la
// boîte du socle, `oasisConfirmer` — c'est elle qui répond oui le temps de
// l'action, non plus le `confirm()` du navigateur qu'ils n'appellent plus.
export async function execProcSansConfirm<T>(fn: () => T, reponsePrompt?: string): Promise<Awaited<T>> {
  const confirmerOrig = window.oasisConfirmer;
  const saisirOrig = window.oasisSaisir;
  window.oasisConfirmer = async () => true;
  // Une réponse déjà recueillie par le volet — les observations d'un
  // amendement — tient lieu de saisie : l'écran repris ne la redemande pas.
  if (reponsePrompt !== undefined) window.oasisSaisir = async () => reponsePrompt;
  try { return await fn(); } finally { Reflect.set(window, 'oasisConfirmer', confirmerOrig); Reflect.set(window, 'oasisSaisir', saisirOrig); }
}

// ══════════════════════════════════════
//  Actions
// ══════════════════════════════════════
export function execProcDeclencher(): void {
  proc().sousEtape = 'soumission';
  proc().editionAutorisee = true;
  execProcAfficher();
}

// Transitions simples de la notification : soumettre, valider, transmettre.
// La transmission clôt l'étape Notification : elle demande confirmation.
// `cleMessage` est une clé de traduction, non une phrase : le bouton qui
// appelle cette action est écrit dans du HTML, et la langue peut changer entre
// le rendu du bouton et le clic.
export async function execProcAction(action: string, cleMessage: string): Promise<void> {
  if (action === 'send') {
    const ok = await execProcConfirmer({
      titre: te('proc_transmettre_notification'),
      message: te('proc_transmettre_notification_msg'),
      depuis: execProcLibelleEtape('notification'), vers: execProcLibelleEtape('confirmation'),
      libelle: te('transmettre'),
    });
    if (!ok) return;
  }
  try {
    await apiDe()(`${execApiRacine()}/notifications/${(proc().notif as NotifProc).id}/${action}`, { method: 'PUT', body: '{}' });
    toastDe()(te(cleMessage), 'success');
    proc().sousEtape = null;   // la sous-étape suivante devient la courante
    await execProcRecharger();
  } catch (e) {
    toastDe()(messageOpt(e) || te('action_impossible'), 'error');
  }
}

// Certaines actions du formulaire Dossier font franchir une étape du fil : le
// volet du processus doit suivre, plutôt que rester sur l'étape quittée.
// Chaque entrée : action du formulaire Dossier → jalon qu'elle franchit et
// étape à ouvrir ensuite. Le passage n'a lieu que si le jalon est bien
// atteint : une action annulée laisse le fil en place.
// Clés de traduction, non phrases : la table est lue au chargement, la
// confirmation s'ouvre au clic, et la langue a pu changer entre les deux.
const EXEC_PROC_APRES: Record<string, { jalon: string; suivante: string; titre: string; message: string; libelle: string }> = {
  execCloseRealisation: { jalon: 'realisation', suivante: 'rapport',
    titre: 'proc_cloturer_execution',
    message: 'proc_cloturer_execution_msg',
    libelle: 'proc_cloturer_execution_btn' },
  execSubmitDossier: { jalon: 'rapport', suivante: 'validation',
    titre: 'proc_soumettre_rapport',
    message: 'proc_soumettre_rapport_msg',
    libelle: 'soumettre' },
  execValidateRapport: { jalon: 'validation', suivante: 'transmission',
    titre: 'proc_valider_rapport',
    message: 'proc_valider_rapport_msg',
    libelle: 'valider' },
};

// Renvoi d'une notification validée vers la soumission, pour correction.
//
// ── Le motif se demande par la boîte du socle, non par `window.prompt` ──
//
// C'était la seule de tout le module : `exec-notifications.js` demande le motif
// d'un **rejet** par `oasisSaisir`, et ce renvoi-ci — le même geste, à une
// étape près — passait par la boîte native du navigateur. Elle n'est ni
// traduite, ni aux couleurs de l'application, ni lisible par la suite qui
// éprouve l'écran : le navigateur l'ouvre hors de la page.
//
// Deux autres subsistent dans le dépôt, hors de ce module — un `window.confirm`
// dans RAMP et un `window.prompt` au portail. Elles sont nommées dans l'ADR
// plutôt que corrigées au passage.
export async function execProcRenvoyerSoumission(): Promise<void> {
  const motif = await saisirDe()(te('proc_motif_renvoi_invite'), {
    titre: te('renvoyer'), libelle: te('renvoyer'),
  });
  if (motif === null) return;                       // renvoi annulé
  try {
    await apiDe()(`${execApiRacine()}/notifications/${(proc().notif as NotifProc).id}/cancel`, {
      method: 'PUT', body: JSON.stringify({ motif: motif || te('proc_corrections_demandees') }),
    });
    toastDe()(te('notif_renvoyee_soumission'), 'success');
    proc().sousEtape = null;
    await execProcRecharger('notification');
  } catch (e) {
    toastDe()(messageOpt(e) || te('renvoi_impossible'), 'error');
  }
}

// Impression de la fiche affichée : la mise en page du volet est reprise telle
// quelle dans une fenêtre d'impression, avec les styles du module.
export function execProcImprimerFiche(): void {
  const fiche = document.querySelector('.exec-proc-hote');
  if (!fiche) return;
  const f = window.open('', '_blank', 'width=900,height=1000');
  if (!f) { toastDe()(te('popup_bloque'), 'error'); return; }
  f.document.open();
  f.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
    <title>${te('fiche_notification')}</title>
    <link rel="stylesheet" href="/shared/css/oasis-module.css">
    <link rel="stylesheet" href="/modules/execution/css/exec-styles.css">
    <style>body{margin:0;padding:1.5rem;background:#fff;}@page{margin:14mm;}</style>
    </head><body>${fiche.innerHTML}</body></html>`);
  f.document.close();
  f.onload = () => setTimeout(() => { try { f.focus(); f.print(); } catch (e) { /* impression annulée */ } }, 250);
}

// Le rejet reprend les observations saisies : l'initiateur sait quoi corriger.
export async function execProcRejeter(): Promise<void> {
  const motif = valeurChamp('exec_proc_observations');
  try {
    await apiDe()(`${execApiRacine()}/notifications/${(proc().notif as NotifProc).id}/reject`, {
      method: 'PUT', body: JSON.stringify({ motif }),
    });
    toastDe()(te('notif_renvoyee_initiateur'), 'success');
    proc().sousEtape = null;
    proc().observations = '';
    proc().editionAutorisee = false;
    await execProcRecharger();
  } catch (e) {
    toastDe()(messageOpt(e) || te('rejet_impossible'), 'error');
  }
}

export async function execProcValiderAccord(): Promise<void> {
  const val = valeurChamp;
  if (!datesValider()(EXEC_PROC_DATES)) return;
  const ok = await execProcConfirmer({
    titre: te('activite_confirmee_titre'),
    message: te('proc_confirmer_activite_msg'),
    depuis: execProcLibelleEtape('confirmation'), vers: execProcLibelleEtape('realisation'),
    libelle: te('activite_confirmee_titre'),
  });
  if (!ok) return;
  try {
    await apiDe()(`${execApiRacine()}/notifications/${(proc().notif as NotifProc).id}/validate-accord`, {
      method: 'PUT',
      body: JSON.stringify({
        date_debut_effective: val('exec_proc_debut'),
        date_fin_effective: val('exec_proc_fin'),
        perimetre_valide: val('exec_proc_perimetre'),
      }),
    });
    toastDe()(te('activite_confirmee'), 'success');
    proc().sousEtape = null;
    await execProcRecharger('realisation');
  } catch (e) {
    toastDe()(messageOpt(e) || te('validation_impossible'), 'error');
  }
}

/**
 * Les enveloppes que l'ancien posait au chargement, dans son ordre : les
 * actions du dossier qui font franchir une étape, la transmission du rapport
 * et la clôture du dossier, l'amendement d'un rapport, puis les écrans repris
 * de PESSCO qui refermaient le volet après un enregistrement.
 */
export function installerActions(): void {
  Object.entries(EXEC_PROC_APRES).forEach(([nom, { jalon, suivante, titre, message, libelle }]) => {
    const orig: unknown = Reflect.get(window, nom);
    if (typeof orig !== 'function') return;
    Reflect.set(window, nom, async function (this: unknown, ...args: unknown[]) {
      if (!EXEC_PROC || !EXEC_PROC.actif) return orig.apply(this ?? window, args);
      const ok = await execProcConfirmer({
        titre: te(titre), message: te(message), libelle: te(libelle),
        depuis: execProcLibelleEtape(jalon === 'realisation' ? 'realisation' : jalon),
        vers: execProcLibelleEtape(suivante),
      });
      if (!ok) return undefined;
      const r = await execProcEnAction(() => execProcSansConfirm(() => orig.apply(this ?? window, args)));
      const { notif, dossier } = await execProcCharger(proc().activiteId, proc().notifId);
      proc().notif = notif;
      proc().dossier = dossier;
      if (execProcEtat(notif, dossier).faites[jalon]) {
        proc().etape = suivante;
        proc().sousEtape = null;
      }
      execProcAfficher();
      return r;
    });
  });

  // Dernière étape : la transmission du rapport, puis la clôture du dossier,
  // achèvent le circuit. L'une et l'autre se confirment aussi.
  ([['execSendRapportValidated', {
    titre: 'proc_transmettre_rapport',
    message: 'proc_transmettre_rapport_msg',
    libelle: 'transmettre',
  }], ['execCloseDossier', {
    titre: 'proc_cloturer_dossier',
    message: 'proc_cloturer_dossier_msg',
    depuis: 'proc_etape_transmission_court', vers: 'cloture_court', libelle: 'cloturer',
  }]] as [string, Record<string, string>][]).forEach(([nom, cles]) => {
    const orig: unknown = Reflect.get(window, nom);
    if (typeof orig !== 'function') return;
    Reflect.set(window, nom, async function (this: unknown, ...args: unknown[]) {
      if (!EXEC_PROC || !EXEC_PROC.actif) return orig.apply(this ?? window, args);
      // Les clés se traduisent ici : la table est lue au chargement du module.
      const dialogue = Object.fromEntries(Object.entries(cles).map(([k, v]) => [k, te(v)]));
      if (!await execProcConfirmer(dialogue)) return undefined;
      const r = await execProcEnAction(() => execProcSansConfirm(() => orig.apply(this ?? window, args)));
      await execProcRecharger(proc().etape);
      return r;
    });
  });

  // Amendement d'un rapport transmis ou validé : les observations se saisissent
  // dans la boîte du processus, non dans une invite du navigateur, et le circuit
  // revient à l'étape Rapport, où la nouvelle version se rédige.
  const _execProcAmender: unknown = Reflect.get(window, 'execAmendRapport');
  if (typeof _execProcAmender === 'function') {
    Reflect.set(window, 'execAmendRapport', async function (this: unknown, ...args: unknown[]) {
      if (!EXEC_PROC || !EXEC_PROC.actif) return _execProcAmender.apply(this ?? window, args);
      const observations = await execProcConfirmer({
        titre: te('proc_amender_rapport'),
        message: te('proc_amender_rapport_msg'),
        depuis: execProcLibelleEtape(proc().etape as string), vers: execProcLibelleEtape('rapport'),
        libelle: te('proc_renvoyer_redaction'),
        saisie: { label: te('proc_points_reprendre'), placeholder: te('proc_observations_redacteur') },
      });
      if (observations === false) return undefined;
      const r = await execProcEnAction(() => execProcSansConfirm(() => _execProcAmender.apply(this ?? window, args), observations as string));
      proc().sousEtape = null;
      await execProcRecharger('rapport');
      return r;
    });
  }

  // Les écrans repris de PESSCO referment le volet après un enregistrement et
  // reviennent à la liste. Dans le processus, on reste sur l'activité : le volet
  // est maintenu et l'étape est réaffichée avec son état à jour.
  ['execSaveNotificationDraft', 'execSubmitNotificationForValidation',
    'execSendExchangeMessage', 'execValidateAccord'].forEach((nom) => {
    const orig: unknown = Reflect.get(window, nom);
    if (typeof orig !== 'function') return;
    Reflect.set(window, nom, async function (this: unknown, ...args: unknown[]) {
      if (!EXEC_PROC || !EXEC_PROC.actif) return orig.apply(this ?? window, args);
      const r = await execProcEnAction(() => orig.apply(this ?? window, args));
      await execProcRecharger(proc().etape);
      return r;
    });
  });
}
