// OASIS — « Profils de Risque » (PR) : les profils de risque — courants,
// archivés, détaillés et individuels — et l'écran des statistiques, publiés en
// globales (ADR-003, 5.c — n° 5.f.134).
//
// Le septième sas de PR, un seul pour les six parties de `pr-profils.js`. Il se
// construit vers `public/modules/profil_risque/app/pr-profils.js`, à la
// position de l'ancien : après le tableau de bord, qui lit
// `renderStatistiques` au moment du rendu, et avant les évaluations.
//
// ── La surface, mesurée et non supposée ──
//
// | Nom | Était-il sur `window` ? | Lu par |
// |---|---|---|
// | `renderProfils` | **oui** — `function` | `pr-shell.js`, l'aiguillage |
// | `renderStatistiques` | **oui** — `function` | le paquet du tableau de bord |
// | `printPage` | **oui** — `function` | le balisage de quatre paquets, en gestionnaires en ligne |
// | `setTauxBarSelection`, `setSABarSelection`, `openIndividualIndicator`, `openIndividualGroup`, `setVueApercu`, `ouvrirProfilPrestataire`, `retourVuePrestataires` | **oui** — `function` | le balisage de ce fichier, en gestionnaires en ligne |
// | `APERCU_VUES`, `APERCU_AXES` | **non** — `const` lexicales | ce fichier seul |
// | les douze autres | **oui** — `function` | ce fichier seul |
//
// Les vingt-quatre sont posés : retirer un nom n'est pas l'objet d'une
// conversion. Aucun autre fichier de PR ne les déclare — mesuré.
//
// ── La façade retirée (n° 5.f.137) ──
//
// Quatorze noms ne sont plus posés : personne ne les lit sur `window` — ni un
// gestionnaire en ligne, ni un autre paquet, ni la page, ni le portail, ni le
// socle. Le sas ne pose plus que les dix qu'on y lit. Les noms retirés :
// `APERCU_VUES`, `APERCU_AXES`, `prVueApercu`, `renderApercuProfils`,
// `renderProfilIndividuel`, `prSeuils`, `prTauxColor`, `prMakeGauge`,
// `_prStatsPortee`, `_prStatsTendancesHtml`, `_prStatsRisquesHtml`,
// `_prStatsSousActivites`, `_prStatsIndicateursHtml`, `_prStatsTauxHtml`.
import {
  renderProfils, setSABarSelection, setTauxBarSelection,
} from '../profils';
import {
  openIndividualGroup, openIndividualIndicator,
} from '../profils-indicateur';
import { ouvrirProfilPrestataire, retourVuePrestataires, setVueApercu } from '../profils-apercu';
import { printPage, renderStatistiques } from '../statistiques-indicateurs';

declare global {
  interface Window {
    renderProfils?: typeof renderProfils;
    setTauxBarSelection?: typeof setTauxBarSelection;
    setSABarSelection?: typeof setSABarSelection;
    openIndividualIndicator?: typeof openIndividualIndicator;
    openIndividualGroup?: typeof openIndividualGroup;
    setVueApercu?: typeof setVueApercu;
    ouvrirProfilPrestataire?: typeof ouvrirProfilPrestataire;
    retourVuePrestataires?: typeof retourVuePrestataires;
    renderStatistiques?: typeof renderStatistiques;
    printPage?: typeof printPage;
  }
}

window.renderProfils = renderProfils;
window.setTauxBarSelection = setTauxBarSelection;
window.setSABarSelection = setSABarSelection;
window.openIndividualIndicator = openIndividualIndicator;
window.openIndividualGroup = openIndividualGroup;
window.setVueApercu = setVueApercu;
window.ouvrirProfilPrestataire = ouvrirProfilPrestataire;
window.retourVuePrestataires = retourVuePrestataires;
window.renderStatistiques = renderStatistiques;
window.printPage = printPage;
