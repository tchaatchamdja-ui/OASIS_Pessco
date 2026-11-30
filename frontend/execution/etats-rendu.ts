// OASIS — « Exécution de la Surveillance » (SURV) : le menu « États » — ses
// tables et ses cinq onglets (ADR-003, 5.c — n° 5.f.167).
//
// Portage, à la lettre, d'`exec-etats.js`, dont l'en-tête disait : là où
// « Déclenchement » et « Dossiers » présentaient chacun une facette du
// circuit, ce menu donne la situation d'ensemble — ce qui reste à déclencher,
// ce qui est engagé, ce qui est clos, ce qui est archivé. Les délais du
// processus (menu Paramètres) fondent les alertes de retard.
import {
  dateLisible, dateLisibleDe, esc, escAttr, escAttrDe, escFonction, estAdmin, icones, jour, statutProcessus, te, traduireDe,
} from './partage';
import { EXEC_ETATS, execEtatsBadgeDelai, execEtatsJoursRestants, execEtatsPeutAdministrer, execEtatsPlus } from './etats-delais';
import { execEtatsRepartir } from './etats-repartition';
import type { ColonneEtat, LigneEtat, RepartitionEtats } from './etats-types';

// ══════════════════════════════════════
//  Rendu
// ══════════════════════════════════════
// Les tables des états reprennent le format de la table des activités
// (menu « Activités de Supervision ») : même densité, largeurs fixes sauf
// l'Objet, qui prend ce qui reste. Elles logent en 920 px, sans défilement
// horizontal barre latérale dépliée dès un écran de 1280 px.
export function execEtatsTableau(colonnes: ColonneEtat[], lignesHtml: string, vide?: string): string {
  if (!lignesHtml) return `<p class="exec-etats-vide">${escFonction()(vide || te('no_data'))}</p>`;
  return `<div class="exec-etats-corps" style="padding:0 0.75rem 0.75rem;overflow-x:auto;">
    <table class="exec-data-table exec-compact-table exec-etats-table"
      style="font-size:0.8rem;table-layout:fixed;min-width:920px;">
      <thead><tr>${colonnes.map((c) => {
        const style = [c.largeur ? `width:${c.largeur}` : '', c.centre ? 'text-align:center' : '']
          .filter(Boolean).join(';');
        return `<th${style ? ` style="${style};"` : ''}>${esc(c.titre)}</th>`;
      }).join('')}</tr></thead>
      <tbody>${lignesHtml}</tbody>
    </table>
  </div>`;
}

export const execEtatsPeriode = (l: LigneEtat): string => `<span class="exec-etats-date">${dateLisible(l.debut)} →</span> `
  + `<span class="exec-etats-date">${dateLisible(l.fin)}</span>`;

const execEtatsOuvrir = (l: LigneEtat) => `execOpenActiviteProcessus('${l.planId}','${l.activiteId}')`;

// ── Onglet 1 : activités à déclencher ──
export function execEtatsPanA_declencher(R: RepartitionEtats): string {
  const lignes = R.aDeclencher.map((l) => `
    <tr class="exec-act-row" style="cursor:pointer;"
        onclick="if(!event.target.closest('button'))${execEtatsOuvrir(l)}">
      <td>${esc(l.prestataire || '—')}</td>
      <td>${esc(l.objet || '—')}</td>
      <td class="exec-etats-date">${dateLisible(l.debut)}</td>
      <td class="exec-etats-date">${l.limite ? dateLisibleDe()(jour(l.limite)) : '—'}</td>
      <td>${execEtatsBadgeDelai(l.jours)}</td>
      <td>${esc(l.responsable || '—')}</td>
      <td style="text-align:center;white-space:nowrap;">
        <button class="btn btn-sm btn-outline" onclick="execEtatsRappel('${l.planId}','${l.activiteId}')">
          ${icones().bell || ''} Rappel
        </button>
      </td>
    </tr>`).join('');
  return `
    <div class="card">
      <h3>${te('activites_a_notifier')} <span class="exec-etats-compte">${R.aDeclencher.length}</span></h3>
      <p class="exec-etats-intro">
        Activités planifiées non encore déclenchées, dont la date de début tombe dans les
        ${EXEC_ETATS.delais.horizon_a_declencher} prochains mois. L'échéance de déclenchement
        précède le début de ${EXEC_ETATS.delais.notification_avant_activite} jours.
      </p>
      ${execEtatsTableau([
        { titre: te('provider'), largeur: '130px' }, { titre: te('objet') },
        { titre: te('debut'), largeur: '95px' }, { titre: te('etats_col_a_notifier'), largeur: '100px' },
        { titre: te('etats_col_delai_notif'), largeur: '110px' }, { titre: te('responsable'), largeur: '130px' },
        { titre: te('actions'), largeur: '115px', centre: true },
      ], lignes, te('etats_vide_a_declencher'))}
    </div>`;
}

// ── Onglet 2 : activités en cours ──
export const EXEC_ETATS_SECTIONS = [
  // Les intitulés sont des clés de traduction : l'écran les rend dans la
  // langue de l'agent.
  { cle: 'brouillons', titre: 'etats_sec_brouillons', echeance: 'etats_ech_declenchement' },
  { cle: 'validation_notif', titre: 'etats_sec_validation_notif', echeance: 'etats_ech_a_valider' },
  { cle: 'confirmation', titre: 'etats_sec_confirmation', echeance: 'etats_ech_a_confirmer' },
  { cle: 'rapport', titre: 'etats_sec_rapport', echeance: 'etats_ech_a_soumettre' },
  { cle: 'validation_rapport', titre: 'etats_sec_validation_rapport', echeance: 'etats_ech_a_valider' },
  { cle: 'transmission', titre: 'etats_sec_transmission', echeance: 'etats_ech_a_transmettre' },
  { cle: 'cloture', titre: 'etats_sec_cloture', echeance: 'etats_ech_a_cloturer' },
];

export function execEtatsPanEn_cours(R: RepartitionEtats): string {
  return EXEC_ETATS_SECTIONS.map((s) => {
    const items = R.enCours[s.cle] || [];
    const retard = items.filter((l) => l.jours !== null && (l.jours as number) < 0).length;
    const lignes = items.map((l) => `
      <tr class="exec-act-row" style="cursor:pointer;"
          onclick="if(!event.target.closest('button'))${execEtatsOuvrir(l)}">
        <td>${esc(l.prestataire || '—')}</td>
        <td>${esc(l.objet || '—')}</td>
        <td>${esc((l.notif && l.notif.reference) || '—')}</td>
        <td>${execEtatsPeriode(l)}</td>
        <td>${execEtatsBadgeDelai(l.jours)}</td>
        <td style="text-align:center;white-space:nowrap;">
          <button class="btn btn-sm btn-outline" onclick="execEtatsRappel('${l.planId}','${l.activiteId}','${escAttrDe()(te(s.titre))}')">
            ${icones().bell || ''} Rappel
          </button>
        </td>
      </tr>`).join('');
    // Chaque section est un volet : on déplie ce qui appelle une action.
    const ouvert = EXEC_ETATS.ouvertes[s.cle] !== undefined
      ? EXEC_ETATS.ouvertes[s.cle] : items.length > 0;
    return `
      <details class="card exec-etats-section" ${ouvert ? 'open' : ''}
        ontoggle="EXEC_ETATS.ouvertes['${s.cle}']=this.open;">
        <summary>
          <span class="exec-etats-chevron">${icones().chevronDown || ''}</span>
          <span class="exec-etats-titre">${escFonction()(te(s.titre))}</span>
          <span class="exec-etats-compte${items.length > 1 ? ' alerte' : ''}">${items.length}</span>
          ${retard ? `<span class="exec-etats-compte retard">${retard} en retard</span>` : ''}
        </summary>
        <div class="exec-etats-section-corps">
          ${execEtatsTableau([
            { titre: te('provider'), largeur: '130px' }, { titre: te('objet') },
            { titre: te('reference'), largeur: '130px' }, { titre: te('etats_col_periode'), largeur: '110px' },
            { titre: te(s.echeance), largeur: '125px' }, { titre: te('actions'), largeur: '115px', centre: true },
          ], lignes, te('etats_rien_attente'))}
        </div>
      </details>`;
  }).join('');
}

// ── Onglet 2 : activités en cours ──
// Tout ce qui est déclenché et pas encore clos : on y consulte le processus et
// son historique, on arrête un circuit qui ne peut pas se poursuivre, on
// archive ce qui est arrêté, et le super-administrateur peut supprimer.
export function execEtatsPanEn_vie(R: RepartitionEtats): string {
  // ── Qui voit la suppression définitive ──
  //
  // `execEtatsEstSuperadmin()` jusqu'au 8 novembre 2026, parce que la route
  // l'exigeait. Elle demande désormais le **gestionnaire du module, dans la
  // portée de l'activité** (n° 5.f.75) : la garde d'écran suit, sans quoi la
  // maîtrise d'ouvrage aurait confié un droit que rien n'offre.
  //
  // *Elle reste grossière, et c'est le partage que ce module a choisi* : le
  // client ne connaît que le meilleur privilège, jamais les portées — « le
  // serveur revérifie ». Un gestionnaire verra donc le geste sur une activité
  // hors de sa portée, et recevra un refus qui nomme la portée.
  const peutDetruire = estAdmin();
  const administre = execEtatsPeutAdministrer();
  const lignes = R.enVie.map((l) => {
    const n = l.notif || {};
    const etape = statutProcessus(l.notif, l.dossier);
    return `
      <tr class="exec-act-row${l.arretee ? ' exec-etats-arretee' : ''}" style="cursor:pointer;"
          onclick="if(!event.target.closest('button'))${execEtatsOuvrir(l)}">
        <td>${esc(l.prestataire || '—')}</td>
        <td>${esc(l.objet || '—')}</td>
        <td>${esc(n.reference || '—')}</td>
        <td>${execEtatsPeriode(l)}</td>
        <td>${l.arretee
          ? `<span class="exec-statut-etape arrete" title="${escAttr(n.motif_arret || '')}">${te('arrete_badge')}</span>`
          : etape}</td>
        <td class="exec-etats-actions">
          <button class="btn btn-sm btn-outline btn-icon-only" onclick="${execEtatsOuvrir(l)}"
            title="${te('consulter_processus')}" aria-label="${te('consulter_processus')}">${icones().eye || ''}</button>
          <button class="btn btn-sm btn-outline btn-icon-only" onclick="execProcHistorique('${l.planId}','${l.activiteId}')"
            title="${te('historique')}" aria-label="${te('historique')}">${icones().clock || ''}</button>
          ${administre ? (l.arretee
            ? `<button class="btn btn-sm btn-outline btn-icon-only" onclick="execEtatsReprendre('${n.id}')"
                 title="${te('reprendre_processus')}" aria-label="${te('reprendre_processus')}">${icones().refresh || icones().back || ''}</button>
               <button class="btn btn-sm btn-primary btn-icon-only" onclick="execEtatsArchiverActivite('${n.id}',true)"
                 title="${te('archiver_activite')}" aria-label="${te('archiver_activite')}">${icones().folder || ''}</button>`
            : `<button class="btn btn-sm btn-icon-only exec-btn-rejet" onclick="execEtatsArreter('${n.id}')"
                 title="${te('arreter_processus')}" aria-label="${te('arreter_processus')}">${icones().close || '✕'}</button>`) : ''}
          ${peutDetruire ? `<button class="btn btn-sm btn-icon-only exec-btn-rejet" onclick="execEtatsSupprimer('${n.id}')"
            title="${te('supprimer_activite_btn')}" aria-label="${te('supprimer_activite_btn')}">${icones().delete || icones().trash || '🗑'}</button>` : ''}
        </td>
      </tr>`;
  }).join('');
  const arretees = R.enVie.filter((l) => l.arretee).length;
  return `
    <div class="card">
      <h3>${te('activites_en_cours_titre')}
        <span class="exec-etats-compte${R.enVie.length > 1 ? ' alerte' : ''}">${R.enVie.length}</span>
        ${arretees ? `<span class="exec-etats-compte retard">${arretees} arrêtée${arretees > 1 ? 's' : ''}</span>` : ''}
      </h3>
      <p class="exec-etats-intro">
        Activités déclenchées dont le circuit n'est pas clôturé. Un processus qui ne peut pas
        se poursuivre s'arrête : il reste consultable et peut être archivé, ou repris.
      </p>
      ${execEtatsTableau([
        { titre: te('provider'), largeur: '130px' }, { titre: te('objet') },
        { titre: te('reference'), largeur: '130px' }, { titre: te('etats_col_periode'), largeur: '110px' },
        { titre: te('etape'), largeur: '115px' },
        { titre: te('etats_col_consultation'), largeur: '170px', centre: true },
      ], lignes, te('etats_vide_en_cours'))}
    </div>`;
}

// ── Onglets 4 et 5 : clôturées, archivées ──
export function execEtatsPanClos(items: LigneEtat[], archivees: boolean): string {
  const ligneDe = (l: LigneEtat): string => {
    // Une activité archivée par son plan peut n'avoir jamais été déclenchée :
    // ni dossier, ni rapport, ni date de clôture à afficher.
    const d = l.dossier || null;
    const rapport = (l.rapports || []).find((r) => r.statut === 'transmis') || (l.rapports || [])[0];
    const dateArchivage = l.planArchive ? l.planArchiveLe : (d && d.date_archivage);
    const dateCloture = d ? (d.date_fin_execution || d.date_maj) : '';
    return `
      <tr class="exec-act-row"${d ? ' style="cursor:pointer;"' : ''}
          ${d ? `onclick="if(!event.target.closest('button'))${execEtatsOuvrir(l)}"` : ''}>
        <td>${esc(l.prestataire || '—')}</td>
        <td>${esc(l.objet || '—')}</td>
        <td>${execEtatsPeriode(l)}</td>
        <td>${d ? esc(d.reference || '') : '<span style="color:var(--text-muted);">' + te('non_declenchee') + '</span>'}</td>
        <td>${rapport ? esc(rapport.reference || '') : '—'}</td>
        <td>${dateArchivage || dateCloture ? dateLisible(archivees ? dateArchivage : dateCloture) : '—'}</td>
        ${archivees ? '' : `<td>${execEtatsBadgeDelai(execEtatsJoursRestants(
          execEtatsPlus(dateCloture, EXEC_ETATS.delais.archivage_apres_cloture)))}</td>`}
        <td class="exec-etats-actions">
          ${d ? `<button class="btn btn-sm btn-outline btn-icon-only" onclick="${execEtatsOuvrir(l)}"
            title="${te('consulter_dossier')}" aria-label="${te('consulter_dossier')}">${icones().eye || ''}</button>` : ''}
          ${rapport ? `<button class="btn btn-sm btn-outline btn-icon-only" onclick="execPreviewRapport('${rapport.id}')"
            title="${te('rapport_col')}" aria-label="${te('rapport_col')}">${icones().rapports || ''}</button>` : ''}
          <button class="btn btn-sm btn-outline btn-icon-only" onclick="execProcHistorique('${l.planId}','${l.activiteId}')"
            title="${te('historique')}" aria-label="${te('historique')}">${icones().clock || ''}</button>
          ${(execEtatsPeutAdministrer() && d && !l.planArchive) ? `<button class="btn btn-sm btn-icon-only ${archivees ? 'btn-outline' : 'btn-primary'}"
            onclick="execEtatsArchiver('${d.id}',${archivees ? 'false' : 'true'})"
            title="${escAttrDe()(te(archivees ? 'etats_desarchiver' : 'archiver'))}" aria-label="${escAttrDe()(te(archivees ? 'etats_desarchiver' : 'archiver'))}">
            ${(archivees ? icones().back : icones().folder) || ''}</button>` : ''}
          ${(archivees && execEtatsPeutAdministrer() && (l.planArchive || (!d && l.notif))) ? `<button class="btn btn-sm btn-outline btn-icon-only"
            onclick="execEtatsDesarchiverActivite('${l.activiteId}',${l.planArchive ? 'true' : 'false'})"
            title="${te('desarchiver_activite')}" aria-label="${te('desarchiver_activite')}">
            ${icones().back || ''}</button>` : ''}
        </td>
      </tr>`;
  };

  const colonnes: ColonneEtat[] = [
    // Huit colonnes : l'objet prend ce qui reste, pour que la consultation
    // reste visible sans faire défiler la table.
    { titre: te('provider'), largeur: '115px' }, { titre: te('objet') },
    { titre: te('etats_col_periode'), largeur: '110px' }, { titre: te('dossier'), largeur: '115px' },
    { titre: te('rapport_col'), largeur: '115px' },
    { titre: te(archivees ? 'etats_col_archive_le' : 'etats_col_cloture_le'), largeur: '95px' },
    ...(archivees ? [] : [{ titre: te('etats_col_a_archiver'), largeur: '110px' }]),
    { titre: te('etats_col_consultation'), largeur: '140px', centre: true },
  ];
  const intro = archivees
    ? te('etats_intro_archivees')
    : te('etats_intro_a_archiver', EXEC_ETATS.delais.archivage_apres_cloture);

  // Les archives se lisent par plan : une activité rangée se retrouve par le
  // plan qui la portait, « Autres Activités » tenant lieu de plan pour celles
  // qui n'en avaient pas.
  let corps;
  if (archivees) {
    const groupes = new Map<string, { nom: string; lignes: LigneEtat[]; le: string }>();
    items.forEach((l) => {
      const cle = l.planId || 'hors-plan';
      if (!groupes.has(cle)) {
        groupes.set(cle, { nom: l.planNom || (l.horsPlan ? te('etats_autres_activites') : '—'), lignes: [], le: '' });
      }
      const g = groupes.get(cle)!;
      g.lignes.push(l);
      // Deux plans peuvent porter le même intitulé : la date d'archivage les
      // distingue, et dit quand le lot a été rangé.
      const le = l.planArchiveLe || (l.dossier || {}).date_archivage || '';
      if (le && (!g.le || le > g.le)) g.le = le;
    });
    // « Autres Activités » ferme la marche : les plans d'abord, par nom.
    const ordre = [...groupes.entries()].sort((a, b) => {
      if (a[0] === 'hors-plan') return 1;
      if (b[0] === 'hors-plan') return -1;
      return a[1].nom.localeCompare(b[1].nom);
    });
    // Chaque plan se replie : les archives s'accumulent, on n'ouvre que le lot
    // qu'on vient consulter. Le premier groupe reste déplié.
    corps = ordre.length
      ? ordre.map(([cle, g], i) => {
        const parPlan = cle !== 'hors-plan' && g.lignes.some((l) => l.planArchive);
        return `
        <div class="exec-etats-groupe${i === 0 ? ' ouvert' : ''}">
          <h4 class="exec-etats-groupe-titre" onclick="execEtatsGroupeToggle(this)">
            <span class="exec-etats-groupe-chevron">${icones().chevronDown || '▾'}</span>
            ${cle === 'hors-plan' ? (icones().trigger || '') : (icones().plans || '')}
            <span>${esc(g.nom)}</span>
            <span class="exec-etats-compte">${g.lignes.length}</span>
            ${g.le ? `<span class="exec-etats-groupe-date">${traduireDe()('etats_archive_le_court', dateLisible(g.le))}</span>` : ''}
            ${(parPlan && execEtatsPeutAdministrer()) ? `<button class="btn btn-sm btn-outline exec-etats-desarchiver"
              onclick="event.stopPropagation();execEtatsDesarchiverPlan('${cle}')"
              title="${te('sortir_des_archives')}">
              ${icones().back || ''} ${te('etats_desarchiver_plan')}</button>` : ''}
          </h4>
          <div class="exec-etats-groupe-corps">
            ${execEtatsTableau(colonnes, g.lignes.map(ligneDe).join(''), te('etats_vide_archivees'))}
          </div>
        </div>`;
      }).join('')
      : execEtatsTableau(colonnes, '', te('etats_vide_archivees'));
  } else {
    corps = execEtatsTableau(colonnes, items.map(ligneDe).join(''),
      te('etats_vide_a_archiver'));
  }

  return `
    <div class="card">
      <h3>${te(archivees ? 'etats_onglet_archivees' : 'etats_onglet_cloturees')}
        <span class="exec-etats-compte">${items.length}</span></h3>
      <p class="exec-etats-intro">${intro}</p>
      ${corps}
    </div>`;
}

export function execRenderEtats(): string {
  const R = execEtatsRepartir();
  // Deux comptes au bandeau : ce qui reste à déclencher, et ce qui a passé
  // son échéance. Une activité à déclencher déjà en retard ne paraît que dans
  // le second — sans quoi elle serait comptée deux fois.
  const enRetard = (l: LigneEtat): boolean => l.jours !== null && (l.jours as number) < 0;
  const retards = Object.values(R.enCours)
    .reduce((n, x) => n + x.filter(enRetard).length, 0)
    + R.aDeclencher.filter(enRetard).length;
  const aDeclencher = R.aDeclencher.filter((l) => !enRetard(l)).length;

  // Barre des sous-menus : les intitulés seuls. Chaque panneau redonne son
  // compte en tête de section, où il se lit à côté de ce qu'il dénombre ;
  // dans la barre, la pastille se glissait devant l'intitulé dès qu'un rang
  // se repliait.
  const onglets = [
    { cle: 'a_declencher', titre: te('etats_onglet_a_declencher') },
    { cle: 'en_vie', titre: te('etats_onglet_en_cours') },
    { cle: 'en_cours', titre: te('etats_onglet_actions') },
    { cle: 'cloturees', titre: te('etats_onglet_cloturees') },
    { cle: 'archivees', titre: te('etats_onglet_archivees') },
  ];
  const barre = `<div class="exec-workflow-tabs exec-tabs-serrees">
    <div class="exec-tabs-rang">${onglets.map((o) => `
    <button class="exec-tab ${EXEC_ETATS.sub === o.cle ? 'active' : ''}"
      onclick="EXEC_ETATS.sub='${o.cle}';execRenderPage();">
      ${esc(o.titre)}
    </button>`).join('')}</div>
  </div>`;

  let corps = '';
  if (EXEC_ETATS.sub === 'en_vie') corps = execEtatsPanEn_vie(R);
  else if (EXEC_ETATS.sub === 'en_cours') corps = execEtatsPanEn_cours(R);
  else if (EXEC_ETATS.sub === 'cloturees') corps = execEtatsPanClos(R.cloturees, false);
  else if (EXEC_ETATS.sub === 'archivees') corps = execEtatsPanClos(R.archivees, true);
  else corps = execEtatsPanA_declencher(R);

  return `
    <div class="page-content exec-etats">
      <div class="page-header">
        <h2>${te('etats_titre')}</h2>
        ${aDeclencher ? `<span class="exec-etats-alerte a-declencher">${
          te(aDeclencher > 1 ? 'etats_alerte_declencher_n' : 'etats_alerte_declencher_un', aDeclencher)}</span>` : ''}
        ${retards ? `<span class="exec-etats-alerte">${
          te(retards > 1 ? 'etats_alerte_retard_n' : 'etats_alerte_retard_un', retards)}</span>` : ''}
      </div>
      ${barre}
      ${corps}
    </div>`;
}
