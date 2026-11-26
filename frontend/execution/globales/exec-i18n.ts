// OASIS — « Exécution de la Surveillance » (SURV) : les libellés, publiés en
// globales (ADR-003, 5.c — n° 5.f.153).
//
// Le premier sas de SURV. Les vingt autres fichiers de l'écran sont encore en
// JavaScript et appellent `te` par son nom. Ce sas le leur pose, depuis la
// source typée voisine. Il se construit vers
// `public/modules/execution/app/exec-i18n.js`, sous le nom que la page portait
// déjà. Seul le répertoire change : `js/` devient `app/`, comme pour PLAN,
// CARE, PR et RAMP.
//
// ── La surface, mesurée et non supposée ──
//
// | Nom | Était-il sur `window` ? | Lu par |
// |---|---|---|
// | `te` | **oui** : `function` | vingt fichiers, en identifiant nu |
// | `et` | **oui** : `function` | aucun autre fichier, mesuré |
// | `execVolet` | **oui** : `function` | `exec-app.js` seul |
// | `EXEC_TR` | **non** : `const` | les deux volets étrangers, en identifiant nu |
//
// `et` est posé : retirer un nom n'est pas l'objet d'une conversion. `EXEC_TR`
// l'est aussi, et c'est le seul nom qui **gagne** `window` : l'ancien `const`
// se lisait par son nom nu dans la portée partagée, et c'est ainsi que les
// volets le complétaient. Converti, il ne se lit plus que sur `window`, où un
// nom nu le trouve encore. Aucun autre fichier de SURV ne déclare l'un de ces
// quatre noms, mesuré ; sans cela, la pose sur `window` serait masquée par une
// globale lexicale.
//
// Le sas se charge **à la place** de l'ancien, à la même position : après
// `exec-boot.js`, avant `exec-app.js`.
import {
  EXEC_TR, et, execVolet, te,
} from '../traductions';

declare global {
  interface Window {
    EXEC_TR?: typeof EXEC_TR;
    te?: typeof te;
    et?: typeof et;
    execVolet?: typeof execVolet;
  }
}

window.EXEC_TR = EXEC_TR;
window.te = te;
window.et = et;
window.execVolet = execVolet;
