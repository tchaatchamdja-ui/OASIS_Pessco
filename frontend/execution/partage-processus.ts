// OASIS — « Exécution de la Surveillance » (SURV) : ce que le processus d'une
// activité lit sur la page en plus de `partage.ts` et de
// `partage-constatations.ts` (ADR-003, 5.c — n° 5.f.171).
//
// Mêmes règles : chaque nom est lu **au moment de l'appel**, comme le fichier
// en JavaScript le lisait par son nom nu, et les relais transmettent les
// arguments reçus, et eux seuls. Les formes en « De » rendent la fonction
// elle-même : l'ancien résolvait le nom **avant** d'évaluer des arguments qui
// appellent d'autres fonctions, et le même ordre est gardé.
//
// | Nom | Défini par |
// |---|---|
// | `EXEC_STATE` | `exec-app.js`, un `const` du premier niveau, lu par son nom nu — ici sous la forme que le processus en lit |
// | `_formatDatetime` | `exec-app.js`, une `function` du premier niveau — lue **comme valeur**, par son nom nu : l'historique n'appelle la date et l'heure que si le nom en porte une |
// | `execNavigateTo`, `execSetLang`, `execSetTheme` | `exec-app.js`, des `function` du premier niveau ; les deux dernières sont **enveloppées** ici |
// | (les trois lignes ci-dessus) | posés sur `window` par le sas `exec-app` depuis le n° 5.f.172, sous les mêmes noms et au même rang |
// | `execPreviewNotification`, `execEditNotification`, `execOpenExchangeSlider` | le sas `exec-notifications` (n° 5.f.163) |
// | `execStartNotification` | le sas `exec-plans` (n° 5.f.158) |
// | `oasisDatesBorner`, `oasisDatesControler` | le socle (`oasis-dates`) |
// | `oasisSaisir` | le socle (`oasis-toast`), résolu avant ses arguments |
import { requis } from './partage';
import type { EtatProc } from './processus-types';

declare const EXEC_STATE: EtatProc;
declare const _formatDatetime: ((d: unknown) => string) | undefined;

declare global {
  interface Window {
    execNavigateTo?: (page: string) => unknown;
    execSetLang?: (...args: unknown[]) => unknown;
    execSetTheme?: (...args: unknown[]) => unknown;
  }
}

/** L'état de l'écran, tel que le processus le lit. */
export const etatProc = (): EtatProc => EXEC_STATE;

/** La date et l'heure (`_formatDatetime`), lue comme valeur par son nom nu. */
export const dateHeureValeur = (): ((d: unknown) => string) | undefined => _formatDatetime;

/** La navigation vers une page (`execNavigateTo`). */
export function naviguer(...args: [page: string]): unknown {
  return requis('execNavigateTo')(...args);
}
/** La fiche officielle d'une notification (`execPreviewNotification`). */
export function apercuNotification(...args: Parameters<NonNullable<Window['execPreviewNotification']>>): ReturnType<NonNullable<Window['execPreviewNotification']>> {
  return requis('execPreviewNotification')(...args);
}
/** Le formulaire d'une notification existante (`execEditNotification`). */
export function editerNotification(...args: Parameters<NonNullable<Window['execEditNotification']>>): ReturnType<NonNullable<Window['execEditNotification']>> {
  return requis('execEditNotification')(...args);
}
/** Le formulaire d'une notification à déclencher (`execStartNotification`). */
export function demarrerNotification(...args: Parameters<NonNullable<Window['execStartNotification']>>): ReturnType<NonNullable<Window['execStartNotification']>> {
  return requis('execStartNotification')(...args);
}
/** Le fil des échanges d'une notification (`execOpenExchangeSlider`). */
export function ouvrirEchanges(...args: Parameters<NonNullable<Window['execOpenExchangeSlider']>>): ReturnType<NonNullable<Window['execOpenExchangeSlider']>> {
  return requis('execOpenExchangeSlider')(...args);
}
/** Les bornes de deux dates (`oasisDatesBorner`). */
export function datesBorner(...args: Parameters<Window['oasisDatesBorner']>): void {
  requis('oasisDatesBorner')(...args);
}
/** Le contrôle de deux dates (`oasisDatesControler`). */
export function datesControler(...args: Parameters<Window['oasisDatesControler']>): ReturnType<Window['oasisDatesControler']> {
  return requis('oasisDatesControler')(...args);
}
/**
 * La boîte de saisie du socle (`oasisSaisir`), résolue avant ses arguments.
 *
 * Un cas à part : `execProcSansConfirm` rend `window.oasisSaisir` tel qu'il
 * l'avait trouvé — absent, il l'y pose **vide**. Le nom existe alors, sans
 * fonction : l'ancien évaluait les arguments, puis levait `TypeError`. La
 * fonction rendue ici lève la même erreur, au même moment — après eux.
 */
export function saisirDe(): NonNullable<Window['oasisSaisir']> {
  if ('oasisSaisir' in window && window.oasisSaisir == null) {
    return () => { throw new TypeError('oasisSaisir is not a function'); };
  }
  return requis('oasisSaisir');
}
