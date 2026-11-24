// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le partage
// d'une transmission, publié en globales (ADR-003, 5.c — n° 5.f.143).
//
// Le quatrième sas de RAMP. Il se construit vers
// `public/modules/ramp/app/ramp-poi-partage.js`, sous le nom que la page
// portait déjà, et se charge au même rang, après `ramp-poi-actions.js`.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `rampPoiOuvrirPartage` | **oui**, `function` | `ramp-poi.js` (le bouton de la fiche), la page (sa liste de réparation) |
// | `rampPoiPartager`, `rampPoiRappelerPartage` | **oui**, `function` | le HTML de la modale (`onclick`) |
// | `rampPoiPartagesFaits` | **oui**, `function` | personne hors de ce fichier |
//
// Les quatre sont posées : le HTML que ce fichier écrit les appelle par leur
// nom, et la page n'a pas d'autre portée que `window`.
import {
  rampPoiOuvrirPartage, rampPoiPartager, rampPoiPartagesFaits, rampPoiRappelerPartage,
} from '../poi-partage';

declare global {
  interface Window {
    rampPoiOuvrirPartage?: typeof rampPoiOuvrirPartage;
    rampPoiPartagesFaits?: typeof rampPoiPartagesFaits;
    rampPoiRappelerPartage?: typeof rampPoiRappelerPartage;
    rampPoiPartager?: typeof rampPoiPartager;
  }
}

window.rampPoiOuvrirPartage = rampPoiOuvrirPartage;
window.rampPoiPartagesFaits = rampPoiPartagesFaits;
window.rampPoiRappelerPartage = rampPoiRappelerPartage;
window.rampPoiPartager = rampPoiPartager;
