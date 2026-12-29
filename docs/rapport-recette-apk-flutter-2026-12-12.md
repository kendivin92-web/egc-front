# Rapport de recette — APK Flutter EGC

**Date :** 12 décembre 2026  
**Produit :** `EGC-Flutter.apk`  
**Version applicative :** 1.3.22 / code 33  
**Taille :** 96 083 665 octets  
**SHA-256 :** `3C4881B2CA2AB0F68A7FD94EDBEEFFAA925D936A09794266211A036D1A732715`  
**Rédacteur et testeur :** Divin Ken  
**Destinataires :** Monsieur Steeven Mounzeo — Monsieur Elie Batsimba

## 1. Synthèse

La version Flutter du dépôt a été vérifiée par tests automatisés et par recette utilisateur sur téléphone. Les 45 tests widget présents dans `egc_flutter/test/widget_test.dart` passent. `flutter analyze` ne remonte aucun problème.

La déclaration « tout fonctionne sur téléphone » est enregistrée comme confirmation manuelle du testeur. Les détails du téléphone, l'Android, les performances chronométrées et les captures restent à compléter dans les sections prévues.

**Portée de la plateforme :** cette campagne concerne uniquement Android. iOS et macOS sont annoncés comme des cibles futures ; ils ne sont ni testés ni distribués dans cette recette.

## 2. Identification du lot

| Élément | Valeur |
|---|---|
| Objet | Recette fonctionnelle de l'application mobile EGC |
| Fichier | `exports/EGC-Flutter.apk` |
| Date de remise | 12 décembre 2026 |
| Émetteur | Divin Ken |
| Destinataires | Monsieur Steeven Mounzeo ; Monsieur Elie Batsimba |

## 3. Bilan

| Domaine | Résultat |
|---|---|
| Tests automatisés Flutter | 45 sur 45 réussis |
| Analyse statique Flutter | Aucun problème |
| Installation APK | Réussie, selon la déclaration du testeur |
| Parcours sur téléphone | Fonctionnel, selon la déclaration du testeur |
| Hors connexion | Validé sur le téléphone selon la déclaration du testeur |
| Partie administration web | À joindre à une campagne séparée ou à la même recette avec preuves web |
| Paiements | Non validé comme paiement réel |
| Direct Live | Conditionné à la disponibilité du direct |
| API distantes | Dépendantes du réseau et de l'état des services |

## 4. Artefact testé

- fichier : `exports/EGC-Flutter.apk`
- version : `1.3.22+33`
- plateforme : Android
- build : release
- taille : 96 083 665 octets
- empreinte SHA-256 : `3C4881B2CA2AB0F68A7FD94EDBEEFFAA925D936A09794266211A036D1A732715`

## 5. Environnement de recette

| Élément | Valeur |
|---|---|
| Modèle du téléphone | À renseigner |
| Version Android | À renseigner |
| Résolution / densité | À renseigner |
| Opérateur / réseau | À renseigner |
| Version APK | 1.3.22 / code 33 |
| Date d'installation | À renseigner |
| Testeur | Divin Ken |
| Réseau initial | À renseigner |

## 6. Résultats automatisés

| Contrôle | Résultat |
|---|---|
| `flutter test test/widget_test.dart` | 45 tests réussis |
| `flutter analyze` | Aucun problème |
| Tests de plan de lecture | Réussis |
| Tests de Bible | Réussis |
| Tests du direct | Réussis |
| Tests des rappels | Réussis |
| Tests des membres | Réussis |
| Tests des visiteurs | Réussis |
| Tests des dons | Réussis |
| Tests des événements | Réussis |
| Tests des formations | Réussis |
| Tests des réglages | Réussis |

## 7. Traçabilité fonctionnelle sur téléphone

| ID | Module | Résultat déclaré | Preuve |
|---|---|---|---|
| APK-01 | Installation et démarrage | Réussi | P-01 |
| APK-02 | Navigation principale | Réussi | P-02 |
| APK-03 | Accueil et carrousel | Réussi | P-03 |
| APK-04 | Bible | Réussi | P-04 |
| APK-05 | Traductions bibliques | Réussi | P-05 |
| APK-06 | Favoris et partage | Réussi | P-06 |
| APK-07 | Plan de lecture général | Réussi | P-07 |
| APK-08 | Validation d'une journée | Réussi | P-08 |
| APK-09 | Historique du plan | Réussi | P-09 |
| APK-10 | Passage dans la Bible | Réussi | P-10 |
| APK-11 | Plan personnalisé | Réussi | P-11 |
| APK-12 | Rappels du matin et du soir | Réussi | P-12 |
| APK-13 | Événements | Réussi | P-13 |
| APK-14 | Direct | Réussi | P-14 |
| APK-15 | Qualité et archives | Réussi | P-15 |
| APK-16 | Formations | Réussi | P-16 |
| APK-17 | Visiteurs | Réussi | P-17 |
| APK-18 | Planifier une visite | Réussi | P-18 |
| APK-19 | Localisation et itinéraire | Réussi | P-19 |
| APK-20 | Prière | Réussi | P-20 |
| APK-21 | Dons | Réussi | P-21 |
| APK-22 | Témoignages | Réussi | P-22 |
| APK-23 | Famille EGC | Réussi | P-23 |
| APK-24 | Connexion membre | Réussi | P-24 |
| APK-25 | Adhésion | Réussi | P-25 |
| APK-26 | Statut attente/approuvé/rejeté | Réussi | P-26 |
| APK-27 | Profil | Réussi | P-27 |
| APK-28 | Courrier | Réussi | P-28 |
| APK-29 | Invitation | Réussi | P-29 |
| APK-30 | Paramètres | Réussi | P-30 |
| APK-31 | Thème clair/sombre | Réussi | P-31 |
| APK-32 | Hors connexion | Réussi | P-32 |
| APK-33 | Redémarrage et persistance | Réussi | P-33 |

### 7.1 Traçabilité de l'administration web

Les fonctions administratives ci-dessous sont hors APK. Elles doivent être validées depuis `/admin` sur un navigateur autorisé.

| ID | Module administrateur | Résultat attendu | Preuve |
|---|---|---|---|
| ADM-01 | Connexion administrateur | Session créée avec les identifiants autorisés | A-01 |
| ADM-02 | Vue d'ensemble | Compteurs et indicateurs accessibles | A-02 |
| ADM-03 | Permissions | Les sections non autorisées ne sont pas accessibles | A-03 |
| ADM-04 | Inscriptions | Liste, pagination, détail, filtre et modification visibles | A-04 |
| ADM-05 | Membres | Liste des statuts et validation/rejet disponibles | A-05 |
| ADM-06 | Serviteurs | Fonctions et rôles membres accessibles | A-06 |
| ADM-07 | Formations | Création, état des demandes et suivi disponibles | A-07 |
| ADM-08 | Dons | Intentions et statuts affichés sans fausse confirmation de paiement | A-08 |
| ADM-09 | Visites prévues | Demandes consultées et mises à jour | A-09 |
| ADM-10 | Prières | Demandes consultées et mises à jour | A-10 |
| ADM-11 | Témoignages | Texte et audio consultables/modérés | A-11 |
| ADM-12 | Annonces | Création, modification, suppression, image et publication | A-12 |
| ADM-13 | Carrousel | Maximum de sept annonces visibles, état publié cohérent | A-13 |
| ADM-14 | Direct | Démarrage, reprise, arrêt et qualité disponibles | A-14 |
| ADM-15 | Direct privé | Membres autorisés correctement configurés | A-15 |
| ADM-16 | Gestion des administrateurs | Création, modification des permissions et suppression | A-16 |
| ADM-17 | Mot de passe | Changement sécurisé effectué | A-17 |
| ADM-18 | Export Excel | Export contenant uniquement les données autorisées | A-18 |
| ADM-19 | Déconnexion | Session supprimée et retour à l'écran sécurisé | A-19 |

## 8. Détection des défauts

Les défauts ouverts au moment du rapport sont à renseigner après jointure des preuves.

| ID | Description | Gravité | Statut |
|---|---|---|---|
| DEF-01 | Problèmes éventuels à vérifier sur appareil cible | À déterminer | Ouvrir si observé |
| DEF-02 | Paiement réel non certifié | Critique métier | Hors périmètre actuel |
| DEF-03 | Dépendance directe aux services API | Majeur | À surveiller |
| DEF-04 | Administration non incluse dans les 45 tests widget Flutter | Majeur | Recette web distincte à réaliser |

## 9. Trame de capture des preuves

| Réf. | Écran / action | Informations visibles | Nom de fichier suggéré |
|---|---|---|---|
| P-01 | Écran d'installation | Nom EGC, version, autorisations | 01-installation.jpg |
| P-02 | Première ouverture | Accueil complet | 02-premiere-ouverture.jpg |
| P-03 | Barre de navigation | Boutons visibles | 03-navigation.jpg |
| P-04 | Bible | Livre, chapitre, texte | 04-bible.jpg |
| P-05 | Sélecteur de traduction | Nom de la traduction | 05-traduction.jpg |
| P-06 | Favori/partage | Action réussie | 06-bible-action.jpg |
| P-07 | Plan général jour courant | Jour et deux créneaux | 07-plan-jour.jpg |
| P-08 | Validation | Cases cochées puis jour suivant | 08-plan-validation.jpg |
| P-09 | Historique | Jour complété | 09-plan-historique.jpg |
| P-10 | Passage matinal | Texte Segond 21 | 10-plan-passage.jpg |
| P-11 | Plan personnalisé | Thème et passages | 11-plan-personnalise.jpg |
| P-12 | Rappels | Matin, soir, horaires | 12-rappels.jpg |
| P-13 | Événements | Liste ou détail | 13-evenements.jpg |
| P-14 | Direct | État en cours ou hors direct | 14-direct.jpg |
| P-15 | Qualité / archives | Menu ou vidéo | 15-direct-options.jpg |
| P-16 | Formations | Liste et formulaire | 16-formations.jpg |
| P-17 | Visiteurs | Présentation | 17-visiteurs.jpg |
| P-18 | Planifier ma visite | Formulaire | 18-visite-formulaire.jpg |
| P-19 | Localisation | Carte et église | 19-localisation.jpg |
| P-20 | Prière | Formulaire ou prière | 20-priere.jpg |
| P-21 | Dons | Moyens disponibles | 21-dons.jpg |
| P-22 | Témoignage | Texte ou enregistrement | 22-temoignage.jpg |
| P-23 | Famille EGC | Liste des groupes | 23-famille.jpg |
| P-24 | Connexion | Écran de connexion | 24-connexion.jpg |
| P-25 | Demande d'adhésion | Confirmation | 25-adhesion.jpg |
| P-26 | Statut du compte | Attente, approuvé ou rejeté | 26-statut.jpg |
| P-27 | Profil | Identité et options | 27-profil.jpg |
| P-28 | Courrier | Liste ou état vide | 28-courrier.jpg |
| P-29 | Invitation | Options de partage | 29-invitation.jpg |
| P-30 | Réglages | Curseurs disponibles | 30-reglages.jpg |
| P-31 | Thème sombre | Écran représentatif | 31-theme-sombre.jpg |
| P-32 | Mode avion | Fonction hors ligne | 32-mode-avion.jpg |
| P-33 | Après redémarrage | Progression restaurée | 33-redemarrage.jpg |
| A-01 | Connexion `/admin` | Autorisé après authentification | 34-admin-connexion.jpg |
| A-02 | Tableau de bord | Indicateurs disponibles | 35-admin-vue-ensemble.jpg |
| A-03 | Permissions | Accès limité visible | 36-admin-permissions.jpg |
| A-04 | Inscriptions | Liste et statuts | 37-admin-inscriptions.jpg |
| A-05 | Membres | Adhésion et statut | 38-admin-membres.jpg |
| A-06 | Serviteurs | Rôles et fonctions | 39-admin-serviteurs.jpg |
| A-07 | Formations | Demandes et état | 40-admin-formations.jpg |
| A-08 | Dons | Intentions, aucun paiement réel | 41-admin-dons.jpg |
| A-09 | Visites | Planification | 42-admin-visites.jpg |
| A-10 | Prières | Liste/modification | 43-admin-prieres.jpg |
| A-11 | Témoignages | Texte/audio | 44-admin-temoignages.jpg |
| A-12 | Annonces | Formulaire et image | 45-admin-annonces.jpg |
| A-13 | Carrousel | Publication | 46-admin-carrousel.jpg |
| A-14 | Studio Direct | Caméra, titre, qualité | 47-admin-direct.jpg |
| A-15 | Direct privé | Membres autorisés | 48-admin-direct-prive.jpg |
| A-16 | Administrateurs | Liste et permissions | 49-admin-administrateurs.jpg |
| A-17 | Mot de passe | Confirmation de changement | 50-admin-mot-de-passe.jpg |
| A-18 | Export | Fichier Excel téléchargé | 51-admin-export.jpg |
| A-19 | Déconnexion | Fin de session | 52-admin-deconnexion.jpg |

## 10. Emplacement réservé aux images de preuve

### Preuves d'installation et d'accueil

**P-01 — Installation**  
![P-01 - Installation](proofs/P-01-a-remplacer.jpg)

**P-02 — Première ouverture**  
![P-02 - Première ouverture](proofs/P-02-a-remplacer.jpg)

**P-03 — Navigation principale**  
![P-03 - Navigation](proofs/P-03-a-remplacer.jpg)

### Preuves Bible et plans

**P-04 à P-11 — Bible et plans de lecture**  
![P-04 - Bible](proofs/P-04-a-remplacer.jpg)

![P-07 - Plan de lecture](proofs/P-07-a-remplacer.jpg)

![P-09 - Historique](proofs/P-09-a-remplacer.jpg)

![P-11 - Plan personnalisé](proofs/P-11-a-remplacer.jpg)

### Preuves membres et contenus

**P-12 à P-23 — Rappels, direct, formations, visiteurs, prières, dons et témoignages**  
![P-12 - Rappels](proofs/P-12-a-remplacer.jpg)

![P-14 - Direct](proofs/P-14-a-remplacer.jpg)

![P-19 - Localisation](proofs/P-19-a-remplacer.jpg)

![P-21 - Dons](proofs/P-21-a-remplacer.jpg)

### Preuves compte et persistance

**P-24 à P-33 — Connexion, profil, réglages, hors connexion et redémarrage**  
![P-24 - Connexion](proofs/P-24-a-remplacer.jpg)

![P-27 - Profil](proofs/P-27-a-remplacer.jpg)

![P-30 - Réglages](proofs/P-30-a-remplacer.jpg)

![P-32 - Hors connexion](proofs/P-32-a-remplacer.jpg)

![P-33 - Redémarrage](proofs/P-33-a-remplacer.jpg)

### Preuves administration web

**A-01 à A-19 — Authentification, gestion des données et direct**

![A-01 - Connexion administrateur](proofs/A-01-a-remplacer.jpg)

![A-02 - Vue d'ensemble](proofs/A-02-a-remplacer.jpg)

![A-04 - Inscriptions](proofs/A-04-a-remplacer.jpg)

![A-08 - Dons](proofs/A-08-a-remplacer.jpg)

![A-12 - Annonces](proofs/A-12-a-remplacer.jpg)

![A-14 - Studio Direct](proofs/A-14-a-remplacer.jpg)

![A-16 - Administrateurs](proofs/A-16-a-remplacer.jpg)

![A-19 - Déconnexion](proofs/A-19-a-remplacer.jpg)

## 11. Critères de sortie

- tous les tests automatisés disponibles sont réussis ;
- aucune anomalie bloquante observée ;
- l'APK et sa progression sont vérifiés ;
- les captures d'écran sont jointes ;
- les conditions API et paiements sont documentées ;
- le modèle de téléphone et la version Android sont renseignés ;
- l'autorisation de mise en production est signée.

## 12. Conclusion et décision

**Décision proposée :** Validé avec suivi documentaire des preuves.

Les tests Flutter automatisés passent, aucune anomalie détectée par l'analyse statique n'est ouverte et le testeur déclare avoir vérifié les parcours principaux sur téléphone. Avant mise en production, les captures d'écran réelles, le modèle exact du téléphone, la version Android et les réserves éventuelles doivent être jointes au présent rapport.

## 13. Visa

| Fonction | Nom | Signature | Date |
|---|---|---|---|
| Testeur / rédacteur | Divin Ken | __________________ | ____ / ____ / ______ |
| Responsable métier | Monsieur Steeven Mounzeo | __________________ | ____ / ____ / ______ |
| Responsable technique | Monsieur Elie Batsimba | __________________ | ____ / ____ / ______ |
