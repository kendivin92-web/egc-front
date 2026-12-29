import 'package:egc_flutter/a_lecoute_de_la_parole.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('the episode list is capped at ten and sorted newest first', () {
    expect(kParoleEpisodes, hasLength(10));
    expect(kParoleEpisodes.first.youtubeId, 'rFLENY4o-4U');
    expect(kParoleEpisodes[1].youtubeId, 'DaskQjWxh7w');
    expect(kParoleEpisodes[2].youtubeId, 'E2oW-P5PVNk');
    for (var index = 1; index < kParoleEpisodes.length; index++) {
      expect(
        kParoleEpisodes[index - 1].publishedAt.compareTo(
          kParoleEpisodes[index].publishedAt,
        ),
        greaterThanOrEqualTo(0),
      );
    }
  });

  testWidgets('the pill button wraps its label on a narrow mobile width', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Center(
            child: SizedBox(
              width: 283,
              child: EgcPillButton(
                label: 'REGARDER LES ÉPISODES  →',
                onPressed: () {},
              ),
            ),
          ),
        ),
      ),
    );

    expect(tester.takeException(), isNull);
  });

  testWidgets('the detail screen follows the app dark theme', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData.light(),
        darkTheme: ThemeData.dark(),
        themeMode: ThemeMode.dark,
        home: const ALecouteDetailScreen(),
      ),
    );
    await tester.pumpAndSettle();

    final scaffold = tester.widget<Scaffold>(find.byType(Scaffold));
    expect(scaffold.backgroundColor, const Color(0xFF0A1624));

    await tester.ensureVisible(find.text('À propos / Détails'));
    await tester.tap(find.text('À propos / Détails'));
    await tester.pumpAndSettle();

    final aboutHeading = tester.widget<Text>(
      find.text('À propos du programme'),
    );
    expect(aboutHeading.style?.color, const Color(0xFFF4F7FC));
  });
}
