import { useCallback, useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Clock3,
  Copy,
  LocateFixed,
  MapPin,
  Maximize2,
  MessageCircle,
  Minimize2,
  Navigation,
  Phone,
  Route,
} from "lucide-react";
import { FaFacebookF, FaWhatsapp } from "react-icons/fa";
import { SiGmail } from "react-icons/si";
import welcomePhoto from "../assets/egc-plan-visit.jpg";
import "./LocationMap.css";

const CHURCHES = [
  {
    id: "brazzaville",
    city: "Brazzaville",
    title: "Église principale",
    landmark: "Dix Maisons, en face de la station",
    search: "Église Glorieuse du Christ Dix Maisons face station Brazzaville",
    coordinates: { latitude: -4.2482874, longitude: 15.2652139 },
    schedule: "Culte du dimanche à 9 h",
    scheduleNote: "Prévoir environ 1 h à 1 h 15 pour le culte.",
    welcomeInfo: "Repérez l’enseigne EGC ; l’équipe d’accueil vous orientera à l’entrée.",
    phone: "+242 06 752 74 74",
    phoneLink: "+242067527474",
  },
  {
    id: "pointe-noire",
    city: "Pointe-Noire",
    title: "Église Glorieuse du Christ",
    landmark: "En face de l'hôtel Elais",
    search: "Église Glorieuse du Christ en face de l'hôtel Elais Pointe-Noire",
    coordinates: { latitude: -4.7978672, longitude: 11.8487035 },
    schedule: "Horaires à confirmer",
    scheduleNote: "Appelez l’assemblée avant de vous déplacer pour connaître les prochains rendez-vous.",
    welcomeInfo: "Contactez l’équipe pour confirmer les modalités d’accueil.",
    phone: "+242 04 473 94 94",
    phoneLink: "+242044739494",
  },
  {
    id: "oyo",
    city: "Oyo",
    title: "Église Glorieuse du Christ",
    landmark: "Dans la grande mairie d'Oyo",
    search: "Grande Mairie d'Oyo, Oyo, République du Congo",
    coordinates: { latitude: -1.1620357, longitude: 15.9723508 },
    schedule: "Horaires à confirmer",
    scheduleNote: "Appelez l’assemblée avant de vous déplacer pour connaître les prochains rendez-vous.",
    welcomeInfo: "Contactez l’équipe pour confirmer les modalités d’accueil.",
    phone: "+242 06 437 97 33",
    phoneLink: "+242064379733",
  },
];

function AndroidLocationMap({ dark }) {
  const [selectedChurchId, setSelectedChurchId] = useState(CHURCHES[0].id);
  const [coordinates, setCoordinates] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isRouteActive, setIsRouteActive] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [mapRefreshKey, setMapRefreshKey] = useState(0);
  const selectedChurch = CHURCHES.find((church) => church.id === selectedChurchId) || CHURCHES[0];

  const locateDevice = useCallback(async (recenter = false) => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: recenter ? 0 : 60000,
      });
      setCoordinates({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
      if (recenter) {
        setMapRefreshKey((key) => key + 1);
      }
    } catch (error) {
      console.error("Impossible de récupérer la position de l’appareil :", error);
      const message = error?.message?.toLowerCase() || "";
      setErrorMessage(
        message.includes("permission") || message.includes("denied")
          ? "L’accès à la localisation est refusé. Autorisez-le dans les paramètres Android puis réessayez."
          : "Votre position n’a pas pu être déterminée. Vérifiez que la localisation est activée puis réessayez.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const restoreGrantedLocation = async () => {
      try {
        const permissions = await Geolocation.checkPermissions();
        if (active && permissions.location === "granted") {
          await locateDevice();
        }
      } catch (error) {
        console.error("Impossible de vérifier l’autorisation de localisation :", error);
      }
    };
    restoreGrantedLocation();
    return () => {
      active = false;
    };
  }, [locateDevice]);

  const destination = `${selectedChurch.coordinates.latitude},${selectedChurch.coordinates.longitude}`;
  const mapUrl = coordinates
    ? isRouteActive
      ? `https://maps.google.com/maps?f=d&source=s_d&saddr=${coordinates.latitude},${coordinates.longitude}&daddr=${destination}&dirflg=d&output=embed`
      : `https://maps.google.com/maps?q=${destination}&output=embed`
    : "";

  return (
    <main className={`native-location-page${dark ? " is-dark" : ""}`}>
      <header className="native-location-header">
        <span className="native-location-kicker">ÉGLISE GLORIEUSE DU CHRIST</span>
        <h1>Trouver mon église</h1>
        <p>Choisissez une assemblée et découvrez votre itinéraire directement dans l’application.</p>
      </header>

      <section className="native-location-chooser" aria-label="Choisir une église">
        <div className="native-location-section-title">
          <MapPin size={18} aria-hidden="true" />
          <h2>Nos assemblées</h2>
        </div>
        <div className="native-location-church-list">
          {CHURCHES.map((church) => (
            <button
              key={church.id}
              type="button"
              className={`native-location-church${church.id === selectedChurchId ? " is-selected" : ""}`}
              onClick={() => setSelectedChurchId(church.id)}
              aria-pressed={church.id === selectedChurchId}
            >
              <span className="native-location-pin" aria-hidden="true">
                <MapPin size={17} />
              </span>
              <span className="native-location-church-copy">
                <strong>{church.city}</strong>
                <span>{church.landmark}</span>
              </span>
              <span className="native-location-radio" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section
        className={`native-location-map-card${isMapExpanded ? " is-expanded" : ""}`}
        aria-label={`Carte vers l’église de ${selectedChurch.city}`}
      >
        <div className="native-location-map-heading">
          <div>
            <span>ITINÉRAIRE</span>
            <h2>{selectedChurch.city}</h2>
          </div>
          <div className="native-location-map-heading-actions">
            {coordinates && (
              <button
                type="button"
                className="native-location-expand"
                onClick={() => setIsMapExpanded((expanded) => !expanded)}
                aria-label={isMapExpanded ? "Réduire la carte" : "Agrandir la carte en plein écran"}
                aria-pressed={isMapExpanded}
              >
                {isMapExpanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
            )}
            <a
              className="native-location-phone"
              href={`tel:${selectedChurch.phoneLink}`}
              aria-label={`Appeler l'église de ${selectedChurch.city}`}
            >
              <Phone size={17} aria-hidden="true" />
            </a>
          </div>
        </div>

        {coordinates ? (
          <iframe
            key={mapRefreshKey}
            className="native-location-map-frame"
            src={mapUrl}
            title={isRouteActive
              ? `Itinéraire en voiture vers l’église de ${selectedChurch.city}`
              : `Carte de l’église de ${selectedChurch.city}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        ) : (
          <div className="native-location-permission">
            <span className="native-location-permission-icon" aria-hidden="true">
              <LocateFixed size={25} />
            </span>
            <h3>Activez votre localisation</h3>
            <p>
              Votre position sert à calculer l’itinéraire vers l’église sélectionnée.
              Google Maps l’utilise dans la carte intégrée, sans quitter l’application.
            </p>
            <button
              type="button"
              className="native-location-action"
              onClick={locateDevice}
              disabled={isLoading}
            >
              <Navigation size={17} aria-hidden="true" />
              {isLoading ? "Recherche de votre position…" : "Me localiser"}
            </button>
            {errorMessage && <p className="native-location-error" role="alert">{errorMessage}</p>}
          </div>
        )}

        {coordinates && (
          <div className="native-location-map-actions">
            <button
              type="button"
              className={`native-location-route-action${isRouteActive ? " is-active" : ""}`}
              onClick={() => setIsRouteActive(true)}
              aria-pressed={isRouteActive}
            >
              <Route size={17} aria-hidden="true" />
              {isRouteActive ? "Itinéraire en voiture affiché" : "Afficher l’itinéraire"}
            </button>
            {isRouteActive && (
              <p className="native-location-route-hint">
                Google Maps affiche la durée estimée directement sur l’itinéraire.
              </p>
            )}
            <div className="native-location-map-footer">
              <span><span aria-hidden="true" />Position actuelle détectée</span>
              <button type="button" onClick={() => locateDevice(true)} disabled={isLoading}>
                <LocateFixed size={15} aria-hidden="true" />
                {isLoading ? "Recentrage…" : "Recentrer"}
              </button>
            </div>
          </div>
        )}
      </section>

      <a className="native-location-call" href={`tel:${selectedChurch.phoneLink}`}>
        <Phone size={17} aria-hidden="true" />
        Appeler l’église de {selectedChurch.city}
        <span>{selectedChurch.phone}</span>
      </a>
    </main>
  );
}

export default function LocationMap({ dark }) {
  if (Capacitor.getPlatform() === "android") {
    return <AndroidLocationMap dark={dark} />;
  }

  return <WebLocationMap dark={dark} />;
}

function WebLocationMap({ dark }) {
  const [selectedChurchId, setSelectedChurchId] = useState(CHURCHES[0].id);
  const [copyStatus, setCopyStatus] = useState("");
  const selectedChurch =
    CHURCHES.find((church) => church.id === selectedChurchId) || CHURCHES[0];
  const destination = `${selectedChurch.coordinates.latitude},${selectedChurch.coordinates.longitude}`;
  const mapUrl = `https://maps.google.com/maps?q=${destination}&output=embed`;
  const directionsUrl =
    `https://www.google.com/maps/dir/?api=1&destination=${destination}` +
    "&travelmode=driving";
  const visitMessage = [
    `Bonjour, je souhaite planifier une visite à l’assemblée EGC de ${selectedChurch.city}.`,
    `Adresse : ${selectedChurch.landmark}, ${selectedChurch.city}, République du Congo.`,
    `Horaires : ${selectedChurch.schedule}.`,
    "Pouvez-vous me confirmer les prochains rendez-vous et les modalités d’accueil ?",
  ].join("\n");
  const visitUrl = `https://wa.me/${selectedChurch.phoneLink.replace(/\D/g, "")}?text=${encodeURIComponent(visitMessage)}`;
  const shareMessage = [
    `${selectedChurch.title} — ${selectedChurch.city}`,
    selectedChurch.landmark,
    `Horaires : ${selectedChurch.schedule}`,
    `Itinéraire Google Maps : ${directionsUrl}`,
  ].join("\n");
  const shareSubject = `Itinéraire vers l’EGC à ${selectedChurch.city}`;
  const shareOptions = [
    {
      id: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
      icon: <FaWhatsapp size={18} aria-hidden="true" />,
    },
    {
      id: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(directionsUrl)}&quote=${encodeURIComponent(`${selectedChurch.title} — ${selectedChurch.city}, ${selectedChurch.landmark}`)}`,
      icon: <FaFacebookF size={18} aria-hidden="true" />,
    },
    {
      id: "gmail",
      label: "Gmail",
      href: `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(shareSubject)}&body=${encodeURIComponent(shareMessage)}`,
      icon: <SiGmail size={18} aria-hidden="true" />,
    },
  ];

  const copyLocation = async () => {
    const locationText = [
      `${selectedChurch.title} — ${selectedChurch.city}`,
      `${selectedChurch.landmark}, République du Congo`,
      `Horaires : ${selectedChurch.schedule}`,
      `Google Maps : ${directionsUrl}`,
    ].join("\n");

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(locationText);
      } else {
        const temporaryInput = document.createElement("textarea");
        temporaryInput.value = locationText;
        temporaryInput.setAttribute("readonly", "");
        temporaryInput.style.position = "fixed";
        temporaryInput.style.opacity = "0";
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        let copied;
        try {
          copied = document.execCommand("copy");
        } finally {
          temporaryInput.remove();
        }
        if (!copied) throw new Error("La copie du lien n’est pas prise en charge.");
      }
      setCopyStatus("Adresse et itinéraire copiés.");
    } catch (error) {
      console.error("Impossible de copier l’emplacement de l’assemblée :", error);
      setCopyStatus("Copie impossible. Choisissez une option de partage.");
    }
  };

  const selectChurch = (churchId) => {
    setSelectedChurchId(churchId);
    setCopyStatus("");
  };

  return (
    <main className={`locations-page${dark ? " is-dark" : ""}`}>
      <header className="locations-intro">
        <div className="locations-intro-backdrop" aria-hidden="true">
          <img src={welcomePhoto} alt="" />
        </div>
        <div className="locations-intro-content">
          <nav className="locations-intro-breadcrumb" aria-label="Fil d’Ariane">
            <Link to="/">Accueil</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Nos assemblées</span>
          </nav>
          <div className="locations-intro-copy">
            <span className="locations-eyebrow">ÉGLISE GLORIEUSE DU CHRIST</span>
            <h1>Nos assemblées</h1>
            <p>Choisissez une ville pour consulter l’adresse et préparer votre visite.</p>
          </div>
          <aside
            className="locations-intro-marker"
            aria-label="Trois villes : Brazzaville, Pointe-Noire et Oyo"
          >
            <span>3 VILLES</span>
            <strong>BRAZZAVILLE · POINTE-NOIRE · OYO</strong>
          </aside>
        </div>
      </header>

      <nav className="locations-chooser" aria-label="Choisir une assemblée">
        {CHURCHES.map((church) => (
          <button
            key={church.id}
            type="button"
            className={`locations-chooser-button${church.id === selectedChurchId ? " is-selected" : ""}`}
            onClick={() => selectChurch(church.id)}
            aria-pressed={church.id === selectedChurchId}
          >
            <MapPin size={16} aria-hidden="true" />
            {church.city}
          </button>
        ))}
      </nav>

      <section
        key={selectedChurch.id}
        className="locations-hero"
        aria-labelledby="locations-church-name"
      >
        <div className="locations-hero-copy">
          <span className="locations-eyebrow">BIENVENUE À L’EGC · ASSEMBLÉE LOCALE</span>
          <h2 id="locations-church-name">{selectedChurch.city}</h2>
          <p className="locations-church-title">{selectedChurch.title}</p>
          <div className="locations-address">
            <MapPin size={19} aria-hidden="true" />
            <div>
              <strong>{selectedChurch.landmark}</strong>
              <span>République du Congo</span>
            </div>
          </div>
          <div className="locations-schedule">
            <Clock3 size={17} aria-hidden="true" />
            <div>
              <span>HORAIRES DES CULTES</span>
              <strong>{selectedChurch.schedule}</strong>
            </div>
          </div>
          <div className="locations-hero-actions">
            <a
              className="locations-primary-button"
              href={visitUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={17} aria-hidden="true" />
              Planifier une visite
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
            <a
              className="locations-directions-button"
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={17} aria-hidden="true" />
              Itinéraire
            </a>
          </div>
          <a
            className="locations-phone-link"
            href={`tel:${selectedChurch.phoneLink}`}
          >
            <Phone size={16} aria-hidden="true" />
            Appeler : {selectedChurch.phone}
          </a>
        </div>
        <div className="locations-hero-image">
          <img
            src={welcomePhoto}
            alt="Assemblée réunie pendant un culte à l’Église Glorieuse du Christ"
          />
        </div>
      </section>

      <nav className="locations-breadcrumb" aria-label="Fil d’Ariane">
        <span>Nos assemblées</span>
        <span aria-hidden="true">›</span>
        <span>République du Congo</span>
        <span aria-hidden="true">›</span>
        <strong>{selectedChurch.city}</strong>
      </nav>

      <div className="locations-detail-grid">
        <section className="locations-hours-card" aria-labelledby="locations-hours-title">
          <div className="locations-section-heading">
            <Clock3 size={20} aria-hidden="true" />
            <div>
              <span>INFORMATIONS PRATIQUES</span>
              <h2 id="locations-hours-title">Cultes & accueil</h2>
            </div>
          </div>
          <p className="locations-hours-time"><strong>{selectedChurch.schedule}</strong></p>
          <p>{selectedChurch.scheduleNote}</p>
          <p className="locations-welcome-info">{selectedChurch.welcomeInfo}</p>
          <a href={`tel:${selectedChurch.phoneLink}`}>
            <Phone size={16} aria-hidden="true" />
            Confirmer par téléphone
          </a>
        </section>

        <section className="locations-map-card" aria-labelledby="locations-map-title">
          <div className="locations-map-heading">
            <div>
              <span>EMPLACEMENT</span>
              <h2 id="locations-map-title">{selectedChurch.city}</h2>
            </div>
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
              Itinéraire <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>
          <iframe
            key={selectedChurch.id}
            src={mapUrl}
            title={`Carte de l’Église Glorieuse du Christ à ${selectedChurch.city}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </section>
      </div>

      <section className="locations-share-card" aria-labelledby="locations-share-title">
        <div>
          <span className="locations-eyebrow">PARTAGER L’EMPLACEMENT</span>
          <h2 id="locations-share-title">Invitez quelqu’un à nous rejoindre</h2>
          <p>
            Le lien partagé ouvrira Google Maps avec l’itinéraire vers
            l’assemblée de {selectedChurch.city}.
          </p>
        </div>
        <div className="locations-share-actions">
          <button
            className="locations-share-button locations-copy-button"
            type="button"
            onClick={copyLocation}
          >
            <Copy size={17} aria-hidden="true" />
            <span>Copier le lien</span>
          </button>
          {shareOptions.map(({ id, label, href, icon }) => (
            <a
              key={id}
              className={`locations-share-button is-${id}`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Partager l’emplacement par ${label}`}
            >
              {icon}
              <span>{label}</span>
            </a>
          ))}
          <span className="locations-copy-status" role="status" aria-live="polite">
            {copyStatus}
          </span>
        </div>
      </section>

      <p className="locations-coordinate-note">
        Les repères disponibles sont utilisés pour ouvrir les coordonnées GPS
        directement dans Google Maps.
      </p>
    </main>
  );
}
