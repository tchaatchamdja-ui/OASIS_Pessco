// Module « Profils de Risque » — circuit d'une évaluation (repris de PESSCO) :
// soumission au directeur, décision, et lancement d'un nouveau cycle.
const db = require('./store');
const { asynchrone } = require('../../route');
const D = require('./domaine');

// Décisions du directeur. Chaque décision a son statut : « accepter » ouvre la
// réunion prestataire, « cloturer » la verrouille, « valider » clôt le circuit.
// Seuls « rejeter » et « renvoyer » interrompent ou renvoient.
const DECISION_STATUT = {
  accepter: 'acceptee',
  cloturer: 'cloturee',
  valider: 'valide',
  approuve: 'valide',      // compatibilité ascendante
  renvoyer: 'renvoyee',
  rejeter: 'rejetee',
};

// ── D'où part chaque décision (BPMN P3) ──
//
// Les statuts depuis lesquels l'écran offre chaque décision (`fiche-rendu.ts`,
// `fiche-reunions.ts`) : la réunion prestataire ne se clôt qu'une fois
// l'évaluation acceptée, et l'on ne valide qu'une réunion clôturée. La route ne
// vérifiait que le privilège : un appel direct validait un brouillon — le
// profil en vigueur d'un organisme, sans soumission ni réunion —, et deux
// décisions parties ensemble passaient toutes deux, la seconde effaçant la
// première.
// La soumission ne part que d'un brouillon ou d'une évaluation renvoyée :
// décision de la maîtrise d'ouvrage du 8 décembre 2026. L'onglet des réunions
// l'offrait depuis tout statut non verrouillé.
const SOUMISSION_ORIGINES = ['brouillon', 'renvoyee'];

const DECISION_ORIGINES = {
  accepter: ['soumis_directeur'],
  renvoyer: ['soumis_directeur'],
  rejeter: ['soumis_directeur'],
  cloturer: ['acceptee'],
  valider: ['cloturee'],
  approuve: ['cloturee'],
};

// ── Le privilège se relit sur l'état écrit (BPMN P3) ──
//
// Il était vérifié sur l'évaluation lue **avant** la transformation, et non
// revérifié dedans. Le 9 décembre 2026, mesuré : une évaluation passée dans un
// domaine où l'agent n'est que lecteur, entre le contrôle et l'écriture, se
// soumettait, s'acceptait, se réévaluait (200, écriture faite). Le contrôle
// d'avant reste — il refuse tôt le cas ordinaire, sans écrire —, et le même se
// rejoue dans la transformation, sur l'enregistrement que l'on va écrire.
// `D.peut` est synchrone : il y a sa place.
const PRIVILEGE = 'privilege_insuffisant';

module.exports = function register(app, deps, M) {
  const { requireAuth, audit } = deps;

  // Soumettre relève de l'évaluateur, décider du directeur. Ni l'une ni
  // l'autre de ces deux routes ne vérifiait quoi que ce soit : une session
  // quelconque rendait la décision du directeur sur n'importe quelle
  // évaluation, et « valider » suffisait à en faire le profil en vigueur.
  const portee = (ev) => ({ domaine_id: (ev && ev.domaine_id) || '', secteur_id: (ev && ev.secteur_id) || '' });

  app.post(`${M}/evaluations/:id/soumettre-directeur`, requireAuth, asynchrone(async (req, res) => {
    const cur = await db.get('evaluations', req.params.id);
    if (!cur) return res.status(404).json({ error: 'not_found' });
    if (!D.peut(req, 'CONTRIBUTEUR', portee(cur))) return D.refus(res);
    const now = new Date().toISOString();
    // Relu dans la transformation, comme pour les décisions : deux soumissions
    // parties ensemble passaient toutes deux, et une évaluation déjà décidée
    // se resoumettait, effaçant la décision et rouvrant le circuit.
    let refus = '';
    let rec = null;
    await db.transformer((d) => {
      refus = ''; rec = null;
      const evs = d.evaluations || [];
      const i = evs.findIndex((x) => x.id === req.params.id);
      if (i < 0) { refus = 'not_found'; return db.INCHANGE; }
      const ev = evs[i];
      if (!D.peut(req, 'CONTRIBUTEUR', portee(ev))) { refus = PRIVILEGE; return db.INCHANGE; }
      if (!SOUMISSION_ORIGINES.includes(ev.statut)) { refus = ev.statut || '(sans statut)'; return db.INCHANGE; }
      rec = {
        ...ev, statut: 'soumis_directeur', soumis_le: now, soumis_par: req.user.username,
        etapes: D.etapesWith(ev, { soumission: (ev.etapes || {}).soumission || now, acceptation: now }),
        updatedAt: now,
      };
      evs[i] = rec;
      d.evaluations = evs;
      return d;
    });
    if (refus === PRIVILEGE) return D.refus(res);
    if (refus === 'not_found') return res.status(404).json({ error: 'not_found' });
    if (refus) {
      return res.status(409).json({
        error: 'transition_refusee', decision: 'soumettre', statut_actuel: refus, attendu: SOUMISSION_ORIGINES,
      });
    }
    await audit.log(req.user.username, 'PR_SOUMISSION_DIRECTEUR', { id: rec.id });
    return res.json(rec);
  }));

  app.post(`${M}/evaluations/:id/decision-directeur`, requireAuth, asynchrone(async (req, res) => {
    const body = req.body || {};
    const decision = String(body.decision || '').toLowerCase();
    const commentaire = body.commentaire || body.motif || '';
    const statut = DECISION_STATUT[decision];
    if (!statut) return res.status(400).json({ error: 'decision_inconnue', decision });

    const cur = await db.get('evaluations', req.params.id);
    if (!cur) return res.status(404).json({ error: 'not_found' });
    if (!D.peut(req, 'VALIDATEUR', portee(cur))) return D.refus(res);
    const now = new Date().toISOString();
    // Chaque décision lance l'étape suivante du fil d'avancement.
    const ETAPE_DECISION = {
      accepter: { reunion: now },
      cloturer: { validation: now },
      valider: { validee: now },
      approuve: { validee: now },
      rejeter: { rejetee: now },
      renvoyer: { notation: now, soumission: null, acceptation: null, reunion: null, validation: null },
    };

    // Le statut de départ se relit **dans** la transformation, sur l'état que
    // l'on va écrire : relu avant, deux décisions parties ensemble le
    // trouvaient toutes deux libre. Le refus se rend après — un transformateur
    // peut être rejoué.
    let refus = '';
    let rec = null;
    await db.transformer((d) => {
      refus = ''; rec = null;
      const evs = d.evaluations || [];
      const i = evs.findIndex((x) => x.id === req.params.id);
      if (i < 0) { refus = 'not_found'; return db.INCHANGE; }
      const ev = evs[i];
      if (!D.peut(req, 'VALIDATEUR', portee(ev))) { refus = PRIVILEGE; return db.INCHANGE; }
      if (!DECISION_ORIGINES[decision].includes(ev.statut)) { refus = ev.statut || '(sans statut)'; return db.INCHANGE; }
      const patch = {
        statut, decision_directeur: decision, motif_decision: commentaire,
        commentaire_directeur: commentaire,
        date_revue_directeur: now,
        decide_le: now, decide_par: req.user.username,
        etapes: D.etapesWith(ev, ETAPE_DECISION[decision] || {}),
        updatedAt: now,
      };
      // La validation par le directeur est la date de validation de l'évaluation
      // (affichée dans « Évaluations validées », les archives et les rapports).
      if (statut === 'valide') patch.date_validation = now;
      // Renvoi : l'évaluation redevient modifiable par les évaluateurs
      if (decision === 'renvoyer') { patch.soumis_le = ''; patch.decide_le = ''; }
      rec = { ...ev, ...patch };
      evs[i] = rec;
      d.evaluations = evs;
      return d;
    });
    if (refus === PRIVILEGE) return D.refus(res);
    if (refus === 'not_found') return res.status(404).json({ error: 'not_found' });
    if (refus) {
      return res.status(409).json({
        error: 'transition_refusee', decision, statut_actuel: refus, attendu: DECISION_ORIGINES[decision],
      });
    }
    await audit.log(req.user.username, 'PR_DECISION_DIRECTEUR', { id: rec.id, decision, statut });
    return res.json(rec);
  }));

  // Ouvrir un cycle, en un seul geste.
  //
  // Il en faisait trois : vérifier qu'aucune réévaluation n'est lancée, créer le
  // clone, puis rattacher le parent. **Deux appels partis ensemble passaient tous
  // deux la vérification** — personne n'avait encore écrit `reevalue_le` —, et
  // créaient deux clones ; le second `enfant_id` écrasait le premier, laissant un
  // clone qu'aucun écran n'atteint plus et que rien ne signale. Le contrôle
  // n'était pas faux, il était simplement hors de l'écriture qu'il gardait.
  //
  // Le refus se rend donc **dans** la transformation, et la réponse s'écrit
  // après : un transformateur peut être rejoué, et répondre dedans répondrait
  // deux fois.
  app.post(`${M}/evaluations/:id/reevaluer`, requireAuth, asynchrone(async (req, res) => {
    const src = await db.get('evaluations', req.params.id);
    if (!src) return res.status(404).json({ error: 'not_found' });
    // Réservé aux Gestionnaire / Validateur couvrant le domaine et le secteur
    if (!D.peut(req, 'VALIDATEUR', portee(src))) return D.refus(res);
    if (src.reevalue_le) return res.status(409).json({ error: 'reevaluation_deja_lancee' });

    // Tiré hors de la transformation : rejouée, elle doit reposer le même.
    const nouvelId = db.uid();
    let refus = '';
    let clone = null;
    await db.transformer((d) => {
      refus = ''; clone = null;
      const evs = d.evaluations || [];
      const i = evs.findIndex((x) => x.id === req.params.id);
      if (i < 0) { refus = 'not_found'; return db.INCHANGE; }
      // Relu sur l'état que l'on va écrire, et non sur celui d'avant : c'est ce
      // qui ferme la fenêtre.
      if (!D.peut(req, 'VALIDATEUR', portee(evs[i]))) { refus = PRIVILEGE; return db.INCHANGE; }
      if (evs[i].reevalue_le) { refus = 'reevaluation_deja_lancee'; return db.INCHANGE; }
      // L'évaluation validée reste en place : elle demeure le profil de risque en
      // vigueur tant que la nouvelle n'est pas validée. On la marque seulement
      // comme réévaluée pour tracer le lien avec le nouveau cycle.
      // `id` retiré avant copie : le laisser à undefined écrasait l'identifiant
      // du magasin et rendait la nouvelle évaluation inexploitable.
      const { id: _srcId, ...srcData } = evs[i];
      clone = {
        ...srcData, statut: 'brouillon', parent_id: evs[i].id,
        cycle: (evs[i].cycle || 1) + 1, createdAt: new Date().toISOString(), created_by: req.user.username,
        // Le nouveau cycle repart d'un circuit vierge
        soumis_le: '', soumis_par: '', decide_le: '', decide_par: '',
        decision_directeur: '', motif_decision: '', commentaire_directeur: '',
        date_revue_directeur: '', date_validation: '', etapes: {},
        id: nouvelId,
      };
      evs[i] = {
        ...evs[i], reevalue_le: new Date().toISOString(),
        reevalue_par: req.user.username, enfant_id: nouvelId,
        updatedAt: new Date().toISOString(),
      };
      evs.push(clone);
      d.evaluations = evs;
      return d;
    });
    if (refus === PRIVILEGE) return D.refus(res);
    if (refus === 'not_found') return res.status(404).json({ error: 'not_found' });
    if (refus) return res.status(409).json({ error: refus });
    await audit.log(req.user.username, 'PR_REEVALUATION', { source: src.id, nouvelle: clone.id });
    return res.json(clone);
  }));
};
