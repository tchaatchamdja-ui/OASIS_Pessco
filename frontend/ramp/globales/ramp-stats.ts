// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les écrans
// « Statistiques » et « Importation », publiés en globales (ADR-003, 5.c —
// n° 5.f.147).
//
// Le huitième sas de RAMP. Il se construit vers
// `public/modules/ramp/app/ramp-stats.js`, sous le nom que la page portait
// déjà, et se charge au même rang. Il réunit les cinq parts de l'ancien
// fichier : `stats.ts` (la situation générale et les répartitions),
// `stats-temps.ts` (la répartition dans le temps), `stats-generateur.ts` (le
// générateur de tables), `stats-page.ts` (la page, son export, le
// téléchargement d'un classeur), `importation.ts` (l'écran d'importation).
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `rampRenderStatistiques` | **oui** | `ramp-apercu.js` (le volet des statistiques), la page (sa liste de réparation) |
// | `rampRenderImportation` | **oui** | `ramp-apercu.js` (le volet d'importation) |
// | `rampTelecharger` | **oui** | `ramp-apercu.js` (les exports des inspections et des écarts), `ramp-parametres.js` (ceux des contacts et des paramètres) |
// | les gestes des deux écrans et du générateur (`rampBasculerBloc`, `rampPasTemps`, `rampGenAjouter`, `rampConfirmerImport`…) | **oui** | le HTML (`onclick`, `onchange`, `ondragstart`, `ondrop`…), `ramp-gestes` |
// | les onze `const` (`RAMP_BLOCS`, `RAMP_PALETTE_STATS`, `RAMP_GRANULARITES`, `rampPasCourant`, `rampChampTable`, `RAMP_FAMILLES_TABLE`, `RAMP_GEN_FILTRES`, `RAMP_GEN_FILTRES_ECART`, `RAMP_GEN_ZONES`, `RAMP_GEN_TOTAUX`, `rampGenTotaux`) | **oui**, par `Object.assign` | personne hors de ce fichier |
//
// L'`Object.assign` de l'ancien nommait ses soixante-dix noms, ses
// cinquante-neuf `function` et ses onze `const` : il n'y en a aucun de plus
// à poser, contrairement au n° 5.f.146. Les soixante-dix le sont, dans l'ordre
// de l'ancien. Le retrait de la façade viendra après la conversion, comme pour
// PLAN, CARE et PR.
import {
  RAMP_BLOCS, RAMP_PALETTE_STATS, rampAnneauStats, rampBarresCollees, rampBarresEtats,
  rampBasculerBloc, rampBasculerEtatGraphe, rampBasculerLigne, rampBasculerPartAnneau,
  rampSerieEtats, rampSerieEtatsBoutons, rampSituation, rampStatsAeronefMode,
} from '../stats';
import {
  RAMP_GRANULARITES, rampAnneeTemps, rampAnneeTempsBoutons, rampAnnuelPeriodes, rampBarresTemps,
  rampBasculerPeriode, rampChoisirAnneeTemps, rampCinqDernieresAnnees, rampGranulariteBoutons,
  rampMenuTemps, rampPasCourant, rampPasTemps, rampPeriodeDe, rampPeriodesDisponibles,
  rampSerieTemps, rampSerieTempsBoutons, rampViderPeriodes,
} from '../stats-temps';
import {
  RAMP_FAMILLES_TABLE, RAMP_GEN_FILTRES, RAMP_GEN_FILTRES_ECART, RAMP_GEN_TOTAUX, RAMP_GEN_ZONES,
  rampChampEnConflit, rampChampTable, rampFamillesCompatibles, rampGenAjouter, rampGenBarreFiltres,
  rampGenDefilements, rampGenDragStart, rampGenDrop, rampGenExporter, rampGenFiltre,
  rampGenFiltresReset, rampGenMode, rampGenOrdreDebut, rampGenOrdreDepose, rampGenRestaurer,
  rampGenRetirer, rampGenRole, rampGenTotal, rampGenTotaux, rampGenTotauxCases, rampGenVider,
  rampOuvrirGenerateur, rampTelechargerTable, rampVoletGenerateur,
} from '../stats-generateur';
import {
  rampEnregistrerFichier, rampExporterSituation, rampRenderStatistiques, rampTelecharger,
} from '../stats-page';
import {
  rampAnalyserClasseur, rampAnnulerImport, rampCartesImport, rampConfirmerImport,
  rampRenderImportation, rampRetirerLigneImport, rampTelechargerModele,
} from '../importation';

declare global {
  interface Window {
    RAMP_BLOCS?: typeof RAMP_BLOCS;
    rampBasculerBloc?: typeof rampBasculerBloc;
    rampBasculerLigne?: typeof rampBasculerLigne;
    rampSituation?: typeof rampSituation;
    rampRenderStatistiques?: typeof rampRenderStatistiques;
    rampAnneauStats?: typeof rampAnneauStats;
    rampBasculerPartAnneau?: typeof rampBasculerPartAnneau;
    rampBarresCollees?: typeof rampBarresCollees;
    rampStatsAeronefMode?: typeof rampStatsAeronefMode;
    RAMP_PALETTE_STATS?: typeof RAMP_PALETTE_STATS;
    rampBarresEtats?: typeof rampBarresEtats;
    rampBasculerEtatGraphe?: typeof rampBasculerEtatGraphe;
    rampSerieEtats?: typeof rampSerieEtats;
    rampSerieEtatsBoutons?: typeof rampSerieEtatsBoutons;
    RAMP_GRANULARITES?: typeof RAMP_GRANULARITES;
    rampPeriodeDe?: typeof rampPeriodeDe;
    rampPeriodesDisponibles?: typeof rampPeriodesDisponibles;
    rampPasCourant?: typeof rampPasCourant;
    rampSerieTempsBoutons?: typeof rampSerieTempsBoutons;
    rampGranulariteBoutons?: typeof rampGranulariteBoutons;
    rampBarresTemps?: typeof rampBarresTemps;
    rampSerieTemps?: typeof rampSerieTemps;
    rampPasTemps?: typeof rampPasTemps;
    rampMenuTemps?: typeof rampMenuTemps;
    rampBasculerPeriode?: typeof rampBasculerPeriode;
    rampViderPeriodes?: typeof rampViderPeriodes;
    rampAnneeTemps?: typeof rampAnneeTemps;
    rampChoisirAnneeTemps?: typeof rampChoisirAnneeTemps;
    rampAnneeTempsBoutons?: typeof rampAnneeTempsBoutons;
    rampAnnuelPeriodes?: typeof rampAnnuelPeriodes;
    rampCinqDernieresAnnees?: typeof rampCinqDernieresAnnees;
    rampOuvrirGenerateur?: typeof rampOuvrirGenerateur;
    rampVoletGenerateur?: typeof rampVoletGenerateur;
    rampChampTable?: typeof rampChampTable;
    rampChampEnConflit?: typeof rampChampEnConflit;
    rampFamillesCompatibles?: typeof rampFamillesCompatibles;
    rampGenDragStart?: typeof rampGenDragStart;
    rampGenDrop?: typeof rampGenDrop;
    rampGenAjouter?: typeof rampGenAjouter;
    rampGenRetirer?: typeof rampGenRetirer;
    rampGenMode?: typeof rampGenMode;
    rampGenRole?: typeof rampGenRole;
    rampGenVider?: typeof rampGenVider;
    rampGenExporter?: typeof rampGenExporter;
    RAMP_FAMILLES_TABLE?: typeof RAMP_FAMILLES_TABLE;
    rampGenBarreFiltres?: typeof rampGenBarreFiltres;
    rampGenFiltre?: typeof rampGenFiltre;
    rampGenFiltresReset?: typeof rampGenFiltresReset;
    rampGenDefilements?: typeof rampGenDefilements;
    rampGenRestaurer?: typeof rampGenRestaurer;
    RAMP_GEN_ZONES?: typeof RAMP_GEN_ZONES;
    RAMP_GEN_TOTAUX?: typeof RAMP_GEN_TOTAUX;
    rampGenTotaux?: typeof rampGenTotaux;
    rampGenTotauxCases?: typeof rampGenTotauxCases;
    rampGenTotal?: typeof rampGenTotal;
    rampGenOrdreDebut?: typeof rampGenOrdreDebut;
    rampGenOrdreDepose?: typeof rampGenOrdreDepose;
    RAMP_GEN_FILTRES?: typeof RAMP_GEN_FILTRES;
    RAMP_GEN_FILTRES_ECART?: typeof RAMP_GEN_FILTRES_ECART;
    rampTelechargerTable?: typeof rampTelechargerTable;
    rampEnregistrerFichier?: typeof rampEnregistrerFichier;
    rampExporterSituation?: typeof rampExporterSituation;
    rampTelecharger?: typeof rampTelecharger;
    rampRenderImportation?: typeof rampRenderImportation;
    rampCartesImport?: typeof rampCartesImport;
    rampAnalyserClasseur?: typeof rampAnalyserClasseur;
    rampRetirerLigneImport?: typeof rampRetirerLigneImport;
    rampAnnulerImport?: typeof rampAnnulerImport;
    rampConfirmerImport?: typeof rampConfirmerImport;
    rampTelechargerModele?: typeof rampTelechargerModele;
  }
}

Object.assign(window, {
  RAMP_BLOCS, rampBasculerBloc, rampBasculerLigne, rampSituation, rampRenderStatistiques,
  rampAnneauStats, rampBasculerPartAnneau, rampBarresCollees, rampStatsAeronefMode,
  RAMP_PALETTE_STATS, rampBarresEtats, rampBasculerEtatGraphe, rampSerieEtats,
  rampSerieEtatsBoutons, RAMP_GRANULARITES, rampPeriodeDe, rampPeriodesDisponibles, rampPasCourant,
  rampSerieTempsBoutons, rampGranulariteBoutons, rampBarresTemps, rampSerieTemps, rampPasTemps,
  rampMenuTemps, rampBasculerPeriode, rampViderPeriodes, rampAnneeTemps, rampChoisirAnneeTemps,
  rampAnneeTempsBoutons, rampAnnuelPeriodes, rampCinqDernieresAnnees, rampOuvrirGenerateur,
  rampVoletGenerateur, rampChampTable, rampChampEnConflit, rampFamillesCompatibles,
  rampGenDragStart, rampGenDrop, rampGenAjouter, rampGenRetirer, rampGenMode, rampGenRole,
  rampGenVider, rampGenExporter, RAMP_FAMILLES_TABLE, rampGenBarreFiltres, rampGenFiltre,
  rampGenFiltresReset, rampGenDefilements, rampGenRestaurer, RAMP_GEN_ZONES, RAMP_GEN_TOTAUX,
  rampGenTotaux, rampGenTotauxCases, rampGenTotal, rampGenOrdreDebut, rampGenOrdreDepose,
  RAMP_GEN_FILTRES, RAMP_GEN_FILTRES_ECART, rampTelechargerTable, rampEnregistrerFichier,
  rampExporterSituation, rampTelecharger, rampRenderImportation, rampCartesImport,
  rampAnalyserClasseur, rampRetirerLigneImport, rampAnnulerImport, rampConfirmerImport,
  rampTelechargerModele,
});
