// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le retour
// d'action, publié en globale (ADR-003, 5.c — n° 5.f.141).
//
// Le deuxième sas de RAMP. Il se construit vers
// `public/modules/ramp/app/ramp-notif.js`, sous le nom que la page portait
// déjà, `js/` devenant `app/`.
//
// ── La surface, mesurée ──
//
// | Nom | Était-il sur `window` ? | Lu par |
// |---|---|---|
// | `rampToast` | **oui**, `function` du premier niveau | onze fichiers, en identifiant nu ; la page, par `window[fn]` |
//
// Aucun autre fichier de RAMP ne le déclare, mesuré.
//
// La page le lit **deux fois** : par la balise, au même rang que l'ancien,
// avant `ramp-app.js` ; et dans sa liste de réparation, qui recharge un script
// dont la fonction manque. Cette liste nommait `js/ramp-notif.js`, et c'est
// elle que le garde des listes de réparation (`taille`) tient désormais.
import { rampToast } from '../notification';

declare global {
  interface Window {
    rampToast?: typeof rampToast;
  }
}

window.rampToast = rampToast;
