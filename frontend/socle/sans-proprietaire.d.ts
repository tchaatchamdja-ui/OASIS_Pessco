// OASIS — Ce qu'**aucun module ne définit**.
//
// ADR-003, suite 5.b. Le socle passe en TypeScript un fichier à la fois, et la
// règle est qu'un module **déclare ce qu'il définit** : `toast.ts` déclare
// `window.oasisToast`, `messages-serveur.ts` ses six tables. Une seule
// déclaration par nom, portée par celui qui l'implémente.
//
// Deux sortes de noms échappent à cette règle, et ils vivent ici — **ici
// seulement**, et non éparpillés dans les modules qui les lisent, où ils
// divergeaient. C'est ainsi que `window.oasisToast` s'était retrouvé déclaré
// deux fois avec deux signatures différentes, et `window.APP_STATE` avec une
// forme incomplète : `{ lang }` chez l'un, alors que l'autre y écrit
// `sidebarCollapsed`.
//
//   · ce que publie un fichier du socle **encore en JavaScript**. Cette part
//     rétrécit à chaque conversion et disparaîtra avec la dernière ;
//   · ce que pose une **page**, dans un script en ligne, et que **plusieurs**
//     modules lisent. Celle-là restera : aucun module ne la définit.
//
// Un nom que pose une page et qu'un **seul** module lit se déclare chez ce
// lecteur — c'est le cas des `OASIS_MODULE_*` dans `chrome.ts`. Ici, on ne met
// que ce qui est partagé, pour que la forme ne puisse pas diverger.
//
// Ce qu'il déclare est vérifié : la suite `frontend` ouvre chaque page qui charge
// un sas et contrôle que ce que son graphe lit du monde y existe vraiment.

declare global {
  /**
   * L'état du shell d'un module, `window.APP_STATE` : sa part **partagée**. Une
   * interface, non un type littéral, pour qu'un écran en cohabitation y ajoute
   * ce que ses fichiers convertis lisent — PR y ajoute `instances`
   * (`profil_risque/restant.d.ts`, ADR-003 n° 5.f.129) — sans redéclarer ce
   * nom-ci.
   */
  interface EtatShellModule { lang?: string; sidebarCollapsed?: boolean }

  interface Window {
    // `oasisSessionPerdue` a quitté ce fichier le 6 octobre 2026 :
    // `socle/requete.ts` le définit désormais, et le déclare donc lui-même.
    // La part « fichiers encore en JavaScript » de cette dette est close.

    // ── Posés par une page, lus par plusieurs modules ──

    /**
     * L'état du shell d'un module : la langue retenue et son volet latéral.
     *
     * `socle/utils.ts` en lit la langue pour le format des dates, `socle/chrome.ts`
     * y écrit `sidebarCollapsed`. Le premier le déclarait `{ lang?: string }` —
     * incomplet, et le second ne compilait donc pas.
     */
    APP_STATE?: EtatShellModule;

    /**
     * L'état partagé posé par le portail en mode hébergé : la langue retenue,
     * et, pour PLAN, le compte, le thème et les référentiels déjà chargés
     * (`planification/coquille.ts`).
     */
    PESSCO?: {
      // SURV les rend par des accesseurs branchés sur son état, qui peuvent
      // rendre `undefined` (`execution/adaptateurs.ts`, n° 5.f.174).
      lang?: string | undefined;
      user?: unknown;
      theme?: string | undefined;
      sharedData?: Partial<Record<'domaines' | 'secteurs' | 'sousActivites' | 'prestataires' | 'aac' | 'themesSupervision' | 'exigences', unknown>>;
      /** La barre du portail, repliée par la saisie des checklists de SURV et rendue à sa fermeture (n° 5.f.162). */
      portalSidebarCollapsed?: boolean;
    };
    /**
     * Les libellés partagés du portail, que `pt()` de PLAN et `et()` de SURV
     * (`execution/traductions.ts`) cherchent. **Aucun fichier du dépôt ne les définit** — mesuré le
     * 14 novembre 2026 : la lecture rend toujours la clé. Déclarés ici, avec
     * les autres noms sans propriétaire, plutôt que par un transtypage qui
     * aurait tu la question (ADR-003, n° 5.f.101).
     */
    /**
     * Une annonce que les notifications de SURV appellent **sous garde**
     * `typeof … === 'function'`. **Aucun fichier du dépôt ne la définit** —
     * mesuré le 27 novembre 2026 : les quatre gardes ne s'ouvrent pas
     * (n° 5.f.163).
     */
    showNotification?: (message: string, type?: string) => void;
    PORTAL_TRANSLATIONS?: Record<string, Record<string, string | undefined> | undefined>;
  }
}

export {};
