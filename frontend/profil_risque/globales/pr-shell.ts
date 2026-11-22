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
import { MODULE_API } from '../adresse';
import { NAV_CONFIG } from '../navigation';
import { etatInitial } from '../etat';
import {
  getM1Role, isM1Admin, PR_PRIV_CONTRIB, PR_PRIV_VALIDE, prCanValidate, prMeilleurPriv, prPrivilegeLabel, prPrivilegeOn,
} from '../droits';
import {
  initProfilRisqueModule, loadAllData, navigateTo, renderApp, renderPage, setLang, setTheme, toggleMobileSidebar,
  toggleSidebar, updateNavUI,
} from '../coquille';
import {
  closeModal, closeSlicer, expandCollapseAll, openSlicer, showModal, toggleAccordion,
} from '../fenetres';

declare global {
  interface Window {
    MODULE_API?: typeof MODULE_API;
    NAV_CONFIG?: typeof NAV_CONFIG;
    PR_PRIV_VALIDE?: typeof PR_PRIV_VALIDE;
    PR_PRIV_CONTRIB?: typeof PR_PRIV_CONTRIB;
    prPrivilegeOn?: typeof prPrivilegeOn;
    prMeilleurPriv?: typeof prMeilleurPriv;
    prCanValidate?: typeof prCanValidate;
    prPrivilegeLabel?: typeof prPrivilegeLabel;
    getM1Role?: typeof getM1Role;
    isM1Admin?: typeof isM1Admin;
    initProfilRisqueModule?: typeof initProfilRisqueModule;
    loadAllData?: typeof loadAllData;
    navigateTo?: typeof navigateTo;
    updateNavUI?: typeof updateNavUI;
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
window.NAV_CONFIG = NAV_CONFIG;
window.PR_PRIV_VALIDE = PR_PRIV_VALIDE;
window.PR_PRIV_CONTRIB = PR_PRIV_CONTRIB;
window.prPrivilegeOn = prPrivilegeOn;
window.prMeilleurPriv = prMeilleurPriv;
window.prCanValidate = prCanValidate;
window.prPrivilegeLabel = prPrivilegeLabel;
window.getM1Role = getM1Role;
window.isM1Admin = isM1Admin;
window.initProfilRisqueModule = initProfilRisqueModule;
window.loadAllData = loadAllData;
window.navigateTo = navigateTo;
window.updateNavUI = updateNavUI;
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
