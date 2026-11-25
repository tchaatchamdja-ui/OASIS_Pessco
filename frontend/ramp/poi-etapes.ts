// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les étapes « Soumission » et « Validation »
// de la fiche POI, et le motif d'un renvoi (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi.js`.
import {
  attr, esc, icones, rampEtat, rt,
} from './partage';
import type { CodeLibelle, CommentairePoi, EcartPoi, FicheEnCours, InspecteurPoi } from './etat';
import {
  rampPoiEquipe,
} from './poi-actions';
import {
  rampPoiCommentaires, rampPoiLibelleCible,
} from './poi-commentaires';
import {
  rampPoiEntete,
} from './poi-entete';
import {
  rampPoiControles, rampPoiEcarts, rampPoiFige, rampPoiItems,
} from './poi-fiche';
import {
  rampPoiCtx,
} from './poi-liste';
import {
  rampPoiPieces,
} from './poi-pieces';

// ── Étape « Soumission » : la saisie proprement dite ──
export function rampPoiVueSaisie(): string {
  const p = rampEtat().poiEnCours as FicheEnCours;
  const ctx = rampPoiCtx();
  const d = rampPoiFige() ? 'disabled' : '';

  return `
    <div id="rampPoiEntete">${rampPoiEntete()}</div>

    <div class="ramp-card" style="padding:0;">
        <div class="ramp-card-bande ramp-card-bande-nue">
            <span class="ramp-card-lettre">B</span>${rt('items_safa')}
            <span style="flex:1;"></span>
            <button class="btn btn-outline btn-sm" onclick="rampPoiToutDeplier(true)">${rt('p_tout_deplier')}</button>
            <button class="btn btn-outline btn-sm" onclick="rampPoiToutDeplier(false)">Tout replier</button>
        </div>
        <div class="ramp-table-wrap" id="rampPoiItems">${rampPoiItems()}</div>
    </div>

    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">C</span>Classe d’action et suivi</div>
        <div class="ramp-poi-grille">
            <div class="ramp-champ">
                <label>Classe d’action</label>
                <select class="ramp-select" data-champ="classe_action" ${d}
                        onchange="rampPoiMeta('classe_action', this.value)">
                    <option value="">${rt('aucune_option')}</option>
                    ${ctx.actions.map((a) => `<option value="${attr(a.code)}"
                        ${p.classe_action === a.code ? 'selected' : ''}>${esc(`${a.code} — ${a.label}`)}</option>`).join('')}
                </select>
            </div>
            <div class="ramp-champ">
                <label>${rt('statut_suivi_inspection')}</label>
                <select class="ramp-select" ${d} onchange="rampPoiMeta('statut_suivi', this.value)">
                    <option value="">${rt('selon_constats')}</option>
                    ${ctx.statuts.map((s) => `<option value="${attr(s)}"
                        ${p.statut_suivi === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="ramp-champ">
            <label>Inspecteur(s)${p.equipe && p.equipe.length ? '' : ' <b class="ramp-requis">*</b>'}</label>
            <!-- Le personnel déclaré inspecteur et actif au portail. Choisir
                 quelqu'un reprend son numéro, sa spécialité et son niveau de
                 qualification : la fiche les garde, même si le référentiel
                 change ensuite. -->
            ${d ? '' : `<select class="ramp-select" onchange="rampPoiAjouterInspecteur(this.value); this.value='';">
                <option value="">${rt('ajouter_inspecteur')}</option>
                ${(rampPoiCtx().inspecteurs as InspecteurPoi[])
                    .filter((i) => !(p.equipe || []).some((m) => m.id === i.id))
                    .map((i) => `<option value="${attr(i.id)}">${esc(`${i.nom} ${i.prenom}`)}${
                        i.numero ? esc(` — ${i.numero}`) : ''}</option>`).join('')}
            </select>`}
            <div id="rampPoiEquipe">${rampPoiEquipe()}</div>
        </div>
        <div class="ramp-champ">
            <label>${rt('commentaires_commandant')}</label>
            <textarea class="ramp-input" rows="2" ${d}
                      oninput="rampPoiMeta('commentaires_pic', this.value)">${esc(p.commentaires_pic || '')}</textarea>
        </div>
        <div class="ramp-champ">
            <label>${rt('infos_complementaires')}</label>
            <textarea class="ramp-input" rows="2" ${d}
                      oninput="rampPoiMeta('informations', this.value)">${esc(p.informations || '')}</textarea>
        </div>
    </div>

    <div id="rampPoiPieces">${rampPoiPieces()}</div>`;
}

// ── Étape « Validation » : ce que le valideur a sous les yeux ──
// À gauche ce qui est soumis — identification, constats, remarques, pièces ;
// à droite ses observations, qu'il annote champ par champ.

// Horodatage sur une seule ligne : « le 28/08/2026 à 22:27 par KOFFI Ama ».
// Une date de fiche se lit à la française.
export const rampPoiDate = (v: unknown): unknown => {
  const d = v ? new Date(v as string) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : (v || '—');
};

export const rampPoiQuand = (iso: unknown, par?: unknown): string => {
  const d = iso ? new Date(iso as string) : null;
  if (!d || Number.isNaN(d.getTime())) return '—';
  const date = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `le ${date} à ${heure}${par ? ` par ${par}` : ''}`;
};

export function rampPoiVueValidation(): string {
  const p = rampEtat().poiEnCours || {};
  const ctx = rampPoiCtx();
  const e = p.entete || {};
  const libelle = (liste: CodeLibelle[], code: unknown): unknown => {
    const t = liste.find((x) => x.code === code);
    return t ? `${t.code} — ${t.label}` : (code || '—');
  };
  const item = (code: string): unknown => (ctx.items.find((i) => i.code === code) || {}).label || code;
  // Un repère du récapitulatif : intitulé, valeur. La valeur est déjà
  // échappée par l'appelant, qui y met parfois une nuance en gris.
  const repere = (titre: string, valeur: string): string => `<div class="ramp-poi-recap-ligne">
        <dt>${esc(titre)}</dt><dd>${valeur}</dd></div>`;
  const constats = Object.entries(p.items || {})
    .filter(([, i]) => i.ecart && i.ecart.categorie)
    .sort((a, b) => a[0].localeCompare(b[0]));
  // Une remarque sans constat n'en est pas un : elle se lit à part, sinon
  // elle se perdrait entre les cinquante-quatre items.
  const remarques = Object.entries(p.items || {})
    .filter(([, i]) => i.remarque && !(i.ecart && i.ecart.categorie))
    .sort((a, b) => a[0].localeCompare(b[0]));

  // Le récapitulatif tient toute la largeur ; les commentaires ne longent que
  // les trois sections d'en dessous, bordures alignées avec les leurs.
  return `
    <div class="ramp-card ramp-card-bandeau">
        <div class="ramp-card-entete ramp-poi-recap-bandeau">
            <span style="flex:1;">${rt('soumis_validation')}</span>
            <span class="ramp-poi-recap-soumise">${p.soumis_le
                ? `Soumise ${esc(rampPoiQuand(p.soumis_le, p.soumis_par_nom || p.soumis_par))}`
                : 'Non soumise'}</span>
        </div>
        <!-- Chaque repère sur sa ligne, intitulé à gauche, valeur à droite :
             c'est une fiche qu'on relit, non un formulaire qu'on remplit. -->
        <dl class="ramp-poi-recap">
            ${repere('Inspection', `${esc(rampPoiDate(e.date))} · ${esc(e.etat_inspection || '—')}${
                e.heure_debut ? ` <span class="ramp-desc">${esc(e.heure_debut)}${
                    e.heure_fin ? `–${esc(e.heure_fin)}` : ''}</span>` : ''}`)}
            ${repere('Lieu', esc(e.place || '—'))}
            ${repere('Exploitant', `${esc(e.exploitant || '—')}${e.aoc
                ? ` <span class="ramp-desc">(CTA ${esc(e.aoc)})</span>` : ''}`)}
            ${repere('Aéronef', `<strong>${esc(e.aeronef || '—')}</strong> / ${esc(e.immatriculation || '—')}${
                e.numero_construction ? ` / <span class="ramp-desc">SN ${esc(e.numero_construction)}</span>` : ''}`)}
            ${repere('Vol', `${esc(e.route_depuis || '—')} → ${esc(e.route_vers || '—')}${
                (e.vol_depuis || e.vol_vers) ? ` · ${esc(e.vol_depuis || e.vol_vers)}` : ''}`)}
            ${repere('Type', `${esc(e.type_inspection || '—')}${e.type_exploitation
                ? ` · <span class="ramp-desc">${esc(e.type_exploitation)}</span>` : ''}`)}
            ${repere('Inspecteur(s)', (p.equipe || []).length
                ? (p.equipe as InspecteurPoi[]).map((m) => `${esc(`${m.nom} ${m.prenom}`.trim())}${m.numero
                    ? ` <span class="ramp-desc">${esc(m.numero)}</span>` : ''}${m.specialite
                    ? ` <span class="ramp-desc">· ${esc(m.specialite)}</span>` : ''}`).join('<br>')
                : esc(p.inspecteurs || '—'))}
            ${repere('Contrôles', `${rampPoiControles()} / ${ctx.items.length} items · ${
                rampPoiEcarts()} écart${rampPoiEcarts() > 1 ? 's' : ''}`)}
            ${repere('Classe d’action', esc(libelle(ctx.actions, p.classe_action)))}
        </dl>
    </div>
    ${p.valide_le ? `<p class="ramp-note">
        Validée ${esc(rampPoiQuand(p.valide_le, p.valide_par_nom || p.valide_par))} :
        l’inspection et ses écarts figurent aux états du module.
    </p>` : ''}
    ${p.renvoye_le && p.statut === 'brouillon' ? rampPoiMotifRenvoi() : ''}
    <div class="ramp-poi-validation">
    <div class="ramp-poi-validation-corps">
    <div class="ramp-actions-bar ramp-actions-bar-tete">
        <strong style="font-size:.9rem;">${rt('constats_releves')}</strong>
        <span class="ramp-sous-titre">${constats.length} écart${constats.length > 1 ? 's' : ''}
            sur ${rampPoiControles()} item${rampPoiControles() > 1 ? 's' : ''} contrôlé${rampPoiControles() > 1 ? 's' : ''}</span>
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:70px;">Item</th>
                    <th style="width:24%;">${rt('c_intitule')}</th>
                    <th style="width:110px;">${rt('c_categorie')}</th>
                    <th style="width:110px;">${rt('referentiel')}</th>
                    <th style="width:110px;">${rt('c_statut')}</th>
                    <th>Description</th>
                </tr></thead>
                <tbody>${constats.length ? constats.map(([code, i]) => `<tr>
                    <td><strong class="ramp-code">${esc(code)}</strong></td>
                    <td>${esc(item(code))}</td>
                    <td>${esc(libelle(ctx.categories, (i.ecart as EcartPoi).categorie))}</td>
                    <td>${esc((ctx.standards.find((x) => x.code === (i.ecart as EcartPoi).standard) || {}).label || '—')}</td>
                    <td>${esc((i.ecart as EcartPoi).suivi || '—')}</td>
                    <td class="ramp-desc">${esc((i.ecart as EcartPoi).description)}</td>
                </tr>`).join('')
                    : `<tr><td colspan="6" class="ramp-table-vide">${rt('aucun_ecart_releve')}</td></tr>`}</tbody>
            </table>
        </div>
    </div>

    <div class="ramp-actions-bar">
        <strong style="font-size:.9rem;">Autres remarques</strong>
        <span class="ramp-sous-titre">${rt('items_commentes')}</span>
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:70px;">Item</th>
                    <th style="width:24%;">${rt('c_intitule')}</th>
                    <th style="width:90px;text-align:center;">${rt('controle_case')}</th>
                    <th>Remarque</th>
                </tr></thead>
                <tbody>${remarques.length ? remarques.map(([code, i]) => `<tr>
                    <td><strong class="ramp-code">${esc(code)}</strong></td>
                    <td>${esc(item(code))}</td>
                    <td style="text-align:center;">${i.controle ? 'Oui' : 'Non'}</td>
                    <td class="ramp-desc">${esc(i.remarque)}</td>
                </tr>`).join('')
                    : `<tr><td colspan="4" class="ramp-table-vide">${rt('aucune_remarque')}</td></tr>`}</tbody>
            </table>
        </div>
    </div>
    <div id="rampPoiPieces">${rampPoiPieces()}</div>
    </div>
    <div id="rampPoiCommentaires" class="ramp-poi-commentaires${
        rampEtat().poiCommentairesReplies ? ' replie' : ''}">${rampPoiCommentaires()}</div>
    </div>`;
}

// ── Motif de renvoi ──
// Ce que le valideur a demandé : les commentaires de la version qu'il a fermée
// en renvoyant. Les renvois précédents restent consultables, repliés — une
// fiche peut faire plusieurs allers-retours.

export function rampPoiMotifRenvoi(): string {
  const p = rampEtat().poiEnCours || {};
  const renvois = (p.commentaires || []).filter((v) => v.issue === 'renvoi').reverse();
  if (!renvois.length && !p.motif_renvoi) return '';
  const dernier = renvois[0];
  const anciens = renvois.slice(1);

  // Une ligne par observation : le champ, puis ce qui est demandé. Deux
  // lignes par commentaire tiendraient trop de place en tête de saisie.
  const entree = (c: CommentairePoi): string => `
        <div class="ramp-poi-renvoi-ligne">
            <i>${esc(rampPoiLibelleCible(c.cible))}</i> : ${esc(c.texte)}
        </div>`;

  return `
    <div class="ramp-card ramp-card-bandeau ramp-poi-renvoi">
        <div class="ramp-card-entete">
            ${rt('motif_renvoi_titre')}
            <span class="ramp-poi-renvoi-quand">${esc(dernier
                ? rampPoiQuand(dernier.close_le, dernier.close_par_nom || dernier.close_par)
                : rampPoiQuand(p.renvoye_le))}</span>
            <span class="ramp-poi-renvoi-consigne">${rt('corriger_puis_soumettre')}</span>
        </div>
        <div class="ramp-poi-renvoi-corps">
            ${dernier && (dernier.entrees || []).length
                ? (dernier.entrees as CommentairePoi[]).map(entree).join('')
                : `<p class="ramp-sous-titre">${p.motif_renvoi
                    ? esc(p.motif_renvoi) : rt('renvoi_sans_motif')}</p>`}
            ${anciens.length ? `
                <div class="ramp-sous-titre" style="margin:.6rem 0 .2rem;">${rt('renvois_precedents')}</div>
                ${anciens.map((v) => {
                    const ouvert = !!rampEtat().poiVersionsOuvertes[`r${v.version}`];
                    return `
                    <div class="ramp-poi-version">
                        <button class="ramp-poi-version-tete" type="button" aria-expanded="${ouvert}"
                                onclick="rampPoiBasculerVersion('r${v.version}')">
                            <span class="ramp-extension${ouvert ? ' ouvert' : ''}">${icones().chevronBas}</span>
                            <strong>Version ${v.version}</strong>
                            <span class="ramp-sous-titre">${esc(rampPoiQuand(v.close_le,
                                v.close_par_nom || v.close_par))}</span>
                        </button>
                        ${ouvert ? `<div class="ramp-poi-version-corps">
                            ${(v.entrees || []).length ? (v.entrees as CommentairePoi[]).map(entree).join('')
                                : `<p class="ramp-sous-titre">${rt('aucun_commentaire')}</p>`}
                        </div>` : ''}
                    </div>`;
                }).join('')}` : ''}
        </div>
    </div>`;
}
