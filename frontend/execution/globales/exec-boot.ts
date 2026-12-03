// OASIS — « Exécution de la Surveillance » (SURV) : le pont de compatibilité
// PESSCO, publié en globales (ADR-003, 5.c — n° 5.f.173).
//
// Il se construit vers `public/modules/execution/app/exec-boot.js`, sous le
// nom que la page portait déjà, et se charge au même rang : après le socle,
// avant les libellés et la coquille du module.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `api` | **oui**, `function` | tout le module, par `partage.ts`, `partage-constatations.ts` et la coquille ; les suites |
// | `shellShowModal`, `shellCloseModal`, `shellShowToast` | **oui**, `function` | `partage.ts` ; l'`onclick` de la fenêtre (`shellCloseModal`) ; les suites |
// | `execClesDePortee`, `execDeposerPiece` | **oui**, `function` | `partage.ts` |
// | `execRoute` | **oui**, `function` | personne hors de ce fichier (mesuré) — posé : retirer un nom n'est pas l'objet d'une conversion |
// | `EXEC_ROUTES_SOCLE`, `EXEC_PREFIXE_CRUD`, `SHELL_ICONS` | **non** : des `const`, globales lexicales | personne hors de ce fichier (mesuré) — ils deviennent locaux |
//
// Aucun de ces noms n'est remplacé ni enveloppé sur cette page (mesuré,
// suites comprises) : les appels internes vont droit à la fonction. Le socle
// pose un autre `api` sur les pages qui chargent `oasis-utils.js` ; celle-ci
// ne le charge pas.
//
// ── Ce qui se lit sur la page, au moment de l'appel ──
//
// `te` (le sas `exec-i18n`, chargé après celui-ci), `EXEC_MODULE_API` (le sas
// `exec-app`), `oasisSessionPerdue` et `oasisMessageErreur` (le socle), comme
// l'ancien les lisait par leur nom nu.
import {
  api, execClesDePortee, execDeposerPiece, execRoute, shellCloseModal, shellShowModal, shellShowToast,
} from '../boot';

declare global {
  interface Window {
    execRoute?: typeof execRoute;
  }
}

window.execRoute = execRoute;
window.api = api;
window.execDeposerPiece = execDeposerPiece;
window.execClesDePortee = execClesDePortee;
window.shellShowModal = shellShowModal;
window.shellCloseModal = shellCloseModal;
window.shellShowToast = shellShowToast;
