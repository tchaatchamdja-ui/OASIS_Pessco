// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le menu
// « Partages » — écarts régionaux, requêtes entre États, partages reçus —,
// publié en globales (ADR-003, 5.c — n° 5.f.146).
//
// Le septième sas de RAMP. Il se construit vers
// `public/modules/ramp/app/ramp-communication.js`, sous le nom que la page
// portait déjà, et se charge au même rang. Il réunit les trois parts de
// l'ancien fichier : `communication.ts` (l'état, les chargements, la liste
// et le fil des requêtes), `communication-regional.ts` (les écarts régionaux
// et les partages reçus), `communication-nouvelle.ts` (la nouvelle requête).
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `rampRenderCommunication` | **oui** | `ramp-app.js` (l'aiguillage), la page (sa liste de réparation) |
// | `rampComInspectionRegionale` | **oui**, par `Object.assign` — c'est une `const` | `ramp-apercu.js` (l'aperçu d'un rapport régional) |
// | `RAMP_COM` | **oui**, par `Object.assign` — c'est une `const` | `partage.ts` (par son nom nu), `ramp.navigateur` |
// | les gestes de l'écran et de ses volets (`rampComOnglet`, `rampComFiltre`, `rampComNouvelle`, `rampComEnvoyer`, `rampComOuvrir`…) | **oui** | le HTML (`onclick`, `onchange`, `oninput`), `ramp.navigateur`, `ramp-gestes` |
// | `rampComBasculerLettre` | **oui**, par sa seule déclaration `function` — l'`Object.assign` ne la nomme pas | le HTML d'un partage reçu (`onclick`), `ramp-gestes` |
// | seize autres `function` que l'`Object.assign` ne nomme pas | **oui**, par leur déclaration | personne hors de ce fichier |
// | `rampComPeut`, `rampComEtats`, `rampComRegValeurs`, `rampComRegAnnees`, `rampComAuteur` | non : des `const` | personne hors de ce fichier |
//
// Les cinquante-trois sont posés, comme l'ancien les posait : ses
// cinquante et une `function` du premier niveau, et les deux `const` que
// son `Object.assign` nommait. Le retrait de la façade viendra après la
// conversion, comme pour PLAN, CARE et PR.
import {
  RAMP_COM, rampChargerEcartsRegionaux, rampChargerPartages, rampChargerRequetes, rampComCloturer,
  rampComEcartsVises, rampComEcartsVisesHtml, rampComFilHtml, rampComFiltre, rampComFiltrees,
  rampComInspectionRegionale, rampComLigne, rampComObjetLigne, rampComOnglet, rampComOuvrir,
  rampComPiecesHtml, rampComRepondre, rampComReset, rampComRouvrir, rampRenderCommunication,
  rampVoletFilCommunication,
} from '../communication';
import {
  rampComBasculerLettre, rampComOuvrirPartage, rampComPartageHtml, rampComPartagesHtml,
  rampComPreuvesEcart, rampComPreuvesHtml, rampComRegEcarts, rampComRegFiltre, rampComRegLigne,
  rampComRegReset, rampComRegionalHtml, rampComVoletPreuves, rampVoletPartage,
} from '../communication-regional';
import {
  rampComBasculerEcart, rampComBasculerEtat, rampComChoisirInspection, rampComCible,
  rampComDeposerPieces, rampComDesignationHtml, rampComEcartsChoixHtml, rampComEnvoyer,
  rampComFormulaireHtml, rampComInspectionDesignee, rampComInspections, rampComJoindre,
  rampComNouvelle, rampComPiecesEnAttenteHtml, rampComRequeteEcart, rampComRetirerDesignation,
  rampComRetirerPiece, rampComSaisie, rampVoletCommunication,
} from '../communication-nouvelle';

declare global {
  interface Window {
    RAMP_COM?: typeof RAMP_COM;
    rampComInspectionRegionale?: typeof rampComInspectionRegionale;
    rampChargerRequetes?: typeof rampChargerRequetes;
    rampChargerPartages?: typeof rampChargerPartages;
    rampChargerEcartsRegionaux?: typeof rampChargerEcartsRegionaux;
    rampComOnglet?: typeof rampComOnglet;
    rampComFiltrees?: typeof rampComFiltrees;
    rampComFiltre?: typeof rampComFiltre;
    rampComReset?: typeof rampComReset;
    rampComObjetLigne?: typeof rampComObjetLigne;
    rampRenderCommunication?: typeof rampRenderCommunication;
    rampComLigne?: typeof rampComLigne;
    rampComOuvrir?: typeof rampComOuvrir;
    rampVoletFilCommunication?: typeof rampVoletFilCommunication;
    rampComPiecesHtml?: typeof rampComPiecesHtml;
    rampComEcartsVises?: typeof rampComEcartsVises;
    rampComEcartsVisesHtml?: typeof rampComEcartsVisesHtml;
    rampComFilHtml?: typeof rampComFilHtml;
    rampComRepondre?: typeof rampComRepondre;
    rampComCloturer?: typeof rampComCloturer;
    rampComRouvrir?: typeof rampComRouvrir;
    rampComRegFiltre?: typeof rampComRegFiltre;
    rampComRegReset?: typeof rampComRegReset;
    rampComRegEcarts?: typeof rampComRegEcarts;
    rampComRegionalHtml?: typeof rampComRegionalHtml;
    rampComRegLigne?: typeof rampComRegLigne;
    rampComPreuvesEcart?: typeof rampComPreuvesEcart;
    rampComVoletPreuves?: typeof rampComVoletPreuves;
    rampComPreuvesHtml?: typeof rampComPreuvesHtml;
    rampComPartagesHtml?: typeof rampComPartagesHtml;
    rampComOuvrirPartage?: typeof rampComOuvrirPartage;
    rampVoletPartage?: typeof rampVoletPartage;
    rampComBasculerLettre?: typeof rampComBasculerLettre;
    rampComPartageHtml?: typeof rampComPartageHtml;
    rampComNouvelle?: typeof rampComNouvelle;
    rampComRequeteEcart?: typeof rampComRequeteEcart;
    rampComRetirerDesignation?: typeof rampComRetirerDesignation;
    rampComInspections?: typeof rampComInspections;
    rampComCible?: typeof rampComCible;
    rampComChoisirInspection?: typeof rampComChoisirInspection;
    rampComBasculerEcart?: typeof rampComBasculerEcart;
    rampComInspectionDesignee?: typeof rampComInspectionDesignee;
    rampComEcartsChoixHtml?: typeof rampComEcartsChoixHtml;
    rampComBasculerEtat?: typeof rampComBasculerEtat;
    rampComSaisie?: typeof rampComSaisie;
    rampComJoindre?: typeof rampComJoindre;
    rampComRetirerPiece?: typeof rampComRetirerPiece;
    rampComDeposerPieces?: typeof rampComDeposerPieces;
    rampComEnvoyer?: typeof rampComEnvoyer;
    rampVoletCommunication?: typeof rampVoletCommunication;
    rampComDesignationHtml?: typeof rampComDesignationHtml;
    rampComFormulaireHtml?: typeof rampComFormulaireHtml;
    rampComPiecesEnAttenteHtml?: typeof rampComPiecesEnAttenteHtml;
  }
}

Object.assign(window, {
  RAMP_COM, rampComInspectionRegionale, rampChargerRequetes, rampChargerPartages,
  rampChargerEcartsRegionaux, rampComOnglet, rampComFiltrees, rampComFiltre, rampComReset,
  rampComObjetLigne, rampRenderCommunication, rampComLigne, rampComOuvrir,
  rampVoletFilCommunication, rampComPiecesHtml, rampComEcartsVises, rampComEcartsVisesHtml,
  rampComFilHtml, rampComRepondre, rampComCloturer, rampComRouvrir, rampComRegFiltre,
  rampComRegReset, rampComRegEcarts, rampComRegionalHtml, rampComRegLigne, rampComPreuvesEcart,
  rampComVoletPreuves, rampComPreuvesHtml, rampComPartagesHtml, rampComOuvrirPartage,
  rampVoletPartage, rampComBasculerLettre, rampComPartageHtml, rampComNouvelle,
  rampComRequeteEcart, rampComRetirerDesignation, rampComInspections, rampComCible,
  rampComChoisirInspection, rampComBasculerEcart, rampComInspectionDesignee,
  rampComEcartsChoixHtml, rampComBasculerEtat, rampComSaisie, rampComJoindre, rampComRetirerPiece,
  rampComDeposerPieces, rampComEnvoyer, rampVoletCommunication, rampComDesignationHtml,
  rampComFormulaireHtml, rampComPiecesEnAttenteHtml,
});
