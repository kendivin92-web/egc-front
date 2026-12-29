import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
  Maximize2,
  Minimize2,
  Play,
  Radio,
  Share2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { API_URL } from "../services/apiConfig.js";
import { fetchLiveStatus, LIVE_CACHE_KEY, readCachedLiveStatus } from "../services/liveStatus.js";
import egcLogo from "../assets/logoNew-transparent.png";
import churchImage from "../assets/egc-worship.jpg";
import NextLiveCountdown from "./NextLiveCountdown.jsx";
import "./DirectReplaysEditorial.css";
const VIDEOS_CACHE_KEY = "egc-live-videos";
const DEFAULT_CHANNEL_URL = "https://youtube.com/@egliseglorieuseduchrist";
const DEFAULT_LIVE_VIDEO_ID = import.meta.env.VITE_YOUTUBE_VIDEO_ID || "";
const REPLAY_FILTERS = [
  { id: "all", label: "Tous" },
  { id: "messages", label: "Cultes & messages" },
  { id: "specials", label: "Spéciaux & conférences" },
  { id: "worship", label: "Louange" },
];
const FALLBACK_VIDEOS = [
  { id: "-L5muQwfe28", title: "Prédication du 1er dimanche du mois", sundayOfMonth: 1 },
  { id: "5e6qmOq2spA", title: "Prédication du 2e dimanche du mois", sundayOfMonth: 2 },
  { id: "_SN_Nf5rjBg", title: "Prédication du 3e dimanche du mois", sundayOfMonth: 3 },
  { id: "MHBnX57oivs", title: "Prédication du 4e dimanche du mois", sundayOfMonth: 4 },
];
const SUNDAY_LABELS = ["1er dimanche du mois", "2e dimanche du mois", "3e dimanche du mois", "4e dimanche du mois"];

function getReplayCategory(video) {
  const metadata = `${video.category || ""} ${video.type || ""} ${video.title || ""}`.toLocaleLowerCase("fr");
  if (video.sundayOfMonth || /culte|prédication|message/.test(metadata)) return "messages";
  if (/louange|chant|adoration/.test(metadata)) return "worship";
  return "specials";
}

function readCache(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value ?? fallback;
  } catch (error) {
    console.error(`Unable to read ${key} cache:`, error);
    return fallback;
  }
}

export const Lives = ({ dark, announcements }) => {
  const isAndroidApp = Capacitor.getPlatform() === "android";
  const cachedLive = readCachedLiveStatus();
  const [live, setLive] = useState(
    cachedLive || (DEFAULT_LIVE_VIDEO_ID
      ? { actif: true, videoId: DEFAULT_LIVE_VIDEO_ID }
      : { actif: false, url: DEFAULT_CHANNEL_URL }),
  );
  const [videos, setVideos] = useState(() => {
    const cached = readCache(VIDEOS_CACHE_KEY, []);
    return Array.isArray(cached) && cached.length > 0 ? cached : FALLBACK_VIDEOS;
  });
  const displayedVideos = isAndroidApp
    ? videos.filter((video) => video.sundayOfMonth).slice(0, 4)
    : videos;
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedReplay, setSelectedReplay] = useState(false);
  const [activeTab, setActiveTab] = useState("live");
  const [expandedVideo, setExpandedVideo] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const [videosLoading, setVideosLoading] = useState(() => videos.length === 0);
  const [videosError, setVideosError] = useState("");
  const [liveLoading, setLiveLoading] = useState(true);
  const [liveStatusError, setLiveStatusError] = useState("");
  const [shareFeedback, setShareFeedback] = useState("");
  const livePlayerRef = useRef(null);
  const liveVideoId = live?.videoId || (live?.url
    ? (() => {
      try {
        return new URL(live.url).searchParams.get("v");
      } catch (error) {
        console.error("Invalid cached live URL:", error);
        return null;
      }
    })()
    : null);
  const liveIsActive = Boolean(live?.actif && liveVideoId);
  const displayedVideo = isAndroidApp && activeTab === "videos"
    ? selectedVideo || displayedVideos[0] || null
    : liveIsActive && !selectedReplay
    ? { id: liveVideoId, title: "Direct de l’église" }
    : selectedVideo || displayedVideos[0] || null;
  const showingLive = liveIsActive && !selectedReplay && (!isAndroidApp || activeTab !== "videos");
  const webDisplayedVideo = showingLive
    ? { id: liveVideoId, title: live?.title || "Direct de l’église" }
    : selectedReplay ? selectedVideo : null;
  const filteredVideos = displayedVideos.filter(
    (video) => activeFilter === "all" || getReplayCategory(video) === activeFilter,
  );

  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? ""
      : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(date);
  };
  const getSundayLabel = (video) =>
    SUNDAY_LABELS[(video.sundayOfMonth || 0) - 1] || "Culte du dimanche";
  const renderVideoCards = (videoList) => videoList.map((video) => {
    const active = (selectedVideo || displayedVideos[0])?.id === video.id;
    const videoLabel = video.sundayOfMonth ? getSundayLabel(video) : "Vidéo de l’église";
    return (
      <button
        key={video.id}
        type="button"
        className={`native-live-video-card${active ? " is-active" : ""}`}
        onClick={() => {
          setSelectedVideo(video);
          setActiveTab("videos");
        }}
        aria-pressed={active}
      >
        <img
          src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          className="native-live-video-thumbnail"
        />
        <span className="native-live-video-copy">
          <strong>{videoLabel}</strong>
          <span>{video.title}</span>
        </span>
        {formatDate(video.date) && (
          <span className="native-live-video-date">
            {formatDate(video.date)}
          </span>
        )}
        <Play className="native-live-video-play" size={18} aria-hidden="true" />
      </button>
    );
  });

  useEffect(() => {
    const controller = new AbortController();

    const loadLive = async () => {
      try {
        const data = await fetchLiveStatus(controller.signal);
        setLive(data);
        setLiveStatusError("");
        localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(data));
      } catch (error) {
        if (!controller.signal.aborted) {
          setLiveStatusError("Le statut du direct est momentanément indisponible.");
          console.error("Impossible de charger le statut du direct :", error);
        }
      } finally {
        if (!controller.signal.aborted) setLiveLoading(false);
      }
    };

    loadLive();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadVideos = async () => {
      try {
        const videosUrl = `${API_URL}/api/videos${isAndroidApp ? "" : "?scope=all"}`;
        const response = await fetch(videosUrl, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data)) {
          throw new Error(data?.message || "Réponse vidéo invalide.");
        }
        if (cancelled) return;
        setVideos(data);
        setSelectedVideo((current) => current || data[0] || null);
        localStorage.setItem(VIDEOS_CACHE_KEY, JSON.stringify(data));
        setVideosError(
          !isAndroidApp && response.headers.get("X-Video-Archive") === "recent-only"
            ? "L’archive complète nécessite une clé YouTube Data API configurée sur le serveur. Seules les vidéos récentes sont affichées."
            : "",
        );
      } catch (error) {
        console.error("Impossible de charger les vidéos YouTube :", error);
        if (!cancelled) {
          setVideosError(
            isAndroidApp
              ? "Connexion indisponible : les quatre dernières prédications sont affichées."
              : "Connexion indisponible : les dernières vidéos enregistrées sont affichées.",
          );
        }
      } finally {
        if (!cancelled) setVideosLoading(false);
      }
    };

    loadVideos();
    return () => {
      cancelled = true;
    };
  }, [isAndroidApp]);

  const shareCurrentVideo = async () => {
    const url = webDisplayedVideo
      ? `https://www.youtube.com/watch?v=${webDisplayedVideo.id}`
      : `${window.location.origin}${window.location.pathname}`;
    const shareData = {
      title: webDisplayedVideo?.title || "Direct EGC",
      text: showingLive
        ? "Suivez le direct de l’Église Glorieuse du Christ."
        : "Retrouvez les vidéos de l’Église Glorieuse du Christ.",
      url,
    };

    try {
      if (navigator.share) {
        try {
          await navigator.share(shareData);
          setShareFeedback("Le lien a été partagé.");
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(url);
      setShareFeedback("Lien copié dans le presse-papiers.");
    } catch (error) {
      console.error("Impossible de partager le lien vidéo :", error);
      setShareFeedback("Le partage n’est pas disponible sur cet appareil.");
    }
  };

  const selectReplay = (video) => {
    setSelectedVideo(video);
    setSelectedReplay(true);
    livePlayerRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  };

  const returnToDirect = () => {
    setSelectedReplay(false);
    setSelectedVideo(null);
    livePlayerRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <div
      className={isAndroidApp
        ? `native-live-page${dark ? " is-dark" : ""}`
        : `web-live-page web-live-page-editorial${dark ? " is-dark" : ""}`}
    >
      {isAndroidApp ? (
        <>
          <section className="native-live-hero">
            <img className="native-live-hero-image" src={churchImage} alt="" />
            <span className="native-live-hero-shade" aria-hidden="true" />
            <img className="native-live-hero-logo" src={egcLogo} alt="Église Glorieuse du Christ" />
            <div className="native-live-hero-copy">
              <span className="native-live-eyebrow">ÉGLISE GLORIEUSE DU CHRIST</span>
              <h1>Vivez les cultes en direct</h1>
              <p>Retrouvez les célébrations et les prédications de l’Église.</p>
              <span className={`native-live-status${liveIsActive ? " is-live" : ""}`} role="status">
                <span aria-hidden="true" />
                {liveLoading ? "Recherche du direct…" : liveIsActive ? "EN DIRECT" : "REDIFFUSIONS DISPONIBLES"}
              </span>
            </div>
          </section>

          <nav className="native-live-tabs" aria-label="Contenu vidéo">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "live"}
              className={activeTab === "live" ? "is-active" : ""}
              onClick={() => setActiveTab("live")}
            >
              <Radio size={16} aria-hidden="true" />
              Direct
              {liveIsActive && <span className="native-live-tab-indicator" aria-label="En cours" />}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "videos"}
              className={activeTab === "videos" ? "is-active" : ""}
              onClick={() => setActiveTab("videos")}
            >
              <Play size={16} aria-hidden="true" />
              Prédications
            </button>
          </nav>

          {displayedVideo && (
            <section className="native-live-featured">
              <div className="native-live-featured-heading">
                <span className="native-live-featured-icon" aria-hidden="true">
                  {activeTab === "live" && liveIsActive ? <Radio size={17} /> : <Play size={17} />}
                </span>
                <div>
                  <span>{activeTab === "live" && liveIsActive ? "DIFFUSION EN COURS" : activeTab === "videos" ? "À REVOIR" : "À LA UNE"}</span>
                  <h2>{displayedVideo.title}</h2>
                </div>
              </div>
              <div className={`native-live-player${expandedVideo ? " is-expanded" : ""}`}>
                <div className="native-live-video-frame">
                  <iframe
                    src={`https://www.youtube.com/embed/${displayedVideo.id}?playsinline=1&rel=0&origin=${encodeURIComponent(window.location.origin)}`}
                    title={displayedVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    referrerPolicy="unsafe-url"
                    loading="eager"
                    allowFullScreen
                    className="native-live-iframe"
                  />
                </div>
                <button
                  type="button"
                  className="native-live-expand"
                  onClick={() => setExpandedVideo((expanded) => !expanded)}
                  aria-label={expandedVideo ? "Réduire le lecteur vidéo" : "Agrandir le lecteur vidéo"}
                  aria-pressed={expandedVideo}
                >
                  {expandedVideo ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
                </button>
              </div>
            </section>
          )}

          {activeTab === "videos" && (
            <section className="native-live-library">
              <div className="native-live-library-heading">
                <div>
                  <h3>Les prédications des 4 dimanches du mois</h3>
                </div>
                <span>LES DERNIÈRES VIDÉOS</span>
              </div>
              {videosLoading ? (
                <p>Chargement des prédications…</p>
              ) : displayedVideos.length === 0 ? (
                <p>Aucune prédication récente n’a été trouvée.</p>
              ) : (
                <>
                  {videosError && <p role="alert" style={{ color: dark ? "#f0b4ad" : "#983e37" }}>{videosError}</p>}
                  <div className="native-live-video-grid">{renderVideoCards(displayedVideos)}</div>
                </>
              )}
            </section>
          )}
        </>
      ) : (
        <main className="live-editorial-page">
          <header className="live-editorial-hero" data-scroll-reveal>
            <img className="live-editorial-hero-image" src={churchImage} alt="" />
            <span className="live-editorial-hero-shade" aria-hidden="true" />
            <div className="live-editorial-hero-content">
              <span className="live-editorial-eyebrow">DIRECT & REDIFFUSIONS · EGC</span>
              <h1>Vivez les cultes en direct</h1>
              <p>Retrouvez les célébrations, les prédications et les temps forts de l’Église Glorieuse du Christ.</p>
              <a className="live-editorial-button live-editorial-button-gold" href="#live-player">
                Accéder au direct <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>
            <NextLiveCountdown announcements={announcements} isLive={liveIsActive} />
          </header>

          <section
            className="live-editorial-stage"
            id="live-player"
            ref={livePlayerRef}
            aria-labelledby="live-player-title"
            data-scroll-reveal
          >
            <div className="live-editorial-stage-inner">
              <div className="live-editorial-stage-heading">
                <span className={`live-editorial-status${showingLive ? " is-live" : ""}`} role="status">
                  <span aria-hidden="true" />
                  {showingLive
                    ? "EN DIRECT"
                    : liveLoading
                      ? "RECHERCHE DU DIRECT"
                      : selectedReplay
                        ? "REDIFFUSION"
                        : liveStatusError
                          ? "STATUT DU DIRECT INDISPONIBLE"
                          : "PROCHAIN DIRECT"}
                </span>
                <h2 id="live-player-title">
                  {webDisplayedVideo
                    ? webDisplayedVideo.title
                    : liveLoading
                      ? "Vérification de la diffusion"
                      : selectedReplay
                        ? "Rediffusion indisponible"
                        : "Le prochain direct"}
                </h2>
                <p>
                  {showingLive
                    ? "La célébration est en cours. Installez-vous et suivez le direct."
                    : selectedReplay
                      ? "Cette vidéo est chargée dans le lecteur principal."
                      : liveLoading
                        ? "Nous vérifions si une diffusion est en cours."
                        : liveStatusError || "Retrouvez-nous dimanche à 09 h, heure de Brazzaville."}
                </p>
              </div>

              <div className="live-editorial-stage-grid">
                <div className="live-editorial-player-frame">
                  {webDisplayedVideo ? (
                    <iframe
                      key={webDisplayedVideo.id}
                      src={`https://www.youtube.com/embed/${webDisplayedVideo.id}?playsinline=1&rel=0&origin=${encodeURIComponent(window.location.origin)}`}
                      title={webDisplayedVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      referrerPolicy="unsafe-url"
                      loading={showingLive ? "eager" : "lazy"}
                      allowFullScreen
                    />
                  ) : (
                    <div className="live-editorial-player-placeholder" role="status">
                      <span className="live-editorial-placeholder-icon">
                        {liveLoading ? <Radio size={25} aria-hidden="true" /> : <CalendarDays size={25} aria-hidden="true" />}
                      </span>
                      <strong>{liveLoading ? "Recherche du direct" : "Rendez-vous dimanche à 09 h"}</strong>
                      <p>
                        {liveLoading
                          ? "Le lecteur apparaîtra dès qu’une diffusion sera disponible."
                          : "Heure de Brazzaville · Retrouvez les rediffusions ci-dessous."}
                      </p>
                      {!liveLoading && (
                        <a className="live-editorial-text-link" href={live?.url || DEFAULT_CHANNEL_URL} target="_blank" rel="noreferrer">
                          Ouvrir la chaîne YouTube <ArrowRight size={15} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <aside className="live-editorial-info">
                  <span className="live-editorial-info-kicker">INFORMATIONS PRATIQUES</span>
                  <h3>{showingLive ? "Suivez le rassemblement" : "Retrouvez-nous en ligne"}</h3>
                  <div className="live-editorial-info-row">
                    <Clock3 size={18} aria-hidden="true" />
                    <span><strong>Chaque dimanche · 09 h</strong><small>Heure de Brazzaville</small></span>
                  </div>
                  <div className="live-editorial-info-row">
                    <MapPin size={18} aria-hidden="true" />
                    <span><strong>Église Glorieuse du Christ</strong><small>Diffusion en ligne · Congo</small></span>
                  </div>
                  <div className="live-editorial-actions">
                    <button className="live-editorial-button live-editorial-button-gold" type="button" onClick={shareCurrentVideo}>
                      <Share2 size={16} aria-hidden="true" />
                      {showingLive ? "Partager le direct" : selectedReplay ? "Partager cette rediffusion" : "Partager la page"}
                    </button>
                    <Link className="live-editorial-button live-editorial-button-outline" to="/prayer">
                      Demander la prière <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                    <Link className="live-editorial-visit-link" to="/visiteurs">
                      Planifier une visite
                    </Link>
                    {selectedReplay && (
                      <button className="live-editorial-return" type="button" onClick={returnToDirect}>
                        {liveIsActive ? "Reprendre le direct" : "Voir le prochain direct"}
                      </button>
                    )}
                  </div>
                  <p className="live-editorial-feedback" aria-live="polite">{shareFeedback}</p>
                </aside>
              </div>
            </div>
          </section>

          <section className="live-editorial-library" id="rediffusions" aria-labelledby="live-library-title">
            <div className="live-editorial-library-inner">
              <div className="live-editorial-library-heading" data-scroll-reveal>
                <div>
                  <span className="live-editorial-library-eyebrow">À REVOIR · EGC</span>
                  <h2 id="live-library-title">Rediffusions</h2>
                  <p>Revivez les cultes, les messages et les temps forts de l’Église.</p>
                </div>
                {selectedReplay && (
                  <button className="live-editorial-return" type="button" onClick={returnToDirect}>
                    {liveIsActive ? "Reprendre le direct" : "Voir le prochain direct"}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="live-editorial-filters" role="group" aria-label="Filtrer les rediffusions" data-scroll-reveal>
                {REPLAY_FILTERS.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    className={activeFilter === filter.id ? "is-active" : ""}
                    aria-pressed={activeFilter === filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>

              {videosError && <p className="live-editorial-error" role="status">{videosError}</p>}
              {videosLoading ? (
                <p className="live-editorial-empty">Chargement des rediffusions…</p>
              ) : filteredVideos.length === 0 ? (
                <p className="live-editorial-empty">Aucune vidéo dans cette catégorie pour le moment.</p>
              ) : (
                <div className="live-editorial-grid">
                  {filteredVideos.map((video) => {
                    const category = getReplayCategory(video);
                    const categoryLabel = REPLAY_FILTERS.find((filter) => filter.id === category)?.label || "Vidéo EGC";
                    const active = selectedReplay && selectedVideo?.id === video.id;
                    return (
                      <article className={`live-editorial-card${active ? " is-active" : ""}`} key={video.id} data-scroll-reveal>
                        <button
                          className="live-editorial-card-button"
                          type="button"
                          onClick={() => selectReplay(video)}
                          aria-pressed={active}
                        >
                          <span className="live-editorial-card-image">
                            <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" />
                            <span className="live-editorial-card-play"><Play size={19} fill="currentColor" aria-hidden="true" /></span>
                          </span>
                          <span className="live-editorial-card-copy">
                            <span className="live-editorial-card-meta">
                              <span>{categoryLabel}</span>
                              {formatDate(video.date) && <time dateTime={video.date}>{formatDate(video.date)}</time>}
                            </span>
                            <strong>{video.title}</strong>
                            <span className="live-editorial-card-source">Église Glorieuse du Christ</span>
                            <span className="live-editorial-card-action">
                              Regarder la rediffusion <ArrowRight size={16} aria-hidden="true" />
                            </span>
                          </span>
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </main>
      )}
    </div>
  );
};
export const Prayer = ({ dark }) => {
  return (
    <div
      style={{
        padding: "40px 20px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "60vh",
      }}
    >
      <div style={{ fontSize: 64, marginBottom: 16 }}>
        🙏
      </div>

      <h2
        style={{
          color: dark ? "#f0e6c8" : "#173b70",
          marginBottom: 8,
          fontSize: 22,
          fontWeight: 700,
        }}
      >
        Demande de priere
      </h2>

      <p
        style={{
          color: dark ? "#a1a1a6" : "#6e6e73",
          fontSize: 15,
          maxWidth: 450,
          lineHeight: 1.6,
          margin: 0,
        }}
      >
        Cette fonctionnalité est actuellement en cours de développement.
        Elle permettra bientôt de faire des demandes de priere.
      </p>

      <div
        style={{
          marginTop: 24,
          padding: "16px 24px",
          borderRadius: 12,
          background: dark ? "#2c2c2e" : "#f0f4fb",
          borderLeft: "4px solid #c9a84c",
          maxWidth: 450,
        }}
      >
        <p
          style={{
            margin: 0,
            color: dark ? "#e0d5b8" : "#2c3e6b",
            fontSize: 14,
            fontStyle: "italic",
          }}
        >
          🚧 Cette section sera disponible dans une prochaine mise à jour.
        </p>
      </div>
    </div>
  );
};