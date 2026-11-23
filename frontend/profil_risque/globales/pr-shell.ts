// OASIS — « Profils de Risque » (PR) : la coquille, publiée pour la page
// (ADR-003, 5.c — n° 5.f.136). Le neuvième sas, et le dernier fichier de PR.
//
// Il se construit vers `public/modules/profil_risque/app/pr-shell.js`, à la
// position de l'ancien : après les utilitaires, avant le tableau de bord. Il
// pose l'état de l'écran — `window.APP_STATE` — au chargement, comme l'ancien
// le posait en tête de fichier.
//
// ── La surface, mesurée et non supposée ──
//
// `pr-shell.js` portait vingt-sept noms au premier niveau.
//
// | Noms | Étaient-ils sur `window` ? | Lus par |
// |---|---|---|
// | `APP_STATE`, `initProfilRisqueModule` | **oui** — posés à la main | la page, les paquets, les épreuves |
// | les vingt-deux `function` | **oui** — une `function` de premier niveau l'est | le balisage, la page, les paquets |
// | `MODULE_API`, `NAV_CONFIG`, `PR_PRIV_VALIDE`, `PR_PRIV_CONTRIB` | **non** — `const` lexicales | les paquets convertis (désormais par import), les épreuves (`MODULE_API`, par son nom dans la page) |
//
// Les vingt-sept sont posés : ils étaient atteignables par leur nom, et
// retirer un nom n'est pas l'objet d'une conversion — la règle de PR depuis
// `PR_VUE_REGIONALE` (n° 5.f.129). Les quatre `const` passent donc de la
// portée lexicale à `window` : c'est la différence déclarée.
//
// La frontière de la cohabitation (`restant.d.ts`) disparaît avec ce fichier :
// plus rien de PR n'est en JavaScript. Les types de l'état vivent dans
// `etat.ts`, les déclarations de `window` ici.
//
// ── La façade retirée (n° 5.f.137) ──
//
// Neuf noms ne sont plus posés : personne ne les lit sur `window` — ni un
// gestionnaire en ligne, ni un autre paquet, ni la page, ni le portail, ni le
// socle. Le sas ne pose plus que les dix-huit qu'on y lit. `MODULE_API` reste :
// les épreuves le lisent sur la page, par son nom. Les noms retirés :
// `NAV_CONFIG`, `PR_PRIV_VALIDE`, `PR_PRIV_CONTRIB`, `prMeilleurPriv`,
// `prPrivilegeLabel`, `getM1Role`, `isM1Admin`, `initProfilRisqueModule`,
// `updateNavUI`.
import { MODULE_API } from '../adresse';
import { etatInitial } from '../etat';
import { prCanValidate, prPrivilegeOn } from '../droits';
import {
  loadAllData, navigateTo, renderApp, renderPage, setLang, setTheme, toggleMobileSidebar, toggleSidebar,
} from '../coquille';
import {
  closeModal, closeSlicer, expandCollapseAll, openSlicer, showModal, toggleAccordion,
} from '../fenetres';

declare global {
  interface Window {
    MODULE_API?: typeof MODULE_API;
    prPrivilegeOn?: typeof prPrivilegeOn;
    prCanValidate?: typeof prCanValidate;
    loadAllData?: typeof loadAllData;
    navigateTo?: typeof navigateTo;
    setTheme?: typeof setTheme;
    setLang?: typeof setLang;
    // `toggleSidebar` : déjà déclaré par le portail (`portail/demarrage.ts`), de
    // même forme — `Window` est une seule interface pour tout le projet.
    toggleMobileSidebar?: typeof toggleMobileSidebar;
    renderApp?: typeof renderApp;
    renderPage?: typeof renderPage;
    showModal?: typeof showModal;
    closeModal?: typeof closeModal;
    openSlicer?: typeof openSlicer;
    closeSlicer?: typeof closeSlicer;
    toggleAccordion?: typeof toggleAccordion;
    expandCollapseAll?: typeof expandCollapseAll;
  }
}

// ── Global State ──
window.APP_STATE = etatInitial();

window.MODULE_API = MODULE_API;
window.prPrivilegeOn = prPrivilegeOn;
window.prCanValidate = prCanValidate;
window.loadAllData = loadAllData;
window.navigateTo = navigateTo;
window.setTheme = setTheme;
window.setLang = setLang;
window.toggleSidebar = toggleSidebar;
window.toggleMobileSidebar = toggleMobileSidebar;
window.renderApp = renderApp;
window.renderPage = renderPage;
window.showModal = showModal;
window.closeModal = closeModal;
window.openSlicer = openSlicer;
window.closeSlicer = closeSlicer;
window.toggleAccordion = toggleAccordion;
window.expandCollapseAll = expandCollapseAll;
