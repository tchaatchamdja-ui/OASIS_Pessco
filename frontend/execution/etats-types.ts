// OASIS — « Exécution de la Surveillance » (SURV) : les formes que lit le menu
// « États » et les deux onglets de paramètres qu'il tient (ADR-003, 5.c —
// n° 5.f.167).
//
// Ce que `types.ts` déclare déjà, augmenté des champs que ce menu lit et que
// les autres fichiers ne lisaient pas. Des données venues du serveur : tout
// champ peut manquer.
import type { ActivitePlan, Dossier, Inspecteur, NotificationExec, PlanExec, RapportExec } from './types';

/** Une notification, telle que les états la lisent. */
export interface NotifEtat extends NotificationExec {
  prestataire_nom?: string;
  secteur_id?: string;
  date_activite?: string;
  date_fin_effective?: string;
  date_soumission?: string;
  date_envoi?: string;
  date_archivage?: string;
  accuse_reception?: unknown;
  arret?: unknown;
  motif_arret?: string;
}

/** Un dossier, tel que les états le lisent. */
export interface DossierEtat extends Dossier {
  date_soumission?: string;
  date_archivage?: string;
  date_maj?: string;
  rapports?: RapportEtat[];
}

/** Un rapport, tel que les états le lisent. */
export interface RapportEtat extends RapportExec {
  date_validation?: string;
}

/** Un plan, tel que les états le lisent. */
export interface PlanEtat extends PlanExec {
  archiver_le?: string;
  activites?: ActivitePlan[];
}

/** Un inspecteur, tel que le rappel le lit. */
export interface InspecteurEtat extends Inspecteur {
  user_id?: string;
  email?: string;
}

/** Une ligne d'état : l'activité, sa notification et son dossier. */
export interface LigneEtat {
  planId?: string | undefined;
  activiteId?: string | undefined;
  horsPlan?: boolean | undefined;
  planNom?: string | undefined;
  planArchive?: boolean | undefined;
  planArchiveLe?: string | undefined;
  objet?: string | undefined;
  prestataire?: string | undefined;
  prestataire_id?: string | undefined;
  secteur_id?: string | undefined;
  debut?: string | undefined;
  fin?: string | undefined;
  responsable_id?: string | undefined;
  responsable?: string | undefined;
  notif?: NotifEtat | null | undefined;
  dossier?: DossierEtat | null | undefined;
  rapports?: RapportEtat[] | undefined;
  // Posés par la répartition.
  limite?: Date | null | undefined;
  jours?: number | null | undefined;
  attenteAccuse?: boolean | undefined;
  arretee?: unknown | undefined;
}

/** Les actions en attente, par étape. */
export interface EnCoursEtats {
  brouillons: LigneEtat[]; validation_notif: LigneEtat[]; confirmation: LigneEtat[];
  rapport: LigneEtat[]; validation_rapport: LigneEtat[]; transmission: LigneEtat[]; cloture: LigneEtat[];
  [cle: string]: LigneEtat[];
}

/** Les lignes réparties par état. */
export interface RepartitionEtats {
  aDeclencher: LigneEtat[];
  enVie: LigneEtat[];
  enCours: EnCoursEtats;
  cloturees: LigneEtat[];
  archivees: LigneEtat[];
}

/** Un délai du processus, tel que l'onglet des délais le décrit. */
export interface DescriptionDelai {
  cle: string; libelle: string; depuis: string; jusqua: string; aide: string; unite: string; ou: string;
}

/** Un groupe de délais. */
export interface GroupeDelais {
  cle: string; titre: string; aide: string; delais: DescriptionDelai[];
}

/** L'état du menu : le sous-onglet, les délais, les volets ouverts. */
export interface EtatEtats {
  sub: string;
  delais: Record<string, number>;
  ouvertes: Record<string, boolean>;
  delaisModifiable?: boolean;
}

/** Un segment de la composition d'une référence. */
export interface SegmentRef {
  type?: string;
  valeur?: string;
  longueur?: unknown;
  [champ: string]: unknown;
}

/** La composition d'une référence. */
export interface ModeleRef {
  separateur?: string;
  segments?: SegmentRef[];
}

/** Un type de segment, tel que le serveur le décrit. */
export interface TypeSegment {
  cle?: string; libelle?: string; saisie?: unknown; longueur?: unknown;
}

/** L'état de l'onglet des références. */
export interface EtatRefs {
  modeles: Record<string, ModeleRef>;
  defauts?: Record<string, ModeleRef>;
  segments: TypeSegment[];
  modifiable: boolean;
  charge: boolean;
  ouvertes: Record<string, boolean>;
}

/** Une colonne des tables des états. */
export interface ColonneEtat {
  titre: string;
  largeur?: string;
  centre?: boolean;
}
