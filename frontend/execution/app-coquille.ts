// OASIS — « Exécution de la Surveillance » (SURV) : la navigation, le thème et
// la langue, la barre latérale, la coquille de l'écran, l'aiguillage des pages
// et la page des notifications reçues par un prestataire (ADR-003, 5.c —
// n° 5.f.172).
//
// L'indentation est celle d'`exec-app.js` : les gabarits sur plusieurs lignes
// portent leurs blancs dans le HTML qu'ils rendent.
//
// `execCloseSlider` est **remplacé** par le processus d'une activité, et
// `execNavigateTo` **enveloppé** par la page : ils se lisent sur `window` au
// moment de l'appel, comme l'ancien les lisait par leur nom nu. Les pages de
// l'aiguillage sont celles des autres paquets, lues de même.
import { EXEC_ICONS, EXEC_NAV, EXEC_NAV_PRESTATAIRE, EXEC_STATE } from './app-etat';
import { fermerVolet, requis, te } from './partage';
import { naviguer } from './partage-processus';
import {
    _esc, _escAttr, _execCanContribute, _execIsPrestataire, _execPrestatairesDuCompte, _execStatusBadge, _formatDate, _userM3Role,
} from './app-aides';
import { _execRenderFilterBar } from './app-filtres';

declare const OASIS_THEMES: readonly string[];

// ══════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════

export function execNavigateTo(page: string): void {
    // Prestataires ("Mes Activités" workspace) can navigate only among their 4 pages.
    if (_execIsPrestataire()) {
        const allowed = ['dashboard', 'prestataire_notifications', 'rapports', 'constatations', 'mes_utilisateurs'];
        if (!allowed.includes(page)) page = 'dashboard';
    }
    // Close any open slider to avoid stale dossier forms persisting across pages
    if (EXEC_STATE.sliderOpen) fermerVolet();
    // Close also the checklist filler / items editor if open
    document.getElementById('execChkFillerWrap')?.remove();
    document.getElementById('execCliEditorWrap')?.remove();
    EXEC_STATE.currentPage = page;
    EXEC_STATE.selectedDossier = null;
    // Le menu Constatations s'ouvre toujours sur « Suivi ».
    if (page === 'constatations') EXEC_STATE.currentConstSub = 'suivi';
    execUpdateNavUI();
    execRenderPage();
    document.querySelector('.app-sidebar')?.classList.remove('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.remove('show');
}

export function execUpdateNavUI(): void {
    document.querySelectorAll<HTMLElement>('.nav-btn').forEach(btn => {
        const p = btn.dataset.page;
        btn.classList.toggle('active', p === EXEC_STATE.currentPage);
    });
    // MAJ du titre de la barre supérieure : Module / Page courante
    const _isPrest = _execIsPrestataire();
    const _cfg = (_isPrest ? EXEC_NAV_PRESTATAIRE : EXEC_NAV)[EXEC_STATE.currentPage];
    const _label = _cfg ? (te(_cfg.labelKey) || _cfg.labelKey) : '';
    const _span = document.querySelector('.app-header .header-module-title span');
    if (_span) _span.textContent = te('module_title') + (_label ? ' / ' + _label : '');
}

export function execSetTheme(theme: unknown): void {
    EXEC_STATE.theme = theme as string;
    requis('oasisAppliquerTheme')(theme as string);
}

export async function execSetLang(lang: unknown): Promise<void> {
    EXEC_STATE.lang = lang as string;
    localStorage.setItem('pr_lang', lang as string);
    // L'attribut `lang` de la page suit : un lecteur d'écran prononce alors
    // l'écran dans la langue où il est écrit.
    requis('oasisPoserLangue')(lang as string);
    if (window.PESSCO) window.PESSCO.lang = lang as string;
    // Changer de langue n'est pas quitter le formulaire ouvert : on le rejoue
    // dans la nouvelle langue. execNavigateTo referme le volet au passage,
    // d'où la capture avant l'appel.
    const rejouer = EXEC_STATE.voletRejouer;
    const retour = EXEC_STATE.retourVolet;
    // Le volet de traduction d'abord : rendre avant qu'il soit là donnerait un
    // écran resté en français, sans erreur ni trace.
    await requis('execVolet')(lang as string);
    execRenderApp();
    naviguer(EXEC_STATE.currentPage);
    if (typeof rejouer === 'function') {
        EXEC_STATE.retourVolet = retour;
        setTimeout(rejouer as () => void, 0);
    }
}

export function execToggleSidebar(): void {
    EXEC_STATE.sidebarCollapsed = !EXEC_STATE.sidebarCollapsed;
    // L'ancien passait le booléen, que `Storage` convertit lui-même : on le passe tel quel.
    (localStorage.setItem as (this: Storage, cle: string, valeur: unknown) => void).call(localStorage, 'exec_sidebar', EXEC_STATE.sidebarCollapsed);
    document.querySelector('.app-sidebar')?.classList.toggle('collapsed', EXEC_STATE.sidebarCollapsed);
    document.querySelector('.app-layout')?.classList.toggle('sidebar-collapsed', EXEC_STATE.sidebarCollapsed);
    // Le slider (appended to body) doit aussi connaître l'état pour adapter sa largeur.
    document.body.classList.toggle('exec-sidebar-collapsed', EXEC_STATE.sidebarCollapsed);
    document.body.classList.toggle('app-sidebar-collapsed', EXEC_STATE.sidebarCollapsed);
    // Update chevron direction
    const toggleBtn = document.querySelector('.sidebar-toggle');
    if (toggleBtn) {
        toggleBtn.innerHTML = EXEC_STATE.sidebarCollapsed
            ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>'
            : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>';
    }
}

export function execToggleMobileSidebar(): void {
    document.querySelector('.app-sidebar')?.classList.toggle('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.toggle('show');
}

// ── Champ de recherche des barres de filtres ──
// Le re-rendu est différé de 300 ms, puis le focus et la position du curseur
// sont rendus au champ, que le rendu a recréé. La fonction vient du socle
// (`/shared/app/oasis-utils.js`), que ce module ne charge pas — il tient ses
// propres helpers — et son absence faisait échouer le `oninput` sans bruit :
// la recherche ne filtrait rien, dans toutes les barres du module.
// L'anti-rebond vient du socle (oasis-commun.js).
export function _pesSearchInput(input: unknown, apply: unknown): void { requis('oasisSaisieDifferee')(input as HTMLInputElement, apply as () => void); }

export function execResetFilters(): void {
    EXEC_STATE.filters = { domaine: '', secteur: '', prestataire: '', statut: '', search: '', annee: '', trimestre: '', criticite: '', type_supervision: '', mode_supervision: '', avancement: '' };
    execRenderPage();
}

// ══════════════════════════════════════
//  RENDER APP SHELL
// ══════════════════════════════════════

export function execRenderApp(): void {
    const S = EXEC_STATE;
    document.body.classList.toggle('exec-sidebar-collapsed', !!S.sidebarCollapsed);
    document.body.classList.toggle('app-sidebar-collapsed', !!S.sidebarCollapsed);
    const initials = (S.user?.nom || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    // Prestataires see a dedicated "Mes Activités" workspace with 4 scoped pages.
    const isPrestataire = _execIsPrestataire();

    // Build header title : Module / Page (+ prestataire si M3_Prestataire)
    const _navCfg = (isPrestataire ? EXEC_NAV_PRESTATAIRE : EXEC_NAV)[S.currentPage];
    const _pageLabel = _navCfg ? (te(_navCfg.labelKey) || _navCfg.labelKey) : '';
    let headerTitle = te('module_title');
    if (_pageLabel) headerTitle = `${headerTitle} / ${_pageLabel}`;
    if (isPrestataire) {
        const _pid = S.user?.prestataire_id || '';
        const _prest = (S.data?.prestataires || []).find(p => p.id === _pid);
        const _pname = _prest ? (_prest.nom || _prest.trigramme || '') : '';
        if (_pname) headerTitle = `${headerTitle} | ${_pname}`;
    }

    let navHtml = '';
    if (isPrestataire) {
        // Pas d'intitulé de section : les entrées parlent d'elles-mêmes.
        for (const [key, config] of Object.entries(EXEC_NAV_PRESTATAIRE)) {
            navHtml += `<button class="nav-btn ${S.currentPage === key ? 'active' : ''}" data-page="${key}" onclick="execNavigateTo('${key}')" title="${te(config.labelKey)}">
                ${EXEC_ICONS[config.icon] || ''} <span>${te(config.labelKey)}</span>
            </button>`;
        }
    } else {
        for (const [key, config] of Object.entries(EXEC_NAV)) {
            if (config.reserve === 'admin' && !requis('_execPeutProcessus')()) continue;
            // Deuxième réserve : les pages dont tous les gestes exigent
            // `CONTRIBUTEUR` côté serveur. Une entrée qu'un lecteur voit et qui
            // ne lui rend que des refus est un bouton qui ment.
            if (config.reserve === 'contribue' && !_execCanContribute()) continue;
            navHtml += `<button class="nav-btn ${S.currentPage === key ? 'active' : ''}" data-page="${key}" onclick="execNavigateTo('${key}')" title="${te(config.labelKey)}">
                ${EXEC_ICONS[config.icon] || ''} <span>${te(config.labelKey)}</span>
            </button>`;
        }
    }

    // En-tête vide : le retour au portail vient de la coquille commune, qui
    // remplace le bouton de déconnexion. Ce module posait en plus le sien, sous
    // condition de `window.PESSCO` — qu'il met, lui, bel et bien —, si bien que
    // les deux paraissaient. La Planification et les Profils de Risque n'ont
    // plus le leur ; celui-ci suit.
    (document.getElementById('app') as HTMLElement).innerHTML = `
    <div class="app-layout exec-module ${S.sidebarCollapsed ? 'sidebar-collapsed' : ''}">
        <aside class="app-sidebar ${S.sidebarCollapsed ? 'collapsed' : ''}">
            <div class="sidebar-header"></div>
            <nav class="sidebar-nav">${navHtml}</nav>
            <div class="sidebar-footer">
                <div class="theme-selector sidebar-theme-selector">
                    ${OASIS_THEMES.map(th =>
                        `<div class="theme-dot ${S.theme===th?'active':''}" data-theme="${th}" onclick="execSetTheme('${th}')" title="${requis('oasisNomTheme')(th)}"></div>`
                    ).join('')}
                </div>
                <div class="lang-selector sidebar-lang-selector">
                    ${['FR','EN','PT'].map(l =>
                        `<button class="lang-btn ${S.lang===l.toLowerCase()?'active':''}" onclick="execSetLang('${l.toLowerCase()}')">${l}</button>`
                    ).join('')}
                </div>
            </div>
            <button class="sidebar-toggle" onclick="execToggleSidebar()">
                ${S.sidebarCollapsed ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>' : EXEC_ICONS.chevron}
            </button>
        </aside>
        <div class="sidebar-backdrop" onclick="execToggleMobileSidebar()"></div>
        <div class="app-content">
            <header class="app-header">
                <div class="header-left">
                    <button class="btn-icon mobile-menu-btn" onclick="execToggleMobileSidebar()" aria-label="${te("ouvrir_menu")}" title="${te("ouvrir_menu")}">${EXEC_ICONS.menu}</button>
                    <div class="header-module-title">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color:var(--exec-accent, var(--accent))">
                            <polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                        </svg>
                        <span>${_esc(headerTitle)}</span>
                    </div>
                </div>
                <div class="header-right">
                    <div class="exec-notif-bell" onclick="execToggleNotifPanel()" title="Notifications" style="position:relative;cursor:pointer;padding:0.35rem;">
                        ${EXEC_ICONS.bell}
                        <span class="exec-notif-badge" id="execNotifBadge" style="display:none;"></span>
                    </div>
                    <div class="user-info">
                        <div class="user-avatar">${initials}</div>
                        <span>${((S.user?.prenom || '') + ' ' + (S.user?.nom || '')).trim()}</span>
                        <span class="role-badge">${_userM3Role()}</span>
                    </div>
                    <button class="btn-logout">${EXEC_ICONS.logout} ${te('logout')}</button>
                </div>
            </header>
            <main class="main-content" id="exec-content"></main>
        </div>
    </div>`;
}

// ══════════════════════════════════════
//  RENDER PAGE CONTENT
// ══════════════════════════════════════

export function execRenderPage(): void {
    const el = document.getElementById('exec-content');
    if (!el) return;

    let content: unknown = '';
    switch (EXEC_STATE.currentPage) {
        case 'dashboard': content = requis('execRenderDashboard')(); break;
        case 'plan_surveillance': content = requis('execRenderPlans')(); break;
        case 'declenchement': content = requis('execRenderDeclenchement')(); break;
        case 'execution': content = requis('execRenderExecution')(); break;
        case 'prestataires': content = requis('execRenderPrestataires')(); break;
        case 'constatations': content = requis('execRenderConstatations')(); break;
        case 'rapports': content = requis('execRenderRapports')(); break;
        case 'etats': content = requis('execRenderEtats')(); break;
        case 'processus': content = requis('execRenderProcessus')(); break;
        case 'parametres': content = requis('execRenderParametres')(); break;
        case 'prestataire_notifications': content = execRenderPrestataireNotifications(); break;
        case 'mes_utilisateurs': content = requis('execRenderMesUtilisateurs')(); break;
        default: content = `<div class="text-center">${te('no_data')}</div>`;
    }
    el.innerHTML = content as string;
    if (EXEC_STATE.currentPage === 'mes_utilisateurs') requis('execLoadMesUtilisateurs')();
    // Le calendrier s'ouvre sur la date du jour : c'est de là qu'on regarde.
    if (EXEC_STATE.currentPage === 'dashboard') requis('execGanttAujourdhui')();
}

// ── « Espace Prestataire » : la page supprimée le 8 novembre 2026 ──
//
// `execRenderPrestataireHome` rendait 148 caractères et **aucun geste** : un
// titre, le nom de l'organisme, une icône de cloche et une phrase d'accueil.
// `EXEC_NAV_PRESTATAIRE` ouvre `dashboard` à sa place, et depuis toujours.
//
// Les deux autres pages qu'aucun chemin n'ouvrait portaient chacune une
// capacité qu'on aurait perdue à les effacer. Celle-ci n'en portait aucune :
// la rendre à la barre aurait demandé de la garnir d'abord. Décision de la
// maîtrise d'ouvrage, n° 5.f.73 — avec son cas d'aiguillage et ses deux
// traductions, `prestataire_home_title` et `prestataire_home_intro`.

// ── "Notification d'activité" page (Mes Activités > prestataire_notifications) ─────
// Shows only sent notifications addressed to the connected prestataire.
export function execRenderPrestataireNotifications(): string {
    const F = EXEC_STATE.filters;
    const user = EXEC_STATE.user || {};
    const scopedPid = user.prestataire_id || '';
    const all = EXEC_STATE.data.notifications || [];
    // Keep only notifications sent (envoye) for this prestataire
    const mesPrest = _execPrestatairesDuCompte();
    let rows = all.filter(n => n.statut === 'envoye' && (!mesPrest || mesPrest.includes(n.prestataire_id as string)));

    if (F.annee) rows = rows.filter(n => {
        const d = n.date_edition || n.date_creation || '';
        return d.slice(0, 4) === String(F.annee);
    });
    if (F.trimestre) rows = rows.filter(n => {
        const d = n.date_edition || n.date_creation || '';
        if (d.length < 7) return false;
        const m = parseInt(d.slice(5, 7));
        return String(Math.ceil(m / 3)) === String(F.trimestre);
    });
    if (F.search) {
        const s = F.search.toLowerCase();
        rows = rows.filter(n =>
            (n.reference || '').toLowerCase().includes(s) ||
            (n.objet || n.objet_activite || '').toLowerCase().includes(s) ||
            (n.prestataire_nom || '').toLowerCase().includes(s)
        );
    }

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${te('notification_activite') || "Notification d'activité"}</h2>
            <p style="color:var(--text-muted);">${rows.length} ${te('notifications')}</p>
        </div>

        ${_execRenderFilterBar('execRenderPage()', { showDomaine: false, showSecteur: false, showPrestataire: false, showStatut: false, showAnnee: true, showTrimestre: true, showSearch: true })}

        <div class="card">
            <table class="exec-data-table">
                <thead>
                    <tr>
                        <th>${te('reference')}</th>
                        <th>${te('objet')}</th>
                        <th style="width:95px;">${te('date_debut')}</th>
                        <th style="width:95px;">${te('date_fin')}</th>
                        <th style="width:95px;">${te('date_edition')}</th>
                        <th>${te('status')}</th>
                        <th>${te('actions')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.length === 0 ? `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                    rows.map(n => `<tr>
                        <td><strong>${_esc(n.reference || '')}</strong></td>
                        <td>${_esc((n.objet || n.objet_activite || '').substring(0, 80))}</td>
                        <td>${_formatDate(n.date_debut_effective || n.date_debut_prevue || n.date_activite)}</td>
                        <td>${_formatDate(n.date_fin_effective || n.date_fin_prevue)}</td>
                        <td>${_formatDate(n.date_edition || n.date_creation)}</td>
                        <td>${_execStatusBadge(n.statut)}</td>
                        <td>
                            <div class="exec-notif-actions">
                                <button class="exec-notif-btn changement" onclick="execOpenExchangeSlider('${n.id}')"
                                        ${Number(n.accuse_reception) === 1 ? 'disabled' : ''}
                                        title="${_escAttr(te('demander_changement_aide'))}">
                                    ${te('demander_changement')}
                                </button>
                                <button class="exec-notif-btn accuser" onclick="execAccuserReception('${n.id}')"
                                        ${Number(n.accuse_reception) === 1 ? 'disabled' : ''}
                                        title="${_escAttr(Number(n.accuse_reception) === 1
                                            ? te('accuse_deja') : te('accuser_reception_aide'))}">
                                    ${Number(n.accuse_reception) === 1 ? te('accuse_fait') : te('accuser_reception')}
                                </button>
                                <button class="exec-notif-btn apercu" onclick="execPreviewNotification('${n.id}')"
                                        title="${_escAttr(te('apercu_notification'))}">
                                    ${te('apercu_notification')}
                                </button>
                            </div>
                        </td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>`;
}
