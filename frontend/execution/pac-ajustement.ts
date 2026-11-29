// OASIS — « Exécution de la Surveillance » (SURV) : l'ajustement du rappel de
// la constatation — ses boutons, son volet de traçabilité, son formulaire, son
// aperçu d'échéance (ADR-003, 5.c — n° 5.f.164).
//
// Portage, à la lettre, du milieu d'`exec-pac.js`. L'application de
// l'ajustement et le retour au suivi, qui rouvrent le volet du PAC, vivent avec
// lui dans `pac-volet.ts` : les modules ne se tiennent pas en cercle.
import {
  dateLisible, esc, escAttr, execEtat, icones, jour, optionsCriticite, ouvrirVolet, peutValider, te,
} from './partage';
import type { ConstatationPac } from './pac-types';

// ══════════════════════════════════════
//  AJUSTEMENT DU RAPPEL DE LA CONSTATATION
// ══════════════════════════════════════
// Revenir sur un délai, une criticité ou l'énoncé d'une constatation déjà
// notifiée engage l'administration : réservé aux comptes SUPERADMIN et ADMIN
// sur leur portée, confirmé par mot de passe, et tracé dans le volet de droite.
//
// Un `const` du premier niveau dans l'ancien : une globale lexicale, que
// personne d'autre ne lisait (mesuré). Locale aux modules du PAC.
export const EXEC_AJUST_PORTEES: Record<string, { champs: string[]; couleur: string }> = {
  prorogation: { champs: ['delai_solde'], couleur: '#0284c7' },
  criticite: { champs: ['delai_solde', 'criticite'], couleur: '#f97316' },
  complet: {
    champs: ['delai_solde', 'criticite', 'date_ouverture', 'description', 'ref_reglementaires'],
    couleur: '#7c3aed',
  },
};

/** La portée d'un ajustement, lue sans garde comme l'ancien la lisait. */
export const porteeDe = (portee: unknown): { champs: string[]; couleur: string } =>
  EXEC_AJUST_PORTEES[portee as string] as { champs: string[]; couleur: string };

export function _execPeutAjuster(): boolean {
  return ['SUPERADMIN', 'ADMIN'].includes((execEtat().user || {}).role as string) && peutValider();
}

export function _execAjustBoutons(fnc: ConstatationPac): string {
  if (!_execPeutAjuster()) return '';
  const b = (portee: string, libelle: string): string => `<button type="button" class="btn btn-sm btn-outline exec-ajust-btn"
        onclick="event.stopPropagation();execAjustOuvrir('${fnc.id}','${portee}')"
        title="${escAttr(te('ajust_' + portee + '_aide'))}">${esc(libelle)}</button>`;
  return `<span class="exec-ajust-actions" onclick="event.stopPropagation();">
        ${b('prorogation', te('ajust_prorogation'))}
        ${b('criticite', te('ajust_criticite'))}
        ${b('complet', te('ajust_complet'))}
    </span>`;
}

// Volet de traçabilité, sur le modèle des commentaires de suivi : le dernier
// ajustement déplié, les précédents repliés.
export function _execAjustVoletHtml(fnc: ConstatationPac): string {
  const liste = fnc.ajustements || [];
  const cartes = liste.map((a, i) => {
    const deplie = i === liste.length - 1;
    const couleur = (EXEC_AJUST_PORTEES[a.portee as string] || {} as { couleur?: string }).couleur || '#0284c7';
    return `<div class="exec-suivi-comm exec-ajust-carte${deplie ? '' : ' replie'}"
                     style="border-left-color:${couleur};">
            <div class="exec-suivi-comm-tete" onclick="execSuiviCommToggle(this)">
                <span class="exec-suivi-comm-chevron">${icones().chevronDown}</span>
                <strong>${te('ajust_rang')} ${i + 1}</strong>
                <span>
                    <em class="exec-suivi-auteur">${esc(a.auteur || '')}</em>
                    ${a.date ? dateLisible(String(a.date).slice(0, 10)) : ''}
                </span>
            </div>
            <div class="exec-suivi-comm-corps">
                <div class="exec-suivi-comm-items">
                    <span style="background:${couleur}22;color:${couleur};">${te('ajust_' + a.portee)}</span>
                </div>
                <div class="exec-ajust-changements">
                    ${(a.changements || []).map((c) => `<div class="exec-ajust-ligne">
                        <span class="lib">${esc(c.libelle || c.champ)}</span>
                        <span class="avant">${esc(c.avant || '—')}</span>
                        ${icones().next || '→'}
                        <span class="apres">${esc(c.apres || '—')}</span>
                    </div>`).join('')}
                </div>
                <div class="exec-suivi-comm-texte">${esc(a.motif || '')}</div>
            </div>
        </div>`;
  }).join('');
  // Volet rabattable à l'horizontale, sur le modèle des détails de suivi :
  // replié il ne montre que sa poignée verticale.
  return `
    <div class="exec-pac-volet exec-rappel-volet" id="execAjustVolet">
        <button type="button" class="exec-pac-volet-poignee" onclick="execAjustVoletToggle()"
                title="${escAttr(te('volet_deplier'))}" aria-expanded="false" aria-controls="execAjustVoletCorps">
            <span class="exec-pac-volet-chevron">${icones().chevronDown}</span>
            <span class="exec-pac-volet-titre">${te('ajust_journal')}${liste.length ? ` (${liste.length})` : ''}</span>
        </button>
        <div class="exec-pac-volet-corps" id="execAjustVoletCorps">
            <div class="exec-form-section expanded" style="flex:1;display:flex;flex-direction:column;">
                <div class="exec-form-section-header exec-teinte-ambre" onclick="execAjustVoletToggle()">
                    <span class="exec-form-section-letter" style="background:#d97706;">i</span>
                    <span class="exec-form-section-title">${te('ajust_journal')}</span>
                    <span class="exec-suivi-comm-compte">${liste.length}</span>
                </div>
                <div class="exec-form-section-body" style="flex:1;display:flex;flex-direction:column;">
                    <div class="exec-ajust-liste">
                        ${cartes || `<em class="exec-ajust-vide">${te('ajust_aucun')}</em>`}
                    </div>
                </div>
            </div>
        </div>
    </div>`;
}

export function execAjustVoletToggle(): void {
  const volet = document.getElementById('execAjustVolet');
  if (!volet) return;
  const ouvert = volet.classList.toggle('ouvert');
  const poignee = volet.querySelector('.exec-pac-volet-poignee') as HTMLElement | null;
  if (poignee) {
    poignee.setAttribute('aria-expanded', String(ouvert));
    poignee.title = ouvert ? te('volet_replier') : te('volet_deplier');
  }
}

export function execAjustOuvrir(fncId: unknown, portee: unknown): void {
  const fnc: ConstatationPac = execEtat().selectedConstatation || {};
  const cfg = EXEC_AJUST_PORTEES[portee as string];
  if (!cfg) return;
  const dateOuv = String(fnc.date_ouverture || fnc.date_creation || '').slice(0, 10);
  const champ: Record<string, string> = {
    delai_solde: `<div class="form-group">
            <label class="form-label" for="ajust_delai_solde">${te('delai_solde')}</label>
            <input type="number" min="1" class="form-input" id="ajust_delai_solde"
                   value="${escAttr(fnc.delai_solde || '')}" oninput="execAjustEcheance()">
        </div>`,
    criticite: `<div class="form-group">
            <label class="form-label" for="ajust_criticite">${te('criticite_label')}</label>
            <select class="form-select" id="ajust_criticite">
                ${optionsCriticite(fnc.criticite || fnc.gravite)}
            </select>
        </div>`,
    date_ouverture: `<div class="form-group">
            <label class="form-label" for="ajust_date_ouverture">${te('date_ouverture')}</label>
            <input type="date" class="form-input" id="ajust_date_ouverture"
                   value="${escAttr(dateOuv)}" onchange="execAjustEcheance()">
        </div>`,
    description: `<div class="form-group">
            <label class="form-label" for="ajust_description">${te('description_constatation')}</label>
            <textarea class="form-input" id="ajust_description" rows="4">${esc(fnc.description || fnc.titre || '')}</textarea>
        </div>`,
    ref_reglementaires: `<div class="form-group">
            <label class="form-label" for="ajust_ref_reglementaires">${te('ref_reglementaires_label')}</label>
            <input type="text" class="form-input" id="ajust_ref_reglementaires"
                   value="${escAttr(fnc.ref_reglementaires || fnc.exigence_ref || '')}">
        </div>`,
  };
  // Les mesures de la constatation — date d'ouverture, délai, criticité,
  // échéance — se lisent sur une même grille : ce sont les quatre bornes
  // d'un même engagement, elles doivent s'aligner.
  const mesures = ['date_ouverture', 'delai_solde', 'criticite'].filter((c) => cfg.champs.includes(c));
  const textes = cfg.champs.filter((c) => !mesures.includes(c));
  const corps = `
    <div class="exec-proc-bloc exec-ajust-form" data-date-ouverture="${escAttr(dateOuv)}">
        <p class="exec-ajust-intro">${te('ajust_intro')}</p>
        <div class="exec-ajust-mesures">
            ${mesures.map((c) => champ[c] || '').join('')}
            <div class="form-group">
                <label class="form-label">${te('date_due_label')}</label>
                <input type="text" class="form-input exec-ajust-echeance" id="ajust_apercu_echeance" readonly>
            </div>
        </div>
        ${textes.map((c) => champ[c] || '').join('')}
        <div class="form-group">
            <label class="form-label" for="ajust_motif">${te('ajust_motif')}</label>
            <textarea class="form-input" id="ajust_motif" rows="3"
                      placeholder="${escAttr(te('ajust_motif_aide'))}"></textarea>
        </div>
        <div class="form-group">
            <label class="form-label" for="ajust_mdp">${te('ajust_mot_de_passe')}</label>
            <input type="password" class="form-input" id="ajust_mdp" autocomplete="current-password">
        </div>
        <p class="exec-proc-erreur" id="ajust_erreur"></p>
    </div>`;
  const pied = `
        <button class="btn btn-outline" onclick="execAjustRetour('${fncId}')">${te('cancel')}</button>
        <button class="btn btn-primary" onclick="execAjustAppliquer('${fncId}','${portee}')">
            ${icones().check || ''} ${te('appliquer')}
        </button>`;
  // Bandeau : le retour au formulaire de suivi précède l'intitulé, et la
  // croix de fermeture n'a plus lieu d'être.
  const titre = `<button class="btn btn-outline btn-sm exec-proc-retour" onclick="execAjustRetour('${fncId}')">
            ${icones().back || ''} ${te('back')}
        </button>${icones().edit || ''} ${te('ajust_' + portee)} — ${esc(fnc.reference || '')}`;
  ouvrirVolet(titre, corps, pied, 'third');
  document.querySelector('#execSlider .exec-slider-close')?.remove();
  execAjustEcheance();
}

// Aperçu de l'échéance : elle découle du délai et de la date d'ouverture,
// autant la montrer avant de valider.
export function execAjustEcheance(): void {
  const boite = document.querySelector('.exec-ajust-form') as HTMLElement | null;
  const apercu = document.getElementById('ajust_apercu_echeance') as HTMLInputElement | null;
  if (!boite || !apercu) return;
  const delai = parseInt(((document.getElementById('ajust_delai_solde') || {}) as { value?: string }).value as string, 10);
  const ouv = ((document.getElementById('ajust_date_ouverture') || {}) as { value?: string }).value || boite.dataset.dateOuverture;
  if (Number.isNaN(delai) || !/^\d{4}-\d{2}-\d{2}$/.test(String(ouv || ''))) { apercu.value = '—'; return; }
  const d = new Date(`${ouv}T00:00:00`);
  d.setDate(d.getDate() + delai);
  apercu.value = dateLisible(jour(d));
}
