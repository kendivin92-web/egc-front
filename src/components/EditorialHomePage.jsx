import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Baby,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Download,
  MapPin,
  Menu,
  Navigation,
  Phone,
  Play,
  Send,
  X,
} from "lucide-react";
import { getNextDirectTime } from "../services/directCountdown.js";
import {
  ANDROID_APK_VARIANTS,
  ANDROID_MIN_VERSION,
  APP_STORE_URL,
  APP_VERSION,
  GOOGLE_PLAY_URL,
  getAndroidApkUrl,
} from "../services/appDownloads.js";
import anicetKimbaguiPortrait from "../assets/speakers/anicet-kimbagui.png";
import brazzavilleCityPhoto from "../assets/brazzaville-city.jpg";
import churchAssemblyPhoto from "../assets/egc-assembly.jpg";
import egcTransparentLogo from "../assets/egc-logo-static.png";
import egcFooterLogo from "../assets/logoNew-transparent.png";
import homeHeroPoster from "../assets/egc-home-hero-poster.png";
import marcSakalaPortrait from "../assets/speakers/marc-sakala.png";
import oyoCityPhoto from "../assets/oyo-city.jpg";
import pointeNoireCityPhoto from "../assets/pointe-noire-city.jpg";
import tonyNgomaPortrait from "../assets/speakers/pasteur-tony-ngoma.png";
import worshipTeamHomePhoto from "../assets/worship-team-home.jpg";
import prayerRequestPhoto from "../assets/prayer-request.jpg";
import testimonySectionPhoto from "../assets/testimony-healing.jpg";
import NextLiveCountdown from "./NextLiveCountdown.jsx";
import { ListeningToTheWord } from "./ListeningToTheWord.jsx";
import salvationPrayerPhoto from "../assets/home-prayer-service.jpg";
import { useScrollReveal } from "../useScrollReveal.js";
import "./EditorialHomePage.css";

const CAMPUS = [
  {
    id: "brazzaville",
    city: "Brazzaville",
    name: "Église principale",
    landmark: "Dix Maisons, en face de la station",
    phone: "+242 06 752 74 74",
    phoneLink: "+242067527474",
    image: brazzavilleCityPhoto,
    imageAlt: "Une grande tour au centre de Brazzaville",
  },
  {
    id: "pointe-noire",
    city: "Pointe-Noire",
    name: "Église Glorieuse du Christ",
    landmark: "En face de l’hôtel Elais",
    phone: "+242 04 473 94 94",
    phoneLink: "+242044739494",
    image: pointeNoireCityPhoto,
    imageAlt: "Une avenue animée de Pointe-Noire et ses bâtiments",
  },
  {
    id: "oyo",
    city: "Oyo",
    name: "Église Glorieuse du Christ",
    landmark: "Dans la grande mairie d’Oyo",
    phone: "+242 06 437 97 33",
    phoneLink: "+242064379733",
    image: oyoCityPhoto,
    imageAlt: "Vue aérienne de la ville d’Oyo et de ses environs",
  },
];

const LEADERS = [
  {
    name: "Marc Sakala",
    role: "Pasteur",
    description: "Enseignement biblique et encouragement de la communauté.",
    image: marcSakalaPortrait,
    alt: "Portrait éditorial d’un responsable d’église",
    bio: "Le pasteur Marc Sakala accompagne la communauté EGC par l’enseignement biblique et des paroles d’encouragement. Retrouvez également les ressources et messages proposés par l’Église dans ses espaces dédiés.",
  },
  {
    name: "Tony Ngoma",
    role: "Pasteur",
    description: "Au service de la vie et de la mission de l’Église.",
    image: tonyNgomaPortrait,
    alt: "Portrait du pasteur Tony Ngoma",
    bio: "Le pasteur Tony Ngoma fait partie des responsables de l’Église Glorieuse du Christ. Retrouvez les rencontres et les ressources de la communauté sur les espaces dédiés de l’EGC.",
    path: "/events",
    action: "Voir les événements",
  },
  {
    name: "Anicet Kimbangui",
    role: "Pasteur",
    description: "Au service de l’Église Glorieuse du Christ et de sa communauté.",
    image: anicetKimbaguiPortrait,
    alt: "Portrait du pasteur Anicet Kimbangui",
    bio: "Le pasteur Anicet Kimbangui fait partie de l’équipe pastorale de l’Église Glorieuse du Christ.",
  },
  {
    name: "Équipe de louange",
    role: "Louange & célébration",
    description: "Des voix et des musiciens au service des rassemblements.",
    image: worshipTeamHomePhoto,
    imageLayout: "landscape",
    alt: "L’équipe de louange de l’Église Glorieuse du Christ",
    bio: "L’équipe de louange participe à la vie des rassemblements EGC et met ses talents au service de la célébration. Découvrez les prochaines rencontres et les temps de culte sur la page des événements.",
    path: "/events",
    action: "Voir les événements",
  },
  {
    name: "Équipe pastorale",
    role: "Accompagnement & prière",
    eyebrow: "ACCOMPAGNEMENT & PRIÈRE",
    description: "Une équipe disponible pour écouter, prier et accompagner.",
    visual: "prayer",
    bio: "L’équipe pastorale se tient aux côtés des personnes et des familles de la communauté. Pour échanger ou partager un besoin de prière, vous pouvez joindre l’équipe depuis le formulaire de prière.",
    path: "/prayer",
    action: "Contacter l’équipe",
  },
];

const RESOURCES = {
  bible: {
    label: "Lecture biblique",
    title: "Un rendez-vous avec la Parole.",
    text: "Prenez le temps de lire, méditer et garder une trace de votre progression.",
    action: "Ouvrir la Bible",
    path: "/bible",
    Icon: BookOpen,
  },
  plan: {
    label: "Plan de lecture",
    title: "Avancer un jour à la fois.",
    text: "Retrouvez votre parcours de lecture et poursuivez-le à votre rythme.",
    action: "Découvrir le plan",
    path: "/PlanDeLecture",
    Icon: CalendarDays,
  },
  live: {
    label: "Direct & rediffusions",
    title: "Retrouver les messages.",
    text: "Suivez les cultes en direct ou retrouvez les prédications disponibles.",
    action: "Regarder les messages",
    path: "/live",
    Icon: Play,
  },
};

const SERVICE_SCHEDULE = [
  { countdownEnabled: true, directDay: "7", directTime: "09:00" },
];

const JOURNEY_STEPS = [
  {
    number: "01",
    eyebrow: "AVANT DE VENIR",
    title: "Vous êtes attendu.",
    text: "Une première visite peut poser beaucoup de questions. Vous pouvez venir simplement, à votre rythme, sans obligation ni inscription.",
    image: homeHeroPoster,
    alt: "Un rassemblement EGC dans une lumière chaleureuse",
  },
  {
    number: "02",
    eyebrow: "PENDANT LE CULTE",
    title: "Une célébration vivante.",
    text: "Louange, prière, enseignement biblique et accueil. Les chants sont projetés, les enfants sont accueillis et vous pouvez suivre chaque temps.",
    image: worshipTeamHomePhoto,
    alt: "L’équipe de louange de l’Église Glorieuse du Christ",
  },
  {
    number: "03",
    eyebrow: "APRÈS LA CÉLÉBRATION",
    title: "Rencontrer une famille.",
    text: "Restez quelques minutes, échangez avec une personne de l’accueil ou partagez un besoin. Vous n’avez pas à traverser cette étape seul.",
    image: testimonySectionPhoto,
    alt: "Une communauté réunie pendant un temps d’église",
  },
  {
    number: "04",
    eyebrow: "POURSUIVRE AVEC DIEU",
    title: "Grandir, jour après jour.",
    text: "Bible, plans de lecture, direct, formations, prières et témoignages vous accompagnent après votre visite, partout où vous êtes.",
    image: salvationPrayerPhoto,
    alt: "Un temps de prière et de communion",
  },
];

const CAMPUS_STEPS = [
  {
    number: "01",
    city: "Brazzaville",
    title: "Église principale",
    eyebrow: "DIX MAISONS",
    text: "L’assemblée principale EGC à Brazzaville, en face de la station, avec le culte du dimanche à 09:00.",
    image: brazzavilleCityPhoto,
    alt: "Vue de Brazzaville",
    phone: "+242 06 752 74 74",
    address: "Dix Maisons, en face de la station",
  },
  {
    number: "02",
    city: "Pointe-Noire",
    title: "Église Glorieuse du Christ",
    eyebrow: "EN FACE DE L’HÔTEL ELAIS",
    text: "Retrouvez l’assemblée EGC de Pointe-Noire, en face de l’hôtel Elais, pour célébrer et grandir ensemble.",
    image: pointeNoireCityPhoto,
    alt: "Vue de Pointe-Noire",
    phone: "+242 04 473 94 94",
    address: "En face de l’hôtel Elais",
  },
  {
    number: "03",
    city: "Oyo",
    title: "Église Glorieuse du Christ",
    eyebrow: "GRANDE MAIRIE D’OYO",
    text: "L’assemblée EGC d’Oyo vous accueille dans la grande mairie d’Oyo pour les cultes et les rencontres.",
    image: oyoCityPhoto,
    alt: "Vue de la ville d’Oyo",
    phone: "+242 06 437 97 33",
    address: "Dans la grande mairie d’Oyo",
  },
  {
    number: "04",
    city: "Toutes les assemblées",
    title: "Une Église près de vous.",
    eyebrow: "BRAZZAVILLE · POINTE-NOIRE · OYO",
    text: "Choisissez votre assemblée, vérifiez les informations pratiques et préparez votre première visite.",
    image: churchAssemblyPhoto,
    alt: "Une assemblée EGC réunie",
    phone: "",
    address: "",
  },
];

const EGC_UNIVERSES = [
  {
    title: "EGC Louange",
    category: "Ministère",
    domain: "Louange",
    approach: "Célébration",
    design: "Vivante",
    description: "Des voix, des musiciens et des temps de célébration au service de l’Église.",
    image: worshipTeamHomePhoto,
    alt: "L’équipe de louange EGC",
    path: "/events",
  },
  {
    title: "Église Horizon",
    category: "Concept EGC",
    domain: "Communauté",
    approach: "Éditoriale",
    design: "Sur mesure",
    description: "Une lecture ouverte qui met les rencontres, les lieux et les personnes au premier plan.",
    image: churchAssemblyPhoto,
    alt: "Une assemblée EGC réunie",
    path: "/localisation",
  },
  {
    title: "EGC Équipement",
    category: "Ressources",
    domain: "Foi quotidienne",
    approach: "Pratique",
    design: "Accessible",
    description: "Bible, plans de lecture, direct, formations et encouragements pour grandir chaque jour.",
    image: salvationPrayerPhoto,
    alt: "Un temps de prière EGC",
    path: "/bible",
  },
  {
    title: "EGC Direct",
    category: "Médias",
    domain: "Enseignement",
    approach: "Immersive",
    design: "Connexion",
    description: "Retrouver les messages, suivre les cultes et rester connecté à la vie de l’Église.",
    image: testimonySectionPhoto,
    alt: "Une assemblée EGC pendant un séminaire",
    path: "/live",
  },
];

const WORSHIP_STEPS = [
  {
    number: "01",
    eyebrow: "AVANT LE CULTE",
    title: "Arriver en confiance.",
    text: "Choisissez votre assemblée, vérifiez l’adresse et préparez votre venue. Une équipe vous accueille dès votre arrivée.",
  },
  {
    number: "02",
    eyebrow: "PENDANT LE CULTE",
    title: "Participer à votre rythme.",
    text: "Louange, prière, enseignement biblique, accueil des enfants et temps d’échange. Vous pouvez suivre chaque moment.",
  },
  {
    number: "03",
    eyebrow: "APRÈS LE CULTE",
    title: "Rester en communion.",
    text: "Rencontrez l’équipe, partagez un besoin, demandez la prière ou poursuivez avec Bible, direct et formations.",
  },
];

const DEFAULT_SPEAKER_TONE = {
  tone: "#687d75",
  rgb: "104, 125, 117",
  darkRgb: "57, 69, 64",
  text: "#ffffff",
};

function rgbToHex(red, green, blue) {
  return `#${[red, green, blue].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
}

function getRelativeLuminance(red, green, blue) {
  const channels = [red, green, blue].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return (0.2126 * channels[0]) + (0.7152 * channels[1]) + (0.0722 * channels[2]);
}

function analyzeSpeakerTone(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 24;
      canvas.height = 24;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        resolve(DEFAULT_SPEAKER_TONE);
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let index = 0; index < pixels.length; index += 16) {
        const alpha = pixels[index + 3];
        if (alpha < 128) continue;
        red += pixels[index];
        green += pixels[index + 1];
        blue += pixels[index + 2];
        count += 1;
      }
      if (!count) {
        resolve(DEFAULT_SPEAKER_TONE);
        return;
      }
      const averageRed = red / count;
      const averageGreen = green / count;
      const averageBlue = blue / count;
      const luminance = getRelativeLuminance(averageRed, averageGreen, averageBlue);
      const darkRed = averageRed * 0.55;
      const darkGreen = averageGreen * 0.55;
      const darkBlue = averageBlue * 0.55;
      resolve({
        tone: rgbToHex(averageRed, averageGreen, averageBlue),
        rgb: `${Math.round(averageRed)}, ${Math.round(averageGreen)}, ${Math.round(averageBlue)}`,
        darkRgb: `${Math.round(darkRed)}, ${Math.round(darkGreen)}, ${Math.round(darkBlue)}`,
        text: luminance > 0.55 ? "#0d0d0d" : "#ffffff",
      });
    };
    image.onerror = () => {
      console.error("Unable to analyze the speaker portrait color:", src);
      resolve(DEFAULT_SPEAKER_TONE);
    };
    image.src = src;
  });
}

const FAQS = [
  {
    question: "Que se passe-t-il pendant un premier culte ?",
    answer: "Vous pouvez arriver quelques minutes avant 09:00, être accueilli par une personne de l’équipe et choisir une place libre. La célébration comprend la louange, la prière, un enseignement biblique et un temps d’échange. Vous pouvez participer à votre rythme.",
  },
  {
    question: "Dois-je m’inscrire avant de venir ?",
    answer: "Non. Vous pouvez venir directement à l’assemblée de votre choix. Pour préparer une visite avec un accompagnement particulier, utilisez la page Préparer ma visite ou appelez l’assemblée.",
  },
  {
    question: "Comment trouver l’assemblée la plus proche ?",
    answer: "La page Lieux présente Brazzaville, Pointe-Noire et Oyo avec les adresses, les téléphones et les itinéraires. Les horaires sont à confirmer auprès de chaque assemblée avant votre déplacement.",
  },
  {
    question: "Puis-je venir avec mes enfants ?",
    answer: "Oui. Les familles sont accueillies. Pour connaître les modalités d’accueil des enfants pendant le culte, appelez l’assemblée avant votre première visite.",
  },
  {
    question: "Comment demander une prière ?",
    answer: "Vous pouvez utiliser le formulaire de demande de prière sur le site. Votre message est reçu par l’équipe EGC, qui vous accompagne avec écoute, discrétion et bienveillance.",
  },
];

function Dialog({ title, onClose, children, className = "" }) {
  const dialogRef = useRef(null);
  const suppressCloseRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    dialog.showModal();
    return () => {
      if (dialog.open) {
        suppressCloseRef.current = true;
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`editorial-dialog ${className}`}
      aria-labelledby="editorial-dialog-title"
      onClose={() => {
        if (suppressCloseRef.current) {
          suppressCloseRef.current = false;
          return;
        }
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="editorial-dialog-inner">
        <button
          type="button"
          className="editorial-dialog-close"
          aria-label="Fermer la fenêtre"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
        <h2 id="editorial-dialog-title">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export default function EditorialHomePage({ announcements = [] }) {
  const navigate = useNavigate();
  const pageRef = useRef(null);
  const menuRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const resourceVisualRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeResource, setActiveResource] = useState("bible");
  const [selectedLeader, setSelectedLeader] = useState(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventSubmitted, setEventSubmitted] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [frequency, setFrequency] = useState("ponctuel");
  const [otherFrequency, setOtherFrequency] = useState("trimestriel");
  const [fund, setFund] = useState("eglise");
  const [amount, setAmount] = useState("5000");
  const [donError, setDonError] = useState("");
  const [donPrepared, setDonPrepared] = useState(false);
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const [newsletterError, setNewsletterError] = useState("");
  const [activeJourney, setActiveJourney] = useState(0);
  const [activeCampusStep, setActiveCampusStep] = useState(0);
  const [activeSpeaker, setActiveSpeaker] = useState(0);
  const [speakerTone, setSpeakerTone] = useState(DEFAULT_SPEAKER_TONE);
  const journeyRef = useRef(null);
  const journeyVisualRef = useRef(null);
  const campusJourneyRef = useRef(null);
  const campusVisualRef = useRef(null);
  const speakerJourneyRef = useRef(null);
  const speakerVisualRef = useRef(null);
  const activeResourceData = RESOURCES[activeResource];

  useScrollReveal(pageRef);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 80);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    let active = true;
    const src = LEADERS[activeSpeaker].image || prayerRequestPhoto;
    analyzeSpeakerTone(src).then((tone) => {
      if (active) setSpeakerTone(tone);
    });
    return () => {
      active = false;
    };
  }, [activeSpeaker]);

  useEffect(() => {
    let frame = 0;
    const updateSpeakerJourney = () => {
      frame = 0;
      const section = speakerJourneyRef.current;
      const visual = speakerVisualRef.current;
      if (!section || !visual) return;
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, (window.scrollY - sectionTop) / scrollable));
      const localScroll = Math.max(0, window.scrollY - sectionTop);
      const nextSpeaker = Math.min(
        LEADERS.length - 1,
        Math.floor(localScroll / window.innerHeight),
      );
      setActiveSpeaker((current) => current === nextSpeaker ? current : nextSpeaker);
      const localProgress = (localScroll % window.innerHeight) / window.innerHeight;
      visual.style.setProperty("--speaker-rotate", `${-14 + progress * 28}deg`);
      visual.style.setProperty("--speaker-pitch", `${6 - progress * 12}deg`);
      visual.style.setProperty("--speaker-depth", `${42 + progress * 55}px`);
      visual.style.setProperty("--speaker-progress", `${progress * 100}%`);
    };
    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateSpeakerJourney);
    };
    updateSpeakerJourney();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (
        !resourceVisualRef.current ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      const bounds = resourceVisualRef.current.getBoundingClientRect();
      const offset = Math.max(-28, Math.min(28, (window.innerHeight - bounds.top) * 0.035));
      resourceVisualRef.current.style.setProperty("--resource-parallax", `${offset}px`);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    let frame = 0;
    const updateJourney = () => {
      frame = 0;
      const section = journeyRef.current;
      const visual = journeyVisualRef.current;
      if (!section || !visual || window.matchMedia("(max-width: 760px)").matches) return;
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, (window.scrollY - sectionTop) / scrollable));
      const nextStep = Math.min(JOURNEY_STEPS.length - 1, Math.floor(progress * JOURNEY_STEPS.length));
      setActiveJourney((current) => current === nextStep ? current : nextStep);
      visual.style.setProperty("--journey-rotate", `${-18 + progress * 36}deg`);
      visual.style.setProperty("--journey-pitch", `${8 - progress * 16}deg`);
      visual.style.setProperty("--journey-depth", `${55 + progress * 65}px`);
      visual.style.setProperty("--journey-progress", `${progress * 100}%`);
    };
    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateJourney);
    };
    updateJourney();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    const updateCampusJourney = () => {
      frame = 0;
      const section = campusJourneyRef.current;
      const visual = campusVisualRef.current;
      if (!section || !visual || window.matchMedia("(max-width: 760px)").matches) return;
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, (window.scrollY - sectionTop) / scrollable));
      const nextStep = Math.min(CAMPUS_STEPS.length - 1, Math.floor(progress * CAMPUS_STEPS.length));
      setActiveCampusStep((current) => current === nextStep ? current : nextStep);
      visual.style.setProperty("--campus-journey-rotate", `${-18 + progress * 36}deg`);
      visual.style.setProperty("--campus-journey-pitch", `${8 - progress * 16}deg`);
      visual.style.setProperty("--campus-journey-depth", `${55 + progress * 65}px`);
      visual.style.setProperty("--campus-journey-progress", `${progress * 100}%`);
    };
    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateCampusJourney);
    };
    updateCampusJourney();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const dialog = menuRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, [menuOpen]);

  const countdownTarget = getNextDirectTime(
    announcements.length ? announcements : SERVICE_SCHEDULE,
    now,
  );
  const eventDate = countdownTarget
    ? new Intl.DateTimeFormat("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "Africa/Brazzaville",
      }).format(countdownTarget)
    : "Chaque dimanche";

  const closeMenu = () => {
    setMenuOpen(false);
    if (menuRef.current?.open) menuRef.current.close();
    menuTriggerRef.current?.focus();
  };

  const tiltJourneyCard = (event) => {
    if (
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    event.currentTarget.style.setProperty("--journey-pointer-x", `${y * -3.5}deg`);
    event.currentTarget.style.setProperty("--journey-pointer-y", `${x * 4.5}deg`);
  };

  const resetJourneyCard = (event) => {
    event.currentTarget.style.setProperty("--journey-pointer-x", "0deg");
    event.currentTarget.style.setProperty("--journey-pointer-y", "0deg");
  };

  const submitDonation = (event) => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 500) {
      setDonError("Saisissez un montant d’au moins 500 FCFA.");
      setDonPrepared(false);
      return;
    }
    setDonError("");
    setDonPrepared(true);
  };

  const submitNewsletter = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNewsletterError("Saisissez une adresse e-mail valide.");
      setNewsletterMessage("");
      return;
    }
    setNewsletterError("");
    setNewsletterMessage(
      "Adresse validée. La newsletter sera activée dès que le service d’envoi sera connecté.",
    );
    event.currentTarget.reset();
  };

  const submitEventRegistration = (event) => {
    event.preventDefault();
    setEventSubmitted(true);
  };

  const scrollToSection = (id) => {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    document.getElementById(id)?.scrollIntoView({ behavior });
    closeMenu();
  };

  const tiltCampusCard = (event) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const card = event.currentTarget;
    const bounds = card.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    card.style.setProperty("--campus-tilt-x", `${y * -8}deg`);
    card.style.setProperty("--campus-tilt-y", `${x * 10}deg`);
  };

  const resetCampusCard = (event) => {
    event.currentTarget.style.setProperty("--campus-tilt-x", "0deg");
    event.currentTarget.style.setProperty("--campus-tilt-y", "0deg");
  };

  const tiltCampusJourney = (event) => {
    if (
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    event.currentTarget.style.setProperty("--campus-pointer-x", `${y * -3.5}deg`);
    event.currentTarget.style.setProperty("--campus-pointer-y", `${x * 4.5}deg`);
  };

  const resetCampusJourney = (event) => {
    event.currentTarget.style.setProperty("--campus-pointer-x", "0deg");
    event.currentTarget.style.setProperty("--campus-pointer-y", "0deg");
  };

  return (
    <div className="editorial-site" ref={pageRef}>
      <a className="editorial-skip-link" href="#contenu">
        Aller au contenu
      </a>

      <header className={`editorial-header${scrolled ? " is-scrolled" : ""}`}>
        <div className="editorial-header-inner mx-auto flex max-w-7xl items-center justify-between px-5 md:px-10">
          <a className="editorial-brand" href="#accueil" aria-label="EGC — Accueil">
            <img className="editorial-brand-logo" src={egcTransparentLogo} alt="" />
          </a>
          <nav className="editorial-desktop-nav" aria-label="Navigation principale">
            <a href="#maison">À propos</a>
            <a href="#lieux">Lieux</a>
            <a href="#evenement">Événements</a>
            <a href="#ressources">Ressources</a>
          </nav>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="editorial-give-link hidden sm:inline-flex"
              onClick={() => scrollToSection("donner")}
            >
              Donner
            </button>
            <button
              ref={menuTriggerRef}
              type="button"
              className="editorial-menu-trigger"
              aria-label="Ouvrir le menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={21} aria-hidden="true" />
              <span className="hidden md:inline">Menu</span>
            </button>
          </div>
        </div>
      </header>

      <dialog
        ref={menuRef}
        className="editorial-menu-dialog"
        aria-labelledby="editorial-menu-title"
        onClose={() => {
          setMenuOpen(false);
          menuTriggerRef.current?.focus();
        }}
      >
        <div className="editorial-menu-inner">
          <div className="editorial-menu-top">
            <a href="#accueil" className="editorial-brand" onClick={closeMenu}>
              <img className="editorial-menu-brand-logo" src={egcFooterLogo} alt="" />
            </a>
            <div className="editorial-menu-top-actions">
              <button
                type="button"
                className="editorial-menu-download-top"
                onClick={() => {
                  closeMenu();
                  navigate("/telecharger");
                }}
              >
                <Download size={16} aria-hidden="true" />
                <span>Télécharger</span>
              </button>
              <button
                type="button"
                className="editorial-menu-close"
                aria-label="Fermer le menu"
                onClick={closeMenu}
              >
                <X size={22} aria-hidden="true" />
                <span>Fermer</span>
              </button>
            </div>
          </div>
          <h2 id="editorial-menu-title" className="sr-only">
            Menu de navigation
          </h2>
          <div className="editorial-menu-columns">
            <section>
              <span className="editorial-eyebrow">01 — NOTRE MAISON</span>
              <h3>Découvrir EGC</h3>
              <ul>
                <li><button type="button" onClick={() => scrollToSection("maison")}>Notre histoire</button></li>
                <li><button type="button" onClick={() => scrollToSection("maison")}>Nos convictions</button></li>
                <li><button type="button" onClick={() => scrollToSection("equipe")}>Notre équipe</button></li>
                <li><button type="button" onClick={() => navigate("/impact-groups")}>Servir avec nous</button></li>
              </ul>
            </section>
            <section>
              <span className="editorial-eyebrow">02 — LIEUX & CAMPUS</span>
              <h3>Une église près de vous</h3>
              <ul>
                {CAMPUS.map((campus) => (
                  <li key={campus.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCampusStep(CAMPUS.findIndex((item) => item.id === campus.id));
                        scrollToSection("lieux");
                      }}
                    >
                      {campus.city}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <span className="editorial-eyebrow">03 — MINISTÈRES & MOUVEMENT</span>
              <h3>Grandir ensemble</h3>
              <ul>
                <li><button type="button" onClick={() => scrollToSection("equipe")}>EGC Louange</button></li>
                <li><button type="button" onClick={() => scrollToSection("ressources")}>EGC Équipement</button></li>
                <li><button type="button" onClick={() => navigate("/events")}>Rencontres & événements</button></li>
                <li><button type="button" onClick={() => scrollToSection("ressources")}>Ressources & médias</button></li>
                <li><button type="button" onClick={() => scrollToSection("demande-priere")}>Demande de prière</button></li>
                <li><button type="button" onClick={() => scrollToSection("temoignages")}>Témoignages</button></li>
                <li><button type="button" onClick={() => scrollToSection("priere-du-salut")}>Prière du salut</button></li>
              </ul>
            </section>
          </div>
          <section className="editorial-menu-app-download" aria-labelledby="editorial-menu-app-title">
            <div className="editorial-menu-app-intro">
              <span className="editorial-menu-app-kicker">APPLICATION MOBILE EGC</span>
              <h3 id="editorial-menu-app-title">
                Version {APP_VERSION} · Android {ANDROID_MIN_VERSION}+
              </h3>
              <p>
                Bible, cultes en direct, À l’écoute de la Parole, événements,
                formations, prière et témoignages.
              </p>
            </div>
            <div className="editorial-menu-apk-grid" aria-label="Téléchargements APK Android">
              {ANDROID_APK_VARIANTS.map((variant) => (
                <article className="editorial-menu-apk-card" key={variant.architecture}>
                  <strong>{variant.name}</strong>
                  <span>{variant.architecture} · {variant.size}</span>
                  <a
                    href={getAndroidApkUrl(variant.fileName)}
                    download={variant.fileName}
                    aria-label={`Télécharger l’APK ${variant.name}`}
                  >
                    <Download size={15} aria-hidden="true" />
                    Télécharger
                  </a>
                </article>
              ))}
            </div>
            <div className="editorial-menu-app-stores">
              <a href={GOOGLE_PLAY_URL} target="_blank" rel="noreferrer">Google Play</a>
              <a href={APP_STORE_URL} target="_blank" rel="noreferrer">App Store</a>
              <span>La version iOS n’est pas encore publiée.</span>
            </div>
          </section>
          <div className="editorial-menu-bottom">
            <span>Croître jusqu’à manifester Christ dans sa plénitude.</span>
            <button type="button" onClick={() => navigate("/visiteurs")}>
              Préparer ma visite <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </dialog>

      <main id="contenu">
        <section id="accueil" className="editorial-hero" aria-labelledby="hero-title">
          <div className="editorial-hero-media" aria-hidden="true">
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster={homeHeroPoster}
            >
              <source src="/egc-home-hero.mp4" type="video/mp4" />
            </video>
          </div>
          <div className="editorial-hero-content mx-auto flex w-full max-w-7xl flex-col items-center px-5 text-center md:px-10">
            <p className="editorial-kicker">Croître jusqu’à manifester Christ dans sa plénitude.</p>
            <h1 id="hero-title">
              <span>Une place pour</span>
              <span className="editorial-gold">grandir ensemble.</span>
            </h1>
            <p className="editorial-hero-intro">
              L’Église Glorieuse du Christ. Une famille, une foi vivante, au cœur de nos villes.
            </p>
            <div className="editorial-event-chip">
              <span className="editorial-live-dot" aria-hidden="true" />
              <span>PROCHAIN RENDEZ-VOUS EGC</span>
              <span aria-hidden="true">·</span>
              <strong>Chaque dimanche · 09:00</strong>
            </div>
            <div className="editorial-hero-actions">
              <a className="editorial-button editorial-button-light" href="#lieux">
                Choisir un lieu <ArrowDownRight size={17} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="editorial-button editorial-button-outline"
                onClick={() => navigate("/live")}
              >
                <Play size={15} aria-hidden="true" /> Regarder en direct
              </button>
            </div>
          </div>
          <a className="editorial-scroll-cue" href="#maison" aria-label="Découvrir EGC">
            <span>Défiler pour découvrir</span>
            <ChevronDown size={16} aria-hidden="true" />
          </a>
          <span className="editorial-hero-index" aria-hidden="true">01 / 06</span>
        </section>

        <section id="maison" className="editorial-manifesto editorial-section">
          <div className="editorial-reading-width mx-auto px-5 md:px-8" data-reveal>
            <span className="editorial-eyebrow editorial-dark-eyebrow">BIENVENUE À L’EGC</span>
            <h2>
              L’Évangile au centre.
              <br />
              Jésus, toujours l’histoire principale.
            </h2>
            <p>
              Bienvenue dans un lieu où l’Évangile est au centre et où Jésus est toujours
              l’histoire principale. À Brazzaville, Pointe-Noire, Oyo et partout où la vie
              nous rassemble, nous voulons grandir dans la foi et aimer notre prochain.
            </p>
            <a className="editorial-arrow-link" href="/about">
              En savoir plus <ArrowRight size={17} aria-hidden="true" />
            </a>
            <span className="editorial-manifesto-mark" aria-hidden="true">EGC</span>
          </div>
        </section>

        <section id="premiere-visite" className="editorial-journey editorial-section" ref={journeyRef}>
          <div className="editorial-journey-heading mx-auto max-w-7xl px-5 md:px-10" data-reveal>
            <div>
              <span className="editorial-eyebrow editorial-dark-eyebrow">UNE PREMIÈRE VISITE SIMPLE</span>
              <h2>Vous savez où aller.<br />Vous savez quoi attendre.</h2>
            </div>
            <p>Défilez pour découvrir le parcours d’une personne qui vient à l’Église pour la première fois.</p>
          </div>
          <div className="editorial-journey-shell mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-journey-sticky">
              <div className="editorial-journey-float">
              <div
                className="editorial-journey-visual"
                ref={journeyVisualRef}
                onPointerMove={tiltJourneyCard}
                onPointerLeave={resetJourneyCard}
              >
                <span className="editorial-journey-depth-layer is-back" aria-hidden="true" />
                <span className="editorial-journey-depth-layer is-middle" aria-hidden="true" />
                <span className="editorial-journey-depth-layer is-front" aria-hidden="true" />
                <div className="editorial-journey-browser-bar" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <strong>egliseglorieuseduchrist / première visite</strong>
                </div>
                {JOURNEY_STEPS.map((step, index) => (
                  <img
                    key={step.number}
                    src={step.image}
                    alt={index === activeJourney ? step.alt : ""}
                    aria-hidden={index !== activeJourney}
                    className={index === activeJourney ? "is-active" : ""}
                    loading="lazy"
                  />
                ))}
                <div className="editorial-journey-shade" aria-hidden="true" />
                <div
                  className="editorial-journey-visual-copy"
                  aria-live="polite"
                  key={activeJourney}
                >
                  <span>{JOURNEY_STEPS[activeJourney].number} / 04</span>
                  <strong>{JOURNEY_STEPS[activeJourney].title}</strong>
                  <small>{JOURNEY_STEPS[activeJourney].eyebrow}</small>
                </div>
                <div className="editorial-journey-progress" aria-hidden="true">
                  {JOURNEY_STEPS.map((step) => (
                    <span key={step.number} />
                  ))}
                  <i />
                </div>
              </div>
              </div>
            </div>
            <div className="editorial-journey-steps">
              {JOURNEY_STEPS.map((step, index) => (
                <article
                  key={step.number}
                  className={`editorial-journey-step${index === activeJourney ? " is-active" : ""}`}
                  aria-current={index === activeJourney ? "step" : undefined}
                >
                  <span className="editorial-journey-step-number">{step.number}</span>
                  <span className="editorial-eyebrow editorial-dark-eyebrow">{step.eyebrow}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                  <div className="editorial-journey-mobile-image">
                    <img src={step.image} alt={step.alt} loading="lazy" />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="univers-egc" className="editorial-univers editorial-section">
          <div className="mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-univers-heading" data-reveal>
              <div>
                <span className="editorial-eyebrow editorial-dark-eyebrow">EXPLORER LES UNIVERS EGC</span>
                <h2>Une Église.<br />Plusieurs façons de grandir.</h2>
              </div>
              <p>
                Louange, communauté, ressources et médias réunis dans une même
                expérience éditoriale, pensée pour votre première visite et votre quotidien.
              </p>
            </div>
            <div className="editorial-univers-grid">
              {EGC_UNIVERSES.map((universe, index) => (
                <article
                  className="editorial-univers-card"
                  key={universe.title}
                  data-reveal
                  style={{ "--reveal-delay": `${index * 90}ms` }}
                  onPointerMove={tiltCampusCard}
                  onPointerLeave={resetCampusCard}
                >
                  <button
                    type="button"
                    className="editorial-univers-card-link"
                    onClick={() => navigate(universe.path)}
                    aria-label={`Découvrir ${universe.title}`}
                  >
                    <span className="editorial-univers-image">
                      <img src={universe.image} alt={universe.alt} loading="lazy" />
                      <span className="editorial-univers-category">{universe.category}</span>
                      <span className="editorial-univers-index">0{index + 1}</span>
                    </span>
                    <span className="editorial-univers-copy">
                      <span className="editorial-eyebrow editorial-dark-eyebrow">{universe.domain}</span>
                      <strong>{universe.title}</strong>
                      <span className="editorial-univers-description">{universe.description}</span>
                      <span className="editorial-univers-meta">
                        <span><small>Univers</small>{universe.domain}</span>
                        <span><small>Approche</small>{universe.approach}</span>
                        <span><small>Design</small>{universe.design}</span>
                      </span>
                      <span className="editorial-univers-action">
                        Découvrir <ArrowUpRight size={17} aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="avant-pendant-apres" className="editorial-worship-flow editorial-section">
          <div className="editorial-worship-flow-shell mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-worship-flow-sticky" data-reveal>
              <span className="editorial-eyebrow editorial-dark-eyebrow">LE RYTHME D’UNE RENCONTRE</span>
              <h2>Avant, pendant<br />et après le culte.</h2>
              <p>
                Une première visite devient simple lorsque vous savez où aller,
                quoi attendre et comment poursuivre après la célébration.
              </p>
              <button type="button" className="editorial-arrow-link" onClick={() => navigate("/visiteurs")}>
                Préparer ma visite <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
            <div className="editorial-worship-flow-steps">
              {WORSHIP_STEPS.map((step, index) => (
                <article
                  className="editorial-worship-flow-step"
                  key={step.number}
                  data-reveal
                  style={{ "--reveal-delay": `${index * 80}ms` }}
                >
                  <span>{step.number}</span>
                  <div>
                    <small>{step.eyebrow}</small>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="lieux" className="editorial-locations editorial-section" ref={campusJourneyRef}>
          <div className="mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-section-heading" data-reveal>
              <div>
                <span className="editorial-eyebrow editorial-dark-eyebrow">SE RENCONTRER EN VRAI</span>
                <h2>Une place près de chez vous.</h2>
              </div>
              <p>Choisissez votre assemblée et préparez votre première visite.</p>
            </div>
            <div className="editorial-campus-journey-shell">
              <div className="editorial-campus-journey-sticky">
                <div className="editorial-campus-journey-float">
                <div
                  className="editorial-campus-journey-visual"
                  ref={campusVisualRef}
                  onPointerMove={tiltCampusJourney}
                  onPointerLeave={resetCampusJourney}
                >
                  <span className="editorial-campus-depth-layer is-back" aria-hidden="true" />
                  <span className="editorial-campus-depth-layer is-middle" aria-hidden="true" />
                  <span className="editorial-campus-depth-layer is-front" aria-hidden="true" />
                  <div className="editorial-campus-browser-bar" aria-hidden="true">
                    <span /><span /><span />
                    <strong>egliseglorieuseduchrist / {CAMPUS_STEPS[activeCampusStep].city.toLowerCase()}</strong>
                  </div>
                  {CAMPUS_STEPS.map((step, index) => (
                    <img
                      key={step.number}
                      src={step.image}
                      alt={index === activeCampusStep ? step.alt : ""}
                      aria-hidden={index !== activeCampusStep}
                      className={index === activeCampusStep ? "is-active" : ""}
                      loading="lazy"
                    />
                  ))}
                  <div className="editorial-campus-journey-shade" aria-hidden="true" />
                  <div className="editorial-campus-journey-copy" key={activeCampusStep} aria-live="polite">
                    <span>{CAMPUS_STEPS[activeCampusStep].number} / 04</span>
                    <strong>{CAMPUS_STEPS[activeCampusStep].city}</strong>
                    <small>{CAMPUS_STEPS[activeCampusStep].eyebrow}</small>
                  </div>
                  <div className="editorial-campus-journey-progress" aria-hidden="true">
                    {CAMPUS_STEPS.map((step) => <span key={step.number} />)}
                    <i />
                  </div>
                </div>
                </div>
              </div>
              <div className="editorial-campus-journey-steps">
                {CAMPUS_STEPS.map((step, index) => (
                  <article
                    key={step.number}
                    className={`editorial-campus-journey-step${index === activeCampusStep ? " is-active" : ""}`}
                    aria-current={index === activeCampusStep ? "step" : undefined}
                  >
                    <span className="editorial-campus-journey-number">{step.number}</span>
                    <span className="editorial-eyebrow editorial-dark-eyebrow">{step.eyebrow}</span>
                    <h3>{step.city}</h3>
                    <strong>{step.title}</strong>
                    <p>{step.text}</p>
                    {step.phone && (
                      <div className="editorial-campus-journey-actions">
                        <a href={`tel:${step.phone.replace(/\s/g, "")}`}><Phone size={15} aria-hidden="true" /> {step.phone}</a>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${step.title} ${step.address} ${step.city}`)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Navigation size={15} aria-hidden="true" /> Itinéraire
                        </a>
                      </div>
                    )}
                    <div className="editorial-campus-journey-mobile-image">
                      <img src={step.image} alt={step.alt} loading="lazy" />
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <p className="editorial-hours-note">
              Les horaires et les informations d’accueil sont à confirmer auprès de chaque assemblée.
            </p>
          </div>
        </section>

        <section id="equipe" className="editorial-leadership editorial-section" ref={speakerJourneyRef}>
          <div className="mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-section-heading" data-reveal>
              <div>
                <span className="editorial-eyebrow editorial-dark-eyebrow">UNE ÉGLISE, PLUSIEURS HISTOIRES</span>
                <h2>Servir, prier, grandir.</h2>
              </div>
              <p>Des femmes et des hommes qui mettent leurs dons au service de l’Église.</p>
            </div>
            <div className="editorial-speaker-journey-shell">
              <div className="editorial-speaker-journey-steps">
                {LEADERS.map((leader, index) => (
                  <article
                    key={leader.name}
                    className={`editorial-speaker-journey-step${index === activeSpeaker ? " is-active" : ""}`}
                    aria-current={index === activeSpeaker ? "step" : undefined}
                  >
                    <span className="editorial-speaker-journey-number">0{index + 1}</span>
                    <span className="editorial-eyebrow editorial-dark-eyebrow">{leader.role}</span>
                    <h3>{leader.name}</h3>
                    <strong>{leader.description}</strong>
                    <p>{leader.bio}</p>
                    <div className="editorial-speaker-journey-mobile-image">
                      <img
                        src={leader.image || prayerRequestPhoto}
                        alt={leader.alt || leader.name}
                        loading="lazy"
                      />
                    </div>
                    <button
                      type="button"
                      className="editorial-arrow-link"
                      onClick={() => {
                        if (leader.path) {
                          navigate(leader.path);
                          return;
                        }
                        setSelectedLeader(leader);
                      }}
                    >
                      {leader.action || "Lire la suite"} <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>
              <div className="editorial-speaker-journey-sticky">
                <div
                  className="editorial-speaker-journey-visual"
                  ref={speakerVisualRef}
                  style={{
                    "--speaker-tone": speakerTone.tone,
                    "--speaker-tone-rgb": speakerTone.rgb,
                    "--speaker-tone-dark-rgb": speakerTone.darkRgb,
                    "--speaker-text": speakerTone.text,
                  }}
                >
                  <span className="editorial-speaker-depth-layer is-back" aria-hidden="true" />
                  <span className="editorial-speaker-depth-layer is-middle" aria-hidden="true" />
                  <span className="editorial-speaker-depth-layer is-front" aria-hidden="true" />
                  {LEADERS.map((leader, index) => (
                    <img
                      key={leader.name}
                      src={leader.image || prayerRequestPhoto}
                      alt={index === activeSpeaker ? (leader.alt || leader.name) : ""}
                      aria-hidden={index !== activeSpeaker}
                      className={index === activeSpeaker ? "is-active" : ""}
                      loading="lazy"
                    />
                  ))}
                  <div className="editorial-speaker-journey-shade" aria-hidden="true" />
                  <div
                    className="editorial-speaker-journey-copy"
                    key={activeSpeaker}
                    aria-live="polite"
                  >
                    <span>0{activeSpeaker + 1} / 0{LEADERS.length}</span>
                    <strong>{LEADERS[activeSpeaker].name}</strong>
                    <small>{LEADERS[activeSpeaker].role}</small>
                  </div>
                  <div className="editorial-speaker-journey-progress" aria-hidden="true">
                    {LEADERS.map((leader) => <span key={leader.name} />)}
                    <i />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="ressources" className="editorial-equip editorial-section">
          <div className="editorial-equip-layout">
            <div className="editorial-equip-visual" ref={resourceVisualRef}>
              <img
                src="https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1500&q=85"
                alt="Une Bible ouverte dans une lumière douce"
                loading="lazy"
              />
              <div className="editorial-equip-image-caption">
                <span>EGC ÉQUIPEMENT</span>
                <span>Des ressources pour la route.</span>
              </div>
            </div>
            <div className="editorial-equip-copy" data-reveal>
              <span className="editorial-eyebrow editorial-dark-eyebrow">LA FOI AU QUOTIDIEN</span>
              <h2>Grandir, un jour à la fois.</h2>
              <p>
                Des outils simples pour lire la Bible, approfondir votre foi et rester
                connecté à la vie de l’Église, où que vous soyez.
              </p>
              <div className="editorial-resource-tabs" role="tablist" aria-label="Choisir une ressource">
                {Object.entries(RESOURCES).map(([id, resource]) => (
                  <button
                    type="button"
                    role="tab"
                    id={`resource-tab-${id}`}
                    aria-selected={activeResource === id}
                    aria-controls="resource-panel"
                    key={id}
                    onClick={() => setActiveResource(id)}
                  >
                    {resource.label}
                  </button>
                ))}
              </div>
              <div id="resource-panel" className="editorial-resource-preview" role="tabpanel" aria-labelledby={`resource-tab-${activeResource}`}>
                <activeResourceData.Icon size={23} aria-hidden="true" />
                <div>
                  <h3>{activeResourceData.title}</h3>
                  <p>{activeResourceData.text}</p>
                  <button
                    type="button"
                    className="editorial-arrow-link"
                    onClick={() => navigate(activeResourceData.path)}
                  >
                    {activeResourceData.action} <ArrowRight size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <a className="editorial-equip-all-link" href="/formations">
                Explorer les ressources EGC <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <section id="donner" className="editorial-giving editorial-section">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 md:grid-cols-2 md:items-start md:px-10">
            <div className="editorial-giving-copy" data-reveal>
              <span className="editorial-eyebrow editorial-dark-eyebrow">GÉNÉROSITÉ</span>
              <h2>Donner est un acte d’adoration.</h2>
              <p>
                Chaque don soutient la vie de l’Église, les actions auprès de nos voisins
                et les missions. Merci de faire partie de cette histoire.
              </p>
              <span className="editorial-giving-scripture">« Que chacun donne comme il l’a résolu en son cœur. »</span>
              <span className="editorial-giving-reference">2 Corinthiens 9:7</span>
            </div>
            <form className="editorial-giving-form" onSubmit={submitDonation} noValidate>
              <div className="editorial-form-heading">
                <span className="editorial-eyebrow editorial-dark-eyebrow">FAIRE UN DON</span>
              </div>
              <fieldset>
                <legend>Fréquence</legend>
                <div className="editorial-choice-row">
                  {[
                    ["ponctuel", "Ponctuel"],
                    ["mensuel", "Mensuel"],
                    ["autre", "Autres options"],
                  ].map(([value, label]) => (
                    <button
                      type="button"
                      key={value}
                      className={frequency === value ? "is-selected" : ""}
                      aria-pressed={frequency === value}
                      onClick={() => {
                        setFrequency(value);
                        setDonPrepared(false);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {frequency === "autre" && (
                  <label className="editorial-select-label">
                    Choisir un rythme
                    <select value={otherFrequency} onChange={(event) => setOtherFrequency(event.target.value)}>
                      <option value="trimestriel">Trimestriel</option>
                      <option value="annuel">Annuel</option>
                    </select>
                  </label>
                )}
              </fieldset>
              <label className="editorial-field-label" htmlFor="don-fund">Affectation</label>
              <select id="don-fund" value={fund} onChange={(event) => setFund(event.target.value)}>
                <option value="eglise">Vie de l’église EGC</option>
                <option value="social">Action sociale & ville</option>
                <option value="missions">Missions</option>
              </select>
              <fieldset>
                <legend>Montant · FCFA</legend>
                <div className="editorial-amount-presets">
                  {["2000", "5000", "10000"].map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      className={amount === preset ? "is-selected" : ""}
                      aria-pressed={amount === preset}
                      onClick={() => {
                        setAmount(preset);
                        setDonPrepared(false);
                        setDonError("");
                      }}
                    >
                      {Number(preset).toLocaleString("fr-FR")}
                    </button>
                  ))}
                </div>
                <label className="editorial-amount-input">
                  <span className="sr-only">Montant personnalisé en FCFA</span>
                  <input
                    type="number"
                    min="500"
                    step="500"
                    inputMode="numeric"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      setDonPrepared(false);
                    }}
                    aria-describedby={donError ? "don-error" : undefined}
                  />
                  <span>FCFA</span>
                </label>
              </fieldset>
              {donError && <p id="don-error" className="editorial-form-error" role="alert">{donError}</p>}
              <button className="editorial-button editorial-button-dark editorial-donate-submit" type="submit">
                Préparer mon don <ArrowRight size={17} aria-hidden="true" />
              </button>
              {donPrepared && (
                <div className="editorial-donation-confirmation" role="status">
                  <Check size={18} aria-hidden="true" />
                  <span>
                    Don de {Number(amount).toLocaleString("fr-FR")} FCFA ·{" "}
                    {frequency === "autre" ? otherFrequency : frequency} ·{" "}
                    {fund === "eglise" ? "Vie de l’église EGC" : fund === "social" ? "Action sociale & ville" : "Missions"}.
                    <button type="button" onClick={() => navigate("/give")}>
                      Continuer vers l’espace de don EGC
                    </button>
                  </span>
                </div>
              )}
              <p className="editorial-form-note">
                Le paiement sécurisé se poursuit dans l’espace de don EGC.
              </p>
            </form>
          </div>
        </section>

        <section id="evenement" className="editorial-event editorial-section">
          <div className="editorial-event-image" aria-hidden="true" />
          <div className="editorial-event-content mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-event-copy" data-reveal>
              <span className="editorial-eyebrow">NOUS NOUS RETROUVONS</span>
              <h2>La joie de se retrouver.</h2>
              <p>
                Un temps pour célébrer, écouter la Parole et partager la vie de l’Église.
                Retrouvez-nous au prochain culte.
              </p>
              <button
                className="editorial-button editorial-button-light"
                type="button"
                onClick={() => {
                  setEventSubmitted(false);
                  setEventModalOpen(true);
                }}
              >
                Préparer ma visite <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
            <NextLiveCountdown announcements={announcements} variant="compact" />
          </div>
        </section>

        <ListeningToTheWord variant="home" />

        <section id="communaute" className="editorial-community editorial-section">
          <div className="mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-section-heading" data-reveal>
              <div>
                <span className="editorial-eyebrow editorial-dark-eyebrow">FOI, PRIÈRE & TÉMOIGNAGES</span>
                <h2>Marcher ensemble, dans la foi.</h2>
              </div>
              <p>Un espace pour demander la prière, raconter votre histoire et découvrir un nouveau départ avec Jésus.</p>
            </div>
            <div className="editorial-community-grid">
              <article id="demande-priere" className="editorial-community-card" data-reveal>
                <div className="editorial-community-image">
                  <img
                    src={prayerRequestPhoto}
                    alt="L’assemblée de l’EGC réunie pendant un temps de prière"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="editorial-community-copy">
                  <span className="editorial-eyebrow editorial-dark-eyebrow">SOUTIEN SPIRITUEL</span>
                  <h3>Demande de prière</h3>
                  <p>Confiez-nous votre besoin. Notre équipe vous accompagne avec écoute, discrétion et bienveillance.</p>
                  <button className="editorial-community-action" type="button" onClick={() => navigate("/prayer")}>
                    Faire une demande <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>

              <article id="temoignages" className="editorial-community-card" data-reveal style={{ "--reveal-delay": "90ms" }}>
                <div className="editorial-community-image">
                  <img
                    src={testimonySectionPhoto}
                    alt="Une assemblée réunie pendant un séminaire sur la guérison divine"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="editorial-community-copy">
                  <span className="editorial-eyebrow editorial-dark-eyebrow">PARTAGEZ VOTRE HISTOIRE</span>
                  <h3>Témoignages</h3>
                  <p>Racontez ce que Dieu a fait dans votre vie et partagez votre histoire avec l’équipe EGC.</p>
                  <button className="editorial-community-action" type="button" onClick={() => navigate("/testimony")}>
                    Écrire mon témoignage <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>

              <article id="priere-du-salut" className="editorial-community-card" data-reveal style={{ "--reveal-delay": "180ms" }}>
                <div className="editorial-community-image">
                  <img
                    src={salvationPrayerPhoto}
                    alt="Assemblée réunie pendant un temps de louange et de prière"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="editorial-community-copy">
                  <span className="editorial-eyebrow editorial-dark-eyebrow">UN NOUVEAU DÉPART AVEC JÉSUS</span>
                  <h3>Prière du salut</h3>
                  <p>Découvrez une prière que vous pouvez adresser à Jésus pour lui confier votre vie.</p>
                  <details className="editorial-salvation-disclosure">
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
                    <button className="editorial-community-action" type="button" onClick={() => navigate("/prayer")}>
                      Parler avec l’équipe de prière <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </details>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="questions" className="editorial-faq editorial-section">
          <div className="mx-auto max-w-7xl px-5 md:px-10">
            <div className="editorial-faq-heading" data-reveal>
              <div>
                <span className="editorial-eyebrow editorial-dark-eyebrow">AVANT DE VENIR</span>
                <h2>Vous avez sûrement<br />quelques questions.</h2>
              </div>
              <p>
                Les réponses essentielles pour préparer votre première visite
                et savoir à quoi vous attendre.
              </p>
            </div>
            <div className="editorial-faq-list" data-reveal>
              {FAQS.map((faq, index) => (
                <details className="editorial-faq-item" key={faq.question}>
                  <summary>
                    <span>0{index + 1}</span>
                    <strong>{faq.question}</strong>
                    <ChevronDown size={19} aria-hidden="true" />
                  </summary>
                  <div className="editorial-faq-answer">
                    <p>{faq.answer}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="editorial-visit-band">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 md:flex-row md:items-center md:px-10">
            <div>
              <span className="editorial-eyebrow editorial-dark-eyebrow">VOTRE PREMIÈRE VISITE</span>
              <h2>On sera heureux de vous accueillir.</h2>
            </div>
            <button type="button" className="editorial-arrow-link" onClick={() => navigate("/visiteurs")}>
              Préparer ma visite <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <footer className="editorial-footer">
        <div className="mx-auto max-w-7xl px-5 md:px-10">
          <div className="editorial-footer-top">
            <div className="editorial-footer-column">
              <div className="editorial-footer-brand">
                <a className="editorial-brand" href="#accueil" aria-label="EGC — Retour à l’accueil">
                  <img className="editorial-footer-brand-logo" src={egcFooterLogo} alt="" />
                </a>
                <p>Croître jusqu’à manifester Christ dans sa plénitude.</p>
              </div>
              <h2>Notre maison</h2>
              <a href="/about">Notre vision</a>
              <a href="#equipe">Notre équipe</a>
              <a href="/visiteurs">Planifier une visite</a>
              <a href="/impact-groups">Nous rejoindre</a>
            </div>
            <div className="editorial-footer-column">
              <h2>Lieux</h2>
              {CAMPUS.map((campus) => <a key={campus.id} href="#lieux">{campus.city}</a>)}
              <a href="/localisation">Toutes les assemblées</a>
            </div>
            <div className="editorial-footer-column">
              <h2>Ministères & ressources</h2>
              <a href="/events">Événements</a>
              <a href="/formations">Formations</a>
              <a href="/bible">Lire la Bible</a>
              <a href="/live">Direct & médias</a>
              <a href="#demande-priere">Demande de prière</a>
              <a href="#temoignages">Témoignages</a>
              <a href="#priere-du-salut">Prière du salut</a>
            </div>
            <div className="editorial-newsletter">
              <span className="editorial-eyebrow">QUELQUES NOUVELLES DE L’EGC</span>
              <h2>Restez informé.</h2>
              <form onSubmit={submitNewsletter} noValidate>
                <label className="sr-only" htmlFor="newsletter-email">Votre adresse e-mail</label>
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Votre adresse e-mail"
                  aria-describedby={newsletterError ? "newsletter-error" : newsletterMessage ? "newsletter-success" : undefined}
                  required
                />
                <button type="submit" aria-label="Valider l’inscription à la newsletter">
                  <Send size={17} aria-hidden="true" />
                </button>
              </form>
              {newsletterError && <p id="newsletter-error" className="editorial-newsletter-feedback is-error" role="alert">{newsletterError}</p>}
              {newsletterMessage && <p id="newsletter-success" className="editorial-newsletter-feedback" role="status">{newsletterMessage}</p>}
              <p>En vous inscrivant, vous acceptez de recevoir des nouvelles de l’Église.</p>
            </div>
          </div>
          <div className="editorial-footer-bottom">
            <span>© 2026 EGC · Église Glorieuse du Christ</span>
            <div>
              <a href="/conditions-generales">Mentions légales</a>
              <a href="tel:+242067527474">Nous contacter</a>
            </div>
            <a className="editorial-back-top" href="#accueil" aria-label="Retour en haut de page">
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      {selectedLeader && (
        <Dialog
          title={selectedLeader.name}
          onClose={() => setSelectedLeader(null)}
          className="editorial-profile-dialog"
        >
          <img
            className={selectedLeader.role === "Pasteur" ? "is-pastor-portrait" : undefined}
            src={selectedLeader.image}
            alt={selectedLeader.alt}
          />
          <span className="editorial-eyebrow editorial-dark-eyebrow">{selectedLeader.role}</span>
          <p>{selectedLeader.bio}</p>
          {selectedLeader.path && (
            <button
              type="button"
              className="editorial-button editorial-button-dark"
              onClick={() => {
                setSelectedLeader(null);
                navigate(selectedLeader.path);
              }}
            >
              {selectedLeader.action} <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        </Dialog>
      )}

      {eventModalOpen && (
        <Dialog
          title="Préparer votre visite"
          onClose={() => setEventModalOpen(false)}
          className="editorial-registration-dialog"
        >
          {eventSubmitted ? (
            <div className="editorial-registration-success" role="status">
              <Check size={22} aria-hidden="true" />
              <p>
                Formulaire validé. L’inscription en ligne n’est pas encore reliée à un
                service EGC ; appelez votre assemblée pour confirmer votre venue.
              </p>
            </div>
          ) : (
            <>
              <p className="editorial-dialog-intro">
                Le prochain culte a lieu {eventDate} à 09:00 (heure de Brazzaville).
                Laissez vos coordonnées pour préparer votre visite.
              </p>
              <form className="editorial-registration-form" onSubmit={submitEventRegistration}>
                <label>
                  Votre nom
                  <input name="name" type="text" autoComplete="name" required />
                </label>
                <label>
                  Votre adresse e-mail
                  <input name="email" type="email" autoComplete="email" required />
                </label>
                <label>
                  Assemblée souhaitée
                  <select name="campus" defaultValue="brazzaville">
                    {CAMPUS.map((campus) => (
                      <option key={campus.id} value={campus.id}>{campus.city}</option>
                    ))}
                  </select>
                </label>
                <button className="editorial-button editorial-button-dark" type="submit">
                  Valider ma visite <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}
