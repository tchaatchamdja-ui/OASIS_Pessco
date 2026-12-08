// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : la coquille : le tri des colonnes, la barre
// latérale, la navigation, le rendu de la page, le défilement, le thème et la langue (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import type { EntreeNav } from './etat';
import {
  appliquerTheme, nomTheme, peutGererComptes, poserLangue, rampChargerContacts, rampChargerDepots,
  rampRenderCommunication, rampRenderContacts, rampRenderDepot, rampRenderMesUtilisateurs,
  rampRenderParametres, rampRenderPoi, requis, rt, themes,
} from './partage';
import {
  rampRenderApercu,
} from './apercu';
import {
  rampRenderEtats, rampRenderPageEcarts,
} from './app-ecarts';
import {
  RAMP_STATE,
} from './app-etat';
import {
  _rAttr, _rEsc, RAMP_ICONS, RAMP_NAV, RAMP_NAV_PRESTATAIRE, rampPeutImporter, rampRole,
  rampVuePrestataire,
} from './app-socle';
import {
  rampRenderDashboard,
} from './app-tableau';

// ══════════════════════════════════════
//  Tri des colonnes
// ══════════════════════════════════════
// RAMP triait chaque tableau au clic sur l'entête. Le tri est mémorisé par
// écran pour survivre au redessin.

export function rampTrier(ecran: string, cle: string): void {
  const t = RAMP_STATE.tri[ecran];
  RAMP_STATE.tri[ecran] = (t && t.cle === cle && t.sens === 'asc')
    ? { cle, sens: 'desc' }
    : { cle, sens: 'asc' };
  rampRenderPage();
}

export function rampAppliquerTri<T>(liste: T[], ecran: string, valeurDe: (o: T, k: string) => unknown): T[] {
  const t = RAMP_STATE.tri[ecran];
  if (!t) return liste;
  const signe = t.sens === 'asc' ? 1 : -1;
  return liste.slice().sort((a, b) => {
    const va = valeurDe(a, t.cle);
    const vb = valeurDe(b, t.cle);
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * signe;
    return String(va == null ? '' : va).localeCompare(String(vb == null ? '' : vb), 'fr', { numeric: true }) * signe;
  });
}

export function rampTh(ecran: string, cle: string, libelle: string, style?: string): string {
  const t = RAMP_STATE.tri[ecran];
  const actif = t && t.cle === cle;
  const fleche = actif ? (t.sens === 'asc' ? '▲' : '▼') : '↕';
  // L'intitulé est porté par son propre élément : trop long pour la colonne,
  // il s'abrège d'un point de suite au lieu de rejeter la flèche de tri à la
  // ligne suivante.
  return `<th class="triable" ${style ? `style="${style}"` : ''} onclick="rampTrier('${ecran}','${cle}')">`
    + `<span class="ramp-th-texte">${_rEsc(libelle)}</span> <span class="ramp-tri ${actif ? 'actif' : ''}">${fleche}</span></th>`;
}

// ══════════════════════════════════════
//  Coquille
// ══════════════════════════════════════

export function rampRenderApp(): void {
  const S = RAMP_STATE;
  document.body.classList.toggle('app-sidebar-collapsed', !!S.sidebarCollapsed);
  const u = S.user || {};
  const initiales = ((u.prenom || u.nom || 'U')[0] + ((u.nom || '')[1] || '')).toUpperCase();

  // Le traitement des fiches n'a plus d'entrée propre : il se rattache aux
  // inspections, dont il est la suite.
  const pageMenu = S.currentPage === 'inspection' ? 'etats' : S.currentPage;
  const nav = Object.entries(RAMP_NAV).map(([cle, cfg]) => {
    if (cfg.reserve === 'contribuer' && !rampPeutImporter()) return '';
    if (rampVuePrestataire() && !RAMP_NAV_PRESTATAIRE.includes(cle)) return '';
    // Écrans propres à la vue Prestataire, et soumis à un droit confié.
    if (cfg.prestataire && !(peutGererComptes())) return '';
    if (cfg.aac && rampVuePrestataire()) return '';
    const label = rt(cfg.cle);
    return `<button class="nav-btn ${pageMenu === cle ? 'active' : ''}" data-page="${cle}"
                onclick="rampNavigateTo('${cle}')" title="${_rAttr(label)}">
            ${RAMP_ICONS[cfg.icon] || ''} <span>${_rEsc(label)}</span>
        </button>`;
  }).join('');

  const titrePage = RAMP_NAV[S.currentPage] ? rt((RAMP_NAV[S.currentPage] as EntreeNav).cle) : '';
  const titre = titrePage ? `RAMP Inspections / ${titrePage}` : 'RAMP Inspections';
  // `.sidebar-header` est rendu **vide**, et c'est le contrat du socle : il en
  // remplit le contenu de la marque OASIS (`module-chrome.js`), et son
  // observateur le refait à chaque rendu de cet écran. Un bouton « Retour au
  // portail » a vécu là sans qu'on puisse le cliquer une seule fois — retiré le
  // 14 octobre 2026 (ADR-003, 5.e.8). Le retour, c'est le bouton que le socle
  // met à la place de « Déconnexion », plus bas.

  (document.getElementById('app') as HTMLElement).innerHTML = `
    <div class="app-layout ramp-module ${S.sidebarCollapsed ? 'sidebar-collapsed' : ''}">
        <aside class="app-sidebar ${S.sidebarCollapsed ? 'collapsed' : ''}">
            <div class="sidebar-header">
            </div>
            <nav class="sidebar-nav">${nav}</nav>
            <div class="sidebar-footer">
                <div class="theme-selector sidebar-theme-selector">
                    ${themes().map((th) =>
                        `<div class="theme-dot ${S.theme === th ? 'active' : ''}" data-theme="${th}"
                              onclick="rampSetTheme('${th}')" title="${nomTheme(th)}"></div>`).join('')}
                </div>
                <div class="lang-selector sidebar-lang-selector">
                    ${['FR', 'EN', 'PT'].map((l) =>
                        `<button class="lang-btn ${S.lang === l.toLowerCase() ? 'active' : ''}"
                                 onclick="rampSetLang('${l.toLowerCase()}')">${l}</button>`).join('')}
                </div>
            </div>
            <button class="sidebar-toggle" onclick="rampToggleSidebar()">
                ${S.sidebarCollapsed
                    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>'
                    : RAMP_ICONS.chevron}
            </button>
        </aside>
        <div class="sidebar-backdrop" onclick="rampToggleSidebar()"></div>
        <div class="app-content">
            <header class="app-header">
                <div class="header-left">
                    <button class="btn-icon mobile-menu-btn" onclick="rampToggleSidebar()" aria-label="${_rAttr(rt("ouvrir_menu"))}" title="${_rAttr(rt("ouvrir_menu"))}">${RAMP_ICONS.menu}</button>
                    <div class="header-module-title">
                        <span style="color:var(--ramp-accent);display:flex;">${RAMP_ICONS.plane}</span>
                        <span>${_rEsc(titre)}</span>
                    </div>
                </div>
                <div class="header-right">
                    <div class="user-info">
                        <div class="user-avatar">${_rEsc(initiales)}</div>
                        <span>${_rEsc(`${u.prenom || ''} ${u.nom || ''}`.trim())}</span>
                        <span class="role-badge">${_rEsc(rampRole())}</span>
                    </div>
                    <button class="btn-logout">${RAMP_ICONS.logout} Déconnexion</button>
                </div>
            </header>
            <main class="main-content" id="ramp-content"></main>
        </div>
    </div>
    <div class="ramp-slider-overlay" id="rampSliderOverlay" onclick="rampFermerSlider()"></div>
    <div class="ramp-slider" id="rampSlider"></div>
    <div id="rampModalRoot"></div>`;
}

export function rampNavigateTo(page: string): void {
  // Un écran fermé à la vue Prestataire ne s'ouvre pas non plus par un lien.
  if (rampVuePrestataire() && !RAMP_NAV_PRESTATAIRE.includes(page)) page = 'dashboard';
  if (page === 'utilisateurs'
    && !(peutGererComptes())) page = 'dashboard';
  RAMP_STATE.currentPage = page;
  RAMP_STATE.apercu = null;
  // Quitter le menu ferme la fiche ouverte en volet : on ne la retrouverait
  // pas sur un autre écran.
  RAMP_STATE.poiEnCours = null;
  // Changer de menu referme le volet : on ne rejoue que ce qu'on n'a pas quitté.
  RAMP_STATE.voletRejouer = null;
  rampRenderApp();
  rampRenderPage();
  document.querySelector('.app-content')?.scrollTo(0, 0);
  parent.postMessage({ type: 'ramp:page', page }, window.location.origin);
}

// Déplier un bandeau redessine la page : sans précaution, le contenu remplacé
// est plus court un instant, le navigateur ramène le défilement à zéro et le
// bandeau qu'on vient d'ouvrir se retrouve hors de l'écran. On relève donc les
// positions avant, et on les rend après.
// Trois choses défilent : la colonne de contenu, le volet, et chaque tableau
// dans sa propre boîte — c'est ce dernier qui remontait, le tableau des items
// tenant deux mille pixels dans une fenêtre de quatre cents.
export const RAMP_ZONES_DEFILEMENT = ['.app-content', '.main-content', '.ramp-slider-body', '.ramp-table-wrap'];

export function rampMemoriserDefilement(): () => void {
  const avant = RAMP_ZONES_DEFILEMENT.map((sel): [string, number[]] =>
    [sel, [...document.querySelectorAll(sel)].map((z) => z.scrollTop)]);
  const page = window.scrollY;
  return () => {
    // Après le redessin, on retrouve les zones par leur sélecteur et leur
    // rang : les nœuds d'avant ont été remplacés. Le rendu n'est pas encore
    // mesuré au moment où l'on rend la position — d'où le second passage à
    // la trame suivante, quand la hauteur est connue.
    const rendre = () => {
      avant.forEach(([sel, hauteurs]) => {
        const zones = document.querySelectorAll(sel);
        hauteurs.forEach((haut, i) => { if (haut && zones[i]) zones[i].scrollTop = haut; });
      });
      if (page) window.scrollTo(0, page);
    };
    rendre();
    requestAnimationFrame(rendre);
  };
}

// Ce qui identifie l'écran affiché. Changer d'écran remet la vue en haut ;
// redessiner le même la laisse où elle est.
export const rampVueCourante = (): string => [RAMP_STATE.currentPage,
  RAMP_STATE.paramOnglet, RAMP_STATE.apercu ? 'apercu' : '',
  RAMP_STATE.poiEnCours ? `poi:${RAMP_STATE.poiEnCours.id || 'nouvelle'}:${RAMP_STATE.poiVue || ''}` : ''].join('|');

export function rampRenderPage(): void {
  const vueAvant = rampVueCourante();
  const rendreDefilement = rampMemoriserDefilement();
  // Un volet ouvert commande l'affichage : changer un filtre, un thème ou la
  // langue doit le redessiner, non le refermer. `rampRenderApp` reconstruit
  // `#app` — donc le volet — et c'est ici qu'on le rejoue.
  if (RAMP_STATE.voletRejouer) { RAMP_STATE.voletRejouer(); rendreDefilement(); return; }
  const el = document.getElementById('ramp-content');
  if (!el) return;
  if (RAMP_STATE.apercu) { el.innerHTML = rampRenderApercu(); rendreDefilement(); return; }
  let corps = '';
  try {
    corps = rampCorpsDeLaPage();
  } catch (err) {
    // Sans cela, une erreur de rendu laisse l'écran précédent affiché :
    // l'agent clique, rien ne change, et rien ne le dit.
    console.error('[RAMP] rendu de la page', RAMP_STATE.currentPage, err);
    corps = `<div class="ramp-card">
            <p class="ramp-erreur">Cet écran n'a pas pu s'afficher : ${_rEsc(err && (err as { message?: unknown }).message)}.</p>
            <p class="ramp-sous-titre">Rechargez la page (Ctrl+Maj+R) ; si le message revient,
            signalez-le avec le nom de l'écran.</p>
        </div>`;
  }
  el.innerHTML = corps;
  // Après la mise en page : la hauteur du contenu décide de ce qui défile,
  // et donc du calage du bandeau collant.
  requestAnimationFrame(() => { rampMesurerEntete(); rampMesurerPied(); });
  // Un autre écran commence en haut : sinon la fiche qu'on vient d'ouvrir
  // s'affiche à la hauteur où l'on avait laissé la liste, et paraît ne pas
  // s'être ouverte.
  if (rampVueCourante() === vueAvant) rendreDefilement();
  else rampRemonter();
  if (RAMP_STATE.currentPage === 'depot') rampChargerDepots();
  if (RAMP_STATE.currentPage === 'contacts') rampChargerContacts();
  // Les fiches d'inspection se chargent à l'arrivée sur leur menu.
  // Une fois demandées, les fiches ne se redemandent pas : sans ce garde-fou,
  // un module sans aucune fiche relancerait la requête à chaque redessin —
  // et chaque réponse provoque un redessin.
  if (RAMP_STATE.currentPage === 'inspection' && !RAMP_STATE.poi.demande
    && !RAMP_STATE.poiEnCours) {
    RAMP_STATE.poi.demande = true;
    setTimeout(requis('rampChargerPoi'), 0);
  }
}

// Le corps de l'écran courant. Isolé du reste pour que `rampRenderPage`
// puisse l'entourer d'un filet : une page qui échoue au rendu doit le dire.
export function rampCorpsDeLaPage(): string {
  switch (RAMP_STATE.currentPage) {
    case 'inspection': return rampRenderPoi();
    case 'etats': return rampRenderEtats();
    case 'ecarts': return rampRenderPageEcarts();
    case 'depot': return rampRenderDepot();
    case 'contacts': return rampRenderContacts();
    case 'parametres': return rampRenderParametres();
    case 'utilisateurs': return rampRenderMesUtilisateurs();
    case 'partages': return rampRenderCommunication();
    default: return rampRenderDashboard();
  }
}

// L'entête du module est collant : les bandeaux qui doivent rester visibles
// sous lui ont besoin de sa hauteur, que la barre de titre peut faire varier.
export function rampMesurerEntete(): void {
  const entete = document.querySelector('.ramp-module .app-header');
  const contenu = document.getElementById('ramp-content');
  if (!entete || !contenu) return;
  // Ce qui défile réellement : la colonne de contenu, ou la zone intérieure.
  // La zone de contenu défile parfois elle-même : on part d'elle, pas de son
  // parent, sans quoi on remonterait jusqu'au document et le calage serait
  // celui d'une page qui ne défile pas.
  let scroller: HTMLElement | null = contenu;
  while (scroller && scroller.scrollHeight - scroller.clientHeight <= 40
     && scroller !== document.body) {
    scroller = scroller.parentElement;
  }
  const haut = scroller ? scroller.getBoundingClientRect().top : 0;
  // L'écart entre le bas de l'entête et le haut de ce qui défile : nul quand
  // l'entête est au-dessus de la zone qui défile, égal à sa hauteur quand
  // elle glisse par-dessus. Le bandeau collant se cale là.
  const decalage = Math.max(0, Math.round(entete.getBoundingClientRect().bottom - haut));
  document.documentElement.style.setProperty('--ramp-entete-h', `${decalage}px`);
}

// La barre inférieure du socle est collante : la barre des États se pose
// juste au-dessus d'elle, sur sa hauteur réelle.
export function rampMesurerPied(): void {
  const pied = document.querySelector('.oasis-module-footer');
  const h = pied ? Math.round(pied.getBoundingClientRect().height) : 0;
  document.documentElement.style.setProperty('--ramp-pied-h', `${h}px`);
}

// Les hauteurs changent avec la largeur : on remesure au redimensionnement.
window.addEventListener('resize', () => requestAnimationFrame(() => {
  rampMesurerEntete(); rampMesurerPied();
}));

// Remet en haut la colonne de contenu et les tableaux qui défilent en propre.
export function rampRemonter(): void {
  RAMP_ZONES_DEFILEMENT.forEach((sel) => {
    document.querySelectorAll(sel).forEach((z) => { z.scrollTop = 0; });
  });
  window.scrollTo(0, 0);
}

export function rampToggleSidebar(): void {
  RAMP_STATE.sidebarCollapsed = !RAMP_STATE.sidebarCollapsed;
  localStorage.setItem('ramp_sidebar', String(RAMP_STATE.sidebarCollapsed));
  // Même traitement qu'un changement de langue : la coquille est reconstruite,
  // le volet ouvert reste ouvert et sans glissement — plier la barre de menu
  // n'est pas quitter l'écran.
  rampRafraichir();
}

// Une modale ouverte ne survit pas au redessin de la coquille : on la met de
// côté et on la repose ensuite, saisies comprises. Les valeurs tapées ne
// figurent pas dans le HTML tant qu'on ne les y inscrit pas — d'où le report
// des `value`, `checked` et `selected` avant la copie.
export function rampConserverModale(): () => void {
  const racine = document.getElementById('rampModalRoot');
  if (!racine || !racine.innerHTML.trim()) return () => {};
  racine.querySelectorAll<HTMLElement>('input, textarea, select').forEach((champ) => {
    if ((champ as HTMLInputElement).type === 'checkbox' || (champ as HTMLInputElement).type === 'radio') {
      if ((champ as HTMLInputElement).checked) champ.setAttribute('checked', 'checked');
      else champ.removeAttribute('checked');
      return;
    }
    if (champ.tagName === 'SELECT') {
      [...(champ as HTMLSelectElement).options].forEach((o) => {
        if (o.selected) o.setAttribute('selected', 'selected');
        else o.removeAttribute('selected');
      });
      return;
    }
    if (champ.tagName === 'TEXTAREA') { champ.textContent = (champ as HTMLTextAreaElement).value; return; }
    champ.setAttribute('value', (champ as HTMLInputElement).value);
  });
  const html = racine.innerHTML;
  return () => {
    const cible = document.getElementById('rampModalRoot');
    if (cible && !cible.innerHTML.trim()) cible.innerHTML = html;
  };
}

// Saisies en cours dans le volet ou la modale. Le volet est rejoué dans la
// nouvelle langue : son HTML est reconstruit, mais les champs portent les mêmes
// identifiants — on y repose donc ce qui était tapé.
export function rampSaisiesEnCours(): () => void {
  const champs = [...document.querySelectorAll<HTMLInputElement>('#rampSlider [id], #rampModalRoot [id]')]
    .filter((el) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
  const etat = champs.map((el) => ({ id: el.id, type: el.type, valeur: el.value, coche: el.checked }));
  const actif = document.activeElement && document.activeElement.id;
  return () => {
    etat.forEach(({ id, type, valeur, coche }) => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (!el) return;
      if (type === 'checkbox' || type === 'radio') el.checked = coche;
      else el.value = valeur;
    });
    // Le curseur revient dans le champ que l'on était en train de remplir.
    if (actif) document.getElementById(actif)?.focus();
  };
}

// Changer de langue ne quitte pas l'écran en cours : on garde le volet ouvert
// (rejoué par `rampRenderPage`), la modale, les saisies et le défilement.
export function rampRafraichir(): void {
  const rendreDefilement = rampMemoriserDefilement();
  const rendreModale = rampConserverModale();
  const rendreSaisies = rampSaisiesEnCours();
  rampRenderApp();
  // Le volet était déjà ouvert : il est reconstruit puis rouvert dans la même
  // trame, et le navigateur en rejouerait le glissement. Ici rien n'entre —
  // le contenu change de langue, sur place.
  const sansGlissement = ['rampSlider', 'rampSliderOverlay']
    .map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
  sansGlissement.forEach((el) => el.classList.add('ramp-sans-transition'));
  rampRenderPage();
  rendreModale();
  rendreSaisies();
  rendreDefilement();
  // Une fois la trame peinte, le volet retrouve ses transitions : la
  // fermeture, elle, doit continuer de glisser.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ['rampSlider', 'rampSliderOverlay'].forEach((id) =>
      document.getElementById(id)?.classList.remove('ramp-sans-transition'));
  }));
}

// Le thème ne tient qu'à des variables CSS : rien à redessiner, seule la
// pastille active change.
export function rampSetTheme(theme: string): void {
  RAMP_STATE.theme = theme;
  appliquerTheme(theme);
}

// La langue, elle, change les textes : le redessin est nécessaire, mais il ne
// doit rien fermer.
export function rampSetLang(lang: string): void {
  RAMP_STATE.lang = lang;
  localStorage.setItem('pr_lang', lang);
  // L'attribut `lang` de la page suit : un lecteur d'écran prononce alors
  // l'écran dans la langue où il est écrit.
  poserLangue(lang);
  rampRafraichir();
}
