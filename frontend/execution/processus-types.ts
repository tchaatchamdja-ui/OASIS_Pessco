// OASIS — « Exécution de la Surveillance » (SURV) : les formes que lit le
// processus d'une activité (ADR-003, 5.c — n° 5.f.171).
//
// Lues telles que l'ancien les lisait : chaque champ est facultatif, et rien
// n'est vérifié à l'entrée — une valeur d'un autre type traverse comme avant.

/** Un rapport d'un dossier, dans ses versions. */
export interface RapportProc {
  id?: string | undefined;
  dossier_id?: string | undefined;
  statut?: string | undefined;
  version?: number | undefined;
  reference?: string | undefined;
  date_creation?: string | undefined;
  date_maj?: string | undefined;
  date_validation?: string | undefined;
  date_transmission?: string | undefined;
  created_by?: string | undefined;
  auteur_nom?: string | undefined;
  valide_par?: string | undefined;
  transmis_par?: string | undefined;
  observations_retour?: string | undefined;
}

/** Une notification d'activité — l'acte qui déclenche le circuit. */
export interface NotifProc {
  id?: string | undefined;
  statut?: string | undefined;
  reference?: string | undefined;
  reference_activite?: string | undefined;
  activite_id?: string | undefined;
  prestataire_id?: string | undefined;
  prestataire_nom?: string | undefined;
  prestataire_interlocuteur?: string | undefined;
  interlocuteur_nom?: string | undefined;
  objet_activite?: string | undefined;
  perimetre_activite?: string | undefined;
  perimetre_valide?: string | undefined;
  date_activite?: string | undefined;
  date_debut_effective?: string | undefined;
  date_fin_effective?: string | undefined;
  date_creation?: string | undefined;
  date_soumission?: string | undefined;
  date_validation?: string | undefined;
  date_envoi?: string | undefined;
  date_rejet?: string | undefined;
  date_accord?: string | undefined;
  motif_rejet?: string | undefined;
  validateur_id?: string | undefined;
  envoye_par?: string | undefined;
  envoye_par_nom?: string | undefined;
  rejete_par?: string | undefined;
  acte_par?: string | undefined;
  created_by?: string | undefined;
  secteur_id?: string | undefined;
  domaine_id?: string | undefined;
  type_supervision_id?: string | undefined;
  mode_supervision_id?: string | undefined;
  lieu_activite?: string | undefined;
  responsable_id?: string | undefined;
  nombre_inspecteurs?: unknown | undefined;
  annee?: unknown | undefined;
  hors_plan?: unknown | undefined;
  archive?: unknown | undefined;
}

/** Un dossier d'exécution, avec ses rapports quand le détail les porte. */
export interface DossierProc {
  id?: string | undefined;
  notification_id?: string | undefined;
  statut?: string | undefined;
  reference?: string | undefined;
  realisation_closed?: unknown | undefined;
  rapports?: RapportProc[] | undefined;
  date_creation?: string | undefined;
  date_ouverture?: string | undefined;
  date_maj?: string | undefined;
  date_soumission?: string | undefined;
  date_fin_execution?: string | undefined;
  created_by?: string | undefined;
}

/** Une activité d'un plan — ou celle que la notification hors plan porte. */
export interface ActiviteProc {
  id?: string | undefined;
  prestataire_id?: string | undefined;
  prestataire_nom?: string | undefined;
  objet?: string | undefined;
  description?: string | undefined;
  date_debut?: string | undefined;
  date_fin?: string | undefined;
  secteur_id?: string | undefined;
  perimetre?: string | undefined;
}

/** Un plan validé, et ses activités. */
export interface PlanProc {
  id?: string | undefined;
  activites?: ActiviteProc[] | undefined;
}

/** Une personne, inspecteur ou compte. */
export interface PersonneProc {
  id?: string | undefined;
  username?: string | undefined;
  email?: string | undefined;
  prenom?: string | undefined;
  nom?: string | undefined;
  statut?: string | undefined;
}

/** Un élément de référentiel (domaine, secteur, prestataire, type, mode…). */
export interface ReferentielProc {
  id?: string | undefined;
  code?: string | undefined;
  nom?: string | undefined;
  libelle?: string | undefined;
  trigramme?: string | undefined;
  domaine_id?: string | undefined;
  secteur_id?: string | undefined;
  sous_activite_id?: string | undefined;
  type_supervision?: string | undefined;
  mode?: string | undefined;
}

/** L'état de l'écran, tel que le processus le lit. */
export interface EtatProc {
  data: {
    notifications?: NotifProc[] | undefined;
    dossiers?: DossierProc[] | undefined;
    rapports?: RapportProc[] | undefined;
    plansValidesPlanif?: PlanProc[] | undefined;
    plansValides?: PlanProc[] | undefined;
    domaines?: ReferentielProc[] | undefined;
    secteurs?: ReferentielProc[] | undefined;
    prestataires?: ReferentielProc[] | undefined;
    sousActivites?: ReferentielProc[] | undefined;
    themesSupervision?: ReferentielProc[] | undefined;
    typesSupervision?: ReferentielProc[] | undefined;
    modesSupervision?: ReferentielProc[] | undefined;
    inspecteurs?: PersonneProc[] | undefined;
    users?: PersonneProc[] | undefined;
  };
  user?: PersonneProc | undefined;
  currentPage?: string | undefined;
  selectedDossier?: unknown | undefined;
  sliderAutonome?: unknown | undefined;
}

/** L'origine d'une ouverture : la page, et le sous-menu des états. */
export interface OrigineProc {
  page?: string | undefined;
  sub?: string | undefined;
}

/** Le contexte du volet ouvert (`EXEC_PROC`). */
export interface Proc {
  planId: string;
  activiteId: string;
  notifId: string | null;
  horsPlan: boolean;
  act: ActiviteProc | null;
  plan: PlanProc | null | undefined;
  notif: NotifProc | null;
  dossier: DossierProc | null;
  actif: boolean;
  origine: OrigineProc;
  etape?: string | undefined;
  sousEtape?: string | null | undefined;
  editionAutorisee?: boolean | undefined;
  observations?: string | undefined;
  enAction?: boolean | undefined;
  fermeDemandee?: boolean | undefined;
}

/** L'état du circuit d'une activité. */
export interface EtatCircuit {
  faites: Record<string, boolean>;
  ouvertes: Record<string, boolean>;
  courante: string | null;
  cloture: boolean;
  rapports: RapportProc[];
}

/** Une étape d'un fil d'avancement. */
export interface PasFil {
  id: string;
  label: string;
  done?: boolean | undefined;
  current?: boolean | undefined;
  selected?: boolean | undefined;
  disabled?: boolean | undefined;
  onClick?: string | undefined;
}

/** La boîte de confirmation d'un passage d'étape. */
export interface DialogueProc {
  titre?: string | undefined;
  message?: string | undefined;
  depuis?: string | undefined;
  vers?: string | undefined;
  libelle?: string | undefined;
  saisie?: { label?: string | undefined; placeholder?: string };
}

/** Les intervenants attendus à une étape, tels que le serveur les rend. */
export interface AttendusProc {
  declare?: unknown | undefined;
  peut_agir?: unknown | undefined;
  lignes?: { role?: string | undefined; cible?: string; personnes?: string[] }[];
}

/** Un jalon de l'historique. */
export interface JalonProc {
  date: string;
  libelle: string;
  acteur: string;
  detail: string;
  alerte: boolean;
}

/** Une étape de l'historique, et ses sous-étapes. */
export interface EtapeHistorique {
  id: string;
  titre: string;
  sous: { nom: string; jalons: JalonProc[] }[];
}

/** Les filtres de la page des activités, lus par le groupe hors plan. */
export interface FiltresProc {
  annee?: unknown | undefined;
  domaine?: unknown | undefined;
  prestataire?: unknown | undefined;
  search?: string | undefined;
}
