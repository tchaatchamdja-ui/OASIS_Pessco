// OASIS — « Exécution de la Surveillance » (SURV) : les activités hors plan
// de surveillance — le formulaire de déclenchement, qui sert aussi à reprendre
// une activité en brouillon, ses listes en cascade, son périmètre et son
// enregistrement (ADR-003, 5.c — n° 5.f.171).
//
// Porté à la lettre depuis `exec-processus.js`.
import { datesLier, datesValider, dessinerPage, escFonction, esc, execApiRacine, icones, rafraichir, te, toastDe, traduireDe } from './partage';
import { apiDe, messageOpt } from './partage-constatations';
import { datesBorner, datesControler, etatProc } from './partage-processus';
import { execCloseSlider, execShowSlider } from './processus-coiffe';
import { execOpenActiviteProcessus } from './processus-ouverture';
import type { EtatProc, NotifProc, PersonneProc, ReferentielProc } from './processus-types';

// ══════════════════════════════════════
//  Activités hors plan de surveillance
// ══════════════════════════════════════
// Une activité peut être déclenchée sans figurer au plan validé : inspection
// inopinée, suite d'événement, demande extérieure. Elle est portée par la
// notification seule, qui déclare alors son année, son domaine et son secteur.

// Formulaire de déclenchement, qui sert aussi à reprendre une activité hors
// plan tant que sa notification est en brouillon : les mêmes champs, remplis
// de ce qui a été saisi, et l'enregistrement en place du déclenchement.
export function execProcNouvelleActivite(notifId?: string): void {
  const D = etatProc().data || {} as EtatProc['data'];
  const n = notifId ? (D.notifications || []).find((x) => x.id === notifId) : null;
  const annee = (n && n.annee) || new Date().getFullYear();
  const options = <T extends { id?: string | undefined }>(liste: T[] | undefined, libelle: (x: T) => string | undefined): string => (liste || [])
    .map((x) => `<option value="${x.id}">${escFonction()(libelle(x))}</option>`).join('');

  // Trois blocs : qui est surveillé, comment l'activité est programmée, et ce
  // qu'elle couvre. Le formulaire alignait ses onze champs d'un seul tenant,
  // où l'obligatoire et le facultatif se mêlaient.
  const req = '<span class="exec-hp-req">*</span>';
  const corps = `
    <div class="exec-proc-bloc">
      <div class="exec-hp-bloc-titre">${te('organisme_surveille')}</div>
      <div class="exec-proc-grille exec-hp-grille">
        <div>
          <label class="form-label">Année ${req}</label>
          <input type="number" class="form-control" id="hp_annee" value="${annee}" min="2000" max="2100"
                 oninput="execProcHpBornerDates()">
        </div>
        <div>
          <label class="form-label">Domaine ${req}</label>
          <select class="form-control" id="hp_domaine" onchange="execProcHpSecteurs()">
            <option value="">${te('proc_choisir')}</option>
            ${options(D.domaines, (d: ReferentielProc) => (d.code ? `${d.code} — ${d.nom}` : d.nom))}
          </select>
        </div>
        <div>
          <label class="form-label">Secteur d'activité ${req}</label>
          <select class="form-control" id="hp_secteur" onchange="execProcHpPrestataires()">
            <option value="">${te('choisir_domaine')}</option>
          </select>
        </div>
        <div>
          <label class="form-label">Prestataire ${req}</label>
          <select class="form-control" id="hp_prestataire">
            <option value="">${te('choisir_secteur')}</option>
          </select>
        </div>
      </div>
    </div>

    <div class="exec-proc-bloc">
      <div class="exec-hp-bloc-titre">${te('proc_programmation')}</div>
      <div class="exec-proc-grille exec-hp-grille">
        <div>
          <label class="form-label">${te('type_supervision_label')}</label>
          <select class="form-control" id="hp_type">
            <option value="">${te('proc_choisir')}</option>
            ${(D.typesSupervision || []).map((t) => `<option value="${t.id}">${esc(t.type_supervision || t.libelle || t.nom || '')}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="form-label">${te('mode_supervision_label')}</label>
          <select class="form-control" id="hp_mode">
            <option value="">${te('proc_choisir')}</option>
            ${(D.modesSupervision || []).map((m) => `<option value="${m.id}">${esc(m.mode || m.libelle || m.nom || '')}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="form-label">${te('date_debut_label')}</label>
          <input type="date" class="form-control" id="hp_debut" onchange="execProcHpBornerDates()">
        </div>
        <div>
          <label class="form-label">${te('date_fin_label')}</label>
          <input type="date" class="form-control" id="hp_fin" onchange="execProcHpBornerDates()">
        </div>
        <div>
          <label class="form-label">${te('responsable_activite_label')}</label>
          <select class="form-control" id="hp_responsable">
            <option value="">${te('proc_choisir')}</option>
            ${options((D.inspecteurs || []).filter((i) => i.statut !== 'inactif'),
              (i: PersonneProc) => `${i.prenom || ''} ${i.nom || ''}`.trim())}
          </select>
        </div>
        <div>
          <label class="form-label">${te('proc_nombre_inspecteurs')}</label>
          <input type="number" class="form-control" id="hp_nb_inspecteurs" min="1" max="99" placeholder="1">
        </div>
        <div class="exec-hp-pleine">
          <label class="form-label">${te('lieu_activite_label')}</label>
          <input type="text" class="form-control" id="hp_lieu" placeholder="${te('lieu_activite_label')}">
        </div>
      </div>
    </div>

    <div class="exec-proc-bloc">
      <div class="exec-hp-bloc-titre">${te('objet_et_perimetre')}</div>
      <label class="form-label">Objet de l'activité ${req}</label>
      <input type="text" class="form-control" id="hp_objet" placeholder="${te('objet_surveillance')}">
      <label class="form-label">${te('perimetre_sous_activites')}</label>
      <div class="exec-hp-perimetre" id="hp_perimetre_liste">
        <p class="exec-proc-vide">${te('choisir_secteur_dabord')}</p>
      </div>
    </div>
    <p class="exec-proc-erreur" id="hp_erreur"></p>`;

  const pied = `
    <button class="btn btn-outline" onclick="execCloseSlider()">${te('cancel')}</button>
    <button class="btn btn-primary" onclick="execProcCreerHorsPlan(${n ? `'${n.id}'` : ''})">
      ${(n ? icones().check : icones().send) || ''} ${n ? 'Enregistrer' : 'Déclencher'}</button>`;

  // Retour en tête du volet, devant le nom du formulaire : le geste de sortie
  // se prend là où le regard commence, sans chercher la croix ni le pied.
  const titre = `
    <button class="exec-slider-retour" onclick="execCloseSlider()">
      ${icones().back || ''} Retour
    </button>
    <span>${te(n ? 'proc_hp_modifier' : 'proc_hp_nouvelle')}</span>`;
  execShowSlider(titre, corps, pied, 'md');
  if (n) execProcHpRemplir(n);
  datesLier(EXEC_HP_DATES);
}

// Bornes des deux dates : le début tombe dans l'année déclarée, la fin ne
// précède pas le début. Les bornes se posent sur les champs eux-mêmes — le
// calendrier n'ouvre alors que sur ce qui est acceptable — et se vérifient
// à l'enregistrement, la saisie au clavier ne les respectant pas.
// Les deux règles de dates viennent du socle : le début dans l'année déclarée,
// la fin jamais avant le début. Le formulaire n'en tient que le branchement.
const EXEC_HP_DATES = { annee: 'hp_annee', debut: 'hp_debut', fin: 'hp_fin' };
export function execProcHpBornerDates(): void { datesBorner(EXEC_HP_DATES); }

/** La valeur d'un champ, lue sans garde comme l'ancien. */
const champ = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;
const valeurOuVide = (id: string): string => (champ(id) || {} as { value?: string }).value || '';

// Reprise d'une activité hors plan : les listes en cascade se garnissent dans
// l'ordre — domaine, puis secteur, puis prestataire et périmètre — chacune
// n'ayant d'options qu'une fois la précédente choisie.
export function execProcHpRemplir(n: NotifProc): void {
  const poser = (id: string, valeur: unknown): void => {
    const el = champ(id);
    if (el) el.value = valeur == null ? '' : String(valeur);
  };
  poser('hp_domaine', n.domaine_id);
  execProcHpSecteurs();
  poser('hp_secteur', n.secteur_id);
  execProcHpPrestataires();
  poser('hp_prestataire', n.prestataire_id);
  poser('hp_type', n.type_supervision_id);
  poser('hp_mode', n.mode_supervision_id);
  poser('hp_debut', n.date_activite);
  poser('hp_fin', n.date_fin_effective);
  poser('hp_lieu', n.lieu_activite);
  poser('hp_responsable', n.responsable_id);
  poser('hp_nb_inspecteurs', n.nombre_inspecteurs);
  poser('hp_objet', n.objet_activite);
  execProcHpBornerDates();
  execProcHpCocherPerimetre(n.perimetre_activite || '');
}

// Le périmètre est enregistré en texte : on recoche ce qu'il nomme, ligne à
// ligne, en comparant les libellés affichés — le texte ne porte pas les
// identifiants.
export function execProcHpCocherPerimetre(texte: string): void {
  const lignes = String(texte).split('\n').map((l) => l.replace(/^-\s*/, '').trim()).filter(Boolean);
  if (!lignes.length) return;
  const noms = new Map<string, string[]>();
  lignes.forEach((l) => {
    const m = /^(.*?)\s*\((.*)\)\s*$/.exec(l);
    noms.set((m ? m[1] as string : l).trim(), m ? (m[2] as string).split(';').map((t) => t.trim()) : []);
  });
  document.querySelectorAll('.exec-hp-sa').forEach((bloc) => {
    const nom = (bloc.querySelector('strong') || {} as { textContent?: string }).textContent || '';
    if (!noms.has(nom.trim())) return;
    const themes = noms.get(nom.trim()) as string[];
    const casesa = bloc.querySelector<HTMLInputElement>('.hp-sa');
    if (casesa) casesa.checked = true;
    bloc.querySelectorAll<HTMLInputElement>('.hp-theme').forEach((t) => {
      const libelle = ((t.parentElement as HTMLElement).querySelector('span') || {} as { textContent?: string }).textContent || '';
      if (!themes.length || themes.includes(libelle.trim())) t.checked = true;
    });
  });
}

// Les listes se filtrent en cascade : domaine → secteur → prestataire.
export function execProcHpSecteurs(): void {
  const domaine = valeurOuVide('hp_domaine');
  const secteurs = (etatProc().data.secteurs || []).filter((s) => s.domaine_id === domaine);
  const sel = document.getElementById('hp_secteur') as HTMLElement;
  sel.innerHTML = `<option value="">${te('proc_choisir')}</option>${secteurs
    .map((s) => `<option value="${s.id}">${esc(s.code ? `${s.code} — ${s.nom}` : s.nom)}</option>`).join('')}`;
  execProcHpPrestataires();
}

// Périmètre : sous-activités du secteur, chacune avec ses thèmes de
// supervision, tels que configurés au portail. L'utilisateur coche ce qui
// entre dans le périmètre de l'activité.
export function execProcHpPerimetre(): void {
  const secteur = valeurOuVide('hp_secteur');
  const hote = document.getElementById('hp_perimetre_liste');
  if (!hote) return;
  if (!secteur) {
    hote.innerHTML = '<p class="exec-proc-vide">' + te('choisir_secteur_dabord_2') + '</p>';
    return;
  }
  const sousActs = (etatProc().data.sousActivites || []).filter((sa) => sa.secteur_id === secteur);
  const themes = etatProc().data.themesSupervision || [];
  if (!sousActs.length) {
    hote.innerHTML = `<p class="exec-proc-vide">${te('aucune_sa_configuree')}</p>`;
    return;
  }
  hote.innerHTML = sousActs.map((sa) => {
    const siens = themes.filter((t) => t.sous_activite_id === sa.id);
    return `<div class="exec-hp-sa">
      <label class="exec-hp-ligne exec-hp-sa-titre">
        <input type="checkbox" class="hp-sa" value="${sa.id}" onchange="execProcHpCocherSousActivite(this)">
        <span><strong>${esc(sa.nom || sa.libelle || sa.code || '')}</strong>
          ${sa.code ? `<em>${esc(sa.code)}</em>` : ''}</span>
      </label>
      ${siens.length ? `<div class="exec-hp-themes">
        ${siens.map((t) => `<label class="exec-hp-ligne">
          <input type="checkbox" class="hp-theme" data-sa="${sa.id}" value="${t.id}"
                 onchange="execProcHpCocherTheme(this)">
          <span>${esc(t.libelle || t.nom || t.code || '')}</span>
        </label>`).join('')}
      </div>` : `<p class="exec-proc-vide" style="margin-left:1.6rem;">${te('aucun_theme_configure')}</p>`}
    </div>`;
  }).join('');
}

// Cocher une sous-activité entraîne ses thèmes, et inversement.
export function execProcHpCocherSousActivite(el: HTMLInputElement): void {
  document.querySelectorAll<HTMLInputElement>(`.hp-theme[data-sa="${el.value}"]`).forEach((t) => { t.checked = el.checked; });
}

export function execProcHpCocherTheme(el: HTMLInputElement): void {
  const sa = el.dataset.sa;
  const freres = [...document.querySelectorAll<HTMLInputElement>(`.hp-theme[data-sa="${sa}"]`)];
  const parent = document.querySelector<HTMLInputElement>(`.hp-sa[value="${sa}"]`);
  if (parent) parent.checked = freres.some((t) => t.checked);
}

// Texte du périmètre, au format des notifications : une ligne par
// sous-activité, ses thèmes retenus entre parenthèses.
function execProcHpPerimetreTexte(): string {
  const lignes: string[] = [];
  document.querySelectorAll<HTMLInputElement>('.hp-sa').forEach((sa) => {
    const themes = [...document.querySelectorAll<HTMLInputElement>(`.hp-theme[data-sa="${sa.value}"]`)].filter((t) => t.checked);
    if (!sa.checked && !themes.length) return;
    const nom = ((sa.closest('.exec-hp-sa') as Element).querySelector('strong') as Element).textContent;
    const libelles = themes.map((t) => (((t.parentElement as HTMLElement).querySelector('span') as Element).textContent as string).trim());
    lignes.push(libelles.length ? `- ${nom} (${libelles.join(' ; ')})` : `- ${nom}`);
  });
  return lignes.join('\n');
}
export { execProcHpPerimetreTexte };

export function execProcHpPrestataires(): void {
  const secteur = valeurOuVide('hp_secteur');
  const liste = (etatProc().data.prestataires || []).filter((p) => p.secteur_id === secteur);
  const sel = document.getElementById('hp_prestataire') as HTMLElement;
  sel.innerHTML = `<option value="">${te('proc_choisir')}</option>${liste
    .map((p) => `<option value="${p.id}">${esc(p.trigramme ? `${p.nom} (${p.trigramme})` : p.nom)}</option>`).join('')}`;
  execProcHpPerimetre();
}

// Libellé du type de supervision retenu, tel qu'il est configuré au portail.
export function execProcHpTypeLibelle(): string {
  const id = valeurOuVide('hp_type');
  const t = (etatProc().data.typesSupervision || []).find((x) => x.id === id);
  return t ? (t.type_supervision || t.libelle || t.nom || '') : '';
}

// Libellé du mode de supervision retenu, comme pour le type : la notification
// garde l'identifiant et le libellé, ce dernier étant celui qui s'affiche.
export function execProcHpModeLibelle(): string {
  const id = valeurOuVide('hp_mode');
  const m = (etatProc().data.modesSupervision || []).find((x) => x.id === id);
  return m ? (m.mode || m.libelle || m.nom || '') : '';
}

export async function execProcCreerHorsPlan(notifId?: string): Promise<void> {
  const val = (id: string): string => valeurOuVide(id).trim();
  const erreur = document.getElementById('hp_erreur') as HTMLElement;
  const manquants = ([['hp_annee', te('exp_annee')], ['hp_domaine', 'Domaine'], ['hp_secteur', 'Secteur'],
    ['hp_prestataire', 'Prestataire'], ['hp_objet', 'Objet']] as [string, string][]).filter(([id]) => !val(id));
  if (manquants.length) {
    erreur.textContent = `À renseigner : ${manquants.map(([, l]) => l).join(', ')}.`;
    return;
  }
  // Règles de dates : la faute se dit par le panneau flottant et se montre sur
  // les champs qu'elle concerne ; le pied du formulaire la reprend en clair.
  const dates = datesControler(EXEC_HP_DATES);
  if (!datesValider()(EXEC_HP_DATES)) { erreur.textContent = dates.message as string; return; }
  erreur.textContent = '';
  const corps = {
    hors_plan: true,
    annee: val('hp_annee'),
    domaine_id: val('hp_domaine'),
    secteur_id: val('hp_secteur'),
    prestataire_id: val('hp_prestataire'),
    // Le type vient du référentiel du portail : on garde l'identifiant et
    // le libellé, ce dernier étant celui qu'affichent fiches et rapports.
    type_supervision_id: val('hp_type'),
    type_supervision: execProcHpTypeLibelle(),
    mode_supervision_id: val('hp_mode'),
    mode_supervision: execProcHpModeLibelle(),
    lieu: val('hp_lieu'),
    responsable_id: val('hp_responsable'),
    nombre_inspecteurs: val('hp_nb_inspecteurs'),
    objet: val('hp_objet'),
    perimetre: execProcHpPerimetreTexte(),
    date_debut_prevue: val('hp_debut'),
    date_fin_prevue: val('hp_fin'),
  };
  try {
    if (notifId) {
      // La route de mise à jour traduit elle-même les noms du formulaire
      // (objet, lieu, périmètre, dates) vers ceux du modèle.
      await apiDe()(`${execApiRacine()}/notifications/${notifId}`, {
        method: 'PUT', body: JSON.stringify(corps),
      });
      toastDe()(te('activite_modifiee'), 'success');
      await rafraichir();
      execCloseSlider();
      if (etatProc().currentPage === 'plan_surveillance') dessinerPage();
      return;
    }
    const r = await apiDe()(`${execApiRacine()}/notifications`, {
      method: 'POST', body: JSON.stringify(corps),
    }) as { id: string; reference?: string };
    toastDe()(traduireDe()('activite_declenchee', r.reference || ''), 'success');
    await rafraichir();
    if (etatProc().currentPage === 'plan_surveillance') dessinerPage();
    execOpenActiviteProcessus('hors-plan', r.id);
  } catch (e) {
    erreur.textContent = messageOpt(e) || te(notifId ? 'proc_enregistrement_impossible' : 'proc_declenchement_impossible');
  }
}
