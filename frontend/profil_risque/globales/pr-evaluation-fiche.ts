// OASIS — « Profils de Risque » (PR) : la fiche d'une évaluation — son contexte,
// son rendu, ses réunions, ses notes, ses comptes rendus et son circuit de
// validation —, publiée en globales (ADR-003, 5.c — n° 5.f.135).
//
// Le huitième sas de PR, un seul pour les six parties de
// `pr-evaluation-fiche.js`. Il se construit vers
// `public/modules/profil_risque/app/pr-evaluation-fiche.js`, à la position de
// l'ancien : après les évaluations, avant la bibliothèque.
//
// ── La surface, mesurée et non supposée ──
//
// Les 37 noms étaient tous des `function` de premier niveau, donc déjà sur
// `window` : la fiche ne déclarait aucune `const`. Ils sont posés tels quels —
// les gestionnaires en ligne de la fiche les appellent par leur nom, et les
// paquets déjà convertis lisent `openEvalDetail` et `_genEsc` par `requis`.
// Retirer un nom n'est pas l'objet d'une conversion. Aucun autre fichier de PR
// ne les déclare — mesuré.
import {
  _prEvalContexte,
} from '../fiche-contexte';
import {
  _prEvalComplexiteHtml, _prEvalConformiteHtml, _prEvalCorpsHtml, _prEvalEnteteHtml, _prEvalGeneralitesHtml, _prEvalOngletsHtml, _prEvalPerformanceHtml, _prEvalPiedHtml,
} from '../fiche-rendu';
import {
  _computeConsolidationChanges, _loadReunionEvalTab, _loadReunionPrestTab, _renderConsolidationTable, openEvalDetail, startConsolidation, switchEvalTab,
} from '../fiche-reunions';
import {
  _inlineCommentReveal, refreshEvalTotals, saveEvalScores, setScore,
} from '../fiche-notes';
import {
  _genEsc, _persistPendingComments, _printCompteRendu, exportReunionPdf, exportReunionPrestPdf, reunionEvalEditInline, reunionEvalSaveFromTab, reunionPrestSaveFromTab,
} from '../fiche-comptes-rendus';
import {
  decisionDirecteur, deleteEval, exportEvalExcel, exportEvalPDF, importEvalExcel, reevaluerEval, soumettreDirecteur, soumettreMesNotes, updateCycleDate,
} from '../fiche-circuit';

declare global {
  interface Window {
    _prEvalContexte?: typeof _prEvalContexte;
    _prEvalCorpsHtml?: typeof _prEvalCorpsHtml;
    _prEvalEnteteHtml?: typeof _prEvalEnteteHtml;
    _prEvalOngletsHtml?: typeof _prEvalOngletsHtml;
    _prEvalGeneralitesHtml?: typeof _prEvalGeneralitesHtml;
    _prEvalConformiteHtml?: typeof _prEvalConformiteHtml;
    _prEvalPerformanceHtml?: typeof _prEvalPerformanceHtml;
    _prEvalComplexiteHtml?: typeof _prEvalComplexiteHtml;
    _prEvalPiedHtml?: typeof _prEvalPiedHtml;
    openEvalDetail?: typeof openEvalDetail;
    _loadReunionEvalTab?: typeof _loadReunionEvalTab;
    _computeConsolidationChanges?: typeof _computeConsolidationChanges;
    _renderConsolidationTable?: typeof _renderConsolidationTable;
    startConsolidation?: typeof startConsolidation;
    _loadReunionPrestTab?: typeof _loadReunionPrestTab;
    switchEvalTab?: typeof switchEvalTab;
    _inlineCommentReveal?: typeof _inlineCommentReveal;
    setScore?: typeof setScore;
    refreshEvalTotals?: typeof refreshEvalTotals;
    saveEvalScores?: typeof saveEvalScores;
    exportReunionPdf?: typeof exportReunionPdf;
    exportReunionPrestPdf?: typeof exportReunionPrestPdf;
    _printCompteRendu?: typeof _printCompteRendu;
    reunionEvalEditInline?: typeof reunionEvalEditInline;
    reunionEvalSaveFromTab?: typeof reunionEvalSaveFromTab;
    reunionPrestSaveFromTab?: typeof reunionPrestSaveFromTab;
    _genEsc?: typeof _genEsc;
    _persistPendingComments?: typeof _persistPendingComments;
    soumettreMesNotes?: typeof soumettreMesNotes;
    soumettreDirecteur?: typeof soumettreDirecteur;
    decisionDirecteur?: typeof decisionDirecteur;
    updateCycleDate?: typeof updateCycleDate;
    reevaluerEval?: typeof reevaluerEval;
    deleteEval?: typeof deleteEval;
    exportEvalExcel?: typeof exportEvalExcel;
    exportEvalPDF?: typeof exportEvalPDF;
    importEvalExcel?: typeof importEvalExcel;
  }
}

window._prEvalContexte = _prEvalContexte;
window._prEvalCorpsHtml = _prEvalCorpsHtml;
window._prEvalEnteteHtml = _prEvalEnteteHtml;
window._prEvalOngletsHtml = _prEvalOngletsHtml;
window._prEvalGeneralitesHtml = _prEvalGeneralitesHtml;
window._prEvalConformiteHtml = _prEvalConformiteHtml;
window._prEvalPerformanceHtml = _prEvalPerformanceHtml;
window._prEvalComplexiteHtml = _prEvalComplexiteHtml;
window._prEvalPiedHtml = _prEvalPiedHtml;
window.openEvalDetail = openEvalDetail;
window._loadReunionEvalTab = _loadReunionEvalTab;
window._computeConsolidationChanges = _computeConsolidationChanges;
window._renderConsolidationTable = _renderConsolidationTable;
window.startConsolidation = startConsolidation;
window._loadReunionPrestTab = _loadReunionPrestTab;
window.switchEvalTab = switchEvalTab;
window._inlineCommentReveal = _inlineCommentReveal;
window.setScore = setScore;
window.refreshEvalTotals = refreshEvalTotals;
window.saveEvalScores = saveEvalScores;
window.exportReunionPdf = exportReunionPdf;
window.exportReunionPrestPdf = exportReunionPrestPdf;
window._printCompteRendu = _printCompteRendu;
window.reunionEvalEditInline = reunionEvalEditInline;
window.reunionEvalSaveFromTab = reunionEvalSaveFromTab;
window.reunionPrestSaveFromTab = reunionPrestSaveFromTab;
window._genEsc = _genEsc;
window._persistPendingComments = _persistPendingComments;
window.soumettreMesNotes = soumettreMesNotes;
window.soumettreDirecteur = soumettreDirecteur;
window.decisionDirecteur = decisionDirecteur;
window.updateCycleDate = updateCycleDate;
window.reevaluerEval = reevaluerEval;
window.deleteEval = deleteEval;
window.exportEvalExcel = exportEvalExcel;
window.exportEvalPDF = exportEvalPDF;
window.importEvalExcel = importEvalExcel;
