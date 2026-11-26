// OASIS — « Exécution de la Surveillance » (SURV) : le menu « Processus », les
// intervenants par secteur d'activité (ADR-003, 5.c — n° 5.f.157).
//
// Converti de `public/modules/execution/js/exec-processus-config.js`, à la
// lettre : mêmes chaînes, mêmes replis, mêmes appels, dans le même ordre. Les
// noms des autres fichiers de l'écran sont lus par `partage.ts`, au moment de
// l'appel ; l'état, les icônes et la racine de l'API, là où l'ancien les lisait.
//
// `EXEC_PROC_CFG` était une `const` du premier niveau, publiée aussi sur
// `window` : les `onchange` des filtres et la suite `surv-processus` la lisent
// par son nom. Le module la garde, et le sas la publie — le même objet. Les
// autres `const` du premier niveau, qu'aucun autre fichier ni aucune suite ne
// lit (mesuré), deviennent propres au module.
import {
  administreParc, api, confirmerProcessus, dessinerPage, esc, escAttr, execApiRacine, execEtat, fermerVolet,
  gouverneModule, icones, messageDe, ouvrirVolet, rolesEquipe, te, toast,
  type Domaine, type Poste, type Secteur,
} from './partage';

/** Un intervenant d'une étape, tel que le formulaire le compose. */
interface ActeurProc {
  role?: string;
  role_libre?: string;
  acteur_id?: string;
  acteur_nom?: string;
  poste_id?: string;
  poste_nom?: string;
  role_equipe?: string;
  role_equipe_nom?: string;
}

/** Un processus, tel que la route le rend. */
interface ProcessusCfg {
  id?: string;
  libelle?: string;
  type?: string;
  secteur_id?: string;
  domaine_id?: string;
  description?: string;
  acteurs?: Record<string, unknown>;
}

/** Une étape d'un circuit, et ses sous-étapes. */
interface EtapeCfg {
  id: string;
  label: string;
  sous: { id: string; label: string }[];
}

/** Un élément lu comme l'ancien le lisait : `(el || {}).value`. */
const valeur = (el: Element | null): string => ((el || {}) as { value?: string }).value || '';

/* ══════════════════════════════════════════════════════════════════════
   Menu « Processus » — intervenants par secteur d'activité.

   Un processus décrit, pour un secteur donné, qui agit à chaque étape (et
   sous-étape) du circuit d'une activité de surveillance ou du circuit d'une
   constatation. Le module n'impose pas la liste des acteurs : chaque étape
   porte les siens, choisis parmi les rôles courants ou nommés librement,
   parce que les organisations ne découpent pas les responsabilités de la
   même façon d'un secteur à l'autre.

   Réservé aux comptes SUPERADMIN et ADMIN du portail, et aux Gestionnaires
   du module.
   ────────────────────────────────────────────────────────────────────── */

export const EXEC_PROC_CFG: {
  liste: ProcessusCfg[];
  chargee: boolean;
  edite: ProcessusCfg | null;
  filtre: { type: string; secteur: string };
} = { liste: [], chargee: false, edite: null, filtre: { type: '', secteur: '' } };

// Rôles proposés par défaut. « Autre » ouvre un intitulé libre : la liste ne
// prétend pas couvrir toutes les organisations.
const EXEC_PROC_ROLES = [
  { id: 'responsable_activite', label: 'Responsable d’activité' },
  { id: 'validateur', label: 'Validateur' },
  { id: 'gestionnaire', label: 'Gestionnaire' },
  { id: 'hierarchie', label: 'Responsable hiérarchique' },
  { id: 'equipe_audit', label: 'Équipe d’audit / inspection' },
  { id: 'contributeur', label: 'Contributeur' },
  { id: 'observateur', label: 'Observateur' },
  { id: 'autre', label: 'Autre acteur' },
];

// Rôles tenus au sein de l'équipe qui mène l'activité. On ne désigne pas ici
// une personne : l'équipe est constituée activité par activité, le processus
// dit seulement quel rôle de l'équipe intervient à cette étape.
// La liste vient du paramètre « Équipe d'audit / inspection » — la même que
// celle proposée à l'étape Réalisation.
const _execProcRolesEquipe = (): { id: string; label: string }[] => rolesEquipe()
  .map((label) => ({ id: label, label }));

// Deux rôles se désignent autrement qu'en nommant une personne : le
// responsable hiérarchique par son poste à l'organigramme, l'équipe d'audit
// par le rôle qu'y tient l'intervenant.
const _execProcDesignation = (role: unknown): string => (role === 'hierarchie' ? 'poste'
  : (role === 'equipe_audit' ? 'equipe' : 'personne'));

// Postes de l'organigramme (Configuration → Organigramme du portail).
export function _execProcPostes(): Poste[] {
  return (execEtat().data.organisation || [])
    .slice()
    .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
}
const _execProcPosteLibelle = (o: Poste): string => `${o.poste || o.libelle || o.sigle || o.id}`
  + (o.sigle ? ` — ${o.sigle}` : '');

// Étapes et sous-étapes de chaque circuit. Les libellés viennent des mêmes
// tables que les fils d'avancement, pour que la configuration et l'écran de
// travail parlent le même langage.
export function _execProcCfgEtapes(type: unknown): EtapeCfg[] {
  if (type === 'constatation') {
    return [
      { id: 'preparation', label: 'Préparation', sous: [] },
      { id: 'validation', label: 'Validation', sous: [{ id: 'renvoi', label: 'Renvoi' }, { id: 'rejet', label: 'Rejet' }] },
      { id: 'transmission', label: 'Transmission', sous: [] },
      { id: 'pac_soumission', label: 'PAC — Soumission', sous: [] },
      { id: 'pac_acceptation', label: 'PAC — Acceptation', sous: [] },
      { id: 'pac_mise_oeuvre', label: 'PAC — Mise en œuvre', sous: [] },
      { id: 'pac_cloture', label: 'PAC — Clôture', sous: [] },
    ];
  }
  return [
    { id: 'notification', label: 'Notification', sous: [
      { id: 'soumission', label: 'Soumission' },
      { id: 'validation', label: 'Validation' },
      { id: 'transmission', label: 'Transmission' },
    ] },
    { id: 'confirmation', label: 'Confirmation', sous: [] },
    { id: 'realisation', label: 'Réalisation', sous: [] },
    { id: 'rapport', label: 'Rapport', sous: [] },
    { id: 'validation', label: 'Validation', sous: [] },
    { id: 'transmission', label: 'Transmission', sous: [] },
  ];
}

// Clé d'une case du tableau : « étape » ou « étape:sous-étape ».
const _execProcCle = (etape: string, sous?: string): string => (sous ? `${etape}:${sous}` : etape);

// Configurer un processus relève du gouvernement du module, comme le reste
// du paramétrage. Les comptes portail d'administration en disposent d'office.
export function _execPeutProcessus(): boolean {
  return gouverneModule() || administreParc();
}

export async function execProcCfgCharger(): Promise<void> {
  try {
    EXEC_PROC_CFG.liste = (await api(`${execApiRacine()}/processus`) || []) as ProcessusCfg[];
  } catch (e) {
    EXEC_PROC_CFG.liste = [];
  }
  // Postes de l'organigramme : chargés à l'ouverture du menu, le reste du
  // module n'en a pas l'usage.
  if (!execEtat().data.organisation) {
    try { execEtat().data.organisation = (await api('/api/referentiels/organisation') || []) as Poste[]; }
    catch (e) { execEtat().data.organisation = []; }
  }
  EXEC_PROC_CFG.chargee = true;
  dessinerPage();
}

export function execRenderProcessus(): string {
  if (!_execPeutProcessus()) {
    return `<div class="page-content"><div class="card"><p>${te('acces_refuse')}</p></div></div>`;
  }
  if (!EXEC_PROC_CFG.chargee) {
    execProcCfgCharger();
    return `<div class="page-content"><div class="card"><p>${te('chargement')}</p></div></div>`;
  }

  const secteurs: Secteur[] = execEtat().data.secteurs || [];
  const domaines: Domaine[] = execEtat().data.domaines || [];
  const nomSecteur = (id: unknown): string => {
    const s = secteurs.find((x) => x.id === id);
    return s ? `${s.code ? s.code + ' - ' : ''}${s.nom || ''}` : '—';
  };
  const nomDomaine = (id: unknown): string => {
    const d = domaines.find((x) => x.id === id);
    return d ? (d.code || d.nom || '') : '';
  };

  const F = EXEC_PROC_CFG.filtre;
  let liste = EXEC_PROC_CFG.liste;
  if (F.type) liste = liste.filter((p) => p.type === F.type);
  if (F.secteur) liste = liste.filter((p) => p.secteur_id === F.secteur);

  const nbActeurs = (p: ProcessusCfg): number => Object.values(p.acteurs || {})
    .reduce((n: number, arr) => n + (Array.isArray(arr) ? arr.length : 0), 0);

  const lignes = liste.length ? liste.map((p) => `
    <tr class="exec-act-row" style="cursor:pointer;"
        onclick="if(!event.target.closest('button'))execProcCfgEditer('${p.id}')">
      <td><strong>${esc(p.libelle || '')}</strong></td>
      <td>${p.type === 'constatation' ? te('proc_type_constatation') : te('proc_type_activite')}</td>
      <td>${esc(nomDomaine(p.domaine_id))}</td>
      <td>${esc(nomSecteur(p.secteur_id))}</td>
      <td style="text-align:center;">${_execProcCfgEtapes(p.type).length}</td>
      <td style="text-align:center;">${nbActeurs(p)}</td>
      <td class="exec-etats-actions">
        <button class="btn btn-sm btn-outline btn-icon-only" onclick="execProcCfgEditer('${p.id}')"
                title="${escAttr(te('modifier'))}" aria-label="${escAttr(te('modifier'))}">${icones().edit}</button>
        <button class="btn btn-sm btn-outline btn-icon-only" onclick="execProcCfgDupliquer('${p.id}')"
                title="${escAttr(te('proc_dupliquer'))}" aria-label="${escAttr(te('proc_dupliquer'))}">${icones().file}</button>
        <button class="btn btn-sm btn-outline btn-icon-only" style="color:#dc2626;border-color:#dc2626;"
                onclick="execProcCfgSupprimer('${p.id}')" title="${escAttr(te('supprimer'))}" aria-label="${escAttr(te('supprimer'))}">${icones().x}</button>
      </td>
    </tr>`).join('')
    : `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:1.5rem;">${te('no_data')}</td></tr>`;

  return `
  <div class="page-content">
    <div class="page-header exec-dash-entete">
      <div>
        <h2>${te('processus')}</h2>
      </div>
      <button class="btn btn-primary btn-sm" onclick="execProcCfgEditer('')">
        ${icones().add || ''} ${te('proc_nouveau')}
      </button>
    </div>

    <div class="exec-filter-bar" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem;">
      <select class="form-select" style="max-width:220px;"
              onchange="EXEC_PROC_CFG.filtre.type=this.value;execRenderPage()">
        <option value="">${te('proc_tous_types')}</option>
        <option value="activite" ${F.type === 'activite' ? 'selected' : ''}>${te('proc_type_activite')}</option>
        <option value="constatation" ${F.type === 'constatation' ? 'selected' : ''}>${te('proc_type_constatation')}</option>
      </select>
      <select class="form-select" style="max-width:280px;"
              onchange="EXEC_PROC_CFG.filtre.secteur=this.value;execRenderPage()">
        <option value="">${te('all_sectors')}</option>
        ${secteurs.map((s) => `<option value="${s.id}" ${F.secteur === s.id ? 'selected' : ''}>${esc(nomSecteur(s.id))}</option>`).join('')}
      </select>
    </div>

    <div class="card">
      <table class="exec-data-table exec-compact-table">
        <thead><tr>
          <th>${te('proc_libelle')}</th>
          <th style="width:170px;">${te('proc_type')}</th>
          <th style="width:110px;">${te('domaine')}</th>
          <th style="width:220px;">${te('secteur_label')}</th>
          <th style="width:90px;text-align:center;">${te('proc_etapes')}</th>
          <th style="width:100px;text-align:center;">${te('proc_acteurs')}</th>
          <th style="width:140px;text-align:center;">${te('actions')}</th>
        </tr></thead>
        <tbody>${lignes}</tbody>
      </table>
    </div>
  </div>`;
}

// ── Formulaire ──────────────────────────────────────────────────────
export function execProcCfgEditer(id: unknown): void {
  const secteurs: Secteur[] = execEtat().data.secteurs || [];
  const domaines: Domaine[] = execEtat().data.domaines || [];
  const p = id ? EXEC_PROC_CFG.liste.find((x) => x.id === id) : null;
  const courant: ProcessusCfg = p ? JSON.parse(JSON.stringify(p)) as ProcessusCfg : {
    id: '', libelle: '', type: 'activite', secteur_id: '', domaine_id: '', description: '', acteurs: {},
  };
  EXEC_PROC_CFG.edite = courant;

  const corps = `
  <div class="exec-proc-bloc">
    <div class="form-group pcfg-ligne-titre">
      <label class="form-label" for="pcfg_libelle">${te('proc_libelle')}</label>
      <input type="text" class="form-control" id="pcfg_libelle" value="${escAttr(courant.libelle)}">
    </div>
    <div class="exec-ajust-mesures pcfg-ligne-trois">
      <div class="form-group">
        <label class="form-label" for="pcfg_type">${te('proc_type')}</label>
        <select class="form-control" id="pcfg_type" onchange="execProcCfgTypeChange()">
          <option value="activite" ${courant.type === 'activite' ? 'selected' : ''}>${te('proc_type_activite')}</option>
          <option value="constatation" ${courant.type === 'constatation' ? 'selected' : ''}>${te('proc_type_constatation')}</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="pcfg_domaine">${te('domaine')}</label>
        <select class="form-control" id="pcfg_domaine">
          <option value="">—</option>
          ${domaines.map((d) => `<option value="${d.id}" ${courant.domaine_id === d.id ? 'selected' : ''}>${esc(d.code || d.nom)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="pcfg_secteur">${te('secteur_label')}</label>
        <select class="form-control" id="pcfg_secteur">
          <option value="">—</option>
          ${secteurs.map((s) => `<option value="${s.id}" ${courant.secteur_id === s.id ? 'selected' : ''}>${esc((s.code ? s.code + ' - ' : '') + (s.nom || ''))}</option>`).join('')}
        </select>
      </div>
    </div>
    <label class="form-label pcfg-label-fort" for="pcfg_description">${te('description')}</label>
    <textarea class="form-control" id="pcfg_description" rows="1">${esc(courant.description || '')}</textarea>
  </div>
  <h4 class="exec-proc-col-titre">${te('proc_acteurs_par_etape')}</h4>
  <div id="pcfg_etapes">${_execProcCfgEtapesHtml(courant)}</div>
  <p class="exec-proc-erreur" id="pcfg_erreur"></p>`;

  const pied = `
    <button class="btn btn-outline" onclick="execCloseSlider()">${te('cancel')}</button>
    ${courant.id ? `<button class="btn btn-outline" onclick="execProcCfgDupliquer('${courant.id}')">
      ${icones().file || ''} ${te('proc_dupliquer')}</button>` : ''}
    <button class="btn btn-primary" onclick="execProcCfgEnregistrer()">
      ${icones().check || ''} ${te('save')}
    </button>`;

  const titre = `<button class="btn btn-outline btn-sm exec-proc-retour" onclick="execCloseSlider()">
      ${icones().back || ''} ${te('back')}
    </button>${icones().trigger || ''} ${courant.id ? te('proc_modifier') : te('proc_nouveau')}`;
  ouvrirVolet(titre, corps, pied, 'half');
  document.querySelector('#execSlider .exec-slider-close')?.remove();
}

// Le tableau des acteurs suit le type retenu : changer de circuit recompose
// les étapes, en gardant les acteurs déjà saisis sur les clés communes.
export function execProcCfgTypeChange(): void {
  const c = EXEC_PROC_CFG.edite;
  if (!c) return;
  c.acteurs = _execProcCfgLire();
  c.type = valeur(document.getElementById('pcfg_type')) || 'activite';
  const hote = document.getElementById('pcfg_etapes');
  if (hote) hote.innerHTML = _execProcCfgEtapesHtml(c);
}

export function _execProcCfgEtapesHtml(courant: ProcessusCfg): string {
  const etapes = _execProcCfgEtapes(courant.type);
  const acteurs = courant.acteurs || {};
  const bloc = (cle: string, libelle: string, sousEtape: boolean): string => {
    const liste = (acteurs[cle] || []) as ActeurProc[];
    return `
    <div class="pcfg-etape${sousEtape ? ' sous' : ''}" data-cle="${escAttr(cle)}">
      <div class="pcfg-etape-tete">
        <span class="pcfg-etape-nom">${esc(libelle)}</span>
        <button type="button" class="btn btn-sm btn-outline" onclick="execProcCfgAjouterActeur('${escAttr(cle)}')">
          ${icones().add || '+'} ${te('proc_ajouter_acteur')}
        </button>
      </div>
      <div class="pcfg-acteurs">
        ${liste.length ? liste.map((a, i) => _execProcCfgActeurHtml(cle, a, i)).join('')
          : `<em class="pcfg-vide">${te('proc_aucun_acteur')}</em>`}
      </div>
    </div>`;
  };
  return etapes.map((e) => bloc(e.id, e.label, false)
    + (e.sous || []).map((s) => bloc(_execProcCle(e.id, s.id), `↳ ${s.label}`, true)).join('')).join('');
}

export function _execProcCfgActeurHtml(cle: string, a: ActeurProc, i: number): string {
  const inspecteurs = execEtat().data.inspecteurs || [];
  const designation = _execProcDesignation(a.role);
  const cible = designation === 'poste'
    ? `<select class="form-control pcfg-poste">
         <option value="">${te('proc_poste_non_designe')}</option>
         ${_execProcPostes().map((o) => `<option value="${o.id}" ${a.poste_id === o.id ? 'selected' : ''}>${esc(_execProcPosteLibelle(o))}</option>`).join('')}
       </select>`
    : (designation === 'equipe'
      ? `<select class="form-control pcfg-role-equipe">
           <option value="">${te('proc_equipe_non_designe')}</option>
           ${_execProcRolesEquipe().map((r) => `<option value="${r.id}" ${a.role_equipe === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
         </select>`
      : `<select class="form-control pcfg-acteur-id">
           <option value="">${te('proc_acteur_non_designe')}</option>
           ${inspecteurs.map((u) => {
            const nom = `${u.prenom || ''} ${u.nom || ''}`.trim() || u.nom || u.id;
            return `<option value="${u.id}" ${a.acteur_id === u.id ? 'selected' : ''}>${esc(nom)}</option>`;
          }).join('')}
         </select>`);
  return `
  <div class="pcfg-acteur" data-index="${i}">
    <select class="form-control pcfg-role" onchange="execProcCfgRoleChange(this)">
      ${EXEC_PROC_ROLES.map((r) => `<option value="${r.id}" ${a.role === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
    </select>
    <input type="text" class="form-control pcfg-role-libre" placeholder="${escAttr(te('proc_role_libre'))}"
           value="${escAttr(a.role_libre || '')}" ${a.role === 'autre' ? '' : 'hidden'}>
    ${cible}
    <button type="button" class="btn btn-sm btn-outline btn-icon-only" style="color:#dc2626;border-color:#dc2626;"
            onclick="execProcCfgRetirerActeur(this)" title="${escAttr(te('supprimer'))}" aria-label="${escAttr(te('supprimer'))}">${icones().x}</button>
  </div>`;
}

// Changer de rôle change la nature de la cible : poste, rôle d'équipe ou
// personne. On refait le tableau plutôt que de bricoler la ligne en place.
export function execProcCfgRoleChange(select: HTMLSelectElement): void {
  const c = EXEC_PROC_CFG.edite;
  const libre = (select.parentElement as HTMLElement).querySelector<HTMLInputElement>('.pcfg-role-libre');
  if (libre) libre.hidden = select.value !== 'autre';
  if (!c) return;
  c.acteurs = _execProcCfgLire();
  (document.getElementById('pcfg_etapes') as HTMLElement).innerHTML = _execProcCfgEtapesHtml(c);
}

export function execProcCfgAjouterActeur(cle: string): void {
  const c = EXEC_PROC_CFG.edite;
  if (!c) return;
  c.acteurs = _execProcCfgLire();
  c.acteurs[cle] = [...((c.acteurs[cle] || []) as ActeurProc[]), { role: 'responsable_activite', acteur_id: '', role_libre: '' }];
  (document.getElementById('pcfg_etapes') as HTMLElement).innerHTML = _execProcCfgEtapesHtml(c);
}

export function execProcCfgRetirerActeur(bouton: HTMLElement): void {
  const c = EXEC_PROC_CFG.edite;
  bouton.closest('.pcfg-acteur')?.remove();
  if (c) c.acteurs = _execProcCfgLire();
  const hote = document.getElementById('pcfg_etapes');
  if (hote && c) hote.innerHTML = _execProcCfgEtapesHtml(c);
}

// Relit le tableau depuis le DOM : la saisie n'est jamais perdue quand le
// formulaire se recompose (ajout d'acteur, changement de type).
export function _execProcCfgLire(): Record<string, ActeurProc[]> {
  const acteurs: Record<string, ActeurProc[]> = {};
  document.querySelectorAll<HTMLElement>('#pcfg_etapes .pcfg-etape').forEach((bloc) => {
    const cle = bloc.dataset.cle as string;
    const liste = [...bloc.querySelectorAll('.pcfg-acteur')].map((ligne): ActeurProc => {
      const role = valeur(ligne.querySelector('.pcfg-role'));
      const libre = valeur(ligne.querySelector('.pcfg-role-libre'));
      const acteurId = valeur(ligne.querySelector('.pcfg-acteur-id'));
      const posteId = valeur(ligne.querySelector('.pcfg-poste'));
      const roleEquipe = valeur(ligne.querySelector('.pcfg-role-equipe'));
      const u = (execEtat().data.inspecteurs || []).find((x) => x.id === acteurId);
      const o = _execProcPostes().find((x) => x.id === posteId);
      // Rôle d'équipe laissé vide : toute l'équipe est acteur de l'étape.
      const re = _execProcRolesEquipe().find((x) => x.id === roleEquipe);
      return {
        role,
        role_libre: role === 'autre' ? libre : '',
        acteur_id: acteurId,
        acteur_nom: u ? (`${u.prenom || ''} ${u.nom || ''}`.trim() || u.nom || '') : '',
        poste_id: posteId,
        poste_nom: o ? _execProcPosteLibelle(o) : '',
        role_equipe: roleEquipe,
        role_equipe_nom: re ? re.label : '',
      };
    });
    if (liste.length) acteurs[cle] = liste;
  });
  return acteurs;
}

export async function execProcCfgEnregistrer(): Promise<void> {
  const c = EXEC_PROC_CFG.edite;
  const err = document.getElementById('pcfg_erreur') as HTMLElement;
  const val = (id: string): string => valeur(document.getElementById(id));
  const corps = {
    libelle: val('pcfg_libelle').trim(),
    type: val('pcfg_type'),
    domaine_id: val('pcfg_domaine'),
    secteur_id: val('pcfg_secteur'),
    description: val('pcfg_description'),
    acteurs: _execProcCfgLire(),
  };
  if (!corps.libelle) { err.textContent = te('proc_libelle_requis'); return; }
  try {
    if (c && c.id) await api(`${execApiRacine()}/processus/${c.id}`, { method: 'PUT', body: JSON.stringify(corps) });
    else await api(`${execApiRacine()}/processus`, { method: 'POST', body: JSON.stringify(corps) });
    fermerVolet();
    await execProcCfgCharger();
    toast(te('proc_enregistre'), 'success');
  } catch (e) {
    err.textContent = ((e && messageDe(e)) || te('action_impossible')) as string;
  }
}

// Duplication : le processus copié sert de patron. Le nouvel intitulé et le
// secteur visé sont demandés d'emblée — c'est ce qui change le plus souvent.
export async function execProcCfgDupliquer(id: unknown): Promise<void> {
  const src = EXEC_PROC_CFG.liste.find((x) => x.id === id);
  if (!src) return;
  const secteurs: Secteur[] = execEtat().data.secteurs || [];
  const corps = `
  <div class="exec-proc-bloc">
    <p class="exec-ajust-intro">${te('proc_dupliquer_intro').replace('{source}', esc(src.libelle))}</p>
    <label class="form-label" for="pcfg_dup_libelle">${te('proc_libelle')}</label>
    <input type="text" class="form-control" id="pcfg_dup_libelle" value="${escAttr(src.libelle + ' (copie)')}">
    <label class="form-label" for="pcfg_dup_secteur">${te('secteur_label')}</label>
    <select class="form-control" id="pcfg_dup_secteur">
      <option value="">—</option>
      ${secteurs.map((s) => `<option value="${s.id}" ${src.secteur_id === s.id ? 'selected' : ''}>${esc((s.code ? s.code + ' - ' : '') + (s.nom || ''))}</option>`).join('')}
    </select>
    <p class="exec-proc-erreur" id="pcfg_dup_erreur"></p>
  </div>`;
  const pied = `
    <button class="btn btn-outline" onclick="execCloseSlider()">${te('cancel')}</button>
    <button class="btn btn-primary" onclick="execProcCfgDupliquerValider('${id}')">
      ${icones().file || ''} ${te('proc_dupliquer')}
    </button>`;
  ouvrirVolet(`${icones().file || ''} ${te('proc_dupliquer')}`, corps, pied, 'third');
}

export async function execProcCfgDupliquerValider(id: unknown): Promise<void> {
  const err = document.getElementById('pcfg_dup_erreur') as HTMLElement;
  const libelle = valeur(document.getElementById('pcfg_dup_libelle')).trim();
  if (!libelle) { err.textContent = te('proc_libelle_requis'); return; }
  try {
    await api(`${execApiRacine()}/processus/${id}/dupliquer`, {
      method: 'POST',
      body: JSON.stringify({ libelle, secteur_id: valeur(document.getElementById('pcfg_dup_secteur')) }),
    });
    fermerVolet();
    await execProcCfgCharger();
    toast(te('proc_duplique'), 'success');
  } catch (e) {
    err.textContent = ((e && messageDe(e)) || te('action_impossible')) as string;
  }
}

export async function execProcCfgSupprimer(id: unknown): Promise<void> {
  const p = EXEC_PROC_CFG.liste.find((x) => x.id === id);
  const ok = await confirmerProcessus({
    titre: te('proc_supprimer'),
    message: te('proc_supprimer_message').replace('{libelle}', (p && p.libelle) || ''),
    libelle: te('supprimer'),
  });
  if (!ok) return;
  try {
    await api(`${execApiRacine()}/processus/${id}`, { method: 'DELETE' });
    await execProcCfgCharger();
    toast(te('proc_supprime'), 'success');
  } catch (e) {
    toast((e && messageDe(e)) || te('action_impossible'), 'error');
  }
}
