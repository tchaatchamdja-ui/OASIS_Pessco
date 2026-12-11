// OASIS — les petits outils que chaque module réécrivait. Le socle, en TypeScript
// (ADR-003, 5.b).
//
// Six modules, six façons d'échapper un texte ; deux clients HTTP identiques au
// caractère près ; cinq copies de la même bascule de thème ; un anti-rebond de
// recherche que le socle possédait déjà mais que trois modules ne chargeaient
// pas. Chaque copie divergeait un peu : une échappait les guillemets, l'autre
// non ; l'une traitait un zéro comme un vide ; l'un des clients imposait un type
// JSON jusque sur les dépôts de fichiers, qui partaient ainsi sans leur frontière
// multipart. Ils vivent ici, une fois, et chaque module s'y branche sous le nom
// qu'il employait — rien n'est à renommer dans ses gabarits.
//
// À charger après `oasis-requete.js` (qui fournit `oasisSessionPerdue`), avant les
// scripts du module.
//
// ── Deux précautions du fichier d'origine, gardées à dessein ──
//
// `typeof window !== 'undefined'` et les `try/catch` autour de `document` ne sont
// pas de la superstition : **la suite « traductions » charge ce fichier dans une
// machine virtuelle** où ni `document` ni rien d'autre n'existe, pour éprouver la
// composition des messages sans navigateur. Les retirer casserait cette épreuve.
//
// Et les cinq tables du serveur sont lues sur `window`, non importées, alors que
// `socle/messages-serveur.ts` les exporte. C'est délibéré : les importer
// embarquerait vingt kilo-octets de tables dans **deux** fichiers servis, pour un
// bénéfice nul — les sept pages qui chargent celui-ci chargent toutes l'autre,
// et la suite `frontend` le vérifie page par page.
//
// Ce fichier ne touche pas à `window` pour publier : voir `globales/oasis-commun.ts`.

/** Le rang de chaque langue dans les tables à trois éléments. */
const RANGS: Readonly<Record<string, number>> = { fr: 0, en: 1, pt: 2 };


/**
 * Une erreur telle que le serveur la rend. Deux formes cohabitent, et c'est la
 * raison d'être de `messageErreur` : un **code** normalisé (`src/erreurs.js`)
 * avec l'objet concerné, ou une **phrase** déjà rédigée en français.
 */
export interface DonneesErreur {
  error?: unknown;
  message?: unknown;
  objet?: unknown;
  role?: unknown;
  etats?: readonly string[];
  precision?: unknown;
  desactivable?: boolean;
  maxMo?: unknown;
  n?: unknown;
  attendu?: readonly unknown[];
}

/** Un gabarit de phrase à trous, compilé une fois puis réutilisé. */
interface GabaritCompile {
  re: RegExp;
  ordre: number[];
  trad: readonly [string, string];
}

declare global {
  interface Window {
    // `PESSCO` n'est plus déclaré ici : posé par le portail et lu par deux
    // modules, il vit dans `sans-proprietaire.d.ts`.

    // ── Les neuf globales sont déclarées **ici**, et une seule fois ──
    //
    // Quatre l'étaient en double, avec des signatures différentes :
    // `oasisPoserLangue` annoncé `(l: string) => void` d'un côté et rendant une
    // chaîne de l'autre ; `oasisMessageErreur` à deux paramètres ici, trois là ;
    // `oasisSaisieDifferee` sans son délai ; et `oasisToast` déjà repris la
    // veille. Quatre fois la même cause : chaque module déclarait ce qu'il
    // lisait, de mémoire, et personne ne confrontait les copies.
    //
    // La règle est désormais tenue partout : **le module qui définit un nom le
    // déclare**, et lui seul. Ce qu'aucun module ne définit encore —
    // `oasis-requete.js`, `module-chrome.js` — est déclaré dans
    // `non-converti.d.ts`, dont la longueur mesure la dette qui reste.
    oasisLangue: () => string;
    oasisPoserLangue: (demandee?: string) => string;
    oasisEsc: (v: unknown) => string;
    oasisMessageErreur: (
      donnees?: DonneesErreur | null, statut?: number | string, defaut?: string,
    ) => string;
    oasisChampRequis: (champ: string) => string;
    oasisJson: (url: string, options?: RequestInit) => Promise<unknown>;
    oasisAppliquerTheme: (theme: string) => void;
    oasisSaisieDifferee: (
      champ: HTMLInputElement | string | null, appliquer: () => void, delai?: number,
    ) => void;
    oasisCharger: (src: string) => Promise<string>;
    // Une navigation, non un clic fabriqué : voir `telecharger` plus bas. Le
    // nom du fichier vient de `Content-Disposition`, posé par le serveur.
    //
    // Déclaré **ici** depuis que la fonction y vit : elle était dans `utils.ts`,
    // publiée par un sas que SURV ne charge pas, et ses cinq appels levaient.
    oasisTelecharger: (url: string) => void;
  }
}

  // ── Échappement ──
  // Un seul barème, le plus sûr : les cinq caractères, dans le texte comme dans
  // un attribut. Échapper un guillemet dans du texte ne change rien à
  // l'affichage ; ne pas l'échapper dans un attribut le refermait. Seuls
  // `null` et `undefined` donnent un vide : un zéro est une valeur, il s'affiche.
  const ENTITES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(v: unknown): string {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, (c) => ENTITES[c] ?? c);
  }

  // ── Erreurs du serveur ──
// Le serveur refuse par un code — « privilege_insuffisant », « not_found ».
// Le client le passait tel quel au retour d'action : l'utilisateur lisait
// « privilege_insuffisant ». Chaque code connu a ici sa phrase, dans les trois
// langues. Un message déjà rédigé par le serveur passe devant, et un code
// inconnu se dit au moins en clair, avec son code entre parenthèses.
const ERREURS: Readonly<Record<string, readonly [string, string, string]>> = {
  not_found: ['Élément introuvable.', 'Item not found.', 'Elemento não encontrado.'],
  invalid: ['Données invalides.', 'Invalid data.', 'Dados inválidos.'],
  invalid_action: ['Action inconnue.', 'Unknown action.', 'Ação desconhecida.'],
  corps_invalide: ['La saisie n’est pas valide.', 'The input is not valid.', 'A introdução não é válida.'],
  parse_error: ['Fichier illisible.', 'File could not be read.', 'Ficheiro ilegível.'],
  forbidden: ['Action non autorisée pour votre compte.', 'Action not allowed for your account.', 'Ação não autorizada para a sua conta.'],
  forbidden_target: ['Action non autorisée sur cet élément.', 'Action not allowed on this item.', 'Ação não autorizada neste elemento.'],
  privilege_insuffisant: ['Privilège insuffisant pour cette action.', 'Insufficient privilege for this action.', 'Privilégio insuficiente para esta ação.'],
  unauthenticated: ['Session expirée. Reconnectez-vous.', 'Session expired. Sign in again.', 'Sessão expirada. Volte a ligar-se.'],
  no_module_access: ['Ce module ne vous est pas ouvert. Veuillez contacter l’administrateur.', 'This module is not open to you. Please contact the administrator.', 'Este módulo não lhe está aberto. Contacte o administrador.'],
  reserve_autorite: ['Action réservée à l’Autorité.', 'Action reserved for the Authority.', 'Ação reservada à Autoridade.'],
  role_hors_perimetre: ['Ce rôle sort de votre périmètre.', 'This role is outside your scope.', 'Este papel está fora do seu âmbito.'],
  portee_nationale: ['Action réservée à la portée nationale.', 'Action reserved for the national scope.', 'Ação reservada ao âmbito nacional.'],
  self: ['Action impossible sur votre propre compte.', 'Action not possible on your own account.', 'Ação impossível na sua própria conta.'],
  exists: ['Cet élément existe déjà.', 'This item already exists.', 'Este elemento já existe.'],
  duplicate_code: ['Ce code est déjà utilisé.', 'This code is already in use.', 'Este código já está a ser usado.'],
  instance_existe: ['Cette instance existe déjà.', 'This instance already exists.', 'Esta instância já existe.'],
  instance_inconnue: ['Instance inconnue.', 'Unknown instance.', 'Instância desconhecida.'],
  instance_locale: ['Action impossible sur l’instance locale.', 'Action not possible on the local instance.', 'Ação impossível na instância local.'],
  instance_desactivee: ['Cette instance est désactivée.', 'This instance is disabled.', 'Esta instância está desativada.'],
  instance_changee: ['L’instance regardée a changé dans un autre onglet : rien n’a été enregistré. Rechargez la page.', 'The instance in view was changed in another tab: nothing was saved. Reload the page.', 'A instância visualizada mudou noutro separador: nada foi guardado. Recarregue a página.'],
  instance_non_vide: ['Cette instance porte encore des données.', 'This instance still holds data.', 'Esta instância ainda tem dados.'],
  unknown_collection: ['Collection inconnue.', 'Unknown collection.', 'Coleção desconhecida.'],
  unknown_module: ['Module inconnu.', 'Unknown module.', 'Módulo desconhecido.'],
  unknown_privilege: ['Privilège inconnu.', 'Unknown privilege.', 'Privilégio desconhecido.'],
  portee_invalide: ['Une portée est invalide (domaine, secteur, prestataire ou privilège inconnu, ou ligne en double) : rien n’a été enregistré.', 'A scope is invalid (unknown domain, sector, provider or privilege, or a duplicate line): nothing was saved.', 'Um âmbito é inválido (domínio, setor, prestador ou privilégio desconhecido, ou linha duplicada): nada foi gravado.'],
  journal_indisponible: ['Le journal d’audit n’a pu être écrit : rien n’a été enregistré. Réessayer ; si le défaut persiste, prévenir l’exploitant.', 'The audit log could not be written: nothing was saved. Try again; if the fault persists, notify the operator.', 'O registo de auditoria não pôde ser escrito: nada foi gravado. Tentar de novo; se a falha persistir, avisar o operador.'],
  unknown_user: ['Utilisateur inconnu.', 'Unknown user.', 'Utilizador desconhecido.'],
  nom_requis: ['Le nom est obligatoire.', 'The name is required.', 'O nome é obrigatório.'],
  nom_invalide: ['Ce nom n’est pas valide.', 'This name is not valid.', 'Este nome não é válido.'],
  invalid_email: ['Cette adresse électronique n’est pas valide.', 'This email address is not valid.', 'Este endereço de email não é válido.'],
  code_required: ['Le code est obligatoire.', 'The code is required.', 'O código é obrigatório.'],
  admin_password: ['Mot de passe administrateur requis.', 'Administrator password required.', 'Palavra-passe de administrador necessária.'],
  wrong_old: ['Mot de passe actuel incorrect.', 'Current password incorrect.', 'Palavra-passe atual incorreta.'],
  reused: ['Réutilisation d’un ancien mot de passe interdite.', 'Reusing a former password is not allowed.', 'A reutilização de uma palavra-passe anterior não é permitida.'],
  policy: ['Le mot de passe ne respecte pas la politique de sécurité.', 'The password does not meet the security policy.', 'A palavra-passe não cumpre a política de segurança.'],
  temp_expired: ['Mot de passe temporaire expiré.', 'Temporary password expired.', 'Palavra-passe temporária expirada.'],
  locked: ['Compte verrouillé.', 'Account locked.', 'Conta bloqueada.'],
  mot_de_passe_a_changer: ['Changez d’abord votre mot de passe temporaire.', 'Change your temporary password first.', 'Altere primeiro a sua palavra-passe temporária.'],
  too_many_attempts: ['Trop de tentatives. Reprenez plus tard.', 'Too many attempts. Try again later.', 'Demasiadas tentativas. Tente mais tarde.'],
  mfa_expired: ['Code expiré. Demandez un nouveau code.', 'Code expired. Request a new code.', 'Código expirado. Peça um novo código.'],
  mfa_invalid_code: ['Code incorrect.', 'Incorrect code.', 'Código incorreto.'],
  mfa_too_many_attempts: ['Trop de tentatives. Recommencez la connexion.', 'Too many attempts. Start the sign-in again.', 'Demasiadas tentativas. Recomece a ligação.'],
  no_mfa_channel: ['Aucun moyen d’envoi du code n’est enregistré.', 'No channel is recorded for sending the code.', 'Nenhum meio de envio do código está registado.'],
  no_file: ['Aucun fichier reçu.', 'No file received.', 'Nenhum ficheiro recebido.'],
  fichier_trop_volumineux: ['Fichier trop volumineux.', 'File too large.', 'Ficheiro demasiado grande.'],
  too_large: ['Fichier trop volumineux.', 'File too large.', 'Ficheiro demasiado grande.'],
  activite_declenchee: ['Activité déjà déclenchée : elle n’est plus amendable.', 'Activity already triggered: it can no longer be amended.', 'Atividade já desencadeada: já não pode ser emendada.'],
  suites_care: ['Une constatation concernée a déjà reçu une suite dans « Mesures d’Application » (mesure, classement ou traitement) : la suppression est refusée.', 'A finding concerned has already been followed up in “Enforcement Measures” (measure, closure or processing): deletion is refused.', 'Uma constatação envolvida já teve seguimento em « Medidas de Aplicação » (medida, arquivamento ou tratamento): a eliminação é recusada.'],
  plan_amende: ['Ce plan a été amendé : le supprimer couperait la lignée de ses versions. Seule la dernière version d’un plan se supprime.', 'This plan has been amended: deleting it would break the line of its versions. Only the latest version of a plan can be deleted.', 'Este plano foi emendado: eliminá-lo cortaria a linhagem das suas versões. Só a última versão de um plano pode ser eliminada.'],
  evaluation_reevaluee: ['Une réévaluation de ce profil est en cours ou validée : supprimez-la d’abord.', 'A re-assessment of this profile exists: delete it first.', 'Existe uma reavaliação deste perfil: elimine-a primeiro.'],
  amendement_en_cours: ['Un amendement de ce plan est déjà en cours.', 'An amendment of this plan is already under way.', 'Já está em curso uma emenda deste plano.'],
  plan_non_amendable: ['Ce plan n’est pas amendable.', 'This plan cannot be amended.', 'Este plano não pode ser emendado.'],
  plan_non_archive: ['Ce plan n’est pas archivé.', 'This plan is not archived.', 'Este plano não está arquivado.'],
  pas_un_amendement: ['Cette version n’est pas un amendement.', 'This version is not an amendment.', 'Esta versão não é uma emenda.'],
  version_remplacee: ['Cette version a été remplacée.', 'This version has been superseded.', 'Esta versão foi substituída.'],
  evaluation_verrouillee: ['Évaluation verrouillée.', 'Assessment locked.', 'Avaliação bloqueada.'],
  reevaluation_deja_lancee: ['Une réévaluation est déjà en cours.', 'A re-assessment is already under way.', 'Uma reavaliação já está em curso.'],
  decision_inconnue: ['Décision inconnue.', 'Unknown decision.', 'Decisão desconhecida.'],
  origine_non_reconnue: ['Origine non reconnue.', 'Unrecognised origin.', 'Origem não reconhecida.'],
};
const ECHEC: readonly [string, string, string] = ['L’opération a échoué', 'The operation failed', 'A operação falhou'];

export function langue(): string {
  try { return (window.PESSCO?.lang || localStorage.getItem('pr_lang') || 'fr').slice(0, 2); } catch { return 'fr'; }
}

// L'attribut `lang` de la page commande la prononciation d'un lecteur d'écran.
// Les six modules le laissaient à « fr », figé dans leur gabarit : un écran
// anglais ou portugais s'annonçait alors en français, du premier mot au
// dernier. Le portail, lui, le mettait à jour — la règle vaut pour tous.
export function poserLangue(demandee?: string): string {
  const l = demandee || langue();
  try { document.documentElement.lang = l; } catch { /* hors document */ }
  return l;
}

// `defaut` — la phrase que l'appelant tient du geste en cours (« Téléversement
// refusé ») : elle sert quand le code est inconnu du dictionnaire, ou absent.
// Une phrase française du serveur, dans la langue de l'agent quand la table
// oasis-messages-serveur.js la connaît. Une phrase à trous s'y reconnaît par
// son gabarit ; les valeurs lues à la place des trous passent dans la
// traduction. Une phrase inconnue se rend telle quelle.
let gabaritsServeur: GabaritCompile[] | null = null;
const TROU = /\{(\d)\}/g;
const echapperMotif = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);

function compilerGabarits(table: Readonly<Record<string, readonly [string, string]>>): GabaritCompile[] {
  return Object.keys(table).filter((fr) => /\{\d\}/.test(fr)).map((fr) => {
    const ordre: number[] = [];
    const motif = fr.split(/(\{\d\})/).map((bout) => {
      const trou = /^\{(\d)\}$/.exec(bout);
      if (!trou) return echapperMotif(bout);
      ordre.push(Number(trou[1]));
      return '([\\s\\S]*?)';
    }).join('');
    return { re: new RegExp(`^${motif}$`), ordre, trad: table[fr] as readonly [string, string] };
  });
}

function traduirePhraseServeur(texte: string, rang: number): string {
  const table = typeof window !== 'undefined' ? window.OASIS_MESSAGES_SERVEUR : null;
  if (!rang || !table) return texte;
  const exacte = table[texte];
  if (exacte) return exacte[rang - 1] || texte;
  if (!gabaritsServeur) gabaritsServeur = compilerGabarits(table);
  for (const g of gabaritsServeur) {
    const m = g.re.exec(texte);
    if (!m) continue;
    const cible = g.trad[rang - 1];
    if (!cible) return texte;
    const valeurs: Record<number, string | undefined> = {};
    g.ordre.forEach((n, i) => { valeurs[n] = m[i + 1]; });
    return cible.replace(TROU, (_, n: string) => (valeurs[Number(n)] === undefined ? '' : String(valeurs[Number(n)])));
  }
  return texte;
}

// Erreur normalisée (src/erreurs.js) : un code et l'objet concerné. La phrase
// se compose ici, dans la langue de l'agent, accordée au genre du nom.
const RESERVEE: readonly [string, string, string] = ['Action réservée', 'Action restricted', 'Ação reservada'];
const TROP_VOLUMINEUX: readonly [string, string, string] = [
  'Fichier trop volumineux ({0} Mo maximum)',
  'File too large ({0} MB maximum)',
  'Ficheiro demasiado grande (máximo {0} MB)',
];

function composerErreurNormalisee(d: DonneesErreur, rang: number): string {
  const fenetre = (typeof window !== 'undefined' ? window : {}) as Partial<Window>;
  if (d.error === 'reserve') {
    const role = (fenetre.OASIS_ROLES_SERVEUR || {})[String(d.role)];
    if (!role) return ERREURS.forbidden?.[rang] || ERREURS.forbidden?.[0] || '';
    return `${RESERVEE[rang]} ${role[rang] || role[0]}.`;
  }
  if (d.error === 'fichier_trop_volumineux' && Number(d.maxMo) > 0) {
    const mo = Number(d.maxMo).toLocaleString(['fr-FR', 'en-GB', 'pt-PT'][rang] || 'fr-FR', { maximumFractionDigits: 1 });
    return (TROP_VOLUMINEUX[rang] || TROP_VOLUMINEUX[0]).replace('{0}', mo);
  }
  const gabarits = (fenetre.OASIS_GABARITS_SERVEUR || {})[String(d.error)];
  if (!gabarits) return '';
  const objet = (fenetre.OASIS_OBJETS_SERVEUR || {})[String(d.objet)] || (fenetre.OASIS_OBJETS_SERVEUR || {})['element'];
  if (!objet) return '';
  const [nom, genre] = objet[rang] || objet[0];
  const gabarit = gabarits[rang] || gabarits[0];
  if (!gabarit || nom === undefined) return '';
  const phrase = gabarit[genre === 'f' ? 'f' : 'm'] || gabarit.m;
  // En tête de phrase, le nom garde sa majuscule ; au milieu, il la perd —
  // sauf un sigle, qui s'écrit en capitales où qu'il soit (PAC, FNC).
  const sigle = nom.slice(1) !== nom.slice(1).toLowerCase();
  const place = phrase.startsWith('{objet}') || sigle ? nom : nom.charAt(0).toLowerCase() + nom.slice(1);
  // L'état s'accorde au genre du nom dans sa langue ; plusieurs états
  // attendus se joignent par « ou ».
  const table = fenetre.OASIS_ETATS_SERVEUR || {};
  const etats = (d.etats || []).map((cle) => {
    const e = table[cle];
    if (!e) return cle;
    const formes = e[rang] || e[0];
    return formes[genre === 'f' ? 1 : 0] || formes[0];
  });
  if (phrase.includes('{etat}') && !etats.length) return '';
  const ou = (fenetre.OASIS_OU_SERVEUR || ['ou'])[rang] || 'ou';
  const precision = d.precision ? ` (${d.precision})` : '';
  const suite = d.desactivable ? (gabarit[genre === 'f' ? 'desactivableF' : 'desactivableM'] || '') : '';
  return phrase
    .replace('{objet}', place)
    .replace('{etat}', etats.join(` ${ou} `))
    .replace('{n}', String(Number(d.n) || 0)) + suite + precision;
}

// Le même message, quand c'est l'écran qui constate le champ vide avant
// d'écrire au serveur : « Intitulé requis », « Title required ».
export function champRequis(champ: string): string {
  const rang = RANGS[langue()] ?? 0;
  return composerErreurNormalisee({ error: 'requis', objet: champ }, rang);
}

export function messageErreur(donnees?: DonneesErreur | null, statut?: number | string, defaut?: string): string {
  const d = donnees || {};
  const rang = RANGS[langue()] ?? 0;
  const normalisee = composerErreurNormalisee(d, rang);
  if (normalisee) return normalisee;
  // Une phrase déjà écrite par le serveur dit mieux le cas particulier.
  if (d.message) return traduirePhraseServeur(String(d.message), rang);
  const connue = ERREURS[String(d.error)];
  if (connue) return connue[rang] || connue[0];
  // Toutes les routes ne répondent pas par un code : beaucoup renvoient une
  // phrase toute faite — « Infraction non trouvée ». Un code s'écrit en
  // minuscules et tirets bas ; tout le reste est déjà une phrase, et se lit
  // telle quelle. L'envelopper dans « L'opération a échoué (…) » ne faisait
  // qu'ajouter du bruit devant un message qui se suffisait.
  const brut = d.error === undefined || d.error === null ? '' : String(d.error);
  if (brut && !/^[a-z][a-z0-9_]*$/.test(brut)) return traduirePhraseServeur(brut, rang);
  // Le point final se pose à la fin, une fois le code joint : « L'opération a
  // échoué (not_found). », jamais « … échoué. (not_found) ».
  const general = String(defaut || ECHEC[rang] || ECHEC[0]).replace(/\s*\.$/, '');
  const code = d.error || statut || '';
  return code ? `${general} (${code}).` : `${general}.`;
}

// ── Client HTTP ──
  // Ce que l'on attend d'un appel à l'API d'un module : la session suivie, le
  // corps en JSON — sauf un dépôt de fichier, dont le navigateur écrit lui-même
  // l'en-tête et la frontière —, une session perdue renvoyée à la connexion,
  // l'erreur du serveur rendue telle qu'il l'a dite, et un 204 lu comme vide.
export async function json(url: string, options?: RequestInit): Promise<unknown> {
    const o: RequestInit = { credentials: 'same-origin', ...(options || {}) };
    const entetes: Record<string, string> = { ...(o.headers as Record<string, string> | undefined) };
    if (!(o.body instanceof FormData) && !entetes['Content-Type']) {
      entetes['Content-Type'] = 'application/json';
    }
    o.headers = entetes;
    const r = await fetch(url, o);
    if (r.status === 401) {
      if (typeof window.oasisSessionPerdue === 'function') window.oasisSessionPerdue();
      // Le renvoi vers la connexion est lancé, mais l'appelant reçoit quand
      // même l'échec et l'affiche souvent : la phrase doit donc suivre la
      // langue, comme tous les autres refus du serveur.
      throw new Error(messageErreur({ error: 'unauthenticated' }, r.status));
    }
    if (!r.ok) {
      const err = await r.json().catch(() => ({ error: r.statusText })) as DonneesErreur;
      throw new Error(messageErreur(err, r.status));
    }
    return r.status === 204 ? null : r.json();
  }

  // ── Thème ──
  // La bascule commune : l'attribut qui porte les couleurs, la préférence
  // retenue, et la pastille active. Chaque module y ajoute ce qui lui est
  // propre — un volet à refermer, un état à tenir.
export function appliquerTheme(theme: string): void {
    try { localStorage.setItem('pr_theme', theme); } catch { /* stockage fermé */ }
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('.theme-dot').forEach((d) => {
      (d as HTMLElement).classList.toggle('active', (d as HTMLElement).dataset.theme === theme);
    });
  }

  // ── Saisie différée ──
  // Un champ de recherche redessine sa liste à chaque frappe : on attend que la
  // frappe s'arrête, puis on rend le curseur là où il était — le redessin
  // recrée souvent le champ lui-même. Un minuteur par champ, pour que deux
  // recherches voisines ne s'annulent pas l'une l'autre.
  //
  // Le champ peut aussi n'être qu'une **clé** : RAMP et CARE passent une chaîne
  // (`'ramp_recherche'`, `` `mes_${cle}` ``), et la fonction l'a toujours
  // accueillie — elle tient lieu de clé du minuteur, sans curseur à rendre. La
  // déclaration ne le disait pas ; la conversion de la coquille de CARE l'a vu
  // (ADR-003, n° 5.f.124).
  const minuteurs = new Map<unknown, ReturnType<typeof setTimeout>>();
export function saisieDifferee(champ: HTMLInputElement | string | null, appliquer: () => void, delai?: number): void {
    const element = typeof champ === 'string' ? null : champ;
    const cle = (element && (element.id || element.name)) || champ;
    const id = element && element.id;
    const pos = element && element.selectionStart;
    clearTimeout(minuteurs.get(cle));
    minuteurs.set(cle, setTimeout(() => {
      minuteurs.delete(cle);
      appliquer();
      if (!id) return;
      const el = document.getElementById(id);
      if (!el || el === document.activeElement) return;
      el.focus();
      try { (el as HTMLInputElement).setSelectionRange(pos, pos); } catch { /* champ non textuel */ }
    }, delai === undefined ? 300 : delai));
  }

  // ── Chargement à la demande ──
  // Un script qu'on ne réclame qu'une fois : la promesse est retenue, si bien
  // que deux appels pendant le même chargement attendent le même. Sert aux
  // volets de traduction, dont un agent n'emploie jamais que le sien.
  const enRoute = new Map<string, Promise<string>>();
export function charger(src: string): Promise<string> {
    if (!enRoute.has(src)) {
      enRoute.set(src, new Promise<string>((ok, ko) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => ok(src);
        s.onerror = () => { enRoute.delete(src); ko(new Error(`script injoignable : ${src}`)); };
        document.head.appendChild(s);
      }));
    }
    return enRoute.get(src) as Promise<string>;
  }


/**
 * Télécharger une pièce que le **serveur** sert : par une navigation.
 *
 * ── Ce que remplace cette fonction, et pourquoi ──
 *
 * Le patron répandu dans le dépôt était `await fetch`, `await blob`, puis une
 * ancre fabriquée qu'on clique. Il **échoue sans bruit** : entre le clic de
 * l'agent et celui du script, l'attente du serveur épuise l'activation
 * utilisateur qui autorise l'enregistrement. Rien ne lève, rien ne s'écrit à la
 * console, et l'écran annonce « opération réussie ». Constaté le 4 septembre
 * 2026 sur les exports de CARE, où le rendu d'un PDF prend quelques secondes.
 *
 * ── Pourquoi une navigation, et non une ancre cliquée par le script ──
 *
 * Parce que c'est l'attribut `download` posé sur une ancre **cliquée par du
 * code** qui dépend de cette activation. Une navigation de premier niveau, elle,
 * n'en dépend pas : le navigateur la suit toujours, et la réponse étant servie
 * avec `Content-Disposition: attachment`, il l'enregistre sans quitter la page.
 *
 * *Ma première version de cette fonction fabriquait l'ancre et la cliquait —
 * elle reproduisait donc le défaut qu'elle devait fermer, en plus discret.*
 * C'est la voie que `exec-constatations.js` et le générateur de RAMP avaient
 * déjà prise, chacun de son côté ; elle vit désormais une seule fois.
 *
 * ── Ce que cela exige du serveur ──
 *
 * Le nom du fichier vient de l'en-tête, non de la page : `src/telechargement.js`
 * le rend dans les deux formes de la RFC 6266. Et si la route oubliait
 * `Content-Disposition: attachment`, le navigateur **afficherait** la réponse au
 * lieu de l'enregistrer — c'est pourquoi l'en-tête est posé par un seul endroit.
 * Un refus y devient une page lisible, puisque le navigateur l'affiche.
 *
 * Elle reste utilisable après une attente, et c'est tout l'intérêt : un fichier
 * que le serveur doit préparer d'abord se télécharge ainsi sans risque.
 */
export function telecharger(url: string): void {
  window.location.href = url;
}

  // Dès le chargement du socle, avant tout rendu : la page part dans la langue
  // de l'agent, sans attendre qu'il actionne la bascule.
  poserLangue();
