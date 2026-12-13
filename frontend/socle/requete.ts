// OASIS — marquage des requêtes de l'application. Le socle, en TypeScript
// (ADR-003, 5.b).
//
// Le serveur refuse toute écriture sur `/api` qui ne porte pas l'en-tête
// `X-OASIS-Request` : un formulaire hébergé sur un autre site ne peut pas
// l'ajouter, ce qui ferme la porte aux requêtes forgées (CSRF). Ce fichier
// enveloppe `fetch` une fois pour toutes, afin qu'aucun appel — y compris les
// téléversements et les imports de fichiers — ne soit oublié.
//
// À charger en tête de chaque page, avant les scripts applicatifs.
//
// ── Le premier maillon d'une chaîne, et c'est ce qui le distingue ──
//
// `oasis-hors-ligne.js` enveloppe `fetch` **après** celui-ci, sur les deux écrans
// de terrain. L'ordre est porté par les balises des pages, non par ces fichiers :
// convertir l'un sans l'autre ne le change donc pas. Ce qu'il faut préserver,
// c'est que l'enveloppe se pose **une seule fois** — d'où `marquer()`, et son
// garde.
//
// Ce fichier ne touche pas à `window` pour publier : voir `globales/oasis-requete.ts`.

declare global {
  interface Window {
    /** Vrai dès que `fetch` est enveloppé : le second chargement ne refait rien. */
    __oasisRequeteMarquee?: boolean;
    /** Vrai dès que le retour à la connexion est lancé : il ne part qu'une fois. */
    __oasisSessionPerdue?: boolean;
    /**
     * Posée par le portail démarré : reconnecte par-dessus l'écran. Résolue au
     * retour du même compte, jamais si la page repart.
     */
    __oasisReconnecter?: () => Promise<void>;
  }
}

  // ── Session perdue ──
  // Un 401 dit que la session n'est plus : la page ne peut rien en tirer, il
  // faut revenir à la connexion. Chaque client HTTP le traitait à sa façon —
  // deux modules ne le traitaient pas du tout et restaient figés sur une
  // erreur nue. Le retour se fait ici, une fois pour tous.
  //
  // Un module vit en cadre dans le portail : `window.location` y ouvrirait la
  // page de connexion dans le cadre, entourée de la coquille du portail. C'est
  // la fenêtre entière qui doit y revenir.
  //
  // ── Sauf si le portail peut se reconnecter par-dessus ──
  //
  // Partir perdait la saisie en cours (BPMN P2). Quand le portail est là, la
  // connexion se pose sur l'écran au lieu de le remplacer ; la page ne part que
  // faute de portail — un module ouvert seul, ou le démarrage sans session.
export function sessionPerdue(): void {
    const surPlace = reconnexionSurPlace();
    if (surPlace) { void surPlace(); return; }
    if (window.__oasisSessionPerdue) return;
    window.__oasisSessionPerdue = true;
    retenirLaPlace();
    try {
      localStorage.removeItem('pr_user');
      localStorage.removeItem('pr_token');
    } catch { /* stockage fermé : la session tombe quand même */ }
    const cible = '/login.html';
    try { (window.top || window).location.href = cible; }
    catch { window.location.href = cible; }
  }

function reconnexionSurPlace(): (() => Promise<void>) | null {
    try { return (window.top || window).__oasisReconnecter ?? null; }
    catch { return null; }   // cadre d'une autre origine : pas notre portail
  }

  /** Ce que la page de connexion, posée en cadre, dit au portail qui l'attend. */
export const RECONNEXION_FAITE = 'oasis:reconnexion-faite';

  // ── La place retenue, pour la reprendre après reconnexion (BPMN P2) ──
  //
  // La reconnexion posait toujours l'agent sur l'accueil : le module et la page
  // où il travaillait étaient perdus. On retient donc l'adresse du cadre du
  // module, avec le compte qui l'occupait, le temps de l'onglet
  // (`sessionStorage`, partagé par le portail et son cadre). Le portail la
  // reprend une fois, et pour ce même compte seulement : un autre agent qui se
  // connecte dans l'onglet n'hérite pas de la page du premier.
  //
  // Le portail écrit le compte à son démarrage (`CLE_COMPTE`) : le socle n'en
  // sait rien d'autre, et un module n'a pas à le lui dire.
export const CLE_COMPTE = 'oasis_compte';

// ── L'instance que l'onglet montre (BPMN P4) ──
//
// Le choix de l'instance vaut pour le compte : un onglet qui en change en
// change pour tous. Un autre onglet, resté sur la précédente, écrivait donc
// dans la nouvelle sans le savoir — mesuré le 10 décembre 2026 : l'onglet qui
// montrait le Bénin a créé un niveau d'organisation au Togo (200). Le portail
// note ici, à son démarrage, l'instance qu'il montre ; chaque écriture la
// déclare, et le serveur refuse celle qui ne correspond plus (409
// `instance_changee`). `sessionStorage` est celui de l'onglet, partagé avec le
// cadre du module : chaque onglet a le sien.
export const CLE_INSTANCE = 'oasis_instance';
const LECTURES: readonly string[] = ['GET', 'HEAD', 'OPTIONS'];
function instanceDeclaree(): string | null {
  try {
    const brut = sessionStorage.getItem(CLE_INSTANCE);
    if (brut === null) return null;
    const v = JSON.parse(brut) as unknown;
    if (typeof v !== 'string') return null;
    // Vide : la vue régionale. L'en-tête ne porte que de l'ASCII.
    return v ? encodeURIComponent(v) : '~';
  } catch {
    return null;
  }
}
// Un changement d'instance réussi — par le portail ou par la barre d'un
// module — est désormais ce que l'onglet regarde : la réponse est lue avant
// d'être rendue, pour que le rechargement qui suit déclare déjà la nouvelle.
const CHANGEMENT_D_INSTANCE = /^\/api\/(m\/[\w-]+\/)?instance$/;
function suivreLeChangement(entree: RequestInfo | URL, methode: string, envoi: Promise<Response>): Promise<Response> {
  if (methode.toUpperCase() !== 'PUT') return envoi;
  let chemin = '';
  try {
    chemin = new URL(entree instanceof Request ? entree.url : String(entree), location.href).pathname;
  } catch {
    return envoi;
  }
  if (!CHANGEMENT_D_INSTANCE.test(chemin)) return envoi;
  return envoi.then(async (reponse) => {
    if (!reponse.ok) return reponse;
    try {
      const d = await reponse.clone().json() as { instance?: unknown } | null;
      if (d && typeof d.instance === 'string') sessionStorage.setItem(CLE_INSTANCE, JSON.stringify(d.instance));
    } catch { /* réponse illisible : l'onglet garde ce qu'il déclarait */ }
    return reponse;
  });
}
export const CLE_REPRISE = 'oasis_reprise';
// Au-delà, la page d'hier n'est plus une reprise mais une surprise.
export const REPRISE_VALIDE_MS = 8 * 3600 * 1000;
// Une page de module, et rien d'autre : jamais une adresse hors de `/modules/`,
// ni un chemin qui en remonterait.
const ADRESSE_DE_MODULE = /^\/modules\/[\w\-./]+(\?[^#]*)?(#.*)?$/;
const adresseSure = (a: string): boolean => ADRESSE_DE_MODULE.test(a) && !a.includes('..') && !a.includes('//');

export function retenirLaPlace(): void {
    try {
      const compte = sessionStorage.getItem(CLE_COMPTE);
      if (!compte) return;
      const lieu = (w: Window): string => w.location.pathname + w.location.search + w.location.hash;
      let cadre = '';
      if (window.top && window.top !== window) {
        cadre = lieu(window);
      } else {
        const f = document.getElementById('prFrame') as HTMLIFrameElement | null;
        if (f && f.contentWindow) cadre = lieu(f.contentWindow);
      }
      if (!adresseSure(cadre)) return;
      sessionStorage.setItem(CLE_REPRISE, JSON.stringify({ compte, cadre, le: Date.now() }));
    } catch { /* stockage fermé ou cadre étranger : la reconnexion mène à l'accueil */ }
  }

/**
 * La place retenue à la perte de la session, si elle revient à ce compte.
 * Lue **une fois** : elle est effacée dans tous les cas.
 */
export function reprendreLaPlace(compte: string): string | null {
    try {
      const brut = sessionStorage.getItem(CLE_REPRISE);
      sessionStorage.removeItem(CLE_REPRISE);
      if (!brut || !compte) return null;
      const r = JSON.parse(brut) as { compte?: unknown; cadre?: unknown; le?: unknown };
      if (r.compte !== compte || typeof r.cadre !== 'string' || typeof r.le !== 'number') return null;
      if (Date.now() - r.le > REPRISE_VALIDE_MS || !adresseSure(r.cadre)) return null;
      return r.cadre;
    } catch {
      return null;
    }
  }

  /**
   * Enveloppe `window.fetch` une fois pour toutes.
   *
   * Le garde `__oasisRequeteMarquee` n'est pas une coquetterie : deux pages
   * chargent ce fichier **deux fois** — `modules/execution` et `modules/ramp`.
   * Sans lui, le second passage envelopperait le premier, et chaque requête
   * porterait deux fois le travail de déduplication.
   *
   * L'appel est dans le sas, non ici : envelopper une globale est un geste de
   * publication. Un écran en React qui importerait ce module voudrait décider
   * lui-même s'il l'enveloppe.
   */
export function marquer(): boolean {
    if (window.__oasisRequeteMarquee) return false;
    window.__oasisRequeteMarquee = true;
    poser();
    return true;
  }

  function poser(): void {
  const fetchOrigine = window.fetch.bind(window);

  // Une requête part vers l'application si son URL est relative ou vise la
  // même origine ; les appels vers l'extérieur ne sont pas touchés.
  const versApplication = (entree: RequestInfo | URL): boolean => {
    try {
      const url = new URL(typeof entree === 'string' ? entree : (entree as Request).url, window.location.href);
      return url.origin === window.location.origin;
    } catch { return false; }
  };

  // ── Double envoi ──
  // Un bouton cliqué deux fois pendant que la requête part envoyait deux fois
  // la même création : deux plans, deux mesures, deux notifications. Aucun
  // écran ne désactivait son bouton le temps de la réponse. Une écriture
  // identique — même méthode, même adresse, même corps — déjà en route n'est
  // donc pas renvoyée : le second appel reçoit la réponse du premier, clonée,
  // pour que chacun puisse la lire.
  //
  // Seules les créations et suppressions sont concernées : une modification
  // répétée à l'identique ne change rien. Un corps qui n'est pas du texte — un
  // fichier téléversé — n'est pas comparé.
  const DEDOUBLONNEES: readonly string[] = ['POST', 'DELETE'];
  const enRoute = new Map<string, Promise<Response>>();

  const cleEcriture = (entree: RequestInfo | URL, o: RequestInit): string => {
    const methode = String(o.method || 'GET').toUpperCase();
    if (!DEDOUBLONNEES.includes(methode)) return '';
    if (o.body !== undefined && o.body !== null && typeof o.body !== 'string') return '';
    const url = new URL(typeof entree === 'string' ? entree : (entree as Request).url, window.location.href).href;
    return `${methode} ${url}\n${o.body || ''}`;
  };

  // ── Une requête refusée faute de session attend, puis repart (BPMN P2) ──
  //
  // Le 401 vient de `requireAuth`, avant tout gestionnaire : rien n'a été fait,
  // et la renvoyer n'écrit pas deux fois. L'écran ne voit qu'une réponse lente.
  //
  // Trois requêtes n'attendent pas : la connexion, dont le 401 dit un mot de
  // passe faux ; la déconnexion, qui n'a plus rien à fermer ; et le relevé de
  // fond, que personne n'a demandé et qui s'empilerait toutes les minutes.
  const attendLaSession = (entree: RequestInfo | URL, options?: RequestInit): boolean => {
    const demande = entree instanceof Request;
    const chemin = new URL(demande ? entree.url : String(entree), window.location.href).pathname;
    if (/^\/api\/(login|logout)(\/|$)/.test(chemin)) return false;
    return new Headers(options?.headers ?? (demande ? entree.headers : {})).get('X-OASIS-Fond') !== '1';
  };

  window.fetch = async function fetchMarque(entree: RequestInfo | URL, options?: RequestInit): Promise<Response> {
    if (!versApplication(entree)) return fetchOrigine(entree, options);
    // Un objet `Request` ne se lit qu'une fois : la copie sert au second envoi.
    const copie = entree instanceof Request ? entree.clone() : entree;
    const reponse = await envoyer(entree, options);
    if (reponse.status !== 401 || !attendLaSession(entree, options)) return reponse;
    const reconnecter = reconnexionSurPlace();
    if (!reconnecter) return reponse;
    await reconnecter();
    return envoyer(copie, options);
  };

  function envoyer(entree: RequestInfo | URL, options?: RequestInit): Promise<Response> {
    // Requête décrite par un objet Request : on le recrée avec l'en-tête.
    const instance = instanceDeclaree();
    if (entree instanceof Request && !options) {
      const requete = new Request(entree, {});
      requete.headers.set('X-OASIS-Request', '1');
      if (instance && !LECTURES.includes(requete.method.toUpperCase())) requete.headers.set('X-OASIS-Instance', instance);
      return suivreLeChangement(requete, requete.method, fetchOrigine(requete));
    }

    const o: RequestInit = { ...(options || {}) };
    const entetes = new Headers(o.headers || {});
    entetes.set('X-OASIS-Request', '1');
    if (instance && !LECTURES.includes(String(o.method || 'GET').toUpperCase())) entetes.set('X-OASIS-Instance', instance);
    o.headers = entetes;

    const cle = cleEcriture(entree, o);
    const methode = String(o.method || 'GET');
    if (!cle) return suivreLeChangement(entree, methode, fetchOrigine(entree, o));
    if (!enRoute.has(cle)) {
      const envoi = fetchOrigine(entree, o);
      enRoute.set(cle, envoi);
      const liberer = () => { if (enRoute.get(cle) === envoi) enRoute.delete(cle); };
      envoi.then(liberer, liberer);
    }
    return suivreLeChangement(entree, methode, (enRoute.get(cle) as Promise<Response>).then((reponse) => reponse.clone()));
  }
  }
