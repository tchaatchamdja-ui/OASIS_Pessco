// L'avertissement avant l'expiration de la session — le portail dans un navigateur (BPMN P2).
//
// Le 10 décembre 2026, deux défauts mesurés : rien ne prévenait avant
// l'échéance, et l'échéance n'arrivait jamais tant que le portail restait
// ouvert — le relevé des notifications prolongeait la session comme un geste.
//
// Mesuré ici, l'échéance annoncée par le serveur étant simulée (attendre
// trente minutes ne mesurerait rien de plus) :
//   · le relevé des notifications part « de fond » ;
//   · à moins de deux minutes, l'avertissement s'ouvre, avec son décompte ;
//   · « Rester connecté » prolonge, sur le vrai serveur, et le referme ;
//   · à l'échéance, le serveur consulté dit 401, et le portail revient à la connexion.
const puppeteer = require('puppeteer');
const { demarrer, verifier, bilan } = require('./harness');

module.exports = async function expirationNavigateurSmoke(port) {
  console.log('\n── Expiration de la session : l’avertissement dans le portail ──');
  const srv = await demarrer({ port });
  let navigateur = null;
  try {
    navigateur = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
      protocolTimeout: 300000,
    });
    const page = await navigateur.newPage();
    await page.setViewport({ width: 1280, height: 900 });

    // L'échéance simulée : une file de réponses à `GET /api/session` ; vide, la
    // requête part au vrai serveur.
    let reponses = [];
    const releves = [];
    const exceptions = [];
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.pathname === '/api/notifications') releves.push(r.headers()['x-oasis-fond'] || '');
      if (u.pathname === '/api/session' && r.method() === 'GET' && reponses.length) {
        const rep = reponses.length > 1 ? reponses.shift() : reponses[0];
        r.respond({ status: rep.statut, contentType: 'application/json', body: JSON.stringify(rep.corps) });
        return;
      }
      r.continue();
    });
    page.on('pageerror', (e) => exceptions.push(String(e.message).slice(0, 140)));
    const etat = () => page.evaluate(() => {
      const f = document.getElementById('expirationSession');
      return {
        ouverte: !!f && getComputedStyle(f).display !== 'none',
        texte: (document.getElementById('expirationTexte') || {}).textContent || '',
        focus: (document.activeElement || {}).id || '',
        url: window.location.pathname,
      };
    });

    reponses = [{ statut: 200, corps: { restant_s: 90, duree_s: 1800 } }];
    await page.goto(`${srv.base}/login.html`, { waitUntil: 'networkidle2' });
    await page.type('#username', 'superadmin@anac.bj');
    await page.type('#password', 'Aerosup@2026!Uemoa');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
      page.click('#loginForm button[type="submit"]'),
    ]);
    await page.waitForFunction(() => {
      const f = document.getElementById('expirationSession');
      return !!f && getComputedStyle(f).display !== 'none';
    }, { timeout: 10000 }).catch(() => null);

    verifier('le relevé des notifications part de fond, et ne prolonge donc pas la session',
      releves.length > 0 && releves.every((v) => v === '1'), JSON.stringify(releves));
    const averti = await etat();
    verifier('à moins de deux minutes, l’avertissement s’ouvre avec son décompte, le bouton en main',
      averti.ouverte && /\b1:[23]\d\b/.test(averti.texte) && averti.focus === 'expirationRester',
      JSON.stringify(averti));

    reponses = [];
    await page.click('#expirationRester');
    await page.waitForFunction(() => {
      const f = document.getElementById('expirationSession');
      return !!f && getComputedStyle(f).display === 'none';
    }, { timeout: 10000 }).catch(() => null);
    const restant = await page.evaluate(async () => (await fetch('/api/session')).json());
    const apres = await etat();
    verifier('« Rester connecté » prolonge la session, et l’avertissement se referme',
      !apres.ouverte && restant.restant_s > restant.duree_s - 10, JSON.stringify({ apres, restant }));

    // L'échéance : deux secondes, puis le serveur ne connaît plus la session.
    reponses = [
      { statut: 200, corps: { restant_s: 2, duree_s: 1800 } },
      { statut: 401, corps: { error: 'unauthenticated' } },
    ];
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForSelector('#reconnexionSession iframe', { timeout: 15000 }).catch(() => null);
    const echue = { ...(await etat()), voile: !!(await page.$('#reconnexionSession')) };
    verifier('à l’échéance, le serveur consulté, le portail demande de se reconnecter sans quitter l’écran',
      echue.voile && echue.url === '/' && !echue.ouverte, JSON.stringify(echue));
    verifier('aucune exception dans la page', exceptions.length === 0, exceptions.slice(0, 3).join(' · '));
  } finally {
    if (navigateur) await navigateur.close().catch(() => {});
    srv.arreter();
  }
  return bilan('Expiration de la session');
};
