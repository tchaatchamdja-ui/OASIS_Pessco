// OASIS — « Exécution de la Surveillance » (SURV) : les formes que lisent la
// liste des activités et le volet d'un dossier (ADR-003, 5.c — n° 5.f.168).
//
// Ce que `types.ts` déclare déjà, augmenté des champs que ces écrans lisent.
// Des données venues du serveur : tout champ peut manquer. Les champs que le
// serveur rend tantôt en texte JSON, tantôt en tableau, sont `unknown` : le
// code les départage par `typeof`, comme l'ancien.
import type { ConstatationExec, EtatExec, NotificationExec, Prestataire, RapportExec } from './types';

/** Un membre d'équipe, ou son nom seul. */
export type MembreEquipe = string | { nom?: string; role?: string };

/** Une ligne de programme. */
export interface LigneProgramme {
  date?: string;
  horaire?: string;
  actions?: string;
  correspondant?: string;
  [champ: string]: string | undefined;
}

/** Une pièce jointe de la réalisation. */
export interface PieceJointe {
  filename?: string;
  name?: string;
  description?: string;
  path?: string;
  orig_name?: string;
}

/**
 * Un fichier déposé. Le serveur en rend parfois le **nom seul** : le code le
 * lit alors par `f.filename || f`, et ses champs manquent — comme l'ancien.
 */
export interface FichierLu {
  filename?: string;
  path?: string;
  name?: string;
}

/** Une annexe du rapport. */
export interface AnnexeObjet {
  intitule?: string;
  contenu?: string;
  filename?: string;
  files?: FichierLu[];
}

/** Une annexe, ou le nom de son fichier. */
export type AnnexeDossier = string | AnnexeObjet;

/** Une pièce complémentaire transmise avec le rapport. */
export interface PieceTransmise {
  /** Lu sur `dataset`, il peut manquer. */
  path?: string | undefined;
  filename?: string;
  intitule?: string;
}

/** Un rapport, tel que le volet du dossier le lit. */
export interface RapportActivite extends RapportExec {
  version?: number;
  commentaires_apercu?: string;
  document?: { path?: string };
  transmis_a?: string;
  pieces_transmises?: PieceTransmise[];
}

/** Une constatation, telle que l'onglet du dossier la lit. */
export interface ConstatationActivite extends ConstatationExec {
  nom?: string;
}

/** Une notification, telle que la liste des activités la lit. */
export interface NotifActivite extends NotificationExec {
  secteur_id?: string;
  reference_activite?: string;
  date_activite?: string;
  date_fin_effective?: string;
}

/** Un dossier, tel que la liste et le volet le lisent. */
export interface DossierActivite {
  id?: string;
  reference?: string;
  statut?: string;
  current_step?: string;
  prestataire_id?: string;
  prestataire_nom?: string;
  notification_id?: string;
  notification_ref?: string;
  notification_objet?: string;
  objet_activite?: string;
  secteur_id?: string;
  date_creation?: string;
  date_maj?: string;
  date_debut?: string;
  date_debut_execution?: string;
  date_fin_execution?: string;
  interlocuteur_email?: string;
  observations_retour?: string;
  realisation_closed?: unknown;
  redaction_closed?: unknown;
  realisation_date_debut?: string;
  realisation_date_fin?: string;
  realisation_nature?: string;
  realisation_lieu?: string;
  realisation_perimetre?: string;
  realisation_activite?: string;
  realisation_equipe?: unknown;
  realisation_programme?: unknown;
  realisation_checklists?: unknown;
  realisation_pieces_jointes?: unknown;
  checklists_validees?: string;
  notif_equipe?: unknown;
  notif_programme?: unknown;
  notif_date_debut?: string;
  notif_date_fin?: string;
  notif_date_edition?: string;
  notif_perimetre?: string;
  notif_perimetre_valide?: string;
  notif_referentiels?: string;
  notif_documents_requis?: string;
  notif_prestataire_designation?: string;
  notif_fonction_responsable?: string;
  notif_nom_responsable?: string;
  notif_interlocuteur?: string;
  notif_interlocuteur_nom?: string;
  notif_interlocuteur_email?: string;
  notif_nature?: string;
  notif_lieu?: string;
  notif_fait_a?: string;
  notif_signataire?: string;
  type_rapport?: string;
  type_rapport_autre?: string;
  dates_activite?: string;
  description_activite?: string;
  equipe_inspection?: string;
  aspects_couverts?: string;
  referentiel?: string;
  synthese_points_forts?: string;
  synthese_points_faibles?: string;
  opportunites_amelioration?: string;
  resume_global_constatations?: string;
  conclusion?: string;
  rapports?: RapportActivite[];
  constatations?: ConstatationActivite[];
  checklists?: FichierLu[];
  annexes?: AnnexeDossier[];
  [champ: string]: unknown;
}

/** Un organisme, tel que l'adresse du courriel le lit. */
export interface PrestataireActivite extends Prestataire {
  email_prestataire?: string;
}

/** Une étape du formulaire Dossier, ou une section de la rédaction. */
export interface EtapeDossier {
  id: string;
  label: string;
}

/** L'état d'une étape : ouverte, close, modifiable. */
export interface EtatEtape {
  unlocked: boolean;
  closed: boolean;
  editable: boolean;
}

/** Les valeurs reprises de la notification et de la réalisation. */
export interface DefautsDossier {
  notifObjet: string;
  notifDates: string;
  notifEquipe: string;
  notifPerimetre: string;
  notifRefs: string;
  notifProgramme: LigneProgramme[];
}

/** L'état de l'écran, pour ce que le volet du dossier en lit et y écrit. */
export interface EtatActivites extends Omit<EtatExec, 'selectedDossier' | 'filters' | 'data'> {
  data: Omit<EtatExec['data'], 'dossiers' | 'notifications' | 'prestataires'> & {
    dossiers?: DossierActivite[];
    notifications?: NotifActivite[];
    prestataires?: PrestataireActivite[];
  };
  _dossierRequestId: number;
  dossierRedactionSubtab?: string;
  selectedDossier?: DossierActivite | null;
  filters: EtatExec['filters'] & { statut?: string };
}
