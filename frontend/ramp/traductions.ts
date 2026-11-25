// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : la table des
// libellés, et sa lecture.
//
// `rt` et `rtn` sont ceux de `ramp-i18n.js`, à la lettre : la conversion ne
// corrige rien, elle rend vérifiable (ADR-003, n° 5.f.140).
//
//   · la langue est celle de l'état de l'écran, le français à défaut ; une
//     langue inconnue lit le français ;
//   · une traduction **vide** compte pour absente : `||` et non `??`. Une clé
//     absente retombe sur le français, puis sur elle-même ;
//   · `{0}`, `{1}`… sont remplacés **à chaque occurrence**, par `split`/`join` :
//     `$&` n'y a pas de sens particulier. C'est la règle de `mt` de CARE,
//     l'inverse de `tp` de PLAN et de `t` de PR, qui ne remplacent que la
//     première. Chaque écran garde la sienne ;
//   · l'argument passe **tel quel** à `join`, qui le convertit lui-même. Un
//     `undefined` y devient donc la virgule, séparateur par défaut de `join`, et
//     non « undefined » : `String(a)` aurait corrigé ce cas en silence.
//
// ── D'où vient la langue ──
//
// L'ancien lisait `RAMP_STATE`, une globale **lexicale** de `ramp-app.js`, resté
// en JavaScript, et que ce fichier ne pose pas sur `window`, mesuré. CARE avait
// pu lire `window.MES_STATE`, son état y étant posé. Pas RAMP : on lit donc la
// même globale lexicale, par son nom, et c'est ce que fait un paquet IIFE chargé
// par une balise classique. esbuild laisse intact un identifiant qu'il ne
// déclare pas, et la page le résout dans la portée globale partagée des
// scripts, comme l'ancien. `typeof` garde le cas où `ramp-app.js` n'est pas
// encore chargé. Depuis le n° 5.f.150, le sas de la coquille pose l'état sur
// `window`, où le nom nu le trouve encore.
import { FR, type Cle } from './traductions.fr';
import { EN } from './traductions.en';
import { PT } from './traductions.pt';

export type { Cle };

// L'état de la coquille, déclaré pour ce seul fichier. Rien ici n'en lit autre
// chose que la langue. Il ne s'importe pas : ce paquet en emporterait sa propre
// copie (n° 5.f.150).
declare const RAMP_STATE: { lang?: string } | undefined;

/** Les trois volets, sous le nom et la forme que la page connaissait. */
export const RAMP_TR: Record<'fr' | 'en' | 'pt', Record<Cle, string>> = { fr: FR, en: EN, pt: PT };

type Volet = Record<string, string | undefined>;

// La table, vue comme on la lisait : indexée par une langue et une clé
// quelconques. C'est le même objet, prototype compris : une clé comme
// `constructor` y lit ce qu'elle y lisait.
const VOLETS: Record<string, Volet | undefined> = RAMP_TR;
const FRANCAIS: Volet = RAMP_TR.fr;

/**
 * Un libellé de RAMP, avec textes à trou : `rt('confirmer_suppr_inspection', d, n, 3)`.
 * La clé est une chaîne et non un `Cle` : les fichiers restés en JavaScript en
 * composent, et le typage des appels viendra avec leur conversion.
 */
export function rt(cle: string, ...args: unknown[]): string {
  const lang = (typeof RAMP_STATE !== 'undefined' && RAMP_STATE.lang) || 'fr';
  const dico = VOLETS[lang] || FRANCAIS;
  let texte = dico[cle] || FRANCAIS[cle] || cle;
  // `join` reçoit l'argument tel quel, comme l'ancien. Le type le dit sans rien
  // changer.
  args.forEach((a, i) => { texte = texte.split(`{${i}}`).join(a as string); });
  return texte;
}

/** Le pluriel se dit d'une langue à l'autre : on choisit la forme sur le nombre. */
export const rtn = (n: unknown, cleUn: string, clePlusieurs: string): string => rt(Number(n) > 1 ? clePlusieurs : cleUn);
