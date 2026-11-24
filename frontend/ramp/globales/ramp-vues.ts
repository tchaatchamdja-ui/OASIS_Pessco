// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : la barre
// supérieure, publiée en globales (ADR-003, 5.c — n° 5.f.142).
//
// Le troisième sas de RAMP. Il se construit vers
// `public/modules/ramp/app/ramp-vues.js`, sous le nom que la page portait déjà,
// et se charge au même rang, le dernier des scripts de l'écran.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `rampDessinerActions` | **oui**, `function` | la page : son démarrage, et sa liste de réparation |
// | `rampAppliquerVue`, `rampAppliquerInstance`, `rampNomPrestataireCourant`, `rampDessinerMention` | **oui**, `function` | personne hors de ce fichier |
// | `RAMP_VUES`, `RAMP_DROITS_ICON`, `rampPeutGererDroits` | **non** : `const` lexicales | personne hors de ce fichier |
//
// Les cinq fonctions sont posées : retirer un nom est l'affaire de la façade,
// mesurée à part. Les trois `const` quittent la portée globale, où personne ne
// les lisait (recherche dans `public/`, `frontend/`, `tests/`, `scripts/` et
// `src/`) : c'est la différence déclarée.
//
// L'inscription au chargement du document est **ici** et non dans `vues.ts`,
// comme le socle le fait pour la barre (`module-chrome.ts`) : un module qui
// importerait `vues.ts` voudrait décider lui-même quand dessiner.
import {
  rampAppliquerInstance, rampAppliquerVue, rampDessinerActions, rampDessinerMention,
  rampNomPrestataireCourant,
} from '../vues';

declare global {
  interface Window {
    rampAppliquerVue?: typeof rampAppliquerVue;
    rampAppliquerInstance?: typeof rampAppliquerInstance;
    rampNomPrestataireCourant?: typeof rampNomPrestataireCourant;
    rampDessinerActions?: typeof rampDessinerActions;
    rampDessinerMention?: typeof rampDessinerMention;
    // Le démarrage de l'écran, posé par sa page (`index.html`).
    RAMP_BOOT?: Promise<unknown>;
  }
}

window.rampAppliquerVue = rampAppliquerVue;
window.rampAppliquerInstance = rampAppliquerInstance;
window.rampNomPrestataireCourant = rampNomPrestataireCourant;
window.rampDessinerActions = rampDessinerActions;
window.rampDessinerMention = rampDessinerMention;

// L'état arrive avec le contexte, la barre est posée par le socle : l'ordre
// des deux n'est pas garanti, et redessiner est sans effet de bord.
window.addEventListener('DOMContentLoaded', () => {
  rampDessinerActions();
  if (window.RAMP_BOOT && typeof window.RAMP_BOOT.then === 'function') {
    window.RAMP_BOOT.then(() => setTimeout(rampDessinerActions, 0)).catch(() => {});
  }
});
