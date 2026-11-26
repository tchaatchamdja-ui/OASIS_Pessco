// OASIS — « Exécution de la Surveillance » (SURV) : « Mes utilisateurs »,
// publié en globales (ADR-003, 5.c — n° 5.f.155).
//
// Il se construit vers `public/modules/execution/app/exec-utilisateurs.js`,
// sous le nom que la page portait déjà, et se charge au même rang.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execRenderMesUtilisateurs`, `execLoadMesUtilisateurs` | **oui**, `function` | `exec-app.js` (`execRenderPage`) |
// | `execRenderMesUsersTable` | **oui**, `function` | l'`oninput` de la recherche, par `_pesSearchInput` |
// | `execOpenMesUserModal`, `execToggleMesUser`, `execSaveMesUser`, `execResetMesUserPw`, `execRevealMesUserPassword`, `execDoRevealMesUserPassword` | **oui**, `function` | les `onclick` de ce fichier, et les suites |
// | `_mesUtilisateursCache`, `_mesRolesCache`, `_mesDroitsCache` | non : des `let`, globales lexicales | personne hors de ce fichier — ils restent dans le module |
//
// Les neuf fonctions sont posées. Aucun autre fichier de SURV ne les déclare
// (mesuré) ; sans cela, la pose sur `window` serait masquée.
import {
  execDoRevealMesUserPassword, execLoadMesUtilisateurs, execOpenMesUserModal, execRenderMesUsersTable,
  execRenderMesUtilisateurs, execResetMesUserPw, execRevealMesUserPassword, execSaveMesUser, execToggleMesUser,
} from '../utilisateurs';

declare global {
  interface Window {
    execRenderMesUtilisateurs?: typeof execRenderMesUtilisateurs;
    execLoadMesUtilisateurs?: typeof execLoadMesUtilisateurs;
    execRenderMesUsersTable?: typeof execRenderMesUsersTable;
    execOpenMesUserModal?: typeof execOpenMesUserModal;
    execToggleMesUser?: typeof execToggleMesUser;
    execSaveMesUser?: typeof execSaveMesUser;
    execResetMesUserPw?: typeof execResetMesUserPw;
    execRevealMesUserPassword?: typeof execRevealMesUserPassword;
    execDoRevealMesUserPassword?: typeof execDoRevealMesUserPassword;
  }
}

window.execRenderMesUtilisateurs = execRenderMesUtilisateurs;
window.execLoadMesUtilisateurs = execLoadMesUtilisateurs;
window.execRenderMesUsersTable = execRenderMesUsersTable;
window.execOpenMesUserModal = execOpenMesUserModal;
window.execToggleMesUser = execToggleMesUser;
window.execSaveMesUser = execSaveMesUser;
window.execResetMesUserPw = execResetMesUserPw;
window.execRevealMesUserPassword = execRevealMesUserPassword;
window.execDoRevealMesUserPassword = execDoRevealMesUserPassword;
