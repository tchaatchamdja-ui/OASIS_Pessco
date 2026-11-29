// OASIS — « Exécution de la Surveillance » (SURV) : les formes que le suivi
// du PAC lit en plus de celles du volet — l'échange, le suivi de l'Autorité,
// la pièce du composeur (ADR-003, 5.c — n° 5.f.165).
//
// Des formes **lues** : rien ne les garantit côté serveur.
import type { CommentaireSuivi } from './pac-types';

/** Un message du fil des échanges. */
export interface EchangePac {
  auteur_id?: string;
  auteur_prenom?: string;
  auteur_nom?: string;
  auteur_type?: string;
  contenu?: string;
  date_creation?: string;
}

/** Un suivi général de l'Autorité. */
export interface SuiviAac {
  date?: string;
  auteur?: string;
  texte?: string;
}

/** Une pièce jointe d'un commentaire de suivi. */
export interface PieceSuivi {
  filename?: string;
  path?: string;
}

/** Un commentaire du fil de suivi, avec ses pièces. */
export interface CommentaireFil extends CommentaireSuivi {
  fichiers?: PieceSuivi[];
}
