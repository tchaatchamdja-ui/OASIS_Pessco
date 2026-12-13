// Reprise après une session expirée — le portail dans un navigateur (BPMN P2).
//
// Une session qui expire pendant qu'un agent travaille dans un module le
// renvoyait à la connexion. Deux pertes, mesurées l'une après l'autre :
//
//   · la place (8 décembre 2026) : la reconnexion le posait sur l'accueil. Elle
//     est retenue et rouverte, pour le même compte, une fois ;
//   · la saisie (12 décembre 2026) : le volet rempli partait avec la page. Le
//     portail se reconnecte désormais **par-dessus** l'écran, qui reste en
//     place, et la requête refusée repart.
//
// Mesuré ici, pour de vrai : une carence saisie dans CARE, le cookie de session
// retiré, « Enregistrer », la reconnexion par le formulaire — et l'on compte au
// serveur ce qui est arrivé. Une page rechargée pendant la reconnexion retrouve
// encore sa place, et un autre compte n'hérite ni de l'une ni de l'autre.
const puppeteer = require('puppeteer');
const { demarrer, verifier, bilan } = require('./harness');

const IDENTIFIANT = 'superadmin@anac.bj';
const MOT_DE_PASSE = 'Aerosup@2026!Uemoa';      // posé par le harnais
// Un second compte du jeu d'essai, pour la reprise qui ne doit pas passer d'un
// agent à l'autre ; le harnais lui donne le même mot de passe.
const AUTRE = 'm.ahoyo@anac.bj';
const CARENCES = '/api/m/mesures/constatations';

const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Le formulaire peut vivre dans la page ou dans un cadre posé par-dessus ; son
// identifiant y est parfois déjà écrit.
async function remplir(lieu, qui, mdp) {
  await lieu.waitForSelector('#username', { timeout: 15000 });
  await lieu.$eval('#username', (c) => { c.value = ''; });
  await lieu.type('#username', qui);
  await lieu.type('#password', mdp);
}

async function seConnecter(page, base, qui, mdp) {
  if (!page.url().endsWith('/login.html')) await page.goto(`${base}/login.html`, { waitUntil: 'networkidle2' });
  await remplir(page, qui, mdp);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2' }),
    page.click('#loginForm button[type="submit"]'),
  ]);
}

const cadreDuModule = async (page) => {
  const poignee = await page.waitForSelector('#prFrame', { timeout: 8000 }).catch(() => null);
  return poignee ? poignee.contentFrame() : null;
};

async function cadreOuvert(page) {
  const cadre = await cadreDuModule(page);
  if (!cadre) return { cadre: false };
  await cadre.waitForFunction(() => document.readyState === 'complete', { timeout: 15000 }).catch(() => null);
  const ou = await cadre.evaluate(() => window.location.pathname + window.location.hash);
  return { cadre: true, ou };
}

async function ouvrirCare(page) {
  await page.waitForSelector('.portal-card[data-enabled="true"]', { timeout: 15000 }).catch(() => null);
  await page.evaluate(() => {
    const cartes = [...document.querySelectorAll('.portal-card[data-enabled="true"]')];
    (cartes.find((c) => /mesures|care/i.test(c.getAttribute('data-module') || '')) || cartes[0])?.click();
  });
  return cadreOuvert(page);
}

// La reconnexion posée par-dessus l'écran : son cadre, s'il est ouvert.
async function reconnexionOuverte(page) {
  const poignee = await page.waitForSelector('#reconnexionSession iframe', { timeout: 8000 }).catch(() => null);
  return poignee ? poignee.contentFrame() : null;
}

// Le volet « nouvelle carence », ouvert et rempli, sans l'enregistrer.
async function saisirUneCarence(cadre, titre) {
  await cadre.waitForSelector('.nav-btn[data-page="critiques"]', { timeout: 20000 });
  await pause(1500);
  await cadre.evaluate(() => { document.querySelector('.nav-btn[data-page="critiques"]').click(); });
  await cadre.waitForFunction(() => [...document.querySelectorAll('button')]
    .some((b) => b.getAttribute('onclick') === 'mesOuvrirConstat()'), { timeout: 15000 });
  await cadre.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => b.getAttribute('onclick') === 'mesOuvrirConstat()').click();
  });
  await cadre.waitForSelector('#mesConstTitre', { timeout: 10000 });
  await cadre.evaluate((t) => {
    const poser = (id, v) => {
      const el = document.getElementById(id);
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    poser('mesConstTitre', t);
    poser('mesConstDesc', 'Saisie pendant que la session expirait');
    poser('mesConstSource', 'Ronde de reprise');
    poser('mesConstOuverture', '2026-03-01');
    poser('mesConstDelai', '30');
  }, titre);
}

// Le geste part sans que l'évaluation attende : le 401 pouvait emmener la
// fenêtre ailleurs et détruire le cadre.
const enregistrer = (cadre) => cadre.evaluate(() => {
  setTimeout(() => {
    [...document.querySelectorAll('button')]
      .find((b) => b.getAttribute('onclick') === 'mesEnregistrerConstat()').click();
  }, 0);
}).catch(() => null);

const oublierLeCookie = async (page) => page.deleteCookie(...(await page.cookies()));

async function auServeur(page, titre) {
  return page.evaluate(async (route, t) => {
    const r = await fetch(route);
    if (!r.ok) return { statut: r.status };
    const d = await r.json();
    return d.filter((c) => c.titre === t).map((c) => ({ source: c.origine_libelle, delai: String(c.delai_jours) }));
  }, CARENCES, titre);
}

async function laSaisie(page, srv) {
  const TITRE = `Carence en cours de saisie ${Date.now()}`;
  const ouvert = await ouvrirCare(page);
  if (!ouvert.cadre || !/mesures/.test(ouvert.ou)) {
    verifier('saisie : CARE s’ouvre depuis sa carte', false, JSON.stringify(ouvert));
    return;
  }
  const cadre = await cadreDuModule(page);
  await saisirUneCarence(cadre, TITRE);
  await oublierLeCookie(page);
  await enregistrer(cadre);

  const connexion = await reconnexionOuverte(page);
  const pendant = await page.evaluate(() => {
    const f = document.getElementById('prFrame');
    const r = document.getElementById('reconnexionSession');
    const boite = r && r.getBoundingClientRect();
    return {
      adresse: window.location.pathname,
      saisie: (f && f.contentDocument.getElementById('mesConstTitre') || {}).value || null,
      couvre: !!boite && boite.width >= window.innerWidth && boite.height >= window.innerHeight
        && document.elementFromPoint(640, 450)?.closest('#reconnexionSession') === r,
      inerte: !!f && !!f.closest('[inert]'),
    };
  }).catch((e) => ({ erreur: String(e.message).slice(0, 80) }));
  verifier('saisie : la session expirée demande de se reconnecter par-dessus l’écran, qui garde sa saisie',
    !!connexion && pendant.adresse === '/' && pendant.saisie === TITRE, JSON.stringify(pendant));
  verifier('saisie : l’écran laissé derrière est couvert et hors d’atteinte du clavier',
    pendant.couvre === true && pendant.inerte === true, JSON.stringify(pendant));

  // L'agent se reconnecte là où on le lui demande : sur l'écran, ou ailleurs.
  if (connexion) {
    const propose = await connexion.waitForSelector('#username').then((c) => c.evaluate((x) => x.value));
    verifier('saisie : la reconnexion propose le compte de la session perdue', propose === IDENTIFIANT, propose);
    // Un mot de passe faux se dit, et n'emmène personne.
    await remplir(connexion, IDENTIFIANT, 'pas-le-bon');
    await connexion.click('#loginForm button[type="submit"]');
    await connexion.waitForFunction(() => document.getElementById('loginError').textContent.trim(), { timeout: 8000 })
      .catch(() => null);
    const refuse = await connexion.evaluate(() => document.getElementById('loginError').textContent.trim());
    verifier('saisie : un mot de passe faux est refusé sans perdre l’écran',
      !!refuse && !!(await page.$('#reconnexionSession')), refuse);
    await remplir(connexion, IDENTIFIANT, '');
    await connexion.$eval('#password', (c) => { c.value = ''; });
    await connexion.type('#password', MOT_DE_PASSE);
    await connexion.click('#loginForm button[type="submit"]');
    await page.waitForFunction(() => !document.getElementById('reconnexionSession'), { timeout: 15000 })
      .catch(() => null);
    await pause(2500);
  } else {
    await seConnecter(page, srv.base, IDENTIFIANT, MOT_DE_PASSE);
    await pause(2500);
  }
  const arrivees = await auServeur(page, TITRE);
  verifier('saisie : après reconnexion, l’enregistrement demandé part de lui-même, une seule fois et en entier',
    Array.isArray(arrivees) && arrivees.length === 1
      && arrivees[0].source === 'Ronde de reprise' && arrivees[0].delai === '30',
    JSON.stringify(arrivees));
  const rendu = await page.evaluate(() => {
    const f = document.getElementById('prFrame');
    return { cadre: !!f, inerte: !!f && !!f.closest('[inert]'), reprise: sessionStorage.getItem('oasis_reprise') };
  });
  verifier('saisie : l’écran est rendu à l’agent, et aucune place ne reste en réserve',
    rendu.cadre && !rendu.inerte && rendu.reprise === null, JSON.stringify(rendu));
}

// Reconnecté dans un autre onglet : celui qui attend le voit en revenant devant.
async function lAutreOnglet(navigateur, page, srv) {
  const TITRE = `Carence en attente derrière un onglet ${Date.now()}`;
  await ouvrirCare(page);
  const cadre = await cadreDuModule(page);
  await saisirUneCarence(cadre, TITRE);
  await oublierLeCookie(page);
  await enregistrer(cadre);
  await reconnexionOuverte(page);
  const second = await navigateur.newPage();
  await second.bringToFront();
  await seConnecter(second, srv.base, IDENTIFIANT, MOT_DE_PASSE);
  const derriere = await page.evaluate(() => ({
    cache: document.hidden, voile: !!document.getElementById('reconnexionSession'),
  }));
  await page.bringToFront();
  await page.waitForFunction(() => !document.getElementById('reconnexionSession'), { timeout: 15000 })
    .catch(() => null);
  await pause(2500);
  const voile = !!(await page.$('#reconnexionSession'));
  const arrivees = await auServeur(page, TITRE);
  await second.close();
  verifier('autre onglet : reconnecté ailleurs, l’écran se rouvre quand on y revient, et l’enregistrement part une fois',
    derriere.cache && derriere.voile && !voile && Array.isArray(arrivees) && arrivees.length === 1,
    JSON.stringify({ derriere, voile, arrivees }));
}

module.exports = async function repriseNavigateurSmoke(port) {
  console.log('\n── Reprise après une session expirée : le portail dans un navigateur ──');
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
    await seConnecter(page, srv.base, IDENTIFIANT, MOT_DE_PASSE);
    await laSaisie(page, srv);

    // ── La place : la page rechargée pendant la reconnexion ──
    await page.goto(`${srv.base}/`, { waitUntil: 'networkidle2' });
    await ouvrirCare(page);
    let cadre = await cadreDuModule(page);
    await cadre.evaluate(() => { window.location.hash = 'reprise-essai'; });
    const avant = await cadreOuvert(page);
    await oublierLeCookie(page);
    await cadre.evaluate(() => { window.oasisJson('/api/me').catch(() => null); });
    await reconnexionOuverte(page);
    await page.reload({ waitUntil: 'networkidle2' }).catch(() => null);
    await page.waitForFunction(() => window.location.pathname === '/login.html', { timeout: 15000 }).catch(() => null);
    verifier('reprise : la page rechargée sans session mène à la connexion', page.url().endsWith('/login.html'), page.url());
    await seConnecter(page, srv.base, IDENTIFIANT, MOT_DE_PASSE);
    const apres = await cadreOuvert(page);
    verifier('reprise : après reconnexion, le même module à la même page',
      apres.cadre && apres.ou === avant.ou, JSON.stringify({ avant: avant.ou, apres }));

    // Une fois reprise, la place ne revient pas : un rechargement ordinaire
    // ouvre l'accueil, non le module d'hier.
    await page.goto(`${srv.base}/`, { waitUntil: 'networkidle2' });
    verifier('reprise : servie une fois, puis oubliée', !(await page.$('#prFrame')));

    await lAutreOnglet(navigateur, page, srv);
    await page.goto(`${srv.base}/`, { waitUntil: 'networkidle2' });

    // ── Un autre agent n'hérite ni de la page, ni de la saisie du premier ──
    const TITRE = `Carence d’un autre ${Date.now()}`;
    await ouvrirCare(page);
    cadre = await cadreDuModule(page);
    await saisirUneCarence(cadre, TITRE);
    await oublierLeCookie(page);
    await enregistrer(cadre);
    const connexion = await reconnexionOuverte(page);
    if (connexion) {
      await remplir(connexion, AUTRE, MOT_DE_PASSE);
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(() => null),
        connexion.click('#loginForm button[type="submit"]'),
      ]);
    } else {
      await seConnecter(page, srv.base, AUTRE, MOT_DE_PASSE);
    }
    await pause(1500);
    const autre = await page.evaluate(async () => ({
      module: !!document.getElementById('prFrame'),
      voile: !!document.getElementById('reconnexionSession'),
      compte: (await (await fetch('/api/me')).json()).user.username,
    }));
    verifier('reprise : un autre compte arrive sur l’accueil', !autre.module && !autre.voile && autre.compte === AUTRE,
      JSON.stringify(autre));
    // Lu par le premier compte : le second n'a pas forcément le module.
    await oublierLeCookie(page);
    await seConnecter(page, srv.base, IDENTIFIANT, MOT_DE_PASSE);
    const partie = await auServeur(page, TITRE);
    verifier('reprise : la saisie du premier agent n’est pas enregistrée au nom du second',
      Array.isArray(partie) && partie.length === 0, JSON.stringify(partie));
  } finally {
    if (navigateur) await navigateur.close().catch(() => {});
    srv.arreter();
  }
  return bilan('Reprise après une session expirée');
};
