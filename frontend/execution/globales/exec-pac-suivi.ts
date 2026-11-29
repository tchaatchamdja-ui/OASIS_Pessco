// OASIS — « Exécution de la Surveillance » (SURV) : la suite du suivi des
// PAC — les documents imprimables, les échanges, les commentaires de suivi,
// ce que le formulaire rassemble et les décisions —, publiée en globales
// (ADR-003, 5.c — n° 5.f.165).
//
// Il se construit vers `public/modules/execution/app/exec-pac-suivi.js`, sous
// le nom que la page portait déjà, et se charge au même rang. Cinq modules
// derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `_execDocJour`, `_execDocChamp`, `_execDocSection`, `_execDocTexte` | **non** : des `const` du premier niveau, des globales lexicales | `exportations.ts`, **par leur nom nu** — posés ici sur `window`, où ce nom les trouve |
// | `EXEC_PAC_ITEMS_COMMENTABLES` | **non** : un `const` du premier niveau | `pac-sections.ts`, **par son nom nu** — posé ici sur `window` |
// | `execPacDiscussionsOuvrir`, `execPacDiscussionsFermer`, `execSuiviCommToggle`, `execModifierCommentaireSuivi`, `execSupprimerCommentaireSuivi`, `execModifierSuivi`, `execSupprimerSuivi` | **oui**, posées comme fonctions **anonymes** | des `onclick` ; `surv` — déclarées ici, elles portent leur nom |
// | `_execDocEntete`, `_execDocStyles`, `_execStatutLisible` | **oui**, `function` | `partage.ts` (n° 5.f.160) |
// | `_execCommentaireSuiviHtml`, `_execSuiviHtml`, `_execPacInstallerDiscussions`, `execPacTeinteResultats` | **oui**, `function` | `partage.ts` (n° 5.f.164) ; `exec-constatations.js` |
// | `_execDocHtml`, `_execFicheConstatCorps` | **oui**, `function` | `exec-constatations.js` |
// | `execFicheConstatPdf`, `execFichesConstatDossier`, `execExporterFncPdf`, et les décisions sur le PAC | **oui**, `function` | des `onclick` ; `exec-constatations.js`, `exec-activites.js` ; `surv`, `surv-constatations` |
// | les autres | **oui**, `function` | personne hors de ce fichier, sinon `surv` |
//
// `_execDocLignes`, `_execDocPreuves` et le motif des lignes numérotées étaient
// des `const` que personne d'autre ne lisait (mesuré) : ils deviennent locaux.
// Aucun autre fichier de SURV ne déclare, ne remplace ni n'enveloppe ces noms
// (mesuré). Les sept noms que `partage.ts` déclare déjà sur `window` gardent
// sa déclaration : des paramètres `unknown`, ce que valent vraiment des
// données venues du serveur.
import {
  _execDocChamp, _execDocDateDue, _execDocEntete, _execDocEvaluation, _execDocHtml, _execDocJour, _execDocOuvrir, _execDocSection, _execDocStyles, _execDocTexte, _execFicheConstatCorps, _execStatutLisible, execExporterFncPdf, execFicheConstatPdf, execFichesConstatDossier,
} from '../suivi-documents';
import {
  _execEchangesPacHtml, _execPacCleLecture, _execPacInstallerDiscussions, _execPacNonLus, execEnvoyerEchangePac, execPacDiscussionsFermer, execPacDiscussionsOuvrir,
} from '../suivi-echanges';
import {
  EXEC_PAC_ITEMS_COMMENTABLES, _collectCommentairesSuivi, _collectSuivis, _execCommentaireSuiviHtml, _execPublierCommentairesSuivi, _execSuiviFichiersDeposes, _execSuiviHtml, _execSuiviLibelleItem, _execSuiviRenumeroter, execAjouterCommentaireSuivi, execAjouterSuivi, execModifierCommentaireSuivi, execModifierSuivi, execPacTeinteResultats, execSuiviCommToggle, execSuiviItemsChange, execSuiviJoindreFichiers, execSupprimerCommentaireSuivi, execSupprimerSuivi,
} from '../suivi-commentaires';
import {
  _collectEvaluationANAC, _collectFullEvalData, _collectPACData, _execPacMotifsSaisis,
} from '../suivi-collecte';
import {
  _execPacAssurerEmpreinte, _execPacRetablirPlanAccepte, execAccepterPAC, execAccepterPreuves, execAnnulerSaisiePAC, execCloseFNC, execPacModeEdition, execPreuvesNonAcceptables, execRenvoyerMiseEnOeuvre, execReturnPACtoPostulant, execSaveDraftPAC, execSoumettreMiseEnOeuvre, execSubmitPAC,
} from '../suivi-decisions';

declare global {
  interface Window {
    _execDocHtml?: typeof _execDocHtml;
    _execDocOuvrir?: typeof _execDocOuvrir;
    _execDocJour?: typeof _execDocJour;
    _execDocChamp?: typeof _execDocChamp;
    _execDocSection?: typeof _execDocSection;
    _execDocTexte?: typeof _execDocTexte;
    _execDocEvaluation?: typeof _execDocEvaluation;
    _execDocDateDue?: typeof _execDocDateDue;
    _execFicheConstatCorps?: typeof _execFicheConstatCorps;
    execFicheConstatPdf?: typeof execFicheConstatPdf;
    execFichesConstatDossier?: typeof execFichesConstatDossier;
    execExporterFncPdf?: typeof execExporterFncPdf;
    _execEchangesPacHtml?: typeof _execEchangesPacHtml;
    _execPacCleLecture?: typeof _execPacCleLecture;
    _execPacNonLus?: typeof _execPacNonLus;
    execPacDiscussionsOuvrir?: typeof execPacDiscussionsOuvrir;
    execPacDiscussionsFermer?: typeof execPacDiscussionsFermer;
    execEnvoyerEchangePac?: typeof execEnvoyerEchangePac;
    EXEC_PAC_ITEMS_COMMENTABLES?: typeof EXEC_PAC_ITEMS_COMMENTABLES;
    execSuiviCommToggle?: typeof execSuiviCommToggle;
    execModifierCommentaireSuivi?: typeof execModifierCommentaireSuivi;
    execSupprimerCommentaireSuivi?: typeof execSupprimerCommentaireSuivi;
    _execPublierCommentairesSuivi?: typeof _execPublierCommentairesSuivi;
    _execSuiviLibelleItem?: typeof _execSuiviLibelleItem;
    _execSuiviRenumeroter?: typeof _execSuiviRenumeroter;
    execSuiviItemsChange?: typeof execSuiviItemsChange;
    execAjouterCommentaireSuivi?: typeof execAjouterCommentaireSuivi;
    _execSuiviFichiersDeposes?: typeof _execSuiviFichiersDeposes;
    execSuiviJoindreFichiers?: typeof execSuiviJoindreFichiers;
    _collectCommentairesSuivi?: typeof _collectCommentairesSuivi;
    execModifierSuivi?: typeof execModifierSuivi;
    execSupprimerSuivi?: typeof execSupprimerSuivi;
    execAjouterSuivi?: typeof execAjouterSuivi;
    _collectSuivis?: typeof _collectSuivis;
    _collectEvaluationANAC?: typeof _collectEvaluationANAC;
    _collectFullEvalData?: typeof _collectFullEvalData;
    _collectPACData?: typeof _collectPACData;
    _execPacMotifsSaisis?: typeof _execPacMotifsSaisis;
    execSaveDraftPAC?: typeof execSaveDraftPAC;
    execSubmitPAC?: typeof execSubmitPAC;
    execReturnPACtoPostulant?: typeof execReturnPACtoPostulant;
    execPacModeEdition?: typeof execPacModeEdition;
    _execPacAssurerEmpreinte?: typeof _execPacAssurerEmpreinte;
    _execPacRetablirPlanAccepte?: typeof _execPacRetablirPlanAccepte;
    execSoumettreMiseEnOeuvre?: typeof execSoumettreMiseEnOeuvre;
    execPreuvesNonAcceptables?: typeof execPreuvesNonAcceptables;
    execAccepterPreuves?: typeof execAccepterPreuves;
    execAnnulerSaisiePAC?: typeof execAnnulerSaisiePAC;
    execRenvoyerMiseEnOeuvre?: typeof execRenvoyerMiseEnOeuvre;
    execAccepterPAC?: typeof execAccepterPAC;
    execCloseFNC?: typeof execCloseFNC;
  }
}

window._execDocStyles = _execDocStyles;
window._execDocEntete = _execDocEntete;
window._execDocHtml = _execDocHtml;
window._execDocOuvrir = _execDocOuvrir;
window._execDocJour = _execDocJour;
window._execDocChamp = _execDocChamp;
window._execDocSection = _execDocSection;
window._execDocTexte = _execDocTexte;
window._execDocEvaluation = _execDocEvaluation;
window._execDocDateDue = _execDocDateDue;
window._execFicheConstatCorps = _execFicheConstatCorps;
window.execFicheConstatPdf = execFicheConstatPdf;
window.execFichesConstatDossier = execFichesConstatDossier;
window.execExporterFncPdf = execExporterFncPdf;
window._execStatutLisible = _execStatutLisible;
window._execEchangesPacHtml = _execEchangesPacHtml;
window._execPacCleLecture = _execPacCleLecture;
window._execPacNonLus = _execPacNonLus;
// Déclaré par `partage.ts` avec des paramètres `unknown` : on lui passe ce
// que le serveur a rendu.
window._execPacInstallerDiscussions = _execPacInstallerDiscussions as NonNullable<Window['_execPacInstallerDiscussions']>;
window.execPacDiscussionsOuvrir = execPacDiscussionsOuvrir;
window.execPacDiscussionsFermer = execPacDiscussionsFermer;
window.execEnvoyerEchangePac = execEnvoyerEchangePac;
window.EXEC_PAC_ITEMS_COMMENTABLES = EXEC_PAC_ITEMS_COMMENTABLES;
// Déclaré par `partage.ts` avec des paramètres `unknown` : on lui passe ce
// que le serveur a rendu.
window._execCommentaireSuiviHtml = _execCommentaireSuiviHtml as NonNullable<Window['_execCommentaireSuiviHtml']>;
window.execSuiviCommToggle = execSuiviCommToggle;
window.execModifierCommentaireSuivi = execModifierCommentaireSuivi;
window.execSupprimerCommentaireSuivi = execSupprimerCommentaireSuivi;
window._execPublierCommentairesSuivi = _execPublierCommentairesSuivi;
window._execSuiviLibelleItem = _execSuiviLibelleItem;
window._execSuiviRenumeroter = _execSuiviRenumeroter;
window.execPacTeinteResultats = execPacTeinteResultats;
window.execSuiviItemsChange = execSuiviItemsChange;
window.execAjouterCommentaireSuivi = execAjouterCommentaireSuivi;
window._execSuiviFichiersDeposes = _execSuiviFichiersDeposes;
window.execSuiviJoindreFichiers = execSuiviJoindreFichiers;
window._collectCommentairesSuivi = _collectCommentairesSuivi;
// Déclaré par `partage.ts` avec des paramètres `unknown` : on lui passe ce
// que le serveur a rendu.
window._execSuiviHtml = _execSuiviHtml as NonNullable<Window['_execSuiviHtml']>;
window.execModifierSuivi = execModifierSuivi;
window.execSupprimerSuivi = execSupprimerSuivi;
window.execAjouterSuivi = execAjouterSuivi;
window._collectSuivis = _collectSuivis;
window._collectEvaluationANAC = _collectEvaluationANAC;
window._collectFullEvalData = _collectFullEvalData;
window._collectPACData = _collectPACData;
window._execPacMotifsSaisis = _execPacMotifsSaisis;
window.execSaveDraftPAC = execSaveDraftPAC;
window.execSubmitPAC = execSubmitPAC;
window.execReturnPACtoPostulant = execReturnPACtoPostulant;
window.execPacModeEdition = execPacModeEdition;
window._execPacAssurerEmpreinte = _execPacAssurerEmpreinte;
window._execPacRetablirPlanAccepte = _execPacRetablirPlanAccepte;
window.execSoumettreMiseEnOeuvre = execSoumettreMiseEnOeuvre;
window.execPreuvesNonAcceptables = execPreuvesNonAcceptables;
window.execAccepterPreuves = execAccepterPreuves;
window.execAnnulerSaisiePAC = execAnnulerSaisiePAC;
window.execRenvoyerMiseEnOeuvre = execRenvoyerMiseEnOeuvre;
window.execAccepterPAC = execAccepterPAC;
window.execCloseFNC = execCloseFNC;
