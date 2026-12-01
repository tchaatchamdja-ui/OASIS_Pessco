// OASIS — « Exécution de la Surveillance » (SURV) : les formes que le tableau
// de bord et le formulaire des statistiques lisent (ADR-003, 5.c — n° 5.f.169).
//
// Des données venues du serveur : tout champ peut manquer.
import type {
  ActivitePlan, ConstatationExec, Dossier, EtatExec, FiltresExec, NotificationExec, PlanExec, Prestataire,
} from './partage';
import type { CriticiteExec } from './parametres-types';

/** Une activité d'un plan validé, telle que le tableau de bord la lit. */
export interface ActiviteTableau extends ActivitePlan {
  statut?: string;
  titre?: string;
  reference?: string;
}

/** Une activité retenue : l'année de son plan, et son domaine résolu. */
export interface ActiviteRetenue extends ActiviteTableau {
  plan_annee?: unknown;
  domaine_id_resolved: string;
}

/** Un plan validé et ses activités. */
export interface PlanTableau extends Omit<PlanExec, 'activites'> {
  activites?: ActiviteTableau[];
}

/** Une notification : son activité, ses dates, sa nature. */
export interface NotifTableau extends NotificationExec {
  date_activite?: string;
  date_fin_effective?: string;
  lieu_activite?: string;
  mode_supervision_id?: string;
  nature_activite?: string;
  type_supervision?: string;
  type_supervision_id?: string;
  prestataire_nom?: string;
  domaine_id?: string;
}

/** Un dossier d'exécution. */
export interface DossierTableau extends Dossier {
  secteur_id?: string;
  domaine_id?: string;
}

/** Une constatation, telle que les indicateurs la comptent. */
export interface ConstaTableau extends ConstatationExec {
  date_solde?: string;
  theme?: string;
}

/** Un prestataire et son trigramme. */
export interface PrestaTableau extends Prestataire {
  trigramme?: string;
}

/** Une criticité du référentiel, telle que la table la lit. */
export interface CriticiteTableau extends CriticiteExec {
  libelle?: string;
  nom?: string;
  statut?: string;
}

/** Le cycle de surveillance d'un prestataire (« Plans de Surveillance »). */
export interface CyclePrestataire {
  id?: string;
  nom?: string;
  debut_cycle?: unknown;
  fin_cycle?: unknown;
}

/** Une entrée du référentiel : type ou mode de supervision. */
export interface EntreeReferentiel {
  id?: string;
  type_supervision?: string;
  mode?: string;
  libelle?: string;
  nom?: string;
}

/** Les filtres du formulaire des statistiques. */
export interface FiltresStats {
  domaine: string;
  secteur: string;
  prestataire: string;
  annee: string;
  trimestre: string;
}

/** La période que la chronologie retient. */
export interface PeriodeStats {
  debut: string;
  fin: string;
}

/** Un prestataire de la piste du calendrier. */
export interface PrestaGantt {
  id: string;
  nom: string;
}

/** Les filtres du panneau du calendrier. */
export interface FiltresGantt {
  types: string[];
  avancements: string[];
  modes: string[];
  [groupe: string]: string[];
}

/** L'état de l'écran, pour ce que le tableau de bord en lit. */
export interface EtatTableau extends Omit<EtatExec, 'data' | 'filters' | 'user'> {
  data: Omit<EtatExec['data'], 'plansValidesPlanif' | 'plansValides' | 'notifications' | 'dossiers' | 'constatations'
    | 'prestataires' | 'criticites' | 'typesSupervision'> & {
    plansValidesPlanif?: PlanTableau[];
    plansValides?: PlanTableau[];
    notifications?: NotifTableau[];
    dossiers?: DossierTableau[];
    constatations?: ConstaTableau[];
    prestataires?: PrestaTableau[];
    criticites?: CriticiteTableau[];
    typesSupervision?: EntreeReferentiel[];
    modesSupervision?: EntreeReferentiel[];
    cyclesPrestataires?: CyclePrestataire[];
    dashStats?: unknown;
  };
  filters: FiltresExec;
  user?: EtatExec['user'] & { prestataire_id?: string };
  statsIndicateur?: string;
  statsOnglet?: string;
  statsFilters?: FiltresStats;
  statsPeriode?: PeriodeStats;
  _statsPrestataireCycle?: string;
  gantt?: FiltresGantt;
  _ganttActivites?: ActiviteRetenue[];
  _ganttPrestataires?: PrestaGantt[];
  _ganttHorsPlan?: NotifTableau[];
}

/** Un segment d'une répartition : son libellé, sa valeur, sa couleur. */
export interface SegmentRepartition {
  cle?: string;
  label: string;
  value: number;
  color: string;
}

/** Ce qu'un prestataire pèse dans la situation générale. */
export interface EntreePrest {
  activities: ActiviteRetenue[];
  prestataire_nom: string;
}

/** Domaine → secteur → prestataire. */
export type CarteDomaines = Record<string, Record<string, Record<string, EntreePrest>>>;

/** Le rattachement d'un prestataire. */
export interface Rattachement {
  domaine_id?: string;
  secteur_id?: string;
  nom?: string;
}

/** Les constatations d'une criticité, et leur taux de clôture. */
export interface ParCriticite {
  count: number;
  closed: number;
  rate?: number;
}

/** Les mesures d'un prestataire. */
export interface StatsPrest {
  prestataire_nom: string;
  planned: number;
  closed: number;
  execRate: number;
  constByCrit: Record<string, ParCriticite>;
  totalPConst: number;
  totalPClosed: number;
  totalClotRate: number;
}

/** Leur agrégat : secteur, domaine ou ensemble. */
export interface Agregat {
  planned: number;
  closed: number;
  totalPConst: number;
  totalPClosed: number;
  execRate?: number;
  totalClotRate?: number;
  byCrit?: Record<string, ParCriticite>;
  constByCrit?: Record<string, ParCriticite>;
}

/** Le détail qu'un indicateur ouvre : son titre, et ce qu'il compte. */
export interface DetailIndicateur {
  titre: string;
  lignes: ConstaTableau[];
}

/** Les bornes offertes au curseur de la chronologie. */
export interface BornesChrono {
  min: string;
  max: string;
}

/** Un cycle de surveillance, ses dates en texte. */
export interface CycleRetenu {
  debut: string;
  fin: string;
  nom: string;
}
