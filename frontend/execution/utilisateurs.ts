// OASIS — « Exécution de la Surveillance » (SURV) : « Mes utilisateurs », les
// comptes de l'organisme, en vue Prestataire (ADR-003, 5.c — n° 5.f.155).
//
// Le prestataire tient ses propres comptes : création, droits confiés, mots de
// passe. Converti de `public/modules/execution/js/exec-utilisateurs.js`, à la
// lettre : mêmes chaînes, mêmes replis, mêmes appels, dans le même ordre. Les
// noms des autres fichiers de l'écran sont lus par `partage.ts`, au moment de
// l'appel.
//
// Les trois caches étaient des `let` du premier niveau : des globales
// lexicales, qu'aucun autre fichier de la page ni aucune suite ne lit (mesuré).
// Ils deviennent propres au module.
import {
  annoncer, api, confirmer, esc, escAttr, estPrestataire, execApiRacine, fermerFenetre, icones, messageDe,
  ouvrirFenetre, te,
} from './partage';

/** Un compte de l'organisme, tel que la route le rend. */
interface UtilisateurPrest {
  id?: string;
  nom_utilisateur?: string;
  username?: string;
  nom?: string;
  prenom?: string;
  email?: string;
  role?: string;
  droits?: string[];
  actif?: unknown;
  has_temp_password?: unknown;
}

/** Un rôle ou un droit que l'administrateur de l'organisme peut confier. */
interface Confiable {
  cle?: string;
  libelle?: string;
  aide?: string;
}

/** La réponse de `GET …/mes-utilisateurs` : la liste seule, ou décrite. */
interface ReponseMesUtilisateurs {
  utilisateurs?: UtilisateurPrest[];
  roles?: Confiable[];
  droits?: Confiable[];
}

/** Un champ du formulaire, lu comme l'ancien le lisait : `?.value`. */
const champ = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;

// ══════════════════════════════════════
//  MES UTILISATEURS (prestataire-scoped)
//  Accessible uniquement aux utilisateurs M3_Prestataire.
//  Les utilisateurs créés ici sont rattachés au même prestataire
//  et ont uniquement rôle M3_Prestataire.
// ══════════════════════════════════════

// Comptes de l'organisme, plus les rôles et droits que l'administrateur peut
// confier — la route les décrit, l'écran n'en fixe aucun en dur.
let _mesUtilisateursCache: UtilisateurPrest[] = [];
let _mesRolesCache: Confiable[] = [];
let _mesDroitsCache: Confiable[] = [];

export function execRenderMesUtilisateurs(): string {
  if (!estPrestataire()) {
    return `<div class="page-content"><div class="text-center">${te('no_data')}</div></div>`;
  }
  const title = te('mes_utilisateurs');
  const newLabel = 'Ajouter Utilisateur';
  const searchPh = 'Rechercher';
  return `
    <div class="page-content">
        <div class="portal-page-header" style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1rem;">
            <h2 style="margin:0;">${esc(title)}</h2>
            <div class="portal-page-actions" style="display:flex;gap:0.5rem;align-items:center;">
                <input type="text" class="shell-input" id="mesUsersSearch" placeholder="${escAttr(searchPh)}" oninput="_pesSearchInput(this, execRenderMesUsersTable)" style="min-width:200px;">
                <button class="shell-btn shell-btn-primary" onclick="execOpenMesUserModal()">${icones().add || '+'} ${esc(newLabel)}</button>
            </div>
        </div>
        <div id="mesUsersTable"><div class="loading-spinner"></div></div>
    </div>`;
}

export async function execLoadMesUtilisateurs(): Promise<void> {
  try {
    const r = await api(`${execApiRacine()}/mes-utilisateurs`) as ReponseMesUtilisateurs;
    _mesUtilisateursCache = Array.isArray(r) ? r : (r.utilisateurs || []);
    _mesRolesCache = (r && r.roles) || [];
    _mesDroitsCache = (r && r.droits) || [];
    execRenderMesUsersTable();
  } catch (e) {
    console.error('Mes utilisateurs load error:', e);
    const el = document.getElementById('mesUsersTable');
    if (el) el.innerHTML = `<div class="text-center" style="color:var(--danger);">${messageDe(e) || 'Erreur'}</div>`;
  }
}

export function execRenderMesUsersTable(): void {
  const el = document.getElementById('mesUsersTable');
  if (!el) return;
  const searchVal = (champ('mesUsersSearch')?.value || '').toLowerCase();
  const users = _mesUtilisateursCache.filter(u => !searchVal
    || (u.nom_utilisateur || u.nom || '').toLowerCase().includes(searchVal)
    || (u.nom || '').toLowerCase().includes(searchVal)
    || (u.prenom || '').toLowerCase().includes(searchVal)
    || (u.email || '').toLowerCase().includes(searchVal));

  // Intitulés de colonnes : ce que chacune contient réellement.
  const L = {
    utilisateur: 'Utilisateur',
    email: 'Courriel (identifiant)',
    motDePasse: 'Mot de passe',
    role: 'Rôle',
    droits: 'Droits confiés',
    statut: 'Statut',
    actions: 'Actions',
    actif: 'Actif',
    inactif: 'Inactif',
    editer: 'Modifier',
    reinitialiser: 'Réinitialiser le mot de passe',
    desactiver: 'Désactiver le compte',
    activer: 'Activer le compte',
    voir: 'Voir le mot de passe temporaire',
  };

  if (!users.length) {
    el.innerHTML = `<div class="text-center" style="padding:2rem;color:var(--text-muted);">${te('aucun_utilisateur')}</div>`;
    return;
  }

  const libelleRole = (cle: string | undefined): string | undefined => {
    const r = _mesRolesCache.find(x => x.cle === cle);
    return r ? r.libelle : (cle || '').replace('M3_', '');
  };
  const libelleDroit = (cle: string): string | undefined => {
    const d = _mesDroitsCache.find(x => x.cle === cle);
    return d ? d.libelle : cle;
  };

  el.innerHTML = `<div class="card"><div class="exec-etats-corps exec-mes-users" style="padding:0 0.75rem 0.75rem;overflow-x:auto;">
      <table class="exec-data-table exec-compact-table exec-etats-table"
        style="font-size:0.8rem;table-layout:fixed;min-width:900px;">
        <thead><tr>
            <th>${L.utilisateur}</th>
            <th style="width:240px;">${L.email}</th>
            <th style="width:135px;">${L.motDePasse}</th>
            <th style="width:150px;">${L.role}</th>
            <th style="width:105px;">${L.droits}</th>
            <th style="width:85px;">${L.statut}</th>
            <th style="width:105px;text-align:center;">${L.actions}</th>
        </tr></thead>
        <tbody>${users.map(u => {
          const actif = u.actif !== false && u.actif !== 0;
          const droits = u.droits || [];
          const nomComplet = [u.prenom, u.nom].filter(Boolean).join(' ');
          return `<tr class="${!actif ? 'row-inactive' : ''}">
                <td><strong>${esc(nomComplet || u.nom_utilisateur || u.username || '—')}</strong></td>
                <td class="exec-mes-users-mail">${esc(u.email || '')}</td>
                <td class="exec-mes-users-pw">
                    <span id="mes-pw-mask-${u.id}" style="font-family:monospace;letter-spacing:2px;">••••••••</span>
                    <span id="mes-pw-clear-${u.id}" style="display:none;font-family:monospace;font-weight:600;color:var(--primary);"></span>
                    ${u.has_temp_password ? `<button class="shell-btn-icon" onclick="execRevealMesUserPassword('${u.id}')" title="${L.voir}" aria-label="${L.voir}">${icones().eye}</button>` : ''}
                </td>
                <td><span class="shell-badge badge-active">${esc(libelleRole(u.role))}</span></td>
                <td title="${escAttr(droits.map(libelleDroit).join(', '))}">
                    ${droits.length === _mesDroitsCache.length
                      ? `<span class="exec-statut-etape">${te('droits_tous')}</span>`
                      : (droits.length
                        ? `<span class="exec-statut-etape">${te('droits_n_sur', droits.length, _mesDroitsCache.length)}</span>`
                        : `<span class="exec-statut-etape arrete">${te('droits_aucun')}</span>`)}
                </td>
                <td><span class="shell-badge ${actif ? 'badge-active' : 'badge-inactive'}">${actif ? L.actif : L.inactif}</span></td>
                <td class="exec-etats-actions">
                    <button class="shell-btn-icon" onclick="execOpenMesUserModal('${u.id}')" title="${L.editer}" aria-label="${L.editer}">${icones().edit}</button>
                    <button class="shell-btn-icon" onclick="execResetMesUserPw('${u.id}')" title="${L.reinitialiser}" aria-label="${L.reinitialiser}">${icones().reset || icones().sync}</button>
                    <button class="shell-btn-icon" onclick="execToggleMesUser('${u.id}', ${actif ? 'false' : 'true'})"
                        title="${actif ? L.desactiver : L.activer}" aria-label="${actif ? L.desactiver : L.activer}">${actif ? icones().x || icones().close : icones().check}</button>
                </td>
            </tr>`;
        }).join('')}</tbody>
      </table>
    </div></div>`;
}

export function execOpenMesUserModal(userId?: unknown): void {
  const user = userId ? _mesUtilisateursCache.find(u => u.id === userId) : null;
  const titre = userId ? 'Modifier l’utilisateur' : 'Ajouter Utilisateur';
  const droitsCoches: (string | undefined)[] = user ? (user.droits || []) : _mesDroitsCache.map(d => d.cle);
  const roleCourant = (user && user.role) || 'PRESTATAIRE';

  const roles: Confiable[] = _mesRolesCache.length ? _mesRolesCache : [
    { cle: 'ADMIN_PRESTATAIRE', libelle: 'Administrateur du prestataire', aide: '' },
    { cle: 'PRESTATAIRE', libelle: 'Utilisateur du prestataire', aide: '' },
  ];

  const body = `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>Courriel</label>
                <input id="muEmail" class="shell-input" type="email" value="${escAttr(user?.email || '')}"
                    placeholder="${te('ex_courriel_prestataire')}">
                <small class="shell-hint">${te('courriel_identifiant')}</small>
            </div>
            <div class="shell-form-group"><label>${te('col_nom')}</label>
                <input id="muNom" class="shell-input" value="${escAttr(user?.nom || '')}">
            </div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${te('prenom_col')}</label>
                <input id="muPrenom" class="shell-input" value="${escAttr(user?.prenom || '')}">
            </div>
            <div class="shell-form-group"><label>${te('status')}</label>
                <select id="muActif" class="shell-input">
                    <option value="true" ${user?.actif !== false && user?.actif !== 0 ? 'selected' : ''}>Actif</option>
                    <option value="false" ${user?.actif === false || user?.actif === 0 ? 'selected' : ''}>Inactif</option>
                </select>
            </div>
        </div>
        <div class="shell-form-group"><label>${te('col_role')}</label>
            <select id="muRole" class="shell-input">
                ${roles.map(r => `<option value="${r.cle}" ${r.cle === roleCourant ? 'selected' : ''}>${esc(r.libelle)}</option>`).join('')}
            </select>
        </div>
        <div class="shell-form-group">
            <label>${te('droits_confies')}</label>
            <div class="exec-droits-liste">
                ${_mesDroitsCache.map(d => `
                    <label class="exec-droit">
                        <input type="checkbox" class="mu-droit" value="${d.cle}" ${droitsCoches.includes(d.cle) ? 'checked' : ''}>
                        <span><strong>${esc(d.libelle)}</strong><em>${esc(d.aide || '')}</em></span>
                    </label>`).join('')}
            </div>
        </div>
    `;
  const footer = `
        <button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">Annuler</button>
        <button class="shell-btn shell-btn-primary" onclick="execSaveMesUser('${userId || ''}')">${te('save')}</button>
    `;
  ouvrirFenetre(titre, body, footer);
}

// Désactiver un compte plutôt que le supprimer : l'historique reste lisible.
export async function execToggleMesUser(userId: unknown, actif: unknown): Promise<void> {
  try {
    await api(`${execApiRacine()}/mes-utilisateurs/${userId}`, {
      method: 'PUT', body: JSON.stringify({ actif }),
    });
    annoncer(actif ? te('compte_active') : te('compte_desactive'), 'success');
    await execLoadMesUtilisateurs();
  } catch (e) {
    annoncer(messageDe(e) || te('erreur_generique'), 'error');
  }
}

export async function execSaveMesUser(userId: unknown): Promise<void> {
  const email = champ('muEmail')?.value.trim() || '';
  const data = {
    // Le courriel fait l'identifiant : un seul champ, une seule vérité.
    nom_utilisateur: email,
    email,
    nom: champ('muNom')?.value.trim() || '',
    prenom: champ('muPrenom')?.value.trim() || '',
    actif: champ('muActif')?.value === 'true',
    role: champ('muRole')?.value || 'PRESTATAIRE',
    droits: [...document.querySelectorAll<HTMLInputElement>('.mu-droit:checked')].map(c => c.value),
  };
  if (!data.email) {
    annoncer(te('champs_requis'), 'error');
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    annoncer('Courriel invalide', 'error');
    return;
  }
  try {
    if (userId) {
      await api(`${execApiRacine()}/mes-utilisateurs/${userId}`, {
        method: 'PUT', body: JSON.stringify(data),
      });
    } else {
      const res = await api(`${execApiRacine()}/mes-utilisateurs`, {
        method: 'POST', body: JSON.stringify(data),
      }) as { temp_password?: string };
      if (res.temp_password) {
        annoncer(`${te('mot_de_passe_genere')} : ${res.temp_password}`, 'warning');
      }
    }
    fermerFenetre();
    await execLoadMesUtilisateurs();
  } catch (e) {
    annoncer(messageDe(e) || te('erreur_generique'), 'error');
  }
}

export async function execResetMesUserPw(userId: unknown): Promise<void> {
  if (!await confirmer(te('confirmer_reinit_mdp'))) return;
  try {
    const res = await api(`${execApiRacine()}/mes-utilisateurs/${userId}/reset-password`, { method: 'POST' }) as { new_password?: string };
    annoncer(`${te('mot_de_passe_genere')} : ${res.new_password}`, 'warning');
    const user = _mesUtilisateursCache.find(u => u.id === userId);
    if (user?.email) {
      const subject = encodeURIComponent('Réinitialisation de mot de passe - PESSCO');
      const body = encodeURIComponent(`Bonjour,\n\nVotre mot de passe a été réinitialisé.\n\nNom d'utilisateur : ${user.email}\nNouveau mot de passe : ${res.new_password}\n\nVeuillez changer votre mot de passe lors de votre prochaine connexion.\n\nCordialement`);
      window.location.href = `mailto:${user.email}?subject=${subject}&body=${body}`;
    }
    await execLoadMesUtilisateurs();
  } catch (e) {
    annoncer(messageDe(e) || te('erreur_generique'), 'error');
  }
}

export function execRevealMesUserPassword(userId: unknown): void {
  // ── Les libellés viennent de la table du module, non de celle du portail ──
  //
  // Ces quatre-là passaient par `pt`, la table de 15 libellés que le portail
  // prête à la coquille. Six des sept clés que ce fichier lui demandait n'y
  // sont pas : il les avait reprises de PR, dont la table les porte. `pt`
  // rendant la clé quand elle manque, l'écran affichait « password »,
  // « confirm_admin_password », et un mot de passe annoncé par
  // « password_gen ». Le repli français écrit à côté de chaque appel ne
  // pouvait jamais servir — `pt` est toujours une fonction ; c'est la **clé**
  // qui manquait, et un repli sur l'absence de la fonction ne garde pas de
  // cela. Mesuré le 9 novembre 2026, en exerçant l'écran pour la première
  // fois (n° 5.f.76).
  const L = {
    title: te('confirmer_votre_mdp'),
    pw: te('mot_de_passe'),
    cancel: te('annuler_court'),
    confirm: te('confirmer_tout_court'),
  };
  ouvrirFenetre(L.title, `
        <div class="shell-form-group">
            <label>${L.pw}</label>
            <input type="password" id="mesAdminPwConfirm" class="shell-input" placeholder="${L.pw}">
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${L.cancel}</button>
        <button class="shell-btn shell-btn-primary" onclick="execDoRevealMesUserPassword('${userId}')">${L.confirm}</button>`);
  setTimeout(() => document.getElementById('mesAdminPwConfirm')?.focus(), 200);
}

export async function execDoRevealMesUserPassword(userId: unknown): Promise<void> {
  const adminPw = champ('mesAdminPwConfirm')?.value || '';
  if (!adminPw) { annoncer(te('champs_requis'), 'error'); return; }
  try {
    const res = await api(`${execApiRacine()}/mes-utilisateurs/${userId}/reveal-password`, {
      method: 'POST', body: JSON.stringify({ admin_password: adminPw }),
    }) as { temp_password?: string };
    fermerFenetre();
    const maskEl = document.getElementById(`mes-pw-mask-${userId}`);
    const clearEl = document.getElementById(`mes-pw-clear-${userId}`);
    if (maskEl && clearEl && res.temp_password) {
      maskEl.style.display = 'none';
      clearEl.textContent = res.temp_password;
      clearEl.style.display = 'inline';
      setTimeout(() => {
        maskEl.style.display = 'inline';
        clearEl.style.display = 'none';
        clearEl.textContent = '';
      }, 10000);
    }
  } catch (e) {
    annoncer(messageDe(e) || te('erreur_generique'), 'error');
  }
}
