// OASIS — « Exécution de la Surveillance » (SURV) : le suivi des activités — le
// diagramme de Gantt, ses filtres et son défilement (ADR-003, 5.c — n° 5.f.169).
//
// Portage, à la lettre, d'`exec-dashboard.js`.
import { avancement, esc, escAttr, escAttrDe, jour, te } from './partage';
import { _execAvancementParActivite, etat } from './tableau-situation';
import { EXEC_CHRONO_MOIS } from './tableau-chrono';
import type { ActiviteRetenue, DossierTableau, FiltresGantt, NotifTableau } from './tableau-types';

// `exec-etats` les pose sur `window` (n° 5.f.167) : lus par leur nom nu.
declare const EXEC_AVANCEMENTS: string[];
declare const EXEC_AVANCEMENT_COULEURS: Record<string, string>;

/** Une ligne du calendrier. */
interface LigneGantt {
    act: { id?: string; objet?: string; titre?: string; lieu_activite?: string; reference?: string };
    dossier: DossierTableau | undefined;
    debut: Date;
    fin: Date;
    etat: string;
    niveau: string;
    mode: string;
    type: string;
    horsPlan: boolean;
    prestataire_id: string;
    prestataire_nom: string;
}

declare global {
    interface Window {
        _execGanttNavObserve?: boolean;
    }
}

// ══════════════════════════════════════
//  SUIVI DES ACTIVITÉS — diagramme de Gantt
// ══════════════════════════════════════
// Chaque activité planifiée tient une barre entre sa date de début et sa date
// de fin. Sa couleur dit son niveau d'avancement — les quatre niveaux communs
// au module — et une pastille d'alerte signale le retard, qui se lit sur la
// date de début et non sur l'avancement.

// Filtres du panneau du calendrier : type d'activité, avancement et mode de
// supervision. Le retard n'y figure pas, il n'est pas un niveau.
export function _execGanttFiltres(): FiltresGantt {
    const G = etat().gantt || (etat().gantt = {} as FiltresGantt);
    if (!G.types) G.types = [];
    if (!G.avancements) G.avancements = [];
    if (!G.modes) G.modes = [];
    return G;
}

export function _execGanttDate(iso: unknown): Date | null {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(iso || ''));
    return m ? new Date(+m[1]!, +m[2]! - 1, +m[3]!) : null;
}

// La couleur d'une barre suit les quatre niveaux d'avancement : réalisée quand
// le rapport est transmis, en cours du déclenchement à cette transmission, et
// planifiée tant que rien n'est déclenché — en retard si son début est passé.
export function _execGanttEtat(act: { date_debut?: string }, dossier: unknown, aujourdhuiIso: string, notif: unknown): string {
    const niveau = avancement(notif, dossier);
    if (niveau === 'realisee') return 'termine';
    if (niveau !== 'non_initiee') return 'en_cours';
    return String(act.date_debut || '') < aujourdhuiIso ? 'en_retard' : 'planifie';
}

export function _execGanttTypeLibelle(act: { type_supervision?: string; type_supervision_id?: string }): string {
    if (act.type_supervision) return String(act.type_supervision);
    const t = (etat().data.typesSupervision || []).find(x => x.id === act.type_supervision_id);
    return (t && (t.type_supervision || t.libelle || t.nom)) || '—';
}

// Bornes de la piste : l'année retenue par les filtres, étendue aux mois
// entiers si une activité déborde de part et d'autre.
// Le calendrier couvre l'année retenue, et s'étend à toute activité qui la
// déborde : sans année choisie, il s'ouvre donc sur l'ensemble des années
// couvertes. Il lisait `date_debut` et `date_fin` sur des lignes qui ne les
// portent plus — leurs dates y sont déjà converties — et restait par là même
// collé sur douze mois, quoi qu'on lui donnât.
export function _execGanttBornes(lignes: { debut?: Date | null; fin?: Date | null }[], annee: number): { min: Date; max: Date } {
    let min = new Date(annee, 0, 1);
    let max = new Date(annee, 11, 31);
    lignes.forEach((l) => {
        const d = l.debut;
        const f = l.fin || d;
        if (d && d < min) min = new Date(d.getFullYear(), d.getMonth(), 1);
        if (f && f > max) max = new Date(f.getFullYear(), f.getMonth() + 1, 0);
    });
    return { min, max };
}

export function _execGanttMois(min: Date, max: Date): { annee: number; mois: number }[] {
    const mois: { annee: number; mois: number }[] = [];
    const c = new Date(min.getFullYear(), min.getMonth(), 1);
    while (c <= max) {
        mois.push({ annee: c.getFullYear(), mois: c.getMonth() });
        c.setMonth(c.getMonth() + 1);
    }
    return mois;
}

// Prépare les lignes du diagramme à partir des activités déjà filtrées par le
// tableau de bord : le Gantt et les cartes montrent ainsi le même périmètre.
export function _execSuiviActivitesDonnees(): { lignes: LigneGantt[]; aujourdhuiIso: string } {
    const activites: ActiviteRetenue[] = etat()._ganttActivites || [];
    const dossiers = etat().data.dossiers || [];
    const prestataires = etat().data.prestataires || [];
    const aujourdhuiIso = jour();

    const dossierParActivite: Record<string, DossierTableau> = {};
    dossiers.forEach(d => { if (d.activite_id) dossierParActivite[d.activite_id] = d; });
    // L'avancement se lit sur la notification autant que sur le dossier, et se
    // cherche par la lignée de l'activité.
    const { notifDe, dossierParNotif } = _execAvancementParActivite(dossiers);
    const nomPrestataire = (id: string | undefined, repli: string | undefined): string => {
        const p = prestataires.find(x => x.id === id);
        return (p && p.nom) || repli || '—';
    };
    // Le mode de supervision se filtre au panneau : la ligne porte son
    // identifiant, et le libellé du référentiel pour l'affichage.
    const modes = etat().data.modesSupervision || [];
    const libelleMode = (id: string | undefined): string => {
        const m = modes.find(x => x.id === id);
        return (m && (m.mode || m.libelle || m.nom)) || (id ? String(id) : te('sans_mode'));
    };

    const lignes: LigneGantt[] = activites
        .filter(a => a.date_debut)
        .map(a => {
            const dossier = dossierParActivite[a.id as string];
            const debut = _execGanttDate(a.date_debut)!;
            const fin = _execGanttDate(a.date_fin) || debut;
            const notif = notifDe(a);
            return {
                act: a, dossier,
                debut, fin: fin < debut ? debut : fin,
                etat: _execGanttEtat(a, dossier, aujourdhuiIso, notif),
                niveau: avancement(notif, dossier || (notif ? dossierParNotif[notif.id as string] : null)),
                mode: libelleMode(a.mode_supervision_id),
                type: _execGanttTypeLibelle(a),
                horsPlan: false,
                prestataire_id: a.prestataire_id || 'inconnu',
                prestataire_nom: nomPrestataire(a.prestataire_id, a.prestataire_nom),
            };
        });

    // Une activité hors plan porte ses dates sur la notification elle-même, et
    // son dossier s'y rattache par notification_id — pas par activite_id.
    (etat()._ganttHorsPlan || [])
        .filter(n => n.date_activite)
        .forEach((n: NotifTableau) => {
            const dossier = dossierParNotif[n.id as string];
            const debut = _execGanttDate(n.date_activite)!;
            const fin = _execGanttDate(n.date_fin_effective) || debut;
            lignes.push({
                act: {
                    id: n.id!,
                    objet: n.objet_activite!,
                    lieu_activite: n.lieu_activite!,
                    reference: n.reference!,
                },
                dossier,
                debut, fin: fin < debut ? debut : fin,
                etat: _execGanttEtat({ date_debut: n.date_activite! }, dossier, aujourdhuiIso, n),
                niveau: avancement(n, dossier),
                mode: libelleMode(n.mode_supervision_id),
                type: n.nature_activite || _execGanttTypeLibelle(n),
                horsPlan: true,
                prestataire_id: n.prestataire_id || 'inconnu',
                prestataire_nom: nomPrestataire(n.prestataire_id, n.prestataire_nom),
            });
        });

    return { lignes, aujourdhuiIso };
}

export function _execSuiviActivitesHtml(): string {
    const G = _execGanttFiltres();
    const { lignes, aujourdhuiIso } = _execSuiviActivitesDonnees();

    // Les listes de filtres portent sur toutes les activités, pas seulement
    // sur celles qui restent visibles — sinon cocher une case ferait
    // disparaître les autres cases.
    const tousTypes = [...new Set(lignes.map(l => l.type))].sort((a, b) => a.localeCompare(b));
    const tousModes = [...new Set(lignes.map(l => l.mode))].sort((a, b) => a.localeCompare(b));

    const visibles = lignes.filter(l =>
        (!G.types.length || G.types.includes(l.type))
        && (!G.avancements.length || G.avancements.includes(l.niveau))
        && (!G.modes.length || G.modes.includes(l.mode)));

    const annee = etat().filters.annee
        ? parseInt(etat().filters.annee!, 10) : new Date().getFullYear();
    const { min, max } = _execGanttBornes(visibles, annee);
    const mois = _execGanttMois(min, max);
    const t0 = min.getTime();
    const etendue = Math.max(1, new Date(max.getFullYear(), max.getMonth() + 1, 0).getTime() - t0);
    const pct = (d: Date) => ((d.getTime() - t0) / etendue) * 100;

    // Bandeau des trimestres : les mois consécutifs d'un même trimestre sont
    // regroupés, chaque cellule pesant son nombre de mois.
    const trimestres: { annee: number; t: number; n: number; debutAnnee: boolean }[] = [];
    mois.forEach((m) => {
        const t = Math.floor(m.mois / 3) + 1;
        const dernier = trimestres[trimestres.length - 1];
        if (dernier && dernier.annee === m.annee && dernier.t === t) dernier.n += 1;
        else trimestres.push({ annee: m.annee, t, n: 1, debutAnnee: !dernier || dernier.annee !== m.annee });
    });
    // Sans année sélectionnée, le calendrier peut courir sur plusieurs années :
    // « T2 » seul ne dit plus de quelle année il s'agit. Chaque trimestre porte
    // alors la sienne, et un trait plus marqué sépare les années.
    const plusieursAnnees = trimestres.some(t => t.annee !== trimestres[0]!.annee);

    // Regroupement par prestataire, dans l'ordre alphabétique. Tous les
    // prestataires du périmètre figurent au calendrier, y compris ceux sans
    // activité : leur ligne vide est une information, leur absence une
    // ambiguïté — on ne saurait pas s'ils manquent ou s'ils n'ont rien.
    const groupes: Record<string, { nom: string; lignes: LigneGantt[] }> = {};
    (etat()._ganttPrestataires || []).forEach(p => {
        groupes[p.id] = { nom: p.nom, lignes: [] };
    });
    visibles.forEach(l => {
        if (!groupes[l.prestataire_id]) groupes[l.prestataire_id] = { nom: l.prestataire_nom, lignes: [] };
        groupes[l.prestataire_id]!.lignes.push(l);
    });
    const ordre = Object.keys(groupes).sort((a, b) => groupes[a]!.nom.localeCompare(groupes[b]!.nom));

    const jour = (d: Date) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

    let corps = '';
    ordre.forEach(pid => {
        const g = groupes[pid]!;
        corps += `
        <div class="g-nom g-groupe">${esc(g.nom)}
            <span class="g-compte">${g.lignes.length}</span>
        </div>
        <div class="g-piste g-groupe"></div>`;
        if (!g.lignes.length) {
            corps += `<div class="g-nom g-activite g-sans">${te('gantt_sans_activite')}</div>
                      <div class="g-piste"></div>`;
        }
        g.lignes.sort((a, b) => +a.debut - +b.debut).forEach((l, iLigne) => {
            const paire = iLigne % 2 ? ' g-paire' : '';
            const gauche = Math.max(0, pct(l.debut));
            const largeur = Math.max(1.4, pct(new Date(l.fin.getTime() + 86400000)) - gauche);
            const ref = (l.dossier && l.dossier.reference) || l.act.reference || '';
            corps += `
            <div class="g-nom g-activite${paire}" title="${escAttr(l.act.objet || l.act.titre || '')}">
                ${l.horsPlan ? `<span class="g-hp" title="${escAttrDe()(te('gantt_hors_plan'))}">HP</span>` : ''}
                <span class="g-activite-txt">${esc(l.act.objet || l.act.titre || '—')}</span>
            </div>
            <div class="g-piste${paire}">
                <div class="g-barre avc-${l.niveau}" style="left:${gauche.toFixed(2)}%;width:${Math.min(largeur, 100 - gauche).toFixed(2)}%;"
                     onmouseenter="execGanttInfo(this, true)" onmouseleave="execGanttInfo(this, false)">
                    <span class="g-barre-txt">${esc(l.type)}</span>
                    ${l.etat === 'en_retard' ? '<span class="g-alerte">!</span>' : ''}
                </div>
                <div class="g-infobulle">
                    <div class="t">${esc(l.act.objet || l.act.titre || '—')}</div>
                    ${ref ? `<div><span>${te('reference')}</span> ${esc(ref)}</div>` : ''}
                    <div><span>${te('gantt_dates')}</span> ${jour(l.debut)} → ${jour(l.fin)}</div>
                    <div><span>${te('avancement')}</span> ${te('avancement_' + l.niveau)}${l.etat === 'en_retard' ? ` — ${te('gantt_en_retard')}` : ''}</div>
                    <div><span>${te('gantt_type_audit')}</span> ${esc(l.type)}</div>
                    <div><span>${te('mode_supervision')}</span> ${esc(l.mode)}</div>
                    ${l.horsPlan ? `<div><span>${te('gantt_origine')}</span> ${te('gantt_hors_plan')}</div>` : ''}
                    ${l.act.lieu_activite ? `<div><span>${te('gantt_lieu')}</span> ${esc(l.act.lieu_activite)}</div>` : ''}
                </div>
            </div>`;
        });
    });

    if (!corps) {
        corps = `<div class="g-nom g-vide"></div><div class="g-piste g-vide">${te('no_data')}</div>`;
    }

    const caseFiltre = (groupe: string, valeur: string, libelle: string, couleur: string | undefined) => `
        <label class="g-case">
            <input type="checkbox" ${((G[groupe] || []).includes(valeur)) ? 'checked' : ''}
                   onchange="execGanttFiltrer('${groupe}', ${JSON.stringify(valeur).replace(/"/g, '&quot;')}, this.checked)">
            ${couleur ? `<span class="g-puce" style="background:${couleur};"></span>` : ''}
            <span>${esc(libelle)}</span>
        </label>`;

    const aujourdhui = _execGanttDate(aujourdhuiIso);
    const marqueur = (aujourdhui! >= min && aujourdhui! <= max)
        ? `<div class="g-aujourdhui" style="left:${pct(aujourdhui!).toFixed(2)}%;"></div>` : '';

    // Le cadre n'est pas encore dans la page : l'état des commandes se pose au
    // tour suivant, que la carte vienne du tableau de bord ou d'un filtre.
    setTimeout(execGanttNavEtat, 0);

    return `
    <div class="card exec-suivi-carte" id="execSuiviActivitesRoot" style="margin-top:1.25rem;">
        <div class="exec-suivi-entete">
            <h4>${te('gantt_titre')}</h4>
            <div class="exec-suivi-nav">
                <button class="btn btn-sm btn-outline" onclick="execGanttBord(-1)"
                        data-titre="${escAttrDe()(te('gantt_debut'))}" title="${escAttrDe()(te('gantt_debut'))}">«</button>
                <button class="btn btn-sm btn-outline" onclick="execGanttDefiler(-1)"
                        data-titre="${escAttrDe()(te('gantt_reculer'))}" title="${escAttrDe()(te('gantt_reculer'))}">‹</button>
                <button class="btn btn-sm btn-outline" onclick="execGanttAujourdhui()"
                        data-titre="${escAttrDe()(te('gantt_aujourdhui'))}">${te('gantt_aujourdhui')}</button>
                <button class="btn btn-sm btn-outline" onclick="execGanttDefiler(1)"
                        data-titre="${escAttrDe()(te('gantt_avancer'))}" title="${escAttrDe()(te('gantt_avancer'))}">›</button>
                <button class="btn btn-sm btn-outline" onclick="execGanttBord(1)"
                        data-titre="${escAttrDe()(te('gantt_fin'))}" title="${escAttrDe()(te('gantt_fin'))}">»</button>
                <span class="exec-suivi-jour">${jour(aujourdhui!)}</span>
            </div>
        </div>
        <div class="exec-suivi-corps">
            <div class="exec-gantt-cadre">
                <div class="exec-gantt" style="min-width:${Math.max(680, mois.length * 62)}px;">
                    <div class="g-nom g-annee">${min.getFullYear()}${max.getFullYear() !== min.getFullYear() ? ` – ${max.getFullYear()}` : ''}</div>
                    <div class="g-piste g-entete">
                        ${trimestres.map(t => `<div class="g-cellule${plusieursAnnees && t.debutAnnee ? ' g-debut-annee' : ''}" style="flex-grow:${t.n};">${
                            plusieursAnnees ? `<b class="g-cellule-annee">${t.annee}</b> ` : ''}T${t.t}</div>`).join('')}
                    </div>
                    <div class="g-nom g-entete-vide"></div>
                    <div class="g-piste g-entete g-entete-mois">
                        ${mois.map(m => `<div class="g-cellule">${EXEC_CHRONO_MOIS[m.mois]}</div>`).join('')}
                    </div>
                    ${corps}
                    <div class="g-overlay">
                        ${mois.map((m, i) => i ? `<div class="g-trait${m.mois === 0 ? ' g-trait-annee' : ''}" style="left:${((i / mois.length) * 100).toFixed(3)}%;"></div>` : '').join('')}
                        ${marqueur}
                    </div>
                </div>
            </div>
            <aside class="exec-gantt-panneau">
                <div class="g-bloc">
                    <div class="g-bloc-titre">${te('gantt_type_audit')}</div>
                    ${tousTypes.length
                        ? tousTypes.map(t => caseFiltre('types', t, t, '')).join('')
                        : `<div class="g-bloc-vide">${te('no_data')}</div>`}
                </div>
                <div class="g-bloc">
                    <div class="g-bloc-titre">${te('avancement')}</div>
                    ${EXEC_AVANCEMENTS.map(n => caseFiltre('avancements', n, te('avancement_' + n),
                        EXEC_AVANCEMENT_COULEURS[n])).join('')}
                </div>
                <div class="g-bloc">
                    <div class="g-bloc-titre">${te('mode_supervision')}</div>
                    ${tousModes.length
                        ? tousModes.map(m => caseFiltre('modes', m, m, '')).join('')
                        : `<div class="g-bloc-vide">${te('no_data')}</div>`}
                </div>
            </aside>
        </div>
    </div>`;
}

// ── Défilement du calendrier ────────────────────────────────────────
// La piste est plus large que son cadre : au-delà de la barre de défilement,
// on donne des commandes explicites, dont un retour à la date du jour.
export function _execGanttCadre(): HTMLElement | null {
    return document.querySelector('#execSuiviActivitesRoot .exec-gantt-cadre');
}

// Les commandes ne valent que si la piste déborde de son cadre : sur un large
// écran, une piste qui tient tout entière ne bougeait pas d'un clic, et les
// boutons passaient pour cassés. Ils se ferment alors, et disent pourquoi.
export function execGanttNavEtat(): void {
    const cadre = _execGanttCadre();
    if (!cadre) return;
    const defilable = cadre.scrollWidth > cadre.clientWidth + 1;
    document.querySelectorAll<HTMLButtonElement>('#execSuiviActivitesRoot .exec-suivi-nav .btn').forEach((b) => {
        b.disabled = !defilable;
        if (!defilable) b.title = te('gantt_tout_visible');
        else if (b.dataset.titre) b.title = b.dataset.titre;
    });
}

// La largeur du cadre change avec la fenêtre, le pliage de la barre de menu ou
// l'ouverture d'un volet : l'état des commandes suit.
export function _execGanttObserver(): void {
    if (typeof window !== 'undefined' && !window._execGanttNavObserve) {
        window._execGanttNavObserve = true;
        window.addEventListener('resize', () => execGanttNavEtat());
    }
}

export function execGanttDefiler(sens: number): void {
    const cadre = _execGanttCadre();
    if (!cadre) return;
    cadre.scrollBy({ left: sens * Math.max(120, cadre.clientWidth * 0.6), behavior: 'smooth' });
}

export function execGanttBord(sens: number): void {
    const cadre = _execGanttCadre();
    if (!cadre) return;
    cadre.scrollTo({ left: sens < 0 ? 0 : cadre.scrollWidth, behavior: 'smooth' });
}

// Recentre la piste sur le trait du jour, quand il tombe dans la période.
export function execGanttAujourdhui(): void {
    const cadre = _execGanttCadre();
    const trait = cadre && cadre.querySelector<HTMLElement>('.g-aujourdhui');
    if (!cadre) return;
    if (!trait) { cadre.scrollTo({ left: 0, behavior: 'smooth' }); return; }
    const piste = cadre.querySelector<HTMLElement>('.exec-gantt')!;
    const x = 220 + (parseFloat(trait.style.left) / 100) * (piste.offsetWidth - 220);
    cadre.scrollTo({ left: Math.max(0, x - cadre.clientWidth / 2), behavior: 'smooth' });
}

// La fiche de survol se place à la main, en position fixe : la piste défile
// horizontalement, et tout ce qui reste dans ce cadre s'y trouve rogné.
export function execGanttInfo(barre: HTMLElement, montrer: boolean): void {
    const bulle = barre.parentElement!.querySelector<HTMLElement>('.g-infobulle');
    if (!bulle) return;
    if (!montrer) { bulle.style.display = 'none'; return; }
    bulle.style.display = 'block';
    const r = barre.getBoundingClientRect();
    const b = bulle.getBoundingClientRect();
    let x = r.left;
    let y = r.bottom + 6;
    if (x + b.width > window.innerWidth - 8) x = window.innerWidth - b.width - 8;
    if (y + b.height > window.innerHeight - 8) y = r.top - b.height - 6;
    bulle.style.left = Math.max(8, x) + 'px';
    bulle.style.top = Math.max(8, y) + 'px';
}

// Un filtre du panneau : on ne refait que la section, pas le tableau de bord.
export function execGanttFiltrer(groupe: string, valeur: string, coche: boolean): void {
    const G = _execGanttFiltres();
    const liste = G[groupe] || (G[groupe] = []);
    const i = liste.indexOf(valeur);
    if (coche && i === -1) liste.push(valeur);
    if (!coche && i !== -1) liste.splice(i, 1);
    const root = document.getElementById('execSuiviActivitesRoot');
    if (root) root.outerHTML = _execSuiviActivitesHtml();
}
