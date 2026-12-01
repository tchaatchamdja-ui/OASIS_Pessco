// OASIS — « Exécution de la Surveillance » (SURV) : l'étape Validation et
// Transmission du volet d'un dossier — les versions du rapport, et le
// courriel qui le transmet au prestataire (ADR-003, 5.c — n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`.
import {
  api, badgeStatut, dateLisible, deposerPiece, documentRapport, esc, escAttr, escAttrDe, execApiRacine, icones, messageDe, ouvrirDossier, peutValider,
  rafraichir, te, toastDe,
} from './partage';
import { etat } from './activites-etapes';
import { _execIntituleRapport } from './activites-redaction';
import type { DossierActivite, PieceTransmise, PrestataireActivite, RapportActivite } from './activites-types';

/** Le fil du processus (`exec-processus.js`), une globale lexicale lue par son nom nu, sous garde `typeof`. */
declare const EXEC_PROC: { actif?: unknown; etape?: string } | null;

export function _buildStepValidation(dossier: DossierActivite, dossierId: unknown): string {
    const toutes = (dossier.rapports || []).slice().sort((a,b) => (b.version||0) - (a.version||0));
    // À la Transmission, l'historique des versions n'a plus cours : seule la
    // version validée est en jeu, c'est elle qui part au prestataire.
    const surTransmission = _execSurTransmission();
    const rapports = surTransmission
        ? toutes.filter(r => (['valide', 'transmis'] as (string | undefined)[]).includes(r.statut))
        : toutes;
    const lastRap = rapports[0];
    const courriel = surTransmission && lastRap ? _execCourrielTransmission(dossier, lastRap) : '';
    return `
    ${rapports.length === 0 ? `<p style="color:var(--text-muted);font-size:0.85rem;">${te(surTransmission ? 'aucun_rapport_valide' : 'aucun_rapport_soumis')}</p>` : `
    <div style="overflow-x:auto;">
    <table class="exec-data-table">
        <thead><tr>
            <th>${te('ref_rapport')}</th>
            <th>Version</th>
            <th>${te('titre_rapport')}</th>
            <th>${te('date_emission')}</th>
            <th>${te('statut_validation')}</th>
            <th>${te('actions')}</th>
        </tr></thead>
        <tbody>
            ${rapports.map(r => {
                const isLast = lastRap && r.id === lastRap.id;
                const hasComments = r.commentaires_apercu && r.commentaires_apercu.trim();
                return `<tr>
                <td><strong>${esc(r.reference || '')}</strong></td>
                <td>v${r.version || 1}</td>
                <td>${esc(r.titre || '')}</td>
                <td>${dateLisible(r.date_creation)}</td>
                <td>${badgeStatut(r.statut)}</td>
                <td><div class="exec-cellule-boutons serre plie">
                    <button class="btn btn-sm btn-outline" onclick="execPreviewRapport('${r.id}')">
                        ${icones().eye} ${te('apercu')}
                    </button>
                    ${isLast && r.statut === 'soumis' && peutValider() ? `
                    <button class="btn btn-sm btn-outline" style="color:#d97706;border-color:#d97706;" onclick="execReturnDossier('${dossierId}')">
                        ${icones().back} Renvoyer
                    </button>` : ''}
                </div></td>
            </tr>
            ${hasComments ? `<tr>
                <td colspan="6" style="padding:0;">
                    <details style="padding:0.5rem 1rem;background:var(--bg);border-radius:4px;margin:0.25rem 0;">
                        <summary style="cursor:pointer;font-size:0.83rem;font-weight:600;color:var(--text-muted);">
                            ${icones().clipboard} Commentaires sur le rapport (v${r.version || 1})
                        </summary>
                        <div style="white-space:pre-wrap;font-size:0.83rem;margin-top:0.5rem;padding:0.5rem;background:var(--surface);border-radius:4px;border:1px solid var(--border);">${esc(r.commentaires_apercu)}</div>
                    </details>
                </td>
            </tr>` : ''}`;}).join('')}
        </tbody>
    </table>
    </div>`}
    ${courriel}`;
}

// ── Transmission par courriel ────────────────────────────────────
// Consulte-t-on l'étape Transmission ? Le formulaire Dossier ne connaît que
// « Validation » : c'est le fil du processus qui distingue les deux.
export function _execSurTransmission(): boolean {
    return typeof EXEC_PROC !== 'undefined' && !!EXEC_PROC && !!EXEC_PROC.actif
        && EXEC_PROC.etape === 'transmission';
}

// Adresse du destinataire : celle retenue à la notification, sinon celle du
// point focal du prestataire.
export function _execAdressePrestataire(dossier: DossierActivite): string {
    const prest: PrestataireActivite = (etat().data.prestataires || [])
        .find(p => p.id === dossier.prestataire_id) || {};
    return dossier.notif_interlocuteur_email || dossier.interlocuteur_email
        || prest.email_point_focal || prest.email_prestataire || '';
}

export function _execCourrielTransmission(dossier: DossierActivite, rapport: RapportActivite): string {
    const dejaTransmis = rapport.statut === 'transmis';
    const intitule = _execIntituleRapport(dossier, 'RAPPORT DE SURVEILLANCE');
    const objet = `${intitule} ${rapport.reference || ''} — ${dossier.prestataire_nom || ''}`.trim();
    const message = [
        `${dossier.notif_interlocuteur_nom ? `${dossier.notif_interlocuteur_nom},` : 'Madame, Monsieur,'}`,
        '',
        `Le rapport ${rapport.reference || ''} relatif à l'activité de surveillance `
            + `« ${dossier.objet_activite || dossier.notification_objet || ''} » est mis à votre `
            + 'disposition dans OASIS. Les liens de téléchargement figurent au bas de ce message.',
        '',
        'Les constatations qu\'il porte appellent, le cas échéant, un plan d\'actions correctives '
            + 'à soumettre dans les délais indiqués.',
        '',
        'Nous vous prions d\'agréer nos salutations distinguées.',
    ].join('\n');
    const ro = dejaTransmis ? ' readonly' : '';

    return `
    <div class="exec-courriel" id="exec_courriel_transmission">
        <div class="exec-courriel-entete">
            <span>${icones().send}</span>
            <h4>${te('transmission_rapport')}</h4>
            ${dejaTransmis ? `<span class="exec-courriel-etat">Transmis le ${dateLisible(rapport.date_transmission)}${
                rapport.transmis_a ? ` à ${esc(rapport.transmis_a)}` : ''}</span>` : ''}
        </div>
        <div class="form-group">
            <label>Destinataire</label>
            <input type="text" class="form-input" id="courriel_destinataire"
                   value="${escAttrDe()(dejaTransmis ? (rapport.transmis_a || '') : _execAdressePrestataire(dossier))}"
                   placeholder="${te('ex_adresse_prestataire')}"${ro}>
        </div>
        <div class="exec-courriel-copies">
            <div class="form-group">
                <label>Copie (Cc)</label>
                <input type="text" class="form-input" id="courriel_copie" placeholder="${te('adresses_virgules')}"${ro}>
            </div>
            <div class="form-group">
                <label>${te('copie_cachee')}</label>
                <input type="text" class="form-input" id="courriel_copie_cachee" placeholder="${te('adresses_virgules')}"${ro}>
            </div>
        </div>
        <div class="form-group">
            <label>${te('objet')}</label>
            <input type="text" class="form-input" id="courriel_objet" value="${escAttr(objet)}"${ro}>
        </div>
        <div class="form-group">
            <label>Message</label>
            <textarea class="form-input" id="courriel_message" rows="8" style="resize:vertical;"${ro}>${esc(message)}</textarea>
        </div>
        <div class="form-group">
            <label>Documents transmis</label>
            <p class="exec-courriel-note">Le message ne porte aucune pièce jointe : il annonce des liens
               de téléchargement, que le prestataire suit depuis son compte OASIS.</p>
            <div id="courriel_pieces">
                <div class="exec-piece exec-piece-rapport">
                    <span class="exec-piece-icone">${icones().file}</span>
                    ${_execPieceLien((rapport.document || ({} as { path?: string })).path, `${rapport.reference || 'rapport'}.pdf`,
                        `execDownloadRapport('${rapport.id}', false)`)}
                    <span class="exec-piece-mention">${te('rapport_joint_office')}</span>
                </div>
                ${(dejaTransmis ? (rapport.pieces_transmises || []) : []).map(f => `
                <div class="exec-piece">
                    <span class="exec-piece-icone">${icones().file}</span>
                    ${_execPieceLien(f.path, f.intitule || f.filename || '')}
                    <span class="exec-piece-mention">${esc(f.filename || '')}</span>
                </div>`).join('')}
            </div>
            ${dejaTransmis ? '' : `
            <button class="btn btn-sm btn-outline" onclick="this.nextElementSibling.click()" style="margin-top:0.5rem;">
                ${icones().upload} Ajouter un fichier
            </button>
            <input type="file" style="display:none;" multiple onchange="execCourrielAjouterFichiers(this)">`}
        </div>
        <div class="exec-courriel-pied">
            ${dejaTransmis ? '' : `
            <button class="btn btn-primary btn-sm" id="courriel_envoyer"
                    onclick="execTransmettreRapport('${rapport.id}')">
                ${icones().send} Envoyer
            </button>`}
        </div>
    </div>`;
}

// Chaque document listé s'ouvre d'un clic, sous son intitulé. Tant que le
// rapport n'est pas parti, son document n'existe pas encore sur le serveur :
// c'est l'aperçu qui en tient lieu.
export function _execPieceLien(chemin: string | undefined, intitule: string, repli?: string): string {
    const nom = esc(intitule || '');
    if (chemin) {
        // La session suffit à autoriser la lecture : rien à porter dans l'URL.
        const url = `${chemin}${chemin.includes('?') ? '&' : '?'}nom=${encodeURIComponent(intitule || '')}`;
        return `<a class="exec-piece-nom" href="${escAttr(url)}" target="_blank" rel="noopener"
                   title="Ouvrir ${nom}">${nom}</a>`;
    }
    if (repli) {
        return `<a class="exec-piece-nom" href="#" onclick="event.preventDefault();${escAttr(repli)}"
                   title="${te('apercu_rapport')}">${nom}</a>`;
    }
    return `<span class="exec-piece-nom">${nom}</span>`;
}

// Pièces complémentaires à transmettre : le fichier est déposé dès sa
// sélection ; l'intitulé, modifiable, est ce que le prestataire lira.
export async function execCourrielAjouterFichiers(input: HTMLInputElement): Promise<void> {
    const conteneur = document.getElementById('courriel_pieces');
    if (!conteneur || !input.files || !input.files.length) return;
    for (const fichier of [...input.files]) {
        try {
            const data = await deposerPiece(fichier);
            const ligne = document.createElement('div');
            ligne.className = 'exec-piece';
            ligne.dataset.path = data.path;
            ligne.dataset.filename = data.filename;
            ligne.innerHTML = `
                <span class="exec-piece-icone">${icones().file}</span>
                <input type="text" class="form-input exec-piece-intitule" value="${escAttr(data.filename)}"
                       placeholder="${te('intitule_document')}">
                <a class="exec-piece-ouvrir" href="${escAttr(data.path)}" target="_blank" rel="noopener"
                   title="${te('ouvrir_document')}">${icones().eye || 'Ouvrir'}</a>
                <span class="exec-piece-mention">${esc(_execTaille(data.size))}</span>
                <button class="btn btn-sm btn-ghost exec-piece-retirer" title="Retirer"
                        onclick="this.closest('.exec-piece').remove()">${icones().x}</button>`;
            conteneur.appendChild(ligne);
        } catch (e) {
            console.error('Téléversement :', e);
            toastDe()(`${fichier.name} : ${(e && messageDe(e)) || te('televersement_impossible')}`, 'error');
        }
    }
    input.value = '';
}

export function _execTaille(octets: unknown): string {
    const n = Number(octets) || 0;
    if (n < 1024) return `${n} o`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} Ko`;
    return `${(n / (1024 * 1024)).toFixed(1)} Mo`;
}

export function _execCourrielFichiers(): PieceTransmise[] {
    return [...document.querySelectorAll<HTMLElement>('#courriel_pieces .exec-piece[data-path]')].map(l => ({
        path: l.dataset.path,
        filename: l.dataset.filename || '',
        intitule: (l.querySelector<HTMLInputElement>('.exec-piece-intitule') || ({} as { value?: string })).value || l.dataset.filename || '',
    }));
}

export async function execTransmettreRapport(rapportId: unknown): Promise<void> {
    const val = (id: string): string => ((document.getElementById(id) as HTMLInputElement | null) || ({} as { value?: string })).value || '';
    const destinataire = val('courriel_destinataire').trim();
    if (!destinataire) { toastDe()(te('indiquez_destinataire'), 'error'); return; }
    const bouton = document.getElementById('courriel_envoyer') as HTMLButtonElement | null;
    if (bouton) { bouton.disabled = true; bouton.textContent = 'Envoi…'; }
    try {
        // Le document déposé est celui que l'aperçu produit : une seule source.
        const html = await documentRapport(rapportId, false, true);
        if (!html) throw new Error('Rapport indisponible');
        const rapport = ((etat().selectedDossier || ({} as DossierActivite)).rapports || [])
            .find(r => r.id === rapportId) || ({} as RapportActivite);
        const remise = await api(`${execApiRacine()}/rapports/${rapportId}/transmettre`, {
            method: 'POST',
            body: JSON.stringify({
                destinataire,
                copie: val('courriel_copie'),
                copie_cachee: val('courriel_copie_cachee'),
                objet: val('courriel_objet'),
                message: val('courriel_message'),
                // Le serveur rend cette mise en page en PDF : il lui faut le
                // document tel quel, non enveloppé pour Word.
                piece: { nom: `${rapport.reference || 'rapport'}.pdf`, contenu: html },
                fichiers: _execCourrielFichiers(),
            }),
        }) as { envoye?: unknown } | null;
        // Sans serveur de messagerie configuré, la remise est acquise mais
        // aucun message n'est parti : il faut le dire.
        toastDe()(remise && remise.envoye === false
            ? te('transmis_sans_courriel')
            : 'Rapport transmis au prestataire', remise && remise.envoye === false ? 'warning' : 'success');
        // Le fil d'avancement lit son propre exemplaire du dossier : sans
        // rechargement, l'étape resterait « à traiter » après l'envoi.
        if (_execSurTransmission() && typeof window.execProcRecharger === 'function') {
            await window.execProcRecharger('transmission');
            return;
        }
        await rafraichir();
        const d = etat().selectedDossier;
        if (d) ouvrirDossier(d.id);
    } catch (e) {
        console.error('Transmission rapport :', e);
        toastDe()((e && messageDe(e)) || te('err_transmission'), 'error');
        if (bouton) { bouton.disabled = false; bouton.innerHTML = `${icones().send} Envoyer`; }
    }
}
