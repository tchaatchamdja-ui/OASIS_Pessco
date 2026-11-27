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
// `EXEC_STATE`, `EXEC_ICONS` et `EXEC_MODULE_API` sont des `const` du premier
// niveau de `exec-app.js`, encore en JavaScript : des globales lexicales, que
// les fichiers de SURV lisent par leur nom. On les lit de même — esbuild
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
// | `execDownloadRapport` | `exec-rapports.js` (n° 5.f.156) |
// | `_execGouverneModule`, `_execAdministreParc` | `exec-app.js` (n° 5.f.157) |
// | `_execRolesEquipe` | `exec-parametres.js` (n° 5.f.157) |
// | `execCloseSlider` | `exec-app.js`, que `exec-processus.js` **remplace** sur `window` — d'où la lecture à l'appel (n° 5.f.157) |
// | `execProcConfirmer` | `exec-processus.js` (n° 5.f.157) |
// | `_execCanContribute`, `execRacineActivite` | `exec-app.js` (n° 5.f.158) |
// | `execAvancement` | `exec-etats.js` (n° 5.f.158) |
// | `_dossierStepLabel`, `execOpenDossierSlider` | `exec-activites.js` (n° 5.f.158) |
// | `execOpenNotificationForm` | `exec-notifications.js` (n° 5.f.158) |
// | `execProcGroupeHorsPlan`, `execProcStatutBadge` (`exec-processus.js`), `execAvancementBadge` (`exec-etats.js`) | lus **sous garde** `typeof … === 'function'`, sur `window`, par `plans.ts` (n° 5.f.158) |
// | `oasisJour` | le socle (`oasis-dates`) |
// | `api` | `exec-boot.js`, une `function` du premier niveau |
// | `shellShowModal`, `shellCloseModal`, `shellShowToast` | `exec-boot.js`, la fenêtre et les annonces de la coquille (n° 5.f.155) |
// | `oasisConfirmer` | le socle (`oasis-toast`) ; `exec-processus.js` le **remplace un instant** sur `window`, d'où la lecture à l'appel |
// | `te` | le sas `exec-i18n` (n° 5.f.153) |
//
// Une `function` du premier niveau d'un script classique **est** une propriété
// de `window` : la lire sur `window` au moment de l'appel, c'est lire ce que
// le nom nu aurait trouvé. Les relais transmettent **les arguments reçus, et
// eux seuls** (la leçon de RAMP, n° 5.f.143).

/** Un organisme surveillé, tel que les écrans le lisent. */
export interface Prestataire {
  id?: string;
  nom?: string;
  code?: string;
  domaine_id?: string;
  secteur_id?: string;
  dirigeant?: string;
  fonction_responsable?: string;
  point_focal?: string;
  fonction_point_focal?: string;
  email_point_focal?: string;
}

/** L'Autorité qui émet les documents (`EXEC_STATE.data.aac`). */
export interface AacExec {
  logo?: string;
  pays?: string;
  etat?: string;
  nom?: string;
  sigle?: string;
}

/** Un domaine de rattachement. */
export interface Domaine {
  id?: string;
  code?: string;
  sigle?: string;
  nom?: string;
}

/** Un secteur d'activité. */
export interface Secteur {
  id?: string;
  code?: string;
  sigle?: string;
  nom?: string;
  domaine_id?: string;
}

/** Un poste de l'organigramme du portail. */
export interface Poste {
  id?: string;
  poste?: string;
  libelle?: string;
  sigle?: string;
  ordre?: number;
}

/** Un inspecteur, tel que les listes de choix le lisent. */
export interface Inspecteur {
  id?: string;
  nom?: string;
  prenom?: string;
}

/** Une notification d'activité. */
export interface NotificationExec {
  id?: string;
  reference?: string;
  objet_activite?: string;
  activite_id?: string;
  statut?: string;
  hors_plan?: unknown;
  archive?: unknown;
  annee?: unknown;
}

/** Une activité d'un plan validé, telle que la Planification la rend. */
export interface ActivitePlan {
  id?: string;
  domaine_id?: string;
  secteur_id?: string;
  prestataire_id?: string;
  prestataire_nom?: string;
  type_supervision_id?: string;
  mode_supervision_id?: string;
  type_supervision?: string;
  objet?: string;
  description?: string;
  date_debut?: string;
  date_fin?: string;
  responsable_id?: string;
  inspecteurs?: unknown;
  sous_activite_ids?: string;
  sous_activite_id?: string;
  themes_couverts?: string;
  perimetre?: string;
  lieu_activite?: string;
}

/** Un plan de surveillance validé, et ses activités. */
export interface PlanExec {
  id?: string;
  titre?: string;
  reference?: string;
  annee?: unknown;
  domaine_id?: string;
  secteur_id?: string;
  version?: unknown;
  version_plan?: unknown;
  activites?: ActivitePlan[];
}

/** Une notification telle que sa fiche la lit : tout champ peut manquer. */
export interface FicheNotification extends NotificationExec {
  [champ: string]: unknown;
}

/** Un dossier de surveillance. */
export interface Dossier {
  id?: string;
  reference?: string;
  prestataire_id?: string;
  prestataire_nom?: string;
  notification_id?: string;
  notification_objet?: string;
  objet_activite?: string;
  statut?: string;
  archive?: unknown;
  date_creation?: string;
  date_debut_execution?: string;
  date_fin_execution?: string;
}

/** Un tri de table : la colonne et le sens. */
export interface TriExec {
  col: string;
  dir: string;
}

/** Les filtres de la barre. */
export interface FiltresExec {
  domaine?: string;
  secteur?: string;
  prestataire?: string;
  search?: string;
  annee?: string;
  type_supervision?: string;
  mode_supervision?: string;
  avancement?: string;
}

/** L'état de l'écran, pour ce que les fichiers convertis en lisent. */
export interface EtatExec {
  data: {
    prestataires?: Prestataire[];
    domaines?: Domaine[];
    dossiers?: Dossier[];
    notifications?: NotificationExec[];
    aac?: AacExec;
    secteurs?: Secteur[];
    organisation?: Poste[];
    inspecteurs?: Inspecteur[];
    users?: Inspecteur[];
    plansValidesPlanif?: PlanExec[];
    plansValides?: PlanExec[];
    sousActivites?: { id?: string; nom?: string }[];
    themesSupervision?: { id?: string; sous_activite_id?: string; libelle?: string; nom?: string }[];
    typesSupervision?: { id?: string; type_supervision?: string }[];
  };
  selectedNotification?: FicheNotification | null;
  selectedRapport?: unknown;
  selectedDossier?: { id?: string } | null;
  filters: FiltresExec;
  dossierPageTab?: string;
  dossierEnCoursSort?: TriExec;
  dossierCloturesSort?: TriExec;
  dossierArchivesSort?: TriExec;
}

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
    // `exec-etats.js` : l'avancement d'une activité, et son badge.
    execAvancement?: (notif: unknown, dossier: unknown) => string;
    execAvancementBadge?: (notif: unknown, dossier: unknown) => string;
    // `exec-activites.js` : l'étape d'un dossier, et son volet.
    _dossierStepLabel?: (dossier: unknown) => string;
    execOpenDossierSlider?: (dossierId: unknown, activeTab?: string) => Promise<unknown>;
    // `exec-notifications.js` : le formulaire d'une notification.
    execOpenNotificationForm?: (data: Record<string, unknown>) => void;
    // `exec-processus.js` : la section hors plan, et le statut dans le circuit.
    execProcGroupeHorsPlan?: (F: FiltresExec) => string;
    execProcStatutBadge?: (notif: unknown, dossier: unknown) => string;
    // `exec-parametres.js` : les rôles de l'équipe d'audit.
    _execRolesEquipe?: () => string[];
    // `exec-processus.js` : la boîte de confirmation du circuit.
    execProcConfirmer?: (o: { titre: string; message: string; libelle: string }) => Promise<unknown>;
    // `exec-rapports.js` : le document du rapport, rendu sur demande.
    execDownloadRapport?: (rapportId: unknown, autoPrint?: boolean, retourner?: boolean) => Promise<string>;
    // `exec-boot.js` : la fenêtre et les annonces de la coquille.
    shellShowModal?: (title: string, bodyHtml: string, footerHtml?: string) => void;
    shellCloseModal?: () => void;
    shellShowToast?: (message: unknown, type?: string) => unknown;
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
export function jour(): string {
  return requis('oasisJour')();
}
/** Le volet, ouvert (`execShowSlider`). */
export function ouvrirVolet(...args: [title: string, bodyHtml: string, footerHtml: string, size?: string]): void {
  requis('execShowSlider')(...args);
}
/** Le volet, remplacé sur place (`execSwitchSlider`). */
export function basculerVolet(...args: [title: string, bodyHtml: string, footerHtml: string, size?: string]): void {
  requis('execSwitchSlider')(...args);
}
/** Le document d'un rapport (`execDownloadRapport`, `exec-rapports.js`). */
export function documentRapport(...args: [rapportId: unknown, autoPrint?: boolean, retourner?: boolean]): Promise<string> {
  return requis('execDownloadRapport')(...args);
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
export function confirmerProcessus(...args: [o: { titre: string; message: string; libelle: string }]): Promise<unknown> {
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
/** Le formulaire d'une notification (`execOpenNotificationForm`, `exec-notifications.js`). */
export function ouvrirFormulaireNotification(...args: [data: Record<string, unknown>]): void {
  requis('execOpenNotificationForm')(...args);
}
