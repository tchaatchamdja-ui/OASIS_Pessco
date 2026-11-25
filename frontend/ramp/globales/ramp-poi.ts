// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le sas de
// l'écran « Inspection », la fiche POI (ADR-003, 5.c — n° 5.f.149).
//
// Remplace `ramp-poi.js` et `ramp-poi-actions.js`, deux scripts classiques
// chargés l'un après l'autre et qui partageaient la même portée. Leur liste
// commune, en fin du second, nommait quatre-vingt-quinze noms ; deux `function`
// lui échappaient et étaient publiées quand même — toute `function` du premier
// niveau d'un script classique l'est : `rampPoiItem` et
// `rampPoiRedessinerItems`. Le sas pose les quatre-vingt-dix-sept.
//
// | Lu par | Noms |
// |---|---|
// | `ramp-app.js`, par leur nom nu ; sur `window` à l'appel depuis le n° 5.f.150 | `rampChargerPoi`, `rampRenderPoi` |
// | `ramp-app.js`, dans un `onclick` | `rampAjouterInspection` |
// | la page, dans sa liste de réparation | `rampRenderPoi` |
// | `partage.ts`, par son nom nu | `rampPoiQuand` |
// | les gabarits, dans leurs `onclick` | la plupart des autres |
//
// Les sept autres `const` (`RAMP_PIECE_TAILLE_MAX`, `rampPoiCorps`…) et le
// minuteur du sélecteur n'étaient pas sur `window`, et n'y sont pas.
// `RAMP_PIECE_TAILLE_MAX`, que `partage.ts` lisait par son nom nu pour le suivi
// d'un écart, s'importe désormais de `poi-pieces.ts`.
import {
  RAMP_POI_VIDE, rampCartesPoi, rampChargerPoi, rampPoiChercher, rampPoiCtx, rampPoiFacette,
  rampPoiFiltrer, rampPoiFiltrerAvec, rampPoiLignes, rampPoiRedessiner, rampPoiReset,
  rampPoiSetFiltre, rampRenderPoi,
} from '../poi-liste';
import {
  rampAjouterInspection, rampFermerPoi, rampNouveauPoi, rampOuvrirPoi, rampPoiAjuster,
  rampPoiBasculerEcart, rampPoiBasculerGroupe, rampPoiChamp, rampPoiChampOuvert,
  rampPoiClasseAutomatique, rampPoiControle, rampPoiEcart, rampPoiFige, rampPoiItem, rampPoiItems,
  rampPoiMeta, rampPoiRedessinerEntete, rampPoiRedessinerItems, rampPoiRemarque, rampPoiToutDeplier,
  rampVoletPoi,
} from '../poi-fiche';
import {
  RAMP_POI_ETAPES, rampPoiActions, rampPoiBande, rampPoiEntete, rampPoiEtape, rampPoiEtapeInfo,
  rampPoiFil, rampPoiRangAtteint, rampPoiVoirEtape, rampPoiVue,
} from '../poi-entete';
import {
  rampPoiDate, rampPoiMotifRenvoi, rampPoiQuand, rampPoiVueSaisie, rampPoiVueValidation,
} from '../poi-etapes';
import {
  rampEnregistrerCommentaires, rampPoiAjouterCommentaire, rampPoiBasculerCommentaires,
  rampPoiBasculerVersion, rampPoiCibles, rampPoiCommentaireChamp, rampPoiCommentaires,
  rampPoiLibelleCible, rampPoiPeutCommenter, rampPoiRedessinerCommentaires,
  rampPoiRetirerCommentaire, rampPoiVersionCourante,
} from '../poi-commentaires';
import {
  RAMP_POI_CIBLES_ENVOI, rampEnvoyerCommunication, rampPoiAutorite, rampPoiBasculerVolet,
  rampPoiCommunicationRequise, rampPoiEnvoiHtml, rampPoiLettre, rampPoiObjet,
  rampPoiReinitialiserLettre, rampPoiVoletEntete, rampPoiVoletOuvert, rampPoiVueTransmission,
  rampRenderPoiFiche,
} from '../poi-transmission';
import {
  rampChercherAeronefPoi, rampChoisirAeronef, rampOuvrirSelecteurAeronef, rampSelecteurAeronefHtml,
  rampSelecteurAeronefLignes,
} from '../poi-aeronef';
import {
  rampEnregistrerPiece, rampOuvrirPiece, rampPoiPieces, rampPoiPiecesModifiables,
  rampRechargerPieces, rampSupprimerPiece,
} from '../poi-pieces';
import {
  rampConfirmerRenvoi, rampConfirmerValidation, rampEnregistrerPoi, rampPoiAjouterInspecteur,
  rampPoiEquipe, rampPoiRedessinerEquipe, rampPoiRetirerInspecteur, rampRenvoyerPoi,
  rampSoumettrePoi, rampSupprimerPoi, rampValiderPoi, rampVoirInspectionDuPoi,
} from '../poi-actions';

// La coquille les lit sur `window` : elle aiguille l'écran, et le charge
// (n° 5.f.150).
declare global {
  interface Window {
    rampChargerPoi?: typeof rampChargerPoi;
    rampRenderPoi?: typeof rampRenderPoi;
  }
}

Object.assign(window, {
  RAMP_POI_VIDE, rampChargerPoi, rampPoiCtx, rampRenderPoi, rampPoiLignes, rampAjouterInspection,
  rampCartesPoi, rampPoiFiltrer, rampPoiFiltrerAvec, rampPoiFacette, rampPoiSetFiltre,
  rampPoiChercher, rampPoiReset, rampPoiRedessiner, rampNouveauPoi, rampOuvrirPoi, rampFermerPoi,
  rampPoiFige, rampPoiChamp, rampPoiMeta, rampPoiControle, rampPoiRemarque, rampPoiBasculerEcart,
  rampPoiEcart, rampPoiBasculerGroupe, rampPoiToutDeplier, rampPoiItems, rampPoiEntete,
  rampRenderPoiFiche, rampEnregistrerPoi, rampValiderPoi, rampSupprimerPoi, rampVoirInspectionDuPoi,
  rampPoiChampOuvert, rampPoiRedessinerEntete, rampPoiAjuster, rampPoiPieces,
  rampPoiPiecesModifiables, rampOuvrirPiece, rampEnregistrerPiece, rampSupprimerPiece,
  rampRechargerPieces, RAMP_POI_ETAPES, rampPoiEtape, rampPoiFil, rampPoiActions, rampPoiEtapeInfo,
  rampSoumettrePoi, rampRenvoyerPoi, rampOuvrirSelecteurAeronef, rampChercherAeronefPoi,
  rampChoisirAeronef, rampSelecteurAeronefHtml, rampSelecteurAeronefLignes, rampPoiRangAtteint,
  rampPoiDate, rampPoiMotifRenvoi, rampConfirmerValidation, rampPoiVoletOuvert,
  rampPoiBasculerVolet, rampPoiVoletEntete, RAMP_POI_CIBLES_ENVOI, rampPoiCommunicationRequise,
  rampPoiAutorite, rampPoiLettre, rampPoiObjet, rampPoiEnvoiHtml, rampPoiReinitialiserLettre,
  rampEnvoyerCommunication, rampConfirmerRenvoi, rampPoiQuand, rampPoiCibles, rampPoiLibelleCible,
  rampPoiCommentaires, rampPoiVersionCourante, rampPoiPeutCommenter, rampPoiBasculerCommentaires,
  rampPoiBasculerVersion, rampPoiAjouterCommentaire, rampPoiRetirerCommentaire,
  rampPoiCommentaireChamp, rampPoiRedessinerCommentaires, rampEnregistrerCommentaires,
  rampPoiClasseAutomatique, rampPoiEquipe, rampPoiAjouterInspecteur, rampPoiRetirerInspecteur,
  rampPoiRedessinerEquipe, rampVoletPoi, rampPoiVue, rampPoiVoirEtape, rampPoiBande,
  rampPoiVueSaisie, rampPoiVueValidation, rampPoiVueTransmission, rampPoiItem,
  rampPoiRedessinerItems,
});
