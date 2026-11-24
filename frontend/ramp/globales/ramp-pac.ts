// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le suivi d'un
// écart — plan d'actions correctives et preuves —, publié en globales
// (ADR-003, 5.c — n° 5.f.145).
//
// Le sixième sas de RAMP. Il se construit vers `public/modules/ramp/app/ramp-pac.js`,
// sous le nom que la page portait déjà, et se charge au même rang. Il réunit
// les deux moitiés de l'ancien fichier, `pac.ts` (le plan) et `pac-suivi.ts`
// (l'évaluation, les suivis, les preuves).
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `rampOuvrirPac` | **oui** | `ramp-app.js` (le tableau des écarts), la page (sa liste de réparation), `ramp.navigateur` |
// | `rampOuvrirPreuves` | **oui** | `ramp-app.js`, `ramp.navigateur` |
// | `rampFermerPac`, `rampEnregistrerPac`, `rampPacBasculerEvaluation`, `rampPacEvaluer`, `rampPacAjouterSuivi`, `rampPacEditerSuivi`, `rampPacEnregistrerSuivi`, `rampPacSupprimerSuivi`, `rampEnregistrerBrouillonPreuves`, `rampPacModalRenvoi`, `rampPacModalCloture`, `rampPacRenvoyer`, `rampPacCloturer`, `rampOuvrirDepotPreuve`, `rampEnvoyerPreuve`, `rampSupprimerPreuve` | **oui** | le HTML des volets et des modales (`onclick`), `ramp.navigateur` |
// | `rampPacSoumis`, `RAMP_PAC_ETAPES`, `rampPacEtape` | **oui** | `ramp.navigateur` |
// | les dix-sept autres | **oui** | personne hors de ce fichier |
// | `rampPacCorps` | non : une `const` | personne hors de ce fichier |
//
// Les trente-huit noms de l'`Object.assign` de l'ancien sont posés, et eux
// seuls : toutes ses `function` du premier niveau y figuraient. Le retrait de
// la façade viendra après la conversion, comme pour PLAN, CARE et PR.
import {
  RAMP_PAC_CHAMPS, RAMP_PAC_ETAPES, rampEcartDe, rampEnregistrerPac, rampFermerPac, rampOuvrirPac,
  rampPacActions, rampPacCloturer, rampPacEtape, rampPacEtapeInfo, rampPacFil, rampPacHtml,
  rampPacModalCloture, rampPacModalRenvoi, rampPacPreuves, rampPacRenvoyer, rampPacReperes,
  rampPacSoumis, rampVoletPac,
} from '../pac';
import {
  RAMP_PREUVE_ACTIONS, rampEnregistrerBrouillonPreuves, rampEnvoyerPreuve, rampOuvrirDepotPreuve,
  rampOuvrirPreuves, rampPacAjouterSuivi, rampPacBasculerEvaluation, rampPacEditerSuivi,
  rampPacEnregistrerSuivi, rampPacEvaluation, rampPacEvaluationHtml, rampPacEvaluer,
  rampPacPeutEvaluer, rampPacResultatsHtml, rampPacSupprimerSuivi, rampPreuvesHtml,
  rampSupprimerPreuve, rampToutesPreuves, rampVoletPreuves,
} from '../pac-suivi';

declare global {
  interface Window {
    RAMP_PAC_CHAMPS?: typeof RAMP_PAC_CHAMPS;
    rampEcartDe?: typeof rampEcartDe;
    rampPacSoumis?: typeof rampPacSoumis;
    rampOuvrirPac?: typeof rampOuvrirPac;
    rampVoletPac?: typeof rampVoletPac;
    rampFermerPac?: typeof rampFermerPac;
    rampPacHtml?: typeof rampPacHtml;
    rampPacReperes?: typeof rampPacReperes;
    rampPacPreuves?: typeof rampPacPreuves;
    rampEnregistrerPac?: typeof rampEnregistrerPac;
    rampPacPeutEvaluer?: typeof rampPacPeutEvaluer;
    rampPacEvaluation?: typeof rampPacEvaluation;
    rampPacEvaluationHtml?: typeof rampPacEvaluationHtml;
    rampPacBasculerEvaluation?: typeof rampPacBasculerEvaluation;
    rampPacResultatsHtml?: typeof rampPacResultatsHtml;
    rampPacEvaluer?: typeof rampPacEvaluer;
    rampPacAjouterSuivi?: typeof rampPacAjouterSuivi;
    rampPacEditerSuivi?: typeof rampPacEditerSuivi;
    rampPacEnregistrerSuivi?: typeof rampPacEnregistrerSuivi;
    rampPacSupprimerSuivi?: typeof rampPacSupprimerSuivi;
    rampEnregistrerBrouillonPreuves?: typeof rampEnregistrerBrouillonPreuves;
    rampToutesPreuves?: typeof rampToutesPreuves;
    RAMP_PREUVE_ACTIONS?: typeof RAMP_PREUVE_ACTIONS;
    RAMP_PAC_ETAPES?: typeof RAMP_PAC_ETAPES;
    rampPacEtape?: typeof rampPacEtape;
    rampPacEtapeInfo?: typeof rampPacEtapeInfo;
    rampPacActions?: typeof rampPacActions;
    rampPacFil?: typeof rampPacFil;
    rampPacModalRenvoi?: typeof rampPacModalRenvoi;
    rampPacModalCloture?: typeof rampPacModalCloture;
    rampPacRenvoyer?: typeof rampPacRenvoyer;
    rampPacCloturer?: typeof rampPacCloturer;
    rampOuvrirPreuves?: typeof rampOuvrirPreuves;
    rampVoletPreuves?: typeof rampVoletPreuves;
    rampPreuvesHtml?: typeof rampPreuvesHtml;
    rampOuvrirDepotPreuve?: typeof rampOuvrirDepotPreuve;
    rampEnvoyerPreuve?: typeof rampEnvoyerPreuve;
    rampSupprimerPreuve?: typeof rampSupprimerPreuve;
  }
}

Object.assign(window, {
  RAMP_PAC_CHAMPS, rampEcartDe, rampPacSoumis, rampOuvrirPac, rampVoletPac, rampFermerPac,
  rampPacHtml, rampPacReperes, rampPacPreuves, rampEnregistrerPac, rampPacPeutEvaluer,
  rampPacEvaluation, rampPacEvaluationHtml, rampPacBasculerEvaluation, rampPacResultatsHtml,
  rampPacEvaluer, rampPacAjouterSuivi, rampPacEditerSuivi, rampPacEnregistrerSuivi,
  rampPacSupprimerSuivi, rampEnregistrerBrouillonPreuves, rampToutesPreuves, RAMP_PREUVE_ACTIONS,
  RAMP_PAC_ETAPES, rampPacEtape, rampPacEtapeInfo, rampPacActions, rampPacFil, rampPacModalRenvoi,
  rampPacModalCloture, rampPacRenvoyer, rampPacCloturer, rampOuvrirPreuves, rampVoletPreuves,
  rampPreuvesHtml, rampOuvrirDepotPreuve, rampEnvoyerPreuve, rampSupprimerPreuve,
});
