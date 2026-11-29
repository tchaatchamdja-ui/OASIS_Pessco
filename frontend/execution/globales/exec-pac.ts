// OASIS — « Exécution de la Surveillance » (SURV) : le suivi des PAC — fil
// d'avancement, motifs, ajustements d'échéance, volet de suivi et pièces
// jointes —, publié en globales (ADR-003, 5.c — n° 5.f.164).
//
// Il se construit vers `public/modules/execution/app/exec-pac.js`, sous le nom
// que la page portait déjà, et se charge au même rang. Six modules derrière un
// seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execOpenPACSlider` | **oui**, `function` | `exec-pac-suivi.js`, `exec-dashboard.js`, `exec-constatations.js` ; `surv` |
// | `_collectProofsFromContainer`, `_execPacMotifs` | **oui**, `function` | `exec-pac-suivi.js` |
// | `EXEC_PAC_CHAMPS_SUIVIS` | **non** : un `const` du premier niveau, une globale lexicale | `exec-pac-suivi.js`, **par son nom nu** — posé ici sur `window`, où ce nom le trouve |
// | `execPacMotifChange`, `execPacSurveillerChamp`, `execPacBlocToggle`, `execPacVoletToggle`, `execAjustVoletToggle`, `execAjustOuvrir`, `execAjustRetour`, `execAjustEcheance`, `execAjustAppliquer`, `execPreuveModifier`, `execPreuveSupprimer` | **oui**, posées comme fonctions **anonymes** | des `onclick` ; `surv` — déclarées ici, elles portent leur nom |
// | `_execPreuveModal`, `execHandlePACProofUpload`, `execUploadPACProof` | **oui**, `function` | des `onclick` ; `surv`, `surv-fenetres` |
// | les dix-sept autres | **oui**, `function` | personne hors de ce fichier |
//
// Trois autres `const` du premier niveau — les étapes du fil, les motifs, les
// portées de l'ajustement — n'étaient lus par personne d'autre (mesuré) : ils
// deviennent locaux aux modules. Aucun autre fichier de SURV ne déclare, ne
// remplace ni n'enveloppe ces noms (mesuré).
import {
  EXEC_PAC_CHAMPS_SUIVIS, _execPacMotifHtml, _execPacMotifs, execPacBlocToggle, execPacEtat,
  execPacFilHtml, execPacMotifChange, execPacSurveillerChamp, execPacVoletToggle,
} from '../pac-fil';
import {
  _execAjustBoutons, _execAjustVoletHtml, _execPeutAjuster, execAjustEcheance, execAjustOuvrir,
  execAjustVoletToggle,
} from '../pac-ajustement';
import {
  _execPacActionsFil, _execPacDonnees, _execPacDroits, _execPacOutils,
} from '../pac-contexte';
import {
  _execPacBandeauxHtml, _execPacPlanHtml, _execPacRappelHtml, _execPacResultatsHtml, _execPacSuiviHtml,
} from '../pac-sections';
import {
  _collectProofsFromContainer, _execPreuveHtml, _execPreuveModal, _execRenumeroterPreuves,
  execHandlePACProofUpload, execPreuveModifier, execPreuveSupprimer, execUploadPACProof,
} from '../pac-preuves';
import { execAjustAppliquer, execAjustRetour, execOpenPACSlider } from '../pac-volet';

declare global {
  interface Window {
    EXEC_PAC_CHAMPS_SUIVIS?: typeof EXEC_PAC_CHAMPS_SUIVIS;
    execPacEtat?: typeof execPacEtat;
    execPacFilHtml?: typeof execPacFilHtml;
    _execPacMotifHtml?: typeof _execPacMotifHtml;
    execPacMotifChange?: typeof execPacMotifChange;
    execPacSurveillerChamp?: typeof execPacSurveillerChamp;
    _execPacMotifs?: typeof _execPacMotifs;
    execPacBlocToggle?: typeof execPacBlocToggle;
    execPacVoletToggle?: typeof execPacVoletToggle;
    _execPeutAjuster?: typeof _execPeutAjuster;
    _execAjustBoutons?: typeof _execAjustBoutons;
    _execAjustVoletHtml?: typeof _execAjustVoletHtml;
    execAjustVoletToggle?: typeof execAjustVoletToggle;
    execAjustOuvrir?: typeof execAjustOuvrir;
    execAjustRetour?: typeof execAjustRetour;
    execAjustEcheance?: typeof execAjustEcheance;
    execAjustAppliquer?: typeof execAjustAppliquer;
    _execPacDroits?: typeof _execPacDroits;
    _execPacDonnees?: typeof _execPacDonnees;
    _execPacOutils?: typeof _execPacOutils;
    _execPacActionsFil?: typeof _execPacActionsFil;
    _execPacBandeauxHtml?: typeof _execPacBandeauxHtml;
    _execPacRappelHtml?: typeof _execPacRappelHtml;
    _execPacPlanHtml?: typeof _execPacPlanHtml;
    _execPacSuiviHtml?: typeof _execPacSuiviHtml;
    _execPacResultatsHtml?: typeof _execPacResultatsHtml;
    execOpenPACSlider?: typeof execOpenPACSlider;
    _collectProofsFromContainer?: typeof _collectProofsFromContainer;
    _execPreuveHtml?: typeof _execPreuveHtml;
    execPreuveModifier?: typeof execPreuveModifier;
    _execRenumeroterPreuves?: typeof _execRenumeroterPreuves;
    execPreuveSupprimer?: typeof execPreuveSupprimer;
    _execPreuveModal?: typeof _execPreuveModal;
    execUploadPACProof?: typeof execUploadPACProof;
    execHandlePACProofUpload?: typeof execHandlePACProofUpload;
  }
}

window.EXEC_PAC_CHAMPS_SUIVIS = EXEC_PAC_CHAMPS_SUIVIS;
window.execPacEtat = execPacEtat;
window.execPacFilHtml = execPacFilHtml;
window._execPacMotifHtml = _execPacMotifHtml;
window.execPacMotifChange = execPacMotifChange;
window.execPacSurveillerChamp = execPacSurveillerChamp;
window._execPacMotifs = _execPacMotifs;
window.execPacBlocToggle = execPacBlocToggle;
window.execPacVoletToggle = execPacVoletToggle;
window._execPeutAjuster = _execPeutAjuster;
window._execAjustBoutons = _execAjustBoutons;
window._execAjustVoletHtml = _execAjustVoletHtml;
window.execAjustVoletToggle = execAjustVoletToggle;
window.execAjustOuvrir = execAjustOuvrir;
window.execAjustRetour = execAjustRetour;
window.execAjustEcheance = execAjustEcheance;
window.execAjustAppliquer = execAjustAppliquer;
window._execPacDroits = _execPacDroits;
window._execPacDonnees = _execPacDonnees;
window._execPacOutils = _execPacOutils;
window._execPacActionsFil = _execPacActionsFil;
window._execPacBandeauxHtml = _execPacBandeauxHtml;
window._execPacRappelHtml = _execPacRappelHtml;
window._execPacPlanHtml = _execPacPlanHtml;
window._execPacSuiviHtml = _execPacSuiviHtml;
window._execPacResultatsHtml = _execPacResultatsHtml;
window.execOpenPACSlider = execOpenPACSlider;
window._collectProofsFromContainer = _collectProofsFromContainer;
window._execPreuveHtml = _execPreuveHtml;
window.execPreuveModifier = execPreuveModifier;
window._execRenumeroterPreuves = _execRenumeroterPreuves;
window.execPreuveSupprimer = execPreuveSupprimer;
window._execPreuveModal = _execPreuveModal;
window.execUploadPACProof = execUploadPACProof;
window.execHandlePACProofUpload = execHandlePACProofUpload;
