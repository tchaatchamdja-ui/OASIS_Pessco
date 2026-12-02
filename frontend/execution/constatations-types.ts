// OASIS — « Exécution de la Surveillance » (SURV) : les formes que l'écran des
// constatations lit — la liste, le suivi terrain, la constatation hors
// activités et son circuit (ADR-003, 5.c — n° 5.f.170).
//
// Des données venues du serveur : tout champ peut manquer, et les fonctions
// les lisent comme l'ancien, sans garde de plus.
import type { EtatExec, FiltresExec, Prestataire } from './partage';
import type { ConstatationPac, PreuvePac } from './pac-types';

/** Une décision prise à la Validation : un renvoi ou un rejet, daté, signé, motivé. */
export interface DecisionCd {
  type?: string;
  motif?: string;
  date?: string;
  auteur?: string;
}

/** Une observation du valideur : le champ visé, et ce qui est demandé. */
export interface EntreeCd {
  cible?: string;
  texte?: string;
  [champ: string]: unknown;
}

/** Une version des commentaires de validation, close par une décision. */
export interface VersionCd {
  version?: number;
  issue?: string;
  close_le?: string;
  close_par?: string;
  entrees?: EntreeCd[];
}

/** Une pièce : un objet venu du serveur, ou un simple nom. */
export type PieceCd = PreuvePac | string;

/** Le prestataire, et l'adresse de repli du courriel de remise. */
export interface PrestataireCd extends Prestataire {
  email_prestataire?: string;
}

/** Une pièce remise avec la constatation. */
export interface PieceTransmiseCd {
  path?: string;
  intitule?: string;
  filename?: string;
}

/** La constatation, telle que l'écran des constatations la lit. */
export interface ConstaCd extends Omit<ConstatationPac, 'preuves_constatation'> {
  preuves_constatation?: PieceCd[];
  valideur_pac_id?: string;
  motif_rejet_pac?: string;
  motif_renvoi?: string;
  date_renvoi?: string;
  date_rejet_pac?: string;
  date_solde?: string;
  decisions_validation?: unknown;
  commentaires_validation?: unknown;
  created_by?: string;
  transmis_a?: string;
  date_transmission?: string;
  document?: { path?: string } | null;
  pieces_transmises?: PieceTransmiseCd[];
}

/** Les filtres de la barre, et les deux que la liste des constatations lit en plus. */
export interface FiltresCd extends FiltresExec {
  statut?: string;
  criticite?: string;
}

/** L'état de l'écran, pour ce que les constatations en lisent. */
export interface EtatCd extends Omit<EtatExec, 'data' | 'filters'> {
  data: Omit<EtatExec['data'], 'constatations'> & { constatations?: ConstaCd[] };
  filters: FiltresCd;
  currentConstSub?: string;
  constaExport?: (string | undefined)[];
}

/** La constatation consultée dans le formulaire, et l'étape où l'on est. */
export interface ConsultationCd {
  id: string | undefined;
  etape: unknown;
}

/** Le panneau des commentaires : la saisie en cours, son pli, les versions dépliées. */
export interface CommentairesCd {
  id: string | undefined;
  saisie: EntreeCd[];
  replie: boolean;
  versionsOuvertes: Record<string, boolean>;
}
