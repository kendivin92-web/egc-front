import { createElement, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDownToLine, ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import {
  FaAndroid,
  FaApple,
  FaFacebookF,
  FaGooglePlay,
  FaInstagram,
  FaYoutube,
} from "react-icons/fa";
import {
  ANDROID_APK_VARIANTS,
  ANDROID_MIN_VERSION,
  APP_STORE_URL,
  APP_VERSION,
  GOOGLE_PLAY_URL,
  getAndroidApkUrl,
} from "../services/appDownloads.js";
import egcLogo from "../assets/logoNew-transparent.png";
import eventPhoto from "../assets/worship-team-home.jpg";
import "./EgcFullScreenMenu.css";

const MENU_COLUMNS = [
  {
    label: "Notre Église",
    links: [
      { label: "À propos", to: "/about" },
      { label: "Nos valeurs", to: "/about#about-values-title" },
      { label: "Équipe pastorale", to: "/#equipe" },
      { label: "Nos assemblées", to: "/localisation" },
      { label: "Brazzaville", to: "/localisation" },
      { label: "Pointe-Noire", to: "/localisation" },
      { label: "Oyo", to: "/localisation" },
    ],
  },
  {
    label: "Ressources",
    links: [
      { label: "Lire la Bible", to: "/LectureBible" },
      { label: "Plan de lecture personnalisé", to: "/plan-lecture-personnalise" },
      { label: "Historique de lecture", to: "/Historique" },
      { label: "Mots d'encouragement", to: "/encouragement" },
      { label: "Témoignages", to: "/testimony" },
      { label: "Télécharger Android", to: "/telecharger", primary: true },
    ],
  },
  {
    label: "Vie & Direct",
    links: [
      { label: "Direct & Rediffusions", to: "/live" },
      { label: "Événements", to: "/events" },
      { label: "Actualités", to: "/events" },
      { label: "Formations", to: "/formations" },
      { label: "Faire un don", to: "/give", primary: true },
    ],
  },
];

const SOCIAL_LINKS = [
  { label: "YouTube", href: "https://youtube.com/@egliseglorieuseduchrist", icon: FaYoutube },
  { label: "Instagram", href: "https://www.instagram.com/egliseglorieuseduchrist/", icon: FaInstagram },
  { label: "Facebook", href: "https://www.facebook.com/egliseglorieuseduchrist/", icon: FaFacebookF },
];

export default function EgcMegaMenu({ open, onClose }) {
  const navigate = useNavigate();
  const closeButtonRef = useRef(null);
  const panelRef = useRef(null);
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let frameOne;
    let frameTwo;
    let closeTimer;

    if (open) {
      setMounted(true);
      setVisible(false);
      frameOne = window.requestAnimationFrame(() => {
        frameTwo = window.requestAnimationFrame(() => setVisible(true));
      });

      const previousActiveElement = document.activeElement;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);
      const handleKeyDown = (event) => {
        if (event.key === "Escape") {
          onClose();
          return;
        }

        if (event.key !== "Tab" || !panelRef.current) return;
        const focusable = panelRef.current.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      };

      document.addEventListener("keydown", handleKeyDown);
      return () => {
        window.clearTimeout(focusTimer);
        window.cancelAnimationFrame(frameOne);
        window.cancelAnimationFrame(frameTwo);
        document.removeEventListener("keydown", handleKeyDown);
        document.body.style.overflow = previousOverflow;
        if (previousActiveElement instanceof HTMLElement) previousActiveElement.focus();
      };
    }

    setVisible(false);
    closeTimer = window.setTimeout(() => setMounted(false), 500);
    return () => window.clearTimeout(closeTimer);
  }, [open, onClose]);

  if (!mounted) return null;

  const submitSearch = (event) => {
    event.preventDefault();
    const query = searchTerm.trim();
    onClose();
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
  };

  const menu = (
    <div id="egc-fullscreen-menu" className="egc-fullscreen-menu fixed inset-0 z-[120]">
      <button
        type="button"
        className={`egc-menu-backdrop absolute inset-0 bg-black/75 ${visible ? "is-visible" : ""}`}
        aria-label="Fermer le menu"
        onClick={onClose}
      />
      <div
        className={`egc-menu-panel absolute inset-x-0 top-0 max-h-[100svh] overflow-y-auto border-b border-white/15 bg-[#0D0D0D] text-white ${visible ? "is-visible" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="egc-menu-title"
        ref={panelRef}
      >
        <div className="mx-auto flex w-full max-w-[1500px] flex-col px-5 py-6 md:px-10 md:py-8">
          <div className="egc-menu-top flex flex-col gap-5 border-b border-white/15 pb-5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link to="/" aria-label="EGC — accueil" onClick={onClose}>
                <img className="h-14 w-auto" src={egcLogo} alt="EGC" />
              </Link>
              <form
                className="egc-menu-search flex min-h-11 items-center gap-3 border border-white/30 px-4"
                role="search"
                onSubmit={submitSearch}
              >
                <Search aria-hidden="true" size={18} strokeWidth={1.5} />
                <label className="sr-only" htmlFor="egc-menu-search">
                  Rechercher sur EGC
                </label>
                <input
                  id="egc-menu-search"
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Rechercher sur EGC..."
                />
              </form>
            </div>

            <div className="flex flex-wrap items-center gap-5 md:justify-end">
              <Link className="egc-menu-quick-link" to="/about" onClick={onClose}>À PROPOS</Link>
              <Link className="egc-menu-quick-link" to="/live" onClick={onClose}>DIRECT</Link>
              <Link className="egc-menu-quick-link" to="/LectureBible" onClick={onClose}>BIBLE</Link>
              <Link className="egc-menu-quick-link" to="/give" onClick={onClose}>FAIRE UN DON</Link>
              <Link className="egc-menu-quick-link" to="/telecharger" onClick={onClose}>APPLICATION</Link>
              <button
                ref={closeButtonRef}
                type="button"
                className="egc-menu-close grid size-12 place-items-center border border-white/15 bg-transparent text-white transition-colors duration-300 hover:border-[#C9A24D] hover:bg-[#C9A24D] hover:text-[#0D0D0D]"
                onClick={onClose}
                aria-label="Fermer le menu"
              >
                <X aria-hidden="true" size={28} strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-10 py-10 lg:grid-cols-12 lg:items-start lg:gap-12 lg:py-14">
            <section className="egc-menu-event group lg:col-span-5">
              <Link
                to="/live"
                className="relative block aspect-[16/10] overflow-hidden border border-white/15 bg-[#141414]"
                onClick={onClose}
              >
                <img
                  className="h-full w-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                  src={eventPhoto}
                  alt="Culte général de l'Église Glorieuse du Christ"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-5 p-6 md:p-8">
                  <span>
                    <small className="block text-[10px] font-semibold tracking-[0.25em] text-[#C9A24D]">
                      PROCHAIN TEMPS FORT
                    </small>
                    <strong className="mt-2 block text-[clamp(1.5rem,3vw,2.25rem)] font-extrabold leading-tight text-white">
                      Culte général EGC
                    </strong>
                  </span>
                  <span className="shrink-0 text-right text-xs font-semibold text-[#C9A24D]">
                    DIMANCHE<br />09:00
                  </span>
                </span>
              </Link>
            </section>

            <section className="egc-menu-navigation lg:col-span-7">
              <div className="flex flex-col gap-3 border-b border-white/25 pb-5 sm:flex-row sm:items-end sm:justify-between">
                <h2 id="egc-menu-title" className="text-[clamp(1.5rem,3vw,2.25rem)] font-extrabold tracking-[-0.04em] text-white">
                  Église Glorieuse du Christ
                </h2>
                <p className="text-sm text-[#A3A3A3]">
                  « Pour Dieu. Pour le peuple. Pour la ville. »
                </p>
              </div>

              <nav
                className="grid grid-cols-1 gap-8 pt-8 sm:grid-cols-2 lg:grid-cols-3"
                aria-label="Menu principal plein écran"
              >
                {MENU_COLUMNS.map((column) => (
                  <section key={column.label} className="egc-menu-column">
                    <h3 className="mb-5 text-[10px] font-semibold tracking-[0.25em] text-[#C9A24D]">
                      {column.label}
                    </h3>
                    <div className="grid gap-3">
                      {column.links.map((link) => (
                        <Link
                          key={`${column.label}-${link.label}`}
                          to={link.to}
                          className={`egc-menu-link relative w-fit font-semibold leading-tight text-white ${link.primary ? "egc-menu-donate mt-2 inline-flex min-h-11 items-center gap-2 border border-[#C9A24D] bg-[#C9A24D] px-4 py-2 text-[#0D0D0D] hover:bg-transparent hover:text-white" : "text-[clamp(1rem,1.5vw,1.25rem)]"}`}
                          onClick={onClose}
                        >
                          {link.label}
                          {link.primary && <ArrowRight aria-hidden="true" size={16} />}
                        </Link>
                      ))}
                    </div>
                  </section>
                ))}
              </nav>
            </section>
          </div>

          <section className="egc-menu-app-download" aria-labelledby="egc-menu-app-title">
            <div className="egc-menu-app-intro">
              <span className="egc-menu-app-icon" aria-hidden="true">
                {createElement(FaAndroid)}
              </span>
              <div>
                <span className="egc-menu-app-kicker">APPLICATION MOBILE EGC</span>
                <h3 id="egc-menu-app-title">Version {APP_VERSION} · Android {ANDROID_MIN_VERSION}+</h3>
                <p>
                  Bible, cultes en direct, À l’écoute de la Parole, événements,
                  formations, prière et témoignages.
                </p>
              </div>
            </div>

            <div className="egc-menu-apk-grid" aria-label="Téléchargements APK Android">
              {ANDROID_APK_VARIANTS.map((variant) => (
                <article className="egc-menu-apk-card" key={variant.architecture}>
                  <div className="egc-menu-apk-details">
                    <span className="egc-menu-apk-icon" aria-hidden="true">
                      {createElement(FaAndroid)}
                    </span>
                    <div>
                      <strong>{variant.name}</strong>
                      <small>{variant.architecture} · {variant.size}</small>
                    </div>
                  </div>
                  <a
                    className="egc-menu-apk-download"
                    href={getAndroidApkUrl(variant.fileName)}
                    download={variant.fileName}
                    aria-label={`Télécharger l’APK ${variant.name}`}
                  >
                    {createElement(ArrowDownToLine, { "aria-hidden": true, size: 16 })}
                    Télécharger
                  </a>
                </article>
              ))}
            </div>

            <div className="egc-menu-app-stores" aria-label="Boutiques d’applications">
              <a href={GOOGLE_PLAY_URL} target="_blank" rel="noreferrer">
                {createElement(FaGooglePlay, { "aria-hidden": true, size: 17 })}
                Google Play
                {createElement(ArrowUpRight, { "aria-hidden": true, size: 14 })}
              </a>
              <a href={APP_STORE_URL} target="_blank" rel="noreferrer">
                {createElement(FaApple, { "aria-hidden": true, size: 17 })}
                App Store
                {createElement(ArrowUpRight, { "aria-hidden": true, size: 14 })}
              </a>
              <p>La version iOS n’est pas encore publiée.</p>
            </div>
          </section>

          <div className="flex items-center justify-between border-t border-white/15 pt-5">
            <span className="text-xs text-[#A3A3A3]">EGC · Église Glorieuse du Christ</span>
            <div className="flex items-center gap-4">
              {SOCIAL_LINKS.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  className="egc-menu-social grid size-10 place-items-center border border-white/15 text-white transition-colors duration-300 hover:border-[#C9A24D] hover:text-[#C9A24D]"
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                >
                  <Icon aria-hidden="true" size={17} />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(menu, document.body);
}
