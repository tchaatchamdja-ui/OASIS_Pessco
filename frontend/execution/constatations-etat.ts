// OASIS — « Exécution de la Surveillance » (SURV) : le circuit de la
// constatation hors activités — ses étapes, l'étape consultée, le journal des
// décisions et les versions des commentaires (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, d'`exec-constatations.js`.
//
// `EXEC_CD` et `EXEC_CD_COM` étaient des `let` du premier niveau : des
// globales lexicales, que la suite `surv` lit par leur nom nu. Ils vivent ici,
// et le sas les rend lisibles sous ce nom (un accesseur sur `window`). Les
// autres modules les remplacent par `poserCd` et `poserCdCom` : une liaison
// importée ne se réassigne pas.
import { dateLisible, esc, escFonction, icones, te } from './partage';
import { etatCd } from './partage-constatations';
import type { CommentairesCd, ConstaCd, ConsultationCd, DecisionCd, VersionCd } from './constatations-types';

// ══════════════════════════════════════
//  Constatation hors activités de supervision : fil d'avancement
// ══════════════════════════════════════
// Trois étapes : Préparation (de la création à la soumission), Validation
// (de la soumission au prononcé) et Transmission (remise au prestataire).
// Un rejet ou un renvoi ramène en préparation.
export const EXEC_CD_ETAPES = [
    { id: 'preparation', cle: 'cd_etape_preparation' },
    { id: 'validation', cle: 'cd_etape_validation' },
    { id: 'transmission', cle: 'cd_etape_transmission' },
];

// La constatation est remise au prestataire : elle entre alors dans le suivi
// du PAC, sous les statuts communs aux constatations d'activité.
const EXEC_CD_TRANSMISES = ['ouvert', 'ouverte', 'pac_soumis', 'pac_valide',
    'pac_rejetee', 'soldee'];
export function _execCdTransmise(statut: unknown): boolean {
    return EXEC_CD_TRANSMISES.includes(String(statut || ''));
}

/** L'état du fil : les étapes faites, le renvoi, le rejet, l'étape courante. */
export interface EtatFilCd {
    faites: Record<string, boolean>;
    renvoye: boolean;
    rejete: boolean;
    courante: string | null;
}

export function execCdEtat(statut: unknown): EtatFilCd {
    const st = String(statut || 'direct_brouillon');
    // Un renvoi ramène en préparation, pour correction. Un rejet arrête le
    // circuit : la constatation ne repart pas, elle se lit.
    const renvoye = st === 'direct_renvoye';
    const rejete = st === 'direct_rejete';
    const soumis = !renvoye && ['direct_soumis', 'direct_rejete', 'direct_valide',
        'ouvert', 'ouverte', 'pac_soumis', 'pac_valide', 'pac_rejetee', 'soldee'].includes(st);
    const valide = ['direct_valide', 'ouvert', 'ouverte', 'pac_soumis', 'pac_valide',
        'pac_rejetee', 'soldee'].includes(st);
    const faites: Record<string, boolean> = { preparation: soumis, validation: valide, transmission: _execCdTransmise(st) };
    return {
        faites,
        renvoye,
        rejete,
        courante: rejete ? 'validation'
            : (EXEC_CD_ETAPES.map((e) => e.id).find((id) => !faites[id]) || null),
    };
}

// Étape consultée dans le formulaire hors activités : le fil sert à la
// parcourir, jamais à agir — comme le fil du processus Activité.
export let EXEC_CD: ConsultationCd = { id: '', etape: '' };
/** Remplace la consultation en cours (`EXEC_CD = …` dans l'ancien). */
export function poserCd(v: ConsultationCd): void {
    EXEC_CD = v;
}

// Une étape n'est consultable qu'une fois atteinte.
export function execCdOuvertes(statut: unknown): Record<string, boolean> {
    const etat = execCdEtat(statut);
    return {
        preparation: true,
        validation: !!etat.faites.preparation,
        transmission: !!etat.faites.validation,
    };
}

// Étape à consulter par défaut : celle où en est la constatation.
export function execCdEtapeDefaut(statut: unknown): string {
    return execCdEtat(statut).courante || 'transmission';
}

// Le fil se parcourt d'une traite : ni glissement du volet, ni fondu du corps
// entre deux étapes.
// Décisions prises à la Validation : chaque renvoi, chaque rejet, daté,
// signé et motivé. L'historique sert à réviser une constatation corrigée —
// on relit ce qui avait été demandé avant de se prononcer de nouveau.
export function _execCdDecisions(c: ConstaCd): DecisionCd[] {
    const v = c.decisions_validation;
    const journal: DecisionCd[] = Array.isArray(v) ? v : [];
    if (journal.length) return journal;
    // Constatations antérieures au journal : le dernier motif en tient lieu.
    if (c.motif_renvoi) {
        return [{ type: 'renvoi', motif: c.motif_renvoi, date: c.date_renvoi || '', auteur: '' }];
    }
    if (c.motif_rejet_pac) {
        return [{ type: 'rejet', motif: c.motif_rejet_pac, date: c.date_rejet_pac || '', auteur: '' }];
    }
    return [];
}

// Consigne une décision sans écraser les précédentes.
export function _execCdJournaliser(c: ConstaCd, type: string, motif: string): DecisionCd[] {
    const user = etatCd().user || {};
    const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim()
        || user.email || user.username || '';
    return [..._execCdDecisions(c), {
        type, motif, auteur, date: new Date().toISOString(),
    }];
}

export function _execCdHistoriqueHtml(c: ConstaCd): string {
    const journal = _execCdDecisions(c);
    if (!journal.length) return '';
    const lignes = journal.slice().reverse().map((d, i) => `
        <div class="exec-cd-decision${d.type === 'rejet' ? ' rejet' : ''}">
            <div class="exec-cd-decision-tete">
                <span class="exec-cd-decision-type">${d.type === 'rejet' ? te('motif_rejet_titre') : te('motif_renvoi_titre')}</span>
                <span class="exec-cd-decision-rang">${journal.length - i}/${journal.length}</span>
                <span>${esc(d.auteur || '')}</span>
                <span>${d.date ? dateLisible(String(d.date).slice(0, 10)) : ''}</span>
            </div>
            <div class="exec-cd-decision-motif">${esc(d.motif || '')}</div>
        </div>`).join('');
    // Ce bandeau n'est pas une section du formulaire : il n'en porte ni la
    // lettre ni la hauteur. Rouge, à mi-hauteur, il signale un incident de
    // parcours plutôt qu'une rubrique à remplir.
    return `
    <div class="exec-form-section expanded exec-cd-journal">
        <div class="exec-form-section-header" onclick="this.parentElement.classList.toggle('expanded')">
            <span class="exec-form-section-title">${te('historique_decisions')}</span>
            <span class="exec-form-section-aide">${escFonction()(te('aide_historique_decisions'))}</span>
            <span class="exec-form-section-badge">${journal.length}</span>
            <span class="exec-form-section-chevron">${icones().chevronDown}</span>
        </div>
        <div class="exec-form-section-body">${lignes}</div>
    </div>`;
}

// ══════════════════════════════════════
//  Commentaires de validation (constatation hors activités)
// ══════════════════════════════════════
// État de saisie du panneau, propre à la constatation ouverte.
export let EXEC_CD_COM: CommentairesCd = { id: '', saisie: [], replie: false, versionsOuvertes: {} };
/** Remplace l'état du panneau (`EXEC_CD_COM = …` dans l'ancien). */
export function poserCdCom(v: CommentairesCd): void {
    EXEC_CD_COM = v;
}

export const execCdVersions = (c: ConstaCd | null | undefined): VersionCd[] => {
    const v = c && c.commentaires_validation;
    return (c && Array.isArray(v)) ? v : [];
};
export const execCdVersionCourante = (c: ConstaCd | null | undefined): VersionCd | null => execCdVersions(c).find((v) => !v.close_le) || null;

export function _execCdCourante(fncId: unknown): ConstaCd {
    return (etatCd().data.constatations || []).find((c) => c.id === fncId) || {};
}
