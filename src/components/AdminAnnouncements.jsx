import { useCallback, useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import AdminDonutCard from "./AdminDonutCard.jsx";
import { API_URL } from "../services/apiConfig.js";
import { getSpeakerPortrait } from "../services/speakerPortraits.js";

const API = API_URL;
const ADMIN_ANNOUNCEMENTS_CACHE_KEY = "egc-admin-announcements";
const EMPTY_FORM = {
  title: "",
  type: "Culte",
  date: "",
  lieu: "",
  orateur: "",
  orateurImage: "",
  freq: "",
  countdownEnabled: false,
  directDay: "",
  directTime: "",
  expiresAt: "",
  contenu: "",
  image: "",
  showInCarousel: false,
  published: true,
};

const FREQUENCY_OPTIONS = [
  "Chaque dimanche",
  "1er dimanche du mois",
  "2e dimanche du mois",
  "3e dimanche du mois",
  "4e dimanche du mois",
];
const ANNOUNCEMENT_TYPES = ["Culte", "Séminaire", "Prière", "Spéciaux", "Retraite"];

function formatLocalDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

async function fetchAnnouncements(token) {
  const response = await fetch(`${API}/api/admin/annonces`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || "Impossible de charger les annonces.");
    error.status = response.status;
    throw error;
  }

  if (!Array.isArray(data)) throw new Error("Réponse d’annonces invalide.");
  return data;
}

function readCachedAnnouncements() {
  try {
    const cached = JSON.parse(localStorage.getItem(ADMIN_ANNOUNCEMENTS_CACHE_KEY) || "[]");
    return Array.isArray(cached) ? cached : [];
  } catch (error) {
    console.error("Unable to read offline announcements cache:", error);
    return [];
  }
}

export default function AdminAnnouncements({
  token,
  onSessionExpired,
  onViewRegistrations,
  typeFilter,
}) {
  const [announcements, setAnnouncements] = useState(readCachedAnnouncements);
  const [form, setForm] = useState(() => (
    typeFilter ? { ...EMPTY_FORM, type: typeFilter } : EMPTY_FORM
  ));
  const [editingId, setEditingId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [speakerImageFile, setSpeakerImageFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const knownSpeakerPortrait =
    !speakerImageFile && !form.orateurImage ? getSpeakerPortrait(form.orateur) : "";
  const visibleAnnouncements = typeFilter
    ? announcements.filter((announcement) => announcement.type === typeFilter)
    : announcements.filter((announcement) => announcement.type !== "Formation");
  const publishedCount = visibleAnnouncements.filter((announcement) => announcement.published).length;
  const carouselCount = visibleAnnouncements.filter(
    (announcement) => announcement.published && announcement.showInCarousel,
  ).length;
  const totalCarouselCount = announcements.filter(
    (announcement) => announcement.published && announcement.showInCarousel,
  ).length;
  const keepsCarouselSlot = announcements.some(
    (announcement) =>
      announcement.id === editingId && announcement.published && announcement.showInCarousel,
  );
  const canAddCarouselSlide = totalCarouselCount < 7 || keepsCarouselSlot;
  const categoryMetrics = [...new Set(visibleAnnouncements.map((announcement) => announcement.type))]
    .map((type) => ({
      label: type,
      value: visibleAnnouncements.filter((announcement) => announcement.type === type).length,
    }))
    .sort((left, right) => right.value - left.value);
  const maxCategoryCount = Math.max(...categoryMetrics.map((metric) => metric.value), 1);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAnnouncements(token);
      setAnnouncements(data);
      localStorage.setItem(ADMIN_ANNOUNCEMENTS_CACHE_KEY, JSON.stringify(data));
    } catch (requestError) {
      console.error("Admin announcements load failed:", requestError);
      if (requestError.status === 401) onSessionExpired();
      setError(requestError.message || "Impossible de charger les annonces.");
    } finally {
      setLoading(false);
    }
  }, [token, onSessionExpired]);

  useEffect(() => {
    let active = true;
    fetchAnnouncements(token)
      .then((data) => {
        if (active) setAnnouncements(data);
        localStorage.setItem(ADMIN_ANNOUNCEMENTS_CACHE_KEY, JSON.stringify(data));
      })
      .catch((requestError) => {
        if (!active) return;
        console.error("Admin announcements load failed:", requestError);
        if (requestError.status === 401) onSessionExpired();
        if (readCachedAnnouncements().length > 0) {
          setNotice("Mode hors connexion : dernières annonces synchronisées affichées.");
        } else {
          setError("Connexion indisponible et aucune annonce synchronisée.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, onSessionExpired]);

  const resetForm = () => {
    setForm(typeFilter ? { ...EMPTY_FORM, type: typeFilter } : EMPTY_FORM);
    setImageFile(null);
    setSpeakerImageFile(null);
    setEditingId(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      let image = form.image;
      if (imageFile) {
        const upload = await fetch(`${API}/api/admin/uploads`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": imageFile.type,
          },
          body: imageFile,
        });
        const uploadData = await upload.json();
        if (upload.status === 401) {
          onSessionExpired();
          return;
        }
        if (!upload.ok) throw new Error(uploadData.message || "Import de l’image impossible.");
        image = uploadData.image;
      }

      let orateurImage = form.orateurImage;
      if (speakerImageFile) {
        const upload = await fetch(`${API}/api/admin/uploads`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": speakerImageFile.type,
          },
          body: speakerImageFile,
        });
        const uploadData = await upload.json();
        if (upload.status === 401) {
          onSessionExpired();
          return;
        }
        if (!upload.ok) throw new Error(uploadData.message || "Import de la photo de l’orateur impossible.");
        orateurImage = uploadData.image;
      }

      const response = await fetch(
        `${API}/api/admin/annonces${editingId ? `/${editingId}` : ""}`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...form,
            image,
            orateurImage,
            expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : "",
          }),
        },
      );
      const data = response.status === 204 ? null : await response.json();
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(data.message || "Enregistrement impossible.");
      setNotice(editingId ? "Annonce mise à jour." : "Annonce publiée.");
      resetForm();
      await loadAnnouncements();
    } catch (requestError) {
      console.error("Admin announcement save failed:", requestError);
      setError(requestError.message || "Impossible d’enregistrer l’annonce.");
    } finally {
      setSaving(false);
    }
  };

  const editAnnouncement = (announcement) => {
    setEditingId(announcement.id);
    setImageFile(null);
    setSpeakerImageFile(null);
    setForm({
      title: announcement.title,
      type: announcement.type,
      date: announcement.date,
      lieu: announcement.lieu,
      orateur: announcement.orateur ?? "",
      orateurImage: announcement.orateurImage ?? "",
      freq: announcement.freq,
      countdownEnabled: Boolean(announcement.countdownEnabled),
      directDay: announcement.directDay ?? "",
      directTime: announcement.directTime ?? "",
      expiresAt: formatLocalDateTime(announcement.expiresAt),
      contenu: announcement.contenu,
      image: announcement.image,
      showInCarousel: announcement.showInCarousel,
      published: announcement.published,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteAnnouncement = async (announcement) => {
    if (!window.confirm(`Supprimer l’annonce « ${announcement.title} » ?`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/api/admin/annonces/${announcement.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Suppression impossible.");
      }
      setNotice("Annonce supprimée.");
      if (editingId === announcement.id) resetForm();
      await loadAnnouncements();
    } catch (requestError) {
      console.error("Admin announcement delete failed:", requestError);
      setError(requestError.message || "Impossible de supprimer l’annonce.");
    }
  };

  const updateForm = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "type" && value !== "Culte"
        ? { countdownEnabled: false, directDay: "", directTime: "" }
        : {}),
    }));
  };

  return (
    <section className="admin-content">
      <div className="admin-list-heading">
        <div>
          <h2>
            {typeFilter === "Formation"
              ? "Publier et gérer les formations"
              : "Gérer les événements et le carrousel"}
          </h2>
          <p>
            {typeFilter === "Formation"
              ? "Publiez les formations proposées aux fidèles et gérez leurs informations."
              : "Publiez les activités de l’Église et choisissez les images du carrousel d’accueil."}
          </p>
        </div>
        <button
          type="button"
          className="admin-secondary-button"
          onClick={loadAnnouncements}
          disabled={loading}
        >
          {loading ? "Actualisation…" : "Actualiser"}
        </button>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <section
        className="admin-summary"
        aria-label={typeFilter === "Formation" ? "Résumé des formations publiées" : "Résumé des annonces"}
      >
        <article>
          <span className="admin-summary-icon"><Megaphone size={17} aria-hidden="true" /></span>
          <span>{typeFilter === "Formation" ? "Formations" : "Total des annonces"}</span>
          <strong>{visibleAnnouncements.length}</strong>
        </article>
        <article>
          <span className="admin-summary-icon is-confirmed"><Megaphone size={17} aria-hidden="true" /></span>
          <span>Publiées</span>
          <strong>{publishedCount}</strong>
        </article>
        <article>
          <span className="admin-summary-icon is-pending"><Megaphone size={17} aria-hidden="true" /></span>
          <span>Brouillons</span>
          <strong>{visibleAnnouncements.length - publishedCount}</strong>
        </article>
        <article>
          <span className="admin-summary-icon is-donations"><Megaphone size={17} aria-hidden="true" /></span>
          <span>Dans le carrousel</span>
          <strong>{carouselCount}</strong>
        </article>
      </section>

      <section
        className="admin-overview-grid"
        aria-label={typeFilter === "Formation" ? "Statistiques des formations" : "Statistiques des annonces"}
      >
        <article className="admin-analytics-card">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-panel-eyebrow">CONTENU</span>
              <h2>{typeFilter === "Formation" ? "État des formations" : "Répartition par catégorie"}</h2>
            </div>
            <span className="admin-panel-icon"><Megaphone size={17} aria-hidden="true" /></span>
          </div>
          {categoryMetrics.length > 0 ? (
            <div className="admin-status-bars">
              {categoryMetrics.map((metric) => (
                <div className="admin-status-row" key={metric.label}>
                  <div className="admin-status-row-label">
                    <span>{metric.label}</span>
                    <strong>{metric.value}</strong>
                  </div>
                  <div className="admin-status-track" role="img" aria-label={`${metric.label} : ${metric.value}`}>
                    <span className="is-role" style={{ width: `${(metric.value / maxCategoryCount) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="admin-empty">Aucune catégorie à afficher.</p>
          )}
        </article>
        <AdminDonutCard
          eyebrow="PUBLICATION"
          title={typeFilter === "Formation" ? "Formations publiées" : "Annonces publiées"}
          value={publishedCount}
          total={visibleAnnouncements.length}
          centerLabel="publiées"
          metrics={[
            { label: "Publiées", value: publishedCount, className: "is-confirmed" },
            { label: "Brouillons", value: visibleAnnouncements.length - publishedCount, className: "is-pending" },
            { label: "Dans le carrousel", value: carouselCount, className: "is-role" },
          ]}
        />
      </section>

      <form className="admin-announcement-form" onSubmit={submit}>
        <h3>
          {editingId
            ? typeFilter === "Formation" ? "Modifier la formation" : "Modifier l’annonce"
            : form.type === "Formation"
              ? "Nouvelle formation"
              : "Nouvelle annonce"}
        </h3>
        {form.type === "Formation" && (
          <p className="admin-announcement-file">
            La formation publiée sera proposée aux fidèles. Les demandes d’inscription et leur suivi restent dans cette rubrique.
          </p>
        )}
        <div className="admin-announcement-fields">
          <label>
            Titre
            <input name="title" value={form.title} onChange={updateForm} maxLength={120} required />
          </label>
          {!typeFilter && (
            <label>
              Catégorie
              <select name="type" value={form.type} onChange={updateForm}>
                {ANNOUNCEMENT_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Date
            <input name="date" value={form.date} onChange={updateForm} maxLength={80} placeholder="Ex. dimanche à 10 h" />
          </label>
          <label>
            Date et heure de suppression automatique (heure locale)
            <input
              name="expiresAt"
              type="datetime-local"
              min={formatLocalDateTime(new Date())}
              value={form.expiresAt}
              onChange={updateForm}
            />
            <span className="admin-announcement-file">
              Facultatif. L’annonce disparaîtra à cette heure, même si le site ou l’application est hors connexion.
            </span>
          </label>
          <label>
            Lieu
            <input name="lieu" value={form.lieu} onChange={updateForm} maxLength={120} />
          </label>
          <label>
            Orateur
            <input
              name="orateur"
              value={form.orateur}
              onChange={updateForm}
              maxLength={120}
              placeholder="Nom de la personne qui prêchera"
            />
          </label>
          <label className="admin-announcement-image">
            Photo de l’orateur (JPEG, PNG ou WebP, 5 Mo maximum)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setSpeakerImageFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            Fréquence ou heure
            <input
              name="freq"
              value={form.freq}
              onChange={updateForm}
              maxLength={80}
              list="announcement-frequency-options"
            />
            <datalist id="announcement-frequency-options">
              {FREQUENCY_OPTIONS.map((frequency) => (
                <option key={frequency} value={frequency} />
              ))}
            </datalist>
          </label>
          {form.type === "Culte" && (
            <fieldset className="admin-countdown-fields">
              <legend>Compte à rebours du prochain direct</legend>
              <label className="admin-announcement-publish">
                <input
                  type="checkbox"
                  name="countdownEnabled"
                  checked={form.countdownEnabled}
                  onChange={updateForm}
                />
                Utiliser cette annonce publiée pour le direct hebdomadaire
              </label>
              {form.countdownEnabled && (
                <div className="admin-countdown-schedule">
                  <label>
                    Jour du direct
                    <select
                      name="directDay"
                      value={form.directDay}
                      onChange={updateForm}
                      required
                    >
                      <option value="">Choisir un jour</option>
                      <option value="1">Lundi</option>
                      <option value="2">Mardi</option>
                      <option value="3">Mercredi</option>
                      <option value="4">Jeudi</option>
                      <option value="5">Vendredi</option>
                      <option value="6">Samedi</option>
                      <option value="7">Dimanche</option>
                    </select>
                  </label>
                  <label>
                    Heure du direct
                    <input
                      name="directTime"
                      type="time"
                      value={form.directTime}
                      onChange={updateForm}
                      required
                    />
                  </label>
                  <p>Le compte à rebours de l’accueil utilise l’heure de Brazzaville et s’affiche lorsque l’annonce est publiée.</p>
                </div>
              )}
            </fieldset>
          )}
          <label className="admin-announcement-image">
            Image (JPEG, PNG ou WebP, 5 Mo maximum)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label className="admin-announcement-description">
            Description
            <textarea name="contenu" value={form.contenu} onChange={updateForm} maxLength={3000} rows={4} required />
          </label>
          <label className="admin-announcement-publish">
            <input
              type="checkbox"
              name="published"
              checked={form.published}
              onChange={updateForm}
              disabled={!form.published && form.showInCarousel && !canAddCarouselSlide}
            />
            Publier immédiatement
          </label>
          <label className="admin-announcement-publish">
            <input
              type="checkbox"
              name="showInCarousel"
              checked={form.showInCarousel}
              onChange={updateForm}
              disabled={(!imageFile && !form.image) || (!form.showInCarousel && !canAddCarouselSlide)}
            />
            Afficher l’image dans le carrousel d’accueil
          </label>
        </div>
        <p className="admin-announcement-file">
          Carrousel : {totalCarouselCount}/7 images maximum, avec un défilement toutes les 5 secondes.
        </p>
        {imageFile && <p className="admin-announcement-file">Image sélectionnée : {imageFile.name}</p>}
        {!imageFile && form.image && (
          <img className="admin-announcement-preview" src={`${API}${form.image}`} alt="Aperçu de l’image de l’annonce" />
        )}
        {speakerImageFile && (
          <p className="admin-announcement-file">Photo de l’orateur sélectionnée : {speakerImageFile.name}</p>
        )}
        {!speakerImageFile && form.orateurImage && (
          <img
            className="admin-announcement-preview"
            src={`${API}${form.orateurImage}`}
            alt={`Photo de ${form.orateur || "l’orateur"}`}
          />
        )}
        {knownSpeakerPortrait && (
          <>
            <p className="admin-announcement-file">
              Portrait prédéfini associé à cet orateur.
            </p>
            <img
              className="admin-announcement-preview"
              src={knownSpeakerPortrait}
              alt={`Photo de ${form.orateur}`}
            />
          </>
        )}
        <div className="admin-announcement-actions">
          <button className="admin-primary-button" type="submit" disabled={saving}>
            {saving
              ? "Enregistrement…"
              : editingId
                ? "Enregistrer"
                : typeFilter === "Formation" ? "Publier la formation" : "Créer l’annonce"}
          </button>
          {editingId && (
            <button className="admin-secondary-button" type="button" onClick={resetForm}>
              Annuler
            </button>
          )}
        </div>
      </form>

      {loading && visibleAnnouncements.length === 0 ? (
        <p className="admin-empty">
          {typeFilter === "Formation" ? "Chargement des formations…" : "Chargement des annonces…"}
        </p>
      ) : visibleAnnouncements.length === 0 ? (
        <p className="admin-empty">
          {typeFilter === "Formation"
            ? "Aucune formation publiée pour le moment."
            : "Aucune annonce pour le moment."}
        </p>
      ) : (
        <div className="admin-record-list">
          {visibleAnnouncements.map((announcement) => (
            <article className="admin-record" key={announcement.id}>
              <div className="admin-record-main">
                <div className="admin-record-title">
                  <h3>{announcement.title}</h3>
                  <span className={`admin-status ${announcement.published ? "admin-status-confirmed" : "admin-status-pending"}`}>
                    {announcement.published ? "Publiée" : "Brouillon"}
                  </span>
                </div>
                <p className="admin-record-activity">
                  {announcement.type} · {announcement.date || "Date à confirmer"} ·{" "}
                  {announcement.showInCarousel ? "Dans le carrousel" : "Hors carrousel"}
                </p>
                {announcement.expiresAt && (
                  <p>
                    Suppression prévue le {new Date(announcement.expiresAt).toLocaleString("fr-FR")}
                  </p>
                )}
                <p>
                  {announcement.lieu || "Lieu à confirmer"}
                  {announcement.orateur ? ` · Orateur : ${announcement.orateur}` : ""}
                </p>
              </div>
              <div className="admin-record-actions">
                {announcement.type === "Formation" && !typeFilter && onViewRegistrations && (
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={onViewRegistrations}
                  >
                    Voir les inscriptions
                  </button>
                )}
                <button type="button" className="admin-secondary-button" onClick={() => editAnnouncement(announcement)}>
                  Modifier
                </button>
                <button type="button" className="admin-reject-button" onClick={() => deleteAnnouncement(announcement)}>
                  Supprimer
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
