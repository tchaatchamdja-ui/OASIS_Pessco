// OASIS — « Exécution de la Surveillance » (SURV) : les checklists du dossier,
// leur choix et l'ouverture de leur saisie, l'export et l'import du classeur
// (ADR-003, 5.c — n° 5.f.162). Porté d'`exec-checklists-saisie.js` à la
// lettre ; ce qui compose l'écran est dans `checklists-rendu.ts`, les gestes
// dans `checklists-gestes.ts`.
import {
  _execChkActiviteHtml, _execChkArbre, _execChkFillerHtml, _execChkGroupesHtml, _execChkLigneHtml,
} from './checklists-rendu';
import type { DossierChk, ReponseChecklist, ThemeChk } from './checklists-rendu';
import {
  _execChkApplyDisabledState, _execChkFillAutosave, _execChkFillSyncGenButtons, _execChkFillerApplyRowColor,
  _execChkFillerUpdateSummary, execChkFillApplyFilter,
} from './checklists-gestes';
import {
  api, escSocle, execApiRacine, execEtat, fermerFenetre, messageDe, messageErreur, ouvrirDossier, ouvrirFenetre,
  rafraichir, rafraichirChecklists, telecharger, te, toast, confirmer,
} from './partage';
import type { Prestataire } from './types';

/** Le contexte de la saisie ouverte, que les recalculs relisent sur `window`. */
export interface CtxChk {
  dossierId: unknown; checklistId: unknown; totalItems: number;
  statuts: { id: string | undefined; libelle: string | undefined; couleur: string }[];
  nonSatIds: (string | undefined)[];
}

declare global {
  interface Window {
    // Posés par ce fichier, lus par lui et par `checklists-gestes.ts`, sur
    // `window` comme l'ancien.
    _execChkFillerPrevCollapsed?: boolean;
    _execChkFillerCtx?: CtxChk;
  }
}

// ── Checklists attachées au dossier (étape Réalisation) ──

// Persiste la liste des checklists du dossier puis re-rend l'étape.
export async function _execSetDossierChecklists(dossierId: unknown, ids: unknown[], returnTab?: string): Promise<void> {
    try {
        await api(`${execApiRacine()}/dossiers/${dossierId}`, {
            method: 'PUT', body: JSON.stringify({ realisation_checklists: JSON.stringify(ids) })
        });
        const st = execEtat();
        if (st.selectedDossier && st.selectedDossier.id === dossierId) {
            st.selectedDossier.realisation_checklists = JSON.stringify(ids);
        }
        await rafraichir();
        ouvrirDossier(dossierId, returnTab || 'realisation');
    } catch (e) { toast(te('err_selection'), 'error'); }
}

// Ouvre une modale listant les checklists applicables au secteur de l'activité.
export function execOpenChecklistsPicker(dossierId: unknown, returnTab?: string): void {
    const dossier: DossierChk = (execEtat().data.dossiers || []).find(d => d.id === dossierId)
        || execEtat().selectedDossier || {};
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    // Déduit le secteur de l'activité via le prestataire (fallback : tous)
    const prest = ((window.PESSCO?.sharedData?.prestataires as Prestataire[] | undefined) || execEtat().data.prestataires || [])
        .find(p => p.id === dossier.prestataire_id);
    const secteurId = prest?.secteur_id || dossier.secteur_id || '';
    const allChecklists = execEtat().data.checklists || [];
    const filtered = secteurId
        ? allChecklists.filter(c => {
            const secs = _parse(c.secteurs_ids);
            // Inclut si la checklist cible explicitement ce secteur, ou si elle n'a aucune restriction de secteur
            return secs.length === 0 || secs.includes(secteurId);
        })
        : allChecklists;
    const current = new Set(_parse(dossier.realisation_checklists));
    const _esc2 = escSocle();

    const list = filtered.length
        ? filtered.map(c => `<label class="exec-chk-pick-row">
            <input type="checkbox" class="picker-chk-cb" value="${c.id}" ${current.has(c.id)?'checked':''}>
            <span class="pick-row-text">
                <strong>${c.reference ? _esc2(c.reference) + ' — ' : ''}${_esc2(c.nom)}</strong>
                ${c.description ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.1rem;">${_esc2(c.description.slice(0, 120))}${c.description.length>120?'…':''}</div>` : ''}
            </span>
        </label>`).join('')
        : `<div style="padding:1rem;text-align:center;color:var(--text-muted);font-style:italic;">${te(secteurId ? 'aucune_checklist_secteur' : 'aucune_checklist_applicable')}</div>`;

    const hint = secteurId
        ? `Checklists filtrées par le secteur de l'activité (${filtered.length} disponible${filtered.length>1?'s':''}).`
        : te('aucun_secteur_identifie');

    ouvrirFenetre('Sélectionner les checklists à utiliser', `
        <style>
            #execChkPickerList { text-align:left !important; display:block !important; }
            #execChkPickerList label.exec-chk-pick-row {
                display:block !important;
                padding:0.5rem 0.7rem !important;
                border-bottom:1px solid var(--border) !important;
                font-size:0.83rem !important;
                cursor:pointer !important;
                width:auto !important;
                margin:0 !important;
                text-align:left !important;
                box-sizing:border-box !important;
                white-space:normal !important;
            }
            #execChkPickerList label.exec-chk-pick-row:hover { background:rgba(59,130,246,0.04); }
            #execChkPickerList label.exec-chk-pick-row input[type="checkbox"] {
                margin:0 0.55rem 0 0 !important;
                vertical-align:top !important;
                width:auto !important;
                display:inline-block !important;
            }
            #execChkPickerList label.exec-chk-pick-row .pick-row-text {
                display:inline-block !important;
                vertical-align:top !important;
                width:calc(100% - 28px) !important;
                text-align:left !important;
            }
            #execChkPickerList label.exec-chk-pick-row strong { display:block !important; text-align:left !important; }
            #execChkPickerList label.exec-chk-pick-row .pick-row-text > div { text-align:left !important; }
        </style>
        <div style="text-align:left;">
            <p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 0.5rem;text-align:left;">${hint}</p>
            <div id="execChkPickerList" style="max-height:50vh;overflow:auto;border:1px solid var(--border);border-radius:6px;">${list}</div>
        </div>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">Annuler</button>
        <button class="shell-btn shell-btn-primary" onclick="execSaveChecklistsPicker('${dossierId}','${returnTab || ''}')">${te('valider_selection')}</button>
    `);
}

export async function execSaveChecklistsPicker(dossierId: unknown, returnTab?: string): Promise<void> {
    const ids = Array.from(document.querySelectorAll<HTMLInputElement>('.picker-chk-cb'))
        .filter(c => c.checked).map(c => c.value);
    fermerFenetre();
    await _execSetDossierChecklists(dossierId, ids, returnTab || undefined);
}

// Retire une checklist de la sélection du dossier (depuis la section déployée).
export async function execRemoveDossierChecklist(dossierId: unknown, checklistId: unknown): Promise<void> {
    if (!await confirmer(te('confirmer_retirer_checklist'))) return;
    const dossier: DossierChk = (execEtat().data.dossiers || []).find(d => d.id === dossierId)
        || execEtat().selectedDossier || {};
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const ids = _parse(dossier.realisation_checklists).filter(id => id !== checklistId);
    await _execSetDossierChecklists(dossierId, ids);
}

// Ouvre un slicer plein écran pour renseigner les items d'une checklist du dossier.
export async function execOpenChecklistFiller(dossierId: unknown, checklistId: unknown): Promise<void> {
    // Recharge si nécessaire (le cache peut être vide juste après création)
    if (!(execEtat().data.checklists || []).length) {
        // L'échec se dit plus bas : sans la checklist, la ligne suivante ne la
        // trouve pas et l'écran l'annonce. Rien à ajouter ici.
        try { await rafraichirChecklists(); } catch (e) { /* rattrapé ci-dessous */ }
    }
    const cl = (execEtat().data.checklists || []).find(c => c.id === checklistId);
    if (!cl) {
        toast(te('checklist_introuvable_id', checklistId), 'error');
        console.error('Checklist not found', checklistId, execEtat().data.checklists);
        return;
    }
    // Auto-rétracte la barre de menu du portail (mémorise l'état pour le restaurer à la fermeture)
    try {
        const wrapper = document.querySelector('.portal-wrapper');
        const sidebar = document.querySelector('.portal-sidebar');
        const wasCollapsed = wrapper ? wrapper.classList.contains('sidebar-collapsed') : false;
        window._execChkFillerPrevCollapsed = wasCollapsed;
        if (window.PESSCO) window.PESSCO.portalSidebarCollapsed = true;
        if (wrapper) wrapper.classList.add('sidebar-collapsed');
        if (sidebar) sidebar.classList.add('collapsed');
    } catch (e) {}
    const items = (execEtat().data.checklistItems || [])
        .filter(i => i.checklist_id === checklistId)
        .slice()
        .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const statuts = (execEtat().data.checklistStatuts || []).slice()
        .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    // Charge les réponses déjà saisies pour ce couple (dossier, checklist)
    let responses: ReponseChecklist[] = [];
    try {
        const all = (await api('/api/exec-checklist-responses')) as ReponseChecklist[] | null;
        responses = (all || []).filter(r => r.dossier_id === dossierId && r.checklist_id === checklistId);
    } catch (e) { responses = []; }
    const respByItem: Record<string, ReponseChecklist> = {};
    responses.forEach(r => { respByItem[String(r.item_id)] = r; });
    // Sous-thèmes pour libellés
    const sousThemes = (execEtat().data.checklistSousThemes || []).filter(s => s.checklist_id === checklistId);
    const allThemes = (window.PESSCO?.sharedData?.themesSupervision as ThemeChk[] | undefined) || [];
    const themeLbl = (id: unknown) => allThemes.find(t => t.id === id)?.libelle || '-';
    const sousThLbl = (id: unknown) => sousThemes.find(s => s.id === id)?.libelle || '-';
    const _esc2 = escSocle();

    document.getElementById('execChkFillerWrap')?.remove();

    // Couleur associée à un statut (vide => non évalué => gris clair)
    const statutColor = (id: unknown) => {
        const s = statuts.find(x => x.id === id);
        return s && s.couleur ? s.couleur : '';
    };
    // Statut par défaut = celui dont le libellé est « Non Évalué » (depuis la liste configurée)
    const _normL = (s: unknown) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const defaultStatut = statuts.find(s => _normL(s.libelle) === 'non evalue'
        || _normL(s.libelle) === 'non evaluee');
    const defaultStatutId = defaultStatut ? defaultStatut.id : '';

    // Statuts « non satisfaisant » → déclenchent la possibilité de générer une constatation
    const nonSatIds = new Set(statuts
        .filter(s => _normL(s.libelle).includes('non satisfaisant') || _normL(s.libelle).includes('non-satisfaisant'))
        .map(s => s.id));

    const tree = _execChkArbre(items, allThemes, themeLbl, sousThLbl);
    const ligne = { respByItem, defaultStatutId, statutColor, statuts, nonSatIds, dossierId };
    const groupsHtml = _execChkGroupesHtml(items, tree, (it) => _execChkLigneHtml(it, ligne));

    // Contexte conservé pour les recalculs de synthèse / couleurs après chaque changement
    window._execChkFillerCtx = {
        dossierId, checklistId,
        totalItems: items.length,
        statuts: statuts.map(s => ({ id: s.id, libelle: s.libelle, couleur: s.couleur || '' })),
        nonSatIds: Array.from(nonSatIds)
    };

    // ── Section rétractable « Activité » : renseignements du dossier courant ──
    // Priorité au dossier détaillé (selectedDossier) : il contient les champs joints
    // de la Notification (notif_nature, notif_lieu, notif_perimetre…) absents de la liste.
    const st = execEtat();
    let dossier: DossierChk = (st.selectedDossier && st.selectedDossier.id === dossierId)
        ? st.selectedDossier
        : (execEtat().data.dossiers || []).find(d => d.id === dossierId) || {};
    // Si le dossier courant n'a pas les champs joints de notification, on le re-fetch unitairement.
    if (dossier && dossier.id && dossier.notif_nature === undefined && dossier.notif_lieu === undefined) {
        try {
            const full = (await api(`${execApiRacine()}/dossiers/${dossierId}`)) as DossierChk | null;
            if (full && full.id) dossier = full;
        } catch (e) { /* repli silencieux */ }
    }
    const activiteHtml = _execChkActiviteHtml(dossier);
    const html = _execChkFillerHtml(cl, dossierId, checklistId, statuts, activiteHtml, groupsHtml);
    document.body.insertAdjacentHTML('beforeend', html);

    // Câblage des autosaves (event delegation sur le conteneur des groupes)
    const groupsEl = document.getElementById('execChkFillerGroups');
    groupsEl?.addEventListener('change', ev => {
        const t = ev.target as HTMLSelectElement;
        if (!t.dataset.item) return;
        const itemId = t.dataset.item;
        const isStatut = t.classList.contains('exec-chk-fill-statut');
        const isObs = t.classList.contains('exec-chk-fill-obs');
        if (!isStatut && !isObs) return;
        _execChkFillAutosave(dossierId, checklistId, itemId, isStatut ? 'statut_id' : 'observations', t.value);
        if (isStatut) {
            _execChkFillerApplyRowColor(itemId, t.value);
            _execChkFillerUpdateSummary();
            execChkFillApplyFilter();
            // Affiche/masque le bouton « Générer une constatation » selon le statut
            const ctx = window._execChkFillerCtx;
            const isNonSat = ctx && (ctx.nonSatIds || []).includes(t.value);
            const btn = document.querySelector<HTMLElement>(`#execChkFillerGroups .exec-chk-gen-btn[data-item="${itemId}"]`);
            if (btn) btn.style.display = isNonSat ? '' : 'none';
        }
    });
    // Restaure l'état désactivé persistant des regroupements
    _execChkApplyDisabledState(respByItem);
    // Synthèse initiale + état des boutons « Générer une constatation »
    _execChkFillerUpdateSummary();
    _execChkFillSyncGenButtons(dossierId);
}

// ── Export / Import de la checklist renseignée ──
// ── Un téléchargement passe par une navigation, jamais par un clic fabriqué ──
//
// `oasisTelecharger` mène la fenêtre à l'adresse ; le navigateur reçoit
// `Content-Disposition: attachment` et enregistre le fichier sans quitter la
// page. Le patron qu'elle remplace — `await fetch`, `await blob`, puis une ancre
// fabriquée qu'on clique — **échoue sans bruit**, l'attente du serveur épuisant
// l'activation utilisateur qui autorise l'enregistrement (socle,
// `frontend/socle/utils.ts`).
//
// Il n'y a donc **rien à attendre ici, et rien à lire** : pas de `async`, pas de
// `try`, pas de toast de réussite sur un fichier qu'on n'a pas vu arriver. Le
// nom de la pièce vient de l'en-tête, et un refus est affiché par le navigateur
// en page lisible (`src/telechargement.js`).
export function execChkFillExportXlsx(dossierId: unknown, checklistId: unknown): void {
    telecharger(
        `/api/m/execution/checklist-fill/${dossierId}/${checklistId}/export-xlsx`);
}

export async function execChkFillImportXlsx(dossierId: unknown, checklistId: unknown, ev?: Event): Promise<void> {
    const file = (ev?.target as HTMLInputElement | null | undefined)?.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
        const res = await fetch(`/api/m/execution/checklist-fill/${dossierId}/${checklistId}/import-xlsx`, {
            method: 'POST', body: fd
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(messageErreur(j, res.status));
        toast(te('import_ok_reponses', j.imported), 'success');
        // Recharge le filler pour refléter les réponses importées
        execOpenChecklistFiller(dossierId, checklistId);
    } catch (e) {
        toast(te('import_echoue', messageDe(e) || e), 'error');
    } finally {
        if (ev?.target) (ev.target as HTMLInputElement).value = '';
    }
}
