// OASIS — « Profils de Risque » (PR) : les évaluations — leurs deux pages,
// leur rapport, la fenêtre d'une nouvelle évaluation, et ce que la fiche et
// les profils leur empruntent —, publiées en globales (ADR-003, 5.c — n° 5.f.133).
//
// Le sixième sas de PR, un seul pour les quatre parties de `pr-evaluations.js`.
// Il se construit vers `public/modules/profil_risque/app/pr-evaluations.js`, à
// la position de l'ancien : après `pr-profils.js`, avant la fiche d'évaluation,
// qui lit ses noms au moment de l'appel.
//
// ── La surface, mesurée et non supposée ──
//
// | Nom | Était-il sur `window` ? | Lu par |
// |---|---|---|
// | `renderEvaluations` | **oui** — `function` | `pr-shell.js`, l'aiguillage |
// | `ICON_EXPAND`, `ICON_COLLAPSE` | **non** — `const` lexicales | les profils, la fiche, et le paquet des Paramètres |
// | `ICON_SEND`, `ICON_SUBMIT` | **non** — `const` lexicales | la fiche d'évaluation |
// | `buildSynthesisAccordion`, `exportEvalReport`, `prCanSupprimerEval` | **oui** — `function` | les profils, la fiche |
// | `evalStatutLabel`, `evalStepDate`, `renderEvalProcessSteps`, `evalNotesSource`, `prCanReevaluer`, `evalEligibleEvaluators`, `evalUserById`, `evalUserLabel` | **oui** — `function` | la fiche d'évaluation |
// | `openNewEvalModal`, `createEval` | **oui** — `function` | le balisage, en gestionnaires en ligne |
// | les vingt autres | **oui** — `function`, ou **non** — `const` : `EVAL_STEPS`, `EVAL_STEP_HINT`, `EVAL_ETAPE_KEYS`, `PR_MANAGE`, `PR_CONTRIB` | ce fichier seul |
//
// Les trente-six sont posés : retirer un nom n'est pas l'objet d'une
// conversion. Neuf étaient des `const` lexicales : posées sur `window`, elles
// restent atteignables par leur nom depuis les scripts restés en JavaScript —
// un nom qu'aucune déclaration lexicale ne porte se lit sur l'objet global.
// Aucun autre fichier de PR ne les déclare — mesuré.
//
// ── La façade retirée (n° 5.f.137) ──
//
// Dix-huit noms ne sont plus posés : personne ne les lit sur `window` — ni un
// gestionnaire en ligne, ni un autre paquet, ni la page, ni le portail, ni le
// socle. Le sas ne pose plus que les dix-huit qu'on y lit. Les noms retirés :
// `getLatestEvals`, `EVAL_STEPS`, `evalAllNotesSubmitted`, `evalCurrentStep`,
// `EVAL_STEP_HINT`, `EVAL_ETAPE_KEYS`, `PR_MANAGE`, `PR_CONTRIB`, `prAccess`,
// `prPrivOn`, `prManagedSecteurs`, `prCanCreateEval`, `prCanSeeEval`,
// `prReevaluationEnCours`, `prSecteurOf`, `prCanSeeEvalsEnCours`,
// `renderEvalResults`, `buildEvalReportHtml`.
import {
  buildSynthesisAccordion, evalNotesSource, evalStatutLabel, evalStepDate, ICON_COLLAPSE, ICON_EXPAND,
  ICON_SEND, ICON_SUBMIT, prCanReevaluer, prCanSupprimerEval, renderEvalProcessSteps,
} from '../evaluations-commun';
import { renderEvaluations } from '../evaluations';
import { exportEvalReport } from '../rapport';
import {
  createEval, evalEligibleEvaluators, evalUserById, evalUserLabel, openNewEvalModal,
} from '../nouvelle-evaluation';

declare global {
  interface Window {
    buildSynthesisAccordion?: typeof buildSynthesisAccordion;
    evalStatutLabel?: typeof evalStatutLabel;
    evalStepDate?: typeof evalStepDate;
    renderEvalProcessSteps?: typeof renderEvalProcessSteps;
    ICON_EXPAND?: typeof ICON_EXPAND;
    ICON_COLLAPSE?: typeof ICON_COLLAPSE;
    ICON_SEND?: typeof ICON_SEND;
    ICON_SUBMIT?: typeof ICON_SUBMIT;
    evalNotesSource?: typeof evalNotesSource;
    prCanReevaluer?: typeof prCanReevaluer;
    prCanSupprimerEval?: typeof prCanSupprimerEval;
    renderEvaluations?: typeof renderEvaluations;
    exportEvalReport?: typeof exportEvalReport;
    openNewEvalModal?: typeof openNewEvalModal;
    createEval?: typeof createEval;
    evalEligibleEvaluators?: typeof evalEligibleEvaluators;
    evalUserById?: typeof evalUserById;
    evalUserLabel?: typeof evalUserLabel;
  }
}

window.buildSynthesisAccordion = buildSynthesisAccordion;
window.evalStatutLabel = evalStatutLabel;
window.evalStepDate = evalStepDate;
window.renderEvalProcessSteps = renderEvalProcessSteps;
window.ICON_EXPAND = ICON_EXPAND;
window.ICON_COLLAPSE = ICON_COLLAPSE;
window.ICON_SEND = ICON_SEND;
window.ICON_SUBMIT = ICON_SUBMIT;
window.evalNotesSource = evalNotesSource;
window.prCanReevaluer = prCanReevaluer;
window.prCanSupprimerEval = prCanSupprimerEval;
window.renderEvaluations = renderEvaluations;
window.exportEvalReport = exportEvalReport;
window.openNewEvalModal = openNewEvalModal;
window.createEval = createEval;
window.evalEligibleEvaluators = evalEligibleEvaluators;
window.evalUserById = evalUserById;
window.evalUserLabel = evalUserLabel;
