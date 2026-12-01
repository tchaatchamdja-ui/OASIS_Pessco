// OASIS — « Exécution de la Surveillance » (SURV) : ce que le tableau de bord
// lit sur la page en plus de `partage.ts` (ADR-003, 5.c — n° 5.f.169).
//
// Mêmes règles que `partage.ts` : chaque nom est lu sur `window` **au moment
// de l'appel**, comme le fichier en JavaScript le lisait par son nom nu, et
// les relais transmettent les arguments reçus, et eux seuls. Ces relais
// vivent à part : `partage.ts` touchait les 600 lignes, et seul le tableau de
// bord les emploie (mesuré).
//
// | Nom | Défini par |
// |---|---|
// | `_execPortePrestataire`, `execArmerRetour` | `exec-app.js`, des `function` du premier niveau |
// | `execOpenConstatationDirecteSlider` | `exec-constatations.js`, une `function` du premier niveau |
// | `oasisKpiCarte`, `oasisKpiGroupe` | le socle (`oasis-kpi`) |
// | `_execBoutonsAnnees` | le sas `exec-plans` (n° 5.f.158) |
// | `execAvancement` | le sas `exec-etats` (n° 5.f.167) |
import { requis } from './partage';

declare global {
  interface Window {
    // `exec-app.js` : la portée du compte prestataire, et le retour armé.
    _execPortePrestataire?: (choisi?: unknown) => string[] | null;
    execArmerRetour?: (rejouerAppelant: unknown) => void;
    // `exec-constatations.js` : le volet d'une constatation hors activité.
    execOpenConstatationDirecteSlider?: (fncId: unknown, etapeVoulue?: unknown) => Promise<unknown>;
  }
}

/** La portée du compte prestataire (`_execPortePrestataire`) : `null` pour un autre compte. */
export function porteePrestataire(...args: [choisi?: unknown]): string[] | null {
  return requis('_execPortePrestataire')(...args);
}
/** Le retour du volet qui s'ouvre, armé (`execArmerRetour`). */
export function armerRetour(...args: [rejouerAppelant: unknown]): void {
  requis('execArmerRetour')(...args);
}
/** Le volet d'une constatation hors activité (`execOpenConstatationDirecteSlider`). */
export function ouvrirConstatationDirecte(...args: [fncId: unknown]): Promise<unknown> {
  return requis('execOpenConstatationDirecteSlider')(...args);
}
/** La rangée des années (`_execBoutonsAnnees`, sas `exec-plans`). */
export function boutonsAnnees(...args: Parameters<NonNullable<Window['_execBoutonsAnnees']>>): string {
  return requis('_execBoutonsAnnees')(...args);
}
/**
 * Les cartes et leur groupe (le socle), **résolus avant leurs arguments** :
 * l'ancien les appelait par leur nom nu, et ses arguments appellent `te` —
 * absente, la carte levait avant toute traduction.
 */
export function kpiCarteDe(): Window['oasisKpiCarte'] {
  return requis('oasisKpiCarte');
}
export function kpiGroupeDe(): Window['oasisKpiGroupe'] {
  return requis('oasisKpiGroupe');
}
/** L'avancement (`execAvancement`), résolu avant ses arguments, qui cherchent la lignée. */
export function avancementDe(): NonNullable<Window['execAvancement']> {
  return requis('execAvancement');
}
