// OASIS — « Exécution de la Surveillance » (SURV) : les rapports transmis, et
// le document du rapport (ADR-003, 5.c — n° 5.f.160). Porté d'`exec-rapports.js`
// à la lettre ; les exports et les fiches sont dans `exportations.ts`.
//
// ── Document imprimé : français seulement, et c'est une décision ──
//
// Les libellés du document ne passent pas par la table de traduction, et n'ont
// pas à y passer : **la maîtrise d'ouvrage a tranché le 3 octobre 2026 — les
// documents eux-mêmes ne sont pas à traduire.** L'écran qui le compose est
// trilingue, le document qu'il produit ne l'est pas. Le garde-fou des
// traductions ne couvre que les écrans, et il n'a pas à être élargi ici.
import {
  api, badgeStatut, barreFiltres, dateLisible, esc, estPrestataire, execApiRacine, execEtat,
  fermerVolet, icones, intituleDuRapport, messageDe, ouvrirDossier, te, toast,
} from './partage';
import type { Dossier, RapportExec } from './partage';

/** Le dossier, tel que le document du rapport le lit. */
interface DossierRapport extends Dossier {
  notif_reference?: string; notif_nature?: string; ref_agrement?: string; prestataire_code?: string;
  notif_secteur_id?: string; notif_reference_activite?: string; notif_lieu?: string; notif_fait_a?: string;
  dates_activite?: string; notif_date_debut?: string; notif_date_fin?: string; equipe_inspection?: string;
  aspects_couverts?: string; notif_perimetre?: string; referentiel?: string; equipe_chef?: string;
  notif_interlocuteur_nom?: string; notif_interlocuteur?: string; notif_fonction_responsable?: string;
  description_activite?: string; synthese_points_forts?: string; synthese_points_faibles?: string;
  opportunites_amelioration?: string; resume_global_constatations?: string; conclusion?: string;
}
type DonneesRapport = ReturnType<typeof _execRapportDonnees>;

export function execRenderRapports(): string {
    // Only closed (transmitted) reports are listed on this page
    const allRapports = (execEtat().data.rapports || []).filter(r => r.statut === 'transmis');
    const F = execEtat().filters;
    const isPrest = estPrestataire();
    const prestataires = execEtat().data.prestataires || [];
    const secteurs = execEtat().data.secteurs || [];

    // Build prestataire -> secteur/domaine lookup
    const prestInfo: Record<string, { secteur_id: string; domaine_id: string | undefined }> = {};
    prestataires.forEach(p => {
        const sec = secteurs.find(s => s.id === p.secteur_id);
        prestInfo[String(p.id)] = { secteur_id: p.secteur_id || '', domaine_id: sec ? sec.domaine_id : '' };
    });

    let filtered = allRapports;
    if (F.domaine) filtered = filtered.filter(r => {
        const info = prestInfo[String(r.prestataire_id)];
        return (info && info.domaine_id === F.domaine) || r.prestataire_domaine_id === F.domaine;
    });
    if (F.secteur) filtered = filtered.filter(r => {
        const info = prestInfo[String(r.prestataire_id)];
        return info && info.secteur_id === F.secteur;
    });
    if (F.prestataire) filtered = filtered.filter(r => r.prestataire_id === F.prestataire);
    if (F.annee) filtered = filtered.filter(r => {
        const d = r.date_transmission || r.date_creation || '';
        return d.slice(0, 4) === String(F.annee);
    });
    if (F.trimestre) filtered = filtered.filter(r => {
        const d = r.date_transmission || r.date_creation || '';
        if (d.length < 7) return false;
        const m = parseInt(d.slice(5, 7));
        const t = Math.ceil(m / 3);
        return String(t) === String(F.trimestre);
    });
    if (F.search) {
        const s = F.search.toLowerCase();
        filtered = filtered.filter(r =>
            (r.reference || '').toLowerCase().includes(s) ||
            (r.titre || '').toLowerCase().includes(s) ||
            (r.prestataire_nom || '').toLowerCase().includes(s) ||
            (r.prestataire_domaine_nom || '').toLowerCase().includes(s)
        );
    }

    // Prestataire view: only show their own data and a restricted filter set
    const filterOpts = isPrest
        ? { showDomaine: false, showSecteur: false, showPrestataire: false, showStatut: false, showAnnee: true, showTrimestre: true, trimestreBoutons: true, showSearch: true }
        : { showDomaine: true, showSecteur: true, showPrestataire: true, showStatut: false, showAnnee: true, showTrimestre: true, trimestreBoutons: true, showSearch: true };

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${te('rapports')}</h2>
            <p style="color:var(--text-muted);">${te('rapports_closed_intro')}</p>
        </div>

        ${barreFiltres('execRenderPage()', filterOpts)}

        <div class="card">
          <div class="exec-etats-corps" style="padding:0 0.75rem 0.75rem;overflow-x:auto;">
            <table class="exec-data-table exec-compact-table exec-etats-table"
                style="font-size:0.8rem;table-layout:fixed;min-width:920px;">
                <thead>
                    <tr>
                        <th style="width:140px;">${te('ref_rapport')}</th>
                        <th>${te('titre_rapport')} & ${te('provider')}</th>
                        <th style="width:150px;">${te('domaine')}</th>
                        <th style="width:100px;">${te('date_transmission')}</th>
                        <th style="width:100px;">${te('statut')}</th>
                        <th style="width:110px;text-align:center;">${te('actions')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.length === 0 ? `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                    filtered.map(r => {
                        return `<tr>
                            <td><strong>${esc(r.reference || '')}</strong></td>
                            <td>
                                <div>${esc(r.titre || '')}</div>
                                <div style="font-size:0.78rem;color:var(--text-muted);">${esc(r.prestataire_nom || '')}${r.notification_ref ? ' | ' + esc(r.notification_ref) : ''}</div>
                            </td>
                            <td>${esc(r.prestataire_domaine_nom || r.prestataire_domaine_code || '-')}</td>
                            <td style="white-space:nowrap;">${dateLisible(r.date_transmission || '')}</td>
                            <td>${badgeStatut(r.statut)}</td>
                            <td class="exec-etats-actions">
                                <button class="btn btn-outline btn-sm" onclick="execDownloadRapport('${r.id}')" title="${te('apercu_pdf')}">
                                    ${icones().eye}
                                </button>
                                <a href="javascript:void(0)"
                                   onclick="execDownloadRapport('${r.id}', true)"
                                   title="${te('telecharger_pdf_identique')}"
                                   style="display:inline-flex;align-items:center;padding:5px 8px;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;color:#1e293b;text-decoration:none;cursor:pointer;transition:all 0.15s;"
                                   onmouseover="this.style.background='#e0f2fe';this.style.borderColor='#0284c7';"
                                   onmouseout="this.style.background='#f8fafc';this.style.borderColor='#e2e8f0';">
                                    <svg width="18" height="22" viewBox="0 0 24 24" fill="#dc2626" stroke="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6" fill="#fee2e2"/><text x="12" y="17" font-size="6" font-weight="700" fill="#fff" text-anchor="middle">PDF</text></svg>
                                </a>
                            </td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
          </div>
        </div>
    </div>`;
}

// ── Download a transmitted report as a printable HTML file ─────
export async function execDownloadRapport(rapportId: unknown, autoPrint?: unknown, retournerHtml?: unknown): Promise<string | undefined> {
    let rapport: RapportExec | null;
    try {
        rapport = (await api(`${execApiRacine()}/rapports/${rapportId}`)) as RapportExec | null;
    } catch (e) {
        console.error('Load rapport error:', e);
        toast((e && messageDe(e)) || te('err_chargement_rapport'), 'error');
        return;
    }
    if (!rapport) return;

    // Load dossier for full context
    let dossier: DossierRapport = execEtat().selectedDossier || {};
    if (rapport.dossier_id && rapport.dossier_id !== dossier.id) {
        try { dossier = (await api(`${execApiRacine()}/dossiers/${rapport.dossier_id}`)) as DossierRapport; } catch { /* use cached */ }
    }
    const d = _execRapportDonnees(rapport, dossier);

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>${esc(rapport.reference || 'Rapport')}</title>
<style>${_execRapportStyles()}</style>
</head><body>
${_execRapportBarre(rapport)}
<div id="report-content">
${_execRapportPrincipal(d)}

${_execRapportAnnexes(d)}
</div><!-- /#report-content -->
<script>
// Set document title to empty so the browser print header shows nothing
// (the URL/date may still appear unless user disables headers/footers in dialog).
try { document.title = ' '; } catch (e) {}
${autoPrint ? `// Auto-trigger print dialog (user picks "Save as PDF")
window.addEventListener('load', () => { setTimeout(() => { try { window.focus(); window.print(); } catch (e) {} }, 600); });` : ''}
<\/script>
</body></html>`;

    // Le même document sert à l'aperçu intégré : on le renvoie sur demande.
    if (retournerHtml) return html;
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
    toast(te('telecharger'), 'success');
    return html;
}

// Données du rapport, lues sur le rapport et sur son dossier.
export function _execRapportDonnees(rapport: RapportExec, dossier: DossierRapport) {
    const aac = execEtat().data.aac || {};
    const constatations = dossier.constatations || [];
    const logoImg = aac.logo_data ? `<img src="${aac.logo_data}" style="max-height:70px;">` : '';
    const notifRef = rapport.notification_ref || dossier.notif_reference || '';
    const natureActivite = dossier.notif_nature || 'Inspection';
    // « RAPPORT D’AUDIT » mais « RAPPORT DE SUIVI » : la liaison suit l'initiale.
    const nature = natureActivite.toUpperCase();
    const intituleRapport = intituleDuRapport(dossier,
        `RAPPORT ${/^[AEIOUYÀÂÉÈÊËÎÏÔÖÙÛÜ]/.test(nature) ? 'D’' : 'DE '}${nature}`);
    const prestNom = rapport.prestataire_nom || dossier.prestataire_nom || '';
    const prestCode = rapport.prestataire_code || dossier.prestataire_code || '';
    const refAgrement = dossier.ref_agrement || prestCode || '';
    const secteur = (() => {
        const sid = dossier.notif_secteur_id || '';
        const s = (execEtat().data.secteurs || []).find(x => x.id === sid);
        return s ? (s.code + ' - ' + s.nom) : sid;
    })();
    const refActivite = dossier.notif_reference_activite || notifRef || '';
    const lieu = dossier.notif_lieu || dossier.notif_fait_a || aac.ville || '';
    const dateExec = dossier.dates_activite || ((dossier.notif_date_debut || '') + (dossier.notif_date_fin ? (' au ' + dossier.notif_date_fin) : ''));
    const objet = dossier.objet_activite || dossier.notification_objet || '';

    // Équipe d'inspection - parse from dossier
    const equipeText = dossier.equipe_inspection || '';
    const equipeRows = equipeText.split('\n').filter(l => l.trim()).map(line => {
        const parts = line.split(/[;:,\-–—]+/).map(s => s.trim());
        return { nom: parts[0] || line.trim(), role: parts[1] || '' };
    });

    // Périmètre (aspects couverts)
    const perimetre = dossier.aspects_couverts || dossier.notif_perimetre || '';
    const perimetreLines = perimetre.split('\n').filter(l => l.trim());

    // Référentiel
    const referentiel = dossier.referentiel || '';
    const refLines = referentiel.split('\n').filter(l => l.trim());

    // Constatations count by criticité
    const nbCritique = constatations.filter(c => (c.criticite || '').toLowerCase().includes('critique')).length;
    const nbMajeure = constatations.filter(c => (c.criticite || '').toLowerCase().includes('majeur')).length;
    const nbMineure = constatations.filter(c => (c.criticite || '').toLowerCase().includes('mineur')).length;

    // Chef d'équipe
    const chefEquipe = dossier.equipe_chef || (equipeRows.length > 0 ? (equipeRows[0] as { nom: string }).nom : '');
    const interlocuteur = dossier.notif_interlocuteur_nom || dossier.notif_interlocuteur || '';
    const interlocuteurFonction = dossier.notif_fonction_responsable || '';
    return {
        rapport, dossier, aac, constatations, logoImg, notifRef, natureActivite, intituleRapport,
        prestNom, refAgrement, secteur, refActivite, lieu, dateExec, objet, equipeRows,
        perimetreLines, refLines, nbCritique, nbMajeure, nbMineure, chefEquipe, interlocuteur, interlocuteurFonction,
    };
}

// Feuille de style du rapport : l'aperçu à l'écran, puis l'impression.
export function _execRapportStyles(): string {
    return `
    @page { size: A4; margin: 2cm 1.5cm; }
    body { font-family: Calibri, 'Segoe UI', Arial, sans-serif; color: #111; font-size: 11pt; line-height: 1.45; margin: 0; padding: 0; }
    .page { max-width: 720px; margin: 0 auto; padding: 1.5cm; }
    /* Header */
    .doc-hdr { display: flex; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 0.5cm; }
    .doc-hdr-logo { flex: 0 0 180px; text-align: center; }
    .doc-hdr-logo img { max-height: 70px; }
    .doc-hdr-right { flex: 1; text-align: right; }
    .doc-hdr-title { font-size: 20pt; font-weight: 700; margin-bottom: 2px; }
    .doc-hdr-ref { color: #ee0000; font-weight: 700; font-size: 11pt; }
    .doc-hdr-notif { font-size: 10pt; color: #555; }
    .doc-hdr-admin { font-size: 10pt; text-align: center; color: #333; margin-top: 4px; }
    /* Info box */
    .info-box { background: #f2f2f2; border: 1px solid rgba(0,0,0,0.08); border-radius: 8px; padding: 12px 16px; margin-bottom: 1cm; }
    .info-box table { width: 100%; border-collapse: collapse; }
    .info-box td { padding: 3px 6px; font-size: 10.5pt; vertical-align: top; }
    .info-box .lbl { font-weight: 700; }
    .info-box .cat { font-weight: 700; color: #156082; font-size: 11pt; padding-bottom: 2px; }
    /* Sections */
    .sec-title { font-size: 13pt; font-weight: 700; margin: 1cm 0 0.3cm; padding-bottom: 4px; border-bottom: 1.5px solid #333; text-transform: uppercase; }
    .sub-label { font-weight: 700; margin: 0.3cm 0 0.1cm; font-size: 10.5pt; }
    p, li { font-size: 10.5pt; margin: 0.1cm 0; }
    ul { padding-left: 1.2em; margin: 0.15cm 0; }
    /* Tables */
    table.data-tbl { width: 100%; border-collapse: collapse; margin: 0.2cm 0 0.4cm; font-size: 10pt; }
    table.data-tbl th, table.data-tbl td { border: 1px solid #999; padding: 5px 8px; text-align: left; }
    table.data-tbl th { background: #e8e8e8; font-weight: 700; }
    /* SWOT */
    .swot-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.3cm; margin: 0.2cm 0 0.4cm; }
    .swot-box { background: #f9f9f9; border: 1px solid #ddd; border-radius: 4px; padding: 8px 10px; font-size: 10pt; }
    .swot-box strong { display: block; margin-bottom: 4px; color: #156082; }
    /* Signatures */
    .sig-block { margin-top: 1cm; }
    .sig-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0.5cm; text-align: center; font-size: 9.5pt; margin-top: 0.5cm; }
    .sig-item { padding-top: 0.5cm; }
    .sig-line { border-top: 1px solid #111; margin: 0.5cm auto 0; width: 80%; }
    /* Annexe */
    .page-break { page-break-before: always; }
    .annexe-title { font-size: 14pt; font-weight: 700; text-align: center; margin: 0.5cm 0 0.5cm; color: #156082; }
    .attestation { font-size: 10pt; line-height: 1.5; margin: 0.3cm 0; font-style: italic; }
    .visa-box { display: grid; grid-template-columns: 1fr 1fr; gap: 1cm; margin-top: 0.5cm; font-size: 10pt; }
    .visa-box .v-label { font-weight: 700; }
    @page { size: A4; margin: 10mm 12mm; }
    @media print {
        html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
        .page { padding: 0 !important; max-width: none !important; box-shadow: none !important; margin: 0 !important; background: #fff !important; }
        .page + .page { page-break-before: always; }
        .no-print, .preview-toolbar, .page-offset, #print-tip { display: none !important; visibility: hidden !important; height: 0 !important; }
        tr, .swot-box, .info-box, .sig-block, .visa-box { page-break-inside: avoid; break-inside: avoid; }
        .sec-title, .sub-label, .annexe-title { page-break-after: avoid; break-after: avoid; }
    }
    @media screen {
        body { background: #e5e5e5; }
        .page { background: #fff; box-shadow: 0 2px 10px rgba(0,0,0,.15); margin: 1cm auto; }
        .preview-toolbar { position: fixed; top: 0; left: 0; right: 0; z-index: 999; background: #1e293b; padding: 10px 20px; display: flex; align-items: center; gap: 10px; box-shadow: 0 2px 10px rgba(0,0,0,.4); }
        .preview-toolbar-title { color: #94a3b8; font-size: 13px; }
        .preview-toolbar-ref { color: #fff; font-weight: 700; font-size: 14px; margin-right: auto; }
        .preview-toolbar-spacer { flex: 1; }
        .preview-btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 16px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer; border: none; transition: background 0.15s; }
        .preview-btn-primary { background: #2563eb; color: #fff; }
        .preview-btn-primary:hover { background: #1d4ed8; }
        .preview-btn-success { background: #059669; color: #fff; }
        .preview-btn-success:hover { background: #047857; }
        .preview-btn-ghost { background: transparent; color: #94a3b8; border: 1px solid #334155; }
        .preview-btn-ghost:hover { background: #334155; color: #fff; }
        .preview-btn:disabled { opacity: 0.5; cursor: wait; }
        .preview-toolbar-status { color: #fbbf24; font-size: 12px; font-style: italic; margin-right: 6px; }
        .page-offset { height: 110px; }
    }
`;
}

// Barre d'outils de l'aperçu, masquée à l'impression.
export function _execRapportBarre(rapport: RapportExec): string {
    return `<div class="no-print preview-toolbar">
    <span class="preview-toolbar-title">${te('apercu_puce')}</span>
    <span class="preview-toolbar-ref">${esc(rapport.reference || 'Rapport')}</span>
    <button class="preview-btn preview-btn-success" onclick="window.print()" title="${te('astuce_enregistrer_pdf')}">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        ${te('telecharger_pdf')}
    </button>
    <button class="preview-btn preview-btn-ghost" onclick="window.close()">${te('fermer_croix')}</button>
</div>
<div id="print-tip" class="no-print" style="position:fixed;top:56px;left:0;right:0;z-index:998;background:#fef3c7;color:#92400e;padding:8px 20px;font-size:13px;border-bottom:1px solid #fbbf24;display:flex;align-items:center;gap:10px;">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
    <span><strong>Astuce :</strong> dans la boîte de dialogue, ouvrez « Plus de paramètres » et décochez « En-têtes et pieds de page » pour un PDF sans URL ni date (à faire une seule fois — votre navigateur retient le réglage).</span>
    <button onclick="this.parentElement.style.display='none'" style="margin-left:auto;background:transparent;border:none;color:#92400e;cursor:pointer;font-size:18px;font-weight:700;">×</button>
</div>
<div class="no-print page-offset"></div>`;
}

// Le corps du rapport : identification, introduction, synthèse, constatations,
// conclusion et signatures.
export function _execRapportPrincipal(d: DonneesRapport): string {
    const {
        rapport, dossier, aac, constatations, logoImg, notifRef, natureActivite, intituleRapport,
        prestNom, refAgrement, secteur, refActivite, lieu, dateExec, objet, equipeRows,
        perimetreLines, refLines, nbCritique, nbMajeure, nbMineure, chefEquipe, interlocuteur, interlocuteurFonction,
    } = d;
    return `<div class="page">
    <!-- HEADER -->
    <div class="doc-hdr">
        <div class="doc-hdr-logo">
            ${logoImg}
            <div class="doc-hdr-admin">${esc(aac.nom || '')}</div>
        </div>
        <div class="doc-hdr-right">
            <div class="doc-hdr-title">${esc(intituleRapport)}</div>
            <div class="doc-hdr-ref">${esc(rapport.reference || '')}</div>
            <div class="doc-hdr-notif">${notifRef ? 'Réf. Notification : ' + esc(notifRef) : ''}</div>
        </div>
    </div>

    <!-- INFO BOX -->
    <div class="info-box">
        <table>
            <tr><td class="cat" width="50%">Prestataire</td><td class="cat">Activité</td></tr>
            <tr><td><span class="lbl">Nom du prestataire</span> : ${esc(prestNom)}</td>
                <td><span class="lbl">Nature de l\u2019activité</span> : ${esc(natureActivite)}</td></tr>
            <tr><td><span class="lbl">Réf Agrément</span> : ${esc(refAgrement)}</td>
                <td><span class="lbl">Objet de l\u2019activité</span> : ${esc(objet)}</td></tr>
            <tr><td><span class="lbl">Lieu</span> : ${esc(lieu)}</td>
                <td><span class="lbl">Date d\u2019exécution</span> : ${esc(dateExec)}</td></tr>
            <tr><td><span class="lbl">Secteur d\u2019activité</span> : ${esc(secteur)}</td>
                <td><span class="lbl">Réf Activité</span> : ${esc(refActivite)}</td></tr>
        </table>
    </div>

    <!-- 1. INTRODUCTION -->
    <div class="sec-title">INTRODUCTION</div>
    <p class="sub-label">Description générale de l\u2019activité :</p>
    <p>${esc(dossier.description_activite || objet || '-')}</p>

    <p class="sub-label">Équipe d\u2019inspection :</p>
    ${equipeRows.length > 0 ? `<table class="data-tbl">
        <thead><tr><th>Nom et Prénom</th><th>Rôle</th></tr></thead>
        <tbody>${equipeRows.map(m => `<tr><td>${esc(m.nom)}</td><td>${esc(m.role)}</td></tr>`).join('')}</tbody>
    </table>` : '<p>-</p>'}

    <p class="sub-label">Périmètre de l\u2019activité :</p>
    ${perimetreLines.length > 0 ? `<ul>${perimetreLines.map(l => `<li><strong>${esc(l)}</strong></li>`).join('')}</ul>` : '<p>-</p>'}

    <p class="sub-label">Référentiel :</p>
    ${refLines.length > 0 ? `<ul>${refLines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '<p>-</p>'}

    <!-- 2. SYNTHESE ET RECOMMANDATIONS -->
    <div class="sec-title">SYNTHÈSE ET RECOMMANDATIONS</div>
    <div class="swot-grid">
        <div class="swot-box"><strong>Points Forts</strong>${esc(dossier.synthese_points_forts || '-')}</div>
        <div class="swot-box"><strong>Points Faibles</strong>${esc(dossier.synthese_points_faibles || '-')}</div>
    </div>
    <p class="sub-label">Opportunités d\u2019amélioration :</p>
    <p>${esc(dossier.opportunites_amelioration || '-')}</p>
    <p class="sub-label">Résumé global des constatations :</p>
    <p>${esc(dossier.resume_global_constatations || '-')}</p>

    <!-- 3. LISTE DES CONSTATATIONS -->
    <div class="sec-title">LISTE DES CONSTATATIONS</div>
    ${constatations.length === 0 ? `<p>${te('aucune_constatation')}</p>` : `
    <table class="data-tbl">
        <thead><tr><th>Réf</th><th>Criticité</th><th>Description</th><th>Statut</th></tr></thead>
        <tbody>${constatations.map(c => `<tr>
            <td>${esc(c.reference || '')}</td>
            <td>${esc(c.criticite || '')}</td>
            <td>${esc(c.description || '')}</td>
            <td>${esc(c.statut || '')}</td>
        </tr>`).join('')}</tbody>
    </table>
    <p style="font-size:9.5pt;color:#555;font-style:italic;">Note : La fiche détaillée de chaque constatation est jointe en Annexe B.</p>`}

    <!-- 4. CONCLUSION -->
    <div class="sec-title">CONCLUSION</div>
    <p>${esc(dossier.conclusion || '-')}</p>

    <!-- Signatures -->
    <div class="sig-block">
        <p>${esc(lieu)}, le _______________</p>
        ${equipeRows.length > 1 ? `<div class="sig-grid">
            ${equipeRows.slice(1).reverse().map(m => `<div class="sig-item">${esc(m.nom)}<div class="sig-line"></div></div>`).join('')}
        </div>` : ''}
        <div style="text-align:center;margin-top:0.7cm;">
            <p style="font-weight:700;">Le Chef d\u2019équipe</p>
            <p>${esc(chefEquipe)}</p>
            <div class="sig-line" style="width:200px;margin:0.5cm auto 0;"></div>
        </div>
    </div>
</div>`;
}

// Les annexes : fiche d'acceptation des constatations (A), fiches détaillées (B).
export function _execRapportAnnexes(d: DonneesRapport): string {
    const {
        rapport, dossier, aac, constatations, logoImg, notifRef, natureActivite, intituleRapport,
        prestNom, refAgrement, secteur, refActivite, lieu, dateExec, objet, equipeRows,
        perimetreLines, refLines, nbCritique, nbMajeure, nbMineure, chefEquipe, interlocuteur, interlocuteurFonction,
    } = d;
    return `<!-- ═══════ ANNEXE A ═══════ -->
<div class="page page-break">
    <div class="doc-hdr">
        <div class="doc-hdr-logo">${logoImg}<div class="doc-hdr-admin">${esc(aac.nom || '')}</div></div>
        <div class="doc-hdr-right">
            <div class="doc-hdr-title">${esc(intituleRapport)}</div>
            <div class="doc-hdr-ref">${esc(rapport.reference || '')}</div>
        </div>
    </div>
    <div class="annexe-title">ANNEXES AU RAPPORT</div>
    <div class="annexe-title" style="font-size:12pt;">Annexe A \u2013 Fiche d\u2019acceptation des constatations</div>

    <div class="info-box">
        <table>
            <tr><td class="cat" width="50%">Prestataire</td><td class="cat">Activité</td></tr>
            <tr><td><span class="lbl">Nom du prestataire</span> : ${esc(prestNom)}</td>
                <td><span class="lbl">Nature de l\u2019activité</span> : ${esc(natureActivite)}</td></tr>
            <tr><td><span class="lbl">Réf Agrément</span> : ${esc(refAgrement)}</td>
                <td><span class="lbl">Objet de l\u2019activité</span> : ${esc(objet)}</td></tr>
            <tr><td><span class="lbl">Lieu</span> : ${esc(lieu)}</td>
                <td><span class="lbl">Date d\u2019exécution</span> : ${esc(dateExec)}</td></tr>
            <tr><td><span class="lbl">Secteur d\u2019activité</span> : ${esc(secteur)}</td>
                <td><span class="lbl">Réf Activité</span> : ${esc(refActivite)}</td></tr>
        </table>
    </div>

    <p class="sub-label">Équipe d\u2019inspection :</p>
    ${equipeRows.length > 0 ? `<table class="data-tbl">
        <thead><tr><th>Nom et Prénom</th><th>Rôle</th></tr></thead>
        <tbody>${equipeRows.map(m => `<tr><td>${esc(m.nom)}</td><td>${esc(m.role)}</td></tr>`).join('')}</tbody>
    </table>` : ''}

    <p class="sub-label">Point Focal Prestataire :</p>
    <table class="data-tbl">
        <tr><td><strong>${esc(interlocuteur || '-')}</strong></td><td>${esc(interlocuteurFonction || '-')}</td></tr>
    </table>

    <p class="sub-label">Périmètre de l\u2019activité :</p>
    ${perimetreLines.length > 0 ? `<ul>${perimetreLines.map(l => `<li><strong>${esc(l)}</strong></li>`).join('')}</ul>` : '<p>-</p>'}

    <p class="sub-label">Résultat :</p>
    <table class="data-tbl">
        <tr><td><strong>Nombre de constatation Critique</strong></td><td>${nbCritique}</td></tr>
        <tr><td><strong>Nombre de constatation Majeure</strong></td><td>${nbMajeure}</td></tr>
        <tr><td><strong>Nombre de constatation Mineure</strong></td><td>${nbMineure}</td></tr>
        <tr><td><strong>Nombre Total de constatation</strong></td><td>${constatations.length}</td></tr>
    </table>

    <div style="margin-top:0.7cm;">
        <p class="sub-label">Visa du Chef d\u2019équipe</p>
        <p><strong>${esc(chefEquipe)}</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; __________________________</p>
    </div>

    <div style="margin-top:0.7cm;border-top:1px solid #ccc;padding-top:0.3cm;">
        <p class="sub-label">Visa d\u2019acceptation des constatations de la Personne habilitée du Prestataire</p>
        <p class="attestation">Nous attestons avoir pris connaissance des constatations relevées. Par ce visa, nous confirmons avoir accepté les constatations relevées. Un plan d\u2019action vous sera soumis dans les délais. Les preuves de mise en \u0153uvre de plans d\u2019actions acceptés seront transmises en vue de la clôture des constatations.</p>
        <p class="sub-label">Personne habilitée</p>
        <div class="visa-box">
            <div><span class="v-label">Nom :</span> _______________________</div>
            <div><span class="v-label">Date :</span> _______________________</div>
            <div><span class="v-label">Fonction :</span> ___________________</div>
            <div><span class="v-label">Visa :</span> ______________________</div>
        </div>
    </div>
</div>

<!-- ═══════ ANNEXE B ═══════ -->
${constatations.length > 0 ? `
<div class="page page-break">
    <div class="annexe-title">Annexe B - Fiches de Constatations Détaillées</div>
    ${constatations.map((c, idx) => `
    ${idx > 0 ? '<div class="page-break"></div>' : ''}
    <div style="margin-bottom:1cm;">
        <p style="font-weight:700;font-size:12pt;color:#156082;margin-bottom:0.3cm;">Fiche détaillée Constatation ${idx + 1} — ${esc(c.reference || '')}</p>
        <table class="data-tbl">
            <tr><td width="30%"><strong>Référence</strong></td><td>${esc(c.reference || '')}</td></tr>
            <tr><td><strong>Criticité</strong></td><td>${esc(c.criticite || '')}</td></tr>
            <tr><td><strong>Description</strong></td><td>${esc(c.description || '')}</td></tr>
            <tr><td><strong>Réf. Réglementaires</strong></td><td>${esc(c.ref_reglementaires || c.exigence_ref || '')}</td></tr>
            <tr><td><strong>Date d\u2019ouverture</strong></td><td>${esc(c.date_ouverture || '')}</td></tr>
            <tr><td><strong>Délai de correction</strong></td><td>${esc(c.delai_solde || c.delai_correction || '')} jours</td></tr>
            <tr><td><strong>Date due</strong></td><td>${esc(c.date_due_cloture || c.date_due || '')}</td></tr>
            <tr><td><strong>Statut</strong></td><td>${esc(c.statut || '')}</td></tr>
        </table>
    </div>`).join('')}
</div>` : ''}`;
}

export function execBackToValidation(dossierId: unknown): void {
    if (dossierId) {
        execEtat().dossierStep = 'validation';
        ouvrirDossier(dossierId, 'validation');
    } else {
        fermerVolet();
    }
}

export async function execSaveApercuComments(rapportId: unknown): Promise<void> {
    const ta = document.getElementById('apercu_commentaires') as HTMLTextAreaElement | null;
    if (!ta) return;
    try {
        await api(`${execApiRacine()}/rapports/${rapportId}/apercu-comments`, {
            method: 'PUT', body: JSON.stringify({ commentaires: ta.value })
        });
        toast(te('observations_enregistrees'), 'success');
    } catch (e) {
        console.error('Save apercu error:', e);
        toast(te('err_enregistrement'), 'error');
    }
}
