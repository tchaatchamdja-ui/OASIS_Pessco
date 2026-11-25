// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : ce que les
// paquets de RAMP partagent, lu sur la page et non importé (ADR-003, 5.c —
// n° 5.f.142 à 5.f.147).
//
// Chaque sas de RAMP est un **paquet séparé**, chargé à la position du fichier
// qu'il remplace. Un paquet qui importerait `traductions.ts` emporterait sa
// propre copie des trois volets, 639 clés : la leçon de PLAN, de CARE et de PR
// (n° 5.f.104, 5.f.117, 5.f.129). Seuls les sas `ramp-i18n` et `ramp-notif`
// importent leur source, et la publient. Les autres la lisent ici, sur
// `window`, **au moment de l'appel**, comme les fichiers en JavaScript la
// lisaient par son nom.
//
// ── Et l'état, qui n'est pas sur `window` ──
//
// `RAMP_STATE` est une `const` du premier niveau de `ramp-app.js`, encore en
// JavaScript, et ce fichier ne la pose pas sur `window` (mesuré, n° 5.f.140).
// On la lit donc par son nom, comme l'ancien : esbuild laisse intact un
// identifiant qu'il ne déclare pas, et la page le résout dans la portée globale
// que partagent les scripts classiques. Absente, elle lève `ReferenceError`,
// comme l'ancien. Elle s'importera d'`etat.ts` quand `ramp-app.js` sera converti.

/** La vue active : AAC ou Prestataire, et ce que la barre en montre. */
export interface EtatVue {
  vue?: string;
  disponible?: boolean;
  gestion_droits?: boolean;
  prestataire_id?: string;
  prestataire_nom?: string;
  exploitants?: string[];
  prestataires?: { id: string; nom?: string; trigramme?: string }[];
}

/** L'instance regardée : l'État dont le super-administrateur tient le poste. */
export interface EtatInstance {
  disponible?: boolean;
  courante?: string;
  locale?: string;
  instances?: string[];
}

/** Une transmission en cours : la fiche ouverte, ses lettres et ses pièces. */
export interface FicheEnCours {
  id?: string;
  reference?: string;
  communications?: { cible?: string; envoye?: unknown }[];
  pieces?: unknown[];
}

/** Ce qu'une transmission a déjà mis à disposition, et de quels États. */
export interface PartageFait {
  id?: string;
  etats?: string[];
  elements?: Record<string, unknown>;
  partage_le?: string;
  rappelable?: unknown;
}

/** Une preuve déposée sur un écart, rattachée à une action. */
export interface PreuvePac {
  id?: string;
  action?: string;
  intitule?: string;
  commentaire?: string;
  nom_origine?: string;
  taille?: number;
  depose_le?: string;
}

/** Un commentaire de suivi de la vérification. */
export interface SuiviPac {
  id?: string;
  date?: string;
  auteur?: string;
  texte?: string;
  modifie_le?: string;
}

/** Ce que l'autorité prononce sur un plan : chaque volet, un objet libre. */
export interface EvaluationPac {
  acceptation: Record<string, unknown>;
  verification: { suivis?: SuiviPac[]; [cle: string]: unknown };
  cloture: { effective?: unknown; date_solde?: unknown; solde_par?: unknown; [cle: string]: unknown };
}

/** L'inspection telle que les états la tiennent, avec ses écarts. */
export interface InspectionEtat {
  id?: string;
  date?: string;
  status?: string;
  exploitant?: string;
  immatriculation?: string;
  poi_reference?: string;
  anomalies?: EcartSuivi[];
}

/** Un écart suivi : son plan, ses preuves, son évaluation et son inspection (n° 5.f.145). */
export interface EcartSuivi {
  id?: unknown;
  itemCode?: string;
  categorie?: string;
  description?: string;
  stdRef?: string;
  pac?: Record<string, unknown> & { soumis_le?: string; soumis_par?: string; renvoye_le?: string; renvoye_par?: string };
  preuves?: PreuvePac[];
  evaluation?: Partial<EvaluationPac>;
  suivi?: Record<string, unknown>[];
  inspection?: InspectionEtat;
}

/** Ce que ces fichiers lisent de l'état de l'écran, et rien de plus. */
export interface EtatRamp {
  lang?: string;
  vue?: EtatVue;
  instance?: EtatInstance;
  poiEnCours?: FicheEnCours | null;
  poiPartages?: { poi_id?: string | undefined; liste?: PartageFait[] } | null;
  // Le compte, en vue Prestataire : administrateur de son organisme, ou porteur
  // des droits que celui-ci lui a confiés (n° 5.f.144).
  adminPrestataire?: unknown;
  droitsPrestataire?: string[];
  // Le suivi d'un écart (n° 5.f.145) : les données chargées, l'écart ouvert,
  // le volet à redessiner, le panneau replié, le suivi en édition, l'action
  // dont on dépose la preuve.
  data?: unknown;
  pacEnCours?: EcartSuivi | null;
  voletRejouer?: (() => void) | null;
  pacEvaluationRepliee?: unknown;
  pacSuiviEdite?: unknown;
  preuveAction?: unknown;
  // Les États membres connus de l'instance, à défaut de ceux que la route des
  // requêtes renvoie (n° 5.f.146).
  etatsInspection?: string[];
  // Les statistiques et l'importation (n° 5.f.147) : les lignes et les blocs
  // dépliés, les parts et les États retirés des graphiques, la série, le pas
  // et les périodes du temps, le générateur de tables, l'aperçu d'un import.
  lignesDepliees?: Record<string, boolean>;
  anneauxMasques?: Record<string, Record<string, boolean>>;
  etatsExclus?: Record<string, boolean>;
  etatsSerie?: string;
  tempsAnnee?: string;
  tempsPas?: string;
  tempsMenu?: string;
  tempsSelection?: Record<string, string[]>;
  tempsSerie?: string;
  statsAeronefMode?: string;
  aeronefsCorrespondances?: Record<string, string> | null;
  tableChamps?: ChampTable[] | null;
  tableLiees?: Record<string, string[]>;
  tableColonnes?: ColonneTable[];
  tableFiltres?: Record<string, string>;
  tableTotaux?: Record<string, boolean>;
  importPrevisu?: LigneImport[];
  importAnalyse?: AnalyseImport | null;
}

/** Une inspection, telle que les statistiques la lisent (n° 5.f.147). */
export interface InspectionStat {
  id?: unknown;
  date?: unknown;
  pays?: string;
  exploitant?: string;
  aeronef?: string;
  immatriculation?: string;
  status?: string;
  itemsInspectes?: unknown;
  anomalies?: EcartStat[] | null;
}

/** Un écart, avec l'inspection qui le porte. */
export interface EcartStat {
  itemCode?: string;
  categorie?: unknown;
  action?: string;
  inspection: InspectionStat;
}

/** Un champ du catalogue du générateur de tables. */
export interface ChampTable { cle: string; label?: string; famille: string; type?: string }

/** Une colonne posée dans la table en construction. */
export interface ColonneTable { cle: string; role?: string; mode?: string }

/** Une ligne lue d'un classeur d'import. */
export interface LigneImport {
  sort?: string;
  hors_perimetre?: unknown;
  poi_reference?: string;
  date?: unknown;
  pays?: string;
  exploitant?: string;
  aeronef?: string;
  immatriculation?: string;
  vol?: string;
  itemsInspectes?: unknown;
  anomalies?: unknown[];
}

/** Ce que le serveur a lu du classeur, et ses totaux. */
export interface AnalyseImport {
  fichier?: string;
  lignes?: LigneImport[];
  colonnes_ignorees?: string[];
  totaux?: { nouvelles?: number; majs?: number; doublons?: number; hors_perimetre?: number };
}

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
// | `rampPoiQuand` | `ramp-poi.js` |
// | `RAMP_COM` | `ramp-communication.js`, chargé **après** : d'où le `typeof`. Depuis le n° 5.f.146, son sas le pose sur `window`, où le nom nu le trouve encore |
// | `_rNorm`, `rampVuePrestataire` | `ramp-app.js` (n° 5.f.144) |
// | `rampDate`, `RAMP_API`, `rampPeutContribuer`, `rampEstAdmin`, `rampEstRegional` | `ramp-app.js` (n° 5.f.145) |
// | `rampTaille`, `rampHorodatage` | `ramp-parametres.js`, chargé **après** (n° 5.f.145) |
// | `RAMP_PIECE_TAILLE_MAX` | `ramp-poi-actions.js` (n° 5.f.145) |
// | `rampFamille`, `rampBadgeCat` | `ramp-app.js` (n° 5.f.146) |
// | `RAMP_MOIS_COURT`, `rampPeutImporter` | `ramp-app.js` (n° 5.f.147) |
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
declare const RAMP_PIECE_TAILLE_MAX: number;
declare const rampFamille: (nom: string) => { code?: unknown; label?: string }[];
declare const rampBadgeCat: (c: unknown) => string;
declare const RAMP_MOIS_COURT: string[];
declare const rampPeutImporter: () => boolean;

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
/** La taille maximale d'une pièce (`RAMP_PIECE_TAILLE_MAX`). */
export const pieceTailleMax = (): number => RAMP_PIECE_TAILLE_MAX;
/** Une famille des paramètres du module, lue sur l'état chargé (`rampFamille`). */
export const famille = (nom: string): { code?: unknown; label?: string }[] => rampFamille(nom);
/** Le badge de catégorie d'un écart (`rampBadgeCat`). */
export const badgeCat = (c: unknown): string => rampBadgeCat(c);
/** Les mois, abrégés (`RAMP_MOIS_COURT`). */
export const moisCourt = (): string[] => RAMP_MOIS_COURT;
/** Le compte peut-il importer (`rampPeutImporter`) ? */
export const peutImporter = (): boolean => rampPeutImporter();
/** Le message d'une erreur levée : lu sans garde, comme l'ancien lisait `e.message`. */
export const messageDe = (e: unknown): string | undefined => (e as { message?: string }).message;

declare global {
  interface Window {
    // `ramp-app.js`, encore en JavaScript : une `function` du premier niveau,
    // donc sur `window`.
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
