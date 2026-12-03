// OASIS — « Exécution de la Surveillance » (SURV) : la cloche du module — les
// rappels de tâches, les activités à déclencher, les échéances et les étapes
// en retard des constatations (ADR-003, 5.c — n° 5.f.172).
//
// L'indentation est celle d'`exec-app.js` : les gabarits sur plusieurs lignes
// portent leurs blancs dans le HTML qu'ils rendent.
//
// `EXEC_CONSTA_ATTENTES`, un `const` que personne d'autre ne lisait (mesuré),
// reste local.
import type { AlerteApp, ConstaApp } from './app-types';
import { EXEC_ICONS, EXEC_STATE } from './app-etat';
import { requis, te } from './partage';
import { _esc, _formatDate } from './app-aides';

declare const EXEC_ETATS: { delais?: Record<string, number> };

/** Ce qu'attend une constatation à un statut donné. */
interface Attente {
    delai: string;
    depuis: (c: ConstaApp) => unknown;
    quoi: string;
}

// ══════════════════════════════════════
//  NOTIFICATION BELL
// ══════════════════════════════════════

export function _getNotifAlerts(): AlerteApp[] {
    const alerts: AlerteApp[] = [];
    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const userId = EXEC_STATE.user?.id || '';

    // 1. Task reminders: notifications assigned to user (soumis for validators, envoye needing action)
    const notifs = EXEC_STATE.data.notifications || [];
    notifs.forEach(n => {
        // Pending validation tasks for validators
        if ((n.statut === 'soumis' || n.statut === 'valide') && n.valideur_id === userId) {
            alerts.push({ type: 'task', icon: EXEC_ICONS.send, label: `${te('soumettre_validation')}: ${_esc(n.reference || n.objet_activite || '')}`, date: n.date_creation || '', ref: n.reference });
        }
        // Notifications created by user that were rejected
        if (n.statut === 'rejete' && n.created_by === userId) {
            alerts.push({ type: 'task', icon: EXEC_ICONS.x, label: `${te('rejete')}: ${_esc(n.reference || n.objet_activite || '')}`, date: n.date_creation || '', ref: n.reference });
        }
    });

    // 2. Activités validées non déclenchées dont la date_debut est proche ou passée.
    //    Règles (miroir du code couleur des lignes) :
    //      · date_debut passée → 'overdue' (rouge gras)
    //      · date_debut dans <=15j → 'red'
    //      · date_debut dans <=30j → 'orange'
    const triggeredActIds = new Set(notifs.map(n => n && n.activite_id).filter(Boolean));
    const today0 = new Date(); today0.setHours(0, 0, 0, 0);
    const in30d = new Date(today0); in30d.setDate(in30d.getDate() + 30);
    const plans = EXEC_STATE.data.plansValidesPlanif || EXEC_STATE.data.plansValides || [];
    plans.forEach(p => {
        (p.activites || []).forEach(a => {
            if (triggeredActIds.has(a.id)) return;          // déjà déclenchée → ignorer
            if (!a.date_debut) return;
            const d = new Date(String(a.date_debut).substring(0, 10));
            if (isNaN(d.getTime())) return;
            if (d > in30d) return;                           // hors fenêtre (>30j)
            const days = Math.ceil((+d - +today0) / (24 * 60 * 60 * 1000));
            let sev = 'orange';
            if (days < 0) sev = 'overdue';
            else if (days <= 15) sev = 'red';
            alerts.push({
                type: sev === 'overdue' ? 'overdue' : 'deadline',
                severity: sev,
                icon: EXEC_ICONS.clock,
                label: `${_esc(a.objet || '')} - ${_esc(a.prestataire_nom || '')}`,
                date: a.date_debut,
                days
            });
        });
    });

    // 3. Constatations with upcoming due dates
    const constatations = EXEC_STATE.data.constatations || [];
    constatations.forEach(c => {
        if (c.statut === 'soldee') return;
        const dDue = c.date_due ? new Date(c.date_due) : null;
        if (dDue && dDue >= now && dDue <= in30) {
            const days = Math.ceil((+dDue - +now) / (24 * 60 * 60 * 1000));
            alerts.push({ type: 'deadline', icon: EXEC_ICONS.clock, label: `FNC ${_esc(c.reference || '')}: ${_esc(c.description || c.titre || '').substring(0, 50)}`, date: c.date_due, days });
        }
        // Overdue constatations
        if (dDue && dDue < now) {
            const daysLate = Math.ceil((+now - +dDue) / (24 * 60 * 60 * 1000));
            alerts.push({ type: 'overdue', icon: EXEC_ICONS.x, label: `FNC ${_esc(c.reference || '')} - ${te('echeance')} ${te('date_due')}: ${daysLate}j`, date: c.date_due, days: -daysLate });
        }
    });

    // 4. Étapes du circuit d'une constatation restées en attente au-delà du
    //    délai paramétré. L'échéance de solde (point 3) dit quand l'action
    //    corrective est due ; ceci dit quand le circuit lui-même s'enlise.
    _execAlertesEtapesConstatation(constatations, today0).forEach(a => alerts.push(a));

    // Sort: overdue first, then by days ascending
    alerts.sort((a, b) => (a.days || 999) - (b.days || 999));
    return alerts;
}

// Chaque statut de constatation attend un geste, à partir d'une date connue.
// La table ci-dessous nomme, pour chacun, le délai qui s'applique et la date
// dont il court : un statut absent de la table n'attend rien de chronométré.
const EXEC_CONSTA_ATTENTES: Record<string, Attente> = {
    direct_brouillon: { delai: 'soumission_constatation', depuis: c => c.date_ouverture, quoi: 'à soumettre' },
    direct_renvoye: { delai: 'correction_constatation', depuis: c => c.date_renvoi, quoi: 'à corriger' },
    direct_soumis: { delai: 'validation_constatation', depuis: c => c.date_soumission_pac, quoi: 'à valider' },
    direct_valide: { delai: 'transmission_constatation', depuis: c => c.date_validation_pac, quoi: 'à transmettre' },
    ouvert: { delai: 'soumission_pac', depuis: c => c.date_transmission, quoi: 'PAC attendu' },
    ouverte: { delai: 'soumission_pac', depuis: c => c.date_transmission, quoi: 'PAC attendu' },
    pac_soumis: { delai: 'acceptation_pac', depuis: c => c.date_soumission_pac, quoi: 'PAC à examiner' },
    pac_rejetee: { delai: 'correction_pac', depuis: c => c.date_rejet_pac, quoi: 'PAC à reprendre' },
    pac_valide: { delai: 'verification_cloture', depuis: c => c.date_due_cloture || c.date_due, quoi: 'à vérifier et clôturer' },
};

export function _execAlertesEtapesConstatation(constatations: ConstaApp[], jour: Date): AlerteApp[] {
    const D = (window.EXEC_ETATS && EXEC_ETATS.delais) || null;
    if (!D) return [];
    const alertes: AlerteApp[] = [];
    constatations.forEach(c => {
        const attente = EXEC_CONSTA_ATTENTES[String(c.statut || '')];
        if (!attente) return;
        const depart = attente.depuis(c);
        if (!depart) return;
        const limite = new Date(String(depart).substring(0, 10));
        if (isNaN(limite.getTime())) return;
        limite.setDate(limite.getDate() + (D[attente.delai] || 0));
        limite.setHours(0, 0, 0, 0);
        const jours = Math.round((+limite - +jour) / 86400000);
        // Seules les étapes déjà en retard sont remontées : la cloche signale
        // ce qui bloque, pas tout ce qui court encore.
        if (jours >= 0) return;
        alertes.push({
            type: 'overdue', severity: 'overdue', icon: EXEC_ICONS.alarm,
            // La référence porte déjà « FNC » : la répéter alourdit la ligne.
            label: `${_esc(c.reference || 'Constatation')} — ${attente.quoi} : ${Math.abs(jours)} j de retard`,
            date: requis('oasisJour')(limite), days: jours,
        });
    });
    return alertes;
}

export function execUpdateNotifBadge(): void {
    const alerts = _getNotifAlerts();
    const badge = document.getElementById('execNotifBadge');
    if (badge) {
        if (alerts.length > 0) {
            badge.textContent = alerts.length > 99 ? '99+' : String(alerts.length);
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }
}

export function execToggleNotifPanel(): void {
    const existing = document.getElementById('execNotifPanel');
    if (existing) { existing.remove(); return; }

    const alerts = _getNotifAlerts();
    const panel = document.createElement('div');
    panel.id = 'execNotifPanel';
    panel.className = 'exec-notif-panel';
    panel.innerHTML = `
        <div class="exec-notif-panel-header">
            <strong>${EXEC_ICONS.bell} Notifications (${alerts.length})</strong>
            <button class="btn-icon-reset" onclick="document.getElementById('execNotifPanel')?.remove()" style="border:none;background:none;cursor:pointer;" aria-label="${te("close")}" title="${te("close")}">${EXEC_ICONS.close}</button>
        </div>
        <div class="exec-notif-panel-body">
            ${alerts.length === 0 ? `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);">${te('no_data')}</div>` :
            alerts.map(a => {
                const sev = a.severity || '';
                const col = sev === 'overdue' ? '#b91c1c' : (sev === 'red' ? '#dc2626' : (sev === 'orange' ? '#ea580c' : ''));
                const wgt = sev === 'overdue' ? '700' : '';
                const labelStyle = col ? `color:${col};${wgt ? `font-weight:${wgt};` : ''}` : '';
                return `
                <div class="exec-notif-item ${a.type}">
                    <div class="exec-notif-item-icon"${col ? ` style="color:${col};"` : ''}>${a.icon}</div>
                    <div class="exec-notif-item-content">
                        <div class="exec-notif-item-label" style="${labelStyle}">${a.label}</div>
                        <div class="exec-notif-item-meta">
                            ${a.days !== undefined ? (a.days < 0 ? `<span style="color:#b91c1c;font-weight:700;">${Math.abs(a.days)}j en retard</span>` : `<span>J-${a.days}</span>`) : ''}
                            ${a.date ? `<span>${_formatDate(a.date)}</span>` : ''}
                        </div>
                    </div>
                </div>`;}).join('')}
        </div>`;

    // Position below the bell
    const bell = document.querySelector('.exec-notif-bell');
    if (bell) {
        const rect = bell.getBoundingClientRect();
        panel.style.top = (rect.bottom + 4) + 'px';
        panel.style.right = (window.innerWidth - rect.right) + 'px';
    }
    document.body.appendChild(panel);

    // Close on outside click
    setTimeout(() => {
        const handler = (e: MouseEvent) => {
            if (!panel.contains(e.target as Node) && !(e.target as Element).closest('.exec-notif-bell')) {
                panel.remove();
                document.removeEventListener('click', handler);
            }
        };
        document.addEventListener('click', handler);
    }, 100);
}
