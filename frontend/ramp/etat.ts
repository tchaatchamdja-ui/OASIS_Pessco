// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les types de
// l'état de l'écran, et de ce que les écrans y lisent (ADR-003, 5.c —
// n° 5.f.148).
//
// Ils vivaient dans `partage.ts`, qui les réexporte : aucun import ne change.
// Ils n'en sortent que pour la place — l'écran des paramètres ajoute à l'état
// une quinzaine de champs et six types, et `partage.ts` aurait passé les six
// cents lignes. Des types seuls : rien ici ne s'exécute, et les paquets
// construits n'en changent pas d'un octet.
//
// `RAMP_STATE` lui-même s'y importera quand `ramp-app.js` sera converti.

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
  // Le dépôt, les contacts et les paramètres (n° 5.f.148). `ramp-app.js` pose
  // ces champs au départ, et l'ancien les lisait sans garde : ils sont dus.
  user: CompteRamp | null;
  filtres: Record<string, unknown>;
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
export interface CompteRamp { username?: string; role_ramp?: string; etats?: string[] }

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
