// Mot de passe à changer — le portail dans un navigateur.
//
// Un compte ouvert avec un mot de passe temporaire doit le changer avant tout
// usage. Jusqu'au 7 décembre 2026, seul l'écran le disait : la fenêtre
// s'affichait, et le portail se chargeait derrière elle — tableau de bord,
// modules, notifications —, tandis que le serveur servait toutes les routes à
// cette session (BPMN S2). Le serveur limite désormais une telle session à
// trois routes ; le portail, lui, doit s'arrêter à la fenêtre, sans quoi chaque
// appel suivant tomberait sur un refus.
//
// Mesuré ici : avant le changement, aucune requête d'API hors des trois routes
// ouvertes, et aucune erreur ; après, la page repart sur une session ordinaire,
// la fenêtre fermée et l'accueil monté.
const puppeteer = require('puppeteer');
const { demarrer, verifier, bilan } = require('./harness');
const messagerie = require('./messagerie-essai');

const AGENT = 'agent.motdepasse@anac.bj';
const NOUVEAU = 'Essai-Change-2026!Nav';
const OUVERTES = new Set(['GET /api/me', 'POST /api/change-password', 'POST /api/logout']);

module.exports = async function motDePasseNavigateurSmoke(port) {
  console.log('\n── Mot de passe à changer : le portail dans un navigateur ──');
  const boite = await messagerie.demarrer();
  const srv = await demarrer({ port, env: boite.env });
  let navigateur = null;
  try {
    await srv.connexion();
    const rang = boite.recus.length;
    const cree = await srv.appel('/api/users', {
      method: 'POST',
      body: JSON.stringify({ email: AGENT, nom: 'ESSAI', prenom: 'Navigateur', role: 'AAC', modules: ['PLAN'] }),
    });
    let message = null;
    for (let i = 0; i < 50 && !message; i += 1) {
      message = boite.recus.slice(rang).filter((m) => m.pour.includes(AGENT)).pop() || null;
      if (!message) await new Promise((r) => { setTimeout(r, 100); });
    }
    const temporaire = (/Mot de passe temporaire\s*:\s*(\S+)/.exec((message && message.texte) || '') || [])[1] || '';
    verifier('compte ouvert, mot de passe temporaire reçu', cree.statut === 200 && !!temporaire,
      `${cree.statut} ${JSON.stringify(cree.corps).slice(0, 100)}`);
    if (!temporaire) return bilan('Mot de passe à changer');

    navigateur = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
      protocolTimeout: 300000,
    });
    const page = await navigateur.newPage();
    await page.setViewport({ width: 1280, height: 900 });

    let suivre = false;
    let etape = 'avant le changement';
    const horsDesOuvertes = [];
    const incidents = [];
    page.on('request', (r) => {
      if (!suivre) return;
      const u = new URL(r.url());
      if (!u.pathname.startsWith('/api/')) return;
      const cle = `${r.method()} ${u.pathname}`;
      // La connexion elle-même part de la page de connexion, avant la session.
      if (cle === 'POST /api/login') return;
      if (etape === 'avant le changement' && !OUVERTES.has(cle)) horsDesOuvertes.push(cle);
    });
    page.on('response', (r) => {
      if (suivre && r.status() >= 400) incidents.push(`[${etape}] ${r.status()} ${r.url().replace(srv.base, '').slice(0, 100)}`);
    });
    page.on('console', (m) => {
      if (suivre && m.type() === 'error') incidents.push(`[${etape}] console : ${m.text().slice(0, 140)}`);
    });
    page.on('pageerror', (e) => {
      if (suivre) incidents.push(`[${etape}] exception : ${String(e.message).slice(0, 140)}`);
    });

    await page.goto(`${srv.base}/login.html`, { waitUntil: 'networkidle2' });
    await page.type('#username', AGENT);
    await page.type('#password', temporaire);
    suivre = true;
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
      page.click('#loginForm button[type="submit"]'),
    ]);

    const avant = await page.evaluate(() => {
      const f = document.getElementById('pwdModal');
      return { url: window.location.pathname, fenetre: !!f && getComputedStyle(f).display !== 'none' };
    });
    verifier('la fenêtre de changement s’ouvre à l’arrivée sur le portail',
      avant.url !== '/login.html' && avant.fenetre, JSON.stringify(avant));
    verifier('avant le changement, le portail n’appelle que les trois routes ouvertes',
      horsDesOuvertes.length === 0, [...new Set(horsDesOuvertes)].slice(0, 6).join(' · '));
    verifier('avant le changement, ni refus ni erreur',
      incidents.length === 0, incidents.slice(0, 4).join(' · '));

    await page.type('#pwdOld', temporaire);
    await page.type('#pwdNew', NOUVEAU);
    await page.type('#pwdConfirm', NOUVEAU);
    etape = 'après le changement';
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(() => null),
      page.click('#pwdSubmit'),
    ]);
    // Le rechargement attendu ; à défaut, laisser au portail le temps de finir.
    await page.waitForFunction(() => {
      const f = document.getElementById('pwdModal');
      return !!f && getComputedStyle(f).display === 'none'
        && (document.getElementById('mainView') || document.body).textContent.trim().length > 0;
    }, { timeout: 15000 }).catch(() => null);
    const apres = await page.evaluate(async () => {
      const f = document.getElementById('pwdModal');
      const moi = await (await fetch('/api/me', { credentials: 'same-origin' })).json();
      const modules = await fetch('/api/modules', { credentials: 'same-origin' });
      return {
        fenetre: !!f && getComputedStyle(f).display !== 'none',
        mustChange: !!(moi.user || {}).mustChange,
        modules: modules.status,
      };
    });
    verifier('après le changement, la fenêtre est fermée et la session est ordinaire',
      !apres.fenetre && !apres.mustChange && apres.modules === 200, JSON.stringify(apres));
    const ensuite = incidents.filter((i) => i.startsWith('[après le changement]'));
    verifier('après le changement, ni refus ni erreur',
      ensuite.length === 0, ensuite.slice(0, 4).join(' · '));
  } finally {
    if (navigateur) await navigateur.close().catch(() => {});
    srv.arreter();
    await boite.arreter();
  }
  return bilan('Mot de passe à changer');
};
