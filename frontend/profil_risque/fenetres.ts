// OASIS — « Profils de Risque » (PR) : la fenêtre modale, le volet latéral et
// les sections dépliables de l'écran (ADR-003, 5.c — n° 5.f.136).
//
// Une partie de `pr-shell.js`, convertie à la lettre : le balisage est rendu
// caractère pour caractère. La fenêtre et la page se passent la position de
// défilement et les sections ouvertes par trois propriétés de `window`, que
// ce fichier déclare — il est le seul à les écrire avec la coquille.
import { t } from './partage';

declare global {
  interface Window {
    /** La position de défilement au moment où la fenêtre s'ouvre. */
    _modalScrollY?: number;
    /** La position à rendre au prochain rendu de la page, la fenêtre refermée. */
    _pendingScrollY?: number | undefined;
    /** Les sections ouvertes à rouvrir au prochain rendu de la page. */
    _pendingExpandedAccs?: string[] | undefined;
  }
}

// ── Modal helper ──
export function showModal(title: string, bodyHtml: string, footerHtml = '', size = ''): void {
    const ICONS = window.ICONS;
    const existing = document.getElementById('appModal');
    if (existing) existing.remove();
    // Preserve current scroll position so it can be restored when the modal closes.
    // (Stored as both a window property AND a pending-restore flag picked up by renderPage.)
    window._modalScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const div = document.createElement('div');
    div.id = 'appModal';
    div.className = 'modal-overlay';
    const resizable = size === 'modal-xl' ? 'style="resize:horizontal;overflow:auto;min-width:400px;max-width:95vw;"' : '';
    div.innerHTML = `<div class="modal ${size}" ${resizable}>
        <div class="modal-header"><h3>${title}</h3><button class="btn-icon" onclick="closeModal()" aria-label="${t("close")}" title="${t("close")}">${ICONS['close']}</button></div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>`;
    document.body.appendChild(div);
    div.addEventListener('click', (e) => { if (e.target === div) closeModal(); });
    // Auto-grow any textarea marked with the .auto-grow class as the user types.
    setTimeout(() => {
        div.querySelectorAll<HTMLTextAreaElement>('textarea.auto-grow').forEach(ta => {
            const grow = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; };
            ta.addEventListener('input', grow);
            grow();
        });
    }, 0);
}

export function closeModal(): void {
    const m = document.getElementById('appModal');
    if (m) m.remove();
    // Capture which accordions are currently expanded so renderPage() can restore
    // them after rebuilding the DOM (preserves the user's view of the page).
    const expanded: string[] = [];
    document.querySelectorAll('.accordion-body.expanded').forEach(b => {
        const id = b.id || '';
        if (id.startsWith('acc-body-')) expanded.push(id.slice('acc-body-'.length));
    });
    if (expanded.length) window._pendingExpandedAccs = expanded;
    // Mark a pending scroll restore. renderPage() (called after the modal closes
    // by saveEntity / deleteEntity) will pick it up and restore the position.
    if (typeof window._modalScrollY === 'number') {
        const targetY = window._modalScrollY;
        window._pendingScrollY = targetY;
        const restore = () => {
            window.scrollTo(0, targetY);
            document.documentElement.scrollTop = targetY;
            document.body.scrollTop = targetY;
        };
        restore();
        requestAnimationFrame(restore);
        setTimeout(restore, 0);
        setTimeout(restore, 50);
    }
}

// ── Slicer (right drawer) helpers ──
export function openSlicer(title: string, bodyHtml: string, footerHtml = '', opts: { drawer?: boolean; retour?: boolean } = {}): void {
    const ICONS = window.ICONS;
    // Le volet se reconstruit à chaque rendu : changement d'onglet,
    // enregistrement, décision du circuit. Rejouer le glissement à chacun
    // faisait sortir le panneau pour le faire aussitôt revenir — l'écran
    // tressautait à la moindre action. Le glissement n'appartient qu'à la
    // première ouverture ; un volet déjà présent est remplacé en place.
    const ouvert = document.getElementById('prSlicer');
    if (ouvert) {
        ouvert.remove();
        document.getElementById('prSlicerOverlay')?.remove();
    } else {
        closeSlicer();
    }
    const overlay = document.createElement('div');
    overlay.id = 'prSlicerOverlay';
    overlay.className = 'pr-slicer-overlay';
    overlay.addEventListener('click', closeSlicer);

    const slicer = document.createElement('div');
    slicer.id = 'prSlicer';
    slicer.className = 'pr-slicer' + (opts.drawer ? ' pr-slicer-drawer' : '');
    // `opts.retour` : un panneau assez vaste pour qu'on y perde le fil — le
    // formulaire d'évaluation en est un — porte son retour en tête de bandeau,
    // avant le titre. La croix reste à droite : elle ferme, elle ne revient pas.
    const retour = opts.retour
        ? `<button class="pr-slicer-back" onclick="closeSlicer()">${ICONS['back']}<span>${t('back')}</span></button>`
        : '';
    slicer.innerHTML = `
        <div class="pr-slicer-header">
            <div class="pr-slicer-titre">${retour}<h3>${title}</h3></div>
            <button class="pr-slicer-close" onclick="closeSlicer()">${ICONS['close']}</button>
        </div>
        <div class="pr-slicer-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="pr-slicer-footer">${footerHtml}</div>` : ''}`;

    // Remplacement : le panneau est posé déjà ouvert. Une transition ne part
    // pas du premier rendu d'un élément, rien ne glisse donc.
    if (ouvert) {
        overlay.classList.add('open');
        slicer.classList.add('open');
    }
    document.body.appendChild(overlay);
    document.body.appendChild(slicer);
    // Première ouverture : le volet entre par la droite.
    if (!ouvert) {
        requestAnimationFrame(() => {
            overlay.classList.add('open');
            slicer.classList.add('open');
        });
    }
    // Activate auto-grow on any textarea marked .auto-grow inside the slicer.
    setTimeout(() => {
        slicer.querySelectorAll<HTMLTextAreaElement>('textarea.auto-grow').forEach(ta => {
            const grow = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; };
            ta.addEventListener('input', grow);
            grow();
        });
    }, 0);
}

export function closeSlicer(): void {
    const overlay = document.getElementById('prSlicerOverlay');
    const slicer = document.getElementById('prSlicer');
    if (slicer) {
        slicer.classList.remove('open');
        if (overlay) overlay.classList.remove('open');
        setTimeout(() => { slicer.remove(); overlay?.remove(); }, 350);
    }
}

// ── Accordion helpers ──
export function toggleAccordion(id: string): void {
    const header = document.querySelector(`[data-acc-id="${id}"]`);
    const body = document.getElementById(`acc-body-${id}`);
    if (body) {
        body.classList.toggle('expanded');
        if (header) header.classList.toggle('expanded');
        // Also toggle the chevron button that triggered this
        const btn = document.querySelector(`[onclick*="toggleAccordion('${id}')"]`);
        if (btn) btn.classList.toggle('expanded');
    }
}

export function expandCollapseAll(containerId: string, expand: boolean): void {
    const container = containerId ? document.getElementById(containerId) : document.querySelector('.page-content, main');
    if (!container) return;
    container.querySelectorAll('.accordion-header').forEach(h => {
        if (expand) h.classList.add('expanded'); else h.classList.remove('expanded');
    });
    container.querySelectorAll('.accordion-body').forEach(b => {
        if (expand) b.classList.add('expanded'); else b.classList.remove('expanded');
    });
    // Also toggle chevron buttons
    container.querySelectorAll('[onclick*="toggleAccordion"]').forEach(btn => {
        if (expand) btn.classList.add('expanded'); else btn.classList.remove('expanded');
    });
}
