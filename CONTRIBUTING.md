# Contribuer à js-calendar

1. Lire README.md, docs/API.md et docs/PLAN-CIBLE.md.
2. Choisir l'exigence (ID) du plan cible et préciser son état.
3. Déterminer le propriétaire du code. Calcul temporel → temporal ;
   date/range widget → pickers ; modèle/état/filtres/provider → core ;
   UI commune à plusieurs produits → envisager js-ui ; contenu flottant →
   js-overlay ; formulaire → js-dynamic-form ; démo → builder.
4. Ajouter un test de comportement et, si nécessaire, un exemple.
5. Conserver le contrat public TypeScript, les wrappers minces, CSS préfixé
   et les hooks de nettoyage. Ne pas sérialiser de fonctions ou secrets dans
   un JSON de configuration. Garder les données issues d'une API en texte.
6. npm run format, npm run typecheck, npm test, npm run test:browser,
   npm run pack:check. Rebuild avant livraison ; ne pas éditer dist/browser.
7. Actualiser docs/API.md et le plan cible pour toute fonctionnalité.

La publication npm passe par le workflow `publish.yml` et un tag `v*`.
La version de chaque paquet doit correspondre au tag. Les dépendances
`@octolo/*` doivent pointer vers des versions déjà publiées, jamais vers
un chemin `file:`.
