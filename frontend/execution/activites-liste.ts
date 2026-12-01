// OASIS — « Exécution de la Surveillance » (SURV) : la liste des activités en
// exécution — les dossiers, leurs filtres et leurs gestes (ADR-003, 5.c —
// n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`.
import { badgeStatut, barreFiltres, dateLisible, esc, estAdmin, icones, te } from './partage';
import type { Domaine, Secteur } from './partage';
import { _dossierStepLabel, etat } from './activites-etapes';
import type { NotifActivite } from './activites-types';

// ══════════════════════════════════════
//  4. EXECUTION DES ACTIVITES
// ══════════════════════════════════════

export function execRenderExecution(): string {
    const dossiers = etat().data.dossiers || [];
    const secteurs = etat().data.secteurs || [];
    const plansValides = etat().data.plansValides || [];
    const F = etat().filters;

    // Hide closed dossiers by default (unless explicitly filtering for 'cloture')
    let filtered = F.statut === 'cloture' ? dossiers : dossiers.filter(d => d.statut !== 'cloture');
    if (F.prestataire) filtered = filtered.filter(d => d.prestataire_id === F.prestataire);
    if (F.statut) filtered = filtered.filter(d => d.statut === F.statut);
    if (F.search) {
        const s = F.search.toLowerCase();
        filtered = filtered.filter(d =>
            (d.notification_objet || '').toLowerCase().includes(s) ||
            (d.prestataire_nom || '').toLowerCase().includes(s) ||
            (d.notification_ref || '').toLowerCase().includes(s)
        );
    }

    const notifs = etat().data.notifications || [];

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${te('execution')}</h2>
        </div>

        ${barreFiltres('execRenderPage()', { showPrestataire: true, showStatut: true, statutOptions: ['ouvert', 'soumis', 'cloture'] })}

        <div class="card" style="overflow-x:auto;">
            <table class="exec-data-table">
                <thead>
                    <tr>
                        <th>${te('ref_activite_col')}</th>
                        <th>${te('provider')}</th>
                        <th>Dom. &amp; Sec.</th>
                        <th style="min-width:230px;">${te('objet')}</th>
                        <th>${te('date_activite_col')}</th>
                        <th>${te('derniere_maj')}</th>
                        <th>${te('status')}</th>
                        <th style="width:1%;white-space:nowrap;text-align:center;">${te('actions')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.length === 0 ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                    filtered.map(d => {
                        const relNotif: NotifActivite = notifs.find(n => n.id === d.notification_id) || {};
                        const dSecteurId = d.secteur_id || relNotif.secteur_id || '';
                        const secObj: Secteur = secteurs.find(s => s.id === dSecteurId) || {};
                        const dDomaineId = secObj.domaine_id || '';
                        const domObj: Domaine = (etat().data.domaines || []).find(x => x.id === dDomaineId) || {};
                        const dDomaine = domObj.code || domObj.nom || dDomaineId || '';
                        const dSecteur = secObj.code || secObj.nom || dSecteurId || '';
                        // Dates de l'étape Réalisation (priorité) sinon dates notifiées
                        const actDebut = (d.realisation_date_debut || relNotif.date_debut_effective || relNotif.date_activite || d.date_debut_execution || d.date_debut || '').slice(0, 10);
                        const actFin = (d.realisation_date_fin || relNotif.date_fin_effective || d.date_fin_execution || '').slice(0, 10);
                        return `<tr>
                        <td><strong style="color:var(--exec-accent);">${esc(d.reference || relNotif.reference_activite || '')}</strong></td>
                        <td>${esc(d.prestataire_nom || '')}</td>
                        <td style="white-space:nowrap;">
                            <div>${esc(dDomaine || '-')}</div>
                            <div style="color:var(--text-muted);font-size:0.78rem;">${esc(dSecteur || '-')}</div>
                        </td>
                        <td style="white-space:normal;word-break:break-word;">${esc(d.notification_objet || '')}</td>
                        <td style="white-space:nowrap;">
                            ${actDebut ? `<div>${dateLisible(actDebut)}</div>` : ''}
                            ${(actFin && actFin !== actDebut) ? `<div>${dateLisible(actFin)}</div>` : ''}
                        </td>
                        <td>${dateLisible(d.date_maj || d.date_creation || '')}</td>
                        <td style="white-space:nowrap;">
                            <div>${badgeStatut(d.statut)}</div>
                            <div style="color:var(--text-muted);font-size:0.78rem;margin-top:0.15rem;">${esc(_dossierStepLabel(d))}</div>
                        </td>
                        <td style="text-align:center;white-space:nowrap;"><div class="exec-cellule-boutons">
                            <button class="btn btn-sm btn-outline" onclick="execOpenExchangeSlider('${d.notification_id}')" title="${te('gerer_echange')}">
                                ${icones().chat}
                            </button>
                            <button class="btn btn-sm btn-accent" onclick="execOpenDossierSlider('${d.id}')" title="${te('ouvrir_dossier_btn')}">
                                ${icones().openFolder}
                            </button>
                            ${estAdmin() ? `<button class="btn btn-sm btn-outline" style="color:#ef4444;border-color:#ef4444;padding:0.25rem 0.4rem;" onclick="execDeleteDossier('${d.id}')" title="${te('delete')}">
                                ${icones().x}
                            </button>` : ''}
                        </div></td>
                    </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
    </div>`;
}
