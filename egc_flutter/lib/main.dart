import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:ui' show FontFeature, ImageFilter;

import 'package:audioplayers/audioplayers.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart' show ValueListenable, compute;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show ScrollDirection;
import 'package:flutter/scheduler.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter/services.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:image_picker/image_picker.dart';
import 'package:livekit_client/livekit_client.dart' hide ConnectionState;
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:share_plus/share_plus.dart';
import 'package:timezone/data/latest_all.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'a_lecoute_de_la_parole.dart';

const _defaultSiteUrl = 'https://egctest.trasenel.cg';
const _defaultApiUrl = 'https://api-egctest.trasenel.cg';
final siteUrl = const String.fromEnvironment(
  'EGC_SITE_URL',
  defaultValue: _defaultSiteUrl,
).replaceFirst(RegExp(r'/+$'), '');
final apiUrl = const String.fromEnvironment(
  'EGC_API_URL',
  defaultValue: _defaultApiUrl,
).replaceFirst(RegExp(r'/+$'), '');
const _onlineSubmissionNote =
    'L’envoi nécessite Internet. Les formulaires ne sont pas conservés hors connexion.';
const _salvationPrayerText = '''Seigneur Jésus,
Je viens à toi tel que je suis, aujourd'hui.
Je reconnais que j'ai besoin de toi, de ta grâce et de ton pardon.
Je te demande pardon pour mes péchés, mes fautes et tout ce qui m'a éloigné de toi.
Je crois que tu es le Fils de Dieu, que tu es mort sur la croix pour mes péchés et que tu es ressuscité pour me donner une vie nouvelle.
Aujourd'hui, j'ouvre mon cœur et je t'accueille comme mon Sauveur et mon Seigneur.
Viens transformer ma vie, guérir ce qui est brisé en moi et me remplir de ton Esprit Saint.
Apprends-moi à marcher selon ta volonté, dans la paix, l'espérance et l'amour.
Merci pour ton salut et pour ta fidélité.
Amen.''';
const _completedBibleChaptersPrefsKey = 'egc_bible_completed_chapters';
const _bibleTranslations = <(String, String, String)>[
  ('LSG1910', 'Louis Segond 1910', 'assets/bible.json'),
  ('S21', 'Segond 21', 'assets/bible-segond-21.json'),
  ('FRC97', 'Français courant 1997', 'assets/images/bible-fr.json'),
  ('SEMEUR2000', 'Bible du Semeur 2000', 'assets/bible-semeur-2000.json'),
];
const _dailyShareGoal = 3;
const _dailySharePrefsKey = 'egc_invitation_daily_share';
const _monthlySharePrefsKey = 'egc_invitation_monthly_share';
const _appDownloadUrl = String.fromEnvironment(
  'EGC_APP_DOWNLOAD_URL',
  defaultValue: 'https://egctest.trasenel.cg/',
);
const _memberSessionPrefsKey = 'egc_member_session';
const _memberSessionExpiresAtPrefsKey = 'egc_member_session_expires_at';
const _memberProfilePrefsKey = 'egc_member_profile';
const _memberStatusPrefsKey = 'egc_member_status';
const _memberIdPrefsKey = 'egc_member_id';
const _memberPhotoCacheFilePrefix = 'egc_member_profile_photo_';
const _memberPhotoCacheWarning =
    'Photo disponible en ligne, mais la copie hors connexion n’a pas pu être enregistrée.';
const _memberAppDataOwnerPrefsKey = 'egc_member_app_data_owner_v1';
const _memberAppDataLastSyncedPrefsKey = 'egc_member_app_data_last_synced_v1';
const _memberAppDataLocalUpdatesPrefsKey =
    'egc_member_app_data_local_updates_v1';
final _memberAppDataKeyPattern = RegExp(
  r'^egc_(?:bible_(?:completed_chapters|favorites|translation|history)|daily_bible_read_date|donation_history|reading_plan_completed(?:_morning|_evening)?|reading_plan_verse_progress_\d+_(?:morning|evening)_(?:last|total|reference)|invitation_(?:daily|monthly)_share|parole_saved_episodes_v1)$',
);
const _memberChurchRoles = [
  'Accueil',
  'Chantre',
  'Sonorisation',
  'Sécurité',
  'Logistique',
  'NTIC',
  'Administration',
  'Communication',
  'Traduction',
  'Chef de département',
];

void _showFormAlert(
  BuildContext context,
  String message, {
  bool success = false,
}) {
  final messenger = ScaffoldMessenger.of(context);
  messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        duration: Duration(seconds: success ? 5 : 6),
        backgroundColor: success
            ? const Color(0xFF197447)
            : Theme.of(context).colorScheme.error,
        content: Row(
          children: [
            Icon(
              success ? Icons.check_circle_outline : Icons.error_outline,
              color: Colors.white,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(message, style: const TextStyle(color: Colors.white)),
            ),
          ],
        ),
      ),
    );
}

Future<File?> _memberPhotoCacheFile(int? memberId) async {
  if (memberId == null) return null;
  final directory = await getApplicationSupportDirectory();
  return File(
    '${directory.path}${Platform.pathSeparator}'
    '$_memberPhotoCacheFilePrefix$memberId.bin',
  );
}

Future<Uint8List?> _readMemberPhotoCache(int? memberId) async {
  final file = await _memberPhotoCacheFile(memberId);
  if (file == null || !await file.exists()) return null;
  final bytes = await file.readAsBytes();
  return bytes.isEmpty ? null : bytes;
}

Future<void> _writeMemberPhotoCache(int? memberId, Uint8List bytes) async {
  if (bytes.isEmpty) return;
  final file = await _memberPhotoCacheFile(memberId);
  if (file == null) return;
  await file.parent.create(recursive: true);
  await file.writeAsBytes(bytes, flush: true);
}

Future<void> _deleteMemberPhotoCache(int? memberId) async {
  final file = await _memberPhotoCacheFile(memberId);
  if (file != null && await file.exists()) await file.delete();
}

const _appSettingsPrefsKey = 'egc_app_settings_v1';
const _formationStatusPrefsKey = 'egc_formation_status_tokens_v1';
const _testimonyMailboxPrefsKey = 'egc_testimony_mailbox_tokens_v1';
const _mailboxReadRepliesPrefsKey = 'egc_mailbox_read_replies_v1';
const _appTextScaleFactor = 0.85;
String _memberWelcomeSeenPrefsKey(int memberId) =>
    'egc_member_approval_welcome_seen_$memberId';
const egcBlue = Color(0xFF173B70);
const egcDeepBlue = Color(0xFF102A50);
const egcGold = Color(0xFFC9A84C);
const egcSoftWhite = Color(0xFFE6E8ED);
const egcSurfaceBorder = Color(0xFFE5E3DD);
final localNotifications = FlutterLocalNotificationsPlugin();
Object? notificationInitializationError;
Future<void> notificationsReady = Future<void>.value();

class _ReducedTextScaler extends TextScaler {
  const _ReducedTextScaler(this.parent, this.preferenceScale);

  final TextScaler parent;
  final double preferenceScale;

  @override
  double scale(double fontSize) =>
      parent.scale(fontSize) * _appTextScaleFactor * preferenceScale;

  @override
  @Deprecated('Use scale instead.')
  double get textScaleFactor =>
      parent.textScaleFactor * _appTextScaleFactor * preferenceScale;

  @override
  bool operator ==(Object other) =>
      other is _ReducedTextScaler &&
      other.parent == parent &&
      other.preferenceScale == preferenceScale;

  @override
  int get hashCode => Object.hash(parent, preferenceScale);
}

String _shareDateKey([DateTime? date]) {
  final value = date ?? DateTime.now();
  return '${value.year}-${value.month.toString().padLeft(2, '0')}-${value.day.toString().padLeft(2, '0')}';
}

String _shareMonthKey([DateTime? date]) {
  final value = date ?? DateTime.now();
  return '${value.year}-${value.month.toString().padLeft(2, '0')}';
}

DateTime? nextDirectAt(Map<String, dynamic>? announcement, {DateTime? now}) {
  if (announcement?['countdownEnabled'] != true) return null;
  final day = int.tryParse(announcement?['directDay']?.toString() ?? '');
  final time = announcement?['directTime']?.toString() ?? '';
  final match = RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$').firstMatch(time);
  if (day == null ||
      day < DateTime.monday ||
      day > DateTime.sunday ||
      match == null) {
    return null;
  }

  final utcNow = (now ?? DateTime.now()).toUtc();
  final brazzavilleNow = utcNow.add(const Duration(hours: 1));
  final daysUntil = (day - brazzavilleNow.weekday + 7) % 7;
  var scheduledLocal = DateTime.utc(
    brazzavilleNow.year,
    brazzavilleNow.month,
    brazzavilleNow.day + daysUntil,
    int.parse(match.group(1)!),
    int.parse(match.group(2)!),
  );
  if (!scheduledLocal.isAfter(brazzavilleNow)) {
    scheduledLocal = scheduledLocal.add(const Duration(days: 7));
  }
  return scheduledLocal.subtract(const Duration(hours: 1));
}

List<Map<String, dynamic>> filterUnexpiredAnnouncements(
  Iterable<Map<String, dynamic>> announcements, {
  DateTime? now,
}) {
  final currentTime = now ?? DateTime.now();
  return announcements.where((announcement) {
    final value = announcement['expiresAt'];
    if (value == null || value.toString().isEmpty) return true;
    final expiration = DateTime.tryParse(value.toString());
    return expiration != null && expiration.isAfter(currentTime);
  }).toList();
}

int _readMonthlyShareCount(SharedPreferences prefs, [DateTime? date]) {
  final saved = prefs.getString(_monthlySharePrefsKey);
  if (saved == null) return 0;
  final progress = jsonDecode(saved);
  if (progress is! Map<String, dynamic> ||
      progress['month'] is! String ||
      !RegExp(r'^\d{4}-\d{2}$').hasMatch(progress['month'] as String) ||
      progress['count'] is! int ||
      (progress['count'] as int) < 0 ||
      (progress['count'] as int) > 9007199254740991) {
    throw const FormatException(
      'Le compteur mensuel des partages est invalide.',
    );
  }
  return progress['month'] == _shareMonthKey(date)
      ? progress['count'] as int
      : 0;
}

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  unawaited(_enableImmersiveSystemUi());
  runApp(const EgcApp());
  notificationsReady = _initializeNotifications().catchError((
    Object error,
    StackTrace stackTrace,
  ) {
    notificationInitializationError = error;
    debugPrint('Notification initialization failed: $error\n$stackTrace');
  });
}

Future<void> _enableImmersiveSystemUi() async {
  try {
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  } on PlatformException catch (error, stackTrace) {
    debugPrint(
      'Impossible d’activer le plein écran immersif : $error\n$stackTrace',
    );
  }
}

class _LiveFullscreenPlayer extends StatefulWidget {
  const _LiveFullscreenPlayer({
    required this.track,
    required this.resolution,
    required this.comments,
    required this.commentController,
    required this.onSendComment,
    required this.onResolutionChanged,
  });

  final RemoteVideoTrack track;
  final String resolution;
  final ValueListenable<List<LiveComment>> comments;
  final TextEditingController commentController;
  final VoidCallback onSendComment;
  final ValueChanged<String> onResolutionChanged;

  @override
  State<_LiveFullscreenPlayer> createState() => _LiveFullscreenPlayerState();
}

class _LiveFullscreenPlayerState extends State<_LiveFullscreenPlayer> {
  late String _resolution = widget.resolution;

  void _selectResolution(String resolution) {
    setState(() => _resolution = resolution);
    widget.onResolutionChanged(resolution);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.black,
    body: SafeArea(
      child: Stack(
        fit: StackFit.expand,
        children: [
          Center(
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: VideoTrackRenderer(
                widget.track,
                fit: VideoViewFit.contain,
              ),
            ),
          ),
          Positioned(
            top: 8,
            left: 12,
            right: 12,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                IconButton.filledTonal(
                  tooltip: 'Quitter le plein écran',
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    color: Colors.black54,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    children: [
                      const Text(
                        'Qualité',
                        style: const TextStyle(color: egcSoftWhite),
                      ),
                      const SizedBox(width: 8),
                      LiveResolutionSelector(
                        value: _resolution,
                        dark: true,
                        onChanged: _selectResolution,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Positioned(
            left: 12,
            right: 12,
            bottom: 68,
            child: Align(
              alignment: Alignment.bottomLeft,
              child: LiveCommentFeed(comments: widget.comments),
            ),
          ),
          Positioned(
            left: 12,
            right: 12,
            bottom: 8,
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: widget.commentController,
                    maxLength: _liveCommentMaxLength,
                    maxLines: 1,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) => widget.onSendComment(),
                    decoration: const InputDecoration(
                      hintText: 'Écrire un commentaire…',
                      counterText: '',
                      isDense: true,
                      filled: true,
                      fillColor: Colors.black54,
                      border: OutlineInputBorder(),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  tooltip: 'Envoyer le commentaire',
                  onPressed: widget.onSendComment,
                  icon: const Icon(Icons.send),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

Future<void> _initializeNotifications() async {
  tz_data.initializeTimeZones();
  final timezone = await FlutterTimezone.getLocalTimezone();
  tz.setLocalLocation(tz.getLocation(timezone.identifier));
  await localNotifications.initialize(
    const InitializationSettings(
      android: AndroidInitializationSettings('@mipmap/ic_launcher'),
    ),
  );
}

class EgcApp extends StatefulWidget {
  const EgcApp({super.key, this.networkStatusCheck});

  final Future<bool> Function()? networkStatusCheck;

  @override
  State<EgcApp> createState() => _EgcAppState();
}

class _EgcAppState extends State<EgcApp> {
  final _settings = EgcAppSettings();

  @override
  void initState() {
    super.initState();
    unawaited(_settings.load());
  }

  @override
  void dispose() {
    _settings.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _settings,
    builder: (context, _) => MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'EGC',
      theme: _buildEgcTheme(Brightness.light, _settings),
      darkTheme: _buildEgcTheme(Brightness.dark, _settings),
      themeMode: ThemeMode.system,
      home: HomeShell(networkStatusCheck: widget.networkStatusCheck),
      builder: (context, child) => _EgcAppSettingsScope(
        settings: _settings,
        child: MediaQuery(
          data: MediaQuery.of(context).copyWith(
            textScaler: _ReducedTextScaler(
              MediaQuery.textScalerOf(context),
              _settings.textScale,
            ),
          ),
          child: child!,
        ),
      ),
    ),
  );
}

ThemeData _buildEgcTheme(Brightness brightness, EgcAppSettings settings) {
  final isDark = brightness == Brightness.dark;
  final navy = isDark ? egcSoftWhite : settings.interfaceTextColor;
  final buttonBlue = isDark
      ? Color.lerp(settings.primaryColor, Colors.white, 0.18)!
      : settings.primaryColor;
  final secondary = settings.secondaryColor;
  final muted = isDark ? const Color(0xFFADB8C7) : const Color(0xFF626E80);
  final surface = isDark
      ? const Color(0xFF132337)
      : settings.interfaceSurfaceColor;
  final border = isDark
      ? const Color(0xFF324256)
      : Color.lerp(surface, navy, 0.14)!;
  final background = isDark
      ? const Color(0xFF0A1624)
      : settings.pageBackgroundColor;
  final colorScheme =
      ColorScheme.fromSeed(
        seedColor: settings.primaryColor,
        brightness: brightness,
      ).copyWith(
        primary: buttonBlue,
        onPrimary: _contrastingForeground(buttonBlue),
        secondary: secondary,
        onSecondary: _contrastingForeground(secondary),
        surface: surface,
        onSurface: navy,
        onSurfaceVariant: muted,
        outline: border,
        outlineVariant: border,
        error: const Color(0xFFB23B3B),
      );
  final base = ThemeData(useMaterial3: true, colorScheme: colorScheme);
  final roundedInput = OutlineInputBorder(
    borderRadius: BorderRadius.circular(14),
    borderSide: BorderSide(color: border),
  );

  return base.copyWith(
    scaffoldBackgroundColor: background,
    textTheme: base.textTheme.apply(bodyColor: navy, displayColor: navy),
    appBarTheme: AppBarTheme(
      backgroundColor: surface,
      foregroundColor: navy,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      toolbarHeight: 76,
      centerTitle: false,
      titleTextStyle: TextStyle(
        color: navy,
        fontSize: 19,
        fontWeight: FontWeight.w800,
      ),
      iconTheme: IconThemeData(color: navy),
      actionsIconTheme: IconThemeData(color: navy),
    ),
    cardTheme: CardThemeData(
      color: surface,
      surfaceTintColor: Colors.transparent,
      elevation: 1,
      shadowColor: const Color(0x141A2744),
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: BorderSide(color: border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: isDark ? colorScheme.surfaceContainerHigh : surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      hintStyle: TextStyle(color: muted),
      labelStyle: TextStyle(color: muted),
      border: roundedInput,
      enabledBorder: roundedInput,
      focusedBorder: roundedInput.copyWith(
        borderSide: BorderSide(color: navy, width: 1.5),
      ),
      errorBorder: roundedInput.copyWith(
        borderSide: const BorderSide(color: Color(0xFFB23B3B)),
      ),
      focusedErrorBorder: roundedInput.copyWith(
        borderSide: const BorderSide(color: Color(0xFFB23B3B), width: 1.5),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: buttonBlue,
        foregroundColor: _contrastingForeground(buttonBlue),
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: buttonBlue,
        foregroundColor: _contrastingForeground(buttonBlue),
        minimumSize: const Size(48, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: navy,
        minimumSize: const Size(44, 44),
        side: BorderSide(color: border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: navy,
        textStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    ),
    chipTheme: base.chipTheme.copyWith(
      backgroundColor: surface,
      selectedColor: buttonBlue,
      side: BorderSide(color: border),
      labelStyle: TextStyle(color: navy, fontWeight: FontWeight.w600),
      secondaryLabelStyle: const TextStyle(
        color: egcSoftWhite,
        fontWeight: FontWeight.w700,
      ),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
    ),
    listTileTheme: ListTileThemeData(
      iconColor: navy,
      textColor: navy,
      minVerticalPadding: 8,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
    ),
    dividerTheme: DividerThemeData(color: border, thickness: 1, space: 1),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: isDark ? egcDeepBlue : buttonBlue,
      contentTextStyle: const TextStyle(color: egcSoftWhite),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(
      color: secondary,
      linearTrackColor: isDark
          ? const Color(0xFF39495C)
          : const Color(0xFFE8EAF0),
    ),
    splashColor: secondary.withValues(alpha: 0.1),
    highlightColor: secondary.withValues(alpha: 0.06),
  );
}

const _featureColorSwatches = [
  Color(0xFF173B70),
  Color(0xFF245BFF),
  Color(0xFF087F5B),
  Color(0xFF8A4F24),
  Color(0xFF8B3A62),
  Color(0xFF40536D),
  Color(0xFF0B7890),
  Color(0xFF5C4AA1),
];

class _EgcThemePalette {
  const _EgcThemePalette({
    required this.name,
    required this.primary,
    required this.secondary,
    required this.pageBackground,
    required this.statisticsBackground,
  });

  final String name;
  final Color primary;
  final Color secondary;
  final Color pageBackground;
  final Color statisticsBackground;
}

const egcThemePalettes = [
  _EgcThemePalette(
    name: 'Classique EGC',
    primary: Color(0xFF173B70),
    secondary: Color(0xFFC9A84C),
    pageBackground: Color(0xFFF5F7FB),
    statisticsBackground: Color(0xFF1D4B83),
  ),
  _EgcThemePalette(
    name: 'Bleu électrique',
    primary: Color(0xFF245BFF),
    secondary: Color(0xFF38BDF8),
    pageBackground: Color(0xFFF3F7FF),
    statisticsBackground: Color(0xFFEAF1FF),
  ),
  _EgcThemePalette(
    name: 'Émeraude',
    primary: Color(0xFF087F5B),
    secondary: Color(0xFF64B98A),
    pageBackground: Color(0xFFF3FAF6),
    statisticsBackground: Color(0xFFE6F4EC),
  ),
  _EgcThemePalette(
    name: 'Prune',
    primary: Color(0xFF6336A8),
    secondary: Color(0xFFA88BE4),
    pageBackground: Color(0xFFF8F5FC),
    statisticsBackground: Color(0xFFEDE6F8),
  ),
];

const homeCarouselColorSwatches = [
  Color(0xFF173B70),
  Color(0xFF102A50),
  Color(0xFF245BFF),
  Color(0xFF1D4ED8),
  Color(0xFF0284C7),
  Color(0xFF0891B2),
  Color(0xFF0F766E),
  Color(0xFF087F5B),
  Color(0xFF15803D),
  Color(0xFF65A30D),
  Color(0xFFCA8A04),
  Color(0xFFEA580C),
  Color(0xFFDC2626),
  Color(0xFFBE123C),
  Color(0xFFBE185D),
  Color(0xFF9D174D),
  Color(0xFF9333EA),
  Color(0xFF7E22CE),
  Color(0xFF6D28D9),
  Color(0xFF4F46E5),
  Color(0xFF475569),
  Color(0xFF334155),
  Color(0xFF1F2937),
  Color(0xFF000000),
];

const _defaultHomeBlockOrder = [
  'features-first',
  'statistics',
  'features-second',
];
const _defaultStatisticOrder = ['reading-plan', 'app-shares', 'bible-reading'];

class EgcAppSettings extends ChangeNotifier {
  EgcAppSettings()
    : _featureOrder = HomeScreen.features.map((feature) => feature.$3).toList(),
      _homeBlockOrder = List.of(_defaultHomeBlockOrder),
      _statisticOrder = List.of(_defaultStatisticOrder);

  Color primaryColor = egcBlue;
  Color secondaryColor = egcGold;
  Color pageBackgroundColor = const Color(0xFFF5F7FB);
  Color interfaceSurfaceColor = Colors.white;
  Color interfaceTextColor = const Color(0xFF17243B);
  Color statisticsBackgroundColor = const Color(0xFF1D4B83);
  Color homeCarouselColor = egcDeepBlue;
  double textScale = 1;
  double sectionScale = 1;
  double statisticsScale = 1;
  bool carouselTextAnimationEnabled = true;
  double carouselTextAnimationSpeed = 1;

  final Map<String, bool> _featureImages = {};
  final Map<String, int> _featureColors = {};
  List<String> _featureOrder;
  List<String> _homeBlockOrder;
  List<String> _statisticOrder;

  List<String> get featureOrder => List.unmodifiable(_featureOrder);
  List<String> get homeBlockOrder => List.unmodifiable(_homeBlockOrder);
  List<String> get statisticOrder => List.unmodifiable(_statisticOrder);

  bool showsFeatureImage(String key) => _featureImages[key] ?? true;

  Color featureColor(String key) {
    final savedColor = _featureColors[key];
    if (savedColor != null) return Color(savedColor);
    final index = HomeScreen.features.indexWhere(
      (feature) => feature.$3 == key,
    );
    return _featureColorSwatches[index < 0
        ? 0
        : index % _featureColorSwatches.length];
  }

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final encoded = prefs.getString(_appSettingsPrefsKey);
    if (encoded == null) return;
    try {
      final decoded = jsonDecode(encoded);
      if (decoded is! Map<String, dynamic>) {
        throw const FormatException('Préférences d’application invalides.');
      }
      textScale = _readScale(decoded['textScale'], textScale, 0.7, 1.4);
      sectionScale = _readScale(
        decoded['sectionScale'],
        sectionScale,
        0.75,
        1.4,
      );
      statisticsScale = _readScale(
        decoded['statisticsScale'],
        statisticsScale,
        0.75,
        1.4,
      );
      notifyListeners();
    } on FormatException catch (error, stackTrace) {
      debugPrint(
        'Préférences de personnalisation invalides : $error\n$stackTrace',
      );
    }
  }

  double _readScale(Object? value, double fallback, double min, double max) =>
      value is num ? value.toDouble().clamp(min, max).toDouble() : fallback;

  Future<void> _change(void Function() update) async {
    update();
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    final saved = await prefs.setString(
      _appSettingsPrefsKey,
      jsonEncode({
        'textScale': textScale,
        'sectionScale': sectionScale,
        'statisticsScale': statisticsScale,
      }),
    );
    if (!saved) {
      throw StateError('Impossible d’enregistrer les paramètres.');
    }
  }

  Future<void> setTextScale(double value) =>
      _change(() => textScale = value.clamp(0.7, 1.4).toDouble());

  Future<void> setSectionScale(double value) =>
      _change(() => sectionScale = value.clamp(0.75, 1.4).toDouble());

  Future<void> setStatisticsScale(double value) =>
      _change(() => statisticsScale = value.clamp(0.75, 1.4).toDouble());

  Future<void> _applyPalette(_EgcThemePalette palette) => _change(() {
    primaryColor = palette.primary;
    secondaryColor = palette.secondary;
    pageBackgroundColor = palette.pageBackground;
    interfaceSurfaceColor = Colors.white;
    interfaceTextColor = const Color(0xFF17243B);
    statisticsBackgroundColor = palette.statisticsBackground;
  });

  Future<void> setPrimaryColor(Color color) =>
      _change(() => primaryColor = color);

  Future<void> setSecondaryColor(Color color) =>
      _change(() => secondaryColor = color);

  Future<void> setPageBackgroundColor(Color color) =>
      _change(() => pageBackgroundColor = color);

  Future<void> setInterfaceSurfaceColor(Color color) =>
      _change(() => interfaceSurfaceColor = color);

  Future<void> setInterfaceTextColor(Color color) =>
      _change(() => interfaceTextColor = color);

  Future<void> setStatisticsBackgroundColor(Color color) =>
      _change(() => statisticsBackgroundColor = color);

  Future<void> setHomeCarouselColor(Color color) =>
      _change(() => homeCarouselColor = color);

  Future<void> setCarouselTextAnimation(bool enabled) =>
      _change(() => carouselTextAnimationEnabled = enabled);

  Future<void> setCarouselTextAnimationSpeed(double value) => _change(
    () => carouselTextAnimationSpeed = value.clamp(0.5, 1.75).toDouble(),
  );

  Future<void> setFeatureImage(String key, bool visible) {
    if (!_featureOrder.contains(key)) {
      throw ArgumentError.value(key, 'key', 'Rubrique inconnue.');
    }
    return _change(() => _featureImages[key] = visible);
  }

  Future<void> setFeatureColor(String key, Color color) {
    if (!_featureOrder.contains(key)) {
      throw ArgumentError.value(key, 'key', 'Rubrique inconnue.');
    }
    return _change(() => _featureColors[key] = color.toARGB32());
  }

  Future<void> setFeatureOrder(List<String> order) {
    if (order.length != _featureOrder.length ||
        order.toSet().length != order.length ||
        order.any((key) => !_featureOrder.contains(key))) {
      throw ArgumentError.value(
        order,
        'order',
        'Ordre des rubriques invalide.',
      );
    }
    return _change(() => _featureOrder = List.of(order));
  }

  Future<void> setHomeBlockOrder(List<String> order) {
    if (order.length != _defaultHomeBlockOrder.length ||
        order.toSet().length != order.length ||
        order.any((key) => !_defaultHomeBlockOrder.contains(key))) {
      throw ArgumentError.value(order, 'order', 'Ordre des blocs invalide.');
    }
    return _change(() => _homeBlockOrder = List.of(order));
  }

  Future<void> setStatisticOrder(List<String> order) {
    if (order.length != _defaultStatisticOrder.length ||
        order.toSet().length != order.length ||
        order.any((key) => !_defaultStatisticOrder.contains(key))) {
      throw ArgumentError.value(
        order,
        'order',
        'Ordre des statistiques invalide.',
      );
    }
    return _change(() => _statisticOrder = List.of(order));
  }

  Future<void> resetToDefaults() => _change(() {
    primaryColor = egcBlue;
    secondaryColor = egcGold;
    pageBackgroundColor = const Color(0xFFF5F7FB);
    interfaceSurfaceColor = Colors.white;
    interfaceTextColor = const Color(0xFF17243B);
    statisticsBackgroundColor = const Color(0xFF1D4B83);
    homeCarouselColor = egcDeepBlue;
    textScale = 1;
    sectionScale = 1;
    statisticsScale = 1;
    carouselTextAnimationEnabled = true;
    carouselTextAnimationSpeed = 1;
    _featureOrder = HomeScreen.features.map((feature) => feature.$3).toList();
    _homeBlockOrder = List.of(_defaultHomeBlockOrder);
    _statisticOrder = List.of(_defaultStatisticOrder);
    _featureImages.clear();
    _featureColors.clear();
  });
}

Color _contrastingForeground(Color background) =>
    background.computeLuminance() > 0.5
    ? const Color(0xFF17243B)
    : egcSoftWhite;

class _EgcAppSettingsScope extends InheritedNotifier<EgcAppSettings> {
  const _EgcAppSettingsScope({
    required EgcAppSettings settings,
    required super.child,
  }) : settings = settings,
       super(notifier: settings);

  final EgcAppSettings settings;
  static final _fallback = EgcAppSettings();

  static EgcAppSettings of(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<_EgcAppSettingsScope>()
          ?.settings ??
      _fallback;
}

class EgcAppBar extends StatelessWidget implements PreferredSizeWidget {
  const EgcAppBar({super.key, this.transparent = false});

  final bool transparent;

  @override
  Size get preferredSize => const Size.fromHeight(64);

  void _goBack(BuildContext context) {
    _popCurrentRouteOrReturnToPreviousSection(context);
  }

  @override
  Widget build(BuildContext context) => AppBar(
    toolbarHeight: 64,
    backgroundColor: transparent ? Colors.transparent : null,
    surfaceTintColor: transparent ? Colors.transparent : null,
    elevation: transparent ? 0 : null,
    scrolledUnderElevation: transparent ? 0 : null,
    automaticallyImplyLeading: false,
    leadingWidth: 56,
    leading: Padding(
      padding: const EdgeInsets.only(left: 8),
      child: IconButton(
        key: const ValueKey('egc-appbar-back-button'),
        tooltip: 'Retour',
        onPressed: () => _goBack(context),
        icon: const Icon(Icons.chevron_left, size: 22),
        style: IconButton.styleFrom(
          backgroundColor: Theme.of(context).colorScheme.surface,
          shape: const CircleBorder(),
          side: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
        ),
        constraints: const BoxConstraints.tightFor(width: 48, height: 48),
        padding: EdgeInsets.zero,
      ),
    ),
    titleSpacing: 0,
    title: Row(
      children: [
        Image.asset(
          transparent
              ? 'assets/images/logoNew-transparent.png'
              : _themeAwareLogoAsset(context),
          key: const ValueKey('egc-theme-aware-logo'),
          width: 44,
          height: 44,
          fit: BoxFit.contain,
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'EGC',
                style: TextStyle(
                  color: transparent ? Colors.white : egcBlue,
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.9,
                  height: 1,
                ),
              ),
              SizedBox(height: 4),
              Text(
                'ÉGLISE GLORIEUSE DU CHRIST',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: transparent
                      ? const Color(0xFFD8E5F6)
                      : const Color(0xFF6E6E73),
                  fontSize: 9,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.8,
                  height: 1,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

String _themeAwareLogoAsset(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
    ? 'assets/images/logoNew-transparent.png'
    : 'assets/images/egc-logo-light.png';

String? _resolveImageUrl(Object? raw) {
  final value = raw?.toString().trim() ?? '';
  if (value.isEmpty) return null;
  if (value.startsWith('assets/') ||
      value.startsWith('https://') ||
      value.startsWith('http://')) {
    return value;
  }
  return '$apiUrl/${value.replaceFirst(RegExp(r'^/+'), '')}';
}

String? _speakerPortraitAsset(String? name) {
  final words = (name ?? '')
      .toLowerCase()
      .replaceAll(RegExp(r'[^a-z0-9]+'), ' ')
      .trim()
      .split(RegExp(r'\s+'))
      .toSet();
  if (words.contains('tony') || words.contains('ngoma')) {
    return 'assets/images/speakers/pasteur-tony-ngoma.png';
  }
  if (words.contains('anicet') || words.contains('kimbagui')) {
    return 'assets/images/speakers/anicet-kimbagui.png';
  }
  if (words.contains('marc') || words.contains('sakala')) {
    return 'assets/images/speakers/marc-sakala.png';
  }
  return null;
}

Widget _speakerAvatar({
  required String name,
  Object? image,
  double radius = 15,
}) {
  final imagePath = _resolveImageUrl(image);
  final assetPath = imagePath == null || imagePath.startsWith('assets/')
      ? imagePath ?? _speakerPortraitAsset(name)
      : null;
  final networkImage = imagePath != null && !imagePath.startsWith('assets/')
      ? imagePath
      : null;
  final initial = name.trim().isEmpty ? '?' : name.trim()[0].toUpperCase();
  return CircleAvatar(
    radius: radius,
    backgroundColor: const Color(0xFFE9EFF8),
    foregroundColor: egcBlue,
    backgroundImage: networkImage != null
        ? NetworkImage(networkImage)
        : assetPath != null
        ? AssetImage(assetPath)
        : null,
    child: networkImage == null && assetPath == null
        ? Text(initial, style: const TextStyle(fontWeight: FontWeight.w800))
        : null,
  );
}

String _eventImageUrl(Object? raw) =>
    _resolveImageUrl(raw) ?? 'assets/images/egc-worship.jpg';

Widget _eventImage(
  String image, {
  required BoxFit fit,
  Alignment alignment = Alignment.center,
}) {
  if (image.startsWith('assets/')) {
    return Image.asset(image, fit: fit, alignment: alignment);
  }
  return CachedNetworkImage(
    imageUrl: image,
    fit: fit,
    alignment: alignment,
    errorWidget: (_, _, _) =>
        Image.asset('assets/images/egc-worship.jpg', fit: fit),
  );
}

Widget _eventSpeakerPortrait({
  required String image,
  required bool transparent,
  required double width,
  required double height,
  required double right,
  required double perspective,
  required double rotateY,
  required double translateZ,
  required double fadeStart,
}) {
  final portrait = _eventImage(
    image,
    fit: transparent ? BoxFit.contain : BoxFit.cover,
    alignment: Alignment.bottomCenter,
  );
  Widget shadow(Color color) => ColorFiltered(
    colorFilter: ColorFilter.mode(color, BlendMode.srcIn),
    child: _eventImage(
      image,
      fit: transparent ? BoxFit.contain : BoxFit.cover,
      alignment: Alignment.bottomCenter,
    ),
  );
  final transform = Matrix4.identity()
    ..setEntry(3, 2, 1 / perspective)
    ..rotateY(rotateY * pi / 180)
    ..translateByDouble(0, 0, translateZ, 1)
    ..scaleByDouble(1.04, 1.04, 1.04, 1);

  return Positioned(
    right: right,
    bottom: 0,
    width: width,
    height: height,
    child: Transform(
      alignment: Alignment.bottomCenter,
      transform: transform,
      child: Stack(
        fit: StackFit.expand,
        children: [
          ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
            child: Transform.translate(
              offset: const Offset(0, 9),
              child: shadow(const Color(0xB3090829)),
            ),
          ),
          ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
            child: Transform.translate(
              offset: const Offset(0, 18),
              child: shadow(const Color(0x4D090829)),
            ),
          ),
          ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: 8, sigmaY: 8),
            child: shadow(const Color(0x39FFEBBE)),
          ),
          if (!transparent)
            ShaderMask(
              blendMode: BlendMode.dstIn,
              shaderCallback: (bounds) => LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [Colors.transparent, Colors.black, Colors.black],
                stops: [0, fadeStart, 1],
              ).createShader(bounds),
              child: portrait,
            )
          else
            portrait,
        ],
      ),
    ),
  );
}

Widget _eventPill(String label, {bool modal = false}) => Container(
  padding: EdgeInsets.symmetric(
    horizontal: modal ? 9 : 8,
    vertical: modal ? 5 : 5,
  ),
  decoration: BoxDecoration(
    borderRadius: BorderRadius.circular(99),
    color: modal ? const Color(0x8F161744) : const Color(0x801D1B52),
  ),
  child: Text(
    label,
    maxLines: 1,
    overflow: TextOverflow.ellipsis,
    style: TextStyle(
      color: egcSoftWhite,
      fontSize: modal ? 10 : 9,
      fontWeight: FontWeight.w800,
    ),
  ),
);

Widget _eventInfo(
  BuildContext context,
  String label,
  Object value, {
  bool gold = false,
}) {
  final colors = Theme.of(context).colorScheme;
  final isDark = colors.brightness == Brightness.dark;
  return Container(
    width: double.infinity,
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: gold
          ? isDark
                ? const Color(0xFF392D17)
                : const Color(0xFFFFF6E5)
          : colors.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(12),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label.toUpperCase(),
          style: TextStyle(
            color: gold
                ? isDark
                      ? const Color(0xFFF2D28B)
                      : const Color(0xFF785B20)
                : colors.onSurfaceVariant,
            fontSize: 10,
            letterSpacing: 0.8,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value.toString(),
          style: TextStyle(
            color: colors.onSurface,
            fontSize: 12,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    ),
  );
}

void _popCurrentRouteOrReturnToPreviousSection(BuildContext context) {
  final navigator = Navigator.of(context);
  if (navigator.canPop()) {
    navigator.pop();
  } else {
    context
        .findAncestorStateOfType<_HomeShellState>()
        ?._navigateToPreviousTab();
  }
}

class _TabNavigationObserver extends NavigatorObserver {
  _TabNavigationObserver(this.onDepthChanged);

  final ValueChanged<int> onDepthChanged;
  final List<Route<dynamic>> _routes = [];

  void _notifyDepth() => onDepthChanged(_routes.length);

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _routes.add(route);
    _notifyDepth();
  }

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _routes.remove(route);
    _notifyDepth();
  }

  @override
  void didRemove(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _routes.remove(route);
    _notifyDepth();
  }

  @override
  void didReplace({Route<dynamic>? newRoute, Route<dynamic>? oldRoute}) {
    final oldIndex = oldRoute == null ? -1 : _routes.indexOf(oldRoute);
    if (oldIndex >= 0 && newRoute != null) {
      _routes[oldIndex] = newRoute;
    } else if (oldIndex >= 0) {
      _routes.removeAt(oldIndex);
    } else if (newRoute != null) {
      _routes.add(newRoute);
    }
    _notifyDepth();
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key, this.networkStatusCheck});

  final Future<bool> Function()? networkStatusCheck;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> with WidgetsBindingObserver {
  int index = 0;
  bool _isImmersiveMode = false;
  final List<int> _tabRouteDepths = [1, 1, 1, 1];
  final List<int> _tabHistory = [];
  late final List<_TabNavigationObserver> _tabNavigationObservers =
      List.generate(
        _tabRouteDepths.length,
        (tab) =>
            _TabNavigationObserver((depth) => _setTabRouteDepth(tab, depth)),
      );
  bool _memberSessionPresent = false;
  bool _memberSessionActive = false;
  String? _memberStatus;
  bool _showApprovalWelcome = false;
  bool _approvalCheckUnavailable = false;
  bool _checkingMemberApproval = false;
  bool _syncingMemberAppData = false;
  bool _memberAppDataSyncErrorNotified = false;
  int? _memberId;
  Timer? _memberApprovalTimer;
  Timer? _memberAppDataSyncTimer;
  Timer? _memberPresenceTimer;
  bool get _memberSessionPending =>
      _memberSessionPresent && _memberStatus == 'pending';
  bool get _memberSessionRejected =>
      _memberSessionPresent && _memberStatus == 'rejected';

  final _homeScreenKey = GlobalKey<_HomeScreenState>();
  final _bibleScreenKey = GlobalKey<_BibleScreenState>();
  final _tabNavigatorKeys = List.generate(
    4,
    (_) => GlobalKey<NavigatorState>(),
  );

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_enableImmersiveSystemUi());
    unawaited(_restoreMemberSession());
  }

  Future<void> _restoreMemberSession() async {
    final prefs = await SharedPreferences.getInstance();
    final session = prefs.getString(_memberSessionPrefsKey);
    final expiresAt = prefs.getInt(_memberSessionExpiresAtPrefsKey);
    final savedStatus = prefs.getString(_memberStatusPrefsKey) ?? 'confirmed';
    if (session == null ||
        session.isEmpty ||
        expiresAt == null ||
        DateTime.now().millisecondsSinceEpoch >= expiresAt) {
      await _clearMemberSession(prefs);
      return;
    }
    if (!const {'pending', 'confirmed', 'rejected'}.contains(savedStatus)) {
      await _clearMemberSession(prefs);
      return;
    }
    final memberId = prefs.getInt(_memberIdPrefsKey);
    final showWelcome =
        savedStatus == 'confirmed' &&
        memberId != null &&
        !(prefs.getBool(_memberWelcomeSeenPrefsKey(memberId)) ?? false);
    if (!mounted) return;
    setState(() {
      _memberSessionPresent = true;
      _memberSessionActive = savedStatus != 'rejected';
      _memberStatus = savedStatus;
      _memberId = memberId;
      _showApprovalWelcome = showWelcome;
    });
    _homeScreenKey.currentState?._refreshForMemberSession();
    _bibleScreenKey.currentState?._refreshForMemberSession();
    _startMemberApprovalPolling();
    unawaited(_refreshMemberApproval());
    _startMemberAppDataSync();
    _startMemberPresence();
  }

  Future<void> _clearMemberSession(SharedPreferences prefs) async {
    await prefs.remove(_memberSessionPrefsKey);
    await prefs.remove(_memberSessionExpiresAtPrefsKey);
    await prefs.remove(_memberProfilePrefsKey);
    await prefs.remove(_memberStatusPrefsKey);
    await prefs.remove(_memberIdPrefsKey);
  }

  Future<void> _logout() async {
    await _syncMemberAppDataSafely(notify: true);
    final prefs = await SharedPreferences.getInstance();
    await _clearMemberSession(prefs);
    if (!mounted) return;
    _memberApprovalTimer?.cancel();
    _memberAppDataSyncTimer?.cancel();
    _memberPresenceTimer?.cancel();
    setState(() {
      _memberSessionPresent = false;
      _memberSessionActive = false;
      _memberStatus = null;
      _showApprovalWelcome = false;
      _approvalCheckUnavailable = false;
      _memberId = null;
      _tabHistory.clear();
      index = 1;
    });
    _homeScreenKey.currentState?._refreshForMemberSession();
    _bibleScreenKey.currentState?._refreshForMemberSession();
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('Vous êtes déconnecté.')));
  }

  Future<void> _openMemberAuth() async {
    final result = await Navigator.of(context).push<_MemberSessionResult>(
      MaterialPageRoute<_MemberSessionResult>(
        builder: (_) => const MemberLoginScreen(),
      ),
    );
    if (result != null) unawaited(_activateMemberSession(result));
  }

  Future<void> _activateMemberSession(_MemberSessionResult result) async {
    final prefs = await SharedPreferences.getInstance();
    final showWelcome =
        result.isApproved &&
        !(prefs.getBool(_memberWelcomeSeenPrefsKey(result.memberId)) ?? false);
    if (!mounted) return;
    setState(() {
      _memberSessionPresent = true;
      _memberSessionActive = result.status != 'rejected';
      _memberStatus = result.status;
      _showApprovalWelcome = showWelcome;
      _memberId = result.memberId;
      _approvalCheckUnavailable = false;
      _tabHistory.clear();
      index = 0;
    });
    _homeScreenKey.currentState?._refreshForMemberSession();
    _bibleScreenKey.currentState?._refreshForMemberSession();
    _startMemberApprovalPolling();
    unawaited(_refreshMemberApproval());
    _startMemberAppDataSync(notify: true);
    _startMemberPresence();
    if (result.status == 'rejected') {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Votre accès membre a été refusé. Seules la Bible, Visiteurs et Mon profil restent accessibles.',
          ),
        ),
      );
    }
  }

  void _startMemberAppDataSync({bool notify = false}) {
    _memberAppDataSyncTimer?.cancel();
    unawaited(_syncMemberAppDataSafely(notify: notify));
    _memberAppDataSyncTimer = Timer.periodic(
      const Duration(minutes: 2),
      (_) => unawaited(_syncMemberAppDataSafely()),
    );
  }

  Future<void> _syncMemberAppDataSafely({bool notify = false}) async {
    if (!_memberSessionPresent || _syncingMemberAppData) return;
    _syncingMemberAppData = true;
    try {
      await _syncMemberAppData();
      _memberAppDataSyncErrorNotified = false;
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de synchroniser les activités du membre : '
        '$error\n$stackTrace',
      );
      if (notify && mounted && !_memberAppDataSyncErrorNotified) {
        _memberAppDataSyncErrorNotified = true;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Synchronisation indisponible. Vos données restent enregistrées sur cet appareil. $error',
            ),
          ),
        );
      }
    } finally {
      _syncingMemberAppData = false;
    }
  }

  void _startMemberPresence() {
    _memberPresenceTimer?.cancel();
    unawaited(_sendMemberPresence());
    _memberPresenceTimer = Timer.periodic(
      const Duration(seconds: 45),
      (_) => unawaited(_sendMemberPresence()),
    );
  }

  Future<void> _sendMemberPresence() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_memberSessionPrefsKey);
      if (token == null || token.isEmpty) return;
      await _apiRequest(
        '/api/members/presence',
        method: 'POST',
        headers: {'Authorization': 'Bearer $token'},
        body: const {},
      );
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible d’actualiser la présence membre : $error\n$stackTrace',
      );
    }
  }

  void _startMemberApprovalPolling() {
    _memberApprovalTimer?.cancel();
    _memberApprovalTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      unawaited(_refreshMemberApproval());
    });
  }

  Future<void> _refreshMemberApproval() async {
    if (!_memberSessionPresent || _checkingMemberApproval) {
      return;
    }
    _checkingMemberApproval = true;
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_memberSessionPrefsKey);
      if (token == null || token.isEmpty) return;
      final status = await _fetchMemberSession(token);
      await prefs.setString(_memberStatusPrefsKey, status.status);
      await prefs.setInt(_memberIdPrefsKey, status.memberId);
      if (status.profile != null) {
        await prefs.setString(
          _memberProfilePrefsKey,
          jsonEncode(status.profile),
        );
      }
      if (!mounted) return;
      if (status.status == 'confirmed') {
        final wasConfirmed = _memberStatus == 'confirmed';
        final showWelcome =
            !wasConfirmed &&
            !(prefs.getBool(_memberWelcomeSeenPrefsKey(status.memberId)) ??
                false);
        setState(() {
          if (!wasConfirmed) _tabHistory.clear();
          _memberSessionPresent = true;
          _memberSessionActive = true;
          _memberStatus = status.status;
          _memberId = status.memberId;
          _showApprovalWelcome = _showApprovalWelcome || showWelcome;
          _approvalCheckUnavailable = false;
          if (!wasConfirmed) index = 0;
        });
        _homeScreenKey.currentState?._refreshForMemberSession();
        _bibleScreenKey.currentState?._refreshForMemberSession();
      } else if (status.status == 'rejected') {
        final wasRejected = _memberStatus == 'rejected';
        await prefs.remove(_memberWelcomeSeenPrefsKey(status.memberId));
        if (!mounted) return;
        setState(() {
          if (!wasRejected) _tabHistory.clear();
          _memberSessionPresent = true;
          _memberSessionActive = false;
          _memberStatus = status.status;
          _memberId = status.memberId;
          _showApprovalWelcome = false;
          _approvalCheckUnavailable = false;
          index = 0;
        });
        _homeScreenKey.currentState?._refreshForMemberSession();
        _bibleScreenKey.currentState?._refreshForMemberSession();
        if (!wasRejected) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Votre accès membre a été refusé. Seules la Bible, Visiteurs et Mon profil restent accessibles.',
              ),
            ),
          );
        }
      } else {
        final wasRejected = _memberStatus == 'rejected';
        setState(() {
          if (wasRejected) _tabHistory.clear();
          _memberSessionPresent = true;
          _memberSessionActive = true;
          _memberStatus = status.status;
          _memberId = status.memberId;
          _approvalCheckUnavailable = false;
          if (wasRejected) index = 0;
        });
        _homeScreenKey.currentState?._refreshForMemberSession();
        _bibleScreenKey.currentState?._refreshForMemberSession();
      }
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de vérifier la validation du compte membre : '
        '$error\n$stackTrace',
      );
      if (mounted) setState(() => _approvalCheckUnavailable = true);
    } finally {
      _checkingMemberApproval = false;
    }
  }

  Future<void> _dismissApprovalWelcome() async {
    final memberId = _memberId;
    if (memberId != null) {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_memberWelcomeSeenPrefsKey(memberId), true);
    }
    if (mounted) setState(() => _showApprovalWelcome = false);
  }

  @override
  void dispose() {
    _memberApprovalTimer?.cancel();
    _memberAppDataSyncTimer?.cancel();
    _memberPresenceTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_enableImmersiveSystemUi());
      unawaited(_homeScreenKey.currentState?._pruneExpiredAnnouncements());
      unawaited(_homeScreenKey.currentState?._loadAnnouncements());
      unawaited(_homeScreenKey.currentState?._loadLiveStatus());
      if (_memberSessionPresent) {
        unawaited(_refreshMemberApproval());
        unawaited(_syncMemberAppDataSafely());
        _startMemberPresence();
      }
      unawaited(_homeScreenKey.currentState?._loadMailboxNotification());
    } else if (state == AppLifecycleState.paused && _memberSessionPresent) {
      unawaited(_syncMemberAppDataSafely());
      unawaited(_sendMemberPresence());
      _memberPresenceTimer?.cancel();
    }
  }

  void selectTab(int value) {
    _selectTab(value);
  }

  void _selectTab(int value, {bool rememberCurrent = true}) {
    if (value != index) {
      if (rememberCurrent) _tabHistory.add(index);
      setState(() => index = value);
    }
    if (_memberSessionPresent) {
      unawaited(_refreshMemberApproval());
    }
    if (value == 0) {
      unawaited(_homeScreenKey.currentState?._loadReadingProgress());
      unawaited(_homeScreenKey.currentState?._loadMonthlyShareStats());
      unawaited(_homeScreenKey.currentState?._loadBibleChapterStats());
    }
  }

  void _navigateToPreviousTab() {
    final tabCount = _memberSessionRejected
        ? 3
        : _memberSessionActive
        ? 4
        : 3;
    while (_tabHistory.isNotEmpty) {
      final previousTab = _tabHistory.removeLast();
      if (previousTab < tabCount && previousTab != index) {
        _selectTab(previousTab, rememberCurrent: false);
        return;
      }
    }
    if (!_memberSessionRejected && index != 0) {
      _selectTab(0, rememberCurrent: false);
    }
  }

  bool get _hasPreviousTab {
    final tabCount = _memberSessionRejected
        ? 3
        : _memberSessionActive
        ? 4
        : 3;
    return _tabHistory.any((tab) => tab < tabCount && tab != index);
  }

  Future<void> _popCurrentTabRoute() async {
    await _tabNavigationObservers[index].navigator?.maybePop();
  }

  void setImmersiveMode(bool enabled) {
    if (!mounted || _isImmersiveMode == enabled) return;
    setState(() => _isImmersiveMode = enabled);
  }

  void _setTabRouteDepth(int tab, int depth) {
    if (!mounted) return;
    final safeDepth = max(1, depth);
    if (_tabRouteDepths[tab] == safeDepth) return;
    void updateDepth() {
      if (!mounted || _tabRouteDepths[tab] == safeDepth) return;
      setState(() => _tabRouteDepths[tab] = safeDepth);
    }

    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.idle) {
      updateDepth();
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) => updateDepth());
    }
  }

  Widget _buildApprovalWelcome() => Material(
    color: egcDeepBlue,
    child: SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(28, 36, 28, 28),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Image.asset(
              'assets/images/logoNew-transparent.png',
              width: 96,
              height: 82,
              fit: BoxFit.contain,
            ),
            const SizedBox(height: 30),
            const Text(
              'BIENVENUE À EGC',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: egcGold,
                fontSize: 14,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.8,
              ),
            ),
            const SizedBox(height: 14),
            const Text(
              'Bienvenue à l’Église Glorieuse du Christ',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: egcSoftWhite,
                fontSize: 28,
                height: 1.15,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              'Votre inscription a été validée. Toutes les rubriques de l’application sont maintenant accessibles.',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: Color(0xFFE6EAF1),
                fontSize: 16,
                height: 1.5,
              ),
            ),
            const SizedBox(height: 40),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                key: const ValueKey('member-approval-welcome-continue'),
                onPressed: _dismissApprovalWelcome,
                style: FilledButton.styleFrom(
                  backgroundColor: egcGold,
                  foregroundColor: egcDeepBlue,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: const Text('Accéder à l’application'),
              ),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _tabNavigator(int tab, Widget page) => Navigator(
    key: tab == 2
        ? ValueKey(
            _memberSessionActive
                ? 'member-donation-tab'
                : _memberSessionRejected
                ? 'member-profile-tab'
                : 'visitor-tab',
          )
        : _tabNavigatorKeys[tab],
    onGenerateRoute: (settings) =>
        MaterialPageRoute<void>(settings: settings, builder: (_) => page),
    observers: [_tabNavigationObservers[tab]],
  );

  @override
  Widget build(BuildContext context) {
    final canReturnToPreviousPage =
        _tabRouteDepths[index] > 1 || _hasPreviousTab || index != 0;
    final labels = _memberSessionRejected
        ? const ['Bible', 'Visiteurs', 'Mon Profil']
        : _memberSessionActive
        ? const ['Accueil', 'Bible', 'Dons', 'Mon Profil']
        : const ['Accueil', 'Bible', 'Visiteurs'];
    final stackChildren = _memberSessionRejected
        ? <Widget>[
            _tabNavigator(0, BibleScreen(key: _bibleScreenKey)),
            _tabNavigator(
              1,
              VisitorJourneyScreen(isMemberConnected: _memberSessionPresent),
            ),
            _tabNavigator(2, ProfileScreen(isMemberConnected: true)),
          ]
        : _memberSessionActive
        ? <Widget>[
            _tabNavigator(
              0,
              HomeScreen(
                key: _homeScreenKey,
                networkStatusCheck: widget.networkStatusCheck,
              ),
            ),
            _tabNavigator(1, BibleScreen(key: _bibleScreenKey)),
            _tabNavigator(2, const GiveScreen()),
            _tabNavigator(
              3,
              ProfileScreen(isMemberConnected: _memberSessionActive),
            ),
          ]
        : <Widget>[
            _tabNavigator(
              0,
              HomeScreen(
                key: _homeScreenKey,
                onSignIn: () => unawaited(_openMemberAuth()),
                networkStatusCheck: widget.networkStatusCheck,
              ),
            ),
            _tabNavigator(1, BibleScreen(key: _bibleScreenKey)),
            _tabNavigator(2, const VisitorJourneyScreen()),
          ];
    return PopScope<Object?>(
      canPop: !canReturnToPreviousPage,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        if (_tabRouteDepths[index] > 1) {
          unawaited(_popCurrentTabRoute());
        } else if (_hasPreviousTab) {
          _navigateToPreviousTab();
        } else if (index != 0) {
          _selectTab(0, rememberCurrent: false);
        }
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          Scaffold(
            backgroundColor: Theme.of(context).scaffoldBackgroundColor,
            body: IndexedStack(index: index, children: stackChildren),
            bottomNavigationBar:
                _isImmersiveMode ||
                    _tabRouteDepths[index] > 1 ||
                    _showApprovalWelcome ||
                    (index != 0 && !_memberSessionRejected)
                ? null
                : Container(
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      border: Border(
                        top: BorderSide(
                          color: Theme.of(context).colorScheme.outlineVariant,
                        ),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF1A2744).withValues(alpha: 0.1),
                          blurRadius: 16,
                          offset: const Offset(0, -2),
                        ),
                      ],
                    ),
                    child: SafeArea(
                      top: false,
                      child: Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Row(
                          children: [
                            for (final item in labels.indexed)
                              Expanded(
                                child: InkWell(
                                  onTap: () => selectTab(item.$1),
                                  key: ValueKey('shell-tab-${item.$1}'),
                                  child: Semantics(
                                    button: true,
                                    label: item.$2,
                                    child: SizedBox(
                                      height: 58,
                                      child: Stack(
                                        alignment: Alignment.center,
                                        children: [
                                          if (index == item.$1)
                                            const Positioned(
                                              top: 0,
                                              child: SizedBox(
                                                width: 40,
                                                height: 2.5,
                                                child: ColoredBox(
                                                  color: Color(0xFFC9A84C),
                                                ),
                                              ),
                                            ),
                                          Align(
                                            alignment: const Alignment(0, 0.52),
                                            child: Text(
                                              item.$2,
                                              textAlign: TextAlign.center,
                                              style: TextStyle(
                                                color: index == item.$1
                                                    ? const Color(0xFFC9A84C)
                                                    : const Color(0xFF6E6E73),
                                                fontSize: 12.5,
                                                fontWeight: index == item.$1
                                                    ? FontWeight.w700
                                                    : FontWeight.w500,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
          ),
          if (_showApprovalWelcome)
            Positioned.fill(child: _buildApprovalWelcome()),
        ],
      ),
    );
  }
}

class _HomeCarouselSlide {
  const _HomeCarouselSlide({required this.type, this.announcement});

  final String type;
  final Map<String, dynamic>? announcement;
}

typedef _HomeCarouselVerse = ({
  String text,
  String reference,
  String translation,
});

_HomeCarouselVerse _parseHomeCarouselVerse((String, String) input) {
  var source = input.$1;
  if (source.startsWith('\uFEFF')) source = source.substring(1);
  final decoded = jsonDecode(source);
  if (decoded is! Map || decoded['Testaments'] is! List) {
    throw const FormatException('Le fichier biblique est invalide.');
  }

  final random = Random();
  var verseCount = 0;
  _HomeCarouselVerse? selectedVerse;
  for (final testament in decoded['Testaments'] as List) {
    if (testament is! Map || testament['Books'] is! List) {
      throw const FormatException('La structure des testaments est invalide.');
    }
    for (final book in testament['Books'] as List) {
      if (book is! Map ||
          book['Text'] is! String ||
          book['Chapters'] is! List) {
        throw const FormatException('La structure d’un livre est invalide.');
      }
      final bookName = (book['Text'] as String).trim();
      final chapters = book['Chapters'] as List;
      for (
        var chapterIndex = 0;
        chapterIndex < chapters.length;
        chapterIndex++
      ) {
        final chapter = chapters[chapterIndex];
        if (chapter is! Map || chapter['Verses'] is! List) {
          throw const FormatException(
            'La structure d’un chapitre est invalide.',
          );
        }
        final verses = chapter['Verses'] as List;
        for (var verseIndex = 0; verseIndex < verses.length; verseIndex++) {
          final verse = verses[verseIndex];
          if (verse is! Map || verse['Text'] is! String) {
            throw const FormatException(
              'La structure d’un verset est invalide.',
            );
          }
          final text = (verse['Text'] as String).trim();
          if (text.isEmpty) continue;
          verseCount++;
          if (random.nextInt(verseCount) == 0) {
            selectedVerse = (
              text: text,
              reference: '$bookName ${chapterIndex + 1}:${verseIndex + 1}',
              translation: input.$2,
            );
          }
        }
      }
    }
  }
  return selectedVerse ??
      (throw const FormatException('Aucun verset biblique exploitable.'));
}

class _CarouselWritingText extends StatelessWidget {
  const _CarouselWritingText(
    this.text, {
    required this.style,
    this.textAlign,
    this.maxLines,
    this.overflow,
    super.key,
  });

  final String text;
  final TextStyle style;
  final TextAlign? textAlign;
  final int? maxLines;
  final TextOverflow? overflow;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: text,
      excludeSemantics: true,
      child: Text(
        text,
        textAlign: textAlign,
        maxLines: maxLines,
        overflow: overflow,
        style: style,
      ),
    );
  }
}

class DirectCountdownCard extends StatefulWidget {
  const DirectCountdownCard({
    super.key,
    required this.announcement,
    required this.liveActive,
  });

  final Map<String, dynamic>? announcement;
  final bool liveActive;

  @override
  State<DirectCountdownCard> createState() => _DirectCountdownCardState();
}

class _DirectCountdownCardState extends State<DirectCountdownCard> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void didUpdateWidget(covariant DirectCountdownCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.announcement != widget.announcement ||
        oldWidget.liveActive != widget.liveActive) {
      setState(() {});
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final target = nextDirectAt(widget.announcement);
    if (target == null) return const SizedBox.shrink();
    final remaining = target.difference(DateTime.now().toUtc());
    final totalSeconds = max(0, remaining.inSeconds);
    final hours = (totalSeconds ~/ 3600).toString().padLeft(2, '0');
    final minutes = ((totalSeconds % 3600) ~/ 60).toString().padLeft(2, '0');
    final seconds = (totalSeconds % 60).toString().padLeft(2, '0');
    return Container(
      key: const ValueKey('direct-countdown-card'),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: egcDeepBlue,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(Icons.live_tv, color: egcGold, size: 18),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              widget.liveActive ? 'Direct en cours' : 'Prochain direct dans',
              style: TextStyle(
                color: egcSoftWhite,
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          if (!widget.liveActive)
            Text(
              '$hours:$minutes:$seconds',
              key: const ValueKey('direct-countdown-time'),
              style: const TextStyle(
                color: egcGold,
                fontSize: 14,
                fontWeight: FontWeight.w800,
                fontFeatures: [FontFeature.tabularFigures()],
              ),
            ),
        ],
      ),
    );
  }
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, this.onSignIn, this.networkStatusCheck});

  static const features = <(String, IconData, String, String)>[
    ('Bible', Icons.menu_book, 'bible', 'bible-reading.jpg'),
    ('Événements', Icons.event, 'announcements', 'events-gathering.jpg'),
    ('Direct', Icons.live_tv, 'live', 'live-broadcast.jpg'),
    (
      'À l’écoute de la Parole',
      Icons.headphones,
      'listening-word',
      'a-lecoute-de-la-parole-cover.jpg',
    ),
    ('Formations', Icons.school, 'formations', 'formations-session.jpg'),
    ('Prière', Icons.favorite, 'prayer', 'prayer.jpg'),
    ('Nos églises', Icons.location_on, 'locations', 'church-building.jpg'),
    ('Famille EGC', Icons.groups, 'community', 'egc-family.jpg'),
    (
      'Partager un témoignage',
      Icons.record_voice_over_outlined,
      'testimony',
      'testimony.jpg',
    ),
    ('Inviter', Icons.share, 'invitation', 'invitation.jpg'),
    ('À propos', Icons.info_outline, 'about', 'about-team.jpg'),
    ('Visiteurs', Icons.waving_hand, 'visitors', 'visitors.jpg'),
    ('Dons', Icons.volunteer_activism, 'give', 'donation.jpg'),
  ];

  final VoidCallback? onSignIn;
  final Future<bool> Function()? networkStatusCheck;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  static const _maxCarouselSlides = 7;
  static const _dailyBibleReadKey = 'egc_daily_bible_read_date';

  final PageController _carouselController = PageController();
  List<Map<String, dynamic>> _announcements = [];
  int _completedReadingDays = 0;
  int _readingPlanDayCount = 0;
  int _readingPlanCurrentDay = 1;
  int _monthlyShareCount = 0;
  int _completedBibleChapterCount = 0;
  int _carouselIndex = 0;
  bool _readingProgressLoaded = false;
  bool _monthlyShareStatsLoaded = false;
  bool _monthlyShareStatsUnavailable = false;
  bool _bibleChapterStatsLoaded = false;
  bool _bibleChapterStatsUnavailable = false;
  bool _liveActive = false;
  bool _hasReadBibleToday = false;
  bool _dailyReadStatusLoaded = false;
  bool _isOnline = true;
  bool _networkReady = false;
  bool _isDirectCountdownVisible = true;
  bool _hasUnreadMailbox = false;
  bool _mailboxCheckInProgress = false;
  String _memberFirstName = '';
  String? _homeCarouselVerseError;
  _HomeCarouselVerse? _homeCarouselVerse;
  bool _homeCarouselVerseLoading = false;
  bool _homeCarouselVerseLoadScheduled = false;
  int _homeCarouselVerseRevision = 0;
  Timer? _carouselTimer;
  Timer? _homeCarouselVerseTimer;
  Timer? _directCountdownVisibilityTimer;
  Timer? _networkTimer;
  Timer? _contentRefreshTimer;
  Timer? _announcementExpiryTimer;

  bool get _hasMemberAccess =>
      context
          .findAncestorStateOfType<_HomeShellState>()
          ?._memberSessionActive ??
      true;

  Map<String, dynamic>? get _directAnnouncement {
    for (final announcement in _announcements) {
      if (announcement['countdownEnabled'] == true) return announcement;
    }
    return null;
  }

  bool get _memberApprovalPending =>
      context
          .findAncestorStateOfType<_HomeShellState>()
          ?._memberSessionPending ??
      false;

  void _refreshForMemberSession() {
    if (!mounted) return;
    setState(() {});
    unawaited(_loadMemberFirstName());
  }

  List<_HomeCarouselSlide> get _carouselSlides {
    final mailboxSlides = _hasUnreadMailbox
        ? const [_HomeCarouselSlide(type: 'mailbox-notification')]
        : const <_HomeCarouselSlide>[];
    if (!_hasMemberAccess) {
      return [
        ...mailboxSlides,
        _HomeCarouselSlide(
          type: _memberApprovalPending ? 'member-pending' : 'visitor-welcome',
        ),
        const _HomeCarouselSlide(type: 'bible-verse'),
      ];
    }
    final carouselAnnouncements = _announcements
        .where((announcement) => announcement['showInCarousel'] == true)
        .take(_maxCarouselSlides)
        .toList();
    final formationAnnouncements = carouselAnnouncements.where(
      (announcement) => announcement['type'] == 'Formation',
    );
    final otherAnnouncements = carouselAnnouncements.where(
      (announcement) => announcement['type'] != 'Formation',
    );
    return [
      ...mailboxSlides,
      ...formationAnnouncements.map(
        (announcement) => _HomeCarouselSlide(
          type: 'announcement',
          announcement: announcement,
        ),
      ),
      const _HomeCarouselSlide(type: 'reading'),
      if (_dailyReadStatusLoaded &&
          DateTime.now().hour >= 7 &&
          !_hasReadBibleToday)
        const _HomeCarouselSlide(type: 'bible-reminder'),
      const _HomeCarouselSlide(type: 'bible-verse'),
      if (_networkReady && !_isOnline)
        const _HomeCarouselSlide(type: 'offline'),
      if (_isOnline && _liveActive) const _HomeCarouselSlide(type: 'live'),
      ...otherAnnouncements.map(
        (announcement) => _HomeCarouselSlide(
          type: 'announcement',
          announcement: announcement,
        ),
      ),
    ];
  }

  double get _readingProgress => _readingPlanDayCount == 0
      ? 0
      : (_completedReadingDays / _readingPlanDayCount * 100)
            .clamp(0, 100)
            .toDouble();

  String get _readingProgressLabel =>
      '${_readingProgress.toStringAsFixed(1).replaceFirst('.', ',')} % validés';

  @override
  void initState() {
    super.initState();
    unawaited(_loadMemberFirstName());
    unawaited(_loadReadingProgress());
    unawaited(_loadMonthlyShareStats());
    unawaited(_loadBibleChapterStats());
    unawaited(_loadAnnouncements());
    unawaited(_loadLiveStatus());
    unawaited(_loadDailyBibleReadStatus());
    unawaited(_loadMailboxNotification());
    unawaited(_checkNetworkStatus());
    _networkTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      unawaited(_checkNetworkStatus());
      unawaited(_loadDailyBibleReadStatus());
      if (_isOnline) unawaited(_loadMailboxNotification());
    });
    _contentRefreshTimer = Timer.periodic(const Duration(minutes: 5), (_) {
      if (!_isOnline) return;
      unawaited(_loadAnnouncements());
      unawaited(_loadLiveStatus());
    });
    _announcementExpiryTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) => unawaited(_pruneExpiredAnnouncements()),
    );
    _carouselTimer = Timer.periodic(const Duration(seconds: 7), (_) {
      final slides = _carouselSlides;
      if (slides.length < 2 || !_carouselController.hasClients) return;
      final currentPage = _carouselController.page?.round() ?? _carouselIndex;
      final nextPage = (currentPage + 1) % slides.length;
      unawaited(
        _carouselController.animateToPage(
          nextPage,
          duration: const Duration(milliseconds: 650),
          curve: Curves.easeInOut,
        ),
      );
    });
  }

  void _startDirectCountdownVisibilityCycle() {
    _directCountdownVisibilityTimer?.cancel();
    if (_directAnnouncement == null || _liveActive) return;
    _directCountdownVisibilityTimer = Timer.periodic(
      const Duration(seconds: 10),
      (_) {
        if (!mounted) return;
        if (_liveActive) {
          _directCountdownVisibilityTimer?.cancel();
          setState(() => _isDirectCountdownVisible = false);
          return;
        }
        setState(() => _isDirectCountdownVisible = !_isDirectCountdownVisible);
      },
    );
  }

  void _setLiveActive(bool liveActive) {
    if (!mounted) return;
    setState(() {
      _liveActive = liveActive;
      _isDirectCountdownVisible = !liveActive;
    });
    if (liveActive) {
      _directCountdownVisibilityTimer?.cancel();
    } else {
      _startDirectCountdownVisibilityCycle();
    }
  }

  @override
  void dispose() {
    _carouselTimer?.cancel();
    _homeCarouselVerseTimer?.cancel();
    _directCountdownVisibilityTimer?.cancel();
    _networkTimer?.cancel();
    _contentRefreshTimer?.cancel();
    _announcementExpiryTimer?.cancel();
    _carouselController.dispose();
    super.dispose();
  }

  Future<void> _refreshHomeCarouselVerse() async {
    if (_homeCarouselVerseLoading) return;
    _homeCarouselVerseLoading = true;
    _homeCarouselVerseTimer ??= Timer.periodic(
      const Duration(minutes: 2),
      (_) => unawaited(_refreshHomeCarouselVerse()),
    );
    final translation =
        _bibleTranslations[Random().nextInt(_bibleTranslations.length)];
    try {
      final source = await rootBundle.loadString(translation.$3);
      final verse = await compute(_parseHomeCarouselVerse, (
        source,
        translation.$2,
      ));
      if (!mounted) return;
      setState(() {
        _homeCarouselVerse = verse;
        _homeCarouselVerseError = null;
        _homeCarouselVerseRevision++;
      });
    } on FlutterError catch (error, stackTrace) {
      _reportHomeCarouselVerseError(error, stackTrace);
    } on Exception catch (error, stackTrace) {
      _reportHomeCarouselVerseError(error, stackTrace);
    } finally {
      _homeCarouselVerseLoading = false;
    }
  }

  void _loadHomeCarouselVerseWhenNeeded() {
    if (_homeCarouselVerse != null ||
        _homeCarouselVerseError != null ||
        _homeCarouselVerseLoading ||
        _homeCarouselVerseLoadScheduled) {
      return;
    }
    _homeCarouselVerseLoadScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _homeCarouselVerseLoadScheduled = false;
      if (!mounted ||
          _homeCarouselVerse != null ||
          _homeCarouselVerseError != null ||
          _homeCarouselVerseLoading) {
        return;
      }
      unawaited(_refreshHomeCarouselVerse());
    });
  }

  void _reportHomeCarouselVerseError(Object error, StackTrace stackTrace) {
    FlutterError.reportError(
      FlutterErrorDetails(
        exception: error,
        stack: stackTrace,
        library: 'home carousel',
        context: ErrorDescription('while loading a random Bible verse'),
      ),
    );
    if (!mounted) return;
    setState(() {
      _homeCarouselVerseError =
          'Impossible de charger un verset biblique. Réessaie plus tard.';
    });
  }

  String _localDateKey() {
    final now = DateTime.now();
    final month = now.month.toString().padLeft(2, '0');
    final day = now.day.toString().padLeft(2, '0');
    return '${now.year}-$month-$day';
  }

  Future<void> _loadMemberFirstName() async {
    final prefs = await SharedPreferences.getInstance();
    final savedProfile = prefs.getString(_memberProfilePrefsKey);
    if (savedProfile == null) {
      if (mounted && _memberFirstName.isNotEmpty) {
        setState(() => _memberFirstName = '');
      }
      return;
    }
    try {
      final profile = jsonDecode(savedProfile);
      if (profile is! Map) {
        throw const FormatException('Profil membre invalide.');
      }
      final firstName = profile['firstName'] is String
          ? (profile['firstName'] as String).trim()
          : '';
      if (mounted && firstName != _memberFirstName) {
        setState(() => _memberFirstName = firstName);
      }
    } on FormatException catch (error, stackTrace) {
      debugPrint(
        'Impossible de lire le prénom du membre : $error\n$stackTrace',
      );
    }
  }

  Future<void> _loadDailyBibleReadStatus() async {
    final prefs = await SharedPreferences.getInstance();
    final hasRead = prefs.getString(_dailyBibleReadKey) == _localDateKey();
    if (mounted && (!_dailyReadStatusLoaded || hasRead != _hasReadBibleToday)) {
      setState(() {
        _hasReadBibleToday = hasRead;
        _dailyReadStatusLoaded = true;
      });
      _clampCarouselPage();
    }
  }

  Future<void> _loadMailboxNotification() async {
    if (_mailboxCheckInProgress) return;
    _mailboxCheckInProgress = true;
    try {
      final snapshot = await _loadMailboxSnapshot();
      if (!mounted || snapshot.hasUnreadReplies == _hasUnreadMailbox) return;
      setState(() => _hasUnreadMailbox = snapshot.hasUnreadReplies);
      _clampCarouselPage();
    } catch (error, stackTrace) {
      debugPrint('Impossible de vérifier le courrier : $error\n$stackTrace');
    } finally {
      _mailboxCheckInProgress = false;
    }
  }

  void _clampCarouselPage() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_carouselController.hasClients) return;
      final lastPage = _carouselSlides.length - 1;
      final currentPage = _carouselController.page?.round() ?? 0;
      if (currentPage > lastPage) {
        _carouselController.jumpToPage(lastPage);
        setState(() => _carouselIndex = lastPage);
      }
    });
  }

  Future<void> _checkNetworkStatus() async {
    var online = false;
    try {
      final check = widget.networkStatusCheck;
      if (check != null) {
        online = await check();
      } else {
        final addresses = await InternetAddress.lookup('example.com')
            .timeout(const Duration(seconds: 5));
        online = addresses.any((address) => address.rawAddress.isNotEmpty);
      }
    } on SocketException catch (error) {
      debugPrint('Accueil : aucun accès réseau détecté : $error');
    } on TimeoutException catch (error) {
      debugPrint('Accueil : vérification réseau expirée : $error');
    }
    if (!mounted) return;
    final wasReady = _networkReady;
    setState(() {
      _isOnline = online;
      _networkReady = true;
    });
    _clampCarouselPage();
    if (!wasReady && !online) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || !_carouselController.hasClients) return;
        final offlineIndex = _carouselSlides.indexWhere(
          (slide) => slide.type == 'offline',
        );
        if (offlineIndex >= 0) {
          _carouselController.jumpToPage(offlineIndex);
          setState(() => _carouselIndex = offlineIndex);
        }
      });
    }
  }

  Future<void> _loadReadingProgress() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final plan = jsonDecode(
        await rootBundle.loadString('assets/plan_lecture.json'),
      );
      if (plan is! List) {
        throw const FormatException('Le plan de lecture doit être une liste.');
      }

      final entries = plan.cast<Map<String, dynamic>>().toList();
      if (entries.isEmpty) {
        throw const FormatException(
          'Le plan de lecture ne contient aucun jour.',
        );
      }
      final planDays = entries.map((entry) => entry['id_jour'] as int).toSet();
      final completed = _completedReadingPlanDays(entries, prefs);
      final firstIncomplete = entries
          .map((entry) => entry['id_jour'] as int)
          .where((day) => !completed.contains(day))
          .firstOrNull;
      if (!mounted) return;
      setState(() {
        _completedReadingDays = completed.intersection(planDays).length;
        _readingPlanDayCount = planDays.length;
        _readingPlanCurrentDay =
            firstIncomplete ?? (entries.last['id_jour'] as int);
        _readingProgressLoaded = true;
      });
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger la progression biblique : $error\n$stackTrace',
      );
    }
  }

  Future<void> _loadMonthlyShareStats() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final count = _readMonthlyShareCount(prefs);
      if (!mounted) return;
      setState(() {
        _monthlyShareCount = count;
        _monthlyShareStatsLoaded = true;
        _monthlyShareStatsUnavailable = false;
      });
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger le cumul mensuel des partages : $error\n$stackTrace',
      );
      if (!mounted) return;
      setState(() {
        _monthlyShareStatsLoaded = true;
        _monthlyShareStatsUnavailable = true;
      });
    }
  }

  Future<void> _loadBibleChapterStats() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final chapters =
          prefs.getStringList(_completedBibleChaptersPrefsKey) ?? const [];
      if (chapters.any((chapter) {
        final separator = chapter.lastIndexOf('::');
        final chapterNumber = separator < 0
            ? null
            : int.tryParse(chapter.substring(separator + 2));
        return separator <= 0 || chapterNumber == null || chapterNumber < 1;
      })) {
        throw const FormatException(
          'La progression des chapitres bibliques est invalide.',
        );
      }
      if (!mounted) return;
      setState(() {
        _completedBibleChapterCount = chapters.toSet().length;
        _bibleChapterStatsLoaded = true;
        _bibleChapterStatsUnavailable = false;
      });
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger le nombre de chapitres bibliques lus : '
        '$error\n$stackTrace',
      );
      if (!mounted) return;
      setState(() {
        _bibleChapterStatsLoaded = true;
        _bibleChapterStatsUnavailable = true;
      });
    }
  }

  Future<void> _loadAnnouncements() async {
    final prefs = await SharedPreferences.getInstance();
    final cached = prefs.getString('egc_cached_announcements');
    if (cached != null) {
      try {
        final decoded = _decodeAnnouncements(jsonDecode(cached));
        final items = filterUnexpiredAnnouncements(decoded);
        if (items.length != decoded.length) {
          await prefs.setString('egc_cached_announcements', jsonEncode(items));
        }
        if (mounted) {
          setState(() {
            _announcements = items;
            _isDirectCountdownVisible = !_liveActive;
          });
          _startDirectCountdownVisibilityCycle();
        }
      } on FormatException catch (error) {
        debugPrint('Le cache des annonces est invalide : $error');
      }
    }

    try {
      final response = await http
          .get(Uri.parse('$apiUrl/api/annonces'))
          .timeout(const Duration(seconds: 12));
      if (response.statusCode != 200) {
        throw HttpException(
          'Chargement impossible (HTTP ${response.statusCode}).',
        );
      }
      final items = filterUnexpiredAnnouncements(
        _decodeAnnouncements(jsonDecode(response.body)),
      );
      await prefs.setString('egc_cached_announcements', jsonEncode(items));
      if (!mounted) return;
      setState(() {
        _announcements = items;
        _isDirectCountdownVisible = !_liveActive;
      });
      _startDirectCountdownVisibilityCycle();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || !_carouselController.hasClients) return;
        final page = _carouselController.page?.round() ?? 0;
        if (page >= _carouselSlides.length) {
          _carouselController.jumpToPage(0);
          setState(() => _carouselIndex = 0);
        }
      });
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger les annonces de l’accueil : $error\n$stackTrace',
      );
    }
  }

  Future<void> _pruneExpiredAnnouncements() async {
    final active = filterUnexpiredAnnouncements(_announcements);
    if (active.length == _announcements.length) return;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('egc_cached_announcements', jsonEncode(active));
    if (!mounted) return;
    setState(() {
      _announcements = active;
      if (_carouselIndex >= _carouselSlides.length) _carouselIndex = 0;
    });
    _clampCarouselPage();
  }

  List<Map<String, dynamic>> _decodeAnnouncements(Object? value) {
    if (value is! List) {
      throw const FormatException(
        'La réponse des annonces doit être une liste.',
      );
    }
    return value.map((item) {
      if (item is! Map) {
        throw const FormatException('Une annonce est mal formée.');
      }
      return Map<String, dynamic>.fromEntries(
        item.entries.map(
          (entry) => MapEntry(entry.key.toString(), entry.value),
        ),
      );
    }).toList();
  }

  Future<void> _loadLiveStatus() async {
    final prefs = await SharedPreferences.getInstance();
    final cached = prefs.getString('egc_home_live_status');
    if (cached != null) {
      try {
        final value = jsonDecode(cached);
        if (value is Map && mounted) {
          _setLiveActive(value['actif'] == true);
        }
      } on FormatException catch (error) {
        debugPrint('Le statut du direct en cache est invalide : $error');
      }
    }

    try {
      final response = await http
          .get(Uri.parse('$apiUrl/api/live'))
          .timeout(const Duration(seconds: 12));
      if (response.statusCode != 200) {
        throw HttpException(
          'Statut du direct indisponible (HTTP ${response.statusCode}).',
        );
      }
      final value = jsonDecode(response.body);
      if (value is! Map || value['actif'] is! bool) {
        throw const FormatException('La réponse du direct est invalide.');
      }
      await prefs.setString('egc_home_live_status', jsonEncode(value));
      if (mounted) {
        _setLiveActive(value['actif'] as bool);
        _clampCarouselPage();
      }
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger le direct de l’accueil : $error\n$stackTrace',
      );
    }
  }

  void _openHomeFeature(BuildContext context, String feature) {
    final shell = context.findAncestorStateOfType<_HomeShellState>();
    if (shell != null &&
        !shell._memberSessionActive &&
        feature != 'bible' &&
        feature != 'bible-reader' &&
        feature != 'listening-word') {
      unawaited(shell._openMemberAuth());
      return;
    }
    if (feature == 'bible') {
      shell?.selectTab(1);
    } else if (feature == 'give') {
      shell?.selectTab(2);
    } else if (feature == 'reading-plan') {
      unawaited(_openReadingPlanAndRefresh());
    } else if (feature == 'invitation') {
      unawaited(_openInvitationAndRefresh());
    } else if (feature == 'bible-reader') {
      unawaited(_openBibleReaderAndRefresh());
    } else {
      _openFeature(context, feature);
    }
  }

  Future<void> _openBibleReaderAndRefresh() async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute<void>(builder: (_) => const BibleReaderScreen()),
    );
    if (!mounted) return;
    await _loadBibleChapterStats();
    await _loadDailyBibleReadStatus();
  }

  Future<void> _openInvitationAndRefresh() async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute<void>(builder: (_) => const InvitationScreen()),
    );
    if (mounted) await _loadMonthlyShareStats();
  }

  Future<void> _openReadingPlanAndRefresh() async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute<void>(builder: (_) => const ReadingPlanScreen()),
    );
    if (mounted) await _loadReadingProgress();
  }

  void _openMailbox() {
    Navigator.of(context)
        .push<void>(
          MaterialPageRoute<void>(builder: (_) => const MailboxScreen()),
        )
        .then((_) {
          if (mounted) unawaited(_loadMailboxNotification());
        });
  }

  void _openCarouselSlide(_HomeCarouselSlide slide) {
    if (slide.type == 'mailbox-notification') {
      _openMailbox();
      return;
    }
    if (!_hasMemberAccess && slide.type == 'visitor-welcome') {
      final shell = context.findAncestorStateOfType<_HomeShellState>();
      if (shell != null) unawaited(shell._openMemberAuth());
      return;
    }
    final announcement = slide.announcement;
    if (slide.type == 'announcement' && announcement?['type'] == 'Formation') {
      final formation =
          announcement?['title']?.toString() ??
          announcement?['titre']?.toString();
      Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => FormationsScreen(initialFormation: formation),
        ),
      );
      return;
    }

    final destination = switch (slide.type) {
      'live' => 'live',
      'announcement' => 'announcements',
      'bible-reminder' || 'bible-verse' => 'bible-reader',
      _ => 'reading-plan',
    };
    _openHomeFeature(context, destination);
  }

  double _heroHeight(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    if (size.width <= 360) {
      return (size.height * 0.49).clamp(320, 420).toDouble();
    }
    return (size.height * 0.49).clamp(340, 460).toDouble();
  }

  @override
  Widget build(BuildContext context) {
    final slides = _carouselSlides;
    final featureSettings = _EgcAppSettingsScope.of(context);
    final featuresById = {
      for (final feature in HomeScreen.features) feature.$3: feature,
    };
    final orderedFeatures = featureSettings.featureOrder
        .map((id) => featuresById[id])
        .whereType<(String, IconData, String, String)>()
        .toList();
    final homeBlocks = featureSettings.homeBlockOrder.map((block) {
      return switch (block) {
        'features-first' => SliverToBoxAdapter(
          child: Column(
            children: [
              const SizedBox(height: 18),
              _sectionHeading('Rubriques'),
              _buildFeatureRow(context, orderedFeatures.take(6).toList()),
            ],
          ),
        ),
        'statistics' => SliverToBoxAdapter(child: _buildInsights(context)),
        'features-second' => SliverToBoxAdapter(
          child: _buildFeatureRow(context, orderedFeatures.skip(6).toList()),
        ),
        _ => const SliverToBoxAdapter(child: SizedBox.shrink()),
      };
    }).toList();
    return CustomScrollView(
      physics: const BouncingScrollPhysics(),
      slivers: [
        SliverToBoxAdapter(child: _buildCarousel(slides, _heroHeight(context))),
        if (_hasMemberAccess) ...[
          ...homeBlocks,
          const SliverToBoxAdapter(child: SizedBox(height: 24)),
        ],
      ],
    );
  }

  Widget _sectionHeading(String title, {VoidCallback? onAction}) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
    child: Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: TextStyle(
              color: Theme.of(context).colorScheme.primary,
              fontSize: 14,
              fontWeight: FontWeight.w700,
              letterSpacing: -0.3,
            ),
          ),
        ),
        if (onAction != null)
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(
              foregroundColor: Theme.of(context).colorScheme.primary,
              padding: const EdgeInsets.symmetric(horizontal: 6),
              minimumSize: const Size(40, 32),
            ),
            child: const Text(
              'Événements',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
            ),
          ),
      ],
    ),
  );

  Widget _buildCarousel(List<_HomeCarouselSlide> slides, double height) {
    final safeSlides = slides.isEmpty
        ? const [_HomeCarouselSlide(type: 'reading')]
        : slides;
    return SizedBox(
      height: height,
      child: ClipRRect(
        key: const ValueKey('home-carousel-frame'),
        borderRadius: const BorderRadius.vertical(
          top: Radius.circular(38),
          bottom: Radius.circular(18),
        ),
        child: Stack(
          fit: StackFit.expand,
          children: [
            PageView.builder(
              key: const ValueKey('home-carousel-page-view'),
              controller: _carouselController,
              itemCount: safeSlides.length,
              onPageChanged: (index) => setState(() => _carouselIndex = index),
              itemBuilder: (context, index) =>
                  _buildCarouselSlide(safeSlides[index], height, index),
            ),
            Positioned(
              top: 18,
              left: 16,
              child: Image.asset(
                'assets/images/logoNew-transparent.png',
                width: 92,
                height: 52,
                fit: BoxFit.contain,
                alignment: Alignment.centerLeft,
              ),
            ),
            if (_directAnnouncement != null &&
                _isDirectCountdownVisible &&
                !_liveActive)
              Positioned(
                left: 16,
                right: 16,
                bottom: 14,
                child: DirectCountdownCard(
                  announcement: _directAnnouncement,
                  liveActive: _liveActive,
                ),
              ),
            if (_memberFirstName.isNotEmpty &&
                (_hasMemberAccess || _memberApprovalPending))
              Positioned(
                top: 14,
                right: 16,
                child: IgnorePointer(
                  child: _CarouselWritingText(
                    'Bonjour $_memberFirstName',
                    key: const ValueKey('carousel-member-greeting'),
                    style: const TextStyle(
                      color: egcSoftWhite,
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildCarouselSlide(
    _HomeCarouselSlide slide,
    double height,
    int index,
  ) {
    final announcement = slide.announcement;
    final image = slide.type == 'announcement'
        ? _imageUrl(announcement?['image']) ?? 'assets/images/egc-worship.jpg'
        : slide.type == 'live'
        ? _imageUrl(_directAnnouncement?['image']) ??
              'assets/images/egc-home-hero.jpg'
        : 'assets/images/egc-home-hero.jpg';
    final isCurrent = index == _carouselIndex;
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final carouselColor = _EgcAppSettingsScope.of(context).homeCarouselColor;
    return GestureDetector(
      key: ValueKey('home-carousel-slide-${slide.type}-$index'),
      behavior: HitTestBehavior.opaque,
      onTap: () => _openCarouselSlide(slide),
      child: Stack(
        fit: StackFit.expand,
        children: [
          TweenAnimationBuilder<double>(
            key: ValueKey(
              isCurrent
                  ? 'carousel-image-$index-$_carouselIndex'
                  : 'carousel-image-$index',
            ),
            tween: Tween<double>(
              begin: isCurrent && !reduceMotion ? 1.1 : 1,
              end: isCurrent && !reduceMotion ? 1.025 : 1,
            ),
            duration: const Duration(milliseconds: 760),
            curve: const Cubic(0.2, 0.7, 0.2, 1),
            builder: (context, scale, child) {
              final progress = ((1.1 - scale) / 0.075).clamp(0.0, 1.0);
              return Opacity(
                opacity: isCurrent && !reduceMotion
                    ? 0.72 + progress * 0.28
                    : 1,
                child: FractionalTranslation(
                  translation: Offset(
                    isCurrent && !reduceMotion ? 0.012 * (1 - progress) : 0,
                    0,
                  ),
                  child: Transform.scale(scale: scale, child: child),
                ),
              );
            },
            child: _homeImage(image),
          ),
          if (slide.type == 'offline')
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [Color(0xA33067DB), Color(0xC712429C)],
                ),
              ),
            )
          else ...[
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: slide.type == 'reading'
                      ? Alignment.centerLeft
                      : slide.type == 'live'
                      ? Alignment.topLeft
                      : Alignment.centerLeft,
                  end: slide.type == 'reading'
                      ? Alignment.centerRight
                      : slide.type == 'live'
                      ? Alignment.bottomRight
                      : Alignment.centerRight,
                  colors: slide.type == 'reading'
                      ? [const Color(0xD6071122), const Color(0x3A0F203F)]
                      : slide.type == 'announcement'
                      ? [const Color(0xB8071126), const Color(0x1F0F203F)]
                      : [const Color(0xCC071226), const Color(0x520F203F)],
                ),
              ),
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomCenter,
                  end: Alignment.topCenter,
                  colors: [Color(0xDB050E1C), Color(0x00050E1C)],
                  stops: [0, 0.82],
                ),
              ),
            ),
          ],
          if (slide.type != 'announcement')
            DecoratedBox(
              key: ValueKey('carousel-color-overlay-$index'),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    carouselColor.withValues(alpha: 0.42),
                    carouselColor.withValues(alpha: 0.16),
                  ],
                ),
              ),
            ),
          if (slide.type == 'live')
            Positioned(
              right: 0,
              bottom: 0,
              width: min(height * 0.5, MediaQuery.sizeOf(context).width * 0.48),
              height: height * 0.78,
              child: IgnorePointer(
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: _carouselSpeakerPortrait(_directAnnouncement),
                ),
              ),
            ),
          _animateCarouselCopy(
            active: isCurrent && !reduceMotion,
            key: ValueKey('carousel-copy-$index-$_carouselIndex'),
            child: switch (slide.type) {
              'visitor-welcome' => _buildVisitorWelcomeSlide(),
              'member-pending' => _buildPendingMemberSlide(),
              'reading' => _buildReadingSlide(height),
              'live' => _buildLiveSlide(height),
              'bible-reminder' => _buildBibleReminderSlide(),
              'bible-verse' => _buildBibleVerseSlide(),
              'mailbox-notification' => _buildMailboxNotificationSlide(),
              'offline' => _buildOfflineSlide(),
              _ => _buildAnnouncementSlide(announcement ?? const {}),
            },
          ),
        ],
      ),
    );
  }

  Widget _buildVisitorWelcomeSlide() => Padding(
    padding: const EdgeInsets.fromLTRB(24, 82, 24, 38),
    child: Align(
      alignment: Alignment.centerLeft,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'BIENVENUE',
            style: TextStyle(
              color: Color(0xFFF0D68E),
              fontSize: 12,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: 10),
          const _CarouselWritingText(
            'Bienvenue à l’Église Glorieuse du Christ',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: egcSoftWhite,
              fontSize: 29,
              height: 1.02,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 10),
          const _CarouselWritingText(
            'Les espaces membres s’ouvrent après connexion. Bible et Visiteurs restent accessibles.',
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: Color(0xF0FFFFFF),
              fontSize: 18,
              height: 1.12,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            key: const ValueKey('visitor-carousel-login'),
            onPressed: widget.onSignIn,
            style: FilledButton.styleFrom(
              backgroundColor: egcGold,
              foregroundColor: egcDeepBlue,
            ),
            icon: const Icon(Icons.login),
            label: const Text('Se connecter'),
          ),
        ],
      ),
    ),
  );

  Widget _buildMailboxNotificationSlide() => Padding(
    padding: const EdgeInsets.fromLTRB(24, 76, 24, 38),
    child: Align(
      alignment: Alignment.centerLeft,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.mark_email_unread_outlined,
            color: egcGold,
            size: 32,
          ),
          const SizedBox(height: 12),
          const _CarouselWritingText(
            'Vous avez une réponse de l’administrateur',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: egcSoftWhite,
              fontSize: 28,
              height: 1.05,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            key: const ValueKey('carousel-open-mailbox'),
            onPressed: _openMailbox,
            style: FilledButton.styleFrom(
              backgroundColor: egcGold,
              foregroundColor: egcDeepBlue,
            ),
            icon: const Icon(Icons.mail_outline),
            label: const Text('Ouvrir votre courrier'),
          ),
        ],
      ),
    ),
  );

  Widget _buildPendingMemberSlide() {
    final approvalUnavailable =
        context
            .findAncestorStateOfType<_HomeShellState>()
            ?._approvalCheckUnavailable ??
        false;
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 74, 24, 38),
      child: Align(
        alignment: Alignment.centerLeft,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'INSCRIPTION EN ATTENTE',
              style: TextStyle(
                color: Color(0xFFF0D68E),
                fontSize: 12,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.8,
              ),
            ),
            const SizedBox(height: 10),
            const _CarouselWritingText(
              'Votre demande est en cours de validation.',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: egcSoftWhite,
                fontSize: 27,
                height: 1.02,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 10),
            const _CarouselWritingText(
              'La Bible et Visiteurs restent accessibles; les autres rubriques s’ouvriront après validation.',
              maxLines: 4,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Color(0xF0FFFFFF),
                fontSize: 18,
                height: 1.12,
                fontWeight: FontWeight.w500,
              ),
            ),
            if (approvalUnavailable) ...[
              const SizedBox(height: 8),
              const Text(
                'Connexion Internet nécessaire pour vérifier la validation.',
                style: TextStyle(
                  color: Color(0xFFF0D68E),
                  fontSize: 14,
                  height: 1.35,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _animateCarouselCopy({
    required bool active,
    required Key key,
    required Widget child,
  }) {
    final settings = _EgcAppSettingsScope.of(context);
    final animate = active && settings.carouselTextAnimationEnabled;
    return Positioned.fill(
      child: animate
          ? TweenAnimationBuilder<double>(
              key: key,
              tween: Tween(begin: 0, end: 1),
              duration: Duration(
                milliseconds: (460 / settings.carouselTextAnimationSpeed)
                    .round(),
              ),
              curve: const Cubic(0.2, 0.7, 0.2, 1),
              builder: (context, progress, child) => Opacity(
                opacity: progress,
                child: Transform.translate(
                  offset: Offset(0, 12 * (1 - progress)),
                  child: child,
                ),
              ),
              child: child,
            )
          : child,
    );
  }

  Widget _buildBibleReminderSlide() => Padding(
    padding: const EdgeInsets.fromLTRB(18, 72, 18, 38),
    child: Column(
      mainAxisAlignment: MainAxisAlignment.center,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'RAPPEL DE LA PAROLE',
          style: TextStyle(
            color: Color(0xFFF0D68E),
            fontSize: 16,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.6,
          ),
        ),
        const SizedBox(height: 8),
        const _CarouselWritingText(
          'Ne commence jamais ta journée sans Dieu',
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: egcSoftWhite,
            fontSize: 29,
            height: 1.04,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 8),
        const _CarouselWritingText(
          'Tu n’as pas encore ouvert ta Bible aujourd’hui.',
          maxLines: 3,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: Color(0xE6FFFFFF),
            fontSize: 18,
            height: 1.1,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    ),
  );

  Widget _buildBibleVerseSlide() {
    _loadHomeCarouselVerseWhenNeeded();
    final verse = _homeCarouselVerse;
    final error = _homeCarouselVerseError;
    return Padding(
      key: ValueKey('home-carousel-bible-verse-$_homeCarouselVerseRevision'),
      padding: const EdgeInsets.fromLTRB(18, 72, 18, 38),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            verse?.reference ?? (error == null ? 'VERSET DU JOUR' : 'BIBLE'),
            key: const ValueKey('home-carousel-verse-reference'),
            style: const TextStyle(
              color: Color(0xFFF0D68E),
              fontSize: 16,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.6,
            ),
          ),
          const SizedBox(height: 10),
          _CarouselWritingText(
            verse?.text ?? error ?? 'Chargement d’un verset biblique…',
            key: const ValueKey('home-carousel-verse-text'),
            maxLines: 7,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xF2FFFFFF),
              fontSize: 20,
              fontWeight: FontWeight.w500,
              height: 1.15,
            ),
          ),
          if (verse != null) ...[
            const SizedBox(height: 10),
            Text(
              verse.translation,
              key: const ValueKey('home-carousel-verse-translation'),
              style: const TextStyle(
                color: Color(0xFFF0D68E),
                fontSize: 14,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildOfflineSlide() => Padding(
    padding: const EdgeInsets.fromLTRB(18, 72, 18, 38),
    child: Stack(
      children: [
        Positioned.fill(
          child: _AnimatedOfflinePlane(
            animate: !MediaQuery.disableAnimationsOf(context),
          ),
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _HomeDelayedEntrance(
                duration: const Duration(milliseconds: 520),
                curve: Curves.ease,
                child: const Text(
                  'CONNEXION INTERROMPUE',
                  style: TextStyle(
                    color: Color(0xFFD7EAFF),
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              const _CarouselWritingText(
                'Vous êtes hors ligne',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: egcSoftWhite,
                  fontSize: 31,
                  height: 1.03,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              const _CarouselWritingText(
                'Les lectures et les contenus restent toujours disponibles.',
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: Color(0xF0FFFFFF),
                  fontSize: 19,
                  height: 1.12,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );

  Widget _homeImage(String image) {
    if (image.startsWith('assets/')) {
      return Image.asset(image, fit: BoxFit.cover);
    }
    return CachedNetworkImage(
      imageUrl: image,
      fit: BoxFit.cover,
      placeholder: (_, _) => const ColoredBox(color: Color(0xFF173B70)),
      errorWidget: (_, _, _) =>
          Image.asset('assets/images/egc-worship.jpg', fit: BoxFit.cover),
    );
  }

  String? _imageUrl(Object? raw) {
    return _resolveImageUrl(raw);
  }

  Widget _carouselSpeakerPortrait(Map<String, dynamic>? announcement) {
    final speaker = announcement?['orateur']?.toString() ?? '';
    final portrait = _imageUrl(announcement?['orateurImage']);
    final asset = portrait == null || portrait.startsWith('assets/')
        ? portrait ?? _speakerPortraitAsset(speaker)
        : null;
    if (asset != null) {
      return Image.asset(
        asset,
        key: const ValueKey('carousel-live-speaker-portrait'),
        fit: BoxFit.contain,
        alignment: Alignment.bottomCenter,
      );
    }
    if (portrait == null) return const SizedBox.shrink();
    return CachedNetworkImage(
      key: const ValueKey('carousel-live-speaker-portrait'),
      imageUrl: portrait,
      fit: BoxFit.contain,
      alignment: Alignment.bottomCenter,
      placeholder: (_, _) => const SizedBox.shrink(),
      errorWidget: (_, _, _) => const SizedBox.shrink(),
    );
  }

  Widget _buildReadingSlide(double height) {
    final compact = MediaQuery.sizeOf(context).width <= 400;
    final title = _memberFirstName.isNotEmpty
        ? _completedReadingDays > 0
              ? 'Continue ton plan de lecture'
              : 'Accède à ton plan de lecture'
        : _completedReadingDays > 0
        ? 'Votre progression du plan de lecture'
        : 'Bonjour et bienvenue à\nl’Église Glorieuse du Christ';
    final description = _completedReadingDays == 0
        ? 'Jour actuel $_readingPlanCurrentDay sur $_readingPlanDayCount. Commence le plan de lecture de l’Église.'
        : '$_completedReadingDays jours validés sur $_readingPlanDayCount. Jour actuel : $_readingPlanCurrentDay. Progression : $_readingProgressLabel.';
    return Padding(
      padding: EdgeInsets.fromLTRB(
        26,
        height * (compact ? 0.2 : 0.24),
        26,
        height * 0.12,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'PLAN DE LECTURE',
            style: TextStyle(
              color: Color(0xFFF0D68E),
              fontSize: 13,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: 10),
          _CarouselWritingText(
            title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: egcSoftWhite,
              fontSize: compact ? 27 : 31,
              height: 1.02,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 10),
          _CarouselWritingText(
            description,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: const Color(0xF0FFFFFF),
              fontSize: compact ? 18 : 20,
              height: 1.12,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLiveSlide(double height) => Padding(
    padding: EdgeInsets.fromLTRB(26, height * 0.25, 26, 30),
    child: Align(
      alignment: Alignment.bottomLeft,
      child: SizedBox(
        width: MediaQuery.sizeOf(context).width * 0.62,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              key: const ValueKey('home-live-status-badge'),
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
              decoration: BoxDecoration(
                color: const Color(0xE6B4232D),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DecoratedBox(
                    key: ValueKey('home-live-status-dot'),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(color: Colors.white54, blurRadius: 7),
                      ],
                    ),
                    child: SizedBox(width: 9, height: 9),
                  ),
                  SizedBox(width: 7),
                  Text(
                    'DIRECT EN COURS',
                    style: TextStyle(
                      color: egcSoftWhite,
                      fontSize: 12,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 0.7,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            _CarouselWritingText(
              'Rejoignez le direct de l’Église',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: egcSoftWhite,
                fontSize: MediaQuery.sizeOf(context).width <= 400 ? 25 : 30,
                height: 1.02,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 8),
            const _CarouselWritingText(
              'Le culte est en cours. Retrouvez-nous en ligne maintenant.',
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Color(0xE0FFFFFF),
                fontSize: 16,
                height: 1.12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _buildAnnouncementSlide(Map<String, dynamic> announcement) {
    final isFormation = announcement['type'] == 'Formation';
    final title =
        announcement['title']?.toString() ??
        announcement['titre']?.toString() ??
        'Événement EGC';
    final description = announcement['contenu']?.toString().trim() ?? '';
    final meta =
        [
              announcement['dateEvent'] ??
                  announcement['date'] ??
                  announcement['freq'],
              announcement['lieu'],
            ]
            .where((value) => value != null && value.toString().isNotEmpty)
            .join(' · ');
    final speaker = announcement['orateur']?.toString().trim() ?? '';
    final speakerImage = _resolveImageUrl(announcement['orateurImage']);
    final speakerAsset = speakerImage?.startsWith('assets/') == true
        ? speakerImage
        : speakerImage == null
        ? _speakerPortraitAsset(speaker)
        : null;
    final speakerNetworkImage =
        speakerImage != null && !speakerImage.startsWith('assets/')
        ? speakerImage
        : null;
    final hasSpeakerPortrait =
        speakerAsset != null || speakerNetworkImage != null;
    return Stack(
      fit: StackFit.expand,
      children: [
        if (speakerNetworkImage != null)
          Positioned(
            key: const ValueKey('carousel-speaker-portrait'),
            right: 4,
            bottom: -6,
            child: SizedBox(
              width: 132,
              height: 174,
              child: CachedNetworkImage(
                imageUrl: speakerNetworkImage,
                fit: BoxFit.contain,
                alignment: Alignment.bottomCenter,
                errorWidget: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
          ),
        if (speakerAsset != null)
          Positioned(
            key: const ValueKey('carousel-speaker-portrait'),
            right: 4,
            bottom: -6,
            child: SizedBox(
              width: 132,
              height: 174,
              child: Image.asset(
                speakerAsset,
                fit: BoxFit.contain,
                alignment: Alignment.bottomCenter,
              ),
            ),
          ),
        Align(
          alignment: Alignment.bottomLeft,
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              26,
              72,
              hasSpeakerPortrait ? 132 : 26,
              38,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isFormation
                      ? 'FORMATION EN COURS · INSCRIPTIONS OUVERTES'
                      : 'ACTUALITÉ DE L’ÉGLISE',
                  style: const TextStyle(
                    color: Color(0xFFF0D68E),
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                  ),
                ),
                const SizedBox(height: 10),
                _CarouselWritingText(
                  title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: egcSoftWhite,
                    fontSize: 30,
                    height: 1.02,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (description.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  _CarouselWritingText(
                    description,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xF0FFFFFF),
                      fontSize: 18,
                      height: 1.12,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
                if (meta.isNotEmpty || speaker.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  _CarouselWritingText(
                    [
                      if (speaker.isNotEmpty) speaker,
                      if (meta.isNotEmpty) meta,
                    ].join(' · '),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xFFF0D68E),
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildFeatureRow(
    BuildContext context,
    List<(String, IconData, String, String)> features,
  ) {
    final settings = _EgcAppSettingsScope.of(context);
    final scale = settings.sectionScale;
    return SizedBox(
      height: 148 * scale,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(7, 6, 12, 10),
        scrollDirection: Axis.horizontal,
        itemCount: features.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (context, index) {
          final feature = features[index];
          final showImage = settings.showsFeatureImage(feature.$3);
          final featureColor = settings.featureColor(feature.$3);
          return SizedBox(
            key: ValueKey('home-feature-${feature.$3}'),
            width: 132 * scale,
            child: Material(
              color: featureColor,
              borderRadius: BorderRadius.circular(18),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () => _openHomeFeature(context, feature.$3),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (showImage) ...[
                      Image.asset(
                        'assets/images/${feature.$4}',
                        fit: BoxFit.cover,
                      ),
                      const DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.bottomCenter,
                            end: Alignment.topCenter,
                            colors: [Color(0xE0071226), Color(0x14071226)],
                          ),
                        ),
                      ),
                    ] else ...[
                      Center(
                        child: Icon(
                          feature.$2,
                          size: 38 * scale,
                          color: _contrastingForeground(featureColor)
                              .withValues(alpha: 0.72),
                        ),
                      ),
                      DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.bottomCenter,
                            end: Alignment.topCenter,
                            colors: [
                              _contrastingForeground(featureColor)
                                  .withValues(alpha: 0.32),
                              Colors.transparent,
                            ],
                          ),
                        ),
                      ),
                    ],
                    Align(
                      alignment: Alignment.bottomCenter,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(8, 6, 8, 10),
                        child: _CarouselWritingText(
                          feature.$1,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            color: egcSoftWhite,
                            fontSize: 18,
                            height: 1.1,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildInsights(BuildContext context) {
    final announcements = _announcements.take(2).toList();
    final settings = _EgcAppSettingsScope.of(context);
    final statisticsScale = settings.statisticsScale;
    final statisticCards = <String, Widget>{
      'reading-plan': _statCard(
        key: const ValueKey('home-reading-plan-stat'),
        kicker: 'PLAN DE LECTURE',
        value: _readingProgressLoaded
            ? '$_completedReadingDays / $_readingPlanDayCount jours'
            : 'Chargement…',
        caption: _readingProgressLoaded
            ? 'Jour actuel $_readingPlanCurrentDay · $_readingProgressLabel'
            : 'Progression en cours de chargement',
        progress: _readingProgressLoaded ? _readingProgress / 100 : 0,
        onTap: () => _openHomeFeature(context, 'reading-plan'),
      ),
      'app-shares': _statCard(
        key: const ValueKey('home-app-shares-stat'),
        kicker: 'PARTAGE DE L’APPLICATION',
        value: !_monthlyShareStatsLoaded
            ? 'Chargement…'
            : _monthlyShareStatsUnavailable
            ? '—'
            : '$_monthlyShareCount',
        caption: !_monthlyShareStatsLoaded
            ? 'Progression en cours de chargement'
            : _monthlyShareStatsUnavailable
            ? 'Statistiques indisponibles'
            : 'partages confirmés ce mois-ci',
        onTap: () => _openHomeFeature(context, 'invitation'),
        largeValue: true,
      ),
      'bible-reading': _statCard(
        key: const ValueKey('home-bible-reading-stat'),
        kicker: 'LECTURE DE LA BIBLE',
        value: !_bibleChapterStatsLoaded
            ? 'Chargement…'
            : _bibleChapterStatsUnavailable
            ? '—'
            : '$_completedBibleChapterCount',
        caption: !_bibleChapterStatsLoaded
            ? 'Progression en cours de chargement'
            : _bibleChapterStatsUnavailable
            ? 'Statistiques indisponibles'
            : 'chapitres bibliques lus',
        onTap: () => _openHomeFeature(context, 'bible'),
        largeValue: true,
      ),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 5),
        _sectionHeading(
          'Église et statistiques',
          onAction: () => _openHomeFeature(context, 'announcements'),
        ),
        const SizedBox(height: 4),
        SizedBox(
          height: 160 * statisticsScale,
          child: ListView(
            key: const ValueKey('home-insights-carousel'),
            padding: const EdgeInsets.fromLTRB(7, 6, 12, 6),
            scrollDirection: Axis.horizontal,
            children: [
              if (announcements.isEmpty)
                _emptyAnnouncementCard(
                  onTap: () => _openHomeFeature(context, 'announcements'),
                )
              else
                for (final announcement in announcements)
                  _announcementInsightCard(
                    announcement,
                    onTap: () => _openHomeFeature(context, 'announcements'),
                  ),
              for (final id in settings.statisticOrder) statisticCards[id]!,
            ],
          ),
        ),
        const SizedBox(height: 17),
      ],
    );
  }

  Widget _emptyAnnouncementCard({required VoidCallback onTap}) => _insightCard(
    onTap: onTap,
    decoration: const BoxDecoration(
      gradient: LinearGradient(colors: [Color(0xFF1D4B83), Color(0xFF102A50)]),
    ),
    child: Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          _CarouselWritingText(
            'Aucune annonce disponible',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: egcSoftWhite,
              fontSize: 16,
              height: 1.05,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 8),
          _CarouselWritingText(
            'Consultez les événements de l’Église.',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xCCFFFFFF),
              fontSize: 13,
              height: 1.05,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    ),
  );

  Widget _announcementInsightCard(
    Map<String, dynamic> announcement, {
    required VoidCallback onTap,
  }) {
    final image = _imageUrl(announcement['image']);
    final title =
        announcement['title']?.toString() ??
        announcement['titre']?.toString() ??
        'Événement de l’Église';
    final meta =
        [
              announcement['dateEvent'] ??
                  announcement['date'] ??
                  announcement['freq'],
              announcement['lieu'],
            ]
            .where((value) => value != null && value.toString().isNotEmpty)
            .join(' · ');
    final speaker = announcement['orateur']?.toString() ?? '';
    final speakerImage = _imageUrl(announcement['orateurImage']);
    final speakerAsset = speakerImage?.startsWith('assets/') == true
        ? speakerImage
        : speakerImage == null
        ? _speakerPortraitAsset(speaker)
        : null;
    final speakerNetworkImage =
        speakerImage != null && !speakerImage.startsWith('assets/')
        ? speakerImage
        : null;
    return _insightCard(
      onTap: onTap,
      image: image,
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (speakerNetworkImage != null)
            Positioned(
              right: 3,
              bottom: 0,
              child: SizedBox(
                width: 88,
                height: 124,
                child: CachedNetworkImage(
                  imageUrl: speakerNetworkImage,
                  fit: BoxFit.contain,
                  alignment: Alignment.bottomCenter,
                  errorWidget: (_, _, _) => const SizedBox.shrink(),
                ),
              ),
            ),
          if (speakerAsset != null)
            Positioned(
              right: 3,
              bottom: 0,
              child: SizedBox(
                width: 88,
                height: 124,
                child: Image.asset(
                  speakerAsset,
                  fit: BoxFit.contain,
                  alignment: Alignment.bottomCenter,
                ),
              ),
            ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: SizedBox(
              width: 166,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    (announcement['type']?.toString() ?? 'ANNONCE EGC')
                        .toUpperCase(),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xFFE9C96F),
                      fontSize: 9,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.4,
                    ),
                  ),
                  const SizedBox(height: 6),
                  _CarouselWritingText(
                    title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: egcSoftWhite,
                      fontSize: 18,
                      height: 1.1,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (meta.isNotEmpty) ...[
                    const SizedBox(height: 5),
                    _CarouselWritingText(
                      meta,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xD1FFFFFF),
                        fontSize: 14,
                        height: 1.1,
                      ),
                    ),
                  ],
                  if (speaker.isNotEmpty)
                    _CarouselWritingText(
                      'Orateur · $speaker',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: egcSoftWhite,
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _statCard({
    Key? key,
    required String kicker,
    required String value,
    required String caption,
    required VoidCallback onTap,
    double? progress,
    bool largeValue = false,
  }) {
    final settings = _EgcAppSettingsScope.of(context);
    final background = settings.statisticsBackgroundColor;
    final foreground = _contrastingForeground(background);
    final secondary = settings.secondaryColor;
    final accent =
        (secondary.computeLuminance() - background.computeLuminance()).abs() >
            0.35
        ? secondary
        : foreground;
    final scale = settings.statisticsScale;
    return _insightCard(
      key: key,
      onTap: onTap,
      width: 260 * scale,
      height: 146 * scale,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [background, Color.lerp(background, foreground, 0.2)!],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Padding(
        padding: EdgeInsets.all(13 * scale),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            _CarouselWritingText(
              kicker,
              style: TextStyle(
                color: accent,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
            _CarouselWritingText(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: foreground,
                fontSize: (largeValue ? 26 : 19) * scale,
                height: 1.05,
                fontWeight: FontWeight.w600,
              ),
            ),
            if (progress != null)
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  value: progress,
                  minHeight: 6,
                  backgroundColor: foreground.withValues(alpha: 0.2),
                  color: accent,
                ),
              ),
            _CarouselWritingText(
              caption,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: foreground.withValues(alpha: 0.8),
                fontSize: 14 * scale,
                height: 1.12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _insightCard({
    Key? key,
    required VoidCallback onTap,
    required Widget child,
    String? image,
    Decoration? decoration,
    double width = 260,
    double height = 146,
  }) => Container(
    key: key,
    width: width,
    height: height,
    margin: const EdgeInsets.only(right: 10),
    child: Material(
      color: const Color(0xFF173B70),
      borderRadius: BorderRadius.circular(18),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (image != null) _homeImage(image),
            if (decoration != null) DecoratedBox(decoration: decoration),
            if (image != null)
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.centerLeft,
                    end: Alignment.centerRight,
                    colors: [
                      Color(0xEB071226),
                      Color(0x94071226),
                      Color(0x29071226),
                    ],
                    stops: [0, 0.58, 1],
                  ),
                ),
              ),
            child,
          ],
        ),
      ),
    ),
  );
}

class _AnimatedOfflinePlane extends StatefulWidget {
  const _AnimatedOfflinePlane({required this.animate});

  final bool animate;

  @override
  State<_AnimatedOfflinePlane> createState() => _AnimatedOfflinePlaneState();
}

class _AnimatedOfflinePlaneState extends State<_AnimatedOfflinePlane>
    with SingleTickerProviderStateMixin {
  late final AnimationController controller;
  Timer? startTimer;

  @override
  void initState() {
    super.initState();
    controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 7200),
    );
    if (widget.animate) _startAfterDelay();
  }

  void _startAfterDelay() {
    startTimer?.cancel();
    startTimer = Timer(const Duration(milliseconds: 350), () {
      if (mounted && widget.animate) controller.repeat();
    });
  }

  @override
  void didUpdateWidget(covariant _AnimatedOfflinePlane oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.animate && !controller.isAnimating) {
      _startAfterDelay();
    } else if (!widget.animate) {
      startTimer?.cancel();
      controller.stop();
    }
  }

  @override
  void dispose() {
    startTimer?.cancel();
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: controller,
    builder: (context, _) => LayoutBuilder(
      builder: (context, constraints) {
        final progress = widget.animate
            ? const Cubic(0.35, 0.05, 0.55, 1).transform(controller.value)
            : 0.5;
        final x = constraints.maxWidth * (1.2 - 1.6 * progress);
        final y = -5 + 22 * progress;
        final scale = 0.74 + 0.38 * progress;
        final rotationY = (-36 + 70 * progress) * pi / 180;
        final opacity = progress < 0.1
            ? progress / 0.1
            : progress > 0.85
            ? (1 - progress) / 0.15
            : 1.0;
        return Opacity(
          opacity: opacity.clamp(0.0, 1.0),
          child: Transform(
            alignment: Alignment.center,
            transform: Matrix4.identity()
              ..setEntry(3, 2, 1 / 700)
              ..translateByDouble(x, y, -20 + 75 * progress, 1)
              ..rotateY(rotationY)
              ..rotateZ(-pi / 2)
              ..scaleByDouble(scale, scale, scale, 1),
            child: const Align(
              alignment: Alignment.topLeft,
              child: Icon(
                Icons.flight,
                color: Color(0xE6FFFFFF),
                size: 52,
                shadows: [Shadow(color: Color(0x7303194D), blurRadius: 10)],
              ),
            ),
          ),
        );
      },
    ),
  );
}

class _PulsingLiveDot extends StatefulWidget {
  const _PulsingLiveDot();

  @override
  State<_PulsingLiveDot> createState() => _PulsingLiveDotState();
}

class _PulsingLiveDotState extends State<_PulsingLiveDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController controller;
  bool _reduceMotion = false;

  @override
  void initState() {
    super.initState();
    controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 750),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    if (reduceMotion == _reduceMotion &&
        controller.isAnimating == !reduceMotion) {
      return;
    }
    _reduceMotion = reduceMotion;
    if (reduceMotion) {
      controller
        ..stop()
        ..value = 0;
    } else {
      controller.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: controller,
    builder: (context, _) {
      final t = Curves.easeInOut.transform(controller.value);
      return Container(
        width: 9,
        height: 9,
        decoration: BoxDecoration(
          color: const Color(0xFFFA5260),
          shape: BoxShape.circle,
          boxShadow: [
            BoxShadow(
              color: Color.lerp(
                const Color(0x2BFA5260),
                const Color(0x14FA5260),
                t,
              )!,
              blurRadius: 0,
              spreadRadius: 4 + 3 * t,
            ),
            BoxShadow(
              color: Color.lerp(
                const Color(0xB8FA5260),
                const Color(0xE6FA5260),
                t,
              )!,
              blurRadius: 14 + 4 * t,
            ),
          ],
        ),
      );
    },
  );
}

class _HomeDelayedEntrance extends StatelessWidget {
  const _HomeDelayedEntrance({
    required this.child,
    required this.duration,
    this.curve = Curves.ease,
  });

  final Widget child;
  final Duration duration;
  final Curve curve;

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.disableAnimationsOf(context)) return child;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: duration,
      curve: Curves.linear,
      builder: (context, progress, _) {
        final value = curve.transform(progress);
        return Opacity(
          opacity: value,
          child: Transform.translate(
            offset: Offset(0, 12 * (1 - value)),
            child: child,
          ),
        );
      },
    );
  }
}

class AnnouncementsScreen extends StatefulWidget {
  const AnnouncementsScreen({super.key, this.loadEvents});

  final Future<List<Map<String, dynamic>>> Function()? loadEvents;

  @override
  State<AnnouncementsScreen> createState() => _AnnouncementsScreenState();
}

class _AnnouncementsScreenState extends State<AnnouncementsScreen>
    with WidgetsBindingObserver {
  static const _categories = <(String, String, IconData)>[
    ('tous', 'Tous', Icons.grid_view_rounded),
    ('Culte', 'Culte', Icons.church_outlined),
    ('Formation', 'Formation', Icons.school_outlined),
    ('Séminaire', 'Séminaire', Icons.event_note_outlined),
    ('Prière', 'Prière', Icons.favorite_border),
    ('Spéciaux', 'Spéciaux', Icons.category_outlined),
    ('Retraite', 'Retraite', Icons.event_outlined),
  ];

  Future<List<Map<String, dynamic>>>? future;
  final search = TextEditingController();
  final _eventsScrollController = ScrollController();
  final _upcomingSectionKey = GlobalKey();
  String category = 'tous';
  Timer? _expirationRefreshTimer;
  Timer? _contentRefreshTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _expirationRefreshTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) => unawaited(_pruneExpiredAnnouncements()),
    );
    _contentRefreshTimer = Timer.periodic(
      const Duration(minutes: 5),
      (_) => _refreshEvents(),
    );
    future = _loadEvents();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_pruneExpiredAnnouncements());
      _refreshEvents();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _expirationRefreshTimer?.cancel();
    _contentRefreshTimer?.cancel();
    search.dispose();
    _eventsScrollController.dispose();
    super.dispose();
  }

  Future<List<Map<String, dynamic>>> _load() async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final response = await http
          .get(Uri.parse('$apiUrl/api/annonces'))
          .timeout(const Duration(seconds: 12));
      if (response.statusCode != 200) {
        throw Exception('Chargement impossible (HTTP ${response.statusCode}).');
      }
      final decoded = (jsonDecode(response.body) as List)
          .cast<Map<String, dynamic>>();
      final items = filterUnexpiredAnnouncements(decoded);
      await prefs.setString('egc_cached_announcements', jsonEncode(items));
      return items;
    } catch (error) {
      final cached = prefs.getString('egc_cached_announcements');
      if (cached != null) {
        final decoded = (jsonDecode(cached) as List)
            .cast<Map<String, dynamic>>();
        final items = filterUnexpiredAnnouncements(decoded);
        if (items.length != decoded.length) {
          await prefs.setString('egc_cached_announcements', jsonEncode(items));
        }
        return items;
      }
      rethrow;
    }
  }

  Future<void> _pruneExpiredAnnouncements() async {
    final prefs = await SharedPreferences.getInstance();
    final cached = prefs.getString('egc_cached_announcements');
    if (cached == null) {
      if (mounted) setState(() {});
      return;
    }
    try {
      final decoded = (jsonDecode(cached) as List).cast<Map<String, dynamic>>();
      final active = filterUnexpiredAnnouncements(decoded);
      if (active.length != decoded.length) {
        await prefs.setString('egc_cached_announcements', jsonEncode(active));
      }
      if (mounted) setState(() {});
    } on FormatException catch (error) {
      debugPrint('Le cache des annonces est invalide : $error');
    }
  }

  Future<List<Map<String, dynamic>>> _loadEvents() =>
      widget.loadEvents?.call() ?? _load();

  void _refreshEvents() {
    if (!mounted) return;
    final events = _loadEvents();
    setState(() {
      future = events;
    });
  }

  void _showDetails(Map<String, dynamic> item) {
    final title =
        item['title']?.toString() ?? item['titre']?.toString() ?? 'Événement';
    final category =
        item['cat']?.toString() ?? item['type']?.toString() ?? 'Événement';
    final speaker = item['orateur']?.toString() ?? '';
    final speakerImage =
        _resolveImageUrl(item['orateurImage']) ??
        _speakerPortraitAsset(speaker);
    final speakerIsTransparent = _resolveImageUrl(item['orateurImage']) == null;
    final image = _eventImageUrl(item['image'] ?? item['img']);
    showDialog<void>(
      context: context,
      barrierColor: const Color(0xA6081122),
      builder: (context) {
        final colors = Theme.of(context).colorScheme;
        final width = min(MediaQuery.sizeOf(context).width - 40, 480.0);
        final height = min(MediaQuery.sizeOf(context).height * 0.92, 720.0);
        return Dialog(
          insetPadding: const EdgeInsets.all(20),
          backgroundColor: Theme.of(context).colorScheme.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(26),
          ),
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: 480, maxHeight: height),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    height: 230,
                    child: ClipRRect(
                      borderRadius: const BorderRadius.vertical(
                        top: Radius.circular(26),
                      ),
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          _eventImage(
                            image,
                            fit: BoxFit.cover,
                            alignment: const Alignment(0, -0.36),
                          ),
                          const DecoratedBox(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.bottomCenter,
                                end: Alignment.topCenter,
                                colors: [Color(0x8A090F28), Colors.transparent],
                                stops: [0, 0.65],
                              ),
                            ),
                          ),
                          if (speakerImage != null)
                            _eventSpeakerPortrait(
                              image: speakerImage,
                              transparent: speakerIsTransparent,
                              width: width * 0.56,
                              height: 230 * (speakerIsTransparent ? 1.08 : 1),
                              right: width * 0.08,
                              perspective: 800,
                              rotateY: -6,
                              translateZ: 24,
                              fadeStart: 0.26,
                            ),
                          Positioned(
                            left: 16,
                            bottom: 14,
                            child: _eventPill(category, modal: true),
                          ),
                          Positioned(
                            right: 12,
                            top: 12,
                            child: IconButton(
                              onPressed: () => Navigator.pop(context),
                              style: IconButton.styleFrom(
                                backgroundColor: const Color(0x70202242),
                                foregroundColor: egcSoftWhite,
                                side: const BorderSide(
                                  color: Color(0x5CFFFFFF),
                                ),
                              ),
                              icon: const Icon(Icons.close, size: 18),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: TextStyle(
                            color: colors.onSurface,
                            fontSize: 23,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          (item['contenu'] ?? item['description'] ?? '')
                              .toString(),
                          style: TextStyle(
                            color: colors.onSurfaceVariant,
                            fontSize: 13,
                            height: 1.5,
                          ),
                        ),
                        const SizedBox(height: 16),
                        if (speaker.isNotEmpty)
                          Container(
                            width: double.infinity,
                            margin: const EdgeInsets.only(bottom: 12),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: colors.surfaceContainerHigh,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              children: [
                                _speakerAvatar(
                                  name: speaker,
                                  image: item['orateurImage'],
                                  radius: 28,
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'ORATEUR',
                                        style: TextStyle(
                                          color: colors.primary,
                                          fontSize: 10,
                                          letterSpacing: 0.8,
                                        ),
                                      ),
                                      Text(
                                        speaker,
                                        style: TextStyle(
                                          color: colors.onSurface,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: _eventInfo(
                                context,
                                'Date',
                                item['date'] ??
                                    item['dateEvent'] ??
                                    'À confirmer',
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: _eventInfo(
                                context,
                                'Lieu',
                                item['lieu'] ?? 'À confirmer',
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        _eventInfo(
                          context,
                          'Fréquence',
                          item['heure'] ?? item['freq'] ?? 'À confirmer',
                          gold: true,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Événements')),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('Impossible de charger les événements'),
                  TextButton(
                    onPressed: () => setState(() => future = _load()),
                    child: const Text('Réessayer'),
                  ),
                ],
              ),
            );
          }
          final all = filterUnexpiredAnnouncements(snapshot.data ?? []);
          final term = search.text.trim().toLowerCase();
          final items = all.where((event) {
            final eventCategory =
                event['cat']?.toString() ??
                event['type']?.toString() ??
                'Événement';
            final matchesCategory =
                category == 'tous' || eventCategory == category;
            final text = [
              event['title'],
              event['titre'],
              event['cat'],
              event['type'],
              event['contenu'] ?? event['description'],
              event['lieu'],
              event['orateur'],
            ].whereType<String>().join(' ').toLowerCase();
            return matchesCategory && (term.isEmpty || text.contains(term));
          }).toList();
          final featured = items.isEmpty ? null : items.first;
          final cardWidth = max(
            210.0,
            (MediaQuery.sizeOf(context).width - 32) * 0.68,
          );

          Widget heading(
            String kicker,
            String title, {
            String? action,
            int? count,
            VoidCallback? onAction,
          }) => Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        kicker,
                        style: TextStyle(
                          color: colors.onSurfaceVariant,
                          fontSize: 9,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.2,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        title,
                        style: TextStyle(
                          color: colors.onSurface,
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.5,
                        ),
                      ),
                    ],
                  ),
                ),
                if (action != null)
                  InkWell(
                    onTap: onAction,
                    child: Padding(
                      padding: const EdgeInsets.only(left: 8, top: 8),
                      child: Text(
                        action,
                        style: TextStyle(
                          color: colors.primary,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                if (count != null)
                  Container(
                    width: 28,
                    height: 28,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: colors.primaryContainer,
                    ),
                    child: Text(
                      '$count',
                      style: TextStyle(
                        color: colors.onPrimaryContainer,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
              ],
            ),
          );

          Widget eventCard(Map<String, dynamic> item) {
            final title =
                item['title']?.toString() ??
                item['titre']?.toString() ??
                'Événement';
            final eventCategory =
                item['cat']?.toString() ??
                item['type']?.toString() ??
                'Événement';
            final speaker = item['orateur']?.toString() ?? '';
            final poster = _eventImageUrl(
              item['orateurImage'] ?? item['image'] ?? item['img'],
            );
            final speakerPortrait =
                _resolveImageUrl(item['orateurImage']) ??
                _speakerPortraitAsset(speaker);
            final description = (item['contenu'] ?? item['description'] ?? '')
                .toString();
            return SizedBox(
              width: cardWidth,
              child: Material(
                color: colors.surface,
                clipBehavior: Clip.antiAlias,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(20),
                  side: BorderSide(color: colors.outlineVariant),
                ),
                child: InkWell(
                  onTap: () => _showDetails(item),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SizedBox(
                        height: 142,
                        width: double.infinity,
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            _eventImage(poster, fit: BoxFit.cover),
                            Positioned(
                              top: 10,
                              left: 10,
                              child: _eventPill(eventCategory),
                            ),
                          ],
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(13, 12, 13, 14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Wrap(
                              spacing: 8,
                              runSpacing: 4,
                              children: [
                                Text(
                                  (item['date'] ??
                                          item['dateEvent'] ??
                                          'Date à confirmer')
                                      .toString(),
                                  style: TextStyle(
                                    color: colors.onSurfaceVariant,
                                    fontSize: 9,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                if ((item['lieu'] ?? '').toString().isNotEmpty)
                                  Text(
                                    '· ${item['lieu']}',
                                    style: TextStyle(
                                      color: colors.onSurfaceVariant,
                                      fontSize: 9,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 7),
                            _CarouselWritingText(
                              title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: colors.onSurface,
                                fontSize: 24,
                                height: 1.1,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 5),
                            _CarouselWritingText(
                              description,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: colors.onSurfaceVariant,
                                fontSize: 18,
                                height: 1.12,
                              ),
                            ),
                            if (speaker.isNotEmpty) ...[
                              const SizedBox(height: 9),
                              Row(
                                children: [
                                  if (speakerPortrait != null)
                                    SizedBox(
                                      width: 27,
                                      height: 27,
                                      child: ClipOval(
                                        child: _eventImage(
                                          speakerPortrait,
                                          fit: BoxFit.cover,
                                          alignment: const Alignment(0, -0.5),
                                        ),
                                      ),
                                    )
                                  else
                                    _speakerAvatar(name: speaker, radius: 13.5),
                                  const SizedBox(width: 7),
                                  Expanded(
                                    child: _CarouselWritingText(
                                      'Orateur · $speaker',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        color: colors.primary,
                                        fontSize: 17,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }

          Widget featuredCard(Map<String, dynamic> item) {
            final title =
                item['title']?.toString() ??
                item['titre']?.toString() ??
                'Événement';
            final eventCategory =
                item['cat']?.toString() ??
                item['type']?.toString() ??
                'Événement';
            final speaker = item['orateur']?.toString() ?? '';
            final hasCustomSpeakerImage =
                _resolveImageUrl(item['orateurImage']) != null;
            final speakerPortrait =
                _resolveImageUrl(item['orateurImage']) ??
                _speakerPortraitAsset(speaker);
            final background = _eventImageUrl(item['image'] ?? item['img']);
            return SizedBox(
              height: 174,
              width: double.infinity,
              child: Material(
                color: const Color(0xFF3935C9),
                borderRadius: BorderRadius.circular(23),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: () => _showDetails(item),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      _eventImage(
                        background,
                        fit: BoxFit.cover,
                        alignment: const Alignment(0, -0.36),
                      ),
                      const DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.centerLeft,
                            end: Alignment.centerRight,
                            colors: [
                              Color(0xE0071122),
                              Color(0xAD0C152B),
                              Color(0x1F0E112D),
                            ],
                            stops: [0, 0.42, 1],
                          ),
                        ),
                      ),
                      Positioned(
                        right: -40,
                        bottom: -105,
                        width: 250,
                        height: 180,
                        child: ImageFiltered(
                          imageFilter: ImageFilter.blur(sigmaX: 28, sigmaY: 28),
                          child: const DecoratedBox(
                            decoration: BoxDecoration(
                              color: Color(0x1FFFFFFF),
                              shape: BoxShape.circle,
                            ),
                          ),
                        ),
                      ),
                      if (speakerPortrait != null)
                        _eventSpeakerPortrait(
                          image: speakerPortrait,
                          transparent: !hasCustomSpeakerImage,
                          width:
                              (MediaQuery.sizeOf(context).width - 32) *
                              (hasCustomSpeakerImage ? 0.42 : 0.45),
                          height: 174 * (hasCustomSpeakerImage ? 1 : 1.08),
                          right: 0,
                          perspective: 800,
                          rotateY: -7,
                          translateZ: 24,
                          fadeStart: 0.25,
                        ),
                      Positioned(
                        left: 16,
                        top: 0,
                        bottom: 0,
                        width: (MediaQuery.sizeOf(context).width - 32) * 0.67,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              _eventPill(eventCategory),
                              const SizedBox(height: 9),
                              Text(
                                title,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: egcSoftWhite,
                                  fontSize: 20,
                                  height: 1.12,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                [
                                  item['date'] ??
                                      item['dateEvent'] ??
                                      'Date à confirmer',
                                  if ((item['lieu'] ?? '')
                                      .toString()
                                      .isNotEmpty)
                                    item['lieu'],
                                ].join(' · '),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Color(0xD1FFFFFF),
                                  fontSize: 10,
                                ),
                              ),
                              const SizedBox(height: 12),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 7,
                                ),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(99),
                                  color: Colors.white,
                                  boxShadow: const [
                                    BoxShadow(
                                      color: Color(0x287439DC),
                                      blurRadius: 14,
                                    ),
                                  ],
                                ),
                                child: const Text(
                                  'Découvrir l’événement  →',
                                  style: TextStyle(
                                    color: Color(0xFF423BD1),
                                    fontSize: 9,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }

          return RefreshIndicator(
            onRefresh: () async => setState(() => future = _loadEvents()),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 18, 16, 24),
              children: [
                Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: const Color(0xFF173B70),
                        border: Border.all(color: const Color(0x6BC9A84C)),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(4),
                        child: Image.asset(
                          'assets/images/logoNew-transparent.png',
                          fit: BoxFit.contain,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'ÉVÉNEMENTS',
                          style: TextStyle(
                            color: colors.onSurfaceVariant,
                            fontSize: 9,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 1.2,
                          ),
                        ),
                        SizedBox(height: 3),
                        Text(
                          'Église Glorieuse du Christ',
                          style: TextStyle(
                            color: colors.onSurface,
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 22),
                Text(
                  'Découvrez nos événements',
                  style: TextStyle(
                    color: colors.onSurface,
                    fontSize: 28,
                    height: 1.08,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -1,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  'Retrouvez les rendez-vous et les temps forts de l’Église.',
                  style: TextStyle(
                    color: colors.onSurfaceVariant,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: search,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    prefixIcon: Icon(
                      Icons.search,
                      color: colors.onSurfaceVariant,
                    ),
                    hintText: 'Rechercher un événement',
                    contentPadding: EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
                if (featured != null) ...[
                  const SizedBox(height: 24),
                  heading(
                    'À DÉCOUVRIR',
                    'Événement à la une',
                    action: 'Tout voir',
                    onAction: () {
                      final sectionContext = _upcomingSectionKey.currentContext;
                      if (sectionContext != null) {
                        Scrollable.ensureVisible(
                          sectionContext,
                          duration: const Duration(milliseconds: 350),
                          curve: Curves.easeOut,
                        );
                      }
                    },
                  ),
                  featuredCard(featured),
                ],
                const SizedBox(height: 24),
                heading('PARCOURIR', 'Catégories', action: 'Toutes'),
                SizedBox(
                  height: 42,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: _categories.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (context, index) {
                      final item = _categories[index];
                      final selected = category == item.$1;
                      return InkWell(
                        key: ValueKey('announcements-category-${item.$1}'),
                        onTap: () => setState(() => category = item.$1),
                        borderRadius: BorderRadius.circular(99),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 160),
                          constraints: const BoxConstraints(minHeight: 36),
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          decoration: BoxDecoration(
                            border: Border.all(
                              color: selected
                                  ? colors.primary
                                  : colors.outlineVariant,
                            ),
                            borderRadius: BorderRadius.circular(99),
                            color: selected ? colors.primary : colors.surface,
                            boxShadow: selected
                                ? const [
                                    BoxShadow(
                                      color: Color(0x335146E5),
                                      blurRadius: 14,
                                      offset: Offset(0, 6),
                                    ),
                                  ]
                                : const [],
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                item.$3,
                                size: 15,
                                color: selected
                                    ? colors.onPrimary
                                    : colors.onSurfaceVariant,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                item.$2,
                                style: TextStyle(
                                  color: selected
                                      ? colors.onPrimary
                                      : colors.onSurfaceVariant,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 22),
                KeyedSubtree(
                  key: _upcomingSectionKey,
                  child: heading(
                    'NE MANQUEZ RIEN',
                    category == 'tous' ? 'Événements à venir' : category,
                    count: items.length,
                  ),
                ),
                if (items.isEmpty)
                  Container(
                    height: 150,
                    alignment: Alignment.center,
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      border: Border.all(color: colors.outlineVariant),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.event_busy_outlined,
                          color: Color(0xFFC9A84C),
                          size: 26,
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Aucun événement ne correspond à votre recherche.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: colors.onSurfaceVariant,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  )
                else
                  SizedBox(
                    height: 355,
                    child: ListView.separated(
                      controller: _eventsScrollController,
                      scrollDirection: Axis.horizontal,
                      itemCount: items.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 12),
                      itemBuilder: (_, index) => eventCard(items[index]),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

const _liveViewerResolutions = <String, VideoDimensions>{
  '1080p': VideoDimensions(1920, 1080),
  '720p': VideoDimensions(1280, 720),
  '480p': VideoDimensions(854, 480),
  '360p': VideoDimensions(640, 360),
  '320p': VideoDimensions(568, 320),
};

class LiveResolutionSelector extends StatelessWidget {
  const LiveResolutionSelector({
    required this.value,
    required this.onChanged,
    this.dark = false,
    super.key,
  });

  final String value;
  final ValueChanged<String> onChanged;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final selectedValue = _liveViewerResolutions.containsKey(value)
        ? value
        : '720p';
    final foreground = dark
        ? egcSoftWhite
        : Theme.of(context).colorScheme.onSurface;
    return DropdownButtonHideUnderline(
      child: DropdownButton<String>(
        key: const ValueKey('live-resolution-selector'),
        value: selectedValue,
        dropdownColor: dark
            ? const Color(0xFF202124)
            : Theme.of(context).colorScheme.surface,
        style: TextStyle(color: foreground, fontWeight: FontWeight.w700),
        iconEnabledColor: foreground,
        items: _liveViewerResolutions.keys
            .map(
              (resolution) => DropdownMenuItem(
                value: resolution,
                child: Text(
                  resolution,
                  style: TextStyle(
                    color: foreground,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            )
            .toList(),
        onChanged: (resolution) {
          if (resolution != null) onChanged(resolution);
        },
      ),
    );
  }
}

const _youtubeQualityOptions = <String, String>{
  'Auto': 'default',
  '360p': 'small',
  '480p': 'medium',
  '720p': 'hd720',
  '1080p': 'hd1080',
};

class YoutubeQualitySelector extends StatelessWidget {
  const YoutubeQualitySelector({
    required this.value,
    required this.onChanged,
    this.dark = false,
    super.key,
  });

  final String value;
  final ValueChanged<String> onChanged;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final foreground = dark
        ? egcSoftWhite
        : Theme.of(context).colorScheme.onSurface;
    return DropdownButtonHideUnderline(
      child: DropdownButton<String>(
        key: const ValueKey('youtube-quality-selector'),
        value: _youtubeQualityOptions.containsKey(value) ? value : 'Auto',
        dropdownColor: dark
            ? const Color(0xFF202124)
            : Theme.of(context).colorScheme.surface,
        style: TextStyle(color: foreground, fontWeight: FontWeight.w700),
        iconEnabledColor: foreground,
        items: _youtubeQualityOptions.keys
            .map(
              (quality) => DropdownMenuItem(
                value: quality,
                child: Text(
                  quality,
                  style: TextStyle(
                    color: foreground,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            )
            .toList(),
        onChanged: (quality) {
          if (quality != null) onChanged(quality);
        },
      ),
    );
  }
}

class LiveComment {
  const LiveComment({
    required this.id,
    required this.sender,
    required this.text,
  });

  final String id;
  final String sender;
  final String text;
}

const _liveCommentMaxLength = 240;

class LiveCommentFeed extends StatelessWidget {
  const LiveCommentFeed({required this.comments, super.key});

  final ValueListenable<List<LiveComment>> comments;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<List<LiveComment>>(
      valueListenable: comments,
      builder: (context, latestComments, _) {
        if (latestComments.isEmpty) return const SizedBox.shrink();
        return SizedBox(
          height: 154,
          child: IgnorePointer(
            child: DecoratedBox(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Colors.transparent, Colors.black54],
                ),
              ),
              child: ListView.builder(
                reverse: true,
                padding: const EdgeInsets.fromLTRB(12, 32, 12, 8),
                itemCount: latestComments.length,
                itemBuilder: (context, index) {
                  final comment = latestComments[index];
                  return Padding(
                    key: ValueKey(comment.id),
                    padding: const EdgeInsets.only(top: 5),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: Colors.black54,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 6,
                        ),
                        child: Text.rich(
                          TextSpan(
                            children: [
                              TextSpan(
                                text: '${comment.sender}: ',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              TextSpan(text: comment.text),
                            ],
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: egcSoftWhite,
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        );
      },
    );
  }
}

class LiveScreen extends StatefulWidget {
  const LiveScreen({super.key, this.embedded = false, this.initialLive});

  final bool embedded;
  final Map<String, dynamic>? initialLive;

  @override
  State<LiveScreen> createState() => _LiveScreenState();
}

class _LiveScreenState extends State<LiveScreen> {
  static const _liveCommentTopic = 'egc.live.comment';
  static const _liveCommentMaxPayloadBytes = 2048;

  late Future<Map<String, dynamic>> _live;
  Room? _room;
  EventsListener<RoomEvent>? _roomListener;
  RemoteVideoTrack? _videoTrack;
  RemoteTrackPublication<RemoteVideoTrack>? _videoPublication;
  String _selectedResolution = '720p';
  String _liveError = '';
  bool _joining = false;
  bool _sendingComment = false;
  DateTime? _lastCommentSentAt;
  final TextEditingController _liveCommentController = TextEditingController();
  final ValueNotifier<List<LiveComment>> _liveComments =
      ValueNotifier<List<LiveComment>>([]);

  @override
  void initState() {
    super.initState();
    _live = widget.initialLive == null
        ? _load()
        : Future<Map<String, dynamic>>.value(widget.initialLive!);
  }

  Future<Map<String, dynamic>> _load() async {
    final response = await http.get(Uri.parse('$apiUrl/api/live'));
    if (response.statusCode != 200) throw Exception('Chargement impossible');
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  Future<void> _refresh() async {
    setState(() {
      _live = _load();
      _liveError = '';
    });
  }

  Future<void> _joinPrivateLive() async {
    if (_joining) return;
    setState(() {
      _joining = true;
      _liveError = '';
      _liveComments.value = [];
    });
    Room? room;
    EventsListener<RoomEvent>? listener;
    try {
      final prefs = await SharedPreferences.getInstance();
      final memberToken = prefs.getString(_memberSessionPrefsKey);
      if (memberToken == null || memberToken.isEmpty) {
        throw Exception(
          'Connectez-vous avec un compte membre pour rejoindre le direct.',
        );
      }
      final data = await _apiRequest(
        '/api/members/live/token',
        body: const {},
        headers: {'Authorization': 'Bearer $memberToken'},
      ) as Map<String, dynamic>;
      final serverResolution = data['resolution']?.toString();
      if (serverResolution != null &&
          _liveViewerResolutions.containsKey(serverResolution)) {
        _selectedResolution = serverResolution;
      }
      room = Room(roomOptions: const RoomOptions(adaptiveStream: true));
      listener = room.createListener()
        ..on<TrackSubscribedEvent>((event) {
          if (event.track is RemoteVideoTrack &&
              event.publication is RemoteTrackPublication<RemoteVideoTrack> &&
              mounted) {
            setState(() {
              _videoTrack = event.track as RemoteVideoTrack;
              _videoPublication =
                  event.publication as RemoteTrackPublication<RemoteVideoTrack>;
            });
            unawaited(_setPlaybackResolution(_selectedResolution));
          }
        })
        ..on<TrackUnsubscribedEvent>((event) {
          if (identical(event.track, _videoTrack) && mounted) {
            setState(() {
              _videoTrack = null;
              _videoPublication = null;
            });
          }
        })
        ..on<RoomDisconnectedEvent>((_) {
          if (mounted) {
            setState(() {
              _videoTrack = null;
              _videoPublication = null;
            });
          }
        })
        ..on<DataReceivedEvent>(_onLiveCommentData);
      await room.connect(data['serverUrl'] as String, data['token'] as String);
      RemoteVideoTrack? videoTrack;
      RemoteTrackPublication<RemoteVideoTrack>? videoPublication;
      for (final participant in room.remoteParticipants.values) {
        for (final publication in participant.videoTrackPublications) {
          if (publication.track case final RemoteVideoTrack track) {
            videoTrack = track;
            videoPublication = publication;
            break;
          }
        }
        if (videoTrack != null) break;
      }
      if (!mounted) {
        await listener.dispose();
        await room.disconnect();
        return;
      }
      setState(() {
        _room = room;
        _roomListener = listener;
        _videoTrack = videoTrack;
        _videoPublication = videoPublication;
      });
      if (videoPublication != null) {
        await _setPlaybackResolution(_selectedResolution);
      }
    } catch (error) {
      await listener?.dispose();
      await room?.disconnect();
      if (mounted) {
        setState(
          () => _liveError = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _joining = false);
    }
  }

  void _onLiveCommentData(DataReceivedEvent event) {
    if (event.topic != _liveCommentTopic) return;
    if (event.data.length > _liveCommentMaxPayloadBytes) return;
    try {
      final payload = jsonDecode(utf8.decode(event.data));
      if (payload is! Map<String, dynamic> || payload['type'] != 'comment') {
        return;
      }
      final text = payload['text'];
      if (text is! String) return;
      final trimmedText = text.trim();
      if (trimmedText.isEmpty || trimmedText.length > _liveCommentMaxLength) {
        return;
      }
      final sender = event.participant?.name.trim();
      final rawId = payload['id'];
      final id = rawId is String && rawId.isNotEmpty && rawId.length <= 100
          ? rawId
          : '${event.participantIdentity}-${DateTime.now().microsecondsSinceEpoch}';
      _appendLiveComment(
        LiveComment(
          id: id,
          sender: sender == null || sender.isEmpty ? 'Membre' : sender,
          text: trimmedText,
        ),
      );
    } on FormatException {
      return;
    }
  }

  void _appendLiveComment(LiveComment comment) {
    final currentComments = _liveComments.value;
    if (!mounted ||
        currentComments.any((existing) => existing.id == comment.id)) {
      return;
    }
    _liveComments.value = [comment, ...currentComments.take(29)];
  }

  Future<void> _sendLiveComment() async {
    final room = _room;
    final localParticipant = room?.localParticipant;
    final text = _liveCommentController.text.trim();
    if (room == null || text.isEmpty || _sendingComment) return;
    if (localParticipant == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('La connexion au direct est interrompue.'),
        ),
      );
      return;
    }
    if (text.length > _liveCommentMaxLength) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Le commentaire est trop long.')),
      );
      return;
    }

    final now = DateTime.now();
    final lastSentAt = _lastCommentSentAt;
    if (lastSentAt != null &&
        now.difference(lastSentAt) < const Duration(seconds: 1)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Patientez un instant avant le prochain commentaire.'),
        ),
      );
      return;
    }

    final commentId =
        '${now.microsecondsSinceEpoch}-${localParticipant.identity}';
    setState(() => _sendingComment = true);
    try {
      await localParticipant.publishData(
        utf8.encode(
          jsonEncode({'type': 'comment', 'id': commentId, 'text': text}),
        ),
        reliable: true,
        topic: _liveCommentTopic,
      );
      _lastCommentSentAt = now;
      _liveCommentController.clear();
      final sender = localParticipant.name.trim();
      _appendLiveComment(
        LiveComment(
          id: commentId,
          sender: sender.isEmpty ? 'Moi' : sender,
          text: text,
        ),
      );
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible d’envoyer le commentaire du direct : $error\n$stackTrace',
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Impossible d’envoyer le commentaire. Réessayez.'),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _sendingComment = false);
    }
  }

  Future<void> _setPlaybackResolution(String resolution) async {
    final dimensions = _liveViewerResolutions[resolution];
    final publication = _videoPublication;
    if (dimensions == null || publication == null) return;

    try {
      await publication.setVideoDimensions(dimensions);
      if (mounted) {
        setState(() {
          _selectedResolution = resolution;
          _liveError = '';
        });
      }
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de modifier la qualité du direct : $error\n$stackTrace',
      );
      if (mounted) {
        setState(() => _liveError = 'Impossible de modifier la qualité vidéo.');
      }
    }
  }

  Future<void> _openFullscreenPlayer() async {
    final videoTrack = _videoTrack;
    if (videoTrack == null) return;

    try {
      await SystemChrome.setPreferredOrientations(const [
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
      await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
      if (!mounted) return;
      await Navigator.of(context, rootNavigator: true).push<void>(
        MaterialPageRoute(
          builder: (_) => _LiveFullscreenPlayer(
            track: videoTrack,
            resolution: _selectedResolution,
            comments: _liveComments,
            commentController: _liveCommentController,
            onSendComment: () => unawaited(_sendLiveComment()),
            onResolutionChanged: (resolution) =>
                unawaited(_setPlaybackResolution(resolution)),
          ),
        ),
      );
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible d’agrandir la vidéo du direct : $error\n$stackTrace',
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Impossible d’ouvrir le lecteur en plein écran.'),
          ),
        );
      }
    } finally {
      try {
        await SystemChrome.setPreferredOrientations(DeviceOrientation.values);
      } on PlatformException catch (error, stackTrace) {
        debugPrint(
          'Impossible de restaurer l’orientation après le direct : '
          '$error\n$stackTrace',
        );
      }
      await _enableImmersiveSystemUi();
    }
  }

  Future<void> _leavePrivateLive() async {
    final listener = _roomListener;
    final room = _room;
    setState(() {
      _room = null;
      _roomListener = null;
      _videoTrack = null;
      _videoPublication = null;
      _liveComments.value = [];
      _liveCommentController.clear();
    });
    await listener?.dispose();
    await room?.disconnect();
  }

  Widget _buildPrivateLiveCard(Map<String, dynamic> privateLive) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: _buildPrivateLiveContent(privateLive),
    ),
  );

  Widget _buildPrivateLiveContent(Map<String, dynamic> privateLive) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Row(
        children: [
          const Icon(Icons.lock_outline, color: egcGold),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              privateLive['title']?.toString() ?? 'Direct privé EGC',
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
            ),
          ),
          const _PulsingLiveDot(),
        ],
      ),
      if (_room != null && _videoTrack != null) ...[
        const SizedBox(height: 12),
        AspectRatio(
          aspectRatio: 16 / 9,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: Stack(
              fit: StackFit.expand,
              children: [
                VideoTrackRenderer(_videoTrack!, fit: VideoViewFit.contain),
                Align(
                  alignment: Alignment.bottomCenter,
                  child: LiveCommentFeed(comments: _liveComments),
                ),
                Positioned(
                  top: 8,
                  right: 8,
                  child: IconButton.filledTonal(
                    tooltip: 'Agrandir la vidéo',
                    onPressed: _openFullscreenPlayer,
                    icon: const Icon(Icons.fullscreen),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            const Text('Qualité vidéo'),
            const Spacer(),
            LiveResolutionSelector(
              value: _selectedResolution,
              onChanged: (resolution) =>
                  unawaited(_setPlaybackResolution(resolution)),
            ),
          ],
        ),
        const Text(
          'La qualité réelle dépend de la source et du réseau.',
          style: TextStyle(fontSize: 12),
        ),
      ],
      if (_room != null) ...[
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _liveCommentController,
                enabled: !_sendingComment,
                maxLength: _liveCommentMaxLength,
                maxLines: 1,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => unawaited(_sendLiveComment()),
                decoration: const InputDecoration(
                  hintText: 'Écrire un commentaire…',
                  counterText: '',
                  isDense: true,
                  border: OutlineInputBorder(),
                ),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filled(
              tooltip: 'Envoyer le commentaire',
              onPressed: _sendingComment
                  ? null
                  : () => unawaited(_sendLiveComment()),
              icon: _sendingComment
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.send),
            ),
          ],
        ),
      ],
      const SizedBox(height: 12),
      FilledButton.icon(
        onPressed: _joining
            ? null
            : _room != null
            ? _leavePrivateLive
            : _joinPrivateLive,
        icon: Icon(_room != null ? Icons.close : Icons.play_arrow),
        label: Text(
          _joining
              ? 'Connexion…'
              : _room != null
              ? 'Quitter le direct'
              : 'Rejoindre le direct privé',
        ),
      ),
      if (_room != null && _videoTrack == null)
        const Padding(
          padding: EdgeInsets.only(top: 8),
          child: Text('En attente de la vidéo…'),
        ),
    ],
  );

  @override
  void dispose() {
    final listener = _roomListener;
    final room = _room;
    if (listener != null) unawaited(listener.dispose());
    if (room != null) unawaited(room.disconnect());
    _liveCommentController.dispose();
    _liveComments.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final content = FutureBuilder<Map<String, dynamic>>(
      future: _live,
      builder: (context, snapshot) {
        if (!snapshot.hasData) {
          return snapshot.hasError
              ? const Center(child: Text('Impossible de charger le direct'))
              : const Center(child: CircularProgressIndicator());
        }
        final live = snapshot.data!;
        final youtube = live['youtube'] is Map
            ? Map<String, dynamic>.from(live['youtube'] as Map)
            : const <String, dynamic>{};
        final privateLive = live['privateLive'] is Map
            ? Map<String, dynamic>.from(live['privateLive'] as Map)
            : const <String, dynamic>{};
        final privateActive = privateLive['actif'] == true;
        if (widget.embedded) {
          return privateActive
              ? _buildPrivateLiveCard(privateLive)
              : const SizedBox.shrink();
        }
        final youtubeVisible =
            youtube['visible'] == true && youtube['actif'] == true;
        final youtubeUrl =
            youtube['url']?.toString() ?? live['url']?.toString();
        return ListView(
          padding: const EdgeInsets.all(20),
          children: [
            const Icon(Icons.live_tv, size: 64, color: egcBlue),
            const SizedBox(height: 12),
            Center(
              child: Text(
                privateActive || youtubeVisible
                    ? 'Cultes en direct'
                    : 'Aucun direct en cours',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            if (privateActive || (youtubeVisible && youtubeUrl != null)) ...[
              const SizedBox(height: 20),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (privateActive) _buildPrivateLiveContent(privateLive),
                      if (youtubeVisible && youtubeUrl != null) ...[
                        if (privateActive) const Divider(height: 28),
                        const Text(
                          'Direct YouTube',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 8),
                        FilledButton.icon(
                          onPressed: () => launchUrl(
                            Uri.parse(youtubeUrl),
                            mode: LaunchMode.externalApplication,
                          ),
                          icon: const Icon(Icons.play_arrow),
                          label: Text(
                            youtube['viewerCount'] == null
                                ? 'Ouvrir le direct YouTube'
                                : 'Ouvrir YouTube · ${youtube['viewerCount']} spectateur(s)',
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const VideoArchiveScreen(),
                ),
              ),
              icon: const Icon(Icons.video_library_outlined),
              label: const Text('Voir les prédications précédentes'),
            ),
            if (_liveError.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(
                  _liveError,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                  textAlign: TextAlign.center,
                ),
              ),
            const SizedBox(height: 8),
            TextButton.icon(
              onPressed: _refresh,
              icon: const Icon(Icons.refresh),
              label: const Text('Actualiser'),
            ),
          ],
        );
      },
    );
    if (widget.embedded) return content;
    return Scaffold(
      appBar: AppBar(title: const Text('Direct')),
      body: content,
    );
  }
}

class BibleScreen extends StatefulWidget {
  const BibleScreen({super.key});

  @override
  State<BibleScreen> createState() => _BibleScreenState();
}

class _BibleScreenState extends State<BibleScreen> {
  void _refreshForMemberSession() => setState(() {});

  @override
  Widget build(BuildContext context) {
    final hasMemberAccess =
        context
            .findAncestorStateOfType<_HomeShellState>()
            ?._memberSessionActive ??
        true;
    final resources = const [
      (
        'Lire la Bible',
        'Parcourez les Saintes Écritures',
        Icons.menu_book_outlined,
        'bible-reader',
        true,
      ),
      (
        'Plan de lecture de l’Église',
        'Avancez chaque jour dans la Parole',
        Icons.calendar_month_outlined,
        'reading-plan',
        false,
      ),
      (
        'Plan de lecture personnalisé',
        'Choisissez un thème et suivez vos lectures',
        Icons.event_note_outlined,
        'personalized-plan',
        false,
      ),
      (
        'Encouragement',
        'Une parole pour fortifier votre foi',
        Icons.lightbulb_outline,
        'encouragement',
        false,
      ),
      (
        'Historique de lecture',
        'Retrouvez vos lectures précédentes',
        Icons.history,
        'history',
        false,
      ),
      (
        'Rappels de lecture',
        'Gérez vos rappels bibliques',
        Icons.notifications_active_outlined,
        'reminders',
        false,
      ),
    ];
    final visibleResources = hasMemberAccess
        ? resources
        : resources.take(1).toList();

    return Scaffold(
      appBar: const EgcAppBar(),
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 22, 20, 32),
        children: [
          Text(
            'La Sainte Bible',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(
              fontSize: 26,
              height: 1.12,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.8,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Consultez la Parole de Dieu librement.',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyMedium
                ?.copyWith(fontSize: 14, height: 1.45),
          ),
          const SizedBox(height: 20),
          for (var index = 0; index < visibleResources.length; index++) ...[
            _bibleResourceCard(
              context: context,
              title: visibleResources[index].$1,
              description: visibleResources[index].$2,
              icon: visibleResources[index].$3,
              primary: visibleResources[index].$5,
              horizontal: true,
              onTap: () => _openFeature(context, visibleResources[index].$4),
            ),
            if (index != visibleResources.length - 1)
              const SizedBox(height: 14),
          ],
        ],
      ),
    );
  }

  Widget _bibleResourceCard({
    required BuildContext context,
    required String title,
    required String description,
    required IconData icon,
    required bool primary,
    required bool horizontal,
    required VoidCallback onTap,
  }) {
    final theme = Theme.of(context);
    final foreground = primary ? Colors.white : theme.colorScheme.onSurface;
    final iconWidget = Container(
      width: 43,
      height: 43,
      decoration: BoxDecoration(
        color: primary
            ? Colors.white.withValues(alpha: 0.14)
            : theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(13),
      ),
      child: Icon(icon, color: foreground, size: 23),
    );
    final copy = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: foreground,
            fontSize: 14,
            height: 1.3,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          description,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: primary
                ? Colors.white.withValues(alpha: 0.76)
                : theme.colorScheme.onSurfaceVariant,
            fontSize: 12,
            height: 1.5,
          ),
        ),
      ],
    );
    final content = horizontal
        ? Row(
            children: [
              iconWidget,
              const SizedBox(width: 13),
              Expanded(child: copy),
            ],
          )
        : Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: iconWidget,
              ),
              copy,
            ],
          );
    return Material(
      color: primary ? egcDeepBlue : theme.colorScheme.surface,
      borderRadius: BorderRadius.circular(17),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(17),
        child: Container(
          padding: EdgeInsets.all(horizontal ? 14 : 18),
          decoration: BoxDecoration(
            border: Border.all(
              color: primary ? egcBlue : theme.colorScheme.outlineVariant,
            ),
            borderRadius: BorderRadius.circular(17),
            gradient: primary
                ? const LinearGradient(
                    colors: [egcDeepBlue, Color(0xFF1D4B82)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  )
                : null,
            boxShadow: const [
              BoxShadow(
                color: Color(0x0E102A50),
                blurRadius: 22,
                offset: Offset(0, 8),
              ),
            ],
          ),
          child: Stack(
            children: [
              Padding(
                padding: const EdgeInsets.only(right: 20),
                child: Align(alignment: Alignment.centerLeft, child: content),
              ),
              Positioned(
                top: 0,
                right: 0,
                child: Icon(Icons.chevron_right, size: 20, color: foreground),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class BibleReaderScreen extends StatefulWidget {
  const BibleReaderScreen({super.key});

  @override
  State<BibleReaderScreen> createState() => _BibleReaderScreenState();
}

class _BibleReaderScreenState extends State<BibleReaderScreen> {
  static const _favoritesKey = 'egc_bible_favorites';
  static const _completedChaptersKey = _completedBibleChaptersPrefsKey;
  static const _translationPreferenceKey = 'egc_bible_translation';
  static const _defaultTranslationId = 'LSG1910';
  int? selectedTestament;
  int? selectedBookIndex;
  int? selectedChapterIndex;
  int? selectedVerseIndex;
  String selectedTranslationId = _defaultTranslationId;
  bool showingFavorites = false;
  bool searching = false;
  String searchTerm = '';
  List<_BibleSearchResult> searchResults = [];
  final Set<String> favorites = {};
  final Set<String> completedChapters = {};
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _pageScrollController = ScrollController();
  Timer? _searchDebounce;
  Timer? _introCarouselTimer;
  int _introCarouselIndex = 0;
  late Future<Map<String, dynamic>> bible;

  @override
  void initState() {
    super.initState();
    bible = _readBible();
    _introCarouselTimer = Timer.periodic(const Duration(seconds: 7), (_) {
      if (!mounted ||
          selectedTestament != null ||
          selectedBookIndex != null ||
          selectedChapterIndex != null ||
          MediaQuery.disableAnimationsOf(context) ||
          !_EgcAppSettingsScope.of(context).carouselTextAnimationEnabled) {
        return;
      }
      setState(() {
        _introCarouselIndex = (_introCarouselIndex + 1) % 3;
      });
    });
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _introCarouselTimer?.cancel();
    _searchController.dispose();
    _pageScrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isIntro =
        selectedTestament == null &&
        selectedBookIndex == null &&
        selectedChapterIndex == null;
    return FutureBuilder<Map<String, dynamic>>(
      future: bible,
      builder: (context, snapshot) => Scaffold(
        extendBodyBehindAppBar: isIntro,
        appBar: EgcAppBar(transparent: isIntro),
        body: snapshot.hasError
            ? const Center(
                child: Text('Impossible de charger la Bible hors ligne.'),
              )
            : !snapshot.hasData
            ? const Center(child: CircularProgressIndicator())
            : _buildBiblePage(context, snapshot.data!),
      ),
    );
  }

  Widget _buildBiblePage(BuildContext context, Map<String, dynamic> bibleData) {
    final books = (bibleData['Testaments'] as List)
        .expand((testament) => testament['Books'] as List)
        .cast<Map<String, dynamic>>()
        .toList();
    final totalChapters = books.fold<int>(
      0,
      (total, book) => total + (book['Chapters'] as List).length,
    );
    final progress = totalChapters == 0
        ? 0.0
        : (completedChapters.length / totalChapters).clamp(0.0, 1.0).toDouble();
    final isIntro =
        selectedTestament == null &&
        selectedBookIndex == null &&
        selectedChapterIndex == null;

    return DecoratedBox(
      key: const ValueKey('bible-reader-background'),
      decoration: BoxDecoration(
        color: Theme.of(context).scaffoldBackgroundColor,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: NotificationListener<ScrollNotification>(
            onNotification: (notification) {
              if (selectedBookIndex != null &&
                  selectedChapterIndex != null &&
                  notification is UserScrollNotification &&
                  notification.direction != ScrollDirection.idle) {
                if (notification.metrics.extentAfter <= 0) {
                  unawaited(
                    _completeChapter(
                      selectedBookIndex!,
                      books[selectedBookIndex!],
                      selectedChapterIndex! + 1,
                    ),
                  );
                }
              }
              return false;
            },
            child: ListView(
              controller: _pageScrollController,
              padding: EdgeInsets.zero,
              children: [
                if (isIntro)
                  _buildBibleIntroCarousel(
                    completed: completedChapters.length,
                    total: totalChapters,
                    progress: progress,
                  ),
                Padding(
                  padding: EdgeInsets.fromLTRB(20, isIntro ? 18 : 20, 20, 36),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (isIntro) ...[
                        _buildTranslationSelector(),
                        const SizedBox(height: 18),
                        _buildTabs(),
                        const SizedBox(height: 16),
                        if (!showingFavorites) ...[
                          _buildSearch(books),
                          const SizedBox(height: 18),
                        ],
                      ],
                      if (isIntro && showingFavorites)
                        _buildFavorites(books)
                      else if (searchTerm.trim().length >= 2)
                        _buildSearchResults(books)
                      else if (selectedTestament == null)
                        _buildTestamentPicker()
                      else if (selectedBookIndex == null)
                        _buildBookPicker(books)
                      else if (selectedChapterIndex == null)
                        _buildChapterPicker(books)
                      else
                        _buildChapter(books),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBibleIntroCarousel({
    required int completed,
    required int total,
    required double progress,
  }) {
    final theme = Theme.of(context);
    final settings = _EgcAppSettingsScope.of(context);
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final appBarHeight =
        EgcAppBar().preferredSize.height + MediaQuery.paddingOf(context).top;
    final slideLabels = [
      'Versions de la Bible',
      'Verset du jour',
      'Statistiques de lecture',
    ];

    return Container(
      key: const ValueKey('bible-intro-carousel'),
      width: double.infinity,
      constraints: BoxConstraints(minHeight: 300 + appBarHeight),
      padding: EdgeInsets.fromLTRB(22, 18 + appBarHeight, 22, 14),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF102A50), Color(0xFF1D4B82)],
        ),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(28)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.menu_book_outlined,
                  color: Colors.white,
                  size: 22,
                ),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Text(
                  'LA PAROLE AU QUOTIDIEN',
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: const Color(0xFFD8E5F6),
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.1,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          AnimatedSwitcher(
            duration: settings.carouselTextAnimationEnabled && !reduceMotion
                ? const Duration(milliseconds: 500)
                : Duration.zero,
            transitionBuilder: (child, animation) {
              final slide = animation.drive(
                Tween<Offset>(begin: const Offset(0, 0.08), end: Offset.zero),
              );
              return FadeTransition(
                opacity: animation,
                child: SlideTransition(position: slide, child: child),
              );
            },
            child: KeyedSubtree(
              key: ValueKey('bible-intro-slide-$_introCarouselIndex'),
              child: _buildBibleIntroSlide(
                theme,
                completed: completed,
                total: total,
                progress: progress,
              ),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(slideLabels.length, (index) {
              final selected = index == _introCarouselIndex;
              return IconButton(
                key: ValueKey('bible-intro-slide-indicator-$index'),
                tooltip: slideLabels[index],
                onPressed: () {
                  setState(() => _introCarouselIndex = index);
                },
                icon: Icon(
                  selected ? Icons.circle : Icons.circle_outlined,
                  size: 9,
                  color: selected ? Colors.white : const Color(0xFFD8E5F6),
                ),
              );
            }),
          ),
        ],
      ),
    );
  }

  Widget _buildBibleIntroSlide(
    ThemeData theme, {
    required int completed,
    required int total,
    required double progress,
  }) {
    final headingStyle = theme.textTheme.headlineSmall?.copyWith(
      color: Colors.white,
      fontWeight: FontWeight.w800,
    );
    final bodyStyle = theme.textTheme.bodyMedium?.copyWith(
      color: const Color(0xFFD8E5F6),
    );

    switch (_introCarouselIndex) {
      case 0:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('La Sainte Bible', style: headingStyle),
            const SizedBox(height: 6),
            Text(
              'L’application EGC met à votre disposition 4 versions de la Bible.',
              style: bodyStyle,
            ),
            const SizedBox(height: 13),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _bibleTranslations.map((translation) {
                return Container(
                  key: ValueKey('bible-intro-translation-${translation.$1}'),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 11,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: Colors.white.withValues(alpha: 0.18),
                    ),
                  ),
                  child: Text(
                    translation.$2,
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
        );
      case 1:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '« Ta parole est une lampe à mes pieds, et une lumière sur mon sentier. »',
              style: headingStyle,
            ),
            const SizedBox(height: 12),
            Text('Psaume 119:105', style: bodyStyle),
          ],
        );
      default:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Votre lecture biblique', style: bodyStyle),
            const SizedBox(height: 6),
            Text(
              '$completed sur $total chapitres terminés',
              key: const ValueKey('bible-intro-completed-chapters'),
              style: headingStyle,
            ),
            const SizedBox(height: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: LinearProgressIndicator(
                value: progress,
                minHeight: 8,
                backgroundColor: const Color(0xFF55708F),
                color: const Color(0xFFB7C9E6),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '${(progress * 100).round()}% de la Bible lue',
              style: bodyStyle,
            ),
          ],
        );
    }
  }

  Widget _buildTranslationSelector() => DropdownButtonFormField<String>(
    key: const ValueKey('bible-translation-selector'),
    initialValue: selectedTranslationId,
    isExpanded: true,
    decoration: const InputDecoration(labelText: 'Version de la Bible'),
    items: _bibleTranslations
        .map(
          (translation) => DropdownMenuItem(
            value: translation.$1,
            child: Text(translation.$2),
          ),
        )
        .toList(),
    onChanged: (translationId) {
      if (translationId != null) {
        unawaited(_selectTranslation(translationId));
      }
    },
  );

  Widget _buildTabs() {
    final colors = Theme.of(context).colorScheme;
    return Container(
      key: const ValueKey('bible-reader-tabs-container'),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: colors.outlineVariant),
      ),
      child: Row(
        children: [
          Expanded(
            child: _readerTab(
              key: const ValueKey('bible-main-tab'),
              label: 'Sainte Bible',
              icon: Icons.menu_book_outlined,
              selected: !showingFavorites,
              onTap: () => setState(() => showingFavorites = false),
            ),
          ),
          Expanded(
            child: _readerTab(
              key: const ValueKey('bible-favorites-tab'),
              label: 'Mes Favoris (${favorites.length})',
              icon: Icons.favorite,
              selected: showingFavorites,
              onTap: () => setState(() => showingFavorites = true),
            ),
          ),
        ],
      ),
    );
  }

  Widget _readerTab({
    required Key key,
    required String label,
    required IconData icon,
    required bool selected,
    required VoidCallback onTap,
  }) => TextButton.icon(
    key: key,
    onPressed: onTap,
    icon: Icon(icon, size: 15),
    label: Text(
      label,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
    ),
    style: TextButton.styleFrom(
      minimumSize: const Size.fromHeight(44),
      padding: const EdgeInsets.symmetric(horizontal: 6),
      backgroundColor: selected
          ? Theme.of(context).colorScheme.primary
          : Colors.transparent,
      foregroundColor: selected
          ? Theme.of(context).colorScheme.onPrimary
          : Theme.of(context).colorScheme.onSurfaceVariant,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ),
  );

  Widget _buildSearch(List<Map<String, dynamic>> books) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        'Rechercher un verset par mot-clé',
        style: TextStyle(
          color: Theme.of(context).colorScheme.onSurface,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
      const SizedBox(height: 8),
      TextField(
        key: const ValueKey('bible-search-field'),
        controller: _searchController,
        onChanged: (value) => _onSearchChanged(value, books),
        decoration: InputDecoration(
          hintText: 'Ex. : amour, foi, espérance',
          prefixIcon: const Icon(Icons.search, size: 19),
          suffixIcon: searchTerm.isEmpty
              ? null
              : IconButton(
                  tooltip: 'Effacer la recherche',
                  onPressed: () {
                    _searchController.clear();
                    _onSearchChanged('', books);
                  },
                  icon: const Icon(Icons.close, size: 18),
                ),
          filled: true,
          fillColor: Theme.of(context).colorScheme.surface,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 14,
            vertical: 13,
          ),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(
              color: Theme.of(context).colorScheme.outlineVariant,
            ),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(
              color: Theme.of(context).colorScheme.outlineVariant,
            ),
          ),
        ),
      ),
    ],
  );

  void _onSearchChanged(String value, List<Map<String, dynamic>> books) {
    _searchDebounce?.cancel();
    setState(() {
      searchTerm = value;
      searching = value.trim().length >= 2;
      searchResults = [];
    });
    final normalizedQuery = _normalizeSearch(value);
    if (normalizedQuery.length < 2) return;
    _searchDebounce = Timer(const Duration(milliseconds: 180), () {
      final results = <_BibleSearchResult>[];
      for (var bookIndex = 0; bookIndex < books.length; bookIndex++) {
        final book = books[bookIndex];
        final chapters = book['Chapters'] as List;
        for (
          var chapterIndex = 0;
          chapterIndex < chapters.length;
          chapterIndex++
        ) {
          final verses = chapters[chapterIndex]['Verses'] as List;
          for (var verseIndex = 0; verseIndex < verses.length; verseIndex++) {
            final verse = verses[verseIndex] as Map<String, dynamic>;
            if (_normalizeSearch(verse['Text']?.toString() ?? '')
                .contains(normalizedQuery)) {
              results.add(
                _BibleSearchResult(
                  bookIndex: bookIndex,
                  chapterIndex: chapterIndex,
                  verseIndex: verseIndex,
                  verse: verse,
                ),
              );
              if (results.length == 30) break;
            }
          }
          if (results.length == 30) break;
        }
        if (results.length == 30) break;
      }
      if (mounted) {
        setState(() {
          searchResults = results;
          searching = false;
        });
      }
    });
  }

  String _normalizeSearch(String value) => value
      .toLowerCase()
      .replaceAll(RegExp('[àáâäãå]'), 'a')
      .replaceAll(RegExp('[éèêë]'), 'e')
      .replaceAll(RegExp('[îï]'), 'i')
      .replaceAll(RegExp('[ôö]'), 'o')
      .replaceAll(RegExp('[ùûü]'), 'u')
      .replaceAll('ç', 'c');

  Widget _buildSearchResults(List<Map<String, dynamic>> books) {
    if (searching) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 18),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (searchResults.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 18),
        child: Text(
          'Aucun verset trouvé. Essaie un autre mot-clé.',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
            fontSize: 13,
          ),
        ),
      );
    }
    return Column(
      children: [
        for (final result in searchResults)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: _surfaceCard(
              onTap: () {
                _searchDebounce?.cancel();
                setState(() {
                  selectedTestament = result.bookIndex < 39 ? 0 : 1;
                  selectedBookIndex = result.bookIndex;
                  selectedChapterIndex = result.chapterIndex;
                  selectedVerseIndex = result.verseIndex;
                  searchTerm = '';
                  searching = false;
                  searchResults = [];
                  showingFavorites = false;
                });
                _searchController.clear();
                _scrollToTop();
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted) {
                    unawaited(
                      _showVerseDetails(
                        books,
                        result.bookIndex,
                        result.chapterIndex,
                        result.verseIndex,
                      ),
                    );
                  }
                });
              },
              padding: const EdgeInsets.all(13),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${books[result.bookIndex]['Text']} '
                    '${result.chapterIndex + 1}:${result.verseIndex + 1}',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.primary,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    result.verse['Text']?.toString() ?? '',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.onSurface,
                      fontSize: 13,
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildTestamentPicker() => Column(
    children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(0, 2, 0, 14),
        child: Text(
          'Choisissez un testament pour commencer votre lecture',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
            fontSize: 12,
          ),
        ),
      ),
      _selectionCard(
        key: const ValueKey('bible-testament-0'),
        icon: Icons.auto_stories_outlined,
        title: 'Ancien Testament (39 livres)',
        onTap: () {
          setState(() {
            selectedTestament = 0;
            selectedBookIndex = null;
            selectedChapterIndex = null;
          });
          _scrollToTop();
        },
      ),
      const SizedBox(height: 10),
      _selectionCard(
        key: const ValueKey('bible-testament-1'),
        icon: Icons.auto_stories,
        title: 'Nouveau Testament (27 livres)',
        onTap: () {
          setState(() {
            selectedTestament = 1;
            selectedBookIndex = null;
            selectedChapterIndex = null;
          });
          _scrollToTop();
        },
      ),
    ],
  );

  Widget _buildBookPicker(List<Map<String, dynamic>> books) {
    final start = selectedTestament == 0 ? 0 : 39;
    final end = selectedTestament == 0 ? 39 : books.length;
    final testamentName = selectedTestament == 0
        ? 'Ancien Testament'
        : 'Nouveau Testament';
    return Column(
      children: [
        _stepBackButton(
          'Choisir un autre testament',
          () => setState(() {
            selectedTestament = null;
            selectedBookIndex = null;
          }),
        ),
        const SizedBox(height: 12),
        Text(
          testamentName,
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurface,
            fontSize: 18,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 16),
        for (var bookIndex = start; bookIndex < end; bookIndex++) ...[
          _selectionCard(
            key: ValueKey('bible-book-$bookIndex'),
            icon: Icons.menu_book_outlined,
            title: books[bookIndex]['Text']?.toString() ?? '',
            horizontal: true,
            onTap: () {
              setState(() {
                selectedBookIndex = bookIndex;
                selectedChapterIndex = null;
                selectedVerseIndex = null;
              });
              _scrollToTop();
            },
          ),
          const SizedBox(height: 9),
        ],
      ],
    );
  }

  Widget _buildChapterPicker(List<Map<String, dynamic>> books) {
    final book = books[selectedBookIndex!];
    final chapters = book['Chapters'] as List;
    return Column(
      children: [
        _stepBackButton(
          'Retour aux livres',
          () => setState(() {
            selectedBookIndex = null;
            selectedChapterIndex = null;
          }),
        ),
        const SizedBox(height: 12),
        Text(
          '${book['Text']} - Chapitres',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurface,
            fontSize: 18,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 16),
        Wrap(
          alignment: WrapAlignment.center,
          spacing: 9,
          runSpacing: 9,
          children: [
            for (
              var chapterIndex = 0;
              chapterIndex < chapters.length;
              chapterIndex++
            )
              SizedBox(
                width: 52,
                height: 48,
                child: OutlinedButton(
                  key: ValueKey('bible-chapter-${chapterIndex + 1}'),
                  onPressed: () {
                    setState(() {
                      selectedChapterIndex = chapterIndex;
                      selectedVerseIndex = null;
                    });
                    _scrollToTop();
                  },
                  style: OutlinedButton.styleFrom(
                    backgroundColor: Theme.of(context).colorScheme.surface,
                    side: BorderSide(
                      color: Theme.of(context).colorScheme.outlineVariant,
                    ),
                    foregroundColor: Theme.of(context).colorScheme.onSurface,
                    padding: EdgeInsets.zero,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text('${chapterIndex + 1}'),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _buildChapter(List<Map<String, dynamic>> books) {
    final bookIndex = selectedBookIndex!;
    final book = books[bookIndex];
    final chapterIndex = selectedChapterIndex!;
    final verses = (book['Chapters'] as List)[chapterIndex]['Verses'] as List;
    final bookName = book['Text']?.toString() ?? 'Bible';
    final chapterNumber = chapterIndex + 1;
    return Column(
      children: [
        _stepBackButton('Retour aux chapitres', () {
          setState(() {
            selectedChapterIndex = null;
            selectedVerseIndex = null;
          });
          _scrollToTop();
        }),
        const SizedBox(height: 12),
        Text(
          '$bookName - Chapitre $chapterNumber',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurface,
            fontSize: 17,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 16),
        for (var verseIndex = 0; verseIndex < verses.length; verseIndex++) ...[
          _verseCard(
            bookName: bookName,
            favoriteKey: _verseFavoriteKey(
              bookIndex,
              chapterNumber,
              verseIndex + 1,
            ),
            chapterNumber: chapterNumber,
            verseIndex: verseIndex,
            verse: verses[verseIndex] as Map<String, dynamic>,
            selected: selectedVerseIndex == verseIndex,
            onTap: () {
              setState(() => selectedVerseIndex = verseIndex);
              if (verseIndex == verses.length - 1) {
                unawaited(_completeChapter(bookIndex, book, chapterNumber));
              }
              unawaited(
                _showVerseDetails(books, bookIndex, chapterIndex, verseIndex),
              );
            },
          ),
          const SizedBox(height: 9),
        ],
      ],
    );
  }

  Widget _verseCard({
    required String bookName,
    required String favoriteKey,
    required int chapterNumber,
    required int verseIndex,
    required Map<String, dynamic> verse,
    required bool selected,
    required VoidCallback onTap,
  }) {
    final isFavorite = favorites.contains(favoriteKey);
    final colors = Theme.of(context).colorScheme;
    return Material(
      color: selected ? colors.surfaceContainerHighest : colors.surface,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        key: ValueKey('bible-verse-$verseIndex'),
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 14),
          decoration: BoxDecoration(
            border: Border.all(
              color: selected ? colors.primary : colors.outlineVariant,
            ),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 27,
                height: 27,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: colors.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '${verseIndex + 1}',
                  style: TextStyle(
                    color: colors.primary,
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  verse['Text']?.toString() ?? '',
                  style: TextStyle(
                    color: colors.onSurface,
                    fontSize: 14,
                    height: 1.45,
                  ),
                ),
              ),
              const SizedBox(width: 6),
              IconButton(
                key: ValueKey('bible-verse-favorite-$verseIndex'),
                onPressed: () => _toggleFavorite(favoriteKey),
                icon: Icon(
                  isFavorite ? Icons.favorite : Icons.favorite_border,
                  size: 20,
                ),
                color: isFavorite
                    ? const Color(0xFFD65A68)
                    : const Color(0xFFC9CDD4),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints.tightFor(
                  width: 30,
                  height: 30,
                ),
                tooltip: isFavorite
                    ? 'Retirer des favoris'
                    : 'Ajouter aux favoris',
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildFavorites(List<Map<String, dynamic>> books) {
    final favoriteVerses = <_BibleSearchResult>[];
    for (var bookIndex = 0; bookIndex < books.length; bookIndex++) {
      final book = books[bookIndex];
      final chapters = book['Chapters'] as List;
      for (
        var chapterIndex = 0;
        chapterIndex < chapters.length;
        chapterIndex++
      ) {
        final verses = chapters[chapterIndex]['Verses'] as List;
        for (var verseIndex = 0; verseIndex < verses.length; verseIndex++) {
          final favoriteKey = _verseFavoriteKey(
            bookIndex,
            chapterIndex + 1,
            verseIndex + 1,
          );
          if (favorites.contains(favoriteKey)) {
            favoriteVerses.add(
              _BibleSearchResult(
                bookIndex: bookIndex,
                chapterIndex: chapterIndex,
                verseIndex: verseIndex,
                verse: verses[verseIndex] as Map<String, dynamic>,
              ),
            );
          }
        }
      }
    }
    if (favoriteVerses.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 28),
        child: Text(
          'Aucun verset enregistré. Touchez le cœur d’un verset pour le retrouver ici.',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
            fontSize: 13,
            height: 1.5,
          ),
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Versets mémorisés',
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurface,
            fontSize: 17,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 12),
        for (final favorite in favoriteVerses)
          Padding(
            padding: const EdgeInsets.only(bottom: 9),
            child: _surfaceCard(
              onTap: () {
                setState(() {
                  selectedTestament = favorite.bookIndex < 39 ? 0 : 1;
                  selectedBookIndex = favorite.bookIndex;
                  selectedChapterIndex = favorite.chapterIndex;
                  selectedVerseIndex = favorite.verseIndex;
                  showingFavorites = false;
                });
                _scrollToTop();
              },
              padding: const EdgeInsets.all(13),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${books[favorite.bookIndex]['Text']} '
                    '${favorite.chapterIndex + 1}:${favorite.verseIndex + 1}',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.primary,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    favorite.verse['Text']?.toString() ?? '',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.onSurface,
                      fontSize: 13,
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _selectionCard({
    required Key key,
    required IconData icon,
    required String title,
    required VoidCallback onTap,
    bool horizontal = false,
  }) {
    final colors = Theme.of(context).colorScheme;
    return Material(
      color: colors.surface,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        key: key,
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          constraints: const BoxConstraints(minHeight: 58),
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 13),
          decoration: BoxDecoration(
            border: Border.all(color: colors.outlineVariant),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            children: [
              Icon(icon, size: 17, color: colors.onSurfaceVariant),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(
                    color: colors.onSurface,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              if (!horizontal)
                Icon(
                  Icons.chevron_right,
                  color: colors.onSurfaceVariant,
                  size: 20,
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _stepBackButton(String label, VoidCallback onPressed) => Align(
    alignment: Alignment.centerLeft,
    child: TextButton.icon(
      onPressed: onPressed,
      icon: const Icon(Icons.arrow_back, size: 14),
      label: Text(label),
      style: TextButton.styleFrom(
        foregroundColor: Theme.of(context).colorScheme.primary,
        padding: EdgeInsets.zero,
        textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
      ),
    ),
  );

  Widget _surfaceCard({
    required Widget child,
    required VoidCallback onTap,
    required EdgeInsetsGeometry padding,
  }) {
    final colors = Theme.of(context).colorScheme;
    return Material(
      color: colors.surface,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          width: double.infinity,
          padding: padding,
          decoration: BoxDecoration(
            border: Border.all(color: colors.outlineVariant),
            borderRadius: BorderRadius.circular(14),
          ),
          child: child,
        ),
      ),
    );
  }

  Future<void> _showVerseDetails(
    List<Map<String, dynamic>> books,
    int bookIndex,
    int chapterIndex,
    int initialVerseIndex,
  ) async {
    final book = books[bookIndex];
    final bookName = book['Text']?.toString() ?? 'Bible';
    final verses = (book['Chapters'] as List)[chapterIndex]['Verses'] as List;
    var activeVerseIndex = initialVerseIndex;

    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      useSafeArea: true,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) => StatefulBuilder(
        builder: (sheetContext, setSheetState) {
          final colors = Theme.of(sheetContext).colorScheme;
          final verse = verses[activeVerseIndex] as Map<String, dynamic>;
          final reference =
              '$bookName ${chapterIndex + 1} : ${activeVerseIndex + 1}';
          final shareText = '$reference\n${verse['Text']?.toString() ?? ''}';
          final favoriteKey = _verseFavoriteKey(
            bookIndex,
            chapterIndex + 1,
            activeVerseIndex + 1,
          );
          final isFavorite = favorites.contains(favoriteKey);

          Future<void> moveToVerse(int nextIndex) async {
            setSheetState(() => activeVerseIndex = nextIndex);
            if (mounted) setState(() => selectedVerseIndex = nextIndex);
            if (nextIndex == verses.length - 1) {
              await _completeChapter(bookIndex, book, chapterIndex + 1);
            }
          }

          return Container(
            height: MediaQuery.sizeOf(sheetContext).height * 0.54,
            padding: const EdgeInsets.fromLTRB(18, 12, 18, 18),
            decoration: BoxDecoration(
              color: colors.surface,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        reference,
                        style: TextStyle(
                          color: colors.onSurface,
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    IconButton(
                      key: const ValueKey('bible-verse-sheet-close'),
                      onPressed: () => Navigator.pop(sheetContext),
                      icon: const Icon(Icons.close),
                      style: IconButton.styleFrom(
                        backgroundColor: colors.surfaceContainerHighest,
                      ),
                    ),
                  ],
                ),
                Divider(height: 1, color: colors.outlineVariant),
                Expanded(
                  child: Center(
                    child: SingleChildScrollView(
                      child: Text(
                        '"${verse['Text']?.toString() ?? ''}"',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: colors.onSurface,
                          fontSize: 17,
                          height: 1.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ),
                Row(
                  children: [
                    Expanded(
                      child: _verseAction(
                        context: sheetContext,
                        key: const ValueKey('bible-verse-copy'),
                        label: 'Copier',
                        icon: Icons.copy_outlined,
                        onPressed: () async {
                          await Clipboard.setData(
                            ClipboardData(text: shareText),
                          );
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Verset copié.')),
                            );
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 7),
                    Expanded(
                      child: _verseAction(
                        context: sheetContext,
                        key: const ValueKey('bible-verse-share'),
                        label: 'Partager',
                        icon: Icons.share_outlined,
                        onPressed: () async {
                          await SharePlus.instance.share(
                            ShareParams(text: shareText, title: reference),
                          );
                        },
                      ),
                    ),
                    const SizedBox(width: 7),
                    Expanded(
                      child: _verseAction(
                        context: sheetContext,
                        key: const ValueKey('bible-verse-favorite'),
                        label: 'Favoris',
                        icon: isFavorite
                            ? Icons.favorite
                            : Icons.favorite_border,
                        selected: isFavorite,
                        onPressed: () async {
                          await _toggleFavorite(favoriteKey);
                          setSheetState(() {});
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton(
                        onPressed: activeVerseIndex == 0
                            ? null
                            : () => moveToVerse(activeVerseIndex - 1),
                        style: FilledButton.styleFrom(
                          backgroundColor: colors.surfaceContainerHighest,
                          disabledBackgroundColor:
                              colors.surfaceContainerHighest,
                          disabledForegroundColor: colors.onSurface,
                          foregroundColor: colors.onSurface,
                        ),
                        child: const Text('Précédent'),
                      ),
                    ),
                    const SizedBox(width: 9),
                    Expanded(
                      child: FilledButton(
                        onPressed: activeVerseIndex == verses.length - 1
                            ? null
                            : () => moveToVerse(activeVerseIndex + 1),
                        style: FilledButton.styleFrom(
                          backgroundColor: egcDeepBlue,
                          disabledBackgroundColor: egcDeepBlue,
                          foregroundColor: egcSoftWhite,
                        ),
                        child: const Text('Suivant →'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _verseAction({
    required BuildContext context,
    required Key key,
    required String label,
    required IconData icon,
    required VoidCallback onPressed,
    bool selected = false,
  }) => FilledButton.tonalIcon(
    key: key,
    onPressed: onPressed,
    icon: Icon(icon, size: 14),
    label: Text(
      label,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
    ),
    style: FilledButton.styleFrom(
      minimumSize: const Size.fromHeight(40),
      padding: const EdgeInsets.symmetric(horizontal: 5),
      backgroundColor: selected
          ? const Color(0xFF542B33)
          : Theme.of(context).colorScheme.surfaceContainerHighest,
      foregroundColor: selected
          ? const Color(0xFFFFB8C0)
          : Theme.of(context).colorScheme.onSurface,
    ),
  );

  Future<void> _toggleFavorite(String favoriteKey) async {
    final next = Set<String>.from(favorites);
    if (!next.add(favoriteKey)) next.remove(favoriteKey);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(_favoritesKey, next.toList());
    if (mounted) {
      setState(() {
        favorites
          ..clear()
          ..addAll(next);
      });
    }
  }

  Future<void> _selectTranslation(String translationId) async {
    if (translationId == selectedTranslationId) return;
    if (!_bibleTranslations.any(
      (translation) => translation.$1 == translationId,
    )) {
      throw ArgumentError.value(translationId, 'translationId');
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_translationPreferenceKey, translationId);
    if (!mounted) return;
    setState(() {
      selectedTranslationId = translationId;
      selectedTestament = null;
      selectedBookIndex = null;
      selectedChapterIndex = null;
      selectedVerseIndex = null;
      searchTerm = '';
      searching = false;
      searchResults = [];
      _searchController.clear();
      bible = _readBibleTranslation(translationId, prefs);
    });
    _scrollToTop();
  }

  Future<void> _completeChapter(
    int bookIndex,
    Map<String, dynamic> book,
    int chapterNumber,
  ) async {
    final bookName = book['Text']?.toString() ?? 'Bible';
    final chapterKey = _chapterProgressKey(bookIndex, chapterNumber);
    if (completedChapters.contains(chapterKey)) return;

    final prefs = await SharedPreferences.getInstance();
    completedChapters.add(chapterKey);
    await prefs.setStringList(
      _completedChaptersKey,
      completedChapters.toList(),
    );
    final history = prefs.getStringList('egc_bible_history') ?? [];
    final entry = '$bookName · Chapitre $chapterNumber';
    history.remove(entry);
    history.insert(0, entry);
    await prefs.setStringList('egc_bible_history', history.take(100).toList());
    await _markBibleReadToday();
    if (mounted) setState(() {});
  }

  Future<Map<String, dynamic>> _readBible() async {
    final prefs = await SharedPreferences.getInstance();
    final savedTranslationId = prefs.getString(_translationPreferenceKey);
    selectedTranslationId =
        _bibleTranslations.any(
          (translation) => translation.$1 == savedTranslationId,
        )
        ? savedTranslationId!
        : _defaultTranslationId;
    return _readBibleTranslation(selectedTranslationId, prefs);
  }

  Future<Map<String, dynamic>> _readBibleTranslation(
    String translationId,
    SharedPreferences prefs,
  ) async {
    final translation = _bibleTranslations.firstWhere(
      (entry) => entry.$1 == translationId,
    );
    var source = await rootBundle.loadString(translation.$3);
    if (source.startsWith('\uFEFF')) source = source.substring(1);
    final data = (jsonDecode(source) as Map).cast<String, dynamic>();
    if (data['Testaments'] is! List) {
      throw FormatException('La traduction ${translation.$2} est invalide.');
    }
    await _migrateBibleReferences(prefs);
    favorites.addAll(prefs.getStringList(_favoritesKey) ?? const []);
    completedChapters.addAll(
      prefs.getStringList(_completedChaptersKey) ?? const [],
    );
    return data;
  }

  Future<void> _migrateBibleReferences(SharedPreferences prefs) async {
    final completed = prefs.getStringList(_completedChaptersKey) ?? const [];
    final savedFavorites = prefs.getStringList(_favoritesKey) ?? const [];
    final completedPattern = RegExp(r'^\d+::\d+$');
    final favoritePattern = RegExp(r'^\d+::\d+::\d+$');
    if (completed.every(completedPattern.hasMatch) &&
        savedFavorites.every(favoritePattern.hasMatch)) {
      return;
    }

    var source = await rootBundle.loadString('assets/bible.json');
    if (source.startsWith('\uFEFF')) source = source.substring(1);
    final data = (jsonDecode(source) as Map).cast<String, dynamic>();
    if (data['Testaments'] is! List) {
      throw const FormatException('La Bible de référence est invalide.');
    }
    final books = (data['Testaments'] as List)
        .expand((testament) => testament['Books'] as List)
        .cast<Map<String, dynamic>>()
        .toList();
    final bookIndexes = <String, int>{
      for (var index = 0; index < books.length; index++)
        books[index]['Text'].toString(): index,
    };

    final migratedChapters = <String>{};
    for (final entry in completed) {
      if (completedPattern.hasMatch(entry)) {
        migratedChapters.add(entry);
        continue;
      }
      final separator = entry.lastIndexOf('::');
      final chapterNumber = separator < 0
          ? null
          : int.tryParse(entry.substring(separator + 2));
      final bookIndex = separator < 0
          ? null
          : bookIndexes[entry.substring(0, separator)];
      if (bookIndex != null && chapterNumber != null && chapterNumber > 0) {
        migratedChapters.add(_chapterProgressKey(bookIndex, chapterNumber));
      } else {
        migratedChapters.add(entry);
      }
    }

    final migratedFavorites = <String>{};
    final legacyFavoritePattern = RegExp(r'^(.+?)\s+(\d+)\s*:\s*(\d+)$');
    for (final entry in savedFavorites) {
      if (favoritePattern.hasMatch(entry)) {
        migratedFavorites.add(entry);
        continue;
      }
      final match = legacyFavoritePattern.firstMatch(entry);
      final bookIndex = match == null ? null : bookIndexes[match.group(1)];
      final chapterNumber = match == null
          ? null
          : int.tryParse(match.group(2)!);
      final verseNumber = match == null ? null : int.tryParse(match.group(3)!);
      if (bookIndex != null &&
          chapterNumber != null &&
          verseNumber != null &&
          chapterNumber > 0 &&
          verseNumber > 0) {
        migratedFavorites.add(
          _verseFavoriteKey(bookIndex, chapterNumber, verseNumber),
        );
      } else {
        migratedFavorites.add(entry);
      }
    }

    await prefs.setStringList(_completedChaptersKey, migratedChapters.toList());
    await prefs.setStringList(_favoritesKey, migratedFavorites.toList());
  }

  String _chapterProgressKey(int bookIndex, int chapterNumber) =>
      '$bookIndex::$chapterNumber';

  String _verseFavoriteKey(int bookIndex, int chapterNumber, int verseNumber) =>
      '$bookIndex::$chapterNumber::$verseNumber';

  Future<void> _markBibleReadToday() async {
    final now = DateTime.now();
    final key =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getString(_HomeScreenState._dailyBibleReadKey) != key) {
      await prefs.setString(_HomeScreenState._dailyBibleReadKey, key);
    }
  }

  void _scrollToTop() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_pageScrollController.hasClients) {
        _pageScrollController.jumpTo(0);
      }
    });
  }
}

class _BibleSearchResult {
  const _BibleSearchResult({
    required this.bookIndex,
    required this.chapterIndex,
    required this.verseIndex,
    required this.verse,
  });

  final int bookIndex;
  final int chapterIndex;
  final int verseIndex;
  final Map<String, dynamic> verse;
}

class LegacyBibleReaderScreen extends StatefulWidget {
  const LegacyBibleReaderScreen({super.key});

  @override
  State<LegacyBibleReaderScreen> createState() =>
      _LegacyBibleReaderScreenState();
}

class _LegacyBibleReaderScreenState extends State<LegacyBibleReaderScreen> {
  int bookIndex = 0;
  int chapterIndex = 0;
  String query = '';
  late final Future<Map<String, dynamic>> bible;
  final ScrollController _readingScrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    bible = _readBible();
  }

  @override
  void dispose() {
    _readingScrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Map<String, dynamic>>(
      future: bible,
      builder: (context, snapshot) {
        if (!snapshot.hasData) {
          return Scaffold(
            appBar: AppBar(title: const Text('Segond 21')),
            body: snapshot.hasError
                ? const Center(
                    child: Text('Impossible de lire la Bible intégrée.'),
                  )
                : const Center(child: CircularProgressIndicator()),
          );
        }
        final books = (snapshot.data!['Testaments'] as List)
            .expand((testament) => testament['Books'] as List)
            .cast<Map<String, dynamic>>()
            .toList();
        final book = books[bookIndex];
        final chapters = book['Chapters'] as List;
        chapterIndex = chapterIndex.clamp(0, chapters.length - 1);
        final verses = chapters[chapterIndex]['Verses'] as List;
        final bookName = book['Text']?.toString() ?? 'Bible';
        final visibleVerses = query.isEmpty
            ? List<int>.generate(verses.length, (i) => i)
            : List<int>.generate(verses.length, (i) => i)
                  .where(
                    (i) => verses[i]['Text'].toString().toLowerCase().contains(
                      query.toLowerCase(),
                    ),
                  )
                  .toList();
        return Scaffold(
          appBar: AppBar(
            title: Text('$bookName ${chapterIndex + 1}'),
            actions: [
              IconButton(
                tooltip: 'Choisir un livre',
                onPressed: () => _chooseBook(context, books),
                icon: const Icon(Icons.menu_book),
              ),
              IconButton(
                tooltip: 'Enregistrer la lecture',
                onPressed: () => _saveChapterToHistory(bookName),
                icon: const Icon(Icons.bookmark_add_outlined),
              ),
              IconButton(
                tooltip: 'Rechercher dans ce chapitre',
                onPressed: _searchVerses,
                icon: const Icon(Icons.search),
              ),
            ],
          ),
          body: Column(
            children: [
              Material(
                color: egcDeepBlue,
                child: Row(
                  children: [
                    IconButton(
                      color: Colors.white,
                      onPressed: chapterIndex > 0
                          ? () => setState(() => chapterIndex--)
                          : bookIndex > 0
                          ? () => setState(() {
                              bookIndex--;
                              chapterIndex =
                                  (books[bookIndex]['Chapters'] as List)
                                      .length -
                                  1;
                            })
                          : null,
                      icon: const Icon(Icons.chevron_left),
                    ),
                    Expanded(
                      child: TextButton(
                        onPressed: () =>
                            _chooseChapter(context, chapters.length),
                        child: Text(
                          '$bookName · Chapitre ${chapterIndex + 1}',
                          style: const TextStyle(
                            color: egcSoftWhite,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                    IconButton(
                      color: Colors.white,
                      onPressed: chapterIndex < chapters.length - 1
                          ? () => setState(() => chapterIndex++)
                          : bookIndex < books.length - 1
                          ? () => setState(() {
                              bookIndex++;
                              chapterIndex = 0;
                            })
                          : null,
                      icon: const Icon(Icons.chevron_right),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: NotificationListener<ScrollNotification>(
                  onNotification: (notification) {
                    if (notification.metrics.extentAfter <= 0) {
                      unawaited(_markBibleReadToday());
                    }
                    return false;
                  },
                  child: ListView.builder(
                    controller: _readingScrollController,
                    padding: const EdgeInsets.fromLTRB(20, 18, 20, 30),
                    itemCount: visibleVerses.length,
                    itemBuilder: (_, index) {
                      final verseIndex = visibleVerses[index];
                      if (index == visibleVerses.length - 1) {
                        WidgetsBinding.instance.addPostFrameCallback((_) {
                          if (_readingScrollController.hasClients &&
                              _readingScrollController.position.extentAfter <=
                                  0) {
                            unawaited(_markBibleReadToday());
                          }
                        });
                      }
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 16),
                        child: SelectableText.rich(
                          TextSpan(
                            children: [
                              TextSpan(
                                text: '${verseIndex + 1}  ',
                                style: const TextStyle(
                                  color: egcGold,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                ),
                              ),
                              TextSpan(
                                text:
                                    verses[verseIndex]['Text']?.toString() ??
                                    '',
                                style: const TextStyle(
                                  fontSize: 18,
                                  height: 1.65,
                                  color: Color(0xFF292D29),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<Map<String, dynamic>> _readBible() async => (jsonDecode(
    await DefaultAssetBundle.of(context).loadString('assets/bible.json'),
  ) as Map).cast<String, dynamic>();

  Future<void> _markBibleReadToday() async {
    final now = DateTime.now();
    final key =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getString(_HomeScreenState._dailyBibleReadKey) != key) {
      await prefs.setString(_HomeScreenState._dailyBibleReadKey, key);
    }
  }

  Future<void> _saveChapterToHistory(String bookName) async {
    final prefs = await SharedPreferences.getInstance();
    final history = prefs.getStringList('egc_bible_history') ?? [];
    final entry = '$bookName · Chapitre ${chapterIndex + 1}';
    history.remove(entry);
    history.insert(0, entry);
    await prefs.setStringList('egc_bible_history', history.take(100).toList());
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Lecture ajoutée à l’historique.')),
      );
    }
  }

  Future<void> _searchVerses() async {
    final controller = TextEditingController(text: query);
    final value = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Rechercher dans le chapitre'),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(hintText: 'Mot ou expression'),
          onSubmitted: (value) => Navigator.pop(context, value),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text),
            child: const Text('Rechercher'),
          ),
        ],
      ),
    );
    if (value != null) setState(() => query = value.trim());
    controller.dispose();
  }

  Future<void> _chooseBook(
    BuildContext context,
    List<Map<String, dynamic>> books,
  ) async {
    final selected = await showModalBottomSheet<int>(
      context: context,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        child: ListView.builder(
          itemCount: books.length,
          itemBuilder: (_, i) => ListTile(
            title: Text(books[i]['Text']?.toString() ?? ''),
            onTap: () => Navigator.pop(context, i),
          ),
        ),
      ),
    );
    if (selected != null) {
      setState(() {
        bookIndex = selected;
        chapterIndex = 0;
        query = '';
      });
    }
  }

  Future<void> _chooseChapter(BuildContext context, int count) async {
    final selected = await showModalBottomSheet<int>(
      context: context,
      builder: (context) => SafeArea(
        child: GridView.builder(
          padding: const EdgeInsets.all(20),
          shrinkWrap: true,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 5,
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
          ),
          itemCount: count,
          itemBuilder: (_, i) => OutlinedButton(
            onPressed: () => Navigator.pop(context, i),
            child: Text('${i + 1}'),
          ),
        ),
      ),
    );
    if (selected != null) setState(() => chapterIndex = selected);
  }
}

void _openFeature(
  BuildContext context,
  String feature, {
  bool isMemberConnected = false,
}) {
  final Widget page = switch (feature) {
    'mailbox' => const MailboxScreen(),
    'announcements' => const AnnouncementsScreen(),
    'live' => const LiveScreen(),
    'listening-word' => const ALecouteDetailScreen(),
    'formations' => const FormationsScreen(),
    'prayer' => const PrayerScreen(),
    'locations' => const LocationsScreen(),
    'community' => const ImpactGroupsScreen(),
    'testimony' => const TestimoniesScreen(),
    'visitors' => const VisitorJourneyScreen(),
    'plan-visit' => VisitScreen(isMemberConnected: isMemberConnected),
    'about' => const AboutScreen(),
    'invitation' => const InvitationScreen(),
    'give' => const GiveScreen(),
    'registration' => const RegistrationScreen(),
    'terms' => const TermsOfUseScreen(),
    'search' => const AnnouncementSearchScreen(),
    'reading-plan' => const ReadingPlanScreen(),
    'reading-plan-history' => const ReadingPlanHistoryScreen(),
    'bible-reader' => const BibleReaderScreen(),
    'history' => const ReadingHistoryScreen(),
    'reminders' => const ReadingRemindersScreen(),
    'encouragement' => const EncouragementScreen(),
    'personalized-plan' => const PersonalizedReadingPlanScreen(),
    'login' => const MemberLoginScreen(),
    'settings' => const AppSettingsScreen(),
    _ => const AboutScreen(),
  };
  final shell = feature == 'mailbox'
      ? context.findAncestorStateOfType<_HomeShellState>()
      : null;
  Navigator.of(
    context,
  ).push<void>(MaterialPageRoute<void>(builder: (_) => page)).then((_) {
    if (shell != null) {
      unawaited(shell._homeScreenKey.currentState?._loadMailboxNotification());
    }
  });
}

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, this.isMemberConnected = false});

  final bool isMemberConnected;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  bool _photoLoading = false;
  bool _photoSaving = false;
  bool _churchRoleLoading = false;
  bool _churchRoleSaving = false;
  bool _showMemberInformation = false;
  Timer? _churchRoleRefreshTimer;
  Uint8List? _memberPhotoBytes;
  String _churchRole = '';
  String _churchRoleStatus = '';
  Map<String, dynamic>? _memberProfile;
  String _selectedChurchStatus = 'member';
  String _selectedChurchRole = '';
  String _feedback = '';
  String _churchRoleFeedback = '';

  static const items = [
    ('Mon courrier', 'mailbox'),
    ('Paramètres', 'settings'),
    ('Inscription', 'registration'),
    ('A propos', 'about'),
    ('Conditions générales d’utilisation', 'terms'),
  ];

  @override
  void initState() {
    super.initState();
    _restoreIdentifier();
    if (widget.isMemberConnected) {
      unawaited(_loadMemberPhoto());
      unawaited(_loadMemberChurchRole());
      _startChurchRoleRefresh();
    }
  }

  @override
  void didUpdateWidget(covariant ProfileScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!oldWidget.isMemberConnected && widget.isMemberConnected) {
      unawaited(_loadMemberPhoto());
      unawaited(_loadMemberChurchRole());
      _startChurchRoleRefresh();
    } else if (oldWidget.isMemberConnected && !widget.isMemberConnected) {
      _churchRoleRefreshTimer?.cancel();
    }
  }

  void _startChurchRoleRefresh() {
    _churchRoleRefreshTimer?.cancel();
    _churchRoleRefreshTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (!_churchRoleLoading) unawaited(_loadMemberChurchRole());
    });
  }

  Future<void> _restoreIdentifier() async {
    final prefs = await SharedPreferences.getInstance();
    final savedProfile = prefs.getString(_memberProfilePrefsKey);
    if (savedProfile == null) return;
    try {
      final profile = jsonDecode(savedProfile);
      if (profile is! Map) {
        throw const FormatException('Profil membre invalide.');
      }
      final email = profile['email'] is String
          ? (profile['email'] as String).trim()
          : '';
      final phone = profile['phone'] is String
          ? (profile['phone'] as String).trim()
          : '';
      if (mounted) _identifier.text = email.isNotEmpty ? email : phone;
    } on FormatException catch (error, stackTrace) {
      debugPrint('Profil membre enregistré invalide : $error\n$stackTrace');
      if (mounted) {
        setState(() => _feedback = 'Impossible de lire le profil enregistré.');
      }
    }
  }

  Future<void> _login() async {
    if (_identifier.text.trim().isEmpty || _password.text.isEmpty) {
      setState(
        () => _feedback = 'Saisissez votre identifiant et votre mot de passe.',
      );
      return;
    }
    setState(() {
      _busy = true;
      _feedback = '';
    });
    try {
      final data = await _apiRequest(
        '/api/members/login',
        body: {
          'identifier': _identifier.text.trim(),
          'password': _password.text,
        },
      );
      final session = await _persistMemberSession(data);
      if (!mounted) return;
      _password.clear();
      final shell = context.findAncestorStateOfType<_HomeShellState>();
      if (shell != null) unawaited(shell._activateMemberSession(session));
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Connexion réussie.')));
    } catch (error) {
      if (mounted) {
        setState(
          () => _feedback = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _loadMemberPhoto() async {
    if (!widget.isMemberConnected) return;
    setState(() => _photoLoading = true);
    try {
      final prefs = await SharedPreferences.getInstance();
      final memberId = prefs.getInt(_memberIdPrefsKey);
      Uint8List? cachedPhoto;
      try {
        cachedPhoto = await _readMemberPhotoCache(memberId);
      } on FileSystemException catch (error, stackTrace) {
        debugPrint(
          'Impossible de lire la photo de profil hors ligne : '
          '$error\n$stackTrace',
        );
      } on PlatformException catch (error, stackTrace) {
        debugPrint(
          'Impossible d’accéder au cache de la photo de profil : '
          '$error\n$stackTrace',
        );
      } on MissingPluginException catch (error, stackTrace) {
        debugPrint(
          'Le stockage local de la photo de profil est indisponible : '
          '$error\n$stackTrace',
        );
      }
      if (cachedPhoto != null && mounted) {
        setState(() {
          _memberPhotoBytes = cachedPhoto;
          _photoLoading = false;
          _feedback = '';
        });
      }

      final token = prefs.getString(_memberSessionPrefsKey);
      if (token == null || token.isEmpty) {
        if (cachedPhoto != null) return;
        throw Exception('Session membre introuvable. Reconnectez-vous.');
      }
      final response = await http
          .get(
            Uri.parse('$apiUrl/api/members/profile/photo'),
            headers: {'Authorization': 'Bearer $token'},
          )
          .timeout(const Duration(seconds: 15));
      if (response.statusCode == 404) {
        try {
          await _deleteMemberPhotoCache(memberId);
        } on FileSystemException catch (error, stackTrace) {
          debugPrint(
            'Impossible de supprimer la photo de profil en cache : '
            '$error\n$stackTrace',
          );
        } on PlatformException catch (error, stackTrace) {
          debugPrint(
            'Impossible d’accéder au cache de la photo de profil : '
            '$error\n$stackTrace',
          );
        } on MissingPluginException catch (error, stackTrace) {
          debugPrint(
            'Le stockage local de la photo de profil est indisponible : '
            '$error\n$stackTrace',
          );
        }
        if (mounted) setState(() => _memberPhotoBytes = null);
        return;
      }
      if (response.statusCode == 401) {
        throw Exception('Votre session a expiré. Reconnectez-vous.');
      }
      if (response.statusCode != 200) {
        throw Exception(
          'Impossible de charger la photo (${response.statusCode}).',
        );
      }
      final photoBytes = response.bodyBytes;
      if (photoBytes.isEmpty) {
        throw const FormatException('La photo de profil reçue est vide.');
      }
      if (mounted) {
        setState(() {
          _memberPhotoBytes = photoBytes;
          _feedback = '';
        });
      }
      try {
        await _writeMemberPhotoCache(memberId, photoBytes);
      } on FileSystemException catch (error, stackTrace) {
        debugPrint(
          'Impossible d’enregistrer la photo de profil hors ligne : '
          '$error\n$stackTrace',
        );
        if (mounted) {
          setState(() => _feedback = _memberPhotoCacheWarning);
        }
      } on PlatformException catch (error, stackTrace) {
        debugPrint(
          'Impossible d’accéder au cache de la photo de profil : '
          '$error\n$stackTrace',
        );
        if (mounted) {
          setState(() => _feedback = _memberPhotoCacheWarning);
        }
      } on MissingPluginException catch (error, stackTrace) {
        debugPrint(
          'Le stockage local de la photo de profil est indisponible : '
          '$error\n$stackTrace',
        );
        if (mounted) {
          setState(() => _feedback = _memberPhotoCacheWarning);
        }
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => _feedback = _memberPhotoBytes == null
              ? error.toString().replaceFirst('Exception: ', '')
              : 'Photo enregistrée affichée ; actualisation impossible.',
        );
      }
    } finally {
      if (mounted) setState(() => _photoLoading = false);
    }
  }

  Future<void> _loadMemberChurchRole() async {
    if (!widget.isMemberConnected || _churchRoleLoading) return;
    final previousStatus = _churchRoleStatus;
    setState(() => _churchRoleLoading = true);
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedProfile = prefs.getString(_memberProfilePrefsKey);
      if (savedProfile != null) {
        try {
          final decoded = jsonDecode(savedProfile);
          if (decoded is! Map) {
            throw const FormatException(
              'Le profil membre enregistré est invalide.',
            );
          }
          final cachedRole = decoded['churchRole'];
          final cachedRoleStatus = decoded['churchRoleStatus'];
          if (cachedRole is String) {
            final roleStatus = cachedRoleStatus is String
                ? cachedRoleStatus
                : '';
            if (cachedRole != _churchRole || roleStatus != _churchRoleStatus) {
              _applyMemberChurchRole(cachedRole, roleStatus);
            }
          }
          _applyMemberProfile(Map<String, dynamic>.from(decoded));
        } on FormatException catch (error, stackTrace) {
          debugPrint(
            'Impossible de lire la fonction membre enregistrée : '
            '$error\n$stackTrace',
          );
        }
      }

      final token = prefs.getString(_memberSessionPrefsKey);
      if (token == null || token.isEmpty) return;
      final data = await _apiRequest(
        '/api/members/session',
        headers: {'Authorization': 'Bearer $token'},
      );
      if (data is! Map || data['member'] is! Map) {
        throw const FormatException('Le profil membre est invalide.');
      }
      final member = data['member'] as Map;
      _applyMemberProfile(Map<String, dynamic>.from(member));
      if (member['churchRole'] is! String ||
          member['churchRoleStatus'] is! String) {
        throw const FormatException('Le statut de fonction est invalide.');
      }
      final role = member['churchRole'] as String;
      final roleStatus = member['churchRoleStatus'] as String;
      if (role != _churchRole || roleStatus != _churchRoleStatus) {
        _applyMemberChurchRole(role, roleStatus);
      }
      if (roleStatus == 'rejected' && previousStatus != 'rejected' && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Votre demande de fonction a été rejetée. Veuillez vous rapprocher de la direction.',
            ),
          ),
        );
      }
      await prefs.setString(
        _memberProfilePrefsKey,
        jsonEncode(Map<String, dynamic>.from(member)),
      );
    } catch (error) {
      if (mounted) {
        setState(
          () => _churchRoleFeedback = _churchRole.isEmpty
              ? error.toString().replaceFirst('Exception: ', '')
              : 'Fonction enregistrée affichée ; actualisation impossible.',
        );
      }
    } finally {
      if (mounted) setState(() => _churchRoleLoading = false);
    }
  }

  void _applyMemberChurchRole(String role, String roleStatus) {
    if (!mounted) return;
    setState(() {
      _churchRole = role;
      _churchRoleStatus = roleStatus.isEmpty && role.isNotEmpty
          ? 'approved'
          : roleStatus;
      _selectedChurchStatus =
          _churchRoleStatus == 'approved' || _churchRoleStatus == 'pending'
          ? 'servant'
          : 'member';
      _selectedChurchRole = role;
      _churchRoleFeedback = '';
    });
  }

  void _applyMemberProfile(Map<String, dynamic> profile) {
    if (!mounted) return;
    setState(() => _memberProfile = profile);
  }

  String _profileValue(String key) {
    final value = _memberProfile?[key];
    return value is String ? value.trim() : '';
  }

  Future<void> _editMemberProfile() async {
    final firstName = TextEditingController(text: _profileValue('firstName'));
    final lastName = TextEditingController(text: _profileValue('lastName'));
    final phone = TextEditingController(text: _profileValue('phone'));
    final email = TextEditingController(text: _profileValue('email'));
    final address = TextEditingController(text: _profileValue('address'));
    final city = TextEditingController(text: _profileValue('city'));
    final district = TextEditingController(text: _profileValue('district'));
    final formKey = GlobalKey<FormState>();

    final saved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Mes informations'),
        content: SizedBox(
          width: 420,
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextFormField(
                    key: const ValueKey('profile-edit-first-name'),
                    controller: firstName,
                    decoration: const InputDecoration(labelText: 'Prénom'),
                    validator: (value) => value == null || value.trim().isEmpty
                        ? 'Champ obligatoire'
                        : null,
                  ),
                  TextFormField(
                    key: const ValueKey('profile-edit-last-name'),
                    controller: lastName,
                    decoration: const InputDecoration(labelText: 'Nom'),
                    validator: (value) => value == null || value.trim().isEmpty
                        ? 'Champ obligatoire'
                        : null,
                  ),
                  TextFormField(
                    key: const ValueKey('profile-edit-phone'),
                    controller: phone,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(labelText: 'Téléphone'),
                    validator: (value) =>
                        value == null ||
                            value.replaceAll(RegExp(r'\D'), '').length < 8
                        ? 'Saisissez un numéro valide'
                        : null,
                  ),
                  TextFormField(
                    key: const ValueKey('profile-edit-email'),
                    controller: email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Adresse e-mail',
                    ),
                    validator: (value) {
                      final text = value?.trim() ?? '';
                      return text.isEmpty ||
                              RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
                                  .hasMatch(text)
                          ? null
                          : 'Adresse e-mail invalide';
                    },
                  ),
                  TextFormField(
                    key: const ValueKey('profile-edit-address'),
                    controller: address,
                    decoration: const InputDecoration(labelText: 'Adresse'),
                  ),
                  TextFormField(
                    key: const ValueKey('profile-edit-city'),
                    controller: city,
                    decoration: const InputDecoration(labelText: 'Ville'),
                  ),
                  TextFormField(
                    key: const ValueKey('profile-edit-district'),
                    controller: district,
                    decoration: const InputDecoration(
                      labelText: 'Arrondissement / quartier',
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            key: const ValueKey('profile-edit-save'),
            onPressed: () {
              if (formKey.currentState?.validate() ?? false) {
                Navigator.pop(dialogContext, true);
              }
            },
            child: const Text('Enregistrer'),
          ),
        ],
      ),
    );

    if (saved != true || !mounted) {
      for (final controller in [
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        district,
      ]) {
        controller.dispose();
      }
      return;
    }

    setState(() => _busy = true);
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_memberSessionPrefsKey);
      if (token == null || token.isEmpty) {
        throw Exception('Session membre introuvable. Reconnectez-vous.');
      }
      final data = await _apiRequest(
        '/api/members/profile',
        body: {
          'firstName': firstName.text.trim(),
          'lastName': lastName.text.trim(),
          'phone': phone.text.trim(),
          'email': email.text.trim(),
          'address': address.text.trim(),
          'city': city.text.trim(),
          'district': district.text.trim(),
        },
        headers: {'Authorization': 'Bearer $token'},
        method: 'PATCH',
      );
      if (data is! Map || data['success'] != true || data['member'] is! Map) {
        throw const FormatException(
          'La réponse de mise à jour du profil est invalide.',
        );
      }
      final profile = Map<String, dynamic>.from(data['member'] as Map);
      await prefs.setString(_memberProfilePrefsKey, jsonEncode(profile));
      if (!mounted) return;
      _applyMemberProfile(profile);
      _showFormAlert(context, 'Informations mises à jour.', success: true);
    } catch (error) {
      if (mounted) {
        _showFormAlert(
          context,
          error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      for (final controller in [
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        district,
      ]) {
        controller.dispose();
      }
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _saveMemberChurchRole() async {
    if (_churchRoleStatus == 'approved') return;
    final requestedRole = _selectedChurchStatus == 'servant'
        ? _selectedChurchRole
        : '';
    if (_selectedChurchStatus == 'servant' && requestedRole.isEmpty) {
      setState(
        () =>
            _churchRoleFeedback = 'Sélectionnez un département pour continuer.',
      );
      return;
    }

    setState(() {
      _churchRoleSaving = true;
      _churchRoleFeedback = '';
    });
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_memberSessionPrefsKey);
      if (token == null || token.isEmpty) {
        throw Exception('Session membre introuvable. Reconnectez-vous.');
      }
      final data = await _apiRequest(
        '/api/members/profile/church-role',
        body: {'churchRole': requestedRole},
        headers: {'Authorization': 'Bearer $token'},
      );
      if (data is! Map ||
          data['success'] != true ||
          data['churchRole'] is! String ||
          data['churchRoleStatus'] is! String) {
        throw const FormatException(
          'La réponse de mise à jour du statut est invalide.',
        );
      }
      final savedRole = data['churchRole'] as String;
      final savedStatus = data['churchRoleStatus'] as String;
      if (mounted) {
        setState(() {
          _churchRole = savedRole;
          _churchRoleStatus = savedStatus;
          _selectedChurchRole = savedRole;
          _selectedChurchStatus = savedRole.isEmpty ? 'member' : 'servant';
          _churchRoleFeedback = savedStatus == 'pending'
              ? ''
              : 'Demande annulée.';
        });
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => _churchRoleFeedback = error.toString().replaceFirst(
            'Exception: ',
            '',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _churchRoleSaving = false);
    }
  }

  Widget _buildChurchRoleSection(ColorScheme colors) {
    final isApproved = _churchRoleStatus == 'approved';
    final displayedChurchRole =
        _selectedChurchStatus == 'servant' && _selectedChurchRole.isNotEmpty
        ? _selectedChurchRole
        : _churchRole;
    final roleOptions = [
      ..._memberChurchRoles,
      if (_selectedChurchRole.isNotEmpty &&
          !_memberChurchRoles.contains(_selectedChurchRole))
        _selectedChurchRole,
    ];
    final canSave =
        !_churchRoleLoading &&
        !_churchRoleSaving &&
        !isApproved &&
        (_selectedChurchStatus == 'servant'
            ? _selectedChurchRole.isNotEmpty &&
                  (_churchRoleStatus != 'pending' ||
                      _selectedChurchRole != _churchRole)
            : _churchRoleStatus == 'pending' ||
                  (_churchRoleStatus == 'rejected' && _churchRole.isNotEmpty));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Ma fonction',
                style: TextStyle(
                  color: colors.onSurface,
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            IconButton(
              key: const ValueKey('profile-refresh-church-role'),
              tooltip: 'Actualiser mon statut',
              onPressed: _churchRoleLoading ? null : _loadMemberChurchRole,
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (_churchRoleLoading && displayedChurchRole.isEmpty)
          const LinearProgressIndicator()
        else ...[
          if (_churchRoleLoading) const LinearProgressIndicator(),
          if (displayedChurchRole.isNotEmpty)
            Container(
              key: const ValueKey('profile-church-role-highlight'),
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: colors.primaryContainer,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.volunteer_activism_outlined,
                    color: colors.onPrimaryContainer,
                    size: 26,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _churchRoleStatus == 'approved'
                              ? 'SERVITEUR'
                              : _churchRoleStatus == 'pending'
                              ? 'EN ATTENTE'
                              : _churchRoleStatus == 'rejected'
                              ? 'REFUSÉE'
                              : 'FONCTION',
                          style: TextStyle(
                            color: colors.onPrimaryContainer,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.6,
                          ),
                        ),
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                displayedChurchRole,
                                key: const ValueKey('profile-church-role-name'),
                                style: TextStyle(
                                  color: colors.onPrimaryContainer,
                                  fontSize: 26,
                                  fontWeight: FontWeight.w800,
                                  height: 1.15,
                                ),
                              ),
                            ),
                            if (isApproved)
                              const Padding(
                                padding: EdgeInsets.only(left: 6),
                                child: Icon(
                                  Icons.verified,
                                  key: ValueKey('profile-church-role-verified'),
                                  color: Color(0xFF1D9BF0),
                                  size: 22,
                                  semanticLabel: 'Fonction vérifiée',
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          if (!isApproved) ...[
            DropdownButtonFormField<String>(
              key: const ValueKey('profile-church-status'),
              initialValue: _selectedChurchStatus,
              decoration: const InputDecoration(labelText: 'Statut'),
              items: const [
                DropdownMenuItem(value: 'member', child: Text('Membre')),
                DropdownMenuItem(value: 'servant', child: Text('Serviteur')),
              ],
              onChanged: _churchRoleSaving
                  ? null
                  : (value) => setState(() {
                      _selectedChurchStatus = value ?? 'member';
                      if (value == 'member') _selectedChurchRole = '';
                      _churchRoleFeedback = '';
                    }),
            ),
            if (_selectedChurchStatus == 'servant') ...[
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                key: const ValueKey('profile-church-department'),
                initialValue: _selectedChurchRole.isEmpty
                    ? null
                    : _selectedChurchRole,
                decoration: const InputDecoration(labelText: 'Fonction'),
                items: roleOptions
                    .map(
                      (role) =>
                          DropdownMenuItem(value: role, child: Text(role)),
                    )
                    .toList(),
                onChanged: _churchRoleSaving
                    ? null
                    : (value) =>
                          setState(() => _selectedChurchRole = value ?? ''),
              ),
            ],
            if (_churchRoleStatus == 'pending')
              const Padding(
                padding: EdgeInsets.only(top: 8),
                child: Text(
                  'En attente de validation.',
                  key: ValueKey('profile-church-role-pending'),
                ),
              ),
            if (_churchRoleStatus == 'rejected')
              const Padding(
                padding: EdgeInsets.only(top: 8),
                child: Text(
                  'Votre demande de fonction a été rejetée. Veuillez vous rapprocher de la direction.',
                  key: ValueKey('profile-church-role-rejected'),
                ),
              ),
            const SizedBox(height: 10),
            if (canSave || _churchRoleSaving)
              FilledButton(
                key: const ValueKey('profile-save-church-role'),
                onPressed: canSave ? _saveMemberChurchRole : null,
                child: Text(
                  _churchRoleSaving
                      ? 'Envoi…'
                      : _selectedChurchStatus == 'member'
                      ? 'Annuler la demande'
                      : _churchRoleStatus == 'pending'
                      ? 'Modifier la demande'
                      : 'Envoyer la demande',
                ),
              ),
          ],
        ],
        if (_churchRoleFeedback.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              _churchRoleFeedback,
              key: const ValueKey('profile-church-role-feedback'),
              style: TextStyle(
                color: _churchRoleFeedback.startsWith('Demande ')
                    ? colors.primary
                    : colors.error,
              ),
            ),
          ),
      ],
    );
  }

  Future<void> _changeMemberPhoto() async {
    XFile? photo;
    try {
      photo = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 1200,
      );
    } on PlatformException catch (error) {
      if (mounted) {
        setState(
          () => _feedback =
              'Impossible d’ouvrir la galerie : ${error.message ?? 'erreur inconnue'}',
        );
      }
      return;
    }
    if (photo == null) return;

    setState(() {
      _photoSaving = true;
      _feedback = '';
    });
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_memberSessionPrefsKey);
      if (token == null || token.isEmpty) {
        throw Exception('Session membre introuvable. Reconnectez-vous.');
      }
      final photoBytes = await photo.readAsBytes();
      final data = await _apiMultipartRequest(
        '/api/members/profile/photo',
        fields: const {},
        profilePhoto: photo,
        headers: {'Authorization': 'Bearer $token'},
      );
      if (data is! Map || data['success'] != true) {
        throw const FormatException(
          'La réponse de mise à jour de la photo est invalide.',
        );
      }
      var photoFeedback = 'Photo de profil mise à jour.';
      try {
        await _writeMemberPhotoCache(
          prefs.getInt(_memberIdPrefsKey),
          photoBytes,
        );
      } on FileSystemException catch (error, stackTrace) {
        debugPrint(
          'Impossible d’enregistrer la photo de profil hors ligne : '
          '$error\n$stackTrace',
        );
        photoFeedback = _memberPhotoCacheWarning;
      } on PlatformException catch (error, stackTrace) {
        debugPrint(
          'Impossible d’accéder au cache de la photo de profil : '
          '$error\n$stackTrace',
        );
        photoFeedback = _memberPhotoCacheWarning;
      } on MissingPluginException catch (error, stackTrace) {
        debugPrint(
          'Le stockage local de la photo de profil est indisponible : '
          '$error\n$stackTrace',
        );
        photoFeedback = _memberPhotoCacheWarning;
      }
      if (mounted) {
        setState(() {
          _memberPhotoBytes = photoBytes;
          _feedback = photoFeedback;
        });
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => _feedback = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _photoSaving = false);
    }
  }

  @override
  void dispose() {
    _churchRoleRefreshTimer?.cancel();
    _identifier.dispose();
    _password.dispose();
    super.dispose();
  }

  bool get _isMemberConnected =>
      widget.isMemberConnected ||
      (context
              .findAncestorStateOfType<_HomeShellState>()
              ?._memberSessionActive ??
          false);

  Future<void> _signOut() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Se déconnecter ?'),
        content: const Text(
          'Voulez-vous vraiment vous déconnecter de l’application ?',
        ),
        actions: [
          TextButton(
            key: const ValueKey('profile-logout-cancel'),
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            key: const ValueKey('profile-logout-confirm'),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Se déconnecter'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    final shell = context.findAncestorStateOfType<_HomeShellState>();
    if (shell != null) await shell._logout();
  }

  void _toggleMemberInformation() {
    setState(() => _showMemberInformation = !_showMemberInformation);
  }

  Widget _profileDetail(String label, String value) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 150,
          child: Text(
            label,
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
        ),
        Expanded(child: Text(value.isEmpty ? 'Non renseigné' : value)),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: const EgcAppBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 20, 18, 20),
        children: [
          Container(
            color: colors.surfaceContainerLow,
            padding: const EdgeInsets.fromLTRB(20, 30, 20, 40),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: colors.surface,
                    border: Border.all(color: colors.outlineVariant),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: _isMemberConnected
                      ? Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Center(
                              child: Column(
                                children: [
                                  SizedBox(
                                    width: 116,
                                    height: 116,
                                    child: _memberPhotoBytes != null
                                        ? ClipOval(
                                            child: Image.memory(
                                              _memberPhotoBytes!,
                                              key: ValueKey(
                                                _memberPhotoBytes.hashCode,
                                              ),
                                              fit: BoxFit.cover,
                                              errorBuilder: (_, _, _) =>
                                                  const Icon(
                                                    Icons.broken_image_outlined,
                                                    size: 52,
                                                  ),
                                            ),
                                          )
                                        : _photoLoading
                                        ? const Center(
                                            child: CircularProgressIndicator(),
                                          )
                                        : CircleAvatar(
                                            backgroundColor:
                                                colors.surfaceContainerHigh,
                                            child: Icon(
                                              Icons.person_outline,
                                              size: 52,
                                              color: colors.onSurfaceVariant,
                                            ),
                                          ),
                                  ),
                                  const SizedBox(height: 10),
                                  OutlinedButton.icon(
                                    key: const ValueKey(
                                      'profile-change-member-photo',
                                    ),
                                    onPressed: _photoSaving || _photoLoading
                                        ? null
                                        : _changeMemberPhoto,
                                    icon: const Icon(
                                      Icons.photo_camera_outlined,
                                    ),
                                    label: Text(
                                      _photoSaving
                                          ? 'Mise à jour…'
                                          : _memberPhotoBytes == null
                                          ? 'Ajouter ma photo'
                                          : 'Modifier ma photo',
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (_feedback.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              Text(
                                _feedback,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: _memberPhotoBytes == null
                                      ? colors.error
                                      : colors.primary,
                                ),
                              ),
                            ],
                            const SizedBox(height: 14),
                            OutlinedButton.icon(
                              key: const ValueKey('profile-toggle-information'),
                              onPressed: _toggleMemberInformation,
                              icon: Icon(
                                _showMemberInformation
                                    ? Icons.expand_less
                                    : Icons.expand_more,
                              ),
                              label: Text(
                                _showMemberInformation
                                    ? 'Masquer mes informations'
                                    : 'Mes informations',
                              ),
                            ),
                            if (_showMemberInformation) ...[
                              const SizedBox(height: 8),
                              if (_memberProfile == null)
                                const LinearProgressIndicator()
                              else ...[
                                _profileDetail(
                                  'Prénom',
                                  _profileValue('firstName'),
                                ),
                                _profileDetail(
                                  'Nom',
                                  _profileValue('lastName'),
                                ),
                                _profileDetail(
                                  'Téléphone',
                                  _profileValue('phone'),
                                ),
                                _profileDetail(
                                  'Adresse e-mail',
                                  _profileValue('email'),
                                ),
                                _profileDetail(
                                  'Adresse',
                                  _profileValue('address'),
                                ),
                                _profileDetail('Ville', _profileValue('city')),
                                _profileDetail(
                                  'Arrondissement / quartier',
                                  _profileValue('district'),
                                ),
                                const SizedBox(height: 8),
                                OutlinedButton.icon(
                                  key: const ValueKey(
                                    'profile-edit-information',
                                  ),
                                  onPressed: _busy ? null : _editMemberProfile,
                                  icon: const Icon(Icons.edit_outlined),
                                  label: const Text(
                                    'Modifier mes informations',
                                  ),
                                ),
                              ],
                            ],
                            const SizedBox(height: 14),
                            _buildChurchRoleSection(colors),
                            const SizedBox(height: 14),
                            Text(
                              'Connecté',
                              style: TextStyle(
                                color: colors.onSurface,
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 14),
                            FilledButton(
                              key: const ValueKey('profile-logout'),
                              onPressed: _signOut,
                              child: const Text('Se déconnecter'),
                            ),
                          ],
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(
                              'Connexion membre',
                              style: TextStyle(
                                color: colors.onSurface,
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 12),
                            TextField(
                              key: const ValueKey('profile-login-identifier'),
                              controller: _identifier,
                              keyboardType: TextInputType.emailAddress,
                              decoration: const InputDecoration(
                                labelText: 'Identifiant (téléphone ou e-mail)',
                                border: OutlineInputBorder(),
                              ),
                            ),
                            const SizedBox(height: 12),
                            TextField(
                              key: const ValueKey('profile-login-password'),
                              controller: _password,
                              obscureText: true,
                              onSubmitted: (_) {
                                if (!_busy) _login();
                              },
                              decoration: const InputDecoration(
                                labelText: 'Mot de passe',
                                border: OutlineInputBorder(),
                              ),
                            ),
                            if (_feedback.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              Text(
                                _feedback,
                                style: const TextStyle(color: Colors.red),
                              ),
                            ],
                            const SizedBox(height: 14),
                            FilledButton(
                              key: const ValueKey('profile-login-submit'),
                              onPressed: _busy ? null : _login,
                              child: Text(
                                _busy ? 'Connexion...' : 'Se connecter',
                              ),
                            ),
                          ],
                        ),
                ),
                const SizedBox(height: 18),
                for (final item in items)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Material(
                      color: colors.surface,
                      borderRadius: BorderRadius.circular(14),
                      child: InkWell(
                        onTap: () => _openFeature(context, item.$2),
                        borderRadius: BorderRadius.circular(14),
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 62),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 18,
                            vertical: 16,
                          ),
                          decoration: BoxDecoration(
                            border: Border.all(color: colors.outlineVariant),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  item.$1,
                                  style: TextStyle(
                                    color: colors.onSurface,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ),
                              const Icon(
                                Icons.arrow_forward_ios,
                                color: egcGold,
                                size: 16,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class AppSettingsScreen extends StatefulWidget {
  const AppSettingsScreen({super.key, this.settings});

  final EgcAppSettings? settings;

  @override
  State<AppSettingsScreen> createState() => _AppSettingsScreenState();
}

class _AppSettingsScreenState extends State<AppSettingsScreen> {
  EgcAppSettings get _settings =>
      widget.settings ?? _EgcAppSettingsScope.of(context);

  Future<void> _save(Future<void> Function() update) async {
    try {
      await update();
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible d’enregistrer les paramètres : $error\n$stackTrace',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Impossible d’enregistrer ce réglage sur l’appareil.'),
        ),
      );
    }
  }

  Future<Color?> _pickColor(Color initialColor) async {
    var selectedColor = HSVColor.fromColor(initialColor);
    return showDialog<Color>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) {
          final selected = selectedColor.toColor();
          return AlertDialog(
            title: const Text('Choisir une couleur'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final color in homeCarouselColorSwatches)
                        InkWell(
                          key: ValueKey(
                            'settings-color-swatch-${color.toARGB32()}',
                          ),
                          onTap: () => setDialogState(
                            () => selectedColor = HSVColor.fromColor(color),
                          ),
                          customBorder: const CircleBorder(),
                          child: Container(
                            width: 32,
                            height: 32,
                            decoration: BoxDecoration(
                              color: color,
                              shape: BoxShape.circle,
                              border: Border.all(
                                color: selected == color
                                    ? Theme.of(context).colorScheme.onSurface
                                    : Theme.of(context)
                                          .colorScheme
                                          .outlineVariant,
                                width: selected == color ? 2.5 : 1,
                              ),
                            ),
                            child: selected == color
                                ? Icon(
                                    Icons.check,
                                    size: 18,
                                    color: _contrastingForeground(color),
                                  )
                                : null,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Text('Teinte', style: Theme.of(context).textTheme.labelLarge),
                  Slider(
                    key: const ValueKey('settings-color-hue'),
                    value: selectedColor.hue,
                    min: 0,
                    max: 360,
                    divisions: 36,
                    activeColor: selected,
                    onChanged: (value) => setDialogState(
                      () => selectedColor = selectedColor.withHue(value),
                    ),
                  ),
                  Text(
                    'Luminosité',
                    style: Theme.of(context).textTheme.labelLarge,
                  ),
                  Slider(
                    key: const ValueKey('settings-color-brightness'),
                    value: selectedColor.value,
                    min: 0.25,
                    max: 1,
                    divisions: 15,
                    activeColor: selected,
                    onChanged: (value) => setDialogState(
                      () => selectedColor = selectedColor.withValue(value),
                    ),
                  ),
                  Align(
                    alignment: Alignment.center,
                    child: Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: selected,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: Theme.of(context).colorScheme.outlineVariant,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext),
                child: const Text('Annuler'),
              ),
              FilledButton(
                onPressed: () => Navigator.pop(dialogContext, selected),
                child: const Text('Appliquer'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _chooseAndSaveColor(
    Color initialColor,
    Future<void> Function(Color color) onSelected,
  ) async {
    final selected = await _pickColor(initialColor);
    if (selected != null) await _save(() => onSelected(selected));
  }

  Future<void> confirmReset() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Rétablir les réglages par défaut ?'),
        content: const Text(
          'Les couleurs, tailles, animations et l’ordre des rubriques '
          'seront réinitialisés. Les données de votre compte ne seront pas modifiées.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            key: const ValueKey('settings-confirm-reset'),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Rétablir'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await _settings.resetToDefaults();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Réglages par défaut rétablis.')),
      );
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de rétablir les paramètres par défaut : $error\n$stackTrace',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Impossible d’enregistrer la réinitialisation.'),
        ),
      );
    }
  }

  Widget _group(String title, List<Widget> children) => Card(
    margin: EdgeInsets.zero,
    child: Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: Theme.of(context).textTheme.titleMedium
                ?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          ...children,
        ],
      ),
    ),
  );

  Widget colorControl(
    String label,
    Color color,
    Future<void> Function(Color color) onSelected, {
    Key? key,
  }) => ListTile(
    contentPadding: EdgeInsets.zero,
    title: Text(label),
    trailing: OutlinedButton(
      key: key,
      onPressed: () => _chooseAndSaveColor(color, onSelected),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 20,
            height: 20,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
              border: Border.all(color: Theme.of(context).colorScheme.outline),
            ),
          ),
          const SizedBox(width: 8),
          const Text('Choisir'),
        ],
      ),
    ),
  );

  Widget paletteChoice(_EgcThemePalette palette) {
    final selected =
        _settings.primaryColor == palette.primary &&
        _settings.secondaryColor == palette.secondary &&
        _settings.statisticsBackgroundColor == palette.statisticsBackground;
    return SizedBox(
      width: 158,
      child: Material(
        color: selected
            ? Theme.of(context).colorScheme.primary.withValues(alpha: 0.08)
            : Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          key: ValueKey('settings-palette-${palette.name}'),
          onTap: () => _save(() => _settings._applyPalette(palette)),
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              border: Border.all(
                color: selected
                    ? Theme.of(context).colorScheme.primary
                    : Theme.of(context).colorScheme.outlineVariant,
                width: selected ? 1.5 : 1,
              ),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  children: [
                    _paletteDot(palette.primary),
                    _paletteDot(palette.secondary),
                    _paletteDot(palette.statisticsBackground),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  palette.name,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _paletteDot(Color color) => Container(
    width: 16,
    height: 16,
    decoration: BoxDecoration(
      color: color,
      shape: BoxShape.circle,
      border: Border.all(color: const Color(0x1F17243B)),
    ),
  );

  Widget _sectionColorOptions((String, IconData, String, String) feature) {
    final selectedColor = _settings.featureColor(feature.$3);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 12, 12),
      child: Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 4,
        runSpacing: 4,
        children: [
          for (final color in _featureColorSwatches)
            IconButton(
              tooltip: 'Sélectionner cette couleur',
              onPressed: () =>
                  _save(() => _settings.setFeatureColor(feature.$3, color)),
              icon: Container(
                width: 22,
                height: 22,
                decoration: BoxDecoration(
                  color: color,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: selectedColor == color
                        ? Theme.of(context).colorScheme.onSurface
                        : Theme.of(context).colorScheme.outlineVariant,
                    width: selectedColor == color ? 2 : 1,
                  ),
                ),
              ),
            ),
          TextButton(
            onPressed: () => _chooseAndSaveColor(
              selectedColor,
              (color) => _settings.setFeatureColor(feature.$3, color),
            ),
            child: const Text('Personnaliser'),
          ),
        ],
      ),
    );
  }

  List<(String, IconData, String, String)> get _orderedFeatures {
    final byId = {
      for (final feature in HomeScreen.features) feature.$3: feature,
    };
    return _settings.featureOrder
        .map((id) => byId[id])
        .whereType<(String, IconData, String, String)>()
        .toList();
  }

  Widget featureOrderControls() {
    final features = _orderedFeatures;
    return ReorderableListView.builder(
      key: const ValueKey('settings-feature-order-list'),
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      buildDefaultDragHandles: false,
      itemCount: features.length,
      onReorderItem: (oldIndex, newIndex) {
        final order = List<String>.of(_settings.featureOrder);
        final moved = order.removeAt(oldIndex);
        order.insert(newIndex, moved);
        _save(() => _settings.setFeatureOrder(order));
      },
      itemBuilder: (context, index) {
        final feature = features[index];
        final showImage = _settings.showsFeatureImage(feature.$3);
        return Card(
          key: ValueKey('settings-feature-${feature.$3}'),
          margin: const EdgeInsets.only(bottom: 8),
          child: Column(
            children: [
              ListTile(
                leading: Icon(feature.$2),
                title: Text(feature.$1),
                trailing: ReorderableDragStartListener(
                  index: index,
                  child: const Icon(Icons.drag_handle),
                ),
              ),
              SwitchListTile(
                key: ValueKey('settings-feature-image-${feature.$3}'),
                contentPadding: const EdgeInsets.symmetric(horizontal: 16),
                title: const Text('Afficher l’image'),
                subtitle: Text(
                  showImage
                      ? 'L’image de la rubrique est affichée.'
                      : 'L’image est remplacée par une couleur.',
                ),
                value: showImage,
                onChanged: (value) =>
                    _save(() => _settings.setFeatureImage(feature.$3, value)),
              ),
              if (!showImage) _sectionColorOptions(feature),
            ],
          ),
        );
      },
    );
  }

  Widget homeLayoutControls() {
    const labels = {
      'features-first': 'Rubriques — premier groupe',
      'statistics': 'Statistiques',
      'features-second': 'Rubriques — deuxième groupe',
    };
    return ReorderableListView.builder(
      key: const ValueKey('settings-home-layout-list'),
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      buildDefaultDragHandles: false,
      itemCount: _settings.homeBlockOrder.length,
      onReorderItem: (oldIndex, newIndex) {
        final order = List<String>.of(_settings.homeBlockOrder);
        final moved = order.removeAt(oldIndex);
        order.insert(newIndex, moved);
        _save(() => _settings.setHomeBlockOrder(order));
      },
      itemBuilder: (context, index) {
        final id = _settings.homeBlockOrder[index];
        return Card(
          key: ValueKey('settings-home-layout-$id'),
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            title: Text(labels[id]!),
            trailing: ReorderableDragStartListener(
              index: index,
              child: const Icon(Icons.drag_handle),
            ),
          ),
        );
      },
    );
  }

  Widget statisticOrderControls() {
    const labels = {
      'reading-plan': 'Plan de lecture',
      'app-shares': 'Partage de l’application',
      'bible-reading': 'Lecture de la Bible',
    };
    return ReorderableListView.builder(
      key: const ValueKey('settings-statistic-order-list'),
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      buildDefaultDragHandles: false,
      itemCount: _settings.statisticOrder.length,
      onReorderItem: (oldIndex, newIndex) {
        final order = List<String>.of(_settings.statisticOrder);
        final moved = order.removeAt(oldIndex);
        order.insert(newIndex, moved);
        _save(() => _settings.setStatisticOrder(order));
      },
      itemBuilder: (context, index) {
        final id = _settings.statisticOrder[index];
        return Card(
          key: ValueKey('settings-statistic-order-$id'),
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            title: Text(labels[id]!),
            trailing: ReorderableDragStartListener(
              index: index,
              child: const Icon(Icons.drag_handle),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Paramètres')),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        _group('Taille des éléments', [
          _AppSettingsSlider(
            key: const ValueKey('settings-text-scale'),
            title: 'Taille des écrits',
            value: _settings.textScale,
            min: 0.7,
            max: 1.4,
            divisions: 14,
            onChangeEnd: _settings.setTextScale,
          ),
          _AppSettingsSlider(
            key: const ValueKey('settings-section-scale'),
            title: 'Taille des rubriques',
            value: _settings.sectionScale,
            min: 0.75,
            max: 1.4,
            divisions: 13,
            onChangeEnd: _settings.setSectionScale,
          ),
          _AppSettingsSlider(
            key: const ValueKey('settings-statistics-scale'),
            title: 'Taille des cartes statistiques',
            value: _settings.statisticsScale,
            min: 0.75,
            max: 1.4,
            divisions: 13,
            onChangeEnd: _settings.setStatisticsScale,
          ),
        ]),
      ],
    ),
  );
}

class _AppSettingsSlider extends StatefulWidget {
  const _AppSettingsSlider({
    required this.title,
    required this.value,
    required this.min,
    required this.max,
    required this.divisions,
    required this.onChangeEnd,
    super.key,
  });

  final String title;
  final double value;
  final double min;
  final double max;
  final int divisions;
  final Future<void> Function(double value) onChangeEnd;

  @override
  State<_AppSettingsSlider> createState() => _AppSettingsSliderState();
}

class _AppSettingsSliderState extends State<_AppSettingsSlider> {
  late double _value = widget.value;

  @override
  void didUpdateWidget(covariant _AppSettingsSlider oldWidget) {
    super.didUpdateWidget(oldWidget);
    _value = widget.value;
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          Expanded(child: Text(widget.title)),
          Text(
            '${(_value * 100).round()} %',
            style: TextStyle(color: Theme.of(context).colorScheme.primary),
          ),
        ],
      ),
      Slider(
        value: _value,
        min: widget.min,
        max: widget.max,
        divisions: widget.divisions,
        onChanged: (value) => setState(() => _value = value),
        onChangeEnd: (value) => widget.onChangeEnd(value),
      ),
    ],
  );
}

Future<dynamic> _apiRequest(
  String path, {
  Object? body,
  String? method,
  Map<String, String>? headers,
}) async {
  final uri = Uri.parse('$apiUrl$path');
  late final http.Response response;
  try {
    response = method == 'DELETE'
        ? await http
              .delete(uri, headers: headers)
              .timeout(const Duration(seconds: 12))
        : method == 'PUT'
        ? await http
              .put(
                uri,
                headers: {'Content-Type': 'application/json', ...?headers},
                body: jsonEncode(body),
              )
              .timeout(const Duration(seconds: 12))
        : method == 'PATCH'
        ? await http
              .patch(
                uri,
                headers: {'Content-Type': 'application/json', ...?headers},
                body: jsonEncode(body),
              )
              .timeout(const Duration(seconds: 12))
        : body == null
        ? await http
              .get(uri, headers: headers)
              .timeout(const Duration(seconds: 12))
        : await http
              .post(
                uri,
                headers: {'Content-Type': 'application/json', ...?headers},
                body: jsonEncode(body),
              )
              .timeout(const Duration(seconds: 12));
  } on SocketException catch (error, stackTrace) {
    debugPrint('Connexion API indisponible : $error\n$stackTrace');
    throw Exception(
      'Connexion Internet requise. Vérifiez votre connexion et réessayez.',
    );
  } on TimeoutException catch (error, stackTrace) {
    debugPrint('Délai dépassé lors de la requête API : $error\n$stackTrace');
    throw Exception('Le serveur ne répond pas. Réessayez plus tard.');
  } on http.ClientException catch (error, stackTrace) {
    debugPrint('Requête API impossible : $error\n$stackTrace');
    throw Exception(
      'Connexion Internet requise. Vérifiez votre connexion et réessayez.',
    );
  }
  dynamic data;
  try {
    data = jsonDecode(response.body);
  } on FormatException {
    data = null;
  }
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw Exception(
      data is Map
          ? data['message'] ?? 'Une erreur est survenue.'
          : 'Une erreur est survenue.',
    );
  }
  return data;
}

class _MemberContext {
  const _MemberContext({required this.token, required this.profile});

  final String? token;
  final Map<String, dynamic>? profile;

  bool get isAuthenticated => token != null && token!.isNotEmpty;

  Map<String, String> get headers =>
      isAuthenticated ? {'Authorization': 'Bearer $token'} : const {};
}

Future<_MemberContext> _loadMemberContext() async {
  final prefs = await SharedPreferences.getInstance();
  final token = prefs.getString(_memberSessionPrefsKey);
  final savedProfile = prefs.getString(_memberProfilePrefsKey);
  if (savedProfile == null) {
    return _MemberContext(token: token, profile: null);
  }
  final decoded = jsonDecode(savedProfile);
  if (decoded is! Map) {
    throw const FormatException('Le profil membre enregistré est invalide.');
  }
  return _MemberContext(
    token: token,
    profile: Map<String, dynamic>.from(decoded),
  );
}

void _prefillMemberField(
  TextEditingController controller,
  Map<String, dynamic>? profile,
  String key,
) {
  final value = profile?[key];
  if (controller.text.trim().isEmpty && value is String) {
    controller.text = value;
  }
}

bool _sameMemberDataValue(Object? first, Object? second) =>
    jsonEncode(first) == jsonEncode(second);

Map<String, dynamic> _decodeMemberDataMap(String? encoded) {
  if (encoded == null) return {};
  final decoded = jsonDecode(encoded);
  if (decoded is! Map) {
    throw const FormatException(
      'Les données de synchronisation sont invalides.',
    );
  }
  return Map<String, dynamic>.from(decoded);
}

Future<void> _writeMemberPreference(
  SharedPreferences prefs,
  String key,
  Object value,
) async {
  if (value is String) {
    await prefs.setString(key, value);
  } else if (value is bool) {
    await prefs.setBool(key, value);
  } else if (value is int) {
    await prefs.setInt(key, value);
  } else if (value is double) {
    await prefs.setDouble(key, value);
  } else if (value is List && value.every((item) => item is String)) {
    await prefs.setStringList(key, value.cast<String>());
  } else {
    throw const FormatException(
      'Une donnée de progression a un format invalide.',
    );
  }
}

Future<void> _syncMemberAppData() async {
  final prefs = await SharedPreferences.getInstance();
  final token = prefs.getString(_memberSessionPrefsKey);
  final memberId = prefs.getInt(_memberIdPrefsKey);
  if (token == null || token.isEmpty || memberId == null) {
    throw StateError(
      'Une session membre est requise pour synchroniser les progrès.',
    );
  }
  final headers = {'Authorization': 'Bearer $token'};
  final rawRemote = await _apiRequest(
    '/api/members/app-data',
    headers: headers,
  );
  if (rawRemote is! Map || rawRemote['entries'] is! List) {
    throw const FormatException('La réponse de synchronisation est invalide.');
  }
  final remote = <String, Map<String, dynamic>>{};
  for (final rawEntry in rawRemote['entries'] as List) {
    if (rawEntry is! Map ||
        rawEntry['key'] is! String ||
        rawEntry['updatedAt'] is! int) {
      throw const FormatException('Une entrée synchronisée est invalide.');
    }
    final key = rawEntry['key'] as String;
    if (!_memberAppDataKeyPattern.hasMatch(key)) {
      throw const FormatException(
        'Une clé de progression synchronisée est invalide.',
      );
    }
    remote[key] = Map<String, dynamic>.from(rawEntry);
  }

  final previousOwner = prefs.getInt(_memberAppDataOwnerPrefsKey);
  final sameOwner = previousOwner == null || previousOwner == memberId;
  final local = <String, dynamic>{};
  if (sameOwner) {
    for (final key in prefs.getKeys().where(
      _memberAppDataKeyPattern.hasMatch,
    )) {
      final value = prefs.get(key);
      if (value != null) local[key] = value;
    }
  }
  final lastSynced = sameOwner
      ? _decodeMemberDataMap(prefs.getString(_memberAppDataLastSyncedPrefsKey))
      : <String, dynamic>{};
  final localUpdates = sameOwner
      ? _decodeMemberDataMap(
          prefs.getString(_memberAppDataLocalUpdatesPrefsKey),
        )
      : <String, dynamic>{};
  final now = DateTime.now().millisecondsSinceEpoch;
  final keys = <String>{...local.keys, ...lastSynced.keys, ...remote.keys};
  final outgoing = <Map<String, dynamic>>[];
  for (final key in keys) {
    final hasLocal = local.containsKey(key);
    final hadPrevious = lastSynced.containsKey(key);
    final localChanged =
        hasLocal != hadPrevious ||
        (hasLocal && !_sameMemberDataValue(local[key], lastSynced[key]));
    final remoteEntry = remote[key];
    if (localChanged) {
      final localUpdatedAt = localUpdates[key] is int
          ? localUpdates[key] as int
          : now;
      final remoteUpdatedAt = remoteEntry?['updatedAt'];
      final localValue = hasLocal ? local[key] : null;
      if (!hadPrevious &&
          remoteEntry != null &&
          localValue is List &&
          remoteEntry['value'] is List) {
        final merged = <Object?>{
          ...localValue,
          ...(remoteEntry['value'] as List),
        };
        outgoing.add({
          'key': key,
          'value': merged.toList(),
          'updatedAt': remoteUpdatedAt is int
              ? (localUpdatedAt > remoteUpdatedAt
                    ? localUpdatedAt
                    : remoteUpdatedAt)
              : localUpdatedAt,
        });
      } else if (remoteEntry != null &&
          remoteUpdatedAt is int &&
          remoteUpdatedAt > localUpdatedAt) {
        outgoing.add(remoteEntry);
      } else {
        outgoing.add({
          'key': key,
          'value': localValue,
          'updatedAt': localUpdatedAt,
        });
      }
    } else if (remoteEntry != null) {
      outgoing.add(remoteEntry);
    } else if (hasLocal) {
      outgoing.add({'key': key, 'value': local[key], 'updatedAt': now});
    }
  }

  final rawSaved = await _apiRequest(
    '/api/members/app-data',
    method: 'PUT',
    headers: headers,
    body: {'entries': outgoing},
  );
  if (rawSaved is! Map || rawSaved['entries'] is! List) {
    throw const FormatException('La réponse de sauvegarde est invalide.');
  }
  final saved = <String, Map<String, dynamic>>{};
  for (final rawEntry in rawSaved['entries'] as List) {
    if (rawEntry is! Map ||
        rawEntry['key'] is! String ||
        rawEntry['updatedAt'] is! int) {
      throw const FormatException('Une donnée sauvegardée est invalide.');
    }
    final key = rawEntry['key'] as String;
    if (!_memberAppDataKeyPattern.hasMatch(key)) {
      throw const FormatException('Une clé sauvegardée est invalide.');
    }
    saved[key] = Map<String, dynamic>.from(rawEntry);
  }

  for (final key in prefs.getKeys().where(_memberAppDataKeyPattern.hasMatch)) {
    if (!saved.containsKey(key) || saved[key]!['value'] == null) {
      await prefs.remove(key);
    }
  }
  final syncedValues = <String, dynamic>{};
  for (final entry in saved.entries) {
    final value = entry.value['value'];
    if (value == null) {
      await prefs.remove(entry.key);
    } else {
      await _writeMemberPreference(prefs, entry.key, value);
      syncedValues[entry.key] = value;
    }
  }
  await prefs.setInt(_memberAppDataOwnerPrefsKey, memberId);
  await prefs.setString(
    _memberAppDataLastSyncedPrefsKey,
    jsonEncode(syncedValues),
  );
  await prefs.setString(_memberAppDataLocalUpdatesPrefsKey, '{}');
}

MediaType _profilePhotoMediaType(String path) {
  final extension = path.toLowerCase().split('.').last;
  return switch (extension) {
    'png' => MediaType('image', 'png'),
    'webp' => MediaType('image', 'webp'),
    _ => MediaType('image', 'jpeg'),
  };
}

Future<dynamic> _apiMultipartRequest(
  String path, {
  required Map<String, String> fields,
  required XFile profilePhoto,
  Map<String, String>? headers,
}) async {
  final request = http.MultipartRequest('POST', Uri.parse('$apiUrl$path'))
    ..headers.addAll(headers ?? {})
    ..fields.addAll(fields)
    ..files.add(
      await http.MultipartFile.fromPath(
        'profilePhoto',
        profilePhoto.path,
        contentType: _profilePhotoMediaType(profilePhoto.path),
      ),
    );
  late final http.Response response;
  try {
    response = await http.Response.fromStream(
      await request.send().timeout(const Duration(seconds: 30)),
    ).timeout(const Duration(seconds: 12));
  } on SocketException catch (error, stackTrace) {
    debugPrint('Connexion API indisponible : $error\n$stackTrace');
    throw Exception(
      'Connexion Internet requise. Vérifiez votre connexion et réessayez.',
    );
  } on TimeoutException catch (error, stackTrace) {
    debugPrint('Délai dépassé lors de la requête API : $error\n$stackTrace');
    throw Exception('Le serveur ne répond pas. Réessayez plus tard.');
  } on http.ClientException catch (error, stackTrace) {
    debugPrint('Requête API impossible : $error\n$stackTrace');
    throw Exception(
      'Connexion Internet requise. Vérifiez votre connexion et réessayez.',
    );
  }
  dynamic data;
  try {
    data = jsonDecode(response.body);
  } on FormatException {
    data = null;
  }
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw Exception(
      data is Map
          ? data['message'] ?? 'Une erreur est survenue.'
          : 'Une erreur est survenue.',
    );
  }
  return data;
}

Widget _profilePhotoField({
  required XFile? photo,
  required VoidCallback onPick,
}) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: [
    OutlinedButton.icon(
      onPressed: onPick,
      icon: const Icon(Icons.add_a_photo_outlined),
      label: Text(
        photo == null
            ? 'Ajouter une photo de profil *'
            : 'Changer la photo de profil',
      ),
    ),
    if (photo == null)
      const Padding(
        padding: EdgeInsets.only(top: 4, bottom: 10),
        child: Text(
          'La photo est obligatoire.',
          style: TextStyle(color: Color(0xFF687386), fontSize: 12),
        ),
      )
    else
      Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Center(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: Image.file(
              File(photo.path),
              width: 96,
              height: 96,
              fit: BoxFit.cover,
            ),
          ),
        ),
      ),
  ],
);

class _MemberSessionResult {
  const _MemberSessionResult({
    required this.memberId,
    required this.status,
    this.profile,
  });

  final int memberId;
  final String status;
  final Map<String, dynamic>? profile;

  bool get isApproved => status == 'confirmed';
}

Future<_MemberSessionResult> _persistMemberSession(dynamic data) async {
  if (data is! Map ||
      data['token'] is! String ||
      data['expiresIn'] is! int ||
      (data['expiresIn'] as int) <= 0 ||
      data['status'] is! String ||
      !const {'pending', 'confirmed', 'rejected'}.contains(data['status']) ||
      data['member'] is! Map ||
      (data['member'] as Map)['id'] is! int) {
    throw const FormatException('Réponse de connexion invalide.');
  }
  final status = data['status'] as String;
  final memberProfile = Map<String, dynamic>.from(data['member'] as Map);
  final memberId = memberProfile['id'] as int;
  final prefs = await SharedPreferences.getInstance();
  await prefs.setString(_memberSessionPrefsKey, data['token'] as String);
  await prefs.setInt(
    _memberSessionExpiresAtPrefsKey,
    DateTime.now()
        .add(Duration(seconds: data['expiresIn'] as int))
        .millisecondsSinceEpoch,
  );
  await prefs.setString(_memberProfilePrefsKey, jsonEncode(memberProfile));
  await prefs.setString(_memberStatusPrefsKey, status);
  await prefs.setInt(_memberIdPrefsKey, memberId);
  return _MemberSessionResult(
    memberId: memberId,
    status: status,
    profile: memberProfile,
  );
}

Future<_MemberSessionResult> _fetchMemberSession(String token) async {
  final data = await _apiRequest(
    '/api/members/session',
    headers: {'Authorization': 'Bearer $token'},
  );
  if (data is! Map ||
      data['status'] is! String ||
      !const {'pending', 'confirmed', 'rejected'}.contains(data['status']) ||
      data['member'] is! Map ||
      (data['member'] as Map)['id'] is! int) {
    throw const FormatException('Réponse de session membre invalide.');
  }
  final memberProfile = Map<String, dynamic>.from(data['member'] as Map);
  return _MemberSessionResult(
    memberId: memberProfile['id'] as int,
    status: data['status'] as String,
    profile: memberProfile,
  );
}

Widget _textField(
  TextEditingController controller,
  String label, {
  TextInputType? keyboardType,
  int maxLines = 1,
  String? Function(String?)? validator,
}) => Padding(
  padding: const EdgeInsets.only(bottom: 12),
  child: TextFormField(
    controller: controller,
    keyboardType: keyboardType,
    maxLines: maxLines,
    validator: validator,
    decoration: InputDecoration(
      labelText: label,
      filled: true,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
    ),
  ),
);

class _FormationStatusEntry {
  const _FormationStatusEntry({
    required this.formation,
    required this.token,
    this.activity,
    this.registrationStatus,
    this.trainingStatus,
    this.error,
  });

  final String formation;
  final String token;
  final String? activity;
  final String? registrationStatus;
  final String? trainingStatus;
  final String? error;

  String get registrationStatusLabel => switch (registrationStatus) {
    'pending' => 'Inscription en attente d’approbation',
    'confirmed' => 'Inscription approuvée',
    'rejected' => 'Inscription refusée',
    'cancelled' => 'Demande d’inscription annulée',
    _ => 'Statut de l’inscription indisponible',
  };

  String? get trainingStatusLabel {
    if (registrationStatus != 'confirmed') return null;
    return switch (trainingStatus) {
      'in_progress' => 'Formation en cours',
      'passed' => 'Formation validée',
      'failed' => 'Formation non validée',
      _ => 'Résultat de formation indisponible',
    };
  }

  _FormationStatusEntry withStatus({
    required String activity,
    required String registrationStatus,
    required String trainingStatus,
  }) => _FormationStatusEntry(
    formation: formation,
    token: token,
    activity: activity,
    registrationStatus: registrationStatus,
    trainingStatus: trainingStatus,
  );

  _FormationStatusEntry withError(String error) =>
      _FormationStatusEntry(formation: formation, token: token, error: error);
}

String _createFormationStatusToken() {
  final random = Random.secure();
  final bytes = List<int>.generate(32, (_) => random.nextInt(256));
  return base64UrlEncode(bytes).replaceAll('=', '');
}

Future<void> _saveFormationStatusToken(String formation, String token) async {
  final prefs = await SharedPreferences.getInstance();
  final encoded = prefs.getString(_formationStatusPrefsKey);
  final saved = encoded == null ? <dynamic>[] : jsonDecode(encoded);
  if (saved is! List) {
    throw const FormatException('Le suivi des formations est invalide.');
  }
  final entries = saved.where((item) {
    if (item is! Map ||
        item['formation'] is! String ||
        item['token'] is! String) {
      throw const FormatException('Une entrée de suivi est invalide.');
    }
    return item['token'] != token;
  }).toList()..insert(0, {'formation': formation, 'token': token});
  final stored = await prefs.setString(
    _formationStatusPrefsKey,
    jsonEncode(entries),
  );
  if (!stored) throw StateError('Impossible d’enregistrer le suivi.');
}

class _MailboxSnapshot {
  const _MailboxSnapshot({
    required this.testimonies,
    required this.formations,
    required this.messages,
    required this.activities,
  });

  final List<Map<String, dynamic>> testimonies;
  final List<Map<String, dynamic>> formations;
  final List<Map<String, dynamic>> messages;
  final List<Map<String, dynamic>> activities;

  bool get hasUnreadReplies =>
      testimonies.any((testimony) => testimony['isUnread'] == true) ||
      messages.any((message) => message['isUnread'] == true);
}

Future<void> _saveTestimonyMailboxToken(String token) async {
  final prefs = await SharedPreferences.getInstance();
  final tokens = prefs.getStringList(_testimonyMailboxPrefsKey) ?? [];
  final updated = [
    token,
    ...tokens.where((saved) => saved != token),
  ].take(100).toList();
  final stored = await prefs.setStringList(_testimonyMailboxPrefsKey, updated);
  if (!stored) throw StateError('Impossible d’enregistrer le courrier.');
}

Future<_MailboxSnapshot> _loadMailboxSnapshot() async {
  final prefs = await SharedPreferences.getInstance();
  final testimonyTokens = prefs.getStringList(_testimonyMailboxPrefsKey) ?? [];
  for (final token in testimonyTokens) {
    if (!RegExp(r'^[A-Za-z0-9_-]{43}$').hasMatch(token)) {
      throw const FormatException('Un jeton de courrier est invalide.');
    }
  }

  final savedFormations = prefs.getString(_formationStatusPrefsKey);
  final formationEntries = savedFormations == null
      ? <dynamic>[]
      : jsonDecode(savedFormations);
  if (formationEntries is! List) {
    throw const FormatException('Le suivi des formations est invalide.');
  }
  final formationTokens = formationEntries
      .map((entry) {
        if (entry is! Map ||
            entry['token'] is! String ||
            !RegExp(r'^[A-Za-z0-9_-]{43}$')
                .hasMatch(entry['token'] as String)) {
          throw const FormatException('Une entrée de suivi est invalide.');
        }
        return entry['token'] as String;
      })
      .take(100)
      .toList();

  final savedReads = prefs.getString(_mailboxReadRepliesPrefsKey);
  final readReplies = savedReads == null
      ? <String, String>{}
      : jsonDecode(savedReads);
  if (readReplies is! Map) {
    throw const FormatException(
      'Les accusés de lecture du courrier sont invalides.',
    );
  }
  for (final entry in readReplies.entries) {
    if (entry.key is! String ||
        entry.value is! String ||
        !RegExp(r'^[A-Za-z0-9_-]{43}$').hasMatch(entry.key as String)) {
      throw const FormatException(
        'Un accusé de lecture du courrier est invalide.',
      );
    }
  }

  final member = await _loadMemberContext();
  final messages = <Map<String, dynamic>>[];
  final activities = <Map<String, dynamic>>[];
  if (member.isAuthenticated) {
    final messageData = await _apiRequest(
      '/api/members/messages',
      headers: member.headers,
    );
    if (messageData is! Map || messageData['messages'] is! List) {
      throw const FormatException('Les courriers du compte sont invalides.');
    }
    for (final rawMessage in messageData['messages'] as List) {
      if (rawMessage is! Map ||
          rawMessage['id'] is! int ||
          rawMessage['title'] is! String ||
          rawMessage['body'] is! String ||
          rawMessage['createdAt'] is! String ||
          rawMessage['isUnread'] is! bool) {
        throw const FormatException('Un courrier du compte est invalide.');
      }
      messages.add(Map<String, dynamic>.from(rawMessage));
    }

    final activityData = await _apiRequest(
      '/api/members/activities',
      headers: member.headers,
    );
    if (activityData is! Map) {
      throw const FormatException('Les activités du compte sont invalides.');
    }
    void appendActivities(String key, String category) {
      final rawActivities = activityData[key];
      if (rawActivities is! List) {
        throw const FormatException('Une liste d’activités est invalide.');
      }
      for (final rawActivity in rawActivities) {
        if (rawActivity is! Map || rawActivity['createdAt'] is! String) {
          throw const FormatException('Une activité du compte est invalide.');
        }
        activities.add({
          ...Map<String, dynamic>.from(rawActivity),
          'category': category,
        });
      }
    }

    appendActivities('formations', 'Formation');
    appendActivities('prayers', 'Demande de prière');
    appendActivities('testimonies', 'Témoignage');
    appendActivities('donations', 'Don');
    appendActivities('visits', 'Visite prévue');
  }

  if (testimonyTokens.isEmpty && formationTokens.isEmpty) {
    return _MailboxSnapshot(
      testimonies: const [],
      formations: const [],
      messages: messages,
      activities: activities,
    );
  }
  final data = await _apiRequest(
    '/api/mailbox',
    body: {
      'testimonyTokens': testimonyTokens.take(100).toList(),
      'formationTokens': formationTokens,
    },
  );
  if (data is! Map ||
      data['testimonies'] is! List ||
      data['formations'] is! List) {
    throw const FormatException('La réponse du courrier est invalide.');
  }

  List<Map<String, dynamic>> decodeEntries(
    dynamic rawEntries,
    List<String> tokens, {
    required bool isTestimony,
  }) {
    final entries = rawEntries as List;
    if (entries.length != tokens.length) {
      throw const FormatException('La réponse du courrier est incomplète.');
    }
    final result = <Map<String, dynamic>>[];
    for (var index = 0; index < entries.length; index++) {
      final raw = entries[index];
      if (raw is! Map || raw['found'] is! bool) {
        throw const FormatException('Une entrée du courrier est invalide.');
      }
      if (raw['found'] != true) continue;
      final item = Map<String, dynamic>.from(raw)..['token'] = tokens[index];
      if (isTestimony) {
        if (item['title'] is! String ||
            item['reply'] is! String ||
            item['updatedAt'] is! String) {
          throw const FormatException(
            'Une réponse de l’administrateur est invalide.',
          );
        }
        item['isUnread'] =
            (item['reply'] as String).isNotEmpty &&
            readReplies[tokens[index]] != item['updatedAt'];
      } else if (item['activity'] is! String ||
          item['registrationStatus'] is! String ||
          item['trainingStatus'] is! String) {
        throw const FormatException('Un statut de formation est invalide.');
      }
      result.add(item);
    }
    return result;
  }

  return _MailboxSnapshot(
    testimonies: decodeEntries(
      data['testimonies'],
      testimonyTokens.take(100).toList(),
      isTestimony: true,
    ),
    formations: decodeEntries(
      data['formations'],
      formationTokens,
      isTestimony: false,
    ),
    messages: messages,
    activities: activities,
  );
}

class MailboxScreen extends StatefulWidget {
  const MailboxScreen({super.key});

  @override
  State<MailboxScreen> createState() => _MailboxScreenState();
}

class _MailboxScreenState extends State<MailboxScreen> {
  late Future<_MailboxSnapshot> _snapshot;
  bool _markingRepliesRead = false;
  bool _repliesRead = false;
  String _readError = '';

  @override
  void initState() {
    super.initState();
    _snapshot = _loadMailboxSnapshot();
  }

  Future<void> _refresh() async {
    final snapshot = _loadMailboxSnapshot();
    setState(() {
      _snapshot = snapshot;
      _repliesRead = false;
      _readError = '';
    });
    try {
      await snapshot;
    } catch (error, stackTrace) {
      debugPrint('Impossible d’actualiser le courrier : $error\n$stackTrace');
    }
  }

  Future<void> _markRepliesRead(_MailboxSnapshot snapshot) async {
    if (_markingRepliesRead || _repliesRead || !snapshot.hasUnreadReplies) {
      return;
    }
    _markingRepliesRead = true;
    try {
      final prefs = await SharedPreferences.getInstance();
      final encoded = prefs.getString(_mailboxReadRepliesPrefsKey);
      final decoded = encoded == null
          ? <String, dynamic>{}
          : jsonDecode(encoded);
      if (decoded is! Map) {
        throw const FormatException('Les accusés de lecture sont invalides.');
      }
      final readReplies = Map<String, dynamic>.from(decoded);
      for (final testimony in snapshot.testimonies) {
        if (testimony['isUnread'] == true) {
          readReplies[testimony['token'] as String] =
              testimony['updatedAt'] as String;
        }
      }
      final stored = await prefs.setString(
        _mailboxReadRepliesPrefsKey,
        jsonEncode(readReplies),
      );
      if (!stored) throw StateError('Impossible d’enregistrer la lecture.');
      if (snapshot.messages.any((message) => message['isUnread'] == true)) {
        final member = await _loadMemberContext();
        final data = await _apiRequest(
          '/api/members/messages/read',
          method: 'PATCH',
          headers: member.headers,
          body: const {},
        );
        if (data is! Map || data['success'] != true) {
          throw const FormatException(
            'La lecture des courriers n’a pas été confirmée.',
          );
        }
      }
      if (mounted) setState(() => _repliesRead = true);
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de marquer le courrier comme lu : $error\n$stackTrace',
      );
      if (mounted) {
        setState(
          () => _readError = 'Impossible d’enregistrer la lecture du courrier.',
        );
      }
    } finally {
      _markingRepliesRead = false;
    }
  }

  String _registrationLabel(String status) => switch (status) {
    'pending' => 'Inscription en attente d’approbation',
    'confirmed' => 'Inscription approuvée',
    'rejected' => 'Inscription refusée',
    'cancelled' => 'Demande d’inscription annulée',
    _ => 'Statut de l’inscription indisponible',
  };

  String _trainingLabel(String status) => switch (status) {
    'in_progress' => 'Formation en cours',
    'passed' => 'Formation validée',
    'failed' => 'Formation non validée',
    _ => 'Résultat de formation indisponible',
  };

  Widget _sectionTitle(String title) => Padding(
    padding: const EdgeInsets.fromLTRB(2, 20, 2, 10),
    child: Text(
      title,
      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
    ),
  );

  Widget _buildContent(_MailboxSnapshot snapshot) {
    if (!_repliesRead && !_markingRepliesRead && snapshot.hasUnreadReplies) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) unawaited(_markRepliesRead(snapshot));
      });
    }
    if (snapshot.testimonies.isEmpty &&
        snapshot.formations.isEmpty &&
        snapshot.messages.isEmpty &&
        snapshot.activities.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(28),
        children: const [
          SizedBox(height: 110),
          Icon(Icons.mark_email_read_outlined, size: 52, color: egcGold),
          SizedBox(height: 16),
          Text(
            'Votre courrier et le suivi de vos formations apparaîtront ici.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 15, height: 1.45),
          ),
        ],
      );
    }
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
      children: [
        if (snapshot.messages.isNotEmpty) ...[
          _sectionTitle('Courriers de l’administration'),
          for (final message in snapshot.messages)
            Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      message['title'] as String,
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 8),
                    Text(message['body'] as String),
                    const SizedBox(height: 8),
                    Text(
                      message['createdAt'] as String,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                        fontSize: 12,
                      ),
                    ),
                    if (!_repliesRead && message['isUnread'] == true)
                      const Padding(
                        padding: EdgeInsets.only(top: 8),
                        child: Text(
                          'Nouveau',
                          style: TextStyle(
                            color: egcBlue,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
        ],
        if (snapshot.testimonies.isNotEmpty) ...[
          _sectionTitle('Réponses de l’administration'),
          for (final testimony in snapshot.testimonies)
            Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      testimony['title'] as String,
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      (testimony['reply'] as String).isEmpty
                          ? 'Votre témoignage a été reçu. Aucune réponse pour le moment.'
                          : testimony['reply'] as String,
                    ),
                    if (!_repliesRead && testimony['isUnread'] == true)
                      const Padding(
                        padding: EdgeInsets.only(top: 8),
                        child: Text(
                          'Nouveau',
                          style: TextStyle(
                            color: egcBlue,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
        ],
        if (snapshot.formations.isNotEmpty) ...[
          _sectionTitle('Suivi de vos formations'),
          for (final formation in snapshot.formations)
            Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                leading: const Icon(Icons.school_outlined, color: egcBlue),
                title: Text(
                  formation['activity'] as String,
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
                subtitle: Padding(
                  padding: const EdgeInsets.only(top: 7),
                  child: Text(
                    '${_registrationLabel(formation['registrationStatus'] as String)}'
                    '${formation['registrationStatus'] == 'confirmed' ? '\n${_trainingLabel(formation['trainingStatus'] as String)}' : ''}',
                  ),
                ),
                isThreeLine: formation['registrationStatus'] == 'confirmed',
              ),
            ),
        ],
        if (snapshot.activities.isNotEmpty) ...[
          _sectionTitle('Activités de votre compte'),
          for (final activity in snapshot.activities)
            Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                leading: const Icon(Icons.history, color: egcBlue),
                title: Text(switch (activity['category']) {
                  'Formation' =>
                    activity['activityName']?.toString() ?? 'Formation',
                  'Témoignage' => activity['title']?.toString() ?? 'Témoignage',
                  'Don' => 'Don · ${activity['amount'] ?? 0} FCFA',
                  'Visite prévue' => 'Visite · ${activity['visitDate'] ?? ''}',
                  _ => activity['category']?.toString() ?? 'Activité',
                }, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(switch (activity['category']) {
                  'Formation' => _registrationLabel(
                    activity['cancelledAt']?.toString().isNotEmpty == true
                        ? 'cancelled'
                        : activity['status']?.toString() ?? '',
                  ),
                  'Demande de prière' =>
                    'Statut : ${activity['status'] ?? 'indisponible'}',
                  'Témoignage' =>
                    (activity['reply'] as String? ?? '').isNotEmpty
                        ? 'Réponse de l’administration : ${activity['reply']}'
                        : 'Témoignage transmis à l’administration',
                  'Don' => 'Statut : ${activity['status'] ?? 'indisponible'}',
                  'Visite prévue' =>
                    'Statut : ${activity['status'] ?? 'indisponible'}',
                  _ => '',
                }),
                isThreeLine:
                    activity['category'] == 'Témoignage' &&
                    (activity['reply'] as String? ?? '').isNotEmpty,
              ),
            ),
        ],
        if (_readError.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(_readError, style: const TextStyle(color: Colors.red)),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Mon courrier')),
    body: FutureBuilder<_MailboxSnapshot>(
      future: _snapshot,
      builder: (context, result) {
        if (result.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }
        if (result.hasError) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Impossible de charger votre courrier et le suivi des formations.',
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: () =>
                        setState(() => _snapshot = _loadMailboxSnapshot()),
                    child: const Text('Réessayer'),
                  ),
                ],
              ),
            ),
          );
        }
        return RefreshIndicator(
          onRefresh: _refresh,
          child: _buildContent(result.data!),
        );
      },
    ),
  );
}

class FormationsScreen extends StatefulWidget {
  const FormationsScreen({super.key, this.initialFormation});

  final String? initialFormation;

  @override
  State<FormationsScreen> createState() => _FormationsScreenState();
}

class _FormationsScreenState extends State<FormationsScreen> {
  static const _formations = [
    'Miséricorde',
    'Serviteur',
    'La Grâce',
    'Autre à préciser',
  ];

  late final Future<List<Map<String, dynamic>>> _publishedFormations;
  List<_FormationStatusEntry> _formationStatuses = [];
  bool _loadingFormationStatuses = false;
  String _formationStatusError = '';
  String? _cancellingFormationToken;

  @override
  void initState() {
    super.initState();
    _publishedFormations = _loadPublishedFormations();
    unawaited(_refreshFormationStatuses());
    final initialFormation = widget.initialFormation;
    if (initialFormation != null && initialFormation.trim().isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _openRegistration(context, initialFormation);
      });
    }
  }

  Future<List<Map<String, dynamic>>> _loadPublishedFormations() async {
    final response = await _apiRequest('/api/annonces');
    if (response is! List) {
      throw const FormatException('La liste des formations est invalide.');
    }
    return response
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .where((item) => item['type'] == 'Formation')
        .toList();
  }

  Future<void> _openRegistration(BuildContext context, String formation) async {
    final submitted = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      barrierColor: const Color(0x990B0A18),
      builder: (context) => _FormationRegistrationSheet(formation: formation),
    );
    if (submitted == true && context.mounted) {
      await _refreshFormationStatuses();
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Votre demande pour « $formation » a été envoyée.'),
        ),
      );
    }
  }

  Future<void> _refreshFormationStatuses() async {
    if (_loadingFormationStatuses) return;
    setState(() {
      _loadingFormationStatuses = true;
      _formationStatusError = '';
    });
    try {
      final prefs = await SharedPreferences.getInstance();
      final encoded = prefs.getString(_formationStatusPrefsKey);
      if (encoded == null) {
        if (mounted) setState(() => _formationStatuses = []);
        return;
      }

      final decoded = jsonDecode(encoded);
      if (decoded is! List) {
        throw const FormatException('Le suivi des formations est invalide.');
      }
      final savedEntries = decoded.map((item) {
        if (item is! Map ||
            item['formation'] is! String ||
            item['token'] is! String ||
            !RegExp(r'^[A-Za-z0-9_-]{43}$').hasMatch(item['token'] as String)) {
          throw const FormatException('Une entrée de suivi est invalide.');
        }
        return _FormationStatusEntry(
          formation: item['formation'] as String,
          token: item['token'] as String,
        );
      }).toList();

      final statuses = await Future.wait(
        savedEntries.map((entry) async {
          try {
            final data = await _apiRequest(
              '/api/formations/status',
              headers: {'X-Formation-Status-Token': entry.token},
            );
            if (data is! Map ||
                data['activity'] is! String ||
                data['registrationStatus'] is! String ||
                data['trainingStatus'] is! String) {
              throw const FormatException('La réponse de suivi est invalide.');
            }
            return entry.withStatus(
              activity: data['activity'] as String,
              registrationStatus: data['registrationStatus'] as String,
              trainingStatus: data['trainingStatus'] as String,
            );
          } catch (error, stackTrace) {
            debugPrint(
              'Impossible de charger le suivi de formation : $error\n$stackTrace',
            );
            return entry.withError(
              error.toString().replaceFirst('Exception: ', ''),
            );
          }
        }),
      );
      if (mounted) setState(() => _formationStatuses = statuses);
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de restaurer le suivi de formation : $error\n$stackTrace',
      );
      if (mounted) {
        setState(
          () => _formationStatusError =
              'Le suivi de vos formations est indisponible.',
        );
      }
    } finally {
      if (mounted) setState(() => _loadingFormationStatuses = false);
    }
  }

  Future<void> _cancelFormationRequest(_FormationStatusEntry entry) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Annuler cette demande ?'),
        content: const Text(
          'Cette demande en attente sera annulée. Vous pourrez déposer une nouvelle demande plus tard.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Garder ma demande'),
          ),
          TextButton(
            key: ValueKey('formation-status-cancel-confirm-${entry.token}'),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Annuler la demande'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _cancellingFormationToken = entry.token);
    try {
      await _apiRequest(
        '/api/formations/status',
        method: 'DELETE',
        headers: {'X-Formation-Status-Token': entry.token},
      );
      await _refreshFormationStatuses();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Votre demande a été annulée.')),
      );
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible d’annuler la demande de formation : $error\n$stackTrace',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(error.toString().replaceFirst('Exception: ', '')),
        ),
      );
    } finally {
      if (mounted) setState(() => _cancellingFormationToken = null);
    }
  }

  Widget _buildFormationStatuses(BuildContext context) {
    if (_formationStatuses.isEmpty && _formationStatusError.isEmpty) {
      return const SizedBox.shrink();
    }
    final colors = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 20),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: colors.surface,
        border: Border.all(color: colors.outlineVariant),
        borderRadius: BorderRadius.circular(18),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Suivi de mes formations',
                  style: TextStyle(
                    color: colors.onSurface,
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              IconButton(
                key: const ValueKey('formation-status-refresh'),
                tooltip: 'Actualiser les statuts',
                onPressed: _loadingFormationStatuses
                    ? null
                    : _refreshFormationStatuses,
                icon: _loadingFormationStatuses
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.refresh_rounded),
              ),
            ],
          ),
          if (_formationStatusError.isNotEmpty)
            Text(
              _formationStatusError,
              style: const TextStyle(color: Color(0xFFB23B3B), fontSize: 12),
            ),
          for (final entry in _formationStatuses)
            Container(
              key: ValueKey('formation-status-${entry.token}'),
              margin: const EdgeInsets.only(top: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: colors.surfaceContainerHighest.withValues(alpha: 0.55),
                borderRadius: BorderRadius.circular(13),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    entry.activity ?? entry.formation,
                    style: TextStyle(
                      color: colors.onSurface,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    entry.error ?? entry.registrationStatusLabel,
                    style: TextStyle(
                      color: entry.error == null
                          ? colors.primary
                          : const Color(0xFFB23B3B),
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (entry.error == null && entry.trainingStatusLabel != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 3),
                      child: Text(
                        entry.trainingStatusLabel!,
                        style: TextStyle(
                          color: colors.onSurfaceVariant,
                          fontSize: 11,
                        ),
                      ),
                    ),
                  if (entry.error == null &&
                      entry.registrationStatus == 'pending')
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        key: ValueKey('formation-status-cancel-${entry.token}'),
                        onPressed: _cancellingFormationToken == entry.token
                            ? null
                            : () => _cancelFormationRequest(entry),
                        child: Text(
                          _cancellingFormationToken == entry.token
                              ? 'Annulation…'
                              : 'Annuler ma demande',
                          style: const TextStyle(color: Color(0xFFB23B3B)),
                        ),
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _publishedFormationCard(
    BuildContext context,
    Map<String, dynamic> formation,
  ) {
    final colors = Theme.of(context).colorScheme;
    final title = formation['title']?.toString().trim() ?? '';
    final image = _resolveImageUrl(formation['image']);
    final details = [
      formation['date']?.toString(),
      formation['lieu']?.toString(),
    ].where((value) => value != null && value.trim().isNotEmpty).join(' · ');
    final description = formation['contenu']?.toString().trim() ?? '';

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: colors.surface,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          key: ValueKey('published-formation-${formation['id'] ?? title}'),
          onTap: () => _openRegistration(context, title),
          borderRadius: BorderRadius.circular(16),
          child: Container(
            constraints: const BoxConstraints(minHeight: 112),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              border: Border.all(color: colors.outlineVariant),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                if (image != null)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(11),
                    child: SizedBox(
                      width: 84,
                      height: 92,
                      child: _eventImage(image, fit: BoxFit.cover),
                    ),
                  )
                else
                  Container(
                    width: 84,
                    height: 92,
                    decoration: BoxDecoration(
                      color: colors.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(11),
                    ),
                    child: const Icon(
                      Icons.menu_book_rounded,
                      color: Color(0xFF7657B1),
                      size: 30,
                    ),
                  ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'FORMATION DISPONIBLE',
                        style: TextStyle(
                          color: Color(0xFF8062BC),
                          fontSize: 8,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.8,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: colors.onSurface,
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      if (details.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          details,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            color: colors.onSurfaceVariant,
                            fontSize: 10,
                          ),
                        ),
                      ],
                      if (description.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          description,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            color: colors.onSurfaceVariant,
                            fontSize: 10,
                            height: 1.35,
                          ),
                        ),
                      ],
                      const SizedBox(height: 7),
                      const Text(
                        'S’inscrire  →',
                        style: TextStyle(
                          color: Color(0xFF7657B1),
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: const EgcAppBar(),
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 2),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'EGC · GRANDIR DANS LA FOI',
                  style: TextStyle(
                    color: colors.primary,
                    fontSize: 9,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.2,
                  ),
                ),
                SizedBox(height: 7),
                Text(
                  'Nos formations',
                  style: TextStyle(
                    color: colors.onSurface,
                    fontSize: 29,
                    fontWeight: FontWeight.w800,
                    height: 1.1,
                  ),
                ),
                SizedBox(height: 7),
                Text(
                  'Choisissez un parcours pour approfondir votre marche avec Dieu.',
                  style: TextStyle(
                    color: colors.onSurfaceVariant,
                    fontSize: 13,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(17),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF8060C6), Color(0xFF594393)],
              ),
              borderRadius: BorderRadius.circular(22),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x26724DAD),
                  blurRadius: 18,
                  offset: Offset(0, 8),
                ),
              ],
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'VOTRE PROCHAIN PAS',
                  style: TextStyle(
                    color: Color(0xFFE4DCFF),
                    fontSize: 9,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.2,
                  ),
                ),
                SizedBox(height: 8),
                Text(
                  'Grandissez à votre rythme',
                  style: TextStyle(
                    color: egcSoftWhite,
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                SizedBox(height: 5),
                Text(
                  'Découvrez nos parcours et inscrivez-vous en quelques instants.',
                  style: TextStyle(
                    color: Color(0xD9FFFFFF),
                    fontSize: 11,
                    height: 1.45,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          _buildFormationStatuses(context),
          FutureBuilder<List<Map<String, dynamic>>>(
            future: _publishedFormations,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Padding(
                  padding: EdgeInsets.symmetric(vertical: 18),
                  child: Center(
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                );
              }
              if (snapshot.hasError) {
                return const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text(
                    'Les formations publiées ne sont pas disponibles pour le moment.',
                    style: TextStyle(color: Color(0xFF777486), fontSize: 12),
                  ),
                );
              }
              final formations = snapshot.data ?? const [];
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Expanded(
                        child: Text(
                          'Sessions ouvertes',
                          style: TextStyle(
                            color: Color(0xFF26223B),
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      Text(
                        '${formations.length} disponible${formations.length == 1 ? '' : 's'}',
                        style: const TextStyle(
                          color: Color(0xFF9995A7),
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (formations.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Text(
                        'Aucune session n’est ouverte pour le moment.',
                        style: TextStyle(
                          color: Color(0xFF9290A0),
                          fontSize: 11,
                        ),
                      ),
                    )
                  else
                    for (final formation in formations)
                      _publishedFormationCard(context, formation),
                ],
              );
            },
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Parcours disponibles',
                  style: TextStyle(
                    color: Color(0xFF26223B),
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '${_formations.length} parcours',
                style: const TextStyle(color: Color(0xFF9995A7), fontSize: 11),
              ),
            ],
          ),
          const SizedBox(height: 10),
          for (final formation in _formations)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Material(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                child: InkWell(
                  key: ValueKey('formation-card-$formation'),
                  onTap: () => _openRegistration(context, formation),
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 76),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 13,
                      vertical: 11,
                    ),
                    decoration: BoxDecoration(
                      border: Border.all(color: const Color(0xFFECEAF2)),
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(
                              colors: [Color(0xFF8A6BD0), Color(0xFF654DA6)],
                            ),
                            borderRadius: BorderRadius.circular(13),
                            boxShadow: const [
                              BoxShadow(
                                color: Color(0x24724DAD),
                                blurRadius: 8,
                                offset: Offset(0, 3),
                              ),
                            ],
                          ),
                          child: const Icon(
                            Icons.menu_book_rounded,
                            color: Colors.white,
                            size: 23,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                formation,
                                style: const TextStyle(
                                  color: Color(0xFF28253A),
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 4),
                              const Text(
                                'Cliquez pour vous inscrire',
                                style: TextStyle(
                                  color: Color(0xFF9290A0),
                                  fontSize: 10,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Icon(
                          Icons.arrow_forward_ios_rounded,
                          color: Color(0xFFB79C55),
                          size: 14,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _FormationRegistrationSheet extends StatefulWidget {
  const _FormationRegistrationSheet({required this.formation});

  final String formation;

  @override
  State<_FormationRegistrationSheet> createState() =>
      _FormationRegistrationSheetState();
}

class _FormationRegistrationSheetState
    extends State<_FormationRegistrationSheet> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _firstName = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _address = TextEditingController();
  final _city = TextEditingController();
  final _district = TextEditingController();
  final _otherFormation = TextEditingController();
  bool _sending = false;
  bool _hasMemberSession = false;
  bool _loadingMemberContext = true;
  bool _registeringSomeoneElse = false;
  String _message = '';
  XFile? _profilePhoto;
  _MemberContext? _memberContext;

  bool get _isOther => widget.formation == 'Autre à préciser';

  @override
  void initState() {
    super.initState();
    unawaited(_prefillMemberDetails());
  }

  Future<void> _prefillMemberDetails() async {
    try {
      final member = await _loadMemberContext();
      if (!mounted) return;
      _memberContext = member;
      if (!member.isAuthenticated) {
        _prefillMemberField(_name, member.profile, 'lastName');
        _prefillMemberField(_firstName, member.profile, 'firstName');
        _prefillMemberField(_phone, member.profile, 'phone');
        _prefillMemberField(_email, member.profile, 'email');
        _prefillMemberField(_address, member.profile, 'address');
        _prefillMemberField(_city, member.profile, 'city');
        _prefillMemberField(_district, member.profile, 'district');
      }
      setState(() {
        _hasMemberSession = member.isAuthenticated;
        _loadingMemberContext = false;
      });
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de préremplir le formulaire de formation : $error\n$stackTrace',
      );
      if (mounted) {
        setState(() {
          _message = 'Impossible de charger votre profil. Vous pouvez compléter les champs manuellement.';
          _loadingMemberContext = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _firstName.dispose();
    _phone.dispose();
    _email.dispose();
    _address.dispose();
    _city.dispose();
    _district.dispose();
    _otherFormation.dispose();
    super.dispose();
  }

  String? _required(String? value) =>
      value == null || value.trim().isEmpty ? 'Champ obligatoire' : null;

  String? _validatePhone(String? value) {
    final digits = value?.replaceAll(RegExp(r'\D'), '') ?? '';
    if (digits.length < 8 || digits.length > 12) {
      return 'Saisissez un numéro de téléphone valide.';
    }
    return null;
  }

  String? _validateEmail(String? value) {
    final email = value?.trim() ?? '';
    if (email.isNotEmpty &&
        !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
      return 'Saisissez une adresse e-mail valide.';
    }
    return null;
  }

  Future<void> _pickProfilePhoto() async {
    try {
      final photo = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 1200,
      );
      if (photo != null && mounted) setState(() => _profilePhoto = photo);
    } on PlatformException catch (error) {
      if (mounted) {
        setState(
          () => _message =
              'Impossible d’ouvrir la galerie : ${error.message ?? 'erreur inconnue'}',
        );
        _showFormAlert(context, _message);
      }
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) {
      _showFormAlert(context, 'Veuillez compléter les champs obligatoires.');
      return;
    }
    if (_profilePhoto == null &&
        (!_hasMemberSession || _registeringSomeoneElse)) {
      setState(() => _message = 'Ajoutez une photo de profil pour continuer.');
      _showFormAlert(context, _message);
      return;
    }
    final formation = _isOther ? _otherFormation.text.trim() : widget.formation;
    await _sendRegistration({
      'formation': formation,
      'nom': _name.text.trim(),
      'prenom': _firstName.text.trim(),
      'telephone': _phone.text.trim(),
      'email': _email.text.trim(),
      'adresse': _address.text.trim(),
      'ville': _city.text.trim(),
      'arrondissement': _district.text.trim(),
    });
  }

  Future<void> _submitForMyself() async {
    final member = _memberContext;
    if (member == null || !member.isAuthenticated) return;
    final profile = member.profile ?? const <String, dynamic>{};
    final fields = <String, String>{
      'formation': _isOther ? _otherFormation.text.trim() : widget.formation,
      'nom': profile['lastName']?.toString().trim() ?? '',
      'prenom': profile['firstName']?.toString().trim() ?? '',
      'telephone': profile['phone']?.toString().trim() ?? '',
      'email': profile['email']?.toString().trim() ?? '',
      'adresse': profile['address']?.toString().trim() ?? '',
      'ville': profile['city']?.toString().trim() ?? '',
      'arrondissement': profile['district']?.toString().trim() ?? '',
    };
    if (fields['nom']!.isEmpty ||
        fields['prenom']!.isEmpty ||
        fields['telephone']!.isEmpty ||
        fields['adresse']!.length < 3 ||
        fields['ville']!.length < 2 ||
        fields['arrondissement']!.length < 2) {
      setState(
        () => _message = 'Votre profil doit contenir vos coordonnées complètes avant de vous inscrire.',
      );
      _showFormAlert(context, _message);
      return;
    }
    await _sendRegistration(fields);
  }

  Future<void> _sendRegistration(Map<String, String> fields) async {
    setState(() {
      _sending = true;
      _message = '';
    });
    try {
      final statusToken = _createFormationStatusToken();
      final member = _memberContext ?? await _loadMemberContext();
      final headers = {
        ...member.headers,
        'X-Formation-Status-Token': statusToken,
      };
      final data = _profilePhoto == null
          ? await _apiRequest('/api/formations', body: fields, headers: headers)
          : await _apiMultipartRequest(
              '/api/formations',
              profilePhoto: _profilePhoto!,
              headers: headers,
              fields: fields,
            );
      if (data is! Map ||
          data['success'] != true ||
          data['registration'] is! Map) {
        throw const FormatException('La réponse d’inscription est invalide.');
      }
      await _saveFormationStatusToken(fields['formation']!, statusToken);
      if (mounted) Navigator.of(context).pop(true);
    } catch (error) {
      if (mounted) {
        setState(
          () => _message = error.toString().replaceFirst('Exception: ', ''),
        );
        _showFormAlert(context, _message);
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Widget _field(
    TextEditingController controller,
    String hint, {
    String? Function(String?)? validator,
    TextInputType? keyboardType,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: TextFormField(
      controller: controller,
      validator: validator,
      keyboardType: keyboardType,
      textInputAction: TextInputAction.next,
      decoration: InputDecoration(
        hintText: hint,
        filled: true,
        fillColor: Theme.of(context).colorScheme.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 14,
          vertical: 14,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(13),
          borderSide: const BorderSide(color: Color(0xFFE7E5EE)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(13),
          borderSide: const BorderSide(color: Color(0xFFE7E5EE)),
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final maxHeight = MediaQuery.sizeOf(context).height * 0.9;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Align(
      alignment: Alignment.bottomCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxHeight),
        child: Container(
          decoration: BoxDecoration(
            color: colors.surface,
            borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: SafeArea(
            top: false,
            child: _loadingMemberContext
                ? const Center(child: CircularProgressIndicator())
                : SingleChildScrollView(
                    padding: EdgeInsets.fromLTRB(20, 18, 20, 18 + bottomInset),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'PARCOURS DE FORMATION',
                                      style: TextStyle(
                                        color: colors.primary,
                                        fontSize: 9,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 1.1,
                                      ),
                                    ),
                                    SizedBox(height: 6),
                                  ],
                                ),
                              ),
                              IconButton(
                                key: const ValueKey('formation-sheet-close'),
                                onPressed: () => Navigator.of(context).pop(),
                                icon: const Icon(Icons.close, size: 18),
                                style: IconButton.styleFrom(
                                  backgroundColor:
                                      colors.surfaceContainerHighest,
                                  minimumSize: const Size(34, 34),
                                ),
                              ),
                            ],
                          ),
                          Text(
                            widget.formation,
                            style: TextStyle(
                              color: colors.onSurface,
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 7),
                          Text(
                            _hasMemberSession && !_registeringSomeoneElse
                                ? 'Choisissez comment poursuivre votre inscription.'
                                : 'Renseignez les coordonnées de la personne à inscrire.',
                            style: TextStyle(
                              color: colors.onSurfaceVariant,
                              fontSize: 11,
                              height: 1.45,
                            ),
                          ),
                          const SizedBox(height: 14),
                          if (_hasMemberSession &&
                              !_registeringSomeoneElse) ...[
                            FilledButton(
                              key: const ValueKey('formation-register-myself'),
                              onPressed: _sending ? null : _submitForMyself,
                              child: const Text('M’inscrire'),
                            ),
                            OutlinedButton(
                              key: const ValueKey(
                                'formation-register-someone-else',
                              ),
                              onPressed: _sending
                                  ? null
                                  : () => setState(() {
                                      _registeringSomeoneElse = true;
                                      _message = '';
                                    }),
                              child: const Text('Inscrire quelqu’un d’autre'),
                            ),
                            if (_sending)
                              const Center(child: CircularProgressIndicator()),
                            if (_message.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 10),
                                child: Text(
                                  _message,
                                  style: const TextStyle(
                                    color: Color(0xFFB23B3B),
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                          ],
                          if (!_hasMemberSession ||
                              _registeringSomeoneElse) ...[
                            if (_isOther)
                              _field(
                                _otherFormation,
                                'Précisez la formation',
                                validator: _required,
                              ),
                            _field(_name, 'Nom', validator: _required),
                            _field(_firstName, 'Prénom', validator: _required),
                            _field(
                              _phone,
                              'Téléphone',
                              validator: _validatePhone,
                              keyboardType: TextInputType.phone,
                            ),
                            _field(
                              _email,
                              'Email (facultatif)',
                              validator: _validateEmail,
                              keyboardType: TextInputType.emailAddress,
                            ),
                            _field(_address, 'Adresse', validator: _required),
                            _field(_city, 'Ville', validator: _required),
                            _field(
                              _district,
                              'Quartier / arrondissement',
                              validator: _required,
                            ),
                            _profilePhotoField(
                              photo: _profilePhoto,
                              onPick: _pickProfilePhoto,
                            ),
                            if (_message.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 10),
                                child: Text(
                                  _message,
                                  style: const TextStyle(
                                    color: Color(0xFFB23B3B),
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            FilledButton(
                              onPressed: _sending ? null : _submit,
                              style: FilledButton.styleFrom(
                                backgroundColor: const Color(0xFF694FA8),
                                foregroundColor: egcSoftWhite,
                                minimumSize: const Size.fromHeight(48),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(13),
                                ),
                              ),
                              child: Text(
                                _sending ? 'Envoi en cours…' : 'S’inscrire ou se préinscrire à la formation',
                                textAlign: TextAlign.center,
                              ),
                            ),
                            TextButton(
                              onPressed: _sending
                                  ? null
                                  : () => Navigator.of(context).pop(),
                              child: const Text('Annuler'),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}

class RegistrationScreen extends StatefulWidget {
  const RegistrationScreen({super.key, this.kind = 'membership'});
  final String kind;

  @override
  State<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends State<RegistrationScreen> {
  final formKey = GlobalKey<FormState>();
  final controllers = {
    for (final key in [
      'nom',
      'prenom',
      'telephone1',
      'email',
      'adresse',
      'ville',
      'arrondissement',
      'formation',
    ])
      key: TextEditingController(),
  };
  String baptism = '';
  String status = '';
  String service = '';
  DateTime? birthDate;
  bool sending = false;
  bool _hasMemberSession = false;
  bool _loadingMemberContext = true;
  bool _registeringSomeoneElse = false;
  String message = '';
  XFile? profilePhoto;
  _MemberContext? _memberContext;

  @override
  void initState() {
    super.initState();
    unawaited(_prefillMemberDetails());
  }

  Future<void> _prefillMemberDetails() async {
    try {
      final member = await _loadMemberContext();
      if (!mounted) return;
      _memberContext = member;
      if (!member.isAuthenticated) {
        final profile = member.profile;
        _prefillMemberField(controllers['nom']!, profile, 'lastName');
        _prefillMemberField(controllers['prenom']!, profile, 'firstName');
        _prefillMemberField(controllers['telephone1']!, profile, 'phone');
        _prefillMemberField(controllers['email']!, profile, 'email');
        _prefillMemberField(controllers['adresse']!, profile, 'address');
        _prefillMemberField(controllers['ville']!, profile, 'city');
        _prefillMemberField(
          controllers['arrondissement']!,
          profile,
          'district',
        );
      }
      if (!mounted) return;
      setState(() {
        _hasMemberSession = member.isAuthenticated;
        _loadingMemberContext = false;
      });
    } catch (error, stackTrace) {
      debugPrint('Impossible de préremplir le dossier : $error\n$stackTrace');
      if (mounted) {
        setState(() {
          message = 'Impossible de charger votre profil. Vous pouvez compléter les champs manuellement.';
          _loadingMemberContext = false;
        });
      }
    }
  }

  @override
  void dispose() {
    for (final controller in controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  String? requiredValue(String? value) =>
      (value == null || value.trim().isEmpty) ? 'Champ obligatoire' : null;

  Future<void> pickProfilePhoto() async {
    try {
      final photo = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 1200,
      );
      if (photo != null && mounted) setState(() => profilePhoto = photo);
    } on PlatformException catch (error) {
      if (mounted) {
        setState(
          () => message =
              'Impossible d’ouvrir la galerie : ${error.message ?? 'erreur inconnue'}',
        );
      }
    }
  }

  Future<void> submit() async {
    if (!formKey.currentState!.validate()) {
      _showFormAlert(context, 'Veuillez compléter les champs obligatoires.');
      return;
    }
    if (profilePhoto == null) {
      setState(() => message = 'Ajoutez une photo de profil pour continuer.');
      _showFormAlert(context, message);
      return;
    }
    final today = DateTime.now();
    final minimumBirthDate = DateTime(today.year - 10, today.month, today.day);
    if (birthDate == null || birthDate!.isAfter(minimumBirthDate)) {
      setState(
        () => message = 'La date de naissance est obligatoire et l’âge minimum est de 10 ans.',
      );
      _showFormAlert(context, message);
      return;
    }
    if (widget.kind != 'formation' &&
        (baptism.isEmpty ||
            status.isEmpty ||
            (status == 'En service' && service.isEmpty))) {
      setState(
        () => message =
            'Répondez aux questions sur le baptême, le statut et le service.',
      );
      _showFormAlert(context, message);
      return;
    }
    final answers = {
      for (final entry in controllers.entries)
        if (entry.value.text.trim().isNotEmpty)
          entry.key: entry.value.text.trim(),
      'bapteme': baptism,
      'statut': status,
      'services': service,
      'naissance': birthDate!.toIso8601String().substring(0, 10),
    };
    await _sendRegistration(answers);
  }

  Future<void> _submitForMyself() async {
    final member = _memberContext;
    if (member == null || !member.isAuthenticated) return;
    final profile = member.profile ?? const <String, dynamic>{};
    final answers = <String, String>{
      'nom': profile['lastName']?.toString().trim() ?? '',
      'prenom': profile['firstName']?.toString().trim() ?? '',
      'telephone1': profile['phone']?.toString().trim() ?? '',
      'email': profile['email']?.toString().trim() ?? '',
      'adresse': profile['address']?.toString().trim() ?? '',
      'ville': profile['city']?.toString().trim() ?? '',
      'arrondissement': profile['district']?.toString().trim() ?? '',
    };
    if (answers['nom']!.isEmpty ||
        answers['prenom']!.isEmpty ||
        answers['telephone1']!.isEmpty ||
        answers['adresse']!.length < 3 ||
        answers['ville']!.length < 2 ||
        answers['arrondissement']!.length < 2) {
      setState(
        () => message = 'Votre profil doit contenir vos coordonnées complètes avant de vous inscrire.',
      );
      _showFormAlert(context, message);
      return;
    }
    await _sendRegistration(answers);
  }

  Future<void> _sendRegistration(Map<String, String> answers) async {
    setState(() {
      sending = true;
      message = '';
    });
    try {
      final member = _memberContext ?? await _loadMemberContext();
      final path = widget.kind == 'formation'
          ? '/api/formations'
          : '/api/inscription';
      if (profilePhoto == null) {
        await _apiRequest(path, body: answers, headers: member.headers);
      } else {
        await _apiMultipartRequest(
          path,
          fields: Map<String, String>.from(answers),
          profilePhoto: profilePhoto!,
          headers: member.headers,
        );
      }
      if (mounted) {
        setState(
          () => message = 'Demande enregistrée. Elle attend la validation de l’administration.',
        );
        _showFormAlert(context, message, success: true);
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => message = error.toString().replaceFirst('Exception: ', ''),
        );
        _showFormAlert(context, message);
      }
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final showRegistrationChoices =
        _hasMemberSession && !_registeringSomeoneElse;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.kind == 'formation'
              ? 'Inscription à une formation'
              : 'Inscription à l’EGC',
        ),
      ),
      body: _loadingMemberContext
          ? const Center(child: CircularProgressIndicator())
          : showRegistrationChoices
          ? ListView(
              padding: const EdgeInsets.all(18),
              children: [
                FilledButton(
                  key: const ValueKey('registration-register-myself'),
                  onPressed: sending ? null : _submitForMyself,
                  child: const Text('M’inscrire'),
                ),
                OutlinedButton(
                  key: const ValueKey('registration-register-someone-else'),
                  onPressed: sending
                      ? null
                      : () => setState(() {
                          _registeringSomeoneElse = true;
                          message = '';
                        }),
                  child: const Text('Inscrire quelqu’un d’autre'),
                ),
                if (sending) const Center(child: CircularProgressIndicator()),
                if (message.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 14),
                    child: Text(message),
                  ),
              ],
            )
          : Form(
              key: formKey,
              child: ListView(
                padding: const EdgeInsets.all(18),
                children: [
                  const Text(
                    'Quelques informations pour constituer votre dossier.',
                    style: TextStyle(fontSize: 16),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    _onlineSubmissionNote,
                    style: TextStyle(color: Color(0xFF687386), fontSize: 12),
                  ),
                  const SizedBox(height: 18),
                  _textField(
                    controllers['nom']!,
                    'Nom',
                    validator: requiredValue,
                  ),
                  _textField(
                    controllers['prenom']!,
                    'Prénom',
                    validator: requiredValue,
                  ),
                  OutlinedButton.icon(
                    onPressed: () async {
                      final now = DateTime.now();
                      final date = await showDatePicker(
                        context: context,
                        initialDate: DateTime(
                          now.year - 10,
                          now.month,
                          now.day,
                        ),
                        firstDate: DateTime(1900),
                        lastDate: DateTime(now.year - 10, now.month, now.day),
                      );
                      if (date != null) setState(() => birthDate = date);
                    },
                    icon: const Icon(Icons.cake_outlined),
                    label: Text(
                      birthDate == null
                          ? 'Date de naissance (10 ans minimum)'
                          : '${birthDate!.day}/${birthDate!.month}/${birthDate!.year}',
                    ),
                  ),
                  _textField(
                    controllers['telephone1']!,
                    'Téléphone',
                    keyboardType: TextInputType.phone,
                    validator: requiredValue,
                  ),
                  _textField(
                    controllers['email']!,
                    'E-mail (facultatif)',
                    keyboardType: TextInputType.emailAddress,
                  ),
                  _textField(
                    controllers['adresse']!,
                    'Adresse',
                    validator: requiredValue,
                  ),
                  _textField(
                    controllers['ville']!,
                    'Ville',
                    validator: requiredValue,
                  ),
                  _textField(
                    controllers['arrondissement']!,
                    'Arrondissement / quartier',
                    validator: requiredValue,
                  ),
                  if (widget.kind == 'formation')
                    _textField(
                      controllers['formation']!,
                      'Formation souhaitée',
                      validator: requiredValue,
                    ),
                  if (widget.kind != 'formation') ...[
                    DropdownButtonFormField<String>(
                      initialValue: baptism.isEmpty ? null : baptism,
                      decoration: const InputDecoration(
                        labelText: 'Baptisé(e) ?',
                      ),
                      items: const [
                        DropdownMenuItem(value: 'oui', child: Text('Oui')),
                        DropdownMenuItem(value: 'non', child: Text('Non')),
                      ],
                      onChanged: (value) =>
                          setState(() => baptism = value ?? ''),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: status.isEmpty ? null : status,
                      decoration: const InputDecoration(
                        labelText: 'Statut dans l’église',
                      ),
                      items:
                          const ['Assistant(e)', 'En service', 'En formation']
                              .map(
                                (value) => DropdownMenuItem(
                                  value: value,
                                  child: Text(value),
                                ),
                              )
                              .toList(),
                      onChanged: (value) =>
                          setState(() => status = value ?? ''),
                    ),
                    if (status == 'En service') ...[
                      const SizedBox(height: 12),
                      DropdownButtonFormField<String>(
                        initialValue: service.isEmpty ? null : service,
                        decoration: const InputDecoration(
                          labelText: 'Département',
                        ),
                        items:
                            const [
                                  'Accueil',
                                  'Chantre',
                                  'Sonorisation',
                                  'Sécurité',
                                  'Logistique',
                                  'NTIC',
                                  'Administration',
                                  'Communication',
                                  'Traduction',
                                  'Chef de département',
                                ]
                                .map(
                                  (value) => DropdownMenuItem(
                                    value: value,
                                    child: Text(value),
                                  ),
                                )
                                .toList(),
                        onChanged: (value) =>
                            setState(() => service = value ?? ''),
                      ),
                    ],
                  ],
                  if (widget.kind == 'formation' &&
                      _hasMemberSession &&
                      !_registeringSomeoneElse &&
                      profilePhoto == null)
                    const Padding(
                      padding: EdgeInsets.only(bottom: 12),
                      child: Text(
                        'La photo de profil de votre compte sera utilisée.',
                      ),
                    )
                  else
                    _profilePhotoField(
                      photo: profilePhoto,
                      onPick: pickProfilePhoto,
                    ),
                  const SizedBox(height: 18),
                  FilledButton(
                    onPressed: sending ? null : submit,
                    child: Text(
                      sending ? 'Envoi en cours…' : 'Envoyer mon inscription',
                    ),
                  ),
                  if (message.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: Text(message),
                    ),
                ],
              ),
            ),
    );
  }
}

class PrayerScreen extends StatefulWidget {
  const PrayerScreen({super.key});

  @override
  State<PrayerScreen> createState() => _PrayerScreenState();
}

class _PrayerScreenState extends State<PrayerScreen> {
  final formKey = GlobalKey<FormState>();
  final name = TextEditingController();
  final phone = TextEditingController();
  final request = TextEditingController();
  bool anonymous = false;
  bool sending = false;
  String message = '';

  @override
  void initState() {
    super.initState();
    unawaited(_prefillMemberDetails());
  }

  Future<void> _prefillMemberDetails() async {
    try {
      final member = await _loadMemberContext();
      _prefillMemberField(name, member.profile, 'firstName');
      if (member.profile?['lastName'] is String && name.text.isNotEmpty) {
        name.text = '${name.text} ${member.profile!['lastName']}';
      }
      _prefillMemberField(phone, member.profile, 'phone');
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de préremplir la demande de prière : $error\n$stackTrace',
      );
      if (mounted) {
        setState(
          () => message = 'Impossible de charger votre profil. Vous pouvez saisir vos coordonnées manuellement.',
        );
      }
    }
  }

  @override
  void dispose() {
    name.dispose();
    phone.dispose();
    request.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (!formKey.currentState!.validate()) {
      _showFormAlert(context, 'Veuillez compléter les champs obligatoires.');
      return;
    }
    setState(() => sending = true);
    try {
      final member = await _loadMemberContext();
      await _apiRequest(
        '/api/prayers',
        headers: member.headers,
        body: {
          'name': name.text.trim(),
          'phone': phone.text.trim(),
          'request': request.text.trim(),
          'anonymous': anonymous,
        },
      );
      if (!mounted) return;
      setState(() {
        message = 'Votre demande a été transmise à l’équipe de prière.';
        request.clear();
      });
      _showFormAlert(context, message, success: true);
    } catch (error) {
      if (!mounted) return;
      setState(
        () => message = error.toString().replaceFirst('Exception: ', ''),
      );
      _showFormAlert(context, message);
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Demande de prière')),
    body: Form(
      key: formKey,
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const Text(
            'SOUTIEN SPIRITUEL',
            style: TextStyle(color: egcGold, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          const Text(
            'Confiez-nous votre besoin. Votre demande est traitée avec bienveillance.',
          ),
          Card(
            child: ExpansionTile(
              key: const ValueKey('prayer-salvation'),
              leading: const Icon(Icons.favorite, color: egcGold),
              title: const Text('Prière du salut'),
              children: const [
                Padding(
                  padding: EdgeInsets.fromLTRB(18, 0, 18, 18),
                  child: Text(
                    _salvationPrayerText,
                    style: TextStyle(height: 1.6),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            _onlineSubmissionNote,
            style: TextStyle(color: Color(0xFF687386), fontSize: 12),
          ),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Envoyer anonymement'),
            value: anonymous,
            onChanged: (value) => setState(() => anonymous = value),
          ),
          if (!anonymous) ...[
            _textField(name, 'Nom'),
            _textField(phone, 'Téléphone', keyboardType: TextInputType.phone),
          ],
          _textField(
            request,
            'Votre demande de prière',
            maxLines: 5,
            validator: (value) => (value == null || value.trim().length < 5)
                ? 'Minimum 5 caractères'
                : null,
          ),
          FilledButton(
            onPressed: sending ? null : submit,
            child: Text(sending ? 'Envoi…' : 'Envoyer ma demande'),
          ),
          if (message.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(message),
            ),
        ],
      ),
    ),
  );
}

class TermsOfUseScreen extends StatelessWidget {
  const TermsOfUseScreen({super.key});

  static const sections = [
    (
      'Utilisation de l’application',
      'L’application EGC permet de consulter la Bible, les annonces et les ressources proposées par l’Église Glorieuse du Christ. Utilisez-la dans le respect des autres et de la communauté.',
    ),
    (
      'Compte membre',
      'Les rubriques réservées aux membres sont accessibles après inscription et validation par l’administration. Gardez vos identifiants confidentiels et signalez à l’équipe toute utilisation inhabituelle de votre compte.',
    ),
    (
      'Contenus et disponibilité',
      'Les contenus sont fournis à titre informatif et spirituel. Certaines fonctions nécessitent une connexion Internet; les ressources déjà téléchargées peuvent rester disponibles hors ligne. L’Église peut actualiser ou interrompre une fonction pour maintenance.',
    ),
    (
      'Respect et contenus transmis',
      'Les demandes, témoignages et renseignements envoyés doivent être exacts et respectueux. N’envoyez pas les informations personnelles d’une autre personne sans son accord.',
    ),
    (
      'Données personnelles',
      'Les informations transmises dans les formulaires servent à répondre à votre demande et à gérer votre accès. Elles sont consultées par les personnes autorisées de l’administration et ne doivent pas être utilisées à d’autres fins.',
    ),
    (
      'Acceptation',
      'Ces conditions sont consultables à tout moment. Leur acceptation n’est pas obligatoire pour créer un compte.',
    ),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Conditions générales d’utilisation')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text(
          'Conditions générales d’utilisation',
          style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 8),
        const Text(
          'Version consultable — aucune case d’acceptation n’est requise à l’inscription.',
          style: TextStyle(color: Color(0xFF687386)),
        ),
        const SizedBox(height: 12),
        for (final section in sections)
          Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  section.$1,
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 5),
                Text(section.$2, style: const TextStyle(height: 1.55)),
              ],
            ),
          ),
      ],
    ),
  );
}

class GiveScreen extends StatefulWidget {
  const GiveScreen({super.key});

  @override
  State<GiveScreen> createState() => _GiveScreenState();
}

class _GiveScreenState extends State<GiveScreen> {
  late Future<List<String>> donationHistory;
  Timer? introTimer;
  bool showIntro = true;

  @override
  void initState() {
    super.initState();
    donationHistory = _loadHistory();
    introTimer = Timer(const Duration(seconds: 5), () {
      if (mounted) setState(() => showIntro = false);
    });
  }

  Future<List<String>> _loadHistory() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getStringList('egc_donation_history') ?? [];
  }

  @override
  void dispose() {
    introTimer?.cancel();
    super.dispose();
  }

  void _goBack() {
    _popCurrentRouteOrReturnToPreviousSection(context);
  }

  Future<void> _recordDonation(String method, int amount, String status) async {
    final prefs = await SharedPreferences.getInstance();
    final history = prefs.getStringList('egc_donation_history') ?? [];
    history.insert(
      0,
      '${DateTime.now().toIso8601String()} · $method · $amount FCFA · $status',
    );
    await prefs.setStringList(
      'egc_donation_history',
      history.take(50).toList(),
    );
    if (mounted) setState(() => donationHistory = _loadHistory());
  }

  Future<void> _showMobileProvider(String provider) async {
    await showDialog<void>(
      context: context,
      useSafeArea: false,
      builder: (context) => _MobileDonationSheet(
        provider: provider,
        onDonationRecorded: (amount, status) =>
            _recordDonation(provider, amount, status),
      ),
    );
  }

  Future<void> _showUnavailableMethod(String method) async {
    await showDialog<void>(
      context: context,
      useSafeArea: false,
      builder: (context) =>
          _UnavailableDonationSheet(method: method, history: donationHistory),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (showIntro) {
      return Scaffold(
        body: Stack(
          fit: StackFit.expand,
          children: [
            TweenAnimationBuilder<double>(
              tween: Tween(begin: 1, end: 1.07),
              duration: const Duration(seconds: 5),
              curve: Curves.easeOut,
              builder: (context, scale, child) =>
                  Transform.scale(scale: scale, child: child),
              child: Image.asset(
                'assets/images/donation-section-banner.jpeg',
                fit: BoxFit.cover,
              ),
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                  colors: [Color(0xB8071223), Color(0x75071223)],
                ),
              ),
            ),
            Positioned(
              top: 8,
              left: 8,
              child: SafeArea(
                child: IconButton.filledTonal(
                  key: const ValueKey('donation-back-button'),
                  tooltip: 'Retour',
                  onPressed: _goBack,
                  style: IconButton.styleFrom(
                    backgroundColor: const Color(0xB3071223),
                    foregroundColor: egcSoftWhite,
                  ),
                  icon: const Icon(Icons.arrow_back),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(28),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Image.asset(
                    'assets/images/logoNew-transparent.png',
                    width: 104,
                    height: 76,
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'OFFRANDES & DÎMES',
                    style: TextStyle(
                      color: Color(0xFFF0D47A),
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 2,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Je donne à EGC',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: egcSoftWhite,
                      fontSize: 40,
                      height: 1,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Votre générosité soutient la mission de l’Église et ses actions auprès de la communauté.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Color(0xE6FFFFFF), height: 1.6),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    '« Que chacun donne comme il l’a résolu en son cœur, sans tristesse ni contrainte ; car Dieu aime celui qui donne avec joie. »',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Color(0xE0FFFFFF),
                      fontSize: 13,
                      fontStyle: FontStyle.italic,
                      height: 1.6,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    '2 Corinthiens 9:7',
                    style: TextStyle(
                      color: Color(0xFFF0D47A),
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          key: const ValueKey('donation-back-button'),
          tooltip: 'Retour',
          onPressed: _goBack,
          icon: const Icon(Icons.arrow_back),
        ),
        title: const Text('Dons et offrandes'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 18, 16, 32),
        children: [
          Container(
            height: 300,
            padding: const EdgeInsets.all(22),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(27),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF173B70), Color(0xFF102A50)],
              ),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x38102A50),
                  blurRadius: 28,
                  offset: Offset(0, 14),
                ),
              ],
            ),
            child: Stack(
              children: [
                const Positioned(
                  right: -80,
                  bottom: -110,
                  child: SizedBox(
                    width: 240,
                    height: 240,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.fromBorderSide(
                          BorderSide(color: Color(0x20FFFFFF)),
                        ),
                      ),
                    ),
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Image.asset(
                      'assets/images/logoNew-transparent.png',
                      width: 112,
                      height: 48,
                      alignment: Alignment.centerLeft,
                    ),
                    const Spacer(),
                    const Text(
                      'OFFRANDES & DÎMES',
                      style: TextStyle(
                        color: Color(0xFFD7E5F7),
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.4,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Je donne à l’Église\nGlorieuse du Christ',
                      style: TextStyle(
                        color: egcSoftWhite,
                        fontSize: 28,
                        height: 1.08,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Votre générosité fait avancer l’œuvre de Dieu.',
                      style: TextStyle(color: Color(0xC7FFFFFF), fontSize: 12),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          const Text(
            'Choisissez votre moyen de don',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 12),
          GridView.count(
            crossAxisCount: 2,
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            childAspectRatio: 1.05,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            children: [
              _donationMethod(
                key: const ValueKey('donation-method-mtn'),
                imageAsset: 'assets/images/mtn-payment-card.png',
                title: 'MTN Mobile Money',
                description: 'Paiement mobile',
                onTap: () => _showMobileProvider('MTN Mobile Money'),
              ),
              _donationMethod(
                key: const ValueKey('donation-method-airtel'),
                imageAsset: 'assets/images/airtel-payment-card.png',
                title: 'Airtel Money',
                description: 'Paiement mobile',
                onTap: () => _showMobileProvider('Airtel Money'),
              ),
              _donationMethod(
                key: const ValueKey('donation-method-paypal'),
                imageAsset: 'assets/images/paypal-payment-card.png',
                title: 'PayPal',
                description: 'Bientôt disponible',
                status: 'Bientôt',
                onTap: () => _showUnavailableMethod('paypal'),
              ),
              _donationMethod(
                key: const ValueKey('donation-method-visa'),
                imageAsset: 'assets/images/visa-payment-card.png',
                title: 'Visa Classic',
                description: 'Bientôt disponible',
                status: 'Bientôt',
                onTap: () => _showUnavailableMethod('visa'),
              ),
            ],
          ),
          const Padding(
            padding: EdgeInsets.fromLTRB(2, 14, 2, 0),
            child: Text(
              'Les dons par opérateur mobile enregistrent une demande sans prélèvement. PayPal et Visa seront disponibles après configuration des comptes officiels.',
              style: TextStyle(
                color: Color(0xFF687386),
                fontSize: 11,
                height: 1.6,
              ),
            ),
          ),
          const SizedBox(height: 20),
          Container(
            padding: const EdgeInsets.all(17),
            decoration: BoxDecoration(
              color: Colors.white,
              border: Border.all(color: egcSurfaceBorder),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '2 Corinthiens 9:7',
                  style: TextStyle(color: egcBlue, fontWeight: FontWeight.w800),
                ),
                SizedBox(height: 8),
                Text(
                  'Que chacun donne comme il l’a résolu en son cœur, sans tristesse ni contrainte ; car Dieu aime celui qui donne avec joie.',
                  style: TextStyle(
                    color: Color(0xFF687386),
                    fontSize: 12,
                    fontStyle: FontStyle.italic,
                    height: 1.65,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _donationMethod({
    required Key key,
    required String imageAsset,
    required String title,
    required String description,
    required VoidCallback onTap,
    String? status,
  }) => Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(16),
    child: InkWell(
      key: key,
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          border: Border.all(color: egcSurfaceBorder),
          borderRadius: BorderRadius.circular(16),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    imageAsset,
                    fit: BoxFit.contain,
                    semanticLabel: title,
                  ),
                  const Positioned(top: 8, right: 8, child: _DemoBadge()),
                ],
              ),
            ),
            const SizedBox(height: 7),
            Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: egcDeepBlue,
                fontSize: 13,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 2),
            Row(
              children: [
                Expanded(
                  child: Text(
                    description,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xFF687386),
                      fontSize: 10,
                    ),
                  ),
                ),
                if (status != null)
                  Text(
                    status,
                    style: const TextStyle(
                      color: Color(0xFF687386),
                      fontSize: 9,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
}

class _MobileDonationSheet extends StatefulWidget {
  const _MobileDonationSheet({
    required this.provider,
    required this.onDonationRecorded,
  });

  final String provider;
  final Future<void> Function(int amount, String status) onDonationRecorded;

  @override
  State<_MobileDonationSheet> createState() => _MobileDonationSheetState();
}

class _MobileDonationSheetState extends State<_MobileDonationSheet>
    with SingleTickerProviderStateMixin {
  final name = TextEditingController();
  final phone = TextEditingController();
  final amount = TextEditingController();
  late final AnimationController cardAnimation;
  bool _reduceMotion = false;
  bool sending = false;
  String message = '';

  @override
  void initState() {
    super.initState();
    unawaited(_prefillMemberDetails());
    cardAnimation = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 7),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_enableImmersiveSystemUi());
    });
  }

  Future<void> _prefillMemberDetails() async {
    try {
      final member = await _loadMemberContext();
      final profile = member.profile;
      if (profile == null) return;
      _prefillMemberField(name, profile, 'firstName');
      final firstName = name.text.trim();
      final lastName = profile['lastName'];
      if (lastName is String &&
          lastName.trim().isNotEmpty &&
          !firstName.contains(lastName.trim())) {
        name.text = '$firstName ${lastName.trim()}'.trim();
      }
      final rawPhone = profile['phone'];
      if (rawPhone is String && phone.text.isEmpty) {
        var digits = rawPhone.replaceAll(RegExp(r'\D'), '');
        if (digits.length == 12 && digits.startsWith('242')) {
          digits = digits.substring(3);
        }
        phone.text = digits;
      }
    } catch (error, stackTrace) {
      debugPrint('Impossible de préremplir le don : $error\n$stackTrace');
      if (mounted) {
        setState(
          () => message = 'Impossible de charger votre profil. Vous pouvez saisir vos coordonnées manuellement.',
        );
      }
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    if (reduceMotion == _reduceMotion &&
        cardAnimation.isAnimating == !reduceMotion) {
      return;
    }
    _reduceMotion = reduceMotion;
    if (reduceMotion) {
      cardAnimation
        ..stop()
        ..value = 0;
    } else {
      cardAnimation.repeat();
    }
  }

  @override
  void dispose() {
    name.dispose();
    phone.dispose();
    amount.dispose();
    cardAnimation.dispose();
    super.dispose();
  }

  String _uuid() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes
        .map((byte) => byte.toRadixString(16).padLeft(2, '0'))
        .join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  Future<void> submit() async {
    final amountValue = int.tryParse(amount.text);
    if (name.text.trim().length < 3 ||
        !RegExp(r"^[a-zA-ZÀ-ÿ\s'-]+$").hasMatch(name.text.trim()) ||
        !RegExp(r'^\d{9}$').hasMatch(phone.text) ||
        amountValue == null ||
        amountValue < 100 ||
        amountValue > 10000000) {
      setState(
        () => message = 'Vérifiez votre nom, votre numéro à 9 chiffres et le montant (minimum 100 FCFA).',
      );
      _showFormAlert(context, message);
      return;
    }
    if (!mounted) return;
    setState(() {
      sending = true;
      message = '';
    });
    try {
      final member = await _loadMemberContext();
      final response = await http.post(
        Uri.parse('$apiUrl/api/pay'),
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': _uuid(),
          ...member.headers,
        },
        body: jsonEncode({
          'noms_prenoms': name.text.trim(),
          'phone': phone.text,
          'amount': amountValue,
          'operator': widget.provider,
        }),
      );
      final decoded = jsonDecode(response.body);
      if (decoded is! Map ||
          response.statusCode < 200 ||
          response.statusCode >= 300 ||
          decoded['success'] != true) {
        final reason = decoded is Map ? decoded['message'] : null;
        throw Exception(reason ?? 'Demande de don indisponible.');
      }
      await widget.onDonationRecorded(
        amountValue,
        decoded['status']?.toString() ?? 'pending_provider',
      );
      if (!mounted) return;
      final paymentUrl = decoded['payment_url']?.toString();
      if (paymentUrl != null && paymentUrl.isNotEmpty) {
        final opened = await launchUrl(
          Uri.parse(paymentUrl),
          mode: LaunchMode.externalApplication,
        );
        if (!opened) throw Exception('Impossible d’ouvrir le paiement.');
      }
      if (mounted) {
        setState(
          () => message =
              decoded['message']?.toString() ??
              'Demande enregistrée. Aucun paiement n’a été effectué.',
        );
        _showFormAlert(context, message, success: true);
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => message = error.toString().replaceFirst('Exception: ', ''),
        );
        _showFormAlert(context, message);
      }
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isMtn = widget.provider == 'MTN Mobile Money';
    return Dialog.fullscreen(
      child: Scaffold(
        appBar: AppBar(
          primary: false,
          leading: IconButton(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.arrow_back),
          ),
          title: Text(widget.provider),
        ),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            _AnimatedProviderCard(
              controller: cardAnimation,
              imageAsset: isMtn
                  ? 'assets/images/mtn-payment-card.png'
                  : 'assets/images/airtel-payment-card.png',
              backImageAsset: isMtn
                  ? 'assets/images/mtn-payment-card-back.png'
                  : 'assets/images/airtel-payment-card-back.png',
            ),
            const SizedBox(height: 4),
            const Text(
              'DON PAR OPÉRATEUR MOBILE',
              style: TextStyle(
                color: Color(0xFF173B70),
                fontSize: 9,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.3,
              ),
            ),
            const SizedBox(height: 5),
            const Text(
              'Informations du don',
              style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800),
            ),
            const Text('Renseignez vos coordonnées et le montant souhaité.'),
            const SizedBox(height: 16),
            _textField(name, 'Noms et prénoms'),
            _textField(
              phone,
              'Numéro de téléphone',
              keyboardType: TextInputType.phone,
            ),
            _textField(
              amount,
              'Montant (FCFA)',
              keyboardType: TextInputType.number,
            ),
            FilledButton(
              onPressed: sending ? null : submit,
              style: FilledButton.styleFrom(
                backgroundColor: isMtn
                    ? const Color(0xFFFFCC00)
                    : const Color(0xFFE30613),
                foregroundColor: isMtn ? const Color(0xFF1A1A1A) : Colors.white,
              ),
              child: Text(
                sending ? 'Enregistrement…' : 'Payer avec ${widget.provider}',
              ),
            ),
            OutlinedButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Retour'),
            ),
            if (message.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  message,
                  style: TextStyle(
                    color:
                        message.contains('impossible') ||
                            message.contains('Vérifiez') ||
                            message.contains('indisponible')
                        ? Colors.red.shade700
                        : egcBlue,
                  ),
                ),
              ),
            const SizedBox(height: 8),
            const Text(
              'La demande est enregistrée sans prélèvement. Aucun paiement ne sera effectué avant l’activation du service.',
              style: TextStyle(
                color: Color(0xFF687386),
                fontSize: 11,
                height: 1.55,
              ),
            ),
            FutureBuilder<List<String>>(
              future: SharedPreferences.getInstance().then(
                (prefs) => prefs.getStringList('egc_donation_history') ?? [],
              ),
              builder: (context, snapshot) {
                final entries = (snapshot.data ?? [])
                    .where((entry) => entry.contains(widget.provider))
                    .toList();
                return ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  title: Text('Historique (${entries.length})'),
                  children: [
                    if (entries.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(12),
                        child: Text('Aucun don enregistré pour ce moyen.'),
                      )
                    else
                      for (final entry in entries.take(10))
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(entry.split(' · ').skip(1).join(' · ')),
                          subtitle: Text(entry.split(' · ').first),
                        ),
                    const Padding(
                      padding: EdgeInsets.all(8),
                      child: Text(
                        'Les éléments sont conservés sur cet appareil.',
                        style: TextStyle(fontSize: 11),
                      ),
                    ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _UnavailableDonationSheet extends StatefulWidget {
  const _UnavailableDonationSheet({
    required this.method,
    required this.history,
  });

  final String method;
  final Future<List<String>> history;

  @override
  State<_UnavailableDonationSheet> createState() =>
      _UnavailableDonationSheetState();
}

class _UnavailableDonationSheetState extends State<_UnavailableDonationSheet>
    with SingleTickerProviderStateMixin {
  final amount = TextEditingController();
  late final AnimationController cardAnimation;
  bool _reduceMotion = false;

  @override
  void initState() {
    super.initState();
    cardAnimation = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 7),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    if (reduceMotion == _reduceMotion &&
        cardAnimation.isAnimating == !reduceMotion) {
      return;
    }
    _reduceMotion = reduceMotion;
    if (reduceMotion) {
      cardAnimation
        ..stop()
        ..value = 0;
    } else {
      cardAnimation.repeat();
    }
  }

  @override
  void dispose() {
    amount.dispose();
    cardAnimation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isPaypal = widget.method == 'paypal';
    final title = isPaypal ? 'PayPal' : 'Visa Classic';
    final historyMethod = isPaypal ? 'PayPal' : 'Visa Classic';
    return Dialog.fullscreen(
      child: Scaffold(
        appBar: AppBar(
          primary: false,
          leading: IconButton(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.arrow_back),
          ),
          title: Text(title),
        ),
        body: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            _AnimatedProviderCard(
              controller: cardAnimation,
              imageAsset: widget.method == 'paypal'
                  ? 'assets/images/paypal-payment-card.png'
                  : 'assets/images/visa-payment-card.png',
              backImageAsset: widget.method == 'paypal'
                  ? 'assets/images/paypal-payment-card-back.png'
                  : 'assets/images/visa-payment-card-back.png',
            ),
            Text(
              'PAIEMENT EN LIGNE',
              style: const TextStyle(
                color: Color(0xFF173B70),
                fontSize: 9,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.3,
              ),
            ),
            const SizedBox(height: 5),
            const Text(
              'Préparer votre don',
              style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800),
            ),
            const Text('Indiquez le montant que vous souhaitez offrir.'),
            const SizedBox(height: 12),
            const Text('Montant (FCFA)'),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [1000, 5000, 10000].map((value) {
                final selected = int.tryParse(amount.text) == value;
                return ChoiceChip(
                  label: Text(value.toString()),
                  selected: selected,
                  onSelected: (_) =>
                      setState(() => amount.text = value.toString()),
                );
              }).toList(),
            ),
            _textField(
              amount,
              'Autre montant',
              keyboardType: TextInputType.number,
            ),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFFFFF6E5),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Text(
                isPaypal
                    ? 'Compte PayPal non connecté. Le paiement sera disponible dès que le compte officiel de l’Église sera connecté.'
                    : 'Le paiement par carte Visa sera disponible dès que le service officiel de l’Église sera configuré.',
                style: const TextStyle(height: 1.5),
              ),
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: null,
              child: const Text('Bientôt disponible'),
            ),
            OutlinedButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Retour aux moyens de don'),
            ),
            FutureBuilder<List<String>>(
              future: widget.history,
              builder: (context, snapshot) {
                final entries = (snapshot.data ?? [])
                    .where((entry) => entry.contains(historyMethod))
                    .toList();
                return ExpansionTile(
                  title: Text('Historique (${entries.length})'),
                  children: [
                    if (entries.isEmpty)
                      const ListTile(
                        title: Text('Aucun don enregistré pour ce moyen.'),
                      )
                    else
                      for (final entry in entries) ListTile(title: Text(entry)),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _DemoBadge extends StatelessWidget {
  const _DemoBadge();

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: const Color(0xD9173B70),
      borderRadius: BorderRadius.circular(8),
    ),
    child: const Padding(
      padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      child: Text(
        'DÉMO',
        style: TextStyle(
          color: egcSoftWhite,
          fontSize: 9,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.8,
        ),
      ),
    ),
  );
}

class _AnimatedProviderCard extends StatelessWidget {
  const _AnimatedProviderCard({
    required this.controller,
    required this.imageAsset,
    required this.backImageAsset,
  });

  final AnimationController controller;
  final String imageAsset;
  final String backImageAsset;

  double _flip(double value) {
    if (value < 0.18) return 0;
    if (value < 0.43) {
      return pi * Curves.easeInOut.transform((value - 0.18) / 0.25);
    }
    if (value < 0.57) return pi;
    if (value < 0.82) {
      return pi + pi * Curves.easeInOut.transform((value - 0.57) / 0.25);
    }
    return 2 * pi;
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: controller,
    builder: (context, _) {
      final t = controller.value;
      final angle = _flip(t);
      final isFront = angle % (2 * pi) < pi / 2 || angle % (2 * pi) > pi * 1.5;
      final rockPhase = (t * 7 / 4) % 1;
      final rockProgress = rockPhase < 0.5
          ? Curves.easeInOut.transform(rockPhase * 2)
          : Curves.easeInOut.transform((rockPhase - 0.5) * 2);
      final rockYaw = rockPhase < 0.5
          ? -3 + 6 * rockProgress
          : 3 - 6 * rockProgress;
      final rockPitch = rockPhase < 0.5
          ? 1 - 2 * rockProgress
          : -1 + 2 * rockProgress;
      final rockY = rockPhase < 0.5 ? -2 * rockProgress : -2 + 2 * rockProgress;
      return Padding(
        padding: const EdgeInsets.fromLTRB(0, 2, 0, 17),
        child: Center(
          child: AspectRatio(
            aspectRatio: 1.58,
            child: Transform(
              alignment: Alignment.center,
              transform: Matrix4.identity()
                ..setEntry(3, 2, 1 / 1000)
                ..rotateY(rockYaw * pi / 180)
                ..rotateX(rockPitch * pi / 180)
                ..translateByDouble(0, rockY, 0, 1),
              child: Transform(
                alignment: Alignment.center,
                transform: Matrix4.identity()..rotateY(angle),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    _providerFace(
                      back: false,
                      visible: isFront,
                      imageAsset: imageAsset,
                    ),
                    _providerFace(
                      back: true,
                      visible: !isFront,
                      imageAsset: backImageAsset,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    },
  );

  Widget _providerFace({
    required bool back,
    required bool visible,
    required String imageAsset,
  }) {
    final face = Opacity(
      opacity: visible ? 1 : 0,
      child: Container(
        decoration: BoxDecoration(
          color: Colors.transparent,
          border: Border.all(color: const Color(0x42FFFFFF)),
          borderRadius: BorderRadius.circular(20),
          boxShadow: const [
            BoxShadow(
              color: Color(0x26000000),
              blurRadius: 16,
              offset: Offset(0, 8),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(imageAsset, fit: BoxFit.cover),
              const Positioned(top: 10, right: 10, child: _DemoBadge()),
            ],
          ),
        ),
      ),
    );
    if (!back) return face;
    return Transform(
      alignment: Alignment.center,
      transform: Matrix4.identity()..rotateY(pi),
      child: face,
    );
  }
}

class ImpactGroupsScreen extends StatefulWidget {
  const ImpactGroupsScreen({super.key});

  @override
  State<ImpactGroupsScreen> createState() => _ImpactGroupsScreenState();
}

class _ImpactGroupsScreenState extends State<ImpactGroupsScreen> {
  final search = TextEditingController();
  late Future<List<Map<String, dynamic>>> groups;

  @override
  void initState() {
    super.initState();
    groups = _load();
  }

  Future<List<Map<String, dynamic>>> _load() async {
    final data = await _apiRequest('/api/impact-groups');
    return (data as List).cast<Map<String, dynamic>>();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Famille EGC')),
    body: Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: TextField(
            controller: search,
            decoration: const InputDecoration(
              labelText: 'Rechercher un quartier',
              prefixIcon: Icon(Icons.search),
            ),
            onChanged: (_) => setState(() {}),
          ),
        ),
        Expanded(
          child: FutureBuilder<List<Map<String, dynamic>>>(
            future: groups,
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return const Center(
                  child: Text('Impossible de charger les groupes.'),
                );
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              final filtered = snapshot.data!
                  .where(
                    (group) => group['area'].toString().toLowerCase().contains(
                      search.text.trim().toLowerCase(),
                    ),
                  )
                  .toList();
              if (filtered.isEmpty) {
                return const Center(
                  child: Text('Aucune famille pour cette recherche.'),
                );
              }
              return ListView.builder(
                itemCount: filtered.length,
                itemBuilder: (_, i) {
                  final group = filtered[i];
                  return Card(
                    margin: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                    child: ListTile(
                      title: Text(
                        group['name'] ?? '',
                        style: const TextStyle(fontWeight: FontWeight.w800),
                      ),
                      subtitle: Text(
                        [
                          group['area'],
                          if ((group['schedule'] ?? '').toString().isNotEmpty)
                            group['schedule'],
                          if ((group['leader'] ?? '').toString().isNotEmpty)
                            'Responsable : ${group['leader']}',
                        ].join('\n'),
                      ),
                    ),
                  );
                },
              );
            },
          ),
        ),
      ],
    ),
  );
}

class TestimoniesScreen extends StatefulWidget {
  const TestimoniesScreen({super.key});

  @override
  State<TestimoniesScreen> createState() => _TestimoniesScreenState();
}

class _TestimoniesScreenState extends State<TestimoniesScreen> {
  final title = TextEditingController();
  final name = TextEditingController();
  final message = TextEditingController();
  final recorder = AudioRecorder();
  final audioPlayer = AudioPlayer();
  bool anonymous = false;
  bool consent = false;
  bool sending = false;
  bool recording = false;
  bool playing = false;
  String feedback = '';
  String? audioPath;
  int elapsedSeconds = 0;
  Timer? recordingTimer;

  @override
  void initState() {
    super.initState();
    unawaited(_prefillMemberDetails());
  }

  Future<void> _prefillMemberDetails() async {
    try {
      final member = await _loadMemberContext();
      _prefillMemberField(name, member.profile, 'firstName');
      final lastName = member.profile?['lastName'];
      if (lastName is String &&
          lastName.trim().isNotEmpty &&
          name.text.trim().isNotEmpty) {
        name.text = '${name.text.trim()} ${lastName.trim()}';
      }
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de préremplir le témoignage : $error\n$stackTrace',
      );
      if (mounted) {
        setState(
          () => feedback = 'Impossible de charger votre profil. Vous pouvez saisir votre nom manuellement.',
        );
      }
    }
  }

  @override
  void dispose() {
    recordingTimer?.cancel();
    unawaited(recorder.dispose());
    unawaited(audioPlayer.dispose());
    title.dispose();
    name.dispose();
    message.dispose();
    super.dispose();
  }

  Future<void> startRecording() async {
    try {
      if (!await recorder.hasPermission()) {
        setState(
          () => feedback =
              'Autorisez l’accès au microphone dans les paramètres Android.',
        );
        return;
      }
      final directory = await getTemporaryDirectory();
      final path =
          '${directory.path}${Platform.pathSeparator}egc-testimony-${DateTime.now().millisecondsSinceEpoch}.m4a';
      await recorder.start(
        const RecordConfig(
          encoder: AudioEncoder.aacLc,
          bitRate: 64000,
          sampleRate: 44100,
          numChannels: 1,
        ),
        path: path,
      );
      setState(() {
        audioPath = null;
        elapsedSeconds = 0;
        recording = true;
        feedback = '';
      });
      recordingTimer = Timer.periodic(const Duration(seconds: 1), (_) async {
        if (!mounted) return;
        setState(() => elapsedSeconds++);
        if (elapsedSeconds >= 180) await stopRecording();
      });
    } catch (error) {
      if (mounted) {
        setState(() => feedback = 'Enregistrement impossible : $error');
      }
    }
  }

  Future<void> stopRecording() async {
    recordingTimer?.cancel();
    final path = await recorder.stop();
    if (!mounted) return;
    setState(() {
      recording = false;
      audioPath = path;
    });
    if (path == null || !await File(path).exists()) {
      setState(() => feedback = 'Aucun enregistrement audio n’a été créé.');
      return;
    }
    if (await File(path).length() > 12 * 1024 * 1024) {
      await File(path).delete();
      setState(() {
        audioPath = null;
        feedback = 'L’enregistrement dépasse la limite de 12 Mo.';
      });
    }
  }

  Future<void> togglePlayback() async {
    final path = audioPath;
    if (path == null) return;
    try {
      if (playing) {
        await audioPlayer.stop();
      } else {
        await audioPlayer.play(DeviceFileSource(path));
      }
      setState(() => playing = !playing);
      audioPlayer.onPlayerComplete.first.then((_) {
        if (mounted) setState(() => playing = false);
      });
    } catch (error) {
      setState(() => feedback = 'Lecture audio impossible : $error');
    }
  }

  Future<void> submit() async {
    if (title.text.trim().length < 3 ||
        !consent ||
        (message.text.trim().length < 10 && audioPath == null)) {
      setState(
        () => feedback =
            'Indiquez un titre, un texte ou audio et votre autorisation.',
      );
      _showFormAlert(context, feedback);
      return;
    }
    setState(() {
      sending = true;
      feedback = '';
    });
    try {
      final submittedAudioPath = audioPath;
      final mailboxToken = _createFormationStatusToken();
      final member = await _loadMemberContext();
      final request =
          http.MultipartRequest('POST', Uri.parse('$apiUrl/api/testimonies'))
            ..headers.addAll(member.headers)
            ..fields.addAll({
              'title': title.text.trim(),
              'name': anonymous ? '' : name.text.trim(),
              'message': message.text.trim(),
              'anonymous': '$anonymous',
              'consent': 'true',
              'mailboxToken': mailboxToken,
            });
      if (submittedAudioPath != null) {
        request.files.add(
          await http.MultipartFile.fromPath(
            'audio',
            submittedAudioPath,
            contentType: MediaType('audio', 'mp4'),
          ),
        );
      }
      final streamed = await request.send();
      final response = await http.Response.fromStream(streamed);
      final data = jsonDecode(response.body);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(
          data is Map
              ? data['message'] ?? 'Envoi impossible.'
              : 'Envoi impossible.',
        );
      }
      var mailboxTokenSaved = true;
      try {
        await _saveTestimonyMailboxToken(mailboxToken);
      } catch (error, stackTrace) {
        mailboxTokenSaved = false;
        debugPrint(
          'Témoignage envoyé, mais impossible d’enregistrer le jeton du courrier : '
          '$error\n$stackTrace',
        );
      }
      if (!mounted) return;
      setState(() {
        title.clear();
        name.clear();
        message.clear();
        consent = false;
        audioPath = null;
        feedback = mailboxTokenSaved
            ? 'Merci. Votre témoignage est réservé à l’équipe d’administration.'
            : 'Votre témoignage a bien été envoyé, mais l’accès à votre courrier n’a pas pu être enregistré sur cet appareil.';
      });
      _showFormAlert(context, feedback, success: mailboxTokenSaved);
      if (submittedAudioPath != null &&
          await File(submittedAudioPath).exists()) {
        await File(submittedAudioPath).delete();
      }
    } catch (error) {
      if (!mounted) return;
      setState(
        () => feedback = error.toString().replaceFirst('Exception: ', ''),
      );
      _showFormAlert(context, feedback);
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Partager un témoignage')),
    body: ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text(
          'Partagez ce que Dieu accomplit',
          style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
        ),
        const Text(
          'Votre témoignage sera consultable uniquement par l’équipe d’administration.',
        ),
        const SizedBox(height: 16),
        const Divider(height: 36),
        const Text(
          'Partager mon témoignage',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 19),
        ),
        _textField(title, 'Titre'),
        if (!anonymous) _textField(name, 'Nom'),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Envoyer anonymement'),
          value: anonymous,
          onChanged: (value) => setState(() => anonymous = value),
        ),
        _textField(
          message,
          'Votre témoignage (10 caractères minimum)',
          maxLines: 5,
        ),
        OutlinedButton.icon(
          onPressed: sending
              ? null
              : recording
              ? stopRecording
              : startRecording,
          icon: Icon(recording ? Icons.stop : Icons.mic),
          label: Text(
            recording
                ? 'Arrêter l’enregistrement (${elapsedSeconds}s / 180s)'
                : 'Enregistrer un témoignage audio',
          ),
        ),
        if (audioPath != null)
          TextButton.icon(
            onPressed: togglePlayback,
            icon: Icon(playing ? Icons.stop : Icons.play_arrow),
            label: Text(
              playing ? 'Arrêter l’écoute' : 'Écouter l’enregistrement',
            ),
          ),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          value: consent,
          onChanged: (value) => setState(() => consent = value ?? false),
          title: const Text(
            'J’autorise l’équipe d’administration à consulter mon témoignage.',
          ),
        ),
        FilledButton(
          onPressed: sending ? null : submit,
          child: Text(sending ? 'Envoi…' : 'Envoyer mon témoignage'),
        ),
        if (feedback.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text(feedback),
          ),
      ],
    ),
  );
}

class VideoArchiveScreen extends StatefulWidget {
  const VideoArchiveScreen({super.key});

  @override
  State<VideoArchiveScreen> createState() => _VideoArchiveScreenState();
}

Widget _youtubeCover(String videoId, {BoxFit fit = BoxFit.cover}) =>
    CachedNetworkImage(
      imageUrl: 'https://i.ytimg.com/vi/$videoId/maxresdefault.jpg',
      fit: fit,
      placeholder: (_, _) => const ColoredBox(color: egcDeepBlue),
      errorWidget: (_, _, _) => CachedNetworkImage(
        imageUrl: 'https://i.ytimg.com/vi/$videoId/hqdefault.jpg',
        fit: fit,
        placeholder: (_, _) => const ColoredBox(color: egcDeepBlue),
        errorWidget: (_, _, _) => const ColoredBox(
          color: egcDeepBlue,
          child: Icon(Icons.live_tv, color: Colors.white70, size: 42),
        ),
      ),
    );

DateTime? _videoArchiveDate(Map<String, dynamic> video) =>
    DateTime.tryParse(video['date']?.toString() ?? '') ??
    DateTime.tryParse(video['published']?.toString() ?? '');

List<Map<String, dynamic>> selectRecentSundayVideos(
  List<Map<String, dynamic>> videos, {
  int limit = 4,
}) {
  if (limit <= 0) return [];
  final ordered = videos.asMap().entries.toList()
    ..sort((left, right) {
      final leftDate = _videoArchiveDate(left.value);
      final rightDate = _videoArchiveDate(right.value);
      if (leftDate != null && rightDate != null) {
        final byDate = rightDate.compareTo(leftDate);
        if (byDate != 0) return byDate;
      } else if (leftDate != null) {
        return -1;
      } else if (rightDate != null) {
        return 1;
      }
      return left.key.compareTo(right.key);
    });

  final seenSundays = <String>{};
  final recent = <Map<String, dynamic>>[];
  for (final entry in ordered) {
    final sunday = int.tryParse(entry.value['sundayOfMonth']?.toString() ?? '');
    if (sunday == null || sunday < 1 || sunday > 5) continue;

    final eventDate = _videoArchiveDate(entry.value);
    if (eventDate == null) continue;
    final dateKey = eventDate.toIso8601String().substring(0, 10);
    if (!seenSundays.add(dateKey)) continue;
    recent.add(entry.value);
    if (recent.length == limit) break;
  }
  return recent;
}

String _decodeYouTubeXml(String value) => value
    .replaceAllMapped(RegExp(r'&#x([0-9a-fA-F]+);'), (match) {
      final codePoint = int.tryParse(match[1]!, radix: 16);
      return codePoint == null ? match[0]! : String.fromCharCode(codePoint);
    })
    .replaceAllMapped(RegExp(r'&#(\d+);'), (match) {
      final codePoint = int.tryParse(match[1]!);
      return codePoint == null ? match[0]! : String.fromCharCode(codePoint);
    })
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');

List<Map<String, dynamic>> parseYouTubeSundayFeed(String xml) {
  final videos = <Map<String, dynamic>>[];
  final seenIds = <String>{};
  final sundayTitle = RegExp(
    r'\bdimanche\b|\bculte\b.*\bdimanche\b',
    caseSensitive: false,
  );
  final dateInTitle = RegExp(r'\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b');

  for (final entry in RegExp(
    r'<entry\b[^>]*>([\s\S]*?)</entry>',
  ).allMatches(xml)) {
    final content = entry.group(1)!;
    String element(String name) {
      final match = RegExp(
        '<${RegExp.escape(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${RegExp.escape(name)}>',
      ).firstMatch(content);
      return match == null ? '' : _decodeYouTubeXml(match.group(1)!.trim());
    }

    final id = element('yt:videoId');
    final title = element('title');
    final published = element('published');
    if (!RegExp(r'^[\w-]{11}$').hasMatch(id) ||
        !seenIds.add(id) ||
        !sundayTitle.hasMatch(title)) {
      continue;
    }

    final titleDate = dateInTitle.firstMatch(title);
    final eventDate = titleDate == null
        ? DateTime.tryParse(published)
        : DateTime.tryParse(
            '${titleDate[3]}-${titleDate[2]!.padLeft(2, '0')}-${titleDate[1]!.padLeft(2, '0')}',
          );
    if (eventDate == null) continue;

    final date = eventDate.toIso8601String().substring(0, 10);
    videos.add({
      'id': id,
      'title': title,
      'published': published,
      'date': date,
      'sundayOfMonth': (eventDate.day + 6) ~/ 7,
    });
  }

  return selectRecentSundayVideos(videos);
}

class _VideoArchiveScreenState extends State<VideoArchiveScreen> {
  static const _fallbackVideos = <Map<String, dynamic>>[
    {
      'id': '-L5muQwfe28',
      'title': 'Prédication du 1er dimanche du mois',
      'sundayOfMonth': 1,
    },
    {
      'id': '5e6qmOq2spA',
      'title': 'Prédication du 2e dimanche du mois',
      'sundayOfMonth': 2,
    },
    {
      'id': '_SN_Nf5rjBg',
      'title': 'Prédication du 3e dimanche du mois',
      'sundayOfMonth': 3,
    },
    {
      'id': 'MHBnX57oivs',
      'title': 'Prédication du 4e dimanche du mois',
      'sundayOfMonth': 4,
    },
  ];

  late Future<List<Map<String, dynamic>>> videos;
  late Future<Map<String, dynamic>> live;
  String activeTab = 'live';
  Map<String, dynamic>? selectedVideo;
  String videosError = '';
  bool _isFullscreen = false;
  String? playingVideoId;
  final _youtubePlayerKey = GlobalKey<_YoutubeEmbedViewState>();
  _HomeShellState? _homeShell;

  @override
  void initState() {
    super.initState();
    videos = _loadVideos();
    live = _loadLive();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _homeShell = context.findAncestorStateOfType<_HomeShellState>();
  }

  @override
  void dispose() {
    if (_isFullscreen) {
      _homeShell?.setImmersiveMode(false);
      unawaited(_configureFullscreen(false));
    }
    super.dispose();
  }

  Future<List<Map<String, dynamic>>> _loadVideos() async {
    final prefs = await SharedPreferences.getInstance();
    var cached = <Map<String, dynamic>>[];
    final cachedJson = prefs.getString('egc-live-videos');
    if (cachedJson != null) {
      try {
        final value = jsonDecode(cachedJson);
        if (value is List) {
          cached = value
              .whereType<Map>()
              .map(
                (item) => Map<String, dynamic>.fromEntries(
                  item.entries.map(
                    (entry) => MapEntry(entry.key.toString(), entry.value),
                  ),
                ),
              )
              .where((item) => item['id']?.toString().isNotEmpty == true)
              .toList();
        }
      } on FormatException catch (error) {
        debugPrint('Le cache des vidéos est invalide : $error');
      }
    }

    try {
      final response = await http
          .get(Uri.parse('$apiUrl/api/videos'))
          .timeout(const Duration(seconds: 12));
      if (response.statusCode != 200) {
        throw HttpException(
          'Chargement impossible (HTTP ${response.statusCode}).',
        );
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! List) {
        throw const FormatException(
          'La réponse des vidéos doit être une liste.',
        );
      }
      var result = decoded
          .whereType<Map>()
          .map(
            (item) => Map<String, dynamic>.fromEntries(
              item.entries.map(
                (entry) => MapEntry(entry.key.toString(), entry.value),
              ),
            ),
          )
          .where((item) => item['id']?.toString().isNotEmpty == true)
          .toList();
      var feedError = '';
      if (result.isEmpty ||
          !result.any((video) => _videoArchiveDate(video) != null)) {
        try {
          final latestSundays = await _loadRecentSundayFeed();
          if (latestSundays.isNotEmpty) result = latestSundays;
        } on Exception catch (error, stackTrace) {
          debugPrint(
            'Impossible de charger le flux récent des cultes YouTube : '
            '$error\n$stackTrace',
          );
          feedError = 'Les dernières prédications ne sont pas disponibles pour le moment.';
          final cachedRecent = selectRecentSundayVideos(cached);
          if (cachedRecent.any((video) => _videoArchiveDate(video) != null)) {
            result = cachedRecent;
          }
        }
      }
      result = selectRecentSundayVideos(result).isEmpty
          ? result
          : selectRecentSundayVideos(result);
      await prefs.setString('egc-live-videos', jsonEncode(result));
      if (mounted) {
        setState(() {
          final recent = selectRecentSundayVideos(result);
          selectedVideo ??= recent.isNotEmpty
              ? recent.first
              : result.isEmpty
              ? null
              : result.first;
          videosError = feedError;
        });
      }
      return result;
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger les vidéos YouTube : $error\n$stackTrace',
      );
      if (mounted) {
        setState(() {
          videosError = 'Connexion indisponible : les quatre dernières prédications sont affichées.';
          final recent = selectRecentSundayVideos(cached);
          selectedVideo ??= recent.isNotEmpty
              ? recent.first
              : cached.isNotEmpty
              ? cached.first
              : _fallbackVideos.first;
        });
      }
      return cached.isNotEmpty ? cached : _fallbackVideos;
    }
  }

  Future<List<Map<String, dynamic>>> _loadRecentSundayFeed() async {
    final response = await http
        .get(
          Uri.https('www.youtube.com', '/feeds/videos.xml', {
            'channel_id': 'UCQi00Q-CJ5mGtbeMnrlqc4Q',
          }),
        )
        .timeout(const Duration(seconds: 12));
    if (response.statusCode != 200) {
      throw HttpException(
        'Flux YouTube indisponible (HTTP ${response.statusCode}).',
      );
    }
    final recent = parseYouTubeSundayFeed(response.body);
    if (recent.isEmpty) {
      throw const FormatException(
        'Le flux YouTube ne contient aucune prédication récente du dimanche.',
      );
    }
    return recent;
  }

  Future<Map<String, dynamic>> _loadLive() async {
    final prefs = await SharedPreferences.getInstance();
    final cached = prefs.getString('egc_home_live_status');
    Map<String, dynamic>? cachedStatus;
    if (cached != null) {
      try {
        final decoded = jsonDecode(cached);
        if (decoded is Map) {
          cachedStatus = Map<String, dynamic>.fromEntries(
            decoded.entries.map(
              (entry) => MapEntry(entry.key.toString(), entry.value),
            ),
          );
        }
      } on FormatException catch (error) {
        debugPrint('Le statut du direct en cache est invalide : $error');
      }
    }
    try {
      final response = await http
          .get(Uri.parse('$apiUrl/api/live'))
          .timeout(const Duration(seconds: 12));
      if (response.statusCode != 200) {
        throw HttpException(
          'Statut du direct indisponible (HTTP ${response.statusCode}).',
        );
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! Map) {
        throw const FormatException('La réponse du direct est invalide.');
      }
      final result = Map<String, dynamic>.fromEntries(
        decoded.entries.map(
          (entry) => MapEntry(entry.key.toString(), entry.value),
        ),
      );
      await prefs.setString('egc_home_live_status', jsonEncode(result));
      return result;
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger le statut du direct : $error\n$stackTrace',
      );
      return cachedStatus ?? const {};
    }
  }

  String? _liveVideoId(Map<String, dynamic> data) {
    final directId = data['videoId']?.toString();
    if (directId != null && directId.isNotEmpty) return directId;
    final rawUrl = data['url']?.toString();
    if (rawUrl == null || rawUrl.isEmpty) return null;
    try {
      return Uri.parse(rawUrl).queryParameters['v'];
    } on FormatException catch (error) {
      debugPrint('URL du direct invalide : $error');
      return null;
    }
  }

  void _openVideo(String videoId) => setState(() => playingVideoId = videoId);

  Future<void> _enterFullscreen(String videoId) async {
    if (!mounted) return;
    setState(() {
      playingVideoId = videoId;
      _isFullscreen = true;
    });
    _homeShell?.setImmersiveMode(true);
    await _configureFullscreen(true);
  }

  Future<void> _exitFullscreen() async {
    if (!mounted || !_isFullscreen) return;
    setState(() => _isFullscreen = false);
    _homeShell?.setImmersiveMode(false);
    await _configureFullscreen(false);
  }

  Future<void> _configureFullscreen(bool enabled) async {
    try {
      if (enabled) {
        await SystemChrome.setPreferredOrientations(const [
          DeviceOrientation.landscapeLeft,
          DeviceOrientation.landscapeRight,
        ]);
        await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
      } else {
        await SystemChrome.setPreferredOrientations(DeviceOrientation.values);
        await _enableImmersiveSystemUi();
      }
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible de configurer le mode plein écran : $error\n$stackTrace',
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Le mode plein écran n’est pas disponible.'),
          ),
        );
      }
    }
  }

  Widget _fullscreenPlayer() {
    final videoId = playingVideoId;
    if (videoId == null) return const SizedBox.shrink();
    return ColoredBox(
      color: Colors.black,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Center(
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: _YoutubeEmbedView(
                key: _youtubePlayerKey,
                videoId: videoId,
              ),
            ),
          ),
          Positioned(
            top: 10,
            left: 12,
            child: SafeArea(
              child: IconButton.filled(
                key: const ValueKey('direct-exit-fullscreen'),
                tooltip: 'Quitter le plein écran',
                onPressed: () => unawaited(_exitFullscreen()),
                style: IconButton.styleFrom(
                  backgroundColor: const Color(0xB3000000),
                  foregroundColor: egcSoftWhite,
                ),
                icon: const Icon(Icons.fullscreen_exit),
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_isFullscreen,
    onPopInvokedWithResult: (didPop, result) {
      if (!didPop && _isFullscreen) unawaited(_exitFullscreen());
    },
    child: Scaffold(
      appBar: _isFullscreen
          ? null
          : AppBar(title: const Text('Direct et rediffusions')),
      body: _isFullscreen
          ? _fullscreenPlayer()
          : FutureBuilder<List<Map<String, dynamic>>>(
              future: videos,
              builder: (context, videoSnapshot) {
                if (!videoSnapshot.hasData) {
                  return videoSnapshot.hasError
                      ? const Center(
                          child: Text('Impossible de charger les vidéos.'),
                        )
                      : const Center(child: CircularProgressIndicator());
                }
                final allVideos = videoSnapshot.data!;
                final replays = selectRecentSundayVideos(allVideos);
                final displayedVideos = replays;
                final selectedReplayIsRecent = replays.any(
                  (video) =>
                      video['id']?.toString() ==
                      selectedVideo?['id']?.toString(),
                );
                final replay = selectedReplayIsRecent
                    ? selectedVideo
                    : replays.isEmpty
                    ? null
                    : replays.first;
                return FutureBuilder<Map<String, dynamic>>(
                  future: live,
                  builder: (context, liveSnapshot) {
                    final liveData = liveSnapshot.data ?? const {};
                    final liveId = _liveVideoId(liveData);
                    final youtubeData = liveData['youtube'] is Map
                        ? Map<String, dynamic>.from(liveData['youtube'] as Map)
                        : const <String, dynamic>{};
                    final privateLiveData = liveData['privateLive'] is Map
                        ? Map<String, dynamic>.from(
                            liveData['privateLive'] as Map,
                          )
                        : const <String, dynamic>{};
                    final privateLiveIsActive =
                        privateLiveData['actif'] == true;
                    final liveIsActive =
                        youtubeData['visible'] == true &&
                        youtubeData['actif'] == true &&
                        liveId != null;
                    final anyLiveIsActive = liveIsActive || privateLiveIsActive;
                    final showingLive = activeTab == 'live' && liveIsActive;
                    final selected = showingLive
                        ? <String, dynamic>{
                            'id': liveId,
                            'title': 'Direct de l’église',
                          }
                        : replay;
                    final featuredId = selected?['id']?.toString();
                    return ListView(
                      padding: const EdgeInsets.fromLTRB(16, 14, 16, 32),
                      children: [
                        _liveHero(
                          anyLiveIsActive,
                          liveSnapshot.connectionState,
                        ),
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            color: const Color(0xFFE9EEF5),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            children: [
                              _liveTab('live', 'Direct', anyLiveIsActive),
                              _liveTab('videos', 'Prédications', false),
                            ],
                          ),
                        ),
                        if (activeTab == 'live' && privateLiveIsActive) ...[
                          const SizedBox(height: 14),
                          LiveScreen(embedded: true, initialLive: liveData),
                        ],
                        if (activeTab == 'live' && !anyLiveIsActive)
                          Padding(
                            padding: const EdgeInsets.only(top: 14),
                            child: OutlinedButton.icon(
                              onPressed: () => launchUrl(
                                Uri.parse(
                                  'https://www.youtube.com/@egliseglorieuseduchrist',
                                ),
                                mode: LaunchMode.externalApplication,
                              ),
                              icon: const Icon(Icons.open_in_new),
                              label: const Text('Ouvrir la chaîne YouTube'),
                            ),
                          ),
                        if (selected != null) ...[
                          const SizedBox(height: 18),
                          Row(
                            children: [
                              Icon(
                                showingLive
                                    ? Icons.radio_button_checked
                                    : Icons.play_arrow,
                                color: egcGold,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      showingLive
                                          ? 'DIFFUSION EN COURS'
                                          : 'À REVOIR',
                                      style: const TextStyle(
                                        color: Color(0xFF7B8798),
                                        fontSize: 9,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 1.1,
                                      ),
                                    ),
                                    Text(
                                      selected['title']?.toString() ?? '',
                                      style: const TextStyle(
                                        fontSize: 16,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          AnimatedContainer(
                            duration: const Duration(milliseconds: 170),
                            height: 202,
                            decoration: BoxDecoration(
                              color: egcDeepBlue,
                              borderRadius: BorderRadius.circular(18),
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                if (featuredId != null &&
                                    playingVideoId == featuredId)
                                  _YoutubeEmbedView(
                                    key: _youtubePlayerKey,
                                    videoId: featuredId,
                                  )
                                else if (featuredId != null)
                                  _youtubeCover(featuredId),
                                if (playingVideoId != featuredId)
                                  const DecoratedBox(
                                    decoration: BoxDecoration(
                                      gradient: LinearGradient(
                                        begin: Alignment.topCenter,
                                        end: Alignment.bottomCenter,
                                        colors: [
                                          Color(0x00000000),
                                          Color(0x9E071226),
                                        ],
                                      ),
                                    ),
                                  ),
                                if (featuredId != null &&
                                    playingVideoId != featuredId)
                                  Center(
                                    child: IconButton.filled(
                                      onPressed: () => _openVideo(featuredId),
                                      iconSize: 34,
                                      style: IconButton.styleFrom(
                                        backgroundColor: const Color(
                                          0xE6FFFFFF,
                                        ),
                                        foregroundColor: egcBlue,
                                      ),
                                      icon: const Icon(Icons.play_arrow),
                                    ),
                                  ),
                                Positioned(
                                  right: 10,
                                  top: 10,
                                  child: IconButton(
                                    tooltip: 'Lire en plein écran',
                                    onPressed: featuredId == null
                                        ? null
                                        : () => unawaited(
                                            _enterFullscreen(featuredId),
                                          ),
                                    style: IconButton.styleFrom(
                                      backgroundColor: const Color(0x990A172A),
                                      foregroundColor: egcSoftWhite,
                                    ),
                                    icon: const Icon(Icons.fullscreen),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                        const SizedBox(height: 18),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            const Expanded(
                              child: Text(
                                'Les prédications des 4 dimanches du mois',
                                style: TextStyle(
                                  fontSize: 17,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                            const Text(
                              'LES DERNIÈRES VIDÉOS',
                              style: TextStyle(
                                color: Color(0xFF7B8798),
                                fontSize: 8,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.8,
                              ),
                            ),
                          ],
                        ),
                        if (videosError.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 8),
                            child: Text(
                              videosError,
                              style: const TextStyle(
                                color: Color(0xFF687386),
                                fontSize: 12,
                              ),
                            ),
                          ),
                        if (displayedVideos.isEmpty)
                          const Padding(
                            padding: EdgeInsets.symmetric(vertical: 18),
                            child: Text(
                              'Aucune prédication récente n’a été trouvée.',
                              style: TextStyle(color: Color(0xFF687386)),
                            ),
                          )
                        else
                          Padding(
                            padding: const EdgeInsets.only(top: 12),
                            child: GridView.builder(
                              shrinkWrap: true,
                              physics: const NeverScrollableScrollPhysics(),
                              itemCount: displayedVideos.length,
                              gridDelegate:
                                  const SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: 2,
                                    crossAxisSpacing: 10,
                                    mainAxisSpacing: 10,
                                    childAspectRatio: 0.94,
                                  ),
                              itemBuilder: (context, index) {
                                final item = displayedVideos[index];
                                final id = item['id'].toString();
                                final active =
                                    selected?['id']?.toString() == id;
                                final sunday = int.tryParse(
                                  item['sundayOfMonth']?.toString() ?? '',
                                );
                                final label = switch (sunday) {
                                  1 => '1er dimanche du mois',
                                  2 => '2e dimanche du mois',
                                  3 => '3e dimanche du mois',
                                  4 => '4e dimanche du mois',
                                  _ => 'Vidéo de l’église',
                                };
                                return Material(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(15),
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(15),
                                    onTap: () {
                                      setState(() {
                                        selectedVideo = item;
                                        activeTab = 'videos';
                                        playingVideoId = null;
                                      });
                                    },
                                    child: Container(
                                      decoration: BoxDecoration(
                                        border: Border.all(
                                          color: active
                                              ? egcGold
                                              : const Color(0xFFE7EAF0),
                                          width: active ? 2 : 1,
                                        ),
                                        borderRadius: BorderRadius.circular(15),
                                      ),
                                      clipBehavior: Clip.antiAlias,
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Expanded(
                                            child: Stack(
                                              fit: StackFit.expand,
                                              children: [
                                                _youtubeCover(id),
                                                const Align(
                                                  alignment:
                                                      Alignment.bottomRight,
                                                  child: Padding(
                                                    padding: EdgeInsets.all(8),
                                                    child: Icon(
                                                      Icons.play_circle_fill,
                                                      color: Colors.white,
                                                      size: 22,
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          Padding(
                                            padding: const EdgeInsets.all(9),
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  label,
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    color: Color(0xFF8A94A5),
                                                    fontSize: 9,
                                                    fontWeight: FontWeight.w800,
                                                  ),
                                                ),
                                                const SizedBox(height: 3),
                                                Text(
                                                  item['title']?.toString() ??
                                                      '',
                                                  maxLines: 2,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 12,
                                                    height: 1.2,
                                                    fontWeight: FontWeight.w800,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
                      ],
                    );
                  },
                );
              },
            ),
    ),
  );

  Widget _liveHero(bool liveIsActive, ConnectionState state) => SizedBox(
    height: 250,
    child: ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: Stack(
        fit: StackFit.expand,
        children: [
          Image.asset('assets/images/egc-worship.jpg', fit: BoxFit.cover),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0x1A071226), Color(0xD9071226)],
                stops: [0.2, 1],
              ),
            ),
          ),
          Positioned(
            left: 18,
            top: 12,
            child: Image.asset(
              'assets/images/logoNew-transparent.png',
              width: 90,
              height: 48,
              fit: BoxFit.contain,
            ),
          ),
          Positioned(
            left: 18,
            right: 18,
            bottom: 17,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'ÉGLISE GLORIEUSE DU CHRIST',
                  style: TextStyle(
                    color: Color(0xFFF0D68E),
                    fontSize: 9,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.2,
                  ),
                ),
                const SizedBox(height: 5),
                const Text(
                  'Vivez les cultes en direct',
                  style: TextStyle(
                    color: egcSoftWhite,
                    fontSize: 25,
                    height: 1.1,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Retrouvez les célébrations et les prédications de l’Église.',
                  style: TextStyle(color: Color(0xE0FFFFFF), fontSize: 12),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    if (liveIsActive) ...[
                      const _PulsingLiveDot(),
                      const SizedBox(width: 8),
                    ],
                    Text(
                      state == ConnectionState.waiting
                          ? 'RECHERCHE DU DIRECT…'
                          : liveIsActive
                          ? 'EN DIRECT'
                          : 'REDIFFUSIONS DISPONIBLES',
                      style: const TextStyle(
                        color: egcSoftWhite,
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );

  Widget _liveTab(String value, String label, bool liveIsActive) {
    final selected = activeTab == value;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() {
          activeTab = value;
          playingVideoId = null;
        }),
        borderRadius: BorderRadius.circular(11),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.symmetric(vertical: 11),
          decoration: BoxDecoration(
            color: selected ? egcBlue : Colors.transparent,
            borderRadius: BorderRadius.circular(11),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                value == 'live' ? Icons.radio_button_checked : Icons.play_arrow,
                color: selected ? Colors.white : const Color(0xFF596579),
                size: 17,
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  color: selected ? Colors.white : const Color(0xFF596579),
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                ),
              ),
              if (value == 'live' && liveIsActive) ...[
                const SizedBox(width: 7),
                Container(
                  width: 6,
                  height: 6,
                  decoration: const BoxDecoration(
                    color: Color(0xFFFA5260),
                    shape: BoxShape.circle,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _YoutubeEmbedView extends StatefulWidget {
  const _YoutubeEmbedView({required this.videoId, super.key});

  final String videoId;

  @override
  State<_YoutubeEmbedView> createState() => _YoutubeEmbedViewState();
}

class _YoutubeEmbedViewState extends State<_YoutubeEmbedView> {
  late final WebViewController _controller;
  Timer? _readyTimeout;
  bool _isLoading = true;
  bool _hasError = false;
  bool _isMuted = true;
  String _selectedQuality = 'Auto';

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(egcDeepBlue)
      ..addJavaScriptChannel(
        'EgcYoutubeBridge',
        onMessageReceived: _onYoutubePlayerMessage,
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (_) {
            if (mounted) {
              setState(() {
                _isLoading = true;
                _hasError = false;
              });
            }
          },
          onWebResourceError: (error) {
            if (error.isForMainFrame != false && mounted) {
              _readyTimeout?.cancel();
              setState(() {
                _isLoading = false;
                _hasError = true;
              });
            }
          },
        ),
      );
    unawaited(_loadVideo());
  }

  void _onYoutubePlayerMessage(JavaScriptMessage message) {
    if (!mounted) return;
    if (message.message != 'ready' && message.message != 'error') return;
    _readyTimeout?.cancel();
    setState(() {
      _isLoading = false;
      _hasError = message.message != 'ready';
    });
  }

  Future<void> _loadVideo() async {
    _readyTimeout?.cancel();
    _readyTimeout = Timer(const Duration(seconds: 20), () {
      if (!mounted || !_isLoading) return;
      setState(() {
        _isLoading = false;
        _hasError = true;
      });
    });
    try {
      await _controller.loadHtmlString(
        _youtubePlayerHtml(widget.videoId),
        baseUrl: '$siteUrl/',
      );
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger le lecteur YouTube : $error\n$stackTrace',
      );
      if (!mounted) return;
      _readyTimeout?.cancel();
      setState(() {
        _isLoading = false;
        _hasError = true;
      });
    }
  }

  Future<void> _runYoutubeScript(String script) async {
    try {
      await _controller.runJavaScript(script);
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible de configurer le lecteur YouTube : $error\n$stackTrace',
      );
    }
  }

  void _selectQuality(String quality) {
    setState(() => _selectedQuality = quality);
    final playerQuality = _youtubeQualityOptions[quality] ?? 'default';
    unawaited(
      _runYoutubeScript(
        "window.egcQuality = ${jsonEncode(playerQuality)};"
        "if (window.egcPlayer) window.egcPlayer.setPlaybackQuality(window.egcQuality);",
      ),
    );
  }

  void _toggleMute() {
    final mute = !_isMuted;
    setState(() => _isMuted = mute);
    unawaited(
      _runYoutubeScript(
        'window.egcMuted = $mute;'
        'if (window.egcPlayer) {'
        'if (window.egcMuted) window.egcPlayer.mute();'
        'else window.egcPlayer.unMute();'
        '}',
      ),
    );
  }

  @override
  void didUpdateWidget(covariant _YoutubeEmbedView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.videoId != widget.videoId) {
      _isLoading = true;
      _hasError = false;
      _isMuted = true;
      _selectedQuality = 'Auto';
      unawaited(_loadVideo());
    }
  }

  @override
  void dispose() {
    _readyTimeout?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      WebViewWidget(controller: _controller),
      if (!_isLoading && !_hasError)
        Positioned(
          top: 6,
          right: 6,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: const Color(0xB3000000),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Padding(
                  padding: EdgeInsets.only(left: 8),
                  child: Icon(
                    Icons.high_quality_outlined,
                    color: egcSoftWhite,
                    size: 17,
                  ),
                ),
                YoutubeQualitySelector(
                  value: _selectedQuality,
                  dark: true,
                  onChanged: _selectQuality,
                ),
                IconButton(
                  tooltip: _isMuted ? 'Activer le son' : 'Couper le son',
                  visualDensity: VisualDensity.compact,
                  color: egcSoftWhite,
                  onPressed: _toggleMute,
                  icon: Icon(
                    _isMuted ? Icons.volume_off : Icons.volume_up,
                    size: 19,
                  ),
                ),
              ],
            ),
          ),
        ),
      if (_isLoading)
        const Center(child: CircularProgressIndicator(color: Colors.white)),
      if (_hasError)
        ColoredBox(
          color: egcDeepBlue,
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text(
                  'La vidéo n’a pas pu être chargée.',
                  style: TextStyle(color: egcSoftWhite),
                ),
                TextButton(
                  onPressed: () => unawaited(_loadVideo()),
                  child: const Text('Réessayer'),
                ),
                TextButton.icon(
                  onPressed: () async {
                    final opened = await launchUrl(
                      Uri.https('www.youtube.com', '/watch', {
                        'v': widget.videoId,
                      }),
                      mode: LaunchMode.externalApplication,
                    );
                    if (opened) return;
                    if (!context.mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Impossible d’ouvrir YouTube.'),
                      ),
                    );
                  },
                  icon: const Icon(Icons.open_in_new, color: Colors.white),
                  label: const Text('Ouvrir dans YouTube'),
                ),
              ],
            ),
          ),
        ),
    ],
  );
}

String _youtubePlayerHtml(String videoId) {
  final safeVideoId = jsonEncode(videoId).replaceAll('<', r'\u003C');
  final safeOrigin = jsonEncode(Uri.parse(siteUrl).origin);
  return '''
<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <style>
    html, body, #player { width: 100%; height: 100%; margin: 0; background: #071226; overflow: hidden; }
  </style>
</head>
<body>
  <div id="player"></div>
  <script>
    var egcPlayer = null;
    var egcQuality = 'default';
    var egcMuted = true;
    function onYouTubeIframeAPIReady() {
      egcPlayer = new YT.Player('player', {
        width: '100%',
        height: '100%',
        videoId: $safeVideoId,
        playerVars: {
          autoplay: 0,
          controls: 1,
          fs: 0,
          playsinline: 1,
          rel: 0,
          origin: $safeOrigin
        },
        events: {
          onReady: function(event) {
            if (egcMuted) event.target.mute();
            else event.target.unMute();
            event.target.playVideo();
            if (egcQuality !== 'default') {
              event.target.setPlaybackQuality(egcQuality);
            }
              EgcYoutubeBridge.postMessage('ready');
            },
            onError: function() {
              EgcYoutubeBridge.postMessage('error');
          }
        }
      });
    }
  </script>
  <script src="https://www.youtube.com/iframe_api"></script>
</body>
</html>
''';
}

class LocationsScreen extends StatefulWidget {
  const LocationsScreen({super.key});

  @override
  State<LocationsScreen> createState() => _LocationsScreenState();
}

class _LocationsScreenState extends State<LocationsScreen> {
  static const churches = [
    (
      'brazzaville',
      'Brazzaville',
      'Dix Maisons, en face de la station',
      'Église Glorieuse du Christ Dix Maisons face station Brazzaville',
      '+242 06 752 74 74',
      '+242067527474',
    ),
    (
      'pointe-noire',
      'Pointe-Noire',
      'En face de l’hôtel Elais',
      'Église Glorieuse du Christ en face de l’hôtel Elais Pointe-Noire',
      '+242 04 473 94 94',
      '+242044739494',
    ),
    (
      'oyo',
      'Oyo',
      'Dans la grande mairie d’Oyo',
      'Grande Mairie d’Oyo, Oyo, République du Congo',
      '+242 06 437 97 33',
      '+242064379733',
    ),
  ];

  String _selectedChurchId = churches.first.$1;
  ({double latitude, double longitude})? _coordinates;
  bool _isLoadingLocation = false;
  String? _locationError;
  int _mapRefreshKey = 0;

  (String, String, String, String, String, String) get _selectedChurch =>
      churches.firstWhere((church) => church.$1 == _selectedChurchId);

  @override
  void initState() {
    super.initState();
    _restoreGrantedLocation();
  }

  Future<void> _restoreGrantedLocation() async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.whileInUse ||
          permission == LocationPermission.always) {
        await _locateDevice();
      }
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de vérifier l’autorisation de localisation: $error\n$stackTrace',
      );
    }
  }

  Future<void> _locateDevice({bool recenter = false}) async {
    setState(() {
      _isLoadingLocation = true;
      _locationError = null;
    });
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        if (!mounted) return;
        setState(() {
          _locationError =
              'Activez la localisation de votre appareil puis réessayez.';
        });
        return;
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.deniedForever) {
        if (!mounted) return;
        setState(() {
          _locationError = 'L’accès à la localisation est refusé. Autorisez-le dans les paramètres de l’application puis réessayez.';
        });
        return;
      }
      if (permission == LocationPermission.denied) {
        if (!mounted) return;
        setState(() {
          _locationError = 'L’accès à la localisation est nécessaire pour calculer votre itinéraire.';
        });
        return;
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 15),
        ),
      );
      if (!mounted) return;
      setState(() {
        _coordinates = (
          latitude: position.latitude,
          longitude: position.longitude,
        );
        if (recenter) _mapRefreshKey++;
      });
    } on TimeoutException {
      if (mounted) {
        setState(() {
          _locationError = 'Votre position n’a pas pu être déterminée. Vérifiez que la localisation est activée puis réessayez.';
        });
      }
    } catch (error, stackTrace) {
      debugPrint(
        'Impossible de récupérer la position de l’appareil: $error\n$stackTrace',
      );
      if (mounted) {
        setState(() {
          _locationError = 'Votre position n’a pas pu être déterminée. Vérifiez que la localisation est activée puis réessayez.';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoadingLocation = false);
      }
    }
  }

  String get _mapUrl =>
      'https://maps.google.com/maps?q=${Uri.encodeComponent(_selectedChurch.$4)}&output=embed';

  String get _directionsUrl {
    final coordinates = _coordinates;
    return Uri.https('www.google.com', '/maps/dir/', {
      'api': '1',
      if (coordinates != null)
        'origin': '${coordinates.latitude},${coordinates.longitude}',
      'destination': _selectedChurch.$4,
      'travelmode': 'driving',
    }).toString();
  }

  Future<void> _openChurchDirections() async {
    final destination = _selectedChurch.$4;
    final googleMapsAppUrl = Uri.parse(
      'google.navigation:q=${Uri.encodeComponent(destination)}&mode=d',
    );
    var opened = false;
    try {
      opened = await launchUrl(
        googleMapsAppUrl,
        mode: LaunchMode.externalApplication,
      );
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible d’ouvrir l’application Google Maps : $error\n$stackTrace',
      );
    }
    if (opened || !mounted) return;
    try {
      opened = await launchUrl(
        Uri.parse(_directionsUrl),
        mode: LaunchMode.externalApplication,
      );
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible d’ouvrir l’itinéraire Google Maps dans le navigateur : '
        '$error\n$stackTrace',
      );
    }
    if (!opened && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Impossible d’ouvrir Google Maps.')),
      );
    }
  }

  Future<void> _shareChurchLocation() async {
    try {
      await SharePlus.instance.share(
        ShareParams(
          title: 'Église Glorieuse du Christ — ${_selectedChurch.$2}',
          text: _shareMessage,
        ),
      );
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible de partager l’emplacement de l’église : '
        '$error\n$stackTrace',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Impossible de partager cet emplacement.'),
        ),
      );
    }
  }

  String get _shareMessage {
    final church = _selectedChurch;
    return [
      'Église Glorieuse du Christ — ${church.$2}',
      church.$3,
      'République du Congo',
      'Emplacement Google Maps : ${Uri.https('www.google.com', '/maps/search/', {'api': '1', 'query': church.$4})}',
      'Itinéraire Google Maps : $_directionsUrl',
    ].join('\n');
  }

  Future<void> _launchChurchShare(Uri uri, String channel) async {
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Impossible d’ouvrir le partage $channel.')),
        );
      }
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible d’ouvrir le partage $channel : $error\n$stackTrace',
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Impossible d’ouvrir le partage $channel.')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final church = _selectedChurch;
    return Scaffold(
      appBar: AppBar(title: const Text('Trouver mon église')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Text(
            'Choisissez une assemblée, puis ouvrez son itinéraire dans Google Maps ou partagez son emplacement.',
            style: TextStyle(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 22),
          const Row(
            children: [
              Icon(Icons.location_on_outlined, color: egcBlue),
              SizedBox(width: 8),
              Text(
                'Nos assemblées',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
              ),
            ],
          ),
          const SizedBox(height: 12),
          for (final item in churches)
            Padding(
              padding: const EdgeInsets.only(bottom: 9),
              child: Material(
                color: item.$1 == _selectedChurchId
                    ? const Color(0xFFEAF0F8)
                    : Theme.of(context).colorScheme.surface,
                borderRadius: BorderRadius.circular(14),
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: () => setState(() {
                    _selectedChurchId = item.$1;
                  }),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      children: [
                        const Icon(Icons.location_on, color: egcBlue),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item.$2,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                item.$3,
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                            ],
                          ),
                        ),
                        Icon(
                          item.$1 == _selectedChurchId
                              ? Icons.radio_button_checked
                              : Icons.radio_button_off,
                          color: egcBlue,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          const SizedBox(height: 14),
          Card(
            clipBehavior: Clip.antiAlias,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 14, 8, 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'ITINÉRAIRE',
                              style: TextStyle(
                                color: egcBlue,
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              church.$2,
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: 'Appeler l’église de ${church.$2}',
                        onPressed: () => launchUrl(
                          Uri.parse('tel:${church.$6}'),
                          mode: LaunchMode.externalApplication,
                        ),
                        icon: const Icon(Icons.phone_outlined),
                      ),
                      if (_coordinates != null)
                        IconButton(
                          tooltip: 'Agrandir la carte',
                          onPressed: () => Navigator.of(context).push(
                            PageRouteBuilder<void>(
                              transitionDuration: const Duration(
                                milliseconds: 170,
                              ),
                              reverseTransitionDuration: const Duration(
                                milliseconds: 170,
                              ),
                              pageBuilder: (context, animation, secondary) =>
                                  _FullscreenChurchMap(
                                    title: church.$2,
                                    mapUrl: _mapUrl,
                                  ),
                              transitionsBuilder:
                                  (context, animation, secondary, child) {
                                    final curve = CurvedAnimation(
                                      parent: animation,
                                      curve: Curves.easeOut,
                                    );
                                    return FadeTransition(
                                      opacity: Tween<double>(
                                        begin: 0.92,
                                        end: 1,
                                      ).animate(curve),
                                      child: ScaleTransition(
                                        scale: Tween<double>(
                                          begin: 0.985,
                                          end: 1,
                                        ).animate(curve),
                                        child: child,
                                      ),
                                    );
                                  },
                            ),
                          ),
                          icon: const Icon(Icons.fullscreen),
                        ),
                    ],
                  ),
                ),
                if (_coordinates == null)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
                    child: Column(
                      children: [
                        const Icon(Icons.my_location, size: 32, color: egcBlue),
                        const SizedBox(height: 8),
                        const Text(
                          'Préparez votre itinéraire',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 5),
                        Text(
                          'L’itinéraire s’ouvrira dans Google Maps. Vous pouvez aussi partager l’emplacement de l’église.',
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                        const SizedBox(height: 12),
                        FilledButton.icon(
                          key: const ValueKey('locations-open-directions'),
                          onPressed: _openChurchDirections,
                          icon: const Icon(Icons.directions),
                          label: const Text(
                            'Ouvrir l’itinéraire dans Google Maps',
                          ),
                        ),
                        const SizedBox(height: 8),
                        FilledButton.tonalIcon(
                          onPressed: _isLoadingLocation ? null : _locateDevice,
                          icon: const Icon(Icons.navigation),
                          label: Text(
                            _isLoadingLocation
                                ? 'Recherche de votre position…'
                                : 'Me localiser',
                          ),
                        ),
                        if (_locationError != null) ...[
                          const SizedBox(height: 10),
                          Text(
                            _locationError!,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: Theme.of(context).colorScheme.error,
                            ),
                          ),
                        ],
                      ],
                    ),
                  )
                else ...[
                  SizedBox(
                    height: 300,
                    child: _ChurchMapView(
                      key: ValueKey(_mapRefreshKey),
                      mapUrl: _mapUrl,
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        OutlinedButton.icon(
                          key: const ValueKey('locations-open-directions'),
                          onPressed: _openChurchDirections,
                          icon: const Icon(Icons.directions),
                          label: const Text(
                            'Ouvrir l’itinéraire dans Google Maps',
                          ),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            const Expanded(
                              child: Text(
                                'Position actuelle détectée',
                                style: TextStyle(fontSize: 12),
                              ),
                            ),
                            TextButton.icon(
                              onPressed: _isLoadingLocation
                                  ? null
                                  : () => _locateDevice(recenter: true),
                              icon: const Icon(Icons.my_location, size: 16),
                              label: Text(
                                _isLoadingLocation
                                    ? 'Recentrage…'
                                    : 'Recentrer',
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: () => launchUrl(
              Uri.parse('tel:${church.$6}'),
              mode: LaunchMode.externalApplication,
            ),
            icon: const Icon(Icons.phone),
            label: Text('Appeler l’église de ${church.$2}  ·  ${church.$5}'),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Partager l’emplacement',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Envoyez l’adresse et l’itinéraire Google Maps de '
                    '${church.$2}.',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton.icon(
                        key: const ValueKey('locations-share-native'),
                        onPressed: _shareChurchLocation,
                        icon: const Icon(Icons.share_outlined),
                        label: const Text('Partager'),
                      ),
                      OutlinedButton.icon(
                        key: const ValueKey('locations-share-whatsapp'),
                        onPressed: () => _launchChurchShare(
                          Uri.https('wa.me', '/', {'text': _shareMessage}),
                          'WhatsApp',
                        ),
                        icon: const Icon(Icons.chat_outlined),
                        label: const Text('WhatsApp'),
                      ),
                      OutlinedButton.icon(
                        key: const ValueKey('locations-share-facebook'),
                        onPressed: () => _launchChurchShare(
                          Uri.https('www.facebook.com', '/sharer/sharer.php', {
                            'u': _directionsUrl,
                            'quote':
                                'Église Glorieuse du Christ — ${church.$2}, '
                                '${church.$3}',
                          }),
                          'Facebook',
                        ),
                        icon: const Icon(Icons.share_outlined),
                        label: const Text('Facebook'),
                      ),
                      OutlinedButton.icon(
                        key: const ValueKey('locations-share-sms'),
                        onPressed: () => _launchChurchShare(
                          Uri(
                            scheme: 'sms',
                            queryParameters: {'body': _shareMessage},
                          ),
                          'SMS',
                        ),
                        icon: const Icon(Icons.sms_outlined),
                        label: const Text('SMS'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ChurchMapView extends StatefulWidget {
  const _ChurchMapView({required this.mapUrl, super.key});

  final String mapUrl;

  @override
  State<_ChurchMapView> createState() => _ChurchMapViewState();
}

class _ChurchMapViewState extends State<_ChurchMapView> {
  late final WebViewController _controller;
  bool _isLoading = true;
  bool _hasError = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (_) {
            if (mounted) {
              setState(() {
                _isLoading = true;
                _hasError = false;
              });
            }
          },
          onPageFinished: (_) {
            if (mounted) setState(() => _isLoading = false);
          },
          onWebResourceError: (error) {
            if (error.isForMainFrame != false && mounted) {
              setState(() {
                _isLoading = false;
                _hasError = true;
              });
            }
          },
        ),
      );
    unawaited(_loadMap());
  }

  Future<void> _loadMap() => _controller.loadHtmlString('''
<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; }
    iframe { width: 100%; height: 100%; border: 0; }
  </style>
</head>
<body>
  <iframe
    title="Carte Google Maps"
    src="${htmlEscape.convert(widget.mapUrl)}"
    allowfullscreen
    loading="eager">
  </iframe>
</body>
</html>
''', baseUrl: siteUrl);

  @override
  void didUpdateWidget(covariant _ChurchMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.mapUrl != widget.mapUrl) {
      setState(() {
        _isLoading = true;
        _hasError = false;
      });
      unawaited(_loadMap());
    }
  }

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      WebViewWidget(controller: _controller),
      if (_isLoading)
        const Center(child: CircularProgressIndicator(color: egcBlue)),
      if (_hasError)
        ColoredBox(
          color: Theme.of(context).colorScheme.surface,
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text('La carte n’a pas pu être chargée.'),
                TextButton(
                  onPressed: () => unawaited(_controller.reload()),
                  child: const Text('Réessayer'),
                ),
              ],
            ),
          ),
        ),
    ],
  );
}

class _FullscreenChurchMap extends StatelessWidget {
  const _FullscreenChurchMap({required this.title, required this.mapUrl});

  final String title;
  final String mapUrl;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text('Carte · $title')),
    body: _ChurchMapView(mapUrl: mapUrl),
  );
}

class VisitScreen extends StatefulWidget {
  const VisitScreen({super.key, this.isMemberConnected = false});

  final bool isMemberConnected;

  @override
  State<VisitScreen> createState() => _VisitScreenState();
}

class _VisitScreenState extends State<VisitScreen> {
  final key = GlobalKey<FormState>();
  final firstName = TextEditingController();
  final contact = TextEditingController();
  final needs = TextEditingController();
  DateTime? visitDate;
  int adults = 1;
  int children = 0;
  bool firstVisit = true;
  bool consent = false;
  bool sending = false;
  bool _isConnectedMember = false;
  String feedback = '';

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _isConnectedMember =
        widget.isMemberConnected ||
        (context
                .findAncestorStateOfType<_HomeShellState>()
                ?._memberSessionPresent ??
            false);
  }

  @override
  void dispose() {
    firstName.dispose();
    contact.dispose();
    needs.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (!key.currentState!.validate() || visitDate == null || !consent) {
      setState(
        () => feedback =
            'Choisissez une date et acceptez le traitement des informations.',
      );
      _showFormAlert(context, feedback);
      return;
    }
    setState(() => sending = true);
    try {
      final member = await _loadMemberContext();
      await _apiRequest(
        '/api/visits',
        body: {
          'firstName': firstName.text.trim(),
          'contact': contact.text.trim(),
          'visitDate': visitDate!.toIso8601String().substring(0, 10),
          'adults': adults,
          'children': children,
          'firstVisit': firstVisit,
          'needs': needs.text.trim(),
          'consent': consent,
        },
        headers: member.headers,
      );
      if (!mounted) return;
      setState(
        () => feedback = 'Merci ! Quelqu’un de l’équipe vous contactera pour préparer votre accueil.',
      );
      _showFormAlert(context, feedback, success: true);
    } catch (error) {
      if (!mounted) return;
      setState(
        () => feedback = error.toString().replaceFirst('Exception: ', ''),
      );
      _showFormAlert(context, feedback);
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        _isConnectedMember
            ? 'Planifier la visite de quelqu’un d’autre'
            : 'Planifier ma visite',
      ),
    ),
    body: Form(
      key: key,
      child: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          Image.asset(
            'assets/images/visit-welcome.png',
            height: 190,
            fit: BoxFit.cover,
          ),
          const SizedBox(height: 14),
          Text(
            _isConnectedMember
                ? 'Planifiez la visite d’une autre personne.'
                : 'Planifie ta visite, on t’attend.',
            style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
          ),
          const Text('Culte chaque dimanche à 9 h · Dix Maisons, Brazzaville'),
          const SizedBox(height: 8),
          const Text(
            _onlineSubmissionNote,
            style: TextStyle(color: Color(0xFF687386), fontSize: 12),
          ),
          const SizedBox(height: 12),
          _textField(
            firstName,
            _isConnectedMember ? 'Prénom de la personne' : 'Prénom',
            validator: (v) =>
                (v == null || v.trim().isEmpty) ? 'Obligatoire' : null,
          ),
          _textField(
            contact,
            _isConnectedMember
                ? 'E-mail ou téléphone de la personne'
                : 'E-mail ou téléphone',
            validator: (v) =>
                (v == null || v.trim().length < 5) ? 'Contact invalide' : null,
          ),
          OutlinedButton.icon(
            onPressed: () async {
              final now = DateTime.now();
              final date = await showDatePicker(
                context: context,
                initialDate: now.add(const Duration(days: 1)),
                firstDate: now,
                lastDate: now.add(const Duration(days: 365)),
              );
              if (date != null) setState(() => visitDate = date);
            },
            icon: const Icon(Icons.calendar_month),
            label: Text(
              visitDate == null
                  ? 'Choisir la date de visite'
                  : '${visitDate!.day}/${visitDate!.month}/${visitDate!.year}',
            ),
          ),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Première visite'),
            value: firstVisit,
            onChanged: (value) => setState(() => firstVisit = value),
          ),
          _CounterField(
            label: 'Adultes',
            value: adults,
            minimum: 1,
            onChanged: (value) => setState(() => adults = value),
          ),
          _CounterField(
            label: 'Enfants',
            value: children,
            minimum: 0,
            onChanged: (value) => setState(() => children = value),
          ),
          _textField(needs, 'Besoin particulier (facultatif)', maxLines: 3),
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            value: consent,
            onChanged: (value) => setState(() => consent = value ?? false),
            title: Text(
              _isConnectedMember
                  ? 'La personne inscrite autorise l’équipe à la contacter au sujet de cette visite.'
                  : 'J’autorise l’équipe à me contacter au sujet de cette visite.',
            ),
          ),
          FilledButton(
            onPressed: sending ? null : submit,
            child: Text(sending ? 'Envoi…' : 'Prévenir l’équipe'),
          ),
          if (feedback.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(feedback),
            ),
        ],
      ),
    ),
  );
}

class _CounterField extends StatelessWidget {
  const _CounterField({
    required this.label,
    required this.value,
    required this.minimum,
    required this.onChanged,
  });
  final String label;
  final int value;
  final int minimum;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(child: Text(label)),
      IconButton(
        onPressed: value > minimum ? () => onChanged(value - 1) : null,
        icon: const Icon(Icons.remove_circle_outline),
      ),
      Text('$value'),
      IconButton(
        onPressed: value < 12 ? () => onChanged(value + 1) : null,
        icon: const Icon(Icons.add_circle_outline),
      ),
    ],
  );
}

class ReadingPlanScreen extends StatefulWidget {
  const ReadingPlanScreen({super.key});

  @override
  State<ReadingPlanScreen> createState() => _ReadingPlanScreenState();
}

class _ReadingPlanScreenState extends State<ReadingPlanScreen> {
  late Future<List<Map<String, dynamic>>> plan;
  Set<int> completed = {};
  Set<int> completedMorning = {};
  Set<int> completedEvening = {};
  final Map<String, ({int read, int total})> _partProgress = {};
  Future<void> _progressSaveQueue = Future<void>.value();
  int selectedDayIndex = 0;
  final _readingDayListKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    plan = _loadPlan();
  }

  Future<List<Map<String, dynamic>>> _loadPlan() async {
    final data = jsonDecode(
      await DefaultAssetBundle.of(context)
          .loadString('assets/plan_lecture.json'),
    ) as List;
    final prefs = await SharedPreferences.getInstance();
    final entries = data.cast<Map<String, dynamic>>();
    completed = _completedReadingPlanDays(entries, prefs);
    final savedMorning = prefs.getStringList(
      'egc_reading_plan_completed_morning',
    );
    final savedEvening = prefs.getStringList(
      'egc_reading_plan_completed_evening',
    );
    completedMorning = (savedMorning ?? [])
        .map(int.tryParse)
        .whereType<int>()
        .toSet();
    completedEvening = (savedEvening ?? [])
        .map(int.tryParse)
        .whereType<int>()
        .toSet();
    if (savedMorning == null && savedEvening == null && completed.isNotEmpty) {
      completedMorning = {...completed};
      completedEvening = {...completed};
    }
    for (final entry in entries) {
      final day = entry['id_jour'] as int;
      for (final part in ['morning', 'evening']) {
        final reference = entry[part == 'morning' ? 'matin' : 'soir'];
        if (reference is! String) continue;
        final lastRead = prefs.getInt(
          _readingPlanVerseProgressKey(day, part, 'last'),
        );
        final total = prefs.getInt(
          _readingPlanVerseProgressKey(day, part, 'total'),
        );
        final savedReference = prefs.getString(
          _readingPlanVerseProgressKey(day, part, 'reference'),
        );
        if (savedReference == reference &&
            lastRead != null &&
            total != null &&
            total > 0) {
          _partProgress['$day-$part'] = (
            read: (lastRead + 1).clamp(0, total),
            total: total,
          );
        }
      }
    }
    final firstIncomplete = entries.indexWhere(
      (entry) => !completed.contains(entry['id_jour'] as int),
    );
    if (firstIncomplete >= 0) selectedDayIndex = firstIncomplete;
    return data.cast<Map<String, dynamic>>();
  }

  Future<void> _togglePart(int day, bool morning) {
    setState(() {
      final target = morning ? completedMorning : completedEvening;
      if (!target.add(day)) target.remove(day);
      if (!completedMorning.contains(day) || !completedEvening.contains(day)) {
        completed.remove(day);
      }
    });
    return _persistProgress();
  }

  String _partStatus(int day, String part, bool isComplete) {
    if (isComplete) return 'Lecture terminée';
    final progress = _partProgress['$day-$part'];
    if (progress == null) return 'À lire';
    if (progress.read >= progress.total) {
      return 'Lecture parcourue · à valider';
    }
    return 'En cours · ${progress.read}/${progress.total} versets';
  }

  Future<void> _toggleDay(
    int day,
    int? nextDay, {
    required bool morningRequired,
    required bool eveningRequired,
  }) {
    final bothCompleted =
        (!morningRequired || completedMorning.contains(day)) &&
        (!eveningRequired || completedEvening.contains(day));
    if (!bothCompleted || completed.contains(day)) {
      return Future<void>.value();
    }
    setState(() {
      completed.add(day);
      if (nextDay != null) {
        completedMorning.remove(nextDay);
        completedEvening.remove(nextDay);
        _partProgress.remove('$nextDay-morning');
        _partProgress.remove('$nextDay-evening');
        selectedDayIndex++;
      }
    });
    return _persistProgress(resetDay: nextDay);
  }

  Future<void> _persistProgress({int? resetDay}) {
    final morning = completedMorning.map((value) => value.toString()).toList();
    final evening = completedEvening.map((value) => value.toString()).toList();
    final days = completed.map((value) => value.toString()).toList();
    final write = _progressSaveQueue.then((_) async {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList('egc_reading_plan_completed_morning', morning);
      await prefs.setStringList('egc_reading_plan_completed_evening', evening);
      await prefs.setStringList('egc_reading_plan_completed', days);
      if (resetDay != null) {
        for (final part in ['morning', 'evening']) {
          for (final field in ['last', 'total', 'reference']) {
            await prefs.remove(
              _readingPlanVerseProgressKey(resetDay, part, field),
            );
          }
        }
      }
    });
    _progressSaveQueue = write;
    return write;
  }

  void _showHistory() {
    _openFeature(context, 'reading-plan-history');
  }

  void _showReminders() {
    _openFeature(context, 'reminders');
  }

  Future<void> _openPassage(
    String title,
    String reference,
    int day,
    String part,
  ) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => _ReadingPlanPassageScreen(
          title: title,
          reference: reference,
          day: day,
          part: part,
        ),
      ),
    );
    if (!mounted) return;
    final prefs = await SharedPreferences.getInstance();
    final lastRead = prefs.getInt(
      _readingPlanVerseProgressKey(day, part, 'last'),
    );
    final total = prefs.getInt(
      _readingPlanVerseProgressKey(day, part, 'total'),
    );
    setState(() {
      if (lastRead != null && total != null && total > 0) {
        _partProgress['$day-$part'] = (
          read: (lastRead + 1).clamp(0, total),
          total: total,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const EgcAppBar(),
    backgroundColor: Theme.of(context).scaffoldBackgroundColor,
    body: FutureBuilder<List<Map<String, dynamic>>>(
      future: plan,
      builder: (context, snapshot) {
        if (snapshot.hasError) {
          return const Center(child: Text('Impossible de charger le plan.'));
        }
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        final entries = snapshot.data!;
        final theme = Theme.of(context);
        if (selectedDayIndex >= entries.length) {
          selectedDayIndex = entries.length - 1;
        }
        final entry = entries[selectedDayIndex];
        final day = entry['id_jour'] as int;
        final morningRequired = entry['matin'] is String;
        final eveningRequired = entry['soir'] is String;
        final morningDone = !morningRequired || completedMorning.contains(day);
        final eveningDone = !eveningRequired || completedEvening.contains(day);
        final planDays = entries
            .map((entry) => entry['id_jour'] as int)
            .toSet();
        final completedDayCount = completed.intersection(planDays).length;
        final progress = planDays.isEmpty
            ? 0.0
            : (completedDayCount / planDays.length).clamp(0.0, 1.0);
        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
              child: Container(
                width: double.infinity,
                height: 286,
                padding: const EdgeInsets.symmetric(
                  horizontal: 18,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(24),
                  gradient: const LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      Color(0xFF74C1F3),
                      Color(0xFF5AABE9),
                      Color(0xFF4A96E1),
                    ],
                  ),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x243084C9),
                      blurRadius: 20,
                      offset: Offset(0, 9),
                    ),
                  ],
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      'Bienvenue dans le plan de\nlecture de l’Église\nGlorieuse du Christ',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: egcSoftWhite,
                        fontSize: 20,
                        height: 1.04,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 5),
                    Image.asset(
                      'assets/images/logoNew-transparent.png',
                      width: 68,
                      height: 48,
                      fit: BoxFit.contain,
                    ),
                    const SizedBox(height: 4),
                    TextButton(
                      key: const ValueKey('reading-plan-start'),
                      onPressed: () {
                        final target = _readingDayListKey.currentContext;
                        if (target != null) {
                          Scrollable.ensureVisible(
                            target,
                            duration: const Duration(milliseconds: 500),
                            curve: Curves.easeOutCubic,
                          );
                        }
                      },
                      style: TextButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF2369AD),
                        minimumSize: const Size(238, 48),
                        shape: const StadiumBorder(),
                      ),
                      child: const Text(
                        'Commencez maintenant',
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
                    ),
                    if (completed.isNotEmpty) ...[
                      const SizedBox(height: 3),
                      Text(
                        '${(progress * 100).toStringAsFixed(1).replaceFirst('.', ',')} %',
                        style: const TextStyle(
                          color: egcSoftWhite,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            Expanded(
              child: ListView(
                key: _readingDayListKey,
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                children: [
                  Container(
                    key: const ValueKey('reading-plan-day-card'),
                    padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(
                        color: theme.colorScheme.outlineVariant,
                      ),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x0D183052),
                          blurRadius: 18,
                          offset: Offset(0, 6),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'PLAN DE LECTURE',
                                    style: theme.textTheme.labelSmall?.copyWith(
                                      color: theme.colorScheme.onSurfaceVariant,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 1.2,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    'Jour $day',
                                    style: theme.textTheme.headlineSmall
                                        ?.copyWith(
                                          color: theme.colorScheme.onSurface,
                                          fontSize: 27,
                                          fontWeight: FontWeight.w800,
                                        ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              width: 62,
                              height: 62,
                              decoration: BoxDecoration(
                                color:
                                    theme.colorScheme.surfaceContainerHighest,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: theme.colorScheme.outlineVariant,
                                ),
                              ),
                              alignment: Alignment.center,
                              child: Text(
                                '$day',
                                style: theme.textTheme.titleMedium?.copyWith(
                                  color: theme.colorScheme.onSurface,
                                  fontSize: 18,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        if (morningRequired)
                          _ReadingPartCard(
                            label: 'MATIN',
                            reference: entry['matin'] as String,
                            value: morningDone,
                            status: _partStatus(day, 'morning', morningDone),
                            checkboxKey: const ValueKey('reading-plan-morning'),
                            onRead: () => _openPassage(
                              'Lecture du matin',
                              entry['matin'] as String,
                              day,
                              'morning',
                            ),
                            onChanged: () => _togglePart(day, true),
                          )
                        else
                          const Text('Aucune lecture prévue le matin.'),
                        const SizedBox(height: 10),
                        if (eveningRequired)
                          _ReadingPartCard(
                            label: 'SOIR',
                            reference: entry['soir'] as String,
                            value: eveningDone,
                            status: _partStatus(day, 'evening', eveningDone),
                            checkboxKey: const ValueKey('reading-plan-evening'),
                            onRead: () => _openPassage(
                              'Lecture du soir',
                              entry['soir'] as String,
                              day,
                              'evening',
                            ),
                            onChanged: () => _togglePart(day, false),
                          )
                        else
                          const Text('Aucune lecture prévue le soir.'),
                        const SizedBox(height: 14),
                        SizedBox(
                          width: double.infinity,
                          height: 46,
                          child: FilledButton(
                            key: const ValueKey('reading-plan-complete-day'),
                            onPressed:
                                morningDone &&
                                    eveningDone &&
                                    !completed.contains(day)
                                ? () => _toggleDay(
                                    day,
                                    selectedDayIndex < entries.length - 1
                                        ? entries[selectedDayIndex +
                                                  1]['id_jour']
                                              as int
                                        : null,
                                    morningRequired: morningRequired,
                                    eveningRequired: eveningRequired,
                                  )
                                : null,
                            style: FilledButton.styleFrom(
                              backgroundColor:
                                  theme.colorScheme.surfaceContainerHighest,
                              foregroundColor: theme.colorScheme.onSurface,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                            ),
                            child: Text(
                              completed.contains(day)
                                  ? 'Plan terminé'
                                  : 'Marquer comme terminé',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _showHistory,
                          icon: const Icon(Icons.history),
                          label: const Text('Historique'),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size.fromHeight(54),
                            backgroundColor: theme.colorScheme.surface,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _showReminders,
                          icon: const Icon(Icons.notifications_none),
                          label: const Text('Rappel'),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size.fromHeight(54),
                            backgroundColor: theme.colorScheme.surface,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        );
      },
    ),
  );
}

class _PlanReadingVerse {
  const _PlanReadingVerse({
    required this.book,
    required this.chapter,
    required this.number,
    required this.text,
  });

  final String book;
  final int chapter;
  final int number;
  final String text;
}

String _readingPlanVerseProgressKey(int day, String part, String field) =>
    'egc_reading_plan_verse_${day}_${part}_$field';

Set<int> _completedReadingPlanDays(
  List<Map<String, dynamic>> entries,
  SharedPreferences prefs,
) {
  final planDays = entries.map((entry) => entry['id_jour'] as int).toSet();
  final savedCompleted = prefs.getStringList('egc_reading_plan_completed');
  if (savedCompleted != null) {
    return savedCompleted
        .map(int.tryParse)
        .whereType<int>()
        .toSet()
        .intersection(planDays);
  }

  final savedMorning = prefs.getStringList(
    'egc_reading_plan_completed_morning',
  );
  final savedEvening = prefs.getStringList(
    'egc_reading_plan_completed_evening',
  );
  if (savedMorning == null && savedEvening == null) return {};

  final completedMorning = (savedMorning ?? [])
      .map(int.tryParse)
      .whereType<int>()
      .toSet();
  final completedEvening = (savedEvening ?? [])
      .map(int.tryParse)
      .whereType<int>()
      .toSet();

  return entries
      .where((entry) {
        final day = entry['id_jour'] as int;
        final morningRequired = entry['matin'] is String;
        final eveningRequired = entry['soir'] is String;
        final hasReadings = morningRequired || eveningRequired;
        return hasReadings &&
            (!morningRequired || completedMorning.contains(day)) &&
            (!eveningRequired || completedEvening.contains(day));
      })
      .map((entry) => entry['id_jour'] as int)
      .toSet();
}

Future<Map<String, dynamic>> _loadReadingPlanBible() async {
  var source = await rootBundle.loadString('assets/bible-segond-21.json');
  if (source.startsWith('\uFEFF')) source = source.substring(1);
  final decoded = jsonDecode(source);
  if (decoded is! Map<String, dynamic> || decoded['Testaments'] is! List) {
    throw const FormatException('Le fichier biblique Segond 21 est invalide.');
  }
  return decoded;
}

String _normalizePlanText(String value) => value
    .toLowerCase()
    .replaceAll(RegExp('[àáâäãå]'), 'a')
    .replaceAll(RegExp('[éèêë]'), 'e')
    .replaceAll(RegExp('[îï]'), 'i')
    .replaceAll(RegExp('[ôö]'), 'o')
    .replaceAll(RegExp('[ùûü]'), 'u')
    .replaceAll('ç', 'c')
    .replaceAll(RegExp(r'\s+'), ' ')
    .trim();

List<_PlanReadingVerse> _parsePlanReading(
  Map<String, dynamic> bible,
  String reference,
) {
  final books = (bible['Testaments'] as List)
      .cast<Map<String, dynamic>>()
      .expand(
        (testament) =>
            (testament['Books'] as List).cast<Map<String, dynamic>>(),
      )
      .toList();
  const aliases = <String, String>{
    'actes': 'actes des apotres',
    'cantiques': 'cantique des cantiques',
    'cantique': 'cantique des cantiques',
    'habaquq': 'habakuk',
    'nahoum': 'nahum',
    'psaume': 'psaumes',
    '2 thessaloniens': '2 thessaloniciens',
  };
  final result = <_PlanReadingVerse>[];

  void parseSingle(String value) {
    final normalized = _normalizePlanText(value);
    final matchingBook = books
        .map(
          (book) => (
            book: book,
            name: _normalizePlanText(book['Text']?.toString() ?? ''),
          ),
        )
        .where(
          (candidate) =>
              normalized == candidate.name ||
              normalized.startsWith('${candidate.name} ') ||
              normalized.startsWith('${candidate.name}:'),
        )
        .fold<({Map<String, dynamic> book, String name})?>(
          null,
          (best, candidate) =>
              best == null || candidate.name.length > best.name.length
              ? candidate
              : best,
        );
    final alias = aliases.entries
        .where(
          (entry) =>
              normalized == entry.key ||
              normalized.startsWith('${entry.key} ') ||
              normalized.startsWith('${entry.key}:'),
        )
        .fold<MapEntry<String, String>?>(
          null,
          (best, entry) =>
              best == null || entry.key.length > best.key.length ? entry : best,
        );
    final bookMatch =
        matchingBook ??
        (alias == null
            ? null
            : books
                  .where(
                    (book) =>
                        _normalizePlanText(book['Text']?.toString() ?? '') ==
                        alias.value,
                  )
                  .map((book) => (book: book, name: alias.key))
                  .firstOrNull);
    if (bookMatch == null) return;

    final remaining = normalized.substring(bookMatch.name.length).trim();
    final chapters = (bookMatch.book['Chapters'] as List)
        .cast<Map<String, dynamic>>();

    void addVerses(int chapterNumber, int startVerse, int endVerse) {
      if (chapterNumber < 1 || chapterNumber > chapters.length) return;
      final verses = (chapters[chapterNumber - 1]['Verses'] as List)
          .cast<Map<String, dynamic>>();
      for (var index = 0; index < verses.length; index++) {
        final verse = verses[index];
        final number = int.tryParse(verse['ID']?.toString() ?? '') ?? index + 1;
        if (number >= startVerse && number <= endVerse) {
          result.add(
            _PlanReadingVerse(
              book: bookMatch.book['Text']?.toString() ?? '',
              chapter: chapterNumber,
              number: number,
              text: verse['Text']?.toString() ?? '',
            ),
          );
        }
      }
    }

    void addChapters(int first, int last) {
      if (first < 1 || last < first) return;
      for (
        var chapterNumber = first;
        chapterNumber <= last && chapterNumber <= chapters.length;
        chapterNumber++
      ) {
        addVerses(
          chapterNumber,
          1,
          (chapters[chapterNumber - 1]['Verses'] as List).length,
        );
      }
    }

    if (remaining.isEmpty) {
      addChapters(1, chapters.length);
      return;
    }
    final verseRange = RegExp(
      r'^(\d+)\s*:\s*(\d+)(?:\s*(?:-|a)\s*(\d+|la\s+fin))?$',
    ).firstMatch(remaining);
    final verboseVerseRange = RegExp(
      r'^(\d+)\s+versets?\s+(\d+)(?:\s*(?:-|a)\s*(\d+|la\s+fin))?$',
    ).firstMatch(remaining);
    final verseMatch = verseRange ?? verboseVerseRange;
    if (verseMatch != null) {
      final chapterNumber = int.parse(verseMatch.group(1)!);
      final firstVerse = int.parse(verseMatch.group(2)!);
      final lastValue = verseMatch.group(3);
      if (chapterNumber < 1 || chapterNumber > chapters.length) return;
      final lastVerse = lastValue == null
          ? firstVerse
          : lastValue == 'la fin'
          ? (chapters[chapterNumber - 1]['Verses'] as List).length
          : int.parse(lastValue);
      addVerses(chapterNumber, firstVerse, lastVerse);
      return;
    }
    final chapterRange = RegExp(r'^(\d+)(?:\s*-\s*(\d+))?$')
        .firstMatch(remaining);
    if (chapterRange != null) {
      addChapters(
        int.parse(chapterRange.group(1)!),
        int.tryParse(chapterRange.group(2) ?? '') ??
            int.parse(chapterRange.group(1)!),
      );
    }
  }

  for (final part in reference.split(
    RegExp(r'\s+et\s+', caseSensitive: false),
  )) {
    parseSingle(part);
  }
  return result;
}

class _ReadingPlanPassageScreen extends StatefulWidget {
  const _ReadingPlanPassageScreen({
    required this.title,
    required this.reference,
    required this.day,
    required this.part,
  });

  final String title;
  final String reference;
  final int day;
  final String part;

  @override
  State<_ReadingPlanPassageScreen> createState() =>
      _ReadingPlanPassageScreenState();
}

class _ReadingPlanPassageScreenState extends State<_ReadingPlanPassageScreen> {
  late final Future<({Map<String, dynamic> bible, int lastRead})> passage;
  final Map<int, GlobalKey> _verseKeys = {};
  final ScrollController _scrollController = ScrollController();
  int? _lastReadIndex;

  @override
  void initState() {
    super.initState();
    passage = _loadPassage();
  }

  Future<({Map<String, dynamic> bible, int lastRead})> _loadPassage() async {
    final bible = await _loadReadingPlanBible();
    final prefs = await SharedPreferences.getInstance();
    final savedReference = prefs.getString(
      _readingPlanVerseProgressKey(widget.day, widget.part, 'reference'),
    );
    final lastRead = savedReference == widget.reference
        ? prefs.getInt(
                _readingPlanVerseProgressKey(widget.day, widget.part, 'last'),
              ) ??
              -1
        : -1;
    return (bible: bible, lastRead: lastRead);
  }

  Future<void> _markVerseRead(int index, int total) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _readingPlanVerseProgressKey(widget.day, widget.part, 'reference'),
      widget.reference,
    );
    await prefs.setInt(
      _readingPlanVerseProgressKey(widget.day, widget.part, 'last'),
      index,
    );
    await prefs.setInt(
      _readingPlanVerseProgressKey(widget.day, widget.part, 'total'),
      total,
    );
    if (mounted) setState(() => _lastReadIndex = index);
  }

  Future<void> _resumeAt(int index, int total) async {
    if (!_scrollController.hasClients) return;
    final key = _verseKeys[index];
    if (key?.currentContext == null) {
      final position = _scrollController.position;
      position.jumpTo(position.maxScrollExtent * (index + 2) / (total + 2));
      await WidgetsBinding.instance.endOfFrame;
    }
    for (
      var attempt = 0;
      attempt < 12 && key?.currentContext == null;
      attempt++
    ) {
      final visibleIndices = _verseKeys.entries
          .where((entry) => entry.value.currentContext != null)
          .map((entry) => entry.key)
          .toList();
      if (visibleIndices.isEmpty) break;
      final position = _scrollController.position;
      if (index > visibleIndices.reduce((a, b) => a > b ? a : b)) {
        position.jumpTo(
          (position.pixels + position.viewportDimension * 0.8).clamp(
            0.0,
            position.maxScrollExtent,
          ),
        );
      } else if (index < visibleIndices.reduce((a, b) => a < b ? a : b)) {
        position.jumpTo(
          (position.pixels - position.viewportDimension * 0.8).clamp(
            0.0,
            position.maxScrollExtent,
          ),
        );
      } else {
        break;
      }
      await WidgetsBinding.instance.endOfFrame;
    }
    final target = key?.currentContext;
    if (target == null || !target.mounted) return;
    await Scrollable.ensureVisible(
      target,
      duration: const Duration(milliseconds: 450),
      curve: Curves.easeOutCubic,
      alignment: 0.08,
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.title)),
    backgroundColor: Theme.of(context).scaffoldBackgroundColor,
    body: FutureBuilder<({Map<String, dynamic> bible, int lastRead})>(
      future: passage,
      builder: (context, snapshot) {
        if (snapshot.hasError) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Text(
                'Impossible de charger le texte biblique : ${snapshot.error}',
                textAlign: TextAlign.center,
              ),
            ),
          );
        }
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        final colors = Theme.of(context).colorScheme;
        final verses = _parsePlanReading(
          snapshot.data!.bible,
          widget.reference,
        );
        if (verses.isEmpty) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Text(
                'Aucun verset trouvé pour ${widget.reference}.',
                textAlign: TextAlign.center,
              ),
            ),
          );
        }
        final lastRead = (_lastReadIndex ?? snapshot.data!.lastRead).clamp(
          -1,
          verses.length - 1,
        );
        final readCount = lastRead + 1;
        final nextIndex = readCount;
        final children = <Widget>[
          Padding(
            padding: const EdgeInsets.only(bottom: 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.reference,
                  style: TextStyle(
                    color: colors.onSurface,
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Bible Segond 21',
                  style: TextStyle(color: colors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          Container(
            margin: const EdgeInsets.only(bottom: 20),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: colors.surface,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '$readCount / ${verses.length} versets lus',
                  style: TextStyle(
                    color: colors.onSurface,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                LinearProgressIndicator(
                  value: readCount / verses.length,
                  minHeight: 6,
                  borderRadius: BorderRadius.circular(8),
                  color: colors.primary,
                  backgroundColor: colors.surfaceContainerHighest,
                ),
                const SizedBox(height: 8),
                Text(
                  readCount == 0
                      ? 'Touchez le signet du dernier verset lu pour enregistrer votre avancement.'
                      : readCount == verses.length
                      ? 'Lecture parcourue. Cochez la case du plan pour valider cette section.'
                      : 'Lecture en cours · reprenez au verset ${verses[nextIndex].chapter}:${verses[nextIndex].number}.',
                  style: TextStyle(
                    color: colors.onSurfaceVariant,
                    fontSize: 13,
                  ),
                ),
                if (readCount > 0 && readCount < verses.length) ...[
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerRight,
                    child: TextButton.icon(
                      key: const ValueKey('reading-plan-resume'),
                      onPressed: () => _resumeAt(nextIndex, verses.length),
                      icon: const Icon(Icons.play_arrow),
                      label: Text(
                        'Reprendre au verset ${verses[nextIndex].chapter}:${verses[nextIndex].number}',
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ];
        for (var index = 0; index < verses.length; index++) {
          final verse = verses[index];
          final previousVerse = index > 0 ? verses[index - 1] : null;
          final showChapterHeading =
              previousVerse == null ||
              previousVerse.book != verse.book ||
              previousVerse.chapter != verse.chapter;
          final key = _verseKeys.putIfAbsent(index, GlobalKey.new);
          children.add(
            Padding(
              key: key,
              padding: const EdgeInsets.only(bottom: 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (showChapterHeading)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text(
                        '${verse.book} · Chapitre ${verse.chapter}',
                        style: TextStyle(
                          color: colors.primary,
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        constraints: const BoxConstraints(minWidth: 42),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: colors.surfaceContainerHighest,
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: Text(
                          '${verse.chapter}:${verse.number}',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: colors.onSurface,
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: SelectableText(
                          verse.text,
                          style: TextStyle(
                            color: colors.onSurface,
                            fontSize: 16,
                            height: 1.65,
                          ),
                        ),
                      ),
                      IconButton(
                        key: ValueKey('reading-plan-mark-verse-$index'),
                        tooltip: 'Marquer ce verset comme lu',
                        onPressed: () => _markVerseRead(index, verses.length),
                        icon: Icon(
                          index == lastRead
                              ? Icons.bookmark
                              : Icons.bookmark_border,
                          color: colors.primary,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        }
        return ListView(
          key: const ValueKey('reading-plan-passage-list'),
          controller: _scrollController,
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 32),
          children: children,
        );
      },
    ),
  );
}

class _ReadingPartCard extends StatelessWidget {
  const _ReadingPartCard({
    required this.label,
    required this.reference,
    required this.value,
    required this.status,
    required this.checkboxKey,
    required this.onRead,
    required this.onChanged,
  });

  final String label;
  final String reference;
  final bool value;
  final String status;
  final Key checkboxKey;
  final VoidCallback onRead;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
      decoration: BoxDecoration(
        color: colors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              key: ValueKey('reading-plan-open-${label.toLowerCase()}'),
              onTap: onRead,
              borderRadius: BorderRadius.circular(10),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            label,
                            style: TextStyle(
                              color: colors.onSurfaceVariant,
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.2,
                            ),
                          ),
                          const SizedBox(height: 5),
                          Text(
                            reference,
                            style: TextStyle(
                              color: colors.onSurface,
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            status,
                            style: TextStyle(
                              color: value
                                  ? colors.primary
                                  : colors.onSurfaceVariant,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Icon(
                      Icons.menu_book_outlined,
                      color: colors.primary,
                      size: 20,
                    ),
                  ],
                ),
              ),
            ),
          ),
          Checkbox(
            key: checkboxKey,
            value: value,
            onChanged: (_) => onChanged(),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(4),
            ),
            side: BorderSide(color: colors.outline),
          ),
        ],
      ),
    );
  }
}

class _ReadingPlanHistoryEntry {
  const _ReadingPlanHistoryEntry({
    required this.day,
    required this.morning,
    required this.evening,
    required this.morningProgress,
    required this.eveningProgress,
    required this.completed,
  });

  final int day;
  final String? morning;
  final String? evening;
  final String? morningProgress;
  final String? eveningProgress;
  final bool completed;
}

class ReadingPlanHistoryScreen extends StatefulWidget {
  const ReadingPlanHistoryScreen({super.key});

  @override
  State<ReadingPlanHistoryScreen> createState() =>
      _ReadingPlanHistoryScreenState();
}

class _ReadingPlanHistoryScreenState extends State<ReadingPlanHistoryScreen> {
  late final Future<List<_ReadingPlanHistoryEntry>> history;

  @override
  void initState() {
    super.initState();
    history = _loadHistory();
  }

  Future<List<_ReadingPlanHistoryEntry>> _loadHistory() async {
    final data = jsonDecode(
      await rootBundle.loadString('assets/plan_lecture.json'),
    );
    if (data is! List) {
      throw const FormatException('Le plan de lecture doit être une liste.');
    }
    final prefs = await SharedPreferences.getInstance();
    final completed = (prefs.getStringList('egc_reading_plan_completed') ?? [])
        .map(int.tryParse)
        .whereType<int>()
        .toSet();
    final savedMorning = prefs.getStringList(
      'egc_reading_plan_completed_morning',
    );
    final savedEvening = prefs.getStringList(
      'egc_reading_plan_completed_evening',
    );
    final morningRead = (savedMorning ?? [])
        .map(int.tryParse)
        .whereType<int>()
        .toSet();
    final eveningRead = (savedEvening ?? [])
        .map(int.tryParse)
        .whereType<int>()
        .toSet();
    if (savedMorning == null && savedEvening == null && completed.isNotEmpty) {
      morningRead.addAll(completed);
      eveningRead.addAll(completed);
    }

    return data
        .cast<Map<String, dynamic>>()
        .map((entry) {
          final day = entry['id_jour'] as int;
          final morningLast = prefs.getInt(
            _readingPlanVerseProgressKey(day, 'morning', 'last'),
          );
          final morningTotal = prefs.getInt(
            _readingPlanVerseProgressKey(day, 'morning', 'total'),
          );
          final morningReference = prefs.getString(
            _readingPlanVerseProgressKey(day, 'morning', 'reference'),
          );
          final eveningLast = prefs.getInt(
            _readingPlanVerseProgressKey(day, 'evening', 'last'),
          );
          final eveningTotal = prefs.getInt(
            _readingPlanVerseProgressKey(day, 'evening', 'total'),
          );
          final eveningReference = prefs.getString(
            _readingPlanVerseProgressKey(day, 'evening', 'reference'),
          );
          final morningReferenceForDay = entry['matin'];
          final eveningReferenceForDay = entry['soir'];
          final morningDone =
              morningReferenceForDay is String && morningRead.contains(day);
          final eveningDone =
              eveningReferenceForDay is String && eveningRead.contains(day);
          final morningProgress = morningDone
              ? 'Lu'
              : morningReferenceForDay is String &&
                    morningReference == morningReferenceForDay &&
                    morningLast != null &&
                    morningTotal != null &&
                    morningTotal > 0
              ? 'En cours · ${((morningLast + 1).clamp(0, morningTotal))}/$morningTotal versets'
              : null;
          final eveningProgress = eveningDone
              ? 'Lu'
              : eveningReferenceForDay is String &&
                    eveningReference == eveningReferenceForDay &&
                    eveningLast != null &&
                    eveningTotal != null &&
                    eveningTotal > 0
              ? 'En cours · ${((eveningLast + 1).clamp(0, eveningTotal))}/$eveningTotal versets'
              : null;
          return _ReadingPlanHistoryEntry(
            day: day,
            morning: morningProgress != null
                ? morningReferenceForDay as String
                : null,
            evening: eveningProgress != null
                ? eveningReferenceForDay as String
                : null,
            morningProgress: morningProgress,
            eveningProgress: eveningProgress,
            completed: completed.contains(day),
          );
        })
        .where((entry) => entry.morning != null || entry.evening != null)
        .toList()
        .reversed
        .toList();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Historique du plan de lecture')),
    body: FutureBuilder<List<_ReadingPlanHistoryEntry>>(
      future: history,
      builder: (context, snapshot) {
        if (snapshot.hasError) {
          return const Center(
            child: Text('Impossible de charger l’historique du plan.'),
          );
        }
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.data!.isEmpty) {
          return const Center(
            child: Text('Aucune lecture terminée pour le moment.'),
          );
        }
        return ListView.separated(
          padding: const EdgeInsets.all(16),
          itemCount: snapshot.data!.length,
          separatorBuilder: (_, _) => const SizedBox(height: 8),
          itemBuilder: (context, index) {
            final entry = snapshot.data![index];
            return Card(
              child: ListTile(
                leading: Icon(
                  entry.completed ? Icons.check_circle : Icons.menu_book,
                  color: egcBlue,
                ),
                title: Text('Jour ${entry.day}'),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (entry.morning case final reference?)
                      Text('Matin · $reference · ${entry.morningProgress}'),
                    if (entry.evening case final reference?)
                      Text('Soir · $reference · ${entry.eveningProgress}'),
                  ],
                ),
                trailing: entry.completed
                    ? const Text('Terminé')
                    : const Text('En cours'),
              ),
            );
          },
        );
      },
    ),
  );
}

class ReadingHistoryScreen extends StatefulWidget {
  const ReadingHistoryScreen({super.key});

  @override
  State<ReadingHistoryScreen> createState() => _ReadingHistoryScreenState();
}

class _ReadingHistoryScreenState extends State<ReadingHistoryScreen> {
  late Future<List<String>> history;

  @override
  void initState() {
    super.initState();
    history = _load();
  }

  Future<List<String>> _load() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getStringList('egc_bible_history') ?? [];
  }

  Future<void> _clear() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('egc_bible_history');
    setState(() => history = _load());
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('Historique de lecture'),
      actions: [
        IconButton(
          onPressed: _clear,
          tooltip: 'Effacer',
          icon: const Icon(Icons.delete_outline),
        ),
      ],
    ),
    body: FutureBuilder<List<String>>(
      future: history,
      builder: (context, snapshot) {
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.data!.isEmpty) {
          return const Center(child: Text('Aucune lecture enregistrée.'));
        }
        return ListView(
          children: snapshot.data!
              .map(
                (entry) => ListTile(
                  leading: const Icon(Icons.menu_book, color: egcBlue),
                  title: Text(entry),
                ),
              )
              .toList(),
        );
      },
    ),
  );
}

class ReadingRemindersScreen extends StatefulWidget {
  const ReadingRemindersScreen({super.key});

  @override
  State<ReadingRemindersScreen> createState() => _ReadingRemindersScreenState();
}

class _ReadingRemindersScreenState extends State<ReadingRemindersScreen> {
  bool morningEnabled = false;
  bool eveningEnabled = false;
  TimeOfDay morning = const TimeOfDay(hour: 7, minute: 0);
  TimeOfDay evening = const TimeOfDay(hour: 21, minute: 0);
  bool loading = true;
  bool saving = false;
  String error = '';

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (!mounted) return;
      setState(() {
        morningEnabled = prefs.getBool('egc_morning_reminder') ?? false;
        eveningEnabled = prefs.getBool('egc_evening_reminder') ?? false;
        morning = _parseTime(
          prefs.getString('egc_morning_time'),
          const TimeOfDay(hour: 7, minute: 0),
        );
        evening = _parseTime(
          prefs.getString('egc_evening_time'),
          const TimeOfDay(hour: 21, minute: 0),
        );
        loading = false;
      });
    } catch (restoreError, stackTrace) {
      debugPrint(
        'Restoring reading reminders failed: $restoreError\n$stackTrace',
      );
      if (mounted) {
        setState(() {
          loading = false;
          error = 'Impossible de charger vos rappels : $restoreError';
        });
      }
    }
  }

  TimeOfDay _parseTime(String? raw, TimeOfDay fallback) {
    if (raw == null) return fallback;
    final parts = raw.split(':');
    if (parts.length != 2) return fallback;
    final hour = int.tryParse(parts[0]);
    final minute = int.tryParse(parts[1]);
    if (hour == null || hour < 0 || hour > 23) return fallback;
    if (minute == null || minute < 0 || minute > 59) return fallback;
    return TimeOfDay(hour: hour, minute: minute);
  }

  Future<void> _save() async {
    if (saving) return;
    setState(() {
      saving = true;
      error = '';
    });
    try {
      await notificationsReady;
      final initializationError = notificationInitializationError;
      if (initializationError != null) {
        setState(
          () => error = 'Les rappels sont indisponibles : $initializationError',
        );
        return;
      }
      final android = localNotifications
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      if (morningEnabled || eveningEnabled) {
        final permission = await android?.requestNotificationsPermission();
        if (permission == false) {
          setState(
            () => error = 'Autorisez les notifications dans Android pour activer les rappels.',
          );
          return;
        }
      }
      await _scheduleReminder(
        201,
        morningEnabled,
        morning,
        'Il est temps de lire la Bible.',
        'Votre lecture du matin vous attend.',
      );
      await _scheduleReminder(
        202,
        eveningEnabled,
        evening,
        'Un moment avec la Parole',
        'Prenez quelques minutes pour votre lecture du soir.',
      );
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('egc_morning_reminder', morningEnabled);
      await prefs.setBool('egc_evening_reminder', eveningEnabled);
      await prefs.setString(
        'egc_morning_time',
        '${morning.hour}:${morning.minute}',
      );
      await prefs.setString(
        'egc_evening_time',
        '${evening.hour}:${evening.minute}',
      );
      if (mounted) setState(() => error = 'Vos rappels ont été enregistrés.');
    } catch (saveError, stackTrace) {
      debugPrint('Saving reading reminders failed: $saveError\n$stackTrace');
      if (mounted) {
        setState(
          () => error = 'Impossible d’enregistrer les rappels : $saveError',
        );
      }
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Future<void> _scheduleReminder(
    int id,
    bool enabled,
    TimeOfDay time,
    String title,
    String body,
  ) async {
    if (!enabled) {
      await localNotifications.cancel(id);
      return;
    }
    final now = tz.TZDateTime.now(tz.local);
    var scheduled = tz.TZDateTime(
      tz.local,
      now.year,
      now.month,
      now.day,
      time.hour,
      time.minute,
    );
    if (!scheduled.isAfter(now)) {
      scheduled = scheduled.add(const Duration(days: 1));
    }
    await localNotifications.zonedSchedule(
      id,
      title,
      body,
      scheduled,
      const NotificationDetails(
        android: AndroidNotificationDetails(
          'egc_reading_reminders',
          'Rappels de lecture',
          channelDescription: 'Rappels quotidiens pour lire la Bible',
          importance: Importance.high,
        ),
      ),
      androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
      matchDateTimeComponents: DateTimeComponents.time,
    );
  }

  Future<void> _selectTime(bool isMorning) async {
    final selected = await showTimePicker(
      context: context,
      initialTime: isMorning ? morning : evening,
    );
    if (selected != null) {
      setState(() {
        if (isMorning) {
          morning = selected;
        } else {
          evening = selected;
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Rappels de lecture')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SwitchListTile(
            title: const Text('Rappel du matin'),
            subtitle: Text(morning.format(context)),
            value: morningEnabled,
            onChanged: (value) => setState(() => morningEnabled = value),
            secondary: IconButton(
              tooltip: 'Choisir l’heure du matin',
              onPressed: () => _selectTime(true),
              icon: const Icon(Icons.access_time),
            ),
          ),
          SwitchListTile(
            title: const Text('Rappel du soir'),
            subtitle: Text(evening.format(context)),
            value: eveningEnabled,
            onChanged: (value) => setState(() => eveningEnabled = value),
            secondary: IconButton(
              tooltip: 'Choisir l’heure du soir',
              onPressed: () => _selectTime(false),
              icon: const Icon(Icons.access_time),
            ),
          ),
          FilledButton(
            onPressed: saving ? null : _save,
            child: saving
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Enregistrer les rappels'),
          ),
          if (error.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(error),
            ),
        ],
      ),
    );
  }
}

class EncouragementScreen extends StatelessWidget {
  const EncouragementScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Encouragement')),
    body: Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.format_quote_rounded, size: 44, color: egcGold),
            const SizedBox(height: 18),
            const Text(
              'Ici seront publiés les encouragements du pasteur Marc Sakala.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 22,
                height: 1.6,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('À propos de l’EGC')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: const [
        Text(
          'Église Glorieuse du Christ',
          style: TextStyle(fontSize: 25, fontWeight: FontWeight.w800),
        ),
        SizedBox(height: 14),
        Text(
          'Une communauté chrétienne fondée sur la foi en Jésus-Christ, l’amour de Dieu et la transformation des vies par la puissance de l’Évangile.',
        ),
        SizedBox(height: 20),
        _AboutBlock(
          title: 'Notre mission',
          content: 'Conduire chaque personne à découvrir l’amour de Dieu, à grandir dans la foi et à vivre une relation profonde avec Jésus-Christ.',
        ),
        _AboutBlock(
          title: 'Notre vision',
          content: 'Une Église vivante, engagée et remplie de l’Esprit de Dieu, où chacun trouve sa place et développe ses dons.',
        ),
        _AboutBlock(
          title: 'Nos valeurs',
          content: 'La foi en Jésus-Christ, l’amour du prochain, la prière et la communion, le service de Dieu.',
        ),
      ],
    ),
  );
}

class _AboutBlock extends StatelessWidget {
  const _AboutBlock({required this.title, required this.content});
  final String title;
  final String content;

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          Text(content),
        ],
      ),
    ),
  );
}

class InvitationScreen extends StatefulWidget {
  const InvitationScreen({super.key});

  @override
  State<InvitationScreen> createState() => _InvitationScreenState();
}

class _InvitationScreenState extends State<InvitationScreen>
    with WidgetsBindingObserver {
  int _shareCount = 0;
  int _activeSlide = 0;
  bool _dailyProgressLoaded = false;
  bool _dailyProgressAvailable = true;
  bool _shareAttempted = false;
  bool _shareAwaitingReturn = false;
  bool _shareLeftApp = false;
  bool _shareReturned = false;
  bool _isConfirming = false;
  String? _trackingError;
  String _loadedDateKey = _shareDateKey();
  Timer? _carouselTimer;
  Timer? _midnightTimer;

  String get _invitationMessage =>
      "Bonjour ! Je t'invite à découvrir l'application de l'Église Glorieuse du Christ (EGC). Retrouve-la ici : $_appDownloadUrl";

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_loadDailyProgress());
    _scheduleMidnightReset();
    _carouselTimer = Timer.periodic(const Duration(milliseconds: 6500), (_) {
      if (mounted) setState(() => _activeSlide = (_activeSlide + 1) % 2);
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _carouselTimer?.cancel();
    _midnightTimer?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.hidden ||
        state == AppLifecycleState.paused) {
      if (_shareAwaitingReturn) _shareLeftApp = true;
      return;
    }
    if (state != AppLifecycleState.resumed) return;

    if (_shareAwaitingReturn && _shareLeftApp && mounted) {
      setState(() {
        _shareAwaitingReturn = false;
        _shareLeftApp = false;
        _shareReturned = true;
      });
    }
    if (_loadedDateKey != _shareDateKey()) unawaited(_loadDailyProgress());
  }

  void _scheduleMidnightReset() {
    _midnightTimer?.cancel();
    final now = DateTime.now();
    final tomorrow = DateTime(now.year, now.month, now.day + 1);
    final delay = tomorrow.difference(now);
    _midnightTimer = Timer(
      delay.isNegative || delay == Duration.zero
          ? const Duration(seconds: 1)
          : delay,
      () {
        unawaited(_loadDailyProgress());
        _scheduleMidnightReset();
      },
    );
  }

  Future<void> _loadDailyProgress() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_dailySharePrefsKey);
      var count = 0;
      if (saved != null) {
        final progress = jsonDecode(saved);
        if (progress is! Map<String, dynamic> || progress['date'] is! String) {
          throw const FormatException(
            'Le compteur quotidien des partages est invalide.',
          );
        }
        if (progress['date'] == _shareDateKey()) {
          final storedCount = progress['count'];
          if (storedCount is! int || storedCount < 0) {
            throw const FormatException(
              'Le compteur quotidien des partages est invalide.',
            );
          }
          count = min(storedCount, _dailyShareGoal);
        }
      }
      if (!mounted) return;
      setState(() {
        _shareCount = count;
        _dailyProgressLoaded = true;
        _dailyProgressAvailable = true;
        _trackingError = null;
        _loadedDateKey = _shareDateKey();
      });
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible de lire la progression quotidienne des partages : '
        '$error\n$stackTrace',
      );
      if (!mounted) return;
      setState(() {
        _dailyProgressLoaded = true;
        _dailyProgressAvailable = false;
        _trackingError =
            'Le suivi quotidien n’est pas disponible sur cet appareil.';
      });
    }
  }

  Future<void> _startShare(Uri uri) async {
    if (!_dailyProgressLoaded ||
        !_dailyProgressAvailable ||
        _shareAwaitingReturn ||
        _shareReturned) {
      return;
    }
    final trackShare = _shareCount < _dailyShareGoal;
    if (trackShare) {
      setState(() {
        _shareAttempted = true;
        _shareAwaitingReturn = true;
        _shareLeftApp = false;
        _shareReturned = false;
        _trackingError = null;
      });
    }

    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched && mounted) {
        setState(() {
          if (trackShare) {
            _shareAwaitingReturn = false;
            _shareAttempted = false;
          }
          _trackingError =
              'Aucune application compatible n’a pu ouvrir ce partage.';
        });
      }
    } on Exception catch (error, stackTrace) {
      debugPrint('Impossible d’ouvrir le partage : $error\n$stackTrace');
      if (!mounted) return;
      setState(() {
        if (trackShare) {
          _shareAwaitingReturn = false;
          _shareAttempted = false;
        }
        _trackingError = 'Le partage n’a pas pu être ouvert. Réessayez.';
      });
    }
  }

  Future<void> _confirmShare() async {
    if (!_shareReturned || _shareCount >= _dailyShareGoal || _isConfirming) {
      return;
    }
    final nextCount = _shareCount + 1;
    setState(() => _isConfirming = true);
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = await prefs.setString(
        _dailySharePrefsKey,
        jsonEncode({'date': _shareDateKey(), 'count': nextCount}),
      );
      if (!saved) {
        throw Exception('La progression quotidienne n’a pas été conservée.');
      }
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible d’enregistrer la progression quotidienne : '
        '$error\n$stackTrace',
      );
      if (!mounted) return;
      setState(() {
        _isConfirming = false;
        _trackingError = 'Votre partage n’a pas pu être enregistré. Réessayez.';
      });
      return;
    }

    if (mounted) {
      setState(() {
        _shareCount = nextCount;
        _shareAttempted = false;
        _shareReturned = false;
        _trackingError = null;
      });
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      final nextMonthlyCount = _readMonthlyShareCount(prefs) + 1;
      final saved = await prefs.setString(
        _monthlySharePrefsKey,
        jsonEncode({'month': _shareMonthKey(), 'count': nextMonthlyCount}),
      );
      if (!saved) {
        throw Exception('Le cumul mensuel n’a pas été conservé.');
      }
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible d’enregistrer le cumul mensuel des partages : '
        '$error\n$stackTrace',
      );
      if (!mounted) return;
      setState(() {
        _isConfirming = false;
        _trackingError = 'Le partage est confirmé, mais le total mensuel n’a pas pu être mis à jour.';
      });
    }
    if (mounted) setState(() => _isConfirming = false);
  }

  Future<void> _openDownloadLink() async {
    try {
      final opened = await launchUrl(
        Uri.parse(_appDownloadUrl),
        mode: LaunchMode.externalApplication,
      );
      if (!opened && mounted) {
        setState(
          () => _trackingError = 'Le lien de téléchargement ne s’ouvre pas.',
        );
      }
    } on Exception catch (error, stackTrace) {
      debugPrint(
        'Impossible d’ouvrir le lien de téléchargement : $error\n$stackTrace',
      );
      if (mounted) {
        setState(
          () => _trackingError = 'Le lien de téléchargement ne s’ouvre pas.',
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final compact = MediaQuery.sizeOf(context).width <= 380;
    final options =
        <({String id, String label, IconData icon, Color color, Uri uri})>[
          (
            id: 'whatsapp',
            label: 'WhatsApp',
            icon: Icons.chat_bubble,
            color: const Color(0xFF20A85A),
            uri: Uri.https('wa.me', '/', {'text': _invitationMessage}),
          ),
          (
            id: 'facebook',
            label: 'Facebook',
            icon: Icons.facebook,
            color: const Color(0xFF1877F2),
            uri: Uri.https('www.facebook.com', '/sharer/sharer.php', {
              'u': _appDownloadUrl,
              'quote': _invitationMessage,
            }),
          ),
          (
            id: 'message',
            label: 'Message',
            icon: Icons.sms_outlined,
            color: const Color(0xFF2679B8),
            uri: Uri(
              scheme: 'sms',
              queryParameters: {'body': _invitationMessage},
            ),
          ),
          (
            id: 'gmail',
            label: 'Gmail',
            icon: Icons.email_outlined,
            color: const Color(0xFFEA4335),
            uri: Uri.https('mail.google.com', '/mail/', {
              'view': 'cm',
              'fs': '1',
              'su': 'Découvre l’application EGC',
              'body': _invitationMessage,
            }),
          ),
        ];
    final remaining = _dailyShareGoal - _shareCount;
    final progressMessage = _shareCount == 0
        ? 'Aujourd’hui, tu n’as pas encore partagé l’application EGC. Qu’attends-tu ?'
        : _shareCount >= _dailyShareGoal
        ? 'Mission terminée ! Merci de contribuer à l’œuvre de Dieu. Rendez-vous demain.'
        : 'Plus que $remaining ${remaining == 1 ? 'personne' : 'personnes'} à inviter aujourd’hui !';
    final slideTitle = _activeSlide == 0
        ? 'Fais connaître EGC à tes contacts'
        : progressMessage;
    final slideDescription = _activeSlide == 0
        ? 'Partage l’application et invite tes proches à découvrir l’Église Glorieuse du Christ.'
        : _shareCount >= _dailyShareGoal
        ? 'Ton objectif de partage du jour est atteint.'
        : 'Chaque confirmation compte une personne. Reviens ici après l’envoi pour mettre ta progression à jour.';
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('Inviter un proche')),
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 620),
          child: ListView(
            padding: EdgeInsets.fromLTRB(
              MediaQuery.sizeOf(context).width <= 380 ? 10 : 14,
              20,
              MediaQuery.sizeOf(context).width <= 380 ? 10 : 14,
              28,
            ),
            children: [
              Container(
                height: 350,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(26),
                  color: Colors.black,
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(25),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 17, 20, 13),
                        child: Column(
                          children: [
                            Image.asset(
                              'assets/images/logoNew-transparent.png',
                              width: 92,
                              height: 82,
                              fit: BoxFit.contain,
                            ),
                            Expanded(
                              child: Center(
                                child: LayoutBuilder(
                                  builder: (context, constraints) => AnimatedSwitcher(
                                    duration: const Duration(milliseconds: 300),
                                    child: FittedBox(
                                      fit: BoxFit.scaleDown,
                                      child: SizedBox(
                                        width: constraints.maxWidth,
                                        child: Column(
                                          key: ValueKey(
                                            'invitation-slide-$_activeSlide-$_shareCount',
                                          ),
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            const Text(
                                              'ÉGLISE GLORIEUSE DU CHRIST',
                                              textAlign: TextAlign.center,
                                              style: TextStyle(
                                                color: Color(0xFF317AA8),
                                                fontSize: 9,
                                                letterSpacing: 1.3,
                                                fontWeight: FontWeight.w800,
                                              ),
                                            ),
                                            const SizedBox(height: 8),
                                            _CarouselWritingText(
                                              slideTitle,
                                              key: ValueKey(
                                                'invitation-title-$_activeSlide-$_shareCount',
                                              ),
                                              textAlign: TextAlign.center,
                                              style: const TextStyle(
                                                color: egcSoftWhite,
                                                fontSize: 30,
                                                height: 1.1,
                                                fontWeight: FontWeight.w700,
                                              ),
                                            ),
                                            const SizedBox(height: 7),
                                            _CarouselWritingText(
                                              slideDescription,
                                              key: ValueKey(
                                                'invitation-description-$_activeSlide-$_shareCount',
                                              ),
                                              textAlign: TextAlign.center,
                                              style: const TextStyle(
                                                color: Color(0xFFF0EAF3),
                                                height: 1.2,
                                                fontSize: 21,
                                                fontWeight: FontWeight.w500,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Container(
                padding: EdgeInsets.all(compact ? 15 : 19),
                decoration: BoxDecoration(
                  color: colors.surface,
                  borderRadius: BorderRadius.circular(23),
                  border: Border.all(color: colors.outlineVariant),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF193556).withValues(alpha: 0.07),
                      blurRadius: 28,
                      offset: const Offset(0, 10),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'PARTAGE TON INVITATION',
                                style: TextStyle(
                                  color: colors.onSurfaceVariant,
                                  fontSize: 8,
                                  letterSpacing: 1.1,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              SizedBox(height: 5),
                              Text(
                                'Choisis un moyen de partage',
                                style: TextStyle(
                                  color: colors.onSurface,
                                  fontSize: 18,
                                  letterSpacing: -0.3,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          constraints: const BoxConstraints(minWidth: 58),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 7,
                          ),
                          decoration: BoxDecoration(
                            color: colors.surfaceContainerHighest,
                            border: Border.all(color: colors.outlineVariant),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Column(
                            children: [
                              Text(
                                _dailyProgressAvailable
                                    ? '$_shareCount/$_dailyShareGoal'
                                    : '—/$_dailyShareGoal',
                                style: TextStyle(
                                  color: colors.onSurface,
                                  fontSize: 17,
                                  height: 1,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'aujourd’hui',
                                style: TextStyle(
                                  color: colors.onSurfaceVariant,
                                  fontSize: 8,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    GridView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 2,
                            mainAxisExtent: 56,
                            mainAxisSpacing: 10,
                            crossAxisSpacing: 10,
                          ),
                      itemCount: options.length,
                      itemBuilder: (context, index) {
                        final option = options[index];
                        final enabled =
                            _dailyProgressLoaded &&
                            _dailyProgressAvailable &&
                            !_shareAwaitingReturn &&
                            !_shareReturned;
                        return Material(
                          color: colors.surfaceContainerLow,
                          shape: RoundedRectangleBorder(
                            side: BorderSide(color: colors.outlineVariant),
                            borderRadius: BorderRadius.circular(15),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: InkWell(
                            key: ValueKey('invitation-share-${option.id}'),
                            onTap: enabled
                                ? () => unawaited(_startShare(option.uri))
                                : null,
                            child: Padding(
                              padding: EdgeInsets.symmetric(
                                horizontal: compact ? 10 : 14,
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    option.icon,
                                    color: option.color,
                                    size: 22,
                                  ),
                                  SizedBox(width: compact ? 8 : 11),
                                  Flexible(
                                    child: Text(
                                      option.label,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        color: colors.onSurface,
                                        fontSize: compact ? 11 : 12,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 13),
                    Text(
                      !_dailyProgressLoaded
                          ? 'Chargement de votre progression…'
                          : !_dailyProgressAvailable
                          ? 'Le partage est indisponible tant que le suivi ne peut pas être lu.'
                          : _shareCount >= _dailyShareGoal
                          ? 'Ton objectif du jour est atteint. Tu peux toujours partager l’application.'
                          : _shareAttempted && !_shareReturned
                          ? 'Reviens dans l’application après ton partage pour confirmer une personne.'
                          : 'Après chaque envoi, reviens ici et confirme une personne à la fois.',
                      style: const TextStyle(
                        color: Color(0xFF718198),
                        height: 1.45,
                        fontSize: 10,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 5),
                    const Text(
                      'Le compteur repose sur ta confirmation : l’application ne peut pas vérifier l’envoi réel.',
                      style: TextStyle(
                        color: Color(0xFF8392A3),
                        height: 1.4,
                        fontSize: 9,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 14),
                    if (_shareCount < _dailyShareGoal)
                      SizedBox(
                        width: double.infinity,
                        child: Opacity(
                          opacity: _shareReturned && !_isConfirming ? 1 : 0.58,
                          child: Container(
                            decoration: BoxDecoration(
                              gradient: const LinearGradient(
                                colors: [Color(0xFF287FBA), Color(0xFF1D5E9B)],
                              ),
                              borderRadius: BorderRadius.circular(14),
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0xFF206399)
                                      .withValues(alpha: 0.2),
                                  blurRadius: 16,
                                  offset: const Offset(0, 7),
                                ),
                              ],
                            ),
                            child: FilledButton.icon(
                              key: const ValueKey('invitation-confirm-share'),
                              onPressed: _shareReturned && !_isConfirming
                                  ? () => unawaited(_confirmShare())
                                  : null,
                              icon: Icon(
                                _shareReturned
                                    ? Icons.check
                                    : Icons.share_outlined,
                                size: 18,
                              ),
                              label: Text(
                                _shareReturned
                                    ? 'J’ai envoyé à une personne'
                                    : _shareAttempted
                                    ? 'Reviens ici pour confirmer'
                                    : 'Partage d’abord pour confirmer',
                              ),
                              style: FilledButton.styleFrom(
                                backgroundColor: Colors.transparent,
                                foregroundColor: egcSoftWhite,
                                disabledBackgroundColor: Colors.transparent,
                                disabledForegroundColor: Colors.white,
                                elevation: 0,
                                minimumSize: const Size.fromHeight(48),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                padding: const EdgeInsets.symmetric(
                                  vertical: 12,
                                ),
                              ),
                            ),
                          ),
                        ),
                      )
                    else
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [Color(0xFF319A72), Color(0xFF217B5A)],
                          ),
                          borderRadius: BorderRadius.circular(13),
                        ),
                        child: const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.check_circle, color: Colors.white),
                            SizedBox(width: 8),
                            Text(
                              'Mission du jour accomplie',
                              style: TextStyle(
                                color: egcSoftWhite,
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                    if (_trackingError != null) ...[
                      const SizedBox(height: 12),
                      Text(
                        _trackingError!,
                        key: const ValueKey('invitation-tracking-error'),
                        style: const TextStyle(
                          color: Color(0xFFB3261E),
                          fontSize: 11,
                          height: 1.4,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ],
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        for (var index = 0; index < _dailyShareGoal; index++)
                          Expanded(
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 220),
                              height: 4,
                              margin: EdgeInsets.only(
                                right: index == _dailyShareGoal - 1 ? 0 : 6,
                              ),
                              decoration: BoxDecoration(
                                color: index < _shareCount
                                    ? const Color(0xFF41A77D)
                                    : const Color(0xFFE8EEF3),
                                borderRadius: BorderRadius.circular(99),
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Center(
                      child: TextButton(
                        onPressed: () => unawaited(_openDownloadLink()),
                        style: TextButton.styleFrom(
                          foregroundColor: const Color(0xFF64809A),
                          padding: const EdgeInsets.symmetric(horizontal: 8),
                        ),
                        child: const Text(
                          'Lien de téléchargement de l’application',
                          style: TextStyle(
                            fontSize: 9,
                            decoration: TextDecoration.underline,
                            decorationThickness: 1,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class AnnouncementSearchScreen extends StatefulWidget {
  const AnnouncementSearchScreen({super.key});

  @override
  State<AnnouncementSearchScreen> createState() =>
      _AnnouncementSearchScreenState();
}

class _AnnouncementSearchScreenState extends State<AnnouncementSearchScreen> {
  final query = TextEditingController();
  late Future<List<Map<String, dynamic>>> announcements;

  @override
  void initState() {
    super.initState();
    announcements = _load();
  }

  Future<List<Map<String, dynamic>>> _load() async =>
      (await _apiRequest('/api/annonces') as List).cast<Map<String, dynamic>>();

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Recherche')),
    body: Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: TextField(
            controller: query,
            onChanged: (_) => setState(() {}),
            decoration: const InputDecoration(
              labelText: 'Sermon, thème, orateur, événement…',
              prefixIcon: Icon(Icons.search),
            ),
          ),
        ),
        Expanded(
          child: FutureBuilder<List<Map<String, dynamic>>>(
            future: announcements,
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return const Center(child: Text('Recherche indisponible.'));
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              final term = query.text.trim().toLowerCase();
              final results = snapshot.data!
                  .where(
                    (item) =>
                        term.isEmpty ||
                        [
                          item['title'],
                          item['type'],
                          item['lieu'],
                          item['orateur'],
                          item['contenu'],
                        ].whereType<String>().any(
                          (value) => value.toLowerCase().contains(term),
                        ),
                  )
                  .toList();
              if (results.isEmpty) {
                return const Center(child: Text('Aucun résultat.'));
              }
              return ListView(
                children: results
                    .map(
                      (item) => ListTile(
                        title: Text(item['title'] ?? ''),
                        subtitle: Text(
                          '${item['type'] ?? ''} · ${item['lieu'] ?? ''}\n${item['contenu'] ?? ''}',
                        ),
                        isThreeLine: true,
                      ),
                    )
                    .toList(),
              );
            },
          ),
        ),
      ],
    ),
  );
}

class VisitorJourneyScreen extends StatelessWidget {
  const VisitorJourneyScreen({super.key, this.isMemberConnected = false});

  final bool isMemberConnected;

  static const steps = [
    (
      'Découvrir',
      'Rencontrez l’église et comprenez notre vision.',
      Icons.explore,
    ),
    (
      'Grandir',
      'Rejoignez la famille EGC et approfondissez votre foi par la lecture biblique.',
      Icons.menu_book,
    ),
    (
      'Servir',
      'Identifiez vos dons et rejoignez une équipe.',
      Icons.volunteer_activism,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final isConnectedMember =
        isMemberConnected ||
        (context
                .findAncestorStateOfType<_HomeShellState>()
                ?._memberSessionPresent ??
            false);
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          key: const ValueKey('visitor-journey-back-button'),
          tooltip: 'Retour',
          onPressed: () => _popCurrentRouteOrReturnToPreviousSection(context),
          icon: const Icon(Icons.arrow_back),
        ),
        title: const Text('Votre parcours d’intégration'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          const Text(
            'NOUVEAU CHEZ NOUS',
            style: TextStyle(color: egcGold, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          const Text(
            'Votre parcours d’intégration',
            style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 12),
          FilledButton(
            key: const ValueKey('visitor-plan-visit'),
            onPressed: () => _openFeature(
              context,
              'plan-visit',
              isMemberConnected: isConnectedMember,
            ),
            child: Text(
              isConnectedMember
                  ? 'Planifier la visite de quelqu’un d’autre'
                  : 'Prévenir l’équipe de ma visite',
            ),
          ),
          const SizedBox(height: 8),
          for (var i = 0; i < steps.length; i++)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '0${i + 1}',
                      style: const TextStyle(
                        color: egcGold,
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Icon(steps[i].$3, color: const Color(0xFF173B70), size: 28),
                    const SizedBox(height: 8),
                    Text(
                      steps[i].$1,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(steps[i].$2),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: () => _openFeature(context, 'registration'),
            child: const Text('Faire une demande d’inscription'),
          ),
          OutlinedButton(
            onPressed: () => _openFeature(context, 'terms'),
            child: const Text('Conditions générales d’utilisation'),
          ),
        ],
      ),
    );
  }
}

class MemberLoginScreen extends StatefulWidget {
  const MemberLoginScreen({super.key, this.apiRequest});

  final Future<dynamic> Function(String path, {Object? body})? apiRequest;

  @override
  State<MemberLoginScreen> createState() => _MemberLoginScreenState();
}

class _MemberLoginScreenState extends State<MemberLoginScreen> {
  bool _registerMode = false;
  bool _firstAccessMode = false;
  bool _claimMode = false;
  bool _busy = false;
  bool _passwordVisible = false;
  bool _confirmPasswordVisible = false;
  static const _heroMessages = [
    'Connectez-vous pour accéder à toute la plateforme mobile de l’Église Glorieuse du Christ.',
    'Cette année, le Seigneur nous emmène à croître jusqu’à manifester Christ dans sa plénitude.',
  ];
  Timer? _heroMessageTimer;
  int _heroMessageIndex = 0;
  final identifier = TextEditingController();
  final password = TextEditingController();
  final confirmPassword = TextEditingController();
  final firstName = TextEditingController();
  final lastName = TextEditingController();
  final phone = TextEditingController();
  final email = TextEditingController();
  XFile? _profilePhoto;
  String _claimName = '';
  String feedback = '';

  @override
  void initState() {
    super.initState();
    _heroMessageTimer = Timer.periodic(const Duration(seconds: 7), (_) {
      if (!mounted ||
          MediaQuery.disableAnimationsOf(context) ||
          !_EgcAppSettingsScope.of(context).carouselTextAnimationEnabled) {
        return;
      }
      setState(() {
        _heroMessageIndex = (_heroMessageIndex + 1) % _heroMessages.length;
      });
    });
  }

  @override
  void dispose() {
    _heroMessageTimer?.cancel();
    identifier.dispose();
    password.dispose();
    confirmPassword.dispose();
    firstName.dispose();
    lastName.dispose();
    phone.dispose();
    email.dispose();
    super.dispose();
  }

  bool _validPassword(String value) {
    return value.length >= 8 &&
        RegExp(r'[A-Za-z]').hasMatch(value) &&
        RegExp(r'\d').hasMatch(value);
  }

  Future<dynamic> _request(String path, {Object? body}) {
    final apiRequest = widget.apiRequest;
    return apiRequest == null
        ? _apiRequest(path, body: body)
        : apiRequest(path, body: body);
  }

  Future<void> _login() async {
    if (identifier.text.trim().isEmpty) {
      setState(() => feedback = 'Saisissez votre identifiant.');
      return;
    }
    if (password.text.isEmpty) {
      await _startMemberClaim();
      return;
    }
    setState(() {
      _busy = true;
      feedback = '';
    });
    try {
      final data = await _request(
        '/api/members/login',
        body: {'identifier': identifier.text.trim(), 'password': password.text},
      );
      final session = await _persistMemberSession(data);
      if (mounted) Navigator.of(context).pop(session);
    } catch (error) {
      if (mounted) {
        setState(
          () => feedback = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _startMemberClaim() async {
    if (identifier.text.trim().isEmpty) {
      setState(
        () => feedback = 'Veuillez saisir le code envoyé par l’administration.',
      );
      return;
    }
    setState(() {
      _busy = true;
      feedback = '';
    });
    try {
      final data = await _request(
        '/api/members/claim/start',
        body: {'username': identifier.text.trim()},
      );
      if (data is! Map || data['requiresActivation'] != true) {
        throw const FormatException('La réponse d’activation est invalide.');
      }
      if (!mounted) return;
      final member = data['member'];
      setState(() {
        _claimMode = true;
        _claimName = member is Map
            ? '${member['firstName'] ?? ''} ${member['lastName'] ?? ''}'.trim()
            : '';
        password.clear();
        confirmPassword.clear();
        _passwordVisible = false;
        _confirmPasswordVisible = false;
        _profilePhoto = null;
      });
    } catch (error) {
      if (mounted) {
        setState(
          () => feedback = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _activateMemberAccount() async {
    if (!_validPassword(password.text) ||
        password.text != confirmPassword.text) {
      setState(
        () => feedback = password.text != confirmPassword.text
            ? 'Les deux mots de passe ne correspondent pas.'
            : 'Le mot de passe doit contenir 8 caractères, une lettre et un chiffre.',
      );
      return;
    }
    if (_profilePhoto == null) {
      setState(() => feedback = 'Ajoutez une photo de profil pour continuer.');
      return;
    }
    setState(() {
      _busy = true;
      feedback = '';
    });
    try {
      final data = await _apiMultipartRequest(
        '/api/members/claim',
        fields: {'username': identifier.text.trim(), 'password': password.text},
        profilePhoto: _profilePhoto!,
      );
      final session = await _persistMemberSession(data);
      if (mounted) Navigator.of(context).pop(session);
    } catch (error) {
      if (mounted) {
        setState(
          () => feedback = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickProfilePhoto() async {
    try {
      final photo = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 1200,
      );
      if (photo != null && mounted) setState(() => _profilePhoto = photo);
    } on PlatformException catch (error) {
      if (mounted) {
        setState(
          () => feedback =
              'Impossible d’ouvrir la galerie : ${error.message ?? 'erreur inconnue'}',
        );
      }
    }
  }

  Future<void> _register() async {
    if (firstName.text.trim().isEmpty ||
        lastName.text.trim().isEmpty ||
        phone.text.trim().isEmpty ||
        !_validPassword(password.text) ||
        password.text != confirmPassword.text) {
      setState(
        () => feedback = password.text != confirmPassword.text
            ? 'Les deux mots de passe ne correspondent pas.'
            : 'Saisissez votre nom, prénom, numéro et un mot de passe de 8 caractères avec une lettre et un chiffre.',
      );
      _showFormAlert(context, feedback);
      return;
    }
    if (_profilePhoto == null) {
      setState(() => feedback = 'Ajoutez une photo de profil pour continuer.');
      _showFormAlert(context, feedback);
      return;
    }
    setState(() {
      _busy = true;
      feedback = '';
    });
    try {
      await _apiMultipartRequest(
        '/api/members/register',
        fields: {
          'firstName': firstName.text.trim(),
          'lastName': lastName.text.trim(),
          'phone': phone.text.trim(),
          'email': email.text.trim(),
          'password': password.text,
        },
        profilePhoto: _profilePhoto!,
      );
      if (mounted) {
        setState(() {
          _registerMode = false;
          _claimMode = false;
          identifier.text = phone.text.trim();
          password.clear();
          confirmPassword.clear();
          _profilePhoto = null;
          feedback = 'Votre inscription a été envoyée. Elle sera disponible après validation par l’administration.';
        });
        _showFormAlert(context, feedback, success: true);
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => feedback = error.toString().replaceFirst('Exception: ', ''),
        );
        _showFormAlert(context, feedback);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _goBack(BuildContext context) {
    final navigator = Navigator.of(context);
    if (navigator.canPop()) {
      navigator.pop();
    } else {
      context.findAncestorStateOfType<_HomeShellState>()?.selectTab(3);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final isDark = theme.brightness == Brightness.dark;
    final settings = _EgcAppSettingsScope.of(context);
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      body: LayoutBuilder(
        builder: (context, constraints) {
          final compactHeader = constraints.maxHeight < 740;
          final heroHeight = (constraints.maxHeight * 0.35)
              .clamp(250.0, 310.0)
              .toDouble();
          return Stack(
            children: [
              Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: isDark
                          ? [const Color(0xFF173B70), const Color(0xFF0A1624)]
                          : [const Color(0xFF1564B2), const Color(0xFF173B70)],
                    ),
                  ),
                ),
              ),
              Positioned(
                top: 24,
                right: -74,
                child: Container(
                  width: 230,
                  height: 230,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.06),
                    shape: BoxShape.circle,
                  ),
                ),
              ),
              Positioned(
                left: -118,
                top: heroHeight * 0.3,
                child: Container(
                  width: 220,
                  height: 220,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.045),
                    shape: BoxShape.circle,
                  ),
                ),
              ),
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                height: heroHeight,
                child: SafeArea(
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(
                      18,
                      8,
                      18,
                      compactHeader ? 20 : 34,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Align(
                          alignment: Alignment.centerLeft,
                          child: IconButton(
                            key: const ValueKey('member-login-back'),
                            onPressed: () => _goBack(context),
                            icon: const Icon(
                              Icons.chevron_left,
                              color: Colors.white,
                              size: 23,
                            ),
                            style: IconButton.styleFrom(
                              backgroundColor: Colors.white.withValues(
                                alpha: 0.13,
                              ),
                              minimumSize: const Size(40, 40),
                            ),
                          ),
                        ),
                        SizedBox(height: compactHeader ? 8 : 14),
                        Image.asset(
                          'assets/images/logoNew-transparent.png',
                          width: compactHeader ? 48 : 56,
                          height: compactHeader ? 42 : 48,
                          fit: BoxFit.contain,
                        ),
                        SizedBox(height: compactHeader ? 6 : 9),
                        AnimatedSwitcher(
                          duration:
                              settings.carouselTextAnimationEnabled &&
                                  !reduceMotion
                              ? const Duration(milliseconds: 600)
                              : Duration.zero,
                          transitionBuilder: (child, animation) {
                            final slide = animation.drive(
                              Tween<Offset>(
                                begin: const Offset(0, 0.14),
                                end: Offset.zero,
                              ),
                            );
                            return FadeTransition(
                              opacity: animation,
                              child: SlideTransition(
                                position: slide,
                                child: child,
                              ),
                            );
                          },
                          child: _CarouselWritingText(
                            _heroMessages[_heroMessageIndex],
                            key: ValueKey(
                              'member-login-hero-message-$_heroMessageIndex',
                            ),
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: egcSoftWhite,
                              fontSize: compactHeader ? 16 : 17,
                              height: 1.15,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Positioned(
                top: heroHeight - 28,
                left: 0,
                right: 0,
                bottom: 0,
                child: Container(
                  key: const ValueKey('member-login-form-surface'),
                  decoration: BoxDecoration(
                    color: colors.surface,
                    borderRadius: BorderRadius.vertical(
                      top: Radius.circular(30),
                    ),
                  ),
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(22, 26, 22, 30),
                    children: [
                      Text(
                        'ESPACE MEMBRE',
                        style: TextStyle(
                          color: colors.primary,
                          fontSize: 9,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.2,
                        ),
                      ),
                      const SizedBox(height: 5),
                      Text(
                        _claimMode
                            ? 'Activer mon compte'
                            : _firstAccessMode
                            ? 'Premier accès membre'
                            : _registerMode
                            ? 'Créer mon compte'
                            : 'Se connecter',
                        style: TextStyle(
                          color: colors.onSurface,
                          fontSize: 24,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _claimMode
                            ? 'Créez un mot de passe et ajoutez votre photo de profil.'
                            : _firstAccessMode
                            ? 'Veuillez copier le code envoyé par l’administration.'
                            : _registerMode
                            ? 'Votre demande sera examinée par l’administration.'
                            : 'Utilisez votre numéro ou e-mail. Pour un premier accès, saisissez uniquement le nom de compte remis par l’administration.',
                        style: TextStyle(
                          color: colors.onSurfaceVariant,
                          fontSize: 12,
                          height: 1.45,
                        ),
                      ),
                      const SizedBox(height: 18),
                      if (_claimMode)
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(
                              'Nom de compte : ${identifier.text}',
                              style: TextStyle(
                                color: colors.onSurface,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (_claimName.isNotEmpty)
                              Text(
                                'Compte de $_claimName',
                                style: TextStyle(
                                  color: colors.onSurfaceVariant,
                                  fontSize: 12,
                                ),
                              ),
                            TextButton(
                              onPressed: _busy
                                  ? null
                                  : () => setState(() {
                                      _claimMode = false;
                                      _claimName = '';
                                      password.clear();
                                      confirmPassword.clear();
                                      _passwordVisible = false;
                                      _confirmPasswordVisible = false;
                                      _profilePhoto = null;
                                      feedback = '';
                                    }),
                              child: const Text(
                                'Utiliser un autre identifiant',
                              ),
                            ),
                          ],
                        )
                      else if (!_firstAccessMode)
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton(
                                onPressed: _busy
                                    ? null
                                    : () => setState(() {
                                        _registerMode = false;
                                        _firstAccessMode = false;
                                        password.clear();
                                        confirmPassword.clear();
                                        _passwordVisible = false;
                                        _confirmPasswordVisible = false;
                                        _profilePhoto = null;
                                        feedback = '';
                                      }),
                                style: OutlinedButton.styleFrom(
                                  backgroundColor: !_registerMode
                                      ? colors.primary
                                      : colors.surface,
                                  foregroundColor: !_registerMode
                                      ? colors.onPrimary
                                      : colors.onSurface,
                                  side: BorderSide(
                                    color: colors.outlineVariant,
                                  ),
                                ),
                                child: const Text('Connexion'),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: OutlinedButton(
                                key: const ValueKey('member-login-register'),
                                onPressed: _busy
                                    ? null
                                    : () => setState(() {
                                        _registerMode = true;
                                        _firstAccessMode = false;
                                        password.clear();
                                        confirmPassword.clear();
                                        _passwordVisible = false;
                                        _confirmPasswordVisible = false;
                                        _profilePhoto = null;
                                        feedback = '';
                                      }),
                                style: OutlinedButton.styleFrom(
                                  backgroundColor: _registerMode
                                      ? colors.primary
                                      : colors.surface,
                                  foregroundColor: _registerMode
                                      ? colors.onPrimary
                                      : colors.onSurface,
                                  side: BorderSide(
                                    color: colors.outlineVariant,
                                  ),
                                ),
                                child: const Text('Inscription'),
                              ),
                            ),
                          ],
                        ),
                      const SizedBox(height: 14),
                      if (_registerMode) ...[
                        TextField(
                          controller: firstName,
                          textCapitalization: TextCapitalization.words,
                          decoration: const InputDecoration(hintText: 'Prénom'),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: lastName,
                          textCapitalization: TextCapitalization.words,
                          decoration: const InputDecoration(hintText: 'Nom'),
                        ),
                        const SizedBox(height: 10),
                      ],
                      if (!_claimMode)
                        TextField(
                          key: ValueKey(
                            _registerMode
                                ? 'member-register-phone'
                                : 'member-login-phone',
                          ),
                          controller: _registerMode ? phone : identifier,
                          keyboardType: _registerMode
                              ? TextInputType.phone
                              : TextInputType.text,
                          decoration: InputDecoration(
                            hintText: _registerMode
                                ? 'Numéro avec indicatif : +242...'
                                : _firstAccessMode
                                ? 'Code EGC envoyé par l’administration'
                                : 'Téléphone, e-mail ou nom de compte',
                            filled: true,
                            fillColor: isDark
                                ? colors.surfaceContainerHigh
                                : colors.surface,
                            contentPadding: const EdgeInsets.symmetric(
                              horizontal: 15,
                              vertical: 14,
                            ),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                              borderSide: BorderSide(
                                color: colors.outlineVariant,
                              ),
                            ),
                            enabledBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(14),
                              borderSide: BorderSide(
                                color: colors.outlineVariant,
                              ),
                            ),
                          ),
                        ),
                      if (_registerMode) ...[
                        const SizedBox(height: 10),
                        TextField(
                          controller: email,
                          keyboardType: TextInputType.emailAddress,
                          decoration: const InputDecoration(
                            hintText: 'Adresse e-mail (facultative)',
                          ),
                        ),
                      ],
                      if (!_firstAccessMode || _claimMode) ...[
                        const SizedBox(height: 10),
                        TextField(
                          key: const ValueKey('member-account-password'),
                          controller: password,
                          obscureText: !_passwordVisible,
                          decoration: InputDecoration(
                            hintText: _registerMode || _claimMode
                                ? 'Créer un mot de passe (8 caractères minimum)'
                                : 'Mot de passe (8 caractères minimum)',
                            suffixIcon: IconButton(
                              key: const ValueKey(
                                'member-account-password-visibility',
                              ),
                              tooltip: _passwordVisible
                                  ? 'Masquer le mot de passe'
                                  : 'Afficher le mot de passe',
                              onPressed: () => setState(
                                () => _passwordVisible = !_passwordVisible,
                              ),
                              icon: Icon(
                                _passwordVisible
                                    ? Icons.visibility_off
                                    : Icons.visibility,
                              ),
                            ),
                          ),
                        ),
                      ],
                      if (_registerMode || _claimMode) ...[
                        const SizedBox(height: 10),
                        TextField(
                          key: const ValueKey(
                            'member-account-password-confirm',
                          ),
                          controller: confirmPassword,
                          obscureText: !_confirmPasswordVisible,
                          decoration: InputDecoration(
                            hintText: 'Confirmer le mot de passe',
                            suffixIcon: IconButton(
                              key: const ValueKey(
                                'member-account-password-confirm-visibility',
                              ),
                              tooltip: _confirmPasswordVisible
                                  ? 'Masquer le mot de passe'
                                  : 'Afficher le mot de passe',
                              onPressed: () => setState(
                                () => _confirmPasswordVisible =
                                    !_confirmPasswordVisible,
                              ),
                              icon: Icon(
                                _confirmPasswordVisible
                                    ? Icons.visibility_off
                                    : Icons.visibility,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),
                        _profilePhotoField(
                          photo: _profilePhoto,
                          onPick: _pickProfilePhoto,
                        ),
                      ],
                      const SizedBox(height: 14),
                      FilledButton(
                        key: const ValueKey('member-login-continue'),
                        onPressed: _busy
                            ? null
                            : () => _claimMode
                                  ? _activateMemberAccount()
                                  : _firstAccessMode
                                  ? _startMemberClaim()
                                  : _registerMode
                                  ? _register()
                                  : _login(),
                        style: FilledButton.styleFrom(
                          backgroundColor: colors.primary,
                          foregroundColor: colors.onPrimary,
                          minimumSize: const Size.fromHeight(48),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        child: Text(
                          _busy
                              ? 'Veuillez patienter…'
                              : _claimMode
                              ? 'Activer mon compte'
                              : _firstAccessMode
                              ? 'Vérifier le code'
                              : _registerMode
                              ? 'Envoyer ma demande'
                              : 'Continuer',
                        ),
                      ),
                      if (!_registerMode &&
                          !_claimMode &&
                          !_firstAccessMode) ...[
                        const SizedBox(height: 8),
                        OutlinedButton(
                          key: const ValueKey('member-login-one-click'),
                          onPressed: _busy
                              ? null
                              : () => setState(() {
                                  _firstAccessMode = true;
                                  identifier.clear();
                                  password.clear();
                                  confirmPassword.clear();
                                  _passwordVisible = false;
                                  _confirmPasswordVisible = false;
                                  feedback = '';
                                }),
                          child: const Text('Se connecter en un clic'),
                        ),
                      ],
                      if (_firstAccessMode && !_claimMode)
                        TextButton(
                          key: const ValueKey('member-login-first-access-back'),
                          onPressed: _busy
                              ? null
                              : () => setState(() {
                                  _firstAccessMode = false;
                                  identifier.clear();
                                  feedback = '';
                                }),
                          child: const Text('Retour à la connexion'),
                        ),
                      TextButton(
                        onPressed: () => _openFeature(context, 'terms'),
                        child: const Text(
                          'Consulter les conditions générales d’utilisation',
                        ),
                      ),
                      if (feedback.isNotEmpty)
                        Container(
                          key: const ValueKey('member-login-feedback'),
                          margin: const EdgeInsets.only(top: 14),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: isDark
                                ? const Color(0xFF392D17)
                                : const Color(0xFFFFF6E5),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            feedback,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: isDark
                                  ? const Color(0xFFF2D28B)
                                  : const Color(0xFF785B20),
                              fontSize: 12,
                              height: 1.4,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class PersonalizedReadingPlanScreen extends StatefulWidget {
  const PersonalizedReadingPlanScreen({super.key});

  @override
  State<PersonalizedReadingPlanScreen> createState() =>
      _PersonalizedReadingPlanScreenState();
}

class _PersonalizedReadingPlanScreenState
    extends State<PersonalizedReadingPlanScreen> {
  static const themes = [
    (
      'amour',
      'Amour',
      'Découvrir l’amour de Dieu et apprendre à aimer les autres.',
      ['Jean|15|12', '1 Corinthiens|13|4', 'Romains|5|8'],
    ),
    (
      'guerison',
      'Guérison',
      'Prier et trouver du réconfort dans les moments de fragilité.',
      ['Psaumes|103|3', 'Jacques|5|14', 'Esaïe|53|5'],
    ),
    (
      'espoir',
      'Espoir',
      'Garder confiance en l’avenir et dans les promesses de Dieu.',
      ['Romains|15|13', 'Jérémie|29|11', 'Esaïe|40|31'],
    ),
    (
      'peur',
      'Peur',
      'Se rappeler que Dieu accompagne et fortifie.',
      ['Esaïe|41|10', 'Psaumes|23|4', '2 Timothée|1|7'],
    ),
    (
      'stress',
      'Stress',
      'Déposer ses préoccupations et retrouver du repos.',
      ['Matthieu|11|28', 'Philippiens|4|6', 'Psaumes|55|22'],
    ),
    (
      'perte',
      'Perte',
      'Trouver une consolation dans le deuil et les séparations.',
      ['Psaumes|34|18', 'Jean|11|25', 'Apocalypse|21|4'],
    ),
    (
      'joie',
      'Joie',
      'Nourrir la reconnaissance et la joie en Dieu.',
      ['Psaumes|16|11', 'Jean|16|22', 'Néhémie|8|10'],
    ),
    (
      'orgueil',
      'Orgueil',
      'Choisir l’humilité et rechercher la sagesse.',
      ['Proverbes|16|18', 'Jacques|4|6', 'Michée|6|8'],
    ),
    (
      'anxiete',
      'Anxiété',
      'Confier ses inquiétudes à Dieu, un jour à la fois.',
      ['Philippiens|4|6', '1 Pierre|5|7', 'Matthieu|6|34'],
    ),
    (
      'colere',
      'Colère',
      'Faire place à la patience, à l’écoute et à la douceur.',
      ['Jacques|1|19', 'Ephésiens|4|26', 'Proverbes|15|1'],
    ),
    (
      'depression',
      'Dépression',
      'Lire des paroles de compassion et de consolation.',
      ['Psaumes|42|11', '2 Corinthiens|1|3', 'Lamentations|3|22'],
    ),
    (
      'paix',
      'Paix',
      'S’ancrer dans la paix que Dieu donne.',
      ['Jean|14|27', 'Philippiens|4|7', 'Esaïe|26|3'],
    ),
    (
      'patience',
      'Patience',
      'Grandir dans la persévérance et la patience.',
      ['Romains|12|12', 'Galates|5|22', 'Jacques|5|7'],
    ),
    (
      'jalousie',
      'Jalousie',
      'Cultiver la paix intérieure et se réjouir du bien d’autrui.',
      ['Proverbes|14|30', '1 Corinthiens|13|4', 'Galates|5|26'],
    ),
    (
      'tentation',
      'Tentation',
      'Chercher la force de résister et de choisir le bien.',
      ['1 Corinthiens|10|13', 'Jacques|1|12', 'Matthieu|26|41'],
    ),
    (
      'doute',
      'Doute',
      'Avancer avec ses questions et demander la sagesse.',
      ['Jacques|1|5', 'Marc|9|24', 'Jean|20|27'],
    ),
  ];
  static const categories = [
    ('all', 'Tout'),
    ('emotions', 'Émotions'),
    ('relations', 'Relations'),
    ('hope', 'Espérance'),
    ('faith', 'Foi'),
  ];
  static const themeIdsByCategory = <String, Set<String>>{
    'emotions': {'peur', 'stress', 'joie', 'anxiete', 'colere', 'depression'},
    'relations': {'amour', 'orgueil', 'patience', 'jalousie'},
    'hope': {'guerison', 'espoir', 'perte', 'paix'},
    'faith': {'tentation', 'doute'},
  };
  late Future<Map<String, dynamic>> bible;
  bool _didStartBibleLoad = false;
  final TextEditingController _searchController = TextEditingController();
  String selectedThemeId = 'amour';
  String _selectedCategoryId = 'all';
  String _searchQuery = '';
  Set<String> completed = {};

  @override
  void initState() {
    super.initState();
    _restoreProgress();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_didStartBibleLoad) return;
    _didStartBibleLoad = true;
    bible = _loadBible();
  }

  Future<Map<String, dynamic>> _loadBible() async => (jsonDecode(
    await DefaultAssetBundle.of(context).loadString('assets/bible.json'),
  ) as Map).cast<String, dynamic>();

  Future<void> _restoreProgress() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      final savedTheme = prefs.getString('egc_personalized_reading_theme');
      if (themes.any((theme) => theme.$1 == savedTheme)) {
        selectedThemeId = savedTheme!;
      }
      completed =
          (prefs.getStringList('egc_personalized_reading_progress') ?? [])
              .toSet();
    });
  }

  Future<void> _toggleVerse(String key) async {
    final next = {...completed};
    if (!next.add(key)) next.remove(key);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(
      'egc_personalized_reading_progress',
      next.toList(),
    );
    setState(() => completed = next);
  }

  Future<void> _selectTheme(String value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('egc_personalized_reading_theme', value);
    if (!mounted) return;
    setState(() => selectedThemeId = value);
  }

  List<(String, String, String, List<String>)> _filteredThemes() {
    final query = _normalizeText(_searchQuery.trim());
    return themes.where((theme) {
      final matchesQuery =
          query.isEmpty ||
          _normalizeText('${theme.$2} ${theme.$3}').contains(query);
      final matchesCategory =
          _selectedCategoryId == 'all' ||
          (themeIdsByCategory[_selectedCategoryId]?.contains(theme.$1) ??
              false);
      return matchesQuery && matchesCategory;
    }).toList();
  }

  String _normalizeText(String value) => value
      .toLowerCase()
      .replaceAll('é', 'e')
      .replaceAll('è', 'e')
      .replaceAll('ê', 'e')
      .replaceAll('ë', 'e')
      .replaceAll('à', 'a')
      .replaceAll('â', 'a')
      .replaceAll('î', 'i')
      .replaceAll('ï', 'i')
      .replaceAll('ô', 'o')
      .replaceAll('ù', 'u')
      .replaceAll('û', 'u')
      .replaceAll('ç', 'c');

  String _normalizeBook(String value) =>
      _normalizeText(value).replaceAll(' ', '');

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = themes.firstWhere((item) => item.$1 == selectedThemeId);
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Plan de lecture personnalisé')),
      body: FutureBuilder<Map<String, dynamic>>(
        future: bible,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return const Center(
              child: Text('Impossible de charger le texte biblique.'),
            );
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final books = (snapshot.data!['Testaments'] as List)
              .expand((testament) => testament['Books'] as List)
              .cast<Map<String, dynamic>>()
              .toList();
          final visibleThemes = _filteredThemes();
          final completedCount = theme.$4
              .where(
                (reference) => completed.contains('${theme.$1}:$reference'),
              )
              .length;
          final themeCardHeight =
              174 + (MediaQuery.textScalerOf(context).scale(14) - 14) * 4;
          return ListView(
            padding: const EdgeInsets.fromLTRB(18, 20, 18, 28),
            children: [
              Text(
                'Quelle parole vous accompagnera ?',
                style: Theme.of(context).textTheme.headlineSmall
                    ?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              Text(
                'Explorez un thème biblique et avancez passage après passage.',
                style: Theme.of(context).textTheme.bodyLarge
                    ?.copyWith(color: colors.onSurfaceVariant),
              ),
              const SizedBox(height: 20),
              TextField(
                key: const ValueKey('personalized-reading-search'),
                controller: _searchController,
                onChanged: (value) => setState(() => _searchQuery = value),
                textInputAction: TextInputAction.search,
                decoration: InputDecoration(
                  hintText: 'Rechercher un thème',
                  prefixIcon: const Icon(Icons.search_rounded),
                  suffixIcon: _searchQuery.isEmpty
                      ? null
                      : IconButton(
                          tooltip: 'Effacer la recherche',
                          onPressed: () {
                            _searchController.clear();
                            setState(() => _searchQuery = '');
                          },
                          icon: const Icon(Icons.close_rounded),
                        ),
                  filled: true,
                  fillColor: colors.surface,
                  contentPadding: const EdgeInsets.symmetric(vertical: 16),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(18),
                    borderSide: BorderSide(color: colors.outlineVariant),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(18),
                    borderSide: BorderSide(color: colors.outlineVariant),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final category in categories)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          key: ValueKey('personalized-category-${category.$1}'),
                          label: Text(category.$2),
                          selected: _selectedCategoryId == category.$1,
                          showCheckmark: false,
                          onSelected: (_) =>
                              setState(() => _selectedCategoryId = category.$1),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              _buildFeaturedTheme(theme, colors, completedCount),
              const SizedBox(height: 24),
              Text(
                'Thèmes à explorer',
                style: Theme.of(context).textTheme.titleLarge
                    ?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 4),
              Text(
                '${visibleThemes.length} thème${visibleThemes.length == 1 ? '' : 's'} disponible${visibleThemes.length == 1 ? '' : 's'}',
                style: Theme.of(context).textTheme.bodyMedium
                    ?.copyWith(color: colors.onSurfaceVariant),
              ),
              const SizedBox(height: 12),
              if (visibleThemes.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 20),
                  child: Text(
                    'Aucun thème ne correspond à votre recherche.',
                    style: Theme.of(context).textTheme.bodyLarge
                        ?.copyWith(color: colors.onSurfaceVariant),
                  ),
                )
              else
                SizedBox(
                  height: themeCardHeight,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: visibleThemes.length,
                    separatorBuilder: (context, index) =>
                        const SizedBox(width: 10),
                    itemBuilder: (context, index) =>
                        _buildThemeCard(visibleThemes[index], colors),
                  ),
                ),
              const SizedBox(height: 24),
              Text(
                'Passages à lire',
                style: Theme.of(context).textTheme.titleLarge
                    ?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 12),
              for (var i = 0; i < theme.$4.length; i++)
                _buildVerseCard(theme, i, books),
            ],
          );
        },
      ),
    );
  }

  Widget _buildFeaturedTheme(
    (String, String, String, List<String>) theme,
    ColorScheme colors,
    int completedCount,
  ) {
    final progress = completedCount / theme.$4.length;
    return Container(
      key: const ValueKey('personalized-featured-theme'),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: colors.primaryContainer,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'VOTRE PARCOURS',
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: colors.onPrimaryContainer,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      theme.$2,
                      key: const ValueKey('personalized-featured-theme-title'),
                      style: Theme.of(context).textTheme.headlineSmall
                          ?.copyWith(
                            color: colors.onPrimaryContainer,
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      theme.$3,
                      style: Theme.of(context).textTheme.bodyMedium
                          ?.copyWith(color: colors.onPrimaryContainer),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: colors.primary,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Icon(
                  Icons.auto_stories_rounded,
                  color: colors.onPrimary,
                  size: 28,
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Text(
            '$completedCount / ${theme.$4.length} passages lus',
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: colors.onPrimaryContainer,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 8,
              backgroundColor: colors.onPrimaryContainer.withValues(
                alpha: 0.18,
              ),
              valueColor: AlwaysStoppedAnimation<Color>(
                colors.onPrimaryContainer,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildThemeCard(
    (String, String, String, List<String>) theme,
    ColorScheme colors,
  ) {
    final isSelected = selectedThemeId == theme.$1;
    return SizedBox(
      width: 176,
      child: Card(
        clipBehavior: Clip.antiAlias,
        color: isSelected ? colors.secondaryContainer : colors.surface,
        child: InkWell(
          key: ValueKey('personalized-theme-${theme.$1}'),
          onTap: () => _selectTheme(theme.$1),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  isSelected
                      ? Icons.menu_book_rounded
                      : Icons.auto_stories_outlined,
                  color: isSelected
                      ? colors.onSecondaryContainer
                      : colors.primary,
                ),
                const SizedBox(height: 8),
                Text(
                  theme.$2,
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    color: isSelected
                        ? colors.onSecondaryContainer
                        : colors.onSurface,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                Expanded(
                  child: Text(
                    theme.$3,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: isSelected
                          ? colors.onSecondaryContainer
                          : colors.onSurfaceVariant,
                    ),
                  ),
                ),
                Text(
                  '${theme.$4.length} passages',
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                    color: isSelected
                        ? colors.onSecondaryContainer
                        : colors.onSurfaceVariant,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildVerseCard(
    (String, String, String, List<String>) theme,
    int index,
    List<Map<String, dynamic>> books,
  ) {
    final parts = theme.$4[index].split('|');
    final book = books
        .where(
          (item) =>
              _normalizeBook(item['Text']?.toString() ?? '') ==
              _normalizeBook(parts[0]),
        )
        .firstOrNull;
    final chapter = int.parse(parts[1]);
    final verseNumber = int.parse(parts[2]);
    final chapters = book?['Chapters'] as List?;
    final verses = chapters != null && chapter <= chapters.length
        ? chapters[chapter - 1]['Verses'] as List
        : const [];
    final text = verses.length >= verseNumber
        ? verses[verseNumber - 1]['Text']?.toString() ?? ''
        : '';
    final key = '${theme.$1}:${theme.$4[index]}';
    return Card(
      child: CheckboxListTile(
        key: ValueKey('personalized-verse-${theme.$1}-$index'),
        value: completed.contains(key),
        onChanged: (_) => _toggleVerse(key),
        title: Text(
          '${parts[0]} ${parts[1]}:${parts[2]}',
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        subtitle: Text(text.isEmpty ? 'Référence biblique' : text),
      ),
    );
  }
}
