// OASIS — « Exécution de la Surveillance » (SURV) : la page des dossiers par
// organisme — en cours, clôturés, archivés (ADR-003, 5.c — n° 5.f.154).
//
// Converti de `public/modules/execution/js/exec-prestataires.js`, à la lettre :
// mêmes chaînes, mêmes replis, mêmes appels, dans le même ordre. Les noms des
// autres fichiers de l'écran sont lus par `partage.ts`, au moment de l'appel.
import type { Domaine, Dossier, NotificationExec, Prestataire, TriExec } from './partage';
import {
  api, badgeStatut, barreFiltres, confirmer, dateLisible, dessinerPage, esc, estAdmin, execApiRacine,
  execEtat, icones, rafraichir, te, toast,
} from './partage';

// ══════════════════════════════════════
//  5. PRESTATAIRES
// ══════════════════════════════════════

export function execRenderPrestataires(): string {
  const EXEC_STATE = execEtat();
  const prestataires = EXEC_STATE.data.prestataires || [];
  const domaines = EXEC_STATE.data.domaines || [];
  const dossiers = EXEC_STATE.data.dossiers || [];
  const notifications = EXEC_STATE.data.notifications || [];
  const F = EXEC_STATE.filters;
  const subTab = EXEC_STATE.dossierPageTab || 'en_cours';

  let filtered = prestataires;
  if (F.domaine) filtered = filtered.filter(p => p.domaine_id === F.domaine);
  if (F.secteur) filtered = filtered.filter(p => p.secteur_id === F.secteur);
  if (F.prestataire) filtered = filtered.filter(p => p.id === F.prestataire);
  if (F.search) {
    const s = F.search.toLowerCase();
    filtered = filtered.filter(p => (p.nom || '').toLowerCase().includes(s) || (p.code || '').toLowerCase().includes(s));
  }

  // Décompte par onglet : nombre de DOSSIERS (des prestataires filtrés).
  const filteredPrestIds = new Set(filtered.map(p => p.id));
  const scopedDoss = dossiers.filter(d => filteredPrestIds.has(d.prestataire_id));
  // ── Archivé se lit sur `archive`, jamais sur `statut` ──
  //
  // Les trois décomptes cherchaient `statut === 'archive'` — une convention
  // que **cette page était seule à connaître**, et que son propre bouton
  // d'archivage était seul à produire. Le module entier marque l'archivage
  // par le champ `archive` (`routes-etats.js`, l'onglet des archives des
  // États, le tableau de bord). Mesuré le 8 novembre 2026 : un dossier
  // clôturé puis archivé par la vraie route s'affichait ici dans
  // « Dossiers clôturés », et l'onglet « Dossiers Archivés » annonçait zéro.
  //
  // Un dossier archivé sort donc des deux premiers onglets, quel qu'ait été
  // son statut : c'est ce que « archivé » veut dire.
  const _archive = (d: Dossier): boolean => Number(d.archive) === 1;
  const enCoursCount = scopedDoss.filter(d => d.statut !== 'cloture' && !_archive(d)).length;
  const cloturesCount = scopedDoss.filter(d => d.statut === 'cloture' && !_archive(d)).length;
  const archivesCount = scopedDoss.filter(d => _archive(d)).length;

  const subTabs = [
    { id: 'en_cours', label: `Dossiers en cours (${enCoursCount})` },
    { id: 'clotures', label: `Dossiers clôturés (${cloturesCount})` },
    { id: 'archives', label: `Dossiers Archivés (${archivesCount})` },
  ];

  let content = '';
  if (subTab === 'en_cours') {
    content = _renderDossiersEnCours(filtered, dossiers, notifications, domaines);
  } else if (subTab === 'clotures') {
    content = _renderDossiersClotures(filtered, dossiers, notifications, domaines);
  } else if (subTab === 'archives') {
    content = _renderDossiersArchives(filtered, dossiers, domaines);
  }

  return `
    <div class="page-content">
        <div class="page-header" style="margin-bottom:0.4rem;">
            <h2 style="margin:0;">${te('prestataires')}</h2>
        </div>

        ${barreFiltres('execRenderPage()', { showSecteur: true, showPrestataire: true, showStatut: false })}

        <div class="exec-workflow-tabs" style="margin-bottom:0.5rem;">
            ${subTabs.map(t => `<button class="exec-tab ${subTab === t.id ? 'active' : ''}" onclick="EXEC_STATE.dossierPageTab='${t.id}';execRenderPage()">
                ${t.label}
            </button>`).join('')}
        </div>

        <div id="dossier_page_content" style="animation: execFadeIn 0.3s ease;">
            ${content}
        </div>
    </div>`;
}

// Tri de la table "Dossiers en cours" (regroupée par domaine).
export function execSortDossiersEnCours(col: string): void {
  const EXEC_STATE = execEtat();
  const s = EXEC_STATE.dossierEnCoursSort || (EXEC_STATE.dossierEnCoursSort = { col: 'date', dir: 'asc' });
  if (s.col === col) { s.dir = s.dir === 'asc' ? 'desc' : 'asc'; }
  else { s.col = col; s.dir = 'asc'; }
  dessinerPage();
}

// Deux mécaniques que les trois tables répétaient à l'identique : l'index des
// organismes et le regroupement par domaine. Elles sont écrites une fois. Le
// tri, le nom de domaine et l'en-tête restent dans chaque table, comme
// l'ancien les écrivait.
type Groupes = Record<string, Dossier[]>;
const _prestById = (prestataires: Prestataire[]): Record<string, Prestataire> => {
  const prestById: Record<string, Prestataire> = {};
  prestataires.forEach(p => { prestById[p.id as string] = p; });
  return prestById;
};
const _grouper = (list: Dossier[], prestById: Record<string, Prestataire>): Groupes => {
  const groups: Groupes = {};
  list.forEach(d => {
    const domId = (prestById[d.prestataire_id as string] || {}).domaine_id || '';
    (groups[domId] = groups[domId] || []).push(d);
  });
  return groups;
};

export function _renderDossiersEnCours(prestataires: Prestataire[], dossiers: Dossier[], notifications: NotificationExec[], domaines: Domaine[]): string {
  const EXEC_STATE = execEtat();
  const sort: TriExec = EXEC_STATE.dossierEnCoursSort || (EXEC_STATE.dossierEnCoursSort = { col: 'date', dir: 'asc' });
  const prestById = _prestById(prestataires);
  // Dossiers en cours des prestataires filtrés
  const enCours = dossiers.filter(d => d.statut !== 'cloture' && Number(d.archive) !== 1 && prestById[d.prestataire_id as string]);
  if (enCours.length === 0) return `<div class="card"><p style="color:var(--text-muted);">${te('no_data')}</p></div>`;
  // Regroupement par domaine (domaine de rattachement du prestataire)
  const groups = _grouper(enCours, prestById);
  const _domNom = (id: string): string => (domaines.find(x => x.id === id) || {}).nom || 'Domaine non défini';
  const domIds = Object.keys(groups).sort((a, b) => _domNom(a).localeCompare(_domNom(b)));
  const _val = (d: Dossier, col: string): string => {
    const p = prestById[d.prestataire_id as string] || {};
    if (col === 'ref') return (d.reference || d.id || '').toLowerCase();
    if (col === 'prest') return (d.prestataire_nom || p.nom || '').toLowerCase();
    if (col === 'objet') return (d.notification_objet || d.objet_activite || '').toLowerCase();
    if (col === 'date') return d.date_debut_execution || d.date_creation || '';
    if (col === 'statut') return (d.statut || '').toLowerCase();
    return '';
  };
  const sortList = (list: Dossier[]): Dossier[] => {
    const s = [...list].sort((a, b) => { const va = _val(a, sort.col), vb = _val(b, sort.col); return va < vb ? -1 : va > vb ? 1 : 0; });
    return sort.dir === 'desc' ? s.reverse() : s;
  };
  const arrow = (col: string): string => sort.col === col ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
  const th = (col: string, label: string, extra?: string): string => `<th style="cursor:pointer;${extra || ''}" onclick="execSortDossiersEnCours('${col}')">${label}${arrow(col)}</th>`;

  return domIds.map(domId => {
    const rows = sortList(groups[domId] as Dossier[]);
    return `
        <div class="card" style="margin-bottom:0.5rem;padding:0.6rem 0.75rem;overflow-x:auto;">
            <div style="margin-bottom:0.35rem;"><strong style="font-size:1rem;">${esc(_domNom(domId))}</strong></div>
            <table class="exec-data-table exec-compact-table" style="margin-bottom:0;table-layout:fixed;min-width:760px;">
                <thead><tr>
                    ${th('ref', te('reference'), 'width:130px;')}
                    ${th('prest', te('provider'), 'width:150px;')}
                    ${th('objet', te('objet'))}
                    ${th('date', te('date_debut'), 'width:125px;')}
                    ${th('statut', te('status'), 'width:115px;')}
                    <th style="width:90px;text-align:center;">${te('actions')}</th>
                </tr></thead>
                <tbody>
                    ${rows.map(d => `<tr>
                        <td><strong>${esc(d.reference || d.id)}</strong></td>
                        <td>${esc(d.prestataire_nom || (prestById[d.prestataire_id as string] || {}).nom || '')}</td>
                        <td>${esc(d.notification_objet || d.objet_activite || '')}</td>
                        <td style="white-space:nowrap;">${dateLisible(d.date_debut_execution || d.date_creation)}</td>
                        <td>${badgeStatut(d.statut)}</td>
                        <td style="text-align:center;white-space:nowrap;"><button class="btn btn-sm btn-outline" onclick="execOpenDossierSlider('${d.id}','realisation')" title="${te('ouvrir_dossier')}">${icones().openFolder}</button></td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>`;
  }).join('');
}

// Tri des tables "Dossiers clôturés" / "Dossiers archivés" (regroupées par domaine).
export function execSortDossiersClotures(col: string): void {
  const EXEC_STATE = execEtat();
  const s = EXEC_STATE.dossierCloturesSort || (EXEC_STATE.dossierCloturesSort = { col: 'date', dir: 'asc' });
  if (s.col === col) { s.dir = s.dir === 'asc' ? 'desc' : 'asc'; }
  else { s.col = col; s.dir = 'asc'; }
  dessinerPage();
}
export function execSortDossiersArchives(col: string): void {
  const EXEC_STATE = execEtat();
  const s = EXEC_STATE.dossierArchivesSort || (EXEC_STATE.dossierArchivesSort = { col: 'date', dir: 'asc' });
  if (s.col === col) { s.dir = s.dir === 'asc' ? 'desc' : 'asc'; }
  else { s.col = col; s.dir = 'asc'; }
  dessinerPage();
}

export function _renderDossiersClotures(prestataires: Prestataire[], dossiers: Dossier[], notifications: NotificationExec[], domaines: Domaine[]): string {
  const EXEC_STATE = execEtat();
  const sort: TriExec = EXEC_STATE.dossierCloturesSort || (EXEC_STATE.dossierCloturesSort = { col: 'date', dir: 'asc' });
  const prestById = _prestById(prestataires);
  const list = dossiers.filter(d => d.statut === 'cloture' && Number(d.archive) !== 1 && prestById[d.prestataire_id as string]);
  if (list.length === 0) return `<div class="card"><p style="color:var(--text-muted);">${te('no_data')}</p></div>`;
  const groups = _grouper(list, prestById);
  const _domNom = (id: string): string => (domaines.find(x => x.id === id) || {}).nom || 'Domaine non défini';
  const domIds = Object.keys(groups).sort((a, b) => _domNom(a).localeCompare(_domNom(b)));
  const _val = (d: Dossier, col: string): string => {
    const p = prestById[d.prestataire_id as string] || {};
    const rn: NotificationExec = notifications.find(n => n.id === d.notification_id) || {};
    if (col === 'ref') return (d.reference || d.id || '').toLowerCase();
    if (col === 'prest') return (d.prestataire_nom || p.nom || '').toLowerCase();
    if (col === 'notif') return (rn.reference || '').toLowerCase();
    if (col === 'objet') return (d.notification_objet || d.objet_activite || rn.objet_activite || '').toLowerCase();
    if (col === 'date') return d.date_fin_execution || '';
    if (col === 'statut') return (d.statut || '').toLowerCase();
    return '';
  };
  const sortList = (l: Dossier[]): Dossier[] => {
    const s = [...l].sort((a, b) => { const va = _val(a, sort.col), vb = _val(b, sort.col); return va < vb ? -1 : va > vb ? 1 : 0; });
    return sort.dir === 'desc' ? s.reverse() : s;
  };
  const arrow = (col: string): string => sort.col === col ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
  const th = (col: string, label: string, extra?: string): string => `<th style="cursor:pointer;${extra || ''}" onclick="execSortDossiersClotures('${col}')">${label}${arrow(col)}</th>`;

  return domIds.map(domId => {
    const rows = sortList(groups[domId] as Dossier[]);
    return `
        <div class="card" style="margin-bottom:0.5rem;padding:0.6rem 0.75rem;overflow-x:auto;">
            <div style="margin-bottom:0.35rem;"><strong style="font-size:1rem;">${esc(_domNom(domId))}</strong></div>
            <table class="exec-data-table exec-compact-table" style="margin-bottom:0;table-layout:fixed;min-width:760px;">
                <thead><tr>
                    ${th('ref', te('reference'), 'width:130px;')}
                    ${th('prest', te('provider'), 'width:150px;')}
                    ${th('objet', te('objet'))}
                    ${th('date', 'Date clôture', 'width:125px;')}
                    ${th('statut', te('status'), 'width:115px;')}
                    <th style="width:110px;text-align:center;">${te('actions')}</th>
                </tr></thead>
                <tbody>
                    ${rows.map(d => {
                      const relNotif: NotificationExec = notifications.find(n => n.id === d.notification_id) || {};
                      return `<tr>
                        <td><strong>${esc(d.reference || d.id)}</strong></td>
                        <td>${esc(d.prestataire_nom || (prestById[d.prestataire_id as string] || {}).nom || '')}</td>
                        <td>${esc(d.notification_objet || d.objet_activite || relNotif.objet_activite || '')}</td>
                        <td style="white-space:nowrap;">${dateLisible(d.date_fin_execution || '')}</td>
                        <td>${badgeStatut(d.statut)}</td>
                        <td style="text-align:center;white-space:nowrap;"><div class="exec-cellule-boutons serre">
                            <button class="btn btn-sm btn-outline" onclick="execOpenDossierSlider('${d.id}','notification')" title="${te('ouvrir_dossier')}">${icones().openFolder}</button>
                            ${estAdmin() ? `<button class="btn btn-sm btn-outline" style="color:var(--exec-accent);border-color:var(--exec-accent);" onclick="execArchiveDossier('${d.id}')" title="Archiver">${icones().folder}</button>` : ''}
                        </div></td>
                    </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>`;
  }).join('');
}

export function _renderDossiersArchives(prestataires: Prestataire[], dossiers: Dossier[], domaines: Domaine[]): string {
  const EXEC_STATE = execEtat();
  const sort: TriExec = EXEC_STATE.dossierArchivesSort || (EXEC_STATE.dossierArchivesSort = { col: 'date', dir: 'asc' });
  const prestById = _prestById(prestataires);
  const list = dossiers.filter(d => Number(d.archive) === 1 && prestById[d.prestataire_id as string]);
  if (list.length === 0) return `<div class="card"><p style="color:var(--text-muted);">${te('no_data')}</p></div>`;
  const groups = _grouper(list, prestById);
  const _domNom = (id: string): string => (domaines.find(x => x.id === id) || {}).nom || 'Domaine non défini';
  const domIds = Object.keys(groups).sort((a, b) => _domNom(a).localeCompare(_domNom(b)));
  const _val = (d: Dossier, col: string): string => {
    const p = prestById[d.prestataire_id as string] || {};
    if (col === 'ref') return (d.reference || d.id || '').toLowerCase();
    if (col === 'prest') return (d.prestataire_nom || p.nom || '').toLowerCase();
    if (col === 'objet') return (d.notification_objet || d.objet_activite || '').toLowerCase();
    if (col === 'date') return d.date_fin_execution || '';
    return '';
  };
  const sortList = (l: Dossier[]): Dossier[] => {
    const s = [...l].sort((a, b) => { const va = _val(a, sort.col), vb = _val(b, sort.col); return va < vb ? -1 : va > vb ? 1 : 0; });
    return sort.dir === 'desc' ? s.reverse() : s;
  };
  const arrow = (col: string): string => sort.col === col ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
  const th = (col: string, label: string, extra?: string): string => `<th style="cursor:pointer;${extra || ''}" onclick="execSortDossiersArchives('${col}')">${label}${arrow(col)}</th>`;

  return domIds.map(domId => {
    const rows = sortList(groups[domId] as Dossier[]);
    return `
        <div class="card" style="margin-bottom:0.5rem;padding:0.6rem 0.75rem;overflow-x:auto;">
            <div style="margin-bottom:0.35rem;"><strong style="font-size:1rem;">${esc(_domNom(domId))}</strong></div>
            <table class="exec-data-table exec-compact-table" style="margin-bottom:0;table-layout:fixed;min-width:760px;">
                <thead><tr>
                    ${th('ref', te('reference'), 'width:130px;')}
                    ${th('prest', te('provider'), 'width:150px;')}
                    ${th('objet', te('objet'))}
                    ${th('date', 'Date clôture', 'width:125px;')}
                    <th style="width:90px;text-align:center;">${te('actions')}</th>
                </tr></thead>
                <tbody>
                    ${rows.map(d => `<tr>
                        <td><strong>${esc(d.reference || d.id)}</strong></td>
                        <td>${esc(d.prestataire_nom || (prestById[d.prestataire_id as string] || {}).nom || '')}</td>
                        <td>${esc(d.notification_objet || d.objet_activite || '')}</td>
                        <td style="white-space:nowrap;">${dateLisible(d.date_fin_execution || '')}</td>
                        <td style="text-align:center;white-space:nowrap;"><button class="btn btn-sm btn-outline" onclick="execOpenDossierSlider('${d.id}','notification')" title="${te('ouvrir_dossier')}">${icones().openFolder}</button></td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>`;
  }).join('');
}

// ── Archiver un dossier : la route qui garde, et non le PUT qui écrase ──
//
// Ce geste écrivait `PUT /dossiers/:id` avec `{ statut: 'archive' }` — le PUT
// générique, qui recopie dans l'enregistrement **tout** ce qu'on lui donne sans
// rien vérifier. Mesuré le 8 novembre 2026 sur un dossier clôturé :
//
//   · `statut` passait de `cloture` à `archive` — **le statut réel était
//     détruit**, et plus rien ne disait si le dossier avait été clos ou laissé
//     ouvert ;
//   · `archive` restait absent, alors que c'est le champ que tout le module
//     lit — l'onglet des archives des États le lit (`Number(d.archive) === 1`)
//     et n'a jamais lu `statut === 'archive'` ;
//   · `date_archivage` et `archive_par` restaient vides : archivé par personne,
//     à aucune date ;
//   · et les deux gardes de la vraie route tombaient — la réserve au
//     super-administrateur, et l'exigence qu'un dossier soit clôturé avant
//     d'être archivé.
//
// `PUT /dossiers/:id/archiver` (`src/modules/execution/routes-etats.js`) fait
// les quatre choses correctement. La même mesure l'a vérifié : statut conservé,
// `archive: 1`, date et auteur posés.
//
// *Un statut n'est pas un drapeau. Les confondre perd celui des deux qui porte
// le sens.*
export async function execArchiveDossier(dossierId: unknown): Promise<void> {
  if (!await confirmer(te('confirmer_archiver_dossier'))) return;
  try {
    await api(`${execApiRacine()}/dossiers/${dossierId}/archiver`, { method: 'PUT', body: '{}' });
    await rafraichir();
    toast(te('dossier_archive_ok'), 'success');
    dessinerPage();
  } catch (e) {
    console.error('Archive dossier error:', e);
    toast(te('err_archivage'), 'error');
  }
}
