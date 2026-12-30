# SEASCANNER

Recherche de traversées à la voile et annonces de propriétaires. Fonctionnement et réglages Netlify : `README.md`.

## Avant d'envoyer

- Node 22. `npm ci`, `npm run build`, puis `npm test`.
- Une branche et une PR par sujet. Pas de fusion sans « GO MERGE » de Ben.
- Aucun contrôle GitHub ne lance les tests sur une PR : écrire leur résultat dans la PR.

## Fichiers générés

`catalog.js`, `catalogue-traversees.csv` et `dist/` ne se modifient pas à la main. La source est `data/catalog.json`, puis `npm run build`.

## Règles à ne pas casser

- **Annonces du catalogue** : réelles, avec un lien direct et une date de consultation. Ne jamais en inventer, ni un prix, ni une place.
- **Ne rien promettre de faux** : pas de skipper ou de bateau « vérifié » pour une annonce reprise d'une source, pas de caisse de bord supposée, pas de position présentée comme venant de l'AIS.
- **Validation** : une annonce n'est publique qu'une fois toutes les décisions nécessaires approuvées. Le propriétaire ne valide jamais la sienne, et une modification remet les décisions à zéro.
- **Justificatifs** : la colonne `evidence` ne sort jamais par l'API publique.
- **Droits** : contrôlés côté serveur, jamais seulement à l'écran. Requêtes SQL toujours paramétrées.
- **Base** : une évolution est une nouvelle migration dans `netlify/database/migrations/`. Ne pas modifier une migration existante.

## À savoir

La connexion ne marche pas avec `netlify dev` : l'essayer sur un aperçu Netlify. Un aperçu peut contenir une copie des données réelles : ne pas partager son lien.
