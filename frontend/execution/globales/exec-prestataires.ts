// OASIS — « Exécution de la Surveillance » (SURV) : la page des dossiers par
// organisme, publiée en globales (ADR-003, 5.c — n° 5.f.154).
//
// Le deuxième sas de SURV, le premier d'une feuille. Il se construit vers
// `public/modules/execution/app/exec-prestataires.js`, sous le nom que la page
// portait déjà, et se charge au même rang : après `exec-dossier-actions.js`,
// avant `exec-constatations.js`.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execRenderPrestataires` | **oui**, `function` | `exec-app.js` (`execRenderPage`) |
// | `execSortDossiersEnCours`, `execSortDossiersClotures`, `execSortDossiersArchives`, `execArchiveDossier` | **oui**, `function` | les `onclick` de ce fichier, et les suites |
// | `_renderDossiersEnCours`, `_renderDossiersClotures`, `_renderDossiersArchives` | **oui**, `function` | personne hors de ce fichier |
//
// Les huit sont posés : retirer un nom n'est pas l'objet d'une conversion.
// Aucun autre fichier de SURV ne les déclare (mesuré) ; sans cela, la pose sur
// `window` serait masquée.
import {
  _renderDossiersArchives, _renderDossiersClotures, _renderDossiersEnCours, execArchiveDossier,
  execRenderPrestataires, execSortDossiersArchives, execSortDossiersClotures, execSortDossiersEnCours,
} from '../prestataires';

declare global {
  interface Window {
    execRenderPrestataires?: typeof execRenderPrestataires;
    execSortDossiersEnCours?: typeof execSortDossiersEnCours;
    _renderDossiersEnCours?: typeof _renderDossiersEnCours;
    execSortDossiersClotures?: typeof execSortDossiersClotures;
    execSortDossiersArchives?: typeof execSortDossiersArchives;
    _renderDossiersClotures?: typeof _renderDossiersClotures;
    _renderDossiersArchives?: typeof _renderDossiersArchives;
    execArchiveDossier?: typeof execArchiveDossier;
  }
}

window.execRenderPrestataires = execRenderPrestataires;
window.execSortDossiersEnCours = execSortDossiersEnCours;
window._renderDossiersEnCours = _renderDossiersEnCours;
window.execSortDossiersClotures = execSortDossiersClotures;
window.execSortDossiersArchives = execSortDossiersArchives;
window._renderDossiersClotures = _renderDossiersClotures;
window._renderDossiersArchives = _renderDossiersArchives;
window.execArchiveDossier = execArchiveDossier;
