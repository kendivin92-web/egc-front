# Plan détaillé des images à joindre au nouveau rapport de recette EGC

| Information | Détail |
|---|---|
| Date | 28 décembre 2026 |
| Application visée | EGC Flutter Android — version 1.3.25, code 2038 |
| Référence de recette | Socle existant décrit par la base du cahier des charges v1.1 |
| Rédacteur des preuves | Divin Ken |
| Demandeur | Monsieur Steeven Mounzeo |

> **Consigne de confidentialité : ne pas rediffuser l’ancien PDF.** Le supérieur a
> signalé des captures inappropriées et des renseignements personnels dans la version
> qu’il a reçue. Le présent plan sert à préparer un nouveau rapport; il ne signifie
> pas que les CT sont déjà revérifiés ou réussis. Une capture n’est à insérer que
> lorsqu’elle montre un résultat effectivement observé.

## 1. But de ce document

Ce guide indique, pour **chacun des 55 cas CT-01 à CT-55**, le genre d’images qui
aidera le lecteur à comprendre :

1. l’état ou l’écran avant l’action ;
2. l’action exécutée, lorsque l’action mérite une capture distincte ;
3. le résultat obtenu, avec le statut ou la donnée qui le prouve.

Il recense aussi les retraits urgents, les renseignements à protéger, les preuves
techniques qui ne peuvent pas être remplacées par une simple capture, et les
fonctionnalités v1.2 qui restent hors de cette campagne.

**Les numéros de page donnés par le supérieur appartiennent à sa copie du rapport.**
Ils peuvent changer lorsque des captures sont retirées ou ajoutées. Dans le nouveau
document, rechercher d’abord le numéro **CT-xx** et mettre à jour les renvois après
la pagination finale.

## 2. Mode d’emploi pour chaque CT

Pour chaque fiche :

1. Relire la précondition, l’action et le résultat attendu dans la fiche du CT.
2. Exécuter le scénario sur l’APK réellement identifié et sur le compte de test
   prévu. Ne pas réutiliser un compte personnel si un compte de test peut être créé.
3. Prendre une capture d’état initial si elle aide à établir le point de départ.
4. Prendre une capture d’action seulement si l’action elle-même ne peut pas être
   déduite des deux autres vues.
5. Prendre la capture du résultat final avec le statut, le passage, le compteur ou la
   page qui permet au lecteur de vérifier le résultat.
6. Vérifier la lisibilité et retirer toute notification, coordonnée, conversation,
   adresse de compte ou donnée d’identification qui n’est pas utile au CT.
7. Ajouter une légende brève : **« Avant »**, **« Action »**, **« Résultat »** avec
   l’identifiant du CT. Ne pas écrire « réussi » si le résultat n’a pas été obtenu.

La recommandation « 1 à 3 images » est un maximum indicatif pour un scénario visuel,
pas une obligation de remplir tous les espaces PHOTO. Pour un parcours à plusieurs
états, une courte vidéo d’écran non publiée peut aider à vérifier la chronologie; le
rapport final doit retenir des images lisibles et les autres éléments de preuve
appropriés.

### Ce qu’une capture prouve — et ne prouve pas

- Une capture prouve seulement que **l’écran visible** a été observé à un moment
  donné.
- Une capture d’un formulaire ne prouve pas à elle seule qu’une demande a été
  enregistrée dans le serveur.
- Une capture de compilation ne prouve ni l’installation du release sur le téléphone
  ni le test de tous les parcours.
- Le nombre **66/66** doit venir du résultat réel de la suite automatisée.
- Le test de charge **REC-LOAD-01** exige un rapport de charge distinct (scénario,
  débit, latences et erreurs), et non une capture de l’écran du téléphone.
- Le statut terrain doit correspondre au résultat et aux réserves. Les preuves
  partielles restent indiquées comme partielles.

## 3. Urgences : images à retirer de l’ancienne édition

Retirer ces images de la nouvelle édition avant tout autre partage. Ne pas les
réinsérer telles quelles.

| CT | Image à retirer (page de la copie du supérieur) | Image à refaire / résultat à montrer |
|---|---|---|
| CT-40 | Annexe CT-40, image 1/2, page 73 : panneau des réglages rapides Android avec le mode avion activé. | Montrer l’application qui ouvre l’itinéraire vers le site de l’église dans l’application de cartes. Pour la vérification hors connexion, montrer l’écran de repli dans EGC. Ne pas cadrer le panneau des réglages rapides. |
| CT-52 | Annexe CT-52, image 3/4, page 82 : panneau Android montrant le thème sombre désactivé. | Montrer l’option « Suivre le système » dans les réglages de thème **de l’application EGC**, puis l’apparence obtenue dans EGC. Ne pas remplacer une capture système par une autre capture système. |

Si une preuve de l’état réseau ou du thème système est indispensable, privilégier
une indication lisible dans EGC ou un journal de test daté. Éviter d’inclure une
capture générale de réglages rapides qui expose d’autres informations du téléphone.

## 4. Données à masquer ou à ne pas photographier

Contrôler au minimum toutes les captures déjà repérées par le supérieur :

| CT / emplacement dans la copie reçue | À protéger |
|---|---|
| CT-27, page 35 | Le mot de passe en clair et le numéro de téléphone personnel. |
| CT-35, page 43 | Le numéro de téléphone personnel. |
| CT-38, page 46 | Le numéro de téléphone personnel. |
| CT-39, annexe 2/2, page 72 | La conversation WhatsApp privée. |
| CT-41, page 49 | La photo de carte SIM, le code PIN et le numéro de téléphone personnel. |
| CT-45, annexe 2/2, page 76 | L’adresse e-mail d’administration. |
| CT-54, pages 84 et 85 | Le numéro de téléphone personnel. |
| CT-56, annexe, page 95 | L’adresse e-mail d’administration. |

### Règles à appliquer à toutes les images

- Utiliser des données fictives ou un compte de test lorsque le scénario le permet.
- Ne jamais photographier un vrai mot de passe en texte visible. Pour CT-27, refaire
  le test avec un compte jetable et remplacer l’image par une preuve où la valeur est
  masquée. Si le test doit montrer la commande d’affichage, prouver l’activation du
  bouton sans laisser la valeur du mot de passe lisible dans le PDF.
- Ne jamais inclure un vrai code PIN, code EGC, jeton, QR code d’activation ou code
  de récupération.
- Ne pas inclure des conversations privées, messages personnels, notifications ou
  contenu de presse-papiers.
- Flouter/retirer les numéros personnels, adresses e-mail d’administration, noms ou
  photos non nécessaires au scénario. Demander l’autorisation pour les visages.
- Vérifier la barre d’état, les notifications, l’écran récent, les champs
  d’autocomplétion et les aperçus de partage : les données sensibles s’y glissent
  facilement.
- Si un masque numérique est appliqué, utiliser une rédaction irréversible ou
  remplacer l’image. Après export, zoomer et vérifier que le texte caché ne peut
  être sélectionné, recherché ou copié.

## 5. Images recommandées pour tous les CT du socle

Les titres reprennent la version de rapport consultée. Le « résultat à capturer »
désigne l’état final attendu de la fiche. Pour chaque CT, joindre seulement les
images utiles et réellement prises.

| CT | Sujet du test | Image(s) à préparer et ce qu’elles doivent montrer |
|---|---|---|
| CT-01 | Installation et identification du lot | 1) Informations Android de l’application installée : EGC, paquet `com.egc.eglise`, version 1.3.25 et code 2038. 2) Si nécessaire, capture de l’installateur ou du fichier qui confirme la variante release ARM64. La taille et le SHA-256 sont aussi consignés par écrit : une capture seule ne les valide pas. Utiliser le release ARM64 réellement testé, pas un ancien fichier de 260,64 Mo. |
| CT-02 | Premier lancement | Écran d’accueil immédiatement après l’ouverture, logo et contenu principal visibles, sans écran d’erreur ni boîte de dialogue parasite. Une courte vidéo locale peut compléter si le démarrage doit être observé. |
| CT-03 | Navigation principale | Captures des onglets Accueil, Bible, Dons et Mon profil, ou une image par écran essentiel. Ajouter une preuve de retour à l’accueil. Les captures doivent appartenir à la même version installée. |
| CT-04 | Accès visiteur et rubriques protégées | 1) Bible ou écran Visiteurs ouvert sans connexion. 2) Tentative d’ouverture d’une rubrique réservée avec le message de connexion/adhésion. Montrer les deux états sans nom, e-mail ou téléphone personnels. Le supérieur demande des captures manquantes pour ce CT. |
| CT-05 | Connexion en écran compact | Capture de l’écran de connexion sur l’affichage compact prévu (environ 393 × 700), barres système visibles, champs et boutons entièrement visibles. Ajouter une image clavier ouvert si c’est cette situation qui révèle le risque de débordement. |
| CT-06 | Carrousel de l’accueil | 1) Carte du carrousel avec son titre et visuel. 2) Après sélection, écran effectivement ouvert. Le cadrage doit prouver que le bouton/carte mène au bon module. |
| CT-07 | Parole du jour et statistiques Bible | Écran d’accueil montrant le verset du jour et les statistiques; au besoin, vue de progression expliquant le compteur. Les valeurs doivent correspondre à la donnée enregistrée, sans doublon. |
| CT-08 | Compte à rebours du direct | Capture de l’accueil avec date, heure de Brazzaville et unités du compte à rebours. Relever deux valeurs à des instants distincts ou joindre un court enregistrement pour montrer que le compteur évolue. |
| CT-09 | Direct actif | Preuve fiable que le direct est réellement signalé en cours, puis accueil où le compte à rebours « prochain direct » n’est plus présenté comme futur. Ne pas fabriquer un état en direct pour la capture. |
| CT-10 | Expiration d’une annonce | 1) Avant échéance : annonce visible avec titre et date/heure d’échéance lisibles. 2) Après échéance et actualisation : annonce absente. 3) Si le cache fait partie du scénario, montrer l’état hors réseau et le résultat du cache séparément, sans panneau de réglages rapides. La chronologie doit être notée. |
| CT-11 | Hub Bible | Écran du hub Bible montrant les entrées ou ressources disponibles; seconde capture après ouverture d’une ressource représentative. |
| CT-12 | Versions bibliques | Menu des versions disponibles, puis passage ouvert avec le nom de la version sélectionnée. Pour valider toutes les versions, montrer chacune dans une preuve distincte ou joindre une liste de contrôle signée avec les captures correspondantes. |
| CT-13 | Livres et chapitres | Sélection visible du testament/livre et écran de chapitre correspondant; seconde capture après passage au chapitre suivant ou retour. |
| CT-14 | Recherche biblique | Saisie d’un mot de test et résultat avec verset et référence visibles; sélectionner un résultat et montrer le passage correspondant. Utiliser un mot de recherche non personnel. |
| CT-15 | Copier / partager un verset | 1) Verset et commandes d’action. 2) Feuille de partage avec le contenu attendu, avant envoi. Ne pas envoyer un message réel et ne pas montrer une conversation privée. Le presse-papiers doit être vérifié séparément. |
| CT-16 | Favoris | Verset avant ajout; après action, vue « Favoris » montrant le même verset et compteur mis à jour. Pour éviter l’ambiguïté, commencer avec un favori de test identifié. |
| CT-17 | Bible hors connexion | Capture de la Bible ouverte sur un chapitre embarqué pendant le scénario hors ligne, puis versets visibles. Ne pas inclure un panneau Android de réglages rapides dans le cadre. |
| CT-18 | Plan de lecture général | Vue du jour du plan, numéro du jour et lectures matin/soir; ouvrir une référence pour montrer qu’elle correspond au plan. |
| CT-19 | Validation matin/soir | 1) Un seul créneau validé et message/blocage attendu. 2) Les deux créneaux validés puis journée suivante. Chaque image doit montrer clairement les coches ou états et le jour affiché. |
| CT-20 | Historique | Liste des jours terminés et détail d’une journée avec références lues. Si la fiche vérifie l’impossibilité de modifier, montrer le contrôle inactif ou le message réel correspondant. |
| CT-21 | Journée sans lecture du matin | Plan affichant l’absence de lecture matin, lecture du soir terminée et journée validée. |
| CT-22 | Ouvrir un passage du plan | Référence avant sélection; passage exact dans la Bible après ouverture; retour au plan avec progression intacte. |
| CT-23 | Passage traversant deux livres | Écran de lecture montrant le premier livre et la transition, puis le second livre/référence. Utiliser des captures qui rendent le changement de livre évident. |
| CT-24 | Choisir le thème personnalisé | Liste des thèmes; thème choisi et passages affichés. Les deux images doivent montrer le même thème sélectionné. |
| CT-25 | Persistance du plan personnalisé | Progression avant fermeture; même thème après réouverture avec la même progression. Au besoin, troisième preuve du plan général resté distinct. |
| CT-26 | Demande d’adhésion | 1) Formulaire de test avec validation des champs manquants si ce cas est vérifié. 2) Formulaire complet utilisant uniquement des coordonnées fictives et réponse réelle après envoi. Le nouveau code EGC à usage unique du cahier v1.2 est hors campagne : ne pas le présenter comme validé ici. |
| CT-27 | Visibilité du mot de passe | Refaire sans mot de passe réel. Capturer l’état masqué et l’état du bouton afficher/masquer sans révéler de secret dans l’image finale. Si la valeur apparaît lors du test technique, refaire la capture nettoyée avant insertion. Masquer également le numéro personnel. |
| CT-28 | Accès après approbation | Preuve de la décision approuvée depuis l’espace admin (sans données privées), puis écran mobile affichant les rubriques membres accessibles. L’approbation doit être réelle et associée au compte de test. |
| CT-29 | Compte rejeté | Écran mobile indiquant un compte rejeté ou décision reçue; onglets Bible, Visiteurs et Profil accessibles; une rubrique réservée bloquée. Ne pas exposer l’identité réelle. |
| CT-30 | Restauration de session | Écran membre avant fermeture, puis même compte après relance et session restaurée. Masquer identifiant, numéro et jeton. |
| CT-31 | Déconnexion | Écran du profil avant déconnexion; écran visiteur après déconnexion, montrant Bible/Visiteurs et absence des rubriques réservées. Si une confirmation de déconnexion est présente dans la version testée, capturer aussi le dialogue et le choix final. |
| CT-32 | Photo et fonction hors connexion | Profil affichant photo et fonction avec les données précédemment mises en cache. Ne pas capturer de réglages rapides; ne pas révéler les coordonnées ou données d’un autre membre. |
| CT-33 | Mon courrier | État vide clair, ou courrier de test non confidentiel reçu puis détail. Ne pas insérer de message réel privé, d’adresse e-mail ou de notification personnelle. |
| CT-34 | Demande de fonction/département | Formulaire de demande avec fonction/département de test; après envoi, statut réellement enregistré. Pour un refus, la preuve doit montrer le message attendu, notamment « Votre demande de fonction a été rejetée. Veuillez vous rapprocher de la direction. » si le refus existe dans la version testée. |
| CT-35 | Accès à une formation | Carte/annonce de la formation ouverte; formulaire correspondant avec le nom de la bonne formation. Protéger téléphone et coordonnées. **Le choix v1.2 “moi / quelqu’un d’autre” et le préremplissage ne sont pas validés par cette campagne.** |
| CT-36 | Prière / prière du salut | Écran de prière; action ouvrant la prière du salut; texte rendu entièrement lisible. Pour une demande envoyée, n’utiliser qu’un compte de test et une confirmation serveur réelle. |
| CT-37 | Parcours visiteurs / conditions | Écran d’entrée de la rubrique Visiteurs et page des conditions ouverte. Montrer que l’accès fonctionne et qu’aucune acceptation facultative n’est imposée. |
| CT-38 | Planifier une visite | Formulaire avant envoi avec données de test; contrôles des champs obligatoires; confirmation après envoi réel. Masquer numéro et e-mail. Le parcours connecté pour autrui du cahier v1.2 reste hors de cette campagne. |
| CT-39 | Localisation et partage | Liste/carte des implantations avec un site choisi; feuille de partage affichant uniquement son adresse publique avant envoi. Retirer entièrement la conversation WhatsApp privée et ne pas montrer un destinataire réel. |
| CT-40 | Itinéraire / repli hors connexion | App EGC avec le site sélectionné et action itinéraire; écran de carte externe avec destination correcte; seconde preuve de repli hors connexion dans EGC. **Ne pas réutiliser la capture Android du mode avion signalée.** |
| CT-41 | Options de don | Écran des moyens de don activés et détail d’une option avec avertissement sur l’état de paiement. Ne pas inclure la carte SIM, le PIN, un numéro personnel ou une preuve de paiement réel. Le CT n’autorise pas à déclarer un paiement réussi. |
| CT-42 | Direct sans flux | Écran Direct montrant explicitement qu’aucun flux n’est actif, tout en laissant visibles les contenus/archives disponibles. |
| CT-43 | Lecteur avec direct actif | Lecteur avec flux réellement actif et état de lecture. Protéger le lien privé, la clé de diffusion, les identifiants de réunion et les commentaires contenant des données personnelles. |
| CT-44 | Qualité / paysage | Capture portrait avec qualité choisie, puis écran du lecteur réellement en paysage/plein écran. Les commandes et le libellé de qualité doivent rester lisibles. |
| CT-45 | Direct privé / commentaires | Lecteur privé et fil de commentaires de test; deuxième capture avec commentaires récents visibles. Masquer l’e-mail d’administration mentionné par le supérieur; retirer noms ou messages privés non nécessaires. |
| CT-46 | Catalogue « À l’écoute de la Parole » | Liste d’épisodes, ordre récent→ancien, numéros/titres et maximum de dix épisodes visibles ou vérifiable dans le catalogue. |
| CT-47 | Détail et thème de l’épisode | Écran de détail avec titre, métadonnées et commandes; seconde capture en thème sombre montrant contraste et commandes sur petit écran. |
| CT-48 | Réglages des rappels | Sélecteurs du matin et du soir avec heures configurées; après fermeture/réouverture, mêmes heures restaurées. Masquer les notifications personnelles. |
| CT-49 | Notification locale | Rappel de test réellement reçu à l’heure programmée; preuve de l’heure de programmation et preuve de notification reçue. Utiliser un texte de notification sans nom, numéro ou contenu confidentiel. |
| CT-50 | Invitation et partage | Écran de choix du canal; feuille de partage avec invitation avant envoi; dialogue de confirmation si prévu. Ne pas envoyer de message au destinataire réel pour produire la capture. |
| CT-51 | Partage de l’objectif quotidien | État de progression quotidien puis aperçu du texte proposé dans le partage. Le contenu doit correspondre à l’objectif réellement terminé et ne pas contenir de données personnelles. |
| CT-52 | Thèmes clair/sombre/système | 1) Réglage de thème **dans EGC** avec « Suivre le système » visible. 2) Accueil EGC dans le thème clair. 3) Même écran ou réglage après bascule effective vers le thème sombre. Ne pas montrer le panneau rapide Android et ne pas réutiliser la capture système signalée. |
| CT-53 | Taille du texte/éléments | Valeur initiale et valeur modifiée dans les réglages; écran de contenu après changement, montrant que les contrôles principaux restent présents et que rien ne déborde. |
| CT-54 | Actualisation d’une présence | Capture de l’écran mobile au premier plan avant et après actualisation, dans la même session; afficher l’état et l’heure de mise à jour si l’application la présente. Ne pas fermer l’APK. Masquer le numéro personnel. Une actualisation manuelle ne prouve pas un rafraîchissement automatique. |
| CT-55 | Redémarrage / données locales | Même compte et même plan : capture avant l’arrêt avec compteur `N/334`, puis après relance avec le même compteur et les mêmes préférences. L’ancienne séquence 0/334, 5/334, 6/334 doit être remplacée par une seule séquence cohérente, capturée pendant le même essai. |

## 6. Procédure détaillée pour les CT que le supérieur a explicitement contestés

### CT-01 — Release réellement installé

La preuve recherchée porte sur le binaire installé et exécuté, pas simplement sur le
fichier APK téléchargé.

1. Confirmer le modèle et Android dans les informations système du téléphone cible.
2. Installer le release ARM64 **1.3.25, code 2038, environ 75,57 Mo** visé par le
   rapport. Ne pas prendre l’APK de 260,64 Mo montré dans l’ancienne capture.
3. Ouvrir l’application, vérifier qu’elle démarre et retrouver les informations de
   paquet/version depuis Android.
4. Calculer le SHA-256 du fichier APK exact utilisé. Noter le nom du fichier, la
   taille en octets et le SHA-256 dans le rapport ou une annexe technique.
5. Prendre la capture CT-01 du menu « Informations de l’application » où nom,
   version et paquet sont visibles. Éviter de montrer les autres fichiers ou
   notifications du téléphone.
6. Dans la légende ou la fiche, lier sans ambiguïté cette preuve au nom et au
   SHA-256 du binaire testé.

Commande PowerShell à exécuter sur le fichier APK exact :

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath "CHEMIN_COMPLET_VERS_L_APK"
```

Si le release exact n’a pas été installé, écrire **« release non installé/non
vérifié »** et laisser le cas sous réserve; ne pas déduire le test depuis le build.

### CT-04 — Captures manquantes

Prendre au moins deux vues de la même session visiteur :

- **A — accès autorisé :** Bible ou rubrique Visiteurs ouverte sans connexion ;
- **B — accès protégé :** action vers une rubrique réservée, avec l’invite de
  connexion ou d’adhésion qui apparaît.

Capturer l’écran entier suffisamment grand pour lire le nom de la rubrique et le
message. Ne pas montrer de panneau administrateur ou de compte réel. La fiche doit
dire quels espaces sont publics dans la version testée et quels espaces exigent une
connexion.

### CT-10 — Expiration prouvée avant/après

Enregistrer le nom de l’annonce et l’heure d’expiration déclarée. Prendre une image
où elle est encore visible, puis une deuxième après échéance et actualisation où
elle a disparu. Si le cas teste l’annonce en cache hors connexion, distinguer dans
les légendes l’état du réseau et l’état du cache. Ne pas transformer la simple
disparition d’une annonce déjà absente en preuve d’expiration.

### CT-52 — Option « Suivre le système »

Ce CT doit démontrer à la fois le **réglage EGC** et son **effet EGC** :

- capture du menu de thème de l’application où l’option « Suivre le système » est
  lisible ;
- capture de l’application en apparence claire ;
- capture de la même application après que le système applique le thème sombre, ou
  l’inverse selon le point de départ.

Les deux captures de résultat doivent être prises dans l’application, pas dans les
réglages rapides Android. Si la commande n’est pas disponible dans l’APK testé,
indiquer le problème au lieu de créer une preuve décorative.

### CT-54 — Actualisation mobile au premier plan

Le rapport du supérieur demande une preuve côté mobile pendant que l’application
reste au premier plan. Garder l’écran ouvert, attendre ou exécuter le mécanisme
automatique prévu et prendre l’état avant/après sans fermer EGC. Inscrire le délai
observé et l’action éventuellement effectuée. Si une pression sur « Actualiser » est
requise, le noter clairement : ce n’est pas la même chose qu’une actualisation
automatique.

### CT-55 — Persistance sans contradiction

Les valeurs 0/334 (avant arrêt), 5/334 (fiche) et 6/334 (après relance) proviennent
de preuves qui ne correspondent pas à une séquence démontrée. Recommencer à partir
d’un état connu, exécuter le scénario une seule fois et prendre les images de cette
séquence. La fiche, l’état avant fermeture et l’état après redémarrage doivent
indiquer le même compteur final, sauf si l’action entre les deux explique
explicitement l’évolution.

### CT-56 — Confirmation d’un témoignage

Le supérieur relève un message de confirmation associé à un formulaire qui paraît
vide. Refaire le parcours avec un témoignage de test autorisé : montrer les champs et
les validations avant l’envoi, puis le résultat après réponse réelle du serveur.
Vérifier si la capture précédente était incomplète, si des champs étaient masqués,
ou si l’application a accepté un formulaire vide. Dans ce dernier cas, corriger la
validation et retester avant de conclure. Retirer l’adresse e-mail d’administration.

## 7. Périmètre du nouveau rapport : v1.1 maintenant, v1.2 ensuite

### Texte de périmètre recommandé pour le nouveau rapport

> « La présente campagne porte sur le socle existant de l’APK Flutter EGC 1.3.25,
> code 2038, correspondant à la base du cahier des charges v1.1. Les évolutions du
> cahier des charges v1.2 feront l’objet d’une campagne dédiée après implémentation.
> Elles ne sont ni couvertes ni homologuées par le présent rapport. »

### Inscriptions pour soi / pour un tiers

Dans le nouveau rapport :

- garder uniquement les constats observés sur les formulaires qui existent dans la
  version 1.3.25 ;
- préciser que les nouveaux choix « M’inscrire » / « Inscrire quelqu’un d’autre »,
  le préremplissage du profil et la distinction demandeur/bénéficiaire sont des
  évolutions v1.2 à vérifier plus tard ;
- pour CT-35, la capture actuelle de la bonne formation et de son formulaire peut
  documenter le fonctionnement actuel, mais elle ne prouve pas les nouveaux parcours
  v1.2 ;
- CT-26 reste une demande d’adhésion du socle testé. Le code EGC à usage unique
  mentionné en v1.2 ne doit pas être déclaré validé par cette campagne ;
- la date de la prochaine campagne n’est pas à inventer.

Texte suggéré :

> « Les parcours d’inscription disponibles dans la version 1.3.25 sont décrits selon
> leur comportement observé. Les évolutions v1.2 relatives à l’inscription pour
> soi, au préremplissage des données et à l’inscription d’un tiers ne font pas
> partie de cette campagne. Elles seront testées après leur implémentation dans une
> campagne dédiée. »

Le test de charge **REC-LOAD-01** est également à reporter à une campagne et un
rapport de charge dédiés.

## 8. Corrections à intégrer dans le document en plus des images

1. **Verdict de couverture :** remplacer le « Réussi » sans réserve par un verdict
   cohérent avec les pages de synthèse et de clôture. Libellé de travail :
   **« Recette fonctionnelle terrain déclarée réussie sur le périmètre testé;
   homologation technique sous réserve. »** Le responsable doit confirmer la
   formulation et les réserves.
2. **Tests automatisés :** le supérieur indique 63/66, avec trois
   `TimeoutException`. Ne pas afficher 66/66 avant correction et nouvelle exécution
   complète. Joindre ou conserver le résultat de la commande réellement exécutée.
3. **Analyse statique :** examiner et corriger le diagnostic `const superflu` signalé
   dans `lib/main.dart:326`; relancer le lint/analyse et noter le résultat observé.
4. **Photos :** vérifier la mention « 0/165 photos jointes ». Distinguer les
   165 emplacements réservés dans 55 fiches des photos réellement insérées dans les
   fiches; décompter les preuves d’annexe séparément.
5. **Encodage :** corriger tous les accents/apostrophes affichés sous forme de `?`
   dans les annexes. Vérifier l’apparence **et** le texte extrait du PDF.
6. **Pagination :** recalculer la table des matières, les numéros de pages et tous
   les renvois après retrait/remplacement des captures.
7. **Visa/signatures :** laisser chaque responsable saisir son propre visa et sa
   propre signature. Ne pas préremplir à sa place.

## 9. Contenu conseillé du nouveau rapport

Pour faciliter la lecture de ton supérieur, organiser le nouveau PDF comme suit :

1. **Couverture :** version réelle de l’APK testée, date réelle du rapport,
   appareil, Android, périmètre v1.1, verdict avec réserves.
2. **Synthèse :** résultat terrain, résultats automatisés réellement constatés,
   réserves ouvertes, nombre défini de preuves jointes.
3. **Méthode et environnement :** APK/architecture/poids/SHA-256, téléphone, compte
   de test, réseau, date et conditions réellement observées.
4. **Fiches CT-01 à CT-55 :** précondition, action, résultat attendu, résultat
   observé, statut, captures pertinentes, limites.
5. **Annexes de preuves :** images nettes avec numéro CT, étape, légende et
   pagination actuelle; aucune donnée sensible.
6. **Réserves et hors périmètre :** code EGC unique, parcours d’inscription v1.2 et
   REC-LOAD-01 explicitement prévus pour une campagne ultérieure.
7. **Conclusion/visas :** verdict identique à la couverture; espace de décision et
   signature laissé à chaque responsable.

## 10. Préparer les fichiers d’images

Nommer chaque image avant insertion selon une convention simple :

`CT-XX_01_avant.png`  
`CT-XX_02_action.png`  
`CT-XX_03_resultat.png`

Exemples :

- `CT-04_01_visiteur_bible.png`
- `CT-04_02_visiteur_rubrique_protegee.png`
- `CT-10_01_annonce_visible.png`
- `CT-10_02_annonce_absente_apres_actualisation.png`
- `CT-55_01_progression_avant_arret.png`
- `CT-55_02_progression_apres_relance.png`

Ces noms aident au classement, mais **ne remplacent pas** la légende, le résultat
observé, la date de test et l’identification de l’APK dans le rapport.

### Contrôle de chaque image avant insertion

- [ ] C’est une capture authentique de la version testée.
- [ ] L’identifiant CT et l’étape sont notés.
- [ ] L’écran et le résultat attendu sont assez grands pour être lus dans un PDF.
- [ ] Aucun mot de passe, PIN, code EGC, e-mail, téléphone ou conversation privée
      inutile n’apparaît.
- [ ] La capture a été nettoyée sans faux ajout ni modification du résultat.
- [ ] La légende décrit ce qui est visible sans prétendre prouver une autre action.
- [ ] La capture est de la même séquence de test que les autres images associées.

## 11. Liste de contrôle avant transmission

- [ ] Les anciennes captures CT-40 et CT-52 signalées ont été retirées de la
      nouvelle édition.
- [ ] Tous les mots de passe, PIN, conversations privées, numéros personnels et
      adresses e-mail sensibles signalés ont été retirés ou masqués irréversiblement.
- [ ] Le CT-01 correspond au release ARM64 réellement installé; version/code,
      fichier et SHA-256 sont cohérents.
- [ ] CT-04 a les deux preuves visiteur autorisé / espace protégé.
- [ ] CT-10 a une séquence véritable avant échéance / après actualisation.
- [ ] CT-52 montre « Suivre le système » et les thèmes réellement appliqués **dans
      EGC**, sans panneau Android.
- [ ] CT-54 montre l’application maintenue au premier plan et précise le délai et
      l’éventuelle action manuelle.
- [ ] CT-55 provient d’une même séquence cohérente avant/après relance.
- [ ] CT-56 a été rejoué pour comprendre la confirmation sur le formulaire vide.
- [ ] Le verdict de la couverture, de la synthèse et de la conclusion est identique.
- [ ] Le compteur de photos indique clairement emplacements prévus et preuves
      réellement présentes.
- [ ] 66/66 n’est indiqué que si les tests ont effectivement tous réussi après
      correction des temporisations.
- [ ] Le lint/analyse a été relancé après le traitement du diagnostic `const`.
- [ ] Les parcours v1.2 et REC-LOAD-01 sont déclarés hors campagne jusqu’à leur
      réalisation et test dédiés.
- [ ] Accents, apostrophes, annexes, table des matières et pages ont été vérifiés
      dans le PDF exporté.
- [ ] Aucune signature ni aucun visa n’a été ajouté à la place de son auteur.
- [ ] Le fichier final a été relu de la première à la dernière page avant envoi.

## 12. Quand le nouveau rapport pourra-t-il être envoyé ?

Le rapport peut être transmis pour relecture quand les captures dangereuses ont
disparu, les nouvelles preuves sont authentiques et classées, les résultats
techniques sont actualisés, le périmètre est précis et toutes les réserves restantes
sont visibles. Cela ne vaut pas automatiquement homologation : la décision finale
et le visa technique appartiennent aux responsables désignés.

## 13. Feuille de suivi à imprimer ou à recopier

Utiliser cette grille pour suivre l’avancement. Cocher « vérifié » seulement après
avoir regardé la capture dans le PDF final. Ne pas inscrire ici de mots de passe,
codes, numéros personnels ou autres données sensibles.

| Lot à suivre | À faire | En cours | Vérifié dans le PDF final | Date / remarque non sensible |
|---|---|---|---|---|
| CT-01 — release ARM64, version/code et SHA-256 | ( ) | ( ) | ( ) | |
| CT-02 à CT-09 — démarrage, navigation et accueil | ( ) | ( ) | ( ) | |
| CT-10 — annonce réellement expirée avant/après | ( ) | ( ) | ( ) | |
| CT-11 à CT-25 — Bible et plans de lecture | ( ) | ( ) | ( ) | |
| CT-26 à CT-35 — adhésion, profil, courrier et formation | ( ) | ( ) | ( ) | |
| CT-36 à CT-45 — prière, visite, lieu, don et direct | ( ) | ( ) | ( ) | |
| CT-46 à CT-53 — épisodes, rappels, partage et thèmes | ( ) | ( ) | ( ) | |
| CT-54 — actualisation mobile au premier plan | ( ) | ( ) | ( ) | |
| CT-55 — même séquence de progression avant/après relance | ( ) | ( ) | ( ) | |
| CT-56 — formulaire et confirmation vérifiés | ( ) | ( ) | ( ) | |
| Données sensibles retirées, texte et pagination vérifiés | ( ) | ( ) | ( ) | |
| Tests, lint, verdict et périmètre v1.1/v1.2 actualisés | ( ) | ( ) | ( ) | |
| Visa technique et relecture demandés aux responsables | ( ) | ( ) | ( ) | |

### Avant de joindre le rapport à un courriel

- Joindre un seul fichier final portant un nom et une version sans ambiguïté.
- Ne pas joindre le rapport ancien, les captures originales sensibles, le fichier
  APK ou un export contenant des identifiants si ce n’est pas nécessaire à la
  demande du supérieur.
- Dans le message d’accompagnement, indiquer sobrement : version du PDF, périmètre
  traité et réserves encore ouvertes.
- Ne pas écrire « tout est conforme » si un visa, un test automatisé, une preuve ou
  une homologation reste en attente.

