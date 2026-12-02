// OASIS — « Exécution de la Surveillance » (SURV) : le volet de la
// constatation hors activités — la lecture étape par étape, la validation et
// la transmission au prestataire (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, d'`exec-constatations.js`.
import {
  api, dateLisible, dessinerPage, esc, escAttr, estAdmin, execApiRacine, icones, messageDe, peutValider, prendreRetour,
  rafraichir, sectionDe, te, toastDe, voletDe,
} from './partage';
import { apiDe, courrielFichiers, docHtmlDe, etatCd, ficheConstatCorps, lire, pieceLien } from './partage-constatations';
import {
  EXEC_CD, EXEC_CD_COM, _execCdHistoriqueHtml, _execCdTransmise, execCdEtapeDefaut, execCdOuvertes, execCdVersionCourante, poserCd, poserCdCom,
} from './constatations-etat';
import { _execCdMotifHtml, execCdCommentairesHtml, execCdPeutCommenter } from './constatations-commentaires';
import { _execCdInstantane, _execCdRetirerCroix, _execCdTitre, execCdFilHtml } from './constatations-formulaire';
import type { ConstaCd, PrestataireCd } from './constatations-types';

// Posée sur `window` par l'ancien comme fonction anonyme : déclarée ici, elle
// porte son nom.
export function execCdConsulter(etape: unknown): void {
    if (!EXEC_CD.id) return;
    execOpenConstatationDirecteSlider(EXEC_CD.id, etape);
}

export async function execOpenConstatationDirecteSlider(fncId: unknown, etapeVoulue?: unknown): Promise<void> {
    let fnc: ConstaCd | null | undefined;
    try { fnc = await api(`${execApiRacine()}/constatations/${fncId}`) as ConstaCd | null | undefined; }
    catch (e) { console.error(e); return; }
    if (!fnc) return;
    const f = fnc;
    prendreRetour('cd:' + fncId);
    etatCd().voletRejouer = () => execOpenConstatationDirecteSlider(fncId, etapeVoulue);
    const me = (etatCd().user || {}).id || '';
    const isCreator = f.created_by === me;
    // Aucun validateur n'est désigné à la soumission : la qualité pour
    // valider suffit.
    const isValidateur = peutValider() || estAdmin();
    const st = f.statut || '';
    const prestataires = etatCd().data.prestataires || [];
    const prestataire = prestataires.find(p => p.id === f.prestataire_id);
    const domaines = etatCd().data.domaines || [];
    const dom = domaines.find(d => d.id === f.domaine_id);

    const secteurs = etatCd().data.secteurs || [];
    const secteur = secteurs.find(s => s.id === f.secteur_id);
    const allExig = etatCd().data.exigences || [];
    const refList = (f.ref_reglementaires || f.exigence_ref || '').split(',').map(r => r.trim()).filter(Boolean);
    const G = 'gap:0.6rem;'; const MB = 'margin-bottom:0.75rem;';
    const roField = (label: string, val: unknown): string => `
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${label}</label>
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;font-size:0.85rem;min-height:2rem;white-space:pre-wrap;">${val || '<span style="color:var(--text-muted);font-style:italic;">—</span>'}</div>
        </div>`;

    const sourceLabels: Record<string, string> = { audit: 'Audit', inspection: 'Inspection', autre: 'Autre' };

    // Jamais lu, gardé de l'ancien.
    const transmise = _execCdTransmise(st);
    poserCd({ id: f.id, etape: '' });
    // L'étape demandée doit être atteinte ; sinon on retombe sur l'étape en cours.
    const ouvertes = execCdOuvertes(st);
    const etape = ouvertes[String(etapeVoulue)] ? etapeVoulue : execCdEtapeDefaut(st);
    EXEC_CD.etape = etape;

    // Renvoyer, Rejeter puis Valider : les décisions de l'étape se prennent sur
    // la ligne du fil, dans l'ordre où elles s'envisagent.
    const filActions = (etape === 'validation' && isValidateur && st === 'direct_soumis')
        ? `<button class="btn btn-sm btn-outline exec-cd-renvoyer" onclick="execRenvoyerConstatationModal('${f.id}')">${icones().back || ''} Renvoyer</button>`
        + `<button class="btn btn-sm btn-outline exec-cd-rejeter" onclick="execRejeterConstatationModal('${f.id}')">${icones().x} Rejeter</button>`
        + `<button class="btn btn-primary btn-sm" onclick="execValidateConstatationDirecte('${f.id}')">${icones().check} ${te('valider')}</button>`
        : '';

    // La Transmission ne rejoue pas le formulaire validé : elle ne porte que
    // le courriel de remise.
    const fiche = etape !== 'transmission';

    // Le panneau de commentaires accompagne l'étape de validation : à gauche
    // ce qui est soumis, à droite les observations du valideur.
    const avecCommentaires = etape === 'validation';
    if (EXEC_CD_COM.id !== f.id) {
        poserCdCom({ id: f.id, saisie: [], replie: false, versionsOuvertes: {} });
    }
    const ouverteCom = execCdVersionCourante(f);
    EXEC_CD_COM.saisie = ouverteCom ? (ouverteCom.entrees || []).map((x) => ({ ...x })) : [];

    const body = `
    <div class="exec-proc-entete-collant">${execCdFilHtml(st, filActions, etape)}</div>
    <div class="${avecCommentaires ? 'exec-cd-validation' : ''}">
    <div class="exec-real${avecCommentaires ? ' exec-cd-validation-corps' : ''}">
        ${_execCdMotifHtml(f)}
        ${etape === 'validation' ? _execCdHistoriqueHtml(f) : ''}

        ${!fiche ? '' : `
        ${sectionDe()('A', 'fnc_section_identification', `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;${G}${MB}">
            ${roField(te('reference'), f.reference)}
            ${roField(te('provider'), prestataire ? prestataire.nom : f.prestataire_id)}
            ${roField(te('emis_par'), f.emis_par)}
            ${roField(te('adresse_a'), f.adresse_a)}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;${G}${MB}">
            ${roField(te('date_ouverture') || "Date d'ouverture", f.date_ouverture ? f.date_ouverture.slice(0,10) : '')}
            ${roField(te('source'), sourceLabels[String(f.source)] || f.source)}
            ${roField(te('domaine'), dom ? (dom.code + ' — ' + dom.nom) : f.domaine_id)}
            ${roField('Secteur', secteur ? (secteur.code || secteur.nom) : f.secteur_id)}
        </div>
        `, true, '', te('cd_aide_identification'))}

        ${sectionDe()('B', 'fnc_section_constat', `
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${te('ref_reglementaires')}</label>
            <div style="display:flex;flex-wrap:wrap;gap:0.3rem;padding:0.3rem 0.5rem;border:1px solid var(--border);border-radius:6px;background:var(--bg);min-height:2rem;">
                ${refList.length ? refList.map(r => {
                    const exig = allExig.find(e => e.reference === r);
                    return `<span title="${escAttr(exig?.libelle || '')}" style="display:inline-flex;align-items:center;background:var(--exec-accent-bg,#e0e7ff);color:var(--exec-accent,#3b82f6);padding:0.15rem 0.45rem;border-radius:4px;font-size:0.78rem;font-weight:500;">${esc(r)}</span>`;
                }).join('') : '<span style="color:var(--text-muted);font-style:italic;font-size:0.85rem;">—</span>'}
            </div>
        </div>
        ${roField('Titre', f.titre)}
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">Description</label>
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;font-size:0.85rem;min-height:3rem;white-space:pre-wrap;">${f.description ? esc(f.description) : '<span style="color:var(--text-muted);font-style:italic;">—</span>'}</div>
        </div>
        `, true, '', te('fnc_aide_constat'))}

        ${sectionDe()('C', 'fnc_section_traitement', `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;${G}${MB}">
            ${roField(te('criticite'), f.criticite)}
            ${roField(te('cas'), f.cas_type || f.cas)}
            ${roField('Délai', f.delai_solde ? f.delai_solde + ' jours' : '')}
            ${roField(te('date_due'), f.date_due_cloture ? f.date_due_cloture.slice(0,10) : '')}
        </div>
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${te('recommandation')}</label>
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;font-size:0.85rem;min-height:2.5rem;white-space:pre-wrap;">${f.recommandation ? esc(f.recommandation) : '<span style="color:var(--text-muted);font-style:italic;">—</span>'}</div>
        </div>
        `, true, '', te('fnc_aide_traitement'))}

        ${sectionDe()('D', 'fnc_section_preuves', `
        <div class="form-group">
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;">
                ${(f.preuves_constatation || []).length
                    ? (f.preuves_constatation || []).map(p => `<div style="display:flex;align-items:center;gap:0.4rem;padding:0.2rem 0;">${icones().file || ''} ${pieceLien(lire(p, 'path') as string | undefined, (lire(p, 'filename') || p) as string)}</div>`).join('')
                    : '<span style="color:var(--text-muted);font-style:italic;font-size:0.85rem;">—</span>'}
            </div>
        </div>
        `, true, String((f.preuves_constatation || []).length || ''), te('fnc_aide_preuves'))}
        `}

        ${etape === 'transmission' ? _execCourrielConstatation(f, prestataire) : ''}
    </div>
    ${avecCommentaires ? `<div id="execCdCommentaires" class="exec-cd-commentaires">${
        execCdCommentairesHtml(f, execCdPeutCommenter(f))}</div>` : ''}
    </div>`;

    // Barre inférieure : sortie, impression, puis les actions de l'étape.
    let footer = `<button class="btn btn-outline" onclick="execCloseSlider()">${te('cancel')}</button>`;
    footer += `<button class="btn btn-outline" onclick="execFicheConstatPdf('${f.id}')">${icones().pdf || icones().file} ${te('imprimer_constatation')}</button>`;
    if (etape === 'preparation' && isCreator && ['direct_brouillon', 'direct_renvoye'].includes(st)) {
        footer += `<button class="btn btn-primary" onclick="execCloseSlider();execOpenConstatationDirecteForm(${JSON.stringify(f).replace(/"/g,'&quot;')})">${te('edit')}</button>`;
    }

    voletDe()(_execCdTitre(f.reference), body, footer, 'max');
    _execCdInstantane();
    _execCdRetirerCroix();
}

// ── Transmission d'une constatation hors activités de supervision ──
// Même remise que pour un rapport d'activité : le courriel ne porte que des
// liens, la fiche de constat et les pièces restent dans OASIS.
export function _execCourrielConstatation(fnc: ConstaCd, prestataire: PrestataireCd | null | undefined): string {
    const transmise = _execCdTransmise(fnc.statut);
    const nomPrest = (prestataire || {}).nom || fnc.prestataire_nom || '';
    const adresse = transmise ? (fnc.transmis_a || '')
        : ((prestataire || {}).email_point_focal || (prestataire || {}).email_prestataire || '');
    const objet = `${te('fiche_constat')} ${fnc.reference || ''} — ${nomPrest}`.trim();
    const message = [
        'Madame, Monsieur,',
        '',
        `La constatation ${fnc.reference || ''} est mise à votre disposition dans OASIS. `
            + 'Les liens de téléchargement figurent au bas de ce message.',
        '',
        'Elle appelle un plan d\'actions correctives, à soumettre dans le délai indiqué '
            + `(${esc(fnc.delai_solde || '—')} jours à compter de la date d'ouverture).`,
        '',
        'Nous vous prions d\'agréer nos salutations distinguées.',
    ].join('\n');
    const ro = transmise ? ' readonly' : '';

    return `
    <div class="exec-courriel" id="exec_courriel_transmission">
        <div class="exec-courriel-entete">
            <span>${icones().send}</span>
            <h4>${te('transmission_constatation')}</h4>
            ${transmise ? `<span class="exec-courriel-etat">Transmise le ${dateLisible(fnc.date_transmission || fnc.date_ouverture)}${
                fnc.transmis_a ? ` à ${esc(fnc.transmis_a)}` : ''}</span>` : ''}
        </div>
        <div class="form-group">
            <label>Destinataire</label>
            <input type="text" class="form-input" id="courriel_destinataire" value="${escAttr(adresse)}"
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
                    ${pieceLien((fnc.document || {}).path, `${fnc.reference || 'constatation'}.pdf`,
                        `execFicheConstatPdf('${fnc.id}')`)}
                    <span class="exec-piece-mention">${te('fiche_constat')} — jointe d'office</span>
                </div>
                ${(transmise ? (fnc.pieces_transmises || []) : []).map(f => `
                <div class="exec-piece">
                    <span class="exec-piece-icone">${icones().file}</span>
                    ${pieceLien(f.path, f.intitule || f.filename || '')}
                    <span class="exec-piece-mention">${esc(f.filename || '')}</span>
                </div>`).join('')}
            </div>
            ${transmise ? '' : `
            <button class="btn btn-sm btn-outline" onclick="this.nextElementSibling.click()" style="margin-top:0.5rem;">
                ${icones().upload} Ajouter un fichier
            </button>
            <input type="file" style="display:none;" multiple onchange="execCourrielAjouterFichiers(this)">`}
        </div>
        <div class="exec-courriel-pied">
            ${transmise ? '' : `
            <button class="btn btn-primary btn-sm" id="courriel_envoyer"
                    onclick="execTransmettreConstatation('${fnc.id}')">
                ${icones().send} Envoyer
            </button>`}
        </div>
    </div>`;
}

export async function execTransmettreConstatation(fncId: unknown): Promise<void> {
    const val = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';
    const destinataire = val('courriel_destinataire').trim();
    if (!destinataire) { toastDe()(te('indiquez_destinataire'), 'error'); return; }
    const bouton = document.getElementById('courriel_envoyer') as HTMLButtonElement | null;
    if (bouton) { bouton.disabled = true; bouton.textContent = 'Envoi…'; }
    try {
        const fnc: ConstaCd = (etatCd().data.constatations || []).find(c => c.id === fncId) || {};
        // Le document remis est la fiche de constat, telle qu'elle s'imprime.
        const html = docHtmlDe()(`${te('fiche_constat')} — ${fnc.reference || ''}`,
            ficheConstatCorps(fnc, {}));
        const remise = await apiDe()(`${execApiRacine()}/constatations/${fncId}/transmettre`, {
            method: 'POST',
            body: JSON.stringify({
                destinataire,
                copie: val('courriel_copie'),
                copie_cachee: val('courriel_copie_cachee'),
                objet: val('courriel_objet'),
                message: val('courriel_message'),
                piece: { nom: `${fnc.reference || 'constatation'}.pdf`, contenu: html },
                fichiers: courrielFichiers(),
            }),
        }) as { envoye?: unknown } | null | undefined;
        toastDe()(remise && remise.envoye === false
            ? te('transmis_sans_courriel')
            : 'Constatation transmise au prestataire', remise && remise.envoye === false ? 'warning' : 'success');
        await rafraichir();
        execOpenConstatationDirecteSlider(fncId);
    } catch (e) {
        console.error('Transmission constatation :', e);
        toastDe()((e && messageDe(e)) || te('err_transmission'), 'error');
        if (bouton) { bouton.disabled = false; bouton.innerHTML = `${icones().send} Envoyer`; }
    }
}

export async function execValidateConstatationDirecte(fncId: unknown): Promise<void> {
    try {
        await api(`${execApiRacine()}/constatations/${fncId}/direct-valider`, { method: 'PUT' });
        await rafraichir();
        toastDe()(te('validated'), 'success');
        dessinerPage();
        // La décision prise, le formulaire se rouvre sur l'étape suivante.
        execOpenConstatationDirecteSlider(fncId, 'transmission');
    } catch (e) {
        console.error('Validate error:', e);
        toastDe()(te('erreur_x', (e && messageDe(e)) || ''), 'error');
    }
}
