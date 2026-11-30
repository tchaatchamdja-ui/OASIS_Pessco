// OASIS — « Exécution de la Surveillance » (SURV) : l'onglet « Autres
// paramètres » — la composition des références (ADR-003, 5.c — n° 5.f.167).
//
// Portage, à la lettre, d'`exec-etats.js`.
import {
  api, dessinerPage, esc, escAttr, escFonction, execApiRacine, execEtat, icones, messageDe, ongletRolesEquipe, te, toastDe,
} from './partage';
import type { EtatRefs, ModeleRef, SegmentRef, TypeSegment } from './etats-types';
import type { EtatExec } from './types';

// ══════════════════════════════════════
//  Paramètres : onglet « Autres paramètres » — composition des références
// ══════════════════════════════════════
// Chaque objet du circuit porte une référence. Sa composition se règle ici :
// on ordonne des segments (préfixe, État, domaine, secteur, prestataire,
// année, mois, numéro d'ordre) et l'on choisit le séparateur. L'aperçu montre
// aussitôt ce que donnera la prochaine référence produite.
export const EXEC_REFS: EtatRefs = { modeles: {}, segments: [], modifiable: false, charge: false, ouvertes: {} };

export const EXEC_REFS_OBJETS = [
  { cle: 'activite', libelle: 'Activité', aide: 'Référence attribuée à la confirmation de l’activité.' },
  { cle: 'notification', libelle: 'Notification', aide: 'Référence de la notification, dès son déclenchement.' },
  { cle: 'dossier', libelle: 'Dossier d’exécution', aide: 'Référence du dossier ouvert à la confirmation.' },
  { cle: 'rapport', libelle: 'Rapport (projet)', aide: 'Référence des versions successives du rapport.' },
  { cle: 'rapport_final', libelle: 'Rapport final', aide: 'Référence définitive, attribuée à la validation.' },
  { cle: 'constatation', libelle: 'Constatation', aide: 'Référence des FNC, y compris les constatations directes.' },
];

export async function execRefsCharger(): Promise<void> {
  try {
    const r = (await api(`${execApiRacine()}/parametres/references`)) as { modeles?: Record<string, ModeleRef>; defauts?: Record<string, ModeleRef>; segments?: TypeSegment[]; modifiable?: unknown };
    EXEC_REFS.modeles = r.modeles || {};
    EXEC_REFS.defauts = r.defauts || {};
    EXEC_REFS.segments = r.segments || [];
    EXEC_REFS.modifiable = !!r.modifiable;
    EXEC_REFS.charge = true;
  } catch (e) { /* l'onglet affichera l'invite de rechargement */ }
}

// Exemple de valeurs, pour l'aperçu. Le code État est le bigramme du portail
// (Organisation → Détails sur l'Administration) ; les autres valeurs sont
// prises sur le premier secteur et le premier prestataire connus.
export function execRefsExemple(): Record<string, unknown> & { annee: number } {
  const D = (execEtat().data || {}) as EtatExec['data'] & { domaines?: { id?: string; code?: string }[]; secteurs?: { domaine_id?: string; code?: string }[]; prestataires?: { trigramme?: string }[] };
  const aac = (D.aac || {}) as { bigramme?: string; etat?: string };
  const secteur = (D.secteurs || [])[0] || {};
  const domaine = (D.domaines || []).find((x) => x.id === secteur.domaine_id) || (D.domaines || [])[0] || {};
  const prest = (D.prestataires || [])[0] || {};
  return {
    etat: String(aac.bigramme || aac.etat || '').toUpperCase(),
    domaine: String(domaine.code || 'DOM').toUpperCase(),
    secteur: String(secteur.code || 'SEC').toUpperCase(),
    prestataire: String(prest.trigramme || 'PRE').toUpperCase(),
    annee: new Date().getFullYear(),
  };
}

export function execRefsApercu(modele: ModeleRef): string {
  const ex = execRefsExemple();
  const sep = modele.separateur === undefined ? '-' : modele.separateur;
  const parties = (modele.segments || []).map((s) => {
    if (s.type === 'numero') return String(1).padStart(Number(s.longueur) || 3, '0');
    if (s.type === 'prefixe' || s.type === 'texte') return s.valeur || '';
    if (s.type === 'annee') return String(ex.annee);
    if (s.type === 'annee_courte') return String(ex.annee).slice(-2);
    if (s.type === 'mois') return String(new Date().getMonth() + 1).padStart(2, '0');
    return ex[s.type as string] || '';
  }).filter(Boolean);
  return parties.join(sep);
}

export function execRefsLigneSegment(objet: string, index: number, s: SegmentRef, total: number): string {
  const meta = EXEC_REFS.segments.find((x) => x.cle === s.type) || {};
  const options = EXEC_REFS.segments
    .map((x) => `<option value="${x.cle}" ${x.cle === s.type ? 'selected' : ''}>${esc(x.libelle)}</option>`).join('');
  const off = EXEC_REFS.modifiable ? '' : 'disabled';
  const ex = execRefsExemple();
  // Ce que ce segment donnera dans la référence, valeur d'exemple à l'appui.
  const rendu = s.type === 'numero' ? String(1).padStart(Number(s.longueur) || 3, '0')
    : (meta.saisie ? (s.valeur || '—')
      : (s.type === 'annee' ? String(ex.annee)
        : s.type === 'annee_courte' ? String(ex.annee).slice(-2)
          : s.type === 'mois' ? String(new Date().getMonth() + 1).padStart(2, '0')
            : ex[s.type as string] || '—'));
  return `
    <div class="exec-ref-segment">
      <span class="exec-ref-rang">${index + 1}</span>
      <select class="form-control" ${off} onchange="execRefsMajSegment('${objet}',${index},'type',this.value)">${options}</select>
      <div class="exec-ref-valeur">
        ${meta.saisie ? `<input type="text" class="form-control" maxlength="12" placeholder="Texte"
          value="${escAttr(s.valeur || '')}" ${off}
          oninput="execRefsSaisir('${objet}',${index},'valeur',this)">` : ''}
        ${meta.longueur ? `<input type="number" class="form-control" min="1" max="8" title="${te('nombre_chiffres')}"
          value="${Number(s.longueur) || 3}" ${off}
          oninput="execRefsSaisir('${objet}',${index},'longueur',this)">
          <span class="exec-ref-unite">chiffres</span>` : ''}
      </div>
      <code class="exec-ref-rendu">${esc(rendu)}</code>
      <div class="exec-ref-boutons">
        <button class="btn btn-sm btn-outline btn-icon-only" ${off || (index === 0 ? 'disabled' : '')} title="Monter" aria-label="Monter"
          onclick="execRefsDeplacer('${objet}',${index},-1)">${icones().chevron || '↑'}</button>
        <button class="btn btn-sm btn-outline btn-icon-only" ${off || (index === total - 1 ? 'disabled' : '')} title="Descendre" aria-label="Descendre"
          onclick="execRefsDeplacer('${objet}',${index},1)">${icones().chevronDown || '↓'}</button>
        <button class="btn btn-sm btn-icon-only exec-btn-rejet" ${off} title="Retirer" aria-label="Retirer"
          onclick="execRefsRetirer('${objet}',${index})">${icones().close || '✕'}</button>
      </div>
    </div>`;
}

export function execRenderAutresParametresTab(): string {
  if (!EXEC_REFS.charge) {
    execRefsCharger().then(() => dessinerPage());
    return '<div class="card"><p class="exec-etats-intro">' + te('chargement_parametres') + '</p></div>';
  }
  const off = EXEC_REFS.modifiable ? '' : 'disabled';
  const blocs = EXEC_REFS_OBJETS.map((o) => {
    const m = EXEC_REFS.modeles[o.cle] || { separateur: '-', segments: [] };
    const segments = m.segments || [];
    // Une section par objet : dépliée à la demande, l'aperçu se lit sur le
    // bandeau sans avoir à l'ouvrir.
    const ouvert = EXEC_REFS.ouvertes[o.cle] ? 'open' : '';
    return `
      <details class="card exec-ref-objet exec-etats-section" ${ouvert}
        ontoggle="EXEC_REFS.ouvertes['${o.cle}']=this.open;">
        <summary>
          <span class="exec-etats-chevron">${icones().chevronDown || ''}</span>
          <span class="exec-etats-titre">${esc(o.libelle)}</span>
          <code class="exec-ref-apercu">${escFonction()(execRefsApercu(m))}</code>
        </summary>
        <div class="exec-ref-corps">
          <p class="exec-etats-intro">${esc(o.aide)}</p>
          <div class="exec-ref-entete">
            <span></span><span>${te('element_col')}</span><span>Valeur</span><span>Rendu</span><span></span>
          </div>
          <div class="exec-ref-segments">
            ${segments.map((s, i) => execRefsLigneSegment(o.cle, i, s, segments.length)).join('')}
          </div>
          <div class="exec-ref-pied">
            <button class="btn btn-sm btn-outline" ${off} onclick="execRefsAjouter('${o.cle}')">
              ${icones().add || '+'} Ajouter un élément
            </button>
            <label class="exec-ref-sep">${te('separateur_col')}
              <input type="text" class="form-control" maxlength="3" value="${escAttr(m.separateur === undefined ? '-' : m.separateur)}"
                ${off} oninput="execRefsMajSeparateur('${o.cle}',this.value)">
            </label>
            <span class="exec-ref-total">${segments.length} élément${segments.length > 1 ? 's' : ''}</span>
          </div>
        </div>
      </details>`;
  }).join('');

  return `
    <div class="card">
      <h3>${te('composition_references')}</h3>
      <p class="exec-etats-intro">
        Les références produites par le module se composent des éléments ordonnés ci-dessous.
        Le numéro d'ordre se poursuit par famille : deux compositions différentes numérotent
        séparément. Les références déjà attribuées ne changent pas.
      </p>
    </div>
    ${blocs}
    ${EXEC_REFS.modifiable ? `<div class="exec-ref-actions">
      <button class="btn btn-primary btn-sm" onclick="execRefsEnregistrer()">
        ${icones().clipboard || ''} Enregistrer
      </button>
      <button class="btn btn-outline btn-sm" onclick="execRefsDefaut()">${te('compositions_defaut')}</button>
    </div>` : '<p class="exec-etats-intro">' + te('references_admin_seul') + '</p>'}
    ${ongletRolesEquipe()}`;
}

// Saisie au fil des frappes : le modèle est mis à jour et seuls l'aperçu et
// le rendu de la ligne sont rafraîchis. Reconstruire la page retirerait le
// curseur du champ à chaque lettre.
export function execRefsSaisir(objet: string, index: number, champ: string, el: HTMLInputElement): void {
  const m = EXEC_REFS.modeles[objet];
  if (!m || !m.segments![index]) return;
  const seg = m.segments![index]!;
  seg[champ] = champ === 'longueur' ? Number(el.value) : el.value;
  const ligne = el.closest('.exec-ref-segment');
  const rendu = ligne && ligne.querySelector('.exec-ref-rendu');
  if (rendu) {
    rendu.textContent = seg.type === 'numero'
      ? String(1).padStart(Number(seg.longueur) || 3, '0')
      : (seg.valeur || '—');
  }
  execRefsMajApercu(objet);
};

// Aperçu du bandeau de la section, sans toucher au reste de la page.
export function execRefsMajApercu(objet: string): void {
  const m = EXEC_REFS.modeles[objet];
  const bloc = [...document.querySelectorAll('.exec-ref-objet')][
    EXEC_REFS_OBJETS.findIndex((x) => x.cle === objet)];
  const apercu = bloc && bloc.querySelector('.exec-ref-apercu');
  if (m && apercu) apercu.textContent = execRefsApercu(m);
}

export function execRefsMajSegment(objet: string, index: number, champ: string, valeur: string): void {
  const m = EXEC_REFS.modeles[objet];
  if (!m || !m.segments![index]) return;
  if (champ === 'type') {
    m.segments![index] = { type: valeur };
    if (valeur === 'numero') m.segments![index]!.longueur = 3;
  } else {
    m.segments![index]![champ] = champ === 'longueur' ? Number(valeur) : valeur;
  }
  dessinerPage();
};

export function execRefsDeplacer(objet: string, index: number, sens: number): void {
  const seg = ((EXEC_REFS.modeles[objet] || {}) as ModeleRef).segments || [];
  const cible = index + sens;
  if (cible < 0 || cible >= seg.length) return;
  [seg[index], seg[cible]] = [seg[cible]!, seg[index]!];
  dessinerPage();
};

export function execRefsRetirer(objet: string, index: number): void {
  const seg = ((EXEC_REFS.modeles[objet] || {}) as ModeleRef).segments || [];
  seg.splice(index, 1);
  dessinerPage();
};

export function execRefsAjouter(objet: string): void {
  const m = EXEC_REFS.modeles[objet];
  if (!m) return;
  m.segments = m.segments || [];
  m.segments.push({ type: 'texte', valeur: '' });
  dessinerPage();
};

export function execRefsMajSeparateur(objet: string, valeur: string): void {
  const m = EXEC_REFS.modeles[objet];
  if (!m) return;
  m.separateur = valeur;
  execRefsMajApercu(objet);
};

export function execRefsDefaut(): void {
  EXEC_REFS.modeles = JSON.parse(JSON.stringify(EXEC_REFS.defauts || {}));
  dessinerPage();
};

export async function execRefsEnregistrer(): Promise<void> {
  try {
    const r = (await api(`${execApiRacine()}/parametres/references`, {
      method: 'PUT', body: JSON.stringify({ modeles: EXEC_REFS.modeles }),
    })) as { modeles?: Record<string, ModeleRef> };
    EXEC_REFS.modeles = r.modeles || EXEC_REFS.modeles;
    toastDe()(te('composition_refs_enregistree'), 'success');
    dessinerPage();
  } catch (e) {
    toastDe()((e && messageDe(e)) || te('enregistrement_impossible'), 'error');
  }
};
