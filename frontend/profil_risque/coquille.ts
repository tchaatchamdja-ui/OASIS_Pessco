// OASIS — « Profils de Risque » (PR) : la coquille — démarrage, chargement des
// données, navigation, thème et langue, rendu de la page (ADR-003, 5.c —
// n° 5.f.136).
//
// Une partie de `pr-shell.js`, convertie à la lettre : le balisage est rendu
// caractère pour caractère, chaque requête part dans le même ordre.
//
// ── `navigateTo` se lit sur la page ──
//
// La page enveloppe `window.navigateTo` après le montage, pour dire au portail
// la page ouverte (`index.html`). L'ancien fichier appelait le nom nu : il
// passait donc par l'enveloppe, et changer de langue prévenait le portail. Un
// appel direct, dans ce paquet, la contournerait en silence — d'où `requis`.
// Les autres noms de la coquille ne sont enveloppés par personne : mesuré.
import { requis, t } from './partage';
import { MODULE_API } from './adresse';
import { NAV_CONFIG } from './navigation';
import { prPrivilegeLabel } from './droits';
import type {
  DocumentPr, DomainePr, EvaluationPr, IndicateurPr, IndicesPr, PlanPr, PrestatairePr, SecteurPr, SousActivitePr,
  UtilisateurPr,
} from './formes';

// ── Init (called by shell when module is opened) ──
export const initProfilRisqueModule = function(): void {
    const S = requis('APP_STATE');
    S.user = (window.PESSCO?.user as ComptePr | undefined) || JSON.parse(localStorage.getItem('pr_user') || 'null') as ComptePr | null;
    S.lang = window.PESSCO?.lang || localStorage.getItem('pr_lang') || 'fr';
    S.theme = window.oasisThemeNormalise(window.PESSCO?.theme || window.oasisThemeEnregistre());
    if (!S.user) { window.location.href = '/login'; return; }
    document.body.classList.toggle('app-sidebar-collapsed', !!S.sidebarCollapsed);
    document.documentElement.setAttribute('data-theme', S.theme);
    loadAllData().then(() => {
        renderApp();
        requis('navigateTo')('dashboard');
        requis('prUpdateNotifBadge')();
    });
};

// Le module ne se monte qu'une fois, depuis index.html, qui attend le contexte
// du serveur. Ce second démarrage montait l'écran sur le seul compte gardé en
// mémoire du navigateur : il s'ouvrait donc à un compte dont le contexte
// venait d'être refusé.

// ── Data Loading ──
export async function loadAllData(): Promise<void> {
    try {
        // Shared data from shell (or fallback to direct API for standalone)
        const shared: Partial<Record<string, unknown>> = window.PESSCO?.sharedData || {};
        const domaines = (shared['domaines'] || await window.api('/api/domaines')) as DomainePr[];
        const secteurs = (shared['secteurs'] || await window.api('/api/secteurs')) as SecteurPr[];
        const sousActivites = (shared['sousActivites'] || await window.api('/api/sous-activites')) as SousActivitePr[];
        const prestataires = (shared['prestataires'] || await window.api('/api/prestataires')) as PrestatairePr[];
        const indices = (shared['indices'] || await window.api('/api/indices')) as IndicesPr;
        const aac = (shared['aac'] || await window.api('/api/aac')) as NonNullable<DonneesPr['aac']>;

        // Module-specific data (always from module API)
        const [indConf, indPerf, indComplex, evaluations, plans, documents] = await Promise.all([
            window.api(`${MODULE_API}/indicateurs-conf`), window.api(`${MODULE_API}/indicateurs-perf`), window.api(`${MODULE_API}/indicateurs-complex`),
            window.api(`${MODULE_API}/evaluations`), window.api(`${MODULE_API}/plans`),
            window.api('/api/documents')
        ]) as [IndicateurPr[], IndicateurPr[], IndicateurPr[], EvaluationPr[], PlanPr[], DocumentPr[]];
        // Users list (for multi-evaluator designation) — only available to admins; ignore failures.
        let users: UtilisateurPr[] = [];
        try { users = await window.api('/api/users') as UtilisateurPr[] || []; } catch (e) { /* not admin */ }
        // Privilèges du module (Gestion des Droits) : secteur par secteur.
        try { requis('APP_STATE').access = await window.api('/api/m/droits/PLAN/my-access') as NonNullable<EtatShellModule['access']>; }
        catch (e) { requis('APP_STATE').access = { hasAccess: false, privilege: '', secteurs: {} }; }
        requis('APP_STATE').data = { domaines, secteurs, sousActivites, indConf, indPerf, indComplex,
                           prestataires, evaluations, plans, documents, indices, aac, users };
        // Keep unfiltered copies so the eval detail view always has the full structure
        // (sub-activités / secteurs) even for designated evaluators outside the eval's domain.
        requis('APP_STATE').data!._rawSousActivites = sousActivites;
        requis('APP_STATE').data!._rawSecteurs = secteurs;
        requis('APP_STATE').data!._rawDomaines = domaines;
        // Domain-based access filtering (use role_m1 for this module)
        const roleM1 = requis('APP_STATE').user?.role_m1 || requis('APP_STATE').user?.role || '';
        const role = roleM1.replace('M1_', '') || requis('APP_STATE').user?.role;
        const userDomaines = requis('APP_STATE').user?.domaines || [];
        if ((role === 'Consultation' || role === 'Evaluateur' || role === 'Contributeur') && userDomaines.length > 0) {
            const D = requis('APP_STATE').data!;
            const allowedSecteurs = (D.secteurs || []).filter(s => userDomaines.includes(s.domaine_id!)).map(s => s.id);
            D.evaluations = (D.evaluations || []).filter(e => allowedSecteurs.includes(e.secteur_id!));
            D.prestataires = (D.prestataires || []).filter(p => allowedSecteurs.includes(p.secteur_id!));
            // Filter domaines/secteurs in dropdowns
            D.domaines = (D.domaines || []).filter(d => userDomaines.includes(d.id));
            D.secteurs = (D.secteurs || []).filter(s => userDomaines.includes(s.domaine_id!));
            D.sousActivites = (D.sousActivites || []).filter(sa => allowedSecteurs.includes(sa.secteur_id!));
        }
        // Store allowed domaines/secteurs for edit permission checks (Validateur)
        if (role === 'Validateur' && userDomaines.length > 0) {
            const D = requis('APP_STATE').data!;
            requis('APP_STATE').allowedSecteurs = (D.secteurs || []).filter(s => userDomaines.includes(s.domaine_id!)).map(s => s.id);
        } else if (role === 'Administrateur') {
            requis('APP_STATE').allowedSecteurs = null; // no restriction
        } else {
            requis('APP_STATE').allowedSecteurs = (requis('APP_STATE').data!.secteurs || []).map(s => s.id);
        }
    } catch (e) {
        console.error('Data load error:', e);
    }
}

// ── Navigation ──
export function navigateTo(page: string, sub = ''): void {
    // Ferme tout slicer/modale ouvert avant de changer de page
    document.querySelectorAll('.pr-slicer, .pr-slicer-overlay, .modal-overlay').forEach(el => el.remove());
    requis('APP_STATE').currentPage = page;
    requis('APP_STATE').currentSub = sub || (NAV_CONFIG[page]?.subs?.[0]?.id || '');
    updateNavUI();
    renderPage();
    // Close mobile sidebar
    document.querySelector('.app-sidebar')?.classList.remove('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.remove('show');
}

export function updateNavUI(): void {
    document.querySelectorAll<HTMLElement>('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset['page'] === requis('APP_STATE').currentPage);
    });
    // MAJ du titre de la barre supérieure : Module / Page courante
    const _cfg = NAV_CONFIG[requis('APP_STATE').currentPage!];
    const _label = _cfg ? (t(_cfg.labelKey) || _cfg.labelKey) : '';
    const _span = document.querySelector('.app-header .header-module-title span');
    if (_span) _span.textContent = t('login_title') + (_label ? ' / ' + _label : '');
}

// ── Theme & Language ──
export function setTheme(theme: string): void {
    requis('APP_STATE').theme = theme;
    window.oasisAppliquerTheme(theme);
}

export function setLang(lang: string): void {
    requis('APP_STATE').lang = lang;
    localStorage.setItem('pr_lang', lang);
    // L'attribut `lang` de la page suit : un lecteur d'écran prononce alors
    // l'écran dans la langue où il est écrit.
    window.oasisPoserLangue(lang);
    document.querySelectorAll('.lang-btn').forEach(b => {
        b.classList.toggle('active', b.textContent!.trim().toLowerCase() === lang);
    });
    renderApp();
    requis('navigateTo')(requis('APP_STATE').currentPage!, requis('APP_STATE').currentSub);
}

// ── Sidebar Toggle ──
export function toggleSidebar(): void {
    requis('APP_STATE').sidebarCollapsed = !requis('APP_STATE').sidebarCollapsed;
    localStorage.setItem('pr_sidebar', String(requis('APP_STATE').sidebarCollapsed));
    const layout = document.querySelector('.app-layout');
    const sidebar = document.querySelector('.app-sidebar');
    if (sidebar) sidebar.classList.toggle('collapsed', requis('APP_STATE').sidebarCollapsed);
    if (layout) layout.classList.toggle('sidebar-collapsed', requis('APP_STATE').sidebarCollapsed);
    document.body.classList.toggle('app-sidebar-collapsed', requis('APP_STATE').sidebarCollapsed);
    // Update chevron direction
    const toggleBtn = document.querySelector('.sidebar-toggle');
    if (toggleBtn) {
        toggleBtn.innerHTML = requis('APP_STATE').sidebarCollapsed
            ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>'
            : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>';
    }
}

export function toggleMobileSidebar(): void {
    document.querySelector('.app-sidebar')?.classList.toggle('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.toggle('show');
}

// ── Render App Shell (Sidebar + Top Header) ──
export function renderApp(): void {
    const S = requis('APP_STATE');
    const ICONS = window.ICONS;
    const isAdmin = S.user?.role === 'Administrateur';
    const initials = (S.user?.nom || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    let navHtml = '';
    for (const [key, config] of Object.entries(NAV_CONFIG)) {
        if (config.adminOnly && !isAdmin) continue;
        navHtml += `<button class="nav-btn ${S.currentPage === key ? 'active' : ''}" data-page="${key}" onclick="navigateTo('${key}')" title="${t(config.labelKey)}">
            ${ICONS[config.icon] || ''} <span>${t(config.labelKey)}</span>
        </button>`;
    }

    // En-tête vide : voir pl-shell.js — le retour au portail vient de la
    // coquille commune, et la version locale, conditionnée à `window.PESSCO`
    // que ce module met à null, appelait une fonction absente d'ici.
    document.getElementById('app')!.innerHTML = `
    <div class="app-layout ${S.sidebarCollapsed ? 'sidebar-collapsed' : ''}">
        <aside class="app-sidebar ${S.sidebarCollapsed ? 'collapsed' : ''}">
            <div class="sidebar-header"></div>
            <nav class="sidebar-nav">${navHtml}</nav>
            <div class="sidebar-footer">
                <div class="theme-selector sidebar-theme-selector">
                    ${window.OASIS_THEMES.map(th =>
                        `<div class="theme-dot ${S.theme===th?'active':''}" data-theme="${th}" onclick="setTheme('${th}')" title="${window.oasisNomTheme(th)}"></div>`
                    ).join('')}
                </div>
                <div class="lang-selector sidebar-lang-selector">
                    ${['FR','EN','PT'].map(l =>
                        `<button class="lang-btn ${S.lang===l.toLowerCase()?'active':''}" onclick="setLang('${l.toLowerCase()}')">${l}</button>`
                    ).join('')}
                </div>
            </div>
            <button class="sidebar-toggle" onclick="toggleSidebar()" title="${S.sidebarCollapsed ? t('expand_all') : t('collapse_all')}">
                ${S.sidebarCollapsed ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>'}
            </button>
        </aside>
        <div class="sidebar-backdrop" onclick="toggleMobileSidebar()"></div>
        <div class="app-content">
            <header class="app-header">
                <div class="header-left">
                    <button class="btn-icon mobile-menu-btn" onclick="toggleMobileSidebar()" aria-label="${t("ouvrir_menu")}" title="${t("ouvrir_menu")}">${ICONS['menu']}</button>
                    <div class="header-module-title">
                        ${ICONS['shield']}
                        <span>${t('login_title')}${NAV_CONFIG[requis('APP_STATE').currentPage!] ? ' / ' + (t(NAV_CONFIG[requis('APP_STATE').currentPage!]!.labelKey) || NAV_CONFIG[requis('APP_STATE').currentPage!]!.labelKey) : ''}</span>
                    </div>
                </div>
                <div class="header-right">
                    <div class="pr-notif-bell" onclick="prToggleNotifPanel()" title="Notifications" style="position:relative;cursor:pointer;padding:0.35rem;">
                        ${ICONS['bell']}
                        <span class="pr-notif-badge" id="prNotifBadge" style="display:none;"></span>
                    </div>
                    <div class="user-info">
                        <div class="user-avatar">${initials}</div>
                        <span>${((S.user?.prenom || '') + ' ' + (S.user?.nom || '')).trim()}</span>
                        <span class="role-badge">${prPrivilegeLabel() || S.user?.role || ''}</span>
                    </div>
                    <button class="btn-logout">${ICONS['logout']} ${t('logout')}</button>
                </div>
            </header>
            <main class="main-content" id="pageContent"></main>
        </div>
    </div>`;
}

// ── Render Page Content ──
export function renderPage(): void {
    const S = requis('APP_STATE');
    const el = document.getElementById('pageContent');
    if (!el) return;
    // If a modal just closed, capture its pending scroll target now and re-apply it
    // after the DOM is rebuilt (so the user lands back on the same view).
    const pendingScrollY = (typeof window._pendingScrollY === 'number') ? window._pendingScrollY : null;

    const config = NAV_CONFIG[S.currentPage!];
    let subNav = '';
    // `lateral` : la page rend elle-même ses sous-menus, en bande latérale.
    if (config?.subs?.length && !config.lateral) {
        const isAdmin = S.user?.role === 'Administrateur';
        const visibleSubs = config.subs.filter(s => !s.adminOnly || isAdmin);
        subNav = `<div class="sub-nav">${visibleSubs.map(s =>
            `<button class="sub-nav-btn ${S.currentSub===s.id?'active':''}" onclick="APP_STATE.currentSub='${s.id}';renderPage();">${t(s.labelKey)}</button>`
        ).join('')}</div>`;
    }

    // Chaque page vient de son paquet, lue sur la page au moment du rendu —
    // l'ancien appelait le nom nu, dans son seul `case`.
    let content = '';
    switch (S.currentPage) {
        case 'dashboard': content = requis('renderDashboard')(); break;
        case 'profils': content = requis('renderProfils')(); break;
        case 'evaluations': content = requis('renderEvaluations')(); break;
        case 'bibliotheque': content = requis('renderBibliotheque')(); break;
        case 'parametres': content = requis('renderParametres')(); break;
        default: content = `<div class="text-center">${t('no_data')}</div>`;
    }

    el.innerHTML = subNav + content;

    // Post-render hooks: restore previously expanded accordions and scroll position
    // if a modal-triggered restore is pending.
    const pendingAccs = Array.isArray(window._pendingExpandedAccs) ? window._pendingExpandedAccs : null;
    if (pendingAccs && pendingAccs.length) {
        pendingAccs.forEach(id => {
            const body = document.getElementById(`acc-body-${id}`);
            if (body) body.classList.add('expanded');
            const header = document.querySelector(`[data-acc-id="${id}"]`);
            if (header) header.classList.add('expanded');
            const btn = document.querySelector(`[onclick*="toggleAccordion('${id}')"]`);
            if (btn) btn.classList.add('expanded');
        });
        window._pendingExpandedAccs = undefined;
    }

    if (pendingScrollY !== null) {
        const apply = () => {
            window.scrollTo(0, pendingScrollY);
            document.documentElement.scrollTop = pendingScrollY;
            document.body.scrollTop = pendingScrollY;
        };
        apply();
        requestAnimationFrame(apply);
        setTimeout(apply, 0);
        setTimeout(apply, 50);
        // Clear the flag so subsequent renders (sub-nav clicks, etc.) are unaffected.
        window._pendingScrollY = undefined;
    }
}
