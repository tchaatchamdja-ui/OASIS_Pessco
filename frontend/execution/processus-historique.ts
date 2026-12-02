// OASIS — « Exécution de la Surveillance » (SURV) : l'historique d'une
// activité, et le groupe des activités hors plan dans la page des activités —
// sa table, sa reprise en brouillon et son archivage (ADR-003, 5.c —
// n° 5.f.171).
//
// Porté à la lettre depuis `exec-processus.js`.
import { avancement, dateLisible, esc, escAttrDe, execApiRacine, dessinerPage, icones, notifDeActivite, peutContribuer, peutValider, rafraichir, te, toastDe } from './partage';
import { apiDe, messageOpt } from './partage-constatations';
import { dateHeureValeur, etatProc } from './partage-processus';
import { dans, execProcEtat, execProcStatutBadge } from './processus-etat';
import { execShowSlider } from './processus-coiffe';
import { execProcConfirmer } from './processus-actions';
import type { DossierProc, EtapeHistorique, JalonProc, NotifProc, RapportProc } from './processus-types';
import type { FiltresExec } from './types';

/** Garde ce qui est vrai — `filter(Boolean)`. */
const garder = (x: unknown): x is JalonProc => Boolean(x);

// ══════════════════════════════════════
//  Historique d'une activité
// ══════════════════════════════════════
// L'historique suit le fil du processus : une section par étape, et sous
// chacune les sous-étapes attendues, datées et signées. Ce qui n'est pas
// encore advenu reste visible, en attente : on lit d'un coup d'œil où en est
// l'activité et ce qu'il reste à faire.
export function execProcNomActeur(id: string | undefined): string {
  if (!id) return '';
  const gens = [...(etatProc().data.inspecteurs || []), ...(etatProc().data.users || [])];
  const u = gens.find((x) => x.id === id || x.username === id || x.email === id);
  if (u) return `${u.prenom || ''} ${u.nom || ''}`.trim() || u.username || id;
  const moi = etatProc().user || {};
  if (id === moi.id || id === moi.username) return `${moi.prenom || ''} ${moi.nom || ''}`.trim() || id;
  return id;
}

export function execProcHistoriqueEtapes(notif: NotifProc | null | undefined, dossier: DossierProc | null | undefined, rapports: RapportProc[] | null | undefined): EtapeHistorique[] {
  const n = notif || {} as NotifProc;
  const d = dossier || {} as DossierProc;
  const versions = (rapports || []).slice()
    .sort((a, b) => (a.version || 0) - (b.version || 0));
  // À la lettre : l'ancien comptait aussi les versions soumises, sans les lire.
  versions.filter((r) => dans(['soumis', 'valide', 'transmis'], r.statut));
  const valides = versions.filter((r) => dans(['valide', 'transmis'], r.statut));
  const transmis = versions.filter((r) => r.statut === 'transmis');
  // `detail` porte une référence ; `alerte` un motif de rejet ou de renvoi,
  // qui se lit autrement.
  const j = (date: string | undefined, libelle: string, acteur: string | undefined, detail?: string, alerte?: boolean): JalonProc => ({
    date: date || '', libelle, acteur: execProcNomActeur(acteur),
    detail: detail || '', alerte: !!alerte,
  });

  return [
    {
      id: 'notification', titre: te('proc_etape_notification'),
      sous: [
        {
          nom: te('proc_sous_soumission'),
          jalons: [
            notif && j(n.date_creation, te('proc_histo_notif_creee'), n.created_by),
            n.date_rejet && j(n.date_rejet, te('proc_histo_renvoyee'), n.rejete_par, n.motif_rejet, true),
            n.date_soumission && j(n.date_soumission, te('proc_histo_soumise'), n.created_by),
          ].filter(garder),
        },
        {
          nom: te('proc_sous_validation'),
          jalons: [n.date_validation && j(n.date_validation, te('proc_histo_validee'), n.validateur_id)].filter(garder),
        },
        {
          nom: te('proc_sous_transmission'),
          jalons: [n.date_envoi && j(n.date_envoi, te('proc_histo_transmise'), n.envoye_par)].filter(garder),
        },
      ],
    },
    {
      id: 'confirmation', titre: te('proc_etape_confirmation'),
      sous: [{
        nom: te('proc_echanges_accord'),
        jalons: [n.date_accord && j(n.date_accord, te('activite_confirmee_titre'), n.acte_par,
          n.reference_activite ? `Réf. activité ${n.reference_activite}` : '')].filter(garder),
      }],
    },
    {
      id: 'realisation', titre: te('proc_etape_realisation'),
      sous: [{
        nom: te('proc_execution_terrain'),
        jalons: [
          d.id && j(d.date_creation || d.date_ouverture, te('proc_dossier_ouvert'), d.created_by, d.reference),
          d.realisation_closed && j(d.date_maj, te('proc_execution_cloturee'), d.created_by),
        ].filter(garder),
      }],
    },
    {
      id: 'rapport', titre: te('proc_etape_rapport'),
      sous: [{
        nom: te('proc_redaction_soumission'),
        jalons: versions.flatMap((r) => [
          j(r.date_creation, `Version v${r.version || 1} rédigée`, r.created_by || r.auteur_nom, r.reference),
          r.observations_retour && j(r.date_maj, `Version v${r.version || 1} renvoyée en rédaction`, '', r.observations_retour, true),
          dans(['soumis', 'valide', 'transmis'], r.statut)
            && j(d.date_soumission, `Version v${r.version || 1} soumise à validation`, r.created_by),
        ].filter(garder)),
      }],
    },
    {
      id: 'validation', titre: te('proc_etape_validation'),
      sous: [{
        nom: te('proc_sous_validation'),
        jalons: valides.map((r) => j(r.date_validation, `Rapport ${r.reference || ''} validé`, r.valide_par)),
      }],
    },
    {
      id: 'transmission', titre: te('proc_etape_transmission'),
      sous: [
        {
          nom: te('proc_sous_transmission'),
          jalons: transmis.map((r) => j(r.date_transmission, `Rapport ${r.reference || ''} transmis au prestataire`, r.transmis_par)),
        },
        {
          nom: te('proc_cloture'),
          jalons: [d.statut === 'cloture' && j(d.date_fin_execution || d.date_maj, te('proc_dossier_cloture'), d.created_by)].filter(garder),
        },
      ],
    },
  ];
}

export function execProcHistorique(planId: string, activiteId: string): void {
  const horsPlan = planId === 'hors-plan';
  const notifs = etatProc().data.notifications || [];
  const notif = horsPlan
    ? notifs.find((n) => n.id === activiteId) || null
    : notifDeActivite(activiteId, notifs) as NotifProc | null | undefined;
  const dossier = notif ? (etatProc().data.dossiers || []).find((d) => d.notification_id === notif.id) : null;
  const rapports = dossier
    ? (etatProc().data.rapports || []).filter((r) => r.dossier_id === dossier.id) : [];

  const plans = etatProc().data.plansValidesPlanif || etatProc().data.plansValides || [];
  const plan = horsPlan ? null : plans.find((p) => p.id === planId);
  const act = plan ? (plan.activites || []).find((a) => a.id === activiteId) : null;
  const objet = (act && (act.objet || act.description)) || (notif && notif.objet_activite) || '';
  const prestataire = (act && act.prestataire_nom) || (notif && notif.prestataire_nom) || '';

  const etat = execProcEtat(notif, dossier ? { ...dossier, rapports } : null);
  const etapes = execProcHistoriqueEtapes(notif, dossier, rapports);

  const corps = etapes.map((e) => {
    const faite = etat.faites[e.id];
    const courante = etat.courante === e.id;
    const classe = ['exec-histo-etape', faite ? 'faite' : '', courante ? 'courante' : ''].filter(Boolean).join(' ');
    const sous = e.sous.map((s) => `
      <div class="exec-histo-sous${s.jalons.length ? '' : ' vide'}">
        <div class="exec-histo-sous-nom">${esc(s.nom)}</div>
        ${s.jalons.length ? s.jalons.map((x) => {
          const avecHeure = x.date ? dateHeureValeur() : undefined;
          return `
          <div class="exec-histo-jalon">
            <span class="exec-histo-date">${x.date ? (avecHeure ? avecHeure(x.date) : dateLisible(x.date)) : '—'}</span>
            <span class="exec-histo-libelle">${esc(x.libelle)}</span>
            ${x.acteur ? `<span class="exec-histo-acteur">${esc(x.acteur)}</span>` : ''}
            ${x.detail ? `<span class="exec-histo-detail${x.alerte ? ' alerte' : ''}">${esc(x.detail)}</span>` : ''}
          </div>`;
        }).join('') : `<div class="exec-histo-attente">${te('proc_en_attente')}</div>`}
      </div>`).join('');
    return `
      <section class="${classe}">
        <header>
          <span class="exec-histo-puce"></span>
          <h4>${esc(e.titre)}</h4>
          <span class="exec-histo-etat">${te(faite ? 'proc_franchie' : (courante ? 'en_cours_court' : 'proc_a_venir'))}</span>
        </header>
        <div class="exec-histo-sous-liste">${sous}</div>
      </section>`;
  }).join('');

  const bodyHtml = `
    <div class="exec-histo">
      <div class="exec-histo-entete">
        <div class="exec-histo-objet">${esc(objet || '—')}</div>
        <div class="exec-histo-meta">${esc(prestataire)}${notif && notif.reference ? ` · ${esc(notif.reference)}` : ''}${
          dossier && dossier.reference ? ` · ${esc(dossier.reference)}` : ''}</div>
      </div>
      ${corps}
      <div class="exec-histo-fin ${etat.cloture ? 'clos' : ''}">${te(etat.cloture ? 'proc_circuit_cloture' : 'proc_circuit_en_cours')}</div>
    </div>`;

  // L'historique se lit à côté de la liste : deux cinquièmes de l'écran.
  execShowSlider(`${icones().clock} ${te('historique')}`, bodyHtml, '', 'two-fifths');
}

// La table du plan appelle l'écran hérité : il cède la place à celui-ci.
// Il le lit **sur `window`, en toutes lettres**, comme l'ancien.
export function execShowActiviteHistorique(activiteId: string, planId: string): void {
  return window.execProcHistorique!(planId, activiteId);
}

// Reprise d'une activité hors plan : tant que sa notification n'est pas partie
// — elle est encore en brouillon — les renseignements de déclenchement se
// corrigent. Passée la soumission, le circuit est engagé et le bouton se ferme.
export function _execHpBoutonModifier(n: NotifProc): string {
  if (!peutContribuer()) return '';
  const ouvert = !n.statut || n.statut === 'brouillon';
  return `<button class="btn-icon" ${ouvert ? '' : 'disabled'}
    ${ouvert ? `onclick="execProcNouvelleActivite('${n.id}')"` : ''}
    title="${escAttrDe()(ouvert ? te('edit') : te('hp_modif_fermee'))}" aria-label="${escAttrDe()(ouvert ? te('edit') : te('hp_modif_fermee'))}">${icones().edit}</button>`;
}

// Groupe « Activités Hors Planification » : les activités déclenchées
// hors plan. La section reste à sa place sous les plans même vide — son
// absence laisserait croire que le module ne les accueille pas.
export function execProcGroupeHorsPlan(F: FiltresExec): string {
  // Les activités hors plan archivées quittent la page, comme les activités
  // d'un plan archivé : elles se consultent au menu États.
  const notifs = (etatProc().data.notifications || [])
    .filter((n) => n.hors_plan && Number(n.archive) !== 1);
  const dossiers = etatProc().data.dossiers || [];

  let lignes = notifs;
  if (F && F.annee) lignes = lignes.filter((n) => String(n.annee) === String(F.annee));
  if (F && F.domaine) lignes = lignes.filter((n) => n.domaine_id === F.domaine);
  if (F && F.prestataire) lignes = lignes.filter((n) => n.prestataire_id === F.prestataire);
  if (F && F.search) {
    const q = F.search.toLowerCase();
    lignes = lignes.filter((n) => `${n.objet_activite || ''} ${n.prestataire_nom || ''} ${n.reference || ''}`
      .toLowerCase().includes(q));
  }

  // Responsable de l'activité : l'inspecteur désigné au déclenchement.
  const respMap: Record<string, string> = {};
  (etatProc().data.inspecteurs || []).forEach((i) => {
    respMap[i.id as string] = `${i.prenom || ''} ${i.nom || ''}`.trim();
  });

  const corps = lignes.length ? lignes.map((n) => {
    const dos = dossiers.find((d) => d.notification_id === n.id);
    return `<tr class="exec-act-row" style="cursor:pointer;"
        onclick="if(!event.target.closest('button'))execOpenActiviteProcessus('hors-plan','${n.id}')"
        title="${te('ouvrir_processus')}">
      <td>${esc(n.prestataire_nom || '')}</td>
      <td>${esc(n.objet_activite || '')}</td>
      <td style="white-space:nowrap;">${dateLisible(n.date_activite)}</td>
      <td style="white-space:nowrap;">${dateLisible(n.date_fin_effective)}</td>
      <td>${esc(respMap[n.responsable_id as string] || '-')}</td>
      <td>${typeof window.execAvancementBadge === 'function' ? window.execAvancementBadge(n, dos) : ''}</td>
      <td>${execProcStatutBadge(n, dos)}</td>
      <td style="white-space:nowrap;text-align:center;">
        ${_execHpBoutonModifier(n)}
        <button class="btn-icon" onclick="execProcHistorique('hors-plan','${n.id}')" title="${te('historique')}" aria-label="${te('historique')}">${icones().clock}</button>
      </td>
    </tr>`;
  }).join('') : `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:1rem;">${te('no_data')}</td></tr>`;

  // Bandeau à deux lignes, comme celui d'un plan : le titre et les commandes
  // en tête, le décompte du périmètre en dessous.
  const nbPrest = new Set(lignes.map((n) => n.prestataire_id).filter(Boolean)).size;
  const realisees = lignes.filter((n) => avancement(n,
    dossiers.find((d) => d.notification_id === n.id) || null) === 'realisee').length;
  const taux = lignes.length ? Math.round((realisees / lignes.length) * 100) : 0;

  return `
  <div class="card expanded" style="margin-bottom:0.75rem;">
    <div class="exec-accordion-header exec-plan-entete exec-plan-entete-hp"
         onclick="this.parentElement.classList.toggle('expanded')">
      <div class="exec-plan-entete-titre">
        <span class="exec-form-section-chevron">${icones().chevronDown}</span>
        ${icones().trigger || ''} <span>${te('activites_hors_plan')}</span>
        <span class="exec-plan-entete-actions" onclick="event.stopPropagation();">
          ${peutValider() && lignes.length ? `<button class="btn btn-sm btn-outline"
            onclick="execArchiverHorsPlan()"
            title="${escAttrDe()(te('archiver_hors_plan'))}">${icones().folder || ''} ${te('archiver')}</button>` : ''}
        </span>
      </div>
      <div class="exec-plan-entete-infos">
        <span>${te('nb_prestataires')}: <strong>${nbPrest}</strong></span>
        <span>${te('nb_activites') || te('activites')}: <strong>${lignes.length}</strong></span>
        <span>${te('taux_realisation')}: <strong class="exec-plan-taux">${taux}%</strong></span>
      </div>
    </div>
    <div class="exec-accordion-body" style="padding:0 0.75rem 0.75rem;overflow-x:auto;">
      <table class="exec-data-table exec-compact-table" style="font-size:0.8rem;table-layout:fixed;min-width:920px;">
        <thead><tr>
          <th style="width:140px;">${te('provider')}</th>
          <th>${te('objet')}</th>
          <th style="width:100px;">${te('date_debut')}</th>
          <th style="width:100px;">${te('date_fin')}</th>
          <th style="width:130px;">${te('responsable')}</th>
          <th style="width:110px;">${te('avancement')}</th>
          <th style="width:115px;">${te('etape')}</th>
          <th style="width:80px;text-align:center;">${te('actions')}</th>
        </tr></thead>
        <tbody>${corps}</tbody>
      </table>
    </div>
  </div>`;
}

// Archivage du lot « Autres Activités » : le pendant, pour les activités hors
// plan, de l'archivage d'un plan de surveillance. Les constatations qui en
// sont issues poursuivent leur suivi.
export async function execArchiverHorsPlan(): Promise<void> {
  const lot = (etatProc().data.notifications || [])
    .filter((n) => n.hors_plan && Number(n.archive) !== 1);
  if (!lot.length) return;
  const ok = await execProcConfirmer({
    titre: te('archiver_hors_plan'),
    message: te('archiver_hors_plan_message').replace('{n}', String(lot.length)),
    libelle: te('archiver'),
  });
  if (!ok) return;
  try {
    await apiDe()(`${execApiRacine()}/activites-en-cours/hors-plan-archiver`, {
      method: 'PUT', body: JSON.stringify({ archive: true }),
    });
    await rafraichir();
    toastDe()(te('hors_plan_archive_ok'), 'success');
    dessinerPage();
  } catch (e) {
    toastDe()(messageOpt(e) || te('action_impossible'), 'error');
  }
}
