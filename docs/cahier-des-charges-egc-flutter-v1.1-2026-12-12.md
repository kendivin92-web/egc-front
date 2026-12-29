# Cahier des charges — Application mobile Flutter EGC

**Version du document :** 1.1  
**Date :** 12 décembre 2026  
**Application :** EGC — Église Glorieuse du Christ  
**Produit :** APK Flutter Android  
**Version applicative :** 1.3.22 / code 33  
**Statut :** Basé sur l'état vérifié du dépôt au 12 décembre 2026  
**Rédacteur :** Divin Ken  
**Destinataires :** Monsieur Steeven Mounzeo — Monsieur Elie Batsimba

## 1. Objet

Ce cahier des charges décrit la solution mobile Flutter telle qu'elle existe actuellement. Il remplace les descriptions antérieures devenues obsolètes. Il couvre les profils d'accès, les modules publics et membres, les données locales, les API, l'interface, les exigences non fonctionnelles, les livrables et les critères d'acceptation.

Sources vérifiées :
- `egc_flutter/lib/main.dart`
- `egc_flutter/pubspec.yaml`
- `egc_flutter/test/widget_test.dart`
- `egc_flutter/assets/`
- `egc_flutter/android/`
- `exports/EGC-Flutter.apk`

## 2. Périmètre produit

L'application accompagne les visiteurs et les membres de l'Église Glorieuse du Christ. Elle permet de consulter les contenus spirituels, les annonces, les directs, les prédications, la Bible et les rubriques d'église. Elle offre aux membres connectés les modules réservés tels que les dons, les formations, le courrier, le profil et les fonctionnalités communautaires.

**État des plateformes :**
- **Android** : plateforme disponible, testée et livrée actuellement sous forme d'APK ;
- **iOS** : prévue dans une prochaine étape de déploiement ;
- **macOS** : prévue dans une prochaine étape de distribution ;
- à ce stade, aucune conformité Apple ou publication sur l'App Store/App Store macOS n'est revendiquée.

### 2.1 Inclus

- accueil et carrousel ;
- Bible hors ligne et quatre traductions ;
- plans de lecture général et personnalisé ;
- historique et rappels de lecture ;
- événements et annonces ;
- direct, lecture LiveKit, qualité vidéo et archives YouTube ;
- formations et demandes d'inscription ;
- prière, don, témoignage, partage, visite et localisation ;
- groupes d'impact ;
- famille EGC et courrier membre ;
- connexion, demande d'adhésion, validation, profil et déconnexion ;
- thèmes clair/sombre, réglages de taille et personnalisation de l'accueil ;
- recherche locale et recherche d'annonces ;
- stockage local des préférences et de certaines progressions.

### 2.2 Hors périmètre actuel

- paiement réel entièrement intégré ;
- confirmation bancaire automatisée ;
- synchronisation cloud complète de toutes les progressions ;
- messagerie temps réel entre membres ;
- fonctionnement hors ligne complet pour les contenus dépendant de l'API ;
- garanties légales liées aux méthodes de paiement non documentées.

### 2.3 Administration

La partie administration est disponible sur la route web `/admin`. Elle est distincte de l'APK Android et fournit les fonctions suivantes :

- authentification administrateur avec session JWT ;
- tableau de bord général ;
- gestion des inscriptions et adhésions ;
- gestion des membres approuvés, en attente ou rejetés ;
- gestion des serviteurs et fonctions ecclésiales ;
- gestion des formations et des demandes ;
- gestion des dons et intentions de paiement ;
- gestion des visites prévues ;
- gestion des demandes de prière ;
- modération des témoignages, avec lecture audio lorsqu'un média est fourni ;
- gestion des annonces, formations, types, images et portraits d'orateur ;
- placement des annonces dans le carrousel ;
- gestion du direct privé, des autorisations membres, du titre, de la qualité et de la diffusion ;
- gestion des administrateurs et attribution des permissions ;
- changement du mot de passe administrateur ;
- thème clair/sombre de l'interface ;
- export Excel des données administratives ;
- mise en cache locale limitée des données pour l'affichage hors connexion ;
- pagination des listes volumineuses.

## 3. Acteurs

| Acteur | Droits |
|---|---|
| Visiteur | Accès à l'accueil limité, Bible, plans de lecture accessibles selon l'interface, visite, informations, inscription |
| Compte en attente | Accès conservé aux rubriques existantes jusqu'à décision de l'administration |
| Membre approuvé | Accès complet aux rubriques réservées selon l'état du compte |
| Compte rejeté | Accès limité à la Bible, aux visiteurs et au profil |
| Administrateur propriétaire | Accède à toutes les sections administratives |
| Administrateur autorisé | Accède uniquement aux sections pour lesquelles une permission lui est attribuée |

## 4. Architecture

- application native Android développée en Flutter/Dart ;
- rendu Material avec gestion des thèmes ;
- ressources bibliques et visuelles intégrées dans l'APK ;
- API HTTP Railway configurable par compilation ;
- stockage local avec SharedPreferences ;
- notifications locales avec timezone ;
- lecture LiveKit pour les directs ;
- WebView pour certains contenus intégrés ;
- partage natif, appels téléphoniques, cartes, courriel et liens externes.

## 5. Navigation

### 5.1 Barre principale visiteur

- Accueil ;
- Bible ;
- Visiteurs.

### 5.2 Barre principale membre approuvé

- Accueil ;
- Bible ;
- Dons ;
- Mon Profil.

### 5.3 Barre principale membre rejeté

- Bible ;
- Visiteurs ;
- Mon Profil.

## 6. Spécifications fonctionnelles

### 6.1 Accueil

- afficher les sections configurable par l'utilisateur ;
- afficher un carrousel avec annonces, direct, rappel biblique, verset, courrier ou état hors ligne ;
- afficher les cartes d'évangélisation disponibles ;
- afficher les statistiques de plan de lecture, Bible, partages et annonces ;
- conserver les contenus locaux en secours ;
- permettre l'ouverture de chaque rubrique ;
- afficher le compte à rebours du prochain direct selon le calendrier configuré ;
- masquer ou adapter les actions selon l'état de membre.

### 6.2 Bible

- proposer les versions Louis Segond 1910, Segond 21, Français courant 1997 et Bible du Semeur 2000 ;
- parcourir les testaments, livres, chapitres et versets ;
- rechercher dans l'ensemble du texte ;
- rechercher dans un chapitre ;
- marquer des favoris ;
- copier ou partager un verset ;
- conserver la progression de lecture par chapitre ;
- rester utilisable hors ligne grâce aux fichiers embarqués ;
- ouvrir un passage depuis un plan de lecture.

### 6.3 Plan de lecture général

- charger les 334 journées embarquées ;
- afficher deux lectures, matin et soir, sauf lorsqu'une journée ne prévoit aucune lecture ;
- sauvegarder les coches matin/soir ;
- suivre les versets lus dans chaque passage ;
- reprendre une lecture avec le dernier verset connu ;
- valider une journée seulement lorsque les exigences de l'écran sont remplies ;
- conserver les jours complétés ;
- afficher l'historique ;
- ouvrir les passages dans Bible Segond 21 ;
- garder les passages sans saut vers l'arrière de plan ;
- conserver la progression après fermeture de l'application.

### 6.4 Plan de lecture personnalisé

- proposer 16 thèmes : Amour, Guérison, Espoir, Peur, Stress, Perte, Joie, Orgueil, Anxiété, Colère, Dépression, Paix, Patience, Jalousie, Tentation et Doute ;
- afficher trois passages par thème ;
- conserver le thème actif ;
- cocher/décocher chaque passage ;
- conserver la progression séparée par thème ;
- afficher le nombre de passages lus.

### 6.5 Rappels de lecture

- permettre un rappel du matin ;
- permettre un rappel du soir ;
- mémoriser les heures choisies ;
- permettre l'activation/désactivation des rappels ;
- programmer des notifications locales Android ;
- annuler les notifications lorsque désactivées.

## 6.9 Administration web

- ouvrir `/admin` sur l'application web autorisée ;
- établir une session JWT après authentification ;
- afficher les indicateurs disponibles dans la vue d'ensemble ;
- limiter chaque administrateur aux permissions attribuées ;
- créer, modifier ou supprimer les annonces autorisées ;
- importer les images des annonces et portraits ;
- gérer les formations et leurs statuts ;
- consulter les adhésions, inscriptions, visites, prières, témoignages et dons ;
- modifier les statuts des demandes ;
- écouter les témoignages audio autorisés ;
- démarrer, reprendre ou arrêter un direct ;
- afficher les membres autorisés au direct privé ;
- gérer les autres administrateurs et leurs permissions ;
- changer le mot de passe administrateur ;
- exporter les données autorisées au format Excel ;
- terminer la session après déconnexion ;
- présenter les erreurs de serveur ou d'expiration de session.

### 6.6 Événements

- charger les annonces depuis l'API ;
- afficher les informations disponibles ;
- permettre la recherche ;
- ouvrir le détail d'une annonce ;
- ouvrir l'inscription lorsqu'il s'agit d'une formation ;
- utiliser un contenu local ou un état vide lorsque l'accès réseau échoue.

### 6.7 Direct

- afficher l'état du direct ;
- afficher un lecteur LiveKit lorsqu'un direct est actif ;
- permettre les contrôles utilisateur disponibles ;
- proposer une sélection de qualité ;
- afficher les prédications précédentes ;
- ouvrir les rediffusions ;
- proposer le lien vers la chaîne YouTube.

### 6.8 Formations

- afficher les formations disponibles ;
- afficher l'état des demandes ;
- permettre une demande d'inscription ;
- envoyer les informations via l'API ;
- annuler une demande lorsque la fonctionnalité serveur le permet ;
- rappeler les champs obligatoires.

### 6.9 Visiteurs

- présenter les informations utiles aux visiteurs ;
- permettre la planification d'une visite ;
- saisir date, adultes, enfants, besoins ou remarques ;
- envoyer la demande via l'API ;
- afficher les conditions générales accessibles.

### 6.10 Localisation

- afficher les églises disponibles ;
- présenter les adresses et coordonnées ;
- afficher une carte ;
- lancer un itinéraire externe ;
- permettre l'appel téléphonique ;
- conserver les informations essentielles hors ligne si elles sont intégrées.

### 6.11 Prière

- proposer une demande de prière ;
- proposer l'envoi anonyme ;
- fournir une prière du salut ;
- appeler l'API avec les informations nécessaires ;
- empêcher l'envoi hors connexion ou présenter une erreur exploitable.

### 6.12 Dons

- afficher les moyens disponibles : MTN, Airtel, PayPal, Visa ;
- enregistrer l'historique local lorsque disponible ;
- demander les informations nécessaires ;
- appeler l'API pour une demande de paiement ;
- indiquer clairement qu'un moyen non actif ne réalise pas réellement le paiement ;
- ne jamais afficher une confirmation de paiement non vérifiée.

### 6.13 Témoignages

- permettre une saisie texte ;
- permettre l'envoi anonyme ;
- permettre l'enregistrement vocal jusqu'à trois minutes ;
- téléverser le média via l'API ;
- présenter les résultats d'envoi.

### 6.14 Famille EGC

- charger les groupes d'impact disponibles ;
- afficher les détails utiles ;
- permettre les actions prévues par l'API ;
- présenter les erreurs réseau sans blocage.

### 6.15 Profil et adhésion

- permettre une demande de connexion ou de première adhésion ;
- demander les informations nécessaires ;
- conserver une session locale après validation ;
- vérifier périodiquement ou à l'ouverture l'état du compte ;
- distinguer membre approuvé, en attente et rejeté ;
- permettre la déconnexion ;
- permettre la mise à jour du profil et de la photo lorsque disponible ;
- restreindre les rubriques selon le statut.

### 6.16 Courrier membre

- charger les messages ou notifications du compte ;
- afficher l'état vide sans trace enregistrée ;
- permettre l'ouverture d'un élément ;
- conserver les jetons de suivi strictement nécessaires.

### 6.17 Partage et invitation

- proposer WhatsApp, Facebook, message et Gmail ;
- demander une confirmation avant l'action ;
- enregistrer la progression quotidienne locale ;
- présenter le progrès complet du défi de partage ;
- refuser une donnée locale illisible.

### 6.18 Réglages

- ajuster la taille des écrits ;
- ajuster la taille des rubriques ;
- ajuster la taille des cartes statistiques ;
- choisir les couleurs propres aux cartes ;
- masquer ou afficher les images ;
- modifier l'ordre des rubriques ;
- activer/désactiver le thème sombre selon les préférences disponibles ;
- réinitialiser les réglages après confirmation.

## 7. Exigences non fonctionnelles

| ID | Exigence | Cible |
|---|---|---|
| ENF-01 | Android | Android pris en charge par l'APK généré |
| ENF-01B | iOS et macOS | À qualifier lors du déploiement Apple ; hors périmètre de cette recette |
| ENF-02 | Responsive | Supports téléphones standards et faible largeur |
| ENF-03 | Hors connexion | Bible, contenus embarqués et progression locale disponibles |
| ENF-04 | Temps | Lancement et navigation fluides sur téléphone cible |
| ENF-05 | Performance | Pas de blocage visible lors des changements d'écran |
| ENF-06 | Accessibilité | Libellés, contrastes, zones tactiles et navigation cohérente |
| ENF-07 | Persistance | SharedPreferences conserve les choix locaux |
| ENF-08 | Sécurité | Tokens stockés localement ; pas de secret dans l'interface |
| ENF-09 | Confidentialité | Pas d'envoi non justifié des données locales |
| ENF-10 | Résilience | Erreurs API lisibles sans plantage |
| ENF-11 | Maintenabilité | Configuration API centralisée |
| ENF-12 | Compilabilité | APK release générable depuis le projet Flutter |

## 8. Règles de données

- les préférences sont stockées dans SharedPreferences ;
- les versions bibliques sont embarquées dans les assets ;
- les plans de lecture utilisent les identifiants JSON embarqués ;
- les entrées de progression invalides doivent être ignorées ;
- les contenus API doivent être isolés des données locales ;
- les sessions membres ne doivent pas être exposées dans les journaux ;
- les médias temporaires doivent être nettoyés après transfert ;
- les statuts de paiement ne peuvent être validés que via le résultat serveur contrôlé.

## 9. Traçabilité des tests

Les tests automatisés actuellement présents couvrent notamment :
- thème clair/sombre ;
- direct et qualité ;
- rappels ;
- partage ;
- statistiques ;
- lecture planifiée ;
- Bible ;
- visiteurs ;
- adhésion ;
- membres ;
- courrier ;
- réglages ;
- dons ;
- événements ;
- formations ;
- connexion.

## 10. Critères d'acceptation

Un lot est accepté si :

- l'APK s'installe et démarre ;
- tous les parcours Haute sont réussis sur le téléphone ;
- les tests Flutter existants passent ;
- l'analyse Flutter ne présente aucune erreur ;
- aucune perte de progression locale n'est constatée ;
- aucun plantage n'est observé ;
- les états hors ligne requis restent utilisables ;
- les API indisponibles présentent un retour lisible ;
- les preuves sont jointes au procès-verbal.

## 11. Approbation du document

| Fonction | Nom | Décision | Signature | Date |
|---|---|---|---|---|
| Rédacteur | Divin Ken | Établi | __________________ | ____ / ____ / ______ |
| Responsable métier | Monsieur Steeven Mounzeo | Approuvé / À revoir | __________________ | ____ / ____ / ______ |
| Responsable technique | Monsieur Elie Batsimba | Approuvé / À revoir | __________________ | ____ / ____ / ______ |
