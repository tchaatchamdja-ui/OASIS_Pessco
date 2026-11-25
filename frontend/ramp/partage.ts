// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : ce que les
// paquets de RAMP partagent, lu sur la page et non importé (ADR-003, 5.c —
// n° 5.f.142 à 5.f.150).
//
// Chaque sas de RAMP est un **paquet séparé**, chargé à la position du fichier
// qu'il remplace. Un paquet qui importerait `traductions.ts` emporterait sa
// propre copie des trois volets, 639 clés : la leçon de PLAN, de CARE et de PR
// (n° 5.f.104, 5.f.117, 5.f.129). Seuls les sas `ramp-i18n` et `ramp-notif`
// importent leur source, et la publient. Les autres la lisent ici, sur
// `window`, **au moment de l'appel**, comme les fichiers en JavaScript la
// lisaient par son nom.
//
// ── Et l'état ──
//
// `RAMP_STATE` était une `const` du premier niveau de `ramp-app.js`, hors de
// `window` (mesuré, n° 5.f.140) : on la lisait par son nom, qu'esbuild laisse
// intact et que la page résolvait dans la portée globale des scripts
// classiques. Depuis le n° 5.f.150, elle naît dans `app-etat.ts`, et le sas de
// la coquille la pose sur `window`, où le nom nu la trouve encore. On ne
// l'importe pas : chaque paquet en emporterait sa copie, et l'état cesserait
// d'être un. Absente, elle lève `ReferenceError`, comme l'ancien.

// Les types de l'état vivent dans `etat.ts` (n° 5.f.148) ; on les réexporte,
// pour que les imports de `./partage` restent ce qu'ils sont.
import type { EcartStat, EtatRamp, InspectionStat, ParametreRamp } from './etat';
export type {
  EtatVue, EtatInstance, FicheEnCours, PartageFait, PreuvePac, SuiviPac, EvaluationPac, InspectionEtat,
  EcartSuivi, EtatRamp, InspectionStat, EcartStat, ChampTable, ColonneTable, LigneImport, AnalyseImport,
  CompteRamp, Depot, Contact, ParametreRamp, ParametresRamp, DonneesParam, PaysRamp, Aeroport, Aeronef,
  PageAeronefs, EcranPays, EcranAeroports, EcranAeronefs,
} from './etat';

declare const RAMP_STATE: EtatRamp;

// ── Les autres noms lus par leur nom (n° 5.f.143) ──
//
// Quatre `const` du premier niveau d'autres scripts, encore en JavaScript. Ils
// les publient aussi sur `window`, mais **à la fin** de leur fichier, et deux
// de ces fichiers se chargent après ceux de RAMP qui les lisent : on les lit
// donc par leur nom, comme l'ancien, au moment de l'appel.
//
// | Nom | Défini par |
// |---|---|
// | `_rAttr`, `_rArg`, `RAMP_ICONS` | `ramp-app.js` |
// | `rampPoiQuand` | `ramp-poi.js`. Depuis le n° 5.f.149, son sas le pose sur `window`, où le nom nu le trouve encore |
// | `RAMP_COM` | `ramp-communication.js`, chargé **après** : d'où le `typeof`. Depuis le n° 5.f.146, son sas le pose sur `window`, où le nom nu le trouve encore |
// | `_rNorm`, `rampVuePrestataire` | `ramp-app.js` (n° 5.f.144) |
// | `rampDate`, `RAMP_API`, `rampPeutContribuer`, `rampEstAdmin`, `rampEstRegional` | `ramp-app.js` (n° 5.f.145) |
// | `rampTaille`, `rampHorodatage` | `ramp-parametres.js`, chargé **après** (n° 5.f.145). Depuis le n° 5.f.148, son sas les pose sur `window`, où le nom nu les trouve encore |
// | `rampFamille`, `rampBadgeCat` | `ramp-app.js` (n° 5.f.146) |
// | `RAMP_MOIS_COURT`, `rampPeutImporter` | `ramp-app.js` (n° 5.f.147) |
// | `RAMP_MOIS`, `rampRole` | `ramp-app.js` (n° 5.f.148) |
//
// Depuis le n° 5.f.150, `ramp-app.js` est un paquet : son sas pose sur `window`
// tous ceux de ses noms que cette table nomme — `rampVuePrestataire` compris,
// que l'ancien n'y posait pas, une `const` d'un script classique se lisant
// ailleurs sans cela —, et le nom nu les y trouve encore.
declare const _rAttr: (v: unknown) => string;
declare const _rArg: (v: unknown) => string;
declare const RAMP_ICONS: Record<string, string>;
declare const rampPoiQuand: (iso: unknown, par?: unknown) => string;
declare const RAMP_COM: { etats?: string[] } | undefined;
declare const _rNorm: (v: unknown) => string;
declare const rampVuePrestataire: () => boolean;
declare const rampDate: (v: unknown) => string;
declare const RAMP_API: string;
declare const rampPeutContribuer: () => boolean;
declare const rampEstAdmin: () => boolean;
declare const rampEstRegional: () => boolean;
declare const rampTaille: (o: unknown) => string;
declare const rampHorodatage: (v: unknown) => string;
declare const rampFamille: (nom: string) => ParametreRamp[];
declare const rampBadgeCat: (c: unknown) => string;
declare const RAMP_MOIS_COURT: string[];
declare const rampPeutImporter: () => boolean;
declare const RAMP_MOIS: string[];
declare const rampRole: () => string;

/** Une valeur échappée pour un attribut (`_rAttr`). */
export const attr = (v: unknown): string => _rAttr(v);
/** Une valeur passée en argument d'un `onclick` (`_rArg`). */
export const arg = (v: unknown): string => _rArg(v);
/** Les icônes du module (`RAMP_ICONS`). */
export const icones = (): Record<string, string> => RAMP_ICONS;
/** Une date et son auteur, lisibles (`rampPoiQuand`) : les arguments reçus, et eux seuls. */
export const quand = (...args: [iso: unknown, par?: unknown]): string => rampPoiQuand(...args);
/** L'état du menu Communication, s'il est chargé (`RAMP_COM`). */
export const rampCom = (): { etats?: string[] } | undefined => (typeof RAMP_COM !== 'undefined' ? RAMP_COM : undefined);
/** Une valeur ramenée à sa forme de recherche (`_rNorm`). */
export const norm = (v: unknown): string => _rNorm(v);
/** La vue active est-elle la vue Prestataire (`rampVuePrestataire`) ? */
export const vuePrestataire = (): boolean => rampVuePrestataire();
/** Une date courte (`rampDate`). */
export const dateCourte = (v: unknown): string => rampDate(v);
/** La racine de l'API du module (`RAMP_API`). */
export const rampApiRacine = (): string => RAMP_API;
/** Le compte peut-il contribuer (`rampPeutContribuer`) ? */
export const peutContribuer = (): boolean => rampPeutContribuer();
/** Le compte est-il administrateur (`rampEstAdmin`) ? */
export const estAdmin = (): boolean => rampEstAdmin();
/** Le compte est-il coordonnateur régional (`rampEstRegional`) ? */
export const estRegional = (): boolean => rampEstRegional();
/** Une taille de fichier, lisible (`rampTaille`). */
export const taille = (o: unknown): string => rampTaille(o);
/** Une date et une heure, lisibles (`rampHorodatage`). */
export const horodatage = (v: unknown): string => rampHorodatage(v);
/** Une famille des paramètres du module, lue sur l'état chargé (`rampFamille`). */
export const famille = (nom: string): ParametreRamp[] => rampFamille(nom);
/** Le badge de catégorie d'un écart (`rampBadgeCat`). */
export const badgeCat = (c: unknown): string => rampBadgeCat(c);
/** Les mois, abrégés (`RAMP_MOIS_COURT`). */
export const moisCourt = (): string[] => RAMP_MOIS_COURT;
/** Le compte peut-il importer (`rampPeutImporter`) ? */
export const peutImporter = (): boolean => rampPeutImporter();
/** Les mois, en toutes lettres (`RAMP_MOIS`). */
export const moisLongs = (): string[] => RAMP_MOIS;
/** Le rôle du compte dans le module (`rampRole`). */
export const role = (): string => rampRole();
/** Le message d'une erreur levée : lu sans garde, comme l'ancien lisait `e.message`. */
export const messageDe = (e: unknown): string | undefined => (e as { message?: string }).message;

declare global {
  interface Window {
    // `ramp-app.js` : une `function` du premier niveau, donc sur `window` ; son
    // sas l'y pose depuis le n° 5.f.150.
    rampApi?: (chemin: string, options?: RequestInit) => Promise<unknown>;
    // `ramp-app.js` et `ramp-apercu.js` : des `function` du premier niveau.
    _rEsc?: (v: unknown) => string;
    rampAfficherModal?: (html: string) => void;
    rampFermerModal?: () => void;
    // `ramp-app.js` : une `function` du premier niveau (n° 5.f.144).
    rampRenderPage?: () => void;
    // `ramp-app.js` et `ramp-apercu.js` : des `function` du premier niveau (n° 5.f.145).
    rampLibelleItem?: (code: unknown) => string;
    rampLoadData?: () => Promise<unknown>;
    rampMemoriserDefilement?: () => () => void;
    rampAfficherSlider?: (html: string, taille?: string) => void;
    rampFermerSlider?: () => void;
    // `ramp-app.js` : des `function` du premier niveau (n° 5.f.147).
    rampFiltrer?: () => { inspections: InspectionStat[]; ecarts: EcartStat[] };
    rampPonderations?: () => Record<string, number>;
    rampEstClos?: (statut: unknown) => boolean;
    rampParseDate?: (v: unknown) => Date | null;
    rampAppliquerTri?: <T>(liste: T[], ecran: string, valeurDe: (o: T, k: string) => unknown) => T[];
    rampGroupeDeLItem?: (code: unknown) => string;
    rampTh?: (ecran: string, cle: string, libelle: string, style?: string) => string;
    rampBarreFiltres?: (options?: Record<string, unknown>) => string;
    rampBarrePays?: (dansVolet?: boolean) => string;
    rampCartesInspections?: () => string;
    rampRecharger?: () => Promise<void>;
    // `ramp-app.js` : une `function` du premier niveau (n° 5.f.149).
    rampNavigateTo?: (page: string) => void;
  }
}

/** L'état de l'écran, lu au moment de l'appel. */
export function rampEtat(): EtatRamp {
  return RAMP_STATE;
}

/**
 * Un nom qu'un autre script de la page publie, exigé au moment de l'appel.
 * L'ancien code le lisait par son nom nu, et levait `ReferenceError` s'il
 * manquait ; celui-ci lève une erreur qui dit lequel.
 */
export function requis<K extends keyof Window>(nom: K): NonNullable<Window[K]> {
  const v = window[nom];
  if (v === undefined || v === null) {
    throw new Error(`RAMP : « ${String(nom)} » manque — le fichier qui le définit n’est pas chargé.`);
  }
  return v as NonNullable<Window[K]>;
}

/** Un libellé de RAMP, par la fonction que la page porte (`ramp-i18n`). */
export function rt(cle: string, ...valeurs: unknown[]): string {
  return requis('rt')(cle, ...valeurs);
}

// Les deux suivantes transmettent **les arguments reçus, et eux seuls** :
// `rampApi('/requetes')` arrive avec un argument, comme l'ancien l'envoyait,
// non avec un second `undefined` (mesuré, n° 5.f.143).

/** Un retour d'action, par la fonction que la page porte (`ramp-notif`). */
export function rampToast(...args: [message: unknown, type?: string]): HTMLElement | null {
  return requis('rampToast')(...args);
}

/** Une requête au module, par la fonction que la page porte (`ramp-app`). */
export function rampApi(...args: [chemin: string, options?: RequestInit]): Promise<unknown> {
  return requis('rampApi')(...args);
}

/** Une valeur échappée pour le texte (`ramp-app`). */
export function esc(v: unknown): string {
  return requis('_rEsc')(v);
}

/** La modale de l'écran, remplie (`ramp-apercu`). */
export function rampAfficherModal(html: string): void {
  requis('rampAfficherModal')(html);
}

/** La modale de l'écran, vidée (`ramp-apercu`). */
export function rampFermerModal(): void {
  requis('rampFermerModal')();
}

/** La page courante, redessinée (`ramp-app`). */
export function rampRenderPage(): void {
  requis('rampRenderPage')();
}

/** Une confirmation, par la fenêtre du socle : les arguments reçus, et eux seuls. */
export function confirmer(...args: Parameters<NonNullable<Window['oasisConfirmer']>>): Promise<boolean> {
  return requis('oasisConfirmer')(...args);
}

/** Le libellé d'un item (`ramp-app`). */
export function libelleItem(code: unknown): string {
  return requis('rampLibelleItem')(code);
}

/** Les données du module, rechargées (`ramp-app`). */
export function loadData(): Promise<unknown> {
  return requis('rampLoadData')();
}

/** La position de défilement, retenue (`ramp-app`) : rend la fonction qui la restitue. */
export function memoriserDefilement(): () => void {
  return requis('rampMemoriserDefilement')();
}

/** Le volet glissé depuis la droite, rempli (`ramp-apercu`) : les arguments reçus, et eux seuls. */
export function rampAfficherSlider(...args: [html: string, taille?: string]): void {
  requis('rampAfficherSlider')(...args);
}

/** Le volet glissé, refermé (`ramp-apercu`). */
export function rampFermerSlider(): void {
  requis('rampFermerSlider')();
}

/** Le jour courant, au format de la page (le socle) : les arguments reçus, et eux seuls. */
export function jourCourant(...args: Parameters<NonNullable<Window['oasisJour']>>): string {
  return requis('oasisJour')(...args);
}

/** Le message d'une réponse en erreur (le socle) : les arguments reçus, et eux seuls. */
export function messageErreur(...args: Parameters<NonNullable<Window['oasisMessageErreur']>>): string {
  return requis('oasisMessageErreur')(...args);
}

// Les suivantes, de `ramp-app.js` (n° 5.f.147), transmettent elles aussi les
// arguments reçus, et eux seuls.

/** Les inspections et les écarts que les filtres retiennent (`ramp-app`). */
export function rampFiltrer(): { inspections: InspectionStat[]; ecarts: EcartStat[] } {
  return requis('rampFiltrer')();
}

/** Le poids de chaque catégorie dans le score (`ramp-app`). */
export function rampPonderations(): Record<string, number> {
  return requis('rampPonderations')();
}

/** Un statut d'inspection dit-il l'écart clos (`ramp-app`) ? */
export function rampEstClos(statut: unknown): boolean {
  return requis('rampEstClos')(statut);
}

/** Une date lue, sous toutes ses écritures (`ramp-app`). */
export function rampParseDate(v: unknown): Date | null {
  return requis('rampParseDate')(v);
}

/** Une liste triée selon l'en-tête choisi de l'écran (`ramp-app`). */
export function rampAppliquerTri<T>(...args: [liste: T[], ecran: string, valeurDe: (o: T, k: string) => unknown]): T[] {
  return requis('rampAppliquerTri')(...args);
}

/** Le groupe d'un item (`ramp-app`). */
export function rampGroupeDeLItem(code: unknown): string {
  return requis('rampGroupeDeLItem')(code);
}

/** Un en-tête de colonne triable (`ramp-app`) : les arguments reçus, et eux seuls. */
export function rampTh(...args: [ecran: string, cle: string, libelle: string, style?: string]): string {
  return requis('rampTh')(...args);
}

/** La barre des filtres (`ramp-app`) : les arguments reçus, et eux seuls. */
export function rampBarreFiltres(...args: [options?: Record<string, unknown>]): string {
  return requis('rampBarreFiltres')(...args);
}

/** La barre des États membres (`ramp-app`) : les arguments reçus, et eux seuls. */
export function rampBarrePays(...args: [dansVolet?: boolean]): string {
  return requis('rampBarrePays')(...args);
}

/** Les cartes des inspections (`ramp-app`). */
export function rampCartesInspections(): string {
  return requis('rampCartesInspections')();
}

/** Les inspections, rechargées (`ramp-app`). */
export function rampRecharger(): Promise<void> {
  return requis('rampRecharger')();
}

/** Une carte d'indicateur (le socle) : les arguments reçus, et eux seuls. */
export function kpiCarte(...args: Parameters<Window['oasisKpiCarte']>): string {
  return requis('oasisKpiCarte')(...args);
}

/** Un groupe de cartes (le socle) : les arguments reçus, et eux seuls. */
export function kpiGroupe(...args: Parameters<Window['oasisKpiGroupe']>): string {
  return requis('oasisKpiGroupe')(...args);
}

/** Un libellé au singulier ou au pluriel (`ramp-i18n`) : les arguments reçus, et eux seuls. */
export function rtn(...args: Parameters<NonNullable<Window['rtn']>>): string {
  return requis('rtn')(...args);
}

/** Un classeur composé par le serveur, téléchargé (`ramp-stats`) : les arguments reçus, et eux seuls. */
export function telecharger(...args: Parameters<NonNullable<Window['rampTelecharger']>>): Promise<void> {
  return requis('rampTelecharger')(...args);
}

/** « Tel champ requis », dans la langue de l'écran (le socle) : les arguments reçus, et eux seuls. */
export function champRequis(...args: Parameters<Window['oasisChampRequis']>): string {
  return requis('oasisChampRequis')(...args);
}

/** Une page du module, ouverte (`ramp-app`) : les arguments reçus, et eux seuls. */
export function naviguer(...args: Parameters<NonNullable<Window['rampNavigateTo']>>): void {
  requis('rampNavigateTo')(...args);
}

// ── Ce que `ramp-app` lit ailleurs (n° 5.f.150) ──
//
// Le socle, d'abord : sept noms que `ramp-app.js` lisait par leur nom nu. Puis
// les écrans des autres paquets, que la coquille aiguille : ils gardent leur
// nom, et se lisent sur `window` au moment de l'appel — leur sas les y déclare.
// Tous transmettent les arguments reçus, et eux seuls.

/** Une requête JSON, par le client du socle. */
export function requeteJson(...args: Parameters<Window['oasisJson']>): Promise<unknown> {
  return requis('oasisJson')(...args);
}

/** Une valeur échappée, par le barème du socle. */
export function echapper(v: unknown): string {
  return requis('oasisEsc')(v);
}

/** Une saisie appliquée après un temps de repos (le socle). */
export function saisieDifferee(...args: Parameters<Window['oasisSaisieDifferee']>): ReturnType<Window['oasisSaisieDifferee']> {
  return requis('oasisSaisieDifferee')(...args);
}

/** Un thème, appliqué à la page (le socle). */
export function appliquerTheme(theme: string): void {
  requis('oasisAppliquerTheme')(theme);
}

/** Le nom d'un thème, dans la langue de la page (le socle). */
export function nomTheme(cle: string): string {
  return requis('oasisNomTheme')(cle);
}

/** La langue de la page, posée (le socle). */
export function poserLangue(...args: Parameters<Window['oasisPoserLangue']>): string {
  return requis('oasisPoserLangue')(...args);
}

/** Les thèmes que le socle propose (`OASIS_THEMES`). */
export const themes = (): readonly string[] => requis('OASIS_THEMES');

/** L'écran « Dépôt », chargé (`ramp-parametres`). */
export function rampChargerDepots(): Promise<void> {
  return requis('rampChargerDepots')();
}

/** L'écran « Dépôt » (`ramp-parametres`). */
export function rampRenderDepot(): string {
  return requis('rampRenderDepot')();
}

/** Le carnet des correspondants, chargé (`ramp-parametres`). */
export function rampChargerContacts(): Promise<void> {
  return requis('rampChargerContacts')();
}

/** Le carnet des correspondants (`ramp-parametres`). */
export function rampRenderContacts(): string {
  return requis('rampRenderContacts')();
}

/** L'écran « Paramètres » (`ramp-parametres`). */
export function rampRenderParametres(): string {
  return requis('rampRenderParametres')();
}

/** L'écran « Inspection » (`ramp-poi`). */
export function rampRenderPoi(): string {
  return requis('rampRenderPoi')();
}

/** Les comptes de l'organisme (`ramp-utilisateurs`). */
export function rampRenderMesUtilisateurs(): string {
  return requis('rampRenderMesUtilisateurs')();
}

/** Le menu « Partages » (`ramp-communication`). */
export function rampRenderCommunication(): string {
  return requis('rampRenderCommunication')();
}

/** Les statistiques (`ramp-stats`). */
export function rampRenderStatistiques(): string {
  return requis('rampRenderStatistiques')();
}

/** L'importation (`ramp-stats`). */
export function rampRenderImportation(): string {
  return requis('rampRenderImportation')();
}

// Deux noms que l'ancien lisait sous `typeof` : absents, il passait outre, sans
// lever. Les relais font de même.

/** Le compte peut-il gérer les comptes de l'organisme (`ramp-utilisateurs`) ? Faux si le fichier manque. */
export function peutGererComptes(): unknown {
  const f = window.rampPeutGererComptes;
  return typeof f === 'function' && f();
}

/** Une inspection d'un autre État, tenue par l'écran des partages (`ramp-communication`) ; `null` si le fichier manque. */
export function inspectionRegionale(id: unknown): ReturnType<NonNullable<Window['rampComInspectionRegionale']>> {
  const f = window.rampComInspectionRegionale;
  return typeof f === 'function' ? f(id) : null;
}
