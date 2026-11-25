// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le sous-menu « Aéronefs » : la
// nomenclature, filtrée, groupée et paginée par le serveur, et son formulaire (ADR-003, 5.c — n° 5.f.148).
// Converti à la lettre depuis `ramp-parametres.js`.
import {
  arg, attr, champRequis, confirmer, esc, icones, memoriserDefilement, messageDe, rampAfficherModal,
  rampApi, rampEtat, rampFermerModal, rampRenderPage, rampToast, rt,
} from './partage';
import type { Aeronef, PageAeronefs } from './partage';

// ══════════════════════════════════════
//  Sous-menu Aéronefs — la nomenclature
// ══════════════════════════════════════
// Désignation OACI, modèle-variante, constructeur, État de conception : près de
// dix mille lignes, pour un peu plus de mille désignations. On ne les met donc
// pas toutes à l'écran. Le serveur filtre, groupe et pagine ; l'écran reçoit
// cinquante désignations à la fois, chacune repliée sous son bandeau — un
// « A320 » y tient en une ligne tant qu'on ne l'ouvre pas.

export const rampAerFiltres = (): Record<string, string> => rampEtat().aeronefs.filtres;
let RAMP_AER_MINUTEUR: ReturnType<typeof setTimeout> | null = null;

export async function rampChargerAeronefs(): Promise<void> {
  const F = rampAerFiltres();
  const q = new URLSearchParams();
  ['designation', 'constructeur', 'etat'].forEach((k) => { if (F[k]) q.set(k, F[k] as string); });
  if (F.recherche) q.set('q', F.recherche);
  q.set('page', String(rampEtat().aeronefs.page));
  rampEtat().aeronefs.chargement = true;
  try {
    rampEtat().aeronefs.resultat = await rampApi(`/aeronefs?${q.toString()}`) as PageAeronefs | null;
  } catch (e) {
    rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error');
  } finally {
    rampEtat().aeronefs.chargement = false;
  }
  rampAerRedessiner();
}

// Seule la zone de résultats se refait : la barre de filtres reste en place,
// et le curseur ne quitte pas le champ de recherche entre deux frappes.
export function rampAerRedessiner(): void {
  const zone = document.getElementById('rampAerZone');
  if (!zone) { rampRenderPage(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampAerResultats();
  rendreDefilement();
  // Les listes déroulantes suivent le filtre courant : elles se refont
  // aussi. Le champ de recherche, lui, n'est pas touché — il tient le
  // curseur de la frappe en cours.
  const listes = document.getElementById('rampAerListes');
  if (listes) listes.innerHTML = rampAerListes();
}

export function rampAerSetFiltre(cle: string, valeur: string): void {
  rampAerFiltres()[cle] = valeur;
  rampEtat().aeronefs.page = 1;
  // Un changement de filtre rouvre la liste : les désignations restantes sont
  // peu nombreuses, et c'est le détail qu'on cherche alors.
  rampEtat().aeronefs.ouverts = {};
  rampChargerAeronefs();
}

// La frappe n'interroge pas le serveur à chaque lettre.
export function rampAerChercher(valeur: string): void {
  rampAerFiltres().recherche = valeur;
  rampEtat().aeronefs.page = 1;
  clearTimeout(RAMP_AER_MINUTEUR as ReturnType<typeof setTimeout>);
  RAMP_AER_MINUTEUR = setTimeout(rampChargerAeronefs, 250);
}

export function rampAerReset(): void {
  rampEtat().aeronefs.filtres = { designation: '', constructeur: '', etat: '', recherche: '' };
  rampEtat().aeronefs.page = 1;
  rampEtat().aeronefs.ouverts = {};
  // Le champ de recherche est le seul élément que le redessin partiel ne
  // refait pas : il faut donc l'effacer à la main.
  const champ = document.querySelector('#rampAerListes ~ .ramp-recherche-boite input');
  if (champ) (champ as HTMLInputElement).value = '';
  rampChargerAeronefs();
}

export function rampAerPage(n: number): void {
  rampEtat().aeronefs.page = n;
  rampChargerAeronefs();
}

export function rampAerBasculer(designation: string): void {
  const o = rampEtat().aeronefs.ouverts;
  o[designation] = !o[designation];
  rampAerRedessiner();
}

// Tout déplier n'a de sens que sur la page affichée : les désignations des
// autres pages ne sont pas là pour être ouvertes.
export function rampAerToutDeplier(ouvrir: boolean): void {
  const r: { lignes: Aeronef[] } = rampEtat().aeronefs.resultat || { lignes: [] };
  const o: Record<string, boolean> = {};
  if (ouvrir) [...new Set(r.lignes.map((a) => a.designation))].forEach((d) => { o[d as string] = true; });
  rampEtat().aeronefs.ouverts = o;
  rampAerRedessiner();
}

export function rampAerResultats(): string {
  const r = rampEtat().aeronefs.resultat;
  if (!r) {
    return `<div class="ramp-card"><p class="ramp-table-vide">${
            rampEtat().aeronefs.chargement ? 'Chargement de la nomenclature…' : 'Nomenclature non chargée.'}</p></div>`;
  }
  const modifiable = !!r.modifiable;
  const ouverts = rampEtat().aeronefs.ouverts;

  const ligne = (a: Aeronef): string => `<tr ${a.actif === false ? 'style="opacity:.55;"' : ''}>
        <td class="ramp-aer-decale">${esc(a.modele || '—')}</td>
        <td>${esc(a.constructeur || '—')}</td>
        <td>${esc(a.etat_conception || '—')}</td>
        <td class="ramp-cell-actions">
            <span class="ramp-badge ${a.actif === false ? 'inactif' : 'actif'}">
                ${a.actif === false ? 'Inactif' : 'Actif'}</span>
            ${modifiable ? `
            <button class="btn btn-outline btn-sm ramp-btn-icone" title="${rt('modifier')}" aria-label="${rt('modifier')}"
                    onclick="rampOuvrirAeronef('${attr(a.id)}')">${icones().edit}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone"
                    title="${a.actif === false ? 'Réactiver' : 'Désactiver'}" aria-label="${a.actif === false ? 'Réactiver' : 'Désactiver'}"
                    onclick="rampBasculerAeronef('${attr(a.id)}')">${icones().toggle}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                    onclick="rampSupprimerAeronef('${attr(a.id)}')" title="${attr(rt('supprimer'))}" aria-label="${attr(rt('supprimer'))}">${icones().delete}</button>` : ''}
        </td>
    </tr>`;

  // Un bandeau par désignation, replié par défaut. Le sous-titre dit ce que
  // le repli cache : combien de variantes, et de quel constructeur.
  const bandeau = (designation: string, variantes: Aeronef[]): string => {
    const ouvert = !!ouverts[designation];
    const constructeurs = [...new Set(variantes.map((a) => a.constructeur).filter(Boolean))];
    const resume = constructeurs.slice(0, 3).join(' · ')
      + (constructeurs.length > 3 ? ` +${constructeurs.length - 3}` : '');
    return `
        <tr class="ramp-groupe-ligne ramp-depliant" onclick="rampAerBasculer(${arg(designation)})">
            <td colspan="3">
                <div class="ramp-gi-entete">
                    <button class="ramp-extension${ouvert ? ' ouvert' : ''}" type="button"
                            aria-expanded="${ouvert}"
                            title="${ouvert ? 'Replier' : 'Déplier'} cette désignation" aria-label="${ouvert ? 'Replier' : 'Déplier'} cette désignation"
                            onclick="event.stopPropagation();rampAerBasculer(${arg(designation)})">
                        ${icones().chevronBas}
                    </button>
                    <strong>${esc(designation)}</strong>
                    <span class="ramp-gi-compte">${variantes.length}</span>
                    ${resume ? `<span class="ramp-sous-titre">${esc(resume)}</span>` : ''}
                </div>
            </td>
            <td class="ramp-cell-actions">
                ${modifiable ? `<button class="btn btn-outline btn-sm ramp-btn-icone"
                        title="Ajouter une variante à ${attr(designation)}" aria-label="Ajouter une variante à ${attr(designation)}"
                        onclick="event.stopPropagation();rampOuvrirAeronef('', ${arg(designation)})"
                        >${icones().add}</button>` : '—'}
            </td>
        </tr>
        ${ouvert ? variantes.map(ligne).join('') : ''}`;
  };

  // Le serveur rend les lignes déjà triées par désignation puis par modèle :
  // il suffit de les découper en tranches successives.
  const groupes: { designation: string; variantes: Aeronef[] }[] = [];
  r.lignes.forEach((a) => {
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.designation === a.designation) dernier.variantes.push(a);
    else groupes.push({ designation: a.designation as string, variantes: [a] });
  });

  const corps = groupes.length
    ? groupes.map((g) => bandeau(g.designation, g.variantes)).join('')
    : `<tr><td colspan="4" class="ramp-table-vide">${rt('aucun_aeronef_criteres')}</td></tr>`;

  const pagination = r.pages > 1 ? `
        <div class="ramp-pagination">
            <button class="btn btn-outline btn-sm" ${r.page <= 1 ? 'disabled' : ''}
                    onclick="rampAerPage(${r.page - 1})">${rt('p_precedent')}</button>
            <span class="ramp-sous-titre">Page ${r.page} sur ${r.pages}</span>
            <button class="btn btn-outline btn-sm" ${r.page >= r.pages ? 'disabled' : ''}
                    onclick="rampAerPage(${r.page + 1})">${rt('p_suivant')}</button>
        </div>` : '';

  return `
    <div class="ramp-actions-bar">
        <span class="ramp-badge compte">
            ${r.total_designations} désignation${r.total_designations > 1 ? 's' : ''}</span>
        <span class="ramp-badge compte">
            ${r.total} aéronef${r.total > 1 ? 's' : ''}</span>
        ${r.pages > 1 ? `<span class="ramp-sous-titre">
            page ${r.page} sur ${r.pages}</span>` : ''}
        <span style="flex:1;"></span>
        <button class="btn btn-outline btn-sm" onclick="rampAerToutDeplier(true)">${rt('p_tout_deplier')}</button>
        <button class="btn btn-outline btn-sm" onclick="rampAerToutDeplier(false)">${rt('p_tout_replier')}</button>
        ${modifiable ? `<button class="btn btn-primary btn-sm" onclick="rampOuvrirAeronef()">
            ${icones().add} ${rt('ajouter')}</button>` : ''}
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th>${rt('p_modele')}</th>
                    <th style="width:24%;">${rt('p_constructeur')}</th>
                    <th style="width:18%;">${rt('p_etat_conception')}</th>
                    <th style="width:200px;text-align:center;">${rt('p_statut_actions')}</th>
                </tr></thead>
                <tbody>${corps}</tbody>
            </table>
        </div>
    </div>
    ${pagination}`;
}

// Les trois listes déroulantes. Le serveur les peuple de ce que les *autres*
// filtres laissent voir : une liste ne se réduit pas à sa propre sélection,
// on peut donc en changer sans repasser par la remise à zéro.
export function rampAerListes(): string {
  const F = rampAerFiltres();
  const r: { designations?: string[]; constructeurs?: string[]; etats?: string[] } = rampEtat().aeronefs.resultat
    || { designations: [], constructeurs: [], etats: [] };
  const liste = (cle: string, vide: string, valeurs: string[]): string => `
        <select class="ramp-select" onchange="rampAerSetFiltre('${cle}', this.value)">
            <option value="">${esc(vide)}</option>
            ${valeurs.map((v) => `<option value="${attr(v)}"
                ${F[cle] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        </select>`;
  return liste('designation', 'Toutes désignations', r.designations as string[])
    + liste('constructeur', 'Tous constructeurs', r.constructeurs as string[])
    + liste('etat', 'Tous États de conception', r.etats as string[]);
}

export function rampRenderAeronefs(): string {
  const F = rampAerFiltres();
  return `
    <div class="ramp-filtres">
        <span id="rampAerListes" class="ramp-contenu-transparent">${rampAerListes()}</span>
        <div class="ramp-recherche-boite">
            <input type="text" placeholder="${attr(rt('f_rechercher'))}…" value="${attr(F.recherche)}"
                   oninput="rampAerChercher(this.value)">
        </div>
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampAerReset()"
                title="${attr(rt('f_reinitialiser'))}" aria-label="${attr(rt('f_reinitialiser'))}">${icones().reset}</button>
    </div>
    <div id="rampAerZone">${rampAerResultats()}</div>`;
}

export function rampOuvrirAeronef(id?: string, designation?: string): void {
  const r: { lignes: Aeronef[] } = rampEtat().aeronefs.resultat || { lignes: [] };
  const a = id ? r.lignes.find((x) => x.id === id) : null;
  rampEtat().aeronefEnCours = a ? { ...a } : null;
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${a ? rt('modifier') : rt('ajouter')} — ${rt('p_onglet_aeronefs')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <div class="ramp-paire">
                    <div class="ramp-champ">
                        <label>${rt('designation_aeronef')}</label>
                        <input class="ramp-input" id="rampAerDesignation" placeholder="ex. A320"
                               value="${attr((a || {} as Aeronef).designation || designation || '')}">
                    </div>
                    <div class="ramp-champ">
                        <label>${rt('p_modele')}</label>
                        <input class="ramp-input" id="rampAerModele" placeholder="ex. AIRBUS A-320-214"
                               value="${attr((a || {} as Aeronef).modele || '')}">
                    </div>
                </div>
                <div class="ramp-paire">
                    <div class="ramp-champ">
                        <label>Constructeur</label>
                        <input class="ramp-input" id="rampAerConstructeur" placeholder="ex. AIRBUS"
                               value="${attr((a || {} as Aeronef).constructeur || '')}">
                    </div>
                    <div class="ramp-champ">
                        <label>${rt('p_etat_conception')}</label>
                        <input class="ramp-input" id="rampAerEtat" placeholder="ex. FRANCE"
                               value="${attr((a || {} as Aeronef).etat_conception || '')}">
                    </div>
                </div>
                <p class="ramp-erreur" id="rampAerErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerAeronef()">
                    ${icones().check} ${rt('enregistrer')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnregistrerAeronef(): Promise<void> {
  const a: Aeronef = rampEtat().aeronefEnCours || {};
  const v = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';
  const err = document.getElementById('rampAerErreur');
  const corps = {
    designation: v('rampAerDesignation'), modele: v('rampAerModele'),
    constructeur: v('rampAerConstructeur'), etat_conception: v('rampAerEtat'),
  };
  if (!corps.designation.trim()) { (err as HTMLElement).textContent = champRequis('designation'); return; }
  if (!corps.modele.trim()) { (err as HTMLElement).textContent = champRequis('modele_variante'); return; }
  try {
    if (a.id) await rampApi(`/aeronefs/${a.id}`, { method: 'PUT', body: JSON.stringify(corps) });
    else await rampApi('/aeronefs', { method: 'POST', body: JSON.stringify(corps) });
    rampFermerModal();
    // La désignation touchée s'ouvre : l'agent voit ce qu'il vient d'écrire.
    rampEtat().aeronefs.ouverts[corps.designation.trim().toUpperCase()] = true;
    await rampChargerAeronefs();
    rampToast(rt('aeronef_enregistre'));
  } catch (e) { (err as HTMLElement).textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

export async function rampBasculerAeronef(id: string): Promise<void> {
  try {
    await rampApi(`/aeronefs/${id}/actif`, { method: 'PUT', body: '{}' });
    await rampChargerAeronefs();
  } catch (e) { rampToast(messageDe(e) || rt('m_action_impossible'), 'error'); }
}

export async function rampSupprimerAeronef(id: string): Promise<void> {
  const r: { lignes: Aeronef[] } = rampEtat().aeronefs.resultat || { lignes: [] };
  const a: Aeronef = r.lignes.find((x) => x.id === id) || {};
  if (!await confirmer(`Supprimer « ${a.designation} — ${a.modele} » ?`)) return;
  try {
    await rampApi(`/aeronefs/${id}`, { method: 'DELETE' });
    await rampChargerAeronefs();
    rampToast(rt('aeronef_supprime'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}
