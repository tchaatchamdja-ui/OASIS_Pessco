// OASIS — « Exécution de la Surveillance » (SURV) : le formulaire de la
// constatation hors activités — son fil, son bandeau, ses exigences, ses
// pièces, son enregistrement et sa soumission (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, d'`exec-constatations.js`.
import {
  api, delaiCriticite, deposerPiece, dessinerPage, esc, escAttr, escAttrDe, execApiRacine, fermerVolet, icones, jour, messageDe,
  optionsCriticite, optionsTypeCas, rafraichir, sectionDe, te, toastDe, voletDe,
} from './partage';
import { etatCd, lire } from './partage-constatations';
import { EXEC_CD, EXEC_CD_ETAPES, execCdEtapeDefaut, execCdEtat, execCdOuvertes, poserCd } from './constatations-etat';
import { _execCdMotifHtml } from './constatations-commentaires';
import type { ConstaCd } from './constatations-types';

/** Un champ du formulaire, lu comme l'ancien le lisait (`el.value`). */
type Champ = HTMLInputElement | null;
const champ = (id: string): Champ => document.getElementById(id) as Champ;

// ══════════════════════════════════════
//  CONSTATATION DIRECTE — create + workflow
// ══════════════════════════════════════
// Workflow Directe: direct_brouillon → direct_soumis → direct_valide/direct_rejete
//                  → ouvert (transmitted) → PAC workflow (pac_soumis → pac_valide → soldee).
// Workflow Normal:  brouillon (created in dossier) → ouvert (when rapport transmitted)
//                  → PAC workflow.

// Open direct constatation form in edit mode (fetches fresh data by ID)
export async function execOpenConstatationDirecteFormById(fncId: unknown): Promise<void> {
    let fnc: ConstaCd | null | undefined;
    try { fnc = await api(`${execApiRacine()}/constatations/${fncId}`) as ConstaCd | null | undefined; }
    catch (e) { console.error(e); toastDe()(te('err_chargement'), 'error'); return; }
    execOpenConstatationDirecteForm(fnc);
}


// ── Helpers: Secteur/Exigences dynamic update ───────────────────────────────
export function execCdOnPrestataireChange(): void {
    const prestId = champ('cd_prestataire')?.value || '';
    const prest = (etatCd().data.prestataires || []).find(p => p.id === prestId);
    const secteurId = prest?.secteur_id || '';
    const secteur = (etatCd().data.secteurs || []).find(s => s.id === secteurId);
    const domaineId = secteur?.domaine_id || '';
    const secteurSel = champ('cd_secteur');
    if (secteurSel) secteurSel.value = secteurId;
    const domaineSel = champ('cd_domaine');
    if (domaineSel) domaineSel.value = domaineId;
    execCdUpdateExigences(secteurId);
}

export function execCdOnSecteurChange(): void {
    const secteurId = champ('cd_secteur')?.value || '';
    execCdUpdateExigences(secteurId);
}

export function execCdUpdateExigences(secteurId: unknown): void {
    const all = etatCd().data.exigences || [];
    const filtered = secteurId
        ? all.filter(e => e.secteur_id === secteurId && (e.statut || 'actif') !== 'inactif')
        : all.filter(e => (e.statut || 'actif') !== 'inactif');
    const list = document.getElementById('cd_exig_list');
    if (!list) return;
    list.innerHTML = filtered.map(e =>
        `<option value="${escAttr(e.reference)}" title="${escAttr(e.libelle)}">${esc(e.reference)} — ${esc(e.libelle)}</option>`
    ).join('');
}

export function execCdAddRef(raw: unknown): void {
    const ref = ((raw || '') as string).split(' — ')[0]!.trim();
    if (!ref) return;
    const container = document.getElementById('cd_ref_tags');
    const input = document.getElementById('cd_ref_input');
    if (!container || !input) return;
    // Deduplicate
    const existing = Array.from(container.querySelectorAll<HTMLElement>('.cd-ref-tag')).map(t => t.dataset.ref);
    if (existing.includes(ref)) return;
    const exig = (etatCd().data.exigences || []).find(e => e.reference === ref);
    const tag = document.createElement('span');
    tag.className = 'cd-ref-tag';
    tag.dataset.ref = ref;
    if (exig?.libelle) tag.title = exig.libelle;
    tag.style.cssText = 'display:inline-flex;align-items:center;gap:0.25rem;background:var(--exec-accent-bg,#e0e7ff);color:var(--exec-accent,#3b82f6);padding:0.15rem 0.45rem;border-radius:4px;font-size:0.78rem;font-weight:500;white-space:nowrap;';
    tag.innerHTML = `${esc(ref)}<button type="button" onclick="this.parentElement.remove()" style="border:none;background:none;cursor:pointer;color:inherit;padding:0 0 0 0.2rem;font-size:1rem;line-height:1;">&times;</button>`;
    container.insertBefore(tag, input);
}

export function _execCdInstantane(): void {
    document.getElementById('execSlider')?.classList.add('exec-proc-instant');
    document.getElementById('execSliderOverlay')?.classList.add('exec-proc-instant');
}

export function execCdFilHtml(statut: unknown, actionsHtml: string, consultee?: unknown): string {
    const etat = execCdEtat(statut);
    const ouvertes = execCdOuvertes(statut);
    const selectionnee = consultee || execCdEtapeDefaut(statut);
    const etapes = EXEC_CD_ETAPES.map((e) => {
        const courante = !etat.faites[e.id] && etat.courante === e.id;
        const cls = ['eval-step', 'exec-pac-step',
            etat.faites[e.id] ? 'done' : '',
            courante && ((etat.renvoye && e.id === 'preparation')
                || (etat.rejete && e.id === 'validation')) ? 'rejected' : '',
            courante && !((etat.renvoye && e.id === 'preparation')
                || (etat.rejete && e.id === 'validation')) ? 'current' : '',
            selectionnee === e.id ? 'selected' : '',
            !ouvertes[e.id] ? 'verrouillee' : '',
        ].filter(Boolean).join(' ');
        const label = te(e.cle);
        const action = ouvertes[e.id] && EXEC_CD.id ? ` onclick="execCdConsulter('${e.id}')"` : '';
        return `<button class="${cls}" type="button"${ouvertes[e.id] ? '' : ' disabled'}${action}`
            + ` title="${escAttr(label)}">${esc(label)}</button>`;
    }).join('');
    return `<div class="exec-proc-barre exec-pac-barre">
        <div class="eval-steps exec-proc-fil">${etapes}</div>
        ${actionsHtml ? `<div class="exec-proc-actions-etape">${actionsHtml}</div>` : ''}
    </div>`;
}

// Bandeau : sortie du formulaire à gauche, avant son intitulé. La croix est
// retirée par `_execCdInstallerBandeau`.
export function _execCdTitre(reference: unknown): string {
    return `<button class="btn btn-outline btn-sm exec-proc-retour" onclick="execRetourVolet()">
            ${icones().back || ''} ${te('back')}
        </button>${icones().constatations} ${te('constatation_hors_activites')}${reference ? ` — ${esc(reference)}` : ''}`;
}

export function _execCdRetirerCroix(): void {
    document.querySelector('#execSlider .exec-slider-close')?.remove();
}

export function execOpenConstatationDirecteForm(existing?: ConstaCd | null): void {
    const c: ConstaCd = existing || {};
    const prestataires = etatCd().data.prestataires || [];
    const domaines = etatCd().data.domaines || [];
    const secteurs = etatCd().data.secteurs || [];
    const today = jour();
    const defaultEmisPar = c.emis_par || (etatCd().user && etatCd().user!.nom) || '';
    const defaultDateOuverture = c.date_ouverture ? ((c.date_ouverture as { slice?: unknown }).slice ? c.date_ouverture.slice(0, 10) : c.date_ouverture) : today;

    // Resolve default secteur + domaine from prestataire
    const selectedPrest = prestataires.find(p => p.id === c.prestataire_id);
    const defaultSecteurId = c.secteur_id || selectedPrest?.secteur_id || '';
    const defSecteur = secteurs.find(s => s.id === defaultSecteurId);
    const defaultDomaineId = c.domaine_id || defSecteur?.domaine_id || '';

    // Source default: 'autre' for new, keep existing for edit
    const defaultSource = c.source && c.source !== 'source_direct' ? c.source : 'autre';

    // Initial exigences filtered by default secteur
    const allExig = etatCd().data.exigences || [];
    const initExig = defaultSecteurId
        ? allExig.filter(e => e.secteur_id === defaultSecteurId && (e.statut || 'actif') !== 'inactif')
        : allExig.filter(e => (e.statut || 'actif') !== 'inactif');
    const exigOptions = initExig.map(e =>
        `<option value="${escAttr(e.reference)}" title="${escAttr(e.libelle)}">${esc(e.reference)} — ${esc(e.libelle)}</option>`
    ).join('');

    const G = 'gap:0.6rem;'; // compact gap
    const MB = 'margin-bottom:0.5rem;'; // compact margin

    // Soumettre siège sur la ligne du fil, à l'extrême droite.
    const filActions = `<button class="btn btn-primary btn-sm" onclick="execSaveConstatationDirecte('${c.id || ''}', true)">${icones().send} ${te('soumettre')}</button>`;

    // Le fil du formulaire navigue lui aussi, dès lors que la constatation
    // existe : sans identifiant, il n'y a rien à consulter ailleurs.
    poserCd({ id: c.id || '', etape: 'preparation' });

    const body = `
    <div class="exec-proc-entete-collant">${execCdFilHtml(c.statut, filActions, 'preparation')}</div>
    <div class="exec-real">
        ${_execCdMotifHtml(c)}

        ${sectionDe()('A', 'fnc_section_identification', `
<!-- Row 1 : Prestataire ; Emis Par ; Adressé à ; Date d'ouverture -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;${G}${MB}">
            <div class="form-group" style="${MB}">
                <label>${te('provider')} *</label>
                <select class="form-select" id="cd_prestataire" onchange="execCdOnPrestataireChange()">
                    <option value="">${te('select_option')}</option>
                    ${prestataires.map(p => `<option value="${p.id}" ${c.prestataire_id===p.id?'selected':''}>${esc(p.nom)}</option>`).join('')}
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('emis_par')}</label>
                <input type="text" class="form-input" id="cd_emis_par" value="${escAttr(defaultEmisPar)}">
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('adresse_a')}</label>
                <input type="text" class="form-input" id="cd_adresse_a" value="${escAttr(c.adresse_a || '')}">
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('date_ouverture') || "Date d'ouverture"}</label>
                <input type="date" class="form-input" id="cd_date_ouverture" value="${escAttr(defaultDateOuverture)}" onchange="execCdCalcDateDue()">
            </div>
        </div>

        <!-- Row 2 : Source ; Domaine ; Secteur -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;${G}${MB}">
            <div class="form-group" style="${MB}">
                <label>${te('source')}</label>
                <select class="form-select" id="cd_source">
                    <option value="audit" ${defaultSource === 'audit' ? 'selected' : ''}>${te('source_audit')}</option>
                    <option value="inspection" ${defaultSource === 'inspection' ? 'selected' : ''}>${te('source_inspection')}</option>
                    <option value="autre" ${defaultSource === 'autre' ? 'selected' : ''}>${te('source_autre')}</option>
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('domaine')} *</label>
                <select class="form-select" id="cd_domaine">
                    <option value="">${te('select_option')}</option>
                    ${domaines.map(d => `<option value="${d.id}" ${defaultDomaineId===d.id?'selected':''}>${d.code} - ${esc(d.nom)}</option>`).join('')}
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('secteur')}</label>
                <select class="form-select" id="cd_secteur" onchange="execCdOnSecteurChange()">
                    <option value="">${te('select_option')}</option>
                    ${secteurs.map(s => `<option value="${s.id}" ${defaultSecteurId===s.id?'selected':''}>${esc(s.code || s.nom)}</option>`).join('')}
                </select>
            </div>
        </div>
        `, true, '', te('cd_aide_identification'))}

        ${sectionDe()('B', 'fnc_section_constat', `
<!-- Row 3 : Réf. Réglementaires (tag-input multi) -->
        <div class="form-group" style="${MB}">
            <label>${te('ref_reglementaires')}</label>
            <div id="cd_ref_tags" style="display:flex;flex-wrap:wrap;gap:0.3rem;align-items:center;padding:0.3rem 0.5rem;border:1px solid var(--border);border-radius:6px;background:var(--bg-card);min-height:2.2rem;cursor:text;" onclick="document.getElementById('cd_ref_input').focus()">
                ${(c.ref_reglementaires || c.exigence_ref || '').split(',').map(r => r.trim()).filter(Boolean).map(r => {
                    const exig = allExig.find(e => e.reference === r);
                    return `<span class="cd-ref-tag" data-ref="${escAttr(r)}" title="${escAttr(exig?.libelle || '')}" style="display:inline-flex;align-items:center;gap:0.25rem;background:var(--exec-accent-bg,#e0e7ff);color:var(--exec-accent,#3b82f6);padding:0.15rem 0.45rem;border-radius:4px;font-size:0.78rem;font-weight:500;white-space:nowrap;">${esc(r)}<button type="button" onclick="this.parentElement.remove()" style="border:none;background:none;cursor:pointer;color:inherit;padding:0 0 0 0.2rem;font-size:1rem;line-height:1;">&times;</button></span>`;
                }).join('')}
                <input type="text" id="cd_ref_input" list="cd_exig_list" autocomplete="off"
                    placeholder="${(c.ref_reglementaires || '') ? '' : 'Ajouter une référence…'}"
                    style="border:none;outline:none;background:transparent;flex:1;min-width:10rem;font-size:0.85rem;padding:0.1rem 0;"
                    onchange="execCdAddRef(this.value);this.value='';"
                    onkeydown="if(event.key==='Enter'){event.preventDefault();execCdAddRef(this.value);this.value='';}">
            </div>
            <datalist id="cd_exig_list">${exigOptions}</datalist>
        </div>

        <!-- Titre -->
        <div class="form-group" style="${MB}">
            <label>Titre</label>
            <input type="text" class="form-input" id="cd_titre" value="${escAttr(c.titre || '')}">
        </div>

        <!-- Description -->
        <div class="form-group" style="${MB}">
            <label>Description *</label>
            <textarea class="form-input" id="cd_description" rows="3">${esc(c.description || '')}</textarea>
        </div>
        `, true, '', te('fnc_aide_constat'))}

        ${sectionDe()('C', 'fnc_section_traitement', `
<!-- Row 4 : Criticité ; Cas ; Délai ; Date Due -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;${G}${MB}">
            <div class="form-group" style="${MB}">
                <label>${te('criticite')} *</label>
                <select class="form-select" id="cd_criticite" onchange="execApplyCriticiteDelai('cd_criticite','cd_delai','execCdCalcDateDue')">
                    ${optionsCriticite(c.criticite || c.gravite)}
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('cas')}</label>
                <select class="form-select" id="cd_cas">
                    ${optionsTypeCas(c.cas_type || c.cas, true)}
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('delai_col')}</label>
                <input type="number" class="form-input" id="cd_delai" min="1" value="${escAttrDe()(c.delai_solde || c.delai_correction || delaiCriticite(c.criticite || c.gravite) || '30')}" oninput="execCdCalcDateDue()" onchange="execCdCalcDateDue()">
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('date_due')}</label>
                <input type="date" class="form-input" id="cd_date_due" value="${escAttr(c.date_due_cloture || c.date_due || '')}" readonly style="background:var(--bg);">
            </div>
        </div>

        <!-- Recommandation -->
        <div class="form-group" style="${MB}">
            <label>${te('recommandation')}</label>
            <textarea class="form-input" id="cd_reco" rows="2">${esc(c.recommandation || '')}</textarea>
        </div>
        `, true, '', te('fnc_aide_traitement'))}

        ${sectionDe()('D', 'fnc_section_preuves', `
<!-- Preuves -->
        <div class="form-group">
            <label>${te('preuves')}</label>
            <div id="cd_preuves_list">
                ${(c.preuves_constatation || []).map(p => `
                <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.35rem;" data-path="${escAttrDe()(lire(p, 'path') || '')}">
                    ${icones().file} <span style="flex:1;">${esc(lire(p, 'filename') || p)}</span>
                    <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
                </div>`).join('')}
            </div>
            <div style="margin-top:0.5rem;padding:1.25rem;border:2px dashed var(--border);border-radius:8px;text-align:center;color:var(--text-muted);cursor:pointer;font-size:0.85rem;" onclick="document.getElementById('cd_proof_input').click()">
                ${icones().upload || '↑'} ${te('upload_zone')}
                <input type="file" id="cd_proof_input" style="display:none;" multiple onchange="execCdUploadProof(this.files)">
            </div>
        </div>
        `, true, '', te('fnc_aide_preuves'))}
    </div>`;

    // Barre inférieure : sortie, impression de la fiche, brouillon.
    const footer = `
        <button class="btn btn-outline" onclick="execCloseSlider()">${te('cancel')}</button>
        ${c.id ? `<button class="btn btn-outline" onclick="execFicheConstatPdf('${c.id}')">${icones().pdf || icones().file} ${te('imprimer_constatation')}</button>` : ''}
        <button class="btn btn-outline" onclick="execSaveConstatationDirecte('${c.id || ''}', false)">${te('sauver_brouillon')}</button>
    `;
    voletDe()(_execCdTitre(c.reference), body, footer, 'max');
    _execCdInstantane();
    _execCdRetirerCroix();
    setTimeout(() => execCdCalcDateDue(), 100);
}

// Compute date_due from date_ouverture + délai (same logic as execCalcDateDue for FNC).
export function execCdCalcDateDue(): void {
    const delai = parseInt(champ('cd_delai')?.value || '30');
    const dateOuv = champ('cd_date_ouverture')?.value;
    const out = champ('cd_date_due');
    if (!out) return;
    if (!dateOuv || isNaN(delai) || delai < 1) { out.value = ''; return; }
    const dt = new Date(dateOuv);
    if (isNaN(dt.getTime())) { out.value = ''; return; }
    dt.setDate(dt.getDate() + delai);
    out.value = dt.toISOString().slice(0, 10);
}

// Uploads proofs for the Constatation Directe form; stores returned paths on
// the preview row so the save picks them up.
export async function execCdUploadProof(files: (ArrayLike<File> & Iterable<File>) | null | undefined): Promise<void> {
    if (!files || !files.length) return;
    const list = document.getElementById('cd_preuves_list');
    for (const f of files) {
        try {
            const res = await deposerPiece(f);
            const path = (res && res.path) || '';
            const filename = (res && res.filename) || f.name;
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:0.5rem;margin-bottom:0.35rem;';
            row.dataset.path = path;
            row.innerHTML = `${icones().file} <span style="flex:1;">${esc(filename)}</span>
                <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>`;
            list!.appendChild(row);
        } catch (e) {
            console.error('Upload proof error:', e);
            toastDe()(`${f.name} : ${(e && messageDe(e)) || te('televersement_impossible')}`, 'error');
        }
    }
}

export async function execSaveConstatationDirecte(fncId: unknown, thenSubmit: unknown): Promise<void> {
    // Collect preuves from the list (items added via execCdUploadProof)
    const preuves = Array.from(document.querySelectorAll<HTMLElement>('#cd_preuves_list > div')).map(el => ({
        path: el.dataset.path || '',
        filename: (el.querySelector('span')?.textContent || '').trim()
    })).filter(p => p.filename);

    const payload = {
        prestataire_id: champ('cd_prestataire')?.value || '',
        emis_par: champ('cd_emis_par')?.value || '',
        adresse_a: champ('cd_adresse_a')?.value || '',
        date_ouverture: champ('cd_date_ouverture')?.value || '',
        source: champ('cd_source')?.value || 'direct',
        domaine_id: champ('cd_domaine')?.value || '',
        ref_reglementaires: (() => {
            const tags = Array.from(document.querySelectorAll<HTMLElement>('#cd_ref_tags .cd-ref-tag')).map(t => t.dataset.ref);
            const inp = (champ('cd_ref_input')?.value || '').split(' — ')[0]!.trim();
            if (inp && !tags.includes(inp)) tags.push(inp);
            return tags.join(', ');
        })(),
        description: champ('cd_description')?.value || '',
        criticite: champ('cd_criticite')?.value || 'mineure',
        cas_type: champ('cd_cas')?.value || '',
        titre: champ('cd_titre')?.value || '',
        delai_solde: champ('cd_delai')?.value || '30',
        date_due_cloture: champ('cd_date_due')?.value || '',
        recommandation: champ('cd_reco')?.value || '',
        preuves_constatation: preuves,
        direct: true
    };
    if (!payload.prestataire_id || !payload.domaine_id || !payload.description) {
        toastDe()(te('fill_required'), 'warning');
        return;
    }
    try {
        let savedId = fncId;
        if (fncId) {
            await api(`${execApiRacine()}/constatations/${fncId}`, { method: 'PUT', body: JSON.stringify(payload) });
        } else {
            const res = await api(`${execApiRacine()}/constatations`, { method: 'POST', body: JSON.stringify(payload) });
            savedId = (res as { id?: unknown }).id;
        }
        await rafraichir();
        if (thenSubmit && savedId) {
            // La constatation part à la validation sans désigner de validateur :
            // qui en a le droit la trouve dans sa liste.
            await execSubmitConstatationDirecteForValidation(savedId);
        } else {
            fermerVolet();
            toastDe()(te('saved'), 'success');
            dessinerPage();
        }
    } catch (e) {
        console.error('Save constatation directe error:', e);
        toastDe()(te('erreur_x', (e && messageDe(e)) || ''), 'error');
    }
}

// Soumission à la validation. Aucun validateur n'est désigné : la
// constatation entre dans la file de ceux qui ont qualité pour la prononcer.
export async function execSubmitConstatationDirecteForValidation(fncId: unknown): Promise<void> {
    try {
        await api(`${execApiRacine()}/constatations/${fncId}/direct-soumettre`, { method: 'PUT' });
        await rafraichir();
        fermerVolet();
        toastDe()(te('submitted_for_validation'), 'success');
        dessinerPage();
    } catch (e) {
        console.error('Submit constatation directe error:', e);
        toastDe()(te('erreur_x', (e && messageDe(e)) || ''), 'error');
    }
}
