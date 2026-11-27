// OASIS — « Exécution de la Surveillance » (SURV) : l'écran des plans de
// surveillance, publié en globales (ADR-003, 5.c — n° 5.f.158).
//
// Il se construit vers `public/modules/execution/app/exec-plans.js`, sous le
// nom que la page portait déjà, et se charge au même rang.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execRenderPlans` | **oui**, `function` | `exec-app.js` (`execRenderPage`, le menu) |
// | `_execBoutonsAnnees` | **oui**, `function` | `exec-dashboard.js` (le tableau de bord) |
// | `execExportPlansPdf` | **oui**, `function` | l'`onclick` du bouton, et `surv-plans` |
// | `execStartNotification` | **oui**, `function` | `exec-notifications.js` (un `onclick`), `exec-processus.js` (le déclenchement), `surv` |
// | `execReinitialiserActivite` | **oui**, posée comme fonction anonyme | l'`onclick` de la ligne, et `surv-plans` |
// | `_execActivitesRetenues`, `_renderPlansWithActivitesAccordion`, `_execVersionPlan` | **oui**, `function` | personne hors de ce fichier — posés, comme l'étaient toutes les `function` du premier niveau |
//
// Aucun autre fichier de SURV ne déclare ni ne remplace ces noms (mesuré) ;
// sans cela, la pose sur `window` serait masquée, et les appels internes,
// directs, ne verraient pas le remplaçant.
import {
  _execActivitesRetenues, _execBoutonsAnnees, _execVersionPlan, _renderPlansWithActivitesAccordion,
  execExportPlansPdf, execReinitialiserActivite, execRenderPlans, execStartNotification,
} from '../plans';

declare global {
  interface Window {
    execRenderPlans?: typeof execRenderPlans;
    execExportPlansPdf?: typeof execExportPlansPdf;
    _execBoutonsAnnees?: typeof _execBoutonsAnnees;
    _execActivitesRetenues?: typeof _execActivitesRetenues;
    _renderPlansWithActivitesAccordion?: typeof _renderPlansWithActivitesAccordion;
    _execVersionPlan?: typeof _execVersionPlan;
    execReinitialiserActivite?: typeof execReinitialiserActivite;
    execStartNotification?: typeof execStartNotification;
  }
}

window.execRenderPlans = execRenderPlans;
window.execExportPlansPdf = execExportPlansPdf;
window._execBoutonsAnnees = _execBoutonsAnnees;
window._execActivitesRetenues = _execActivitesRetenues;
window._renderPlansWithActivitesAccordion = _renderPlansWithActivitesAccordion;
window._execVersionPlan = _execVersionPlan;
window.execReinitialiserActivite = execReinitialiserActivite;
window.execStartNotification = execStartNotification;
