# SEASCANNER

Recherche de traversées à la voile et publication d'itinéraires. L'interface conserve le catalogue sourcé du pilote, et ajoute des annonces partagées déposées par des propriétaires.

## Démarrer

Node 22 est requis. `npm ci`, puis `npm run build` génère `dist/`. `npm test` lance les tests de recherche, de tarifs et de validation. Le catalogue source se trouve dans `data/catalog.json` ; `node scripts/build-catalog.mjs` régénère `catalog.js` et `catalogue-traversees.csv`.

Le site complet utilise Netlify Functions, Netlify Database et Netlify Identity. Le fichier `netlify.toml` configure le build et `netlify/database/migrations/` contient le schéma. Sur le projet Netlify `seascanner`, il faut activer Identity dans le tableau de bord, conserver la confirmation des adresses courriel, et créer au moins un compte de revue avec le rôle `admin`. Les changements de rôle prennent effet lors de la prochaine connexion ou actualisation du jeton. L'installation de `@netlify/database` et le déploiement provisionnent la base et appliquent la migration automatiquement sur un compte éligible. La base active consomme des crédits Netlify.

## Parcours

- La recherche accepte départ, destination, région, ports voisins, fenêtre de départ étendue de 3, 7 ou 14 jours, cadre co-navigation/commercial, places, bateau, budget et état « en déplacement ».
- Le catalogue statique contient huit annonces réelles avec lien direct et date de consultation. Ce sont des informations reprises des sources, pas des skippers ou des bateaux vérifiés par SEASCANNER. Les prix et places peuvent changer. Le site ne copie pas leurs systèmes de réservation.
- Un propriétaire confirmé soumet un itinéraire et des informations de vérification privées. Une annonce de co-navigation indique les frais partagés ; une offre commerciale indique opérateur, conditions et justificatifs professionnels.
- Un membre de l'équipe ayant le rôle `admin` décide séparément pour le skipper et le bateau, et aussi pour l'opérateur commercial. Le motif de chaque décision est journalisé. Le propriétaire ne peut pas valider sa propre annonce. L'annonce n'est visible publiquement que lorsque toutes les décisions nécessaires sont approuvées. Une modification réinitialise ces décisions.
- Après approbation, le propriétaire peut signaler le bateau « en déplacement » et renseigner une position. Cette position est déclarative, horodatée, et ne provient pas de l'AIS. Il peut aussi terminer ou annuler l'annonce.
- Le coût de traversée additionne le tarif et les frais de traversée chiffrés, avec le nombre de passagers. Les frais sans montant rendent le total incomplet et sont exclus du filtre budget. Les frais externes sont affichés séparément. Aucune caisse de bord forfaitaire n'est inventée.

Les anciennes annonces, demandes et favoris enregistrés dans le navigateur restent dans le carnet local ; les nouvelles annonces partagées sont accessibles depuis « Mes annonces ». Les demandes ne sont pas envoyées aux propriétaires. Aucune réservation ni paiement intégré n'est disponible.

## Sécurité et exploitation

Les fonctions contrôlent l'utilisateur et ses droits côté serveur. Les justificatifs restent dans la colonne privée `evidence` et ne sont jamais renvoyés par l'API publique. Les écritures sont limitées à l'origine du site. Les requêtes SQL utilisant les données des visiteurs sont paramétrées. Le rôle `admin` ne doit être attribué qu'aux personnes chargées de vérifier les justificatifs. Aucune vérification automatique d'identité, de qualification ou d'assurance n'est revendiquée.

L'authentification Identity ne fonctionne pas avec `netlify dev` ; tester inscription, connexion et revue sur un déploiement de prévisualisation. Les prévisualisations Netlify peuvent contenir une copie des données de production : ne partagez pas un lien de prévisualisation publiquement tant que ses accès et données n'ont pas été examinés.
