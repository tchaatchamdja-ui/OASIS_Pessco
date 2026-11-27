// OASIS — « Exécution de la Surveillance » (SURV) : les exports — liste des
// constatations, situation générale —, les fiches de constat et de suivi, et
// le document Word (ADR-003, 5.c — n° 5.f.160). Porté d'`exec-rapports.js` à la
// lettre ; le rapport lui-même est dans `rapports.ts`.
import {
  docEntete, docStyles, esc, escAttr, execApiRacine, execEtat, jour, messageDe, statutLisible, te, toast,
} from './partage';
import type { AacExec, ConstatationExec, Dossier } from './partage';

// Des `const` d'`exec-pac-suivi.js` — des globales lexicales —, appelées par leur
// nom nu comme l'ancien : absentes, elles lèvent `ReferenceError` **avant**
// que leurs arguments soient évalués (le banc l'a vu).
declare const _execDocJour: (d: unknown) => string;
declare const _execDocChamp: (libelle: string, valeur: unknown) => string;
declare const _execDocSection: (titre: string, corps: string) => string;
declare const _execDocTexte: (valeur: unknown) => string;

/** Ce que reçoit la composition d'une fiche. */
interface OptionsFiche {
  title: string; fnc: ConstatationExec; domaineName: unknown; prestName: unknown; dateDue: string | undefined;
  showSection2: boolean; showSection3: boolean; forWord: boolean;
}

// ── Export constatations list (xlsx / pdf) ───────────────────────
export function execExportConstatations(dossierId: unknown, format?: unknown): void {
    const dossier: Dossier = execEtat().selectedDossier || {};
    const constatations = dossier.constatations || [];
    if (constatations.length === 0) { toast(te('no_data'), 'info'); return; }
    const aac = execEtat().data.aac || {};
    const headers = [te('reference'), te('criticite'), te('description_constatation'), te('date_ouverture_court'), te('delai'), te('date_due'), te('status')];
    const rows = constatations.map(c => [
        c.reference || '',
        c.criticite || c.gravite || '',
        c.description || c.titre || '',
        c.date_ouverture || '',
        c.delai_solde || c.delai_correction || '',
        c.date_due_cloture || c.date_due || '',
        c.statut || ''
    ]);
    const title = `Constatations — ${esc(dossier.reference || dossierId)}`;
    if (format === 'xlsx') {
        _exportTableXLSX(title, headers, rows, `constatations_${dossier.reference || dossierId}`);
    } else {
        _exportTablePDF(title, headers, rows, `constatations_${dossier.reference || dossierId}`, aac);
    }
}

export function _exportTableXLSX(title: string, headers: string[], rows: unknown[][], filename: string): void {
    let csv = headers.join('\t') + '\n';
    rows.forEach(r => { csv += r.map(c => String(c).replace(/\t/g, ' ')).join('\t') + '\n'; });
    const bom = '\uFEFF';
    const blob = new Blob([bom + csv], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${filename}.xlsx`; a.click();
    URL.revokeObjectURL(url);
    toast(te('telecharger'), 'success');
}

export function _exportTablePDF(title: string, headers: string[], rows: unknown[][], filename: string, aac: AacExec | undefined): void {
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title>
        <style>body{font-family:Arial,sans-serif;margin:1.5rem;color:#111;font-size:0.85rem;}
        h1{font-size:1.1rem;text-align:center;margin-bottom:1rem;}
        .header{display:flex;justify-content:space-between;font-size:0.78rem;color:#555;margin-bottom:0.5rem;}
        table{width:100%;border-collapse:collapse;font-size:0.78rem;}
        th,td{border:1px solid #999;padding:0.35rem 0.5rem;text-align:left;}
        th{background:#f3f4f6;font-weight:600;}
        @media print{body{margin:0.5cm;}}</style></head><body>
        <div class="header"><div>${esc((aac||{}).pays || '')}<br>${esc((aac||{}).designation || '')}</div><div>${new Date().toLocaleDateString('fr-FR')}</div></div>
        <h1>${esc(title)}</h1>
        <table><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
        <script>window.onload=()=>{setTimeout(()=>window.print(),300)};<\/script></body></html>`;
    const w = window.open('', '_blank');
    (w as Window).document.write(html);
    (w as Window).document.close();
}

// ── Export "Situation Générale" (xlsx / pdf) ────────
// Relit la table rendue dans le DOM pour exporter exactement ce que voit
// l'utilisateur, filtres compris : une ligne par prestataire, précédée de son
// domaine et de son secteur. Les sous-totaux, qui se recalculent, n'y sont
// pas. Les intitulés suivent les colonnes affichées : les criticités viennent
// du référentiel, et n'étaient pas toujours les trois écrites ici en dur.
export function execExportSituationGenerale(format?: unknown): void {
    const root = document.getElementById('execSituationGeneraleRoot');
    const table = root && root.querySelector('table.sg-prest-table');
    if (!table) { toast(te('no_data'), 'info'); return; }

    const colonnes = Array.from(table.querySelectorAll('thead tr.exec-sg-colonnes th'))
        .map(th => (th.textContent as string).trim());
    const n = (colonnes.length - 6) / 2;   // le nom, trois colonnes d'activités, deux totaux
    const crit = colonnes.slice(4, 4 + n);
    const act = te('sg_activites'), nb = te('sg_nb_constatations'), tx = te('sg_taux_cloture');
    const flatHeaders = [
        te('domaine'), te('secteur'), te('provider'),
        `${act} — ${colonnes[1]}`, `${act} — ${colonnes[2]}`, `${act} — ${colonnes[3]}`,
        ...crit.map(c => `${nb} — ${c}`), `${nb} — ${colonnes[4 + n]}`,
        ...crit.map(c => `${tx} — ${c}`), `${tx} — ${colonnes[colonnes.length - 1]}`,
    ];

    const rows = Array.from(table.querySelectorAll('tbody tr.sg-ligne-prest')).map(tr => [
        tr.getAttribute('data-domaine') || '',
        tr.getAttribute('data-secteur') || '',
        ...Array.from(tr.querySelectorAll('td')).map(td => (td.textContent as string).trim()),
    ]);

    if (!rows.length) { toast(te('no_data'), 'info'); return; }

    const now = new Date();
    const stamp = jour(now);
    const title = 'Situation Générale';
    const filename = `situation_generale_${stamp}`;

    if (format === 'xlsx') {
        _exportTableXLSX(title, flatHeaders, rows, filename);
    } else {
        const aac = execEtat().data.aac || {};
        _exportTablePDF(title, flatHeaders, rows, filename, aac);
    }
}

// ── Volet rétractable des fiches (par constatation) ──
export function _execToggleFiches(fncId: unknown): void {
    const row = document.getElementById('fiches_row_' + fncId);
    const btn = document.getElementById('fiches_btn_' + fncId);
    if (!row) return;
    const open = row.style.display !== 'none';
    row.style.display = open ? 'none' : 'table-row';
    const caret = btn?.querySelector<HTMLElement>('.caret');
    if (caret) caret.style.transform = open ? 'rotate(0deg)' : 'rotate(90deg)';
}

// ── Helper: résout les métadonnées communes pour Fiche Constat / Fiche Suivi ──
export function _execResolveFicheCtx(fncId: unknown) {
    const fnc = (execEtat().data.constatations || []).find(c => c.id === fncId);
    if (!fnc) { toast(te('constat_introuvable'), 'error'); return null; }
    const aac = execEtat().data.aac || {};
    const domaines = execEtat().data.domaines || [];
    const domaineObj = domaines.find(d => d.id === fnc.domaine_id || d.code === fnc.domaine_id);
    const domaineName = domaineObj ? domaineObj.nom : (fnc.domaine || fnc.domaine_id || '-');
    const prestataires = execEtat().data.prestataires || [];
    const prestObj = prestataires.find(p => p.id === fnc.prestataire_id);
    const prestName = prestObj ? prestObj.nom : (fnc.prestataire_nom || '-');
    let dateDue = fnc.date_due_cloture;
    if (!dateDue || isNaN(new Date(dateDue as string).getTime())) {
        const dl = parseInt(fnc.delai_solde || fnc.delai_correction || '0');
        const dO = fnc.date_ouverture || fnc.date_creation;
        if (dl > 0 && dO) { const d = new Date(dO); d.setDate(d.getDate() + dl); dateDue = d.toISOString().slice(0,10); }
    }
    return { fnc, aac, domaineName, prestName, dateDue };
}

// ── Fiche Constat (Section 1 + Section 2 vide) ──────────────────
// format: 'pdf' (impression navigateur, par défaut) ou 'word' (téléchargement .doc)
export function execExportFicheConstat(fncId: unknown, format?: unknown): void {
    const ctx = _execResolveFicheCtx(fncId); if (!ctx) return;
    const fmt = format || 'pdf';
    const html = _buildFicheHTML(ctx.aac, {
        title: te('fiche_constat'),
        fnc: ctx.fnc, domaineName: ctx.domaineName, prestName: ctx.prestName, dateDue: ctx.dateDue,
        showSection2: true, showSection3: false, forWord: fmt === 'word'
    });
    if (fmt === 'word') {
        _execDownloadAsWord(html, `Fiche_Constat_${ctx.fnc.reference || ctx.fnc.id}.doc`);
    } else {
        const w = window.open('', '_blank'); (w as Window).document.write(html); (w as Window).document.close();
    }
}

// ── Fiche Suivi (Section 1 + Section 3 vide) ────────────────────
export function execExportFicheSuivi(fncId: unknown, format?: unknown): void {
    const ctx = _execResolveFicheCtx(fncId); if (!ctx) return;
    const fmt = format || 'pdf';
    const html = _buildFicheHTML(ctx.aac, {
        title: te('fiche_suivi'),
        fnc: ctx.fnc, domaineName: ctx.domaineName, prestName: ctx.prestName, dateDue: ctx.dateDue,
        showSection2: false, showSection3: true, forWord: fmt === 'word'
    });
    if (fmt === 'word') {
        _execDownloadAsWord(html, `Fiche_Suivi_${ctx.fnc.reference || ctx.fnc.id}.doc`);
    } else {
        const w = window.open('', '_blank'); (w as Window).document.write(html); (w as Window).document.close();
    }
}

export function _buildFicheHTML(aac: AacExec, opts: OptionsFiche): string {
    const { title, fnc, domaineName, prestName, dateDue, showSection2, showSection3, forWord } = opts;
    const crit = String(fnc.criticite || fnc.gravite || '').toLowerCase();
    // Zone à remplir à la main : quelques lignes réglées, ou une seule ligne.
    const zone = (lignes: number) => `<div class="a-remplir" style="min-height:${lignes * 7}mm;"></div>`;
    const ligne = () => `<div class="a-remplir" style="min-height:7mm;"></div>`;
    const rubrique = (libelle: string, contenu: string) => `<div class="rubrique">
        <div class="rubrique-titre">${libelle}</div>${contenu}</div>`;
    const cocher = (libelle: string) => `<div class="case"><span class="carre"></span>${libelle}</div>`;

    const corps = `
    ${docEntete()(title, fnc.reference || '', statutLisible(fnc.statut))}

    <div class="grille">
        ${_execDocChamp(te('provider'), esc(prestName || ''))}
        ${_execDocChamp(te('domaine_label'), esc(domaineName || ''))}
        ${_execDocChamp(te('criticite_label'), `<span class="etiquette crit-${escAttr(crit)}">${esc(fnc.criticite || fnc.gravite || '—')}</span>`)}
        ${_execDocChamp(te('date_ouverture'), _execDocJour(fnc.date_ouverture || fnc.date_creation))}
        ${_execDocChamp(te('delai_label'), `${esc(fnc.delai_solde || fnc.delai_correction || '—')} ${te('jours')}`)}
        ${_execDocChamp(te('date_due_label'), dateDue ? _execDocJour(dateDue) : '—')}
    </div>

    ${_execDocSection(`1. ${te('rappel_constatation')}`, `
        <h3>${te('ref_reglementaires_label')}</h3>
        ${_execDocTexte(fnc.ref_reglementaires || fnc.exigence_ref)}
        <h3>${te('description_constatation')}</h3>
        ${_execDocTexte(fnc.description || fnc.titre)}
        ${String(fnc.recommandation || '').trim() ? `<h3>${te('recommandation')}</h3>${_execDocTexte(fnc.recommandation)}` : ''}`)}

    ${showSection2 ? _execDocSection(
        `2. ${te('plan_actions_correctives')} <span class="mention">${te('a_completer_prestataire')}</span>`, `
        ${rubrique(te('item_cause'), zone(3))}
        ${rubrique(te('item_action_curative'), zone(3))}
        <div class="paire">
            ${rubrique(te('item_date_curative'), ligne())}
            ${rubrique(te('item_preuves_curative'), ligne())}
        </div>
        ${rubrique(te('item_action_corrective'), zone(3))}
        <div class="paire">
            ${rubrique(te('item_date_corrective'), ligne())}
            ${rubrique(te('item_preuves_corrective'), ligne())}
        </div>
        <div class="visa">
            <div><span>${te('visa_prestataire')}</span></div>
            <div><span>${te('date')}</span></div>
        </div>`) : ''}

    ${showSection3 ? _execDocSection(
        `3. ${te('evaluation_suivi_aac')}`, `
        <div class="paire">
            <div class="encadre">
                <h3 style="margin-top:0;">${te('acceptation_propositions')}</h3>
                ${cocher(te('pac_accepte'))}
                ${rubrique(te('date_acceptation'), ligne())}
            </div>
            <div class="encadre">
                <h3 style="margin-top:0;">${te('cloture_fnc')}</h3>
                ${cocher(te('mise_oeuvre_effective'))}
                <div class="paire">
                    ${rubrique(te('date_solde'), ligne())}
                    ${rubrique(te('solde_par'), ligne())}
                </div>
            </div>
        </div>
        ${rubrique(te('preuves_recueillies'), zone(2))}
        ${cocher(te('verifier_terrain'))}
        ${rubrique(te('commentaire_general_suivi'), zone(4))}
        <div class="visa">
            <div><span>${te('visa_inspecteur')}</span></div>
            <div><span>${te('date')}</span></div>
        </div>`) : ''}`;

    const stylesFiche = `
      .mention { text-transform: none; letter-spacing: 0; font-weight: 500; opacity: .85; }
      .rubrique { margin-top: 6px; }
      .rubrique-titre { font-size: 8pt; text-transform: uppercase; letter-spacing: .04em;
                        color: #5b6b7d; margin-bottom: 2px; }
      .a-remplir { border: 1px solid #c9d3de; border-radius: 3px; background:
                   repeating-linear-gradient(to bottom, transparent 0 6.5mm, #eef2f6 6.5mm 6.6mm); }
      .case { display: flex; align-items: center; gap: 6px; margin: 4px 0; font-size: 9.5pt; }
      .case .carre { width: 11px; height: 11px; border: 1.2px solid #5b6b7d; border-radius: 2px; flex: 0 0 auto; }
      .visa { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; margin-top: 12px; break-inside: avoid; }
      .visa div { border-top: 1px solid #98a5b3; padding-top: 3px; height: 18mm; }
      .visa span { font-size: 7.5pt; text-transform: uppercase; letter-spacing: .04em; color: #5b6b7d; }`;

    const impression = forWord ? ''
        : `<script>window.onload=()=>{setTimeout(()=>window.print(),400)};<\/script>`;
    const jour = new Date().toLocaleDateString('fr-FR');
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
    <title>${esc(title)} — ${esc(fnc.reference || '')}</title>
    <style>${docStyles()}${stylesFiche}</style></head><body>
    ${corps}
    <footer class="doc"><span>OASIS — ${esc((aac || {}).sigle || '')}</span><span>${esc(title)} · ${esc(fnc.reference || '')}</span><span>${jour}</span></footer>
    ${impression}
    </body></html>`;
}

// ── Téléchargement d'un document Word (.doc) composé en HTML ──
// Le module s'affiche dans une iframe, où le téléchargement d'une URL blob:
// est ignoré sans message selon le navigateur. Le document est donc posté au
// serveur, qui le renvoie en pièce jointe : une réponse HTTP ordinaire, que
// tous les navigateurs enregistrent.
// Enveloppe qui fait ouvrir un document HTML par Word.
export function _execHtmlVersWord(html: unknown): string {
    return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">'
        + String(html).replace(/^<!DOCTYPE[^>]*>/i, '').replace(/^<html[^>]*>/i, '');
}

export async function _execDownloadAsWord(html: unknown, filename: unknown): Promise<void> {
    const wordHtml = _execHtmlVersWord(html);
    try {
        const reponse = await fetch(`${execApiRacine()}/documents/word`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-OASIS-Request': '1' },
            body: JSON.stringify({ nom: filename, contenu: wordHtml }),
        });
        // 404 : la route n'est pas montée — serveur à redémarrer.
        if (reponse.status === 404) throw new Error(te('export_route_absente'));
        if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
        const { jeton } = (await reponse.json()) as { jeton?: unknown };
        // Réponse en pièce jointe : la page courante n'est pas quittée.
        window.location.href = `${execApiRacine()}/documents/word/${jeton}`;
    } catch (e) {
        console.error('Export Word :', e);
        toast((e && messageDe(e)) || te('err_telechargement'), 'error');
    }
}
