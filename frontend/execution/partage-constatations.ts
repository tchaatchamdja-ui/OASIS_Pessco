// OASIS — « Exécution de la Surveillance » (SURV) : ce que l'écran des
// constatations lit sur la page en plus de `partage.ts` (ADR-003, 5.c —
// n° 5.f.170).
//
// Mêmes règles que `partage.ts` : chaque nom est lu **au moment de l'appel**,
// comme le fichier en JavaScript le lisait par son nom nu, et les relais
// transmettent les arguments reçus, et eux seuls. Les formes en « De » rendent
// la fonction elle-même : l'ancien résolvait le nom **avant** d'évaluer des
// arguments qui appellent d'autres fonctions, et le même ordre est gardé.
//
// | Nom | Défini par |
// |---|---|
// | `EXEC_STATE` | `exec-app.js`, un `const` du premier niveau, lu par son nom nu — ici sous la forme que les constatations en lisent |
// | `EXEC_CONSTA_EN_VIGUEUR` | le sas `exec-dashboard` (n° 5.f.169), qui le pose sur `window`, où le nom nu le trouve |
// | `_execPieceLien`, `_execCourrielFichiers` | le sas `exec-activites` (n° 5.f.168) |
// | `_execDocHtml`, `_execFicheConstatCorps` | le sas `exec-pac-suivi` (n° 5.f.165) |
// | `_execCommentaireSuiviHtml` | le sas `exec-pac-suivi` — appelé ici **avec deux arguments**, comme l'ancien |
// | `api` | `exec-boot.js`, une `function` du premier niveau — posée sur `window` par le sas `exec-boot` depuis le n° 5.f.173 |
// | `oasisTelecharger` | le socle (`commun`) |
import { requis } from './partage';
import type { EtatCd } from './constatations-types';

declare const EXEC_STATE: EtatCd;
declare const EXEC_CONSTA_EN_VIGUEUR: Set<string>;

/** L'état de l'écran, tel que les constatations le lisent. */
export const etatCd = (): EtatCd => EXEC_STATE;
/** Les statuts d'une constatation remise au prestataire (`EXEC_CONSTA_EN_VIGUEUR`). */
export const constaEnVigueur = (): Set<string> => EXEC_CONSTA_EN_VIGUEUR;

/** Un champ lu sans garde, comme l'ancien : une pièce peut n'être qu'un nom. */
export const lire = (p: unknown, cle: string): unknown => (p as Record<string, unknown>)[cle];

/** Le message d'une erreur, lu comme `e?.message`. */
export const messageOpt = (e: unknown): string | undefined => (e as { message?: string } | null | undefined)?.message;

/** Une requête (`api`), résolue avant ses arguments. */
export function apiDe(): NonNullable<Window['api']> {
  return requis('api');
}
/** Un téléchargement par navigation (`oasisTelecharger`), résolu avant son argument. */
export function telechargerDe(): NonNullable<Window['oasisTelecharger']> {
  return requis('oasisTelecharger');
}
/** Le lien d'une pièce (`_execPieceLien`, sas `exec-activites`). */
export function pieceLien(...args: Parameters<NonNullable<Window['_execPieceLien']>>): string {
  return requis('_execPieceLien')(...args);
}
/** Les pièces jointes au courriel (`_execCourrielFichiers`, sas `exec-activites`). */
export function courrielFichiers(): ReturnType<NonNullable<Window['_execCourrielFichiers']>> {
  return requis('_execCourrielFichiers')();
}
/** Le document imprimable (`_execDocHtml`, sas `exec-pac-suivi`), résolu avant ses arguments. */
export function docHtmlDe(): NonNullable<Window['_execDocHtml']> {
  return requis('_execDocHtml');
}
/** Le corps de la fiche de constat (`_execFicheConstatCorps`, sas `exec-pac-suivi`). */
export function ficheConstatCorps(...args: Parameters<NonNullable<Window['_execFicheConstatCorps']>>): string {
  return requis('_execFicheConstatCorps')(...args);
}
/**
 * Un commentaire du fil de suivi (`_execCommentaireSuiviHtml`), en lecture.
 * L'ancien ne lui passait que le commentaire et `false` : le rang et le pli
 * restent absents, et non `undefined` passés.
 */
export function commentaireSuivi(...args: [c: unknown, editable: unknown]): string {
  const f = requis('_execCommentaireSuiviHtml') as (c: unknown, editable: unknown) => string;
  return f(...args);
}
