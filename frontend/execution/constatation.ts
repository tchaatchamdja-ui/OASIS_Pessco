// OASIS — « Exécution de la Surveillance » (SURV) : le formulaire de
// constatation — son tiroir, ses exigences, ses preuves, son enregistrement —
// et sa lecture (ADR-003, 5.c — n° 5.f.159).
//
// Portage, à la lettre, du milieu de `exec-dossier-actions.js` ; les gestes sur
// le dossier, qui l'encadraient, vivent dans `dossier-actions.ts`.
//
// Deux noms du premier niveau **sortent de la portée commune** :
// `_fncProofPendingName` (un `let`, jamais lu) et `EXEC_LIBELLE_CHAMP_OPPOSABLE`
// (un `const`). Globales lexicales des scripts classiques, un autre fichier
// aurait pu les lire par leur nom ; aucun ne le fait (mesuré). Ils deviennent
// locaux à ce module.
import {
  annonceSocle, api, badgeStatut, clesDePortee, delaiCriticite, deposerPiece, esc, escAttr,
  execApiRacine, execEtat, fondreVolet, icones, jour, lienPiece, messageDe, optionsCriticite,
  optionsTypeCas, ouvrirDossier, rafraichir, sectionFormulaire, te, toast,
} from './partage';
import type { ConstatationExec, Exigence } from './partage';

/** Une valeur de champ, lue comme l'ancien la lisait (`el.value`). */
type Champ = HTMLInputElement | null;

/** Un champ d'une valeur qui peut être un objet ou une chaîne : lu sans garde, comme l'ancien. */
const lire = (p: unknown, cle: string): unknown => (p as Record<string, unknown>)[cle];

// ── Le secteur et ses exigences ──
export function execFncOnSecteurChange(): void {
  const secteurId = (document.getElementById('fnc_secteur') as Champ)?.value || '';
  execFncUpdateExigences(secteurId);
}

// Les exigences d'un secteur — la liste proposée à l'inspecteur pour nommer ce
// qu'il oppose. La règle vit ici une seule fois, et compare par les clés de
// portée (identifiant ou code) : comparer l'identifiant choisi au code de
// l'exigence ne pouvait jamais correspondre. Sur le référentiel servi
// aujourd'hui, les deux exigences nomment des secteurs qui n'existent plus
// parmi les huit : la liste reste vide pour une raison de données (mesuré le
// 12 novembre 2026).
export function _execExigencesDuSecteur(secteurId: unknown): Exigence[] {
  const all = execEtat().data.exigences || [];
  const actives = all.filter((e) => (e.statut || 'actif') !== 'inactif');
  if (!secteurId) return actives;
  const cles = clesDePortee([secteurId], execEtat().data.secteurs);
  return actives.filter((e) => cles.has(String(e.secteur_id)));
}

export function execFncUpdateExigences(secteurId: unknown): void {
  const filtered = _execExigencesDuSecteur(secteurId);
  const list = document.getElementById('fnc_exig_list');
  if (!list) return;
  list.innerHTML = filtered.map((e) =>
    `<option value="${escAttr(e.reference)}" title="${escAttr(e.libelle)}">${esc(e.reference)} — ${esc(e.libelle)}</option>`,
  ).join('');
}

export function execFncAddRef(raw: unknown): void {
  const ref = (((raw || '') as string).split(' — ')[0] ?? '').trim();
  if (!ref) return;
  const container = document.getElementById('fnc_ref_tags');
  const input = document.getElementById('fnc_ref_input');
  if (!container || !input) return;
  const existing = Array.from(container.querySelectorAll<HTMLElement>('.fnc-ref-tag')).map((t) => t.dataset.ref);
  if (existing.includes(ref)) return;
  const exig = (execEtat().data.exigences || []).find((e) => e.reference === ref);
  const tag = document.createElement('span');
  tag.className = 'fnc-ref-tag';
  tag.dataset.ref = ref;
  if (exig?.libelle) tag.title = exig.libelle;
  tag.style.cssText = 'display:inline-flex;align-items:center;gap:0.25rem;background:var(--exec-accent-bg,#e0e7ff);color:var(--exec-accent,#3b82f6);padding:0.15rem 0.45rem;border-radius:4px;font-size:0.78rem;font-weight:500;white-space:nowrap;';
  tag.innerHTML = `${esc(ref)}<button type="button" onclick="this.parentElement.remove()" style="border:none;background:none;cursor:pointer;color:inherit;padding:0 0 0 0.2rem;font-size:1rem;line-height:1;">&times;</button>`;
  container.insertBefore(tag, input);
}

// ── Le tiroir du formulaire ──
// Volet à part, superposé au rapport : l'écran d'où l'on vient reste affiché
// derrière, à gauche. Bandeau propre, liseré rouge, pied dédié.
export function _execFncTiroirAfficher(dossierId: unknown, bodyHtml: string, footerHtml: string, reference: unknown): void {
  document.getElementById('execFncTiroir')?.remove();
  const tiroir = document.createElement('div');
  tiroir.id = 'execFncTiroir';
  tiroir.className = 'exec-fnc-tiroir';
  tiroir.innerHTML = `
        <div class="exec-fnc-tiroir-tete">
            <button class="btn btn-outline btn-sm exec-proc-retour" onclick="execFermerFncTiroir()">
                ${icones().back || ''} ${te('retour_rapport')}
            </button>
            <span class="exec-fnc-tiroir-titre">${icones().constatations} ${te('constatation')}</span>
            ${reference ? `<span class="exec-form-titre-ref">${esc(reference)}</span>` : ''}
        </div>
        <div class="exec-fnc-tiroir-corps">${bodyHtml}</div>
        ${footerHtml ? `<div class="exec-slider-footer exec-fnc-tiroir-pied">${footerHtml}</div>` : ''}`;
  document.body.appendChild(tiroir);
  // Le tiroir commence sous la ligne de séparation du fil d'avancement. Ce fil
  // défile avec le corps du volet : s'il est remonté hors de vue, on se rabat
  // sur le bandeau, qui ne bouge pas.
  const hote = document.getElementById('execSlider');
  const bandeau = hote && hote.querySelector('.exec-slider-header');
  const fil = hote && hote.querySelector('.exec-proc-barre');
  const plancher = bandeau ? Math.round(bandeau.getBoundingClientRect().bottom)
    : (hote ? Math.round(hote.getBoundingClientRect().top) : 0);
  let haut = plancher;
  if (fil) {
    const basFil = Math.round(fil.getBoundingClientRect().bottom);
    // Entre le bandeau et le tiers haut de l'écran : au-delà, le fil a défilé
    // et ne sert plus de repère.
    if (basFil > plancher && basFil < window.innerHeight / 3) haut = basFil;
  }
  tiroir.style.top = `${haut}px`;
  requestAnimationFrame(() => tiroir.classList.add('ouvert'));
}

export function execFermerFncTiroir(): void {
  const tiroir = document.getElementById('execFncTiroir');
  if (!tiroir) return;
  tiroir.classList.remove('ouvert');
  setTimeout(() => tiroir.remove(), 250);
}

export function execOpenFNCForm(dossierId: unknown, existingFnc?: ConstatationExec | null): void {
  const fnc: ConstatationExec = existingFnc || {};
  const domaines = execEtat().data.domaines || [];
  const secteurs = execEtat().data.secteurs || [];
  const allExig = execEtat().data.exigences || [];

  // Le contexte du dossier, pour pré-remplir.
  const dossier = execEtat().selectedDossier || {};
  const relNotif = (execEtat().data.notifications || []).find((n) => n.id === dossier.notification_id) || {};
  let actDateFin = '', actDateDebut = relNotif.date_debut_effective || '';
  if (dossier.activite_id || relNotif.activite_id) {
    const aId = dossier.activite_id || relNotif.activite_id;
    for (const p of (execEtat().data.plansValides || [])) {
      const act = (p.activites || []).find((a) => a.id === aId);
      if (act) { actDateFin = act.date_fin || ''; actDateDebut = actDateDebut || act.date_debut || ''; break; }
    }
  }

  // Organisme → secteur → domaine.
  const prestataires = execEtat().data.prestataires || [];
  const prestId = dossier.prestataire_id || relNotif.prestataire_id || '';
  const prest = prestataires.find((p) => p.id === prestId);
  const defaultSecteurId = fnc.secteur_id || prest?.secteur_id || '';
  const defSecteur = secteurs.find((s) => s.id === defaultSecteurId);
  const defaultDomaineId = fnc.domaine_id || fnc.domaine || defSecteur?.domaine_id || '';

  // Les exigences initiales — même règle qu'au changement de secteur.
  const initExig = _execExigencesDuSecteur(defaultSecteurId);
  const exigOptions = initExig.map((e) =>
    `<option value="${escAttr(e.reference)}" title="${escAttr(e.libelle)}">${esc(e.reference)} — ${esc(e.libelle)}</option>`,
  ).join('');

  const defaultEmisPar = fnc.emis_par || relNotif.equipe_chef || execEtat().user?.nom || '';
  const defaultAdresseA = fnc.adresse_a || relNotif.prestataire_interlocuteur || '';
  const defaultDateOuverture = fnc.date_ouverture || actDateFin || jour();
  const minDate = actDateDebut || '';
  const G = 'gap:0.6rem;', MB = 'margin-bottom:0.5rem;';

  const bodyHtml = `
    <div class="exec-real">
        <input type="hidden" id="fnc_min_date" value="${minDate}">

        ${sectionFormulaire('A', 'fnc_section_identification', `
        <!-- Row 1: Emis Par ; Adressé a ; Date d'ouverture -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;${G}${MB}">
            <div class="form-group" style="${MB}">
                <label>${te('emis_par')}</label>
                <input type="text" class="form-input" id="fnc_emis_par" value="${escAttr(defaultEmisPar)}">
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('adresse_a')}</label>
                <input type="text" class="form-input" id="fnc_adresse_a" value="${escAttr(defaultAdresseA)}">
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('date_ouverture')}</label>
                <input type="date" class="form-input" id="fnc_date_ouverture" value="${defaultDateOuverture}"${minDate ? ` min="${minDate}"` : ''} onchange="execValidateDateOuverture()">
            </div>
        </div>

        <!-- Row 2: Source ; Domaine ; Secteur -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;${G}${MB}">
            <div class="form-group" style="${MB}">
                <label>${te('source')}</label>
                <select class="form-select" id="fnc_source">
                    <option value="audit" ${(fnc.source||'audit')==='audit'?'selected':''}>${te('source_audit')}</option>
                    <option value="inspection" ${fnc.source==='inspection'?'selected':''}>${te('source_inspection')}</option>
                    <option value="autre" ${fnc.source==='autre'?'selected':''}>${te('source_autre')}</option>
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('domaine')}</label>
                <select class="form-select" id="fnc_domaine">
                    <option value="">${te('select_option')}</option>
                    ${domaines.map((d) => `<option value="${d.code || d.id}" ${(defaultDomaineId===d.id||defaultDomaineId===d.code)?'selected':''}>${d.code} - ${esc(d.nom)}</option>`).join('')}
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('secteur')}</label>
                <select class="form-select" id="fnc_secteur" onchange="execFncOnSecteurChange()">
                    <option value="">${te('select_option')}</option>
                    ${secteurs.map((s) => `<option value="${s.id}" ${defaultSecteurId===s.id?'selected':''}>${esc(s.code || s.nom)}</option>`).join('')}
                </select>
            </div>
        </div>
        `, true, '', te('fnc_aide_identification'))}

        ${sectionFormulaire('B', 'fnc_section_constat', `
        <!-- Row 3: Réf. Réglementaires (tag-input) -->
        <div class="form-group" style="${MB}">
            <label>${te('ref_reglementaires')}</label>
            <div id="fnc_ref_tags" style="display:flex;flex-wrap:wrap;gap:0.3rem;align-items:center;padding:0.3rem 0.5rem;border:1px solid var(--border);border-radius:6px;background:var(--bg-card);min-height:2.2rem;cursor:text;" onclick="document.getElementById('fnc_ref_input').focus()">
                ${(fnc.ref_reglementaires || fnc.exigence_ref || '').split(',').map((r) => r.trim()).filter(Boolean).map((r) => {
                    const exig = allExig.find((e) => e.reference === r);
                    return `<span class="fnc-ref-tag" data-ref="${escAttr(r)}" title="${escAttr(exig?.libelle||'')}" style="display:inline-flex;align-items:center;gap:0.25rem;background:var(--exec-accent-bg,#e0e7ff);color:var(--exec-accent,#3b82f6);padding:0.15rem 0.45rem;border-radius:4px;font-size:0.78rem;font-weight:500;white-space:nowrap;">${esc(r)}<button type="button" onclick="this.parentElement.remove()" style="border:none;background:none;cursor:pointer;color:inherit;padding:0 0 0 0.2rem;font-size:1rem;line-height:1;">&times;</button></span>`;
                }).join('')}
                <input type="text" id="fnc_ref_input" list="fnc_exig_list" autocomplete="off"
                    placeholder="${(fnc.ref_reglementaires||'')?'':'Ajouter une référence…'}"
                    style="border:none;outline:none;background:transparent;flex:1;min-width:10rem;font-size:0.85rem;padding:0.1rem 0;"
                    onchange="execFncAddRef(this.value);this.value='';"
                    onkeydown="if(event.key==='Enter'){event.preventDefault();execFncAddRef(this.value);this.value='';}">
            </div>
            <datalist id="fnc_exig_list">${exigOptions}</datalist>
        </div>

        <!-- Row 4: Description -->
        <div class="form-group" style="${MB}">
            <label>${te('description_constatation')}</label>
            <textarea class="form-input" id="fnc_description" rows="3">${esc(fnc.description || '')}</textarea>
        </div>
        `, true, '', te('fnc_aide_constat'))}

        ${sectionFormulaire('C', 'fnc_section_traitement', `
        <!-- Row 5: Criticité ; Cas ; Délai ; Date Due -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;${G}${MB}">
            <div class="form-group" style="${MB}">
                <label>${te('criticite')}</label>
                <select class="form-select" id="fnc_gravite" onchange="execApplyCriticiteDelai('fnc_gravite','fnc_delai','execCalcDateDue')">
                    ${optionsCriticite(fnc.criticite || fnc.gravite)}
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('cas')}</label>
                <select class="form-select" id="fnc_cas">
                    ${optionsTypeCas(fnc.cas_type || fnc.cas, true)}
                </select>
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('delai_solde')}</label>
                <input type="number" class="form-input" id="fnc_delai" min="1" value="${escAttr(fnc.delai_solde || fnc.delai_correction || delaiCriticite(fnc.criticite || fnc.gravite) || '30')}" onchange="execCalcDateDue()" oninput="execCalcDateDue()">
            </div>
            <div class="form-group" style="${MB}">
                <label>${te('date_due')}</label>
                <input type="date" class="form-input" id="fnc_date_due" value="${fnc.date_due_cloture || fnc.date_due || ''}" readonly style="background:var(--bg);">
            </div>
        </div>

        <!-- Recommandation -->
        <div class="form-group" style="${MB}">
            <label>${te('recommandation')}</label>
            <textarea class="form-input" id="fnc_recommandation" rows="2">${esc(fnc.recommandation || '')}</textarea>
        </div>
        `, true, '', te('fnc_aide_traitement'))}

        ${sectionFormulaire('D', 'fnc_section_preuves', `
        <!-- Preuves -->
        <div class="form-group">
            <label>${te('preuves')}</label>
            <div id="fnc_preuves_list">
                ${(fnc.preuves_constatation || []).map((p) => `
                <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.35rem;" data-path="${escAttr(lire(p, 'path') || '')}">
                    ${icones().file} <span style="flex:1;">${esc(lire(p, 'filename') || p)}</span>
                    <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
                </div>`).join('')}
            </div>
            <div style="margin-top:0.4rem;padding:1rem;border:2px dashed var(--border);border-radius:8px;text-align:center;color:var(--text-muted);cursor:pointer;font-size:0.85rem;" onclick="document.getElementById('fnc_proof_input').click()">
                ${icones().upload} ${te('upload_zone')}
                <input type="file" id="fnc_proof_input" style="display:none;" multiple onchange="execUploadFNCProof(this.files)">
            </div>
        </div>
        `, true, '', te('fnc_aide_preuves'))}
    </div>`;

  const footerHtml = `
        <button class="btn btn-outline" onclick="execFermerFncTiroir()">${te('cancel')}</button>
        <button class="btn btn-primary" onclick="execSaveFNC('${dossierId}', '${fnc.id || ''}')">
            ${icones().check} ${te('save')}
        </button>
    `;

  // Le formulaire s'ouvre dans son propre tiroir, par-dessus l'écran du
  // rapport : celui-ci reste visible et lisible à gauche.
  _execFncTiroirAfficher(dossierId, bodyHtml, footerHtml, fnc.reference || '');

  // La date due, calculée une première fois.
  setTimeout(() => execCalcDateDue(), 100);
}

export async function execEditFNC(dossierId: unknown, fncId: unknown): Promise<void> {
  try {
    const fnc = await api(`${execApiRacine()}/constatations/${fncId}`) as ConstatationExec | null;
    if (fnc) execOpenFNCForm(dossierId, fnc);
  } catch (e) {
    console.error('Load FNC for edit error:', e);
  }
}

export async function execViewFNC(dossierId: unknown, fncId: unknown): Promise<void> {
  let fnc: ConstatationExec | null;
  try { fnc = await api(`${execApiRacine()}/constatations/${fncId}`) as ConstatationExec | null; }
  catch (e) { console.error(e); toast(te('err_chargement'), 'error'); return; }
  if (!fnc) return;

  const domaines = execEtat().data.domaines || [];
  const secteurs = execEtat().data.secteurs || [];
  const allExig = execEtat().data.exigences || [];
  const dom = domaines.find((d) => d.id === fnc.domaine_id || d.code === fnc.domaine_id);
  const secteur = secteurs.find((s) => s.id === fnc.secteur_id);
  const refList = (fnc.ref_reglementaires || fnc.exigence_ref || '').split(',').map((r) => r.trim()).filter(Boolean);
  const sourceLabels: Record<string, string> = { audit: 'Audit', inspection: 'Inspection', autre: 'Autre' };
  const G = 'gap:0.6rem;', MB = 'margin-bottom:0.75rem;';

  const roField = (label: string, val: unknown): string => `
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${label}</label>
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;font-size:0.85rem;min-height:2rem;">${val || '<span style="color:var(--text-muted);font-style:italic;">—</span>'}</div>
        </div>`;

  const body = `
    <div style="padding:0.5rem 0.25rem;">
        <div style="${MB}">${badgeStatut(fnc.statut)}</div>
        <!-- Row 1 : Émis par ; Adressé à ; Date d'ouverture -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;${G}${MB}">
            ${roField(te('emis_par'), fnc.emis_par)}
            ${roField(te('adresse_a'), fnc.adresse_a)}
            ${roField(te('date_ouverture') || "Date d'ouverture", fnc.date_ouverture ? fnc.date_ouverture.slice(0,10) : '')}
        </div>
        <!-- Row 2 : Source ; Domaine ; Secteur -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;${G}${MB}">
            ${roField(te('source'), sourceLabels[String(fnc.source)] || fnc.source)}
            ${roField(te('domaine'), dom ? (dom.code + ' — ' + dom.nom) : fnc.domaine_id)}
            ${roField('Secteur', secteur ? (secteur.code || secteur.nom) : fnc.secteur_id)}
        </div>
        <!-- Réf. Réglementaires -->
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${te('ref_reglementaires')}</label>
            <div style="display:flex;flex-wrap:wrap;gap:0.3rem;padding:0.3rem 0.5rem;border:1px solid var(--border);border-radius:6px;background:var(--bg);min-height:2rem;">
                ${refList.length ? refList.map((r) => {
                    const exig = allExig.find((e) => e.reference === r);
                    return `<span title="${escAttr(exig?.libelle||'')}" style="display:inline-flex;align-items:center;background:var(--exec-accent-bg,#e0e7ff);color:var(--exec-accent,#3b82f6);padding:0.15rem 0.45rem;border-radius:4px;font-size:0.78rem;font-weight:500;">${esc(r)}</span>`;
                }).join('') : '<span style="color:var(--text-muted);font-style:italic;font-size:0.85rem;">—</span>'}
            </div>
        </div>
        <!-- Description -->
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${te('description_constatation')}</label>
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;font-size:0.85rem;min-height:3rem;white-space:pre-wrap;">${fnc.description ? esc(fnc.description) : '<span style="color:var(--text-muted);font-style:italic;">—</span>'}</div>
        </div>
        <!-- Row 3 : Criticité ; Cas ; Délai ; Date Due -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;${G}${MB}">
            ${roField(te('criticite'), fnc.criticite || fnc.gravite)}
            ${roField(te('cas'), fnc.cas_type || fnc.cas)}
            ${roField(te('delai_solde'), fnc.delai_solde ? fnc.delai_solde + ' jours' : '')}
            ${roField(te('date_due'), fnc.date_due_cloture ? fnc.date_due_cloture.slice(0,10) : (fnc.date_due ? fnc.date_due.slice(0,10) : ''))}
        </div>
        <!-- Recommandation -->
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${te('recommandation')}</label>
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;font-size:0.85rem;min-height:2.5rem;white-space:pre-wrap;">${fnc.recommandation ? esc(fnc.recommandation) : '<span style="color:var(--text-muted);font-style:italic;">—</span>'}</div>
        </div>
        <!-- Preuves -->
        ${(fnc.preuves_constatation && fnc.preuves_constatation.length) ? `
        <div class="form-group" style="${MB}">
            <label style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:0.25rem;display:block;">${te('preuves')}</label>
            <div style="padding:0.4rem 0.6rem;background:var(--bg);border:1px solid var(--border);border-radius:6px;">
                ${fnc.preuves_constatation.map((p) => {
                    const fname = typeof p === 'object' ? (lire(p, 'filename') || lire(p, 'name') || '') : p;
                    const fpath = typeof p === 'object' ? (lire(p, 'path') || '') : '';
                    return fpath
                        ? `<div style="padding:0.2rem 0;">${icones().file||'📎'} <a href="${escAttr(lienPiece(fpath))}" download="${escAttr(fname)}" style="font-size:0.85rem;color:var(--primary);">${esc(fname)}</a></div>`
                        : `<div style="padding:0.2rem 0;">${icones().file||'📎'} <span style="font-size:0.85rem;">${esc(fname)}</span></div>`;
                }).join('')}
            </div>
        </div>` : ''}
    </div>`;

  const footer = `<button class="btn btn-outline" onclick="execOpenDossierSlider('${dossierId}','constatations')">${icones().back||''} ${te('back')}</button>`;
  fondreVolet(`${icones().constatations||''} ${te('constatation')} — ${esc(fnc.reference||'')}`, body, footer, 'max');
}

export function execCalcDateDue(): void {
  const delai = parseInt((document.getElementById('fnc_delai') as Champ)?.value || '30');
  const dateOuv = (document.getElementById('fnc_date_ouverture') as Champ)?.value;
  const dueDateEl = document.getElementById('fnc_date_due') as Champ;
  if (dateOuv && dueDateEl) {
    const d = new Date(dateOuv);
    d.setDate(d.getDate() + delai);
    dueDateEl.value = d.toISOString().slice(0, 10);
  }
}

export function execValidateDateOuverture(): void {
  const dateInput = document.getElementById('fnc_date_ouverture') as Champ;
  const minDateInput = document.getElementById('fnc_min_date') as Champ;
  if (!dateInput || !minDateInput) return;
  const minDate = minDateInput.value;
  if (minDate && dateInput.value && dateInput.value < minDate) {
    annonceSocle(te('date_ouverture_anterieure', minDate), 'warning');
    dateInput.value = minDate;
  }
  execCalcDateDue();
}

// Déclaré, jamais lu : l'ancien le portait ainsi. Gardé, et marqué.
let _fncProofPendingName = '';
void _fncProofPendingName;

export async function execUploadFNCProof(files: (ArrayLike<File> & Iterable<File>) | null | undefined): Promise<void> {
  if (!files || files.length === 0) return;
  for (const file of files) {
    try {
      const data = await deposerPiece(file);
      const container = document.getElementById('fnc_preuves_list');
      if (container) {
        const div = document.createElement('div');
        div.style.cssText = 'display:flex;align-items:center;gap:0.5rem;margin-bottom:0.35rem;';
        div.innerHTML = `${icones().file} <span style="flex:1;">${esc(data.filename)}</span>
                    <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>`;
        div.dataset.path = data.path;
        container.appendChild(div);
      }
    } catch (e) {
      console.error('Upload proof error:', e);
      toast(`${file.name} : ${(e && messageDe(e)) || te('televersement_impossible')}`, 'error');
    }
  }
}

// ── Ce qu'une constatation notifiée ne laisse plus réécrire ──
//
// Une fois la constatation opposable, huit champs engagent l'organisme et ne se
// changent que par l'ajustement — motivé, confirmé par mot de passe, tracé. La
// route les écarte, et **rend leur liste** (`non_ecrits`) ; l'écran les nomme,
// par les libellés du formulaire, ou par leur clé à défaut.
const EXEC_LIBELLE_CHAMP_OPPOSABLE: Record<string, string> = {
  delai_solde: 'delai_solde', criticite: 'criticite', date_ouverture: 'date_ouverture',
  description: 'description_constatation', ref_reglementaires: 'ref_reglementaires',
  domaine_id: 'domaine', date_due_cloture: 'date_due', titre: 'titre_rapport',
};

export function _execNommerChampsOpposables(noms: unknown): string {
  return ((noms || []) as unknown[])
    .map((n) => { const cle = EXEC_LIBELLE_CHAMP_OPPOSABLE[String(n)]; return cle ? te(cle) : n; })
    .join(', ');
}

export async function execSaveFNC(dossierId: unknown, fncId: unknown): Promise<void> {
  const preuves: unknown[] = [];
  document.querySelectorAll<HTMLElement>('#fnc_preuves_list > div').forEach((div) => {
    const path = div.dataset?.path;
    const name = div.querySelector('span')?.textContent || '';
    preuves.push(path ? { filename: name, path } : name);
  });

  const valeur = (id: string): string | undefined => (document.getElementById(id) as Champ)?.value;
  const data = {
    dossier_id: dossierId,
    domaine_id: valeur('fnc_domaine') || '',
    emis_par: valeur('fnc_emis_par') || '',
    adresse_a: valeur('fnc_adresse_a') || '',
    date_ouverture: valeur('fnc_date_ouverture') || '',
    source: valeur('fnc_source') || 'audit',
    cas_type: valeur('fnc_cas') || '',
    description: valeur('fnc_description') || '',
    criticite: valeur('fnc_gravite') || 'mineure',
    ref_reglementaires: (() => {
      const tags = Array.from(document.querySelectorAll<HTMLElement>('#fnc_ref_tags .fnc-ref-tag')).map((t) => t.dataset.ref);
      const inp = ((valeur('fnc_ref_input') || '').split(' — ')[0] ?? '').trim();
      if (inp && !tags.includes(inp)) tags.push(inp);
      return tags.join(', ');
    })(),
    delai_solde: valeur('fnc_delai') || '30',
    date_due_cloture: valeur('fnc_date_due') || '',
    recommandation: valeur('fnc_recommandation') || '',
    preuves_constatation: preuves,
  };

  try {
    if (fncId) {
      const rep = await api(`${execApiRacine()}/constatations/${fncId}`,
        { method: 'PUT', body: JSON.stringify(data) }) as { non_ecrits?: unknown[] } | null;
      const ecartes = (rep && rep.non_ecrits) || [];
      if (ecartes.length) {
        toast(`${te('constat_champs_non_ecrits')} : ${_execNommerChampsOpposables(ecartes)}`,
          'warning');
      } else {
        toast(te('constat_modifie_ok'), 'success');
      }
    } else {
      await api(`${execApiRacine()}/constatations`, { method: 'POST', body: JSON.stringify(data) });
      toast(te('constat_cree_ok'), 'success');
    }
    await rafraichir();
    execEtat().dossierTab = 'constatations';
    execFermerFncTiroir();
    ouvrirDossier(dossierId, 'constatations');
  } catch (e) {
    console.error('Save FNC error:', e);
    toast(te('err_sauvegarde_constat'), 'error');
  }
}
