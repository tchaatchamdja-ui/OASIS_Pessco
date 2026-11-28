// OASIS — « Exécution de la Surveillance » (SURV) : le déclenchement — la page
// et ses quatre onglets, « À notifier », brouillons, soumis, envoyés
// (ADR-003, 5.c — n° 5.f.163). Porté d'`exec-notifications.js` à la lettre.
import {
  badgeJours, badgeStatut, dateLisible, esc, estPrestataire, execEtat, icones, joursAvant, peutValider, te,
} from './partage';
import type { ActivitePlan } from './types';
import type { NotifEcran, PrestataireNotif } from './notifications-types';

export function execRenderDeclenchement(): string {
    const tab = execEtat().triggerTab;
    const notifs = (execEtat().data.notifications || []) as NotifEcran[];
    const plansValides = execEtat().data.plansValides || [];

    // Classify notifications
    const brouillons = notifs.filter(n => n.statut === 'brouillon');
    const soumis = notifs.filter(n => n.statut === 'soumis' || n.statut === 'valide');
    const envoyes = notifs.filter(n => n.statut === 'envoye');

    // All activities from validated plans not yet notified
    const notifiedActIds = new Set(notifs.map(n => n.activite_id));
    let aNotifier: (ActivitePlan & { plan_id?: string | undefined; plan_titre?: string | undefined; daysUntil: number })[] = [];
    plansValides.forEach(p => {
        (p.activites || []).forEach(a => {
            if (!notifiedActIds.has(a.id)) {
                const days = joursAvant(a.date_debut);
                // Onglet "A Notifier" : seulement délai restant <= 31 jours
                if (days !== null && days <= 31) {
                    aNotifier.push({ ...a, plan_id: p.id, plan_titre: p.titre, daysUntil: days });
                }
            }
        });
    });
    aNotifier.sort((a, b) => {
        const da = a.daysUntil ?? 9999;
        const db = b.daysUntil ?? 9999;
        return da - db;
    });

    const counts: Record<string, number> = {
        a_notifier: aNotifier.length,
        brouillons: brouillons.length,
        soumis: soumis.length,
        envoyes: envoyes.length
    };

    let tabContent = '';
    switch (tab) {
        case 'a_notifier': tabContent = _renderTabANotifier(aNotifier); break;
        case 'brouillons': tabContent = _renderTabBrouillons(brouillons); break;
        case 'soumis': tabContent = _renderTabSoumis(soumis); break;
        case 'envoyes': tabContent = _renderTabEnvoyes(envoyes); break;
    }

    // Map tab to workflow step for visualization
    const tabToStep = { a_notifier: 'a_notifier', brouillons: 'brouillon', soumis: 'soumis', envoyes: 'envoye' };

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${te('declenchement')}</h2>
        </div>

        <div class="exec-workflow-tabs">
            ${['a_notifier', 'brouillons', 'soumis', 'envoyes'].map(t => {
                const keys: Record<string, string> = { a_notifier: 'a_notifier', brouillons: 'brouillons', soumis: 'soumis_tab', envoyes: 'envoyes_echanges' };
                return `<button class="exec-tab ${tab === t ? 'active' : ''}" onclick="EXEC_STATE.triggerTab='${t}';execRenderPage();">
                    ${te(keys[t] as string)} <span class="exec-tab-badge">${counts[t]}</span>
                </button>`;
            }).join('')}
        </div>

        ${tabContent}
    </div>`;
}

export function _renderTabANotifier(items: (ActivitePlan & { plan_id?: string | undefined })[]): string {
    return `
    <div class="card">
        <table class="exec-data-table">
            <thead>
                <tr>
                    <th>${te('date_debut')}</th>
                    <th>${te('provider')}</th>
                    <th>${te('type')}</th>
                    <th>${te('objet')}</th>
                    <th>${te('delai_restant')}</th>
                    <th style="width:1%;white-space:nowrap;text-align:center;">${te('actions')}</th>
                </tr>
            </thead>
            <tbody>
                ${items.length === 0 ? `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                items.map(a => `<tr>
                    <td>${dateLisible(a.date_debut)}</td>
                    <td><strong>${esc(a.prestataire_nom || '')}</strong></td>
                    <td>${esc(a.type_supervision || '')}</td>
                    <td>${esc(a.objet || '').substring(0, 50)}</td>
                    <td>${badgeJours(a.date_debut)}</td>
                    <td style="text-align:center;white-space:nowrap;"><div class="exec-cellule-boutons">
                        <button class="btn btn-sm btn-outline" onclick="execShowContacts('${a.prestataire_id || ''}')" title="${te('contacts')}">${icones().contact}</button>
                        <button class="btn btn-sm btn-accent" onclick="execStartNotification('${a.plan_id}', '${a.id}')" title="${te('renseigner')}">${icones().fillForm}</button>
                    </div></td>
                </tr>`).join('')}
            </tbody>
        </table>
    </div>`;
}

export function _renderTabBrouillons(items: NotifEcran[]): string {
    return `
    <div class="card">
        <table class="exec-data-table">
            <thead>
                <tr>
                    <th>${te('reference')}</th>
                    <th>${te('provider')}</th>
                    <th>${te('objet')}</th>
                    <th>${te('date')}</th>
                    <th style="width:1%;white-space:nowrap;text-align:center;">${te('actions')}</th>
                </tr>
            </thead>
            <tbody>
                ${items.length === 0 ? `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                items.map(n => `<tr>
                    <td>
                        <strong>${esc(n.reference || '')}</strong>
                        ${n.motif_rejet ? `<div style="margin-top:0.3rem;padding:0.3rem 0.5rem;background:rgba(239,68,68,0.1);border-left:3px solid #ef4444;border-radius:4px;font-size:0.78rem;color:#ef4444;">
                            <strong>${te('motif_rejet_label')}</strong> ${esc(n.motif_rejet)}
                        </div>` : ''}
                    </td>
                    <td>${esc(n.prestataire_nom || '')}</td>
                    <td>${esc(n.objet || '').substring(0, 50)}</td>
                    <td>${dateLisible(n.date_creation)}</td>
                    <td style="text-align:center;white-space:nowrap;"><div class="exec-cellule-boutons">
                        <button class="btn btn-sm btn-outline" onclick="execEditNotification('${n.id}')" title="${te('continuer_edition')}">
                            ${icones().edit}
                        </button>
                        <button class="btn btn-sm btn-primary" onclick="execSubmitBrouillon('${n.id}')" title="${te('soumettre_validation')}">
                            ${icones().send}
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="execDeleteBrouillon('${n.id}')" title="${te('delete')}">
                            ${icones().delete}
                        </button>
                    </div></td>
                </tr>`).join('')}
            </tbody>
        </table>
    </div>`;
}

export function _renderTabSoumis(items: NotifEcran[]): string {
    return `
    <div class="card">
        <table class="exec-data-table">
            <thead>
                <tr>
                    <th>${te('reference')}</th>
                    <th>${te('provider')}</th>
                    <th>${te('objet')}</th>
                    <th>${te('status')}</th>
                    <th style="width:1%;white-space:nowrap;text-align:center;">${te('actions')}</th>
                </tr>
            </thead>
            <tbody>
                ${items.length === 0 ? `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                items.map(n => `<tr>
                    <td><strong>${esc(n.reference || '')}</strong></td>
                    <td>${esc(n.prestataire_nom || '')}</td>
                    <td>${esc(n.objet || '').substring(0, 50)}</td>
                    <td>${badgeStatut(n.statut)}</td>
                    <td style="text-align:center;white-space:nowrap;"><div class="exec-cellule-boutons">
                        <button class="btn btn-sm btn-outline" onclick="execPreviewNotification('${n.id}')" title="${te('apercu')}">
                            ${icones().eye}
                        </button>
                        ${peutValider() && n.statut === 'soumis' ? `
                        <button class="btn btn-sm btn-success" onclick="execValidateNotification('${n.id}')" title="${te('valider')}">${icones().check}</button>
                        <button class="btn btn-sm btn-danger" onclick="execRejectNotification('${n.id}')" title="${te('rejeter')}">${icones().x}</button>
                        ` : ''}
                        ${n.statut === 'valide' ? `
                        <button class="btn btn-sm btn-accent" onclick="execSendNotification('${n.id}')">
                            ${icones().send} ${te('envoyer')}
                        </button>` : ''}
                        <button class="btn btn-sm btn-outline" style="color:#ef4444;border-color:#ef4444;" onclick="execCancelNotification('${n.id}', 'soumis')" title="Annuler et retourner en brouillon">
                            ${icones().undo}
                        </button>
                    </div></td>
                </tr>`).join('')}
            </tbody>
        </table>
    </div>`;
}

export function _renderTabEnvoyes(items: NotifEcran[]): string {
    // Filter out "acte" status - those move to Execution page
    const envoyeItems = items.filter(n => n.statut !== 'acte');
    return `
    <div class="card">
        <table class="exec-data-table">
            <thead>
                <tr>
                    <th>${te('reference')}</th>
                    <th>${te('provider')}</th>
                    <th>${te('objet')}</th>
                    <th>${te('status')}</th>
                    <th style="width:1%;white-space:nowrap;text-align:center;">${te('actions')}</th>
                </tr>
            </thead>
            <tbody>
                ${envoyeItems.length === 0 ? `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                envoyeItems.map(n => {
                    const isPrest = estPrestataire();
                    const roAttr = 'readonly disabled';
                    const accDebut = n.date_debut_effective || n.date_activite || '';
                    const accFin = n.date_fin_effective || '';
                    const accPerim = esc(n.perimetre_valide || n.perimetre_activite || '');
                    return `<tr>
                    <td><strong>${esc(n.reference || '')}</strong></td>
                    <td>${esc(n.prestataire_nom || '')}</td>
                    <td>${esc(n.objet || '').substring(0, 50)}</td>
                    <td>${badgeStatut(n.statut)}</td>
                    <td style="text-align:center;white-space:nowrap;"><div class="exec-cellule-boutons">
                        <button class="btn btn-sm btn-outline" onclick="execToggleEnvoiPanel('${n.id}', this)" title="${te('valider_accord')}">
                            ${icones().chevronDown}
                        </button>
                        <button class="btn btn-sm btn-outline" onclick="execOpenExchangeSlider('${n.id}')" title="${te('gerer_echange')}">
                            ${icones().chat}
                        </button>
                        ${!isPrest ? `
                        <button class="btn btn-sm btn-accent" onclick="execValidateAccordRow('${n.id}')" title="${te('valider_accord')}">
                            ${icones().check}
                        </button>` : ''}
                        <button class="btn btn-sm btn-outline" style="color:#ef4444;border-color:#ef4444;" onclick="execCancelNotification('${n.id}', 'envoyes')" title="Annuler et retourner en brouillon">
                            ${icones().undo}
                        </button>
                    </div></td>
                </tr>
                <tr id="exec_envoi_panel_${n.id}" style="display:none;">
                    <td colspan="5" style="background:var(--bg);padding:0.55rem 0.75rem;">
                        <div style="display:flex;gap:0.75rem;align-items:flex-end;flex-wrap:wrap;">
                            <div style="display:flex;flex-direction:column;gap:0.15rem;">
                                <label style="font-size:0.68rem;font-weight:600;color:var(--text-muted);">${te('date_debut')}</label>
                                <input type="date" class="form-input" id="exec_row_debut_${n.id}" value="${accDebut}" style="height:30px;padding:0.2rem 0.45rem;font-size:0.8rem;" ${roAttr}>
                            </div>
                            <div style="display:flex;flex-direction:column;gap:0.15rem;">
                                <label style="font-size:0.68rem;font-weight:600;color:var(--text-muted);">${te('date_fin')}</label>
                                <input type="date" class="form-input" id="exec_row_fin_${n.id}" value="${accFin}" style="height:30px;padding:0.2rem 0.45rem;font-size:0.8rem;" ${roAttr}>
                            </div>
                            <div style="display:flex;flex-direction:column;gap:0.15rem;flex:1;min-width:220px;">
                                <label style="font-size:0.68rem;font-weight:600;color:var(--text-muted);">Valider ${te('perimetre')}</label>
                                <textarea class="form-input" id="exec_row_perimetre_${n.id}" rows="2" style="resize:vertical;padding:0.25rem 0.45rem;font-size:0.8rem;line-height:1.3;min-height:42px;height:42px;" ${roAttr}>${accPerim}</textarea>
                            </div>
                        </div>
                    </td>
                </tr>`;
                }).join('')}
            </tbody>
        </table>
    </div>`;
}
