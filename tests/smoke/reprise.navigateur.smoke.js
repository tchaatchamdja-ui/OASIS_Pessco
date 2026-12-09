// Reprise après une session expirée — le portail dans un navigateur (BPMN P2).
//
// Une session qui expire pendant qu'un agent travaille dans un module le
// renvoie à la connexion ; jusqu'au 8 décembre 2026, la reconnexion le posait
// toujours sur l'accueil du portail — le module et la page qu'il avait ouverts
// étaient perdus, et il devait les retrouver de mémoire.
//
// Mesuré ici, pour de vrai : un module ouvert depuis sa carte, le cookie de
// session retiré, un appel du module qui tombe sur 401 et emmène la fenêtre à
// la connexion ; puis la reconnexion par le formulaire. On attend le même
// module, à la même page. Et la reprise ne vaut que pour le même compte : un
// autre agent qui se connecte dans le même onglet arrive sur l'accueil.
const puppeteer = require('puppeteer');
const { demarrer, verifier, bilan } = require('./harness');

const IDENTIFIANT = 'superadmin@anac.bj';
const MOT_DE_PASSE = 'Aerosup@2026!Uemoa';      // posé par le harnais

async function seConnecter(page, base, qui, mdp) {
  if (!page.url().endsWith('/login.html')) await page.goto(`${base}/login.html`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('#username');
  await page.type('#username', qui);
  await page.type('#password', mdp);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2' }),
    page.click('#loginForm button[type="submit"]'),
  ]);
}

// Le module ouvert, s'il y en a un : son cadre et l'adresse qu'il montre.
async function cadreOuvert(page) {
  await page.waitForSelector('#prFrame', { timeout: 8000 }).catch(() => null);
  const poignee = await page.$('#prFrame');
  const cadre = poignee ? await poignee.contentFrame() : null;
  if (!cadre) return { cadre: false };
  await cadre.waitForFunction(() => document.readyState === 'complete', { timeout: 15000 }).catch(() => null);
  const ou = await cadre.evaluate(() => window.location.pathname + window.location.hash);
  return { cadre: true, ou };
}

// La session tombe : le cookie retiré, un appel du module reçoit 401 et
// emmène la fenêtre entière à la connexion, comme le ferait une expiration.
async function perdreLaSession(page) {
  await page.deleteCookie(...(await page.cookies()));
  const cadre = await (await page.$('#prFrame')).contentFrame();
  // L'appel part sans que l'évaluation attende sa promesse : le 401 emmène la
  // fenêtre ailleurs et détruit le cadre — attendre la réponse dans le cadre
  // levait « Execution context was destroyed » six fois sur huit.
  const navigation = page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(() => null);
  await cadre.evaluate(() => { window.oasisJson('/api/me').catch(() => null); });
  await navigation;
  return page.url();
}

module.exports = async function repriseNavigateurSmoke(port) {
  console.log('\n── Reprise après une session expirée : le portail dans un navigateur ──');
  const srv = await demarrer({ port });
  let navigateur = null;
  try {
    // Un second compte du jeu d'essai, pour la reprise qui ne doit pas passer
    // d'un agent à l'autre ; le harnais lui donne le même mot de passe.
    const AUTRE = 'm.ahoyo@anac.bj';

    navigateur = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
      protocolTimeout: 300000,
    });
    const page = await navigateur.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await seConnecter(page, srv.base, IDENTIFIANT, MOT_DE_PASSE);

    // Un module ouvert depuis sa carte, et une page à l'intérieur : l'ancre
    // tient lieu de la page où l'agent se trouvait.
    await page.waitForSelector('.portal-card[data-enabled="true"]', { timeout: 15000 }).catch(() => null);
    const carte = await page.evaluate(() => {
      const c = document.querySelector('.portal-card[data-enabled="true"]');
      if (c) c.click();
      return c ? c.getAttribute('data-module') : null;
    });
    const ouvert = await cadreOuvert(page);
    if (!carte || !ouvert.cadre) {
      verifier('reprise : un module s’ouvre depuis sa carte', false, JSON.stringify({ carte, ...ouvert }));
      return bilan('Reprise après une session expirée');
    }
    const cadre = await (await page.$('#prFrame')).contentFrame();
    await cadre.evaluate(() => { window.location.hash = 'reprise-essai'; });
    const avant = await cadreOuvert(page);

    const versLaConnexion = await perdreLaSession(page);
    verifier('reprise : la session perdue mène à la connexion', versLaConnexion.endsWith('/login.html'), versLaConnexion);

    await seConnecter(page, srv.base, IDENTIFIANT, MOT_DE_PASSE);
    const apres = await cadreOuvert(page);
    verifier('reprise : après reconnexion, le même module à la même page',
      apres.cadre && apres.ou === avant.ou, JSON.stringify({ avant: avant.ou, apres }));

    // Une fois reprise, la place ne revient pas : un rechargement ordinaire
    // ouvre l'accueil, non le module d'hier.
    await page.goto(`${srv.base}/`, { waitUntil: 'networkidle2' });
    const recharge = await page.$('#prFrame');
    verifier('reprise : servie une fois, puis oubliée', !recharge);

    // Un autre agent dans le même onglet n'hérite pas de la page du premier.
    {
      const c2 = await page.evaluate(() => {
        const c = document.querySelector('.portal-card[data-enabled="true"]');
        if (c) c.click();
        return !!c;
      });
      if (c2 && (await cadreOuvert(page)).cadre) {
        await perdreLaSession(page);
        await seConnecter(page, srv.base, AUTRE, MOT_DE_PASSE);
        const autre = await cadreOuvert(page);
        verifier('reprise : un autre compte arrive sur l’accueil', !autre.cadre, JSON.stringify(autre));
      } else {
        verifier('reprise : un autre compte arrive sur l’accueil', false, 'module non rouvert pour l’essai');
      }
    }
  } finally {
    if (navigateur) await navigateur.close().catch(() => {});
    srv.arreter();
  }
  return bilan('Reprise après une session expirée');
};
