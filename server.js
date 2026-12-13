// OASIS — Outils d'Administration et de Supervision Intégrée de la Sécurité (UEMOA/URSAC)
// Socle technique transverse (Phase 1) : authentification, utilisateurs, audit,
// configuration, notifications, registre des modules à intégrer.
const express = require('express');
const { asynchrone } = require('./src/route');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
// La façade du magasin : elle sait quelles collections sont passées en base, et
// prépare celle-ci au démarrage (ADR-002, jalon n° 9).
const magasin = require('./src/magasin');
const audit = require('./src/audit');
const { valider, enveloppe } = require('./src/valider');
const auth = require('./src/auth');
const email = require('./src/email');
const referentiels = require('./src/referentiels');
const instances = require('./src/instances');
const moduleAudit = require('./src/module_audit');
const trace = require('./src/trace');
const moduleLoader = require('./src/module_loader');
const services = require('./src/services');
const mfa = require('./src/mfa');
const XLSX = require('xlsx');
// Taille maximale d'un classeur importé : au-delà, la lecture est refusée
// avant d'être engagée (SEC-07).
const TAILLE_CLASSEUR_MAX = 8 * 1024 * 1024;

// Colonnes importables/exportables par référentiel (Excel)
const IMPORT_COLS = {
  domaines: ['code', 'nom', 'description', 'statut'],
  secteurs: ['code', 'nom', 'domaine_id', 'csn', 'statut'],
  sous_activites: ['code', 'nom', 'secteur_id'],
  themes_supervision: ['code', 'libelle', 'domaine_id', 'secteur_id', 'sous_activite_id', 'description', 'statut'],
  exigences: ['reglement', 'date_adoption', 'reference', 'libelle', 'statut'],
  prestataires: ['nom', 'trigramme', 'dirigeant', 'point_focal', 'email_prestataire', 'ref_agrement', 'statut'],
  inspecteurs: ['ref_personnel', 'nom', 'prenom', 'email', 'numero_inspecteur', 'specialite', 'niveau_qualification', 'statut'],
};

const TEMP_PWD_TTL_MS = 48 * 60 * 60 * 1000; // 48h

// Répertoire de configuration : surchargeable (tests de fumée, instances multiples).
const CONFIG_DIR = process.env.OASIS_CONFIG_DIR || path.join(__dirname, 'config');
const CONFIG_PATH = path.join(CONFIG_DIR, 'oasis.config.json');
const MODULES_PATH = path.join(CONFIG_DIR, 'modules.json');

// Le fichier livré n'est jamais réécrit : il est en lecture seule sous Docker et
// cuit dans l'image sur Render. Ce que l'administration change va au répertoire
// de données, qui dure et qui est sauvegardé (src/configuration.js).
const configuration = require('./src/configuration').fabriquer(CONFIG_PATH);
const loadConfig = configuration.charger;
const saveConfig = configuration.enregistrer;
// Feuille de route métier (10 modules du TDR) ; l'état réellement installé
// provient des manifestes découverts dans src/modules/.
const MODULES = JSON.parse(fs.readFileSync(MODULES_PATH, 'utf-8'));
// Modules montés : renseigné au démarrage par le loader.
let MODULES_MONTES = [];

// Répertoire de données : le point de santé y vérifie l'écriture.
const DATA_DIR_SONDE = process.env.OASIS_DATA_DIR || path.join(__dirname, 'data');

const app = express();
app.use(express.json({ limit: '5mb' }));

// Derrière un proxy inverse, req.ip doit être l'adresse réelle du client :
// sans quoi la limitation de débit compterait tout le trafic sur une seule IP.
if (process.env.OASIS_TRUST_PROXY) app.set('trust proxy', 1);
const EN_PRODUCTION = process.env.NODE_ENV === 'production';

// ── Protections (SEC-03, SEC-04, SEC-06, SEC-12, SEC-13, PERF-01) ──
// Compression, en-têtes de sécurité, origine applicative des écritures : elles
// se posent ici, dans un ordre qui compte, et se lisent dans src/protections.js.
// `limiterAuth` garde les routes de connexion ; `limiterEcritures` est appelée
// depuis `requireAuth`, seul endroit où le compte est connu.
const zlib = require('zlib');
const verrou = require('./src/verrou');
const horloge = require('./src/horloge');
const sauvegardes = require('./src/sauvegardes');
const retention = require('./src/retention');

// L'état de l'horloge, mesuré une fois au démarrage : la sonde de santé le
// rend, pour qu'un collecteur puisse alerter sur une dérive.
let ETAT_HORLOGE = { verifiee: false, raison: 'vérification en cours' };
const protections = require('./src/protections');
const { limiterEcritures, SEUIL_COMPRESSION } = protections;
// `limiterAuth` est asynchrone depuis que le refus est journalisé : elle est
// enveloppée ici, une fois, pour que tout rejet parte au filet du socle.
const limiterAuth = asynchrone(protections.limiterAuth);

protections.poser(app, { audit });

// Les consultations de données personnelles entrent au journal, comme les
// modifications (fiche technique §5.2). L'intercepteur se pose ici, avant les
// routes : il ne journalise qu'après elles, quand la réponse est partie.
const consultations = require('./src/consultations');
consultations.poser(app, { audit });

// ── Middleware session ──
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}

const OUVERTES_AVANT_CHANGEMENT = new Set(['GET /api/me', 'POST /api/change-password', 'POST /api/logout']);
const LECTURES = new Set(['GET', 'HEAD', 'OPTIONS']);
const LIBRES_D_INSTANCE = new Set(['PUT /api/instance', 'POST /api/logout', 'POST /api/session/prolonger', 'POST /api/change-password']);
// Changer d'instance depuis la barre d'un module, c'est le même geste.
const CHANGEMENT_D_INSTANCE = /^PUT \/api\/m\/[\w-]+\/instance$/;

async function requireAuth(req, res, next) {
  const cfg = loadConfig();
  const token = parseCookies(req).oasis_session;
  // Une requête « de fond » — partie sans geste de l'agent — ne repousse pas
  // l'échéance de la session : voir `getSession`. L'en-tête ne peut que la
  // raccourcir, jamais l'allonger ; il n'y a rien à lui refuser.
  const fond = req.oasisFond === true || req.get('X-OASIS-Fond') === '1';
  const session = auth.getSession(token, cfg, { prolonger: !fond });
  if (!session) return res.status(401).json({ error: 'unauthenticated' });
  req.oasisSession = session;
  // ── L'instantané, pris ici et une seule fois par requête ──
  //
  // Trois collections vivent en base et se lisent pourtant de façon synchrone :
  // `users`, `referentiels` et `module_rights`. Les rendre asynchrones aurait
  // atteint les prédicats de rôle — 101 appels, 545 chaînes de tableau — et les
  // 45 lectures du référentiel. Elles sont donc relues **ici**, ensemble, au seul
  // endroit déjà asynchrone par lequel toute route protégée passe.
  //
  // C'est une garantie plus forte que l'ancienne, non plus faible : sans elle,
  // deux lectures d'un même gestionnaire pourraient rendre des états différents.
  // Voir `src/instantane.js` pour ce qu'elle ne garantit pas.
  await auth.rafraichirAnnuaire();
  const user = auth.findUser(session.username);
  // La session suit l'état du compte, et non celui qu'il avait à la connexion.
  // Jusqu'au 7 décembre 2026, seule l'activité était revue : un compte bloqué
  // après cinq mots de passe faux gardait la session ouverte avant, et un mot
  // de passe temporaire expiré aussi (BPMN S2). Mêmes motifs qu'au second
  // facteur — `refusDuCompte`, une seule règle. Le prix est connu : qui force
  // le mot de passe d'un compte coupe la session de son titulaire ; c'est le
  // blocage qui le décide, et l'administrateur qui le lève.
  const refus = auth.refusDuCompte(user);
  if (refus) return res.status(401).json({ error: refus === 'invalid' ? 'unauthenticated' : refus });
  // Un mot de passe à changer ne laisse que de quoi le changer : jusque-là,
  // seule la fenêtre de l'écran le demandait, et la session servait toute
  // l'API (BPMN S2).
  if (user.mustChange && !OUVERTES_AVANT_CHANGEMENT.has(`${req.method} ${req.baseUrl || ''}${req.path}`)) {
    return res.status(403).json({ error: 'mot_de_passe_a_changer' });
  }
  // ── L'onglet écrit dans l'instance qu'il montre (BPMN P4) ──
  // Le choix de l'instance vaut pour le compte : un onglet qui en change en
  // change pour tous. Mesuré le 10 décembre 2026 : l'onglet resté sur le Bénin
  // a créé un niveau d'organisation au Togo, qu'un autre onglet venait de
  // prendre (200). Chaque écriture déclare désormais l'instance que son onglet
  // montre (`X-OASIS-Instance`, posé par `requete.ts`) ; si ce n'est plus celle
  // du compte, rien n'est écrit. Seul le régional a un choix qui bouge ; sans
  // en-tête — un appel hors des pages —, rien n'est vérifié, comme avant.
  // Changer d'instance, se déconnecter, rester connecté, changer son mot de
  // passe : des gestes que l'onglet en retard doit pouvoir faire.
  const declaree = req.get('X-OASIS-Instance');
  if (declaree !== undefined && !LECTURES.has(req.method) && instances.estRegional(user)
    && !LIBRES_D_INSTANCE.has(`${req.method} ${req.baseUrl || ''}${req.path}`)
    && !CHANGEMENT_D_INSTANCE.test(`${req.method} ${req.baseUrl || ''}${req.path}`)) {
    let vue = null;
    try { vue = declaree === '~' ? '' : decodeURIComponent(declaree); } catch { vue = null; }
    const courante = instances.courante(user, loadConfig);
    if (vue !== courante) return res.status(409).json({ error: 'instance_changee', instance: courante });
  }
  req.user = user;
  req.cfg = cfg;
  req.token = token;
  // Seul endroit où le compte est connu : toutes les routes protégées y
  // passent, et c'est là que le plafond d'écritures se compte.
  // Attendu : sans `await`, la promesse serait toujours vraie et le plafond
  // d'écritures ne se déclencherait plus — sans erreur ni trace.
  if (!await limiterEcritures(req, res, cfg)) return;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'forbidden' });
    next();
  };
}

// ── Point de santé (DEP-02) ──
// Sonde de supervision : ni session, ni donnée sensible. Elle dit si le
// processus répond et si le répertoire de données est accessible en écriture.
app.get('/api/health', (req, res) => {
  const cfg = loadConfig();
  let stockage = 'ok';
  try {
    const sonde = path.join(DATA_DIR_SONDE, '.sonde');
    fs.writeFileSync(sonde, String(Date.now()));
    fs.unlinkSync(sonde);
  } catch { stockage = 'indisponible'; }
  res.json({
    statut: stockage === 'ok' ? 'ok' : 'degrade',
    version: (cfg.platform && cfg.platform.version) || '',
    // L'environnement servi et l'instance installée : deux déploiements se
    // ressemblent, et l'on s'est déjà trompé de fenêtre. La sonde le dit.
    environnement: process.env.OASIS_ENV || (EN_PRODUCTION ? 'production' : 'development'),
    instance: instances.locale(loadConfig),
    modules: MODULES_MONTES.map((m) => m.code),
    stockage,
    // L'horodatage des journaux d'audit : vérifié contre un serveur de temps,
    // ou non — et dans ce cas la sonde le dit plutôt que de le taire.
    horloge: {
      verifiee: !!ETAT_HORLOGE.verifiee,
      derive: !!ETAT_HORLOGE.derive,
      ...(ETAT_HORLOGE.serveur ? { serveur: ETAT_HORLOGE.serveur } : {}),
      ...(typeof ETAT_HORLOGE.ecartMs === 'number' ? { ecartMs: ETAT_HORLOGE.ecartMs } : {}),
      ...(ETAT_HORLOGE.raison ? { motif: ETAT_HORLOGE.raison } : {}),
    },
    // L'état des sauvegardes. ADR-001 a différé la bascule vers PostgreSQL en
    // écrivant ce que cela coûte : pas de restauration à un instant donné, les
    // archives horodatées pour seul recours. Une planification se défait sans
    // bruit — une tâche `cron` emportée par un conteneur recréé, un disque
    // plein, un répertoire remonté ailleurs — et l'application continue de
    // servir parfaitement. La sonde le dit, et **ne dit jamais « ok » quand elle
    // ne voit rien** : « non_configure » est un état honnête.
    sauvegardes: (() => {
      const e = sauvegardes.etat();
      return {
        verdict: e.verdict,
        ...(e.derniere ? { derniere_le: e.derniere_le, age_h: e.age_h, octets: e.octets } : {}),
        nombre: e.nombre,
        seuil_h: e.seuil_h,
      };
    })(),
    demarre_depuis_s: Math.round(process.uptime()),
  });
});

// ── Politique de session, pour la page des témoins de connexion ──
// La page qui explique ce que l'application dépose doit dire la durée qui
// s'applique vraiment, non celle qu'on y aurait recopiée. Elle est publique —
// on la consulte avant de se connecter — et ne rend que ce nombre.
app.get('/api/politique-session', (req, res) => {
  const cfg = loadConfig();
  res.json({
    sessionTimeoutMinutes: Number((cfg.security || {}).sessionTimeoutMinutes) || 30,
  });
});

// ── Auth ──
// Cookie de session sans Max-Age : la durée de vie est contrôlée côté serveur
// (déconnexion après inactivité, TDR §F.3), pas par une expiration absolue.
function setSessionCookie(res, token) {
  // Secure hors développement : le jeton ne doit pas circuler en clair.
  const secure = EN_PRODUCTION ? '; Secure' : '';
  res.setHeader('Set-Cookie', `oasis_session=${token}; HttpOnly; SameSite=Lax; Path=/${secure}`);
}

// ── Authentification multifacteur : le réglage effectif (SEC-12) ──
// Le paramétrage porte la décision de l'Autorité. `OASIS_MFA` la force depuis
// l'environnement, ce dont un hébergement a besoin : le fichier de
// configuration y est cuit dans l'image, et n'est pas modifiable au
// déploiement. En production, elle doit être active ; si elle ne l'est pas, le
// démarrage le dit et le journal le retient.
function mfaActive(cfg) {
  const force = process.env.OASIS_MFA;
  if (force === '1' || force === 'true') return true;
  if (force === '0' || force === 'false') return false;
  return !!(cfg.security && cfg.security.mfaEnabled);
}

app.post('/api/login', limiterAuth, asynchrone(async (req, res) => {
  // La connexion ne passe pas par `requireAuth` : elle relit l'annuaire
  // elle-même, sans quoi un compte créé depuis le dernier démarrage ne pourrait
  // pas se connecter.
  await auth.rafraichirAnnuaire();
  const cfg = loadConfig();
  const { username, password, channel } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'invalid' });
  const mfaOn = mfaActive(cfg);
  // Le mot de passe est vérifié **sans ouvrir de session** : la session ne
  // s'ouvre qu'une fois tous les refus passés. Elle s'ouvrait jusqu'au
  // 6 décembre 2026 avant le refus pour instance désactivée — le 403 partait
  // sans cookie, mais la session restait dans la table et le journal disait
  // `LOGIN` (relevé par la modélisation BPMN, P1 ; mesuré par la suite socle).
  const result = await auth.login(String(username).trim().toLowerCase(), String(password), cfg, { noSession: true });
  if (!result.ok) return res.status(401).json({ error: result.error });
  // Une instance désactivée ne laisse plus entrer les siens. Le contrôle est
  // ici, après l'authentification : refuser avant dirait qui existe.
  if (!instances.estActive(instances.courante(result.account, loadConfig))) {
    await audit.log(result.account.username, 'LOGIN_ECHEC', { motif: 'instance_desactivee' });
    return res.status(403).json({ error: 'instance_desactivee' });
  }

  if (!mfaOn) {
    const token = await auth.createSession(result.account.username, cfg);
    await audit.log(result.account.username, 'LOGIN', { role: result.account.role });
    setSessionCookie(res, token);
    return res.json({ ok: true, user: auth.publicUser(result.account) });
  }
  const ch = await mfa.createChallenge(result.account, channel);
  if (!ch.ok) return res.status(500).json({ error: ch.error });
  return res.json({
    ok: true, mfaRequired: true, challengeId: ch.challengeId,
    channel: ch.channel, masked: ch.masked, expiresIn: ch.expiresIn,
    channels: ch.channels.map((c) => ({ id: c.id, label: c.label, masked: c.masked })),
  });
}));

// Ce qui ferme la porte à un compte dont le premier facteur est passé : les
// motifs de `/api/login` (inactif, bloqué, temporaire échu), et l'instance
// désactivée. Le second facteur et le renvoi d'un code n'ouvrent pas de session
// à un compte que `/api/login` refuserait : entre le défi et le code, le compte
// a pu être bloqué, ou son instance mise en sommeil.
function refusDuSecondFacteur(user) {
  const motif = auth.refusDuCompte(user);
  if (motif) return { statut: 401, error: motif };
  if (!instances.estActive(instances.courante(user, loadConfig))) return { statut: 403, error: 'instance_desactivee' };
  return null;
}

// Vérification du code MFA : ouvre la session
app.post('/api/login/mfa', limiterAuth, asynchrone(async (req, res) => {
  const cfg = loadConfig();
  const { challengeId, code } = req.body || {};
  const v = await mfa.verifyChallenge(challengeId, code);
  if (!v.ok) return res.status(401).json({ error: v.error, remaining: v.remaining });
  // L'annuaire est relu : le blocage a pu être posé par un autre processus.
  await auth.rafraichirAnnuaire();
  const user = auth.findUser(v.username);
  const refus = refusDuSecondFacteur(user);
  if (refus) {
    await audit.log(v.username, 'LOGIN_ECHEC', { motif: refus.error, mfa: true });
    return res.status(refus.statut).json({ error: refus.error });
  }
  const token = await auth.createSession(user.username, cfg);
  await audit.log(user.username, 'LOGIN', { role: user.role, mfa: true });
  setSessionCookie(res, token);
  res.json({ ok: true, user: auth.publicUser(user) });
}));

// Renvoi d'un nouveau code (éventuellement sur un autre canal). Le compte est
// celui du défi, jamais celui du corps : voir `reprendre` dans `src/mfa.js`. Le
// nom envoyé par la page n'est plus qu'un contrôle — s'il diffère, refus.
app.post('/api/login/mfa/resend', limiterAuth, asynchrone(async (req, res) => {
  const { challengeId, username, channel } = req.body || {};
  const r = await mfa.reprendre(challengeId, username);
  if (!r.ok) return res.status(r.error === 'invalid' ? 401 : 400).json({ error: r.error });
  await auth.rafraichirAnnuaire();
  const user = auth.findUser(r.username);
  const refus = refusDuSecondFacteur(user);
  if (refus) return res.status(refus.statut).json({ error: refus.error });
  const ch = await mfa.createChallenge(user, channel);
  if (!ch.ok) return res.status(400).json({ error: ch.error });
  res.json({
    ok: true, challengeId: ch.challengeId, channel: ch.channel,
    masked: ch.masked, expiresIn: ch.expiresIn,
    channels: ch.channels.map((c) => ({ id: c.id, label: c.label, masked: c.masked })),
  });
}));

app.post('/api/logout', requireAuth, asynchrone(async (req, res) => {
  await audit.log(req.user.username, 'LOGOUT', {});
  await auth.destroySession(req.token);
  res.setHeader('Set-Cookie', 'oasis_session=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
}));

// ── Le temps qui reste à la session (BPMN P2) ──
// Le portail avertit l'agent avant l'expiration ; il lui faut l'échéance que
// le serveur tient, non une estimation : l'agent travaille dans le cadre d'un
// module, dont les requêtes prolongent la session sans que le portail les voie.
// La lecture ne prolonge pas — sans quoi interroger empêcherait d'expirer —, et
// « Rester connecté » est un geste, qui prolonge.
const marquerFond = (req, res, next) => { req.oasisFond = true; next(); };
const etatSession = (req) => ({
  restant_s: auth.restantSession(req.oasisSession, req.cfg),
  duree_s: Math.round(req.cfg.security.sessionTimeoutMinutes * 60),
});
app.get('/api/session', marquerFond, requireAuth, (req, res) => res.json(etatSession(req)));
app.post('/api/session/prolonger', requireAuth, (req, res) => res.json(etatSession(req)));

app.get('/api/me', requireAuth, (req, res) => {
  const aac = instances.aac(req.user, loadConfig);
  res.json({
    user: auth.publicUser(req.user),
    instance: req.cfg.instance,
    // Instance regardée : le bandeau du portail en fait une liste déroulante.
    instance_vue: instances.etat(req.user, loadConfig),
    platform: req.cfg.platform,
    // Le bigramme sert au bandeau, qui nomme l'instance du compte.
    aac: { sigle: aac.sigle || '', nom: aac.nom || '', bigramme: aac.bigramme || '', logo: aac.logo || '' },
  });
});

// ── Instance regardée ──
// OASIS s'installe une fois par État. Le super-administrateur de l'Union prend
// ici le poste de l'une d'elles, ou les regarde toutes — la vue régionale. Le
// choix vaut pour le portail et pour les six modules à la fois : il est rangé
// dans le socle, non dans le magasin de l'un d'eux.
app.get('/api/instance', requireAuth, (req, res) => res.json(instances.etat(req.user, loadConfig)));

// Ce que chaque instance porte, et son état. Le comptage passe par le bus :
// les modules disent eux-mêmes ce qu'ils tiennent.
const depsInstances = () => ({ services, utilisateurs: auth.getUsers() });

app.get('/api/instances', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  if (!instances.estRegional(req.user)) return res.status(403).json({ error: 'portee_nationale' });
  const ici = instances.locale(loadConfig);
  const d = depsInstances();
  // `volume` interroge les six modules par le bus : la boucle attend chacun.
  // `map` rendrait ici un tableau de promesses, que `res.json` sérialiserait
  // en autant d'objets vides — sans erreur, et l'écran montrerait zéro donnée
  // partout. C'est le piège type de l'étape A, et il ne lève rien.
  const lignes = [];
  for (const nom of instances.liste(loadConfig)) {
    lignes.push({
      nom,
      locale: nom === ici,
      active: instances.estActive(nom),
      donnees: await instances.volume(nom, d, loadConfig),
      aac: instances.aacDe(nom, loadConfig).sigle || '',
    });
  }
  return res.json(lignes);
}));

app.put('/api/instances/:nom/activite', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  if (!instances.estRegional(req.user)) return res.status(403).json({ error: 'portee_nationale' });
  const r = await instances.basculerActivite(req.params.nom, loadConfig);
  if (r.error) return res.status(400).json(r);
  await audit.log(req.user.username, r.active ? 'INSTANCE_ACTIVEE' : 'INSTANCE_DESACTIVEE', { instance: r.instance });
  return res.json({ ok: true, ...r });
}));

app.delete('/api/instances/:nom', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  if (!instances.estRegional(req.user)) return res.status(403).json({ error: 'portee_nationale' });
  const r = await instances.supprimer(req.params.nom, loadConfig, depsInstances());
  if (r.error) return res.status(400).json(r);
  await audit.log(req.user.username, 'INSTANCE_SUPPRIMEE', { instance: r.instance });
  return res.json({ ok: true, ...r });
}));

// Ouvrir une instance : le dispositif s'étend sans toucher au fichier de
// configuration. Réservé au régional, seul à voir au-delà de la sienne.
app.post('/api/instances', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  if (!instances.estRegional(req.user)) return res.status(403).json({ error: 'portee_nationale' });
  const r = await instances.ouvrir((req.body || {}).nom, loadConfig);
  if (r.error) return res.status(400).json(r);
  await audit.log(req.user.username, 'INSTANCE_OUVERTE', { instance: r.instance });
  return res.json({ ok: true, instance: r.instance, instances: instances.liste(loadConfig) });
}));

app.put('/api/instance', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  // Seul le super-administrateur régional change d'instance : le national
  // n'administre que la sienne.
  if (!instances.estRegional(req.user)) return res.status(403).json({ error: 'portee_nationale' });
  // Vide : la vue régionale. Sinon, une instance déclarée — le nom borne ce que
  // les écrans serviront, il ne s'invente pas.
  const demandee = String((req.body || {}).instance || '').trim();
  if (demandee && !instances.liste(loadConfig).includes(demandee)) {
    return res.status(400).json({ error: 'instance_inconnue' });
  }
  if (demandee && !instances.estActive(demandee)) {
    return res.status(400).json({ error: 'instance_desactivee' });
  }
  await instances.definir(req.user.username, demandee);
  await audit.log(req.user.username, 'INSTANCE_CHANGEE', { instance: demandee || '(régionale)' });
  return res.json({ ok: true, instance: demandee });
}));

// ── Profil personnel ──
app.put('/api/me/profile', requireAuth, asynchrone(async (req, res) => {
  if (!auth.findUser(req.user.username)) return res.status(404).json({ error: 'not_found' });
  const { photo, nom, prenom, telephone, fonction, extra } = req.body || {};
  // L'email est l'identifiant de connexion : non modifiable depuis le profil
  if (typeof photo === 'string' && photo.length > 3_000_000) {
    return res.status(400).json({ error: 'too_large' });
  }
  // La mutation est faite **sur l'enregistrement que la base vient de rendre**, et
  // non sur l'instantané de la requête : réécrire celui-ci en entier effacerait ce
  // qu'une autre requête y aurait mis entre-temps.
  const apres = await auth.modifierUn(req.user.username, (user) => {
    if (typeof photo === 'string') user.photo = photo;
    if (extra && typeof extra === 'object') user.extra = { ...(user.extra || {}), ...extra };
    for (const [k, v] of Object.entries({ nom, prenom, telephone, fonction })) {
      if (typeof v === 'string') user[k] = v;
    }
    if (typeof nom === 'string' || typeof prenom === 'string') {
      user.fullName = `${user.nom || ''} ${user.prenom || ''}`.trim() || user.fullName;
    }
    return user;
  });
  await audit.log(req.user.username, 'PROFIL_MODIFIE', {});
  res.json({ ok: true, user: auth.publicUser(apres.find((u) => u.username === req.user.username)) });
}));

app.post('/api/change-password', requireAuth, asynchrone(async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  const result = await auth.changePassword(req.user.username, String(oldPassword || ''), String(newPassword || ''), req.cfg);
  if (!result.ok) return res.status(400).json(result);
  res.json({ ok: true });
}));

// ── Modules (cartes du portail) ──
app.get('/api/modules', requireAuth, (req, res) => {
  res.json(moduleLoader.catalogue(MODULES, MODULES_MONTES, req.cfg.modules || {}));
});

// Super-menus déclarés par les modules installés : le front construit sa
// barre supérieure à partir de cette liste (aucun module codé en dur).
// Le paramètre `module` restreint la liste à la carte du portail dont ce
// module fait partie : la barre supérieure d'un module ne propose que ses
// voisins de carte, jamais les modules ouverts depuis une autre carte.
app.get('/api/modules/super-menus', requireAuth, (req, res) => {
  const role = req.user.role;
  let liste = moduleLoader.superMenus(MODULES_MONTES)
    .filter((m) => !m.roles || m.roles.includes(role));
  const cle = req.query.module;
  if (cle) {
    const courant = liste.find((m) => m.key === cle || m.code === cle);
    liste = courant ? liste.filter((m) => m.portal === courant.portal) : [];
  }
  res.json(liste);
});

// Carte du portail → module ouvert au clic (plusieurs modules peuvent
// partager une carte : ils y sont alors présentés en super-menus).
app.get('/api/modules/cartes', requireAuth, (req, res) => res.json(moduleLoader.cartesPortail(MODULES_MONTES)));

// Inventaire des services inter-modules (diagnostic).
app.get('/api/services', requireAuth, requireRole('SUPERADMIN'), (req, res) => res.json(services.list()));

app.put('/api/modules/:code', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  const code = req.params.code;
  if (!(code in loadConfig().modules)) return res.status(404).json({ error: 'unknown_module' });
  const cfg = await saveConfig((c) => { c.modules[code] = !!req.body.enabled; });
  await audit.log(req.user.username, cfg.modules[code] ? 'MODULE_ACTIVE' : 'MODULE_DESACTIVE', { module: code });
  await auth.notify(`Module ${code} ${cfg.modules[code] ? 'activé' : 'désactivé'} par ${req.user.username}.`, 'info');
  res.json({ ok: true, code, enabled: cfg.modules[code] });
}));

// ── Utilisateurs (ADMIN et SUPERADMIN) ──
// Un compte appartient à l'AAC qui l'a ouvert : la liste ne montre que ceux de
// l'instance regardée, et les super-administrateurs régionaux, qui les
// administrent toutes. La connexion, elle, n'est jamais bornée — un agent
// togolais s'authentifie quel que soit le poste tenu ici.
app.get('/api/users', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), (req, res) => {
  const retenue = instances.courante(req.user, loadConfig);
  res.json(instances.utilisateursDe(auth.getUsers(), retenue, loadConfig).map(auth.publicUser));
});

// Un compte ne s'administre que depuis son instance. Le super-administrateur
// régional passe partout — c'est sa fonction ; les autres, y compris le
// national et l'administrateur AAC, ne touchent qu'aux comptes de la leur. La
// liste était déjà cloisonnée ; sans cette garde, un identifiant connu suffisait
// à contourner le cloisonnement.
function memeInstance(req, cible) {
  if (instances.estRegional(req.user)) return true;
  return instances.de(cible, loadConfig) === instances.courante(req.user, loadConfig);
}

// Instance à laquelle rattacher un compte : celle que le créateur regarde, ou
// celle qu'un super-administrateur régional désigne expressément.
function instanceVoulue(req) {
  const demandee = String((req.body || {}).instance || '').trim();
  if (demandee && instances.estRegional(req.user)
      && instances.liste(loadConfig).includes(demandee)) return demandee;
  return instances.courante(req.user, loadConfig);
}

// Portée d'un super-administrateur. Seul un régional en désigne un autre :
// sans cette garde, un national se donnerait le dispositif entier.
function porteeVoulue(req) {
  const demandee = String((req.body || {}).portee || '').trim();
  if (!instances.estRegional(req.user)) return 'nationale';
  return instances.PORTEES.includes(demandee) ? demandee : 'nationale';
}

app.post('/api/users', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), valider({
  email: { type: 'texte', requis: true, max: 160 },
  nom: { type: 'texte', requis: true, max: 80 },
  prenom: { type: 'texte', max: 80 },
  role: { type: 'texte', requis: true, max: 24 },
  modules: { type: 'liste', max: 20 },
  prestataire_id: { type: 'texte', max: 40 },
  // Portée d'un super-administrateur, et instance qu'il administre. Le second
  // n'est accepté que d'un régional : lui seul voit au-delà de la sienne.
  portee: { type: 'texte', max: 12 },
  instance: { type: 'texte', max: 60 },
}), asynchrone(async (req, res) => {
  const { nom, prenom, role, modules } = req.body || {};
  const username = String(req.body.email || '').trim().toLowerCase();
  if (!username || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) return res.status(400).json({ error: 'invalid_email' });
  if (!nom || !auth.ROLES.includes(role)) return res.status(400).json({ error: 'invalid' });
  if (auth.findUser(username)) return res.status(409).json({ error: 'exists' });
  // Mot de passe temporaire généré automatiquement par le système
  const tempPassword = auth.generatePassword(req.cfg);
  const { salt, hash } = auth.hashPassword(tempPassword);
  const nouveauCompte = {
    username,
    nom: String(nom),
    prenom: String(prenom || ''),
    email: username,
    fullName: `${nom} ${prenom || ''}`.trim(),
    role,
    // L'AAC qui ouvre le compte le tient : c'est dans sa liste qu'il figurera.
    // Un super-administrateur régional peut en désigner une autre — c'est ainsi
    // qu'on nomme le super-administrateur national d'un État.
    instance: instanceVoulue(req),
    // Portée de super-administration ; sans objet pour les autres rôles.
    ...(role === 'SUPERADMIN' ? { portee: porteeVoulue(req) } : {}),
    modules: Array.isArray(modules) ? modules : [],
    prestataire_id: String(req.body.prestataire_id || ''),
    salt,
    hash,
    active: true,
    locked: false,
    failedAttempts: 0,
    mustChange: true,
    tempExpiresAt: new Date(Date.now() + TEMP_PWD_TTL_MS).toISOString(),
    passwordChangedAt: new Date().toISOString(),
    passwordHistory: [{ salt, hash }],
    createdAt: new Date().toISOString(),
    createdBy: req.user.username,
  };
  // Un ajout, et une vérification de doublon **dans** la transformation : la
  // vérifier au-dehors laisserait passer deux créations simultanées du même
  // compte, chacune voyant l'annuaire d'avant l'autre.
  let doublon = false;
  await auth.modifierUsers((comptes) => {
    doublon = comptes.some((u) => u.username === username);
    return doublon ? comptes : [...comptes, nouveauCompte];
  });
  if (doublon) return res.status(409).json({ error: 'user_exists' });
  email.accountCreated({ to: username, name: `${nom} ${prenom || ''}`.trim(), username, password: tempPassword });
  await audit.log(req.user.username, 'UTILISATEUR_CREE', { cible: username, role });
  await auth.notify(`Utilisateur « ${username} » créé par ${req.user.username} — email d'identifiants envoyé.`, 'success');
  res.json({ ok: true });
}));

// ── Effacement d'un compte (droit à l'effacement) ──
// Jusqu'ici un compte se désactivait, jamais ne s'effaçait : le droit à
// l'effacement n'avait aucun moyen technique. Il en a un.
//
// Ce que l'effacement emporte : l'identité — nom, prénom, adresse, téléphone,
// fonction, photo —, l'empreinte du mot de passe et son historique, la fiche
// du répertoire du personnel qui s'y rattache, et les sessions ouvertes.
//
// Ce qu'il n'emporte pas, et ne peut pas emporter : les actes de surveillance
// déjà posés, et le journal d'audit. Le journal est chaîné : en retirer une
// entrée romprait la chaîne et détruirait la garantie même qu'il apporte. Les
// actes, eux, sont des actes d'autorité — ce qu'une AAC a constaté ne
// s'efface pas parce que son auteur quitte le service.
//
// L'identifiant de connexion y subsiste donc. C'est une limite assumée, et
// elle se justifie : ces traitements relèvent d'une obligation légale et d'une
// mission d'intérêt public, que l'effacement ne recouvre pas. Elle est écrite
// dans docs/SECURITE.md et dite à la personne qui demande.
app.delete('/api/users/:username', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  const users = auth.getUsers();
  const user = users.find((u) => u.username === req.params.username);
  if (!user) return res.status(404).json({ error: 'not_found' });
  if (!memeInstance(req, user)) return res.status(404).json({ error: 'not_found' });
  // On n'efface pas son propre compte : la demande passe par un autre
  // administrateur, qui en répond.
  if (user.username === req.user.username) return res.status(400).json({ error: 'self' });
  // Ni le dernier super-administrateur : l'application deviendrait ingouvernable.
  if (user.role === 'SUPERADMIN'
    && users.filter((u) => u.role === 'SUPERADMIN' && u.active).length <= 1) {
    return res.status(409).json({ error: 'dernier_superadmin' });
  }
  // Un effacement est irréversible : il se confirme par le mot de passe de
  // celui qui le demande, comme un changement d'identifiant.
  const moi = auth.findUser(req.user.username);
  if (!req.body || !req.body.adminPassword
    || !auth.checkPasswordPublic(moi, String(req.body.adminPassword))) {
    return res.status(403).json({ error: 'admin_password' });
  }

  // La fiche du répertoire du personnel porte les mêmes données : elle part
  // avec le compte, sans quoi l'effacement n'en serait pas un.
  const personnel = referentiels.getAll().inspecteurs || [];
  const fiche = personnel.find((p) => p.user_id === user.username
    || String(p.email || '').toLowerCase() === String(user.email || user.username).toLowerCase());
  if (fiche) await referentiels.deleteItem('inspecteurs', fiche.id);

  // Les sessions ouvertes tombent : un compte effacé ne doit pas survivre
  // dans un onglet resté ouvert.
  for (const [jeton, s] of auth.sessions) if (s.username === user.username) auth.sessions.delete(jeton);

  await auth.modifierUsers((comptes) => comptes.filter((u) => u.username !== user.username));
  // L'effacement est lui-même un acte, et il se trace — l'identifiant y figure,
  // c'est ce qui rend l'opération redevable.
  await audit.log(req.user.username, 'COMPTE_EFFACE', {
    cible: user.username, role: user.role, fiche_personnel: fiche ? fiche.id : null,
  });
  await auth.notify(`Compte « ${user.username} » effacé.`, 'info');
  return res.json({ ok: true, efface: user.username, fiche_personnel_effacee: !!fiche });
}));

app.put('/api/users/:username', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  const avant = auth.findUser(req.params.username);
  if (!avant) return res.status(404).json({ error: 'not_found' });
  // Une **copie** : muter l'instantané de la requête le rendrait faux pour la
  // suite du gestionnaire, et surtout pour ce qui s'y compare.
  const user = { ...avant };
  const identifiantOrigine = avant.username;
  // Hors de son instance, le compte est aussi introuvable qu'inexistant : le
  // dire autrement révélerait qui existe ailleurs.
  if (!memeInstance(req, user)) return res.status(404).json({ error: 'not_found' });
  const { action } = req.body || {};
  if (action === 'unlock') {
    user.locked = false;
    user.failedAttempts = 0;
    await audit.log(req.user.username, 'COMPTE_DEBLOQUE', { cible: user.username });
  } else if (action === 'toggle-active') {
    if (user.username === req.user.username) return res.status(400).json({ error: 'self' });
    // Un Admin AAC ne peut pas désactiver un autre Admin AAC ni un SuperAdmin
    if (req.user.role === 'ADMIN' && (user.role === 'ADMIN' || user.role === 'SUPERADMIN')) return res.status(403).json({ error: 'forbidden_target' });
    user.active = !user.active;
    await audit.log(req.user.username, user.active ? 'COMPTE_ACTIVE' : 'COMPTE_DESACTIVE', { cible: user.username });
  } else if (action === 'reset-password') {
    // Nouveau mot de passe temporaire généré automatiquement + email
    const tempPassword = auth.generatePassword(req.cfg);
    const { salt, hash } = auth.hashPassword(tempPassword);
    user.salt = salt;
    user.hash = hash;
    user.mustChange = true;
    user.tempExpiresAt = new Date(Date.now() + TEMP_PWD_TTL_MS).toISOString();
    user.passwordChangedAt = new Date().toISOString();
    email.passwordReset({ to: user.email || user.username, name: user.fullName || user.username, username: user.username, password: tempPassword });
    await audit.log(req.user.username, 'MOT_DE_PASSE_REINITIALISE', { cible: user.username });
    await auth.notify(`Mot de passe réinitialisé pour « ${user.username} » — email envoyé.`, 'info');
  } else if (action === 'set-modules') {
    if (req.user.role !== 'SUPERADMIN') return res.status(403).json({ error: 'forbidden' });
    user.modules = Array.isArray(req.body.modules) ? req.body.modules : [];
    await audit.log(req.user.username, 'ACCES_MODULES_MODIFIE', { cible: user.username, modules: user.modules });
  } else if (action === 'set-prestataire') {
    if (req.user.role !== 'SUPERADMIN') return res.status(403).json({ error: 'forbidden' });
    user.prestataire_id = String(req.body.prestataire_id || '');
    await audit.log(req.user.username, 'PRESTATAIRE_MODIFIE', { cible: user.username, prestataire: user.prestataire_id });
  } else if (action === 'edit') {
    if (req.user.role !== 'SUPERADMIN') return res.status(403).json({ error: 'forbidden' });
    const b = req.body;
    const newUsername = String(b.email || '').trim().toLowerCase();
    // Tout changement d'identifiant (email) exige la confirmation du mot de passe du SuperAdmin
    if (newUsername && newUsername !== user.username) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newUsername)) return res.status(400).json({ error: 'invalid_email' });
      if (auth.findUser(newUsername)) return res.status(409).json({ error: 'exists' });
      const me = auth.findUser(req.user.username);
      if (!b.adminPassword || !auth.checkPasswordPublic(me, String(b.adminPassword))) return res.status(403).json({ error: 'admin_password' });
      const oldU = user.username;
      user.username = newUsername;
      user.email = newUsername;
      await audit.log(req.user.username, 'IDENTIFIANT_MODIFIE', { ancien: oldU, nouveau: newUsername });
    }
    for (const k of ['nom', 'prenom', 'telephone', 'fonction']) if (typeof b[k] === 'string') user[k] = b[k];
    if (typeof b.prestataire_id === 'string') user.prestataire_id = b.prestataire_id;
    if (auth.ROLES.includes(b.role)) user.role = b.role;
    // Portée de super-administration et instance rattachée : seul un régional
    // les désigne, et un compte qui n'est plus super-administrateur n'en garde
    // pas la trace.
    if (instances.estRegional(req.user)) {
      if (user.role === 'SUPERADMIN' && instances.PORTEES.includes(String(b.portee || ''))) {
        user.portee = String(b.portee);
      } else if (user.role !== 'SUPERADMIN') {
        delete user.portee;
      }
      const inst = String(b.instance || '').trim();
      if (inst && instances.liste(loadConfig).includes(inst)) user.instance = inst;
    }
    user.fullName = `${user.nom || ''} ${user.prenom || ''}`.trim() || user.fullName;
    await audit.log(req.user.username, 'UTILISATEUR_MODIFIE', {
      cible: user.username, portee: user.portee || '', instance: user.instance || '',
    });
  } else {
    return res.status(400).json({ error: 'invalid_action' });
  }
  // Seuls les champs que ce gestionnaire a changés sont reportés sur la version
  // que la base porte. Réécrire l'enregistrement entier remettrait à zéro, par
  // exemple, le décompte de tentatives infructueuses qu'une connexion
  // concurrente vient d'incrémenter — et le compte cesserait de se bloquer.
  const changes = auth.champsChanges(avant, user);
  await auth.modifierUsers((comptes) => comptes.map(
    (u) => (u.username === identifiantOrigine ? { ...u, ...changes } : u),
  ));
  res.json({ ok: true, user: auth.publicUser(user) });
}));

// Générer un équivalent dans la Liste du personnel de l'Administration (référentiel inspecteurs)
app.post('/api/users/:username/to-personnel', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  const user = auth.findUser(req.params.username);
  if (!user || !memeInstance(req, user)) return res.status(404).json({ error: 'not_found' });
  const em = (user.email || user.username).toLowerCase();
  const existing = (referentiels.getAll().inspecteurs || []).find((p) => (p.email || '').toLowerCase() === em);
  if (existing) return res.status(409).json({ error: 'exists' });
  const rec = await referentiels.createItem('inspecteurs', {
    ref_personnel: '', nom: user.nom || '', prenom: user.prenom || '', numero_inspecteur: '',
    email: user.email || user.username, telephone: user.telephone || '', specialite: '',
    est_inspecteur: 'non', domaines: [], specialites: [], niveau_qualification: '', statut: 'actif', user_id: user.username,
  }, instances.de(user, loadConfig));
  await audit.log(req.user.username, 'PERSONNEL_GENERE', { cible: user.username });
  res.json({ ok: true, record: rec });
}));

app.get('/api/emails', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  res.json((await email.list()).slice(-50).reverse());
}));

app.get('/api/emails/verify', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  res.json(await email.verify());
}));

// ── Journal d'audit ──
app.get('/api/audit', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  res.json((await audit.list()).slice(-500).reverse());
}));

app.get('/api/audit/verify', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  res.json(await audit.verifyChain());
}));

// ── Durées de conservation (fiche technique §5.2) ──
// Ce que l'application garde, combien de temps, et pourquoi. La première
// question d'un contrôle, et jusqu'ici elle n'avait pas de réponse.
app.get('/api/retention', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  res.json(await retention.etat(loadConfig()));
}));

// L'application de la politique. À blanc par défaut : effacer des données est
// un geste délibéré, et il laisse une trace au journal — lequel, justement,
// n'est jamais purgé mais archivé.
app.post('/api/retention/purger', requireAuth, requireRole('SUPERADMIN'), enveloppe, asynchrone(async (req, res) => {
  const appliquer = (req.body || {}).appliquer === true;
  const rapport = await retention.appliquer(loadConfig(), { appliquer });
  if (appliquer) {
    await audit.log(req.user.username, 'RETENTION_APPLIQUEE', {
      actes: rapport.actes.map((a) => ({
        collection: a.collection, action: a.action, retirees: a.retirees || 0, archivees: a.archivees || 0,
      })),
    });
  }
  res.json(rapport);
}));

// ── Notifications ──
app.get('/api/notifications', requireAuth, asynchrone(async (req, res) => {
  res.json((await magasin.load('notifications', [])).slice(-30).reverse());
}));

app.post('/api/notifications', requireAuth, asynchrone(async (req, res) => {
  const message = String((req.body && req.body.message) || '').slice(0, 300);
  if (!message) return res.status(400).json({ error: 'invalid' });
  await auth.notify(message, (req.body && req.body.type) || 'info');
  res.json({ ok: true });
}));

// ── Configuration (SUPERADMIN) ──
app.get('/api/config', requireAuth, requireRole('SUPERADMIN'), (req, res) => {
  const cfg = loadConfig();
  const retenue = instances.courante(req.user, loadConfig);
  // « Détails sur l'Administration » : celle de l'instance regardée, non celle
  // du fichier de configuration — qui n'est que l'identité installée ici.
  res.json({
    ...cfg,
    aac: instances.aac(req.user, loadConfig),
    instance: { ...cfg.instance, etat: retenue || cfg.instance.etat },
    instance_locale: instances.locale(loadConfig),
    instance_vue: instances.etat(req.user, loadConfig),
  });
});

app.put('/api/config', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  const { instance, security, replication, aac } = req.body || {};
  // « Détails sur l'Administration » : chaque État a la sienne. Celle de
  // l'instance installée ici reste au fichier de configuration, avec le reste
  // de son paramétrage ; celle des autres est tenue dans le magasin du socle.
  const retenue = instances.courante(req.user, loadConfig);
  const ailleurs = !!retenue && retenue !== instances.locale(loadConfig);
  if (aac && ailleurs) await instances.definirAac(retenue, aac);
  const cfg = await saveConfig((c) => {
    reporterReglages(c, { instance: ailleurs ? null : instance, security, replication, aac: ailleurs ? null : aac });
  });
  await audit.log(req.user.username, 'CONFIGURATION_MODIFIEE', { instance: retenue || '(régionale)' });
  await auth.notify(`Configuration modifiée par ${req.user.username}.`, 'info');
  res.json({ ok: true, config: { ...cfg, aac: instances.aac(req.user, loadConfig) } });
}));

// Reporte sur la configuration ce que l'écran envoie : les seuls champs connus,
// et rien de ce que la page ajouterait.
function reporterReglages(cfg, { instance, security, replication, aac }) {
  if (aac) {
    cfg.aac = cfg.aac || {};
    for (const key of instances.CHAMPS_AAC) {
      if (typeof aac[key] === 'string') cfg.aac[key] = aac[key];
    }
  }
  // Le bloc « instance » nomme l'État installé ici : au poste d'un autre, on
  // ne le réécrit pas — l'appelant ne le passe pas —, sinon régler l'identité du
  // Togo déplacerait le déploiement tout entier.
  if (instance) {
    Object.assign(cfg.instance, {
      etat: instance.etat, codeEtat: instance.codeEtat, defaultLang: instance.defaultLang,
    });
  }
  if (security) {
    for (const key of ['passwordMinLength', 'passwordMaxAgeDays', 'maxFailedAttempts', 'sessionTimeoutMinutes', 'passwordHistoryCount']) {
      const n = parseInt(security[key], 10);
      if (!Number.isNaN(n) && n > 0) cfg.security[key] = n;
    }
    for (const key of ['singleSession', 'forceChangeOnFirstLogin', 'mfaEnabled']) {
      if (typeof security[key] === 'boolean') cfg.security[key] = security[key];
    }
  }
  if (replication) {
    if (typeof replication.enabled === 'boolean') cfg.replication.enabled = replication.enabled;
    if (replication.centralUrl) cfg.replication.centralUrl = String(replication.centralUrl);
  }
}

// ── Référentiels du portail (Configuration PESSCO) ──
// Servis dans la vue de l'instance regardée : ses organismes, ses inspecteurs,
// son organisation et sa réglementation ; la taxinomie et les nomenclatures,
// communes à l'Union, restent entières.
app.get('/api/referentiels', requireAuth, (req, res) => {
  res.json(instances.refs(req.user, loadConfig));
});

app.post('/api/referentiels/:coll', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  const record = await referentiels.createItem(req.params.coll, req.body || {},
    instances.courante(req.user, loadConfig));
  if (!record) return res.status(404).json({ error: 'unknown_collection' });
  if (record.error) return res.status(409).json({ error: record.error });
  await audit.log(req.user.username, 'REFERENTIEL_AJOUT', { collection: req.params.coll, id: record.id });
  res.json({ ok: true, record });
}));

app.put('/api/referentiels/:coll/:id', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  const record = await referentiels.updateItem(req.params.coll, req.params.id, req.body || {});
  if (!record) return res.status(404).json({ error: 'not_found' });
  if (record.error) return res.status(409).json({ error: record.error });
  await audit.log(req.user.username, 'REFERENTIEL_MODIFIE', { collection: req.params.coll, id: req.params.id });
  res.json({ ok: true, record });
}));

app.delete('/api/referentiels/:coll/:id', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  const removed = await referentiels.deleteItem(req.params.coll, req.params.id);
  if (!removed) return res.status(404).json({ error: 'not_found' });
  await audit.log(req.user.username, 'REFERENTIEL_SUPPRIME', { collection: req.params.coll, id: req.params.id, supprimes: removed });
  res.json({ ok: true, removed });
}));

// Contrôle d'intégrité : enregistrements dont le parent a été supprimé
app.get('/api/referentiels/orphans', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  res.json({ orphans: await referentiels.orphans(false) });
}));
app.post('/api/referentiels/orphans/purge', requireAuth, requireRole('SUPERADMIN'), asynchrone(async (req, res) => {
  const removed = await referentiels.orphans(true);
  await audit.log(req.user.username, 'REFERENTIELS_PURGE_ORPHELINS', removed);
  res.json({ ok: true, removed });
}));

// Lecture d'une seule collection : les modules n'ont pas à charger tout le
// référentiel pour un besoin ciblé. Déclarée après /orphans, qui est une
// route fixe et doit rester prioritaire.
app.get('/api/referentiels/:coll', requireAuth, (req, res) => {
  const all = instances.refs(req.user, loadConfig);
  if (!Object.prototype.hasOwnProperty.call(all, req.params.coll)) {
    return res.status(404).json({ error: 'unknown_collection' });
  }
  res.json(all[req.params.coll]);
});

// « activites » = collection virtuelle regroupant Domaines / Secteurs / Sous-activités / Thèmes
const ACT_SHEETS = ['domaines', 'secteurs', 'sous_activites', 'themes_supervision'];
const SHEET_NAME = { domaines: 'Domaines', secteurs: 'Secteurs', sous_activites: 'Sous-activites', themes_supervision: 'Themes' };

// ── Import / Export Excel des référentiels ──
function collsFor(coll) {
  return coll === 'activites' ? ACT_SHEETS : (IMPORT_COLS[coll] ? [coll] : null);
}
// Les fichiers Excel manipulent des CODES, jamais les identifiants techniques :
// la colonne « domaine_id » est exportée/importée sous l'intitulé « domaine »
// et contient le code du domaine. Un export est donc réimportable tel quel.
const FK_TO_COLL = { domaine_id: 'domaines', secteur_id: 'secteurs', sous_activite_id: 'sous_activites' };
const FK_HEADER = { domaine_id: 'domaine', secteur_id: 'secteur', sous_activite_id: 'sous_activite' };
const headerFor = (c) => FK_HEADER[c] || c;

// id → code (pour l'export)
function codeOf(all, coll, id) {
  const r = (all[coll] || []).find((x) => x.id === id);
  return r ? r.code || '' : '';
}
// code → id (pour l'import) ; accepte aussi un identifiant brut par tolérance
function idOfCode(all, coll, value) {
  const v = String(value == null ? '' : value).trim();
  if (!v) return '';
  const byCode = (all[coll] || []).find((x) => referentiels.normCode(x.code) === referentiels.normCode(v));
  if (byCode) return byCode.id;
  const byId = (all[coll] || []).find((x) => x.id === v);
  return byId ? byId.id : '';
}

function sheetify(colName, rows, all) {
  const cols = IMPORT_COLS[colName];
  const header = cols.map(headerFor);
  const body = rows.map((r) => cols.map((c) => {
    if (FK_TO_COLL[c]) return codeOf(all, FK_TO_COLL[c], r[c]);
    const v = r[c];
    return v == null ? '' : Array.isArray(v) ? v.join(', ') : v;
  }));
  const ws = XLSX.utils.aoa_to_sheet([header, ...body]);
  ws['!cols'] = header.map((h) => ({ wch: Math.max(14, Math.min(40, h.length + 10)) }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(body.length, 1), c: header.length - 1 } }) };
  return ws;
}
function sendWorkbook(res, coll, withData, filename) {
  const sheets = collsFor(coll);
  const all = referentiels.getAll();
  const wb = XLSX.utils.book_new();
  sheets.forEach((s) => XLSX.utils.book_append_sheet(wb, sheetify(s, withData ? (all[s] || []) : [], all), SHEET_NAME[s] || s));
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buf);
}

app.get('/api/referentiels/:coll/export', requireAuth, (req, res) => {
  if (!collsFor(req.params.coll)) return res.status(404).json({ error: 'unknown_collection' });
  sendWorkbook(res, req.params.coll, true, `${req.params.coll}.xlsx`);
});

app.get('/api/referentiels/:coll/template', requireAuth, (req, res) => {
  if (!collsFor(req.params.coll)) return res.status(404).json({ error: 'unknown_collection' });
  sendWorkbook(res, req.params.coll, false, `modele_${req.params.coll}.xlsx`);
});

app.post('/api/referentiels/:coll/import', requireAuth, requireRole('SUPERADMIN', 'ADMIN'), asynchrone(async (req, res) => {
  const sheets = collsFor(req.params.coll);
  if (!sheets) return res.status(404).json({ error: 'unknown_collection' });
  const b64 = String((req.body && req.body.fileB64) || '').split(',').pop();
  if (!b64) return res.status(400).json({ error: 'no_file' });
  const contenu = Buffer.from(b64, 'base64');
  if (contenu.length > TAILLE_CLASSEUR_MAX) return res.status(413).json({ error: 'fichier_trop_volumineux' });
  let wb;
  try { wb = XLSX.read(contenu, { type: 'buffer' }); }
  catch (e) { return res.status(400).json({ error: 'parse_error' }); }
  // Le code fait office de clé : une ligne dont le code existe déjà est mise à
  // jour, jamais dupliquée. Les feuilles sont traitées dans l'ordre parent →
  // enfant pour que les codes parents créés soient résolvables.
  const added = {};
  const updated = {};
  const errors = [];
  // Des boucles, et non des `forEach` : les écritures du référentiel sont
  // asynchrones depuis qu'il vit en base, et un `forEach` les lancerait sans
  // les attendre — les feuilles parent/enfant se croiseraient, les codes
  // parents ne seraient pas encore résolvables, et le compte rendu serait faux.
  for (const [i, coll] of sheets.entries()) {
    const cols = IMPORT_COLS[coll];
    // feuille par nom, sinon par position
    const wsName = wb.SheetNames.find((n) => n === (SHEET_NAME[coll] || coll)) || wb.SheetNames[sheets.length > 1 ? i : 0];
    const ws = wb.Sheets[wsName];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
    for (const [n, raw] of rows.entries()) {
      const all = referentiels.getAll();
      const item = {};
      let hasData = false;
      let rowError = null;
      for (const c of cols) {
        // accepte l'intitulé « domaine » comme « domaine_id »
        let v = raw[headerFor(c)];
        if (v === undefined) v = raw[c];
        if (v === undefined) v = '';
        if (typeof v === 'string') v = v.trim();
        if (c === 'domaines') {
          v = String(v).split(',').map((s) => s.trim()).filter(Boolean);
        } else if (FK_TO_COLL[c] && v !== '') {
          const resolved = idOfCode(all, FK_TO_COLL[c], v);
          if (!resolved) rowError = `${SHEET_NAME[coll] || coll} ligne ${n + 2} : ${headerFor(c)} « ${v} » introuvable`;
          v = resolved;
        }
        if (v !== '' && !(Array.isArray(v) && !v.length)) hasData = true;
        item[c] = v;
      }
      if (!hasData) continue;
      if (rowError) { errors.push(rowError); continue; }
      if (cols.includes('statut') && !item.statut) item.statut = 'actif';

      // Upsert sur le code lorsque la collection en possède un
      const existing = referentiels.CODE_KEYED.includes(coll)
        ? referentiels.findByCode(coll, item.code, null, all)
        : null;
      if (existing) {
        const r = await referentiels.updateItem(coll, existing.id, item);
        if (r && r.error) errors.push(`${SHEET_NAME[coll] || coll} ligne ${n + 2} : ${r.error}`);
        else updated[coll] = (updated[coll] || 0) + 1;
        continue;
      }
      const r = await referentiels.createItem(coll, item, instances.courante(req.user, loadConfig));
      if (r && r.error) errors.push(`${SHEET_NAME[coll] || coll} ligne ${n + 2} : ${r.error === 'code_required' ? 'code manquant' : r.error}`);
      else added[coll] = (added[coll] || 0) + 1;
    }
  }
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  await audit.log(req.user.username, 'REFERENTIEL_IMPORT', {
    collection: req.params.coll, ajouts: sum(added), maj: sum(updated), erreurs: errors.length,
  });
  res.json({ ok: true, imported: sum(added) + sum(updated), added: sum(added), updated: sum(updated), detail: { added, updated }, errors });
}));

// ── Statistiques du portail ──
app.get('/api/stats', requireAuth, asynchrone(async (req, res) => {
  const users = auth.getUsers();
  const enabled = Object.values(req.cfg.modules).filter(Boolean).length;
  res.json({
    users: users.filter((u) => u.active).length,
    modulesEnabled: enabled,
    modulesTotal: MODULES.length,
    auditEntries: (await audit.list()).length,
  });
}));

// ── Montage des modules ──
// Découverte des manifestes, middleware d'audit par préfixe d'API, puis
// `register`. Le socle ne connaît aucun module en particulier.
MODULES_MONTES = moduleLoader.mount(
  app,
  { requireAuth, requireRole, auth, loadConfig, audit, referentiels, services },
  moduleAudit,
);

// ── Frontend ──
// Session expirée : les modules renvoient le navigateur sur « /login », que
// rien ne servait — l'écran devenait un « Cannot GET /login » d'Express, là où
// l'on attendait la page de connexion. Une redirection y mène.
app.get(['/login', '/login/'], (req, res) => res.redirect('/login.html'));

// ── Fichiers statiques compressés (PERF-01) ──
// express.static sert en flux : le middleware de compression, qui enveloppe
// res.send, ne le voit pas. Les fichiers texte sont donc compressés ici, une
// fois, et gardés en mémoire tant que leur date de modification ne change pas.
const RACINE_PUBLIC = path.join(__dirname, 'public');
const TEXTE_STATIQUE = /\.(js|css|html|json|svg|map|webmanifest)$/i;
const cacheGzip = new Map();     // chemin -> { mtimeMs, corps, type }

const TYPES = {
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.map': 'application/json; charset=utf-8',
  // Sans ce type, le navigateur refuse le manifeste et l'application
  // n'est pas installable — le mode dégradé des TDR commence là.
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

if (process.env.OASIS_COMPRESSION !== '0') {
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (!TEXTE_STATIQUE.test(req.path) || req.path.includes('..')) return next();
    if (!/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return next();

    // Une adresse peut porter une séquence d'échappement malformée — « %zz » —
    // et le décodage lève alors. Sans cette garde, la requête finissait en
    // erreur serveur là où elle ne mérite qu'un « fichier absent » : c'est ce
    // que rend la même adresse quand le client n'accepte pas la compression.
    let demande;
    try { demande = decodeURIComponent(req.path); } catch { return next(); }
    const chemin = path.join(RACINE_PUBLIC, demande);
    // La borne inclut le séparateur : sans lui, un répertoire voisin dont le
    // nom commence par « public » passerait pour un sous-dossier de celui-ci.
    if (chemin !== RACINE_PUBLIC && !chemin.startsWith(RACINE_PUBLIC + path.sep)) return next();
    let stat;
    try { stat = fs.statSync(chemin); } catch { return next(); }
    if (!stat.isFile() || stat.size < SEUIL_COMPRESSION) return next();

    let entree = cacheGzip.get(chemin);
    if (!entree || entree.mtimeMs !== stat.mtimeMs) {
      entree = {
        mtimeMs: stat.mtimeMs,
        corps: zlib.gzipSync(fs.readFileSync(chemin)),
        type: TYPES[path.extname(chemin).toLowerCase()] || 'application/octet-stream',
      };
      cacheGzip.set(chemin, entree);
    }
    res.setHeader('Content-Type', entree.type);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', `W/"${stat.size}-${Math.round(stat.mtimeMs)}-gz"`);
    // Les pages HTML se revalident toujours : elles listent les scripts du
    // module, et une coquille gardée en cache pendant qu'un script nouveau
    // apparaît donne une page à moitié chargée — un menu présent dont l'écran
    // ne s'ouvre pas.
    const estHtml = path.extname(chemin).toLowerCase() === '.html';
    // Le service worker et le manifeste ne dorment jamais en cache : c'est le
    // service worker qui décide de ce qui est gardé, et un déploiement doit
    // pouvoir le remplacer tout de suite. Gardé une heure, il servirait
    // l'ancienne réserve pendant une heure.
    const estSocle = req.path === '/sw.js' || req.path === '/manifest.webmanifest';
    res.setHeader('Cache-Control',
      EN_PRODUCTION && !estHtml && !estSocle ? 'public, max-age=3600' : 'no-cache');
    if (req.headers['if-none-match'] === res.getHeader('ETag')) return res.status(304).end();
    return res.end(req.method === 'HEAD' ? undefined : entree.corps);
  });
}

// Fichiers statiques non compressés (images, polices, petits fichiers) :
// cache court en production, revalidation par ETag.
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: EN_PRODUCTION ? '1h' : 0,
  etag: true,
  lastModified: true,
  // Même règle que pour les fichiers compressés : la coquille HTML se
  // revalide, le reste peut dormir en cache.
  setHeaders: (res, chemin) => {
    const base = path.basename(chemin);
    if (base === 'manifest.webmanifest') {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    }
    if (path.extname(chemin).toLowerCase() === '.html' || base === 'sw.js' || base === 'manifest.webmanifest') {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// ── Dernier filet (SEC-09) ──
// Une exception qui échappe à une route ne doit pas rendre au navigateur la
// trace d'exécution du serveur : elle nomme les fichiers, les fonctions et
// parfois les valeurs en cours. Le gestionnaire par défaut d'Express la rend
// pourtant hors production, et l'application tourne aussi en recette. Elle est
// donc inscrite au journal de l'exploitant, et l'appelant reçoit une erreur
// normalisée, comme les autres.
//
// Le journal d'audit en garde trace lui aussi : une erreur répétée sur une
// même route est un signal, et le journal est ce qu'on relit après coup.
// eslint-disable-next-line no-unused-vars
app.use(async (err, req, res, next) => {
  const reference = crypto.randomBytes(4).toString('hex');
  trace.erreur('exception non rattrapée', {
    reference, methode: req.method, chemin: req.path, erreur: err,
  });
  try {
    await audit.log((req.user || {}).username || 'anonyme', 'ERREUR_SERVEUR', {
      reference, methode: req.method, chemin: req.path, message: err && err.message,
    });
  } catch (e) { /* le journal ne doit pas masquer l'erreur d'origine */ }
  if (res.headersSent) return next(err);
  return res.status(500).json({ error: 'erreur_serveur', reference });
});

// ── Le bon magasin, ou pas de service ──
// Un répertoire qui a servi la base garde les fichiers du jour de la bascule.
// Relancé sans `DATABASE_URL`, le serveur les servirait comme si de rien n'était.
try {
  if (!process.env.DATABASE_URL) require('./src/regime').verifierFichiers(DATA_DIR_SONDE);
} catch (e) {
  trace.erreur(`démarrage refusé — ${e.message}`, { repertoire: DATA_DIR_SONDE, code: e.code });
  process.exit(1);
}

// ── Un seul processus par répertoire de données (ADR-001) ──
// Le magasin par fichiers n'a pas de verrou : deux processus sur le même
// répertoire s'effacent l'un l'autre en silence. C'est la condition qui rend
// les fichiers acceptables ; elle était tacite, elle est désormais tenue.
try {
  const v = verrou.poserEtTenir(DATA_DIR_SONDE, {
    // Le verrou n'est plus le nôtre : un autre démarrage nous a crus morts et
    // sert le même répertoire. Continuer, c'est s'effacer l'un l'autre.
    perdu: (tenant) => {
      trace.erreur('verrou du répertoire de données perdu — un autre processus le tient ; arrêt',
        { repertoire: DATA_DIR_SONDE, tenant: tenant ? `${tenant.pid}@${tenant.machine}` : null });
      process.exit(1);
    },
  });
  if (v.repris) {
    trace.alerte(v.etranger
      ? 'verrou d’une autre machine repris — il ne battait plus : conteneur recréé après un arrêt brutal'
      : 'verrou périmé repris — le processus précédent s’est arrêté brutalement',
    { precedent: v.repris.pid, machine: v.repris.machine, depuis: v.repris.debut });
  }
  if (v.leve) trace.alerte('verrou du répertoire de données levé par OASIS_VERROU=0');
} catch (e) {
  trace.erreur(`démarrage refusé — ${e.message}`, { repertoire: DATA_DIR_SONDE, code: e.code });
  process.exit(1);
}

const PORT = process.env.PORT || 4750;
// L'authentification multifacteur doit être active en production : elle ne
// l'est pas par défaut, et un démarrage silencieux laisserait la décision se
// perdre. Ici elle se voit, et le journal la retient.
async function controlerMfa() {
  if (EN_PRODUCTION && !mfaActive(loadConfig())) {
    trace.alerte("authentification multifacteur désactivée en production",
      { remede: 'security.mfaEnabled au paramétrage, ou OASIS_MFA=1' });
    await audit.log('système', 'MFA_DESACTIVEE_EN_PRODUCTION', {});
  }
// L'inverse est plus dangereux encore : l'authentification multifacteur active
// et aucune messagerie joignable ferme l'application à tout le monde — le code
// à usage unique part vers un serveur qui n'existe pas. Le démarrage le dit
// haut, avant que le premier agent s'y heurte.
  if (EN_PRODUCTION && mfaActive(loadConfig())) {
    const m = email.messagerieCredible();
    if (!m.ok) {
      trace.alerte('authentification multifacteur active, messagerie injoignable — nul ne pourra se connecter',
        { motif: m.motif, remede: 'OASIS_SMTP_HOST, OASIS_SMTP_PORT, OASIS_SMTP_USER, OASIS_SMTP_PASS' });
      await audit.log('système', 'MFA_SANS_MESSAGERIE', { motif: m.motif });
    } else {
      trace.info('authentification multifacteur active', { messagerie: m.hote });
    }
  }
}
// L'heure des journaux, et la preuve qu'elle vaut quelque chose (fiche
// technique §3.3). Un journal inaltérable dont les dates dérivent est
// inaltérable et faux à la fois : la chaîne SHA-256 scelle l'heure écrite, non
// l'heure vraie. La vérification ne corrige rien — elle témoigne, et le
// journal garde son témoignage.
// Le magasin est préparé **une fois**, et cette promesse est ce que tout ce qui
// écrit au démarrage attend. La vérification d'horloge interroge le réseau et
// peut prendre plusieurs secondes : elle ne bloque donc pas l'écoute, mais son
// inscription au journal, elle, ne peut pas partir avant que les tables
// existent. Sans cette attente, l'entrée était perdue — et le `catch` de fin la
// perdait sans rien dire.
//
// L'instantané est pris aussitôt : `loadConfig` et `instances` lisent dedans, et
// les contrôles de démarrage les lisent avant toute requête.
//
// En base, deux choses avant elle : la reprise a été faite, et le répertoire
// garde la marque de ce régime (`src/regime.js`).
const MAGASIN_PRET = magasin.preparer().then(async (enBase) => {
  if (enBase) {
    const regime = require('./src/regime');
    regime.verifierReprise(DATA_DIR_SONDE, await magasin.load('users', undefined));
    regime.marquer(DATA_DIR_SONDE);
  }
  return require('./src/instantane').rafraichir();
});

// ── L'état des sauvegardes, dit au démarrage puis chaque jour ──
//
// Au démarrage, parce que c'est le moment où un exploitant regarde les traces.
// Et chaque jour, parce qu'un serveur qui tourne des semaines n'aurait dit la
// chose **qu'une fois, le jour où elle était encore vraie** : une planification
// qui se défait le surlendemain ne produirait aucune ligne.
//
// `unref()` : ce minuteur ne doit pas retenir le processus à l'arrêt. Sans lui,
// chaque serveur du harnais de contrôle resterait vivant jusqu'à son échéance.
if (process.env.OASIS_SONDE_SAUVEGARDES !== '0') {
  sauvegardes.tracer(trace);
  setInterval(() => sauvegardes.tracer(trace), 24 * 3600 * 1000).unref();
}

// ── La sauvegarde lancée d'ici, quand personne d'autre ne peut la lancer ──
// Éteinte par défaut : voir `src/sauvegarde-planifiee.js`. Une valeur illisible
// arrête le démarrage — l'ignorer laisserait croire l'instance sauvegardée.
try {
  const planifiee = require('./src/sauvegarde-planifiee').creer({
    heures: process.env.OASIS_SAUVEGARDE_AUTO_H,
    jours: process.env.OASIS_SAUVEGARDE_JOURS,
    dossier: sauvegardes.etat().dossier,
    trace,
    env: { ...process.env, OASIS_DATA_DIR: DATA_DIR_SONDE },
  });
  if (planifiee) MAGASIN_PRET.then(() => planifiee.demarrer(), () => { /* le démarrage le dira */ });
} catch (e) {
  trace.erreur(`démarrage refusé — ${e.message}`);
  process.exit(1);
}

MAGASIN_PRET.then(() => horloge.verifier(loadConfig())).then(async (h) => {
  ETAT_HORLOGE = h;
  await MAGASIN_PRET;
  if (h.verifiee && !h.derive) {
    trace.info('horloge vérifiée', { serveur: h.serveur, ecartMs: h.ecartMs });
    await audit.log('système', 'HORLOGE_VERIFIEE', { serveur: h.serveur, ecartMs: h.ecartMs });
    return;
  }
  trace.alerte(h.derive ? 'horloge dérivée' : "horodatage non vérifié", {
    motif: h.raison,
    remede: h.serveur
      ? 'synchroniser le système (chrony, ntpd, timesyncd) — ce serveur ne corrige pas l’heure'
      : 'déclarer temps.serveur au paramétrage, ou OASIS_TEMPS_SERVEUR',
  });
  await audit.log('système', h.derive ? 'HORLOGE_DERIVEE' : 'HORLOGE_NON_VERIFIEE',
    { serveur: h.serveur || '', ecartMs: h.ecartMs, motif: h.raison });
}).catch((e) => trace.erreur("état de l'horloge non consigné au journal", {
  detail: e.message,
  remede: "vérifier que le magasin répond — l'horloge elle-même ne lève pas",
}));


// ── L'amorçage précède l'écoute ──
//
// `seedAll` est asynchrone depuis qu'une collection peut vivre en base
// (ADR-002, jalon n° 9). Écouter avant qu'il soit fini servirait des listes
// vides que l'écran croirait — un amorçage à moitié posé ne se voit pas, il se
// lit comme une donnée absente.
//
// Un amorçage qui échoue arrête le démarrage plutôt que de servir une
// application incomplète : c'est un défaut de configuration, et il doit se lire
// au démarrage, non se découvrir à l'usage.
function ecouter() {
  // Écoute sur toutes les interfaces : les plateformes d'hébergement routent le
  // trafic vers le conteneur, une écoute sur la seule boucle locale y serait
  // injoignable.
  const serveur = app.listen(PORT, '0.0.0.0', () => {
    trace.info('serveur démarré', {
      port: Number(PORT),
      environnement: EN_PRODUCTION ? 'production' : (process.env.NODE_ENV || 'development'),
      modules: MODULES_MONTES.map((m) => m.code),
    });
  });

  // Le port déjà pris est l'ennui le plus courant au démarrage — le plus souvent
  // une instance oubliée, détachée de son terminal. La trace d'erreur de Node ne
  // le disait pas : elle se lit ici en clair, avec le geste qui la lève.
  serveur.on('error', (e) => {
    if (e.code !== 'EADDRINUSE') throw e;
    trace.erreur(`le port ${PORT} est déjà occupé : une autre instance tourne sans doute encore`, {
      retrouver: `lsof -nP -iTCP:${PORT} -sTCP:LISTEN`,
      puis: `l'arrêter et relancer, ou choisir un autre port : PORT=4751 npm run dev`,
    });
    process.exit(1);
  });
  return serveur;
}

MAGASIN_PRET
  // La table des sessions est chargée avant tout : `getSession` la lit de façon
  // synchrone, et une table vide refuserait toutes les sessions encore ouvertes.
  .then(async () => {
    const n = await auth.chargerSessions();
    if (n) trace.info('sessions reprises', { nombre: n });
  })
  // L'amorçage des comptes inscrit au journal : il attend donc le magasin.
  .then(() => auth.seedUsers(loadConfig()))
  .then(() => referentiels.seedReferentiels())
  // Les contrôles de démarrage inscrivent au journal : ils attendent donc que
  // le magasin soit prêt, et le démarrage les attend à son tour.
  .then(controlerMfa)
  // Reprise du format des journaux d'audit : le tableau JSON d'origine devient
  // une entrée par ligne, recopiée telle quelle — empreintes comprises, la
  // chaîne reste vérifiable. Idempotente : silencieuse une fois passée. Elle est
  // entrée dans cette chaîne le jour où les journaux sont passés en base.
  .then(async () => {
    for (const [quoi, faire] of [['socle', audit.reprendre], ['modules', moduleAudit.reprendre]]) {
      if (await faire()) trace.info("journal d'audit repris en lignes", { journal: quoi });
    }
  })
  // Reprise ponctuelle des enregistrements posés sous l'ancien nom du module
  // d'inspections sur aire de trafic. Idempotente : silencieuse une fois
  // passée. Elle est entrée dans cette chaîne le jour où le registre des
  // envois est passé en base : elle le reprend, donc elle attend.
  .then(() => require('./src/migration_ramp').migrer(loadConfig, saveConfig))
  .then(() => moduleLoader.seedAll(MODULES_MONTES))
  .then(ecouter)
  .catch((e) => {
    trace.erreur('amorçage interrompu : le serveur n’écoutera pas', {
      detail: e.message,
      // Un fichier de collection abîmé n'a rien à voir avec la base : le
      // remède est la restauration, que le message d'erreur nomme déjà.
      remede: e.code === 'COLLECTION_ILLISIBLE'
        ? 'restaurer le fichier nommé depuis la dernière archive (DEPLOYMENT.md, « Restaurer une archive ») ; ne pas l’effacer : la collection repartirait vide, et un annuaire effacé serait réamorcé'
        : e.code === 'REPRISE_A_FAIRE'
          ? 'lancer scripts/migrer-pg.js --verifier (DEPLOYMENT.md, « Passer une instance sur PostgreSQL »), ou retirer DATABASE_URL pour rester sur fichiers'
          : 'vérifier DATABASE_URL et que la base répond, ou retirer la variable pour rester sur fichiers',
    });
    process.exit(1);
  });
