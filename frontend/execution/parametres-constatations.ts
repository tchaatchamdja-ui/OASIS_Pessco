// OASIS — « Exécution de la Surveillance » (SURV) : les paramètres de la
// constatation — niveaux de constatation et types de cas, leurs fenêtres,
// leur rechargement, et le délai de clôture que le formulaire reprend
// (ADR-003, 5.c — n° 5.f.166).
//
// Portage, à la lettre, d'`exec-parametres.js`.
import {
  annoncerDe, api, confirmerDe, dessinerPage, esc, escAttr, execApiRacine, execEtat, fenetreDe, fermerFenetre, icones,
  messageDe, rafraichir, te,
} from './partage';
import type { CriticiteExec, TypeCasExec } from './parametres-types';

export function execRenderConstatationsTab(): string {
    const crits = execEtat().data.criticites || [];
    const tcs   = execEtat().data.typesCas || [];
    const isAdmin = (execEtat().user?.role_m3 === 'M3_Administrateur');
    const addBtn = (onclick: string, label: string): string => isAdmin
        ? `<button class="btn btn-sm btn-primary" onclick="${onclick}" style="display:inline-flex;align-items:center;gap:0.3rem;">
               ${icones().add} ${label}
           </button>`
        : '';

    // ── Table 1 : Niveau de constatations
    const critRows = crits.length
        ? crits.map(c => `
            <tr>
                <td><strong>${esc(c.item)}</strong></td>
                <td>${c.alias ? esc(c.alias) : '<span style="color:var(--text-muted);">—</span>'}</td>
                <td style="text-align:center;">${c.niveau}</td>
                <td style="text-align:center;">${c.delai_cloture} ${te('days')}</td>
                <td style="text-align:right;white-space:nowrap;">
                    ${isAdmin ? `
                        <button class="btn btn-sm btn-ghost" title="${te('edit')}" onclick="execOpenCriticiteModal('${c.id}')">${icones().edit}</button>
                        <button class="btn btn-sm btn-ghost" title="${te('delete')}" onclick="execDeleteCriticite('${c.id}')" style="color:#ef4444;">${icones().delete}</button>
                    ` : ''}
                </td>
            </tr>`).join('')
        : `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:1rem;">${te('no_data')}</td></tr>`;

    // ── Table 2 : Types de cas
    const tcRows = tcs.length
        ? tcs.map(t => `
            <tr>
                <td><strong>${esc(t.item)}</strong></td>
                <td>${esc(t.description || '')}</td>
                <td style="text-align:right;white-space:nowrap;">
                    ${isAdmin ? `
                        <button class="btn btn-sm btn-ghost" title="${te('edit')}" onclick="execOpenTypeCasModal('${t.id}')">${icones().edit}</button>
                        <button class="btn btn-sm btn-ghost" title="${te('delete')}" onclick="execDeleteTypeCas('${t.id}')" style="color:#ef4444;">${icones().delete}</button>
                    ` : ''}
                </td>
            </tr>`).join('')
        : `<tr><td colspan="3" style="text-align:center;color:var(--text-muted);padding:1rem;">${te('no_data')}</td></tr>`;

    return `
        <div class="card" style="margin-bottom:1rem;">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;padding:0.5rem 0.7rem;border-bottom:1px solid var(--border);">
                <h3 style="margin:0;font-size:0.9rem;">${te('niveau_constatations')}</h3>
                ${addBtn('execOpenCriticiteModal()', 'Ajouter')}
            </div>
            <div style="overflow-x:auto;">
                <table class="exec-table" style="width:100%;">
                    <thead>
                        <tr>
                            <th>${te('item')}</th>
                            <th>Alias</th>
                            <th style="text-align:center;">${te('niveau')}</th>
                            <th style="text-align:center;">${te('delai_cloture')}</th>
                            <th style="text-align:right;width:90px;"></th>
                        </tr>
                    </thead>
                    <tbody>${critRows}</tbody>
                </table>
            </div>
        </div>

        <div class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;padding:0.5rem 0.7rem;border-bottom:1px solid var(--border);">
                <h3 style="margin:0;font-size:0.9rem;">${te('types_cas')}</h3>
                ${addBtn('execOpenTypeCasModal()', 'Ajouter')}
            </div>
            <div style="overflow-x:auto;">
                <table class="exec-table" style="width:100%;">
                    <thead>
                        <tr>
                            <th>${te('item')}</th>
                            <th>${te('description')}</th>
                            <th style="text-align:right;width:90px;"></th>
                        </tr>
                    </thead>
                    <tbody>${tcRows}</tbody>
                </table>
            </div>
        </div>`;
}

// ── Les référentiels de la constatation, rechargés après une écriture ──
//
// `execRefreshDynamic()` ne recharge que ce qui bouge en cours de travail —
// tableau de bord, notifications, dossiers, constatations, rapports, délais.
// Les référentiels, eux, sont chargés **une fois par session** par
// `execLoadData()`, derrière son verrou `_staticLoaded`.
//
// Conséquence, mesurée le 19 octobre 2026 : une criticité enregistrée partait
// bien chez le serveur, et **ne paraissait pas dans la table**. La page se
// redessinait sur l'état du client, resté à trois criticités quand le serveur
// en portait quatre. L'opérateur ne voyait son ajout qu'après un rechargement
// de la page.
//
// Les autres familles de cet écran avaient déjà leur rechargement dédié — les
// statuts de checklist par `execRefreshChecklists`, les rôles d'équipe par
// `execChargerRolesEquipe`. Deux sur cinq ne l'avaient pas ; elles l'ont.
// *Un écran qui redessine après une écriture doit relire ce qu'il a écrit.*
export async function execRefreshReferentielsConstatation(): Promise<void> {
    try {
        const [criticites, typesCas] = await Promise.all([
            api(`${execApiRacine()}/criticites`).catch(() => execEtat().data.criticites || []),
            api(`${execApiRacine()}/types-cas`).catch(() => execEtat().data.typesCas || []),
        ]);
        execEtat().data.criticites = criticites as CriticiteExec[] || [];
        execEtat().data.typesCas = typesCas as TypeCasExec[] || [];
    } catch (e) { console.warn('Référentiels de constatation : rechargement impossible', e); }
}

export function execOpenCriticiteModal(critId?: unknown): void {
    const crits = execEtat().data.criticites || [];
    const c = critId ? crits.find(x => x.id === critId) : null;
    const title = (c ? 'Modifier' : 'Ajouter') + ' — ' + te('niveau_constatations');
    fenetreDe()(title, `
        <div class="shell-form-group">
            <label>${te('item')} *</label>
            <input id="critItem" class="shell-input" value="${escAttr(c?.item || '')}" placeholder="Critique / Majeure / Mineure">
        </div>
        <div class="shell-form-group">
            <label>Alias</label>
            <input id="critAlias" class="shell-input" value="${escAttr(c?.alias || '')}" placeholder="${te('alias_criticite_aide')}">
        </div>
        <div class="shell-form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;">
            <div class="shell-form-group">
                <label>${te('niveau')}</label>
                <input id="critNiveau" type="number" class="shell-input" value="${c?.niveau ?? 0}" min="0">
            </div>
            <div class="shell-form-group">
                <label>${te('delai_cloture_jours')}</label>
                <input id="critDelai" type="number" class="shell-input" value="${c?.delai_cloture ?? 0}" min="0">
            </div>
        </div>
        <div class="shell-form-group">
            <label>${te('ordre')}</label>
            <input id="critOrdre" type="number" class="shell-input" value="${c?.ordre ?? 0}" min="0">
        </div>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${te('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="execSaveCriticite('${critId || ''}')">${te('save')}</button>
    `);
}

/** La valeur d'un champ, telle que l'ancien la lisait : `?.value`, sans autre garde. */
const champ = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;

export async function execSaveCriticite(critId: unknown): Promise<void> {
    const data = {
        item: champ('critItem')?.value.trim() || '',
        alias: champ('critAlias')?.value.trim() || '',
        niveau: parseInt(champ('critNiveau')?.value || '0', 10) || 0,
        delai_cloture: parseInt(champ('critDelai')?.value || '0', 10) || 0,
        ordre: parseInt(champ('critOrdre')?.value || '0', 10) || 0
    };
    if (!data.item) {
        annoncerDe()(te('required_field'), 'error');
        return;
    }
    try {
        if (critId) {
            await api(`${execApiRacine()}/criticites/${critId}`, { method: 'PUT', body: JSON.stringify(data) });
        } else {
            await api(`${execApiRacine()}/criticites`, { method: 'POST', body: JSON.stringify(data) });
        }
        fermerFenetre();
        await rafraichir();
        await execRefreshReferentielsConstatation();
        dessinerPage();
    } catch (e) {
        annoncerDe()(messageDe(e) || te('erreur_generique'), 'error');
    }
}

export async function execDeleteCriticite(critId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirm_delete'))) return;
    try {
        await api(`${execApiRacine()}/criticites/${critId}`, { method: 'DELETE' });
        await rafraichir();
        await execRefreshReferentielsConstatation();
        dessinerPage();
    } catch (e) {
        annoncerDe()(messageDe(e) || te('erreur_generique'), 'error');
    }
}

export function execOpenTypeCasModal(tcId?: unknown): void {
    const tcs = execEtat().data.typesCas || [];
    const t = tcId ? tcs.find(x => x.id === tcId) : null;
    const title = (t ? 'Modifier' : 'Ajouter') + ' — ' + te('types_cas');
    fenetreDe()(title, `
        <div class="shell-form-group">
            <label>${te('item')} *</label>
            <input id="tcItem" class="shell-input" value="${escAttr(t?.item || '')}" placeholder="${te('isole_recurrent')}">
        </div>
        <div class="shell-form-group">
            <label>${te('description')}</label>
            <textarea id="tcDesc" class="shell-input" rows="2">${esc(t?.description || '')}</textarea>
        </div>
        <div class="shell-form-group">
            <label>${te('ordre')}</label>
            <input id="tcOrdre" type="number" class="shell-input" value="${t?.ordre ?? 0}" min="0">
        </div>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${te('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="execSaveTypeCas('${tcId || ''}')">${te('save')}</button>
    `);
}

export async function execSaveTypeCas(tcId: unknown): Promise<void> {
    const data = {
        item: champ('tcItem')?.value.trim() || '',
        description: champ('tcDesc')?.value.trim() || '',
        ordre: parseInt(champ('tcOrdre')?.value || '0', 10) || 0
    };
    if (!data.item) {
        annoncerDe()(te('required_field'), 'error');
        return;
    }
    try {
        if (tcId) {
            await api(`${execApiRacine()}/types-cas/${tcId}`, { method: 'PUT', body: JSON.stringify(data) });
        } else {
            await api(`${execApiRacine()}/types-cas`, { method: 'POST', body: JSON.stringify(data) });
        }
        fermerFenetre();
        await rafraichir();
        await execRefreshReferentielsConstatation();
        dessinerPage();
    } catch (e) {
        annoncerDe()(messageDe(e) || te('erreur_generique'), 'error');
    }
}

export async function execDeleteTypeCas(tcId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirm_delete'))) return;
    try {
        await api(`${execApiRacine()}/types-cas/${tcId}`, { method: 'DELETE' });
        await rafraichir();
        await execRefreshReferentielsConstatation();
        dessinerPage();
    } catch (e) {
        annoncerDe()(messageDe(e) || te('erreur_generique'), 'error');
    }
}

// Propage le délai de clôture du paramètre criticité sélectionné vers le champ
// "Délai" du formulaire FNC / clôture, puis déclenche le recalcul de la date due.
export function execApplyCriticiteDelai(selectId: string, delaiId: string, recomputeFnName: string): void {
    const sel = document.getElementById(selectId) as HTMLSelectElement | null;
    const delai = document.getElementById(delaiId);
    if (!sel || !delai) return;
    const opt = sel.options[sel.selectedIndex];
    const d = opt ? parseInt(opt.getAttribute('data-delai') || '0', 10) : 0;
    // Un nombre, comme l'ancien : le champ le convertit, un autre élément le garde.
    if (d > 0) Reflect.set(delai, 'value', d);
    // Une fonction de la page, nommée par l'appelant, appelée sur `window`.
    const f: unknown = recomputeFnName ? Reflect.get(window, recomputeFnName) : undefined;
    if (typeof f === 'function') f.call(window);
}
