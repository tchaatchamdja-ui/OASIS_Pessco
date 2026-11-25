// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le sas de la
// coquille — l'état, les filtres, la navigation, les quatre premiers écrans,
// l'aperçu d'un rapport, les volets et la modale (ADR-003, 5.c — n° 5.f.150).
//
// Remplace `ramp-app.js` et `ramp-apercu.js`, deux scripts classiques chargés
// l'un après l'autre et qui partageaient la même portée. Leur liste commune, en
// fin du second, nommait cent trois noms ; trois `function` lui échappaient et
// étaient publiées quand même — toute `function` du premier niveau d'un script
// classique l'est : `rampChercherMaintenant`, `rampMemoriserDefilement` et
// `rampPiedVolet`. Et une `const` hors de la liste se lisait ailleurs par son
// nom nu, ce qu'une `const` d'un script classique permet et celle d'un paquet
// non : `rampVuePrestataire`, que `partage.ts` relaie. Le sas pose les cent sept.
//
// | Lu par | Noms |
// |---|---|
// | `partage.ts`, par leur nom nu | `RAMP_STATE`, `RAMP_API`, `RAMP_ICONS`, `RAMP_MOIS`, `RAMP_MOIS_COURT`, `_rAttr`, `_rArg`, `_rNorm`, `rampDate`, `rampFamille`, `rampBadgeCat`, `rampRole`, `rampEstAdmin`, `rampEstRegional`, `rampPeutContribuer`, `rampPeutImporter`, `rampVuePrestataire` |
// | `partage.ts`, sur `window` à l'appel | `rampApi`, `_rEsc`, `rampRenderPage`, `rampNavigateTo`, `rampLoadData`, `rampRecharger`, `rampFiltrer`, `rampAfficherSlider`, `rampAfficherModal`… |
// | la page, au démarrage | `RAMP_STATE`, `rampLoadData`, `rampRenderApp`, `rampNavigateTo` |
// | les gabarits, dans leurs `onclick` | la plupart des autres |
//
// Les six autres `const` (`RAMP_NAV_PRESTATAIRE`, `RAMP_FILTRES_COMMUNS`,
// `rampMemePays`…) n'étaient pas sur `window`, et n'y sont pas.
//
// L'état est **un seul objet** : il naît ici, et les autres paquets le lisent
// sur `window`, jamais par un import — un import en ferait une copie par paquet.
import {
  RAMP_API, RAMP_STATE,
} from '../app-etat';
import {
  _rArg, _rAttr, _rEsc, _rNorm, RAMP_GROUPES_PAR_LETTRE, RAMP_ICONS, RAMP_MOIS, RAMP_MOIS_COURT,
  RAMP_NAV, rampApi, rampDate, rampEstAdmin, rampEstClos, rampEstRegional, rampFamille,
  rampGroupeDeLItem, rampISO, rampLibelleItem, rampLoadData, rampParseDate, rampPeutContribuer,
  rampPeutImporter, rampPonderations, rampRecharger, rampRole, rampVuePrestataire, rampVueRegionale,
} from '../app-socle';
import {
  RAMP_FACETTES, RAMP_UEMOA, rampAnnees, rampBarrePays, rampBasculerPaysUemoa, rampFacette,
  rampFiltrer, rampFiltrerAvec, rampNomPaysData, rampResetFiltres, rampSetFiltre,
  rampTrimestresRetenus, rampValeurs, rampViderPaysUemoa,
} from '../app-filtres';
import {
  RAMP_RECHERCHE_ECARTS, RAMP_RECHERCHE_INSPECTIONS, rampBarreFiltres, rampBasculerTrimestre,
  rampBasculerTrimestres, rampChercher, rampChercherMaintenant, rampFermerRechercheSiVide,
  rampListeTrimestres, rampOuvrirRecherche, rampRechercheRonde, rampViderRecherche,
  rampViderTrimestres,
} from '../app-recherche';
import {
  rampAppliquerTri, rampConserverModale, rampCorpsDeLaPage, rampMemoriserDefilement,
  rampMesurerEntete, rampMesurerPied, rampNavigateTo, rampRafraichir, rampRemonter, rampRenderApp,
  rampRenderPage, rampSaisiesEnCours, rampSetLang, rampSetTheme, rampTh, rampToggleSidebar,
  rampTrier, rampVueCourante,
} from '../app-coquille';
import {
  rampRenderDashboard,
} from '../app-tableau';
import {
  RAMP_COULEURS_CAT, rampAnneauCategories, rampBasculerCategorie, rampBasculerInspection,
  rampCartesEcarts, rampCartesInspections, rampEcartsDeLInspection, rampLignesInspections,
  rampResumeHtml,
} from '../app-inspections';
import {
  rampBadgeCat, rampBasculerEcart, rampLignesEcarts, rampRenderEcarts, rampRenderEtats,
  rampRenderInspections, rampRenderPageEcarts, rampSupprimerInspection,
} from '../app-ecarts';
import {
  RAMP_POI_CLASSES, rampFermerApercu, rampImprimerRapport, rampOuvrirApercu, rampRenderApercu,
} from '../apercu';
import {
  rampAfficherModal, rampAfficherSlider, rampChargerCorrespondancesAeronefs, rampExporterEcarts,
  rampExporterInspections, rampFermerModal, rampFermerSlider, rampOuvrirImportation,
  rampOuvrirStatistiques, rampPiedVolet,
} from '../volets';

Object.assign(window, {
  RAMP_STATE, RAMP_API, RAMP_ICONS, RAMP_NAV, RAMP_MOIS, RAMP_MOIS_COURT, RAMP_GROUPES_PAR_LETTRE,
  rampApi, _rEsc, _rAttr, _rNorm, rampLoadData, rampRecharger, rampRenderApp, rampRenderPage,
  rampNavigateTo, rampToggleSidebar, rampSetTheme, rampSetLang, rampRafraichir, rampConserverModale,
  rampSaisiesEnCours, rampParseDate, rampDate, rampISO, rampFamille, rampPonderations,
  rampLibelleItem, rampGroupeDeLItem, rampEstClos, _rArg, rampBasculerEcart, rampBasculerInspection,
  rampEcartsDeLInspection, rampMesurerEntete, rampMesurerPied, rampRemonter, rampVueCourante,
  rampCorpsDeLaPage, rampRole, rampEstAdmin, rampEstRegional, rampPeutContribuer, rampPeutImporter,
  rampFiltrer, rampSetFiltre, rampResetFiltres, rampChercher, rampBarreFiltres, rampAnnees,
  rampValeurs, rampTrier, rampAppliquerTri, rampTh, rampBadgeCat, rampResumeHtml,
  rampRenderDashboard, rampRenderEtats, rampRenderPageEcarts, rampOuvrirImportation,
  rampCartesInspections, rampCartesEcarts, rampAnneauCategories, RAMP_COULEURS_CAT,
  rampBasculerCategorie, rampRechercheRonde, RAMP_RECHERCHE_ECARTS, RAMP_RECHERCHE_INSPECTIONS,
  rampOuvrirRecherche, rampFermerRechercheSiVide, rampViderRecherche, RAMP_POI_CLASSES,
  rampImprimerRapport, rampChargerCorrespondancesAeronefs, rampFiltrerAvec, rampFacette,
  RAMP_FACETTES, rampTrimestresRetenus, rampListeTrimestres, rampBasculerTrimestres,
  rampBasculerTrimestre, rampViderTrimestres, RAMP_UEMOA, rampBarrePays, rampVueRegionale,
  rampBasculerPaysUemoa, rampViderPaysUemoa, rampNomPaysData, rampRenderInspections,
  rampRenderEcarts, rampLignesInspections, rampLignesEcarts, rampSupprimerInspection,
  rampOuvrirApercu, rampFermerApercu, rampRenderApercu, rampExporterInspections, rampExporterEcarts,
  rampAfficherSlider, rampFermerSlider, rampAfficherModal, rampFermerModal, rampOuvrirStatistiques,
  rampChercherMaintenant, rampMemoriserDefilement, rampPiedVolet, rampVuePrestataire,
});
