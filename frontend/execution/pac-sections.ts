// OASIS — « Exécution de la Surveillance » (SURV) : les sections du volet de
// suivi d'un PAC — les bandeaux d'information, le rappel de la constatation, le
// plan d'actions correctives, les commentaires de suivi, les résultats
// (ADR-003, 5.c — n° 5.f.164).
//
// Portage, à la lettre, du milieu d'`exec-pac.js` : les gabarits sont repris à
// l'octet (transcrits par programme, le banc compare le DOM rendu).
import {
  badgeGravite, commentaireSuiviHtml, dateLisible, esc, escAttr, icones, suiviHtml, te,
} from './partage';
import { _execAjustBoutons, _execAjustVoletHtml } from './pac-ajustement';
import type { ContextePac } from './pac-contexte';

// `exec-pac-suivi.js` déclare les items commentables par un `const` du premier
// niveau : une globale lexicale, absente de `window`. Lue par son nom nu, comme
// l'ancien — absente, elle lève là où l'ancien levait.
declare const EXEC_PAC_ITEMS_COMMENTABLES: string[];

// Bandeaux d’information : renvois, soumissions, preuves, clôture.
export function _execPacBandeauxHtml(c: ContextePac): string {
  const {
    fnc, isSoldee, submitInfo, modes, modeAmendement, modePreuves,
    verification, rejetInfo, preuvesInfo, preuvesRefus, retourMiseEnOeuvre,
  } = c;
  return `
    ${rejetInfo ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#fef2f2;border-left:4px solid #dc2626;border-radius:6px;">
        <div style="font-weight:600;color:#991b1b;margin-bottom:0.2rem;font-size:0.85rem;">${icones().x} ${te('pac_renvoye_titre')} ${rejetInfo.date ? `(${dateLisible(rejetInfo.date)})` : ''} ${rejetInfo.auteur ? `— ${esc(rejetInfo.auteur)}` : ''}</div>
        <div style="font-size:0.8rem;color:#7f1d1d;"><strong>${te('motif')} :</strong> ${esc(rejetInfo.motif || '')}</div>
    </div>` : ''}
    ${submitInfo ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#f0fdf4;border-left:4px solid #16a34a;border-radius:6px;">
        <div style="font-weight:600;color:#166534;margin-bottom:0.2rem;font-size:0.85rem;">${icones().check} ${te('pac_soumis_titre')} ${submitInfo.date ? `(${dateLisible(submitInfo.date)})` : ''} ${submitInfo.auteur ? `— ${esc(submitInfo.auteur)}` : ''}</div>
        <div style="font-size:0.8rem;color:#14532d;"><strong>${te('motif')} :</strong> ${esc(submitInfo.motif || '')}</div>
    </div>` : ''}
    ${preuvesInfo ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#eff6ff;border-left:4px solid #2563eb;border-radius:6px;">
        <div style="font-weight:600;color:#1e40af;font-size:0.85rem;">${icones().check} ${te('preuves_soumises_titre')} ${preuvesInfo.date ? `(${dateLisible(preuvesInfo.date)})` : ''} ${preuvesInfo.auteur ? `— ${esc(preuvesInfo.auteur)}` : ''}</div>
    </div>` : ''}
    ${preuvesRefus ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#fef2f2;border-left:4px solid #dc2626;border-radius:6px;">
        <div style="font-weight:600;color:#991b1b;margin-bottom:0.2rem;font-size:0.85rem;">${icones().x} ${te('preuves_refusees_titre')} ${preuvesRefus.date ? `(${dateLisible(preuvesRefus.date)})` : ''} ${preuvesRefus.auteur ? `— ${esc(preuvesRefus.auteur)}` : ''}</div>
        <div style="font-size:0.8rem;color:#7f1d1d;"><strong>${te('motif')} :</strong> ${esc(preuvesRefus.motif || '')}</div>
    </div>` : ''}
    ${verification.preuves_acceptees === 'OUI' ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#f0fdf4;border-left:4px solid #16a34a;border-radius:6px;">
        <div style="font-weight:600;color:#166534;font-size:0.85rem;">${icones().check} ${te('preuves_acceptees_titre')} ${verification.date_acceptation_preuves ? `(${dateLisible(verification.date_acceptation_preuves)})` : ''} ${verification.acceptees_par ? `— ${esc(verification.acceptees_par)}` : ''}</div>
    </div>` : ''}
    ${verification.verification_terrain && !isSoldee ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#fffbeb;border-left:4px solid #d97706;border-radius:6px;">
        <div style="font-weight:600;color:#92400e;font-size:0.85rem;">${icones().alarm} ${te('verification_terrain_annoncee')}</div>
    </div>` : ''}
    ${retourMiseEnOeuvre ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#fef2f2;border-left:4px solid #dc2626;border-radius:6px;">
        <div style="font-weight:600;color:#991b1b;margin-bottom:0.2rem;font-size:0.85rem;">${icones().x} ${te('renvoye_mise_oeuvre')} ${retourMiseEnOeuvre.date ? `(${dateLisible(retourMiseEnOeuvre.date)})` : ''} ${retourMiseEnOeuvre.auteur ? `— ${esc(retourMiseEnOeuvre.auteur)}` : ''}</div>
        <div style="font-size:0.8rem;color:#7f1d1d;"><strong>${te('motif')} :</strong> ${esc(retourMiseEnOeuvre.motif || '')}</div>
    </div>` : ''}
    ${modes.length ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#fffbeb;border-left:4px solid #d97706;border-radius:6px;">
        ${modeAmendement && modePreuves
      ? `<div style="font-weight:600;color:#92400e;font-size:0.85rem;">${te('mode_mixte_actif')}</div>`
      : `<div style="font-weight:600;color:#92400e;font-size:0.85rem;">${modeAmendement ? te('mode_amendement_actif') : te('mode_preuves_actif')}</div>`}
    </div>` : ''}
    ${isSoldee ? `<div style="margin-bottom:0.75rem;padding:0.6rem 0.9rem;background:#f0fdf4;border-left:4px solid #16a34a;border-radius:6px;">
        <div style="font-weight:600;color:#166534;font-size:0.85rem;">${icones().check} ${te('constatation_soldee')}${fnc.date_solde ? ` — ${te('date_solde')} : ${dateLisible(fnc.date_solde.slice(0,10))}` : ''}</div>
    </div>` : ''}`;
}

// Section A — rappel de la constatation et volet d’ajustement.
export function _execPacRappelHtml(c: ContextePac): string {
  const {
    fnc, domaineName, prestataireName, dateDue,
  } = c;
  return `
    <div class="exec-rappel-rangee">
    <div class="exec-form-section expanded exec-rappel-corps">
        <div class="exec-form-section-header" onclick="this.parentElement.classList.toggle('expanded')">
            <span class="exec-form-section-letter">A</span>
            <span class="exec-form-section-title">${te('rappel_constatation')}</span>
            ${_execAjustBoutons(fnc)}
            <span class="exec-form-section-chevron">${icones().chevronDown}</span>
        </div>
        <div class="exec-form-section-body">
            <div style="display:grid;grid-template-columns:1.4fr 1.2fr 1fr 1fr 1fr 1fr;gap:0.6rem;font-size:0.78rem;margin-bottom:0.6rem;">
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;">${te('provider')}</div>
                    <div><strong>${esc(prestataireName)}</strong></div>
                </div>
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;">${te('domaine_label')}</div>
                    <div>${esc(domaineName)}</div>
                </div>
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;">${te('date_ouverture')}</div>
                    <div>${fnc.date_ouverture ? dateLisible(fnc.date_ouverture) : (fnc.date_creation ? dateLisible(fnc.date_creation.slice(0,10)) : '-')}</div>
                </div>
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;">${te('delai_label')}</div>
                    <div><strong>${esc(fnc.delai_solde || '-')} ${te('jours')}</strong></div>
                </div>
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;">${te('criticite_label')}</div>
                    <div>${badgeGravite(fnc.criticite || fnc.gravite)}</div>
                </div>
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;">${te('date_due_label')}</div>
                    <div style="color:#dc2626;font-weight:600;">${dateDue ? dateLisible(dateDue) : '-'}</div>
                </div>
            </div>
            <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:0.85rem;margin-top:0.4rem;font-size:0.8rem;">
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;font-weight:600;">${te('description_constatation')}</div>
                    <p style="margin:0.2rem 0 0 0;color:var(--text);">${esc(fnc.description || fnc.titre || '')}</p>
                </div>
                <div>
                    <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;font-weight:600;">${te('ref_reglementaires_label')}</div>
                    <div>${esc(fnc.ref_reglementaires || fnc.exigence_ref || '-')}</div>
                </div>
            </div>
        </div>
    </div>
    ${_execAjustVoletHtml(fnc)}
    </div>`;
}

// Section B, colonne gauche — le plan d’actions correctives et ses preuves.
export function _execPacPlanHtml(c: ContextePac): string {
  const {
    isSoldee, isPACSoumis, isPACRejete, pacEditable, preuvesEditable, pacRO,
    lockedBg, prestataireName, pac, motifBloc, surveille, classeAmendee,
    renderProofList, renderUploadZone, renderVersionsPac,
  } = c;
  return `
        <div class="exec-pac-col-gauche">
            <!-- Section 2 : Plan d'Actions Correctives -->
            <div class="exec-form-section expanded" style="flex:1;display:flex;flex-direction:column;">
                <div class="exec-form-section-header" onclick="this.parentElement.classList.toggle('expanded')">
                    <span class="exec-form-section-letter">B</span>
                    <span class="exec-form-section-title">${te('plan_actions_correctives')}${isPACSoumis || isPACRejete || isSoldee ? ` <span style="font-weight:normal;color:var(--text-muted);font-size:0.78rem;">(Soumis par ${esc(prestataireName)})</span>` : ''}</span>
                    <span class="exec-form-section-chevron">${icones().chevronDown}</span>
                </div>
                <div class="exec-form-section-body" style="flex:1;">
                    <div class="form-group">
                        <label for="pac_cause_primaire" style="font-size:0.8rem;font-weight:600;">${te('cause_root')}</label>
                        <textarea class="form-input${classeAmendee('cause_primaire')}" id="pac_cause_primaire" rows="2" ${pacRO} ${surveille('cause_primaire')} style="font-size:0.8rem;${lockedBg(pacEditable)}">${esc(pac.cause_primaire || '')}</textarea>
                        ${motifBloc('cause_primaire')}
                    </div>
                    <!-- La date prévue accompagne l'intitulé de l'action, à
                         l'extrême droite de sa ligne ; les preuves occupent
                         ensuite toute la largeur. -->
                    <div class="form-group" style="margin-top:0.55rem;">
                        <div class="exec-pac-ligne-action">
                            <label for="pac_action_curative" style="font-size:0.8rem;font-weight:600;">${te('action_curative_correction')}</label>
                            <div class="exec-pac-date-inline">
                                <label for="pac_curative_date_prevue">${te('date_prevue')}</label>
                                <input type="date" class="form-input${classeAmendee('curative_date_prevue')}" id="pac_curative_date_prevue" value="${escAttr(pac.curative_date_prevue || '')}" ${pacRO} ${surveille('curative_date_prevue')} style="${lockedBg(pacEditable)}">
                            </div>
                        </div>
                        <textarea class="form-input${classeAmendee('action_curative')}" id="pac_action_curative" rows="2" ${pacRO} ${surveille('action_curative')} style="font-size:0.8rem;${lockedBg(pacEditable)}">${esc(pac.action_curative || '')}</textarea>
                        ${motifBloc('action_curative')}
                        ${motifBloc('curative_date_prevue')}
                    </div>
                    <div class="form-group" style="margin-top:0.35rem;">
                        <label style="font-size:0.74rem;color:var(--text-muted);">${te('preuves_action')}</label>
                        <div id="pac_curative_preuves_list">${renderProofList(pac.curative_preuves, 'pac_curative_preuves_list', preuvesEditable)}</div>
                        ${renderUploadZone('pac_curative_preuves', 'pac_curative_preuves_list', preuvesEditable)}
                    </div>
                    <div class="form-group" style="margin-top:0.55rem;">
                        <div class="exec-pac-ligne-action">
                            <label for="pac_actions_correctives" style="font-size:0.8rem;font-weight:600;">${te('action_corrective_prevention')}</label>
                            <div class="exec-pac-date-inline">
                                <label for="pac_corrective_date_prevue">${te('date_prevue')}</label>
                                <input type="date" class="form-input${classeAmendee('corrective_date_prevue')}" id="pac_corrective_date_prevue" value="${escAttr(pac.corrective_date_prevue || '')}" ${pacRO} ${surveille('corrective_date_prevue')} style="${lockedBg(pacEditable)}">
                            </div>
                        </div>
                        <textarea class="form-input${classeAmendee('actions_correctives')}" id="pac_actions_correctives" rows="2" ${pacRO} ${surveille('actions_correctives')} style="font-size:0.8rem;${lockedBg(pacEditable)}">${esc(pac.actions_correctives || '')}</textarea>
                        ${motifBloc('actions_correctives')}
                        ${motifBloc('corrective_date_prevue')}
                    </div>
                    <div class="form-group" style="margin-top:0.35rem;">
                        <label style="font-size:0.74rem;color:var(--text-muted);">${te('preuves_action')}</label>
                        <div id="pac_corrective_preuves_list">${renderProofList(pac.corrective_preuves, 'pac_corrective_preuves_list', preuvesEditable)}</div>
                        ${renderUploadZone('pac_corrective_preuves', 'pac_corrective_preuves_list', preuvesEditable)}
                    </div>
                    ${renderVersionsPac()}
                </div>
            </div>

        </div>`;
}

// Section B, volet droit — les commentaires de suivi de l’Autorité.
export function _execPacSuiviHtml(c: ContextePac): string {
  const {
    isAAC, isSoldee, evaluationOuverte, aacEditable, pac, commentairesSuivi,
  } = c;
  return `
        <div class="exec-pac-volet" id="execPacVolet">
            <button type="button" class="exec-pac-volet-poignee" onclick="execPacVoletToggle()"
                    title="${te('volet_deplier')}" aria-expanded="false" aria-controls="execPacVoletCorps">
                <span class="exec-pac-volet-chevron">${icones().chevronDown}</span>
                <span class="exec-pac-volet-titre">${te('details_suivi')}</span>
            </button>
            <div class="exec-pac-volet-corps" id="execPacVoletCorps">
                <div class="exec-form-section expanded" style="flex:1;display:flex;flex-direction:column;">
                    <div class="exec-form-section-header exec-teinte-ambre" onclick="execPacVoletToggle()">
                        <span class="exec-form-section-letter" style="background:#d97706;">i</span>
                        <span class="exec-form-section-title">${te('details_suivi')}</span>
                    </div>
                    <div class="exec-form-section-body" style="flex:1;display:flex;flex-direction:column;">
                        <p style="font-size:0.74rem;color:var(--text-muted);margin:0 0 0.5rem 0;">${te('details_suivi_intro')}</p>
                        <div id="pac_suivi_liste" class="exec-suivi-liste">
                            ${commentairesSuivi.length
                ? (() => { let rang = 0; const dernier = commentairesSuivi.length - 1;
                  return commentairesSuivi
                    .map((c, i) => commentaireSuiviHtml(c, aacEditable,
                      c.publie ? ++rang : 0, i === dernier))
                    .join(''); })()
                : `<em class="exec-suivi-vide" style="color:var(--text-muted);font-size:0.75rem;">${te('aucun_commentaire')}</em>`}
                        </div>
                        ${isAAC && !isSoldee && !evaluationOuverte ? `
                        <p class="exec-suivi-attente">${te('suivi_attente_soumission')}</p>` : ''}
                        ${aacEditable ? `
                        <!-- Rédaction réservée à l'AAC : items visés, précision, texte -->
                        <div class="exec-suivi-composeur">
                            <div class="exec-suivi-items">
                                ${EXEC_PAC_ITEMS_COMMENTABLES.map((it) => `<label class="exec-suivi-puce">
                                    <input type="checkbox" value="${it}" onchange="execSuiviItemsChange(this)"> <span>${te(`item_${it}`)}</span>
                                </label>`).join('')}
                                <label class="exec-suivi-puce">
                                    <input type="checkbox" value="autres" id="pac_suivi_autres" onchange="execSuiviItemsChange(this)"> <span>${te('motif_autres')}</span>
                                </label>
                                <input type="text" class="form-input exec-suivi-precision" id="pac_suivi_precision"
                                       placeholder="${te('motif_preciser')}" hidden>
                            </div>
                            <div class="exec-suivi-saisie">
                                <textarea class="form-input" id="pac_suivi_texte" rows="2" disabled
                                          placeholder="${te('suivi_choisir_item')}"></textarea>
                                <button class="btn btn-sm btn-primary" id="pac_suivi_ajouter" disabled
                                        onclick="execAjouterCommentaireSuivi()">${te('ajouter_commentaire')}</button>
                            </div>
                            <!-- Pièces jointes du commentaire, déposées avant l'ajout. -->
                            <div class="exec-suivi-pj">
                                <div id="pac_suivi_pj_liste"></div>
                                <button class="btn btn-sm btn-outline" onclick="this.nextElementSibling.click()">
                                    ${icones().upload} ${te('joindre_fichier')}
                                </button>
                                <input type="file" style="display:none;" multiple
                                       onchange="execSuiviJoindreFichiers(this)">
                            </div>
                        </div>` : ''}
                    </div>
                </div>
            </div>
        </div>`;
}

// Section C — résultats du suivi : acceptation, vérification, clôture. Elle
// n'apparaît qu'à l'Autorité, et au prestataire une fois la constatation soldée.
export function _execPacResultatsHtml(c: ContextePac): string {
  const {
    fnc, aacEditable, showAACSection, aacRO, aacDis, lockedBg,
    pac, acceptation, verification, cloture, renderProofList, renderUploadZone,
  } = c;
  if (!showAACSection) return '';
  return `
    <div class="exec-form-section expanded exec-resultats" id="exec_resultats_suivi" style="margin-top:0.6rem;">
        <div class="exec-form-section-header" onclick="this.parentElement.classList.toggle('expanded')">
            <span class="exec-form-section-letter">C</span>
            <span class="exec-form-section-title">${te('resultats_suivi')}</span>
            <span class="exec-form-section-chevron">${icones().chevronDown}</span>
        </div>
        <div class="exec-form-section-body">
            <!-- Trois blocs de largeurs 1 / 3 / 2, de hauteurs alignées. -->
            <div style="display:grid;grid-template-columns:1fr 3fr 2fr;gap:0.85rem;align-items:stretch;">

                <!-- C1 Acceptation -->
                <div class="exec-resultats-bloc">
                    <div class="exec-resultats-bloc-titre">${te('acceptation_propositions')}</div>
                    <label class="exec-pac-case">
                        <input type="checkbox" id="anac_pac_accepte" onchange="execPacTeinteResultats()" ${acceptation.accepte === 'OUI' ? 'checked' : ''} ${aacDis}>
                        <span>${te('pac_accepte')}</span>
                    </label>
                    <div class="form-group" style="margin-top:0.45rem;">
                        <label style="font-size:0.72rem;color:var(--text-muted);">${te('date_acceptation')}</label>
                        <input type="date" class="form-input" id="anac_date_acceptation" value="${escAttr(acceptation.date || '')}" ${aacRO} style="font-size:0.78rem;${lockedBg(aacEditable)}">
                    </div>
                </div>

                <!-- C2 Commentaire général de suivi : autant d'entrées que de
                     suivis, chacune datée et signée. -->
                <div class="exec-resultats-bloc" style="display:flex;flex-direction:column;">
                    <div class="exec-resultats-bloc-titre">${te('commentaire_general_suivi')}</div>
                    <div id="anac_suivis_list" class="exec-suivis" style="flex:1;">
                        ${(verification.suivis || []).length
              ? (verification.suivis || []).map((s) => suiviHtml(s, aacEditable)).join('')
              : `<em class="exec-suivi-vide" style="color:var(--text-muted);font-size:0.75rem;">${te('aucun_suivi')}</em>`}
                    </div>
                    ${aacEditable ? `<div style="display:flex;gap:0.35rem;margin-top:0.45rem;">
                        <textarea class="form-input" id="anac_suivi_saisie" rows="1" placeholder="${te('suivi_placeholder')}" style="flex:1;font-size:0.76rem;padding:0.3rem;"></textarea>
                        <button class="btn btn-sm btn-primary" onclick="execAjouterSuivi()" style="padding:0.3rem 0.55rem;font-size:0.72rem;">${te('ajouter_suivi')}</button>
                    </div>` : ''}
                    <label class="exec-pac-case" style="margin-top:0.45rem;">
                        <input type="checkbox" id="anac_verif_terrain" onchange="execPacTeinteResultats()" ${verification.verification_terrain ? 'checked' : ''} ${aacDis}>
                        <span>${te('verifier_terrain')}</span>
                    </label>
                </div>

                <!-- C3 Preuves de mise en oeuvre recueillies -->
                <div class="exec-resultats-bloc">
                    <div class="exec-resultats-bloc-titre">${te('preuves_recueillies')}</div>
                    <div id="anac_preuves_mise_oeuvre_list">${renderProofList(verification.preuves_mise_oeuvre, 'anac_preuves_mise_oeuvre_list', aacEditable)}</div>
                    ${renderUploadZone('anac_preuves_mise_oeuvre', 'anac_preuves_mise_oeuvre_list', aacEditable)}
                </div>

            </div>

            <!-- 3d Clôture : pleine largeur, sous les trois blocs -->
            <div class="exec-resultats-bloc" style="margin-top:0.85rem;">
                <div class="exec-resultats-bloc-titre">${te('cloture_fnc')}</div>
                    <label class="exec-pac-case">
                        <input type="checkbox" id="anac_mise_effective" onchange="execPacTeinteResultats()" ${cloture.mise_en_oeuvre_effective === 'OUI' ? 'checked' : ''} ${aacDis}>
                        <span>${te('mise_oeuvre_effective')}</span>
                    </label>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-top:0.45rem;">
                        <div class="form-group">
                            <label style="font-size:0.72rem;color:var(--text-muted);">${te('date_solde')}</label>
                            <input type="date" class="form-input" id="anac_date_solde" value="${escAttr(cloture.date_solde || (fnc.date_solde ? fnc.date_solde.slice(0,10) : ''))}" ${aacRO} style="font-size:0.78rem;${lockedBg(aacEditable)}">
                        </div>
                        <div class="form-group">
                            <label style="font-size:0.72rem;color:var(--text-muted);">${te('solde_par')}</label>
                            <input type="text" class="form-input" id="anac_solde_par" value="${escAttr(cloture.solde_par || '')}" ${aacRO} style="font-size:0.78rem;${lockedBg(aacEditable)}">
                        </div>
                    </div>
            </div>
        </div>`;
}
