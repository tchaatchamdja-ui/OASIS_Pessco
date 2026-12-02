// OASIS — « Exécution de la Surveillance » (SURV) : les décisions de la
// Validation — la fenêtre du motif, la confirmation, le renvoi et le rejet
// (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, de la fin d'`exec-constatations.js`. La fenêtre du
// motif (`_execCommentModal`) est lue aussi par le suivi du PAC (n° 5.f.165).
import { dessinerPage, esc, escFonction, execApiRacine, rafraichir, te, toastDe } from './partage';
import { apiDe, messageOpt } from './partage-constatations';
import { EXEC_CD_COM, _execCdCourante, _execCdJournaliser } from './constatations-etat';
import { execCdEnregistrerCommentaires, execCdLibelleCible, execCdMotifDepuisCommentaires } from './constatations-commentaires';
import { execOpenConstatationDirecteSlider } from './constatations-volet';

export function _execCommentModal(title: string, color: string, onConfirm: (motif: string) => unknown): void {
    document.getElementById('exec_comment_modal')?.remove();
    const el = document.createElement('div');
    el.id = 'exec_comment_modal';
    el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:10001;display:flex;align-items:center;justify-content:center;';
    el.onclick = e => { if (e.target === el) el.remove(); };
    el.innerHTML = `
    <div style="background:var(--bg-card,#fff);border-radius:12px;padding:1.5rem;width:420px;max-width:92vw;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
        <h3 style="margin:0 0 1rem;font-size:1rem;font-weight:700;color:${color};">${title}</h3>
        <div class="form-group" style="margin-bottom:1rem;">
            <label style="font-size:0.85rem;font-weight:600;margin-bottom:0.4rem;display:block;">Commentaire *</label>
            <textarea id="exec_comment_text" class="form-input" rows="3" placeholder="${te('saisir_motif')}" style="resize:vertical;"></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
            <button class="btn btn-outline" onclick="document.getElementById('exec_comment_modal').remove()">Annuler</button>
            <button class="btn" style="background:${color};color:#fff;border:none;" id="exec_comment_confirm">Confirmer</button>
        </div>
    </div>`;
    document.body.appendChild(el);
    (el.querySelector('#exec_comment_confirm') as HTMLElement).onclick = () => {
        const txt = ((document.getElementById('exec_comment_text') as HTMLTextAreaElement | null)?.value || '').trim();
        if (!txt) { toastDe()(te('commentaire_obligatoire'), 'warning'); return; }
        el.remove();
        onConfirm(txt);
    };
}

// Renvoi et rejet ne redemandent plus un motif : ce sont les commentaires de
// validation. La fenêtre confirme et rappelle ce qui sera transmis.
export function execCdDecisionModal(titre: string, couleur: string, verbe: string, action: () => Promise<unknown>): void {
    const entrees = (EXEC_CD_COM.saisie || []).filter((x) => (x.texte || '').trim());
    const corps = `
        <p style="margin:0 0 .6rem;font-size:.86rem;">
            ${te('commentaires_comme_motif')}
        </p>
        ${entrees.length ? `<div class="exec-cd-motif-corps" style="padding:0;">
            ${entrees.map((x) => `<div class="exec-cd-motif-ligne">
                <i>${escFonction()(execCdLibelleCible(x.cible))}</i> : ${esc(x.texte)}</div>`).join('')}
        </div>`
        : `<p style="color:#b91c1c;font-size:.84rem;margin:0;">${te('renvoi_sans_commentaire_postulant')}</p>`}`;
    _execConfirmModal(titre, corps, verbe, couleur, action);
}

// Petite fenêtre de confirmation, réutilisable : intitulé, corps libre, un
// bouton qui agit et un qui renonce.
export function _execConfirmModal(titre: string, corpsHtml: string, verbe: string, couleur: string, action: () => Promise<unknown>): void {
    const id = 'exec_confirm_modal';
    document.getElementById(id)?.remove();
    const el = document.createElement('div');
    el.id = id;
    el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:10001;'
        + 'display:flex;align-items:center;justify-content:center;';
    el.onclick = (ev) => { if (ev.target === el) el.remove(); };
    el.innerHTML = `
    <div style="background:var(--bg-card,#fff);border-radius:12px;padding:1.5rem;width:520px;max-width:92vw;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
        <h3 style="margin:0 0 .8rem;font-size:1rem;font-weight:700;color:${couleur};">${esc(titre)}</h3>
        <div style="margin-bottom:1rem;max-height:40vh;overflow:auto;">${corpsHtml}</div>
        <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
            <button class="btn btn-outline" onclick="document.getElementById('${id}').remove()">${te('cancel')}</button>
            <button class="btn" style="background:${couleur};color:#fff;border:none;" id="exec_confirm_ok">${esc(verbe)}</button>
        </div>
    </div>`;
    document.body.appendChild(el);
    (el.querySelector('#exec_confirm_ok') as HTMLElement).onclick = async () => {
        el.remove();
        await action();
    };
}

export function execRenvoyerConstatationModal(fncId: unknown): void {
    execCdDecisionModal('Renvoyer pour correction', '#f97316', 'Confirmer le renvoi', async () => {
        try {
            await execCdEnregistrerCommentaires(true);
            const motif = execCdMotifDepuisCommentaires() || 'Voir les commentaires de validation';
            await apiDe()(`${execApiRacine()}/constatations/${fncId}/direct-renvoyer`, {
                method: 'PUT',
                body: JSON.stringify({
                    motif,
                    decisions_validation: _execCdJournaliser(_execCdCourante(fncId), 'renvoi', motif),
                })
            });
            await rafraichir();
            toastDe()(te('constat_renvoye'), 'success');
            execOpenConstatationDirecteSlider(fncId, 'preparation');
            dessinerPage();
        } catch (e) { toastDe()(te('erreur_x', messageOpt(e) || ''), 'error'); }
    });
}

export function execRejeterConstatationModal(fncId: unknown): void {
    execCdDecisionModal('Rejeter la constatation', '#dc2626', 'Confirmer le rejet', async () => {
        try {
            await execCdEnregistrerCommentaires(true);
            const motif = execCdMotifDepuisCommentaires() || 'Voir les commentaires de validation';
            await apiDe()(`${execApiRacine()}/constatations/${fncId}/direct-rejeter`, {
                method: 'PUT',
                body: JSON.stringify({
                    motif,
                    decisions_validation: _execCdJournaliser(_execCdCourante(fncId), 'rejet', motif),
                })
            });
            await rafraichir();
            toastDe()(te('constat_rejete'), 'success');
            dessinerPage();
            execOpenConstatationDirecteSlider(fncId, 'validation');
        } catch (e) { toastDe()(te('erreur_x', messageOpt(e) || ''), 'error'); }
    });
}
