# Cahier des charges fonctionnel et technique

## Application mobile EGC — Flutter / Android

| Information | Valeur |
|---|---|
| Version du cahier des charges | 1.2 — version consolidée |
| Date | 24 décembre 2026 |
| Produit | EGC — Église Glorieuse du Christ |
| Plateforme principale | Application Flutter pour Android (APK) |
| Version applicative de référence | 1.3.25 — code 2038 |
| Rédacteur | Divin Ken |
| Demandeur / responsable métier | Monsieur Steeven Mounzeo |
| Responsable technique | Monsieur Elie Batsimba |
| Statut | Spécification cible à valider et à utiliser pour les évolutions et la recette |

> Ce document décrit les besoins et critères attendus. Il ne constitue pas une preuve
> que chaque exigence est déjà implémentée ni une homologation de l'application.
> Les résultats de recette et les réserves techniques restent consignés dans un
> procès-verbal distinct.

## 1. Objet et objectifs

Le présent cahier des charges définit le périmètre, les comportements, les règles
métier, les exigences techniques et les critères de recette de l'application mobile
EGC. Il consolide le cahier des charges Flutter v1.1 du 12 décembre 2026 et les
évolutions demandées depuis cette version.

L'application doit permettre :

- aux visiteurs de consulter les contenus accessibles sans compte ;
- aux membres de participer aux activités et de retrouver leur profil et leur
  progression ;
- aux administrateurs de gérer les membres, les demandes, les publications et les
  communications depuis l'interface d'administration autorisée ;
- de garder l'application utile en cas de réseau lent ou momentanément indisponible,
  sans présenter comme réussie une opération qui n'a pas été confirmée par le serveur.

### 1.1 Principes de spécification

- **MUST / doit** : exigence nécessaire à l'acceptation.
- **SHOULD / devrait** : exigence importante, à livrer sauf dérogation validée.
- **P1** : priorité de mise en service ; **P2** : priorité suivante ; **P3** :
  amélioration planifiée.
- Les données de compte et les décisions d'accès sont toujours déterminées par le
  serveur. Les choix d'affichage et les progressions non sensibles peuvent être
  conservés localement et synchronisés.

## 2. Périmètre

### 2.1 Inclus

- Application Android Flutter : accueil, navigation, Bible, plans de lecture,
  rappels, actualités et événements, directs et rediffusions, formations, visiteurs,
  prières, témoignages, dons, groupes, courrier membre, profil, partage et réglages.
- Authentification, création et récupération de compte, statut d'adhésion, photo de
  profil et synchronisation des activités associées au compte.
- Parcours d'inscription pour soi-même ou pour une autre personne, lorsque le module
  concerné accepte un bénéficiaire.
- Interface d'administration web et API qui alimentent l'application : membres,
  fonctions, demandes, publications, inscriptions, communication, présence et
  permissions administratives.
- Tests, sécurité, confidentialité, performance, distribution APK et critères de
  validation.

### 2.2 Hors périmètre ou à confirmer

- Publication iOS, macOS ou App Store : étape future, non couverte par la recette
  Android.
- Paiement bancaire automatisé : l'application ne doit annoncer un paiement comme
  confirmé qu'après confirmation vérifiable du prestataire.
- Choix définitif des prestataires de notifications push, de diffusion vidéo et de
  paiement : à confirmer selon les contrats et la disponibilité dans les pays visés.
- Les informations d'église qui ne sont pas fournies (horaires, adresses, personnes
  de contact, durées, règles d'accueil) doivent être renseignées et validées par la
  direction avant publication.

### 2.3 Composants

1. **APK Android** : application destinée aux visiteurs, membres et serviteurs.
2. **API et stockage serveur** : authentification, autorisations, demandes,
   publications et synchronisation.
3. **Administration web** : outil réservé aux administrateurs autorisés. Elle ne
   remplace pas l'application mobile et ne doit pas exposer les écrans d'administration
   aux visiteurs.
4. **Services externes** : notifications, cartographie, médias et paiements, selon
   les fonctionnalités activées.

## 3. Acteurs et droits

| Acteur / état | Accès fonctionnel |
|---|---|
| Visiteur non connecté | Accueil public, Bible et rubriques explicitement publiques, dont la rubrique Visiteurs. |
| Compte en attente de décision | Accès conservé aux rubriques de l'application jusqu'à décision administrative, conformément au comportement demandé. |
| Membre approuvé | Accès aux rubriques membre autorisées et aux fonctions liées à son compte. |
| Compte refusé / accès révoqué | Accès limité à la Bible, Visiteurs et Mon profil. L'état peut être modifié ultérieurement par un administrateur autorisé. |
| Serviteur | Droits d'un membre approuvé, auxquels s'ajoutent les fonctions attribuées par la direction. |
| Administrateur autorisé | Accès aux seules sections d'administration couvertes par ses permissions. |
| Administrateur propriétaire | Gestion des administrateurs, des permissions et des paramètres globaux. |

**Règle d'autorité :** le serveur vérifie les permissions à chaque opération
administrative. Masquer un bouton dans l'interface ne suffit pas à protéger une
opération.

## 4. Parcours principaux

### 4.1 Première connexion / adhésion

1. La personne reçoit un identifiant ou nom de compte et un code EGC à usage unique
   transmis par l'administration.
2. Elle saisit ces éléments dans l'application.
3. Si le code est valide, l'application demande la création d'un mot de passe et sa
   confirmation. La personne peut afficher ou masquer chaque saisie.
4. La personne ajoute sa photo de profil et les renseignements requis qui manquent.
5. L'administration examine l'adhésion et valide ou refuse la demande.
6. La décision est synchronisée dans l'application et présentée clairement à la
   personne. La direction peut modifier le statut ultérieurement.

### 4.2 Inscription ou demande par un membre connecté

Avant d'afficher un formulaire, l'application présente des choix explicites :

- **M'inscrire / faire la demande pour moi** : les informations déjà enregistrées
  dans le profil sont préremplies et ne sont pas redemandées. L'action peut être
  envoyée directement si tous les champs obligatoires sont disponibles.
- **Inscrire / faire la demande pour quelqu'un d'autre** : un formulaire recueille
  uniquement les informations nécessaires sur le bénéficiaire.

Si une donnée obligatoire manque au profil du membre, l'application ne demande que
cette donnée manquante. Elle ne réaffiche pas un formulaire complet inutilement.
Pour une personne non connectée, le formulaire public reste disponible avec les
champs strictement requis par le module.

### 4.3 Décision administrative

- L'approbation, le refus ou le changement d'une fonction est enregistré côté
  serveur.
- Le statut et les droits mobiles sont mis à jour sans que la personne ait à fermer
  l'application.
- Le refus d'une demande de fonction affiche exactement :

  **« Votre demande de fonction a été rejetée. Veuillez vous rapprocher de la direction. »**

- Le refus d'une adhésion est présenté comme un refus d'adhésion et ne doit pas être
  confondu avec le refus d'une fonction.
- Toute modification d'accès est horodatée et attribuée à l'administrateur
  responsable.

## 5. Exigences fonctionnelles

### 5.1 Navigation et session

| ID | Priorité | Exigence et critère d'acceptation |
|---|---|---|
| FR-NAV-01 | P1 | Chaque ouverture d'écran interne est ajoutée à une pile de navigation cohérente. Le bouton Retour Android et le bouton Retour de l'écran ferment d'abord l'écran courant et ramènent à l'écran précédent, sans perdre les saisies non soumises. |
| FR-NAV-02 | P1 | Les retours successifs remontent la pile jusqu'à l'accueil / menu principal. À la racine, le comportement est celui d'une sortie Android normale; une fermeture accidentelle ne doit pas être déclenchée par un bouton de retour interne. |
| FR-NAV-03 | P1 | Les changements de module ne créent pas de copies inutiles du même écran dans la pile. L'état de défilement est conservé lorsque l'utilisateur revient à une liste. |
| FR-SESSION-01 | P1 | Une action « Se déconnecter » demande confirmation. « Annuler » conserve la session et l'écran; « Confirmer » invalide la session locale, nettoie les jetons et revient aux accès visiteur (Bible et Visiteurs). |
| FR-SESSION-02 | P1 | L'expiration de session ou une erreur d'authentification est signalée clairement. L'application ne fait pas croire que la personne est connectée si le serveur a refusé la session. |

### 5.2 Actualités, événements et rafraîchissement

| ID | Priorité | Exigence et critère d'acceptation |
|---|---|---|
| FR-CONT-01 | P1 | Actualités, annonces, événements et formations proviennent de l'API avec un état de chargement, un état vide et un message d'erreur compréhensible. |
| FR-CONT-02 | P1 | L'application actualise ces contenus sans exiger sa fermeture : à l'ouverture du module, au retour au premier plan et périodiquement lorsque l'application reste au premier plan. La fréquence initiale proposée est de 60 secondes, paramétrable côté application. |
| FR-CONT-03 | P1 | Le rafraîchissement en arrière-plan ne réinitialise pas le défilement, ne ferme pas la fiche ouverte et ne remplace pas une saisie en cours. Les changements visibles sont intégrés sans flash d'écran. |
| FR-CONT-04 | P1 | En réseau indisponible, les derniers contenus déjà reçus peuvent être affichés avec leur date de dernière mise à jour. L'application indique qu'ils peuvent être anciens et propose une nouvelle tentative. |
| FR-CONT-05 | P2 | Les réponses identiques utilisent les mécanismes HTTP de cache/validation disponibles (ETag ou équivalent). Les tentatives s'espacent en cas d'erreur répétée et cessent lorsque l'application passe en arrière-plan. |

### 5.3 Comptes, profil et statut membre

| ID | Priorité | Exigence et critère d'acceptation |
|---|---|---|
| FR-AUTH-01 | P1 | Une personne peut soumettre une première demande d'adhésion avec les champs requis et sa photo. L'administration peut aussi créer la fiche d'une personne et préparer son accès. La photo est visible aux administrateurs autorisés dans la liste des demandes / membres. |
| FR-AUTH-02 | P1 | Un code EGC d'activation est à usage unique, associé au compte attendu et à une durée d'expiration. La création ou la réinitialisation d'un mot de passe n'est permise qu'après validation du code. |
| FR-AUTH-03 | P1 | À la première connexion, la personne choisit et confirme son mot de passe. Elle peut afficher/masquer la saisie; l'application indique les règles de mot de passe sans révéler le mot de passe. |
| FR-AUTH-04 | P1 | L'application permet une récupération de compte par un parcours qui vérifie l'identité par un canal autorisé. Après récupération, les activités synchronisées du compte sont restaurées. |
| FR-AUTH-05 | P1 | Le profil comporte les champs nécessaires aux parcours (identité et coordonnées, photo et informations complémentaires validées par la direction). Les champs non requis restent facultatifs. |
| FR-STATUT-01 | P1 | Les états « en attente », « approuvé » et « refusé / révoqué » sont distincts et fournis par le serveur. L'application affiche un avis après une décision et applique les droits correspondants. |
| FR-STATUT-02 | P1 | Après refus ou révocation, l'accès aux espaces réservés est bloqué dès réception de la décision; Bible, Visiteurs et Mon profil restent accessibles. |
| FR-STATUT-03 | P1 | Un compte approuvé peut être rétrogradé puis réapprouvé par un administrateur autorisé. Le changement n'est pas définitif; chaque transition conserve son historique. |

### 5.4 Inscriptions et actions « pour moi / pour une autre personne »

| ID | Priorité | Exigence et critère d'acceptation |
|---|---|---|
| FR-INS-01 | P1 | Pour un utilisateur connecté, la page d'entrée d'une inscription présente d'abord les actions « M'inscrire » et « Inscrire quelqu'un d'autre » (libellés adaptés au module). Aucun formulaire complet n'est affiché avant le choix. |
| FR-INS-02 | P1 | « M'inscrire » utilise les informations du profil. Seuls les champs obligatoires absents sont demandés, puis la demande est soumise avec un accusé de réception serveur. |
| FR-INS-03 | P1 | « Inscrire quelqu'un d'autre » ouvre le formulaire du bénéficiaire, collecte ses informations minimales et lie la demande au compte de la personne qui la crée sans confondre les deux identités. |
| FR-INS-04 | P1 | Le comportement s'applique aux formations, événements et autres inscriptions qui prennent une identité de participant. Pour les prières, témoignages et dons, les données du compte sont réutilisées; une identité de bénéficiaire n'est demandée que si l'utilisateur choisit explicitement une action pour autrui. |
| FR-INS-05 | P1 | Chaque soumission est protégée contre le double-clic et les répétitions réseau. L'application affiche « envoyé » seulement après confirmation serveur, sinon elle conserve l'état « à réessayer » et explique la situation. |

### 5.5 Visiteurs et planification d'une visite

- Pour une personne non connectée, la rubrique propose **« Planifier ma visite »**
  et un formulaire court.
- Pour une personne connectée, l'action dédiée à un tiers est libellée
  **« Planifier la visite de quelqu'un d'autre »**. Le parcours connecté commence
  par des choix d'action et non par un formulaire personnel vide.
- La visite peut recueillir : prénom, moyen de contact utile, date envisagée, nombre
  de personnes adultes / enfants et besoin d'accueil particulier. La direction peut
  rendre certains champs obligatoires après validation.
- L'application montre les informations disponibles sur l'accueil, les horaires,
  l'adresse et l'itinéraire. Elle n'invente pas les horaires, services ou conditions
  d'accessibilité non fournis.
- Après envoi confirmé, un message de confirmation indique la prochaine étape et les
  coordonnées d'accueil validées.

### 5.6 Administration des adhésions, fonctions et inscriptions

| ID | Priorité | Exigence et critère d'acceptation |
|---|---|---|
| FR-ADMIN-01 | P1 | Les administrateurs autorisés peuvent rechercher, filtrer et consulter les adhésions, les inscriptions, les formations, les visites, les prières, les témoignages et les intentions de don selon leurs droits. |
| FR-ADMIN-02 | P1 | Une adhésion ou une demande de fonction peut être approuvée ou refusée avec un motif interne. Le motif interne n'est pas exposé à la personne sans validation de la direction. |
| FR-ADMIN-03 | P1 | Le refus d'une demande de fonction déclenche le message exact spécifié en 4.3. Un refus d'adhésion déclenche un message distinct. |
| FR-ADMIN-04 | P1 | L'administrateur peut modifier le statut d'un membre ou d'une fonction après une décision antérieure. La décision mise à jour est propagée dans l'application et inscrite dans le journal d'audit. |
| FR-ADMIN-05 | P1 | L'administrateur peut créer une fiche et préparer un compte pour une personne; le futur utilisateur définit lui-même son mot de passe à la première activation. Un mot de passe en clair n'est jamais transmis ou visible dans l'administration. |
| FR-ADMIN-06 | P1 | Les rôles administratifs sont limités par permissions. Toute modification ou export de données sensibles est refusé côté serveur si la permission manque. |
| FR-ADMIN-07 | P2 | Les listes volumineuses sont paginées et proposent recherche/tri sans télécharger tout le registre sur le téléphone. |

### 5.7 Courrier collectif et présence

- L'administration peut envoyer un courrier / message interne à tous les membres et
  serviteurs ou à un sous-ensemble filtré par statut et fonction.
- Avant envoi, l'écran présente le nombre de destinataires, les filtres choisis, le
  contenu et une confirmation explicite. L'administrateur peut annuler.
- Le serveur conserve l'auteur, la date, la cible, le contenu et l'état d'envoi
  conformément à la politique de conservation validée. Les destinataires voient le
  courrier dans l'application et peuvent recevoir une notification si ce service est
  activé.
- L'administration autorisée peut voir si un compte est actuellement en ligne et sa
  dernière présence connue. La présence n'est jamais publique.
- Le statut en ligne repose sur un signal de session récent; après perte de réseau ou
  déconnexion, il expire automatiquement. L'indicateur n'est pas une garantie de
  lecture ou de disponibilité de la personne.

### 5.8 Suppression et archivage d'un membre / serviteur

- Un administrateur disposant du droit dédié peut désactiver ou supprimer un compte.
- L'action exige une confirmation récapitulant la personne concernée et les effets
  sur son accès. La suppression en masse n'est pas autorisée par défaut.
- L'archivage / désactivation est l'action courante recommandée. L'effacement
  définitif des données personnelles exige une permission spécifique et le respect
  des obligations de conservation, de sécurité, de comptabilité et de protection des
  données.
- Toute suppression est journalisée sans conserver dans le journal les secrets ou
  informations personnelles inutiles. Le comportement sur les inscriptions,
  courriers et pièces comptables doit être défini avant activation de l'effacement
  définitif.

### 5.9 Modules fonctionnels

Les modules ci-dessous conservent les fonctions existantes décrites en v1.1; toute
modification d'un contenu spirituel ou éditorial doit être approuvée par la direction.

| Module | Exigences principales |
|---|---|
| Accueil | Carrousel d'annonces et contenus disponibles, accès aux rubriques, raccourcis adaptés au statut du compte, état hors ligne clairement indiqué et personnalisation autorisée. |
| Bible | Louis Segond 1910, Segond 21, Français courant 1997 et Bible du Semeur 2000; navigation livres / chapitres / versets, recherche, favoris, copie/partage et lecture hors ligne. |
| Plans de lecture | Plan général de 334 jours, progressions matin/soir lorsque prévues, suivi de passage et reprise, historique; plan personnalisé de 16 thèmes avec progression séparée. Les règles exactes restent celles des contenus éditoriaux validés. |
| Rappels | Choix d'heures matin/soir, activation, désactivation, programmation locale et annulation des notifications désactivées. |
| Actualités / événements | Liste et détail venant de l'API, recherche et filtres disponibles, ouverture d'inscription selon statut et actualisation sans redémarrage (FR-CONT). |
| Direct / rediffusions | État disponible, lecture prise en charge par le fournisseur validé, choix de qualité lorsqu'offert, archives et liens externes clairement identifiés. Une vidéo non lue ne doit pas être présentée comme lue. |
| Formations | Publication par l'administration, état de disponibilité, détail, inscription de soi / d'un tiers, liste d'inscrits réservée aux administrateurs autorisés. |
| Prières | Demande personnelle ou, si choisi, pour un tiers; option anonyme si autorisée; message de confirmation après acceptation serveur; option « prière du salut ». |
| Témoignages | Envoi texte, option anonyme si autorisée, audio facultatif jusqu'à trois minutes, consentement avant publication/écoute par l'administration, statuts de modération visibles selon le parcours. |
| Dons | Moyens configurés par l'église; intention ou statut de paiement distinct; montant et coordonnées demandés uniquement au moment nécessaire; aucune réussite de paiement fictive. |
| Famille EGC / groupes | Consultation des groupes publiés et des actions auxquelles le compte a droit; erreur réseau lisible. |
| Localisation / visiteurs | Adresses validées, appel et itinéraire externe si disponibles, informations d'accueil fournies par la direction. |
| Courrier membre | Réception et consultation des messages liés au compte, état vide, notification si autorisée. |
| Partage | Partage natif des contenus permis; consentement avant ouverture d'une application externe; suivi local des défis si prévu. |
| Profil / préférences | Photo, données de profil, thèmes clair/sombre, taille des textes et réglages visuels; réglages inutiles aux tâches ne bloquent pas la navigation. |

## 6. Synchronisation et règles de données

### 6.1 Données principales

Le modèle logique comprend au minimum :

- **Compte** : identifiant serveur, nom de compte, coordonnées nécessaires,
  empreinte de mot de passe (serveur uniquement), statut et dates de création /
  modification.
- **Profil** : nom affiché, photo, coordonnées déclarées et consentements requis.
- **Fonction** : libellé géré par l'église, demande, décision, auteur de décision et
  historique.
- **Inscription / demande** : module, demandeur connecté, bénéficiaire éventuel,
  statut, date, informations strictement nécessaires et référence au consentement.
- **Contenu publié** : actualité, événement, formation, annonce, date de mise à jour
  et état de publication.
- **Message** : auteur administratif, filtres / destinataires, date et état de
  livraison.
- **Présence** : compte, dernière activité et expiration; durée de conservation
  courte et définie.
- **Progression** : compte, module, identifiant d'élément, état et date de
  modification.
- **Journal d'audit** : acteur, opération, objet, horodatage et résultat, avec
  minimisation des données.

### 6.2 Synchronisation des progressions

- Une personne connectée retrouve les progressions et activités associées à son
  compte après réinstallation ou récupération de compte.
- Bible téléchargée, plans de lecture, favoris, préférences et autres éléments
  explicitement retenus sont synchronisés selon leur disponibilité serveur.
- En cas de conflit, les statuts de compte et de demandes sont décidés par le serveur.
  Pour les progressions utilisateur, l'application fusionne les éléments compatibles
  à partir de leur date de modification et n'efface pas silencieusement une lecture
  déjà validée.
- Les actions créées hors connexion sont mises en attente localement uniquement si
  leur nature le permet. Elles restent « non envoyées » jusqu'à confirmation du
  serveur; les opérations sensibles ne sont jamais simulées.

## 7. Exigences techniques et non fonctionnelles

| ID | Domaine | Exigence / cible |
|---|---|---|
| ENF-01 | Plateforme | Android est la plateforme prioritaire. La matrice exacte des versions Android prises en charge doit être publiée avec chaque APK et vérifiée sur l'appareil cible. Le TECNO CAMON 50 PRO sous Android 16 sert de référence de recette disponible. |
| ENF-02 | Navigation | Les écrans s'adaptent aux tailles de téléphone prises en charge; le contenu ne déborde pas lorsque le clavier est ouvert. |
| ENF-03 | Accessibilité | Contraste lisible, tailles de texte accessibles, libellés accessibles, zones tactiles adaptées et comportement Retour prévisible. Les animations respectent la préférence de réduction de mouvement de l'appareil. |
| ENF-04 | Réseau | API configurée de manière centralisée, HTTPS en production, délais et reprises bornés, erreurs lisibles et aucune dépendance au réseau pour les contenus intégrés annoncés comme hors ligne. |
| ENF-05 | Rafraîchissement | Les contenus se rafraîchissent lorsque l'application est au premier plan; aucun polling continu lorsque l'application est en arrière-plan. La fréquence initiale proposée de 60 secondes est à valider par le responsable technique. |
| ENF-06 | Performance mobile | Pagination des listes, chargement progressif des images et médias, cache borné, libération des ressources vidéo/audio et absence de fuite ou de blocage lors d'une navigation répétée. |
| ENF-07 | Performance API | Objectif de recette de charge : jusqu'à 2 000 requêtes simultanées sur un environnement représentatif. Cibles proposées : P95 inférieur à 2 s pour les lectures usuelles, inférieur à 3 s pour les écritures usuelles et moins de 1 % d'erreurs serveur hors réponses métier attendues. Le rapport de charge doit préciser le débit, la durée, la répartition des endpoints et les ressources du déploiement. |
| ENF-08 | Faible mémoire | Les listes volumineuses et médias sont chargés à la demande; l'application doit se rétablir d'une reprise Android après suspension sans perdre une demande déjà saisie. Les appareils de faible mémoire doivent être inclus dans la matrice de recette si leur prise en charge est annoncée. |
| ENF-09 | Sécurité | Autorisation serveur par rôle, mots de passe hachés côté serveur, codes d'activation à usage unique, limitation des tentatives, jetons protégés et invalidés à la déconnexion. Aucun secret ou jeton ne figure dans les logs, captures ou rapports. |
| ENF-10 | Confidentialité | Consentement adapté au but, collecte minimale, visibilité limitée par rôle, politique de conservation et procédure d'effacement validées par l'église. Les coordonnées des tiers ne sont pas réutilisées pour d'autres usages sans base et consentement appropriés. |
| ENF-11 | Robustesse | Une erreur réseau, un contenu manquant, un jeton expiré ou un média indisponible ne doit pas faire planter l'application ni produire un message de succès trompeur. |
| ENF-12 | Compatibilité | Toute mise à jour conserve les données utilisateur compatibles ou explique avant migration destructive l'effet et la possibilité de restauration. |
| ENF-13 | Maintenabilité | Code Flutter/Dart, configuration d'API distincte des secrets, tests automatisés des règles métier et procédure de build reproductible. |
| ENF-14 | Exploitation | Journaux serveur horodatés et filtrables, métriques de santé API, alertes d'indisponibilité et procédure de sauvegarde / restauration des données. |

> Les valeurs de charge, de latence et de fréquence sont des cibles de conception à
> faire confirmer par le responsable technique et l'hébergeur; elles ne décrivent pas
> une performance déjà mesurée.

## 8. Interface et contenus

- La charte est cohérente avec l'identité EGC et doit rester lisible en thème clair et
  sombre.
- Les libellés de statut (« en attente », « approuvé », « refusé ») ne reposent pas
  uniquement sur une couleur.
- Les écrans d'inscription demandent d'abord une décision pour soi / pour un tiers;
  les champs ne sont montrés qu'après ce choix.
- Les messages de confirmation, refus, erreur et hors ligne sont rédigés en français
  simple et ne divulguent pas d'information administrative interne.
- Les images de profil et de témoignage font l'objet d'un contrôle de taille, de type
  et de droit d'accès. Les médias privés ne sont pas accessibles par une URL publique
  non protégée.
- Les textes religieux, annonces, horaires et informations pratiques sont publiés
  par des personnes autorisées; le cahier des charges ne crée ni ne certifie leur
  contenu.

## 9. Interface d'administration et règles de sécurité

L'administration web doit conserver les fonctions métiers validées en v1.1 et
respecter au minimum les exigences suivantes :

1. Authentification administrateur et permissions appliquées sur l'API.
2. Tableau de bord et listes paginées des membres, demandes, fonctions, formations,
   annonces, visites, prières, témoignages et dons.
3. Création / mise à jour de membre et photo; approbation, refus ou révocation de
   statut; gestion des fonctions.
4. Création et modification des annonces et formations, gestion des images et
   portraits autorisés, choix des contenus publiés dans le carrousel.
5. Gestion du direct : état, démarrage / reprise / arrêt, accès au direct privé et
   options de diffusion disponibles.
6. Prévisualisation du courrier collectif, filtres par statut / fonction et
   confirmation avant envoi.
7. Présence en ligne / dernière présence visible uniquement aux rôles autorisés.
8. Gestion des autres administrateurs et de leurs permissions par un rôle autorisé;
   modification du mot de passe sans jamais afficher le mot de passe existant.
9. Archivage et suppression soumis aux règles de l'article 5.8.
10. Journal d'audit pour les opérations d'accès, les changements de statut, les
    exports et les suppressions.
11. Déconnexion, expiration de session et erreurs de serveur signalées sans laisser
    apparaître un écran d'administration autorisé après expiration.

Les exports Excel sont limités aux données nécessaires, disponibles uniquement aux
rôles autorisés et journalisés. Les fichiers exportés doivent être protégés contre la
formule malveillante dans les cellules et les liens publics accidentels.

## 10. API et intégrations

- L'API définit des contrats documentés et versionnés pour l'authentification, les
  profils, les statuts, les contenus, les demandes, les inscriptions, les courriers,
  les progressions et l'administration.
- Les opérations d'écriture acceptent une clé d'idempotence ou une protection
  équivalente contre les doubles soumissions.
- Les dates sont transportées dans un format explicite avec fuseau défini; l'affichage
  localise les dates sans modifier l'instant enregistré.
- Les listes utilisent pagination et filtres côté serveur.
- Les notifications de changement de statut peuvent utiliser une notification push;
  l'application actualise aussi l'état au premier plan et après retour réseau afin
  qu'un push manqué ne bloque pas la mise à jour.
- Chaque intégration (vidéo, carte, paiement, courriel) possède un état
  « disponible / indisponible / non configuré » visible et testable.

## 11. Tests et critères de recette

### 11.1 Conditions générales d'acceptation

Un lot est accepté lorsque :

- l'APK de release s'installe et démarre sur la matrice Android annoncée ;
- chaque exigence P1 applicable est démontrée par un test reproductible ;
- les tests Flutter et l'analyse statique prévus sont exécutés et leurs échecs sont
  documentés; aucun échec n'est présenté comme réussi ;
- les décisions de compte de l'administration sont répercutées sur le téléphone
  ouvert, sans fermeture de l'application ;
- les formulaires ne redemandent pas les données déjà disponibles pour un utilisateur
  connecté et l'inscription d'un tiers n'associe pas ses données au profil du
  demandeur ;
- aucun contenu réservé n'est accessible à un compte refusé après synchronisation
  de son état ;
- l'actualisation des actualités et événements fonctionne pendant que l'application
  reste au premier plan et respecte le cache hors connexion ;
- les erreurs réseau et paiements non confirmés ne produisent pas de succès fictif ;
- un test de charge rend compte du comportement jusqu'à la cible de 2 000 requêtes
  simultanées, ou documente explicitement l'écart et le plan de correction ;
- les preuves de recette correspondent au comportement effectivement observé.

### 11.2 Scénarios de recette P1

| Test | Scénario | Résultat attendu |
|---|---|---|
| REC-NAV-01 | Ouvrir trois rubriques puis utiliser Retour Android plusieurs fois. | Retour à chaque écran précédent puis à l'accueil; pas de pile dupliquée ni de perte de données saisies non soumises. |
| REC-SESSION-01 | Appuyer sur « Se déconnecter », choisir Annuler puis recommencer et confirmer. | Annuler garde la session; confirmer nettoie la session et revient aux accès visiteur. |
| REC-CONT-01 | Garder l'application ouverte pendant une publication d'actualité ou d'événement. | Le nouveau contenu apparaît après le prochain rafraîchissement prévu sans quitter l'APK ni perdre le contexte de navigation. |
| REC-AUTH-01 | Créer un compte, saisir un code valide, définir/confirmer un mot de passe et ajouter une photo. | Activation valide; photo visible aux administrateurs autorisés; code réutilisé refusé. |
| REC-STATUT-01 | Refuser une adhésion puis révoquer un compte déjà approuvé. | Avis adapté au motif; accès limité à Bible, Visiteurs et Profil dès synchronisation. |
| REC-FONCTION-01 | Refuser une demande de fonction dans l'administration. | Le membre reçoit le texte de refus exact du paragraphe 4.3; l'adhésion n'est pas confondue avec la fonction. |
| REC-INS-01 | Membre connecté choisit « M'inscrire » à une formation avec profil complet. | Inscription sans formulaire personnel redondant; confirmation seulement après réponse serveur. |
| REC-INS-02 | Membre connecté choisit « Inscrire quelqu'un d'autre ». | Formulaire tiers minimal; l'inscription identifie distinctement demandeur et bénéficiaire. |
| REC-VIS-01 | Ouvrir Visiteurs comme personne connectée et comme visiteur anonyme. | Le libellé connecté « Planifier la visite de quelqu'un d'autre » est présent; parcours anonyme disponible; aucune fausse confirmation. |
| REC-SYNC-01 | Modifier progression hors ligne, reconnecter puis récupérer le compte sur une installation compatible. | Progression restaurée ou fusionnée sans perte silencieuse; erreurs de conflit visibles si une intervention est requise. |
| REC-ADMIN-01 | Un administrateur sans permission tente d'exporter ou modifier un compte. | API refuse l'opération et enregistre l'événement autorisé; aucun changement effectué. |
| REC-COMM-01 | Préparer un courrier avec filtre par fonction, prévisualiser puis annuler ou envoyer. | Destinataires vérifiables; annulation sans envoi; envoi journalisé et affiché aux destinataires prévus. |
| REC-PRES-01 | Consulter la présence depuis un rôle autorisé et un rôle non autorisé. | Présence / dernière présence visible uniquement au rôle autorisé; l'état expire après déconnexion ou délai. |
| REC-DEL-01 | Tenter d'archiver puis de supprimer définitivement un membre. | Confirmation explicite et permission dédiée; trace d'audit; données conservées ou effacées selon la politique approuvée. |
| REC-LOAD-01 | Exécuter le plan de charge convenu sur un environnement représentatif. | Rapport avec volume, durée, latences P50/P95/P99, taux d'erreur, limites atteintes et recommandations. |

## 12. Livrables attendus

- APK Android de release avec numéro de version, code, architecture et compatibilité
  publiés.
- Sources Flutter, API et administration web nécessaires à la maintenance.
- Contrats / documentation des endpoints et paramètres de déploiement, sans secret
  réel dans le dépôt.
- Plan et résultats des tests automatisés, tests manuels et test de charge.
- Guide administrateur : statuts, fonctions, courriers, présence, suppression et
  gestion des demandes.
- Politique de confidentialité, texte de consentement et règles de conservation
  validés par la direction avant mise en production des formulaires.
- Notes de version et procédure de mise à jour / retour arrière de l'APK et de l'API.
- Procès-verbal de recette séparé du présent cahier des charges.

## 13. Hypothèses et décisions à valider

Ces points sont explicitement ouverts; ils ne doivent pas être inventés dans le code
ou dans les communications aux membres :

1. Fréquence définitive d'actualisation au premier plan (60 secondes proposée) et
   fournisseur de notification push.
2. Versions Android minimales / maximales prises en charge, taille maximale et types
   de fichiers photo / audio.
3. Durée de validité du code EGC, canal de délivrance et procédure de remplacement.
4. Liste officielle des fonctions, statuts, champs d'inscription et administrateurs
   pouvant décider d'un refus ou d'une suppression.
5. Politique de conservation, anonymisation et effacement des comptes, courriers,
   témoignages, paiements et journaux.
6. Sens exact de la cible « 2 000 requêtes simultanées » : modèle de charge, durée,
   débit soutenu, endpoints et ressources de l'hébergement.
7. Horaires, adresses, accessibilité, contact et programme d'accueil des visiteurs.
8. Prestataires vidéo, paiement, courrier et notifications, pays couverts et règles
   de confirmation.
9. Si la visite d'un membre pour lui-même doit rester proposée dans la rubrique
   Visiteurs en plus du parcours « Planifier la visite de quelqu'un d'autre ».

La direction métier et le responsable technique approuvent ces décisions avant la
recette finale des fonctionnalités correspondantes.

## 14. Historique et approbation

| Version | Date | Évolution |
|---|---|---|
| 1.1 | 12 décembre 2026 | État de référence Flutter documenté, modules et architecture existants. |
| 1.2 | 24 décembre 2026 | Consolidation des règles de navigation, actualisation en premier plan, confirmation de déconnexion, parcours connecté pour soi / pour un tiers, accès membre, fonctions, courrier collectif, présence, suppression, synchronisation et critères de charge. |

| Fonction | Nom | Décision | Signature | Date |
|---|---|---|---|---|
| Rédacteur | Divin Ken | Établi | __________________ | ____ / ____ / ______ |
| Responsable métier | Monsieur Steeven Mounzeo | Approuvé / À revoir | __________________ | ____ / ____ / ______ |
| Responsable technique | Monsieur Elie Batsimba | Approuvé / À revoir | __________________ | ____ / ____ / ______ |
