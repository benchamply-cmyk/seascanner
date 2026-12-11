# SEASCANNER V0.2

Prototype statique de recherche de traversées à la voile, reconstruit à partir de `SEASCANNER-V0.1.html`, puis enrichi avec les fonctions de `SEASCANNER-V0.2.html`.

## Démarrer

Ouvrir `index.html` dans un navigateur ou lancer un serveur local :

```sh
python3 -m http.server 8765
```

Puis ouvrir <http://localhost:8765>. Aucune installation ni dépendance d’exécution n’est nécessaire.

## Fichiers

- `index.html` : structure de la page et illustrations SVG.
- `styles.css` : mise en page et adaptation aux petits écrans.
- `app.js` : traductions FR/EN/ES, annonces fictives, recherche, carte, formulaires et espace personnel local.

Le prototype permet de sauvegarder des demandes et des annonces, de gérer des favoris, de modifier et archiver les éléments locaux, et d’exporter le carnet en JSON. Les données V0.1 présentes sur la même origine sont reprises automatiquement si aucun carnet V0.2 n’existe. Toutes les données restent dans le navigateur via `localStorage`. Aucun paiement, réservation ou message réel n’est envoyé. Les traversées de démonstration sont fictives et la carte est schématique.
