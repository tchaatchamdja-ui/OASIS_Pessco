// OASIS — « Exécution de la Surveillance » (SURV) : le volet latéral, son
// fondu, sa provenance et son rejeu, et l'annonce du module (ADR-003, 5.c —
// n° 5.f.172).
//
// L'indentation est celle d'`exec-app.js` : les gabarits sur plusieurs lignes
// portent leurs blancs dans le HTML qu'ils rendent.
//
// Le processus d'une activité **remplace** sur `window` les quatre fonctions
// du volet, et garde celles-ci pour les rappeler : un appel de l'une à l'autre
// se lit donc sur `window` au moment de l'appel, comme l'ancien les lisait par
// leur nom nu.
import { EXEC_ICONS, EXEC_STATE } from './app-etat';
import { fermerVolet, ouvrirVolet, requis } from './partage';

// ══════════════════════════════════════
//  SLIDER SYSTEM (offcanvas from right)
// ══════════════════════════════════════

export function _execFadeSliderContent(title: string, bodyHtml: string, footerHtml: string, size?: string): void {
    const slider = document.getElementById('execSlider');
    if (!slider) { ouvrirVolet(title, bodyHtml, footerHtml, size); return; }
    // Update size class in one pass
    slider.className = `exec-slider slider-${size || 'lg'} open`;
    // Batch DOM writes in one rAF to minimise reflows
    requestAnimationFrame(() => {
        const header = slider.querySelector('.exec-slider-header h3');
        const body   = slider.querySelector<HTMLElement>('.exec-slider-body');
        const footer = slider.querySelector('.exec-slider-footer');
        if (header) header.innerHTML = title;
        if (body) {
            body.innerHTML = bodyHtml;
            body.style.animation = 'none';
            body.offsetHeight; // single forced reflow for animation restart
            body.style.animation = 'execFadeIn 0.3s ease';
        }
        if (footer) {
            footer.innerHTML = footerHtml || '';
        } else if (footerHtml) {
            const fd = document.createElement('div');
            fd.className = 'exec-slider-footer';
            fd.innerHTML = footerHtml;
            slider.appendChild(fd);
        }
    });
}

export function _execToast(message: unknown, type?: string): unknown {
    if (typeof window.oasisToast !== 'function') { console.warn('[toast]', type, message); return null; }
    return window.oasisToast(message, type);
}

export function execShowSlider(title: string, bodyHtml: string, footerHtml: string, size?: string): void {
    size = size || 'lg';
    fermerVolet(true);
    const sizeClass = `slider-${size}`;

    const overlay = document.createElement('div');
    overlay.className = 'exec-slider-overlay';
    overlay.id = 'execSliderOverlay';
    overlay.onclick = () => requis('execCloseSlider')();
    document.body.appendChild(overlay);

    const slider = document.createElement('div');
    slider.className = `exec-slider ${sizeClass}`;
    slider.id = 'execSlider';
    slider.innerHTML = `
        <div class="exec-slider-header">
            <h3>${title}</h3>
            <button class="exec-slider-close" onclick="execCloseSlider()">${EXEC_ICONS.close}</button>
        </div>
        <div class="exec-slider-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="exec-slider-footer">${footerHtml}</div>` : ''}
    `;
    document.body.appendChild(slider);

    EXEC_STATE.sliderOpen = true;
    requestAnimationFrame(() => {
        overlay.classList.add('open');
        slider.classList.add('open');
    });
}

// ── Provenance et rejeu du volet ─────────────────────────────────────
// Deux besoins voisins : savoir d'où un formulaire a été ouvert, pour que son
// bouton Retour y ramène ; et savoir le rejouer tel quel, pour qu'un
// changement de langue ne le fasse pas disparaître.
//   `_retourEnAttente` est posé par l'appelant juste avant l'ouverture, puis
//   consommé par le formulaire qui s'ouvre — sinon un retour resterait armé
//   d'une ouverture à l'autre.
export function execArmerRetour(rejouerAppelant: unknown): void {
    EXEC_STATE._retourEnAttente = rejouerAppelant || null;
}

// Consommation côté formulaire. `cle` identifie ce qui est affiché : le
// formulaire se rappelant lui-même à chaque étape, la provenance ne doit
// survivre que tant qu'on reste sur le même objet.
export function execPrendreRetour(cle: unknown): void {
    const attendu = EXEC_STATE._retourEnAttente;
    EXEC_STATE._retourEnAttente = null;
    if (attendu) EXEC_STATE.retourVolet = attendu;
    else if (EXEC_STATE._retourCle !== cle) EXEC_STATE.retourVolet = null;
    EXEC_STATE._retourCle = cle;
}

export const execRetourVolet = function (): void {
    const retour = EXEC_STATE.retourVolet;
    EXEC_STATE.retourVolet = null;
    EXEC_STATE._retourCle = null;
    fermerVolet();
    if (typeof retour === 'function') setTimeout(retour as () => void, 80);
};

export function execCloseSlider(immediate?: boolean): void {
    EXEC_STATE.voletRejouer = null;
    document.getElementById('execPacTiroir')?.remove();
    document.getElementById('execFncTiroir')?.remove();
    const overlay = document.getElementById('execSliderOverlay');
    const slider = document.getElementById('execSlider');
    if (overlay) {
        overlay.classList.remove('open');
        if (immediate) overlay.remove();
        else setTimeout(() => overlay.remove(), 350);
    }
    if (slider) {
        slider.classList.remove('open');
        if (immediate) slider.remove();
        else setTimeout(() => slider.remove(), 350);
    }
    EXEC_STATE.sliderOpen = false;
}

export function execSwitchSlider(title: string, bodyHtml: string, footerHtml: string, size?: string): void {
    const slider = document.getElementById('execSlider');
    if (slider) {
        // Remove old slider immediately to avoid id collision, then create new one
        slider.remove();
        const newSlider = document.createElement('div');
        newSlider.className = `exec-slider slider-${size || 'lg'}`;
        newSlider.id = 'execSlider';
        newSlider.innerHTML = `
            <div class="exec-slider-header">
                <h3>${title}</h3>
                <button class="exec-slider-close" onclick="execCloseSlider()">${EXEC_ICONS.close}</button>
            </div>
            <div class="exec-slider-body">${bodyHtml}</div>
            ${footerHtml ? `<div class="exec-slider-footer">${footerHtml}</div>` : ''}
        `;
        document.body.appendChild(newSlider);
        requestAnimationFrame(() => newSlider.classList.add('open'));
    } else {
        ouvrirVolet(title, bodyHtml, footerHtml, size);
    }
}
