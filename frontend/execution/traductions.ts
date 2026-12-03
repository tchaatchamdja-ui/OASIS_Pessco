// OASIS — « Exécution de la Surveillance » (SURV) : la table des libellés, sa
// lecture, et le chargement des volets étrangers.
//
// `te`, `et` et `execVolet` sont ceux de `exec-i18n.js`, à la lettre : la
// conversion ne corrige rien, elle rend vérifiable (ADR-003, n° 5.f.153).
//
//   · `te` lit la langue de l'état de l'écran ; une langue inconnue, ou dont le
//     volet n'est pas encore chargé, lit le français. Une traduction **vide**
//     compte pour absente : `||` et non `??`. Une clé absente retombe sur le
//     français, puis sur elle-même ;
//   · `{0}`, `{1}`… ne sont remplacés **qu'à leur première occurrence**, par
//     `replace` sur une chaîne. C'est la règle de `tp` de PLAN et de `t` de PR,
//     l'inverse de `rt` de RAMP. L'argument passe **tel quel** à `replace` :
//     `$&` y garde son sens, et une fonction y serait appelée. Chaque écran
//     garde la sienne ;
//   · `et` lit les libellés partagés du portail, que rien ne définit
//     aujourd'hui (`sans-proprietaire.d.ts`) : il rend la clé ;
//   · `execVolet` ne charge un volet qu'une fois, et jamais le français. Un
//     volet injoignable n'est pas une erreur : la promesse se résout quand même,
//     et `te` retombe sur le français.
//
// ── D'où viennent la langue et le chargeur ──
//
// `EXEC_STATE` était une globale **lexicale** de `exec-app.js` ; le sas
// `exec-app` la pose sur `window` depuis le n° 5.f.172. On la lit par son nom,
// comme l'ancien, ce qu'un paquet IIFE chargé par une balise classique résout
// dans la portée globale. Sans garde, comme l'ancien : `te` appelé avant le
// paquet `exec-app.js` lève.
// `oasisCharger` et `PORTAL_TRANSLATIONS` sont lus par leur nom sous `typeof`,
// comme l'ancien.
//
// ── Ce qui change : le chemin du volet ──
//
// Les volets sont construits comme le reste, sous `app/` et non plus `js/` :
// `execVolet` demande donc `/modules/execution/app/exec-i18n-<langue>.js`. Le
// moment et la condition du chargement ne changent pas.
import { FR } from './traductions.fr';

// L'état de la coquille, déclaré pour ce seul fichier. Rien ici n'en lit autre
// chose que la langue. Il ne s'importe pas : ce paquet en emporterait sa propre
// copie, comme RAMP l'a appris (n° 5.f.150).
declare const EXEC_STATE: { lang?: string };
declare const oasisCharger: ((src: string) => Promise<string>) | undefined;
declare const PORTAL_TRANSLATIONS: Record<string, Record<string, string | undefined> | undefined> | undefined;

type Volet = Record<string, string | undefined>;

/**
 * La table, sous le nom et la forme que la page connaissait : le français
 * d'emblée, l'anglais et le portugais quand leur volet est chargé.
 */
export const EXEC_TR: Record<string, Volet | undefined> & { fr: Volet } = { fr: FR };

/** Charge le volet d'une langue, s'il n'est pas déjà là. */
export function execVolet(lang: string): Promise<unknown> {
  if (lang === 'fr' || EXEC_TR[lang]) return Promise.resolve();
  if (typeof oasisCharger !== 'function') return Promise.resolve();
  return oasisCharger(`/modules/execution/app/exec-i18n-${lang}.js`)
    .catch(() => { /* volet injoignable : le français fera foi */ });
}

/**
 * Un libellé de SURV, avec textes à trou : `te('confirmer_suppression', nom)`.
 * La clé est une chaîne : les fichiers restés en JavaScript en composent, et le
 * typage des appels viendra avec leur conversion.
 */
export function te(key: string, ...args: unknown[]): string {
  let str = (EXEC_TR[EXEC_STATE.lang as string] || EXEC_TR.fr)[key] || (EXEC_TR.fr)[key] || key;
  // `replace` reçoit l'argument tel quel, comme l'ancien. Le type le dit sans
  // rien changer.
  args.forEach((a, i) => { str = str.replace(`{${i}}`, a as string); });
  return str;
}

/** Un libellé partagé du portail ; à défaut, la clé. */
export function et(key: string): string {
  const lang = EXEC_STATE.lang || window.PESSCO?.lang || 'fr';
  const shared = (typeof PORTAL_TRANSLATIONS !== 'undefined') ? (PORTAL_TRANSLATIONS[lang] || PORTAL_TRANSLATIONS.fr || {}) : {};
  return shared[key] || key;
}
