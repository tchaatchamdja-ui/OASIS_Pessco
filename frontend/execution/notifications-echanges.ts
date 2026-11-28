// OASIS — « Exécution de la Surveillance » (SURV) : les contacts d'un
// organisme, le fil d'échange d'une notification et la validation de l'accord
// (ADR-003, 5.c — n° 5.f.163). Porté d'`exec-notifications.js` à la lettre.
import {
  annonceSocle, api, badgeStatut, dateHeureLisible, datesLier, datesValider, dessinerPage, esc, escAttr, estPrestataire,
  execApiRacine, execEtat, fermerVolet, icones, messageDe, ouvrirVolet, rafraichir, te,
} from './partage';
import type { FicheNotification, Prestataire } from './types';
import type { Echange } from './notifications-types';
import type { NotifEcran, PrestataireNotif } from './notifications-types';

// `exec-processus.js` déclare la ligne libellé — valeur par un `const` du
// premier niveau : une globale lexicale, absente de `window`. Appelée par son
// nom nu, comme l'ancien — absente, elle lève avant ses arguments.
declare const execProcLigne: (libelle: string, valeur: string) => string;

export function execShowContacts(prestataireId: unknown): void {
    const prest = ((execEtat().data.prestataires || []) as PrestataireNotif[]).find(p => p.id === prestataireId);
    if (!prest) {
        ouvrirVolet(`${icones().prestataires} ${te('contacts')}`, `<p>${te('no_data')}</p>`, '', 'xl');
        return;
    }
    const bodyHtml = `
    <div class="exec-contact-form" style="display:flex;flex-direction:column;gap:1rem;">
        <h4 style="margin-bottom:0;">${esc(prest.nom || '')} (${esc(prest.trigramme || '')})</h4>
        <!-- Row 1: Dirigeant ; Fonction du Responsable ; Email Prestataire -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.75rem;">
            <div class="form-group"><label>Dirigeant</label><input type="text" class="form-input" id="contact_dirigeant" value="${escAttr(prest.dirigeant || '')}"></div>
            <div class="form-group"><label>${te('fonction_responsable_champ')}</label><input type="text" class="form-input" id="contact_fonction_resp" value="${escAttr(prest.fonction_responsable || '')}"></div>
            <div class="form-group"><label>${te('email_prestataire')}</label><input type="email" class="form-input" id="contact_email_prest" value="${escAttr(prest.email_prestataire || '')}"></div>
        </div>
        <!-- Row 2: Nom Point Focal ; Fonction Point Focal ; Email Point Focal ; N° Point Focal -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:0.75rem;">
            <div class="form-group"><label>${te('nom_point_focal')}</label><input type="text" class="form-input" id="contact_point_focal" value="${escAttr(prest.point_focal || '')}"></div>
            <div class="form-group"><label>Fonction Point Focal</label><input type="text" class="form-input" id="contact_fonction_pf" value="${escAttr(prest.fonction_point_focal || '')}"></div>
            <div class="form-group"><label>Email Point Focal</label><input type="email" class="form-input" id="contact_email_pf" value="${escAttr(prest.email_point_focal || '')}"></div>
            <div class="form-group"><label>N° Point Focal</label><input type="text" class="form-input" id="contact_numero_pf" value="${escAttr(prest.numero_point_focal || '')}"></div>
        </div>
        <hr style="border:0;border-top:1px solid var(--border);margin:0.25rem 0;">
        <!-- Row 3: Contacts additionnels -->
        <h4 style="margin-bottom:0;">${te('contacts_supplementaires')}</h4>
        <div id="contacts_additional_container">
            ${(() => {
                let addContacts: unknown = prest.contacts_additionnels || '[]';
                if (typeof addContacts === 'string') { try { addContacts = JSON.parse(addContacts); } catch(e) { addContacts = []; } }
                if (!Array.isArray(addContacts) || addContacts.length === 0) {
                    if (prest.contact_nom) addContacts = [{nom: prest.contact_nom, tel: prest.contact_tel, email: prest.contact_email}];
                }
                return (addContacts as { nom?: string; tel?: string; email?: string }[]).map(c => `
                <div class="contact-row" style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.35rem;">
                    <input type="text" class="form-input" value="${escAttr(c.nom || '')}" placeholder="${te('col_nom')}" style="flex:1;">
                    <input type="text" class="form-input" value="${escAttr(c.tel || '')}" placeholder="${te('telephone')}" style="flex:1;">
                    <input type="email" class="form-input" value="${escAttr(c.email || '')}" placeholder="Email" style="flex:1;">
                    <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
                </div>`).join('');
            })()}
        </div>
        <button class="btn btn-sm btn-outline" onclick="execAddContactRow()" style="margin-top:0.25rem;">
            ${icones().add} Ajouter un contact
        </button>
    </div>`;
    const footerHtml = `
        <button class="btn btn-outline" onclick="execCloseSlider()">${te('close')}</button>
        <button class="btn btn-primary" onclick="execSaveContactChanges('${prestataireId}')">
            ${icones().check} ${te('save')}
        </button>`;
    ouvrirVolet(`${icones().prestataires} ${te('contacts')}`, bodyHtml, footerHtml, 'xl');
}

export function execAddContactRow(): void {
    const container = document.getElementById('contacts_additional_container');
    if (!container) return;
    const div = document.createElement('div');
    div.className = 'contact-row';
    div.style.cssText = 'display:flex;gap:0.5rem;align-items:center;margin-bottom:0.35rem;';
    div.innerHTML = `
        <input type="text" class="form-input" value="" placeholder="${te('col_nom')}" style="flex:1;">
        <input type="text" class="form-input" value="" placeholder="${te('telephone')}" style="flex:1;">
        <input type="email" class="form-input" value="" placeholder="Email" style="flex:1;">
        <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
    `;
    container.appendChild(div);
}

export async function execSaveContactChanges(prestataireId: unknown): Promise<void> {
    const data: Record<string, string> = {
        dirigeant: (document.getElementById('contact_dirigeant') as HTMLInputElement | null)?.value || '',
        fonction_responsable: (document.getElementById('contact_fonction_resp') as HTMLInputElement | null)?.value || '',
        point_focal: (document.getElementById('contact_point_focal') as HTMLInputElement | null)?.value || '',
        fonction_point_focal: (document.getElementById('contact_fonction_pf') as HTMLInputElement | null)?.value || '',
        email_prestataire: (document.getElementById('contact_email_prest') as HTMLInputElement | null)?.value || '',
        email_point_focal: (document.getElementById('contact_email_pf') as HTMLInputElement | null)?.value || '',
        numero_point_focal: (document.getElementById('contact_numero_pf') as HTMLInputElement | null)?.value || ''
    };
    // Collect all additional contacts
    const rows = document.querySelectorAll('#contacts_additional_container .contact-row');
    const additionalContacts: { nom: string; tel: string; email: string }[] = [];
    rows.forEach(row => {
        const inputs = row.querySelectorAll('input');
        const nom = inputs[0]?.value || '';
        const tel = inputs[1]?.value || '';
        const email = inputs[2]?.value || '';
        if (nom || tel || email) additionalContacts.push({ nom, tel, email });
    });
    // Store first contact in legacy columns + all in JSON
    if (additionalContacts.length > 0) {
        const premier = additionalContacts[0] as { nom: string; tel: string; email: string };
        data.contact_nom = premier.nom;
        data.contact_tel = premier.tel;
        data.contact_email = premier.email;
    }
    data.contacts_additionnels = JSON.stringify(additionalContacts);
    try {
        await api(`/api/prestataires/${prestataireId}`, { method: 'PUT', body: JSON.stringify(data) });
        // ── Un rafraîchissement qui n'avait jamais lieu ──
        //
        // `loadSharedData` **n'existe nulle part** : ni dans ce module, ni dans
        // le socle, ni dans les paquets construits. Appelée sous un garde
        // `typeof … === 'function'`, elle ne levait pas — elle ne faisait rien.
        // Et le repli lisait `window.PESSCO.sharedData.prestataires`, chargé au
        // montage et que rien ne rafraîchissait non plus, avant de retomber sur
        // le cache lui-même.
        //
        // Conséquence, mesurée le 7 novembre 2026 : après avoir enregistré les
        // contacts d'un organisme, **le volet rouvert portait les anciennes
        // valeurs**. Et ce n'est pas un défaut d'affichage :
        // `execEtat().data.prestataires` est lu dans **treize fichiers** du
        // module — le formulaire de notification y prend l'interlocuteur et son
        // courriel, la fiche officielle son dirigeant, le tableau de bord ses
        // libellés. Une notification rédigée juste après la correction aurait
        // porté l'ancien interlocuteur ; et rouvrir le volet pour corriger
        // autre chose aurait **réécrit l'ancienne valeur** par-dessus la neuve.
        //
        // Le référentiel se relit donc au serveur, qui est le seul à savoir.
        execEtat().data.prestataires = (await api('/api/prestataires').catch(() => execEtat().data.prestataires)) as Prestataire[];
        fermerVolet();
        if (typeof window.showNotification === 'function') window.showNotification('Contacts mis à jour', 'success');
    } catch (e) {
        console.error('Save contacts error:', e);
        annonceSocle(messageDe(e) || te('erreur_generique'), 'error');
    }
}

// ══════════════════════════════════════
//  EXCHANGE SLIDER
// ══════════════════════════════════════

export async function execOpenExchangeSlider(notifId: unknown): Promise<void> {
    let notif: NotifEcran | null, echanges: Echange[] | null;
    try {
        [notif, echanges] = (await Promise.all([
            api(`${execApiRacine()}/notifications/${notifId}`).catch(e => { console.error('Load notif error:', e); return null; }),
            api(`${execApiRacine()}/notifications/${notifId}/echanges`).catch(e => { console.error('Load echanges error:', e); return []; })
        ])) as [NotifEcran | null, Echange[] | null];
    } catch (e) {
        console.error('Load exchange error:', e);
        return;
    }
    if (!notif) { annonceSocle(te('notification_introuvable'), 'error'); return; }
    echanges = echanges || [];
    execEtat().selectedNotification = notif as FicheNotification;

    const isPrest = estPrestataire();
    const myId = execEtat().user?.id || '';
    const accordReadOnly = isPrest ? 'readonly disabled' : '';
    const accordReadOnlyAttr = isPrest ? 'disabled' : '';

    const bodyHtml = `
    <div class="exec-proc-bloc exec-echange-entete">
        ${execProcLigne(te('reference'), esc(notif.reference || ''))}
        ${execProcLigne(te('provider'), esc(notif.prestataire_nom || ''))}
        ${execProcLigne(te('objet'), esc(notif.objet || notif.objet_activite || ''))}
        ${execProcLigne(te('status'), badgeStatut(notif.statut))}
    </div>

    <h4 class="exec-proc-col-titre">${te('discussions')}</h4>
    <div class="exchange-chat discussions-chat" id="exec_exchange_timeline">
        ${(!echanges || echanges.length === 0) ? `<p style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.5rem 0;">${te('no_data')}</p>` :
        echanges.map((e, idx) => {
            const isMe = e.auteur_id && myId && e.auteur_id === myId;
            const prev = echanges[idx - 1];
            const next = echanges[idx + 1];
            const sameAsPrev = prev && (prev.auteur_id === e.auteur_id);
            const sameAsNext = next && (next.auteur_id === e.auteur_id);
            const isLastOfGroup = !sameAsNext;
            const initials = ((e.auteur_prenom || 'U')[0] + ((e.auteur_nom || '')[0] || '')).toUpperCase();
            const fullName = `${esc(e.auteur_prenom || '')} ${esc(e.auteur_nom || '')}`.trim();
            const avatarHtml = !isMe
                ? (isLastOfGroup ? `<div class="exchange-avatar">${initials}</div>` : `<div class="exchange-avatar" style="visibility:hidden;"></div>`)
                : '';
            return `
        <div class="exchange-bubble-row ${isMe ? 'self' : 'other'}">
            ${avatarHtml}
            <div class="exchange-bubble">
                <div class="exchange-bubble-body">${esc(
                    String(e.contenu || '')
                        .replace(/<br\s*\/?>/gi, '\n')          // convertit d'éventuels <br> stockés
                        .split(/\r?\n/)
                        .map(l => l.replace(/\s+$/, ''))        // retire les espaces en fin de ligne
                        .filter(l => l.trim() !== '')           // supprime toutes les lignes vides
                        .join('\n')
                )}</div>
                ${(e.pieces_jointes && e.pieces_jointes.length > 0) ? `
                <div class="exchange-bubble-attachments">
                    ${e.pieces_jointes.map(pj => `<span class="exchange-attachment">${icones().file} ${esc((pj as { filename?: string }).filename || pj)}</span>`).join('')}
                </div>` : ''}
            </div>
        </div>
        ${isLastOfGroup ? `<div class="exchange-bubble-time ${isMe ? 'self' : 'other'}">
          <span class="exchange-bubble-auteur">${fullName || '—'}</span>
          <span>${dateHeureLisible(e.date_creation)}</span>
        </div>` : ''}`;
        }).join('')}
    </div>

    <div class="exchange-reply">
        <label>${te('repondre')}</label>
        <div class="exchange-reply-row">
            <textarea class="form-input" id="exec_exchange_msg" rows="1" placeholder="${te('votre_message_ph')}"
                      style="resize:none;overflow:hidden;min-height:2.2rem;line-height:1.4;"
                      oninput="this.style.height='auto';this.style.height=this.scrollHeight+'px';"></textarea>
            <button class="btn btn-primary" onclick="execSendExchangeMessage('${notifId}')">
                ${icones().send} Envoyer
            </button>
        </div>
    </div>

    ${notif.statut === 'envoye' ? `
    <h4 class="exec-proc-col-titre">${te('valider_accord')}${isPrest
        ? ` <span class="exec-echange-lecture">(${te('lecture_seule')})</span>` : ''}</h4>
    <div class="exec-proc-bloc">
        <div class="exec-echange-dates">
            <div class="form-group">
                <label class="form-label">${te('date_debut')}</label>
                <input type="date" class="form-control" id="exec_accord_debut" value="${notif.date_debut_prevue || notif.date_activite || ''}" ${accordReadOnly}>
            </div>
            <div class="form-group">
                <label class="form-label">${te('date_fin')}</label>
                <input type="date" class="form-control" id="exec_accord_fin" value="${notif.date_fin_prevue || notif.date_fin_effective || ''}" ${accordReadOnly}>
            </div>
        </div>
        <label class="form-label">${te('perimetre')}</label>
        <textarea class="form-control" id="exec_accord_perimetre" rows="6" ${accordReadOnlyAttr}>${esc(notif.perimetre || notif.perimetre_activite || '')}</textarea>
    </div>` : ''}`;

    const footerHtml = `
        <button class="btn btn-outline" onclick="execCloseSlider()">${te('close')}</button>
    `;

    ouvrirVolet(`${icones().chat} ${te('gerer_echange')}`, bodyHtml, footerHtml, 'third');
    // Dates de l'accord : la fin ne précède pas le début.
    datesLier({ debut: 'exec_accord_debut', fin: 'exec_accord_fin' });
    // Scroll the chat container to the latest message (WhatsApp-like behaviour)
    setTimeout(() => {
        const tl = document.getElementById('exec_exchange_timeline');
        if (tl) tl.scrollTop = tl.scrollHeight;
    }, 50);
}

export async function execSendExchangeMessage(notifId: unknown): Promise<void> {
    const msg = (document.getElementById('exec_exchange_msg') as HTMLTextAreaElement | null)?.value?.trim();
    if (!msg) return;
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/echanges`, {
            method: 'POST',
            body: JSON.stringify({ contenu: msg, type_message: 'message' })
        });
        execOpenExchangeSlider(notifId);
    } catch (e) {
        console.error('Send exchange error:', e);
    }
}

export async function execValidateAccord(notifId: unknown): Promise<void> {
    if (!datesValider()({ debut: 'exec_accord_debut', fin: 'exec_accord_fin' })) return;
    const dateDebut = (document.getElementById('exec_accord_debut') as HTMLInputElement | null)?.value || '';
    const dateFin = (document.getElementById('exec_accord_fin') as HTMLInputElement | null)?.value || '';
    const perimetre = (document.getElementById('exec_accord_perimetre') as HTMLTextAreaElement | null)?.value || '';
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/validate-accord`, {
            method: 'PUT',
            body: JSON.stringify({ date_debut_effective: dateDebut, date_fin_effective: dateFin, perimetre_valide: perimetre })
        });
        await rafraichir();
        fermerVolet();
        dessinerPage();
    } catch (e) {
        console.error('Validate accord error:', e);
    }
}

// Volet rétractable d'une ligne « Notification » (onglet Déclenchement / Envoyés).
export function execToggleEnvoiPanel(notifId: unknown, btn?: HTMLElement | null): void {
    const panel = document.getElementById('exec_envoi_panel_' + notifId);
    if (!panel) return;
    const open = panel.style.display === 'none';
    panel.style.display = open ? '' : 'none';
    if (btn) btn.classList.toggle('active', open);
    if (open) datesLier({ debut: 'exec_row_debut_' + notifId, fin: 'exec_row_fin_' + notifId });
}

// Validation de l'accord directement depuis la ligne (mêmes effets que « Valider l'Accord »).
export async function execValidateAccordRow(notifId: unknown): Promise<void> {
    if (!datesValider()({ debut: 'exec_row_debut_' + notifId, fin: 'exec_row_fin_' + notifId })) return;
    const dateDebut = (document.getElementById('exec_row_debut_' + notifId) as HTMLInputElement | null)?.value || '';
    const dateFin = (document.getElementById('exec_row_fin_' + notifId) as HTMLInputElement | null)?.value || '';
    const perimetre = (document.getElementById('exec_row_perimetre_' + notifId) as HTMLTextAreaElement | null)?.value || '';
    try {
        await api(`${execApiRacine()}/notifications/${notifId}/validate-accord`, {
            method: 'PUT',
            body: JSON.stringify({ date_debut_effective: dateDebut, date_fin_effective: dateFin, perimetre_valide: perimetre })
        });
        await rafraichir();
        dessinerPage();
    } catch (e) {
        console.error('Validate accord error:', e);
    }
}
