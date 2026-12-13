// CARE dans un navigateur — la suite n° 0.b de l'écran « Mesures d'application »
// (ADR-003, 5.f.18).
//
// Cinquième écran, et le patron ne change plus : barre conforme à la source,
// atteignabilité de toute page de l'aiguillage, tour des pages par de vrais
// clics, puis la ronde des gestes **des** pages — volets et fenêtres ouverts
// puis refermés, bascules dans les deux sens. Aucune écriture.
//
// ── La mesure qui a précédé l'écriture ──
//
// Les cinq pages ont été ouvertes à la main : de **657** caractères (« États »)
// à **3 001** (« Tableau de bord »), aucun débordement, **aucun incident de
// console**. Les seuils ci-dessous viennent de là.
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');
const { demarrer, verifier, bilan, refusAttendus } = require('./harness');

const RACINE = path.join(__dirname, '..', '..');
// Depuis la conversion de la coquille (ADR-003, n° 5.f.124), le menu se lit dans
// `libelles.ts`, l'aiguillage dans `coquille.ts`, et les chemins vers une page
// dans toute la source de CARE.
const SOURCE = path.join(RACINE, 'frontend', 'mesures');
const SOURCE_NAV = path.join(SOURCE, 'libelles.ts');
const SOURCE_AIGUILLAGE = path.join(SOURCE, 'coquille.ts');
const IDENTIFIANT = 'superadmin@anac.bj';
const MOT_DE_PASSE = 'Aerosup@2026!Uemoa';

function pagesDeclarees() {
  const texte = fs.readFileSync(SOURCE_NAV, 'utf8');
  const bloc = /export const MES_NAV\b[^=]*= \{([\s\S]*?)\n\};/.exec(texte);
  if (!bloc) {
    throw new Error('refus : MES_NAV introuvable dans frontend/mesures/libelles.ts —'
      + ' le contrôle ne sait plus quelles pages l’écran déclare.');
  }
  const cles = [...bloc[1].matchAll(/^\s{2}([\w-]+):\s*\{/gm)].map((m) => m[1]);
  if (!cles.length) throw new Error('refus : MES_NAV ne se lit plus entrée par entrée.');
  return cles;
}

function sources(rep) {
  return fs.readdirSync(rep, { withFileTypes: true }).flatMap((e) => {
    const c = path.join(rep, e.name);
    if (e.isDirectory()) return sources(c);
    return /\.tsx?$/.test(e.name) ? [c] : [];
  });
}

// L'aiguillage de CARE porte quatre cas **et un défaut** : le tableau de bord
// n'a pas de `case`, il est ce que l'aiguillage rend quand il ne reconnaît rien.
// Un contrôle qui exigerait un cas par entrée de menu le dénoncerait à tort.
// Un cas rend une page importée (`mesRenderMesures()`) ou publiée par un autre
// paquet (`requis('mesRenderEtats')()`) : les deux formes se lisent.
function aiguillageEtChemins() {
  const texte = fs.readFileSync(SOURCE_AIGUILLAGE, 'utf8');
  const rendues = [...texte.matchAll(/^\s*case '([\w-]+)': corps = (?:mes\w+|requis\('mes\w+'\))\(\);/gm)]
    .map((m) => m[1]);
  if (!rendues.length) {
    throw new Error('refus : l’aiguillage de CARE ne se lit plus dans frontend/mesures/coquille.ts.');
  }
  const ouvrables = new Set();
  sources(SOURCE).forEach((f) => {
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/mesNavigateTo'?\)?\(\s*'([\w-]+)'/g)) ouvrables.add(m[1]);
    for (const m of t.matchAll(/currentPage\s*=\s*'([\w-]+)'/g)) ouvrables.add(m[1]);
  });
  return { rendues, ouvrables: [...ouvrables] };
}

module.exports = async function mesuresNavigateurSmoke(port) {
  console.log('\n── CARE : l’écran « Mesures d’application » dans un navigateur ──');
  const srv = await demarrer({ port });
  let navigateur = null;
  const incidents = [];
  try {
    // Délai de protocole : voir la raison dans `surv.smoke.js` (n° 5.f.30) —
    // une campagne de huit suites de navigateur a dépassé le défaut.
    navigateur = await puppeteer.launch({
      headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'],
      protocolTimeout: 300000,
    });
    const mouchard = process.env.OASIS_MOUCHARD
      ? require(path.join(RACINE, 'scripts', 'relever-gestes.js')).MOUCHARD : null;
    const page = await navigateur.newPage();
    if (mouchard) await page.evaluateOnNewDocument(mouchard);
    await page.setViewport({ width: 1440, height: 900 });

    let care = false;
    let etape = 'montage';

    // Le mécanisme des refus déclarés vit dans le harnais (n° 5.f.60) : une
    // règle qui **refuse** ne se mesure qu'en la provoquant, et la provoquer
    // ferait rougir le collecteur ci-dessous si rien ne l'avait déclarée.
    const refusDeclares = refusAttendus();
    page.on('console', (m) => {
      if (care && m.type() === 'error' && !refusDeclares.bruit(m.text())) {
        incidents.push(`[${etape}] console : ${m.text().slice(0, 160)}`);
      }
    });
    page.on('pageerror', (e) => {
      if (care) incidents.push(`[${etape}] exception : ${String(e.message).slice(0, 160)}`);
    });
    page.on('requestfailed', (r) => {
      if (care) incidents.push(`[${etape}] requête : ${r.url().slice(0, 120)} (${(r.failure() || {}).errorText || 'sans motif'})`);
    });
    page.on('response', (r) => {
      if (!care || r.status() < 400) return;
      if (refusDeclares.attendu(r.status(), r.url())) return;
      incidents.push(`[${etape}] ${r.status()} ${r.url().replace(srv.base, '').slice(0, 120)}`);
    });

    await page.goto(`${srv.base}/login.html`, { waitUntil: 'networkidle2' });
    await page.type('#username', IDENTIFIANT);
    await page.type('#password', MOT_DE_PASSE);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
      page.click('#loginForm button[type="submit"]'),
    ]);
    care = true;
    await page.goto(`${srv.base}/modules/mesures/index.html`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('.nav-btn[data-page]', { timeout: 20000 }).catch(() => {});
    await page.waitForFunction(
      () => {
        const el = document.getElementById('mes-content');
        return el && el.textContent.trim().length > 200;
      }, { timeout: 20000 },
    ).catch(() => {});

    const monte = await page.evaluate(() => ({
      pages: [...document.querySelectorAll('.nav-btn[data-page]')].map((b) => b.dataset.page),
      contenu: (document.getElementById('mes-content') || { textContent: '' }).textContent.trim().length,
      retour: document.querySelectorAll('.oasis-back-btn').length,
      mort: document.querySelectorAll('.btn-back-portal').length,
    }));
    verifier('l’écran CARE se monte, avec sa barre et son contenu',
      monte.pages.length > 0 && monte.contenu > 200
      && monte.retour === 1 && monte.mort === 0, JSON.stringify(monte));

    let declarees = [];
    let refus = null;
    try { declarees = pagesDeclarees(); } catch (e) { refus = e.message; }
    const manquantes = declarees.filter((p) => !monte.pages.includes(p));
    const inattendues = monte.pages.filter((p) => !declarees.includes(p));
    verifier('la barre de CARE porte exactement les pages que la source déclare',
      !refus && declarees.length > 0 && !manquantes.length && !inattendues.length,
      refus || `${declarees.length} déclarées`
        + `${manquantes.length ? ` — absentes : ${manquantes.join(', ')}` : ''}`
        + `${inattendues.length ? ` — inattendues : ${inattendues.join(', ')}` : ''}`);

    let aig = null;
    let refusAig = null;
    try { aig = aiguillageEtChemins(); } catch (e) { refusAig = e.message; }
    if (refusAig) {
      verifier('toute page de CARE que l’aiguillage rend est atteignable', false, refusAig);
    } else {
      const sansChemin = aig.rendues
        .filter((p) => !declarees.includes(p) && !aig.ouvrables.includes(p));
      verifier('toute page de CARE que l’aiguillage rend est atteignable',
        sansChemin.length === 0,
        sansChemin.length ? `sans chemin : ${sansChemin.join(', ')}`
          : `${aig.rendues.length} cas rendus, ${aig.ouvrables.length} ouvrable(s)`);
    }

    const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
    const ouvrir = (cle) => page.evaluate(
      (c) => document.querySelector(`.nav-btn[data-page="${c}"]`)?.click(), cle,
    );
    const vues = {};
    for (const cle of monte.pages) {
      etape = cle;
      /* eslint-disable no-await-in-loop */
      await ouvrir(cle);
      await attendre(2400);
      vues[cle] = await page.evaluate(() => {
        const z = document.getElementById('mes-content');
        return {
          longueur: z ? z.textContent.trim().length : 0,
          debord: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          empreinte: z ? `${z.textContent.trim().length}:${z.querySelectorAll('[onclick]').length}` : '',
        };
      });
    }
    etape = 'pages';
    const maigres = Object.entries(vues).filter(([, v]) => v.longueur < 200)
      .map(([c, v]) => `${c}=${v.longueur}`);
    verifier('chaque page de CARE se remplit', maigres.length === 0,
      maigres.length ? `trop maigres : ${maigres.join(', ')}`
        : Object.entries(vues).map(([c, v]) => `${c}=${v.longueur}`).join(' '));
    const emp = Object.entries(vues).map(([c, v]) => [c, v.empreinte]);
    const jumelles = [];
    for (let i = 0; i < emp.length; i += 1) {
      for (let j = i + 1; j < emp.length; j += 1) {
        if (emp[i][1] === emp[j][1]) jumelles.push(`${emp[i][0]}=${emp[j][0]}`);
      }
    }
    verifier('les pages de CARE diffèrent les unes des autres',
      jumelles.length === 0, jumelles.join(', ') || `${emp.length} pages distinctes`);
    const debordantes = Object.entries(vues).filter(([, v]) => v.debord > 0)
      .map(([c, v]) => `${c}=${v.debord}px`);
    verifier('aucune page de CARE ne déborde à droite',
      debordantes.length === 0, debordantes.join(', ') || 'aucun débordement');

    // ── Les gestes de chaque page ──
    etape = 'gestes';
    const gestes = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const r = {};
      // La racine est `mesModalRoot`, et non `mesModal` : le premier essai
      // mesurait un élément qui n'existe pas, et rendait 0 sur une fenêtre bien
      // ouverte. Lu dans `mesAfficherModal`.
      const modal = () => (document.getElementById('mesModalRoot') || { innerHTML: '' }).innerHTML.length;
      const volet = () => (document.getElementById('mesVoletRoot') || { innerHTML: '' }).innerHTML.length;
      const page_ = async (c) => {
        document.querySelector(`.nav-btn[data-page="${c}"]`)?.click();
        await a(2400);
      };
      // Tableau de bord : le graphe par catégorie, et la remise des filtres.
      await page_('dashboard');
      const contenu = () => (document.getElementById('mes-content') || { textContent: '' }).textContent.trim().length;
      r.tdbAvant = contenu();
      document.querySelector('[onclick^="mesGrapheCategorie"]')?.click();
      await a(1600);
      document.querySelector('[onclick^="mesResetFiltresDashboard"]')?.click();
      await a(1600);
      r.tdbApres = contenu();
      // Carences : la fenêtre d'un constat, ouverte et refermée.
      await page_('critiques');
      document.querySelector('[onclick^="mesResetFiltresCritiques"]')?.click();
      await a(1500);
      const constat = document.querySelector('[onclick^="mesOuvrirConstat"]');
      r.boutonConstat = !!constat;
      if (constat) {
        constat.click();
        await a(2500);
        r.constatOuvert = Math.max(modal(), volet());
        document.querySelector('[onclick^="mesFermerModal"], [onclick^="mesFermerVolet"]')?.click();
        await a(1500);
        r.constatFerme = Math.max(modal(), volet());
      }
      // Mesures et États : leurs gestes de lecture.
      await page_('mesures');
      document.querySelector('[onclick^="mesResetFiltresMesures"]')?.click();
      await a(1500);
      await page_('etats');
      const voir = document.querySelector('[onclick^="mesEtatsVoir"]');
      r.boutonEtats = !!voir;
      if (voir) { voir.click(); await a(2200); }
      r.etats = contenu();
      // Paramètres : la barre latérale dans les deux sens, un sous-menu, et la
      // fenêtre d'une catégorie.
      await page_('parametres');
      const sousMenus = () => document.querySelectorAll('[onclick^="mesParamSousMenu"]').length;
      r.sousMenus = sousMenus();
      document.querySelector('[onclick^="mesBasculerBarreParam"]')?.click();
      await a(1600);
      r.replie = sousMenus();
      document.querySelector('[onclick^="mesBasculerBarreParam"]')?.click();
      await a(1600);
      r.deplie = sousMenus();
      // ── L'ordre, encore : la fenêtre d'une catégorie avant le changement de
      //    sous-menu ──
      //
      // Premier essai : le second sous-menu était ouvert, **puis** la fenêtre
      // d'une catégorie cherchée. Or les catégories vivent dans le **premier**
      // sous-menu : changer de panneau avait emporté le bouton, et le contrôle
      // rendait « null » sur un geste qui marche. *Ce qui s'ouvre se prend là
      // où il vit, et avant ce qui déplace.*
      const categorie = document.querySelector('[onclick^="mesOuvrirCategorie"]');
      r.boutonCategorie = !!categorie;
      if (categorie) {
        categorie.click();
        await a(2400);
        r.categorieOuverte = Math.max(modal(), volet());
        document.querySelector('[onclick^="mesFermerModal"], [onclick^="mesFermerVolet"]')?.click();
        await a(1500);
        r.categorieFermee = Math.max(modal(), volet());
      }
      const second = [...document.querySelectorAll('[onclick^="mesParamSousMenu"]')][1];
      if (second) { second.click(); await a(1800); }
      r.apresSousMenu = contenu();
      const inutilise = document.querySelector('[onclick^="mesOuvrirCategorie"]');
      r.categorieEncore = !!inutilise;
      return r;
    });
    verifier('les gestes de lecture de CARE répondent sans vider leur page',
      gestes.tdbApres > 200 && gestes.etats > 200 && gestes.apresSousMenu > 200,
      JSON.stringify({ tdb: [gestes.tdbAvant, gestes.tdbApres], etats: gestes.etats,
        sousMenu: gestes.apresSousMenu }));
    verifier('la barre des paramètres de CARE se replie et se déplie',
      gestes.sousMenus > 0 && gestes.deplie === gestes.sousMenus,
      JSON.stringify({ avant: gestes.sousMenus, replie: gestes.replie, deplie: gestes.deplie }));
    verifier('les fenêtres de CARE s’ouvrent garnies et se referment par leur geste',
      gestes.boutonCategorie === true && gestes.categorieOuverte > 200
      && gestes.categorieFermee === 0,
      JSON.stringify({ constat: [gestes.constatOuvert, gestes.constatFerme],
        categorie: [gestes.categorieOuverte, gestes.categorieFermee] }));

    // ══════════════════════════════════════════════════════════════════
    //  La coquille de CARE : barre, thème, langue, filtres, recherche
    // ══════════════════════════════════════════════════════════════════
    //
    // CARE était à 11 gestes sur 87 — l'écran le plus pauvre après PR. Sa
    // coquille n'avait jamais été touchée : le repli de la barre, les pastilles
    // de thème, les boutons de langue, le volet latéral, les facettes du
    // tableau de bord et la recherche différée.
    //
    // La langue et le thème sont rendus à leur valeur de départ : un contrôle
    // qui les laisserait changés ferait lire aux suivants une autre page.
    etape = 'coquille de CARE';
    await ouvrir('dashboard');
    await attendre(2600);
    const rondeCare = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      // Chercher le geste là où il est, plutôt que de supposer sa page : la
      // leçon de PR (n° 5.f.52), qui a coûté trois passages.
      const allerOu = async (selecteur) => {
        if (document.querySelector(selecteur)) return { deja: true };
        const pages = [...document.querySelectorAll('.nav-btn[data-page]')]
          .map((b) => b.getAttribute('data-page'));
        for (const p of pages) {
          document.querySelector(`.nav-btn[data-page="${p}"]`)?.click();
          /* eslint-disable no-await-in-loop */
          await a(2400);
          if (document.querySelector(selecteur)) return { page: p };
          const sous = [...document.querySelectorAll('.sub-nav-btn')];
          for (const b of sous) {
            b.click();
            await a(2000);
            if (document.querySelector(selecteur)) {
              return { page: p, sousVue: (b.textContent || '').trim().slice(0, 22) };
            }
          }
        }
        return { introuvable: true, pages: pages.length };
      };

      // ── 1. Le repli de la barre, pris dans les deux sens ──
      await essai('barre', async () => {
        const d = {};
        d.avant = !!S().sidebarCollapsed;
        const bouton = document.querySelector('[onclick*="mesToggleSidebar"]');
        d.bouton = !!bouton;
        bouton?.click();
        await a(1600);
        d.apres = !!S().sidebarCollapsed;
        document.querySelector('[onclick*="mesToggleSidebar"]')?.click();
        await a(1600);
        d.rendu = !!S().sidebarCollapsed === d.avant;
        return d;
      });

      // ── 2. Le thème et la langue, rendus à leur valeur de départ ──
      await essai('theme', async () => {
        const d = {};
        d.avant = S().theme;
        d.attributAvant = document.documentElement.getAttribute('data-theme');
        const points = [...document.querySelectorAll('[onclick*="mesSetTheme("]')];
        d.points = points.length;
        const autre = points.find((p) => !(p.getAttribute('onclick') || '').includes(`'${d.avant}'`));
        d.autreOffert = !!autre;
        const vise = autre
          ? (/mesSetTheme\('([^']+)'/.exec(autre.getAttribute('onclick') || '') || [])[1] : null;
        autre?.click();
        await a(1800);
        d.apres = S().theme;
        d.visePose = d.apres === vise;
        d.attributApres = document.documentElement.getAttribute('data-theme');
        [...document.querySelectorAll('[onclick*="mesSetTheme("]')]
          .find((p) => (p.getAttribute('onclick') || '').includes(`'${d.avant}'`))?.click();
        await a(1800);
        d.rendu = S().theme === d.avant;
        return d;
      });

      await essai('langue', async () => {
        const d = {};
        d.avant = S().lang;
        const temoin = () => (document.querySelector('.nav-btn span') || {}).textContent || '';
        d.temoinAvant = temoin();
        const boutons = [...document.querySelectorAll('[onclick*="mesSetLang("]')];
        d.boutons = boutons.length;
        const autre = boutons.find((b) => !(b.getAttribute('onclick') || '').includes(`'${d.avant}'`));
        d.autreOffert = !!autre;
        autre?.click();
        await a(2600);
        d.apres = S().lang;
        d.temoinApres = temoin();
        d.libelleChange = d.temoinApres !== d.temoinAvant && d.temoinApres !== '';
        [...document.querySelectorAll('[onclick*="mesSetLang("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(`'${d.avant}'`))?.click();
        await a(2600);
        d.rendu = S().lang === d.avant;
        d.temoinRendu = temoin() === d.temoinAvant;
        return d;
      });

      // ── 3. Les facettes du tableau de bord, et la recherche différée ──
      await essai('facettes', async () => {
        const d = {};
        d.ou = await allerOu('[onchange*="mesSetFiltre("]');
        const facettes = [...document.querySelectorAll('[onchange*="mesSetFiltre("]')];
        d.facettes = facettes.length;
        if (!facettes.length) return d;
        const s = facettes[0];
        const cle = (/mesSetFiltre\('([^']+)'/.exec(s.getAttribute('onchange') || '') || [])[1];
        d.cle = cle;
        const c = [...s.options].find((op) => op.value);
        d.offre = !!c;
        if (c) {
          s.value = c.value;
          s.dispatchEvent(new Event('change', { bubbles: true }));
          await a(2200);
          d.retenu = (S().filtres || {})[cle] === c.value;
          // Et l'on rend l'état : les facettes de CARE sont globales elles aussi.
          const rendu = [...document.querySelectorAll('[onchange*="mesSetFiltre("]')]
            .find((x) => (x.getAttribute('onchange') || '').includes(`'${cle}'`));
          if (rendu) {
            rendu.value = '';
            rendu.dispatchEvent(new Event('change', { bubbles: true }));
            await a(2000);
          }
          d.rendu = ((S().filtres || {})[cle] || '') === '';
        }
        return d;
      });
      return o;
    });

    // La recherche de CARE passe par le différé du socle, qui **relit le champ
    // par son identifiant** : une valeur posée à la main sur un élément que le
    // redessin a remplacé ne serait jamais lue. C'est la leçon de PLAN
    // (n° 5.f.48) — la frappe vient de `page.type`.
    // La phase des facettes a navigué pour trouver sa page : le champ de
    // recherche n'est pas forcément sous les yeux. On le cherche, comme le reste.
    const champRecherche = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const ici = () => [...document.querySelectorAll('input')]
        .find((x) => (x.getAttribute('oninput') || '').includes('mesRechercher('));
      let e = ici();
      if (!e) {
        const pages = [...document.querySelectorAll('.nav-btn[data-page]')]
          .map((b) => b.getAttribute('data-page'));
        for (const p of pages) {
          document.querySelector(`.nav-btn[data-page="${p}"]`)?.click();
          /* eslint-disable no-await-in-loop */
          await a(2400);
          e = ici();
          if (e) break;
        }
      }
      // Pas d'identifiant : `mesRechercher` passe une **clé** au socle, non
      // l'élément — `oasisSaisieDifferee('mes_xxx', …)`. Le champ n'en a donc
      // pas besoin, et nous le visons par son attribut.
      return e ? { id: e.id || '', cle: (/mesRechercher\('([^']+)'/.exec(e.getAttribute('oninput') || '') || [])[1] || '' } : null;
    });
    let recherche = { trouve: !!champRecherche };
    if (champRecherche) {
      const selecteur = champRecherche.id
        ? `#${champRecherche.id}`
        : `input[oninput*="mesRechercher('${champRecherche.cle}'"]`;
      recherche.selecteur = selecteur;
      await page.type(selecteur, 'ronde', { delay: 40 });
      // Le différé du socle : 300 ms après la dernière frappe, plus le redessin.
      await attendre(2400);
      recherche = {
        ...recherche,
        ...(await page.evaluate((sel, cle) => {
          const S = window.MES_STATE || {};
          const e = document.querySelector(sel);
          return {
            cle,
            retenu: (S.filtres || {})[cle] === 'ronde',
            champPorteLaValeur: e ? e.value === 'ronde' : false,
          };
        }, selecteur, champRecherche.cle)),
      };
      // Rendu : la recherche est un filtre global comme les autres.
      await page.evaluate((sel) => {
        const e = document.querySelector(sel);
        if (e) { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); }
      }, selecteur);
      await attendre(2000);
      recherche.rendu = await page.evaluate((cle) => (((window.MES_STATE || {}).filtres || {})[cle] || '') === '', champRecherche.cle);
    }

    {
      const C = rondeCare;
      const Ba = C.barre || {};
      const Th = C.theme || {};
      const La = C.langue || {};
      const Fa = C.facettes || {};
      verifier('la barre latérale de CARE se replie et se relève',
        Ba.bouton === true && Ba.apres !== Ba.avant && Ba.rendu === true,
        JSON.stringify(Ba));
      verifier('le thème de CARE se change par ses pastilles, suit sur la racine du document, et se rend',
        Th.points >= 2 && Th.autreOffert === true
        && Th.visePose === true
        && Th.attributApres === Th.apres && Th.attributApres !== Th.attributAvant
        && Th.rendu === true,
        JSON.stringify(Th));
      verifier('la langue de CARE se change, les libellés de la barre suivent, et la ronde la rend',
        La.boutons >= 2 && La.autreOffert === true
        && La.apres !== La.avant && La.libelleChange === true
        && La.rendu === true && La.temoinRendu === true,
        JSON.stringify(La));
      verifier('une facette de CARE retient ce qu’on lui donne, et la ronde la rend',
        Fa.facettes >= 1 && Fa.offre === true
        && Fa.retenu === true && Fa.rendu === true,
        JSON.stringify(Fa));
      verifier('la recherche de CARE traverse le différé du socle, parvient à l’état, et la ronde la rend',
        recherche.trouve === true && recherche.retenu === true
        && recherche.champPorteLaValeur === true
        && recherche.rendu === true,
        JSON.stringify(recherche));
    }


    // ══════════════════════════════════════════════════════════════════
    //  La fiche de qualification : l'instance, et les trois faces d'une
    //  même décision
    // ══════════════════════════════════════════════════════════════════
    //
    // `mes-qualification.js` — **993 lignes, 26 gestes nommés, aucun exercé.**
    // C'est l'étape où l'instance décisionnelle siège sur une carence : elle lit
    // l'investigation, consigne ses réunions, dit si l'infraction est constituée,
    // et arrête le cas échéant les mesures d'application.
    //
    // ── Pourquoi aucun geste n'était atteignable ──
    //
    // L'étape n'existe que sur une carence **parvenue au rang
    // « qualification »** du fil d'avancement : `mesVoirEtape` refuse tout rang
    // supérieur à celui atteint, et `mesQualModifiable` ferme la saisie dès que
    // l'étape est franchie. Or le jeu de référence n'a **aucune constatation** —
    // les collections de CARE sont vides au départ, et les carences des autres
    // modules arrivent par le bus de services, qui n'en sert aucune ici.
    //
    // La ronde construit donc son dossier : elle ouvre une carence, l'instruit,
    // décide d'investiguer, consigne l'investigation et la soumet. Cinq appels
    // d'API — ceux-là même que `mesures.smoke.js` éprouve un à un — qui amènent
    // le fil au bon rang. **Ce n'est pas contourner l'écran : c'est lui donner
    // la pièce qu'il attend.** Tout ce qui suit passe par les gestes de l'écran.
    //
    // ── Les trois règles éprouvées ──
    //
    //  1. **Changer de volet ne perd pas la saisie.** `mesQualVoirVolet` relève
    //     la saisie en cours (`mesMajQualification`) avant de redessiner. Le
    //     volet qui n'est pas affiché n'a aucun champ dans le document : ce
    //     qu'il porte est repris de l'état, non remis à zéro.
    //  2. **Les trois cases disent une même décision par ses trois faces.**
    //     Cocher « constituée » décoche « non constituée » et « renvoi » ; et
    //     chacune commande ce que la fiche montre — le motif de renvoi, les
    //     trois champs de qualification, la section des mesures.
    //  3. **Un ajout relève avant de redessiner.** `mesQualModifier` passe par
    //     `mesMajQualification` : ajouter un membre ne perd pas la réunion qu'on
    //     venait de saisir.
    etape = 'fiche de qualification';
    const DOSSIER = 'Manquement au programme de maintenance (contrôle ' + Date.now() + ')';
    const TEMOIN_ENR = 'relevé au seul enregistrement — ' + Date.now();
    const qual = await page.evaluate(async (titre, TEMOIN_ENREGISTREMENT) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const Q = () => (S().traitement || {}).qualification || {};
      const vu = (sel) => !!document.querySelector(sel);
      const volet = (cle) => [...document.querySelectorAll('[onclick*="mesQualVoirVolet("]')]
        .find((b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));

      // ── 0. Le dossier que l'écran attend : une carence au rang « qualification »
      await essai('dossier', async () => {
        const d = {};
        // Un comité, pour que la liste de l'instance offre autre chose que « — ».
        await window.mesApi('/parametres/comites', {
          method: 'POST', body: JSON.stringify({ libelle: 'Comité de discipline (contrôle)' }),
        }).catch(() => null);
        const cree = await window.mesApi('/constatations', {
          method: 'POST',
          body: JSON.stringify({
            titre, description: 'Vérification omise sur deux aéronefs',
            origine_libelle: 'Contrôle inopiné', date_ouverture: '2026-09-15',
          }),
        });
        d.cree = !!(cree && cree.id);
        if (!d.cree) return d;
        o.carence = cree.id;
        d.reference = cree.reference;
        const p = (chemin, methode, corps) => window.mesApi(chemin, {
          method: methode, ...(corps ? { body: JSON.stringify(corps) } : {}),
        });
        const racine = `/constatations/${encodeURIComponent(cree.id)}`;
        await p(`${racine}/traitement`, 'PUT', { informations: 'Pièces reçues du prestataire' });
        await p(`${racine}/decision`, 'POST', { decision: 'investiguer' });
        await p(`${racine}/investigation`, 'PUT', {
          equipe: [], travaux: [], rapport: 'Faits établis : deux visites omises.',
        });
        const soumise = await p(`${racine}/investigation/soumettre`, 'POST');
        d.etape = (soumise || {}).etape;
        // L'écran relit ses données, et non l'inverse.
        await window.mesLoadData();
        window.mesRenderPage();
        await a(2200);
        return d;
      });

      // ── 1. Ouvrir le dossier par le bouton de la ligne, non par l'état ──
      await essai('ouverture', async () => {
        const d = {};
        document.querySelector('.nav-btn[data-page="critiques"]')?.click();
        await a(2600);
        const bouton = [...document.querySelectorAll('[onclick*="mesMesureDepuisConstatation("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.carence));
        d.bouton = !!bouton;
        if (!bouton) return d;
        d.libelle = (bouton.textContent || '').trim().slice(0, 32);
        bouton.click();
        await a(3200);
        d.etapeAtteinte = (S().traitement || {}).etape;
        // `mesEtapeCourante` n'est **pas** exportée (lu dans la liste de
        // `Object.assign(window, …)` de mes-traitement.js) : mon premier jet
        // l'appelait et relevait une chaîne vide, qu'il prenait pour l'état de
        // l'écran. On relève donc ce que l'écran porte vraiment — l'étape
        // **regardée** reste vide, le fil s'ouvrant sur l'étape atteinte — et
        // c'est la saisie ouverte qui atteste que l'étape courante est bien la
        // qualification : `mesQualModifiable()` la ferme (`disabled`) dès que le
        // rang atteint diffère. Le test lisait cette fonction sur `window` ; elle
        // n'y est plus (n° 5.f.125), et l'écran dit la même chose.
        d.etapeVue = (S().etapeVue || '');
        d.modifiable = (() => {
          const c = document.getElementById('mesQualComite');
          return c ? !c.disabled : null;
        })();
        // Les sections de l'étape : la carence, le rapport, l'instance, la
        // qualification.
        d.instance = vu('#mesQualComite');
        d.membres = vu('#mesQualMembres');
        d.reunions = vu('#mesQualReunions');
        d.cases = ['mesQualConstituee', 'mesQualNonConstituee', 'mesQualRenvoi']
          .filter((id) => !!document.getElementById(id)).length;
        // Le volet « recours » ne s'offre pas : aucune mesure n'est contestée.
        d.volets = document.querySelectorAll('[onclick*="mesQualVoirVolet("]').length;
        d.recoursAbsent = !volet('recours');
        return d;
      });

      // ── 2. Les trois faces d'une même décision ──
      await essai('faces', async () => {
        const d = {};
        const etat = () => ({
          constituee: !!Q().infraction_constituee,
          non: !!Q().infraction_non_constituee,
          renvoi: !!Q().renvoi_demande,
        });
        d.depart = etat();
        // « Non constituée » : les mesures n'ont plus d'objet.
        document.getElementById('mesQualNonConstituee')?.click();
        await a(2200);
        d.apresNon = etat();
        // « Renvoi » : le motif paraît, et les deux autres tombent.
        document.getElementById('mesQualRenvoi')?.click();
        await a(2200);
        d.apresRenvoi = etat();
        d.motifParu = vu('#mesQualRenvoiMotif');
        // « Constituée » : les trois champs de qualification paraissent.
        document.getElementById('mesQualConstituee')?.click();
        await a(2200);
        d.apresConstituee = etat();
        d.motifParti = !vu('#mesQualRenvoiMotif');
        d.champsParus = ['mesQualNature', 'mesQualCaracterisation', 'mesQualCirconstances']
          .filter((id) => !!document.getElementById(id)).length;
        // Et la section des mesures s'ouvre — elle disait n'avoir pas d'objet.
        volet('mesures')?.click();
        await a(2400);
        d.mesuresOuvertes = vu('[onclick*="mesQualAjouterMesure"]');
        volet('infraction')?.click();
        await a(2400);
        d.revenu = vu('#mesQualComite');
        return d;
      });

      // ── 3. Membres, réunions, et ce qu'un changement de volet ne perd pas ──
      await essai('saisie', async () => {
        const d = {};
        const lignes = () => document.querySelectorAll('#mesQualMembres tbody tr[data-rang]').length;
        const blocs = () => document.querySelectorAll('#mesQualReunions .mes-bloc').length;
        d.membresAvant = lignes();
        document.querySelector('[onclick*="mesQualAjouterMembre"]')?.click();
        await a(2200);
        d.membresApres = lignes();
        const ligne = document.querySelector('#mesQualMembres tbody tr[data-rang]');
        const champ = (racine, nom) => racine?.querySelector(`[data-champ="${nom}"]`);
        if (ligne) {
          champ(ligne, 'nom').value = 'DIALLO';
          champ(ligne, 'prenom').value = 'Aïssata';
          champ(ligne, 'email').value = 'a.diallo@anac.bj';
        }
        // Une réunion, saisie **après** le membre : l'ajout doit relever ce qui
        // précède, sans quoi le nom du membre serait perdu.
        d.reunionsAvant = blocs();
        document.querySelector('[onclick*="mesQualAjouterReunion"]')?.click();
        await a(2200);
        d.reunionsApres = blocs();
        d.membreTenu = (champ(document.querySelector('#mesQualMembres tbody tr[data-rang]'), 'nom') || {}).value;
        const bloc = document.querySelector('#mesQualReunions .mes-bloc');
        if (bloc) {
          champ(bloc, 'date').value = '2026-10-12';
          champ(bloc, 'objet').value = 'Première séance';
          champ(bloc, 'resultat').value = 'Infraction retenue à l’unanimité.';
        }
        // Les trois champs de la qualification.
        const poser = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
        poser('mesQualNature', 'Manquement grave au programme de maintenance');
        poser('mesQualCaracterisation', 'Récidive sur deux aéronefs');
        poser('mesQualCirconstances', 'Absence de personnel qualifié');
        // Le comité : la liste en offre un depuis la préparation.
        const comite = document.getElementById('mesQualComite');
        const choix = comite ? [...comite.options].find((op) => op.value) : null;
        d.comiteOffert = !!choix;
        if (choix) { comite.value = choix.value; }
        // Le passage au volet des mesures, et le retour : rien ne se perd.
        volet('mesures')?.click();
        await a(2400);
        d.partiPourMesures = !vu('#mesQualComite');
        volet('infraction')?.click();
        await a(2400);
        const l2 = document.querySelector('#mesQualMembres tbody tr[data-rang]');
        const b2 = document.querySelector('#mesQualReunions .mes-bloc');
        d.rendu = {
          membre: (champ(l2, 'nom') || {}).value,
          courriel: (champ(l2, 'email') || {}).value,
          reunion: (champ(b2, 'objet') || {}).value,
          nature: (document.getElementById('mesQualNature') || {}).value,
          comite: (document.getElementById('mesQualComite') || {}).value,
        };
        return d;
      });

      // ── 4. L'enregistrement, relu sur le serveur ──
      //
      // `mesEnregistrerQualification` ne recharge **rien** : il remet la
      // qualification et rend la main. Pour savoir ce que le serveur a gardé, on
      // le lui redemande — lire l'état du module ne dirait que ce que la page
      // croit tenir.
      await essai('enregistrement', async () => {
        const d = {};
        const bouton = document.querySelector('[onclick*="mesEnregistrerQualification"]');
        d.bouton = !!bouton;
        if (!bouton) return d;
        // ── Une règle tenue deux fois ne se contre-essaie pas une fois ──
        //
        // `mesEnregistrerQualification` relève la saisie avant d'envoyer — et
        // `mesQualVoirVolet` l'a déjà relevée au retour du volet précédent. Mon
        // premier contre-essai, qui retirait la relève de l'enregistrement, n'a
        // donc **rien** fait tomber : le second chemin suffisait. La leçon de
        // PR (n° 5.f.52), à nouveau.
        //
        // Le contrôle pose donc un témoin **après** le dernier changement de
        // volet : seule la relève de l'enregistrement peut le porter au serveur.
        const circonstances = document.getElementById('mesQualCirconstances');
        d.champTemoin = !!circonstances;
        if (circonstances) circonstances.value = TEMOIN_ENREGISTREMENT;
        bouton.click();
        await a(3000);
        const relu = await window.mesApi(`/constatations/${encodeURIComponent(o.carence)}/traitement`);
        const q = (relu || {}).qualification || {};
        d.etape = (relu || {}).etape;
        d.constituee = !!q.infraction_constituee;
        d.non = !!q.infraction_non_constituee;
        d.renvoi = !!q.renvoi_demande;
        d.membres = (q.membres || []).length;
        d.premierMembre = ((q.membres || [])[0] || {}).nom;
        d.courriel = ((q.membres || [])[0] || {}).email;
        d.reunions = (q.reunions || []).length;
        d.premiereReunion = ((q.reunions || [])[0] || {}).objet;
        d.resultatReunion = !!((q.reunions || [])[0] || {}).resultat;
        d.nature = q.nature;
        d.caracterisation = !!q.caracterisation;
        d.circonstances = q.circonstances === TEMOIN_ENREGISTREMENT;
        d.comite = q.comite_code;
        return d;
      });
      return o;
    }, DOSSIER, TEMOIN_ENR);

    {
      const Do = qual.dossier || {};
      const Ou = qual.ouverture || {};
      const Fa = qual.faces || {};
      const Sa = qual.saisie || {};
      const En = qual.enregistrement || {};
      verifier('une carence ouverte par l’API parvient au rang « qualification », et son bouton de ligne ouvre l’étape',
        Do.cree === true && /^CST-\d+$/.test(Do.reference || '')
        && Do.etape === 'qualification'
        && Ou.bouton === true && Ou.etapeAtteinte === 'qualification'
        && Ou.etapeVue === '' && Ou.modifiable === true
        && Ou.instance === true && Ou.membres === true && Ou.reunions === true
        && Ou.cases === 3
        // Deux volets, et non trois : « Recours » ne s'offre qu'avec une mesure
        // contestée — un onglet vide inviterait à un travail qui n'existe pas.
        && Ou.volets === 2 && Ou.recoursAbsent === true,
        JSON.stringify({ ...Do, ...Ou }).slice(0, 420));
      verifier('les trois cases de la qualification s’excluent, et chacune commande ce que la fiche montre',
        // Au départ, aucune n'est cochée : la qualification n'est pas arrêtée.
        Fa.depart.constituee === false && Fa.depart.non === false && Fa.depart.renvoi === false
        // « Non constituée » seule.
        && Fa.apresNon.non === true && Fa.apresNon.constituee === false
        // « Renvoi » décoche la précédente, et fait paraître son motif.
        && Fa.apresRenvoi.renvoi === true && Fa.apresRenvoi.non === false
        && Fa.motifParu === true
        // « Constituée » décoche les deux autres, retire le motif, ouvre les
        // trois champs et la section des mesures.
        && Fa.apresConstituee.constituee === true
        && Fa.apresConstituee.non === false && Fa.apresConstituee.renvoi === false
        && Fa.motifParti === true && Fa.champsParus === 3
        && Fa.mesuresOuvertes === true && Fa.revenu === true,
        JSON.stringify(Fa).slice(0, 460));
      verifier('un membre et une réunion s’ajoutent sans perdre ce qui précède, et le volet des mesures ne perd rien au retour',
        Sa.membresApres === Sa.membresAvant + 1
        && Sa.reunionsApres === Sa.reunionsAvant + 1
        // L'ajout de la réunion a relevé le membre déjà saisi.
        && Sa.membreTenu === 'DIALLO'
        && Sa.comiteOffert === true
        // Le volet a bien été quitté : sans cela on relirait le même DOM.
        && Sa.partiPourMesures === true
        && Sa.rendu.membre === 'DIALLO' && Sa.rendu.courriel === 'a.diallo@anac.bj'
        && Sa.rendu.reunion === 'Première séance'
        && /^Manquement grave/.test(Sa.rendu.nature || '')
        && !!Sa.rendu.comite,
        JSON.stringify(Sa).slice(0, 460));
      verifier('l’enregistrement rend au serveur l’instance, les réunions et la qualification de l’infraction',
        En.bouton === true && En.etape === 'qualification'
        && En.constituee === true && En.non === false && En.renvoi === false
        && En.membres === 1 && En.premierMembre === 'DIALLO'
        && En.courriel === 'a.diallo@anac.bj'
        && En.reunions === 1 && En.premiereReunion === 'Première séance'
        && En.resultatReunion === true
        && /^Manquement grave/.test(En.nature || '')
        && En.caracterisation === true
        // Le témoin posé après le dernier changement de volet : seule la relève
        // de l’enregistrement peut l’avoir porté au serveur.
        && En.champTemoin === true && En.circonstances === true
        && !!En.comite,
        JSON.stringify(En).slice(0, 460));
    }


    // ══════════════════════════════════════════════════════════════════
    //  Les mesures arrêtées : la portée, la durée et le terme
    // ══════════════════════════════════════════════════════════════════
    //
    // Le second volet de l'étape, celui où la sanction se rédige. Il prolonge la
    // ronde précédente : l'infraction y est constituée et enregistrée, ce qui
    // est la condition pour que la section s'ouvre — sans infraction, elle dit
    // qu'elle n'a pas d'objet, et c'est ce que le contrôle précédent a éprouvé.
    //
    // ── Les quatre règles éprouvées ──
    //
    //  1. **Le suivi est attendu par défaut.** `mesQualAjouterMesure` pose
    //     `suivi_requis: true` : c'est en le **décochant** que l'instance
    //     déclare qu'une mesure n'appelle pas de suivi de mise en œuvre, non en
    //     omettant de le cocher.
    //  2. **Changer de catégorie vide le type.** Les types sont propres à leur
    //     catégorie : garder l'ancien laisserait une sanction pénale de type
    //     « lettre de correction ».
    //  3. **Durée et terme se déduisent l'un de l'autre**, la date de sanction
    //     servant d'ancre — en jours comme en mois, et sans déborder sur le mois
    //     suivant. Un terme antérieur à la sanction laisse la durée vide et
    //     marque les deux champs : une sanction ne se lève pas avant d'être
    //     prononcée (règle commune du socle, `oasisDatesValider`).
    //  4. **La case « suivi requis » commande le bouton « Clôturer ».** Une
    //     seule mesure qui demande le suivi, et le dossier doit passer par
    //     l'étape de suivi : la clôture directe reste éteinte. C'est l'effet
    //     visible de la bascule, et c'est par lui qu'on la mesure.
    etape = 'mesures arrêtées';
    const mesuresArretees = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const Q = () => (S().traitement || {}).qualification || {};
      const volet = (cle) => [...document.querySelectorAll('[onclick*="mesQualVoirVolet("]')]
        .find((b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));
      // ── Tout se requête à nouveau après chaque geste ──
      //
      // `mesQualModifier` redessine le volet entier : la portée cochée, la
      // catégorie changée, le retrait d'une mesure. Une référence gardée d'avant
      // désigne un élément détaché du document — elle se lit encore, et ne dit
      // plus rien de l'écran. On ne garde donc aucune poignée.
      const bloc = (i) => document.querySelectorAll('#mesQualMesures .mes-bloc')[i || 0];
      const champ = (nom, i) => (bloc(i) || document).querySelector(`[data-champ="${nom}"]`);
      const lire = (nom, i) => (champ(nom, i) || {}).value;
      const coche = (nom, i) => !!(champ(nom, i) || {}).checked;
      const poser = async (nom, valeur, evenement, attente) => {
        const e = champ(nom);
        if (!e) return false;
        e.value = valeur;
        e.dispatchEvent(new Event(evenement || 'change', { bubbles: true }));
        await a(attente || 1500);
        return true;
      };
      const portee = async (cle) => {
        const e = champ(cle);
        if (!e) return false;
        e.click();
        await a(2200);
        return true;
      };
      const cloturer = () => [...document.querySelectorAll('[onclick*="mesQualCloturer"]')][0];

      // ── 1. Une mesure s'ajoute, et changer sa catégorie vide son type ──
      await essai('ajout', async () => {
        const d = {};
        volet('mesures')?.click();
        await a(2600);
        d.sectionOuverte = !!document.querySelector('[onclick*="mesQualAjouterMesure"]');
        d.avant = document.querySelectorAll('#mesQualMesures .mes-bloc').length;
        document.querySelector('[onclick*="mesQualAjouterMesure"]')?.click();
        await a(2600);
        d.apres = document.querySelectorAll('#mesQualMesures .mes-bloc').length;
        // Les valeurs d'origine : une catégorie posée, le suivi attendu.
        d.categorieDefaut = lire('categorie');
        d.suiviDefaut = coche('suivi_requis');
        d.porteeDefaut = (Q().mesures || [])[0] ? (Q().mesures || [])[0].portee : null;
        // Un type de la catégorie posée.
        const types = champ('type_mesure');
        const premier = types ? [...types.options].find((op) => op.value) : null;
        d.typeOffert = !!premier;
        if (premier) { types.value = premier.value; }
        d.typePose = lire('type_mesure');
        // Une autre catégorie : le type doit tomber, et la liste changer.
        const cats = champ('categorie');
        const autre = cats ? [...cats.options]
          .find((op) => op.value && op.value !== d.categorieDefaut) : null;
        d.autreCategorie = autre ? autre.value : '';
        d.typesAvant = types ? types.options.length : 0;
        if (autre) await poser('categorie', autre.value, 'change', 2400);
        d.categorieApres = lire('categorie');
        d.typeApres = lire('type_mesure');
        d.typesApres = (champ('type_mesure') || { options: [] }).options.length;
        // ── Ce que le document ne peut pas prouver, l'état le prouve ──
        //
        // Le `<select>` du type est reconstruit avec les types de la nouvelle
        // catégorie : l'ancienne valeur n'y figurant pas, il retombe sur
        // l'option vide **tout seul**. Mon premier contre-essai, qui retirait
        // `type_mesure = ''` de `mesQualCategorieMesure`, n'a donc rien fait
        // tomber — la règle est tenue deux fois, et le document n'en montre
        // qu'une. C'est dans **l'état** que la seconde se lit : la relève a
        // recueilli l'ancien type avant le redessin, et seule la remise à vide
        // l'en ôte.
        d.typeDansEtat = ((Q().mesures || [])[0] || {}).type_mesure;
        // On repose un type de la nouvelle catégorie, pour la suite.
        const t2 = champ('type_mesure');
        const p2 = t2 ? [...t2.options].find((op) => op.value) : null;
        if (p2) { t2.value = p2.value; }
        d.typeRepose = lire('type_mesure');
        return d;
      });

      // ── 2. Les trois portées s'excluent ; « limitée dans le temps » ouvre la
      //      durée et le terme ──
      await essai('portee', async () => {
        const d = {};
        d.cases = ['temporelle', 'illimitee', 'sans_objet']
          .filter((c) => !!champ(c)).length;
        d.dureeAvant = !!champ('duree_valeur');
        await portee('temporelle');
        d.apresTemporelle = ((Q().mesures || [])[0] || {}).portee;
        d.dureeParue = !!champ('duree_valeur');
        d.termeParu = !!champ('date_fin');
        await portee('illimitee');
        d.apresIllimitee = ((Q().mesures || [])[0] || {}).portee;
        d.dureePartie = !champ('duree_valeur');
        d.temporelleDecochee = !coche('temporelle');
        // Décocher celle qui l'était laisse la portée indéterminée.
        await portee('illimitee');
        d.apresDecoche = ((Q().mesures || [])[0] || {}).portee;
        await portee('temporelle');
        d.rendu = ((Q().mesures || [])[0] || {}).portee;
        return d;
      });

      // ── 3. La durée et le terme, chacun déduit de l'autre ──
      await essai('duree', async () => {
        const d = {};
        d.ancre = await poser('date_sanction', '2026-10-01', 'change', 1800);
        // Trente jours depuis le 1er octobre : le 31.
        await poser('duree_valeur', '30', 'input', 1600);
        d.termeJours = lire('date_fin');
        // Trois mois depuis le 1er octobre : le 1er janvier. Le changement
        // d'unité rappelle le même calcul.
        await poser('duree_unite', 'mois', 'change', 1600);
        await poser('duree_valeur', '3', 'input', 1600);
        d.termeMois = lire('date_fin');
        // Le terme posé à la main : la durée s'en déduit, dans l'unité retenue.
        await poser('date_fin', '2026-12-01', 'change', 1600);
        d.dureeEnMois = lire('duree_valeur');
        await poser('duree_unite', 'jours', 'change', 1600);
        await poser('date_fin', '2026-12-01', 'change', 1600);
        d.dureeEnJours = lire('duree_valeur');
        // ── Une sanction ne se lève pas avant d'être prononcée ──
        await poser('date_fin', '2026-09-01', 'change', 1800);
        d.dureeVidee = lire('duree_valeur');
        d.champsMarques = ['date_sanction', 'date_fin']
          .filter((c) => (champ(c) || { classList: { contains: () => false } })
            .classList.contains('oasis-champ-invalide')).length;
        // On repose un terme recevable pour la suite.
        await poser('date_fin', '2026-12-01', 'change', 1800);
        d.termeRendu = lire('date_fin');
        d.dureeRendue = lire('duree_valeur');
        return d;
      });

      // ── 4. La case « suivi requis », le bouton « Clôturer », et le serveur ──
      await essai('suivi', async () => {
        const d = {};
        const bouton = cloturer();
        d.bouton = !!bouton;
        d.suiviCoche = coche('suivi_requis');
        d.cloturerEteint = bouton ? !!bouton.disabled : null;
        // On décoche : plus aucune mesure n'appelle le suivi, la clôture directe
        // s'offre.
        champ('suivi_requis')?.click();
        await a(2600);
        d.suiviApres = coche('suivi_requis');
        d.etatApres = ((Q().mesures || [])[0] || {}).suivi_requis;
        d.cloturerArme = cloturer() ? !cloturer().disabled : null;
        // Enregistré, puis relu sur le serveur.
        const enregistrer = document.querySelector('[onclick*="mesEnregistrerQualification"]');
        d.enregistrer = !!enregistrer;
        enregistrer?.click();
        await a(3000);
        const relu = await window.mesApi(`/constatations/${encodeURIComponent((S().carenceEnCours || {}).id)}/traitement`);
        const m = (((relu || {}).qualification || {}).mesures || [])[0] || {};
        d.auServeur = {
          nombre: (((relu || {}).qualification || {}).mesures || []).length,
          categorie: m.categorie, type: m.type_mesure, portee: m.portee,
          sanction: m.date_sanction, fin: m.date_fin,
          duree: m.duree_valeur, unite: m.duree_unite, suivi: m.suivi_requis,
        };
        // Et le retrait, qui ôte le bloc.
        document.querySelector('[onclick*="mesQualRetirerMesure"]')?.click();
        await a(2600);
        d.blocsApresRetrait = document.querySelectorAll('#mesQualMesures .mes-bloc').length;
        d.etatApresRetrait = (Q().mesures || []).length;
        // ── La symétrie des ajouts : ce qui s'ajoute se retire ──
        //
        // Le membre et la réunion vivent au volet « Qualification de
        // l'infraction » : leurs boutons de retrait n'existent pas ici. On y
        // revient plutôt que de les chercher là où ils ne sont pas.
        volet('infraction')?.click();
        await a(2600);
        document.querySelector('[onclick*="mesQualRetirerMembre"]')?.click();
        await a(2400);
        d.membresApresRetrait = document.querySelectorAll('#mesQualMembres tbody tr[data-rang]').length;
        document.querySelector('[onclick*="mesQualRetirerReunion"]')?.click();
        await a(2400);
        d.reunionsApresRetrait = document.querySelectorAll('#mesQualReunions .mes-bloc').length;
        d.etatMembres = (Q().membres || []).length;
        d.etatReunions = (Q().reunions || []).length;
        return d;
      });
      return o;
    });

    {
      const Aj = mesuresArretees.ajout || {};
      const Po = mesuresArretees.portee || {};
      const Du = mesuresArretees.duree || {};
      const Su = mesuresArretees.suivi || {};
      verifier('une mesure s’ajoute avec le suivi attendu, et changer sa catégorie vide son type',
        Aj.sectionOuverte === true && Aj.apres === Aj.avant + 1
        && !!Aj.categorieDefaut
        // Le suivi est attendu par défaut : c'est en le décochant qu'on le lève.
        && Aj.suiviDefaut === true
        // La portée, elle, part indéterminée : rien n'est supposé de la sanction.
        && Aj.porteeDefaut === ''
        && Aj.typeOffert === true && !!Aj.typePose
        // La catégorie change, le type tombe, et la liste n'est plus la même.
        && !!Aj.autreCategorie && Aj.categorieApres === Aj.autreCategorie
        && Aj.typeApres === '' && Aj.typesApres !== Aj.typesAvant
        && Aj.typeDansEtat === ''
        && !!Aj.typeRepose,
        JSON.stringify(Aj).slice(0, 420));
      verifier('les trois portées d’une mesure s’excluent, et « limitée dans le temps » seule ouvre la durée et le terme',
        Po.cases === 3
        // Avant tout choix, ni durée ni terme.
        && Po.dureeAvant === false
        && Po.apresTemporelle === 'temporelle'
        && Po.dureeParue === true && Po.termeParu === true
        // Une autre portée décoche la première, et referme les deux champs.
        && Po.apresIllimitee === 'illimitee'
        && Po.dureePartie === true && Po.temporelleDecochee === true
        // Décocher celle qui l'était laisse la portée indéterminée.
        && Po.apresDecoche === ''
        && Po.rendu === 'temporelle',
        JSON.stringify(Po));
      verifier('durée et terme se déduisent l’un de l’autre, en jours comme en mois, et un terme antérieur à la sanction laisse la durée vide',
        Du.ancre === true
        // Trente jours depuis le 1er octobre.
        && Du.termeJours === '2026-10-31'
        // Trois mois : le 1er janvier, sans déborder sur le mois suivant.
        && Du.termeMois === '2027-01-01'
        // Le terme posé à la main rend la durée, dans l'unité retenue.
        && Du.dureeEnMois === '2' && Du.dureeEnJours === '61'
        // Un terme antérieur à la sanction : la durée reste vide, et les deux
        // champs sont marqués par la règle commune du socle.
        && Du.dureeVidee === '' && Du.champsMarques === 2
        && Du.termeRendu === '2026-12-01' && Du.dureeRendue === '61',
        JSON.stringify(Du));
      verifier('la case « suivi requis » commande le bouton « Clôturer », et l’enregistrement rend la mesure au serveur',
        Su.bouton === true
        // Tant qu'une mesure appelle le suivi, la clôture directe reste éteinte.
        && Su.suiviCoche === true && Su.cloturerEteint === true
        && Su.suiviApres === false && Su.etatApres === false
        && Su.cloturerArme === true
        // Ce que le serveur a gardé.
        && Su.enregistrer === true && Su.auServeur.nombre === 1
        && !!Su.auServeur.categorie && !!Su.auServeur.type
        && Su.auServeur.portee === 'temporelle'
        && Su.auServeur.sanction === '2026-10-01' && Su.auServeur.fin === '2026-12-01'
        && Su.auServeur.duree === 61 && Su.auServeur.unite === 'jours'
        && Su.auServeur.suivi === false
        // Et le retrait ôte le bloc, dans le document comme dans l'état.
        && Su.blocsApresRetrait === 0 && Su.etatApresRetrait === 0
        // Ce qui s’ajoute se retire : le membre et la réunion de la ronde
        // précédente partent par leur propre geste.
        && Su.membresApresRetrait === 0 && Su.reunionsApresRetrait === 0
        && Su.etatMembres === 0 && Su.etatReunions === 0,
        JSON.stringify(Su).slice(0, 460));
    }


    // ══════════════════════════════════════════════════════════════════
    //  Le circuit du traitement : le fil, l'aveu, et l'enquête qui se ferme
    // ══════════════════════════════════════════════════════════════════
    //
    // `mes-traitement.js` — **836 lignes, 18 gestes nommés, aucun exercé.** La
    // plus grosse poche de l'écran. C'est le fil d'avancement d'une carence :
    // la suite à donner, puis l'investigation qui établit les faits.
    //
    // ── Pourquoi aucun geste n'était atteignable ──
    //
    // Même raison qu'à la qualification : le jeu de référence n'a **aucune
    // constatation**, et sans carence ouverte le volet du traitement n'existe
    // pas. Mais là où la qualification demandait un dossier déjà parvenu à son
    // rang, le traitement demande l'inverse — une carence **neuve**, dont rien
    // n'est encore décidé. La ronde en ouvre donc une par l'API, et ne touche
    // plus à l'API ensuite : tout ce qui suit passe par les gestes de l'écran,
    // y compris le dépôt d'une pièce, qui passe par le vrai sélecteur de
    // fichiers du navigateur.
    //
    // ── Les cinq règles éprouvées ──
    //
    //  1. **Une étape non atteinte ne s'ouvre pas.** `mesVoirEtape` refuse tout
    //     rang supérieur à celui atteint ; les trois chevrons à venir sont
    //     `disabled`, et l'appel direct ne change pas l'étape regardée.
    //  2. **Un passage d'étape se veut, il ne se clique pas.** La fenêtre de
    //     confirmation n'arme son bouton qu'une fois l'aveu coché
    //     (`mesConfirmationCocher`), le décochage l'éteint à nouveau, un clic
    //     dans la fenêtre ne la referme pas (`event.stopPropagation`), et son
    //     refus ne décide rien.
    //  3. **Ce qui est saisi part avec la décision.** `mesPrendreDecision`
    //     enregistre le traitement avant de décider : le motif et les pièces se
    //     relisent sur le serveur.
    //  4. **Le titre d'un bloc d'investigation suit son type sans redessiner le
    //     volet.** `mesInvMajTitre` écrit dans le titre et s'arrête là — un
    //     témoin posé sur le nœud voisin y survit, ce qu'un redessin perdrait.
    //  5. **Une investigation soumise se fige.** Le pied disparaît, les champs
    //     se ferment, le badge paraît, et le fil atteint la qualification.
    etape = 'circuit du traitement';
    const DOSSIER_NEUF = 'Défaut de formation périodique (contrôle ' + Date.now() + ')';
    // Le module n'accepte que huit extensions (`EXTENSIONS`, routes-mesures.js) :
    // un `.txt` est refusé par un 400, mesuré au premier passage de ce bloc. Le
    // témoin en porte donc une qui est admise.
    const PIECE_NOM = 'piece-traitement-' + Date.now() + '.csv';
    const cheminPiece = path.join(os.tmpdir(), PIECE_NOM);
    fs.writeFileSync(cheminPiece, 'objet;date\nConvocation;2026-10-12\n');

    // ── 1. Une carence neuve, et le fil à son premier cran ──
    const ouvert = await page.evaluate(async (titre) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const T = () => S().traitement || {};
      const chevrons = () => [...document.querySelectorAll('.mes-proc-step')];
      const chevron = (cle) => chevrons().find(
        (b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));

      await essai('dossier', async () => {
        const d = {};
        // Le volet précédent est refermé : la ronde des mesures arrêtées l'a
        // laissé ouvert sur un autre dossier.
        window.mesFermerSlider();
        const cree = await window.mesApi('/constatations', {
          method: 'POST',
          body: JSON.stringify({
            titre, description: 'Deux agents sans recyclage à jour',
            origine_libelle: 'Audit annuel', date_ouverture: '2026-10-05',
          }),
        });
        d.cree = !!(cree && cree.id);
        if (!d.cree) return d;
        o.carence = cree.id;
        d.reference = cree.reference;
        await window.mesLoadData();
        window.mesRenderPage();
        await a(2200);
        return d;
      });

      // ── Ouvrir par le bouton de la ligne, non par l'état ──
      await essai('fil', async () => {
        const d = {};
        document.querySelector('.nav-btn[data-page="critiques"]')?.click();
        await a(2600);
        const bouton = [...document.querySelectorAll('[onclick*="mesMesureDepuisConstatation("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.carence));
        d.bouton = !!bouton;
        if (!bouton) return d;
        bouton.click();
        await a(3000);
        d.etapeAtteinte = T().etape || '';
        d.etapeVue = S().etapeVue || '';
        d.chevrons = chevrons().length;
        d.verrouilles = chevrons().filter((b) => b.disabled).length;
        d.rangCourant = chevrons().findIndex((b) => b.classList.contains('current'));
        // Les quatre sections de la première étape : la carence, le plan
        // d'actions, les informations recueillies, la décision.
        d.sections = document.querySelectorAll('.mes-section').length;
        d.lettres = [...document.querySelectorAll('.mes-section-lettre')]
          .map((e) => (e.textContent || '').trim()).join('');
        // L'état de l'étape est un vrai lien, et il nomme l'étape regardée.
        const lien = document.querySelector('.mes-proc-actions a.mes-btn-export');
        d.pdf = lien ? (lien.getAttribute('href') || '') : '';
        d.pdfTelecharge = !!(lien && lien.hasAttribute('download'));
        // Les trois suites possibles sont offertes, et le pied porte
        // l'enregistrement.
        d.decisions = document.querySelectorAll('[onclick*="mesPrendreDecision("]').length;
        d.pied = !!document.querySelector('.mes-slider-footer button');
        return d;
      });

      // ── Le repli d'une section, et le refus d'une étape non atteinte ──
      await essai('repli', async () => {
        const d = {};
        const entete = document.querySelector('.mes-section-entete');
        d.entete = !!entete;
        if (!entete) return d;
        d.ouverteAvant = entete.parentElement.classList.contains('ouverte');
        entete.click();
        await a(400);
        d.replieeApres = !entete.parentElement.classList.contains('ouverte');
        entete.click();
        await a(400);
        d.redeployee = entete.parentElement.classList.contains('ouverte');
        // L'étape à venir est verrouillée dans le document ; le garde se lit
        // aussi sur l'appel, que le balisage fait tel quel.
        d.qualificationEteinte = !!(chevron('qualification') || {}).disabled;
        window.mesVoirEtape('qualification');
        await a(900);
        d.vueApresRefus = S().etapeVue || '';
        // Celle où l'on est s'ouvre, elle.
        chevron('suite')?.click();
        await a(1400);
        d.vueApresSuite = S().etapeVue || '';
        return d;
      });

      // ── 2. La fenêtre de confirmation : l'aveu arme, le refus ne décide rien ──
      await essai('aveu', async () => {
        const d = {};
        const decision = (cle) => [...document.querySelectorAll('[onclick*="mesPrendreDecision("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));
        const valider = () => document.getElementById('mesConfirmValider');
        const ouverte = () => !!document.querySelector('.mes-confirm-fond');
        d.boutonSuite = !!decision('investiguer');
        if (!d.boutonSuite) return d;
        decision('investiguer').click();
        await a(1200);
        d.ouverte = ouverte();
        d.fil = [...document.querySelectorAll('.mes-confirm-etape')]
          .map((e) => (e.textContent || '').trim());
        d.points = document.querySelectorAll('.mes-confirm-points li').length;
        d.case = !!document.getElementById('mesConfirmCase');
        d.validerEteint = !!(valider() || {}).disabled;
        // Un clic dans la fenêtre ne la referme pas.
        document.querySelector('.mes-confirm-fond .mes-modal')?.click();
        await a(700);
        d.resteOuverte = ouverte();
        // L'aveu arme, et le décochage éteint à nouveau.
        document.getElementById('mesConfirmCase')?.click();
        await a(700);
        d.armeApresAveu = !(valider() || {}).disabled;
        document.getElementById('mesConfirmCase')?.click();
        await a(700);
        d.eteintApresDecoche = !!(valider() || {}).disabled;
        // Le refus par le bouton « Annuler ».
        [...document.querySelectorAll('.mes-modal-footer button')]
          .find((b) => b.classList.contains('btn-outline'))?.click();
        await a(900);
        d.fermeeParAnnuler = !ouverte();
        d.aucuneDecision = !T().decision;
        // Et le refus par le fond, qui vaut annulation lui aussi.
        decision('classer')?.click();
        await a(1200);
        d.rouverte = ouverte();
        document.querySelector('.mes-confirm-fond')?.click();
        await a(900);
        d.fermeeParFond = !ouverte();
        d.toujoursAucuneDecision = !T().decision;
        // Le volet n'a pas bougé : les trois suites sont encore offertes.
        d.decisionsApres = document.querySelectorAll('[onclick*="mesPrendreDecision("]').length;
        return d;
      });
      return o;
    }, DOSSIER_NEUF);

    // ── 3. Une pièce déposée par le vrai sélecteur de fichiers ──
    //
    // Le bouton « Ajouter une pièce » ne fait qu'un geste : il clique l'`input`
    // de type `file` caché derrière lui. Un `uploadFile` posé directement sur
    // cet `input` sauterait ce geste ; on passe donc par le sélecteur que le
    // navigateur ouvre, et c'est le chemin de l'agent, entier.
    const piecesTrt = {};
    try {
      const [selecteur] = await Promise.all([
        page.waitForFileChooser({ timeout: 15000 }),
        page.evaluate(() => {
          const b = [...document.querySelectorAll('button')]
            .find((x) => (x.getAttribute('onclick') || '').includes("mesTrtFichier'"));
          if (!b) throw new Error('bouton « Ajouter une pièce » introuvable');
          b.click();
        }),
      ]);
      piecesTrt.selecteur = true;
      piecesTrt.multiple = selecteur.isMultiple();
      await selecteur.accept([cheminPiece]);
      await new Promise((r) => setTimeout(r, 4000));
      Object.assign(piecesTrt, await page.evaluate((nomAttendu, infos) => {
        const d = {};
        const lignes = [...document.querySelectorAll('#mesTrtPieces .mes-preuve')];
        d.lignes = lignes.length;
        d.nom = lignes.length ? ((lignes[0].querySelector('input') || {}).value || '') : '';
        d.nomAttendu = d.nom === nomAttendu;
        d.lien = lignes.length ? !!lignes[0].querySelector('a[href*="/uploads/"]') : false;
        d.chemin = lignes.length ? (lignes[0].dataset.chemin || '') : '';
        const champ = document.getElementById('mesTrtInfos');
        d.champ = !!champ;
        if (champ) champ.value = infos;
        return d;
      }, PIECE_NOM, 'Convocation adressée au responsable formation.'));
    } catch (e) { piecesTrt.erreur = String((e && e.message) || e); }

    const enregistre = await page.evaluate(async () => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const carence = (S().carenceEnCours || {}).id;
      const relu = () => window.mesApi(`/constatations/${encodeURIComponent(carence)}/traitement`);

      await essai('serveur', async () => {
        const d = {};
        const pied = document.querySelector('.mes-slider-footer button');
        d.pied = !!pied;
        d.geste = pied ? (pied.getAttribute('onclick') || '') : '';
        if (!pied) return d;
        pied.click();
        await a(2600);
        const t = await relu();
        d.informations = (t.informations || '').slice(0, 48);
        d.pieces = (t.pieces || []).length;
        d.nomServeur = ((t.pieces || [])[0] || {}).nom || '';
        d.cheminServeur = /^\/api\/m\/mesures\/uploads\//.test(((t.pieces || [])[0] || {}).path || '');
        return d;
      });

      // ── Ce qui s'ajoute se retire, et le retrait aussi se rend ──
      await essai('retrait', async () => {
        const d = {};
        document.querySelector('[onclick*="mesRetirerPieceTraitement"]')?.click();
        await a(2600);
        d.lignes = document.querySelectorAll('#mesTrtPieces .mes-preuve').length;
        d.etat = ((S().traitement || {}).pieces || []).length;
        document.querySelector('.mes-slider-footer button')?.click();
        await a(2600);
        const t = await relu();
        d.auServeur = (t.pieces || []).length;
        // Les informations, elles, sont restées.
        d.informations = (t.informations || '').slice(0, 48);
        return d;
      });
      return o;
    });

    // ── 4. La décision, qui pousse le fil d'un cran ──
    const MOTIF = 'Faits à établir : relevés de formation à vérifier.';
    const decide = await page.evaluate(async (motif) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const T = () => S().traitement || {};
      const chevrons = () => [...document.querySelectorAll('.mes-proc-step')];
      const chevron = (cle) => chevrons().find(
        (b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));

      await essai('investiguer', async () => {
        const d = {};
        const champ = document.getElementById('mesTrtMotif');
        d.champMotif = !!champ;
        if (champ) champ.value = motif;
        [...document.querySelectorAll('[onclick*="mesPrendreDecision("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes("'investiguer'"))?.click();
        await a(1300);
        d.fenetre = !!document.querySelector('.mes-confirm-fond');
        document.getElementById('mesConfirmCase')?.click();
        await a(600);
        document.getElementById('mesConfirmValider')?.click();
        await a(3600);
        d.fermee = !document.querySelector('.mes-confirm-fond');
        d.decision = T().decision || '';
        d.etapeAtteinte = T().etape || '';
        d.vueRendue = S().etapeVue || '';
        // Le fil a avancé : un verrou en moins, et le volet s'ouvre sur
        // l'étape que la décision vient de faire atteindre.
        d.verrouilles = chevrons().filter((b) => b.disabled).length;
        d.rangCourant = chevrons().findIndex((b) => b.classList.contains('current'));
        // Le motif et les informations se relisent sur le serveur.
        const t = await window.mesApi(
          `/constatations/${encodeURIComponent((S().carenceEnCours || {}).id)}/traitement`);
        d.motifServeur = (t.decision_motif || '') === motif;
        d.decisionServeur = t.decision || '';
        d.decideLe = !!t.decide_le;
        return d;
      });

      // ── L'étape quittée ne porte plus que son verdict ──
      await essai('quittee', async () => {
        const d = {};
        chevron('suite')?.click();
        await a(2400);
        d.vue = S().etapeVue || '';
        d.sections = document.querySelectorAll('.mes-section').length;
        // Plus de suites offertes, plus de motif à saisir : un badge.
        d.decisions = document.querySelectorAll('[onclick*="mesPrendreDecision("]').length;
        d.champMotif = !!document.getElementById('mesTrtMotif');
        d.badge = !!document.querySelector('.mes-proc-actions .mes-badge');
        d.libelleBadge = (document.querySelector('.mes-proc-actions .mes-badge')
          || {}).textContent || '';
        return d;
      });
      return o;
    }, MOTIF);

    // ── 5. L'investigation : l'équipe, les travaux, et le titre qui suit ──
    const TEMOIN_ENQUETEUR = 'DIALLO';
    const enquete = await page.evaluate(async (nomEnqueteur) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const INV = () => (S().traitement || {}).investigation || {};
      const chevron = (cle) => [...document.querySelectorAll('.mes-proc-step')].find(
        (b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));
      const lignesEquipe = () => [...document.querySelectorAll('#mesInvEquipe tbody tr[data-rang]')];
      const blocs = () => [...document.querySelectorAll('#mesInvTravaux .mes-bloc')];

      await essai('sections', async () => {
        const d = {};
        chevron('investigations')?.click();
        await a(2600);
        d.vue = S().etapeVue || '';
        d.sections = document.querySelectorAll('.mes-section').length;
        d.lettres = [...document.querySelectorAll('.mes-section-lettre')]
          .map((e) => (e.textContent || '').trim()).join('');
        d.equipe = !!document.getElementById('mesInvEquipe');
        d.travaux = !!document.getElementById('mesInvTravaux');
        d.autres = !!document.getElementById('mesInvAutres');
        d.rapport = !!document.getElementById('mesInvRapport');
        d.soumettre = !!document.querySelector('[onclick*="mesSoumettreInvestigation"]');
        d.types = (window.mesTypesInvestigation() || []).length;
        return d;
      });

      // ── Un ajout relève avant de redessiner : rien de saisi ne se perd ──
      await essai('equipe', async () => {
        const d = {};
        d.avant = lignesEquipe().length;
        document.querySelector('[onclick*="mesInvAjouterEnqueteur"]')?.click();
        await a(2400);
        d.apres = lignesEquipe().length;
        if (!d.apres) return d;
        const nom = lignesEquipe()[0].querySelector('[data-champ="nom"]');
        nom.value = nomEnqueteur;
        lignesEquipe()[0].querySelector('[data-champ="email"]').value = 'inspecteur@anac.bj';
        // Un second enquêteur : le premier garde ce qu'on vient d'y taper.
        document.querySelector('[onclick*="mesInvAjouterEnqueteur"]')?.click();
        await a(2400);
        d.deux = lignesEquipe().length;
        d.nomConserve = (lignesEquipe()[0].querySelector('[data-champ="nom"]') || {}).value || '';
        d.courrielConserve = (lignesEquipe()[0].querySelector('[data-champ="email"]') || {}).value || '';
        d.etat = (INV().equipe || []).length;
        // Et le retrait ôte le second, non le premier.
        [...document.querySelectorAll('[onclick*="mesInvRetirerEnqueteur"]')][1]?.click();
        await a(2400);
        d.apresRetrait = lignesEquipe().length;
        d.premierIntact = (lignesEquipe()[0]
          && (lignesEquipe()[0].querySelector('[data-champ="nom"]') || {}).value) || '';
        return d;
      });

      // ── Le titre d'un bloc suit son type, sans redessiner le volet ──
      await essai('travaux', async () => {
        const d = {};
        document.querySelector('[onclick*="mesInvAjouterTravail"]')?.click();
        await a(2400);
        d.blocs = blocs().length;
        if (!d.blocs) return d;
        const bloc = blocs()[0];
        const choix = bloc.querySelector('[data-champ="type"]');
        d.typeDefaut = choix ? choix.value : '';
        d.titreDefaut = (bloc.querySelector('.mes-bloc-titre') || {}).textContent || '';
        bloc.querySelector('[data-champ="resultats"]').value = 'Relevés de formation examinés.';
        // Le témoin n'est pas dans le patron du bloc : un redessin le perdrait.
        bloc.querySelector('[data-champ="resultats"]').dataset.temoin = 'intact';
        const autre = [...choix.options].map((x) => x.value)
          .find((v) => v && v !== d.typeDefaut);
        d.autreType = autre || '';
        if (!autre) return d;
        choix.value = autre;
        choix.dispatchEvent(new Event('change'));
        await a(1200);
        const bloc2 = blocs()[0];
        d.typeApres = (bloc2.querySelector('[data-champ="type"]') || {}).value || '';
        d.titreApres = (bloc2.querySelector('.mes-bloc-titre') || {}).textContent || '';
        d.titreChange = d.titreApres !== d.titreDefaut && !!d.titreApres;
        // **La preuve du non-redessin** : le témoin posé sur le nœud voisin.
        d.temoinSurvit = (bloc2.querySelector('[data-champ="resultats"]') || {})
          .dataset.temoin === 'intact';
        d.resultatsIntacts = (bloc2.querySelector('[data-champ="resultats"]') || {}).value || '';
        // Un second bloc, puis le retrait du premier : ce qui s'ajoute se retire.
        document.querySelector('[onclick*="mesInvAjouterTravail"]')?.click();
        await a(2400);
        d.deuxBlocs = blocs().length;
        // Le second, non le premier : c'est le premier qui porte la saisie dont
        // on veut prouver qu'elle survit au redessin de l'ajout.
        [...document.querySelectorAll('[onclick*="mesInvRetirerTravail"]')][1]?.click();
        await a(2400);
        d.apresRetrait = blocs().length;
        d.etat = (INV().travaux || []).length;
        d.premierIntact = blocs().length
          ? ((blocs()[0].querySelector('[data-champ="resultats"]') || {}).value || '') : '';
        return d;
      });
      return o;
    }, TEMOIN_ENQUETEUR);

    // ── Une pièce d'investigation, par le même sélecteur ──
    const piecesInv = {};
    try {
      const [selecteur] = await Promise.all([
        page.waitForFileChooser({ timeout: 15000 }),
        page.evaluate(() => {
          const b = [...document.querySelectorAll('button')]
            .find((x) => (x.getAttribute('onclick') || '').includes("mesInvFichier_autres'"));
          if (!b) throw new Error('bouton « Ajouter une pièce » des autres éléments introuvable');
          b.click();
        }),
      ]);
      piecesInv.selecteur = true;
      await selecteur.accept([cheminPiece]);
      await new Promise((r) => setTimeout(r, 4000));
      Object.assign(piecesInv, await page.evaluate((nomAttendu) => {
        const d = {};
        const lignes = [...document.querySelectorAll('#mesInvPieces_autres .mes-preuve')];
        d.lignes = lignes.length;
        d.nom = lignes.length ? ((lignes[0].querySelector('input') || {}).value || '') : '';
        d.nomAttendu = d.nom === nomAttendu;
        d.lien = lignes.length ? !!lignes[0].querySelector('a[href*="/uploads/"]') : false;
        return d;
      }, PIECE_NOM));
      // Et le retrait, par le geste propre aux pièces d'investigation.
      await page.evaluate(() => {
        document.querySelector('[onclick*="mesInvRetirerPiece"]')?.click();
      });
      await new Promise((r) => setTimeout(r, 3000));
      piecesInv.apresRetrait = await page.evaluate(
        () => document.querySelectorAll('#mesInvPieces_autres .mes-preuve').length);
      // La pièce est redéposée : la soumission doit figer une enquête garnie.
      const [second] = await Promise.all([
        page.waitForFileChooser({ timeout: 15000 }),
        page.evaluate(() => [...document.querySelectorAll('button')]
          .find((x) => (x.getAttribute('onclick') || '').includes("mesInvFichier_autres'"))?.click()),
      ]);
      await second.accept([cheminPiece]);
      await new Promise((r) => setTimeout(r, 4000));
      piecesInv.redeposee = await page.evaluate(
        () => document.querySelectorAll('#mesInvPieces_autres .mes-preuve').length);
    } catch (e) { piecesInv.erreur = String((e && e.message) || e); }

    // ── 6. L'enregistrement, puis la soumission qui fige l'enquête ──
    const RAPPORT = 'Analyse : deux agents sans recyclage depuis dix-huit mois.';
    const soumission = await page.evaluate(async (rapport, nomEnqueteur) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const T = () => S().traitement || {};
      const chevron = (cle) => [...document.querySelectorAll('.mes-proc-step')].find(
        (b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));
      const relu = () => window.mesApi(
        `/constatations/${encodeURIComponent((S().carenceEnCours || {}).id)}/traitement`);

      await essai('serveur', async () => {
        const d = {};
        document.getElementById('mesInvRapport').value = rapport;
        document.getElementById('mesInvAutres').value = 'Procès-verbal de l’entretien du 12 octobre.';
        const pied = document.querySelector('.mes-slider-footer button');
        d.pied = !!pied;
        d.geste = pied ? (pied.getAttribute('onclick') || '') : '';
        if (!pied) return d;
        pied.click();
        await a(2800);
        const inv = ((await relu()) || {}).investigation || {};
        d.rapport = (inv.rapport || '') === rapport;
        d.equipe = (inv.equipe || []).length;
        d.nom = ((inv.equipe || [])[0] || {}).nom || '';
        d.travaux = (inv.travaux || []).length;
        d.resultats = (((inv.travaux || [])[0] || {}).resultats || '').slice(0, 40);
        d.pieces = (inv.autres_pieces || []).length;
        d.autres = (inv.autres_texte || '').slice(0, 24);
        d.nonSoumise = !inv.soumise_le;
        return d;
      });

      await essai('soumise', async () => {
        const d = {};
        document.querySelector('[onclick*="mesSoumettreInvestigation"]')?.click();
        await a(1400);
        d.fenetre = !!document.querySelector('.mes-confirm-fond');
        d.fil = [...document.querySelectorAll('.mes-confirm-etape')]
          .map((e) => (e.textContent || '').trim());
        d.validerEteint = !!(document.getElementById('mesConfirmValider') || {}).disabled;
        document.getElementById('mesConfirmCase')?.click();
        await a(600);
        document.getElementById('mesConfirmValider')?.click();
        await a(4200);
        d.fermee = !document.querySelector('.mes-confirm-fond');
        d.etapeAtteinte = T().etape || '';
        d.soumiseLe = !!((T().investigation || {}).soumise_le);
        d.verrouilles = [...document.querySelectorAll('.mes-proc-step')]
          .filter((b) => b.disabled).length;
        // L'étape figée : plus de pied, les champs fermés, un badge.
        chevron('investigations')?.click();
        await a(2600);
        d.pied = !!document.querySelector('.mes-slider-footer button');
        d.badge = !!document.querySelector('.mes-proc-actions .mes-badge');
        d.ajouts = document.querySelectorAll('[onclick*="mesInvAjouter"]').length;
        const champs = [...document.querySelectorAll('#mesInvEquipe input'),
          document.getElementById('mesInvRapport'), document.getElementById('mesInvAutres')]
          .filter(Boolean);
        d.champs = champs.length;
        d.tousFermes = champs.every((c) => c.disabled);
        d.nomTenu = ((document.querySelector('#mesInvEquipe [data-champ="nom"]') || {}).value || '');
        return d;
      });
      return o;
    }, RAPPORT, TEMOIN_ENQUETEUR);

    try { fs.unlinkSync(cheminPiece); } catch { /* le témoin a déjà disparu */ }

    {
      const Do = ouvert.dossier || {};
      const Fi = ouvert.fil || {};
      const Re = ouvert.repli || {};
      const Av = ouvert.aveu || {};
      const Se = enregistre.serveur || {};
      const Rt = enregistre.retrait || {};
      const In = decide.investiguer || {};
      const Qu = decide.quittee || {};
      const Ss = enquete.sections || {};
      const Eq = enquete.equipe || {};
      const Tv = enquete.travaux || {};
      const Sv = soumission.serveur || {};
      const Sm = soumission.soumise || {};
      verifier('une carence neuve s’ouvre sur le premier cran du fil, et les trois étapes à venir restent verrouillées',
        Do.cree === true && !!Do.reference
        && Fi.bouton === true
        // Rien n'est décidé : l'étape atteinte est la première, et la vue suit.
        && (Fi.etapeAtteinte === 'suite' || Fi.etapeAtteinte === '')
        && Fi.etapeVue === ''
        && Fi.chevrons === 4 && Fi.verrouilles === 3 && Fi.rangCourant === 0
        // Les quatre sections de l'étape, dans l'ordre de leurs lettres.
        && Fi.sections === 4 && Fi.lettres === 'ABCD'
        // L'état de l'étape est un lien de téléchargement, et il nomme l'étape.
        && /\/etapes\/suite\.pdf$/.test(Fi.pdf) && Fi.pdfTelecharge === true
        && Fi.decisions === 3 && Fi.pied === true
        // Une section se replie et se redéploie par son en-tête.
        && Re.ouverteAvant === true && Re.replieeApres === true && Re.redeployee === true
        // Et l'étape non atteinte refuse de s'ouvrir, cliquée ou appelée.
        && Re.qualificationEteinte === true && Re.vueApresRefus === ''
        && Re.vueApresSuite === 'suite',
        JSON.stringify({ Do, Fi, Re }).slice(0, 460));
      verifier('la fenêtre de confirmation n’arme son bouton qu’une fois l’aveu coché, et son refus ne décide rien',
        Av.boutonSuite === true && Av.ouverte === true
        // Elle nomme l'étape quittée et celle atteinte.
        && Av.fil.length === 2 && !!Av.fil[0] && !!Av.fil[1] && Av.fil[0] !== Av.fil[1]
        && Av.points === 1 && Av.case === true
        // Éteint à l'ouverture, armé par l'aveu, éteint à nouveau s'il se retire.
        && Av.validerEteint === true
        && Av.armeApresAveu === true && Av.eteintApresDecoche === true
        // Un clic dans la fenêtre ne la referme pas.
        && Av.resteOuverte === true
        // Les deux refus — le bouton et le fond — et aucune décision prise.
        && Av.fermeeParAnnuler === true && Av.aucuneDecision === true
        && Av.rouverte === true && Av.fermeeParFond === true
        && Av.toujoursAucuneDecision === true && Av.decisionsApres === 3,
        JSON.stringify(Av).slice(0, 460));
      verifier('une pièce déposée par le sélecteur de fichiers parvient au serveur, et son retrait l’en ôte',
        piecesTrt.selecteur === true && piecesTrt.multiple === true
        && piecesTrt.lignes === 1 && piecesTrt.nomAttendu === true
        && piecesTrt.lien === true
        && /^\/api\/m\/mesures\/uploads\//.test(piecesTrt.chemin || '')
        && piecesTrt.champ === true
        // Le pied enregistre l'étape, et le serveur garde les deux.
        && Se.pied === true && /mesEnregistrerTraitement/.test(Se.geste || '')
        && Se.pieces === 1 && Se.nomServeur === PIECE_NOM
        && Se.cheminServeur === true
        && /Convocation/.test(Se.informations || '')
        // Le retrait ôte la ligne, dans le document, dans l'état, puis au serveur.
        && Rt.lignes === 0 && Rt.etat === 0 && Rt.auServeur === 0
        && /Convocation/.test(Rt.informations || ''),
        JSON.stringify({ piecesTrt, Se, Rt }).slice(0, 460));
      verifier('la décision pousse le fil d’un cran, et l’étape quittée ne porte plus que son verdict',
        In.champMotif === true && In.fenetre === true && In.fermee === true
        && In.decision === 'investiguer' && In.etapeAtteinte === 'investigations'
        // La vue est rendue : le volet s'ouvre sur l'étape atteinte.
        && In.vueRendue === ''
        && In.verrouilles === 2 && In.rangCourant === 1
        // Ce qui était saisi est parti avec la décision.
        && In.motifServeur === true && In.decisionServeur === 'investiguer'
        && In.decideLe === true
        // L'étape quittée : quatre sections encore, mais plus rien à décider.
        && Qu.vue === 'suite' && Qu.sections === 4
        && Qu.decisions === 0 && Qu.champMotif === false
        && Qu.badge === true && !!Qu.libelleBadge.trim(),
        JSON.stringify({ In, Qu }).slice(0, 460));
      verifier('l’équipe et les travaux d’investigation s’ajoutent sans perdre ce qui précède, et le titre d’un bloc suit son type sans redessiner le volet',
        Ss.vue === 'investigations' && Ss.sections === 4 && Ss.lettres === 'ABCD'
        && Ss.equipe === true && Ss.travaux === true
        && Ss.autres === true && Ss.rapport === true
        && Ss.soumettre === true && Ss.types >= 2
        // L'équipe : un ajout relève avant de redessiner.
        && Eq.avant === 0 && Eq.apres === 1 && Eq.deux === 2
        && Eq.nomConserve === 'DIALLO' && Eq.courrielConserve === 'inspecteur@anac.bj'
        && Eq.etat === 2
        && Eq.apresRetrait === 1 && Eq.premierIntact === 'DIALLO'
        // Les travaux : le type par défaut est le premier de la liste.
        && Tv.blocs === 1 && !!Tv.typeDefaut && !!Tv.titreDefaut
        && !!Tv.autreType && Tv.typeApres === Tv.autreType
        && Tv.titreChange === true
        // **Le volet n'a pas été redessiné** : le témoin posé y a survécu.
        && Tv.temoinSurvit === true
        && /Relevés/.test(Tv.resultatsIntacts || '')
        && Tv.deuxBlocs === 2 && Tv.apresRetrait === 1 && Tv.etat === 1
        && /Relevés/.test(Tv.premierIntact || ''),
        JSON.stringify({ Ss, Eq, Tv }).slice(0, 460));
      verifier('l’investigation s’enregistre entière, puis sa soumission la fige et fait atteindre la qualification',
        piecesInv.selecteur === true && piecesInv.lignes === 1
        && piecesInv.nomAttendu === true && piecesInv.lien === true
        // Ce qui s'ajoute se retire, ici aussi, puis se redépose.
        && piecesInv.apresRetrait === 0 && piecesInv.redeposee === 1
        // Le pied de l'étape enregistre l'investigation, non le traitement.
        && Sv.pied === true && /mesEnregistrerInvestigation/.test(Sv.geste || '')
        && Sv.rapport === true && Sv.equipe === 1 && Sv.nom === 'DIALLO'
        && Sv.travaux === 1 && /Relevés/.test(Sv.resultats || '')
        && Sv.pieces === 1 && !!Sv.autres
        // Enregistrer n'est pas soumettre.
        && Sv.nonSoumise === true
        // La soumission demande le même aveu, et pousse le fil d'un cran.
        && Sm.fenetre === true && Sm.fil.length === 2 && Sm.fil[0] !== Sm.fil[1]
        && Sm.validerEteint === true && Sm.fermee === true
        && Sm.soumiseLe === true && Sm.etapeAtteinte === 'qualification'
        && Sm.verrouilles === 1
        // L'étape figée : plus de pied, plus d'ajout, les champs fermés.
        && Sm.pied === false && Sm.badge === true && Sm.ajouts === 0
        && Sm.champs >= 6 && Sm.tousFermes === true && Sm.nomTenu === 'DIALLO',
        JSON.stringify({ piecesInv, Sv, Sm }).slice(0, 480));
    }


    // ══════════════════════════════════════════════════════════════════
    //  Les quatre référentiels des Paramètres, et deux refus
    // ══════════════════════════════════════════════════════════════════
    //
    // `mes-parametres.js` — 17 gestes nommés, cinq exercés. Les quatre listes de
    // référence du module : catégories de mesure, types de mesure, types
    // d'investigation, comités. Chacune a la même forme — « Ajouter » ouvre une
    // fenêtre, « Enregistrer » la rend au serveur, le crayon rouvre un rang,
    // la corbeille le retire après confirmation.
    //
    // ── Les deux règles que l'écran ne dit pas ──
    //
    //  1. **Un référentiel en usage ne se supprime pas.** Un comité qui a siégé,
    //     un type qu'une mesure porte : le retrait les orphelinerait. Le refus
    //     est rendu **dans la transformation** qui allait écrire, et non avant —
    //     un emploi survenu entre la vérification et le retrait passerait
    //     inaperçu (`supprimer()`, routes-parametres.js).
    //  2. **Deux libellés qui donnent le même code ne font pas deux rangs.** Le
    //     `code` est ce que les mesures retiennent, précisément pour qu'un
    //     renommage ne les orpheline pas ; deux rangs sous un même code
    //     rendraient la mesure ambiguë. Même endroit, même raison.
    //
    // Ces deux règles **refusent**, et un refus ne se mesure qu'en le
    // provoquant : la ronde le déclare autour du geste, et un contrôle exige
    // qu'il soit venu (mécanisme du harnais, n° 5.f.60).
    etape = 'référentiels des paramètres';
    const REFERENTIELS = [
      { cle: 'Comite', champ: 'mesCoLib', route: 'comites' },
      { cle: 'TypeInvestigation', champ: 'mesTiLib', route: 'types-investigation' },
      { cle: 'Categorie', champ: 'mesCatLib', route: 'categories' },
    ];
    const MARQUE = String(Date.now()).slice(-6);

    // Le chemin d'entrée des quatre listes, écrit **une fois** et remis aux
    // trois relevés qui en ont besoin. Les deux derniers ne l'avaient pas et
    // cherchaient leur bouton sur la liste où la ronde venait de s'arrêter.
    const ALLER_A_LA_LISTE = `async (geste) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const trouve = () => [...document.querySelectorAll('button')]
        .find((b) => new RegExp(geste).test(b.getAttribute('onclick') || ''));
      if (trouve()) return { deja: true };
      window.mesFermerSlider();
      document.querySelector('.nav-btn[data-page="parametres"]')?.click();
      await a(3000);
      if (trouve()) return { page: 'parametres' };
      const sousMenus = [...document.querySelectorAll('[onclick^="mesParamSousMenu"]')];
      for (const s of sousMenus) {
        s.click();
        await a(2400);
        if (trouve()) return { sousMenu: (s.textContent || '').trim().slice(0, 28) };
      }
      return { introuvable: true, sousMenus: sousMenus.length };
    }`;

    const referentiels = await page.evaluate(async (listes, marque) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const bouton = (motif) => [...document.querySelectorAll('button')]
        .find((b) => motif.test(b.getAttribute('onclick') || ''));
      const modal = () => document.querySelector('.mes-modal-fond');
      // ── Où vivent les quatre listes, et comment on y entre ──
      //
      // Les sous-menus des Paramètres de CARE ne sont **pas** des `.sub-nav-btn`
      // comme ailleurs : ils prennent la bande latérale du portail, et leurs
      // boutons portent `mesParamSousMenu`. Mon premier jet cherchait les
      // sous-vues des autres pages et rendait « introuvable » sur un écran qui
      // marche — la leçon de 5.f.52, encore : *ce qui s'ouvre se prend là où il
      // vit.* Et le volet du traitement, laissé ouvert par la ronde précédente,
      // couvre la page : on le referme d'abord.
      const ouvrirListe = async (cle) => {
        const geste = new RegExp(`mesOuvrir${cle}\\(\\)`);
        if (bouton(geste)) return { deja: true };
        window.mesFermerSlider();
        document.querySelector('.nav-btn[data-page="parametres"]')?.click();
        await a(3000);
        if (bouton(geste)) return { page: 'parametres' };
        const sousMenus = [...document.querySelectorAll('[onclick^="mesParamSousMenu"]')];
        for (const s of sousMenus) {
          s.click();
          await a(2400);
          if (bouton(geste)) {
            return { page: 'parametres', sousMenu: (s.textContent || '').trim().slice(0, 28) };
          }
        }
        return { introuvable: true, sousMenus: sousMenus.length };
      };

      for (const r of listes) {
        // eslint-disable-next-line no-await-in-loop
        await essai(r.cle, async () => {
          const d = {};
          const libelle = `Essai ${r.cle} ${marque}`;
          d.ou = await ouvrirListe(r.cle);
          if (d.ou.introuvable) return d;
          const avant = (await window.mesApi('/parametres'))[
            r.route.replace(/-/g, '_')] || [];
          d.avant = avant.length;
          // ── Ajouter : la fenêtre, le champ, l'enregistrement ──
          bouton(new RegExp(`mesOuvrir${r.cle}\\(\\)`))?.click();
          await a(1600);
          d.fenetre = !!modal();
          const champ = document.getElementById(r.champ);
          d.champ = !!champ;
          if (!champ) return d;
          // Un libellé vide est refusé **sans partir** : l'erreur est posée dans
          // la fenêtre, et rien ne va au serveur.
          champ.value = '';
          bouton(new RegExp(`mesEnregistrer${r.cle}\\(\\)`))?.click();
          await a(1200);
          d.videRefuse = !!modal() && !!(document.querySelector('.mes-erreur')
            && document.querySelector('.mes-erreur').textContent.trim());
          champ.value = libelle;
          bouton(new RegExp(`mesEnregistrer${r.cle}\\(\\)`))?.click();
          await a(3000);
          d.fermee = !modal();
          const apres = (await window.mesApi('/parametres'))[
            r.route.replace(/-/g, '_')] || [];
          d.apres = apres.length;
          const cree = apres.find((x) => x.libelle === libelle);
          d.cree = !!cree;
          if (!cree) return d;
          o[`${r.cle}_id`] = cree.id;
          d.code = cree.code;
          // ── Rouvrir le rang : la fenêtre revient garnie ──
          [...document.querySelectorAll('button')]
            .find((b) => (b.getAttribute('onclick') || '')
              .includes(`mesOuvrir${r.cle}('${cree.id}')`))?.click();
          await a(1600);
          d.rouverte = !!modal();
          d.champRempli = (document.getElementById(r.champ) || {}).value === libelle;
          // Et le renommage ne touche pas le code : une décision rendue le porte.
          const champ2 = document.getElementById(r.champ);
          if (champ2) champ2.value = `${libelle} (révisé)`;
          bouton(new RegExp(`mesEnregistrer${r.cle}\\(\\)`))?.click();
          await a(3000);
          const relu = ((await window.mesApi('/parametres'))[r.route.replace(/-/g, '_')] || [])
            .find((x) => x.id === cree.id) || {};
          d.renomme = relu.libelle === `${libelle} (révisé)`;
          d.codeInchange = relu.code === d.code;
          return d;
        });
      }
      return o;
    }, REFERENTIELS, MARQUE);

    // ── Un libellé déjà pris : refusé, et l'erreur reste dans la fenêtre ──
    //
    // Le refus est un 409 `existant`, rendu **dans la transformation** qui allait
    // écrire : deux créations du même libellé parties ensemble la passeraient
    // toutes deux et poseraient deux rangs sous le même `code` — or c'est `code`
    // que les mesures retiennent, pour qu'un renommage ne les orpheline pas.
    refusDeclares.declarer(409, '/parametres/comites');
    const doublon = await page.evaluate(async (marque, source) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const d = {};
      const bouton = (motif) => [...document.querySelectorAll('button')]
        .find((b) => motif.test(b.getAttribute('onclick') || ''));
      // eslint-disable-next-line no-eval
      d.ou = await eval(source)('mesOuvrirComite\\(\\)');
      // ── Ce qui fait le doublon est le **code**, non le libellé ──
      //
      // Mon premier jet reprenait le libellé renommé — « … (révisé) ». Il est
      // passé : son code, dérivé de *ce* libellé, était libre. Or le rang
      // renommé garde le code qu'il avait à sa création (« le code ne suit pas
      // le libellé : une décision déjà rendue le porte »), de sorte que le
      // libellé **d'origine** collisionne alors qu'aucun rang ne le porte plus.
      // C'est cela qu'on éprouve : renommer ne libère pas le code.
      const libelle = `Essai Comite ${marque}`;
      const avant = ((await window.mesApi('/parametres')).comites || []).length;
      bouton(/mesOuvrirComite\(\)/)?.click();
      await a(1600);
      const champ = document.getElementById('mesCoLib');
      d.fenetre = !!champ;
      if (!champ) return d;
      champ.value = libelle;
      bouton(/mesEnregistrerComite\(\)/)?.click();
      await a(3000);
      // La fenêtre reste ouverte, et porte la raison.
      d.fenetreOuverte = !!document.querySelector('.mes-modal-fond');
      const err = document.getElementById('mesCoErreur');
      d.message = err ? (err.textContent || '').trim().slice(0, 60) : '';
      d.apres = ((await window.mesApi('/parametres')).comites || []).length;
      d.rienCree = d.apres === avant;
      document.querySelector('[onclick*="mesFermerModal"]')?.click();
      await a(1200);
      d.fermee = !document.querySelector('.mes-modal-fond');
      return d;
    }, MARQUE, ALLER_A_LA_LISTE);
    refusDeclares.clore();

    // ── Un référentiel en usage ne se supprime pas ──
    //
    // La ronde des mesures arrêtées a enregistré une mesure portant un type :
    // retirer ce type l'orphelinerait, et le refus est relu **sur l'état qu'on
    // va écrire** — un emploi survenu entre la vérification et le retrait
    // passerait inaperçu. Celui que la ronde vient de créer, lui, n'est employé
    // par rien : il part.
    const employe = await page.evaluate(async () => {
      const d = {};
      // ── L'emploi se lit là où les mesures vivent ──
      //
      // Mon premier jet interrogeait `/mesures`, la collection historique : elle
      // est vide, car **aucune route ne l'alimente plus**. La mesure se décide à
      // l'étape « Qualification et Mesures » et vit dans le traitement de sa
      // carence. C'est ce défaut de lecture qui a fait voir que trois des quatre
      // gardes d'emploi du serveur regardaient au même mauvais endroit.
      const constats = await window.mesApi('/constatations');
      const codes = [];
      for (const c of (constats || [])) {
        const t = await window.mesApi(`/constatations/${encodeURIComponent(c.id)}/traitement`)
          .catch(() => null);
        ((t || {}).qualification || {}).mesures?.forEach((m) => {
          if (m.type_mesure) codes.push(m.type_mesure);
        });
      }
      d.codesEmployes = [...new Set(codes)];
      const types = (await window.mesApi('/parametres')).types || [];
      const cible = types.find((t) => d.codesEmployes.includes(t.code));
      d.cible = cible ? { id: cible.id, code: cible.code } : null;
      return d;
    });
    if (employe.cible) refusDeclares.declarer(409, `/parametres/types/${employe.cible.id}`);
    const suppression = await page.evaluate(async (cible, comiteId, source) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const d = {};
      // eslint-disable-next-line no-eval
      const allerA = eval(source);
      const oui = async (ms) => {
        document.querySelector('.oasis-confirm-oui')?.click();
        await a(ms);
      };
      // 1. Celui qu'une mesure porte : refusé, et il reste.
      if (cible) {
        d.ouTypes = await allerA('mesSupprimerType');
        const geste = [...document.querySelectorAll('button')]
          .find((b) => (b.getAttribute('onclick') || '')
            .includes(`mesSupprimerType('${cible.id}')`));
        d.boutonEmploye = !!geste;
        if (geste) {
          geste.click();
          await a(1200);
          d.confirmation = !!document.querySelector('.oasis-confirm-oui');
          await oui(3200);
          const types = (await window.mesApi('/parametres')).types || [];
          d.typeReste = types.some((t) => t.id === cible.id);
        }
      }
      // 2. Celui que la ronde a créé, qui n'est employé par rien : il part.
      d.ouComites = await allerA('mesSupprimerComite');
      const geste = [...document.querySelectorAll('button')]
        .find((b) => (b.getAttribute('onclick') || '')
          .includes(`mesSupprimerComite('${comiteId}')`));
      d.boutonLibre = !!geste;
      if (!geste) return d;
      geste.click();
      await a(1200);
      d.confirmationLibre = !!document.querySelector('.oasis-confirm-oui');
      await oui(3200);
      const comites = (await window.mesApi('/parametres')).comites || [];
      d.comiteParti = !comites.some((c) => c.id === comiteId);
      d.lignePartie = ![...document.querySelectorAll('button')]
        .some((b) => (b.getAttribute('onclick') || '').includes(`mesSupprimerComite('${comiteId}')`));
      return d;
    }, employe.cible, referentiels.Comite_id, ALLER_A_LA_LISTE);
    refusDeclares.clore();

    {
      const trois = REFERENTIELS.map((r) => ({ cle: r.cle, d: referentiels[r.cle] || {} }));
      verifier('les trois référentiels de CARE s’ajoutent, se rouvrent garnis et se renomment sans que leur code bouge',
        trois.length === 3 && trois.every(({ d }) => !d.erreur
          && !(d.ou || {}).introuvable
          && d.fenetre === true && d.champ === true
          // Un libellé vide est refusé **sans partir** : l'erreur reste dans la
          // fenêtre, et rien ne va au serveur.
          && d.videRefuse === true
          && d.fermee === true && d.apres === d.avant + 1 && d.cree === true
          && !!d.code
          // Rouvrir rend la fenêtre garnie du rang qu'on vient de créer.
          && d.rouverte === true && d.champRempli === true
          // Et le renommage ne touche pas le code : une décision rendue le porte.
          && d.renomme === true && d.codeInchange === true),
        JSON.stringify(trois).slice(0, 560));
      verifier('un libellé dont le code est déjà pris est refusé — renommer ne libère pas le code —, la fenêtre garde la raison, et rien n’est créé',
        doublon.fenetre === true && doublon.fenetreOuverte === true
        && !!doublon.message && doublon.rienCree === true && doublon.fermee === true,
        JSON.stringify(doublon));
      verifier('un référentiel qu’une mesure porte ne se supprime pas, et celui que rien n’emploie part',
        // L'emploi est mesuré, non supposé : la ronde lit les mesures du serveur.
        employe.codesEmployes.length > 0 && !!employe.cible
        && suppression.boutonEmploye === true && suppression.confirmation === true
        // Refusé : il reste.
        && suppression.typeReste === true
        // Et le comité que la ronde a créé, employé par rien, part — du serveur
        // comme de la table.
        && suppression.boutonLibre === true && suppression.confirmationLibre === true
        && suppression.comiteParti === true && suppression.lignePartie === true,
        JSON.stringify({ employe, suppression }));
      refusDeclares.verifier('CARE');
    }

    // ══════════════════════════════════════════════════════════════════
    //  Le circuit du recours : la seule étape de l'application qui recule
    // ══════════════════════════════════════════════════════════════════
    //
    // `mes-suivi.js` — 329 lignes, 6 gestes nommés, un exercé — et les cinq
    // gestes de recours de `mes-qualification.js`. Ce ne sont pas deux poches :
    // c'est **un seul circuit**, et il faut le parcourir dans l'ordre.
    //
    // ── Pourquoi le recours n'était pas atteignable ──
    //
    // Le volet « Recours » ne s'offre que s'il y a un recours à examiner
    // (`mesQualARecours`), et un recours naît au **suivi** d'une mesure. Or le
    // suivi lui-même n'existe que sur un dossier dont la qualification a
    // **conclu** : `mesQualSuivi()` exige une infraction constituée, et
    // `creerLesMesures` inscrit alors les mesures arrêtées au registre — c'est
    // ce registre que le suivi lit, et non la qualification.
    //
    // La ronde construit donc son dossier jusqu'à la qualification par l'API,
    // puis **tout le reste passe par les gestes de l'écran** : l'infraction
    // constituée, une mesure arrêtée qui demande le suivi, la conclusion, le
    // suivi, la contestation, le recul du fil, et l'examen de l'instance.
    //
    // ── Les six règles éprouvées ──
    //
    //  1. **La conclusion de la qualification remplit le registre.** Les mesures
    //     arrêtées reçoivent une référence (`MES-….`) et le fil passe au suivi.
    //  2. **Le suivi écrit sur les mesures du registre**, non sur une copie : le
    //     menu « Mesures » lit aussitôt ce qui est saisi là.
    //  3. **Une contestation suspend le suivi.** Cocher « recours intenté » met
    //     le statut à « recours » **et éteint le choix du statut** ; décocher
    //     rend la main.
    //  4. **Les deux actions de l'étape s'excluent.** La contestation arme
    //     « Action de recours » et éteint « Clôturer » — et le serveur refuse la
    //     clôture par un 409 même si l'on force le geste (refus déclaré).
    //  5. **Le fil recule.** L'action de recours ramène le dossier à la
    //     qualification — le seul endroit de l'application où une étape revient
    //     en arrière — et le volet « Recours » paraît, qu'aucun état précédent
    //     n'offrait.
    //  6. **L'instance décide, et la conclusion applique sa décision** : annulée,
    //     la mesure sort du suivi ; modifiée, elle reprend les termes arrêtés.
    etape = 'circuit du recours';
    const DOSSIER_RECOURS = 'Défaut de contrôle à l’embarquement (contrôle ' + Date.now() + ')';

    const recours = await page.evaluate(async (titre) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const T = () => S().traitement || {};
      const Q = () => (T().qualification || {});
      const bouton = (motif) => [...document.querySelectorAll('button')]
        .find((b) => motif.test(b.getAttribute('onclick') || ''));
      const chevron = (cle) => [...document.querySelectorAll('.mes-proc-step')]
        .find((b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));
      const volet = (cle) => [...document.querySelectorAll('[onclick*="mesQualVoirVolet("]')]
        .find((b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));
      const oui = async (ms) => {
        document.querySelector('.oasis-confirm-oui')?.click();
        await a(ms);
      };

      // ── 0. Le dossier, mené à la qualification par l'API ──
      await essai('dossier', async () => {
        const d = {};
        window.mesFermerSlider();
        const cree = await window.mesApi('/constatations', {
          method: 'POST',
          body: JSON.stringify({
            titre, description: 'Passagers embarqués sans contrôle documentaire',
            origine_libelle: 'Inspection inopinée', date_ouverture: '2026-10-20',
          }),
        });
        d.cree = !!(cree && cree.id);
        if (!d.cree) return d;
        o.carence = cree.id;
        const p = (chemin, methode, corps) => window.mesApi(chemin, {
          method: methode, ...(corps ? { body: JSON.stringify(corps) } : {}),
        });
        const racine = `/constatations/${encodeURIComponent(cree.id)}`;
        await p(`${racine}/traitement`, 'PUT', { informations: 'Constats recueillis' });
        await p(`${racine}/decision`, 'POST', { decision: 'mesures' });
        d.etape = (await p(`${racine}/traitement`, 'GET') || {}).etape;
        await window.mesLoadData();
        window.mesRenderPage();
        await a(2200);
        document.querySelector('.nav-btn[data-page="critiques"]')?.click();
        await a(2600);
        const ouvrir = [...document.querySelectorAll('[onclick*="mesMesureDepuisConstatation("]')]
          .find((b) => (b.getAttribute('onclick') || '').includes(o.carence));
        d.bouton = !!ouvrir;
        ouvrir?.click();
        await a(3200);
        d.volet = !!document.getElementById('mesQualComite');
        return d;
      });

      // ── 1. Une mesure arrêtée qui demande le suivi, puis la conclusion ──
      await essai('conclusion', async () => {
        const d = {};
        // L'infraction constituée : c'est elle qui ouvre les mesures.
        document.getElementById('mesQualConstituee')?.click();
        await a(2400);
        d.constituee = !!Q().infraction_constituee;
        volet('mesures')?.click();
        await a(2400);
        bouton(/mesQualAjouterMesure/)?.click();
        await a(2600);
        d.mesures = (Q().mesures || []).length;
        if (!d.mesures) return d;
        // ── Le type n'a pas de gestionnaire, et c'est ce qui compte ici ──
        //
        // Mon premier jet cherchait un `onchange="mesQualTypeMesure(…)"` : il
        // n'existe pas — je l'avais inventé. Le `<select>` du type est un champ
        // `data-champ="type_mesure"`, que `mesCollecterQualification` relève
        // **à l'enregistrement**. Sa valeur ne parvient donc à l'état qu'au
        // moment de la sauvegarde, et la lire juste après l'avoir posée rendrait
        // vide. *On relève la valeur là où elle arrive, non là où on la pose.*
        const choix = document.querySelector('[data-champ="type_mesure"]');
        const valeur = choix ? [...choix.options].map((x) => x.value).find(Boolean) : '';
        d.typeOffert = !!valeur;
        if (choix && valeur) choix.value = valeur;
        // Le suivi est attendu par défaut : c'est lui qui ouvrira l'étape. Celui-ci
        // vient de `mesQualAjouterMesure`, donc il est déjà dans l'état.
        d.suiviRequis = !!((Q().mesures || [])[0] || {}).suivi_requis;
        bouton(/mesEnregistrerQualification/)?.click();
        await a(3000);
        // Et le type, relu **après** l'enregistrement, qui l'a relevé.
        d.type = ((Q().mesures || [])[0] || {}).type_mesure || '';
        // ── La conclusion : « Valider » ouvre le suivi ──
        const conclure = bouton(/mesQualSuivi/);
        d.boutonConclure = !!conclure;
        d.conclureArme = !!(conclure && !conclure.disabled);
        // Et la clôture directe reste éteinte : une mesure demande le suivi.
        const clore = bouton(/mesQualCloturer/);
        d.cloturerEteint = !clore || !!clore.disabled;
        if (!conclure) return d;
        conclure.click();
        await a(1400);
        d.confirmation = !!document.querySelector('.oasis-confirm-oui')
          || !!document.querySelector('#mesConfirmCase');
        document.getElementById('mesConfirmCase')?.click();
        await a(600);
        document.getElementById('mesConfirmValider')?.click();
        await oui(4200);
        d.etape = T().etape;
        // Le registre a reçu la mesure, avec sa référence.
        const registre = T().mesures || [];
        d.auRegistre = registre.length;
        d.reference = (registre[0] || {}).reference || '';
        d.issueDe = (registre[0] || {}).issue_de || '';
        return d;
      });

      // ── 2. L'étape du suivi, qui écrit sur les mesures du registre ──
      await essai('suivi', async () => {
        const d = {};
        d.vue = S().etapeVue || '';
        d.sections = document.querySelectorAll('.mes-section').length;
        const blocs = () => [...document.querySelectorAll('#mesSuiviMesures .mes-bloc')];
        d.blocs = blocs().length;
        if (!d.blocs) return d;
        // Le titre du bloc est la **référence** de la mesure au registre : c'est
        // elle que le prestataire verra notifiée.
        d.titre = (blocs()[0].querySelector('.mes-bloc-titre') || {}).textContent || '';
        const statut = blocs()[0].querySelector('[data-champ="suivi_statut"]');
        d.statutOffert = !!statut && !statut.disabled;
        d.statutsOfferts = statut ? [...statut.options].length : 0;
        // Un statut choisi par son geste : il redessine, car l'aide qui
        // l'accompagne suit le choix.
        const choix = statut ? [...statut.options].map((x) => x.value)
          .find((v) => v && v !== statut.value) : '';
        d.autreStatut = choix || '';
        if (choix) {
          statut.value = choix;
          statut.dispatchEvent(new Event('change'));
          await a(2600);
        }
        d.statutDansEtat = ((T().mesures || [])[0] || {}).suivi_statut || '';
        // Le commentaire de suivi, et l'enregistrement relu sur le serveur.
        const bloc = blocs()[0];
        const commentaire = bloc.querySelector('[data-champ="suivi_commentaire"]');
        d.champCommentaire = !!commentaire;
        if (commentaire) commentaire.value = 'Mise en œuvre engagée par l’organisme.';
        const general = document.getElementById('mesSuiviCommentaire');
        d.champGeneral = !!general;
        if (general) general.value = 'Suivi ouvert, premières pièces attendues.';
        const pied = document.querySelector('.mes-slider-footer button');
        d.pied = !!pied;
        d.geste = pied ? (pied.getAttribute('onclick') || '') : '';
        pied?.click();
        await a(3200);
        const relu = await window.mesApi(
          `/constatations/${encodeURIComponent(o.carence)}/traitement`);
        const m = ((relu || {}).mesures || [])[0] || {};
        d.auServeur = {
          statut: m.suivi_statut || '',
          commentaire: (m.suivi_commentaire || '').slice(0, 32),
          general: (((relu || {}).suivi || {}).commentaire_general || '').slice(0, 24),
        };
        // ── Le suivi écrit sur le **registre**, non sur une copie ──
        //
        // Le menu « Mesures » lit la même mesure : ce qui est saisi ici y paraît
        // aussitôt. On le relève chez le serveur, par l'autre porte.
        const registre = await window.mesApi('/mesures');
        const mr = (registre || []).find((x) => x.id === m.id) || {};
        d.memeMesure = mr.suivi_statut === m.suivi_statut
          && (mr.suivi_commentaire || '') === (m.suivi_commentaire || '');
        return d;
      });

      // ── 3. La contestation suspend le suivi ──
      await essai('contestation', async () => {
        const d = {};
        const bloc = () => document.querySelector('#mesSuiviMesures .mes-bloc');
        const statut = () => bloc().querySelector('[data-champ="suivi_statut"]');
        const case_ = () => bloc().querySelector('[data-champ="recours_intente"]');
        d.caseOfferte = !!case_();
        if (!d.caseOfferte) return d;
        d.statutAvant = statut().value;
        d.statutOuvertAvant = !statut().disabled;
        case_().click();
        await a(2600);
        // Le statut passe à « recours » **et cesse de se choisir**.
        d.statutApres = statut() ? statut().value : '';
        d.statutEteint = !!(statut() && statut().disabled);
        d.etatConteste = !!((T().mesures || [])[0] || {}).recours_intente;
        // ── Décocher rend la main, et le vide se lit dans l'état ──
        //
        // `mesSuiviRecours` remet le statut à **chaîne vide** quand il valait
        // « recours ». Mon premier jet le relevait dans le `<select>`, et lisait
        // « attendu » : reconstruit, le menu retombe sur sa première option,
        // faute d'en avoir une qui porte le vide. *Quand le document ne peut pas
        // montrer un vide, c'est l'état qui le dit* — la leçon de n° 5.f.56,
        // ici pour la seconde fois.
        case_().click();
        await a(2600);
        d.statutRenduDansEtat = ((T().mesures || [])[0] || {}).suivi_statut || '';
        d.statutAfficheApres = statut() ? statut().value : '';
        d.statutOuvertApres = !!(statut() && !statut().disabled);
        d.etatRendu = !((T().mesures || [])[0] || {}).recours_intente;
        // Puis pour de bon : la suite du circuit en dépend.
        case_().click();
        await a(2600);
        d.contestee = !!((T().mesures || [])[0] || {}).recours_intente;
        return d;
      });

      // ── 4. Les deux issues s'excluent, et le serveur refuse la clôture ──
      await essai('issues', async () => {
        const d = {};
        const action = (motif) => [...document.querySelectorAll('.mes-proc-actions button')]
          .find((b) => motif.test(b.getAttribute('onclick') || ''));
        const recoursBtn = action(/mesSuiviActionRecours/);
        const cloreBtn = action(/mesSuiviCloturer/);
        d.deuxActions = !!recoursBtn && !!cloreBtn;
        if (!d.deuxActions) return d;
        // La contestation arme l'une et éteint l'autre.
        d.recoursArme = !recoursBtn.disabled;
        d.clotureEteinte = !!cloreBtn.disabled;
        return d;
      });
      return o;
    }, DOSSIER_RECOURS);

    // ── Le refus du serveur, provoqué : la clôture d'un dossier contesté ──
    //
    // Le bouton est éteint, et c'est déjà une règle. Mais une règle tenue par le
    // seul écran n'est pas tenue : le serveur la repose, et **c'est elle qui
    // compte** — un appel direct ne passe pas par un bouton. On la provoque donc.
    //
    // ── Et elle se provoque **après** que la contestation soit enregistrée ──
    //
    // Mon premier jet l'appelait aussitôt : la case était cochée dans l'état,
    // pas au serveur, qui a donc légitimement **clôturé le dossier** — et tout
    // ce qui suivait est tombé avec, le fil ne pouvant plus reculer depuis un
    // suivi clos. *Une sonde qui mesure un refus doit d'abord mettre le serveur
    // dans l'état où il refuse ; sinon elle ne mesure pas un refus, elle fait
    // ce qu'elle voulait interdire.*
    await page.evaluate(async () => {
      document.querySelector('.mes-slider-footer button')?.click();
      await new Promise((r) => setTimeout(r, 3200));
    });
    refusDeclares.declarer(409, '/suivi/cloturer');
    const clotureRefusee = await page.evaluate(async (carence) => {
      try {
        await window.mesApi(`/constatations/${encodeURIComponent(carence)}/suivi/cloturer`,
          { method: 'POST' });
        return { refuse: false };
      } catch (e) { return { refuse: true, message: String((e && e.message) || e).slice(0, 80) }; }
    }, recours.carence);
    refusDeclares.clore();

    // ── 5 et 6. Le fil recule, et l'instance examine ──
    const examen = await page.evaluate(async (carence) => {
      const a = (ms) => new Promise((r) => setTimeout(r, ms));
      const o = {};
      const essai = async (nom, f) => {
        try { o[nom] = await f(); }
        catch (e) { o[nom] = { erreur: String((e && e.message) || e) }; }
      };
      const S = () => window.MES_STATE || {};
      const T = () => S().traitement || {};
      const Q = () => (T().qualification || {});
      const bouton = (motif) => [...document.querySelectorAll('button')]
        .find((b) => motif.test(b.getAttribute('onclick') || ''));
      const volet = (cle) => [...document.querySelectorAll('[onclick*="mesQualVoirVolet("]')]
        .find((b) => (b.getAttribute('onclick') || '').includes(`'${cle}'`));

      // ── Le fil recule : le seul endroit de l'application où cela arrive ──
      await essai('recul', async () => {
        const d = {};
        d.voletAvant = !!volet('recours');
        const action = [...document.querySelectorAll('.mes-proc-actions button')]
          .find((b) => /mesSuiviActionRecours/.test(b.getAttribute('onclick') || ''));
        d.bouton = !!action;
        if (!action) return d;
        action.click();
        await a(1600);
        // La fenêtre d'aveu **nomme le recul** : « Suivi des Mesures » →
        // « Qualification et Mesures ». C'est la seule qui pointe en arrière.
        d.fenetre = !!document.querySelector('.mes-confirm-fond');
        d.fil = [...document.querySelectorAll('.mes-confirm-etape')]
          .map((e) => (e.textContent || '').trim());
        d.validerEteint = !!(document.getElementById('mesConfirmValider') || {}).disabled;
        document.getElementById('mesConfirmCase')?.click();
        await a(600);
        document.getElementById('mesConfirmValider')?.click();
        await a(4600);
        d.etape = T().etape;
        // La trace du recul : sa date et son auteur. Elles existaient au
        // serveur et n'étaient pas exposées — la réponse portait toutes les
        // autres paires `*_le / *_par` et oubliait celle-ci. Corrigé en
        // cherchant à l'éprouver.
        d.recoursOuvert = !!T().recours_ouvert_le && !!T().recours_ouvert_par;
        // La marque est portée sur la **mesure arrêtée**, par son rang : c'est
        // là que le volet « Recours » ira la lire.
        d.marqueSurLArretee = !!((Q().mesures || [])[0] || {}).recours_intente;
        d.voletApres = !!volet('recours');
        return d;
      });

      // ── L'instance examine, et décide ──
      await essai('instance', async () => {
        const d = {};
        volet('recours')?.click();
        await a(2600);
        const bloc = () => document.querySelector('#mesRecoursBlocs .mes-bloc');
        d.bloc = !!bloc();
        if (!bloc()) return d;
        // Les quatre champs du volet, bornés au bloc : `data-champ="commentaire"`
        // existe **aussi** dans le bloc de mesure, et une requête non bornée
        // aurait pris celui-là.
        const champ = (nom) => bloc().querySelector(`[data-champ="${nom}"]`);
        d.champs = ['intente_texte', 'instance_code', 'commentaire', 'decision']
          .filter((n) => !!champ(n)).length;
        champ('intente_texte').value = 'L’organisme contexte la durée de la sanction.';
        champ('commentaire').value = 'Instance réunie, pièces examinées.';
        // Un membre de l'instance de recours s'ajoute, et se retire.
        const membres = () => bloc().querySelectorAll('.mes-recours-membres tbody tr[data-rang]');
        d.membresAvant = membres().length;
        bouton(/mesRecoursAjouterMembre/)?.click();
        await a(2600);
        d.membresApres = membres().length;
        const ligne = membres()[0];
        if (ligne) {
          const nom = ligne.querySelector('[data-champ="nom"]');
          if (nom) nom.value = 'SOGLO';
        }
        // Un second, puis le retrait du second : le premier garde sa saisie.
        bouton(/mesRecoursAjouterMembre/)?.click();
        await a(2600);
        d.deuxMembres = membres().length;
        d.premierTenu = ((membres()[0] || {}).querySelector
          ? (membres()[0].querySelector('[data-champ="nom"]') || {}).value : '') || '';
        [...document.querySelectorAll('[onclick*="mesRecoursRetirerMembre"]')][1]?.click();
        await a(2600);
        d.apresRetrait = membres().length;
        // ── La décision : elle redessine, car la note qui l'explique en dépend ──
        const decision = bloc().querySelector('[data-champ="decision"]');
        d.decisionsOffertes = decision ? [...decision.options].filter((x) => x.value).length : 0;
        if (decision) {
          decision.value = 'annuler';
          decision.dispatchEvent(new Event('change'));
          await a(2600);
        }
        d.decisionDansEtat = (((Q().mesures || [])[0] || {}).recours || {}).decision || '';
        d.noteParue = /annul/i.test((document.querySelector('#mesRecoursBlocs') || {}).textContent || '');
        // Enregistré, puis relu sur le serveur.
        bouton(/mesEnregistrerQualification/)?.click();
        await a(3200);
        const relu = await window.mesApi(
          `/constatations/${encodeURIComponent(carence)}/traitement`);
        const r = (((relu || {}).qualification || {}).mesures || [])[0] || {};
        d.auServeur = {
          decision: (r.recours || {}).decision || '',
          membres: ((r.recours || {}).membres || []).length,
          texte: ((r.recours || {}).intente_texte || '').slice(0, 24),
        };
        return d;
      });

      // ── La conclusion applique la décision de l'instance ──
      await essai('application', async () => {
        const d = {};
        const conclure = bouton(/mesQualSuivi/);
        d.bouton = !!conclure;
        if (!conclure) return d;
        conclure.click();
        await a(1600);
        document.getElementById('mesConfirmCase')?.click();
        await a(600);
        document.getElementById('mesConfirmValider')?.click();
        await a(1400);
        document.querySelector('.oasis-confirm-oui')?.click();
        await a(4600);
        // Annulée : la mesure sort du suivi, et la contestation est close.
        const registre = await window.mesApi('/mesures');
        const m = (registre || []).find((x) => x.constatation_id === carence) || {};
        d.statut = m.statut || '';
        d.suivi = m.suivi_statut || '';
        d.contestationClose = m.recours_intente === false;
        d.dateCloture = !!m.date_cloture;
        return d;
      });
      return o;
    }, recours.carence);

    {
      const Do = recours.dossier || {};
      const Co = recours.conclusion || {};
      const Su = recours.suivi || {};
      const Ct = recours.contestation || {};
      const Is = recours.issues || {};
      const Re = examen.recul || {};
      const In = examen.instance || {};
      const Ap = examen.application || {};
      verifier('la conclusion de la qualification inscrit la mesure arrêtée au registre, avec sa référence, et ouvre le suivi',
        Do.cree === true && Do.etape === 'qualification' && Do.volet === true
        && Co.constituee === true && Co.mesures === 1
        && Co.typeOffert === true && !!Co.type
        // Le suivi est attendu par défaut : c'est lui qui ouvre l'étape.
        && Co.suiviRequis === true
        // La conclusion s'offre, la clôture directe reste éteinte.
        && Co.boutonConclure === true && Co.conclureArme === true
        && Co.cloturerEteint === true && Co.confirmation === true
        && Co.etape === 'suivi'
        // Le registre a reçu la mesure, avec sa référence et son origine.
        && Co.auRegistre === 1 && /^MES-\d+$/.test(Co.reference || '')
        && Co.issueDe === 'qualification',
        JSON.stringify({ Do, Co }).slice(0, 460));
      verifier('le suivi écrit sur la mesure du registre, et le menu « Mesures » lit la même',
        Su.vue === '' && Su.sections === 2 && Su.blocs === 1
        // Le titre du bloc est la référence notifiée au prestataire.
        && /^MES-\d+$/.test((Su.titre || '').trim())
        && Su.statutOffert === true && Su.statutsOfferts >= 3
        && !!Su.autreStatut && Su.statutDansEtat === Su.autreStatut
        && Su.champCommentaire === true && Su.champGeneral === true
        && Su.pied === true && /mesEnregistrerSuivi/.test(Su.geste || '')
        && Su.auServeur.statut === Su.autreStatut
        && /Mise en œuvre/.test(Su.auServeur.commentaire || '')
        && /Suivi ouvert/.test(Su.auServeur.general || '')
        // **Pas de copie** : la même mesure, lue par l'autre porte.
        && Su.memeMesure === true,
        JSON.stringify(Su).slice(0, 460));
      verifier('une contestation suspend le suivi : le statut passe à « recours » et cesse de se choisir, et le décochage rend la main',
        Ct.caseOfferte === true && Ct.statutOuvertAvant === true
        && Ct.statutApres === 'recours' && Ct.statutEteint === true
        && Ct.etatConteste === true
        // Décocher libère le statut et le laisse indéterminé **dans l'état** ;
        // le menu, lui, retombe sur sa première option, faute d'en avoir une
        // pour le vide. Les deux sont relevés : le second est le fait, non la
        // règle.
        && Ct.statutRenduDansEtat === '' && !!Ct.statutAfficheApres
        && Ct.statutOuvertApres === true
        && Ct.etatRendu === true
        && Ct.contestee === true,
        JSON.stringify(Ct));
      verifier('la contestation arme « Action de recours » et éteint « Clôturer », et le serveur repose la règle par un refus',
        Is.deuxActions === true
        && Is.recoursArme === true && Is.clotureEteinte === true
        // Le bouton éteint est une règle de l'écran ; celle qui compte est celle
        // du serveur, qu'un appel direct ne contourne pas.
        && clotureRefusee.refuse === true,
        JSON.stringify({ Is, clotureRefusee }));
      verifier('l’action de recours fait reculer le fil à la qualification — le seul endroit de l’application où une étape revient en arrière',
        Re.voletAvant === false && Re.bouton === true
        && Re.fenetre === true && Re.validerEteint === true
        // La fenêtre nomme le recul : deux étapes, et la seconde est antérieure.
        && Re.fil.length === 2 && !!Re.fil[0] && !!Re.fil[1] && Re.fil[0] !== Re.fil[1]
        && Re.etape === 'qualification' && Re.recoursOuvert === true
        // La marque est portée sur la mesure **arrêtée**, par son rang : c'est
        // là que le volet « Recours » va la lire.
        && Re.marqueSurLArretee === true
        && Re.voletApres === true,
        JSON.stringify(Re));
      verifier('l’instance examine le recours, ses membres s’ajoutent sans perdre ce qui précède, et sa décision parvient au serveur',
        In.bloc === true && In.champs === 4
        && In.membresAvant === 0 && In.membresApres === 1 && In.deuxMembres === 2
        && In.premierTenu === 'SOGLO' && In.apresRetrait === 1
        // Les trois décisions : maintenir, modifier, annuler.
        && In.decisionsOffertes === 3
        && In.decisionDansEtat === 'annuler' && In.noteParue === true
        && In.auServeur.decision === 'annuler' && In.auServeur.membres === 1
        && /conteste|contexte/i.test(In.auServeur.texte || ''),
        JSON.stringify(In).slice(0, 460));
      verifier('la conclusion applique la décision de l’instance : annulée, la mesure sort du suivi et la contestation est close',
        Ap.bouton === true
        && Ap.statut === 'annulee' && Ap.suivi === 'sans_suite'
        && Ap.contestationClose === true && Ap.dateCloture === true,
        JSON.stringify(Ap));
    }

    verifier('aucune erreur de console ni requête échouée sur CARE',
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
        } catch { /* page déjà partie */ }
      }
      fs.writeFileSync(process.env.OASIS_MOUCHARD, JSON.stringify(vu));
    }
    if (navigateur) await navigateur.close();
    await srv.arreter();
  }
  return bilan('CARE (navigateur)');
};
