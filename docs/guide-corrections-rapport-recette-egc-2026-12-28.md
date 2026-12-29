# Guide pas à pas pour corriger le rapport de recette EGC

| Information | Détail |
|---|---|
| Date du guide | 28 décembre 2026 |
| Document concerné | Rapport de recette de l’APK Flutter EGC 1.3.25 |
| Pour | Divin Ken |
| Suite à | Observations transmises par le supérieur après lecture du rapport |

> **Important — ne pas diffuser l’ancienne version.** Le rapport reçu par le
> supérieur contient des captures à retirer et des renseignements sensibles à
> protéger. Conserve une copie de travail privée. N’envoie pas l’ancienne version
> corrigée ou non corrigée à d’autres personnes. N’ajoute pas de nouveaux secrets
> dans les captures, le rapport ou les messages.

## 1. À quoi sert ce guide ?

Ce guide transforme les observations du supérieur en étapes concrètes. Il distingue :

1. **Les modifications à faire dans le PDF** : texte, verdict, périmètre,
   pagination et cohérence des compteurs.
2. **Les éléments à reprendre sur le téléphone ou dans l’APK** : installation de la
   version release et captures des tests.
3. **Les vérifications techniques** : tests automatisés, avertissement de code et
   validation du responsable technique.

Une correction de texte ne remplace pas une preuve manquante. Par exemple, écrire
« CT-10 réussi » ne prouve pas qu’une annonce expirée a réellement disparu après
actualisation. Il faut observer le comportement sur l’application puis fournir une
capture authentique et pertinente.

## 2. Avant de commencer : protéger et organiser les fichiers

1. **Identifier la version exacte du rapport commentée par le supérieur.** Garder
   l’original à part, en accès privé, comme référence. Ne pas l’écraser.
2. **Créer une copie de travail privée** avec une indication claire, par exemple :
   `rapport-recette-egc-travail-nettoyage.pdf`.
3. **Ne pas réutiliser une ancienne capture** contenant un mot de passe, un code PIN,
   une conversation privée, un numéro personnel ou une adresse d’administration.
   Refaire la capture sans ces informations, ou masquer la zone dans une copie
   sécurisée.
4. **Après masquage, vérifier le résultat dans le PDF final** : agrandir visuellement
   la page et tenter de rechercher/copier le texte masqué si l’outil le permet. Un
   rectangle posé par-dessus le texte n’est pas un masquage suffisant si le contenu
   reste sélectionnable ou extractible. Utiliser une vraie fonction de rédaction,
   ou remplacer entièrement la capture par une nouvelle.
5. **Garder les originaux de preuve dans un emplacement protégé** uniquement le temps
   nécessaire aux corrections, puis suivre les règles de conservation de l’église.
6. **Ne jamais fabriquer ou retoucher une capture de manière à faire croire qu’une
   action ou un résultat a eu lieu.** Une preuve doit montrer ce qui a réellement été
   observé.

### Dossier de travail conseillé

- `preuves-originales-privees/` : uniquement les fichiers nécessaires, accès limité ;
- `preuves-nettoyees/` : copies prêtes à insérer, contrôlées avant insertion ;
- `rapport-travail/` : copie de travail du document, puis PDF exporté ;
- `journal-des-corrections.txt` : liste des changements et des nouvelles preuves,
  sans aucune donnée secrète.

Les originaux sensibles ne doivent pas être envoyés avec le rapport nettoyé.

## 3. Priorité urgente : captures à retirer

Les pages ci-dessous sont les références du PDF que le supérieur a consulté. Le
numéro peut changer dans une nouvelle édition. Lors de la correction, rechercher
d’abord l’identifiant **CT-40** ou **CT-52**, pas seulement le numéro de page.

### CT-40 — capture signalée en page 73 (annexe CT-40, 1/2)

- Repérer la capture du panneau des réglages rapides Android avec le mode avion
  activé.
- Retirer cette capture de la nouvelle édition.
- Refaire la preuve nécessaire au CT-40 dans l’écran pertinent de l’application,
  sans afficher le panneau des réglages rapides.
- Confirmer que la nouvelle image montre le résultat réellement demandé par le test,
  sans information personnelle visible.
- Vérifier la légende : elle doit expliquer le résultat observé sans prétendre
  démontrer autre chose.

### CT-52 — capture signalée en page 82 (annexe CT-52, 3/4)

- Repérer et retirer la capture des réglages Android que le supérieur a signalée,
  où le thème sombre du système apparaît désactivé.
- Reprendre la preuve du CT-52 dans les réglages de thème de l’application,
  notamment l’option « Suivre le système », puisque c’est ce comportement qui doit
  être vérifié.
- Pour la capture, montrer clairement la commande de l’application et le thème
  effectivement appliqué. Ne pas montrer de panneau système hors sujet.
- Si l’option n’existe pas dans la version testée, ne pas l’inventer sur la capture :
  signaler l’écart comme non démontré ou non disponible et demander une décision
  technique.

## 4. Données sensibles à protéger

Le supérieur a signalé les éléments suivants. Pour chacun, examiner l’image
originale, remplacer ou masquer la zone de manière irréversible dans le PDF livré,
puis vérifier le PDF exporté.

| Cas / page de référence | Élément signalé | Action à réaliser |
|---|---|---|
| CT-27, page 35 | Mot de passe visible en clair | Refaire la capture sans le mot de passe affiché. Si la saisie est nécessaire pour montrer le champ, masquer toute sa valeur avant la capture. |
| CT-41, page 49 | Photo de carte SIM avec code PIN visible | Retirer cette photo ou la remplacer par une preuve ne montrant aucun code PIN ni donnée de carte. |
| CT-39, annexe 2/2, page 72 | Conversation WhatsApp privée | Retirer l’image de la conversation. La remplacer seulement par une preuve autorisée et strictement nécessaire au cas de test. |
| CT-27, page 35 | Numéro de téléphone personnel | Remplacer ou masquer le numéro; vérifier qu’il n’est pas lisible dans l’image ni extractible du PDF. |
| CT-35, page 43 | Numéro de téléphone personnel | Même contrôle et même correction. |
| CT-38, page 46 | Numéro de téléphone personnel | Même contrôle et même correction. |
| CT-41, page 49 | Numéro de téléphone personnel | Même contrôle et même correction. |
| CT-54, pages 84 et 85 | Numéro de téléphone personnel | Vérifier les deux pages et refaire les captures si le numéro ne peut pas être masqué proprement. |
| CT-45, annexe 2/2, page 76 | Adresse e-mail d’administration | Retirer ou remplacer l’image; ne pas laisser l’adresse lisible dans la nouvelle preuve. |
| CT-56, page 95 (annexe) | Adresse e-mail d’administration | Vérifier l’image de l’annexe et la nettoyer de la même façon. |

### Vérification après nettoyage

- Parcourir **toutes les pages et toutes les annexes**, pas uniquement les pages
  signalées.
- Agrandir chaque capture contenant des coordonnées, un profil, une connexion, un
  formulaire, une notification ou un échange privé.
- Vérifier les en-têtes, barres de notification, suggestions de clavier et
  notifications système : elles peuvent aussi révéler un nom, une adresse ou un
  numéro.
- Utiliser la recherche textuelle du PDF si disponible pour repérer les données
  copiables.
- Si une information sensible ne peut pas être retirée sans rendre la preuve
  ambiguë, supprimer la capture de la version à diffuser et documenter que la preuve
  doit être refaite.

## 5. Corriger le périmètre et les inscriptions

La campagne actuelle porte sur le **socle existant de l’application EGC 1.3.25**,
correspondant à la base du cahier des charges v1.1. Elle ne doit pas laisser croire
que toutes les évolutions décrites plus tard dans le cahier des charges v1.2 ont déjà
été développées ou vérifiées.

### Texte de périmètre à ajouter

> « La présente campagne porte sur le socle existant de l’APK Flutter EGC
> 1.3.25, correspondant à la base du cahier des charges v1.1. Les évolutions du
> cahier des charges v1.2 feront l’objet d’une campagne de recette dédiée après
> leur implémentation. Elles ne sont ni couvertes ni homologuées par le présent
> rapport. »

### Cas particulier des inscriptions

Il faut distinguer deux choses :

1. **Le parcours déjà présent dans 1.3.25.** Il peut rester dans le périmètre de la
   recette, mais le rapport ne doit décrire que ce qui a réellement été testé dans
   cette version et avec les preuves disponibles.
2. **Le nouveau parcours demandé dans le cahier des charges v1.2.** Il n’est pas
   considéré comme validé par la campagne actuelle. Après son implémentation, il
   faudra le tester lors d’une campagne dédiée.

Les parcours futurs comprennent notamment :

- membre connecté choisissant de s’inscrire lui-même ;
- profil du membre prérempli, sans lui demander une nouvelle fois les informations
  déjà enregistrées ;
- demande des seules données personnelles manquantes ;
- choix « inscrire quelqu’un d’autre » ;
- saisie des informations du bénéficiaire et séparation claire entre le membre qui
  soumet la demande et la personne réellement inscrite ;
- vérification de ces règles pour les modules concernés, par exemple les formations
  et visites.

### Texte à ajouter sur les inscriptions

> « Les inscriptions décrites dans le présent rapport sont évaluées selon le
> fonctionnement réellement disponible dans l’APK 1.3.25. Les évolutions v1.2
> relatives à l’inscription pour soi avec préremplissage du profil et à
> l’inscription d’un tiers ne font pas partie de cette campagne. Elles seront
> testées séparément après implémentation, notamment pour vérifier la distinction
> entre le demandeur connecté et le bénéficiaire. »

Ne pas apposer « RÉUSSI » à un parcours v1.2 qui n’a pas été exécuté. Si une fiche
de test actuelle semble couvrir le nouveau comportement, la reclasser comme
exigence future ou indiquer qu’elle n’est pas vérifiée, en accord avec le
responsable du rapport.

### Autres évolutions v1.2 à exclure explicitement

- **Code EGC à usage unique** (associé au parcours visé, notamment CT-26 dans la
  demande du supérieur) : campagne future après implémentation.
- **Test de charge REC-LOAD-01** : il nécessite un environnement et un rapport de
  mesure dédiés; il ne peut pas être déclaré passé sur la seule base des tests
  fonctionnels Android.

## 6. Harmoniser le verdict et les chiffres

### Verdict en couverture

Le mot **« Réussi »** affiché seul sur la couverture peut être compris comme une
homologation technique complète. Pourtant, d’autres pages indiquent une homologation
sous réserve. Le même sens doit être exprimé partout : couverture, synthèse, fiches
de clôture et conclusion.

Libellé recommandé, à utiliser seulement s’il correspond bien aux résultats réels :

> **« Recette fonctionnelle terrain déclarée réussie sur le périmètre testé.
> Homologation technique sous réserve de la levée des réserves, de la validation
> des preuves et des visas requis. »**

Si une réserve est toujours ouverte, ne pas remplacer ce libellé par
« homologué », « validé sans réserve » ou « conforme à 100 % ».

### Compteur « 0/165 photos jointes »

Ce chiffre doit être vérifié dans la version finale exacte :

- 55 fiches avec trois emplacements photo chacune donnent **165 emplacements
  prévus**; cela ne signifie pas automatiquement que 165 photos sont jointes.
- Le PDF comprend également des annexes avec des captures. Les emplacements vides et
  les images d’annexe ne doivent pas être confondus.
- Compter ce que le rapport affirme réellement compter, puis choisir un libellé sans
  ambiguïté, par exemple : **« emplacements photo des fiches de cas complétés :
  X/165 »**.
- Si des photos sont insérées, recalculer X dans la version finale. Ne pas garder
  « 0/165 » par habitude et ne pas compter une image d’annexe comme la preuve d’un
  emplacement de fiche si elle n’y est pas insérée.

## 7. Refaire les vérifications techniques et les preuves de test

### 7.1 APK release et CT-01

Le supérieur a relevé une contradiction : la description indique que la variante
release ARM64 de **75,57 Mo** reste à installer, tandis que la capture CT-01 montre
un fichier de **260,64 Mo**.

Procédure :

1. Identifier précisément le fichier APK release ARM64 livré et sa version/code.
2. Calculer et enregistrer son empreinte SHA-256. Sous PowerShell, la commande type
   est :

   ```powershell
   Get-FileHash -Algorithm SHA256 -LiteralPath "CHEMIN_COMPLET_VERS_L_APK"
   ```

3. Vérifier que l’appareil cible est bien le TECNO CAMON 50 PRO sous Android 16.
4. Installer cette variante release exacte sur l’appareil, sans la confondre avec un
   APK debug ou un ancien fichier d’une autre architecture.
5. Ouvrir l’application et parcourir les fonctions nécessaires au cas CT-01.
6. Enregistrer la version/code vus dans Android et l’identité du fichier APK utilisé.
7. Refaire la capture CT-01 à partir de cette installation, en protégeant les
   renseignements personnels à l’écran.
8. Inscrire dans le rapport la taille et le SHA-256 correspondant **à ce fichier
   précis**, puis vérifier que le fichier décrit, le fichier testé et la capture
   sont bien la même variante.

Si l’installation ne peut pas être effectuée, inscrire le contrôle comme non
terminé ou sous réserve. Ne pas transformer une construction réussie en preuve
d’installation terrain.

### 7.2 CT-04 — captures manquantes

- Lire la précondition, l’action et le résultat attendu sur la fiche CT-04.
- Refaire chaque étape sur l’appareil et déterminer quelles vues démontrent le
  début, l’action et le résultat.
- Ajouter uniquement les captures nécessaires, lisibles et sans données sensibles.
- Mettre à jour la légende et vérifier qu’elle correspond exactement à l’écran.
- Si une étape n’a pas été exécutée, laisser la preuve comme manquante et le
  résultat comme non vérifié.

### 7.3 CT-10 — annonce expirée

La preuve recherchée doit montrer **les deux états**, dans un ordre compréhensible :

1. annonce présente avant son expiration ou avant l’actualisation qui la retire ;
2. annonce expirée / arrivée à échéance selon les conditions réelles ;
3. actualisation du contenu ;
4. annonce désormais absente de la liste.

Noter l’heure ou le contexte utile dans le compte rendu du test. Ne pas modifier
l’image pour simuler une expiration et ne pas utiliser une annonce qui n’est pas
réellement arrivée à échéance.

### 7.4 CT-52 — « Suivre le système »

- Ouvrir le réglage de thème **dans l’application**.
- Montrer l’option exacte « Suivre le système » si elle est présente.
- Vérifier le résultat en changeant le thème système clair/sombre et en observant
  le thème appliqué par l’application.
- Insérer une capture qui démontre le réglage et, si nécessaire, une seconde image
  qui montre le résultat appliqué.
- Si l’option ou le comportement n’est pas dans la version release testée, documenter
  l’écart; ne pas ajouter un contrôle graphique seulement pour la capture.

### 7.5 CT-54 — actualisation pendant que l’application reste ouverte

Pour prouver une actualisation sans quitter l’APK :

1. Garder l’application au premier plan sur l’écran concerné.
2. Capturer l’état initial avec le contenu ou la présence affichée.
3. Déclencher ou attendre la mise à jour prévue, sans fermer l’application ni
   basculer vers un autre écran qui invaliderait le scénario.
4. Capturer le nouvel état dans la même session.
5. Décrire ce qui a été actualisé, le délai constaté et si une action manuelle a été
   nécessaire.
6. Ne pas présenter une simple actualisation manuelle comme une actualisation
   automatique si le cas de test demande une mise à jour sans intervention.

### 7.6 CT-55 — progression conservée après redémarrage

Les compteurs **0/334**, **5/334** et **6/334** observés dans des parties différentes
du dossier ne démontrent pas une séquence cohérente. Refaire le scénario avec une
progression contrôlée :

1. Choisir un compte et un état de progression de départ. Le consigner avant le test.
2. Effectuer un ensemble précis d’actions de lecture; relever ensuite le nombre
   obtenu, par exemple `N/334`.
3. Ouvrir la fiche CT-55 et s’assurer que sa valeur et son texte correspondent à
   l’état mesuré.
4. Forcer l’arrêt / redémarrer comme décrit dans la fiche.
5. Rouvrir le même compte et le même plan de lecture.
6. Relever le compteur après relance. Il doit correspondre à la progression validée
   avant l’arrêt, sauf règle documentée du produit.
7. Joindre des captures prises au cours de cette même séquence et écarter celles
   provenant d’autres essais incompatibles.

Ne pas réécrire les anciennes captures pour leur faire afficher le même compteur.
Si les compteurs divergent à nouveau, le résultat est un défaut à examiner, pas une
preuve de réussite.

### 7.7 CT-56 — confirmation inattendue sur formulaire vide

- Retrouver la capture où un message de confirmation apparaît alors que le formulaire
  semble vide.
- Refaire le parcours en observant les champs obligatoires, validations, action
  d’envoi et réponse du serveur.
- Déterminer si la capture montre un formulaire réellement vide, des champs
  préremplis ou une autre étape du parcours.
- Si un formulaire vide est accepté à tort, corriger l’application ou la validation
  serveur, puis rejouer le test.
- Si le formulaire n’était pas vide ou si la capture est mal légendée, remplacer la
  preuve par l’écran exact et corriger la légende.
- La confirmation « envoyé » ne doit apparaître que si l’envoi a été accepté par le
  serveur.

## 8. Tests automatisés, analyse statique et visa technique

### Tests Flutter

- Le supérieur indique trois échecs par `TimeoutException`.
- Identifier pour chacun le nom du test, le délai dépassé, l’étape attendue et la
  cause probable; ne pas augmenter simplement le délai sans comprendre le blocage.
- Corriger la cause (par exemple attente asynchrone ou environnement de test), puis
  relancer la suite concernée.
- Relancer ensuite la commande complète prévue par le projet et sauvegarder le
  résultat de console ou le rapport de tests.
- Le rapport peut afficher **66/66 réussis** uniquement si l’exécution réelle
  montre 66 réussites et aucune erreur ou temporisation.
- Si un test reste en échec, conserver le résultat exact et indiquer la réserve; ne
  pas supprimer le test pour atteindre artificiellement 66/66.

### Avertissement `const` dans `lib/main.dart:326`

- Ouvrir le code à la ligne indiquée par l’analyse statique actuelle.
- Vérifier si le diagnostic `const superflu` est toujours présent après les autres
  changements.
- Corriger selon la règle de lint du projet, puis relancer l’analyse.
- Dans le rapport, distinguer une erreur de compilation d’un avertissement de lint.
  Mentionner la correction seulement si elle a été faite et vérifiée.

### Visa technique

- Le visa d’Élie doit être attribué par Élie après lecture des résultats techniques
  et des réserves.
- Ne pas reproduire sa signature ou remplir sa décision à sa place.
- Laisser signature et date vides tant que la personne n’a pas approuvé la version
  finale.

## 9. Mise à jour éditoriale du PDF

Après les tests et la préparation des preuves :

1. Mettre à jour l’en-tête avec le périmètre 1.3.25 / base v1.1 et le statut des
   évolutions v1.2.
2. Harmoniser le verdict de couverture, la synthèse et la conclusion.
3. Mettre à jour le nombre de preuves en précisant s’il s’agit de photos insérées,
   d’emplacements de fiche complétés ou de captures en annexe.
4. Mettre à jour les fiches CT touchées et retirer les preuves devenues obsolètes.
5. Corriger les caractères de remplacement `?` visibles à la place des accents,
   apostrophes ou autres caractères français.
6. Refaire la pagination, la table des matières et les renvois aux pages si les
   annexes ont été retirées ou remplacées.
7. Vérifier le texte extrait du PDF autant que l’affichage visuel. Le texte extrait
   ne doit pas contenir de secret masqué.
8. Comparer les conclusions du rapport aux résultats réels des tests et captures.

Les numéros de page mentionnés dans ce guide reprennent ceux de la version lue par le
supérieur. Après suppression ou ajout de pages, toujours localiser les éléments par
leur identifiant CT et mettre à jour les nouveaux numéros.

## 10. Ordre conseillé d’exécution

| Étape | Action | Condition pour passer à la suite |
|---|---|---|
| 1 | Mettre de côté le PDF reçu et créer une copie de travail privée. | L’ancienne version n’est pas écrasée ni diffusée. |
| 2 | Retirer/refaire les deux captures urgentes CT-40 et CT-52. | Aucune capture signalée ne demeure dans la copie de travail. |
| 3 | Nettoyer toutes les données personnelles listées et inspecter les autres pages. | Le PDF de travail ne révèle plus les informations sensibles recherchées. |
| 4 | Installer et tester le release ARM64; consigner variante et SHA-256; refaire CT-01. | La capture CT-01, le fichier testé et les métadonnées correspondent. |
| 5 | Refaire les preuves CT-04, CT-10, CT-52, CT-54, CT-55 et CT-56. | Chaque fiche a une preuve réelle, cohérente et une légende exacte; sinon la réserve reste écrite. |
| 6 | Corriger et relancer les tests Flutter et l’analyse lint. | Résultats réels archivés; pas de réussite annoncée sans preuve. |
| 7 | Modifier le périmètre v1.1/v1.2, les inscriptions, le verdict et les compteurs. | Couverture, synthèse, fiches et conclusion racontent la même chose. |
| 8 | Corriger l’encodage, les annexes, le texte extractible, la pagination et les liens internes. | Relecture visuelle et textuelle complète réussie. |
| 9 | Faire relire la version nettoyée par le responsable technique et le supérieur. | Visa recueilli par la personne concernée et réserves identifiées. |
| 10 | Transmettre le seul PDF final autorisé aux destinataires convenus. | Le nom/version du fichier final est clair et aucune ancienne version n’est jointe. |

## 11. Liste de contrôle finale avant envoi

Cocher chaque case seulement après vérification :

- [ ] L’ancienne version n’est pas jointe ni partagée par erreur.
- [ ] Les captures CT-40 et CT-52 signalées ont été retirées et remplacées par des
      preuves appropriées, ou la réserve correspondante est clairement écrite.
- [ ] Les mots de passe, codes PIN, conversations privées, numéros personnels et
      adresses e-mail d’administration ne sont plus visibles ni extractibles.
- [ ] Les images de CT-01 correspondent au release ARM64 réellement installé et testé.
- [ ] Le SHA-256 est calculé pour le fichier release exact et correspond à la variante
      indiquée dans le rapport.
- [ ] Les preuves CT-04, CT-10, CT-52, CT-54, CT-55 et CT-56 ont été refaites ou leur
      absence est déclarée.
- [ ] La séquence CT-55 montre le même compte, le même plan et un compteur cohérent
      avant/après redémarrage.
- [ ] Les parcours d’inscription v1.2 pour soi / pour un tiers sont explicitement
      hors périmètre et non déclarés réussis avant leur campagne dédiée.
- [ ] La couverture, la synthèse et la conclusion indiquent le même verdict.
- [ ] Le nombre de photos / preuves est défini, vérifié et libellé sans ambiguïté.
- [ ] Les trois tests en temporisation ont été corrigés et la suite a été réellement
      relancée; le résultat inscrit est celui observé.
- [ ] L’analyse statique et le diagnostic `const` ont été contrôlés après correction.
- [ ] Les accents et apostrophes des annexes s’affichent correctement.
- [ ] Le PDF final a été relu page par page, y compris les annexes et les données
      extractibles.
- [ ] Le visa technique et les signatures sont remplis uniquement par leurs auteurs.

## 12. Quand considérer le dossier prêt ?

Le dossier est prêt à être **soumis pour relecture**, et non automatiquement homologué,
lorsque le PDF est nettoyé, que son périmètre et son verdict sont cohérents, que les
résultats techniques réels sont joints et que chaque réserve restante est clairement
décrite.

La validation finale appartient au supérieur et au responsable technique. Si un APK,
une preuve ou un test ne peut pas être vérifié, l’inscrire comme réserve et demander
la décision appropriée au lieu de déclarer le dossier complet.

