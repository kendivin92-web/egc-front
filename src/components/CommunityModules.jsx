import { useEffect, useRef, useState } from "react";
import { ArrowRight, Download, LockKeyhole, Mic, PenLine, Send, Square, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { API_URL } from "../services/apiConfig.js";
import egcLogo from "../assets/logoNew-transparent.png";
import prayerRequestPhoto from "../assets/prayer-request.jpg";
import "./TestimonyLibrary.css";

const cardStyle = (dark) => ({
  width: "100%",
  maxWidth: 760,
  padding: 24,
  border: `1px solid ${dark ? "#35445a" : "#dce3ef"}`,
  borderRadius: 22,
  background: dark ? "#1b2636" : "#fff",
  boxSizing: "border-box",
});

const inputStyle = (dark) => ({
  width: "100%",
  minHeight: 46,
  padding: "11px 13px",
  border: `1px solid ${dark ? "#35445a" : "#d8e0ed"}`,
  borderRadius: 12,
  background: dark ? "#101722" : "#f7f9fc",
  color: dark ? "#f3f6fb" : "#173b70",
  boxSizing: "border-box",
});

export function PrayerRequest({ dark }) {
  const [anonymous, setAnonymous] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [request, setRequest] = useState("");
  const [message, setMessage] = useState("");

  const submit = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/api/prayers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anonymous, name, phone, request }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Envoi impossible.");
      setName("");
      setPhone("");
      setRequest("");
      setMessage("Votre demande a été transmise à l’équipe de prière.");
    } catch (error) {
      setMessage(error.message || "Impossible d’envoyer votre demande.");
    }
  };

  return (
    <main className={`prayer-request-page${dark ? " is-dark" : ""}`}>
      <div className="prayer-request-layout">
        <section className="prayer-request-hero" aria-labelledby="prayer-request-title">
          <div className="prayer-request-intro">
            <span className="prayer-request-eyebrow">Soutien spirituel</span>
            <h1 id="prayer-request-title">Demande de prière</h1>
            <p>
              Confiez-nous votre besoin. Notre équipe vous accompagne avec écoute,
              discrétion et bienveillance.
            </p>
            <a className="prayer-request-hero-link" href="#prayer-request-form">
              Faire une demande
              <Send size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="prayer-request-hero-image">
            <img
              src={prayerRequestPhoto}
              alt="L’assemblée de l’Église Glorieuse du Christ réunie pendant un culte"
              loading="eager"
              decoding="async"
            />
            <span>Ensemble dans la prière</span>
          </div>
        </section>

        <div className="prayer-request-panels">
          <form id="prayer-request-form" className="prayer-request-form" onSubmit={submit}>
            <div className="prayer-request-form-heading">
              <span className="prayer-request-eyebrow">Votre demande</span>
              <h2>Comment pouvons-nous prier pour vous ?</h2>
              <p>Votre partage sera accueilli avec attention et bienveillance.</p>
            </div>
            <label className="prayer-request-anonymous">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(event) => setAnonymous(event.target.checked)}
              />
              <span>Envoyer anonymement</span>
            </label>
            {!anonymous && (
              <div className="prayer-request-fields">
                <label className="prayer-request-field">
                  <span>Nom</span>
                  <input
                    autoComplete="name"
                    placeholder="Votre nom"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <label className="prayer-request-field">
                  <span>Téléphone</span>
                  <input
                    type="tel"
                    autoComplete="tel"
                    placeholder="Votre numéro de téléphone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </label>
              </div>
            )}
            <label className="prayer-request-field prayer-request-message-field">
              <span>Votre demande</span>
              <textarea
                required
                minLength={5}
                maxLength={3000}
                rows={5}
                placeholder="Quelle prière souhaitez-vous partager ?"
                value={request}
                onChange={(event) => setRequest(event.target.value)}
              />
            </label>
            <button type="submit" className="prayer-request-submit">
              Envoyer ma demande
              <Send size={16} aria-hidden="true" />
            </button>
            {message && <p className="prayer-request-status" role="status">{message}</p>}
          </form>

          <aside className="prayer-request-support">
            <h2>Vous n’êtes pas seul</h2>
            <p>Nous sommes à vos côtés et prions avec vous.</p>
            <ul>
              <li>Une écoute attentive et bienveillante</li>
              <li>Une demande traitée avec discrétion</li>
              <li>Une équipe qui vous accompagne dans la prière</li>
            </ul>
          </aside>
        </div>
      </div>
    </main>
  );
}

export function TestimonyLibrary({ dark, native = false }) {
  const revealRootRef = useRef(null);
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState("");
  const [recordingError, setRecordingError] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recordingStartedAtRef = useRef(0);
  const audioChunksRef = useRef([]);
  const maxAudioBytes = 12 * 1024 * 1024;
  const maxRecordingSeconds = 180;

  useEffect(() => {
    if (native) return undefined;
    const root = revealRootRef.current;
    if (!root) return undefined;
    const elements = root.querySelectorAll("[data-testimony-reveal]");
    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [native]);

  useEffect(() => {
    if (!audioFile) {
      setAudioUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(audioFile);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  useEffect(() => () => {
    if (mediaRecorderRef.current?.state === "recording") mediaRecorderRef.current.stop();
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (!recording) return undefined;
    const timer = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - recordingStartedAtRef.current) / 1000);
      setElapsedSeconds(seconds);
      if (seconds >= maxRecordingSeconds && mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  const startRecording = async () => {
    setRecordingError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordingError("L’enregistrement audio n’est pas pris en charge sur cet appareil.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ].find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setRecordingError("L’enregistrement a échoué. Vérifiez l’accès au microphone puis réessayez.");
      };
      recorder.onstop = () => {
        const contentType = recorder.mimeType || audioChunksRef.current[0]?.type || "audio/webm";
        const recordingBlob = new Blob(audioChunksRef.current, { type: contentType });
        if (recordingBlob.size === 0) {
          setRecordingError("Aucun son n’a été enregistré. Réessayez.");
        } else if (recordingBlob.size > maxAudioBytes) {
          setRecordingError("L’enregistrement dépasse la limite de 12 Mo.");
        } else {
          const baseType = contentType.split(";")[0];
          const extension = baseType === "audio/mp4"
            ? "m4a"
            : baseType === "audio/mpeg"
              ? "mp3"
              : baseType.split("/")[1] || "webm";
          setAudioFile(new File([recordingBlob], `temoignage-${Date.now()}.${extension}`, {
            type: contentType,
          }));
        }
        audioChunksRef.current = [];
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        setRecording(false);
      };
      mediaRecorderRef.current = recorder;
      recordingStartedAtRef.current = Date.now();
      setElapsedSeconds(0);
      setAudioFile(null);
      recorder.start(1000);
      setRecording(true);
    } catch (error) {
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      setRecordingError(error.name === "NotAllowedError"
        ? "Autorisez l’accès au microphone pour enregistrer votre témoignage."
        : error.message || "Impossible de démarrer l’enregistrement.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") mediaRecorderRef.current.stop();
  };

  const submit = async (event) => {
    event.preventDefault();
    setStatus("");
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("title", title);
      formData.append("message", message);
      formData.append("anonymous", String(anonymous));
      formData.append("consent", String(consent));
      if (native && audioFile) formData.append("audio", audioFile, audioFile.name);
      const response = await fetch(`${API_URL}/api/testimonies`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Envoi impossible.");
      setTitle("");
      setName("");
      setMessage("");
      setAnonymous(false);
      setConsent(false);
      setAudioFile(null);
      setStatus("Merci. Votre témoignage est réservé à l’équipe d’administration.");
    } catch (error) {
      setStatus(error.message || "Impossible d’envoyer le témoignage.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      ref={revealRootRef}
      className={`testimony-page${native ? " is-native" : " is-editorial"}${dark ? " is-dark" : ""}`}
    >
      <div className="testimony-layout">
        <header className={`testimony-hero${native ? "" : " testimony-hero-editorial"}`}>
          {native ? (
            <div className="testimony-hero-brand">
              <img className="testimony-brand-logo" src={egcLogo} alt="Logo de l’Église Glorieuse du Christ" />
              <div>
                <span className="testimony-eyebrow">PARTAGER UN TÉMOIGNAGE</span>
                <h1>Partagez ce que Dieu accomplit</h1>
              </div>
            </div>
          ) : (
            <div className="testimony-web-hero-inner">
              <div className="testimony-web-hero-copy" data-testimony-reveal>
                <span className="testimony-eyebrow">TÉMOIGNAGES · EGC</span>
                <h1>Vos histoires de foi et de transformation</h1>
                <p>Racontez ce que Dieu a accompli dans votre vie, avec vos mots.</p>
                <a className="testimony-web-primary-link" href="#testimony-form">
                  Partager mon témoignage <ArrowRight size={17} aria-hidden="true" />
                </a>
              </div>
              <aside className="testimony-privacy-note" data-testimony-reveal style={{ "--reveal-delay": "120ms" }}>
                <LockKeyhole size={21} aria-hidden="true" />
                <div>
                  <strong>Votre histoire reste privée</strong>
                  <p>Seule l’équipe d’administration de l’EGC peut consulter votre témoignage. Il n’est pas publié sur le site.</p>
                </div>
              </aside>
            </div>
          )}
          {native && (
            <p>
              Votre témoignage sera consultable uniquement par l’équipe d’administration.
            </p>
          )}
        </header>

        <form
          id={native ? undefined : "testimony-form"}
          className="testimony-form-card"
          onSubmit={submit}
          data-testimony-reveal={!native ? "" : undefined}
          aria-labelledby={!native ? "testimony-form-title" : undefined}
        >
          <div className="testimony-form-heading">
            <div className="testimony-form-icon">
              {native
                ? <Mic size={20} aria-hidden="true" />
                : <PenLine size={20} aria-hidden="true" />}
            </div>
            <div>
              <span className="testimony-section-kicker">VOTRE HISTOIRE COMPTE</span>
              <h2 id={!native ? "testimony-form-title" : undefined}>Partager mon témoignage</h2>
              <p>
                {native
                  ? "Écrivez votre récit ou enregistrez-le directement depuis votre téléphone."
                  : "Racontez votre histoire par écrit. Pour partager un témoignage audio, téléchargez l’application EGC."}
              </p>
            </div>
          </div>

          <div className="testimony-form-grid">
            <label className="testimony-field">
              <span>Votre nom <small>(facultatif)</small></span>
              <input
                maxLength={120}
                placeholder={anonymous ? "Nom visible par l’administration" : "Votre nom"}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="testimony-field">
              <span>Titre du témoignage</span>
              <input
                required
                minLength={3}
                maxLength={160}
                placeholder="Donnez un titre à votre histoire"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
          </div>

          <label className="testimony-field testimony-message-field">
            <span>Votre récit <small>({native ? "écrit ou audio" : "écrit"})</small></span>
            <textarea
              required={native ? !audioFile : true}
              minLength={native && audioFile ? 0 : 10}
              maxLength={5000}
              rows={5}
              placeholder="Racontez ce que Dieu a accompli..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>

          {native && (
            <div className="testimony-recording-box">
              <div className="testimony-recording-copy">
                <span className="testimony-recording-icon"><Mic size={18} aria-hidden="true" /></span>
                <span>
                  <strong>Ajouter un enregistrement audio</strong>
                  <small>Durée maximale : 3 minutes · Fichier limité à 12 Mo</small>
                </span>
              </div>
              {audioUrl ? (
                <div className="testimony-audio-preview">
                  <audio controls preload="metadata" src={audioUrl}>
                    Votre navigateur ne prend pas en charge la lecture audio.
                  </audio>
                  <button
                    type="button"
                    className="testimony-remove-audio"
                    onClick={() => {
                      setAudioFile(null);
                      setRecordingError("");
                    }}
                    aria-label="Supprimer l’enregistrement"
                    title="Supprimer l’enregistrement"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={`testimony-record-button${recording ? " is-recording" : ""}`}
                  onClick={recording ? stopRecording : startRecording}
                >
                  {recording
                    ? <><Square size={15} fill="currentColor" aria-hidden="true" /> Arrêter · {`${Math.floor(elapsedSeconds / 60).toString().padStart(2, "0")}:${(elapsedSeconds % 60).toString().padStart(2, "0")}`}</>
                    : <><Mic size={17} aria-hidden="true" /> Enregistrer un audio</>}
                </button>
              )}
              {recordingError && <p className="testimony-alert" role="alert">{recordingError}</p>}
            </div>
          )}

          <label className="testimony-anonymous-option">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(event) => setAnonymous(event.target.checked)}
            />
            <span className="testimony-checkbox-mark" aria-hidden="true" />
            <span>
              <strong>Envoyer anonymement</strong>
              <small>Votre nom restera visible uniquement par l’équipe d’administration.</small>
            </span>
          </label>

          <label className="testimony-consent-option">
            <input
              required
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>J’autorise l’équipe d’administration à consulter mon témoignage.</span>
          </label>

          <button className="testimony-submit-button" type="submit" disabled={isSubmitting || recording}>
            <Send size={17} aria-hidden="true" />
            {isSubmitting ? "Envoi en cours…" : "Envoyer mon témoignage"}
          </button>
          {status && <p className="testimony-submit-status" role="status">{status}</p>}
        </form>
        {!native && (
          <aside
            className="testimony-audio-download"
            aria-labelledby="testimony-audio-download-title"
            data-testimony-reveal
          >
            <div>
              <span className="testimony-audio-download-kicker">TÉMOIGNAGE AUDIO</span>
              <h2 id="testimony-audio-download-title">Vous préférez raconter votre histoire à l’oral ?</h2>
              <p>Enregistrez et envoyez votre témoignage audio depuis l’application EGC.</p>
            </div>
            <Link to="/telecharger">
              <Download size={17} aria-hidden="true" />
              Télécharger Android
            </Link>
          </aside>
        )}
      </div>
    </main>
  );
}

export function ImpactGroups({ dark }) {
  const [groups, setGroups] = useState([]);
  const [area, setArea] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/api/impact-groups`)
      .then((response) => response.ok ? response.json() : [])
      .then(setGroups)
      .catch(() => setGroups([]));
  }, []);

  const visible = groups.filter((group) => group.area.toLowerCase().includes(area.trim().toLowerCase()));

  return (
    <main style={{ minHeight: "70vh", padding: "40px 18px" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <span style={{ color: dark ? "#e5c978" : "#7a6124", fontWeight: 800, fontSize: 11, letterSpacing: "0.14em" }}>COMMUNAUTÉ</span>
        <h1 style={{ color: dark ? "#fff" : "#173b70", fontSize: "clamp(30px, 6vw, 48px)", margin: "8px 0 18px" }}>Famille EGC</h1>
        <input style={{ ...inputStyle(dark), maxWidth: 420, marginBottom: 18 }} placeholder="Rechercher un quartier…" value={area} onChange={(event) => setArea(event.target.value)} />
        {visible.length === 0 ? (
          <p style={{ color: dark ? "#c0cad8" : "#6e6e73" }}>Aucune famille n’est enregistrée pour cette recherche.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14 }}>
            {visible.map((group) => (
              <article key={group.id} style={{ ...cardStyle(dark), padding: 20 }}>
                <h2 style={{ marginTop: 0, color: dark ? "#fff" : "#173b70" }}>{group.name}</h2>
                <p>{group.area}</p>
                {group.schedule && <p>{group.schedule}</p>}
                {group.leader && <small>Responsable : {group.leader}</small>}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export function SearchPage({ dark }) {
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get("q") || "");
  const [announcements, setAnnouncements] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/api/annonces`)
      .then((response) => response.ok ? response.json() : [])
      .then(setAnnouncements)
      .catch(() => setAnnouncements([]));
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const results = normalizedQuery
    ? announcements.filter((item) =>
      [item.title, item.type, item.lieu, item.orateur, item.contenu]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(normalizedQuery)),
    )
    : announcements;

  return (
    <main style={{ minHeight: "70vh", padding: "40px 18px" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <span style={{ color: dark ? "#e5c978" : "#7a6124", fontWeight: 800, fontSize: 11, letterSpacing: "0.14em" }}>RECHERCHE</span>
        <h1 style={{ color: dark ? "#fff" : "#173b70", fontSize: "clamp(30px, 6vw, 48px)", margin: "8px 0 18px" }}>Trouver une ressource</h1>
        <input
          style={{ ...inputStyle(dark), maxWidth: 620, marginBottom: 18 }}
          placeholder="Sermon, thème, orateur, événement…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div style={{ display: "grid", gap: 12 }}>
          {results.map((item) => (
            <article key={item.id} style={{ ...cardStyle(dark), padding: 18 }}>
              <small style={{ color: dark ? "#e5c978" : "#7a6124", fontWeight: 800 }}>{item.type}</small>
              <h2 style={{ margin: "5px 0", color: dark ? "#fff" : "#173b70" }}>{item.title}</h2>
              <p style={{ color: dark ? "#c0cad8" : "#6e6e73" }}>{item.contenu}</p>
            </article>
          ))}
          {results.length === 0 && (
            <p style={{ color: dark ? "#c0cad8" : "#6e6e73" }}>Aucun résultat pour cette recherche.</p>
          )}
        </div>
      </div>
    </main>
  );
}

export function VisitorJourney({ dark }) {
  const steps = [
    ["Découvrir", "Rencontrez l’église et comprenez notre vision."],
    ["Grandir", "Rejoignez la famille EGC et approfondissez votre foi par la lecture biblique."],
    ["Servir", "Identifiez vos dons et rejoignez une équipe."],
  ];

  return (
    <main style={{ minHeight: "70vh", padding: "40px 18px", display: "grid", placeItems: "center" }}>
      <section style={{ ...cardStyle(dark), maxWidth: 980 }}>
        <span style={{ color: dark ? "#e5c978" : "#7a6124", fontWeight: 800, fontSize: 11, letterSpacing: "0.14em" }}>NOUVEAU CHEZ NOUS</span>
        <h1 style={{ color: dark ? "#fff" : "#173b70", fontSize: "clamp(30px, 6vw, 48px)", margin: "8px 0 24px" }}>Votre parcours d’intégration</h1>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
          {steps.map(([title, description], index) => (
            <article key={title} style={{ padding: 20, borderRadius: 17, border: `1px solid ${dark ? "#35445a" : "#dce3ef"}` }}>
              <strong style={{ color: dark ? "#e5c978" : "#7a6124", fontSize: 24 }}>0{index + 1}</strong>
              <h2 style={{ color: dark ? "#fff" : "#173b70" }}>{title}</h2>
              <p style={{ color: dark ? "#c0cad8" : "#6e6e73", lineHeight: 1.65 }}>{description}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
