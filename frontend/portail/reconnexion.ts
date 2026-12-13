// OASIS — Se reconnecter sans quitter l'écran (BPMN P2).
//
// Une session expirée emmenait la fenêtre entière à la connexion. La place était
// rouverte ensuite, mais ce que l'agent avait tapé sans l'enregistrer partait
// avec la page — mesuré le 12 décembre 2026 : une carence remplie dans CARE, la
// session coupée, « Enregistrer » ; après reconnexion, rien au serveur et rien à
// l'écran.
//
// Retenir la saisie aurait demandé que chaque écran sache dire son état et le
// rendre. On ne le demande à aucun : **l'écran reste où il est**. La page de
// connexion s'ouvre par-dessus, dans un cadre, et la requête refusée attend
// (`fetchMarque`, dans le socle) pour repartir une fois la session revenue.
//
// ── Ce que ce voile protège, et ce qu'il ne protège pas ──
//
// Il est opaque et rend le reste de la page inerte : une session expirée veut
// dire que l'agent s'est peut-être éloigné, et ce qu'il regardait ne doit ni se
// lire ni se manier. C'est un écran verrouillé, non un effacement : les données
// déjà affichées restent dans la mémoire de l'onglet. Passé le délai d'une
// reprise, la page part donc à la connexion comme avant.
//
// ── Un autre compte n'hérite de rien ──
//
// La requête en attente appartient à l'agent qui l'a faite. Si c'est un autre
// compte qui se connecte, la page repart de l'accueil : ni l'écran, ni la
// saisie, ni l'écriture en attente ne lui sont remis.
import { CLE_COMPTE, CLE_REPRISE, RECONNEXION_FAITE, REPRISE_VALIDE_MS, retenirLaPlace, sessionPerdue } from '../socle/requete';
import { t } from './traductions';

const ID = 'reconnexionSession';

let attente: Promise<void> | null = null;

function compteAttendu(): string {
  try { return sessionStorage.getItem(CLE_COMPTE) ?? ''; } catch { return ''; }
}

/** Le compte de la session, ou `null` s'il n'y en a pas — ou si le serveur ne répond pas. */
async function compteConnecte(): Promise<{ compte: string; aChanger: boolean } | null> {
  try {
    const res = await fetch('/api/me', { headers: { 'X-OASIS-Fond': '1' } });
    if (!res.ok) return null;
    const lu = (await res.json()) as { user?: { username?: string; mustChange?: boolean } };
    return lu.user?.username ? { compte: lu.user.username, aChanger: !!lu.user.mustChange } : null;
  } catch {
    return null;
  }
}

function ouvrirLeVoile(): { fermer: () => void; cadre: HTMLIFrameElement } {
  const avant = document.activeElement as HTMLElement | null;
  const voile = document.createElement('div');
  voile.id = ID;
  voile.setAttribute('role', 'dialog');
  voile.setAttribute('aria-modal', 'true');
  voile.setAttribute('aria-label', t('session_reconnexion'));
  voile.style.cssText = 'position:fixed; inset:0; z-index:2147483647; background:var(--primary, #1e3a5f);';
  const cadre = document.createElement('iframe');
  cadre.src = '/login.html';
  cadre.title = t('session_reconnexion');
  cadre.style.cssText = 'display:block; width:100%; height:100%; border:0;';
  voile.appendChild(cadre);
  // Seuls les éléments que ce voile a rendus inertes le quitteront avec lui.
  const couverts = [...document.body.children]
    .filter((e): e is HTMLElement => e instanceof HTMLElement && !e.inert);
  couverts.forEach((e) => { e.inert = true; });
  document.body.appendChild(voile);
  cadre.focus();
  return {
    cadre,
    fermer: () => {
      voile.remove();
      couverts.forEach((e) => { e.inert = false; });
      avant?.focus?.();
    },
  };
}

/**
 * Demande la reconnexion par-dessus l'écran. Résolue quand le **même** compte
 * est revenu ; jamais résolue si la page repart — un autre compte, un mot de
 * passe à changer, un délai passé : qui attendait disparaît avec elle.
 */
function reconnecter(): Promise<void> {
  if (attente) return attente;
  const compte = compteAttendu();
  // La page rechargée pendant la reconnexion retrouve au moins sa place.
  retenirLaPlace();
  attente = new Promise<void>((revenu) => {
    const { cadre, fermer } = ouvrirLeVoile();
    const conclure = async (): Promise<void> => {
      const c = await compteConnecte();
      if (!c || !attente) return;
      if (c.compte !== compte || c.aChanger) { window.location.href = '/'; return; }
      window.removeEventListener('message', surMessage);
      document.removeEventListener('visibilitychange', surRetour);
      window.clearTimeout(limite);
      try { sessionStorage.removeItem(CLE_REPRISE); } catch { /* stockage fermé */ }
      attente = null;
      fermer();
      revenu();
    };
    const surMessage = (e: MessageEvent): void => {
      if (e.origin === window.location.origin && e.source === cadre.contentWindow && e.data === RECONNEXION_FAITE) {
        void conclure();
      }
    };
    // Reconnecté dans un autre onglet : celui-ci le voit en revenant devant.
    const surRetour = (): void => { if (!document.hidden) void conclure(); };
    const limite = window.setTimeout(() => {
      delete window.__oasisReconnecter;
      sessionPerdue();
    }, REPRISE_VALIDE_MS);
    window.addEventListener('message', surMessage);
    document.addEventListener('visibilitychange', surRetour);
  });
  return attente;
}

/** Posée une fois le portail démarré : avant, il n'y a pas d'écran à garder. */
export function permettreLaReconnexion(): void {
  if (!compteAttendu()) return;
  window.__oasisReconnecter = reconnecter;
}
