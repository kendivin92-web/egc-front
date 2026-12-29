import 'dart:async';
import 'dart:convert';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

const String kParoleCoverImage =
    'assets/images/a-lecoute-de-la-parole-cover.jpg';
const String kParoleChannelUrl =
    'https://youtube.com/@marcsakala?si=BJeLO8MP7Vvuke8n';
final String _paroleSiteUrl = const String.fromEnvironment(
  'EGC_SITE_URL',
  defaultValue: 'https://egctest.trasenel.cg',
).replaceFirst(RegExp(r'/+$'), '');

const _paroleGold = Color(0xFFC9A24D);
const _paroleWhite = Color(0xFFFFFFFF);
const _paroleInk = Color(0xFF0D0D0D);
const _paroleSavedEpisodesKey = 'egc_parole_saved_episodes_v1';

class _ParolePalette {
  const _ParolePalette({
    required this.background,
    required this.surface,
    required this.softSurface,
    required this.border,
    required this.ink,
    required this.muted,
    required this.goldText,
    required this.selectedSurface,
    required this.liveBadgeBackground,
    required this.liveBadgeBorder,
    required this.liveBadgeText,
  });

  final Color background;
  final Color surface;
  final Color softSurface;
  final Color border;
  final Color ink;
  final Color muted;
  final Color goldText;
  final Color selectedSurface;
  final Color liveBadgeBackground;
  final Color liveBadgeBorder;
  final Color liveBadgeText;

  static const _light = _ParolePalette(
    background: Color(0xFFFFFFFF),
    surface: Color(0xFFFFFFFF),
    softSurface: Color(0xFFF7F7F7),
    border: Color(0xFFE5E5E5),
    ink: Color(0xFF0D0D0D),
    muted: Color(0xFF555555),
    goldText: Color(0xFF745510),
    selectedSurface: Color(0xFFFFFBF2),
    liveBadgeBackground: Color(0xFFF8E8E8),
    liveBadgeBorder: Color(0xFFE7B3B3),
    liveBadgeText: Color(0xFF8A2424),
  );

  static const _dark = _ParolePalette(
    background: Color(0xFF0A1624),
    surface: Color(0xFF132337),
    softSurface: Color(0xFF192A3D),
    border: Color(0xFF324256),
    ink: Color(0xFFF4F7FC),
    muted: Color(0xFFADB8C7),
    goldText: Color(0xFFE0BB67),
    selectedSurface: Color(0xFF26374A),
    liveBadgeBackground: Color(0xFF4A252A),
    liveBadgeBorder: Color(0xFF7F454D),
    liveBadgeText: Color(0xFFFFDADD),
  );

  static _ParolePalette of(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? _dark : _light;
}

class ParoleEpisode {
  const ParoleEpisode({
    required this.title,
    required this.publishedAt,
    required this.duration,
    required this.youtubeId,
  });

  final String title;
  final DateTime publishedAt;
  final String duration;
  final String youtubeId;

  Uri get youtubeUri =>
      Uri.https('www.youtube.com', '/watch', {'v': youtubeId});

  String get thumbnailUrl => 'https://i.ytimg.com/vi/$youtubeId/hqdefault.jpg';
}

final List<ParoleEpisode> kParoleEpisodes = List.unmodifiable(
  <ParoleEpisode>[
    ParoleEpisode(
      title:
          'À l’écoute de la Parole de Dieu : La sagesse est-elle importante ?',
      publishedAt: DateTime(2026, 10, 24),
      duration: '35m51s',
      youtubeId: 'rFLENY4o-4U',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole de Dieu : La sagesse de Christ plus grande que la sagesse charnelle.',
      publishedAt: DateTime(2026, 8, 8),
      duration: '35m24s',
      youtubeId: 'DaskQjWxh7w',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole : Temps de prière et de déclarations prophétiques.',
      publishedAt: DateTime(2026, 7, 21),
      duration: '33m14s',
      youtubeId: 'E2oW-P5PVNk',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole',
      publishedAt: DateTime(2026, 6, 30),
      duration: '54m08s',
      youtubeId: 'tjsnhOl9lsM',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole',
      publishedAt: DateTime(2026, 1, 31),
      duration: '34m53s',
      youtubeId: 'FHXiV_f0HAk',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole : Principes de conduite par l’Esprit III — La paix',
      publishedAt: DateTime(2025, 11, 21),
      duration: '32m18s',
      youtubeId: 'K0mT0x6YLjI',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole : L’instruction et la direction divine',
      publishedAt: DateTime(2025, 11, 7),
      duration: '33m38s',
      youtubeId: 'QKCGWmE9Epc',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole : Conduit par l’Esprit de vérité dans les choix et les décisions III',
      publishedAt: DateTime(2025, 11, 7),
      duration: '34m43s',
      youtubeId: 'vels_Y-p9ys',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole : Conduit par l’Esprit de vérité dans les choix et les décisions II',
      publishedAt: DateTime(2025, 11, 7),
      duration: '31m34s',
      youtubeId: 'vZAGVIgv7Gw',
    ),
    ParoleEpisode(
      title: 'À l’écoute de la Parole : Conduit par l’Esprit de vérité dans les choix et les décisions I',
      publishedAt: DateTime(2025, 10, 18),
      duration: '33m25s',
      youtubeId: 'ZhHnn7_D1p8',
    ),
  ]..sort((left, right) => right.publishedAt.compareTo(left.publishedAt)),
);

String _formatParoleDate(DateTime date) {
  const months = [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ];
  return '${date.day.toString().padLeft(2, '0')} '
      '${months[date.month - 1]} ${date.year}';
}

class EgcPillButton extends StatefulWidget {
  const EgcPillButton({
    required this.label,
    required this.onPressed,
    this.icon,
    this.primary = true,
    this.expand = false,
    super.key,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool primary;
  final bool expand;

  @override
  State<EgcPillButton> createState() => _EgcPillButtonState();
}

class _EgcPillButtonState extends State<EgcPillButton> {
  bool _isHighlighted = false;

  void _setHighlighted(bool value) {
    if (_isHighlighted == value || widget.onPressed == null) return;
    setState(() => _isHighlighted = value);
  }

  @override
  Widget build(BuildContext context) {
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final palette = _ParolePalette.of(context);
    final isHighlighted = _isHighlighted && widget.onPressed != null;
    final background = isHighlighted || !widget.primary
        ? palette.surface
        : _paroleGold;
    final foreground = isHighlighted || !widget.primary
        ? palette.ink
        : _paroleInk;
    final borderColor = isHighlighted
        ? _paroleGold
        : widget.primary
        ? _paroleGold
        : palette.border;
    final duration = reduceMotion
        ? Duration.zero
        : const Duration(milliseconds: 280);

    return AnimatedContainer(
      duration: duration,
      curve: Curves.easeOutCubic,
      width: widget.expand ? double.infinity : null,
      decoration: BoxDecoration(
        color: background,
        border: Border.all(color: borderColor),
        borderRadius: BorderRadius.circular(999),
        boxShadow: isHighlighted
            ? [
                BoxShadow(
                  color: _paroleGold.withValues(alpha: 0.18),
                  blurRadius: 10,
                  offset: const Offset(0, 3),
                ),
              ]
            : const [],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: widget.onPressed,
          onHighlightChanged: _setHighlighted,
          onHover: _setHighlighted,
          onFocusChange: _setHighlighted,
          canRequestFocus: widget.onPressed != null,
          borderRadius: BorderRadius.circular(999),
          splashColor: _paroleGold.withValues(alpha: 0.2),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              child: Row(
                mainAxisSize: widget.expand
                    ? MainAxisSize.max
                    : MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (widget.icon != null) ...[
                    Icon(widget.icon, size: 18, color: foreground),
                    const SizedBox(width: 8),
                  ],
                  Flexible(
                    child: Text(
                      widget.label,
                      textAlign: TextAlign.center,
                      softWrap: true,
                      style: const TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 0.2,
                      ).copyWith(color: foreground),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class ALecouteDetailScreen extends StatefulWidget {
  const ALecouteDetailScreen({
    this.coverImage = kParoleCoverImage,
    this.isLive = false,
    this.liveVideoId,
    super.key,
  });

  final String coverImage;
  final bool isLive;
  final String? liveVideoId;

  @override
  State<ALecouteDetailScreen> createState() => _ALecouteDetailScreenState();
}

class _ALecouteDetailScreenState extends State<ALecouteDetailScreen> {
  final ScrollController _scrollController = ScrollController();
  final GlobalKey _playerKey = GlobalKey();
  final GlobalKey<_ParoleYoutubePlayerState> _youtubePlayerKey =
      GlobalKey<_ParoleYoutubePlayerState>();
  int _selectedEpisodeIndex = 0;
  late int _selectedTabIndex = widget.isLive ? 1 : 0;
  bool _isPlaying = false;
  bool _isFullscreen = false;
  bool _isSaved = false;
  bool _useEpisodeCover = false;

  ParoleEpisode get _selectedEpisode => kParoleEpisodes[_selectedEpisodeIndex];

  String get _coverSource {
    if (widget.isLive && _selectedTabIndex == 1 && widget.liveVideoId != null) {
      return 'https://i.ytimg.com/vi/${widget.liveVideoId}/hqdefault.jpg';
    }
    return _useEpisodeCover ? _selectedEpisode.thumbnailUrl : widget.coverImage;
  }

  String? get _activeVideoId => widget.isLive && _selectedTabIndex == 1
      ? widget.liveVideoId
      : _selectedEpisode.youtubeId;

  @override
  void initState() {
    super.initState();
    unawaited(_loadSavedEpisode());
  }

  Future<void> _loadSavedEpisode() async {
    try {
      final preferences = await SharedPreferences.getInstance();
      final saved = preferences.getStringList(_paroleSavedEpisodesKey) ?? [];
      if (mounted) {
        setState(() => _isSaved = saved.contains(_selectedEpisode.youtubeId));
      }
    } on Exception catch (error, stackTrace) {
      debugPrint('Impossible de charger Ma liste : $error\n$stackTrace');
      if (mounted) _showMessage('Ma liste est momentanément indisponible.');
    }
  }

  Future<void> _toggleSaved() async {
    final wasSaved = _isSaved;
    setState(() => _isSaved = !wasSaved);
    try {
      final preferences = await SharedPreferences.getInstance();
      final saved = preferences.getStringList(_paroleSavedEpisodesKey) ?? [];
      if (_isSaved) {
        if (!saved.contains(_selectedEpisode.youtubeId)) {
          saved.add(_selectedEpisode.youtubeId);
        }
      } else {
        saved.remove(_selectedEpisode.youtubeId);
      }
      await preferences.setStringList(_paroleSavedEpisodesKey, saved);
      if (mounted) {
        _showMessage(_isSaved ? 'Ajouté à Ma liste.' : 'Retiré de Ma liste.');
      }
    } on Exception catch (error, stackTrace) {
      debugPrint('Impossible d’enregistrer Ma liste : $error\n$stackTrace');
      if (!mounted) return;
      setState(() => _isSaved = wasSaved);
      _showMessage('Impossible de mettre à jour Ma liste.');
    }
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _openExternal(Uri uri, String failureMessage) async {
    try {
      final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (opened || !mounted) return;
    } on Exception catch (error, stackTrace) {
      debugPrint('Impossible d’ouvrir YouTube : $error\n$stackTrace');
    }
    if (mounted) _showMessage(failureMessage);
  }

  Future<void> _openSelectedOnYouTube() => _openExternal(
    _selectedEpisode.youtubeUri,
    'Impossible d’ouvrir YouTube.',
  );

  Future<void> _openLiveOnYouTube() => _openExternal(
    Uri.parse('https://www.youtube.com/@marcsakala/live'),
    'Impossible d’ouvrir le direct YouTube.',
  );

  Future<void> _openChannel() => _openExternal(
    Uri.parse(kParoleChannelUrl),
    'Impossible d’ouvrir la chaîne.',
  );

  void _selectEpisode(int index) {
    setState(() {
      _selectedEpisodeIndex = index;
      _selectedTabIndex = 0;
      _isSaved = false;
      _isPlaying = true;
      _useEpisodeCover = true;
    });
    unawaited(_refreshSavedState());
    _scrollToPlayer();
  }

  Future<void> _refreshSavedState() async {
    try {
      final preferences = await SharedPreferences.getInstance();
      final saved = preferences.getStringList(_paroleSavedEpisodesKey) ?? [];
      if (mounted) {
        setState(() => _isSaved = saved.contains(_selectedEpisode.youtubeId));
      }
    } on Exception catch (error, stackTrace) {
      debugPrint('Impossible de mettre à jour Ma liste : $error\n$stackTrace');
      if (mounted) _showMessage('Ma liste est momentanément indisponible.');
    }
  }

  void _playSelectedEpisode() {
    setState(() {
      _selectedTabIndex = 0;
      _isPlaying = true;
      _useEpisodeCover = true;
    });
    _scrollToPlayer();
  }

  void _playLive() {
    setState(() {
      _selectedTabIndex = 1;
      _isPlaying = true;
    });
    _scrollToPlayer();
  }

  void _playAdjacentEpisode(int offset) {
    final nextIndex = _selectedEpisodeIndex + offset;
    if (nextIndex < 0 || nextIndex >= kParoleEpisodes.length) return;
    _selectEpisode(nextIndex);
  }

  void _scrollToPlayer() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final playerContext = _playerKey.currentContext;
      if (!mounted || playerContext == null) return;
      Scrollable.ensureVisible(
        playerContext,
        duration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 260),
        curve: Curves.easeOutCubic,
        alignment: 0.08,
      );
    });
  }

  Future<void> _enterFullscreen() async {
    if (_isFullscreen || _activeVideoId == null) return;
    try {
      await SystemChrome.setPreferredOrientations(const [
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
      await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
      if (mounted) setState(() => _isFullscreen = true);
    } on PlatformException catch (error, stackTrace) {
      debugPrint('Impossible d’activer le plein écran : $error\n$stackTrace');
      if (mounted) _showMessage('Impossible d’activer le plein écran.');
    }
  }

  Future<void> _restoreSystemUi() async {
    try {
      await SystemChrome.setPreferredOrientations(const [
        DeviceOrientation.portraitUp,
      ]);
      await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    } on PlatformException catch (error, stackTrace) {
      debugPrint('Impossible de restaurer l’affichage : $error\n$stackTrace');
    }
  }

  Future<void> _exitFullscreen() async {
    if (!_isFullscreen) return;
    setState(() => _isFullscreen = false);
    await _restoreSystemUi();
  }

  @override
  void dispose() {
    if (_isFullscreen) unawaited(_restoreSystemUi());
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final palette = _ParolePalette.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final systemStyle = SystemUiOverlayStyle.light.copyWith(
      statusBarColor: Colors.transparent,
      systemNavigationBarColor: _isFullscreen ? _paroleInk : palette.background,
      systemNavigationBarIconBrightness: isDark
          ? Brightness.light
          : Brightness.dark,
    );
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: systemStyle,
      child: PopScope<void>(
        canPop: !_isFullscreen,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop && _isFullscreen) unawaited(_exitFullscreen());
        },
        child: Scaffold(
          backgroundColor: _isFullscreen ? _paroleInk : palette.background,
          body: _isFullscreen ? _buildFullscreenPlayer() : _buildDetail(),
        ),
      ),
    );
  }

  Widget _buildFullscreenPlayer() {
    final videoId = _activeVideoId;
    return Stack(
      fit: StackFit.expand,
      children: [
        if (videoId != null)
          _ParoleYoutubePlayer(key: _youtubePlayerKey, videoId: videoId)
        else
          const Center(
            child: Text(
              'Le flux du direct n’est pas encore disponible.',
              style: TextStyle(color: _paroleWhite, fontFamily: 'Inter'),
            ),
          ),
        Positioned(
          top: MediaQuery.paddingOf(context).top + 8,
          right: 12,
          child: _OverlayIconButton(
            tooltip: 'Quitter le plein écran',
            icon: Icons.fullscreen_exit,
            onPressed: _exitFullscreen,
          ),
        ),
      ],
    );
  }

  Widget _buildDetail() => CustomScrollView(
    controller: _scrollController,
    physics: const BouncingScrollPhysics(),
    slivers: [
      _buildCoverSliver(),
      SliverToBoxAdapter(child: _buildFeaturedActions()),
      if (_isPlaying) SliverToBoxAdapter(child: _buildPlayerSection()),
      SliverToBoxAdapter(child: _buildTabs()),
      ...switch (_selectedTabIndex) {
        0 => [_buildEpisodesSliver()],
        1 => [_buildLiveSliver()],
        _ => [_buildAboutSliver()],
      },
      SliverToBoxAdapter(
        child: SizedBox(height: MediaQuery.paddingOf(context).bottom + 28),
      ),
    ],
  );

  Widget _buildCoverSliver() {
    final palette = _ParolePalette.of(context);
    final topInset = MediaQuery.paddingOf(context).top;
    final coverHeight = (MediaQuery.sizeOf(context).height * 0.61)
        .clamp(400.0, 620.0)
        .toDouble();
    final coverSource = _coverSource;
    return SliverAppBar(
      primary: false,
      pinned: false,
      floating: false,
      toolbarHeight: 0,
      collapsedHeight: 0,
      expandedHeight: coverHeight + topInset,
      backgroundColor: palette.background,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      flexibleSpace: FlexibleSpaceBar(
        collapseMode: CollapseMode.none,
        background: Stack(
          fit: StackFit.expand,
          children: [
            _ParoleImage(
              source: coverSource,
              fit: BoxFit.cover,
              alignment: Alignment.topCenter,
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Color(0x73000000),
                    Color(0x12000000),
                    palette.background.withValues(alpha: 0.88),
                    palette.background,
                  ],
                  stops: [0, 0.34, 0.73, 1],
                ),
              ),
            ),
            Positioned(
              top: topInset + 8,
              left: 14,
              right: 14,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _OverlayIconButton(
                    tooltip: 'Retour',
                    icon: Icons.arrow_back,
                    onPressed: () => Navigator.of(context).maybePop(),
                  ),
                  Row(
                    children: [
                      _OverlayIconButton(
                        tooltip: _isSaved
                            ? 'Retirer de Ma liste'
                            : 'Ajouter à Ma liste',
                        icon: _isSaved ? Icons.favorite : Icons.favorite_border,
                        onPressed: _toggleSaved,
                      ),
                      const SizedBox(width: 8),
                      _OverlayIconButton(
                        tooltip: 'Fermer',
                        icon: Icons.close,
                        onPressed: () => Navigator.of(context).maybePop(),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Positioned(
              left: 22,
              right: 22,
              bottom: 22,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'PROGRAMME SPÉCIAL · CHAQUE SAMEDI',
                    style: const TextStyle(
                      fontFamily: 'Inter',
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.7,
                    ).copyWith(color: palette.goldText),
                  ),
                  const SizedBox(height: 7),
                  Text(
                    widget.isLive && _selectedTabIndex == 1
                        ? 'À l’écoute de la Parole'
                        : _selectedEpisode.title,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontFamily: 'Plus Jakarta Sans',
                      fontSize: 24,
                      height: 1.12,
                      fontWeight: FontWeight.w700,
                    ).copyWith(color: palette.ink),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Pasteur Marc Sakala  ·  '
                    '${_formatParoleDate(_selectedEpisode.publishedAt)}  ·  '
                    '${_selectedEpisode.duration}',
                    style: const TextStyle(
                      fontFamily: 'Inter',
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ).copyWith(color: palette.muted),
                  ),
                  if (widget.isLive && _selectedTabIndex == 1) ...[
                    const SizedBox(height: 8),
                    const _LiveBadge(),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFeaturedActions() {
    final palette = _ParolePalette.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            widget.isLive
                ? 'Suivez le programme en direct ou retrouvez les derniers épisodes.'
                : 'Chaque samedi, retrouvez un temps d’enseignement et de partage de la Parole.',
            style: const TextStyle(
              fontFamily: 'Inter',
              fontSize: 14,
              height: 1.55,
              fontWeight: FontWeight.w400,
            ).copyWith(color: palette.muted),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              EgcPillButton(
                label: widget.isLive ? 'Regarder le direct' : 'Regarder',
                icon: Icons.play_arrow_rounded,
                onPressed: widget.isLive && _selectedTabIndex == 1
                    ? _playLive
                    : _playSelectedEpisode,
              ),
              EgcPillButton(
                label: _isSaved ? 'Dans Ma liste' : '+ Ma liste',
                icon: _isSaved ? Icons.check : Icons.add,
                primary: false,
                onPressed: _toggleSaved,
              ),
              EgcPillButton(
                label: 'Regarder sur YouTube ↗',
                primary: false,
                onPressed: widget.isLive && _selectedTabIndex == 1
                    ? _openLiveOnYouTube
                    : _openSelectedOnYouTube,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildPlayerSection() {
    final palette = _ParolePalette.of(context);
    final videoId = _activeVideoId;
    return Padding(
      key: _playerKey,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  widget.isLive && _selectedTabIndex == 1
                      ? 'En direct · samedi'
                      : _selectedEpisode.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: 17,
                    height: 1.25,
                    fontWeight: FontWeight.w700,
                  ).copyWith(color: palette.ink),
                ),
              ),
              IconButton(
                tooltip: 'Épisode précédent',
                onPressed: _selectedEpisodeIndex + 1 < kParoleEpisodes.length
                    ? () => _playAdjacentEpisode(1)
                    : null,
                icon: const Icon(Icons.skip_previous_rounded),
                color: palette.ink,
              ),
              IconButton(
                tooltip: 'Épisode suivant',
                onPressed: _selectedEpisodeIndex > 0
                    ? () => _playAdjacentEpisode(-1)
                    : null,
                icon: const Icon(Icons.skip_next_rounded),
                color: palette.ink,
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: videoId == null
                  ? _buildLiveUnavailable()
                  : _ParoleYoutubePlayer(
                      key: _youtubePlayerKey,
                      videoId: videoId,
                      onOpenYouTube: widget.isLive && _selectedTabIndex == 1
                          ? _openLiveOnYouTube
                          : _openSelectedOnYouTube,
                    ),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Text(
                  widget.isLive && _selectedTabIndex == 1
                      ? 'Diffusion du samedi'
                      : '${_formatParoleDate(_selectedEpisode.publishedAt)}'
                            '  ·  ${_selectedEpisode.duration}',
                  style: const TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    fontFeatures: [FontFeature.tabularFigures()],
                  ).copyWith(color: palette.muted),
                ),
              ),
              EgcPillButton(
                label: 'Plein écran',
                icon: Icons.fullscreen,
                primary: false,
                onPressed: videoId == null ? null : _enterFullscreen,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildLiveUnavailable() {
    final palette = _ParolePalette.of(context);
    return ColoredBox(
      color: palette.softSurface,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Le flux du direct n’est pas encore disponible dans l’application.',
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: 'Inter',
                  fontSize: 13,
                  height: 1.4,
                ).copyWith(color: palette.ink),
              ),
              const SizedBox(height: 10),
              EgcPillButton(
                label: 'Ouvrir le direct sur YouTube ↗',
                onPressed: _openLiveOnYouTube,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTabs() {
    final palette = _ParolePalette.of(context);
    const tabs = ['Épisodes', 'En direct (Samedi)', 'À propos / Détails'];
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 14, 12, 4),
      child: Row(
        children: [
          for (final entry in tabs.indexed)
            Expanded(
              child: Semantics(
                button: true,
                selected: _selectedTabIndex == entry.$1,
                label: entry.$2,
                child: InkWell(
                  onTap: () => setState(() => _selectedTabIndex = entry.$1),
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 50),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: _selectedTabIndex == entry.$1
                              ? _paroleGold
                              : palette.border,
                          width: _selectedTabIndex == entry.$1 ? 2.5 : 1,
                        ),
                      ),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: Text(
                        entry.$2,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: _selectedTabIndex == entry.$1
                              ? palette.ink
                              : palette.muted,
                          fontFamily: 'Inter',
                          fontSize: 11,
                          fontWeight: _selectedTabIndex == entry.$1
                              ? FontWeight.w600
                              : FontWeight.w500,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildEpisodesSliver() => SliverPadding(
    padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
    sliver: SliverList(
      delegate: SliverChildBuilderDelegate((context, index) {
        final episode = kParoleEpisodes[index];
        final isSelected =
            _isPlaying &&
            _selectedEpisode.youtubeId == episode.youtubeId &&
            !(_selectedTabIndex == 1 && widget.isLive);
        final reduceMotion = MediaQuery.disableAnimationsOf(context);
        final animationDuration = reduceMotion
            ? Duration.zero
            : Duration(milliseconds: 240 + index * 30);
        return TweenAnimationBuilder<double>(
          key: ValueKey('parole-episode-${episode.youtubeId}'),
          tween: Tween<double>(begin: reduceMotion ? 1 : 0, end: 1),
          duration: animationDuration,
          curve: Curves.easeOutCubic,
          builder: (context, progress, child) => Opacity(
            opacity: progress,
            child: Transform.translate(
              offset: Offset(0, 12 * (1 - progress)),
              child: child,
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: _EpisodeListTile(
              episode: episode,
              episodeNumber: index + 1,
              isSelected: isSelected,
              onPlay: () => _selectEpisode(index),
              onOpenYouTube: () => _openExternal(
                episode.youtubeUri,
                'Impossible d’ouvrir YouTube.',
              ),
            ),
          ),
        );
      }, childCount: kParoleEpisodes.length),
    ),
  );

  Widget _buildLiveSliver() {
    final palette = _ParolePalette.of(context);
    return SliverToBoxAdapter(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(18, 20, 18, 12),
        child: Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: palette.softSurface,
            border: Border.all(color: palette.border),
            borderRadius: BorderRadius.circular(18),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'En direct (Samedi)',
                      style: const TextStyle(
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ).copyWith(color: palette.ink),
                    ),
                  ),
                  if (widget.isLive) const _LiveBadge(),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                widget.isLive
                    ? 'Le programme est en direct. Rejoignez le Pasteur Marc Sakala.'
                    : 'Retrouvez ici la diffusion du programme spécial du samedi.',
                style: const TextStyle(
                  fontFamily: 'Inter',
                  fontSize: 14,
                  height: 1.5,
                ).copyWith(color: palette.muted),
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  EgcPillButton(
                    label: widget.isLive
                        ? 'Regarder le direct'
                        : 'Voir la chaîne officielle',
                    icon: Icons.play_arrow_rounded,
                    onPressed: widget.isLive && widget.liveVideoId != null
                        ? _playLive
                        : widget.isLive
                        ? _openLiveOnYouTube
                        : _openChannel,
                  ),
                  EgcPillButton(
                    label: 'Chaîne officielle ↗',
                    primary: false,
                    onPressed: _openChannel,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAboutSliver() {
    final palette = _ParolePalette.of(context);
    return SliverToBoxAdapter(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(18, 20, 18, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'À propos du programme',
              style: const TextStyle(
                fontFamily: 'Plus Jakarta Sans',
                fontSize: 20,
                fontWeight: FontWeight.w700,
              ).copyWith(color: palette.ink),
            ),
            const SizedBox(height: 10),
            Text(
              '« À l’écoute de la Parole » est un rendez-vous avec le Pasteur Marc '
              'Sakala pour approfondir les Écritures, prier et grandir dans la foi. '
              'Retrouvez les nouveaux enseignements chaque samedi.',
              style: const TextStyle(
                fontFamily: 'Inter',
                fontSize: 14,
                height: 1.65,
                fontWeight: FontWeight.w400,
              ).copyWith(color: palette.muted),
            ),
            const SizedBox(height: 20),
            EgcPillButton(
              label: 'Visiter la chaîne YouTube ↗',
              icon: Icons.open_in_new,
              onPressed: _openChannel,
            ),
          ],
        ),
      ),
    );
  }
}

class _EpisodeListTile extends StatelessWidget {
  const _EpisodeListTile({
    required this.episode,
    required this.episodeNumber,
    required this.isSelected,
    required this.onPlay,
    required this.onOpenYouTube,
  });

  final ParoleEpisode episode;
  final int episodeNumber;
  final bool isSelected;
  final VoidCallback onPlay;
  final VoidCallback onOpenYouTube;

  @override
  Widget build(BuildContext context) {
    final palette = _ParolePalette.of(context);
    return Material(
      color: isSelected ? palette.selectedSurface : palette.surface,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onPlay,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          constraints: const BoxConstraints(minHeight: 96),
          padding: const EdgeInsets.all(9),
          decoration: BoxDecoration(
            border: Border.all(
              color: isSelected ? _paroleGold : palette.border,
            ),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Row(
            children: [
              SizedBox(
                width: 112,
                child: AspectRatio(
                  aspectRatio: 16 / 9,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(9),
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        _ParoleImage(
                          source: episode.thumbnailUrl,
                          fit: BoxFit.cover,
                        ),
                        if (isSelected)
                          const Align(
                            alignment: Alignment.bottomLeft,
                            child: Padding(
                              padding: EdgeInsets.all(4),
                              child: _PlayingBadge(),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'ÉP. ${episodeNumber.toString().padLeft(2, '0')}',
                      style: const TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 0.6,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ).copyWith(color: palette.goldText),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      episode.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: 12,
                        height: 1.25,
                        fontWeight: FontWeight.w600,
                      ).copyWith(color: palette.ink),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      '${_formatParoleDate(episode.publishedAt)}  ·  ${episode.duration}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 10,
                        fontWeight: FontWeight.w400,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ).copyWith(color: palette.muted),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 2),
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    tooltip: 'Regarder ${episode.title}',
                    onPressed: onPlay,
                    icon: const Icon(Icons.play_circle_outline_rounded),
                    color: palette.goldText,
                    constraints: const BoxConstraints.tightFor(
                      width: 44,
                      height: 44,
                    ),
                    padding: EdgeInsets.zero,
                  ),
                  IconButton(
                    tooltip: 'Ouvrir sur YouTube',
                    onPressed: onOpenYouTube,
                    icon: const Icon(Icons.open_in_new, size: 18),
                    color: palette.muted,
                    constraints: const BoxConstraints.tightFor(
                      width: 44,
                      height: 44,
                    ),
                    padding: EdgeInsets.zero,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LiveBadge extends StatelessWidget {
  const _LiveBadge();

  @override
  Widget build(BuildContext context) {
    final palette = _ParolePalette.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: palette.liveBadgeBackground,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: palette.liveBadgeBorder),
      ),
      child: Text(
        'EN DIRECT · SAMEDI',
        style: TextStyle(
          color: palette.liveBadgeText,
          fontFamily: 'Inter',
          fontSize: 9,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.3,
        ),
      ),
    );
  }
}

class _PlayingBadge extends StatelessWidget {
  const _PlayingBadge();

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
    decoration: BoxDecoration(
      color: _paroleGold,
      borderRadius: BorderRadius.circular(4),
    ),
    child: const Text(
      'EN LECTURE',
      style: TextStyle(
        color: _paroleInk,
        fontFamily: 'Inter',
        fontSize: 8,
        fontWeight: FontWeight.w600,
      ),
    ),
  );
}

class _OverlayIconButton extends StatelessWidget {
  const _OverlayIconButton({
    required this.tooltip,
    required this.icon,
    required this.onPressed,
  });

  final String tooltip;
  final IconData icon;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.black.withValues(alpha: 0.4),
    shape: const CircleBorder(),
    child: IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      icon: Icon(icon, color: _paroleWhite, size: 21),
      constraints: const BoxConstraints.tightFor(width: 46, height: 46),
    ),
  );
}

class _ParoleImage extends StatelessWidget {
  const _ParoleImage({
    required this.source,
    this.fit = BoxFit.cover,
    this.alignment = Alignment.center,
  });

  final String source;
  final BoxFit fit;
  final Alignment alignment;

  @override
  Widget build(BuildContext context) {
    final palette = _ParolePalette.of(context);
    final isNetworkImage =
        source.startsWith('https://') || source.startsWith('http://');
    if (isNetworkImage) {
      return CachedNetworkImage(
        imageUrl: source,
        fit: fit,
        alignment: alignment,
        placeholder: (_, _) => ColoredBox(color: palette.softSurface),
        errorWidget: (_, _, _) => ColoredBox(color: palette.softSurface),
      );
    }
    return Image.asset(
      source,
      fit: fit,
      alignment: alignment,
      errorBuilder: (_, _, _) => ColoredBox(color: palette.softSurface),
    );
  }
}

class _ParoleYoutubePlayer extends StatefulWidget {
  const _ParoleYoutubePlayer({
    required this.videoId,
    this.onOpenYouTube,
    super.key,
  });

  final String videoId;
  final VoidCallback? onOpenYouTube;

  @override
  State<_ParoleYoutubePlayer> createState() => _ParoleYoutubePlayerState();
}

class _ParoleYoutubePlayerState extends State<_ParoleYoutubePlayer> {
  late final WebViewController _controller;
  Timer? _errorTimeout;
  bool _isLoading = true;
  bool _hasError = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(_paroleInk)
      ..addJavaScriptChannel(
        'ParoleYoutubeBridge',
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
            if (error.isForMainFrame == false || !mounted) return;
            _errorTimeout?.cancel();
            setState(() {
              _isLoading = false;
              _hasError = true;
            });
          },
        ),
      );
    unawaited(_loadVideo());
  }

  void _onYoutubePlayerMessage(JavaScriptMessage message) {
    if (!mounted ||
        (message.message != 'ready' && !message.message.startsWith('error:'))) {
      return;
    }
    _errorTimeout?.cancel();
    if (message.message.startsWith('error:')) {
      debugPrint('Erreur du lecteur YouTube : ${message.message}');
    }
    setState(() {
      _isLoading = false;
      _hasError = message.message != 'ready';
    });
  }

  Future<void> _loadVideo() async {
    _errorTimeout?.cancel();
    if (mounted) {
      setState(() {
        _isLoading = true;
        _hasError = false;
      });
    }
    _errorTimeout = Timer(const Duration(seconds: 25), () {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _hasError = true;
        });
      }
    });
    final safeVideoId = jsonEncode(widget.videoId).replaceAll('<', r'\u003C');
    final safeOrigin = jsonEncode(Uri.parse(_paroleSiteUrl).origin);
    final html =
        '''
<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
    <style>
      html, body, #player { width: 100%; height: 100%; margin: 0; padding: 0; background: #0d0d0d; overflow: hidden; }
    </style>
  </head>
  <body>
    <div id="player"></div>
    <script>
      function onYouTubeIframeAPIReady() {
        new YT.Player('player', {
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
              event.target.playVideo();
              ParoleYoutubeBridge.postMessage('ready');
            },
            onError: function(event) {
              ParoleYoutubeBridge.postMessage('error:' + event.data);
            }
          }
        });
      }
    </script>
    <script src="https://www.youtube.com/iframe_api"></script>
  </body>
</html>
''';
    try {
      await _controller.loadHtmlString(html, baseUrl: '$_paroleSiteUrl/');
    } on PlatformException catch (error, stackTrace) {
      debugPrint(
        'Impossible de charger la vidéo YouTube : $error\n$stackTrace',
      );
      _errorTimeout?.cancel();
      if (mounted) {
        setState(() {
          _isLoading = false;
          _hasError = true;
        });
      }
    }
  }

  @override
  void didUpdateWidget(covariant _ParoleYoutubePlayer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.videoId != widget.videoId) unawaited(_loadVideo());
  }

  @override
  void dispose() {
    _errorTimeout?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_hasError) {
      return ColoredBox(
        color: _paroleInk,
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text(
                  'La vidéo ne peut pas être chargée pour le moment.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: _paroleWhite,
                    fontFamily: 'Inter',
                    fontSize: 13,
                  ),
                ),
                if (widget.onOpenYouTube != null) ...[
                  const SizedBox(height: 12),
                  EgcPillButton(
                    label: 'Ouvrir sur YouTube ↗',
                    onPressed: widget.onOpenYouTube,
                  ),
                ],
              ],
            ),
          ),
        ),
      );
    }
    return Stack(
      fit: StackFit.expand,
      children: [
        WebViewWidget(controller: _controller),
        if (_isLoading)
          const IgnorePointer(
            child: Align(
              alignment: Alignment.center,
              child: CircularProgressIndicator(color: _paroleGold),
            ),
          ),
      ],
    );
  }
}
