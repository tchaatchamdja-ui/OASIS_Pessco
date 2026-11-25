// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les écrans
// « Dépôt », « Contacts » et « Paramètres », publiés en globales (ADR-003, 5.c —
// n° 5.f.148).
//
// Le neuvième sas de RAMP. Il se construit vers
// `public/modules/ramp/app/ramp-parametres.js`, sous le nom que la page portait
// déjà, et se charge au même rang. Il réunit les sept parts de l'ancien
// fichier : `depots.ts` (le dépôt de fichiers), `contacts.ts` (le carnet des
// correspondants), `parametres.ts` (l'écran et ses sous-menus),
// `parametres-formulaires.ts` (les formulaires d'un paramètre et d'un groupe),
// `pays.ts`, `aeroports.ts` et `aeronefs.ts` (les trois sous-menus servis par
// leur propre route).
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `rampRenderDepot`, `rampChargerDepots`, `rampRenderContacts`, `rampChargerContacts` | **oui** | `ramp-app.js` (l'aiguillage des écrans) |
// | `rampRenderParametres` | **oui** | `ramp-app.js`, la page (sa liste de réparation) |
// | `rampTaille`, `rampHorodatage` | **oui**, par `Object.assign` | `ramp-poi.js`, `ramp-poi-actions.js` et `partage.ts`, par leur nom nu |
// | les gestes des trois écrans et des sous-menus (`rampOuvrirDepot`, `rampParamOnglet`, `rampPaysUemoa`, `rampAerPage`…) | **oui** | le HTML (`onclick`, `onchange`, `oninput`), `ramp-gestes` |
// | les onze autres `const` (`RAMP_FAMILLES`, `RAMP_ONGLETS_PARAM`, `rampGroupes`, `rampExporterContacts`…) | **oui**, par `Object.assign` | le HTML pour les deux exports, personne d'autre |
// | `rampFiltresDepots`, `rampLigneContact` | **oui**, par leur déclaration : une `function` du premier niveau d'un script classique — l'`Object.assign` ne les nommait pas | personne hors de ce fichier |
// | `rampPaysFiltres`, `rampAptFiltres`, `rampAerFiltres`, `rampPeutModifierDepot`, `rampPeutTelecharger` | **non** : des `const`, que l'`Object.assign` ne nommait pas | personne hors de ce fichier |
//
// L'`Object.assign` de l'ancien nommait quatre-vingt-six noms : soixante-treize
// `function` et treize `const`. Deux `function` lui échappaient et étaient
// publiées quand même. Le sas pose les quatre-vingt-huit, dans l'ordre de
// l'ancien, les deux dernières à la fin. Les cinq `const` non nommées ne
// l'étaient pas, et ne le sont pas.
import {
  RAMP_ANNEES_DEPOT, rampChargerDepots, rampChercherDepot, rampDepotFacette, rampDepotsFiltres,
  rampEnregistrerDepot, rampFiltresDepots, rampHorodatage, rampLignesDepots, rampOuvrirDepot,
  rampRenderDepot, rampResetFiltresDepot, rampSupprimerDepot, rampTaille,
} from '../depots';
import {
  rampBasculerContact, rampChargerContacts, rampEnregistrerContact, rampExporterContacts,
  rampLigneContact, rampOuvrirContact, rampPeutGererEtat, rampRenderContacts, rampSupprimerContact,
  rampTableContacts,
} from '../contacts';
import {
  RAMP_FAMILLES, RAMP_ONGLETS_PARAM, rampBasculerBarreParam, rampChargerEcranParam,
  rampExporterParametres, rampFamilleDe, rampGroupes, rampLibelleGroupe, rampOngletParamCourant,
  rampParamOnglet, rampRenderParametres,
} from '../parametres';
import {
  rampBasculerGroupeItems, rampBasculerParam, rampEnregistrerGroupe, rampEnregistrerParam,
  rampListePaysMonde, rampOuvrirGroupe, rampOuvrirParam, rampProchainOrdreGroupe,
  rampSupprimerParam,
} from '../parametres-formulaires';
import {
  rampBasculerPays, rampChargerPays, rampEnregistrerPays, rampOuvrirPays, rampPaysChercher,
  rampPaysFiltrer, rampPaysRedessiner, rampPaysReset, rampPaysResultats, rampPaysSetFiltre,
  rampPaysUemoa, rampRenderPays, rampSupprimerPays,
} from '../pays';
import {
  rampAptBasculer, rampAptChercher, rampAptFiltrer, rampAptListes, rampAptRedessiner, rampAptReset,
  rampAptResultats, rampAptSetFiltre, rampAptStatuts, rampAptToutDeplier, rampBasculerAeroport,
  rampChargerAeroports, rampEnregistrerAeroport, rampOuvrirAeroport, rampRenderAeroports,
  rampSupprimerAeroport,
} from '../aeroports';
import {
  rampAerBasculer, rampAerChercher, rampAerListes, rampAerPage, rampAerRedessiner, rampAerReset,
  rampAerResultats, rampAerSetFiltre, rampAerToutDeplier, rampBasculerAeronef, rampChargerAeronefs,
  rampEnregistrerAeronef, rampOuvrirAeronef, rampRenderAeronefs, rampSupprimerAeronef,
} from '../aeronefs';

declare global {
  interface Window {
    rampTaille?: typeof rampTaille;
    rampHorodatage?: typeof rampHorodatage;
    rampChargerDepots?: typeof rampChargerDepots;
    rampRenderDepot?: typeof rampRenderDepot;
    rampChargerContacts?: typeof rampChargerContacts;
    rampRenderContacts?: typeof rampRenderContacts;
    rampRenderParametres?: typeof rampRenderParametres;
  }
}

Object.assign(window, {
  RAMP_FAMILLES, RAMP_ANNEES_DEPOT, rampListePaysMonde, rampDepotsFiltres, rampDepotFacette,
  rampTaille, rampHorodatage, rampRenderDepot, rampChargerDepots, rampLignesDepots,
  rampOuvrirDepot, rampChercherDepot, rampResetFiltresDepot, rampEnregistrerDepot,
  rampSupprimerDepot, rampRenderContacts, rampChargerContacts, rampTableContacts,
  rampPeutGererEtat, rampOuvrirContact, rampEnregistrerContact, rampBasculerContact,
  rampSupprimerContact, rampExporterContacts, rampRenderParametres, rampParamOnglet,
  rampBasculerBarreParam, rampFamilleDe, RAMP_ONGLETS_PARAM, rampOngletParamCourant,
  rampOuvrirParam, rampEnregistrerParam, rampBasculerParam, rampSupprimerParam, rampGroupes,
  rampLibelleGroupe, rampBasculerGroupeItems, rampOuvrirGroupe, rampEnregistrerGroupe,
  rampProchainOrdreGroupe, rampExporterParametres, rampChargerEcranParam, rampRenderPays,
  rampChargerPays, rampPaysResultats, rampPaysRedessiner, rampPaysSetFiltre, rampPaysChercher,
  rampPaysReset, rampPaysFiltrer, rampOuvrirPays, rampEnregistrerPays, rampPaysUemoa,
  rampBasculerPays, rampSupprimerPays, rampRenderAeroports, rampAptListes, rampAptResultats,
  rampAptRedessiner, rampChargerAeroports, rampAptSetFiltre, rampAptChercher, rampAptReset,
  rampAptBasculer, rampAptToutDeplier, rampAptStatuts, rampAptFiltrer, rampOuvrirAeroport,
  rampEnregistrerAeroport, rampBasculerAeroport, rampSupprimerAeroport, rampRenderAeronefs,
  rampAerListes, rampChargerAeronefs, rampAerResultats, rampAerRedessiner, rampAerSetFiltre,
  rampAerChercher, rampAerReset, rampAerPage, rampAerBasculer, rampAerToutDeplier,
  rampOuvrirAeronef, rampEnregistrerAeronef, rampBasculerAeronef, rampSupprimerAeronef,
  rampFiltresDepots, rampLigneContact,
});
