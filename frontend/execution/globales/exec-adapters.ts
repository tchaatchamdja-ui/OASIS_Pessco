// OASIS — « Exécution de la Surveillance » (SURV) : les adaptations au socle,
// publiées en globales (ADR-003, 5.c — n° 5.f.174).
//
// Il se construit vers `public/modules/execution/app/exec-adapters.js`, sous
// le nom que la page portait déjà, et se charge au même rang : après les
// écrans du module, avant la coquille commune (`module-chrome.js`).
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execDessinerActions` | **oui**, `function` | la page (`index.html`), une fois le compte posé, sous garde `typeof` |
// | `execAppliquerVue`, `execAppliquerInstance`, `execNomPrestataireCourant`, `execDessinerMention` | **oui**, `function` | personne hors de ce fichier (mesuré) — posés : retirer un nom n'est pas l'objet d'une conversion |
// | `execDownloadRapportFile` | **oui**, posé par `window.X = …` | personne (mesuré) — posé au même rang |
// | `EXEC_STATE`, `PESSCO` | **oui**, posés par `window.X = …` | la page, le portail et tout ce qui lit la coquille PESSCO — posés au même rang |
// | `EXEC_VUES`, `EXEC_VUE_REGIONALE`, `EXEC_DROITS_ICON`, `execPeutGererDroits`, `execVueActive`, `execInstanceActive` | **non** : des `const` et des `let`, globales lexicales | personne hors de ce fichier (mesuré, suites comprises) — ils deviennent locaux |
//
// Aucun de ces noms n'est remplacé ni enveloppé ailleurs (mesuré) : les
// appels internes vont droit à la fonction.
//
// ── L'ordre du chargement ──
//
// Les `function` du premier niveau de l'ancien étaient sur `window` avant sa
// première instruction : le sas les pose d'abord. `installer()` fait ensuite
// ce que l'ancien faisait en se chargeant, dans le même ordre — l'état et la
// coquille PESSCO, le rapport imprimable, les deux requêtes de la barre,
// l'écouteur du chargement.
import {
  execAppliquerInstance, execAppliquerVue, execDessinerActions, execDessinerMention, execNomPrestataireCourant, installer,
} from '../adaptateurs';
import type { execDownloadRapportFile } from '../adaptateurs';

declare global {
  interface Window {
    execAppliquerVue?: typeof execAppliquerVue;
    execAppliquerInstance?: typeof execAppliquerInstance;
    execDessinerActions?: typeof execDessinerActions;
    execNomPrestataireCourant?: typeof execNomPrestataireCourant;
    execDessinerMention?: typeof execDessinerMention;
    execDownloadRapportFile?: typeof execDownloadRapportFile;
  }
}

window.execAppliquerVue = execAppliquerVue;
window.execAppliquerInstance = execAppliquerInstance;
window.execDessinerActions = execDessinerActions;
window.execNomPrestataireCourant = execNomPrestataireCourant;
window.execDessinerMention = execDessinerMention;
installer();
