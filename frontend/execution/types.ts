// OASIS — « Exécution de la Surveillance » (SURV) : les formes que les fichiers
// convertis lisent — l'organisme, le dossier, la constatation, l'état de
// l'écran… (ADR-003, 5.c — n° 5.f.161).
//
// Sortis de `partage.ts`, qui passait les 600 lignes : des types seulement,
// que la construction efface — les paquets sont les mêmes, octet pour octet.
// `partage.ts` les réexporte : les fichiers qui les importent n'ont pas à
// changer.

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
  logo_data?: string;
  ville?: string;
  designation?: string;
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
  date_debut_effective?: string;
  prestataire_id?: string;
  equipe_chef?: string;
  prestataire_interlocuteur?: string;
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
  notification_ref?: string;
  notification_objet?: string;
  activite_id?: string;
  objet_activite?: string;
  statut?: string;
  archive?: unknown;
  date_creation?: string;
  date_debut_execution?: string;
  date_fin_execution?: string;
  constatations?: ConstatationExec[];
  realisation_checklists?: string;
  checklists_validees?: string;
}

/** Une exigence réglementaire du référentiel. */
export interface Exigence {
  id?: string;
  reference?: string;
  libelle?: string;
  statut?: string;
  secteur_id?: string;
}

/** Une constatation, telle que son formulaire et sa lecture la lisent. */
export interface ConstatationExec {
  id?: string;
  reference?: string;
  statut?: string;
  secteur_id?: string;
  domaine_id?: string;
  domaine?: string;
  emis_par?: string;
  adresse_a?: string;
  date_ouverture?: string;
  source?: string;
  ref_reglementaires?: string;
  exigence_ref?: string;
  description?: string;
  criticite?: string;
  gravite?: string;
  cas_type?: string;
  cas?: string;
  delai_solde?: string;
  delai_correction?: string;
  date_due_cloture?: string;
  date_due?: string;
  recommandation?: string;
  preuves_constatation?: unknown[];
  prestataire_id?: string;
  prestataire_nom?: string;
  date_creation?: string;
  titre?: string;
  dossier_id?: string;
  checklist_item_id?: string;
}

/** Une checklist du référentiel. */
export interface ChecklistExec {
  id?: string; reference?: string; nom?: string; description?: string; secteurs_ids?: string;
  /** La portée par domaines et par sous-activités, lue par les paramètres (n° 5.f.166). */
  domaines_ids?: string; sous_activites_ids?: string;
}
/** Un item d'une checklist. */
export interface ItemChecklist {
  id?: string; checklist_id?: string; ordre?: number; theme_id?: string; sous_theme_id?: string;
  ref_item?: string; ref_reglement?: string; description?: string; directives?: string;
}
/** Un statut de réponse configuré. */
export interface StatutChecklist {
  id?: string; libelle?: string; alias?: string; couleur?: string; ordre?: number;
}
/** Un sous-thème d'une checklist. */
export interface SousThemeChecklist {
  id?: string; checklist_id?: string; libelle?: string;
  /** Le thème et le rang, lus par les paramètres (n° 5.f.166). */
  theme_id?: string; ordre?: number;
}

/** Un rapport, tel que la liste et le document le lisent. */
export interface RapportExec {
  id?: string; reference?: string; titre?: string; statut?: string; dossier_id?: string;
  prestataire_id?: string; prestataire_nom?: string; prestataire_code?: string;
  prestataire_domaine_id?: string; prestataire_domaine_nom?: string; prestataire_domaine_code?: string;
  notification_ref?: string; date_transmission?: string; date_creation?: string;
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
  trimestre?: string;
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
    exigences?: Exigence[];
    rapports?: RapportExec[];
    constatations?: ConstatationExec[];
    checklists?: ChecklistExec[];
    checklistItems?: ItemChecklist[];
    checklistStatuts?: StatutChecklist[];
    checklistSousThemes?: SousThemeChecklist[];
    /** Les paramètres de la constatation et l'équipe d'audit (n° 5.f.166). */
    criticites?: import('./parametres-types').CriticiteExec[];
    typesCas?: import('./parametres-types').TypeCasExec[];
    rolesEquipe?: import('./parametres-types').RoleEquipe[];
  };
  user?: { nom?: string; id?: string; role?: string; prenom?: string; email?: string; username?: string; role_m3?: string };
  /** La constatation dont le volet de suivi est ouvert (n° 5.f.164). */
  selectedConstatation?: import('./pac-types').ConstatationPac | null;
  /** Les modes d'écriture du prestataire à l'étape Mise en oeuvre (n° 5.f.164). */
  pacMode?: { fncId?: unknown; modes?: string[] } | null;
  /** Le volet à rejouer après un geste (n° 5.f.164). */
  voletRejouer?: (() => unknown) | null;
  selectedNotification?: FicheNotification | null;
  selectedRapport?: unknown;
  selectedDossier?: Dossier | null;
  dossierStep?: string;
  triggerTab?: string;
  dossierTab?: string;
  filters: FiltresExec;
  dossierPageTab?: string;
  dossierEnCoursSort?: TriExec;
  dossierCloturesSort?: TriExec;
  dossierArchivesSort?: TriExec;
}
