// Deux onglets, une instance regardée — le portail dans un navigateur (BPMN P4).
//
// Le choix de l'instance vaut pour le compte : c'est voulu, changer d'instance
// quelque part, c'est en changer partout (`src/instances.js`). Mais l'onglet
// resté sur la précédente ne le sait pas. Mesuré le 10 décembre 2026 : l'onglet
// qui montrait le Bénin a créé un niveau d'organisation au **Togo**, qu'un
// autre onglet venait de prendre — 200, sans un mot.
//
// Chaque écriture déclare désormais l'instance que son onglet montre ; le
// serveur refuse celle qui ne correspond plus. Mesuré ici :
//   · l'onglet en retard est refusé (409), et rien n'est écrit ;
//   · rechargé, il écrit dans l'instance qu'il montre ;
//   · il peut toujours changer d'instance lui-même ;
//   · la vue régionale se déclare et passe.
const puppeteer = require('puppeteer');
const { demarrer, verifier, bilan } = require('./harness');

const TYPE = 'Essai onglets';

module.exports = async function ongletsNavigateurSmoke(port) {
  console.log('\n── Deux onglets, une instance regardée ──');
  const srv = await demarrer({ port });
  let navigateur = null;
  try {
    navigateur = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
      protocolTimeout: 300000,
    });
    const B = await navigateur.newPage();
    await B.goto(`${srv.base}/login.html`, { waitUntil: 'networkidle2' });
    await B.type('#username', 'superadmin@anac.bj');
    await B.type('#password', 'Aerosup@2026!Uemoa');
    await Promise.all([
      B.waitForNavigation({ waitUntil: 'networkidle2' }),
      B.click('#loginForm button[type="submit"]'),
    ]);
    // Le second onglet partage la session : même navigateur, même cookie.
    const A = await navigateur.newPage();
    await A.goto(`${srv.base}/`, { waitUntil: 'networkidle2' });

    const appel = (page, chemin, methode, corps) => page.evaluate(async (c, m, b) => {
      const r = await fetch(c, { method: m, headers: { 'Content-Type': 'application/json' },
        body: b === undefined ? undefined : JSON.stringify(b) });
      return { statut: r.status, corps: await r.json().catch(() => null) };
    }, chemin, methode, corps);
    const niveaux = async () => (((await srv.donnees('referentiels')) || {}).organisation_levels || [])
      .filter((n) => n.type === TYPE);
    const vue = (page) => page.evaluate(() => sessionStorage.getItem('oasis_instance'));

    const vueB = await vue(B);
    const bascule = await appel(A, '/api/instance', 'PUT', { instance: 'Togo' });
    const refus = await appel(B, '/api/referentiels/organisation_levels', 'POST', { type: TYPE, ordre: 9 });
    verifier('l’onglet resté sur le Bénin, un autre ayant pris le Togo, ne peut plus écrire',
      vueB === '"Bénin"' && bascule.statut === 200 && refus.statut === 409
      && (refus.corps || {}).error === 'instance_changee',
      JSON.stringify({ vueB, bascule: bascule.statut, refus }));
    verifier('et rien n’a été écrit, ni au Togo ni ailleurs', (await niveaux()).length === 0,
      JSON.stringify(await niveaux()));
    const message = await B.evaluate(() => (window.oasisMessageErreur
      ? window.oasisMessageErreur({ error: 'instance_changee' }) : ''));
    verifier('le refus se lit : l’agent sait qu’il faut recharger',
      /autre onglet/.test(message) && /Rechargez/.test(message), message);

    await B.reload({ waitUntil: 'networkidle2' });
    const cree = await appel(B, '/api/referentiels/organisation_levels', 'POST', { type: TYPE, ordre: 9 });
    const id = ((cree.corps || {}).record || {}).id;
    verifier('rechargé, l’onglet écrit dans l’instance qu’il montre désormais',
      (await vue(B)) === '"Togo"' && cree.statut === 200 && cree.corps.record.instance === 'Togo',
      JSON.stringify(cree));
    if (id) await appel(B, `/api/referentiels/organisation_levels/${id}`, 'DELETE');

    // A est en retard à son tour : il doit pouvoir changer d'instance, et c'est
    // ici la vue régionale, déclarée vide.
    const regionale = await appel(A, '/api/instance', 'PUT', { instance: '' });
    await A.reload({ waitUntil: 'networkidle2' });
    const cree2 = await appel(A, '/api/referentiels/organisation_levels', 'POST', { type: TYPE, ordre: 9 });
    const id2 = ((cree2.corps || {}).record || {}).id;
    verifier('l’onglet en retard change d’instance, et la vue régionale se déclare et passe',
      regionale.statut === 200 && (await vue(A)) === '""' && cree2.statut === 200,
      JSON.stringify({ regionale: regionale.statut, vue: await vue(A), cree2: cree2.statut }));
    if (id2) await appel(A, `/api/referentiels/organisation_levels/${id2}`, 'DELETE');
    await appel(A, '/api/instance', 'PUT', { instance: 'Bénin' });
    verifier('la ronde ne laisse rien derrière elle', (await niveaux()).length === 0);
  } finally {
    if (navigateur) await navigateur.close().catch(() => {});
    srv.arreter();
  }
  return bilan('Deux onglets');
};
