// PLAN dans un navigateur — la suite n° 0.b de l'écran « Planification de la
// Surveillance » (ADR-003, 5.f.17).
//
// Le quatrième écran à recevoir sa suite, et le patron ne change plus : monter
// l'écran, vérifier que la barre porte ce que la source déclare, que toute page
// de l'aiguillage est atteignable, parcourir les pages par de vrais clics, puis
// exercer les gestes **des** pages — volets et fenêtres ouverts puis refermés,
// bascules dans les deux sens, exports capturés par relais.
//
// Aucune écriture : c'est la méthode qui a porté DROITS à son plafond et RAMP à
// 38. Les rondes d'écriture viennent après, une par une, chacune avec
// l'assertion du résultat **en base** et le retour en arrière.
//
// ── La mesure qui a précédé l'écriture ──
//
// Les six pages ont été ouvertes à la main : de **658** caractères (« Workflow »)
// à **9 861** (« Historique »), aucun débordement, **aucun incident de console**.
// Le volet du calendrier, la fenêtre de création et la page de détail d'un plan
// ont été ouverts et refermés un par un, et leurs sélecteurs relevés. Les seuils
// ci-dessous viennent de là.
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const {
  demarrer, verifier, bilan, refusDeclares, adresseDeConsole,
} = require('./harness');

const RACINE = path.join(__dirname, '..', '..');
// La coquille de l'écran, en TypeScript depuis le 15 novembre 2026 (ADR-003,
// n° 5.f.109) : `PLAN_NAV` et l'aiguillage de `planRenderPage` y sont lus.
const SOURCE_NAV = path.join(RACINE, 'frontend', 'planification', 'coquille.ts');

const IDENTIFIANT = 'superadmin@anac.bj';
const MOT_DE_PASSE = 'Aerosup@2026!Uemoa';      // posé par le harnais

// Les pages déclarées, lues dans la source : une liste tenue ici aurait divergé,
// et le contrôle aurait mesuré sa propre liste.
function pagesDeclarees() {
  const texte = fs.readFileSync(SOURCE_NAV, 'utf8');
  const bloc = /const PLAN_NAV(?:: [^=]+)? = \{([\s\S]*?)\n\};/.exec(texte);
  if (!bloc) {
    throw new Error('refus : PLAN_NAV introuvable dans frontend/planification/coquille.ts —'
      + ' le contrôle ne sait plus quelles pages l’écran déclare.');
  }
  const cles = [...bloc[1].matchAll(/^\s+'?([\w-]+)'?:\s*\{/gm)].map((m) => m[1]);
  if (!cles.length) throw new Error('refus : PLAN_NAV ne se lit plus entrée par entrée.');
  return cles;
}

// Les cas de l'aiguillage, et ce qui peut les ouvrir.
function aiguillageEtChemins() {
  const texte = fs.readFileSync(SOURCE_NAV, 'utf8');
  const rendues = [...texte.matchAll(/^\s*case '([\w-]+)': content = (?:rendre\('plan\w+'\)|plan\w+\(\));/gm)].map((m) => m[1]);
  if (!rendues.length) {
    throw new Error('refus : l’aiguillage de planRenderPage ne se lit plus dans coquille.ts.');
  }
  // Une page sans entrée de menu peut rester atteignable : « plan-detail » est
  // ouverte en posant `currentPage`, depuis la table des plans. On lit donc les
  // deux chemins — l'appel nommé, et l'affectation.
  //
  // ── Les deux répertoires de l'écran, pendant sa conversion ──
  //
  // PLAN passe en TypeScript fichier par fichier (ADR-003, 5.c) : ses sources
  // vivent à la fois dans `public/…/js` et dans `frontend/planification`. Ne
  // lire que le premier a fait rougir ce contrôle à la conversion de
  // `pl-plans.js` — « sans chemin : plan-detail » —, l'affectation qui ouvre
  // la page étant partie avec lui (n° 5.f.106). L'écran n'avait rien ; le
  // contrôle devenait aveugle. Il lit donc les deux.
  const ouvrables = new Set();
  const lire = (t) => {
    for (const m of t.matchAll(/planNavigateTo\(\s*'([\w-]+)'/g)) ouvrables.add(m[1]);
    for (const m of t.matchAll(/currentPage\s*=\s*'([\w-]+)'/g)) ouvrables.add(m[1]);
  };
  const js = path.join(RACINE, 'public', 'modules', 'planification', 'js');
  if (fs.existsSync(js)) {
    fs.readdirSync(js).filter((f) => f.endsWith('.js')).forEach((f) => lire(fs.readFileSync(path.join(js, f), 'utf8')));
  }
  (function parcourir(rep) {
    if (!fs.existsSync(rep)) return;
    fs.readdirSync(rep, { withFileTypes: true }).forEach((e) => {
      const c = path.join(rep, e.name);
      if (e.isDirectory()) parcourir(c);
      else if (/\.tsx?$/.test(e.name)) lire(fs.readFileSync(c, 'utf8'));
    });
  }(path.join(RACINE, 'frontend', 'planification')));
  return { rendues, ouvrables: [...ouvrables] };
}

// ── Ce que les gestes en ligne écrivent dans l'état ──
//
// Les gabarits de PLAN écrivent leurs gestes en texte — `PLAN_STATE.calendarYear--`,
// `PLAN_STATE.filters.domaine=this.value` —, que tsc ne lit pas. L'état est
// déclaré, champ par champ, dans `frontend/planification/etat.ts` (n° 5.f.110) :
// un geste qui écrirait un champ mal nommé poserait en silence une donnée que
// personne ne lit. Ce contrôle confronte chaque nom écrit à la déclaration, et
// chaque remise à zéro d'un jeu de filtres à la liste de ses clés.
const SOURCE_ETAT = path.join(RACINE, 'frontend', 'planification', 'etat.ts');

function etatDeclare() {
  const texte = fs.readFileSync(SOURCE_ETAT, 'utf8');
  const bloc = /export interface EtatPlan \{([\s\S]*?)\n\}/.exec(texte);
  if (!bloc) throw new Error('refus : EtatPlan introuvable dans frontend/planification/etat.ts.');
  const champs = [...bloc[1].matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]);
  const cles = (nom) => {
    const t = new RegExp(`export type ${nom} = Record<([^>]*?), string>;`).exec(texte);
    if (!t) throw new Error(`refus : ${nom} introuvable dans frontend/planification/etat.ts.`);
    return [...t[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  };
  if (champs.length < 10) throw new Error('refus : EtatPlan ne se lit plus champ par champ.');
  return { champs, filters: cles('FiltresPlan'), calFilters: cles('FiltresCal') };
}

function ecrituresEnLigne() {
  const fichiers = [path.join(RACINE, 'public', 'modules', 'planification', 'index.html')];
  (function parcourir(rep) {
    fs.readdirSync(rep, { withFileTypes: true }).forEach((e) => {
      const c = path.join(rep, e.name);
      if (e.isDirectory()) parcourir(c);
      else if (/\.ts$/.test(e.name) && !/\.d\.ts$/.test(e.name)) fichiers.push(c);
    });
  }(path.join(RACINE, 'frontend', 'planification')));
  const chemins = [];
  const remises = [];
  fichiers.forEach((f) => {
    const t = fs.readFileSync(f, 'utf8');
    const ou = path.relative(RACINE, f);
    for (const m of t.matchAll(/PLAN_STATE\.(\w+)(?:\.(\w+))?/g)) chemins.push({ ou, champ: m[1], cle: m[2] });
    for (const m of t.matchAll(/PLAN_STATE\.(filters|calFilters)\s*=\s*\{([^}]*)\}/g)) {
      remises.push({ ou, jeu: m[1], cles: [...m[2].matchAll(/(\w+)\s*:/g)].map((x) => x[1]) });
    }
  });
  return { chemins, remises };
}

module.exports = async function planificationNavigateurSmoke(port) {
  console.log('\n── PLAN : l’écran « Planification de la Surveillance » dans un navigateur ──');

  const srv = await demarrer({ port });
  let navigateur = null;
  const incidents = [];
  try {
    // Délai de protocole : voir la raison dans `surv.smoke.js` (n° 5.f.30) —
    // une campagne de huit suites de navigateur a dépassé le défaut.
    navigateur = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
      protocolTimeout: 300000,
    });
    const mouchard = process.env.OASIS_MOUCHARD
      ? require(path.join(RACINE, 'scripts', 'relever-gestes.js')).MOUCHARD : null;
    const page = await navigateur.newPage();
    if (mouchard) await page.evaluateOnNewDocument(mouchard);
    await page.setViewport({ width: 1440, height: 900 });

    let plan = false;
    let etape = 'montage';
    // ── Les refus que la ronde provoque exprès ──
    //
    // Même mécanisme que SURV (n° 5.f.26) et RAMP : un refus **déclaré** par
    // code, méthode et chemin n'est pas un incident — c'est une preuve. Tout
    // autre 4xx en reste un. *Déclarer n'est pas filtrer : la déclaration nomme
    // ce qu'on attend, et laisse rougir le reste.*
    const REFUS_ATTENDUS = [
      {
        code: 400, methode: 'POST', chemin: /\/risk-profiles$/,
        pourquoi: 'la route existe depuis le 4 novembre 2026 (décision de la'
          + ' maîtrise d’ouvrage, n° 5.f.65) : ce 400 est celui que la ronde'
          + ' **provoque** en postant un corps vide, pour montrer que le schéma'
          + ' refuse ce qui n’a ni organisme, ni secteur, ni niveau. La'
          + ' déclaration portait auparavant un 404 et disait qu’aucune route ne'
          + ' servait : elle est devenue fausse le jour où l’on a écrit la'
          + ' route, et c’est ce garde-ci qui l’a dit. Contrôle « le geste'
          + ' d’enregistrement du profil atteint sa route, et un corps vide y'
          + ' est refusé ».',
      },
    ];
    // Un refus déclaré laisse aussi une trace en console — « Failed to load
    // resource : … 400 ». Son texte ne dit pas l'adresse, mais sa `location`
    // la porte. La règle vit dans le harnais (`refusDeclares`) : la ligne de console se
    // confronte aux déclarations par son adresse, et non au code d'une réponse
    // que Puppeteer peut rendre après elle (15 novembre 2026).
    const refusVus = refusDeclares(REFUS_ATTENDUS);
    page.on('console', (m) => {
      if (!plan || m.type() !== 'error') return;
      const texte = m.text();
      if (refusVus.console(texte, adresseDeConsole(m))) return;
      incidents.push(`[${etape}] console : ${texte.slice(0, 160)}`);
    });
    page.on('pageerror', (e) => {
      if (plan) incidents.push(`[${etape}] exception : ${String(e.message).slice(0, 160)}`);
    });
    page.on('requestfailed', (r) => {
      if (plan) incidents.push(`[${etape}] requête : ${r.url().slice(0, 120)} (${(r.failure() || {}).errorText || 'sans motif'})`);
    });
    // L'écouteur des réponses existait déjà — j'avais commencé par en ajouter
    // un second, qui dispensait les refus déclarés tandis que celui-ci les
    // signalait encore : deux écouteurs sur le même événement, dont un seul
    // savait. C'est lui qu'on instruit.
    page.on('response', (r) => {
      if (!plan || r.status() < 400) return;
      const chemin = r.url().replace(srv.base, '');
      if (refusVus.reponse(r.status(), r.request().method(), chemin)) return;
      // La méthode est dite : un chemin seul ne dit pas quelle déclaration
      // aurait dû couvrir le refus.
      incidents.push(`[${etape}] ${r.request().method()} ${r.status()} ${chemin.slice(0, 120)}`);
    });

    await page.goto(`${srv.base}/login.html`, { waitUntil: 'networkidle2' });
    await page.type('#username', IDENTIFIANT);
    await page.type('#password', MOT_DE_PASSE);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
      page.click('#loginForm button[type="submit"]'),
    ]);
    plan = true;
    await page.goto(`${srv.base}/modules/planification/index.html`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('.nav-btn[data-page]', { timeout: 20000 }).catch(() => {});
    await page.waitForFunction(
      () => {
        const el = document.getElementById('planPageContent');
        return el && el.textContent.trim().length > 200;
      },
      { timeout: 20000 },
    ).catch(() => { /* le contrôle qui suit le dira */ });

    const monte = await page.evaluate(() => ({
      pages: [...document.querySelectorAll('.nav-btn[data-page]')].map((b) => b.dataset.page),
      contenu: (document.getElementById('planPageContent') || { textContent: '' }).textContent.trim().length,
      retour: document.querySelectorAll('.oasis-back-btn').length,
      mort: document.querySelectorAll('.btn-back-portal').length,
    }));
    verifier('l’écran PLAN se monte, avec sa barre et son contenu',
      monte.pages.length > 0 && monte.contenu > 200
      && monte.retour === 1 && monte.mort === 0,
      JSON.stringify(monte));

    let declarees = [];
    let refus = null;
    try { declarees = pagesDeclarees(); } catch (e) { refus = e.message; }
    const manquantes = declarees.filter((p) => !monte.pages.includes(p));
    const inattendues = monte.pages.filter((p) => !declarees.includes(p));
    verifier('la barre de PLAN porte exactement les pages que la source déclare',
      !refus && declarees.length > 0 && !manquantes.length && !inattendues.length,
      refus || `${declarees.length} déclarées`
        + `${manquantes.length ? ` — absentes : ${manquantes.join(', ')}` : ''}`
        + `${inattendues.length ? ` — inattendues : ${inattendues.join(', ')}` : ''}`);

    let aiguillage = null;
    let refusAiguillage = null;
    try { aiguillage = aiguillageEtChemins(); } catch (e) { refusAiguillage = e.message; }
    if (refusAiguillage) {
      verifier('toute page de PLAN que l’aiguillage rend est atteignable', false, refusAiguillage);
    } else {
      const sansChemin = aiguillage.rendues
        .filter((p) => !declarees.includes(p) && !aiguillage.ouvrables.includes(p));
      verifier('toute page de PLAN que l’aiguillage rend est atteignable',
        sansChemin.length === 0,
        sansChemin.length ? `sans chemin : ${sansChemin.join(', ')}`
          : `${aiguillage.rendues.length} cas rendus, ${aiguillage.ouvrables.length} ouvrable(s)`);
    }

    {
      let refusEtat = null;
      let declare = null;
      let lus = { chemins: [], remises: [] };
      try { declare = etatDeclare(); lus = ecrituresEnLigne(); } catch (e) { refusEtat = e.message; }
      const inconnus = [];
      if (declare) {
        lus.chemins.forEach(({ ou, champ, cle }) => {
          if (!declare.champs.includes(champ)) inconnus.push(`${ou} : PLAN_STATE.${champ}`);
          else if (cle && declare[champ] && !declare[champ].includes(cle)) inconnus.push(`${ou} : PLAN_STATE.${champ}.${cle}`);
        });
        lus.remises.forEach(({ ou, jeu, cles }) => {
          const attendu = [...declare[jeu]].sort().join(',');
          if ([...cles].sort().join(',') !== attendu) inconnus.push(`${ou} : PLAN_STATE.${jeu} remis à {${cles.join(', ')}}`);
        });
      }
      verifier('les gestes en ligne de PLAN n’écrivent que des champs que l’état déclare',
        !refusEtat && lus.chemins.length > 0 && inconnus.length === 0,
        refusEtat || (inconnus.length ? inconnus.join(' ; ')
          : `${lus.chemins.length} écritures, ${lus.remises.length} remise(s) à zéro, ${declare.champs.length} champs déclarés`));
    }

    // ── Les six pages, par de vrais clics ──
    const vues = {};
    const ouvrir = (cle) => page.evaluate(
      (c) => document.querySelector(`.nav-btn[data-page="${c}"]`)?.click(), cle,
    );
    const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
    for (const cle of monte.pages) {
      etape = cle;
      /* eslint-disable no-await-in-loop */
      await ouvrir(cle);
      await attendre(2400);
      vues[cle] = await page.evaluate(() => {
        const z = document.getElementById('planPageContent');
        return {
          longueur: z ? z.textContent.trim().length : 0,
          debord: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          // L'empreinte est prise sur ce que la page **tabule**, et non sur son
          // préfixe de texte : le haut d'une page est souvent commun à toutes,
          // et un préfixe y rendrait des jumelles qui n'en sont pas (5.f.14).
          empreinte: z
            ? `${z.textContent.trim().length}:${z.querySelectorAll('[onclick]').length}`
            : '',
        };
      });
    }
    etape = 'pages';

    const maigres = Object.entries(vues).filter(([, v]) => v.longueur < 200)
      .map(([c, v]) => `${c}=${v.longueur}`);
    verifier('chaque page de PLAN se remplit',
      maigres.length === 0,
      maigres.length ? `trop maigres : ${maigres.join(', ')}`
        : Object.entries(vues).map(([c, v]) => `${c}=${v.longueur}`).join(' '));

    const empreintes = Object.entries(vues).map(([c, v]) => [c, v.empreinte]);
    const jumelles = [];
    for (let i = 0; i < empreintes.length; i += 1) {
      for (let j = i + 1; j < empreintes.length; j += 1) {
        if (empreintes[i][1] === empreintes[j][1]) jumelles.push(`${empreintes[i][0]}=${empreintes[j][0]}`);
      }
    }
    verifier('les pages de PLAN diffèrent les unes des autres',
      jumelles.length === 0, jumelles.join(', ') || `${empreintes.length} pages distinctes`);

    const debordantes = Object.entries(vues).filter(([, v]) => v.debord > 0)
      .map(([c, v]) => `${c}=${v.debord}px`);
    verifier('aucune page de PLAN ne déborde à droite',
      debordantes.length === 0, debordantes.join(', ') || 'aucun débordement');

    // ── Le volet du calendrier, et ses trois gestes ──
    etape = 'calendrier';
    await ouvrir('dashboard');
    await attendre(2400);
    const calendrier = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const r = {};
      const volet = () => (document.getElementById('planVolet') || { innerHTML: '' }).innerHTML.length;
      r.avant = volet();
      document.querySelector('[onclick^="planChoisirCarte"]')?.click();
      await a(1400);
      document.querySelector('[onclick^="planResetFilters"]')?.click();
      await a(1400);
      document.querySelector('[onclick^="planOuvrirCalendrier"]')?.click();
      await a(2800);
      r.ouvert = volet();
      // Les trois gestes du calendrier : changer d'année, défiler, revenir à
      // aujourd'hui. Chacun redessine le volet, et l'on vérifie qu'il reste
      // garni — un geste qui viderait le volet passerait sinon.
      const annee = document.querySelector('#planVolet [onclick^="planCalAnnee"]');
      if (annee) { annee.click(); await a(1600); }
      r.apresAnnee = volet();
      const defiler = document.querySelector('#planVolet [onclick^="planCalDefiler"]');
      if (defiler) { defiler.click(); await a(1600); }
      r.apresDefilement = volet();
      const aujourdhui = document.querySelector('#planVolet [onclick^="planCalAujourdhui"]');
      if (aujourdhui) { aujourdhui.click(); await a(1600); }
      r.apresAujourdhui = volet();
      document.querySelector('[onclick^="planFermerCalendrier"]')?.click();
      await a(1600);
      r.ferme = volet();
      return r;
    });
    verifier('le volet du calendrier s’ouvre garni, ses trois gestes le redessinent, et il se referme',
      calendrier.avant === 0 && calendrier.ouvert > 500
      && calendrier.apresAnnee > 500 && calendrier.apresDefilement > 500
      && calendrier.apresAujourdhui > 500 && calendrier.ferme === 0,
      JSON.stringify(calendrier));

    // ── Les fenêtres : ouvertes, refermées, et rien enregistré ──
    etape = 'fenetres';
    const fenetres = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const r = {};
      const modal = () => (document.getElementById('planModal') || { innerHTML: '' }).innerHTML.length;
      const ouvrirPage = async (c) => {
        document.querySelector(`.nav-btn[data-page="${c}"]`)?.click();
        await a(2400);
      };
      const ronde = async (geste) => {
        const b = document.querySelector(`[onclick^="${geste}"]`);
        if (!b) return null;
        b.click();
        await a(2400);
        const ouverte = modal();
        document.querySelector('[onclick^="planCloseModal"]')?.click();
        await a(1500);
        return [ouverte, modal()];
      };
      await ouvrirPage('prestataires');
      r.prestBasculer = !!document.querySelector('[onclick^="planPrestBasculer"]');
      document.querySelector('[onclick^="planPrestBasculer"]')?.click();
      await a(1500);
      r.profilRisque = await ronde('planShowAddRiskProfileModal');
      await ouvrirPage('plans');
      r.creation = await ronde('planShowCreateModal');
      r.edition = await ronde('planShowEditModal');
      // ── L'accordéon ne retire aucune ligne, et c'est le quatrième du genre ──
      //
      // Premier essai : compter les lignes de la table. Elles étaient **34
      // avant, 34 pendant, 34 après** — `planAccBasculer` bascule une classe
      // `expanded` sur son conteneur et pose `aria-expanded` sur son en-tête. Le
      // dépliage est affaire de rendu, non de document.
      //
      // Après `.ramp-slider` qui survit à la fermeture, le haut d'une page pris
      // pour son panneau, et les lignes d'un regroupement replié : c'est la
      // quatrième fois qu'une assertion vise la grandeur **la plus visible**
      // plutôt que celle que le code change. Ici le code la **nomme** —
      // `aria-expanded` —, et c'est de surcroît la propriété que lit un lecteur
      // d'écran. *La bonne assertion est souvent écrite dans le geste lui-même.*
      const entete = () => document.querySelector('#planPageContent .act-acc-header');
      const etat = () => (entete() || { getAttribute: () => null }).getAttribute('aria-expanded');
      r.lignes = document.querySelectorAll('#planPageContent tbody tr').length;
      r.accAvant = etat();
      entete()?.click();
      await a(1400);
      r.accApres = etat();
      entete()?.click();
      await a(1400);
      r.accRendu = etat();
      // Et sa variante clavier : le même geste, par Entrée. Un en-tête qui se
      // clique mais ne répond pas au clavier n'est pas un bouton.
      const e = entete();
      if (e) {
        e.focus();
        e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await a(1400);
      }
      r.accClavier = etat();
      document.querySelector('[onclick^="planTogglePrestRow"]')?.click();
      await a(1400);
      document.querySelector('[onclick^="_planSortBy"]')?.click();
      await a(1400);
      r.lignesApresTri = document.querySelectorAll('#planPageContent tbody tr').length;
      return r;
    });
    verifier('les fenêtres de PLAN s’ouvrent garnies et se referment par leur geste',
      !!fenetres.creation && fenetres.creation[0] > 500 && fenetres.creation[1] === 0
      && !!fenetres.profilRisque && fenetres.profilRisque[0] > 200
      && fenetres.profilRisque[1] === 0,
      JSON.stringify({ creation: fenetres.creation, edition: fenetres.edition,
        profilRisque: fenetres.profilRisque }));
    verifier('l’accordéon des plans se déplie et se replie, à la souris comme au clavier',
      fenetres.lignes > 0
      && fenetres.accApres !== fenetres.accAvant
      && fenetres.accRendu === fenetres.accAvant
      && fenetres.accClavier === fenetres.accApres
      && fenetres.lignesApresTri > 0,
      JSON.stringify({ lignes: fenetres.lignes, avant: fenetres.accAvant,
        apres: fenetres.accApres, rendu: fenetres.accRendu,
        clavier: fenetres.accClavier, apresTri: fenetres.lignesApresTri }));

    // ── La page de détail d'un plan, qu'aucun menu n'offre ──
    etape = 'detail';
    const detail = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const r = {};
      const z = () => (document.getElementById('planPageContent') || { textContent: '' }).textContent.trim().length;
      r.avant = z();
      document.querySelector('[onclick^="planOpenDetail"]')?.click();
      await a(2800);
      r.detail = z();
      r.gestes = [...new Set([...document.querySelectorAll('#planPageContent [onclick]')]
        .map((e) => (/^\s*([A-Za-z_$][\w$.]*)/.exec(e.getAttribute('onclick') || '') || [])[1])
        .filter(Boolean))];
      // Les fenêtres du détail : le commentaire de validation et celui du plan.
      const modal = () => (document.getElementById('planModal') || { innerHTML: '' }).innerHTML.length;
      for (const geste of ['planShowValidationComment', 'planShowCommentModal', 'planShowWorkflowHistory']) {
        const b = document.querySelector(`[onclick^="${geste}"]`);
        if (!b) continue;
        b.click();
        /* eslint-disable no-await-in-loop */
        await a(2200);
        r[geste] = modal();
        document.querySelector('[onclick^="planCloseModal"]')?.click();
        await a(1400);
      }
      document.querySelector('#planPageContent [onclick^="planAccBasculer"]')?.click();
      await a(1400);
      // Retour aux plans par la barre du détail.
      document.querySelector('#planPageContent [onclick^="planNavigateTo"]')?.click();
      await a(2400);
      r.retour = z();
      return r;
    });
    verifier('la page de détail d’un plan s’ouvre, offre ses gestes, et la barre y ramène',
      detail.detail > 1000 && detail.detail !== detail.avant
      && (detail.gestes || []).includes('planExportPDF')
      && detail.retour > 200,
      JSON.stringify({ avant: detail.avant, detail: detail.detail,
        retour: detail.retour, gestes: (detail.gestes || []).length }));

    // ── « Mes activités » et l'historique ──
    etape = 'mes-activites';
    const divers = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const r = {};
      document.querySelector('.nav-btn[data-page="mes-activites"]')?.click();
      await a(2600);
      r.mesActivites = (document.getElementById('planPageContent') || { textContent: '' })
        .textContent.trim().length;
      document.querySelector('[onclick^="planMaReinit"]')?.click();
      await a(1500);
      const ouvrir = document.querySelector('[onclick^="planMaOuvrir"]');
      r.boutonOuvrir = !!ouvrir;
      if (ouvrir) { ouvrir.click(); await a(2200); }
      r.apresOuverture = (document.getElementById('planPageContent') || { textContent: '' })
        .textContent.trim().length;
      return r;
    });
    verifier('« Mes activités » se remplit et ses gestes répondent',
      divers.mesActivites > 200 && divers.apresOuverture > 200,
      JSON.stringify(divers));

    // ── L'export de l'historique, capturé par relais ──
    //
    // Comme ceux de SURV et de RAMP, il compose son document dans le navigateur.
    // On capture le **produit** ; ce que cela ne prouve pas est dit en 5.f.12 —
    // ni l'ouverture de la fenêtre, ni l'enregistrement du fichier.
    etape = 'historique';
    await ouvrir('historique');
    await attendre(2600);
    const produit = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const recu = { fenetres: [], blobs: 0 };
      const vraiOpen = window.open;
      const vraiURL = URL.createObjectURL;
      window.open = () => {
        const f = { html: '' };
        recu.fenetres.push(f);
        return {
          document: { write: (h) => { f.html += String(h || ''); }, close: () => {} },
          focus: () => {}, print: () => {}, close: () => {},
        };
      };
      URL.createObjectURL = (b) => { recu.blobs += 1; return vraiURL.call(URL, b); };
      document.querySelector('[onclick^="planExportPDF"]')?.click();
      await a(2200);
      window.open = vraiOpen;
      URL.createObjectURL = vraiURL;
      return { documents: recu.fenetres.map((f) => f.html.length), blobs: recu.blobs };
    });
    verifier('l’export de l’historique remet un document à son mécanisme',
      (produit.documents || []).some((n) => n > 500) || produit.blobs > 0,
      JSON.stringify(produit));

    // ══════════════════════════════════════════════════════════════════
    //  La ronde d'un plan, de la création à la décision
    // ══════════════════════════════════════════════════════════════════
    //
    // PLAN était à **21 gestes sur 94**, et *tout ce qui écrit* y était non
    // exercé. C'est l'écran le plus exposé du dépôt : un plan de surveillance
    // est l'acte par lequel une AAC engage son programme de l'année, et son
    // circuit — rédiger, soumettre, commenter, décider — n'avait aucune preuve.
    //
    // ── Le patron, repris de la ronde du POI de RAMP ──
    //
    // Chaque palier est **relu chez le serveur**, et la ronde ne laisse rien.
    // Elle commence par relever ce qu'elle hérite : neuf fois cette semaine un
    // geste a été posé sur un état supposé, et la règle est maintenant écrite
    // dans chaque ronde.
    etape = 'ronde d’un plan';
    await ouvrir('plans');
    await attendre(2500);
    const rondePlan = await page.evaluate(async (api) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const jget = async (u) => (await (await fetch(api + u, { credentials: 'same-origin' })).json());
      const env = async (url, methode, corps) => {
        const rep = await fetch(api + url, {
          method: methode, credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          ...(corps ? { body: JSON.stringify(corps) } : {}),
        });
        return rep.status;
      };
      const plans = async () => {
        const r = await jget('/plans');
        return Array.isArray(r) ? r : (r.plans || []);
      };
      const oui = async () => {
        await a(900);
        const b = document.querySelector('.oasis-confirm-oui');
        if (!b) return false;
        b.click();
        await a(3000);
        return true;
      };
      const S = () => window.PLAN_STATE || {};
      const poser = async (id, v, ev) => {
        const e = document.getElementById(id);
        if (!e) return false;
        e.value = v;
        e.dispatchEvent(new Event(ev || 'input', { bubbles: true }));
        await a(500);
        return true;
      };
      const modale = () => document.querySelector('.modal-overlay, .plan-modal-overlay, .oasis-modal');

      o.herite = { page: S().currentPage };
      o.deja = (await plans()).length;

      // ── 1. La création : le formulaire, et ce que le serveur en garde ──
      await essai('creation', async () => {
        const d = {};
        const bouton = document.querySelector('[onclick^="planShowCreateModal"]');
        d.bouton = !!bouton;
        bouton?.click();
        await a(2500);
        d.champs = 0;
        if (await poser('planTitre', 'Plan de la ronde automatique')) d.champs += 1;
        if (await poser('planAnnee', '2027', 'change')) d.champs += 1;
        const type = document.getElementById('planType');
        d.listeType = !!type;
        if (type) {
          type.value = 'periodique';
          type.dispatchEvent(new Event('change', { bubbles: true }));
          await a(500);
          d.champs += 1;
        }
        // Le domaine et le secteur viennent des référentiels : on prend les
        // premiers que la liste propose, et l'on relève lesquels.
        const dom = document.getElementById('planDomaine');
        const sec = document.getElementById('planSecteur');
        d.domaines = dom ? dom.options.length : 0;
        d.secteurs = sec ? sec.options.length : 0;
        if (dom && dom.options.length > 1) {
          dom.value = dom.options[1].value;
          dom.dispatchEvent(new Event('change', { bubbles: true }));
          await a(800);
        }
        const sec2 = document.getElementById('planSecteur');
        if (sec2 && sec2.options.length > 1) {
          sec2.value = sec2.options[1].value;
          sec2.dispatchEvent(new Event('change', { bubbles: true }));
          await a(800);
        }
        document.querySelector('[onclick^="planCreatePlan"]')?.click();
        await a(4500);
        const liste = await plans();
        d.apres = liste.length;
        const mien = liste.find((p) => /ronde automatique/.test(p.titre || ''));
        o.planId = (mien || {}).id;
        d.titre = (mien || {}).titre;
        d.annee = (mien || {}).annee;
        d.type = (mien || {}).type;
        d.statut = (mien || {}).statut;
        d.version = (mien || {}).version;
        return d;
      });

      // ── 2. La modification : le même plan, un autre intitulé ──
      await essai('modification', async () => {
        const d = {};
        const editer = [...document.querySelectorAll('[onclick^="planShowEditModal"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.bouton = !!editer;
        editer?.click();
        await a(2500);
        d.titreRepris = (document.getElementById('editPlanTitre') || {}).value;
        await poser('editPlanTitre', 'Plan de la ronde automatique — amendé');
        await poser('editPlanAnnee', '2028', 'change');
        const enregistrer = [...document.querySelectorAll('[onclick^="planUpdatePlan"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.boutonEnregistrer = !!enregistrer;
        enregistrer?.click();
        await a(4500);
        const mien = (await plans()).find((p) => p.id === o.planId) || {};
        d.titre = mien.titre;
        d.annee = mien.annee;
        // Modifier n'est pas soumettre : le statut n'a pas bougé.
        d.statut = mien.statut;
        return d;
      });

      // ── 3. La soumission : une confirmation qui récapitule, puis l'acte ──
      //
      // ── La règle du module, lue et non combattue ──
      //
      // `canSubmit = canEdit && activites.length > 0` : **un plan sans activité
      // ne se soumet pas.** Mon premier tir cherchait le bouton sur un plan
      // vide, et il n'y en avait pas — trois contrôles rouges pour une règle
      // que la source écrit noir sur blanc.
      //
      // La ronde sème donc une activité **par la route**. Le formulaire
      // d'activité — ses cascades de secteur et de thèmes — fera son propre
      // tour : ici il n'est pas le sujet, et semer par la route ce qu'on ne
      // mesure pas est la pratique du dépôt depuis la ronde des statistiques.
      await essai('soumission', async () => {
        const d = {};
        d.semisActivite = await env(`/plans/${o.planId}/activites`, 'POST', {
          objet: 'Activité semée par la ronde', date_debut: '2028-03-02',
          date_fin: '2028-03-06', priorite: 'normale', statut: 'planifiee',
        });
        if (typeof window.planLoadData === 'function') await window.planLoadData();
        await a(2500);
        if (typeof window.planOpenDetail === 'function') await window.planOpenDetail(o.planId);
        await a(3500);
        d.detail = (S().selectedPlan || {}).id === o.planId;
        d.activites = ((S().selectedPlan || {}).activites || []).length;
        const soumettre = [...document.querySelectorAll('[onclick^="planSubmit"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.bouton = !!soumettre;
        soumettre?.click();
        await a(2500);
        d.modale = !!modale();
        // La fenêtre récapitule le plan et son nombre d'activités.
        const texte = modale() ? (modale().textContent || '') : '';
        d.recapitule = /ronde automatique/.test(texte);
        const confirmer = [...document.querySelectorAll('[onclick^="planConfirmSubmit"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.boutonConfirmer = !!confirmer;
        confirmer?.click();
        await a(5000);
        const mien = (await plans()).find((p) => p.id === o.planId) || {};
        d.statut = mien.statut;
        d.soumisLe = !!mien.soumis_le;
        return d;
      });

      // ── 4. Un commentaire de validation, ajouté puis retiré ──
      await essai('commentaire', async () => {
        const d = {};
        const commentaires = async () => {
          const r = await jget(`/plans/${o.planId}/commentaires`).catch(() => null);
          if (Array.isArray(r)) return r;
          return (r && (r.commentaires || r.liste)) || [];
        };
        d.avant = (await commentaires()).length;
        const ajouter = [...document.querySelectorAll('[onclick^="planShowCommentModal"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.bouton = !!ajouter;
        ajouter?.click();
        await a(2500);
        d.champ = !!document.getElementById('commentContenu');
        // Un commentaire vide ne s'enregistre pas : la fonction s'arrête avant
        // l'appel. On l'éprouve, puis on écrit.
        document.querySelector('[onclick^="planCreateComment"]')?.click();
        await a(2000);
        d.apresVide = (await commentaires()).length;
        await poser('commentContenu', 'Observation de la ronde : échéances à préciser.');
        document.querySelector('[onclick^="planCreateComment"]')?.click();
        await a(4500);
        const l = await commentaires();
        d.apres = l.length;
        d.contenu = (l[0] || {}).contenu;
        o.commentId = (l[0] || {}).id;

        // Le retrait, sur confirmation du socle.
        const retirer = [...document.querySelectorAll('[onclick^="planDeleteComment"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.commentId || 'zzz'));
        d.boutonRetirer = !!retirer;
        retirer?.click();
        d.retraitConfirme = await oui();
        await a(1500);
        d.apresRetrait = (await commentaires()).length;
        return d;
      });

      // ── 5. La décision : valider, par la confirmation qui la reprend ──
      await essai('decision', async () => {
        const d = {};
        // ── La décision vit sur la page « workflow », non sur le détail ──
        //
        // `planValidate` est rendu par `pl-validation.js`, qui tient la page du
        // circuit : c'est là que le valideur voit ce qui l'attend. Je le
        // cherchais sur le détail du plan, où il n'a jamais été.
        document.querySelector('.nav-btn[data-page="workflow"]')?.click();
        await a(3500);
        d.page = S().currentPage;
        const valider = [...document.querySelectorAll('[onclick*="planValidate("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.bouton = !!valider;
        valider?.click();
        await a(2500);
        d.modale = !!modale();
        d.brouillon = !!window._planDecisionDraft;
        const appliquer = document.querySelector('[onclick^="planApplyDecision"]');
        d.boutonAppliquer = !!appliquer;
        appliquer?.click();
        await a(5000);
        const mien = (await plans()).find((p) => p.id === o.planId) || {};
        d.statut = mien.statut;
        d.valideLe = !!(mien.valide_le || mien.validation_le);
        // Le brouillon de décision est rendu : il ne traîne pas d'un plan à
        // l'autre.
        d.brouillonRendu = !window._planDecisionDraft;
        return d;
      });

      // ── 6. La ronde retire son plan ──
      await essai('menage', async () => {
        const d = {};
        d.suppression = await env(`/plans/${o.planId}`, 'DELETE');
        d.restants = (await plans()).length;
        d.rendueAuDepart = d.restants === o.deja;
        return d;
      });
      return o;
    }, '/api/m/planification');

    {
      const R = rondePlan;
      const Cr = R.creation || {};
      const Mo = R.modification || {};
      const So = R.soumission || {};
      const Co = R.commentaire || {};
      const De = R.decision || {};
      const Me = R.menage || {};
      verifier('un plan se crée par son formulaire, et le serveur le porte en brouillon avec son intitulé, son année et son type',
        Cr.bouton === true && Cr.champs === 3
        && Cr.listeType === true && Cr.domaines >= 2 && Cr.secteurs >= 2
        && Cr.apres === R.deja + 1 && !!R.planId
        && Cr.titre === 'Plan de la ronde automatique'
        && String(Cr.annee) === '2027' && Cr.type === 'periodique'
        // La version n'est pas rendue par la liste des plans : ne pas
        // l'exiger d'une source qui ne la porte pas.
        && Cr.statut === 'brouillon',
        JSON.stringify(Cr).slice(0, 420));
      verifier('le formulaire rouvert porte ce qui a été enregistré, la modification part en base, et modifier n’est pas soumettre',
        Mo.bouton === true && Mo.titreRepris === 'Plan de la ronde automatique'
        && Mo.boutonEnregistrer === true
        && Mo.titre === 'Plan de la ronde automatique — amendé'
        && String(Mo.annee) === '2028'
        // Le statut n'a pas bougé : c'est l'autre moitié du contrôle.
        && Mo.statut === 'brouillon',
        JSON.stringify(Mo));
      verifier('la soumission passe par une confirmation qui récapitule le plan, et le serveur l’inscrit soumis',
        So.semisActivite === 200 && So.detail === true && So.activites === 1
        && So.bouton === true
        && So.modale === true && So.recapitule === true
        && So.boutonConfirmer === true
        // Le statut **est** le fait. La liste des plans ne rend pas
        // d'horodatage de soumission : ne pas l'exiger d'une source qui ne le
        // porte pas (même leçon que la version, trois phases plus haut).
        && So.statut === 'soumis',
        JSON.stringify(So));
      verifier('un commentaire vide ne s’enregistre pas, puis un commentaire s’ajoute chez le serveur et se retire sur confirmation',
        Co.bouton === true && Co.champ === true
        && Co.apresVide === Co.avant
        && Co.apres === Co.avant + 1
        && /échéances/.test(String(Co.contenu || ''))
        && Co.boutonRetirer === true && Co.retraitConfirme === true
        && Co.apresRetrait === Co.avant,
        JSON.stringify(Co).slice(0, 400));
      verifier('la validation passe par une confirmation qui reprend la décision, le serveur valide le plan, et le brouillon de décision est rendu',
        De.page === 'workflow'
        && De.bouton === true && De.modale === true && De.brouillon === true
        && De.boutonAppliquer === true
        && De.statut === 'valide' && De.brouillonRendu === true,
        JSON.stringify(De));
      verifier('la ronde du plan retire ce qu’elle a créé, et le module revient à son compte',
        Me.suppression === 200 && Me.rendueAuDepart === true,
        JSON.stringify(Me));
    }

    // ══════════════════════════════════════════════════════════════════
    //  La saisie d'une activité, et la fin de vie d'un plan
    // ══════════════════════════════════════════════════════════════════
    //
    // Le tour précédent a semé son activité **par la route**, faute de pouvoir
    // soumettre un plan vide. Celui-ci la saisit **par le formulaire** — c'est
    // le cœur de la saisie du module, et la seule cascade de l'écran : choisir
    // un secteur fait paraître la table des sous-activités et de leurs thèmes,
    // et rien ne se coche avant.
    //
    // Puis la fin de vie du plan : archivé, et supprimé — par les boutons de
    // l'écran, non par la route.
    etape = 'activité d’un plan';
    await ouvrir('plans');
    await attendre(2500);
    const rondeAct = await page.evaluate(async (api) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const jget = async (u) => (await (await fetch(api + u, { credentials: 'same-origin' })).json());
      const env = async (url, methode, corps) => {
        const rep = await fetch(api + url, {
          method: methode, credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          ...(corps ? { body: JSON.stringify(corps) } : {}),
        });
        let b = null; try { b = await rep.json(); } catch { /* vide */ }
        return { statut: rep.status, corps: b };
      };
      const plans = async () => {
        const r = await jget('/plans');
        return Array.isArray(r) ? r : (r.plans || []);
      };
      const oui = async () => {
        await a(900);
        const b = document.querySelector('.oasis-confirm-oui');
        if (!b) return false;
        b.click();
        await a(3500);
        return true;
      };
      const S = () => window.PLAN_STATE || {};
      const act = () => ((S().selectedPlan || {}).activites || []);
      const poser = async (id, v, ev) => {
        const e = document.getElementById(id);
        if (!e) return false;
        e.value = v;
        e.dispatchEvent(new Event(ev || 'input', { bubbles: true }));
        await a(600);
        return true;
      };

      // ── 1. Un plan semé par la route : il n'est pas le sujet ──
      o.deja = (await plans()).length;
      const cree = await env('/plans', 'POST', {
        titre: 'Plan de la ronde des activités', annee: 2029,
        type: 'periodique', domaine_id: '', secteur_id: '',
      });
      o.semis = cree.statut;
      if (typeof window.planLoadData === 'function') await window.planLoadData();
      await a(2500);
      const mien = (await plans()).find((p) => /ronde des activités/.test(p.titre || ''));
      o.planId = (mien || {}).id;

      // ── 2. Le formulaire d'activité, et sa cascade ──
      await essai('formulaire', async () => {
        const d = {};
        if (typeof window.planOpenDetail === 'function') await window.planOpenDetail(o.planId);
        await a(3500);
        d.detail = (S().selectedPlan || {}).id === o.planId;
        d.avant = act().length;
        const ajouter = [...document.querySelectorAll('[onclick*="planShowActivityModal("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.bouton = !!ajouter;
        ajouter?.click();
        await a(3000);
        d.champObjet = !!document.getElementById('actObjet');

        // ── La cascade : rien à cocher avant d'avoir choisi un secteur ──
        d.casesAvant = document.querySelectorAll('.actSACheck').length;
        d.indiceAvant = !!document.getElementById('actSAHint');
        const secteur = document.getElementById('actSecteur');
        d.listeSecteur = !!secteur;
        d.secteurs = secteur ? secteur.options.length : 0;
        if (secteur && secteur.options.length > 1) {
          secteur.value = secteur.options[1].value;
          secteur.dispatchEvent(new Event('change', { bubbles: true }));
          await a(2500);
        }
        d.casesApres = document.querySelectorAll('.actSACheck').length;
        d.themesAvantSA = document.querySelectorAll('.actThemeCheck').length;
        d.cochesAvantSA = document.querySelectorAll('.actThemeCheck:checked').length;
        // La case d'une sous-activité et le volet qui la déplie sont **le même
        // geste** : cocher la case ouvre le volet, ouvrir le volet coche la case,
        // et dans les deux cas tous les thèmes de la sous-activité suivent. Le
        // contrôle exerce les deux chemins, faute de quoi il ne départage rien —
        // le premier contre-essai, qui n'avait désarmé que l'un des deux, est
        // resté vert.
        const volet = document.querySelector('details.sa-item');
        d.volet = !!volet;
        d.voletFermeAvant = volet ? !volet.open : null;
        const sa = volet && volet.querySelector('.actSACheck');
        if (sa) {
          sa.checked = true;
          sa.dispatchEvent(new Event('change', { bubbles: true }));
          await a(2000);
        }
        // Chemin 1 : par la case — le volet s'ouvre, les thèmes se cochent.
        d.voletOuvertParCase = volet ? volet.open : null;
        d.saCochee = document.querySelectorAll('.actSACheck:checked').length;
        d.themes = document.querySelectorAll('.actThemeCheck').length;
        d.cochesParSA = volet
          ? volet.querySelectorAll('.actThemeCheck:checked').length : 0;
        d.compteur = (volet && (volet.querySelector('.sa-count') || {}).textContent || '').trim();
        // Chemin 2 : par le volet — le chevron le referme, la case et les thèmes
        // se décochent ; un second clic rétablit tout.
        const chevron = volet && volet.querySelector('.sa-chevron');
        d.chevron = !!chevron;
        chevron?.click();
        await a(1500);
        d.voletFerme = volet ? !volet.open : null;
        d.caseApresFermeture = sa ? sa.checked : null;
        d.cochesApresFermeture = volet
          ? volet.querySelectorAll('.actThemeCheck:checked').length : -1;
        chevron?.click();
        await a(1500);
        d.voletRouvert = volet ? volet.open : null;
        d.cochesApresReouverture = volet
          ? volet.querySelectorAll('.actThemeCheck:checked').length : -1;
        // Le geste à la main : un thème se décoche sans entraîner les autres.
        const th = document.querySelector('.actThemeCheck:checked');
        d.themeAtteignable = !!th;
        if (th) {
          th.checked = false;
          th.dispatchEvent(new Event('change', { bubbles: true }));
          await a(1200);
          d.apresDecoche = volet
            ? volet.querySelectorAll('.actThemeCheck:checked').length : -1;
          th.checked = true;
          th.dispatchEvent(new Event('change', { bubbles: true }));
          await a(1200);
        }
        d.themesCoches = document.querySelectorAll('.actThemeCheck:checked').length;

        // Le reste de la fiche.
        await poser('actObjet', 'Audit documentaire de la ronde');
        await poser('actDescription', 'Activité saisie par la ronde automatique.');
        await poser('actLieu', 'Cotonou');
        await poser('actDebut', '2029-04-02', 'change');
        await poser('actFin', '2029-04-06', 'change');
        await poser('actNbInspecteurs', '2', 'change');
        const prest = document.getElementById('actPrestataire');
        d.prestataires = prest ? prest.options.length : 0;
        if (prest && prest.options.length > 1) {
          prest.value = prest.options[1].value;
          prest.dispatchEvent(new Event('change', { bubbles: true }));
          await a(1200);
        }
        ['actModeSupervision', 'actTypeSupervision', 'actResponsable'].forEach(() => {});
        for (const id of ['actModeSupervision', 'actTypeSupervision', 'actResponsable']) {
          const e = document.getElementById(id);
          if (e && e.options && e.options.length > 1) {
            e.value = e.options[1].value;
            e.dispatchEvent(new Event('change', { bubbles: true }));
            /* eslint-disable no-await-in-loop */
            await a(600);
          }
        }

        const enregistrer = [...document.querySelectorAll('[onclick*="planCreateActivity("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.boutonEnregistrer = !!enregistrer;
        enregistrer?.click();
        await a(5000);
        d.apres = act().length;
        const nouvelle = act()[0] || {};
        o.actId = nouvelle.id;
        d.objet = nouvelle.objet;
        d.lieu = nouvelle.lieu_activite;
        d.debut = nouvelle.date_debut;
        d.fin = nouvelle.date_fin;
        d.inspecteurs = nouvelle.nombre_inspecteurs;
        d.sousActivites = (nouvelle.sous_activite_ids || []).length;
        d.themesEnBase = (nouvelle.themes_couverts || []).length;
        return d;
      });

      // ── 3. La même activité modifiée, puis retirée ──
      await essai('reprise', async () => {
        const d = {};
        const editer = [...document.querySelectorAll('[onclick*="planShowActivityModal("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.actId));
        d.bouton = !!editer;
        editer?.click();
        await a(3000);
        d.objetRepris = (document.getElementById('actObjet') || {}).value;
        await poser('actObjet', 'Audit documentaire — repris');
        const enregistrer = [...document.querySelectorAll('[onclick*="planUpdateActivity("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.actId));
        d.boutonEnregistrer = !!enregistrer;
        enregistrer?.click();
        await a(5000);
        d.objet = (act()[0] || {}).objet;
        d.compte = act().length;

        const retirer = [...document.querySelectorAll('[onclick*="planDeleteActivity("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.actId));
        d.boutonRetirer = !!retirer;
        retirer?.click();
        d.retraitConfirme = await oui();
        await a(2000);
        d.apresRetrait = act().length;
        return d;
      });

      // ── 4. L'archivage, puis la suppression — par les boutons de l'écran ──
      //
      // L'archivage **retire le plan de la page** : `planRenderPlans` écarte les
      // statuts `archive` et `remplace`. Ce n'est pas un bouton qui disparaît,
      // c'est la ligne entière — le plan subsiste en base, mais cette page ne le
      // montre plus, et aucun de ses gestes n'y est plus atteignable. D'où le
      // frère que la ronde doit semer pour éprouver la suppression par l'écran.
      await essai('finDeVie', async () => {
        const d = {};
        document.querySelector('.nav-btn[data-page="plans"]')?.click();
        await a(3500);
        const parBouton = (fn, id) => [...document.querySelectorAll(`[onclick*="${fn}("]`)]
          .find((b) => (b.getAttribute('onclick') || '').includes(id));
        const ligne = (id) => [...document.querySelectorAll('[onclick*="planOpenDetail("]')]
          .some((b) => (b.getAttribute('onclick') || '').includes(id));
        d.ligneAvant = ligne(o.planId);
        d.boutonSupprimerAvant = !!parBouton('planDeletePlan', o.planId);
        const archiver = parBouton('planArchivePlan', o.planId);
        d.bouton = !!archiver;
        archiver?.click();
        d.archivageConfirme = await oui();
        await a(2000);
        d.statut = ((await plans()).find((p) => p.id === o.planId) || {}).statut;
        // La ligne a quitté la table, et ses gestes avec elle.
        d.ligneApres = ligne(o.planId);
        d.boutonSupprimerApres = !!parBouton('planDeletePlan', o.planId);
        d.boutonArchiverApres = !!parBouton('planArchivePlan', o.planId);

        // Un frère en brouillon, pour la suppression par l'écran.
        const frere = await env('/plans', 'POST', {
          titre: 'Plan frère de la ronde', annee: 2029,
          type: 'periodique', domaine_id: '', secteur_id: '',
        });
        d.semisFrere = frere.statut;
        const idFrere = ((await plans()).find((p) => /frère de la ronde/.test(p.titre || '')) || {}).id;
        d.frere = !!idFrere;
        // Deux gestes, non un : `planLoadData` recharge sans redessiner, et le
        // redessin seul rejoue l'état d'avant. Il faut recharger **puis**
        // redessiner — et attendre la ligne plutôt qu'un délai.
        let supprimer = null;
        let tours = 0;
        for (; tours < 10 && !supprimer; tours += 1) {
          /* eslint-disable no-await-in-loop */
          if (typeof window.planLoadData === 'function') await window.planLoadData();
          if (typeof window.planNavigateTo === 'function') window.planNavigateTo('plans');
          await a(1200);
          supprimer = parBouton('planDeletePlan', idFrere);
        }
        d.tours = tours;
        d.boutonSupprimer = !!supprimer;
        supprimer?.click();
        d.suppressionConfirmee = await oui();
        await a(2500);
        d.frereParti = !(await plans()).some((p) => p.id === idFrere);

        // Ménage : l'archivé ne part que par la route.
        d.menage = (await env(`/plans/${o.planId}`, 'DELETE')).statut;
        d.restants = (await plans()).length;
        d.rendueAuDepart = d.restants === o.deja;
        return d;
      });
      return o;
    }, '/api/m/planification');

    {
      const A = rondeAct;
      const Fo = A.formulaire || {};
      const Re = A.reprise || {};
      const Fv = A.finDeVie || {};
      verifier('le formulaire d’activité n’offre rien à cocher avant qu’un secteur soit choisi, et sa table paraît avec lui',
        A.semis === 200 && !!A.planId
        && Fo.detail === true && Fo.bouton === true && Fo.champObjet === true
        // La cascade : aucune case avant le secteur, un indice à la place.
        && Fo.casesAvant === 0 && Fo.indiceAvant === true
        && Fo.listeSecteur === true && Fo.secteurs >= 2
        && Fo.casesApres >= 1,
        JSON.stringify(Fo).slice(0, 440));
      verifier('la case d’une sous-activité et son volet sont le même geste : l’un entraîne l’autre, et tous ses thèmes suivent',
        // Les thèmes paraissent avec le secteur, mais aucun n'est coché d'avance.
        Fo.volet === true && Fo.voletFermeAvant === true
        && Fo.themesAvantSA >= 1 && Fo.cochesAvantSA === 0
        // Chemin 1 : la case ouvre le volet et coche ses thèmes.
        && Fo.voletOuvertParCase === true && Fo.saCochee === 1
        && Fo.cochesParSA >= 1 && Fo.cochesParSA <= Fo.themes
        && Fo.compteur.startsWith(`${Fo.cochesParSA}/${Fo.cochesParSA}`)
        // Chemin 2 : le chevron referme, et décoche la case comme les thèmes.
        && Fo.chevron === true && Fo.voletFerme === true
        && Fo.caseApresFermeture === false && Fo.cochesApresFermeture === 0
        // Rouvert, tout est rétabli.
        && Fo.voletRouvert === true && Fo.cochesApresReouverture === Fo.cochesParSA
        // Un thème se décoche seul, sans entraîner les autres.
        && Fo.themeAtteignable === true
        && Fo.apresDecoche === Fo.cochesParSA - 1
        && Fo.themesCoches === Fo.cochesParSA,
        JSON.stringify({ voletAvant: Fo.voletFermeAvant, total: Fo.themes,
          cochesAvant: Fo.cochesAvantSA, ouvertParCase: Fo.voletOuvertParCase,
          parSA: Fo.cochesParSA, compteur: Fo.compteur, ferme: Fo.voletFerme,
          caseFermee: Fo.caseApresFermeture, cochesFerme: Fo.cochesApresFermeture,
          rouvert: Fo.voletRouvert, cochesRouvert: Fo.cochesApresReouverture,
          decoche: Fo.apresDecoche, fin: Fo.themesCoches }));
      verifier('l’activité saisie part chez le serveur avec son objet, son lieu, ses dates, ses inspecteurs, sa sous-activité et ses thèmes',
        Fo.boutonEnregistrer === true && Fo.apres === Fo.avant + 1 && !!A.actId
        && Fo.objet === 'Audit documentaire de la ronde'
        && Fo.lieu === 'Cotonou'
        && Fo.debut === '2029-04-02' && Fo.fin === '2029-04-06'
        && Number(Fo.inspecteurs) === 2
        && Fo.sousActivites === 1 && Fo.themesEnBase === Fo.cochesParSA,
        JSON.stringify({ objet: Fo.objet, lieu: Fo.lieu, debut: Fo.debut, fin: Fo.fin,
          inspecteurs: Fo.inspecteurs, sa: Fo.sousActivites,
          themes: Fo.themesEnBase, attendus: Fo.cochesParSA }));
      verifier('la fiche rouverte porte ce qui a été saisi, la modification part en base, et l’activité se retire sur confirmation',
        Re.bouton === true && Re.objetRepris === 'Audit documentaire de la ronde'
        && Re.boutonEnregistrer === true
        && Re.objet === 'Audit documentaire — repris' && Re.compte === 1
        && Re.boutonRetirer === true && Re.retraitConfirme === true
        && Re.apresRetrait === 0,
        JSON.stringify(Re));
      verifier('un plan s’archive sur confirmation, et l’archivage retire sa ligne de la page tout en le gardant en base',
        Fv.ligneAvant === true && Fv.boutonSupprimerAvant === true
        && Fv.bouton === true && Fv.archivageConfirme === true
        // Le plan subsiste, avec son nouveau statut…
        && Fv.statut === 'archive'
        // …mais la page des plans ne le montre plus, et aucun de ses gestes
        // n'y est plus atteignable.
        && Fv.ligneApres === false
        && Fv.boutonSupprimerApres === false && Fv.boutonArchiverApres === false,
        JSON.stringify(Fv).slice(0, 400));
      verifier('un plan en brouillon se supprime par le bouton de sa ligne, et le module revient à son compte',
        Fv.semisFrere === 200 && Fv.frere === true
        && Fv.boutonSupprimer === true && Fv.suppressionConfirmee === true
        && Fv.frereParti === true
        && Fv.menage === 200 && Fv.rendueAuDepart === true,
        JSON.stringify(Fv).slice(0, 400));
    }

    // ══════════════════════════════════════════════════════════════════
    //  Le circuit de décision, et l'amendement d'un plan validé
    // ══════════════════════════════════════════════════════════════════
    //
    // Jusqu'ici la ronde menait un plan jusqu'à la validation. Le circuit en
    // offre quatre autres sorties, et chacune est un acte d'autorité : rejeter,
    // rejeter définitivement, approuver au nom du directeur, transmettre au
    // prestataire. Et pour un plan déjà validé, l'**amendement** — qui en fait
    // une copie en brouillon, laissant l'original intact.
    //
    // Deux mécanismes que ce dépôt n'avait jamais exercés :
    //   · `oasisSaisir`, l'invite textuelle du socle (`.oasis-saisie-champ`) ;
    //   · deux invites **enchaînées** — `planApprouverDG` en demande deux.
    etape = 'circuit de décision';
    await ouvrir('plans');
    await attendre(2500);
    const rondeCircuit = await page.evaluate(async (api) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const env = async (url, methode, corps) => {
        const rep = await fetch(api + url, {
          method: methode, credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          ...(corps ? { body: JSON.stringify(corps) } : {}),
        });
        let b = null; try { b = await rep.json(); } catch { /* vide */ }
        return { statut: rep.status, corps: b };
      };
      const plans = async () => {
        const r = await (await fetch(`${api}/plans`, { credentials: 'same-origin' })).json();
        return Array.isArray(r) ? r : (r.plans || []);
      };
      const statutDe = async (id) => ((await plans()).find((p) => p.id === id) || {}).statut;
      // La confirmation du socle.
      const oui = async (attente) => {
        await a(900);
        const b = document.querySelector('.oasis-confirm-oui');
        if (!b) return false;
        b.click();
        await a(attente || 2500);
        return true;
      };
      // L'invite textuelle : on la remplit, puis on valide.
      const saisir = async (texte, attente) => {
        await a(900);
        const champ = document.querySelector('.oasis-saisie-champ');
        if (!champ) return null;
        const avant = { requis: !!document.querySelector('.oasis-confirm-oui')?.disabled };
        champ.value = texte;
        champ.dispatchEvent(new Event('input', { bubbles: true }));
        await a(400);
        const b = document.querySelector('.oasis-confirm-oui');
        if (!b) return null;
        avant.actifApres = !b.disabled;
        b.click();
        await a(attente || 3000);
        return avant;
      };
      const parBouton = (fn, id) => [...document.querySelectorAll(`[onclick*="${fn}("]`)]
        .find((b) => (b.getAttribute('onclick') || '').includes(id));
      const S = () => window.PLAN_STATE || {};

      // ── 1. Quatre plans semés par la route : ils ne sont pas le sujet ──
      //
      // Le formulaire, la soumission et la validation par l'écran ont leur
      // propre tour. Ici c'est la **suite** du circuit qu'on mesure, et un plan
      // ne l'atteint qu'en étant déjà validé ou soumis.
      o.deja = (await plans()).length;
      o.role = (window.PESSCO && window.PESSCO.user && window.PESSCO.user.role) || null;
      const semer = async (titre, jusqua) => {
        const c = await env('/plans', 'POST', {
          titre, annee: 2030, type: 'periodique', domaine_id: '', secteur_id: '',
        });
        const id = (c.corps || {}).id;
        if (!id) return null;
        await env(`/plans/${id}/activites`, 'POST', {
          objet: `Activité du plan « ${titre} »`, date_debut: '2030-05-04',
          date_fin: '2030-05-08', nombre_inspecteurs: 1, lieu_activite: 'Lomé',
        });
        if (jusqua === 'soumis' || jusqua === 'valide') {
          await env(`/plans/${id}/soumettre`, 'POST', {});
        }
        if (jusqua === 'valide') {
          await env(`/plans/${id}/valider`, 'POST', { commentaire: 'Semé validé.' });
        }
        return id;
      };
      o.idAmend = await semer('Circuit — à amender', 'valide');
      o.idRejet = await semer('Circuit — à rejeter', 'soumis');
      o.idClos = await semer('Circuit — à clore', 'soumis');
      o.idDG = await semer('Circuit — pour le DG', 'valide');
      o.semis = [o.idAmend, o.idRejet, o.idClos, o.idDG].filter(Boolean).length;
      o.statutsSemes = {
        amend: await statutDe(o.idAmend), rejet: await statutDe(o.idRejet),
        clos: await statutDe(o.idClos), dg: await statutDe(o.idDG),
      };
      if (typeof window.planLoadData === 'function') await window.planLoadData();
      await a(2000);

      // ── 2. L'amendement : une copie en brouillon, l'original intact ──
      await essai('amendement', async () => {
        const d = {};
        if (typeof window.planOpenDetail === 'function') await window.planOpenDetail(o.idAmend);
        await a(3500);
        const bouton = parBouton('planAmend', o.idAmend);
        d.bouton = !!bouton;
        bouton?.click();
        // Confirmation, puis l'invite du motif.
        d.confirme = await oui(1200);
        const inv = await saisir('Amendement de la ronde : deux activités à ajouter.', 4000);
        d.inviteVue = !!inv;
        d.inviteActive = inv ? inv.actifApres : null;
        await a(2500);
        // Le module ouvre la **copie** : c'est elle qui est à l'écran.
        const vu = (S().selectedPlan || {});
        d.enfantOuvert = vu.id && vu.id !== o.idAmend;
        o.idEnfant = d.enfantOuvert ? vu.id : null;
        d.statutEnfant = vu.statut;
        d.parentDeLEnfant = vu.parent_plan_id === o.idAmend;
        d.motifPorte = typeof vu.motif_amendement === 'string'
          ? vu.motif_amendement.includes('deux activités') : null;
        // Le serveur numérote la copie : la version du parent, plus un.
        d.versionEnfant = vu.version;
        d.versionParent = ((await plans()).find((p) => p.id === o.idAmend) || {}).version;
        // L'original n'a pas bougé…
        d.statutParent = await statutDe(o.idAmend);
        // …et il n'offre plus l'amendement : un plan n'a qu'un enfant à la fois.
        if (typeof window.planOpenDetail === 'function') await window.planOpenDetail(o.idAmend);
        await a(3000);
        d.amenderEncore = !!parBouton('planAmend', o.idAmend);
        return d;
      });

      // ── 3. L'amendement annulé : le parent reste validé ──
      await essai('annulation', async () => {
        const d = {};
        if (!o.idEnfant) return { saute: 'pas d’enfant' };
        if (typeof window.planOpenDetail === 'function') await window.planOpenDetail(o.idEnfant);
        await a(3500);
        const bouton = parBouton('planCancelAmendment', o.idEnfant);
        d.bouton = !!bouton;
        bouton?.click();
        d.confirme = await oui(1200);
        const inv = await saisir('Annulation par la ronde : amendement sans objet.', 4000);
        d.inviteVue = !!inv;
        await a(2500);
        // Le module ramène au parent.
        d.retourAuParent = (S().selectedPlan || {}).id === o.idAmend;
        d.statutParent = await statutDe(o.idAmend);
        d.enfantParti = !(await plans()).some((p) => p.id === o.idEnfant);
        // Le parent peut de nouveau être amendé.
        d.amendableANouveau = !!parBouton('planAmend', o.idAmend);
        return d;
      });

      // ── 4. Le rejet : la fenêtre récapitule, et avertit quand rien n'est dit ──
      await essai('rejet', async () => {
        const d = {};
        document.querySelector('.nav-btn[data-page="workflow"]')?.click();
        await a(3500);
        d.pageCircuit = (S().currentPage === 'workflow');
        // `planAccBasculer(this)` reçoit l'élément, non un identifiant : on ne
        // peut pas viser le volet d'un plan par son attribut. Et on n'en a pas
        // besoin — le constat qui compte est que **les gestes de décision sont
        // dans le DOM sans dépliage**, l'accordéon ne faisant que les montrer.
        d.gestesSansDepliage = !!parBouton('planReject', o.idRejet);
        document.querySelector('[onclick*="planAccBasculer"]')?.click();
        await a(2000);
        const bouton = parBouton('planReject', o.idRejet);
        d.bouton = !!bouton;
        bouton?.click();
        await a(2500);
        // Sans commentaire, la fenêtre le signale — et ne l'interdit pas.
        d.fenetre = !!document.querySelector('.modal-overlay');
        // L'avertissement « rejet sans commentaire » porte sa couleur en style
        // intégré : c'est ce qui le distingue des autres paragraphes, dont le
        // libellé du champ, qui parle aussi de commentaire.
        d.avertieSansCommentaire = !!document.querySelector('.modal-overlay [style*="b45309"]');
        d.appliquerOffert = !!document.querySelector('[onclick*="planApplyDecision"]');
        // On referme, on dit quelque chose, et l'on rouvre.
        document.querySelector('[onclick*="planCloseModal"]')?.click();
        await a(1500);
        d.fenetreFermee = !document.querySelector('.modal-overlay');
        const champ = document.getElementById(`validComment_${o.idRejet}`);
        d.champCommentaire = !!champ;
        if (champ) {
          champ.value = 'Rejeté par la ronde : périmètre incomplet.';
          champ.dispatchEvent(new Event('input', { bubbles: true }));
          await a(600);
        }
        parBouton('planReject', o.idRejet)?.click();
        await a(2500);
        d.recapPorteLeCommentaire = (document.querySelector('.valid-comment-recap')?.textContent || '')
          .includes('périmètre incomplet');
        document.querySelector('[onclick*="planApplyDecision"]')?.click();
        await a(4000);
        d.statut = await statutDe(o.idRejet);
        d.fenetreRefermee = !document.querySelector('.modal-overlay');
        return d;
      });

      // ── 5. Le rejet définitif, et ce qui le distingue ──
      await essai('rejetClos', async () => {
        const d = {};
        document.querySelector('.nav-btn[data-page="workflow"]')?.click();
        await a(3000);
        const entete = [...document.querySelectorAll('[onclick*="planAccBasculer"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.idClos));
        entete?.click();
        await a(2000);
        const champ = document.getElementById(`validComment_${o.idClos}`);
        if (champ) {
          champ.value = 'Clos par la ronde : plan sans objet.';
          champ.dispatchEvent(new Event('input', { bubbles: true }));
          await a(600);
        }
        const bouton = parBouton('planRejectClose', o.idClos);
        d.bouton = !!bouton;
        bouton?.click();
        await a(2500);
        d.fenetre = !!document.querySelector('.modal-overlay');
        d.titreDistinct = (document.querySelector('.modal-overlay .modal-title, .modal-overlay h3')?.textContent || '').trim();
        document.querySelector('[onclick*="planApplyDecision"]')?.click();
        await a(4000);
        d.statut = await statutDe(o.idClos);
        return d;
      });

      // ── 6. L'approbation du directeur, puis la transmission au prestataire ──
      //
      // Jusqu'au 14 novembre 2026, ce contrôle **constatait** un manque :
      // `planApprouverDG` et `planTransmettre` (Chap. 4 §4.2.3.e-f) étaient
      // rendus par la page de validation, qui ne reçoit que des plans soumis,
      // quand ils exigent un plan validé — les deux boutons ne pouvaient jamais
      // paraître, et le serveur exécutait pourtant les deux transitions.
      //
      // La maîtrise d'ouvrage a décidé de les rendre accessibles. Ils sont au
      // **détail du plan**, là où les deux gestes ramènent après succès, et la
      // ronde les joue par leurs boutons : l'approbation, avec ses deux invites
      // enchaînées — le commentaire, puis la lettre de transmission —, puis la
      // transmission, refusée une fois à la confirmation, puis confirmée.
      //
      // Et ce que l'approbation saisit doit **rester** : la lettre de
      // transmission est demandée à l'écran, et la transmission la dit
      // « enregistrée ». Le contrôle la cherche dans le plan et dans son
      // circuit (ADR-003, n° 5.f.100).
      await essai('directeur', async () => {
        const d = {};
        if (typeof window.planOpenDetail !== 'function') return d;
        await window.planOpenDetail(o.idDG);
        await a(2500);
        d.statutAvant = await statutDe(o.idDG);
        d.detail = S().currentPage === 'plan-detail' && (S().selectedPlan || {}).id === o.idDG;
        d.approuverOffert = !!parBouton('planApprouverDG', o.idDG);
        d.transmettreAvant = !!parBouton('planTransmettre', o.idDG);
        parBouton('planApprouverDG', o.idDG)?.click();
        d.commentaire = await saisir('Approuvé en comité de direction.', 600);
        d.lettre = await saisir('Lettre de transmission n° 2030-17', 4500);
        d.statutApresDG = await statutDe(o.idDG);
        d.redetail = S().currentPage === 'plan-detail' && (S().selectedPlan || {}).id === o.idDG;
        d.approuverApres = !!parBouton('planApprouverDG', o.idDG);
        d.transmettreOffert = !!parBouton('planTransmettre', o.idDG);
        const lu = JSON.stringify((await env(`/plans/${o.idDG}`, 'GET')).corps || {});
        const circuit = JSON.stringify((await env(`/plans/${o.idDG}/workflow`, 'GET')).corps || []);
        d.commentaireGarde = circuit.includes('comité de direction');
        d.lettreGardee = lu.includes('2030-17') && circuit.includes('2030-17');
        // La transmission, refusée à la confirmation : rien ne part.
        parBouton('planTransmettre', o.idDG)?.click();
        await a(900);
        const non = document.querySelector('.oasis-confirm-non');
        d.refusOffert = !!non;
        non?.click();
        await a(1800);
        d.statutApresRefus = await statutDe(o.idDG);
        // Puis confirmée.
        parBouton('planTransmettre', o.idDG)?.click();
        d.confirme = await oui(4500);
        d.statutApresTransmission = await statutDe(o.idDG);
        d.plusRien = !parBouton('planTransmettre', o.idDG) && !parBouton('planApprouverDG', o.idDG);
        // La page de validation n'en porte plus aucun : la branche qui ne
        // pouvait jamais s'afficher est retirée.
        document.querySelector('.nav-btn[data-page="workflow"]')?.click();
        await a(3000);
        d.circuitSansDG = document.querySelectorAll('[onclick*="planApprouverDG"], [onclick*="planTransmettre"]').length === 0;
        return d;
      });

      // ── 7. L'historique du circuit d'une version ──
      await essai('historique', async () => {
        const d = {};
        document.querySelector('.nav-btn[data-page="historique"]')?.click();
        await a(3500);
        const bouton = document.querySelector('[onclick*="planShowWorkflowHistory"]');
        d.bouton = !!bouton;
        bouton?.click();
        await a(3000);
        const f = document.querySelector('.modal-overlay');
        d.fenetre = !!f;
        d.garnie = f ? (f.textContent || '').trim().length > 40 : false;
        document.querySelector('[onclick*="planCloseModal"]')?.click();
        await a(1500);
        d.fermee = !document.querySelector('.modal-overlay');
        return d;
      });

      // ── 8. Ménage ──
      // L'annulation d'amendement a déjà retiré l'enfant : le re-supprimer
      // vaudrait un 404, et le contrôle des requêtes échouées le verrait.
      const encore = (await plans()).map((p) => p.id);
      for (const id of [o.idAmend, o.idRejet, o.idClos, o.idDG, o.idEnfant, o.idTemoin]) {
        if (id && encore.includes(id)) await env(`/plans/${id}`, 'DELETE');
      }
      o.restants = (await plans()).length;
      o.rendueAuDepart = o.restants === o.deja;
      return o;
    }, '/api/m/planification');

    {
      const C = rondeCircuit;
      const Am = C.amendement || {};
      const An = C.annulation || {};
      const Re = C.rejet || {};
      const Cl = C.rejetClos || {};
      const Dg = C.directeur || {};
      const Hi = C.historique || {};
      verifier('l’amendement d’un plan validé en fait une copie en brouillon, laisse l’original validé, et ne se répète pas',
        C.semis === 4
        && C.statutsSemes.amend === 'valide' && C.statutsSemes.rejet === 'soumis'
        && Am.bouton === true && Am.confirme === true
        // L'invite textuelle du socle, que ce dépôt n'avait jamais exercée.
        && Am.inviteVue === true && Am.inviteActive === true
        && Am.enfantOuvert === true && Am.statutEnfant === 'brouillon'
        && Am.parentDeLEnfant === true
        // Le motif saisi dans l'invite parvient au serveur, et la copie est
        // numérotée à la suite du parent.
        && Am.motifPorte === true
        && Am.versionEnfant === (Am.versionParent || 1) + 1
        && Am.statutParent === 'valide'
        // Un plan n'a qu'un amendement à la fois.
        && Am.amenderEncore === false,
        JSON.stringify({ semis: C.statutsSemes, ...Am }).slice(0, 420));
      verifier('l’amendement annulé rend le parent amendable, et la copie ne subsiste pas',
        An.bouton === true && An.confirme === true && An.inviteVue === true
        && An.retourAuParent === true
        && An.statutParent === 'valide'
        && An.enfantParti === true
        && An.amendableANouveau === true,
        JSON.stringify(An));
      verifier('le rejet passe par une fenêtre qui récapitule le commentaire du valideur, et le serveur inscrit le plan rejeté',
        Re.pageCircuit === true && Re.gestesSansDepliage === true && Re.bouton === true
        && Re.fenetre === true && Re.appliquerOffert === true
        && Re.fenetreFermee === true && Re.champCommentaire === true
        && Re.recapPorteLeCommentaire === true
        && Re.statut === 'rejete' && Re.fenetreRefermee === true,
        JSON.stringify(Re));
      verifier('le rejet définitif est un autre geste, avec sa propre fenêtre, et son propre statut',
        Cl.bouton === true && Cl.fenetre === true
        && Cl.titreDistinct.length > 0
        && typeof Cl.statut === 'string' && Cl.statut !== 'soumis'
        && Cl.statut !== Re.statut,
        JSON.stringify(Cl));
      verifier('au détail d’un plan validé, le directeur l’approuve par son bouton, commentaire et lettre de transmission gardés',
        Dg.statutAvant === 'valide' && Dg.detail === true
        && Dg.approuverOffert === true && Dg.transmettreAvant === false
        && !!Dg.commentaire && !!Dg.lettre
        && Dg.statutApresDG === 'approuve_dg' && Dg.redetail === true
        && Dg.approuverApres === false && Dg.transmettreOffert === true
        && Dg.commentaireGarde === true && Dg.lettreGardee === true,
        JSON.stringify(Dg));
      verifier('le plan approuvé se transmet au prestataire par son bouton — un refus de confirmation ne transmet rien',
        Dg.refusOffert === true && Dg.statutApresRefus === 'approuve_dg'
        && Dg.confirme === true && Dg.statutApresTransmission === 'transmis'
        && Dg.plusRien === true && Dg.circuitSansDG === true,
        JSON.stringify(Dg));
      verifier('l’historique du circuit d’une version s’ouvre garni et se referme',
        Hi.bouton === true && Hi.fenetre === true && Hi.garnie === true
        && Hi.fermee === true,
        JSON.stringify(Hi));
      verifier('la ronde du circuit rend le module à son compte',
        C.rendueAuDepart === true, JSON.stringify({ deja: C.deja, restants: C.restants }));
    }

    // ══════════════════════════════════════════════════════════════════
    //  Les filtres de PLAN, et les deux barres qui n'en partagent rien
    // ══════════════════════════════════════════════════════════════════
    //
    // Treize facettes, et aucune n'était exercée. Deux barres distinctes, qui
    // ne partagent ni leur état ni leur code : `_renderFilterBar`, que cinq
    // pages se donnent avec des options différentes, écrit dans
    // `PLAN_STATE.filters` ; le calendrier a la sienne, dans
    // `PLAN_STATE.calFilters`.
    //
    // La leçon de 5.f.37 commande la forme de ce contrôle : *une facette
    // éprouvée avec une valeur qu'elle n'offre pas ne filtre rien et passe pour
    // bonne.* On prend donc chaque valeur dans les `<option>` de la facette
    // elle-même, et l'on vérifie l'état retenu, non un simple comptage.
    etape = 'filtres de PLAN';
    await ouvrir('dashboard');
    await attendre(2500);
    const rondeFiltres = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.PLAN_STATE || {};
      // Une facette se vise par ce qu'elle écrit : elle n'a pas d'identifiant.
      const facette = (cle) => [...document.querySelectorAll('select')]
        .find((s) => (s.getAttribute('onchange') || '').includes(`${cle}=this.value`));
      // On la règle sur une valeur qu'elle offre, et l'on rend ce qu'on a posé.
      const regler = async (cle, attente) => {
        const s = facette(cle);
        if (!s) return { trouvee: false };
        const choix = [...s.options].find((op) => op.value);
        if (!choix) return { trouvee: true, offre: false, options: s.options.length };
        s.value = choix.value;
        s.dispatchEvent(new Event('change', { bubbles: true }));
        await a(attente || 1600);
        return { trouvee: true, offre: true, pose: choix.value, libelle: (choix.textContent || '').trim() };
      };
      const lu = (chemin) => chemin.split('.').reduce((x, k) => (x || {})[k], S());

      // ── 1. La barre partagée, sur le tableau de bord qui porte tout ──
      await essai('barre', async () => {
        const d = {};
        d.page = S().currentPage;
        // Les six facettes sont-elles là ? Le tableau de bord les demande toutes.
        d.presentes = ['filters.domaine', 'filters.secteur', 'filters.sousActivite',
          'filters.theme', 'filters.prestataire', 'filters.statut']
          .filter((c) => !!facette(`PLAN_STATE.${c}`)).length;

        // ── Les facettes dépendantes d'abord, elles aussi ──
        //
        // Le thème et le prestataire sont restreints par le domaine et le
        // secteur (`dansLePerimetre`). Réglés après eux, ils n'offraient plus
        // rien, et deux noms restaient non exercés faute d'avoir été pris dans
        // le bon ordre. C'est le même constat que sur la barre du calendrier.
        d.themeTot = await regler('PLAN_STATE.filters.theme', 1800);
        d.themeRetenuTot = d.themeTot.offre === true
          ? lu('filters.theme') === d.themeTot.pose : null;
        d.prestataireTot = await regler('PLAN_STATE.filters.prestataire', 1800);
        d.prestataireRetenuTot = d.prestataireTot.offre === true
          ? lu('filters.prestataire') === d.prestataireTot.pose : null;

        // ── La cascade ne se mesure que sur un état non vide ──
        //
        // Mon premier jet réglait le domaine d'emblée et vérifiait que le
        // secteur était vide. Il l'était **déjà** : le contrôle passait sur
        // rien, et le contre-essai qui retirait l'effacement ne faisait rien
        // tomber. *Un contrôle qui ne relève pas son état de départ ne prouve
        // pas qu'un geste l'a changé.*
        //
        // On pose donc un secteur et une sous-activité d'abord, et c'est leur
        // disparition que l'on mesure.
        const semis = await regler('PLAN_STATE.filters.secteur', 2000);
        d.secteurSeme = semis.offre === true && lu('filters.secteur') === semis.pose;
        const semisSA = await regler('PLAN_STATE.filters.sousActivite', 2000);
        d.sousActiviteSemee = semisSA.offre === true
          ? lu('filters.sousActivite') === semisSA.pose : null;
        d.avantDomaine = {
          secteur: lu('filters.secteur') || '',
          sousActivite: lu('filters.sousActivite') || '',
        };

        // Le domaine, maintenant : il **remet à vide** ce qui dépend de lui.
        d.domaine = await regler('PLAN_STATE.filters.domaine', 2200);
        d.domaineRetenu = lu('filters.domaine') === d.domaine.pose;
        d.secteurVide = (lu('filters.secteur') || '') === '';
        d.sousActiviteVide = (lu('filters.sousActivite') || '') === '';

        // Le secteur, de nouveau : restreint au domaine retenu — la cascade.
        d.secteur = await regler('PLAN_STATE.filters.secteur', 2200);
        d.secteurRetenu = lu('filters.secteur') === d.secteur.pose;
        d.sousActiviteVideEncore = (lu('filters.sousActivite') || '') === '';

        d.sousActivite = await regler('PLAN_STATE.filters.sousActivite', 2000);
        d.sousActiviteRetenue = d.sousActivite.offre
          ? lu('filters.sousActivite') === d.sousActivite.pose : null;
        d.theme = await regler('PLAN_STATE.filters.theme', 1800);
        d.themeRetenu = d.theme.offre ? lu('filters.theme') === d.theme.pose : null;
        d.prestataire = await regler('PLAN_STATE.filters.prestataire', 1800);
        d.prestataireRetenu = d.prestataire.offre
          ? lu('filters.prestataire') === d.prestataire.pose : null;
        d.statut = await regler('PLAN_STATE.filters.statut', 1800);
        d.statutRetenu = d.statut.offre ? lu('filters.statut') === d.statut.pose : null;

        // La réinitialisation remplace l'objet entier — l'année comprise, que
        // mon premier énoncé prétendait épargnée. On pose donc une année avant,
        // pour que son effacement se mesure au lieu de se supposer.
        const annee = await regler('PLAN_STATE.filters.annee', 1800);
        d.anneeSemee = annee.offre === true ? lu('filters.annee') === annee.pose : null;
        d.avantReset = Object.fromEntries(
          ['domaine', 'secteur', 'theme', 'prestataire', 'statut', 'annee']
            .map((k) => [k, lu(`filters.${k}`) || '']),
        );
        d.posesAvantReset = Object.values(d.avantReset).filter(Boolean).length;
        document.querySelector('[onclick*="planResetFilters"]')?.click();
        await a(2200);
        const apres = S().filters || {};
        d.toutRemisAZero = ['domaine', 'secteur', 'sousActivite', 'theme',
          'prestataire', 'statut', 'search', 'annee']
          .every((k) => (apres[k] || '') === '');
        return d;
      });

      // ── 2. La barre du calendrier, qui ne partage rien avec la première ──
      await essai('calendrier', async () => {
        const d = {};
        // Le volet n'est offert que par le tableau de bord — et par « Mes
        // activités ». Depuis la page des plans, le bouton n'existe pas : mon
        // premier jet y cherchait un geste qui n'y est jamais.
        if (typeof window.planNavigateTo === 'function') window.planNavigateTo('dashboard');
        await a(2500);
        document.querySelector('[onclick^="planChoisirCarte"]')?.click();
        await a(1400);
        document.querySelector('[onclick^="planOuvrirCalendrier"]')?.click();
        await a(3200);
        d.volet = (document.getElementById('planVolet') || { innerHTML: '' }).innerHTML.length > 500;
        d.presentes = ['calFilters.domaine', 'calFilters.secteur', 'calFilters.prestataire',
          'calFilters.trimestre', 'calFilters.responsable']
          .filter((c) => !!facette(`PLAN_STATE.${c}`)).length;
        // ── L'ordre des facettes n'est pas indifférent ──
        //
        // Le domaine et le secteur **restreignent** les organismes offerts
        // (`_planCalRestreindre`). Réglés d'abord, ils laissaient la facette des
        // prestataires avec sa seule option « tous » — et une facette sans choix
        // ne se mesure pas. On règle donc les dépendantes d'abord.
        d.cinq = {};
        for (const cle of ['prestataire', 'responsable', 'trimestre', 'domaine', 'secteur']) {
          /* eslint-disable no-await-in-loop */
          const r = await regler(`PLAN_STATE.calFilters.${cle}`, 1700);
          d.cinq[cle] = r.offre ? (lu(`calFilters.${cle}`) === r.pose) : r;
        }
        d.champRecherche = !!document.getElementById('plan-cal-search');
        return d;
      });

      // ── La recherche du calendrier, frappée pour de vrai ──
      //
      // `_pesSearchInput` diffère de 300 ms, puis **relit le champ par son
      // identifiant** — et chaque réglage de facette redessine le volet, donc
      // recrée ce champ. Une valeur posée par la main du contrôle sur un
      // élément détaché ne serait jamais lue. C'est le geste réel qu'il faut :
      // la frappe vient de `page.type`, hors de cette fonction.
      o.avantFrappe = ((S().calFilters || {}).search || '');
      return o;
    });

    await page.type('#plan-cal-search', 'ronde', { delay: 40 });
    // Le différé du socle : 300 ms après la dernière frappe, plus le redessin.
    await attendre(2000);

    const rondeFiltres2 = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const S = () => window.PLAN_STATE || {};
      const d = {};
      d.rechercheRetenue = ((S().calFilters || {}).search || '') === 'ronde';
      d.champPorteLaValeur = (document.getElementById('plan-cal-search') || {}).value === 'ronde';
      // Et la réinitialisation du calendrier, qui remplace l'objet entier.
      const reset = [...document.querySelectorAll('[onclick*="calFilters={"]')][0];
      d.boutonReset = !!reset;
      reset?.click();
      await a(2200);
      const c = S().calFilters || {};
      d.toutRemisAZero = ['domaine', 'secteur', 'prestataire', 'trimestre', 'responsable', 'search']
        .every((k) => (c[k] || '') === '');
      return d;
    });

    const rondeFiltres3 = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.PLAN_STATE || {};
      const lu = (chemin) => chemin.split('.').reduce((x, k) => (x || {})[k], S());

      // ── Les vues du calendrier : le mois, l'année, la bascule ──
      await essai('vues', async () => {
        const d = {};
        d.vueDepart = lu('calendarView');
        d.moisDepart = lu('calendarMonth');
        d.anneeDepart = lu('calendarYear');
        // Reculer d'un mois, puis d'une année.
        document.querySelector('[onclick*="calendarMonth=Math.max"]')?.click();
        await a(1800);
        d.moisRecule = lu('calendarMonth');
        document.querySelector('[onclick*="calendarYear--"]')?.click();
        await a(1800);
        d.anneeRecule = lu('calendarYear');
        document.querySelector('[onclick*="calendarYear++"]')?.click();
        await a(1800);
        d.anneeRendue = lu('calendarYear');
        // La bascule de vue : deux boutons, `month` et `week`. Partir de
        // `month` pour y revenir ne prouverait rien — on va à l'autre, puis
        // l'on revient.
        const versSemaine = document.querySelector('[onclick*="calendarView=\'week\'"]');
        d.boutonSemaine = !!versSemaine;
        versSemaine?.click();
        await a(2000);
        d.vueSemaine = lu('calendarView');
        const versMois = document.querySelector('[onclick*="calendarView=\'month\'"]');
        d.boutonVue = !!versMois;
        versMois?.click();
        await a(2000);
        d.vueApres = lu('calendarView');
        document.querySelector('[onclick*="planFermerCalendrier"]')?.click();
        await a(1500);
        d.voletFerme = !document.querySelector('[onclick*="planFermerCalendrier"]');
        return d;
      });

      // ── « Mes activités » et ses filtres propres ──
      await essai('mesActivites', async () => {
        const d = {};
        if (typeof window.planNavigateTo === 'function') window.planNavigateTo('mes-activites');
        await a(3000);
        d.page = S().currentPage;
        // `planMaSetFiltre` écrit dans `PLAN_MA_FILTRES`, une variable du
        // fichier — hors de `PLAN_STATE`, et hors de notre portée. On mesure
        // donc par l'effet : la page est redessinée **depuis** cet état, si
        // bien que la valeur retenue reparaît sélectionnée. Un filtre qui
        // n'aurait rien enregistré rendrait une facette revenue à vide.
        const trouver = (champ) => [...document.querySelectorAll('select')]
          .find((x) => (x.getAttribute('onchange') || '').includes(`planMaSetFiltre('${champ}'`));
        const resp = trouver('responsable');
        d.facette = !!resp;
        if (resp) {
          const choix = [...resp.options].find((op) => op.value);
          d.offre = !!choix;
          if (choix) {
            d.pose = choix.value;
            resp.value = choix.value;
            resp.dispatchEvent(new Event('change', { bubbles: true }));
            await a(2500);
            d.retenu = (trouver('responsable') || {}).value === choix.value;
          }
        }
        // Et sa cascade : changer de secteur écarte un prestataire qui n'y est
        // plus — le dispositif s'en explique dans le code, on le constate.
        const sect = trouver('secteur');
        d.facetteSecteur = !!sect;
        if (sect) {
          const choix = [...sect.options].find((op) => op.value);
          if (choix) {
            sect.value = choix.value;
            sect.dispatchEvent(new Event('change', { bubbles: true }));
            await a(2500);
            d.secteurRetenu = (trouver('secteur') || {}).value === choix.value;
            // Le responsable, lui, n'est pas lié au secteur : il doit tenir.
            d.responsableTientEncore = (trouver('responsable') || {}).value === d.pose;
          }
        }
        // ── Rendre ce qu'on a changé ──
        //
        // Les filtres de PLAN sont un **état global** : le contre-essai l'a
        // montré sans détour — un seul filtre laissé actif a fait tomber neuf
        // contrôles d'autres rondes, qui ne voyaient plus leurs plans dans des
        // listes restreintes. Cette ronde est la dernière, mais *ce qui est
        // vrai pour les autres l'est pour elle* : elle rend l'état de départ.
        for (const champ of ['secteur', 'responsable']) {
          const f = trouver(champ);
          if (f) {
            f.value = '';
            f.dispatchEvent(new Event('change', { bubbles: true }));
            /* eslint-disable no-await-in-loop */
            await a(1800);
          }
        }
        d.renduAuDepart = ['secteur', 'responsable']
          .every((champ) => ((trouver(champ) || {}).value || '') === '');
        return d;
      });
      return o;
    });

    {
      const F = rondeFiltres;
      const Ba = F.barre || {};
      const Ca = { ...(F.calendrier || {}), ...rondeFiltres2 };
      const Vu = rondeFiltres3.vues || {};
      const Ma = rondeFiltres3.mesActivites || {};
      verifier('les six facettes de la barre partagée retiennent ce qu’on leur donne, et le domaine remet à vide ce qui dépend de lui',
        Ba.page === 'dashboard' && Ba.presentes === 6
        // Un secteur et une sous-activité sont posés d'abord : sans eux, la
        // cascade se mesurerait sur du vide.
        && Ba.secteurSeme === true && Ba.sousActiviteSemee !== false
        && Ba.avantDomaine.secteur !== ''
        && Ba.domaine.offre === true && Ba.domaineRetenu === true
        // La cascade : choisir un domaine efface le secteur et la sous-activité.
        && Ba.secteurVide === true && Ba.sousActiviteVide === true
        && Ba.secteur.offre === true && Ba.secteurRetenu === true
        && Ba.sousActiviteVideEncore === true
        // Le thème et le prestataire, pris avant que le domaine ne les
        // restreigne : ils offrent alors une valeur, et la retiennent.
        && Ba.themeTot.offre === true && Ba.themeRetenuTot === true
        && Ba.prestataireTot.offre === true && Ba.prestataireRetenuTot === true
        && Ba.sousActiviteRetenue !== false && Ba.statutRetenu !== false,
        JSON.stringify(Ba).slice(0, 460));
      verifier('la réinitialisation remplace l’état entier, l’année comprise, et seulement après qu’il a été garni',
        // Elle ne prouve quelque chose que si quelque chose était posé.
        Ba.posesAvantReset >= 3 && Ba.anneeSemee !== false
        && Ba.toutRemisAZero === true,
        JSON.stringify({ avant: Ba.avantReset, poses: Ba.posesAvantReset,
          remis: Ba.toutRemisAZero }));
      verifier('le calendrier a ses cinq facettes à lui, sa recherche différée, et sa propre réinitialisation',
        Ca.volet === true && Ca.presentes === 5
        && Object.values(Ca.cinq || {}).every((v) => v === true)
        && Ca.champRecherche === true
        // La frappe réelle traverse le différé du socle et parvient à l'état.
        && Ca.rechercheRetenue === true && Ca.champPorteLaValeur === true
        && Ca.boutonReset === true && Ca.toutRemisAZero === true,
        JSON.stringify(Ca).slice(0, 420));
      verifier('les vues du calendrier reculent d’un mois et d’une année, et l’année revient par son autre flèche',
        Vu.moisRecule !== Vu.moisDepart
        && Vu.anneeRecule === Vu.anneeDepart - 1
        // Les deux flèches sont le même réglage, pris dans les deux sens.
        && Vu.anneeRendue === Vu.anneeDepart
        && Vu.boutonSemaine === true && Vu.vueSemaine === 'week'
        && Vu.boutonVue === true && Vu.vueApres === 'month'
        && Vu.voletFerme === true,
        JSON.stringify(Vu));
      verifier('« Mes activités » porte ses propres filtres, hors de l’état partagé, et les retient',
        Ma.page === 'mes-activites' && Ma.facette === true
        && Ma.offre === true && Ma.retenu === true
        && Ma.facetteSecteur === true && Ma.secteurRetenu === true
        // Le responsable ne dépend pas du secteur : il survit à son choix.
        && Ma.responsableTientEncore === true
        // Et la ronde rend l'état de départ : les filtres sont globaux.
        && Ma.renduAuDepart === true,
        JSON.stringify(Ma));
    }

    // ══════════════════════════════════════════════════════════════════
    //  Les profils de risque : deux cascades, et un enregistrement sans route
    // ══════════════════════════════════════════════════════════════════
    //
    // La page « Profils de risques » montre ce que le module **Profils de
    // Risque** produit : PLAN le lit (`GET /risk-profiles`) pour en tirer la
    // fréquence de surveillance de chaque organisme. Elle porte une fenêtre
    // « Ajouter un profil », avec deux cascades — l'organisme choisi remplit son
    // secteur, le secteur fait paraître ses sous-activités — et un bouton
    // d'enregistrement qui envoie un **POST** là où le serveur n'offre qu'un
    // GET. Le contrôle mesure les cascades, qui marchent, et constate le refus.
    //
    // Le cycle de surveillance, lui, appartient bien à PLAN : il se règle en
    // ligne dans le tableau, et sa fin se calcule si on la laisse vide.
    etape = 'profils de risque';
    await ouvrir('prestataires');
    await attendre(2800);
    const rondeRisques = await page.evaluate(async (api) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.PLAN_STATE || {};
      const jget = async (u) => (await (await fetch(api + u, { credentials: 'same-origin' })).json());
      const env = async (url, methode, corps) => {
        const rep = await fetch(api + url, {
          method: methode, credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          ...(corps ? { body: JSON.stringify(corps) } : {}),
        });
        return { statut: rep.status };
      };
      const poser = async (id, v, ev) => {
        const e = document.getElementById(id);
        if (!e) return false;
        e.value = v;
        e.dispatchEvent(new Event(ev || 'change', { bubbles: true }));
        await a(700);
        return true;
      };
      const choisir = async (id, attente) => {
        const e = document.getElementById(id);
        if (!e) return { trouve: false };
        const c = [...e.options].find((op) => op.value);
        if (!c) return { trouve: true, offre: false, options: e.options.length };
        e.value = c.value;
        e.dispatchEvent(new Event('change', { bubbles: true }));
        await a(attente || 1800);
        return { trouve: true, offre: true, pose: c.value };
      };

      // ── 1. La fenêtre, ses deux cascades, et son enregistrement ──
      await essai('fenetre', async () => {
        const d = {};
        d.page = S().currentPage;
        document.querySelector('[onclick*="planShowAddRiskProfileModal"]')?.click();
        await a(2800);
        d.ouverte = !!document.getElementById('rpPrestataire');

        // ── La règle de candidature, d'abord ──
        //
        // `candidates = allPrest.filter(p => !evaluatedIds.has(p.id))` : la
        // fenêtre n'offre que les organismes **non encore évalués** — on
        // n'ajoute pas deux profils au même. Dans le jeu d'essai, tous le sont,
        // et la liste ne porte que son invite. C'est le premier fait, et il
        // rendait la cascade inatteignable : mon premier passage a cru à une
        // liste vide par défaut.
        d.organismesEnEtat = ((S().data || {}).prestataires || []).length;
        d.evalues = ((S().data || {}).prestataireRisques || []).length;
        d.filtresActifs = Object.entries(S().filters || {})
          .filter(([, v]) => v).map(([k]) => k);
        const liste = document.getElementById('rpPrestataire');
        d.optionsQuandToutEstEvalue = liste ? liste.options.length : 0;

        // ── Puis la cascade, rendue atteignable ──
        //
        // On vide **en mémoire** la liste des organismes évalués : tous
        // redeviennent candidats. Rien n'est touché en base — c'est le rendu et
        // la cascade qu'on éprouve, non la règle, qui vient d'être mesurée. La
        // phase de synchronisation, plus bas, regarnit cet état depuis le
        // serveur, et son contrôle le vérifie.
        const evaluesAvant = (S().data || {}).prestataireRisques || [];
        S().data.prestataireRisques = [];
        document.querySelector('[onclick*="planCloseModal"]')?.click();
        await a(1200);
        document.querySelector('[onclick*="planShowAddRiskProfileModal"]')?.click();
        await a(2500);
        d.optionsApres = (document.getElementById('rpPrestataire') || { options: [] }).options.length;
        // Cascade 1 : l'organisme choisi remplit son secteur (planRPFillDefaults).
        d.secteurAvant = (document.getElementById('rpSecteur') || {}).value || '';
        d.organisme = await choisir('rpPrestataire', 2200);
        d.secteurRempli = ((document.getElementById('rpSecteur') || {}).value || '') !== '';
        // L'état rendu aussitôt : le reste de la ronde le retrouve tel quel.
        o.evaluesRendus = evaluesAvant.length;

        // Cascade 2 : le secteur fait paraître ses sous-activités
        // (planRPRenderSARows). On relève avant, puis après un autre secteur.
        d.lignesApresDefaut = document.querySelectorAll('#rpSARowsWrap tbody tr').length;
        d.secteur = await choisir('rpSecteur', 2400);
        d.lignes = document.querySelectorAll('#rpSARowsWrap tbody tr').length;

        // La fiche : on laisse la **fin de cycle vide**, pour que le module la
        // calcule depuis le début et les mois du CSRBO.
        await poser('rpRiskLabel', (document.getElementById('rpRiskLabel') || {}).tagName === 'SELECT'
          ? ([...(document.getElementById('rpRiskLabel') || { options: [] }).options]
            .find((op) => op.value) || {}).value || '' : 'Moyen');
        // ── « Intensité » est un champ de **texte**, non une liste ──
        //
        // Ma ronde le traitait comme un `<select>` : `int.options` étant
        // `undefined` sur un `<input>`, la branche était sautée et le champ
        // restait vide. Le garde du client (`if (!pid || !secteurId ||
        // !riskLabel || !intensite)`) refusait alors **avant tout envoi**, et le
        // geste n'atteignait jamais le réseau. Personne ne l'a su pendant des
        // semaines parce que le contrôle mesurait une **sonde** — un POST
        // fabriqué à côté — et non le geste : il voyait le 404 de la sonde et
        // concluait « la fiche est complète ». *Un contrôle qui mesure une sonde
        // au lieu du geste ne dit rien du geste.*
        await poser('rpIntensite', (document.getElementById('rpIntensite') || {}).tagName === 'SELECT'
          ? ([...(document.getElementById('rpIntensite') || { options: [] }).options]
            .find((op) => op.value) || {}).value || '' : 'Normale');
        await poser('rpCsrbo', '6');
        await poser('rpDebutCycle', '2031-01-15');
        d.finLaisseeVide = ((document.getElementById('rpFinCycle') || {}).value || '') === '';
        // Une ligne de sous-activité renseignée.
        const tr = document.querySelector('#rpSARowsWrap tbody tr');
        if (tr) {
          const risk = tr.querySelector('.rp-sa-risk');
          if (risk && risk.options && risk.options.length > 1) {
            risk.value = [...risk.options].find((op) => op.value).value;
            risk.dispatchEvent(new Event('change', { bubbles: true }));
          }
          const freq = tr.querySelector('.rp-sa-freq');
          if (freq) { freq.value = '2'; freq.dispatchEvent(new Event('input', { bubbles: true })); }
          await a(600);
        }
        d.ligneRenseignee = !!tr;

        // ── L'enregistrement : la route existe désormais ──
        //
        // Elle a été écrite le 4 novembre 2026 sur décision de la maîtrise
        // d'ouvrage (n° 5.f.65). Deux choses se mesurent ici, et la seconde a
        // demandé de changer d'instrument.
        //
        // D'abord le refus d'un corps vide, **provoqué** : un schéma qui
        // n'exigerait rien ne se verrait pas. Le refus est déclaré dans
        // `REFUS_ATTENDUS`, avec le nom de ce contrôle.
        d.codeEnEcriture = (await env('/risk-profiles', 'POST', { essai: true })).statut;
        d.codeEnLecture = (await env('/risk-profiles', 'GET')).statut;
        // Ensuite l'enregistrement par le geste de l'écran. **Un comptage sur
        // `/risk-profiles` ne le verrait pas** : la ronde a vidé l'état pour que
        // l'organisme redevienne candidat, mais PR le couvre toujours côté
        // serveur — et la règle de l'union veut que l'évaluation l'emporte. Le
        // profil est donc écrit *et masqué*. Ce qui le prouve est le **cycle**,
        // que la même transformation pose sur le prestataire.
        d.avant = (await jget('/risk-profiles')).length;
        // L'organisme retenu se lit dans la liste **avant** l'enregistrement :
        // la fenêtre se referme après, et son `<select>` part avec elle.
        const organisme = (document.getElementById('rpPrestataire') || {}).value || '';
        // `d.organisme` porte déjà le relevé de la cascade, trente lignes plus
        // haut : écrire dessus faisait tomber le contrôle voisin, sur une
        // assertion qui n'avait rien à voir. *Un relevé se nomme par ce qu'il
        // mesure, et deux mesures ne partagent pas un nom.*
        d.organismeRetenu = !!organisme;
        const cycleAvant = (await jget('/prestataires-risques'))
          .find((p) => p.id === organisme) || {};
        d.cycleAvant = cycleAvant.debut_cycle || '';
        document.querySelector('[onclick*="planSaveRiskProfile"]')?.click();
        await a(3500);
        d.apres = (await jget('/risk-profiles')).length;
        // Masqué par la règle de l'union, et c'est attendu.
        d.masqueParLUnion = d.apres === d.avant;
        const cycleApres = (await jget('/prestataires-risques'))
          .find((p) => p.id === organisme) || {};
        d.cycleApres = cycleApres.debut_cycle || '';
        d.cyclePose = d.cycleApres === '2031-01-15' && d.cycleApres !== d.cycleAvant;
        // La fin se déduit du début et du CSRBO, **côté serveur** : six mois.
        d.finDeduite = (cycleApres.fin_cycle || '') === '2031-07-15';
        // Et la fenêtre se referme d'elle-même : `planCloseModal` suit l'appel,
        // qui ne lève plus. Elle restait ouverte tant que la route manquait.
        d.fenetreResteOuverte = !!document.getElementById('rpPrestataire');
        document.querySelector('[onclick*="planCloseModal"]')?.click();
        await a(1500);
        d.fermee = !document.getElementById('rpPrestataire');
        S().data.prestataireRisques = evaluesAvant;
        if (typeof window.planRenderPage === 'function') window.planRenderPage();
        await a(1800);
        d.etatRendu = ((S().data || {}).prestataireRisques || []).length === evaluesAvant.length;
        return d;
      });

      // ── 2. Le cycle de surveillance, réglé en ligne dans le tableau ──
      await essai('cycle', async () => {
        const d = {};
        const champs = [...document.querySelectorAll('.cycle-date-input')];
        d.champs = champs.length;
        if (!champs.length) return d;
        const debut = champs.find((c) => (c.getAttribute('onchange') || '').includes("'debut_cycle'"));
        d.champDebut = !!debut;
        if (!debut) return d;
        const id = (/planUpdateCycleDate\('([^']+)'/.exec(debut.getAttribute('onchange') || '') || [])[1];
        d.organisme = !!id;
        const avant = ((S().data.prestataireRisques || []).find((p) => p.id === id) || {});
        d.csrbo = avant.csrbo;
        d.finAvant = avant.fin_cycle || '';
        d.debutAvant = avant.debut_cycle || '';

        // ── Un début postérieur à la fin est refusé ──
        //
        // `oasisDatesValider` prend les deux champs **de la ligne** : mon premier
        // essai posait une date après la fin en place, et le module l'a refusée
        // en silence — ce n'était pas un défaut, c'était la règle. On l'éprouve
        // donc comme telle, avant de poser une date valide.
        //
        // ── Et la date à poser se lit dans le document, non dans l'état ──
        //
        // Elle était écrite en dur (« 2031-03-10 »), choisie d'après la fin que
        // l'état portait. Le jour où le bloc précédent a su enregistrer un
        // profil, il a changé le cycle de cet organisme **en base** et la page
        // s'est redessinée avec ; la ronde avait par ailleurs restauré l'état
        // d'avant. La date en dur n'était plus après la fin affichée, et le
        // contrôle a dénoncé une règle qui tenait. *Ce qu'on pose au document se
        // décide d'après le document ; l'état peut en diverger, et il l'a fait.*
        const ligne = debut.closest('tr');
        const champFin = ligne ? [...ligne.querySelectorAll('.cycle-date-input')]
          .find((x) => (x.getAttribute('onchange') || '').includes("'fin_cycle'")) : null;
        d.finAffichee = champFin ? (champFin.value || '') : '';
        const apresLaFin = d.finAffichee
          ? `${Number(d.finAffichee.slice(0, 4)) + 1}${d.finAffichee.slice(4)}` : '2099-12-31';
        d.posee = apresLaFin;
        debut.value = apresLaFin;
        debut.dispatchEvent(new Event('change', { bubbles: true }));
        await a(2800);
        const refus = await jget('/prestataires-risques');
        const apresRefus = (Array.isArray(refus) ? refus : []).find((p) => p.id === id) || {};
        // Le serveur n'a pas bougé : on le lit **chez lui**, et non dans l'état.
        d.debutEnBaseAvant = apresRefus.debut_cycle || '';
        d.refuseApresLaFin = (apresRefus.debut_cycle || '') !== apresLaFin;

        // ── Une date antérieure à la fin passe, et part en base ──
        const champDebut = [...document.querySelectorAll('.cycle-date-input')]
          .find((x) => (x.getAttribute('onchange') || '').includes(`'${id}','debut_cycle'`));
        d.champRetrouve = !!champDebut;
        const valide = '2027-01-05';
        if (champDebut) {
          champDebut.value = valide;
          champDebut.dispatchEvent(new Event('change', { bubbles: true }));
          await a(3500);
        }
        const parRoute = await jget('/prestataires-risques');
        const apres = (Array.isArray(parRoute) ? parRoute : []).find((p) => p.id === id) || {};
        d.debutEnBase = apres.debut_cycle;
        d.finEnBase = apres.fin_cycle || '';
        // La fin n'est calculée que si elle était vide : ici elle ne l'est pas,
        // et le contrôle vérifie qu'elle est **laissée telle quelle**.
        d.finInchangee = d.finEnBase === d.finAvant;
        d.valide = valide;
        return d;
      });

      // ── 3. La synchronisation : relire les deux sources ──
      await essai('synchro', async () => {
        const d = {};
        const bouton = document.querySelector('[onclick*="planSyncPrestatairesRisques"]');
        d.bouton = !!bouton;
        if (!bouton) return d;
        // On vide l'état en mémoire : la synchronisation doit le regarnir.
        const avant = (S().data.riskProfiles || []).length;
        S().data.riskProfiles = [];
        S().data.prestataireRisques = [];
        bouton.click();
        for (let i = 0; i < 14 && (S().data.riskProfiles || []).length === 0; i += 1) {
          /* eslint-disable no-await-in-loop */
          await a(500);
        }
        d.profilsAvant = avant;
        d.profilsApres = (S().data.riskProfiles || []).length;
        d.organismesApres = (S().data.prestataireRisques || []).length;
        d.regarni = d.profilsApres === avant;
        return d;
      });
      return o;
    }, '/api/m/planification');

    {
      const R = rondeRisques;
      const Fe = R.fenetre || {};
      const Cy = R.cycle || {};
      const Sy = R.synchro || {};
      verifier('la fenêtre du profil n’offre que les organismes non évalués, et ses deux cascades remplissent le secteur puis ses sous-activités',
        Fe.page === 'prestataires' && Fe.ouverte === true
        && Fe.filtresActifs.length === 0
        // La règle : tous évalués, la liste ne porte que son invite.
        && Fe.organismesEnEtat >= 1 && Fe.evalues === Fe.organismesEnEtat
        && Fe.optionsQuandToutEstEvalue === 1
        // L'état vidé en mémoire, ils redeviennent candidats.
        && Fe.optionsApres === Fe.organismesEnEtat + 1
        // Cascade 1 : rien avant le choix, le secteur rempli après.
        && Fe.secteurAvant === '' && Fe.organisme.offre === true
        && Fe.secteurRempli === true
        // Cascade 2 : les lignes de sous-activité paraissent avec le secteur.
        && Fe.secteur.offre === true && Fe.lignes >= 1
        && Fe.ligneRenseignee === true
        // Et la ronde rend l'état qu'elle a vidé.
        && Fe.etatRendu === true,
        JSON.stringify(Fe).slice(0, 460));
      verifier('le geste d’enregistrement du profil atteint sa route, un corps vide y est refusé, et le cycle prouve l’écriture que l’union masque',
        // La fiche est complète et la fin de cycle laissée au calcul.
        Fe.finLaisseeVide === true
        // Le serveur lit les profils, et refuse un corps qui n'a rien.
        && Fe.codeEnLecture === 200 && Fe.codeEnEcriture === 400
        // Le profil est écrit, et **masqué** : PR couvre ce couple, et
        // l'évaluation l'emporte sur la saisie directe.
        && typeof Fe.avant === 'number' && Fe.masqueParLUnion === true
        // Ce qui prouve l'écriture, c'est le cycle que la même transformation
        // pose — avec sa fin déduite côté serveur.
        && Fe.organismeRetenu === true && Fe.cyclePose === true && Fe.finDeduite === true
        // Et la fenêtre se referme d'elle-même : l'appel ne lève plus.
        && Fe.fenetreResteOuverte === false
        && Fe.fermee === true,
        JSON.stringify({ lecture: Fe.codeEnLecture, ecriture: Fe.codeEnEcriture,
          profils: [Fe.avant, Fe.apres], cycle: [Fe.cycleAvant, Fe.cycleApres],
          finDeduite: Fe.finDeduite,
          ouverte: Fe.fenetreResteOuverte, fermee: Fe.fermee }));
      verifier('le cycle se règle en ligne, un début postérieur à la fin est refusé, et un début valide part en base sans toucher à la fin',
        Cy.champs >= 1 && Cy.champDebut === true && Cy.organisme === true
        && Cy.finAffichee !== '' && !!Cy.posee
        // Une date après la fin ne passe pas : rien n'a changé en base.
        && Cy.refuseApresLaFin === true
        // Une date avant la fin passe, et la fin reste celle qu'elle était.
        && Cy.champRetrouve === true && Cy.debutEnBase === Cy.valide
        && Cy.finInchangee === true,
        JSON.stringify(Cy));
      verifier('la synchronisation relit les deux sources et regarnit l’état que la ronde avait vidé',
        Sy.bouton === true
        && Sy.profilsApres === Sy.profilsAvant && Sy.regarni === true
        && Sy.organismesApres >= 1,
        JSON.stringify(Sy));
    }

    // ══════════════════════════════════════════════════════════════════
    //  La coquille de PLAN : barre, notifications, thème, langue
    // ══════════════════════════════════════════════════════════════════
    //
    // Les gestes de la coquille sont les derniers de PLAN à n'avoir jamais été
    // exercés. Trois bascules, deux réglages qui touchent toute la page, les
    // sous-onglets, et l'écouteur qui ferme le panneau quand on clique ailleurs.
    //
    // La langue est le geste le plus intrusif de l'écran : elle change tous les
    // libellés, et un contrôle qui la laisserait changée ferait tomber les
    // suivants. La ronde la rend, et le vérifie.
    etape = 'coquille de PLAN';
    await ouvrir('dashboard');
    await attendre(2500);
    const rondeCoquille = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.PLAN_STATE || {};

      // ── 1. Les deux replis de la barre latérale ──
      await essai('barreLaterale', async () => {
        const d = {};
        d.repliAvant = !!S().sidebarCollapsed;
        d.classeAvant = document.body.classList.contains('app-sidebar-collapsed');
        const bouton = document.querySelector('[onclick*="planToggleSidebar"]');
        d.bouton = !!bouton;
        bouton?.click();
        await a(1500);
        d.repliApres = !!S().sidebarCollapsed;
        d.classeApres = document.body.classList.contains('app-sidebar-collapsed');
        // Et dans l'autre sens : une bascule qui ne se relève pas passerait un
        // contrôle unilatéral (la leçon des six bascules du portail).
        document.querySelector('[onclick*="planToggleSidebar"]')?.click();
        await a(1500);
        d.repliRendu = !!S().sidebarCollapsed === d.repliAvant;
        d.classeRendue = document.body.classList.contains('app-sidebar-collapsed') === d.classeAvant;

        // Le repli mobile a son propre geste, posé sur le fond de la barre.
        const fond = document.querySelector('[onclick*="planToggleMobileSidebar"]');
        d.fondMobile = !!fond;
        document.querySelector('.app-sidebar')?.classList.add('mobile-open');
        await a(600);
        d.ouvertMobileAvant = !!document.querySelector('.app-sidebar.mobile-open');
        fond?.click();
        await a(1200);
        d.ouvertMobileApres = !!document.querySelector('.app-sidebar.mobile-open');
        return d;
      });

      // ── 2. Le panneau de notifications, et le clic qui le referme ──
      await essai('notifications', async () => {
        const d = {};
        const cloche = document.querySelector('[onclick*="planToggleNotifPanel"]');
        d.cloche = !!cloche;
        d.panneauAvant = !!document.getElementById('planNotifPanel');
        cloche?.click();
        await a(1800);
        d.panneauOuvert = !!document.getElementById('planNotifPanel');
        // L'écouteur posé sur le document : un clic ailleurs le referme. C'est
        // le geste que la souris fait sans y penser, et il n'avait jamais été
        // exercé — ni l'écouteur, ni le `getElementById` qui retire le panneau.
        document.body.click();
        await a(1500);
        d.panneauFermeParLeDehors = !document.getElementById('planNotifPanel');
        // Et par la cloche elle-même, dans les deux sens.
        document.querySelector('[onclick*="planToggleNotifPanel"]')?.click();
        await a(1500);
        d.rouvertParLaCloche = !!document.getElementById('planNotifPanel');
        document.querySelector('[onclick*="planToggleNotifPanel"]')?.click();
        await a(1500);
        d.refermeParLaCloche = !document.getElementById('planNotifPanel');
        return d;
      });

      // ── 3. Les sous-onglets, que la configuration ne déclare nulle part ──
      //
      // `planRenderApp` sait rendre une barre de sous-onglets — `if
      // (config?.subs?.length)` — et aucune des six entrées de `PLAN_NAV` ne
      // porte de `subs`. La barre n'est donc jamais rendue, et le geste qui
      // changerait le sous-état est inatteignable. On le constate sur **toutes**
      // les pages, plutôt que de le supposer d'après une seule.
      await essai('sousOnglets', async () => {
        const d = { pages: {} };
        const pages = ['dashboard', 'prestataires', 'plans', 'workflow',
          'mes-activites', 'historique'];
        for (const p of pages) {
          /* eslint-disable no-await-in-loop */
          if (typeof window.planNavigateTo === 'function') window.planNavigateTo(p);
          await a(1800);
          d.pages[p] = {
            barre: document.querySelectorAll('.sub-nav').length,
            onglets: document.querySelectorAll('.sub-nav-btn').length,
            montee: S().currentPage === p,
          };
        }
        d.visitees = Object.values(d.pages).filter((x) => x.montee).length;
        d.aucuneBarre = Object.values(d.pages).every((x) => x.barre === 0);
        d.aucunOnglet = Object.values(d.pages).every((x) => x.onglets === 0);
        d.sousEtat = S().currentSub;
        return d;
      });

      // ── 4. Le thème et la langue, qui touchent toute la page ──
      await essai('theme', async () => {
        const d = {};
        if (typeof window.planNavigateTo === 'function') window.planNavigateTo('dashboard');
        await a(2000);
        d.themeAvant = S().theme;
        d.attributAvant = document.documentElement.getAttribute('data-theme');
        const points = [...document.querySelectorAll('.theme-dot')];
        d.points = points.length;
        const autre = points.find((p) => p.getAttribute('data-theme') !== d.themeAvant);
        d.autreOffert = !!autre;
        const vise = autre ? autre.getAttribute('data-theme') : null;
        autre?.click();
        await a(1800);
        d.themeApres = S().theme;
        d.attributApres = document.documentElement.getAttribute('data-theme');
        d.visePose = d.themeApres === vise;
        // On rend le thème de départ.
        [...document.querySelectorAll('.theme-dot')]
          .find((p) => p.getAttribute('data-theme') === d.themeAvant)?.click();
        await a(1800);
        d.themeRendu = S().theme === d.themeAvant;
        return d;
      });

      await essai('langue', async () => {
        const d = {};
        d.langueAvant = S().lang;
        const boutons = [...document.querySelectorAll('.lang-btn')];
        d.boutons = boutons.length;
        // Un libellé témoin, pour voir la page changer de langue.
        const temoin = () => (document.querySelector('.nav-btn span') || {}).textContent || '';
        d.temoinAvant = temoin();
        const autre = boutons.find((b) => !b.classList.contains('active'));
        d.autreOffert = !!autre;
        autre?.click();
        await a(2500);
        d.langueApres = S().lang;
        d.temoinApres = temoin();
        d.libelleChange = d.temoinApres !== d.temoinAvant && d.temoinApres !== '';
        // Et l'on rend la langue de départ : sans quoi tout ce qui suit lirait
        // des libellés d'une autre langue.
        [...document.querySelectorAll('.lang-btn')]
          .find((b) => (b.getAttribute('onclick') || '').includes(`'${d.langueAvant}'`))?.click();
        await a(2500);
        d.langueRendue = S().lang === d.langueAvant;
        d.temoinRendu = temoin() === d.temoinAvant;
        return d;
      });
      return o;
    });

    {
      const Q = rondeCoquille;
      const Ba = Q.barreLaterale || {};
      const No = Q.notifications || {};
      const So = Q.sousOnglets || {};
      const Th = Q.theme || {};
      const La = Q.langue || {};
      verifier('la barre latérale se replie et se relève, et son fond mobile la referme',
        Ba.bouton === true
        && Ba.repliApres !== Ba.repliAvant
        && Ba.classeApres !== Ba.classeAvant
        // Prise dans les deux sens : une bascule qui ne se relève pas passerait.
        && Ba.repliRendu === true && Ba.classeRendue === true
        && Ba.fondMobile === true
        && Ba.ouvertMobileAvant === true && Ba.ouvertMobileApres === false,
        JSON.stringify(Ba));
      verifier('le panneau de notifications s’ouvre par sa cloche, se referme par un clic ailleurs, et par sa cloche dans les deux sens',
        No.cloche === true && No.panneauAvant === false
        && No.panneauOuvert === true
        // L'écouteur du document : le clic qui ferme sans viser le panneau.
        && No.panneauFermeParLeDehors === true
        && No.rouvertParLaCloche === true && No.refermeParLaCloche === true,
        JSON.stringify(No));
      verifier('aucune page de PLAN ne déclare de sous-onglets, et le geste qui changerait le sous-état est donc inatteignable',
        // Les six pages sont montées, et aucune ne rend la barre que le code
        // sait pourtant produire.
        So.visitees === 6 && So.aucuneBarre === true && So.aucunOnglet === true,
        JSON.stringify(So).slice(0, 420));
      verifier('le thème se change par ses pastilles, suit sur la racine du document, et se rend',
        Th.points >= 2 && Th.autreOffert === true
        && Th.visePose === true
        && Th.attributApres === Th.themeApres
        && Th.attributApres !== Th.attributAvant
        && Th.themeRendu === true,
        JSON.stringify(Th));
      verifier('la langue se change, les libellés de la barre suivent, et la ronde la rend',
        La.boutons >= 2 && La.autreOffert === true
        && La.langueApres !== La.langueAvant
        && La.libelleChange === true
        // Rendue : sans quoi tout ce qui suit lirait une autre langue.
        && La.langueRendue === true && La.temoinRendu === true,
        JSON.stringify(La));
    }

    // ══════════════════════════════════════════════════════════════════
    //  Les derniers gestes de PLAN : durée, tri, dépliants, fond du volet
    // ══════════════════════════════════════════════════════════════════
    //
    // Ce qui reste n'a pas de famille : un champ qui calcule une date, un
    // en-tête qui trie, deux dépliants qui ne passent par aucune fonction
    // nommée, et le fond d'un volet qui le referme. Des gestes que personne ne
    // remarque, et dont aucun n'était exercé.
    etape = 'derniers gestes de PLAN';
    await ouvrir('plans');
    await attendre(2500);
    const rondeEpars = await page.evaluate(async (api) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const env = async (url, methode, corps) => {
        const rep = await fetch(api + url, {
          method: methode, credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          ...(corps ? { body: JSON.stringify(corps) } : {}),
        });
        let b = null; try { b = await rep.json(); } catch { /* vide */ }
        return { statut: rep.status, corps: b };
      };
      const plans = async () => {
        const r = await (await fetch(`${api}/plans`, { credentials: 'same-origin' })).json();
        return Array.isArray(r) ? r : (r.plans || []);
      };
      const S = () => window.PLAN_STATE || {};

      // ── 1. La durée, qui calcule la fin, et le tri des thèmes ──
      await essai('fiche', async () => {
        const d = {};
        o.deja = (await plans()).length;
        const cree = await env('/plans', 'POST', {
          titre: 'Plan des derniers gestes', annee: 2033,
          type: 'periodique', domaine_id: '', secteur_id: '',
        });
        o.planId = (cree.corps || {}).id;
        d.semis = !!o.planId;
        // Une activité : le dépliant de la phase 3 vit dans la table des
        // activités d'un plan, et un plan vide n'en a pas.
        if (o.planId) {
          await env(`/plans/${o.planId}/activites`, 'POST', {
            objet: 'Activité des derniers gestes', date_debut: '2033-07-04',
            date_fin: '2033-07-08', nombre_inspecteurs: 1, lieu_activite: 'Niamey',
          });
        }
        if (typeof window.planLoadData === 'function') await window.planLoadData();
        await a(1500);
        if (typeof window.planShowActivityModal === 'function') {
          window.planShowActivityModal(o.planId);
        }
        await a(3000);
        d.fenetre = !!document.getElementById('actDuree');

        // Les trois champs sont liés : la durée calcule la fin depuis le début.
        const debut = document.getElementById('actDebut');
        const fin = document.getElementById('actFin');
        const duree = document.getElementById('actDuree');
        d.troisChamps = !!(debut && fin && duree);
        if (d.troisChamps) {
          debut.value = '2033-06-06';
          debut.dispatchEvent(new Event('change', { bubbles: true }));
          await a(800);
          fin.value = '';
          d.finVidee = fin.value === '';
          duree.value = '5';
          duree.dispatchEvent(new Event('input', { bubbles: true }));
          await a(900);
          d.finCalculee = fin.value;
          // Cinq jours à partir du 6 juin : le module compte les jours ouvrés
          // ou les jours francs — on relève ce qu'il rend, sans le supposer.
          d.finNonVide = !!fin.value;
        }

        // Le tri de la table des thèmes : un en-tête, et l'indicateur qui suit.
        const secteur = document.getElementById('actSecteur');
        if (secteur && secteur.options.length > 1) {
          secteur.value = secteur.options[1].value;
          secteur.dispatchEvent(new Event('change', { bubbles: true }));
          await a(2200);
        }
        const entetes = [...document.querySelectorAll('[onclick*="planSortThemeTable"]')];
        d.entetes = entetes.length;
        if (entetes.length) {
          // La table est celle dont l'en-tête cliqué fait partie — mon premier
          // jet relevait la première sous-activité, qui ne bouge jamais : le
          // contrôle comparait trois fois la même chaîne et se croyait vrai.
          const table = entetes[0].closest('table');
          d.table = !!table;
          const ordre = () => (table
            ? [...table.querySelectorAll('tbody tr')]
              .map((l) => (l.textContent || '').trim().slice(0, 24)).join('|')
            : '');
          d.lignes = table ? table.querySelectorAll('tbody tr').length : 0;
          d.avantTri = ordre();
          entetes[0].click();
          await a(1500);
          d.indicateur = !!document.querySelector('.sort-ind');
          d.apresTri = ordre();
          // Trier deux fois rend l'ordre inverse : le geste est pris dans les
          // deux sens, comme toute bascule.
          entetes[0].click();
          await a(1500);
          d.apresSecondTri = ordre();
        }
        document.querySelector('[onclick*="planCloseModal"]')?.click();
        await a(1200);
        d.fermee = !document.getElementById('actDuree');
        return d;
      });

      // ── 2. La synchronisation des risques d'un plan ──
      await essai('synchroRisques', async () => {
        const d = {};
        if (typeof window.planOpenDetail === 'function') await window.planOpenDetail(o.planId);
        await a(3000);
        const bouton = [...document.querySelectorAll('[onclick*="planSyncRisksSelective"]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.planId));
        d.bouton = !!bouton;
        // Ce que le serveur a à dire avant qu'on presse : s'il n'y a rien à
        // reporter, le module le dit et n'ouvre pas de fenêtre. On relève le
        // cas rencontré plutôt que d'en supposer un.
        const avis = await env(`/plans/${o.planId}/sync-risques`, 'GET');
        d.codeAvis = avis.statut;
        d.aDesChangements = !!(avis.corps || {}).has_changes;
        bouton?.click();
        await a(3000);
        d.fenetre = !!document.querySelector('[onclick*="planApplySyncSelection"]');
        if (d.fenetre) {
          const cases = [...document.querySelectorAll('.sync-check:not([disabled])')];
          d.cases = cases.length;
          cases.forEach((c) => { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
          await a(800);
          d.cochees = document.querySelectorAll('.sync-check:checked:not([disabled])').length;
          document.querySelector('[onclick*="planApplySyncSelection"]')?.click();
          await a(3500);
          d.fenetreFermee = !document.querySelector('[onclick*="planApplySyncSelection"]');
        }
        return d;
      });

      // ── 3. Deux dépliants sans fonction nommée ──
      await essai('depliants', async () => {
        const d = {};
        // Le dépliant vit dans `_renderActivitiesTable` — la table des
        // activités de la **page de détail** d'un plan, non la liste des plans.
        if (typeof window.planOpenDetail === 'function') await window.planOpenDetail(o.planId);
        await a(3200);
        d.detail = (S().selectedPlan || {}).id === o.planId;
        d.activites = ((S().selectedPlan || {}).activites || []).length;
        // Son gestionnaire est une expression —
        // `this.closest('tr').nextElementSibling.classList.toggle` —, sans nom
        // de fonction : rien ne l'avait jamais pris.
        const bascule = document.querySelector('[onclick*="this.closest"]');
        d.bouton = !!bascule;
        if (bascule) {
          const ligne = bascule.closest('tr');
          const panneau = ligne ? ligne.nextElementSibling : null;
          d.panneau = !!panneau;
          d.cacheAvant = panneau ? panneau.hidden || panneau.classList.contains('hidden') : null;
          bascule.click();
          await a(1200);
          d.cacheApres = panneau ? panneau.hidden || panneau.classList.contains('hidden') : null;
          bascule.click();
          await a(1200);
          d.cacheRendu = panneau
            ? (panneau.hidden || panneau.classList.contains('hidden')) === d.cacheAvant : null;
        }
        return d;
      });

      // ── 4. Le volet du calendrier, fermé par son fond ──
      await essai('fondDuVolet', async () => {
        const d = {};
        if (typeof window.planNavigateTo === 'function') window.planNavigateTo('dashboard');
        await a(2500);
        document.querySelector('[onclick^="planChoisirCarte"]')?.click();
        await a(1400);
        document.querySelector('[onclick^="planOuvrirCalendrier"]')?.click();
        await a(3000);
        const volet = () => (document.getElementById('planVolet') || { innerHTML: '' }).innerHTML.length;
        d.ouvert = volet() > 500;
        // Le défilement du calendrier du tableau de bord, qui redessine.
        const defiler = document.querySelector('#planVolet [onclick^="planCalDefiler"]')
          || document.querySelector('[onclick^="planCalDefiler"]');
        d.defiler = !!defiler;
        defiler?.click();
        await a(1600);
        d.apresDefilement = volet() > 500;
        // Le fond : un écouteur posé à la main, que seul un clic hors du
        // contenu atteint. `fond` est le conteneur même du volet.
        const fond = document.getElementById('planVoletFond')
          || document.querySelector('.plan-volet-fond, .pr-slicer-overlay');
        d.fond = !!fond;
        if (fond) {
          fond.click();
          await a(1800);
          d.fermeParLeFond = volet() === 0 || !document.querySelector('[onclick*="planFermerCalendrier"]');
        }
        if (!d.fermeParLeFond) {
          document.querySelector('[onclick^="planFermerCalendrier"]')?.click();
          await a(1200);
        }
        return d;
      });

      // ── 5. Ménage ──
      const encore = (await plans()).map((p) => p.id);
      if (o.planId && encore.includes(o.planId)) await env(`/plans/${o.planId}`, 'DELETE');
      o.restants = (await plans()).length;
      o.rendueAuDepart = o.restants === o.deja;
      return o;
    }, '/api/m/planification');

    {
      const E = rondeEpars;
      const Fi = E.fiche || {};
      const Sr = E.synchroRisques || {};
      const De = E.depliants || {};
      const Fd = E.fondDuVolet || {};
      verifier('dans la fiche d’activité, la durée calcule la fin, et l’en-tête des thèmes trie dans les deux sens',
        Fi.semis === true && Fi.fenetre === true && Fi.troisChamps === true
        // La fin vidée, la durée la reconstitue.
        && Fi.finVidee === true && Fi.finNonVide === true
        && Fi.finCalculee > '2033-06-06'
        // Le tri : un en-tête, son indicateur, et l'ordre des lignes de **sa**
        // table, qui change puis s'inverse.
        && Fi.entetes >= 1 && Fi.table === true && Fi.lignes >= 2
        && Fi.indicateur === true
        && Fi.apresTri !== Fi.avantTri
        && Fi.apresSecondTri !== Fi.apresTri
        && Fi.fermee === true,
        JSON.stringify(Fi).slice(0, 440));
      verifier('la synchronisation des risques d’un plan interroge le serveur, et n’ouvre sa fenêtre que s’il y a quelque chose à reporter',
        Sr.bouton === true && Sr.codeAvis === 200
        // Le dispositif ne montre la fenêtre que s'il y a des écarts : on
        // mesure le cas rencontré, et la cohérence des deux.
        && (Sr.aDesChangements
          ? (Sr.fenetre === true && Sr.cases >= 1 && Sr.cochees === Sr.cases
            && Sr.fenetreFermee === true)
          : Sr.fenetre === false),
        JSON.stringify(Sr));
      verifier('le détail d’une activité se déplie et se replie, sans passer par aucune fonction nommée',
        De.detail === true && De.activites >= 1
        && De.bouton === true && De.panneau === true
        && De.cacheApres !== De.cacheAvant
        && De.cacheRendu === true,
        JSON.stringify(De));
      verifier('le volet du calendrier défile, et son fond le referme',
        Fd.ouvert === true && Fd.defiler === true && Fd.apresDefilement === true
        && Fd.fond === true && Fd.fermeParLeFond === true,
        JSON.stringify(Fd));
      verifier('la ronde des derniers gestes rend le module à son compte',
        E.rendueAuDepart === true,
        JSON.stringify({ deja: E.deja, restants: E.restants }));
    }

    verifier('aucune erreur de console ni requête échouée sur PLAN',
      incidents.length === 0, incidents.slice(0, 4).join(' · '));
  } finally {
    if (process.env.OASIS_MOUCHARD && navigateur) {
      const vu = { enLigne: [], ecouteurs: [], propriete: [], jsx: [], barre: [], poses: 0, pages: 0 };
      for (const p of await navigateur.pages()) {
        try {
          /* eslint-disable no-await-in-loop */
          const j = await p.evaluate(() => {
            const d = JSON.parse(localStorage.getItem('__oasis_gestes') || 'null');
            return { durable: d, vivante: !!window.__gestes, poses: window.__gestes ? window.__gestes.poses : 0 };
          });
          if (j.vivante) { vu.pages += 1; vu.poses += j.poses; }
          if (j.durable && !vu.enLigne.length && !vu.jsx.length) {
            vu.enLigne.push(...j.durable.enLigne);
            vu.ecouteurs.push(...j.durable.ecouteurs);
            vu.propriete.push(...(j.durable.propriete || []));
            vu.jsx.push(...(j.durable.jsx || []));
            // Les actions remises au socle : quatrième canal du
            // mouchard (ADR-003, 5.f.43).
            vu.barre.push(...(j.durable.barre || []));
          }
        } catch { /* page déjà partie : le registre durable l'a gardée */ }
      }
      fs.writeFileSync(process.env.OASIS_MOUCHARD, JSON.stringify(vu));
    }
    if (navigateur) await navigateur.close();
    await srv.arreter();
  }
  return bilan('PLAN (navigateur)');
};
