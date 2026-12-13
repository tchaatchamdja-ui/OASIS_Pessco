// Fumée — la configuration de l'administration, et l'instantané qui la tient.
//
// Joué par `unitaires`, qui désigne le répertoire de données avant que le
// magasin ne soit chargé : les `require` restent donc dans les fonctions.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { verifier } = require('./harness');

// ── La configuration livrée ne se réécrit pas (5 décembre 2026) ──
//
// `config/` est en lecture seule sous Docker et cuit dans l'image sur Render :
// « Enregistrer » rendait 500 dans le premier cas, et dans le second le réglage
// partait au redéploiement, hors des sauvegardes. Ce que l'administration change
// va désormais au magasin (`src/configuration.js`). Le fichier d'essai est posé
// en lecture seule : un retour à l'écriture en place lèverait ici.
async function configurationSurchargee() {
  const C = require('../../src/configuration');
  const instantane = require('../../src/instantane');
  const magasin = require('../../src/magasin');
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-cfg-'));
  const fichier = path.join(dossier, 'oasis.config.json');
  const livree = {
    modules: { PLAN: true, SURV: true, REG: false },
    security: { passwordMinLength: 12, mfaEnabled: false },
    aac: { nom: 'Agence', logo: 'x'.repeat(1000) },
    replication: { enabled: false, centralUrl: '' },
  };
  fs.writeFileSync(fichier, JSON.stringify(livree));
  fs.chmodSync(fichier, 0o444);
  // Lue au magasin, et non dans l'instantané : c'est l'écrit qu'on vérifie.
  const surcharge = () => magasin.load(C.COLLECTION, null);
  const effacer = () => instantane.remplacer(C.COLLECTION, {});
  await effacer();
  try {
    const cfg = C.fabriquer(fichier);
    verifier('configuration : sans surcharge, on lit le fichier livré',
      JSON.stringify(cfg.charger()) === JSON.stringify(livree));

    let leve = null;
    try {
      await cfg.enregistrer((a) => { a.security.passwordMinLength = 14; a.modules.REG = true; });
    } catch (e) { leve = e.message; }
    verifier('configuration : enregistrer n’écrit pas le fichier livré, posé en lecture seule',
      leve === null && fs.readFileSync(fichier, 'utf8') === JSON.stringify(livree), leve);
    verifier('configuration : seul l’écart est retenu — ni le logo, ni ce qui n’a pas bougé',
      JSON.stringify(await surcharge()) === JSON.stringify({ modules: { REG: true }, security: { passwordMinLength: 14 } }),
      JSON.stringify(await surcharge()));

    const b = cfg.charger();
    verifier('configuration : la lecture rend le fichier recouvert de l’écart, dans l’ordre du fichier',
      b.security.passwordMinLength === 14 && b.security.mfaEnabled === false
      && JSON.stringify(Object.keys(b.modules)) === '["PLAN","SURV","REG"]' && b.modules.REG === true
      && b.aac.logo.length === 1000);

    b.security.passwordMinLength = 99;
    verifier('configuration : ce qu’on reçoit se modifie sans toucher à la surcharge',
      cfg.charger().security.passwordMinLength === 14);

    await cfg.enregistrer((c) => { c.security.passwordMinLength = 12; c.modules.REG = false; });
    verifier('configuration : une valeur ramenée à celle du fichier sort de la surcharge',
      JSON.stringify(await surcharge()) === '{}', JSON.stringify(await surcharge()));

    await Promise.all([
      cfg.enregistrer((c) => { c.security.passwordMinLength = 15; }),
      cfg.enregistrer((c) => { c.modules.REG = true; }),
    ]);
    verifier('configuration : deux réglages enregistrés ensemble, aucun n’efface l’autre',
      cfg.charger().security.passwordMinLength === 15 && cfg.charger().modules.REG === true,
      JSON.stringify(await surcharge()));

    verifier('configuration : l’écart remplace un tableau entier, et ignore l’égal',
      JSON.stringify(C.ecart({ l: [1, 2], n: 1 }, { l: [1], n: 1 })) === '{"l":[1]}'
      && C.ecart({ o: { a: 1 } }, { o: { a: 1 } }) === undefined);
  } finally {
    await effacer();
    fs.chmodSync(fichier, 0o644);
    fs.rmSync(dossier, { recursive: true, force: true });
  }
}

// ── Une relecture partie avant une écriture n'en efface pas le résultat ──
//
// Chaque requête relit l'instantané, et il est commun à tout le processus. Une
// relecture partie avant une écriture et revenue après rapporte l'état d'avant :
// posée, elle rendait aux requêtes en cours un droit qu'on venait de retirer.
// La lenteur est mise en scène : la lecture est retenue le temps de l'écriture.
async function relectureTardive() {
  const instantane = require('../../src/instantane');
  const magasin = require('../../src/magasin');
  const vrai = magasin.load;
  await instantane.remplacer('configuration', { essai: 'avant' });
  let lacher;
  const retenue = new Promise((r) => { lacher = r; });
  try {
    magasin.load = async (nom, defaut) => {
      const lu = structuredClone(await vrai(nom, defaut));
      if (nom === 'configuration') await retenue;
      return lu;
    };
    const relecture = instantane.rafraichir();
    await new Promise((r) => { setTimeout(r, 50); });
    await instantane.modifier('configuration', () => ({ essai: 'après' }));
    lacher();
    await relecture;
    verifier('instantané : une relecture partie avant une écriture ne la recouvre pas',
      instantane.lire('configuration').essai === 'après', JSON.stringify(instantane.lire('configuration')));
  } finally {
    magasin.load = vrai;
    lacher();
    await instantane.remplacer('configuration', {});
  }
}

module.exports = async function configurationEtInstantane() {
  await configurationSurchargee();
  await relectureTardive();
};
