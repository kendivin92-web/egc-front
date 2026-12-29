import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import logo from "../assets/logoNew-transparent.png";
import { getWriteOnDuration, useWriteOnCarousel } from "./writeOnCarousel.js";
import { WriteOnText } from "./WriteOnText.jsx";
import "./MemberLogin.css";

const LOGIN_PHASES = [
  {
    id: "welcome",
    title: "Rejoignez la communauté de l’Église Glorieuse du Christ",
    showLogo: true,
  },
  {
    id: "vision",
    title:
      "Nous sommes une communauté de foi et notre objectif est de croître jusqu’à manifester Christ dans sa plénitude.",
    showLogo: false,
  },
];

const PHONE_PATTERN = "[+][1-9][0-9]{7,14}";

export default function MemberLogin() {
  const navigate = useNavigate();
  const isAndroidApp = Capacitor.getPlatform() === "android";
  const [activePhase, setActivePhase] = useState(0);
  const [phone, setPhone] = useState("");
  const [feedback, setFeedback] = useState("");
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const activeSlide = LOGIN_PHASES[activePhase];
  const isLoginSlideWriting = useWriteOnCarousel(
    activeSlide.id,
    getWriteOnDuration(activeSlide.title),
    isAndroidApp,
  );

  useEffect(() => {
    if (!isAndroidApp) return undefined;

    let active = true;
    import("@capacitor-firebase/authentication")
      .then(({ FirebaseAuthentication }) => FirebaseAuthentication.getCurrentUser())
      .then(({ user }) => {
        if (active) setFirebaseUser(user);
      })
      .catch((error) => {
        console.error("Impossible de restaurer la session Firebase :", error);
        if (active) {
          setFeedback(
            "Impossible de vérifier la session Google. Vérifiez la configuration Firebase Android.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [isAndroidApp]);

  useEffect(() => {
    if (
      (isAndroidApp && isLoginSlideWriting) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return undefined;

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setActivePhase((current) => (current + 1) % LOGIN_PHASES.length);
      }
    }, 6500);

    return () => window.clearInterval(timer);
  }, [isAndroidApp, isLoginSlideWriting]);

  const handlePhoneSubmit = (event) => {
    event.preventDefault();
    setFeedback(
      "La vérification par SMS sera disponible après la configuration de l’authentification.",
    );
  };

  const handleGoogleSignIn = async () => {
    if (!isAndroidApp) {
      setFeedback("La connexion Google est configurée uniquement dans l’application Android.");
      return;
    }

    setIsAuthBusy(true);
    setFeedback("");
    try {
      const { FirebaseAuthentication } = await import(
        "@capacitor-firebase/authentication"
      );
      const { user } = await FirebaseAuthentication.signInWithGoogle();
      if (!user) throw new Error("Firebase n’a renvoyé aucun utilisateur.");
      setFirebaseUser(user);
      setFeedback("Connexion Google réussie.");
    } catch (error) {
      console.error("La connexion Google a échoué :", error);
      const message = error instanceof Error ? error.message : String(error);
      setFeedback(`Connexion Google impossible : ${message}`);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setIsAuthBusy(true);
    setFeedback("");
    try {
      const { FirebaseAuthentication } = await import(
        "@capacitor-firebase/authentication"
      );
      await FirebaseAuthentication.signOut();
      setFirebaseUser(null);
      setFeedback("Vous êtes déconnecté.");
    } catch (error) {
      console.error("La déconnexion Firebase a échoué :", error);
      const message = error instanceof Error ? error.message : String(error);
      setFeedback(`Déconnexion impossible : ${message}`);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const showProviderSetupMessage = (provider) => {
    setFeedback(
      `La connexion avec ${provider} sera disponible après la configuration de l’authentification.`,
    );
  };

  return (
    <main className="member-login-page">
      <section className="member-login-hero" aria-label="Bienvenue à l’EGC">
        <button
          className="member-login-back"
          type="button"
          onClick={() => {
            const historyIndex = window.history.state?.idx;
            if (typeof historyIndex === "number" && historyIndex > 0) {
              navigate(-1);
            } else {
              navigate("/", { replace: true });
            }
          }}
          aria-label="Retour"
        >
          <svg className="site-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>

        <div
          key={activeSlide.id}
          className="member-login-slide"
          aria-live="polite"
          aria-atomic="true"
        >
          {activeSlide.showLogo && (
            <img className="member-login-logo" src={logo} alt="Logo de l’EGC" />
          )}
          <h1>
            {isAndroidApp ? (
              <WriteOnText text={activeSlide.title} />
            ) : activeSlide.title}
          </h1>
        </div>

        <div className="member-login-dots" aria-label="Phases de bienvenue">
          {LOGIN_PHASES.map((phase, index) => (
            <button
              key={phase.id}
              type="button"
              aria-label={`Afficher la phase ${index + 1}`}
              aria-current={index === activePhase}
              className={index === activePhase ? "is-active" : ""}
              disabled={isAndroidApp && isLoginSlideWriting}
              onClick={() => setActivePhase(index)}
            />
          ))}
        </div>
      </section>

      <section className="member-login-content" aria-labelledby="member-login-title">
        <div className="member-login-card">
          <span className="member-login-eyebrow">ESPACE MEMBRE</span>
          <h2 id="member-login-title">{firebaseUser ? "Mon compte" : "Se connecter"}</h2>
          <p className="member-login-intro">
            {firebaseUser
              ? "Votre compte est connecté à l’application."
              : "Choisissez votre méthode de connexion à l’application."}
          </p>

          {firebaseUser ? (
            <div className="member-login-account">
              <span className="member-login-account-status">Connecté avec Google</span>
              <strong>
                {firebaseUser.displayName || firebaseUser.email || "Compte Google"}
              </strong>
              {firebaseUser.displayName && firebaseUser.email && (
                <span>{firebaseUser.email}</span>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                disabled={isAuthBusy}
              >
                {isAuthBusy ? "Déconnexion…" : "Se déconnecter"}
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handlePhoneSubmit}>
                <label htmlFor="member-phone">Numéro de téléphone avec indicatif</label>
                <input
                  id="member-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+242061234567"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    setFeedback("");
                  }}
                  pattern={PHONE_PATTERN}
                  maxLength={16}
                  title="Saisissez le numéro au format international, par exemple +242061234567."
                  required
                  aria-describedby="member-phone-hint"
                />
                <span id="member-phone-hint" className="member-login-hint">
                  Format international requis : + indicatif du pays et numéro, sans espaces.
                </span>
                <button
                  className="member-login-phone-submit"
                  type="submit"
                  disabled={isAuthBusy}
                >
                  Continuer avec mon numéro
                </button>
              </form>

              <div className="member-login-divider">
                <span />
                <span>ou continuer avec</span>
                <span />
              </div>

              <div className="member-login-providers">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  aria-label="Continuer avec Google"
                  disabled={isAuthBusy}
                >
                  <span className="member-login-google-mark" aria-hidden="true">G</span>
                  {isAuthBusy ? "Connexion…" : "Google"}
                </button>
                <button
                  type="button"
                  onClick={() => showProviderSetupMessage("Facebook")}
                  aria-label="Continuer avec Facebook"
                  disabled={isAuthBusy}
                >
                  <span className="member-login-facebook-mark" aria-hidden="true">f</span>
                  Facebook
                </button>
              </div>
            </>
          )}

          {feedback && (
            <p className="member-login-feedback" role="status">
              {feedback}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
