// OASIS — « Exécution de la Surveillance » (SURV) : la page des paramètres —
// ses sous-menus, la bande latérale qui se replie, et le paramètre « Équipe
// d'audit / inspection » (ADR-003, 5.c — n° 5.f.166).
//
// Portage, à la lettre, d'`exec-parametres.js`.
import {
  api, confirmerProcessusDe, dessinerPage, esc, escAttr, estAdmin, execApiRacine, execEtat, fermerVolet, icones,
  ongletAutresParametres, ongletDelais, te, toastDe, voletDe,
} from './partage';
import { execRenderChecklistsTab } from './parametres-checklists';
import { execRenderConstatationsTab } from './parametres-constatations';
import type { RoleEquipe } from './parametres-types';

declare global {
  interface Window {
    // Posés par ce fichier, lus par lui et par les `onclick` qu'il écrit, sur
    // `window` comme l'ancien.
    _execParamSub?: string;
    _execParamBarreRepliee?: boolean;
  }
}

// ══════════════════════════════════════
//  Paramètres M3 : Niveau de constatations + Types de cas
// ══════════════════════════════════════

export function execRenderParametres(): string {
    if (!window._execParamSub) window._execParamSub = 'constatations';
    const sub = window._execParamSub;
    // Compteurs sur chaque onglet (à l'image des onglets de la page Déclenchement)
    const counts = {
        constatations: (execEtat().data.criticites || []).length + (execEtat().data.typesCas || []).length,
        checklists: (execEtat().data.checklists || []).length
    };
    // Les sous-menus des Paramètres reprennent la bande latérale du portail :
    // une colonne d'entrées à icône, qui se replie sur ses seules icônes.
    const SOUS: { id: string; libelle: string; icone: string; compte?: number }[] = [
        { id: 'constatations', libelle: te('constatations'), icone: 'constatations', compte: counts.constatations },
        { id: 'checklists', libelle: te('checklists'), icone: 'clipboard', compte: counts.checklists },
        { id: 'delais', libelle: te('delais_onglet'), icone: 'clock' },
        { id: 'autres', libelle: te('autres_parametres'), icone: 'settings' },
    ];
    const repliee = !!window._execParamBarreRepliee;
    const bascule = te(repliee ? 'sous_menu_deplier' : 'sous_menu_replier');
    const tabs = `<div class="cfg-sidebar ${repliee ? 'collapsed' : ''}">
        <button class="cfg-sidebar-toggle" onclick="execBasculerBarreParam()"
                title="${escAttr(bascule)}" aria-label="${escAttr(bascule)}"
                aria-expanded="${!repliee}">
            <span style="display:flex;${repliee ? 'transform:rotate(180deg);' : ''}">${icones().chevron}</span>
        </button>
        ${SOUS.map((o) => `
        <button class="cfg-sidebar-item ${sub === o.id ? 'active' : ''}"
                onclick="window._execParamSub='${o.id}';execRenderPage();" title="${escAttr(o.libelle)}">
            <span class="cfg-sidebar-icon">${icones()[o.icone]}</span>
            <span class="cfg-sidebar-label">${esc(o.libelle)}</span>
            ${o.compte === undefined ? '' : `<span class="exec-tab-badge">${o.compte}</span>`}
        </button>`).join('')}
    </div>`;
    const compactCss = `<style>
        .exec-params-compact .exec-table { font-size: 0.78rem; }
        .exec-params-compact .exec-table th { font-size: 0.72rem; padding: 0.35rem 0.55rem; text-transform: uppercase; letter-spacing: 0.04em; }
        .exec-params-compact .exec-table td { padding: 0.32rem 0.55rem; }
        .exec-params-compact .card { margin-bottom: 0.75rem; }
        .exec-params-compact .card h3 { font-size: 0.86rem !important; }
    </style>`;
    const body = sub === 'checklists' ? execRenderChecklistsTab()
        : sub === 'delais' ? ongletDelais()
        : sub === 'autres' ? ongletAutresParametres()
        : execRenderConstatationsTab();
    return `<div class="page-content exec-params-compact">
        ${compactCss}
        <div class="page-header"><h2>${te('parametres')}</h2></div>
        <div class="cfg-layout">
            ${tabs}
            <div class="cfg-content">${body}</div>
        </div>
    </div>`;
}

// La bande latérale se replie sur ses icônes, comme au portail : les écrans de
// paramétrage tiennent des tables larges, et la place se prend là.
export function execBasculerBarreParam(): void {
    window._execParamBarreRepliee = !window._execParamBarreRepliee;
    dessinerPage();
}

// ── Paramètre « Équipe d'audit / inspection » ────────────────────────
// Les rôles créés ici alimentent la composition de l'équipe à l'étape
// Réalisation, et les acteurs « équipe » du menu Processus : une seule liste,
// tenue à un seul endroit.
const EXEC_ROLES_EQUIPE_DEFAUT = [
    "Chef d'équipe", "Membre d'équipe", 'Stagiaire',
    "Formation en cours d'emploi", 'Experts ou Autres',
];

// Rôles disponibles : ceux du paramétrage, ou la liste d'origine tant que rien
// n'a été saisi — un module fraîchement installé ne doit pas offrir un choix vide.
export function _execRolesEquipe(): string[] {
    const liste = (execEtat().data.rolesEquipe || [])
        .filter(r => r.actif !== 0 && r.actif !== false)
        .sort((a, b) => (a.ordre || 0) - (b.ordre || 0))
        .map(r => r.item || r.libelle || '')
        .filter(Boolean);
    return liste.length ? liste : EXEC_ROLES_EQUIPE_DEFAUT;
}

export function execRenderRolesEquipeTab(): string {
    const roles = (execEtat().data.rolesEquipe || [])
        .slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const isAdmin = estAdmin();
    const lignes = roles.length ? roles.map(r => `
        <tr>
            <td style="text-align:center;">${r.ordre || ''}</td>
            <td><strong>${esc(r.item || '')}</strong></td>
            <td>${esc(r.description || '')}</td>
            <td style="text-align:right;white-space:nowrap;">
                ${isAdmin ? `
                    <button class="btn btn-sm btn-ghost" title="${te('modifier')}" onclick="execOpenRoleEquipeModal('${r.id}')">${icones().edit}</button>
                    <button class="btn btn-sm btn-ghost" style="color:#ef4444;" title="${te('supprimer')}" onclick="execDeleteRoleEquipe('${r.id}')">${icones().delete}</button>` : ''}
            </td>
        </tr>`).join('')
        : `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:1rem;">${te('roles_equipe_vide')}</td></tr>`;

    return `
    <div class="card" style="margin-top:1rem;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;padding:0.5rem 0.7rem;border-bottom:1px solid var(--border);">
            <h3 style="margin:0;font-size:0.9rem;">${te('param_equipe')}</h3>
            ${isAdmin ? `<button class="btn btn-sm btn-primary" onclick="execOpenRoleEquipeModal()">${icones().add} ${te('ajouter')}</button>` : ''}
        </div>
        <p style="padding:0.5rem 0.7rem 0;font-size:0.78rem;color:var(--text-muted);margin:0;">${te('roles_equipe_intro')}</p>
        <div style="overflow-x:auto;">
            <table class="exec-table" style="width:100%;">
                <thead><tr>
                    <th style="width:70px;text-align:center;">${te('ordre')}</th>
                    <th>${te('item')}</th>
                    <th>${te('description')}</th>
                    <th style="width:90px;"></th>
                </tr></thead>
                <tbody>${lignes}</tbody>
            </table>
        </div>
    </div>`;
}

export function execOpenRoleEquipeModal(id?: unknown): void {
    const r: RoleEquipe = (execEtat().data.rolesEquipe || []).find(x => x.id === id) || {};
    const corps = `
    <div class="exec-proc-bloc">
        <label class="form-label" for="req_item">${te('item')}</label>
        <input type="text" class="form-control" id="req_item" value="${escAttr(r.item || '')}">
        <label class="form-label" for="req_ordre">${te('ordre')}</label>
        <input type="number" class="form-control" id="req_ordre" min="1" value="${escAttr(r.ordre || ((execEtat().data.rolesEquipe || []).length + 1))}">
        <label class="form-label" for="req_description">${te('description')}</label>
        <textarea class="form-control" id="req_description" rows="2">${esc(r.description || '')}</textarea>
        <p class="exec-proc-erreur" id="req_erreur"></p>
    </div>`;
    const pied = `
        <button class="btn btn-outline" onclick="execCloseSlider()">${te('cancel')}</button>
        <button class="btn btn-primary" onclick="execSaveRoleEquipe('${id || ''}')">${icones().check || ''} ${te('save')}</button>`;
    voletDe()(`${icones().add || ''} ${id ? te('modifier') : te('ajouter')} — ${te('param_equipe')}`, corps, pied, 'third');
}

export async function execSaveRoleEquipe(id: unknown): Promise<void> {
    const val = (x: string): string => ((document.getElementById(x) || {}) as { value?: string }).value || '';
    const err = document.getElementById('req_erreur') as HTMLElement;
    const item = val('req_item').trim();
    if (!item) { err.textContent = te('item_requis'); return; }
    const corps = { item, ordre: parseInt(val('req_ordre'), 10) || 1, description: val('req_description').trim(), actif: 1 };
    try {
        if (id) await api(`${execApiRacine()}/exec-roles-equipe/${id}`, { method: 'PUT', body: JSON.stringify(corps) });
        else await api(`${execApiRacine()}/exec-roles-equipe`, { method: 'POST', body: JSON.stringify(corps) });
        fermerVolet();
        await execChargerRolesEquipe();
        toastDe()(te('enregistre'), 'success');
        dessinerPage();
    } catch (e) {
        // Un `e` nul se lit sans lever, comme l'ancien : `messageDe` n'y suffit pas.
        err.textContent = ((e && (e as { message?: string }).message) || te('action_impossible')) as string;
    }
}

export async function execDeleteRoleEquipe(id: unknown): Promise<void> {
    const r: RoleEquipe = (execEtat().data.rolesEquipe || []).find(x => x.id === id) || {};
    const ok = await confirmerProcessusDe()({
        titre: te('supprimer'),
        message: te('role_equipe_supprimer_message').replace('{item}', r.item || ''),
        libelle: te('supprimer'),
    });
    if (!ok) return;
    try {
        await api(`${execApiRacine()}/exec-roles-equipe/${id}`, { method: 'DELETE' });
        await execChargerRolesEquipe();
        toastDe()(te('supprime'), 'success');
        dessinerPage();
    } catch (e) {
        toastDe()((e && (e as { message?: string }).message) || te('action_impossible'), 'error');
    }
}

export async function execChargerRolesEquipe(): Promise<void> {
    try { execEtat().data.rolesEquipe = await api(`${execApiRacine()}/exec-roles-equipe`) as RoleEquipe[] || []; }
    catch (e) { execEtat().data.rolesEquipe = []; }
}
