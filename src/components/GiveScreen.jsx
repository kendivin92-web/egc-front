// src/screens/GiveScreen.jsx
import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { API_URL as URL } from "../services/apiConfig";
import egcLogo from "../assets/logoNew-transparent.png";
import donationImage from "../assets/egc-donation-intro.jpeg";
import airtelPaymentCard from "../assets/airtel-payment-card.png";
import paypalPaymentCard from "../assets/paypal-payment-card.png";
import mtnPaymentCard from "../assets/mtn-payment-card.png";
import visaPaymentCard from "../assets/visa-payment-card.png";
import airtelPaymentCardMsisdn from "../assets/airtel-payment-card-msisdn.png";
import paypalPaymentCardBlank from "../assets/paypal-payment-card-blank.png";
import mtnPaymentCardMsisdn from "../assets/mtn-payment-card-msisdn.png";
import visaPaymentCardBlank from "../assets/visa-payment-card-blank.png";
import {
  addDonationHistoryEntry,
  readDonationHistory,
} from "../services/donationHistory";
import "./GiveEditorial.css";

const createIdempotencyKey = () => {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") return cryptoApi.randomUUID();
  if (typeof cryptoApi?.getRandomValues !== "function") {
    throw new Error("Un générateur aléatoire sécurisé est requis pour ce paiement.");
  }

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

// ── Logo SVGs ──────────────────────────────────────────────────
const MtnLogo = ({ transparent = false }) => (
  <svg width="48" height="30" viewBox="0 0 80 50" aria-hidden="true">
    {!transparent && <rect width="80" height="50" rx="6" fill="#FFCC00" />}
    <text
      x="40" y="35"
      textAnchor="middle"
      fontSize="22"
      fontWeight="700"
      fill="#1a1a1a"
      fontFamily="sans-serif"
    >
      MTN
    </text>
  </svg>
);
const Toast = ({ message, type = "success", onClose }) => (
  <div
    style={{
      position: "fixed",
      top: 20,
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: 2000,
      background: type === "success" ? "#1a7a40" : "#c0392b",
      color: "#fff",
      padding: "12px 20px",
      borderRadius: 12,
      boxShadow: "0 5px 20px rgba(0,0,0,0.25)",
      maxWidth: 320,
      textAlign: "center",
      fontSize: 14,
      cursor: "pointer",
    }}
    onClick={onClose}
  >
    {message}
  </div>
);

const Loader = () => (
  <div
    style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
      marginTop: 10,
      color: "inherit",
    }}
  >
    <div
      style={{
        width: 18,
        height: 18,
        border: "3px solid currentColor",
        borderTop: "3px solid currentColor",
        borderRadius: "50%",
        animation: "spin 0.8s linear infinite",
      }}
    />

    <span>Paiement en cours...</span>

    <style>
      {`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}
    </style>
  </div>
);

const AirtelLogo = ({ transparent = false }) => (
  <svg width="48" height="30" viewBox="0 0 80 50" aria-hidden="true">
    {!transparent && <rect width="80" height="50" rx="6" fill="#E30613" />}
    <text
      x="40" y="35"
      textAnchor="middle"
      fontSize="16"
      fontWeight="700"
      fill="#fff"
      fontFamily="sans-serif"
    >
      airtel
    </text>
  </svg>
);

const SimChip = ({ className = "" }) => (
  <svg className={className} viewBox="0 0 84 64" aria-hidden="true">
    <rect x="3" y="3" width="78" height="58" rx="9" fill="#d9ad43" stroke="#fff0a0" strokeWidth="2" />
    <rect x="24" y="19" width="36" height="26" rx="4" fill="#edcf72" stroke="#9e792b" strokeWidth="1.5" />
    <path
      d="M24 24H4M24 40H4M60 24h20M60 40h20M32 19V4m20 15V4M32 45v15m20-15v15M42 20v24M25 32h34"
      fill="none"
      stroke="#a27e31"
      strokeWidth="1.5"
    />
  </svg>
);

const NativePaymentCard = ({ theme, label, title, caption, logo }) => (
  <div className="native-provider-card-stage">
    <div
      className={`native-provider-card is-${theme}`}
      role="img"
      aria-label={`Carte ${label}`}
    >
      <span className="native-provider-card-inner">
        <span className="native-provider-card-face is-front">
          <span className="native-provider-card-shine" aria-hidden="true" />
          <span className="native-provider-card-top">
            <small>DONS &amp; OFFRANDES · EGC</small>
            <span className="native-provider-card-logo">{logo}</span>
          </span>
          <span className="native-provider-card-front-body">
            <SimChip className="native-provider-sim-chip" />
            <span>
              <strong>{title}</strong>
              <small>{caption}</small>
            </span>
          </span>
          <span className="native-provider-card-caption">ÉGLISE GLORIEUSE DU CHRIST</span>
        </span>
        <span className="native-provider-card-face is-back">
          <svg className="native-provider-circuit-art" viewBox="0 0 320 180" aria-hidden="true">
            <path d="M0 26h72l28 28h42M0 80h48l28 24h39M320 30h-60l-25 24h-42M320 82h-45l-27 22h-38M35 180v-35l25-22h40M284 180v-32l-25-20h-35" />
            <path d="M20 26h24m-15 54h20m238-50h-20m12 52h-22M35 158v-14m249 14v-11" />
            <circle cx="142" cy="54" r="3" />
            <circle cx="115" cy="104" r="3" />
            <circle cx="193" cy="54" r="3" />
            <circle cx="210" cy="104" r="3" />
          </svg>
          <span className="native-provider-card-back-top">
            <small>EGC · DON SÉCURISÉ</small>
            <span className="native-provider-card-logo">{logo}</span>
          </span>
          <SimChip className="native-provider-sim-chip is-back-chip" />
          <span className="native-provider-card-caption">ÉGLISE GLORIEUSE DU CHRIST</span>
        </span>
      </span>
    </div>
  </div>
);

const NativeDonationHistory = ({ method, history, error }) => {
  const [expanded, setExpanded] = useState(false);
  const entries = history.filter((entry) => entry.method === method);
  const statusLabels = {
    pending_provider: "En attente d’activation · non payé",
    pending: "En cours",
    succeeded: "Confirmé",
    failed: "Échoué",
  };

  return (
    <section className="native-donation-history">
      <button
        className="native-donation-history-toggle"
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        <span aria-hidden="true">◷</span>
        Historique
        <span className="native-donation-history-count">{entries.length}</span>
      </button>
      {expanded && (
        <div className="native-donation-history-list" aria-live="polite">
          {error ? (
            <p>Impossible de lire l’historique enregistré sur cet appareil.</p>
          ) : entries.length === 0 ? (
            <p>Aucun don enregistré pour ce moyen.</p>
          ) : (
            entries.map((entry) => (
              <article className="native-donation-history-entry" key={entry.id}>
                <strong>{entry.amount.toLocaleString("fr-FR")} FCFA</strong>
                <span>{statusLabels[entry.status]}</span>
                <time dateTime={entry.createdAt}>
                  {new Date(entry.createdAt).toLocaleDateString("fr-FR")}
                </time>
              </article>
            ))
          )}
          <small>Les éléments sont conservés 30 jours sur cet appareil.</small>
        </div>
      )}
    </section>
  );
};

// ── Shared styles (inline, no styled-components needed) ────────
const S = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
    padding: "0 16px",
  },
  modal: (dark) => ({
    background: dark ? "#2c2c2e" : "#fff",
    borderRadius: 16,
    padding: "24px 20px",
    width: "100%",
    maxWidth: 360,
  }),
  input: (dark) => ({
    width: "100%",
    padding: "10px 12px",
    marginBottom: 12,
    borderRadius: 10,
    border: `1px solid ${dark ? "#38383a" : "#d2d2d7"}`,
    background: dark ? "#242426" : "#f5f5f7",
    color: dark ? "#f5f5f7" : "#173b70",
    fontSize: 14,
    boxSizing: "border-box",
    outline: "none",
  }),
  label: (dark) => ({
    display: "block",
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: dark ? "#6e6e73" : "#8896b3",
    marginBottom: 4,
  }),
  btnPrimary: (color, textColor = "#fff") => ({
    width: "100%",
    padding: "12px 0",
    border: "none",
    borderRadius: 10,
    background: color,
    color: textColor,
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    marginBottom: 8,
  }),
  btnCancel: (dark) => ({
    width: "100%",
    padding: "10px 0",
    border: `1px solid ${dark ? "#38383a" : "#d2d2d7"}`,
    borderRadius: 10,
    background: "transparent",
    color: dark ? "#6e6e73" : "#6e6e73",
    fontSize: 14,
    cursor: "pointer",
  }),
};

// ── Modal: Mobile Money (MTN / Airtel) ─────────────────────────
const MobileMoneyModal = ({
  dark,
  config,
  onClose,
  nativeDesign = false,
  history = [],
  historyError = false,
  onDonationRecorded,
}) => {
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
  const [phone, setPhone] = useState("");
  const [noms_prenoms, setNoms_prenoms] = useState("");
  const [amount, setAmount] = useState("");
const [popup, setPopup] = useState(null);
const [loading, setLoading] = useState(false);
const handlePay = async () => {
  if (!phone.trim() || !amount.trim() || !noms_prenoms.trim()) {
    setPopup({
  type: "error",
  message: "Champs manquants"
});
    return;
  }

   // Vérification du nom
  if (!/^[a-zA-ZÀ-ÿ\s'-]+$/.test(noms_prenoms)) {
    setPopup({
      type: "error",
      message: "Le nom ne doit contenir que des lettres."
    });
    return;
  }
  
  if (phone.length !== 9 ||
    Number(amount) < 100 ||
    noms_prenoms.trim().length < 3) {
    setPopup({
  type: "error",
  message: "Champs invalide"
});
    return;
  }


  try {
  setLoading(true);

  const response = await fetch(URL+"/api/pay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
    noms_prenoms,
    phone,
    amount,
    operator: config.label,
}),
    });

    const data = await response.json();
    setLoading(false);

    if (data.success) {
      let historySaved = true;
      if (nativeDesign && onDonationRecorded) {
        try {
          onDonationRecorded({
            id: data.donationId,
            method: config.historyMethod,
            amount: Number(amount),
            status: data.status,
            createdAt: new Date().toISOString(),
          });
        } catch (historySaveError) {
          console.error("Could not save donation history:", historySaveError);
          historySaved = false;
        }
      }

  if (data.payment_url) {
    window.location.href = data.payment_url;
    return;
  }

  setPopup({
    type: historySaved ? "success" : "error",
    message: historySaved
      ? data.message || "Demande enregistrée. Aucun paiement n’a été effectué."
      : "Demande enregistrée, mais impossible de sauvegarder l’historique sur cet appareil.",
  });
}else {
      setPopup({ type: "error", message: data.message || "Paiement indisponible." });
    }
  } catch (err) {
  console.error("Donation intent request failed:", err);
  setLoading(false);
  setPopup({
    type: "error",
    message: "Erreur de connexion."
  });
}
};

  return (
    <div
      className={nativeDesign ? `native-payment-overlay${dark ? " is-dark" : ""}` : undefined}
      style={nativeDesign ? undefined : S.overlay}
      onClick={onClose}
    >
      <div
        className={nativeDesign ? "native-payment-sheet" : undefined}
        style={nativeDesign ? undefined : S.modal(dark)}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={nativeDesign ? "native-payment-header" : undefined} style={nativeDesign ? undefined : { display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          {nativeDesign && (
            <button type="button" className="native-payment-back" onClick={onClose} aria-label="Retour au choix du moyen de don">
              ←
            </button>
          )}
          {config.logo}
          <div>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: dark ? "#f0e6c8" : "#173b70" }}>
              {config.label}
            </p>
            {!nativeDesign && (
              <p style={{ margin: 0, fontSize: 12, color: dark ? "#6e6e73" : "#8896b3" }}>
                {config.sub}
              </p>
            )}
          </div>
        </div>
        {nativeDesign && (
          <NativePaymentCard
            theme={config.cardTheme}
            label={config.label}
            title={config.cardTitle}
            caption="CARTE SIM · MOBILE MONEY"
            logo={config.cardLogo}
          />
        )}
        {nativeDesign && (
          <div className="native-payment-intro">
            <span>DON PAR OPÉRATEUR MOBILE</span>
            <h2>Informations du don</h2>
            <p>Renseignez vos coordonnées et le montant souhaité.</p>
          </div>
        )}

        {/* Fields */}
        <label className={nativeDesign ? "native-payment-label" : undefined} style={nativeDesign ? undefined : S.label(dark)}>Noms et prénoms</label>
        <input
  type="text"
  placeholder="Nom Prénom"
  value={noms_prenoms}
  onChange={(e) => {
    setIdempotencyKey(createIdempotencyKey());
    setNoms_prenoms(e.target.value.replace(/[^a-zA-ZÀ-ÿ\s'-]/g, ""));
  }}
  className={nativeDesign ? "native-payment-input" : undefined}
  style={nativeDesign ? undefined : S.input(dark)}
  minLength={3}
/>
        <label className={nativeDesign ? "native-payment-label" : undefined} style={nativeDesign ? undefined : S.label(dark)}>Numéro de téléphone</label>
        <input
    type="tel"
    inputMode="numeric"
    value={phone}
    onChange={(e) => {
      setIdempotencyKey(createIdempotencyKey());
      setPhone(e.target.value.replace(/\D/g, "").slice(0, 9));
    }}
    className={nativeDesign ? "native-payment-input" : undefined}
    style={nativeDesign ? undefined : S.input(dark)}
/>

        <label className={nativeDesign ? "native-payment-label" : undefined} style={nativeDesign ? undefined : S.label(dark)}>Montant (FCFA)</label>
        <input
          type="number"
          placeholder="Ex : 5000"
          value={amount}
          onChange={(e) => {
            setIdempotencyKey(createIdempotencyKey());
            setAmount(e.target.value);
          }}
          className={nativeDesign ? "native-payment-input" : undefined}
          style={nativeDesign ? undefined : S.input(dark)}
          min={100}
        />

        {/* Buttons */}
        <button 
  className={nativeDesign ? "native-payment-submit" : undefined}
  style={nativeDesign
    ? { backgroundColor: config.color, color: config.textColor, opacity: loading ? 0.7 : 1 }
    : { ...S.btnPrimary(config.color, config.textColor), opacity: loading ? 0.7 : 1 }}
  onClick={handlePay}
  disabled={loading}
>
  {loading ? <Loader /> : `Payer avec ${config.label}`}
</button>
        <button className={nativeDesign ? "native-payment-cancel" : undefined} style={nativeDesign ? undefined : S.btnCancel(dark)} onClick={onClose}>
          Retour
        </button>
        {nativeDesign && (
          <NativeDonationHistory
            method={config.historyMethod}
            history={history}
            error={historyError}
          />
        )}
      </div>
      {popup && (
  <Toast
    type={popup.type}
    message={popup.message}
    onClose={() => setPopup(null)}
  />
)}
    </div>
  );
};

const NativeOperatorPicker = ({ dark, onClose, onSelect }) => (
  <div className={`native-payment-overlay${dark ? " is-dark" : ""}`}>
    <section className="native-payment-sheet native-operator-picker" aria-labelledby="operator-picker-title">
      <header className="native-payment-header">
        <button type="button" className="native-payment-back" onClick={onClose} aria-label="Retour aux moyens de don">
          ←
        </button>
        <img src={egcLogo} alt="Église Glorieuse du Christ" />
      </header>
      <div className="native-payment-intro">
        <span>OPÉRATEUR MOBILE</span>
        <h2 id="operator-picker-title">Choisissez votre opérateur</h2>
        <p>Sélectionnez le service Mobile Money à utiliser.</p>
      </div>
      <div className="native-operator-options">
        <button type="button" className="native-operator-option" onClick={() => onSelect("mtn")}>
          <MtnLogo />
          <span>
            <strong>MTN Money</strong>
            <small>Mobile Money</small>
          </span>
          <span className="native-give-method-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" className="native-operator-option" onClick={() => onSelect("airtel")}>
          <AirtelLogo />
          <span>
            <strong>Airtel Money</strong>
            <small>Mobile Money</small>
          </span>
          <span className="native-give-method-arrow" aria-hidden="true">›</span>
        </button>
      </div>
      <p className="native-payment-disclaimer">
        Une demande sera enregistrée sans prélèvement. Aucun paiement ne sera effectué avant
        l’activation du service.
      </p>
    </section>
  </div>
);

const NativeUnavailableMethod = ({
  dark,
  method,
  onClose,
  history = [],
  historyError = false,
}) => {
  const [amount, setAmount] = useState("");
  const bankTransfer = method === "bank";
  const title = bankTransfer ? "Virement bancaire" : "PayPal";
  const cardTheme = bankTransfer ? "bank" : "paypal";
  const cardLogo = bankTransfer
    ? <span className="native-provider-card-brand is-bank">EGC</span>
    : <span className="native-provider-card-brand is-paypal">PayPal</span>;

  return (
    <div className={`native-payment-overlay${dark ? " is-dark" : ""}`}>
      <section className="native-payment-sheet native-payment-unavailable" aria-labelledby="native-method-title">
        <header className="native-payment-header">
          <button type="button" className="native-payment-back" onClick={onClose} aria-label="Retour aux moyens de don">
            ←
          </button>
          <img src={egcLogo} alt="Église Glorieuse du Christ" />
          <span>{title}</span>
        </header>
        <NativePaymentCard
          theme={cardTheme}
          label={title}
          title={title}
          caption={bankTransfer ? "VIREMENT BANCAIRE" : "PAIEMENT EN LIGNE"}
          logo={cardLogo}
        />
        <div className="native-payment-intro">
          <span>{bankTransfer ? "VIREMENT" : "PAIEMENT EN LIGNE"}</span>
          <h2 id="native-method-title">Préparer votre don</h2>
          <p>Indiquez le montant que vous souhaitez offrir.</p>
        </div>
        <label className="native-payment-label" htmlFor="native-donation-amount">
          Montant (FCFA)
        </label>
        <div className="native-amount-choices" aria-label="Montants suggérés">
          {[1000, 5000, 10000].map((suggestedAmount) => (
            <button
              key={suggestedAmount}
              type="button"
              className={Number(amount) === suggestedAmount ? "is-selected" : ""}
              onClick={() => setAmount(String(suggestedAmount))}
            >
              {suggestedAmount.toLocaleString("fr-FR")}
            </button>
          ))}
        </div>
        <input
          id="native-donation-amount"
          className="native-payment-input"
          type="number"
          min="100"
          inputMode="numeric"
          placeholder="Autre montant"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        <div className="native-payment-unavailable-notice" role="status">
          <strong>{bankTransfer ? "Coordonnées bancaires non configurées" : "Compte PayPal non connecté"}</strong>
          <p>
            {bankTransfer
              ? "Le virement sera disponible dès que les coordonnées officielles de l’Église seront ajoutées."
              : "Le paiement PayPal sera disponible dès que le compte officiel de l’Église sera connecté."}
          </p>
        </div>
        <button
          className="native-payment-submit"
          type="button"
          style={{
            backgroundColor: bankTransfer ? "#173b70" : "#003087",
            color: "#fff",
          }}
          disabled
        >
          Bientôt disponible
        </button>
        <button className="native-payment-cancel" type="button" onClick={onClose}>
          Retour aux moyens de don
        </button>
        <NativeDonationHistory
          method={method}
          history={history}
          error={historyError}
        />
      </section>
    </div>
  );
};

const GivePaymentCard = ({ method, index, total, position, onSelect }) => {
  const isCurrent = position === "current";

  return (
    <button
      type="button"
      className={`give-payment-card is-${position}`}
      aria-label={`Choisir ${method.label}, moyen de paiement ${index + 1} sur ${total}`}
      aria-current={isCurrent ? "true" : undefined}
      onClick={onSelect}
    >
      <img className="give-payment-card-image" src={method.cardImage} alt="" draggable="false" />
      <div className="give-payment-card-copy">
        <div className="give-payment-card-details">
          <div className="give-payment-card-description">
            <small>MOYEN DE PAIEMENT · {index + 1}/{total}</small>
            <h2>{method.label}</h2>
            <p>{method.sub}</p>
          </div>
        </div>
      </div>
      <span className="give-payment-card-choose">
        {isCurrent ? "Choisir ce moyen" : "Sélectionner"}
        <span aria-hidden="true">→</span>
      </span>
    </button>
  );
};

const SelectedGivePaymentCard = ({ method, phone }) => {
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsFlipped(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const formattedPhone = phone.replace(/(\d{3})(?=\d)/g, "$1 ");

  return (
    <div
      className={`give-selected-payment-card-stage is-${method.id}`}
      role="group"
      aria-label={`${method.label}, carte sélectionnée`}
    >
      <div className={`give-selected-payment-card${isFlipped ? " is-flipped" : ""}`}>
        <div
          className="give-selected-payment-card-face give-selected-payment-card-back"
          style={{
            "--give-donation-accent": method.accent,
            "--give-donation-accent-text": method.accentText,
          }}
          aria-hidden="true"
        >
          <span>EGC</span>
          <small>{method.label}</small>
        </div>
        <div className="give-selected-payment-card-face give-selected-payment-card-front">
          <img src={method.selectedCardImage} alt="" draggable="false" />
          {(method.id === "mtn" || method.id === "airtel") && (
            <span className={`give-selected-payment-card-number is-${method.id}`} aria-live="polite">
              {formattedPhone || "••• ••• •••"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

const DonationRequestForm = ({ method, index, total, dark, phone, onPhoneChange }) => {
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
  const [fullName, setFullName] = useState("");
  const [amount, setAmount] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const amountValue = Number(amount);
    if (
      fullName.trim().length < 3
      || phone.length !== 9
      || !Number.isInteger(amountValue)
      || amountValue < 100
      || amountValue > 10_000_000
    ) {
      setFeedback({ type: "error", message: "Vérifiez votre nom, votre téléphone et le montant." });
      return;
    }

    setFeedback(null);
    setLoading(true);
    try {
      const response = await fetch(`${URL}/api/pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          noms_prenoms: fullName.trim(),
          phone,
          amount: amountValue,
          operator: method.label,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setFeedback({
          type: "error",
          message: data.message || "Impossible d’enregistrer la demande.",
        });
        return;
      }

      setFeedback({ type: "success", message: data.message });
      setFullName("");
      onPhoneChange("");
      setAmount("");
      setIdempotencyKey(createIdempotencyKey());
    } catch (error) {
      console.error("Could not register donation request:", error);
      setFeedback({
        type: "error",
        message: "Erreur de connexion. Votre demande n’a pas été enregistrée.",
      });
    } finally {
      setLoading(false);
    }
  };

  const updateField = (setter, value) => {
    setter(value);
    setIdempotencyKey(createIdempotencyKey());
    setFeedback(null);
  };

  return (
    <form
      className={`give-donation-form${dark ? " is-dark" : ""}`}
      style={{
        "--give-donation-accent": method.accent,
        "--give-donation-accent-text": method.accentText,
      }}
      aria-labelledby={`give-donation-form-title-${method.id}`}
      onSubmit={handleSubmit}
    >
      <header className="give-donation-form-heading">
        <small>DEMANDE DE DON · {index + 1}/{total}</small>
        <h2 id={`give-donation-form-title-${method.id}`}>Don avec {method.label}</h2>
        <p>
          Ce formulaire enregistre uniquement une demande de don. Aucun paiement ne sera effectué ici.
        </p>
      </header>
      <div className="give-donation-form-fields">
        <label className="give-donation-form-field" htmlFor={`give-donor-name-${method.id}`}>
          Noms et prénoms
          <input
            id={`give-donor-name-${method.id}`}
            type="text"
            autoComplete="name"
            maxLength={120}
            minLength={3}
            required
            value={fullName}
            disabled={loading}
            onChange={(event) => updateField(setFullName, event.target.value)}
          />
        </label>
        <label className="give-donation-form-field" htmlFor={`give-donor-phone-${method.id}`}>
          Téléphone de contact (9 chiffres)
          <input
            id={`give-donor-phone-${method.id}`}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            pattern="[0-9]{9}"
            maxLength={9}
            placeholder="061234567"
            required
            value={phone}
            disabled={loading}
            onChange={(event) => updateField(onPhoneChange, event.target.value.replace(/\D/g, "").slice(0, 9))}
          />
        </label>
        <label className="give-donation-form-field" htmlFor={`give-donor-amount-${method.id}`}>
          Montant (FCFA)
          <input
            id={`give-donor-amount-${method.id}`}
            type="number"
            inputMode="numeric"
            min={100}
            max={10_000_000}
            step={1}
            placeholder="Ex. 5 000"
            required
            value={amount}
            disabled={loading}
            onChange={(event) => updateField(setAmount, event.target.value)}
          />
        </label>
      </div>
      <button className="give-donation-form-submit" type="submit" disabled={loading}>
        {loading ? "Enregistrement…" : "Envoyer la demande"}
      </button>
      {feedback && (
        <p className={`give-donation-form-feedback is-${feedback.type}`} role={feedback.type === "error" ? "alert" : "status"}>
          {feedback.message}
        </p>
      )}
    </form>
  );
};

const InactivePaymentPreview = ({ method, index, total, dark }) => (
  <section
    className={`give-donation-form give-payment-preview${dark ? " is-dark" : ""}`}
    style={{
      "--give-donation-accent": method.accent,
      "--give-donation-accent-text": method.accentText,
    }}
    aria-labelledby={`give-payment-preview-title-${method.id}`}
  >
    <header className="give-donation-form-heading">
      <small>APERÇU · {index + 1}/{total}</small>
      <h2 id={`give-payment-preview-title-${method.id}`}>{method.label}</h2>
      <p>
        Affichage uniquement : aucune information n’est saisie ou envoyée, et aucun paiement
        n’est effectué.
      </p>
    </header>
    {method.id === "visa" ? (
      <div className="give-payment-preview-card-field" aria-hidden="true">
        <span>Numéro de carte · champ inactif</span>
        <strong>•••• •••• •••• ••••</strong>
      </div>
    ) : (
      <button className="give-donation-form-submit" type="button" disabled>
        PayPal · aperçu inactif
      </button>
    )}
  </section>
);

// ── Main screen ────────────────────────────────────────────────
const DonationIntro = () => (
  <section className="give-intro" aria-labelledby="give-intro-title">
    <img className="give-intro-background" src={donationImage} alt="" aria-hidden="true" />
    <div className="give-intro-content">
      <img className="give-intro-logo" src={egcLogo} alt="EGC" />
      <span>OFFRANDES &amp; DÎMES</span>
      <h1 id="give-intro-title">Je donne à EGC</h1>
      <p>
        Votre générosité soutient la mission de l’Église et ses actions auprès de la communauté.
      </p>
      <blockquote className="give-intro-verse">
        <p>
          « Que chacun donne comme il l’a résolu en son cœur, sans tristesse ni contrainte ;
          car Dieu aime celui qui donne avec joie. »
        </p>
        <cite>2 Corinthiens 9:7</cite>
      </blockquote>
    </div>
  </section>
);

const GiveScreen = ({ dark = false }) => {
  const [modal, setModal] = useState(null);
  const [activePaymentSlide, setActivePaymentSlide] = useState(1);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState(null);
  const [previewPhone, setPreviewPhone] = useState("");
  const [showDonationIntro, setShowDonationIntro] = useState(true);
  const paymentPageRef = useRef(null);
  const isAndroidApp = Capacitor.getPlatform() === "android";
  useEffect(() => {
    const introTimeout = window.setTimeout(() => setShowDonationIntro(false), 5000);
    return () => window.clearTimeout(introTimeout);
  }, []);
  const [historyState, setHistoryState] = useState(() => {
    if (!isAndroidApp) return { entries: [], error: false };
    try {
      return { entries: readDonationHistory(), error: false };
    } catch (error) {
      console.error("Could not read donation history:", error);
      return { entries: [], error: true };
    }
  });
  const { entries: donationHistory, error: historyError } = historyState;

  useEffect(() => {
    if (isAndroidApp || showDonationIntro) return undefined;
    const revealElements = Array.from(
      paymentPageRef.current?.querySelectorAll("[data-give-reveal]") || [],
    );
    if (!revealElements.length) return undefined;
    if (!("IntersectionObserver" in window)) {
      revealElements.forEach((element) => element.classList.add("is-revealed"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    revealElements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [activePaymentSlide, isAndroidApp, selectedPaymentMethodId, showDonationIntro]);

  const recordDonation = (entry) => {
    const nextHistory = addDonationHistoryEntry(undefined, entry);
    setHistoryState({ entries: nextHistory, error: false });
  };

  const mtnConfig = {
    cardTheme: "mtn",
    cardTitle: "MTN Mobile Money",
    cardLogo: <MtnLogo transparent />,
    historyMethod: "mtn",
    label: "MTN Mobile Money",
    sub: "Demande enregistrée sans prélèvement — intégration en attente",
    placeholder: "06x xxx xxxx",
    color: "#FFCC00",
    textColor: "#1a1a1a",
    logo: <MtnLogo />,
  };

  const airtelConfig = {
    cardTheme: "airtel",
    cardTitle: "Airtel Money",
    cardLogo: <AirtelLogo transparent />,
    historyMethod: "airtel",
    label: "Airtel Money",
    sub: "Airtel · Congo",
    placeholder: "07x xxx xxxx",
    color: "#E30613",
    textColor: "#fff",
    logo: <AirtelLogo />,
  };

  if (isAndroidApp) {
    if (showDonationIntro) {
      return (
        <main className={`native-give-page native-give-page-intro${dark ? " is-dark" : ""}`}>
          <DonationIntro />
        </main>
      );
    }

    return (
      <main className={`native-give-page${dark ? " is-dark" : ""}`}>
        <section className="native-give-hero" aria-labelledby="native-give-title">
          <img className="native-give-logo" src={egcLogo} alt="Église Glorieuse du Christ" />
          <span className="native-give-eyebrow">OFFRANDES &amp; DÎMES</span>
          <h1 id="native-give-title">
            Je donne à l’Église
            <span>Glorieuse du Christ</span>
          </h1>
          <p>Votre générosité fait avancer l’œuvre de Dieu.</p>
        </section>

        <section className="native-give-methods" aria-label="Moyens de don">
          <h2>Choisissez votre moyen de don</h2>
          <button
            className="native-give-method"
            type="button"
            onClick={() => setModal("operators")}
          >
            <span className="native-give-method-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="6" y="2.75" width="12" height="18.5" rx="2.5" />
                <path d="M10 18h4" />
              </svg>
            </span>
            <span className="native-give-method-copy">
              <small>PAIEMENT MOBILE</small>
              <strong>Par opérateur mobile</strong>
              <span>MTN Money · Airtel Money</span>
            </span>
            <span className="native-give-method-arrow" aria-hidden="true">›</span>
          </button>

          <button
            className="native-give-method is-unavailable"
            type="button"
            onClick={() => setModal("bank")}
          >
            <span className="native-give-method-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M3 9h18L12 4 3 9Z" />
                <path d="M5 10v8m4-8v8m6-8v8m4-8v8M3 20h18" />
              </svg>
            </span>
            <span className="native-give-method-copy">
              <small>VIREMENT</small>
              <strong>Par virement bancaire</strong>
              <span>Coordonnées bientôt disponibles</span>
            </span>
            <span className="native-give-method-status">Bientôt</span>
          </button>

          <button
            className="native-give-method is-unavailable"
            type="button"
            onClick={() => setModal("paypal")}
          >
            <span className="native-give-method-icon native-give-paypal-mark" aria-hidden="true">P</span>
            <span className="native-give-method-copy">
              <small>PAIEMENT EN LIGNE</small>
              <strong>Par PayPal</strong>
              <span>Service bientôt disponible</span>
            </span>
            <span className="native-give-method-status">Bientôt</span>
          </button>
        </section>

        <p className="native-give-note">
          Le paiement par opérateur mobile enregistre une demande. Aucun montant ne sera prélevé
          avant l’activation officielle du service.
        </p>

        <blockquote className="native-give-verse">
          <strong>2 Corinthiens 9:7</strong>
          <p>
            Que chacun donne comme il l’a résolu en son cœur, sans tristesse ni contrainte ;
            car Dieu aime celui qui donne avec joie.
          </p>
        </blockquote>

        {modal === "operators" && (
          <NativeOperatorPicker
            dark={dark}
            onClose={() => setModal(null)}
            onSelect={(operator) => setModal(operator)}
          />
        )}
        {modal === "mtn" && (
          <MobileMoneyModal
            dark={dark}
            config={mtnConfig}
            onClose={() => setModal("operators")}
            history={donationHistory}
            historyError={historyError}
            onDonationRecorded={recordDonation}
            nativeDesign
          />
        )}
        {modal === "airtel" && (
          <MobileMoneyModal
            dark={dark}
            config={airtelConfig}
            onClose={() => setModal("operators")}
            history={donationHistory}
            historyError={historyError}
            onDonationRecorded={recordDonation}
            nativeDesign
          />
        )}
        {(modal === "bank" || modal === "paypal") && (
          <NativeUnavailableMethod
            dark={dark}
            method={modal}
            onClose={() => setModal(null)}
            history={donationHistory}
            historyError={historyError}
          />
        )}
      </main>
    );
  }

  if (showDonationIntro) {
    return (
      <main className="give-intro-page">
        <DonationIntro />
      </main>
    );
  }

  const paymentMethods = [
    {
      id: "visa",
      label: "Carte bancaire · Mastercard",
      sub: "Visa / Mastercard · paiement par carte",
      cardImage: visaPaymentCard,
      selectedCardImage: visaPaymentCardBlank,
      accent: "#C9A24D",
      accentText: "#0D0D0D",
    },
    {
      id: "mtn",
      label: "MTN Mobile Money",
      sub: "Mobile Money · Congo",
      cardImage: mtnPaymentCard,
      selectedCardImage: mtnPaymentCardMsisdn,
      accent: "#FFCC00",
      accentText: "#1a1a1a",
    },
    {
      id: "airtel",
      label: "Airtel Money",
      sub: "Airtel · Congo",
      cardImage: airtelPaymentCard,
      selectedCardImage: airtelPaymentCardMsisdn,
      accent: "#E30613",
      accentText: "#fff",
    },
    {
      id: "paypal",
      label: "PayPal",
      sub: "Paiement en ligne",
      cardImage: paypalPaymentCard,
      selectedCardImage: paypalPaymentCardBlank,
      accent: "#003087",
      accentText: "#fff",
    },
  ];
  const selectedMethod = paymentMethods.find(({ id }) => id === selectedPaymentMethodId) || null;
  const selectedMethodIndex = selectedMethod
    ? paymentMethods.findIndex(({ id }) => id === selectedMethod.id)
    : -1;
  const visiblePaymentSlides = [-1, 0, 1].map((offset) => {
    const index = (activePaymentSlide + offset + paymentMethods.length) % paymentMethods.length;
    return {
      method: paymentMethods[index],
      index,
      position: offset === 0 ? "current" : offset < 0 ? "prev" : "next",
    };
  });
  const choosePaymentMethod = (methodId) => {
    setSelectedPaymentMethodId(methodId);
    setPreviewPhone("");
  };

  return (
    <main
      ref={paymentPageRef}
      className={`give-payment-page is-editorial${dark ? " is-dark" : ""}`}
    >
      <header className="give-payment-page-heading" data-give-reveal>
        <span>FAIRE UN DON · EGC</span>
        <h1 className="give-payment-choice-heading">
          {selectedMethod ? "Préparez votre don" : "Choisissez votre moyen de paiement"}
        </h1>
        <p>
          {selectedMethod
            ? `Complétez les informations pour poursuivre avec ${selectedMethod.label}.`
            : "Choisissez une option pour poursuivre votre don en toute simplicité."}
        </p>
      </header>
      {selectedMethod ? (
        <div className="give-selected-payment-layout" data-give-reveal>
          <section className="give-selected-payment-card-column" aria-label="Moyen de paiement sélectionné">
            <button
              className="give-selected-payment-back"
              type="button"
              onClick={() => {
                setSelectedPaymentMethodId(null);
                setPreviewPhone("");
              }}
            >
              ‹ Choisir un autre moyen
            </button>
            <SelectedGivePaymentCard method={selectedMethod} phone={previewPhone} />
            {(selectedMethod.id === "mtn" || selectedMethod.id === "airtel") && (
              <p className="give-selected-payment-hint">
                Le numéro saisi apparaîtra sur la carte.
              </p>
            )}
          </section>
          {selectedMethod.id === "visa" || selectedMethod.id === "paypal" ? (
            <InactivePaymentPreview
              method={selectedMethod}
              index={selectedMethodIndex}
              total={paymentMethods.length}
              dark={dark}
            />
          ) : (
            <DonationRequestForm
              key={selectedMethod.id}
              method={selectedMethod}
              index={selectedMethodIndex}
              total={paymentMethods.length}
              dark={dark}
              phone={previewPhone}
              onPhoneChange={setPreviewPhone}
            />
          )}
        </div>
      ) : (
        <>
          <section
            className="give-payment-carousel"
            aria-label="Moyens de paiement"
            data-give-reveal
          >
            <button
              className="give-payment-carousel-arrow is-prev"
              type="button"
              aria-label="Moyen de paiement précédent"
              onClick={() =>
                setActivePaymentSlide((current) => (current - 1 + paymentMethods.length) % paymentMethods.length)
              }
            >
              <span aria-hidden="true">‹</span>
            </button>
            {visiblePaymentSlides.map(({ method, index, position }) => (
              <GivePaymentCard
                key={method.id}
                method={method}
                index={index}
                total={paymentMethods.length}
                position={position}
                onSelect={() => choosePaymentMethod(method.id)}
              />
            ))}
            <button
              className="give-payment-carousel-arrow is-next"
              type="button"
              aria-label="Moyen de paiement suivant"
              onClick={() =>
                setActivePaymentSlide((current) => (current + 1) % paymentMethods.length)
              }
            >
              <span aria-hidden="true">›</span>
            </button>
          </section>
          <p className="give-payment-position" role="status" aria-live="polite">
            MOYEN DE PAIEMENT · {activePaymentSlide + 1}/{paymentMethods.length}
          </p>
          <div
            className="give-payment-carousel-dots"
            role="group"
            aria-label="Choisir un moyen de paiement"
            data-give-reveal
          >
            {paymentMethods.map((method, index) => (
              <button
                key={method.id}
                type="button"
                className={index === activePaymentSlide ? "is-active" : ""}
                aria-label={`Afficher ${method.label}`}
                aria-current={index === activePaymentSlide ? "true" : undefined}
                onClick={() => setActivePaymentSlide(index)}
              />
            ))}
          </div>
        </>
      )}

      <blockquote className="give-payment-verse" data-give-reveal>
        <p>
          « Que chacun donne comme il l’a résolu en son cœur, sans tristesse ni contrainte ;
          car Dieu aime celui qui donne avec joie. »
        </p>
        <cite>2 Corinthiens 9:7</cite>
      </blockquote>

      
    </main>
  );
};

export default GiveScreen;