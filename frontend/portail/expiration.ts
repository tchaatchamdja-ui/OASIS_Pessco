// OASIS — L'avertissement avant l'expiration de la session (BPMN P2).
//
// La session expire après une période sans activité (TDR §F.3). Jusqu'au
// 10 décembre 2026, l'agent l'apprenait trop tard, au geste qui suivait, et ce
// geste partait vers la page de connexion. Deux défauts, mesurés ce jour-là :
//
//   · rien ne prévenait avant l'échéance ;
//   · elle n'arrivait jamais tant que le portail restait ouvert. Le relevé des
//     notifications, toutes les soixante secondes, prolongeait la session comme
//     un geste de l'agent l'aurait fait. Délai réglé à une minute : une session
//     relevée toutes les vingt secondes répondait encore après quatre-vingt-deux,
//     quand la session témoin, restée sans activité, était coupée.
//
// Le relevé part désormais « de fond » (`X-OASIS-Fond`), et ne prolonge plus.
//
// ── Pourquoi l'échéance vient du serveur ──
//
// L'agent travaille dans le cadre d'un module. Les requêtes de ce cadre
// prolongent la session sans que le portail les voie : le portail ne peut donc
// pas calculer l'échéance lui-même. Il la demande (`GET /api/session`, lecture
// qui ne prolonge pas), et la redemande avant d'avertir comme avant de conclure.
// Une activité dans le cadre referme ainsi l'avertissement d'elle-même.
//
// ── Ce que l'avertissement ne fait pas ──
//
// Il ne sauve pas la saisie en cours. À l'échéance, la place est retenue
// (`sessionPerdue`) et l'agent la retrouve après reconnexion, mais ce qu'il
// avait tapé sans l'enregistrer est perdu : le garder demanderait que chaque
// écran sache dire son état et le rendre. C'est un autre chantier.
import { sessionPerdue } from '../socle/requete';
import { t } from './traductions';

/** Le préavis : l'avertissement s'ouvre quand il reste moins que cela. */
export const PREAVIS_S = 120;
/** Le relevé ordinaire, loin de l'échéance. */
const RELEVE_MS = 30000;
/** Le relevé pendant l'avertissement : une activité dans le cadre doit le refermer vite. */
const RELEVE_AVERTI_MS = 10000;

interface EtatSession { restant_s: number; duree_s: number }

let echeance = 0;
let prochainReleve: number | null = null;
let decompte: number | null = null;

/** L'état de la session, ou `null` si le serveur ne répond pas : hors réseau, on ne conclut rien. */
async function lire(chemin: string, options: RequestInit): Promise<EtatSession | null> {
  try {
    const res = await fetch(chemin, { credentials: 'same-origin', ...options });
    if (res.status === 401) { sessionPerdue(); return null; }
    if (!res.ok) return null;
    const e = (await res.json()) as Partial<EtatSession>;
    return typeof e.restant_s === 'number' ? { restant_s: e.restant_s, duree_s: Number(e.duree_s) || 0 } : null;
  } catch {
    return null;
  }
}

function fenetre(): HTMLElement {
  let f = document.getElementById('expirationSession');
  if (f) return f;
  f = document.createElement('div');
  f.id = 'expirationSession';
  f.className = 'shell-modal-overlay';
  f.setAttribute('role', 'alertdialog');
  f.setAttribute('aria-modal', 'true');
  f.setAttribute('aria-labelledby', 'expirationTitre');
  f.setAttribute('aria-describedby', 'expirationTexte');
  f.style.cssText = 'display:none; top:0; left:0;';
  f.innerHTML = `<div class="shell-modal" style="max-width:440px;">
      <div class="shell-modal-header"><h3 id="expirationTitre"></h3></div>
      <div class="shell-modal-body"><p id="expirationTexte"></p></div>
      <div class="shell-modal-footer">
        <button type="button" class="shell-btn shell-btn-primary" id="expirationRester"></button>
      </div>
    </div>`;
  document.body.appendChild(f);
  (f.querySelector('#expirationTitre') as HTMLElement).textContent = t('session_expire_titre');
  (f.querySelector('#expirationRester') as HTMLElement).textContent = t('session_rester');
  f.querySelector('#expirationRester')?.addEventListener('click', () => { void rester(); });
  return f;
}

const ouverte = (): boolean => {
  const f = document.getElementById('expirationSession');
  return !!f && f.style.display !== 'none';
};

function duree(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function afficherDecompte(): void {
  const reste = Math.max(0, Math.ceil((echeance - Date.now()) / 1000));
  const p = document.getElementById('expirationTexte');
  if (p) p.textContent = t('session_expire_texte', duree(reste));
  // L'échéance locale est passée : le serveur tranche. Une activité dans le
  // cadre a pu la repousser ; sinon `lire` reçoit 401 et ramène à la connexion.
  if (reste === 0) void relever();
}

function ouvrir(): void {
  const f = fenetre();
  const etaitOuverte = ouverte();
  f.style.display = 'flex';
  afficherDecompte();
  if (decompte === null) decompte = window.setInterval(afficherDecompte, 1000);
  if (!etaitOuverte) (document.getElementById('expirationRester') as HTMLButtonElement | null)?.focus();
}

function fermer(): void {
  const f = document.getElementById('expirationSession');
  if (f) f.style.display = 'none';
  if (decompte !== null) { window.clearInterval(decompte); decompte = null; }
}

function planifier(ms: number): void {
  if (prochainReleve !== null) window.clearTimeout(prochainReleve);
  prochainReleve = window.setTimeout(() => { prochainReleve = null; void relever(); }, Math.max(1000, ms));
}

function appliquer(e: EtatSession | null): void {
  if (!e) { planifier(RELEVE_MS); return; }
  echeance = Date.now() + e.restant_s * 1000;
  if (e.restant_s <= PREAVIS_S) {
    ouvrir();
    planifier(Math.min(RELEVE_AVERTI_MS, e.restant_s * 1000 + 500));
  } else {
    fermer();
    planifier(Math.min(RELEVE_MS, (e.restant_s - PREAVIS_S) * 1000 + 500));
  }
}

let enCours = false;
async function relever(): Promise<void> {
  if (enCours) return;
  enCours = true;
  try {
    appliquer(await lire('/api/session', { headers: { 'X-OASIS-Fond': '1' } }));
  } finally {
    enCours = false;
  }
}

/** « Rester connecté » : un geste de l'agent, qui prolonge. */
async function rester(): Promise<void> {
  appliquer(await lire('/api/session/prolonger', { method: 'POST' }));
}

/** Lancée une fois, au démarrage du portail, session ouverte et mot de passe à jour. */
export function surveillerExpiration(): void {
  void relever();
}
