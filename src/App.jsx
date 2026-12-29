import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
} from "react";
import { Link, Navigate, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { filterUnexpiredAnnouncements } from "./services/announcements.js";
import "./HomeDonation.css";
import { Capacitor } from "@capacitor/core";
import { StatusBar } from '@capacitor/status-bar';
import "./nativeHomeEffects.css";
import "./WebHomeMotion.css";
import "./SecondaryEditorial.css";
import EgcFullScreenMenu from "./components/EgcFullScreenMenu.jsx";
import { WriteOnText } from "./components/WriteOnText.jsx";
const RAILWAY_ADMIN_ENABLED = import.meta.env.VITE_RAILWAY_ADMIN === "true";
const LocationMap = lazy(() => import("./components/LocationMap"));
const PersonalizedReadingPlan = lazy(() => import("./components/PersonalizedReadingPlan"));
const GiveScreen = lazy(() => import("./components/GiveScreen"));
const EventsPage = lazy(() => import("./components/EventsPage"));
const Inscription = lazy(() => import("./components/Formulaire"));
const MemberLogin = lazy(() => import("./components/MemberLogin"));
const Formations = lazy(() => import("./components/Formations"));
const Plandelecture = lazy(() => import("./components/Plandelecture"));
const Encouragement = lazy(() => import("./components/Encouragement"));
const Historique = lazy(() => import("./components/Historique"));
const Rappel = lazy(() => import("./components/Rappel"));
const Lives = lazy(() =>
  import("./components/Lives").then((module) => ({ default: module.Lives })),
);
const Prayer = lazy(() =>
  import("./components/Lives").then((module) => ({ default: module.Prayer })),
);
const LectureBible = lazy(() => import("./components/LectureBible"));
const About = lazy(() => import("./components/About"));
const DownloadAppPage = lazy(() => import("./components/DownloadAppPage.jsx"));
const Testimony = lazy(() => import("./components/Testimony"));
const PrayerRequest = lazy(() => import("./components/CommunityModules").then((module) => ({ default: module.PrayerRequest })));
const TestimonyLibrary = lazy(() => import("./components/CommunityModules").then((module) => ({ default: module.TestimonyLibrary })));
const ImpactGroups = lazy(() => import("./components/CommunityModules").then((module) => ({ default: module.ImpactGroups })));
const SearchPage = lazy(() => import("./components/CommunityModules").then((module) => ({ default: module.SearchPage })));
const VisitorJourney = lazy(() => import("./components/CommunityModules").then((module) => ({ default: module.VisitorJourney })));
const PlanVisit = lazy(() => import("./components/PlanVisit.jsx"));
const Invitation = lazy(() => import("./components/Invitation"));
const AdminDashboard = RAILWAY_ADMIN_ENABLED
  ? lazy(() => import("./components/AdminDashboard"))
  : null;
import logo from "./assets/logoNew-transparent.png";
import lightModeLogo from "./assets/egc-logo-light.png";
import staticLogo from "./assets/egc-logo-static.png";
import communityPoster from "./assets/egc-community-poster.jpg";
import donationBanner from "./assets/donation-section-banner.jpeg";
import joinServiceImage from "./assets/join-service.jpeg";
import churchAssemblyPhoto from "./assets/egc-assembly.jpg";
import planVisitPhoto from "./assets/egc-plan-visit.jpg";
import prayerRequestPhoto from "./assets/prayer-request.jpg";
import salvationPrayerPhoto from "./assets/home-prayer-service.jpg";
import testimonySectionPhoto from "./assets/testimony-healing.jpg";
import EgcHeroLogo from "./components/EgcHeroLogo";
import DirectCountdown from "./components/DirectCountdown.jsx";
import {
  Icon,
  ProfileScreen, BibleScreen,
} from "./components/carouselSlides";
import {
  FEATURES,
  NATIVE_HOME_ACTIONS,
  NAV_ITEMS,
  RAILWAY_ADMIN_FEATURE,
} from "./components/homeConfig";
import Footer from "./components/Footer";
import { API_URL as URL } from "./services/apiConfig";
import {
  fetchLiveStatus,
  LIVE_CACHE_KEY,
  readCachedLiveStatus,
} from "./services/liveStatus.js";
import {
  getOfflineData,
  getOfflinePreference,
  setOfflineData,
} from "./services/offlineStorage.js";
import {
  DAILY_BIBLE_READ_EVENT,
  getLocalDateKey,
  hasReadBibleToday as isBibleReadToday,
} from "./services/dailyBibleReading.js";
import {
  MONTHLY_APP_SHARE_UPDATED_EVENT,
  readMonthlyAppShareCount,
} from "./services/monthlyShareStats.js";
import {
  BIBLE_CHAPTER_PROGRESS_UPDATED_EVENT,
  readCompletedBibleChapterCount,
} from "./services/bibleChapterStats.js";
import { observeImageSkeletons } from "./services/imageSkeletons.js";
import { getSpeakerPortrait } from "./services/speakerPortraits.js";
import { useNetworkStatus } from "./services/useNetworkStatus.js";
import EditorialHomePage from "./components/EditorialHomePage.jsx";
import imageLocal from "./assets/1234.jpg";
import churchImage from "./assets/egc-worship.jpg";
import homeHeroImage from "./assets/egc-home-hero.jpg";
import churchLocationImage from "./assets/church-location.jpg";
import readingPlan from "./plan_lecture.json";

const MAX_CAROUSEL_SLIDES = 7;
const JOSHUA_1_8_TEXT = "Que ce livre de la loi ne s'éloigne point de ta bouche; médite-le jour et nuit, pour agir fidèlement selon tout ce qui y est écrit; car c'est alors que tu auras du succès dans tes entreprises, c'est alors que tu réussiras.";
const SITE_HERO_FEATURES = [
  "La Bible au quotidien",
  "Les cultes en direct",
  "Les annonces EGC",
  "Votre assemblée",
  "Invitez vos proches",
];
const HOME_QUICK_LINKS = [
  ["Culte du dimanche", "/events"],
  ["Prière", "/prayer"],
  ["Lire la Bible", "/bible"],
  ["Trouver une assemblée", "/localisation"],
  ["Faire un don", "/give"],
];
const PLATFORM_DEMOS = [
  {
    id: "bible",
    eyebrow: "LA PAROLE AU QUOTIDIEN",
    title: "Vous souhaitez lire la Bible chaque jour ?",
    description: "Ouvrez la Bible dans l’application et retrouvez la Parole où que vous soyez.",
    promoTitle: "La Bible à portée de main",
    promoDescription: "Lisez la Parole et retrouvez vos ressources bibliques dans l’application.",
    icon: "bible",
    image: homeHeroImage,
    actionLabel: "Lire la Bible",
    promoActionLabel: "Lire la Bible",
    path: "/bible",
  },
  {
    id: "announcements",
    eyebrow: "LA VIE DE L’ÉGLISE",
    title: "Vous voulez connaître les annonces de l’Église ?",
    description: "Ouvrez Événements pour consulter les cultes, programmes et rendez-vous de la semaine.",
    promoTitle: "Ne manquez rien de la vie de l’Église",
    promoDescription: "Consultez les cultes, programmes et prochains rendez-vous.",
    icon: "calendar",
    image: communityPoster,
    actionLabel: "Voir les événements",
    promoActionLabel: "Voir les événements",
    path: "/events",
  },
  {
    id: "live",
    eyebrow: "L’ÉGLISE EN DIRECT",
    title: "Vous avez manqué un culte ?",
    description: "Pas de panique : retrouvez sa rediffusion dans la partie Direct de l’application et suivez les cultes en cours.",
    promoTitle: "Vivez les cultes en direct",
    promoDescription: "Suivez le direct ou retrouvez les prédications en rediffusion.",
    icon: "media",
    image: churchImage,
    actionLabel: "Voir le direct et les rediffusions",
    promoActionLabel: "Regarder le direct",
    path: "/live",
  },
  {
    id: "locations",
    eyebrow: "NOS ASSEMBLÉES",
    title: "Vous cherchez une assemblée près de vous ?",
    description: "Consultez la carte pour trouver les différentes Églises Glorieuses du Christ.",
    promoTitle: "Une assemblée près de vous",
    promoDescription: "Repérez les Églises Glorieuses du Christ sur la carte.",
    icon: "location",
    image: churchLocationImage,
    actionLabel: "Trouver mon Église",
    promoActionLabel: "Trouver une assemblée",
    path: "/localisation",
  },
  {
    id: "invitation",
    eyebrow: "LE PARTAGE CONTINUE",
    title: "Vous voulez inviter vos membres ?",
    description: "Partagez l’application avec vos proches et votre communauté en quelques instants.",
    icon: "members",
    actionLabel: "Inviter mes proches",
    path: "/invitation",
  },
  {
    id: "contact",
    eyebrow: "RESTONS EN CONTACT",
    title: "Besoin de joindre l’Église ?",
    description: "Retrouvez son numéro et appelez directement l’Église Glorieuse du Christ depuis l’application.",
    icon: "phone",
    actionLabel: "Appeler l’Église",
    href: "tel:+242067527474",
  },
];
function loadMonthlyAppShareStats() {
  try {
    return { count: readMonthlyAppShareCount(), unavailable: false };
  } catch (error) {
    console.error("Impossible de lire les statistiques mensuelles de partage :", error);
    return { count: null, unavailable: true };
  }
}

function loadCompletedBibleChapterStats() {
  try {
    return { count: readCompletedBibleChapterCount(), unavailable: false };
  } catch (error) {
    console.error("Impossible de lire le nombre de chapitres bibliques lus :", error);
    return { count: null, unavailable: true };
  }
}

function useManualScrollState(rowId, onRowActivity, initialCardId) {
  const [selectedCardId, setSelectedCardId] = useState(initialCardId);
  const scrollTimeout = useRef(null);
  const hasReportedActivity = useRef(false);

  useEffect(() => () => {
    if (scrollTimeout.current !== null) window.clearTimeout(scrollTimeout.current);
  }, []);

  const handleScroll = useCallback((event) => {
    const scroller = event.currentTarget;
    if (!hasReportedActivity.current) {
      hasReportedActivity.current = true;
      onRowActivity(rowId, true);
    }
    if (scrollTimeout.current !== null) window.clearTimeout(scrollTimeout.current);
    scrollTimeout.current = window.setTimeout(() => {
      scrollTimeout.current = null;
      hasReportedActivity.current = false;
      const cards = scroller.querySelectorAll("[data-scroll-card]");
      const viewportCenter = scroller.getBoundingClientRect().left + scroller.clientWidth / 2;
      let closestCardId = null;
      let closestDistance = Number.POSITIVE_INFINITY;

      cards.forEach((card) => {
        const bounds = card.getBoundingClientRect();
        const distance = Math.abs(bounds.left + bounds.width / 2 - viewportCenter);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestCardId = card.dataset.scrollCard;
        }
      });

      setSelectedCardId((current) => current === closestCardId ? current : closestCardId);
    }, 180);
  }, [onRowActivity, rowId]);

  return [selectedCardId, handleScroll];
}

function NativeHomeQuickRow({ actions, rowIndex, navigate, activeRowId, onRowActivity }) {
  const rowId = `quick-${rowIndex}`;
  const [focusedCardId, handleScroll] = useManualScrollState(
    rowId,
    onRowActivity,
    actions[0]?.id ?? null,
  );
  const isDeemphasized = Boolean(activeRowId && activeRowId !== rowId);

  return (
    <div
      className={`native-home-quick-row native-home-quick-row-${rowIndex + 1}${isDeemphasized ? " is-deemphasized" : ""}`}
      data-home-row-id={rowId}
      role="group"
      aria-label={`Rubriques, rangée ${rowIndex + 1}`}
      onScroll={handleScroll}
    >
      <div className="native-home-quick-track">
        {actions.map((action) => (
          <button
            className={`native-home-quick-action${action.image ? " has-image" : ""}${activeRowId === rowId && focusedCardId === action.id ? " is-focused" : ""}`}
            key={action.id}
            data-scroll-card={action.id}
            type="button"
            onClick={() => navigate(action.path)}
          >
            {action.image && (
              <>
                <img
                  className="native-home-quick-image"
                  src={action.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <span className="native-home-quick-shade" aria-hidden="true" />
              </>
            )}
            <strong>{action.label}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

function NativeHomeInsightsRow({
  announcements,
  readingProgress,
  readingPlanDayCount,
  readingPlanProgress,
  readingPlanProgressLabel,
  monthlyShareStats,
  completedBibleChapterStats,
  navigate,
  onSelectAnnouncement,
  activeRowId,
  onRowActivity,
}) {
  const rowId = "insights";
  const featuredAnnouncements = announcements.slice(0, 2);
  const initialCardId = featuredAnnouncements.length
    ? `announcement-${featuredAnnouncements[0].id ?? 0}`
    : "empty-announcements";
  const [focusedCardId, handleScroll] = useManualScrollState(
    rowId,
    onRowActivity,
    initialCardId,
  );
  const isDeemphasized = Boolean(activeRowId && activeRowId !== rowId);

  return (
    <section
      className={`native-home-insights${isDeemphasized ? " is-deemphasized" : ""}`}
      data-home-row-id={rowId}
      aria-labelledby="native-home-insights-title"
    >
      <div className="native-home-section-heading">
        <h2 id="native-home-insights-title">Église et statistiques</h2>
        <button type="button" onClick={() => navigate("/events")}>Événements</button>
      </div>
      <div
        className="native-home-insights-row"
        role="region"
        aria-label="Annonces et statistiques, défilement horizontal"
        onScroll={handleScroll}
      >
        <div className="native-home-quick-track native-home-insights-track">
          {featuredAnnouncements.length > 0
            ? featuredAnnouncements.map((announcement, index) => {
              const speakerImage =
                getImageUrl(announcement.orateurImage) ||
                getSpeakerPortrait(announcement.orateur);
              const title =
                announcement.title || announcement.titre || "Événement de l’Église";

              return (
                <button
                  className={`native-home-insight-announcement${activeRowId === rowId && focusedCardId === `announcement-${announcement.id ?? index}` ? " is-focused" : ""}`}
                  key={announcement.id ?? `${title}-${index}`}
                  data-scroll-card={`announcement-${announcement.id ?? index}`}
                  type="button"
                  onClick={() => onSelectAnnouncement(announcement)}
                  aria-label={`Découvrir ${title}`}
                >
                  <img
                    className="native-home-insight-background"
                    src={getImageUrl(announcement.image) || churchImage}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = churchImage;
                    }}
                  />
                  <span className="native-home-insight-shade" aria-hidden="true" />
                  <span className="native-home-insight-copy">
                    <small>{announcement.type || "ANNONCE EGC"}</small>
                    <strong>{title}</strong>
                    <span>
                      {[
                        announcement.dateEvent || announcement.date || announcement.freq,
                        announcement.lieu,
                      ].filter(Boolean).join(" · ")}
                    </span>
                    {announcement.orateur && (
                      <span className="native-home-insight-speaker-name">
                        {announcement.orateur}
                      </span>
                    )}
                  </span>
                  {speakerImage && (
                    <img
                      className="native-home-insight-speaker"
                      src={speakerImage}
                      alt=""
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                </button>
              );
            })
            : (
              <button
                className={`native-home-insight-empty${activeRowId === rowId && focusedCardId === "empty-announcements" ? " is-focused" : ""}`}
                data-scroll-card="empty-announcements"
                type="button"
                onClick={() => navigate("/events")}
              >
                <strong>Aucune annonce disponible</strong>
                <span>Consultez les événements de l’Église.</span>
              </button>
            )}

          <button
            className={`native-home-insight-stat native-home-insight-reading${activeRowId === rowId && focusedCardId === "reading-stat" ? " is-focused" : ""}`}
            data-scroll-card="reading-stat"
            type="button"
            onClick={() => navigate("/PlanDeLecture")}
            aria-label={readingProgress.loaded
              ? `Plan de lecture, jour ${readingProgress.day} sur ${readingPlanDayCount}, ${readingPlanProgressLabel} parcourus`
              : "Chargement de la progression du plan de lecture"}
          >
            <span className="native-home-insight-kicker">
              <WriteOnText text="PLAN DE LECTURE" />
            </span>
            <strong>
              <WriteOnText
                text={readingProgress.loaded
                  ? `Jour ${readingProgress.day} / ${readingPlanDayCount}`
                  : "Chargement…"}
                delay={140}
              />
            </strong>
            <span
              className="native-home-insight-progress"
              role="progressbar"
              aria-label="Progression du plan de lecture"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={readingProgress.loaded ? Math.round(readingPlanProgress) : 0}
            >
              <span style={{ width: `${readingProgress.loaded ? readingPlanProgress : 0}%` }} />
            </span>
            <span className="native-home-insight-stat-caption">
              <WriteOnText
                text={readingProgress.loaded
                  ? `${readingPlanProgressLabel} parcourus`
                  : "Progression en cours de chargement"}
                delay={360}
              />
            </span>
          </button>

          <button
            className={`native-home-insight-stat native-home-insight-sharing${activeRowId === rowId && focusedCardId === "sharing-stat" ? " is-focused" : ""}`}
            data-scroll-card="sharing-stat"
            type="button"
            onClick={() => navigate("/invitation")}
            aria-label={monthlyShareStats.unavailable
              ? "Statistiques de partage indisponibles"
              : `${monthlyShareStats.count} partages confirmés ce mois-ci`}
          >
            <span className="native-home-insight-kicker">
              <WriteOnText text="PARTAGE DE L’APPLICATION" />
            </span>
            <strong className="native-home-insight-share-count">
              <WriteOnText
                text={monthlyShareStats.unavailable ? "—" : monthlyShareStats.count}
                delay={140}
              />
            </strong>
            <span className="native-home-insight-stat-caption">
              <WriteOnText
                text={monthlyShareStats.unavailable
                  ? "Statistiques indisponibles"
                  : "partages confirmés ce mois-ci"}
                delay={360}
              />
            </span>
          </button>

          <button
          className={`native-home-insight-stat native-home-insight-chapters${activeRowId === rowId && focusedCardId === "chapter-stat" ? " is-focused" : ""}`}
          data-scroll-card="chapter-stat"
          type="button"
          onClick={() => navigate("/bible")}
          aria-label={completedBibleChapterStats.unavailable
            ? "Statistiques de lecture biblique indisponibles"
            : `${completedBibleChapterStats.count} chapitres bibliques lus`}
          >
          <span className="native-home-insight-kicker">
            <WriteOnText text="LECTURE DE LA BIBLE" />
          </span>
          <strong className="native-home-insight-chapter-count">
            <WriteOnText
              text={completedBibleChapterStats.unavailable
                ? "—"
                : completedBibleChapterStats.count}
              delay={140}
            />
          </strong>
          <span className="native-home-insight-stat-caption">
            <WriteOnText
              text={completedBibleChapterStats.unavailable
                ? "Statistiques indisponibles"
                : "chapitres bibliques lus"}
              delay={360}
            />
          </span>
          </button>
        </div>
      </div>
    </section>
  );
}

function OnlineAdmin() {
  const { isOnline, isReady } = useNetworkStatus();

  if (!AdminDashboard) {
    return <Navigate to="/" replace />;
  }

  if (!isReady) {
    return <div className="screen-loading" role="status">Vérification de la connexion…</div>;
  }

  if (!isOnline) {
    return (
      <main role="status" style={{ padding: 32, textAlign: "center" }}>
        <h1>Administration indisponible hors connexion</h1>
        <p>Reconnectez-vous à Internet pour accéder à l’authentification et à l’espace administrateur.</p>
      </main>
    );
  }

  return <AdminDashboard />;
}

function AnnouncementDetails({ announcement, dark, onClose, onRegister }) {
  const title = announcement.titre || announcement.title || "Actualité de l’église";
  const image = getImageUrl(announcement.image);
  const detailCardStyle = {
    padding: 14,
    borderRadius: 12,
    background: dark ? "#263448" : "#f5f5f7",
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
        background: "rgba(0, 0, 0, 0.68)",
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-details-title"
        style={{
          width: "min(100%, 560px)",
          maxHeight: "90dvh",
          overflowY: "auto",
          borderRadius: 22,
          background: dark ? "#1b2636" : "#fff",
          color: dark ? "#f3f6fb" : "#173b70",
          boxShadow: "0 24px 70px rgba(0, 0, 0, 0.35)",
        }}
      >
        {image && (
          <img
            src={image}
            alt=""
            style={{
              display: "block",
              width: "100%",
              maxHeight: 320,
              objectFit: "cover",
            }}
          />
        )}
        <div style={{ padding: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
            <div>
              <span style={{ color: dark ? "#e5c978" : "#9b7b28", fontSize: 13, fontWeight: 700 }}>
                {announcement.type || "Actualité"}
              </span>
              <h2 id="announcement-details-title" style={{ margin: "8px 0 0", fontSize: 24 }}>
                {title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer les détails"
              style={{
                width: 40,
                height: 40,
                flex: "0 0 auto",
                border: 0,
                borderRadius: "50%",
                background: dark ? "#263448" : "#f0f2f5",
                color: "inherit",
                fontSize: 22,
                cursor: "pointer",
              }}
            >
              ×
            </button>
          </div>
          {announcement.contenu && (
            <p style={{ margin: "18px 0", lineHeight: 1.65, whiteSpace: "pre-wrap" }}>
              {announcement.contenu}
            </p>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
            {[
              ["Date", announcement.dateEvent || announcement.date],
              ["Heure / fréquence", announcement.heure || announcement.freq],
              ["Lieu", announcement.lieu],
            ].filter(([, value]) => value).map(([label, value]) => (
              <div key={label} style={detailCardStyle}>
                <span style={{ display: "block", marginBottom: 5, fontSize: 12, opacity: 0.7 }}>
                  {label}
                </span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          {announcement.type === "Formation" && (
            <button
              type="button"
              className="home-hero-content-action"
              onClick={() => onRegister(announcement)}
              style={{ marginTop: 18 }}
            >
              S’inscrire à cette formation
              <Icon name="chevronRight" size={17} color="#17233b" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

const EVENTS_LOCAL = [
  {
    id: 1,
    image: churchImage,
    titre: "Culte du dimanche",
    contenu: "ÉGLISE GLORIEUSE DU CHRIST",
    type: "Événement",
    lieu: "Église",
    heure: "09:00",
    cat: "Culte",
  },
  {
    id: 2,
    image: imageLocal,
    titre: "Ensemble dans la louange",
    contenu: "VIE DE L’ÉGLISE",
    type: "Événement",
    dateEvent: "Chaque dimanche",
    lieu: "Église",
    heure: "09:00",
    cat: "Culte",
  },
];
const getImageUrl = (image) => {
  if (!image) return "";

  // Image locale importée avec Vite/React
  // Exemple : /src/assets/1234.jpg
  // ou : /assets/1234-abc123.jpg
  if (image.includes("/assets/")) {
    return image;
  }

  // URL complète
  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  // Image venant du backend
  return `${URL}/${image.replace(/^\/+/, "")}`;
};

const cacheAnnouncementImages = (announcements) => {
  if (!Array.isArray(announcements) || !("serviceWorker" in navigator)) return;
  const imageUrls = announcements
    .map((announcement) => getImageUrl(announcement.image))
    .filter(Boolean);
  navigator.serviceWorker.ready
    .then((registration) => {
      registration.active?.postMessage({
        type: "CACHE_ANNOUNCEMENT_IMAGES",
        imageUrls,
      });
    })
    .catch((error) => {
      console.error("Impossible de préparer le cache hors ligne des images :", error);
    });
};

export default function EgliseFoiVictoire() {
  const { isOnline, isReady } = useNetworkStatus();
  const isNativeApp = Capacitor.isNativePlatform();
  const isRailwayWeb =
    RAILWAY_ADMIN_ENABLED &&
    !isNativeApp &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "railway.app" ||
      window.location.hostname.endsWith(".railway.app"));
  const isAdminWeb =
    isRailwayWeb ||
    (RAILWAY_ADMIN_ENABLED &&
      !isNativeApp &&
      window.location.hostname === "egctest.trasenel.cg");
  const homeFeatures = isRailwayWeb
    ? [...FEATURES, RAILWAY_ADMIN_FEATURE]
    : FEATURES;
  const [dark, setDark] = useState(() => {
    if (!isNativeApp) {
      const savedTheme = localStorage.getItem("egc-theme");
      if (savedTheme === "light") return false;
      if (savedTheme === "dark") return true;
    }
    return !isNativeApp || window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  const [hasReadBibleToday, setHasReadBibleToday] = useState(null);
  const [localHour, setLocalHour] = useState(() => new Date().getHours());
  const [localDayKey, setLocalDayKey] = useState(() => getLocalDateKey());
  const [webMenuOpen, setWebMenuOpen] = useState(false);
  const closeWebMenu = useCallback(() => setWebMenuOpen(false), []);
  const [webDropdownOpen, setWebDropdownOpen] = useState("");
  const [homeSearchTerm, setHomeSearchTerm] = useState("");
  const [siteHeroFeatureIndex, setSiteHeroFeatureIndex] = useState(0);
  const [heroAnnouncementIndex, setHeroAnnouncementIndex] = useState(0);
  const [heroAnnouncementCycleComplete, setHeroAnnouncementCycleComplete] = useState(false);
  const [carouselSlides, setCarouselSlides] = useState(() => {
    try {
      const cached = JSON.parse(localStorage.getItem("annonces") || "null");
      return filterUnexpiredAnnouncements(cached)
          .filter((announcement) => announcement.showInCarousel === true)
          .slice(0, MAX_CAROUSEL_SLIDES);
    } catch (error) {
      console.error("Impossible de lire les annonces en cache :", error);
      return [];
    }
  });
  const [homeAnnouncements, setHomeAnnouncements] = useState(() => {
    try {
      const cached = JSON.parse(localStorage.getItem("annonces") || "[]");
      return filterUnexpiredAnnouncements(cached);
    } catch (error) {
      console.error("Impossible de lire les annonces de l’accueil en cache :", error);
      return [];
    }
  });
  const [carouselMode, setCarouselMode] = useState("purpose");
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [slide, setSlide] = useState(0);
  const [nativeCarouselIndex, setNativeCarouselIndex] = useState(0);
  const [readingProgress, setReadingProgress] = useState({
    day: 1,
    morningRead: false,
    eveningRead: false,
    loaded: false,
  });
  const [monthlyShareStats, setMonthlyShareStats] = useState(loadMonthlyAppShareStats);
  const [completedBibleChapterStats, setCompletedBibleChapterStats] = useState(
    { count: 0, unavailable: false },
  );
  const [liveStatus, setLiveStatus] = useState(() => {
    const cachedStatus = readCachedLiveStatus();
    return cachedStatus || (
      import.meta.env.VITE_YOUTUBE_VIDEO_ID
        ? { actif: true, videoId: import.meta.env.VITE_YOUTUBE_VIDEO_ID }
        : null
    );
  });
  const [panelTransitionReady, setPanelTransitionReady] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const [showLiveScrollBack, setShowLiveScrollBack] = useState(false);
  const [activeFeature, setActiveFeature] = useState(null);
  const [activeHomeRowId, setActiveHomeRowId] = useState("quick-0");
  const lastScrollY = useRef(0);
  const scrollRef = useRef(null);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (isNativeApp) return undefined;
    return observeImageSkeletons();
  }, [isNativeApp]);

  const handleHomeRowActivity = useCallback((rowId, isActive) => {
    if (isActive) setActiveHomeRowId(rowId);
  }, []);

  useEffect(() => {
    if (!isNativeApp) return undefined;
    const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
    const updateTheme = (event) => setDark(event.matches);
    colorScheme.addEventListener("change", updateTheme);
    return () => {
      colorScheme.removeEventListener("change", updateTheme);
    };
  }, [isNativeApp]);

  const refreshDailyBibleReadStatus = useCallback(() => {
    if (!isNativeApp) return;
    try {
      setHasReadBibleToday(isBibleReadToday());
    } catch (error) {
      console.error("Impossible de lire l’état de lecture biblique du jour :", error);
      setHasReadBibleToday(null);
    }
  }, [isNativeApp]);

  useEffect(() => {
    if (!isNativeApp) return undefined;

    const refreshWhenForegrounded = () => {
      if (document.visibilityState === "visible") refreshDailyBibleReadStatus();
    };

    refreshDailyBibleReadStatus();
    window.addEventListener("focus", refreshWhenForegrounded);
    window.addEventListener(DAILY_BIBLE_READ_EVENT, refreshDailyBibleReadStatus);
    document.addEventListener("visibilitychange", refreshWhenForegrounded);
    return () => {
      window.removeEventListener("focus", refreshWhenForegrounded);
      window.removeEventListener(DAILY_BIBLE_READ_EVENT, refreshDailyBibleReadStatus);
      document.removeEventListener("visibilitychange", refreshWhenForegrounded);
    };
  }, [isNativeApp, localDayKey, refreshDailyBibleReadStatus]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setLocalHour(now.getHours());
      setLocalDayKey(getLocalDateKey(now));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const refreshMonthlyShareStats = () => {
      setMonthlyShareStats(loadMonthlyAppShareStats());
    };
    const refreshWhenForegrounded = () => {
      if (document.visibilityState === "visible") refreshMonthlyShareStats();
    };

    refreshMonthlyShareStats();
    window.addEventListener(MONTHLY_APP_SHARE_UPDATED_EVENT, refreshMonthlyShareStats);
    window.addEventListener("focus", refreshMonthlyShareStats);
    document.addEventListener("visibilitychange", refreshWhenForegrounded);
    return () => {
      window.removeEventListener(MONTHLY_APP_SHARE_UPDATED_EVENT, refreshMonthlyShareStats);
      window.removeEventListener("focus", refreshMonthlyShareStats);
      document.removeEventListener("visibilitychange", refreshWhenForegrounded);
    };
  }, [localDayKey]);

  useEffect(() => {
    if (!isNativeApp) return undefined;

    const refreshChapterStats = () => {
      setCompletedBibleChapterStats(loadCompletedBibleChapterStats());
    };
    const refreshWhenForegrounded = () => {
      if (document.visibilityState === "visible") refreshChapterStats();
    };

    refreshChapterStats();
    window.addEventListener(BIBLE_CHAPTER_PROGRESS_UPDATED_EVENT, refreshChapterStats);
    window.addEventListener("focus", refreshWhenForegrounded);
    document.addEventListener("visibilitychange", refreshWhenForegrounded);
    return () => {
      window.removeEventListener(BIBLE_CHAPTER_PROGRESS_UPDATED_EVENT, refreshChapterStats);
      window.removeEventListener("focus", refreshWhenForegrounded);
      document.removeEventListener("visibilitychange", refreshWhenForegrounded);
    };
  }, [isNativeApp]);

  // ── React Router ──────────────────────────────────────────────────────────
  const navigate = useNavigate();
  const location = useLocation();
  const isVideoStyleDesign = !isNativeApp;
  const [isDarkDesign, setIsDarkDesign] = useState(dark);
  const handleWebBack = () => {
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === "number" && historyIndex > 0) {
      navigate(-1);
    } else {
      navigate("/", { replace: true });
    }
  };

  const hideLayout =
    location.pathname === "/connexion" ||
    (location.pathname === "/admin" && isAdminWeb);
  const isEditorialSecondaryPage =
    !isNativeApp &&
    location.pathname !== "/" &&
    location.pathname !== "/admin";
  const webDesignClass =
    isVideoStyleDesign && location.pathname !== "/admin"
      ? ` app-video-design-preview${isDarkDesign ? " app-video-design-preview-dark" : ""}`
      : "";

  // Déduit l'onglet actif depuis l'URL  ( "/" → "home", "/bible" → "bible" … )
  const activeNav = location.pathname.replace("/", "") || "home";
  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!isEditorialSecondaryPage) return undefined;

    const fontStylesheet = document.createElement("link");
    fontStylesheet.rel = "stylesheet";
    fontStylesheet.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap";
    document.head.appendChild(fontStylesheet);

    return () => fontStylesheet.remove();
  }, [isEditorialSecondaryPage]);

  useLayoutEffect(() => {
    if (
      isNativeApp ||
      !isVideoStyleDesign ||
      location.pathname === "/admin" ||
      typeof IntersectionObserver === "undefined"
    ) {
      return undefined;
    }

    const root = scrollRef.current;
    if (!root) return undefined;

    const isHomeRoute = location.pathname === "/";
    const selector = isHomeRoute
      ? ".egc-site-dashboard > .egc-site-hero, .egc-site-dashboard > .egc-site-finder, .egc-site-dashboard > .egc-popular, .egc-site-dashboard > .egc-why, .egc-site-dashboard > .home-section, .egc-site-dashboard .egc-service-card"
      : "section, article, h1, h2, h3, p, img, [class*='card' i]";
    const observedTargets = new WeakSet();
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-scroll-reveal", "visible");
            if (isHomeRoute) revealObserver.unobserve(entry.target);
          } else if (!isHomeRoute && entry.target.getAttribute("data-scroll-reveal") !== "pending") {
            entry.target.setAttribute("data-scroll-reveal", "pending");
          }
        });
      },
      {
        root,
        rootMargin: "0px 0px -12% 0px",
        threshold: 0.04,
      },
    );

    const observeTarget = (element) => {
      if (
        !(element instanceof Element) ||
        !element.matches(selector) ||
        element.closest(
          '[role="dialog"], [aria-modal="true"], .give-intro-page, .native-give-page-intro, .lecture-bible-verse-sheet',
        ) ||
        element.getAttribute("data-scroll-reveal") === "visible" ||
        observedTargets.has(element)
      ) {
        return;
      }

      const isCardContainer =
        element.matches("[class*='card' i]") &&
        !element.matches("article, img, h1, h2, h3, p");
      if (
        isCardContainer &&
        element.parentElement?.closest("article, [class*='card' i]")
      ) {
        return;
      }

      observedTargets.add(element);
      const revealKind = element.matches("img")
        ? "image"
        : element.matches("h1, h2, h3, p")
          ? "text"
          : element.matches("article, [class*='card' i]")
            ? "card"
            : "block";
      const siblingIndex = Array.from(element.parentElement?.children || [])
        .filter((sibling) => sibling.matches(selector))
        .indexOf(element);
      const delayStep = revealKind === "text" ? 110 : revealKind === "image" ? 130 : 90;
      element.style.setProperty(
        "--scroll-reveal-delay",
        `${Math.max(0, Math.min(siblingIndex, 5)) * delayStep}ms`,
      );
      element.setAttribute("data-scroll-reveal-kind", revealKind);
      element.setAttribute("data-scroll-reveal", "pending");
      revealObserver.observe(element);
    };

    const observeTree = (node) => {
      if (!(node instanceof Element)) return;
      observeTarget(node);
      node.querySelectorAll(selector).forEach(observeTarget);
    };

    observeTree(root);
    const mutationObserver = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach(observeTree);
      });
    });
    mutationObserver.observe(root, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      revealObserver.disconnect();
    };
  }, [hideLayout, isNativeApp, isVideoStyleDesign, location.pathname]);

  useEffect(() => {
    if (!isEditorialSecondaryPage || !scrollRef.current) return;
    scrollRef.current.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [isEditorialSecondaryPage, location.pathname]);

// Activer le plein écran au démarrage
useEffect(() => {
  if (!Capacitor.isNativePlatform()) return;

  const configureStatusBar = async () => {
    try {
      // Permet à l'application web de s'étendre tout en haut sous la barre de statut
      await StatusBar.setOverlaysWebView({ overlay: true });
      // Optionnel : masque complètement la barre du haut
      await StatusBar.hide();
    } catch (error) {
      console.log("StatusBar non supportée sur le Web/navigateur", error);
    }
  };

  configureStatusBar();
}, []);

   // Les annonces synchronisées restent accessibles lorsque le réseau disparaît.
   useEffect(() => {
     let active = true;
     let controller;

     const chargerAnnonces = async () => {
       controller?.abort();
       const requestController = new AbortController();
       controller = requestController;
       try {
         const cached = await getOfflineData("cache:annonces");
         if (active && !requestController.signal.aborted && Array.isArray(cached)) {
           const availableCached = filterUnexpiredAnnouncements(cached);
           setHomeAnnouncements(availableCached);
           const cachedSlides = availableCached.filter(
             (announcement) => announcement.showInCarousel === true,
           ).slice(0, MAX_CAROUSEL_SLIDES);
           setCarouselSlides(cachedSlides);
           cacheAnnouncementImages(availableCached);
           if (availableCached.length !== cached.length) {
             await setOfflineData("cache:annonces", availableCached);
             localStorage.setItem("annonces", JSON.stringify(availableCached));
           }
         }

         if (!isOnline) {
           if (active && !Array.isArray(cached)) {
             await setOfflineData("cache:annonces", EVENTS_LOCAL);
           }
           return;
         }

         const res = await fetch(`${URL}/api/annonces`, {
           signal: requestController.signal,
           cache: "no-store",
         });
         if (!res.ok) throw new Error(`HTTP ${res.status}`);

         const data = await res.json();
         if (!Array.isArray(data)) {
           throw new Error("Format de réponse des annonces invalide.");
         }

         const slides = filterUnexpiredAnnouncements(data).map((announcement) => ({
           ...announcement,
           titre: announcement.titre ?? announcement.title,
           dateEvent: announcement.dateEvent ?? announcement.date ?? announcement.freq,
         }));
         if (!active || requestController.signal.aborted) return;
         setHomeAnnouncements(slides);
         const carouselAnnouncements = slides.filter(
           (announcement) => announcement.showInCarousel === true,
         ).slice(0, MAX_CAROUSEL_SLIDES);
         setCarouselSlides(carouselAnnouncements);
         await setOfflineData("cache:annonces", slides);
         localStorage.setItem("annonces", JSON.stringify(slides));
         cacheAnnouncementImages(slides);
       } catch (error) {
         if (!requestController.signal.aborted) {
           console.error("Impossible de charger ou mettre en cache les annonces :", error);
         }
       }
     };

     const refreshWhenForegrounded = () => {
       if (document.visibilityState === "visible") chargerAnnonces();
     };

     chargerAnnonces();
     window.addEventListener("focus", refreshWhenForegrounded);
     document.addEventListener("visibilitychange", refreshWhenForegrounded);
     return () => {
       active = false;
       controller?.abort();
       window.removeEventListener("focus", refreshWhenForegrounded);
       document.removeEventListener("visibilitychange", refreshWhenForegrounded);
     };
   }, [isOnline]);

  useEffect(() => {
    let active = true;
    let pruning = false;
    const pruneExpiredAnnouncements = async () => {
      if (!active || pruning) return;
      pruning = true;
      try {
        setHomeAnnouncements((current) => filterUnexpiredAnnouncements(current));
        setSelectedAnnouncement((current) => (
          current && filterUnexpiredAnnouncements([current]).length > 0
            ? current
            : null
        ));
        setCarouselSlides((current) => filterUnexpiredAnnouncements(current)
          .filter((announcement) => announcement.showInCarousel === true)
          .slice(0, MAX_CAROUSEL_SLIDES));

        const [cached, ...legacyCaches] = await Promise.all([
          getOfflineData("cache:annonces"),
          Promise.resolve(localStorage.getItem("annonces")),
          Promise.resolve(localStorage.getItem("evenements")),
        ]);
        if (!active) return;
        if (Array.isArray(cached)) {
          const available = filterUnexpiredAnnouncements(cached);
          if (available.length !== cached.length) {
            await setOfflineData("cache:annonces", available);
          }
        }
        for (const [index, key] of ["annonces", "evenements"].entries()) {
          const legacy = legacyCaches[index];
          if (legacy === null) continue;
          const parsed = JSON.parse(legacy);
          if (Array.isArray(parsed)) {
            const available = filterUnexpiredAnnouncements(parsed);
            if (available.length !== parsed.length) {
              localStorage.setItem(key, JSON.stringify(available));
            }
          }
        }
      } catch (error) {
        console.error("Impossible de purger les annonces expirées du cache :", error);
      } finally {
        pruning = false;
      }
    };
    const expiryTimer = window.setInterval(pruneExpiredAnnouncements, 15_000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") pruneExpiredAnnouncements();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(expiryTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!isNativeApp || location.pathname !== "/") return undefined;

    let active = true;
    const loadReadingProgress = async () => {
      let progression = null;
      try {
        progression = await getOfflinePreference("plan_lecture_progression");
      } catch (error) {
        console.error("Impossible de charger la progression hors ligne :", error);
      }

      if (typeof progression === "string") {
        try {
          progression = JSON.parse(progression);
        } catch (error) {
          console.error("La progression de lecture enregistrée est invalide :", error);
          progression = null;
        }
      }

      if (!progression) {
        try {
          const database = await import("./services/database.js");
          progression = await database.getProgression();
        } catch (error) {
          console.error("Impossible de charger la progression SQLite :", error);
        }
      }

      if (!progression) {
        try {
          const savedProgression = localStorage.getItem("plan_lecture_progression");
          progression = savedProgression ? JSON.parse(savedProgression) : null;
        } catch (error) {
          console.error("Impossible de lire la progression locale :", error);
        }
      }

      if (!active) return;
      setReadingProgress({
        day: Number(progression?.jourActuel ?? progression?.jour_actuel) || 1,
        morningRead: Boolean(progression?.matinLu ?? progression?.matin_lu),
        eveningRead: Boolean(progression?.soirLu ?? progression?.soir_lu),
        loaded: true,
      });
    };

    const refreshWhenForegrounded = () => {
      if (document.visibilityState === "visible") void loadReadingProgress();
    };

    void loadReadingProgress();
    window.addEventListener("focus", refreshWhenForegrounded);
    document.addEventListener("visibilitychange", refreshWhenForegrounded);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshWhenForegrounded);
      document.removeEventListener("visibilitychange", refreshWhenForegrounded);
    };
  }, [isNativeApp, location.pathname]);

  useEffect(() => {
    if (!isNativeApp || !isOnline || location.pathname !== "/") return undefined;

    let active = true;
    const controller = new AbortController();
    const loadLiveStatus = async () => {
      try {
        const status = await fetchLiveStatus(controller.signal);
        if (!active) return;
        setLiveStatus(status);
        try {
          localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(status));
        } catch (error) {
          console.error("Impossible d’enregistrer le statut du direct en cache :", error);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Impossible de charger le statut du direct sur l’accueil :", error);
        }
      }
    };
    const refreshWhenForegrounded = () => {
      if (document.visibilityState === "visible") void loadLiveStatus();
    };
    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadLiveStatus();
    }, 60_000);

    void loadLiveStatus();
    window.addEventListener("focus", refreshWhenForegrounded);
    document.addEventListener("visibilitychange", refreshWhenForegrounded);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshWhenForegrounded);
      document.removeEventListener("visibilitychange", refreshWhenForegrounded);
    };
  }, [isNativeApp, isOnline, location.pathname]);

  useEffect(() => {
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.platform = isNativeApp ? "native" : "web";
    if (!isNativeApp) localStorage.setItem("egc-theme", theme);
  }, [dark, isNativeApp]);

  // Palette
  const C = {
    bg: dark ? (isNativeApp ? "#101722" : "#081827") : (isNativeApp ? "#f5f5f7" : "#ffffff"),
    card: dark ? (isNativeApp ? "#1b2636" : "#102338") : "#ffffff",
    cardAlt: dark ? (isNativeApp ? "#263448" : "#172d44") : (isNativeApp ? "#f5f5f7" : "#ffffff"),
    primary: dark ? (isNativeApp ? "#244b78" : "#293fe8") : (isNativeApp ? "#173b70" : "#293fe8"),
    accent: dark ? "#e5c978" : (isNativeApp ? "#c9a84c" : "#293fe8"),
    accentTeal: dark ? "#7ccfc1" : (isNativeApp ? "#173b70" : "#293fe8"),
    text: dark ? (isNativeApp ? "#f3f6fb" : "#f5f2e9") : "#173b70",
    textSub: dark ? (isNativeApp ? "#c0cad8" : "#b4c1ce") : (isNativeApp ? "#6e6e73" : "#173b70"),
    border: dark ? (isNativeApp ? "#35445a" : "#29415a") : (isNativeApp ? "#d2d2d7" : "#293fe8"),
    navBg: dark ? (isNativeApp ? "#141f2e" : "#0a192a") : "#ffffff",
  };

  const visibleSlides = carouselSlides.slice(0, MAX_CAROUSEL_SLIDES);
  const isPurposeMode = carouselMode === "purpose";
  const carouselSlideCount = Math.max(
    isPurposeMode ? PLATFORM_DEMOS.length : visibleSlides.length,
    1,
  );
  const activeCarouselSlideIndex = slide % carouselSlideCount;
  const activePlatformDemo = isPurposeMode ? PLATFORM_DEMOS[activeCarouselSlideIndex] : null;
  const activeAnnouncement = isPurposeMode ? null : visibleSlides[activeCarouselSlideIndex];
  const activeAnnouncementSpeakerPortrait = activeAnnouncement?.orateurImage
    ? ""
    : getSpeakerPortrait(activeAnnouncement?.orateur);
  const activeAnnouncementSpeakerImage =
    getImageUrl(activeAnnouncement?.orateurImage) || activeAnnouncementSpeakerPortrait;
  const hasStartedReadingPlan =
    Number(readingProgress.day) > 1 || readingProgress.morningRead || readingProgress.eveningRead;
  const showBibleReminder = isNativeApp && localHour >= 7 && hasReadBibleToday === false;
  const nativeCarouselSlides = [
    { id: hasStartedReadingPlan ? "reading-progress" : "reading-welcome", type: "reading" },
    ...(showBibleReminder
      ? [
        { id: "daily-bible-reminder", type: "bible-reminder" },
        { id: "daily-bible-verse", type: "bible-verse" },
      ]
      : []),
    ...(isReady && !isOnline ? [{ id: "offline-notice", type: "offline" }] : []),
    ...(isOnline && liveStatus?.actif ? [{ id: "live-broadcast", type: "live" }] : []),
    ...visibleSlides.map((announcement, index) => ({
      id: `announcement-${announcement.id ?? index}`,
      type: "announcement",
      announcement,
    })),
  ];
  const offlineSlideIndex = nativeCarouselSlides.findIndex(({ type }) => type === "offline");
  useEffect(() => {
    if (!isNativeApp || location.pathname !== "/" || !isReady || isOnline || offlineSlideIndex < 0) return;
    setNativeCarouselIndex(offlineSlideIndex);
  }, [isNativeApp, isReady, isOnline, location.pathname, offlineSlideIndex]);

  const activeNativeCarouselIndex = nativeCarouselIndex % nativeCarouselSlides.length;
  const activeNativeCarouselSlide = nativeCarouselSlides[activeNativeCarouselIndex];
  useEffect(() => {
    if (!isNativeApp || location.pathname !== "/" || nativeCarouselSlides.length < 2) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setNativeCarouselIndex((index) => (index + 1) % nativeCarouselSlides.length);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [activeNativeCarouselIndex, isNativeApp, location.pathname, nativeCarouselSlides.length]);

  const activeNativeIsLive = activeNativeCarouselSlide.type === "live";
  const activeNativeIsOffline = activeNativeCarouselSlide.type === "offline";
  const activeNativeIsBibleReminder = activeNativeCarouselSlide.type === "bible-reminder";
  const activeNativeIsBibleVerse = activeNativeCarouselSlide.type === "bible-verse";
  const activeNativeAnnouncement =
    activeNativeCarouselSlide.type === "announcement"
      ? activeNativeCarouselSlide.announcement
      : null;
  const activeNativeSpeakerImage =
    getImageUrl(activeNativeAnnouncement?.orateurImage) ||
    getSpeakerPortrait(activeNativeAnnouncement?.orateur);
  const nativePlanDayCount = readingPlan.length;
  const nativePlanProgress = nativePlanDayCount
    ? Math.min(
        100,
        ((Math.min(Math.max(1, Number(readingProgress.day) || 1), readingPlan.length) - 1 +
          (Number(readingProgress.morningRead) + Number(readingProgress.eveningRead)) / 2) /
          readingPlan.length) *
          100,
      )
    : 0;
  const nativePlanProgressLabel = `${nativePlanProgress.toFixed(1).replace(".", ",")} %`;
  const nativeCarouselImage = activeNativeAnnouncement
    ? getImageUrl(activeNativeAnnouncement.image) || churchImage
    : homeHeroImage;
  const nativeCarouselLink = activeNativeAnnouncement
    ? "/events"
    : activeNativeIsLive
      ? "/live"
      : activeNativeIsBibleReminder || activeNativeIsBibleVerse
        ? "/LectureBible"
        : "/PlanDeLecture";
  const nativeAnnouncementTitle = activeNativeAnnouncement
    ? activeNativeAnnouncement.title ||
      activeNativeAnnouncement.titre ||
      "Événement EGC"
    : "";
  const nativeAnnouncementMeta = activeNativeAnnouncement
    ? [
      activeNativeAnnouncement.dateEvent ||
        activeNativeAnnouncement.date ||
        activeNativeAnnouncement.freq,
      activeNativeAnnouncement.lieu,
    ].filter(Boolean).join(" · ")
    : "";
  useEffect(() => {
    if (
      isNativeApp ||
      location.pathname !== "/" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setSiteHeroFeatureIndex((current) => (current + 1) % SITE_HERO_FEATURES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [isNativeApp, location.pathname]);

  useEffect(() => {
    if (
      isNativeApp ||
      location.pathname !== "/" ||
      visibleSlides.length === 0 ||
      heroAnnouncementCycleComplete
    ) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      if (heroAnnouncementIndex >= visibleSlides.length - 1) {
        setHeroAnnouncementCycleComplete(true);
      } else {
        setHeroAnnouncementIndex((current) => current + 1);
      }
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [
    heroAnnouncementCycleComplete,
    heroAnnouncementIndex,
    isNativeApp,
    location.pathname,
    visibleSlides.length,
  ]);

  useEffect(() => {
    setPanelTransitionReady(false);
    const frame = window.requestAnimationFrame(() => setPanelTransitionReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, [carouselMode, carouselSlides, slide]);

  // Auto-advance carousel

  useEffect(() => {
    if (isNativeApp || carouselSlideCount <= 1) return undefined;
    const t = setInterval(
      () => setSlide((current) => (current + 1) % carouselSlideCount),
      5000
    );
    return () => clearInterval(t);
  }, [carouselMode, carouselSlideCount, isNativeApp]);

  const updateActiveHomeRow = useCallback((scrollElement) => {
    if (!isNativeApp || location.pathname !== "/") return;
    const rows = scrollElement.querySelectorAll("[data-home-row-id]");
    if (rows.length === 0) return;
    if (scrollElement.scrollTop <= 1) {
      setActiveHomeRowId("quick-0");
      return;
    }

    const viewport = scrollElement.getBoundingClientRect();
    const viewportBottom = viewport.top + scrollElement.clientHeight;
    const viewportCenter = viewport.top + scrollElement.clientHeight / 2;
    let activeRowId = null;
    let greatestVisibility = -1;
    let closestCenterDistance = Number.POSITIVE_INFINITY;

    rows.forEach((row) => {
      const bounds = row.getBoundingClientRect();
      const visibleHeight = Math.max(
        0,
        Math.min(bounds.bottom, viewportBottom) - Math.max(bounds.top, viewport.top),
      );
      if (visibleHeight === 0) return;

      const visibility = visibleHeight / Math.max(bounds.height, 1);
      const centerDistance = Math.abs(bounds.top + bounds.height / 2 - viewportCenter);
      if (
        visibility > greatestVisibility + 0.02 ||
        (Math.abs(visibility - greatestVisibility) <= 0.02 &&
          centerDistance < closestCenterDistance)
      ) {
        activeRowId = row.dataset.homeRowId;
        greatestVisibility = visibility;
        closestCenterDistance = centerDistance;
      }
    });

    if (activeRowId) setActiveHomeRowId(activeRowId);
  }, [isNativeApp, location.pathname]);

  useEffect(() => {
    if (isNativeApp && location.pathname === "/" && scrollRef.current) {
      updateActiveHomeRow(scrollRef.current);
    }
  }, [isNativeApp, location.pathname, updateActiveHomeRow]);

  useEffect(() => {
    setShowLiveScrollBack(false);
  }, [location.pathname]);

  // Hide/show nav on scroll
  const handleScroll = useCallback((e) => {
    const scrollElement = e.currentTarget;
    const y = scrollElement.scrollTop;
    setShowLiveScrollBack(
      !isNativeApp &&
      location.pathname === "/live" &&
      window.matchMedia("(min-width: 1200px)").matches &&
      y > 48,
    );
    if (y > lastScrollY.current + 8) {
      setNavVisible(false);
    }
    else if (y < lastScrollY.current - 8) setNavVisible(true);
    lastScrollY.current = y;

    if (e.target === scrollElement) updateActiveHomeRow(scrollElement);
  }, [isNativeApp, location.pathname, updateActiveHomeRow]);

  // Touch swipe carousel
  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (
      Math.abs(diff) > 40 &&
      nativeCarouselSlides.length > 1
    )
      setNativeCarouselIndex((s) =>
        diff > 0
          ? (s + 1) % nativeCarouselSlides.length
          : (s - 1 + nativeCarouselSlides.length) % nativeCarouselSlides.length
      );
    touchStartX.current = null;
  };

  // Helper : navigate vers un onglet
  // "home" → "/"   |   les autres → "/<id>"
  const goTo = (id) => navigate(id === "home" ? "/" : `/${id}`);

  const renderThemeToggle = (className = "") => (
    <button
      type="button"
      className={`egc-site-theme-toggle${className ? ` ${className}` : ""}`}
      aria-label={dark ? "Passer au thème clair" : "Passer au thème sombre"}
      title={dark ? "Passer au thème clair" : "Passer au thème sombre"}
      onClick={() => setDark((current) => !current)}
    >
      <Icon name={dark ? "sun" : "moon"} size={18} color="currentColor" />
    </button>
  );

  const renderHome = () => (
    <div className="home-dashboard egc-site-dashboard">
      <header className="egc-site-masthead">
        <div className="egc-site-topbar">
          <span>Église Glorieuse du Christ · Brazzaville</span>
          <div>
            <a href="mailto:contact@egliseglorieuse.cd">contact@egliseglorieuse.cd</a>
            <a href="tel:+242067527474">+242 06 752 74 74</a>
          </div>
        </div>
        <div className="egc-site-navbar">
          <Link to="/" className="egc-site-brand" aria-label="EGC — accueil">
            <img src={dark ? logo : lightModeLogo} alt="" />
            <span>
              <strong>EGC</strong>
              <small>Église Glorieuse du Christ</small>
            </span>
          </Link>
          <nav className="egc-site-primary-nav" aria-label="Navigation principale">
            {[
              ["Accueil", "/"],
              ["L’Église", "/about"],
              ["Communauté", "/impact-groups"],
              ["Ressources", "/bible"],
              ["Actualités", "/events"],
              ["Direct", "/live"],
            ].map(([label, path]) => (
              <Link
                key={path}
                to={path}
                className={location.pathname === path ? "is-current" : ""}
                aria-current={location.pathname === path ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
            {renderThemeToggle()}
          </nav>
          <div className="egc-site-nav-actions">
            {renderThemeToggle("egc-site-theme-toggle-mobile")}
            <button type="button" className="egc-site-donate" onClick={() => navigate("/give")}>
              Faire un don
              <Icon name="chevronRight" size={15} color="currentColor" />
            </button>
            <button
              type="button"
              className={`egc-site-menu-toggle${webMenuOpen ? " is-open" : ""}`}
              aria-label={webMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={webMenuOpen}
              onClick={() => setWebMenuOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
        <EgcFullScreenMenu open={webMenuOpen} onClose={closeWebMenu} />
      </header>

      <section className="egc-site-hero" aria-label="Bienvenue à l’Église Glorieuse du Christ">
        <div className="egc-site-hero-content">
          <span>ÉGLISE GLORIEUSE DU CHRIST · BRAZZAVILLE</span>
          <h1>
            <span className="egc-site-hero-line egc-site-hero-line-first">Croître jusqu’à</span>
            <em className="egc-site-hero-line egc-site-hero-line-second">
              manifester Christ dans sa plénitude
            </em>
          </h1>
          <div className="egc-site-hero-focus">
            <span>À découvrir :</span>
            <strong
              key={SITE_HERO_FEATURES[siteHeroFeatureIndex]}
              className="egc-site-hero-rotating-copy"
              aria-live="off"
            >
              {SITE_HERO_FEATURES[siteHeroFeatureIndex]}
            </strong>
          </div>
          {!isNativeApp && <DirectCountdown announcements={homeAnnouncements} />}
          <p>
            Une famille de foi, de communion et de service. Retrouvez les cultes,
            les ressources bibliques et la vie de l’Église Glorieuse du Christ.
          </p>
          <div className="egc-site-hero-actions">
            <button type="button" onClick={() => navigate("/visiteurs")}>
              Planifier votre visite
              <Icon name="chevronRight" size={16} color="currentColor" />
            </button>
            <button type="button" onClick={() => navigate("/live")}>
              Suivre le direct
            </button>
          </div>
          <form
            className="egc-hero-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              navigate(`/search?q=${encodeURIComponent(homeSearchTerm.trim())}`);
            }}
          >
            <svg
              className="site-icon"
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#687386"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            <input
              type="search"
              aria-label="Rechercher dans les ressources EGC"
              placeholder="Rechercher une ressource…"
              value={homeSearchTerm}
              onChange={(event) => setHomeSearchTerm(event.target.value)}
            />
            <button type="submit">Rechercher</button>
          </form>
        </div>
        {!isNativeApp && location.pathname !== "/" && (
          <section className="egc-mobile-finder" aria-label="Explorer rapidement">
            <span>Explorer rapidement</span>
            <div className="egc-mobile-finder-tags">
              {HOME_QUICK_LINKS.map(([label, path]) => (
                <button key={label} type="button" onClick={() => navigate(path)}>
                  {label}
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="egc-site-hero-right is-resting">
          {isVideoStyleDesign ? (
            <div className="egc-video-hero-collage" aria-hidden="true">
              {PLATFORM_DEMOS.slice(0, 3).map((demo, index) => (
                <figure className={`egc-video-hero-card is-card-${index + 1}`} key={demo.id}>
                  <img src={demo.image} alt="" loading={index === 0 ? "eager" : "lazy"} />
                  <figcaption>
                    <span>{demo.eyebrow}</span>
                    <strong>{demo.promoTitle || demo.title}</strong>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <EgcHeroLogo dark={isVideoStyleDesign ? isDarkDesign : dark} />
          )}
        </div>
      </section>

      <section className="egc-site-finder" aria-label="Trouver une ressource de l’Église">
        <span className="egc-finder-trending">Explorer rapidement</span>
        <div className="egc-finder-tags">
          {HOME_QUICK_LINKS.map(([label, path]) => (
            <button key={label} type="button" onClick={() => navigate(path)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="egc-popular" aria-label="Services populaires">
        <div className="egc-site-heading">
          <div>
            <span>GRANDIR DANS LA FOI</span>
            <h2>Les services EGC à portée de main</h2>
          </div>
          <button type="button" onClick={() => navigate("/about")}>
            Découvrir l’Église <Icon name="chevronRight" size={16} color="#c9a84c" />
          </button>
        </div>
        <div className="egc-service-grid">
          {PLATFORM_DEMOS.slice(0, 3).map((demo, index) => {
            const ServiceLink = demo.href ? "a" : Link;
            const serviceLinkProps = demo.href ? { href: demo.href } : { to: demo.path };
            return (
              <ServiceLink
                key={demo.id}
                {...serviceLinkProps}
                className={`egc-service-card is-${index + 1}`}
                aria-label={`${demo.promoTitle || demo.title} — ${demo.promoActionLabel || demo.actionLabel}`}
              >
                {isVideoStyleDesign && (
                  <span className="egc-service-image" aria-hidden="true">
                    <img src={demo.image} alt="" loading="lazy" decoding="async" />
                  </span>
                )}
                <span className="egc-service-icon">
                  <Icon name={demo.icon} size={22} color="currentColor" />
                </span>
                <span className="egc-service-eyebrow">{demo.eyebrow}</span>
                <strong>{demo.promoTitle || demo.title}</strong>
                <span className="egc-service-description">
                  {demo.promoDescription || demo.description}
                </span>
                <span className="egc-service-action">
                  {demo.promoActionLabel || demo.actionLabel}
                  <Icon name="chevronRight" size={16} color="currentColor" />
                </span>
              </ServiceLink>
            );
          })}
        </div>
      </section>

      <section className="egc-why egc-site-about" aria-label="À propos de l’Église">
        <img
          className="egc-site-about-background"
          src={churchImage}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
        <div className="egc-site-about-gallery">
          <div className="egc-site-about-stat">
            <strong>{NATIVE_HOME_ACTIONS.length}</strong>
            <span>rubriques pour rester connecté à l’Église</span>
          </div>
        </div>
        <div className="egc-site-about-copy">
          <span>QUI SOMMES-NOUS ?</span>
          <h2>Une Église qui rassemble et fait grandir</h2>
          <p>
            L’Église Glorieuse du Christ vous accompagne dans votre marche avec Dieu,
            à travers la Parole, la prière et une communauté qui avance ensemble.
          </p>
          <div className="egc-site-about-values">
            {[
              ["Foi", "Grandir dans la Parole de Dieu"],
              ["Communion", "Avancer ensemble comme une famille"],
              ["Service", "Mettre ses dons au service des autres"],
            ].map(([title, description]) => (
              <article key={title}>
                <span aria-hidden="true">✓</span>
                <div>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </div>
              </article>
            ))}
          </div>
          <button type="button" onClick={() => navigate("/about")}>
            En savoir plus
            <Icon name="chevronRight" size={16} color="currentColor" />
          </button>
        </div>
      </section>

      {isNativeApp && (
        <section className="native-home" aria-label="Accueil EGC">
          <section
            className="native-home-hero"
            aria-label="Découvrir les fonctions EGC"
            aria-roledescription="carrousel"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <Link
              to={nativeCarouselLink}
              className="native-home-carousel-link"
            >
              <img
                key={activeNativeCarouselSlide.id}
                className="native-home-slide-image is-entering"
                src={nativeCarouselImage}
                alt=""
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = churchImage;
                }}
              />
              <span
                className={`native-home-slide-shade ${activeNativeIsOffline ? "is-offline" : activeNativeIsLive ? "is-live" : activeNativeIsBibleReminder ? "is-bible-reminder" : activeNativeIsBibleVerse ? "is-bible-verse" : activeNativeAnnouncement ? "is-announcement" : "is-reading"}`}
                aria-hidden="true"
              />
              {activeNativeSpeakerImage && (
                <img
                  className="native-home-speaker-portrait"
                  src={activeNativeSpeakerImage}
                  alt=""
                />
              )}
              <div
                key={`content-${activeNativeCarouselSlide.id}`}
                className={`native-home-slide-content${activeNativeAnnouncement ? " is-announcement" : ""}${activeNativeSpeakerImage ? " has-speaker-portrait" : ""}${activeNativeIsLive ? " is-live" : ""}${activeNativeIsOffline ? " is-offline" : ""}${activeNativeIsBibleReminder ? " is-bible-reminder" : ""}${activeNativeIsBibleVerse ? " is-bible-verse" : ""}${!activeNativeAnnouncement ? " is-full-copy" : ""}`}
                aria-live="polite"
              >
                {activeNativeIsBibleReminder ? (
                  <div className="native-home-bible-reminder-panel">
                    <span className="native-home-slide-kicker">
                      <WriteOnText text="RAPPEL DE LA PAROLE" />
                    </span>
                    <h2>
                      <WriteOnText text="Ne commence jamais ta journée sans Dieu" delay={120} />
                    </h2>
                    <p>
                      <WriteOnText text="Tu n’as pas encore ouvert ta Bible aujourd’hui." delay={620} />
                    </p>
                    <span className="native-home-reading-cta">
                      <WriteOnText text="Lire la Bible" delay={900} />
                      <Icon name="chevronRight" size={16} />
                    </span>
                  </div>
                ) : activeNativeIsBibleVerse ? (
                  <div className="native-home-bible-verse-panel">
                    <span className="native-home-slide-kicker">
                      <WriteOnText text="JOSUÉ 1:8" />
                    </span>
                    <blockquote>
                      <WriteOnText text={JOSHUA_1_8_TEXT} delay={160} />
                    </blockquote>
                    <span className="native-home-reading-cta">
                      <WriteOnText text="Lire ce passage" delay={1900} />
                      <Icon name="chevronRight" size={16} />
                    </span>
                  </div>
                ) : activeNativeIsLive ? (
                  <div className="native-home-live-panel">
                    <span className="native-home-live-label">
                      <span className="native-home-live-dot" aria-hidden="true" />
                      <WriteOnText text="DIRECT EN COURS" delay={160} />
                    </span>
                    <h2>
                      <WriteOnText text="Rejoignez le direct de l’Église" delay={160} />
                    </h2>
                    <p>
                      <WriteOnText
                        text="Le culte est en cours. Retrouvez-nous en ligne maintenant."
                        delay={660}
                      />
                    </p>
                    <span className="native-home-reading-cta">
                      <WriteOnText text="Regarder le direct" delay={1500} />
                      <Icon name="chevronRight" size={16} />
                    </span>
                  </div>
                ) : activeNativeIsOffline ? (
                  <div className="native-home-offline-panel">
                    <span className="native-home-slide-kicker">
                      <WriteOnText text="CONNEXION INTERROMPUE" />
                    </span>
                    <h2 aria-label="Vous êtes hors ligne">
                      <WriteOnText text="Vous êtes hors ligne" delay={120} />
                    </h2>
                    <p aria-label="Les lectures et les contenus restent toujours disponibles.">
                      <WriteOnText
                        text="Les lectures et les contenus restent toujours disponibles."
                        delay={620}
                      />
                    </p>
                    <span className="native-home-offline-cta">
                      <WriteOnText text="Continuez votre lecture sereinement" delay={1300} />
                    </span>
                    <span className="native-home-offline-plane-track" aria-hidden="true">
                      <svg className="native-home-offline-plane" viewBox="0 0 64 64">
                        <defs>
                          <linearGradient id="offline-plane-gradient" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0" stopColor="#ffffff" />
                            <stop offset="1" stopColor="#a9d8ff" />
                          </linearGradient>
                        </defs>
                        <path
                          d="m31 5 5 2 4 20 17 10v5L40 38l-1 14 5 4v3l-9-3-9 3v-3l5-4-1-14-17 4v-5l17-10 4-20Z"
                          transform="translate(2 2)"
                          fill="rgba(5, 25, 72, 0.42)"
                        />
                        <path
                          d="m31 5 5 2 4 20 17 10v5L40 38l-1 14 5 4v3l-9-3-9 3v-3l5-4-1-14-17 4v-5l17-10 4-20Z"
                          fill="url(#offline-plane-gradient)"
                        />
                      </svg>
                    </span>
                  </div>
                ) : activeNativeAnnouncement ? (
                  <>
                    <span className="native-home-slide-kicker">
                      <WriteOnText text="ACTUALITÉ DE L’ÉGLISE" />
                    </span>
                    <h2>
                      <WriteOnText text={nativeAnnouncementTitle} delay={120} />
                    </h2>
                    <p className="native-home-slide-meta">
                      <WriteOnText text={nativeAnnouncementMeta} delay={500} />
                    </p>
                    <div className="native-home-announcement-footer">
                      {activeNativeAnnouncement.orateur && (
                        <span className="native-home-slide-speaker">
                          {!activeNativeSpeakerImage && (
                            <span className="native-home-slide-speaker-initial" aria-hidden="true">
                              {activeNativeAnnouncement.orateur.trim().charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span>
                            <small><WriteOnText text="ORATEUR" delay={650} /></small>
                            <strong>
                              <WriteOnText text={activeNativeAnnouncement.orateur} delay={700} />
                            </strong>
                          </span>
                        </span>
                      )}
                      <span className="native-home-slide-category">
                        <WriteOnText text={activeNativeAnnouncement.type || "Annonce"} delay={850} />
                      </span>
                    </div>
                  </>
                ) : hasStartedReadingPlan ? (
                  <>
                    <span className="native-home-slide-kicker">
                      <WriteOnText text="VOTRE PARCOURS BIBLIQUE" />
                    </span>
                    <div className="native-home-reading-heading">
                      <h2>
                        <WriteOnText text="Votre progression du plan de lecture" delay={120} />
                      </h2>
                    </div>
                    <p className="native-home-reading-summary">
                      <WriteOnText
                        text="Continuez votre parcours dans la Parole de Dieu."
                        delay={620}
                      />
                    </p>
                    <div className="native-home-reading-progress-summary">
                      <span>
                        <WriteOnText text="Progression accomplie" delay={850} />
                      </span>
                      <strong className="native-home-progress-value">
                        <WriteOnText text={nativePlanProgressLabel} delay={1050} />
                      </strong>
                    </div>
                    <div
                      className="native-home-reading-progress"
                      role="progressbar"
                      aria-label="Progression du plan de lecture"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={readingProgress.loaded ? Math.round(nativePlanProgress) : 0}
                    >
                      <span
                        style={{
                          width: `${readingProgress.loaded ? nativePlanProgress : 0}%`,
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="native-home-welcome">
                    <span className="native-home-slide-kicker">
                      <WriteOnText text="HEUREUX DE VOUS ACCUEILLIR" />
                    </span>
                    <h2 className="native-home-welcome-title">
                      <WriteOnText
                        text={"Bonjour et bienvenue à\nl’Église Glorieuse du Christ"}
                        delay={80}
                      />
                    </h2>
                    <p className="native-home-welcome-copy">
                      <WriteOnText
                        text="Vous pouvez accéder au plan de lecture de l’Église en cliquant juste ici."
                        delay={1050}
                      />
                    </p>
                    <span className="native-home-reading-cta">
                      <WriteOnText text="Ouvrir le plan de lecture" delay={2100} />
                      <Icon name="chevronRight" size={16} />
                    </span>
                  </div>
                )}
              </div>
              <img className="native-home-logo" src={logo} alt="" />
            </Link>
            <div className="native-home-carousel-dots" aria-label="Choisir une diapositive">
              {nativeCarouselSlides.map((nativeSlide, index) => (
                <button
                  key={nativeSlide.id}
                  type="button"
                  aria-label={
                    nativeSlide.type === "announcement"
                      ? `Afficher l’annonce ${index + 1}`
                      : nativeSlide.type === "live"
                        ? "Afficher le direct en cours"
                        : nativeSlide.type === "offline"
                          ? "Afficher le message hors ligne"
                          : nativeSlide.type === "bible-reminder"
                            ? "Afficher le rappel de lecture biblique"
                            : nativeSlide.type === "bible-verse"
                              ? "Afficher Josué 1:8"
                          : nativeSlide.id === "reading-welcome"
                            ? "Afficher le message de bienvenue"
                            : "Afficher votre progression du plan de lecture"
                  }
                  aria-current={index === activeNativeCarouselIndex}
                  className={index === activeNativeCarouselIndex ? "is-active" : ""}
                  onClick={() => setNativeCarouselIndex(index)}
                />
              ))}
            </div>
          </section>

          <section className="native-home-quick" aria-labelledby="native-home-quick-title">
            <div className="native-home-section-heading">
              <h2 id="native-home-quick-title">Rubriques</h2>
            </div>
            <div className="native-home-quick-grid">
              <NativeHomeQuickRow
                actions={NATIVE_HOME_ACTIONS.slice(0, 6)}
                rowIndex={0}
                navigate={navigate}
                activeRowId={activeHomeRowId}
                onRowActivity={handleHomeRowActivity}
              />
              <NativeHomeInsightsRow
                announcements={homeAnnouncements}
                readingProgress={readingProgress}
                readingPlanDayCount={nativePlanDayCount}
                readingPlanProgress={nativePlanProgress}
                readingPlanProgressLabel={nativePlanProgressLabel}
                monthlyShareStats={monthlyShareStats}
                completedBibleChapterStats={completedBibleChapterStats}
                navigate={navigate}
                onSelectAnnouncement={setSelectedAnnouncement}
                activeRowId={activeHomeRowId}
                onRowActivity={handleHomeRowActivity}
              />
              <NativeHomeQuickRow
                actions={NATIVE_HOME_ACTIONS.slice(6)}
                rowIndex={1}
                navigate={navigate}
                activeRowId={activeHomeRowId}
                onRowActivity={handleHomeRowActivity}
              />
            </div>
          </section>
        </section>
      )}

      <section className="home-welcome" aria-label="Église Glorieuse du Christ">
        <img className="home-welcome-logo" src={logo} alt="Logo EGC" />
        <div className="home-welcome-copy">
          <span className="home-eyebrow">UNE COMMUNAUTÉ DE FOI</span>
          <h1 className="home-welcome-title-mobile">Bienvenue chez vous</h1>
          <h1 className="home-welcome-title-desktop">Église Glorieuse du Christ</h1>
          <p>Croître jusqu’à manifester Christ dans sa plénitude.</p>
        </div>
      </section>

      <section
        className="home-hero"
        aria-label="Découvrir la plateforme et les annonces"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className="home-hero-modes" role="tablist" aria-label="Choisir le contenu du carrousel">
          <button
            id="carousel-purpose-tab"
            className={`home-hero-mode${isPurposeMode ? " is-active" : ""}`}
            type="button"
            role="tab"
            aria-selected={isPurposeMode}
            aria-controls="home-hero-panel"
            onClick={() => {
              setCarouselMode("purpose");
              setSlide(0);
            }}
          >
            But de la plateforme
          </button>
          <button
            id="carousel-announcements-tab"
            className={`home-hero-mode${!isPurposeMode ? " is-active" : ""}`}
            type="button"
            role="tab"
            aria-selected={!isPurposeMode}
            aria-controls="home-hero-panel"
            onClick={() => {
              setCarouselMode("announcements");
              setSlide(0);
            }}
          >
            Annonces
          </button>
        </div>

        {isPurposeMode && activePlatformDemo ? (
          <article
            key={`platform-${activePlatformDemo.id}`}
            id="home-hero-panel"
            className={`home-hero-slide home-hero-intro is-active${panelTransitionReady ? " is-entered" : ""}`}
            role="tabpanel"
            aria-labelledby="carousel-purpose-tab"
          >
            <img className="home-hero-brand-watermark" src={logo} alt="" aria-hidden="true" />
            <div className="home-hero-intro-content">
              <div className="home-hero-intro-kicker">
                <span className="home-hero-intro-icon" aria-hidden="true">
                  <Icon name={activePlatformDemo.icon} size={27} color="#f0d68e" />
                </span>
                <span className="home-hero-intro-eyebrow">{activePlatformDemo.eyebrow}</span>
              </div>
              <h2>{activePlatformDemo.title}</h2>
              <p>{activePlatformDemo.description}</p>
              {activePlatformDemo.path ? (
                <button
                  className="home-hero-content-action"
                  type="button"
                  onClick={() => navigate(activePlatformDemo.path)}
                >
                  {activePlatformDemo.actionLabel}
                  <Icon name="chevronRight" size={17} color="#17233b" />
                </button>
              ) : (
                <a className="home-hero-content-action" href={activePlatformDemo.href}>
                  {activePlatformDemo.actionLabel}
                  <Icon name="phone" size={17} color="#17233b" />
                </a>
              )}
            </div>
            <span className="home-hero-intro-orbit" aria-hidden="true" />
          </article>
        ) : !isPurposeMode && activeAnnouncement ? (
          <article
            key={`announcement-${activeAnnouncement.id}`}
            id="home-hero-panel"
            className="home-hero-slide home-hero-announcement is-active"
            role="tabpanel"
            aria-labelledby="carousel-announcements-tab"
          >
            <img
              className="home-hero-announcement-image"
              src={getImageUrl(activeAnnouncement.image)}
              alt=""
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = churchImage;
              }}
            />
            <div className="home-hero-announcement-shade" />
            <div className="home-hero-announcement-content">
              <span className="home-hero-intro-eyebrow">
                {activeAnnouncement.type || "ANNONCE"} · À LA UNE
              </span>
              <h2>{activeAnnouncement.title || activeAnnouncement.titre}</h2>
              <p className="home-hero-announcement-meta">
                {[activeAnnouncement.dateEvent || activeAnnouncement.date || activeAnnouncement.freq,
                  activeAnnouncement.lieu].filter(Boolean).join(" · ")}
              </p>
              {activeAnnouncement.orateur && (
                <div className="home-hero-speaker">
                  {activeAnnouncementSpeakerImage ? (
                    <img
                      src={activeAnnouncementSpeakerImage}
                      alt=""
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span className="home-hero-speaker-initial" aria-hidden="true">
                      {activeAnnouncement.orateur.trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span>
                    <small>ORATEUR</small>
                    <strong>{activeAnnouncement.orateur}</strong>
                  </span>
                </div>
              )}
              <p className="home-hero-announcement-description">
                {(activeAnnouncement.contenu || "").slice(0, 150)}
                {(activeAnnouncement.contenu || "").length > 150 ? "…" : ""}
              </p>
              <button
                className="home-hero-content-action"
                type="button"
                onClick={() => activeAnnouncement.type === "Formation"
                  ? navigate(`/formations?formationId=${encodeURIComponent(String(activeAnnouncement.id))}`)
                  : navigate("/events")}
              >
                {activeAnnouncement.type === "Formation" ? "S’inscrire à cette formation" : "Découvrir l’annonce"}
                <Icon name="chevronRight" size={17} color="#17233b" />
              </button>
            </div>
          </article>
        ) : !isPurposeMode ? (
          <div
            id="home-hero-panel"
            className="home-hero-empty"
            role="tabpanel"
            aria-labelledby="carousel-announcements-tab"
            aria-live="polite"
          >
            <span className="home-hero-empty-icon" aria-hidden="true">
              <Icon name="calendar" size={27} color="#f0d68e" />
            </span>
            <span className="home-hero-intro-eyebrow">
              LES NOUVELLES DE L’ÉGLISE
            </span>
            <h2>Les prochaines annonces arrivent ici</h2>
            <p>Les annonces publiées et sélectionnées dans l’administration apparaîtront dans ce carrousel.</p>
            <button
              className="home-hero-content-action"
              type="button"
              onClick={() => navigate("/events")}
            >
              Voir tous les événements
              <Icon name="chevronRight" size={17} color="#17233b" />
            </button>
          </div>
        ) : null}

        {carouselSlideCount > 1 && (
          <>
            <div className="home-hero-controls">
              {[
                [-1, "chevronLeft", "Précédent"],
                [1, "chevronRight", "Suivant"],
              ].map(([direction, icon, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  onClick={() =>
                    setSlide((current) => (current + direction + carouselSlideCount) % carouselSlideCount)
                  }
                >
                  <Icon name={icon} size={18} color="#fff" />
                </button>
              ))}
            </div>
            <div className="home-hero-dots" aria-label="Sélectionner une diapositive">
              {Array.from({ length: carouselSlideCount }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={`${carouselMode === "purpose" ? "Fonction" : "Annonce"} ${index + 1}`}
                  aria-current={index === activeCarouselSlideIndex}
                  className={index === activeCarouselSlideIndex ? "is-active" : ""}
                  onClick={() => setSlide(index)}
                />
              ))}
            </div>
          </>
        )}
      </section>

      <section className="home-verse" aria-label="Verset de l’Église">
        <img className="home-verse-watermark" src={logo} alt="" aria-hidden="true" />
        <img className="home-verse-logo" src={logo} alt="Logo EGC" />
        <div className="home-verse-content">
          <span className="home-verse-reference">VERSET DE L’ÉGLISE · ACTES 1:8</span>
          <p>
            « Vous serez mes témoins à Jérusalem, dans toute la Judée, dans la
            Samarie, et jusqu’aux extrémités de la terre. »
          </p>
        </div>
      </section>

      <section className="home-community" aria-label="Rejoindre l’Église">
        <img
          className="home-community-image"
          src={churchImage}
          alt="Assemblée de l’Église Glorieuse du Christ"
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = imageLocal;
          }}
        />
        <div className="home-community-shade" aria-hidden="true" />
        <div className="home-community-content">
          <span className="home-eyebrow">UNE COMMUNAUTÉ PRÈS DE VOUS</span>
          <h2>Une famille, une mission</h2>
          <p>
            Retrouvez une assemblée, suivez les cultes en direct et grandissez
            ensemble dans la Parole de Dieu.
          </p>
          <div className="home-community-actions">
            <button type="button" onClick={() => navigate("/localisation")}>
              <Icon name="location" size={17} color="#17233b" />
              Trouver une assemblée
            </button>
            <button type="button" onClick={() => navigate("/live")}>
              <Icon name="media" size={17} color="#fff" />
              Suivre le direct
            </button>
          </div>
        </div>
      </section>

      <section className="home-section home-explore">
        <div className="home-section-heading">
          <div>
            <span className="home-eyebrow">À PORTÉE DE MAIN</span>
            <h2>Explorer</h2>
          </div>
          <span className="home-section-count">{String(homeFeatures.length).padStart(2, "0")}</span>
        </div>
        <div className="home-feature-grid">
          {homeFeatures.map((feature) => {
            const active = activeFeature === feature.id;
            return (
              <button
                key={feature.id}
                type="button"
                className={`home-feature${active ? " is-active" : ""}`}
                onClick={() => {
                  setActiveFeature(feature.id);
                  navigate(feature.path);
                }}
              >
                <span className="home-feature-icon">
                  <Icon
                    name={feature.icon}
                    size={24}
                    color={active ? "#fff" : dark ? "#a8c9f4" : C.primary}
                  />
                </span>
                <span className="home-feature-copy">
                  <span className="home-feature-title">
                    <span className="home-feature-label">{feature.label}</span>
                    {feature.id === "media" && (
                      <span
                        className="home-feature-live-dot"
                        role="img"
                        aria-label="Accès au direct"
                      />
                    )}
                  </span>
                  {feature.description && (
                    <span className="home-feature-description">{feature.description}</span>
                  )}
                </span>
                <span className="home-feature-arrow" aria-hidden="true">
                  <Icon name="chevronRight" size={19} color={active ? "#fff" : C.text} />
                </span>
                {feature.contenu && <span className="home-feature-badge">{feature.contenu}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="home-section home-news">
        <div className="home-section-heading">
          <div>
            <span className="home-eyebrow">RESTEZ CONNECTÉS</span>
            <h2>Vie de l’église</h2>
          </div>
          <button type="button" className="home-text-link" onClick={() => navigate("/events")}>
            Tout voir <Icon name="chevronRight" size={15} color={C.accent} />
          </button>
        </div>
        {visibleSlides.length ? (
          <div className="home-news-list">
            {carouselSlides.slice(-3).reverse().map((news) => (
              <button
                type="button"
                className="home-news-card"
                key={news.id}
                onClick={() => setSelectedAnnouncement(news)}
                aria-label={`Afficher les détails : ${news.titre || news.title || "Actualité"}`}
              >
                <img
                  src={getImageUrl(news.image)}
                  alt=""
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = imageLocal;
                  }}
                />
                <div className="home-news-copy">
                  <span>{news.type || news.contenu || "Actualité"}</span>
                  <h3>{news.titre || news.title}</h3>
                  <p>{news.dateEvent || "Église Glorieuse du Christ"}</p>
                </div>
                <Icon name="chevronRight" size={17} color={C.textSub} />
              </button>
            ))}
          </div>
        ) : (
          <p className="home-news-empty">Les actualités de l’église apparaîtront ici.</p>
        )}
      </section>
      {!isNativeApp && (
        <>
          <section className="home-section home-donation-section" aria-labelledby="home-donation-title">
            <div className="home-section-heading">
              <div>
                <span className="home-eyebrow">SOUTENIR L’ÉGLISE</span>
                <h2 id="home-donation-title">Faire un don</h2>
              </div>
            </div>
            <button
              type="button"
              className="home-donation-banner-link"
              onClick={() => navigate("/give")}
              aria-label="Faire un don à l’Église Glorieuse du Christ"
            >
              <img
                className="home-donation-banner"
                src={donationBanner}
                alt=""
                loading="lazy"
              />
              <span className="home-donation-banner-message" aria-hidden="true">
                <span>Faites un don</span>
                <span>à l’Église Glorieuse du Christ</span>
                <span>Soutenez l’œuvre de Dieu</span>
              </span>
            </button>
            <div className="home-donation-copy">
              <p>Votre générosité soutient la mission et les activités de l’Église Glorieuse du Christ.</p>
              <button type="button" onClick={() => navigate("/give")}>
                Découvrir les moyens de don
                <Icon name="chevronRight" size={17} color="currentColor" />
              </button>
            </div>
          </section>
          <section className="home-section home-service-invitation" aria-labelledby="home-service-title">
            <Link to="/formations" className="home-service-image">
              <img
                className="home-service-photo"
                src={joinServiceImage}
                alt=""
                loading="lazy"
              />
              <h2 id="home-service-title" className="home-service-message">
                Rejoignez un service de l’Église Glorieuse du Christ
              </h2>
            </Link>
          </section>
          <section className="home-section home-service-invitation" aria-labelledby="home-assembly-title">
            <Link to="/localisation" className="home-service-image">
              <img
                className="home-service-photo"
                src={churchAssemblyPhoto}
                alt="Une célébration à l’Église Glorieuse du Christ"
                loading="lazy"
              />
              <h2 id="home-assembly-title" className="home-service-message">
                Nos assemblées
              </h2>
            </Link>
          </section>
          <section className="home-section home-service-invitation" aria-labelledby="home-plan-visit-title">
            <Link to="/visiteurs" className="home-service-image">
              <img
                className="home-service-photo"
                src={planVisitPhoto}
                alt="Une assemblée réunie pour accueillir les visiteurs à l’Église Glorieuse du Christ"
                loading="lazy"
              />
              <h2 id="home-plan-visit-title" className="home-service-message">
                Planifier votre visite
              </h2>
            </Link>
          </section>
          <section className="home-section home-prayer-invitation" aria-labelledby="home-prayer-request-title">
            <div className="home-prayer-hero">
              <div className="home-prayer-copy">
                <span className="home-prayer-eyebrow">Soutien spirituel</span>
                <h2 id="home-prayer-request-title">Demande de prière</h2>
                <p>
                  Confiez-nous votre besoin. Notre équipe vous accompagne avec écoute,
                  discrétion et bienveillance.
                </p>
                <Link to="/prayer" className="home-prayer-primary">
                  Faire une demande
                  <Icon name="chevronRight" size={17} color="currentColor" />
                </Link>
              </div>
              <div className="home-prayer-visual">
                <img
                  className="home-prayer-photo"
                  src={prayerRequestPhoto}
                  alt="L’assemblée de l’Église Glorieuse du Christ réunie pendant un culte"
                  loading="lazy"
                  decoding="async"
                />
                <span className="home-prayer-image-caption">Ensemble dans la prière</span>
              </div>
            </div>
            <div className="home-prayer-panels">
              <Link to="/prayer" className="home-prayer-request-panel">
                <span className="home-prayer-panel-eyebrow">Nous sommes à votre écoute</span>
                <strong>Partagez votre demande de prière</strong>
                <span className="home-prayer-panel-action">
                  Envoyer une demande
                  <Icon name="chevronRight" size={16} color="currentColor" />
                </span>
              </Link>
              <article className="home-prayer-support-panel">
                <h3>Comment nous vous accompagnons</h3>
                <ul>
                  <li><span aria-hidden="true">✓</span> Une écoute attentive et bienveillante</li>
                  <li><span aria-hidden="true">✓</span> Votre demande est traitée avec discrétion</li>
                  <li><span aria-hidden="true">✓</span> Notre équipe prie avec vous</li>
                </ul>
              </article>
            </div>
          </section>
          <section className="home-section home-testimony-invitation" aria-labelledby="home-testimony-title">
            <div className="home-testimony-card">
              <img
                className="home-testimony-photo"
                src={testimonySectionPhoto}
                alt="Assemblée réunie pendant un séminaire sur la guérison divine"
                loading="lazy"
                decoding="async"
              />
              <div className="home-testimony-content">
                <span className="home-testimony-eyebrow">PARTAGEZ VOTRE HISTOIRE</span>
                <h2 id="home-testimony-title">Partagez votre témoignage par écrit</h2>
                <p>
                  Racontez ce que Dieu a fait dans votre vie. Pour un témoignage audio,
                  téléchargez l’application EGC.
                </p>
                <Link to="/testimony" className="home-testimony-action">
                  Écrire mon témoignage
                  <Icon name="chevronRight" size={17} color="currentColor" />
                </Link>
              </div>
            </div>
          </section>
          <section className="home-section home-salvation-prayer" aria-labelledby="home-salvation-title">
            <div className="home-salvation-card">
              <div className="home-salvation-copy">
                <span className="home-salvation-eyebrow">UN NOUVEAU DÉPART AVEC JÉSUS</span>
                <h2 id="home-salvation-title">Prière du salut</h2>
                <p>
                  Cliquez pour découvrir une prière du salut que vous pouvez adresser à Jésus.
                </p>
                <details className="home-salvation-disclosure">
                  <summary>Lire la prière</summary>
                  <blockquote>
                    <p>
                      Seigneur Jésus, je viens à toi tel que je suis. Je reconnais que j’ai péché et
                      que j’ai besoin de ton pardon. Je crois que tu es mort et ressuscité pour moi.
                      Merci pour ton amour et pour le don de la vie nouvelle.
                    </p>
                    <p>
                      Aujourd’hui, je t’ouvre mon cœur et je t’accueille comme mon Seigneur et mon
                      Sauveur. Pardonne mes fautes, purifie-moi et libère-moi de tout ce qui
                      m’éloigne de toi. Donne-moi ton Saint-Esprit, renouvelle mes pensées et
                      conduis mes pas.
                    </p>
                    <p>
                      Aide-moi à te suivre chaque jour, à grandir dans ta Parole et à vivre selon ton
                      amour. Apprends-moi à pardonner, à aimer mon prochain et à garder confiance en
                      toi dans toutes les circonstances. Merci parce que tu m’entends et que tu ne
                      m’abandonnes pas. Je remets ma vie entre tes mains. Au nom de Jésus, amen.
                    </p>
                  </blockquote>
                  <Link to="/prayer" className="home-salvation-action">
                    Parler avec l’équipe de prière
                    <Icon name="chevronRight" size={17} color="currentColor" />
                  </Link>
                </details>
              </div>
              <div className="home-salvation-visual">
                <img
                  className="home-salvation-photo"
                  src={salvationPrayerPhoto}
                  alt="Assemblée réunie pendant un temps de louange et de prière"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </section>
        </>
      )}
      <Footer dark={!isNativeApp && dark} />
      {selectedAnnouncement && (
        <AnnouncementDetails
          announcement={selectedAnnouncement}
          dark={dark}
          onClose={() => setSelectedAnnouncement(null)}
          onRegister={(announcement) => {
            setSelectedAnnouncement(null);
            navigate(`/formations?formationId=${encodeURIComponent(String(announcement.id))}`);
          }}
        />
      )}
    </div>
  );

  if (!isNativeApp && location.pathname === "/") {
    return <EditorialHomePage announcements={homeAnnouncements} />;
  }

  return (
    <div
      className={`app-shell${isNativeApp ? " app-native" : " app-web"}${hideLayout ? " app-shell-fullscreen" : ""}${location.pathname === "/admin" ? " app-shell-admin" : ""}${activeNav === "home" ? " app-shell-home" : ""}${!isNativeApp && location.pathname === "/PlanDeLecture" ? " app-shell-reading-plan" : ""}${isEditorialSecondaryPage ? " app-secondary-editorial" : ""}${webDesignClass}`}
      style={{
        "--app-bg": C.bg,
        "--app-card": C.card,
        "--app-card-alt": C.cardAlt,
        "--app-text": C.text,
        "--app-muted": C.textSub,
        "--app-border": C.border,
        "--app-accent": C.accent,
        "--app-primary": C.primary,
        maxWidth:
  hideLayout ||
  activeNav === "home" ||
  activeNav === "LectureBible" ||
  activeNav === "PlanDeLecture" ||
  activeNav === "plan-lecture-personnalise"
    ? "100%"
    : 1440,
        margin: "0 auto",
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: C.bg,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* SCROLLABLE CONTENT */}
      <div
        className={`app-scroll${hideLayout ? " app-scroll-fullscreen" : ""}${location.pathname === "/live" ? " app-scroll-live" : ""}`}
  ref={scrollRef}
  onScroll={handleScroll}
  style={{
    flex: 1,
    minHeight: 0,
    overflowY: "auto",
    padding: hideLayout ? 0 :
      activeNav === "LectureBible" ||
      activeNav === "PlanDeLecture" ||
      activeNav === "plan-lecture-personnalise"
        ? 0
        : "20px 18px 0",
    scrollBehavior: "smooth",
    width:
      activeNav === "LectureBible" ||
      activeNav === "PlanDeLecture" ||
      activeNav === "plan-lecture-personnalise"
        ? "100%"
        : undefined,
  }}
>
      {/* HEADER */}
      {!hideLayout && (
      <header
        className="app-header"
        style={{
          background: dark ? "rgba(20, 31, 46, 0.92)" : "rgba(255, 255, 255, 0.9)",
          paddingTop: "calc(10px + env(safe-area-inset-top, 0px))",
          paddingRight: "20px",
          paddingBottom: "10px",
          paddingLeft: "20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
          zIndex: 10,
        }}
      >
        <div className={`app-brand-wrap${isNativeApp ? "" : " app-brand-wrap-web"}`}>
          {!isNativeApp ? (
            <Link to="/" className="web-brand-link" aria-label="EGC — Église Glorieuse du Christ, accueil">
              <img
                className="app-logo"
                src={
                  location.pathname === "/PlanDeLecture"
                    ? staticLogo
                    : isVideoStyleDesign
                      ? (isDarkDesign ? logo : lightModeLogo)
                      : (dark ? logo : lightModeLogo)
                }
                alt=""
              />
              <span className="web-brand-name">Église Glorieuse du Christ</span>
            </Link>
          ) : (
            <>
              {activeNav !== "home" && (
                <button
                  type="button"
                  aria-label="Retour"
                  onClick={() => navigate(-1)}
                  className="app-back-button"
                >
                  <Icon name="chevronLeft" size={22} color={C.text} />
                </button>
              )}
              <img className="app-logo" src={logo} alt="Logo EGC" />
              <div className="app-brand-copy">
                <strong style={{ color: C.text }}>EGC</strong>
                <span style={{ color: C.textSub }}>ÉGLISE GLORIEUSE DU CHRIST</span>
              </div>
            </>
          )}
        </div>

        {!isNativeApp && (
          <nav className="web-site-nav" aria-label="Navigation du site">
            <button type="button" className={location.pathname === "/" ? "is-active" : ""} onClick={() => navigate("/")}>
              Accueil
            </button>
            {[
              {
                id: "church",
                label: "Église",
                links: [["Notre vision", "/about"], ["Nos assemblées", "/localisation"], ["Planifier votre visite", "/visiteurs"]],
              },
              {
                id: "community",
                label: "Communauté",
                links: [["Famille EGC", "/impact-groups"], ["Demande de prière", "/prayer"], ["Partager un témoignage", "/testimony"], ["Invitation", "/invitation"]],
              },
              {
                id: "resources",
                label: "Ressources",
                links: [["Lire la Bible", "/bible"], ["Formations", "/formations"], ["Recherche", "/search"]],
              },
            ].map((group) => (
              <div className="web-nav-group" key={group.id}>
                <button
                  type="button"
                  aria-expanded={webDropdownOpen === group.id}
                  onClick={() => setWebDropdownOpen((open) => open === group.id ? "" : group.id)}
                >
                  {group.label}<span aria-hidden="true">⌄</span>
                </button>
                {webDropdownOpen === group.id && (
                  <div className="web-nav-dropdown">
                    {group.links.map(([label, path]) => (
                      <button
                        key={path}
                        type="button"
                        onClick={() => {
                          navigate(path);
                          setWebDropdownOpen("");
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <button type="button" className={location.pathname === "/events" ? "is-active" : ""} onClick={() => navigate("/events")}>
              Actualités
            </button>
            <button type="button" className={location.pathname === "/live" ? "is-active" : ""} onClick={() => navigate("/live")}>
              Direct
            </button>
          </nav>
        )}

        {!isNativeApp && (
          <EgcFullScreenMenu
            open={webMenuOpen}
            onClose={closeWebMenu}
          />
        )}

        <div className="app-header-actions">
          {isVideoStyleDesign && location.pathname !== "/admin" && (
            <button
              type="button"
              className="app-video-preview-theme-toggle"
              aria-label={isDarkDesign ? "Passer au thème clair" : "Passer au thème sombre"}
              aria-pressed={isDarkDesign}
              title={isDarkDesign ? "Passer au thème clair" : "Passer au thème sombre"}
              onClick={() => {
                const nextTheme = !isDarkDesign;
                setIsDarkDesign(nextTheme);
                setDark(nextTheme);
              }}
            >
              <Icon name={isDarkDesign ? "sun" : "moon"} size={18} />
            </button>
          )}
          {!isNativeApp && (
            <button
              className="web-donate-button"
              type="button"
              onClick={() => navigate("/give")}
            >
              Faire un don
            </button>
          )}
          {!isNativeApp && (
            <button
              type="button"
              className={`web-menu-toggle${webMenuOpen ? " is-open" : ""}`}
              aria-label={webMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={webMenuOpen}
              aria-controls="egc-fullscreen-menu"
              aria-haspopup="dialog"
              onClick={() => setWebMenuOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
          )}
          <button
            type="button"
            className={`profile-header-button${activeNav === "profile" ? " is-active" : ""}`}
            aria-label="Ouvrir Mon Profil"
            onClick={() => navigate("/profile")}
          >
            <Icon name="profile" size={17} color={C.primary} />
            <span>Mon Profil</span>
          </button>
        </div>
      </header>)}

        {/* ── Toute la navigation est gérée par React Router ── */}
        {!isNativeApp &&
          location.pathname !== "/" &&
          location.pathname !== "/connexion" &&
          location.pathname !== "/admin" && (
            <div className="web-content-back-wrap">
              <button
                type="button"
                className="web-back-button"
                onClick={handleWebBack}
                aria-label="Retour"
              >
                <Icon name="chevronLeft" size={18} />
                <span>Retour</span>
              </button>
            </div>
          )}
        <div
          className={
            location.pathname === "/admin" && isAdminWeb
              ? "app-admin-route-content"
              : !isNativeApp &&
            !hideLayout &&
            !["home", "LectureBible", "PlanDeLecture", "plan-lecture-personnalise"].includes(activeNav)
              ? `site-page-frame${location.pathname === "/events" ? " site-page-frame-events" : ""}${location.pathname === "/give" ? " site-page-frame-give" : ""}${location.pathname === "/live" ? " site-page-frame-live" : ""}`
              : undefined
          }
        >
        <Suspense fallback={<div className="screen-loading" role="status">Chargement…</div>}>
        <Routes>
          <Route path="/"        element={renderHome()} />
          <Route path="/bible"   element={<BibleScreen dark={dark} />} />
          <Route path="/give"    element={<GiveScreen dark={dark} />} />
          <Route path="/profile" element={<ProfileScreen dark={dark} />} />
          <Route path="/events" element={<EventsPage dark={dark} />} />
          <Route path="/inscription" element={<Inscription dark={dark} />} />
          <Route path="/connexion" element={<MemberLogin />} />
          <Route
            path="/conditions-generales"
            element={<Navigate to="/" replace />}
          />
          <Route path="/formations" element={<Formations dark={dark} native={Capacitor.getPlatform() === "android"} />} />
          <Route path="/live" element={<Lives dark={dark} announcements={homeAnnouncements} />} />
          <Route path="/prayer" element={<PrayerRequest dark={dark} />} />
          <Route path="/LectureBible" element={<LectureBible dark={dark} native={isNativeApp} />} />
          <Route path="/about" element={<About dark={dark} />} />
          <Route path="/telecharger" element={<DownloadAppPage dark={dark} />} />
          <Route path="/testimony" element={<TestimonyLibrary dark={dark} native={isNativeApp} />} />
          <Route path="/impact-groups" element={<ImpactGroups dark={dark} />} />
          <Route path="/search" element={<SearchPage dark={dark} />} />
          <Route
            path="/visiteurs"
            element={isNativeApp
              ? <VisitorJourney dark={dark} />
              : <PlanVisit dark={dark} />}
          />
          <Route path="/PlanDeLecture" element={<Plandelecture dark={dark} native={isNativeApp} />} />
          <Route path="/plan-lecture-personnalise" element={<PersonalizedReadingPlan dark={dark} />} />
          <Route path="/Historique" element={<Historique dark={dark} />} />
          <Route path="/Rappel" element={<Rappel dark={dark} />} />
          <Route path="/encouragement" element={<Encouragement dark={dark} />} />
          <Route path="/localisation" element={<LocationMap dark={dark} />} />
          <Route path="/invitation" element={<Invitation dark={dark} />} />
          <Route
            path="/admin"
            element={
              isAdminWeb
                ? <OnlineAdmin />
                : <Navigate to="/" replace />
            }
          />
        </Routes>
        </Suspense>
        </div>
      </div>

      {!isNativeApp && location.pathname === "/live" && showLiveScrollBack && (
        <button
          type="button"
          className="web-back-button web-live-scroll-back"
          onClick={handleWebBack}
          aria-label="Retour à la page précédente"
        >
          <Icon name="chevronLeft" size={18} />
          <span>Retour</span>
        </button>
      )}

      {/* BOTTOM NAV — application native uniquement */}
      {!hideLayout && isNativeApp && (
      <nav
        aria-label="Navigation principale"
        className="app-bottom-nav"
  style={{
    position: "fixed",
    bottom: 0,
    left: 0,
    right: 0,
    width: "100%",
    maxWidth: 760,
    margin: "0 auto",
     background: C.navBg,
          borderTop: `1px solid ${C.border}`,
          display: "flex",
          transform: navVisible ? "translateY(0)" : "translateY(100%)",
          transition: "transform 0.35s cubic-bezier(0.4,0,0.2,1)",
          zIndex: 20,
          boxShadow: dark
            ? "0 -4px 20px rgba(0,0,0,0.4)"
            : "0 -2px 16px rgba(26,39,68,0.1)",
          paddingBottom: "calc(8px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        {NAV_ITEMS.map((item) => {
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => goTo(item.id)}   // ← navigate via React Router
              className="app-nav-item"
              aria-current={active ? "page" : undefined}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                minHeight: 48,
                padding: "10px 4px",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              {active && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    width: 40,
                    height: 2.5,
                    borderRadius: 2,
                    background: C.accent,
                  }}
                />
              )}
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: active ? 700 : 500,
                  color: active ? C.accent : C.textSub,
                  transition: "color 0.2s",
                }}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
      )}
    </div>
  );
}