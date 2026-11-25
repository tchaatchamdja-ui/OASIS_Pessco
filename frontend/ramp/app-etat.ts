// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'état du module, posé au départ — la racine
// de l'API, la vue, l'instance, les filtres, les écrans et ce qu'ils retiennent (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import type { EtatRamp } from './etat';

export const RAMP_API = '/api/m/ramp';

export const RAMP_STATE: EtatRamp = {
  user: null,
  privilege: '',
  // Vue active du module : « aac » ou « prestataire ». Le serveur la pose au
  // contexte ; elle commande les menus, les boutons et le périmètre affiché.
  vue: { vue: 'aac', disponible: false, prestataire_id: '', prestataires: [], exploitants: [] },
  // Instance regardée, servie par le contexte : { disponible, locale,
  // courante, instances }. Commune au portail et aux six modules.
  instance: {},
  // Ce que l'organisme a confié au compte, en vue Prestataire.
  droitsPrestataire: [],
  adminPrestataire: false,
  etatsInspection: [],
  etatsContact: [],
  currentPage: 'dashboard',
  sidebarCollapsed: localStorage.getItem('ramp_sidebar') === 'true',
  theme: 'blue-dark',
  lang: 'fr',
  data: {
    inspections: [],
    parametres: { familles: {}, modifiable: false },
    depots: [],
    contacts: [],
  },
  // Onze filtres, communs au tableau de bord, aux statistiques et aux deux
  // listes : c'est le même jeu de données qu'on regarde sous quatre angles.
  filtres: {
    annee: '', trimestre: [], etat: '', exploitant: '', aeronef: '',
    immatriculation: '', categorie: '', action: '', statut: '', recherche: '',
    // États membres retenus par la barre basse des listes : plusieurs à
    // la fois, en plus des critères de la barre haute.
    paysUemoa: [],
    // Filtres propres à l'écran Dépôt.
    depotAnnee: '', depotMois: '', depotAuteur: '', depotRecherche: '',
  },
  // Le carnet des correspondants s'ouvre rangé par État : c'est par là qu'on
  // le parcourt. Les autres tables s'ouvrent dans l'ordre de leurs données.
  tri: { insp: null, ecarts: null, situation: null, contacts: { cle: 'etat', sens: 'asc' } },
  // Écrans à état propre.
  apercu: null,
  // Recherche escamotable des écarts : dépliée ou non.
  rechercheOuverte: false,
  // Panneau des trimestres ouvert.
  trimestresOuvert: false,
  // Parts retirées des anneaux des statistiques, par graphique.
  anneauxMasques: {},
  // États retirés des deux histogrammes « par États » des statistiques.
  etatsExclus: {},
  // Série affichée par ces histogrammes : les deux, ou l'une d'elles.
  etatsSerie: 'toutes',
  // Répartition temporelle : pas de temps, périodes retenues, menu ouvert.
  tempsPas: 'mois',
  tempsSerie: 'toutes',
  tempsSelection: {},
  tempsMenu: '',
  // Année observée par les graphiques mensuel / trimestriel / semestriel.
  tempsAnnee: '',
  // Générateur de tables : catalogue des champs, colonnes posées, forme.
  tableChamps: null,
  tableLiees: {},
  tableColonnes: [],
  // Filtres propres à l'export du générateur.
  tableFiltres: {},
  // Totaux demandés dans la table exportée.
  tableTotaux: { colonnes: true, sousTotaux: true, general: true },
  // Les aéronefs des statistiques : par modèle-variante ou par désignation.
  statsAeronefMode: 'modele',
  aeronefsCorrespondances: null,
  // Catégories retirées de l'anneau du tableau de bord, par un clic sur leur
  // ligne de légende.
  catMasquees: {},
  // Fiche POI d'origine de l'inspection affichée en rapport, si elle existe.
  apercuPoi: null,
  // Sous-menu actif du menu « États ».
  // Volet ouvert : la fonction qui le redessine. Tant qu'elle est posée,
  // `rampRenderPage` la rejoue au lieu de rendre la page sous-jacente.
  voletRejouer: null,
  importPrevisu: [],
  paramOnglet: 'pays',
  // Bande latérale des sous-menus des Paramètres : repliée ou non.
  paramBarreRepliee: false,
  paramEnCours: null,
  depotEnCours: null,
  contactEnCours: null,
  // Groupes de contacts : absent = déplié, `false` = replié à la main.
  groupesOuverts: {},
  // Groupes d'items dépliés à l'écran des paramètres. Absent = déplié.
  groupesItems: {},
  // Nomenclature des aéronefs : servie page par page, elle a son propre état.
  // `ouverts` retient les désignations dépliées — absent = replié, une liste
  // de mille désignations ne s'ouvre pas d'un bloc.
  aeronefs: {
    chargement: false, resultat: null, page: 1, ouverts: {},
    filtres: { designation: '', constructeur: '', etat: '', recherche: '' },
  },
  aeronefEnCours: null,
  // Pays : les 249 entités ISO 3166-1, servies d'un bloc et filtrées ici.
  pays: {
    chargement: false, liste: [], modifiable: false,
    filtres: { uemoa: '', aac: '', recherche: '' },
  },
  paysEnCours: null,
  // Fiches d'inspection (POI) : la liste, le paramétrage qui alimente le
  // formulaire, et la fiche ouverte.
  poi: {
    chargement: false, demande: false, liste: [], contexte: null, peutSaisir: false,
    filtres: { statut: '', etat: '', recherche: '' },
  },
  poiEnCours: null,
  poiGroupesReplies: {},
  // Listes ouvertes du formulaire dont on a demandé la saisie libre.
  poiSaisieLibre: {},
  // Étape de la fiche que l'on consulte, quand elle diffère de l'étape
  // courante du circuit.
  poiVue: '',
  selecteurAeronef: null,
  // Classe d'action choisie à la main : le calcul automatique s'efface alors.
  poiClasseManuelle: false,
  // Commentaires de validation : saisie en cours, versions dépliées, et
  // repli horizontal du panneau.
  poiCommentairesSaisie: [],
  poiVersionsOuvertes: {},
  // Volets de l'étape Transmission : fermés tant qu'on ne les ouvre pas.
  poiVoletsTransmission: {},
  poiCommentairesReplies: false,
  pieceEnCours: null,
  // Aéroports : une cinquantaine de plateformes, servies d'un bloc et
  // filtrées à l'écran. `replies` retient les pays refermés — absent =
  // déplié, huit pays tiennent à l'écran.
  aeroports: {
    chargement: false, liste: [], modifiable: false, replies: {},
    filtres: { pays: '', statut: '', recherche: '' },
  },
  aeroportEnCours: null,
  lignesDepliees: {},
  // Écarts dépliés à l'état « Écarts » : absent = replié.
  ecartsDeplies: {},
  // Inspections dépliées au menu « Inspections » : le rang ouvre la liste de
  // ses écarts. Absent = replié.
  inspectionsDepliees: {},
  // Écart dont on suit le plan d'actions correctives, et action visée par la
  // preuve en cours de dépôt.
  pacEnCours: null,
  preuveAction: 'curative',
  pacEvaluationRepliee: false,
  pacSuiviEdite: '',
};
