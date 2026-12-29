import { useState, useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { ArrowRight, CalendarDays, MapPin, RotateCcw, Search, Tag, X } from "lucide-react";
import { API_URL as API } from "../services/apiConfig";
import { getOfflineData, setOfflineData } from "../services/offlineStorage.js";
import { filterUnexpiredAnnouncements } from "../services/announcements.js";
import { getSpeakerPortrait } from "../services/speakerPortraits.js";
import { useNetworkStatus } from "../services/useNetworkStatus.js";
import fallbackImage from "../assets/egc-worship.jpg";
import assemblyHeroPhoto from "../assets/egc-assembly.jpg";
import egcLogo from "../assets/logoNew-transparent.png";

const getEventTitle = (event) => event.title || event.titre || "Événement";
const getEventCategory = (event) => event.cat || event.type || "Événement";
const getEventDescription = (event) => event.contenu || event.description || "";
const getEventImageUrl = (image) => {
  if (!image) return fallbackImage;
  if (/^https?:\/\//i.test(image) || image.includes("/assets/")) return image;
  return `${API}/${image.replace(/^\/+/, "")}`;
};
const normalizeEventFilter = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/gi, " ")
  .trim()
  .toLocaleLowerCase();

export default function EventsPage({ dark }) {
const isAndroidApp = Capacitor.getPlatform() === "android";
const { isOnline } = useNetworkStatus();
const [EVENTS,setEVENTS] = useState([]);
const [eventsUnavailable, setEventsUnavailable] = useState(false);
const [cachedEvents, setCachedEvents] = useState(() => {
  try {
    const cached = JSON.parse(localStorage.getItem("evenements") || "[]");
    return filterUnexpiredAnnouncements(cached);
  } catch {
    return [];
  }
});
const C = {
  bg: dark ? "#1c1c1e" : "#f5f5f7",
  card: dark ? "#242426" : "#ffffff",
  cardAlt: dark ? "#2c2c2e" : "#f5f5f7",
  primary: "#173b70",
  accent: "#c9a84c",
  text: dark ? "#f5f5f7" : "#173b70",
  textSub: dark ? "#a1a1a6" : "#6e6e73",
  border: dark ? "#38383a" : "#d2d2d7",
};
    useEffect(() => {
      let active = true;
      getOfflineData("cache:annonces")
        .then(async (cached) => {
          if (active && Array.isArray(cached)) {
            const available = filterUnexpiredAnnouncements(cached);
            setEVENTS((current) => current.length > 0 ? current : available);
            if (available.length !== cached.length) {
              await setOfflineData("cache:annonces", available);
            }
          }
        })
        .catch((error) => {
          console.error("Impossible de lire les annonces hors ligne :", error);
        });
      return () => {
        active = false;
      };
    }, []);

   // Récupérer les annonces depuis le serveur
    useEffect(() => {
      if (!isOnline) return;
      const fetchFideles = async () => {
        try {
          const res = await fetch(`${API}/api/annonces`, {
            cache: "no-store",
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          
          const data = await res.json();
          if (!Array.isArray(data)) throw new Error("Réponse d’annonces invalide.");
          const available = filterUnexpiredAnnouncements(data);
          setEVENTS(available);
          setCachedEvents(available);
          await setOfflineData("cache:annonces", available);
          localStorage.setItem("evenements", JSON.stringify(available));
          setEventsUnavailable(false);
         
        } catch (error) {
          console.error("Unable to load church announcements:", error);
          setEventsUnavailable(true);
         
        } 
      };
      fetchFideles();
    }, [isOnline]);

    useEffect(() => {
      let active = true;
      const pruneExpiredEvents = async () => {
        if (!active) return;
        setEVENTS((current) => filterUnexpiredAnnouncements(current));
        setCachedEvents((current) => filterUnexpiredAnnouncements(current));
        try {
          const cached = await getOfflineData("cache:annonces");
          if (!active || !Array.isArray(cached)) return;
          const available = filterUnexpiredAnnouncements(cached);
          if (available.length !== cached.length) {
            await setOfflineData("cache:annonces", available);
            localStorage.setItem("evenements", JSON.stringify(available));
          }
          const legacy = JSON.parse(localStorage.getItem("evenements") || "[]");
          if (Array.isArray(legacy)) {
            const availableLegacy = filterUnexpiredAnnouncements(legacy);
            if (availableLegacy.length !== legacy.length) {
              localStorage.setItem("evenements", JSON.stringify(availableLegacy));
            }
          }
        } catch (error) {
          console.error("Impossible de purger les annonces expirées du cache :", error);
        }
      };
      const timer = window.setInterval(pruneExpiredEvents, 15_000);
      const handleVisibilityChange = () => {
        if (document.visibilityState === "visible") pruneExpiredEvents();
      };
      document.addEventListener("visibilitychange", handleVisibilityChange);
      return () => {
        active = false;
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      };
    }, []);

    useEffect(() => {
      if (EVENTS.length === 0 && cachedEvents.length > 0) setEVENTS(cachedEvents);
    }, [EVENTS.length, cachedEvents]);
  
 /* const EVENTS = [
  
  { id: 1, type: "culte",  title: "Culte du dimanche", freq: "Hebdomadaire", date: "2026-05-10", lieu: "10 maison", contenu: "venez vivre une presence divine avec nous", img: API+"/uploads/1778046247872.png" },
  
  { id: 2, type: "formation", emoji: "📚", title: "Étude Biblique", freq: "Hebdomadaire", date: "Vendredi soir", lieu: "Salle d'étude", contenu: "Exploration approfondie des Écritures avec discussion interactive et application pratique pour la vie quotidienne.", img: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=700&q=80" },
  
  { id: 3, type: "priere", emoji: "🙌", title: "Réunion de Prière", freq: "Hebdomadaire", date: "Mardi 19h00", lieu: "Sanctuaire", contenu: "Intercession collective pour la nation, l'église, les familles et les besoins personnels des membres.", img: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=700&q=80" },
  
  // ... ajoute tous les autres événements ici
  
];*/
  

  
const CATEGORIES = [
  
  { key: "tous", label: "Tous", emoji: "🔮" },
  { key: "Culte", label: "Culte", emoji: "☀️" },
  { key: "Formation", label: "Formation", emoji: "📖" },
  { key: "Séminaire", label: "Séminaire", emoji: "🎤" },
  { key: "Prière", label: "Prière", emoji: "🤲" },
  
  { key: "Spéciaux", label: "Spéciaux", emoji: "🎉" },
  
  { key: "Retraite", label: "Retraite", emoji: "🏕️" },
  
];

const WEB_CATEGORIES = [
  { key: "tous", label: "Toutes les catégories", aliases: [] },
  { key: "Cultes & Louange", label: "Cultes & Louange", aliases: ["culte", "louange"] },
  { key: "Conférences", label: "Conférences", aliases: ["conference", "seminaire"] },
  { key: "Jeunesse", label: "Jeunesse", aliases: ["jeunesse"] },
  { key: "Formation", label: "Formation", aliases: ["formation"] },
  { key: "Prière", label: "Prière", aliases: ["priere"] },
  { key: "Spéciaux", label: "Spéciaux", aliases: ["special", "speciaux"] },
  { key: "Retraite", label: "Retraite", aliases: ["retraite"] },
];
  
  const [activeCat, setActiveCat] = useState("tous");
  const [searchQuery, setSearchQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showAllEvents, setShowAllEvents] = useState(false);
  
  const normalizedSearch = normalizeEventFilter(searchQuery);
  const normalizedLocation = normalizeEventFilter(locationQuery);
  const selectedWebCategory = WEB_CATEGORIES.find((category) => category.key === activeCat);
  const filteredEvents = EVENTS.filter((event) => {
    const normalizedCategory = normalizeEventFilter(getEventCategory(event));
    const matchesCategory = activeCat === "tous" || (
      selectedWebCategory
        ? selectedWebCategory.aliases.some((alias) =>
          normalizedCategory.includes(normalizeEventFilter(alias)))
        : normalizedCategory === normalizeEventFilter(activeCat)
    );
    const matchesLocation =
      !normalizedLocation ||
      [event.lieu, event.city, event.ville]
        .some((value) => normalizeEventFilter(value).includes(normalizedLocation));
    const searchableText = normalizeEventFilter([
      getEventTitle(event),
      getEventCategory(event),
      getEventDescription(event),
      event.orateur,
      event.lieu,
      event.city,
      event.ville,
    ].filter(Boolean).join(" "));

    return matchesCategory &&
      matchesLocation &&
      (!normalizedSearch || searchableText.includes(normalizedSearch));
  });
  const visibleWebEvents = showAllEvents ? filteredEvents : filteredEvents.slice(0, 6);
  const featuredEvent = filteredEvents[0];
  const featuredSpeakerImage = featuredEvent
    ? featuredEvent.orateurImage
      ? getEventImageUrl(featuredEvent.orateurImage)
      : getSpeakerPortrait(featuredEvent.orateur)
    : "";
  const selectedSpeakerImage = selectedEvent
    ? selectedEvent.orateurImage
      ? getEventImageUrl(selectedEvent.orateurImage)
      : getSpeakerPortrait(selectedEvent.orateur)
    : "";
  const hasActiveFilters = Boolean(normalizedSearch || normalizedLocation || activeCat !== "tous");
  const heroImages = [EVENTS[0], EVENTS[1]].map((event, index) => ({
    id: event?.id ?? `featured-fallback-${index}`,
    src: event
      ? getEventImageUrl(event.orateurImage || event.image || event.img)
      : index === 0
        ? fallbackImage
        : assemblyHeroPhoto,
  }));

  useEffect(() => {
    if (isAndroidApp || !selectedEvent) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSelectedEvent(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAndroidApp, selectedEvent]);

  return isAndroidApp ? (
    <div className={`events-page${dark ? " is-dark" : ""}`} style={{ background: C.bg }}>
      <header className="events-page-header">
        <div className="events-page-location">
          <img
            className="events-location-mark"
            src={egcLogo}
            alt=""
            aria-hidden="true"
          />
          <span>
            <small>ÉVÉNEMENTS</small>
            <strong>Église Glorieuse du Christ</strong>
          </span>
        </div>
        <h1>Découvrez nos événements</h1>
        <p>Retrouvez les rendez-vous et les temps forts de l’Église.</p>
        <label className="events-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 4.5 4.5" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Rechercher un événement"
            aria-label="Rechercher un événement"
          />
        </label>
      </header>

      {featuredEvent && (
        <section className="events-section events-featured-section">
          <div className="events-section-heading">
            <div>
              <span>À DÉCOUVRIR</span>
              <h2>Événement à la une</h2>
            </div>
            <a href="#events-upcoming">Tout voir</a>
          </div>
          <button
            type="button"
            className="events-featured-card"
            onClick={() => setSelectedEvent(featuredEvent)}
          >
            <img
              className="events-featured-background"
              src={getEventImageUrl(featuredEvent.image || featuredEvent.img)}
              alt=""
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = fallbackImage;
              }}
            />
            <span className="events-featured-shade" aria-hidden="true" />
            <span className="events-featured-glow" aria-hidden="true" />
            <div className="events-featured-copy">
              <span className="events-featured-category">
                {getEventCategory(featuredEvent)}
              </span>
              <h3>{getEventTitle(featuredEvent)}</h3>
              <p>
                {featuredEvent.date || featuredEvent.dateEvent || "Date à confirmer"}
                {featuredEvent.lieu ? ` · ${featuredEvent.lieu}` : ""}
              </p>
              <span className="events-featured-cta">Découvrir l’événement <span aria-hidden="true">→</span></span>
            </div>
            {featuredSpeakerImage && (
              <img
                className={`events-featured-speaker${featuredEvent.orateurImage ? "" : " is-transparent-portrait"}`}
                src={featuredSpeakerImage}
                alt={featuredEvent.orateur || ""}
              />
            )}
          </button>
        </section>
      )}

      <section className="events-section events-categories-section">
        <div className="events-section-heading">
          <div>
            <span>PARCOURIR</span>
            <h2>Catégories</h2>
          </div>
          <span className="events-section-link">Toutes</span>
        </div>
        <div className="events-category-list">
          {CATEGORIES.map((category) => (
            <button
              key={category.key}
              type="button"
              className={`events-category-chip${activeCat === category.key ? " active" : ""}`}
              onClick={() => setActiveCat(category.key)}
              aria-pressed={activeCat === category.key}
            >
              <span aria-hidden="true">{category.emoji}</span>
              {category.label}
            </button>
          ))}
        </div>
      </section>
  

  
      <section className="events-section events-upcoming-section" id="events-upcoming">
        <div className="events-section-heading">
          <div>
            <span>NE MANQUEZ RIEN</span>
            <h2>
              {activeCat === "tous"
                ? "Événements à venir"
                : CATEGORIES.find((category) => category.key === activeCat)?.label}
            </h2>
          </div>
          <span className="events-count">{filteredEvents.length}</span>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="events-empty-state">
            <p>
              {eventsUnavailable
                ? "Les événements ne sont pas disponibles pour le moment. Réessayez plus tard."
                : normalizedSearch
                  ? "Aucun événement ne correspond à votre recherche."
                  : "Aucun événement dans cette catégorie."}
            </p>
          </div>
        ) : (
          <div className="events-upcoming-grid">
            {filteredEvents.map((event) => {
              const posterUrl = getEventImageUrl(event.image || event.img);
              const cardImageUrl = event.orateurImage
                ? getEventImageUrl(event.orateurImage)
                : posterUrl;
              const cardSpeakerImage = event.orateurImage
                ? getEventImageUrl(event.orateurImage)
                : getSpeakerPortrait(event.orateur);

              return (
                <button
                  key={event.id}
                  type="button"
                  aria-haspopup="dialog"
                  className="event-card events-upcoming-card"
                  onClick={() => setSelectedEvent(event)}
                >
                  <div className="events-card-image-frame">
                    <img
                      src={cardImageUrl}
                      alt=""
                      className="events-card-image"
                      onError={(eventTarget) => {
                        eventTarget.currentTarget.onerror = null;
                        eventTarget.currentTarget.src = posterUrl;
                      }}
                    />
                    <span className="events-card-category">{getEventCategory(event)}</span>
                  </div>
                  <div className="events-card-copy">
                    <p className="events-card-meta">
                      <span>{event.date || event.dateEvent || "Date à confirmer"}</span>
                      {event.lieu && <span>{event.lieu}</span>}
                    </p>
                    <h3>{getEventTitle(event)}</h3>
                    <p className="events-card-description">
                      {getEventDescription(event).length > 90
                        ? `${getEventDescription(event).slice(0, 90)}…`
                        : getEventDescription(event)}
                    </p>
                    {event.orateur && (
                      <div className="events-card-speaker">
                        {cardSpeakerImage && (
                          <img
                            src={cardSpeakerImage}
                            alt={event.orateur}
                            onError={(eventTarget) => {
                              eventTarget.currentTarget.style.display = "none";
                            }}
                          />
                        )}
                        <span>Orateur · {event.orateur}</span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
  

  
      {/* ══════════ MODAL ══════════ */}
  
      {selectedEvent && (
  
        <div
          className="events-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedEvent(null);
          }}
        >
          <div
            className="event-details-modal events-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-details-title"
          >
            <div className="events-modal-hero">
              <img
                className="events-modal-background"
                src={getEventImageUrl(selectedEvent.image || selectedEvent.img)}
                alt=""
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = fallbackImage;
                }}
              />
              {selectedSpeakerImage && (
                <img
                  className={`events-modal-speaker${selectedEvent.orateurImage ? "" : " is-transparent-portrait"}`}
                  src={selectedSpeakerImage}
                  alt={selectedEvent.orateur || ""}
                />
              )}
              <span className="events-modal-category">{getEventCategory(selectedEvent)}</span>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Fermer les détails de l’événement"
                className="events-modal-close"
              >
                ✕
              </button>
            </div>
  
            <div className="events-modal-content p-6">
  
              <h3 id="event-details-title" className="font-display text-2xl font-bold text-stone-900 mb-2">
  
                {getEventTitle(selectedEvent)}
  
              </h3>
  
              <p className="text-sm text-stone-500 leading-relaxed mb-5">
  
                {getEventDescription(selectedEvent)}
  
              </p>
  
              <div className="grid grid-cols-2 gap-3">

                {selectedEvent.orateur && (
                  <div className="bg-blue-50 rounded-xl p-3 col-span-2">
                    <p className="text-xs text-blue-600 mb-1 uppercase tracking-wide">
                      Orateur
                    </p>
                    <div className="flex items-center gap-3">
                      {selectedSpeakerImage && (
                        <img
                          src={selectedSpeakerImage}
                          alt={selectedEvent.orateur}
                          className="events-modal-avatar w-16 h-16 rounded-full object-cover"
                          onError={(eventTarget) => {
                            eventTarget.currentTarget.style.display = "none";
                          }}
                        />
                      )}
                      <p className="text-sm font-semibold text-blue-800">
                        {selectedEvent.orateur}
                      </p>
                    </div>
                  </div>
                )}
  
                <div className="bg-stone-50 rounded-xl p-3">
  
                  <p className="text-xs text-stone-400 mb-1 uppercase tracking-wide">
  
                    Date
  
                  </p>
  
                  <p className="text-sm font-semibold text-stone-700">
  
                    {selectedEvent.date || selectedEvent.dateEvent || "À confirmer"}
  
                  </p>
  
                </div>
  
                <div className="bg-stone-50 rounded-xl p-3">
  
                  <p className="text-xs text-stone-400 mb-1 uppercase tracking-wide">
  
                    Lieu
  
                  </p>
  
                  <p className="text-sm font-semibold text-stone-700">
  
                    {selectedEvent.lieu || "À confirmer"}
  
                  </p>
  
                </div>
  
                <div className="bg-amber-50 rounded-xl p-3 col-span-2">
  
                  <p className="text-xs text-amber-600 mb-1 uppercase tracking-wide">
  
                    Fréquence
  
                  </p>
  
                  <p className="text-sm font-semibold text-amber-800">
  
                    {selectedEvent.heure || selectedEvent.freq || "À confirmer"}
  
                  </p>
  
                </div>

              </div>
  
            </div>
  
          </div>
  
        </div>
  
      )}
    </div>
  ) : (
    <div className="events-site-page">
      <section className="events-site-hero" aria-labelledby="events-page-title">
        <div className="events-site-hero-visual" aria-hidden="true">
          {heroImages.map((event, index) => (
            <div
              key={event.id}
              className={`events-site-hero-image events-site-hero-image-${index + 1}`}
            >
              <img
                src={event.src}
                alt=""
                onError={(eventTarget) => {
                  eventTarget.currentTarget.onerror = null;
                  eventTarget.currentTarget.src = fallbackImage;
                }}
              />
            </div>
          ))}
        </div>
        <div className="events-site-hero-content">
          <span className="events-site-eyebrow">VIVEZ LES TEMPS FORTS DE L’EGC</span>
          <h1 id="events-page-title">Découvrez nos prochains événements</h1>
          <p>Des rendez-vous pour grandir, partager et vivre la foi ensemble.</p>
        </div>
      </section>

      <main className="events-site-content" id="events-featured">
        <form
          className="events-site-search"
          role="search"
          aria-label="Rechercher et filtrer les événements"
          onSubmit={(event) => {
            event.preventDefault();
            document.getElementById("events-list")?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            });
          }}
        >
            <label className="events-site-search-field">
              <Search className="events-site-search-icon" size={17} aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setShowAllEvents(false);
                }}
                placeholder="Rechercher un événement"
                aria-label="Rechercher un événement"
              />
            </label>
            <label className="events-site-search-field">
              <MapPin className="events-site-search-icon" size={17} aria-hidden="true" />
              <select
                value={locationQuery}
                onChange={(event) => {
                  setLocationQuery(event.target.value);
                  setShowAllEvents(false);
                }}
                aria-label="Filtrer par lieu"
              >
                <option value="">Tous les lieux</option>
                <option value="Brazzaville">Brazzaville</option>
                <option value="Pointe-Noire">Pointe-Noire</option>
                <option value="Oyo">Oyo</option>
              </select>
            </label>
            <label className="events-site-search-field events-site-category-field">
              <Tag className="events-site-search-icon" size={17} aria-hidden="true" />
              <select
                value={activeCat}
                onChange={(event) => {
                  setActiveCat(event.target.value);
                  setShowAllEvents(false);
                }}
                aria-label="Filtrer par catégorie"
              >
                {WEB_CATEGORIES.map((category) => (
                  <option key={category.key} value={category.key}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="events-site-search-submit">
              <Search size={16} aria-hidden="true" />
              <span>Rechercher</span>
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                className="events-site-search-reset"
                onClick={() => {
                  setSearchQuery("");
                  setLocationQuery("");
                  setActiveCat("tous");
                  setShowAllEvents(false);
                }}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Effacer</span>
              </button>
            )}
        </form>

        <header className="events-site-section-heading">
          <span>LE CALENDRIER DE LA COMMUNAUTÉ</span>
          <h2>À venir à l’EGC</h2>
          <p>Retrouvez les prochains rendez-vous de notre communauté.</p>
        </header>

        <p className="events-site-result-count" role="status" aria-live="polite">
          {filteredEvents.length} {filteredEvents.length === 1 ? "événement" : "événements"}
        </p>

        <div className="events-site-results" id="events-list">
          {filteredEvents.length === 0 ? (
            <div className="events-site-empty-state">
              <p>
                {eventsUnavailable && EVENTS.length === 0
                  ? "Les événements ne sont pas disponibles pour le moment. Réessayez plus tard."
                  : hasActiveFilters
                    ? "Aucun événement ne correspond à ces filtres."
                    : "Aucun événement à venir pour le moment."}
              </p>
            </div>
          ) : (
            <>
              <div
                className="events-site-grid"
                key={`${activeCat}-${normalizedLocation}-${normalizedSearch}-${visibleWebEvents.map((event) => event.id).join(",")}`}
              >
                {visibleWebEvents.map((event) => {
                  const cardSpeakerImage = event.orateurImage
                    ? getEventImageUrl(event.orateurImage)
                    : getSpeakerPortrait(event.orateur);
                  const eventDate = event.date || event.dateEvent || "Date à confirmer";

                  return (
                    <article className="events-site-card" key={event.id}>
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-label={`Voir les détails de ${getEventTitle(event)}`}
                        className="events-site-card-open"
                        onClick={() => setSelectedEvent(event)}
                      >
                        <span className="events-site-card-image">
                          <img
                            src={getEventImageUrl(event.image || event.img)}
                            onError={(eventTarget) => {
                              eventTarget.currentTarget.onerror = null;
                              eventTarget.currentTarget.src = fallbackImage;
                            }}
                            alt=""
                          />
                          <span className="events-site-card-category">{getEventCategory(event)}</span>
                        </span>
                        <span className="events-site-card-copy">
                          <span className="events-site-card-title">{getEventTitle(event)}</span>
                          <span className="events-site-card-meta">
                            <span><CalendarDays size={14} aria-hidden="true" />{eventDate}</span>
                            {event.lieu && (
                              <span><MapPin size={14} aria-hidden="true" />{event.lieu}</span>
                            )}
                          </span>
                          <span className="events-site-card-description">
                            {getEventDescription(event).length > 120
                              ? `${getEventDescription(event).slice(0, 120)}…`
                              : getEventDescription(event)}
                          </span>
                          <span className="events-site-card-footer">
                            <span>
                              <small>{event.orateur ? "Orateur" : "Organisé par"}</small>
                              <strong>{event.orateur || "Église Glorieuse du Christ"}</strong>
                            </span>
                            {cardSpeakerImage && (
                              <img
                                className="events-site-card-avatar"
                                src={cardSpeakerImage}
                                alt=""
                                onError={(eventTarget) => {
                                  eventTarget.currentTarget.style.display = "none";
                                }}
                              />
                            )}
                            <span className="events-site-card-arrow">
                              Découvrir <ArrowRight size={15} aria-hidden="true" />
                            </span>
                          </span>
                        </span>
                      </button>
                    </article>
                  );
                })}
              </div>
              {filteredEvents.length > 6 && (
                <button
                  type="button"
                  className="events-site-more"
                  onClick={() => setShowAllEvents((showing) => !showing)}
                >
                  {showAllEvents ? "Afficher moins" : "Voir plus d’événements"}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </div>
      </main>

      {selectedEvent && (
        <div
          className="events-modal-backdrop events-site-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedEvent(null);
          }}
        >
          <div
            className="event-details-modal events-site-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-details-title"
          >
            <div className="events-site-modal-hero">
              <img
                src={getEventImageUrl(selectedEvent.image || selectedEvent.img)}
                alt=""
                onError={(eventTarget) => {
                  eventTarget.currentTarget.onerror = null;
                  eventTarget.currentTarget.src = fallbackImage;
                }}
              />
              <span className="events-site-modal-category">{getEventCategory(selectedEvent)}</span>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Fermer les détails de l’événement"
                className="events-site-modal-close"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="events-site-modal-content">
              <span className="events-site-modal-eyebrow">DÉTAILS DE L’ÉVÉNEMENT</span>
              <h2 id="event-details-title">{getEventTitle(selectedEvent)}</h2>
              <p className="events-site-modal-description">
                {getEventDescription(selectedEvent) || "Les détails de cet événement seront bientôt disponibles."}
              </p>
              {selectedEvent.orateur && (
                <div className="events-site-modal-speaker">
                  {selectedSpeakerImage && (
                    <img
                      src={selectedSpeakerImage}
                      alt=""
                      onError={(eventTarget) => {
                        eventTarget.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <div>
                    <span>ORATEUR</span>
                    <strong>{selectedEvent.orateur}</strong>
                  </div>
                </div>
              )}
              <div className="events-site-modal-details">
                <div>
                  <span>DATE</span>
                  <strong>{selectedEvent.date || selectedEvent.dateEvent || "À confirmer"}</strong>
                </div>
                <div>
                  <span>LIEU</span>
                  <strong>{selectedEvent.lieu || "À confirmer"}</strong>
                </div>
                <div>
                  <span>HORAIRE</span>
                  <strong>{selectedEvent.heure || selectedEvent.freq || "À confirmer"}</strong>
                </div>
              </div>
              <button
                type="button"
                className="events-site-modal-dismiss"
                onClick={() => setSelectedEvent(null)}
              >
                Fermer les détails
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
