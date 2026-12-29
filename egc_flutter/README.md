# egc_flutter

Application Flutter de l’Église Glorieuse du Christ.

Les visiteurs accèdent à la Bible et à l’accueil. L’accès aux autres rubriques
est accordé après validation de la demande d’adhésion par l’administration.
Les sessions membre déjà établies restent disponibles hors connexion jusqu’à
leur expiration.

La rubrique « À l’écoute de la Parole » présente les enseignements du Pasteur
Marc Sakala, avec lecture intégrée et accès aux vidéos sur YouTube.

## Services utilisés

Par défaut, l’application utilise le site de test `https://egctest.trasenel.cg`
et son API cPanel `https://api-egctest.trasenel.cg`. Les appels API de
l’application utilisent cette URL de base. Pour remplacer les domaines lors
d’un lancement ou d’une compilation :

```shell
flutter run --dart-define=EGC_SITE_URL=https://example.com --dart-define=EGC_API_URL=https://api.example.com
flutter build apk --release --dart-define=EGC_SITE_URL=https://example.com --dart-define=EGC_API_URL=https://api.example.com
```

Les annonces et les informations de vidéos déjà chargées restent consultables
hors connexion. La lecture d’un direct et l’envoi des formulaires à
l’administration nécessitent Internet ; les formulaires ne sont pas mis en
file d’attente hors ligne.

Lorsqu’un membre est connecté, ses progrès de lecture et activités mobiles sont
synchronisés avec son compte et restaurés à la reconnexion. La présence est
actualisée tant que l’application est au premier plan. Ces fonctions nécessitent
que l’API configurée pour l’APK soit déployée avec les routes membres du dossier
`backend/` ; mettre à jour uniquement l’APK ne suffit pas. Les courriers envoyés
depuis l’administration apparaissent dans « Mon courrier ».

## Générer l’APK Android à télécharger

Générer un APK compatible avec les téléphones ARM 32 et 64 bits, sans changer
les fonctionnalités ni les ressources de l’application :

```shell
flutter build apk --release --target-platform android-arm,android-arm64
```

L’APK universel est créé dans `build/app/outputs/flutter-apk/app-release.apk`.
Le site présente les variantes dans la page `/telecharger`.

Pour réduire la taille du fichier téléchargé sans changer les contenus ni les
fonctionnalités, générer un APK séparé par architecture :

```shell
flutter build apk --release --split-per-abi
```

Cette commande produit des APK ARM 32 bits, ARM 64 bits et x86_64. Installer sur
le téléphone uniquement l’APK correspondant à son architecture, généralement
`app-arm64-v8a-release.apk` pour les téléphones Android récents.

Pour publier les trois téléchargements du site, joindre les fichiers de sortie
à une release GitHub en utilisant exactement ces noms :

- `EGC-Android-arm64-v8a.apk`
- `EGC-Android-armeabi-v7a.apk`
- `EGC-Android-x86_64.apk`

La page utilise par défaut les fichiers de la dernière release de
`spartiatesupreme-dotcom/egc-mobile-`. `VITE_ANDROID_RELEASE_BASE_URL` permet de
remplacer cette adresse. En développement local, Vite sert les APK générés
depuis `build/app/outputs/flutter-apk/` sous `/downloads/`, sans copier les
binaires dans le dossier public du site.

## Getting Started

This project is a starting point for a Flutter application.

A few resources to get you started if this is your first Flutter project:

- [Learn Flutter](https://docs.flutter.dev/get-started/learn-flutter)
- [Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Flutter learning resources](https://docs.flutter.dev/reference/learning-resources)

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
