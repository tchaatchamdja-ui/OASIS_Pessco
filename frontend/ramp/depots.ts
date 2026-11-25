// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le dépôt de fichiers : les relevés mensuels
// que chaque État dépose, leurs facettes, le formulaire et l'envoi (ADR-003, 5.c — n° 5.f.148).
// Converti à la lettre depuis `ramp-parametres.js`.
import {
  attr, champRequis, confirmer, esc, estAdmin, estRegional, icones, memoriserDefilement, messageDe,
  messageErreur, moisLongs, norm, peutContribuer, rampAfficherModal, rampApi, rampApiRacine,
  rampEtat, rampFermerModal, rampRenderPage, rampToast, rt,
} from './partage';
import type { CompteRamp, Depot, DonneesParam } from './partage';

// ══════════════════════════════════════
//  Écran 6 — Dépôt de fichiers
// ══════════════════════════════════════
// Chaque État y dépose ses relevés mensuels. Le déposant et le gestionnaire
// modifient ou retirent ; le coordonnateur régional consulte et télécharge.

export const RAMP_ANNEES_DEPOT = (): string[] => {
  const a = new Date().getFullYear();
  return Array.from({ length: 6 }, (_, i) => String(a - i));
};

export const rampTaille = (o: unknown): string => {
  const n = Number(o) || 0;
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`;
  return `${(n / (1024 * 1024)).toFixed(1)} Mo`;
};

export const rampHorodatage = (v: unknown): string => {
  const d = v ? new Date(v as string) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';
};

export const rampPeutModifierDepot = (d: Depot): boolean => estAdmin()
  || (rampEtat().user || {} as CompteRamp).username === d.depose_par;
export const rampPeutTelecharger = (d: Depot): boolean => rampPeutModifierDepot(d) || estRegional();

export async function rampChargerDepots(): Promise<void> {
  try {
    (rampEtat().data as DonneesParam).depots = await rampApi('/depots') as Depot[];
    const corps = document.querySelector('[data-corps="depots"]');
    if (corps) corps.innerHTML = rampLignesDepots();
    // Les facettes dépendent des dépôts : elles se refont avec eux. Un
    // rendu complet boucherait — `rampChargerDepots` est appelée **depuis**
    // `rampRenderPage`.
    const filtres = document.querySelector('[data-filtres="depots"]');
    if (filtres) filtres.innerHTML = rampFiltresDepots();
  } catch (e) { rampToast(messageDe(e) || rt('m_depots_indisponibles'), 'error'); }
}

// Les dépôts retenus à un jeu de critères donné : la liste s'en sert, les
// filtres aussi, pour ne proposer que des mois et des déposants qui existent.
export function rampDepotsFiltres(criteres: Record<string, unknown> | null | undefined): Depot[] {
  const F: Record<string, unknown> = criteres || {};
  const q = norm(F.depotRecherche || '');
  return (rampEtat().data as DonneesParam).depots.filter((d) =>
    (!F.depotAnnee || d.annee === F.depotAnnee)
    && (!F.depotMois || d.mois === F.depotMois)
    && (!F.depotAuteur || d.depose_par === F.depotAuteur)
    && (!q || norm(`${d.nom} ${d.nom_origine} ${d.depose_par} ${d.mois} ${d.annee}`).includes(q)));
}

export function rampDepotFacette(cle: string, valeurDe: (d: Depot) => string | undefined): string[] {
  const F = rampEtat().filtres;
  const v = new Set<string>();
  rampDepotsFiltres({ ...F, [cle]: '' }).forEach((d) => {
    const x = valeurDe(d); if (x) v.add(x);
  });
  if (F[cle]) v.add(F[cle] as string);
  return [...v];
}

export function rampLignesDepots(): string {
  const liste = rampDepotsFiltres(rampEtat().filtres);
  if (!liste.length) return `<tr><td colspan="7" class="ramp-table-vide">${rt('aucun_depot')}</td></tr>`;
  return liste.map((d) => `<tr>
        <td><strong>${esc(d.nom)}</strong>
            <div style="font-size:.72rem;color:var(--text-muted);">${esc(d.nom_origine || '')}</div></td>
        <td>${esc(d.mois)} ${esc(d.annee)}</td>
        <td>${esc(rampTaille(d.taille))}</td>
        <td>${esc(d.depose_par)}</td>
        <td>${esc(rampHorodatage(d.depose_le))}</td>
        <td class="ramp-cell-actions">
            ${rampPeutTelecharger(d)
                ? `<a class="btn btn-outline btn-sm ramp-btn-icone" title="${attr(rt('telecharger'))}"
                       href="${rampApiRacine()}/depots/${d.id}/fichier">${icones().download}</a>`
                : '<span style="color:var(--text-muted);font-size:.78rem;">—</span>'}
        </td>
        <td class="ramp-cell-actions">
            ${rampPeutModifierDepot(d)
                ? `<button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampOuvrirDepot('${d.id}')"
                           title="${attr(rt('modifier'))}" aria-label="${attr(rt('modifier'))}">${icones().edit}</button>
                   <button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                           onclick="rampSupprimerDepot('${d.id}')" title="${attr(rt('supprimer'))}" aria-label="${attr(rt('supprimer'))}">${icones().delete}</button>`
                : '<span style="color:var(--text-muted);font-size:.78rem;">—</span>'}
        </td>
    </tr>`).join('');
}

// ── Les facettes des dépôts, et une écriture qui ne se voyait qu'à moitié ──
//
// `rampChargerDepots()` ne rafraîchissait que le **corps du tableau**. La barre
// de filtres, elle, gardait les options calculées au premier rendu — c'est-à-dire
// **avant** que les dépôts ne soient chargés. Conséquences, mesurées par la
// ronde de RAMP (ADR-003 n° 5.f.32) :
//
//   — à l'arrivée sur l'écran, les trois listes d'année, de mois et de
//     déposant restaient **vides**, alors que la table affichait les dépôts ;
//   — après un dépôt, son année n'apparaissait pas dans le filtre, et l'agent
//     ne pouvait pas filtrer sur ce qu'il venait de déposer.
//
// La barre est donc extraite et porte son propre point d'ancrage, pour être
// rafraîchie par le même mécanisme partiel que le corps. Elle n'est **pas**
// refaite par la recherche : son champ y vit, et son curseur serait perdu à
// chaque frappe — c'est la raison d'être du redessin partiel.
export function rampFiltresDepots(): string {
  const F = rampEtat().filtres;
  const auteurs = rampDepotFacette('depotAuteur', (d) => d.depose_par)
    .sort((a, b) => a.localeCompare(b, 'fr'));
  const annees = rampDepotFacette('depotAnnee', (d) => d.annee).sort((a, b) => Number(b) - Number(a));
  const mois = rampDepotFacette('depotMois', (d) => d.mois)
    .sort((a, b) => moisLongs().indexOf(a) - moisLongs().indexOf(b));
  const opt = (v: string, l: string, cur: unknown): string => `<option value="${attr(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
  // Même disposition que les autres filtres du module : les listes de largeur
  // égale, puis la recherche qui prend ce qui reste du rang.
  return `
        <select class="ramp-select" onchange="rampSetFiltre('depotAnnee', this.value)">
            <option value="">${rt('f_annees')}</option>
            ${annees.map((a) => opt(a, a, F.depotAnnee)).join('')}
        </select>
        <select class="ramp-select" onchange="rampSetFiltre('depotMois', this.value)">
            <option value="">${rt('p_tous_mois')}</option>
            ${mois.map((m) => opt(m, m, F.depotMois)).join('')}
        </select>
        <select class="ramp-select" onchange="rampSetFiltre('depotAuteur', this.value)">
            <option value="">${rt('p_tous_deposants')}</option>
            ${auteurs.map((a) => opt(a, a, F.depotAuteur)).join('')}
        </select>
        <div class="ramp-recherche-boite">
            <input type="text" placeholder="${rt('rechercher_depot')}"
                   value="${attr(F.depotRecherche || '')}"
                   oninput="rampChercherDepot(this.value)">
        </div>
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampResetFiltresDepot()"
                title="${rt('reinitialiser_filtres')}" aria-label="${rt('reinitialiser_filtres')}">${icones().reset}</button>`;
}

export function rampRenderDepot(): string {
  return `
    <div class="ramp-page-header">
        <h2>${rt('p_depot_titre')}</h2>
        <span class="ramp-sous-titre">${rt('p_depot_sous')}</span>
    </div>
    <div class="ramp-filtres" data-filtres="depots">${rampFiltresDepots()}</div>
    <div class="ramp-actions-bar">
        <span style="flex:1;"></span>
        ${peutContribuer()
            ? `<button class="btn btn-primary btn-sm" onclick="rampOuvrirDepot()">
                   ${icones().add} Déposer un fichier</button>` : ''}
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th>${rt('c_intitule')}</th>
                    <th style="width:150px;">${rt('p_periode')}</th>
                    <th style="width:90px;">${rt('p_taille')}</th>
                    <th style="width:180px;">${rt('p_depose_par')}</th>
                    <th style="width:150px;">${rt('p_le')}</th>
                    <th style="width:80px;text-align:center;">${rt('c_fichier')}</th>
                    <th style="width:110px;text-align:center;">${rt('c_actions')}</th>
                </tr></thead>
                <tbody data-corps="depots">${rampLignesDepots()}</tbody>
            </table>
        </div>
    </div>`;
}

// La recherche ne redessine que le corps du tableau : re-rendre la page
// entière ferait perdre le curseur à chaque frappe.
export function rampChercherDepot(valeur: string): void {
  rampEtat().filtres.depotRecherche = valeur;
  const corps = document.querySelector('[data-corps="depots"]');
  if (!corps) { rampRenderPage(); return; }
  const rendreDefilement = memoriserDefilement();
  corps.innerHTML = rampLignesDepots();
  rendreDefilement();
}

export function rampResetFiltresDepot(): void {
  const F = rampEtat().filtres;
  F.depotAnnee = ''; F.depotMois = ''; F.depotAuteur = ''; F.depotRecherche = '';
  rampRenderPage();
}

export function rampOuvrirDepot(id?: string): void {
  const d = id ? (rampEtat().data as DonneesParam).depots.find((x) => x.id === id) : null;
  rampEtat().depotEnCours = d ? { ...d } : {};
  const nouveau = !d;
  const maintenant = new Date();
  const opt = (v: string, l: string, cur: unknown): string => `<option value="${attr(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${nouveau ? 'Déposer un fichier' : 'Modifier le dépôt'}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                ${nouveau ? `
                <div class="ramp-champ">
                    <label>Fichier</label>
                    <div class="ramp-depot-zone" onclick="document.getElementById('rampFichierDepot').click()">
                        ${icones().upload}
                        <div id="rampNomFichier" style="margin-top:.4rem;font-weight:600;">${rt('choisir_fichier')}</div>
                        <div style="font-size:.78rem;">xlsx, xls, csv, pdf, docx, zip, images — 50 Mo maximum</div>
                    </div>
                    <input type="file" id="rampFichierDepot" style="display:none;"
                           onchange="document.getElementById('rampNomFichier').textContent = this.files[0] ? this.files[0].name : 'Choisir un fichier';">
                </div>` : ''}
                <div class="ramp-champ">
                    <label>${rt('c_intitule')}</label>
                    <input class="ramp-input" id="rampDepotNom" value="${attr((d || {} as Depot).nom || '')}"
                           placeholder="${rt('ex_depot')}">
                </div>
                <div class="ramp-paire">
                    <div class="ramp-champ">
                        <label>${rt('annee_label')}</label>
                        <select class="ramp-select" id="rampDepotAnnee">
                            ${RAMP_ANNEES_DEPOT().map((a) =>
                                opt(a, a, (d || {} as Depot).annee || String(maintenant.getFullYear()))).join('')}
                        </select>
                    </div>
                    <div class="ramp-champ">
                        <label>Mois</label>
                        <select class="ramp-select" id="rampDepotMois">
                            ${moisLongs().map((m) =>
                                opt(m, m, (d || {} as Depot).mois || moisLongs()[maintenant.getMonth()])).join('')}
                        </select>
                    </div>
                </div>
                <p class="ramp-erreur" id="rampDepotErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerDepot()">
                    ${icones().check} ${rt('enregistrer')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnregistrerDepot(): Promise<void> {
  const d: Depot = rampEtat().depotEnCours || {};
  const err = document.getElementById('rampDepotErreur');
  const nom = ((document.getElementById('rampDepotNom') || {}) as { value?: string }).value || '';
  const annee = ((document.getElementById('rampDepotAnnee') || {}) as { value?: string }).value || '';
  const mois = ((document.getElementById('rampDepotMois') || {}) as { value?: string }).value || '';
  if (!nom.trim()) { (err as HTMLElement).textContent = champRequis('intitule'); return; }

  try {
    if (d.id) {
      await rampApi(`/depots/${d.id}`, {
        method: 'PUT', body: JSON.stringify({ nom, annee, mois }),
      });
    } else {
      const champ = document.getElementById('rampFichierDepot') as HTMLInputElement | null;
      const fichier = champ && (champ.files as FileList)[0];
      if (!fichier) { (err as HTMLElement).textContent = 'Choisissez un fichier'; return; }
      const fd = new FormData();
      fd.append('file', fichier);
      fd.append('nom', nom);
      fd.append('annee', annee);
      fd.append('mois', mois);
      const r = await fetch(`${rampApiRacine()}/depots`, { method: 'POST', credentials: 'same-origin', body: fd });
      const rep: unknown = await r.json();
      if (!r.ok) throw new Error(messageErreur(rep as Parameters<typeof messageErreur>[0], r.status));
    }
    rampFermerModal();
    await rampChargerDepots();
    rampToast(rt('depot_enregistre'));
  } catch (e) { (err as HTMLElement).textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

export async function rampSupprimerDepot(id: string): Promise<void> {
  const d: Depot = (rampEtat().data as DonneesParam).depots.find((x) => x.id === id) || {};
  if (!await confirmer(rt('confirmer_suppr_depot', d.nom))) return;
  try {
    await rampApi(`/depots/${id}`, { method: 'DELETE' });
    await rampChargerDepots();
    rampToast(rt('depot_supprime'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}
