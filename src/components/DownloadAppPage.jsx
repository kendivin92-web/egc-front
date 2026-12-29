import { createElement } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Cpu,
  HeartHandshake,
  Radio,
  UsersRound,
} from "lucide-react";
import { FaAndroid, FaApple, FaGooglePlay } from "react-icons/fa";
import {
  ANDROID_APK_VARIANTS,
  ANDROID_MIN_API,
  ANDROID_MIN_VERSION,
  APP_STORE_URL,
  APP_VERSION,
  GOOGLE_PLAY_URL,
  getAndroidApkUrl,
} from "../services/appDownloads.js";
import egcLogo from "../assets/egc-logo-light.png";
import "./DownloadAppPage.css";

const appFeatures = [
  {
    title: "La Bible au quotidien",
    description: "Lisez, reprenez votre lecture et suivez des plans bibliques.",
    icon: BookOpen,
  },
  {
    title: "Cultes en direct et rediffusions",
    description: "Suivez les temps forts de l’Église et retrouvez les vidéos.",
    icon: Radio,
  },
  {
    title: "À l’écoute de la Parole",
    description: "Retrouvez les enseignements du Pasteur Marc Sakala.",
    icon: Radio,
  },
  {
    title: "Événements et formations",
    description: "Consultez les rendez-vous et les formations proposées.",
    icon: CalendarDays,
  },
  {
    title: "Prière et témoignages",
    description: "Transmettez une demande de prière ou un témoignage.",
    icon: HeartHandshake,
  },
  {
    title: "Une communauté proche",
    description: "Découvrez les assemblées et les ressources EGC.",
    icon: UsersRound,
  },
];

export default function DownloadAppPage({ dark = false }) {
  return (
    <main className={`download-app-page${dark ? " is-dark" : ""}`}>
      <div className="download-app-shell">
        <section className="download-app-hero" aria-labelledby="download-app-title">
          <div className="download-app-hero-copy">
            <span className="download-app-eyebrow">APPLICATION MOBILE EGC</span>
            <h1 id="download-app-title">L’Église Glorieuse du Christ, partout avec vous.</h1>
            <p>
              Retrouvez la Bible, les cultes, les enseignements et la vie de
              l’Église dans une seule application.
            </p>
            <div className="download-app-version">
              <span>Version Android {APP_VERSION}</span>
              <span aria-hidden="true">·</span>
              <span>Android {ANDROID_MIN_VERSION} ou plus</span>
            </div>
            <a className="download-app-primary-link" href="#android-downloads">
              {createElement(ArrowDownToLine, { "aria-hidden": true, size: 18 })}
              Choisir mon APK
            </a>
          </div>
          <div className="download-app-hero-brand" aria-hidden="true">
            <img src={egcLogo} alt="" />
            {createElement(FaAndroid, { className: "download-app-hero-android" })}
          </div>
        </section>

        <section
          className="download-app-section"
          id="android-downloads"
          aria-labelledby="android-downloads-title"
        >
          <div className="download-app-section-heading">
            <div>
              <span className="download-app-eyebrow">ANDROID · APK</span>
              <h2 id="android-downloads-title">Choisissez la version compatible</h2>
              <p>
                Un APK adapté à chaque architecture. La plupart des téléphones
                récents utilisent ARM64.
              </p>
            </div>
            <span className="download-app-minimum">
              Android {ANDROID_MIN_VERSION}+ · API {ANDROID_MIN_API}
            </span>
          </div>

          <div className="download-app-apk-grid">
            {ANDROID_APK_VARIANTS.map((variant) => (
              <article
                className={`download-app-apk-card${variant.recommended ? " is-recommended" : ""}`}
                key={variant.architecture}
              >
                {variant.recommended && <span className="download-app-recommended">RECOMMANDÉE</span>}
                <div className="download-app-apk-heading">
                  <span className="download-app-android-icon" aria-hidden="true">
                    {createElement(FaAndroid)}
                  </span>
                  <div>
                    <h3>{variant.name}</h3>
                    <span>{variant.architecture}</span>
                  </div>
                </div>
                <p>{variant.description}</p>
                <div className="download-app-apk-meta">
                  <span>{createElement(Cpu, { "aria-hidden": true, size: 16 })} Android {ANDROID_MIN_VERSION}+</span>
                  <span>{variant.size}</span>
                </div>
                <a
                  className="download-app-apk-button"
                  href={getAndroidApkUrl(variant.fileName)}
                  download={variant.fileName}
                >
                  {createElement(ArrowDownToLine, { "aria-hidden": true, size: 18 })}
                  Télécharger {variant.architecture}
                </a>
              </article>
            ))}
          </div>
          <p className="download-app-install-note">
            Après le téléchargement, ouvrez le fichier APK. Android peut vous
            demander d’autoriser l’installation depuis votre navigateur.
          </p>
        </section>

        <section className="download-app-section" aria-labelledby="download-app-features-title">
          <div className="download-app-section-heading">
            <div>
              <span className="download-app-eyebrow">DANS L’APPLICATION</span>
              <h2 id="download-app-features-title">Les ressources EGC à portée de main</h2>
            </div>
          </div>
          <div className="download-app-feature-grid">
            {appFeatures.map(({ title, description, icon: featureIcon }) => (
              <article className="download-app-feature" key={title}>
                {createElement(featureIcon, { "aria-hidden": true, size: 21 })}
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="download-app-stores" aria-labelledby="download-app-stores-title">
          <div>
            <span className="download-app-eyebrow">BOUTIQUES D’APPLICATIONS</span>
            <h2 id="download-app-stores-title">Vous préférez une boutique officielle ?</h2>
            <p>
              Les fiches EGC seront ajoutées dès leur publication. En attendant,
              ces liens ouvrent une recherche dans chaque boutique.
            </p>
          </div>
          <div className="download-app-store-links">
            <a href={GOOGLE_PLAY_URL} target="_blank" rel="noreferrer">
              {createElement(FaGooglePlay, { "aria-hidden": true, size: 20 })}
              Rechercher sur Google Play
              {createElement(ArrowUpRight, { "aria-hidden": true, size: 16 })}
            </a>
            <a href={APP_STORE_URL} target="_blank" rel="noreferrer">
              {createElement(FaApple, { "aria-hidden": true, size: 20 })}
              Rechercher sur l’App Store
              {createElement(ArrowUpRight, { "aria-hidden": true, size: 16 })}
            </a>
          </div>
          <p className="download-app-ios-note">
            La version iOS n’est pas encore publiée sur l’App Store.
          </p>
        </section>

        <p className="download-app-release-note">
          Téléchargez uniquement les fichiers APK fournis par les canaux officiels EGC.
        </p>
      </div>
    </main>
  );
}
