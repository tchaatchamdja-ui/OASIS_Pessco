// OASIS — « Exécution de la Surveillance » (SURV) : les rapports transmis, leur
// document, les exports et les fiches, publiés en globales (ADR-003, 5.c —
// n° 5.f.160).
//
// Il se construit vers `public/modules/execution/app/exec-rapports.js`, sous le
// nom que la page portait déjà, et se charge au même rang. Deux modules
// derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execRenderRapports` | **oui**, `function` | `exec-app.js`, le rendu de la page |
// | `execDownloadRapport` | **oui**, `function` — déclaré par `partage.ts`, que `fiche.ts` lit | des `onclick` ; `exec-activites.js`, `exec-adapters.js` ; `surv`, `surv-documents` |
// | `execExportConstatations`, `execExportFicheConstat`, `execExportFicheSuivi`, `_execToggleFiches` | **oui**, `function` | des `onclick` d'`exec-activites.js` ; `surv` |
// | `execExportSituationGenerale` | **oui**, `function` | un `onclick` d'`exec-dashboard.js` ; `surv` |
// | `execBackToValidation`, `execSaveApercuComments` | **oui**, `function` | des `onclick` de `fiche.ts` ; `surv` |
// | `_execRapportDonnees`, `_execRapportStyles`, `_execRapportBarre`, `_execRapportPrincipal`, `_execRapportAnnexes`, `_exportTableXLSX`, `_exportTablePDF`, `_execResolveFicheCtx`, `_buildFicheHTML`, `_execHtmlVersWord`, `_execDownloadAsWord` | **oui**, `function` | personne hors de ce fichier — posés, comme l'étaient toutes les `function` du premier niveau |
//
// Aucun autre fichier de SURV ne déclare, n'enveloppe ni ne remplace ces noms
// (mesuré).
import {
  _execRapportAnnexes, _execRapportBarre, _execRapportDonnees, _execRapportPrincipal, _execRapportStyles,
  execBackToValidation, execDownloadRapport, execRenderRapports, execSaveApercuComments,
} from '../rapports';
import {
  _buildFicheHTML, _execDownloadAsWord, _execHtmlVersWord, _execResolveFicheCtx, _execToggleFiches,
  _exportTablePDF, _exportTableXLSX, execExportConstatations, execExportFicheConstat, execExportFicheSuivi,
  execExportSituationGenerale,
} from '../exportations';

declare global {
  interface Window {
    execRenderRapports?: typeof execRenderRapports;
    _execRapportDonnees?: typeof _execRapportDonnees;
    _execRapportStyles?: typeof _execRapportStyles;
    _execRapportBarre?: typeof _execRapportBarre;
    _execRapportPrincipal?: typeof _execRapportPrincipal;
    _execRapportAnnexes?: typeof _execRapportAnnexes;
    execExportConstatations?: typeof execExportConstatations;
    _exportTableXLSX?: typeof _exportTableXLSX;
    _exportTablePDF?: typeof _exportTablePDF;
    execExportSituationGenerale?: typeof execExportSituationGenerale;
    _execToggleFiches?: typeof _execToggleFiches;
    _execResolveFicheCtx?: typeof _execResolveFicheCtx;
    execExportFicheConstat?: typeof execExportFicheConstat;
    execExportFicheSuivi?: typeof execExportFicheSuivi;
    _buildFicheHTML?: typeof _buildFicheHTML;
    _execHtmlVersWord?: typeof _execHtmlVersWord;
    _execDownloadAsWord?: typeof _execDownloadAsWord;
    execBackToValidation?: typeof execBackToValidation;
    execSaveApercuComments?: typeof execSaveApercuComments;
  }
}

window.execRenderRapports = execRenderRapports;
window.execDownloadRapport = execDownloadRapport;
window._execRapportDonnees = _execRapportDonnees;
window._execRapportStyles = _execRapportStyles;
window._execRapportBarre = _execRapportBarre;
window._execRapportPrincipal = _execRapportPrincipal;
window._execRapportAnnexes = _execRapportAnnexes;
window.execExportConstatations = execExportConstatations;
window._exportTableXLSX = _exportTableXLSX;
window._exportTablePDF = _exportTablePDF;
window.execExportSituationGenerale = execExportSituationGenerale;
window._execToggleFiches = _execToggleFiches;
window._execResolveFicheCtx = _execResolveFicheCtx;
window.execExportFicheConstat = execExportFicheConstat;
window.execExportFicheSuivi = execExportFicheSuivi;
window._buildFicheHTML = _buildFicheHTML;
window._execHtmlVersWord = _execHtmlVersWord;
window._execDownloadAsWord = _execDownloadAsWord;
window.execBackToValidation = execBackToValidation;
window.execSaveApercuComments = execSaveApercuComments;
