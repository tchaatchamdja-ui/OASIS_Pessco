// OASIS — « Profils de Risque » (PR) : le tableau de bord, publié en globales
// (ADR-003, 5.c — n° 5.f.131).
//
// Le quatrième sas de PR. Il se construit vers
// `public/modules/profil_risque/app/pr-dashboard.js`, à la position de
// l'ancien : après `pr-shell.js`, qui appelle `renderDashboard` à chaque rendu,
// et avant `pr-profils.js`, dont il lit `renderStatistiques` au moment du rendu
// seulement.
//
// ── La surface, mesurée et non supposée ──
//
// | Nom | Était-il sur `window` ? | Lu par |
// |---|---|---|
// | `renderDashboard` | **oui** — `function` | `pr-shell.js`, l'aiguillage |
// | `prNiveauRisque`, `prCompterRisques`, `prFinDeCycle`, `prEcheancesProches`, `_prCartesIndicateurs` | **oui** — `function` | aucun autre fichier |
// | `PR_NIVEAU_DE_CASE` | **non** — `const` lexicale | aucun autre fichier |
//
// Les sept sont posés : retirer un nom n'est pas l'objet d'une conversion.
// Aucun autre fichier de PR ne les déclare — mesuré.
//
// ── La façade retirée (n° 5.f.137) ──
//
// Six noms ne sont plus posés : personne ne les lit sur `window` — ni un
// gestionnaire en ligne, ni un autre paquet, ni la page, ni le portail, ni le
// socle. Le sas ne pose plus que celui qu'on y lit. Les noms retirés :
// `PR_NIVEAU_DE_CASE`, `prNiveauRisque`, `prCompterRisques`, `prFinDeCycle`,
// `prEcheancesProches`, `_prCartesIndicateurs`.
import { renderDashboard } from '../tableau-de-bord';

declare global {
  interface Window {
    renderDashboard?: typeof renderDashboard;
  }
}

window.renderDashboard = renderDashboard;
