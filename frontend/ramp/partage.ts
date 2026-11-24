// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : ce que les
// paquets de RAMP partagent, lu sur la page et non importé (ADR-003, 5.c —
// n° 5.f.142).
//
// Chaque sas de RAMP est un **paquet séparé**, chargé à la position du fichier
// qu'il remplace. Un paquet qui importerait `traductions.ts` emporterait sa
// propre copie des trois volets, 639 clés : la leçon de PLAN, de CARE et de PR
// (n° 5.f.104, 5.f.117, 5.f.129). Seuls les sas `ramp-i18n` et `ramp-notif`
// importent leur source, et la publient. Les autres la lisent ici, sur
// `window`, **au moment de l'appel**, comme les fichiers en JavaScript la
// lisaient par son nom.
//
// ── Et l'état, qui n'est pas sur `window` ──
//
// `RAMP_STATE` est une `const` du premier niveau de `ramp-app.js`, encore en
// JavaScript, et ce fichier ne la pose pas sur `window` (mesuré, n° 5.f.140).
// On la lit donc par son nom, comme l'ancien : esbuild laisse intact un
// identifiant qu'il ne déclare pas, et la page le résout dans la portée globale
// que partagent les scripts classiques. Absente, elle lève `ReferenceError`,
// comme l'ancien. Elle s'importera d'`etat.ts` quand `ramp-app.js` sera converti.

/** La vue active : AAC ou Prestataire, et ce que la barre en montre. */
export interface EtatVue {
  vue?: string;
  disponible?: boolean;
  gestion_droits?: boolean;
  prestataire_id?: string;
  prestataire_nom?: string;
  exploitants?: string[];
  prestataires?: { id: string; nom?: string; trigramme?: string }[];
}

/** L'instance regardée : l'État dont le super-administrateur tient le poste. */
export interface EtatInstance {
  disponible?: boolean;
  courante?: string;
  locale?: string;
  instances?: string[];
}

/** Ce que ces fichiers lisent de l'état de l'écran, et rien de plus. */
export interface EtatRamp {
  lang?: string;
  vue?: EtatVue;
  instance?: EtatInstance;
}

declare const RAMP_STATE: EtatRamp;

declare global {
  interface Window {
    // `ramp-app.js`, encore en JavaScript : une `function` du premier niveau,
    // donc sur `window`.
    rampApi?: (chemin: string, options?: RequestInit) => Promise<unknown>;
  }
}

/** L'état de l'écran, lu au moment de l'appel. */
export function rampEtat(): EtatRamp {
  return RAMP_STATE;
}

/**
 * Un nom qu'un autre script de la page publie, exigé au moment de l'appel.
 * L'ancien code le lisait par son nom nu, et levait `ReferenceError` s'il
 * manquait ; celui-ci lève une erreur qui dit lequel.
 */
export function requis<K extends keyof Window>(nom: K): NonNullable<Window[K]> {
  const v = window[nom];
  if (v === undefined || v === null) {
    throw new Error(`RAMP : « ${String(nom)} » manque — le fichier qui le définit n’est pas chargé.`);
  }
  return v as NonNullable<Window[K]>;
}

/** Un libellé de RAMP, par la fonction que la page porte (`ramp-i18n`). */
export function rt(cle: string, ...valeurs: unknown[]): string {
  return requis('rt')(cle, ...valeurs);
}

/** Un retour d'action, par la fonction que la page porte (`ramp-notif`). */
export function rampToast(message: unknown, type?: string): HTMLElement | null {
  return requis('rampToast')(message, type);
}

/** Une requête au module, par la fonction que la page porte (`ramp-app`). */
export function rampApi(chemin: string, options?: RequestInit): Promise<unknown> {
  return requis('rampApi')(chemin, options);
}
