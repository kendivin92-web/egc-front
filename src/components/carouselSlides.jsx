import React from "react";
import { FaBookBible } from "react-icons/fa6";
import { Link, useNavigate } from "react-router-dom";
import { FUTURE_FEATURES } from "./homeConfig.js";
import bibleReadingImage from "../assets/bible-reading.jpg";
import "./BibleResourcesEditorial.css";

// ============================================================
// ICONS
// ============================================================

export const Icon = ({ name, size = 24, color = "currentColor" }) => {
  if (name === "bible") {
    return <FaBookBible size={size} color={color} aria-hidden="true" focusable="false" />;
  }

  const icons = {
    home: (
      <path
        d="M3 12L12 3l9 9M5 10v10h5v-5h4v5h5V10"
        stroke={color}
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),

    location: (
      <>
        <path
          d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinejoin="round"
        />
        <circle
          cx="12"
          cy="10"
          r="2.5"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
      </>
    ),

    give: (
      <path
        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"
        fill={color}
        opacity="0"
      />
    ),

    profile: (
      <>
        <circle
          cx="12"
          cy="7"
          r="4"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
        <path
          d="M4 20c0-4 3.6-7 8-7s8 3 8 7"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),

    bell: (
      <>
        <path
          d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),

    user: (
      <>
        <circle
          cx="12"
          cy="7"
          r="4"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
        <path
          d="M4 20c0-4 3.6-7 8-7s8 3 8 7"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),

    calendar: (
      <>
        <rect
          x="3"
          y="4"
          width="18"
          height="18"
          rx="2"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
        <path
          d="M16 2v4M8 2v4M3 10h18"
          stroke={color}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </>
    ),

    phone: (
      <path
        d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.27-1.26a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92Z"
        stroke={color}
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),

    members: (
      <>
        <circle
          cx="9"
          cy="7"
          r="3"
          stroke={color}
          strokeWidth="1.7"
          fill="none"
        />
        <path
          d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"
          stroke={color}
          strokeWidth="1.7"
          fill="none"
        />
        <circle
          cx="17"
          cy="8"
          r="2.5"
          stroke={color}
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M21 20c0-2.8-2-5-4.5-5.3"
          stroke={color}
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),

    growth: (
      <>
        <circle
          cx="12"
          cy="12"
          r="3"
          stroke={color}
          strokeWidth="1.7"
          fill="none"
        />
        <path
          d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </>
    ),

    offerings: (
      <>
        <path
          d="M20 12V22H4V12"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M22 7H2v5h20V7z"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
        <path
          d="M12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"
          stroke={color}
          strokeWidth="1.7"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),

    ministry: (
      <>
        <path
          d="M12 2L8 6H4v4l-2 2 2 2v4h4l4 4 4-4h4v-4l2-2-2-2V6h-4l-4-4z"
          stroke={color}
          strokeWidth="1.6"
          fill="none"
          strokeLinejoin="round"
        />
        <circle
          cx="12"
          cy="12"
          r="3"
          stroke={color}
          strokeWidth="1.6"
          fill="none"
        />
      </>
    ),

    about: (
      <>
        <path
          d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
        <path
          d="M9 22V12h6v10"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinejoin="round"
        />
      </>
    ),

    media: (
      <>
        <polygon
          points="23 7 16 12 23 17 23 7"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinejoin="round"
        />
        <rect
          x="1"
          y="5"
          width="15"
          height="14"
          rx="2"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
      </>
    ),

    bible_book: (
      <>
        <path
          d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
          stroke={color}
          strokeWidth="1.8"
          fill="none"
        />
      </>
    ),

    prayer: (
      <>
        <path
          d="M12 21v-7m0 0-4.2-4.2A2 2 0 0 0 5 12.6l5.1 6h3.8l5.1-6a2 2 0 0 0-2.8-2.8L12 14Z"
          stroke={color}
          strokeWidth="1.7"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 10V4.5a1.5 1.5 0 0 1 3 0V11m0-1V3.5a1.5 1.5 0 0 1 3 0V10"
          stroke={color}
          strokeWidth="1.7"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),

    give2: (
      <path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
        stroke={color}
        strokeWidth="1.8"
        fill="none"
        strokeLinejoin="round"
      />
    ),

    sun: (
      <>
        <circle cx="12" cy="12" r="4" stroke={color} strokeWidth="1.8" />
        <path
          d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
          stroke={color}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </>
    ),

    moon: (
      <path
        d="M20.2 15.6A8.5 8.5 0 0 1 8.4 3.8 8.5 8.5 0 1 0 20.2 15.6Z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),

    chevronLeft: (
      <path
        d="M15 18l-6-6 6-6"
        stroke={color}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),

    chevronRight: (
      <path
        d="M9 18l6-6-6-6"
        stroke={color}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),

    news: (
      <>
        <path
          d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2zm0 0H6a2 2 0 0 1-2-2v-7"
          stroke={color}
          strokeWidth="1.7"
          fill="none"
        />
        <path
          d="M18 14H10M18 18H10M10 6h4v4h-4z"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </>
    ),
  };

  return (
    <svg
      className="site-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {icons[name] || null}
    </svg>
  );
};

// ============================================================
// BIBLE SCREEN
// ============================================================

export const BibleScreen = ({ dark }) => {
  return (
    <main className={`bible-page${dark ? " is-dark" : ""}`}>
      <section className="bible-hero">
        <div className="bible-hero-copy">
          <div className="bible-hero-icon" aria-hidden="true">
            <Icon name="bible" size={26} color={dark ? "#9bb8df" : "#173b70"} />
          </div>
          <span className="bible-eyebrow">VOTRE RENDEZ-VOUS AVEC DIEU</span>
          <h1>Grandis dans la foi, un chapitre à la fois.</h1>
          <p>
            Explore les Écritures, avance à ton rythme et garde chaque jour une
            place pour la Parole.
          </p>
          <div className="bible-hero-actions">
            <Link to="/lectureBible" className="bible-button bible-button-primary">
              <Icon name="bible" size={18} />
              Lire la Bible
            </Link>
            <Link
              to="/PlanDeLecture"
              state={{ showReadingPlanIntro: true }}
              className="bible-button bible-button-secondary"
            >
              Découvrir les plans
              <Icon name="chevronRight" size={17} />
            </Link>
          </div>
          <div className="bible-hero-benefits">
            <span><b aria-hidden="true">✓</b> Lecture hors ligne</span>
            <span><b aria-hidden="true">✓</b> Progression sauvegardée</span>
          </div>
        </div>
        <div className="bible-hero-media">
          <img
            src={bibleReadingImage}
            alt="Bible ouverte et carnet de notes posés sur une table"
          />
          <div className="bible-hero-note">
            <span className="bible-hero-note-icon" aria-hidden="true">
              <Icon name="bible" size={18} />
            </span>
            <span>
              <small>Un rendez-vous chaque jour</small>
              <strong>La Parole pour éclairer ton chemin</strong>
            </span>
          </div>
        </div>
      </section>

      <section className="bible-resources" aria-label="Ressources bibliques">
        <div className="bible-section-heading">
          <span className="bible-eyebrow">TES RESSOURCES</span>
          <h2>Tout pour vivre la Parole</h2>
          <p>Des outils simples pour nourrir ta foi au quotidien.</p>
        </div>
        <Link to="/lectureBible" className="bible-resource bible-resource-card">
          <span className="bible-resource-icon" aria-hidden="true">
            <Icon name="bible" size={23} />
          </span>
          <span className="bible-resource-copy">
            <strong>Lire la Bible</strong>
            <span>Parcourez les Saintes Écritures</span>
          </span>
          <span className="bible-resource-arrow" aria-hidden="true">
            <Icon name="chevronRight" size={19} />
          </span>
        </Link>

        <Link to="/PlanDeLecture" className="bible-resource bible-resource-card">
          <span className="bible-resource-icon" aria-hidden="true">
            <Icon name="calendar" size={23} />
          </span>
          <span className="bible-resource-copy">
            <strong>Plan de lecture de l’église</strong>
            <span>Avancez chaque jour dans la Parole</span>
          </span>
          <span className="bible-resource-arrow" aria-hidden="true">
            <Icon name="chevronRight" size={19} />
          </span>
        </Link>

        <Link to="/plan-lecture-personnalise" className="bible-resource bible-resource-card">
          <span className="bible-resource-icon" aria-hidden="true">
            <Icon name="calendar" size={23} />
          </span>
          <span className="bible-resource-copy">
            <strong>Plan de lecture personnalisé</strong>
            <span>Choisissez un thème et suivez vos lectures</span>
          </span>
          <span className="bible-resource-arrow" aria-hidden="true">
            <Icon name="chevronRight" size={19} />
          </span>
        </Link>

        <Link to="/encouragement" className="bible-resource bible-resource-card">
          <span className="bible-resource-icon" aria-hidden="true">
            <Icon name="bible" size={22} />
          </span>
          <span className="bible-resource-copy">
            <strong>Encouragement</strong>
            <span>Une parole pour fortifier votre foi</span>
          </span>
          <span className="bible-resource-arrow" aria-hidden="true">
            <Icon name="chevronRight" size={19} />
          </span>
        </Link>

        <Link to="/Historique" className="bible-resource bible-resource-card">
          <span className="bible-resource-icon" aria-hidden="true">
            <Icon name="news" size={22} />
          </span>
          <span className="bible-resource-copy">
            <strong>Historique de lecture</strong>
            <span>Retrouvez vos lectures précédentes</span>
          </span>
          <span className="bible-resource-arrow" aria-hidden="true">
            <Icon name="chevronRight" size={19} />
          </span>
        </Link>

        <Link to="/Rappel" className="bible-resource bible-resource-card">
          <span className="bible-resource-icon" aria-hidden="true">
            <Icon name="bell" size={22} />
          </span>
          <span className="bible-resource-copy">
            <strong>Rappels de lecture</strong>
            <span>Gérez vos rappels bibliques</span>
          </span>
          <span className="bible-resource-arrow" aria-hidden="true">
            <Icon name="chevronRight" size={19} />
          </span>
        </Link>
      </section>

      <section className="bible-how">
        <div className="bible-section-heading">
          <span className="bible-eyebrow">UN PAS À LA FOIS</span>
          <h2>Commence simplement</h2>
          <p>Installe un rythme de lecture qui te ressemble.</p>
        </div>
        <div className="bible-steps">
          <article className="bible-step">
            <span className="bible-step-number">01</span>
            <span className="bible-step-icon"><Icon name="bible" size={21} /></span>
            <h3>Choisis ta lecture</h3>
            <p>Ouvre un livre ou reprends là où tu t’étais arrêté.</p>
          </article>
          <article className="bible-step">
            <span className="bible-step-number">02</span>
            <span className="bible-step-icon"><Icon name="calendar" size={21} /></span>
            <h3>Avance à ton rythme</h3>
            <p>Un plan t’aide à garder le cap, jour après jour.</p>
          </article>
          <article className="bible-step">
            <span className="bible-step-number">03</span>
            <span className="bible-step-icon"><Icon name="news" size={21} /></span>
            <h3>Garde tes repères</h3>
            <p>Retrouve ton historique et tes versets favoris.</p>
          </article>
        </div>
      </section>

      <blockquote className="bible-daily-verse">
        <span className="bible-verse-label">UN VERSET POUR AUJOURD’HUI</span>
        <p>
          « Vous recevrez une puissance, le Saint-Esprit survenant sur vous, et
          vous serez mes témoins à Jérusalem, dans toute la Judée, dans la
          Samarie, et jusqu’aux extrémités de la terre. »
        </p>
        <cite>ACTES 1:8</cite>
      </blockquote>

      <section className="bible-cta">
        <div>
          <span className="bible-eyebrow">TON PROCHAIN CHAPITRE COMMENCE ICI</span>
          <h2>Prends un moment pour la Parole.</h2>
          <p>Quelques minutes peuvent nourrir ta foi pour toute la journée.</p>
        </div>
        <Link to="/lectureBible" className="bible-button bible-button-cta">
          Ouvrir la Bible
          <Icon name="chevronRight" size={18} />
        </Link>
      </section>
    </main>
  );
};

// ============================================================
// ENCOURAGEMENT SCREEN
// ============================================================

export const EncouragementScreen = ({ dark }) => {
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: "100%",
        padding: "24px 20px 32px",
        background: dark ? "#101A2A" : "#F7F9FC",
      }}
    >
      {/* RETOUR */}
      <button
        onClick={() => navigate(-1)}
        aria-label="Retour"
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          border: "none",
          background: dark ? "#1E2D45" : "#FFFFFF",
          color: dark ? "#F5E6B8" : "#1A2744",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          boxShadow: dark
            ? "0 4px 12px rgba(0,0,0,0.2)"
            : "0 4px 12px rgba(31,50,81,0.08)",
        }}
      >
        <Icon name="chevronLeft" size={22} />
      </button>

      {/* CONTENU */}
      <div
        style={{
          marginTop: 35,
          padding: "32px 22px",
          borderRadius: 24,
          background: dark
            ? "linear-gradient(135deg, #1E2D45, #253A5A)"
            : "#FFFFFF",
          textAlign: "center",
          boxShadow: dark
            ? "0 10px 30px rgba(0,0,0,0.25)"
            : "0 10px 25px rgba(31,50,81,0.08)",
        }}
      >
        <div style={{ fontSize: 45, marginBottom: 15 }}>
          📖
        </div>

        <h2
          style={{
            color: dark ? "#F5E6B8" : "#1A2744",
            fontSize: 23,
            marginBottom: 18,
          }}
        >
          Un encouragement pour aujourd'hui
        </h2>

        <p
          style={{
            color: dark ? "#D8E1ED" : "#53627A",
            fontSize: 15,
            lineHeight: 1.7,
          }}
        >
          Prenez quelques minutes aujourd'hui pour lire la Parole de Dieu.
          Même un seul passage peut apporter la paix, la sagesse et la force
          dont vous avez besoin.
        </p>

        <div
          style={{
            marginTop: 25,
            padding: "18px",
            borderRadius: 16,
            background: dark ? "#2A3B57" : "#F8F4E8",
            color: dark ? "#F5E6B8" : "#705B20",
            fontSize: 14,
            fontStyle: "italic",
            lineHeight: 1.6,
          }}
        >
          « Ta parole est une lampe à mes pieds, et une lumière sur mon
          sentier. »
          <br />
          <strong>— Psaume 119:105</strong>
        </div>

        <Link
          to="/lectureBible"
          style={{
            display: "block",
            marginTop: 24,
            padding: "14px",
            borderRadius: 14,
            background: "#C9A84C",
            color: "#FFFFFF",
            textDecoration: "none",
            fontWeight: 700,
          }}
        >
          Commencer ma lecture
        </Link>
      </div>
    </div>
  );
};

// ============================================================
// PROFILE SCREEN
// ============================================================

export const ProfileScreen = ({ dark }) => {
  const navigate = useNavigate();

  const menuItems = [
    { label: "Inscription", path: "/Inscription" },
    { label: "Se connecter", path: "/connexion" },
    { label: "A propos", path: "/about" },
  ];

  return (
    <div
      style={{
        padding: "30px 20px",
        background: dark ? "#101A2A" : "#F7F9FC",
        minHeight: "100%",
      }}
    >
      {/* RETOUR */}
      <button
        onClick={() => navigate(-1)}
        aria-label="Retour"
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          border: "none",
          background: dark ? "#1E2D45" : "#FFFFFF",
          color: dark ? "#F5E6B8" : "#1A2744",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          marginBottom: 25,
        }}
      >
        <Icon name="chevronLeft" size={22} />
      </button>

      {menuItems.map((item) => (
        <Link
          key={item.label}
          to={item.path}
          style={{
            textDecoration: "none",
            display: "block",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 18px",
              marginBottom: 10,
              background: dark ? "#1E2D45" : "#FFFFFF",
              borderRadius: 14,
              cursor: "pointer",
              border: `1px solid ${dark ? "#324867" : "#E5ECF8"}`,
            }}
          >
            <span
              style={{
                color: dark ? "#E8DFC0" : "#1A2744",
                fontSize: 14,
                fontWeight: 500,
              }}
            >
              {item.label}
            </span>

            <span
              style={{
                color: "#C9A84C",
                fontSize: 22,
              }}
            >
              ›
            </span>
          </div>
        </Link>
      ))}

      <section className="profile-future-versions" aria-labelledby="profile-future-title">
        <div className="profile-future-heading">
          <div>
            <span className="home-eyebrow">À VENIR</span>
            <h2 id="profile-future-title">Nos futures versions</h2>
          </div>
          <span className="home-section-count">
            {String(FUTURE_FEATURES.length).padStart(2, "0")}
          </span>
        </div>
        <div className="profile-future-grid">
          {FUTURE_FEATURES.map((feature) => (
            <Link
              key={feature.id}
              to={feature.path}
              className="profile-future-card"
            >
              <span className="profile-future-icon" aria-hidden="true">
                <Icon name={feature.icon} size={23} />
              </span>
              <span className="profile-future-copy">
                <strong>{feature.label}</strong>
                <small>Prévu dans une prochaine version</small>
              </span>
              <span className="profile-future-status">À venir</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};