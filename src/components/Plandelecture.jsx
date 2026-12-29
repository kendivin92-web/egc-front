import { useEffect, useMemo, useState } from "react";
import {
  History,
  Bell,
  Check,
  ArrowRight,
  House,
  BookOpen,
  CalendarDays,
  Clock3,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { WriteOnText } from "./WriteOnText.jsx";
import {
  getOfflinePreference,
  setOfflinePreference,
} from "../services/offlineStorage.js";
import egcLogo from "../assets/logoNew-transparent.png";
import planWelcomePhoto from "../assets/reading-plan-welcome.jpg";
import "./ReadingPlanIntro.css";
import "./ReadingPlanDashboard.css";
import "./ReadingPlanEditorial.css";

import planLecture from "../plan_lecture.json";
import bible from "../bible_segond_21_fr.json";

// ============================================================
// OUTILS BIBLE
// ============================================================

/**
 * Normalise un texte pour faciliter les comparaisons.
 *
 * Exemple :
 * "Genèse"     -> "genese"
 * "GENÈSE"     -> "genese"
 * "  Psaumes "  -> "psaumes"
 */
function normalizeText(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Supprime les espaces et accents.
 *
 * Utile pour comparer les noms de livres.
 */
function normalizeBookName(value = "") {
  return normalizeText(value)
    .replace(/\s+/g, "");
}

/**
 * Récupère tous les livres de la Bible.
 *
 * Structure attendue :
 *
 * {
 *   Testaments: [
 *     {
 *       Books: [
 *         {
 *           Text: "Genèse",
 *           Chapters: [...]
 *         }
 *       ]
 *     }
 *   ]
 * }
 */
function getAllBooks() {
  const books = [];

  for (const testament of bible?.Testaments || []) {
    for (const book of testament?.Books || []) {
      books.push(book);
    }
  }

  return books;
}

/**
 * Récupère le nom réel du livre.
 *
 * IMPORTANT :
 * Le code Dart fourni utilise :
 *
 * book['Text']
 *
 * On donne donc priorité à Text.
 */
function getBookName(book) {
  return (
    book?.Text ||
    book?.Name ||
    book?.name ||
    book?.Title ||
    book?.title ||
    book?.Abbreviation ||
    book?.abbreviation ||
    ""
  );
}

// Cache des livres.
// Cela évite de reconstruire la liste à chaque recherche.
const ALL_BOOKS = getAllBooks();

// ============================================================
// ALIAS DE LIVRES
// ============================================================

/**
 * Quelques alias pratiques.
 *
 * Le Dart original précise lui-même qu'un système d'alias
 * serait nécessaire pour gérer des références comme "Ps".
 */
const BOOK_ALIASES = {
  ps: "Psaumes",
  psaume: "Psaumes",

  mt: "Matthieu",
  mat: "Matthieu",

  mc: "Marc",

  lc: "Luc",

  jn: "Jean",
  jean: "Jean",

  ac: "Actes",

  rm: "Romains",
  ro: "Romains",

  "1co": "1 Corinthiens",
  "2co": "2 Corinthiens",

  "1cor": "1 Corinthiens",
  "2cor": "2 Corinthiens",

  ga: "Galates",

  ep: "Éphésiens",

  ph: "Philippiens",

  col: "Colossiens",

  "1th": "1 Thessaloniciens",
  "2th": "2 Thessaloniciens",

  "1ti": "1 Timothée",
  "2ti": "2 Timothée",

  tt: "Tite",

  phm: "Philémon",

  he: "Hébreux",

  jaq: "Jacques",
  jac: "Jacques",

  "1pi": "1 Pierre",
  "2pi": "2 Pierre",

  "1jn": "1 Jean",
  "2jn": "2 Jean",
  "3jn": "3 Jean",

  jd: "Jude",

  ap: "Apocalypse",
};

// ============================================================
// RECHERCHE DU LIVRE
// ============================================================

/**
 * Trouve le livre correspondant au début d'une référence.
 *
 * Exemple :
 *
 * "Genèse 1-3"
 *
 * retourne le livre "Genèse".
 *
 * On trie les livres du plus long au plus court pour éviter
 * qu'un nom court soit trouvé avant un nom plus précis.
 */
function findBookFromReading(reading) {
  const normalizedReading = normalizeBookName(reading);

  const books = ALL_BOOKS
    .map((book) => ({
      book,
      name: getBookName(book),
    }))
    .filter((item) => item.name)
    .sort(
      (a, b) =>
        normalizeBookName(b.name).length -
        normalizeBookName(a.name).length
    );

  // ----------------------------------------------------------
  // RECHERCHE NORMALE
  // ----------------------------------------------------------

  const directMatch = books.find((item) =>
    normalizedReading.startsWith(
      normalizeBookName(item.name)
    )
  );

  if (directMatch) {
    return directMatch;
  }

  // ----------------------------------------------------------
  // RECHERCHE PAR ALIAS
  // ----------------------------------------------------------

  const firstPart = normalizeText(reading)
    .split(/\s+/)
    .slice(0, 2)
    .join("");

  const alias = BOOK_ALIASES[firstPart];

  if (alias) {
    const normalizedAlias =
      normalizeBookName(alias);

    const aliasMatch = books.find(
      (item) =>
        normalizeBookName(item.name) ===
        normalizedAlias
    );

    if (aliasMatch) {
      return aliasMatch;
    }
  }

  return null;
}

// ============================================================
// PARSING D'UNE RÉFÉRENCE
// ============================================================

/**
 * Parse une référence biblique.
 *
 * Formats supportés :
 *
 * Genèse
 * Genèse 1
 * Genèse 1-3
 *
 * Genèse 1:1
 * Genèse 1:1-10
 *
 * Psaumes 119 verset 1-57
 * Psaumes 119 verset 117 à la fin
 *
 * 1 Jean 5:10
 *
 * 2 Jean et 3 Jean
 */
function parseReading(reading) {
  if (!reading) {
    return [];
  }

  const cleanReading = String(reading).trim();

  if (!cleanReading) {
    return [];
  }

  // ==========================================================
  // PLUSIEURS RÉFÉRENCES AVEC "ET"
  // ==========================================================

  if (/\s+et\s+/i.test(cleanReading)) {
    const parts = cleanReading.split(
      /\s+et\s+/i
    );

    return parts.flatMap((part) =>
      parseReading(part.trim())
    );
  }

  // ==========================================================
  // RECHERCHE DU LIVRE
  // ==========================================================

  const found =
    findBookFromReading(cleanReading);

  if (!found) {
    console.warn(
      "Livre biblique introuvable :",
      cleanReading
    );

    return [];
  }

  const book = found.book;
  const bookName = found.name;

  const chapters =
    book?.Chapters || [];

  // ==========================================================
  // RETIRE LE NOM DU LIVRE
  // ==========================================================

  /**
   * On retire uniquement le nom réel du livre.
   *
   * Exemple :
   *
   * Genèse 1-3
   *
   * devient :
   *
   * 1-3
   */
  let remaining =
    cleanReading
      .slice(bookName.length)
      .trim();

  // ==========================================================
  // SI LE LIVRE EST SEUL
  // ==========================================================

  /**
   * Jude
   * Philémon
   *
   * Dans ce cas, on lit tout le livre.
   */
  if (!remaining) {
    return extractChapters(
      book,
      bookName,
      1,
      chapters.length
    );
  }

  // ==========================================================
  // NETTOYAGE
  // ==========================================================

  remaining = remaining
    .replace(/^:\s*/, "")
    .trim();

  // ==========================================================
  // FORMAT :
  //
  // Psaumes 119 verset 1-57
  // Psaumes 119 versets 1-57
  // ==========================================================

  const verboseVerseMatch =
    remaining.match(
      /^(\d+)\s+versets?\s+(\d+)\s*(?:-|à)\s*(\d+|la\s+fin)$/i
    );

  if (verboseVerseMatch) {
    const chapterNumber =
      Number(verboseVerseMatch[1]);

    const startVerse =
      Number(verboseVerseMatch[2]);

    const endValue =
      verboseVerseMatch[3];

    let endVerse;

    if (
      normalizeText(endValue) ===
      "la fin"
    ) {
      endVerse = getLastVerseNumber(
        chapters,
        chapterNumber
      );
    } else {
      endVerse = Number(endValue);
    }

    return extractVerses(
      book,
      bookName,
      chapterNumber,
      startVerse,
      endVerse
    );
  }

  // ==========================================================
  // FORMAT :
  //
  // Psaumes 119 verset 1
  // ==========================================================

  const singleVerboseVerseMatch =
    remaining.match(
      /^(\d+)\s+versets?\s+(\d+)$/i
    );

  if (singleVerboseVerseMatch) {
    const chapterNumber =
      Number(singleVerboseVerseMatch[1]);

    const verseNumber =
      Number(singleVerboseVerseMatch[2]);

    return extractVerses(
      book,
      bookName,
      chapterNumber,
      verseNumber,
      verseNumber
    );
  }

  // ==========================================================
  // FORMAT BIBLIQUE STANDARD :
  //
  // Genèse 1:1
  // Genèse 1:1-10
  // Genèse 1:1 à 10
  // ==========================================================

  const colonMatch =
    remaining.match(
      /^(\d+)\s*:\s*(\d+)\s*(?:-|à)\s*(\d+|la\s+fin)$/i
    );

  if (colonMatch) {
    const chapterNumber =
      Number(colonMatch[1]);

    const startVerse =
      Number(colonMatch[2]);

    const endValue =
      colonMatch[3];

    let endVerse;

    if (
      normalizeText(endValue) ===
      "la fin"
    ) {
      endVerse = getLastVerseNumber(
        chapters,
        chapterNumber
      );
    } else {
      endVerse = Number(endValue);
    }

    return extractVerses(
      book,
      bookName,
      chapterNumber,
      startVerse,
      endVerse
    );
  }

  // ==========================================================
  // FORMAT :
  //
  // Genèse 1:1
  // ==========================================================

  const singleColonMatch =
    remaining.match(
      /^(\d+)\s*:\s*(\d+)$/
    );

  if (singleColonMatch) {
    const chapterNumber =
      Number(singleColonMatch[1]);

    const verseNumber =
      Number(singleColonMatch[2]);

    return extractVerses(
      book,
      bookName,
      chapterNumber,
      verseNumber,
      verseNumber
    );
  }

  // ==========================================================
  // FORMAT :
  //
  // Genèse 1-3
  // Genèse 1
  // ==========================================================

  const chapterMatch =
    remaining.match(
      /^(\d+)(?:\s*-\s*(\d+))?$/
    );

  if (chapterMatch) {
    const startChapter =
      Number(chapterMatch[1]);

    const endChapter =
      chapterMatch[2]
        ? Number(chapterMatch[2])
        : startChapter;

    return extractChapters(
      book,
      bookName,
      startChapter,
      endChapter
    );
  }

  // ==========================================================
  // CAS PARTICULIER :
  //
  // "Jude 1"
  // ==========================================================

  console.warn(
    "Référence biblique non reconnue :",
    cleanReading
  );

  return [];
}

// ============================================================
// EXTRACTION DES CHAPITRES
// ============================================================

function extractChapters(
  book,
  bookName,
  startChapter,
  endChapter
) {
  const result = [];

  const chapters =
    book?.Chapters || [];

  // Protection contre les valeurs invalides.
  if (
    startChapter < 1 ||
    endChapter < startChapter
  ) {
    return [];
  }

  for (
    let chapterNumber = startChapter;
    chapterNumber <= endChapter;
    chapterNumber++
  ) {
    const chapter =
      chapters[chapterNumber - 1];

    if (!chapter) {
      continue;
    }

    const verses =
      chapter?.Verses || [];

    for (const verse of verses) {
      /**
       * IMPORTANT :
       *
       * Le Dart utilise :
       *
       * final int verseId =
       *   (verse['ID'] as int?) ?? 1;
       *
       * On reprend donc exactement cette logique.
       */
      const verseId =
        Number.isFinite(
          Number(verse?.ID)
        )
          ? Number(verse.ID)
          : 1;

      result.push({
        book: bookName,
        chapter: chapterNumber,
        verse: verseId,
        text: verse?.Text || "",
      });
    }
  }

  return result;
}

// ============================================================
// EXTRACTION DE VERSETS
// ============================================================

function extractVerses(
  book,
  bookName,
  chapterNumber,
  startVerse,
  endVerse
) {
  const chapters =
    book?.Chapters || [];

  const chapter =
    chapters[chapterNumber - 1];

  if (!chapter) {
    console.warn(
      "Chapitre introuvable :",
      chapterNumber
    );

    return [];
  }

  const verses =
    chapter?.Verses || [];

  if (!verses.length) {
    return [];
  }

  const result = [];

  for (const verse of verses) {
    const verseId =
      Number.isFinite(
        Number(verse?.ID)
      )
        ? Number(verse.ID)
        : 1;

    if (
      verseId >= startVerse &&
      verseId <= endVerse
    ) {
      result.push({
        book: bookName,
        chapter: chapterNumber,
        verse: verseId,
        text: verse?.Text || "",
      });
    }
  }

  return result;
}

// ============================================================
// DERNIER NUMÉRO DE VERSET
// ============================================================

function getLastVerseNumber(
  chapters,
  chapterNumber
) {
  const chapter =
    chapters[chapterNumber - 1];

  const verses =
    chapter?.Verses || [];

  if (!verses.length) {
    return 0;
  }

  const lastVerse =
    verses[verses.length - 1];

  return Number(lastVerse?.ID) ||
    verses.length;
}

// ============================================================
// COMPOSANT
// ============================================================

function ReadingPlanSidebar() {
  const { pathname } = useLocation();
  const links = [
    { label: "Accueil", to: "/", icon: <House size={17} strokeWidth={1.8} aria-hidden="true" /> },
    { label: "Lire la Bible", to: "/LectureBible", icon: <BookOpen size={17} strokeWidth={1.8} aria-hidden="true" /> },
    { label: "Plan de lecture", to: "/PlanDeLecture", icon: <CalendarDays size={17} strokeWidth={1.8} aria-hidden="true" /> },
    { label: "Historique", to: "/Historique", icon: <History size={17} strokeWidth={1.8} aria-hidden="true" /> },
    { label: "Rappels", to: "/Rappel", icon: <Bell size={17} strokeWidth={1.8} aria-hidden="true" /> },
  ];

  return (
    <header className="reading-plan-nav-band">
      <Link to="/" className="reading-plan-brand" aria-label="EGC — accueil">
        <span className="reading-plan-brand-mark">EGC</span>
        <span className="reading-plan-brand-caption">ESPACE BIBLE</span>
      </Link>
      <nav className="reading-plan-nav" aria-label="Navigation de l’espace Bible">
        {links.map(({ label, to, icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={`reading-plan-nav-link${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {icon}
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

function ReadingPlanDashboardAside({
  jourActuel,
  total,
  progression,
  jour,
  matinLu,
  soirLu,
}) {
  const readings = [
    { label: "Lecture du matin", reference: jour?.matin, completed: matinLu },
    { label: "Lecture du soir", reference: jour?.soir, completed: soirLu },
  ];

  return (
    <aside className="reading-plan-dashboard-aside">
      <section className="reading-plan-activity-panel" aria-labelledby="reading-plan-activity-title">
        <div className="reading-plan-aside-heading">
          <div>
            <span>VOTRE ACTIVITÉ</span>
            <h2 id="reading-plan-activity-title">Jour {jourActuel}</h2>
          </div>
          <span className="reading-plan-activity-count">
            {Number(matinLu) + Number(soirLu)}/2
          </span>
        </div>

        <div
          className="reading-plan-aside-progress"
          role="progressbar"
          aria-label="Progression du parcours biblique"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Number(progression)}
        >
          <span style={{ width: `${progression}%` }} />
        </div>
        <p className="reading-plan-aside-progress-copy">
          {progression}% du parcours · {total} jours
        </p>

        <div className="reading-plan-activity-list">
          {readings.map(({ label, reference, completed }) => (
            <div className="reading-plan-activity-item" key={label}>
              <span className={`reading-plan-activity-icon${completed ? " is-complete" : ""}`}>
                {completed ? <Check size={15} aria-hidden="true" /> : <Clock3 size={15} aria-hidden="true" />}
              </span>
              <span className="reading-plan-activity-copy">
                <strong>{label}</strong>
                <small>{reference || "Lecture indisponible"}</small>
              </span>
              <span className={`reading-plan-activity-status${completed ? " is-complete" : ""}`}>
                {completed ? "Lue" : "À lire"}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="reading-plan-verse-panel" aria-labelledby="reading-plan-verse-title">
        <span className="reading-plan-verse-icon">
          <BookOpen size={18} aria-hidden="true" />
        </span>
        <span className="reading-plan-verse-eyebrow">VERSET REPÈRE</span>
        <h2 id="reading-plan-verse-title">La Parole éclaire votre chemin</h2>
        <p>« Ta parole est une lampe à mes pieds, et une lumière sur mon sentier. »</p>
        <strong>PSAUMES 119:105</strong>
      </section>

      <Link to="/Historique" className="reading-plan-history-link">
        Consulter l’historique
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </aside>
  );
}

function Plandelecture({ dark, native = false }) {
  const { state: navigationState } = useLocation();
  const [showPlanWelcome, setShowPlanWelcome] = useState(
    () => navigationState?.showReadingPlanIntro === true,
  );
  useEffect(() => {
    if (!showPlanWelcome) return undefined;
    const timerId = window.setTimeout(() => setShowPlanWelcome(false), 6000);
    return () => window.clearTimeout(timerId);
  }, [showPlanWelcome]);

  const total =
    planLecture?.length || 0;

  const [jourActuel, setJourActuel] =
    useState(1);

  const [matinLu, setMatinLu] =
    useState(false);

  const [soirLu, setSoirLu] =
    useState(false);

  const [lectureOuverte, setLectureOuverte] =
    useState(null);

  const [versets, setVersets] =
    useState([]);

  const [historique, setHistorique] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  useEffect(() => {
    if (native || loading || showPlanWelcome) return undefined;
    const root = document.querySelector(".reading-plan-editorial");
    if (!root) return undefined;
    const targets = root.querySelectorAll(
      ".reading-plan-progress-card, .reading-plan-day-card, .reading-plan-dashboard-aside > section, .reading-plan-actions",
    );
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      targets.forEach((target) => target.setAttribute("data-plan-reveal", "visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-plan-reveal", "visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [native, loading, showPlanWelcome]);

useEffect(() => {
  function handlePopState() {
    setLectureOuverte(null);
    setVersets([]);
  }

  window.addEventListener(
    "popstate",
    handlePopState
  );

  return () => {
    window.removeEventListener(
      "popstate",
      handlePopState
    );
  };
}, []);

  // ==========================================================
  // JOUR ACTUEL
  // ==========================================================

  const jour = useMemo(() => {
    return (
      planLecture.find(
        (item) =>
          Number(item?.id_jour) ===
          Number(jourActuel)
      ) || {
        id_jour: jourActuel,
        matin: "",
        soir: "",
      }
    );
  }, [jourActuel]);

  // ==========================================================
  // POURCENTAGE
  // ==========================================================

  const aCommenceLePlan =
    Number(jourActuel) > 1 || matinLu || soirLu;
  const nativePourcentage =
    total > 0
      ? Math.min(
          100,
          ((Math.min(Math.max(1, Number(jourActuel) || 1), total) - 1 +
            (Number(matinLu) + Number(soirLu)) / 2) /
            total) *
            100,
        ).toFixed(1)
      : "0.0";

  // ==========================================================
  // INITIALISATION
  // ==========================================================

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      let sqliteProgression = null;
      let sqliteHistorique = null;
      let offlineProgression = null;
      let offlineHistorique = null;

      // ======================================================
      // TENTATIVE SQLITE
      // ======================================================

      try {
        const databaseModule =
          await import(
            "../services/database.js"
          );

        // ----------------------------------------------------
        // PROGRESSION
        // ----------------------------------------------------

        if (
          typeof databaseModule?.getProgression ===
          "function"
        ) {
          try {
            sqliteProgression =
              await databaseModule.getProgression();
          } catch (error) {
            console.warn(
              "Lecture progression SQLite impossible :",
              error
            );
          }
        }

        // ----------------------------------------------------
        // HISTORIQUE
        // ----------------------------------------------------

        if (
          typeof databaseModule?.getHistorique ===
          "function"
        ) {
          try {
            sqliteHistorique =
              await databaseModule.getHistorique();
          } catch (error) {
            console.warn(
              "Lecture historique SQLite impossible :",
              error
            );
          }
        }
      } catch (error) {
        console.warn(
          "Service database indisponible :",
          error
        );
      }

      try {
        [offlineProgression, offlineHistorique] = await Promise.all([
          getOfflinePreference("plan_lecture_progression"),
          getOfflinePreference("plan_lecture_historique"),
        ]);
      } catch (error) {
        console.error(
          "Lecture de la progression hors ligne impossible :",
          error
        );
      }

      if (!mounted) {
        return;
      }

      // ======================================================
      // PROGRESSION
      // ======================================================

      if (offlineProgression) {
        setJourActuel(
          Number(offlineProgression?.jourActuel) || 1
        );
        setMatinLu(Boolean(offlineProgression?.matinLu));
        setSoirLu(Boolean(offlineProgression?.soirLu));
      } else if (sqliteProgression) {
        setJourActuel(Number(sqliteProgression.jour_actuel) || 1);
        setMatinLu(Boolean(sqliteProgression.matin_lu));
        setSoirLu(Boolean(sqliteProgression.soir_lu));
      } else {
        // ----------------------------------------------------
        // FALLBACK LOCALSTORAGE
        // ----------------------------------------------------

        try {
          const saved =
            localStorage.getItem(
              "plan_lecture_progression"
            );

          if (saved) {
            const data =
              JSON.parse(saved);

            setJourActuel(
              Number(
                data?.jourActuel
              ) || 1
            );

            setMatinLu(
              Boolean(
                data?.matinLu
              )
            );

            setSoirLu(
              Boolean(
                data?.soirLu
              )
            );
          }
        } catch (error) {
          console.warn(
            "Progression locale invalide :",
            error
          );
        }
      }

      // ======================================================
      // HISTORIQUE
      // ======================================================

      if (Array.isArray(offlineHistorique)) {
        setHistorique(offlineHistorique);
      } else if (
        Array.isArray(
          sqliteHistorique
        )
      ) {
        setHistorique(
          sqliteHistorique
        );
      } else {
        try {
          const savedHistory =
            localStorage.getItem(
              "plan_lecture_historique"
            );

          if (savedHistory) {
            const localHistory =
              JSON.parse(
                savedHistory
              );

            if (
              Array.isArray(
                localHistory
              )
            ) {
              setHistorique(
                localHistory
              );
            }
          }
        } catch (error) {
          console.warn(
            "Historique local invalide :",
            error
          );
        }
      }

      setLoading(false);
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, []);

  // ==========================================================
  // SAUVEGARDER PROGRESSION
  // ==========================================================

  async function sauvegarderProgression(
    nouveauJour,
    nouveauMatin,
    nouveauSoir
  ) {
    const data = {
      jourActuel:
        nouveauJour,

      matinLu:
        nouveauMatin,

      soirLu:
        nouveauSoir,
    };

    // --------------------------------------------------------
    // LOCALSTORAGE
    // --------------------------------------------------------

    try {
      localStorage.setItem(
        "plan_lecture_progression",
        JSON.stringify(data)
      );
    } catch (error) {
      console.warn(
        "Impossible de sauvegarder localement :",
        error
      );
    }

    try {
      await setOfflinePreference("plan_lecture_progression", data);
    } catch (error) {
      console.error(
        "Impossible de sauvegarder la progression dans IndexedDB :",
        error
      );
    }

    // --------------------------------------------------------
    // SQLITE
    // --------------------------------------------------------

    try {
      const databaseModule =
        await import(
          "../services/database.js"
        );

      if (
        typeof databaseModule?.saveProgression ===
        "function"
      ) {
        await databaseModule.saveProgression(
          nouveauJour,
          nouveauMatin,
          nouveauSoir
        );
      }
    } catch (error) {
      console.warn(
        "SQLite sauvegarde progression indisponible :",
        error
      );
    }
  }

  // ==========================================================
  // MATIN
  // ==========================================================

  async function changerMatin(value) {
    setMatinLu(value);

    await sauvegarderProgression(
      jourActuel,
      value,
      soirLu
    );
  }

  // ==========================================================
  // SOIR
  // ==========================================================

  async function changerSoir(value) {
    setSoirLu(value);

    await sauvegarderProgression(
      jourActuel,
      matinLu,
      value
    );
  }

  // ==========================================================
  // OUVRIR UNE LECTURE
  // ==========================================================
function ouvrirLecture(type) {
  const reference =
    type === "matin"
      ? jour?.matin
      : jour?.soir;

  console.log(
    "Ouverture lecture :",
    reference
  );

  // Ajouter une nouvelle entrée dans l'historique
  window.history.pushState(
    {
      page: "lecture",
      type,
    },
    "",
    window.location.href
  );

  if (!reference) {
    setVersets([]);
    setLectureOuverte(type);
    return;
  }

  const result = parseReading(reference);

  console.log(
    "Référence :",
    reference
  );

  console.log(
    "Versets trouvés :",
    result.length
  );

  if (result.length > 0) {
    console.log(
      "Premier verset :",
      result[0]
    );
  }

  setVersets(result);
  setLectureOuverte(type);
}

  
  // ==========================================================
  // TERMINER LE JOUR
  // ==========================================================

  async function terminerJour() {
    if (
      !matinLu ||
      !soirLu
    ) {
      return;
    }

    const dateCompletion =
      new Date().toISOString();

    const historiqueItem = {
      jour: jourActuel,
      matin_lu: 1,
      soir_lu: 1,
      date_completion:
        dateCompletion,
    };

    // --------------------------------------------------------
    // HISTORIQUE LOCAL
    // --------------------------------------------------------

    const nouveauHistorique = [
      ...historique.filter(
        (item) =>
          Number(item?.jour) !==
          Number(jourActuel)
      ),
      historiqueItem,
    ].sort(
      (a, b) =>
        Number(a?.jour || 0) -
        Number(b?.jour || 0)
    );

    setHistorique(
      nouveauHistorique
    );

    try {
      localStorage.setItem(
        "plan_lecture_historique",
        JSON.stringify(
          nouveauHistorique
        )
      );
    } catch (error) {
      console.warn(
        "Impossible de sauvegarder l'historique local :",
        error
      );
    }

    setOfflinePreference("plan_lecture_historique", nouveauHistorique).catch((error) => {
      console.error(
        "Impossible de sauvegarder l’historique dans IndexedDB :",
        error
      );
    });

    // --------------------------------------------------------
    // SQLITE
    // --------------------------------------------------------

    try {
      const databaseModule =
        await import(
          "../services/database.js"
        );

      if (
        typeof databaseModule?.saveHistorique ===
        "function"
      ) {
        await databaseModule.saveHistorique(
          jourActuel,
          1,
          1,
          dateCompletion
        );
      }
    } catch (error) {
      console.warn(
        "SQLite historique indisponible :",
        error
      );
    }

    // --------------------------------------------------------
    // DERNIER JOUR
    // --------------------------------------------------------

    if (
      jourActuel >= total
    ) {
      await sauvegarderProgression(
        total,
        true,
        true
      );

      return;
    }

    // --------------------------------------------------------
    // JOUR SUIVANT
    // --------------------------------------------------------

    const nouveauJour =
      jourActuel + 1;

    setJourActuel(
      nouveauJour
    );

    setMatinLu(false);
    setSoirLu(false);

    await sauvegarderProgression(
      nouveauJour,
      false,
      false
    );
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (showPlanWelcome) {
    return (
      <main className="reading-plan-intro" aria-live="polite">
        <img src={planWelcomePhoto} alt="" />
        <div className="reading-plan-intro-copy">
          <span>VOTRE RENDEZ-VOUS AVEC LA PAROLE</span>
          <h1>Accédez au plan de lecture de l’Église Glorieuse du Christ</h1>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: dark
            ? "#101c2e"
            : "#ffffff",
          color: dark
            ? "#f0e6c8"
            : "#173b70",
        }}
      >
        Chargement...
      </div>
    );
  }

  // ==========================================================
  // PAGE DE LECTURE
  // ==========================================================

  if (lectureOuverte) {
    const reference =
      lectureOuverte === "matin"
        ? jour?.matin
        : jour?.soir;

    return (
      <div
        className={native ? `native-reading-plan${dark ? " is-dark" : ""}` : "reading-plan-reader"}
        style={{
          minHeight: "100vh",
          padding: "30px 20px",
          background: dark
            ? "#101c2e"
            : "#ffffff",
          color: dark
            ? "#f0e6c8"
            : "#173b70",
        }}
      >
        <div
          style={{
            maxWidth: 700,
            margin: "0 auto",
          }}
        >

          {/* CARTE */}

          <div
            style={{
              padding: 24,
              borderRadius: 18,
              background: dark
                ? "#16243a"
                : "#ffffff",
              border: dark
                ? "1px solid #2c3e6b"
                : "1px solid #e1e7f0",
              boxShadow: dark
                ? "0 5px 20px rgba(0,0,0,0.25)"
                : "0 5px 20px rgba(26,39,68,0.08)",
            }}
          >
            {/* TYPE */}

            <div
              style={{
                color: "#c9a84c",
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                marginBottom: 6,
              }}
            >
              {lectureOuverte ===
              "matin"
                ? "Lecture du matin"
                : "Lecture du soir"}
            </div>

            {/* RÉFÉRENCE */}

            <h2
              style={{
                margin: "0 0 25px",
                fontSize: 23,
                color: dark
                  ? "#f0e6c8"
                  : "#173b70",
              }}
            >
              {reference}
            </h2>

            {/* AUCUN VERSET */}

            {versets.length ===
            0 ? (
              <div
                style={{
                  padding: 20,
                  borderRadius: 12,
                  background: dark
                    ? "#2c2c2e"
                    : "#f0f4fb",
                  color: dark
                    ? "#a1a1a6"
                    : "#6e6e73",
                }}
              >
                Aucun verset
                trouvé pour cette
                référence.

                <div
                  style={{
                    marginTop: 10,
                    fontSize: 12,
                  }}
                >
                  Référence analysée :
                  <br />
                  <strong>
                    {reference}
                  </strong>

                  <br />
                  <br />

                  Vérifie que le nom
                  du livre correspond
                  bien au champ{" "}
                  <strong>
                    Text
                  </strong>{" "}
                  de ton fichier
                  bible_segond_21_fr.json.
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                }}
              >
                {versets.map(
                  (
                    item,
                    index
                  ) => (
                    <div
                      key={`${item.book}-${item.chapter}-${item.verse}-${index}`}
                      style={{
                        display: "flex",
                        gap: 12,
                        alignItems:
                          "flex-start",
                      }}
                    >
                      {/* NUMÉRO */}

                      <span
                        style={{
                          flexShrink: 0,
                          minWidth: 32,
                          height: 32,
                          borderRadius: 8,
                          background:
                            dark
                              ? "#2c2c2e"
                              : "#f0f4fb",
                          color:
                            "#c9a84c",
                          display: "flex",
                          alignItems:
                            "center",
                          justifyContent:
                            "center",
                          fontWeight: 700,
                          fontSize: 12,
                        }}
                      >
                        {item.verse}
                      </span>

                      {/* TEXTE */}

                      <p
                        style={{
                          margin: 0,
                          color: dark
                            ? "#f0e6c8"
                            : "#173b70",
                          fontSize: 16,
                          lineHeight: 1.75,
                        }}
                      >
                        {item.text}
                      </p>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================
  // INTERFACE PRINCIPALE
  // ==========================================================

  return (
    <div
      className={!native ? "reading-plan-dashboard reading-plan-editorial" : undefined}
      style={{
        minHeight: "100vh",
        padding: native ? "24px 16px 32px" : "40px 20px",
        background: dark
          ? native ? "#111b2b" : "#101c2e"
          : native ? "#eef3fb" : "#ffffff",
        color: dark
          ? "#f0e6c8"
          : native ? "#1d3557" : "#173b70",
        transition: native
          ? "background 0.3s ease, color 0.3s ease"
          : "all 0.3s ease",
      }}
    >
      {!native && (
          <section className="reading-plan-editorial-hero" aria-labelledby="reading-plan-title">
            <img src={planWelcomePhoto} alt="" aria-hidden="true" />
            <div className="reading-plan-editorial-hero-content">
              <span className="reading-plan-editorial-eyebrow">
                PARCOURS BIBLIQUE <span aria-hidden="true">·</span> EGC ESPACE BIBLE
              </span>
              <h1 id="reading-plan-title">Mon plan de lecture</h1>
              <p>
                Avancez chaque jour dans la Parole avec un passage le matin et un autre le soir.
              </p>
            </div>
            <span className="reading-plan-editorial-hero-index" aria-hidden="true">EGC · 01</span>
          </section>
      )}
      {!native && <ReadingPlanSidebar />}
      <div
          className={!native ? "reading-plan-content-grid" : undefined}
      >
      <div
            className={!native ? "reading-plan-dashboard-main" : undefined}
        style={{
          maxWidth: native ? 720 : 700,
          margin: "0 auto",
        }}
      >
        {/* ==================================================
            TITRE
        ================================================== */}

        {native && <div
          className="reading-plan-page-heading"
          style={{
            textAlign: native ? "left" : "center",
            marginBottom: native ? 18 : 22,
          }}
        >
          <h1
            style={{
              margin: 0,
              color: dark
                ? "#f0e6c8"
                : "#173b70",
              fontSize: native ? 26 : 20,
              fontWeight: native ? 750 : 700,
              letterSpacing: native ? "-0.04em" : undefined,
            }}
          >
            {native ? "Psaumes 119:105" : "Mon plan de lecture"}
          </h1>

          <p
            style={{
              margin: native ? "8px 0 0" : "6px auto 0",
              color: dark
                ? native ? "#aab7ca" : "#a1a1a6"
                : native ? "#6e7f98" : "#6e6e73",
              fontSize: native ? 14 : 12.5,
              lineHeight: native ? 1.6 : 1.5,
              maxWidth: 500,
            }}
          >
            {native
              ? "« Ta parole est une lampe à mes pieds, et une lumière sur mon sentier. »"
              : "Avancez chaque jour dans la Parole avec un passage le matin et un autre le soir."}
          </p>
        </div>}

        {native && (
          <section
            className={`native-reading-carousel${aCommenceLePlan ? " is-progress" : " is-welcome"}`}
            aria-label="Bienvenue dans votre plan de lecture biblique"
          >
            {aCommenceLePlan ? (
              <>
                <span className="native-reading-carousel-eyebrow">
                  <WriteOnText text="VOTRE PARCOURS BIBLIQUE" />
                </span>
                <h2>
                  <WriteOnText
                    text="Bienvenue dans votre plan de lecture biblique"
                    delay={120}
                  />
                </h2>
                <p><WriteOnText text="Votre progression est de" delay={500} /></p>
                <strong className="native-reading-carousel-value">
                  <WriteOnText text={`${nativePourcentage}%`} delay={650} />
                </strong>
                <div
                  className="native-reading-carousel-progress"
                  role="progressbar"
                  aria-label="Progression du plan de lecture"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Number(nativePourcentage)}
                >
                  <span style={{ width: `${nativePourcentage}%` }} />
                </div>
                <span className="native-reading-carousel-caption">
                  <WriteOnText
                    text={`${jourActuel} jour${jourActuel > 1 ? "s" : ""} sur ${total}`}
                    delay={800}
                  />
                </span>
              </>
            ) : (
              <>
                <span className="native-reading-carousel-eyebrow">
                  <WriteOnText text="UN PAS CHAQUE JOUR" />
                </span>
                <h2>
                  <WriteOnText
                    text="Bienvenue dans le plan de lecture de l’Église Glorieuse du Christ"
                    delay={120}
                  />
                </h2>
                <img
                  className="native-reading-carousel-logo"
                  src={egcLogo}
                  alt="Logo de l’Église Glorieuse du Christ"
                />
                <a className="native-reading-carousel-cta" href="#native-reading-day">
                  <WriteOnText text="Commencez maintenant" delay={800} />
                </a>
              </>
            )}
          </section>
        )}

        {/* ==================================================
            PROGRESSION
        ================================================== */}

        {!native && <div
          className="reading-plan-progress-card"
          style={{
            padding: 20,
            borderRadius: native ? 22 : 16,
            background: dark
              ? native ? "#1e2d43" : "#2c2c2e"
              : native ? "#ffffff" : "#f0f4fb",
            border: dark
              ? native ? "1px solid #344964" : "1px solid #2c3e6b"
              : native ? "1px solid #e1e9f4" : "1px solid #e1e7f0",
            boxShadow: native
              ? dark
                ? "0 8px 24px rgba(0,0,0,0.18)"
                : "0 8px 24px rgba(38,72,126,0.08)"
              : undefined,
            marginBottom: native ? 16 : 20,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <span
              style={{
                color: dark
                  ? "#aab7ca"
                  : native ? "#71819a" : "#6e6e73",
                fontSize: 14,
              }}
            >
              Progression
            </span>

            <strong
              style={{
                color: dark
                  ? "#f0e6c8"
                  : native ? "#29466f" : "#173b70",
              }}
            >
              {jourActuel} /{" "}
              {total}
            </strong>
          </div>

          <div
            style={{
              width: "100%",
              height: native ? 9 : 10,
              background: dark
                ? "#344760"
                : native ? "#e4ecf7" : "#dce4f0",
              borderRadius: native ? 999 : 20,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${nativePourcentage}%`,
                height: "100%",
                background: native ? "#4f78d1" : "#c9a84c",
                borderRadius: native ? 999 : 20,
                transition:
                  "width 0.4s ease",
              }}
            />
          </div>

          <p
            style={{
              margin: "10px 0 0",
              color: dark
                  ? native ? "#aab7ca" : "#a1a1a6"
                : native ? "#71819a" : "#6e6e73",
              fontSize: 13,
            }}
          >
            {nativePourcentage}% du plan
            terminé
          </p>
        </div>}

        {/* ==================================================
            JOUR
        ================================================== */}

        <div
          className={!native ? "reading-plan-day-card" : undefined}
          id={native ? "native-reading-day" : undefined}
          tabIndex={native ? -1 : undefined}
          style={{
            padding: native ? 20 : 24,
            borderRadius: native ? 24 : 18,
            background: dark
              ? native ? "#19283d" : "#16243a"
              : "#ffffff",
            border: dark
              ? native ? "1px solid #344964" : "1px solid #2c3e6b"
              : native ? "1px solid #e1e9f4" : "1px solid #e1e7f0",
            boxShadow: native
              ? dark
                ? "0 10px 28px rgba(0,0,0,0.2)"
                : "0 10px 28px rgba(38,72,126,0.08)"
              : dark
                ? "0 5px 20px rgba(0,0,0,0.25)"
                : "0 5px 20px rgba(26,39,68,0.08)",
            marginBottom: native ? 16 : 20,
          }}
        >
          {/* HEADER */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent:
                "space-between",
              marginBottom: native ? 18 : 25,
            }}
          >
            <div>
              <div
                style={{
                  color: native ? "#5579bd" : "#c9a84c",
                  fontSize: native ? 10 : 12,
                  fontWeight: 700,
                  textTransform:
                    "uppercase",
                  letterSpacing: native ? "0.12em" : undefined,
                  marginBottom: 5,
                }}
              >
                Plan de lecture
              </div>

              <h2
                style={{
                  margin: 0,
                  color: dark
                    ? "#f0e6c8"
                    : "#173b70",
                  fontSize: native ? 23 : 24,
                  letterSpacing: native ? "-0.03em" : undefined,
                }}
              >
                Jour{" "}
                {jourActuel}
              </h2>
            </div>

            <div
              className={!native ? "reading-plan-day-number" : undefined}
              style={{
                width: native ? 52 : 46,
                height: native ? 52 : 46,
                borderRadius: native ? 16 : 12,
                background: dark
                  ? native ? "#263b57" : "#2c2c2e"
                  : native ? "#e9f0fc" : "#f0f4fb",
                border: `1px solid ${native ? dark ? "#47648b" : "#d6e2f4" : "#c9a84c"}`,
                color: native ? dark ? "#b9d1f6" : "#4f78c6" : "#c9a84c",
                display: "flex",
                alignItems:
                  "center",
                justifyContent:
                  "center",
                fontWeight: 700,
              }}
            >
              {jourActuel}
            </div>
          </div>

          {/* ==================================================
              MATIN
          ================================================== */}

          {jour.matin && (
            <div
              className={!native ? "reading-plan-reading-card" : undefined}
              role={!native ? "button" : undefined}
              tabIndex={!native ? 0 : undefined}
              aria-label={!native ? `Ouvrir la lecture du matin : ${jour.matin}` : undefined}
              onClick={() =>
                ouvrirLecture("matin")
              }
              onKeyDown={!native ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  ouvrirLecture("matin");
                }
              } : undefined}
              style={{
                padding: native ? 16 : 17,
                borderRadius: native ? 18 : 14,
                marginBottom: 12,
                border: dark
                  ? native ? "1px solid #344964" : "1px solid #2c3e6b"
                  : native ? "1px solid #e1e9f4" : "1px solid #e1e7f0",
                background: dark
                  ? native ? "#22334b" : "#2c2c2e"
                  : native ? "#f5f8fd" : "#f5f5f7",
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div
                    style={{
                      color: native ? "#5579bd" : "#c9a84c",
                      fontSize: native ? 10 : 12,
                      fontWeight: 700,
                      marginBottom: 6,
                      letterSpacing: native ? "0.1em" : undefined,
                    }}
                  >
                    MATIN
                  </div>

                  <div
                    style={{
                      color: dark
                        ? "#f0e6c8"
                        : native ? "#253f63" : "#173b70",
                      fontSize: native ? 15 : 16,
                      fontWeight: 600,
                    }}
                  >
                    {jour.matin}
                  </div>
                  {!native && (
                    <span className={`reading-plan-reading-status${matinLu ? " is-complete" : ""}`}>
                      {matinLu ? "Terminé" : "À lire"}
                    </span>
                  )}
                </div>

                <input
                  type="checkbox"
                  checked={matinLu}
                  onChange={(e) =>
                    changerMatin(
                      e.target.checked
                    )
                  }
                  onClick={(e) =>
                    e.stopPropagation()
                  }
                  style={{
                    width: 20,
                    height: 20,
                    accentColor: native ? "#4f78d1" : "#c9a84c",
                    cursor: "pointer",
                  }}
                />
              </div>
            </div>
          )}

          {/* ==================================================
              SOIR
          ================================================== */}

          {jour.soir && (
            <div
              className={!native ? "reading-plan-reading-card" : undefined}
              role={!native ? "button" : undefined}
              tabIndex={!native ? 0 : undefined}
              aria-label={!native ? `Ouvrir la lecture du soir : ${jour.soir}` : undefined}
              onClick={() =>
                ouvrirLecture("soir")
              }
              onKeyDown={!native ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  ouvrirLecture("soir");
                }
              } : undefined}
              style={{
                padding: native ? 16 : 17,
                borderRadius: native ? 18 : 14,
                marginBottom: native ? 20 : 25,
                border: dark
                  ? native ? "1px solid #344964" : "1px solid #2c3e6b"
                  : native ? "1px solid #e1e9f4" : "1px solid #e1e7f0",
                background: dark
                  ? native ? "#22334b" : "#2c2c2e"
                  : native ? "#f5f8fd" : "#f5f5f7",
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div
                    style={{
                      color: native ? "#5579bd" : "#c9a84c",
                      fontSize: native ? 10 : 12,
                      fontWeight: 700,
                      marginBottom: 6,
                      letterSpacing: native ? "0.1em" : undefined,
                    }}
                  >
                    SOIR
                  </div>

                  <div
                    style={{
                      color: dark
                        ? "#f0e6c8"
                        : native ? "#253f63" : "#173b70",
                      fontSize: native ? 15 : 16,
                      fontWeight: 600,
                    }}
                  >
                    {jour.soir}
                  </div>
                  {!native && (
                    <span className={`reading-plan-reading-status${soirLu ? " is-complete" : ""}`}>
                      {soirLu ? "Terminé" : "À lire"}
                    </span>
                  )}
                </div>

                <input
                  type="checkbox"
                  checked={soirLu}
                  onChange={(e) =>
                    changerSoir(
                      e.target.checked
                    )
                  }
                  onClick={(e) =>
                    e.stopPropagation()
                  }
                  style={{
                    width: 20,
                    height: 20,
                    accentColor: native ? "#4f78d1" : "#c9a84c",
                    cursor: "pointer",
                  }}
                />
              </div>
            </div>
          )}

          {/* ==================================================
              TERMINER
          ================================================== */}

          <button
            className={!native ? "reading-plan-complete-button" : undefined}
            onClick={terminerJour}
            disabled={
              !matinLu ||
              !soirLu
            }
            style={{
              width: "100%",
              padding: "14px 20px",
              borderRadius: native ? 16 : 12,
              border: "none",
              background:
                matinLu && soirLu
                  ? native ? "#4f78d1" : "#c9a84c"
                  : dark
                    ? native ? "#344761" : "#2c3e6b"
                    : native ? "#e1e9f5" : "#173b70",
              color: matinLu && soirLu
                ? "#fff"
                : native
                  ? dark ? "#c4d0e0" : "#73839d"
                  : "#fff",
              fontWeight: 700,
              fontSize: native ? 14 : 15,
              cursor:
                matinLu && soirLu
                  ? "pointer"
                  : "not-allowed",
              opacity:
                native ? 1 : matinLu && soirLu ? 1 : 0.75,
              display: "flex",
              alignItems: "center",
              justifyContent:
                "center",
              gap: 8,
            }}
          >
            {matinLu && soirLu ? (
              <>

                {jourActuel >=
                total
                  ? "Plan terminé"
                  : "Marquer comme terminé"}

              </>
            ) : (
              "Marquer comme terminé"
            )}
          </button>
        </div>

        {/* ==================================================
            ACTIONS
        ================================================== */}

        <div
          className={!native ? "reading-plan-actions" : undefined}
          style={{
            display: "grid",
            gridTemplateColumns:
              "1fr 1fr",
            gap: native ? 10 : 12,
          }}
        >
          <Link
            to="/Historique"
            style={{
              padding: native ? 14 : 15,
              borderRadius: native ? 16 : 12,
              border: dark
                ? native ? "1px solid #344964" : "1px solid #2c3e6b"
                : native ? "1px solid #e1e9f4" : "1px solid #dce4f0",
              background: dark
                ? native ? "#19283d" : "#16243a"
                : "#ffffff",
              color: dark
                ? "#f0e6c8"
                : native ? "#4c6fac" : "#173b70",
              fontWeight: 600,
              display: "flex",
              justifyContent:
                "center",
              alignItems: "center",
              gap: 8,
              textDecoration:
                "none",
              boxShadow: native
                ? dark
                  ? "0 6px 16px rgba(0,0,0,0.16)"
                  : "0 6px 16px rgba(38,72,126,0.06)"
                : undefined,
            }}
          >
            <History size={18} />
            Historique
          </Link>

          <Link
            to="/Rappel"
            style={{
              padding: native ? 14 : 15,
              borderRadius: native ? 16 : 12,
              border: dark
                ? native ? "1px solid #344964" : "1px solid #2c3e6b"
                : native ? "1px solid #e1e9f4" : "1px solid #dce4f0",
              background: dark
                ? native ? "#19283d" : "#16243a"
                : "#ffffff",
              color: dark
                ? "#f0e6c8"
                : native ? "#4c6fac" : "#173b70",
              fontWeight: 600,
              display: "flex",
              justifyContent:
                "center",
              alignItems: "center",
              gap: 8,
              textDecoration:
                "none",
              boxShadow: native
                ? dark
                  ? "0 6px 16px rgba(0,0,0,0.16)"
                  : "0 6px 16px rgba(38,72,126,0.06)"
                : undefined,
            }}
          >
            <Bell size={18} />
            Rappel
          </Link>
        </div>
      </div>
      {!native && (
        <ReadingPlanDashboardAside
          jourActuel={jourActuel}
          total={total}
          progression={nativePourcentage}
          jour={jour}
          matinLu={matinLu}
          soirLu={soirLu}
        />
      )}
      </div>
    </div>
  );
}

// ============================================================
// EXPORT
// ============================================================

export default Plandelecture;