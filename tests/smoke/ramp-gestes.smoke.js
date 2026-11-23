// Fumée — RAMP : les gestes que la suite d'origine ne pressait pas.
// Écran « Inspections d'aéronefs sur aire de trafic », dans un navigateur.
//
// ── Mesurer avant de réécrire ──
//
// RAMP est le prochain écran de la conversion (ADR-003, 5.c), et la règle est
// de le mesurer d'abord, comme PLAN (n° 5.f.99), CARE (n° 5.f.114) et PR
// (n° 5.f.127). Seize noms restaient non exercés sur 209 :
//
//   · les États membres de la barre régionale — en retenir un, vider le choix ;
//   · le partage d'une transmission validée — le formulaire, l'envoi, le
//     rappel d'un État — et sa consultation depuis « Communication », lettre
//     dépliée comprise ;
//   · « Mes Utilisateurs », en vue Prestataire — la recherche, la fenêtre d'un
//     compte, l'enregistrement, l'œil et sa preuve d'identité, la
//     réinitialisation, la bascule active/inactive ;
//   · les deux actions de la barre du socle : l'instance regardée et le renvoi
//     vers la gestion des droits.
//
// La suite d'origine est à 6 527 lignes, sur son propre montage ; ces rondes
// vivent ici, sur le socle commun des suites de module.
//
// ── Ce que le jeu de référence offre, et ce qui est bâti ──
//
// Rien : RAMP n'a pas de données dans les fixtures. La ronde du partage bâtit
// sa fiche par l'API — créée, soumise, validée, une lettre partie par le sas
// de messagerie du socle —, puis mène l'écran. Les gestes, eux, sont des
// **clics** : le relevé crédite le gestionnaire posé sur l'élément, non la
// fonction qu'il nomme.
const { verifier } = require('./harness');
const { surModule, MOT_DE_PASSE } = require('./module-socle');

const RAMP = { module: 'ramp', contenu: 'ramp-content', largeur: 1440 };
const API = '/api/m/ramp';

module.exports = async function rampGestesSmoke(port) {
  return surModule({
    port,
    ecran: RAMP,
    nom: 'RAMP (gestes)',
    titre: 'RAMP : les États membres, le partage d’une transmission, les comptes de l’organisme, la barre',
    refus: [
      {
        code: 403, methode: 'POST', chemin: /\/mes-utilisateurs\/[^/]+\/reveal-password$/,
        pourquoi: 'lire un mot de passe temporaire exige que le demandeur prouve son'
          + ' identité : la ronde présente d’abord un mauvais mot de passe, que le'
          + ' serveur refuse.',
      },
    ],
    rondes: async ({ page, jalon }) => {
      const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
      const appel = (chemin, opt) => page.evaluate(async (c, o) => {
        const r = await fetch(c, {
          credentials: 'same-origin',
          ...(o || {}),
          headers: { 'Content-Type': 'application/json', 'X-OASIS-Request': '1', ...((o || {}).headers || {}) },
        });
        let corps = null; try { corps = await r.json(); } catch { /* vide */ }
        return { statut: r.status, corps };
      }, chemin, opt || null);
      const monte = async () => {
        await page.waitForSelector('.nav-btn[data-page]', { timeout: 25000 }).catch(() => {});
        await page.waitForFunction(() => {
          const el = document.getElementById('ramp-content');
          return el && el.textContent.trim().length > 150;
        }, { timeout: 25000 }).catch(() => {});
        await attendre(1500);
      };
      await attendre(1500);

      // ══════════════════════════════════════════════════════════════════
      //  1. Les États membres de la barre régionale
      // ══════════════════════════════════════════════════════════════════
      //
      // La barre n'existe qu'en vue régionale — le super-administrateur qui ne
      // tient le poste d'aucune AAC. Retenir un État filtre ; le bouton de
      // remise vide le choix et disparaît avec lui.
      jalon('RAMP : États membres');
      // Le harnais regarde le Bénin : la vue régionale est l'option vide de la
      // liste des instances. La ronde y passe, puis rend l'instance d'origine.
      const SELECT_INST = '.oasis-module-actions select[title="Instance regardée"]';
      const versInstance = async (valeur) => {
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {}),
          page.evaluate((sel, v) => {
            const s = document.querySelector(sel);
            if (!s) return;
            s.value = v;
            s.dispatchEvent(new Event('change', { bubbles: true }));
          }, SELECT_INST, valeur),
        ]);
        await monte();
      };
      const instOrigine = ((await appel(`${API}/instance`)).corps || {}).courante || '';
      if (instOrigine) await versInstance('');
      const pays = await page.evaluate(async () => {
        const a = (ms) => new Promise((r) => setTimeout(r, ms));
        const o = {};
        o.regionale = typeof window.rampVueRegionale === 'function' ? window.rampVueRegionale() : null;
        document.querySelector('.nav-btn[data-page="etats"]')?.click();
        await a(2500);
        const boutons = [...document.querySelectorAll('.ramp-pays-btn')];
        o.boutons = boutons.length;
        o.remiseAvant = !!document.querySelector('[onclick^="rampViderPaysUemoa"]');
        const premier = boutons[0];
        o.choisi = premier ? premier.textContent.trim() : null;
        premier?.click();
        await a(1200);
        o.retenus = [...((window.RAMP_STATE || {}).filtres || {}).paysUemoa || []];
        o.actif = !!document.querySelector('.ramp-pays-btn.actif[aria-pressed="true"]');
        document.querySelector('[onclick^="rampViderPaysUemoa"]')?.click();
        await a(1200);
        o.apresRemise = [...((window.RAMP_STATE || {}).filtres || {}).paysUemoa || []];
        o.remiseApres = !!document.querySelector('[onclick^="rampViderPaysUemoa"]');
        o.actifApres = !!document.querySelector('.ramp-pays-btn.actif');
        return o;
      });
      if (instOrigine) await versInstance(instOrigine);
      if ((((await appel(`${API}/instance`)).corps || {}).courante || '') !== instOrigine) {
        await appel(`${API}/instance`, { method: 'PUT', body: JSON.stringify({ instance: instOrigine }) });
        await page.reload({ waitUntil: 'networkidle2' });
        await monte();
      }
      verifier('en vue régionale, la barre offre les États membres ; en retenir un le marque et filtre',
        pays.regionale === true && pays.boutons >= 8 && pays.remiseAvant === false
        && pays.retenus.length === 1 && pays.retenus[0] === pays.choisi && pays.actif === true,
        JSON.stringify(pays));
      verifier('la remise vide le choix des États, et son bouton part avec lui',
        pays.apresRemise.length === 0 && pays.remiseApres === false && pays.actifApres === false,
        JSON.stringify(pays));

      // ══════════════════════════════════════════════════════════════════
      //  2. Une transmission validée, bâtie par l'API
      // ══════════════════════════════════════════════════════════════════
      jalon('RAMP : fiche à partager');
      const ctx = (await appel(`${API}/poi/contexte`)).corps || {};
      const listePays = ((await appel(`${API}/pays`)).corps || {}).pays || [];
      const uemoa = listePays.filter((p) => p.uemoa).map((p) => p.nom);
      const ici = ctx.etat_impose || uemoa[0];
      const exploitant = ((ctx.exploitants || [])[0] || {});
      const nomExploitant = exploitant.nom || exploitant.libelle || exploitant;
      const item = ((ctx.items || [])[0] || {}).code;
      const fiche = await appel(`${API}/poi`, {
        method: 'POST',
        body: JSON.stringify({
          entete: {
            date: '2026-09-18', etat_inspection: ici, place: 'Ronde des gestes',
            exploitant: nomExploitant, aeronef: 'B738', immatriculation: 'TT-RGS',
            vol_depuis: 'RG001', type_inspection: 'SAFA',
          },
          items: { [item]: { controle: true, remarque: 'RAS' } },
          classe_action: '0', inspecteurs: 'RONDE',
        }),
      });
      const poiId = (fiche.corps || {}).id;
      const soumise = poiId ? await appel(`${API}/poi/${poiId}/soumettre`, { method: 'POST', body: '{}' }) : {};
      const validee = poiId ? await appel(`${API}/poi/${poiId}/valider`, { method: 'POST', body: '{}' }) : {};
      const lettre = poiId ? await appel(`${API}/poi/${poiId}/communiquer`, {
        method: 'POST',
        body: JSON.stringify({
          cible: 'autorite', destinataire: 'aac@ronde.test',
          objet: 'Transmission de la ronde', message: 'Corps de la lettre de la ronde.',
        }),
      }) : {};
      const bati = {
        ici, exploitant: nomExploitant, item, fiche: fiche.statut, soumise: soumise.statut,
        validee: validee.statut, lettre: lettre.statut, envoye: (lettre.corps || {}).envoye,
      };
      verifier('la ronde bâtit une transmission validée dont la lettre est partie',
        fiche.statut === 201 && soumise.statut === 200 && validee.statut === 201
        && lettre.statut === 200 && bati.envoye === true,
        JSON.stringify({ ...bati, erreur: (lettre.corps || {}).erreur || (validee.corps || {}).error }));

      // ══════════════════════════════════════════════════════════════════
      //  3. Le partage : le formulaire, l'envoi, le rappel d'un État
      // ══════════════════════════════════════════════════════════════════
      //
      // Le formulaire refuse un envoi sans destinataire **avant tout appel** ;
      // l'envoi à deux États en fait un partage ; rouvert, le formulaire le
      // rappelle sous les destinataires, et le rappel d'un État le lui retire.
      jalon('RAMP : partage d’une transmission');
      const autres = uemoa.filter((n) => n !== ici).slice(0, 2);
      const partage = await page.evaluate(async (id, etats) => {
        const a = (ms) => new Promise((r) => setTimeout(r, ms));
        const o = {};
        const vrai = window.fetch;
        let envois = 0;
        window.fetch = (u, opt) => {
          if (/\/partager$/.test(String(u)) && ((opt || {}).method || 'GET') === 'POST') envois += 1;
          return vrai(u, opt);
        };
        try {
          document.querySelector('.nav-btn[data-page="etats"]')?.click();
          await a(1500);
          document.querySelector('.ramp-btn-traiter[onclick^="rampNavigateTo"]')?.click();
          const cle = JSON.stringify(id);
          const ligneDeLaFiche = () => [...document.querySelectorAll('#rampPoiZone tr.ramp-depliant')]
            .find((tr) => (tr.getAttribute('onclick') || '').includes(cle));
          for (let i = 0; i < 40 && !ligneDeLaFiche(); i += 1) await a(250);
          const oeilFiche = (ligneDeLaFiche() || { querySelector: () => null })
            .querySelector('.ramp-cell-actions [onclick*="rampOuvrirPoi"]');
          o.ligne = !!oeilFiche;
          oeilFiche?.click();
          for (let i = 0; i < 20 && !document.querySelector('[onclick^="rampPoiOuvrirPartage"]'); i += 1) await a(250);
          const bouton = document.querySelector('[onclick^="rampPoiOuvrirPartage"]');
          o.bouton = !!bouton && !bouton.disabled;
          bouton?.click();
          // Les États se demandent à l'ouverture, et la fenêtre se redessine
          // à leur arrivée.
          for (let i = 0; i < 20 && !document.querySelector('.ramp-partage-etat'); i += 1) await a(250);
          o.etatsOfferts = document.querySelectorAll('.ramp-partage-etat').length;
          o.lettreCochee = !!(document.getElementById('rampPartage_autorite') || {}).checked;
          document.querySelector('[onclick^="rampPoiPartager"]')?.click();
          await a(800);
          o.refusSansEtat = (document.getElementById('rampPartageErreur') || {}).textContent || '';
          o.envoisApresRefus = envois;
          [...document.querySelectorAll('.ramp-partage-etat')]
            .forEach((c) => { c.checked = etats.includes(c.value); });
          document.querySelector('[onclick^="rampPoiPartager"]')?.click();
          await a(2200);
          o.envois = envois;
          o.fenetreFermee = !document.querySelector('.ramp-partage-etat');
          // Rouvert, le formulaire rappelle ce qui est parti.
          document.querySelector('[onclick^="rampPoiOuvrirPartage"]')?.click();
          for (let i = 0; i < 20 && !document.querySelector('[onclick^="rampPoiRappelerPartage"]'); i += 1) await a(250);
          const rappels = [...document.querySelectorAll('[onclick^="rampPoiRappelerPartage"]')];
          o.rappelsAvant = rappels.length;
          o.rappele = rappels[0] ? JSON.parse((/,\s*("(?:[^"\\]|\\.)*")\s*\)\s*$/.exec(rappels[0].getAttribute('onclick')) || [0, 'null'])[1]) : null;
          rappels[0]?.click();
          for (let i = 0; i < 20
            && document.querySelectorAll('[onclick^="rampPoiRappelerPartage"]').length === o.rappelsAvant; i += 1) {
            await a(250);
          }
          await a(600);
          o.rappelsApres = document.querySelectorAll('[onclick^="rampPoiRappelerPartage"]').length;
          window.rampFermerModal?.();
          window.rampFermerSlider?.();
          await a(600);
        } finally { window.fetch = vrai; }
        return o;
      }, poiId, autres);
      const faits = (((await appel(`${API}/poi/${poiId}/partages`)).corps || {}).partages || []);
      const etatsRestants = faits.flatMap((p) => p.etats || []);
      verifier('le partage refuse un envoi sans État avant tout appel, puis part vers deux États',
        partage.ligne === true && partage.bouton === true && partage.etatsOfferts >= 2 && partage.lettreCochee === true
        && partage.refusSansEtat.length > 0 && partage.envoisApresRefus === 0
        && partage.envois === 1 && partage.fenetreFermee === true,
        JSON.stringify({ ...partage, autres }));
      verifier('rouvert, le formulaire rappelle les deux envois ; le rappel d’un État le lui retire',
        partage.rappelsAvant === 2 && autres.includes(partage.rappele) && partage.rappelsApres === 1
        && etatsRestants.length === 1 && !etatsRestants.includes(partage.rappele),
        JSON.stringify({ rappels: [partage.rappelsAvant, partage.rappelsApres], rappele: partage.rappele,
          restants: etatsRestants }));

      // ══════════════════════════════════════════════════════════════════
      //  4. La consultation, depuis « Communication »
      // ══════════════════════════════════════════════════════════════════
      jalon('RAMP : consultation d’un partage');
      const consult = await page.evaluate(async () => {
        const a = (ms) => new Promise((r) => setTimeout(r, ms));
        const o = {};
        document.querySelector('.nav-btn[data-page="partages"]')?.click();
        await a(2200);
        // `_rArg` écrit son argument en JSON : `rampComOnglet("partages")`.
        document.querySelector('[onclick^="rampComOnglet(\\"partages\\""]')?.click();
        for (let i = 0; i < 20 && !document.querySelector('[onclick^="rampComOuvrirPartage"]'); i += 1) await a(250);
        const oeil = document.querySelector('[onclick^="rampComOuvrirPartage"]');
        o.oeil = !!oeil;
        oeil?.click();
        for (let i = 0; i < 20 && !document.querySelector('[onclick^="rampComBasculerLettre"]'); i += 1) await a(250);
        const tete = document.querySelector('[onclick^="rampComBasculerLettre"]');
        o.volet = !!document.querySelector('.ramp-slider-titre');
        o.ouvertAvant = tete ? tete.getAttribute('aria-expanded') : null;
        o.corpsAvant = !!document.querySelector('.ramp-poi-lettre-figee');
        tete?.click();
        await a(800);
        o.ouvertApres = (document.querySelector('[onclick^="rampComBasculerLettre"]') || {}).getAttribute?.('aria-expanded') || null;
        o.lettre = (document.querySelector('.ramp-poi-lettre-figee') || {}).textContent || '';
        document.querySelector('[onclick^="rampComBasculerLettre"]')?.click();
        await a(800);
        o.corpsApres = !!document.querySelector('.ramp-poi-lettre-figee');
        window.rampFermerSlider?.();
        await a(600);
        return o;
      });
      verifier('« Communication » liste le partage ; l’œil ouvre son volet en lecture seule',
        consult.oeil === true && consult.volet === true,
        JSON.stringify(consult));
      verifier('la lettre partie se déplie avec son texte figé, et se replie au même geste',
        consult.ouvertAvant === 'false' && consult.corpsAvant === false && consult.ouvertApres === 'true'
        && /Corps de la lettre de la ronde/.test(consult.lettre) && consult.corpsApres === false,
        JSON.stringify(consult));
      // Le dernier État se retire par la route : la ronde laisse le bac comme elle l'a trouvé.
      for (const pa of faits) {
        for (const etat of pa.etats || []) {
          /* eslint-disable no-await-in-loop */
          await appel(`${API}/partages/${pa.id}/rappeler`, { method: 'POST', body: JSON.stringify({ etat }) });
        }
      }

      // ══════════════════════════════════════════════════════════════════
      //  5. La barre du socle : l'instance regardée
      // ══════════════════════════════════════════════════════════════════
      //
      // La discipline de SURV, PLAN, CARE et PR : reprendre l'instance déjà
      // regardée ne fait rien ; une autre est retenue et le module se recharge
      // sur elle ; le même geste ramène l'origine.
      jalon('RAMP : instance regardée');
      const SELECT = '.oasis-module-actions select[title="Instance regardée"]';
      const lireInstance = async () => ((await appel(`${API}/instance`)).corps || {});
      const liste = () => page.evaluate((sel) => {
        const s = document.querySelector(sel);
        return s ? { valeur: s.value, options: [...s.options].map((o) => o.value) } : null;
      }, SELECT);
      const choisir = async (valeur) => {
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {}),
          page.evaluate((sel, v) => {
            const s = document.querySelector(sel);
            if (!s) return;
            s.value = v;
            s.dispatchEvent(new Event('change', { bubbles: true }));
          }, SELECT, valeur),
        ]);
        await monte();
      };
      const avant = await lireInstance();
      const l0 = await liste();
      const inst = { disponible: avant.disponible === true, liste: !!l0, origine: avant.courante || '' };
      const autre = l0 && l0.options.find((v) => v !== inst.origine);
      inst.autre = autre === undefined ? null : autre;
      try {
        if (l0 && inst.autre !== null) {
          inst.sansEffet = await page.evaluate(async (sel, v) => {
            let ecritures = 0;
            const vrai = window.fetch;
            window.fetch = (u, o) => {
              if (/\/instance$/.test(String(u)) && ((o || {}).method || 'GET') === 'PUT') ecritures += 1;
              return vrai(u, o);
            };
            window.__marqueRamp = true;
            try {
              const s = document.querySelector(sel);
              s.value = v;
              s.dispatchEvent(new Event('change', { bubbles: true }));
              await new Promise((ok) => setTimeout(ok, 1500));
            } finally { window.fetch = vrai; }
            return { ecritures, resteLa: window.__marqueRamp === true };
          }, SELECT, inst.origine).catch(async () => { await monte(); return { rechargee: true }; });
          await choisir(inst.autre);
          inst.retenue = (await lireInstance()).courante || '';
          inst.listeApres = (await liste() || {}).valeur;
          inst.recharge = await page.evaluate(() => window.__marqueRamp !== true);
          await choisir(inst.origine);
          inst.revenue = (await lireInstance()).courante || '';
          inst.listeRevenue = (await liste() || {}).valeur;
        }
      } finally {
        if (((await lireInstance()).courante || '') !== inst.origine) {
          await appel(`${API}/instance`, { method: 'PUT', body: JSON.stringify({ instance: inst.origine }) });
          inst.retabliParLaRoute = true;
          await page.reload({ waitUntil: 'networkidle2' });
          await monte();
        }
      }
      verifier('reprendre l’instance déjà regardée ne fait rien : ni écriture, ni rechargement',
        inst.disponible && inst.liste && inst.autre !== null && !!inst.sansEffet
        && inst.sansEffet.ecritures === 0 && inst.sansEffet.resteLa === true,
        JSON.stringify(inst));
      verifier('une autre instance est retenue, le module rechargé sur elle, et le même geste ramène l’origine',
        inst.autre !== null && inst.retenue === inst.autre && inst.listeApres === inst.autre
        && inst.recharge === true && inst.revenue === inst.origine
        && inst.listeRevenue === inst.origine && !inst.retabliParLaRoute,
        JSON.stringify(inst));

      // ══════════════════════════════════════════════════════════════════
      //  6. La barre du socle : le renvoi vers la gestion des droits
      // ══════════════════════════════════════════════════════════════════
      jalon('RAMP : gestion des droits');
      const BOUTON_DROITS = '.oasis-module-actions button[title="Gestion des Droits"]';
      const dr = {};
      dr.bouton = await page.evaluate((sel) => !!document.querySelector(sel), BOUTON_DROITS);
      if (dr.bouton) {
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {}),
          page.evaluate((sel) => document.querySelector(sel).click(), BOUTON_DROITS),
        ]);
        await page.waitForFunction(() => {
          const el = document.getElementById('app');
          return el && !el.querySelector('[data-oasis-loader]') && el.textContent.trim().length > 100;
        }, { timeout: 20000 }).catch(() => {});
        await attendre(1200);
        Object.assign(dr, await page.evaluate(() => ({
          chemin: location.pathname + location.search,
          module: window.DR_MODULE,
          rendu: (document.getElementById('app')?.textContent || '').trim().length,
          retour: !!document.querySelector('.oasis-module-actions button[title="Retour au module"]'),
        })));
        if (dr.retour) {
          await Promise.all([
            page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {}),
            page.evaluate(() => document
              .querySelector('.oasis-module-actions button[title="Retour au module"]').click()),
          ]);
          await monte();
          Object.assign(dr, await page.evaluate(() => ({
            revenu: location.pathname,
            barreDebout: !!document.querySelector('.nav-btn[data-page]'),
          })));
        }
      }
      verifier('« Gestion des Droits » mène à l’écran des droits, réglé sur le module RAMP, qui se rend',
        dr.bouton === true && dr.chemin === '/modules/droits/index.html?module=RAMP'
        && dr.module === 'RAMP' && dr.rendu > 100,
        JSON.stringify(dr));
      verifier('l’écran des droits ramène au module par « Retour au module »',
        dr.retour === true && dr.revenu === '/modules/ramp/index.html' && dr.barreDebout === true,
        JSON.stringify(dr));

      // ══════════════════════════════════════════════════════════════════
      //  7. « Mes Utilisateurs », en vue Prestataire
      // ══════════════════════════════════════════════════════════════════
      //
      // L'écran n'existe que dans cette vue, pour qui l'organisme a confié les
      // comptes ; le super-administrateur sans droits réglés les tient tous.
      // La vue est **persistée chez le serveur** : le retour en vue AAC est
      // dans un `finally`, faute de quoi la campagne suivante hériterait d'un
      // compte qui ne voit plus que quatre pages.
      jalon('RAMP : vue Prestataire');
      const COMPTE = 'ronde.ramp@test.int';
      const basculer = async (motif) => {
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {}),
          page.evaluate((m) => {
            [...document.querySelectorAll('.oasis-module-actions button')]
              .find((b) => new RegExp(m, 'i').test(b.title || ''))?.click();
          }, motif),
        ]);
        await monte();
      };
      let comptes = {};
      let vueRetour = null;
      try {
        await basculer('prestataire');
        jalon('RAMP : comptes de l’organisme');
        comptes = await page.evaluate(async (ctx2) => {
          const a = (ms) => new Promise((r) => setTimeout(r, ms));
          const poser = (id, v) => {
            const e = document.getElementById(id);
            if (!e) return false;
            e.value = v;
            e.dispatchEvent(new Event('input', { bubbles: true }));
            e.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          };
          const lignes = () => [...document.querySelectorAll('[data-corps="mes-users"] tr')];
          const ligneDe = (ref) => lignes().find((l) => l.textContent.includes(ref)) || null;
          const r = {};
          r.vue = ((window.RAMP_STATE || {}).vue || {}).vue;
          r.menu = !!document.querySelector('.nav-btn[data-page="utilisateurs"]');
          document.querySelector('.nav-btn[data-page="utilisateurs"]')?.click();
          for (let i = 0; i < 24 && !document.querySelector('[data-corps="mes-users"]'); i += 1) await a(250);
          await a(1500);
          r.lignesAvant = lignes().length;

          // ── 1. la recherche : elle filtre, et elle rend ──
          const champ = document.querySelector('[oninput^="rampChercherUtilisateur"]');
          if (champ) {
            champ.value = 'aucun-compte-ne-porte-ceci';
            champ.dispatchEvent(new Event('input', { bubbles: true }));
            await a(500);
          }
          r.filtreVide = lignes().length;
          r.filtreDit = (lignes()[0] || {}).textContent?.trim().slice(0, 40) || '';
          if (champ) {
            champ.value = '';
            champ.dispatchEvent(new Event('input', { bubbles: true }));
            await a(500);
          }
          r.filtreRendu = lignes().length;

          // ── 2. un compte ouvert par la fenêtre : un courriel faux, puis le bon ──
          document.querySelector('.ramp-page-header [onclick^="rampOuvrirUtilisateur"]')?.click();
          await a(800);
          r.fenetreNeuve = ['rampUserEmail', 'rampUserNom', 'rampUserPrenom', 'rampUserRole', 'rampUserActif']
            .every((i) => !!document.getElementById(i));
          r.droitsOfferts = document.querySelectorAll('.ramp-user-droit').length;
          poser('rampUserEmail', 'pas-un-courriel');
          document.querySelector('[onclick^="rampEnregistrerUtilisateur"]')?.click();
          await a(600);
          r.refusCourriel = (document.getElementById('rampUserErreur') || {}).textContent || '';
          poser('rampUserEmail', ctx2.compte);
          poser('rampUserNom', 'Ronde');
          poser('rampUserPrenom', 'RAMP');
          [...document.querySelectorAll('.ramp-user-droit')].forEach((c) => { c.checked = c.value === 'ecarts'; });
          document.querySelector('[onclick^="rampEnregistrerUtilisateur"]')?.click();
          for (let i = 0; i < 24 && !ligneDe(ctx2.compte); i += 1) await a(250);
          await a(600);
          r.fenetreFermee = !document.getElementById('rampUserEmail');
          r.lignesApres = lignes().length;
          const ligne = ligneDe(ctx2.compte);
          r.ligne = ligne ? ligne.textContent.replace(/\s+/g, ' ').trim() : null;
          if (!ligne) return r;
          r.boutons = [...ligne.querySelectorAll('[onclick]')]
            .map((b) => (/^\s*([A-Za-z_$][\w$]*)/.exec(b.getAttribute('onclick')) || [])[1]);
          const id = JSON.parse((/rampOuvrirUtilisateur\(\s*("(?:[^"\\]|\\.)*")\s*\)/
            .exec((ligne.querySelector('[onclick^="rampOuvrirUtilisateur"]') || { getAttribute: () => '' })
              .getAttribute('onclick') || '') || [0, 'null'])[1]);
          r.id = id || null;

          // ── 3. l'œil : un mauvais mot de passe, puis le bon ──
          const oeil = ligne.querySelector('[onclick^="rampRevelerMotDePasse"]');
          r.oeil = !!oeil;
          if (oeil) {
            oeil.click();
            await a(700);
            poser('rampUserMdpConfirm', 'ce-n-est-pas-le-bon');
            document.querySelector('[onclick^="rampVoirMotDePasse"]')?.click();
            await a(1500);
            r.refusGardeLaFenetre = !!document.getElementById('rampUserMdpConfirm');
            r.refusDit = (document.getElementById('rampUserErreur') || {}).textContent || '';
            poser('rampUserMdpConfirm', ctx2.motDePasse);
            document.querySelector('[onclick^="rampVoirMotDePasse"]')?.click();
            await a(1800);
            const clair = document.getElementById(`rampPwClair-${id}`);
            const masque = document.getElementById(`rampPwMasque-${id}`);
            r.revele = clair && masque
              ? { affiche: clair.style.display, masque: masque.style.display, longueur: (clair.textContent || '').length }
              : null;
          }

          // ── 4. la fenêtre se rouvre garnie, et l'édition part ──
          (ligneDe(ctx2.compte) || { querySelector: () => null })
            .querySelector('[onclick^="rampOuvrirUtilisateur"]')?.click();
          await a(800);
          r.rouvertGarnie = (document.getElementById('rampUserEmail') || {}).value === ctx2.compte
            && (document.getElementById('rampUserNom') || {}).value === 'Ronde';
          r.droitsCoches = [...document.querySelectorAll('.ramp-user-droit:checked')].map((c) => c.value);
          poser('rampUserPrenom', 'Renommee');
          [...document.querySelectorAll('.ramp-user-droit')].forEach((c) => {
            c.checked = ['ecarts', 'pac'].includes(c.value);
          });
          document.querySelector('[onclick^="rampEnregistrerUtilisateur"]')?.click();
          for (let i = 0; i < 24 && !/Renommee/.test((ligneDe(ctx2.compte) || {}).textContent || ''); i += 1) await a(250);
          r.apresEdition = (ligneDe(ctx2.compte) || {}).textContent?.replace(/\s+/g, ' ').trim() || null;

          // ── 5. la bascule : on désactive, on ne supprime pas ──
          const bascule = (ligneDe(ctx2.compte) || { querySelector: () => null })
            .querySelector('[onclick^="rampBasculerCompte"]');
          r.bascule = bascule ? bascule.getAttribute('onclick') : null;
          bascule?.click();
          for (let i = 0; i < 24 && !/opacity/.test((ligneDe(ctx2.compte) || {}).getAttribute?.('style') || ''); i += 1) {
            await a(250);
          }
          r.inactive = (ligneDe(ctx2.compte) || {}).getAttribute?.('style') || null;
          r.lignesApresBascule = lignes().length;

          // ── 6. la réinitialisation, confirmée ──
          const reinit = (ligneDe(ctx2.compte) || { querySelector: () => null })
            .querySelector('[onclick^="rampReinitialiserMotDePasse"]');
          r.reinit = !!reinit;
          if (reinit) {
            reinit.click();
            await a(800);
            const question = document.querySelector('.oasis-confirm-fond');
            r.question = question
              ? (question.querySelector('.oasis-confirm-message') || {}).textContent || '' : null;
            document.querySelector('.oasis-confirm-oui')?.click();
            await a(1500);
            r.annonce = (document.querySelector('.oasis-toast-message') || {}).textContent || '';
            await a(1500);
          }
          return r;
        }, { compte: COMPTE, motDePasse: MOT_DE_PASSE });
      } finally {
        await basculer('\\bAAC\\b|autorit');
        vueRetour = await page.evaluate(() => ((window.RAMP_STATE || {}).vue || {}).vue);
      }
      verifier('la vue Prestataire offre « Mes Utilisateurs », et la recherche filtre puis rend',
        comptes.vue === 'prestataire' && comptes.menu === true
        && comptes.filtreVide === 1 && comptes.filtreDit.length > 0
        && comptes.filtreRendu === comptes.lignesAvant,
        JSON.stringify({ vue: comptes.vue, menu: comptes.menu, avant: comptes.lignesAvant,
          vide: comptes.filtreVide, dit: comptes.filtreDit, rendu: comptes.filtreRendu }));
      verifier('la fenêtre refuse un courriel faux, puis ouvre le compte avec un seul droit',
        comptes.fenetreNeuve === true && comptes.droitsOfferts === 5 && comptes.refusCourriel.length > 0
        && comptes.fenetreFermee === true && /RAMP Ronde/.test(comptes.ligne || '') && /1 sur 5/.test(comptes.ligne || '')
        && ['rampRevelerMotDePasse', 'rampOuvrirUtilisateur', 'rampReinitialiserMotDePasse', 'rampBasculerCompte']
          .every((g) => (comptes.boutons || []).includes(g)),
        JSON.stringify({ fenetre: comptes.fenetreNeuve, droits: comptes.droitsOfferts, refus: comptes.refusCourriel,
          ferme: comptes.fenetreFermee, ligne: comptes.ligne, boutons: comptes.boutons }));
      verifier('l’œil refuse un mauvais mot de passe, et rend le mot de passe temporaire avec le bon',
        comptes.oeil === true && comptes.refusGardeLaFenetre === true && comptes.refusDit.length > 0
        && !!comptes.revele && comptes.revele.affiche === 'inline'
        && comptes.revele.masque === 'none' && comptes.revele.longueur >= 8,
        JSON.stringify({ oeil: comptes.oeil, refus: comptes.refusGardeLaFenetre, dit: comptes.refusDit,
          revele: comptes.revele }));
      verifier('la fenêtre se rouvre garnie, et l’édition part : le prénom et les droits suivent',
        comptes.rouvertGarnie === true && JSON.stringify(comptes.droitsCoches) === JSON.stringify(['ecarts'])
        && /Renommee Ronde/.test(comptes.apresEdition || '') && /2 sur 5/.test(comptes.apresEdition || ''),
        JSON.stringify({ garnie: comptes.rouvertGarnie, coches: comptes.droitsCoches, apres: comptes.apresEdition }));
      verifier('le compte se désactive au lieu de disparaître, et la réinitialisation confirmée annonce le mot de passe',
        /false\)$/.test(comptes.bascule || '') && /opacity/.test(comptes.inactive || '')
        && comptes.lignesApresBascule === comptes.lignesApres
        && comptes.reinit === true && !!comptes.question && /:\s*\S{8,}/.test(comptes.annonce || ''),
        JSON.stringify({ bascule: comptes.bascule, inactive: comptes.inactive,
          lignes: [comptes.lignesApres, comptes.lignesApresBascule], question: comptes.question,
          annonce: (comptes.annonce || '').slice(0, 20) }));
      verifier('le retour en vue AAC est fait : la campagne suivante retrouve le module entier',
        vueRetour === 'aac', String(vueRetour));
    },
  });
};
