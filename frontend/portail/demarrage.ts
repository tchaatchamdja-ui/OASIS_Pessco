// OASIS — La navigation, les notifications et le démarrage du portail.
// En TypeScript (ADR-003, 5.c).
//
// Il était la « suite d'`app-config.js` », découpé pour que chaque fichier tienne
// sous les 2 000 lignes — et les morceaux « partageaient la même portée ». C'est
// cette portée partagée qui le rendait inconvertible : il **écrivait** quatre
// globales lexicales. La suite n° 5.c.3 les a posées sur `window`, et la n° 5.c.4
// a converti l'hôte des modules dont il dépend.
//
// ── Ce qu'il emprunte encore, et à qui ──
//
// Les six noms déclarés plus bas viennent d'`app.js`, encore en JavaScript. Ils
// sont déclarés **ici, chez leur lecteur**, faute de définisseur typé ; la règle
// de 5.b veut qu'ils déménagent le jour où `app.js` passe, et les erreurs de
// compilation diront alors exactement où.
//
// Tout le reste vient de sa source : les libellés, les icônes, l'état partagé,
// l'hôte des modules, l'échappement et le retour à la connexion du socle. Et
// **l'appel d'API n'est plus emprunté du tout** — voir `appel()`.
import { messageErreur } from '../socle/commun';
import { CLE_COMPTE, CLE_INSTANCE, reprendreLaPlace, sessionPerdue } from '../socle/requete';
import { escapeHtml, showToast } from '../socle/utils';
import {
  dernierVu, marque, moi, poserDernierVu, poserMoi, poserVue, vueCourante, vues, type Moi,
} from './etat';
import { icon } from './icones';
// ── Les cinq vues et deux voisines, **importées** depuis le 14 octobre 2026 ──
//
// Elles étaient lues sur `window` : la navigation était écrite avant que ces
// cinq fichiers n'existent, et le pont de la cohabitation les y posait. Le
// cycle que ces imports créent — chaque vue redemande la navigation ou le
// redessin — est réel et sûr : un cycle entre modules ES se résout par des
// liaisons vivantes, et aucun de ces noms n'est lu à l'initialisation.
import { renderHome } from './accueil';
import { renderAudit } from './audit';
import { renderProfile } from './profil';
import { renderUsers } from './utilisateurs';
import { renderConfig } from './configuration';
import { portailReinitialiserRecherche } from './barre';
import { majBandeauInstance } from './instances';
import { basculerPleinEcran, enregistrerVues, rouvrirModule } from './modules-hote';
import { surveillerExpiration } from './expiration';
import { permettreLaReconnexion } from './reconnexion';
import { poserLangue, t } from './traductions';
import { fmtDate, reglesMotDePasse } from './outils';

// `window.showToast` n'existe **pas** sur le portail : seul `oasisToast` y est
// chargé. La fenêtre du mot de passe l'appelait pourtant — confirmation
// discordante, refus de politique et succès levaient une exception sans rien
// afficher, jusqu'au 7 décembre 2026 (mesuré par la suite
// motdepasse-navigateur). Elle passe par `showToast` du socle, importé.
declare global {
  interface Window {
    /**
     * Appelé après chaque changement de langue.
     *
     * **Déclaré ici, chez son définisseur** : le sas de ce fichier le pose, et la
     * règle de 5.b veut que ce soit lui qui le déclare.
     *
     * Optionnel, et c'est la vérité : la page de connexion ne le pose plus depuis
     * sa conversion, et le sas des libellés vérifie donc son type avant
     * d'appeler. C'est aussi ce qui en fait une **couture** et non une dette :
     * `/app/i18n.js` est un paquet à part sur la connexion et les témoins, où ce
     * fichier n'est pas chargé.
     */
    onLangChange?: () => void;
    /** Le repli de la barre latérale. Lu par l'`onclick` de la page. */
    toggleSidebar: () => void;
    /**
     * La seule **couture d'essai** de la surface du portail : la pastille des
     * notifications ne se mesure pas par son geste, qui la masque après l'avoir
     * rafraîchie. Voir `globales/app-demarrage.ts`, où la couture est déclarée.
     */
    refreshNotifications: () => Promise<unknown[]>;

    // Les huit noms que ce fichier déclarait et que le portail se relisait sur
    // `window` — les cinq vues, `navigate`, `loadMe`,
    // `portailReinitialiserRecherche` — sont **importés** depuis le 14 octobre
    // 2026 (5.e.9). La déclaration part avec la publication : un `interface
    // Window` qui nomme un nom que rien ne pose est une affirmation fausse sur
    // le monde.
  }
}

// ── L'appel d'API, et pourquoi il n'est pas emprunté à `app.js` ──
//
// `app.js` définit un `api()` qui pose `X-OASIS-Request` et ramène à la connexion
// sur 401. Les deux gestes sont déjà ailleurs : l'en-tête est posé sur **tout**
// appel vers l'application par l'enveloppe du socle, et le retour à la connexion
// est `sessionPerdue`, que le socle exporte.
//
// L'emprunter poserait de plus un problème de nom : `window.api` porte **deux
// fonctions différentes** selon la page (voir `modules-hote.ts`), et le
// compilateur refuse de le déclarer deux fois. Un `fetch` nu évite la question.
async function appel(chemin: string, options?: RequestInit): Promise<Response> {
  const res = await fetch(chemin, options);
  if (res.status === 401) {
    sessionPerdue();
    throw new Error('unauthenticated');
  }
  return res;
}

// ══════════ Navigation ══════════

/**
 * Les cinq vues du portail, posées dans l'état partagé.
 *
 * ── Elles sont **fusionnées**, non affectées, et c'est un changement voulu ──
 *
 * L'original faisait `VIEWS = { home: …, … }` : une **affectation**, qui remplace
 * la table. Elle marchait parce que l'hôte des modules chargeait après, et
 * ajoutait ses vues `mod_<CODE>` à la table neuve. Inverser l'ordre des deux
 * balises aurait effacé les vues des modules — sans erreur, et l'on aurait
 * cherché du côté des modules.
 *
 * `Object.assign` sur la table existante rend l'ordre indifférent. Même résultat
 * dans l'ordre actuel, et le piège s'en va avec l'affectation.
 *
 * ── Et l'oubli de cette fonction a cassé le portail ──
 *
 * La première écriture de ce fichier ne la portait pas : `naviguer` ne trouvait
 * aucune vue et repliait tout sur l'accueil. Les contrôles ont dit « la vue du
 * profil se remplit **et ne porte pas ses champs** » — mille lignes de contenu,
 * et les mauvaises. C'est exactement la forme de défaut qu'un contrôle qui
 * mesurerait seulement « l'écran n'est pas vide » aurait laissée passer.
 */
export function poserVuesDeBase(): void {
  Object.assign(vues(), {
    home: renderHome,
    profile: renderProfile,
    users: renderUsers,
    audit: renderAudit,
    config: renderConfig,
  });
}


/**
 * Ouvre une vue. Les vues `mod_<CODE>` sont ajoutées par l'hôte des modules à
 * partir des manifestes des modules installés.
 */
export function naviguer(vue: string): void {
  poserVue(vue);
  portailReinitialiserRecherche();
  // Sortie d'un module plein écran : restaure la barre latérale et la marque.
  if (!String(vue).startsWith('mod_')) basculerPleinEcran(false);
  document.querySelectorAll<HTMLElement>('.portal-nav-btn')
    .forEach((b) => b.classList.toggle('active', b.dataset.view === vue));
  const principal = document.getElementById('mainView');
  if (principal) principal.innerHTML = '<div class="loading-spinner"></div>';
  const rendre = vues()[vue] ?? renderHome;
  rendre().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    if (message === 'unauthenticated') return;
    const zone = document.getElementById('mainView');
    if (zone) zone.innerHTML = `<div class="shell-card">Erreur de chargement : ${escapeHtml(message)}</div>`;
  });
}

// ══════════ Notifications ══════════

interface Notification { id: number; message: string; ts: string }

export async function rafraichirNotifications(): Promise<Notification[]> {
  try {
    // De fond : le relevé part sans geste de l'agent et ne prolonge donc pas la
    // session. Il la prolongeait, et un portail ouvert n'expirait jamais.
    const res = await appel('/api/notifications', { headers: { 'X-OASIS-Fond': '1' } });
    const notifs = (await res.json()) as Notification[];
    const nouvelles = notifs.filter((n) => n.id > dernierVu()).length;
    const pastille = document.getElementById('notifBadge');
    if (pastille) {
      pastille.style.display = nouvelles ? 'flex' : 'none';
      pastille.textContent = String(nouvelles);
    }
    return notifs;
  } catch {
    return [];
  }
}

// ══════════ Démarrage ══════════

export async function chargerMoi(): Promise<void> {
  const res = await appel('/api/me');
  const lu = (await res.json()) as Moi;
  poserMoi(lu);
  const nom = document.getElementById('userName');
  if (nom) nom.textContent = lu.user.fullName ?? '';
  const role = document.getElementById('userRole');
  if (role) role.textContent = lu.user.role;
  const avatar = document.getElementById('userAvatar');
  if (avatar) {
    if (lu.user.photo) {
      avatar.innerHTML = `<img src="${lu.user.photo}" alt="">`;
      avatar.classList.add('has-photo');
    } else {
      avatar.classList.remove('has-photo');
      avatar.textContent = (lu.user.fullName || lu.user.username)
        .split(/\s+/).map((mot) => mot[0]).slice(0, 2).join('').toUpperCase();
    }
  }
  majBandeauInstance();
  const logo = document.getElementById('sidebarLogo');
  const image = lu.aac?.logo;
  if (logo) {
    if (image) {
      logo.innerHTML = `<img src="${image}" alt="Logo AAC">`;
      logo.style.display = 'flex';
    } else {
      logo.innerHTML = '';
      logo.style.display = 'none';
    }
  }
  document.querySelectorAll<HTMLElement>('.portal-nav-btn[data-roles]').forEach((bouton) => {
    const roles = (bouton.dataset.roles ?? '').split(',');
    bouton.style.display = roles.includes(lu.user.role) ? '' : 'none';
  });
  if (lu.user.mustChange) {
    const fenetre = document.getElementById('pwdModal');
    if (fenetre) fenetre.style.display = 'flex';
  }
}

// Le bouton de rétraction de la barre latérale, identique à celui des modules.
const CHEVRON_DROITE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>';
const CHEVRON_GAUCHE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>';

const habillerLeRepli = (replie: boolean): void => {
  const bouton = document.getElementById('sidebarToggle');
  if (!bouton) return;
  bouton.innerHTML = replie ? CHEVRON_DROITE : CHEVRON_GAUCHE;
  bouton.title = replie ? t('sb_expand') : t('sb_collapse');
};

export function basculerBarre(): void {
  habillerLeRepli(document.body.classList.toggle('app-sidebar-collapsed'));
}

export function poserIcones(): void {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon ?? '', 18);
  });
  const marqueEl = document.getElementById('brandLogo');
  if (marqueEl) marqueEl.innerHTML = marque();
  habillerLeRepli(document.body.classList.contains('app-sidebar-collapsed'));
}

/** La bascule de langue redessine la vue courante : ses libellés en dépendent. */
export function langueChangee(): void {
  naviguer(vueCourante());
}

// ══════════ Les gestes de la coquille ══════════

export function brancherGestes(): void {
  document.getElementById('sidebarNav')?.addEventListener('click', (e) => {
    const cible = e.target;
    const bouton = cible instanceof Element ? cible.closest<HTMLElement>('.portal-nav-btn') : null;
    if (bouton) naviguer(bouton.dataset.view ?? 'home');
  });

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    // Un `fetch` nu : session déjà expirée, il n'y a rien à fermer, et demander
    // de se reconnecter pour pouvoir partir n'aurait pas de sens.
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login.html';
  });

  document.getElementById('notifBell')?.addEventListener('click', async () => {
    const panneau = document.getElementById('notifPanel');
    if (!panneau) return;
    if (panneau.style.display !== 'none') { panneau.style.display = 'none'; return; }
    const notifs = await rafraichirNotifications();
    panneau.innerHTML = `<div style="padding:.7rem 1rem;font-weight:700;color:var(--primary);border-bottom:1px solid var(--border);">${escapeHtml(t('notif_title'))}</div>`
      + (notifs.length
        ? notifs.map((n) => `<div class="portal-notif-item">${escapeHtml(n.message)}<div class="notif-ts">${fmtDate(n.ts)}</div></div>`).join('')
        : `<div class="portal-notif-item">${escapeHtml(t('notif_empty'))}</div>`);
    panneau.style.display = 'block';
    if (notifs.length) {
      poserDernierVu(Math.max(...notifs.map((n) => n.id)));
      const pastille = document.getElementById('notifBadge');
      if (pastille) pastille.style.display = 'none';
    }
  });

  document.getElementById('pwdSubmit')?.addEventListener('click', async () => {
    const champ = (id: string): string =>
      (document.getElementById(id) as HTMLInputElement | null)?.value ?? '';
    const oldPassword = champ('pwdOld');
    const newPassword = champ('pwdNew');
    if (newPassword !== champ('pwdConfirm')) {
      showToast(t('mdp_discordants'), 'error');
      return;
    }
    const res = await appel('/api/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPassword, newPassword }),
    });
    if (res.ok) {
      // La page repart : le portail s'est arrêté à la fenêtre, rien d'autre
      // n'est monté, et une session ordinaire le monte en entier.
      showToast(t('mdp_change'), 'success');
      window.location.reload();
      return;
    }
    const data = (await res.json().catch(() => ({}))) as { error?: string; details?: unknown };
    const message = data.error === 'policy'
      ? t('mdp_politique', reglesMotDePasse(data.details))
      : messageErreur(data, res.status);
    showToast(message, 'error', 4500);
  });
}

/** Le démarrage, dans l'ordre du fichier d'origine. */
export async function demarrer(): Promise<void> {
  // Barre latérale étendue à l'ouverture.
  document.body.classList.remove('app-sidebar-collapsed');
  poserIcones();
  poserLangue(localStorage.getItem('pr_lang') ?? 'fr');
  await chargerMoi();
  // Un mot de passe à changer arrête le portail à sa fenêtre : le serveur ne
  // sert plus à cette session que `/api/me`, le changement et la déconnexion.
  if (moi()?.user.mustChange) return;
  // Les vues des modules installés : le registre n'est lisible qu'une session
  // ouverte, d'où ce second appel après `chargerMoi`.
  await enregistrerVues(true);
  // La place qu'une session perdue a retenue, si elle revient à ce compte
  // (BPMN P2) ; à défaut, l'accueil. Le compte est noté pour la prochaine
  // perte : le socle, qui la retient, ne le connaît pas autrement.
  const compte = moi()?.user.username ?? '';
  const reprise = reprendreLaPlace(compte);
  try { sessionStorage.setItem(CLE_COMPTE, compte); } catch { /* stockage fermé : pas de reprise */ }
  // L'instance que cet onglet montre : chaque écriture la déclarera, et le
  // serveur refusera celle qu'un autre onglet aurait rendue fausse (BPMN P4).
  const vue = moi()?.instance_vue;
  try {
    if (vue && typeof vue.courante === 'string') sessionStorage.setItem(CLE_INSTANCE, JSON.stringify(vue.courante));
    else sessionStorage.removeItem(CLE_INSTANCE);
  } catch { /* stockage fermé : les écritures ne déclarent rien, comme avant */ }
  if (!reprise || !(await rouvrirModule(reprise))) naviguer('home');
  void rafraichirNotifications();
  window.setInterval(() => { void rafraichirNotifications(); }, 60000);
  permettreLaReconnexion();
  surveillerExpiration();
}

export { moi };
