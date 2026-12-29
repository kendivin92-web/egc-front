import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:egc_flutter/main.dart';

Future<void> _pumpBibleReader(WidgetTester tester, {ThemeData? theme}) async {
  tester.view.physicalSize = const Size(393, 852);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pumpWidget(
    MaterialApp(theme: theme, home: const BibleReaderScreen()),
  );
  for (var attempt = 0; attempt < 20; attempt++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    if (find
            .byKey(const ValueKey('bible-intro-carousel'))
            .evaluate()
            .isNotEmpty ||
        find
            .text('Impossible de charger la Bible hors ligne.')
            .evaluate()
            .isNotEmpty) {
      break;
    }
  }
}

Future<void> _pumpTransition(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 300));
}

Future<void> _showHomeCarouselVerse(WidgetTester tester) async {
  final verseSlide = _homeCarouselVerseSlideFinder();
  final carousel = find.byKey(const ValueKey('home-carousel-page-view'));
  for (var attempt = 0; attempt < 8; attempt++) {
    if (verseSlide.evaluate().isNotEmpty) return;
    await tester.drag(carousel, const Offset(-320, 0));
    await tester.pumpAndSettle();
  }
}

Finder _homeCarouselVerseSlideFinder() => find.byWidgetPredicate((widget) {
  final key = widget.key;
  return key is ValueKey<String> &&
      key.value.startsWith('home-carousel-bible-verse-');
});

String _homeCarouselVerseSlideKey(WidgetTester tester) {
  final slide = tester.widget<Padding>(_homeCarouselVerseSlideFinder());
  return (slide.key! as ValueKey<String>).value;
}

Future<void> _waitForHomeCarouselVerse(WidgetTester tester) async {
  final translation = find.byKey(
    const ValueKey('home-carousel-verse-translation'),
  );
  for (var attempt = 0; attempt < 100; attempt++) {
    if (translation.evaluate().isNotEmpty) return;
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
  }
}

Future<void> _waitForHomeCarouselVerseRefresh(
  WidgetTester tester,
  String previousKey,
) async {
  final verseSlide = _homeCarouselVerseSlideFinder();
  for (var attempt = 0; attempt < 30; attempt++) {
    await _showHomeCarouselVerse(tester);
    if (verseSlide.evaluate().isNotEmpty &&
        _homeCarouselVerseSlideKey(tester) != previousKey) {
      return;
    }
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
  }
}

Future<void> _pumpReadingPlanScreen(WidgetTester tester) async {
  await tester.pumpWidget(const MaterialApp(home: ReadingPlanScreen()));
  await tester.runAsync(() => Future<void>.delayed(const Duration(seconds: 1)));
  for (var attempt = 0; attempt < 10; attempt++) {
    await tester.pump(const Duration(milliseconds: 100));
    if (find
            .byKey(const ValueKey('reading-plan-open-matin'))
            .evaluate()
            .isNotEmpty ||
        find.text('Impossible de charger le plan.').evaluate().isNotEmpty) {
      break;
    }
  }
}

Future<void> _waitForReadingPassage(WidgetTester tester) async {
  await tester.runAsync(() => Future<void>.delayed(const Duration(seconds: 2)));
  for (var attempt = 0; attempt < 10; attempt++) {
    await tester.pump(const Duration(milliseconds: 100));
    if (find.text('Bible Segond 21').evaluate().isNotEmpty ||
        find
            .textContaining('Impossible de charger le texte biblique')
            .evaluate()
            .isNotEmpty) {
      break;
    }
  }
}

Future<void> _pumpPersonalizedReadingPlan(WidgetTester tester) async {
  await tester.pumpWidget(
    MaterialApp(
      home: DefaultAssetBundle(
        bundle: _PersonalizedPlanAssetBundle(),
        child: const PersonalizedReadingPlanScreen(),
      ),
    ),
  );
  for (var attempt = 0; attempt < 20; attempt++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    if (find
            .byKey(const ValueKey('personalized-theme-amour'))
            .evaluate()
            .isNotEmpty ||
        find
            .text('Impossible de charger le texte biblique.')
            .evaluate()
            .isNotEmpty) {
      break;
    }
  }
}

class _PersonalizedPlanAssetBundle extends CachingAssetBundle {
  @override
  Future<ByteData> load(String key) async {
    throw FlutterError('Unexpected binary asset request: $key');
  }

  @override
  Future<String> loadString(String key, {bool cache = true}) async {
    if (key != 'assets/bible.json') {
      throw FlutterError('Unexpected asset request: $key');
    }
    return jsonEncode({
      'Testaments': [
        {
          'Books': [
            {
              'Text': 'Jean',
              'Chapters': List.generate(
                14,
                (chapter) => {
                  'Verses': chapter == 13
                      ? List.generate(27, (_) => {'Text': 'Texte de test'})
                      : [],
                },
              ),
            },
          ],
        },
      ],
    });
  }
}

ThemeData _contrastTestTheme(Brightness brightness) {
  final isDark = brightness == Brightness.dark;
  final colorScheme =
      ColorScheme.fromSeed(seedColor: egcBlue, brightness: brightness).copyWith(
        primary: isDark ? const Color(0xFF3E70B1) : egcBlue,
        onPrimary: Colors.white,
        surface: isDark ? const Color(0xFF132337) : Colors.white,
        onSurface: isDark ? egcSoftWhite : const Color(0xFF17243B),
        onSurfaceVariant: isDark
            ? const Color(0xFFADB8C7)
            : const Color(0xFF626E80),
        outlineVariant: isDark
            ? const Color(0xFF324256)
            : const Color(0xFFE5E3DD),
      );
  return ThemeData(
    colorScheme: colorScheme,
    scaffoldBackgroundColor: isDark
        ? const Color(0xFF0A1624)
        : const Color(0xFFF5F7FB),
  );
}

void _expectContrast(Color foreground, Color background) {
  final foregroundLuminance = foreground.computeLuminance();
  final backgroundLuminance = background.computeLuminance();
  final lighter = foregroundLuminance > backgroundLuminance
      ? foregroundLuminance
      : backgroundLuminance;
  final darker = foregroundLuminance > backgroundLuminance
      ? backgroundLuminance
      : foregroundLuminance;
  expect((lighter + 0.05) / (darker + 0.05), greaterThanOrEqualTo(4.5));
}

void main() {
  testWidgets('Live resolution selector reports the chosen quality', (
    WidgetTester tester,
  ) async {
    String? selectedResolution;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: LiveResolutionSelector(
            value: '720p',
            onChanged: (resolution) => selectedResolution = resolution,
          ),
        ),
      ),
    );

    await tester.tap(find.byKey(const ValueKey('live-resolution-selector')));
    await tester.pumpAndSettle();
    expect(find.text('320p'), findsOneWidget);
    expect(
      tester.widget<Text>(find.text('480p')).style?.color,
      Theme.of(
        tester.element(find.byKey(const ValueKey('live-resolution-selector'))),
      ).colorScheme.onSurface,
    );
    await tester.tap(find.text('480p'));
    await tester.pumpAndSettle();

    expect(selectedResolution, '480p');
  });

  testWidgets('Fullscreen live resolution options use readable text', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: LiveResolutionSelector(
            value: '1080p',
            dark: true,
            onChanged: (_) {},
          ),
        ),
      ),
    );

    await tester.tap(find.byKey(const ValueKey('live-resolution-selector')));
    await tester.pumpAndSettle();

    expect(tester.widget<Text>(find.text('720p')).style?.color, egcSoftWhite);
  });

  testWidgets('YouTube player offers landscape-friendly quality choices', (
    WidgetTester tester,
  ) async {
    String? selectedQuality;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          backgroundColor: Colors.black,
          body: YoutubeQualitySelector(
            value: 'Auto',
            dark: true,
            onChanged: (quality) => selectedQuality = quality,
          ),
        ),
      ),
    );

    await tester.tap(find.byKey(const ValueKey('youtube-quality-selector')));
    await tester.pumpAndSettle();
    expect(find.text('1080p'), findsOneWidget);
    await tester.tap(find.text('720p'));
    await tester.pumpAndSettle();

    expect(selectedQuality, '720p');
  });

  test('expired announcements are removed while future and undated remain', () {
    final now = DateTime.utc(2026, 12, 1, 10);
    final expired = {'id': 1, 'expiresAt': '2026-12-01T10:00:00.000Z'};
    final active = {'id': 2, 'expiresAt': '2026-12-01T10:00:01.000Z'};
    final undated = {'id': 3};

    expect(filterUnexpiredAnnouncements([expired, active, undated], now: now), [
      active,
      undated,
    ]);
  });

  test('YouTube Sunday feed keeps the four most recent Sundays', () {
    String entry(String id, String title, String published) =>
        '<entry><yt:videoId>$id</yt:videoId><title>$title</title>'
        '<published>$published</published></entry>';

    final feed = [
      entry(
        'old00000001',
        'Culte du dimanche 25/01/2026',
        '2026-01-25T10:00:00Z',
      ),
      entry(
        'new00000001',
        'Culte du dimanche 22/02/2026',
        '2026-02-22T10:00:00Z',
      ),
      entry(
        'mid00000001',
        'Culte du dimanche 15/02/2026',
        '2026-02-15T10:00:00Z',
      ),
      entry(
        'mid00000002',
        'Culte du dimanche 08/02/2026',
        '2026-02-08T10:00:00Z',
      ),
      entry(
        'mid00000003',
        'Culte du dimanche 01/02/2026',
        '2026-02-01T10:00:00Z',
      ),
      entry(
        'other000001',
        'Culte du mercredi 25/02/2026',
        '2026-02-25T10:00:00Z',
      ),
    ].join();

    expect(
      parseYouTubeSundayFeed('<feed>$feed</feed>')
          .map((video) => video['id'])
          .toList(),
      ['new00000001', 'mid00000001', 'mid00000002', 'mid00000003'],
    );
  });

  test('Undated fallback videos are not presented as recent Sundays', () {
    final videos = selectRecentSundayVideos([
      {'id': 'fallback0001', 'sundayOfMonth': 1},
      {'id': 'dated000001', 'sundayOfMonth': 4, 'date': '2026-02-22'},
    ]);

    expect(videos.map((video) => video['id']), ['dated000001']);
  });

  testWidgets('Live comment feed displays recent private-live comments', (
    WidgetTester tester,
  ) async {
    final comments = ValueNotifier<List<LiveComment>>([
      LiveComment(id: 'comment-1', sender: 'Aline', text: 'Gloire à Dieu !'),
    ]);
    addTearDown(comments.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: SizedBox(
          width: 360,
          height: 200,
          child: LiveCommentFeed(comments: comments),
        ),
      ),
    );

    expect(
      find.byWidgetPredicate(
        (widget) =>
            widget is RichText &&
            widget.text.toPlainText() == 'Aline: Gloire à Dieu !',
      ),
      findsOneWidget,
    );
    comments.value = [
      const LiveComment(id: 'comment-2', sender: 'Paul', text: 'Amen !'),
      ...comments.value,
    ];
    await tester.pump();

    expect(
      find.byWidgetPredicate(
        (widget) =>
            widget is RichText && widget.text.toPlainText() == 'Paul: Amen !',
      ),
      findsOneWidget,
    );
  });

  testWidgets('Private live player embeds without a separate screen', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: LiveScreen(
          embedded: true,
          initialLive: {
            'privateLive': {'actif': true, 'title': 'Direct privé EGC'},
          },
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Direct privé EGC'), findsOneWidget);
    expect(find.text('Rejoindre le direct privé'), findsOneWidget);
    expect(find.byType(AppBar), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Encouragement page announces Pastor Marc Sakala posts', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const MaterialApp(home: EncouragementScreen()));

    expect(
      find.text(
        'Ici seront publiés les encouragements du pasteur Marc Sakala.',
      ),
      findsOneWidget,
    );
    expect(find.text('Impossible de charger le verset du jour.'), findsNothing);
  });

  testWidgets('Church locations can be shared through messaging apps', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const MaterialApp(home: LocationsScreen()));
    await tester.pump();

    await tester.scrollUntilVisible(
      find.text('Partager l’emplacement'),
      240,
      scrollable: find.byType(Scrollable).first,
    );

    expect(find.text('Brazzaville'), findsWidgets);
    expect(find.text('Pointe-Noire'), findsOneWidget);
    expect(find.text('Oyo'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('locations-share-whatsapp')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('locations-share-facebook')),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('locations-share-sms')), findsOneWidget);
    expect(
      find.byKey(const ValueKey('locations-share-native')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('locations-open-directions')),
      findsOneWidget,
    );
  });

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    rootBundle.evict('assets/plan_lecture.json');
    rootBundle.evict('assets/bible-segond-21.json');
  });

  testWidgets('EGC follows the Android system dark theme', (
    WidgetTester tester,
  ) async {
    tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
    addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);

    await tester.pumpWidget(EgcApp(networkStatusCheck: () async => false));
    await tester.pump();

    final theme = Theme.of(tester.element(find.byType(HomeShell)));
    expect(theme.brightness, Brightness.dark);
    expect(theme.scaffoldBackgroundColor, const Color(0xFF0A1624));
    expect(theme.colorScheme.onSurface, egcSoftWhite);
    expect(theme.textTheme.bodyMedium?.color, egcSoftWhite);
    expect(tester.takeException(), isNull);

    await tester.pump(const Duration(seconds: 6));
    await tester.pumpWidget(
      MaterialApp(theme: theme, home: const ReadingPlanScreen()),
    );
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    final planScaffold = tester.widget<Scaffold>(find.byType(Scaffold));
    expect(planScaffold.backgroundColor, theme.scaffoldBackgroundColor);
    final dayCard = tester.widget<Container>(
      find.byKey(const ValueKey('reading-plan-day-card')),
    );
    expect(
      (dayCard.decoration! as BoxDecoration).color,
      theme.colorScheme.surface,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('member login text and surface adapt to both appearances', (
    WidgetTester tester,
  ) async {
    for (final brightness in [Brightness.light, Brightness.dark]) {
      final theme = _contrastTestTheme(brightness);
      final colors = theme.colorScheme;
      await tester.pumpWidget(
        MaterialApp(theme: theme, home: const MemberLoginScreen()),
      );
      await tester.pumpAndSettle();

      final surface = tester.widget<Container>(
        find.byKey(const ValueKey('member-login-form-surface')),
      );
      final heading = tester.widget<Text>(find.text('Se connecter'));
      final description = tester.widget<Text>(
        find.text(
          'Utilisez votre numéro ou e-mail. Pour un premier accès, saisissez uniquement le nom de compte remis par l’administration.',
        ),
      );

      expect((surface.decoration! as BoxDecoration).color, colors.surface);
      expect(heading.style?.color, colors.onSurface);
      expect(description.style?.color, colors.onSurfaceVariant);
      _expectContrast(heading.style!.color!, colors.surface);
      _expectContrast(description.style!.color!, colors.surface);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('member login carousel alternates its welcome messages', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: _contrastTestTheme(Brightness.light),
        home: const MemberLoginScreen(),
      ),
    );
    await tester.pump();

    expect(
      find.text(
        'Connectez-vous pour accéder à toute la plateforme mobile de l’Église Glorieuse du Christ.',
      ),
      findsOneWidget,
    );
    await tester.pump(const Duration(seconds: 7));
    await tester.pump(const Duration(milliseconds: 700));

    expect(
      find.text(
        'Cette année, le Seigneur nous emmène à croître jusqu’à manifester Christ dans sa plénitude.',
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('events page text adapts to both appearances', (
    WidgetTester tester,
  ) async {
    for (final brightness in [Brightness.light, Brightness.dark]) {
      final theme = _contrastTestTheme(brightness);
      final colors = theme.colorScheme;
      await tester.pumpWidget(
        MaterialApp(
          theme: theme,
          home: AnnouncementsScreen(loadEvents: () async => []),
        ),
      );
      await tester.pumpAndSettle();

      final heading = tester.widget<Text>(
        find.text('Découvrez nos événements'),
      );
      final description = tester.widget<Text>(
        find.text('Retrouvez les rendez-vous et les temps forts de l’Église.'),
      );
      final emptyState = tester.widget<Text>(
        find.text('Aucun événement ne correspond à votre recherche.'),
      );

      expect(heading.style?.color, colors.onSurface);
      expect(description.style?.color, colors.onSurfaceVariant);
      expect(emptyState.style?.color, colors.onSurfaceVariant);
      _expectContrast(heading.style!.color!, theme.scaffoldBackgroundColor);
      _expectContrast(description.style!.color!, theme.scaffoldBackgroundColor);
      _expectContrast(emptyState.style!.color!, theme.scaffoldBackgroundColor);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('events refresh while the screen remains open', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    var loadCount = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: AnnouncementsScreen(
          loadEvents: () async {
            loadCount++;
            return [];
          },
        ),
      ),
    );
    await tester.pump();
    expect(loadCount, 1);

    await tester.pump(const Duration(minutes: 5));
    await tester.pump();

    expect(loadCount, greaterThanOrEqualTo(2));
    expect(tester.takeException(), isNull);
  });

  testWidgets('EGC app bar logo matches the current theme', (
    WidgetTester tester,
  ) async {
    for (final brightness in [Brightness.light, Brightness.dark]) {
      await tester.pumpWidget(
        MaterialApp(
          home: Theme(
            data: ThemeData(brightness: brightness),
            child: const Scaffold(appBar: EgcAppBar()),
          ),
        ),
      );

      final logo = tester.widget<Image>(
        find.byKey(const ValueKey('egc-theme-aware-logo')),
      );
      expect(
        logo.image,
        AssetImage(
          brightness == Brightness.dark
              ? 'assets/images/logoNew-transparent.png'
              : 'assets/images/egc-logo-light.png',
        ),
      );
    }
  });

  testWidgets('Reading reminders restore their own times and expose pickers', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_morning_reminder': true,
      'egc_evening_reminder': false,
      'egc_morning_time': '6:35',
      'egc_evening_time': '22:10',
    });

    await tester.pumpWidget(const MaterialApp(home: ReadingRemindersScreen()));
    await tester.pumpAndSettle();

    final morningFinder = find.ancestor(
      of: find.text('Rappel du matin'),
      matching: find.byType(SwitchListTile),
    );
    final eveningFinder = find.ancestor(
      of: find.text('Rappel du soir'),
      matching: find.byType(SwitchListTile),
    );
    final morningTile = tester.widget<SwitchListTile>(morningFinder);
    final eveningTile = tester.widget<SwitchListTile>(eveningFinder);
    final localizations = MaterialLocalizations.of(
      tester.element(find.text('Rappel du matin')),
    );

    expect(morningTile.value, isTrue);
    expect(
      (morningTile.subtitle! as Text).data,
      localizations.formatTimeOfDay(const TimeOfDay(hour: 6, minute: 35)),
    );
    expect(eveningTile.value, isFalse);
    expect(
      (eveningTile.subtitle! as Text).data,
      localizations.formatTimeOfDay(const TimeOfDay(hour: 22, minute: 10)),
    );
    expect(find.byTooltip('Choisir l’heure du matin'), findsOneWidget);
    expect(find.byTooltip('Choisir l’heure du soir'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Invitation offers share channels and requires confirmation', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const MaterialApp(home: InvitationScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    expect(find.text('Choisis un moyen de partage'), findsOneWidget);
    expect(find.text('WhatsApp'), findsOneWidget);
    expect(find.text('Facebook'), findsOneWidget);
    expect(find.text('Message'), findsOneWidget);
    expect(find.text('Gmail'), findsOneWidget);
    expect(find.text('0/3'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.byKey(const ValueKey('invitation-confirm-share')),
          )
          .onPressed,
      isNull,
    );
    final layoutError = tester.takeException();
    expect(layoutError, isNull);
  });

  testWidgets('Invitation shows the completed daily goal from saved progress', (
    WidgetTester tester,
  ) async {
    final now = DateTime.now();
    final today =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    SharedPreferences.setMockInitialValues({
      'egc_invitation_daily_share': '{"date":"$today","count":3}',
    });

    await tester.pumpWidget(const MaterialApp(home: InvitationScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    expect(find.text('3/3'), findsOneWidget);
    expect(find.text('Mission du jour accomplie'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('invitation-confirm-share')),
      findsNothing,
    );
  });

  testWidgets('Invitation reports unreadable daily progress without sharing', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_invitation_daily_share': 'invalid-json',
    });

    await tester.pumpWidget(const MaterialApp(home: InvitationScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    expect(
      find.text('Le suivi quotidien n’est pas disponible sur cet appareil.'),
      findsOneWidget,
    );
    expect(find.text('—/3'), findsOneWidget);
    expect(
      tester
          .widget<InkWell>(
            find.byKey(const ValueKey('invitation-share-whatsapp')),
          )
          .onTap,
      isNull,
    );
  });

  testWidgets('Home Bible statistic counts unique completed chapters', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_bible_completed_chapters': ['Genèse::1', 'Jean::3', 'Genèse::1'],
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    final featureCard = find.byKey(const ValueKey('home-feature-bible'));
    expect(featureCard, findsOneWidget);
    expect(tester.getSize(featureCard), const Size(132, 132));
    final bibleStat = find.byKey(const ValueKey('home-bible-reading-stat'));
    final insightsCarousel = find.byKey(
      const ValueKey('home-insights-carousel'),
    );
    for (
      var attempt = 0;
      attempt < 4 && insightsCarousel.evaluate().isEmpty;
      attempt++
    ) {
      await tester.drag(find.byType(CustomScrollView), const Offset(0, -600));
      await tester.pump();
    }
    expect(insightsCarousel, findsOneWidget);
    for (
      var attempt = 0;
      attempt < 5 && bibleStat.evaluate().isEmpty;
      attempt++
    ) {
      await tester.drag(insightsCarousel, const Offset(-300, 0));
      await tester.pump();
    }
    await tester.pump(const Duration(seconds: 1));

    expect(bibleStat, findsOneWidget);
    expect(tester.getSize(bibleStat), const Size(270, 148));
    expect(
      find.descendant(of: bibleStat, matching: find.text('2')),
      findsOneWidget,
    );
    expect(
      tester
          .widget<Text>(
            find.descendant(of: bibleStat, matching: find.text('2')),
          )
          .style
          ?.fontSize,
      26,
    );
    expect(
      find.descendant(
        of: bibleStat,
        matching: find.text('chapitres bibliques lus'),
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Reading-plan statistics ignore days outside the plan', (
    WidgetTester tester,
  ) async {
    final plan = jsonDecode(
      await rootBundle.loadString('assets/plan_lecture.json'),
    ) as List;
    final planDays = plan
        .map((entry) => (entry as Map<String, dynamic>)['id_jour'] as int)
        .toList();
    SharedPreferences.setMockInitialValues({
      'egc_reading_plan_completed_morning': ['1', '2', '999999'],
      'egc_reading_plan_completed_evening': ['1', '999999'],
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    final insightsCarousel = find.byKey(
      const ValueKey('home-insights-carousel'),
    );
    for (
      var attempt = 0;
      attempt < 4 && insightsCarousel.evaluate().isEmpty;
      attempt++
    ) {
      await tester.drag(find.byType(CustomScrollView), const Offset(0, -600));
      await tester.pump();
    }
    final readingPlanStat = find.byKey(
      const ValueKey('home-reading-plan-stat'),
    );
    for (
      var attempt = 0;
      attempt < 5 && readingPlanStat.evaluate().isEmpty;
      attempt++
    ) {
      await tester.drag(insightsCarousel, const Offset(-300, 0));
      await tester.pump();
    }
    final percentage = (100 / planDays.length)
        .toStringAsFixed(1)
        .replaceFirst('.', ',');
    expect(
      find.descendant(
        of: readingPlanStat,
        matching: find.text('1 / ${planDays.length} jours'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: readingPlanStat,
        matching: find.text('Jour actuel 2 · $percentage % validés'),
      ),
      findsOneWidget,
    );

    await _pumpReadingPlanScreen(tester);
    expect(
      find.text('${(100 / planDays.length).toStringAsFixed(0)} %'),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Home countdown is displayed inside the carousel', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final brazzavilleNow = DateTime.now().toUtc().add(const Duration(hours: 1));
    final nextDay = (brazzavilleNow.weekday % 7) + 1;
    SharedPreferences.setMockInitialValues({
      'egc_cached_announcements':
          '[{"type":"Culte","countdownEnabled":true,'
          '"directDay":"$nextDay","directTime":"23:59"}]',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    final countdown = find.byKey(const ValueKey('direct-countdown-card'));
    final carousel = find.byKey(const ValueKey('home-carousel-page-view'));
    expect(countdown, findsOneWidget);
    expect(find.text('Prochain direct dans'), findsOneWidget);
    expect(
      tester.getTopLeft(countdown).dy,
      greaterThan(tester.getTopLeft(carousel).dy),
    );
    expect(
      tester.getBottomRight(countdown).dy,
      lessThanOrEqualTo(tester.getBottomRight(carousel).dy),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'Home carousel shows a random Bible verse and refreshes it every two minutes',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(393, 852);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      SharedPreferences.setMockInitialValues({
        'egc_cached_announcements': '[]',
        'egc_home_live_status': '{"actif":false}',
      });

      await tester.pumpWidget(
        MaterialApp(home: HomeScreen(networkStatusCheck: () async => true)),
      );
      await _showHomeCarouselVerse(tester);
      await _waitForHomeCarouselVerse(tester);

      final initialSlide = _homeCarouselVerseSlideFinder();
      expect(initialSlide, findsOneWidget);
      final displayedTexts = tester
          .widgetList<Text>(
            find.descendant(of: initialSlide, matching: find.byType(Text)),
          )
          .map((text) => text.data)
          .toList();
      expect(displayedTexts, hasLength(3));
      expect(displayedTexts[0], matches(RegExp(r'^.+ \d+:\d+$')));
      expect(displayedTexts[1], isNotEmpty);
      expect(
        displayedTexts[2],
        anyOf(
          'Louis Segond 1910',
          'Segond 21',
          'Français courant 1997',
          'Bible du Semeur 2000',
        ),
      );
      final initialSlideKey = _homeCarouselVerseSlideKey(tester);

      await tester.pump(const Duration(minutes: 2, seconds: 5));
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(seconds: 3)),
      );
      await tester.pump();
      await _waitForHomeCarouselVerseRefresh(tester, initialSlideKey);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  testWidgets('Home hides the countdown as soon as the live is active', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_cached_announcements':
          '[{"type":"Culte","countdownEnabled":true,'
          '"directDay":"7","directTime":"23:59"}]',
      'egc_home_live_status': '{"actif":true}',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    expect(find.byKey(const ValueKey('direct-countdown-card')), findsNothing);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets(
    'Live carousel slide shows a red live badge and anchored speaker',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(393, 852);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      SharedPreferences.setMockInitialValues({
        'egc_cached_announcements':
            '[{"type":"Culte","countdownEnabled":true,'
            '"orateur":"Pasteur Tony Ngoma",'
            '"orateurImage":"https://example.test/speaker.png"}]',
        'egc_home_live_status': '{"actif":true}',
      });

      await tester.pumpWidget(
        MaterialApp(home: HomeScreen(networkStatusCheck: () async => true)),
      );
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 100)),
      );
      await tester.pump();

      final carousel = find.byKey(const ValueKey('home-carousel-page-view'));
      for (
        var attempt = 0;
        attempt < 8 &&
            find
                .byKey(const ValueKey('home-live-status-badge'))
                .evaluate()
                .isEmpty;
        attempt++
      ) {
        await tester.drag(carousel, const Offset(-330, 0));
        await tester.pump(const Duration(milliseconds: 400));
      }

      final liveBadge = find.byKey(const ValueKey('home-live-status-badge'));
      final portrait = find.byKey(
        const ValueKey('carousel-live-speaker-portrait'),
      );
      expect(liveBadge, findsOneWidget);
      expect(
        find.byKey(const ValueKey('home-live-status-dot')),
        findsOneWidget,
      );
      expect(portrait, findsOneWidget);
      expect(
        tester.getBottomRight(portrait).dy,
        closeTo(tester.getBottomRight(carousel).dy, 1),
      );
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  testWidgets('Main carousel shows the speaker portrait at bottom right', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_cached_announcements':
          '[{"type":"Formation","showInCarousel":true,'
          '"title":"Formation","orateur":"Pasteur Tony Ngoma"}]',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    final portrait = find.byKey(const ValueKey('carousel-speaker-portrait'));
    final carousel = find.byKey(const ValueKey('home-carousel-frame'));
    expect(portrait, findsOneWidget);
    expect(
      tester.getTopLeft(portrait).dx,
      greaterThan(tester.getCenter(carousel).dx),
    );
    expect(
      tester.getBottomRight(portrait).dy,
      closeTo(tester.getBottomRight(carousel).dy + 18, 1),
    );
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('Home countdown alternates every ten seconds', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_cached_announcements':
          '[{"type":"Culte","countdownEnabled":true,'
          '"directDay":"7","directTime":"23:59"}]',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    final countdown = find.byKey(const ValueKey('direct-countdown-card'));
    expect(countdown, findsOneWidget);

    await tester.pump(const Duration(seconds: 9));
    expect(countdown, findsOneWidget);

    await tester.pump(const Duration(seconds: 1));
    expect(countdown, findsNothing);

    await tester.pump(const Duration(seconds: 9));
    expect(countdown, findsNothing);

    await tester.pump(const Duration(seconds: 1));
    expect(countdown, findsOneWidget);
    expect(tester.takeException(), isNull);

    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('Member carousel greets the member by first name', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_member_profile': '{"id":23,"firstName":"Divin"}',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    expect(find.text('Bonjour Divin'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('carousel-member-greeting')),
      findsOneWidget,
    );
    expect(
      tester.widget<Text>(find.text('Bonjour Divin')).style?.fontFamily,
      isNull,
    );
    expect(find.text('Accède à ton plan de lecture'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Bible reminder uses the member first name', (
    WidgetTester tester,
  ) async {
    if (DateTime.now().hour < 7) return;
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_member_profile': '{"id":23,"firstName":"Divin"}',
      'egc_daily_bible_read_date': '1900-01-01',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    await tester.drag(
      find.byKey(const ValueKey('home-carousel-page-view')),
      const Offset(-300, 0),
    );
    await tester.pumpAndSettle();

    expect(find.text('Bonjour Divin'), findsOneWidget);
    expect(
      find.text('Tu n’as pas encore ouvert ta Bible aujourd’hui.'),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Visitors can access the Bible and plan a church visit', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 4));

    expect(
      find.text('Bienvenue à l’Église Glorieuse du Christ'),
      findsOneWidget,
    );
    expect(
      find.textContaining('Bible et Visiteurs restent accessibles.'),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('visitor-sign-in')), findsNothing);
    expect(find.text('Rubriques'), findsNothing);
    expect(find.text('Visiteurs'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('shell-tab-1')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('La Sainte Bible'), findsOneWidget);
    expect(find.text('Lire la Bible'), findsOneWidget);
    expect(find.text('Plan de lecture de l’Église'), findsNothing);
    expect(find.byKey(const ValueKey('shell-tab-0')), findsNothing);

    await tester.binding.handlePopRoute();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byKey(const ValueKey('shell-tab-0')), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('shell-tab-1')));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(find.byKey(const ValueKey('egc-appbar-back-button')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byKey(const ValueKey('shell-tab-0')), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('shell-tab-2')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Prévenir l’équipe de ma visite'), findsOneWidget);
    expect(find.byKey(const ValueKey('shell-tab-0')), findsNothing);
    await tester.tap(find.text('Prévenir l’équipe de ma visite'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Planifier ma visite'), findsOneWidget);
    await tester.pageBack();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byKey(const ValueKey('shell-tab-0')), findsNothing);
    await tester.tap(find.byKey(const ValueKey('visitor-journey-back-button')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byKey(const ValueKey('shell-tab-0')), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('shell-tab-0')));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(
      find.byKey(const ValueKey('home-carousel-slide-visitor-welcome-0')),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));
    expect(find.text('ESPACE MEMBRE'), findsOneWidget);
    expect(find.text('Créer mon compte'), findsNothing);
    expect(find.text('Inscription'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Connected visitors can schedule another person’s visit', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(home: VisitorJourneyScreen(isMemberConnected: true)),
    );
    expect(
      find.text('Planifier la visite de quelqu’un d’autre'),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const ValueKey('visitor-plan-visit')));
    await tester.pumpAndSettle();

    expect(find.byType(VisitScreen), findsOneWidget);
    expect(find.text('Planifier la visite de quelqu’un d’autre'), findsWidgets);
    expect(
      find.byWidgetPredicate(
        (widget) =>
            widget is InputDecorator &&
            widget.decoration.labelText == 'Prénom de la personne',
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Restored members open the donation tab instead of visitors', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'approved-member-token',
      'egc_member_session_expires_at': DateTime.now()
          .add(const Duration(days: 3))
          .millisecondsSinceEpoch,
      'egc_member_status': 'confirmed',
      'egc_member_id': 18,
      'egc_member_profile': '{"id":18,"firstName":"Aline"}',
      'egc_member_approval_welcome_seen_18': true,
    });

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    await tester.tap(find.byKey(const ValueKey('shell-tab-2')));
    await tester.pump(const Duration(milliseconds: 300));

    expect(find.text('Je donne à EGC'), findsOneWidget);
    expect(find.text('Prévenir l’équipe de ma visite'), findsNothing);
    expect(find.byKey(const ValueKey('shell-tab-0')), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Members can sign out and return to Bible-only access', (
    WidgetTester tester,
  ) async {
    final expiresAt = DateTime.now()
        .add(const Duration(days: 3))
        .millisecondsSinceEpoch;
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'approved-member-token',
      'egc_member_session_expires_at': expiresAt,
      'egc_member_status': 'confirmed',
      'egc_member_id': 18,
      'egc_member_profile': '{"id":18,"firstName":"Aline"}',
      'egc_member_approval_welcome_seen_18': true,
    });

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    expect(find.byKey(const ValueKey('shell-tab-logout')), findsNothing);
    await tester.tap(find.byKey(const ValueKey('shell-tab-3')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Connecté'), findsOneWidget);
    expect(find.byKey(const ValueKey('profile-login-submit')), findsNothing);
    expect(find.byKey(const ValueKey('profile-logout')), findsOneWidget);
    expect(
      find.byKey(const ValueKey('egc-appbar-back-button')),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('shell-tab-0')), findsNothing);
    expect(find.text('Conditions générales d’utilisation'), findsOneWidget);
    final logoutButton = find.byKey(const ValueKey('profile-logout'));
    await tester.drag(find.byType(ListView).last, const Offset(0, -400));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(logoutButton);
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump(const Duration(milliseconds: 300));
    expect(
      find.text('Voulez-vous vraiment vous déconnecter de l’application ?'),
      findsOneWidget,
    );
    var prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('egc_member_session'), 'approved-member-token');
    await tester.tap(find.byKey(const ValueKey('profile-logout-cancel')));
    await tester.pump(const Duration(milliseconds: 300));
    prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('egc_member_session'), 'approved-member-token');

    await tester.tap(logoutButton);
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(find.byKey(const ValueKey('profile-logout-confirm')));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump(const Duration(milliseconds: 300));

    prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('egc_member_session'), isNull);
    expect(find.byKey(const ValueKey('shell-tab-logout')), findsNothing);
    expect(find.text('La Sainte Bible'), findsOneWidget);
    expect(find.byKey(const ValueKey('shell-tab-0')), findsNothing);
    await tester.tap(find.byKey(const ValueKey('egc-appbar-back-button')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Visiteurs'), findsOneWidget);
    expect(find.byKey(const ValueKey('shell-tab-0')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Visitor section links to optional terms of use', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const MaterialApp(home: VisitorJourneyScreen()));
    await tester.drag(
      find.descendant(
        of: find.byType(VisitorJourneyScreen),
        matching: find.byType(ListView),
      ),
      const Offset(0, -700),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Conditions générales d’utilisation'));
    await tester.pumpAndSettle();

    expect(
      find.text(
        'Version consultable — aucune case d’acceptation n’est requise à l’inscription.',
      ),
      findsOneWidget,
    );
    await tester.drag(
      find.descendant(
        of: find.byType(TermsOfUseScreen),
        matching: find.byType(ListView),
      ),
      const Offset(0, -700),
    );
    await tester.pumpAndSettle();
    expect(find.text('Données personnelles'), findsOneWidget);
  });

  testWidgets('Prayer screen shows the salvation prayer on request', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const MaterialApp(home: PrayerScreen()));
    await tester.tap(find.text('Prière du salut'));
    await tester.pumpAndSettle();

    expect(
      find.textContaining("Je viens à toi tel que je suis, aujourd'hui."),
      findsOneWidget,
    );
    expect(
      find.textContaining('Merci pour ton salut et pour ta fidélité.'),
      findsOneWidget,
    );
  });

  test('next direct countdown uses the weekly Brazzaville schedule', () {
    final nextSunday = nextDirectAt({
      'countdownEnabled': true,
      'directDay': '7',
      'directTime': '09:30',
    }, now: DateTime.utc(2026, 6, 2, 11));

    expect(nextSunday, DateTime.utc(2026, 6, 7, 8, 30));
    expect(
      nextDirectAt({
        'countdownEnabled': true,
        'directDay': '7',
        'directTime': 'bad',
      }, now: DateTime.utc(2026, 6, 2, 11)),
      isNull,
    );
  });

  testWidgets('Restored member session reveals all Bible resources', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'approved-member-token',
      'egc_member_session_expires_at': DateTime.now()
          .add(const Duration(days: 10))
          .millisecondsSinceEpoch,
    });

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    await tester.tap(find.byKey(const ValueKey('shell-tab-1')));
    await tester.pump(const Duration(milliseconds: 300));

    expect(find.text('La Sainte Bible'), findsOneWidget);
    expect(find.text('Lire la Bible'), findsOneWidget);
    expect(find.text('Plan de lecture de l’Église'), findsOneWidget);
    expect(find.text('Plan de lecture personnalisé'), findsOneWidget);
    expect(find.text('Rappels de lecture'), findsOneWidget);
    expect(find.text('Se connecter'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Visitor carousel offers member sign-in', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({});

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    final signInButton = find.byKey(const ValueKey('visitor-carousel-login'));
    expect(signInButton, findsOneWidget);
    expect(signInButton.hitTestable(), findsOneWidget);

    await tester.tap(signInButton);
    await tester.pump(const Duration(milliseconds: 500));
    expect(tester.takeException(), isNull);
    expect(
      find.byKey(const ValueKey('member-login-phone'), skipOffstage: false),
      findsOneWidget,
    );
  });

  testWidgets(
    'Pending member keeps full app access until an admin rejects them',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(393, 852);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      SharedPreferences.setMockInitialValues({
        'egc_member_session': 'pending-member-token',
        'egc_member_session_expires_at': DateTime.now()
            .add(const Duration(days: 10))
            .millisecondsSinceEpoch,
        'egc_member_status': 'pending',
        'egc_member_id': 17,
        'egc_member_profile': '{"id":17,"firstName":"Aline","lastName":"Moké"}',
      });

      await tester.pumpWidget(const MaterialApp(home: HomeShell()));
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 100)),
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 4));

      expect(find.text('Rubriques'), findsOneWidget);
      expect(find.text('Dons'), findsOneWidget);
      expect(find.text('Mon Profil'), findsOneWidget);
      expect(find.byKey(const ValueKey('shell-tab-logout')), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('Rejected member is limited to Bible, visitors and profile', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'rejected-member-token',
      'egc_member_session_expires_at': DateTime.now()
          .add(const Duration(days: 10))
          .millisecondsSinceEpoch,
      'egc_member_status': 'rejected',
      'egc_member_id': 17,
      'egc_member_profile': '{"id":17,"firstName":"Aline","lastName":"Moké"}',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    expect(find.text('Bible'), findsOneWidget);
    expect(find.text('Visiteurs'), findsOneWidget);
    expect(find.text('Mon Profil'), findsOneWidget);
    expect(find.text('Dons'), findsNothing);
    expect(find.text('Rubriques'), findsNothing);
    expect(find.byKey(const ValueKey('shell-tab-logout')), findsNothing);

    await tester.tap(find.byKey(const ValueKey('shell-tab-2')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Connecté'), findsOneWidget);
    expect(find.byKey(const ValueKey('profile-login-submit')), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Approved member sees welcome before all app sections', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'approved-member-token',
      'egc_member_session_expires_at': DateTime.now()
          .add(const Duration(days: 10))
          .millisecondsSinceEpoch,
      'egc_member_status': 'confirmed',
      'egc_member_id': 18,
    });

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    expect(
      find.text('Bienvenue à l’Église Glorieuse du Christ'),
      findsOneWidget,
    );
    await tester.tap(
      find.byKey(const ValueKey('member-approval-welcome-continue')),
    );
    await tester.pump();

    expect(find.text('Rubriques'), findsOneWidget);
    expect(find.text('Dons'), findsOneWidget);
    expect(find.text('Mon Profil'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Formation carousel slide opens its registration form', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'approved-member-token',
      'egc_member_session_expires_at': DateTime.now()
          .add(const Duration(days: 10))
          .millisecondsSinceEpoch,
      'egc_member_status': 'confirmed',
      'egc_cached_announcements': '[{"id":11,"title":"Formation de discipulat","type":"Formation","date":"Dès lundi","lieu":"Brazzaville","contenu":"Grandissez dans la foi et la connaissance de la Parole.","image":"","showInCarousel":true}]',
    });

    await tester.pumpWidget(const MaterialApp(home: HomeShell()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));

    expect(
      find.text('FORMATION EN COURS · INSCRIPTIONS OUVERTES'),
      findsOneWidget,
    );
    expect(find.text('Formation de discipulat'), findsWidgets);
    expect(find.text('S’inscrire à cette formation'), findsNothing);

    await tester.tap(
      find.byKey(const ValueKey('home-carousel-slide-announcement-0')),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));

    expect(find.text('PARCOURS DE FORMATION'), findsOneWidget);
    expect(
      find.text(
        'Renseignez vos coordonnées pour envoyer votre demande d’inscription.',
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Profile shows the saved identifier and member login form', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_member_profile':
          '{"email":"membre@example.org","phone":"+243000000000"}',
    });

    await tester.pumpWidget(const MaterialApp(home: ProfileScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    final identifier = tester.widget<TextField>(
      find.byKey(const ValueKey('profile-login-identifier')),
    );
    expect(identifier.controller?.text, 'membre@example.org');
    expect(
      find.byKey(const ValueKey('profile-login-password')),
      findsOneWidget,
    );
    expect(
      tester
          .widget<FilledButton>(
            find.byKey(const ValueKey('profile-login-submit')),
          )
          .onPressed,
      isNotNull,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Profile shows logout instead of login when connected', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_member_profile': jsonEncode({
        'firstName': 'Aline',
        'lastName': 'Moké',
        'phone': '+242061234567',
        'email': 'aline@example.org',
        'address': 'Rue de la Paix',
        'city': 'Brazzaville',
        'district': 'Poto-Poto',
      }),
    });
    await tester.pumpWidget(
      const MaterialApp(home: ProfileScreen(isMemberConnected: true)),
    );
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    expect(find.text('Connecté'), findsOneWidget);
    expect(find.byKey(const ValueKey('profile-logout')), findsOneWidget);
    expect(
      find.byKey(const ValueKey('profile-change-member-photo')),
      findsOneWidget,
    );
    expect(find.text('Mes informations'), findsOneWidget);
    expect(find.text('Aline'), findsNothing);
    expect(find.text('Rue de la Paix'), findsNothing);
    expect(
      find.byKey(const ValueKey('profile-edit-information')),
      findsNothing,
    );

    await tester.tap(find.byKey(const ValueKey('profile-toggle-information')));
    await tester.pump();

    expect(find.text('Aline'), findsOneWidget);
    expect(find.text('Rue de la Paix'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('profile-edit-information')),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('profile-login-submit')), findsNothing);
    expect(find.text('Mon courrier'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Profile explains when a requested church role is rejected', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_member_profile': jsonEncode({
        'churchRole': 'Communication',
        'churchRoleStatus': 'rejected',
      }),
    });
    await tester.pumpWidget(
      const MaterialApp(home: ProfileScreen(isMemberConnected: true)),
    );
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    expect(
      find.text(
        'Votre demande de fonction a été rejetée. Veuillez vous rapprocher de la direction.',
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Profile restores its photo and church role offline', (
    WidgetTester tester,
  ) async {
    final cacheDirectory = await tester.runAsync(
      () => Directory.systemTemp.createTemp('egc-profile-cache-'),
    );
    if (cacheDirectory == null) {
      throw StateError('Impossible de créer le répertoire de cache du test.');
    }
    addTearDown(() async {
      await tester.runAsync(() async {
        if (await cacheDirectory.exists()) {
          await cacheDirectory.delete(recursive: true);
        }
      });
    });

    const pathProviderChannel = MethodChannel(
      'plugins.flutter.io/path_provider',
    );
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(pathProviderChannel, (call) async {
      if (call.method == 'getApplicationSupportDirectory') {
        return cacheDirectory.path;
      }
      throw MissingPluginException('Unexpected method: ${call.method}');
    });
    addTearDown(
      () => messenger.setMockMethodCallHandler(pathProviderChannel, null),
    );

    final photoBytes = base64Decode(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
    );
    await tester.runAsync(
      () => File(
        '${cacheDirectory.path}${Platform.pathSeparator}'
        'egc_member_profile_photo_42.bin',
      ).writeAsBytes(photoBytes),
    );
    SharedPreferences.setMockInitialValues({
      'egc_member_id': 42,
      'egc_member_session': '',
      'egc_member_profile': jsonEncode({
        'id': 42,
        'email': 'membre@example.org',
        'churchRole': 'Communication',
        'churchRoleStatus': 'approved',
      }),
    });

    await tester.pumpWidget(
      const MaterialApp(home: ProfileScreen(isMemberConnected: true)),
    );
    for (var attempt = 0; attempt < 20; attempt++) {
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 100)),
      );
      await tester.pump();
      if (find.text('Modifier ma photo').evaluate().isNotEmpty) break;
    }

    expect(
      find.byWidgetPredicate(
        (widget) => widget is Image && widget.image is MemoryImage,
      ),
      findsOneWidget,
    );
    expect(
      tester
          .widget<Text>(find.byKey(const ValueKey('profile-church-role-name')))
          .data,
      'Communication',
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Member can request the Communication department', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(
      const MaterialApp(home: ProfileScreen(isMemberConnected: true)),
    );
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    final churchStatus = find.byKey(const ValueKey('profile-church-status'));
    await tester.ensureVisible(churchStatus);
    await tester.tap(churchStatus);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Serviteur').last);
    await tester.pumpAndSettle();

    final department = find.byKey(const ValueKey('profile-church-department'));
    await tester.ensureVisible(department);
    await tester.tap(department);
    await tester.pumpAndSettle();
    expect(find.text('Chef de département'), findsOneWidget);
    await tester.tap(find.text('Communication').last);
    await tester.pumpAndSettle();

    final roleName = find.byKey(const ValueKey('profile-church-role-name'));
    expect(roleName, findsOneWidget);
    expect(tester.widget<Text>(roleName).style?.fontSize, 26);
    expect(
      find.byKey(const ValueKey('profile-church-role-verified')),
      findsNothing,
    );
    expect(
      tester
          .widget<FilledButton>(
            find.byKey(const ValueKey('profile-save-church-role')),
          )
          .onPressed,
      isNotNull,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Mailbox shows an empty state without saved tracking tokens', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({});

    await tester.pumpWidget(const MaterialApp(home: MailboxScreen()));
    await tester.pumpAndSettle();

    expect(find.text('Mon courrier'), findsOneWidget);
    expect(
      find.text(
        'Votre courrier et le suivi de vos formations apparaîtront ici.',
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'App ignores legacy color preferences but keeps the text size preference',
    (WidgetTester tester) async {
      const pageBackground = Color(0xFFEAF1FF);
      const surface = Color(0xFFF3F7FF);
      const text = Color(0xFF102A50);
      SharedPreferences.setMockInitialValues({
        'egc_app_settings_v1': jsonEncode({
          'pageBackground': pageBackground.toARGB32(),
          'interfaceSurface': surface.toARGB32(),
          'interfaceText': text.toARGB32(),
        }),
      });

      await tester.pumpWidget(const EgcApp());
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 150)),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      final theme = Theme.of(tester.element(find.byType(HomeShell)));
      expect(theme.scaffoldBackgroundColor, const Color(0xFFF5F7FB));
      expect(theme.colorScheme.surface, Colors.white);
      expect(theme.textTheme.bodyMedium?.color, const Color(0xFF17243B));
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('App settings expose only text and element size controls', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_app_settings_v1': jsonEncode({
        'homeCarouselColor': const Color(0xFFDC2626).toARGB32(),
        'featureImages': {'bible': false},
        'featureOrder': ['statistics'],
        'textScale': 1.2,
      }),
    });
    final settings = EgcAppSettings();
    await settings.load();

    await tester.pumpWidget(
      MaterialApp(home: AppSettingsScreen(settings: settings)),
    );
    expect(find.byType(Slider), findsNWidgets(3));
    expect(find.text('Taille des écrits'), findsOneWidget);
    expect(find.text('Taille des rubriques'), findsOneWidget);
    expect(find.text('Taille des cartes statistiques'), findsOneWidget);
    expect(find.text('Thème et couleurs'), findsNothing);
    expect(find.text('Carrousel'), findsNothing);
    expect(find.text('Disposition des rubriques'), findsNothing);
    expect(settings.textScale, 1.2);
    expect(settings.showsFeatureImage('bible'), isTrue);
    expect(
      settings.featureOrder,
      HomeScreen.features.map((feature) => feature.$3).toList(),
    );
    await settings.setSectionScale(1.2);

    final prefs = await SharedPreferences.getInstance();
    final storedSettings =
        jsonDecode(prefs.getString('egc_app_settings_v1')!) as Map;
    expect(storedSettings.keys.toSet(), {
      'textScale',
      'sectionScale',
      'statisticsScale',
    });
    settings.dispose();
    expect(tester.takeException(), isNull);
  });

  testWidgets('Bible resources and reading plan match the mobile layout', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const MaterialApp(home: BibleScreen()));
    await tester.pump();

    expect(find.text('La Sainte Bible'), findsOneWidget);
    expect(find.text('Lire la Bible'), findsOneWidget);
    expect(find.text('Plan de lecture de l’Église'), findsOneWidget);

    await tester.tap(find.text('Plan de lecture de l’Église'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(
      find.text(
        'Bienvenue dans le plan de\nlecture de l’Église\nGlorieuse du Christ',
      ),
      findsOneWidget,
    );
    expect(find.text('Jour 1'), findsOneWidget);
    expect(find.text('Genèse 1-3'), findsOneWidget);
    expect(find.text('Matthieu 1-2'), findsOneWidget);

    final completeButton = find.byKey(
      const ValueKey('reading-plan-complete-day'),
    );
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNull);

    await tester.tap(find.byKey(const ValueKey('reading-plan-morning')));
    await _pumpTransition(tester);
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNull);

    await tester.tap(find.byKey(const ValueKey('reading-plan-evening')));
    await _pumpTransition(tester);
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNotNull);

    await tester.tap(completeButton);
    await _pumpTransition(tester);
    expect(find.text('Jour 2'), findsOneWidget);
    expect(find.text('Genèse 4-6'), findsOneWidget);
    expect(
      tester
          .widget<Checkbox>(find.byKey(const ValueKey('reading-plan-morning')))
          .value,
      isFalse,
    );
    expect(
      tester
          .widget<Checkbox>(find.byKey(const ValueKey('reading-plan-evening')))
          .value,
      isFalse,
    );
    expect(find.text('Jour suivant'), findsNothing);
    expect(find.text('Jour précédent'), findsNothing);
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNull);

    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getStringList('egc_reading_plan_completed'), contains('1'));
    expect(
      prefs.getStringList('egc_reading_plan_completed_morning'),
      contains('1'),
    );
    expect(
      prefs.getStringList('egc_reading_plan_completed_evening'),
      contains('1'),
    );
    expect(
      prefs.getStringList('egc_reading_plan_completed_morning'),
      isNot(contains('2')),
    );
    expect(
      prefs.getStringList('egc_reading_plan_completed_evening'),
      isNot(contains('2')),
    );

    await tester.tap(find.byKey(const ValueKey('reading-plan-morning')));
    await _pumpTransition(tester);
    expect(find.text('Marquer comme terminé'), findsOneWidget);
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNull);
    expect(prefs.getStringList('egc_reading_plan_completed'), contains('1'));
    await tester.tap(find.byKey(const ValueKey('reading-plan-evening')));
    await _pumpTransition(tester);
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNotNull);
    await tester.tap(completeButton);
    await _pumpTransition(tester);
    expect(find.text('Jour 3'), findsOneWidget);
    expect(
      prefs.getStringList('egc_reading_plan_completed'),
      containsAll(['1', '2']),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Reading-plan progress keeps one decimal place', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    SharedPreferences.setMockInitialValues({
      'egc_reading_plan_completed': ['1', '2', '3', '4', '5'],
    });
    await _pumpReadingPlanScreen(tester);

    expect(find.text('1,5 %'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Reading-plan passages open from the bundled Segond 21 Bible', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await _pumpReadingPlanScreen(tester);

    await tester.tap(find.byKey(const ValueKey('reading-plan-open-matin')));
    await _pumpTransition(tester);
    await _waitForReadingPassage(tester);

    expect(find.text('Lecture du matin'), findsOneWidget);
    expect(find.text('Bible Segond 21'), findsOneWidget);
    expect(
      find.textContaining('Au commencement, Dieu créa le ciel et la terre.'),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const ValueKey('reading-plan-mark-verse-0')));
    await _pumpTransition(tester);
    expect(find.textContaining('versets lus'), findsOneWidget);
    expect(find.byKey(const ValueKey('reading-plan-resume')), findsOneWidget);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getInt('egc_reading_plan_verse_1_morning_last'), 0);

    await tester.tap(find.byKey(const ValueKey('reading-plan-resume')));
    await _pumpTransition(tester);
    expect(tester.takeException(), isNull);

    await tester.tap(find.byIcon(Icons.arrow_back));
    await _pumpTransition(tester);
    expect(
      tester
          .widget<Checkbox>(find.byKey(const ValueKey('reading-plan-morning')))
          .value,
      isFalse,
    );
    expect(find.textContaining('En cours · 1/'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('reading-plan-open-matin')));
    await _pumpTransition(tester);
    await _waitForReadingPassage(tester);
    expect(find.text('1 / 80 versets lus'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('reading-plan-resume')));
    await _pumpTransition(tester);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Reading-plan history lists read morning and evening passages', (
    WidgetTester tester,
  ) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList('egc_reading_plan_completed', ['1']);
    await prefs.setStringList('egc_reading_plan_completed_morning', ['1']);
    await prefs.setStringList('egc_reading_plan_completed_evening', ['1']);
    await prefs.setString(
      'egc_reading_plan_verse_2_morning_reference',
      'Genèse 4-6',
    );
    await prefs.setInt('egc_reading_plan_verse_2_morning_last', 9);
    await prefs.setInt('egc_reading_plan_verse_2_morning_total', 80);

    await tester.pumpWidget(
      const MaterialApp(home: ReadingPlanHistoryScreen()),
    );
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 500)),
    );
    await tester.pump();

    expect(find.text('Historique du plan de lecture'), findsOneWidget);
    expect(find.text('Jour 1'), findsOneWidget);
    expect(find.text('Matin · Genèse 1-3 · Lu'), findsOneWidget);
    expect(find.text('Soir · Matthieu 1-2 · Lu'), findsOneWidget);
    expect(find.text('Terminé'), findsOneWidget);
    expect(find.text('Jour 2'), findsOneWidget);
    expect(
      find.text('Matin · Genèse 4-6 · En cours · 10/80 versets'),
      findsOneWidget,
    );
    expect(find.text('En cours'), findsOneWidget);
    expect(find.textContaining('Soir · Matthieu 3-4'), findsNothing);
    expect(find.text('Jour 3'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Reading-plan days without morning readings remain completable', (
    WidgetTester tester,
  ) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(
      'egc_reading_plan_completed',
      List.generate(330, (index) => '${index + 1}'),
    );
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    tester.view.viewPadding = const FakeViewPadding(top: 24);
    tester.view.padding = const FakeViewPadding(top: 24);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetViewPadding);
    addTearDown(tester.view.resetPadding);

    await _pumpReadingPlanScreen(tester);

    expect(find.text('Jour 331'), findsOneWidget);
    expect(find.text('Aucune lecture prévue le matin.'), findsOneWidget);
    expect(find.text('Apocalypse 15-16'), findsOneWidget);
    final completeButton = find.byKey(
      const ValueKey('reading-plan-complete-day'),
    );
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNull);
    await tester.tap(find.byKey(const ValueKey('reading-plan-evening')));
    await _pumpTransition(tester);
    expect(tester.widget<FilledButton>(completeButton).onPressed, isNotNull);
    await tester.tap(completeButton);
    await _pumpTransition(tester);
    expect(find.text('Jour 332'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Reading-plan verse ranges use Android Segond 21 references', (
    WidgetTester tester,
  ) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(
      'egc_reading_plan_completed',
      List.generate(214, (index) => '${index + 1}'),
    );
    await prefs.setString(
      'egc_reading_plan_verse_215_morning_reference',
      'Psaume 119 verset 117 à la fin',
    );
    await prefs.setInt('egc_reading_plan_verse_215_morning_last', 30);
    await prefs.setInt('egc_reading_plan_verse_215_morning_total', 60);
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await _pumpReadingPlanScreen(tester);

    expect(find.text('Jour 215'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('reading-plan-open-matin')));
    await _pumpTransition(tester);
    await _waitForReadingPassage(tester);

    expect(find.text('Psaumes · Chapitre 119'), findsOneWidget);
    expect(find.text('119:117'), findsOneWidget);
    expect(
      find.textContaining('Sois mon appui! Ainsi je serai sauvé'),
      findsOneWidget,
    );
    expect(find.text('31 / 60 versets lus'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('reading-plan-resume')));
    await _pumpTransition(tester);
    expect(find.text('119:148'), findsOneWidget);
    for (
      var attempt = 0;
      attempt < 100 && find.text('119:176').evaluate().isEmpty;
      attempt++
    ) {
      await tester.drag(find.byType(ListView).last, const Offset(0, -500));
      await tester.pump();
    }
    expect(find.text('119:176'), findsOneWidget);
    expect(
      find.textContaining('Je suis errant comme une brebis perdue'),
      findsOneWidget,
    );
    expect(find.text('119:1'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Multiple-book readings show the transition between books', (
    WidgetTester tester,
  ) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(
      'egc_reading_plan_completed',
      List.generate(113, (index) => '${index + 1}'),
    );
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await _pumpReadingPlanScreen(tester);

    expect(find.text('Jour 114'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('reading-plan-open-soir')));
    await _pumpTransition(tester);
    await _waitForReadingPassage(tester);

    expect(find.text('2 Jean · Chapitre 1'), findsOneWidget);
    for (
      var attempt = 0;
      attempt < 40 && find.text('3 Jean · Chapitre 1').evaluate().isEmpty;
      attempt++
    ) {
      await tester.drag(
        find.byKey(const ValueKey('reading-plan-passage-list')),
        const Offset(0, -350),
      );
      await tester.pump();
    }
    expect(find.text('3 Jean · Chapitre 1'), findsOneWidget);
    for (
      var attempt = 0;
      attempt < 40 &&
          find
              .textContaining(
                'Bien-aimé, je souhaite que tu prospères à tout point',
              )
              .evaluate()
              .isEmpty;
      attempt++
    ) {
      await tester.drag(
        find.byKey(const ValueKey('reading-plan-passage-list')),
        const Offset(0, -350),
      );
      await tester.pump();
    }
    expect(
      find.textContaining(
        'Bien-aimé, je souhaite que tu prospères à tout point',
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Formation paths open the matching signup sheet', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const MaterialApp(home: FormationsScreen()));
    await tester.pump();
    expect(tester.takeException(), isNull);

    expect(find.text('Nos formations'), findsOneWidget);
    expect(find.text('VOTRE PROCHAIN PAS'), findsOneWidget);
    expect(find.text('Parcours disponibles'), findsOneWidget);
    expect(find.text('4 parcours'), findsOneWidget);
    for (final formation in [
      'Miséricorde',
      'Serviteur',
      'La Grâce',
      'Autre à préciser',
    ]) {
      expect(find.text(formation), findsOneWidget);
    }

    await tester.tap(find.byKey(const ValueKey('formation-card-Miséricorde')));
    await _pumpTransition(tester);
    expect(find.text('PARCOURS DE FORMATION'), findsOneWidget);
    expect(find.text('Ajouter une photo de profil *'), findsOneWidget);
    expect(find.byType(TextFormField), findsNWidgets(7));
    expect(tester.takeException(), isNull);

    await tester.tap(find.byKey(const ValueKey('formation-sheet-close')));
    await _pumpTransition(tester);
    final otherFormationCard = find.byKey(
      const ValueKey('formation-card-Autre à préciser'),
    );
    await tester.scrollUntilVisible(
      otherFormationCard,
      100,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(otherFormationCard);
    await _pumpTransition(tester);
    expect(find.text('Précisez la formation'), findsOneWidget);
    expect(find.byType(TextFormField), findsNWidgets(8));
    expect(tester.takeException(), isNull);
  });

  testWidgets('Connected members choose self or another person before signup', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'approved-member-token',
      'egc_member_profile': jsonEncode({
        'firstName': 'Aline',
        'lastName': 'Mavoungou',
        'phone': '+242061234567',
        'email': 'aline@example.org',
        'address': 'Rue de la Paix',
        'city': 'Brazzaville',
        'district': 'Dix Maisons',
      }),
    });
    await tester.pumpWidget(const MaterialApp(home: RegistrationScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();

    expect(
      find.byKey(const ValueKey('registration-register-myself')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('registration-register-someone-else')),
      findsOneWidget,
    );
    expect(find.byType(TextFormField), findsNothing);

    await tester.tap(
      find.byKey(const ValueKey('registration-register-someone-else')),
    );
    await tester.pump();

    expect(find.byType(TextFormField), findsWidgets);
    expect(
      tester
          .widgetList<TextFormField>(find.byType(TextFormField))
          .every((field) => field.controller?.text.isEmpty ?? true),
      isTrue,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Connected formation signup offers a choice before its form', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'egc_member_session': 'approved-member-token',
      'egc_member_profile': jsonEncode({
        'firstName': 'Aline',
        'lastName': 'Mavoungou',
        'phone': '+242061234567',
        'email': 'aline@example.org',
        'address': 'Rue de la Paix',
        'city': 'Brazzaville',
        'district': 'Dix Maisons',
      }),
    });

    await tester.pumpWidget(
      const MaterialApp(
        home: FormationsScreen(initialFormation: 'Miséricorde'),
      ),
    );
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    expect(
      find.byKey(const ValueKey('formation-register-myself')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('formation-register-someone-else')),
      findsOneWidget,
    );
    expect(find.byType(TextFormField), findsNothing);

    await tester.tap(
      find.byKey(const ValueKey('formation-register-someone-else')),
    );
    await tester.pump();
    expect(find.byType(TextFormField), findsWidgets);
    expect(
      tester
          .widgetList<TextFormField>(find.byType(TextFormField))
          .every((field) => field.controller?.text.isEmpty ?? true),
      isTrue,
    );
    final submitButton = find.byType(FilledButton, skipOffstage: false).last;
    await tester.scrollUntilVisible(
      submitButton,
      100,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(submitButton);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byType(SnackBar), findsOneWidget);
    expect(
      find.text('Veuillez compléter les champs obligatoires.'),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('Member login follows the blue sign-in design', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const MaterialApp(home: MemberLoginScreen()));
    await tester.pump();

    expect(
      find.text(
        'Connectez-vous pour accéder à toute la plateforme mobile de l’Église Glorieuse du Christ.',
      ),
      findsOneWidget,
    );
    expect(find.text('ESPACE MEMBRE'), findsOneWidget);
    expect(find.text('Se connecter'), findsWidgets);
    expect(find.byKey(const ValueKey('member-login-phone')), findsOneWidget);
    expect(find.text('Mot de passe (8 caractères minimum)'), findsOneWidget);
    expect(find.text('Se connecter'), findsWidgets);
    expect(tester.takeException(), isNull);

    await tester.tap(find.byKey(const ValueKey('member-login-continue')));
    await tester.pump();
    expect(find.textContaining('Saisissez votre identifiant'), findsOneWidget);
    expect(tester.takeException(), isNull);

    final oneClickButton = find.byKey(const ValueKey('member-login-one-click'));
    await tester.ensureVisible(oneClickButton);
    await tester.tap(oneClickButton);
    await tester.pumpAndSettle();
    expect(
      find.text('Veuillez copier le code envoyé par l’administration.'),
      findsOneWidget,
    );
    expect(find.text('Code EGC envoyé par l’administration'), findsOneWidget);
    expect(find.text('Vérifier le code'), findsOneWidget);
    expect(find.text('Mot de passe (8 caractères minimum)'), findsNothing);
    expect(tester.takeException(), isNull);

    await tester.tap(
      find.byKey(const ValueKey('member-login-first-access-back')),
    );
    await tester.pumpAndSettle();

    final registrationButton = find.byKey(
      const ValueKey('member-login-register'),
    );
    await tester.ensureVisible(registrationButton);
    await tester.tap(registrationButton);
    await tester.pumpAndSettle();
    expect(find.textContaining('Votre demande sera examinée'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Ajouter une photo de profil *'),
      100,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Ajouter une photo de profil *'), findsOneWidget);
    expect(find.text('Confirmer le mot de passe'), findsOneWidget);
    final passwordField = find.byKey(const ValueKey('member-account-password'));
    final confirmPasswordField = find.byKey(
      const ValueKey('member-account-password-confirm'),
    );
    expect(tester.widget<TextField>(passwordField).obscureText, isTrue);
    expect(tester.widget<TextField>(confirmPasswordField).obscureText, isTrue);

    final passwordVisibility = find.byKey(
      const ValueKey('member-account-password-visibility'),
    );
    await tester.ensureVisible(passwordVisibility);
    await tester.tap(passwordVisibility);
    await tester.pump();
    expect(tester.widget<TextField>(passwordField).obscureText, isFalse);
    expect(tester.widget<TextField>(confirmPasswordField).obscureText, isTrue);

    final confirmPasswordVisibility = find.byKey(
      const ValueKey('member-account-password-confirm-visibility'),
    );
    await tester.ensureVisible(confirmPasswordVisibility);
    await tester.tap(confirmPasswordVisibility);
    await tester.pump();
    expect(tester.widget<TextField>(confirmPasswordField).obscureText, isFalse);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Member login header fits a compact phone', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 700);
    tester.view.devicePixelRatio = 1;
    tester.view.viewPadding = const FakeViewPadding(top: 24);
    tester.view.padding = const FakeViewPadding(top: 24);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetViewPadding);
    addTearDown(tester.view.resetPadding);

    await tester.pumpWidget(const MaterialApp(home: MemberLoginScreen()));
    await tester.pump();

    expect(tester.takeException(), isNull);
  });

  testWidgets('first access requests and can reveal the new member password', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        home: MemberLoginScreen(
          apiRequest: (path, {body}) async {
            expect(path, '/api/members/claim/start');
            expect(body, {'username': 'EGC-0123456789abcdef01234567'});
            return {
              'requiresActivation': true,
              'member': {'firstName': 'Awa', 'lastName': 'Mabiala'},
            };
          },
        ),
      ),
    );
    await tester.pump();

    final oneClickButton = find.byKey(const ValueKey('member-login-one-click'));
    await tester.ensureVisible(oneClickButton);
    await tester.tap(oneClickButton);
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const ValueKey('member-login-phone')),
      'EGC-0123456789abcdef01234567',
    );
    final continueButton = find.byKey(const ValueKey('member-login-continue'));
    await tester.ensureVisible(continueButton);
    await tester.tap(continueButton);
    await tester.pumpAndSettle();

    expect(find.text('Activer mon compte'), findsWidgets);
    expect(
      find.text('Créer un mot de passe (8 caractères minimum)'),
      findsOneWidget,
    );
    expect(find.text('Confirmer le mot de passe'), findsOneWidget);
    expect(find.text('Ajouter une photo de profil *'), findsOneWidget);

    final passwordField = find.byKey(const ValueKey('member-account-password'));
    final confirmPasswordField = find.byKey(
      const ValueKey('member-account-password-confirm'),
    );
    expect(tester.widget<TextField>(passwordField).obscureText, isTrue);
    expect(tester.widget<TextField>(confirmPasswordField).obscureText, isTrue);

    final passwordVisibility = find.byKey(
      const ValueKey('member-account-password-visibility'),
    );
    await tester.ensureVisible(passwordVisibility);
    await tester.tap(passwordVisibility);
    await tester.pump();
    expect(tester.widget<TextField>(passwordField).obscureText, isFalse);
    expect(tester.widget<TextField>(confirmPasswordField).obscureText, isTrue);

    final confirmPasswordVisibility = find.byKey(
      const ValueKey('member-account-password-confirm-visibility'),
    );
    await tester.ensureVisible(confirmPasswordVisibility);
    await tester.tap(confirmPasswordVisibility);
    await tester.pump();
    expect(tester.widget<TextField>(confirmPasswordField).obscureText, isFalse);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Bible reader dark mode keeps light text on dark surfaces', (
    WidgetTester tester,
  ) async {
    final theme = _contrastTestTheme(Brightness.dark);
    final colors = theme.colorScheme;
    await _pumpBibleReader(tester, theme: theme);

    final background = tester.widget<DecoratedBox>(
      find.byKey(const ValueKey('bible-reader-background')),
    );
    expect(
      (background.decoration as BoxDecoration).color,
      theme.scaffoldBackgroundColor,
    );
    final tabs = tester.widget<Container>(
      find.byKey(const ValueKey('bible-reader-tabs-container')),
    );
    expect((tabs.decoration! as BoxDecoration).color, colors.surface);

    await tester.drag(find.byType(ListView).first, const Offset(0, -400));
    await _pumpTransition(tester);
    await tester.tap(find.byKey(const ValueKey('bible-testament-0')));
    await _pumpTransition(tester);
    await tester.tap(find.byKey(const ValueKey('bible-book-0')));
    await _pumpTransition(tester);
    await tester.tap(find.byKey(const ValueKey('bible-chapter-1')));
    await _pumpTransition(tester);

    final verseCard = find.byKey(const ValueKey('bible-verse-0'));
    final verseMaterial = find
        .ancestor(of: verseCard, matching: find.byType(Material))
        .first;
    expect(tester.widget<Material>(verseMaterial).color, colors.surface);
    final verseText = find.descendant(
      of: verseCard,
      matching: find.byType(Text),
    );
    expect(tester.widget<Text>(verseText.at(1)).style?.color, colors.onSurface);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Bible reader selects translations and supports navigation', (
    WidgetTester tester,
  ) async {
    await _pumpBibleReader(tester);

    expect(
      find.text('Impossible de charger la Bible hors ligne.'),
      findsNothing,
    );
    expect(find.byKey(const ValueKey('bible-intro-carousel')), findsOneWidget);
    final carouselRect = tester.getRect(
      find.byKey(const ValueKey('bible-intro-carousel')),
    );
    final appBarRect = tester.getRect(find.byType(AppBar).first);
    final appBar = tester.widget<AppBar>(find.byType(AppBar).first);
    expect(
      carouselRect.width,
      tester.view.physicalSize.width / tester.view.devicePixelRatio,
    );
    expect(carouselRect.top, closeTo(0, 1));
    expect(carouselRect.height - appBarRect.height, greaterThanOrEqualTo(300));
    expect(appBar.backgroundColor, Colors.transparent);
    expect(
      tester.getTopLeft(find.byIcon(Icons.menu_book_outlined).first).dy,
      closeTo(appBarRect.bottom + 18, 1),
    );
    expect(
      find.text(
        'L’application EGC met à votre disposition 4 versions de la Bible.',
      ),
      findsOneWidget,
    );
    for (final translationId in ['LSG1910', 'S21', 'FRC97', 'SEMEUR2000']) {
      expect(
        find.byKey(ValueKey('bible-intro-translation-$translationId')),
        findsOneWidget,
      );
    }

    await tester.tap(
      find.byKey(const ValueKey('bible-intro-slide-indicator-1')),
    );
    await _pumpTransition(tester);
    expect(
      find.text(
        '« Ta parole est une lampe à mes pieds, et une lumière sur mon sentier. »',
      ),
      findsOneWidget,
    );

    await tester.tap(
      find.byKey(const ValueKey('bible-intro-slide-indicator-2')),
    );
    await _pumpTransition(tester);
    expect(find.text('0 sur 1189 chapitres terminés'), findsOneWidget);

    await tester.pump(const Duration(seconds: 7));
    await tester.pump(const Duration(milliseconds: 600));
    expect(
      find.byKey(const ValueKey('bible-intro-translation-LSG1910')),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);

    await tester.tap(find.byKey(const ValueKey('bible-translation-selector')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Français courant 1997').last);
    await tester.pump();
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 500)),
    );
    await tester.pump();
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('egc_bible_translation'), 'FRC97');
    await tester.enterText(
      find.byKey(const ValueKey('bible-search-field')),
      'Au commencement Dieu créa le ciel',
    );
    await tester.pump(const Duration(milliseconds: 400));
    expect(
      find.textContaining('Au commencement Dieu créa le ciel et la terre.'),
      findsOneWidget,
    );
    await tester.tap(find.byTooltip('Effacer la recherche'));
    await _pumpTransition(tester);

    await tester.tap(find.byKey(const ValueKey('bible-translation-selector')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bible du Semeur 2000').last);
    await tester.pump();
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 500)),
    );
    await tester.pump();
    expect(prefs.getString('egc_bible_translation'), 'SEMEUR2000');
    await tester.enterText(
      find.byKey(const ValueKey('bible-search-field')),
      'Au commencement, Dieu créa le ciel et la terre',
    );
    await tester.pump(const Duration(milliseconds: 400));
    expect(
      find.textContaining('Au commencement, Dieu créa le ciel et la terre.'),
      findsOneWidget,
    );
    await tester.tap(find.byTooltip('Effacer la recherche'));
    await _pumpTransition(tester);

    await tester.tap(find.byKey(const ValueKey('bible-translation-selector')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Louis Segond 1910').last);
    await tester.pump();
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 500)),
    );
    await tester.pump();
    expect(prefs.getString('egc_bible_translation'), 'LSG1910');
    await tester.tap(
      find.byKey(const ValueKey('bible-intro-slide-indicator-2')),
    );
    await _pumpTransition(tester);
    expect(find.text('0 sur 1189 chapitres terminés'), findsOneWidget);

    await tester.drag(find.byType(ListView).first, const Offset(0, -500));
    await _pumpTransition(tester);
    await tester.enterText(
      find.byKey(const ValueKey('bible-search-field')),
      'Goliath',
    );
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.textContaining('1 Samuel 17:4'), findsOneWidget);
    await tester.tap(find.byTooltip('Effacer la recherche'));
    await _pumpTransition(tester);
    await tester.drag(find.byType(ListView).first, const Offset(0, 1000));
    await _pumpTransition(tester);

    await tester.tap(find.byKey(const ValueKey('bible-testament-0')));
    await _pumpTransition(tester);
    expect(find.text('Ancien Testament'), findsOneWidget);
    expect(find.text('Genèse'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('bible-book-0')));
    await _pumpTransition(tester);
    expect(find.text('Genèse - Chapitres'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('bible-chapter-1')));
    await _pumpTransition(tester);
    expect(
      find.textContaining('Au commencement, Dieu créa les cieux et la terre'),
      findsOneWidget,
    );

    await tester.tap(find.byKey(const ValueKey('bible-verse-0')));
    await _pumpTransition(tester);
    expect(find.text('Genèse 1 : 1'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('bible-verse-favorite')));
    await _pumpTransition(tester);
    expect(
      find.descendant(
        of: find.byKey(const ValueKey('bible-verse-favorite')),
        matching: find.byIcon(Icons.favorite),
      ),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const ValueKey('bible-verse-sheet-close')));
    await _pumpTransition(tester);
  });

  testWidgets('Donation options display the matching payment cards', (
    WidgetTester tester,
  ) async {
    final platformCalls = <String>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        platformCalls.add(call.method);
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const MaterialApp(home: GiveScreen()));
    expect(find.byKey(const ValueKey('donation-back-button')), findsOneWidget);
    await tester.pump(const Duration(seconds: 6));
    expect(find.byKey(const ValueKey('donation-back-button')), findsOneWidget);
    expect(find.byTooltip('Retour'), findsOneWidget);

    final paymentCards = {
      'donation-method-mtn': 'assets/images/mtn-payment-card.png',
      'donation-method-airtel': 'assets/images/airtel-payment-card.png',
      'donation-method-paypal': 'assets/images/paypal-payment-card.png',
      'donation-method-visa': 'assets/images/visa-payment-card.png',
    };
    for (final entry in paymentCards.entries) {
      expect(
        find.descendant(
          of: find.byKey(ValueKey(entry.key)),
          matching: find.byWidgetPredicate(
            (widget) =>
                widget is Image &&
                widget.image is AssetImage &&
                (widget.image as AssetImage).assetName == entry.value,
          ),
        ),
        findsOneWidget,
      );
    }

    expect(find.text('Virement bancaire'), findsNothing);
    final demoFaces = {
      'donation-method-mtn': 'assets/images/mtn-payment-card-back.png',
      'donation-method-airtel': 'assets/images/airtel-payment-card-back.png',
      'donation-method-paypal': 'assets/images/paypal-payment-card-back.png',
      'donation-method-visa': 'assets/images/visa-payment-card-back.png',
    };
    for (final entry in demoFaces.entries) {
      await tester.tap(find.byKey(ValueKey(entry.key)));
      await _pumpTransition(tester);
      expect(
        find.byWidgetPredicate(
          (widget) =>
              widget is Image &&
              widget.image is AssetImage &&
              (widget.image as AssetImage).assetName == entry.value,
        ),
        findsOneWidget,
      );
      if (entry.key == 'donation-method-mtn') {
        expect(platformCalls, contains('SystemChrome.setEnabledSystemUIMode'));
        expect(tester.getTopLeft(find.byType(Dialog).first).dy, 0);
        final donationAppBar = tester.widget<AppBar>(
          find
              .descendant(
                of: find.byType(Dialog),
                matching: find.byType(AppBar),
              )
              .first,
        );
        expect(donationAppBar.primary, isFalse);
      }
      expect(
        find.descendant(of: find.byType(Dialog), matching: find.text('DÉMO')),
        findsNWidgets(2),
      );
      await tester.tap(
        find
            .descendant(
              of: find.byType(Dialog).first,
              matching: find.byIcon(Icons.arrow_back),
            )
            .first,
      );
      await _pumpTransition(tester);
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('Events header displays the church logo asset', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(800, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    SharedPreferences.setMockInitialValues({
      'egc_cached_announcements': '[{"id":1,"type":"Séminaire","title":"Séminaire jeunesse","date":"Samedi","lieu":"Brazzaville","contenu":"Rencontre"},{"id":2,"type":"Culte","title":"Culte du dimanche","date":"Dimanche","lieu":"Brazzaville","contenu":"Culte"}]',
    });

    await tester.pumpWidget(const MaterialApp(home: AnnouncementsScreen()));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();

    expect(find.text('Découvrez nos événements'), findsOneWidget);
    expect(
      find.byWidgetPredicate(
        (widget) =>
            widget is Image &&
            widget.image is AssetImage &&
            (widget.image as AssetImage).assetName ==
                'assets/images/logoNew-transparent.png',
      ),
      findsOneWidget,
    );
    expect(find.text('EGC'), findsNothing);
    final seminarCategory = find.byKey(
      const ValueKey('announcements-category-Séminaire'),
    );
    await tester.ensureVisible(seminarCategory);
    await tester.tap(seminarCategory);
    await tester.pump();
    expect(find.text('Culte du dimanche'), findsNothing);
    expect(find.text('Séminaire jeunesse'), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Personalized plan filters themes and saves reading progress', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await _pumpPersonalizedReadingPlan(tester);

    expect(find.text('Quelle parole vous accompagnera ?'), findsOneWidget);
    await tester.tap(
      find.byKey(const ValueKey('personalized-category-relations')),
    );
    await tester.pump();
    expect(
      find.byKey(const ValueKey('personalized-theme-amour')),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('personalized-theme-paix')), findsNothing);

    await tester.tap(find.byKey(const ValueKey('personalized-category-all')));
    await tester.pump();
    await tester.enterText(
      find.byKey(const ValueKey('personalized-reading-search')),
      'paix',
    );
    await tester.pump();
    expect(
      find.byKey(const ValueKey('personalized-theme-paix')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('personalized-theme-amour')),
      findsNothing,
    );

    final paixCard = find.byKey(const ValueKey('personalized-theme-paix'));
    final pageScrollable = find
        .byWidgetPredicate(
          (widget) =>
              widget is Scrollable &&
              widget.axisDirection == AxisDirection.down,
        )
        .first;
    await tester.scrollUntilVisible(paixCard, 200, scrollable: pageScrollable);
    await tester.pumpAndSettle();
    await tester.tap(paixCard);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(
      tester
          .widget<Text>(
            find.byKey(const ValueKey('personalized-featured-theme-title')),
          )
          .data,
      'Paix',
    );
    expect(find.text('Jean 14:27'), findsOneWidget);

    final firstVerse = find.byKey(const ValueKey('personalized-verse-paix-0'));
    await tester.scrollUntilVisible(
      firstVerse,
      200,
      scrollable: pageScrollable,
    );
    await tester.pumpAndSettle();
    await tester.tap(firstVerse);
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pump();
    expect(tester.widget<CheckboxListTile>(firstVerse).value, isTrue);
    await tester.drag(pageScrollable, const Offset(0, 1000));
    await tester.pumpAndSettle();
    expect(find.text('1 / 3 passages lus'), findsOneWidget);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('egc_personalized_reading_theme'), 'paix');
    expect(
      prefs.getStringList('egc_personalized_reading_progress'),
      contains('paix:Jean|14|27'),
    );
    expect(tester.takeException(), isNull);
  });
}
