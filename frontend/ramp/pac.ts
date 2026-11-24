// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : suivi d'un
// écart — plan d'actions correctives et preuves (ADR-003, 5.c — n° 5.f.145).
//
// Repris du suivi des PAC du module « Exécution de la Surveillance » et ramené
// à ce qu'appelle une inspection sur aire de trafic : la cause du constat, la
// correction apportée sur-le-champ, la mesure qui empêche la répétition, et
// les preuves de l'une et de l'autre.
//
// Deux volets, glissés depuis la droite : le plan lui-même, et le dépôt des
// preuves — celui-ci n'est que la moitié « preuves » du premier, pour l'agent
// qui n'a que des pièces à joindre.
//
// Ce fichier porte le plan ; l'évaluation, les suivis et le volet des preuves
// sont dans `pac-suivi.ts`, pour tenir chacun sous les six cents lignes.
//
// Converti à la lettre depuis `ramp-pac.js` : les mêmes gardes, dans le même
// ordre, les mêmes requêtes, le même HTML au caractère près.
import {
  type EcartSuivi, type InspectionEtat, arg, attr, dateCourte, esc, horodatage, icones, jourCourant,
  libelleItem, loadData, peutContribuer, rampAfficherModal, rampAfficherSlider, rampApi,
  rampApiRacine, rampEtat, rampFermerModal, rampFermerSlider, rampRenderPage, rampToast, rt,
  taille,
} from './partage';
import {
  rampPacEvaluation, rampPacEvaluationHtml, rampPacPeutEvaluer, rampPacResultatsHtml,
} from './pac-suivi';

// Le message d'une erreur levée : l'ancien lisait `x.message` sur ce qu'il
// recevait, sans garde. Un refus `null` lève donc dans le `catch`, ici comme là.
export const messageDe = (e: unknown): string | undefined => (e as { message?: string }).message;

export const RAMP_PAC_CHAMPS = ['cause_primaire', 'action_curative', 'curative_date_prevue',
  'actions_correctives', 'corrective_date_prevue'];

// L'écart tel que les états le connaissent, avec son inspection.
export function rampEcartDe(id: unknown): EcartSuivi | null {
  let trouve: EcartSuivi | null = null;
  ((rampEtat().data as { inspections?: InspectionEtat[] }).inspections || []).forEach((i) => {
    (i.anomalies || []).forEach((a) => { if (a.id === id) trouve = { ...a, inspection: i }; });
  });
  return trouve;
}

export const rampPacSoumis = (e: EcartSuivi | null | undefined): boolean => !!((e || {}).pac || {}).soumis_le;

// ══════════════════════════════════════
//  Volet « Plan d'actions correctives »
// ══════════════════════════════════════

export function rampOuvrirPac(id: unknown): void {
  rampEtat().pacEnCours = rampEcartDe(id);
  if (!rampEtat().pacEnCours) { rampToast(rt('ecart_introuvable'), 'error'); return; }
  rampVoletPac();
}

export function rampVoletPac(): void {
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerPac()">
                ${icones().back} Retour
            </button>
            <span style="display:flex;">${icones().clipboard}</span>
            <span class="ramp-slider-titre">${rt('pac_titre')}</span>
        </div>
        <div class="ramp-slider-body ramp-pac-corps">${rampPacHtml()}</div>`, 'max');
  rampEtat().voletRejouer = rampVoletPac;
}

export function rampFermerPac(): void {
  rampEtat().pacEnCours = null;
  rampFermerSlider();
  rampRenderPage();
}

// Repères de l'écart traité : de quel constat il s'agit, sur quel appareil,
// et de quelle inspection il provient. Rendus en lignes intitulé/valeur, dans
// la section qui ouvre chaque volet.
export function rampPacReperes(complet: unknown): string {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const i = e.inspection || {} as InspectionEtat;
  const ligne = (titre: unknown, valeur: unknown): string => `<div class="ramp-poi-recap-ligne">
        <dt>${esc(titre)}</dt><dd>${valeur || '<span class="ramp-vide">—</span>'}</dd></div>`;
  return `
        ${ligne(rt('c_poi'), esc(i.poi_reference || '—'))}
        ${ligne(rt('c_item'), `${esc(e.itemCode || '—')}${libelleItem(e.itemCode)
    ? ` — ${esc(libelleItem(e.itemCode))}` : ''}`)}
        ${ligne(rt('c_categorie'), esc(e.categorie || '—'))}
        ${complet ? ligne(rt('c_ref_std'), esc(e.stdRef || '—')) : ''}
        ${ligne(rt('c_exploitant'), esc(i.exploitant || '—'))}
        ${ligne(rt('c_immat_court'), esc(i.immatriculation || '—'))}
        ${ligne(rt('c_date'), esc(dateCourte(i.date)))}
        ${ligne(rt('c_statut'), esc(e.suivi || i.status || '—'))}`;
}

// Liste des preuves rattachées à une action, avec dépôt et retrait.
export function rampPacPreuves(action: string, modifiable: unknown, sansLabel?: unknown): string {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const liste = (e.preuves || []).filter((p) => p.action === action);
  const lignes = liste.map((p) => `
        <div class="ramp-pac-preuve">
            <div>
                <strong>${esc(p.intitule)}</strong>
                <div class="ramp-desc">${esc(p.nom_origine)} · ${esc(taille(p.taille))}
                    · ${esc(horodatage(p.depose_le))}</div>
                ${p.commentaire ? `<div class="ramp-desc">${esc(p.commentaire)}</div>` : ''}
            </div>
            <a class="btn btn-outline btn-sm ramp-btn-icone" title="${rt('telecharger')}"
               href="${rampApiRacine()}/ecarts/${attr(e.id)}/preuves/${attr(p.id)}/fichier">${icones().download}</a>
            ${modifiable ? `<button class="btn btn-outline btn-sm ramp-btn-icone"
                    style="color:#dc2626;border-color:#dc2626;" title="Retirer" aria-label="Retirer"
                    onclick="rampSupprimerPreuve(${arg(p.id)})">${icones().delete}</button>` : ''}
        </div>`).join('');

  return `
    <div class="ramp-pac-preuves" id="rampPacPreuves_${action}">
        ${sansLabel ? '' : '<label>' + rt('preuves_action') + '</label>'}
        ${lignes || `<p class="ramp-sous-titre" style="margin:.2rem 0;">${rt('aucune_preuve_deposee')}</p>`}
        ${modifiable ? `<button class="btn btn-outline btn-sm" style="margin-top:.35rem;"
                onclick="rampOuvrirDepotPreuve(${arg(action)})">
            ${icones().add} Ajouter une preuve</button>` : ''}
    </div>`;
}

// ── Fil d'avancement ──
// Deux temps : le plan se rédige puis se soumet ; l'autorité le renvoie pour
// reprise ou solde l'écart. Les boutons du moment se tiennent au bout du fil.
export const RAMP_PAC_ETAPES = (): { cle: string; label: string }[] => [
  { cle: 'soumission', label: rt('pac_etape_soumission') },
  { cle: 'cloture', label: rt('pac_etape_cloture') },
];

export const rampPacEtape = (): string => {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  if (((e.evaluation || {}).cloture || {}).effective === 'OUI') return 'cloturee';
  return rampPacSoumis(e) ? 'cloture' : 'soumission';
};

export function rampPacEtapeInfo(cle: string): string {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const pac = e.pac || {};
  const cl = (e.evaluation || {}).cloture || {};
  if (cle === 'soumission') {
    if (pac.renvoye_le && !pac.soumis_le) {
      return `Renvoyé le ${horodatage(pac.renvoye_le)} par ${pac.renvoye_par || '—'}`;
    }
    return pac.soumis_le ? `Soumis le ${horodatage(pac.soumis_le)} par ${pac.soumis_par || '—'}`
      : 'Plan en cours de rédaction';
  }
  return cl.effective === 'OUI'
    ? `Écart soldé${cl.date_solde ? ` le ${dateCourte(cl.date_solde)}` : ''}${
      cl.solde_par ? ` par ${cl.solde_par}` : ''}`
    : 'En attente de clôture';
}

export function rampPacActions(): string {
  const etape = rampPacEtape();
  const b: string[] = [];
  if (etape === 'soumission' && peutContribuer()) {
    b.push(`<button class="btn btn-primary btn-sm" onclick="rampEnregistrerPac(true)">${rt('poi_soumettre')}</button>`);
  }
  if (etape === 'cloture' && rampPacPeutEvaluer()) {
    b.push(`<button class="btn btn-outline btn-sm ramp-btn-renvoi"
                onclick="rampPacModalRenvoi()">${rt('poi_renvoyer')}</button>`);
    b.push(`<button class="btn btn-primary btn-sm" onclick="rampPacModalCloture()">${rt('pac_cloturer')}</button>`);
  }
  return b.join('');
}

export function rampPacFil(): string {
  const etape = rampPacEtape();
  const rang = ({ soumission: 0, cloture: 1, cloturee: 2 } as Record<string, number>)[etape] as number;
  const pac = (rampEtat().pacEnCours || {} as EcartSuivi).pac || {};
  const renvoye = !!pac.renvoye_le && !pac.soumis_le;
  const etapes = RAMP_PAC_ETAPES().map((x, i) => {
    const classe = i < rang ? 'done' : (i === rang ? 'current' : '');
    return `<span class="eval-step ramp-proc-step ${i === 0 && renvoye ? 'rejected' : classe}"
                    title="${attr(rampPacEtapeInfo(x.cle))}">${esc(x.label)}</span>`;
  }).join('');
  return `
    <div class="ramp-proc-barre">
        <div class="eval-steps ramp-proc-fil">${etapes}</div>
        <div class="ramp-proc-actions">${rampPacActions()}</div>
    </div>`;
}

// Renvoi et clôture se confirment : l'un rouvre la rédaction, l'autre solde.
export function rampPacModalRenvoi(): void {
  const suivis = (rampPacEvaluation().verification.suivis || []);
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${rt('renvoyer_plan')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <p class="ramp-note">
                    Le plan repasse en rédaction pour que les commentaires de suivi soient pris
                    en compte. La date de soumission est effacée ; le renvoi est consigné.
                </p>
                ${suivis.length ? `<div class="ramp-poi-version-corps">
                    ${suivis.map((x) => `<div class="ramp-poi-commentaire-lu">
                        <i>${esc(horodatage(x.date))} · ${esc(x.auteur || '—')}</i>
                        <div class="ramp-desc">${esc(x.texte)}</div>
                    </div>`).join('')}</div>`
    : `<p class="ramp-erreur">${rt('renvoi_sans_suivi')}</p>`}
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">Annuler</button>
                <button class="btn btn-primary btn-sm ramp-btn-renvoi"
                        onclick="rampPacRenvoyer()">${icones().back} Confirmer le renvoi</button>
            </div>
        </div>
    </div>`);
}

export function rampPacModalCloture(): void {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const cl = rampPacEvaluation().cloture;
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${rt('cloturer_ecart')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <p class="ramp-note">
                    La clôture solde l’écart ${esc(e.itemCode || '')} : son suivi passe à
                    « Clôturé ». Les résultats de suivi restent consultables.
                </p>
                <div class="ramp-poi-grille ramp-poi-grille-2">
                    <div class="ramp-champ">
                        <label>${rt('pac_date_solde')}</label>
                        <input class="ramp-input" type="date" id="rampPacClotureDate"
                               value="${attr(cl.date_solde || jourCourant())}">
                    </div>
                    <div class="ramp-champ">
                        <label>${rt('pac_solde_par')}</label>
                        <input class="ramp-input" id="rampPacClotureQui" value="${attr(cl.solde_par || '')}">
                    </div>
                </div>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">Annuler</button>
                <button class="btn btn-primary btn-sm" onclick="rampPacCloturer()">${rt('confirmer_cloture')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampPacRenvoyer(): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  try {
    await rampApi(`/ecarts/${e.id}/pac/renvoyer`, { method: 'POST', body: '{}' });
    rampFermerModal();
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPac();
    rampToast(rt('plan_renvoye_reprise'));
  } catch (x) { rampToast(messageDe(x) || rt('m_renvoi_impossible'), 'error'); }
}

export async function rampPacCloturer(): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  const corps = {
    date_solde: ((document.getElementById('rampPacClotureDate') || {}) as { value?: string }).value || '',
    solde_par: ((document.getElementById('rampPacClotureQui') || {}) as { value?: string }).value || '',
  };
  try {
    await rampApi(`/ecarts/${e.id}/cloturer`, { method: 'POST', body: JSON.stringify(corps) });
    rampFermerModal();
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPac();
    rampToast(rt('ecart_cloture'));
  } catch (x) { rampToast(messageDe(x) || rt('m_cloture_impossible'), 'error'); }
}

export function rampPacHtml(): string {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const pac = e.pac || {};
  const modifiable = peutContribuer();
  const d = modifiable ? '' : 'disabled';
  const soumis = rampPacSoumis(e);

  return `
    <div class="ramp-poi-haut">${rampPacFil()}</div>

    <div class="ramp-card ramp-card-bandeau">
        <div class="ramp-card-entete">
            <span class="ramp-card-lettre">A</span>${rt('pac_constat')}</div>
        <dl class="ramp-poi-recap">
            ${rampPacReperes(true)}
            <div class="ramp-poi-recap-ligne" style="grid-column:1/-1;"><dt>Description</dt>
                <dd>${esc(e.description || '—')}</dd></div>
        </dl>
    </div>

    <div class="ramp-pac-rang">
    <div class="ramp-card ramp-card-bandeau ramp-pac-plan">
        <div class="ramp-card-entete">
            <span class="ramp-card-lettre">B</span>${rt('pac_actions')}
            ${soumis ? `<span class="ramp-poi-envoi-etat">Soumis ${esc(
    horodatage(pac.soumis_le))} par ${esc(pac.soumis_par || '—')}</span>` : ''}
        </div>
        <div class="ramp-poi-envoi-corps">
            <div class="ramp-champ">
                <label>${rt('pac_cause')}</label>
                <textarea class="ramp-input" rows="2" id="rampPac_cause_primaire" ${d}
                          placeholder="${rt('cause_ecart')}">${esc(pac.cause_primaire || '')}</textarea>
            </div>
            <div class="ramp-champ">
                <!-- L'échéance se tient au bout de la ligne du libellé ; le
                     champ d'action occupe ensuite toute la largeur. -->
                <div class="ramp-pac-ligne">
                    <label>${rt('pac_mesures_immediates')}</label>
                    <span class="ramp-pac-echeance">
                        <label for="rampPac_curative_date_prevue">${rt('com_c_date')}</label>
                        <input class="ramp-input" type="date" id="rampPac_curative_date_prevue" ${d}
                               value="${attr(pac.curative_date_prevue || '')}">
                    </span>
                </div>
                <textarea class="ramp-input" rows="2" id="rampPac_action_curative" ${d}
                          placeholder="${rt('correction_immediate')}">${esc(pac.action_curative || '')}</textarea>
            </div>
            ${rampPacPreuves('curative', modifiable)}

            <div class="ramp-champ" style="margin-top:.8rem;">
                <div class="ramp-pac-ligne">
                    <label>${rt('pac_mesures_complementaires')}</label>
                    <span class="ramp-pac-echeance">
                        <label for="rampPac_corrective_date_prevue">${rt('com_c_date')}</label>
                        <input class="ramp-input" type="date" id="rampPac_corrective_date_prevue" ${d}
                               value="${attr(pac.corrective_date_prevue || '')}">
                    </span>
                </div>
                <textarea class="ramp-input" rows="2" id="rampPac_actions_correctives" ${d}
                          placeholder="${rt('action_preventive')}">${esc(pac.actions_correctives || '')}</textarea>
            </div>
            ${rampPacPreuves('corrective', modifiable)}
        </div>
    </div>
    <div id="rampPacEvaluation" class="ramp-poi-commentaires${
  rampEtat().pacEvaluationRepliee ? ' replie' : ''}">${rampPacEvaluationHtml()}</div>
    </div>

    ${rampPacResultatsHtml()}

    ${modifiable ? `
    <div class="ramp-poi-bas">
        <span class="ramp-sous-titre">
            ${rt('soumission_plan_aide')}
        </span>
        <span style="flex:1;"></span>
        <button class="btn btn-outline btn-sm" onclick="rampEnregistrerPac(false)">${rt('enregistrer')}</button>
    </div>` : ''}`;
}

const rampPacCorps = (): Record<string, string> => {
  const corps: Record<string, string> = {};
  RAMP_PAC_CHAMPS.forEach((k) => {
    corps[k] = ((document.getElementById(`rampPac_${k}`) || {}) as { value?: string }).value || '';
  });
  return corps;
};

export async function rampEnregistrerPac(soumettre: unknown): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  try {
    await rampApi(`/ecarts/${e.id}/pac`, {
      method: 'PUT', body: JSON.stringify({ ...rampPacCorps(), soumettre: !!soumettre }),
    });
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPac();
    rampToast(soumettre ? rt('pac_soumis_titre') : rt('m_plan_enregistre'));
  } catch (err) { rampToast(messageDe(err) || rt('m_enregistrement_impossible'), 'error'); }
}
