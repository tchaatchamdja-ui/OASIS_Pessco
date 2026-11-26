// OASIS — « Exécution de la Surveillance » (SURV) : le menu « Processus »,
// publié en globales (ADR-003, 5.c — n° 5.f.157).
//
// Il se construit vers `public/modules/execution/app/exec-processus-config.js`,
// sous le nom que la page portait déjà, et se charge au même rang.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execRenderProcessus`, `_execPeutProcessus` | **oui**, `function`, et posés | `exec-app.js` (`execRenderPage`, le menu) |
// | `execProcCfgEditer`, `execProcCfgTypeChange`, `execProcCfgRoleChange`, `execProcCfgAjouterActeur`, `execProcCfgRetirerActeur`, `execProcCfgEnregistrer`, `execProcCfgDupliquer`, `execProcCfgDupliquerValider`, `execProcCfgSupprimer` | **oui**, posés comme fonctions anonymes | les `onclick` et `onchange` de ce fichier, et `surv-processus` |
// | `_execProcPostes`, `_execProcCfgEtapes`, `execProcCfgCharger`, `_execProcCfgEtapesHtml`, `_execProcCfgActeurHtml`, `_execProcCfgLire` | **oui**, `function` | personne hors de ce fichier — posés, comme l'étaient toutes les `function` du premier niveau |
// | `EXEC_PROC_CFG` | **oui**, `const` et posée | les `onchange` des filtres, et `surv-processus` — le même objet |
// | `EXEC_PROC_ROLES`, `_execProcRolesEquipe`, `_execProcDesignation`, `_execProcPosteLibelle`, `_execProcCle` | non : des `const`, globales lexicales | personne hors de ce fichier — ils restent dans le module |
//
// Aucun autre fichier de SURV ne déclare ni ne remplace ces noms (mesuré) ;
// sans cela, la pose sur `window` serait masquée, et les appels internes,
// directs, ne verraient pas le remplaçant.
import {
  EXEC_PROC_CFG, _execPeutProcessus, _execProcCfgActeurHtml, _execProcCfgEtapes, _execProcCfgEtapesHtml,
  _execProcCfgLire, _execProcPostes, execProcCfgAjouterActeur, execProcCfgCharger, execProcCfgDupliquer,
  execProcCfgDupliquerValider, execProcCfgEditer, execProcCfgEnregistrer, execProcCfgRetirerActeur,
  execProcCfgRoleChange, execProcCfgSupprimer, execProcCfgTypeChange, execRenderProcessus,
} from '../processus-config';

declare global {
  interface Window {
    EXEC_PROC_CFG?: typeof EXEC_PROC_CFG;
    _execProcPostes?: typeof _execProcPostes;
    _execProcCfgEtapes?: typeof _execProcCfgEtapes;
    _execPeutProcessus?: typeof _execPeutProcessus;
    execProcCfgCharger?: typeof execProcCfgCharger;
    execRenderProcessus?: typeof execRenderProcessus;
    execProcCfgEditer?: typeof execProcCfgEditer;
    execProcCfgTypeChange?: typeof execProcCfgTypeChange;
    _execProcCfgEtapesHtml?: typeof _execProcCfgEtapesHtml;
    _execProcCfgActeurHtml?: typeof _execProcCfgActeurHtml;
    execProcCfgRoleChange?: typeof execProcCfgRoleChange;
    execProcCfgAjouterActeur?: typeof execProcCfgAjouterActeur;
    execProcCfgRetirerActeur?: typeof execProcCfgRetirerActeur;
    _execProcCfgLire?: typeof _execProcCfgLire;
    execProcCfgEnregistrer?: typeof execProcCfgEnregistrer;
    execProcCfgDupliquer?: typeof execProcCfgDupliquer;
    execProcCfgDupliquerValider?: typeof execProcCfgDupliquerValider;
    execProcCfgSupprimer?: typeof execProcCfgSupprimer;
  }
}

window._execProcPostes = _execProcPostes;
window._execProcCfgEtapes = _execProcCfgEtapes;
window._execPeutProcessus = _execPeutProcessus;
window.execProcCfgCharger = execProcCfgCharger;
window.execRenderProcessus = execRenderProcessus;
window.execProcCfgEditer = execProcCfgEditer;
window.execProcCfgTypeChange = execProcCfgTypeChange;
window._execProcCfgEtapesHtml = _execProcCfgEtapesHtml;
window._execProcCfgActeurHtml = _execProcCfgActeurHtml;
window.execProcCfgRoleChange = execProcCfgRoleChange;
window.execProcCfgAjouterActeur = execProcCfgAjouterActeur;
window.execProcCfgRetirerActeur = execProcCfgRetirerActeur;
window._execProcCfgLire = _execProcCfgLire;
window.execProcCfgEnregistrer = execProcCfgEnregistrer;
window.execProcCfgDupliquer = execProcCfgDupliquer;
window.execProcCfgDupliquerValider = execProcCfgDupliquerValider;
window.execProcCfgSupprimer = execProcCfgSupprimer;
window.EXEC_PROC_CFG = EXEC_PROC_CFG;
