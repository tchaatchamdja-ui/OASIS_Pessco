// OASIS — « Exécution de la Surveillance » (SURV) : la fiche de notification,
// son export, et l'aperçu d'un rapport, publiés en globales (ADR-003, 5.c —
// n° 5.f.156).
//
// Il se construit vers `public/modules/execution/app/exec-fiche.js`, sous le
// nom que la page portait déjà, et se charge au même rang : après
// `exec-parametres.js`, avant `exec-processus.js`.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `_showNotificationPreview` | **oui**, `function`, et posé une seconde fois | `exec-notifications.js`, par son nom |
// | `execExportFicheNotification` | **oui**, posé seul — une fonction anonyme | `exec-dossier-actions.js`, sur `window` |
// | `execPreviewRapport` | **oui**, `function`, et posé une seconde fois | les `onclick` de `exec-activites.js`, `exec-etats.js`, et les suites |
// | `_execFicheBarre` | **oui**, `function` | personne hors de ce fichier |
// | `_fVal`, `_fDate`, `_fLigne`, `_fSection`, `_FICHE_FEUILLES` | non : des `const`, globales lexicales | personne hors de ce fichier — elles restent dans le module |
//
// Les quatre fonctions sont posées. Aucun autre fichier de SURV ne les déclare
// ni ne les remplace (mesuré).
import { _execFicheBarre, _showNotificationPreview, execExportFicheNotification, execPreviewRapport } from '../fiche';

declare global {
  interface Window {
    _showNotificationPreview?: typeof _showNotificationPreview;
    _execFicheBarre?: typeof _execFicheBarre;
    execExportFicheNotification?: typeof execExportFicheNotification;
    execPreviewRapport?: typeof execPreviewRapport;
  }
}

window._showNotificationPreview = _showNotificationPreview;
window._execFicheBarre = _execFicheBarre;
window.execExportFicheNotification = execExportFicheNotification;
window.execPreviewRapport = execPreviewRapport;
