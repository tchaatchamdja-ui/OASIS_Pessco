// OASIS — « Exécution de la Surveillance » (SURV) : le menu « États » — la
// situation d'ensemble des activités, leurs actions — et les onglets « Délais »
// et « Autres paramètres » des paramètres, publiés en globales (ADR-003, 5.c —
// n° 5.f.167).
//
// Il se construit vers `public/modules/execution/app/exec-etats.js`, sous le
// nom que la page portait déjà, et se charge au même rang. Cinq modules
// derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `EXEC_ETATS` | **oui**, posé en toutes lettres | `exec-app.js`, `exec-dashboard.js`, `exec-processus.js` ; les `onclick` et `ontoggle` qu'écrit ce fichier ; `surv` |
// | `EXEC_AVANCEMENTS`, `EXEC_AVANCEMENT_COULEURS` | **non** : des `const` du premier niveau, des globales lexicales | `exec-app.js`, `exec-dashboard.js`, **par leur nom nu** — posés ici sur `window`, où ce nom les trouve |
// | `EXEC_REFS` | **non** : un `const` du premier niveau | les `ontoggle` qu'écrit ce fichier, **par son nom nu** — posé ici sur `window` |
// | `execAvancementBadge` et les actions (`execEtatsRappel`… `execEtatsArchiver`, `execEtatsDelaisDefaut`, `execEtatsEnregistrerDelais`, `execRefsSaisir`… `execRefsEnregistrer`) | **oui**, posées comme fonctions **anonymes** | des `onclick`, des `onchange`, des `oninput` ; `exec-processus.js`, `plans.ts` (le badge) ; `surv` — déclarées ici, elles portent leur nom |
// | `execAvancement` | **oui**, `function` | `exec-processus.js`, `exec-dashboard.js` ; `partage.ts` (n° 5.f.158) |
// | `execEtatsRepartir` | **oui**, `function` | `exec-dashboard.js` |
// | `execRenderEtats`, `execEtatsChargerDelais` | **oui**, `function` | `exec-app.js` ; `index.html` |
// | `execRenderDelaisTab`, `execRenderAutresParametresTab` | **oui**, `function` | `partage.ts`, pour la page des paramètres (n° 5.f.166) |
// | les autres | **oui**, `function` | personne hors de ce fichier |
//
// Les autres `const` du premier niveau — les délais par défaut et leur relevé,
// les sections, les libellés d'étape, les objets des références, et les aides
// de dates, de période et d'ouverture — étaient des globales lexicales que
// personne d'autre ne lisait (mesuré) : ils deviennent locaux. Aucun autre
// fichier de SURV ne déclare, ne remplace ni n'enveloppe ces noms (mesuré).
// Les quatre noms que `partage.ts` déclare déjà sur `window` gardent sa
// déclaration : des paramètres `unknown`, ce que valent vraiment des données
// venues du serveur.
import {
  EXEC_ETATS, execEtatsBadgeDelai, execEtatsChargerDelais, execEtatsDelaisDefaut, execEtatsEnregistrerDelais, execEtatsJoursRestants,
  execRenderDelaisTab,
} from '../etats-delais';
import {
  EXEC_AVANCEMENTS, EXEC_AVANCEMENT_COULEURS, execAvancement, execAvancementBadge, execEtatsLignes, execEtatsRepartir,
} from '../etats-repartition';
import {
  execEtatsPanA_declencher, execEtatsPanClos, execEtatsPanEn_cours, execEtatsPanEn_vie, execEtatsTableau, execRenderEtats,
} from '../etats-rendu';
import {
  execEtatsArchiver, execEtatsArchiverActivite, execEtatsArreter, execEtatsDesarchiverActivite, execEtatsDesarchiverPlan,
  execEtatsEnvoyerRappel, execEtatsGroupeToggle, execEtatsRappel, execEtatsReprendre, execEtatsSupprimer,
} from '../etats-actions';
import {
  EXEC_REFS, execRefsAjouter, execRefsApercu, execRefsCharger, execRefsDefaut, execRefsDeplacer, execRefsEnregistrer, execRefsExemple,
  execRefsLigneSegment, execRefsMajApercu, execRefsMajSegment, execRefsMajSeparateur, execRefsRetirer, execRefsSaisir,
  execRenderAutresParametresTab,
} from '../etats-references';

declare global {
  interface Window {
    EXEC_ETATS?: typeof EXEC_ETATS;
    EXEC_AVANCEMENTS?: typeof EXEC_AVANCEMENTS;
    EXEC_AVANCEMENT_COULEURS?: typeof EXEC_AVANCEMENT_COULEURS;
    EXEC_REFS?: typeof EXEC_REFS;
    execEtatsJoursRestants?: typeof execEtatsJoursRestants;
    execEtatsBadgeDelai?: typeof execEtatsBadgeDelai;
    execEtatsChargerDelais?: typeof execEtatsChargerDelais;
    execEtatsLignes?: typeof execEtatsLignes;
    execEtatsRepartir?: typeof execEtatsRepartir;
    execEtatsTableau?: typeof execEtatsTableau;
    execEtatsPanA_declencher?: typeof execEtatsPanA_declencher;
    execEtatsPanEn_cours?: typeof execEtatsPanEn_cours;
    execEtatsPanEn_vie?: typeof execEtatsPanEn_vie;
    execEtatsPanClos?: typeof execEtatsPanClos;
    execRenderEtats?: typeof execRenderEtats;
    execEtatsRappel?: typeof execEtatsRappel;
    execEtatsEnvoyerRappel?: typeof execEtatsEnvoyerRappel;
    execEtatsArreter?: typeof execEtatsArreter;
    execEtatsReprendre?: typeof execEtatsReprendre;
    execEtatsArchiverActivite?: typeof execEtatsArchiverActivite;
    execEtatsSupprimer?: typeof execEtatsSupprimer;
    execEtatsGroupeToggle?: typeof execEtatsGroupeToggle;
    execEtatsDesarchiverPlan?: typeof execEtatsDesarchiverPlan;
    execEtatsDesarchiverActivite?: typeof execEtatsDesarchiverActivite;
    execEtatsArchiver?: typeof execEtatsArchiver;
    execEtatsDelaisDefaut?: typeof execEtatsDelaisDefaut;
    execEtatsEnregistrerDelais?: typeof execEtatsEnregistrerDelais;
    execRefsCharger?: typeof execRefsCharger;
    execRefsExemple?: typeof execRefsExemple;
    execRefsApercu?: typeof execRefsApercu;
    execRefsLigneSegment?: typeof execRefsLigneSegment;
    execRefsSaisir?: typeof execRefsSaisir;
    execRefsMajApercu?: typeof execRefsMajApercu;
    execRefsMajSegment?: typeof execRefsMajSegment;
    execRefsDeplacer?: typeof execRefsDeplacer;
    execRefsRetirer?: typeof execRefsRetirer;
    execRefsAjouter?: typeof execRefsAjouter;
    execRefsMajSeparateur?: typeof execRefsMajSeparateur;
    execRefsDefaut?: typeof execRefsDefaut;
    execRefsEnregistrer?: typeof execRefsEnregistrer;
  }
}

window.execEtatsJoursRestants = execEtatsJoursRestants;
window.execEtatsBadgeDelai = execEtatsBadgeDelai;
window.execEtatsChargerDelais = execEtatsChargerDelais;
window.execEtatsLignes = execEtatsLignes;
window.EXEC_AVANCEMENTS = EXEC_AVANCEMENTS;
window.EXEC_AVANCEMENT_COULEURS = EXEC_AVANCEMENT_COULEURS;
window.execAvancement = execAvancement;
window.execAvancementBadge = execAvancementBadge;
window.execEtatsRepartir = execEtatsRepartir;
window.execEtatsTableau = execEtatsTableau;
window.execEtatsPanA_declencher = execEtatsPanA_declencher;
window.execEtatsPanEn_cours = execEtatsPanEn_cours;
window.execEtatsPanEn_vie = execEtatsPanEn_vie;
window.execEtatsPanClos = execEtatsPanClos;
window.execRenderEtats = execRenderEtats;
window.execEtatsRappel = execEtatsRappel;
window.execEtatsEnvoyerRappel = execEtatsEnvoyerRappel;
window.execEtatsArreter = execEtatsArreter;
window.execEtatsReprendre = execEtatsReprendre;
window.execEtatsArchiverActivite = execEtatsArchiverActivite;
window.execEtatsSupprimer = execEtatsSupprimer;
window.execEtatsGroupeToggle = execEtatsGroupeToggle;
window.execEtatsDesarchiverPlan = execEtatsDesarchiverPlan;
window.execEtatsDesarchiverActivite = execEtatsDesarchiverActivite;
window.execEtatsArchiver = execEtatsArchiver;
window.execRenderDelaisTab = execRenderDelaisTab;
window.execEtatsDelaisDefaut = execEtatsDelaisDefaut;
window.execEtatsEnregistrerDelais = execEtatsEnregistrerDelais;
window.EXEC_ETATS = EXEC_ETATS;
window.EXEC_REFS = EXEC_REFS;
window.execRefsCharger = execRefsCharger;
window.execRefsExemple = execRefsExemple;
window.execRefsApercu = execRefsApercu;
window.execRefsLigneSegment = execRefsLigneSegment;
window.execRenderAutresParametresTab = execRenderAutresParametresTab;
window.execRefsSaisir = execRefsSaisir;
window.execRefsMajApercu = execRefsMajApercu;
window.execRefsMajSegment = execRefsMajSegment;
window.execRefsDeplacer = execRefsDeplacer;
window.execRefsRetirer = execRefsRetirer;
window.execRefsAjouter = execRefsAjouter;
window.execRefsMajSeparateur = execRefsMajSeparateur;
window.execRefsDefaut = execRefsDefaut;
window.execRefsEnregistrer = execRefsEnregistrer;
