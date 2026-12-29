import { createElement, useCallback, useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Activity,
  Bell,
  Camera,
  CheckCircle2,
  CheckCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Heart,
  LayoutDashboard,
  Mic,
  LogOut,
  Menu,
  Megaphone,
  Moon,
  RefreshCw,
  Radio,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
  Users,
  UserRound,
  Wallet,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import AdminAnnouncements from "./AdminAnnouncements.jsx";
import AdminLiveStudio from "./AdminLiveStudio.jsx";
import AdminDonutCard from "./AdminDonutCard.jsx";
import AnimatedNumber from "./AnimatedNumber.jsx";
import adminDarkLogo from "../assets/logoNew-transparent.png";
import adminLightLogo from "../assets/egc-theme-light-logo.png";
import { API_URL } from "../services/apiConfig.js";

const API = API_URL;

const LABELS = {
  pending: "À examiner",
  confirmed: "Validée",
  rejected: "Refusée",
  cancelled: "Annulée par le fidèle",
  contacted: "Contacté(e)",
  pending_provider: "Prestataire non configuré",
  in_progress: "En cours",
  completed: "Terminée",
};

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
});
const PAGE_SIZE = 25;
const EXPORT_PAGE_SIZE = 100;
const ADMIN_SESSION_KEY = "egc-admin-session";
const ADMIN_DATA_KEY = "egc-admin-data";
const ADMIN_THEME_KEY = "egc-admin-theme";
const ADMIN_AVATAR_KEY_PREFIX = "egc-admin-avatar:";
const ADMIN_NOTIFICATIONS_KEY_PREFIX = "egc-admin-notifications:";
const ADMIN_NOTIFICATION_SOUND_KEY_PREFIX = "egc-admin-notification-sound:";
const MAX_ADMIN_AVATAR_SIZE = 5 * 1024 * 1024;
const ADMIN_PERMISSION_OPTIONS = [
  { key: "overview", label: "Vue d’ensemble", Icon: LayoutDashboard },
  { key: "registrations", label: "Inscriptions", Icon: ClipboardList },
  { key: "members", label: "Membres", Icon: Users },
  { key: "servants", label: "Serviteurs", Icon: UserRound },
  { key: "training", label: "Formations", Icon: GraduationCap },
  { key: "donations", label: "Dons", Icon: Wallet },
  { key: "visits", label: "Visites prévues", Icon: CalendarDays },
  { key: "prayers", label: "Demandes de prière", Icon: Heart },
  { key: "testimonies", label: "Témoignages", Icon: Mic },
  { key: "announcements", label: "Annonces", Icon: Megaphone },
  { key: "live", label: "Direct", Icon: Radio },
];
const ADMIN_PERMISSION_KEYS = ADMIN_PERMISSION_OPTIONS.map(({ key }) => key);

function getAdminPermissions(admin) {
  if (admin?.isOwner) return ADMIN_PERMISSION_KEYS;
  return Array.isArray(admin?.permissions)
    ? ADMIN_PERMISSION_KEYS.filter((permission) => admin.permissions.includes(permission))
    : [];
}

function generateTemporaryAdminPassword(length = 20) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-+";
  const byteLimit = Math.floor(256 / alphabet.length) * alphabet.length;
  let password = "";

  if (!globalThis.crypto?.getRandomValues) {
    throw new Error("La génération sécurisée n’est pas disponible dans ce navigateur.");
  }

  while (password.length < length) {
    const bytes = globalThis.crypto.getRandomValues(
      new Uint8Array((length - password.length) * 2),
    );
    for (const byte of bytes) {
      if (byte >= byteLimit) continue;
      password += alphabet[byte % alphabet.length];
      if (password.length === length) break;
    }
  }
  return password;
}

function readCache(key, fallback = null) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value ?? fallback;
  } catch (error) {
    console.error("Unable to read offline admin cache:", error);
    return fallback;
  }
}

function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error("Unable to save offline admin cache:", error);
  }
}

async function playAdminNotificationSound() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return;

  let audioContext;
  try {
    audioContext = new AudioContextConstructor();
    if (audioContext.state === "suspended") await audioContext.resume();

    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, now);
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime(0.07, now + 0.025);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    volume.gain.exponentialRampToValueAtTime(0.07, now + 0.16);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.31);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.onended = () => {
      void audioContext.close();
    };
    oscillator.start(now);
    oscillator.stop(now + 0.33);
  } catch (error) {
    console.warn("Unable to play the admin notification sound:", error);
    if (audioContext && audioContext.state !== "closed") {
      await audioContext.close();
    }
  }
}

function getAdminAvatarKey(email) {
  return `${ADMIN_AVATAR_KEY_PREFIX}${encodeURIComponent(email.trim().toLowerCase())}`;
}

function readAdminThemePreference() {
  try {
    return localStorage.getItem(ADMIN_THEME_KEY) === "dark";
  } catch (error) {
    console.error("Unable to read admin theme preference:", error);
    return false;
  }
}

function readAdminAvatar(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch (error) {
    console.error("Unable to read admin profile photo:", error);
    return "";
  }
}

function formatDate(value) {
  const date = new Date(`${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

function StatusBadge({ status }) {
  const statusClass = status === "in_progress"
    ? "pending"
    : status === "completed" ? "confirmed" : status;
  return (
    <span
      className={`admin-status admin-status-${statusClass}`}
      style={status === "contacted" ? { color: "#155e75", background: "#cffafe" } : undefined}
    >
      {LABELS[status] ?? status}
    </span>
  );
}

function AdminTestimonyAudio({ testimony, token, onSessionExpired }) {
  const [audioUrl, setAudioUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  const loadAudio = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/api/admin/testimonies/${testimony.id}/audio`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Lecture audio impossible.");
      }
      setAudioUrl(URL.createObjectURL(await response.blob()));
    } catch (requestError) {
      console.error("Admin testimony audio load failed:", requestError);
      setError(requestError.message || "Lecture audio impossible.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-testimony-audio">
      {audioUrl ? (
        <audio controls preload="metadata" src={audioUrl}>
          Votre navigateur ne prend pas en charge la lecture audio.
        </audio>
      ) : (
        <button
          type="button"
          className="admin-secondary-button"
          onClick={loadAudio}
          disabled={loading}
        >
          <Mic size={15} aria-hidden="true" />
          {loading ? "Chargement de l’audio…" : "Écouter le témoignage audio"}
        </button>
      )}
      {error && <p className="admin-error" role="alert">{error}</p>}
    </div>
  );
}

function AdminTestimonyReply({ testimony, token, onSessionExpired, onSaved }) {
  const [reply, setReply] = useState(testimony.adminReply ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setReply(testimony.adminReply ?? "");
  }, [testimony.adminReply]);

  const sendReply = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/api/admin/testimonies/${testimony.id}/reply`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reply }),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Envoi de la réponse impossible.");
      onSaved(data);
      setNotice("La réponse est disponible dans le courrier de l’expéditeur.");
    } catch (requestError) {
      console.error("Admin testimony reply failed:", requestError);
      setError(requestError.message || "Envoi de la réponse impossible.");
    } finally {
      setSaving(false);
    }
  };

  if (!testimony.hasMailbox) {
    return (
      <p className="admin-empty">
        Cet expéditeur n’a pas activé la réception de courrier dans l’application.
      </p>
    );
  }

  return (
    <form className="admin-testimony-reply" onSubmit={sendReply}>
      {testimony.adminReply && (
        <p className="admin-testimony-message">
          Réponse envoyée : {testimony.adminReply}
        </p>
      )}
      <label>
        <span>Réponse privée à l’expéditeur</span>
        <textarea
          value={reply}
          maxLength={2000}
          rows={4}
          onChange={(event) => setReply(event.target.value)}
          required
        />
      </label>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <button
        type="submit"
        className="admin-primary-button"
        disabled={saving || !reply.trim()}
      >
        {saving ? "Envoi…" : testimony.adminReply ? "Modifier la réponse" : "Envoyer au courrier"}
      </button>
    </form>
  );
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function safeSpreadsheetValue(value) {
  return typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function registrationExportRows(records) {
  return records.map((registration) => ({
    "Nom complet": `${registration.first_name} ${registration.last_name}`,
    Type: registration.registration_kind === "formation" ? "Formation" : "Inscription",
    Activité: registration.activity_name || "",
    Téléphone: registration.phone || "",
    "E-mail": registration.email || "",
    Adresse: registration.address || "",
    Quartier: registration.district || "",
    Ville: registration.city || "",
    "Statut de la demande": LABELS[registration.status] ?? registration.status,
    "Résultat de formation": registration.registration_kind === "formation"
      ? TRAINING_STATUS_LABELS[registration.training_status] ?? "En formation"
      : "",
    "Statut dans l’église": registration.church_status || "",
    Fonction: registration.church_role || "",
    "Date d’inscription": formatDate(registration.created_at),
  }));
}

function printExportRows(rows, printWindow, title, itemLabel) {
  const headers = Object.keys(rows[0] ?? {});
  const tableRows = rows.map((row) => `
    <tr>${headers.map((header) => `<td>${escapeHtml(row[header])}</td>`).join("")}</tr>
  `).join("");
  printWindow.document.write(`<!doctype html>
    <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>${escapeHtml(title)}</title>
        <style>
          body { color: #111; font: 10pt Arial, sans-serif; padding: 12mm; }
          h1 { font-size: 18pt; }
          p { margin-bottom: 18px; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #999; overflow-wrap: anywhere; padding: 5px; text-align: left; }
          thead { display: table-header-group; }
          tr { break-inside: avoid; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <p>Généré le ${escapeHtml(new Date().toLocaleDateString("fr-FR"))} · ${rows.length} ${escapeHtml(itemLabel)}</p>
        <table>
          <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  printWindow.close();
}

function downloadWordExport(rows, title, filePrefix, itemLabel) {
  const headers = Object.keys(rows[0] ?? {});
  const tableRows = rows.map((row) => `
    <tr>${headers.map((header) => `<td>${escapeHtml(row[header])}</td>`).join("")}</tr>
  `).join("");
  const documentHtml = `<!doctype html>
    <html lang="fr">
      <head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <p>Généré le ${escapeHtml(new Date().toLocaleDateString("fr-FR"))} · ${rows.length} ${escapeHtml(itemLabel)}</p>
        <table border="1" cellspacing="0" cellpadding="4">
          <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
    </html>`;
  const file = new Blob(["\ufeff", documentHtml], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filePrefix}-egc-${new Date().toISOString().slice(0, 10)}.doc`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadExcelExport(rows, sheetName, filePrefix) {
  const safeRows = rows.map((row) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, safeSpreadsheetValue(value)]),
  ));
  const worksheet = XLSX.utils.json_to_sheet(safeRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(
    workbook,
    `${filePrefix}-egc-${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
}

function downloadRegistrationExport(records, format, printWindow, options) {
  const rows = registrationExportRows(records);
  if (format === "pdf") {
    printExportRows(rows, printWindow, options.title, options.itemLabel);
  } else if (format === "word") {
    downloadWordExport(rows, options.title, options.filePrefix, options.itemLabel);
  } else {
    downloadExcelExport(rows, options.sheetName, options.filePrefix);
  }
}

function memberExportRows(records) {
  return records.map((registration) => ({
    "Nom complet": `${registration.first_name} ${registration.last_name}`,
    "Téléphone principal": registration.phone || "",
    "Téléphone secondaire": registration.secondary_phone || "",
    "E-mail": registration.email || "",
    "Date de naissance": registration.birth_date || "",
    Adresse: registration.address || "",
    Quartier: registration.district || "",
    Ville: registration.city || "",
    Baptême: baptismLabel(registration.baptism),
    "Statut dans l’église": registration.church_status || "Non renseigné",
    Fonction: registration.church_role || "Non renseignée",
    "Statut du compte": LABELS[registration.status] ?? registration.status,
    "Date d’inscription": formatDate(registration.created_at),
  }));
}

function baptismLabel(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (["oui", "yes", "true", "1"].includes(normalized)) return "Oui";
  if (["non", "no", "false", "0"].includes(normalized)) return "Non";
  return "Non renseigné";
}

function printMemberDirectory(rows, printWindow) {
  const headers = Object.keys(rows[0] ?? {});
  const tableRows = rows.map((row) => `
    <tr>${headers.map((header) => `<td>${escapeHtml(row[header])}</td>`).join("")}</tr>
  `).join("");
  printWindow.document.write(`<!doctype html>
    <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>Liste des membres EGC</title>
        <style>
          body { color: #111; font: 9pt Arial, sans-serif; padding: 10mm; }
          h1 { font-size: 18pt; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #999; overflow-wrap: anywhere; padding: 4px; text-align: left; }
          thead { display: table-header-group; }
          tr { break-inside: avoid; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>Liste des membres EGC</h1>
        <p>Généré le ${escapeHtml(new Date().toLocaleDateString("fr-FR"))} · ${rows.length} membres</p>
        <table>
          <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  printWindow.close();
}

function RegistrationExportButtons({ onExport, disabled = false, scope = "single" }) {
  const formats = [
    ["word", "Word"],
    ["xlsx", "Excel"],
    ["pdf", "PDF"],
  ];

  return (
    <div className="admin-export-actions">
      {formats.map(([format, label]) => (
        <button
          key={format}
          type="button"
          className="admin-secondary-button"
          aria-label={scope === "all"
            ? `Exporter tous les dossiers en ${label}`
            : `Exporter ce dossier en ${label}`}
          onClick={() => onExport(format)}
          disabled={disabled}
        >
          {scope === "all" ? `Tout en ${label}` : label}
        </button>
      ))}
    </div>
  );
}

const CHURCH_STATUSES = ["Assistant(e)", "En service", "En formation"];
const CHURCH_ROLES = [
  "Accueil", "Intégration", "Chantre", "Sonorisation", "Sécurité",
  "Logistique", "NTIC", "Administration", "Communication", "Traduction",
  "Chef de département",
];
const REGISTRATION_SECTIONS = ["registrations", "members", "servants", "training"];
const TRAINING_STATUS_LABELS = {
  in_progress: "En formation",
  passed: "Formation validée",
  failed: "Formation échouée",
};
const TRAINING_STATUSES = Object.keys(TRAINING_STATUS_LABELS);
const PRAYER_STATUS_OPTIONS = [
  ["pending", "À traiter"],
  ["in_progress", "En cours"],
  ["completed", "Terminée"],
];

async function fetchAllRegistrations(
  token,
  statusFilter,
  churchStatusFilter,
  churchRoleFilter,
  registrationKind = "all",
  baptismFilter = "all",
  extraFilters = {},
) {
  const registrations = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(EXPORT_PAGE_SIZE),
    });
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (churchStatusFilter !== "all") params.set("churchStatus", churchStatusFilter);
    if (churchRoleFilter !== "all") params.set("churchRole", churchRoleFilter);
    if (registrationKind !== "all") params.set("registrationKind", registrationKind);
    if (baptismFilter !== "all") params.set("baptism", baptismFilter);
    if (extraFilters.hasRole) params.set("hasRole", "true");
    if (extraFilters.trainingStatus && extraFilters.trainingStatus !== "all") {
      params.set("trainingStatus", extraFilters.trainingStatus);
    }
    const response = await fetch(`${API}/api/admin/registrations?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.message || "Export impossible.");
      error.status = response.status;
      throw error;
    }
    registrations.push(...data.registrations);
    totalPages = data.pagination.totalPages;
  }
  return registrations;
}

function PaginationControls({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  return (
    <nav className="admin-pagination" aria-label="Pages des résultats">
      <span>
        Page {pagination.page} sur {pagination.totalPages} · {pagination.total} résultats
      </span>
      <div>
        <button
          type="button"
          className="admin-secondary-button"
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={pagination.page <= 1}
        >
          Précédente
        </button>
        <button
          type="button"
          className="admin-secondary-button"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={pagination.page >= pagination.totalPages}
        >
          Suivante
        </button>
      </div>
    </nav>
  );
}

function AdminRegistrationPhoto({
  registrationId,
  token,
  hasProfilePhoto,
  onSessionExpired,
}) {
  const [imageUrl, setImageUrl] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [isEnlarged, setIsEnlarged] = useState(false);

  useEffect(() => {
    if (!hasProfilePhoto) return undefined;

    const controller = new AbortController();
    let objectUrl = "";
    const loadPhoto = async () => {
      const response = await fetch(`${API}/api/admin/registrations/${registrationId}/photo`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (response.status === 401) {
        if (!controller.signal.aborted) onSessionExpired();
        return;
      }
      if (response.status === 404) {
        if (!controller.signal.aborted) setLoadError(true);
        return;
      }
      if (!response.ok) {
        throw new Error(`Impossible de charger la photo (${response.status}).`);
      }
      objectUrl = URL.createObjectURL(await response.blob());
      if (!controller.signal.aborted) {
        setImageUrl(objectUrl);
        setLoadError(false);
      } else {
        URL.revokeObjectURL(objectUrl);
      }
    };
    loadPhoto().catch((error) => {
      if (error.name === "AbortError") return;
      if (controller.signal.aborted) return;
      console.error("Unable to load registration profile photo:", error);
      setLoadError(true);
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [registrationId, token, hasProfilePhoto, onSessionExpired]);

  useEffect(() => {
    if (!isEnlarged) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsEnlarged(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isEnlarged]);

  return (
    <>
      <button
        type="button"
        className="admin-registration-photo"
        aria-label={!hasProfilePhoto ? "Photo non ajoutée" : loadError ? "Photo indisponible" : "Agrandir la photo de profil"}
        title={!hasProfilePhoto ? "Photo non ajoutée" : loadError ? "Photo indisponible" : "Agrandir la photo de profil"}
        disabled={!hasProfilePhoto || !imageUrl}
        onClick={() => setIsEnlarged(true)}
      >
        {hasProfilePhoto && imageUrl
          ? <img src={imageUrl} alt="" />
          : <UserRound size={20} aria-hidden="true" />}
      </button>
      {isEnlarged && imageUrl && (
        <div
          className="admin-photo-backdrop"
          role="presentation"
          onClick={() => setIsEnlarged(false)}
        >
          <div
            className="admin-photo-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Photo de profil agrandie"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="admin-photo-close"
              aria-label="Fermer la photo"
              onClick={() => setIsEnlarged(false)}
            >
              <X size={20} aria-hidden="true" />
            </button>
            <img src={imageUrl} alt="Photo de profil agrandie" />
          </div>
        </div>
      )}
    </>
  );
}

function RegistrationRecord({
  registration,
  token,
  onSessionExpired,
  onUpdate,
  onDeleteMember,
  onTrainingStatusChange,
  churchRoles = CHURCH_ROLES,
  showTrainingStatus = false,
  showRoleRequestActions = false,
  onExport,
  exporting = false,
}) {
  const isTraining = registration.registration_kind === "formation";
  const canChangeStatus = isTraining ? registration.status === "pending" : true;
  const hasPendingRoleRequest = showRoleRequestActions
    && registration.church_role_status === "pending";

  return (
    <article className="admin-record" key={registration.id}>
      {!hasPendingRoleRequest && (
        <AdminRegistrationPhoto
          registrationId={registration.id}
          token={token}
          hasProfilePhoto={Boolean(registration.has_profile_photo)}
          onSessionExpired={onSessionExpired}
        />
      )}
      <div className="admin-record-main">
        <div className="admin-record-title">
          <h3>{registration.first_name} {registration.last_name}</h3>
          <StatusBadge status={registration.status} />
          {hasPendingRoleRequest && (
            <span className="admin-status admin-status-pending">Fonction à valider</span>
          )}
          {showTrainingStatus && isTraining && registration.status !== "cancelled" && (
            <span className={`admin-status admin-training-status-${registration.training_status}`}>
              {TRAINING_STATUS_LABELS[registration.training_status] ?? "En formation"}
            </span>
          )}
        </div>
        <p className="admin-record-activity">
          {isTraining ? "Formation" : "Adhésion"}
          {" · "}{registration.activity_name}
        </p>
        {!isTraining && (
          <>
            <p>
              Statut dans l’église : <strong>{registration.church_status || "Non renseigné"}</strong>
              {" · "}Fonction : <strong>{registration.church_role || "Non renseignée"}</strong>
            </p>
            <div className="admin-record-fields">
              <label>
                <span>Statut dans l’église</span>
                <select
                  value={registration.church_status || ""}
                  onChange={(event) => onUpdate(registration, { churchStatus: event.target.value })}
                >
                  <option value="">Non renseigné</option>
                  {CHURCH_STATUSES.map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{hasPendingRoleRequest ? "Fonction demandée" : "Modifier la fonction"}</span>
                {hasPendingRoleRequest ? (
                  <strong>{registration.church_role}</strong>
                ) : (
                  <select
                    value={registration.church_role || ""}
                    onChange={(event) => onUpdate(registration, { churchRole: event.target.value })}
                  >
                    <option value="">Non renseignée</option>
                    {churchRoles.map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                )}
              </label>
            </div>
            {hasPendingRoleRequest && (
              <div className="admin-record-actions">
                <button
                  type="button"
                  className="admin-approve-button"
                  aria-label={`Valider la fonction de ${registration.first_name} ${registration.last_name}`}
                  onClick={() => onUpdate(registration, { churchRoleStatus: "approved" })}
                >
                  Valider la fonction
                </button>
                <button
                  type="button"
                  className="admin-reject-button"
                  aria-label={`Refuser la fonction de ${registration.first_name} ${registration.last_name}`}
                  onClick={() => onUpdate(registration, { churchRoleStatus: "rejected" })}
                >
                  Refuser
                </button>
              </div>
            )}
          </>
        )}
        {showTrainingStatus && isTraining && (
          registration.status === "confirmed" ? (
            <div className="admin-record-fields admin-training-field">
              <label>
                <span>Résultat de la formation</span>
                <select
                  value={registration.training_status || "in_progress"}
                  onChange={(event) => onTrainingStatusChange(registration, event.target.value)}
                >
                  {TRAINING_STATUSES.map((value) => (
                    <option key={value} value={value}>{TRAINING_STATUS_LABELS[value]}</option>
                  ))}
                </select>
              </label>
            </div>
          ) : registration.status === "cancelled" ? (
            <p>Cette demande a été annulée par le fidèle.</p>
          ) : (
            <p>Le résultat sera disponible après l’approbation de l’inscription.</p>
          )
        )}
        <p>{registration.phone}{registration.email ? ` · ${registration.email}` : ""}</p>
        {registration.member_username && (
          <p>Nom de compte : <strong>{registration.member_username}</strong></p>
        )}
        {registration.activity_key === "membership:egc-mobile" && (
          <p className={`admin-member-presence${registration.is_online ? " is-online" : ""}`}>
            {registration.is_online
              ? "En ligne"
              : registration.last_seen_at
                ? `Hors ligne · dernière présence ${formatDate(registration.last_seen_at)}`
                : "Aucune connexion enregistrée"}
          </p>
        )}
        {(registration.address || registration.city || registration.district) && (
          <p>
            {registration.address || "Adresse non renseignée"}
            {registration.district ? ` · ${registration.district}` : ""}
            {registration.city ? `, ${registration.city}` : ""}
          </p>
        )}
        <time>{formatDate(registration.created_at)}</time>
        {onExport && (
          <RegistrationExportButtons
            onExport={onExport}
            disabled={exporting}
          />
        )}
      </div>
      {canChangeStatus && (
        <RegistrationStatusActions registration={registration} onUpdate={onUpdate} />
      )}
      {registration.activity_key === "membership:egc-mobile" && onDeleteMember && (
        <button
          type="button"
          className="admin-reject-button admin-member-delete"
          onClick={() => onDeleteMember(registration)}
        >
          <Trash2 size={14} aria-hidden="true" />
          Supprimer
        </button>
      )}
    </article>
  );
}

function RegistrationStatusActions({ registration, onUpdate }) {
  if (registration.status === "confirmed") {
    return (
      <div className="admin-record-actions">
        <button
          type="button"
          className="admin-reject-button"
          onClick={() => onUpdate(registration, { status: "rejected" })}
        >
          Refuser
        </button>
      </div>
    );
  }
  if (registration.status === "rejected") {
    return (
      <div className="admin-record-actions">
        <button
          type="button"
          className="admin-approve-button"
          onClick={() => onUpdate(registration, { status: "confirmed" })}
        >
          Valider
        </button>
      </div>
    );
  }
  return (
    <div className="admin-record-actions">
      <button
        type="button"
        className="admin-approve-button"
        onClick={() => onUpdate(registration, { status: "confirmed" })}
      >
        Valider
      </button>
      <button
        type="button"
        className="admin-reject-button"
        onClick={() => onUpdate(registration, { status: "rejected" })}
      >
        Refuser
      </button>
    </div>
  );
}

function AdminCreateMember({ token, onSessionExpired, onCreated }) {
  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    district: "",
  });
  const [username, setUsername] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const updateValue = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  };
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setUsername("");
    setCopyMessage("");
    try {
      const response = await fetch(`${API}/api/admin/members`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });
      const data = await response.json();
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) {
        throw new Error(data?.message || "Impossible de créer ce compte membre.");
      }
      if (typeof data?.registration?.username !== "string") {
        throw new Error("Le nom de compte n’a pas été renvoyé par le serveur.");
      }
      setUsername(data.registration.username);
      setValues({
        firstName: "",
        lastName: "",
        phone: "",
        email: "",
        address: "",
        city: "",
        district: "",
      });
      onCreated();
    } catch (requestError) {
      console.error("Unable to create member account:", requestError);
      setError(requestError.message || "Impossible de créer ce compte membre.");
    } finally {
      setSaving(false);
    }
  };
  const copyUsername = async () => {
    try {
      await navigator.clipboard.writeText(username);
      setCopyMessage("Nom de compte copié.");
    } catch (copyError) {
      console.error("Unable to copy member username:", copyError);
      setCopyMessage("Copiez manuellement le nom affiché.");
    }
  };

  return (
    <section className="admin-content admin-member-create">
      <div className="admin-list-heading">
        <div>
          <h2>Inscrire et valider un membre</h2>
          <p>Le membre créera son mot de passe et ajoutera sa photo lors de son premier accès.</p>
        </div>
      </div>
      <form className="admin-member-create-form" onSubmit={submit}>
        {[
          ["firstName", "Prénom", true, "text"],
          ["lastName", "Nom", true, "text"],
          ["phone", "Téléphone", true, "tel"],
          ["email", "E-mail (facultatif)", false, "email"],
          ["address", "Adresse (facultative)", false, "text"],
          ["city", "Ville (facultative)", false, "text"],
          ["district", "Quartier (facultatif)", false, "text"],
        ].map(([name, label, required, type]) => (
          <label key={name}>
            <span>{label}</span>
            <input
              name={name}
              type={type}
              value={values[name]}
              onChange={updateValue}
              required={required}
              maxLength={name === "address" ? 200 : 254}
            />
          </label>
        ))}
        <button className="admin-primary-button" disabled={saving} type="submit">
          {saving ? "Création…" : "Créer et valider le compte"}
        </button>
      </form>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {username && (
        <div className="admin-member-created" role="status">
          <p>Compte créé et inscription validée. Remettez ce nom à la personne :</p>
          <code>{username}</code>
          <button type="button" className="admin-secondary-button" onClick={copyUsername}>
            Copier le nom de compte
          </button>
          {copyMessage && <span>{copyMessage}</span>}
        </div>
      )}
    </section>
  );
}

function AdminMemberBroadcast({ token, onSessionExpired }) {
  const [filterType, setFilterType] = useState("all");
  const [filterValue, setFilterValue] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    setNotice("");
    try {
      const filter = { type: filterType };
      if (filterValue) filter.value = filterValue;
      const response = await fetch(`${API}/api/admin/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title, body, filter }),
      });
      const data = await response.json();
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) {
        throw new Error(data?.message || "Impossible d’envoyer ce courrier.");
      }
      setTitle("");
      setBody("");
      setNotice(`Courrier envoyé à ${data.recipientCount} membre(s).`);
    } catch (requestError) {
      console.error("Member broadcast failed:", requestError);
      setError(requestError.message || "Impossible d’envoyer ce courrier.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="admin-content admin-member-broadcast">
      <div className="admin-list-heading">
        <div>
          <h2>Écrire aux membres et aux serviteurs</h2>
          <p>Le courrier apparaîtra dans « Mon courrier » dans l’application mobile.</p>
        </div>
      </div>
      <form className="admin-member-broadcast-form" onSubmit={submit}>
        <label>
          <span>Destinataires</span>
          <select
            value={filterType}
            onChange={(event) => {
              setFilterType(event.target.value);
              setFilterValue("");
            }}
          >
            <option value="all">Tous les membres</option>
            <option value="servants">Serviteurs avec fonction validée</option>
            <option value="function">Filtrer par fonction</option>
            <option value="status">Filtrer par statut du compte</option>
          </select>
        </label>
        {filterType === "function" && (
          <label>
            <span>Fonction</span>
            <select
              value={filterValue}
              onChange={(event) => setFilterValue(event.target.value)}
              required
            >
              <option value="">Choisir une fonction</option>
              {CHURCH_ROLES.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
          </label>
        )}
        {filterType === "status" && (
          <label>
            <span>Statut du compte</span>
            <select
              value={filterValue}
              onChange={(event) => setFilterValue(event.target.value)}
              required
            >
              <option value="">Choisir un statut</option>
              <option value="pending">En attente</option>
              <option value="confirmed">Validé</option>
              <option value="rejected">Refusé</option>
            </select>
          </label>
        )}
        <label>
          <span>Objet</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            required
          />
        </label>
        <label className="admin-member-broadcast-body">
          <span>Message</span>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={12000}
            rows={5}
            required
          />
        </label>
        <button className="admin-primary-button" disabled={sending} type="submit">
          {sending ? "Envoi…" : "Envoyer le courrier"}
        </button>
      </form>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
    </section>
  );
}

function StatusOverviewCard({ eyebrow, title, icon, metrics, maxValue, onMetricClick }) {
  const chartWidth = 640;
  const baseline = 166;
  const points = metrics.map((metric, index) => {
    const ratio = Math.min(Math.max(Number(metric.value) / Math.max(maxValue, 1), 0), 1);
    return {
      x: metrics.length === 1 ? chartWidth / 2 : 28 + (index * 584) / (metrics.length - 1),
      y: baseline - ratio * 118,
      label: metric.label,
      value: metric.value,
    };
  });
  const linePath = points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const controlOffset = (point.x - previous.x) / 3;
    return `${path} C ${previous.x + controlOffset} ${previous.y}, ${point.x - controlOffset} ${point.y}, ${point.x} ${point.y}`;
  }, points.length > 0 ? `M ${points[0].x} ${points[0].y}` : "");
  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z`
    : "";

  return (
    <article className="admin-analytics-card">
      <div className="admin-panel-heading">
        <div>
          <span className="admin-panel-eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        <span className="admin-panel-icon">{createElement(icon, { size: 17, "aria-hidden": true })}</span>
      </div>
      <div
        className="admin-curve-chart"
      >
        <svg
          className="admin-curve-svg"
          viewBox="0 0 640 190"
          preserveAspectRatio="none"
          role="img"
          aria-label={`${title} : ${metrics.map((metric) => `${metric.label}, ${metric.value}`).join("; ")}`}
        >
          <defs>
            <linearGradient id="admin-curve-line" x1="0" x2="1">
              <stop offset="0%" stopColor="#8b7bff" />
              <stop offset="100%" stopColor="#5146f5" />
            </linearGradient>
            <linearGradient id="admin-curve-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#6659f5" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#6659f5" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <path className="admin-curve-gridline" d="M28 48 H612 M28 106 H612 M28 166 H612" />
          {areaPath && <path className="admin-curve-area" d={areaPath} />}
          {points.length > 1 && <path className="admin-curve-line" d={linePath} pathLength="1" />}
          {points.map((point) => (
            <circle
              className="admin-curve-node"
              key={point.label}
              cx={point.x}
              cy={point.y}
              r="4.5"
            >
              <title>{`${point.label} : ${point.value}`}</title>
            </circle>
          ))}
        </svg>
        <div className="admin-curve-legend">
          {metrics.map((metric) => {
            const content = (
              <>
                <span className={`admin-curve-legend-mark ${metric.className || "is-role"}`} />
                <span>{metric.label}</span>
                <strong><AnimatedNumber value={metric.value} /></strong>
              </>
            );
            const key = metric.key || metric.label;

            return onMetricClick ? (
              <button
                type="button"
                className="admin-curve-legend-item is-interactive"
                key={key}
                onClick={() => onMetricClick(metric.key)}
                aria-label={`Afficher la section ${metric.label}`}
              >
                {content}
              </button>
            ) : (
              <div className="admin-curve-legend-item" key={key}>
                {content}
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}

function AdminAccountMenu({ email, onLogout }) {
  const avatarKey = getAdminAvatarKey(email);
  const [isOpen, setIsOpen] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState(() => readAdminAvatar(avatarKey));
  const [isPhotoPreviewOpen, setIsPhotoPreviewOpen] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const photoButtonRef = useRef(null);
  const photoPreviewCloseRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isPhotoPreviewOpen) return undefined;
    photoPreviewCloseRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsPhotoPreviewOpen(false);
        photoButtonRef.current?.focus();
      }
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isPhotoPreviewOpen]);

  const selectProfilePhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadError("Choisissez une image JPEG, PNG ou WebP.");
      return;
    }
    if (file.size > MAX_ADMIN_AVATAR_SIZE) {
      setUploadError("La photo doit faire 5 Mo maximum.");
      return;
    }

    const imageUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Le fichier image ne peut pas être lu."));
        image.src = imageUrl;
      });

      const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
      const cropX = (image.naturalWidth - cropSize) / 2;
      const cropY = (image.naturalHeight - cropSize) / 2;
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 320;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Impossible de préparer la photo.");
      context.drawImage(image, cropX, cropY, cropSize, cropSize, 0, 0, 320, 320);

      const compressedPhoto = canvas.toDataURL("image/jpeg", 0.82);
      localStorage.setItem(avatarKey, compressedPhoto);
      setProfilePhoto(compressedPhoto);
    } catch (error) {
      console.error("Admin profile photo upload failed:", error);
      setUploadError("La photo n’a pas pu être enregistrée dans ce navigateur.");
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  };

  const removeProfilePhoto = () => {
    try {
      localStorage.removeItem(avatarKey);
      setProfilePhoto("");
      setUploadError("");
    } catch (error) {
      console.error("Unable to remove admin profile photo:", error);
      setUploadError("La photo n’a pas pu être supprimée.");
    }
  };

  return (
    <div className="admin-profile" ref={menuRef}>
      <button
        type="button"
        className="admin-profile-photo-button"
        ref={photoButtonRef}
        aria-label={profilePhoto
          ? `Afficher en grand la photo de profil de ${email}`
          : "Ajouter une photo de profil"}
        onClick={() => {
          if (profilePhoto) {
            setIsOpen(false);
            setIsPhotoPreviewOpen(true);
          } else {
            setIsOpen(true);
          }
        }}
      >
        <span className="admin-profile-avatar" aria-hidden="true">
          {profilePhoto
            ? <img src={profilePhoto} alt="" />
            : <UserRound size={18} aria-hidden="true" />}
        </span>
      </button>
      <button
        type="button"
        className="admin-account-trigger"
        ref={triggerRef}
        aria-expanded={isOpen}
        aria-controls="admin-account-popover"
        aria-label={`Ouvrir le compte de ${email}`}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="admin-profile-email">{email}</span>
        <ChevronDown className="admin-account-chevron" size={15} aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="admin-account-popover" id="admin-account-popover">
          <span className="admin-account-caption">COMPTE ADMINISTRATEUR</span>
          <strong className="admin-account-email">{email}</strong>
          <input
            ref={fileInputRef}
            className="admin-profile-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={selectProfilePhoto}
            aria-label="Choisir une photo JPEG, PNG ou WebP"
          />
          <button
            type="button"
            className="admin-account-action"
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera size={16} aria-hidden="true" />
            {profilePhoto ? "Modifier la photo" : "Ajouter une photo"}
          </button>
          {profilePhoto && (
            <button type="button" className="admin-account-action is-secondary" onClick={removeProfilePhoto}>
              Supprimer la photo
            </button>
          )}
          {uploadError && <p className="admin-account-error" role="alert">{uploadError}</p>}
          <button
            type="button"
            className="admin-account-logout"
            onClick={() => {
              setIsOpen(false);
              onLogout();
            }}
          >
            <LogOut size={16} aria-hidden="true" />
            Se déconnecter
          </button>
        </div>
      )}
      {isPhotoPreviewOpen && profilePhoto && (
        <div
          className="admin-photo-preview-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsPhotoPreviewOpen(false);
              photoButtonRef.current?.focus();
            }
          }}
        >
          <div
            className="admin-photo-preview"
            role="dialog"
            aria-modal="true"
            aria-label={`Photo de profil de ${email}`}
            onKeyDown={(event) => {
              if (event.key === "Tab") {
                event.preventDefault();
                photoPreviewCloseRef.current?.focus();
              }
            }}
          >
            <button
              type="button"
              className="admin-photo-preview-close"
              ref={photoPreviewCloseRef}
              aria-label="Fermer l’aperçu de la photo"
              onClick={() => {
                setIsPhotoPreviewOpen(false);
                photoButtonRef.current?.focus();
              }}
            >
              <X size={19} aria-hidden="true" />
            </button>
            <img src={profilePhoto} alt={`Photo de profil de ${email}`} />
            <strong>{email}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminSettings({ token, currentAdminEmail, onUnauthorized }) {
  const [administrators, setAdministrators] = useState([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newAdminPermissions, setNewAdminPermissions] = useState([]);
  const [createdAdminCredentials, setCreatedAdminCredentials] = useState(null);
  const [permissionDrafts, setPermissionDrafts] = useState({});
  const [savingPermissionsFor, setSavingPermissionsFor] = useState(null);
  const [deletingAdministratorFor, setDeletingAdministratorFor] = useState(null);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const generatePassword = () => {
    setError("");
    try {
      setPassword(generateTemporaryAdminPassword());
      setIsPasswordVisible(true);
    } catch (generationError) {
      console.error("Temporary admin password generation failed:", generationError);
      setError(generationError.message || "Impossible de générer un mot de passe sécurisé.");
    }
  };

  const loadAdministrators = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/api/admin/administrators`, {
        signal,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Impossible de charger les administrateurs.");
      setAdministrators(data.administrators);
      setPermissionDrafts(Object.fromEntries(
        data.administrators.map((administrator) => [
          administrator.id,
          getAdminPermissions(administrator),
        ]),
      ));
    } catch (requestError) {
      if (signal?.aborted) return;
      console.error("Admin account list load failed:", requestError);
      setError(requestError.message || "Impossible de charger les administrateurs.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [onUnauthorized, token]);

  useEffect(() => {
    const controller = new AbortController();
    loadAdministrators(controller.signal);
    return () => controller.abort();
  }, [loadAdministrators]);

  const createAdministrator = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/api/admin/administrators`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password, permissions: newAdminPermissions }),
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Impossible de créer ce compte.");
      setCreatedAdminCredentials({
        email: data.administrator.email,
        password,
      });
      setEmail("");
      setPassword("");
      setNewAdminPermissions([]);
      setIsPasswordVisible(false);
      setNotice(`Le compte ${data.administrator.email} a été créé.`);
      await loadAdministrators();
    } catch (requestError) {
      console.error("Admin account creation failed:", requestError);
      setError(requestError.message || "Impossible de créer ce compte.");
    } finally {
      setSubmitting(false);
    }
  };

  const deleteAdministrator = async (administrator) => {
    if (!window.confirm(
      `Supprimer définitivement le compte de ${administrator.email} ? Cette action est irréversible.`,
    )) return;

    setDeletingAdministratorFor(administrator.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/api/admin/administrators/${administrator.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Impossible de supprimer ce compte.");
      setAdministrators((current) => current.filter((item) => item.id !== administrator.id));
      setCreatedAdminCredentials((current) => (
        current?.email.toLowerCase() === administrator.email.toLowerCase() ? null : current
      ));
      setPermissionDrafts((current) => {
        const next = { ...current };
        delete next[administrator.id];
        return next;
      });
      setNotice(`Le compte ${administrator.email} a été supprimé.`);
    } catch (requestError) {
      console.error("Admin account deletion failed:", requestError);
      setError(requestError.message || "Impossible de supprimer ce compte.");
    } finally {
      setDeletingAdministratorFor(null);
    }
  };

  const saveAdministratorPermissions = async (administrator) => {
    setSavingPermissionsFor(administrator.id);
    setError("");
    setNotice("");
    try {
      const permissions = permissionDrafts[administrator.id] ?? [];
      const response = await fetch(
        `${API}/api/admin/administrators/${administrator.id}/permissions`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ permissions }),
        },
      );
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Impossible d’enregistrer les accès.");
      setAdministrators((current) => current.map((item) => (
        item.id === administrator.id ? data.administrator : item
      )));
      setPermissionDrafts((current) => ({
        ...current,
        [administrator.id]: data.administrator.permissions,
      }));
      setNotice(permissions.length === 0
        ? `L’accès de ${administrator.email} a été retiré.`
        : `Les accès de ${administrator.email} ont été mis à jour.`);
    } catch (requestError) {
      console.error("Admin permissions update failed:", requestError);
      setError(requestError.message || "Impossible d’enregistrer les accès.");
    } finally {
      setSavingPermissionsFor(null);
    }
  };

  const togglePermission = (permissions, permission) => (
    permissions.includes(permission)
      ? permissions.filter((item) => item !== permission)
      : [...permissions, permission]
  );

  return (
    <section className="admin-content admin-settings">
      <div className="admin-list-heading">
        <div>
          <h2>Créer un administrateur</h2>
          <p>Seul le Super admin peut créer des comptes et leur attribuer un ou deux onglets selon leur fonction.</p>
        </div>
      </div>
      <form className="admin-settings-form" onSubmit={createAdministrator}>
        <label>
          <span>Adresse e-mail</span>
          <input
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <div className="admin-settings-password-control">
          <label htmlFor="new-admin-password">Mot de passe temporaire (14 caractères minimum)</label>
          <span className="admin-password-field">
            <input
              id="new-admin-password"
              type={isPasswordVisible ? "text" : "password"}
              autoComplete="new-password"
              minLength={14}
              maxLength={128}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              className="admin-password-toggle"
              aria-label={isPasswordVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              aria-controls="new-admin-password"
              aria-pressed={isPasswordVisible}
              onClick={() => setIsPasswordVisible((visible) => !visible)}
            >
              {isPasswordVisible
                ? <EyeOff size={17} aria-hidden="true" />
                : <Eye size={17} aria-hidden="true" />}
            </button>
          </span>
          <button
            type="button"
            className="admin-password-generate"
            onClick={generatePassword}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Générer un mot de passe sécurisé
          </button>
        </div>
        <fieldset className="admin-permission-fieldset">
          <legend>Fonction du compte : onglets autorisés (1 ou 2)</legend>
          <div className="admin-permission-grid">
            {ADMIN_PERMISSION_OPTIONS.map(({ key, label }) => (
              <label className="admin-permission-option" key={key}>
                <input
                  type="checkbox"
                  checked={newAdminPermissions.includes(key)}
                  disabled={newAdminPermissions.length >= 2 && !newAdminPermissions.includes(key)}
                  onChange={() => setNewAdminPermissions((current) => togglePermission(current, key))}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="submit"
          className="admin-primary-button"
          disabled={submitting || newAdminPermissions.length === 0}
        >
          <UserPlus size={16} aria-hidden="true" />
          {submitting ? "Création…" : "Créer le compte"}
        </button>
      </form>
      <p className="admin-settings-security">
        <ShieldCheck size={16} aria-hidden="true" />
        Les mots de passe sont hachés côté serveur et ne sont jamais affichés dans cette liste.
      </p>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {createdAdminCredentials && (
        <div className="admin-generated-password" role="status">
          <p>
            Mot de passe temporaire pour <strong>{createdAdminCredentials.email}</strong>.
            Transmettez-le directement à l’administrateur : il devra le modifier dès sa première connexion.
          </p>
          <code>{createdAdminCredentials.password}</code>
          <button
            type="button"
            className="admin-secondary-button"
            onClick={() => setCreatedAdminCredentials(null)}
          >
            Effacer le mot de passe temporaire
          </button>
        </div>
      )}
      <div className="admin-settings-list">
        <h3>Comptes administrateurs</h3>
        <p>Gérez les accès depuis chaque compte : aucun onglet sélectionné désactive l’accès, et réattribuer un ou deux onglets le réactive.</p>
        {loading ? (
          <p className="admin-empty">Chargement des comptes…</p>
        ) : administrators.length === 0 ? (
          <p className="admin-empty">Aucun compte administrateur n’a été trouvé.</p>
        ) : administrators.map((administrator) => (
          <div className="admin-settings-admin" key={administrator.id}>
            <span className="admin-settings-admin-icon"><UserRound size={17} aria-hidden="true" /></span>
            <div className="admin-settings-admin-body">
              <span className="admin-settings-admin-details">
                <strong>{administrator.email}</strong>
                <small>
                  {administrator.isOwner
                    ? "Super admin"
                    : administrator.email.toLowerCase() === currentAdminEmail.toLowerCase()
                      ? `Administrateur actuel · ${(permissionDrafts[administrator.id] ?? []).length} onglet(s)`
                      : administrator.permissions.length === 0
                        ? "Accès désactivé"
                        : `${administrator.permissions.length} onglet(s) attribué(s)`}
                </small>
              </span>
              {!administrator.isOwner && (
                <>
                  <fieldset className="admin-permission-fieldset">
                    <legend>Onglets autorisés (1 ou 2, ou aucun pour désactiver)</legend>
                    <div className="admin-permission-grid">
                      {ADMIN_PERMISSION_OPTIONS.map(({ key, label }) => (
                        <label className="admin-permission-option" key={key}>
                          <input
                            type="checkbox"
                            checked={(permissionDrafts[administrator.id] ?? []).includes(key)}
                            disabled={
                              (permissionDrafts[administrator.id] ?? []).length >= 2 &&
                              !(permissionDrafts[administrator.id] ?? []).includes(key)
                            }
                            onChange={() => setPermissionDrafts((current) => ({
                              ...current,
                              [administrator.id]: togglePermission(
                                current[administrator.id] ?? [],
                                key,
                              ),
                            }))}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <button
                    type="button"
                    className="admin-secondary-button admin-permission-save"
                    disabled={
                      savingPermissionsFor === administrator.id ||
                      deletingAdministratorFor === administrator.id
                    }
                    onClick={() => saveAdministratorPermissions(administrator)}
                  >
                    {savingPermissionsFor === administrator.id ? "Enregistrement…" : "Enregistrer les accès"}
                  </button>
                  <button
                    type="button"
                    className="admin-secondary-button admin-administrator-delete"
                    disabled={
                      deletingAdministratorFor === administrator.id ||
                      savingPermissionsFor === administrator.id
                    }
                    onClick={() => deleteAdministrator(administrator)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    {deletingAdministratorFor === administrator.id ? "Suppression…" : "Supprimer le compte"}
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function LoginForm({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch(`${API}/api/admin/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Connexion impossible.");
        return;
      }
      onLogin(data.token, data.admin);
    } catch (requestError) {
      console.error("Admin login request failed:", requestError);
      setError("Serveur inaccessible. Vérifiez la connexion à l’API.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <form className="admin-login-card" onSubmit={submit}>
        <span className="admin-kicker">ESPACE SÉCURISÉ</span>
        <h1>Administration EGC</h1>
        <p>Connectez-vous pour gérer les inscriptions et consulter les demandes de dons.</p>
        <label htmlFor="admin-email">Adresse e-mail</label>
        <input
          id="admin-email"
          autoComplete="username"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <label htmlFor="admin-password">Mot de passe</label>
        <input
          id="admin-password"
          autoComplete="current-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button className="admin-primary-button" disabled={loading} type="submit">
          {loading ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </main>
  );
}

function AdminPasswordChangeForm({ token, onChanged, onUnauthorized, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isNewPasswordVisible, setIsNewPasswordVisible] = useState(false);
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("Les deux nouveaux mots de passe ne correspondent pas.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Choisissez un mot de passe différent du mot de passe temporaire.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${API}/api/admin/auth/change-password`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Impossible de modifier le mot de passe.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onChanged(data.admin);
    } catch (requestError) {
      console.error("Required admin password change failed:", requestError);
      setError(requestError.message || "Impossible de modifier le mot de passe.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="admin-login-page">
      <form className="admin-login-card" onSubmit={submit}>
        <span className="admin-kicker">SÉCURISATION DU COMPTE</span>
        <h1>Changez votre mot de passe</h1>
        <p>Pour continuer, remplacez le mot de passe temporaire par un mot de passe personnel d’au moins 14 caractères.</p>
        <label htmlFor="admin-current-password">Mot de passe temporaire</label>
        <input
          id="admin-current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          required
        />
        <label htmlFor="admin-new-password">Nouveau mot de passe</label>
        <span className="admin-login-password-field">
          <input
            id="admin-new-password"
            type={isNewPasswordVisible ? "text" : "password"}
            autoComplete="new-password"
            minLength={14}
            maxLength={128}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
          <button
            type="button"
            className="admin-login-password-toggle"
            aria-label={isNewPasswordVisible ? "Masquer le nouveau mot de passe" : "Afficher le nouveau mot de passe"}
            aria-controls="admin-new-password"
            aria-pressed={isNewPasswordVisible}
            onClick={() => setIsNewPasswordVisible((visible) => !visible)}
          >
            {isNewPasswordVisible
              ? <EyeOff size={17} aria-hidden="true" />
              : <Eye size={17} aria-hidden="true" />}
          </button>
        </span>
        <label htmlFor="admin-confirm-password">Confirmer le nouveau mot de passe</label>
        <span className="admin-login-password-field">
          <input
            id="admin-confirm-password"
            type={isConfirmPasswordVisible ? "text" : "password"}
            autoComplete="new-password"
            minLength={14}
            maxLength={128}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
          <button
            type="button"
            className="admin-login-password-toggle"
            aria-label={isConfirmPasswordVisible ? "Masquer la confirmation" : "Afficher la confirmation"}
            aria-controls="admin-confirm-password"
            aria-pressed={isConfirmPasswordVisible}
            onClick={() => setIsConfirmPasswordVisible((visible) => !visible)}
          >
            {isConfirmPasswordVisible
              ? <EyeOff size={17} aria-hidden="true" />
              : <Eye size={17} aria-hidden="true" />}
          </button>
        </span>
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button className="admin-primary-button" disabled={saving} type="submit">
          {saving ? "Modification…" : "Enregistrer le mot de passe"}
        </button>
        <button className="admin-secondary-button" type="button" onClick={onLogout}>
          Se déconnecter
        </button>
      </form>
    </main>
  );
}

export default function AdminDashboard() {
  const [session, setSession] = useState(() => readCache(ADMIN_SESSION_KEY));
  const sessionTokenRef = useRef(session?.token ?? null);
  const [profileState, setProfileState] = useState(() => (session?.token ? "loading" : "ready"));
  const [profileError, setProfileError] = useState("");
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(readAdminThemePreference);
  const [section, setSection] = useState("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [registrations, setRegistrations] = useState([]);
  const [donations, setDonations] = useState([]);
  const [visitPlans, setVisitPlans] = useState([]);
  const [prayers, setPrayers] = useState([]);
  const [prayerSummary, setPrayerSummary] = useState({});
  const [testimonies, setTestimonies] = useState([]);
  const [summary, setSummary] = useState({ registrations: {}, donations: {} });
  const [overviewStats, setOverviewStats] = useState(null);
  const [overviewAnimationKey, setOverviewAnimationKey] = useState(0);
  const [registrationPagination, setRegistrationPagination] = useState(null);
  const [donationPagination, setDonationPagination] = useState(null);
  const [registrationPage, setRegistrationPage] = useState(1);
  const [donationPage, setDonationPage] = useState(1);
  const [visitPage, setVisitPage] = useState(1);
  const [prayerPage, setPrayerPage] = useState(1);
  const [visitPagination, setVisitPagination] = useState(null);
  const [prayerPagination, setPrayerPagination] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [churchStatusFilter, setChurchStatusFilter] = useState("all");
  const [churchRoleFilter, setChurchRoleFilter] = useState("all");
  const [trainingStatusFilter, setTrainingStatusFilter] = useState("all");
  const [baptismFilter, setBaptismFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const adminPermissions = getAdminPermissions(session?.admin);
  const notificationAdminKey = session?.admin?.email?.trim().toLowerCase() || "";
  const notificationStorageKey = notificationAdminKey
    ? `${ADMIN_NOTIFICATIONS_KEY_PREFIX}${encodeURIComponent(notificationAdminKey)}`
    : "";
  const notificationCursorKey = notificationStorageKey
    ? `${notificationStorageKey}:cursor`
    : "";
  const notificationSoundKey = notificationAdminKey
    ? `${ADMIN_NOTIFICATION_SOUND_KEY_PREFIX}${encodeURIComponent(notificationAdminKey)}`
    : "";
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState(true);
  const notificationsRef = useRef([]);
  const notificationCursorRef = useRef("");
  const notificationsInitializedRef = useRef(false);

  const clearSession = useCallback(() => {
    sessionTokenRef.current = null;
    setSession(null);
    setProfileState("ready");
    setProfileError("");
    localStorage.removeItem(ADMIN_SESSION_KEY);
    localStorage.removeItem(ADMIN_DATA_KEY);
    setRegistrations([]);
    setDonations([]);
    setVisitPlans([]);
    setPrayers([]);
    setPrayerSummary({});
    setTestimonies([]);
    setOverviewStats(null);
    setSummary({
      registrations: {},
      memberships: {},
      membershipBaptism: {},
      servants: {},
      training: {},
      donations: {},
    });
    setRegistrationPagination(null);
    setDonationPagination(null);
    setPrayerPagination(null);
    setLoading(false);
  }, []);

  const expireSession = useCallback(() => {
    clearSession();
    setError("Votre session a expiré. Veuillez vous reconnecter.");
  }, [clearSession]);

  const refreshAfterPermissionChange = useCallback(() => {
    localStorage.removeItem(ADMIN_DATA_KEY);
    setRegistrations([]);
    setDonations([]);
    setVisitPlans([]);
    setPrayers([]);
    setPrayerSummary({});
    setTestimonies([]);
    setOverviewStats(null);
    setSummary({});
    setProfileState("loading");
    setProfileError("");
    setProfileRefreshKey((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!session?.token) {
      setProfileState("ready");
      return undefined;
    }
    const controller = new AbortController();
    setProfileState("loading");
    setProfileError("");
    localStorage.removeItem(ADMIN_DATA_KEY);
    const refreshAdminProfile = async () => {
      try {
        const response = await fetch(`${API}/api/admin/auth/me`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${session.token}` },
        });
        if (response.status === 401) {
          expireSession();
          setProfileState("ready");
          return;
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Impossible de vérifier le compte administrateur.");
        if (controller.signal.aborted) return;
        const permissions = getAdminPermissions(data.admin);
        setSection((current) => {
          if (current === "notifications") return current;
          if (current === "settings" && data.admin.isOwner) return current;
          return permissions.includes(current) ? current : permissions[0] ?? "no-access";
        });
        setSession((current) => {
          if (current?.token !== session.token) return current;
          const nextSession = { ...current, admin: data.admin };
          writeCache(ADMIN_SESSION_KEY, nextSession);
          return nextSession;
        });
        setProfileState(data.admin.mustChangePassword ? "password-change" : "ready");
      } catch (requestError) {
        if (controller.signal.aborted) return;
        console.error("Admin profile refresh failed:", requestError);
        setProfileError(requestError.message || "Impossible de vérifier les accès administrateur.");
        setProfileState("error");
      }
    };
    refreshAdminProfile();
    return () => controller.abort();
  }, [expireSession, profileRefreshKey, session?.token]);

  useEffect(() => {
    if (!session) localStorage.removeItem(ADMIN_DATA_KEY);
  }, [session]);

  useEffect(() => {
    if (!notificationStorageKey) {
      notificationsRef.current = [];
      notificationCursorRef.current = "";
      notificationsInitializedRef.current = false;
      setNotifications([]);
      setNotificationError("");
      return;
    }

    const cached = readCache(notificationStorageKey, []);
    const restored = Array.isArray(cached)
      ? cached.filter((item) =>
        item
        && typeof item.id === "string"
        && typeof item.section === "string"
        && typeof item.title === "string"
        && typeof item.createdAt === "string")
      : [];
    notificationsRef.current = restored;
    setNotifications(restored);
    const cursor = readCache(notificationCursorKey, "");
    notificationCursorRef.current = typeof cursor === "string" ? cursor : "";
    notificationsInitializedRef.current = Boolean(notificationCursorRef.current);
    setNotificationError("");
    setNotificationSoundEnabled(readCache(notificationSoundKey, true) !== false);
  }, [notificationCursorKey, notificationSoundKey, notificationStorageKey]);

  useEffect(() => {
    if (!session?.token || !notificationStorageKey) return undefined;
    let active = true;
    let inFlight = false;

    const pollNotifications = async () => {
      if (inFlight) return;
      inFlight = true;
      const params = new URLSearchParams();
      if (notificationCursorRef.current) {
        params.set("since", notificationCursorRef.current);
      }

      try {
        const response = await fetch(
          `${API}/api/admin/notifications?${params.toString()}`,
          { headers: { Authorization: `Bearer ${session.token}` } },
        );
        if (response.status === 401) {
          if (active) expireSession();
          return;
        }
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Impossible de charger les notifications.");
        }
        if (
          !Array.isArray(data.notifications)
          || typeof data.cursor !== "string"
        ) {
          throw new Error("La réponse des notifications est invalide.");
        }
        if (!active) return;

        const incoming = data.notifications.filter((item) =>
          item
          && typeof item.id === "string"
          && typeof item.section === "string"
          && typeof item.title === "string"
          && typeof item.detail === "string"
          && typeof item.createdAt === "string");
        const knownIds = new Set(notificationsRef.current.map(({ id }) => id));
        const fresh = incoming.filter(({ id }) => !knownIds.has(id));
        let next = notificationsRef.current;

        if (!notificationsInitializedRef.current) {
          next = [
            ...fresh.map((item) => ({ ...item, read: true })),
            ...next,
          ].slice(0, 200);
          notificationsInitializedRef.current = true;
        } else if (fresh.length > 0) {
          next = [
            ...fresh.map((item) => ({ ...item, read: false })),
            ...next,
          ].slice(0, 200);
          if (notificationSoundEnabled) void playAdminNotificationSound();
        }

        notificationsRef.current = next;
        setNotifications(next);
        setNotificationError("");
        notificationCursorRef.current = data.cursor;
        writeCache(notificationStorageKey, next);
        writeCache(notificationCursorKey, data.cursor);
      } catch (requestError) {
        if (!active) return;
        console.error("Admin notifications refresh failed:", requestError);
        setNotificationError(
          requestError.message || "Impossible de charger les notifications.",
        );
      } finally {
        inFlight = false;
      }
    };

    void pollNotifications();
    const interval = window.setInterval(pollNotifications, 20_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [
    expireSession,
    notificationCursorKey,
    notificationSoundEnabled,
    notificationStorageKey,
    session?.token,
  ]);

  const loadData = useCallback(async (token, selectedSection, page, signal) => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      const isRegistrationSection = REGISTRATION_SECTIONS.includes(selectedSection);
      const filters = {
        statusFilter: selectedSection === "registrations" ? statusFilter : "all",
        churchStatusFilter: selectedSection === "registrations" ? churchStatusFilter : "all",
        churchRoleFilter: selectedSection === "servants" ? churchRoleFilter : "all",
        trainingStatusFilter: selectedSection === "training" ? trainingStatusFilter : "all",
      };
      if (selectedSection === "members") filters.baptismFilter = baptismFilter;
      if (selectedSection === "registrations" && statusFilter !== "all") {
        params.set("status", statusFilter);
      }
      if (selectedSection === "servants" ||
          (selectedSection === "training" && trainingStatusFilter !== "all")) {
        params.set("status", "confirmed");
      }
      if (selectedSection === "registrations" && churchStatusFilter !== "all") {
        params.set("churchStatus", churchStatusFilter);
      }
      if (selectedSection === "registrations" && churchRoleFilter !== "all") {
        params.set("churchRole", churchRoleFilter);
      }
      if (selectedSection === "members" || selectedSection === "servants") {
        params.set("registrationKind", "membership");
      }
      if (selectedSection === "members" && baptismFilter !== "all") {
        params.set("baptism", baptismFilter);
      }
      if (selectedSection === "servants") {
        params.set("hasRole", "true");
        params.set("includePendingRoleRequests", "true");
        if (churchRoleFilter !== "all") params.set("churchRole", churchRoleFilter);
      }
      if (selectedSection === "training") {
        params.set("registrationKind", "formation");
        if (trainingStatusFilter !== "all") params.set("trainingStatus", trainingStatusFilter);
      }
      const path = isRegistrationSection ? "/api/admin/registrations" : "/api/admin/donations";
      const response = await fetch(`${API}${path}?${params}`, {
        signal,
        headers: { Authorization: `Bearer ${token}` },
      });

      if (sessionTokenRef.current !== token) return;
      if (response.status === 401) {
        expireSession();
        return;
      }
      if (response.status === 403) {
        refreshAfterPermissionChange();
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        const requestError = new Error(data.message || "Chargement impossible.");
        requestError.status = response.status;
        throw requestError;
      }
      setSummary(data.summary);
      writeCache(ADMIN_DATA_KEY, {
        section: selectedSection,
        page,
        filters,
        data,
      });
      if (isRegistrationSection) {
        setRegistrations(data.registrations);
        setRegistrationPagination(data.pagination);
      } else {
        setDonations(data.donations);
        setDonationPagination(data.pagination);
      }
    } catch (requestError) {
      if (signal?.aborted || sessionTokenRef.current !== token) return;
      console.error(`Admin ${selectedSection} load failed:`, requestError);
      if (requestError.status === 403) {
        refreshAfterPermissionChange();
        return;
      }
      const cached = readCache(ADMIN_DATA_KEY);
      const expectedCachedFilters = {
        statusFilter: selectedSection === "registrations" ? statusFilter : "all",
        churchStatusFilter: selectedSection === "registrations" ? churchStatusFilter : "all",
        churchRoleFilter: selectedSection === "servants" ? churchRoleFilter : "all",
        trainingStatusFilter: selectedSection === "training" ? trainingStatusFilter : "all",
      };
      if (selectedSection === "members") expectedCachedFilters.baptismFilter = baptismFilter;
      const cachedFiltersMatch = JSON.stringify(cached?.filters) === JSON.stringify(expectedCachedFilters)
        || (
          selectedSection === "members"
          && baptismFilter === "all"
          && JSON.stringify(cached?.filters) === JSON.stringify({
            statusFilter: "all",
            churchStatusFilter: "all",
            churchRoleFilter: "all",
            trainingStatusFilter: "all",
          })
        );
      if (
        cached?.section === selectedSection
        && cached.page === page
        && cachedFiltersMatch
        && cached.data
      ) {
        setSummary(cached.data.summary);
        if (REGISTRATION_SECTIONS.includes(selectedSection)) {
          setRegistrations(cached.data.registrations);
          setRegistrationPagination(cached.data.pagination);
        } else {
          setDonations(cached.data.donations);
          setDonationPagination(cached.data.pagination);
        }
        setNotice("Mode hors connexion : dernières données synchronisées affichées.");
      } else {
        setError("Connexion indisponible et aucune donnée synchronisée.");
      }
    } finally {
      if (!signal?.aborted && sessionTokenRef.current === token) setLoading(false);
    }
  }, [
    statusFilter,
    churchStatusFilter,
    churchRoleFilter,
    trainingStatusFilter,
    baptismFilter,
    expireSession,
    refreshAfterPermissionChange,
  ]);

  useEffect(() => {
    const token = session?.token;
    if (!token || !["members", "servants"].includes(section)) return undefined;
    let active = true;
    const refreshPresence = () => {
      if (active) void loadData(token, section, registrationPage);
    };
    const interval = window.setInterval(refreshPresence, 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [loadData, registrationPage, section, session?.token]);

  const loadTestimonies = useCallback(async (token, signal) => {
    try {
      const response = await fetch(`${API}/api/admin/testimonies`, {
        signal,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (sessionTokenRef.current !== token) return;
      if (response.status === 401) {
        expireSession();
        return;
      }
      if (response.status === 403) {
        refreshAfterPermissionChange();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Chargement impossible.");
      setTestimonies(data.testimonies);
    } catch (requestError) {
      if (signal?.aborted || sessionTokenRef.current !== token) return;
      console.error("Admin testimonies load failed:", requestError);
      setError(requestError.message || "Impossible de charger les témoignages.");
    } finally {
      if (!signal?.aborted && sessionTokenRef.current === token) setLoading(false);
    }
  }, [expireSession, refreshAfterPermissionChange]);

  const loadVisitPlans = useCallback(async (token, page = 1, signal) => {
    try {
      const response = await fetch(`${API}/api/admin/visit-plans?page=${page}&limit=${PAGE_SIZE}`, {
        signal,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (sessionTokenRef.current !== token) return;
      if (response.status === 401) {
        expireSession();
        return;
      }
      if (response.status === 403) {
        refreshAfterPermissionChange();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Chargement impossible.");
      setVisitPlans(data.visitPlans);
      setVisitPagination(data.pagination);
    } catch (requestError) {
      if (signal?.aborted || sessionTokenRef.current !== token) return;
      console.error("Admin visit plan load failed:", requestError);
      setError(requestError.message || "Impossible de charger les visites prévues.");
    } finally {
      if (!signal?.aborted && sessionTokenRef.current === token) setLoading(false);
    }
  }, [expireSession, refreshAfterPermissionChange]);

  const loadPrayers = useCallback(async (token, page = 1, signal) => {
    try {
      const response = await fetch(`${API}/api/admin/prayers?page=${page}&limit=${PAGE_SIZE}`, {
        signal,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (sessionTokenRef.current !== token) return;
      if (response.status === 401) {
        expireSession();
        return;
      }
      if (response.status === 403) {
        refreshAfterPermissionChange();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Chargement impossible.");
      setPrayers(data.prayers);
      setPrayerSummary(data.summary);
      setPrayerPagination(data.pagination);
    } catch (requestError) {
      if (signal?.aborted || sessionTokenRef.current !== token) return;
      console.error("Admin prayer requests load failed:", requestError);
      setError(requestError.message || "Impossible de charger les demandes de prière.");
    } finally {
      if (!signal?.aborted && sessionTokenRef.current === token) setLoading(false);
    }
  }, [expireSession, refreshAfterPermissionChange]);

  const loadOverview = useCallback(async (token, signal) => {
    setOverviewAnimationKey((current) => current + 1);
    try {
      const response = await fetch(`${API}/api/admin/overview`, {
        signal,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (sessionTokenRef.current !== token) return;
      if (response.status === 401) {
        expireSession();
        return;
      }
      if (response.status === 403) {
        refreshAfterPermissionChange();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Chargement impossible.");
      if (sessionTokenRef.current !== token) return;
      const statsByKey = new Map(ADMIN_PERMISSION_OPTIONS.map((option) => [option.key, option]));
      setSummary(data.summary);
      setOverviewStats(data.stats.map((stat) => {
        const option = statsByKey.get(stat.key);
        const detail = stat.detail
          ?? (stat.key === "visits"
            ? "demandes reçues"
            : `${stat.pending} ${stat.key === "prayers" || stat.key === "testimonies"
              ? "à traiter"
              : "en attente"}`);
        return {
          ...stat,
          title: option?.label ?? stat.key,
          icon: option?.Icon ?? Activity,
          detail,
        };
      }));
    } catch (requestError) {
      if (signal?.aborted || sessionTokenRef.current !== token) return;
      console.error("Admin overview load failed:", requestError);
      setError(requestError.message || "Impossible de charger la vue d’ensemble.");
    } finally {
      if (!signal?.aborted && sessionTokenRef.current === token) setLoading(false);
    }
  }, [expireSession, refreshAfterPermissionChange]);

  useEffect(() => {
    if (!session || profileState !== "ready" || section !== "overview") return undefined;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        setLoading(true);
        loadOverview(session.token, controller.signal);
      }
    });
    return () => controller.abort();
  }, [session, profileState, section, loadOverview]);

  const updatePrayerStatus = async (prayer, status) => {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/api/admin/prayers/${prayer.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      if (response.status === 401) {
        expireSession();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Mise à jour impossible.");
      const previousStatus = prayer.status;
      setPrayers((current) => current.map((item) =>
        item.id === prayer.id ? { ...item, status: data.status } : item));
      setPrayerSummary((current) => ({
        ...current,
        [previousStatus]: Math.max((current[previousStatus] ?? 0) - 1, 0),
        [data.status]: (current[data.status] ?? 0) + 1,
      }));
      setNotice("Statut de la demande de prière mis à jour.");
    } catch (requestError) {
      console.error("Admin prayer request update failed:", requestError);
      setError(requestError.message || "Impossible de mettre à jour la demande de prière.");
    }
  };

  const updateVisitPlanStatus = async (plan, status) => {
    setError("");
    try {
      const response = await fetch(`${API}/api/admin/visit-plans/${plan.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      if (response.status === 401) {
        expireSession();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Mise à jour impossible.");
      setVisitPlans((current) => current.map((item) =>
        item.id === plan.id ? { ...item, status: data.status } : item));
    } catch (requestError) {
      console.error("Admin visit plan status update failed:", requestError);
      setError(requestError.message || "Impossible de mettre à jour la visite.");
    }
  };

  useEffect(() => {
    if (
      !session ||
      profileState !== "ready" ||
      (!REGISTRATION_SECTIONS.includes(section) && section !== "donations")
    ) return;
    const page = REGISTRATION_SECTIONS.includes(section) ? registrationPage : donationPage;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        loadData(session.token, section, page, controller.signal);
      }
    });
    return () => controller.abort();
  }, [session, profileState, section, registrationPage, donationPage, loadData]);

  useEffect(() => {
    if (!session || profileState !== "ready" || section !== "testimonies") return undefined;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        setLoading(true);
        loadTestimonies(session.token, controller.signal);
      }
    });
    return () => controller.abort();
  }, [session, profileState, section, loadTestimonies]);

  useEffect(() => {
    if (!session || profileState !== "ready" || section !== "visits") return undefined;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        setLoading(true);
        loadVisitPlans(session.token, visitPage, controller.signal);
      }
    });
    return () => controller.abort();
  }, [session, profileState, section, visitPage, loadVisitPlans]);

  useEffect(() => {
    if (!session || profileState !== "ready" || section !== "prayers") return undefined;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        setLoading(true);
        loadPrayers(session.token, prayerPage, controller.signal);
      }
    });
    return () => controller.abort();
  }, [session, profileState, section, prayerPage, loadPrayers]);

  const handleLogin = (token, admin) => {
    setLoading(true);
    setError("");
    setProfileError("");
    setProfileState("loading");
    setSection("overview");
    setRegistrationPage(1);
    sessionTokenRef.current = token;
    const nextSession = { token, admin };
    writeCache(ADMIN_SESSION_KEY, nextSession);
    setSession(nextSession);
  };

  const handleRequiredPasswordChange = (admin) => {
    setSession((current) => {
      if (current?.token !== session?.token) return current;
      const nextSession = { ...current, admin };
      writeCache(ADMIN_SESSION_KEY, nextSession);
      return nextSession;
    });
    setProfileState("ready");
    setError("");
  };

  const exportRegistrations = async (format, selectedRecords = null) => {
    setExporting(true);
    setError("");
    let printWindow = null;
    try {
      if (format === "pdf") {
        printWindow = window.open("", "_blank");
        if (!printWindow) {
          throw new Error("Autorisez les fenêtres contextuelles pour préparer le PDF.");
        }
      }
      const records = selectedRecords ?? await fetchAllRegistrations(
        session.token,
        statusFilter,
        churchStatusFilter,
        churchRoleFilter,
      );
      if (records.length === 0) throw new Error("Aucun dossier à exporter.");
      downloadRegistrationExport(records, format, printWindow, {
        title: "Liste des inscriptions EGC",
        itemLabel: "inscriptions",
        filePrefix: "inscriptions",
        sheetName: "Inscriptions",
      });
    } catch (requestError) {
      console.error("Registration export failed:", requestError);
      printWindow?.close();
      if (requestError.status === 401) {
        expireSession();
      } else {
        setError(requestError.message || "Impossible d’exporter les inscriptions.");
      }
    } finally {
      setExporting(false);
    }
  };

  const exportDirectoryRecords = async (
    directory,
    format,
    selectedRecords = null,
  ) => {
    setExporting(true);
    setError("");
    let printWindow = null;
    try {
      if (format === "pdf") {
        printWindow = window.open("", "_blank");
        if (!printWindow) {
          throw new Error("Autorisez les fenêtres contextuelles pour préparer le PDF.");
        }
      }

      const isServants = directory === "servants";
      const records = selectedRecords ?? await fetchAllRegistrations(
        session.token,
        "all",
        "all",
        isServants ? churchRoleFilter : "all",
        isServants ? "membership" : "formation",
        "all",
        isServants
          ? { hasRole: true }
          : { trainingStatus: trainingStatusFilter },
      );
      if (records.length === 0) {
        throw new Error(
          isServants ? "Aucun serviteur à exporter." : "Aucune inscription en formation à exporter.",
        );
      }

      const options = isServants
        ? {
          title: "Liste des serviteurs EGC",
          itemLabel: "serviteurs",
          filePrefix: "serviteurs",
          sheetName: "Serviteurs",
        }
        : {
          title: "Inscriptions aux formations EGC",
          itemLabel: "inscriptions",
          filePrefix: "inscriptions-formations",
          sheetName: "Formations",
        };
      downloadRegistrationExport(records, format, printWindow, options);
    } catch (requestError) {
      console.error("Directory export failed:", requestError);
      printWindow?.close();
      if (requestError.status === 401) {
        expireSession();
      } else {
        setError(requestError.message || "Impossible d’exporter les dossiers.");
      }
    } finally {
      setExporting(false);
    }
  };

  const exportMembers = async (format, selectedRecords = null) => {
    setExporting(true);
    setError("");
    let printWindow = null;
    try {
      if (format === "pdf") {
        printWindow = window.open("", "_blank");
        if (!printWindow) {
          throw new Error("Autorisez les fenêtres contextuelles pour préparer le PDF.");
        }
      }
      const records = selectedRecords ?? await fetchAllRegistrations(
        session.token,
        "all",
        "all",
        "all",
        "membership",
        baptismFilter,
      );
      if (records.length === 0) throw new Error("Aucun membre à exporter.");
      const rows = memberExportRows(records);
      if (format === "pdf") {
        printMemberDirectory(rows, printWindow);
        return;
      }
      if (format === "word") {
        const headers = Object.keys(rows[0]);
        const tableRows = rows.map((row) => `
          <tr>${headers.map((header) => `<td>${escapeHtml(row[header])}</td>`).join("")}</tr>
        `).join("");
        const documentHtml = `<!doctype html>
          <html lang="fr">
            <head><meta charset="utf-8"><title>Liste des membres EGC</title></head>
            <body>
              <h1>Liste des membres EGC</h1>
              <p>Généré le ${escapeHtml(new Date().toLocaleDateString("fr-FR"))} · ${rows.length} membres</p>
              <table border="1" cellspacing="0" cellpadding="4">
                <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
                <tbody>${tableRows}</tbody>
              </table>
            </body>
          </html>`;
        const file = new Blob(["\ufeff", documentHtml], {
          type: "application/msword;charset=utf-8",
        });
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = `membres-egc-${new Date().toISOString().slice(0, 10)}.doc`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }

      const safeRows = rows.map((row) => Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key, safeSpreadsheetValue(value)]),
      ));
      const worksheet = XLSX.utils.json_to_sheet(safeRows);
      worksheet["!cols"] = [
        { wch: 25 }, { wch: 20 }, { wch: 20 }, { wch: 28 }, { wch: 18 },
        { wch: 34 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 24 },
        { wch: 22 }, { wch: 18 }, { wch: 18 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Membres");
      XLSX.writeFile(workbook, `membres-egc-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (requestError) {
      console.error("Member export failed:", requestError);
      printWindow?.close();
      if (requestError.status === 401) {
        expireSession();
      } else {
        setError(requestError.message || "Impossible d’exporter les membres.");
      }
    } finally {
      setExporting(false);
    }
  };

  const updateRegistrationProfile = async (registration, changes) => {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/api/admin/registrations/${registration.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(changes),
      });
      if (response.status === 401) {
        expireSession();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Mise à jour impossible.");
      setNotice(changes.churchRoleStatus === "approved"
        ? `Fonction de ${registration.first_name} validée.`
        : changes.churchRoleStatus === "rejected"
          ? `Demande de fonction de ${registration.first_name} refusée.`
          : changes.churchRole !== undefined
            ? `Fonction de ${registration.first_name} mise à jour.`
            : `Fiche de ${registration.first_name} mise à jour.`);
      setLoading(true);
      await loadData(session.token, section, registrationPage);
    } catch (requestError) {
      console.error("Admin registration profile update failed:", requestError);
      setError(requestError.message || "Impossible de mettre à jour l’inscription.");
    }
  };

  const deleteMemberAccount = async (registration, selectedSection = "members") => {
    const fullName = `${registration.first_name} ${registration.last_name}`.trim();
    if (!window.confirm(
      `Supprimer définitivement le compte de ${fullName} ainsi que ses formations, prières, témoignages, dons et progressions ? Cette action est irréversible.`,
    )) {
      return;
    }
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `${API}/api/admin/members/${registration.id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${session.token}` },
        },
      );
      if (response.status === 401) {
        expireSession();
        return;
      }
      if (response.status === 403) {
        refreshAfterPermissionChange();
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Suppression définitive impossible.");
      }
      setNotice(
        data.cleanupWarnings > 0
          ? `Compte de ${fullName} supprimé. Certains fichiers associés n’ont pas pu être effacés.`
          : `Compte de ${fullName} et données associées supprimés définitivement.`,
      );
      setLoading(true);
      await loadData(session.token, selectedSection, registrationPage);
    } catch (requestError) {
      console.error("Permanent member deletion failed:", requestError);
      setError(requestError.message || "Suppression définitive impossible.");
    }
  };

  const updateTestimonyStatus = async (testimony, published) => {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/api/admin/testimonies/${testimony.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ published }),
      });
      if (response.status === 401) {
        expireSession();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Mise à jour impossible.");
      setTestimonies((current) => current.map((item) => (
        item.id === testimony.id ? { ...item, published: data.published } : item
      )));
      setNotice(published
        ? "Le témoignage a été validé."
        : "La validation du témoignage a été retirée.");
    } catch (requestError) {
      console.error("Admin testimony publication update failed:", requestError);
      setError(requestError.message || "Impossible de mettre à jour le témoignage.");
    }
  };
  const selectSection = (nextSection) => {
    if (
      nextSection !== "settings" &&
      nextSection !== "notifications" &&
      !adminPermissions.includes(nextSection)
    ) return;
    if (nextSection === "settings" && !session.admin?.isOwner) return;
    setMobileSidebarOpen(false);
    setError("");
    setNotice("");
    if (nextSection === section) {
      if (nextSection === "overview") {
        setLoading(true);
        loadOverview(session.token);
      } else if (REGISTRATION_SECTIONS.includes(nextSection)) {
        setLoading(true);
        loadData(session.token, nextSection, registrationPage);
      } else if (nextSection === "donations") {
        setLoading(true);
        loadData(session.token, nextSection, donationPage);
      } else if (nextSection === "testimonies") {
        setLoading(true);
        loadTestimonies(session.token);
      } else if (nextSection === "visits") {
        setLoading(true);
        loadVisitPlans(session.token, visitPage);
      } else if (nextSection === "prayers") {
        setLoading(true);
        loadPrayers(session.token, prayerPage);
      }
      return;
    }

    setSection(nextSection);
    if (nextSection === "overview") {
      setLoading(true);
    } else if (REGISTRATION_SECTIONS.includes(nextSection)) {
      setLoading(true);
      setRegistrationPage(1);
    } else if (nextSection === "donations") {
      setLoading(true);
      setDonationPage(1);
    } else if (nextSection === "testimonies") {
      setLoading(true);
    } else if (nextSection === "visits") {
      setLoading(true);
      setVisitPage(1);
    } else if (nextSection === "prayers") {
      setLoading(true);
      setPrayerPage(1);
    } else {
      setLoading(false);
    }
  };

  const markAllNotificationsRead = () => {
    const updated = notificationsRef.current.map((item) => ({
      ...item,
      read: true,
    }));
    notificationsRef.current = updated;
    setNotifications(updated);
    writeCache(notificationStorageKey, updated);
  };

  const openAdminNotification = (notification) => {
    const updated = notificationsRef.current.map((item) =>
      item.id === notification.id ? { ...item, read: true } : item);
    notificationsRef.current = updated;
    setNotifications(updated);
    writeCache(notificationStorageKey, updated);
    selectSection(notification.section);
  };

  const toggleNotificationSound = () => {
    const next = !notificationSoundEnabled;
    setNotificationSoundEnabled(next);
    writeCache(notificationSoundKey, next);
    if (next) void playAdminNotificationSound();
  };

  if (!session) {
    return <LoginForm onLogin={handleLogin} />;
  }

  if (profileState === "loading") {
    return (
      <main className="admin-login-page">
        <section className="admin-login-card" aria-live="polite">
          <span className="admin-kicker">ESPACE SÉCURISÉ</span>
          <h1>Vérification des accès</h1>
          <p>Nous vérifions les autorisations de ce compte.</p>
        </section>
      </main>
    );
  }

  if (profileState === "error") {
    return (
      <main className="admin-login-page">
        <section className="admin-login-card">
          <span className="admin-kicker">ESPACE SÉCURISÉ</span>
          <h1>Accès non vérifiés</h1>
          <p className="admin-error" role="alert">{profileError}</p>
          <button
            type="button"
            className="admin-primary-button"
            onClick={() => setProfileRefreshKey((current) => current + 1)}
          >
            Réessayer
          </button>
          <button type="button" className="admin-secondary-button" onClick={clearSession}>
            Se déconnecter
          </button>
        </section>
      </main>
    );
  }

  if (profileState === "password-change") {
    return (
      <AdminPasswordChangeForm
        token={session.token}
        onChanged={handleRequiredPasswordChange}
        onUnauthorized={expireSession}
        onLogout={clearSession}
      />
    );
  }

  if (adminPermissions.length === 0) {
    return (
      <main className="admin-login-page">
        <section className="admin-login-card">
          <span className="admin-kicker">ESPACE SÉCURISÉ</span>
          <h1>Aucun onglet autorisé</h1>
          <p>Contactez le Super admin pour configurer les accès de votre compte.</p>
          <button type="button" className="admin-primary-button" onClick={clearSession}>
            Se déconnecter
          </button>
        </section>
      </main>
    );
  }

  const registrationCounts = summary.registrations ?? {};
  const donationCounts = summary.donations ?? {};
  const pendingCount = registrationCounts.pending ?? 0;
  const pendingDonationCount = donationCounts.pending_provider ?? 0;
  const pendingTestimonyCount = overviewStats?.find((stat) => stat.key === "testimonies")?.pending
    ?? testimonies.filter((testimony) => !testimony.published).length;
  const pendingPrayerCount = overviewStats?.find((stat) => stat.key === "prayers")?.pending
    ?? prayerSummary.pending ?? 0;
  const unreadNotificationCount = notifications.filter((item) => !item.read).length;
  const totalRegistrationCount = Object.values(registrationCounts)
    .reduce((total, count) => total + Number(count || 0), 0);
  const confirmedCount = registrationCounts.confirmed ?? 0;
  const rejectedCount = registrationCounts.rejected ?? 0;
  const membershipCounts = summary.memberships ?? {};
  const memberCount = Object.values(membershipCounts)
    .reduce((total, count) => total + Number(count || 0), 0);
  const confirmedMemberCount = membershipCounts.confirmed
    ?? summary.servants?.confirmedMembers ?? 0;
  const membershipBaptism = summary.membershipBaptism ?? {};
  const baptismTotal = (membershipBaptism.baptized ?? 0)
    + (membershipBaptism.notBaptized ?? 0)
    + (membershipBaptism.unspecified ?? 0);
  const baptismMetrics = [
    { label: "Baptisés", value: membershipBaptism.baptized ?? 0, className: "is-confirmed" },
    { label: "Non baptisés", value: membershipBaptism.notBaptized ?? 0, className: "is-rejected" },
    { label: "Non renseigné", value: membershipBaptism.unspecified ?? 0, className: "is-pending" },
  ];
  const servantSummary = summary.servants ?? {};
  const servantCount = servantSummary.total ?? 0;
  const servantRoleCounts = servantSummary.roles ?? {};
  const servantRoles = [...new Set([...CHURCH_ROLES, ...Object.keys(servantRoleCounts)])];
  const trainingCounts = summary.training ?? {};
  const membershipStatusMetrics = [
    { label: "À examiner", value: membershipCounts.pending ?? 0, className: "is-pending" },
    { label: "Adhésions validées", value: membershipCounts.confirmed ?? 0, className: "is-confirmed" },
    { label: "Refusées", value: membershipCounts.rejected ?? 0, className: "is-rejected" },
  ];
  const trainingStatusMetrics = [
    { label: TRAINING_STATUS_LABELS.in_progress, value: trainingCounts.in_progress ?? 0, className: "is-pending" },
    { label: TRAINING_STATUS_LABELS.passed, value: trainingCounts.passed ?? 0, className: "is-confirmed" },
    { label: TRAINING_STATUS_LABELS.failed, value: trainingCounts.failed ?? 0, className: "is-rejected" },
  ];
  const trainingTotalCount = trainingStatusMetrics
    .reduce((total, metric) => total + metric.value, 0);
  const roleMetrics = servantRoles
    .map((role) => ({ label: role, value: servantRoleCounts[role] ?? 0 }))
    .filter((metric) => metric.value > 0);
  const maxMembershipCount = Math.max(...membershipStatusMetrics.map((metric) => metric.value), 1);
  const maxTrainingCount = Math.max(...trainingStatusMetrics.map((metric) => metric.value), 1);
  const maxRoleCount = Math.max(...roleMetrics.map((metric) => metric.value), 1);
  const maxRegistrationCount = Math.max(pendingCount, confirmedCount, rejectedCount, 1);
  const registrationStatusMetrics = [
    { label: "À examiner", value: pendingCount, className: "is-pending" },
    { label: "Validées", value: confirmedCount, className: "is-confirmed" },
    { label: "Refusées", value: rejectedCount, className: "is-rejected" },
  ];
  const donationTotalCount = donationCounts.total
    ?? Object.values(donationCounts).reduce((total, count) => total + Number(count || 0), 0);
  const donationStatusMetrics = [
    { label: "En attente", value: pendingDonationCount, className: "is-pending" },
    { label: "Payés", value: donationCounts.succeeded ?? 0, className: "is-confirmed" },
    { label: "Échoués", value: donationCounts.failed ?? 0, className: "is-rejected" },
    { label: "En cours", value: donationCounts.pending ?? 0, className: "is-role" },
  ];
  const primaryOverviewKeys = ["registrations", "members", "donations"];
  const primaryOverviewStats = primaryOverviewKeys
    .map((key) => overviewStats?.find((stat) => stat.key === key))
    .filter(Boolean);
  const activityOverviewStats = overviewStats
    ?.filter((stat) => !primaryOverviewKeys.includes(stat.key))
    .map((stat) => ({ key: stat.key, label: stat.title, value: stat.value })) ?? [];
  const maxActivityOverviewValue = Math.max(...activityOverviewStats.map((metric) => metric.value), 1);
  const sectionCopy = {
    overview: ["Vue d’ensemble", "Un aperçu des statistiques et de l’activité de chaque section."],
    notifications: ["Notifications", "Retrouvez les nouveaux événements et ouvrez directement la section concernée."],
    registrations: ["Inscriptions", "Consultez et traitez les demandes d’adhésion."],
    members: ["Membres", "Retrouvez les adhésions et mettez à jour les informations des membres."],
    servants: ["Serviteurs", "Consultez les fonctions actives et traitez les demandes en attente."],
    training: ["Formations", "Publiez les formations proposées aux fidèles et suivez les inscriptions, validations et résultats."],
    donations: ["Dons", "Consultez les demandes de dons en attente d’activation."],
    visits: ["Visites prévues", "Consultez les demandes et préparez l’accueil des visiteurs."],
    prayers: ["Demandes de prière", "Consultez les demandes reçues dans l’application et suivez leur prise en charge."],
    testimonies: ["Témoignages", "Consultez et gérez les témoignages en privé."],
    announcements: ["Annonces", "Publiez et gérez les événements de la communauté."],
    live: ["Direct", "Gérez les directs YouTube et les diffusions privées aux membres."],
    settings: ["Paramètres", "Gérez les comptes administrateurs de l’Église."],
  }[section];
  const toggleAdminTheme = () => {
    const nextTheme = isDarkMode ? "light" : "dark";
    setIsDarkMode(nextTheme === "dark");
    try {
      localStorage.setItem(ADMIN_THEME_KEY, nextTheme);
      setError("");
    } catch (storageError) {
      console.error("Unable to save admin theme preference:", storageError);
      setError("Le thème a changé, mais sa préférence n’a pas pu être enregistrée.");
    }
  };
  const renderDirectorySection = (directory) => {
    const headings = {
      members: ["Membres", "Gérez les accès des membres, y compris les validations et refus réversibles."],
      servants: ["Serviteurs", "Membres ayant demandé ou reçu une fonction dans l’église."],
      training: ["Personnes en formation", "Le résultat est indépendant de la validation de l’inscription."],
    };
    const [heading, description] = headings[directory];

    return (
      <section className="admin-content">
        <div className="admin-list-heading">
          <div>
            <h2>{heading}</h2>
            <p>{description}</p>
          </div>
          {directory === "members" && (
            <div className="admin-member-controls">
              <label className="admin-filter">
                <span>Baptême</span>
                <select
                  value={baptismFilter}
                  onChange={(event) => {
                    setLoading(true);
                    setBaptismFilter(event.target.value);
                    setRegistrationPage(1);
                  }}
                >
                  <option value="all">Tous les dossiers</option>
                  <option value="baptized">Baptisés</option>
                  <option value="not_baptized">Non baptisés</option>
                  <option value="unspecified">Non renseigné</option>
                </select>
              </label>
              <div className="admin-export-actions">
                {[
                  ["word", "Exporter Word"],
                  ["xlsx", "Exporter Excel"],
                  ["pdf", "Exporter PDF"],
                ].map(([format, label]) => (
                  <button
                    key={format}
                    type="button"
                    className="admin-secondary-button"
                    onClick={() => exportMembers(format)}
                    disabled={exporting}
                  >
                    {exporting ? "Préparation…" : label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {directory === "servants" && (
            <div className="admin-member-controls">
              <label className="admin-filter">
                <span>Fonction</span>
                <select
                  value={churchRoleFilter}
                  onChange={(event) => {
                    setLoading(true);
                    setChurchRoleFilter(event.target.value);
                    setRegistrationPage(1);
                  }}
                >
                  <option value="all">Toutes</option>
                  {servantRoles.map((role) => <option key={role} value={role}>{role}</option>)}
                </select>
              </label>
              <RegistrationExportButtons
                scope="all"
                disabled={exporting}
                onExport={(format) => exportDirectoryRecords("servants", format)}
              />
            </div>
          )}
          {directory === "training" && (
            <div className="admin-member-controls">
              <label className="admin-filter">
                <span>Résultat</span>
                <select
                  value={trainingStatusFilter}
                  onChange={(event) => {
                    setLoading(true);
                    setTrainingStatusFilter(event.target.value);
                    setRegistrationPage(1);
                  }}
                >
                  <option value="all">Tous les résultats</option>
                  {TRAINING_STATUSES.map((status) => (
                    <option key={status} value={status}>{TRAINING_STATUS_LABELS[status]}</option>
                  ))}
                </select>
              </label>
              <RegistrationExportButtons
                scope="all"
                disabled={exporting}
                onExport={(format) => exportDirectoryRecords("training", format)}
              />
            </div>
          )}
        </div>
        {directory === "members" && (
          <div className="admin-member-baptism">
            <p>Statistiques des baptêmes sur tous les dossiers d’adhésion :</p>
            <div className="admin-member-baptism-grid">
              {baptismMetrics.map((metric) => (
                <article className={`admin-member-baptism-card ${metric.className}`} key={metric.label}>
                  <span>{metric.label}</span>
                  <strong><AnimatedNumber value={metric.value} /></strong>
                  <small>
                    {baptismTotal > 0
                      ? `${Math.round((metric.value / baptismTotal) * 100)} % des dossiers`
                      : "Aucun dossier"}
                  </small>
                </article>
              ))}
            </div>
          </div>
        )}
        {loading && registrations.length === 0 ? (
          <p className="admin-empty">Chargement…</p>
        ) : registrations.length === 0 ? (
          <p className="admin-empty">
            {directory === "servants"
              ? "Aucun serviteur pour cette fonction."
              : directory === "training"
                ? "Aucune personne en formation pour ce résultat."
                : "Aucun membre pour le moment."}
          </p>
        ) : (
          directory === "members" ? (
            <div className="admin-member-table-wrap">
              <table className="admin-member-table">
                <thead>
                  <tr>
                    <th scope="col">Membre</th>
                    <th scope="col">Téléphones</th>
                    <th scope="col">Adresse</th>
                    <th scope="col">Naissance</th>
                    <th scope="col">Baptême</th>
                    <th scope="col">Statut dans l’église</th>
                    <th scope="col">Modifier la fonction</th>
                    <th scope="col">Demande de serviteur</th>
                    <th scope="col">Compte</th>
                    <th scope="col">Présence mobile</th>
                    <th scope="col">Inscription</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {registrations.map((registration) => (
                    <tr key={registration.id}>
                      <td>
                        <div className="admin-member-table-identity">
                          <AdminRegistrationPhoto
                            registrationId={registration.id}
                            token={session.token}
                            hasProfilePhoto={Boolean(registration.has_profile_photo)}
                            onSessionExpired={expireSession}
                          />
                          <div>
                            <strong>{registration.first_name} {registration.last_name}</strong>
                            {registration.email && <span>{registration.email}</span>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span>{registration.phone || "Non renseigné"}</span>
                        {registration.secondary_phone && <span>{registration.secondary_phone}</span>}
                      </td>
                      <td>
                        <span>{registration.address || "Non renseignée"}</span>
                        <span>
                          {[registration.district, registration.city].filter(Boolean).join(", ")}
                        </span>
                      </td>
                      <td>{registration.birth_date || "Non renseignée"}</td>
                      <td>{baptismLabel(registration.baptism)}</td>
                      <td>
                        <select
                          aria-label={`Statut dans l’église de ${registration.first_name} ${registration.last_name}`}
                          value={registration.church_status || ""}
                          onChange={(event) => updateRegistrationProfile(
                            registration,
                            { churchStatus: event.target.value },
                          )}
                        >
                          <option value="">Non renseigné</option>
                          {CHURCH_STATUSES.map((value) => (
                            <option key={value} value={value}>{value}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          aria-label={`Fonction de ${registration.first_name} ${registration.last_name}`}
                          value={registration.church_role || ""}
                          onChange={(event) => updateRegistrationProfile(
                            registration,
                            { churchRole: event.target.value },
                          )}
                        >
                          <option value="">Non renseignée</option>
                          {servantRoles.map((value) => (
                            <option key={value} value={value}>{value}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {registration.church_role_status === "pending" ? (
                          <div className="admin-record-actions">
                            <span>À valider · {registration.church_role}</span>
                            <button
                              type="button"
                              className="admin-approve-button"
                              aria-label={`Valider la fonction de ${registration.first_name} ${registration.last_name}`}
                              onClick={() => updateRegistrationProfile(
                                registration,
                                { churchRoleStatus: "approved" },
                              )}
                            >
                              Valider
                            </button>
                            <button
                              type="button"
                              className="admin-reject-button"
                              aria-label={`Refuser la fonction de ${registration.first_name} ${registration.last_name}`}
                              onClick={() => updateRegistrationProfile(
                                registration,
                                { churchRoleStatus: "rejected" },
                              )}
                            >
                              Refuser
                            </button>
                          </div>
                        ) : registration.church_role_status === "approved" ? (
                          "Validée"
                        ) : registration.church_role_status === "rejected" ? (
                          "Refusée"
                        ) : registration.church_role ? (
                          "Validée"
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <StatusBadge status={registration.status} />
                        {registration.member_username && (
                          <span className="admin-member-username">{registration.member_username}</span>
                        )}
                      </td>
                      <td>
                        {registration.activity_key === "membership:egc-mobile" ? (
                          <>
                            <span
                              className={`admin-member-presence${registration.is_online ? " is-online" : ""}`}
                            >
                              {registration.is_online
                                ? "En ligne"
                                : registration.last_seen_at
                                  ? "Hors ligne"
                                  : "Jamais connecté"}
                            </span>
                            <span className="admin-member-last-seen">
                              {registration.last_seen_at
                                ? `Dernière présence · ${formatDate(registration.last_seen_at)}`
                                : "Aucune connexion"}
                            </span>
                          </>
                        ) : (
                          <span>Pas de compte mobile</span>
                        )}
                      </td>
                      <td>{formatDate(registration.created_at)}</td>
                      <td>
                        <RegistrationStatusActions
                          registration={registration}
                          onUpdate={updateRegistrationProfile}
                        />
                        <RegistrationExportButtons
                          onExport={(format) => exportMembers(
                            format,
                            [registration],
                          )}
                          disabled={exporting}
                        />
                        {registration.activity_key === "membership:egc-mobile" && (
                          <button
                            type="button"
                            className="admin-reject-button admin-member-delete"
                            onClick={() => deleteMemberAccount(registration)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            Supprimer
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-record-list">
              {registrations.map((registration) => (
                <RegistrationRecord
                  key={registration.id}
                  registration={registration}
                  token={session.token}
                  onSessionExpired={expireSession}
                  onUpdate={updateRegistrationProfile}
                  onDeleteMember={(record) =>
                    deleteMemberAccount(record, directory)}
                  churchRoles={servantRoles}
                  onTrainingStatusChange={(record, trainingStatus) => updateRegistrationProfile(
                    record,
                    { trainingStatus },
                  )}
                  showTrainingStatus={directory === "training"}
                  showRoleRequestActions={directory === "servants"}
                  onExport={directory === "servants" &&
                    registration.church_role_status === "pending"
                    ? undefined
                    : (format) => exportDirectoryRecords(
                      directory,
                      format,
                      [registration],
                    )}
                  exporting={exporting}
                />
              ))}
            </div>
          )
        )}
        <PaginationControls
          pagination={registrationPagination}
          onPageChange={(page) => {
            setLoading(true);
            setRegistrationPage(page);
          }}
        />
      </section>
    );
  };

  return (
    <div className={`admin-shell${isDarkMode ? " is-dark" : ""}`}>
      {mobileSidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-overlay"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Fermer le menu d’administration"
        />
      )}
      <aside className={`admin-sidebar${mobileSidebarOpen ? " is-open" : ""}`} id="admin-navigation">
        <div className="admin-brand">
          <span className="admin-brand-mark">
            <img
              src={isDarkMode ? adminDarkLogo : adminLightLogo}
              alt="Logo de l’Église Glorieuse du Christ"
            />
          </span>
          <span className="admin-brand-copy">
            <strong>EGC</strong>
            <span>ESPACE ADMIN</span>
          </span>
        </div>

        <span className="admin-nav-label">GESTION DE L’ÉGLISE</span>
        <nav className="admin-tabs" aria-label="Sections d’administration">
          {ADMIN_PERMISSION_OPTIONS
            .filter(({ key }) => adminPermissions.includes(key))
            .map((option) => {
              const navCounts = {
                registrations: pendingCount,
                donations: pendingDonationCount,
                prayers: pendingPrayerCount,
                testimonies: pendingTestimonyCount,
              };
              const count = navCounts[option.key] ?? 0;
              return (
                <button
                  type="button"
                  className={section === option.key ? "is-active" : ""}
                  onClick={() => selectSection(option.key)}
                  key={option.key}
                >
                  <option.Icon size={17} aria-hidden="true" />
                  <span>{option.label}</span>
                  {count > 0 && (
                    <span className="admin-nav-count"><AnimatedNumber value={count} /></span>
                  )}
                </button>
              );
            })}
          <button
            type="button"
            className={section === "notifications" ? "is-active" : ""}
            onClick={() => selectSection("notifications")}
          >
            <Bell size={17} aria-hidden="true" />
            <span>Notifications</span>
            {unreadNotificationCount > 0 && (
              <span className="admin-nav-count">
                <AnimatedNumber value={unreadNotificationCount} />
              </span>
            )}
          </button>
          {session.admin?.isOwner === true && (
            <button
              type="button"
              className={section === "settings" ? "is-active" : ""}
              onClick={() => selectSection("settings")}
            >
              <Settings size={17} aria-hidden="true" />
              <span>Paramètres</span>
            </button>
          )}
        </nav>

        <div className="admin-sidebar-footer">
          <ShieldCheck size={17} aria-hidden="true" />
          <span>
            <strong>Espace sécurisé</strong>
            <small>Administration EGC</small>
          </span>
        </div>
      </aside>

      <main className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-topbar-leading">
            <div className="admin-breadcrumb">
              <span>EGC</span>
              <ChevronRight size={14} aria-hidden="true" />
              <strong>Administration</strong>
            </div>
          </div>
          <div className="admin-topbar-actions">
            <button
              type="button"
              className="admin-topbar-notifications"
              onClick={() => selectSection("notifications")}
              aria-label={
                unreadNotificationCount > 0
                  ? `Notifications, ${unreadNotificationCount} non lue(s)`
                  : "Notifications"
              }
              title="Notifications"
            >
              <Bell size={17} aria-hidden="true" />
              {unreadNotificationCount > 0 && (
                <span>{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>
              )}
            </button>
            <button
              type="button"
              className="admin-theme-toggle"
              onClick={toggleAdminTheme}
              aria-label={isDarkMode ? "Activer le mode clair" : "Activer le mode sombre"}
              title={isDarkMode ? "Activer le mode clair" : "Activer le mode sombre"}
            >
              {isDarkMode
                ? <Sun size={17} aria-hidden="true" />
                : <Moon size={17} aria-hidden="true" />}
              <span>{isDarkMode ? "Mode clair" : "Mode sombre"}</span>
            </button>
            <AdminAccountMenu
              key={session.admin?.email || "admin"}
              email={session.admin?.email || "Administrateur"}
              onLogout={() => {
                clearSession();
                setError("");
                setNotice("");
              }}
            />
            <button
              type="button"
              className="admin-mobile-menu-toggle"
              onClick={() => setMobileSidebarOpen((open) => !open)}
              aria-label={mobileSidebarOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={mobileSidebarOpen}
              aria-controls="admin-navigation"
            >
              {mobileSidebarOpen
                ? <X size={19} aria-hidden="true" />
                : <Menu size={19} aria-hidden="true" />}
            </button>
          </div>
        </header>

        <div className="admin-page">
          <div className={`admin-loading-bar${loading ? " is-active" : ""}`} aria-hidden="true">
            <span />
          </div>
          <header className="admin-header">
            <div>
              <span className="admin-kicker">VOTRE ESPACE DE PILOTAGE</span>
              <h1>{sectionCopy[0]}</h1>
              <p>{sectionCopy[1]}</p>
            </div>
            {section !== "announcements" &&
              section !== "settings" &&
              section !== "live" &&
              section !== "notifications" && (
              <button
                type="button"
                className={`admin-refresh${loading ? " is-loading" : ""}`}
                onClick={() => {
                  setLoading(true);
                  setError("");
                  if (section === "testimonies") {
                    loadTestimonies(session.token);
                  } else if (section === "visits") {
                    loadVisitPlans(session.token, visitPage);
                  } else if (section === "prayers") {
                    loadPrayers(session.token, prayerPage);
                  } else if (section === "overview") {
                    loadOverview(session.token);
                  } else {
                    loadData(
                      session.token,
                      section,
                      REGISTRATION_SECTIONS.includes(section) ? registrationPage : donationPage,
                    );
                  }
                }}
                disabled={loading}
              >
                <RefreshCw size={15} aria-hidden="true" />
                {loading ? "Actualisation…" : "Actualiser"}
              </button>
            )}
          </header>

          {section === "notifications" && (
            <section className="admin-content admin-notification-center">
              <div className="admin-list-heading">
                <div>
                  <h2>Activité récente</h2>
                  <p>Les événements récents de l’administration, actualisés automatiquement.</p>
                </div>
                <div className="admin-notification-actions">
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={toggleNotificationSound}
                    aria-pressed={notificationSoundEnabled}
                  >
                    {notificationSoundEnabled
                      ? <Volume2 size={16} aria-hidden="true" />
                      : <VolumeX size={16} aria-hidden="true" />}
                    {notificationSoundEnabled ? "Son activé" : "Son désactivé"}
                  </button>
                  {unreadNotificationCount > 0 && (
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={markAllNotificationsRead}
                    >
                      <CheckCheck size={16} aria-hidden="true" />
                      Tout marquer comme lu
                    </button>
                  )}
                </div>
              </div>
              {notificationError && (
                <p className="admin-error" role="alert">{notificationError}</p>
              )}
              {notifications.length === 0 ? (
                <div className="admin-notification-empty">
                  <Bell size={24} aria-hidden="true" />
                  <strong>Aucune notification pour le moment</strong>
                  <span>Les nouveaux événements apparaîtront ici.</span>
                </div>
              ) : (
                <div className="admin-notification-list">
                  {notifications.map((notification) => {
                    const Icon = ADMIN_PERMISSION_OPTIONS.find(
                      ({ key }) => key === notification.section,
                    )?.Icon ?? Bell;
                    const occurredAt = new Date(notification.createdAt);
                    const sectionLabel = ADMIN_PERMISSION_OPTIONS.find(
                      ({ key }) => key === notification.section,
                    )?.label ?? "Administration";
                    return (
                      <button
                        type="button"
                        className={`admin-notification-item${notification.read ? "" : " is-unread"}`}
                        key={notification.id}
                        onClick={() => openAdminNotification(notification)}
                      >
                        <span className="admin-notification-icon">
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <span className="admin-notification-copy">
                          <strong>{notification.title}</strong>
                          <span>{notification.detail}</span>
                          <small>
                            {Number.isNaN(occurredAt.getTime())
                              ? notification.createdAt
                              : dateFormatter.format(occurredAt)}
                            {" · "}
                            {sectionLabel}
                          </small>
                        </span>
                        {!notification.read && (
                          <span className="admin-notification-new">Nouveau</span>
                        )}
                        <ChevronRight size={17} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <div hidden={section !== "live"}>
            <AdminLiveStudio
              token={session.token}
              active={section === "live"}
              onSessionExpired={expireSession}
            />
          </div>

          {section === "overview" && (
            <>
              {(overviewStats === null || primaryOverviewStats.length > 0) && (
                <section className="admin-overview-stat-grid" aria-label="Statistiques principales">
                {overviewStats
                  ? primaryOverviewStats.map((stat, index) => {
                    const Icon = stat.icon;
                    return (
                      <button
                        type="button"
                        className="admin-overview-stat"
                        key={`${stat.key}-${overviewAnimationKey}`}
                        style={{
                          "--card-index": index,
                          "--stat-accent": ["#5146f5", "#28ad7a", "#7868f4"][index],
                        }}
                        onClick={() => selectSection(stat.key)}
                      >
                        <span className="admin-overview-stat-icon">
                          <svg className="admin-overview-stat-ring" viewBox="0 0 52 52" aria-hidden="true">
                            <circle className="admin-overview-stat-ring-track" cx="26" cy="26" r="22" />
                            <circle
                              className="admin-overview-stat-ring-progress"
                              cx="26"
                              cy="26"
                              r="22"
                              strokeDasharray="138.23"
                              strokeDashoffset="138.23"
                              style={{ animationDelay: `${index * 100}ms` }}
                            />
                          </svg>
                          <span className="admin-overview-stat-icon-glyph">
                            <Icon size={18} aria-hidden="true" />
                          </span>
                        </span>
                        <span className="admin-overview-stat-copy">
                          <span>{stat.title}</span>
                          <strong><AnimatedNumber value={stat.value} delay={index * 70} /></strong>
                          <small>{stat.detail}</small>
                        </span>
                        <ChevronRight className="admin-overview-stat-arrow" size={16} aria-hidden="true" />
                      </button>
                    );
                  })
                  : loading
                    ? Array.from({ length: 3 }, (_, index) => (
                      <div className="admin-overview-stat is-loading" key={`overview-loading-${index}`} aria-hidden="true">
                        <span className="admin-overview-stat-icon" />
                        <span className="admin-overview-stat-copy">
                          <span />
                          <strong />
                          <small />
                        </span>
                      </div>
                    ))
                    : <p className="admin-empty">Les statistiques ne sont pas disponibles. Actualisez pour réessayer.</p>}
                </section>
              )}

              {overviewStats && (
                <section className="admin-overview-grid" aria-label="Activité de l’Église">
                  {activityOverviewStats.length > 0 && (
                    <StatusOverviewCard
                      key={`overview-activity-${overviewAnimationKey}`}
                      eyebrow="VUE D’ENSEMBLE"
                      title="Activité de l’Église"
                      icon={Activity}
                      metrics={activityOverviewStats}
                      maxValue={maxActivityOverviewValue}
                      onMetricClick={(key) => selectSection(key)}
                    />
                  )}
                  {adminPermissions.includes("members") && (
                    <AdminDonutCard
                      eyebrow="SUIVI DES MEMBRES"
                      title="Adhésions validées"
                      value={confirmedMemberCount}
                      total={memberCount}
                      centerLabel="validées"
                      variant="gauge"
                      animationKey={overviewAnimationKey}
                      metrics={[
                        { label: "Membres validés", value: confirmedMemberCount, className: "is-confirmed" },
                        {
                          label: "En attente ou refusés",
                          value: Math.max(memberCount - confirmedMemberCount, 0),
                          className: "is-pending",
                        },
                      ]}
                    />
                  )}
                </section>
              )}
            </>
          )}

          {section === "overview" && overviewStats?.length === 0 && (
            <p className="admin-empty">Aucune statistique n’est disponible pour les onglets autorisés.</p>
          )}

          {(section === "registrations" ||
            (section === "overview" && adminPermissions.includes("registrations"))) && (
            <>
              <section className="admin-summary" aria-label="Résumé des inscriptions">
                <article>
                  <span className="admin-summary-icon"><Users size={17} aria-hidden="true" /></span>
                  <span>Total des inscriptions</span>
                  <strong><AnimatedNumber value={totalRegistrationCount} /></strong>
                </article>
                <article>
                  <span className="admin-summary-icon is-pending"><Clock3 size={17} aria-hidden="true" /></span>
                  <span>À examiner</span>
                  <strong><AnimatedNumber value={pendingCount} /></strong>
                </article>
                <article>
                  <span className="admin-summary-icon is-confirmed"><CheckCircle2 size={17} aria-hidden="true" /></span>
                  <span>Inscriptions validées</span>
                  <strong><AnimatedNumber value={confirmedCount} /></strong>
                </article>
              </section>

              <section className="admin-overview-grid" aria-label="État des inscriptions">
                <StatusOverviewCard
                  eyebrow="VUE D’ENSEMBLE"
                  title="État des inscriptions"
                  icon={FileText}
                  metrics={registrationStatusMetrics}
                  maxValue={maxRegistrationCount}
                />
                <AdminDonutCard
                  eyebrow="SUIVI DES DEMANDES"
                  title="Taux de validation"
                  value={confirmedCount}
                  total={totalRegistrationCount}
                  centerLabel="validées"
                  metrics={registrationStatusMetrics}
                />
              </section>
            </>
          )}

          {(section === "members" ||
            (section === "overview" && adminPermissions.includes("members"))) && (
            <>
              <section className="admin-summary" aria-label="Résumé des membres">
                <article>
                  <span className="admin-summary-icon"><Users size={17} aria-hidden="true" /></span>
                  <span>Total des adhésions</span>
                  <strong><AnimatedNumber value={memberCount} /></strong>
                </article>
                <article>
                  <span className="admin-summary-icon is-confirmed"><CheckCircle2 size={17} aria-hidden="true" /></span>
                  <span>Membres validés</span>
                  <strong><AnimatedNumber value={membershipCounts.confirmed ?? 0} /></strong>
                </article>
                <article>
                  <span className="admin-summary-icon is-pending"><Clock3 size={17} aria-hidden="true" /></span>
                  <span>En attente</span>
                  <strong><AnimatedNumber value={membershipCounts.pending ?? 0} /></strong>
                </article>
              </section>
              <section className="admin-overview-grid" aria-label="État des adhésions">
                <StatusOverviewCard
                  eyebrow="MEMBRES"
                  title="État des adhésions"
                  icon={Users}
                  metrics={membershipStatusMetrics}
                  maxValue={maxMembershipCount}
                />
                <AdminDonutCard
                  eyebrow="SUIVI DES MEMBRES"
                  title="Taux d’adhésions validées"
                  value={confirmedMemberCount}
                  total={memberCount}
                  centerLabel="validées"
                  metrics={membershipStatusMetrics}
                />
              </section>
            </>
          )}

          {(section === "servants" ||
            (section === "overview" && adminPermissions.includes("servants"))) && (
            <>
              <section className="admin-summary" aria-label="Résumé des serviteurs">
                <article>
                  <span className="admin-summary-icon"><UserRound size={17} aria-hidden="true" /></span>
                  <span>Serviteurs avec une fonction</span>
                  <strong><AnimatedNumber value={servantCount} /></strong>
                </article>
                <article>
                  <span className="admin-summary-icon is-confirmed"><ShieldCheck size={17} aria-hidden="true" /></span>
                  <span>Fonctions représentées</span>
                  <strong><AnimatedNumber value={roleMetrics.length} /></strong>
                </article>
              </section>
              <section className="admin-overview-grid" aria-label="Répartition par fonction">
                {roleMetrics.length > 0 && (
                  <StatusOverviewCard
                    eyebrow="ÉQUIPES DE SERVICE"
                    title="Serviteurs par fonction"
                    icon={UserRound}
                    metrics={roleMetrics}
                    maxValue={maxRoleCount}
                  />
                )}
                <AdminDonutCard
                  eyebrow="ENGAGEMENT"
                  title="Membres en service"
                  value={servantCount}
                  total={confirmedMemberCount}
                  centerLabel="en service"
                  metrics={[
                    { label: "Avec une fonction", value: servantCount, className: "is-confirmed" },
                    {
                      label: "Sans fonction",
                      value: Math.max(confirmedMemberCount - servantCount, 0),
                      className: "is-pending",
                    },
                  ]}
                />
              </section>
            </>
          )}

          {(section === "training" ||
            (section === "overview" && adminPermissions.includes("training"))) && (
            <>
              <section className="admin-summary" aria-label="Résumé des formations">
                {trainingStatusMetrics.map((metric) => (
                  <article key={metric.label}>
                    <span className={`admin-summary-icon ${metric.className}`}>
                      {metric.className === "is-confirmed"
                        ? <CheckCircle2 size={17} aria-hidden="true" />
                        : metric.className === "is-rejected"
                          ? <ShieldCheck size={17} aria-hidden="true" />
                          : <GraduationCap size={17} aria-hidden="true" />}
                    </span>
                    <span>{metric.label}</span>
                    <strong><AnimatedNumber value={metric.value} /></strong>
                  </article>
                ))}
              </section>
              <section className="admin-overview-grid" aria-label="Résultats des formations">
                <StatusOverviewCard
                  eyebrow="SUIVI PÉDAGOGIQUE"
                  title="État des formations"
                  icon={GraduationCap}
                  metrics={trainingStatusMetrics}
                  maxValue={maxTrainingCount}
                />
                <AdminDonutCard
                  eyebrow="RÉSULTATS"
                  title="Formations validées"
                  value={trainingCounts.passed ?? 0}
                  total={trainingTotalCount}
                  centerLabel="validées"
                  metrics={trainingStatusMetrics}
                />
              </section>
            </>
          )}

          {(section === "donations" ||
            (section === "overview" && adminPermissions.includes("donations"))) && (
            <>
              <section className="admin-summary" aria-label="Résumé des dons">
                {donationStatusMetrics.map((metric) => (
                  <article key={metric.label}>
                    <span className={`admin-summary-icon ${metric.className || "is-donations"}`}>
                      {metric.className === "is-confirmed"
                        ? <CheckCircle2 size={17} aria-hidden="true" />
                        : metric.className === "is-rejected"
                          ? <ShieldCheck size={17} aria-hidden="true" />
                          : <Wallet size={17} aria-hidden="true" />}
                    </span>
                    <span>{metric.label}</span>
                    <strong><AnimatedNumber value={metric.value} /></strong>
                  </article>
                ))}
              </section>

              <section className="admin-overview-grid" aria-label="État des dons">
                <AdminDonutCard
                  eyebrow="SOUTIEN"
                  title="Dons encaissés"
                  value={donationCounts.succeeded ?? 0}
                  total={donationTotalCount}
                  centerLabel="payés"
                  metrics={donationStatusMetrics}
                />
                <article className="admin-analytics-card admin-donation-card">
                  <div className="admin-panel-heading">
                    <div>
                      <span className="admin-panel-eyebrow">SOUTIEN</span>
                      <h2>Traitement des dons</h2>
                    </div>
                    <span className="admin-panel-icon"><Wallet size={17} aria-hidden="true" /></span>
                  </div>
                  <p>Les paiements mobiles ne sont pas encore connectés.</p>
                  <span className="admin-donation-note">Aucune demande affichée ne déclenche de paiement.</span>
                </article>
              </section>
            </>
          )}

          {error && <p className="admin-error" role="alert">{error}</p>}
          {notice && <p className="admin-notice" role="status">{notice}</p>}

          {section === "overview" || section === "live" ? null : section === "registrations" ? (
        <section className="admin-content">
          <div className="admin-list-heading">
            <div>
              <h2>Demandes d’inscription</h2>
              <p>Une inscription déjà validée bloque les doublons pour la même formation.</p>
            </div>
            <label className="admin-filter">
              <span>Statut</span>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setLoading(true);
                  setError("");
                  setStatusFilter(event.target.value);
                  setRegistrationPage(1);
                }}
              >
                <option value="all">Tous</option>
                <option value="pending">À examiner</option>
                <option value="confirmed">Validées</option>
                <option value="rejected">Refusées</option>
              </select>
            </label>
            <label className="admin-filter">
              <span>Statut dans l’église</span>
              <select
                value={churchStatusFilter}
                onChange={(event) => {
                  setLoading(true);
                  setChurchStatusFilter(event.target.value);
                  setRegistrationPage(1);
                }}
              >
                <option value="all">Tous</option>
                {CHURCH_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="admin-filter">
              <span>Fonction</span>
              <select
                value={churchRoleFilter}
                onChange={(event) => {
                  setLoading(true);
                  setChurchRoleFilter(event.target.value);
                  setRegistrationPage(1);
                }}
              >
                <option value="all">Toutes</option>
                {CHURCH_ROLES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>
          <div className="admin-export-actions">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => exportRegistrations("word")}
              disabled={exporting}
            >
              {exporting ? "Préparation…" : "Exporter Word"}
            </button>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => exportRegistrations("xlsx")}
              disabled={exporting}
            >
              {exporting ? "Préparation…" : "Exporter Excel"}
            </button>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => exportRegistrations("pdf")}
              disabled={exporting}
            >
              {exporting ? "Préparation…" : "Exporter PDF"}
            </button>
          </div>
          {registrations.length === 0 ? (
            <p className="admin-empty">Aucune inscription pour ce filtre.</p>
          ) : (
            <div className="admin-record-list">
              {registrations.map((registration) => (
                <article className="admin-record" key={registration.id}>
                  <AdminRegistrationPhoto
                    registrationId={registration.id}
                    token={session.token}
                    hasProfilePhoto={Boolean(registration.has_profile_photo)}
                    onSessionExpired={expireSession}
                  />
                  <div className="admin-record-main">
                    <div className="admin-record-title">
                      <h3>{registration.first_name} {registration.last_name}</h3>
                      <StatusBadge status={registration.status} />
                    </div>
                    <p className="admin-record-activity">
                      {registration.registration_kind === "formation" ? "Formation" : "Inscription"}
                      {" · "}{registration.activity_name}
                    </p>
                    <p>
                      Statut dans l’église : <strong>{registration.church_status || "Non renseigné"}</strong>
                      {" · "}Fonction : <strong>{registration.church_role || "Non renseignée"}</strong>
                    </p>
                    <div className="admin-record-fields">
                      <label>
                        <span>Statut dans l’église</span>
                        <select
                          value={registration.church_status || ""}
                          onChange={(event) => updateRegistrationProfile(
                            registration,
                            { churchStatus: event.target.value },
                          )}
                        >
                          <option value="">Non renseigné</option>
                          {CHURCH_STATUSES.map((value) => (
                            <option key={value} value={value}>{value}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span>Fonction</span>
                        <select
                          value={registration.church_role || ""}
                          onChange={(event) => updateRegistrationProfile(
                            registration,
                            { churchRole: event.target.value },
                          )}
                        >
                          <option value="">Non renseignée</option>
                          {CHURCH_ROLES.map((value) => (
                            <option key={value} value={value}>{value}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <p>{registration.phone}{registration.email ? ` · ${registration.email}` : ""}</p>
                    <p>
                      {registration.address || "Adresse non renseignée"}
                      {registration.district ? ` · ${registration.district}` : ""}
                      {registration.city ? `, ${registration.city}` : ""}
                    </p>
                    {registration.member_username && (
                      <p>Nom de compte : <strong>{registration.member_username}</strong></p>
                    )}
                    <time>{formatDate(registration.created_at)}</time>
                    <RegistrationExportButtons
                      onExport={(format) => exportRegistrations(
                        format,
                        [registration],
                      )}
                      disabled={exporting}
                    />
                  </div>
                  <RegistrationStatusActions
                    registration={registration}
                    onUpdate={(record, changes) => updateRegistrationProfile(record, changes)}
                  />
                </article>
              ))}
            </div>
          )}
          <PaginationControls
            pagination={registrationPagination}
            onPageChange={(page) => {
              setLoading(true);
              setRegistrationPage(page);
            }}
          />
        </section>
      ) : section === "members" ? (
        <>
          <AdminCreateMember
            token={session.token}
            onSessionExpired={expireSession}
            onCreated={() => {
              setLoading(true);
              loadData(session.token, "members", registrationPage);
            }}
          />
          <AdminMemberBroadcast
            token={session.token}
            onSessionExpired={expireSession}
          />
          {renderDirectorySection("members")}
        </>
      ) : section === "servants" ? (
        renderDirectorySection("servants")
      ) : section === "training" ? (
        <>
          <AdminAnnouncements
            token={session.token}
            onSessionExpired={expireSession}
            typeFilter="Formation"
          />
          {renderDirectorySection("training")}
        </>
      ) : section === "donations" ? (
        <section className="admin-content">
          <div className="admin-list-heading">
            <div>
              <h2>Demandes de dons</h2>
              <p>MTN MoMo n’est pas encore connecté : aucune de ces demandes n’a déclenché de paiement.</p>
            </div>
          </div>
          {donations.length === 0 ? (
            <p className="admin-empty">Aucune demande de don enregistrée.</p>
          ) : (
            <div className="admin-record-list">
              {donations.map((donation) => (
                <article className="admin-record" key={donation.id}>
                  <div className="admin-record-main">
                    <div className="admin-record-title">
                      <h3>{donation.full_name}</h3>
                      <StatusBadge status={donation.status} />
                    </div>
                    <p className="admin-record-activity">
                      {Number(donation.amount_xaf).toLocaleString("fr-FR")} FCFA · {donation.operator}
                    </p>
                    <p>{donation.phone}</p>
                    <time>{formatDate(donation.created_at)}</time>
                  </div>
                </article>
              ))}
            </div>
          )}
          <PaginationControls
            pagination={donationPagination}
            onPageChange={(page) => {
              setLoading(true);
              setDonationPage(page);
            }}
          />
        </section>
      ) : section === "visits" ? (
        <section className="admin-content">
          <div className="admin-list-heading">
            <div>
              <h2>Accueil des visiteurs</h2>
              <p>Ces coordonnées sont confidentielles et réservées à l’équipe d’accueil.</p>
            </div>
          </div>
          {loading && visitPlans.length === 0 ? (
            <p className="admin-empty">Chargement des visites prévues…</p>
          ) : visitPlans.length === 0 ? (
            <p className="admin-empty">Aucune visite prévue pour le moment.</p>
          ) : (
            <div className="admin-record-list">
              {visitPlans.map((plan) => (
                <article className="admin-record" key={plan.id}>
                  <div className="admin-record-main">
                    <div className="admin-record-title">
                      <h3>{plan.first_name}</h3>
                      <StatusBadge status={plan.status} />
                    </div>
                    <p className="admin-record-activity">
                      Visite prévue le <strong>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(`${plan.visit_date}T12:00:00`))}</strong>
                      {" · "}{plan.first_visit ? "Première visite" : "Déjà venu(e)"}
                      {" · "}{plan.adults} adulte{plan.adults > 1 ? "s" : ""}
                      {plan.children > 0 && ` · ${plan.children} enfant${plan.children > 1 ? "s" : ""}`}
                    </p>
                    <p>
                      Contact : <a href={plan.contact.includes("@") ? `mailto:${plan.contact}` : `tel:${plan.contact}`}>
                        {plan.contact}
                      </a>
                    </p>
                    {plan.needs && <p>Besoin particulier : {plan.needs}</p>}
                    <time>Demande reçue le {formatDate(plan.created_at)}</time>
                  </div>
                  <div className="admin-record-actions">
                    <button
                      type="button"
                      className={plan.status === "contacted" ? "admin-secondary-button" : "admin-approve-button"}
                      onClick={() => updateVisitPlanStatus(
                        plan,
                        plan.status === "contacted" ? "pending" : "contacted",
                      )}
                    >
                      {plan.status === "contacted" ? "À recontacter" : "Marquer comme contacté"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          <PaginationControls
            pagination={visitPagination}
            onPageChange={(page) => {
              setLoading(true);
              setVisitPage(page);
            }}
          />
        </section>
      ) : section === "prayers" ? (
        <section className="admin-content">
          <div className="admin-list-heading">
            <div>
              <h2>Demandes reçues dans l’application</h2>
              <p>Les demandes anonymes restent anonymes. Ces informations sont réservées à l’équipe de prière.</p>
            </div>
          </div>
          {loading && prayers.length === 0 ? (
            <p className="admin-empty">Chargement des demandes de prière…</p>
          ) : prayers.length === 0 ? (
            <p className="admin-empty">Aucune demande de prière reçue pour le moment.</p>
          ) : (
            <div className="admin-record-list">
              {prayers.map((prayer) => (
                <article className="admin-record" key={prayer.id}>
                  <div className="admin-record-main">
                    <div className="admin-record-title">
                      <h3>{prayer.anonymous ? "Demande anonyme" : prayer.name || "Nom non renseigné"}</h3>
                      <StatusBadge status={prayer.status} />
                    </div>
                    {!prayer.anonymous && prayer.phone && (
                      <p>
                        Téléphone : <a href={`tel:${prayer.phone}`}>{prayer.phone}</a>
                      </p>
                    )}
                    <p className="admin-testimony-message">{prayer.request}</p>
                    <time>Reçue le {formatDate(prayer.created_at)}</time>
                  </div>
                  <label className="admin-filter">
                    <span>Suivi de la prière</span>
                    <select
                      aria-label={`Suivi de la demande de prière de ${prayer.anonymous ? "la personne anonyme" : prayer.name || "la personne"}`}
                      value={prayer.status}
                      onChange={(event) => updatePrayerStatus(prayer, event.target.value)}
                    >
                      {PRAYER_STATUS_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </label>
                </article>
              ))}
            </div>
          )}
          <PaginationControls
            pagination={prayerPagination}
            onPageChange={(page) => {
              setLoading(true);
              setPrayerPage(page);
            }}
          />
        </section>
      ) : section === "testimonies" ? (
        <section className="admin-content">
          <div className="admin-list-heading">
            <div>
              <h2>Témoignages reçus</h2>
              <p>Les témoignages sont consultables uniquement par l’administration.</p>
            </div>
          </div>
          {loading && testimonies.length === 0 ? (
            <p className="admin-empty">Chargement des témoignages…</p>
          ) : testimonies.length === 0 ? (
            <p className="admin-empty">Aucun témoignage à modérer.</p>
          ) : (
            <div className="admin-record-list">
              {testimonies.map((testimony) => (
                <article className="admin-record" key={testimony.id}>
                  <div className="admin-record-main">
                    <div className="admin-record-title">
                      <h3>{testimony.title}</h3>
                      <span className={`admin-status admin-status-${testimony.published ? "confirmed" : "pending"}`}>
                        {testimony.published ? "Validé" : "À examiner"}
                      </span>
                    </div>
                    <p className="admin-record-activity">
                      Auteur : <strong>{testimony.name || "Non renseigné"}</strong>
                      {testimony.anonymous && " · Soumis anonymement"}
                    </p>
                    {testimony.message && <p className="admin-testimony-message">{testimony.message}</p>}
                    {testimony.hasAudio && (
                      <AdminTestimonyAudio
                        testimony={testimony}
                        token={session.token}
                        onSessionExpired={expireSession}
                      />
                    )}
                    <AdminTestimonyReply
                      testimony={testimony}
                      token={session.token}
                      onSessionExpired={expireSession}
                      onSaved={(data) => setTestimonies((current) => current.map((item) => (
                        item.id === testimony.id
                          ? { ...item, adminReply: data.adminReply, adminReplyAt: data.adminReplyAt }
                          : item
                      )))}
                    />
                    <time>{formatDate(testimony.createdAt)}</time>
                  </div>
                  <div className="admin-record-actions">
                    <button
                      type="button"
                      className={testimony.published ? "admin-reject-button" : "admin-approve-button"}
                      onClick={() => updateTestimonyStatus(testimony, !testimony.published)}
                    >
                      {testimony.published ? "Retirer la validation" : "Valider le témoignage"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : section === "settings" ? (
        session.admin?.isOwner === true ? (
          <AdminSettings
            token={session.token}
            currentAdminEmail={session.admin.email}
            onUnauthorized={expireSession}
          />
        ) : (
          <p className="admin-error" role="alert">
            Seul le compte principal peut gérer les administrateurs.
          </p>
        )
      ) : (
        <AdminAnnouncements
          token={session.token}
          onSessionExpired={expireSession}
          onViewRegistrations={() => selectSection("registrations")}
        />
      )}
        </div>
      </main>
    </div>
  );
}
