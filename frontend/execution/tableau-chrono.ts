// OASIS — « Exécution de la Surveillance » (SURV) : la chronologie du formulaire
// des statistiques — le curseur à deux poignées, ses dates, ses raccourcis
// (ADR-003, 5.c — n° 5.f.169).
//
// Portage, à la lettre, d'`exec-dashboard.js`.
import { dateLisible, escAttr, jour, te } from './partage';
import { etat } from './tableau-situation';
import { execShowStatistiquesAdvanced } from './tableau-stats';
import type { BornesChrono, CycleRetenu, PeriodeStats } from './tableau-types';

// ── Chronologie ─────────────────────────────────────────────────
// Un curseur à deux poignées borne la période analysée. La graduation porte
// les mois, et les trimestres aux extrémités ; chaque poignée annonce sa date.
// Le glissement ne recalcule rien : les indicateurs se refont au relâchement.
export const EXEC_CHRONO_MOIS = ['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];

const _execChronoJour = (v: unknown): Date | null => {
    // Les dates stockées ne sont pas toutes complétées à deux chiffres :
    // « 2026-4-5 » doit se lire comme « 2026-04-05 », sans quoi la
    // chronologie entière disparaîtrait pour une donnée mal formée.
    const m = String(v || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
};
const _execChronoIso = (d: Date): string => jour(d);
const _execChronoIndex = (v: unknown, min: Date): number => Math.round((+_execChronoJour(v)! - +min) / 86400000);
const _execChronoDate = (i: number, min: Date): string => _execChronoIso(new Date(min.getTime() + i * 86400000));

// « 15 Juin 2026 » : la date telle que la poignée l'annonce.
export function _execChronoLisible(v: unknown): string {
    const d = _execChronoJour(v);
    if (!d) return '';
    return `${d.getDate()} ${EXEC_CHRONO_MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

// Cycle de surveillance d'un prestataire, tel que « Plans de Surveillance »
// le fixe. Sans dates, pas de cycle : la période reste libre.
export function _execCyclePrestataire(prestataireId: unknown): CycleRetenu | null {
    if (!prestataireId) return null;
    const c = (etat().data.cyclesPrestataires || [])
        .find((x) => x.id === prestataireId);
    if (!c || !c.debut_cycle || !c.fin_cycle) return null;
    return { debut: String(c.debut_cycle), fin: String(c.fin_cycle), nom: c.nom || '' };
}

export function _execStatsChronologie(bornes: BornesChrono, P: PeriodeStats, cycle: CycleRetenu | null): string {
    const min = _execChronoJour(bornes.min);
    const max = _execChronoJour(bornes.max);
    if (!min || !max || max <= min) return '';
    const total = Math.round((+max - +min) / 86400000);
    const debut = P.debut || bornes.min;
    const fin = P.fin || bornes.max;
    const iDebut = Math.max(0, Math.min(total, _execChronoIndex(debut, min)));
    const iFin = Math.max(iDebut, Math.min(total, _execChronoIndex(fin, min)));
    const pct = (i: number) => (total ? (i / total) * 100 : 0);
    // Une bulle centrée sur une poignée d'extrémité déborderait de la carte :
    // sa position est retenue dans les bornes lisibles.
    const pctBulle = (i: number) => Math.min(90, Math.max(10, pct(i)));

    // Graduation : un trait par mois, son nom en dessous ; les trimestres
    // des extrémités encadrent la piste.
    const traits: string[] = [];
    // Sur une longue période, les noms de mois se chevaucheraient : on n'en
    // garde qu'un sur N, et l'année remplace le mois en janvier.
    const nbMois = (max.getFullYear() - min.getFullYear()) * 12
        + (max.getMonth() - min.getMonth()) + 1;
    const pasLibelle = nbMois <= 8 ? 1 : (nbMois <= 16 ? 2 : 3);
    let rangMois = -1;
    const curseur = new Date(min.getFullYear(), min.getMonth(), 1);
    while (curseur <= max) {
        rangMois += 1;
        const debutMois = curseur > min ? curseur : min;
        const finMois = new Date(curseur.getFullYear(), curseur.getMonth() + 1, 0);
        const milieu = new Date(Math.min(finMois.getTime(), max.getTime()));
        const centre = (debutMois.getTime() + milieu.getTime()) / 2;
        if (curseur > min) {
            traits.push(`<span class="exec-chrono-trait" style="left:${pct((+curseur - +min) / 86400000)}%;"></span>`);
        }
        if (rangMois % pasLibelle === 0) {
            const libelle = curseur.getMonth() === 0
                ? `${EXEC_CHRONO_MOIS[0]} ${curseur.getFullYear()}`
                : EXEC_CHRONO_MOIS[curseur.getMonth()];
            traits.push(`<span class="exec-chrono-mois-nom" style="left:${pct((centre - min.getTime()) / 86400000)}%;">`
                + `${libelle}</span>`);
        }
        curseur.setMonth(curseur.getMonth() + 1);
    }
    const trimestre = (d: Date) => `T${Math.floor(d.getMonth() / 3) + 1}`;

    return `
    <div class="exec-chrono" id="execChrono"
         data-min="${_execChronoIso(min)}" data-total="${total}">
        <div class="exec-chrono-tete">
            <span class="exec-chrono-titre">${te('periode_examinee')}</span>
            <label class="exec-chrono-date">${te('chrono_date_debut')}
                <input type="date" id="execChronoDateDebut" value="${escAttr(debut)}"
                       onchange="execChronoDates()">
            </label>
            <label class="exec-chrono-date">${te('chrono_date_fin')}
                <input type="date" id="execChronoDateFin" value="${escAttr(fin)}"
                       onchange="execChronoDates()">
            </label>
            ${cycle ? `<span class="exec-chrono-cycle" title="${te('cycle_surveillance')}">
                ${te('cycle_court')} ${dateLisible(cycle.debut)} → ${dateLisible(cycle.fin)}
            </span>` : ''}
            <span class="exec-chrono-raccourcis">
                ${([[12, te('chrono_12_mois')], [6, te('chrono_6_mois')], [3, te('chrono_3_mois')]] as [number, string][])
                    .map(([n, l]) => `<button class="exec-chrono-btn" onclick="execStatsPeriodeDerniers(${n})">${l}</button>`).join('')}
                <button class="exec-chrono-btn" onclick="execStatsPeriode('','')">${te('chrono_tout')}</button>
            </span>
        </div>

        <div class="exec-chrono-curseur">
            <span class="exec-chrono-bulle" id="execChronoBulleDebut" style="left:${pctBulle(iDebut)}%;">
                <strong>${_execChronoLisible(debut)}</strong> - ${te('debut')}</span>
            <span class="exec-chrono-bulle" id="execChronoBulleFin" style="left:${pctBulle(iFin)}%;">
                <strong>${_execChronoLisible(fin)}</strong> - ${te('fin')}</span>
            <div class="exec-chrono-piste">
                <div class="exec-chrono-selection" id="execChronoSelection"
                     style="left:${pct(iDebut)}%;right:${100 - pct(iFin)}%;"></div>
                <input type="range" class="exec-chrono-poignee" id="execChronoDebut"
                       min="0" max="${total}" value="${iDebut}"
                       oninput="execChronoGlisser()" onchange="execChronoAppliquer()"
                       aria-label="${te('debut')}">
                <input type="range" class="exec-chrono-poignee" id="execChronoFin"
                       min="0" max="${total}" value="${iFin}"
                       oninput="execChronoGlisser()" onchange="execChronoAppliquer()"
                       aria-label="${te('fin')}">
            </div>
            <div class="exec-chrono-graduation">
                <span class="exec-chrono-trimestre gauche">${trimestre(min)}</span>
                <span class="exec-chrono-trimestre droite">${trimestre(max)}</span>
                ${traits.join('')}
            </div>
        </div>
    </div>`;
}

// Glissement : seules les étiquettes et la plage colorée suivent le doigt.
export function execChronoGlisser(): void {
    const boite = document.getElementById('execChrono');
    if (!boite) return;
    const min = _execChronoJour(boite.dataset.min)!;
    const total = Number(boite.dataset.total) || 1;
    const a = document.getElementById('execChronoDebut') as HTMLInputElement;
    const b = document.getElementById('execChronoFin') as HTMLInputElement;
    // Les poignées ne se croisent pas : celle qu'on pousse repousse l'autre.
    let i = Number(a.value);
    let j = Number(b.value);
    if (i > j) { if (document.activeElement === a) j = i; else i = j; a.value = String(i); b.value = String(j); }
    const pct = (v: number) => (v / total) * 100;
    const sel = document.getElementById('execChronoSelection');
    if (sel) { sel.style.left = `${pct(i)}%`; sel.style.right = `${100 - pct(j)}%`; }
    const bulle = (id: string, v: number, libelle: string) => {
        const e = document.getElementById(id);
        if (!e) return;
        e.style.left = `${Math.min(90, Math.max(10, pct(v)))}%`;
        e.innerHTML = `<strong>${_execChronoLisible(_execChronoDate(v, min))}</strong> - ${libelle}`;
    };
    bulle('execChronoBulleDebut', i, te('debut'));
    bulle('execChronoBulleFin', j, te('fin'));
}

// Relâchement : la période est arrêtée, les indicateurs se refont.
export function execChronoAppliquer(): void {
    const boite = document.getElementById('execChrono');
    if (!boite) return;
    const min = _execChronoJour(boite.dataset.min)!;
    const a = Number((document.getElementById('execChronoDebut') as HTMLInputElement).value);
    const b = Number((document.getElementById('execChronoFin') as HTMLInputElement).value);
    execStatsPeriode(_execChronoDate(Math.min(a, b), min), _execChronoDate(Math.max(a, b), min));
}

// Bornes saisies au clavier : elles arrêtent la période comme les poignées.
export function execChronoDates(): void {
    const a = document.getElementById('execChronoDateDebut') as HTMLInputElement | null;
    const b = document.getElementById('execChronoDateFin') as HTMLInputElement | null;
    let debut = (a && a.value) || '';
    let fin = (b && b.value) || '';
    if (debut && fin && debut > fin) { const t = debut; debut = fin; fin = t; }
    execStatsPeriode(debut, fin);
}

export function execStatsPeriode(debut: string, fin: string): void {
    etat().statsPeriode = { debut, fin };
    execShowStatistiquesAdvanced();
}

// Raccourci : les N derniers mois, à compter d'aujourd'hui.
export function execStatsPeriodeDerniers(n: number): void {
    const fin = new Date();
    const debut = new Date();
    debut.setMonth(debut.getMonth() - n);
    execStatsPeriode(_execChronoIso(debut), _execChronoIso(fin));
}
