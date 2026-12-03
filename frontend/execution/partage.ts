// OASIS — « Exécution de la Surveillance » (SURV) : ce que les paquets de SURV
// partagent, lu sur la page et non importé (ADR-003, 5.c — n° 5.f.154).
//
// Chaque sas de SURV est un **paquet séparé**, chargé à la position du fichier
// qu'il remplace. Un paquet qui importerait `traductions.ts` emporterait sa
// propre copie du volet français : la leçon de PLAN, de CARE, de PR et de RAMP
// (n° 5.f.104, 5.f.117, 5.f.129, 5.f.142). Seul le sas `exec-i18n` importe sa
// source, et la publie. Les autres la lisent ici, sur `window`, **au moment de
// l'appel**, comme les fichiers en JavaScript la lisaient par son nom.
//
// ── L'état, les icônes, la racine de l'API ──
//
// `EXEC_STATE`, `EXEC_ICONS` et `EXEC_MODULE_API` étaient des `const` du premier
// niveau de `exec-app.js` : des globales lexicales, que les fichiers de SURV
// lisent par leur nom. Le sas `exec-app` les pose désormais sur `window`, au
// même rang (n° 5.f.172), où ce nom les trouve. On les lit de même — esbuild
// laisse intact un nom qu'il ne connaît pas, et la page le résout dans la
// portée globale des scripts classiques. On ne les importe pas : l'état
// cesserait d'être un. Absentes, elles lèvent `ReferenceError`, comme l'ancien.
//
// ── Les fonctions des autres fichiers ──
//
// | Nom | Défini par |
// |---|---|
// | `_esc`, `_formatDate`, `_execStatusBadge`, `_execIsAdmin`, `_execToast`, `execRefreshDynamic`, `execRenderPage`, `_execRenderFilterBar` | `exec-app.js`, des `function` du premier niveau |
// | `_execIsPrestataire`, `_escAttr` | `exec-app.js` (n° 5.f.155) |
// | `_execCanValidate`, `execShowSlider`, `execSwitchSlider` | `exec-app.js` (n° 5.f.156) |
// | `execDownloadRapport` | le sas `exec-rapports` (n° 5.f.160), lu par `fiche.ts` (n° 5.f.156) |
// | `_execGouverneModule`, `_execAdministreParc` | `exec-app.js` (n° 5.f.157) |
// | `_execRolesEquipe` | `exec-parametres.js` (n° 5.f.157) — posé sur `window` par le sas `exec-parametres` (n° 5.f.166) |
// | `execCloseSlider` | `exec-app.js`, que `exec-processus.js` **remplace** sur `window` — d'où la lecture à l'appel (n° 5.f.157) |
// | `execProcConfirmer` | `exec-processus.js` (n° 5.f.157) |
// | `_execCanContribute`, `execRacineActivite` | `exec-app.js` (n° 5.f.158) |
// | `execAvancement` | `exec-etats.js` (n° 5.f.158) |
// | `_dossierStepLabel`, `execOpenDossierSlider` | `exec-activites.js` (n° 5.f.158) |
// | `execOpenNotificationForm` | le sas `exec-notifications`, qui le déclare (n° 5.f.158, 5.f.163) |
// | `execProcGroupeHorsPlan`, `execProcStatutBadge` (`exec-processus.js`), `execAvancementBadge` (`exec-etats.js`) | lus **sous garde** `typeof … === 'function'`, sur `window`, par `plans.ts` (n° 5.f.158) |
// | `execClesDePortee`, `execDeposerPiece` | `exec-boot.js` (n° 5.f.159) |
// | `_execFormSection`, `_execCriticiteOptions`, `_execTypeCasOptions`, `_execCriticiteDelai`, `_execDl` | `exec-app.js` (n° 5.f.159) |
// | `_execFadeSliderContent` | `exec-app.js`, que `exec-processus.js` **remplace** sur `window` — d'où la lecture à l'appel (n° 5.f.159) |
// | `execExportFicheNotification` | le sas `exec-fiche` (n° 5.f.156), lu **sur `window`, en toutes lettres**, par `dossier-actions.ts`, comme l'ancien (n° 5.f.159) |
// | `execSwitchRedactionSubtab` | `exec-activites.js`, lu **sous garde** `typeof … === 'function'`, sur `window`, par `dossier-actions.ts` (n° 5.f.159) |
// | `_execIntituleRapport` | `exec-activites.js` (n° 5.f.160) |
// | `_execDocEntete`, `_execStatutLisible`, `_execDocStyles` | `exec-pac-suivi.js`, des `function` du premier niveau (n° 5.f.160) |
// | `_execDocJour`, `_execDocChamp`, `_execDocSection`, `_execDocTexte` | `exec-pac-suivi.js`, des **`const`** : des globales lexicales, que `exportations.ts` appelle par leur nom nu — absentes, elles lèvent `ReferenceError` avant d'évaluer leurs arguments, comme l'ancien (n° 5.f.160) — posées sur `window` par le sas `exec-pac-suivi`, où ce nom les trouve (n° 5.f.165) |
// | `execRefreshChecklists` | `exec-parametres.js` (n° 5.f.162) — posé sur `window` par le sas `exec-parametres` (n° 5.f.166) |
// | `_daysUntil`, `_daysUntilBadge`, `_formatDatetime` | `exec-app.js` (n° 5.f.163) |
// | `execProcLigne` | `exec-processus.js`, un **`const`** : une globale lexicale, que `notifications-echanges.ts` appelle par son nom nu, comme l'ancien (n° 5.f.163) |
// | `_showNotificationPreview` | le sas `exec-fiche` (n° 5.f.156), lu par les notifications (n° 5.f.163) |
// | `_execIsAAC`, `_execGraviteBadge`, `execPrendreRetour` | `exec-app.js` (n° 5.f.164) |
// | `_execCommentaireSuiviHtml`, `_execSuiviHtml`, `_execPacInstallerDiscussions`, `execPacTeinteResultats` | `exec-pac-suivi.js`, des `function` du premier niveau (n° 5.f.164) |
// | `EXEC_PAC_ITEMS_COMMENTABLES` | `exec-pac-suivi.js`, un **`const`** : une globale lexicale, que `pac-sections.ts` lit par son nom nu, comme l'ancien (n° 5.f.164) — posé sur `window` par le sas `exec-pac-suivi`, où ce nom le trouve (n° 5.f.165) |
// | `_execCommentModal` | `exec-constatations.js`, lu par le suivi du PAC (n° 5.f.165) |
// | `_execPacMotifs`, `_collectProofsFromContainer`, `execOpenPACSlider` | le sas `exec-pac` (n° 5.f.164), lus par le suivi du PAC (n° 5.f.165) |
// | `_execNorm` | `exec-app.js`, lu par les paramètres (n° 5.f.166) |
// | `execRenderDelaisTab`, `execRenderAutresParametresTab` | `exec-etats.js`, lus par la page des paramètres (n° 5.f.166) |
// | `execNotifDeActivite`, `execLoadData` | `exec-app.js`, lus par les états (n° 5.f.167) |
// | `execProcStatutBadge` | `exec-processus.js`, lu **sans garde** par les états (n° 5.f.167) |
// | `execRenderRolesEquipeTab` | le sas `exec-parametres` (n° 5.f.166), lu par l'onglet des autres paramètres (n° 5.f.167) |
// | `execSaveDossier` | le sas `exec-dossier-actions` (n° 5.f.159), lu par la soumission du dossier (n° 5.f.168) |
// | `execProcRecharger` | `exec-processus.js`, une `function` du premier niveau, lue **sous garde** `typeof … === 'function'`, sur `window`, par la transmission (n° 5.f.168) |
// | `oasisJour` | le socle (`oasis-dates`) |
// | `oasisDatesLier`, `oasisDatesValider` | le socle (`oasis-dates`, n° 5.f.163) |
// | `oasisHorodatage` | le socle (`oasis-dates`, n° 5.f.162) |
// | `oasisEsc`, `oasisTelecharger`, `oasisMessageErreur` | le socle (`commun`, n° 5.f.162) ; `oasisEsc` est lu **comme valeur** en tête de cinq fonctions — `escSocle()` la rend, au même endroit |
// | `oasisToast`, `oasisSaisir` | le socle (`oasis-toast`) ; `exec-processus.js` **remplace un instant** `oasisSaisir` sur `window` (n° 5.f.159) |
// | `api` | `exec-boot.js`, une `function` du premier niveau |
// | `shellShowModal`, `shellCloseModal`, `shellShowToast` | `exec-boot.js`, la fenêtre et les annonces de la coquille (n° 5.f.155) |
// | `oasisConfirmer` | le socle (`oasis-toast`) ; `exec-processus.js` le **remplace un instant** sur `window`, d'où la lecture à l'appel |
// | `te` | le sas `exec-i18n` (n° 5.f.153) |
//
// Ce que la table attribue à `exec-app.js`, le sas `exec-app` le pose sur
// `window` depuis le n° 5.f.172, sous les mêmes noms et au même rang ; ce
// qu'elle attribue à `exec-boot.js`, le sas `exec-boot` depuis le n° 5.f.173.
//
// Une `function` du premier niveau d'un script classique **est** une propriété
// de `window` : la lire sur `window` au moment de l'appel, c'est lire ce que
// le nom nu aurait trouvé. Les relais transmettent **les arguments reçus, et
// eux seuls** (la leçon de RAMP, n° 5.f.143).

import type {
  FiltresExec, EtatExec,
} from './types';
// Les formes lues, dans `types.ts` (n° 5.f.161) : réexportées pour que
// les fichiers qui les importent d'ici n'aient pas à changer.
export type {
  Prestataire, AacExec, Domaine, Secteur, Poste, Inspecteur,
  NotificationExec, ActivitePlan, PlanExec, FicheNotification, Dossier, Exigence,
  ConstatationExec, RapportExec, TriExec, FiltresExec, EtatExec,
} from './types';

declare const EXEC_STATE: EtatExec;
declare const EXEC_ICONS: Record<string, string>;
declare const EXEC_MODULE_API: string;

/** L'état de l'écran, lu au moment de l'appel. */
export const execEtat = (): EtatExec => EXEC_STATE;
/** Les icônes du module (`EXEC_ICONS`). */
export const icones = (): Record<string, string> => EXEC_ICONS;
/** La racine de l'API du module (`EXEC_MODULE_API`). */
export const execApiRacine = (): string => EXEC_MODULE_API;

declare global {
  interface Window {
    // `exec-app.js` : des `function` du premier niveau, donc sur `window`.
    _esc?: (v: unknown) => string;
    _formatDate?: (d: unknown) => string;
    _execStatusBadge?: (status: unknown) => string;
    _execIsAdmin?: () => boolean;
    _execToast?: (message: unknown, type?: string) => unknown;
    execRefreshDynamic?: () => Promise<unknown>;
    // `exec-app.js` : le délai avant une date, son badge, une date et son heure (n° 5.f.163).
    _daysUntil?: (d: unknown) => number | null;
    _daysUntilBadge?: (d: unknown) => string;
    _formatDatetime?: (d: unknown) => string;
    // `exec-parametres.js` : les checklists, relues (n° 5.f.162).
    execRefreshChecklists?: () => Promise<unknown>;
    execRenderPage?: () => void;
    _execRenderFilterBar?: (onchangeFunc: string, opts?: Record<string, unknown>) => string;
    _execIsPrestataire?: () => boolean;
    _execCanValidate?: () => boolean;
    execShowSlider?: (title: string, bodyHtml: string, footerHtml: string, size?: string) => void;
    execSwitchSlider?: (title: string, bodyHtml: string, footerHtml: string, size?: string) => void;
    _execGouverneModule?: () => boolean;
    _execAdministreParc?: () => boolean;
    execCloseSlider?: (immediate?: boolean) => void;
    _execCanContribute?: () => boolean;
    execRacineActivite?: (activite: unknown) => string;
    _execFormSection?: (letter: string, titleKey: string, bodyHtml: string, expanded?: unknown, badge?: unknown, aide?: unknown) => string;
    _execCriticiteOptions?: (selected: unknown) => string;
    _execTypeCasOptions?: (selected: unknown, includeEmpty?: unknown) => string;
    _execCriticiteDelai?: (criticiteValue: unknown) => string;
    _execDl?: (p: unknown) => string;
    _execFadeSliderContent?: (title: string, bodyHtml: string, footerHtml: string, size?: string) => void;
    // `exec-etats.js` : l'avancement d'une activité, et son badge.
    execAvancement?: (notif: unknown, dossier: unknown) => string;
    execAvancementBadge?: (notif: unknown, dossier: unknown) => string;
    // `exec-activites.js` : l'étape d'un dossier, et son volet.
    _dossierStepLabel?: (dossier: unknown) => string;
    execOpenDossierSlider?: (dossierId: unknown, activeTab?: string) => Promise<unknown>;
    execSwitchRedactionSubtab?: (dossierId: unknown, subtabId: string) => void;
    // `exec-processus.js` : la section hors plan, et le statut dans le circuit.
    execProcGroupeHorsPlan?: (F: FiltresExec) => string;
    execProcStatutBadge?: (notif: unknown, dossier: unknown) => string;
    // `exec-parametres.js` : les rôles de l'équipe d'audit.
    _execRolesEquipe?: () => string[];
    // `exec-processus.js` : la boîte de confirmation du circuit.
    execProcConfirmer?: (o: { titre: string; message: string; libelle: string; saisie?: { label: string; placeholder: string } }) => Promise<unknown>;
    // le sas `exec-rapports` : le document du rapport, rendu sur demande.
    execDownloadRapport?: (rapportId: unknown, autoPrint?: unknown, retournerHtml?: unknown) => Promise<string | undefined>;
    // `exec-activites.js` : l'intitulé du rapport choisi au dossier.
    _execIntituleRapport?: (dossier: unknown, defaut: string) => string;
    // `exec-pac-suivi.js` : l'en-tête, le statut lisible et la feuille des fiches.
    _execDocEntete?: (titre: string, reference: string, statut: string) => string;
    _execStatutLisible?: (statut: unknown) => string;
    _execDocStyles?: () => string;
    // `exec-boot.js` : la fenêtre et les annonces de la coquille.
    shellShowModal?: (title: string, bodyHtml: string, footerHtml?: string) => void;
    shellCloseModal?: () => void;
    shellShowToast?: (message: unknown, type?: string) => unknown;
    // `exec-boot.js` : les clés de portée, et le dépôt d'une pièce.
    execClesDePortee?: (ids: unknown, source?: unknown) => Set<string>;
    execDeposerPiece?: (fichier: unknown, intitule?: unknown) => Promise<{ filename?: string; path?: string; size?: number }>;
    // `exec-app.js` : l'Autorité, le badge de gravité, la provenance du volet (n° 5.f.164).
    _execIsAAC?: () => boolean;
    _execGraviteBadge?: (gravite: unknown) => string;
    execPrendreRetour?: (cle: unknown) => void;
    // `exec-pac-suivi.js` : le fil de suivi, les suivis, les discussions, la teinte (n° 5.f.164).
    _execCommentaireSuiviHtml?: (c: unknown, editable: unknown, rang: number, dernier: boolean) => string;
    _execSuiviHtml?: (s: unknown, editable: unknown) => string;
    _execPacInstallerDiscussions?: (fncId: unknown, echanges: unknown, soldee: unknown) => void;
    execPacTeinteResultats?: () => void;
    // `exec-constatations.js` : la fenêtre du motif (n° 5.f.165).
    _execCommentModal?: (titre: string, couleur: string, siConfirme: (motif: string) => unknown) => void;
    // `exec-app.js` : une valeur ramenée à sa forme comparable (n° 5.f.166).
    _execNorm?: (v: unknown) => string;
    // `exec-etats.js` : les onglets Délais et Autres paramètres (n° 5.f.166).
    execRenderDelaisTab?: () => string;
    execRenderAutresParametresTab?: () => string;
    // `exec-app.js` : la notification d'une activité, par sa lignée, et le
    // chargement complet des données (n° 5.f.167).
    execNotifDeActivite?: (activite: unknown, notifications: unknown) => unknown;
    execLoadData?: () => Promise<unknown>;
    // `exec-processus.js` : le volet du processus, relu sur une étape (n° 5.f.168).
    execProcRecharger?: (etape?: string) => Promise<unknown>;
    // `_escAttr` est déclaré par PLAN (`planification/globales/pl-actions.ts`),
    // sous la même forme.
    // `api` (que `exec-boot.js` définit, et qui recouvre celui du socle) et
    // `oasisConfirmer` sont déclarés par le socle (`socle/globales/oasis-utils.ts`,
    // `socle/toast.ts`).
  }
}

/**
 * Un nom qu'un autre script de la page publie, exigé au moment de l'appel.
 * L'ancien code le lisait par son nom nu, et levait `ReferenceError` s'il
 * manquait ; celui-ci lève une erreur qui dit lequel.
 */
export function requis<K extends keyof Window>(nom: K): NonNullable<Window[K]> {
  const v = window[nom];
  if (v === undefined || v === null) {
    throw new Error(`SURV : « ${String(nom)} » manque — le fichier qui le définit n’est pas chargé.`);
  }
  return v as NonNullable<Window[K]>;
}

/** Un libellé de SURV (`te`, sas `exec-i18n`). */
export function te(...args: [cle: string, ...valeurs: unknown[]]): string {
  return requis('te')(...args);
}
/** Une valeur échappée pour le texte (`_esc`). */
export function esc(...args: [v: unknown]): string {
  return requis('_esc')(...args);
}
/** Une date, lisible (`_formatDate`). */
export function dateLisible(...args: [d: unknown]): string {
  return requis('_formatDate')(...args);
}
/** Le badge d'un statut (`_execStatusBadge`). */
export function badgeStatut(...args: [status: unknown]): string {
  return requis('_execStatusBadge')(...args);
}
/** Le compte gouverne-t-il le module (`_execIsAdmin`) ? */
export function estAdmin(): boolean {
  return requis('_execIsAdmin')();
}
/** Un retour d'action (`_execToast`). */
export function toast(...args: [message: unknown, type?: string]): unknown {
  return requis('_execToast')(...args);
}
/** Les données dynamiques, relues (`execRefreshDynamic`). */
export function rafraichir(): Promise<unknown> {
  return requis('execRefreshDynamic')();
}
/** La page courante, redessinée (`execRenderPage`). */
export function dessinerPage(): void {
  requis('execRenderPage')();
}
/** La barre de filtres (`_execRenderFilterBar`). */
export function barreFiltres(...args: [onchangeFunc: string, opts?: Record<string, unknown>]): string {
  return requis('_execRenderFilterBar')(...args);
}
/** Le compte est-il celui d'un organisme surveillé (`_execIsPrestataire`) ? */
export function estPrestataire(): boolean {
  return requis('_execIsPrestataire')();
}
/** Une valeur échappée pour un attribut (`_escAttr`). */
export function escAttr(...args: [v: unknown]): string {
  return requis('_escAttr')(...args);
}
/** La fenêtre de la coquille, ouverte (`shellShowModal`). */
export function ouvrirFenetre(...args: [title: string, bodyHtml: string, footerHtml?: string]): void {
  requis('shellShowModal')(...args);
}
/** La fenêtre de la coquille, fermée (`shellCloseModal`). */
export function fermerFenetre(): void {
  requis('shellCloseModal')();
}
/** Une annonce de la coquille (`shellShowToast`). */
export function annoncer(...args: [message: unknown, type?: string]): unknown {
  return requis('shellShowToast')(...args);
}
/** Le message d'une erreur levée : lu sans garde, comme l'ancien lisait `e.message` (la règle de RAMP). */
export const messageDe = (e: unknown): string | undefined => (e as { message?: string }).message;
/** Le compte valide-t-il (`_execCanValidate`) ? */
export function peutValider(): boolean {
  return requis('_execCanValidate')();
}
/** Le jour, en `AAAA-MM-JJ` (`oasisJour`, le socle). */
export function jour(...args: [d?: Date]): string {
  return requis('oasisJour')(...args);
}
/** Le volet, ouvert (`execShowSlider`). */
export function ouvrirVolet(...args: [title: string, bodyHtml: string, footerHtml: string, size?: string]): void {
  requis('execShowSlider')(...args);
}
/** Le volet, remplacé sur place (`execSwitchSlider`). */
export function basculerVolet(...args: [title: string, bodyHtml: string, footerHtml: string, size?: string]): void {
  requis('execSwitchSlider')(...args);
}
/** Le document d'un rapport (`execDownloadRapport`, le sas `exec-rapports`). */
export function documentRapport(...args: [rapportId: unknown, autoPrint?: boolean, retourner?: boolean]): Promise<string> {
  // Il rend `undefined` quand le rapport manque : `fiche.ts` le lit dans un
  // `try`, où le `replace` qui suit lève — comme l'ancien.
  return requis('execDownloadRapport')(...args) as Promise<string>;
}
/** Une requête (`api`, `exec-boot.js`). */
export function api(...args: [path: string, options?: RequestInit]): Promise<unknown> {
  return requis('api')(...args);
}
/** Une confirmation (`oasisConfirmer`, lue à l'appel). */
export function confirmer(...args: [message: string]): Promise<boolean> {
  return requis('oasisConfirmer')(...args);
}
/** Le compte gouverne-t-il le module (`_execGouverneModule`) ? */
export function gouverneModule(): boolean {
  return requis('_execGouverneModule')();
}
/** Le compte administre-t-il le parc (`_execAdministreParc`) ? */
export function administreParc(): boolean {
  return requis('_execAdministreParc')();
}
/** Le volet, fermé (`execCloseSlider`, lu à l'appel). */
export function fermerVolet(...args: [immediate?: boolean]): void {
  requis('execCloseSlider')(...args);
}
/** Les rôles de l'équipe d'audit (`_execRolesEquipe`, `exec-parametres.js`). */
export function rolesEquipe(): string[] {
  return requis('_execRolesEquipe')();
}
/** La confirmation du circuit (`execProcConfirmer`, `exec-processus.js`). */
export function confirmerProcessus(...args: [o: { titre: string; message: string; libelle: string; saisie?: { label: string; placeholder: string } }]): Promise<unknown> {
  return requis('execProcConfirmer')(...args);
}
/** Le compte contribue-t-il (`_execCanContribute`) ? */
export function peutContribuer(): boolean {
  return requis('_execCanContribute')();
}
/** La lignée d'une activité (`execRacineActivite`). */
export function racineActivite(...args: [activite: unknown]): string {
  return requis('execRacineActivite')(...args);
}
/** Le niveau d'avancement d'une activité (`execAvancement`, `exec-etats.js`). */
export function avancement(...args: [notif: unknown, dossier: unknown]): string {
  return requis('execAvancement')(...args);
}
/** L'étape d'un dossier, en clair (`_dossierStepLabel`, `exec-activites.js`). */
export function etapeDossier(...args: [dossier: unknown]): string {
  return requis('_dossierStepLabel')(...args);
}
/** Le volet d'un dossier (`execOpenDossierSlider`, `exec-activites.js`). */
export function ouvrirDossier(...args: [dossierId: unknown, activeTab?: string]): Promise<unknown> {
  return requis('execOpenDossierSlider')(...args);
}
/** Le formulaire d'une notification (`execOpenNotificationForm`, sas `exec-notifications`). */
export function ouvrirFormulaireNotification(...args: [data: Record<string, unknown>]): void {
  requis('execOpenNotificationForm')(...args);
}
/** Une saisie (`oasisSaisir`, le socle, lue à l'appel). */
export function saisir(...args: Parameters<NonNullable<Window['oasisSaisir']>>): Promise<string | null> {
  return requis('oasisSaisir')(...args);
}
/** Une annonce du socle (`oasisToast`). */
export function annonceSocle(...args: [message: unknown, type?: string]): unknown {
  return requis('oasisToast')(...args);
}
/** Les clés de portée d'identifiants (`execClesDePortee`, `exec-boot.js`). */
export function clesDePortee(...args: [ids: unknown, source?: unknown]): Set<string> {
  return requis('execClesDePortee')(...args);
}
/** Une pièce déposée (`execDeposerPiece`, `exec-boot.js`). */
export function deposerPiece(...args: [fichier: unknown, intitule?: unknown]): Promise<{ filename?: string; path?: string; size?: number }> {
  return requis('execDeposerPiece')(...args);
}
/** Une section lettrée de formulaire (`_execFormSection`). */
export function sectionFormulaire(...args: [letter: string, titleKey: string, bodyHtml: string, expanded?: unknown, badge?: unknown, aide?: unknown]): string {
  return requis('_execFormSection')(...args);
}
/** Les options de criticité (`_execCriticiteOptions`). */
export function optionsCriticite(...args: [selected: unknown]): string {
  return requis('_execCriticiteOptions')(...args);
}
/** Les options de type de cas (`_execTypeCasOptions`). */
export function optionsTypeCas(...args: [selected: unknown, includeEmpty?: unknown]): string {
  return requis('_execTypeCasOptions')(...args);
}
/** Le délai de clôture d'une criticité (`_execCriticiteDelai`). */
export function delaiCriticite(...args: [criticiteValue: unknown]): string {
  return requis('_execCriticiteDelai')(...args);
}
/** Le lien de téléchargement d'une pièce (`_execDl`). */
export function lienPiece(...args: [p: unknown]): string {
  return requis('_execDl')(...args);
}
/** Le contenu du volet, remplacé en fondu (`_execFadeSliderContent`, lu à l'appel). */
export function fondreVolet(...args: [title: string, bodyHtml: string, footerHtml: string, size?: string]): void {
  requis('_execFadeSliderContent')(...args);
}
/** L'intitulé du rapport choisi au dossier (`_execIntituleRapport`, `exec-activites.js`). */
export function intituleDuRapport(...args: [dossier: unknown, defaut: string]): string {
  return requis('_execIntituleRapport')(...args);
}
/** L'en-tête d'autorité des fiches (`_execDocEntete`, `exec-pac-suivi.js`) : la fonction
 * elle-même, **résolue avant ses arguments** comme le nom nu — l'un d'eux appelle
 * une autre fonction de la page (le banc l'a vu). */
export function docEntete(): NonNullable<Window['_execDocEntete']> {
  return requis('_execDocEntete');
}
/** Le libellé lisible d'un statut (`_execStatutLisible`, `exec-pac-suivi.js`). */
export function statutLisible(...args: [statut: unknown]): string {
  return requis('_execStatutLisible')(...args);
}
/** La feuille de style des fiches (`_execDocStyles`, `exec-pac-suivi.js`). */
export function docStyles(): string {
  return requis('_execDocStyles')();
}
/** L'échappement du socle (`oasisEsc`), **la fonction elle-même** : l'ancien la
 * lisait comme valeur (`const _esc2 = oasisEsc`) en tête de fonction — absente,
 * elle lève là, avant tout le reste. */
export function escSocle(): NonNullable<Window['oasisEsc']> {
  return requis('oasisEsc');
}
/** L'horodatage du socle (`oasisHorodatage`). */
export function horodatage(): string {
  return requis('oasisHorodatage')();
}
/** Un téléchargement par navigation (`oasisTelecharger`, le socle). */
export function telecharger(...args: [url: string]): void {
  requis('oasisTelecharger')(...args);
}
/** Le message d'une erreur du serveur (`oasisMessageErreur`, le socle). */
export function messageErreur(...args: Parameters<Window['oasisMessageErreur']>): string {
  return requis('oasisMessageErreur')(...args);
}
/** Les checklists, relues (`execRefreshChecklists`, `exec-parametres.js`). */
export function rafraichirChecklists(): Promise<unknown> {
  return requis('execRefreshChecklists')();
}
/** La section d'un formulaire (`_execFormSection`), **la fonction elle-même** :
 * résolue avant ses arguments, comme le nom nu — ils appellent d'autres
 * fonctions de la page (n° 5.f.163). */
export function sectionDe(): NonNullable<Window['_execFormSection']> {
  return requis('_execFormSection');
}
/** Les règles communes des dates, posées sur deux champs (`oasisDatesLier`). */
export function datesLier(...args: Parameters<Window['oasisDatesLier']>): void {
  requis('oasisDatesLier')(...args);
}
/** Les règles communes des dates, vérifiées (`oasisDatesValider`), **la
 * fonction elle-même** : résolue avant ses arguments, comme le nom nu — le
 * brouillon y lit l'état de la page. */
export function datesValider(): NonNullable<Window['oasisDatesValider']> {
  return requis('oasisDatesValider');
}
/** L'aperçu de la fiche de notification (`_showNotificationPreview`, sas `exec-fiche`). */
export function apercuNotification(...args: Parameters<NonNullable<Window['_showNotificationPreview']>>): string {
  return requis('_showNotificationPreview')(...args);
}
/** Les jours avant une date (`_daysUntil`). */
export function joursAvant(...args: [d: unknown]): number | null {
  return requis('_daysUntil')(...args);
}
/** Le badge du délai avant une date (`_daysUntilBadge`). */
export function badgeJours(...args: [d: unknown]): string {
  return requis('_daysUntilBadge')(...args);
}
/** Une date et son heure, lisibles (`_formatDatetime`). */
export function dateHeureLisible(...args: [d: unknown]): string {
  return requis('_formatDatetime')(...args);
}
/** Le compte est-il celui de l'Autorité (`_execIsAAC`) ? */
export function estAAC(): boolean {
  return requis('_execIsAAC')();
}
/** Le badge d'une gravité (`_execGraviteBadge`). */
export function badgeGravite(...args: [gravite: unknown]): string {
  return requis('_execGraviteBadge')(...args);
}
/** La provenance du volet, armée (`execPrendreRetour`). */
export function prendreRetour(...args: [cle: unknown]): void {
  requis('execPrendreRetour')(...args);
}
/** Un commentaire du fil de suivi (`_execCommentaireSuiviHtml`, `exec-pac-suivi.js`). */
export function commentaireSuiviHtml(...args: [c: unknown, editable: unknown, rang: number, dernier: boolean]): string {
  return requis('_execCommentaireSuiviHtml')(...args);
}
/** Un suivi des résultats (`_execSuiviHtml`, `exec-pac-suivi.js`). */
export function suiviHtml(...args: [s: unknown, editable: unknown]): string {
  return requis('_execSuiviHtml')(...args);
}
/** L'accès aux discussions du PAC, dans le bandeau (`_execPacInstallerDiscussions`, `exec-pac-suivi.js`). */
export function installerDiscussions(...args: [fncId: unknown, echanges: unknown, soldee: unknown]): void {
  requis('_execPacInstallerDiscussions')(...args);
}
/** La teinte des résultats du suivi (`execPacTeinteResultats`, `exec-pac-suivi.js`). */
export function teinteResultats(): void {
  requis('execPacTeinteResultats')();
}
/** L'échappement de la page (`_esc`), rendu **lui-même** : l'ancien le passait
 * comme valeur (`.map(_esc)`), lu avant l'itération — absent, il levait là,
 * même sur une liste vide (n° 5.f.165). */
export function escFonction(): NonNullable<Window['_esc']> {
  return requis('_esc');
}
/** La fenêtre qui demande un motif (`_execCommentModal`, `exec-constatations.js`),
 * **la fonction elle-même** : résolue avant ses arguments, comme le nom nu —
 * son titre se traduit (n° 5.f.165). */
export function fenetreCommentaireDe(): NonNullable<Window['_execCommentModal']> {
  return requis('_execCommentModal');
}
/** Le retour d'action (`_execToast`), **la fonction elle-même** : résolue avant
 * ses arguments, comme le nom nu — ils traduisent, et le banc l'a vu (n° 5.f.165). */
export function toastDe(): NonNullable<Window['_execToast']> {
  return requis('_execToast');
}
/** La confirmation (`oasisConfirmer`), **la fonction elle-même** : lue avant que
 * la question soit composée, comme le nom nu (n° 5.f.165). */
export function confirmerDe(): NonNullable<Window['oasisConfirmer']> {
  return requis('oasisConfirmer');
}
/** Les motifs d'amendement saisis (`_execPacMotifs`, le sas `exec-pac`). */
export function motifsPac(): ReturnType<NonNullable<Window['_execPacMotifs']>> {
  return requis('_execPacMotifs')();
}
/** Les pièces d'un conteneur (`_collectProofsFromContainer`, le sas `exec-pac`). */
export function collecterPreuves(...args: [containerId: unknown]): ReturnType<NonNullable<Window['_collectProofsFromContainer']>> {
  return requis('_collectProofsFromContainer')(...args);
}
/** Le volet de suivi du PAC (`execOpenPACSlider`, le sas `exec-pac`). */
export function ouvrirPac(...args: [fncId: unknown]): Promise<void> {
  return requis('execOpenPACSlider')(...args);
}
/** La fenêtre de la coquille (`shellShowModal`), **la fonction elle-même** :
 * résolue avant ses arguments, comme le nom nu — ils traduisent et échappent
 * (n° 5.f.166). */
export function fenetreDe(): NonNullable<Window['shellShowModal']> {
  return requis('shellShowModal');
}
/** L'annonce de la coquille (`shellShowToast`), **la fonction elle-même** :
 * résolue avant ses arguments, comme le nom nu — ils traduisent (n° 5.f.166). */
export function annoncerDe(): NonNullable<Window['shellShowToast']> {
  return requis('shellShowToast');
}
/** Le volet (`execShowSlider`), **la fonction elle-même** : résolu avant ses
 * arguments, comme le nom nu — ils traduisent (n° 5.f.166). */
export function voletDe(): NonNullable<Window['execShowSlider']> {
  return requis('execShowSlider');
}
/** La confirmation du circuit (`execProcConfirmer`, `exec-processus.js`), **la
 * fonction elle-même** : résolue avant que la question soit composée, comme le
 * nom nu (n° 5.f.166). */
export function confirmerProcessusDe(): NonNullable<Window['execProcConfirmer']> {
  return requis('execProcConfirmer');
}
/** Une valeur ramenée à sa forme comparable — minuscules, sans accents (`_execNorm`). */
export function normaliserTexte(...args: [v: unknown]): string {
  return requis('_execNorm')(...args);
}
/** L'onglet des délais des paramètres (`execRenderDelaisTab`, `exec-etats.js`). */
export function ongletDelais(): string {
  return requis('execRenderDelaisTab')();
}
/** L'onglet des autres paramètres (`execRenderAutresParametresTab`, `exec-etats.js`). */
export function ongletAutresParametres(): string {
  return requis('execRenderAutresParametresTab')();
}
/** La notification d'une activité, par sa lignée (`execNotifDeActivite`, `exec-app.js`). */
export function notifDeActivite(...args: [activite: unknown, notifications: unknown]): unknown {
  return requis('execNotifDeActivite')(...args);
}
/** Toutes les données, rechargées (`execLoadData`, `exec-app.js`). */
export function chargerDonnees(): Promise<unknown> {
  return requis('execLoadData')();
}
/** Le statut d'une activité dans le circuit (`execProcStatutBadge`, `exec-processus.js`). */
export function statutProcessus(...args: [notif: unknown, dossier: unknown]): string {
  return requis('execProcStatutBadge')(...args);
}
/** L'onglet de l'équipe d'audit (`execRenderRolesEquipeTab`, le sas `exec-parametres`). */
export function ongletRolesEquipe(): string {
  return requis('execRenderRolesEquipeTab')();
}
/** Un libellé de SURV (`te`), **la fonction elle-même** : résolue avant ses
 * arguments, comme le nom nu — ils appellent d'autres fonctions de la page
 * (n° 5.f.167). */
export function traduireDe(): NonNullable<Window['te']> {
  return requis('te');
}
/** L'échappement pour un attribut (`_escAttr`), **la fonction elle-même** :
 * résolue avant ses arguments, comme le nom nu — ils traduisent (n° 5.f.167). */
export function escAttrDe(): NonNullable<Window['_escAttr']> {
  return requis('_escAttr');
}
/** Une date lisible (`_formatDate`), **la fonction elle-même** : résolue avant
 * ses arguments, comme le nom nu — ils appellent le socle (n° 5.f.167). */
export function dateLisibleDe(): NonNullable<Window['_formatDate']> {
  return requis('_formatDate');
}
/** Le brouillon du dossier, enregistré (`execSaveDossier`, le sas `exec-dossier-actions`). */
export function enregistrerDossier(...args: [dossierId: unknown, silent?: unknown]): Promise<void> {
  return requis('execSaveDossier')(...args);
}
