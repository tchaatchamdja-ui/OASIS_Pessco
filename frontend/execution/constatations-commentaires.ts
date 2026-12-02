// OASIS — « Exécution de la Surveillance » (SURV) : les commentaires de
// validation de la constatation hors activités — le panneau, sa saisie, ses
// versions, et le motif qu'ils deviennent (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, d'`exec-constatations.js`.
import {
  api, dateLisible, esc, escAttr, escFonction, estAdmin, execApiRacine, icones, messageDe, peutValider, rafraichir, te, toastDe,
} from './partage';
import { EXEC_CD, EXEC_CD_COM, _execCdCourante, execCdVersionCourante, execCdVersions } from './constatations-etat';
import type { ConstaCd, EntreeCd, VersionCd } from './constatations-types';

// ══════════════════════════════════════
//  Commentaires de validation (constatation hors activités)
// ══════════════════════════════════════
// Même principe que la fiche d'inspection du module RAMP : le valideur annote
// champ par champ, ses observations vivent par versions, et la décision les
// fige. Le motif de renvoi n'est plus une phrase saisie à part : ce sont ces
// commentaires, rendus en tête du formulaire à corriger.

/** Un groupe de cibles : son intitulé, et ses options [valeur, libellé]. */
interface GroupeCibles { groupe: string; options: [string, string][] }

// Ce sur quoi porte un commentaire : les champs du formulaire, ses sections,
// ou la constatation dans son ensemble.
export function execCdCibles(): GroupeCibles[] {
    return [
        { groupe: te('general'), options: [['general', 'Commentaire général']] },
        { groupe: 'A — Identification', options: [
            ['prestataire', te('provider')],
            ['emis_par', te('emis_par')],
            ['adresse_a', te('adresse_a')],
            ['date_ouverture', te('date_ouverture') || "Date d'ouverture"],
            ['source', te('source')],
            ['domaine', te('domaine')],
            ['secteur', 'Secteur'],
        ] },
        { groupe: 'B — Constat', options: [
            ['ref_reglementaires', te('ref_reglementaires')],
            ['titre', 'Titre'],
            ['description', 'Description'],
        ] },
        { groupe: 'C — Traitement', options: [
            ['criticite', te('criticite')],
            ['date_due', te('date_due') || "Date d'échéance"],
            ['pieces', te('pieces_jointes')],
        ] },
    ];
}

export function execCdLibelleCible(cle: unknown): unknown {
    for (const g of execCdCibles()) {
        const t = g.options.find(([v]) => v === cle);
        if (t) return t[1];
    }
    return cle || 'Commentaire général';
}

// Horodatage sur une ligne : « le 29/08/2026 à 09:12 par KOFFI Ama ».
export function execCdQuand(iso: unknown, par: unknown): string {
    const d = iso ? new Date(iso as string) : null;
    if (!d || Number.isNaN(d.getTime())) return '';
    const date = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return `le ${date} à ${heure}${par ? ` par ${par}` : ''}`;
}

// Panneau latéral : bandeau ambré, saisie de la version en cours, versions
// précédentes repliées.
export function execCdCommentairesHtml(c: ConstaCd, modifiable: unknown): string {
    const versions = execCdVersions(c).slice().reverse();
    const courante = execCdVersionCourante(c);
    const saisie = EXEC_CD_COM.saisie || [];
    const nombre = modifiable ? saisie.length : ((courante && courante.entrees) || []).length;
    const replie = EXEC_CD_COM.replie;

    const poignee = `<button class="exec-cd-com-poignee" type="button"
            title="${replie ? 'Déplier' : 'Replier'}"
            onclick="execCdBasculerCommentaires()">${icones().chevronLeft || icones().back || '‹'}</button>`;

    // Replié, le panneau se réduit à sa poignée, qui porte l'intitulé.
    if (replie) {
        return `<button class="exec-cd-com-poignee pleine" type="button"
                title="${te('deplier')}" onclick="execCdBasculerCommentaires()">
            ${icones().chevronLeft || icones().back || '‹'}
            <span class="exec-cd-com-titre-replie">${te('commentaires_validation')}${nombre ? ` (${nombre})` : ''}</span>
        </button>`;
    }

    const entree = (x: EntreeCd, i: number): string => `
        <div class="exec-cd-com-entree">
            <div class="exec-cd-com-entree-tete">
                <select class="form-select" onchange="execCdCommentaireChamp(${i}, 'cible', this.value)">
                    ${execCdCibles().map((g) => `<optgroup label="${escAttr(g.groupe)}">
                        ${g.options.map(([v, l]) => `<option value="${escAttr(v)}"
                            ${x.cible === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
                    </optgroup>`).join('')}
                </select>
                <button class="btn btn-outline btn-sm" title="Retirer"
                        onclick="execCdRetirerCommentaire(${i})">${icones().x}</button>
            </div>
            <textarea class="form-input exec-cd-com-texte" rows="2" placeholder="${te('observation_valideur')}"
                      oninput="execCdCommentaireChamp(${i}, 'texte', this.value)">${esc(x.texte || '')}</textarea>
        </div>`;

    const lu = (x: EntreeCd): string => `
        <div class="exec-cd-com-lu"><i>${escFonction()(execCdLibelleCible(x.cible))}</i>
            <div>${esc(x.texte)}</div></div>`;

    const close = (v: VersionCd): string => {
        const ouvert = !!EXEC_CD_COM.versionsOuvertes[String(v.version)];
        const issue = v.issue === 'validation' ? 'Validée'
            : (v.issue === 'rejet' ? 'Rejetée' : 'Renvoyée');
        return `
        <div class="exec-cd-com-version">
            <button class="exec-cd-com-version-tete" type="button" aria-expanded="${ouvert}"
                    onclick="execCdBasculerVersion(${v.version})">
                <span class="exec-cd-com-chevron${ouvert ? ' ouvert' : ''}">${icones().chevronDown}</span>
                <strong>Version ${v.version}</strong>
                <span class="exec-cd-com-issue ${v.issue}">${issue}</span>
                <span class="exec-cd-com-quand">${escFonction()(execCdQuand(v.close_le, v.close_par))}</span>
            </button>
            ${ouvert ? `<div class="exec-cd-com-corps">
                ${(v.entrees || []).length ? (v.entrees || []).map(lu).join('')
                    : `<div class="exec-cd-com-vide">${te('aucun_commentaire_version')}</div>`}
            </div>` : ''}
        </div>`;
    };

    return `${poignee}
    <div class="exec-cd-com-panneau">
        <div class="exec-cd-com-bandeau">
            <span class="exec-cd-com-pastille">i</span>
            <strong>${te('commentaires_validation')}</strong>
            <span class="exec-cd-com-compte">${nombre}</span>
        </div>
        <div class="exec-cd-com-contenu">
            ${modifiable ? `
                ${saisie.map(entree).join('')}
                <div class="exec-cd-com-actions">
                    <button class="btn btn-outline btn-sm" onclick="execCdAjouterCommentaire()">
                        ${icones().plus || '+'} Ajouter</button>
                    <button class="btn btn-primary btn-sm" onclick="execCdEnregistrerCommentaires()">
                        ${icones().check} Enregistrer</button>
                </div>
`
            : `${courante && (courante.entrees || []).length
                ? `<div class="exec-cd-com-corps">${(courante.entrees || []).map(lu).join('')}</div>`
                : `<div class="exec-cd-com-vide">${te('aucun_commentaire_en_cours')}</div>`}`}
            ${versions.filter((v) => v.close_le).length ? `
                <div class="exec-cd-com-vide" style="margin:.6rem 0 .2rem;">${te('versions_precedentes')}</div>
                ${versions.filter((v) => v.close_le).map(close).join('')}` : ''}
        </div>
    </div>`;
}

export function execCdBasculerCommentaires(): void {
    EXEC_CD_COM.replie = !EXEC_CD_COM.replie;
    execCdRedessinerCommentaires();
}

export function execCdBasculerVersion(n: unknown): void {
    EXEC_CD_COM.versionsOuvertes[String(n)] = !EXEC_CD_COM.versionsOuvertes[String(n)];
    execCdRedessinerCommentaires();
}

export function execCdAjouterCommentaire(): void {
    EXEC_CD_COM.saisie = (EXEC_CD_COM.saisie || []).concat([{ cible: 'general', texte: '' }]);
    execCdRedessinerCommentaires();
}

export function execCdRetirerCommentaire(i: unknown): void {
    EXEC_CD_COM.saisie = (EXEC_CD_COM.saisie || []).filter((x, rang) => rang !== i);
    execCdRedessinerCommentaires();
}

export function execCdCommentaireChamp(i: unknown, champ: string, valeur: unknown): void {
    const liste = EXEC_CD_COM.saisie || [];
    const x = liste[i as number];
    if (!x) return;
    x[champ] = valeur;
    // La cible redessine ; le texte, non — la frappe s'y perdrait.
    if (champ === 'cible') execCdRedessinerCommentaires();
}

export function execCdRedessinerCommentaires(): void {
    const zone = document.getElementById('execCdCommentaires');
    if (!zone) return;
    const c = _execCdCourante(EXEC_CD.id);
    const modifiable = execCdPeutCommenter(c);
    zone.className = `exec-cd-commentaires${EXEC_CD_COM.replie ? ' replie' : ''}`;
    zone.innerHTML = execCdCommentairesHtml(c, modifiable);
}

export function execCdPeutCommenter(c: ConstaCd | null | undefined): boolean {
    return String((c || {}).statut || '') === 'direct_soumis'
        && (peutValider() || estAdmin());
}

export async function execCdEnregistrerCommentaires(silencieux?: unknown): Promise<boolean> {
    const entrees = (EXEC_CD_COM.saisie || [])
        .map((x) => ({ cible: x.cible || 'general', texte: (x.texte || '').trim() }))
        .filter((x) => x.texte);
    try {
        await api(`${execApiRacine()}/constatations/${EXEC_CD.id}/commentaires-validation`, {
            method: 'PUT', body: JSON.stringify({ entrees }),
        });
        await rafraichir();
        EXEC_CD_COM.saisie = entrees.slice();
        execCdRedessinerCommentaires();
        if (!silencieux) toastDe()(te('commentaires_enregistres'), 'success');
        return true;
    } catch (e) {
        toastDe()(te('erreur_x', (e && messageDe(e)) || ''), 'error');
        return false;
    }
}

// Le motif transmis avec la décision reprend les commentaires : le circuit
// existant continue d'afficher un motif, sans double saisie.
export function execCdMotifDepuisCommentaires(): string {
    const entrees = (EXEC_CD_COM.saisie || []).filter((x) => (x.texte || '').trim());
    if (!entrees.length) return '';
    return entrees.map((x) => `${execCdLibelleCible(x.cible)} : ${(x.texte || '').trim()}`).join(' ; ');
}

// Motif d'un renvoi ou d'un rejet : c'est la première chose à lire en
// rouvrant le circuit, il coiffe donc l'écran, quelle que soit l'étape.
export function _execCdMotifHtml(c: ConstaCd): string {
    const st = String(c.statut || '');
    if (st === 'direct_renvoye') {
        // Les commentaires du valideur tiennent lieu de motif : une ligne par
        // champ, « Champ : ce qui est demandé ». Les renvois antérieurs se
        // relisent, repliés.
        const renvois = execCdVersions(c).filter((v) => v.issue === 'renvoi').reverse();
        const dernier = renvois[0];
        const anciens = renvois.slice(1);
        if (!dernier && !c.motif_renvoi) return '';
        const ligne = (x: EntreeCd): string => `<div class="exec-cd-motif-ligne">
            <i>${escFonction()(execCdLibelleCible(x.cible))}</i> : ${esc(x.texte)}</div>`;
        return `
        <div class="exec-cd-motif">
            <div class="exec-cd-motif-bandeau">
                <strong>${te('motif_renvoi_titre')}</strong>
                <span class="exec-cd-motif-quand">${escFonction()(dernier
                    ? execCdQuand(dernier.close_le, dernier.close_par)
                    : (c.date_renvoi ? dateLisible(String(c.date_renvoi).slice(0, 10)) : ''))}</span>
                <span class="exec-cd-motif-consigne">${te('corriger_constatation')}</span>
            </div>
            <div class="exec-cd-motif-corps">
                ${dernier && (dernier.entrees || []).length
                    ? (dernier.entrees || []).map(ligne).join('')
                    : `<div class="exec-cd-motif-ligne">${esc(c.motif_renvoi || '')}</div>`}
                ${anciens.length ? anciens.map((v) => {
                    const ouvert = !!EXEC_CD_COM.versionsOuvertes[`r${v.version}`];
                    return `
                    <div class="exec-cd-com-version">
                        <button class="exec-cd-com-version-tete" type="button" aria-expanded="${ouvert}"
                                onclick="execCdBasculerVersion('r${v.version}')">
                            <span class="exec-cd-com-chevron${ouvert ? ' ouvert' : ''}">${icones().chevronDown}</span>
                            <strong>Version ${v.version}</strong>
                            <span class="exec-cd-com-quand">${escFonction()(execCdQuand(v.close_le, v.close_par))}</span>
                        </button>
                        ${ouvert ? `<div class="exec-cd-motif-corps">
                            ${(v.entrees || []).map(ligne).join('')}</div>` : ''}
                    </div>`;
                }).join('') : ''}
            </div>
        </div>`;
    }
    if (st === 'direct_rejete' && c.motif_rejet_pac) {
        return `<div class="exec-cd-rejet">
            <strong>${te('motif_rejet_titre')}${c.date_rejet_pac ? ` — ${dateLisible(String(c.date_rejet_pac).slice(0, 10))}` : ''}</strong>
            <div>${esc(c.motif_rejet_pac)}</div>
            <p class="exec-cd-arret">${te('constatation_rejetee_arret')}</p></div>`;
    }
    return '';
}
