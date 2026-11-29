// OASIS — « Exécution de la Surveillance » (SURV) : le suivi d'un PAC tel que
// son volet le lit — la constatation, son plan, son évaluation, ses pièces
// (ADR-003, 5.c — n° 5.f.164).
//
// Des formes **lues** : rien ne les garantit côté serveur, les fonctions les
// lisent comme l'ancien, sans garde de plus.
import type { ConstatationExec } from './partage';

/** Une pièce jointe, venue du serveur ou d'un dépôt à l'instant. */
export interface PreuvePac {
  numero?: number;
  filename?: string;
  path?: string;
  intitule?: string;
  commentaire?: string;
  date?: string;
}

/** Le motif d'un champ amendé. */
export interface MotifPac {
  motif?: string;
  precision?: string;
}

/** Le plan d'actions correctives — sa première ligne fait foi. */
export interface ActionPac {
  cause_primaire?: string;
  action_curative?: string;
  actions_correctives?: string;
  curative_date_prevue?: string;
  corrective_date_prevue?: string;
  curative_preuves?: (PreuvePac | string)[];
  corrective_preuves?: (PreuvePac | string)[];
  motifs_amendement?: Record<string, MotifPac> | null;
  [cle: string]: unknown;
}

/** Une information datée et signée : renvoi, soumission, preuves. */
export interface InfoPac {
  date?: string;
  auteur?: string;
  motif?: string;
}

/** L'acceptation du plan par l'Autorité. */
export interface AcceptationPac {
  accepte?: string;
  date?: string;
}

/** La vérification de la mise en oeuvre. */
export interface VerificationPac {
  preuves_acceptees?: string;
  isolement_realise?: string;
  risques_traites?: string;
  date_acceptation_preuves?: string;
  acceptees_par?: string;
  verification_terrain?: unknown;
  suivis?: unknown[];
  preuves_mise_oeuvre?: (PreuvePac | string)[];
}

/** La clôture de la constatation. */
export interface CloturePac {
  mise_en_oeuvre_effective?: string;
  date_solde?: string;
  solde_par?: string;
}

/** L'évaluation de l'Autorité. */
export interface EvaluationAnac {
  acceptation?: AcceptationPac;
  verification?: VerificationPac;
  cloture?: CloturePac;
}

/** Un commentaire du fil de suivi. */
export interface CommentaireSuivi {
  date?: string;
  auteur?: string;
  items?: string[];
  precision?: string;
  texte?: string;
  publie?: boolean;
}

/** L'évaluation enregistrée sur la constatation (`commentaire_evaluation`). */
export interface EvaluationPac {
  evaluation_anac?: EvaluationAnac;
  submit_info?: InfoPac | null;
  items_comments?: Record<string, { date?: string; auteur?: string; texte?: string }[] | null | undefined>;
  suivi_commentaires?: CommentaireSuivi[];
  rejet_info?: InfoPac | null;
  preuves_info?: InfoPac | null;
  preuves_refus?: InfoPac | null;
  retour_mise_oeuvre?: InfoPac | null;
  legacy_comment?: string;
}

/** Une version antérieure du plan. */
export interface VersionPac {
  actions_correctives?: ActionPac[];
  acceptation?: { date?: string };
  date?: string;
  auteur?: string;
}

/** Un ajustement du rappel de la constatation. */
export interface AjustementPac {
  portee?: string;
  auteur?: string;
  date?: string;
  motif?: string;
  changements?: { libelle?: string; champ?: string; avant?: string; apres?: string }[];
}

/** La constatation, telle que le volet du suivi la lit. */
export interface ConstatationPac extends ConstatationExec {
  commentaire_evaluation?: EvaluationPac | string;
  actions_correctives?: ActionPac[];
  pac_accepte?: { actions_correctives?: ActionPac[] };
  versions_pac?: VersionPac[];
  ajustements?: AjustementPac[];
  date_solde?: string;
}

/** Un champ suivi de l'amendement. */
export interface ChampSuivi {
  cle: string;
  id: string;
  libelle: string;
  ancre: string;
}
