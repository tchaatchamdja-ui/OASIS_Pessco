// OASIS — « Exécution de la Surveillance » (SURV) : les checklists du dossier —
// leur choix, leur saisie, leurs exports —, publiées en globales (ADR-003, 5.c
// — n° 5.f.162).
//
// Il se construit vers `public/modules/execution/app/exec-checklists-saisie.js`,
// sous le nom que la page portait déjà, et se charge au même rang. Trois
// modules derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execOpenChecklistsPicker`, `execRemoveDossierChecklist`, `execOpenChecklistFiller`, `execSetDossierChecklistValidee` | **oui**, `function` | des `onclick` d'`exec-activites.js` ; `surv` |
// | `execSaveChecklistsPicker`, `execChkFillExpandAll`, `execChkFillExportXlsx`, `execChkFillExportPdf`, `execCloseChecklistFiller` | **oui**, `function` | des `onclick` de ce fichier ; `surv` |
// | `execChkToggleGroup` | **oui**, `function` | un `onclick` de ce fichier ; `surv`, et `unitaires` le nomme |
// | `execChkFillGenConstatation`, `execChkFillApplyFilter`, `execChkFillImportXlsx` | **oui**, `function` | des `onclick`, `oninput`, `onchange` de ce fichier |
// | `_execSetDossierChecklists`, `_execChkArbre`, `_execChkLigneHtml`, `_execChkGroupesHtml`, `_execChkActiviteHtml`, `_execChkFillerHtml`, `_execChkApplyDisabledState`, `_execResolveDossierDomSec`, `_execChkFillSyncGenButtons`, `_execChkPersistGroupDisabled`, `_execChkFillerApplyRowColor`, `_execChkFillerUpdateSummary`, `_execChkFillAutosave` | **oui**, `function` | personne hors de ce fichier — posés, comme l'étaient toutes les `function` du premier niveau |
//
// Aucun autre fichier de SURV ne déclare, n'enveloppe ni ne remplace ces noms
// (mesuré).
import {
  _execSetDossierChecklists, execChkFillExportXlsx, execChkFillImportXlsx, execOpenChecklistFiller, execOpenChecklistsPicker, execRemoveDossierChecklist, execSaveChecklistsPicker,
} from '../checklists-saisie';
import {
  _execChkActiviteHtml, _execChkArbre, _execChkFillerHtml, _execChkGroupesHtml, _execChkLigneHtml, _execResolveDossierDomSec,
} from '../checklists-rendu';
import {
  _execChkApplyDisabledState, _execChkFillAutosave, _execChkFillSyncGenButtons, _execChkFillerApplyRowColor, _execChkFillerUpdateSummary, _execChkPersistGroupDisabled, execChkFillApplyFilter, execChkFillExpandAll, execChkFillExportPdf, execChkFillGenConstatation, execChkToggleGroup, execCloseChecklistFiller, execSetDossierChecklistValidee,
} from '../checklists-gestes';

declare global {
  interface Window {
    _execSetDossierChecklists?: typeof _execSetDossierChecklists;
    execOpenChecklistsPicker?: typeof execOpenChecklistsPicker;
    execSaveChecklistsPicker?: typeof execSaveChecklistsPicker;
    execRemoveDossierChecklist?: typeof execRemoveDossierChecklist;
    execOpenChecklistFiller?: typeof execOpenChecklistFiller;
    _execChkArbre?: typeof _execChkArbre;
    _execChkLigneHtml?: typeof _execChkLigneHtml;
    _execChkGroupesHtml?: typeof _execChkGroupesHtml;
    _execChkActiviteHtml?: typeof _execChkActiviteHtml;
    _execChkFillerHtml?: typeof _execChkFillerHtml;
    _execChkApplyDisabledState?: typeof _execChkApplyDisabledState;
    execSetDossierChecklistValidee?: typeof execSetDossierChecklistValidee;
    _execResolveDossierDomSec?: typeof _execResolveDossierDomSec;
    execChkFillGenConstatation?: typeof execChkFillGenConstatation;
    _execChkFillSyncGenButtons?: typeof _execChkFillSyncGenButtons;
    execChkToggleGroup?: typeof execChkToggleGroup;
    _execChkPersistGroupDisabled?: typeof _execChkPersistGroupDisabled;
    execChkFillExpandAll?: typeof execChkFillExpandAll;
    execChkFillApplyFilter?: typeof execChkFillApplyFilter;
    _execChkFillerApplyRowColor?: typeof _execChkFillerApplyRowColor;
    _execChkFillerUpdateSummary?: typeof _execChkFillerUpdateSummary;
    execChkFillExportXlsx?: typeof execChkFillExportXlsx;
    execChkFillImportXlsx?: typeof execChkFillImportXlsx;
    execChkFillExportPdf?: typeof execChkFillExportPdf;
    execCloseChecklistFiller?: typeof execCloseChecklistFiller;
    _execChkFillAutosave?: typeof _execChkFillAutosave;
  }
}

window._execSetDossierChecklists = _execSetDossierChecklists;
window.execOpenChecklistsPicker = execOpenChecklistsPicker;
window.execSaveChecklistsPicker = execSaveChecklistsPicker;
window.execRemoveDossierChecklist = execRemoveDossierChecklist;
window.execOpenChecklistFiller = execOpenChecklistFiller;
window._execChkArbre = _execChkArbre;
window._execChkLigneHtml = _execChkLigneHtml;
window._execChkGroupesHtml = _execChkGroupesHtml;
window._execChkActiviteHtml = _execChkActiviteHtml;
window._execChkFillerHtml = _execChkFillerHtml;
window._execChkApplyDisabledState = _execChkApplyDisabledState;
window.execSetDossierChecklistValidee = execSetDossierChecklistValidee;
window._execResolveDossierDomSec = _execResolveDossierDomSec;
window.execChkFillGenConstatation = execChkFillGenConstatation;
window._execChkFillSyncGenButtons = _execChkFillSyncGenButtons;
window.execChkToggleGroup = execChkToggleGroup;
window._execChkPersistGroupDisabled = _execChkPersistGroupDisabled;
window.execChkFillExpandAll = execChkFillExpandAll;
window.execChkFillApplyFilter = execChkFillApplyFilter;
window._execChkFillerApplyRowColor = _execChkFillerApplyRowColor;
window._execChkFillerUpdateSummary = _execChkFillerUpdateSummary;
window.execChkFillExportXlsx = execChkFillExportXlsx;
window.execChkFillImportXlsx = execChkFillImportXlsx;
window.execChkFillExportPdf = execChkFillExportPdf;
window.execCloseChecklistFiller = execCloseChecklistFiller;
window._execChkFillAutosave = _execChkFillAutosave;
