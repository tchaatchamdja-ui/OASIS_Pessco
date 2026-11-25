// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les types de
// l'état de l'écran, et de ce que les écrans y lisent (ADR-003, 5.c —
// n° 5.f.148 à 5.f.150).
//
// Ils vivaient dans `partage.ts`, qui les réexporte : aucun import ne change.
// Ils n'en sortent que pour la place — l'écran des paramètres ajoute à l'état
// une quinzaine de champs et six types, et `partage.ts` aurait passé les six
// cents lignes. Des types seuls : rien ici ne s'exécute, et les paquets
// construits n'en changent pas d'un octet.
//
// `RAMP_STATE` lui-même n'y vit pas : il naît dans `app-etat.ts` (n° 5.f.150),
// et les autres paquets le lisent sur `window` — un import en ferait une copie
// par paquet.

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

/**
 * La fiche POI ouverte : son en-tête, ses items, son équipe, son circuit, ses
 * commentaires, ses lettres et ses pièces. Tous les champs sont facultatifs :
 * l'ancien la lisait le plus souvent sous `|| {}` (n° 5.f.149).
 */
export interface FicheEnCours {
  id?: string | undefined;
  reference?: string | undefined;
  statut?: string;
  entete?: EntetePoi;
  items?: Record<string, ItemPoi>;
  equipe?: InspecteurPoi[];
  inspecteurs?: string;
  classe_action?: string;
  statut_suivi?: string;
  commentaires_pic?: string;
  informations?: string;
  soumis_le?: string; soumis_par?: string; soumis_par_nom?: string;
  valide_le?: string; valide_par?: string; valide_par_nom?: string;
  renvoye_le?: string; motif_renvoi?: string;
  transmis_le?: string; transmis_a?: string; transmis_par?: string; transmis_par_nom?: string;
  inspection_id?: string;
  commentaires?: VersionCommentaires[];
  commentaires_modifiables?: unknown;
  communications?: CommunicationPoi[];
  pieces?: PiecePoi[];
}

/** L'en-tête d'une fiche POI : ses champs d'identification, tous du texte. */
export type EntetePoi = Record<string, string>;

/** Le constat porté sur un item : catégorie, référentiel, action, statut, description. */
export type EcartPoi = Record<string, string>;

/** Un item de la fiche : contrôlé ou non, sa remarque, son constat. */
export interface ItemPoi { controle?: boolean; remarque?: string; ecart?: EcartPoi | null }

/** Un inspecteur : du référentiel du portail, ou retenu dans l'équipe. */
export interface InspecteurPoi {
  id?: string | undefined; nom?: string | undefined; prenom?: string | undefined; numero?: string | undefined;
  specialite?: string | undefined; niveau?: string | undefined;
}

/** Un commentaire de validation : le champ qu'il vise, et son texte. */
export interface CommentairePoi { cible?: string; texte?: string }

/** Une version des commentaires : ouverte, ou close par une décision. */
export interface VersionCommentaires {
  version?: number; issue?: string; entrees?: CommentairePoi[];
  close_le?: string; close_par?: string; close_par_nom?: string;
}

/** Une communication écrite consignée, partie ou non. */
export interface CommunicationPoi {
  cible?: string; envoye?: unknown; envoye_le?: string; envoye_par?: string; envoye_par_nom?: string;
  destinataire?: string; copie?: string; copie_cachee?: string; objet?: string; message?: string;
}

/** Une pièce jointe à la fiche. */
export interface PiecePoi {
  id?: string; intitule?: string; commentaire?: string; depose_par?: string; depose_le?: string;
  nom_origine?: string; taille?: number;
}

/** Une fiche telle que la liste la sert : son résumé. */
export interface LignePoi {
  id?: string; reference?: string; statut?: string; entete?: EntetePoi; inspecteurs?: string;
  controles?: number; ecarts?: number; transmis_le?: string; pieces?: number; items?: Record<string, ItemPoi>;
}

/** Un élément codé du paramétrage : groupe, item, catégorie, action, référentiel. */
export interface CodeLibelle { code?: string; label?: string; description?: string; groupe?: string }

/** L'autorité de surveillance d'un État, telle que le sous-menu « Pays » la connaît. */
export interface AutoritePoi { pays?: string; aac?: string; site?: string; emails?: string[] }

/** Le paramétrage qui alimente le formulaire POI. */
export interface ContextePoi {
  groupes: CodeLibelle[]; items: CodeLibelle[]; categories: CodeLibelle[]; actions: CodeLibelle[];
  standards: CodeLibelle[]; statuts: string[]; exploitants: string[]; types_exploitation: string[];
  types_inspection: string[]; configurations: string[]; etats_inspection: string[]; pays: string[];
  aeroports: Aeroport[]; aeronefs: string[];
  // Absents du contexte de repli : l'ancien les lisait quand même, sans garde
  // pour les inspecteurs.
  inspecteurs?: InspecteurPoi[]; autorites?: AutoritePoi[]; etat_impose?: string;
}

/** L'écran « Inspection » : la liste des fiches, et le paramétrage du formulaire. */
export interface EcranPoi {
  chargement: boolean; demande: boolean; liste: LignePoi[]; contexte: ContextePoi | null;
  peutSaisir: boolean; filtres: Record<string, string>;
}

/** Le sélecteur d'aéronef de la fiche. */
export interface SelecteurAeronef { recherche?: string; resultat?: PageAeronefs | null; chargement?: boolean }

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
  // Le dépôt, les contacts et les paramètres (n° 5.f.148). `ramp-app.js` pose
  // ces champs au départ, et l'ancien les lisait sans garde : ils sont dus.
  user: CompteRamp | null;
  filtres: FiltresRamp;
  etatsContact: string[];
  paramOnglet: string;
  paramBarreRepliee: boolean;
  paramEnCours: ParametreRamp | null;
  depotEnCours: Depot | null;
  contactEnCours: Contact | null;
  groupesItems: Record<string, boolean>;
  pays: EcranPays;
  paysEnCours: PaysRamp | null;
  aeroports: EcranAeroports;
  aeroportEnCours: Aeroport | null;
  aeronefs: EcranAeronefs;
  aeronefEnCours: Aeronef | null;
  // La fiche POI (n° 5.f.149) : `ramp-app.js` les pose eux aussi au départ.
  poi: EcranPoi;
  poiGroupesReplies: Record<string, boolean>;
  poiSaisieLibre: Record<string, boolean>;
  poiVue: string;
  selecteurAeronef: SelecteurAeronef | null;
  poiClasseManuelle: boolean;
  poiCommentairesSaisie: CommentairePoi[];
  poiVersionsOuvertes: Record<string, boolean>;
  poiVoletsTransmission: Record<string, boolean>;
  poiCommentairesReplies: boolean;
  pieceEnCours: PiecePoi | null;
  // La coquille (n° 5.f.150) : le compte, la page, la barre latérale, le thème,
  // le tri de chaque tableau, l'aperçu d'un rapport, la recherche et les
  // trimestres ouverts, les catégories masquées, les groupes et les lignes
  // dépliés. `ramp-app.js` les pose tous au départ.
  privilege: string;
  currentPage: string;
  sidebarCollapsed: boolean;
  theme: string;
  tri: Record<string, TriRamp | null>;
  apercu: InspectionRamp | null;
  apercuPoi: FicheEnCours | null;
  rechercheOuverte: boolean;
  trimestresOuvert: boolean;
  catMasquees: Record<string, boolean>;
  groupesOuverts: Record<string, boolean>;
  ecartsDeplies: Record<string, boolean>;
  inspectionsDepliees: Record<string, boolean>;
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

/** Le compte connecté, tel que l'écran des paramètres le lit (n° 5.f.148). */
export interface CompteRamp { username?: string; role_ramp?: string; etats?: string[]; prenom?: string; nom?: string }

/** Un fichier qu'un État a déposé. */
export interface Depot {
  id?: string; nom?: string; nom_origine?: string; mois?: string; annee?: string;
  taille?: unknown; depose_par?: string; depose_le?: string;
}

/** Un correspondant du carnet. */
export interface Contact {
  id?: string; etat?: string; nom?: string; prenom?: string; fonction?: string;
  email?: string; telephone?: string; autres?: string; actif?: boolean;
}

/** Un paramètre : un exploitant, un item, un groupe d'items, une catégorie… */
export interface ParametreRamp {
  id?: string; type?: string; code?: unknown; label?: string; cat?: unknown; description?: string;
  ponderation?: unknown; pays?: string; uemoa?: unknown; actif?: boolean; ordre?: unknown;
}

/** Les paramètres chargés, rangés par famille. */
export interface ParametresRamp { familles?: Record<string, ParametreRamp[]>; modifiable?: unknown }

/** Ce que le dépôt, les contacts et les paramètres lisent des données chargées. */
export interface DonneesParam { parametres: ParametresRamp; depots: Depot[]; contacts: Contact[] }

/** Une entité de l'ISO 3166-1. */
export interface PaysRamp {
  id?: string; nom?: string; iso2?: string; aac?: string; adresse?: string; site?: string;
  emails?: string[]; uemoa?: boolean; actif?: boolean;
}

/** Une plateforme d'un État du dispositif. */
export interface Aeroport { id?: string; pays?: string; nom?: string; code?: string; statut?: string; actif?: boolean }

/** Une ligne de la nomenclature des aéronefs. */
export interface Aeronef {
  id?: string; designation?: string; modele?: string; constructeur?: string;
  etat_conception?: string; actif?: boolean;
}

/** Une page de la nomenclature, telle que le serveur la rend. */
export interface PageAeronefs {
  lignes: Aeronef[]; modifiable?: unknown; page: number; pages: number;
  total: number; total_designations: number; designations?: string[]; constructeurs?: string[]; etats?: string[];
}

/** Le sous-menu « Pays ». */
export interface EcranPays { chargement: boolean; liste: PaysRamp[]; modifiable: boolean; filtres: Record<string, string> }

/** Le sous-menu « Aéroports ». */
export interface EcranAeroports {
  chargement: boolean; liste: Aeroport[]; modifiable: boolean; replies: Record<string, boolean>;
  filtres: Record<string, string>;
}

/** Le sous-menu « Aéronefs ». */
export interface EcranAeronefs {
  chargement: boolean; resultat: PageAeronefs | null; page: number; ouverts: Record<string, boolean>;
  filtres: Record<string, string>;
}

// ── La coquille (n° 5.f.150) ──

/** Le tri d'un tableau : la colonne, et le sens. */
export interface TriRamp { cle: string; sens: string }

/**
 * Les filtres du module : les onze communs aux écrans, et ceux du dépôt, que
 * l'index laisse lire par leur nom.
 */
export interface FiltresRamp {
  [cle: string]: unknown;
  annee?: string; trimestre?: string | string[]; etat?: string; exploitant?: string; aeronef?: string;
  immatriculation?: string; categorie?: string; action?: string; statut?: string; recherche?: string;
  paysUemoa?: string[];
}

/** Un écart tel que son inspection le porte. */
export interface AnomalieRamp {
  [cle: string]: unknown;
  id?: string; itemCode?: string; categorie?: unknown; action?: unknown; description?: string; stdRef?: string;
  preuves?: unknown[]; pac?: { soumis_le?: string }; evaluation?: { cloture?: { effective?: unknown } };
}

/** Un écart, avec l'inspection qui le porte. */
export interface EcartRamp extends AnomalieRamp { inspection: InspectionRamp }

/**
 * Une inspection, telle que la coquille, les listes et l'aperçu la lisent.
 * L'aperçu reprend chaque champ du formulaire : l'index les laisse lire par
 * leur nom, sans les énumérer tous.
 */
export interface InspectionRamp {
  [cle: string]: unknown;
  id?: string; date?: unknown; pays?: string; exploitant?: string; aeronef?: string; immatriculation?: string;
  vol?: string; status?: string; poi_reference?: string; poi_id?: string; itemsInspectes?: unknown;
  anomalies?: AnomalieRamp[] | null;
}

/** Les données que la coquille charge au départ. */
export interface DonneesRamp { inspections: InspectionRamp[]; parametres: ParametresRamp; depots: Depot[]; contacts: Contact[] }

/** Une entrée du menu : son libellé, son icône, et la vue qui la porte. */
export interface EntreeNav { cle: string; icon: string; aac?: boolean; prestataire?: boolean; reserve?: string }

/** Une facette des filtres : la liste qu'elle parcourt, et la valeur qu'elle y lit. */
export interface FacetteRamp { source: 'inspections' | 'ecarts'; valeur: (x: Record<string, unknown>) => unknown }

/** Les écarts comptés par catégorie, et leur total. */
export interface CompteCat { [cle: string]: number; total: number; 1: number; 2: number; 3: number; G: number }

/** Les écarts d'un exploitant : par catégorie, pondérés, et rapportés aux items inspectés. */
export interface CompteExp extends CompteCat { score: number; items: number }
