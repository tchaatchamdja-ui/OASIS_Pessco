// OASIS — « Exécution de la Surveillance » (SURV) : le circuit d'une
// notification — l'accusé de réception, l'aperçu, la soumission et le choix du
// validateur, la validation, le rejet, l'envoi, la suppression d'un brouillon,
// l'annulation (ADR-003, 5.c — n° 5.f.163). Porté d'`exec-notifications.js` à
// la lettre.
//
// `showNotification` n'est défini par aucun fichier : ses quatre gardes ne
// s'ouvrent pas, ni avant ni après. Lu sous garde, sur `window`, comme l'ancien.
import {
  annonceSocle, api, apercuNotification, confirmer, confirmerProcessus, dateLisible, dessinerPage, esc,
  execApiRacine, execEtat, fermerVolet, icones, messageDe, rafraichir, saisir, te, toast,
} from './partage';
import type { FicheNotification } from './types';
import type { NotifEcran, PrestataireNotif } from './notifications-types';

// Accusé de réception : le prestataire acte la notification. Le message part
// dans le fil d'échange et la fiche porte l'accusé en pied.
export async function execAccuserReception(notifId: unknown): Promise<void> {
    const n: NotifEcran = ((execEtat().data.notifications || []) as NotifEcran[]).find(x => x.id === notifId) || {};
    const debut = n.date_debut_effective || n.date_debut_prevue || n.date_activite || '';
    const fin = n.date_fin_effective || n.date_fin_prevue || '';
    const ok = await confirmerProcessus({
        titre: te('accuser_reception'),
        message: te('accuser_reception_message')
            .replace('{debut}', dateLisible(debut) || '—')
            .replace('{fin}', dateLisible(fin) || '—'),
        libelle: te('accuser_reception'),
    });
    if (!ok) return;
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/accuser-reception`, {
            method: 'POST', body: JSON.stringify({}),
        });
        await rafraichir();
        toast(te('accuse_ok'), 'success');
        dessinerPage();
    } catch (e) {
        toast((e && messageDe(e)) || te('action_impossible'), 'error');
    }
}

export async function execPreviewNotification(notifId: unknown): Promise<void> {
    try {
        const notif = (await api(`${execApiRacine()}/notifications/${notifId}`)) as FicheNotification | null;
        if (notif) {
            execEtat().selectedNotification = notif;
            apercuNotification(notif, false);
        }
    } catch (e) {
        console.error('Preview error:', e);
    }
}
// La fiche de notification se dessine dans exec-fiche.js, qui porte ce nom
// pour cela. Une seconde version vivait ici — antérieure, d'un autre
// balisage — et ne devait de ne jamais s'exécuter qu'à l'ordre de chargement :
// exec-fiche.js venant après, sa définition l'emportait. Intervertir deux
// balises de script aurait suffi à ramener l'ancienne fiche sans rien casser
// de visible. Elle est retirée ; l'appel ci-dessus atteint celle d'exec-fiche.

export async function execSubmitNotificationForValidation(): Promise<void> {
    // Use stored data from preview (form DOM no longer exists at this point)
    const existing = (execEtat().selectedNotification || {}) as NotifEcran;
    const data = Object.assign({}, existing);
    _showValidatorPicker(async (validateurId) => {
        try {
            let notifId = existing?.id;
            if (!notifId) {
                const res = (await api(`${execApiRacine()}/notifications`, { method: 'POST', body: JSON.stringify(data) })) as { id?: string } | null;
                notifId = res?.id;
            } else {
                await api(`${execApiRacine()}/notifications/${notifId}`, { method: 'PUT', body: JSON.stringify(data) });
            }
            if (notifId) {
                await api(`${execApiRacine()}/notifications/${notifId}/submit`, {
                    method: 'PUT',
                    body: JSON.stringify({ validateur_id: validateurId })
                });
            }
            await rafraichir();
            fermerVolet();
            execEtat().triggerTab = 'soumis';
            dessinerPage();
        } catch (e) {
            console.error('Submit notification error:', e);
            annonceSocle(te('err_soumission'), 'error');
        }
    });
}

export async function execValidateNotification(notifId: unknown): Promise<void> {
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/validate`, { method: 'PUT' });
        await rafraichir();
        fermerVolet();
        dessinerPage();
    } catch (e) {
        console.error('Validate notification error:', e);
    }
}

export async function execRejectNotification(notifId: unknown): Promise<void> {
    const motif = await saisir('Motif du rejet', { titre: te('rejeter_notification_titre'), libelle: 'Rejeter' });
    if (motif === null) return;
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/reject`, { method: 'PUT', body: JSON.stringify({ motif }) });
        await rafraichir();
        fermerVolet();
        dessinerPage();
    } catch (e) {
        console.error('Reject notification error:', e);
    }
}

export async function execSendNotification(notifId: unknown): Promise<void> {
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/send`, { method: 'PUT' });
        await rafraichir();
        execEtat().triggerTab = 'envoyes';
        dessinerPage();
    } catch (e) {
        console.error('Send notification error:', e);
    }
}

export async function execSubmitBrouillon(notifId: unknown): Promise<void> {
    // Show validator selection dialog
    _showValidatorPicker(async (validateurId) => {
        try {
            await api(`${execApiRacine()}/notifications/${notifId}/submit`, {
                method: 'PUT',
                body: JSON.stringify({ validateur_id: validateurId })
            });
            await rafraichir();
            execEtat().triggerTab = 'soumis';
            dessinerPage();
            if (typeof window.showNotification === 'function') window.showNotification(te('notification_submitted'), 'success');
        } catch (e) {
            console.error('Submit brouillon error:', e);
            annonceSocle(messageDe(e) || te('err_soumission'), 'error');
        }
    });
}

// ── Le rôle M3, et une route qui n'est pas celle qu'on croit ──
//
// Ce sélecteur filtre sur `role_m3`, champ **dérivé** du privilège SURV
// (`roles.js` : GESTIONNAIRE → `M3_Administrateur`, VALIDATEUR →
// `M3_Validateur`) et composé par la seule route du module. `/api/users`, la
// route du portail, ne le porte pas.
//
// J'ai cru y voir un défaut, et j'avais tort : `exec-boot.js` tient une table
// d'alias — `'/api/users': '/api/m/execution/utilisateurs'` — qui traduit les
// chemins transverses de PESSCO vers ceux d'OASIS. L'appel ci-dessous atteint
// donc **déjà** la route du module, et la liste n'a jamais été vide.
//
// Ma mesure avait été prise **hors du client du module**, par HTTP direct, où
// l'alias ne s'applique pas : j'y ai lu « zéro validateur » et généralisé. Le
// contre-essai l'a dit — réintroduire le prétendu défaut ne faisait rougir
// aucun contrôle. *Une mesure prise ailleurs que là où le code tourne ne mesure
// pas ce code.* (n° 5.f.72)
export function _showValidatorPicker(onConfirm: (validateurId: string) => unknown): void {
    api('/api/users').then((users) => {
        const validators = ((users || []) as { id?: string; prenom?: string; nom?: string; role_m3?: string }[]).filter(u =>
            u.role_m3 === 'M3_Validateur' || u.role_m3 === 'M3_Administrateur'
        );
        const overlay = document.createElement('div');
        overlay.id = 'validator-picker-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:10000;display:flex;align-items:center;justify-content:center;';
        overlay.innerHTML = `
        <div style="background:var(--card-bg,#fff);border-radius:12px;padding:1.5rem;width:400px;max-width:90vw;box-shadow:0 8px 32px rgba(0,0,0,0.3);">
            <h3 style="margin:0 0 1rem;">${te('soumettre_validation_titre')}</h3>
            <div class="form-group">
                <label style="font-weight:600;margin-bottom:0.5rem;display:block;">Validateur</label>
                <select class="form-select" id="validator_picker_select" style="width:100%;">
                    <option value="">${te('selectionner_validateur_option')}</option>
                    ${validators.map(u => `<option value="${u.id}">${esc(u.prenom || '')} ${esc(u.nom || '')} (${esc(u.role_m3 || '')})</option>`).join('')}
                </select>
            </div>
            <div style="display:flex;gap:0.75rem;justify-content:flex-end;margin-top:1.25rem;">
                <button class="btn btn-outline" id="validator_picker_cancel">${te('cancel')}</button>
                <button class="btn btn-primary" id="validator_picker_confirm">${icones().send} ${te('soumettre_validation')}</button>
            </div>
        </div>`;
        document.body.appendChild(overlay);
        (document.getElementById('validator_picker_cancel') as HTMLElement).onclick = () => overlay.remove();
        overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
        (document.getElementById('validator_picker_confirm') as HTMLElement).onclick = () => {
            const sel = (document.getElementById('validator_picker_select') as HTMLSelectElement | null)?.value || '';
            if (!sel) { annonceSocle(te('selectionner_validateur'), 'warning'); return; }
            overlay.remove();
            onConfirm(sel);
        };
    }).catch(async () => {
        // Fallback: submit without validator
        if (await confirmer(te('confirm_submit'))) {
            onConfirm('');
        }
    });
}

export async function execDeleteBrouillon(notifId: unknown): Promise<void> {
    if (!await confirmer(te('confirmer_suppr_brouillon'))) return;
    try {
        await api(`${execApiRacine()}/notifications/${notifId}`, { method: 'DELETE' });
        await rafraichir();
        execEtat().triggerTab = 'brouillons';
        dessinerPage();
        if (typeof window.showNotification === 'function') window.showNotification('Brouillon supprimé', 'success');
    } catch (e) {
        console.error('Delete brouillon error:', e);
        annonceSocle(messageDe(e) || te('err_suppression'), 'error');
    }
}

export async function execCancelNotification(notifId: unknown, fromTab?: string): Promise<void> {
    const motif = await saisir('Motif de l’annulation', { titre: te('annuler_notification_titre'), libelle: te('annuler_notification_titre'), libelleAnnuler: 'Revenir' });
    if (motif === null) return;
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/cancel`, {
            method: 'PUT',
            body: JSON.stringify({ motif: motif || 'Annulation' })
        });
        await rafraichir();
        execEtat().triggerTab = fromTab || 'brouillons';
        dessinerPage();
        if (typeof window.showNotification === 'function') window.showNotification('Notification annulée', 'success');
    } catch (e) {
        console.error('Cancel notification error:', e);
        annonceSocle(messageDe(e) || te('err_annulation'), 'error');
    }
}
