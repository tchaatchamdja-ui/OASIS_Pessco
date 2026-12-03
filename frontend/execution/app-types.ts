// OASIS — « Exécution de la Surveillance » (SURV) : les formes que la coquille
// du module lit, telles qu'elle les lit (ADR-003, 5.c — n° 5.f.172).
//
// Les données viennent du serveur et du référentiel du portail ; la coquille
// n'en lit que quelques champs, que ces types nomment. Rien n'y est vérifié :
// un champ absent reste absent, comme avant.

/** Un domaine, un secteur : le référentiel des filtres. */
export interface RefApp {
  id?: string;
  nom?: string;
  code?: string;
  domaine_id?: string;
}

/** Un prestataire, tel que les filtres et l'en-tête le lisent. */
export interface PrestataireApp {
  id?: string;
  nom?: string;
  trigramme?: string;
  domaine_id?: string;
  secteur_id?: string;
}

/** Une activité d'un plan, telle que « Planification » la rend. */
export interface ActiviteApp {
  id?: string;
  plan_id?: string;
  plan_statut?: string;
  prestataire_id?: string;
  prestataire_nom?: string;
  prestataire_code?: string;
  parent_activite_id?: string;
  desarchivee?: unknown;
  date_debut?: unknown;
  objet?: string;
  domaine_id?: string;
  secteur_id?: string;
}

/** Un plan, avec ses activités une fois assemblé. */
export interface PlanApp {
  id?: string;
  statut?: string;
  parent_plan_id?: string;
  remplace_par?: unknown;
  annee?: unknown;
  titre?: string;
  reference?: string;
  activites?: ActiviteApp[];
  nb_activites?: number;
  _planArchive?: boolean;
}

/** Une notification d'activité, telle que la cloche et la page du prestataire la lisent. */
export interface NotifApp {
  id?: string;
  statut?: string;
  valideur_id?: string;
  created_by?: string;
  reference?: string;
  objet?: string;
  objet_activite?: string;
  activite_id?: string;
  prestataire_id?: string;
  prestataire_nom?: string;
  accuse_reception?: unknown;
  date_creation?: string;
  date_edition?: string;
  date_activite?: string;
  date_debut_effective?: string;
  date_debut_prevue?: string;
  date_fin_effective?: string;
  date_fin_prevue?: string;
}

/** Une constatation, telle que la cloche et les filtres la lisent. */
export interface ConstaApp {
  statut?: unknown;
  reference?: string;
  description?: string;
  titre?: string;
  prestataire_id?: string;
  date_due?: string;
  date_ouverture?: string;
  date_creation?: string;
  date_renvoi?: string;
  date_soumission_pac?: string;
  date_validation_pac?: string;
  date_transmission?: string;
  date_rejet_pac?: string;
  date_due_cloture?: string;
}

/** Un rapport, tel que les filtres le lisent. */
export interface RapportApp {
  prestataire_id?: string;
  date_transmission?: string;
  date_creation?: string;
}

/** Un dossier : seul son identifiant compte ici. */
export interface DossierApp {
  id?: string;
}

/** Une criticité paramétrée (menu Paramètres). */
export interface CriticiteApp {
  item?: unknown;
  alias?: unknown;
  delai_cloture?: unknown;
}

/** Un type de cas paramétré. */
export interface TypeCasApp {
  item?: unknown;
}

/** Un type de supervision du référentiel. */
export interface TypeSupApp {
  id?: string;
  type_supervision?: string;
  libelle?: string;
  nom?: string;
}

/** Un mode de supervision du référentiel. */
export interface ModeSupApp {
  id?: string;
  mode?: string;
  libelle?: string;
  nom?: string;
}

/** Les données du module, chargées par `execLoadData`. */
export interface DonneesApp {
  dashStats?: unknown;
  plansValides?: PlanApp[];
  notifications?: NotifApp[];
  dossiers?: DossierApp[];
  constatations?: ConstaApp[];
  rapports?: RapportApp[];
  criticites?: CriticiteApp[];
  typesCas?: TypeCasApp[];
  domaines?: RefApp[];
  secteurs?: RefApp[];
  sousActivites?: unknown;
  prestataires?: PrestataireApp[];
  inspecteurs?: unknown;
  aac?: unknown;
  typesSupervision?: TypeSupApp[];
  modesSupervision?: ModeSupApp[];
  themesSupervision?: unknown;
  exigences?: unknown;
  _staticLoaded?: boolean;
  plansValidesPlanif?: PlanApp[];
  plansArchivesPlanif?: PlanApp[];
  racineActivite?: Record<string, string>;
  cyclesPrestataires?: unknown;
}

/** Les filtres des listes. */
export interface FiltresApp {
  domaine: string;
  secteur: string;
  prestataire: string;
  statut: string;
  search: string;
  annee: string;
  trimestre: string;
  criticite: string;
  type_supervision: string;
  mode_supervision: string;
  avancement: string;
}

/** Le compte connecté, tel que la coquille le lit. */
export interface CompteApp {
  id?: string;
  nom?: string;
  prenom?: string;
  role?: string;
  role_m3?: string;
  prestataire_id?: string;
  prestataires?: unknown;
  domaines?: unknown;
}

/** L'état de l'écran (`EXEC_STATE`). */
export interface EtatApp {
  user: CompteApp | null;
  lang: string;
  theme: string;
  currentPage: string;
  currentConstSub: string;
  sidebarCollapsed: boolean;
  data: DonneesApp;
  filters: FiltresApp;
  planTab: string;
  triggerTab: string;
  selectedNotification: unknown;
  selectedDossier: DossierApp | null;
  selectedConstatation: unknown;
  selectedRapport: unknown;
  sliderOpen: boolean;
  sliderContent: string;
  sliderSize: string;
  _dossierRequestId: number;
  /** Le volet à rejouer après un changement de langue. */
  voletRejouer?: unknown;
  /** Le volet où ramène le bouton Retour. */
  retourVolet?: unknown;
  /** La provenance posée par l'appelant, consommée par le formulaire qui s'ouvre. */
  _retourEnAttente?: unknown;
  /** L'objet affiché par le formulaire dont on garde la provenance. */
  _retourCle?: unknown;
}

/** Une entrée de la barre : sa clé de libellé, son icône, sa réserve. */
export interface EntreeNav {
  labelKey: string;
  icon: string;
  reserve?: string;
}

/** Une alerte de la cloche. */
export interface AlerteApp {
  type: string;
  severity?: string;
  icon: string | undefined;
  label: string;
  date: unknown;
  ref?: string | undefined;
  days?: number;
}
