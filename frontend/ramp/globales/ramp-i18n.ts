// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les libellés,
// publiés en globales (ADR-003, 5.c — n° 5.f.140).
//
// Le premier sas de RAMP. Les douze autres fichiers de l'écran sont encore en
// JavaScript et appellent `rt` par son nom. Ce sas le leur pose, depuis la source
// typée voisine. Il se construit vers `public/modules/ramp/app/ramp-i18n.js`,
// sous le nom que la page portait déjà. Seul le répertoire change : `js/`
// devient `app/`, comme pour PLAN, CARE et PR.
//
// ── La surface, mesurée et non supposée ──
//
// | Nom | Était-il sur `window` ? | Lu par |
// |---|---|---|
// | `rt` | **oui** : `function`, et l'`Object.assign` | douze fichiers, en identifiant nu |
// | `RAMP_TR` | **oui** : l'`Object.assign` | aucun autre fichier |
// | `rtn` | **oui** : l'`Object.assign` | `ramp-app.js` et `ramp-parametres.js`, en identifiant nu, dans leurs gabarits — la première version de cette table disait « personne », à tort (constaté au n° 5.f.148) |
//
// Les trois sont posés : retirer un nom n'est pas l'objet d'une conversion, et
// la façade se retire à part, mesurée (n° 5.f.125, 5.f.137). Aucun autre fichier
// de RAMP ne déclare l'un de ces trois noms, mesuré. Sans cela, la pose sur
// `window` serait masquée par une globale lexicale.
//
// Le sas se charge **à la place** de l'ancien, à la même position : le premier
// des scripts de l'écran, avant `ramp-notif.js` et `ramp-app.js`.
import { RAMP_TR, rt, rtn } from '../traductions';

declare global {
  interface Window {
    RAMP_TR?: typeof RAMP_TR;
    rt?: typeof rt;
    rtn?: typeof rtn;
  }
}

window.RAMP_TR = RAMP_TR;
window.rt = rt;
window.rtn = rtn;
