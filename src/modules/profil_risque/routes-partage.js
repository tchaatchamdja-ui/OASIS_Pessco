// Module « Profils de Risque » — données partagées du portail, bibliothèque
// documentaire, contexte et collections du module (CRUD générique).
const moduleRights = require('../../module_rights');
const { asynchrone } = require('../../route');
const instances = require('../../instances');
const db = require('./store');
const D = require('./domaine');
const { enregistrement } = require('../../valider');
const { introuvable, inconnu, requis, tropVolumineux, reserve } = require('../../erreurs');
const telechargement = require('../../telechargement');

// Collections du module servies par le CRUD générique.
const CRUD = {
  'indicateurs-conf': 'indicateurs_conf',
  'indicateurs-perf': 'indicateurs_perf',
  'indicateurs-complex': 'indicateurs_complex',
  evaluations: 'evaluations',
  plans: 'plans',
  'eval-reunions': 'eval_reunions',
  'eval-reunions-prest': 'eval_reunions_prest',
};

// Ce qui appartient à une AAC : la notation d'un organisme, ses plans de
// vérification et les comptes rendus des réunions qui l'ont arrêtée. Le barème
// — indicateurs et indices — reste commun : c'est la règle du calcul, non son
// résultat, et l'écrire pour un État l'écrirait pour tous.
const COLLECTIONS_INSTANCE = ['evaluations', 'plans', 'eval_reunions', 'eval_reunions_prest'];

module.exports = function register(app, deps, M) {
  const { requireAuth, auth, loadConfig, audit } = deps;

  // ── Instance regardée ──
  // Chaque AAC tient son instance ; les évaluations qu'elle a conduites ne sont
  // servies qu'à elle. Le super-administrateur régional prend en barre
  // supérieure le poste d'une autre, ou les regarde toutes — la vue régionale,
  // où l'instance retenue est vide et rien n'est écarté.
  const instanceCourante = (req) => instances.courante(req.user, loadConfig);
  const parInstance = (req, rangs) => instances.filtrer(rangs, instanceCourante(req), loadConfig);

  // Gardes du module. Les nomenclatures du portail (domaines, secteurs,
  // sous-activités, prestataires) restent ouvertes : elles décrivent
  // l'organisation du pays, sont servies aux fronts des autres modules, et ne
  // disent rien de la surveillance. Tout le reste — notes, évaluations,
  // barèmes, bibliothèque — appartient à l'Autorité.
  const lecture = (req, res, next) => (D.peutLire(req) ? next() : D.refus(res));
  const contribuer = (req, res, next) => (D.peut(req, 'CONTRIBUTEUR') ? next() : D.refus(res));
  const gerer = (req, res, next) => (D.peut(req, 'GESTIONNAIRE') ? next() : D.refus(res));

  // ── Données partagées attendues par le front PESSCO ──
  // Taxinomie commune, mais chaque élément peut n'être offert qu'à certaines
  // instances : ce qui n'est pas offert ici n'apparaît dans aucun filtre.
  app.get('/api/domaines', requireAuth,
    (req, res) => res.json(instances.visibles(D.sharedDomaines(), 'domaines', req.user, loadConfig)));
  app.get('/api/secteurs', requireAuth,
    (req, res) => res.json(instances.visibles(D.sharedSecteurs(), 'secteurs', req.user, loadConfig)));
  app.get('/api/sous-activites', requireAuth,
    (req, res) => res.json(instances.visibles(D.sharedSousActivites(), 'sous_activites', req.user, loadConfig)));
  // Les organismes appartiennent à l'AAC qui les surveille : la liste suit
  // l'instance regardée, à la différence de la taxinomie au-dessus.
  app.get('/api/prestataires', requireAuth, (req, res) => res.json(
    parInstance(req, D.sharedPrestataires())));
  app.get('/api/indices', requireAuth, lecture,
    asynchrone(async (req, res) => res.json(await D.sharedIndices())));

  // Les indices commandent le calcul de tous les profils de risque : les
  // réécrire, c'est refaire le barème de la surveillance. Réservé au
  // Gestionnaire — la route n'opposait jusqu'ici aucun refus.
  // ── Elle attendait un tableau, l'écran envoyait un objet ──
  //
  // Le corps n'étant ni un tableau ni `{ indices: [...] }`, la route retombait
  // sur `d.indices` — c'est-à-dire **ne changeait rien** — et répondait
  // `{ ok: true }`. L'écran affichait « OK » sur une saisie perdue, et le barème
  // de la surveillance restait aux valeurs repliées dans le code. Corrigé le
  // 5 novembre 2026 sur décision de la maîtrise d'ouvrage : le modèle de
  // l'écran fait loi, puisque c'est lui que le calcul lit (n° 5.f.69).
  //
  // Les bornes sont ici et non dans l'écran : un seuil hors de [0,1] n'a pas de
  // sens, et un seuil haut sous le seuil bas renverserait le barème sans qu'une
  // ligne du calcul ne s'en plaigne.
  app.put('/api/indices', requireAuth, gerer, asynchrone(async (req, res) => {
    const corps = req.body || {};
    const seuils = {};
    for (const cle of db.SEUILS) {
      if (corps[cle] === '' || corps[cle] === null || corps[cle] === undefined) {
        return requis(res, 'seuil');
      }
      const v = Number(corps[cle]);
      if (!Number.isFinite(v) || v < 0 || v > 1) {
        return inconnu(res, 'seuil', { champ: cle, attendu: ['0', '1'] });
      }
      seuils[cle] = v;
    }
    const paires = [['conf1', 'conf2'], ['perf1', 'perf2'], ['expo1', 'expo2']];
    const renverse = paires.find(([haut, bas]) => seuils[haut] <= seuils[bas]);
    if (renverse) {
      return inconnu(res, 'seuil', { champ: renverse[0], attendu: [String(seuils[renverse[1]])] });
    }
    let avant = null;
    await db.transformer((d) => {
      avant = d.indices;
      d.indices = seuils;
      return d;
    });
    // Le journal porte l'avant **et** l'après : refaire le barème de la
    // surveillance est un acte d'autorité, et « modifié » sans dire de quoi vers
    // quoi ne se relit pas. L'ancienne trace ne disait que `{ nb: 6 }`.
    await audit.log(req.user.username, 'PR_INDICES_MODIFIES', { avant, apres: seuils });
    res.json({ ok: true, indices: seuils });
  }));

  app.get('/api/aac', requireAuth, (req, res) => {
    const cfg = { aac: instances.aac(req.user, loadConfig) };
    res.json({ ...(cfg.aac || {}), logo_data: (cfg.aac && cfg.aac.logo) || '' });
  });

  // ── Bibliothèque documentaire ──
  // Le contenu est stocké en base64 dans l'enregistrement mais n'est jamais
  // renvoyé par la liste : seul /download le restitue.
  const MAX_DOC_BYTES = 3_500_000; // marge sous la limite express.json (5 Mo)
  const publicDoc = ({ contenu, ...d }) => ({ ...d, taille: d.taille || 0 });

  app.get('/api/documents', requireAuth, lecture,
    asynchrone(async (req, res) => res.json((await db.getColl('documents')).map(publicDoc))));

  app.post('/api/documents', requireAuth, contribuer, asynchrone(async (req, res) => {
    const { nom, type, mime, fileB64 } = req.body || {};
    if (!nom) return res.status(400).json({ error: 'nom_requis' });
    const contenu = String(fileB64 || '').split(',').pop();
    if (!contenu) return requis(res, 'fichier');
    // ── La taille du fichier, et non celle de son encodage ──
    //
    // `Math.round((contenu.length * 3) / 4)` rend la longueur du base64
    // **bourrée** : un base64 a toujours une longueur multiple de quatre, et le
    // bourrage (`=`, `==`) y compte. La taille rendue dépassait donc la vraie de
    // zéro à deux octets — mesuré le 5 novembre 2026 : 122 octets déposés,
    // 123 annoncés. Deux octets ne font pas un défaut d'exploitation, mais une
    // colonne qui s'appelle « Taille » doit dire la taille, et c'est le même
    // nombre que la borne des 3,5 Mo compare.
    const bourrage = contenu.endsWith('==') ? 2 : (contenu.endsWith('=') ? 1 : 0);
    const taille = Math.max(0, ((contenu.length / 4) * 3) - bourrage);
    if (taille > MAX_DOC_BYTES) return tropVolumineux(res, 3.5);
    const rec = await db.insert('documents', {
      nom, type: type || '', mime: mime || 'application/octet-stream', taille, contenu,
      date_upload: new Date().toISOString(), uploade_par: req.user.username,
    });
    await audit.log(req.user.username, 'PR_DOCUMENT_AJOUT', { id: rec.id, nom, taille });
    return res.json(publicDoc(rec));
  }));

  // ── L'en-tête qui mélangeait les deux formes ──
  //
  // `filename="${encodeURIComponent(nom)}"` est une **troisième** forme, qui
  // n'est ni l'une ni l'autre : le pour-cent-encodage n'a pas cours dans un
  // `filename` entre guillemets, de sorte qu'une pièce nommée « Rapport
  // d'audit » s'enregistrait sous « Rapport%20d%27audit ». Le socle rend les
  // deux formes que la RFC 6266 prévoit (`src/telechargement.js`).
  //
  // Et `pageDeRefus` : une vraie ancre mène ici, et le navigateur **affiche**
  // ce qu'il reçoit. Un `{"error":"introuvable"}` dans un onglet nu n'est pas
  // une réponse à un agent qui attendait un fichier.
  app.get('/api/documents/:id/download', telechargement.pageDeRefus, requireAuth, lecture,
    asynchrone(async (req, res) => {
      const doc = await db.get('documents', req.params.id);
      if (!doc || !doc.contenu) return introuvable(res, 'fichier');
      return telechargement.piece(res, {
        nom: doc.nom,
        type: doc.mime || 'application/octet-stream',
      }, Buffer.from(doc.contenu, 'base64'));
    }));

  // Retirer une pièce de la bibliothèque est définitif : réservé au
  // Gestionnaire. Toute session pouvait jusqu'ici vider la bibliothèque.
  app.delete('/api/documents/:id', requireAuth, gerer, asynchrone(async (req, res) => {
    const ok = await db.remove('documents', req.params.id);
    if (ok) await audit.log(req.user.username, 'PR_DOCUMENT_SUPPRIME', { id: req.params.id });
    res.json({ ok });
  }));

  // Utilisateur courant enrichi pour le module (rôle M1, domaines)
  app.get(`${M}/me`, requireAuth, (req, res) => {
    const u = auth.publicUser(req.user);
    res.json({
      ...u, role: D.roleM1(req.user), role_m1: `M1_${D.roleM1(req.user)}`,
      domaines: u.domaines || [], prenom: u.prenom || '', nom: u.nom || u.username,
    });
  });

  // ── Collections du module (CRUD générique) ──
  // Le périmètre d'un enregistrement est celui de son domaine et de son
  // secteur ; les collections qui n'en portent pas relèvent du privilège
  // général. Une évaluation lue, écrite ou supprimée reste dans les portées
  // du compte.
  const portee = (r) => ({ domaine_id: (r && r.domaine_id) || '', secteur_id: (r && r.secteur_id) || '' });

  Object.entries(CRUD).forEach(([route, coll]) => {
    app.get(`${M}/${route}`, requireAuth, lecture, asynchrone(async (req, res) => {
      let rows = (await db.getColl(coll)).filter((r) => D.peutLire(req, portee(r)));
      if (COLLECTIONS_INSTANCE.includes(coll)) rows = parInstance(req, rows);
      if (req.query.eval_id) rows = rows.filter((r) => r.eval_id === req.query.eval_id);
      if (req.query.prestataire_id) rows = rows.filter((r) => r.prestataire_id === req.query.prestataire_id);
      res.json(rows);
    }));

    app.get(`${M}/${route}/:id`, requireAuth, lecture, asynchrone(async (req, res) => {
      const r = await db.get(coll, req.params.id);
      if (!r) return res.status(404).json({ error: 'not_found' });
      return D.peutLire(req, portee(r)) ? res.json(r) : D.refus(res);
    }));

    // Ces collections n'ont pas de forme arrêtée — le barème suit ce que
    // l'administrateur y met — mais un enregistrement se borne : le socle
    // refuse ce qui n'en est pas un et retire les champs que le serveur seul
    // écrit, à commencer par l'identifiant.
    app.post(`${M}/${route}`, requireAuth, enregistrement(), asynchrone(async (req, res) => {
      // Créer une évaluation engage la notation d'un organisme : Validateur.
      // Les autres collections — indicateurs, comptes rendus de réunion —
      // relèvent de la contribution, mais aucune n'était gardée.
      const requis = coll === 'evaluations' ? 'VALIDATEUR' : 'CONTRIBUTEUR';
      if (!D.peut(req, requis, portee(req.body))) return D.refus(res);
      // Une évaluation naît en brouillon : un statut de décision posé à la
      // création sautait tout le circuit — une évaluation « valide » d'emblée
      // devenait le profil en vigueur de l'organisme (BPMN P3).
      if (coll === 'evaluations' && D.STATUTS_DECIDES.includes((req.valide || {}).statut)) {
        return res.status(409).json({ error: 'statut_par_le_circuit', statut: req.valide.statut });
      }
      // L'enregistrement appartient à l'instance sous laquelle il est ouvert :
      // c'est elle qui le reverra. En vue régionale, l'instance retenue est
      // vide et le champ retombe sur l'instance locale, comme partout.
      const marque = COLLECTIONS_INSTANCE.includes(coll) ? { instance: instanceCourante(req) } : {};
      const rec = await db.insert(coll, { ...req.valide, ...marque, created_by: req.user.username });
      await audit.log(req.user.username, 'PR_CREATE', { coll, id: rec.id });
      return res.json(rec);
    }));

    app.put(`${M}/${route}/:id`, requireAuth, enregistrement(), asynchrone(async (req, res) => {
      const avant = await db.get(coll, req.params.id);
      if (!avant) return res.status(404).json({ error: 'not_found' });
      // Le statut d'une évaluation dit une décision — acceptation, clôture,
      // validation, rejet. La poser demande un Validateur ; la route ne
      // demandait rien, et un compte quelconque validait le profil de risque
      // d'un organisme, profil aussitôt servi à la Planification.
      const statut = req.body && req.body.statut;
      const decide = coll === 'evaluations' && statut && statut !== avant.statut
        && D.STATUTS_DECIDES.includes(statut);
      const requis = decide ? 'VALIDATEUR' : 'CONTRIBUTEUR';
      if (!D.peut(req, requis, portee(avant))) return D.refus(res);
      // Un seul geste. Les deux premières étapes du fil d'avancement ne passent
      // pas par une route dédiée — elles se déduisent de l'état de l'évaluation
      // —, et les horodater était jusqu'ici une **seconde** écriture : le statut
      // posé, l'étape pas encore, et deux occasions de se perdre.
      //
      // ── Le statut d'une évaluation ne change que par le circuit (BPMN P3) ──
      //
      // Aucun écran n'envoie de statut ici : la soumission et les décisions ont
      // leurs routes, qui vérifient d'où part chaque transition. Un PUT qui
      // changeait le statut les contournait toutes — un brouillon se validait,
      // une évaluation validée redevenait brouillon. Le même statut renvoyé
      // tel quel passe ; la comparaison se fait dans la transformation, sur
      // l'état que l'on va écrire.
      //
      // Le privilège se relit aussi dans la transformation, sur l'état écrit —
      // l'enregistrement a pu changer de portée depuis le contrôle d'avant — et
      // sur la portée d'arrivée : un PUT qui change `domaine_id` ou
      // `secteur_id` sortait l'enregistrement de la portée de l'agent, vers une
      // portée où il n'a pas ce privilège (mesuré le 9 décembre 2026 : 200).
      let rec = null;
      let statutRefuse = '';
      let privilegeRefuse = false;
      await db.transformer((d) => {
        const arr = d[coll] || [];
        const i = arr.findIndex((x) => x.id === req.params.id);
        rec = null; statutRefuse = ''; privilegeRefuse = false;
        if (i < 0) return db.INCHANGE;
        if (coll === 'evaluations' && req.valide && req.valide.statut !== undefined
          && req.valide.statut !== arr[i].statut) {
          statutRefuse = arr[i].statut || '(sans statut)';
          return db.INCHANGE;
        }
        let maj = { ...arr[i], ...req.valide, id: req.params.id, updatedAt: new Date().toISOString() };
        if (!D.peut(req, requis, portee(arr[i])) || !D.peut(req, requis, portee(maj))) {
          privilegeRefuse = true;
          return db.INCHANGE;
        }
        if (coll === 'evaluations') maj = D.avecEtapesNotation(maj);
        arr[i] = maj;
        rec = maj;
        return d;
      });
      if (privilegeRefuse) return D.refus(res);
      if (statutRefuse) {
        return res.status(409).json({ error: 'statut_par_le_circuit', statut_actuel: statutRefuse, statut: req.valide.statut });
      }
      if (!rec) return res.status(404).json({ error: 'not_found' });
      await audit.log(req.user.username, 'PR_UPDATE', { coll, id: rec.id });
      return res.json(rec);
    }));

    app.delete(`${M}/${route}/:id`, requireAuth, asynchrone(async (req, res) => {
      // Supprimer une réévaluation libère l'évaluation d'origine : sans cela
      // elle resterait marquée « réévaluation en cours » sans cycle suivant.
      let parentId = null;
      const cible = await db.get(coll, req.params.id);
      if (!cible) return res.status(404).json({ error: 'not_found' });
      if (coll === 'evaluations') {
        // Suppression réservée au Gestionnaire du domaine/secteur du prestataire
        const priv = moduleRights.effectivePrivilege(D.RIGHTS, req.user.username, cible.domaine_id || '', cible.secteur_id || '');
        if (D.estPrestataire(req.user) || priv !== 'GESTIONNAIRE') return D.refus(res);
        parentId = cible.parent_id;
        // Une évaluation réévaluée porte le cycle suivant : la supprimer
        // laisserait la réévaluation rattachée à une évaluation disparue. On
        // supprime d'abord la réévaluation, ce qui libère celle-ci.
        const enfant = cible.enfant_id
          && (await db.getColl('evaluations')).some((x) => x.id === cible.enfant_id);
        if (enfant) return res.status(409).json({ error: 'evaluation_reevaluee', reevaluation: cible.enfant_id });
      // Les autres collections tenaient la porte ouverte : un indicateur du
      // barème s'y supprimait sans le moindre privilège.
      } else if (!D.peut(req, 'GESTIONNAIRE', portee(cible))) {
        return D.refus(res);
      }
      // Un seul geste, là où il y en avait quatre : l'enregistrement ôté, le
      // parent libéré, et les réunions de l'évaluation avec elle. Entre ces
      // quatre écritures, l'application montrait une évaluation disparue dont le
      // parent se disait encore « réévaluation en cours », et des comptes rendus
      // rattachés à rien ; un échec au milieu l'y laissait pour de bon.
      // Le privilège se relit sur l'état écrit, comme pour le PUT : Gestionnaire
      // de la portée où l'enregistrement se trouve au moment de l'ôter.
      let ote = false;
      let privilegeRefuse = false;
      await db.transformer((d) => {
        ote = false; privilegeRefuse = false;
        const arr = d[coll] || [];
        const i = arr.findIndex((x) => x.id === req.params.id);
        if (i < 0) return db.INCHANGE;
        if (!D.peut(req, 'GESTIONNAIRE', portee(arr[i]))) { privilegeRefuse = true; return db.INCHANGE; }
        arr.splice(i, 1);
        ote = true;
        if (parentId) {
          const evs = d.evaluations || [];
          const j = evs.findIndex((x) => x.id === parentId);
          if (j >= 0) {
            evs[j] = {
              ...evs[j], reevalue_le: '', reevalue_par: '', enfant_id: '',
              updatedAt: new Date().toISOString(),
            };
          }
        }
        // Les réunions d'une évaluation ne se lisent que sous son identifiant :
        // elle partie, elles resteraient en base sans que rien les atteigne.
        if (coll === 'evaluations') {
          ['eval_reunions', 'eval_reunions_prest'].forEach((c) => {
            d[c] = (d[c] || []).filter((x) => x.eval_id !== req.params.id);
          });
        }
        return d;
      });
      if (privilegeRefuse) return D.refus(res);
      if (!ote) return res.status(404).json({ error: 'not_found' });
      await audit.log(req.user.username, 'PR_DELETE', { coll, id: req.params.id, parent_libere: parentId || null });
      return res.json({ ok: true });
    }));
  });

  // ── Contexte agrégé (chargement initial rapide) ──
  app.get(`${M}/context`, requireAuth, asynchrone(async (req, res) => {
    // Les profils de risque partagent la carte et l'espace de droits de la
    // Planification : c'est la même case d'« Accès aux modules » qui les ouvre.
    // Noter un organisme n'est pas l'affaire de l'organisme noté : son compte
    // n'ouvre pas l'écran, quand bien même la case serait cochée.
    if (D.estPrestataire(req.user) || !moduleRights.accesAuModule(D.RIGHTS, req.user.username)) {
      return res.status(403).json({ error: 'no_module_access' });
    }
    const cfg = loadConfig();
    res.json({
      user: { ...auth.publicUser(req.user), role: D.roleM1(req.user), role_m1: `M1_${D.roleM1(req.user)}` },
      aac: instances.aac(req.user, loadConfig),
      instance: cfg.instance,
      // Instance regardée : la barre supérieure en fait une liste déroulante.
      instance_vue: instances.etat(req.user, loadConfig),
      // Le contexte sert les mêmes listes que les routes dédiées : sans le
      // filtre, il rendait la taxinomie masquée et les organismes des autres
      // États — le front lit celles-ci en priorité, et n'appelle les routes
      // que faute de contexte.
      shared: {
        domaines: instances.visibles(D.sharedDomaines(), 'domaines', req.user, loadConfig),
        secteurs: instances.visibles(D.sharedSecteurs(), 'secteurs', req.user, loadConfig),
        sousActivites: instances.visibles(D.sharedSousActivites(), 'sous_activites', req.user, loadConfig),
        prestataires: parInstance(req, D.sharedPrestataires()),
        indices: await D.sharedIndices(),
      },
    });
  }));

  app.get(`${M}/instance`, requireAuth, (req, res) => res.json(instances.etat(req.user, loadConfig)));

  app.put(`${M}/instance`, requireAuth, asynchrone(async (req, res) => {
    if (!instances.estRegional(req.user)) {
      return reserve(res, 'super_admin_regional');
    }
    // Vide : la vue régionale. Sinon, une instance déclarée — le nom borne ce
    // que les écrans serviront, il ne s'invente pas.
    const demandee = String((req.body || {}).instance || '').trim();
    if (demandee && !instances.liste(loadConfig).includes(demandee)) {
      return inconnu(res, 'instance');
    }
    // En sommeil, elle ne se prend pas — pas plus qu'en barre du portail.
    if (!instances.estActive(demandee)) return res.status(400).json({ error: 'instance_desactivee' });
    await instances.definir(req.user.username, demandee);
    return res.json({ status: 'ok', instance: demandee });
  }));
};
