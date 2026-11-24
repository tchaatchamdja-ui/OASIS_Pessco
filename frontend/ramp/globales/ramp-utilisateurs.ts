// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'écran
// « Mes Utilisateurs », publié en globales (ADR-003, 5.c — n° 5.f.144).
//
// Le cinquième sas de RAMP. Il se construit vers
// `public/modules/ramp/app/ramp-utilisateurs.js`, sous le nom que la page
// portait déjà, et se charge au même rang, après `ramp-communication.js`.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `rampRenderMesUtilisateurs` | **oui**, `function` | `ramp-app.js` (l'aiguillage), la page (sa liste de réparation) |
// | `rampPeutGererComptes` | **oui**, par `Object.assign` | `ramp-app.js` (la barre et l'aiguillage), `ramp.navigateur` |
// | `rampChercherUtilisateur`, `rampOuvrirUtilisateur`, `rampEnregistrerUtilisateur`, `rampBasculerCompte`, `rampReinitialiserMotDePasse`, `rampRevelerMotDePasse`, `rampVoirMotDePasse` | **oui**, `function` | le HTML de l'écran et de ses modales (`onclick`, `oninput`) |
// | `RAMP_MES_USERS`, `rampChargerMesUtilisateurs`, `rampLignesMesUtilisateurs` | **oui**, par `Object.assign` | personne hors de ce fichier |
// | `rampMesUtilisateursFiltres` | **oui**, par sa seule déclaration `function` — l'`Object.assign` ne la nomme pas | personne |
// | `rampLibelleRole`, `rampLibelleDroit` | non : des `const` | personne hors de ce fichier |
//
// Les treize sont posés, comme l'ancien les posait — le comparateur l'a vu pour
// le treizième, qu'aucune liste ne portait. Le retrait de la façade viendra
// après la conversion, comme pour PLAN, CARE et PR.
import {
  RAMP_MES_USERS, rampBasculerCompte, rampChargerMesUtilisateurs, rampChercherUtilisateur,
  rampEnregistrerUtilisateur, rampLignesMesUtilisateurs, rampMesUtilisateursFiltres, rampOuvrirUtilisateur, rampPeutGererComptes,
  rampReinitialiserMotDePasse, rampRenderMesUtilisateurs, rampRevelerMotDePasse, rampVoirMotDePasse,
} from '../utilisateurs';

declare global {
  interface Window {
    RAMP_MES_USERS?: typeof RAMP_MES_USERS;
    rampPeutGererComptes?: typeof rampPeutGererComptes;
    rampRenderMesUtilisateurs?: typeof rampRenderMesUtilisateurs;
    rampChargerMesUtilisateurs?: typeof rampChargerMesUtilisateurs;
    rampLignesMesUtilisateurs?: typeof rampLignesMesUtilisateurs;
    rampChercherUtilisateur?: typeof rampChercherUtilisateur;
    rampOuvrirUtilisateur?: typeof rampOuvrirUtilisateur;
    rampEnregistrerUtilisateur?: typeof rampEnregistrerUtilisateur;
    rampBasculerCompte?: typeof rampBasculerCompte;
    rampReinitialiserMotDePasse?: typeof rampReinitialiserMotDePasse;
    rampRevelerMotDePasse?: typeof rampRevelerMotDePasse;
    rampVoirMotDePasse?: typeof rampVoirMotDePasse;
    rampMesUtilisateursFiltres?: typeof rampMesUtilisateursFiltres;
  }
}

Object.assign(window, {
  RAMP_MES_USERS, rampPeutGererComptes, rampRenderMesUtilisateurs, rampChargerMesUtilisateurs,
  rampLignesMesUtilisateurs, rampChercherUtilisateur, rampOuvrirUtilisateur,
  rampEnregistrerUtilisateur, rampBasculerCompte, rampReinitialiserMotDePasse,
  rampRevelerMotDePasse, rampVoirMotDePasse,
});
// Hors de l'`Object.assign` de l'ancien, posée par sa déclaration `function`.
window.rampMesUtilisateursFiltres = rampMesUtilisateursFiltres;
