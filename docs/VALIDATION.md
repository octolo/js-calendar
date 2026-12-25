# Validation de la version 0.1.0

## Résultats effectivement obtenus

L'audit complet, exécuté avec Node.js 24 et Chromium headless, a terminé
sans erreur. Les versions des dépendances sont verrouillées dans package-lock.json.

| Vérification | Résultat |
|---|---|
| Formatage Prettier | Réussi |
| TypeScript strict (sources, wrappers) | Réussi |
| Build | 7 modules ESM, 5 bundles classiques, 2 bundles ESM autonomes, déclarations, CSS et exemples |
| Tests Node (temporal et core) | 16 / 16 |
| Consommateur TypeScript sans alias monorepo (déclarations dist) | Réussi |
| Scénarios Chromium Playwright | 18 / 18, aucune erreur de page non interceptée |
| npm pack --dry-run --workspaces | 7 packages validés |
| Inspection visuelle | Builder de bureau vérifié ; overflow mobile testé |

Le navigateur système était indisponible sur l'environnement d'exécution ;
les tests ont utilisé un exécutable Chromium headless alternatif temporaire.
Il n'est pas inclus dans le projet. Un poste de développement standard exécute
npx playwright install chromium. Au besoin, test:browser accepte
JSC_BROWSER_EXECUTABLE et JSC_BROWSER_ARGS_JSON. Aucun fournisseur SaaS réel
n'a été connecté ; la pagination REST et le provider jours fériés ont été
testés avec réponses HTTP simulées.

## Scénarios de navigateur vérifiés

1. Builder HTML ouvert en file://, trois sources actives et 12 événements distincts.
2. Vue Agenda triée par jour et heure.
3. Inversion type/société sans perdre les choix.
4. AG en lecture seule : verrou et refus de déplacement via commande ;
   modale applicative libre pour présence/buffet.
5. Édition de CA avec js-dynamic-form et provider mémoire.
6. Modification temporelle autorisée via API.
7. Changement de système chinois, ancre ISO préservée.
8. Presets, mode sombre/clair, rayon, bordure.
9. Popover date et sélection range avec journées indisponibles.
10. Builder / Playground / Code.
11. Conteneur mobile sans dépassement horizontal de la page.
12–16. Exemples Vanilla, ESM, Web Component, React, Vue exécutés.
17. ESM autonome importé directement, sans npm/import map dans la page.
18. Réponse obsolète ignorée, source en échec isolée, destruction préservant
    les éléments hôtes.

Les tests Node vérifient également normalisation, chevauchement, identité
composite et droits, combinaisons de filtres, mémoire CRUD, quatre stratégies
de pagination, boucle de next, origine et annulation, jours fériés via mock,
limites des mois et conversion de dates/fuseaux avec DST.

## Restant à tester avant une mise en production

- Firefox/WebKit, Safari mobile et navigateurs d'entreprise.
- Audit complet d'accessibilité (lecteur d'écran, clavier/tactile) et sécurité CSP/XSS.
- Tests plus exhaustifs de calendriers non-grégoriens, calendriers d'observation,
  transitions d'ère, fuseaux rares et changements de date civile.
- Profils/forces d'autorisation vérifiés par un serveur SaaS, modèle avancé des
  champs et permissions, synchro de modifications concurrentes.
- Tests live des fournisseurs, restrictions CORS, quotas, conditions de licence
  et disponibilité. Aucun résultat de mock ne garantit un service externe.
- Tests de performance/virtualisation jusqu'à gros volumes, mémoire, tests de
  non-régression des autres bibliothèques Octolo.
- Audit des vulnérabilités des dépendances avant release. Le script audit
  exécute les contrôles de développement et de packaging, pas npm audit.
- Validation de la licence, des noms de packages npm et des paramètres de
  publication avec le propriétaire. Aucun dépôt GitHub modifié et aucun
  package publié.

Les limitations fonctionnelles et les prochains jalons sont recensés dans
PLAN-CIBLE.md. Le prototype est une base de développement, non une release
de production.
