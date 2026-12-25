# js-calendar — plan cible maître

**Version de référence : 0.1.0 · document de conception évolutif.**

## 1. Vision et règles de conception

Créer un SDK universel de représentation du temps, d'agrégation de données
et de planification, pas une application SaaS. Le calendrier peut embarquer
tout ce qui possède une dimension temporelle, mais aucun module n'est
obligatoire pour l'intégrateur. Les métiers (gouvernance, ressources humaines,
médical, réservation, industrie, projet…) sont décrits par configuration,
pas codés en dur dans le moteur.

À terme :
- Cœur sans framework, distribution ESM et script classique, wrappers Vue,
  React et Web Components, fonctionnement multi-instance.
- Pas de backend, cloud ou télémétrie obligatoire ; CSS chargé explicitement,
  isolation des styles, HTML/DOM utilisable dans une application existante.
- Tout service est interchangeable ; contrats typés, callbacks et extensions.
- Données privées du SaaS distinctes des données publiques et de la
  personnalisation locale. Les droits effectifs viennent du serveur du SaaS.
- Ne pas recréer les capacités d'Octolo déjà disponibles. Types, thèmes,
  layouts, palettes, presets, modales et formulaires doivent être cohérents.
- Roadmap/Gantt/Kanban et cartes avancées sont des **plus**, à développer
  après la solidité calendaire. Les pickers et les permissions sont prioritaires.
- Aucune promesse de compatibilité illimitée : poser une matrice de
  navigateurs, contrats et tests. Pas de secret dans le frontend.

## 2. Découpage et dépendances

~~~text
               application hôte
         /       |      |       \
  Vanilla/ESM   Vue    React    Web Components
                    |
                core calendar
         ┌──────────┼────────────────┐
         │          │                │
      temporal  js-overlay     js-dynamic-form
         ↑          ↑                │
         │          │                │
         └─────── pickers ───────────┘ (intégration future dans form)
                    │
                  js-ui  (fondation visuelle)
                    ↑
               js-builder (démos seulement)
~~~

Le sens réel des dépendances doit rester acyclique :
- temporal : ni DOM, ni dépendance à un produit Octolo.
- pickers : temporal + js-ui + js-overlay, indépendant du calendrier complet.
- core : temporal, js-ui, js-overlay, js-dynamic-form dans la v0.1.0.
  Dans la cible, séparation du moteur headless et des intégrations optionnelles.
- dynamic-form peut importer pickers sans faire de cycle core → form → core.
- builder : utilise les produits et js-builder ; jamais dépendance runtime core.
- Vue/React/Web Component : pas de logique calendaire répliquée.

### Organisation cible des packages

Ne créer un fichier/dossier ou package que lorsqu'il a une responsabilité
réelle ; ne pas multiplier les abstractions vides.

~~~text
packages/
  temporal/
    src/
      dates/            date civile, instant, intervalles, conversion
      calendars/        registre des systèmes et adapters de calendrier
      timezone/         calculs DST, zones IANA, ambiguïtés
      recurrence/       RRULE, exceptions et expansion bornée
      business-time/    jours ouvrés, jours fériés, calendriers métier
  core/
    src/
      model/            modèles, schémas, permissions, normalisation
      state/            état, store, bus, historique, cache
      providers/        mémoire/REST/ICS/custom, interfaces
      filter/           dimensions, requêtes, facettes, groupes, profils
      services/         registre, cycle de vie, chargement, sync
      planning/         disponibilités, contraintes, collisions, dépendances
      ui/               layout, toolbar, search, filtres, accessibilité
      views/            grille, agenda, vue tableau, widgets
      integrations/     adapters Octolo et SaaS, slots/actions
      themes/           structure et thèmes
      index.ts          API exportée (contrats stables)
  pickers/
    src/
      date/ range/ time/ timezone/ recurrence/ availability/
      popover/          montage via js-overlay, ponts d'inputs
  providers/           optionnel quand le catalogue justifie un package séparé
  builder/
    src/               configuration, presets, générateurs de code
    presets/           démos autonomes
  web-component/ react/ vue/
examples/
tests/
docs/
~~~

## 3. Priorités, statuts et critères

- **F** : fonction présente en 0.1.0 (prototype, pas certification production).
- **P** : partielle ; seuil de production non atteint.
- **C** : cible à implémenter.
- P0 : fondations, P1 : calendrier complet, P2 : intégration et services,
  P3 : extensions métier/plus. Les phases sont des jalons, pas des dates.

Chaque exigence doit avoir une preuve : tests unitaires ou navigateur,
exemple documenté et vérification sur un SaaS de référence. Une modification
d'API est accompagnée d'une migration.

## 4. Catalogue des exigences

### A. Architecture, intégration et distribution

| ID | Besoin | État / priorité | Critère d'acceptation cible |
|---|---|---|---|
| A01 | Un seul cœur TypeScript, JS consommable | F / P0 | Tous les wrappers importent le cœur ; aucun moteur recopié |
| A02 | Vanilla classique et ESM | F / P0 | script local sans serveur ; import ESM dans bundler |
| A03 | Vue, React, Web Components | F / P0 | montage, props, événements, destruction, mises à jour contrôlées |
| A04 | Moteur headless autonome | P / P0 | temporal sans DOM ; noyau d'événements et filtres sans DOM/form/overlay |
| A05 | Modes standalone, embedded, readonly, interactive, linked | P / P1 | mêmes contrats et données ; aucune variable globale obligatoire |
| A06 | Multi-instance et isolation CSS | P / P0 | deux instances avec sources, thèmes et cache distincts, overlays inclus |
| A07 | Cycle de vie complet | P / P0 | start/destroy idempotents, nettoyage timer, listeners, fetch, widgets, focus |
| A08 | Modules activables, services injectables | P / P1 | registre, dépendances, activate/deactivate, disposer |
| A09 | API publique et event bus | P / P0 | API typée, hooks asynchrones, événements documentés, unsubscribe |
| A10 | CSS explicite, hébergement local | F / P0 | aucun CDN ni injection de CSS obligatoire |
| A11 | Publication npm, versions et bundles | P / P0 | CI, pack dry-run, déclarations, releases, provenance ; aucune publication automatique |
| A12 | Compatibilité CSP/SSR/WebView/iframe | C / P2 | matrice validée, fallback explicite ; configuration sans évaluation de code non fiable |
| A13 | Extensibilité widgets, slots, vues | P / P1 | contributeur tiers via registre sans modifier core |
| A14 | Composants isolés et état partagé | P / P1 | mini-calendrier, agenda, barre d'outils, filtres et pickers montables séparément |

### B. Temps et systèmes calendaires

| ID | Besoin | État / priorité | Critère |
|---|---|---|---|
| T01 | Date civile, instant, heure locale, événement all-day | F / P0 | stockage explicite, intervalles [début, fin), validations |
| T02 | Fuseaux IANA, DST et dates ambiguës | F / P0 | tests jours 23/25 h, choix de l'occurrence, rejet du gap |
| T03 | Grégorien et calendriers Intl | F / P0 | vraies limites de mois, année/leap month testés |
| T04 | Hégirien (variantes), chinois, hébreu, persan, éthiopien, copte, indien, japonais, bouddhiste, ROC | P / P1 | détection capacités Intl, mois/années/ères, variantes clairement distinguées |
| T05 | Julien, calendriers métiers, fiscal, semaines ISO | C / P1 | adapter CalendarSystem interchangeable, formats et conversions |
| T06 | Calendriers d'observation religieuse | C / P2 | provider autorisé, provenance, méthode/région/variantes ; pas de précision factice |
| T07 | Calendrier primaire et secondaires | P / P1 | un changement reconstruit la grille sans déplacer un événement ; multiples secondaires |
| T08 | Locale, chiffres, début de semaine, RTL | P / P0 | locales UI complètes, formats indépendants, ordre, direction, tests RTL |
| T09 | Navigation et périodes | P / P1 | jour/semaine/mois/année/semestre/trimestre/exercices, jump, zoom |
| T10 | Jours ouvrés/ouvrables/travaillés/fériés | C / P1 | règles pays, région, société, horaires et fermetures ; arithmétique relative |
| T11 | Cycles naturels et horaires spéciaux | C / P2 | saisons, soleil/lune, décalages ; données sourcées et configurables |

### C. Modèle événementiel et actions

| ID | Besoin | État / priorité | Critère |
|---|---|---|---|
| E01 | Événements simples et multijours | F / P0 | all-day, timed, chevauchement, début sans fin |
| E02 | Métadonnées/extensions libres | F / P0 | sourceId/id stable, champs SaaS conservés, normalisation validée |
| E03 | Récurrences | C / P1 | fréquence, RRULE/RDATE/EXDATE, exceptions, occurrence vs série, bornes |
| E04 | Événement sans date, date approximative, durée inconnue | C / P1 | backlog non daté séparé, incertitude explicite |
| E05 | Événement fractionné, parent/enfant, lié, alternatif | C / P1 | relations stables, règles de fusion et rendu |
| E06 | Statut, brouillon, confirmé, annulé, verrouillé | P / P1 | badges, filtres, comportement configurable |
| E07 | CRUD, duplication, édition en masse | P / P0 | création/édition/suppression mémoire ; autres opérations et erreurs normalisées |
| E08 | Drag/drop, resize et clavier | P / P1 | glisser à minute/jour, resize, annulation et alternatives clavier/tactiles |
| E09 | Historique, corbeille, undo/redo | C / P1 | transactions, restaurations, conflits et permissions |
| E10 | Permissions source/événement/action | F / P0 | refus prioritaire, impossible d'éditer un événement readonly depuis l'API |
| E11 | Permissions champ, rôles, propriétaires, statut | P / P1 | politique dynamique, délégation, masque des champs éditables |
| E12 | Validation métier asynchrone | P / P0 | avant création/modification/déplacement/suppression, motif et confirmation |
| E13 | Participation séparée de l'original | P / P1 | RSVP, présence, buffet, notes perso, rappel sans mutation de l'original |
| E14 | Pièces jointes, commentaires, votes, documents, visio | C / P2 | références au service SaaS, pas de stockage documentaire imposé |
| E15 | Invitations, participants obligatoires/facultatifs | C / P1 | RSVP, observateurs, procuration, disponibilité, liste d'attente configurable |
| E16 | Événements privés / occupé uniquement | C / P1 | données et affichage filtrés à la source, aucun champ confidentiel transmis |
| E17 | Modèles d'événements et champs personnalisés | C / P1 | schema/éditeur DForm, configuration par type, pas de métier en dur |

### D. Sources, pagination, cache et synchronisation

| ID | Besoin | État / priorité | Critère |
|---|---|---|---|
| D01 | Sources multiples simultanées | F / P0 | activation, couleurs, erreurs, identité composite indépendantes |
| D02 | Provider mémoire | F / P0 | CRUD, données copiées, source local readonly configurable via provider custom |
| D03 | REST lecture | F / P0 | mapping, paramètres, headers, fetch, plages jour/instant |
| D04 | Pagination page/offset/curseur/next | F / P0 | récupère toutes les pages de la plage, boucles et limites signalées |
| D05 | Plages par chevauchement et données anciennes | F / P0 | événement en cours visible même commencé avant la plage |
| D06 | Abort, concurrence, erreurs, déduplication | P / P0 | tests réponse obsolète, limite, clés source/id, statut indépendant |
| D07 | Cache local | P / P1 | cache mémoire borné, TTL ; couverture d'intervalles, préchargement, invalidation ciblée |
| D08 | Source distante writable | P / P1 | callbacks create/update/delete, contrat REST configurable avec ETag |
| D09 | Filtrage distant/hybride et facettes paginées | C / P1 | pushdown règles/filtres/tri, total explicite complet ou partiel |
| D10 | Agenda infini / historique exhaustif | P / P1 | extension période limitée actuellement ; curseur trié et virtualisation cible |
| D11 | Synchro manuelle/périodique | F / P0 | refresh/autoRefreshMs, erreurs sans bloquer les autres |
| D12 | Différentielle bidirectionnelle | C / P2 | delta token, tombstones, versions, idempotence, conflits et merge |
| D13 | Offline local-first | C / P2 | IndexedDB, cache isolé tenant/utilisateur, queue, reprise/retry/backoff |
| D14 | Temps réel | C / P2 | WebSocket/SSE, events host, reconnexion, retries et déconnexion |
| D15 | Source ICS, JSON, CSV, XML/RSS | C / P1 | parser/serializer, abonnements, timezone, recurrence, erreurs |
| D16 | Google Calendar, Outlook, CalDAV | C / P2 | connecteurs opt-in et OAuth/permissions fournis par hôte ; pas de secret front |
| D17 | Catalogue services / gestion des quotas | P / P2 | config schema, test de connexion, état, cache TTL, quota, licences, désactivation |
| D18 | Backend facultatif | C / P2 | proxy CORS/autorisations, notifications et jobs ; aucun framework serveur imposé |
| D19 | Import/export et partage | C / P1 | ICS/JSON/CSV, liens, QR, PDF via module, pas d'export caché sans droit |
| D20 | Synchronisation inter-instances et onglets | C / P2 | BroadcastChannel, état ou filtres partagés, isolation par contexte |

### E. Sources publiques et couches

Un fournisseur décrit des **données**, pas forcément un événement modifiable.
Typologie cible : event, period, marker, metric, constraint, availability,
annotation, alert, milestone, series, background, decoration.

| ID | Service candidat | État / priorité | Critère avant activation production |
|---|---|---|---|
| S01 | Jours fériés : Nager.Date | P / P1 | connecteur v0.1.0, tests mock ; tester CORS, régions, données et licence |
| S02 | Vacances scolaires : OpenHolidays / data.gouv.fr | C / P1 | pays, régions/zones et périodes, source claire |
| S03 | Météo : Open-Meteo | C / P2 | conditions API/usage commercial, horizon, géolocalisation consentie, indicateurs |
| S04 | Soleil, lune, saisons et phénomènes | C / P2 | calcul local ou fournisseur documenté, méthode et précision |
| S05 | Agenda religieux : AlAdhan, Hebcal, autres | C / P2 | variantes, lieu, timezone, provenance et règles d'observation |
| S06 | Culture/événements locaux : OpenAgenda, collectivités | C / P2 | pagination, géographie, licence, doublons |
| S07 | Sport/concert : services publics ou offres limitées | C / P2 | quotas, droits commerciaux, couverture et conditions |
| S08 | Économie, jours bancaires/bourse, marées | C / P2 | fuseaux, provenance, fiabilité, calendrier spécifique |
| S09 | Éphémérides, noms, données historiques | C / P3 | sources et dates vérifiées, règles locales |
| S10 | Flux universel custom | C / P1 | format et mapper configurables, pas d'exécution de code fourni par utilisateurs |
| S11 | Couches et rendus hétérogènes | P / P1 | états indépendants ; indicateurs non convertis arbitrairement en RDV |

Ces services sont des **candidats**, pas des garanties de gratuité, CORS ou
disponibilité. Avant chaque connecteur : documentation officielle, politique
de confidentialité et licence commerciale, limites/quota, vérification
CORS, erreurs, tests mock puis smoke live. N'envoyer à une API publique que
les paramètres nécessaires (pays, période, position explicitement consentie),
jamais les événements privés d'un SaaS.

### F. Dimensions, filtres, classification et recherche

| ID | Besoin | État / priorité | Critère |
|---|---|---|---|
| F01 | Dimensions libres | F / P0 | champs, paths, fonctions, labels, valeurs multiples, non renseigné |
| F02 | Type → société et société → type | F / P0 | mêmes feuilles sélectionnées après inversion |
| F03 | Hiérarchie et cases trois états | F / P0 | sélection parent/feuilles, compteurs, groupes repliables |
| F04 | Plusieurs niveaux, réorganisation | P / P1 | permutation existante ; ajout/retrait, taxonomie, DAG/hierarchie |
| F05 | AND/OR/NOT, IN, BETWEEN, EXISTS, comparaisons | C / P1 | AST canonique sérialisable, sémantique locale/distante identique |
| F06 | Filtres persistants sur valeurs non chargées | C / P1 | règles par valeur/branche et catalogue distinct, entités actives/inactives |
| F07 | Recherche texte et structurée | P / P1 | recherche locale actuelle ; syntaxe type:CA, société, dates, source |
| F08 | Facettes, compteurs et pagination de dimensions | C / P1 | témoignage complet/partiel, chargement dynamique, recherche arborescence |
| F09 | Matrice et sélection en masse | C / P1 | grille société × type avec synchronisation de la même sélection |
| F10 | Profils/favoris/règles sauvegardées | C / P1 | versionnées local ou SaaS, export JSON, URL, filtres, vue et sources |
| F11 | Dimensions utilisées dans tous les rendus | P / P1 | même store, groupBy agenda/planning/tableau/export |
| F12 | Couleurs dynamiques et légendes | P / P1 | couleur par type/société/statut/source, règles, contraste et motifs |

### G. Vues et planification

| ID | Besoin | État / priorité | Critère |
|---|---|---|---|
| V01 | Vue mois réelle | F / P0 | cellules calendrier choisi, multijours et jours hors mois |
| V02 | Semaine/jour | P / P0 | groupes horaires actuels ; placement continu, superposition, durée, resize |
| V03 | Agenda chronologique | F / P0 | tout événement de la plage, jours triés et heures, pas de grille |
| V04 | Liste continue, table configurable, historique/futur | C / P1 | tri, colonnes, sélection, regroupement, paging, export |
| V05 | Année/trimestre/mini-calendrier | C / P1 | rendu indépendant, navigation et période personnalisée |
| V06 | Grilles de ressources horizontal/vertical | C / P2 | salles, véhicules, matériels, équipes, capacité et réservations |
| V07 | Disponibilité et conflits | C / P1 | collisions participants/ressources, horaires, lieux, marges de trajet |
| V08 | Réservations et créneaux | C / P2 | durée/capacité/règles, contrôle serveur final de concurrence |
| V09 | Échéances relatives/dépendances | C / P2 | J−n/J+n jours calendaires ou ouvrés, propagation configurable |
| V10 | Affichage comparatif multi-calendriers, heatmap | C / P2 | mêmes données, agrégation sans double compte |
| V11 | Lieux géographiques | P / P2 | champ lieu actuel ; adresse, salle, coordonnées, géocodage opt-in, carte et trajet |
| V12 | Timeline et affichage public, impression | C / P2 | vues dédiées, confidentialité, impression et export |
| V13 | Gantt, roadmap, Kanban, temps de travail | C / P3 | **extensions après le calendrier** ; ne pas retarder les fondations |
| V14 | Automatisation | C / P2 | trigger/conditions/actions, dry-run, validation, audit, exécution serveur hors navigateur |

Les règles légales (ex. délai de convocation) sont définies par le SaaS,
pas présumées universelles. Une suggestion de quorum/disponibilité ne constitue
pas une validation juridique.

### H. Composants, interactions, personnalisation et pickers

| ID | Besoin | État / priorité | Critère |
|---|---|---|---|
| U01 | Thèmes communs js-ui | F / P0 | default/glass/none, taille, colorScheme, radius/borderWidth, couleurs |
| U02 | Surcharges locales | P / P0 | cellules/événements actuels ; toolbar, listes, pickers, popovers et widgets cible |
| U03 | Layout ajustable, toolbar, sidebar | P / P1 | Row/Block/columns, sections et composants libres |
| U04 | Modale contenu SaaS libre | F / P0 | hook de clic, montage DOM, close/cleanup, rafraîchissement |
| U05 | Drawer, popover, tooltip, contextmenu | P / P1 | réutiliser js-overlay, actions et slots sélectionnables |
| U06 | Renderer custom et actions | P / P1 | clic/double-clic/droit, date, sélection, drops, menus, commandes |
| U07 | Contenu React/Vue dans overlay | P / P1 | montage externe libre, référence stable, unmount ; examples wrappers |
| U08 | Iframe externe sécurisée | C / P2 | sandbox minimal, origine validée, postMessage contrôlé, cleanup |
| U09 | Formulaire événement via js-dynamic-form | F / P0 | création/édition, contrôle droits et erreurs ; pas de duplicate form engine |
| P01 | DatePicker et DateRangePicker | F / P0 | date/grille mois, indisponibilités, min/max, périodes |
| P02 | Popovers js-overlay pour pickers | F / P0 | sélection, focus, fermeture, lifecycle |
| P03 | Widgets js-dynamic-form | P / P1 | bridge date input actuel ; intégration déclarative date/range dans form |
| P04 | DateTime/DateTimeRange, time/range | C / P1 | saisie locale + fuseau, validation gap/fold et durée |
| P05 | MultiDate, week/month/quarter/year | C / P1 | ISO et calendrier métier, plage explicite |
| P06 | Duration, recurrence, timezone, availability | C / P1 | composants réutilisables, contrats indépendants |
| U10 | Accessibilité complète | P / P0 | tests axe + manuels, keyboard grid, focus, contrastes, lecteur écran |
| U11 | Responsive et tactile | P / P0 | conteneur adaptable, overflow, picker mobile, gestures sans perte |
| U12 | Mode confidentialité, impression, présentation | C / P2 | détails masqués, actions désactivées, exports autorisés |
| U13 | Styles des couches, évts verrouillés, conflits | P / P1 | marqueurs accessibles, motifs et palette indépendante |
| U14 | Erreurs/chargement/états vides | P / P0 | messages utiles par source, aperçu partiel explicite, retry et offline |

### I. Builder, performance, sécurité et qualité

| ID | Besoin | État / priorité | Critère |
|---|---|---|---|
| B01 | Builder / Playground / Code | F / P0 | manipulation d'apparence, aperçu, code généré |
| B02 | Presets d'apparence Octolo | F / P0 | Frosted, Midnight, Ocean, Rose, Ink, Citrus |
| B03 | Presets fonctionnels indépendants | C / P1 | gouvernance, réservation, personnel, RH, etc., JSON réutilisable |
| B04 | Import/export configuration et schéma | P / P1 | générateur ESM actuel, import JSON validé, formats et migration, aucune fonction sérialisée |
| B05 | Code par environnement et composants | C / P1 | snippets Vanilla/ESM/Vue/React/HTML, API services et actions |
| Q01 | Tests unitaires et navigateur | P / P0 | Node/Playwright, Chromium Firefox WebKit, fixtures temporal |
| Q02 | Build, format, lint, typecheck, pack | P / P0 | scripts explicites, CI avec résultats, contrôles paquets |
| Q03 | Performance et volumes | C / P1 | benchmark 1k/10k/100k, index intervalles, virtualisation, workers si mesuré utile |
| Q04 | Annulation et lifecycle robuste | P / P0 | tests race, unmount, overlays externes, events/timers |
| Q05 | Sécurité frontend et privacy | P / P0 | XSS, URLs, CSP, CORS, données tenant, aucun secret, stockage purgé |
| Q06 | Autorisation serveur | C / P0 pour production | contrat et exemples hôte avec contrôles par action, déni effectif |
| Q07 | Gestion erreurs et diagnostics | P / P1 | codes, contexte source, retry, diagnostics sans données sensibles |
| Q08 | Documentation et stabilité | P / P0 | exemples réels, compatibilité semver, changelog, migration, API tests |
| Q09 | Accessibilité et tests visuels | P / P0 | tests clavier/mobile, contrastes dark/none/glass, capture et régression |
| Q10 | Contrôle des dépendances | P / P0 | version publiable fiable, licence, SBOM, audit des packages |

## 5. Contrats cibles à stabiliser

### TemporalAdapter

Les composants manipuleraient une représentation uniforme de date civile
ISO et des instants. Un adapter expose toParts/fromParts, add, compare,
startOfMonth, startOfYear, daysInMonth, format, isLeapMonth, weekInfo.
L'identifiant de système et la convention de date originale sont conservés.
Les extensions métier définissent leurs calculs indépendamment d'Intl.

### Provider, DataStore et Query

Continuer à faire évoluer EventProvider. Un contrat Page<T> renvoie rows,
nextCursor, done, total?, revision?, rangeCoverage. Query contient range,
filter AST, sort, requested fields, timeZone, source, AbortSignal. Les
capacités déclarées évitent d'envoyer un filtre non supporté. Le store
normalise chaque objet, conserve son provenance et les éditions locales
séparément. Les données de la source ne doivent pas être recopiées dans une vue.
Le cache sait exprimer complète/partielle/stale et utiliser l'index d'intervalles.
La pagination UI Agenda doit fusionner les sources triées sans inventer
l'exhaustivité des données.

### Permissions et commandes

Policy.evaluate(context, resource, action, field?) → allow/deny/reason.
Une décision d'affichage n'est pas une décision d'accès. Le serveur fixe
les droits ; le frontend adapte l'UI. La commande porte sourceId/id,
revision, changements, intention et correlationId. Les hooks veto
asynchrones sont appelés avant envoi ; les erreurs et refus ont un motif.
Différencier commande sur événement original et commande participant/individuelle.
Les écritures réseau emploient idempotence, version et stratégie de conflit.

### Filter AST / Facettes

Proposer un format JSON stable, sans eval :
~~~json
{"and":[{"or":[{"and":[{"field":"type","eq":"CA"},{"field":"company","in":["alpha","beta"]}]},{"field":"type","eq":"AG"}]},{"field":"status","neq":"cancelled"}]}
~~~
Séparer l'expression logique du groupBy et des états visuels. Les filtres
d'exclusion, règles par branche, catalogues d'entités et profils sont
persistants. Les compteurs indiquent la portée (plage chargée, résultat
partiel ou agrégat serveur).

### Plugin, Service et View

Un plugin déclare id, version, capabilities, dependencies et lifecycle :
activate(context) → disposer ; les extensions ajoutent views, sources,
dimensions, renderers, widgets, actions ou règles. Le service fournit
start, stop, health, configSchema, capabilityInfo. Chaque view reçoit
state en lecture, appelle commands et ne possède pas ses données.
Les chargements asynchrones sont annulés au démontage. Pas de code de
plugin non fiable chargé automatiquement.

### Host Interaction / UI

L'API cible unifie modal, drawer, popover, tooltip, contexte, inline,
plein écran, redirection et iframe. Le SaaS reçoit event/ref, sourceId,
permissions, locale, timeZone, appearance, originalEvent, close, refresh,
signal. Le renderer retourne DOM ou mount/unmount. Les composants de framework
s'appuient sur les mêmes contrats. L'overlay garde focus et accessibilité.
Ne pas transmettre des tokens de session à des iframes ou des services publics.

## 6. Évolutions proposées des bibliothèques Octolo existantes

Les quatre dépôts d'origine sont laissés inchangés. Versions utilisées pour
cette première version : js-ui 0.1.1, js-builder 0.1.1, js-overlay 0.8.1
(version publiée disponible pendant le build), js-dynamic-form 0.3.0.

| Bibliothèque | Évolution si nécessaire | Déclencheur |
|---|---|---|
| js-ui | contrat d'apparence commun, tokens surface/selection/density, layouts panel/toolbar/tree, badges et états | lorsque commun à au moins deux produits ; aucun calcul calendaire |
| js-overlay | propagation du contexte apparence aux portails ; adapter uniforme modal/popover/drawer ; width/position ; lifecycle et formulaires imbriqués | tests multi-instance, focus, responsive, thèmes |
| js-dynamic-form | widget date/range/dateTimeRange optionnel connecté à pickers ; garder input HTML natif et formats de valeur ; lire/écrire/validate/destroy | cycle évité par temporal/pickers indépendants ; parité Vanilla/Vue/React/WC |
| js-builder | mutualiser chrome Builder/Playground/Code si bénéfique, contrôles d'apparence, générateurs de snippets et config schema | le cœur n'importe jamais le builder ; conserver presets existants |

Dépendances à vérifier avant publication par lockfile et contrats. Les
évolutions devront être documentées et testées dans les projets existants,
sans changements cassants gratuits.

## 7. Séquence de réalisation (sans calendrier de dates imposé)

| Jalon | Livrable | Condition de sortie |
|---|---|---|
| 0 — prototype | structure, modules actuels, exemple standalone, API primaire | build, tests temporal/filters/pagination et démonstration vérifiables |
| 1 — fondations stables | headless, état/requêtes, vraie grille horaire, permissions, i18n/RTL, accessibilité, pickers avancés | deux instances isolées, tests DST et non-grégorien, CRUD et accès serveur |
| 2 — calendrier complet | récurrences, import/export ICS, agenda infini/tableau, facettes, presets, règles de jours ouvrés et disponibilité | expérience complète sans roadmap ; grands jeux et tests de non-régression |
| 3 — intégrations et services | sync différentiel, offline, connecteurs publics par lot, REST writable, notifications, adapters métier | quotas/licences/CORS validés, reprise/conflicts/permissions, état de source visible |
| 4 — écosystème | modules indépendants, widgets form, extensions overlay et builder, wrappers enrichis | versionnement compatible des bibliothèques, exemples et recettes de publication |
| 5 — extensions | lieux avancés, ressources, réservation, automatisations, roadmap/Gantt/heatmap | plugins séparables, aucune régression des fonctions calendaires centrales |

## 8. Recettes de validation de bout en bout

1. **Gouvernance** : même agenda contient un CA éditable et une AG invitée ; le
   calendrier interdit le déplacement/édition de l'AG via UI et via commande,
   mais une modale fournie par le SaaS permet présence et buffet. Un CA
   déplacé doit être vérifié par le service hôte.
2. **Filtres** : sélectionner CA pour Alpha/Beta et AG seulement pour Holding ;
   inverser société/type, même résultat ; ajouter une autre dimension sans
   altérer les combinaisons ; test des valeurs non chargées et entités inactives.
3. **Agenda** : lundi 2 février 2026, 14h AG, 17h CA, dates suivantes en
   chronologie, extension de plage et filtres communs. Evénements de durée
   continue, all-day et déjà en cours représentés correctement.
4. **API paginée** : charger toutes les pages de la plage visible ; erreur au
   milieu d'une page, pas de fausse exhaustivité ; navigation rapide, réponse
   périmée ignorée, retry et cache. Tests page/offset/cursor/next et source
   publique non paginée simultanée.
5. **Calendriers** : changer la grille grégorienne en hégirienne puis chinoise
   sans modifier l'instant ; mois intercalaires/ères, RTL, été/hiver.
6. **Octolo** : appliquer glass/none, dark/light/auto, radius 0/24, border 0/4,
   même rendu cohérent dans calendrier, formulaire, modale et datepicker.
   Deux instances avec thèmes distincts ; destruction en présence d'un overlay.
7. **Pickers** : formulaire DForm avec dates min/max, range jours désactivés,
   calendrier culturel ; popover et clavier, validation/valeurs, réinitialisation,
   nettoyage.
8. **Public/privé** : service météo ou fériés en panne, le SaaS continue ;
   aucune donnée privée n'est envoyée au fournisseur ; activation explicite.
9. **Frameworks** : HTML pur, ESM, Vue, React, Web Component, propriétés et
   lifecycle testés ; aucun client ne réimplémente le moteur.
10. **Production** : CSS scope, CSP, sécurité server-side, stratégie de
    synchronisation, accessibilité, charge et publication versionnée.

## 9. Décisions ouvertes pour les prochaines versions

- Politique exacte des permissions : autoriser un move indépendant d'edit ?
  Le prototype utilise une règle conservative. Distinguer action et champs dans
  le contrat définitif.
- Choix Temporal natif/polyfill vs moteur maison limité ; tests non-grégoriens
  sur toutes les plateformes, calendrier d'observation et date métier.
- Priorités du catalogue de services externes selon utilisation réelle et
  conditions commerciales (gratuité non garantie).
- Niveaux d'isolation DOM : classes préfixées actuelles ; Shadow DOM optionnel
  et implications portails/focus/styles.
- Séparation du package headless et des intégrations facultatives ; taille
  bundle mesurée avant de multiplier les packages.
- Politique licence, publication et gouvernance de versions : les métadonnées
  MIT proposées sont à confirmer par le propriétaire avant release.
