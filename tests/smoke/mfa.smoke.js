// Authentification à deux facteurs — le réglage que rien n'éprouvait.
//
// La fiche technique l'exige en production (SEC-12), le démarrage refuse de se
// taire quand elle manque, et **aucun des 767 contrôles ne la traversait** : elle
// est désactivée dans la configuration d'essai, et personne n'avait posé
// `OASIS_MFA=1`.
//
// Le manque s'est vu en cherchant la prochaine collection à basculer :
// `mfa_challenges` était la plus isolée du socle — un seul fichier — mais la
// convertir sans filet n'aurait rien appris. D'où cette suite, écrite d'abord.
//
// ── Ce qui peut s'éprouver, et ce qui ne peut pas ──
//
// Le code à usage unique n'est pas récupérable dans l'application, et c'est
// voulu : le registre des envois retire le corps des messages à secret (SEC-11).
// Il l'est **dans la messagerie** : la suite écrit au sas de
// `messagerie-essai.js`, qui garde ce qui part. Les refus s'éprouvent comme
// avant — un code faux, un défi expiré, un plafond de tentatives, et le plafond
// **sous des essais parallèles** —, et le code lu au sas permet d'éprouver ce
// qui suit un code juste.
//
// ── Deux défauts que seul un code juste montrait ──
//
// Mesurés le 20 novembre 2026 en lisant le code puis en l'exerçant :
//
//   · le renvoi prenait le compte **dans le corps** : un défi posé pour un
//     compte, renvoyé avec le nom d'un autre, donnait un défi neuf pour
//     l'autre, sans son mot de passe ;
//   · le code juste ouvrait la session sans regarder si le compte avait été
//     bloqué, ou son instance désactivée, depuis le défi.
//
// ── Une adresse par scénario ──
//
// La limite de débit (`limiterAuth`) admet vingt essais par adresse et par
// quinze minutes, et la première partie de cette suite en emploie exactement
// vingt. Le serveur d'essai est donc lancé derrière un mandataire déclaré
// (`OASIS_TRUST_PROXY`, comme un hébergement), et chaque scénario qui suit parle
// depuis sa propre adresse (`X-Forwarded-For`, plage de documentation
// 203.0.113.0/24).
const { demarrer, verifier, bilan } = require('./harness');
const messagerie = require('./messagerie-essai');

const IDENTIFIANT = 'superadmin@anac.bj';
const MOT_DE_PASSE = 'Aerosup@2026!Uemoa';

module.exports = async function mfaSmoke(port) {
  console.log('\n── Authentification à deux facteurs ──');
  // `OASIS_MFA=1` force le réglage depuis l'environnement : c'est ce que fait un
  // hébergement, dont le fichier de configuration est cuit dans l'image.
  const boite = await messagerie.demarrer();
  const srv = await demarrer({ port, env: { OASIS_MFA: '1', OASIS_TRUST_PROXY: '1', ...boite.env } });
  try {
    // ── Le mot de passe seul n'ouvre plus de session ──
    const juste = await srv.appel('/api/login', {
      method: 'POST',
      body: JSON.stringify({ username: IDENTIFIANT, password: MOT_DE_PASSE }),
    });
    verifier('un mot de passe juste ne donne plus qu’un défi',
      juste.statut === 200 && juste.corps.mfaRequired === true && !!juste.corps.challengeId,
      JSON.stringify(juste.corps).slice(0, 140));
    // L'identifiant du défi est hexadécimal sur 48 caractères : il contient
    // souvent six chiffres de suite, et c'est lui que la recherche d'un code
    // attrapait au premier essai. Il est donc retiré avant de chercher.
    const sansDefi = JSON.stringify({ ...juste.corps, challengeId: undefined });
    verifier('le défi ne porte ni le code ni la cible en clair',
      !/\d{6}/.test(sansDefi) && !sansDefi.includes(IDENTIFIANT), sansDefi.slice(0, 160));
    verifier('la cible est masquée, pour que l’agent sache où regarder',
      typeof juste.corps.masked === 'string' && juste.corps.masked.includes('•'),
      String(juste.corps.masked));

    // Aucune session : les routes protégées restent fermées.
    verifier('aucune session n’est ouverte avant le second facteur',
      (await srv.appel('/api/me')).statut === 401);

    const defi = juste.corps.challengeId;

    // ── Un code faux est refusé, et le reste décompté ──
    const faux = await srv.appel('/api/login/mfa', {
      method: 'POST', body: JSON.stringify({ challengeId: defi, code: '000000' }),
    });
    verifier('un code faux est refusé',
      faux.statut >= 400 && faux.corps.error === 'mfa_invalid_code', JSON.stringify(faux.corps));
    verifier('le refus dit combien d’essais restent',
      faux.corps.remaining === 4, JSON.stringify(faux.corps));

    // ── Un défi inconnu ne dit pas qu'il est inconnu par autre chose ──
    const inconnu = await srv.appel('/api/login/mfa', {
      method: 'POST', body: JSON.stringify({ challengeId: 'inexistant', code: '000000' }),
    });
    verifier('un défi inconnu est traité comme expiré',
      inconnu.corps.error === 'mfa_expired', JSON.stringify(inconnu.corps));

    // ── Le plafond de tentatives ──
    for (let i = 0; i < 4; i++) {
      await srv.appel('/api/login/mfa', {
        method: 'POST', body: JSON.stringify({ challengeId: defi, code: '111111' }),
      });
    }
    const trop = await srv.appel('/api/login/mfa', {
      method: 'POST', body: JSON.stringify({ challengeId: defi, code: '111111' }),
    });
    verifier('après cinq essais, le défi est consommé',
      ['mfa_too_many_attempts', 'mfa_expired'].includes(trop.corps.error), JSON.stringify(trop.corps));

    // ── Le plafond sous une rafale ──
    //
    // Dix codes faux d'un coup. **Ce contrôle ne prouve pas l'atomicité du
    // compteur**, et il faut le dire : deux requêtes HTTP ne se chevauchent côté
    // serveur que si chaque traitement dure assez longtemps, et ici il dure une
    // milliseconde. Mesuré : dix requêtes vers un gestionnaire retardé de 30 ms
    // se chevauchent bien à dix, mais vers celui-ci elles s'enchaînent.
    //
    // Ce qu'il prouve, et qui vaut d'être gardé : une rafale n'ouvre pas de
    // session, n'épuise pas le plafond de travers, et le défi finit hors
    // d'usage. L'atomicité du compteur, elle, est éprouvée en processus par la
    // suite « unitaires », où le croisement peut être forcé.
    const second = await srv.appel('/api/login', {
      method: 'POST', body: JSON.stringify({ username: IDENTIFIANT, password: MOT_DE_PASSE }),
    });
    const defi2 = second.corps.challengeId;
    const essais = await Promise.all(Array.from({ length: 10 }, () => srv.appel('/api/login/mfa', {
      method: 'POST', body: JSON.stringify({ challengeId: defi2, code: '222222' }),
    })));
    const restes = essais.map((r) => r.corps.remaining).filter((v) => v !== undefined);
    verifier('une rafale de dix essais décompte chaque essai',
      new Set(restes).size === restes.length,
      `restes annoncés : ${JSON.stringify(restes)}`);
    const apres = await srv.appel('/api/login/mfa', {
      method: 'POST', body: JSON.stringify({ challengeId: defi2, code: '333333' }),
    });
    verifier('une rafale de dix essais épuise bien le plafond',
      ['mfa_too_many_attempts', 'mfa_expired'].includes(apres.corps.error),
      JSON.stringify(apres.corps));

    // ── Le journal retient tout cela ──
    // Il n'est lisible que d'une session ouverte : on en ouvre une sans le second
    // facteur, ce que seul un second serveur permet. À défaut, la trace du
    // journal est éprouvée par la suite « socle », où la MFA est éteinte. Ici, on
    // vérifie que l'application n'a pas ouvert de session malgré tout.
    verifier('aucun essai n’a ouvert de session',
      (await srv.appel('/api/me')).statut === 401);

    await renvoiLieAuDefi(srv, boite);
    await compteBloqueEntreDefiEtCode(srv, boite);
    await instanceDesactiveeEntreDefiEtCode(srv, boite);
  } finally {
    srv.arreter();
    await boite.arreter();
  }
  return bilan('MFA');
};

// ── Ce que les scénarios suivants partagent ──

// Un appel depuis une adresse donnée : la limite de débit compte par adresse.
const depuis = (srv, ip) => (chemin, corps, methode = 'POST') => srv.appel(chemin, {
  method: methode,
  headers: { 'X-Forwarded-For': ip },
  ...(corps === undefined ? {} : { body: JSON.stringify(corps) }),
});

// Le dernier message parti vers `adresse` après le rang `apres` du sas. L'envoi
// n'est pas attendu par la route : on attend qu'il arrive.
async function messagePour(boite, adresse, apres) {
  for (let i = 0; i < 50; i++) {
    const m = boite.recus.slice(apres).filter((x) => x.pour.includes(adresse)).pop();
    if (m) return m;
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}
const codeDe = (m) => ((/Code\s*:\s*(\d{6})/.exec((m && m.texte) || '') || [])[1] || '');

// Un défi posé, et son code lu au sas.
async function defiEtCode(appel, boite, username, password) {
  const rang = boite.recus.length;
  const r = await appel('/api/login', { username, password });
  const code = codeDe(await messagePour(boite, username, rang));
  return { defi: r.corps && r.corps.challengeId, code, reponse: r };
}

// ── Le renvoi d'un code est lié au compte du défi ──
async function renvoiLieAuDefi(srv, boite) {
  const appel = depuis(srv, '203.0.113.1');
  const rang = boite.recus.length;
  const premier = await appel('/api/login', { username: 'admin@anac.bj', password: MOT_DE_PASSE });
  const defi = premier.corps.challengeId;

  const detourne = await appel('/api/login/mfa/resend', { challengeId: defi, username: IDENTIFIANT });
  verifier('renvoi : un défi ne se renvoie pas au nom d’un autre compte',
    detourne.statut >= 400 && !detourne.corps.challengeId, `${detourne.statut} ${JSON.stringify(detourne.corps).slice(0, 140)}`);
  // Laisser à un envoi le temps de partir, s'il devait partir.
  await new Promise((r) => setTimeout(r, 400));
  verifier('renvoi : aucun code n’est parti vers le compte visé',
    !boite.recus.slice(rang).some((m) => m.pour.includes(IDENTIFIANT)),
    boite.recus.slice(rang).map((m) => m.pour.join(',')).join(' · '));

  // Le titulaire, lui, obtient son code neuf — le défi refusé n'a pas été perdu.
  const rangRenvoi = boite.recus.length;
  const renvoi = await appel('/api/login/mfa/resend', { challengeId: defi, username: 'admin@anac.bj' });
  verifier('renvoi : le titulaire du défi obtient un défi neuf, à son adresse',
    renvoi.statut === 200 && !!renvoi.corps.challengeId && String(renvoi.corps.masked).startsWith('ad'),
    `${renvoi.statut} ${JSON.stringify(renvoi.corps).slice(0, 140)}`);
  const code = codeDe(await messagePour(boite, 'admin@anac.bj', rangRenvoi));
  const ouvert = await appel('/api/login/mfa', { challengeId: renvoi.corps.challengeId, code });
  verifier('second facteur : le code juste ouvre la session de son titulaire',
    ouvert.statut === 200 && ouvert.corps.user && ouvert.corps.user.username === 'admin@anac.bj',
    `${ouvert.statut} ${JSON.stringify(ouvert.corps).slice(0, 140)}`);
  await appel('/api/logout', {});
}

// ── Un compte bloqué entre le défi et le code n'entre pas ──
async function compteBloqueEntreDefiEtCode(srv, boite) {
  const appel = depuis(srv, '203.0.113.2');
  const agent = 'm.ahoyo@anac.bj';
  const { defi, code } = await defiEtCode(appel, boite, agent, MOT_DE_PASSE);
  verifier('blocage : le défi est posé et son code lu au sas', !!defi && /^\d{6}$/.test(code));

  // Le premier facteur est ensuite forcé jusqu'au blocage.
  let bloque = false;
  for (let i = 0; i < 8 && !bloque; i++) {
    bloque = (await appel('/api/login', { username: agent, password: 'Faux-mot-de-passe-1!' })).corps.error === 'locked';
  }
  verifier('blocage : des mots de passe faux bloquent le compte', bloque);

  const r = await appel('/api/login/mfa', { challengeId: defi, code });
  verifier('blocage : le code juste d’un compte bloqué n’ouvre pas de session',
    r.statut === 401 && r.corps.error === 'locked', `${r.statut} ${JSON.stringify(r.corps).slice(0, 140)}`);
}

// ── Une instance désactivée entre le défi et le code ferme la porte ──
async function instanceDesactiveeEntreDefiEtCode(srv, boite) {
  const appel = depuis(srv, '203.0.113.3');
  const admin = await defiEtCode(appel, boite, IDENTIFIANT, MOT_DE_PASSE);
  const session = await appel('/api/login/mfa', { challengeId: admin.defi, code: admin.code });
  verifier('instance : le super-administrateur ouvre sa session au second facteur', session.statut === 200,
    `${session.statut} ${JSON.stringify(session.corps).slice(0, 120)}`);

  const NOM = 'Essai-MFA';
  const AGENT = 'agent.mfa@essai.bj';
  await appel('/api/instances', { nom: NOM });
  const rang = boite.recus.length;
  const cree = await appel('/api/users', { email: AGENT, nom: 'ESSAI', prenom: 'Mfa', role: 'AAC', instance: NOM });
  const bienvenue = await messagePour(boite, AGENT, rang);
  const temporaire = (/Mot de passe temporaire\s*:\s*(\S+)/.exec((bienvenue && bienvenue.texte) || '') || [])[1] || '';
  verifier('instance : un compte est ouvert dans une instance d’essai',
    cree.statut === 200 && !!temporaire, `${cree.statut} ${JSON.stringify(cree.corps).slice(0, 120)}`);

  // Le défi de l'agent est posé tant que l'instance est active…
  const agent = await defiEtCode(appel, boite, AGENT, temporaire);
  verifier('instance : l’agent obtient un défi tant que son instance est active',
    !!agent.defi && /^\d{6}$/.test(agent.code), JSON.stringify(agent.reponse.corps).slice(0, 120));
  // … puis l'instance est mise en sommeil avant que le code soit donné.
  const veille = await appel(`/api/instances/${encodeURIComponent(NOM)}/activite`, {}, 'PUT');
  verifier('instance : le super-administrateur la désactive', veille.statut === 200 && veille.corps.active === false,
    `${veille.statut} ${JSON.stringify(veille.corps).slice(0, 120)}`);

  const r = await appel('/api/login/mfa', { challengeId: agent.defi, code: agent.code });
  verifier('instance : le code juste n’ouvre pas de session dans une instance désactivée',
    r.statut === 403 && r.corps.error === 'instance_desactivee', `${r.statut} ${JSON.stringify(r.corps).slice(0, 140)}`);
}
