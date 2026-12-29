// src/screens/FormationScreen.jsx
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_URL as API } from "../services/apiConfig";
import formationsInvitation from "../assets/formations-invitation.jpeg";
import "./FormationsWeb.css";

const FORMATION_INTRO_DURATION_MS = 15000;
const FORMATION_INTRO_MESSAGES = [
  "Inscrivez-vous aux formations afin de prendre part aux prochaines sessions.",
  "La formation de la Miséricorde est le premier module pour intégrer le service de l’Église.",
  "Règle de validation : bien comprendre le contenu et ne pas avoir deux absences pendant une formation.",
  "Que le Seigneur vous guide tout au long de ce parcours.",
];

// ── Icône Formation ──────────────────────────────────────────
const FormationIcon = () => (
  <div
    className="formation-icon"
    aria-hidden="true"
    style={{
      width: 50,
      height: 50,
      borderRadius: 12,
      background: "#d4af37",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 24,
    }}
  >
    📖
  </div>
);

// ── Styles ──────────────────────────────────────────────────
const S = {
  overlay: (native) => ({
    position: "fixed",
    inset: 0,
    background: native ? "rgba(0,0,0,0.55)" : "rgba(40,25,76,0.72)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
    padding: native ? "0 16px" : "0",
    overflowY: native ? undefined : "auto",
  }),

  modal: (dark, native) => ({
    background: native ? (dark ? "#2c2c2e" : "#fff") : "#fbf9ff",
    border: native ? undefined : "1px solid rgba(112, 82, 184, 0.2)",
    borderRadius: native ? 16 : 20,
    boxShadow: native ? undefined : "0 24px 70px rgba(55, 35, 99, 0.22)",
    boxSizing: native ? undefined : "border-box",
    padding: "24px",
    width: "100%",
    maxWidth: native ? 380 : 600,
  }),

  input: (dark, native) => ({
    width: "100%",
    padding: native ? "12px" : "14px 16px",
    marginBottom: native ? 12 : 0,
    borderRadius: native ? 10 : 16,
    border: `1px solid ${native ? (dark ? "#38383a" : "#d2d2d7") : "#e1d8f2"}`,
    background: native ? (dark ? "#242426" : "#f5f5f7") : "#fff",
    color: native ? (dark ? "#f5f5f7" : "#173b70") : "#282044",
    outline: "none",
    boxSizing: "border-box",
    fontSize: native ? undefined : "clamp(16px, calc(1.3vw + 6px), 18px)",
    fontFamily: native ? undefined : "inherit",
  }),

  btnPrimary: (native) => ({
    width: "100%",
    minHeight: native ? undefined : "clamp(54px, calc(5.5vw + 12px), 72px)",
    padding: native ? "12px" : "14px 16px",
    border: "none",
    borderRadius: native ? 10 : 16,
    background: native ? "#d4af37" : "#714dad",
    color: "#fff",
    fontWeight: native ? 600 : 700,
    cursor: "pointer",
    marginTop: native ? 10 : "clamp(18px, calc(2vw + 4px), 24px)",
    fontSize: native ? undefined : "clamp(15px, calc(1.4vw + 5px), 19px)",
  }),

  btnCancel: (dark, native) => ({
    width: "100%",
    minHeight: native ? undefined : "clamp(52px, calc(2vw + 34px), 58px)",
    padding: native ? "12px" : "12px 16px",
    marginTop: native ? 8 : 12,
    borderRadius: native ? 10 : 16,
    border: `1px solid ${native ? (dark ? "#38383a" : "#d2d2d7") : "#d9cdee"}`,
    background: "transparent",
    color: native ? "#6e6e73" : "#714dad",
    cursor: "pointer",
    fontSize: native ? undefined : "clamp(15px, calc(1.2vw + 6px), 18px)",
  }),
};

// ── Carte Formation ─────────────────────────────────────────
const FormationRow = ({ dark, formation, onClick }) => (
  <div
    className="formation-row"
    onClick={() => onClick(formation)}
    style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      padding: "14px 16px",
      marginBottom: 12,
      borderRadius: 14,
      cursor: "pointer",
      background: dark ? "#2c2c2e" : "#f0f4fb",
      transition: "0.2s",
    }}
  >
    <FormationIcon />

    <div className="formation-row-copy" style={{ flex: 1, textAlign: "left" }}>
      <p
        style={{
          margin: 0,
          fontWeight: 600,
          color: dark ? "#f0e6c8" : "#173b70",
        }}
      >
        {formation}
      </p>

      <p
        style={{
          margin: 0,
          fontSize: 12,
          color: dark ? "#6e6e73" : "#8896b3",
        }}
      >
        Cliquez pour vous inscrire
      </p>
    </div>

    <span style={{ color: "#d4af37", fontWeight: 700 }}>→</span>
  </div>
);

const FormationCourseCard = ({ formation, index, onClick }) => {
  const cardRef = useRef(null);
  const [isVisible, setIsVisible] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const card = cardRef.current;
    if (!card || !("IntersectionObserver" in window)) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <button
      ref={cardRef}
      type="button"
      className={`formation-web-course-card${isVisible ? " is-visible" : ""}`}
      style={{ "--card-reveal-delay": `${index * 70}ms` }}
      onClick={() => onClick(formation.title)}
    >
      <span className="formation-web-course-card-top">
        <span className="formation-web-course-number">{String(index + 1).padStart(2, "0")}</span>
        <span className="formation-web-course-icon" aria-hidden="true">↗</span>
      </span>
      <span className="formation-web-course-eyebrow">PARCOURS DE FORMATION</span>
      <span className="formation-web-course-title">{formation.title}</span>
      <span className="formation-web-course-description">{formation.description}</span>
      <span className="formation-web-course-action">
        <span className="formation-web-course-action-label">Je m’inscris</span>
        <span className="formation-web-course-action-icon" aria-hidden="true">→</span>
      </span>
    </button>
  );
};

const PublishedFormationCard = ({ formation, onClick }) => {
  const image = formation.image
    ? /^https?:\/\//i.test(formation.image)
      ? formation.image
      : `${API}${formation.image}`
    : "";

  return (
    <button
      type="button"
      className="formation-web-published-card"
      onClick={() => onClick(formation.title)}
    >
      {image ? (
        <img src={image} alt="" />
      ) : (
        <span className="formation-web-published-placeholder" aria-hidden="true">📖</span>
      )}
      <span className="formation-web-published-copy">
        <span className="formation-web-published-eyebrow">FORMATION DISPONIBLE</span>
        <strong>{formation.title}</strong>
        <span>{[formation.date || "Date à confirmer", formation.lieu].filter(Boolean).join(" · ")}</span>
        {formation.contenu && <span>{formation.contenu}</span>}
        <span className="formation-web-published-action">S’inscrire <span aria-hidden="true">→</span></span>
      </span>
    </button>
  );
};

// ── Modal d'inscription ─────────────────────────────────────
const FormationModal = ({ formation, dark, onClose, native }) => {
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState("");
  const [webError, setWebError] = useState("");
  const [webSubmitted, setWebSubmitted] = useState(false);
  const requestKeyRef = useRef(null);

  const [form, setForm] = useState({
    nom: "",
    prenom: "",
    nomComplet: "",
    telephone: "",
    email: "",
    eglise: "",
    adresse: "",
    ville: "",
    arrondissement: "",
  });

  const steps = [
    { title: "Votre identité", description: "Commençons par vos nom et prénom." },
    { title: "Vos coordonnées", description: "Indiquez un téléphone pour vous joindre." },
    { title: "Votre adresse", description: "Précisez où vous résidez." },
  ];

  const fieldsByStep = [
    [
      { name: "nom", placeholder: "Nom", autoComplete: "family-name" },
      { name: "prenom", placeholder: "Prénom", autoComplete: "given-name" },
    ],
    [
      { name: "telephone", placeholder: "Téléphone", type: "tel", autoComplete: "tel" },
      { name: "email", placeholder: "Email", type: "email", autoComplete: "email" },
    ],
    [
      { name: "adresse", placeholder: "Adresse", autoComplete: "street-address" },
      { name: "ville", placeholder: "Ville", autoComplete: "address-level2" },
      { name: "arrondissement", placeholder: "Arrondissement", autoComplete: "address-level3" },
    ],
  ];

  const handleChange = (e) => {
    requestKeyRef.current = null;
    setStepError("");
    setWebError("");
    setForm((current) => ({
      ...current,
      [e.target.name]: e.target.value,
    }));
  };

  const validateStep = (stepIndex) => {
    if (stepIndex === 0 && (!form.nom.trim() || !form.prenom.trim())) {
      return "Veuillez renseigner votre nom et votre prénom.";
    }
    if (stepIndex === 1 && !/^\d{9}$/.test(form.telephone.replace(/\D/g, ""))) {
      return "Veuillez saisir un numéro de téléphone valide à 9 chiffres.";
    }
    if (
      stepIndex === 2 &&
      (form.adresse.trim().length < 3 ||
        form.ville.trim().length < 2 ||
        form.arrondissement.trim().length < 2)
    ) {
      return "Veuillez renseigner votre adresse, votre ville et votre arrondissement.";
    }
    return "";
  };

  const goToNextStep = () => {
    const error = validateStep(step);
    if (error) {
      setStepError(error);
      return;
    }
    setStepError("");
    setStep((current) => Math.min(current + 1, steps.length - 1));
  };

  const goToPreviousStep = () => {
    setStepError("");
    setStep((current) => Math.max(current - 1, 0));
  };

  const handleSubmit = async () => {
    for (let stepIndex = 0; stepIndex < steps.length; stepIndex += 1) {
      const error = validateStep(stepIndex);
      if (error) {
        setStep(stepIndex);
        setStepError(error);
        return;
      }
    }

    try {
      setLoading(true);
      requestKeyRef.current ??= crypto.randomUUID();

      const response = await fetch(
        `${API}/api/formations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": requestKeyRef.current,
          },
          body: JSON.stringify({
            formation,
            ...form,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Erreur lors de l’inscription.");
      }

      alert(
        `✅ Votre demande d'inscription à la formation "${formation}" a été envoyée.`
      );

      onClose();
    } catch (error) {
      alert(error.message || "Erreur lors de l'envoi.");
    } finally {
      setLoading(false);
    }
  };

  const handleWebSubmit = async (event) => {
    event.preventDefault();
    setWebError("");

    const nameParts = form.nomComplet.trim().split(/\s+/);
    const telephoneDigits = form.telephone.replace(/\D/g, "");
    if (nameParts.length < 2) {
      setWebError("Veuillez saisir votre nom et votre prénom.");
      return;
    }
    if (telephoneDigits.length < 8 || telephoneDigits.length > 12) {
      setWebError("Veuillez saisir un numéro de téléphone valide.");
      return;
    }
    if (!form.eglise) {
      setWebError("Veuillez choisir l’église EGC que vous fréquentez.");
      return;
    }
    if (
      form.adresse.trim().length < 3 ||
      form.ville.trim().length < 2 ||
      form.arrondissement.trim().length < 2
    ) {
      setWebError("Veuillez compléter votre adresse, votre ville et votre arrondissement.");
      return;
    }

    try {
      setLoading(true);
      requestKeyRef.current ??= crypto.randomUUID();
      const response = await fetch(`${API}/api/formations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": requestKeyRef.current,
        },
        body: JSON.stringify({
          formation,
          nom: nameParts.slice(1).join(" "),
          prenom: nameParts[0],
          telephone: form.telephone,
          eglise: form.eglise,
          adresse: form.adresse,
          ville: form.ville,
          arrondissement: form.arrondissement,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Impossible d’envoyer votre inscription.");
      }
      setWebSubmitted(true);
    } catch (error) {
      setWebError(error.message || "Une erreur est survenue pendant l’inscription.");
    } finally {
      setLoading(false);
    }
  };

  const courseDetails = {
    "Miséricorde": {
      summary: "Le premier module pour intégrer le service de l’Église.",
      program: [
        "Découvrir la place de la miséricorde dans la foi chrétienne.",
        "Réfléchir à la manière de servir au sein de l’Église.",
        "Identifier les prochaines étapes de votre parcours.",
      ],
    },
    "Serviteur": {
      summary: "Un parcours pour découvrir le service et prendre part à la vie de l’Église.",
      program: [
        "Explorer les fondements bibliques du service.",
        "Échanger sur les différentes manières de contribuer.",
        "Découvrir les prochaines étapes du parcours.",
      ],
    },
    "La Grâce": {
      summary: "Un parcours pour approfondir la grâce au cœur de la foi chrétienne.",
      program: [
        "Découvrir la grâce à travers les Écritures.",
        "Approfondir sa place dans la vie chrétienne.",
        "Échanger et avancer dans votre parcours de foi.",
      ],
    },
  }[formation] || {
    summary: "Découvrez ce parcours de formation EGC et ses prochaines étapes.",
    program: [
      "Découvrir les objectifs du parcours.",
      "Échanger autour de la formation.",
      "Recevoir les prochaines informations de l’équipe EGC.",
    ],
  };

  if (!native) {
    return (
      <div className="formation-modal-overlay is-web" onClick={onClose}>
        <section
          className="formation-modal-card is-web formation-web-registration"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="formation-modal-title"
        >
          <div className="formation-web-registration-header">
            <div>
              <span>PARCOURS DE FORMATION · EGC</span>
              <h2 id="formation-modal-title">{formation}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Fermer">×</button>
          </div>
          {webSubmitted ? (
            <div className="formation-web-registration-success" role="status">
              <span aria-hidden="true">✓</span>
              <h3>Votre demande a bien été envoyée.</h3>
              <p>L’équipe EGC vous communiquera les prochaines informations concernant le parcours « {formation} ».</p>
              <button type="button" onClick={onClose}>Fermer</button>
            </div>
          ) : (
            <div className="formation-web-registration-content">
              <div className="formation-web-registration-program">
                <span className="formation-web-registration-eyebrow">À PROPOS DU PARCOURS</span>
                <p>{courseDetails.summary}</p>
                <h3>Au programme</h3>
                <ul>
                  {courseDetails.program.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <form className="formation-web-registration-form" onSubmit={handleWebSubmit}>
                <span className="formation-web-registration-eyebrow">DEMANDE D’INSCRIPTION</span>
                <label>
                  Nom complet
                  <input
                    name="nomComplet"
                    autoComplete="name"
                    placeholder="Votre nom et prénom"
                    required
                    value={form.nomComplet}
                    onChange={handleChange}
                  />
                </label>
                <label>
                  Téléphone / WhatsApp
                  <input
                    name="telephone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+242 06 000 00 00"
                    required
                    value={form.telephone}
                    onChange={handleChange}
                  />
                </label>
                <label>
                  Église EGC fréquentée
                  <select name="eglise" required value={form.eglise} onChange={handleChange}>
                    <option value="">Choisir un lieu</option>
                    <option value="Église principale — Brazzaville">Église principale — Brazzaville</option>
                    <option value="Église EGC — Pointe-Noire">Église EGC — Pointe-Noire</option>
                    <option value="Église EGC — Oyo">Église EGC — Oyo</option>
                    <option value="Autre assemblée EGC">Autre assemblée EGC</option>
                  </select>
                </label>
                <div className="formation-web-registration-address">
                  <label>
                    Adresse
                    <input
                      name="adresse"
                      autoComplete="street-address"
                      placeholder="Adresse de résidence"
                      required
                      value={form.adresse}
                      onChange={handleChange}
                    />
                  </label>
                  <label>
                    Ville
                    <input
                      name="ville"
                      autoComplete="address-level2"
                      placeholder="Votre ville"
                      required
                      value={form.ville}
                      onChange={handleChange}
                    />
                  </label>
                  <label>
                    Arrondissement
                    <input
                      name="arrondissement"
                      autoComplete="address-level3"
                      placeholder="Votre arrondissement"
                      required
                      value={form.arrondissement}
                      onChange={handleChange}
                    />
                  </label>
                </div>
                {webError && <p className="formation-web-registration-error" role="alert">{webError}</p>}
                <button className="formation-web-registration-submit" type="submit" disabled={loading}>
                  {loading ? "Envoi en cours…" : "Envoyer ma demande"}
                  <span aria-hidden="true">→</span>
                </button>
                <p className="formation-web-registration-note">Les informations de résidence sont demandées pour compléter votre dossier d’inscription.</p>
              </form>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className={`formation-modal-overlay${native ? " is-native" : " is-web"}`} style={S.overlay(native)} onClick={onClose}>
      <div
        className={`formation-modal-card${native ? " is-native" : " is-web"}`}
        style={S.modal(dark, native)}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="formation-modal-title"
      >
        {native ? (
          <>
            <div className="formation-modal-heading">
              <div>
                <span>PARCOURS DE FORMATION</span>
                <h3 id="formation-modal-title">{formation}</h3>
              </div>
              <button
                className="formation-modal-close"
                type="button"
                onClick={onClose}
                aria-label="Fermer le formulaire"
              >
                ×
              </button>
            </div>
            <p className="formation-modal-intro">
              Renseignez vos coordonnées pour envoyer votre demande d’inscription.
            </p>
          </>
        ) : (
          <h3
            id="formation-modal-title"
            style={{
              color: native ? (dark ? "#f0e6c8" : "#173b70") : "#282044",
              marginTop: 0,
            }}
          >
            Formation : {formation}
          </h3>
        )}
        <div className="formation-modal-step" aria-live="polite">
          <div
            className="formation-modal-progress"
            role="progressbar"
            aria-label={`Étape ${step + 1} sur ${steps.length}`}
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step + 1}
          >
            <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
          <p>ÉTAPE {step + 1} SUR {steps.length}</p>
          <h4>{steps[step].title}</h4>
          <span>{steps[step].description}</span>
        </div>
        <div className="formation-modal-fields">
          {fieldsByStep[step].map((field) => (
            <input
              key={field.name}
              className="formation-modal-input"
              style={S.input(dark, native)}
              placeholder={field.placeholder}
              name={field.name}
              type={field.type || "text"}
              autoComplete={field.autoComplete}
              aria-label={field.placeholder}
              value={form[field.name]}
              onChange={handleChange}
            />
          ))}
        </div>

        {stepError && (
          <p className="formation-modal-step-error" role="alert">
            {stepError}
          </p>
        )}

        {step > 0 && (
          <button
            className="formation-modal-cancel"
            style={S.btnCancel(dark, native)}
            type="button"
            onClick={goToPreviousStep}
            disabled={loading}
          >
            Précédent
          </button>
        )}

        {step < steps.length - 1 ? (
          <button
            className="formation-modal-submit"
            style={S.btnPrimary(native)}
            type="button"
            onClick={goToNextStep}
          >
            Continuer
          </button>
        ) : (
          <button
            className="formation-modal-submit"
            style={S.btnPrimary(native)}
            type="button"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading
              ? "Envoi..."
              : "S'inscrire ou se preinscrire à la formation"}
          </button>
        )}

        <button
          className="formation-modal-cancel"
          style={S.btnCancel(dark, native)}
          type="button"
          onClick={onClose}
        >
          Annuler
        </button>
      </div>
    </div>
  );
};

// ── Écran principal ──────────────────────────────────────────
const FormationScreen = ({ dark = false, native = false }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedFormation, setSelectedFormation] =
    useState(null);
  const [publishedFormations, setPublishedFormations] = useState([]);
  const [formationsLoading, setFormationsLoading] = useState(true);
  const [formationsError, setFormationsError] = useState("");
  const [showFormations, setShowFormations] = useState(native);
  const [introMessageIndex, setIntroMessageIndex] = useState(0);

  const formations = [
    "Miséricorde",
    "Serviteur",
    "La Grâce",
    "Autre a preciser",
  ];
  const webFormations = [
    {
      title: "Miséricorde",
      description: "Le premier module pour intégrer le service de l'Église.",
    },
    {
      title: "Serviteur",
      description: "Cliquez pour découvrir ce parcours et envoyer votre inscription.",
    },
    {
      title: "La Grâce",
      description: "Cliquez pour découvrir ce parcours et envoyer votre inscription.",
    },
  ];

  useEffect(() => {
    const controller = new AbortController();
    const loadFormations = async () => {
      setFormationsLoading(true);
      setFormationsError("");
      try {
        const response = await fetch(`${API}/api/annonces`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Impossible de charger les formations.");
        if (!Array.isArray(data)) throw new Error("La liste des formations est invalide.");
        setPublishedFormations(
          data.filter((item) => item.type === "Formation"),
        );
      } catch (requestError) {
        if (controller.signal.aborted) return;
        console.error("Impossible de charger les formations publiées :", requestError);
        setFormationsError(requestError.message || "Impossible de charger les formations.");
      } finally {
        if (!controller.signal.aborted) setFormationsLoading(false);
      }
    };
    loadFormations();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const formationId = searchParams.get("formationId");
    if (!formationId || formationsLoading) return;
    const formation = publishedFormations.find(
      (item) => String(item.id) === formationId,
    );
    if (formation) {
      setSelectedFormation(formation.title);
    } else {
      setFormationsError("Cette formation n’est plus disponible.");
    }
    setSearchParams({}, { replace: true });
  }, [formationsLoading, publishedFormations, searchParams, setSearchParams]);

  useEffect(() => {
    if (!native) return undefined;
    import("./Formations.css").catch((error) => {
      console.error("Impossible de charger le thème Formation Android :", error);
    });
    return undefined;
  }, [native]);

  useEffect(() => {
    if (native) {
      setShowFormations(true);
      return undefined;
    }

    setShowFormations(false);
    setIntroMessageIndex(0);
    const messageTimer = window.setInterval(() => {
      setIntroMessageIndex((index) => (index + 1) % FORMATION_INTRO_MESSAGES.length);
    }, FORMATION_INTRO_DURATION_MS / FORMATION_INTRO_MESSAGES.length);
    const formationTimer = window.setTimeout(
      () => setShowFormations(true),
      FORMATION_INTRO_DURATION_MS,
    );
    return () => {
      window.clearInterval(messageTimer);
      window.clearTimeout(formationTimer);
    };
  }, [native]);

  return (
    <div
      className={`formation-screen${native ? " is-native" : " is-web"}${dark ? " is-dark" : ""}`}
      style={native ? {
        padding: "40px 20px",
        maxWidth: 450,
        margin: "0 auto",
        textAlign: "center",
      } : undefined}
    >
      {!native && (
        <section className="formation-web-intro" aria-labelledby="formation-web-intro-title">
          <div className="formation-web-intro-copy">
            <span className="formation-web-intro-eyebrow">FORMATION · ÉGLISE GLORIEUSE DU CHRIST</span>
            <h1 id="formation-web-intro-title" aria-live="polite" aria-atomic="true">
              <span className="formation-web-intro-message" key={introMessageIndex}>
                {FORMATION_INTRO_MESSAGES[introMessageIndex]}
              </span>
            </h1>
            <p>Grandissez dans la foi et préparez-vous à servir.</p>
            <div className="formation-web-intro-pagination" role="group" aria-label="Messages de présentation">
              {FORMATION_INTRO_MESSAGES.map((message, index) => (
                <button
                  key={message}
                  type="button"
                  className={index === introMessageIndex ? "is-active" : ""}
                  aria-label={`Afficher le message ${index + 1}`}
                  aria-pressed={index === introMessageIndex}
                  onClick={() => setIntroMessageIndex(index)}
                />
              ))}
            </div>
          </div>
          <div className="formation-web-intro-visual">
            <img
              className="formation-web-intro-photo"
              src={formationsInvitation}
              alt=""
            />
          </div>
        </section>
      )}

      {native && (
        <>
          <header className="formation-page-heading">
            <span>EGC · GRANDIR DANS LA FOI</span>
            <h1>Nos formations</h1>
            <p>Choisissez un parcours pour approfondir votre marche avec Dieu.</p>
          </header>
          <section className="formation-highlight" aria-label="Parcours de formation EGC">
            <span>VOTRE PROCHAIN PAS</span>
            <strong>Grandissez à votre rythme</strong>
            <p>Découvrez nos parcours et inscrivez-vous en quelques instants.</p>
          </section>
          <div className="formation-section-heading">
            <h2>Parcours disponibles</h2>
            <span>{formations.length} parcours</span>
          </div>
        </>
      )}

      <section className="formation-web-curriculum formation-web-list-enter" aria-labelledby="formation-web-published-title">
        <header className="formation-web-curriculum-heading">
          <div>
            <span className="formation-web-curriculum-eyebrow">INSCRIPTIONS OUVERTES</span>
            <h2 id="formation-web-published-title">Formations disponibles</h2>
            <p>Les sessions publiées par l’administration sont affichées ici et dans le carrousel d’accueil.</p>
          </div>
        </header>
        {formationsError && <p className="formation-web-published-message" role="alert">{formationsError}</p>}
        {formationsLoading ? (
          <p className="formation-web-published-message" role="status">Chargement des formations…</p>
        ) : publishedFormations.length ? (
          <div className="formation-web-published-grid">
            {publishedFormations.map((formation) => (
              <PublishedFormationCard
                key={formation.id}
                formation={formation}
                onClick={setSelectedFormation}
              />
            ))}
          </div>
        ) : (
          <p className="formation-web-published-message">Aucune session n’est ouverte pour le moment.</p>
        )}
      </section>

      {showFormations && (
        native ? (
          <div className="formation-list">
            {formations.map((formation) => (
              <FormationRow
                key={formation}
                formation={formation}
                dark={dark}
                onClick={setSelectedFormation}
              />
            ))}
          </div>
        ) : (
          <section className="formation-web-curriculum formation-web-course-section formation-web-list-enter" aria-labelledby="formation-web-curriculum-title">
            <header className="formation-web-curriculum-heading">
              <div>
                <span className="formation-web-curriculum-eyebrow">GRANDIR DANS LA FOI</span>
                <h2 id="formation-web-curriculum-title">Les parcours de formation</h2>
                <p>Choisissez un parcours et inscrivez-vous pour prendre part aux prochaines formations.</p>
              </div>
            </header>
            <div className="formation-web-course-grid">
              {webFormations.map((formation, index) => (
                <FormationCourseCard
                  key={formation.title}
                  formation={formation}
                  index={index}
                  onClick={setSelectedFormation}
                />
              ))}
            </div>
          </section>
        )
      )}

      {selectedFormation && (
        <FormationModal
          formation={selectedFormation}
          dark={dark}
          native={native}
          onClose={() =>
            setSelectedFormation(null)
          }
        />
      )}
    </div>
  );
};

export default FormationScreen;