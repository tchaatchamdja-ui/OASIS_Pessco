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
//
// ── La façade retirée (n° 5.f.137) ──
//
// Quinze noms ne sont plus posés : personne ne les lit sur `window` — ni un
// gestionnaire en ligne, ni un autre paquet, ni la page, ni le portail, ni le
// socle. Le sas ne pose plus que les vingt-deux qu'on y lit. Les noms retirés :
// `_prEvalContexte`, `_prEvalCorpsHtml`, `_prEvalEnteteHtml`,
// `_prEvalOngletsHtml`, `_prEvalGeneralitesHtml`, `_prEvalConformiteHtml`,
// `_prEvalPerformanceHtml`, `_prEvalComplexiteHtml`, `_prEvalPiedHtml`,
// `_computeConsolidationChanges`, `_renderConsolidationTable`,
// `_loadReunionPrestTab`, `refreshEvalTotals`, `_printCompteRendu`,
// `_persistPendingComments`.
import { _loadReunionEvalTab, openEvalDetail, startConsolidation, switchEvalTab } from '../fiche-reunions';
import { _inlineCommentReveal, saveEvalScores, setScore } from '../fiche-notes';
import {
  _genEsc, exportReunionPdf, exportReunionPrestPdf, reunionEvalEditInline, reunionEvalSaveFromTab,
  reunionPrestSaveFromTab,
} from '../fiche-comptes-rendus';
import {
  decisionDirecteur, deleteEval, exportEvalExcel, exportEvalPDF, importEvalExcel, reevaluerEval, soumettreDirecteur, soumettreMesNotes, updateCycleDate,
} from '../fiche-circuit';

declare global {
  interface Window {
    openEvalDetail?: typeof openEvalDetail;
    _loadReunionEvalTab?: typeof _loadReunionEvalTab;
    startConsolidation?: typeof startConsolidation;
    switchEvalTab?: typeof switchEvalTab;
    _inlineCommentReveal?: typeof _inlineCommentReveal;
    setScore?: typeof setScore;
    saveEvalScores?: typeof saveEvalScores;
    exportReunionPdf?: typeof exportReunionPdf;
    exportReunionPrestPdf?: typeof exportReunionPrestPdf;
    reunionEvalEditInline?: typeof reunionEvalEditInline;
    reunionEvalSaveFromTab?: typeof reunionEvalSaveFromTab;
    reunionPrestSaveFromTab?: typeof reunionPrestSaveFromTab;
    _genEsc?: typeof _genEsc;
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

window.openEvalDetail = openEvalDetail;
window._loadReunionEvalTab = _loadReunionEvalTab;
window.startConsolidation = startConsolidation;
window.switchEvalTab = switchEvalTab;
window._inlineCommentReveal = _inlineCommentReveal;
window.setScore = setScore;
window.saveEvalScores = saveEvalScores;
window.exportReunionPdf = exportReunionPdf;
window.exportReunionPrestPdf = exportReunionPrestPdf;
window.reunionEvalEditInline = reunionEvalEditInline;
window.reunionEvalSaveFromTab = reunionEvalSaveFromTab;
window.reunionPrestSaveFromTab = reunionPrestSaveFromTab;
window._genEsc = _genEsc;
window.soumettreMesNotes = soumettreMesNotes;
window.soumettreDirecteur = soumettreDirecteur;
window.decisionDirecteur = decisionDirecteur;
window.updateCycleDate = updateCycleDate;
window.reevaluerEval = reevaluerEval;
window.deleteEval = deleteEval;
window.exportEvalExcel = exportEvalExcel;
window.exportEvalPDF = exportEvalPDF;
window.importEvalExcel = importEvalExcel;
